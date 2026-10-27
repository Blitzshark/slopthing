import * as C from "cannon-es";
import { randomUUID } from "node:crypto";
import {
  HOUSES,
  cachedDecorations,
  SOLID_WALLS,
  terrainHeight,
  canStand,
  CHUNK_SIZE,
  RAGDOLL_PARTS,
  SANDBOX,
  inSandbox,
  PROP_TYPES,
} from "./public/shared.js";
import { PROPS } from "./public/catalog.js";
const v = (x = 0, y = 0, z = 0) => new C.Vec3(x, y, z);
const pose = (b) => ({
  position: [b.position.x, b.position.y, b.position.z],
  quaternion: [b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w],
});
export function sandboxPhysics() {
  const world = new C.World({ gravity: v(0, -18, 0) });
  world.broadphase = new C.SAPBroadphase(world);
  world.allowSleep = true;
  world.solver.iterations = 12;
  world.defaultContactMaterial.friction = 0.55;
  const carMaterial = new C.Material("tires");
  world.addContactMaterial(
    new C.ContactMaterial(carMaterial, world.defaultMaterial, {
      friction: 0,
      restitution: 0,
    }),
  );
  world.addEventListener("addBody", (e) => {
    if (!e.body.material) e.body.material = world.defaultMaterial;
  });
  const ballMaterial = new C.Material("ball");
  world.addContactMaterial(
    new C.ContactMaterial(ballMaterial, world.defaultMaterial, {
      friction: 0.2,
      restitution: 0.8,
    }),
  );
  let actors = new Map();
  const cars = new Map(),
    props = new Map(),
    ragdolls = new Map(),
    chunks = new Map();
  const floor = new C.Body({ mass: 0, shape: new C.Plane() });
  floor.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  world.addBody(floor);
  for (const wall of SOLID_WALLS) {
    const b = new C.Body({
      mass: 0,
      shape: new C.Box(v(wall.w / 2, wall.h / 2, wall.d / 2)),
      position: v(wall.x, wall.y || wall.h / 2, wall.z),
    });
    world.addBody(b);
  }
  // Fountain and furniture collide with cars and props.
  world.addBody(
    new C.Body({
      mass: 0,
      shape: new C.Cylinder(3.3, 3.3, 1, 16),
      position: v(0, 0.5, 0),
    }),
  );
  function car(x, z, { ai = false, owner = null, color = "#6f927e" } = {}) {
    if (cars.size >= 16) throw Error("Car limit reached.");
    const id = randomUUID(),
      body = new C.Body({
        mass: 850,
        material: carMaterial,
        shape: new C.Box(v(0.95, 0.48, 1.9)),
        position: v(x, terrainHeight(x, z) + 0.85, z),
        linearDamping: 0.15,
        angularDamping: 0.9,
        collisionFilterGroup: 4,
      });
    for (const x of [-0.85, 0.85])
      for (const z of [-1.3, 1.3])
        body.addShape(new C.Sphere(0.4), v(x, -0.4, z));
    body.fixedRotation = true;
    body.updateMassProperties();
    world.addBody(body);
    const c = {
      id,
      body,
      yaw: Math.PI,
      speed: 0,
      driver: null,
      ai,
      owner,
      color,
      target: 1,
      home: { x, z },
      throttle: 0,
      steer: 0,
      health: 100,
      crashAt: 0,
      crashSpeed: 0,
    };
    body.addEventListener("collide", (e) => {
      const impact = Math.abs(e.contact.getImpactVelocityAlongNormal());
      const now = Date.now();
      if (impact > 5 && now - c.crashAt > 350) {
        c.health = Math.max(0, c.health - Math.round((impact - 4) * 1.4));
        c.crashAt = now;
        c.crashSpeed = impact;
        c.crashUntil = now + 350;
        c.body.angularVelocity.setZero();
      }
    });
    cars.set(id, c);
    return c;
  }
  car(5, 23, { color: "#c7a46d" });
  car(-5, 24, { color: "#6f8ca6" });
  car(-8, 38, { color: "#a57669" });
  car(7, 65, { ai: true, color: "#7e9c78" });
  car(SANDBOX.x - 20, SANDBOX.z, { color: "#9b8eb1" });
  car(SANDBOX.x - 15, SANDBOX.z, { color: "#ae795a" });
  function exit(p) {
    const c = cars.get(p.vehicle);
    if (!c) return;
    p.vehicle = null;
    c.driver = null;
    c.ai = false;
    for (const [dx, dz] of [
      [3, 0],
      [-3, 0],
      [0, 4],
      [0, -4],
    ]) {
      const x = c.body.position.x + dx,
        z = c.body.position.z + dz;
      if (canStand(x, z)) {
        p.x = x;
        p.z = z;
        break;
      }
    }
    p.y = terrainHeight(p.x, p.z);
    p.vx = 0;
    p.vz = 0;
    p.input = {};
  }
  function enter(p) {
    if (p.ragdoll) throw Error("Get up before entering a car.");
    if (p.vehicle) {
      exit(p);
      return;
    }
    const c = [...cars.values()]
      .filter(
        (c) =>
          !c.driver &&
          Math.hypot(c.body.position.x - p.x, c.body.position.z - p.z) < 4.5 &&
          Math.abs(c.speed) < 4,
      )
      .sort(
        (a, b) =>
          Math.hypot(a.body.position.x - p.x, a.body.position.z - p.z) -
          Math.hypot(b.body.position.x - p.x, b.body.position.z - p.z),
      )[0];
    if (!c) throw Error("Walk up to a stopped car and press E.");
    c.driver = p.id;
    c.ai = false;
    p.vehicle = c.id;
    p.input = {};
    p.vx = 0;
    p.vz = 0;
    release(p);
  }
  function ragdoll(p, velocity = null, now = Date.now()) {
    if (p.party || p.ragdoll || p.vehicle || now < (p.invulnerableUntil || 0))
      return false;
    release(p);
    velocity =
      velocity ||
      v((p.vx || 0) * 1.25, Math.max(4, (p.vy || 0) + 2), (p.vz || 0) * 1.25);
    const baseY = Math.max(terrainHeight(p.x, p.z), p.y || 0);
    const bodies = RAGDOLL_PARTS.map((part, i) => {
      const o = part.offset,
        b = new C.Body({
          mass: i < 2 ? 17 : i === 2 ? 6 : 4,
          shape: part.round ? new C.Sphere(0.22) : new C.Box(v(...part.size)),
          position: v(p.x + o[0], baseY + o[1] + 0.1, p.z + o[2]),
          linearDamping: 0.12,
          angularDamping: 0.3,
          collisionFilterGroup: 2,
          collisionFilterMask: 1 | 4 | 8,
        });
      b.velocity.copy(velocity);
      b.angularVelocity.set(i % 2 ? 2 : -2, 1, 0);
      world.addBody(b);
      return b;
    });
    const constraints = [];
    RAGDOLL_PARTS.forEach((part, i) => {
      if (part.parent === undefined) return;
      const a = bodies[part.parent],
        b = bodies[i],
        mid = a.position.vadd(b.position).scale(0.5);
      const joint = new C.ConeTwistConstraint(a, b, {
        pivotA: mid.vsub(a.position),
        pivotB: mid.vsub(b.position),
        axisA: v(0, 1, 0),
        axisB: v(0, 1, 0),
        angle: Math.PI * 0.45,
        twistAngle: Math.PI * 0.3,
        maxForce: 1e5,
        collideConnected: false,
      });
      world.addConstraint(joint);
      constraints.push(joint);
    });
    ragdolls.set(p.id, { bodies, constraints, until: now + 5500 });
    p.ragdoll = true;
    p.vy = 0;
    p.sitting = null;
    p.emote = null;
    p.vx = 0;
    p.vz = 0;
    return true;
  }
  function recover(p, now = Date.now()) {
    const doll = ragdolls.get(p.id);
    if (!doll) return;
    if (p.grabbedBy) {
      const holder = actors.get(p.grabbedBy);
      if (holder) holder.grabbedPlayer = null;
      p.grabbedBy = null;
    }
    const pos = doll.bodies[0].position;
    const point = [
      [pos.x, pos.z],
      [pos.x + 2, pos.z],
      [pos.x - 2, pos.z],
      [0, 12],
    ].find(([x, z]) => canStand(x, z));
    p.x = point[0];
    p.z = point[1];
    p.y = terrainHeight(p.x, p.z);
    p.ragdoll = false;
    p.invulnerableUntil = now + 2500;
    p.input = {};
    for (const c of doll.constraints) world.removeConstraint(c);
    for (const b of doll.bodies) world.removeBody(b);
    ragdolls.delete(p.id);
  }
  function spawn(p, type) {
    if (!inSandbox(p.x, p.z))
      throw Error(
        "Spawn props in the sandbox yard. Use the Sandbox button to travel there.",
      );
    if (type === "car") {
      if ([...cars.values()].filter((c) => c.owner === p.id).length >= 2)
        throw Error("You already have two sandbox cars.");
      return car(p.x - Math.sin(p.yaw) * 6, p.z - Math.cos(p.yaw) * 6, {
        owner: p.id,
        color: "#7d9d9b",
      });
    }
    const definition = PROPS.find((o) => o.id === type);
    if (!definition) throw Error("Unknown prop.");
    if (
      props.size >= 96 ||
      [...props.values()].filter((o) => o.owner === p.id).length >= 12
    )
      throw Error("Prop limit reached. Clear your props first.");
    const id = randomUUID(),
      size = definition.size,
      shape =
        definition.shape === "wedge"
          ? new C.ConvexPolyhedron({
              vertices: [
                v(-size[0], -size[1], -size[2]),
                v(size[0], -size[1], -size[2]),
                v(-size[0], -size[1], size[2]),
                v(size[0], -size[1], size[2]),
                v(-size[0], size[1], size[2]),
                v(size[0], size[1], size[2]),
              ],
              faces: [
                [0, 1, 3, 2],
                [2, 3, 5, 4],
                [0, 2, 4],
                [1, 5, 3],
                [0, 4, 5, 1],
              ],
            })
          : definition.shape === "sphere"
            ? new C.Sphere(size[0])
            : definition.shape === "cylinder"
              ? new C.Cylinder(size[0], size[0], size[1] * 2, 12)
              : definition.shape === "cone"
                ? new C.Cylinder(0.01, size[0], size[1] * 2, 12)
                : definition.shape === "capsule"
                  ? new C.Box(v(...size))
                  : new C.Box(v(...size));
    const b = new C.Body({
      mass: definition.mass,
      material: ["ball", "beachball", "trampoline"].includes(definition.base)
        ? ballMaterial
        : world.defaultMaterial,
      shape,
      position: v(
        p.x - Math.sin(p.yaw) * 4,
        terrainHeight(p.x, p.z) + 2.5,
        p.z - Math.cos(p.yaw) * 4,
      ),
      linearDamping: 0.08,
      angularDamping: 0.1,
      collisionFilterGroup: 8,
    });
    world.addBody(b);
    props.set(id, {
      id,
      owner: p.id,
      type,
      definition,
      body: b,
      created: Date.now(),
    });
    return id;
  }
  function release(p) {
    if (p.grabbedPlayer) {
      const target = actors.get(p.grabbedPlayer);
      if (target) target.grabbedBy = null;
      p.grabbedPlayer = null;
    }
    if (p.grabbed) {
      const prop = props.get(p.grabbed);
      if (prop) prop.holder = null;
    }
    p.grabbed = null;
  }
  function grab(p, people = actors) {
    actors = people;
    if (p.grabbedPlayer) {
      release(p);
      return;
    }
    if (p.grabbed) {
      release(p);
      return;
    }
    if (!inSandbox(p.x, p.z) || p.vehicle || p.ragdoll)
      throw Error("Use the grab tool on foot in the sandbox.");
    const dir = v(
        -Math.sin(p.yaw) * Math.cos(p.pitch || 0),
        Math.sin(p.pitch || 0),
        -Math.cos(p.yaw) * Math.cos(p.pitch || 0),
      ),
      eye = v(p.x, terrainHeight(p.x, p.z) + 1.7, p.z);
    const candidates = [...props.values()]
      .filter((o) => !o.holder)
      .map((o) => {
        const delta = o.body.position.vsub(eye),
          distance = delta.dot(dir);
        return { o, distance, off: delta.vsub(dir.scale(distance)).length() };
      })
      .filter((q) => q.distance > 0 && q.distance < 12 && q.off < 1.5)
      .sort((a, b) => a.distance - b.distance);
    const person = [...people.values()]
      .filter(
        (t) =>
          t.id !== p.id &&
          inSandbox(t.x, t.z) &&
          t.allowGrab !== false &&
          !t.party &&
          !t.vehicle &&
          !t.grabbedBy,
      )
      .map((t) => {
        const delta = v(t.x, t.y || 0, t.z).vsub(eye),
          distance = delta.dot(dir);
        return { t, distance, off: delta.vsub(dir.scale(distance)).length() };
      })
      .filter((q) => q.distance > 0 && q.distance < 9 && q.off < 2.5)
      .sort((a, b) => a.distance - b.distance)[0];
    if (
      person &&
      (!candidates.length || person.distance < candidates[0].distance)
    ) {
      const target = person.t;
      if (!target.ragdoll && !ragdoll(target, v(0, 3, 0)))
        throw Error("This player is recovering.");
      p.grabbedPlayer = target.id;
      p.grabbedAt = Date.now();
      target.grabbedBy = p.id;
      return;
    }
    if (!candidates.length)
      throw Error("Look at a nearby prop or consenting player, then press F.");
    p.grabbed = candidates[0].o.id;
    candidates[0].o.holder = p.id;
  }
  function throwProp(p) {
    if (p.grabbedPlayer) {
      const target = actors.get(p.grabbedPlayer),
        doll = ragdolls.get(p.grabbedPlayer);
      release(p);
      if (doll) {
        for (const b of doll.bodies)
          b.velocity.set(
            -Math.sin(p.yaw) * 19,
            8 + Math.sin(p.pitch || 0) * 5,
            -Math.cos(p.yaw) * 19,
          );
        doll.until = Date.now() + 5000;
      }
      return;
    }
    const o = props.get(p.grabbed);
    if (!o) return;
    release(p);
    o.body.velocity.set(
      -Math.sin(p.yaw) * 24,
      7 + Math.sin(p.pitch || 0) * 12,
      -Math.cos(p.yaw) * 24,
    );
    o.body.wakeUp();
  }
  function clearProps(p) {
    release(p);
    for (const [id, o] of props)
      if (o.owner === p.id) {
        world.removeBody(o.body);
        props.delete(id);
      }
    for (const [id, c] of cars)
      if (c.owner === p.id && !c.driver) {
        world.removeBody(c.body);
        cars.delete(id);
      }
  }
  let terrainTimer = 0;
  function terrain(players, dt) {
    terrainTimer += dt;
    if (terrainTimer < 0.3) return;
    terrainTimer = 0;
    const needed = new Set();
    for (const p of players.values()) {
      const cx = Math.floor(p.x / 64),
        cz = Math.floor(p.z / 64);
      for (let x = cx - 1; x <= cx + 1; x++)
        for (let z = cz - 1; z <= cz + 1; z++) needed.add(`${x},${z}`);
    }
    for (const c of cars.values()) {
      const cx = Math.floor(c.body.position.x / 64),
        cz = Math.floor(c.body.position.z / 64);
      needed.add(`${cx},${cz}`);
    }
    for (const o of props.values())
      needed.add(
        `${Math.floor(o.body.position.x / 64)},${Math.floor(o.body.position.z / 64)}`,
      );
    for (const key of needed) {
      if (chunks.has(key)) continue;
      const [cx, cz] = key.split(",").map(Number),
        data = [];
      let max = 0;
      for (let x = 0; x <= 16; x++) {
        const row = [];
        for (let z = 0; z <= 16; z++) {
          const h = terrainHeight(cx * 64 + x * 4, (cz + 1) * 64 - z * 4);
          row.push(h);
          max = Math.max(h, max);
        }
        data.push(row);
      }
      const bodies = [];
      if (max >= 0.01) {
        const b = new C.Body({
          mass: 0,
          shape: new C.Heightfield(data, { elementSize: 4 }),
          position: v(cx * 64, 0, (cz + 1) * 64),
        });
        b.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
        world.addBody(b);
        bodies.push(b);
      }
      for (const d of cachedDecorations(cx, cz)) {
        const shape =
          d.type === "rock"
            ? new C.Sphere(0.85 * d.scale)
            : new C.Cylinder(0.3 * d.scale, 0.4 * d.scale, 3.5 * d.scale, 7);
        const body = new C.Body({
          mass: 0,
          shape,
          position: v(
            d.x,
            d.y + (d.type === "rock" ? 0.5 : 1.75) * d.scale,
            d.z,
          ),
        });
        world.addBody(body);
        bodies.push(body);
      }
      chunks.set(key, bodies);
    }
    for (const [key, bodies] of chunks)
      if (!needed.has(key)) {
        for (const body of bodies) world.removeBody(body);
        chunks.delete(key);
      }
  }
  function tick(players, dt, now) {
    actors = players;
    terrain(players, dt);
    for (const c of cars.values()) {
      const p = players.get(c.driver),
        control = p && now - p.lastInput < 500 ? p.input : {};
      let throttle = Number(!!control.forward) - Number(!!control.backward),
        steer = Number(!!control.right) - Number(!!control.left);
      if (c.ai && !p) {
        const target = c.target ? 145 : 35,
          dz = target - c.body.position.z;
        if (Math.abs(dz) < 5) c.target = 1 - c.target;
        const wanted = dz > 0 ? Math.PI : 0;
        let diff = Math.atan2(
          Math.sin(wanted - c.yaw),
          Math.cos(wanted - c.yaw),
        );
        c.yaw += Math.max(-dt, Math.min(dt, diff));
        throttle = 0.45;
      }
      c.throttle += (throttle - c.throttle) * (1 - Math.exp(-7 * dt));
      c.steer += (steer - c.steer) * (1 - Math.exp(-9 * dt));
      const forward = v(-Math.sin(c.yaw), 0, -Math.cos(c.yaw));
      c.speed = c.body.velocity.dot(forward);
      const turn =
        c.steer *
        Math.min(Math.abs(c.speed) / 10, 1) *
        1.25 *
        (c.speed >= 0 ? 1 : -1);
      c.yaw -= turn * dt;
      if (now > (c.crashUntil || 0)) {
        const engine = c.health < 25 ? 0.65 : 1;
        c.speed = Math.max(
          -12,
          Math.min(36, c.speed + c.throttle * 12 * engine * dt),
        );
        if (Math.abs(c.throttle) < 0.05)
          c.speed *= Math.exp(-(p || c.ai ? 0.35 : 2.5) * dt);
        if (control.brake) c.speed *= Math.exp(-8 * dt);
        const fx = -Math.sin(c.yaw),
          fz = -Math.cos(c.yaw),
          along = c.body.velocity.x * fx + c.body.velocity.z * fz,
          lateralX = c.body.velocity.x - fx * along,
          lateralZ = c.body.velocity.z - fz * along;
        c.body.velocity.x = fx * c.speed + lateralX * Math.exp(-9 * dt);
        c.body.velocity.z = fz * c.speed + lateralZ * Math.exp(-9 * dt);
      }
      c.body.quaternion.setFromEuler(0, c.yaw, 0);
      if (Math.abs(c.speed) > 0.2) c.body.wakeUp();
      // Predict the swept path, so fast cars cannot skip over a pedestrian between ticks.
      if (Math.abs(c.speed) > 3)
        for (const target of players.values())
          if (
            !target.vehicle &&
            !target.ragdoll &&
            now > (target.invulnerableUntil || 0)
          ) {
            const dx = target.x - c.body.position.x,
              dz = target.z - c.body.position.z,
              along = dx * -Math.sin(c.yaw) + dz * -Math.cos(c.yaw),
              across = dx * Math.cos(c.yaw) - dz * Math.sin(c.yaw);
            if (
              Math.abs(across) < 1.3 &&
              Math.abs(along) < 2.4 + Math.abs(c.speed) * dt
            )
              ragdoll(
                target,
                v(
                  -Math.sin(c.yaw) *
                    Math.min(19, Math.max(9, Math.abs(c.speed) * 0.8)) *
                    (c.speed >= 0 ? 1 : -1),
                  Math.min(9, 3 + Math.abs(c.speed) * 0.2),
                  -Math.cos(c.yaw) *
                    Math.min(19, Math.max(9, Math.abs(c.speed) * 0.8)) *
                    (c.speed >= 0 ? 1 : -1),
                ),
                now,
              );
          }
    }
    for (const p of players.values())
      if (p.grabbedPlayer) {
        const target = players.get(p.grabbedPlayer),
          doll = ragdolls.get(p.grabbedPlayer);
        if (
          !target ||
          !doll ||
          !inSandbox(p.x, p.z) ||
          !inSandbox(target.x, target.z) ||
          target.allowGrab === false ||
          now - p.grabbedAt > 5000
        ) {
          release(p);
          continue;
        }
        const point = v(
            p.x - Math.sin(p.yaw) * 4,
            (p.y || 0) + 2.6 + Math.sin(p.pitch || 0) * 2,
            p.z - Math.cos(p.yaw) * 4,
          ),
          delta = point.vsub(doll.bodies[0].position);
        for (const b of doll.bodies) {
          b.velocity.set(delta.x * 6, delta.y * 6, delta.z * 6);
          b.wakeUp();
        }
        doll.until = now + 1500;
      }
    for (const p of players.values())
      if (p.grabbed) {
        const o = props.get(p.grabbed);
        if (!o || !inSandbox(p.x, p.z)) {
          release(p);
          continue;
        }
        const target = v(
          p.x - Math.sin(p.yaw) * 5,
          terrainHeight(p.x, p.z) + 2.5 + Math.sin(p.pitch || 0) * 3,
          p.z - Math.cos(p.yaw) * 5,
        );
        const delta = target.vsub(o.body.position);
        o.body.velocity.set(delta.x * 8, delta.y * 8, delta.z * 8);
        o.body.angularVelocity.scale(0.8, o.body.angularVelocity);
        o.body.wakeUp();
      }
    world.step(1 / 60, dt, 4);
    for (const c of cars.values()) {
      if (
        c.body.position.y < -8 ||
        Math.abs(c.body.position.x) > 199900 ||
        Math.abs(c.body.position.z) > 199900
      ) {
        c.body.position.set(c.home.x, 1, c.home.z);
        c.body.velocity.setZero();
      }
      const p = players.get(c.driver);
      if (p) {
        p.x = c.body.position.x;
        p.z = c.body.position.z;
        p.y = c.body.position.y;
        p.vx = 0;
        p.vz = 0;
      }
    }
    for (const [id, doll] of ragdolls) {
      const p = players.get(id);
      if (!p) continue;
      for (const b of doll.bodies) {
        const speed = Math.hypot(b.velocity.x, b.velocity.z);
        if (speed > 24) {
          b.velocity.x *= 24 / speed;
          b.velocity.z *= 24 / speed;
        }
        b.velocity.y = Math.max(-30, Math.min(14, b.velocity.y));
      }
      p.x = doll.bodies[0].position.x;
      p.z = doll.bodies[0].position.z;
      p.y = doll.bodies[0].position.y;
      if (now > doll.until) recover(p, now);
    }
    for (const [id, o] of props)
      if (now - o.created > 900000 || o.body.position.y < -20) {
        world.removeBody(o.body);
        props.delete(id);
      }
  }
  function snapshot() {
    return {
      cars: [...cars.values()].map((c) => ({
        id: c.id,
        ...pose(c.body),
        yaw: c.yaw,
        speed: c.speed,
        driver: c.driver,
        color: c.color,
        ai: c.ai,
        velocity: [c.body.velocity.x, c.body.velocity.y, c.body.velocity.z],
        health: c.health,
        crashAt: c.crashAt,
        crashSpeed: c.crashSpeed,
        steer: c.steer,
      })),
      props: [...props.values()].map((o) => ({
        id: o.id,
        type: o.type,
        holder: o.holder,
        definition: o.definition,
        ...pose(o.body),
      })),
      ragdolls: [...ragdolls].map(([id, r]) => ({
        id,
        until: r.until,
        parts: r.bodies.map(pose),
      })),
    };
  }
  function disconnect(p) {
    exit(p);
    release(p);
    recover(p);
    clearProps(p);
  }
  return {
    world,
    cars,
    props,
    ragdolls,
    tick,
    snapshot,
    enter,
    exit,
    ragdoll,
    recover,
    spawn,
    grab,
    release,
    throwProp,
    clearProps,
    disconnect,
  };
}
