const test = require("node:test"),
  assert = require("node:assert/strict");
const { Game, DEF, CELL, DT, position, TOWERS } = require("../public/core.js");
const { TowerPreview } = require("../public/almanac.js");
function fixture(kind, level = 1) {
  const p = new TowerPreview(kind);
  p.setLevel(level);
  const g = p.game,
    t = p.tower;
  g.enemies = g.enemies.slice(0, 1);
  const e = g.enemies[0];
  e.progress = 5 * CELL;
  Object.assign(e, position(g.arena, 0, e.progress));
  e.speed = 0;
  e.hp = e.maxHp = 1e6;
  return { p, g, t, e };
}
test("the roster contains only the originals without Beacon, the retained reworks, Magician, Reaper, Driller and Mirror", () => {
  assert.deepEqual(
    TOWERS.map((d) => d.id),
    [
      "scout",
      "cannon",
      "freezer",
      "tesla",
      "farm",
      "sniper",
      "flame",
      "mortar",
      "drone",
      "prism",
      "pressure-chef",
      "rail-marshal",
      "pufferfish",
      "sandcastle",
      "kite-keeper",
      "juggler",
      "bonsai",
      "paint-mixer",
      "bonewright",
      "scarecrow",
      "photocopier",
      "survey-saucer",
      "ranger",
      "chronologist",
      "warden",
      "magician",
      "reaper",
      "driller",
      "boxer",
      "mimic",
      "hydra",
      "pinball",
      "stitchwitch",
      "bubbleworks",
      "wrecking-ball",
      "paperwright",
      "mycelium",
      "scrap-magnet",
      "beekeeper",
      "cathedral-bell",
      "grandmaster",
      "mirror",
    ],
  );
  for (const d of TOWERS) assert.notEqual(d.family, "ricochet");
  assert.equal(DEF.sawmill, undefined);
  assert.equal(DEF.beacon, undefined);
});
test("Flamethrower deals continuous per-step damage without creating bullets or waiting for a shot cooldown", () => {
  const { g, t, e } = fixture("flame");
  t.fireAt = 1e9;
  const dps = g.stats(t).damage / g.stats(t).rate,
    initial = e.hp;
  for (let i = 0; i < 12; i++) {
    const before = e.hp;
    g.updateFlamethrower(t, DT);
    assert.ok(e.hp < before);
    assert.equal(t.streaming, true);
    g.time += DT;
  }
  assert.ok(Math.abs(initial - e.hp - dps * 12 * DT) < 1e-7);
  assert.equal(g.shots.length, 0);
  assert.ok(!g.events.some((e) => e.type === "flame" || e.type === "shot"));
  e.progress = 0;
  Object.assign(e, position(g.arena, 0, 0));
  g.updateFlamethrower(t, DT);
  assert.equal(t.streaming, false);
});
test("stream damage is stable across step sizes and interruption stops the stream immediately", () => {
  const a = fixture("flame"),
    b = fixture("flame");
  for (let i = 0; i < 60; i++) a.g.updateFlamethrower(a.t, DT);
  for (let i = 0; i < 120; i++) b.g.updateFlamethrower(b.t, DT / 2);
  assert.ok(Math.abs(a.e.hp - b.e.hp) < 1e-6);
  a.t.stunUntil = 10;
  const hp = a.e.hp;
  a.g.updateFlamethrower(a.t, DT);
  assert.equal(a.t.streaming, false);
  assert.equal(a.e.hp, hp);
});
test("Ranger marks have five-second duration, bounded random multipliers and correct cooldown ranges", () => {
  for (const level of [1, 6]) {
    const multipliers = new Set();
    for (let seed = 0; seed < 30; seed++) {
      const { g, t, e } = fixture("ranger", level);
      g.seed = seed;
      g.updateRanger(t);
      assert.equal(e.rangerMarkUntil, g.time + 5);
      assert.ok(e.rangerMultiplier >= 1.25 && e.rangerMultiplier <= 1.5);
      multipliers.add(e.rangerMultiplier.toFixed(3));
      assert.ok(t.markAt - g.time >= (level === 6 ? 2 : 5));
      assert.ok(t.markAt - g.time <= (level === 6 ? 5 : 10));
    }
    assert.ok(multipliers.size > 10);
  }
});
test("all allied hits benefit from the Ranger mark without stacking the exposed bonus above the mark", () => {
  const { g, t, e } = fixture("ranger");
  g.updateRanger(t);
  e.exposedUntil = g.time + 3;
  const multiplier = e.rangerMultiplier;
  const hp = e.hp;
  g.hit(e, 100, 0, true);
  assert.ok(Math.abs(hp - e.hp - 100 * multiplier) < 1e-7);
  g.time = 5.01;
  const next = e.hp;
  g.hit(e, 100, 0, true);
  assert.equal(next - e.hp, 100);
});
test("max Ranger calls an animal from the base that advances, bites and blocks enemies", () => {
  const { g, t, e } = fixture("ranger", 6);
  g.updateRanger(t);
  g.time = 10.1;
  g.updateRanger(t);
  const animal = g.devices.find((d) => d.form === "animal");
  assert.ok(animal);
  assert.equal(animal.progress, g.arena.paths[0].total);
  assert.ok(animal.speed < 0);
  e.progress = animal.progress - 35;
  Object.assign(e, position(g.arena, 0, e.progress));
  const hp = e.hp;
  for (let i = 0; i < 30; i++) {
    g.time += DT;
    g.updateDevices(DT);
  }
  assert.ok(e.hp < hp);
  assert.ok(e.slowUntil > 0);
  assert.ok(animal.hp < animal.maxHp);
});
