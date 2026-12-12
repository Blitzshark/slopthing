const test = require("node:test"),
  assert = require("node:assert/strict");
const {
  Game,
  DEF,
  ENEMIES,
  TOWERS,
  CELL: C,
  DT,
  generateMap,
  water,
  highGround,
  position,
} = require("../public/core.js");
const { TowerPreview } = require("../public/almanac.js"),
  I = require("../public/invasion.js"),
  F = require("../public/frontier.js");
const snapshot = (g) => JSON.parse(JSON.stringify(g.serialize()));
function setup(kind, level = 6) {
  const p = new TowerPreview(kind);
  p.setLevel(level);
  const g = p.game,
    t = p.tower;
  g.enemies = [];
  g.phase = "playing";
  g.wave = 12;
  g.queue = ["crawler"];
  g.nextSpawn = 1e9;
  return { p, g, t };
}
function foe(g, t, dx = 60, dy = 0, kind = "armored") {
  const e = g.spawn(kind, 0, 5 * C);
  Object.assign(e, {
    x: t.x + dx,
    y: t.y + dy,
    hp: 1e9,
    maxHp: 1e9,
    shield: 0,
    armor: 0,
    speed: 0,
    attackAt: 1e9,
    skillAt: 1e9,
    jamAt: 1e9,
  });
  return e;
}
test("Gargoyle counts fifty distinct gaze victims across casts for this tower only; repeats and passive dives do not count", () => {
  const { g, t } = setup("gargoyle");
  g._previewUnlimitedAbilities = false;
  g.regentEquipped[0] = true;
  t.diveAt = 1e9;
  t.diveHits = 1000;
  assert.equal(g.canEvolve(0, t), false);
  for (let batch = 0; batch < 5; batch++) {
    g.enemies = [];
    for (let i = 0; i < 10; i++) foe(g, t, 55 + i, 0);
    t.stoneGaze = null;
    t.abilityReady = 0;
    assert.equal(g.ability(0, t).ok, true);
    g.time = t.stoneGaze.releaseAt;
    g.updateStoneGaze(t);
    assert.equal(t.petrifiedCount, (batch + 1) * 10);
    g.time += 0.4;
    g.updateStoneGaze(t);
    assert.equal(t.petrifiedCount, (batch + 1) * 10);
    if (batch < 4) assert.equal(g.canEvolve(0, t), false);
  }
  t.stoneGaze = null;
  assert.equal(g.canEvolve(0, t), true);
  const other = { ...t, id: "second", petrifiedCount: 0 };
  g.towers.push(other);
  assert.equal(g.canEvolve(0, other), false);
  const r = Game.restore(snapshot(g));
  assert.ok(r);
  assert.equal(r.towers[0].petrifiedCount, 50);
});
test("Petrifying Gaze inflicts fear, movement slow and damage vulnerability without a hard stun", () => {
  const { g, t } = setup("gargoyle"),
    e = foe(g, t),
    boss = foe(g, t, 65, 0, "boss");
  g.signatureAbility(0, t);
  g.time = t.stoneGaze.releaseAt;
  g.updateStoneGaze(t);
  assert.equal(e.stunUntil, 0);
  assert.ok(e.fearUntil > g.time && e.slow < 1);
  assert.ok(boss.slow >= 0.75 && boss.slow < 1);
  const hp = e.hp;
  g.hit(e, 100, 0);
  assert.ok(Math.abs(hp - e.hp - 125) < 1e-6);
  const count = t.petrifiedCount;
  g.time += 0.4;
  g.updateStoneGaze(t);
  assert.equal(t.petrifiedCount, count);
});
test("Regent claws nearby enemies, throws feathers at distant targets and never has infinite melee range", () => {
  const { g, t } = setup("gargoyle");
  g.completeRegent(t);
  const e = foe(g, t, 60),
    hp = e.hp;
  g.fire(t);
  assert.ok(t.regentSlash);
  assert.equal((t.finaleShots || []).length, 0);
  g.time = t.regentSlash.at;
  g.updateFinale(t, DT);
  assert.ok(e.hp < hp);
  g.enemies = [];
  const far = foe(g, t, 180);
  g.fire(t);
  assert.ok(t.finaleShots.length > 0);
  assert.equal(far.hp, far.maxHp);
});
test("Boxer level one has no flurry even after a long fight or a legacy saved burst; higher tiers gain different burst lengths", () => {
  const { g, t } = setup("boxer", 1);
  foe(g, t);
  const s = g.stats(t);
  assert.ok(s.rate >= 0.69 && s.maxDamage <= 17);
  t.flurryLeft = 44;
  t.flurryUntil = 100;
  t.flurryAt = 0;
  for (let i = 0; i < 1200; i++) {
    g.time += DT;
    g.updateBoxer(t);
  }
  assert.equal(t.flurryLeft, 0);
  g.fire(t);
  assert.equal(t.punchFlurry, false);
  const counts = [];
  for (const level of [3, 4, 5, 6]) {
    t.level = level;
    t.flurryAt = g.time;
    t.flurryUntil = 0;
    g.updateBoxer(t);
    counts.push(t.flurryLeft);
  }
  assert.deepEqual(counts, [10, 14, 20, 26]);
  const old = snapshot(g);
  delete old.data.release438Revision;
  old.data.towers[0].level = 1;
  old.data.towers[0].flurryLeft = 44;
  const r = Game.restore(old);
  assert.ok(r);
  assert.equal(r.towers[0].flurryLeft, 0);
});
test("Driller tunnel duration scales with distance, leads a moving target and keeps a fresh attack interval after surfacing", () => {
  const { g, t } = setup("driller");
  const e = foe(g, t, 450);
  e.progress = C * 14;
  Object.assign(e, position(g.arena, 0, e.progress));
  e.speed = 45;
  t.drillMoveAt = 0;
  g.updateDriller(t);
  const j = t.drillJourney;
  assert.ok(j);
  const distance = Math.hypot(j.toX - j.fromX, j.toY - j.fromY);
  assert.ok(Math.abs(j.arriveAt - j.start - (0.6 + distance / (C * 4))) < 1e-8);
  assert.ok(j.toX > e.x);
  assert.ok(!highGround(g.arena, t.c, t.r));
  g.time = j.arriveAt + 0.01;
  g.updateDriller(t);
  assert.equal(t.drillJourney, null);
  assert.ok(t.drillMoveAt - g.time >= 5);
});
test("Hydra starts with modestly lower breath damage but has longer breath stamina at both low and high tiers", () => {
  const { g, t } = setup("hydra", 1);
  assert.ok(g.stats(t).damage < DEF.hydra.damage);
  assert.equal(g.hydraBreathSeconds(t), 3.1);
  t.level = 6;
  assert.equal(g.hydraBreathSeconds(t), 4);
  assert.ok(DEF.grandmaster.price < 20000);
});
test("Mirror fades its final visible path with no residual damage, then stays dark until a real target returns", () => {
  const { g, t } = setup("mirror", 3);
  g.towers = g.towers.filter((q) => !q.mirrorPanel);
  const e = foe(g, t, 70);
  t.fireAt = 0;
  g.fire(t);
  g.time = t.mirrorBeam.hitAt + 0.01;
  g.updateMirror(t, DT);
  const beam = t.mirrorBeam;
  e.dead = true;
  g.refreshMirrorVisuals();
  assert.ok(beam.fadeUntil > g.time);
  assert.ok(g.mirrorVisualPath(t, beam));
  const hp = e.hp;
  g.time += 0.45;
  g.updateMirror(t, DT);
  assert.equal(e.hp, hp);
  assert.ok(g.mirrorVisualPath(t, beam));
  g.time += 0.6;
  g.updateMirror(t, DT);
  assert.equal(g.mirrorVisualPath(t, beam), null);
  const next = foe(g, t, 80);
  g.updateMirror(t, DT);
  assert.equal(beam.target, next.id);
  assert.equal(beam.fadeAt, undefined);
});
test("new enemy traits have distinct momentum, shielding, heat rush and visible/hidden phases", () => {
  const { g, t } = setup("scout");
  const roller = foe(g, t, 60, 0, "bulldozer");
  roller.speed = 40;
  g.updateEnemyTraits(roller, 1);
  assert.ok(roller.speed > 40);
  g.slowEnemy(roller, 0.6, 3);
  g.updateEnemyTraits(roller, 1);
  assert.equal(roller.momentum, 0);
  const ward = foe(g, t, 65, 0, "wardweaver");
  ward.wardAt = 0;
  g.updateEnemyTraits(ward, DT);
  assert.ok(roller.shield > 0);
  const ember = foe(g, t, 70, 0, "cinderling");
  ember.speed = 40;
  ember.hp = ember.maxHp * 0.4;
  g.updateEnemyTraits(ember, DT);
  assert.equal(ember.speed, 52);
  const wisp = foe(g, t, 80, 0, "wisp");
  wisp.look.variant = 0;
  g.time = 1;
  g.updateEnemyTraits(wisp, DT);
  assert.equal(wisp.hidden, false);
  g.time = 5;
  g.updateEnemyTraits(wisp, DT);
  assert.equal(wisp.hidden, true);
});
test("all thirty-six new maps preserve connected paths, legal placement, void boundaries and multiple environments", () => {
  const fingerprints = new Set();
  for (let id = 144; id < 180; id++) {
    const m = generateMap(0, 438, id);
    fingerprints.add(JSON.stringify(m.paths));
    assert.ok(["sky", "tidal", "volcanic"].includes(m.theme));
    assert.ok(m.lore.length > 30);
    for (const path of m.paths)
      for (let i = 0; i < path.cells.length; i++) {
        const cell = path.cells[i];
        assert.equal(water(m, cell.c, cell.r), false);
        if (i)
          assert.equal(
            Math.abs(cell.c - path.cells[i - 1].c) +
              Math.abs(cell.r - path.cells[i - 1].r),
            1,
          );
      }
    if (m.theme === "sky") {
      assert.ok(m.landCells instanceof Set);
      assert.ok(water(m, 0, 0));
    }
  }
  assert.equal(fingerprints.size, 36);
});
test("Enemy Command builds a randomized legal defense, spends deployment reserves and never spawns automatic player waves", () => {
  const decks = new Set();
  for (let seed = 1; seed < 6; seed++) {
    const g = new Game({ count: 1, mode: "enemy", seed });
    decks.add(g.invasion.pool.join());
    assert.ok(g.towers.length >= 2);
    assert.ok(g.towers.every((t) => t.aiControlled));
    assert.ok(g.towers.every((t) => !g.arena.roads.has(t.c + "," + t.r)));
  }
  assert.ok(decks.size > 1);
  const g = new Game({ count: 1, mode: "enemy", seed: 438 });
  assert.equal(g.canStart(), true);
  g.startWave();
  const money = g.balance(0),
    sent = g.deployEnemy(0);
  assert.ok(sent.ok);
  assert.equal(g.balance(0), money - 18);
  assert.equal(g.deployEnemy(0).ok, false);
  for (let i = 0; i < 120; i++) g.step(DT);
  assert.equal(g.invasion.deployed[0], 1);
  assert.ok(g.enemies.length <= 1);
  assert.ok(g.towers.every((t) => !g.canControl(0, t)));
  assert.equal(g.phase, "playing");
});
test("AI upgrades on its own budget, enemy command unlocks more cards, supports two commanders and saves deterministically at 20x", () => {
  const g = new Game({
    mode: "enemy",
    count: 2,
    shared: false,
    seed: 439,
    speed: 20,
  });
  g.startWave();
  g.deployEnemy(0);
  g.deployEnemy(1);
  const p1 = g.balance(1);
  g.time = 35;
  g.invasionAI();
  g.step(DT);
  assert.equal(g.balance(1), p1);
  assert.ok(g.invasion.tier >= 2);
  g.cycleEnemyCards(0);
  assert.ok(g.enemyCards(0).some((c) => c[2] === 2));
  assert.equal(g.invasion.pages[1], 0);
  const r = Game.restore(snapshot(g));
  assert.ok(r);
  g.events = [];
  for (let i = 0; i < 100; i++) {
    g.advance(DT);
    r.advance(DT);
  }
  assert.deepEqual(r.serialize(), g.serialize());
  const bad = snapshot(g);
  bad.data.invasion.bank = Infinity;
  assert.equal(Game.restore(bad), null);
});
test("Enemy Command correctly wins on a breached base and loses when reserves and deployed units are exhausted", () => {
  const g = new Game({ count: 1, mode: "enemy", seed: 1 });
  g.startWave();
  g.baseHp = 0;
  g.step(DT);
  assert.equal(g.phase, "won");
  const h = new Game({ count: 1, mode: "enemy", seed: 2 });
  h.startWave();
  h.cash = 0;
  h.enemies = [];
  for (let i = 0; i < 130; i++) h.step(DT);
  assert.equal(h.phase, "over");
});
test("two new towers have distinct six-stage mechanics and bounded, restorable active effects", () => {
  assert.equal(TOWERS.length, 34);
  for (const kind of F.ids) {
    const { g, t, p } = setup(kind);
    g.procedural = false;
    delete g._arena;
    for (let i = 0; i < 4; i++) foe(g, t, 50 + i * 10);
    assert.equal(DEF[kind].upgrades.length, 6);
    const hp = g.enemies[0].hp;
    g.fire(t);
    g.time += 0.31;
    g.updateFrontier(t, DT);
    assert.ok(g.enemies[0].hp < hp);
    assert.equal(p.useAbility().ok, true);
    const r = Game.restore(snapshot(g));
    assert.ok(r);
    g.events = [];
    for (let i = 0; i < 180; i++) {
      g.step(DT);
      r.step(DT);
    }
    assert.deepEqual(r.serialize(), g.serialize());
    assert.ok(t.frontier.traps.length <= 3 && t.frontier.events.length <= 24);
  }
});
test("boss disruption has shorter stuns and much longer cooldowns than the old repeated full shutdowns", () => {
  const { g, t } = setup("scout");
  const e = foe(g, t, 30, 0, "boss");
  e.bossType = 1;
  e.skillAt = 0;
  e.attackAt = 1e9;
  g.updateBoss(e);
  assert.ok(e.skillAt - g.time >= 23);
  g.time = e.skillWarnUntil + 0.01;
  g.updateBoss(e);
  assert.ok(t.stunUntil - g.time <= 0.66);
});

