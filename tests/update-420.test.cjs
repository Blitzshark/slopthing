const test = require("node:test"),
  assert = require("node:assert/strict");
const { Game, DEF, CELL: C, DT, position } = require("../public/core.js");
const { TowerPreview } = require("../public/almanac.js");
const Curios = require("../public/curios.js");
function fixture(kind, level = 6) {
  const p = new TowerPreview(kind);
  p.setLevel(level);
  const g = p.game,
    t = p.tower;
  g.enemies = [];
  t.fireAt = 1e9;
  t.abilityReady = 0;
  return { p, g, t };
}
function foe(g, progress = 5 * C, kind = "armored") {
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
function tick(g, t, seconds, enemies = false) {
  for (let i = 0; i < Math.ceil(seconds / DT); i++) {
    g.time += DT;
    if (enemies) for (const e of g.enemies) if (!e.dead) g.updateEnemy(e, DT);
    g.updateCurio(t, DT);
  }
}
test("Pinball contacts are physical, accelerate and grow damage, never hit the same enemy twice and expire", () => {
  const { g, t } = fixture("pinball", 1),
    es = [4.5, 5, 5.5].map((p) => foe(g, p * C));
  const far = foe(g, 15 * C);
  g.fireCurio(t);
  const b = t.balls[0];
  assert.ok(es.every((e) => e.hp === e.maxHp));
  tick(g, t, 2.5);
  const damages = es.map((e) => e.maxHp - e.hp).sort((a, b) => a - b);
  assert.ok(damages.every((n) => n > 0));
  assert.ok(Math.abs(damages[1] / damages[0] - 1.25) < 1e-5);
  assert.ok(Math.abs(damages[2] / damages[1] - 1.25) < 1e-5);
  assert.equal(new Set(b.hitIds).size, 3);
  assert.ok(b.speed > 280);
  assert.equal(far.hp, far.maxHp);
  assert.ok(b.trail.length <= 8);
  tick(g, t, 6);
  assert.equal(t.balls.length, 0);
  assert.equal(g.shots.length, 0);
});
test("Pinball Multiball is an automatic tier unlock and can be copied by Mimic", () => {
  const { g, t } = fixture("pinball", 3);
  foe(g);
  t.launches = 3;
  g.fireCurio(t);
  assert.equal(t.balls.length, 3);
  assert.equal(g.abilityUnlocked(t), false);
  t.level = 6;
  g.towerRandom = () => 0.9; // Exercise regular multiball separately from Jackpot.
  t.launches = 2;
  t.balls = [];
  g.fireCurio(t);
  assert.equal(t.balls.length, 3);
  assert.ok(t.balls.every((b) => b.maxHits === 7));
});
test("Stitchwitch threads arm after the needle arrives, hit each crossing only once, and expire", () => {
  const { g, t } = fixture("stitchwitch", 1),
    e = foe(g);
  g.fireCurio(t);
  const q = t.stitches[0];
  e.progress = q.progress;
  Object.assign(e, position(g.arena, 0, e.progress));
  g.updateCurio(t, DT);
  assert.equal(e.hp, e.maxHp);
  tick(g, t, 0.4);
  assert.ok(e.hp < e.maxHp);
  const hp = e.hp;
  tick(g, t, 1);
  assert.equal(e.hp, hp);
  assert.equal(q.hitIds.length, 1);
  assert.ok(e.slowUntil > 0);
  tick(g, t, 7);
  assert.equal(t.stitches.length, 0);
});
test("Seam Ripper needs laid threads and respects a two-hit cap across overlapping seams", () => {
  const { g, t } = fixture("stitchwitch", 5),
    e = foe(g);
  assert.equal(g.ability(0, t).ok, false);
  g.fireCurio(t);
  const q = t.stitches[0];
  g.time = q.ready + 0.01;
  t.stitches = Array.from({ length: 6 }, () => ({ ...q, hitIds: [] }));
  const before = e.hp;
  assert.ok(g.ability(0, t).ok);
  assert.ok(Math.abs(before - e.hp - g.stats(t).damage * 7) < 1e-6);
  assert.equal(t.stitches.length, 0);
  assert.equal(t.ripped.length, 6);
  assert.equal(g.ability(0, t).ok, false);
});
test("Bubbleworks lifts an enemy, drifts it backward, pops with splash and cannot chain-lift it forever", () => {
  const { g, t } = fixture("bubbleworks", 3),
    e = foe(g, 5 * C),
    neighbor = foe(g, 4 * C);
  g.makeBubble(t, e, false);
  const progress = e.progress;
  tick(g, t, 1, true);
  assert.ok(e.progress < progress);
  assert.ok(Curios.bubbleLift(e, g.time) > 25);
  assert.ok(e.bubbleUntil > g.time);
  assert.equal(e.hp, e.maxHp);
  tick(g, t, 1.1, true);
  assert.ok(e.bubbleUntil <= g.time);
  assert.ok(e.hp < e.maxHp);
  assert.ok(neighbor.hp < neighbor.maxHp);
  assert.ok(e.bubbleImmuneUntil > g.time);
  const count = t.bubbles.length;
  g.enemies = [e];
  g.fireCurio(t);
  assert.equal(t.bubbles.length, count);
  assert.ok(t.popEffects.length > 0);
});
test("Wrecking Ball hits on actual swept contact, only once per swing, and leaves distant targets untouched", () => {
  const { g, t } = fixture("wrecking-ball", 3),
    e = foe(g),
    far = foe(g, 15 * C);
  g.fireCurio(t);
  const damage = t.swing.damage;
  assert.equal(e.hp, e.maxHp);
  tick(g, t, 0.1);
  assert.equal(e.hp, e.maxHp);
  tick(g, t, 1.3);
  assert.ok(Math.abs(e.maxHp - e.hp - damage) < 1e-6);
  assert.equal(t.swing, null);
  assert.equal(far.hp, far.maxHp);
  assert.equal(g.shots.length, 0);
});
test("all retained curiosity towers and their Mimics preserve exact active combat across save/reload", () => {
  for (const kind of Curios.ids) {
    const g = new Game({
      count: 1,
      seed: 420,
      loadouts: [[kind, "mimic", "scout", "tesla", "warden"]],
    });
    g.cash = 1e7;
    g.setCursor(0, 4, 7);
    const t = g.place(0).tower;
    t.level = 6;
    t.abilityReady = 0;
    g.select(0, 1);
    g.setCursor(0, 5, 7);
    const m = g.place(0).tower;
    assert.ok(m.mimic && m.kind === kind);
    g.phase = "playing";
    g.wave = 12;
    g.queue = ["crawler"];
    g.nextSpawn = 1e9;
    for (let i = 0; i < 12; i++) foe(g, (3.5 + i * 0.15) * C);
    for (let i = 0; i < 60; i++) g.step();
    const save = JSON.parse(JSON.stringify(g.serialize())),
      r = Game.restore(save);
    assert.ok(r, kind);
    assert.equal(r.towers[0].kind, kind);
    g.events = [];
    for (let i = 0; i < 180; i++) {
      g.step();
      r.step();
    }
    assert.deepEqual(r.serialize(), g.serialize(), kind);
  }
});
test("corrupt saved effect arrays are rejected and live state is bounded in sustained combat", () => {
  for (const kind of Curios.ids) {
    const { p, t } = fixture(kind);
    for (let i = 0; i < 2400; i++) p.advance(DT);
    assert.ok(Curios.validState(t), kind);
  }
  const { g, t } = fixture("stitchwitch");
  foe(g);
  g.fireCurio(t);
  t.stitches[0].x = Infinity;
  assert.equal(Curios.validState(t), false);
  assert.equal(Game.restore(JSON.parse(JSON.stringify(g.serialize()))), null);
});
test("E boost immediately triples descent on real time without refuelling or disturbing steering", () => {
  for (const speed of [1, 2, 3]) {
    const { g, t } = fixture("warden");
    foe(g);
    g.speed = speed;
    g.ability(0, t);
    const a = g.airstrikeFor(0),
      left = a.flightLeft;
    g.boostAirstrike(0);
    assert.equal(a.flightLeft, left);
    assert.equal(a.boostFactor, 3);
    for (let i = 0; i < 60 * speed * 0.5; i++) {
      g.time += DT;
      g.updateAirstrikes(DT);
    }
    assert.ok(Math.abs(a.flightLeft - 7.5) < 1e-6);
    assert.ok(g.airstrikeFor(0));
    const remaining = a.flightLeft;
    g.boostAirstrike(0);
    assert.equal(a.flightLeft, remaining);
    g.guideAirstrike(0, 1, 0);
    const x = a.x;
    g.time += DT;
    g.updateAirstrikes(DT);
    assert.ok(a.x > x);
    g.diveAirstrike(0);
    g.time = Math.max(g.time, a.start + 0.5);
    g.updateAirstrikes(DT);
    assert.equal(g.airstrikeFor(0), undefined);
  }
});
