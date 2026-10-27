import { loadout, WEAPONS, ARMORS } from "./public/catalog.js";
import { randomUUID } from "node:crypto";
import { BOSS_ARENA as A, BOSSES, move } from "./public/shared.js";
import { ATTACKS, attackShapes, hitShape } from "./public/boss-rules.js";
export function bossRoom({ onVictory = () => {} } = {}) {
  let fight = null;
  function join(p, bossId, bots, now) {
    const boss = BOSSES.find((b) => b.id === bossId);
    if (!boss) throw Error("Choose a boss.");
    if (fight && fight.status === "active" && now >= fight.start)
      throw Error("A fight is underway. Join the next battle.");
    if (!fight || fight.status !== "active")
      fight = {
        id: randomUUID(),
        boss,
        start: now + 6500,
        status: "active",
        members: new Map(),
        attacks: [],
        nextAttack: 0,
        attackIndex: 0,
        hp: boss.hp,
        maxHp: boss.hp,
        healAt: now + 25000,
        pickups: [],
        lastHeal: 0,
      };
    if (fight.boss.id !== bossId)
      throw Error("The team is preparing another boss.");
    if (fight.members.size >= 8) throw Error("The arena team is full.");
    const gear = loadout(p.loadout),
      weapon = WEAPONS.find((w) => w.id === gear.weapon),
      armor = ARMORS.find((a) => a.id === gear.armor);
    if (!fight.members.has(p.id))
      fight.members.set(p.id, {
        id: p.id,
        name: p.username,
        accountId: p.accountId,
        hp: armor.hp,
        maxHp: armor.hp,
        weapon: weapon.id,
        armor: armor.id,
        guard: armor.resist,
        speed: armor.speed,
        regen: armor.regen,
        dodgeCooldown: armor.dodge,
        damage: 0,
        shotAt: 0,
        hitAt: 0,
        dashAt: 0,
        revives: 0,
        joined: now,
        bot: false,
      });
    const count = Math.max(
      0,
      Math.min(3, Number.isFinite(bots) ? Math.floor(bots) : 0),
    );
    for (let i = 0; i < count; i++) {
      const id = "bot-" + i;
      if (!fight.members.has(id) && fight.members.size < 8)
        fight.members.set(id, {
          id,
          name: ["Pip", "Moss", "Rune"][i],
          x: A.x - 12 + i * 10,
          z: A.z + 19,
          hp: 100,
          damage: 0,
          shotAt: 0,
          hitAt: 0,
          dashAt: 0,
          revives: 0,
          bot: true,
        });
    }
    fight.maxHp = boss.hp + Math.max(0, fight.members.size - 1) * 350;
    fight.hp = fight.maxHp;
    const slot = [...fight.members.keys()].indexOf(p.id);
    Object.assign(p, {
      x: A.x - 12 + slot * 5,
      z: A.z + 22,
      y: 0,
      vx: 0,
      vz: 0,
      party: true,
      boss: true,
      input: {},
    });
    return snapshot(now);
  }
  function leave(p) {
    if (!fight) return;
    fight.members.delete(p.id);
    p.boss = false;
    p.party = false;
    if (![...fight.members.values()].some((m) => !m.bot)) fight = null;
  }
  function member(id) {
    return fight?.members.get(id) || null;
  }
  function fire(id, now) {
    const m = member(id);
    if (
      !fight ||
      fight.status !== "active" ||
      now < fight.start ||
      !m ||
      m.hp <= 0 ||
      now - m.shotAt <
        (m.bot ? 650 : WEAPONS.find((w) => w.id === m.weapon).cooldown)
    )
      return false;
    m.shotAt = now;
    const weapon = m.bot ? null : WEAPONS.find((w) => w.id === m.weapon);
    let damage = m.bot ? 6 : weapon.damage;
    if (
      weapon?.style === "critical" &&
      Math.floor(now / weapon.cooldown) % 4 === 0
    )
      damage = Math.round(damage * 1.6);
    if (weapon?.style === "charge")
      damage +=
        Math.min(
          5,
          Math.floor(
            Math.max(0, now - (m.previousShotAt || now) - weapon.cooldown) /
              1000,
          ),
        ) * 3;
    if (weapon?.effect === "echo" && Math.floor(now / 1000) % 3 === 0)
      damage = Math.round(damage * 1.3);
    if (
      ["leech", "heal", "regen"].includes(weapon?.effect) ||
      weapon?.style === "leech"
    )
      m.hp = Math.min(m.maxHp || 100, m.hp + 1.5);
    if (weapon?.style === "support")
      for (const ally of fight.members.values())
        if (ally.hp > 0) ally.hp = Math.min(ally.maxHp || 100, ally.hp + 1);
    if (["shield", "guard"].includes(weapon?.effect)) m.shieldUntil = now + 600;
    if (weapon?.effect === "burn") fight.burnUntil = now + 1200;
    if (weapon?.effect === "chain") damage = Math.round(damage * 1.12);
    if (weapon?.effect === "slow" && now - (m.slowAt || 0) > 1500) {
      m.slowAt = now;
      fight.nextAttack = Math.min(now + 4500, fight.nextAttack + 180);
    }
    if (weapon?.style === "stagger" && now - (m.staggerAt || 0) > 2000) {
      m.staggerAt = now;
      fight.nextAttack = Math.min(now + 4800, fight.nextAttack + 300);
    }
    if (fight.hp / fight.maxHp < 0.3 && weapon?.style !== "pierce")
      damage = Math.round(damage * 0.9);
    m.previousShotAt = now;
    m.damage += damage;
    fight.hp = Math.max(0, fight.hp - damage);
    return true;
  }
  function revive(p, players, now) {
    const m = member(p.id);
    if (!m || m.hp <= 0 || now - (m.reviveAt || 0) < 2000) return false;
    const target = [...fight.members.values()].find(
      (t) => t.hp <= 0 && t.revives < 3 && Math.hypot(t.x - p.x, t.z - p.z) < 5,
    );
    if (!target) throw Error("Stand near a downed teammate to revive them.");
    target.hp = 45;
    target.revives++;
    target.hitAt = now;
    m.reviveAt = now;
    return true;
  }
  function control(p, input, dt, now) {
    const m = member(p.id);
    if (!m) {
      p.boss = false;
      return false;
    }
    p.boss = true;
    p.party = true;
    if (fight.status !== "active" || now < fight.start || m.hp <= 0) {
      p.vx = 0;
      p.vz = 0;
      return true;
    }
    if (input.sprint && now - m.dashAt > (m.dodgeCooldown || 3000)) {
      m.dashAt = now;
      m.dashUntil = now + 320;
    }
    const step = now < (m.dashUntil || 0) ? dt * 2.8 : dt;
    move(
      p,
      {
        forward: input.forward,
        backward: input.backward,
        left: input.left,
        right: input.right,
      },
      0,
      step * (m.speed || 1),
    );
    const dx = p.x - A.x,
      dz = p.z - A.z,
      d = Math.hypot(dx, dz);
    if (d > A.radius - 1) {
      p.x = A.x + (dx / d) * (A.radius - 1);
      p.z = A.z + (dz / d) * (A.radius - 1);
    }
    p.y = 0;
    if (Math.hypot(p.vx, p.vz) > 0.2) p.yaw = Math.atan2(-p.vx, -p.vz);
    m.x = p.x;
    m.z = p.z;
    return true;
  }
  function tick(players, now, dt) {
    if (!fight) return;
    for (const m of fight.members.values())
      if (!m.bot) {
        const p = players.get(m.id);
        if (p) {
          m.x = p.x;
          m.z = p.z;
        }
      }
    if (fight.status !== "active" || now < fight.start) return;
    if (fight.hp <= 0) {
      fight.status = "victory";
      onVictory({ id: fight.id, players: [...fight.members.values()] });
      return;
    }
    if (![...fight.members.values()].some((m) => m.hp > 0)) {
      fight.status = "defeat";
      return;
    }
    const phase =
      fight.hp / fight.maxHp < 0.3 ? 3 : fight.hp / fight.maxHp < 0.65 ? 2 : 1;
    if (now >= fight.nextAttack) {
      const pattern =
        ATTACKS[
          (fight.attackIndex * 13 +
            ({ astral: 0, forge: 7, tempest: 14 }[fight.boss.id] || 0)) %
            ATTACKS.length
        ];
      fight.attacks.push({
        id: fight.attackIndex,
        pattern,
        seed: fight.attackIndex + phase,
        targets: [...fight.members.values()]
          .filter((m) => m.hp > 0)
          .map((m) => ({ x: m.x ?? A.x, z: m.z ?? A.z })),
        start: now + 1700,
        until: now + 1700 + (pattern.type === "rings" ? 4300 : 3000),
        phase,
      });
      fight.attackIndex++;
      fight.nextAttack = now + 4500 - phase * 450;
    }
    fight.attacks = fight.attacks.filter((a) => now < a.until);
    if (now < (fight.burnUntil || 0)) fight.hp = Math.max(0, fight.hp - dt * 3);
    const danger = fight.attacks.flatMap((a) =>
        now >= a.start ? attackShapes(a, (now - a.start) / 1000) : [],
      ),
      soon = fight.attacks.flatMap((a) =>
        attackShapes(a, Math.max(0, (now - a.start) / 1000)),
      );
    for (const m of fight.members.values()) {
      if (m.hp <= 0) continue;
      if (now - m.hitAt > 4000)
        m.hp = Math.min(m.maxHp || 100, m.hp + (m.regen || 0) * dt);
      if (m.bot) {
        const threatened = soon.some((s) => hitShape(s, m.x, m.z, 1));
        let best = { x: m.x, z: m.z, cost: Infinity };
        for (let i = 0; i < 16; i++) {
          const angle = (i * Math.PI) / 8,
            r = threatened ? 6 : 2,
            x = Math.max(
              A.x - 32,
              Math.min(A.x + 32, m.x + Math.cos(angle) * r),
            ),
            z = Math.max(
              A.z - 32,
              Math.min(A.z + 32, m.z + Math.sin(angle) * r),
            );
          if (Math.hypot(x - A.x, z - A.z) > 33) continue;
          const downed = [...fight.members.values()].find(
            (t) => t.hp <= 0 && t.revives < 3,
          );
          const cost =
            soon.filter((s) => hitShape(s, x, z, 1)).length * 100 +
            (downed
              ? Math.hypot(x - downed.x, z - downed.z)
              : Math.hypot(x - A.x, z - A.z) * 0.01);
          if (cost < best.cost) best = { x, z, cost };
        }
        const dx = best.x - m.x,
          dz = best.z - m.z,
          d = Math.hypot(dx, dz) || 1,
          speed = threatened ? 10 : 3;
        m.x += (dx / d) * Math.min(d, speed * dt);
        m.z += (dz / d) * Math.min(d, speed * dt);
        fire(m.id, now);
        const down = [...fight.members.values()].find(
          (t) =>
            t.hp <= 0 && t.revives < 3 && Math.hypot(t.x - m.x, t.z - m.z) < 5,
        );
        if (down && now - (m.reviveAt || 0) > 5000) {
          down.hp = 45;
          down.revives++;
          down.hitAt = now;
          m.reviveAt = now;
        }
      }
      if (
        now >= (m.dashUntil || 0) &&
        now - m.hitAt > 900 &&
        danger.some((s) => hitShape(s, m.x, m.z))
      ) {
        m.hp = Math.max(
          0,
          m.hp -
            (12 + phase * 3) *
              (1 - (m.guard || 0)) *
              (now < (m.shieldUntil || 0) ? 0.6 : 1),
        );
        m.hitAt = now;
      }
    }
    if (now > fight.healAt) {
      fight.healAt = now + 23000;
      fight.pickups.push({
        id: now,
        x: A.x + Math.sin(fight.attackIndex) * 24,
        z: A.z + Math.cos(fight.attackIndex) * 24,
      });
    }
    fight.pickups = fight.pickups
      .filter((item) => {
        const m = [...fight.members.values()].find(
          (m) =>
            m.hp > 0 &&
            m.hp < 100 &&
            Math.hypot(m.x - item.x, m.z - item.z) < 2,
        );
        if (m) {
          m.hp = Math.min(m.maxHp || 100, m.hp + 30);
          return false;
        }
        return true;
      })
      .slice(-4);
  }
  function snapshot(now) {
    if (!fight) return null;
    return {
      id: fight.id,
      boss: fight.boss.id,
      name: fight.boss.name,
      hp: Math.round(fight.hp),
      maxHp: fight.maxHp,
      start: fight.start,
      status: fight.status,
      phase:
        fight.hp / fight.maxHp < 0.3
          ? 3
          : fight.hp / fight.maxHp < 0.65
            ? 2
            : 1,
      attackCount: ATTACKS.length,
      players: [...fight.members.values()].map((m) => ({
        id: m.id,
        name: m.name,
        x: m.x ?? A.x,
        z: m.z ?? A.z,
        hp: Math.ceil(m.hp),
        maxHp: m.maxHp || 100,
        weapon: m.weapon,
        armor: m.armor,
        bot: m.bot,
        damage: m.damage,
        shotAt: m.shotAt,
        dashAt: m.dashAt,
      })),
      attacks: fight.attacks.map((a) => ({
        id: a.id,
        name: a.pattern.name,
        active: now >= a.start,
        start: a.start,
        until: a.until,
        shapes: attackShapes(a, Math.max(0, (now - a.start) / 1000)),
      })),
      pickups: fight.pickups,
    };
  }
  return { join, leave, member, fire, revive, control, tick, snapshot };
}
