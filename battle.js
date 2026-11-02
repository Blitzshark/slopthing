import * as C from "cannon-es";
import { randomUUID } from "node:crypto";
import {
  WEAPONS,
  SPELLS,
  RAG,
  bladePose,
  shieldPose,
  strikeSegments,
  segmentDistance,
  facing,
  rotate,
  clamp,
} from "./public/combat.js";
import { battlefield, lineClear, route } from "./public/world.js";
const V = (x = 0, y = 0, z = 0) => new C.Vec3(x, y, z),
  WORLD = 1,
  LIVE = 2,
  RAGBODY = 4;
const pack = (b) =>
  [
    b.position.x,
    b.position.y,
    b.position.z,
    b.quaternion.x,
    b.quaternion.y,
    b.quaternion.z,
    b.quaternion.w,
  ].map((n) => Math.round(n * 1000) / 1000);
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const finite = (x, d = 0) => (Number.isFinite(Number(x)) ? Number(x) : d);
export class Battle {
  constructor(code) {
    this.code = code;
    this.players = new Map();
    this.events = [];
    this.seq = 0;
    this.time = 0;
    this.round = 0;
    this.reset();
  }
  emit(type, data = {}) {
    this.events.push({ type, ...data, id: ++this.seq, time: this.time });
    if (this.events.length > 160) this.events.shift();
  }
  reset() {
    this.round++;
    this.world = new C.World({ gravity: V(0, -20, 0), allowSleep: true });
    this.world.broadphase = new C.SAPBroadphase(this.world);
    this.world.solver.iterations = 8;
    this.world.defaultContactMaterial.friction = 0.25;
    this.stone = new C.Material({ friction: 0.6, restitution: 0 });
    this.fighter = new C.Material({ friction: 0, restitution: 0 });
    this.armor = new C.Material({ friction: 0.5, restitution: 0.03 });
    this.world.defaultContactMaterial.restitution = 0.03;
    this.map = battlefield();
    for (const b of this.map.boxes) {
      const body = new C.Body({
        mass: 0,
        material: this.stone,
        shape: new C.Box(V(b.w / 2, b.h / 2, b.d / 2)),
        position: V(b.x, b.y, b.z),
        collisionFilterGroup: WORLD,
        collisionFilterMask: LIVE | RAGBODY,
      });
      body.quaternion.setFromEuler(b.rx, b.ry, b.rz);
      this.world.addBody(body);
    }
    this.projectiles = [];
    this.grabs = [];
    this.score = { blue: 0, red: 0 };
    this.remaining = 300;
    this.phase = "countdown";
    this.startsAt = this.time + 6;
    this.winner = null;
    for (const p of this.players.values()) this.spawn(p);
    for (const team of ["blue", "red"])
      while (
        [...this.players.values()].filter((p) => p.team === team).length < 16
      ) {
        const slot = [...this.players.values()].filter(
            (p) => p.team === team,
          ).length,
          p = {
            id: randomUUID(),
            team,
            slot,
            bot: true,
            name: (team === "blue" ? "Azure " : "Crimson ") + (slot + 1),
            weapon:
              slot % 5 === 0 ? "greatsword" : slot % 3 === 0 ? "axe" : "sword",
            kills: 0,
            deaths: 0,
          };
        this.players.set(p.id, p);
        this.spawn(p);
      }
    this.emit("round");
  }
  spawn(p) {
    const spawn = this.map.spawns[p.team],
      col = p.slot % 8,
      row = Math.floor(p.slot / 8),
      x = (col - 3.5) * 1.35,
      z = spawn.z + (p.team === "blue" ? 1 : -1) * row * 1.4;
    Object.assign(p, {
      x,
      y: 0,
      z,
      yaw: p.team === "blue" ? 0 : Math.PI,
      pitch: 0,
      health: 120,
      stamina: 100,
      mana: 100,
      alive: true,
      input: {},
      lastInput: this.time,
      blocking: false,
      guardHeld: false,
      blockAt: -10,
      guardUntil: 0,
      attack: null,
      attackReady: 0,
      regenAt: 0,
      spellReady: 0,
      spell: "force",
      castAt: -10,
      hitAt: -10,
      hitSide: 0,
      rag: null,
      ragJoints: [],
      downUntil: 0,
      grab: null,
      grabbedBy: null,
      route: [],
      routeAt: 0,
      thinkAt: 0,
      botReady: this.time + 1,
      releasePlan: 0,
      blockUntil: 0,
      kickReady: 0,
      target: null,
      grounded: false,
      nextJump: 0,
      speed: 0,
      safeUntil: this.time + 1,
      knockedAt: -10,
    });
    p.body = new C.Body({
      mass: 75,
      material: this.fighter,
      position: V(x, 0.9, z),
      fixedRotation: true,
      linearDamping: 0.15,
      collisionFilterGroup: LIVE,
      collisionFilterMask: WORLD | LIVE | RAGBODY,
    });
    p.body.addShape(new C.Box(V(0.28, 0.55, 0.28)));
    p.body.addShape(new C.Sphere(0.28), V(0, 0.55, 0));
    p.body.addShape(new C.Sphere(0.28), V(0, -0.55, 0));
    p.body.updateMassProperties();
    this.world.addBody(p.body);
  }
  join(id, name, team, weapon) {
    if ([...this.players.values()].filter((p) => !p.bot).length >= 8)
      throw Error("This battlefield has eight players.");
    team = team === "red" ? "red" : "blue";
    const old = [...this.players.values()].find(
      (p) => p.bot && p.team === team,
    );
    if (!old) throw Error("That army is full.");
    this.release(old, false);
    if (old.grabbedBy) {
      const owner = this.players.get(old.grabbedBy);
      if (owner) this.release(owner, false);
    }
    if (old.rag) {
      for (const j of old.ragJoints) this.world.removeConstraint(j);
      for (const b of old.rag) this.world.removeBody(b);
    } else this.world.removeBody(old.body);
    this.players.delete(old.id);
    const p = old;
    p.id = id;
    p.name =
      String(name || "Knight")
        .replace(/[^a-zA-Z0-9 _-]/g, "")
        .slice(0, 18) || "Knight";
    p.bot = false;
    if (WEAPONS[weapon]) p.weapon = weapon;
    p.kills = 0;
    p.deaths = 0;
    this.spawn(p);
    this.players.set(id, p);
    return p;
  }
  leave(id) {
    const p = this.players.get(id);
    if (!p) return;
    this.release(p, false);
    if (p.grabbedBy) {
      const owner = this.players.get(p.grabbedBy);
      if (owner) this.release(owner, false);
    }
    this.players.delete(id);
    p.id = randomUUID();
    p.bot = true;
    p.name = (p.team === "blue" ? "Azure" : "Crimson") + " Knight";
    p.input = {};
    this.players.set(p.id, p);
  }
  input(p, m) {
    if (!p) return;
    p.input = {
      forward: clamp(finite(m.forward), -1, 1),
      strafe: clamp(finite(m.strafe), -1, 1),
      sprint: !!m.sprint,
    };
    p.yaw = finite(m.yaw, p.yaw);
    p.pitch = clamp(finite(m.pitch, p.pitch), -1, 1);
    if (typeof m.blocking === "boolean") {
      p.guardHeld = m.blocking;
      if (!m.blocking) p.blocking = false;
    }
    p.lastInput = this.time;
  }
  startAttack(p, style = "right") {
    const w = WEAPONS[p.weapon];
    if (
      !p.alive ||
      p.rag ||
      this.phase !== "active" ||
      p.attack ||
      this.time < p.attackReady ||
      p.guardUntil > this.time ||
      p.stamina < w.stamina
    )
      return false;
    if (!w.shield) p.blocking = false;
    p.stamina -= w.stamina;
    p.regenAt = this.time + 1;
    p.attack = {
      startedAt: this.time,
      releasedAt: null,
      style: ["left", "overhead"].includes(style) ? style : "right",
      hits: new Set(),
      stoppedAt: null,
    };
    return true;
  }
  releaseAttack(p) {
    if (!p.attack || p.attack.releasedAt != null) return false;
    const w = WEAPONS[p.weapon];
    p.attack.releasedAt = Math.max(this.time, p.attack.startedAt + w.windup);
    p.attack.charge = clamp((this.time - p.attack.startedAt) / 0.85, 0, 1);
    p.attack.until = p.attack.releasedAt + w.duration + w.recovery;
    p.attackReady = p.attack.until;
    this.emit("swing", { owner: p.id, x: p.x, y: p.y + 1.3, z: p.z });
    return true;
  }
  block(p, active) {
    p.guardHeld = active;
    if (!active) {
      p.blocking = false;
      return true;
    }
    if (
      !p.alive ||
      p.rag ||
      (p.attack && !WEAPONS[p.weapon].shield) ||
      p.guardUntil > this.time ||
      p.stamina < 5
    )
      return false;
    if (!p.blocking) p.blockAt = this.time;
    p.blocking = true;
    return true;
  }
  stopAttack(p) {
    if (p.attack) {
      p.attack.stoppedAt = this.time;
      p.attack.until = this.time + 0.32;
      p.attackReady = p.attack.until;
    }
  }
  hurt(target, amount, source, impulse = 0) {
    if (!target.alive || this.time < target.safeUntil) return;
    target.health = Math.max(0, target.health - amount);
    target.hitAt = this.time;
    target.hitSide = source ? Math.sign(Math.sin(source.yaw - target.yaw)) : 1;
    this.emit("hit", {
      owner: source?.id,
      target: target.id,
      x: target.x,
      y: target.y + 1.25,
      z: target.z,
      power: amount,
    });
    if (impulse && source) {
      const b = target.rag?.[1] || target.body,
        dx = target.x - source.x,
        dz = target.z - source.z,
        l = Math.max(0.1, Math.hypot(dx, dz));
      b.applyImpulse(
        V((dx / l) * b.mass * impulse, b.mass * 2, (dz / l) * b.mass * impulse),
      );
    }
    if (target.health <= 0) {
      target.alive = false;
      target.deaths++;
      if (source && source.team !== target.team) {
        source.kills++;
        this.score[source.team]++;
      }
      this.release(target, false);
      this.knockdown(target, 7);
      target.respawnAt = this.time + 6;
      this.emit("death", { target: target.id, owner: source?.id });
    }
  }
  knockdown(p, duration = 2.5, impulse) {
    if (p.rag) {
      p.downUntil = Math.max(p.downUntil, this.time + duration);
      if (impulse) p.rag[1].applyImpulse(impulse.scale(p.rag[1].mass));
      return;
    }
    this.release(p, false);
    p.blocking = false;
    p.attack = null;
    p.downUntil = this.time + duration;
    p.knockedAt = this.time;
    this.world.removeBody(p.body);
    p.rag = RAG.map((d) => {
      const off = rotate({ x: d.pos[0], y: d.pos[1], z: d.pos[2] }, p.yaw),
        b = new C.Body({
          mass: d.mass,
          material: this.armor,
          position: V(p.x + off.x, p.y + off.y, p.z + off.z),
          shape: new C.Box(V(...d.size)),
          collisionFilterGroup: RAGBODY,
          collisionFilterMask: WORLD | LIVE | RAGBODY,
          linearDamping: 0.15,
          angularDamping: 0.2,
        });
      b.quaternion.setFromEuler(0, p.yaw, 0);
      b.velocity.copy(p.body.velocity);
      this.world.addBody(b);
      return b;
    });
    const links = [
      [0, 1],
      [1, 2],
      [1, 3],
      [3, 4],
      [1, 5],
      [5, 6],
      [0, 7],
      [7, 8],
      [0, 9],
      [9, 10],
    ];
    for (const [a, b] of links) {
      const mid = p.rag[a].position.vadd(p.rag[b].position).scale(0.5),
        pa = p.rag[a].pointToLocalFrame(mid),
        pb = p.rag[b].pointToLocalFrame(mid),
        j = new C.ConeTwistConstraint(p.rag[a], p.rag[b], {
          pivotA: pa,
          pivotB: pb,
          axisA: V(0, 1, 0),
          axisB: V(0, 1, 0),
          angle: Math.PI * 0.65,
          twistAngle: Math.PI * 0.6,
          maxForce: 5e4,
          collideConnected: false,
        });
      j.collideConnected = false;
      this.world.addConstraint(j);
      p.ragJoints.push(j);
    }
    if (impulse) for (const b of p.rag) b.velocity.vadd(impulse, b.velocity);
    this.emit("knockdown", { x: p.x, y: p.y + 1, z: p.z, target: p.id });
  }
  recover(p) {
    if (!p.rag || !p.alive || p.grabbedBy || this.time < p.knockedAt + 0.65)
      return false;
    const pelvis = p.rag[0];
    p.x = pelvis.position.x;
    p.z = pelvis.position.z;
    p.y = Math.max(0, pelvis.position.y - 0.9);
    for (const j of p.ragJoints) this.world.removeConstraint(j);
    for (const b of p.rag) this.world.removeBody(b);
    p.rag = null;
    p.ragJoints = [];
    p.body.position.set(p.x, p.y + 1.1, p.z);
    p.body.velocity.setZero();
    this.world.addBody(p.body);
    p.safeUntil = this.time + 0.45;
    p.guardUntil = this.time + 0.2;
    return true;
  }
  release(p, throwing) {
    if (!p.grab) return;
    const g = p.grab;
    p.grab = null;
    this.world.removeConstraint(g.constraint);
    this.world.removeBody(g.anchor);
    g.target.grabbedBy = null;
    g.target.downUntil = this.time + 2;
    if (throwing)
      for (const b of g.target.rag || []) {
        b.velocity.set(-Math.sin(p.yaw) * 9, 5, -Math.cos(p.yaw) * 9);
        b.angularVelocity.set(1, 3, 2);
      }
    this.emit("throw", { x: g.target.x, y: g.target.y + 1, z: g.target.z });
  }
  grab(p) {
    if (p.grab) {
      this.release(p, false);
      return true;
    }
    if (!p.alive || p.rag) return false;
    const q = [...this.players.values()]
      .filter(
        (q) =>
          q.id !== p.id &&
          distance(p, q) < 1.9 &&
          facing(p, q, 0.9) &&
          !q.grabbedBy &&
          (q.rag || q.health < 65),
      )
      .sort((a, b) => distance(p, a) - distance(p, b))[0];
    if (!q) return false;
    this.knockdown(q, 8);
    q.grabbedBy = p.id;
    p.blocking = false;
    const b = q.rag[1],
      anchor = new C.Body({
        mass: 0,
        type: C.Body.KINEMATIC,
        position: b.position.clone(),
        collisionFilterMask: 0,
      });
    this.world.addBody(anchor);
    const constraint = new C.PointToPointConstraint(anchor, V(), b, V(), 4500);
    constraint.collideConnected = false;
    this.world.addConstraint(constraint);
    p.grab = { anchor, constraint, target: q };
    return true;
  }
  kick(p) {
    if (!p.alive || p.stamina < 20 || p.kickReady > this.time) return false;
    p.stamina -= 20;
    p.kickReady = this.time + 1.2;
    if (p.grab) {
      this.release(p, true);
      return true;
    }
    const q = [...this.players.values()].find(
      (q) =>
        q.id !== p.id &&
        q.alive &&
        distance(p, q) < 1.8 &&
        facing(p, q, 0.7) &&
        lineClear(this.map, p, q),
    );
    if (q) {
      q.blocking = false;
      q.guardUntil = this.time + 0.55;
      q.stamina = Math.max(0, q.stamina - 25);
      this.hurt(q, q.team === p.team ? 0 : 8, p);
      this.knockdown(q, 1.7, V(-Math.sin(p.yaw) * 6, 2, -Math.cos(p.yaw) * 6));
    }
    this.emit("kick", { owner: p.id });
    return true;
  }
  spell(p) {
    const def = SPELLS[p.spell];
    if (!p.alive || p.rag || p.spellReady > this.time || p.mana < def.mana)
      return false;
    p.mana -= def.mana;
    p.spellReady = this.time + def.cooldown;
    p.castAt = this.time;
    p.blocking = false;
    const start = {
      x: p.x - Math.sin(p.yaw) * 0.6,
      y: p.y + 1.35,
      z: p.z - Math.cos(p.yaw) * 0.6,
    };
    if (p.spell === "fire")
      this.projectiles.push({
        id: randomUUID(),
        owner: p.id,
        ...start,
        dx: -Math.sin(p.yaw) * Math.cos(p.pitch),
        dy: Math.sin(p.pitch),
        dz: -Math.cos(p.yaw) * Math.cos(p.pitch),
        until: this.time + 3,
      });
    if (p.spell === "force") {
      for (const q of this.players.values())
        if (
          q.id !== p.id &&
          q.alive &&
          distance(p, q) < 7 &&
          facing(p, q, 0.7) &&
          lineClear(this.map, p, q)
        ) {
          const l = Math.max(0.1, distance(p, q));
          this.knockdown(
            q,
            2.7,
            V(((q.x - p.x) / l) * 8, 4, ((q.z - p.z) / l) * 8),
          );
        }
      this.emit("force", {
        owner: p.id,
        x: start.x,
        y: start.y,
        z: start.z,
        dx: -Math.sin(p.yaw),
        dz: -Math.cos(p.yaw),
      });
    }
    if (p.spell === "lightning") {
      const targets = [...this.players.values()]
        .filter(
          (q) =>
            q.alive &&
            q.team !== p.team &&
            distance(p, q) < 12 &&
            facing(p, q, 0.35) &&
            lineClear(this.map, p, q),
        )
        .sort((a, b) => distance(p, a) - distance(p, b))
        .slice(0, 2);
      for (const q of targets) {
        this.hurt(q, 24, p);
        q.guardUntil = this.time + 0.6;
        q.stamina = Math.max(0, q.stamina - 20);
        this.emit("lightning", {
          x: start.x,
          y: start.y,
          z: start.z,
          to: [q.x, q.y + 1.2, q.z],
        });
      }
      if (!targets.length)
        this.emit("lightning", {
          ...start,
          to: [
            start.x - Math.sin(p.yaw) * 7,
            start.y + Math.sin(p.pitch) * 7,
            start.z - Math.cos(p.yaw) * 7,
          ],
        });
    }
    return true;
  }
  action(p, m) {
    if (!p || this.phase !== "active") return false;
    if (m.action === "attackStart") return this.startAttack(p, m.style);
    if (m.action === "attackRelease") return this.releaseAttack(p);
    if (m.action === "block") return this.block(p, !!m.active);
    if (m.action === "spell") return this.spell(p);
    if (m.action === "selectSpell" && SPELLS[m.spell]) {
      p.spell = m.spell;
      return true;
    }
    if (m.action === "equip" && WEAPONS[m.weapon] && !p.attack) {
      p.weapon = m.weapon;
      p.blocking = false;
      return true;
    }
    if (m.action === "grab") return this.grab(p);
    if (m.action === "kick") return this.kick(p);
    if (m.action === "recover") {
      if (p.grabbedBy) {
        const q = this.players.get(p.grabbedBy);
        if (q) this.release(q, false);
      }
      return this.recover(p);
    }
    if (
      m.action === "jump" &&
      p.alive &&
      !p.rag &&
      p.grounded &&
      p.stamina > 10 &&
      !(p.nextJump > this.time)
    ) {
      p.body.velocity.y = 7;
      p.stamina -= 10;
      p.nextJump = this.time + 0.7;
      return true;
    }
    return false;
  }
  bot(p) {
    if (this.time < p.thinkAt) return;
    p.thinkAt = this.time + 0.15 + Math.random() * 0.14;
    const targets = [...this.players.values()].filter(
        (q) => q.alive && q.team !== p.team,
      ),
      q = targets.sort((a, b) => distance(p, a) - distance(p, b))[0];
    p.input = {};
    if (!q) return;
    p.pitch = q.rag ? -0.65 : 0;
    const dist = distance(p, q),
      desired = Math.atan2(p.x - q.x, p.z - q.z),
      angle = Math.atan2(Math.sin(desired - p.yaw), Math.cos(desired - p.yaw));
    p.yaw += clamp(angle, -0.65, 0.65);
    if (p.blocking && this.time > p.blockUntil) p.blocking = false;
    if (
      q.attack &&
      q.attack.releasedAt == null &&
      dist < 2.8 &&
      !p.attack &&
      Math.random() < 0.32
    ) {
      this.block(p, true);
      p.blockUntil = this.time + 0.5 + Math.random() * 0.4;
    }
    if (p.attack?.releasedAt == null && p.attack && this.time >= p.releasePlan)
      this.releaseAttack(p);
    if (
      dist < WEAPONS[p.weapon].length + 0.43 &&
      facing(p, q, 0.5) &&
      lineClear(this.map, p, q)
    ) {
      if (
        !p.attack &&
        !p.blocking &&
        p.attackReady < this.time &&
        this.time > p.botReady
      ) {
        if (
          this.startAttack(
            p,
            ["right", "left", "overhead"][Math.floor(Math.random() * 3)],
          )
        ) {
          p.releasePlan = this.time + 0.32 + Math.random() * 0.45;
          p.botReady = this.time + 1 + Math.random() * 0.65;
        }
      }
      return;
    }
    if (
      p.slot % 10 === 0 &&
      dist > 5 &&
      dist < 11 &&
      this.time > p.safeUntil + 5 &&
      Math.random() < 0.1
    ) {
      p.spell = "fire";
      this.spell(p);
    }
    let next = q;
    if (!lineClear(this.map, p, q)) {
      if (this.time > p.routeAt) {
        p.route = route(this.map, p, q);
        p.routeAt = this.time + 2.5 + p.slot * 0.05;
      }
      while (p.route.length && distance(p, p.route[0]) < 0.6) p.route.shift();
      if (p.route.length) next = p.route[0];
    }
    let dx = next.x - p.x,
      dz = next.z - p.z;
    for (const other of this.players.values())
      if (other !== p && other.alive && !other.rag) {
        const d = distance(p, other);
        if (d < 1.25 && d > 0.05) {
          dx += ((p.x - other.x) / d) * 2;
          dz += ((p.z - other.z) / d) * 2;
        }
      }
    const to = Math.atan2(-dx, -dz);
    p.yaw = to;
    p.input.forward = 1;
    p.input.sprint = dist > 10 && p.stamina > 35;
  }
  collisionAttack(p, dt) {
    const a = p.attack,
      w = WEAPONS[p.weapon];
    if (
      !a ||
      a.releasedAt == null ||
      a.stoppedAt != null ||
      this.time < a.releasedAt ||
      this.time > a.releasedAt + w.duration
    )
      return;
    if (a.hits.size >= (p.weapon === "greatsword" ? 3 : 1)) return;
    const now = bladePose(p, this.time),
      before = bladePose(p, this.time - dt),
      segments = strikeSegments(before, now);
    for (const [begin, end] of segments) {
      const hit = new C.RaycastResult();
      this.world.raycastClosest(
        V(begin.x, begin.y, begin.z),
        V(end.x, end.y, end.z),
        { collisionFilterMask: WORLD, skipBackfaces: true },
        hit,
      );
      if (hit.hasHit) {
        this.stopAttack(p);
        this.emit("clash", {
          x: hit.hitPointWorld.x,
          y: hit.hitPointWorld.y,
          z: hit.hitPointWorld.z,
        });
        return;
      }
    }
    for (const q of this.players.values()) {
      if (
        !q.alive ||
        q.team === p.team ||
        a.hits.has(q.id) ||
        distance(p, q) > w.length + 1.4
      )
        continue;
      const bottom = { x: q.x, y: q.y + 0.3, z: q.z },
        top = { x: q.x, y: q.y + 1.65, z: q.z };
      if (
        !segments.some(([x, y]) =>
          q.rag
            ? q.rag.some(
                (b) => segmentDistance(x, y, b.position, b.position) < 0.36,
              )
            : segmentDistance(x, y, bottom, top) < 0.37,
        )
      )
        continue;
      const guard = shieldPose(q),
        guardBlade = bladePose(q, this.time),
        guardContact = WEAPONS[q.weapon].shield
          ? segments.some(([a, b]) => segmentDistance(a, b, guard, guard) < 0.5)
          : segments.some(
              ([a, b]) =>
                segmentDistance(a, b, guardBlade.handle, guardBlade.tip) < 0.22,
            );
      if (q.blocking && facing(q, p, 1.2) && guardContact) {
        const shield = shieldPose(q),
          parry = this.time - q.blockAt < 0.25;
        q.stamina = Math.max(0, q.stamina - (parry ? 5 : 20 + a.charge * 13));
        this.stopAttack(p);
        if (parry) {
          p.guardUntil = this.time + 0.6;
          q.stamina = Math.min(100, q.stamina + 8);
        }
        if (q.stamina <= 0) {
          q.blocking = false;
          q.guardUntil = this.time + 1.2;
        }
        this.emit(parry ? "parry" : "block", {
          owner: q.id,
          x: shield.x,
          y: shield.y,
          z: shield.z,
        });
        return;
      }
      if (q.attack?.releasedAt != null && q.attack.stoppedAt == null) {
        const other = bladePose(q, this.time);
        if (
          segmentDistance(now.handle, now.tip, other.handle, other.tip) < 0.16
        ) {
          this.stopAttack(p);
          this.stopAttack(q);
          this.emit("clash", {
            x: (now.tip.x + other.tip.x) / 2,
            y: (now.tip.y + other.tip.y) / 2,
            z: (now.tip.z + other.tip.z) / 2,
          });
          return;
        }
      }
      a.hits.add(q.id);
      const damage = Math.round(w.damage + (w.heavy - w.damage) * a.charge);
      this.hurt(q, damage, p, 1.4);
      if (a.charge > 0.8 && q.health < 50 && q.alive)
        this.knockdown(
          q,
          1.7,
          V(-Math.sin(p.yaw) * 3, 2, -Math.cos(p.yaw) * 3),
        );
      if (a.hits.size >= (p.weapon === "greatsword" ? 3 : 1)) return;
    }
  }
  finish(team) {
    if (this.phase !== "active") return;
    this.phase = "finished";
    this.winner = team;
    this.endsAt = this.time + 10;
    this.projectiles = [];
    for (const p of this.players.values()) {
      p.attack = null;
      p.blocking = false;
      p.speed = 0;
      p.input = {};
      p.body.velocity.setZero();
      this.release(p, false);
    }
    this.emit("victory", { team });
  }
  step(dt) {
    for (const p of this.players.values()) {
      if (p.rag) {
        const b = p.rag[0];
        p.x = b.position.x;
        p.y = Math.max(-10, b.position.y - 0.9);
        p.z = b.position.z;
        if (p.grab) {
          this.release(p, false);
        }
        if (p.alive && this.time > p.downUntil && !p.grabbedBy) this.recover(p);
        continue;
      }
      if (!p.alive) continue;
      if (p.bot) this.bot(p);
      else if (this.time - p.lastInput > 0.5) {
        p.input = {};
        p.blocking = false;
        p.guardHeld = false;
        if (p.attack?.releasedAt == null) this.releaseAttack(p);
      }
      if (
        p.attack?.releasedAt == null &&
        p.attack &&
        this.time - p.attack.startedAt > 1.4
      )
        this.releaseAttack(p);
      if (p.attack && this.time > p.attack.until) p.attack = null;
      if (!p.bot && p.guardHeld && !p.blocking) this.block(p, true);
      p.x = p.body.position.x;
      p.y = p.body.position.y - 0.86;
      p.z = p.body.position.z;
      const f = p.input.forward || 0,
        s = p.input.strafe || 0,
        l = Math.max(1, Math.hypot(f, s)),
        moving = Math.hypot(f, s) > 0.1,
        sprint =
          !!p.input.sprint &&
          moving &&
          p.stamina > 5 &&
          !p.attack &&
          !p.blocking;
      p.sprint = sprint;
      if (sprint) {
        p.stamina = Math.max(0, p.stamina - 18 * dt);
        p.regenAt = this.time + 0.6;
      } else if (this.time > p.regenAt)
        p.stamina = Math.min(100, p.stamina + 17 * dt);
      p.mana = Math.min(100, p.mana + 9 * dt);
      let speed = p.blocking ? 2 : p.attack ? 2.6 : sprint ? 6.5 : 4.2;
      if (p.guardUntil > this.time) speed = 0;
      p.body.velocity.x +=
        (((-Math.sin(p.yaw) * f + Math.cos(p.yaw) * s) / l) * speed -
          p.body.velocity.x) *
        (1 - Math.exp(-14 * dt));
      p.body.velocity.z +=
        (((-Math.cos(p.yaw) * f - Math.sin(p.yaw) * s) / l) * speed -
          p.body.velocity.z) *
        (1 - Math.exp(-14 * dt));
      p.body.quaternion.setFromEuler(0, p.yaw, 0);
      p.speed = Math.hypot(p.body.velocity.x, p.body.velocity.z);
      this.collisionAttack(p, dt);
      if (p.grab) {
        const g = p.grab;
        g.anchor.position.set(
          p.x - Math.sin(p.yaw) * 1.05,
          p.y + 1.45,
          p.z - Math.cos(p.yaw) * 1.05,
        );
        g.anchor.velocity.setZero();
      }
      if (p.y < -15 || Math.abs(p.x) > 45 || Math.abs(p.z) > 53)
        this.hurt(p, 999, null);
    }
    for (const b of this.projectiles) {
      const p = this.players.get(b.owner);
      if (!p) continue;
      const next = {
          x: b.x + b.dx * 18 * dt,
          y: b.y + b.dy * 18 * dt,
          z: b.z + b.dz * 18 * dt,
        },
        ray = new C.RaycastResult();
      this.world.raycastClosest(
        V(b.x, b.y, b.z),
        V(next.x, next.y, next.z),
        { collisionFilterMask: WORLD },
        ray,
      );
      const victim = [...this.players.values()].find(
        (q) =>
          q.alive &&
          q.team !== p.team &&
          Math.hypot(q.x - next.x, q.y + 1 - next.y, q.z - next.z) < 0.65,
      );
      Object.assign(b, next);
      if (victim || ray.hasHit) {
        for (const q of this.players.values())
          if (
            q.alive &&
            q.team !== p.team &&
            Math.hypot(q.x - b.x, q.y + 1 - b.y, q.z - b.z) < 3.2
          ) {
            this.hurt(q, q.blocking && facing(q, p) ? 18 : 35, p);
            if (q.alive)
              this.knockdown(q, 2, V((q.x - b.x) * 3, 3, (q.z - b.z) * 3));
          }
        b.until = 0;
        this.emit("fireburst", { x: b.x, y: b.y, z: b.z });
      }
    }
    this.projectiles = this.projectiles.filter((b) => b.until > this.time);
    this.world.step(dt);
    for (const p of this.players.values()) p.grounded = false;
    for (const c of this.world.contacts) {
      for (const p of this.players.values())
        if (
          !p.rag &&
          ((c.bi === p.body && c.ni.y < -0.5) ||
            (c.bj === p.body && c.ni.y > 0.5))
        )
          p.grounded = true;
    }
    for (const b of this.world.bodies)
      if (b.mass) {
        const l = b.velocity.length();
        if (l > 28) b.velocity.scale(28 / l, b.velocity);
        const a = b.angularVelocity.length();
        if (a > 22) b.angularVelocity.scale(22 / a, b.angularVelocity);
      }
  }
  tick(dt = 1 / 30) {
    this.time += dt;
    if (this.phase === "countdown") {
      if (this.time < this.startsAt) return;
      this.phase = "active";
    }
    if (this.phase === "finished") {
      if (this.time > this.endsAt) this.reset();
      return;
    }
    this.remaining -= dt;
    for (const p of this.players.values())
      if (!p.alive && this.time > p.respawnAt) {
        if (p.grabbedBy) {
          const o = this.players.get(p.grabbedBy);
          if (o) this.release(o, false);
        }
        if (p.rag) {
          for (const j of p.ragJoints) this.world.removeConstraint(j);
          for (const b of p.rag) this.world.removeBody(b);
        } else this.world.removeBody(p.body);
        this.spawn(p);
      }
    this.step(dt / 2);
    this.step(dt / 2);
    if (this.score.blue >= 75 || this.score.red >= 75 || this.remaining <= 0)
      this.finish(
        this.score.blue === this.score.red
          ? "draw"
          : this.score.blue > this.score.red
            ? "blue"
            : "red",
      );
  }
  snapshot() {
    return {
      code: this.code,
      time: this.time,
      phase: this.phase,
      round: this.round,
      mapName: this.map.name,
      remaining: this.remaining,
      startsIn: Math.max(0, this.startsAt - this.time),
      resetIn: Math.max(0, (this.endsAt || 0) - this.time),
      score: this.score,
      winner: this.winner,
      projectiles: this.projectiles,
      players: [...this.players.values()].map((p) => ({
        id: p.id,
        name: p.name,
        team: p.team,
        bot: p.bot,
        weapon: p.weapon,
        x: p.x,
        y: p.y,
        z: p.z,
        yaw: p.yaw,
        pitch: p.pitch,
        health: p.health,
        stamina: p.stamina,
        mana: p.mana,
        alive: p.alive,
        blocking: p.blocking,
        guardUntil: p.guardUntil,
        attack: p.attack
          ? {
              startedAt: p.attack.startedAt,
              releasedAt: p.attack.releasedAt,
              style: p.attack.style,
              charge: p.attack.charge,
              stoppedAt: p.attack.stoppedAt,
              until: p.attack.until,
            }
          : null,
        spell: p.spell,
        spellReady: p.spellReady,
        castAt: p.castAt,
        hitAt: p.hitAt,
        speed: p.speed,
        sprint: p.sprint,
        grounded: p.grounded,
        kills: p.kills,
        deaths: p.deaths,
        rag: p.rag?.map(pack) || null,
        respawnIn: Math.max(0, (p.respawnAt || 0) - this.time),
        grabbing: !!p.grab,
        grabbedBy: p.grabbedBy,
      })),
    };
  }
}
