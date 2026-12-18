(function (root) {
  "use strict";
  const D =
    root.DungeonData ||
    (typeof require === "function" ? require("./dungeon-data.js") : {});
  const Gear =
    root.DungeonGear ||
    (typeof require === "function" ? require("./gear.js") : null);
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const finite = (n, fallback = 0) =>
    Number.isFinite(Number(n)) ? Number(n) : fallback;
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  const DIRS = Array.from({ length: 8 }, (_, i) => ({
    x: Math.cos((i * Math.PI) / 4),
    y: Math.sin((i * Math.PI) / 4),
  }));
  const MINI_STATE = new WeakMap();
  const INTERACTIVE = new Set([
    "chest",
    "rune",
    "inscription",
    "reset",
    "mirror",
    "stairs",
    "merchant",
    "campfire",
    "arenaWard",
  ]);

  // A local tactical controller. It observes the same room and uses the same
  // indexed actions and movement rules as a human; it never changes combat stats.
  class DungeonCompanion {
    constructor(game, index = 1, state = null) {
      this.game = game;
      this.index = Math.max(0, Math.floor(finite(index, 1)));
      const s = state && state.version === 1 ? state : {};
      this.seed =
        finite(
          s.seed,
          (finite(game.seed, 7919) ^ Math.imul(this.index + 1, 2654435761)) >>>
            0,
        ) >>> 0 || 9173;
      this.time = clamp(finite(s.time), 0, 1e8);
      this.caution = clamp(finite(s.caution, 0.25), 0.15, 0.95);
      this.hitsTaken = clamp(Math.floor(finite(s.hitsTaken)), 0, 1e7);
      this.rescues = clamp(Math.floor(finite(s.rescues)), 0, 1e7);
      this.reviveWatch = null;
      this.evades = clamp(Math.floor(finite(s.evades)), 0, 1e7);
      this.roomsFollowed = clamp(Math.floor(finite(s.roomsFollowed)), 0, 1e7);
      this.intent = "Following";
      this.speech = "";
      this.speechUntil = 0;
      this.nextSpeech = this.time + clamp(finite(s.speechCooldown), 0, 20);
      this.nextDecision = 0;
      this.nextPotion = 0;
      this.nextGear = 0;
      this.lastGearFingerprint = null;
      this.nextBuy = 0;
      this.nextInteract = 0;
      this.targetId = null;
      this.targetReadyAt = 0;
      this.recentDamage = 0;
      this.lastHealth =
        game.players && game.players[this.index]
          ? game.players[this.index].hp
          : 0;
      this.lastMaxHealth =
        game.players && game.players[this.index]
          ? game.players[this.index].maxHp
          : 1;
      this.roomRef = null;
      this.nav = null;
      this.nextNavBuild = 0;
      this.decisions = 0;
      this.input = this.idle();
    }

    idle() {
      const p = this.game.players && this.game.players[this.index];
      return {
        x: 0,
        y: 0,
        aimX: p ? p.x + Math.cos(p.facing || 0) : 0,
        aimY: p ? p.y + Math.sin(p.facing || 0) : 0,
        attack: false,
        dodge: false,
        skill: false,
        race: false,
      };
    }

    random() {
      let t = (this.seed = (this.seed + 0x6d2b79f5) >>> 0);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    say(text) {
      if (this.time < this.nextSpeech) return;
      this.speech = text;
      this.speechUntil = this.time + 4.5;
      this.nextSpeech = this.time + 9 + this.random() * 4;
    }

    action(name, ...args) {
      const g = this.game;
      if (typeof g[name] !== "function") return false;
      const previousPlayer = g.p,
        previousStats = g.stats;
      try {
        return g[name](...args, this.index);
      } finally {
        // Public methods currently use _withPlayer. Preserve these exact aliases
        // even when a future action throws or recalculates the partner's stats.
        g.p = previousPlayer;
        g.stats = previousStats;
      }
    }

    save() {
      return {
        version: 1,
        seed: this.seed >>> 0,
        time: this.time,
        caution: this.caution,
        hitsTaken: this.hitsTaken,
        rescues: this.rescues,
        evades: this.evades,
        roomsFollowed: this.roomsFollowed,
        speechCooldown: Math.max(0, this.nextSpeech - this.time),
      };
    }

    step(dt) {
      this.time += clamp(finite(dt), 0, 0.25);
      const g = this.game,
        p = g.players && g.players[this.index],
        leader = g.players && g.players[0];
      if (this.reviveWatch && this.reviveWatch.hp > 0) {
        if (p && p.hp > 0 && distance(p, this.reviveWatch) < 1.6 &&
          (this.reviveWatch.revivedBy === undefined || this.reviveWatch.revivedBy === this.index)) {
          this.rescues++;
          this.say("You're back. Stay beside me.");
        }
        this.reviveWatch = null;
      }
      if (this.time >= this.speechUntil) this.speech = "";
      if (!p || !leader || !g.room || g.status !== "active" || p.hp <= 0) {
        this.intent = p && p.hp <= 0 ? "Downed" : "Waiting";
        this.input = this.idle();
        return { ...this.input };
      }
      const delta =
        this.lastMaxHealth === p.maxHp
          ? Math.max(0, this.lastHealth - p.hp)
          : 0;
      if (delta > 0) {
        this.hitsTaken++;
        this.recentDamage = Math.min(
          1,
          this.recentDamage + delta / Math.max(1, p.maxHp),
        );
        this.caution = Math.min(
          0.95,
          this.caution + (delta / Math.max(1, p.maxHp)) * 0.65,
        );
      }
      this.lastHealth = p.hp;
      this.lastMaxHealth = p.maxHp;
      const elapsed = clamp(finite(dt), 0, 0.25);
      this.recentDamage *= Math.exp(-elapsed / 7);
      this.caution += (0.25 - this.caution) * elapsed * 0.008;
      if (this.roomRef !== g.room) {
        if (this.roomRef) this.roomsFollowed++;
        this.roomRef = g.room;
        this.nav = null;
        this.nextNavBuild = 0;
        this.targetId = null;
        this.reviveWatch = null;
        this.nextDecision = 0;
        this.input = this.idle();
      }
      // Loot may arrive between tactical decisions. Check every simulation step
      // so the first break between attack/dodge animations can apply upgrades.
      this.autoEquip(p);
      if (this.time + 1e-9 < this.nextDecision) return { ...this.input };
      this.nextDecision = this.time + 0.12 + this.random() * 0.1;
      this.decisions++;
      this.input = this.decide(p, leader);
      this.lastHealth = p.hp;
      this.lastMaxHealth = p.maxHp;
      return { ...this.input };
    }

    walkable(x, y, radius = 0.32) {
      const g = this.game,
        r = g.room;
      if (
        !r ||
        !Number.isFinite(x + y) ||
        x < radius + 0.6 ||
        y < radius + 0.6 ||
        x > r.w - radius - 0.6 ||
        y > r.h - radius - 0.6
      )
        return false;
      if (typeof g._walkable === "function") {
        if (!g._walkable(x, y, radius)) return false;
      } else if (r.tiles) {
        for (const dx of [-radius, radius])
          for (const dy of [-radius, radius])
            if (r.tiles[Math.floor(y + dy)]?.[Math.floor(x + dx)] === 1)
              return false;
      }
      // Every living player can trigger an automatic exit. Stay behind the
      // threshold and let the human choose when to take the whole party through.
      if ((r.exits || []).some((e) => Math.hypot(e.x - x, e.y - y) < 1.65))
        return false;
      if (
        (r.fixtures || []).some(
          (f) =>
            f.kind === "crate" &&
            Math.abs(f.x - x) < radius + 0.48 &&
            Math.abs(f.y - y) < radius + 0.48,
        )
      )
        return false;
      if (
        (r.terrain || []).some(
          (t) =>
            t.solid &&
            Math.hypot(t.x - x, t.y - y) < (t.radius || 0.7) + radius,
        )
      )
        return false;
      return true;
    }

    clearPath(a, b, radius = 0.32) {
      const n = Math.max(1, Math.ceil(distance(a, b) / 0.24));
      if (n > 220) return false;
      for (let i = 1; i <= n; i++)
        if (
          !this.walkable(
            a.x + ((b.x - a.x) * i) / n,
            a.y + ((b.y - a.y) * i) / n,
            radius,
          )
        )
          return false;
      return true;
    }

    visible(a, b) {
      return (
        typeof this.game._lineOfSight !== "function" ||
        this.game._lineOfSight(a, b)
      );
    }

    danger(point, horizon = 0.35) {
      const g = this.game;
      let risk = 0;
      for (const h of (g.hazards || []).slice(0, 80)) {
        if (!h.warning && h.time <= 0) continue;
        const edge = h.w
          ? Math.max(
              Math.abs(point.x - h.x) - h.w / 2,
              Math.abs(point.y - h.y) - h.h / 2,
            )
          : distance(point, h) - (h.radius || 1);
        if (edge > 1) continue;
        const weight = h.warning ? (h.time < 0.45 ? 10 : 5.5) : 12;
        risk += weight * clamp((0.9 - edge) / 1.2, 0, 1.5);
      }
      for (const s of (g.projectiles || []).slice(0, 160)) {
        if (s.owner !== "enemy" || s.ttl <= 0 || distance(point, s) > 11)
          continue;
        const speed2 = s.vx * s.vx + s.vy * s.vy;
        const t =
          speed2 > 0.01
            ? clamp(
                ((point.x - s.x) * s.vx + (point.y - s.y) * s.vy) / speed2,
                0,
                Math.min(0.6, s.ttl),
              )
            : 0;
        const near = Math.hypot(
          point.x - s.x - s.vx * t,
          point.y - s.y - s.vy * t,
        );
        if (near < 0.95)
          risk += 9 * (1 - near / 0.95) * (t < horizon ? 1 : 0.55);
      }
      for (const e of (g.enemies || []).slice(0, 50)) {
        if (e.hp <= 0) continue;
        const d = distance(point, e);
        if (d < 1.25) risk += (1.25 - d) * 4;
        const a = e.attack;
        if (a && ["charge", "dash", "shieldrush"].includes(a.kind)) {
          const dx = point.x - e.x,
            dy = point.y - e.y,
            ca = Math.cos(a.angle),
            sa = Math.sin(a.angle);
          const along = dx * ca + dy * sa,
            across = Math.abs(-dx * sa + dy * ca);
          if (
            along > -0.4 &&
            along < (a.kind === "charge" ? 9.5 : 5.5) &&
            across < 1.5
          )
            risk += (a.timer < 0.4 ? 12 : 7) * (1 - across / 1.8);
        }
      }
      for (const t of (g.room.terrain || []).slice(0, 20))
        if (t.active && distance(point, t) < (t.radius || 1) + 0.7)
          risk += t.solid ? 9 : 2.5;
      return Math.min(100, risk);
    }

    navigate(p, target) {
      const direct = { x: target.x - p.x, y: target.y - p.y },
        length = Math.hypot(direct.x, direct.y);
      if (length < 0.2) return { x: 0, y: 0 };
      if (this.clearPath(p, target))
        return { x: direct.x / length, y: direct.y / length };
      const r = this.game.room,
        w = r.w | 0,
        h = r.h | 0;
      if (w < 3 || h < 3 || w * h > 4096)
        return { x: direct.x / length, y: direct.y / length };
      const key = Math.floor(target.x) + ":" + Math.floor(target.y);
      if (
        !this.nav ||
        this.nav.room !== r ||
        (this.time >= this.nextNavBuild &&
          (this.nav.key !== key || this.time >= this.nav.expires))
      ) {
        let goal = null,
          nearest = Infinity;
        const tx = Math.floor(target.x),
          ty = Math.floor(target.y);
        for (let y = Math.max(1, ty - 3); y <= Math.min(h - 2, ty + 3); y++)
          for (let x = Math.max(1, tx - 3); x <= Math.min(w - 2, tx + 3); x++) {
            const d = Math.hypot(x + 0.5 - target.x, y + 0.5 - target.y);
            if (d < nearest && this.walkable(x + 0.5, y + 0.5)) {
              goal = y * w + x;
              nearest = d;
            }
          }
        if (goal !== null) {
          const field = new Int16Array(w * h),
            queue = new Int16Array(w * h);
          field.fill(-1);
          queue[0] = goal;
          field[goal] = 0;
          let count = 1;
          for (let i = 0; i < count; i++) {
            const cell = queue[i],
              x = cell % w,
              y = Math.floor(cell / w);
            for (const next of [cell - 1, cell + 1, cell - w, cell + w]) {
              const nx = next % w,
                ny = Math.floor(next / w);
              if (
                nx < 1 ||
                ny < 1 ||
                nx >= w - 1 ||
                ny >= h - 1 ||
                field[next] >= 0 ||
                Math.abs(nx - x) + Math.abs(ny - y) !== 1 ||
                !this.walkable(nx + 0.5, ny + 0.5)
              )
                continue;
              field[next] = field[cell] + 1;
              queue[count++] = next;
            }
          }
          this.nav = { room: r, key, field, w, h, expires: this.time + 0.8 };
        } else this.nav = null;
        this.nextNavBuild = this.time + 0.35;
      }
      if (!this.nav) return { x: direct.x / length, y: direct.y / length };
      let best = null,
        score = Infinity;
      const gx = clamp(Math.floor(p.x), 1, w - 2),
        gy = clamp(Math.floor(p.y), 1, h - 2);
      for (const [x, y] of [
        [gx, gy],
        [gx - 1, gy],
        [gx + 1, gy],
        [gx, gy - 1],
        [gx, gy + 1],
      ]) {
        const cell = y * w + x,
          point = { x: x + 0.5, y: y + 0.5 };
        if (
          x < 1 ||
          y < 1 ||
          x >= w - 1 ||
          y >= h - 1 ||
          this.nav.field[cell] < 0 ||
          !this.clearPath(p, point)
        )
          continue;
        const value = this.nav.field[cell] + distance(p, point) * 0.3;
        if (value < score) {
          score = value;
          best = point;
        }
      }
      if (!best) return { x: direct.x / length, y: direct.y / length };
      const n = Math.max(0.01, distance(best, p));
      return {
        x: (best.x - p.x) / n,
        y: (best.y - p.y) / n,
        waypoint: best,
        distance: n,
      };
    }

    steer(p, goal, avoiding) {
      const remaining = distance(p, goal);
      if (remaining < 0.3 && this.danger(p) < 1) return { x: 0, y: 0 };
      const nav = this.navigate(p, goal);
      const reach = clamp(
        finite(p.stats && p.stats.speed, 4.6) * 0.24 + 0.15,
        1.15,
        1.8,
      );
      // A detour can briefly lead away from the final goal. Follow the next
      // reachable cell, shortening both the probe and movement at tight turns.
      const localGoal = nav.waypoint || goal;
      const travel = nav.waypoint
        ? Math.min(reach, Math.max(0.12, nav.distance))
        : reach;
      let best = { x: 0, y: 0 },
        score = -this.danger(p) * (avoiding ? 5.6 : 4.3);
      for (const dir of DIRS) {
        const point = { x: p.x + dir.x * travel, y: p.y + dir.y * travel };
        if (!this.clearPath(p, point)) continue;
        const progress = distance(p, localGoal) - distance(point, localGoal);
        let value =
          (dir.x * nav.x + dir.y * nav.y) * 1.3 + progress * 1.2 - 0.35;
        value -= this.danger(point) * (avoiding ? 5 : 3.7);
        const halfway = { x: p.x + dir.x * 0.4, y: p.y + dir.y * 0.4 };
        value -= this.danger(halfway) * 0.6;
        if (value > score) {
          score = value;
          best = dir;
        }
      }
      const speed = nav.waypoint
        ? clamp(travel / reach, 0.08, 1)
        : !avoiding && this.danger(p) < 1
          ? clamp(remaining / Math.max(0.5, reach), 0.2, 1)
          : 1;
      return {
        x: Math.abs(best.x) < 1e-6 ? 0 : best.x * speed,
        y: Math.abs(best.y) < 1e-6 ? 0 : best.y * speed,
      };
    }

    itemScore(item, p) {
      return Gear ? Gear.score(item, p, D) : 0;
    }

    gearFingerprint(p) {
      return JSON.stringify([
        p.classId,
        p.equipped,
        (p.inventory || []).map((item) => item && [item.id, item.kind, item.baseId,
          item.rarity, item.level, item.multiplier, item.passive, item.passives]),
      ]);
    }

    autoEquip(p) {
      if (!Gear || !p || p.hp <= 0 || this.game.status !== "active") return false;
      const fingerprint = this.gearFingerprint(p);
      if (fingerprint === this.lastGearFingerprint && this.time < this.nextGear) return false;
      if ([p.attackTime, p.dodgeTime, p.chargeTime, p.chargeDash].some((timer) => finite(timer) > 0)) return false;
      let changed = false;
      if (typeof this.game.equipBest === "function") {
        changed = !!this.action("equipBest");
      } else {
        const best = Gear.bestEquipment(p.inventory, p, D);
        for (const kind of ["weapon", "armor", "charm"])
          if (best[kind] && best[kind].id !== p.equipped?.[kind])
            changed = !!this.action("equip", best[kind].id) || changed;
      }
      this.lastGearFingerprint = this.gearFingerprint(p);
      this.nextGear = this.time + 1;
      return changed;
    }

    manageGear(p, safe, leader) {
      // Combat danger only gates shopping. Inventory upgrades are useful in a
      // fight and are applied as soon as the current animation has finished.
      this.autoEquip(p);
      if (!safe) return;
      const r = this.game.room;
      if (
        r.type !== "merchant" ||
        this.time < this.nextBuy ||
        distance(p, leader) > 6
      )
        return;
      const merchant = (r.fixtures || []).find((f) => f.kind === "merchant");
      if (!merchant || distance(p, merchant) > 4) return;
      this.nextBuy = this.time + 4;
      for (const offer of (r.offers || []).slice(0, 12)) {
        const price = typeof this.game.offerPrice === "function"
          ? this.game.offerPrice(offer, this.index) : offer.price;
        if (offer.sold || price > p.coins) continue;
        if (offer.kind === "potion" && p.potions < Math.min(2, p.maxPotions)) {
          if (this.action("buy", offer.id)) {
            this.say("I've restocked our healing supplies.");
            break;
          }
        }
        if (
          offer.item &&
          p.inventory.length < 36 &&
          p.coins - price >= 20
        ) {
          const current = p.inventory.find(
            (i) => p.equipped[offer.item.kind] === i.id,
          );
          if (
            this.itemScore(offer.item, p) >
              this.itemScore(current, p) * 1.22 + 1 &&
            this.action("buy", offer.id)
          ) {
            this.nextGear = 0;
            break;
          }
        }
      }
    }

    raceInput(p, risk, enemies) {
      const g = this.game;
      const ability = typeof g.raceAbility === "function" ? g.raceAbility(this.index)
        : D.raceAbilities && D.raceAbilities[p.classId];
      if (!ability || finite(p.raceCooldown) > 0
        || [p.attackTime, p.dodgeTime, p.chargeTime, p.chargeDash].some((timer) => finite(timer) > 0)) return false;
      const radius = finite(ability.radius, 6);
      const near = enemies.filter((enemy) => distance(enemy, p) < radius);
      if (ability.kind === "defensive_rally") {
        return (risk >= 1 || near.length > 0)
          && (g.players || []).some((ally) => ally.hp > 0 && ally.hp < ally.maxHp * 0.75 && distance(ally, p) < radius);
      }
      if (ability.kind === "pickpocket") {
        return risk < 1 && enemies.every((enemy) => distance(enemy, p) >= radius)
          && (g.enemies || []).some((enemy) => enemy.dead && !enemy.pickpocketed && distance(enemy, p) < radius);
      }
      if (ability.kind === "arcane_ward") {
        return risk >= 1.5 || near.filter((enemy) => distance(enemy, p) < 4.5).length >= 2
          || (near.length > 0 && p.hp < p.maxHp * 0.6);
      }
      if (ability.kind === "soul_harvest") {
        return near.length >= 2 || (near.length > 0 && p.hp < p.maxHp * 0.7);
      }
      return false;
    }

    selectTarget(p, leader) {
      let best = null,
        score = Infinity;
      for (const e of (this.game.enemies || []).slice(0, 50)) {
        if (
          e.hp <= 0 ||
          distance(e, p) > 16 ||
          (leader.hp > 0 && distance(e, leader) > 13)
        )
          continue;
        let value = distance(e, p) + (this.visible(p, e) ? 0 : 4);
        if (e.id === this.targetId) value -= 1.1;
        if (leader.hp > 0 && distance(e, leader) < 3) value -= 2;
        if (
          e.kind === "ritualist" ||
          e.kind === "necromancer" ||
          e.kind === "thorn_shaman"
        )
          value -= 0.7;
        if (value < score) {
          score = value;
          best = e;
        }
      }
      if ((best && best.id) !== this.targetId) {
        this.targetId = best ? best.id : null;
        this.targetReadyAt = this.time + 0.12 + this.random() * 0.13;
      }
      return best;
    }

    combatGoal(p, leader, enemy, weapon, low) {
      const ranged = weapon.type === "ranged",
        reach = weapon.range || 2;
      const ideal = ranged
        ? Math.min(reach * 0.65, 7.2) + this.caution * 1.6
        : low
          ? Math.max(4.3, reach + 1.3)
          : Math.max(1.2, reach * 0.72);
      let best = null,
        score = Infinity;
      for (const dir of DIRS) {
        const point = {
          x: enemy.x + dir.x * ideal,
          y: enemy.y + dir.y * ideal,
        };
        if (
          !this.walkable(point.x, point.y) ||
          (leader.hp > 0 && distance(point, leader) > 10)
        )
          continue;
        let value = distance(p, point) * 0.65 + this.danger(point) * 4;
        if (!this.visible(point, enemy)) value += 7;
        // Move behind frontal armor instead of repeatedly striking its shield.
        if (enemy.kind === "ironbound") {
          const angle = Math.atan2(point.y - enemy.y, point.x - enemy.x);
          if (
            Math.abs(angleDiff(angle, enemy.facing || 0)) < 1.2 &&
            !enemy.attack
          )
            value += 7;
        }
        if (value < score) {
          score = value;
          best = point;
        }
      }
      return best || { x: enemy.x, y: enemy.y };
    }

    nearbyLoot(p, leader, threatened) {
      let best = null,
        score = Infinity;
      for (const d of (this.game.drops || []).slice(0, 100)) {
        if (
          d.collected ||
          distance(p, d) > (threatened ? 3 : 4.8) ||
          (leader.hp > 0 && distance(leader, d) > 7)
        )
          continue;
        if (d.kind === "health" && p.hp >= p.maxHp * 0.86) continue;
        if (d.kind === "potion" && p.potions >= p.maxPotions) continue;
        if (threatened && !(d.kind === "health" && p.hp < p.maxHp * 0.4))
          continue;
        if ((this.game.players || []).some((other, i) => other !== p && other.hp > 0 && (distance(other, d) + 0.25 < distance(p, d) || (i < this.index && distance(other, d) <= distance(p, d) + 0.02))))
          continue;
        const risk = this.danger(d);
        if (risk > 2 || !this.walkable(d.x, d.y)) continue;
        let value = distance(p, d) + risk * 3;
        if (d.kind === "health") value -= 2;
        if (d.kind === "item") value -= 0.6;
        if (value < score) {
          score = value;
          best = d;
        }
      }
      return best;
    }

    reviveTarget(p) {
      let best = null, score = Infinity;
      const party = this.game.players || [];
      for (const ally of party) {
        if (ally === p || ally.hp > 0) continue;
        const ownDistance = distance(p, ally);
        const closerPartner = party.some((other, i) => other !== p && other !== ally && other.controller === "ai" && other.hp > 0 && (distance(other, ally) + 0.2 < ownDistance || (i < this.index && Math.abs(distance(other, ally) - ownDistance) <= 0.2)));
        if (closerPartner) continue;
        const rank = ownDistance - (ownDistance < 1.1 ? 4 : 0) - (ally === party[0] ? 2 : 0) - (ally.controller === "human" ? 0.5 : 0);
        if (rank < score) { best = ally; score = rank; }
      }
      return best;
    }

    reviveGoal(p, ally) {
      // Stop beside the fallen hero, inside the automatic revive circle.
      // Never walk onto the body or spend an interaction/health payment.
      let best = ally, score = Infinity;
      const angle = Math.atan2(p.y - ally.y, p.x - ally.x);
      for (let i = 0; i < 8; i++) {
        const a = angle + i * Math.PI / 4;
        const point = { x: ally.x + Math.cos(a) * 0.75, y: ally.y + Math.sin(a) * 0.75 };
        if (!this.walkable(point.x, point.y)) continue;
        const value = distance(p, point) + this.danger(point) * 3;
        if (value < score) { best = point; score = value; }
      }
      return best;
    }

    restGoal(p, leader, safe) {
      if (
        !safe ||
        p.hp > p.maxHp * 0.55 ||
        (this.game.players || []).some((other) => other !== p && other.controller !== "ai" && other.hp > 0 && other.hp < other.maxHp * 0.65)
      )
        return null;
      let best = null,
        score = Infinity;
      const fixtures = this.game.room.fixtures || [];
      const nearestInteraction = (point) =>
        fixtures
          .filter(
            (f) =>
              INTERACTIVE.has(f.kind) &&
              !(f.kind === "chest" && f.opened) &&
              distance(point, f) < 2.5,
          )
          .sort((a, b) => distance(point, a) - distance(point, b))[0];
      for (const fire of fixtures
        .filter((f) => f.kind === "campfire" && !f.used)
        .slice(0, 3)) {
        if (
          distance(p, fire) > 8 ||
          (leader.hp > 0 && distance(leader, fire) > 7)
        )
          continue;
        if (
          distance(p, fire) < 2.35 &&
          !(this.game.players || []).some((other) => other !== p && other.hp <= 0 && distance(p, other) < 2.6) &&
          nearestInteraction(p) === fire &&
          this.time >= this.nextInteract
        ) {
          this.nextInteract = this.time + 1.5;
          if (this.action("interact")) {
            this.say(
              leader.hp <= 0
                ? "The fire will help. Then I'll come for you."
                : "A little warmth. Ready to move.",
            );
            return { x: p.x, y: p.y };
          }
        }
        for (const dir of DIRS) {
          const point = { x: fire.x + dir.x * 1.9, y: fire.y + dir.y * 1.9 };
          if (
            !this.walkable(point.x, point.y) ||
            this.danger(point) > 1 ||
            (this.game.players || []).some((other) => other !== p && other.hp <= 0 && distance(point, other) < 2.8) ||
            nearestInteraction(point) !== fire
          )
            continue;
          const value = distance(p, point);
          if (value < score) {
            score = value;
            best = point;
          }
        }
      }
      return best;
    }

    decide(p, leader) {
      const input = this.idle(),
        g = this.game;
      let risk = this.danger(p);
      if (
        p.hp < p.maxHp * 0.45 &&
        p.potions > 0 &&
        this.time >= this.nextPotion
      ) {
        this.nextPotion = this.time + 2.5;
        if (this.action("usePotion"))
          this.say("Taking a draught. I've got your flank.");
      }
      const enemies = (g.enemies || []).filter((e) => e.hp > 0);
      const close = enemies.filter((e) => distance(e, p) < 4.5);
      input.race = this.raceInput(p, risk, enemies);
      this.manageGear(p, risk < 1 && close.length === 0, leader);
      const weapon =
        typeof g.weapon === "function"
          ? g.weapon(this.index)
          : (D.weapons && D.weapons[p.weaponId]) || {
              type: "melee",
              range: 2.2,
            };
      const target = this.selectTarget(p, leader);
      const ability = typeof g.ability === "function" ? g.ability(this.index) : weapon.ability || (D.weaponAbilities && D.weaponAbilities[p.weaponId]);
      const low = p.hp / Math.max(1, p.maxHp) < 0.4 || this.recentDamage > 0.25;
      let goal, intent;
      const fallen = this.reviveTarget(p);
      if (ability && ability.kind === "sanctuary" && p.skillCooldown <= 0 && p.dodgeTime <= 0 && !(p.chargeTime > 0 || p.chargeDash > 0) && (g.players || []).some((ally) => ally.hp > 0 && ally.hp < ally.maxHp * 0.55 && distance(ally, p) < finite(ability.radius, 4.5))) input.skill = true;
      if (fallen && distance(p, fallen) <= 1.05 && risk <= 2.5) {
        this.reviveWatch = fallen;
        this.intent = "Reviving";
        return input;
      }
      const rest = this.restGoal(p, leader, risk < 1 && close.length === 0);
      const loot = this.nearbyLoot(p, leader, close.length > 0);
      if (fallen) {
        goal = this.reviveGoal(p, fallen);
        intent = "Reviving";
        this.say("Hold on. I'm coming.");
      } else if (rest) {
        goal = rest;
        intent = "Recovering";
      } else if (loot && (!target || low)) {
        goal = loot;
        intent =
          loot.kind === "health" ? "Finding healing" : "Collecting supplies";
      } else if (leader.hp > 0 && distance(p, leader) > 10) {
        goal = leader;
        intent = "Rejoining";
      } else if (target) {
        goal = this.combatGoal(p, leader, target, weapon, low);
        intent = low
          ? "Keeping distance"
          : target.kind === "ironbound"
            ? "Flanking"
            : weapon.type === "ranged"
              ? "Supporting"
              : "Fighting";
      } else {
        const angle =
          finite(leader.facing, -Math.PI / 2) + (this.index % 2 ? 2.5 : -2.5);
        goal = {
          x: leader.x + Math.cos(angle) * 2.1,
          y: leader.y + Math.sin(angle) * 2.1,
        };
        if (!this.walkable(goal.x, goal.y)) goal = leader;
        intent = distance(p, goal) < 0.9 ? "Holding position" : "Following";
      }
      if (risk > 2) {
        intent = "Evading";
        this.caution = Math.min(0.95, this.caution + 0.0015);
        this.say("Keep clear of the marked ground.");
      }
      const movement = this.steer(p, goal, risk > 2 || low);
      input.x = movement.x;
      input.y = movement.y;
      if (target && this.visible(p, target)) {
        const a = Math.atan2(target.y - p.y, target.x - p.x),
          snapped = Math.round(a / (Math.PI / 4)) * (Math.PI / 4);
        const d = distance(p, target);
        input.aimX = p.x + Math.cos(snapped) * Math.max(2, d);
        input.aimY = p.y + Math.sin(snapped) * Math.max(2, d);
        const tolerance =
          weapon.type === "ranged"
            ? Math.atan2((target.radius || 0.4) + 0.24, Math.max(0.5, d)) +
              0.035
            : (weapon.arc || 1.7) * 0.5;
        const aligned = Math.abs(angleDiff(a, snapped)) < tolerance;
        input.attack =
          this.time >= this.targetReadyAt &&
          aligned &&
          d < (weapon.range || 2) + (target.radius || 0.4) - 0.1 &&
          !(p.chargeTime > 0 || p.chargeDash > 0) &&
          !(low && weapon.type !== "ranged" && risk > 2);
        if (input.attack && intent === "Reviving") intent = "Clearing a path";
        if (
          this.time >= this.targetReadyAt &&
          p.skillCooldown <= 0 &&
          p.dodgeTime <= 0 &&
          !(p.chargeTime > 0 || p.chargeDash > 0)
        ) {
          if (ability) {
            const radius = finite(ability.radius, 4.8);
            const range = finite(ability.range, weapon.type === "ranged" ? weapon.range : 8);
            const near = enemies.filter((e) => distance(e, p) < radius);
            if (ability.kind === "rush") {
              const travel = finite(ability.duration, 0.7) * 10.5 + 0.15;
              const end = { x: p.x + Math.cos(snapped) * travel, y: p.y + Math.sin(snapped) * travel };
              const middle = { x: p.x + Math.cos(snapped) * travel * 0.5, y: p.y + Math.sin(snapped) * travel * 0.5 };
              input.skill = !fallen && !low && risk < 1 && d > 2.8 && d < 9 && aligned && this.clearPath(p, end) && this.danger(end) < 1.5 && this.danger(middle) < 1.5 && close.filter((e) => distance(e, p) < 2.3).length === 0;
              if (input.skill) { input.x = 0; input.y = 0; }
            } else if (ability.kind === "sanctuary") {
              input.skill = (g.players || []).some((ally) => ally.hp > 0 && ally.hp < ally.maxHp * 0.72 && distance(ally, p) < radius) || near.length >= 2;
            } else if (ability.kind === "dawn") {
              input.skill = near.length >= 2 || (near.length > 0 && (p.hp < p.maxHp * 0.8 || target.boss || target.miniboss || fallen));
            } else if (["quake", "frost_nova", "venom_cloud"].includes(ability.kind)) {
              input.skill = near.length >= 2 || (near.length > 0 && (target.boss || target.miniboss || low || fallen));
            } else if (ability.kind === "thunder") {
              input.skill = d < radius;
            } else if (ability.kind === "impale") {
              input.skill = d < range && Math.abs(angleDiff(a, snapped)) < 0.28;
            } else {
              input.skill = d < range && (ability.kind === "homing_prism" || aligned);
            }
          } else if (p.classId === "arcanist")
            input.skill =
              close.length >= 2 ||
              (risk > 4 && close.length > 0) ||
              (fallen && close.length > 0);
          else if (p.classId === "rogue")
            input.skill =
              aligned &&
              d < 10 &&
              (close.length >= 2 || target.boss || target.miniboss);
          else if (
            p.classId === "knight" &&
            !fallen &&
            !low &&
            risk < 1 &&
            d > 2.8 &&
            d < 7 &&
            aligned
          ) {
            const end = {
              x: p.x + Math.cos(snapped) * 3.6,
              y: p.y + Math.sin(snapped) * 3.6,
            };
            input.skill =
              this.clearPath(p, end) &&
              this.danger(end) < 1.5 &&
              close.filter((e) => distance(e, p) < 2.3).length === 0;
            if (input.skill) {
              input.x = 0;
              input.y = 0;
            }
          }
        }
      }
      const cost = p.classId === "rogue" ? 24 : 30;
      if (
        risk > 4 &&
        p.dodgeCooldown <= 0 &&
        p.stamina >= cost &&
        (input.x || input.y)
      ) {
        const length = p.classId === "rogue" ? 4.65 : 3.4;
        const end = { x: p.x + input.x * length, y: p.y + input.y * length };
        if (
          this.clearPath(p, end) &&
          this.danger(end) < Math.max(2, risk * 0.55)
        ) {
          input.dodge = true;
          input.skill = false;
          this.evades++;
          intent = "Evading";
        }
      }
      // Never allow a queued dash/charge to carry the partner through a door.
      if (p.chargeTime > 0 || p.chargeDash > 0) {
        input.x = 0;
        input.y = 0;
        const activeAbility = D.weaponAbilities && D.weaponAbilities[p.activeAbility] || ability;
        const travel = activeAbility && activeAbility.kind === "rush" ? (p.chargeDash > 0 ? p.chargeDash : finite(activeAbility.duration, 0.7)) * 10.5 + 0.1 : 3.6;
        const end = {
          x: p.x + Math.cos(p.chargeAngle) * travel,
          y: p.y + Math.sin(p.chargeAngle) * travel,
        };
        if (
          (!this.clearPath(p, end) || risk > 4) &&
          p.dodgeCooldown <= 0 &&
          p.stamina >= cost
        ) {
          let escape = null,
            best = Infinity;
          for (const dir of DIRS) {
            const landing = { x: p.x + dir.x * 3.4, y: p.y + dir.y * 3.4 };
            if (!this.clearPath(p, landing)) continue;
            const value =
              this.danger(landing) * 4 + distance(landing, leader) * 0.1;
            if (value < best) {
              best = value;
              escape = dir;
            }
          }
          if (escape) {
            input.x = escape.x;
            input.y = escape.y;
            input.dodge = true;
            input.skill = false;
          }
        }
      }
      this.intent = intent;
      return input;
    }

    static minigameInput(mini, index = 1) {
      const p = mini && mini.players && mini.players[index];
      const idle = { x: 0, y: 0, attack: false, dodge: false, interact: false };
      if (!p || p.hp <= 0 || mini.status !== "active") return idle;
      let group = MINI_STATE.get(mini);
      if (!group || group.id !== mini.id || mini.time < group.lastTime) {
        group = { id: mini.id, lastTime: mini.time, players: {} };
        MINI_STATE.set(mini, group);
      }
      group.lastTime = mini.time;
      const state =
        group.players[index] ||
        (group.players[index] = {
          memory: [],
          round: -1,
          phase: "",
          readyAt: 0,
          confirmAt: 0,
        });
      const bounds = mini.bounds || {
        left: 52,
        right: 668,
        top: 116,
        bottom: 368,
      };
      const legal = (q) =>
        q.x >= bounds.left &&
        q.x <= bounds.right &&
        q.y >= bounds.top &&
        q.y <= bounds.bottom &&
        (typeof mini.walkable !== "function" || mini.walkable(q, 10));
      const danger = (q) => {
        let risk = 0;
        for (const h of (mini.hazards || []).slice(0, 24)) {
          const age = finite(h.age),
            delay = finite(h.delay, 1),
            active = h.warning === false || age >= delay;
          if (h.duration && age >= delay + h.duration) continue;
          const edge = distance(q, h) - finite(h.radius, 30);
          if (edge < 16)
            risk += clamp((16 - edge) / 25, 0, 2) * (active ? 5 : 3);
        }
        for (const b of (mini.bolts || []).slice(0, 36)) {
          if (finite(b.age) < finite(b.delay) - 0.45) continue;
          const speed2 = b.vx * b.vx + b.vy * b.vy;
          const t =
            speed2 > 0
              ? clamp(
                  ((q.x - b.x) * b.vx + (q.y - b.y) * b.vy) / speed2,
                  0,
                  0.4,
                )
              : 0;
          const near = Math.hypot(q.x - b.x - b.vx * t, q.y - b.y - b.vy * t);
          if (near < 23) risk += (1 - near / 23) * 7;
        }
        for (const b of (mini.bats || []).slice(0, 12)) {
          const near = distance(q, b);
          if (near < 37) risk += (1 - near / 37) * 5;
        }
        if (mini.laser && mini.laser.age < mini.laser.delay + mini.laser.duration) {
          const near = Math.abs(q.y - mini.laser.y);
          if (near < 27) risk += (1 - near / 27) * (mini.laser.age >= mini.laser.delay - 0.4 ? 9 : 4);
        }
        if (Number.isFinite(mini.tideY) && q.y > mini.tideY - 14)
          risk += clamp((q.y - mini.tideY + 14) / 15, 0, 4) * 6;
        return risk;
      };
      let goal = {
        x: 360 + Math.sin(mini.time * 0.35 + index) * 90,
        y: 240 + Math.cos(mini.time * 0.4) * 65,
      };
      const family = mini.family || mini.id,
        runeOrder = family === "rune-order" || mini.id === "rune-echo";
      let task = null;
      if (!runeOrder && typeof mini.aiTarget === "function") {
        task = mini.aiTarget(p);
        if (task && Number.isFinite(task.x) && Number.isFinite(task.y)) goal = task;
      } else if (mini.id === "crystal-relay") {
        goal = mini.camp;
        if (p.carry < 3 && !(p.carry > 0 && mini.duration - mini.time < 5)) {
          let score = Infinity;
          for (const q of (mini.crystals || []).slice(0, 24)) {
            if (q.readyAt > mini.time) continue;
            if ((mini.players || []).some((other, i) => i !== index && other.controller === "ai" && other.hp > 0 && other.carry < 3 && (distance(other, q) + 12 < distance(p, q) || (i < index && Math.abs(distance(other, q) - distance(p, q)) <= 12)))) continue;
            const value = distance(p, q) + danger(q) * 30;
            if (value < score) {
              score = value;
              goal = q;
            }
          }
        }
      }
      if (runeOrder) {
        if (state.round !== mini.round) {
          state.round = mini.round;
          state.memory = [];
        }
        if (mini.phase === "watch") {
          // Record only the symbol actually being shown, never the hidden
          // sequence during the player's turn. Missed flashes stay unknown.
          const shown = Math.floor(mini.phaseTime / 0.72);
          if (mini.phaseTime % 0.72 < 0.5 && shown < mini.sequence.length)
            state.memory[shown] = mini.sequence[shown];
        }
        if (state.phase !== mini.phase) {
          state.phase = mini.phase;
          state.readyAt = mini.time + 0.22;
        }
        const next = mini.phase === "input" ? (mini.versus ? p.sequenceIndex : mini.sequenceIndex) : 0;
        const symbol = state.memory[next],
          rune = mini.runes[symbol];
        goal = rune || { x: 360, y: 330 };
        if (rune) task = { stopRadius: 2 };
        if (mini.versus && (p.runeFinished || mini.phase !== "input")) { goal = { x: 180 + index * 160, y: 330 }; task = null; }
        if (
          rune &&
          mini.phase === "input" &&
          (!mini.versus || !p.runeFinished) &&
          mini.time >= state.readyAt &&
          distance(p, rune) < 25 &&
          mini.runes.reduce((best, r, i) => distance(p, r) < (best < 0 ? 40 : distance(p, mini.runes[best])) ? i : best, -1) === symbol &&
          mini.time >= state.confirmAt
        ) {
          idle.attack = true;
          state.confirmAt = mini.time + 0.16;
        }
      }
      // A fallen camp companion stays on the field. Reach their circle and
      // hold still for the same three seconds as a human; confirmation is not
      // involved. Prefer one rescuer so the rest of the party can keep playing.
      let fallen = null, rescueScore = Infinity;
      for (const ally of mini.versus ? [] : mini.players || []) {
        if (ally === p || ally.hp > 0) continue;
        const ownDistance = distance(p, ally);
        if ((mini.players || []).some((other, i) => other !== p && other !== ally && other.controller === "ai" && other.hp > 0 &&
          (distance(other, ally) + 8 < ownDistance || (i < index && Math.abs(distance(other, ally) - ownDistance) <= 8)))) continue;
        const value = ownDistance - (ownDistance < 42 ? 80 : 0);
        if (value < rescueScore) { fallen = ally; rescueScore = value; }
      }
      if (fallen) {
        idle.attack = false;
        const d = Math.max(1, distance(p, fallen));
        goal = { x: fallen.x + (p.x - fallen.x) / d * 25, y: fallen.y + (p.y - fallen.y) / d * 25 };
        if (d <= 34 && danger(p) <= 2.5) return idle;
      } else if (task && task.confirm && distance(p, goal) < 25) {
        idle.attack = true;
      }
      if (mini.versus && !runeOrder && p.shoveCooldown <= 0 && !(family === "coin-heist" && distance(p, mini.vault) < mini.vault.radius + 8)) {
        const rival = (mini.players || []).find((other) => other !== p && other.hp > 0 && distance(p, other) < 44);
        if (rival && mini.time >= state.confirmAt) {
          idle.attack = true;
          state.confirmAt = mini.time + 1.55;
        }
      }
      if (!fallen && task && (task.stop || task.hold) && danger(p) <= 2.5) return idle;
      if (!fallen && task && task.input && danger(p) <= 2.5) {
        const x = clamp(finite(task.input.x), -1, 1),
          y = clamp(finite(task.input.y), -1, 1),
          length = Math.max(1, Math.hypot(x, y));
        if (legal({ x: p.x + x / length * 12, y: p.y + y / length * 12 }))
          return { ...idle, x: x / length, y: y / length,
            attack: idle.attack || !!task.input.attack,
            interact: !!task.input.interact, dodge: !!task.input.dodge };
      }
      const stopRadius = clamp(finite(task?.stopRadius, 10), 1, 20);
      if (distance(p, goal) < stopRadius && danger(p) < 1) return idle;
      const destination = typeof mini.navigationWaypoint === "function" ? mini.navigationWaypoint(p, goal) || goal : goal,
        n = Math.max(1, distance(p, destination)),
        nav = { x: (destination.x - p.x) / n, y: (destination.y - p.y) / n },
        probe = clamp(n, 3, 22);
      let move = { x: 0, y: 0 },
        best = -danger(p) * 4;
      for (const dir of DIRS) {
        const point = { x: p.x + dir.x * probe, y: p.y + dir.y * probe };
        if (!legal(point)) continue;
        const progress = (distance(p, destination) - distance(point, destination)) / probe;
        const value =
          (dir.x * nav.x + dir.y * nav.y) * 0.7 +
          progress -
          danger(point) * 4 -
          0.25;
        if (value > best) {
          best = value;
          move = dir;
        }
      }
      const speed = danger(p) < 1 ? clamp(n / 22, 0.15, 1) : 1;
      idle.x = Math.abs(move.x) < 1e-6 ? 0 : move.x * speed;
      idle.y = Math.abs(move.y) < 1e-6 ? 0 : move.y * speed;
      const end = { x: p.x + move.x * 58, y: p.y + move.y * 58 };
      if (
        danger(p) > 3 &&
        p.dodgeCooldown <= 0 &&
        legal(end) &&
        danger(end) < 1.5
      )
        idle.dodge = true;
      return idle;
    }
  }
  root.DungeonCompanion = DungeonCompanion;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = DungeonCompanion;
    module.exports.DungeonCompanion = DungeonCompanion;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
