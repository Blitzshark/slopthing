import test from "node:test";
import assert from "node:assert/strict";
import { Arena } from "../simulation.js";
import { SPELLS, SPELL_IDS } from "../public/spells.js";
import { sampleRune } from "../public/gestures.js";
const ticks = (a, n) => {
  for (let i = 0; i < n; i++) a.tick();
};
function duel() {
  const a = new Arena({ bots: 0 }),
    p = a.add("Caster"),
    q = a.add("Opponent");
  a.join(p);
  a.join(q);
  a.phase = "active";
  p.spells = [...SPELL_IDS];
  q.spells = [...SPELL_IDS];
  return { a, p, q };
}
const cast = (a, p, id) => a.cast(p, sampleRune(id));
test("drawing identifies a different available spell without selecting it", () => {
  const { a, p } = duel();
  p.selected = p.spells.indexOf("shield");
  assert.ok(cast(a, p, "fireball"));
  assert.equal(p.castSpell, "fireball");
  assert.ok(cast(a, p, "heal"));
  assert.equal(p.castSpell, "heal");
});
for (const id of [
  "spark",
  "icelance",
  "vines",
  "silence",
  "poison",
  "lifesteal",
  "chain",
  "pistol",
  "shotgun",
  "rocket",
])
  test(id + " has authoritative hits across the wider gap", () => {
    const { a, p, q } = duel();
    if (id === "lifesteal") p.health = 40;
    if (id === "icelance") q.shield = a.time + 14;
    assert.ok(cast(a, p, id));
    ticks(a, Math.ceil((37 / SPELLS[id].speed + 1) * 60));
    assert.ok(q.health < 100, id);
    if (id === "icelance") assert.equal(q.shield, 0);
    if (id === "lifesteal") assert.equal(p.health, 54);
    if (id === "silence") assert.ok(q.silencedUntil > a.time);
    if (id === "poison") assert.ok(q.poisonUntil > a.time);
    if (id === "chain") assert.ok(q.cooldowns.shield > 0);
    if (id === "pistol") assert.equal(q.health, 76);
    if (id === "shotgun") assert.equal(q.health, 76);
    if (id === "rocket") assert.equal(q.health, 62);
  });
test("lightning permits a reaction shield; a shield already up protects during Meteor cinematic", () => {
  for (const id of ["lightning", "meteor"]) {
    const { a, p, q } = duel();
    if (id === "meteor") assert.ok(cast(a, q, "shield"));
    assert.ok(cast(a, p, id));
    assert.equal(q.health, 100);
    assert.ok(a.fields.some((f) => f.spell === id));
    ticks(a, 60);
    if (id === "lightning") assert.ok(cast(a, q, "shield"));
    else assert.equal(cast(a, q, "shield"), false);
    ticks(a, 260);
    assert.equal(q.health, 100);
  }
});
test("Mend restores health in four pulses; venom blocks the pulses", () => {
  for (const poisoned of [false, true]) {
    const { a, p } = duel();
    p.health = 40;
    if (poisoned) {
      p.poisonUntil = 10;
      p.poisonTick = 100;
    }
    cast(a, p, "heal");
    ticks(a, 250);
    assert.equal(p.health, poisoned ? 40 : 68);
  }
});
test("Phase allows a projectile to pass without damage", () => {
  const { a, p, q } = duel();
  cast(a, p, "fireball");
  ticks(a, 660);
  cast(a, q, "blink");
  ticks(a, 180);
  assert.equal(q.health, 100);
  assert.ok(q.phasedUntil > 0);
});
test("Prism consumes one incoming spell and refunds mana without reflecting it", () => {
  const { a, p, q } = duel();
  cast(a, p, "fireball");
  ticks(a, 660);
  q.mana = 30;
  cast(a, q, "prism");
  ticks(a, 80);
  assert.equal(q.health, 100);
  assert.equal(q.prismUntil, 0);
  assert.equal(a.shots.length, 0);
  assert.ok(q.mana > 30);
});
test("Phoenix revives once and does not end the round", () => {
  const { a, p, q } = duel();
  cast(a, q, "phoenix");
  a.hurt(q, 100, p.id);
  assert.equal(q.health, 25);
  assert.equal(q.phoenixUntil, 0);
  assert.equal(a.phase, "active");
  ticks(a, 330);
  a.hurt(q, 100, p.id);
  assert.equal(a.phase, "roundover");
});
test("Singularity absorbs enemy fire before collapsing for damage", () => {
  const { a, p, q } = duel();
  cast(a, q, "fireball");
  ticks(a, 360);
  cast(a, p, "blackhole");
  ticks(a, 280);
  assert.ok(a.fields.find((f) => f.spell === "blackhole").charges > 0);
  assert.equal(p.health, 100);
  ticks(a, 110);
  assert.ok(q.health <= 68);
});
test("Tempest slows enemy outgoing spells and deals repeated damage", () => {
  const { a, p, q } = duel();
  cast(a, p, "tornado");
  cast(a, q, "fireball");
  ticks(a, 1);
  assert.ok(a.shots[0].speed < SPELLS.fireball.speed);
  ticks(a, 310);
  assert.ok(q.health < 100);
});
test("Stone Sentinel throws boulders; storm has four distinct pulses", () => {
  for (const id of ["golem", "storm"]) {
    const { a, p, q } = duel();
    cast(a, p, id);
    ticks(a, id === "golem" ? 1600 : 700);
    assert.ok(q.health <= 60, id);
    assert.equal(a.fields.filter((f) => f.spell === id).length, 0);
  }
});
test("freeze, silence, unavailable runes and malformed input never spend mana", () => {
  const { a, p } = duel();
  p.silencedUntil = 3;
  assert.equal(cast(a, p, "pistol"), false);
  p.silencedUntil = 0;
  p.freeze = 1;
  assert.equal(cast(a, p, "meteor"), false);
  p.freeze = 0;
  p.spells = ["shield"];
  assert.equal(cast(a, p, "heal"), false);
  assert.equal(p.mana, 100);
  assert.equal(a.cast(p, [[Infinity, NaN]]), false);
});
