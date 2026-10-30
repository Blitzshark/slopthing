import { randomUUID } from "node:crypto";
import { SPELLS, randomSpells } from "./public/spells.js";
import {
  STEP,
  COLORS,
  spawn,
  move,
  direction,
  raySphere,
  blocked,
  ground,
} from "./public/world.js";
export class Arena {
  constructor({ bots = 6, random = Math.random } = {}) {
    this.players = new Map();
    this.shots = [];
    this.illusions = [];
    this.dragons = [];
    this.events = [];
    this.time = 0;
    this.serial = 0;
    this.botCount = bots;
    this.random = random;
    this.endsAt = 180;
    this.intermission = 0;
    this.winner = null;
    this.spawnIndex = 0;
  }
  add(name = "Wanderer", bot = false) {
    const p = {
      id: randomUUID(),
      name:
        String(name)
          .replace(/[^a-zA-Z0-9 _-]/g, "")
          .trim()
          .slice(0, 18) || "Wanderer",
      bot,
      joined: bot,
      health: 100,
      mana: 100,
      kills: 0,
      deaths: 0,
      spells: [],
      cooldowns: {},
      color: COLORS[this.spawnIndex % COLORS.length],
      queue: [],
      seq: 0,
      received: 0,
      budget: 0,
      selected: 0,
    };
    this.players.set(p.id, p);
    this.respawn(p);
    return p;
  }
  respawn(p) {
    Object.assign(p, spawn(this.spawnIndex++), {
      health: 100,
      mana: 100,
      shield: 0,
      respawnAt: 0,
      cooldowns: {},
      spells: randomSpells(p.spells, this.random),
      queue: [],
      budget: 0,
      seq: p.received,
      invulnerable: this.time + 1.3,
      castAt: -10,
      selected: 0,
      lastPusher: null,
      pushCreditUntil: 0,
      freezeGuardUntil: 0,
    });
    this.dragons = this.dragons.filter((d) => d.owner !== p.id);
    this.illusions = this.illusions.filter((d) => d.owner !== p.id);
  }
  join(p, name) {
    if (name)
      p.name =
        String(name)
          .replace(/[^a-zA-Z0-9 _-]/g, "")
          .trim()
          .slice(0, 18) || "Wanderer";
    p.joined = true;
    this.respawn(p);
    this.fill();
  }
  remove(id) {
    this.players.delete(id);
    this.dragons = this.dragons.filter((d) => d.owner !== id);
    this.illusions = this.illusions.filter((d) => d.owner !== id);
  }
  fill() {
    const active = [...this.players.values()].filter((p) => p.joined),
      bots = active.filter((p) => p.bot),
      wanted = Math.max(0, this.botCount - active.filter((p) => !p.bot).length);
    while (bots.length > wanted) this.remove(bots.pop().id);
    while (bots.length < wanted)
      bots.push(
        this.add(
          [
            "Mossbeard",
            "Emberwick",
            "Professor Bonk",
            "Wobblewand",
            "Lady Cinders",
            "Sir Hocus",
          ][bots.length % 6],
          true,
        ),
      );
  }
  emit(type, data) {
    this.events.push({ type, ...data });
    if (this.events.length > 150) this.events.shift();
  }
  cast(p, slot) {
    if (
      !p?.joined ||
      p.health <= 0 ||
      this.intermission ||
      p.freeze > 0 ||
      !Number.isInteger(slot) ||
      slot < 0 ||
      slot > 2
    )
      return false;
    const spell = p.spells[slot],
      info = SPELLS[spell];
    if (!info || this.time < (p.cooldowns[spell] || 0) || p.mana < info.cost)
      return false;
    p.selected = slot;
    p.mana -= info.cost;
    p.cooldowns[spell] = this.time + info.cooldown;
    p.castAt = this.time;
    p.castSpell = spell;
    this.emit("cast", { owner: p.id, spell, x: p.x, y: p.y + 1.2, z: p.z });
    if (spell === "shield") p.shield = this.time + 3.2;
    if (spell === "illusion")
      for (let i = 0; i < 3; i++) {
        const a = p.yaw + (i * Math.PI * 2) / 3;
        const x = p.x + Math.cos(a) * 2,
          z = p.z + Math.sin(a) * 2;
        if (ground(x, z) && !blocked({ x: p.x, y: 1, z: p.z }, { x, y: 1, z }))
          this.illusions.push({
            id: "echo-" + ++this.serial,
            owner: p.id,
            x,
            y: p.y,
            z,
            ax: x,
            az: z,
            yaw: p.yaw,
            color: p.color,
            until: this.time + 7,
            health: 1,
          });
      }
    if (spell === "dragon") {
      this.dragons = this.dragons.filter((d) => d.owner !== p.id);
      this.dragons.push({
        id: "dragon-" + ++this.serial,
        owner: p.id,
        x: p.x,
        y: p.y + 3.8,
        z: p.z,
        color: p.color,
        until: this.time + 12,
        nextFire: this.time + 0.7,
      });
    }
    if (spell === "fireball" || spell === "freeze") this.projectile(p, spell);
    return true;
  }
  projectile(p, spell, origin, target, dragon = false) {
    if (this.shots.length >= 150) return;
    let d = direction(p.yaw, p.pitch);
    if (target) {
      const dx = target.x - origin.x,
        dy = target.y + 0.95 - origin.y,
        dz = target.z - origin.z,
        l = Math.hypot(dx, dy, dz) || 1;
      d = { x: dx / l, y: dy / l, z: dz / l };
    }
    const pos = origin || {
      x: p.x + d.x * 0.7,
      y: p.y + 1.35 + d.y * 0.7,
      z: p.z + d.z * 0.7,
    };
    this.shots.push({
      id: ++this.serial,
      owner: p.id,
      spell,
      ...pos,
      dx: d.x,
      dy: d.y,
      dz: d.z,
      speed: spell === "freeze" ? 22 : 18,
      life: 3.5,
      reflects: 0,
      dragon,
    });
  }
  hurt(p, damage, owner) {
    if (!p.joined || p.health <= 0 || p.invulnerable > this.time) return;
    p.health = Math.max(0, p.health - damage);
    this.emit("hit", { owner, target: p.id, damage });
    if (p.health <= 0) {
      p.deaths++;
      p.respawnAt = this.time + 3;
      const killer = this.players.get(owner);
      if (killer && killer !== p) killer.kills++;
      this.emit("death", {
        id: p.id,
        owner,
        x: p.x,
        y: p.y,
        z: p.z,
        name: p.name,
        killer: killer?.name || "The void",
      });
    }
  }
  impact(b) {
    this.emit("impact", { spell: b.spell, x: b.x, y: b.y, z: b.z });
    if (b.spell !== "fireball") return;
    for (const p of this.players.values()) {
      if (!p.joined || p.health <= 0) continue;
      const d = Math.hypot(p.x - b.x, p.y + 1 - b.y, p.z - b.z);
      if (d > 3.5 || blocked(b, { x: p.x, y: p.y + 1, z: p.z })) continue;
      const n = Math.max(0.1, Math.hypot(p.x - b.x, p.z - b.z));
      p.pushX += ((p.x - b.x) / n) * (1 - d / 4) * 10;
      p.pushZ += ((p.z - b.z) / n) * (1 - d / 4) * 10;
      p.vy = Math.max(p.vy, (1 - d / 4) * 5);
      if (p.id !== b.owner) {
        p.lastPusher = b.owner;
        p.pushCreditUntil = this.time + 4;
      }
      if (p.id !== b.owner && p.shield <= this.time)
        this.hurt(p, Math.round((b.dragon ? 18 : 36) * (1 - d / 5)), b.owner);
    }
  }
  bot(p) {
    const targets = [...this.players.values()].filter(
        (t) => t.joined && t.health > 0 && t.id !== p.id,
      ),
      echoes = this.illusions.filter((t) => t.owner !== p.id);
    const options = [...echoes, ...targets].sort(
      (a, b) =>
        Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z),
    );
    const target = options[0];
    if (!target) return;
    const dist = Math.hypot(p.x - target.x, p.z - target.z),
      yaw = Math.atan2(p.x - target.x, p.z - target.z),
      clear = !blocked(
        { x: p.x, y: p.y + 1.2, z: p.z },
        { x: target.x, y: target.y + 1, z: target.z },
      );
    let dx = target.x - p.x,
      dz = target.z - p.z;
    if (dist < 10) {
      dx = Math.cos(this.time * 0.8 + p.color) * 3;
      dz = Math.sin(this.time * 0.8 + p.color) * 3;
    }
    const len = Math.hypot(dx, dz) || 1;
    let wx = dx / len,
      wz = dz / len;
    if (!clear) {
      const side = p.color % 2 ? 1 : -1;
      [wx, wz] = [-wz * side, wx * side];
    }
    const next = { x: p.x + wx * 1.5, z: p.z + wz * 1.5 };
    if (!ground(next.x, next.z)) {
      wx = -p.x / (Math.hypot(p.x, p.z) || 1);
      wz = -p.z / (Math.hypot(p.x, p.z) || 1);
    }
    const pitch =
      Math.atan2(target.y + 1 - (p.y + 1.35), dist) +
      Math.sin(this.time * 1.3 + p.color) * 0.055;
    move(
      p,
      {
        x: wx * Math.cos(yaw) - wz * Math.sin(yaw),
        z: wz * Math.cos(yaw) + wx * Math.sin(yaw),
        yaw,
        pitch,
      },
      STEP,
    );
    if (this.time > (p.nextAction || 0)) {
      p.nextAction = this.time + 1.15 + this.random() * 0.8;
      let slot = Math.floor(this.random() * 3);
      if (clear && dist < 27) this.cast(p, slot);
    }
  }
  tick() {
    this.time += STEP;
    this.fill();
    if (this.intermission) {
      if (this.time >= this.intermission) {
        this.intermission = 0;
        this.endsAt = this.time + 180;
        for (const p of this.players.values()) {
          p.kills = 0;
          p.deaths = 0;
          this.respawn(p);
        }
      }
      return;
    }
    for (const p of this.players.values()) {
      if (!p.joined) continue;
      if (p.health <= 0) {
        if (this.time >= p.respawnAt) this.respawn(p);
        continue;
      }
      p.mana = Math.min(100, p.mana + STEP * 10);
      if (p.bot) this.bot(p);
      else {
        p.budget = Math.min(0.1, p.budget + STEP);
        let count = 0;
        while (p.queue.length && p.budget >= STEP && count++ < 5) {
          const cmd = p.queue.shift();
          move(p, cmd, STEP);
          p.seq = cmd.seq;
          p.budget -= STEP;
        }
        if (!count) move(p, { yaw: p.yaw, pitch: p.pitch }, STEP);
      }
      if (p.y < -14)
        this.hurt(p, 100, p.pushCreditUntil > this.time ? p.lastPusher : null);
    }
    this.illusions = this.illusions.filter(
      (e) => e.until > this.time && this.players.get(e.owner)?.health > 0,
    );
    for (const e of this.illusions) {
      e.x = e.ax + Math.sin(this.time + e.ax) * 0.3;
      e.z = e.az + Math.cos(this.time + e.az) * 0.3;
    }
    this.dragons = this.dragons.filter(
      (d) => d.until > this.time && this.players.get(d.owner)?.health > 0,
    );
    for (const d of this.dragons) {
      const owner = this.players.get(d.owner);
      d.x += (owner.x + Math.cos(this.time + d.color) * 2 - d.x) * 0.03;
      d.z += (owner.z + Math.sin(this.time + d.color) * 2 - d.z) * 0.03;
      d.y = owner.y + 3.6 + Math.sin(this.time * 2) * 0.3;
      const t = [...this.players.values()]
        .filter(
          (p) =>
            p.joined &&
            p.health > 0 &&
            p.id !== owner.id &&
            !blocked(d, { x: p.x, y: p.y + 1, z: p.z }),
        )
        .sort(
          (a, b) =>
            Math.hypot(a.x - d.x, a.z - d.z) - Math.hypot(b.x - d.x, b.z - d.z),
        )[0];
      if (t) {
        d.yaw = Math.atan2(d.x - t.x, d.z - t.z);
        if (this.time > d.nextFire) {
          d.nextFire = this.time + 1.7;
          this.projectile(owner, "fireball", d, t, true);
        }
      }
    }
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const b = this.shots[i],
        step = b.speed * STEP,
        next = {
          x: b.x + b.dx * step,
          y: b.y + b.dy * step,
          z: b.z + b.dz * step,
        };
      b.life -= STEP;
      if (
        b.life <= 0 ||
        blocked(b, next) ||
        (next.y < 0 && ground(next.x, next.z))
      ) {
        Object.assign(b, next);
        this.impact(b);
        this.shots.splice(i, 1);
        continue;
      }
      let hit = null,
        closest = step + 1;
      const targets = [...this.players.values()]
        .filter((p) => p.joined && p.health > 0 && p.id !== b.owner)
        .concat(this.illusions.filter((e) => e.owner !== b.owner));
      for (const p of targets) {
        const radius = p.shield > this.time ? 1.2 : 0.58;
        const distance = raySphere(
          b,
          { x: b.dx, y: b.dy, z: b.dz },
          { x: p.x, y: p.y + 1, z: p.z },
          radius,
          step + 0.25,
        );
        if (distance !== null && distance < closest) {
          hit = p;
          closest = distance;
        }
      }
      if (hit) {
        if (hit.shield > this.time && b.reflects < 3) {
          const n = Math.hypot(b.x - hit.x, b.y - hit.y - 1, b.z - hit.z) || 1,
            nx = (b.x - hit.x) / n,
            ny = (b.y - hit.y - 1) / n,
            nz = (b.z - hit.z) / n,
            dot = b.dx * nx + b.dy * ny + b.dz * nz;
          b.dx -= 2 * dot * nx;
          b.dy -= 2 * dot * ny;
          b.dz -= 2 * dot * nz;
          const source = this.players.get(b.owner);
          if (source?.health > 0) {
            const dx = source.x - b.x,
              dy = source.y + 1 - b.y,
              dz = source.z - b.z,
              len = Math.hypot(dx, dy, dz) || 1;
            b.dx = dx / len;
            b.dy = dy / len;
            b.dz = dz / len;
          }
          b.owner = hit.id;
          b.reflects++;
          this.emit("reflect", { x: b.x, y: b.y, z: b.z, owner: hit.id });
          continue;
        }
        if (hit.id.startsWith("echo-")) {
          this.illusions = this.illusions.filter((e) => e !== hit);
          this.emit("impact", {
            spell: "illusion",
            x: hit.x,
            y: hit.y + 1,
            z: hit.z,
          });
        } else if (b.spell === "freeze") {
          if (hit.shield <= this.time) {
            if (this.time >= (hit.freezeGuardUntil || 0)) {
              hit.freeze = 1.8;
              hit.freezeGuardUntil = this.time + 4.5;
            }
            this.hurt(hit, 12, b.owner);
          }
          this.emit("impact", {
            spell: "freeze",
            x: hit.x,
            y: hit.y + 1,
            z: hit.z,
          });
        } else {
          Object.assign(b, next);
          this.impact(b);
          hit.lastPusher = b.owner;
        }
        this.shots.splice(i, 1);
        continue;
      }
      Object.assign(b, next);
    }
    const champion = [...this.players.values()].find((p) => p.kills >= 15);
    if (champion || this.time >= this.endsAt) {
      this.winner =
        (
          champion ||
          [...this.players.values()]
            .filter((p) => p.joined)
            .sort((a, b) => b.kills - a.kills)[0]
        )?.name || "Nobody";
      this.intermission = this.time + 7;
      this.shots = [];
      this.dragons = [];
      this.illusions = [];
    }
  }
  snapshot() {
    return {
      time: this.time,
      remaining: Math.max(0, this.endsAt - this.time),
      resetIn: Math.max(0, this.intermission - this.time),
      winner: this.winner,
      players: [...this.players.values()]
        .filter((p) => p.joined)
        .map((p) => ({
          id: p.id,
          name: p.name,
          bot: p.bot,
          x: p.x,
          y: p.y,
          z: p.z,
          vx: p.vx,
          vy: p.vy,
          vz: p.vz,
          pushX: p.pushX,
          pushZ: p.pushZ,
          grounded: p.grounded,
          freeze: p.freeze,
          yaw: p.yaw,
          pitch: p.pitch,
          jumpHeld: p.jumpHeld,
          health: p.health,
          mana: p.mana,
          kills: p.kills,
          deaths: p.deaths,
          color: p.color,
          spells: p.spells,
          selected: p.selected,
          seq: p.seq,
          shield: Math.max(0, p.shield - this.time),
          respawn: Math.max(0, p.respawnAt - this.time),
          castAt: p.castAt,
          castSpell: p.castSpell,
          cooldowns: Object.fromEntries(
            Object.entries(p.cooldowns).map(([id, t]) => [
              id,
              Math.max(0, t - this.time),
            ]),
          ),
        })),
      shots: this.shots.map((b) => ({ ...b })),
      illusions: this.illusions,
      dragons: this.dragons,
    };
  }
}
