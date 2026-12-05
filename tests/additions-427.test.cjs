const test = require("node:test"),
  assert = require("node:assert/strict");
const { Game, DT, CELL: C, DEF, position } = require("../public/core.js"),
  { TowerPreview } = require("../public/almanac.js"),
  Add = require("../public/additions.js");
function fixture(kind, level = 6) {
  const p = new TowerPreview(kind);
  p.setLevel(level);
  const g = p.game,
    t = p.tower;
  g.enemies = [];
  g.queue = ["crawler"];
  g.nextSpawn = 1e9;
  t.fireAt = 0;
  return { g, t };
}
function foe(g, kind = "armored", progress = 5 * C) {
  const e = g.spawn(kind, 0, progress, false);
  Object.assign(e, {
    hp: 1e7,
    maxHp: 1e7,
    armor: 0,
    shield: 0,
    speed: 0,
    reward: 0,
    attackAt: 1e9,
    jamAt: 1e9,
    skillAt: 1e9,
  });
  return e;
}
function tick(g, t, seconds) {
  for (let i = 0; i < seconds / DT; i++) {
    g.time += DT;
    g.updateAddition(t, DT);
  }
}
test("the three further towers have individual six-stage ladders and valid hidden and air detection", () => {
  assert.equal(Add.ids.length, 3);
  for (const id of Add.ids) {
    const d = DEF[id];
    assert.equal(d.upgrades.length, 6);
    assert.equal(new Set(d.upgrades.map((x) => x.name)).size, 6);
    assert.equal(d.hiddenLevel, 3);
    assert.equal(d.air, true);
  }
});
test("Harpoon Winch prioritizes aircraft, grounds them after flight and restores their flight after the recovery window", () => {
  const { g, t } = fixture("harpoon-winch"),
    air = foe(g, "air"),
    ground = foe(g);
  g.fire(t);
  assert.equal(t.harpoons[0].target, air.id);
  assert.equal(air.air, true);
  tick(g, t, 0.7);
  assert.equal(air.air, false);
  assert.equal(air.naturalAir, true);
  assert.ok(g.visibleTo(air, { air: false, hidden: true }));
  const until = air.groundedUntil;
  g.fire(t);
  tick(g, t, 0.7);
  assert.equal(air.groundedUntil, until);
  g.time = until + 0.01;
  g.updateEnemy(air, DT);
  assert.equal(air.air, true);
  assert.equal(g.visibleTo(air, { air: false, hidden: true }), false);
  assert.equal(ground.hp, ground.maxHp);
});
test("flying bosses resist the winch and grounded targets cannot be held down forever", () => {
  const { g, t } = fixture("harpoon-winch"),
    e = foe(g, "boss");
  e.air = true;
  g.fire(t);
  tick(g, t, 0.7);
  assert.ok(e.groundedUntil - g.time <= 1);
  const until = e.groundedUntil;
  g.time = until + 0.1;
  g.updateEnemy(e, DT);
  assert.equal(e.air, true);
  g.fire(t);
  tick(g, t, 0.7);
  assert.equal(e.groundedUntil, until);
});
test("Umbrella intercepts an actual projectile entering its canopy, prevents the impact and returns stored charge as a volley", () => {
  const { g, t } = fixture("storm-umbrella"),
    e = foe(g);
  g.bossShots = [
    {
      id: 99,
      boss: e.id,
      form: "frost",
      fromX: t.x - 100,
      fromY: t.y,
      toX: t.x,
      toY: t.y,
      born: 0,
      at: 1,
      r: 40,
      color: "#bce4e0",
    },
  ];
  g.time = 0.6;
  g.updateAddition(t, DT);
  assert.equal(t.caughtShots, 1);
  assert.equal(g.bossShots[0].done, true);
  g.time = 1;
  g.updateBossShots();
  assert.equal(g.bossShots.length, 0);
  assert.ok(!(t.chilledUntil > g.time));
  g.fire(t);
  assert.equal(t.caughtShots, 0);
  assert.ok(g.shots.length > 0);
  assert.ok(g.shots[0].damage > g.stats(t).damage);
});
test("Umbrella does not intercept outside its radius, exceed its reservoir or block shots while disrupted", () => {
  const { g, t } = fixture("storm-umbrella");
  const shot = {
    id: 2,
    fromX: t.x + 500,
    fromY: t.y + 400,
    toX: t.x + 400,
    toY: t.y + 400,
    born: 0,
    at: 1,
  };
  g.time = 0.5;
  g.bossShots = [shot];
  g.updateAddition(t, DT);
  assert.ok(!shot.done);
  Object.assign(shot, { fromX: t.x, fromY: t.y, toX: t.x, toY: t.y });
  t.disabledUntil = 2;
  g.updateAddition(t, DT);
  assert.ok(!shot.done);
  t.disabledUntil = 0;
  t.caughtShots = 6;
  g.updateAddition(t, DT);
  assert.ok(!shot.done);
});
test("Switchboard echoes bounded damage once without recursive circuits or infinite-range hits", () => {
  const { g, t } = fixture("switchboard"),
    a = foe(g),
    b = foe(g, "armored", 5.2 * C),
    c = foe(g, "boss", 5.3 * C),
    far = foe(g, "armored", 15 * C);
  g.updateAddition(t, DT);
  assert.ok(t.linkIds.includes(a.id) && t.linkIds.includes(b.id));
  assert.ok(!t.linkIds.includes(far.id));
  const duplicate = { ...t, id: "other" };
  g.towers.push(duplicate);
  const hp = [a.hp, b.hp, c.hp, far.hp];
  g.hit(a, 100, 0, true);
  assert.equal(hp[0] - a.hp, 100);
  assert.ok(Math.abs(hp[1] - b.hp - 30) < 1e-6);
  assert.ok(Math.abs(hp[2] - c.hp - 8) < 1e-6);
  assert.equal(far.hp, hp[3]);
  const next = b.hp;
  g.hit(a, 100, 0, true);
  assert.equal(b.hp, next);
});
test("Switchboard stops linking while disabled and caps extraordinary execution echoes", () => {
  const { g, t } = fixture("switchboard"),
    a = foe(g),
    b = foe(g, "armored", 5.2 * C);
  g.updateAddition(t, DT);
  const hp = b.hp;
  g.hit(a, 1e9, 0, true, null, true);
  assert.ok(hp - b.hp <= g.stats(t).damage * 6 * 0.3 + 1e-6);
  t.disabledUntil = 10;
  g.updateAddition(t, DT);
  assert.deepEqual(t.linkIds, []);
});
test("all three passive states resume exactly after a save and invalid fields are rejected", () => {
  for (const kind of Add.ids) {
    const g = new Game({
      count: 1,
      seed: 429,
      loadouts: [[kind, "scout", "cannon", "tesla", "farm"]],
    });
    g.cash = 1e9;
    g.setCursor(0, 4, 7);
    const t = g.place(0).tower;
    t.level = 6;
    g.phase = "playing";
    g.wave = 12;
    g.queue = ["crawler"];
    g.nextSpawn = 1e9;
    foe(g, "air", 4 * C);
    foe(g, "armored", 4.3 * C);
    g.updateAddition(t, DT);
    g.fire(t);
    const saved = JSON.parse(JSON.stringify(g.serialize())),
      r = Game.restore(saved);
    assert.ok(r, kind);
    g.events = [];
    for (let i = 0; i < 120; i++) {
      g.step();
      r.step();
    }
    assert.deepEqual(r.serialize(), g.serialize(), kind);
    const bad = JSON.parse(JSON.stringify(saved));
    bad.data.towers[0].caughtShots = 7;
    assert.equal(Game.restore(bad), null);
  }
});
test("Harpoon almanac includes durable aircraft so grounding can be demonstrated", () => {
  const p = new TowerPreview("harpoon-winch");
  assert.ok(p.game.enemies.some((e) => e.air && e.hp >= 2400));
});
