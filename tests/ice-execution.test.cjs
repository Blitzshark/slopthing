const test = require("node:test"),
  assert = require("node:assert/strict");
const { Game, DT, CELL, position, DEF } = require("../public/core.js");
const { TowerPreview } = require("../public/almanac.js");
function fixture(kind, level = 6) {
  const p = new TowerPreview(kind);
  p.setLevel(level);
  const g = p.game,
    t = p.tower;
  g.enemies = [];
  g.shots = [];
  g.events = [];
  t.fireAt = 1e9;
  return { p, g, t };
}
function victim(g, kind = "crawler", progress = CELL * 5) {
  const e = g.spawn(kind, 0, progress, false);
  e.hp = e.maxHp = 1e6;
  e.speed = 0;
  e.armor = 0;
  e.shield = 0;
  return e;
}
function tick(g, seconds) {
  for (let i = 0; i < seconds / DT; i++) g.advance(DT);
}
test("Freezer ice cubes unlock at level 4 with increasing chances and apply only on successful rolls", () => {
  const { g } = fixture("freezer"),
    e = victim(g);
  for (let level = 1; level <= 3; level++)
    assert.equal(g.tryIceCube(e, level, 0), false);
  for (const [level, chance] of [
    [4, 0.15],
    [5, 0.24],
    [6, 0.35],
  ]) {
    e.iceCubeImmuneUntil = 0;
    assert.equal(g.tryIceCube(e, level, chance), false);
    assert.equal(g.tryIceCube(e, level, chance - 0.001), true);
    assert.equal(e.iceCubeUntil - g.time, 2);
  }
  assert.equal(g.tryIceCube(e, 6, undefined), false);
  assert.equal(g.tryIceCube(e, 6, null), false);
});
test("Ice cubes stop movement, thaw naturally, and cannot chain-lock the same enemy", () => {
  const { g } = fixture("freezer"),
    e = victim(g);
  e.speed = 50;
  assert.equal(g.tryIceCube(e, 6, 0), true);
  const progress = e.progress;
  g.updateEnemy(e, DT);
  assert.equal(e.progress, progress);
  assert.equal(g.tryIceCube(e, 6, 0), false);
  g.time = e.iceCubeUntil + 0.01;
  g.updateEnemy(e, DT);
  assert.ok(e.progress > progress);
  assert.equal(g.tryIceCube(e, 6, 0), false);
  g.time = e.iceCubeImmuneUntil + 0.01;
  assert.equal(g.tryIceCube(e, 6, 0), true);
});
test("Minibosses and bosses resist ice duration; flying and burrowed targets cannot be cubed", () => {
  const { g } = fixture("freezer");
  for (const [kind, duration] of [
    ["crawler", 2],
    ["bulwark", 1.1],
    ["boss", 0.45],
  ]) {
    const e = victim(g, kind);
    e.air = false;
    e.burrowUntil = 0;
    assert.equal(g.tryIceCube(e, 6, 0), true);
    assert.equal(e.iceCubeUntil - g.time, duration);
  }
  assert.equal(g.tryIceCube(victim(g, "air"), 6, 0), false);
  const b = victim(g);
  b.burrowUntil = 5;
  assert.equal(g.tryIceCube(b, 6, 0), false);
});
test("Freezer projectile carries its deterministic roll and restores the ice cube and immunity through saves", () => {
  const { g, t } = fixture("freezer"),
    e = victim(g);
  g.fire(t);
  assert.ok(Number.isFinite(g.shots[0].iceRoll));
  g.shots[0].iceRoll = 0;
  t.fireAt = 1e9;
  const save = JSON.parse(JSON.stringify(g.serialize()));
  assert.equal(Game.restore(save).shots[0].iceRoll, 0);
  tick(g, 0.4);
  assert.ok(e.iceCubeUntil > g.time);
  const restored = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.equal(restored.enemies[0].iceCubeUntil, e.iceCubeUntil);
  assert.equal(restored.enemies[0].iceCubeImmuneUntil, e.iceCubeImmuneUntil);
});
test("Sniper has no active ability or ability rail entry, regardless of tier and wave", () => {
  const { p, g, t } = fixture("sniper");
  assert.equal(DEF.sniper.activeAbility, false);
  g.wave = 100;
  assert.equal(g.abilityUnlocked(t), false);
  assert.deepEqual(g.abilities(0), []);
  assert.equal(g.ability(0, t).ok, false);
  assert.equal(p.useAbility().ok, false);
  assert.match(g.upgradeNote({ ...t, level: 5 }), /Automatically/);
});
test("Execution waits ten seconds, holds normal firing while the reticle charges and fires only once", () => {
  const { g, t } = fixture("sniper"),
    e = victim(g);
  g.wave = 1;
  g.time = 9.99;
  g.updateSniper(t);
  assert.equal(t.snipeLock, null);
  g.time = 10;
  g.updateSniper(t);
  assert.ok(t.snipeLock);
  const end = t.snipeLock.fireAt;
  const hp = e.hp;
  g.fire(t);
  assert.equal(e.hp, hp);
  g.time = end - 0.01;
  g.updateSniper(t);
  assert.equal(e.hp, hp);
  g.time = end + 0.01;
  g.updateSniper(t);
  assert.equal(e.dead, true);
  assert.equal(t.snipeLock, null);
  assert.equal(g.events.filter((e) => e.type === "deadshot").length, 1);
  assert.equal(t.deadshotReadyAt, 20);
  g.updateSniper(t);
  assert.equal(g.events.filter((e) => e.type === "deadshot").length, 1);
});
test("Execution kills normal enemies, removes 50% of miniboss maximum health and 25% of boss maximum health, independent of armor, shields and marks", () => {
  for (const [kind, fraction] of [
    ["crawler", 1],
    ["bulwark", 0.5],
    ["boss", 0.25],
  ]) {
    const { g, t } = fixture("sniper"),
      e = victim(g, kind);
    e.burrowUntil = 0;
    e.armor = 0.8;
    e.shield = 10000;
    e.rangerMultiplier = 1.5;
    e.rangerMarkUntil = 100;
    t.deadshotReadyAt = 0;
    g.updateSniper(t);
    g.time = t.snipeLock.fireAt + 0.01;
    g.updateSniper(t);
    if (fraction === 1) assert.equal(e.dead, true);
    else assert.equal(e.hp, e.maxHp * (1 - fraction));
    assert.equal(e.shield, 10000);
  }
});
test("Dead or escaped targets and disruption cancel the lock without shooting another enemy", () => {
  for (const mode of ["dead", "range", "stun"]) {
    const { g, t } = fixture("sniper"),
      e = victim(g),
      other = victim(g);
    t.deadshotReadyAt = 0;
    g.updateSniper(t);
    if (mode === "dead") e.dead = true;
    if (mode === "range") e.x = t.x + g.stats(t).range + 1;
    if (mode === "stun") t.stunUntil = 10;
    g.time = 3;
    g.updateSniper(t);
    assert.equal(t.snipeLock, null);
    assert.equal(other.hp, other.maxHp);
    assert.ok(!g.events.some((e) => e.type === "deadshot"));
  }
});
test("Execution target, charge progress and ten-second cadence survive saving; downgrading removes the passive lock", () => {
  const { p, g, t } = fixture("sniper");
  victim(g, "bulwark");
  t.deadshotReadyAt = 0;
  g.updateSniper(t);
  g.time = 1;
  const r = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.deepEqual(r.towers[0].snipeLock, t.snipeLock);
  assert.equal(r.towers[0].deadshotReadyAt, t.deadshotReadyAt);
  r.time = 2.41;
  r.updateSniper(r.towers[0]);
  assert.equal(r.enemies[0].hp, 5e5);
  p.setLevel(5);
  assert.equal(t.snipeLock, null);
  assert.equal(t.deadshotReadyAt, null);
  p.setLevel(6);
  assert.equal(t.deadshotReadyAt, g.time + 10);
});
