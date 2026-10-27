import test from "node:test";
import assert from "node:assert/strict";
import { sandboxPhysics } from "../physics.js";
import { SANDBOX } from "../public/shared.js";
const player = (id, x, z) => ({
  id,
  x,
  z,
  y: 0,
  yaw: 0,
  pitch: 0,
  input: {},
  lastInput: Date.now(),
  appearance: {},
  username: id,
});
test("cars have exclusive drivers, drive out the gate, and allow exit", () => {
  const physics = sandboxPhysics(),
    a = player("a", 5, 23),
    b = player("b", 5, 23),
    players = new Map([
      ["a", a],
      ["b", b],
    ]);
  physics.enter(a);
  const car = physics.cars.get(a.vehicle);
  assert.equal(car.driver, "a");
  assert.throws(() => physics.enter(b), /Walk up/);
  b.x = -40;
  b.z = 12;
  a.input = { forward: true };
  for (let i = 0; i < 240; i++) {
    a.lastInput = Date.now();
    physics.tick(players, 1 / 60, Date.now());
  }
  assert.ok(a.z > 91, "driven car leaves through the southern gate");
  assert.ok(car.speed > 0);
  physics.exit(a);
  assert.equal(a.vehicle, null);
  assert.equal(car.driver, null);
  assert.ok(
    Math.hypot(a.x - car.body.position.x, a.z - car.body.position.z) >= 2.5,
  );
});
test("a moving car launches a jointed ragdoll, synchronized poses fall, and get-up recovers", () => {
  const physics = sandboxPhysics(),
    driver = player("driver", 5, 23),
    pedestrian = player("pedestrian", 5, 28),
    players = new Map([
      ["driver", driver],
      ["pedestrian", pedestrian],
    ]);
  physics.enter(driver);
  driver.input = { forward: true };
  let hit = false;
  for (let i = 0; i < 120; i++) {
    driver.lastInput = Date.now();
    physics.tick(players, 1 / 60, Date.now());
    if (pedestrian.ragdoll) {
      hit = true;
      break;
    }
  }
  assert.equal(hit, true);
  const doll = physics.snapshot().ragdolls.find((d) => d.id === "pedestrian");
  assert.equal(doll.parts.length, 11);
  const before = doll.parts[0].position;
  for (let i = 0; i < 60; i++) physics.tick(players, 1 / 60, Date.now());
  const after = physics.snapshot().ragdolls.find((d) => d.id === "pedestrian")
    .parts[0].position;
  assert.notDeepEqual(before, after);
  assert.ok(after.every(Number.isFinite));
  physics.recover(pedestrian);
  assert.equal(pedestrian.ragdoll, false);
  assert.equal(physics.snapshot().ragdolls.length, 0);
});
test("sandbox props can be spawned, grabbed, thrown and cleaned without deleting friends props", () => {
  const physics = sandboxPhysics(),
    a = player("a", SANDBOX.x, SANDBOX.z + 15),
    b = player("b", SANDBOX.x + 8, SANDBOX.z + 15),
    players = new Map([
      ["a", a],
      ["b", b],
    ]);
  assert.throws(
    () => physics.spawn(player("outside", 0, 12), "ball"),
    /sandbox yard/,
  );
  const id = physics.spawn(a, "crate");
  physics.spawn(b, "ball");
  physics.grab(a);
  assert.equal(a.grabbed, id);
  physics.throwProp(a);
  assert.equal(a.grabbed, null);
  assert.ok(physics.props.get(id).body.velocity.length() > 10);
  physics.tick(players, 1 / 60, Date.now());
  physics.clearProps(a);
  assert.equal(physics.props.size, 1);
  assert.equal([...physics.props.values()][0].owner, "b");
});
