const test = require("node:test");
const assert = require("node:assert/strict");
const { Game, TOWERS, DEF, bossFor, CELL: C } = require("../public/core.js");
const { draft, upgrades } = require("../public/expedition.js");
function placed(g, kind, level = 1) {
  const p = g.players[0];
  p.loadout[0] = kind;
  p.slot = 0;
  g.cash = 1e8;
  p.cash = 1e8;
  for (let r = 0; r < g.arena.rows; r++)
    for (let c = 0; c < g.arena.cols; c++) {
      p.c = c;
      p.r = r;
      if (g.placement(0).ok) {
        assert.equal(g.place(0).ok, true);
        const t = g.towers.at(-1);
        t.level = level;
        return t;
      }
    }
  assert.fail("No legal placement for " + kind);
}
test("random drafts are reproducible, varied, unique, affordable, and cover aircraft", () => {
  const seen = new Set(),
    opening = new Set();
  for (let seed = 0; seed < 300; seed++)
    for (let owner = 0; owner < 2; owner++) {
      const ids = draft(TOWERS, seed, owner, 0);
      assert.deepEqual(ids, draft(TOWERS, seed, owner, 0));
      assert.equal(new Set(ids).size, 5);
      assert.ok(ids.some((k) => DEF[k].damage > 0 && DEF[k].price <= 500));
      assert.ok(ids.some((k) => DEF[k].air && DEF[k].price <= 1600));
      opening.add(ids.join(","));
      draft(TOWERS, seed, owner, 12).forEach((k) => seen.add(k));
    }
  assert.ok(opening.size > 250);
  assert.deepEqual([...seen].sort(), TOWERS.map((d) => d.id).sort());
});
test("one redraw per preparation; next wave redraws without changing placed towers", () => {
  const g = new Game({ count: 2, randomized: true, seed: 429 });
  const original = g.players[0].loadout.slice();
  const t = placed(g, "scout");
  assert.equal(g.rerollDraft(0).ok, true);
  assert.notDeepEqual(g.players[0].loadout, original);
  assert.equal(g.rerollDraft(0).ok, false);
  assert.equal(g.rerollDraft(1).ok, true);
  g.phase = "playing";
  assert.equal(g.rerollDraft(0).ok, false);
  g.wave = 1;
  g.finishWave();
  assert.deepEqual(g.draftRolls, [0, 0]);
  assert.equal(g.towers[0], t);
  assert.deepEqual(g.players[0].loadout, draft(TOWERS, g.seed, 0, 1));
});
test("random base offers are unique, vary by seed and exclude purchased upgrades", () => {
  const found = new Set();
  for (let seed = 0; seed < 40; seed++) {
    const g = new Game({ count: 1, randomized: true, seed });
    g.players[0].cash = 1e6;
    g.cash = 1e6;
    assert.equal(new Set(g.baseOffers).size, 2);
    g.baseOffers.forEach((k) => found.add(k));
    const purchased = g.baseOffers[0];
    assert.equal(g.buyBaseUpgrade(0, "saw").ok, true);
    assert.equal(g.buyBaseUpgrade(0, "saw").ok, false);
    g.refreshBaseOffers();
    assert.ok(!g.baseOffers.includes(purchased));
  }
  assert.deepEqual([...found].sort(), Object.keys(upgrades).sort());
});
test("drafts, base offers and redraw limits survive saving and cannot accept malformed state", () => {
  const g = new Game({ count: 2, randomized: true, seed: 429 });
  g.rerollDraft(1);
  const save = JSON.parse(JSON.stringify(g.serialize())),
    r = Game.restore(save);
  assert.ok(r);
  assert.equal(r.randomized, true);
  assert.deepEqual(r.baseOffers, g.baseOffers);
  assert.deepEqual(
    r.players.map((p) => p.loadout),
    g.players.map((p) => p.loadout),
  );
  assert.equal(r.rerollDraft(1).ok, false);
  save.data.baseOffers = ["unknown"];
  assert.equal(Game.restore(save), null);
});
test("each boss bag contains eight different bosses including Boss Siege encounters", () => {
  for (const seed of [1, 45, 429]) {
    assert.equal(
      new Set(Array.from({ length: 8 }, (_, i) => bossFor((i + 1) * 5, seed)))
        .size,
      8,
    );
    const g = new Game({ count: 1, mode: "siege", seed }),
      ids = [];
    for (let wave = 2; wave <= 16; wave += 2) {
      g.wave = wave;
      ids.push(g.spawn("boss", 0, 0).bossType);
    }
    assert.equal(new Set(ids).size, 8);
  }
});
test("Gatling builds sustained damage and cools after losing targets", () => {
  const g = new Game({ count: 1, seed: 429 }),
    t = placed(g, "gatling");
  g.wave = 10;
  const e = g.spawn("bracer", 0, 0);
  e.x = t.x + C;
  e.y = t.y;
  e.hp = e.maxHp = 1e6;
  g.fireNewTower(t);
  const first = g.shots.at(-1).damage;
  for (let i = 0; i < 12; i++) g.fireNewTower(t);
  assert.ok(g.shots.at(-1).damage > first);
  assert.equal(t.spin, 1);
  g.time += 2;
  g.updateNewTower(t, 1);
  assert.equal(t.spin, 0.5);
});
test("Flare Lantern reveals hidden enemies to ordinary towers and fields expire", () => {
  const g = new Game({ count: 1, seed: 429 }),
    t = placed(g, "flare-lantern");
  g.wave = 10;
  const e = g.spawn("stalker", 0, 0);
  e.x = t.x + C;
  e.y = t.y;
  e.progress = 0;
  t.newCasts = [
    { x: e.x, y: e.y, r: C * 2, damage: 10, start: 0, at: 0, until: 2 },
  ];
  assert.equal(g.visibleTo(e, { hidden: false, air: false }), false);
  g.updateNewTower(t, 0.1);
  assert.ok(e.revealedUntil > g.time);
  assert.equal(g.visibleTo(e, { hidden: false, air: false }), true);
  g.time = 3;
  g.updateNewTower(t, 0.1);
  assert.equal(t.newCasts.length, 0);
});
test("Firework blooms hit once and mastery adds bounded starfall damage", () => {
  const g = new Game({ count: 1, seed: 429 }),
    t = placed(g, "firework-stand", 6);
  g.wave = 10;
  const e = g.spawn("crawler", 0, 0);
  e.x = t.x + C;
  e.y = t.y;
  e.hp = e.maxHp = 10000;
  t.newCasts = [
    {
      x: e.x,
      y: e.y,
      r: C * 2,
      damage: 100,
      start: 0,
      at: 0,
      until: 2,
      hit: false,
    },
  ];
  g.updateNewTower(t, 0.1);
  const hp = e.hp;
  assert.ok(hp < 10000);
  g.updateNewTower(t, 0.1);
  assert.ok(e.hp < hp && hp - e.hp < 10);
  g.time = 3;
  g.updateNewTower(t, 0.1);
  assert.equal(t.newCasts.length, 0);
  assert.ok(Game.restore(JSON.parse(JSON.stringify(g.serialize()))));
});

