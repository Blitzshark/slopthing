import test from "node:test";
import assert from "node:assert/strict";
import {
  canSpectate,
  selectSpectator,
  spectatorTargets,
} from "../public/spectator.js";
import { createRagdoll, stepRagdoll } from "../public/ragdoll.js";

test("only dead Classic players can spectate, and targets are living teammates", () => {
  const self = { id: "self", active: true, hp: 0, team: "red" };
  const state = {
    mode: "classic",
    phase: "active",
    players: [
      self,
      { id: "a", hp: 100, team: "red" },
      { id: "b", hp: 40, team: "red" },
      { id: "enemy", hp: 100, team: "blue" },
      { id: "dead", hp: 0, team: "red" },
    ],
  };
  assert.equal(canSpectate(state, self), true);
  assert.deepEqual(
    spectatorTargets(state, self).map((p) => p.id),
    ["a", "b"],
  );
  assert.equal(selectSpectator(state, self, "a", 1).id, "b");
  assert.equal(selectSpectator(state, self, "a", -1).id, "b");
  state.players[1].hp = 0;
  assert.equal(selectSpectator(state, self, "a").id, "b");
  state.players[2].hp = 0;
  assert.equal(selectSpectator(state, self, "b"), null);
  for (const mode of ["tdm", "secure", "frontlines"]) {
    state.mode = mode;
    assert.equal(canSpectate(state, self), false);
  }
  state.mode = "classic";
  assert.equal(canSpectate(state, { ...self, hp: 100 }), false);
  state.phase = "results";
  assert.equal(canSpectate(state, self), false);
});

test("ragdolls preserve connected limbs and settle above the floor and outside cover", () => {
  const body = createRagdoll({
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    deathVelocity: { x: 5, y: 4, z: 1 },
  });
  const initial = body.points[0].x;
  const map = {
    boxes: [{ id: "wall", x: 3, y: 2, z: 0, w: 1, h: 4, d: 6 }],
    destroyed: [],
  };
  for (let n = 0; n < 520; n++) stepRagdoll(body, map, 1 / 60);
  assert.ok(body.points[0].x > initial + 0.2);
  for (const p of body.points) {
    assert.ok([p.x, p.y, p.z].every(Number.isFinite));
    assert.ok(p.y >= p.r - 0.001);
    assert.ok(!(p.x > 2.5 && p.x < 3.5 && p.y < 4 && Math.abs(p.z) < 3));
  }
  for (const { a, b, length } of body.constraints) {
    const p = body.points[a],
      q = body.points[b];
    assert.ok(
      Math.abs(Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) - length) < 0.15,
    );
  }
});
