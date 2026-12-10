const test = require("node:test"),
  assert = require("node:assert/strict");
const { Game, DEF, CELL, DT } = require("../public/core.js");
const { TowerPreview } = require("../public/almanac.js");
function fixture(stage = 1, count = 1) {
  const loadout = ["mirror", "scout", "cannon", "freezer", "tesla"],
    g = new Game({
      count,
      shared: count === 1,
      seed: 414,
      loadouts: [loadout, loadout],
    });
  g.arena.highGround = new Set();
  g.cash = 1e6;
  g.players.forEach((p) => (p.cash = 1e6));
  g.setCursor(0, 4, 7);
  const t = g.place(0).tower;
  while (t.level < stage) assert.ok(g.upgrade(0, t).ok);
  g.phase = "playing";
  g.wave = 12;
  g.queue = ["crawler"];
  g.nextSpawn = 1e9;
  t.fireAt = 0;
  const e = g.spawn("armored", 0, 4 * CELL);
  e.hp = e.maxHp = 1e6;
  e.armor = 0;
  e.shield = 0;
  e.speed = 0;
  return { g, t, e };
}
function panel(g, c, r, owner = 0) {
  g.setCursor(owner, c, r);
  const p = g.place(owner);
  assert.ok(p.ok, p.reason);
  return p.tower;
}
function tick(g, secs) {
  for (let i = 0; i < Math.ceil(secs / DT); i++) g.step(DT);
}
test("Mirror costs $40, has exactly three stages and Reflect is passive", () => {
  const { g, t } = fixture();
  assert.equal(t.spent, 40);
  assert.equal(g.maxLevel(t), 3);
  assert.equal(g.upgradeCost(t), 60);
  assert.ok(g.upgrade(0, t).ok);
  assert.equal(g.upgradeCost(t), 140);
  assert.ok(g.upgrade(0, t).ok);
  const cash = g.balance(0);
  assert.equal(g.upgrade(0, t).ok, false);
  assert.equal(g.balance(0), cash);
  assert.equal(t.level, 3);
  assert.equal(g.abilityUnlocked(t), false);
  assert.equal(g.ability(0, t).ok, false);
  assert.deepEqual(g.abilities(0), []);
});
test("base light pulses travel before causing small damage; stage two sustains a beam and slows without stun", () => {
  const { g, t, e } = fixture();
  g.fire(t);
  assert.equal(e.hp, e.maxHp);
  assert.equal(g.shots.length, 1);
  assert.equal(g.shots[0].family, "mirror");
  tick(g, 0.2);
  assert.equal(e.hp, e.maxHp - 16);
  g.shots = [];
  g.upgrade(0, t);
  t.fireAt = 0;
  g.fire(t);
  const beam = t.mirrorBeam,
    hp = e.hp;
  assert.ok(beam);
  assert.equal(g.shots.length, 0);
  tick(g, 1);
  assert.equal(t.mirrorBeam, beam);
  assert.ok(e.hp < hp - 4);
  assert.ok(e.slow < 1 && e.slow > 0);
  assert.equal(e.stunUntil, 0);
  assert.ok(e.mirrorSlowUntil > g.time);
});
test("every reflection adds actual damage and delays the first hit; no damage occurs during warmup", () => {
  for (const n of [0, 1, 3]) {
    const { g, t, e } = fixture(3);
    for (const c of [5, 6, 8].slice(0, n))
      assert.ok(panel(g, c, 7).mirrorPanel);
    g.fire(t);
    const b = t.mirrorBeam;
    assert.ok(b);
    assert.equal(b.nodes.length, n);
    assert.ok(b.hitAt - b.start >= 0.2 + n * 0.4);
    assert.equal(b.segmentAt.length, n + 1);
    assert.equal(b.damage, g.stats(t).damage * (1 + 0.6 * n));
    g.time = b.hitAt - 0.001;
    g.updateMirror(t);
    assert.equal(e.hp, e.maxHp);
    g.time = b.hitAt;
    g.updateMirror(t);
    assert.ok(Math.abs(e.hp - (e.maxHp - b.damage)) < 1e-8);
  }
});
test("relays and cannons share a separate five-Mirror cap for each player", () => {
  const { g, t } = fixture(3, 2);
  for (let r = 0; r < g.arena.rows; r++)
    for (let c = 0; c < g.arena.cols; c++) {
      g.setCursor(0, c, r);
      if (g.towers.filter((t) => t.owner === 0).length < 5 && g.placement(0).ok)
        g.place(0);
    }
  assert.equal(
    g.towers.filter((t) => t.owner === 0 && t.kind === "mirror").length,
    5,
  );
  g.setCursor(0, 24, 16);
  const denied = g.place(0);
  assert.equal(denied.ok, false);
  assert.match(denied.reason, /limit: 5/);
  const other = panel(g, 24, 16, 1);
  assert.equal(other.mirrorPanel, false);
  while (other.level < 3) g.upgrade(1, other);
  for (let r = 0; r < g.arena.rows; r++)
    for (let c = 0; c < g.arena.cols; c++) {
      g.setCursor(1, c, r);
      if (g.towers.filter((t) => t.owner === 1).length < 5 && g.placement(1).ok)
        g.place(1);
    }
  assert.equal(
    g.towers.filter((t) => t.owner === 1 && t.kind === "mirror").length,
    5,
  );
  assert.equal(g.towers.length, 10);
});
test("reflection networks include distant owned mirrors, ignore other players and respect network coverage", () => {
  const { g, t, e } = fixture(3, 2);
  const other = panel(g, 5, 7, 1);
  other.mirrorPanel = true;
  other.level = 3;
  const far = panel(g, 20, 10, 0);
  g.fire(t);
  assert.deepEqual(t.mirrorBeam.nodes, []);
  t.mirrorBeam = null;
  t.fireAt = 0;
  e.progress = g.arena.paths[0].total - 20;
  Object.assign(
    e,
    require("../public/core.js").position(g.arena, 0, e.progress),
  );
  g.fire(t);
  assert.equal(t.mirrorBeam, null);
});
test("selling or disabling a relay during warmup breaks the beam without free damage", () => {
  for (const action of ["sell", "stun"]) {
    const { g, t, e } = fixture(3),
      m = panel(g, 5, 7);
    g.fire(t);
    assert.equal(t.mirrorBeam.nodes.length, 1);
    if (action === "sell") g.sell(0, m);
    else m.stunUntil = 10;
    g.time = 0.1;
    g.updateMirror(t);
    assert.ok(
      !t.mirrorBeam ||
        (t.mirrorBeam.hitAt > g.time && !t.mirrorBeam.nodes.includes(m.id)),
    );
    assert.equal(e.hp, e.maxHp);
  }
});
test("orphan relays cannot fire or start a round; selling the last main cannon enables cannon placement again", () => {
  const { g, t, e } = fixture(3),
    m = panel(g, 5, 7);
  g.sell(0, t);
  g.phase = "build";
  assert.equal(g.canStart(), false);
  g.phase = "playing";
  g.fire(m);
  tick(g, 0.5);
  assert.equal(e.hp, e.maxHp);
  assert.equal(g.mirrorReflectUnlocked(0), false);
  const replacement = panel(g, 4, 7);
  assert.equal(replacement.mirrorPanel, false);
  assert.equal(replacement.level, 1);
});
test("hidden detection unlocks at stage two, and bosses are slowed without being fully stopped", () => {
  const { g, t, e } = fixture();
  e.hidden = true;
  g.fire(t);
  assert.equal(g.shots.length, 0);
  g.upgrade(0, t);
  t.fireAt = 0;
  g.fire(t);
  assert.ok(t.mirrorBeam);
  g.time = t.mirrorBeam.hitAt;
  g.updateMirror(t);
  assert.ok(e.hp < e.maxHp);
  g.enemies = [];
  t.mirrorBeam = null;
  t.fireAt = 0;
  const boss = g.spawn("boss", 0, 4 * CELL);
  boss.hp = boss.maxHp = 1e6;
  g.fire(t);
  g.time = t.mirrorBeam.hitAt;
  g.updateMirror(t);
  assert.ok(boss.slow >= 0.75 && boss.slow < 1);
  assert.equal(boss.stunUntil, 0);
});
test("an in-flight red reflection chain and its warmup survive save/reload exactly", () => {
  const { g, t } = fixture(3);
  panel(g, 5, 7);
  panel(g, 6, 7);
  g.fire(t);
  tick(g, 0.3);
  const restored = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.ok(restored);
  assert.deepEqual(restored.towers, g.towers);
  tick(g, 2);
  tick(restored, 2);
  assert.deepEqual(restored.serialize(), g.serialize());
});
test("almanac caps Mirror at stage three and demonstrates relays without restarting its running fight", () => {
  const p = new TowerPreview("mirror");
  p.advance(0.05);
  const enemy = p.game.enemies[0],
    time = p.game.time;
  assert.ok(p.setLevel(3));
  assert.equal(p.game.time, time);
  assert.equal(p.game.enemies[0], enemy);
  assert.equal(p.game.towers.filter((t) => t.mirrorPanel).length, 3);
  assert.equal(p.setLevel(4), false);
  assert.equal(p.level, 3);
  assert.ok(p.setLevel(2));
  assert.equal(p.game.towers.length, 1);
  assert.ok(p.setLevel(3));
  assert.equal(p.game.towers.length, 4);
});
