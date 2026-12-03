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
test("Puppeteer changes an enemy's allegiance, pauses its advance and makes it damage its wave", () => {
  const { g, t } = fixture("puppeteer", 1),
    e = foe(g, 5 * C),
    other = foe(g, 5.5 * C);
  g.fireCurio(t);
  const puppet = g.enemies.find((e) => e.puppetUntil > g.time),
    victim = puppet === e ? other : e;
  assert.ok(puppet);
  assert.equal(g.visibleTo(puppet, g.stats(t)), false);
  assert.equal(g.enemyVelocity(puppet), 0);
  const progress = puppet.progress;
  puppet.speed = 70;
  tick(g, t, 1.5, true);
  assert.equal(puppet.progress, progress);
  assert.ok(victim.hp < victim.maxHp);
  assert.ok(g.players[0].damage > 0);
  tick(g, t, 2.2, true);
  assert.ok(puppet.progress > progress);
  assert.ok(puppet.controlImmuneUntil > g.time);
  assert.ok((t.curioTraces || []).length <= 12);
});
test("Puppeteer cannot control elites and selling its stage releases controlled enemies", () => {
  const a = fixture("puppeteer"),
    boss = foe(a.g, 5 * C, "boss");
  a.g.fireCurio(a.t);
  assert.ok(!(boss.puppetUntil > a.g.time));
  assert.ok(boss.hp < boss.maxHp);
  const { g, t } = fixture("puppeteer"),
    e = foe(g);
  g.fireCurio(t);
  assert.ok(e.puppetUntil > g.time);
  g.towers = [];
  g.time += DT;
  g.updateEnemy(e, DT);
  assert.equal(e.puppetUntil, g.time);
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
test("Foam Party has bounded capacity, staggered bursts and no lifting of bosses", () => {
  const { g, t } = fixture("bubbleworks", 5);
  const es = Array.from({ length: 8 }, (_, i) => foe(g, (4 + i * 0.1) * C));
  assert.ok(g.ability(0, t).ok);
  assert.equal(t.bubbles.length, 6);
  assert.equal(new Set(t.bubbles.map((q) => q.until)).size, 6);
  assert.equal(es.filter((e) => e.bubbleUntil > g.time).length, 6);
  const boss = foe(g, 5 * C, "boss");
  const progress = boss.progress;
  g.makeBubble(t, boss, true);
  assert.ok(!(boss.bubbleUntil > g.time));
  assert.equal(boss.progress, progress);
  assert.ok(boss.hp < boss.maxHp);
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
  tick(g, t, 1.2);
  assert.ok(Math.abs(e.maxHp - e.hp - damage) < 1e-6);
  assert.equal(t.swing, null);
  assert.equal(far.hp, far.maxHp);
  assert.equal(g.shots.length, 0);
});
test("Demolition Sweep is a full physical circle; only ordinary enemies can be knocked backward", () => {
  const { g, t } = fixture("wrecking-ball"),
    e = foe(g),
    boss = foe(g, 5.3 * C, "boss");
  const p = e.progress,
    bp = boss.progress;
  assert.ok(g.ability(0, t).ok);
  assert.equal(t.swing.arc, Math.PI * 2);
  tick(g, t, 2.2);
  assert.ok(e.progress < p);
  assert.equal(boss.progress, bp);
  assert.ok(e.hp < e.maxHp);
  assert.ok(boss.hp < boss.maxHp);
});
test("all five new towers and their Mimics preserve exact active combat across save/reload", () => {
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
test("E boost never detonates a missile, ramps on real time and preserves late steering even across speed changes", () => {
  for (const speed of [1, 2, 3]) {
    const { g, t } = fixture("warden");
    foe(g);
    g.speed = speed;
    g.ability(0, t);
    const a = g.airstrikeFor(0);
    a.flightLeft = 0.25;
    a.altitude = (a.launchAltitude * 0.25) / 9;
    a.dive = true;
    const height = a.altitude;
    g.boostAirstrike(0);
    assert.equal(a.dive, false);
    assert.equal(a.altitude, height);
    for (let i = 0; i < 60 * speed * 4; i++) {
      g.time += DT;
      g.updateAirstrikes(DT);
    }
    assert.ok(g.airstrikeFor(0));
    assert.ok(a.flightLeft > 0);
    assert.ok(a.boostFactor <= 1.35);
    const remaining = a.flightLeft;
    g.boostAirstrike(0);
    assert.equal(a.flightLeft, remaining);
    g.setSpeed(speed === 1 ? 3 : 1);
    const factor = a.boostFactor;
    g.time += DT;
    g.updateAirstrikes(DT);
    assert.equal(a.boostFactor, factor);
    g.diveAirstrike(0);
    g.time += DT;
    g.updateAirstrikes(DT);
    assert.equal(g.airstrikeFor(0), undefined);
  }
});
