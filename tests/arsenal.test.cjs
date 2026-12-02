const test = require("node:test"),
  assert = require("node:assert/strict");
const { Game, DEF, TOWERS, DT, CELL, STARTERS } = require("../public/core.js");
const NEW = [
  "ballista",
  "harrier",
  "sawmill",
  "storm-relay",
  "ember-kiln",
  "warden",
];
function fixture(kind, level = 1) {
  const g = new Game({
    count: 1,
    seed: 44,
    loadouts: [[kind, ...STARTERS].slice(0, 5)],
  });
  g.cash = 1e8;
  g.setCursor(0, 4, 7);
  const t = g.place(0).tower;
  t.level = level;
  t.x = 24;
  t.y = 5.5 * CELL;
  g.phase = "playing";
  g.wave = 12;
  g.queue = ["crawler"];
  g.nextSpawn = 1e9;
  const enemies = [1.5, 2.5, 3.5].map((progress) => {
    const e = g.spawn("armored", 0, progress * CELL);
    e.speed = 0;
    e.hp = e.maxHp = 1e6;
    return e;
  });
  return { g, t, enemies };
}
function tick(g, seconds) {
  for (let i = 0; i < Math.ceil(seconds / DT); i++) g.step();
}
function fireOnce(g, t) {
  g.fire(t);
  t.fireAt = 1e8;
}
test("six added towers have distinct attacks, named stages and valid upgrades from level one", () => {
  assert.equal(TOWERS.filter((t) => t.family === "arsenal").length, 6);
  assert.equal(new Set(NEW.map((k) => DEF[k].trait)).size, 6);
  for (const kind of NEW) {
    const { g, t } = fixture(kind);
    t.level = 1;
    for (let level = 1; level <= 6; level++) {
      assert.equal(t.level, level);
      assert.ok(g.upgradeName(kind, level));
      assert.equal(
        g.upgradeName(kind, level),
        DEF[kind].upgrades[level - 1].name,
      );
      if (level < 6) {
        const before = g.stats(t);
        assert.ok(g.upgrade(0, t).ok);
        const after = g.stats(t);
        assert.ok(after.damage > before.damage);
        assert.ok(after.rate < before.rate);
        assert.ok(after.range > before.range);
        assert.equal(t.upgradeAt, g.time);
      }
    }
  }
});
test("ballista bolts damage only as they sweep past enemies, pierce a limited count and cannot hit twice", () => {
  for (const [level, expected] of [
    [1, 2],
    [3, 3],
  ]) {
    const { g, t, enemies } = fixture("ballista", level);
    fireOnce(g, t);
    assert.ok(enemies.every((e) => e.hp === e.maxHp));
    tick(g, 0.05);
    assert.ok(enemies.every((e) => e.hp === e.maxHp));
    tick(g, 0.7);
    assert.equal(enemies.filter((e) => e.hp < e.maxHp).length, expected);
    const hp = enemies.map((e) => e.hp);
    tick(g, 0.5);
    assert.deepEqual(
      enemies.map((e) => e.hp),
      hp,
    );
  }
});
test("harrier salvos launch in sequence, home during flight, and gain more missiles through upgrades", () => {
  for (const [level, count] of [
    [1, 2],
    [3, 4],
    [6, 6],
  ]) {
    const { g, t, enemies } = fixture("harrier", level);
    fireOnce(g, t);
    assert.equal(g.shots.length, count);
    assert.equal(new Set(g.shots.map((s) => s.born)).size, count);
    assert.ok(g.shots.every((s) => s.splashTrack && !s.lob));
    const last = g.shots.at(-1),
      hp = enemies.map((e) => e.hp);
    tick(g, 0.1);
    assert.deepEqual(
      enemies.map((e) => e.hp),
      hp,
    );
    assert.ok(g.shots.includes(last));
    tick(g, 1.5);
    assert.ok(enemies.some((e) => e.hp < e.maxHp));
    assert.equal(g.shots.length, 0);
  }
});
test("relay gains impact chains at level three without becoming an infinite-range attack", () => {
  for (const [level, count] of [
    [1, 1],
    [3, 3],
  ]) {
    const { g, t, enemies } = fixture("storm-relay", level);
    const outside = g.spawn("armored", 0, 10 * CELL);
    outside.speed = 0;
    outside.hp = outside.maxHp = 1e6;
    fireOnce(g, t);
    tick(g, 0.4);
    assert.equal(enemies.filter((e) => e.hp < e.maxHp).length, count);
    assert.equal(outside.hp, outside.maxHp);
    assert.equal(g.events.filter((e) => e.type === "arc").length, count - 1);
  }
});
test("kiln shells land before creating a persistent damaging firebed whose lifetime upgrades", () => {
  for (const [level, duration] of [
    [1, 2],
    [3, 3],
    [6, 5],
  ]) {
    const { g, t, enemies } = fixture("ember-kiln", level);
    fireOnce(g, t);
    tick(g, 0.3);
    assert.equal(g.fields.length, 0);
    tick(g, 0.4);
    assert.equal(g.fields.length, 1);
    const field = g.fields[0];
    assert.equal(field.form, "cinder");
    assert.ok(Math.abs(field.until - g.time - duration) < 0.05);
    const hp = enemies.map((e) => e.hp);
    tick(g, 0.5);
    assert.ok(enemies.some((e, i) => e.hp < hp[i]));
    tick(g, duration + 0.1);
    assert.equal(g.fields.length, 0);
  }
});
test("road saws travel along the route, damage on contact, and upgrade to a paired launch", () => {
  for (const [level, count] of [
    [1, 1],
    [3, 2],
  ]) {
    const { g, t, enemies } = fixture("sawmill", level);
    fireOnce(g, t);
    assert.equal(g.devices.length, count);
    const progress = g.devices[0].progress;
    tick(g, 0.3);
    assert.ok(g.devices[0].progress > progress);
    tick(g, 0.8);
    assert.ok(enemies.some((e) => e.hp < e.maxHp));
    tick(g, 6);
    assert.equal(g.devices.length, 0);
  }
});
test("warden patrols travel against traffic, shoot and absorb only their allowed number of contact hits", () => {
  const { g, t, enemies } = fixture("warden", 3);
  fireOnce(g, t);
  assert.equal(g.devices.length, 2);
  const progress = g.devices[0].progress;
  tick(g, 0.2);
  assert.ok(g.devices[0].progress < progress);
  assert.ok(g.shots.some((s) => s.sourceKind === "warden"));
  tick(g, 0.3);
  assert.ok(enemies.some((e) => e.hp < e.maxHp));
  const patrol = g.devices[0];
  patrol.speed = 0;
  patrol.progress = enemies[0].progress;
  patrol.x = enemies[0].x;
  patrol.y = enemies[0].y;
  const hp = patrol.hp;
  tick(g, 0.1);
  assert.ok(patrol.hp < hp);
  tick(g, 3);
  assert.ok(!g.devices.includes(patrol));
});
test("devices and bolt hit history survive saves, remain bounded and clear between waves", () => {
  const { g, t } = fixture("sawmill", 6);
  for (let i = 0; i < 40; i++) g.fireArsenal(t, g.stats(t), g.targets(t));
  assert.equal(g.devices.length, 32);
  const restored = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.deepEqual(restored.devices, g.devices);
  const legacy = g.serialize();
  delete legacy.data.devices;
  assert.deepEqual(Game.restore(legacy).devices, []);
  g.finishWave();
  assert.equal(g.devices.length, 0);
  const { g: b, t: bow } = fixture("ballista", 3);
  fireOnce(b, bow);
  tick(b, 0.2);
  const save = Game.restore(JSON.parse(JSON.stringify(b.serialize())));
  assert.deepEqual(save.shots, b.shots);
});
