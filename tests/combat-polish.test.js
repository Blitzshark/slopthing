import test from "node:test";
import assert from "node:assert/strict";
import { Match } from "../battle.js";
import { PIECES } from "../public/rules.js";
import { shotDistance, combatEye } from "../public/combat.js";
function duel(type = "p") {
  const m = new Match("T", () => 0.5);
  m.people = { w: true, b: true };
  m.move("w", "e2", "e4");
  m.move("b", "d7", "d5");
  m.move("w", "e4", "d5");
  m.time = m.duel.start;
  m.duel.arena.cover = [];
  const p = m.duel.players.w,
    q = m.duel.players.b;
  p.type = type;
  p.ammo = PIECES[type].mag;
  Object.assign(p, { x: 0, z: 5, yaw: 0, pitch: 0 });
  Object.assign(q, { x: 0, z: -5 });
  return { m, p, q };
}
function step(m, n, input) {
  for (let i = 0; i < n * 60; i++) {
    if (input) m.input("w", input);
    m.tick();
  }
}
test("every weapon stops at solid cover; boundary walls and the floor stop ray effects too", () => {
  for (const type of Object.keys(PIECES)) {
    const { m, p, q } = duel(type);
    m.duel.arena.cover = [[0, 0, 0, 4, 4, 2]];
    m.shoot(p);
    assert.equal(q.health, 100, type);
    assert.ok(
      m.events
        .filter((e) => e.type === "shot")
        .every((e) => Math.abs(e.end.z - 1) < 1e-8),
    );
  }
  const { m } = duel();
  const a = m.duel.arena;
  assert.equal(
    shotDistance({ x: 0, y: 1.5, z: 0 }, { x: 0, y: 0, z: -1 }, 100, a),
    22,
  );
  assert.equal(
    shotDistance({ x: 0, y: 1.5, z: 0 }, { x: 0, y: -1, z: 0 }, 100, a),
    1.5,
  );
});
test("shotgun has lower close damage, strong falloff and no long-distance damage", () => {
  const damage = (d) => {
    const { m, p, q } = duel("n");
    p.z = d / 2;
    q.z = -d / 2;
    p.pitch = Math.atan2(-0.55, d);
    m.shoot(p);
    return 100 - q.health;
  };
  assert.ok(damage(3) > 0 && damage(3) < 43);
  assert.ok(damage(12) < damage(3));
  assert.equal(damage(24), 0);
  assert.ok(PIECES.n.interval >= 1);
  assert.equal(PIECES.n.mag, 5);
});
test("sprint accelerates, consumes stamina and crouch during sprint enters a timed slide", () => {
  const { m, p } = duel();
  step(m, 0.7, { forward: 1, sprint: true, yaw: 0 });
  assert.ok(Math.hypot(p.vx, p.vz) > 6);
  assert.ok(p.stamina < 100);
  m.input("w", { forward: 1, sprint: true, crouch: true, yaw: 0 });
  m.tick();
  assert.ok(p.slideUntil > m.time);
  assert.ok(p.stamina < 75);
  const until = p.slideUntil;
  step(m, 0.9, { forward: 1, sprint: true, crouch: true, yaw: 0 });
  assert.ok(m.time > until);
  assert.equal(p.slideUntil, until);
  assert.ok(p.eyeHeight < 1.1);
});
test("lean offset is server-smoothed and clipped before entering a wall", () => {
  const { m, p } = duel();
  step(m, 0.4, { lean: 1, yaw: 0 });
  assert.ok(p.lean > 0.9);
  m.duel.arena.cover = [[0.5, 0, 5, 0.3, 4, 2]];
  const eye = combatEye(p, m.duel.arena);
  assert.ok(eye.x < 0.35);
  assert.ok(eye.x >= 0);
  assert.equal(eye.z, p.z);
});
test("a lethal shot freezes a shared execution and resolves chess exactly once afterward", () => {
  const { m, p, q } = duel("k");
  q.health = 20;
  p.pitch = Math.atan2(-0.55, 10);
  m.shoot(p);
  assert.equal(m.phase, "cinematic");
  assert.equal(m.chess.get("e4").color, "w");
  assert.equal(m.chess.get("d5").color, "b");
  assert.equal(m.snapshot("w").duel.execution, m.snapshot("b").duel.execution);
  const ammo = p.ammo,
    z = p.z;
  step(m, 2, { forward: 1, fire: true, sprint: true });
  m.shoot(p);
  assert.equal(p.ammo, ammo);
  assert.equal(p.z, z);
  assert.equal(m.phase, "cinematic");
  step(m, 3.7);
  assert.equal(m.phase, "board");
  assert.equal(m.chess.get("d5").color, "w");
  assert.equal(m.chess.get("e4"), undefined);
  assert.equal(m.log.length, 3);
});

test("disconnecting during a duel transfers that seat to a bot without resetting combat or skipping executions", () => {
  const { m, p, q } = duel();
  const old = m.people.b;
  m.leave("b", old);
  assert.equal(m.phase, "duel");
  assert.equal(m.people.b, null);
  const z = q.z;
  step(m, 0.7, { forward: 0 });
  assert.notEqual(q.z, z);
  assert.equal(m.canRematch("w"), false);
  m.beginExecution("w");
  m.leave("w", m.people.w);
  assert.equal(m.phase, "cinematic");
  step(m, 2);
  assert.equal(m.phase, "cinematic");
});
