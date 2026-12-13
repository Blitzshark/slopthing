const test = require("node:test"),
  assert = require("node:assert/strict");
const {
  Game,
  ENEMIES,
  MODES,
  CELL,
  DT,
  water,
  endlessThreat,
} = require("../public/core.js");
const legacy = require("./fixtures/v412-defense.json");
const copy = (x) => JSON.parse(JSON.stringify(x));
test("version 4.12 saves migrate onto one road, retain progress and apply the boss nerf once", () => {
  const raw = copy(legacy),
    before = copy(raw.data),
    g = Game.restore(raw);
  assert.ok(g);
  assert.equal(g.wave, before.wave);
  assert.equal(g.cash, before.cash);
  assert.deepEqual(
    g.players.map((p) => p.cash),
    before.players.map((p) => p.cash),
  );
  assert.equal(g.routeRevision, 2);
  assert.equal(g.balanceRevision, 2);
  assert.equal(g.arena.paths.length, 1);
  assert.equal(g.players[0].firstPerson, undefined);
  assert.equal(g.players[0].controlledTower, undefined);
  const boss = g.enemies.find((e) => e.kind === "boss"),
    oldBoss = before.enemies.find((e) => e.kind === "boss");
  assert.ok(Math.abs(boss.progress / g.arena.paths[0].total - 0.4) < 1e-10);
  assert.equal(boss.maxHp, oldBoss.maxHp * 0.3 * 1.2 * 3.4375);
  assert.equal(boss.hp, oldBoss.hp * 0.3 * 1.2 * 3.4375);
  assert.equal(boss.reward, oldBoss.reward * 1.5);
  assert.ok(g.enemies.every((e) => e.lane === 0));
  assert.ok(g.devices.every((e) => e.lane === 0));
  assert.ok(g.bearTraps.every((e) => e.lane === 0));
  const sites = new Set();
  for (let i = 0; i < g.towers.length; i++) {
    const t = g.towers[i],
      key = t.c + "," + t.r;
    assert.equal(t.level, before.towers[i].level);
    assert.equal(t.spent, before.towers[i].spent);
    assert.ok(!g.arena.roads.has(key) && !water(g.arena, t.c, t.r));
    assert.ok(!sites.has(key));
    sites.add(key);
  }
  const again = Game.restore(copy(g.serialize()));
  assert.equal(again.enemies[0].maxHp, boss.maxHp);
  for (let i = 0; i < 120; i++) again.step(DT);
  assert.ok(
    again.enemies.every(
      (e) =>
        Number.isFinite(e.hp) && Number.isFinite(e.x) && Number.isFinite(e.y),
    ),
  );
});
test("enemy speed is ten percent higher and only bosses receive the large health reduction", () => {
  for (const count of [1, 2])
    for (const mode of Object.keys(MODES).filter((k) => k !== "campaign"))
      for (const difficulty of ["relaxed", "standard", "veteran"]) {
        const g = new Game({ count, mode, difficulty });
        g.wave = 10;
        const boss = g.spawn("boss"),
          normal = g.spawn("crawler"),
          hpFactor =
            difficulty === "relaxed"
              ? 0.78
              : difficulty === "veteran"
                ? 1.28
                : 1;
        const oldBossHp =
          5700 * 0.88 * hpFactor * (count === 2 ? 1.3 : 1) * MODES[mode].hp;
        assert.ok(
          Math.abs(
            boss.maxHp -
              oldBossHp *
                0.3 *
                1.2 *
                3.4375 *
                endlessThreat(10, mode).hp *
                (mode === "siege" ? 0.9 : 1),
          ) < 1e-8,
        );
        const normalHp =
          (24 + 40) *
          Math.pow(1.16, 9) *
          ENEMIES.crawler.hp *
          hpFactor *
          (count === 2 ? 1.3 : 1) *
          MODES[mode].hp;
        assert.ok(
          Math.abs(
            normal.maxHp - normalHp * 1.2 * 1.375 * endlessThreat(10, mode).hp,
          ) < 1e-8,
        );
        const speed =
          46.5 *
          ENEMIES.crawler.speed *
          (difficulty === "veteran" ? 1.07 : 1) *
          MODES[mode].speed *
          1.1;
        assert.ok(
          Math.abs(normal.speed - speed * endlessThreat(10, mode).speed) < 1e-8,
        );
      }
});
test("income is boosted by fifty percent while selling still refunds only seventy percent", () => {
  const g = new Game({
    count: 1,
    loadouts: [["farm", "scout", "cannon", "freezer", "tesla"]],
  });
  g.cash = 1e6;
  g.setCursor(0, 4, 7);
  const farm = g.place(0).tower;
  assert.equal(g.income(farm), 82.5);
  const before = g.cash;
  g.wave = 1;
  g.finishWave();
  assert.equal(g.cash - before, (94 + 55) * 1.5);
  const beforeSell = g.cash,
    result = g.sell(0, farm);
  assert.ok(result.ok);
  assert.equal(result.amount, Math.floor(farm.spent * 0.7));
  assert.equal(g.cash - beforeSell, result.amount);
});
