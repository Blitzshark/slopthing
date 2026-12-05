const test = require("node:test"),
  assert = require("node:assert/strict");
const { TowerPreview } = require("../public/almanac.js");
const { Game, DEF, ENEMIES, TOWERS, DT, LEVELS } = require("../public/core.js");
function tick(preview, seconds) {
  const events = [];
  for (let i = 0; i < Math.ceil(seconds / DT); i++)
    events.push(...preview.advance(DT));
  return events;
}
test("enemy rewards include the new 1.5x multiplier, split evenly and still exclude summoned enemies", () => {
  assert.equal(ENEMIES.crawler.reward, 20);
  assert.equal(ENEMIES.armored.reward, 40);
  assert.equal(ENEMIES.boss.reward, 360);
  const g = new Game({ count: 2, shared: false });
  g.wave = 5;
  const before = g.players.map((p) => p.cash);
  const e = g.spawn("crawler");
  g.hit(e, 1e6, 0);
  assert.deepEqual(
    g.players.map((p) => p.cash),
    before.map((v) => v + 15),
  );
  const summon = g.spawn("air", 0, 0, false);
  g.hit(summon, 1e6, 0);
  assert.deepEqual(
    g.players.map((p) => p.cash),
    before.map((v) => v + 15),
  );
  g.hit(e, 1e6, 0);
  assert.deepEqual(
    g.players.map((p) => p.cash),
    before.map((v) => v + 15),
  );
});
test("boss health follows the reinforced 4.25 milestones and Sniper fires slower at all tiers", () => {
  for (const [wave, oldHp] of [
    [5, 1150],
    [10, 5700],
    [15, 22000],
    [20, 80000],
  ]) {
    const g = new Game({ count: 1 });
    g.wave = wave;
    assert.ok(
      Math.abs(g.spawn("boss").maxHp - oldHp * 0.264 * 1.2 * 1.375 * 2.5) <
        1e-8,
    );
  }
  assert.equal(DEF.sniper.rate, 3.2);
  const p = new TowerPreview("sniper");
  for (let level = 1; level <= 6; level++) {
    p.setLevel(level);
    assert.equal(p.stats.rate, 3.2 * LEVELS[level].rate);
    assert.ok(p.stats.rate > 2.3 * LEVELS[level].rate);
  }
});
test("almanac uses actual tower stats, records shots and damage, and preserves the running fight across preview levels", () => {
  const p = new TowerPreview("scout"),
    before = p.stats;
  tick(p, 4);
  assert.ok(p.shotsFired > 3);
  assert.ok(p.game.players[0].damage > 0);
  const time = p.game.time,
    damage = p.game.players[0].damage,
    enemies = p.game.enemies.map((e) => ({ ...e })),
    shots = p.game.shots.map((s) => ({ ...s }));
  assert.ok(p.setLevel(6));
  assert.equal(p.game.players[0].damage, damage);
  assert.equal(p.game.time, time);
  assert.deepEqual(p.game.enemies, enemies);
  assert.deepEqual(p.game.shots, shots);
  assert.equal(p.tower.level, 6);
  assert.ok(p.stats.damage > before.damage);
  assert.ok(p.stats.rate < before.rate);
  assert.equal(p.setLevel(7), false);
  assert.equal(p.setLevel(0), false);
  assert.equal(p.select("not-a-tower"), false);
  assert.ok(p.select("mortar"));
  assert.equal(p.level, 1);
  assert.equal(p.kind, "mortar");
  assert.equal(p.game.towers.length, 1);
});
test("every attack tower fights in the range at base and mastery, and passive towers have accurate support or income demonstrations", () => {
  for (const d of TOWERS)
    for (const level of [1, d.maxLevel || 6]) {
      const p = new TowerPreview(d.id);
      p.setLevel(level);
      tick(p, 7);
      assert.equal(p.stats.damage, p.game.stats(p.tower).damage, d.id);
      assert.ok(p.game.enemies.length <= 10, d.id);
      assert.ok(p.game.shots.length <= 650, d.id);
      assert.ok(p.game.devices.length <= 32, d.id);
      if (!d.passive)
        assert.ok(p.game.players[0].damage > 0, d.id + " damage at " + level);
      else if (p.game.income(p.tower))
        assert.ok(p.payouts > 0, d.id + " income");
      else assert.equal(p.game.towers.length, 2, d.id + " support Scout");
    }
});
test("preview upgrades cannot alter real loadouts, money, tower levels or saved runs", () => {
  const live = new Game({ count: 2 });
  live.place(0);
  const saved = JSON.stringify(live.serialize());
  const p = new TowerPreview("warden");
  p.setLevel(6);
  tick(p, 15);
  p.select("mortar");
  p.setLevel(4);
  tick(p, 4);
  assert.equal(JSON.stringify(live.serialize()), saved);
  assert.equal(live.towers[0].level, 1);
});
test("mortar preview shells arc, land for splash damage and have a visible recoil interval", () => {
  const p = new TowerPreview("mortar");
  let shell;
  for (let i = 0; i < 120; i++) {
    p.advance(DT);
    shell = p.game.shots.find((s) => s.kind === "mortar");
    if (shell) break;
  }
  assert.ok(shell);
  assert.ok(shell.at > shell.born);
  assert.ok(shell.splash > 0);
  assert.ok(p.tower.recoilUntil > p.game.time);
  tick(p, 2);
  assert.ok(p.game.players[0].damage > 0);
  assert.ok(p.game.towers[0].level === 1);
});
