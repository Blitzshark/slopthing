const test = require("node:test"),
  assert = require("node:assert/strict");
const {
  Game,
  DT,
  CELL: C,
  position,
  CASH_MULTIPLIER,
} = require("../public/core.js");
const { TowerPreview } = require("../public/almanac.js");
function setup(kind = "mirror", level = 3) {
  const p = new TowerPreview(kind);
  p.setLevel(level);
  const g = p.game,
    t = p.tower;
  g.enemies = [];
  g.queue = ["crawler"];
  g.nextSpawn = 1e9;
  t.fireAt = 0;
  t.abilityReady = 0;
  return { g, t, p };
}
function foe(g, progress = 2 * C) {
  const e = g.spawn("armored", 0, progress, false);
  Object.assign(e, {
    hp: 1e8,
    maxHp: 1e8,
    speed: 0,
    armor: 0,
    shield: 0,
    reward: 0,
    jamAt: 1e9,
    attackAt: 1e9,
    skillAt: 1e9,
  });
  return e;
}
function tickCurio(g, t, seconds) {
  for (let i = 0; i < Math.ceil(seconds / DT); i++) {
    g.time += DT;
    g.updateCurio(t, DT);
  }
}
function validEndpoint(g, t, beam, e) {
  return [t, ...beam.nodes.map((id) => g.towers.find((q) => q.id === id))].some(
    (q) => Math.hypot(q.x - e.x, q.y - e.y) < g.stats(t).range,
  );
}

