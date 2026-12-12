const test = require("node:test"),
  assert = require("node:assert/strict");
const {
  Game,
  DEF,
  TOWERS,
  DT,
  CELL: C,
  wavePlan,
  ENEMIES,
  rng,
} = require("../public/core.js");
const { TowerPreview } = require("../public/almanac.js");
const F = require("../public/finale.js");
function fixture(kind, level = 6) {
  const p = new TowerPreview(kind);
  p.setLevel(level);
  const g = p.game,
    t = p.tower;
  g.enemies = [];
  g.wave = 12;
  g.phase = "playing";
  g.queue = ["crawler"];
  g.nextSpawn = 1e9;
  return { p, g, t };
}
function enemy(g, t, dx = 40, dy = 0, kind = "armored") {
  const e = g.spawn(kind, 0, C * 5);
  e.x = t.x + dx;
  e.y = t.y + dy;
  e.hp = e.maxHp = 1e8;
  e.shield = e.armor = 0;
  e.speed = 0;
  e.attackAt = e.skillAt = e.jamAt = 1e9;
  return e;
}
const saved = (g) => JSON.parse(JSON.stringify(g.serialize()));
test("Gargoyle remains alongside the retained tower balance changes", () => {
  assert.equal(TOWERS.length, 32);
  assert.equal(DEF.glassblower, undefined);
  for (const k of F.ids) assert.ok(DEF[k]);
  assert.equal(DEF.boxer.price, 250);
  assert.ok(Math.abs(DEF.boxer.damage - 11.52) < 1e-8);
  assert.ok(Math.abs(DEF.driller.damage - 5.5 * 0.92 * 1.08) < 1e-8);
  assert.ok(Math.abs(DEF.bubbleworks.damage - 38 * 1.22) < 1e-8);
  const { g, t } = fixture("boxer");
  const e = enemy(g, t);
  t.koAt = 0;
  g.updateProgression(t, DT);
  assert.ok(!e.koUntil && !t.koFlashAt);
});
test("detectors follow logical upgrades while grounded melee stays grounded", () => {
  for (const [k, level] of [
    ["scout", 2],
    ["drone", 3],
    ["warden", 3],
    ["freezer", 3],
    ["flame", 3],
    ["prism", 2],
    ["gargoyle", 2],
  ]) {
    const { g, t } = fixture(k, level);
    assert.ok(g.stats(t).hidden, k);
    if (level > 1) {
      t.level = level - 1;
      assert.equal(g.stats(t).hidden, false, k);
    }
  }
  for (const [k, level] of [
    ["cannon", 3],
    ["freezer", 4],
    ["flame", 4],
    ["mortar", 4],
  ]) {
    const { g, t } = fixture(k, level);
    assert.equal(g.stats(t).air, true, k);
    t.level = level - 1;
    assert.equal(g.stats(t).air, false, k);
  }
  for (const k of ["boxer", "driller", "reaper", "wrecking-ball"]) {
    const { g, t } = fixture(k);
    assert.equal(g.stats(t).air, false, k);
  }
});
test("air formations are uncommon, deterministic and retain introductory aircraft", () => {
  let air = 0,
    total = 0;
  for (let seed = 0; seed < 100; seed++)
    for (let w = 6; w <= 35; w++) {
      const p = wavePlan(w, 2, seed);
      assert.deepEqual(p, wavePlan(w, 2, seed));
      air += p.filter((k) => k === "air" || ENEMIES[k]?.air).length;
      total += p.length;
    }
  assert.ok(air / total < 0.11, air / total);
  assert.ok(air > 50);
  for (let s = 0; s < 30; s++) assert.ok(wavePlan(6, 2, s).includes("air"));
});
test("max Scrap Magnet rolls exactly one 20% chance per collection check; lower tiers never capture", () => {
  for (const [roll, capture] of [
    [0.199, true],
    [0.2, false],
    [0.8, false],
  ]) {
    const { g, t } = fixture("scrap-magnet");
    enemy(g, t);
    let calls = 0;
    g.towerRandom = () => {
      calls++;
      return roll;
    };
    t.enemyMagnetAt = 0;
    g.updateProgression(t, DT);
    assert.equal(!!t.magnetToss, capture);
    assert.ok(t.enemyMagnetAt > g.time + 20);
    const before = calls;
    g.updateProgression(t, DT);
    assert.equal(calls, before);
  }
  const { g, t } = fixture("scrap-magnet", 5);
  enemy(g, t);
  t.enemyMagnetAt = 0;
  g.towerRandom = () => 0;
  g.updateProgression(t, DT);
  assert.ok(!t.magnetToss);
});
test("captured enemies orbit at full model scale before being thrown, while bosses and planes are excluded", () => {
  const { g, t } = fixture("scrap-magnet");
  const e = enemy(g, t);
  enemy(g, t, 20, 0, "boss");
  enemy(g, t, 10, 0, "air");
  g.towerRandom = () => 0;
  t.enemyMagnetAt = 0;
  g.updateProgression(t, DT);
  const q = t.magnetToss;
  assert.equal(q.id, e.id);
  assert.equal(q.enemy.look.scale, e.look.scale);
  const a = F.magnetPose(t, q.start + (q.at - q.start) * 0.35),
    b = F.magnetPose(t, q.start + (q.at - q.start) * 0.55);
  assert.equal(a.phase, "orbit");
  assert.equal(b.phase, "orbit");
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 10);
  assert.ok(Math.abs(a.x - t.x) <= 34.01);
  assert.ok(!e.dead);
  g.time = q.at;
  g.updateProgression(t, DT);
  assert.ok(e.dead);
  assert.equal(q.done, true);
});
test("Bubbleworks gains a five-bubble damaging spurt at level two without increasing hold duration", () => {
  for (const level of [1, 2]) {
    const { g, t } = fixture("bubbleworks", level);
    const e = enemy(g, t);
    t.spurtAt = 0;
    g.updateFinale(t, DT);
    assert.equal((t.finaleShots || []).length, level === 1 ? 0 : 5);
    if (level === 2) {
      const hp = e.hp;
      g.time = Math.max(...t.finaleShots.map((q) => q.at)) + 0.01;
      g.updateFinale(t, DT);
      assert.ok(e.hp < hp);
      assert.ok(!e.bubbleUntil);
      assert.equal(t.finaleShots.length, 0);
    } else {
      g.makeBubble(t, e, false);
      assert.ok(Math.abs(e.bubbleUntil - g.time - 0.85) < 1e-8);
    }
  }
});
test("Gargoyle dives remain local, damage multiple enemies, return to the perch and count successful dive hits", () => {
  const { g, t } = fixture("gargoyle");
  const a = enemy(g, t),
    b = enemy(g, t, 60, 10),
    far = enemy(g, t, 1000);
  t.diveAt = 0;
  g.updateFinale(t, DT);
  assert.ok(t.dive);
  const hp = a.hp;
  g.time = t.dive.impactAt;
  g.updateFinale(t, DT);
  assert.ok(a.hp < hp && b.hp < b.maxHp);
  assert.equal(far.hp, far.maxHp);
  assert.equal(t.diveHits, 2);
  g.time = t.dive.until + 0.01;
  g.updateFinale(t, DT);
  assert.equal(t.dive, null);
});
test("Obsidian Regent needs equipment, level six and 50 petrified enemies, with a frozen and restorable world transformation", () => {
  const { g, t } = fixture("gargoyle");
  g._previewUnlimitedAbilities = false;
  g.regentEquipped[0] = true;
  t.petrifiedCount = 49;
  assert.equal(g.evolve(0, t).ok, false);
  t.petrifiedCount = 50;
  assert.equal(g.evolve(0, t).ok, true);
  const time = g.time;
  g.advance(0.1);
  assert.equal(g.time, time);
  const r = Game.restore(saved(g));
  assert.ok(r);
  assert.equal(r.evolutionScene.kind, "regent");
  r.finishEvolution();
  assert.ok(r.towers[0].regent);
  assert.ok(r.stats(r.towers[0]).damage > g.stats(t).damage * 2);
  assert.equal(r.towers[0].castPose, undefined);
  r.wave = 1;
  assert.equal(r.abilityUnlocked(r.towers[0]), true);
  assert.equal(g.previewRegent(t).ok, false);
  const p = new TowerPreview("gargoyle");
  assert.equal(p.game.previewRegent(p.tower).ok, true);
  assert.equal(p.tower.diveHits, 0);
  assert.equal(p.tower.regent, true);
});

