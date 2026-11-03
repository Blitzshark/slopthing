import * as C from "cannon-es";
import { CHARACTERS, MAPS, ITEMS } from "./public/couch/shared.js";
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export class Couch {
  constructor(code, { solo = false, map = 0 } = {}) {
    this.code = code;
    this.solo = solo;
    this.mapIndex = clamp(map | 0, 0, 2);
    this.players = new Map();
    this.time = 0;
    this.events = [];
    this.private = false;
    this.round = 1;
    this.phase = "waiting";
    this.endsAt = 12;
    this.counter = 0;
    this.roomStep = 0;
    this.kills = 0;
    this.nextEnemy = 0;
    this.upgrades = [];
    this.build();
  }
  emit(type, data = {}) {
    this.events.push({ type, ...data });
    if (this.events.length > 60) this.events.shift();
  }
  build() {
    this.world = new C.World({ gravity: new C.Vec3(0, -16, 0) });
    this.world.broadphase = new C.SAPBroadphase(this.world);
    this.world.solver.iterations = 7;
    this.world.defaultContactMaterial.friction = 0.45;
    this.world.defaultContactMaterial.restitution = 0.22;
    this.props = new Map();
    this.ragdolls = [];
    this.enemies = [];
    this.puddles = [];
    this.traps = [-99, -99];
    this.boss = null;
    this.mom = { x: 0, z: -7.4, target: null };
    const box = (size, pos) => {
      const b = new C.Body({
        mass: 0,
        shape: new C.Box(new C.Vec3(...size.map((x) => x / 2))),
      });
      b.position.set(...pos);
      this.world.addBody(b);
      return b;
    };
    box([18, 1, 18], [0, -0.5, 0]);
    box([0.5, 5, 18], [-8.7, 2.5, 0]);
    box([0.5, 5, 18], [8.7, 2.5, 0]);
    box([18, 5, 0.5], [0, 2.5, -8.7]);
    box([18, 5, 0.5], [0, 2.5, 8.7]);
    // The centre table is stable, with destructible movable furniture around it.
    box([2.8, 0.3, 1.65], [0, 1.2, -0.8]);
    box([0.2, 1.2, 0.2], [-1.2, 0.6, -1.4]);
    box([0.2, 1.2, 0.2], [1.2, 0.6, -0.2]);
    if (this.mapIndex === 0) box([16, 1.3, 0.85], [0, 0.65, -7.8]);
    box([1.4, 2.8, 1.2], [7, 1.4, -7.3]);
    for (const x of [-6, 6])
      box(
        [1.6, this.mapIndex === 2 ? 0.7 : 1.2, 1],
        [x, this.mapIndex === 2 ? 0.35 : 0.6, 6],
      );
    for (const [type, x, z] of MAPS[this.mapIndex].props)
      this.spawn(type, x, z);
    for (const p of this.players.values()) this.resetPlayer(p);
  }
  spawn(type, x, z, { y, velocity, owner } = {}) {
    if (this.props.size >= 65) return null;
    const d = ITEMS[type],
      id = "o" + ++this.counter,
      b = new C.Body({
        mass: d.mass,
        shape: new C.Box(new C.Vec3(...d.size.map((v) => v / 2))),
        linearDamping: 0.25,
        angularDamping: 0.35,
      });
    b.position.set(x, y ?? d.size[1] / 2 + 0.08, z);
    if (velocity) b.velocity.set(...velocity);
    this.world.addBody(b);
    const o = {
      id,
      type,
      body: b,
      hp: d.hp,
      held: null,
      owner: owner || null,
      thrownAt: -10,
      damageAt: -10,
    };
    this.props.set(id, o);
    b.addEventListener("collide", (e) => this.collision(o, e));
    return o;
  }
  join(id, name = "Guest", character = "dad") {
    if (
      [...this.players.values()].filter((p) => !p.bot).length >=
      (this.solo ? 1 : 4)
    )
      throw Error("This room is full.");
    const old = [...this.players.values()].find((p) => p.bot);
    if (old) {
      this.drop(old);
      this.world.removeBody(old.body);
      this.players.delete(old.id);
    }
    const p = {
      id,
      name:
        String(name)
          .replace(/[<>\x00-\x1f]/g, "")
          .slice(0, 18) || "Guest",
      character: CHARACTERS.some((c) => c.id === character) ? character : "dad",
      bot: false,
      score: 0,
      input: {},
      lastInput: this.time,
      lastAction: -10,
    };
    this.players.set(id, p);
    this.resetPlayer(p);
    if (!this.solo)
      while (this.players.size < 4) {
        const i = this.players.size,
          b = {
            id: "bot" + i,
            name: ["Derek", "R–0B", "Pip", "Meatball"][i],
            character: CHARACTERS[i].id,
            bot: true,
            score: 0,
            input: {},
            lastAction: -10,
          };
        this.players.set(b.id, b);
        this.resetPlayer(b);
      }
    return p;
  }
  resetPlayer(p) {
    if (p.body) this.world.removeBody(p.body);
    const d = CHARACTERS.find((c) => c.id === p.character),
      b = new C.Body({
        mass: 12 + d.weight * 5,
        shape: new C.Sphere(0.42),
        fixedRotation: true,
        linearDamping: 0.5,
      });
    const i = [...this.players.keys()].indexOf(p.id),
      spots = [
        [-5, 5],
        [5, 5],
        [-5, -3],
        [5, -3],
      ];
    b.position.set(
      ...[spots[Math.max(0, i) % 4][0], 0.5, spots[Math.max(0, i) % 4][1]],
    );
    if (p.character !== "roomba")
      b.addShape(
        new C.Sphere(0.32),
        new C.Vec3(0, p.character === "kid" ? 0.6 : 0.85, 0),
      );
    b.updateMassProperties();
    this.world.addBody(b);
    Object.assign(p, {
      body: b,
      hp: 100,
      stamina: 100,
      held: null,
      ragdoll: 0,
      alive: true,
      respawnAt: 0,
      damage: 0,
      suspicion: 0,
      yaw: 0,
      crouch: false,
      grounded: false,
      bumper: 0,
      lastFurniture: null,
      boost: 0,
      attackAt: -10,
    });
  }
  leave(id) {
    const p = this.players.get(id);
    if (p) {
      p.bot = true;
      p.input = {};
    }
  }
  input(p, m) {
    if (!p) return;
    const n = (v) => (Number.isFinite(v) ? clamp(v, -1, 1) : 0);
    p.input = { x: n(m.x), z: n(m.z), run: !!m.run, crouch: !!m.crouch };
    p.yaw = Number.isFinite(m.yaw) ? m.yaw : p.yaw;
    p.lastInput = this.time;
  }
  action(p, m) {
    if (
      !p ||
      !p.alive ||
      this.time - p.lastAction < 0.13 ||
      !["active", "sudden"].includes(this.phase)
    )
      return;
    p.lastAction = this.time;
    if (p.ragdoll > this.time) return;
    const d = CHARACTERS.find((c) => c.id === p.character),
      pos = p.body.position,
      dir = new C.Vec3(-Math.sin(p.yaw), 0.16, -Math.cos(p.yaw));
    if (m.action === "grab") {
      if (p.held) {
        this.drop(p);
        return;
      }
      const o = [...this.props.values()]
        .filter(
          (o) =>
            !o.held &&
            dist(pos, o.body.position) < 2.35 &&
            o.body.position.y < 3,
        )
        .sort(
          (a, b) => dist(pos, a.body.position) - dist(pos, b.body.position),
        )[0];
      if (o) {
        o.held = p.id;
        p.held = o.id;
        o.body.collisionResponse = false;
        o.body.velocity.setZero();
        this.emit("grab", { id: p.id });
      }
    }
    if (m.action === "throw" && p.held) {
      const o = this.props.get(p.held);
      this.drop(p);
      if (o) {
        const charge = clamp(Number(m.charge) || 0, 0, 1),
          force =
            ((8 + d.power * 1.8) * (0.7 + charge * 0.65)) /
            Math.max(1, Math.sqrt(ITEMS[o.type].mass / 5));
        o.body.velocity.set(dir.x * force, 3 + charge * 3, dir.z * force);
        o.body.angularVelocity.set(3, 5, 2);
        o.owner = p.id;
        o.thrownAt = this.time;
        p.suspicion += 10;
        this.emit("throw", { id: p.id, x: pos.x, z: pos.z });
      }
    }
    if (m.action === "shove" && this.time - p.attackAt > 0.65) {
      p.attackAt = this.time;
      p.suspicion += 6;
      for (const q of this.players.values())
        if (q !== p && q.alive && dist(pos, q.body.position) < 1.8)
          this.hurt(q, 8, p.id, new C.Vec3(dir.x * 7, 3, dir.z * 7));
      for (const e of this.enemies)
        if (e.hp > 0 && dist(pos, e.body.position) < 2)
          this.hitEnemy(e, 14, p.id);
      for (const o of this.props.values())
        if (!o.held && dist(pos, o.body.position) < 2)
          o.body.applyImpulse(new C.Vec3(dir.x * 12, 4, dir.z * 12));
      if (this.boss && dist(pos, this.boss.body.position) < 2.5)
        this.hitBoss(8, p);
    }
    if (m.action === "jump" && p.grounded && p.stamina >= 12) {
      p.stamina -= 12;
      p.body.velocity.y = 7;
      if (
        p.character === "kid" &&
        p.onFurniture &&
        p.onFurniture !== p.lastFurniture
      ) {
        p.boost = this.time + 2;
        p.lastFurniture = p.onFurniture;
      }
    }
    if (m.action === "trap") {
      const i = Number(m.index) | 0;
      if (
        i >= 0 &&
        i < 2 &&
        dist(pos, { x: i ? 6 : -6, z: 6 }) < 3 &&
        this.time - this.traps[i] > 16
      ) {
        this.traps[i] = this.time;
        p.suspicion += 15;
        this.emit("trap", { index: i, map: this.mapIndex });
        if (i === 1)
          this.puddles.push({
            x: this.mapIndex === 2 ? 2 : 5,
            z: 3,
            r: 3,
            until: this.time + 12,
          });
        else
          for (const o of this.props.values())
            if (!o.held && o.body.position.z > 1)
              o.body.applyImpulse(
                new C.Vec3(0, ITEMS[o.type].mass * 5, -ITEMS[o.type].mass * 9),
              );
        for (const q of this.players.values())
          if (
            q.alive &&
            Math.abs(q.body.position.x - (i ? 6 : -6)) < 2.5 &&
            q.body.position.z > 3
          )
            this.hurt(q, 12, p.id, new C.Vec3(i ? -6 : 6, 6, -6));
      }
    }
    if (m.action === "upgrade" && this.phase === "upgrade") return;
  }
  drop(p) {
    const o = this.props.get(p.held);
    if (o) {
      o.held = null;
      o.body.collisionResponse = true;
      o.body.wakeUp();
    }
    p.held = null;
  }
  hurt(p, amount, owner, impulse) {
    if (!p.alive || this.time < (p.safeUntil || 0)) return;
    if (p.bumper >= 4) {
      p.bumper = 0;
      this.emit("shield", { id: p.id });
      return;
    }
    if (this.upgrades.includes("rubber")) amount *= 0.8;
    p.hp -= amount;
    p.safeUntil = this.time + 0.55;
    p.ragdoll = this.time + 0.9;
    if (p.held && !(p.character === "dad" && amount < 22)) this.drop(p);
    if (impulse) p.body.velocity.vadd(impulse, p.body.velocity);
    this.emit("hit", {
      x: p.body.position.x,
      y: 1,
      z: p.body.position.z,
      amount,
      id: p.id,
    });
    if (p.hp <= 0) {
      p.hp = 0;
      p.alive = false;
      this.drop(p);
      this.makeRagdoll(p);
      p.respawnAt = this.time + 3;
      const killer = this.players.get(owner);
      if (killer && killer !== p) killer.score++;
      this.emit("ko", { name: p.name, by: killer?.name || "The house" });
    }
  }
  makeRagdoll(p) {
    const parts = [],
      joints = [],
      origin = p.body.position,
      shape = [
        [
          [0.55, 0.65, 0.35],
          [0, 0.9, 0],
        ],
        [
          [0.42, 0.42, 0.4],
          [0, 1.45, 0],
        ],
        [
          [0.18, 0.65, 0.18],
          [-0.4, 0.85, 0],
        ],
        [
          [0.18, 0.65, 0.18],
          [0.4, 0.85, 0],
        ],
        [
          [0.23, 0.65, 0.23],
          [-0.2, 0.25, 0],
        ],
        [
          [0.23, 0.65, 0.23],
          [0.2, 0.25, 0],
        ],
      ];
    for (const [size, offset] of shape) {
      const b = new C.Body({
        mass: 3,
        shape: new C.Box(new C.Vec3(...size.map((x) => x / 2))),
        linearDamping: 0.3,
        angularDamping: 0.4,
      });
      b.position.set(
        origin.x + offset[0],
        origin.y + offset[1],
        origin.z + offset[2],
      );
      b.velocity.copy(p.body.velocity);
      this.world.addBody(b);
      parts.push(b);
    }
    for (let i = 1; i < parts.length; i++) {
      const delta = parts[i].position.vsub(parts[0].position),
        anchor = delta.scale(0.5);
      const c = new C.PointToPointConstraint(
        parts[0],
        anchor,
        parts[i],
        anchor.negate(),
      );
      c.collideConnected = false;
      this.world.addConstraint(c);
      joints.push(c);
    }
    this.ragdolls.push({
      id: "rag" + ++this.counter,
      character: p.character,
      parts,
      joints,
      until: this.time + 6,
    });
    p.body.position.set(origin.x, -2, origin.z);
    p.body.velocity.setZero();
  }
  collision(o, e) {
    if (o.held) return;
    const speed = Math.abs(e.contact.getImpactVelocityAlongNormal());
    if (speed < 3) return;
    const p = [...this.players.values()].find((p) => p.body === e.body);
    if (p && o.owner === p.id && this.time - o.thrownAt < 0.8) return;
    if (p && this.time - o.damageAt > 0.3) {
      o.damageAt = this.time;
      const damage = clamp(speed * ITEMS[o.type].mass * 0.65, 5, 48);
      this.hurt(
        p,
        damage,
        o.owner,
        new C.Vec3(o.body.velocity.x * 0.3, 2, o.body.velocity.z * 0.3),
      );
    }
    const enemy = this.enemies.find((q) => q.body === e.body);
    if (enemy && this.players.has(o.owner) && this.time - o.damageAt > 0.25) {
      o.damageAt = this.time;
      this.hitEnemy(
        enemy,
        clamp(speed * ITEMS[o.type].mass, 8, 90) *
          (this.upgrades.includes("static") ? 1.4 : 1),
        o.owner,
      );
    }
    if (
      this.boss?.body === e.body &&
      this.players.has(o.owner) &&
      this.time - o.damageAt > 0.25
    ) {
      o.damageAt = this.time;
      this.hitBoss(
        clamp(speed * ITEMS[o.type].mass, 8, 60),
        this.players.get(o.owner),
      );
    }
    if (speed > 5 && this.time - o.thrownAt > 0.12) o.hp -= speed * 1.7;
  }
  breakProp(o) {
    this.drop(this.players.get(o.held) || {});
    this.world.removeBody(o.body);
    this.props.delete(o.id);
    const b = o.body.position;
    this.emit("break", {
      type: o.type,
      x: b.x,
      y: b.y,
      z: b.z,
      color: ITEMS[o.type].color,
    });
    if (["oil", "paint", "ice"].includes(o.type))
      this.puddles.push({ x: b.x, z: b.z, r: 1.7, until: this.time + 16 });
    if (!["scrap", "toast", "ice", "oil", "plate"].includes(o.type))
      for (let i = 0; i < 3; i++) {
        const q = this.spawn("scrap", b.x + (i - 1) * 0.3, b.z, {
          y: b.y + 0.2,
        });
        if (q)
          q.body.velocity.set(
            (Math.random() - 0.5) * 4,
            3,
            (Math.random() - 0.5) * 4,
          );
      }
  }
  start() {
    this.phase = "active";
    this.endsAt = this.time + 120;
    this.suddenAt = 0;
    for (const p of this.players.values()) p.score = 0;
    this.build();
    if (this.solo) {
      this.kills = 0;
      this.nextEnemy = this.time + 1;
      if (this.roomStep === 2) this.spawnBoss();
    }
    this.emit("start", { map: this.mapIndex, round: this.round });
  }
  spawnEnemy() {
    const i = this.enemies.length,
      type = ["vacuum", "toaster", "washer"][i % 3],
      b = new C.Body({
        mass: type === "washer" ? 35 : 16,
        shape: new C.Sphere(type === "washer" ? 0.65 : 0.45),
        fixedRotation: true,
        linearDamping: 0.6,
      });
    b.position.set(i % 2 ? 6 : -6, 0.7, -5);
    this.world.addBody(b);
    this.enemies.push({
      id: "e" + i,
      type,
      body: b,
      hp: type === "washer" ? 90 : 50,
      at: this.time + 2,
      charge: 0,
    });
  }
  hitEnemy(e, n, owner) {
    if (e.hp <= 0) return;
    e.hp -= n;
    this.emit("hit", {
      x: e.body.position.x,
      y: 1,
      z: e.body.position.z,
      amount: n,
    });
    if (e.hp <= 0) {
      this.world.removeBody(e.body);
      this.kills++;
      const p = this.players.get(owner);
      if (p) {
        p.score++;
        p.hp = Math.min(100, p.hp + 8);
      }
      this.emit("break", {
        x: e.body.position.x,
        y: 1,
        z: e.body.position.z,
        color: "#d5ae6e",
      });
    }
  }
  spawnBoss() {
    const b = new C.Body({
      mass: 0,
      shape: new C.Box(new C.Vec3(0.9, 1.4, 0.7)),
    });
    b.position.set(0, 1.4, -5);
    this.world.addBody(b);
    this.boss = {
      body: b,
      hp: 500,
      phase: 1,
      at: this.time + 2,
      openUntil: 0,
      attack: "Booting household administrator",
      attackAt: this.time,
    };
  }
  hitBoss(n, p) {
    if (!this.boss || this.boss.hp <= 0) return;
    const open = this.time < this.boss.openUntil;
    this.boss.hp -=
      n * (open ? 1 : 0.22) * (this.upgrades.includes("static") ? 1.4 : 1);
    if (p && open) p.hp = Math.min(100, p.hp + 2);
    this.emit("hit", {
      x: this.boss.body.position.x,
      y: 2,
      z: this.boss.body.position.z,
      amount: Math.round(n * (open ? 1 : 0.22)),
    });
    if (this.boss.hp <= 0) {
      this.phase = "results";
      this.endsAt = this.time + 12;
      this.winner = "HOUSEHOLD RESTORED";
      this.emit("victory");
    }
  }
  choose(p, choice) {
    if (!p || this.phase !== "upgrade" || !this.solo) return;
    const upgrades = ["grip", "rubber", "static"];
    if (!upgrades.includes(choice)) return;
    this.upgrades.push(choice);
    this.roomStep++;
    this.mapIndex = (this.mapIndex + 1) % 3;
    this.start();
  }
  bot(p) {
    if (!p.alive) return;
    const targets = [...this.players.values()].filter(
      (q) => q !== p && q.alive,
    );
    const q = targets.sort(
      (a, b) =>
        dist(p.body.position, a.body.position) -
        dist(p.body.position, b.body.position),
    )[0];
    if (!q) return;
    const pos = p.body.position,
      goal = q.body.position;
    p.yaw = Math.atan2(-(goal.x - pos.x), -(goal.z - pos.z));
    p.input = {
      x: Math.sin(this.time + p.body.id) * 0.35,
      z: dist(pos, goal) > 3 ? -1 : 0,
      run: false,
    };
    p.lastInput = this.time;
    if (this.phase === "sudden") {
      p.input.z = 1;
      return;
    }
    if (this.time > p.lastAction + 0.9) {
      if (p.held) this.action(p, { action: "throw", charge: 0.6 });
      else if (dist(pos, goal) < 1.8) this.action(p, { action: "shove" });
      else this.action(p, { action: "grab" });
    }
  }
  tick(dt = 1 / 30) {
    this.time += dt;
    if (this.phase === "waiting") {
      if (this.time >= this.endsAt) this.start();
      return;
    }
    if (this.phase === "results") {
      if (this.time >= this.endsAt) {
        this.round++;
        this.roomStep = 0;
        this.upgrades = [];
        this.mapIndex = (this.mapIndex + 1) % 3;
        this.start();
      }
      return;
    }
    if (this.phase === "upgrade") return;
    for (const p of this.players.values()) {
      if (!p.alive) {
        if (this.phase === "active" && !this.solo && this.time >= p.respawnAt) {
          const score = p.score;
          this.resetPlayer(p);
          p.score = score;
        }
        continue;
      }
      if (p.bot) this.bot(p);
      if (this.time - p.lastInput > 0.5) p.input = {};
      const c = CHARACTERS.find((c) => c.id === p.character),
        i = p.input,
        b = p.body;
      p.grounded = b.position.y < 0.52;
      p.onFurniture = null;
      for (const ct of this.world.contacts) {
        if (ct.bi === b || ct.bj === b) {
          const other = ct.bi === b ? ct.bj : ct.bi;
          if (
            b.position.y > other.position.y + 0.3 &&
            Math.abs(ct.ni.y) > 0.5
          ) {
            p.grounded = true;
            p.onFurniture = other.id;
          }
        }
      }
      p.crouch = !!i.crouch;
      if (b.shapes.length > 1) {
        const offset = p.crouch
          ? p.character === "cat"
            ? 0.2
            : 0.5
          : p.character === "kid"
            ? 0.6
            : 0.85;
        if (b.shapeOffsets[1].y !== offset) {
          b.shapeOffsets[1].y = offset;
          b.updateBoundingRadius();
          b.aabbNeedsUpdate = true;
        }
      }
      let speed =
        (3 + c.speed * 0.32) *
        (p.crouch ? 0.5 : 1) *
        (this.time < p.boost ? 1.35 : 1);
      if (i.run && p.stamina > 2) {
        speed *= 1.55;
        p.stamina = Math.max(0, p.stamina - 22 * dt);
      } else p.stamina = Math.min(100, p.stamina + 15 * dt);
      if (p.held)
        speed /=
          1 +
          ITEMS[this.props.get(p.held)?.type || "scrap"].mass /
            (this.upgrades.includes("grip") ? 90 : 45);
      let x = i.x || 0,
        z = i.z || 0,
        l = Math.max(1, Math.hypot(x, z));
      x /= l;
      z /= l;
      const slippery = this.puddles.some((q) => dist(q, b.position) < q.r);
      if (this.time > p.ragdoll) {
        const alpha = 1 - Math.exp(-(slippery ? 2 : 12) * dt),
          vx = (Math.cos(p.yaw) * x + Math.sin(p.yaw) * z) * speed,
          vz = (-Math.sin(p.yaw) * x + Math.cos(p.yaw) * z) * speed;
        b.velocity.x += (vx - b.velocity.x) * alpha;
        b.velocity.z += (vz - b.velocity.z) * alpha;
      }
      if (p.held) {
        const o = this.props.get(p.held);
        if (o) {
          o.body.position.set(
            b.position.x - Math.sin(p.yaw) * 1.25,
            b.position.y + (p.crouch ? 0.65 : 1.15),
            b.position.z - Math.cos(p.yaw) * 1.25,
          );
          o.body.quaternion.setFromEuler(0, p.yaw, 0);
          o.body.velocity.setZero();
          o.body.angularVelocity.setZero();
        }
      }
      if (p.character === "roomba" && p.bumper < 4) {
        const scrap = [...this.props.values()].find(
          (o) =>
            o.type === "scrap" &&
            !o.held &&
            dist(o.body.position, b.position) < 0.8,
        );
        if (scrap) {
          this.world.removeBody(scrap.body);
          this.props.delete(scrap.id);
          p.bumper++;
        }
      }
      if (this.solo && this.upgrades.includes("static") && p.held) {
        const o = this.props.get(p.held);
        if (o) o.static = true;
      }
      if (this.phase === "sudden") {
        const noise = Math.hypot(x, z) * (i.run ? 9 : 3) + (p.held ? 1 : 0);
        p.suspicion = clamp(
          p.suspicion +
            noise * dt -
            (this.time < this.suddenAt + 35 ? 1.5 * dt : 0),
          0,
          100,
        );
      }
      if (p.alive && (b.position.y < -3 || !Number.isFinite(b.position.x))) {
        this.hurt(p, 200, null);
        b.position.set(0, 1, 4);
      }
    }
    this.world.step(1 / 60, dt, 3);
    for (const o of [...this.props.values()]) {
      if (o.hp <= 0 || o.body.position.y < -3) this.breakProp(o);
      else if (!o.held && o.body.position.y > 8) o.body.velocity.y = -2;
    }
    for (const r of this.ragdolls)
      if (r.until < this.time) {
        for (const c of r.joints) this.world.removeConstraint(c);
        for (const b of r.parts) this.world.removeBody(b);
      }
    this.ragdolls = this.ragdolls.filter((r) => r.until >= this.time);
    this.puddles = this.puddles.filter((p) => p.until > this.time);
    if (this.solo) this.soloTick(dt);
    if (this.phase === "active" && this.time >= this.endsAt) {
      if (this.solo) {
        this.phase = "results";
        this.endsAt = this.time + 10;
        this.winner = "THE HOUSE WINS";
      } else {
        this.phase = "sudden";
        this.suddenAt = this.time;
        this.endsAt = this.time + 65;
        this.emit("mom");
      }
    }
    if (this.phase === "sudden") this.momTick(dt);
  }
  soloTick(dt) {
    const p = [...this.players.values()].find((p) => !p.bot);
    if (!p) return;
    if (!p.alive) {
      this.phase = "results";
      this.endsAt = this.time + 10;
      this.winner = "THE HOUSE WINS";
      return;
    }
    if (
      !this.boss &&
      this.enemies.length < 4 + this.roomStep * 2 &&
      this.time >= this.nextEnemy
    ) {
      this.spawnEnemy();
      this.nextEnemy = this.time + 3;
    }
    if (!this.boss && this.kills >= 4 + this.roomStep * 2) {
      this.phase = "upgrade";
      return;
    }
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const pos = e.body.position,
        dx = p.body.position.x - pos.x,
        dz = p.body.position.z - pos.z,
        d = Math.hypot(dx, dz) || 1;
      e.body.velocity.x = (dx / d) * (e.charge > this.time ? 8 : 1.5);
      e.body.velocity.z = (dz / d) * (e.charge > this.time ? 8 : 1.5);
      if (d < 1.1 && this.time > e.at) {
        this.hurt(
          p,
          e.type === "washer" ? 20 : 10,
          null,
          new C.Vec3((dx / d) * 5, 3, (dz / d) * 5),
        );
        e.at = this.time + 2;
      }
      if (this.time > e.at && d > 2) {
        e.at = this.time + 3;
        if (e.type === "toaster") {
          const o = this.spawn(
            "toast",
            pos.x + (dx / d) * 0.8,
            pos.z + (dz / d) * 0.8,
            {
              y: 1,
              velocity: [(dx / d) * 10, 2, (dz / d) * 10],
            },
          );
          if (o) {
            o.owner = "enemy";
            o.thrownAt = this.time;
          }
        }
        if (e.type === "washer") e.charge = this.time + 0.8;
        if (e.type === "vacuum") {
          for (const o of this.props.values())
            if (!o.held && dist(pos, o.body.position) < 4) {
              const v = pos.vsub(o.body.position);
              v.scale(ITEMS[o.type].mass * 3, v);
              o.body.applyForce(v);
            }
        }
      }
    }
    const b = this.boss;
    if (!b) return;
    b.phase = b.hp > 330 ? 1 : b.hp > 165 ? 2 : 3;
    if (this.time > b.at) {
      b.at = this.time + (b.phase === 3 ? 3.5 : 5);
      b.attackAt = this.time;
      b.openUntil = this.time + 2.5;
      b.attack = [
        "DOOR CHECK • THROW AT THE COILS",
        "DEFROST • KEEP OFF THE ICE",
        "FREEZER PULL • KEEP MOVING",
      ][b.phase - 1];
      const pos = b.body.position;
      for (let j = -1; j <= 1; j++) {
        const dx = p.body.position.x - pos.x + j * 0.7,
          dz = p.body.position.z - pos.z,
          d = Math.hypot(dx, dz) || 1,
          o = this.spawn(
            b.phase === 2 ? "ice" : "melon",
            pos.x + j * 0.7,
            pos.z + 1,
            { y: 1.5, velocity: [(dx / d) * 8, 2, (dz / d) * 8] },
          );
        if (o) {
          o.owner = "boss";
          o.thrownAt = this.time;
        }
      }
      if (b.phase === 2)
        this.puddles.push({
          x: p.body.position.x,
          z: p.body.position.z,
          r: 1.5,
          until: this.time + 8,
        });
    }
    if (b.phase === 3 && this.time - b.attackAt < 2) {
      const dx = b.body.position.x - p.body.position.x,
        dz = b.body.position.z - p.body.position.z;
      p.body.velocity.x += dx * 0.7 * dt;
      p.body.velocity.z += dz * 0.7 * dt;
    }
    if (
      dist(p.body.position, b.body.position) < 2 &&
      this.time - b.attackAt < 0.8
    )
      this.hurt(p, 16, null, new C.Vec3(0, 4, 5));
  }
  momTick(dt) {
    const alive = [...this.players.values()].filter((p) => p.alive);
    if (alive.length <= 1 || this.time >= this.endsAt) {
      const best = alive.sort(
        (a, b) => b.score - a.score || a.suspicion - b.suspicion,
      )[0];
      this.phase = "results";
      this.winner = best ? best.name + " wins" : "Mom wins";
      this.endsAt = this.time + 10;
      return;
    }
    if (this.time < this.suddenAt + 8) return;
    const q = alive.sort(
      (a, b) =>
        b.suspicion +
        dist(a.body.position, this.mom) -
        (a.suspicion + dist(b.body.position, this.mom)),
    )[0];
    this.mom.target = q.id;
    const d = dist(q.body.position, this.mom) || 1;
    this.mom.x += ((q.body.position.x - this.mom.x) / d) * 2.6 * dt;
    this.mom.z += ((q.body.position.z - this.mom.z) / d) * 2.6 * dt;
    for (const p of alive) {
      const range = 7,
        dx = p.body.position.x - this.mom.x,
        dz = p.body.position.z - this.mom.z,
        len = Math.hypot(dx, dz) || 1;
      const blocked = [...this.props.values()].some((o) => {
        const h = ITEMS[o.type].size[1];
        if (o.held || h < 1.1) return false;
        const ox = o.body.position.x - this.mom.x,
          oz = o.body.position.z - this.mom.z,
          t = (ox * dx + oz * dz) / (len * len);
        return (
          t > 0.05 &&
          t < 0.95 &&
          Math.hypot(ox - dx * t, oz - dz * t) < ITEMS[o.type].size[0] / 2
        );
      });
      if (len < range && !blocked) p.suspicion += dt * (len < 2 ? 45 : 8);
      const safe = Math.max(
        2.5,
        9 - Math.max(0, this.time - this.suddenAt - 8) * 0.15,
      );
      if (Math.hypot(p.body.position.x, p.body.position.z) > safe)
        p.suspicion += 22 * dt;
      if (p.suspicion >= 100) {
        p.alive = false;
        this.drop(p);
        this.emit("caught", { name: p.name });
      }
    }
  }
  snapshot() {
    const vec = (b) => ({ x: b.position.x, y: b.position.y, z: b.position.z });
    return {
      code: this.code,
      solo: this.solo,
      map: this.mapIndex,
      phase: this.phase,
      time: this.time,
      endsAt: this.endsAt,
      round: this.round,
      roomStep: this.roomStep,
      kills: this.kills,
      goal: 4 + this.roomStep * 2,
      winner: this.winner,
      ragdolls: this.ragdolls.map((r) => ({
        id: r.id,
        character: r.character,
        parts: r.parts.map((b) => ({
          ...vec(b),
          q: [b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w],
        })),
      })),
      upgrades: this.upgrades,
      traps: this.traps,
      puddles: this.puddles,
      mom: this.mom,
      suddenAt: this.suddenAt,
      players: [...this.players.values()].map((p) => ({
        id: p.id,
        name: p.name,
        character: p.character,
        bot: p.bot,
        ...vec(p.body),
        yaw: p.yaw,
        hp: p.hp,
        stamina: p.stamina,
        score: p.score,
        held: p.held,
        alive: p.alive,
        crouch: p.crouch,
        ragdoll: p.ragdoll,
        suspicion: p.suspicion,
        attackAt: p.attackAt,
        bumper: p.bumper,
      })),
      props: [...this.props.values()].map((o) => ({
        id: o.id,
        type: o.type,
        ...vec(o.body),
        q: [
          o.body.quaternion.x,
          o.body.quaternion.y,
          o.body.quaternion.z,
          o.body.quaternion.w,
        ],
        held: o.held,
        hp: o.hp,
      })),
      enemies: this.enemies
        .filter((e) => e.hp > 0)
        .map((e) => ({
          id: e.id,
          type: e.type,
          hp: e.hp,
          ...vec(e.body),
          charge: e.charge,
        })),
      boss: this.boss
        ? {
            ...vec(this.boss.body),
            hp: this.boss.hp,
            phase: this.boss.phase,
            open: this.time < this.boss.openUntil,
            attack: this.boss.attack,
            attackAt: this.boss.attackAt,
          }
        : null,
    };
  }
}
