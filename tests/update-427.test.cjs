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
test("seven removals leave 32 towers and refund saved placements once while normalizing loadouts", () => {
  assert.equal(TOWERS.length, 32);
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

test("all 24 new map variants have valid finite routes, biome lore and explicit single-lap circuits", () => {
  assert.equal(MAP_VARIANTS.length, 180);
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