test("a Mirror network with a remote tail still visits every relay and damages enemies near its cannon", () => {
  const { g, t } = setup(),
    e = foe(g, 2 * C);
  g.fireMirror(t);
  const b = t.mirrorBeam;
  assert.ok(b);
  for (const relay of g.towers.filter((q) => q !== t))
    assert.ok(b.nodes.includes(relay.id));
  assert.ok(validEndpoint(g, t, b, e));
  assert.ok(b.nodes.length <= 18);
  const hp = e.hp;
  for (let i = 0; i < 240; i++) g.step();
  assert.ok(e.hp < hp);
  assert.equal(t.mirrorBeam, b);
  assert.equal(b.idle, false);
  assert.equal(b.damage, g.stats(t).damage * (1 + 0.35 * 3));
});
test("Mirror follows enemies from the tail back to the cannon without restarting all charged relays or losing heat", () => {
  const { g, t } = setup(),
    e = foe(g, 12 * C);
  g.fireMirror(t);
  const b = t.mirrorBeam;
  g.time = b.hitAt + 0.1;
  g.updateMirror(t);
  const heat = t.mirrorHeat,
    start = b.start;
  e.progress = 2 * C;
  Object.assign(e, position(g.arena, 0, e.progress));
  g.time += DT;
  g.updateMirror(t);
  assert.equal(t.mirrorBeam, b);
  assert.equal(b.target, e.id);
  assert.equal(b.idle, false);
  assert.ok(validEndpoint(g, t, b, e));
  assert.ok(b.hitAt <= g.time + 0.13);
  assert.ok(t.mirrorHeat >= heat);
  const hp = e.hp;
  for (let i = 0; i < 15; i++) {
    g.time += DT;
    g.updateMirror(t);
  }
  assert.ok(e.hp < hp);
  assert.equal(b.start, start);
  assert.equal(b.damage, g.stats(t).damage * (1 + 0.35 * 3));
  const r = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.ok(r);
  assert.deepEqual(r.towers[0].mirrorBeam, b);
});
test("Mirror immediately picks the next living target on a kill and remains dark when the last one dies", () => {
  const { g, t } = setup("mirror", 2),
    first = foe(g, 3 * C),
    second = foe(g, 3.1 * C);
  first.hp = 1;
  second.hp = 1;
  g.fireMirror(t);
  const b = t.mirrorBeam;
  const selected = b.target,
    one = selected === first.id ? first : second,
    two = one === first ? second : first;
  g.time = b.hitAt;
  g.updateMirror(t);
  assert.equal(one.dead, true);
  assert.equal(b.target, two.id);
  assert.equal(b.idle, false);
  g.time = b.pulseAt;
  g.updateMirror(t);
  assert.equal(two.dead, true);
  assert.equal(b.target, null);
  assert.equal(b.idle, true);
  const heat = t.mirrorHeat;
  g.time += DT;
  g.updateMirror(t);
  assert.ok(t.mirrorHeat < heat);
});
test("Mirror preview sustains valid targets over many kills and resumes after overheat", () => {
  const p = new TowerPreview("mirror");
  p.setLevel(3);
  let attacks = 0,
    cooling = false,
    resumed = false;
  for (let i = 0; i < 60 * 40; i++) {
    p.advance(DT);
    const g = p.game,
      t = p.tower,
      b = t.mirrorBeam;
    if (t.mirrorCoolUntil > g.time) cooling = true;
    if (b && !b.idle) {
      const e = g.enemies.find((e) => e.id === b.target && !e.dead);
      assert.ok(e);
      assert.ok(validEndpoint(g, t, b, e));
      attacks++;
      if (cooling) resumed = true;
    }
  }
  assert.ok(attacks > 300);
  assert.ok(cooling);
  assert.ok(resumed);
  assert.ok(p.game.players[0].damage > 3000);
});
test("Mirror branch walks stay bounded and do not count returning through a relay twice", () => {
  for (let seed = 0; seed < 40; seed++) {
    const { g, t } = setup();
    g.towers = [t];
    let random = seed + 1;
    const rng = () => {
      random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
      return random / 4294967296;
    };
    for (let i = 0; i < 4; i++)
      g.towers.push({
        ...t,
        id: "relay" + i,
        mirrorPanel: true,
        x: t.x + (rng() - 0.5) * C * 12,
        y: t.y + (rng() - 0.5) * C * 8,
        c: i,
        r: 2,
      });
    const e = foe(g);
    Object.assign(e, { x: t.x, y: t.y + 20 });
    g.fireMirror(t);
    const b = t.mirrorBeam;
    assert.ok(b);
    assert.ok(b.nodes.length <= 18);
    const connected = new Set(g.towers.map((q) => q.id));
    for (const id of connected)
      if (id !== t.id) assert.ok(b.nodes.includes(id));
    assert.equal(
      b.damage,
      g.stats(t).damage * (1 + 0.35 * (connected.size - 1)),
    );
  }
});
test("Jackpot is max-level only, replaces Multiball with one giant shot, and pays once on contact", () => {
  const { g, t } = setup("pinball", 5),
    e = foe(g, 5 * C);
  g.towerRandom = () => 0;
  g.fireCurio(t);
  for (const ball of t.balls || []) ball.fortuneAt = g.time;
  t.fortunes = [];
  assert.ok(t.balls.every((b) => !b.jackpot));
  t.balls = [];
  t.level = 6;
  t.launches = 2;
  const cash = g.balance(0);
  g.fireCurio(t);
  for (const ball of t.balls || []) ball.fortuneAt = g.time;
  t.fortunes = [];
  assert.equal(t.balls.length, 1);
  const b = t.balls[0];
  assert.equal(b.jackpot, true);
  assert.equal(b.damage, g.stats(t).damage * 40);
  assert.equal(g.balance(0), cash);
  const hp = e.hp;
  tickCurio(g, t, 1);
  assert.ok(Math.abs(hp - e.hp - g.stats(t).damage * 40) < 1e-5);
  const expected = (250 + g.wave * 15) * CASH_MULTIPLIER;
  assert.equal(g.balance(0), cash + expected);
  assert.equal(t.jackpotEffects.length, 1);
  assert.equal(t.balls.length, 0);
  tickCurio(g, t, 2);
  assert.equal(g.balance(0), cash + expected);
  assert.equal(t.jackpotEffects.length, 0);
});
test("Jackpot splash is local, uses detection, and cash is not granted when a launched ball never hits", () => {
  const { g, t } = setup("pinball", 6),
    e = foe(g, 5 * C),
    near = foe(g, 5.3 * C),
    far = foe(g, 15 * C),
    hidden = foe(g, 5.2 * C);
  hidden.hidden = true;
  hidden.revealedUntil = 0;
  // Hidden detection is present at max level, but underground enemies remain protected.
  hidden.burrowUntil = 10;
  g.towerRandom = () => 0;
  g.fireCurio(t);
  for (const ball of t.balls || []) ball.fortuneAt = g.time;
  t.fortunes = [];
  tickCurio(g, t, 1);
  assert.ok(near.hp < near.maxHp);
  assert.equal(far.hp, far.maxHp);
  assert.equal(hidden.hp, hidden.maxHp);
  const cash = g.balance(0);
  g.fireCurio(t);
  for (const ball of t.balls || []) ball.fortuneAt = g.time;
  t.fortunes = [];
  g.enemies = [];
  tickCurio(g, t, 2);
  assert.equal(g.balance(0), cash);
});
test("a giant 8-ball and its eventual payout resume exactly after saving mid-flight", () => {
  const { g, t } = setup("pinball", 6);
  foe(g, 5 * C);
  g.towerRandom = () => 0;
  g.fireCurio(t);
  for (const ball of t.balls || []) ball.fortuneAt = g.time;
  t.fortunes = [];
  delete g.towerRandom;
  tickCurio(g, t, 0.05);
  const restored = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.ok(restored);
  const copy = restored.towers[0];
  for (let i = 0; i < 120; i++) {
    g.time += DT;
    restored.time += DT;
    g.updateCurio(t, DT);
    restored.updateCurio(copy, DT);
  }
  assert.deepEqual(restored.serialize(), g.serialize());
  assert.equal(copy.jackpots, 1);
});
