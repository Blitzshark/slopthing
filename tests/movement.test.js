import test from "node:test";
import assert from "node:assert/strict";
import { move } from "../public/shared.js";
const map = { width: 104, depth: 92, boxes: [], destroyed: [] };
const player = (extra = {}) => ({
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  vx: 0,
  vz: 0,
  vy: 0,
  grounded: true,
  stamina: 100,
  now: 1000,
  ...extra,
});
const step = (p, input, world = map) => {
  p.now += 1000 / 60;
  move(p, input, world, 1 / 60);
};
test("jump edges prevent held-key bunny hopping and buffer a jump just before landing", () => {
  const p = player();
  step(p, { jump: true });
  assert.ok(p.vy > 7);
  for (let i = 0; i < 100; i++) step(p, { jump: true });
  assert.equal(p.grounded, true);
  assert.equal(p.vy, 0);
  const q = player({ y: 0.04, vy: -3, grounded: false });
  step(q, { jump: true });
  assert.equal(q.grounded, true);
  step(q, { jump: false });
  assert.ok(q.vy > 7);
});
test("coyote time allows a jump shortly after a ledge but never a second air jump", () => {
  const p = player({ y: 0.5, grounded: false, coyoteUntil: 1100 });
  step(p, { jump: true });
  assert.ok(p.vy > 7);
  step(p, { jump: false });
  const before = p.vy;
  step(p, { jump: true });
  assert.ok(p.vy < before);
});
test("slide cancellation and slide jumping preserve momentum and respect the slide cooldown", () => {
  const p = player({ vx: 0, vz: -9 });
  step(p, { forward: true, sprint: true, crouch: true });
  assert.equal(p.sliding, true);
  const until = p.nextSlideAt;
  step(p, { forward: true, sprint: true, crouch: false });
  step(p, { forward: true, sprint: true, crouch: true });
  assert.equal(p.sliding, false);
  assert.equal(p.nextSlideAt, until);
  const q = player({ vz: -9 });
  step(q, { forward: true, sprint: true, crouch: true });
  step(q, { forward: true, sprint: true, crouch: false, jump: true });
  assert.equal(q.sliding, false);
  assert.ok(q.vy > 7);
  assert.ok(Math.hypot(q.vx, q.vz) > 8);
});
test("curb stepping, low-clearance crouching and ceiling collision prevent geometry clipping", () => {
  const curb = {
    ...map,
    boxes: [{ id: "curb", x: 0, z: -1, w: 3, h: 0.25, d: 1 }],
  };
  const p = player({ z: -0.1, vz: -5 });
  for (let i = 0; i < 8; i++) step(p, { forward: true }, curb);
  assert.ok(p.y >= 0.24);
  const roof = {
    ...map,
    boxes: [{ id: "roof", x: 0, y: 1.7, z: 0, w: 5, h: 0.5, d: 5 }],
  };
  const q = player({ crouching: true });
  step(q, {}, roof);
  assert.equal(q.crouching, true);
  step(q, { jump: true }, roof);
  assert.equal(q.grounded, true);
  const tallRoof = {
    ...map,
    boxes: [{ id: "ceiling", x: 0, y: 2.25, z: 0, w: 5, h: 0.5, d: 5 }],
  };
  const r = player();
  let maxY = 0;
  for (let i = 0; i < 30; i++) {
    step(r, { jump: true }, tallRoof);
    maxY = Math.max(maxY, r.y);
  }
  assert.ok(maxY <= 0.351);
});
test("sprint jumps retain horizontal momentum while air steering stays bounded", () => {
  const p = player({ vz: -9 });
  step(p, { forward: true, sprint: true, jump: true });
  for (let i = 0; i < 10; i++) step(p, {});
  assert.ok(Math.hypot(p.vx, p.vz) > 8);
  assert.ok(p.y > 0);
  for (let i = 0; i < 10; i++) step(p, { right: true });
  assert.ok(Math.hypot(p.vx, p.vz) <= 10.8);
});
