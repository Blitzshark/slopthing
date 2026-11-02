import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes, createHmac, timingSafeEqual } from "node:crypto";
import {
  makeMap,
  blocked,
  PROPS,
  ANIMALS,
  GUNS,
  rayBox,
  targetBox,
  dimensions,
  ROOM_SIZE,
  HUNTER_ROOM,
  route,
} from "./public/hunt-world.js";
function profileSecret() {
  if (process.env.SAVE_SECRET) return process.env.SAVE_SECRET;
  const path = new URL("./data/hunt-save-key", import.meta.url);
  if (process.env.DATA_DIR)
    path.href = new URL(
      "file://" + process.env.DATA_DIR.replace(/\/$/, "") + "/hunt-save-key",
    ).href;
  try {
    mkdirSync(new URL(".", path), { recursive: true });
    try {
      return readFileSync(path, "utf8");
    } catch {
      const key = randomBytes(32).toString("hex");
      writeFileSync(path, key, { mode: 0o600, flag: "wx" });
      return key;
    }
  } catch {
    return randomBytes(32).toString("hex");
  }
}
const secret = profileSecret();
const sign = (s) => createHmac("sha256", secret).update(s).digest("hex");
export function saveProfile(p) {
  const data = Buffer.from(
    JSON.stringify({ coins: p.coins, unlocks: p.unlocks, wins: p.wins }),
  ).toString("base64url");
  return data + "." + sign(data);
}
export function loadProfile(token) {
  try {
    const [data, sig] = String(token).split(".");
    const expected = sign(data);
    if (
      !sig ||
      sig.length !== expected.length ||
      !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))
    )
      throw 0;
    const p = JSON.parse(Buffer.from(data, "base64url"));
    return {
      coins: Math.max(0, Number(p.coins) || 0),
      unlocks: p.unlocks.filter(
        (x) => typeof x === "string" && Object.hasOwn(GUNS, x),
      ),
      wins: Number(p.wins) || 0,
    };
  } catch {
    return { coins: 0, unlocks: ["pistol"], wins: 0 };
  }
}
export class Hunt {
  constructor(code, mode = "props", { random = Math.random } = {}) {
    this.random = random;
    this.code = code;
    this.mode = mode === "animals" ? "animals" : "props";
    this.players = new Map();
    this.events = [];
    this.time = 0;
    this.round = 0;
    this.order = 0;
    this.reset();
  }
  emit(type, data = {}) {
    this.events.push({ type, ...data });
    if (this.events.length > 200) this.events.shift();
  }
  reset() {
    this.round++;
    this.map = makeMap(randomBytes(4).readUInt32LE(), this.mode);
    this.phase = "waiting";
    this.endsAt = this.time + 12;
    this.hunter = null;
    this.winner = null;
    this.guesses = 0;
    this.projectiles = [];
    this.decoys = this.map.objects.map((o) => ({ ...o }));
    this.fillBots();
    for (const p of this.players.values()) this.prepare(p);
  }
  clearSpot(x, z, kind, scale = 1, ignoreId = null) {
    const d = dimensions(kind, scale),
      radius = Math.max(d.w, d.d) / 2 + 0.06;
    if (blocked(this.map, x, z, radius)) return false;
    return !this.decoys.some((o) => {
      const b = dimensions(o.kind, o.scale);
      return (
        Math.hypot(x - o.x, z - o.z) < radius + Math.max(b.w, b.d) / 2 + 0.06
      );
    });
  }
  prepare(p) {
    const o =
      this.map.objects[Math.floor(Math.random() * this.map.objects.length)];
    let x = 0,
      z = 0;
    for (let n = 0; n < 300; n++) {
      x = (Math.random() - 0.5) * 44;
      z = (Math.random() - 0.5) * 44;
      if (this.clearSpot(x, z, o.kind)) break;
    }
    Object.assign(p, {
      x,
      z,
      yaw: o.yaw,
      viewYaw: o.yaw,
      pitch: 0,
      kind: o.kind,
      scale: 1,
      alive: true,
      role: "prop",
      input: {},
      lastInput: this.time,
      lastShot: -10,
      locked: false,
    });
  }

