import { randomUUID } from "node:crypto";
import { SPELLS, randomSpells } from "./public/spells.js";
import { recognizeRune, sampleRune } from "./public/gestures.js";
import {
  STEP,
  COLORS,
  MAPS,
  spawn,
  move,
  direction,
  raySphere,
} from "./public/world.js";
export class Arena {
  constructor({
    bots = 1,
    random = Math.random,
    map = "sky",
    code = "LOCAL",
  } = {}) {
    this.players = new Map();
    this.shots = [];
    this.illusions = [];
    this.dragons = [];
    this.events = [];
    this.time = 0;
    this.serial = 0;
    this.botCount = bots ? 1 : 0;
    this.random = random;
    this.mapId = Object.hasOwn(MAPS, map) ? map : "sky";
    this.code = code;
    this.phase = "waiting";
    this.round = 1;
    this.wins = [0, 0];
    this.endsAt = 90;
    this.nextAt = 0;
    this.winner = null;
    this.readyAt = 0;
  }
  add(name = "Wanderer", bot = false, id = randomUUID()) {
    const p = {
      id,
      name:
        typeof name === "string"
          ? name
              .replace(/[^a-zA-Z0-9 _-]/g, "")
              .trim()
              .slice(0, 18) || "Wanderer"
          : "Wanderer",
      bot,
      joined: false,
      side: bot ? 1 : 0,
      kills: 0,
      deaths: 0,
      spells: [],
      received: 0,
      seq: 0,
      queue: [],
      budget: 0,
      selected: 0,
    };
    this.players.set(id, p);
    this.respawn(p);
    return p;
  }
  respawn(p) {
    Object.assign(p, spawn(p.side), {
      health: 100,
      mana: 100,
      shield: 0,
      spells: randomSpells(p.spells, this.random),
      cooldowns: {},
      invulnerable: 0,
      castAt: -10,
      castSpell: null,
      selected: 0,
      drawing: null,
      nextAction: this.time + 2 + this.random() * 1.5,
      freezeGuardUntil: 0,
      wobble: 0,
    });
    this.dragons = this.dragons.filter((d) => d.owner !== p.id);
    this.illusions = this.illusions.filter((d) => d.owner !== p.id);
  }
  join(p, name) {
    if (p.joined) return true;
    const humans = [...this.players.values()].filter((q) => q.joined && !q.bot);
    if (humans.length >= 2) return false;
    for (const bot of [...this.players.values()].filter((q) => q.bot))
      this.players.delete(bot.id);
    p.side = humans.length ? (humans[0].side ? 0 : 1) : 0;
    if (typeof name === "string")
      p.name =
        name
          .replace(/[^a-zA-Z0-9 _-]/g, "")
          .trim()
          .slice(0, 18) || "Wanderer";
    p.joined = true;
    this.fill();
    this.startMatch(false);
    return true;
  }
  fill() {
    const humans = [...this.players.values()].filter((p) => p.joined && !p.bot),
      bots = [...this.players.values()].filter((p) => p.bot);
    if (humans.length !== 1 || !this.botCount) {
      for (const b of bots) this.players.delete(b.id);
      return;
    }
    if (!bots.length) {
      const bot = this.add(
        ["Mossbeard", "Emberwick", "Wobblewand", "Professor Bonk"][
          Math.floor(this.random() * 4)
        ],
        true,
      );
      bot.side = humans[0].side ? 0 : 1;
      bot.joined = true;
      this.respawn(bot);
    }
  }
  remove(id) {
    const p = this.players.get(id);
    this.players.delete(id);
    this.dragons = this.dragons.filter((d) => d.owner !== id);
    this.illusions = this.illusions.filter((d) => d.owner !== id);
    if (p?.joined) {
      this.fill();
      if ([...this.players.values()].filter((p) => p.joined).length === 2)
        this.startMatch(false);
      else this.phase = "waiting";
    }
  }
  startMatch(rotate = true) {
    if (rotate) {
      const pool = Object.keys(MAPS).filter((id) => id !== this.mapId);
      this.mapId = pool[Math.floor(this.random() * pool.length)];
    }
    this.wins = [0, 0];
    this.round = 1;
    this.startRound();
  }
  startRound() {
    this.phase =
      [...this.players.values()].filter((p) => p.joined).length === 2
        ? "countdown"
        : "waiting";
    this.readyAt = this.time + 2.5;
    this.endsAt = this.readyAt + 90;
    this.nextAt = 0;
    this.shots = [];
    this.illusions = [];
    this.dragons = [];
    for (const p of this.players.values()) if (p.joined) this.respawn(p);
    this.emit("round", { round: this.round, mapId: this.mapId });
  }
  emit(type, data) {
    this.events.push({ type, ...data });
    if (this.events.length > 160) this.events.shift();
  }
  finish(winner, reason = "KNOCKOUT") {
    if (this.phase !== "active") return;
    this.winner = winner?.name || "A draw";
    if (winner) {
      this.wins[winner.side]++;
      winner.kills++;
    }
    this.phase = this.wins.some((w) => w >= 3) ? "matchover" : "roundover";
    this.nextAt = this.time + (this.phase === "matchover" ? 8 : 4);
    this.shots = [];
    this.dragons = [];
    this.illusions = [];
    this.emit("victory", {
      winner: this.winner,
      reason,
      match: this.phase === "matchover",
    });
  }
  cast(p, slot, stroke) {
    if (
      !p?.joined ||
      p.health <= 0 ||
      this.phase !== "active" ||
      p.freeze > 0 ||
      !Number.isInteger(slot) ||
      slot < 0 ||
      slot > 2
    )
      return false;
    const spell = p.spells[slot],
      s = SPELLS[spell];
    if (
      !s ||
      this.time < (p.cooldowns[spell] || 0) ||
      p.mana < s.cost ||
      !recognizeRune(spell, stroke).ok
    )
      return false;
    p.selected = slot;
    p.mana -= s.cost;
    p.cooldowns[spell] = this.time + s.cooldown;
    p.castAt = this.time;
    p.castSpell = spell;
    p.drawing = null;
    this.emit("cast", { owner: p.id, spell, x: p.x, y: 1.3, z: p.z });
    if (spell === "shield") p.shield = this.time + 4;
    if (spell === "illusion")
      for (let i = 0; i < 3; i++) {
        const x = p.x + Math.sin((i + 1) * 2.1) * 1.55,
          z = p.z + Math.cos((i + 1) * 2.1) * 1.2;
        this.illusions.push({
          id: "echo-" + ++this.serial,
          owner: p.id,
          x,
          y: 0,
          z,
          ax: x,
          az: z,
          yaw: p.yaw,
          color: p.color || COLORS[p.side],
          until: this.time + 7,
          health: 1,
        });
      }
    if (spell === "dragon") {
      this.dragons = this.dragons.filter((d) => d.owner !== p.id);
      this.dragons.push({
        id: "dragon-" + ++this.serial,
        owner: p.id,
        x: p.x - 1.7,
        y: 3.4,
        z: p.z - Math.sign(p.z) * 1.2,
        color: 0xe6ac68,
        until: this.time + 12,
        born: this.time,
        nextFire: this.time + 1.2,
        breathAt: -10,
      });
    }
    if (spell === "fireball" || spell === "freeze") this.projectile(p, spell);
    return true;
  }
  projectile(p, spell, origin, target, dragon = false) {
    if (this.shots.length >= 40) return;
    const candidates = [...this.players.values()].filter(
      (q) => q.joined && q.health > 0 && q.id !== p.id,
    );
    target ??= this.illusions.find((e) => e.owner !== p.id) || candidates[0];
    if (!target) return;
    origin ??= { x: p.x, y: 1.35, z: p.z - Math.sign(p.z) * 0.7 };
    const dx = target.x - origin.x,
      dy = (target.y || 0) + 1.15 - origin.y,
      dz = target.z - origin.z,
      len = Math.hypot(dx, dy, dz) || 1;
    this.shots.push({
      id: ++this.serial,
      owner: p.id,
      spell,
      ...origin,
      dx: dx / len,
      dy: dy / len,
      dz: dz / len,
      speed: spell === "freeze" ? 16 : 12,
      life: 5,
      reflects: 0,
      dragon,
    });
  }
  hurt(p, damage, owner) {
    if (!p?.joined || p.health <= 0 || this.phase !== "active") return;
    p.health = Math.max(0, p.health - damage);
    p.wobble = this.time + 0.5;
    this.emit("hit", { owner, target: p.id, damage });
    if (p.health === 0) {
      p.deaths++;
      this.emit("death", {
        id: p.id,
        owner,
        x: p.x,
        y: 0,
        z: p.z,
        name: p.name,
        killer: this.players.get(owner)?.name || "Magic",
      });
      this.finish(
        this.players.get(owner) ||
          [...this.players.values()].find((q) => q.joined && q.id !== p.id),
      );
    }
  }
  impact(b) {
    this.emit("impact", { spell: b.spell, x: b.x, y: b.y, z: b.z });
    if (b.spell !== "fireball") return;
    for (const p of this.players.values())
      if (
        p.joined &&
        p.id !== b.owner &&
        p.health > 0 &&
        p.shield <= this.time &&
        Math.hypot(p.x - b.x, 1.15 - b.y, p.z - b.z) < 3.5
      )
        this.hurt(p, b.dragon ? 13 : 30, b.owner);
  }
  bot(p) {
    const spell = p.drawing?.spell;
    if (p.drawing) {
      if (p.freeze > 0) {
        p.drawing = null;
        return;
      }
      if (this.time - p.drawing.start >= p.drawing.duration) {
        const slot = p.spells.indexOf(spell);
        p.drawing = null;
        this.cast(p, slot, sampleRune(spell));
        p.nextAction = this.time + 1.5 + this.random() * 1.5;
      }
      return;
    }
    if (this.time < p.nextAction) return;
    const enemy = [...this.players.values()].find(
      (q) => q.joined && q.id !== p.id,
    );
    let slots = p.spells
      .map((s, i) => ({ s, i }))
      .filter(
        (o) =>
          (p.cooldowns[o.s] || 0) <= this.time && p.mana >= SPELLS[o.s].cost,
      );
    if (!slots.length) {
      p.nextAction = this.time + 0.5;
      return;
    }
    const incoming = this.shots.some(
      (b) => b.owner !== p.id && Math.hypot(b.x - p.x, b.z - p.z) < 11,
    );
    const defensive = slots.find((o) => o.s === "shield");
    const pick =
      incoming && defensive
        ? defensive
        : slots[Math.floor(this.random() * slots.length)];
    p.selected = pick.i;
    p.drawing = {
      spell: pick.s,
      start: this.time,
      duration: pick.s === "shield" ? 0.6 : 1.2 + this.random() * 0.5,
    };
  }
  tick() {
    this.time += STEP;
    this.fill();
    if (this.phase === "countdown") {
      if (this.time >= this.readyAt) this.phase = "active";
      return;
    }
    if (this.phase === "roundover" || this.phase === "matchover") {
      if (this.time >= this.nextAt) {
        if (this.phase === "matchover") this.startMatch(true);
        else {
          this.round++;
          this.startRound();
        }
      }
      return;
    }
    if (this.phase !== "active") return;
    for (const p of this.players.values()) {
      if (!p.joined || p.health <= 0) continue;
      move(p, {}, STEP);
      p.color = COLORS[p.side];
      p.mana = Math.min(100, p.mana + STEP * 10);
      if (p.bot) this.bot(p);
      else if (p.drawing && this.time - p.drawing.updated > 1) p.drawing = null;
    }
    this.illusions = this.illusions.filter(
      (e) => e.until > this.time && this.players.get(e.owner)?.health > 0,
    );
    for (const e of this.illusions) {
      e.x = e.ax + Math.sin(this.time + e.ax) * 0.12;
      e.z = e.az + Math.cos(this.time + e.az) * 0.12;
    }
    this.dragons = this.dragons.filter(
      (d) => d.until > this.time && this.players.get(d.owner)?.health > 0,
    );
    for (const d of this.dragons) {
      const owner = this.players.get(d.owner),
        target = [...this.players.values()].find(
          (q) => q.joined && q.health > 0 && q.id !== d.owner,
        );
      d.x = owner.x + Math.cos(this.time * 0.7) * 2;
      d.z =
        owner.z - Math.sign(owner.z) * 5.8 + Math.sin(this.time * 0.7) * 0.7;
      d.y = 3.4 + Math.sin(this.time * 2) * 0.2;
      if (target) {
        d.yaw = Math.atan2(d.x - target.x, d.z - target.z);
        if (this.time >= d.nextFire) {
          d.nextFire = this.time + 2;
          d.breathAt = this.time;
          const v = direction(d.yaw, 0);
          this.projectile(
            owner,
            "fireball",
            { x: d.x + v.x * 0.9, y: d.y + 0.1, z: d.z + v.z * 0.9 },
            target,
            true,
          );
        }
      }
    }
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const b = this.shots[i];
      if (!b) continue;
      const step = b.speed * STEP,
        next = {
          x: b.x + b.dx * step,
          y: b.y + b.dy * step,
          z: b.z + b.dz * step,
        };
      b.life -= STEP;
      if (b.life <= 0 || next.y < -0.5) {
        this.shots.splice(i, 1);
        continue;
      }
      let hit = null,
        closest = step + 1;
      const targets = [...this.players.values()]
        .filter((p) => p.joined && p.health > 0 && p.id !== b.owner)
        .concat(this.illusions.filter((e) => e.owner !== b.owner));
      for (const p of targets) {
        const t = raySphere(
          b,
          { x: b.dx, y: b.dy, z: b.dz },
          { x: p.x, y: 1.15, z: p.z },
          p.shield > this.time ? 1.45 : 0.7,
          step + 0.15,
        );
        if (t !== null && t < closest) {
          closest = t;
          hit = p;
        }
      }
      if (hit) {
        if (hit.shield > this.time && b.reflects < 3) {
          const source = this.players.get(b.owner);
          if (source) {
            const dx = source.x - b.x,
              dy = 1.15 - b.y,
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
            y: 1.15,
            z: hit.z,
          });
        } else if (b.spell === "freeze") {
          if (
            hit.shield <= this.time &&
            this.time >= (hit.freezeGuardUntil || 0)
          ) {
            hit.freeze = 2;
            hit.freezeGuardUntil = this.time + 5;
            hit.drawing = null;
            this.hurt(hit, 10, b.owner);
          }
          this.emit("impact", { spell: "freeze", x: hit.x, y: 1.15, z: hit.z });
        } else {
          Object.assign(b, next);
          this.impact(b);
        }
        const index = this.shots.indexOf(b);
        if (index >= 0) this.shots.splice(index, 1);
        if (this.phase !== "active") break;
        continue;
      }
      Object.assign(b, next);
    }
    if (this.phase === "active" && this.time >= this.endsAt) {
      const living = [...this.players.values()]
        .filter((p) => p.joined)
        .sort((a, b) => b.health - a.health);
      this.finish(
        living[0]?.health === living[1]?.health ? null : living[0],
        "TIME LIMIT",
      );
    }
  }
  snapshot() {
    return {
      time: this.time,
      code: this.code,
      mapId: this.mapId,
      phase: this.phase,
      round: this.round,
      wins: this.wins,
      remaining: Math.max(0, this.endsAt - this.time),
      ready: Math.max(0, this.readyAt - this.time),
      resetIn: Math.max(0, this.nextAt - this.time),
      winner: this.winner,
      players: [...this.players.values()]
        .filter((p) => p.joined)
        .map((p) => ({
          id: p.id,
          name: p.name,
          bot: p.bot,
          side: p.side,
          x: p.x,
          y: 0,
          z: p.z,
          vx: 0,
          vz: 0,
          health: p.health,
          mana: p.mana,
          freeze: p.freeze,
          yaw: p.yaw,
          pitch: 0,
          spells: p.spells,
          selected: p.selected,
          kills: p.kills,
          deaths: p.deaths,
          color: COLORS[p.side],
          shield: Math.max(0, p.shield - this.time),
          castAt: p.castAt,
          castSpell: p.castSpell,
          wobble: Math.max(0, p.wobble - this.time),
          drawing: p.drawing,
          cooldowns: Object.fromEntries(
            Object.entries(p.cooldowns).map(([id, t]) => [
              id,
              Math.max(0, t - this.time),
            ]),
          ),
        })),
      shots: this.shots.map((s) => ({ ...s })),
      illusions: this.illusions,
      dragons: this.dragons,
    };
  }
}
