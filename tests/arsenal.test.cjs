const test = require("node:test"),
  assert = require("node:assert/strict");
const { TowerPreview } = require("../public/almanac.js");
const { Game, DT, position } = require("../public/core.js");
test("Warden deploys vehicles and armed infantry together at the back of the route", () => {
  for (const level of [1, 3, 6]) {
    const p = new TowerPreview("warden");
    p.setLevel(level);
    const g = p.game,
      t = p.tower;
    g.fire(t);
    assert.ok(g.devices.some((d) => d.vehicle === "trooper"));
    for (const d of g.devices) {
      assert.equal(d.progress, g.arena.paths[d.lane].total);
      assert.ok(d.speed < 0);
      assert.equal(d.remaining, g.arena.paths[d.lane].total);
      assert.deepEqual(
        { x: d.x, y: d.y },
        {
          x: position(g.arena, d.lane, d.progress).x,
          y: position(g.arena, d.lane, d.progress).y,
        },
      );
    }
    g.time = 2;
    g.updateDevices(DT);
    assert.ok(g.devices.every((d) => d.progress < g.arena.paths[d.lane].total));
  }
});
test("reinforcements continue advancing between waves instead of disappearing or stopping", () => {
  const p = new TowerPreview("warden"),
    g = p.game,
    t = p.tower;
  g.fire(t);
  const units = [...g.devices];
  g.finishWave();
  assert.deepEqual(g.devices, units);
  const progress = g.devices[0].progress;
  g.step();
  assert.ok(g.devices[0].progress < progress);
});
test("reinforcement pools remain bounded and preserve position, type and aim in saves", () => {
  const p = new TowerPreview("warden");
  p.setLevel(6);
  const g = p.game,
    t = p.tower;
  for (let i = 0; i < 50; i++) g.fireArsenal(t, g.stats(t), g.enemies);
  assert.equal(g.devices.length, 32);
  const restored = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.deepEqual(restored.devices, g.devices);
  const legacy = g.serialize();
  delete legacy.data.devices;
  assert.deepEqual(Game.restore(legacy).devices, []);
});
