const test = require("node:test"),
  assert = require("node:assert/strict");
const {
  Game,
  DEF,
  DT,
  CELL,
  routeMarkers,
  position,
  BOSSES,
} = require("../public/core.js");
function fixture() {
  const g = new Game({ seed: 37, count: 2 });
  g.cash = 1e7;
  g.setCursor(0, 4, 7);
  const t = g.place(0).tower;
  g.phase = "playing";
  g.wave = 10;
  g.queue = ["crawler"];
  g.nextSpawn = 1e8;
  const e = g.spawn("boss", 0, 4 * CELL);
  e.speed = 0;
  e.hp = e.maxHp = 1e6;
  e.skillAt = e.jamAt = 1e8;
  return [g, t, e];
}
test("Scout has a slightly cheaper $140 base deployment price", () => {
  assert.equal(DEF.scout.price, 140);
  const g = new Game({ count: 1 });
  assert.ok(g.place(0).ok);
  assert.equal(g.balance(0), 360);
});
test("moving route chevrons appear only in preparation, including between waves", () => {
  const g = new Game({ seed: 14, procedural: true, layoutId: 17 });
  const first = routeMarkers(g);
  assert.ok(first.length > 20);
  g.time += 0.1;
  const next = routeMarkers(g);
  assert.notEqual(first[0].x + first[0].y, next[0].x + next[0].y);
  for (const marker of next)
    assert.ok(
      g.arena.roads.has(
        Math.floor(marker.x / CELL) + "," + Math.floor(marker.y / CELL),
      ),
    );
  g.place(0);
  g.startWave();
  assert.deepEqual(routeMarkers(g), []);
  g.phase = "won";
  assert.deepEqual(routeMarkers(g), []);
  g.phase = "build";
  assert.ok(routeMarkers(g).length);
});
test("enemies face the actual path tangent in all four directions and preserve a prior render angle", () => {
  const g = new Game({ seed: 19, procedural: true, layoutId: 12 });
  g.wave = 2;
  const e = g.spawn("armored"),
    seen = new Set(),
    path = g.arena.paths[0];
  e.speed = 0;
  for (let i = 0; i < path.cells.length - 1; i++) {
    const a = path.cells[i],
      b = path.cells[i + 1],
      heading = Math.atan2(b.r - a.r, b.c - a.c);
    if (seen.has(heading)) continue;
    seen.add(heading);
    e.progress = (i + 0.1) * CELL;
    const before = e.angle;
    g.updateEnemy(e, DT);
    assert.equal(e.previousAngle, before);
    assert.equal(e.angle, heading);
    const p = position(g.arena, 0, e.progress);
    assert.equal(e.x, p.x);
    assert.equal(e.y, p.y);
  }
  assert.equal(seen.size, 4);
});
test("loadouts reject upgraded entries and every deployment starts at base level", () => {
  const g = new Game({
    loadouts: [
      [{ id: "scout", level: 2 }, "scout:2", "scout", "sniper"],
      ["scout"],
    ],
  });
  assert.ok(
    g.players[0].loadout.every(
      (k) => typeof k === "string" && Object.hasOwn(DEF, k),
    ),
  );
  assert.equal(g.place(0).tower.level, 1);
  g.players[0].loadout[0] = { id: "scout", level: 2 };
  g.setCursor(0, 2, 2);
  assert.equal(g.place(0).ok, false);
});
test("each boss aims before launching real projectiles and effects apply only after impact", () => {
  for (let type = 0; type < 8; type++) {
    const [g, t, e] = fixture();
    e.bossType = type;
    e.attackAt = 0;
    g.updateBoss(e);
    assert.ok(e.attackWarnUntil > g.time, BOSSES[type].name);
    assert.equal(g.bossShots.length, 0);
    g.time += 1.2;
    g.updateBoss(e);
    assert.ok(g.bossShots.length);
    assert.equal(t.stunUntil, 0);
    g.updateBossShots();
    assert.equal(t.stunUntil, 0);
    const at = Math.max(...g.bossShots.map((s) => s.at));
    g.time = at + 0.01;
    g.updateBossShots();
    assert.equal(g.bossShots.length, 0);
    if (type === 3 || type === 5) assert.ok(t.chilledUntil > g.time);
    else if (type === 7) assert.ok(t.scorchedUntil > g.time);
    else assert.ok(t.stunUntil > g.time);
    assert.ok(g.events.some((e) => e.type === "bossimpact"));
  }
});
test("cleansing support protects towers from boss targeting and projectile effects", () => {
  const [g, t, e] = fixture();
  g.players[0].loadout[0] = "field-medic";
  g.setCursor(0, 5, 7);
  g.place(0);
  assert.ok(g.protected(t));
  e.attackAt = 0;
  g.bossAttack(e);
  assert.ok(!e.attackTargets.includes(t.id));
  g.bossShots.push({ at: 0, toX: t.x, toY: t.y, r: CELL, form: "shell" });
  g.updateBossShots();
  assert.equal(t.stunUntil, 0);
});
test("boss projectile pools are bounded, survive reload and clear when a wave ends", () => {
  const [g, t, e] = fixture();
  g.time = 1;
  for (let i = 0; i < 75; i++) {
    e.attackWarnUntil = 0.5;
    e.attackTargets = [t.id];
    e.attackAt = 1e8;
    g.bossAttack(e);
  }
  assert.equal(g.bossShots.length, 64);
  const restored = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.ok(restored);
  assert.deepEqual(restored.bossShots, g.bossShots);
  g.finishWave();
  assert.equal(g.bossShots.length, 0);
});
