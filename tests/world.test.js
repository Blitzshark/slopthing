import test from "node:test";
import assert from "node:assert/strict";
import { spawn, move, PLATFORMS, ground, MAPS } from "../public/world.js";
test("exactly two disconnected platforms exist in five distinct surroundings", () => {
  assert.equal(PLATFORMS.length, 2);
  assert.equal(Math.abs(PLATFORMS[0].z - PLATFORMS[1].z), 38);
  assert.equal(ground(0, 0), false);
  for (const p of PLATFORMS) assert.ok(ground(p.x, p.z));
  assert.equal(Object.keys(MAPS).length, 5);
});
test("movement and forged positions cannot leave a dueling platform", () => {
  for (const side of [0, 1]) {
    const p = { ...spawn(side), freeze: 2 };
    for (let i = 0; i < 200; i++) {
      p.x = 500;
      p.y = 100;
      p.z = -500;
      move(p, { x: 1, z: 1, jump: true, sprint: true, yaw: 900, pitch: 1 });
    }
    assert.equal(p.x, PLATFORMS[side].x);
    assert.equal(p.z, PLATFORMS[side].z);
    assert.equal(p.y, 0);
    assert.equal(p.freeze, 0);
  }
});