test("Gargoyle retains finite, deterministic state at 20x after a checkpoint", () => {
  for (const kind of F.ids) {
    const g = new Game({
      count: 1,
      seed: 435,
      speed: 20,
      loadouts: [[kind, "scout", "cannon", "sniper", "farm"]],
    });
    g.cash = 1e9;
    let t;
    for (let r = 0; r < g.arena.rows && !t; r++)
      for (let c = 0; c < g.arena.cols; c++) {
        g.setCursor(0, c, r);
        if (g.placement(0).ok) {
          t = g.place(0).tower;
          break;
        }
      }
    t.level = 6;
    g.phase = "playing";
    g.wave = 12;
    g.queue = ["crawler"];
    g.nextSpawn = 1e9;
    for (let i = 0; i < 8; i++) {
      const e = g.spawn("armored", 0, C * (4 + i * 0.3));
      e.hp = e.maxHp = 1e8;
      e.speed = 1;
      e.attackAt = e.skillAt = e.jamAt = 1e9;
    }
    g.fire(t);
    for (let i = 0; i < 5; i++) g.advance(DT);
    const r = Game.restore(saved(g));
    assert.ok(r, kind);
    for (let i = 0; i < 25; i++) {
      g.advance(DT);
      r.advance(DT);
    }
    assert.deepEqual(r.serialize(), g.serialize(), kind);
    assert.ok((t.finaleShots || []).length <= 40);
    assert.ok((t.finaleBursts || []).length <= 20);
    const bad = saved(g);
    bad.data.towers[0].verdictCharging = "invalid";
    assert.equal(Game.restore(bad), null);
  }
});

test("wave preparation returns the guardian to its perch and clears channels and late projectiles", () => {
  const { g, t } = fixture("gargoyle");
  const e = enemy(g, t);
  g.beginStoneDive(t, e);
  g.finaleShot(t, e, 10, "feather", 0.2);
  g.enemies = [];
  g.queue = [];
  g.finishWave();
  assert.equal(g.phase, "build");
  assert.equal(t.dive, null);
  assert.equal(t.stoneGaze, null);
  assert.equal(t.finaleShots.length, 0);
  assert.ok(Game.restore(saved(g)));
});
