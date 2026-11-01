import { CHECK_DURATION, CHECK_WIDTH, checkHit } from "./public/skill.js";
import { randomUUID } from "node:crypto";
import {
  MAP_IDS,
  makeWorld,
  blocked,
  clearLine,
  yawTo,
  route,
} from "./public/world.js";
import {
  KILLERS,
  SURVIVORS,
  SKINS,
  getCharacter,
} from "./public/characters.js";
export class Hunt {
  constructor(code, map = "pinewatch") {
    this.code = code;
    this.players = new Map();
    this.events = [];
    this.sequence = 0;
    this.time = 0;
    this.round = 0;
    this.random = Math.random;
    this.mapId = map;
    this.reset(false);
  }
  get killer() {
    return [...this.players.values()].find((p) => p.role === "killer");
  }
  emit(type, data = {}) {
    this.events.push({ ...data, type, id: ++this.sequence, time: this.time });
    if (this.events.length > 150) this.events.shift();
  }
  reset(rotate = true) {
    if (rotate)
      this.mapId = MAP_IDS[(MAP_IDS.indexOf(this.mapId) + 1) % MAP_IDS.length];
    this.world = makeWorld(this.mapId);
    this.round++;
    this.phase = "countdown";
    this.startsAt = this.time + 8;
    this.remaining = 210;
    this.result = null;
    this.winner = null;
    this.reason = "";
    this.lastSurvivor = false;
    this.tasks = this.world.generators.map((t) => ({
      ...t,
      progress: 0,
      done: false,
    }));
    this.pallets = this.world.pallets.map((p) => ({
      ...p,
      state: "up",
      health: 2,
    }));
    this.traps = [];
    this.projectiles = [];
    this.footprints = [];
    for (const p of this.players.values()) this.spawn(p);
    while (
      [...this.players.values()].filter((p) => p.role === "survivor").length < 4
    )
      this.addBot("survivor");
    if (!this.killer) this.addBot("killer");
    this.emit("round", { map: this.mapId });
  }
  spawn(p) {
    const def = getCharacter(p),
      pos =
        p.role === "killer"
          ? this.world.spawns.killer
          : this.world.spawns.survivors[p.slot];
    Object.assign(p, {
      x: pos.x,
      z: pos.z,
      y: 0,
      yaw: p.role === "killer" ? Math.PI : 0,
      pitch: 0,
      health: def.health,
      maxHealth: def.health,
      alive: true,
      stamina: def.stamina,
      maxStamina: def.stamina,
      exhausted: false,
      sprint: false,
      crouch: false,
      flashlight: p.role === "survivor",
      input: {},
      lastInput: this.time,
      cooldowns: {},
      attackAt: -10,
      hitAt: -10,
      attackReady: 0,
      strikeAt: 0,
      stunUntil: 0,
      slowUntil: 0,
      focusUntil: 0,
      boostUntil: 0,
      rushUntil: 0,
      repairUntil: 0,
      working: null,
      check: null,
      checkResult: null,
      checkResultAt: -10,
      nextCheck: 0,
      repairPausedUntil: 0,
      route: null,
      routeAt: 0,
      targetId: null,
      memory: null,
      patrol: 0,
      speed: 0,
      regenAt: 0,
      nextStep: 0,
      vaultUntil: 0,
      vaultAt: -10,
      vaultFrom: null,
      vaultTo: null,
      vaultReady: 0,
      trackUntil: 0,
    });
  }
  addBot(role) {
    const slot =
      role === "killer"
        ? 4
        : [...this.players.values()].filter((p) => p.role === "survivor")
            .length;
    const character =
      role === "killer"
        ? "foreman"
        : ["runner", "medic", "engineer", "runner"][slot];
    const p = {
      id: randomUUID(),
      role,
      slot,
      character,
      skin: "default",
      bot: true,
      name:
        role === "killer"
          ? "The Foreman"
          : ["Ellis", "Morgan", "Reese", "Avery"][slot],
    };
    this.players.set(p.id, p);
    this.spawn(p);
    return p;
  }
  join(id, name, role, character, skin) {
    role = role === "killer" ? "killer" : "survivor";
    character =
      role === "killer"
        ? KILLERS[character]
          ? character
          : "foreman"
        : SURVIVORS[character]
          ? character
          : "runner";
    const old =
      [...this.players.values()].find(
        (p) => p.role === role && p.bot && p.alive,
      ) || [...this.players.values()].find((p) => p.role === role && p.bot);
    if (!old)
      throw Error(
        role === "killer"
          ? "The killer seat is already taken."
          : "All four survivor seats are taken.",
      );
    const p = {
      ...old,
      id,
      role,
      character,
      skin: SKINS[skin] ? skin : "default",
      name:
        String(name || "Player")
          .replace(/[^a-zA-Z0-9 _-]/g, "")
          .slice(0, 18) || "Player",
      bot: false,
      input: {},
      lastInput: this.time,
      route: null,
    };
    p.maxHealth = getCharacter(p).health;
    p.health = Math.round((p.maxHealth * old.health) / old.maxHealth);
    p.maxStamina = getCharacter(p).stamina;
    p.stamina = (p.maxStamina * old.stamina) / old.maxStamina;
    this.players.delete(old.id);
    this.players.set(id, p);
    this.emit("join", { name: p.name });
    return p;
  }
  leave(id) {
    const p = this.players.get(id);
    if (!p) return;
    this.players.delete(id);
    this.players.set((p.id = randomUUID()), {
      ...p,
      bot: true,
      name: p.role === "killer" ? getCharacter(p).name : "Survivor",
      input: {},
      route: null,
    });
  }
  input(p, m) {
    p.input = {
      forward: Math.max(-1, Math.min(1, Number(m.forward) || 0)),
      strafe: Math.max(-1, Math.min(1, Number(m.strafe) || 0)),
      sprint: !!m.sprint,
      crouch: !!m.crouch,
      work: !!m.work,
    };
    if (Number.isFinite(m.yaw)) p.yaw = m.yaw % (Math.PI * 2);
    if (Number.isFinite(m.pitch))
      p.pitch = Math.max(-1.15, Math.min(1.15, m.pitch));
    p.lastInput = this.time;
  }
  damage(p, amount, owner) {
    if (!p.alive) return;
    p.health = Math.max(0, p.health - amount);
    p.hitAt = this.time;
    p.working = null;
    p.check = null;
    this.emit("hit", { target: p.id, owner, amount, x: p.x, z: p.z });
    if (!p.health) {
      p.alive = false;
      p.working = null;
      this.emit("death", { target: p.id, name: p.name });
      this.remaining += 12;
    }
  }
  attack(p) {
    if (
      this.phase !== "active" ||
      !p.alive ||
      p.role !== "killer" ||
      p.attackReady > this.time ||
      p.stunUntil > this.time ||
      p.vaultUntil > this.time
    )
      return false;
    const def = getCharacter(p);
    p.attackAt = this.time;
    p.attackReady = this.time + def.recovery;
    p.strikeAt = this.time + def.attackDelay;
    this.emit("swing", { owner: p.id });
    return true;
  }
  strike(p) {
    p.strikeAt = 0;
    const def = getCharacter(p),
      angle = (q) =>
        Math.abs(
          Math.atan2(
            Math.sin(yawTo(p, q) - p.yaw),
            Math.cos(yawTo(p, q) - p.yaw),
          ),
        );
    const pallet = this.pallets.find(
      (t) =>
        t.state === "down" &&
        Math.hypot(p.x - t.x, p.z - t.z) < 2.8 &&
        angle(t) < 1,
    );
    if (pallet) {
      pallet.health--;
      if (pallet.health <= 0) {
        pallet.state = "broken";
        this.emit("break", { x: pallet.x, z: pallet.z });
      }
      return;
    }
    const q = [...this.players.values()]
      .filter(
        (q) =>
          q.role === "survivor" &&
          q.alive &&
          Math.hypot(p.x - q.x, p.z - q.z) <= def.reach &&
          angle(q) < 1 &&
          clearLine(this.world, p, q, 1.1, this.pallets),
      )
      .sort(
        (a, b) =>
          Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(p.x - b.x, p.z - b.z),
      )[0];
    if (q) {
      this.damage(q, def.damage, p.id);
      q.boostUntil = this.time + 1.5;
    }
  }
  power(p, key) {
    if (this.phase !== "active" || !p.alive || p.stunUntil > this.time)
      return { ok: false, reason: "Not available right now." };
    const def = getCharacter(p),
      ability =
        p.role === "killer"
          ? def.abilities.find((a) => a.id === key)
          : def.ability.id === key
            ? def.ability
            : null;
    if (!ability)
      return {
        ok: false,
        reason: "This character does not have that ability.",
      };
    if (p.cooldowns[key] > this.time)
      return { ok: false, reason: "Ability is recovering." };
    if (key === "rush") {
      p.rushUntil = this.time + 0.85;
      p.rushYaw = p.yaw;
      p.rushHit = false;
    }
    if (key === "trap") {
      const x = p.x - Math.sin(p.yaw) * 1.7,
        z = p.z - Math.cos(p.yaw) * 1.7;
      if (blocked(this.world, x, z, 1, 0.2, this.pallets))
        return { ok: false, reason: "Choose open ground for the snare." };
      const owned = this.traps.filter((t) => t.owner === p.id);
      if (owned.length >= 3)
        this.traps = this.traps.filter((t) => t.id !== owned[0].id);
      this.traps.push({
        id: randomUUID(),
        owner: p.id,
        x,
        z,
        armedAt: this.time + 1,
        active: true,
      });
    }
    if (key === "focus") {
      p.focusUntil = this.time + 6;
      p.stamina = p.maxStamina;
    }
    if (key === "throw")
      this.projectiles.push({
        id: randomUUID(),
        owner: p.id,
        x: p.x,
        z: p.z,
        dx: -Math.sin(p.yaw),
        dz: -Math.cos(p.yaw),
        until: this.time + 3,
      });
    if (key === "track") p.trackUntil = this.time + 8;
    if (key === "bandage") {
      for (const q of this.players.values())
        if (
          q.role === "survivor" &&
          q.alive &&
          Math.hypot(q.x - p.x, q.z - p.z) < 5 &&
          clearLine(this.world, p, q, 1)
        )
          q.health = Math.min(q.maxHealth, q.health + 25);
    }
    if (key === "secondwind") {
      p.stamina = Math.min(p.maxStamina, p.stamina + 40);
      p.boostUntil = this.time + 3;
      p.exhausted = false;
    }
    if (key === "overclock") p.repairUntil = this.time + 6;
    p.cooldowns[key] = this.time + ability.cooldown;
    this.emit("ability", { owner: p.id, ability: key, x: p.x, z: p.z });
    return { ok: true };
  }
  vault(p) {
    if (p.vaultReady > this.time || p.stunUntil > this.time) return false;
    const candidates = [
      ...this.world.vaults,
      ...this.pallets
        .filter((t) => t.state === "down")
        .map((t) => ({ x: t.x, z: t.z, axis: t.w > t.d ? "z" : "x" })),
    ];
    const v = candidates.find((v) => Math.hypot(p.x - v.x, p.z - v.z) < 2.2);
    if (!v) return false;
    const axis = v.axis,
      sign = axis === "x" ? (p.x < v.x ? 1 : -1) : p.z < v.z ? 1 : -1,
      to = {
        x: axis === "x" ? v.x + sign * 2 : p.x,
        z: axis === "z" ? v.z + sign * 2 : p.z,
      };
    if (blocked(this.world, to.x, to.z, 1.7, 0.36, this.pallets)) return false;
    p.vaultFrom = { x: p.x, z: p.z };
    p.vaultTo = to;
    p.vaultAt = this.time;
    p.vaultUntil = this.time + (p.role === "killer" ? 1 : 0.62);
    p.vaultReady = this.time + 2;
    return true;
  }
  pallet(p) {
    if (p.role !== "survivor" || !p.alive) return false;
    const t = this.pallets.find(
      (t) => t.state === "up" && Math.hypot(p.x - t.x, p.z - t.z) < 2.3,
    );
    if (!t) return false;
    t.state = "down";
    const k = this.killer;
    if (k.alive && Math.hypot(k.x - t.x, k.z - t.z) < 2.5) {
      k.stunUntil = this.time + 2.2;
      k.rushUntil = 0;
      k.strikeAt = 0;
      this.emit("stun", { target: k.id });
    }
    this.emit("pallet", { id: t.id, x: t.x, z: t.z });
    return true;
  }
  startRepair(p) {
    if (
      this.phase !== "active" ||
      p.role !== "survivor" ||
      !p.alive ||
      p.stunUntil > this.time
    )
      return false;
    if (p.working) {
      p.working = null;
      p.check = null;
      return true;
    }
    const t = this.tasks.find(
      (t) =>
        !t.done &&
        Math.hypot(p.x - t.x, p.z - t.z) < 2.4 &&
        clearLine(this.world, p, t, 1.8),
    );
    if (!t) return false;
    p.working = t.id;
    if (!p.nextCheck) p.nextCheck = this.time + 0.8;
    p.input.forward = 0;
    p.input.strafe = 0;
    return true;
  }
  newCheck(p) {
    p.check = {
      id: randomUUID(),
      startsAt: this.time + 0.45,
      duration: CHECK_DURATION,
      zoneStart: 0.36 + this.random() * 0.28,
      zoneWidth: CHECK_WIDTH,
    };
  }
  resolveCheck(p, id) {
    if (!p.check || p.check.id !== id || !p.working || !p.alive) return false;
    if (!checkHit(p.check, this.time)) {
      this.failCheck(p);
      return false;
    }
    const t = this.tasks.find((t) => t.id === p.working);
    if (t) t.progress = Math.min(0.99, t.progress + 0.025);
    p.check = null;
    p.checkResult = "success";
    p.checkResultAt = this.time;
    p.nextCheck = this.time + 3.5 + this.random() * 1.8;
    this.emit("checkSuccess", { owner: p.id });
    return true;
  }
  failCheck(p) {
    p.checkResult = "failed";
    p.checkResultAt = this.time;
    const t = this.tasks.find((t) => t.id === p.working);
    p.check = null;
    p.nextCheck = this.time + 4;
    p.repairPausedUntil = this.time + 2;
    if (!t) return;
    t.progress = Math.max(0, t.progress - 0.06);
    t.alertUntil = this.time + 8;
    this.killer.memory = {
      x: t.x,
      z: t.z,
      id: "noise-" + t.id,
      until: this.time + 8,
    };
    this.killer.routeAt = 0;
    this.emit("repairFailed", { owner: p.id, station: t.id, x: t.x, z: t.z });
  }
  action(p, m) {
    if (this.phase !== "active" || !p.alive) return false;
    if (m.action === "repair") return this.startRepair(p);
    if (m.action === "skillcheck") return this.resolveCheck(p, m.checkId);
    if (m.action === "attack") return this.attack(p);
    if (m.action === "ability") return this.power(p, m.ability);
    if (m.action === "vault") return this.vault(p);
    if (m.action === "pallet") return this.pallet(p);
    if (m.action === "flashlight" && p.role === "survivor") {
      p.flashlight = !p.flashlight;
      return true;
    }
    return false;
  }
  bot(p) {
    p.input = {};
    const k = this.killer;
    let target;
    if (p.role === "killer") {
      target = [...this.players.values()]
        .filter(
          (q) =>
            q.role === "survivor" &&
            q.alive &&
            ((Math.hypot(p.x - q.x, p.z - q.z) < (q.crouch ? 9 : 22) &&
              clearLine(this.world, p, q, 1.5)) ||
              (q.sprint && Math.hypot(p.x - q.x, p.z - q.z) < 16)),
        )
        .sort(
          (a, b) =>
            Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z),
        )[0];
      if (target) p.memory = { ...target, id: "memory", until: this.time + 6 };
      else
        target =
          p.memory?.until > this.time ? p.memory : this.tasks[p.patrol % 5];
      if (!target.role && Math.hypot(p.x - target.x, p.z - target.z) < 2) {
        p.patrol++;
        p.memory = null;
        return;
      }
      if (target.role && Math.hypot(p.x - target.x, p.z - target.z) < 2.2) {
        p.yaw = yawTo(p, target);
        this.attack(p);
        return;
      }
      if (target.role && Math.hypot(p.x - target.x, p.z - target.z) > 4) {
        const a = getCharacter(p).abilities[0];
        if (
          !(p.cooldowns[a.id] > this.time) &&
          this.time > this.startsAt + 10 &&
          clearLine(this.world, p, target, 1.4)
        ) {
          p.yaw = yawTo(p, target);
          this.power(p, a.id);
        }
      }
      p.input.sprint = !!target.role && p.stamina > 20;
    } else {
      const danger =
        k.alive &&
        Math.hypot(k.x - p.x, k.z - p.z) < 11 &&
        clearLine(this.world, p, k, 1.4);
      if (danger) {
        target = this.tasks
          .slice()
          .sort(
            (a, b) =>
              Math.hypot(b.x - k.x, b.z - k.z) -
              Math.hypot(a.x - k.x, a.z - k.z),
          )[0];
        p.input.sprint = p.stamina > 15;
        if (p.health < 60 && p.character === "medic") this.power(p, "bandage");
        if (p.stamina < 30 && p.character === "runner")
          this.power(p, "secondwind");
        if (Math.hypot(k.x - p.x, k.z - p.z) < 4) this.pallet(p);
      } else {
        target = this.tasks
          .filter((t) => !t.done)
          .sort(
            (a, b) =>
              Math.hypot(a.x - p.x, a.z - p.z) -
              Math.hypot(b.x - p.x, b.z - p.z),
          )[0];
        if (!target) return;
        if (
          Math.hypot(p.x - target.x, p.z - target.z) < 2.1 &&
          clearLine(this.world, p, target, 1.8)
        ) {
          if (!p.working) this.startRepair(p);
          if (p.character === "engineer") this.power(p, "overclock");
          return;
        }
      }
    }
    if (!target) return;
    if (p.targetId !== target.id || !p.route || this.time > p.routeAt) {
      p.route = route(this.world, p, target, 1.7, this.pallets);
      p.targetId = target.id;
      p.routeAt = this.time + 2 + p.slot * 0.11;
    }
    while (
      p.route.length &&
      Math.hypot(p.x - p.route[0].x, p.z - p.route[0].z) < 0.5
    )
      p.route.shift();
    const next = p.route[0] || target;
    p.yaw = yawTo(p, next);
    p.input.forward = 1;
  }
  finish(winner, reason) {
    if (this.phase !== "active") return;
    this.phase = "finished";
    this.winner = winner;
    this.reason = reason;
    this.endsAt = this.time + 14;
    this.emit("finish", { winner, reason });
  }
  tick(dt = 1 / 30) {
    this.time += dt;
    if (this.phase === "countdown") {
      if (this.time < this.startsAt) return;
      this.phase = "active";
      this.emit("start");
    }
    if (this.phase === "finished") {
      if (this.time >= this.endsAt) this.reset();
      return;
    }
    if (this.phase !== "active") return;
    this.remaining = Math.max(0, this.remaining - dt);
    const alive = [...this.players.values()].filter(
      (p) => p.role === "survivor" && p.alive,
    );
    if (alive.length === 1 && !this.lastSurvivor) {
      this.lastSurvivor = true;
      this.remaining = Math.min(this.remaining, 65);
      this.emit("last");
    }
    for (const p of this.players.values()) {
      if (!p.alive) continue;
      const def = getCharacter(p);
      if (p.bot) this.bot(p);
      else if (this.time - p.lastInput > 0.45) p.input = {};
      if (p.vaultUntil > this.time) {
        p.working = null;
        p.check = null;
        p.sprint = false;
        const u =
          1 - (p.vaultUntil - this.time) / (p.role === "killer" ? 1 : 0.62);
        p.x = p.vaultFrom.x + (p.vaultTo.x - p.vaultFrom.x) * u;
        p.z = p.vaultFrom.z + (p.vaultTo.z - p.vaultFrom.z) * u;
        p.y = Math.sin(u * Math.PI) * 0.75;
        continue;
      }
      if (p.vaultTo) {
        p.x = p.vaultTo.x;
        p.z = p.vaultTo.z;
        p.vaultFrom = null;
        p.vaultTo = null;
      }
      p.y = 0;
      p.crouch = p.role === "survivor" && p.input.crouch;
      const f = p.input.forward || 0,
        s = p.input.strafe || 0,
        moving = Math.hypot(f, s) > 0.1;
      if (p.working) {
        const t = this.tasks.find((t) => t.id === p.working);
        if (
          !t ||
          t.done ||
          moving ||
          p.stunUntil > this.time ||
          Math.hypot(p.x - t.x, p.z - t.z) > 2.4 ||
          !clearLine(this.world, p, t, 1.8)
        ) {
          p.working = null;
          p.check = null;
        }
      }
      if (p.working) {
        if (
          !p.check &&
          this.time >= p.nextCheck &&
          this.time >= p.repairPausedUntil
        )
          this.newCheck(p);
        if (p.check) {
          if (
            p.bot &&
            this.time >=
              p.check.startsAt +
                (p.check.zoneStart + CHECK_WIDTH * 0.5) * p.check.duration
          )
            this.resolveCheck(p, p.check.id);
          else if (this.time > p.check.startsAt + p.check.duration)
            this.failCheck(p);
        }
      }
      p.sprint =
        !!p.input.sprint &&
        moving &&
        !p.crouch &&
        !p.exhausted &&
        !p.working &&
        p.stamina > 0;
      if (p.sprint) {
        p.stamina = Math.max(0, p.stamina - 20 * dt);
        p.regenAt = this.time + 0.8;
        if (!p.stamina) p.exhausted = true;
      } else if (this.time > p.regenAt)
        p.stamina = Math.min(p.maxStamina, p.stamina + 15 * dt);
      if (p.stamina > 25) p.exhausted = false;
      let speed = p.crouch ? 1.9 : p.sprint ? def.sprint : def.walk;
      if (p.focusUntil > this.time) speed *= 1.12;
      if (p.boostUntil > this.time) speed *= 1.16;
      if (p.slowUntil > this.time) speed *= 0.65;
      if (p.attackAt + 0.5 > this.time) speed *= 0.48;
      if (p.role === "killer" && p.bot) speed *= 0.94;
      if (p.working || p.stunUntil > this.time) speed = 0;
      let dx, dz;
      if (p.rushUntil > this.time) {
        dx = -Math.sin(p.rushYaw) * 12 * dt;
        dz = -Math.cos(p.rushYaw) * 12 * dt;
      } else {
        const l = Math.max(1, Math.hypot(f, s));
        dx = ((-Math.sin(p.yaw) * f + Math.cos(p.yaw) * s) / l) * speed * dt;
        dz = ((-Math.cos(p.yaw) * f - Math.sin(p.yaw) * s) / l) * speed * dt;
      }
      const old = { x: p.x, z: p.z };
      if (!blocked(this.world, p.x + dx, p.z, 1.7, 0.36, this.pallets))
        p.x += dx;
      else p.rushUntil = 0;
      if (!blocked(this.world, p.x, p.z + dz, 1.7, 0.36, this.pallets))
        p.z += dz;
      else p.rushUntil = 0;
      p.speed = Math.hypot(p.x - old.x, p.z - old.z) / dt;
      if (p.role === "killer") {
        if (p.strikeAt && this.time >= p.strikeAt && p.stunUntil <= this.time)
          this.strike(p);
        if (p.rushUntil > this.time && !p.rushHit) {
          const q = alive.find((q) => Math.hypot(q.x - p.x, q.z - p.z) < 1.2);
          if (q) {
            this.damage(q, 20, p.id);
            q.slowUntil = this.time + 1;
            p.rushHit = true;
            p.rushUntil = 0;
          }
        }
      } else {
        if (p.speed > 1 && !p.crouch && this.time > p.nextStep) {
          p.nextStep = this.time + (p.sprint ? 0.3 : 0.55);
          this.footprints.push({
            x: p.x,
            z: p.z,
            until: this.time + 9,
            id: randomUUID(),
          });
          this.emit("step", { owner: p.id, x: p.x, z: p.z, sprint: p.sprint });
        }
        for (const t of this.traps)
          if (
            t.active &&
            this.time > t.armedAt &&
            Math.hypot(p.x - t.x, p.z - t.z) < 0.7
          ) {
            t.active = false;
            p.stunUntil = this.time + 1.5;
            this.damage(p, 12, t.owner);
            this.emit("snare", { target: p.id });
          }
      }
    }
    for (const task of this.tasks)
      if (!task.done) {
        const workers = [...this.players.values()].filter(
          (p) =>
            p.alive &&
            p.working === task.id &&
            p.stunUntil <= this.time &&
            p.repairPausedUntil <= this.time &&
            !p.check,
        );
        for (const p of workers)
          task.progress +=
            ((dt / 24) *
              getCharacter(p).repair *
              (p.repairUntil > this.time ? 2 : 1)) /
            Math.max(1, workers.length / 1.8);
        if (task.progress >= 1) {
          task.progress = 1;
          task.done = true;
          for (const p of workers) {
            p.working = null;
            p.check = null;
          }
          this.remaining = Math.max(0, this.remaining - 25);
          this.emit("generator", { station: task.id });
        }
      }
    this.footprints = this.footprints
      .filter((p) => p.until > this.time)
      .slice(-100);
    for (const b of this.projectiles) {
      if (b.until < this.time) continue;
      const next = { x: b.x + b.dx * 16 * dt, z: b.z + b.dz * 16 * dt };
      if (!clearLine(this.world, b, next, 1.2, this.pallets)) {
        b.until = 0;
        continue;
      }
      b.x = next.x;
      b.z = next.z;
      const q = alive.find(
        (q) => q.alive && Math.hypot(q.x - b.x, q.z - b.z) < 0.65,
      );
      if (q) {
        this.damage(q, 18, b.owner);
        q.slowUntil = this.time + 2;
        b.until = 0;
      }
    }
    this.projectiles = this.projectiles.filter((b) => b.until > this.time);
    if (
      ![...this.players.values()].some((p) => p.role === "survivor" && p.alive)
    )
      this.finish("killer", "All survivors were eliminated.");
    else if (this.tasks.every((t) => t.done))
      this.finish("survivors", "Every generator is back online.");
    else if (this.remaining <= 0)
      this.finish("survivors", "The rescue team arrived.");
  }
  snapshot(id) {
    const self = this.players.get(id);
    return {
      code: this.code,
      mapId: this.mapId,
      mapName: this.world.name,
      time: this.time,
      phase: this.phase,
      round: this.round,
      startsIn: Math.max(0, this.startsAt - this.time),
      resetIn: Math.max(0, (this.endsAt || 0) - this.time),
      remaining: this.remaining,
      winner: this.winner,
      reason: this.reason,
      tasks: this.tasks,
      pallets: this.pallets,
      traps: this.traps.filter((t) => t.active),
      projectiles: this.projectiles,
      footprints:
        self?.role === "killer" && self.trackUntil > this.time
          ? this.footprints
          : [],
      players: [...this.players.values()].map((p) => {
        const { input, route, memory, vaultFrom, vaultTo, check, ...data } = p;
        return {
          ...data,
          check: p.id === id ? check : null,
          cooldowns: Object.fromEntries(
            Object.entries(p.cooldowns).map(([k, v]) => [
              k,
              Math.max(0, v - this.time),
            ]),
          ),
        };
      }),
    };
  }
}