test("ultras need no equipment flags in new or saved runs; only their own level and progress matter", () => {
  for (const kind of ["reaper", "gargoyle"]) {
    const { g, t } = setup(kind);
    g._previewUnlimitedAbilities = false;
    g.evolutionEquipped = [false, false];
    g.regentEquipped = [false, false];
    t.minionKills = 50;
    t.petrifiedCount = 50;
    assert.equal(g.canEvolve(0, t), true);
    t.level = 5;
    assert.equal(g.canEvolve(0, t), false);
    t.level = 6;
    const s = snapshot(g);
    const r = Game.restore(s);
    assert.ok(r);
    assert.equal(r.canEvolve(0, r.towers[0]), true);
  }
});

test("Mirror's last charged ray can finish fading during preparation, after the combat beam is cleared", () => {
  const { g, t } = setup("mirror", 3);
  g.towers = g.towers.filter((q) => !q.mirrorPanel);
  foe(g, t, 70);
  t.fireAt = 0;
  g.fire(t);
  g.time = t.mirrorBeam.hitAt + 0.01;
  g.updateMirror(t, DT);
  g.enemies = [];
  g.queue = [];
  g.finishWave();
  assert.equal(t.mirrorBeam, null);
  assert.ok(t.mirrorAfterglow.fadeUntil > g.time);
  assert.ok(g.mirrorVisualPath(t, t.mirrorAfterglow));
  const r = Game.restore(snapshot(g));
  assert.ok(r);
  g.time += 1;
  assert.equal(g.mirrorVisualPath(t, t.mirrorAfterglow), null);
});
