import test from "node:test";
import assert from "node:assert/strict";
import { Sandbox } from "../sandbox.js";
import { makeMap, MAPS } from "../public/world.js";
import { followHeight } from "../public/camera.js";
import { ITEMS } from "../public/catalog.js";
function room(map = "sunset") {
  const s = new Sandbox("TEST", { seed: 123, map });
  for (const o of s.items.values()) s.world.removeBody(o.body);
  s.items.clear();
  return s;
}
function add(s, id = "one") {
  const p = s.join(id, id, "blob_bird");
  p.main.position.set(0, 1, 8);
  for (const l of p.parts.slice(1))
    l.position.copy(p.main.position.vadd(l.home));
  return p;
}
function ticks(s, n) {
  for (let i = 0; i < n; i++) s.tick();
}
function target(s, asset = "chest") {
  return s.spawnItem(asset, { x: 0, y: 1, z: 5 });
}
test("maps are seeded, distinct, and include real physics structures", () => {
  for (const id of MAPS) {
    assert.deepEqual(makeMap(id, 8), makeMap(id, 8));
    assert.notDeepEqual(makeMap(id, 8).boxes, makeMap(id, 9).boxes);
    assert.ok(makeMap(id, 8).boxes.length > 20);
    assert.ok(makeMap(id, 8).pads.length);
  }
});
test("possession is exclusive, near range, and replaces the player collision body", () => {
  const s = room(),
    p = add(s),
    q = add(s, "two"),
    o = target(s);
  assert.equal(s.action(p, { action: "possess", target: o.id }), true);
  assert.equal(o.owner, p.id);
  assert.equal(p.possessed, o.id);
  assert.ok(p.parts.every((b) => !s.world.bodies.includes(b)));
  assert.equal(s.action(q, { action: "possess", target: o.id }), false);
  s.action(p, { action: "possess" });
  assert.equal(p.possessed, null);
  assert.equal(o.owner, null);
  assert.ok(p.parts.every((b) => s.world.bodies.includes(b)));
  o.body.position.set(0, 1, -20);
  assert.equal(s.action(q, { action: "possess", target: o.id }), false);
});
test("possession cannot pass through static walls or claim invented objects", () => {
  const s = room("afterhours"),
    p = add(s),
    o = target(s);
  p.main.position.set(29, 1, 18);
  o.body.position.set(33, 1, 18);
  p.yaw = -Math.PI / 2;
  assert.equal(
    s.possess(p, { target: o.id }),
    false,
    "a solid wall blocks possession",
  );
  assert.equal(s.possess(p, { target: "invented" }), false);
  p.main.position.set(0, 1, 8);
  o.body.position.set(0, 1, 5);
  p.yaw = Math.PI;
  assert.equal(s.possess(p, { target: o.id }), false);
});
test("grabbing and throwing use a real constraint and release all anchors", () => {
  const s = room(),
    p = add(s),
    o = target(s);
  const count = s.world.constraints.length;
  assert.equal(s.grab(p, { target: o.id }), true);
  assert.equal(s.world.constraints.length, count + 1);
  assert.equal(o.grabbedBy, p.id);
  s.release(p, true);
  assert.equal(o.grabbedBy, null);
  assert.equal(p.grab, null);
  assert.equal(s.world.constraints.length, count);
  assert.ok(o.body.velocity.z < -10);
  assert.ok(o.body.angularVelocity.length() > 5);
});
test("friends can be grabbed and flung as constrained ragdolls", () => {
  const s = room(),
    p = add(s),
    q = add(s, "two");
  q.main.position.set(0, 1, 5);
  assert.equal(s.grab(p, { target: q.id, targetType: "player" }), true);
  assert.equal(q.grabbedBy, p.id);
  assert.equal(q.main.fixedRotation, false);
  assert.equal(s.getUp(q), false);
  s.release(p, true);
  assert.equal(q.grabbedBy, null);
  assert.ok(q.ragdollUntil > s.time);
  assert.ok(q.main.velocity.z < -10);
});
test("ragdoll parts physically rotate and can recover", () => {
  const s = room(),
    p = add(s);
  assert.equal(p.parts.length, 5);
  assert.equal(p.joints.length, 4);
  s.action(p, { action: "ragdoll" });
  assert.ok(p.manualRagdoll);
  assert.equal(p.main.fixedRotation, false);
  ticks(s, 30);
  assert.ok(
    Math.abs(p.main.quaternion.x) + Math.abs(p.main.quaternion.z) > 0.1,
  );
  s.action(p, { action: "ragdoll" });
  assert.equal(p.manualRagdoll, false);
  assert.equal(p.main.fixedRotation, true);
});
test("abilities have server cooldowns and impart actual forces", () => {
  const s = room(),
    p = add(s),
    o = target(s, "crystal"),
    near = s.spawnItem("chest", { x: 1, y: 1, z: 5 }),
    far = s.spawnItem("chest", { x: 20, y: 1, z: 5 });
  s.possess(p, { target: o.id });
  assert.equal(s.power(p), true);
  assert.ok(near.body.velocity.length() > 1);
  assert.equal(far.body.velocity.length(), 0);
  assert.equal(s.power(p), false);
  s.time += 8;
  assert.equal(s.power(p), true);
});
test("coin shower is bounded, temporary, and safely ejects an expired possessed item", () => {
  const s = room(),
    p = add(s),
    o = target(s, "chest");
  s.possess(p, { target: o.id });
  s.power(p);
  assert.equal(s.items.size, 9);
  s.eject(p);
  const coin = [...s.items.values()].find((o) => o.asset === "coin");
  p.main.position.copy(coin.body.position);
  p.yaw = 0;
  assert.ok(s.possess(p, { target: coin.id }));
  s.time = 13;
  s.tick();
  assert.equal(p.possessed, null);
  assert.ok(s.world.bodies.includes(p.main));
  assert.ok(s.items.size <= 1);
});
test("waves clear held and possessed objects before creating new randomized IDs", () => {
  const s = room(),
    p = add(s),
    q = add(s, "two"),
    o = target(s),
    other = s.spawnItem("frog", { x: 1, y: 1, z: 5 });
  s.possess(p, { target: o.id });
  s.grab(q, { target: other.id });
  const old = [...s.items.keys()];
  s.time = s.nextWaveAt;
  s.tick();
  assert.equal(s.items.size, 42);
  assert.ok(old.every((id) => !s.items.has(id)));
  assert.equal(p.possessed, null);
  assert.equal(q.grab, null);
  assert.ok(s.world.bodies.includes(p.main));
  assert.equal(s.wave, 2);
  assert.ok(new Set([...s.items.values()].map((o) => o.asset)).size >= 12);
});
test("map rotation is synchronized, selects a different map, and preserves players", () => {
  const s = room(),
    p = add(s),
    q = add(s, "two"),
    old = s.mapId;
  s.time = s.nextMapAt;
  s.tick();
  assert.notEqual(s.mapId, old);
  assert.equal(s.players.size, 2);
  assert.equal(s.wave, 1);
  assert.ok(s.world.bodies.includes(p.main));
  assert.ok(s.world.bodies.includes(q.main));
  assert.ok(s.nextMapAt > s.time);
  assert.equal(s.snapshot().mapId, s.mapId);
});
test("only the first player can request a new map, with a cooldown", () => {
  const s = room(),
    p = add(s),
    q = add(s, "two"),
    old = s.mapId;
  s.time = 16;
  assert.equal(s.action(q, { action: "map" }), false);
  assert.equal(s.mapId, old);
  assert.equal(s.action(p, { action: "map" }), true);
  assert.equal(s.action(p, { action: "map" }), false);
});
test("leaving removes ragdoll bodies, constraints and held ownership", () => {
  const s = room(),
    p = add(s),
    o = target(s);
  s.grab(p, { target: o.id });
  const bodies = p.parts.map((b) => b.id);
  s.leave(p.id);
  assert.equal(s.players.size, 0);
  assert.equal(o.grabbedBy, null);
  assert.ok(s.world.bodies.every((b) => !bodies.includes(b.id)));
  assert.ok(
    s.world.constraints.every(
      (c) => !bodies.includes(c.bodyA.id) && !bodies.includes(c.bodyB.id),
    ),
  );
});
test("walking camera ignores small solver motion even during alternating foot contacts", () => {
  let y = 1.2;
  for (let i = 0; i < 300; i++)
    y = followHeight(y, 1.2 + Math.sin(i * 0.7) * 0.035, {
      grounded: i % 3 !== 0,
      dt: 1 / 60,
    });
  assert.equal(y, 1.2);
  const jump = followHeight(y, 2.5, { grounded: false, dt: 0.1 });
  assert.ok(jump > 1.2);
  assert.ok(jump < 2.5);
});
for (const map of MAPS)
  test(map + " physics remains finite through collisions and recovery", () => {
    const s = new Sandbox("STRESS", { map, seed: 7 }),
      p = add(s);
    for (let i = 0; i < 600; i++) {
      if (i === 100) s.action(p, { action: "ragdoll" });
      if (i === 200) s.action(p, { action: "home" });
      s.input(p, { forward: i < 300 ? 1 : 0, sprint: true });
      s.tick();
    }
    for (const b of s.world.bodies)
      assert.ok(
        [
          ...b.position.toArray(),
          ...b.velocity.toArray(),
          ...b.quaternion.toArray(),
        ].every(Number.isFinite),
      );
    assert.ok(p.main.position.y > -25);
    assert.ok(s.world.bodies.length < 150);
  });
test("home releases a friend holding you and restores a safe upright body", () => {
  const s = room(),
    p = add(s),
    q = add(s, "two");
  q.main.position.set(0, 1, 5);
  assert.ok(s.grab(p, { target: q.id, targetType: "player" }));
  s.action(q, { action: "home" });
  assert.equal(p.grab, null);
  assert.equal(q.grabbedBy, null);
  assert.equal(q.main.fixedRotation, true);
  assert.equal(q.main.position.z, s.map.spawn.z);
});
test("a fast heavy object knocks a creature into a real ragdoll", () => {
  const s = room(),
    p = add(s);
  p.safeUntil = 0;
  const heavy = s.spawnItem("tank", { x: 0, y: 1, z: 6 });
  heavy.body.velocity.z = 9;
  ticks(s, 30);
  assert.ok(p.ragdollUntil > s.time);
  assert.equal(p.main.fixedRotation, false);
});
