import { randomUUID } from "node:crypto";
import { SPELLS, randomSpells } from "./public/spells.js";
import { identifyRune, sampleRune } from "./public/gestures.js";
import {
  STEP,
  COLORS,
  MAPS,
  spawn,
  move,
  direction,
  raySphere,
} from "./public/world.js";
import {
  FIELD_TIMING,
  PROJECTILE_LIFETIME,
  CINEMATIC_DURATION,
} from "./public/pacing.js";
import { DEFAULT_WAND } from "./public/cosmetics.js";
export class Arena {
  constructor({
    bots = 1,
    random = Math.random,
    map,
    onRoundEnd = () => {},
    code = "LOCAL",
  } = {}) {
    this.players = new Map();
    this.shots = [];
    this.illusions = [];
    this.dragons = [];
    this.events = [];
    this.fields = [];
    this.pending = [];
    this.time = 0;
    this.cinematic = null;
    this.pendingFinish = null;
    this.serial = 0;
    this.botCount = bots ? 1 : 0;
    this.random = random;
    this.mapId = Object.hasOwn(MAPS, map)
      ? map
      : Object.keys(MAPS)[
          Math.min(
            Object.keys(MAPS).length - 1,
            Math.floor(random() * Object.keys(MAPS).length),
          )
        ];
    this.onRoundEnd = onRoundEnd;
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
      phasedUntil: 0,
      silencedUntil: 0,
      prismUntil: 0,
      phoenixUntil: 0,
      poisonUntil: 0,
      poisonTick: 0,
      poisonOwner: null,
      runeColor: p.runeColor || "#ffd98c",
      wand: p.wand || DEFAULT_WAND,
      spells: randomSpells(p.spells, this.random, p.collection),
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
        ["Alden", "Rowan", "Soren", "Veyra"][Math.floor(this.random() * 4)],
        true,
      );
      bot.side = humans[0].side ? 0 : 1;
      bot.joined = true;
      this.respawn(bot);
    }
    for (const bot of this.players.values())
      if (bot.bot) bot.collection = humans[0].collection;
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
    if (this.round > 1) {
      const ids = Object.keys(MAPS).filter((id) => id !== this.mapId);
      this.mapId = ids[Math.floor(this.random() * ids.length)];
    }
    this.phase =
      [...this.players.values()].filter((p) => p.joined).length === 2
        ? "countdown"
        : "waiting";
    this.cinematic = null;
    this.pendingFinish = null;
    this.readyAt = this.time + 2.5;
    this.endsAt = this.readyAt + 90;
    this.nextAt = 0;
    this.shots = [];
    this.illusions = [];
    this.dragons = [];
    this.fields = [];
    this.pending = [];
    for (const p of this.players.values()) if (p.joined) this.respawn(p);
    this.emit("round", { round: this.round, mapId: this.mapId });
  }
  get cinematicActive() {
    return !!this.cinematic && this.cinematic.until > this.time;
  }
  beginCinematic(p, spell, duration = CINEMATIC_DURATION[spell]) {
    if (!duration || this.cinematicActive) return;
    this.cinematic = {
      id: "cinema-" + ++this.serial,
      spell,
      owner: p.id,
      side: p.side,
      start: this.time,
      until: this.time + duration,
    };
    for (const q of this.players.values()) q.drawing = null;
  }
  emit(type, data) {
    this.events.push({ type, ...data });
    if (this.events.length > 160) this.events.shift();
  }
  finish(winner, reason = "KNOCKOUT") {
    if (this.phase !== "active") return;
    if (this.cinematicActive) {
      this.pendingFinish = { winner: winner?.id, reason };
      return;
    }
    this.winner = winner?.name || "A draw";
    this.onRoundEnd(
      winner,
      [...this.players.values()].filter((p) => p.joined),
    );
    if (winner) {
      this.wins[winner.side]++;
      winner.kills++;
    }
    this.phase = this.wins.some((w) => w >= 3) ? "matchover" : "roundover";
    this.nextAt = this.time + (this.phase === "matchover" ? 8 : 4);
    this.shots = [];
    this.fields = [];
    this.pending = [];
    this.dragons = [];
    this.illusions = [];
    this.emit("victory", {
      winner: this.winner,
      reason,
      match: this.phase === "matchover",
    });
  }
  cast(p, slotOrStroke, legacyStroke, recognized) {
    const stroke = Array.isArray(slotOrStroke) ? slotOrStroke : legacyStroke;
    if (
      !p?.joined ||
      p.health <= 0 ||
      this.phase !== "active" ||
      this.cinematicActive ||
      p.freeze > 0 ||
      p.silencedUntil > this.time
    )
      return false;
    const rune = recognized || identifyRune(stroke, p.spells);
    if (!rune.ok) return false;
    const spell = rune.id,
      s = SPELLS[spell];
    if (this.time < (p.cooldowns[spell] || 0) || p.mana < s.cost) return false;
    this.beginCinematic(p, spell);
    p.selected = p.spells.indexOf(spell);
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
        cinematicId: this.cinematic?.id,
        nextFire: this.time + 1.2,
        breathAt: -10,
      });
    }
    if (s.kind === "projectile") this.projectile(p, spell);
    if (s.kind === "gun") {
      const count = spell === "pistol" ? 3 : spell === "shotgun" ? 8 : 1;
      for (let i = 0; i < count; i++)
        this.pending.push({
          cinematicId: this.cinematic?.id,
          at: this.time + (spell === "pistol" ? i * 0.28 : 0.12),
          owner: p.id,
          spell,
          pellet: i,
        });
    }
    if (spell === "prism") p.prismUntil = this.time + 6;
    if (spell === "blink") {
      p.phasedUntil = this.time + 2;
      p.freeze = 0;
      p.poisonUntil = 0;
    }
    if (spell === "phoenix") p.phoenixUntil = this.time + 8;
    if (["prism", "blink", "phoenix"].includes(spell) || s.kind === "field")
      this.addField(p, spell);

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
      speed: SPELLS[spell].speed || 6,
      baseSpeed: SPELLS[spell].speed || 6,
      damage: SPELLS[spell].damage || 0,
      life: PROJECTILE_LIFETIME,
      reflects: 0,
      cinematicId: this.cinematic?.id,
      dragon,
    });
  }
  hurt(p, damage, owner) {
    if (!p?.joined || p.health <= 0 || this.phase !== "active") return;
    if (p.phasedUntil > this.time) return;
    p.health = Math.max(0, p.health - damage);
    if (p.health === 0 && p.phoenixUntil > this.time) {
      p.health = 25;
      this.beginCinematic(p, "phoenix", 3.2);
      p.phoenixUntil = 0;
      p.phasedUntil = this.time + 1;
      this.emit("revive", {
        owner: p.id,
        spell: "phoenix",
        x: p.x,
        y: 1.3,
        z: p.z,
      });
    }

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
  impact(b, hit) {
    this.emit("impact", { spell: b.spell, x: b.x, y: b.y, z: b.z });
    const s = SPELLS[b.spell];
    if (!hit) return;
    if (hit.shield > this.time && b.spell !== "icelance") return;
    if (b.spell === "icelance" && hit.shield > this.time) {
      hit.shield = 0;
      this.hurt(hit, 10, b.owner);
      return;
    }
    this.hurt(hit, b.dragon ? 13 : (b.damage ?? s.damage ?? 0), b.owner);
    if (hit.health <= 0 || this.phase !== "active") return;
    if (b.spell === "freeze" && this.time >= (hit.freezeGuardUntil || 0)) {
      hit.freeze = 2;
      hit.freezeGuardUntil = this.time + 5;
      hit.drawing = null;
    }
    if (b.spell === "vines") {
      hit.freeze = Math.max(hit.freeze, 0.8);
      hit.mana = Math.max(0, hit.mana - 12);
      hit.drawing = null;
    }
    if (b.spell === "silence") {
      hit.silencedUntil = this.time + 3;
      hit.drawing = null;
    }
    if (b.spell === "poison") {
      hit.poisonUntil = this.time + 5.1;
      hit.poisonTick = this.time + 1;
      hit.poisonOwner = b.owner;
    }
    if (b.spell === "lifesteal") {
      const p = this.players.get(b.owner);
      if (p && p.poisonUntil <= this.time)
        p.health = Math.min(100, p.health + 14);
    }
    if (b.spell === "chain") {
      for (const id of hit.spells)
        hit.cooldowns[id] = Math.max(this.time, hit.cooldowns[id] || 0) + 2;
    }
  }
  addField(p, spell) {
    const target = [...this.players.values()].find(
      (q) => q.joined && q.id !== p.id,
    );
    const own = ["heal", "prism", "blink", "phoenix", "golem"].includes(spell);
    const timing = FIELD_TIMING[spell];
    const delay = timing.delay,
      duration = timing.duration;
    const anchor = own ? p : target;
    if (!anchor) return;
    this.fields = this.fields.filter(
      (f) => !(f.owner === p.id && f.spell === spell),
    );
    if (this.fields.length >= 24) this.fields.shift();
    this.fields.push({
      id: "field-" + ++this.serial,
      spell,
      owner: p.id,
      target: anchor.id,
      x: spell === "blackhole" ? 0 : anchor.x + (spell === "golem" ? -2.3 : 0),
      y: spell === "blackhole" ? 2 : 0,
      z: spell === "blackhole" ? 0 : anchor.z,
      born: this.time,
      cinematicId: this.cinematic?.id,
      until: this.time + duration,
      next: this.time + delay,
      triggerAt: this.time + delay,
      interval: timing.interval,
      charges: 0,
      pulses: 0,
    });
    this.emit("field", { spell, owner: p.id, x: anchor.x, y: 1, z: anchor.z });
  }
  tickFields() {
    for (const p of this.players.values())
      if (
        !this.cinematicActive &&
        p.joined &&
        p.health > 0 &&
        p.poisonUntil > this.time &&
        p.poisonTick <= this.time
      ) {
        p.poisonTick = this.time + 1;
        this.hurt(p, 4, p.poisonOwner);
        this.emit("impact", { spell: "poison", x: p.x, y: 1.2, z: p.z });
      }
    for (const f of [...this.fields]) {
      if (this.cinematicActive && f.cinematicId !== this.cinematic.id) continue;
      const p = this.players.get(f.owner),
        q = this.players.get(f.target);
      if (!p?.joined || p.health <= 0 || this.phase !== "active") continue;
      if (f.spell === "blackhole") {
        for (const b of [...this.shots])
          if (b.owner !== f.owner && Math.hypot(b.x - f.x, b.z - f.z) < 5) {
            this.shots = this.shots.filter((s) => s !== b);
            f.charges = Math.min(6, f.charges + 1);
          }
      }
      if (
        this.time < f.next ||
        this.time > f.until ||
        f.pulses >=
          ({
            meteor: 1,
            lightning: 1,
            blackhole: 1,
            storm: 4,
            golem: 4,
            heal: 4,
            tornado: 5,
          }[f.spell] || 0)
      )
        continue;
      f.pulses++;
      f.next = this.time + f.interval;
      if (f.spell === "heal") {
        if (p.poisonUntil <= this.time) p.health = Math.min(100, p.health + 7);
        this.emit("impact", { spell: "heal", x: p.x, y: 1, z: p.z });
        continue;
      }
      if (f.spell === "golem") {
        this.projectile(p, "golem", { x: f.x, y: 1.8, z: f.z }, undefined);
        continue;
      }
      const enemy =
        f.spell === "blackhole"
          ? [...this.players.values()].find((e) => e.joined && e.id !== p.id)
          : q;
      if (enemy && enemy.health > 0) {
        this.emit("impact", { spell: f.spell, x: enemy.x, y: 1, z: enemy.z });
        if (enemy.shield <= this.time && enemy.phasedUntil <= this.time)
          this.hurt(
            enemy,
            (SPELLS[f.spell].damage || 0) +
              (f.spell === "blackhole" ? f.charges * 4 : 0),
            p.id,
          );
      }
    }
    this.fields = this.fields.filter(
      (f) =>
        f.until > this.time &&
        this.players.get(f.owner)?.health > 0 &&
        !(
          f.spell === "prism" &&
          this.players.get(f.owner).prismUntil <= this.time
        ) &&
        !(
          f.spell === "phoenix" &&
          this.players.get(f.owner).phoenixUntil <= this.time
        ),
    );
    for (const task of [...this.pending])
      if (
        task.at <= this.time &&
        (!this.cinematicActive || task.cinematicId === this.cinematic.id)
      ) {
        this.pending = this.pending.filter((t) => t !== task);
        const owner = this.players.get(task.owner);
        if (!owner?.joined || owner.health <= 0 || this.phase !== "active")
          continue;
        this.projectile(owner, task.spell);
        const b = this.shots.at(-1);
        if (b && task.spell === "shotgun") {
          b.x += Math.sin(task.pellet * 2.4) * 0.18;
          b.y += Math.cos(task.pellet * 2.4) * 0.16;
        }
        this.emit("muzzle", {
          spell: task.spell,
          owner: task.owner,
          x: owner.x,
          y: 1.4,
          z: owner.z - Math.sign(owner.z),
        });
      }
  }
  bot(p) {
    const spell = p.drawing?.spell;
    if (p.drawing) {
      if (p.freeze > 0 || p.silencedUntil > this.time) {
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
    if (this.time < p.nextAction || p.silencedUntil > this.time) return;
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
      duration:
        pick.s === "shield"
          ? 0.65
          : 0.7 + SPELLS[pick.s].tier * 0.45 + this.random() * 0.5,
    };
  }
  tick() {
    this.time += STEP;
    if (this.cinematic && !this.cinematicActive) {
      this.cinematic = null;
      if (this.pendingFinish) {
        const result = this.pendingFinish;
        this.pendingFinish = null;
        this.finish(this.players.get(result.winner), result.reason);
      }
    }
    if (this.cinematicActive) {
      this.endsAt += STEP;
      for (const f of this.fields)
        if (f.cinematicId !== this.cinematic.id)
          for (const key of ["born", "until", "next", "triggerAt"])
            f[key] += STEP;
      for (const task of this.pending)
        if (task.cinematicId !== this.cinematic.id) task.at += STEP;
      for (const d of this.dragons)
        if (d.cinematicId !== this.cinematic.id) {
          d.until += STEP;
          d.nextFire += STEP;
        }
      for (const e of this.illusions) e.until += STEP;
      for (const p of this.players.values()) {
        for (const key of [
          "shield",
          "phasedUntil",
          "prismUntil",
          "phoenixUntil",
          "silencedUntil",
          "poisonUntil",
          "poisonTick",
          "freezeGuardUntil",
        ])
          if (p[key] > this.time - STEP) p[key] += STEP;
      }
    }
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
      if (!p.joined || p.health <= 0 || this.cinematicActive) continue;
      move(p, {}, STEP);
      p.color = COLORS[p.side];
      p.mana = Math.min(100, p.mana + STEP * 10);
      if (p.bot) this.bot(p);
      else if (p.drawing && this.time - p.drawing.updated > 10)
        p.drawing = null;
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
      if (this.cinematicActive && d.cinematicId !== this.cinematic.id) continue;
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
    this.tickFields();
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const b = this.shots[i];
      if (!b || (this.cinematicActive && b.cinematicId !== this.cinematic.id))
        continue;
      const slowed = this.fields.some(
        (f) =>
          f.spell === "tornado" &&
          f.owner !== b.owner &&
          Math.hypot(b.x - f.x, b.z - f.z) < 8,
      );
      b.speed = b.baseSpeed * (slowed ? 0.45 : 1);
      if (b.spell === "spark") {
        const target = [...this.players.values()].find(
          (p) => p.joined && p.id !== b.owner,
        );
        if (target) {
          const dx = target.x - b.x,
            dy = 1.15 - b.y,
            dz = target.z - b.z,
            l = Math.hypot(dx, dy, dz) || 1;
          b.dx += (dx / l - b.dx) * 0.06;
          b.dy += (dy / l - b.dy) * 0.06;
          b.dz += (dz / l - b.dz) * 0.06;
        }
      }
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
        .filter(
          (p) =>
            p.joined &&
            p.health > 0 &&
            p.id !== b.owner &&
            p.phasedUntil <= this.time,
        )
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
        if (hit.prismUntil > this.time) {
          hit.prismUntil = 0;
          hit.mana = Math.min(100, hit.mana + 25);
          this.emit("impact", { spell: "prism", x: b.x, y: b.y, z: b.z });
          this.shots.splice(i, 1);
          continue;
        }
        if (
          hit.shield > this.time &&
          b.reflects < 3 &&
          b.spell !== "icelance"
        ) {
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
        } else {
          // Resolve at the swept collision point rather than after stepping past it.
          b.x += b.dx * closest;
          b.y += b.dy * closest;
          b.z += b.dz * closest;
          this.impact(b, hit);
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
      cinematic: this.cinematicActive ? { ...this.cinematic } : null,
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
          silenced: Math.max(0, p.silencedUntil - this.time),
          phased: Math.max(0, p.phasedUntil - this.time),
          prism: Math.max(0, p.prismUntil - this.time),
          poison: Math.max(0, p.poisonUntil - this.time),
          phoenix: Math.max(0, p.phoenixUntil - this.time),
          runeColor: p.runeColor,
          wand: p.wand,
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
      fields: this.fields,
    };
  }
}
