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
      unlocks: p.unlocks.filter((x) => GUNS[x]),
      wins: Number(p.wins) || 0,
    };
  } catch {
    return { coins: 0, unlocks: ["pistol"], wins: 0 };
  }
}
export class Hunt {
  constructor(code, mode = "props") {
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
    this.decoys = this.map.objects.map((o) => ({ ...o }));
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

  join(id, name, mode, weapon, token) {
    if (this.players.size >= 12) throw Error("This room is full.");
    const profile = loadProfile(token);
    const p = {
      id,
      name: String(name || "Player")
        .replace(/[<>\x00-\x1f]/g, "")
        .slice(0, 20),
      bot: false,
      joined: this.order++,
      ...profile,
      weapon: profile.unlocks.includes(weapon) ? weapon : "pistol",
    };
    this.players.set(id, p);
    this.prepare(p);
    if (this.phase === "hunt" || this.phase === "hide") {
      p.alive = false;
      p.role = "spectator";
    }
    return p;
  }
  leave(id) {
    const p = this.players.get(id);
    this.players.delete(id);
    if (
      p?.role === "hunter" &&
      (this.phase === "hunt" || this.phase === "hide")
    )
      this.finish("props", "Hunter left the room.");
    else this.check();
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
      const gun = GUNS[m.weapon];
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
    // One hunter, with practice bots only when alone. Humans always replace practice bots.
    for (const [id, p] of this.players) if (p.bot) this.players.delete(id);
    if (!this.players.size) return;
    const humans = [...this.players.values()].sort(
      (a, b) => a.joined - b.joined,
    );
    const hunter = humans[(this.round - 1) % humans.length];
    if (humans.length === 1)
      for (let i = 0; i < 3; i++) {
        const bot = {
          id: "bot" + i,
          name: "Hidden player",
          bot: true,
          weapon: "pistol",
          unlocks: ["pistol"],
          coins: 0,
          wins: 0,
        };
        this.players.set(bot.id, bot);
      }
    for (const p of this.players.values()) this.prepare(p);
    this.hunter = hunter.id;
    Object.assign(hunter, {
      role: "hunter",
      kind: "human",
      x: 0,
      z: 0,
      yaw: 0,
      pitch: 0,
      scale: 1,
    });
    this.guesses = Math.max(
      3,
      [...this.players.values()].filter((p) => p.role === "prop").length,
    );
    this.phase = "hide";
    this.endsAt = this.time + 20;
    this.emit("notice", {
      text: "Hide now. The hunter is released in 20 seconds.",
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
    let nearest = gun.range,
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
    if (target) {
      target.alive = false;
      this.guesses++;
      this.emit("found", { id: target.id, name: target.name });
      p.coins += 15;
      this.emit("profile", { id: p.id, token: saveProfile(p) });
    }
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
  check() {
    if (this.phase !== "hunt" && this.phase !== "hide") return;
    if (![...this.players.values()].some((p) => p.role === "prop" && p.alive))
      this.finish("hunter", "All hidden players found.");
    else if (this.guesses <= 0)
      this.finish("props", "The hunter ran out of guesses.");
  }
  finish(winner, reason) {
    if (this.phase === "results") return;
    this.phase = "results";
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
        (p.role === "hunter" && this.phase === "hide")
      )
        continue;
      if (p.bot) {
        if (this.mode === "animals" && Math.random() < 0.008)
          p.yaw = Math.random() * 6.28;
        p.input = { x: 0, z: this.mode === "animals" ? 1 : 0 };
        p.viewYaw = p.yaw;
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
      if (
        p.role === "hunter"
          ? !blocked(this.map, p.x + dx, p.z, radius)
          : this.clearSpot(p.x + dx, p.z, p.kind, p.scale)
      )
        p.x += dx;
      if (
        p.role === "hunter"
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
  snapshot() {
    return {
      code: this.code,
      mode: this.mode,
      time: this.time,
      phase: this.phase,
      endsAt: this.endsAt,
      round: this.round,
      map: this.map,
      objects: this.decoys,
      hunter: this.hunter,
      guesses: this.guesses,
      winner: this.winner,
      players: [...this.players.values()].map(
        ({ input, unlocks, coins, wins, ...p }) => p,
      ),
    };
  }
}
