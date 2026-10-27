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
    };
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
  function ragdoll(p, velocity = v(0, 4, 0), now = Date.now()) {
    if (p.party || p.ragdoll || p.vehicle || now < (p.invulnerableUntil || 0))
      return false;
    release(p);
    const bodies = RAGDOLL_PARTS.map((part, i) => {
      const o = part.offset,
        b = new C.Body({
          mass: i < 2 ? 17 : i === 2 ? 6 : 4,
          shape: part.round ? new C.Sphere(0.22) : new C.Box(v(...part.size)),
          position: v(
            p.x + o[0],
            terrainHeight(p.x, p.z) + o[1] + 0.1,
            p.z + o[2],
          ),
          linearDamping: 0.2,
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
    p.emote = null;
    p.vx = 0;
    p.vz = 0;
    return true;
  }
  function recover(p, now = Date.now()) {
    const doll = ragdolls.get(p.id);
    if (!doll) return;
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
    if (!PROP_TYPES.includes(type)) throw Error("Unknown prop.");
    if (
      props.size >= 96 ||
      [...props.values()].filter((o) => o.owner === p.id).length >= 12
    )
      throw Error("Prop limit reached. Clear your props first.");
    const id = randomUUID(),
      shape =
        type === "ball"
          ? new C.Sphere(0.65)
          : type === "barrel"
            ? new C.Cylinder(0.55, 0.55, 1.3, 12)
            : new C.Box(
                type === "plank" ? v(1.8, 0.16, 0.4) : v(0.65, 0.65, 0.65),
              );
    const b = new C.Body({
      mass: type === "ball" ? 6 : 20,
      material: type === "ball" ? ballMaterial : world.defaultMaterial,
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
    props.set(id, { id, owner: p.id, type, body: b, created: Date.now() });
    return id;
  }
  function release(p) {
    if (p.grabbed) {
      const prop = props.get(p.grabbed);
      if (prop) prop.holder = null;
    }
    p.grabbed = null;
  }
  function grab(p) {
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
    if (!candidates.length)
      throw Error("Look at a nearby prop, then press F to grab.");
    p.grabbed = candidates[0].o.id;
    candidates[0].o.holder = p.id;
  }
  function throwProp(p) {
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
      const forward = v(-Math.sin(c.yaw), 0, -Math.cos(c.yaw));
      c.speed = c.body.velocity.dot(forward);
      c.yaw -=
        steer *
        Math.min(Math.abs(c.speed) / 8, 1) *
        1.65 *
        dt *
        (c.speed >= 0 ? 1 : -1);
      if (p || c.ai) {
        c.speed = Math.max(-12, Math.min(32, c.speed + throttle * 13 * dt));
        if (!throttle) c.speed *= Math.exp(-2 * dt);
        if (control.brake) c.speed *= Math.exp(-8 * dt);
      } else c.speed *= Math.exp(-3 * dt);
      c.body.velocity.x = -Math.sin(c.yaw) * c.speed;
      c.body.velocity.z = -Math.cos(c.yaw) * c.speed;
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
                  c.body.velocity.x * 0.9,
                  Math.min(9, 3 + Math.abs(c.speed) * 0.2),
                  c.body.velocity.z * 0.9,
                ),
                now,
              );
          }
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
      })),
      props: [...props.values()].map((o) => ({
        id: o.id,
        type: o.type,
        holder: o.holder,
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