  fillBots() {
    const humans = [...this.players.values()].filter((p) => !p.bot).length;
    const target = Math.max(ROOM_SIZE, humans);
    while (this.players.size < target) {
      let n = 0;
      while (this.players.has("bot" + n)) n++;
      const p = {
        id: "bot" + n,
        name: "Player " + (n + 1),
        bot: true,
        weapon: "pistol",
        unlocks: ["pistol"],
        coins: 0,
        wins: 0,
        joined: 999 + n,
      };
      this.players.set(p.id, p);
      this.prepare(p);
    }
    for (const p of this.players.values())
      if (
        this.players.size > target &&
        p.bot &&
        (p.role !== "hunter" ||
          this.phase === "waiting" ||
          this.phase === "results")
      )
        this.players.delete(p.id);
  }
  join(id, name, mode, weapon, token) {
    if ([...this.players.values()].filter((p) => !p.bot).length >= 12)
      throw Error("This room is full.");
    const replacement =
      [...this.players.values()].find(
        (p) => p.bot && p.role !== "hunter" && p.alive,
      ) ||
      [...this.players.values()].find((p) => p.bot && p.role !== "hunter") ||
      [...this.players.values()].find((p) => p.bot);
    const profile = loadProfile(token),
      p = {
        id,
        name: String(name || "Player")
          .replace(/[<>\x00-\x1f]/g, "")
          .slice(0, 20),
        bot: false,
        joined: this.order++,
        ...profile,
        weapon: profile.unlocks.includes(weapon) ? weapon : "pistol",
      };
    if (replacement) this.players.delete(replacement.id);
    this.players.set(id, p);
    this.prepare(p);
    if (this.phase === "hunt" || this.phase === "hide") {
      if (replacement?.alive) {
        for (const k of ["x", "z", "kind", "yaw", "viewYaw", "scale", "locked"])
          p[k] = replacement[k];
        if (replacement.role === "hunter") {
          p.role = "hunter";
          this.hunter = p.id;
        }
      } else {
        p.alive = false;
        p.role = "spectator";
      }
    }
    this.fillBots();
    return p;
  }
  leave(id) {
    const p = this.players.get(id);
    if (!p) return;
    if ((this.phase === "hunt" || this.phase === "hide") && p.alive) {
      p.bot = true;
      p.name = "Player";
      p.input = {};
      this.fillBots();
      return;
    }
    this.players.delete(id);
    this.fillBots();
    this.check();
  }
  input(p, m) {
    if (!p) return;
    p.lastInput = this.time;
    p.input = {
      x: Math.max(-1, Math.min(1, Number(m.x) || 0)),
      z: Math.max(-1, Math.min(1, Number(m.z) || 0)),
      rotate: Math.max(-1, Math.min(1, Number(m.rotate) || 0)),
      scale: Math.max(-1, Math.min(1, Number(m.scale) || 0)),
      sprint: !!m.sprint,
    };
    if (Number.isFinite(m.yaw)) {
      p.viewYaw = m.yaw;
      if (p.role === "hunter") p.yaw = m.yaw;
    }
    if (Number.isFinite(m.pitch))
      p.pitch = Math.max(-1.45, Math.min(1.45, m.pitch));
  }
  action(p, m) {
    if (!p) return;
    if (m.action === "buy") {
      const gun =
        typeof m.weapon === "string" && Object.hasOwn(GUNS, m.weapon)
          ? GUNS[m.weapon]
          : null;
      if (!gun) throw Error("Unknown weapon.");
      if (!p.unlocks.includes(m.weapon)) {
        if (p.coins < gun.cost) throw Error("Not enough credits.");
        p.coins -= gun.cost;
        p.unlocks.push(m.weapon);
      }
      if (p.role !== "hunter" || this.phase !== "hunt") p.weapon = m.weapon;
      this.emit("profile", { id: p.id, token: saveProfile(p) });
      return;
    }
    if (m.action === "start" && this.phase === "waiting") this.start();
    if (m.action === "lock" && p.role === "prop" && p.alive)
      p.locked = !p.locked;
    if (
      m.action === "morph" &&
      p.role === "prop" &&
      p.alive &&
      (this.phase === "hide" || this.phase === "hunt")
    ) {
      const kinds = this.mode === "animals" ? ANIMALS : PROPS;
      for (let n = 1; n < kinds.length; n++) {
        const kind = kinds[(kinds.indexOf(p.kind) + n) % kinds.length];
        if (this.clearSpot(p.x, p.z, kind)) {
          p.kind = kind;
          p.scale = 1;
          return;
        }
      }
      throw Error("Move into a little more space to change disguise.");
    }
    if (m.action === "shoot") {
      if (p.role === "hunter") {
        if (Number.isFinite(m.yaw)) p.yaw = m.yaw;
        if (Number.isFinite(m.pitch))
          p.pitch = Math.max(-1.45, Math.min(1.45, m.pitch));
      }
      this.shoot(p);
    }
  }
  start() {
    if (![...this.players.values()].some((p) => !p.bot)) return;
    this.fillBots();
    const candidates = [...this.players.values()];
    const hunter =
      candidates[
        Math.min(
          candidates.length - 1,
          Math.floor(this.random() * candidates.length),
        )
      ];
    for (const p of candidates) {
      this.prepare(p);
      p.brain = {
        nextGuessAt: this.time + 23 + this.random() * 8,
        seen: new Map(),
      };
    }
    this.hunter = hunter.id;
    Object.assign(hunter, {
      role: "hunter",
      kind: "human",
      x: HUNTER_ROOM.x,
      z: HUNTER_ROOM.z,
      yaw: 0,
      viewYaw: 0,
      pitch: 0,
      scale: 1,
    });
    this.guesses = Math.max(3, candidates.length - 1);
    this.phase = "hide";
    this.endsAt = this.time + 20;
    this.emit("notice", {
      text: "Hide now. The hunter leaves the ready room in 20 seconds.",
    });
  }
  shoot(p) {
    if (
      this.phase !== "hunt" ||
      p.role !== "hunter" ||
      !p.alive ||
      this.guesses <= 0
    )
      return;
    const gun = GUNS[p.weapon] || GUNS.pistol;
    if (this.time - p.lastShot < gun.delay) return;
    p.lastShot = this.time;
    this.guesses--;
    const origin = { x: p.x, y: 1.55, z: p.z },
      dir = {
        x: -Math.sin(p.yaw) * Math.cos(p.pitch),
        y: Math.sin(p.pitch),
        z: -Math.cos(p.yaw) * Math.cos(p.pitch),
      };
    if (gun.type === "launcher") {
      this.projectiles.push({
        id: randomBytes(5).toString("hex"),
        owner: p.id,
        weapon: p.weapon,
        ...origin,
        dir,
        remaining: gun.range,
        speed: 18,
      });
      this.emit("launch", { owner: p.id, weapon: p.weapon });
      return;
    }
    const { nearest, target } = this.trace(origin, dir, gun.range);
    this.rewardHit(p, target);
    this.emit("shot", {
      owner: p.id,
      weapon: p.weapon,
      from: origin,
      to: {
        x: origin.x + dir.x * nearest,
        y: origin.y + dir.y * nearest,
        z: origin.z + dir.z * nearest,
      },
      hit: !!target,
    });
    this.check();
  }
  trace(origin, dir, range) {
    let nearest = range,
      target = null;
    for (const w of this.map.walls) {
      const t = rayBox(origin, dir, { ...w, y: w.h / 2 }, nearest);
      if (t < nearest) {
        nearest = t;
        target = null;
      }
    }
    for (const o of this.decoys) {
      const t = rayBox(origin, dir, targetBox(o), nearest);
      if (t < nearest) {
        nearest = t;
        target = null;
      }
    }
    for (const q of this.players.values())
      if (q.role === "prop" && q.alive) {
        const t = rayBox(origin, dir, targetBox(q), nearest);
        if (t < nearest) {
          nearest = t;
          target = q;
        }
      }
    if (dir.y < 0) {
      const floor = -origin.y / dir.y;
      if (floor >= 0 && floor < nearest) {
        nearest = floor;
        target = null;
      }
    }
    return { nearest, target };
  }
  rewardHit(p, target) {
    if (!target) return;
    target.alive = false;
    this.guesses++;
    this.emit("found", { id: target.id, name: target.name });
    if (p) {
      p.coins += 15;
      if (!p.bot) this.emit("profile", { id: p.id, token: saveProfile(p) });
    }
  }
  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const r = this.projectiles[i],
        step = Math.min(r.speed * dt, r.remaining),
        hit = this.trace(r, r.dir, step);
      r.x += r.dir.x * hit.nearest;
      r.y += r.dir.y * hit.nearest;
      r.z += r.dir.z * hit.nearest;
      r.remaining -= step;
      if (hit.nearest < step || r.remaining <= 0) {
        this.rewardHit(this.players.get(r.owner), hit.target);
        this.emit("explosion", { x: r.x, y: r.y, z: r.z, hit: !!hit.target });
        this.projectiles.splice(i, 1);
      }
    }
    this.check();
  }
  hunterBot(p, dt) {
    const brain = (p.brain ||= {
      nextGuessAt: this.time + 10,
      seen: new Map(),
    });
    const candidates = [
      ...this.decoys,
      ...[...this.players.values()].filter((q) => q.alive && q.role === "prop"),
    ];
    if (this.time >= (brain.thinkAt || 0)) {
      brain.thinkAt = this.time + 0.5;
      for (const o of candidates) {
        const prev = brain.seen.get(o.id),
          distance = Math.hypot(o.x - p.x, o.z - p.z);
        if (distance > 28) continue;
        const d = dimensions(o.kind, o.scale),
          origin = { x: p.x, y: 1.55, z: p.z },
          dx = o.x - p.x,
          dz = o.z - p.z,
          dy = d.h * 0.5 - 1.55,
          len = Math.hypot(dx, dy, dz),
          dir = { x: dx / len, y: dy / len, z: dz / len };
        if (
          this.map.walls.some(
            (w) => rayBox(origin, dir, { ...w, y: w.h / 2 }, len) < len - 0.1,
          )
        )
          continue;
        const moved = prev
          ? Math.hypot(o.x - prev.x, o.z - prev.z) /
            Math.max(0.1, this.time - prev.time)
          : 0;
        const score =
          (prev?.score || 0) * 0.85 +
          (this.mode === "props" && moved > 0.12 ? 3 : 0) +
          (this.mode === "animals" && moved > 1.9 ? 2 : 0) +
          (o.scale < 0.84 || o.scale > 1.16 ? 1 : 0);
        brain.seen.set(o.id, { x: o.x, z: o.z, time: this.time, score });
      }
      if (
        !brain.inspect &&
        this.time >= brain.nextGuessAt &&
        this.guesses > 0
      ) {
        const visible = candidates.filter((o) => {
          const seen = brain.seen.get(o.id);
          return seen && this.time - seen.time < 0.6;
        });
        visible.sort(
          (a, b) => brain.seen.get(b.id).score - brain.seen.get(a.id).score,
        );
        const suspicious = visible.filter(
          (o) => brain.seen.get(o.id).score > 0.25,
        );
        const pool = suspicious.length ? suspicious : visible;
        if (pool.length) {
          brain.inspect = pool[Math.floor(this.random() * pool.length)].id;
          brain.fireAt = this.time + 0.9;
        }
        brain.nextGuessAt = this.time + 8 + this.random() * 7;
      }
      if (!brain.path?.length) {
        let target;
        for (let i = 0; i < 30; i++) {
          target = {
            x: (this.random() - 0.5) * 42,
            z: (this.random() - 0.5) * 42,
          };
          if (!blocked(this.map, target.x, target.z, 0.5)) break;
        }
        brain.path = route(this.map, p, target);
      }
    }
    if (brain.inspect) {
      const target = candidates.find((o) => o.id === brain.inspect);
      if (target) {
        const d = dimensions(target.kind, target.scale),
          dx = target.x - p.x,
          dz = target.z - p.z;
        p.yaw = Math.atan2(-dx, -dz);
        p.pitch = Math.atan2(d.h * 0.5 - 1.55, Math.hypot(dx, dz));
        p.input = {};
        if (this.time >= brain.fireAt) {
          this.shoot(p);
          brain.inspect = null;
        }
        return;
      }
      brain.inspect = null;
    }
    const waypoint = brain.path?.[0];
    if (waypoint) {
      const dx = waypoint.x - p.x,
        dz = waypoint.z - p.z;
      if (Math.hypot(dx, dz) < 0.3) brain.path.shift();
      p.yaw = p.viewYaw = Math.atan2(-dx, -dz);
      p.pitch = 0;
      p.input = { z: 0.5 };
    } else p.input = {};
  }

  check() {
    if (this.phase !== "hunt" && this.phase !== "hide") return;
    if (![...this.players.values()].some((p) => p.role === "prop" && p.alive))
      this.finish("hunter", "All hidden players found.");
    else if (this.guesses <= 0 && !this.projectiles.length)
      this.finish("props", "The hunter ran out of guesses.");
  }
  finish(winner, reason) {
    if (this.phase === "results") return;
    this.phase = "results";
    this.projectiles = [];
    this.endsAt = this.time + 10;
    this.winner = winner;
    this.emit("notice", { text: reason });
    for (const p of this.players.values())
      if (!p.bot) {
        const won =
          winner === "hunter" ? p.role === "hunter" : p.role === "prop";
        p.coins += won ? 60 : 25;
        if (won) p.wins++;
        this.emit("profile", { id: p.id, token: saveProfile(p) });
      }
  }
  tick(dt = 1 / 30) {
    this.time += dt;
    if (
      this.phase === "waiting" &&
      this.time >= this.endsAt &&
      this.players.size
    )
      this.start();
    if (this.phase === "hide" && this.time >= this.endsAt) {
      this.phase = "hunt";
      this.endsAt = this.time + 150;
      const hunter = this.players.get(this.hunter);
      if (hunter) {
        Object.assign(hunter, {
          x: this.map.hunterSpawn.x,
          z: this.map.hunterSpawn.z,
          yaw: 0,
          viewYaw: 0,
          pitch: 0,
          input: {},
          releasedAt: this.time,
        });
      }

      this.emit("notice", { text: "The hunt has begun." });
    }
    if (this.phase === "hunt" && this.time >= this.endsAt)
      this.finish("props", "Time expired.");
    if (this.phase === "results" && this.time >= this.endsAt) this.reset();
    for (const p of this.players.values()) {
      if (
        !p.alive ||
        this.phase === "waiting" ||
        this.phase === "results" ||
        (p.role === "hunter" && p.releasedAt === this.time)
      )
        continue;
      if (p.bot) {
        if (p.role === "hunter") {
          if (this.phase === "hunt") this.hunterBot(p, dt);
          else p.input = {};
        } else {
          if (this.mode === "animals") {
            if (this.random() < dt * 0.3) p.yaw = this.random() * Math.PI * 2;
            p.input = { x: 0, z: 1 };
            p.viewYaw = p.yaw;
          } else {
            p.input = {};
          }
        }
        p.lastInput = this.time;
      }
      if (this.time - p.lastInput > 1) p.input = {};
      if (p.locked) continue;
      const i = p.input || {},
        speed =
          p.role === "hunter"
            ? 5
            : this.mode === "animals" && !i.sprint
              ? 1.28
              : 3.2;
      let x = i.x || 0,
        z = i.z || 0;
      const len = Math.hypot(x, z);
      if (len > 1) {
        x /= len;
        z /= len;
      }
      const dx =
          (Math.cos(p.viewYaw ?? p.yaw) * x -
            Math.sin(p.viewYaw ?? p.yaw) * z) *
          speed *
          dt,
        dz =
          (-Math.sin(p.viewYaw ?? p.yaw) * x -
            Math.cos(p.viewYaw ?? p.yaw) * z) *
          speed *
          dt;
      const radius = p.role === "hunter" ? 0.3 : Math.max(0.3, p.scale * 0.55);
      const waiting = p.role === "hunter" && this.phase === "hide";
      const roomClear = (x, z) =>
        Math.abs(x - HUNTER_ROOM.x) < HUNTER_ROOM.w / 2 - 0.55 &&
        Math.abs(z - HUNTER_ROOM.z) < HUNTER_ROOM.d / 2 - 0.55;
      if (
        waiting
          ? roomClear(p.x + dx, p.z)
          : p.role === "hunter"
            ? !blocked(this.map, p.x + dx, p.z, radius)
            : this.clearSpot(p.x + dx, p.z, p.kind, p.scale)
      )
        p.x += dx;
      if (
        waiting
          ? roomClear(p.x, p.z + dz)
          : p.role === "hunter"
            ? !blocked(this.map, p.x, p.z + dz, radius)
            : this.clearSpot(p.x, p.z + dz, p.kind, p.scale)
      )
        p.z += dz;
      if (p.role === "prop") {
        p.yaw += (i.rotate || 0) * dt * 1.8;
        const scale = Math.max(
          0.8,
          Math.min(1.2, p.scale + (i.scale || 0) * dt * 0.18),
        );
        if (this.clearSpot(p.x, p.z, p.kind, scale)) p.scale = scale;
      }
    }
    if (this.phase === "hunt") this.updateProjectiles(dt);
    if (this.mode === "animals")
      for (const o of this.decoys) {
        if (!o.pauseUntil && Math.random() < dt * 0.1)
          o.pauseUntil = this.time + 2 + Math.random() * 4;
        if (this.time < (o.pauseUntil || 0)) continue;
        o.pauseUntil = 0;
        if (Math.random() < 0.006) o.heading = Math.random() * 6.28;
        const x = o.x - Math.sin(o.heading) * dt * 1.28,
          z = o.z - Math.cos(o.heading) * dt * 1.28;
        const dim = dimensions(o.kind, o.scale);
        if (!blocked(this.map, x, z, Math.max(dim.w, dim.d) / 2 + 0.1)) {
          o.x = x;
          o.z = z;
          o.yaw = o.heading;
        } else o.heading += 1.8;
      }
  }
  snapshot(viewerId) {
    const restricted =
      this.phase === "hide" && this.players.get(viewerId)?.role === "hunter";
    return {
      code: this.code,
      mode: this.mode,
      time: this.time,
      phase: this.phase,
      endsAt: this.endsAt,
      round: this.round,
      map: this.map,
      objects: restricted ? [] : this.decoys,
      projectiles: restricted ? [] : this.projectiles,
      counts: {
        hidden: [...this.players.values()].filter(
          (p) => p.role === "prop" && p.alive,
        ).length,
        human: [...this.players.values()].filter((p) => !p.bot).length,
        bots: [...this.players.values()].filter((p) => p.bot).length,
        total: this.players.size,
      },
      hunter: this.hunter,
      guesses: this.guesses,
      winner: this.winner,
      players: [...this.players.values()]
        .filter((p) => !restricted || p.id === viewerId)
        .map(({ input, unlocks, coins, wins, brain, ...p }) => p),
    };
  }
}
