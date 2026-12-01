const test = require("node:test"),
  assert = require("node:assert/strict");
const {
  Game,
  CELL,
  DT,
  TOWERS,
  DEF,
  MAPS,
  MODES,
  EVENTS,
  stats,
  position,
  generateMap,
  water,
  wavePlan,
  waveEvent,
  freshProfile,
  fixedView,
} = require("../public/core.js");
function advance(g, seconds) {
  for (let i = 0; i < seconds / DT; i++) g.step();
}
function fixture(kind = "scout", count = 2) {
  const g = new Game({ seed: 42, count, loadouts: [[kind], [kind]] });
  g.cash = 1e7;
  g.players.forEach((p) => (p.cash = 1e7));
  const t = g.place(0).tower;
  g.phase = "playing";
  g.wave = 8;
  g.queue = ["walker"];
  g.nextSpawn = 1e8;
  return [g, t];
}
function nearby(g, t, kind = "armored") {
  const e = g.spawn(kind);
  e.x = e.px = t.x + 45;
  e.y = e.py = t.y;
  e.speed = 0;
  e.progress = 0;
  e.hp = e.maxHp = 100000;
  return e;
}
// A stationary enemy on the actual path, not an off-route rendering fixture.
function roadEnemy(g, t, kind = "armored") {
  const path = g.arena.paths[0],
    index = path.cells.findIndex(
      (q) =>
        Math.hypot((q.c + 0.5) * CELL - t.x, (q.r + 0.5) * CELL - t.y) <
        CELL * 3,
    );
  const e = g.spawn(kind, 0, Math.max(0, index) * CELL);
  e.speed = 0;
  e.hp = e.maxHp = 100000;
  return e;
}

