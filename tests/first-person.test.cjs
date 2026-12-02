const test = require("node:test"),
  assert = require("node:assert/strict");
const {
  Game,
  TOWERS,
  DEF,
  DT,
  CELL,
  position,
  VEHICLES,
} = require("../public/core.js");
const { TowerPreview } = require("../public/almanac.js");
function fixture(kind = "scout", level = 6) {
  const p = new TowerPreview(kind);
  p.setLevel(level);
  const g = p.game,
    t = p.tower;
  g.enemies = [];
  g.shots = [];
  g.devices = [];
  g.events = [];
  t.fireAt = 0;
  return { p, g, t };
}
function enemy(g, kind = "crawler") {
  const e = g.spawn(kind, 0, CELL * 7);
  e.hp = e.maxHp = 1e7;
  e.speed = 0;
  e.armor = 0;
  e.shield = 0;
  return e;
}
function tick(g, secs) {
  for (let i = 0; i < secs / DT; i++) g.advance(DT);
}
test("all combat towers gain hidden detection; every ranged tower has an explicit air progression", () => {
  for (const d of TOWERS.filter((d) => !d.passive)) {
    const { g, t } = fixture(d.id);
    assert.ok(g.stats(t).hidden, d.id);
    assert.ok(d.hiddenLevel >= 1, d.id);
    if (!["reaper", "driller"].includes(d.id))
      assert.equal(g.stats(t).air, true, d.id);
    else assert.equal(d.airLevel, null, d.id);
  }
  for (const [kind, level] of [
    ["cannon", 4],
    ["mortar", 5],
    ["flame", 5],
    ["freezer", 5],
  ]) {
    const { g, t } = fixture(kind, level - 1);
    assert.equal(g.stats(t).air, false);
    t.level = level;
    assert.equal(g.stats(t).air, true);
  }
});
test("Ranger animals have lower HP and its active is now a max-level bear trap volley", () => {
  assert.deepEqual(
    ["wolf", "boar", "bear", "stag", "fox"].map((k) => VEHICLES[k].hp),
    [2, 3, 5, 3, 2],
  );
  const { g, t } = fixture("ranger", 5);
  enemy(g);
  t.abilityReady = 0;
  assert.equal(g.ability(0, t).ok, false);
  t.level = 6;
  assert.equal(g.ability(0, t).ok, true);
  assert.equal(g.bearTraps.length, 5);
});
test("bear traps stun survivors, ignore aircraft and have a saved 50 percent follow-up throw after an instant kill", () => {
  for (const roll of [0.25, 0.75]) {
    const { g, t } = fixture("ranger");
    const e = enemy(g);
    e.hp = 1;
    g.towerRandom = () => roll;
    const trap = g.throwBearTrap(t, 0, e.progress);
    g.time = trap.landAt + 0.01;
    g.updateBearTraps();
    assert.equal(e.dead, true);
    assert.equal(g.bearTraps.length, roll < 0.5 ? 2 : 1);
  }
  const { g, t } = fixture("ranger"),
    e = enemy(g),
    air = enemy(g, "air");
  const trap = g.throwBearTrap(t, 0, e.progress);
  g.time = trap.landAt + 0.01;
  g.updateBearTraps();
  assert.ok(!e.dead && e.stunUntil > g.time);
  assert.equal(air.hp, air.maxHp);
  const r = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.deepEqual(r.bearTraps, g.bearTraps);
});
test("first-person movement is smooth, collision-aware, and cannot move a controlled tower", () => {
  const { g, t } = fixture();
  g.setFirstPerson(true);
  const p = g.players[0];
  const x = p.fpX,
    y = p.fpY;
  g.moveFirstPerson(0, 1, 0, DT);
  assert.ok(Math.hypot(p.fpX - x, p.fpY - y) > 0);
  assert.ok(Math.hypot(p.fpX - x, p.fpY - y) < CELL * 0.1);
  assert.equal(g.controlTower(0).ok, true);
  const pos = [p.fpX, p.fpY];
  g.moveFirstPerson(0, 1, 1, DT);
  assert.deepEqual([p.fpX, p.fpY], pos);
  assert.equal(g.controlledTower(0), t);
  g.controlTower(0);
  g.setFirstPerson(false);
  assert.equal(p.controlledTower, null);
});
test("manual firing uses real upgrade stats and range, suspends automatic fire and resumes when released", () => {
  const { g, t } = fixture(),
    e = enemy(g);
  g.setFirstPerson(true);
  assert.equal(g.controlTower(0).ok, true);
  const p = g.players[0];
  p.fpYaw = Math.atan2(e.y - t.y, e.x - t.x);
  p.fpPitch = Math.atan2(-0.8, Math.hypot(e.x - t.x, e.y - t.y) / CELL);
  const hp = e.hp;
  assert.equal(g.manualFire(0), true);
  assert.ok(g.shots.length > 0);
  tick(g, 0.4);
  assert.ok(e.hp < hp);
  const after = e.hp;
  tick(g, 1);
  assert.equal(e.hp, after);
  g.controlTower(0);
  tick(g, 1);
  assert.ok(e.hp < after);
});
test("manual fire cannot bypass hidden detection, and saved first-person control retains its coordinates and aim", () => {
  const { g, t } = fixture("scout", 1),
    e = enemy(g, "stalker");
  g.setFirstPerson(true);
  g.controlTower(0);
  const p = g.players[0];
  p.fpYaw = Math.atan2(e.y - t.y, e.x - t.x);
  p.fpPitch = Math.atan2(-0.8, Math.hypot(e.x - t.x, e.y - t.y) / CELL);
  g.manualFire(0);
  tick(g, 0.5);
  assert.equal(e.hp, e.maxHp);
  t.level = 3;
  t.fireAt = 0;
  g.manualFire(0);
  tick(g, 0.5);
  assert.ok(e.hp < e.maxHp);
  const r = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.equal(r.players[0].controlledTower, t.id);
  assert.equal(r.players[0].fpYaw, p.fpYaw);
  assert.equal(r.players[0].fpX, p.fpX);
});
test("legacy troop-swarm hat saves now produce only a rabbit", () => {
  const { g, t } = fixture("magician");
  enemy(g);
  t.abilityReady = 0;
  g.ability(0, t);
  t.magicHat.mode = "troops";
  g.time = t.magicHat.landAt + 0.01;
  g.updateMagician(t);
  assert.equal(g.devices.length, 1);
  assert.equal(g.devices[0].vehicle, "rabbit");
});

test("older saves adopt the faster card deck, discard magician troops and clamp animal health", () => {
  const { g, t } = fixture("magician");
  t.deckAt = g.time + 30;
  g.devices = [
    { id: 1001, sourceKind: "magician", vehicle: "trooper", hp: 4, maxHp: 4 },
    { id: 1002, sourceKind: "warden", vehicle: "trooper", hp: 4, maxHp: 4 },
    { id: 1003, sourceKind: "ranger", vehicle: "bear", hp: 9, maxHp: 9 },
  ];
  const r = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.ok(r);
  assert.equal(r.towers[0].deckAt, r.time + 15);
  assert.deepEqual(
    r.devices.map((d) => d.id),
    [1002, 1003],
  );
  assert.equal(r.devices[1].hp, 5);
  assert.equal(r.devices[1].maxHp, 5);
});
