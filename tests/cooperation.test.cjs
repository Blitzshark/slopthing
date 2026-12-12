const test = require("node:test"),
  assert = require("node:assert/strict");
const {
  Game,
  CELL,
  DT,
  MAP_VARIANTS,
  generateMap,
  chooseLayout,
  BOSSES,
  bossFor,
  MAPS,
  position,
  water,
} = require("../public/core.js");
function fixture() {
  const g = new Game({ seed: 87, count: 2 });
  g.cash = 1e7;
  g.setCursor(0, 4, 7);
  const t = g.place(0).tower;
  g.phase = "playing";
  g.wave = 10;
  g.queue = ["crawler"];
  g.nextSpawn = 1e8;
  return [g, t];
}
test("1x through 20x advance the same fixed-step simulation at the selected wall-clock rate", () => {
  for (const speed of [1, 2, 3, 5, 10, 20]) {
    const [g, t] = fixture();
    t.fireAt = 1e8;
    g.setSpeed(speed);
    const e = g.spawn("armored", 0, 100),
      start = e.progress;
    for (let i = 0; i < 120; i++) g.advance(DT);
    assert.ok(Math.abs(g.time - 2 * speed) < 1e-6);
    assert.ok(Math.abs(e.progress - start - e.speed * 2 * speed) < 1e-5);
  }
  const [g] = fixture();
  for (const speed of [0, 21, -1, NaN, 1.5, "20"])
    assert.equal(g.setSpeed(speed), false);
  assert.equal(g.speed, 1);
  g.advance(DT / 2);
  g.resetFrameClock();
  assert.equal(g.advance(DT / 2), 0);
  assert.equal(g.time, 0);
});
test("speed accelerates cooldowns and preserves the underlying fixed-step attack rules", () => {
  const [fast, t] = fixture(),
    [manual, u] = fixture();
  fast.setSpeed(3);
  t.kind = u.kind = "tesla";
  t.level = u.level = 5;
  t.abilityReady = u.abilityReady = 1.5;
  const a = fast.spawn("armored", 0, 4 * CELL),
    b = manual.spawn("armored", 0, 4 * CELL);
  a.hp = a.maxHp = b.hp = b.maxHp = 1e5;
  for (let i = 0; i < 60; i++) {
    fast.advance(DT);
    for (let n = 0; n < 3; n++) manual.step();
  }
  assert.ok(Math.abs(fast.time - manual.time) < 1e-8);
  assert.ok(Math.abs(a.hp - b.hp) < 1e-8);
  assert.ok(fast.ability(0, t).ok);
});
test("all 180 route templates are distinct, deterministic, connected and in bounds in each biome", () => {
  assert.equal(MAP_VARIANTS.length, 180);
  assert.equal(new Set(MAP_VARIANTS.map((v) => v.name)).size, 180);
  for (let biome = 0; biome < 3; biome++) {
    const paths = new Set();
    for (let id = 0; id < 180; id++) {
      const m = generateMap(biome, 923, id);
      paths.add(JSON.stringify(m.paths));
      assert.equal(m.layoutId, id);
      assert.deepEqual(m.paths, generateMap(biome, 923, id).paths);
      for (const path of m.paths) {
        assert.equal(m.paths.length, 1);
        assert.ok(path.total >= CELL * (m.cols - 1));
        assert.ok(
          path.total <=
            CELL * (m.cols + m.rows * (m.layoutId >= 120 ? 3.5 : 1.2)),
        );
        assert.equal(
          new Set(path.cells.map((q) => q.c + "," + q.r)).size,
          path.cells.length - (m.routeLoops ? 2 : 0),
        );
        for (let i = 0; i < path.cells.length; i++) {
          const p = path.cells[i];
          assert.ok(p.c >= 0 && p.c < m.cols && p.r >= 0 && p.r < m.rows);
          assert.ok(!water(m, p.c, p.r));
          if (i) {
            const q = path.cells[i - 1];
            assert.equal(Math.abs(p.c - q.c) + Math.abs(p.r - q.r), 1);
          }
        }
        assert.deepEqual(path.cells.at(-1), m.paths[0].cells.at(-1));
      }
      const g = new Game({
        map: biome,
        seed: 923,
        procedural: true,
        layoutId: id,
      });
      for (const p of g.players)
        assert.ok(
          p.c >= 0 &&
            p.c < m.cols &&
            !m.roads.has(p.c + "," + p.r) &&
            !water(m, p.c, p.r),
        );
    }
    assert.equal(paths.size, 180);
  }
  const selected = new Set(
    Array.from({ length: 1200 }, (_, seed) => chooseLayout(seed, 0)),
  );
  assert.equal(selected.size, 180);
});
test("layout IDs and speed restore exactly, including saves without layout metadata", () => {
  const g = new Game({
    seed: 11,
    map: 1,
    procedural: true,
    layoutId: 103,
    speed: 3,
  });
  const restored = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.ok(restored);
  assert.equal(restored.speed, 3);
  assert.equal(restored.layoutId, 103);
  assert.deepEqual(restored.arena.paths, g.arena.paths);
  const old = new Game({ seed: 11, map: 1, procedural: true }),
    save = JSON.parse(JSON.stringify(old.serialize()));
  delete save.data.speed;
  delete save.data.layoutId;
  delete save.data.bossHazards;
  const legacy = Game.restore(save);
  assert.ok(legacy);
  assert.equal(legacy.speed, 1);
  assert.deepEqual(legacy.arena.paths, generateMap(1, 11).paths);
});
test("eight deterministic bosses have different named skills and warn before executing them", () => {
  assert.equal(BOSSES.length, 8);
  assert.equal(new Set(BOSSES.map((b) => b.skill)).size, 8);
  assert.equal(bossFor(20, 98), bossFor(20, 98));
  for (let type = 0; type < 8; type++) {
    const [g, t] = fixture(),
      e = g.spawn("boss", 0, 4 * CELL);
    e.bossType = type;
    e.skillAt = 0;
    e.skillWarnUntil = 0;
    e.skillTargets = [];
    e.hp = e.maxHp = 1e6;
    e.speed = 0;
    const ally = g.spawn("armored", 0, 4 * CELL + 10);
    g.updateEnemy(e, DT);
    assert.ok(e.skillWarnUntil > g.time, BOSSES[type].name);
    assert.equal(t.chilledUntil, undefined);
    g.time += 1.4;
    g.updateEnemy(e, DT);
    assert.equal(e.skillWarnUntil, 0);
    assert.ok(g.events.some((event) => event.type === "bossstrike"));
    if (type === 0) assert.ok(ally.shield > 0);
    if (type === 1) assert.ok(t.stunUntil > g.time);
    if (type === 2) assert.ok(g.enemies.some((q) => q.kind === "air"));
    if (type === 3) assert.ok(g.enemies.some((q) => q.kind === "shard"));
    if (type === 4) assert.ok(e.shield > 0 && ally.armor > 0.4);
    if (type === 5) assert.ok(t.chilledUntil > g.time && g.stats(t).rate > 0.6);
    if (type === 6) {
      assert.ok(e.burrowUntil > g.time);
      const hp = e.hp;
      g.hit(e, 100, 0, true);
      assert.equal(e.hp, hp);
      assert.ok(!g.targets(t).includes(e));
      g.time = e.burrowUntil + 0.1;
      g.hit(e, 100, 0, true);
      assert.ok(e.hp < hp);
    }
    if (type === 7) {
      assert.ok(g.bossHazards.length > 0);
      g.step();
      assert.ok(t.scorchedUntil > g.time);
      assert.ok(g.stats(t).rate > 0.6);
    }
  }
});
test("boss summons, warnings and debuffs remain bounded and survive save/reload", () => {
  const [g, t] = fixture(),
    e = g.spawn("boss", 0, 4 * CELL);
  e.bossType = 7;
  e.name = BOSSES[7].name;
  e.skillAt = 0;
  e.hp = e.maxHp = 1e6;
  g.updateEnemy(e, DT);
  g.time += 1.4;
  g.updateEnemy(e, DT);
  const save = g.serialize(),
    loaded = Game.restore(JSON.parse(JSON.stringify(save)));
  assert.ok(loaded);
  assert.deepEqual(loaded.bossHazards, g.bossHazards);
  assert.equal(loaded.enemies[0].bossType, 7);
  g.queue = [];
  g.enemies = [];
  g.finishWave();
  assert.equal(g.bossHazards.length, 0);
});
test("a boss changing phase during a windup still hits only the warned radius", () => {
  const [g, t] = fixture();
  g.setCursor(0, 6, 8);
  const edge = g.place(0).tower,
    e = g.spawn("boss", 0, 4 * CELL);
  e.bossType = 1;
  e.hp = e.maxHp = 100000;
  e.speed = 0;
  e.skillAt = 0;
  g.updateEnemy(e, DT);
  const warned = e.skillRadius;
  assert.equal(warned, CELL * 3.2);
  e.hp = e.maxHp * 0.4;
  g.time += 1.4;
  g.updateEnemy(e, DT);
  assert.equal(e.phase, 2);
  assert.ok(t.stunUntil > g.time);
  assert.equal(edge.stunUntil, 0);
});
