const test = require("node:test"),
  assert = require("node:assert/strict");
const { Game, DEF, TOWERS, DT, CELL, position } = require("../public/core.js");
const { TowerPreview } = require("../public/almanac.js");
const REMOVED = [
  "ballista",
  "fortress",
  "titan-forge",
  "plasma-howitzer",
  "tremor-mortar",
  "rocket-rack",
  "catapult",
  "meteor-ring",
  "astrolabe",
  "moonwell",
  "satellite",
  "deathwatch",
  "oathkeeper",
  "duelist",
  "bounty-hunter",
  "silencer",
  "leech",
  "hex-doll",
  "mint",
  "oil-derrick",
  "salvager",
  "orchard",
  "seraph",
];
function tick(p, s) {
  for (let i = 0; i < s / DT; i++) p.advance(DT);
}
test("requested roster removals leave the original roster plus the retained reworks and Magician", () => {
  for (const k of REMOVED) assert.equal(DEF[k], undefined, k);
  assert.equal(TOWERS.length, 32);
  assert.ok(DEF.ranger && DEF.farm && DEF.warden && DEF.chronologist);
});
test("every retired tower can migrate in an existing defense with its level and spend preserved", () => {
  for (const k of REMOVED) {
    const g = new Game();
    g.place(0);
    const s = g.serialize();
    s.data.towers[0].kind = k;
    s.data.towers[0].level = 4;
    s.data.towers[0].spent = 1700;
    s.data.players[0].loadout[0] = k;
    const restored = Game.restore(s);
    assert.ok(restored, k);
    assert.ok(DEF[restored.towers[0].kind], k);
    assert.equal(restored.towers[0].level, 4);
    assert.equal(restored.towers[0].spent, 1700);
    assert.equal(new Set(restored.players[0].loadout).size, 5);
  }
});
test("Chrono attacks with clock bolts and its passive stops enemies on five-second intervals", () => {
  const p = new TowerPreview("chronologist"),
    g = p.game,
    t = p.tower;
  t.fireAt = 1e8;
  tick(p, 4.9);
  assert.ok(g.enemies.every((e) => e.stunUntil <= g.time));
  tick(p, 0.2);
  assert.ok(g.enemies.some((e) => e.stunUntil > g.time));
  const first = t.clockPulseAt;
  tick(p, 5);
  assert.ok(t.clockPulseAt > first);
  assert.equal(DEF.chronologist.passive, false);
});
test("the ten-second clock revolution arms the next bolt, which rewinds a surviving enemy on impact", () => {
  const p = new TowerPreview("chronologist"),
    g = p.game,
    t = p.tower;
  t.fireAt = 1e8;
  tick(p, 10.1);
  assert.equal(t.clockArmed, true);
  const e = g.enemies.find(
    (e) =>
      e.kind !== "boss" && Math.hypot(e.x - t.x, e.y - t.y) < p.stats.range,
  );
  assert.ok(e);
  e.hp = e.maxHp = 1e6;
  e.speed = 0;
  const progress = e.progress;
  g.fireSpecial(t, p.stats, [e]);
  assert.equal(t.clockArmed, false);
  const shot = g.shots.at(-1);
  assert.equal(shot.clockRewind, 5 * CELL);
  assert.equal(shot.family, "clock");
  tick(p, 0.4);
  assert.ok(e.progress <= Math.max(0, progress - 5 * CELL) + 0.01);
  assert.ok(e.hp < e.maxHp);
});
test("bosses resist Chrono stopping and path rewind, and cooldown/cycle state survives a save", () => {
  const p = new TowerPreview("chronologist"),
    g = p.game,
    t = p.tower;
  const boss = g.spawn("boss", 0, 5 * CELL);
  boss.speed = 0;
  boss.hp = boss.maxHp = 1e6;
  g.updateClock(t);
  g.time = t.clockPulseAt;
  g.updateClock(t);
  assert.ok(boss.stunUntil - g.time <= 0.151);
  const before = boss.progress;
  t.clockArmed = true;
  g.fireSpecial(t, p.stats, [boss]);
  tick(p, 0.4);
  assert.ok(Math.abs(before - boss.progress - CELL * 5 * 0.12) < 0.01);
  const restored = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.ok(restored);
  assert.equal(restored.towers[0].clockCycleAt, t.clockCycleAt);
  assert.equal(restored.towers[0].clockPulseAt, t.clockPulseAt);
});
