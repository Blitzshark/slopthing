import test from "node:test";
import assert from "node:assert/strict";
import { WAND_IDS } from "../public/cosmetics.js";
import { Arena } from "../simulation.js";
import { SPELLS } from "../public/spells.js";
import { sampleRune } from "../public/gestures.js";
import { FIELD_TIMING, PROJECTILE_LIFETIME } from "../public/pacing.js";
const ticks = (a, n) => {
  for (let i = 0; i < n; i++) a.tick();
};
function duel() {
  const a = new Arena({ bots: 0 }),
    p = a.add("Caster"),
    q = a.add("Target");
  a.join(p);
  a.join(q);
  a.phase = "active";
  return { a, p, q };
}
test("slower magical projectiles give at least four seconds to react; gun shots also travel", () => {
  for (const [id, s] of Object.entries(SPELLS)) {
    if (!s.speed) continue;
    if (s.kind === "gun" && id !== "rocket")
      assert.ok(36.6 / s.speed >= 2.5, id);
    else assert.ok(36.6 / s.speed >= 4, id);
  }
  const { a, p, q } = duel();
  p.spells = ["fireball"];
  a.cast(p, sampleRune("fireball"));
  ticks(a, 660);
  assert.equal(q.health, 100);
  ticks(a, 100);
  assert.equal(q.health, 70);
  assert.ok(PROJECTILE_LIFETIME > 24);
});
test("delayed attacks share authoritative impact times with their visual telegraphs", () => {
  for (const id of ["meteor", "lightning", "storm", "blackhole"]) {
    const { a, p, q } = duel();
    p.spells = [id];
    a.cast(p, sampleRune(id));
    const f = a.fields[0];
    assert.equal(f.triggerAt - f.born, FIELD_TIMING[id].delay);
    assert.equal(f.interval, FIELD_TIMING[id].interval);
    ticks(a, Math.floor(FIELD_TIMING[id].delay * 60) - 2);
    assert.equal(q.health, 100, id);
    ticks(a, 5);
    assert.ok(q.health < 100, id);
  }
});
test("wand choices persist across respawns without altering combat stats or outcomes", () => {
  for (const wand of [...WAND_IDS, "none"]) {
    const { a, p, q } = duel();
    p.wand = wand;
    a.respawn(p);
    assert.equal(p.wand, wand);
    p.spells = ["fireball"];
    a.cast(p, sampleRune("fireball"));
    assert.equal(p.mana, 88);
    assert.equal(a.shots[0].speed, 3);
    ticks(a, 760);
    assert.equal(q.health, 70);
    assert.equal(a.snapshot().players.find((s) => s.id === p.id).wand, wand);
  }
});
