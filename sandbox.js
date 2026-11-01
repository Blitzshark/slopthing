import * as C from "cannon-es";
import { randomUUID } from "node:crypto";
import { ITEMS, AVATARS } from "./public/catalog.js";
import { MAPS, makeMap, randomSource } from "./public/world.js";
const WORLD = 1,
  ITEM = 2,
  PLAYER = 4,
  ANCHOR = 8,
  MAX_ITEMS = 48,
  MAX_PLAYERS = 8;
const vec = (x = 0, y = 0, z = 0) => new C.Vec3(x, y, z);
const finite = (n, d = 0) => (Number.isFinite(Number(n)) ? Number(n) : d);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const packed = (b) =>
  [
    b.position.x,
    b.position.y,
    b.position.z,
    b.quaternion.x,
    b.quaternion.y,
    b.quaternion.z,
    b.quaternion.w,
  ].map((n) => Math.round(n * 1000) / 1000);
export class Sandbox {
  constructor(code, { seed = Math.floor(Math.random() * 1e9), map } = {}) {
    this.code = code;
    this.seed = seed;
    this.random = randomSource(seed);
    this.players = new Map();
    this.items = new Map();
    this.events = [];
    this.sequence = 0;
    this.time = 0;
    this.wave = 0;
    this.bodyOwners = new Map();
    this.mapId =
      map && MAPS.includes(map)
        ? map
        : MAPS[Math.floor(this.random() * MAPS.length)];
    this.newMap(this.mapId);
  }
  emit(type, data = {}) {
    this.events.push({ type, ...data, id: ++this.sequence, time: this.time });
    if (this.events.length > 150) this.events.shift();
  }
  newMap(id) {
    for (const p of this.players.values()) {
      this.release(p, false);
      p.possessed = null;
    }
    this.mapId = id;
    this.mapChangedAt = this.time;
    this.seed = (this.seed + 7919) >>> 0;
    this.map = makeMap(id, this.seed);
    this.world = new C.World({
      gravity: vec(0, this.map.gravity, 0),
      allowSleep: true,
    });
    this.world.broadphase = new C.SAPBroadphase(this.world);
    this.world.solver.iterations = 10;
    this.world.defaultContactMaterial.friction = 0.38;
    this.world.defaultContactMaterial.restitution = 0.18;
    this.world.defaultContactMaterial.contactEquationStiffness = 1e7;
    this.world.defaultContactMaterial.contactEquationRelaxation = 4;
    this.items.clear();
    this.bodyOwners.clear();
    this.impactAt = new Map();
    for (const b of this.map.boxes) {
      if (b.tag === "water") continue;
      const body = new C.Body({
        mass: 0,
        shape: new C.Box(vec(b.w / 2, b.h / 2, b.d / 2)),
        position: vec(b.x, b.y, b.z),
        collisionFilterGroup: WORLD,
      });
      body.quaternion.setFromEuler(b.rx, b.ry, b.rz);
      this.world.addBody(body);
    }
    const s = this.map.swing;
    this.swingAnchor = new C.Body({
      mass: 0,
      position: vec(s.x, s.y, s.z),
      collisionFilterMask: 0,
    });
    this.swing = new C.Body({
      mass: 35,
      shape: new C.Sphere(1.05),
      position: vec(s.x + 2, s.y - s.length, s.z),
      linearDamping: 0.005,
      angularDamping: 0.02,
      collisionFilterGroup: ITEM,
    });
    this.world.addBody(this.swingAnchor);
    this.world.addBody(this.swing);
    this.world.addConstraint(
      new C.DistanceConstraint(this.swingAnchor, this.swing, s.length, 1e5),
    );
    this.swing.velocity.set(0, 0, 5);
    for (const p of this.players.values()) this.createAvatar(p);
    this.nextMapAt = this.time + 240;
    this.nextWaveAt = this.time + 80;
    this.wave = 0;
    this.spawnWave();
    this.emit("map", { map: id, seed: this.seed });
  }
  nextMap() {
    const options = MAPS.filter((id) => id !== this.mapId);
    this.newMap(options[Math.floor(this.random() * options.length)]);
  }
  createAvatar(p) {
    p.parts = [];
    p.joints = [];
    p.input = {};
    p.lastInput = this.time;
    p.yaw = 0;
    p.pitch = 0;
    p.ragdollUntil = 0;
    p.manualRagdoll = false;
    p.possessed = null;
    p.grab = null;
    p.grabbedBy = null;
    p.cooldown = 0;
    p.nextJump = 0;
    p.nextPush = 0;
    const x = (this.random() - 0.5) * 3,
      z = this.map.spawn.z + (this.random() - 0.5) * 2;
    p.main = new C.Body({
      mass: 9,
      shape: new C.Box(vec(0.43, 0.45, 0.37)),
      position: vec(x, 1.3, z),
      linearDamping: 0.12,
      angularDamping: 0.3,
      collisionFilterGroup: PLAYER,
      collisionFilterMask: WORLD | ITEM | PLAYER,
      fixedRotation: true,
    });
    p.main.updateMassProperties();
    p.parts.push(p.main);
    this.world.addBody(p.main);
    this.bodyOwners.set(p.main.id, p);
    for (const [x, y, z, r, mass] of [
      [-0.6, 0.05, 0, 0.17, 0.35],
      [0.6, 0.05, 0, 0.17, 0.35],
      [-0.24, -0.5, 0.1, 0.2, 0.6],
      [0.24, -0.5, 0.1, 0.2, 0.6],
    ]) {
      const limb = new C.Body({
        mass,
        shape: new C.Sphere(r),
        position: p.main.position.vadd(vec(x, y, z)),
        linearDamping: 0.2,
        angularDamping: 0.25,
        collisionFilterGroup: PLAYER,
        collisionFilterMask: WORLD | ITEM | PLAYER,
      });
      limb.home = vec(x, y, z);
      const joint = new C.PointToPointConstraint(
        p.main,
        vec(x * 0.78, y * 0.8, z),
        limb,
        vec(),
        1800,
      );
      joint.collideConnected = false;
      p.parts.push(limb);
      p.joints.push(joint);
      this.world.addBody(limb);
      this.world.addConstraint(joint);
      this.bodyOwners.set(limb.id, p);
    }
    const onImpact = (e) => {
      if (this.bodyOwners.get(e.body.id) === p) return;
      if (p.possessed || this.time < (p.safeUntil || 0)) return;
      const speed = Math.abs(e.contact.getImpactVelocityAlongNormal());
      if (
        speed > (e.body.mass >= 15 ? 4.5 : e.body.mass >= 2 ? 7.5 : 11) &&
        !(e.body.mass === 0 && speed < 14)
      ) {
        this.ragdoll(p, 4);
        if (this.time > (p.hitAt || 0) + 0.3) {
          p.hitAt = this.time;
          this.emit("impact", {
            x: p.main.position.x,
            y: p.main.position.y,
            z: p.main.position.z,
            power: Math.min(20, speed),
          });
        }
      }
    };
    for (const b of p.parts) b.addEventListener("collide", onImpact);
    p.safeUntil = this.time + 1;
  }
  join(id, name, avatar) {
    if (this.players.size >= MAX_PLAYERS) throw Error("This sandbox is full.");
    const p = {
      id,
      name:
        String(name || "Player")
          .replace(/[^a-zA-Z0-9 _-]/g, "")
          .slice(0, 18) || "Player",
      avatar: AVATARS[avatar] ? avatar : "blob_bird",
      color: Object.keys(AVATARS).indexOf(avatar),
      joinedAt: this.time,
    };
    this.players.set(id, p);
    this.createAvatar(p);
    this.emit("join", { name: p.name });
    return p;
  }
  leave(id) {
    const p = this.players.get(id);
    if (!p) return;
    for (const q of this.players.values())
      if (q.grab?.body === p.main) this.release(q, false);
    this.release(p, false);
    this.eject(p);
    for (const j of p.joints) this.world.removeConstraint(j);
    for (const b of p.parts) {
      this.world.removeBody(b);
      this.bodyOwners.delete(b.id);
    }
    this.players.delete(id);
  }
  input(p, m) {
    if (!p) return;
    p.input = {
      forward: clamp(finite(m.forward), -1, 1),
      strafe: clamp(finite(m.strafe), -1, 1),
      sprint: !!m.sprint,
    };
    p.yaw = clamp(finite(m.yaw, p.yaw), -1e6, 1e6);
    p.pitch = clamp(finite(m.pitch, p.pitch), -1.2, 1.2);
    p.lastInput = this.time;
  }
  controlled(p) {
    return p.possessed ? this.items.get(p.possessed)?.body || p.main : p.main;
  }
  spawnItem(asset, position, { temporary = false } = {}) {
    if (!ITEMS[asset] || this.items.size >= MAX_ITEMS + 12) return null;
    const d = ITEMS[asset],
      id = randomUUID(),
      s = d.size,
      body = new C.Body({
        mass: d.mass,
        position: vec(position.x, position.y, position.z),
        linearDamping: 0.12,
        angularDamping: 0.18,
        collisionFilterGroup: ITEM,
        collisionFilterMask: WORLD | ITEM | PLAYER,
        allowSleep: true,
        sleepSpeedLimit: 0.17,
        sleepTimeLimit: 1,
      });
    if (d.round) body.addShape(new C.Sphere(Math.max(...s) * 0.47));
    else if (asset === "coin") {
      const q = new C.Quaternion();
      q.setFromEuler(Math.PI / 2, 0, 0);
      body.addShape(new C.Cylinder(s[0] / 2, s[0] / 2, s[2], 16), vec(), q);
    } else body.addShape(new C.Box(vec(s[0] / 2, s[1] / 2, s[2] / 2)));
    body.quaternion.setFromEuler(0, this.random() * Math.PI * 2, 0);
    const item = {
      id,
      asset,
      body,
      owner: null,
      grabbedBy: null,
      bornAt: this.time,
      until: temporary ? this.time + 12 : Infinity,
      padAt: 0,
    };
    body.itemId = id;
    body.addEventListener("collide", (e) => {
      const speed = Math.abs(e.contact.getImpactVelocityAlongNormal());
      if (speed > 7 && this.time > (this.impactAt.get(id) || 0) + 0.65) {
        this.impactAt.set(id, this.time);
        if (this.events.filter((e) => e.type === "impact").length < 12)
          this.emit("impact", {
            x: body.position.x,
            y: body.position.y,
            z: body.position.z,
            power: Math.min(18, speed),
          });
      }
    });
    this.world.addBody(body);
    this.items.set(id, item);
    return item;
  }
  spawnWave() {
    for (const p of this.players.values()) {
      this.release(p, false);
      this.eject(p);
    }
    for (const o of this.items.values()) this.world.removeBody(o.body);
    this.items.clear();
    this.impactAt.clear();
    this.wave++;
    const keys = Object.keys(ITEMS);
    for (let i = keys.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [keys[i], keys[j]] = [keys[j], keys[i]];
    }
    for (let i = 0; i < 42; i++) {
      const spot = this.map.spawns[i % this.map.spawns.length],
        asset =
          i < (this.wave === 1 ? keys.length : 12)
            ? keys[i]
            : keys[Math.floor(this.random() * keys.length)],
        d = ITEMS[asset];
      this.spawnItem(asset, {
        x: spot[0] + (this.random() - 0.5) * 4,
        y: 3 + Math.max(...d.size) / 2 + (i % 3) * 1.6,
        z: spot[1] + (this.random() - 0.5) * 4,
      });
    }
    this.nextWaveAt = this.time + 80;
    this.emit("wave", { wave: this.wave });
  }
  ragdoll(p, seconds = 4) {
    if (p.possessed) {
      const b = this.controlled(p);
      b.angularVelocity.set(
        (this.random() - 0.5) * 10,
        5,
        (this.random() - 0.5) * 10,
      );
      return;
    }
    p.ragdollUntil = Math.max(p.ragdollUntil, this.time + seconds);
    p.main.fixedRotation = false;
    p.main.updateMassProperties();
    p.main.angularVelocity.set(
      (this.random() - 0.5) * 7,
      (this.random() - 0.5) * 5,
      (this.random() - 0.5) * 7,
    );
    p.main.wakeUp();
  }
  getUp(p) {
    if (p.grabbedBy) return false;
    p.manualRagdoll = false;
    p.ragdollUntil = 0;
    p.main.fixedRotation = true;
    p.main.angularVelocity.setZero();
    p.main.quaternion.setFromEuler(0, p.yaw, 0);
    p.main.position.y += 0.28;
    p.main.updateMassProperties();
    p.main.wakeUp();
    return true;
  }
  eject(p) {
    if (!p.possessed) return;
    const o = this.items.get(p.possessed);
    if (o) {
      o.owner = null;
      const pos = o.body.position;
      p.main.position.set(
        pos.x + Math.max(...ITEMS[o.asset].size) / 2 + 1,
        Math.max(1, pos.y + 1),
        pos.z,
      );
      p.main.velocity.copy(o.body.velocity);
    }
    p.possessed = null;
    for (const b of p.parts)
      if (!this.world.bodies.includes(b)) this.world.addBody(b);
    for (const j of p.joints)
      if (!this.world.constraints.includes(j)) this.world.addConstraint(j);
    for (let i = 1; i < p.parts.length; i++) {
      p.parts[i].position.copy(p.main.position.vadd(p.parts[i].home));
      p.parts[i].velocity.copy(p.main.velocity);
    }
    this.getUp(p);
    p.safeUntil = this.time + 1;
    this.emit("possess", {
      owner: p.id,
      x: p.main.position.x,
      y: p.main.position.y,
      z: p.main.position.z,
    });
  }
  target(p, m, maxDistance = 6) {
    let body, item, player;
    if (m.targetType === "player") {
      player = this.players.get(m.target);
      if (!player || player === p || player.possessed) return null;
      body = player.main;
    } else {
      item = this.items.get(m.target);
      if (!item || item.owner || (item.grabbedBy && item.grabbedBy !== p.id))
        return null;
      body = item.body;
    }
    const origin = this.controlled(p).position,
      diff = body.position.vsub(origin);
    if (diff.length() > maxDistance) return null;
    const forward = vec(-Math.sin(p.yaw), 0, -Math.cos(p.yaw));
    const flat = vec(diff.x, 0, diff.z);
    if (flat.length() > 1 && forward.dot(flat.unit()) < 0.15) return null;
    const ray = new C.RaycastResult();
    this.world.raycastClosest(
      origin.vadd(vec(0, 0.5, 0)),
      body.position,
      { collisionFilterMask: WORLD, skipBackfaces: true },
      ray,
    );
    if (ray.hasHit && ray.distance < diff.length() - 0.5) return null;
    return { body, item, player };
  }
  possess(p, m) {
    if (p.possessed) {
      this.eject(p);
      return true;
    }
    const t = this.target(p, m);
    if (!t?.item) return false;
    this.release(p, false);
    if (t.item.grabbedBy) return false;
    p.possessed = t.item.id;
    t.item.owner = p.id;
    for (const q of this.players.values())
      if (q.grab?.body === p.main) this.release(q, false);
    for (const j of p.joints) this.world.removeConstraint(j);
    for (const b of p.parts) this.world.removeBody(b);
    p.manualRagdoll = false;
    this.emit("possess", {
      owner: p.id,
      x: t.body.position.x,
      y: t.body.position.y,
      z: t.body.position.z,
    });
    return true;
  }
  grab(p, m) {
    if (p.grab) {
      this.release(p, false);
      return true;
    }
    const t = this.target(p, m, 5.5);
    if (!t || t.player?.grabbedBy || t.item?.grabbedBy) return false;
    if (t.player) {
      this.ragdoll(t.player, 5);
      t.player.grabbedBy = p.id;
    } else t.item.grabbedBy = p.id;
    const anchor = new C.Body({
      mass: 0,
      type: C.Body.KINEMATIC,
      position: t.body.position.clone(),
      collisionFilterGroup: ANCHOR,
      collisionFilterMask: 0,
    });
    this.world.addBody(anchor);
    const constraint = new C.PointToPointConstraint(
      anchor,
      vec(),
      t.body,
      vec(),
      2500,
    );
    constraint.collideConnected = false;
    this.world.addConstraint(constraint);
    p.grab = {
      body: t.body,
      item: t.item,
      player: t.player,
      anchor,
      constraint,
    };
    t.body.wakeUp();
    return true;
  }
  release(p, throwing) {
    const g = p.grab;
    if (!g) return;
    p.grab = null;
    this.world.removeConstraint(g.constraint);
    this.world.removeBody(g.anchor);
    if (g.item) g.item.grabbedBy = null;
    if (g.player) {
      g.player.grabbedBy = null;
      this.ragdoll(g.player, 5);
    }
    if (throwing) {
      const speed = g.player ? 13 : 16;
      g.body.velocity.set(
        -Math.sin(p.yaw) * Math.cos(p.pitch) * speed,
        Math.sin(p.pitch) * speed + 5,
        -Math.cos(p.yaw) * Math.cos(p.pitch) * speed,
      );
      g.body.angularVelocity.set(5, 8, -3);
      g.body.wakeUp();
      this.emit("throw", {
        owner: p.id,
        x: g.body.position.x,
        y: g.body.position.y,
        z: g.body.position.z,
      });
    }
  }
  blast(position, force, owner) {
    for (const o of [...this.items.values(), ...this.players.values()].map(
      (o) =>
        o.body
          ? { body: o.body, player: null }
          : { body: this.controlled(o), player: o },
    )) {
      const diff = o.body.position.vsub(position),
        d = diff.length();
      if (d < 0.1 || d > 9) continue;
      diff.scale(((1 - d / 9) * force * o.body.mass) / d, diff);
      diff.y += o.body.mass * 4;
      o.body.applyImpulse(diff);
      o.body.wakeUp();
      if (o.player && o.player.id !== owner) this.ragdoll(o.player, 4);
    }
    this.emit("burst", {
      x: position.x,
      y: position.y,
      z: position.z,
      power: force,
    });
  }
  power(p) {
    if (!p.possessed || p.cooldown > this.time) return false;
    const o = this.items.get(p.possessed);
    if (!o) return false;
    const b = o.body,
      d = ITEMS[o.asset],
      power = d.power;
    p.cooldown = this.time + 7;
    if (power === "hop" || power === "bounce") {
      b.velocity.y = power === "bounce" ? 15 : 12;
      this.blast(b.position, 6, p.id);
    } else if (power === "float") {
      p.floatUntil = this.time + 4;
      b.velocity.y = 8;
      this.emit("float", { x: b.position.x, y: b.position.y, z: b.position.z });
    } else if (power === "spin") {
      b.angularVelocity.set(0, 20, 8);
      b.velocity.x -= Math.sin(p.yaw) * 13;
      b.velocity.z -= Math.cos(p.yaw) * 13;
      this.emit("burst", {
        x: b.position.x,
        y: b.position.y,
        z: b.position.z,
        power: 6,
      });
    } else if (power === "confetti") {
      for (let i = 0; i < 8; i++) {
        const coin = this.spawnItem(
          "coin",
          { x: b.position.x, y: b.position.y + 1.4, z: b.position.z },
          { temporary: true },
        );
        if (coin)
          coin.body.velocity.set(
            (this.random() - 0.5) * 10,
            8 + this.random() * 5,
            (this.random() - 0.5) * 10,
          );
      }
      this.emit("coins", { x: b.position.x, y: b.position.y, z: b.position.z });
    } else if (power === "cannon") {
      const pos = b.position.vadd(
        vec(-Math.sin(p.yaw) * 3.2, 1, -Math.cos(p.yaw) * 3.2),
      );
      this.blast(pos, 19, p.id);
      b.applyImpulse(
        vec(
          Math.sin(p.yaw) * b.mass * 3,
          2 * b.mass,
          Math.cos(p.yaw) * b.mass * 3,
        ),
      );
    } else this.blast(b.position, 14, p.id);
    return true;
  }
  action(p, m) {
    if (!p) return false;
    if (m.action === "possess") return this.possess(p, m);
    if (m.action === "grab") return this.grab(p, m);
    if (m.action === "release") {
      this.release(p, false);
      return true;
    }
    if (m.action === "throw") {
      if (p.grab) this.release(p, true);
      else if (p.nextPush <= this.time) {
        const t = this.target(p, m, 5);
        if (t) {
          if (t.player) this.ragdoll(t.player, 4);
          t.body.applyImpulse(
            vec(
              -Math.sin(p.yaw) * t.body.mass * 9,
              t.body.mass * 4,
              -Math.cos(p.yaw) * t.body.mass * 9,
            ),
          );
          t.body.wakeUp();
          p.nextPush = this.time + 0.65;
          this.emit("throw", {
            x: t.body.position.x,
            y: t.body.position.y,
            z: t.body.position.z,
          });
        }
      }
      return true;
    }
    if (m.action === "power") return this.power(p);
    if (m.action === "ragdoll") {
      if (p.possessed) {
        this.ragdoll(p);
        return true;
      }
      if (p.ragdollUntil > this.time || p.manualRagdoll) return this.getUp(p);
      p.manualRagdoll = true;
      this.ragdoll(p, 1);
      return true;
    }
    if (m.action === "jump" && p.nextJump < this.time) {
      const b = this.controlled(p);
      if (p.grounded || p.manualRagdoll) {
        b.velocity.y = Math.max(b.velocity.y, p.manualRagdoll ? 5 : 8.5);
        if (p.manualRagdoll) b.angularVelocity.set(5, 7, 3);
        p.nextJump = this.time + 0.6;
        return true;
      }
    }
    if (m.action === "home") {
      for (const q of this.players.values())
        if (q.grab?.player === p) this.release(q, false);
      this.release(p, false);
      this.eject(p);
      p.main.position.set(0, 2, this.map.spawn.z);
      p.main.velocity.setZero();
      for (let i = 1; i < p.parts.length; i++) {
        p.parts[i].position.copy(p.main.position.vadd(p.parts[i].home));
        p.parts[i].velocity.setZero();
      }
      this.getUp(p);
      p.safeUntil = this.time + 1;
      this.emit("respawn", { x: 0, y: 1, z: this.map.spawn.z });
      return true;
    }
    if (
      m.action === "map" &&
      [...this.players.keys()][0] === p.id &&
      this.time > (this.mapChangedAt || 0) + 15
    ) {
      this.mapChangedAt = this.time;
      this.nextMap();
      return true;
    }
    return false;
  }
  step(dt) {
    for (const p of this.players.values()) {
      const b = this.controlled(p);
      if (this.time - p.lastInput > 0.4) p.input = {};
      const rag =
        !p.possessed &&
        (p.manualRagdoll || p.ragdollUntil > this.time || p.grabbedBy);
      if (!rag && !p.possessed && !p.main.fixedRotation) this.getUp(p);
      const f = p.input.forward || 0,
        s = p.input.strafe || 0,
        l = Math.max(1, Math.hypot(f, s)),
        speed = p.possessed
          ? p.input.sprint
            ? 9
            : 6.5
          : p.input.sprint
            ? 8
            : 5.2,
        dx = ((-Math.sin(p.yaw) * f + Math.cos(p.yaw) * s) / l) * speed,
        dz = ((-Math.cos(p.yaw) * f - Math.sin(p.yaw) * s) / l) * speed,
        rate = rag ? 1.5 : 9,
        blend = 1 - Math.exp(-rate * dt);
      if (!p.grabbedBy) {
        b.velocity.x += (dx - b.velocity.x) * blend;
        b.velocity.z += (dz - b.velocity.z) * blend;
      }
      if (!rag && !p.possessed) {
        b.quaternion.setFromEuler(0, p.yaw, 0);
        b.angularVelocity.setZero();
        for (const limb of p.parts.slice(1)) {
          const local = limb.home.clone();
          if (Math.hypot(dx, dz) > 1 && local.y < -0.2)
            local.z +=
              Math.sin(this.time * 12 + (local.x > 0 ? Math.PI : 0)) * 0.14;
          const desired = b.quaternion.vmult(local).vadd(b.position),
            delta = desired.vsub(limb.position);
          limb.applyForce(
            delta.scale(75).vsub(limb.velocity.vsub(b.velocity).scale(3)),
          );
        }
      }
      if (p.floatUntil > this.time && p.possessed)
        b.applyForce(vec(0, -this.map.gravity * b.mass * 0.88, 0));
      if (Math.hypot(dx, dz) > 0.1) b.wakeUp();
      if (p.grab) {
        const g = p.grab,
          pos = b.position.vadd(
            vec(
              -Math.sin(p.yaw) * 3,
              1.2 + Math.sin(p.pitch) * 2.5,
              -Math.cos(p.yaw) * 3,
            ),
          );
        g.anchor.position.copy(pos);
        g.anchor.velocity.setZero();
        g.body.wakeUp();
      }
      if (
        b.position.y < -25 ||
        Math.abs(b.position.x) > 95 ||
        Math.abs(b.position.z) > 95
      )
        this.action(p, { action: "home" });
    }
    for (const o of this.items.values()) {
      const b = o.body;
      if (b.position.y < -30 && !o.owner) {
        o.until = 0;
        continue;
      }
      for (const pad of this.map.pads)
        if (
          this.time > o.padAt &&
          Math.hypot(b.position.x - pad.x, b.position.z - pad.z) < pad.r &&
          b.position.y - pad.y < Math.max(...ITEMS[o.asset].size) / 2 + 0.5 &&
          b.position.y > pad.y - 0.2
        ) {
          b.velocity.y = pad.kind === "launch" ? 17 : 13;
          b.angularVelocity.x += 3;
          o.padAt = this.time + 1.5;
          b.wakeUp();
          this.emit("launch", { x: pad.x, y: pad.y, z: pad.z });
        }
    }
    for (const p of this.players.values()) {
      const b = this.controlled(p);
      for (const pad of this.map.pads)
        if (
          this.time > (p.padAt || 0) &&
          Math.hypot(b.position.x - pad.x, b.position.z - pad.z) < pad.r &&
          b.position.y - pad.y < 1.5 &&
          b.position.y > pad.y - 0.2
        ) {
          b.velocity.y = 17;
          p.padAt = this.time + 1.4;
          if (!p.possessed) this.ragdoll(p, 3);
          this.emit("launch", { x: pad.x, y: pad.y, z: pad.z });
        }
    }
    this.world.step(dt);
    for (const p of this.players.values()) p.grounded = false;
    for (const c of this.world.contacts) {
      const a = this.bodyOwners.get(c.bi.id),
        b = this.bodyOwners.get(c.bj.id);
      if (a && c.ni.y < -0.5) a.grounded = true;
      if (b && c.ni.y > 0.5) b.grounded = true;
      for (const p of this.players.values())
        if (p.possessed) {
          const o = this.items.get(p.possessed);
          if (
            o &&
            ((c.bi === o.body && c.ni.y < -0.5) ||
              (c.bj === o.body && c.ni.y > 0.5))
          )
            p.grounded = true;
        }
    }
    for (const b of this.world.bodies)
      if (b.mass) {
        const speed = b.velocity.length();
        if (speed > 36) b.velocity.scale(36 / speed, b.velocity);
        const spin = b.angularVelocity.length();
        if (spin > 28) b.angularVelocity.scale(28 / spin, b.angularVelocity);
      }
    for (const [id, o] of this.items)
      if (o.until < this.time) {
        for (const p of this.players.values())
          if (p.grab?.item === o) this.release(p, false);
        if (o.owner) {
          const p = this.players.get(o.owner);
          if (p) this.eject(p);
        }
        this.world.removeBody(o.body);
        this.items.delete(id);
      }
  }
  tick(dt = 1 / 30) {
    this.time += dt;
    if (this.time >= this.nextMapAt) {
      this.nextMap();
      return;
    }
    if (this.time >= this.nextWaveAt) this.spawnWave();
    this.step(dt / 2);
    this.step(dt / 2);
  }
  snapshot() {
    return {
      code: this.code,
      time: this.time,
      mapId: this.mapId,
      mapName: this.map.name,
      seed: this.seed,
      wave: this.wave,
      nextWaveIn: Math.max(0, this.nextWaveAt - this.time),
      nextMapIn: Math.max(0, this.nextMapAt - this.time),
      mapCanChangeIn: Math.max(0, (this.mapChangedAt || 0) + 15 - this.time),
      swing: packed(this.swing),
      players: [...this.players.values()].map((p) => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        parts: p.parts.map(packed),
        possessed: p.possessed,
        ragdoll: p.manualRagdoll || p.ragdollUntil > this.time || !!p.grabbedBy,
        yaw: p.yaw,
        pitch: p.pitch,
        grounded: p.grounded,
        speed: Math.hypot(
          this.controlled(p).velocity.x,
          this.controlled(p).velocity.z,
        ),
        holding: !!p.grab,
        cooldown: Math.max(0, p.cooldown - this.time),
      })),
      items: [...this.items.values()].map((o) => ({
        id: o.id,
        asset: o.asset,
        pose: packed(o.body),
        owner: o.owner,
        grabbedBy: o.grabbedBy,
        bornAt: o.bornAt,
      })),
    };
  }
}
