const test = require("node:test"),
  assert = require("node:assert/strict");
const {
  Game,
  randomBattlefield,
  cameraLayout,
  enemyLook,
  sceneryPlan,
  generateMap,
  water,
  wavePlan,
} = require("../public/core.js");
test("fresh battlefields cover all biomes and many routes while seed and saved map remain reproducible", () => {
  const biomes = new Set(),
    routes = new Set();
  for (let seed = 1; seed <= 150; seed++) {
    const options = randomBattlefield(seed);
    assert.deepEqual(options, randomBattlefield(seed));
    biomes.add(options.map);
    routes.add(options.layoutId);
    const g = new Game(options),
      saved = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
    assert.equal(saved.map, g.map);
    assert.equal(saved.layoutId, g.layoutId);
    assert.deepEqual(saved.arena.paths, g.arena.paths);
  }
  assert.equal(biomes.size, 3);
  assert.ok(routes.size > 50);
});
test("split camera panes partition the display and expose independent usable world areas", () => {
  for (const [w, h] of [
    [1920, 1080],
    [1440, 900],
    [1024, 768],
    [700, 600],
  ]) {
    const views = cameraLayout(w, h, 2, true);
    assert.equal(views.length, 2);
    assert.equal(views[0].x + views[0].w, views[1].x);
    assert.equal(views[1].x + views[1].w, w);
    for (const v of views) {
      assert.ok(v.cx > v.x && v.cx < v.x + v.w);
      assert.ok(v.usableW > 0 && v.usableW < v.w);
      assert.ok(v.usableH > 0 && v.usableH < v.h);
    }
    assert.equal(cameraLayout(w, h, 1, true).length, 1);
    assert.equal(cameraLayout(w, h, 2, false).length, 1);
  }
});
test("scenery stays off roads, water and deployment space across all 120 layouts", () => {
  for (let map = 0; map < 3; map++)
    for (let layoutId = 0; layoutId < 120; layoutId++) {
      const m = generateMap(map, 236, layoutId),
        items = sceneryPlan(m);
      assert.ok(items.length > 10 && items.length < m.cols * m.rows * 0.08);
      assert.deepEqual(items, sceneryPlan(m));
      for (let i = 0; i < items.length; i++)
        for (let j = 0; j < i; j++)
          assert.ok(
            Math.hypot(items[i].c - items[j].c, items[i].r - items[j].r) >= 1.9,
          );
      for (const p of items) {
        assert.ok(!m.roads.has(p.c + "," + p.r));
        assert.ok(!water(m, p.c, p.r));
        assert.ok(Math.hypot(p.c - m.start.c, p.r - m.start.r) > 2.5);
        assert.ok(p.c > 0 && p.r > 0 && p.c < m.cols - 1 && p.r < m.rows - 1);
      }
    }
});
test("enemy formations and armor vary by run, preserve role stats and survive saves", () => {
  const a = new Game({ seed: 13 }),
    b = new Game({ seed: 24 });
  a.wave = b.wave = 8;
  const designs = new Set();
  for (let i = 0; i < 16; i++) {
    const e = a.spawn("armored"),
      f = b.spawn("armored");
    designs.add(e.look.variant);
    assert.equal(e.hp, f.hp);
    assert.equal(e.speed, f.speed);
    assert.equal(e.armor, f.armor);
    assert.deepEqual(
      e.look,
      enemyLook(a.seed, a.wave, +e.id.slice(1), "armored"),
    );
  }
  assert.equal(designs.size, 4);
  assert.notDeepEqual(
    a.enemies.map((e) => e.look),
    b.enemies.map((e) => e.look),
  );
  const restored = Game.restore(JSON.parse(JSON.stringify(a.serialize())));
  assert.deepEqual(restored.enemies, a.enemies);
  assert.notDeepEqual(wavePlan(8, 2, 13), wavePlan(8, 2, 24));
  for (const seed of [13, 24, 56]) {
    const wave = wavePlan(10, 2, seed);
    assert.equal(wave.at(-1), "boss");
    assert.equal(wave.filter((k) => k === "boss").length, 1);
  }
});
