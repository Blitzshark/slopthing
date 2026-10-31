import test from "node:test";
import assert from "node:assert/strict";
import { Arena } from "../simulation.js";
import { SPELL_IDS } from "../public/spells.js";
import { sampleRune } from "../public/gestures.js";
import { CINEMATIC_DURATION } from "../public/pacing.js";
const ticks = (a, n) => {
  for (let i = 0; i < n; i++) a.tick();
};
function duel() {
  const a = new Arena({ bots: 0 }),
    p = a.add("Caster"),
    q = a.add("Rival");
  a.join(p);
  a.join(q);
  a.phase = "active";
  p.spells = [...SPELL_IDS];
  q.spells = [...SPELL_IDS];
  return { a, p, q };
}
test("cinematics are authoritative, cannot overlap and freeze unrelated shots without aging them", () => {
  const { a, p, q } = duel();
  assert.ok(a.cast(q, sampleRune("fireball")));
  ticks(a, 30);
  const b = a.shots[0],
    before = { x: b.x, y: b.y, z: b.z, life: b.life },
    remaining = a.endsAt - a.time;
  assert.ok(a.cast(p, sampleRune("meteor")));
  const shared = a.snapshot().cinematic;
  assert.equal(shared.owner, p.id);
  assert.equal(shared.side, p.side);
  assert.equal(shared.until - shared.start, CINEMATIC_DURATION.meteor);
  assert.equal(a.cast(q, sampleRune("dragon")), false);
  assert.equal(a.cast(p, sampleRune("shield")), false);
  ticks(a, 180);
  assert.deepEqual({ x: b.x, y: b.y, z: b.z, life: b.life }, before);
  assert.ok(Math.abs(a.endsAt - a.time - remaining) < 0.001);
  assert.equal(p.health, 100);
  ticks(a, Math.ceil(CINEMATIC_DURATION.meteor * 60));
  assert.equal(a.snapshot().cinematic, null);
  assert.ok(b.life < before.life);
  assert.notEqual(b.z, before.z);
});
test("the featured rocket runs during its cinematic while older rockets and gun volleys wait", () => {
  const { a, p, q } = duel();
  a.cast(q, sampleRune("pistol"));
  const tasks = a.pending.map((t) => t.at);
  assert.ok(a.cast(p, sampleRune("rocket")));
  ticks(a, 30);
  assert.equal(a.pending.filter((t) => t.owner === q.id).length, 3);
  assert.ok(
    a.pending.filter((t) => t.owner === q.id).every((t, i) => t.at > tasks[i]),
  );
  assert.ok(a.shots.some((b) => b.owner === p.id && b.spell === "rocket"));
});
test("cinematic knockouts finish after the complete sequence, then unblock the next round", () => {
  const { a, p, q } = duel();
  q.health = 1;
  assert.ok(a.cast(p, sampleRune("meteor")));
  ticks(a, 275);
  assert.equal(q.health, 0);
  assert.equal(a.phase, "active");
  assert.ok(a.snapshot().cinematic);
  assert.equal(p.kills, 0);
  ticks(a, 80);
  assert.equal(a.phase, "roundover");
  assert.equal(a.snapshot().cinematic, null);
  assert.equal(p.kills, 1);
  ticks(a, 250);
  assert.equal(a.cinematic, null);
  assert.equal(a.pendingFinish, null);
});
