import test from "node:test";
import assert from "node:assert/strict";
import { sandboxPhysics } from "../physics.js";
import { villageLife } from "../village.js";
import { bossRoom } from "../bosses.js";
import {
  jump,
  vertical,
  terrainHeight,
  STALLS,
  SEATS,
  canStand,
  SANDBOX,
} from "../public/shared.js";
import { WEAPONS, ARMORS, PROPS } from "../public/catalog.js";
const p = (id, x = 0, z = 20) => ({
  id,
  username: id,
  x,
  z,
  y: terrainHeight(x, z),
  vx: 0,
  vz: 0,
  vy: 0,
  yaw: 0,
  pitch: 0,
  input: {},
  lastInput: Date.now(),
});
test("jump lands naturally and air ragdolls retain more height and forward momentum", () => {
  const a = p("a");
  assert.equal(jump(a), true);
  assert.equal(jump(a), false);
  for (let i = 0; i < 20; i++) vertical(a, 1 / 60);
  assert.ok(a.y > 1);
  for (let i = 0; i < 120; i++) vertical(a, 1 / 60);
  assert.equal(a.y, 0);
  assert.equal(a.vy, 0);
  const physics = sandboxPhysics(),
    runner = p("runner", 0, 20);
  runner.vz = 10;
  jump(runner);
  vertical(runner, 0.1);
  physics.ragdoll(runner);
  const body = physics.ragdolls.get(runner.id).bodies[0];
  assert.ok(body.position.y > 1);
  assert.ok(body.velocity.z >= 12);
  assert.ok(body.velocity.y > 4);
});
test("food stalls have shared solid collision and E uses chairs, vendors and villagers", () => {
  const physics = sandboxPhysics(),
    life = villageLife(physics),
    stall = STALLS[0];
  assert.equal(canStand(stall.x, stall.z), false);
  assert.ok(
    physics.world.bodies.some(
      (b) =>
        Math.abs(b.position.x - stall.x) < 0.01 &&
        Math.abs(b.position.z - stall.z) < 0.01,
    ),
  );
  const a = p("a", stall.x, stall.z + 2);
  assert.equal(life.context(a).kind, "vendor");
  const seat = SEATS[0];
  a.x = seat.x;
  a.z = seat.z;
  life.interact(a, physics, Date.now());
  assert.equal(a.sitting, seat.id);
  assert.equal(a.y, 0.25);
  life.interact(a, physics, Date.now());
  assert.equal(a.sitting, null);
  const npc = [...life.npcs.values()][0];
  a.x = npc.x;
  a.z = npc.z + 1;
  npc.state = "wander";
  const hit = life.punch(a, Date.now());
  assert.ok(hit);
  assert.equal(npc.state, "angry");
});
test("sandbox player grabbing is local, opt-out respected, throw and recovery release ownership", () => {
  const physics = sandboxPhysics(),
    a = p("a", SANDBOX.x, SANDBOX.z + 15),
    b = p("b", SANDBOX.x, SANDBOX.z + 11),
    actors = new Map([
      ["a", a],
      ["b", b],
    ]);
  b.allowGrab = false;
  assert.throws(() => physics.grab(a, actors), /nearby/);
  b.allowGrab = true;
  physics.grab(a, actors);
  assert.equal(a.grabbedPlayer, "b");
  assert.equal(b.grabbedBy, "a");
  assert.equal(b.ragdoll, true);
  physics.throwProp(a);
  assert.equal(a.grabbedPlayer, null);
  assert.equal(b.grabbedBy, null);
  assert.ok(physics.ragdolls.get("b").bodies[0].velocity.length() > 15);
  physics.recover(b);
  assert.equal(b.ragdoll, false);
});
test("car crashes produce collision damage and preserve collision impulse", () => {
  const physics = sandboxPhysics(),
    a = p("a", 5, 23),
    actors = new Map([["a", a]]);
  physics.enter(a);
  const car = physics.cars.get(a.vehicle);
  car.body.position.set(86, 0.85, -30);
  car.yaw = -Math.PI / 2;
  car.body.velocity.set(22, 0, 0);
  a.input = { forward: true };
  for (let i = 0; i < 50; i++) {
    a.lastInput = Date.now();
    physics.tick(actors, 1 / 60, Date.now());
  }
  assert.ok(car.health < 100);
  assert.ok(car.crashAt > 0);
  assert.ok(car.body.position.x < 91);
});
test("120 weapons, 120 armors and 128 props have unique validated IDs and functional stats", () => {
  assert.equal(WEAPONS.length, 120);
  assert.equal(ARMORS.length, 120);
  assert.equal(PROPS.length, 128);
  for (const list of [WEAPONS, ARMORS, PROPS])
    assert.equal(new Set(list.map((o) => o.id)).size, list.length);
  const a = p("a"),
    room = bossRoom();
  a.loadout = { weapon: "ember-hammer", armor: "moonstone-guardian" };
  room.join(a, "astral", 0, 10000);
  const member = room.member("a");
  assert.ok(member.maxHp > 150);
  assert.equal(member.weapon, "ember-hammer");
  const start = room.snapshot(10000).start;
  room.fire("a", start + 1);
  assert.ok(member.damage > 30);
  assert.equal(room.fire("a", start + 200), false);
});
test("car impacts fling NPCs through the same authoritative ragdoll system as players", () => {
  const physics = sandboxPhysics(),
    driver = p("driver", 5, 23),
    npc = p("npc", 5, 29);
  npc.npc = true;
  const actors = new Map([
    ["driver", driver],
    ["npc", npc],
  ]);
  physics.enter(driver);
  driver.input = { forward: true };
  for (let i = 0; i < 180 && !npc.ragdoll; i++) {
    driver.lastInput = Date.now();
    physics.tick(actors, 1 / 60, Date.now());
  }
  assert.equal(npc.ragdoll, true);
  const velocity = physics.ragdolls.get("npc").bodies[0].velocity;
  assert.ok(Math.hypot(velocity.x, velocity.z) >= 8);
  assert.ok(Math.hypot(velocity.x, velocity.z) <= 22);
});
test("purchases use coins, theft alerts villagers and cannot be performed remotely", () => {
  const physics = sandboxPhysics(),
    life = villageLife(physics),
    s = STALLS[0],
    a = p("a", s.x, s.z + 2),
    wallet = {
      balance: 20,
      spend(id, n) {
        this.balance -= n;
      },
    };
  let result = life.trade(a, s.id, false, wallet, { id: "account" }, 10000);
  assert.equal(wallet.balance, 20 - s.price);
  assert.equal(result.snacks, 1);
  result = life.trade(a, s.id, true, wallet, null, 12000);
  assert.equal(result.snacks, 2);
  assert.equal(a.wantedUntil, 37000);
  a.x = 1000;
  assert.throws(
    () => life.trade(a, s.id, true, wallet, null, 14000),
    /Walk up/,
  );
});

test("every catalog prop builds a finite rigid body, including sloped ramps", () => {
  const physics = sandboxPhysics(),
    owner = p("builder", SANDBOX.x, SANDBOX.z);
  for (const prop of PROPS) {
    const id = physics.spawn(owner, prop.id);
    const body = physics.props.get(id).body;
    assert.ok(Number.isFinite(body.mass) && body.mass > 0, prop.id);
    assert.ok(
      body.shapes.every((shape) => Number.isFinite(shape.boundingSphereRadius)),
      prop.id,
    );
    physics.clearProps(owner);
  }
});
