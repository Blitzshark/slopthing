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
  g.cash = 1e8;
  g.setCursor(0, 4, 7);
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

test("114 distinct tower designs have valid affordable tiers and unique mechanic combinations", () => {
  assert.equal(TOWERS.length, 114);
  assert.equal(new Set(TOWERS.map((d) => d.id)).size, 114);
  const extra = TOWERS.filter((d) => d.trait);
  assert.equal(extra.length, 102);
  assert.equal(new Set(extra.map((d) => d.family + ":" + d.trait)).size, 102);
  assert.equal(extra.filter((d) => d.rarity === "mythic").length, 17);
  for (const d of TOWERS) {
    assert.ok(d.price > 0 && d.unlock >= 0 && d.cooldown > 0, d.id);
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
        assert.ok(path.total > 48 * 70);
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
test("loop layouts physically traverse repeated road cells before reaching the exit", () => {
  for (let seed = 0; seed < 40; seed++) {
    const m = generateMap(0, seed);
    if (m.shape === "SWITCHBACK") continue;
    const path = m.paths[0],
      unique = new Set(path.cells.map((q) => q.c + "," + q.r));
    assert.ok(path.cells.length > unique.size);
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
  for (const mode of Object.keys(MODES)) {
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
    for (const level of [1, 6]) {
      const [g, t] = fixture(d.id, level),
        e = victim(g),
        others = [victim(g, 4 * CELL + 18), victim(g, 4 * CELL + 40)];
      e.armor = 0;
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
test("specialist upgrades add firing lanes and enhanced mechanics rather than only multiplying stats", () => {
  const [g, t] = fixture("scout");
  victim(g);
  victim(g, 4 * CELL + 20);
  g.fire(t);
  assert.equal(g.shots.length, 1);
  g.shots = [];
  t.level = 3;
  g.fire(t);
  assert.equal(g.shots.length, 2);
  const [f, ice] = fixture("freezer", 3);
  const a = victim(f),
    b = victim(f, 4 * CELL + 20);
  f.fire(ice);
  tick(f, 0.5);
  assert.ok(a.slowUntil > f.time && b.slowUntil > f.time);
  const [v, poison] = fixture("spore-pod", 1);
  const q = victim(v);
  v.fire(poison);
  tick(v, 0.4);
  const early = q.poisonUntil - v.time;
  poison.level = 3;
  v.fire(poison);
  tick(v, 0.4);
  assert.ok(q.poisonUntil - v.time > early + 1);
});
test("poison persists out of range, corrosion strips armor, and curses amplify allied damage", () => {
  const [g, t] = fixture("spore-pod"),
    e = victim(g);
  g.applyTrait(t, e, g.stats(t));
  const hp = e.hp;
  t.stunUntil = 100;
  e.progress = 14 * CELL;
  Object.assign(e, position(g.arena, 0, e.progress));
  tick(g, 1);
  assert.ok(e.hp < hp);
  const [a, acid] = fixture("acid-pump");
  const tank = victim(a),
    armor = tank.armor;
  a.applyTrait(acid, tank, a.stats(acid));
  assert.ok(tank.armor < armor);
  const [m, hex] = fixture("hex-doll");
  const cursed = victim(m),
    plain = victim(m);
  m.applyTrait(hex, cursed, m.stats(hex));
  const h1 = cursed.hp,
    h2 = plain.hp;
  m.hit(cursed, 100, 0, true);
  m.hit(plain, 100, 0, true);
  assert.ok(h1 - cursed.hp > h2 - plain.hp);
});
test("bounties pay once, infection spreads on death, and silencing blocks enemy heals", () => {
  const [g, t] = fixture("bounty-hunter"),
    e = victim(g);
  g.applyTrait(t, e, g.stats(t));
  const cash = g.cash;
  g.hit(e, 1e8, 0, true);
  assert.ok(g.cash > cash + 20);
  const paid = g.cash;
  g.hit(e, 1e8, 0, true);
  assert.equal(g.cash, paid);
  const [p, doctor] = fixture("plague-doctor", 3);
  const a = victim(p),
    b = victim(p, 4 * CELL + 30);
  p.applyTrait(doctor, a, p.stats(doctor));
  p.hit(a, 1e8, 0, true);
  assert.ok(b.poisonUntil > p.time);
  const [s, silencer] = fixture("silencer");
  const medic = s.spawn("healer", 0, 4 * CELL),
    q = victim(s, 4 * CELL + 20);
  q.hp = 100;
  medic.healAt = 0;
  s.applyTrait(silencer, medic, s.stats(silencer));
  const before = q.hp;
  s.updateEnemy(medic, DT);
  assert.equal(q.hp, before);
});
test("mines wait for contact, then apply their effect and disappear", () => {
  const [g, t] = fixture("roadworker"),
    e = victim(g);
  e.speed = 90;
  g.fire(t);
  assert.equal(g.fields.filter((f) => f.mine).length, 1);
  const hp = e.hp;
  assert.equal(e.hp, hp);
  t.stunUntil = 100;
  tick(g, 1);
  assert.ok(e.hp < hp);
  assert.equal(g.fields.filter((f) => f.mine).length, 0);
});
test("support auras do not stack, discounts affect real prices, and cleansing prevents disruption", () => {
  const [g, t] = fixture("scout");
  const base = g.stats(t, false).range;
  function add(kind, c, r) {
    g.players[0].loadout[0] = kind;
    g.setCursor(0, c, r);
    return g.place(0).tower;
  }
  const signal = add("signal-post", 5, 7);
  assert.ok(g.stats(t).range > base);
  const buffed = g.stats(t).range;
  add("signal-post", 4, 8);
  assert.equal(g.stats(t).range, buffed);
  const before = g.upgradeCost(t);
  add("quartermaster", 5, 8);
  assert.ok(g.upgradeCost(t) < before);
  add("field-medic", 3, 8);
  assert.equal(g.protected(t), true);
  signal.level = 5;
  g.wave = 8;
  signal.abilityReady = 0;
  t.stunUntil = 100;
  assert.ok(g.ability(0, signal).ok);
  assert.equal(t.stunUntil, 0);
});
test("income tower cap includes the original farm and new industry towers together", () => {
  const [g, t] = fixture("farm");
  for (const [kind, c] of [
    ["orchard", 5],
    ["bank", 6],
  ]) {
    g.players[0].loadout[0] = kind;
    g.setCursor(0, c, 7);
    assert.ok(g.place(0).ok);
  }
  g.players[0].loadout[0] = "mint";
  g.setCursor(0, 8, 7);
  assert.equal(g.place(0).ok, false);
  const before = g.cash;
  g.finishWave();
  assert.ok(g.cash > before);
});
test("late abilities are listed by owner and activate remotely without moving a builder", () => {
  const [g, t] = fixture("scout", 5);
  g.wave = 7;
  t.abilityReady = 0;
  g.setCursor(0, 26, 17);
  assert.deepEqual(g.abilities(0), []);
  g.wave = 8;
  assert.deepEqual(g.abilities(0), [t]);
  assert.deepEqual(g.abilities(1), []);
  assert.ok(g.ability(0, t).ok);
  assert.equal(g.players[0].c, 26);
  const [m, mythic] = fixture("singularity", 5);
  m.wave = 12;
  assert.equal(m.abilityUnlocked(mythic), false);
  mythic.level = 6;
  assert.equal(m.abilityUnlocked(mythic), true);
});
