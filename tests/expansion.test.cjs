const test = require("node:test");
const assert = require("node:assert/strict");
const {
  Game,
  CELL,
  DT,
  TOWERS,
  DEF,
  STARTERS,
  MAPS,
  MODES,
  generateMap,
  position,
  water,
  wavePlan,
} = require("../public/core.js");
const tick = (g, s) => {
  for (let i = 0; i < s / DT; i++) g.step();
};
function fixture(kind, level = 1) {
  const g = new Game({
    seed: 27,
    count: 2,
    loadouts: [
      [kind, ...STARTERS.filter((k) => k !== kind)].slice(0, 5),
      STARTERS,
    ],
  });
  g.arena.highGround = new Set(
    ["sniper", "mortar", "ranger"].includes(kind) ? ["4,7", "5,7"] : [],
  );
  g.cash = 1e8;
  g.setCursor(
    0,
    4,
    ["reaper", "driller", "boxer", "shellback"].includes(kind) ? 6 : 7,
  );
  const t = g.place(0).tower;
  t.level = level;
  g.phase = "playing";
  g.wave = 12;
  g.queue = ["crawler"];
  g.nextSpawn = 1e9;
  return [g, t];
}
function victim(g, progress = 4 * CELL) {
  const e = g.spawn("armored", 0, progress);
  e.hp = e.maxHp = 1e6;
  e.shield = 0;
  return e;
}

