const test = require("node:test");
const assert = require("node:assert/strict");
const { Game, DEF, DT, CELL: C, position } = require("../public/core.js");
const { TowerPreview } = require("../public/almanac.js");
function setup(kind, level = 6) {
  const p = new TowerPreview(kind);
  p.setLevel(level);
  const g = p.game,
    t = p.tower;
  g.enemies = [];
  t.fireAt = 1e9;
  t.abilityReady = 0;
  return { g, t, p };
}
function foe(g, kind = "armored", progress = 5 * C) {
  const e = g.spawn(kind, 0, progress, false);
  Object.assign(e, {
    hp: 1e7,
    maxHp: 1e7,
    speed: 0,
    armor: 0,
    shield: 0,
    burrowUntil: 0,
    jamAt: 1e9,
    attackAt: 1e9,
    skillAt: 1e9,
  });
  return e;
}
function tick(g, t, seconds, method = "updateRelic") {
  const end = g.time + seconds;
  while (g.time < end - 1e-8) {
    const dt = Math.min(DT, end - g.time);
    g.time += dt;
    g[method](t, dt);
  }
}
test("Driller stays while threats are covered, samples a new 5–10 second interval, and burrows for an uncovered base threat", () => {
  const { g, t } = setup("driller", 3),
    e = foe(g);
  t.drillMoveAt = 0;
  g.updateDriller(t);
  assert.equal(t.drillJourney, undefined);
  const first = t.drillMoveAt;
  assert.ok(first >= 5 && first <= 10);
  g.time = first;
  t.drillMoveAt = 0;
  g.updateDriller(t);
  assert.equal(t.drillJourney, undefined);
  assert.ok(t.drillMoveAt - g.time >= 5 && t.drillMoveAt - g.time <= 10);
  e.progress = 14 * C;
  Object.assign(e, position(g.arena, 0, e.progress));
  g.time = t.drillMoveAt;
  g.updateDriller(t);
  assert.ok(t.drillJourney);
  assert.equal(g.arena.highGround.has(t.c + "," + t.r), false);
  const saved = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.ok(saved);
  assert.equal(saved.towers[0].drillMoveAt, t.drillMoveAt);
});
test("base Bubbleworks releases victims after 0.85 seconds while upgraded bubbles last longer", () => {
  for (const [level, duration] of [
    [1, 0.85],
    [2, 1.25],
    [6, 2],
  ]) {
    const { g, t } = setup("bubbleworks", level),
      e = foe(g, "crawler");
    assert.equal(g.makeBubble(t, e, false), true);
    assert.ok(Math.abs(e.bubbleUntil - g.time - duration) < 1e-8);
    tick(g, t, duration + 0.03, "updateCurio");
    assert.ok(e.bubbleUntil <= g.time);
    assert.equal(t.bubbles.length, 0);
  }
});
test("Bell has heavily reduced direct damage; max-level guards come from the base, block, and wear down rather than instantly dying", () => {
  assert.ok(DEF["cathedral-bell"].damage <= 1800 * 0.1);
  const { g, t } = setup("cathedral-bell", 5);
  assert.equal(g.abilityUnlocked(t), false);
  t.level = 6;
  assert.equal(g.abilityUnlocked(t), true);
  assert.equal(g.ability(0, t).ok, true);
  assert.equal(g.devices.length, 6);
  const guard = g.devices[0];
  assert.equal(guard.vehicle, "royal-guard");
  assert.equal(guard.progress, g.arena.paths[0].total);
  assert.ok(guard.speed < 0);
  assert.ok(guard.hp >= 50);
  const e = foe(g, "crawler", guard.progress - 10);
  e.speed = 45;
  const before = e.progress,
    hp = guard.hp;
  g.updateDevices(DT);
  assert.ok(guard.hp < hp && guard.hp > 0);
  assert.ok(e.royalBlockedUntil > g.time);
  g.time += DT;
  g.updateEnemy(e, DT);
  assert.equal(e.progress, before);
  assert.ok(guard.damage < g.stats(t).damage * 0.1);
  assert.equal(g.ability(0, t).ok, false);
});
test("Grandmaster pawns and knights deliver two separated hits, with knights only moderately stronger", () => {
  let pawn;
  for (const [level, index, piece] of [
    [1, 0, "pawn"],
    [2, 1, "knight"],
  ]) {
    const { g, t } = setup("grandmaster", level),
      e = foe(g);
    t.chessSerial = index;
    g.fireRelic(t);
    const cast = t.chessCasts[0];
    assert.equal(cast.piece, piece);
    tick(g, t, cast.activeAt - 0.001);
    assert.equal(e.hp, e.maxHp);
    tick(g, t, 0.02);
    assert.ok(Math.abs(e.maxHp - e.hp - cast.damage) < 1e-5);
    tick(g, t, 0.22);
    assert.ok(Math.abs(e.maxHp - e.hp - cast.damage * 2) < 1e-5);
    tick(g, t, 0.2);
    assert.ok(Math.abs(e.maxHp - e.hp - cast.damage * 2) < 1e-5);
    if (piece === "pawn") pawn = cast.damage / g.stats(t).damage;
    else
      assert.ok(
        cast.damage / g.stats(t).damage > pawn &&
          cast.damage / g.stats(t).damage < pawn * 2,
      );
  }
});
test("Rook sweeps weak enemies off path but deals bounded damage to bosses; Queen waits for its charge", () => {
  const { g, t } = setup("grandmaster"),
    weak = foe(g, "crawler");
  weak.hp = 100;
  weak.maxHp = 100;
  const boss = foe(g, "boss");
  boss.air = false;
  t.chessSerial = 3;
  g.fireRelic(t);
  assert.equal(t.chessCasts[0].piece, "rook");
  tick(g, t, 0.7);
  assert.equal(weak.dead, true);
  assert.ok(t.chessEjections.some((q) => q.kind === "crawler"));
  assert.ok(boss.hp < boss.maxHp && boss.hp > boss.maxHp * 0.9);
  t.chessSerial = 4;
  g.fireRelic(t);
  const queen = t.chessCasts.at(-1);
  assert.equal(queen.piece, "queen");
  const hp = boss.hp;
  tick(g, t, 1.6);
  assert.equal(boss.hp, hp);
  tick(g, t, 0.1);
  assert.ok(boss.hp < hp);
});
test("Paper Cut deals bleeding after a physical hit, expires, and can resume from a save", () => {
  const { g, t } = setup("paperwright"),
    e = foe(g);
  g.fireOddity(t);
  tick(g, t, 0.7, "updateOddity");
  assert.ok(t.paperCuts.length > 0);
  assert.ok(e.paperCutUntil > g.time);
  t.paperFlights = [];
  const hp = e.hp;
  tick(g, t, 0.5, "updateOddity");
  assert.ok(e.hp < hp);
  const r = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.ok(r);
  assert.deepEqual(r.towers[0].paperCuts, t.paperCuts);
  tick(g, t, 4, "updateOddity");
  const done = e.hp;
  tick(g, t, 1, "updateOddity");
  assert.equal(e.hp, done);
});
test("scrap orbits before launch and a high-speed plate pierces three collinear enemies without tunneling", () => {
  const { g, t } = setup("scrap-magnet"),
    e = foe(g);
  e.armor = 0.4;
  g.fireOddity(t);
  tick(g, t, 0.3, "updateOddity");
  g.fireOddity(t);
  tick(g, t, 0.3, "updateOddity");
  const f = t.metalFlights[0];
  assert.ok(f);
  t.metalFlights = [f];
  const hp = e.hp;
  tick(g, t, 0.5, "updateOddity");
  assert.equal(e.hp, hp);
  assert.ok(Math.hypot(f.x - t.x, f.y - t.y) > 10);
  assert.ok(!f.launched);
  // Arrange a straight firing corridor from the plate's final orbit position.
  g.time = f.born - 0.001;
  g.updateOddity(t, 0);
  const ox = f.x,
    oy = f.y;
  Object.assign(e, { x: ox + 50, y: oy });
  const second = foe(g),
    third = foe(g);
  Object.assign(second, { x: ox + 95, y: oy });
  Object.assign(third, { x: ox + 140, y: oy });
  const health = g.enemies.map((e) => e.hp);
  g.time += 0.002;
  for (let i = 0; i < 6; i++) {
    g.time += 0.05;
    g.updateOddity(t, 0.05);
  }
  assert.equal(f.hitIds.length, 3);
  assert.ok(g.enemies.every((e, i) => e.hp < health[i]));
  assert.ok(f.launched);
});
test("Beekeeper needs successful returning bees for nectar, then consumes nectar to send a stronger royal swarm", () => {
  const { g, t } = setup("beekeeper", 1),
    e = foe(g);
  g.fireOddity(t);
  assert.equal(t.bees.length, 1);
  const first = t.bees[0];
  assert.equal(t.nectar || 0, 0);
  tick(g, t, 0.35, "updateOddity");
  assert.equal(first.phase, "return");
  assert.ok(e.hp < e.maxHp);
  assert.equal(t.nectar || 0, 0);
  tick(g, t, 0.5, "updateOddity");
  assert.equal(t.nectar, 1);
  assert.equal(t.bees.length, 0);
  t.nectar = 5;
  g.fireOddity(t);
  assert.equal(t.nectar, 0);
  assert.equal(t.bees.length, 4);
  assert.ok(t.bees.every((b) => b.royal));
  const r = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.ok(r);
  assert.deepEqual(r.towers[0].bees, t.bees);
  g.enemies = [];
  tick(g, t, 1, "updateOddity");
  assert.equal(t.nectar, 0);
});
test("earlier saves migrate Driller timers and Bell waves once without repeating the nerf", () => {
  const { g, t } = setup("cathedral-bell");
  foe(g);
  g.fireRelic(t);
  const s = JSON.parse(JSON.stringify(g.serialize()));
  delete s.data.courtRevision;
  s.data.towers[0].bellWaves[0].damage = 1800;
  const r = Game.restore(s);
  assert.ok(r);
  assert.equal(r.towers[0].bellWaves[0].damage, 130);
  const r2 = Game.restore(JSON.parse(JSON.stringify(r.serialize())));
  assert.equal(r2.towers[0].bellWaves[0].damage, 130);
  const driller = setup("driller", 3);
  driller.t.drillMoveAt = driller.g.time + 16;
  const old = JSON.parse(JSON.stringify(driller.g.serialize()));
  delete old.data.courtRevision;
  const updated = Game.restore(old);
  assert.ok(updated);
  assert.equal(updated.towers[0].drillMoveAt - updated.time, 10);
  assert.equal(
    Game.restore(JSON.parse(JSON.stringify(updated.serialize()))).towers[0]
      .drillMoveAt,
    updated.towers[0].drillMoveAt,
  );
});
