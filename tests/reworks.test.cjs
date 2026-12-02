const test = require("node:test"),
  assert = require("node:assert/strict");
const { Game, DEF, LEVELS, DT, CELL, position } = require("../public/core.js");
const { TowerPreview } = require("../public/almanac.js");
function fixture(kind, level = 6) {
  const p = new TowerPreview(kind);
  p.setLevel(level);
  const g = p.game,
    t = p.tower;
  g.enemies = [];
  g.shots = [];
  g.devices = [];
  g.events = [];
  t.fireAt = 1e9;
  return { p, g, t };
}
function foe(g, kind = "crawler", progress = CELL * 5) {
  const e = g.spawn(kind, 0, progress, false);
  e.hp = e.maxHp = 1e7;
  e.speed = 40;
  e.armor = 0;
  e.shield = 0;
  return e;
}
test("six removed actives stay disabled at every tier, while their ordinary attacks and passives remain", () => {
  for (const kind of ["drone", "farm", "flame", "freezer", "tesla", "prism"]) {
    const { p, g, t } = fixture(kind);
    foe(g);
    assert.equal(DEF[kind].activeAbility, false);
    assert.equal(g.abilityUnlocked(t), false);
    assert.equal(g.abilities(0).length, 0);
    assert.equal(p.useAbility().ok, false);
    if (kind === "farm") assert.ok(g.income(t) > 0);
    else {
      g.fire(t);
      assert.ok(g.shots.length > 0 || g.events.length > 0 || t.streaming);
    }
  }
});
test("Warden max-tier airstrike has a long cooldown, steers independently by player and detonates with heavy area damage", () => {
  const { g, t } = fixture("warden", 5);
  const e = foe(g);
  assert.equal(g.ability(0, t).ok, false);
  t.level = 6;
  t.abilityReady = 0;
  assert.equal(g.ability(0, t).ok, true);
  assert.ok(DEF.warden.cooldown >= 100);
  const a = g.airstrikeFor(0);
  assert.ok(a);
  assert.equal(g.airstrikeFor(1), undefined);
  const x = a.x;
  g.guideAirstrike(0, 1, 0);
  g.time = 0.5;
  g.updateAirstrikes(0.2);
  assert.ok(a.x > x);
  assert.equal(g.guideAirstrike(1, 1, 1), false);
  a.x = e.x;
  a.y = e.y;
  const hp = e.hp;
  assert.equal(g.diveAirstrike(0).ok, true);
  g.updateAirstrikes(DT);
  assert.equal(g.airstrikes.length, 0);
  assert.ok(hp - e.hp > 30000);
  assert.equal(g.ability(0, t).ok, false);
  assert.ok(g.events.some((e) => e.type === "airstrike"));
});
test("airstrike steering is clamped to the map, preserves the missile on save, and clears held input on restore", () => {
  const { g, t } = fixture("warden");
  foe(g);
  t.abilityReady = 0;
  g.ability(0, t);
  g.guideAirstrike(0, -1, -1);
  g.updateAirstrikes(100);
  const a = g.airstrikeFor(0);
  assert.ok(a.x >= CELL * 0.5 && a.y >= CELL * 0.5);
  const r = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.equal(r.airstrikeFor(0).x, a.x);
  assert.equal(r.airstrikeFor(0).inputX, 0);
  r.time = r.airstrikeFor(0).impactAt + 0.01;
  r.updateAirstrikes(DT);
  assert.equal(r.airstrikes.length, 0);
});
test("Chrono active reverses normal enemies for five seconds and bosses for 2.5 with no forward attacks or path underflow", () => {
  const { g, t } = fixture("chronologist");
  const normal = foe(g),
    boss = foe(g, "boss");
  boss.air = false;
  boss.burrowUntil = 0;
  t.abilityReady = 0;
  assert.equal(g.ability(0, t).ok, true);
  assert.equal(normal.timeRewindUntil - g.time, 5);
  assert.equal(boss.timeRewindUntil - g.time, 2.5);
  const progress = normal.progress;
  g.time = 1;
  g.updateEnemy(normal, DT);
  assert.ok(normal.progress < progress);
  assert.ok(g.enemyVelocity(normal) < 0);
  normal.progress = 0.1;
  g.updateEnemy(normal, 1);
  assert.equal(normal.progress, 0);
  assert.equal(normal.dead, false);
  normal.speed = 40;
  g.time = 5.01;
  g.updateEnemy(normal, DT);
  assert.ok(normal.progress > 0);
  const r = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.equal(r.enemies[0].timeRewindUntil, normal.timeRewindUntil);
});
test("Magician throws exactly 52 cards every thirty seconds, with thirteen cards per suit and four distinct status effects", () => {
  const { g, t } = fixture("magician", 1);
  foe(g);
  g.updateMagician(t);
  assert.equal(t.deckAt, 30);
  g.time = 29.99;
  g.updateMagician(t);
  assert.equal(g.shots.length, 0);
  g.time = 30;
  g.updateMagician(t);
  assert.equal(g.shots.length, 52);
  for (const suit of ["hearts", "clubs", "diamonds", "spades"])
    assert.equal(g.shots.filter((s) => s.suit === suit).length, 13);
  assert.equal(new Set(g.shots.map((s) => s.element)).size, 4);
  assert.equal(t.deckAt, 60);
  g.updateMagician(t);
  assert.equal(g.shots.length, 52);
  const r = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.equal(r.shots.filter((s) => s.suit).length, 52);
});
test("Magician hat is thrown ahead of the enemy line and its deterministic half-chance produces a rabbit or sixteen supporters after landing", () => {
  for (const [roll, type] of [
    [0.25, "troops"],
    [0.75, "rabbit"],
  ]) {
    const { p, g, t } = fixture("magician");
    const e = foe(g);
    g.towerRandom = () => roll;
    assert.equal(p.useAbility().ok, true);
    assert.equal(g.devices.length, 0);
    const h = t.magicHat;
    assert.ok(
      h.progress > e.progress && h.progress < g.arena.paths[e.lane].total,
    );
    assert.equal(h.mode, type);
    const r = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
    assert.equal(r.towers[0].magicHat.mode, type);
    g.time = h.landAt + 0.01;
    g.updateMagician(t);
    assert.equal(g.devices.length, type === "troops" ? 16 : 1);
    assert.ok(g.devices.every((d) => d.progress === h.progress && d.speed < 0));
    if (type === "rabbit") assert.equal(g.devices[0].vehicle, "rabbit");
    g.updateMagician(t);
    assert.equal(g.devices.length, type === "troops" ? 16 : 1);
  }
});
test("Ranger arrows travel fast with crossbow impacts, and Reaper mastery damage is nerfed without removing kill healing", () => {
  const { g, t } = fixture("ranger");
  foe(g);
  g.fire(t);
  const s = g.shots[0];
  assert.equal(s.arrow, true);
  assert.ok(s.at - s.born < 0.25);
  const r = fixture("reaper");
  assert.equal(
    r.g.stats(r.t).damage,
    DEF.reaper.damage * LEVELS[6].damage * 0.65,
  );
});
