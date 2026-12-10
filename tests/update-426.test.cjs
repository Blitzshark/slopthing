const test = require("node:test"),
  assert = require("node:assert/strict");
const {
  Game,
  DEF,
  TOWERS,
  DT,
  CELL: C,
  position,
  highGround,
  water,
} = require("../public/core.js");
const Collection = require("../public/collection.js"),
  Workshop = require("../public/workshop.js");
const { TowerPreview } = require("../public/almanac.js");
function preview(kind, level = 6) {
  const p = new TowerPreview(kind);
  p.setLevel(level);
  const g = p.game,
    t = p.tower;
  g.enemies = [];
  g.queue = ["crawler"];
  g.nextSpawn = 1e9;
  return { p, g, t };
}
function foe(g, x = 5 * C, kind = "armored") {
  const e = g.spawn(kind, 0, x, false);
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
function tick(g, t, seconds) {
  for (let i = 0; i < Math.ceil(seconds / DT); i++) {
    g.time += DT;
    g.updateCollection(t, DT);
  }
}
function site(g, id = 0) {
  for (let r = 0; r < g.arena.rows; r++)
    for (let c = 0; c < g.arena.cols; c++)
      if (
        !g.towerAt(c, r) &&
        !water(g.arena, c, r) &&
        !highGround(g.arena, c, r)
      )
        return { ...g.railDock(c, r), owner: id };
  throw Error("No tunnel site");
}
test("retained Collection towers have distinct six-stage upgrade sets and no Shellback or commander dependencies", () => {
  assert.equal(Collection.ids.length, 3);
  assert.equal(new Set(Collection.ids).size, 3);
  assert.equal(TOWERS.length, 39);
  assert.equal(DEF.shellback, undefined);
  for (const d of Collection.definitions) {
    assert.equal(d.upgrades.length, 6);
    assert.equal(new Set(d.upgrades.map((u) => u.name)).size, 6);
    assert.ok(DEF[d.id].hiddenLevel);
  }
});
test("Sandcastle raises a contact wall with brief stagger, then crumbles without permanent path blocking", () => {
  const { g, t } = preview("sandcastle"),
    e = foe(g);
  g.fire(t);
  tick(g, t, 0.7);
  assert.ok(e.stunUntil > g.time);
  const stagger = e.stunUntil;
  tick(g, t, 0.4);
  assert.equal(e.stunUntil, stagger);
  tick(g, t, 2.3);
  assert.ok(e.hp < e.maxHp);
  tick(g, t, 1);
  assert.equal(t.collectionCasts.length, 0);
});
test("Paint Mixer combinations produce armor break, burning and green poison with slow", () => {
  for (const [previous, current] of [
    [0, 1],
    [0, 2],
    [1, 2],
  ]) {
    const { g, t } = preview("paint-mixer"),
      e = foe(g);
    e.paintInkColor = previous;
    e.paintInkUntil = g.time + 5;
    e.armor = 0.3;
    t.collectionSerial = current === 0 ? 2 : current - 1;
    g.fire(t);
    tick(g, t, 0.4);
    assert.ok(e.hp < e.maxHp);
    if (current === 1) assert.ok(e.armor < 0.3);
    else if (previous === 0) assert.ok(e.burn > 0);
    else assert.ok(e.poison > 0 && e.slow < 1);
  }
});
test("Photocopier prints at most two fragile paper copies from the base with capped HP", () => {
  const { g, t } = preview("photocopier");
  foe(g);
  for (let i = 0; i < 3; i++) {
    t.collectionSerial = 3;
    g.fire(t);
  }
  assert.equal(g.devices.length, 2);
  for (const d of g.devices) {
    assert.equal(d.paperCopy, true);
    assert.ok(d.speed < 0);
    assert.equal(d.progress, g.arena.paths[0].total);
    assert.equal(d.hp, 9);
  }
  tick(g, t, 0.6);
  assert.ok(g.enemies[0].hp < g.enemies[0].maxHp);
});
test("Rail level four tunnel is once per tower, cancelled placement is free, and saved entrances persist between waves", () => {
  const g = new Game({
    count: 2,
    shared: true,
    loadouts: [
      ["rail-marshal", "scout", "cannon", "farm", "tesla"],
      ["rail-marshal", "scout", "cannon", "farm", "tesla"],
    ],
  });
  g.cash = 1e9;
  g.setCursor(0, 4, 7);
  const t = g.place(0).tower;
  t.level = 3;
  g.phase = "playing";
  g.wave = 1;
  t.abilityReady = 0;
  assert.equal(g.ability(0, t).ok, false);
  t.level = 4;
  assert.equal(g.ability(0, t).ok, true);
  assert.ok(g.railOrderFor(0));
  assert.equal(t.railTunnelUsed, undefined);
  g.cancelRailTunnel(0);
  assert.equal(g.ability(0, t).ok, true);
  Object.assign(g.railOrderFor(0), site(g));
  g.rotateRailTunnel(0);
  assert.equal(
    g.railWallFacing(
      g.railOrderFor(0).c,
      g.railOrderFor(0).r,
      g.railOrderFor(0).direction,
    ),
    true,
  );
  assert.equal(g.confirmRailTunnel(0).ok, true);
  assert.equal(t.railTunnelUsed, true);
  assert.equal(g.railTunnels.length, 1);
  assert.equal(g.ability(0, t).ok, false);
  const r = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.ok(r);
  assert.deepEqual(r.railTunnels, g.railTunnels);
  assert.equal(r.ability(0, r.towers[0]).ok, false);
  r.finishWave();
  assert.equal(r.railTunnels.length, 1);
  assert.equal(r.towers[0].railTunnelUsed, true);
});
test("tunnel trains sweep straight contacts, ram backwards within a bounded budget and do not hit twice", () => {
  const { g, t } = preview("rail-marshal", 4),
    e = foe(g);
  t.railTunnelUsed = true;
  g.railTunnels = [
    {
      sourceId: t.id,
      owner: 0,
      c: 2,
      r: 3,
      x: 2.5 * C,
      y: 3.5 * C,
      direction: 0,
      nextAt: g.time,
    },
  ];
  g.updateRailTunnels(0.01);
  const q = g.railTrains[0];
  for (let i = 0; i < 30; i++) {
    g.time += DT;
    g.updateRailTunnels(DT);
  }
  assert.equal(q.hitIds.length, 1);
  assert.ok(e.hp < e.maxHp);
  assert.ok(e.wreckPushLeft > 0 && e.wreckPushLeft <= 65);
  const hp = e.hp;
  g.updateRailTunnels(DT);
  assert.equal(e.hp, hp);
});
test("Mirror migration enforces five per player, refunds excess once and clears old overpowered beams", () => {
  const g = new Game({
    count: 1,
    loadouts: [["mirror", "scout", "cannon", "tesla", "farm"]],
  });
  g.cash = 1e6;
  g.setCursor(0, 4, 7);
  const t = g.place(0).tower;
  t.level = 3;
  for (let i = 0; i < 6; i++)
    g.towers.push({
      ...t,
      id: "legacy" + i,
      c: 5 + i,
      x: (5.5 + i) * C,
      spent: 180,
      mirrorPanel: true,
    });
  const saved = JSON.parse(JSON.stringify(g.serialize()));
  delete saved.data.balance426Revision;
  const before = g.cash,
    r = Game.restore(saved);
  assert.ok(r);
  assert.equal(r.towers.filter((t) => t.kind === "mirror").length, 5);
  assert.equal(r.cash, before + 360);
  const again = Game.restore(JSON.parse(JSON.stringify(r.serialize())));
  assert.equal(again.cash, r.cash);
});
test("all ten mechanisms resume deterministically mid-attack and reject malformed effect state", () => {
  for (const kind of Collection.ids) {
    const g = new Game({
      count: 1,
      seed: 426,
      loadouts: [[kind, "scout", "cannon", "farm", "tesla"]],
    });
    g.cash = 1e9;
    g.setCursor(0, 4, ["sandcastle", "bonsai"].includes(kind) ? 6 : 7);
    const t = g.place(0).tower;
    t.level = 6;
    g.phase = "playing";
    g.wave = 12;
    g.queue = ["crawler"];
    g.nextSpawn = 1e9;
    const e = foe(g, 4 * C);
    g.fire(t);
    for (let i = 0; i < 15; i++) g.step();
    const saved = JSON.parse(JSON.stringify(g.serialize())),
      r = Game.restore(saved);
    assert.ok(r, kind);
    g.events = [];
    for (let i = 0; i < 120; i++) {
      g.step();
      r.step();
    }
    assert.deepEqual(r.serialize(), g.serialize(), kind);
    const malformed = JSON.parse(JSON.stringify(saved));
    if (malformed.data.towers[0].collectionCasts.length) {
      malformed.data.towers[0].collectionCasts[0].x = null;
      assert.equal(Game.restore(malformed), null, kind);
    }
  }
});
test("temporary Rail Marshal copies deploy their own tunnel without taking over either player controls", () => {
  const { g, t } = preview("rail-marshal", 4);
  t.mimic = true;
  t.abilityReady = 0;
  foe(g);
  assert.equal(g.ability(0, t).ok, true);
  assert.equal(g.railOrders.length, 0);
  assert.equal(g.railTunnels.length, 1);
  assert.equal(t.railTunnelUsed, true);
  assert.equal(g.ability(0, t).ok, false);
  g.towers = [];
  g.updateRailTunnels(DT);
  assert.equal(g.railTunnels.length, 0);
});
test("tunnel saves reject invalid directions and targeting cancellation never consumes the once-use flag", () => {
  const g = new Game();
  const d = JSON.parse(JSON.stringify(g.serialize()));
  d.data.railOrders = [{ owner: 0, sourceId: "t1", c: 1, r: 1, direction: 9 }];
  assert.equal(Game.restore(d), null);
  const { g: pg, t } = preview("rail-marshal", 4);
  assert.equal(pg.ability(0, t).ok, true);
  pg.cancelRailTunnel(0);
  assert.ok(!t.railTunnelUsed);
  assert.equal(pg.ability(0, t).ok, true);
});
test("disrupted new towers cannot launch an attack or print copies while disabled", () => {
  for (const kind of Collection.ids) {
    const { g, t } = preview(kind);
    foe(g);
    t.collectionSerial = 3;
    t.disabledUntil = g.time + 10;
    g.fire(t);
    assert.equal(t.collectionCasts?.length || 0, 0, kind);
    assert.equal(g.devices.length, 0, kind);
    t.disabledUntil = 0;
    t.stunUntil = g.time + 10;
    g.fire(t);
    assert.equal(t.collectionCasts?.length || 0, 0, kind);
  }
});
