const test = require("node:test"),
  assert = require("node:assert/strict");
const {
    Game,
    DEF,
    TOWERS,
    DT,
    CELL: C,
    MAP_VARIANTS,
    generateMap,
    position,
    biomeLore,
  } = require("../public/core.js"),
  { TowerPreview } = require("../public/almanac.js");
const removed = [
  "pufferfish",
  "bonsai",
  "juggler",
  "kite-keeper",
  "scarecrow",
  "bonewright",
  "survey-saucer",
];
function fixture(kind, level = 6) {
  const p = new TowerPreview(kind);
  p.setLevel(level);
  const g = p.game,
    t = p.tower;
  g.enemies = [];
  g.queue = ["crawler"];
  g.nextSpawn = 1e9;
  t.fireAt = 0;
  return { p, g, t };
}
function foe(g, kind = "armored", progress = 5 * C) {
  const e = g.spawn(kind, 0, progress, false);
  Object.assign(e, {
    hp: 1e7,
    maxHp: 1e7,
    speed: 0,
    armor: 0,
    shield: 0,
    reward: 0,
    attackAt: 1e9,
    jamAt: 1e9,
    skillAt: 1e9,
  });
  return e;
}
function tick(g, t, method, seconds) {
  for (let i = 0; i < Math.ceil(seconds / DT); i++) {
    g.time += DT;
    g[method](t, DT);
  }
}
test("seven removals leave 37 towers and refund saved placements once while normalizing loadouts", () => {
  assert.equal(TOWERS.length, 37);
  for (const k of removed) assert.equal(DEF[k], undefined);
  const g = new Game({ count: 1 });
  g.cash = 1000;
  const save = JSON.parse(JSON.stringify(g.serialize()));
  delete save.data.balance427Revision;
  save.data.players[0].loadout = [
    "pufferfish",
    "bonsai",
    "scout",
    "tesla",
    "farm",
  ];
  save.data.towers = [
    {
      id: "told",
      kind: "pufferfish",
      level: 6,
      owner: 0,
      x: 216,
      y: 360,
      c: 4,
      r: 7,
      spent: 1777,
      collectionCasts: [{ type: "quill", x: null }],
    },
  ];
  const r = Game.restore(save);
  assert.ok(r);
  assert.equal(r.towers.length, 0);
  assert.equal(r.cash, 2777);
  assert.equal(new Set(r.players[0].loadout).size, 5);
  assert.equal(
    Game.restore(JSON.parse(JSON.stringify(r.serialize()))).cash,
    2777,
  );
});
test("Photocopier copies real boss identity only at max tier, with bounded health, damage and lifetime", () => {
  for (const level of [5, 6]) {
    const { g, t } = fixture("photocopier", level),
      e = foe(g, "boss");
    e.bossType = 3;
    e.name = "Spore Regent";
    t.collectionSerial = 3;
    g.fire(t);
    const d = g.devices[0];
    assert.ok(d.paperCopy);
    assert.equal(d.copyBoss, level === 6);
    assert.equal(d.copyKind, level === 6 ? "boss" : "armored");
    if (level === 6) {
      assert.equal(d.copyBossType, 3);
      assert.ok(d.hp <= 60 && d.hp < e.hp * 0.02);
      assert.ok(d.damage <= g.stats(t).damage * 2);
      assert.ok(d.until <= g.time + 25);
    } else assert.equal(d.hp, 8);
  }
});
test("Paint Mixer chooses a pigment, rewards dominant matching coats and never stacks the team damage multiplier", () => {
  const { g, t } = fixture("paint-mixer"),
    e = foe(g);
  g.updateCollection(t, DT);
  assert.equal(t.chosenPaint, 0);
  e.paintCoats = [4, 1, 2];
  e.paintCoatUntil = g.time + 8;
  g.updateCollection(t, DT);
  assert.ok(e.paintVulnerableUntil > g.time);
  const hp = e.hp;
  g.hit(e, 100, 0, true);
  assert.ok(Math.abs(hp - e.hp - 135) < 1e-6);
  const another = { ...t, id: "tcopy" };
  g.towers.push(another);
  g.updateCollection(another, DT);
  const before = e.hp;
  g.hit(e, 100, 0, true);
  assert.ok(Math.abs(before - e.hp - 135) < 1e-6);
  g.time += 8.1;
  g.updateCollection(t, DT);
  assert.equal(t.chosenPaint, 1);
  assert.ok(!(e.paintVulnerableUntil > g.time));
});
test("ground coatings expire, chosen paint does not affect uncoated enemies and lower levels do not choose pigments", () => {
  const { g, t } = fixture("paint-mixer", 5),
    e = foe(g);
  g.updateCollection(t, DT);
  assert.equal(t.chosenPaint, undefined);
  const hp = e.hp;
  g.hit(e, 100, 0, true);
  assert.equal(hp - e.hp, 100);
  t.level = 6;
  e.paintCoats = [9, 0, 0];
  e.paintCoatUntil = -1;
  t.collectionSerial = 0;
  g.fire(t);
  tick(g, t, "updateCollection", 0.4);
  assert.equal(e.paintCoats[0], 0);
  assert.equal(e.paintCoats[1], 1);
});
test("Rail tunnels must dock at a wall and face inward, cancellation is free and normal demo trains stop during placement", () => {
  const { g, t } = fixture("rail-marshal", 4);
  foe(g);
  assert.equal(g.ability(0, t).ok, true);
  let o = g.railOrderFor(0);
  assert.equal(g.railWallFacing(o.c, o.r, o.direction), true);
  t.railCasts = [];
  g.fireWorkshop(t);
  assert.equal(t.railCasts.length, 0);
  Object.assign(o, { c: 5, r: 2, direction: 0 });
  assert.equal(g.confirmRailTunnel(0).ok, false);
  assert.ok(!t.railTunnelUsed);
  Object.assign(o, { c: 0, r: 3, direction: 2 });
  assert.equal(g.confirmRailTunnel(0).ok, false);
  o.direction = 0;
  assert.equal(g.confirmRailTunnel(0).ok, true);
  assert.equal(t.railTunnelUsed, true);
  g.fireWorkshop(t);
  assert.equal(t.railCasts.length, 0);
});
test("corner rotation stays inward and old floating tunnels migrate to walls without granting another use", () => {
  const g = new Game({
    count: 1,
    loadouts: [["rail-marshal", "scout", "tesla", "farm", "cannon"]],
  });
  g.cash = 1e9;
  g.setCursor(0, 4, 7);
  const t = g.place(0).tower;
  t.level = 4;
  t.railTunnelUsed = true;
  g.railTunnels = [
    {
      owner: 0,
      sourceId: t.id,
      c: 4,
      r: 3,
      x: 216,
      y: 168,
      direction: 0,
      nextAt: 5,
    },
  ];
  const save = JSON.parse(JSON.stringify(g.serialize()));
  delete save.data.balance427Revision;
  const r = Game.restore(save);
  assert.ok(r);
  assert.ok(
    r.railWallFacing(
      r.railTunnels[0].c,
      r.railTunnels[0].r,
      r.railTunnels[0].direction,
    ),
  );
  assert.equal(r.towers[0].railTunnelUsed, true);
  g.railOrders = [{ owner: 0, sourceId: t.id, c: 0, r: 0, direction: 0 }];
  g.rotateRailTunnel(0);
  assert.equal(g.railOrderFor(0).direction, 1);
  g.rotateRailTunnel(0);
  assert.equal(g.railOrderFor(0).direction, 0);
});
test("Domino Depot waits for physical contact then topples each tile once in path order", () => {
  const { g, t } = fixture("domino-depot"),
    e = foe(g);
  g.fire(t);
  const q = t.oddworkCasts[0];
  assert.equal(q.cells.length, 7);
  tick(g, t, "updateOddworks", 0.4);
  assert.equal(e.hp, e.maxHp);
  tick(g, t, "updateOddworks", 0.3);
  assert.ok(q.triggeredAt > 0);
  assert.equal(q.cells[0].hit, true);
  assert.equal(q.cells.at(-1).hit, false);
  tick(g, t, "updateOddworks", 1.1);
  assert.ok(q.cells.every((c) => c.hit));
  assert.ok(e.hp < e.maxHp);
  const hp = e.hp;
  tick(g, t, "updateOddworks", 0.4);
  assert.equal(e.hp, hp);
});
test("Gravity Press lifts ordinary enemies, bosses resist lifting and its impact remains local", () => {
  const { g, t } = fixture("gravity-press"),
    e = foe(g),
    boss = foe(g, "boss", 5.1 * C),
    far = foe(g, "armored", 14 * C);
  g.fire(t);
  assert.ok(e.pressLiftUntil > g.time);
  assert.ok(!boss.pressLiftUntil);
  tick(g, t, "updateOddworks", 0.9);
  assert.equal(e.hp, e.maxHp);
  tick(g, t, "updateOddworks", 0.4);
  assert.ok(e.hp < e.maxHp && boss.hp < boss.maxHp);
  assert.equal(far.hp, far.maxHp);
});
test("Jackpot foretells an enemy defeat, waits three seconds, then performs it and pays cash once", () => {
  const { g, t } = fixture("pinball"),
    e = foe(g);
  const b = {};
  const q = g.beginFortune(t, b, "death"),
    cash = g.balance(0);
  assert.equal(q.target, e.id);
  assert.equal(b.fortuneType, "death");
  g.time = q.at - 0.01;
  g.updateFortunes(t);
  assert.equal(e.dead, false);
  assert.equal(g.balance(0), cash);
  g.time = q.at;
  g.updateFortunes(t);
  assert.equal(e.dead, true);
  assert.ok(g.balance(0) > cash);
  const paid = g.balance(0);
  g.updateFortunes(t);
  assert.equal(g.balance(0), paid);
});
test("foretold upgrade really advances its chosen tower without consuming the owner wallet", () => {
  const { g, t } = fixture("pinball");
  const source = {
    ...t,
    id: "upgrade",
    kind: "scout",
    level: 2,
    spent: 300,
    mimic: false,
  };
  g.towers.push(source);
  foe(g);
  const b = {},
    q = g.beginFortune(t, b, "upgrade"),
    cash = g.balance(0);
  assert.equal(q.target, source.id);
  assert.equal(q.level, 3);
  g.time = q.at;
  g.updateFortunes(t);
  assert.equal(source.level, 3);
  assert.ok(g.balance(0) >= cash + q.payout);
});
test("foretold terrain changes preserve path coordinates, tower sites and damage stats", () => {
  const { g, t } = fixture("pinball");
  const path = JSON.stringify(g.arena.paths);
  foe(g);
  const q = g.beginFortune(t, {}, "terrain");
  const r = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.ok(r);
  g.time = q.at;
  g.updateFortunes(t);
  assert.equal(g.arena.theme, q.theme);
  assert.equal(JSON.stringify(g.arena.paths), path);
  assert.ok(g.enemies.every((e) => e.look.environment === q.theme));
  assert.equal(g.towers[0].kind, "pinball");
});
test("Jackpot ball rolls slowly during its future window and then accelerates; forecast survives saving", () => {
  const { g, t } = fixture("pinball");
  foe(g);
  g.towerRandom = () => 0.99;
  g.fireCurio(t);
  t.balls = [];
  g.towerRandom = () => 0;
  g.fireCurio(t);
  delete g.towerRandom;
  const b = t.balls[0];
  assert.ok(b.jackpot && b.fortuneAt > g.time);
  const x = b.x,
    y = b.y;
  tick(g, t, "updateCurio", 1);
  assert.ok(Math.hypot(b.x - x, b.y - y) < 13);
  const r = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.ok(r);
  assert.equal(r.towers[0].fortunes[0].at, t.fortunes[0].at);
  assert.equal(r.towers[0].balls[0].fortuneType, b.fortuneType);
});
test("all 24 new map variants have valid finite routes, biome lore and explicit single-lap circuits", () => {
  assert.equal(MAP_VARIANTS.length, 144);
  for (let id = 120; id < 144; id++) {
    const m = generateMap(0, 91, id);
    assert.equal(m.theme, id < 132 ? "fungal" : "ruins");
    assert.ok(m.lore.length > 60);
    assert.ok(m.paths[0].total < C * (m.cols + m.rows * 3));
    const cells = m.paths[0].cells,
      counts = new Map();
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i];
      counts.set(c.c + "," + c.r, (counts.get(c.c + "," + c.r) || 0) + 1);
      if (i)
        assert.equal(
          Math.abs(c.c - cells[i - 1].c) + Math.abs(c.r - cells[i - 1].r),
          1,
        );
    }
    assert.ok(Math.max(...counts.values()) <= 2);
    assert.equal(m.routeLoops, id >= 132 ? 1 : 0);
  }
});
test("enemies and bosses match map faction and preserve their role health, with lore readable for every biome", () => {
  for (const layoutId of [0, 120, 132]) {
    const g = new Game({ count: 1, seed: 77, procedural: true, layoutId });
    g.wave = 10;
    const e = g.spawn("boss"),
      m = g.arena;
    assert.equal(e.look.environment, m.theme);
    assert.equal(e.look.accent, biomeLore(m.theme).accent);
    assert.ok(e.lore.length > 50);
    assert.ok(e.hp > 0);
    const s = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
    assert.ok(s);
    assert.deepEqual(s.enemies[0].look, e.look);
    assert.deepEqual(s.arena.paths, m.paths);
  }
});
test("both new mechanisms resume mid-attack exactly and malformed active effects are rejected", () => {
  for (const kind of ["domino-depot", "gravity-press"]) {
    const g = new Game({
      count: 1,
      seed: 427,
      loadouts: [[kind, "scout", "tesla", "cannon", "farm"]],
    });
    g.cash = 1e9;
    g.setCursor(0, 4, 6);
    const t = g.place(0).tower;
    t.level = 6;
    g.phase = "playing";
    g.wave = 12;
    g.queue = ["crawler"];
    g.nextSpawn = 1e9;
    foe(g, "armored", 4 * C);
    g.fire(t);
    const saved = JSON.parse(JSON.stringify(g.serialize())),
      r = Game.restore(saved);
    assert.ok(r);
    g.events = [];
    for (let i = 0; i < 90; i++) {
      g.step();
      r.step();
    }
    assert.deepEqual(r.serialize(), g.serialize());
    const bad = JSON.parse(JSON.stringify(saved));
    bad.data.towers[0].oddworkCasts[0].damage = null;
    assert.equal(Game.restore(bad), null);
  }
});
