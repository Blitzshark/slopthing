import {
  facility,
  blocked,
  visible,
  distance,
  front,
  route,
  COLORS,
} from "./public/facility-world.js";
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export class Facility {
  constructor(code, { random = Math.random } = {}) {
    this.code = code;
    this.random = random;
    this.players = new Map();
    this.events = [];
    this.time = 0;
    this.round = 0;
    this.map = facility();
    this.reset();
  }
  emit(type, data = {}) {
    this.events.push({ type, ...data });
    if (this.events.length > 200) this.events.shift();
  }
  reset() {
    this.round++;
    this.phase = "waiting";
    this.endsAt = this.time + 15;
    this.winner = null;
    this.monster = null;
    this.power = 0;
    this.exitOpenAt = null;
    this.adapt = { lockers: 0, light: 0, sprint: 0 };
    this.learned = { cracks: false, resistance: false, hearing: false };
    this.search = null;
    this.blackout = null;
    this.fuses = this.map.fuseSpawns.map((p, i) => ({
      id: "fuse" + i,
      ...p,
      state: "ground",
      owner: null,
    }));
    for (const [id, p] of this.players) if (p.bot) this.players.delete(id);
    this.fill();
    for (const p of this.players.values()) this.spawn(p, "survivor");
  }
  fill() {
    while (this.players.size < 5) {
      let n = 0;
      while (this.players.has("bot" + n)) n++;
      const p = {
        id: "bot" + n,
        name: ["Morgan", "Ellis", "Rowan", "Reese", "Alex"][n % 5],
        bot: true,
      };
      this.players.set(p.id, p);
      this.spawn(p, "survivor");
    }
    if (this.phase === "waiting") {
      let i = 0;
      for (const p of this.players.values()) {
        const pos = this.map.waitingSpawns[i++];
        p.x = pos.x;
        p.z = pos.z;
      }
    }
  }
  spawn(p, role) {
    const i = [...this.players.values()]
        .filter(
          (q) =>
            this.phase === "waiting" || q.role !== "monster" || q.id === p.id,
        )
        .findIndex((q) => q.id === p.id),
      pos =
        this.phase === "waiting"
          ? this.map.waitingSpawns[i % 5]
          : role === "monster"
            ? this.map.monsterSpawn
            : this.map.survivorSpawns[i % 4];
    Object.assign(p, {
      role,
      x: pos.x,
      z: pos.z,
      yaw: role === "monster" ? Math.PI : 0,
      pitch: 0,
      hp: 100,
      stamina: 100,
      crouch: false,
      sprint: false,
      flash: role !== "monster",
      alive: true,
      escaped: false,
      down: false,
      hidden: null,
      carrying: null,
      channel: null,
      input: {},
      lastInput: this.time,
      attackAt: -10,
      attackSide: 0,
      pendingAttack: null,
      castAt: -10,
      castKind: null,
      senseReady: 0,
      blackoutReady: 0,
      pings: [],
      stunUntil: 0,
      safeUntil: this.time + 2,
      mimic: null,
      mimicUntil: 0,
      mimicReady: 0,
      noise: 0,
      color: COLORS[i % 4],
      brain: { path: [], planAt: 0, seenUntil: 0, heardLocker: null },
      lastLocker: -10,
      lastSprint: -10,
      lightCharge: 0,
      lightReady: 0,
      spectator: false,
    });
  }
  join(id, name) {
    if ([...this.players.values()].filter((p) => !p.bot).length >= 5)
      throw Error("This expedition is full.");
    const liveCreature = this.players.get(this.monster);
    const slot =
      (this.phase === "active" &&
      liveCreature?.bot &&
      [...this.players.values()].some((p) => !p.bot)
        ? liveCreature
        : null) ||
      [...this.players.values()].find(
        (p) =>
          p.bot && p.role === "survivor" && p.alive && !p.down && !p.hidden,
      ) ||
      [...this.players.values()].find((p) => p.bot && p.role === "survivor") ||
      [...this.players.values()].find((p) => p.bot);
    const p = {
      id,
      name:
        String(name || "Survivor")
          .replace(/[<>\x00-\x1f]/g, "")
          .trim()
          .slice(0, 20) || "Survivor",
      bot: false,
    };
    if (slot) this.players.delete(slot.id);
    this.players.set(id, p);
    this.spawn(p, "survivor");
    if (this.phase === "active") {
      if (slot?.alive && !slot.down) {
        for (const k of [
          "x",
          "z",
          "hp",
          "stamina",
          "carrying",
          "hidden",
          "lastLocker",
        ])
          p[k] = slot[k];
        if (slot.role === "monster") {
          p.role = "monster";
          p.flash = false;
          this.monster = id;
          if (this.search?.monster === slot.id) this.search.monster = id;
        }
        if (p.hidden) {
          p.flash = false;
          if (this.search?.victim === slot.id) this.search.victim = id;
        }
        if (p.carrying) {
          const f = this.fuses.find((f) => f.id === p.carrying);
          if (f) f.owner = id;
        }
      } else {
        p.alive = false;
        p.spectator = true;
      }
    }
    this.fill();
    return p;
  }
  leave(id) {
    const p = this.players.get(id);
    if (!p) return;
    if (this.phase === "active" && p.alive) {
      p.bot = true;
      p.name = p.role === "monster" ? "Creature" : "Survivor";
      p.input = {};
    } else this.players.delete(id);
    this.fill();
  }
  start() {
    const humans = [...this.players.values()].filter((p) => !p.bot);
    if (!humans.length) return;
    this.fill();
    const monster =
      humans.length > 1
        ? humans[Math.floor(this.random() * humans.length)]
        : [...this.players.values()].find((p) => p.bot);
    this.monster = monster.id;
    this.phase = "active";
    for (const p of this.players.values())
      p.role = p === monster ? "monster" : "survivor";
    for (const p of this.players.values())
      this.spawn(p, p === monster ? "monster" : "survivor");
    this.startedAt = this.time;
    this.endsAt = this.time + 600;
    this.releaseAt = this.time + 20;
    this.emit("notice", {
      text: "Find three power cells. Restore the exit. Verify who is with you.",
    });
  }
  input(p, m) {
    if (!p) return;
    p.lastInput = this.time;
    p.input = {
      x: clamp(Number(m.x) || 0, -1, 1),
      z: clamp(Number(m.z) || 0, -1, 1),
      sprint: !!m.sprint,
      crouch: !!m.crouch,
    };
    if (Number.isFinite(m.yaw)) p.yaw = m.yaw;
    if (Number.isFinite(m.pitch)) p.pitch = clamp(m.pitch, -1.35, 1.35);
  }
  action(p, m) {
    if (!p || !p.alive || this.phase !== "active") return;
    if (Number.isFinite(m.yaw)) p.yaw = m.yaw;
    if (Number.isFinite(m.pitch)) p.pitch = clamp(m.pitch, -1.35, 1.35);
    if (m.action === "beat") {
      this.beat(p, m.at);
      return;
    }
    if (p.down) return;
    if (m.action === "flash" && p.role === "survivor" && !p.hidden)
      p.flash = !p.flash;
    if (m.action === "interact") this.interact(p);
    if (m.action === "attack") this.attack(p);
    if (m.action === "mimic") this.mimic(p);
    if (m.action === "sense" || m.action === "blackout")
      this.ability(p, m.action);
    if (m.action === "cancel") p.channel = null;
  }
  interact(p) {
    if (p.role === "monster") {
      if (
        this.time < this.releaseAt ||
        this.search ||
        this.time < p.stunUntil ||
        this.time - p.castAt < 0.75
      )
        return;
      const l = this.map.lockers
        .filter((l) => distance(p, front(l)) < 2.1)
        .sort((a, b) => distance(p, a) - distance(p, b))[0];
      if (l) {
        if (!this.learned.cracks) {
          this.emit("personal", {
            id: p.id,
            text: "It cannot see into the crack yet. Repeated hiding will teach it.",
          });
          return;
        }
        this.beginSearch(p, l);
      }
      return;
    }
    if (p.hidden) {
      if (this.search?.victim === p.id) return;
      this.leaveLocker(p);
      return;
    }
    const down = [...this.players.values()].find(
      (q) =>
        q !== p &&
        q.role === "survivor" &&
        q.alive &&
        q.down &&
        distance(p, q) < 1.8 &&
        visible(this.map, p, q),
    );
    if (down) {
      p.channel = {
        type: "revive",
        id: down.id,
        start: this.time,
        duration: 2.5,
        x: p.x,
        z: p.z,
      };
      return;
    }
    const locker = this.map.lockers.find(
      (l) => distance(p, front(l)) < 1.7 && !this.playersInLocker(l.id),
    );
    if (locker) {
      p.hidden = locker.id;
      p.flash = false;
      p.channel = null;
      p.lastLocker = this.time;
      p.x = locker.x;
      p.z = locker.z;
      this.adapt.lockers++;
      const creature = this.players.get(this.monster);
      if (creature?.bot && distance(creature, p) < 13) {
        creature.brain.heardLocker = locker.id;
        creature.brain.heardAt = this.time;
      }
      this.emit("locker", { id: locker.id, open: false });
      return;
    }
    const fuse = this.fuses.find(
      (f) =>
        f.state === "ground" && distance(p, f) < 1.7 && visible(this.map, p, f),
    );
    if (fuse && !p.carrying) {
      fuse.state = "carried";
      fuse.owner = p.id;
      p.carrying = fuse.id;
      return;
    }
    if (p.carrying && distance(p, this.map.power) < 2) {
      p.channel = {
        type: "power",
        start: this.time,
        duration: 1.8,
        x: p.x,
        z: p.z,
      };
      p.noise = 8;
      return;
    }
    if (
      this.power >= 3 &&
      this.time >= this.exitOpenAt &&
      distance(p, this.map.exit) < 2.2
    ) {
      p.escaped = true;
      p.alive = false;
      p.channel = null;
      this.emit("escape", { name: p.name });
      this.check();
      return;
    }
  }
  playersInLocker(id) {
    return [...this.players.values()].find((p) => p.hidden === id && p.alive);
  }
  leaveLocker(p) {
    const l = this.map.lockers.find((l) => l.id === p.hidden);
    if (l) {
      const a = front(l, 1.1);
      p.x = a.x;
      p.z = a.z;
    }
    p.hidden = null;
    p.safeUntil = this.time + 0.4;
  }
  beginSearch(monster, l) {
    const victim = this.playersInLocker(l.id);
    this.search = {
      locker: l.id,
      monster: monster.id,
      victim: victim?.id || null,
      start: this.time + 1.1,
      endsAt: this.time + (victim ? 6.5 : 2),
      hits: [null, null, null],
    };
    monster.mimic = null;
    this.emit("search", { locker: l.id });
  }
  beat(p, at) {
    const s = this.search;
    if (!s || s.victim !== p.id) return;
    const t = clamp(
        Number.isFinite(at) ? at : this.time,
        this.time - 0.25,
        this.time + 0.05,
      ),
      age = t - s.start,
      idx = Math.floor(age / 1.6);
    if (idx < 0 || idx > 2 || s.hits[idx] !== null) return;
    const delta = Math.abs(age - idx * 1.6 - 0.8),
      window = this.adapt.lockers >= 5 ? 0.17 : 0.22;
    s.hits[idx] = delta <= window;
    this.emit("beat", { id: p.id, good: s.hits[idx] });
  }
  attack(p) {
    if (
      p.role !== "monster" ||
      this.time < this.releaseAt ||
      this.time < p.stunUntil ||
      this.time - p.attackAt < 1.35 ||
      this.time - p.castAt < 0.75 ||
      this.search
    )
      return;
    p.attackAt = this.time;
    p.mimic = null;
    p.attackSide = 1 - p.attackSide;
    p.pendingAttack = { at: this.time + 0.28, yaw: p.yaw };
  }
  hit(p) {
    const swing = p.pendingAttack;
    p.pendingAttack = null;
    if (!swing || this.time < p.stunUntil || this.search) return;
    const targets = [...this.players.values()].filter(
      (q) =>
        q.role === "survivor" &&
        q.alive &&
        !q.hidden &&
        distance(p, q) < 1.85 &&
        visible(this.map, p, q) &&
        this.time >= q.safeUntil,
    );
    for (const q of targets) {
      const dx = q.x - p.x,
        dz = q.z - p.z,
        d = distance(q, p);
      if (
        d > 0.2 &&
        (-Math.sin(swing.yaw) * dx - Math.cos(swing.yaw) * dz) / d < 0.25
      )
        continue;
      if (q.down) {
        if (this.time - q.downAt > 4) {
          q.alive = false;
          q.down = false;
          this.emit("death", { name: q.name });
        }
      } else {
        q.hp = Math.max(0, q.hp - 30);
        q.channel = null;
        p.lastVictim = q.id;
        this.emit("hurt", { id: q.id });
        if (q.hp === 0) {
          q.down = true;
          q.downAt = this.time;
          q.flash = false;
          this.drop(q);
        }
      }
      break;
    }
    this.check();
  }
  ability(p, kind) {
    if (
      p.role !== "monster" ||
      this.time < this.releaseAt ||
      this.time < p.stunUntil ||
      this.search
    )
      return;
    const cost = kind === "sense" ? 25 : 35,
      ready = kind === "sense" ? "senseReady" : "blackoutReady";
    if (this.time < p[ready] || p.stamina < cost) return;
    p.stamina -= cost;
    p.lastSprint = this.time;
    p[ready] = this.time + (kind === "sense" ? 22 : 38);
    p.castAt = this.time;
    p.castKind = kind;
    p.mimic = null;
    p.pendingAttack = null;
    if (kind === "sense") {
      const radius = this.learned.hearing ? 30 : 24;
      p.pings = [...this.players.values()]
        .filter(
          (q) =>
            q.role === "survivor" &&
            q.alive &&
            !q.hidden &&
            !q.down &&
            !q.crouch &&
            q.noise > 4 &&
            distance(p, q) < radius,
        )
        .map((q) => ({
          x: Math.round(q.x / 2) * 2,
          z: Math.round(q.z / 2) * 2,
          until: this.time + 3,
        }));
      this.emit("sense", { x: p.x, z: p.z });
    } else {
      this.blackout = { x: p.x, z: p.z, radius: 12, until: this.time + 6 };
      this.emit("notice", {
        text: "The creature disrupted nearby ceiling lights. Flashlights still work.",
      });
    }
  }
  mimic(p) {
    if (
      p.role !== "monster" ||
      this.time < this.releaseAt ||
      this.time < p.mimicReady ||
      this.search ||
      this.time < p.stunUntil
    )
      return;
    if (p.mimic) {
      p.mimic = null;
      return;
    }
    const candidates = [...this.players.values()].filter(
      (q) =>
        q.role === "survivor" &&
        q.alive &&
        !q.hidden &&
        distance(p, q) < 24 &&
        visible(this.map, p, q),
    );
    const target =
      candidates.find((q) => q.id === p.lastVictim) ||
      candidates.sort((a, b) => distance(p, a) - distance(p, b))[0];
    if (!target) {
      this.emit("personal", {
        id: p.id,
        text: "See a survivor to borrow their appearance.",
      });
      return;
    }
    p.mimic = { name: target.name, color: target.color };
    p.mimicUntil = this.time + 22;
    p.mimicReady = this.time + 32;
    this.emit("mimic", { x: p.x, z: p.z });
  }
  drop(p) {
    if (!p.carrying) return;
    const f = this.fuses.find((f) => f.id === p.carrying);
    Object.assign(f, { state: "ground", owner: null, x: p.x, z: p.z });
    p.carrying = null;
  }
  learn() {
    for (const [k, condition] of Object.entries({
      cracks: this.adapt.lockers >= 2 || this.time - this.startedAt >= 80,
      resistance: this.adapt.light >= 3,
      hearing: this.adapt.sprint >= 16,
    })) {
      if (condition && !this.learned[k]) {
        this.learned[k] = true;
        this.emit("adapt", {
          kind: k,
          text: {
            cracks: "It has learned to look inside lockers.",
            resistance: "Its eyes are adapting to your flashlights.",
            hearing: "It can now follow distant running footsteps.",
          }[k],
        });
      }
    }
  }
  check() {
    if (this.phase !== "active") return;
    const survivors = [...this.players.values()].filter(
      (p) => p.role === "survivor",
    );
    if (!survivors.some((p) => p.alive)) {
      this.finish(survivors.some((p) => p.escaped) ? "survivors" : "monster");
    }
  }
  finish(winner) {
    this.phase = "results";
    this.winner = winner;
    this.endsAt = this.time + 12;
    this.search = null;
    for (const p of this.players.values()) p.channel = null;
  }
  channel(p) {
    const c = p.channel;
    if (!c) return;
    if (
      distance(p, c) > 0.45 ||
      p.down ||
      p.hidden ||
      this.time - p.lastInput > 1
    ) {
      p.channel = null;
      return;
    }
    if (this.time - c.start < c.duration) return;
    p.channel = null;
    if (c.type === "power" && p.carrying && distance(p, this.map.power) < 2) {
      const f = this.fuses.find((f) => f.id === p.carrying);
      f.state = "installed";
      f.owner = null;
      p.carrying = null;
      this.power++;
      this.emit("power", { count: this.power });
      if (this.power === 3) {
        this.exitOpenAt = this.time + 4;
        this.emit("notice", {
          text: "Power restored. The south exit is opening.",
        });
      }
    }
    if (c.type === "revive") {
      const q = this.players.get(c.id);
      if (q?.alive && q.down && distance(p, q) < 1.8) {
        q.down = false;
        q.hp = 60;
        q.safeUntil = this.time + 4;
        this.emit("revive", { name: q.name });
      }
    }
  }
  tick(dt = 1 / 30) {
    this.time += dt;
    if (this.phase === "waiting" && this.time >= this.endsAt) this.start();
    if (this.phase === "results") {
      if (this.time >= this.endsAt) this.reset();
      return;
    }
    if (this.phase !== "active") return;
    if (this.time >= this.endsAt) {
      this.finish(
        [...this.players.values()].some((p) => p.escaped)
          ? "survivors"
          : "monster",
      );
      return;
    }
    this.learn();
    const monster = this.players.get(this.monster);
    if (monster?.mimic && this.time > monster.mimicUntil) monster.mimic = null;
    if (this.blackout && this.time > this.blackout.until) this.blackout = null;
    if (monster?.pendingAttack && this.time >= monster.pendingAttack.at)
      this.hit(monster);
    for (const p of this.players.values()) {
      if (!p.alive) continue;
      if (p.down) {
        if (this.time - p.downAt > 75) {
          p.alive = false;
          p.down = false;
          this.emit("death", { name: p.name });
        }
        continue;
      }
      if (p.bot) {
        this.bot(p, dt);
        p.lastInput = this.time;
      }
      if (this.time - p.lastInput > 1) p.input = {};
      if (p.hidden) {
        p.stamina = Math.min(100, p.stamina + dt * 19);
        p.sprint = false;
        p.crouch = false;
        continue;
      }
      const locked =
        p.role === "monster" &&
        (this.time < this.releaseAt ||
          this.search ||
          this.time < p.stunUntil ||
          this.time - p.castAt < 0.75);
      const i = p.input || {};
      p.crouch = p.role === "survivor" && !!i.crouch;
      p.sprint =
        !p.crouch && !!i.sprint && p.stamina > 2 && !p.channel && !locked;
      const length = Math.max(1, Math.hypot(i.x || 0, i.z || 0)),
        moving = Math.hypot(i.x || 0, i.z || 0) > 0.05;
      let speed =
        p.role === "monster"
          ? p.mimic
            ? 3.6
            : p.bot
              ? 3.8
              : 4.2
          : p.crouch
            ? 1.65
            : 3.5;
      if (p.sprint)
        speed = p.role === "monster" ? (this.learned.hearing ? 5.6 : 5.25) : 6;
      if (p.sprint && moving) {
        p.stamina = Math.max(
          0,
          p.stamina - dt * (p.role === "monster" ? 15 : 23),
        );
        p.lastSprint = this.time;
        if (p.role === "survivor") this.adapt.sprint += dt;
      } else if (this.time - (p.lastSprint || -10) > 1)
        p.stamina = Math.min(100, p.stamina + dt * 19);
      const dx =
          ((Math.cos(p.yaw) * (i.x || 0) - Math.sin(p.yaw) * (i.z || 0)) /
            length) *
          speed *
          dt,
        dz =
          ((-Math.sin(p.yaw) * (i.x || 0) - Math.cos(p.yaw) * (i.z || 0)) /
            length) *
          speed *
          dt;
      if (!locked) {
        if (!blocked(this.map, p.x + dx, p.z, 0.32)) p.x += dx;
        if (!blocked(this.map, p.x, p.z + dz, 0.32)) p.z += dz;
      }
      p.speed = locked ? 0 : moving ? speed : 0;
      p.noise = p.crouch
        ? 1
        : p.sprint
          ? this.learned.hearing
            ? 27
            : 19
          : moving
            ? 8
            : 0;
      this.channel(p);
    }
    if (monster) {
      let beam = 0;
      for (const p of this.players.values())
        if (
          p.role === "survivor" &&
          p.alive &&
          !p.down &&
          !p.hidden &&
          p.flash &&
          distance(p, monster) < 13 &&
          visible(this.map, p, monster)
        ) {
          const d = distance(p, monster),
            dot =
              (-Math.sin(p.yaw) * (monster.x - p.x) -
                Math.cos(p.yaw) * (monster.z - p.z)) /
              Math.max(0.01, d);
          if (dot > 0.93) beam += dt;
        }
      monster.lightCharge = Math.max(
        0,
        (monster.lightCharge || 0) + beam - (beam ? 0 : dt * 0.5),
      );
      if (
        monster.lightCharge > (this.learned.resistance ? 3 : 1.15) &&
        this.time > (monster.lightReady || 0)
      ) {
        monster.stunUntil = this.time + (this.learned.resistance ? 0.45 : 1.3);
        monster.lightReady = this.time + 7;
        monster.lightCharge = 0;
        monster.mimic = null;
        this.adapt.light++;
        this.emit("repel", {});
      }
    }
    if (this.search) {
      const s = this.search,
        l = this.map.lockers.find((l) => l.id === s.locker),
        m = this.players.get(s.monster);
      if (!m?.alive || distance(m, front(l)) > 2.8 || this.time < m.stunUntil) {
        this.search = null;
      } else if (this.time >= s.endsAt) {
        const victim = this.players.get(s.victim);
        if (victim?.hidden === s.locker) {
          const won = s.hits.every(Boolean),
            unlucky = won && this.random() < 0.1;
          if (!won || unlucky) {
            this.leaveLocker(victim);
            victim.hp = Math.max(1, victim.hp - 25);
            victim.safeUntil = this.time + 1.2;
            this.emit("pull", { id: victim.id, unlucky });
          } else
            this.emit("personal", {
              id: victim.id,
              text: "The footsteps move away.",
            });
        }
        this.search = null;
      }
    }
    this.check();
  }
  follow(p, target) {
    const b = p.brain;
    if (this.time > b.planAt || !b.path.length) {
      b.path = route(this.map, p, target);
      b.planAt = this.time + 2;
    }
    while (b.path.length && distance(p, b.path[0]) < 0.3) b.path.shift();
    const w = b.path[0];
    if (!w) {
      p.input = {};
      return;
    }
    p.yaw = Math.atan2(-(w.x - p.x), -(w.z - p.z));
    p.input = { z: 1 };
  }
  bot(p, dt) {
    if (p.hidden) {
      p.input = {};
      if (this.search?.victim === p.id) {
        const age = this.time - this.search.start,
          idx = Math.floor(age / 1.6);
        if (
          idx >= 0 &&
          idx < 3 &&
          Math.abs(age - idx * 1.6 - 0.8) < 0.08 &&
          this.search.hits[idx] === null &&
          this.random() < 0.85
        )
          this.beat(p, this.time);
      } else if (this.time - p.lastLocker > 8) this.leaveLocker(p);
      return;
    }
    if (p.role === "monster") {
      if (
        this.time < this.releaseAt ||
        this.search ||
        this.time < p.stunUntil ||
        this.time - p.castAt < 0.75
      ) {
        p.input = {};
        return;
      }
      const b = p.brain,
        prey = [...this.players.values()].filter(
          (q) =>
            q.role === "survivor" &&
            q.alive &&
            !q.down &&
            !q.hidden &&
            !q.escaped,
        );
      const seen = prey
        .filter(
          (q) =>
            (distance(p, q) < (q.flash ? 18 : 12) && visible(this.map, p, q)) ||
            distance(p, q) < q.noise,
        )
        .sort((a, b) => distance(p, a) - distance(p, b))[0];
      if (seen) {
        b.target = { x: seen.x, z: seen.z };
        b.seenUntil = this.time + 7;
        if (distance(p, seen) < 1.7 && visible(this.map, p, seen)) {
          p.yaw = Math.atan2(-(seen.x - p.x), -(seen.z - p.z));
          p.input = {};
          this.attack(p);
          return;
        }
        if (
          seen.flash &&
          distance(p, seen) < 10 &&
          this.time > p.blackoutReady &&
          p.stamina > 50 &&
          this.random() < dt * 0.08
        ) {
          this.ability(p, "blackout");
          return;
        }
        this.follow(p, seen);
        p.input.sprint = distance(p, seen) > 5 && p.stamina > 25;
        if (
          !p.mimic &&
          this.time > p.mimicReady &&
          distance(p, seen) > 8 &&
          this.random() < dt * 0.08
        )
          this.mimic(p);
        return;
      }
      if (
        this.time > p.senseReady &&
        p.stamina > 60 &&
        this.random() < dt * 0.04
      ) {
        this.ability(p, "sense");
        if (p.pings.length) {
          b.target = p.pings[0];
          b.seenUntil = this.time + 4;
        }
      }
      const nearLocker = this.map.lockers.find(
        (l) =>
          distance(p, front(l)) < 2 &&
          ((b.heardLocker === l.id && this.time - (b.heardAt || 0) < 20) ||
            this.random() < dt * 0.03),
      );
      if (
        this.learned.cracks &&
        nearLocker &&
        this.time > (b.searchReady || 0)
      ) {
        this.beginSearch(p, nearLocker);
        b.searchReady = this.time + 10;
        return;
      }
      const heard = this.map.lockers.find((l) => l.id === b.heardLocker);
      if (heard && this.time - (b.heardAt || 0) < 15) {
        this.follow(p, front(heard));
        return;
      }
      if (b.target && this.time < b.seenUntil) {
        this.follow(p, b.target);
        return;
      }
      if (!b.patrol || distance(p, b.patrol) < 1) {
        b.patrol =
          this.map.rooms[Math.floor(this.random() * this.map.rooms.length)];
        b.path = [];
      }
      this.follow(p, b.patrol);
      return;
    }
    const monster = this.players.get(this.monster),
      danger =
        monster &&
        !monster.mimic &&
        this.time > this.releaseAt &&
        distance(p, monster) < 8 &&
        visible(this.map, p, monster);
    if (danger) {
      if (
        this.map.lockers.some((l) => distance(p, front(l)) < 1.6) &&
        this.random() < 0.1
      ) {
        this.interact(p);
        return;
      }
      const exits = this.map.rooms
        .filter((r) => !blocked(this.map, r.x, r.z))
        .sort((a, b) => distance(b, monster) - distance(a, monster));
      this.follow(p, exits[0]);
      p.input.sprint = true;
      p.flash = true;
      return;
    }
    const down = [...this.players.values()].find(
      (q) => q !== p && q.alive && q.down && distance(p, q) < 16,
    );
    if (down) {
      if (distance(p, down) < 1.6) {
        p.input = {};
        if (!p.channel) this.interact(p);
      } else this.follow(p, down);
      return;
    }
    const target =
      this.power >= 3
        ? this.map.exit
        : p.carrying
          ? this.map.power
          : this.fuses
              .filter((f) => f.state === "ground")
              .sort((a, b) => distance(p, a) - distance(p, b))[0];
    if (!target) {
      p.input = {};
      return;
    }
    if (distance(p, target) < 1.5) {
      p.input = {};
      if (!p.channel) this.interact(p);
    } else this.follow(p, target);
  }
  snapshot(viewerId) {
    const viewer = this.players.get(viewerId),
      ownMonster = viewer?.role === "monster";
    return {
      code: this.code,
      time: this.time,
      round: this.round,
      phase: this.phase,
      endsAt: this.endsAt,
      releaseAt: this.releaseAt,
      map: this.map,
      power: this.power,
      exitOpenAt: this.exitOpenAt,
      winner: this.winner,
      blackout: this.blackout,
      pings: ownMonster ? viewer.pings.filter((q) => q.until > this.time) : [],
      counts: {
        humans: [...this.players.values()].filter((p) => !p.bot).length,
        total: this.players.size,
        alive: [...this.players.values()].filter(
          (p) => p.role === "survivor" && p.alive,
        ).length,
        escaped: [...this.players.values()].filter((p) => p.escaped).length,
      },
      adapt: { ...this.learned },
      fuses: this.fuses.map((f) => ({ ...f })),
      search: this.search
        ? {
            locker: this.search.locker,
            start: this.search.start,
            endsAt: this.search.endsAt,
            hits:
              this.search.victim === viewerId
                ? [...this.search.hits]
                : undefined,
            yours: this.search.victim === viewerId,
            watching: ownMonster,
            monster: this.search.monster,
            window: this.adapt.lockers >= 5 ? 0.17 : 0.22,
          }
        : null,
      players: [...this.players.values()]
        .filter(
          (p) =>
            p.id === viewerId ||
            (!p.hidden && (!viewer?.alive || distance(p, viewer) < 25)),
        )
        .map((p) => {
          const mimic =
            p.role === "monster" && p.mimic && this.phase === "active";
          return {
            id: p.id,
            name: mimic && !ownMonster ? p.mimic.name : p.name,
            role: mimic && !ownMonster ? "survivor" : p.role,
            kind: mimic ? "survivor" : p.role,
            color: mimic ? p.mimic.color : p.color,
            x: p.x,
            z: p.z,
            yaw: p.yaw,
            pitch: p.pitch,
            alive: p.alive,
            escaped: p.escaped,
            down: p.down,
            crouch: p.crouch,
            sprint: p.sprint,
            speed: p.speed || 0,
            flash: p.flash,
            attackAt: p.attackAt,
            attackSide: p.attackSide,
            castAt: p.castAt,
            castKind: p.castKind,
            activity: p.channel?.type,
            wounded: p.hp < 40,
            skills:
              p.id === viewerId && ownMonster
                ? { senseReady: p.senseReady, blackoutReady: p.blackoutReady }
                : undefined,
            stunned: this.time < p.stunUntil,
            hidden: p.id === viewerId ? p.hidden : null,
            hp: p.id === viewerId ? p.hp : undefined,
            stamina: p.id === viewerId ? p.stamina : undefined,
            carrying: p.id === viewerId ? p.carrying : undefined,
            channel: p.id === viewerId ? p.channel : undefined,
            mimicking: p.id === viewerId ? !!p.mimic : undefined,
            mimicReady: p.id === viewerId ? p.mimicReady : undefined,
          };
        }),
    };
  }
}
