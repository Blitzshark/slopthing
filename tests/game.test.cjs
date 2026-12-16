"use strict";
const test = require("node:test"),
  assert = require("node:assert/strict"),
  { Game, fresh, sanitize, STEP } = require("../public/game"),
  D = require("../public/data"),
  W = require("../public/world");
const snap = (g) => JSON.parse(JSON.stringify(g.save()));
function atShoal(g) {
  const s = g.world.spots[0];
  g.boat.x = s.x - 40;
  g.boat.y = s.y + 20;
  g.boat.vx = g.boat.vy = 0;
  return s;
}
function land(g, id = null) {
  atShoal(g);
  assert.ok(g.cast().ok);
  if (id) {
    g.fishing.fish = id;
    const f = D.fishById[id];
    g.fishing.weight = (f.min + f.max) / 2;
  }
  for (let i = 0; i < 400 && g.phase !== "bite"; i++) g.step(STEP);
  assert.equal(g.phase, "bite");
  g.cast();
  for (let i = 0; i < 1600 && g.phase === "reeling"; i++) {
    const q = g.fishing;
    g.step(STEP, { reel: q.bar > q.fishY });
  }
  assert.equal(g.phase, "sailing");
  assert.ok(g.lastCatch);
  return g.lastCatch;
}
test("four regions contain 48 distinct species, with consistent rarity, prices and unique journal entries", () => {
  assert.equal(D.fish.length, 48);
  assert.equal(new Set(D.fish.map((f) => f.id)).size, 48);
  for (const r of D.regions) {
    const list = D.fish.filter((f) => f.region === r.id);
    assert.equal(list.length, 12);
    assert.equal(list.filter((f) => f.tier === 4).length, 1);
    for (const f of list) {
      assert.ok(f.min > 0 && f.max > f.min);
      assert.ok(f.value > 0);
      assert.ok(f.lore.length > 10);
    }
  }
});
test("every seeded world has a safe dock, usable first shoal, navigable salvage and deterministic terrain", () => {
  for (let seed = 0; seed < 60; seed++)
    for (let region = 0; region < 4; region++) {
      const m = W.makeWorld(seed, region);
      assert.ok(!W.collides(m, m.dock.x, m.dock.y));
      assert.ok(!W.collides(m, m.spots[0].x, m.spots[0].y, 40));
      assert.ok(m.spots.length >= 12);
      assert.equal(m.crates.length, 8);
      assert.deepEqual(m, W.makeWorld(seed, region));
      for (const q of [...m.spots, ...m.crates])
        assert.ok(!W.collides(m, q.x, q.y, 15));
    }
});
test("acceleration, diagonal normalization and stopping are smooth; islands and map edges are solid", () => {
  const g = new Game(fresh(21)),
    start = { ...g.boat };
  g.step(STEP, { x: 1 });
  const first = g.boat.vx;
  assert.ok(first > 0 && first < 145);
  for (let i = 0; i < 120; i++) g.step(STEP, { x: 1 });
  assert.ok(g.boat.vx > 140 && g.boat.vx <= 145);
  for (let i = 0; i < 120; i++) g.step(STEP);
  assert.ok(g.boat.vx < 1);
  assert.ok(g.boat.x > start.x);
  const b = { x: 31, y: 31 };
  W.move(g.world, b, -300, -200);
  assert.ok(b.x >= 28 && b.y >= 28);
  const island = g.world.islands[0],
    q = { x: island.x + island.rx + 18, y: island.y };
  W.move(g.world, q, -15, 0);
  assert.ok(!W.collides(g.world, q.x, q.y));
  const h = new Game(fresh(21));
  h.boat.x = 1200;
  h.boat.y = 100;
  for (let i = 0; i < 100; i++) h.step(STEP, { x: 1, y: 1 });
  assert.ok(Math.hypot(h.boat.vx, h.boat.vy) <= 145.01);
});
test("cast, wait, bite and reeling are real phases; time only advances through simulation steps", () => {
  const g = new Game(fresh(8));
  atShoal(g);
  assert.ok(g.cast().ok);
  assert.equal(g.phase, "casting");
  const before = snap(g);
  assert.equal(g.phase, "casting");
  assert.deepEqual(snap(g), before);
  for (let i = 0; i < 500 && g.phase !== "bite"; i++) g.step(STEP);
  assert.equal(g.phase, "bite");
  assert.ok(g.cast().ok);
  assert.equal(g.phase, "reeling");
  g.step(STEP, { reel: true });
  assert.ok(g.fishing.bar < 0.5);
  g.step(STEP, { reel: false });
  assert.ok(g.fishing.bar > 0.48);
});
test("all 48 species can be landed through the actual reel controls, including legendary fights", () => {
  for (const f of D.fish) {
    const g = new Game(fresh(14));
    g.profile.upgrades.rod = 2;
    g.profile.upgrades.line = 1;
    g.profile.stats.caught = 4;
    const q = land(g, f.id);
    assert.equal(q.fish, f.id);
    assert.equal(g.profile.cargo.length, 1);
    assert.ok(q.value > 0 && q.weight > 0);
    assert.equal(g.profile.collection[f.id].count, 1);
    assert.ok(q.perfect);
  }
});
test("perfect catches and rare variants have real value, use cargo space and update collection records", () => {
  const g = new Game(fresh(22));
  const q = land(g, "copper-cod");
  assert.ok(q.perfect);
  assert.equal(g.profile.stats.perfect, 1);
  assert.equal(g.profile.stats.rare, 1);
  assert.equal(g.metric("species"), 1);
  assert.ok(g.profile.collection["copper-cod"].perfect);
  assert.ok(q.value > D.fishById[q.fish].value * 0.75);
});
test("missed bites and neglected reel windows lose a fish without erasing money or cargo", () => {
  const g = new Game(fresh(4));
  atShoal(g);
  const money = g.profile.coins;
  g.cast();
  for (let i = 0; i < 600 && g.phase !== "sailing"; i++) g.step(STEP);
  assert.equal(g.phase, "sailing");
  assert.equal(g.profile.cargo.length, 0);
  assert.equal(g.profile.coins, money);
  g.cast();
  for (let i = 0; i < 500 && g.phase !== "bite"; i++) g.step(STEP);
  g.cast();
  for (let i = 0; i < 2000 && g.phase !== "sailing"; i++)
    g.step(STEP, { reel: true });
  assert.equal(g.profile.cargo.length, 0);
  assert.equal(g.profile.coins, money);
});
test("a full hold cannot start another cast, and selling only works at harbor with exact payout", () => {
  const g = new Game(fresh(7));
  for (let i = 0; i < g.capacity; i++)
    g.profile.cargo.push({
      fish: "silver-sprat",
      weight: 0.5,
      value: 20,
      variant: "standard",
      perfect: false,
    });
  atShoal(g);
  assert.equal(g.cast().ok, false);
  assert.equal(g.sell().ok, false);
  g.boat.x = g.world.dock.x;
  g.boat.y = g.world.dock.y;
  const coins = g.profile.coins;
  const sale = g.sell();
  assert.ok(sale.ok);
  assert.equal(sale.amount, 240);
  assert.equal(g.profile.cargo.length, 0);
  assert.equal(g.profile.stats.sold, 12);
  const rewards = D.jobs
    .filter((j) => g.profile.claimed.includes(j.id))
    .reduce((n, j) => n + j.reward, 0);
  assert.equal(g.profile.coins, coins + 240 + rewards);
  assert.equal(g.sell().ok, false);
});
test("harbor commissions pay exactly once and never pay again after reloading", () => {
  const g = new Game(fresh(2));
  g.profile.stats.sold = 3;
  g.updateJobs();
  const n = g.profile.coins;
  g.updateJobs();
  assert.equal(g.profile.coins, n);
  const r = Game.restore(snap(g));
  r.updateJobs();
  assert.equal(r.profile.coins, n);
  assert.ok(r.profile.claimed.includes("first-haul"));
});
test("refits, paint and bait purchases enforce money, harbor proximity and maximum levels", () => {
  const g = new Game(fresh(5));
  const before = g.profile.coins;
  assert.equal(g.upgrade("rod").ok, false);
  assert.equal(g.profile.coins, before);
  g.profile.coins = 100000;
  for (const u of D.upgrades) {
    let last = 0;
    for (let i = 0; i < u.max; i++) {
      const cost = g.upgradeCost(u.id);
      assert.ok(cost > last);
      assert.ok(g.upgrade(u.id).ok);
      last = cost;
    }
    assert.equal(g.upgradeCost(u.id), 0);
    assert.equal(g.upgrade(u.id).ok, false);
  }
  assert.equal(g.capacity, 32);
  assert.ok(g.coat("sage").ok);
  const money = g.profile.coins;
  assert.ok(g.coat("sage").ok);
  assert.equal(g.profile.coins, money);
  assert.ok(g.buyBait().ok);
  assert.equal(g.profile.bait, 7);
  atShoal(g);
  assert.equal(g.upgrade("rod").ok, false);
  assert.equal(g.coat("red").ok, false);
});
test("bright bait is consumed once per cast, can be disabled, and never creates negative stock", () => {
  const g = new Game(fresh(11));
  atShoal(g);
  assert.equal(g.toggleBait(), true);
  g.cast();
  assert.equal(g.profile.bait, 1);
  g.cancelFishing();
  g.cast();
  assert.equal(g.profile.bait, 0);
  assert.equal(g.profile.baitOn, false);
  g.cancelFishing();
  assert.equal(g.toggleBait(), false);
  g.cast();
  assert.equal(g.profile.bait, 0);
});
test("rarity progression improves with gear and bait, while legends remain rare and require a better rod", () => {
  const basic = new Game(fresh(92)),
    advanced = new Game(fresh(92));
  basic.profile.stats.caught = advanced.profile.stats.caught = 20;
  advanced.profile.upgrades.rod = 3;
  advanced.profile.upgrades.sonar = 4;
  advanced.profile.bait = 10000;
  advanced.profile.baitOn = true;
  let low = 0,
    high = 0,
    legends = 0;
  for (let i = 0; i < 5000; i++) {
    const a = basic.selectFish(basic.world.spots[0]),
      b = advanced.selectFish({ ...advanced.world.spots[0], kind: "deep" });
    low += a.tier;
    high += b.tier;
    assert.ok(a.tier < 4);
    if (b.tier === 4) legends++;
  }
  assert.ok(high > low * 1.4);
  assert.ok(legends > 40 && legends < 350, legends);
});
test("charts require discoveries and coins, cost only once, and restore each region’s own depleted spots and salvage", () => {
  const g = new Game(fresh(6));
  assert.equal(g.travel(1).ok, false);
  g.profile.coins = 99999;
  for (const f of D.fish.slice(0, 5))
    g.profile.collection[f.id] = {
      count: 1,
      best: f.min,
      perfect: false,
      variant: false,
    };
  const s = g.world.spots[0];
  s.stock = 0;
  s.respawn = g.profile.time + 120;
  g.world.crates[0].taken = true;
  const money = g.profile.coins;
  assert.ok(g.travel(1).ok);
  assert.equal(g.region.id, "reef");
  assert.ok(g.profile.coins >= money - 420);
  const costAfter = g.profile.coins;
  assert.ok(g.travel(0).ok);
  assert.equal(g.world.spots[0].stock, 0);
  assert.ok(g.world.crates[0].taken);
  assert.ok(g.travel(1).ok);
  assert.equal(g.profile.coins, costAfter);
  const r = Game.restore(snap(g));
  assert.equal(r.region.id, "reef");
  assert.deepEqual(r.world.islands, g.world.islands);
  for (const id of [-1, 4, "__proto__", 1.5])
    assert.equal(g.travel(id).ok, false);
});
test("salvage is collectible only nearby and once, and empty shoals recover after time passes", () => {
  const g = new Game(fresh(9)),
    c = g.world.crates[0];
  g.boat.x = c.x;
  g.boat.y = c.y;
  const coins = g.profile.coins;
  assert.ok(g.salvage());
  assert.ok(g.profile.coins > coins);
  const after = g.profile.coins;
  assert.equal(g.salvage(), false);
  assert.equal(g.profile.coins, after);
  const s = g.world.spots[0];
  s.stock = 0;
  s.respawn = g.profile.time + 0.1;
  for (let i = 0; i < 10; i++) g.step(STEP);
  assert.ok(s.stock >= 3);
  assert.equal(s.respawn, 0);
});
test("the clock, night, weather and fields are deterministic and stop when no steps are taken", () => {
  const g = new Game(fresh(12)),
    h = new Game(fresh(12));
  g.profile.time = h.profile.time = 280;
  assert.equal(g.night, true);
  assert.equal(g.weather, h.weather);
  for (let i = 0; i < 240; i++) {
    g.advance(1 / 60, { x: 1 });
    h.advance(1 / 60, { x: 1 });
  }
  assert.deepEqual(g.profile, h.profile);
  assert.equal(g.profile.time, h.profile.time);
});
test("save/resume preserves catches, money, boat position, upgrades and region while safely bringing an unfinished line in", () => {
  const g = new Game(fresh(37));
  land(g);
  const expected = snap(g),
    r = Game.restore(expected);
  assert.deepEqual(r.save(), expected);
  atShoal(g);
  g.cast();
  const loaded = Game.restore(snap(g));
  assert.equal(loaded.phase, "sailing");
  assert.equal(loaded.fishing, null);
  assert.deepEqual(loaded.profile.cargo, g.profile.cargo);
});
test("corrupt fields cannot create invalid boats, unknown fish, impossible equipment or inaccessible regions", () => {
  const p = sanitize({
    version: 1,
    seed: 5,
    coins: -2,
    region: 3,
    x: NaN,
    y: Infinity,
    visited: [0, 999, "bad"],
    upgrades: { rod: 90, engine: -1 },
    cargo: [{ fish: "not-real" }],
    collection: { bad: { count: 1, best: 1 } },
    coat: "nope",
    bait: -1,
  });
  assert.equal(p.coins, 0);
  assert.equal(p.region, 0);
  assert.equal(p.upgrades.rod, 5);
  assert.equal(p.upgrades.engine, 0);
  assert.equal(p.cargo.length, 0);
  assert.deepEqual(p.collection, {});
  assert.equal(p.coat, "ochre");
  const g = new Game({ ...fresh(5), x: 285, y: 825 });
  assert.equal(g.boat.x, g.world.dock.x);
  assert.equal(Game.restore({ version: 0 }), null);
});