test("the reset roster contains only Scout and Sniper with five explicit visual and stat stages", () => {
  assert.deepEqual(
    TOWERS.map((d) => d.id),
    ["scout", "sniper"],
  );
  assert.deepEqual(
    DEF.scout.stages.map((s) => s.name),
    [
      "Scout",
      "Improved Precision",
      "Target Practice",
      "Precise Aiming",
      "Double Tap",
    ],
  );
  for (const d of TOWERS) {
    assert.equal(d.stages.length, 5);
    for (let i = 1; i < 5; i++) {
      assert.ok(d.stages[i].damage >= d.stages[i - 1].damage);
      assert.ok(d.stages[i].rate < d.stages[i - 1].rate);
      assert.notEqual(d.stages[i].gear, d.stages[i - 1].gear);
    }
  }
  assert.equal(DEF.scout.stages[4].burst, 2);
  assert.equal(DEF.sniper.stages[4].pierce, 1);
});
test("profiles have unlimited testing coins while match wallets and five-slot loadouts remain finite", () => {
  const p = freshProfile();
  assert.equal(p.unlimitedCoins, true);
  assert.ok(Number.isFinite(p.coins));
  assert.equal(p.loadout.length, 5);
  assert.equal(p.loadout.filter(Boolean).length, 1);
  const g = new Game({ seed: 1 });
  assert.equal(g.balance(0), 1200);
  assert.equal(g.select(0, 1), false);
  assert.equal(g.select(0, 0), true);
});
test("both builders move independently with bounds and the fixed view never depends on their separation", () => {
  const g = new Game({ seed: 3 });
  const view = fixedView(1440, 960, g.arena),
    a = { c: g.players[0].c, r: g.players[0].r },
    b = { c: g.players[1].c, r: g.players[1].r };
  g.moveCursor(0, 1, 0);
  g.moveCursor(1, 0, 1);
  assert.equal(g.players[0].c, a.c + 1);
  assert.equal(g.players[1].r, b.r + 1);
  g.setCursor(0, 0, 0);
  g.setCursor(1, 1000, 1000);
  assert.equal(g.players[1].c, g.arena.cols - 1);
  assert.deepEqual(fixedView(1440, 960, g.arena), view);
  assert.ok(view.scale > 0);
});
test("shared and separate wallets enforce upgrade and selling ownership and split kill rewards", () => {
  const shared = new Game({ seed: 7 });
  const a = shared.place(0).tower;
  assert.equal(shared.balance(1), 1000);
  assert.ok(shared.upgrade(1, a).ok);
  assert.equal(shared.sell(1, a).ok, false);
  const g = new Game({ seed: 7, shared: false }),
    t = g.place(0).tower;
  assert.equal(g.balance(0), 400);
  assert.equal(g.balance(1), 600);
  assert.equal(g.upgrade(1, t).ok, false);
  g.wave = 1;
  const e = g.spawn("walker");
  g.hit(e, 1e5, 0);
  assert.equal(g.balance(0), 406);
  assert.equal(g.balance(1), 606);
});
test("placement rejects roads, water, occupied tiles, active discharge zones and insufficient cash", () => {
  const g = new Game({ seed: 8 }),
    road = g.arena.paths[0].cells[3];
  g.setCursor(0, road.c, road.r);
  assert.equal(g.place(0).ok, false);
  let found = false;
  for (let r = 0; r < g.arena.rows && !found; r++)
    for (let c = 0; c < g.arena.cols && !found; c++)
      if (water(g.arena, c, r)) {
        g.setCursor(0, c, r);
        assert.equal(g.place(0).ok, false);
        found = true;
      }
  const safe = new Game({ seed: 8 }),
    t = safe.place(0).tower;
  assert.equal(safe.place(0).ok, false);
  safe.setCursor(0, t.c + 1, t.r);
  safe.cash = 0;
  assert.equal(safe.place(0).ok, false);
  safe.cash = 1000;
  safe.hazards.push({
    c: safe.players[0].c,
    r: safe.players[0].r,
    at: 0,
    until: 100,
  });
  assert.equal(safe.place(0).ok, false);
});
test("upgrades pay exact stage prices, Double Tap doubles shots, and max stage cannot be exceeded", () => {
  const [g, t] = fixture();
  for (let level = 1; level <= 4; level++) {
    const cost = DEF.scout.stages[level].cost,
      before = g.cash;
    assert.equal(g.upgradeCost(t), cost);
    assert.ok(g.upgrade(0, t).ok);
    assert.equal(t.level, level);
    assert.equal(g.cash, before - cost);
  }
  assert.equal(g.upgrade(0, t).ok, false);
  const target = nearby(g, t);
  const s = g.stats(t);
  for (let i = 0; i < s.burst; i++)
    g.shoot(t, target, s.damage, s.rate, s.pierce, i * 0.085);
  assert.equal(g.shots.length, 2);
  assert.ok(g.shots[1].born > g.shots[0].born);
  const before = g.cash,
    sale = g.sell(0, t);
  assert.equal(sale.amount, Math.floor(t.spent * 0.7));
  assert.equal(g.cash, before + sale.amount);
});
test("rifle armor penetration and delayed pistol bullets cause actual damage at impact", () => {
  const [g, t] = fixture("sniper");
  const e = nearby(g, t);
  e.armor = 0.5;
  const hp = e.hp;
  g.hit(e, 100, 0, 0);
  assert.equal(hp - e.hp, 50);
  const h = e.hp;
  g.hit(e, 100, 0, 1);
  assert.equal(h - e.hp, 100);
  g.shoot(t, e, 10, 1, 0);
  assert.equal(e.hp, h - 100);
  assert.ok(g.shots[0].at > g.time);
  g.time = g.shots[0].at;
  const shot = g.shots[0];
  g.hit(e, shot.damage, shot.owner, shot.pierce);
  assert.equal(e.hp, h - 105);
});
test("max Scout deploys troops every ten wave seconds, without stopping after three living troops", () => {
  const [g, t] = fixture();
  t.level = 4;
  t.nextTroop = 10;
  g.enemies = [];
  advance(g, 9.8);
  assert.equal(g.troops.length, 0);
  advance(g, 0.3);
  assert.equal(g.troops.length, 1);
  assert.equal(g.troops[0].source, t.id);
  const first = g.troops[0],
    before = first.progress;
  advance(g, 0.5);
  assert.ok(first.progress < before);
  advance(g, 20);
  assert.equal(g.troops.length, 3);
  advance(g, 10);
  assert.equal(g.troops.length, 4);
});
test("troops enter at the route end, walk backward, shoot at medium range and die after three contacts", () => {
  const [g, t] = fixture();
  t.level = 4;
  const u = g.deployTroop(t);
  assert.equal(u.progress, g.arena.paths[u.lane].total);
  const e = g.spawn("armored", u.lane, u.progress - CELL * 2);
  e.speed = 0;
  e.hp = e.maxHp = 1000;
  t.stunUntil = 100;
  advance(g, 0.5);
  assert.ok(e.hp < e.maxHp);
  assert.ok(u.progress < g.arena.paths[u.lane].total);
  for (let i = 0; i < 3; i++) {
    u.progress = e.progress;
    const p = position(g.arena, e.lane, e.progress);
    u.x = u.px = p.x;
    u.y = u.py = p.y;
    u.speed = 0;
    u.contacts[e.id] = 0;
    advance(g, DT);
    if (i < 2) assert.equal(u.hp, 2 - i);
  }
  assert.ok(!g.troops.includes(u));
});
test("troops stop spawning during preparation and below max level", () => {
  const [g, t] = fixture();
  t.level = 3;
  t.nextTroop = 0;
  advance(g, 11);
  assert.equal(g.troops.length, 0);
  t.level = 4;
  g.phase = "build";
  advance(g, 20);
  assert.equal(g.troops.length, 0);
  assert.ok(g.startWave());
  assert.ok(t.nextTroop >= g.time + 9.9);
});
test("troops despawn at the enemy entrance without damaging the base", () => {
  const [g, t] = fixture();
  const u = g.deployTroop(t),
    hp = g.baseHp;
  u.progress = 0.1;
  advance(g, 0.1);
  assert.ok(!g.troops.includes(u));
  assert.equal(g.baseHp, hp);
});
test("waves show the route for nine seconds and delay enemy arrival to leave the route legible", () => {
  const g = new Game({ seed: 4 });
  assert.equal(g.startWave(), false);
  g.place(0);
  assert.equal(g.startWave(), true);
  assert.ok(g.routeUntil >= g.time + 9);
  assert.equal(g.enemies.length, 0);
  advance(g, 2.9);
  assert.equal(g.enemies.length, 0);
  advance(g, 0.2);
  assert.ok(g.enemies.length > 0);
});
test("wave plans contain minibosses, mode-specific final bosses, and deterministic escalating events", () => {
  assert.ok(wavePlan(5, 2, 8).includes("miniboss"));
  assert.ok(wavePlan(20, 2, 8).includes("boss"));
  assert.ok(wavePlan(12, 2, 8, "siege").includes("boss"));
  assert.ok(wavePlan(2, 2, 8, "siege").includes("miniboss"));
  assert.ok(wavePlan(15, 2, 8, "rush").includes("boss"));
  assert.ok(!wavePlan(10, 2, 8).includes("boss"));
  assert.ok(wavePlan(20, 2, 8).length > wavePlan(1, 2, 8).length);
  assert.equal(waveEvent(1, 9), null);
  assert.ok(EVENTS[waveEvent(4, 9)]);
  assert.equal(waveEvent(4, 9), waveEvent(4, 9));
});
test("events change real speed, armor, health and tower range", () => {
  const [g, t] = fixture(),
    normal = g.spawn("walker");
  g.event = "haste";
  const quick = g.spawn("walker");
  assert.ok(quick.speed > normal.speed);
  g.event = "armor";
  const tough = g.spawn("walker");
  assert.ok(tough.hp > normal.hp && tough.armor > normal.armor);
  g.event = "fog";
  assert.ok(g.stats(t).range < stats(t.kind, t.level).range);
});
test("discharges warn before jamming towers and damaging nearby troops", () => {
  const [g, t] = fixture();
  const u = g.deployTroop(t);
  u.speed = 0;
  g.warnHazard(Math.floor(u.x / CELL), Math.floor(u.y / CELL));
  g.warnHazard(t.c, t.r);
  advance(g, 1.7);
  assert.equal(t.stunUntil, 0);
  advance(g, 0.2);
  assert.ok(t.stunUntil > g.time);
  assert.ok(g.events.some((e) => e.type === "discharge"));
  assert.equal(u.hp, 2);
});
test("boss thresholds transform the battlefield twice and open real reinforcement rifts", () => {
  const [g, t] = fixture();
  g.wave = 20;
  const boss = g.spawn("boss");
  boss.speed = 0;
  boss.hp = boss.maxHp * 0.69;
  g.updateEnemy(boss, DT);
  assert.equal(boss.phase, 2);
  assert.equal(g.environment, 2);
  assert.ok(g.hazards.length > 0);
  boss.hp = boss.maxHp * 0.34;
  g.updateEnemy(boss, DT);
  assert.equal(boss.phase, 3);
  assert.equal(g.environment, 3);
  assert.ok(g.rifts.length);
  assert.equal(g.stats(t).rate, stats(t.kind, t.level).rate * 1.12);
  g.rifts.forEach((r) => (r.next = 0));
  g.step();
  assert.ok(g.enemies.some((e) => e.kind === "runner" && e.progress > 0));
  g.hit(boss, 1e9, 0, 1);
  assert.equal(g.rifts.length, 0);
});
test("a real starting budget can clear the first wave and earn match cash", () => {
  const g = new Game({ count: 1, seed: 17 });
  let built = 0;
  for (const cell of g.arena.paths[0].cells.slice(3, 9)) {
    for (const [dc, dr] of [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
    ]) {
      if (built >= 3) break;
      g.setCursor(0, cell.c + dc, cell.r + dr);
      if (g.place(0).ok) built++;
    }
  }
  assert.equal(built, 3);
  assert.equal(g.cash, 0);
  g.startWave();
  for (let i = 0; i < 60 * 180 && g.phase === "playing"; i++) g.step();
  assert.equal(g.phase, "build");
  assert.equal(g.wave, 1);
  assert.ok(g.cash > 0);
  assert.equal(g.baseHp, g.baseMax);
});
test("each finite mode reaches victory and can continue; endurance does not end", () => {
  for (const mode of Object.keys(MODES)) {
    const g = new Game({ mode, seed: 3 });
    g.wave = MODES[mode].waves === Infinity ? 40 : MODES[mode].waves;
    g.finishWave();
    assert.equal(g.phase, mode === "endurance" ? "build" : "won");
    if (g.phase === "won") {
      assert.ok(g.continueEndless());
      assert.equal(g.phase, "build");
    }
  }
});
test("save/restore preserves generated maps, troop health, cooldowns, hazards and exact combat", () => {
  const [g, t] = fixture();
  t.level = 4;
  const u = g.deployTroop(t);
  u.hp = 2;
  g.warnHazard(t.c, t.r);
  g.spawn("armored", 0, 100);
  advance(g, 1);
  const restored = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.ok(restored);
  assert.deepEqual(restored.arena.paths, g.arena.paths);
  g.events = [];
  restored.events = [];
  for (let i = 0; i < 120; i++) {
    g.step();
    restored.step();
  }
  assert.deepEqual(restored.serialize(), g.serialize());
  assert.equal(Game.restore({ version: 3, data: g.serialize().data }), null);
});
test("hundreds of generated maps remain connected, deterministic and safe for both builder spawns", () => {
  for (let seed = 0; seed < 80; seed++)
    for (let biome = 0; biome < 3; biome++) {
      const g = new Game({ seed, map: biome }),
        m = g.arena;
      assert.deepEqual(m.paths, generateMap(biome, seed).paths);
      for (const path of m.paths) {
        for (let i = 0; i < path.cells.length; i++) {
          const q = path.cells[i];
          assert.ok(q.c >= 0 && q.c < m.cols && q.r >= 0 && q.r < m.rows);
          if (i) {
            const p = path.cells[i - 1];
            assert.equal(Math.abs(p.c - q.c) + Math.abs(p.r - q.r), 1);
          }
        }
        assert.deepEqual(path.cells.at(-1), m.paths[0].cells.at(-1));
      }
      for (const p of g.players)
        assert.ok(
          p.c >= 0 &&
            p.c < m.cols &&
            !m.roads.has(p.c + "," + p.r) &&
            !water(m, p.c, p.r),
        );
    }
});
