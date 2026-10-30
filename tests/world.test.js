import test from "node:test";
import assert from "node:assert/strict";
import {
  STEP,
  spawn,
  move,
  ground,
  blocked,
  COVERS,
  raySphere,
} from "../public/world.js";
test("shared movement is deterministic, bounded and collides with arena columns", () => {
  const a = spawn(),
    b = spawn();
  for (let i = 0; i < 300; i++) {
    const input = { x: 1, z: -1, yaw: i * 0.002, jump: i === 30 };
    move(a, input, STEP);
    move(b, input, STEP);
  }
  assert.deepEqual(a, b);
  assert.ok(Math.hypot(a.vx, a.vz) < 5.61);
  const p = { ...spawn(), x: 0, z: 3 };
  for (let i = 0; i < 100; i++) move(p, { z: -1, yaw: 0 });
  assert.ok(Math.hypot(p.x, p.z) >= COVERS[0].r + 0.39);
});
test("bridges are solid, open gaps cause falls, frozen players cannot run or jump", () => {
  assert.equal(ground(23, 0), true);
  assert.equal(ground(0, 23), true);
  assert.equal(ground(22, 22), false);
  const p = { ...spawn(), x: 22, z: 22 };
  for (let i = 0; i < 100; i++) move(p, {});
  assert.ok(p.y < -14);
  const ice = { ...spawn(), freeze: 2 };
  for (let i = 0; i < 60; i++) move(ice, { z: -1, jump: true, sprint: true });
  assert.equal(ice.z, 15);
  assert.equal(ice.y, 0);
});
test("cover blocks actual spell segments and sphere hits include starts inside the target", () => {
  assert.ok(blocked({ x: 0, y: 1, z: 5 }, { x: 0, y: 1, z: -5 }));
  assert.equal(blocked({ x: 5, y: 1, z: 5 }, { x: 5, y: 1, z: -5 }), false);
  assert.equal(
    raySphere(
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 1 },
      { x: 0, y: 0, z: 0 },
      1,
      3,
    ),
    0,
  );
  assert.equal(
    raySphere(
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 1 },
      { x: 0, y: 0, z: 5 },
      1,
      10,
    ),
    4,
  );
});
