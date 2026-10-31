import { randomBytes, randomUUID } from "node:crypto";
import { GAMES, gameById } from "./public/catalog.js";
import { makeWorld, collides } from "./public/worlds.js";
export class Experience {
  constructor(game, code) {
    if (!gameById(game)) throw Error("Unknown game");
    this.game = game;
    this.code = code;
    this.time = 0;
    this.players = new Map();
    this.world = makeWorld(game);
    this.ghosts = [];
    this.traps = [];
    this.events = [];
    this.reset();
  }
  reset() {
    this.world = makeWorld(this.game);
    this.score = 0;
    this.activePads = [];
    this.gravity = 18;
    this.water = 0;
    this.heat = false;
    this.scanUntil = 0;
    this.phase = this.game === "raiders" ? "build" : "playing";
    this.endsAt = this.time + (this.game === "raiders" ? 35 : 300);
    this.loopStart = this.time;
    this.ghosts = [];
    this.traps = [];
    this.vaultOpen = false;
    this.delivery = [];
    this.result = "";
    for (const p of this.players.values()) this.spawn(p);
  }
  spawn(p) {
    const i = p.slot;
    p.x =
      this.game === "neighbors"
        ? ((i % 3) - 1) * 19
        : this.game === "raiders"
          ? -45 + i * 18
          : this.world.spawn.x + ((i % 3) - 1) * 1.5;
    p.z = this.game === "neighbors" ? (i < 3 ? -10 : 9) : this.world.spawn.z;
    p.y = 0;
    p.vy = 0;
    p.health = 100;
    p.carry = null;
    p.body = "person";
    p.vehicle = null;
    p.input = {};
    p.lastInput = this.time;
    p.frames = [];
    p.jobs = 0;
    p.ready = false;
    p.home = i;
    p.targets = [(i + 1) % 6, (i + 3) % 6, (i + 5) % 6].map(
      (v, n) => (n === 1 ? "plant" : "lamp") + v,
    );
    p.abilityAt = 0;
  }
  add(id, name, bot = false) {
    if (this.players.size >= 6) return null;
    let slot = 0;
    while ([...this.players.values()].some((p) => p.slot === slot)) slot++;
    const p = {
      id,
      name:
        String(name || "Player")
          .replace(/[^a-zA-Z0-9 _-]/g, "")
          .slice(0, 18) || "Player",
      slot,
      bot,
    };
    this.players.set(id, p);
    this.spawn(p);
    return p;
  }
  remove(id) {
    const p = this.players.get(id);
    if (!p) return;
    this.release(p);
    this.players.delete(id);
  }
  release(p) {
    if (p.carry) {
      const o = this.world.objects.find((o) => o.id === p.carry);
      if (o) {
        o.held = null;
        o.x = p.x;
        o.z = p.z;
        o.y = 0.5;
      }
      p.carry = null;
    }
    for (const o of this.world.objects)
      if (o.occupant === p.id) o.occupant = null;
    if (p.vehicle) {
      const truck = this.world.objects.find((o) => o.id === p.vehicle);
      if (truck) {
        truck.seats = truck.seats.filter((id) => id !== p.id);
        if (truck.driver === p.id) truck.driver = truck.seats[0] || null;
      }
      p.vehicle = null;
    }
  }
  emit(text) {
    this.events.push({ text, at: this.time });
    if (this.events.length > 20) this.events.shift();
  }
  input(p, m) {
    p.input = {
      forward: Math.max(-1, Math.min(1, Number(m.forward) || 0)),
      strafe: Math.max(-1, Math.min(1, Number(m.strafe) || 0)),
      jump: !!m.jump,
      sprint: !!m.sprint,
    };
    if (Number.isFinite(m.yaw)) p.yaw = m.yaw % (Math.PI * 2);
    p.lastInput = this.time;
  }
  interact(p) {
    if (this.phase === "finished") return false;
    const truck = this.world.objects.find((o) => o.kind === "truck");
    if (p.vehicle) {
      const x = p.x + 3,
        z = p.z;
      if (collides(this.world, x, z)) return false;
      this.release(p);
      p.x = x;
      p.z = z;
      return true;
    }
    if (p.carry) {
      const o = this.world.objects.find((o) => o.id === p.carry);
      if (truck && Math.hypot(p.x - truck.x, p.z - truck.z) < 4) {
        o.loaded = true;
        o.held = null;
        p.carry = null;
        this.emit(p.name + " loaded " + o.label);
        return true;
      }
      this.drop(p);
      return true;
    }
    const objects = this.world.objects
      .filter(
        (o) =>
          !o.delivered &&
          !o.held &&
          !o.loaded &&
          !o.locked &&
          Math.hypot(p.x - o.x, p.z - o.z) < 2.5,
      )
      .sort(
        (a, b) =>
          Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(p.x - b.x, p.z - b.z),
      );
    const o = objects[0];
    if (!o) return false;
    if (o.kind === "truck") {
      if (o.seats.length >= 4) return false;
      o.seats.push(p.id);
      o.driver ??= p.id;
      p.vehicle = o.id;
      return true;
    }
    if (o.kind === "body") {
      if (o.occupant) return false;
      for (const body of this.world.objects)
        if (body.occupant === p.id) body.occupant = null;
      o.occupant = p.id;
      p.body = o.body;
      p.x = o.x;
      p.z = o.z;
      this.emit(p.name + " borrowed a " + o.body);
      return true;
    }
    if (o.kind === "raidkey") {
      if (this.phase !== "playing") return false;
      o.delivered = true;
      this.score++;
      this.emit("Key recovered · " + this.score + "/6");
      return true;
    }
    if (p.body === "camera") {
      this.emit("Cameras can scan with F. Press G to leave this body.");
      return false;
    }
    o.held = p.id;
    p.carry = o.id;
    return true;
  }
  drop(p, throwing = false) {
    const o = this.world.objects.find((o) => o.id === p.carry);
    if (!o) return false;
    o.held = null;
    o.x = p.x - Math.sin(p.yaw || 0) * 1.2;
    o.z = p.z - Math.cos(p.yaw || 0) * 1.2;
    o.y = p.y + 1;
    if (throwing) {
      o.vx = -Math.sin(p.yaw || 0) * 10;
      o.vz = -Math.cos(p.yaw || 0) * 10;
      o.vy = 5;
    }
    p.carry = null;
    return true;
  }
  placeTrap(t) {
    this.traps.push(t);
    if (t.kind === "crate")
      this.world.obstacles.push({
        x: t.x,
        z: t.z,
        w: 1.5,
        d: 1.5,
        h: 1.2,
        style: "crate",
      });
  }
  action(p, m) {
    if (m.action === "interact") return this.interact(p);
    if (m.action === "throw") return this.drop(p, true);
    if (m.action === "leave") {
      this.release(p);
      p.body = "person";
      return true;
    }
    if (m.action === "rewind" && this.game === "shift") return this.rewind();
    if (m.action === "ready" && this.phase === "build") {
      p.ready = true;
      if (
        [...this.players.values()].filter((p) => !p.bot).every((p) => p.ready)
      )
        this.startRaid();
      return true;
    }
    if (
      m.action === "build" &&
      this.game === "raiders" &&
      this.phase === "build"
    ) {
      const zone = this.world.zones[p.slot];
      if (
        !["crate", "spring", "spinner"].includes(m.kind) ||
        !Number.isFinite(m.x) ||
        !Number.isFinite(m.z) ||
        Math.abs(m.x - zone.x) > 7 ||
        Math.abs(m.z) > 7 ||
        this.traps.filter((t) => t.owner === p.id).length >= 12
      )
        return false;
      this.placeTrap({
        id: randomUUID(),
        owner: p.id,
        kind: m.kind,
        x: Math.round(m.x / 2) * 2,
        z: Math.round(m.z / 2) * 2,
      });
      return true;
    }
    if (m.action === "ability" && this.time >= p.abilityAt) {
      p.abilityAt = this.time + 4;
      if (this.game === "neighbors") {
        const near = this.world.zones.find(
          (z) => Math.hypot(p.x - z.x, p.z - z.z) < 9,
        );
        if (near) {
          this.emit(p.name + " rang " + near.label);
          for (const q of this.players.values())
            if (q.id !== p.id && Math.hypot(q.x - near.x, q.z - near.z) < 9) {
              q.vy = 6;
              q.health = Math.max(1, q.health - 5);
            }
          return true;
        }
      }
      if (this.game === "bodies") {
        if (p.body === "pigeon") p.vy = 10;
        if (p.body === "cart") {
          p.dashUntil = this.time + 1.2;
        }
        if (p.body === "camera") {
          this.scanUntil = this.time + 8;
          this.emit("Camera scan: all parcels highlighted for 8 seconds.");
        }
        if (p.body === "vending") {
          for (const q of this.players.values())
            if (Math.hypot(q.x - p.x, q.z - p.z) < 8)
              q.health = Math.min(100, q.health + 25);
          this.emit("Vending machine supplied snacks.");
        }
        return true;
      }
    }
    return false;
  }
  rewind() {
    if (this.phase !== "playing" || this.time - this.loopStart < 2)
      return false;
    for (const p of this.players.values())
      if (p.frames.length) {
        this.ghosts.push({
          id: randomUUID(),
          name: p.name,
          frames: p.frames.map((f) => ({ ...f })),
          x: p.x,
          z: p.z,
          y: p.y,
        });
        p.frames = [];
        if (p.carry) this.drop(p);
        p.x = this.world.spawn.x + (p.slot - 1) * 1.3;
        p.z = this.world.spawn.z;
        p.y = 0;
      }
    this.ghosts = this.ghosts.slice(-18);
    this.loopStart = this.time;
    this.emit("Shift rewound. Previous attempts are now solid.");
    return true;
  }
  startRaid() {
    for (let i = 0; i < 6; i++)
      if (!this.traps.some((t) => Math.abs(t.x - (-45 + i * 18)) < 8))
        for (const [k, x, z] of [
          ["spring", -4, -2],
          ["spinner", 2, 2],
          ["crate", 4, 5],
        ])
          this.placeTrap({
            id: randomUUID(),
            owner: "house" + i,
            kind: k,
            x: -45 + i * 18 + x,
            z,
          });
    this.phase = "playing";
    this.endsAt = this.time + 240;
    for (const p of this.players.values()) {
      p.x = -52 + p.slot * 0.8;
      p.z = 3;
      p.y = 0;
    }
    this.emit("Mansion assembled. Recover six keys and reach the exit.");
  }
  finish(text) {
    this.phase = "finished";
    this.result = text;
    this.emit(text);
  }
  bot(p, dt) {
    if (this.game === "shift") {
      const pad = this.world.pads[0];
      p.x = pad.x;
      p.z = pad.z;
      return;
    }
    if (this.game === "raiders" && this.phase === "build") {
      if (!this.traps.some((t) => t.owner === p.id))
        for (const [k, x, z] of [
          ["spring", -2, 0],
          ["spinner", 2, 3],
          ["crate", 0, -3],
        ])
          this.placeTrap({
            id: randomUUID(),
            owner: p.id,
            kind: k,
            x: -45 + p.slot * 18 + x,
            z,
          });
      return;
    }
    let target;
    if (p.carry) {
      target =
        this.game === "cargo"
          ? this.world.objects.find((o) => o.kind === "truck")
          : this.game === "neighbors"
            ? this.world.zones[p.home]
            : this.world.zones.find((z) =>
                ["delivery", "depot"].includes(z.kind),
              );
    } else {
      target = this.world.objects.find(
        (o) =>
          !o.held &&
          !o.delivered &&
          !o.loaded &&
          !o.locked &&
          [
            "loot",
            "parcel",
            "case",
            "furniture",
            "raidkey",
            ...(this.game === "cargo" ? ["moon", "storm", "furnace"] : []),
          ].includes(o.kind) &&
          (this.game !== "neighbors" || o.id === p.targets[p.jobs]),
      );
    }
    if (!target) return;
    const d = Math.hypot(p.x - target.x, p.z - target.z);
    p.yaw = Math.atan2(p.x - target.x, p.z - target.z);
    if (d > 1.5) {
      const dx = ((target.x - p.x) / d) * 2.7 * dt,
        dz = ((target.z - p.z) / d) * 2.7 * dt;
      if (!collides(this.world, p.x + dx, p.z, 0.4, p.y)) p.x += dx;
      else if (!collides(this.world, p.x, p.z + 2 * dt, 0.4, p.y))
        p.z += 2 * dt;
      if (!collides(this.world, p.x, p.z + dz, 0.4, p.y)) p.z += dz;
    } else if (p.carry) {
      if (this.game === "cargo") this.interact(p);
      else this.drop(p);
    } else this.interact(p);
  }
  tick(dt = 1 / 30) {
    this.time += dt;
    if (this.phase === "finished") return;
    if (this.phase === "build" && this.time >= this.endsAt) this.startRaid();
    if (this.phase === "playing" && this.time >= this.endsAt) {
      this.finish("Time up · Try another run.");
      return;
    }
    const truck = this.world.objects.find((o) => o.kind === "truck"),
      loaded = this.world.objects.filter((o) => o.loaded && !o.delivered);
    this.gravity = loaded.some((o) => o.kind === "moon") ? 5 : 18;
    this.water = loaded.some((o) => o.kind === "storm") ? 1 : 0;
    this.heat = loaded.some((o) => o.kind === "furnace");
    for (const p of this.players.values()) {
      if (
        this.heat &&
        Math.hypot(p.x - (truck?.x || 0), p.z - (truck?.z || 0)) < 5
      )
        p.health -= 2 * dt;
      if (p.health <= 0) {
        this.release(p);
        p.health = 100;
        p.x = this.world.spawn.x;
        p.z = this.world.spawn.z;
        p.y = 0;
        this.emit(p.name + " returned to the entrance.");
      }
      if (p.bot) {
        this.bot(p, dt);
      } else {
        if (this.time - p.lastInput > 0.5) p.input = {};
        const i = p.input;
        if (p.vehicle && truck) {
          if (truck.driver === p.id) {
            truck.speed += (i.forward || 0) * 12 * dt;
            truck.speed *= Math.pow(0.94, dt * 30);
            truck.speed = Math.max(-5, Math.min(12, truck.speed));
            truck.yaw -=
              (i.strafe || 0) *
              dt *
              1.6 *
              (Math.abs(truck.speed) > 0.4 ? 1 : 0);
            const x = truck.x - Math.sin(truck.yaw) * truck.speed * dt,
              z = truck.z - Math.cos(truck.yaw) * truck.speed * dt;
            if (!collides(this.world, x, z, 1.4)) {
              truck.x = x;
              truck.z = z;
            } else {
              truck.speed *= -0.35;
              for (const id of truck.seats) {
                const q = this.players.get(id);
                if (q) q.vy = 3;
              }
            }
          }
          p.x = truck.x;
          p.z = truck.z;
          p.y = 1.3;
          continue;
        }
        const bodySpeed =
          { person: 4.5, pigeon: 5.5, cart: 7, camera: 0, vending: 2.5 }[
            p.body
          ] ?? 4.5;
        let speed =
          bodySpeed *
          (i.sprint ? 1.35 : 1) *
          (this.water ? 0.72 : 1) *
          (p.dashUntil > this.time ? 2 : 1);
        const f = i.forward || 0,
          s = i.strafe || 0,
          l = Math.max(1, Math.hypot(f, s)),
          yaw = p.yaw || 0;
        const dx = ((-Math.sin(yaw) * f + Math.cos(yaw) * s) / l) * speed * dt,
          dz = ((-Math.cos(yaw) * f - Math.sin(yaw) * s) / l) * speed * dt;
        if (!collides(this.world, p.x + dx, p.z, 0.4, p.y)) p.x += dx;
        if (!collides(this.world, p.x, p.z + dz, 0.4, p.y)) p.z += dz;
        if (i.jump && p.vy === 0 && p.body !== "cart" && p.body !== "camera")
          p.vy = p.body === "pigeon" ? 10 : 7;
      }
      const previousY = p.y;
      p.vy -= this.gravity * dt;
      p.y = Math.max(0, p.y + p.vy * dt);
      for (const o of this.world.obstacles)
        if (
          Math.abs(p.x - o.x) < o.w / 2 + 0.3 &&
          Math.abs(p.z - o.z) < o.d / 2 + 0.3 &&
          previousY >= o.h - 0.02 &&
          p.y <= o.h
        ) {
          p.y = o.h;
          p.vy = 0;
        }
      if (p.y === 0) p.vy = 0;
      if (this.game === "pocket") {
        const vx = Math.sin(this.time * 0.35) * 14,
          vz = Math.cos(this.time * 0.5) * 6,
          d = Math.hypot(p.x - vx, p.z - vz);
        if (d < 4) {
          p.x += (vx - p.x) * dt * 0.7;
          p.z += (vz - p.z) * dt * 0.7;
          p.health -= 18 * dt;
        }
      }
      if (
        this.game === "shift" &&
        Math.floor(this.time * 10) !== Math.floor((this.time - dt) * 10)
      ) {
        p.frames.push({
          t: this.time - this.loopStart,
          x: p.x,
          y: p.y,
          z: p.z,
          yaw: p.yaw || 0,
          body: p.body,
        });
      }
      for (const t of this.traps)
        if (
          this.phase === "playing" &&
          Math.hypot(p.x - t.x, p.z - t.z) < (t.kind === "spinner" ? 2 : 1)
        ) {
          if (t.kind === "spring" && p.y < 0.5) p.vy = 11;
          if (t.kind === "spinner") {
            p.x += Math.cos(this.time * 3) * dt * 8;
            p.z += Math.sin(this.time * 3) * dt * 8;
            p.health -= 8 * dt;
          }
        }
    }
    if (this.game === "shift") {
      const age = this.time - this.loopStart;
      for (const g of this.ghosts) {
        const frame =
          g.frames[Math.min(g.frames.length - 1, Math.floor(age * 10))];
        if (frame) Object.assign(g, frame);
        for (const p of this.players.values())
          if (Math.hypot(p.x - g.x, p.z - g.z) < 0.7) {
            p.x += 0.05;
            p.z += 0.05;
          }
      }
      this.activePads = this.world.pads.map((pad) =>
        [...this.players.values(), ...this.ghosts].some(
          (p) => Math.hypot(p.x - pad.x, p.z - pad.z) < 1.6,
        ),
      );
      if (this.activePads.every(Boolean) && !this.vaultOpen) {
        this.vaultOpen = true;
        this.world.objects[0].locked = false;
        this.emit("Vault unlocked. Grab the case.");
      }
      if (age >= 45) this.rewind();
    }
    for (const o of this.world.objects) {
      if (o.delivered) continue;
      const holder = this.players.get(o.held);
      if (holder) {
        o.x = holder.x - Math.sin(holder.yaw || 0);
        o.z = holder.z - Math.cos(holder.yaw || 0);
        o.y = holder.y + 1.3;
      } else if (o.loaded && truck) {
        o.x = truck.x;
        o.z = truck.z;
        o.y = 2;
      } else if (o.kind === "body" && o.occupant) {
        const p = this.players.get(o.occupant);
        if (p) {
          o.x = p.x;
          o.y = p.y;
          o.z = p.z;
        }
      } else if (o.kind !== "truck" && o.kind !== "body") {
        o.vy -= this.gravity * dt;
        const x = o.x + o.vx * dt,
          z = o.z + o.vz * dt;
        if (!collides(this.world, x, z, 0.2, Math.max(0, o.y))) {
          o.x = x;
          o.z = z;
        } else {
          o.vx *= -0.4;
          o.vz *= -0.4;
        }
        o.y = Math.max(0.35, o.y + o.vy * dt);
        if (o.y === 0.35) {
          o.vy = 0;
          o.vx *= 0.88;
          o.vz *= 0.88;
        }
      }
      if (this.game === "neighbors") {
        for (const p of this.players.values())
          if (
            o.id === p.targets[p.jobs] &&
            !o.held &&
            Math.hypot(
              o.x - this.world.zones[p.home].x,
              o.z - this.world.zones[p.home].z,
            ) < 3
          ) {
            o.delivered = false;
            o.x = this.world.zones[p.home].x + 4;
            o.z = this.world.zones[p.home].z + 4;
            p.jobs++;
            this.emit(p.name + " completed a private job.");
            if (p.jobs >= 3) this.finish(p.name + " completed all three jobs.");
          }
      } else if (this.game === "cargo") {
        const zone = this.world.zones.find((z) => z.cargo === o.kind);
        if (
          zone &&
          Math.hypot(o.x - zone.x, o.z - zone.z) < zone.r &&
          !o.held
        ) {
          o.delivered = true;
          o.loaded = false;
          this.score++;
          this.emit(o.label + " delivered.");
        }
      } else if (["pocket", "bodies", "shift"].includes(this.game)) {
        const zone = this.world.zones[0];
        if (
          !["body", "truck"].includes(o.kind) &&
          !o.held &&
          Math.hypot(o.x - zone.x, o.z - zone.z) < zone.r
        ) {
          o.delivered = true;
          this.score++;
          this.emit(o.label + " secured.");
        }
      }
    }
    if (["pocket", "bodies", "cargo"].includes(this.game) && this.score >= 3)
      this.finish("Delivery complete · Everyone made it.");
    if (this.game === "shift" && this.score >= 1)
      this.finish("Vault secured · Shift complete.");
    if (
      this.game === "raiders" &&
      this.score >= 6 &&
      [...this.players.values()].some((p) => Math.hypot(p.x - 54, p.z) < 3)
    )
      this.finish("Mansion cleared · All six keys recovered.");
  }
  snapshot(id) {
    const self = this.players.get(id);
    return {
      game: this.game,
      code: this.code,
      time: this.time,
      phase: this.phase,
      remaining: Math.max(0, this.endsAt - this.time),
      score: this.score,
      result: this.result,
      loop: Math.max(0, 45 - (this.time - this.loopStart)),
      vaultOpen: this.vaultOpen,
      pads: this.activePads || [],
      gravity: this.gravity,
      water: this.water,
      heat: this.heat,
      scan: this.scanUntil > this.time,
      players: [...this.players.values()].map(
        ({ frames, targets, input, ...p }) => p,
      ),
      objects: this.world.objects,
      traps: this.traps,
      ghosts: this.ghosts.map(({ frames, ...g }) => g),
      events: this.events.slice(-5),
      job:
        self && this.game === "neighbors"
          ? {
              done: self.jobs,
              target: self.targets[self.jobs],
              home: self.home,
            }
          : null,
    };
  }
}
export class Hub {
  constructor() {
    this.rooms = new Map();
    this.clients = new Map();
    this.timer = setInterval(() => {
      for (const room of this.rooms.values()) {
        room.tick();
        for (const [ws, s] of this.clients)
          if (
            s.room === room &&
            ws.readyState === 1 &&
            ws.bufferedAmount < 300000
          )
            ws.send(
              JSON.stringify({ type: "hub-state", ...room.snapshot(s.id) }),
            );
      }
    }, 1000 / 30);
  }
  connect(ws) {
    const s = { id: randomUUID(), room: null, count: 0, at: Date.now() };
    this.clients.set(ws, s);
    ws.on("error", () => {});
    ws.on("message", (raw) => {
      try {
        if (Date.now() - s.at > 1000) {
          s.count = 0;
          s.at = Date.now();
        }
        if (++s.count > 70) return;
        const m = JSON.parse(raw);
        if (m.type === "hub-join" && !s.room) {
          if (!gameById(m.game)) throw Error("Choose a game.");
          let room;
          if (m.room) {
            room = this.rooms.get(String(m.room).toUpperCase());
            if (!room || room.game !== m.game)
              throw Error("That room is not available for this game.");
          } else if (!m.fresh)
            room = [...this.rooms.values()].find(
              (r) =>
                !r.private &&
                r.game === m.game &&
                r.phase !== "finished" &&
                [...r.players.values()].filter((p) => !p.bot).length < 6,
            );
          if (!room) {
            if (this.rooms.size >= 80) throw Error("All servers are busy.");
            room = new Experience(
              m.game,
              randomBytes(3).toString("hex").toUpperCase(),
            );
            room.private = !!m.private;
            this.rooms.set(room.code, room);
          }
          for (const p of [...room.players.values()])
            if (p.bot) room.remove(p.id);
          const p = room.add(s.id, m.name);
          if (!p) throw Error("This room is full.");
          s.room = room;
          if (room.players.size === 1) room.add("helper", "Helper", true);
          ws.send(
            JSON.stringify({
              type: "hub-joined",
              id: s.id,
              code: room.code,
              game: room.game,
            }),
          );
        }
        if (!s.room) return;
        const p = s.room.players.get(s.id);
        if (m.type === "hub-input") s.room.input(p, m);
        if (m.type === "hub-action") s.room.action(p, m);
        if (
          m.type === "hub-restart" &&
          p.slot ===
            Math.min(
              ...[...s.room.players.values()]
                .filter((p) => !p.bot)
                .map((p) => p.slot),
            )
        )
          s.room.reset();
      } catch (e) {
        if (ws.readyState === 1)
          ws.send(
            JSON.stringify({
              type: "hub-error",
              message: e.message || "Request failed.",
            }),
          );
      }
    });
    ws.on("close", () => {
      const room = s.room;
      if (room) {
        room.remove(s.id);
        if (![...room.players.values()].some((p) => !p.bot))
          this.rooms.delete(room.code);
        else if (room.players.size === 1) room.add("helper", "Helper", true);
      }
      this.clients.delete(ws);
    });
  }
  close() {
    clearInterval(this.timer);
    for (const ws of this.clients.keys()) ws.terminate();
  }
  listing() {
    return GAMES.map((g) => ({
      id: g.id,
      players: [...this.rooms.values()]
        .filter((r) => r.game === g.id)
        .reduce(
          (n, r) => n + [...r.players.values()].filter((p) => !p.bot).length,
          0,
        ),
      rooms: [...this.rooms.values()]
        .filter((r) => r.game === g.id && !r.private && r.phase !== "finished")
        .map((r) => ({
          code: r.code,
          players: [...r.players.values()].filter((p) => !p.bot).length,
          phase: r.phase,
        })),
    }));
  }
}