test("random base upgrade purchases apply armor, plating, repairs, salvage and perimeter effects", () => {
  function install(kind) {
    const g = new Game({ count: 1, randomized: true, seed: 429 });
    g.cash = 1e6;
    g.players[0].cash = 1e6;
    g.baseOffers = [kind];
    assert.equal(g.buyBaseUpgrade(0, "saw").ok, true);
    return g;
  }
  const armor = install("armor");
  assert.equal(armor.baseMax, 120);
  assert.equal(armor.baseHp, 120);
  const reserve = install("reserve");
  assert.equal(reserve.baseMax, 135);
  assert.equal(reserve.baseHp, 120);
  const medbay = install("medbay");
  medbay.baseHp = 70;
  medbay.finishWave();
  const untreated = new Game({ count: 1, seed: 429 });
  untreated.baseHp = 70;
  untreated.finishWave();
  assert.equal(medbay.baseHp, untreated.baseHp + 5);
  const plain = new Game({ count: 1, seed: 429 }),
    salvage = install("salvage");
  let gains = [];
  for (const g of [plain, salvage]) {
    g.wave = 5;
    const e = g.spawn("crawler", 0, 0),
      cash = g.balance(0);
    g.hit(e, e.hp * 2, 0, true);
    gains.push(g.balance(0) - cash);
  }
  assert.ok(Math.abs(gains[1] / gains[0] - 1.12) < 0.03);
  const cold = install("frostline");
  cold.wave = 5;
  const e = cold.spawn("crawler", 0, cold.arena.paths[0].total - C * 2);
  cold.updateEnemy(e, 0.01);
  assert.ok(e.slowUntil > cold.time);
  assert.ok(e.slow <= 0.65);
  for (const g of [armor, reserve, medbay, salvage, cold])
    assert.ok(Game.restore(JSON.parse(JSON.stringify(g.serialize()))));
});