test("34 distinct tower designs have valid affordable tiers and unique mechanic combinations", () => {
  assert.equal(TOWERS.length, 34);
  assert.equal(new Set(TOWERS.map((d) => d.id)).size, 34);
  const extra = TOWERS.filter((d) => d.trait);
  assert.equal(extra.length, 6);
  assert.equal(new Set(extra.map((d) => d.family + ":" + d.trait)).size, 6);
  assert.equal(extra.filter((d) => d.rarity === "mythic").length, 1);
  for (const d of TOWERS) {
    assert.ok(d.price > 0 && d.unlock >= 0 && d.cooldown > 0, d.id);
    if (d.activeAbility !== false && d.id !== "rail-marshal")
      assert.ok([5, 6].includes(d.abilityLevel) && d.abilityWave >= 8);
    assert.ok(d.passive || d.rate > 0, d.id);
  }
});
test("hundreds of seeds produce deterministic, bounded, connected roads and usable starting cells", () => {
  const fingerprints = new Set();
  for (let seed = 0; seed < 160; seed++)
    for (let biome = 0; biome < 3; biome++) {
      const m = generateMap(biome, seed),
        g = new Game({ map: biome, seed, procedural: true });
      assert.deepEqual(m.paths, generateMap(biome, seed).paths);
      assert.ok(m.cols >= 40 && m.rows >= 28);
      for (const path of m.paths) {
        assert.ok(
          path.total >= CELL * (m.cols - 1) &&
            path.total <=
              CELL * (m.cols + m.rows * (m.layoutId >= 120 ? 3.5 : 1.2)),
        );
        for (let i = 0; i < path.cells.length; i++) {
          const q = path.cells[i];
          assert.ok(q.c >= 0 && q.c < m.cols && q.r >= 0 && q.r < m.rows);
          assert.ok(!water(m, q.c, q.r));
          if (i) {
            const p = path.cells[i - 1];
            assert.equal(Math.abs(q.c - p.c) + Math.abs(q.r - p.r), 1);
          }
        }
        assert.deepEqual(path.cells.at(-1), m.paths[0].cells.at(-1));
      }
      for (const p of g.players) {
        assert.ok(p.c >= 0 && p.c < m.cols && p.r < m.rows);
        assert.ok(!m.roads.has(p.c + "," + p.r) && !water(m, p.c, p.r));
      }
      if (biome === 0) fingerprints.add(JSON.stringify(m.paths));
    }
  assert.ok(fingerprints.size > 150);
});
test("single routes never repeat a road cell before reaching the exit", () => {
  for (let seed = 0; seed < 40; seed++) {
    const m = generateMap(0, seed);
    const path = m.paths[0],
      unique = new Set(path.cells.map((q) => q.c + "," + q.r));
    assert.equal(path.cells.length - (m.routeLoops ? 2 : 0), unique.size);
    assert.deepEqual(position(m, 0, path.total), {
      x: (path.cells.at(-1).c + 0.5) * CELL,
      y: (path.cells.at(-1).r + 0.5) * CELL,
      angle: path.cells.at(-1).c > path.cells.at(-2).c ? 0 : Math.PI,
    });
  }
});
test("generated battlefield seed, modes, and exact in-flight combat survive serialization", () => {
  const g = new Game({
    count: 2,
    map: 2,
    seed: 8193,
    procedural: true,
    mode: "siege",
  });
  g.cash = 1e6;
  for (let r = 1; r < 8; r++) {
    g.setCursor(0, 4, r);
    if (g.place(0).ok) break;
  }
  g.startWave();
  tick(g, 3);
  const restored = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.ok(restored);
  assert.deepEqual(restored.arena.paths, g.arena.paths);
  assert.equal(restored.mode, "siege");
  g.events = [];
  restored.events = [];
  for (let i = 0; i < 120; i++) {
    g.step();
    restored.step();
  }
  assert.deepEqual(restored.serialize(), g.serialize());
  const legacy = new Game({ seed: 2 });
  assert.equal(Game.restore(legacy.serialize()).arena, MAPS[0]);
});
test("game modes change enemy plans, speed, payouts, and victory conditions", () => {
  assert.ok(wavePlan(8, 2, 44, "rush").length > wavePlan(8, 2, 44).length);
  assert.ok(wavePlan(2, 2, 44, "siege").includes("boss"));
  assert.ok(!wavePlan(2, 2, 44).includes("boss"));
  const values = {};
  for (const mode of Object.keys(MODES).filter((k) => k !== "enemy")) {
    const g = new Game({ mode });
    g.wave = 2;
    const e = g.spawn("crawler");
    g.enemies = [];
    const cash = g.cash;
    g.finishWave();
    values[mode] = { speed: e.speed, payout: g.cash - cash };
    g.wave = MODES[mode].waves === Infinity ? 40 : MODES[mode].waves;
    g.finishWave();
    assert.equal(g.phase, mode === "endurance" ? "build" : "won");
  }
  assert.ok(
    values.rush.speed > values.defense.speed &&
      values.rush.payout > values.defense.payout,
  );
});
test("every attacking tower can deal real finite damage over time at base and mastery levels", () => {
  for (const d of TOWERS.filter((d) => !d.passive))
    for (const level of [1, d.maxLevel || 6]) {
      const [g, t] = fixture(d.id, level),
        e = victim(g),
        others = [victim(g, 4 * CELL + 18), victim(g, 4 * CELL + 40)];
      e.armor = 0;
      if (d.id === "warden")
        for (const q of [e, ...others]) {
          q.progress = g.arena.paths[0].total - 70;
          q.speed = 0;
          Object.assign(q, position(g.arena, 0, q.progress));
        }
      // Mines are laid ahead of moving enemies; leave movement enabled.
      g.fire(t);
      tick(g, 5);
      assert.ok(
        [e, ...others].some((q) => q.hp < q.maxHp),
        d.id + " level " + level + " dealt no damage",
      );
      assert.ok(
        g.enemies.every(
          (e) =>
            Number.isFinite(e.hp) &&
            Number.isFinite(e.x) &&
            Number.isFinite(e.y),
        ),
        d.id,
      );
      assert.ok(g.shots.length <= 650 && g.fields.length <= 36);
    }
});
test("income tower cap still limits Farm placements per player", () => {
  const [g, t] = fixture("farm");
  for (const [kind, c] of [
    ["farm", 5],
    ["farm", 6],
  ]) {
    g.players[0].loadout[0] = kind;
    g.setCursor(0, c, 7);
    assert.ok(g.place(0).ok);
  }
  g.players[0].loadout[0] = "farm";
  g.setCursor(0, 8, 7);
  assert.equal(g.place(0).ok, false);
  const before = g.cash;
  g.finishWave();
  assert.ok(g.cash > before);
});
test("late abilities are listed by owner and activate remotely without moving a builder", () => {
  const [g, t] = fixture("cannon", 5);
  g.wave = 7;
  t.abilityReady = 0;
  g.setCursor(0, 26, 17);
  assert.deepEqual(g.abilities(0), []);
  g.wave = 8;
  assert.deepEqual(g.abilities(0), [t]);
  assert.deepEqual(g.abilities(1), []);
  victim(g);
  assert.ok(g.ability(0, t).ok);
  assert.equal(g.players[0].c, 26);
  const [m, mythic] = fixture("warden", 5);
  m.wave = 12;
  assert.equal(m.abilityUnlocked(mythic), false);
  mythic.level = 6;
  assert.equal(m.abilityUnlocked(mythic), true);
});
