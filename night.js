import { randomUUID } from "node:crypto";
import {
  STATIONS,
  POWERS,
  blocked,
  clearLine,
  yawTo,
  roomLights,
  inLight,
  warpDestination,
  route,
} from "./public/world.js";
export class Night {
  constructor(code) {
    this.code = code;
    this.time = 0;
    this.players = new Map();
    this.events = [];
    this.seq = 0;
    this.round = 0;
    this.phase = "waiting";
    this.blackoutUntil = 0;
    this.tasks = STATIONS.map((t) => ({ ...t, progress: 0, done: false }));
    this.reset();
  }
  reset() {
    this.round++;
    this.phase = "countdown";
    this.startsAt = this.time + 6;
    this.winner = null;
    this.endsAt = 0;
    this.blackoutUntil = 0;
    this.tasks = STATIONS.map((t) => ({ ...t, progress: 0, done: false }));
    for (const p of this.players.values()) this.spawn(p);
    while (
      [...this.players.values()].filter((p) => p.role === "survivor").length < 4
    )
      this.addBot("survivor");
    if (!this.monster) this.addBot("monster");
    this.emit("round", { round: this.round });
  }
  get monster() {
    return [...this.players.values()].find((p) => p.role === "monster");
  }
  spawn(p) {
    const monster = p.role === "monster";
    p.x = monster ? 0 : (p.slot - 1.5) * 1.3;
    p.z = monster ? -16 : 15;
    p.yaw = monster ? Math.PI : 0;
    p.pitch = 0;
    p.health = 100;
    p.alive = true;
    p.stamina = 100;
    p.exhausted = false;
    p.sprint = false;
    p.crouch = false;
    p.flashlight = !monster;
    p.curseUntil = 0;
    p.travelUntil = 0;
    p.cooldowns = {};
    p.clawReady = 0;
    p.strikeAt = 0;
    p.attackAt = -10;
    p.hitAt = -10;
    p.warpAt = -10;
    p.input = {};
    p.lastInput = this.time;
    p.regenAt = 0;
    p.route = null;
    p.routeAt = 0;
    p.targetId = null;
    p.memory = null;
    p.patrolIndex = 0;
    p.working = null;
    p.hidden = false;
    p.nextStep = this.time;
    p.speed = 0;
  }
  addBot(role) {
    const count = [...this.players.values()].filter(
      (p) => p.role === "survivor",
    ).length;
    const p = {
      id: randomUUID(),
      role,
      slot: role === "monster" ? 4 : count,
      bot: true,
      name:
        role === "monster"
          ? "The Shade"
          : ["Ellis", "Morgan", "Reese", "Avery"][count] || "Survivor",
    };
    this.players.set(p.id, p);
    this.spawn(p);
    return p;
  }
  join(id, name, role) {
    role = role === "monster" ? "monster" : "survivor";
    const bot =
      [...this.players.values()].find(
        (p) => p.bot && p.role === role && p.alive,
      ) || [...this.players.values()].find((p) => p.bot && p.role === role);
    if (!bot)
      throw Error(
        role === "monster"
          ? "The creature is already controlled by a player."
          : "All survivor seats are occupied.",
      );
    const p = {
      ...bot,
      id,
      name:
        String(name || "Player")
          .replace(/[^a-zA-Z0-9 _-]/g, "")
          .trim()
          .slice(0, 18) || "Player",
      bot: false,
      input: {},
      lastInput: this.time,
      route: null,
    };
    this.players.delete(bot.id);
    this.players.set(id, p);
    this.emit("join", { name: p.name, role });
    return p;
  }
  leave(id) {
    const p = this.players.get(id);
    if (!p) return;
    this.players.delete(id);
    const replacement = {
      ...p,
      id: randomUUID(),
      bot: true,
      name: p.role === "monster" ? "The Shade" : "Survivor",
      input: {},
      route: null,
    };
    this.players.set(replacement.id, replacement);
  }
  emit(type, data = {}) {
    this.events.push({ id: ++this.seq, type, time: this.time, ...data });
    if (this.events.length > 120) this.events.shift();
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
      p.pitch = Math.max(-1.2, Math.min(1.2, m.pitch));
    p.lastInput = this.time;
  }
  lights() {
    return roomLights(this.time, this.monster, this.blackoutUntil);
  }
  power(p, key) {
    if (
      this.phase !== "active" ||
      p.role !== "monster" ||
      !p.alive ||
      !POWERS[key]
    )
      return {
        ok: false,
        reason: "Only the creature can use this power during the hunt.",
      };
    if ((p.cooldowns[key] || 0) > this.time)
      return { ok: false, reason: "Power is recovering." };
    const lights = this.lights(),
      all = [...this.players.values()];
    if (key === "travel") {
      if (inLight(p, lights, all, this.time, this.blackoutUntil))
        return {
          ok: false,
          reason: "Shadow Travel requires darkness. Leave the light.",
        };
      p.travelUntil = this.time + POWERS.travel.duration;
    }
    if (key === "curse") {
      for (const q of all)
        if (
          q.role === "survivor" &&
          q.alive &&
          Math.hypot(q.x - p.x, q.z - p.z) <= 12
        )
          q.curseUntil = this.time + POWERS.curse.duration;
    }
    if (key === "blackout")
      this.blackoutUntil = this.time + POWERS.blackout.duration;
    if (key === "warp") {
      const target = warpDestination(
        p,
        lights,
        all,
        this.time,
        this.blackoutUntil,
      );
      if (!target)
        return {
          ok: false,
          reason: "Warp needs shadow at both ends and a clear landing.",
        };
      this.emit("warp", { from: { x: p.x, z: p.z }, to: target, owner: p.id });
      p.x = target.x;
      p.z = target.z;
      p.warpAt = this.time;
    }
    p.cooldowns[key] = this.time + POWERS[key].cooldown;
    this.emit("power", { owner: p.id, power: key });
    return { ok: true };
  }
  attack(p) {
    if (
      this.phase !== "active" ||
      p.role !== "monster" ||
      !p.alive ||
      this.time < (p.clawReady || 0)
    )
      return false;
    p.travelUntil = 0;
    p.hidden = false;
    p.attackAt = this.time;
    p.clawReady = this.time + 1.15;
    p.strikeAt = this.time + 0.23;
    this.emit("claw", { owner: p.id, x: p.x, z: p.z });
    return true;
  }
  strike(p) {
    p.strikeAt = 0;
    const target = [...this.players.values()]
      .filter(
        (q) =>
          q.role === "survivor" &&
          q.alive &&
          Math.hypot(q.x - p.x, q.z - p.z) <= 2.35 &&
          Math.abs(
            Math.atan2(
              Math.sin(yawTo(p, q) - p.yaw),
              Math.cos(yawTo(p, q) - p.yaw),
            ),
          ) < 0.95 &&
          clearLine(p, q, 1),
      )
      .sort(
        (a, b) =>
          Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z),
      )[0];
    if (!target) return;
    target.health = Math.max(0, target.health - 34);
    target.hitAt = this.time;
    this.emit("hit", {
      owner: p.id,
      target: target.id,
      x: target.x,
      z: target.z,
      health: target.health,
    });
    if (target.health === 0) {
      target.alive = false;
      target.working = null;
      this.emit("death", { target: target.id, name: target.name });
    }
  }
  action(p, m) {
    if (!p.alive || this.phase !== "active") return false;
    if (m.action === "power") return this.power(p, m.power);
    if (m.action === "claw") return this.attack(p);
    if (m.action === "flashlight" && p.role === "survivor") {
      p.flashlight = !p.flashlight;
      return true;
    }
    return false;
  }
  ai(p, dt) {
    if (!p.alive) return;
    p.input = {};
    let target;
    if (p.role === "monster") {
      target = [...this.players.values()]
        .filter((q) => {
          if (q.role !== "survivor" || !q.alive) return false;
          const d = Math.hypot(p.x - q.x, p.z - q.z);
          const angle = Math.abs(
            Math.atan2(
              Math.sin(yawTo(p, q) - p.yaw),
              Math.cos(yawTo(p, q) - p.yaw),
            ),
          );
          const sight =
            d < (q.crouch && !q.flashlight ? 9 : 20) &&
            (angle < 1.2 || d < 2.5) &&
            clearLine(p, q, 1.5);
          const hearing =
            d < (q.sprint ? 15 : q.speed > 1 && !q.crouch ? 7 : 2.5);
          return sight || hearing;
        })
        .sort(
          (a, b) =>
            Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(p.x - b.x, p.z - b.z),
        )[0];
      if (target)
        p.memory = {
          id: target.id + "-memory",
          x: target.x,
          z: target.z,
          until: this.time + 6,
        };
      else
        target =
          p.memory?.until > this.time
            ? p.memory
            : STATIONS[p.patrolIndex % STATIONS.length];
      const d = Math.hypot(p.x - target.x, p.z - target.z);
      if (!target.role && d < 1.6) {
        p.memory = null;
        p.patrolIndex++;
        p.input = {};
        return;
      }
      if (target.role && d < 2.2 && clearLine(p, target, 1)) {
        p.yaw = yawTo(p, target);
        p.input = {};
        if (this.time > this.startsAt + 4) this.attack(p);
        return;
      }
      if (
        target.role &&
        d < 10 &&
        this.time > this.startsAt + 10 &&
        !(p.cooldowns.curse > this.time)
      )
        this.power(p, "curse");
      if (
        target.role &&
        this.time > this.startsAt + 20 &&
        !(p.cooldowns.blackout > this.time) &&
        d < 13
      )
        this.power(p, "blackout");
      if (
        target.role &&
        d > 5 &&
        this.time > this.startsAt + 10 &&
        !(p.cooldowns.travel > this.time)
      )
        this.power(p, "travel");
    } else {
      const monster = this.monster;
      const danger =
        monster.alive &&
        !monster.hidden &&
        Math.hypot(p.x - monster.x, p.z - monster.z) < 8 &&
        clearLine(p, monster, 1.4);
      if (danger) {
        const options = STATIONS.filter((t) => !blocked(t.x, t.z, 0.95)).sort(
          (a, b) =>
            Math.hypot(b.x - monster.x, b.z - monster.z) -
            Math.hypot(a.x - monster.x, a.z - monster.z),
        );
        target = options[p.slot % 2] || options[0];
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
          Math.hypot(p.x - target.x, p.z - target.z) < 1.65 &&
          clearLine(p, target, 1)
        ) {
          p.input = { work: true };
          p.yaw = yawTo(p, target);
          return;
        }
      }
      p.input = { sprint: danger && p.stamina > 15 };
    }
    if (!target) return;
    const height = p.role === "monster" ? 2.65 : 0.95;
    if (p.targetId !== target.id || !p.route || this.time > p.routeAt) {
      p.route = route(p, target, height) || [];
      p.targetId = target.id;
      p.routeAt = this.time + 1.5;
    }
    while (
      p.route?.length &&
      Math.hypot(p.x - p.route[0].x, p.z - p.route[0].z) < 0.45
    )
      p.route.shift();
    const node = p.route?.[0] || target;
    p.yaw = yawTo(p, node);
    p.input = {
      ...p.input,
      forward: 1,
      crouch:
        p.role === "survivor" &&
        blocked(
          p.x - Math.sin(p.yaw) * 0.7,
          p.z - Math.cos(p.yaw) * 0.7,
          1.75,
        ) &&
        !blocked(
          p.x - Math.sin(p.yaw) * 0.7,
          p.z - Math.cos(p.yaw) * 0.7,
          0.95,
        ),
    };
  }
  finish(winner, reason) {
    if (this.phase !== "active") return;
    this.phase = "finished";
    this.winner = winner;
    this.reason = reason;
    this.endsAt = this.time + 14;
    this.emit("finished", { winner, reason });
  }
  tick(dt = 1 / 30) {
    this.time += dt;
    if (this.phase === "countdown") {
      if (this.time >= this.startsAt) {
        this.phase = "active";
        this.emit("start");
      } else return;
    }
    if (this.phase === "finished") {
      if (this.time >= this.endsAt) this.reset();
      return;
    }
    if (this.phase !== "active") return;
    let lights = this.lights();
    const all = [...this.players.values()];
    for (const p of all) {
      if (!p.alive) continue;
      if (p.bot) this.ai(p, dt);
      else if (this.time - p.lastInput > 0.4) p.input = {};
      p.crouch =
        p.role === "survivor" &&
        (!!p.input.crouch || (p.crouch && blocked(p.x, p.z, 1.75)));
      const shadow = !inLight(p, lights, all, this.time, this.blackoutUntil);
      p.shadow = shadow;
      if (p.role === "monster" && p.travelUntil > this.time && !shadow) {
        p.travelUntil = 0;
        this.emit("revealed", { owner: p.id });
      }
      p.hidden = p.role === "monster" && p.travelUntil > this.time && shadow;
      const f = p.input.forward || 0,
        s = p.input.strafe || 0,
        moving = Math.hypot(f, s) > 0.05;
      p.sprint =
        p.role === "survivor" &&
        moving &&
        !!p.input.sprint &&
        !p.crouch &&
        p.stamina > 0 &&
        !p.exhausted &&
        !p.input.work;
      if (p.sprint) {
        p.stamina = Math.max(0, p.stamina - dt * 21);
        if (p.stamina === 0) p.exhausted = true;
        p.regenAt = this.time + 0.9;
      } else if (this.time > p.regenAt)
        p.stamina = Math.min(100, p.stamina + dt * 16);
      if (p.stamina >= 25) p.exhausted = false;
      let speed =
        p.role === "monster"
          ? p.hidden
            ? 12
            : shadow
              ? 6.3
              : 4.6
          : p.crouch
            ? 1.8
            : p.sprint
              ? 6.6
              : 3.65;
      if (p.bot && p.role === "monster") speed *= 0.8;
      if (p.input.work && p.role === "survivor") speed = 0;
      const l = Math.max(1, Math.hypot(f, s)),
        dx = ((-Math.sin(p.yaw) * f + Math.cos(p.yaw) * s) / l) * speed * dt,
        dz = ((-Math.cos(p.yaw) * f - Math.sin(p.yaw) * s) / l) * speed * dt;
      const height = p.role === "monster" ? 2.65 : p.crouch ? 0.95 : 1.75;
      const oldX = p.x,
        oldZ = p.z;
      if (!blocked(p.x + dx, p.z, height)) p.x += dx;
      if (!blocked(p.x, p.z + dz, height)) p.z += dz;
      p.speed = Math.hypot(p.x - oldX, p.z - oldZ) / dt;
      if (p.role === "monster") {
        if (p.strikeAt && this.time >= p.strikeAt) this.strike(p);
      } else {
        p.working = null;
        if (p.input.work) {
          const task = this.tasks.find(
            (t) =>
              !t.done &&
              Math.hypot(t.x - p.x, t.z - p.z) < 2.15 &&
              clearLine(p, t, 1),
          );
          if (task) p.working = task.id;
        }
        if (p.speed > 1 && this.time > p.nextStep && !p.crouch) {
          p.nextStep = this.time + (p.sprint ? 0.32 : 0.58);
          this.emit("step", { owner: p.id, x: p.x, z: p.z, sprint: p.sprint });
        }
      }
    }
    lights = this.lights();
    for (const p of all)
      if (p.role === "monster") {
        p.shadow = !inLight(p, lights, all, this.time, this.blackoutUntil);
        if (p.travelUntil > this.time && !p.shadow) p.travelUntil = 0;
        p.hidden = p.travelUntil > this.time && p.shadow;
      }
    for (const task of this.tasks) {
      if (task.done) continue;
      const workers = all.filter(
        (p) => p.alive && p.role === "survivor" && p.working === task.id,
      );
      if (workers.length) {
        task.progress = Math.min(
          1,
          task.progress + (dt / 8) * Math.min(1.8, workers.length),
        );
        if (task.progress >= 1) {
          task.done = true;
          this.emit("task", { station: task.id, name: task.name });
        }
      }
    }
    if (this.tasks.every((t) => t.done))
      this.finish("survivors", "All five systems restored.");
    else if (!all.some((p) => p.role === "survivor" && p.alive))
      this.finish("monster", "No survivors remain.");
  }
  snapshot(viewer) {
    const self = this.players.get(viewer);
    return {
      code: this.code,
      phase: this.phase,
      time: this.time,
      round: this.round,
      startsIn: Math.max(0, this.startsAt - this.time),
      resetIn: Math.max(0, this.endsAt - this.time),
      winner: this.winner,
      reason: this.reason,
      blackout: Math.max(0, this.blackoutUntil - this.time),
      lights: this.lights(),
      tasks: this.tasks,
      players: [...this.players.values()].map((p) => {
        if (p.role === "monster" && p.hidden && self?.role === "survivor")
          return {
            id: p.id,
            role: p.role,
            hidden: true,
            alive: true,
            name: p.name,
            bot: p.bot,
          };
        return {
          id: p.id,
          name: p.name,
          role: p.role,
          bot: p.bot,
          alive: p.alive,
          x: p.x,
          z: p.z,
          yaw: p.yaw,
          pitch: p.pitch,
          health: p.health,
          stamina: p.stamina,
          exhausted: p.exhausted,
          sprint: p.sprint,
          crouch: p.crouch,
          flashlight: p.flashlight,
          curse: Math.max(0, p.curseUntil - this.time),
          travel: Math.max(0, p.travelUntil - this.time),
          cooldowns: Object.fromEntries(
            Object.entries(p.cooldowns).map(([k, t]) => [
              k,
              Math.max(0, t - this.time),
            ]),
          ),
          claw: Math.max(0, (p.clawReady || 0) - this.time),
          attackAt: p.attackAt,
          hitAt: p.hitAt,
          warpAt: p.warpAt,
          shadow: p.shadow,
          hidden: p.hidden,
          speed: p.speed,
          working: p.working,
        };
      }),
    };
  }
}
