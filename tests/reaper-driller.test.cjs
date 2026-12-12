const test = require("node:test"),
  assert = require("node:assert/strict");
const { Game, DEF, CELL, DT, position, water } = require("../public/core.js");
const { TowerPreview } = require("../public/almanac.js");
function fixture(kind, level = 1) {
  const p = new TowerPreview(kind);
  p.setLevel(level);
  const g = p.game,
    t = p.tower;
  g.enemies = [];
  g.shots = [];
  g.devices = [];
  t.fireAt = 1e9;
  g.baseHp = 60;
  g.baseMax = 100;
  return { p, g, t };
}
function enemy(g, kind = "crawler", progress = 5 * CELL) {
  const e = g.spawn(kind, 0, progress, false);
  e.speed = 0;
  e.hp = e.maxHp = 10000;
  e.shield = 0;
  e.armor = 0;
  return e;
}
test("Reaper sweeps hit on the blade impact, have short ground-only range, and do not fire bullets", () => {
  const { g, t } = fixture("reaper");
  const a = enemy(g),
    b = enemy(g, "crawler", 5.4 * CELL),
    far = enemy(g, "crawler", 12 * CELL),
    air = enemy(g, "air");
  g.fire(t);
  assert.equal(a.hp, a.maxHp);
  assert.equal(g.shots.length, 0);
  g.time = 0.25;
  g.updateReaper(t);
  assert.ok(a.hp < a.maxHp && b.hp < b.maxHp);
  assert.equal(far.hp, far.maxHp);
  assert.equal(air.hp, air.maxHp);
  assert.equal(g.baseHp, 60);
  assert.ok(DEF.reaper.range < 2);
});
test("max Reaper heals exactly once for its own kills, never for allied kills, and caps healing at maximum base HP", () => {
  const { g, t } = fixture("reaper", 6);
  const e = enemy(g);
  e.hp = 1;
  g.fire(t);
  g.time = 0.25;
  g.updateReaper(t);
  assert.equal(e.dead, true);
  assert.equal(g.baseHp, 61);
  g.hit(e, 100, 0, true, t);
  assert.equal(g.baseHp, 61);
  const ally = enemy(g);
  g.hit(ally, 1e9, 0, true);
  assert.equal(g.baseHp, 61);
  g.baseHp = 100;
  g.hit(enemy(g), 1e9, 0, true, t);
  assert.equal(g.baseHp, 100);
  t.level = 5;
  g.baseHp = 50;
  g.hit(enemy(g), 1e9, 0, true, t);
  assert.equal(g.baseHp, 50);
});
test("Grave Rift deals a moderate initial reap, then undead hands drag normal ground enemies under while elites resist", () => {
  const { p, g, t } = fixture("reaper", 6),
    normal = enemy(g),
    hidden = enemy(g, "stalker"),
    air = enemy(g, "air"),
    boss = enemy(g, "boss"),
    mini = enemy(g, "bulwark"),
    outside = enemy(g, "crawler", 14 * CELL);
  boss.burrowUntil = 0;
  boss.air = false;
  assert.equal(p.useAbility().ok, true);
  assert.equal(normal.dead, false);
  g.time = 1.16;
  g.updateReaper(t);
  assert.equal(g.chasms.length, 1);
  assert.ok(normal.hp < normal.maxHp && !normal.dead);
  const c = g.chasms[0];
  g.time = c.openAt + 0.01;
  g.updateChasms(DT);
  assert.ok(c.grabs.length > 0);
  assert.ok(normal.chasmPullUntil > g.time);
  for (let i = 0; i < 200; i++) {
    g.time += DT;
    g.updateChasms(DT);
  }
  assert.ok(normal.dead && hidden.dead);
  assert.equal(air.hp, air.maxHp);
  assert.equal(outside.hp, outside.maxHp);
  assert.ok(!boss.dead && boss.hp < boss.maxHp);
  assert.ok(!mini.dead && mini.hp < mini.maxHp);
  assert.equal(g.baseHp, 62);
});
test("Reaper windup, rift site, remaining cooldown and terrain survive saves; old saves need no terrain field", () => {
  const { p, g, t } = fixture("reaper", 6);
  enemy(g);
  assert.equal(p.useAbility().ok, true);
  g.scarGround(1, 1);
  const data = JSON.parse(JSON.stringify(g.serialize()));
  const r = Game.restore(data);
  assert.ok(r);
  assert.deepEqual(r.towers[0].reapSite, t.reapSite);
  assert.equal(r.towers[0].reapCutAt, t.reapCutAt);
  assert.deepEqual(r.drilledGround, g.drilledGround);
  r.time = 2;
  r.updateReaper(r.towers[0]);
  assert.equal(r.chasms.length, 1);
  r.time = r.chasms[0].openAt + 0.01;
  r.updateChasms(DT);
  for (let i = 0; i < 150; i++) {
    r.time += DT;
    r.updateChasms(DT);
  }
  assert.equal(r.baseHp, 61);
  delete data.data.drilledGround;
  assert.deepEqual(Game.restore(data).drilledGround, []);
});
test("Driller damages rapidly in melee with no projectiles and cannot relocate below level 3", () => {
  const { g, t } = fixture("driller", 2),
    e = enemy(g);
  g.fire(t);
  assert.ok(e.hp < e.maxHp);
  assert.equal(g.shots.length, 0);
  assert.ok(t.fireAt - g.time < 0.25);
  t.drillMoveAt = 0;
  g.time = 20;
  g.updateDriller(t);
  assert.equal(t.drillJourney, undefined);
  assert.ok(t.drillingUntil > 0);
});
test("Driller prioritizes ground threats closest to the base, reserves its destination, burrows without firing and arrives before drilling", () => {
  const { g, t } = fixture("driller", 3);
  enemy(g, "crawler", CELL);
  const near = enemy(g, "crawler", 14 * CELL);
  enemy(g, "air", 15 * CELL);
  t.drillMoveAt = 0;
  g.updateDriller(t);
  assert.ok(t.drillJourney);
  assert.ok(
    Math.hypot(t.drillJourney.toX - near.x, t.drillJourney.toY - near.y) <
      g.stats(t).range,
  );
  const target = { c: t.c, r: t.r },
    old = { c: 5, r: 2 };
  assert.ok(g.drilledAt(old.c, old.r));
  assert.equal(g.towerAt(target.c, target.r), t);
  g.setCursor(0, target.c, target.r);
  assert.equal(g.place(0).ok, false);
  assert.ok(!g.arena.roads.has(target.c + "," + target.r));
  assert.equal(water(g.arena, target.c, target.r), false);
  const hp = near.hp;
  g.fire(t);
  assert.equal(near.hp, hp);
  g.time = 0.8;
  g.updateDriller(t);
  assert.notEqual(t.x, t.drillJourney.toX);
  g.time = t.drillJourney.arriveAt + 0.01;
  g.updateDriller(t);
  assert.equal(t.drillJourney, null);
  assert.equal(t.x, (target.c + 0.5) * CELL);
  assert.ok(g.drilledAt(target.c, target.r));
  assert.ok(t.drillMoveAt - g.time >= 5 && t.drillMoveAt - g.time <= 10);
  g.fire(t);
  assert.ok(near.hp < hp);
});
test("two Drillers cannot reserve the same tile and recovering craters block both players until their combat timer expires", () => {
  const { g, t } = fixture("driller", 3);
  enemy(g, "crawler", 14 * CELL);
  t.drillMoveAt = 0;
  g.updateDriller(t);
  g.setCursor(0, 6, 2);
  const second = g.place(0).tower;
  assert.ok(second);
  second.level = 3;
  second.drillMoveAt = 0;
  g.updateDriller(second);
  assert.ok(second.drillJourney);
  assert.notDeepEqual([t.c, t.r], [second.c, second.r]);
  g.setCursor(0, 5, 2);
  const result = g.placement(0);
  assert.equal(result.ok, false);
  assert.match(result.reason, /recovers in 18s/);
  const saved = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.ok(saved.towers[0].drillJourney);
  assert.deepEqual(saved.drilledGround, g.drilledGround);
  const oldTile = g.drilledGround.find((p) => p.c === 5 && p.r === 2);
  g.phase = "build";
  g.time = oldTile.until - 0.1;
  assert.equal(g.placement(0).ok, false);
  for (let i = 0; i < 12; i++) g.advance(DT);
  assert.equal(g.placement(0).ok, false);
  g.phase = "playing";
  for (let i = 0; i < 12; i++) g.advance(DT);
  assert.equal(g.placement(0).ok, true);
});
