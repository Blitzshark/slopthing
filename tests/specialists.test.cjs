const test = require("node:test"),
  assert = require("node:assert/strict");
const {
  Game,
  DEF,
  CELL: C,
  DT,
  position,
  STARTERS,
} = require("../public/core.js");
const { TowerPreview } = require("../public/almanac.js");
function fixture(kind, level = 6) {
  const p = new TowerPreview(kind);
  p.setLevel(level);
  const g = p.game,
    t = p.tower;
  g.enemies = [];
  g.shots = [];
  g.events = [];
  t.fireAt = 1e9;
  return { p, g, t };
}
function foe(g, progress = 5 * C, kind = "crawler") {
  const e = g.spawn(kind, 0, progress, false);
  e.hp = e.maxHp = 100000;
  e.speed = 0;
  e.armor = 0;
  e.shield = 0;
  e.burrowUntil = 0;
  return e;
}
function move(g, e, progress) {
  e.progress = progress;
  Object.assign(e, position(g.arena, 0, progress));
}
test("Drone deployment selects an independent grid, patrols away from home, fires from aircraft, returns and rearms", () => {
  const { g, t } = fixture("drone", 5),
    e = foe(g, 13 * C),
    builder = { ...g.players[0] },
    home = g.stats(t);
  assert.equal(g.ability(0, t).ok, true);
  const order = g.droneOrderFor(0);
  order.c = 12;
  order.r = 3;
  g.aimDrones(0, 1, 0);
  assert.equal(order.c, 13);
  assert.deepEqual(g.players[0], builder);
  assert.equal(g.deployDrones(0).ok, true);
  const m = { ...t.droneMission };
  assert.equal(g.droneOrderFor(0), undefined);
  assert.equal(g.ability(0, t).ok, false);
  assert.deepEqual(g.targets(t), [], "no firing while in transit");
  g.time = m.arriveAt + 0.2;
  assert.equal(g.dronePosition(t).phase, "patrol");
  assert.ok(
    Math.hypot(g.dronePosition(t).x - m.x, g.dronePosition(t).y - m.y) > 2 * C,
  );
  assert.ok(g.targets(t).includes(e));
  assert.equal(g.stats(t).damage, home.damage * 1.5);
  assert.ok(g.stats(t).range >= 3.6 * C);
  g.fire(t);
  const shot = g.shots[0];
  assert.ok(shot && Math.hypot(shot.fromX - t.x, shot.fromY - t.y) > 4 * C);
  assert.ok(
    shot.at - g.time < 0.4,
    "travel time uses the aircraft, not the distant bay",
  );
  g.time = m.returnAt + 0.1;
  assert.equal(g.dronePosition(t).phase, "return");
  assert.deepEqual(g.targets(t), []);
  g.time = m.homeAt + 0.01;
  g.updateDrone(t);
  assert.equal(t.droneMission, null);
  assert.equal(g.dronePosition(t).phase, "home");
  // Preview has no rearm delay; live combat does.
  g._previewUnlimitedAbilities = false;
  t.droneMission = { ...m };
  g.updateDrone(t);
  assert.equal(g.ability(0, t).ok, false);
  g.time += 3.01;
  assert.equal(g.ability(0, t).ok, true);
  g.cancelDroneOrder(0);
  assert.equal(g.droneOrderFor(0), undefined);
});
test("Drone Bay unlocks only at level five/wave eight and rejected/cancelled orders spend no cooldown", () => {
  const { g, t } = fixture("drone", 4);
  foe(g);
  assert.equal(g.ability(0, t).ok, false);
  t.level = 5;
  t.abilityReady = 0;
  g.wave = 7;
  assert.equal(g.ability(0, t).ok, false);
  g.wave = 8;
  const ready = t.abilityReady;
  assert.equal(g.ability(0, t).ok, true);
  g.cancelDroneOrder(0);
  assert.equal(t.abilityReady, ready);
  g.ability(0, t);
  t.stunUntil = g.time + 2;
  assert.equal(g.deployDrones(0).ok, false);
  assert.equal(t.droneMission, undefined);
});
test("Boxer damage varies, contacts after windup, misses out-of-range targets, and flurries every five seconds without an active", () => {
  const { p, g, t } = fixture("boxer", 1),
    e = foe(g),
    s = g.stats(t);
  assert.equal(DEF.boxer.rarity, "rare");
  assert.equal(p.useAbility().ok, false);
  assert.ok(s.minDamage >= 8 && s.maxDamage <= 24);
  g.towerRandom = () => 0;
  g.fire(t);
  assert.equal(e.hp, e.maxHp);
  g.time = 0.09;
  g.updateBoxer(t);
  assert.equal(e.maxHp - e.hp, s.minDamage);
  g.towerRandom = () => 1;
  g.fire(t);
  g.time += 0.09;
  g.updateBoxer(t);
  assert.equal(e.maxHp - e.hp, s.minDamage + s.maxDamage);
  g.fire(t);
  const hp = e.hp;
  move(g, e, 14 * C);
  g.time += 0.1;
  g.updateBoxer(t);
  assert.equal(e.hp, hp);
  move(g, e, 5 * C);
  g.time = t.flurryAt;
  g.updateBoxer(t);
  assert.equal(t.flurryLeft, 6);
  assert.equal(t.flurryAt, g.time + 5);
  g.fire(t);
  assert.equal(t.flurryLeft, 5);
  assert.ok(t.fireAt - g.time < 0.1);
  assert.equal(g.shots.length, 0);
  g.time += 0.05;
  g.updateBoxer(t);
  assert.ok(e.hp < hp);
});
test("Corsair alternates water and melee, gains a longer trident at level four, and melee does not hit aircraft", () => {
  const { g, t } = fixture("corsair", 1),
    e = foe(g),
    air = foe(g, 5 * C, "air");
  g.fire(t);
  assert.equal(t.waterWeapon, "water");
  assert.equal(g.shots[0].family, "water");
  g.fire(t);
  assert.equal(t.waterWeapon, "cutlass");
  assert.equal(e.hp, e.maxHp);
  g.time = 0.18;
  g.updateCorsair(t);
  assert.ok(e.hp < e.maxHp);
  assert.equal(air.hp, air.maxHp);
  t.level = 4;
  t.waterVolley = 1;
  g.fire(t);
  assert.equal(t.waterWeapon, "trident");
  assert.equal(t.waterStrike.range, 2.3 * C);
});
test("Kraken holds and shakes normal enemies until its squeeze, while elites survive with bounded health loss", () => {
  const { g, t } = fixture("corsair"),
    normal = foe(g),
    boss = foe(g, 5.2 * C, "boss"),
    mini = foe(g, 5.4 * C, "bulwark"),
    air = foe(g, 5 * C, "air");
  assert.equal(g.ability(0, t).ok, true);
  g.updateCorsair(t);
  assert.ok(normal.krakenGrabUntil > g.time);
  assert.equal(g.enemyVelocity(normal), 0);
  assert.ok(
    !g.targets(t).includes(normal),
    "gun does not interrupt its own squeeze",
  );
  g.time = 0.9;
  g.updateCorsair(t);
  assert.equal(normal.hp, normal.maxHp, "slam skips held enemies");
  g.time = 1.51;
  g.updateCorsair(t);
  assert.equal(boss.maxHp - boss.hp, boss.maxHp * 0.08);
  assert.equal(mini.maxHp - mini.hp, mini.maxHp * 0.25);
  assert.ok(!normal.dead);
  g.time = 2.31;
  g.updateCorsair(t);
  assert.equal(normal.dead, true);
  assert.equal(air.hp, air.maxHp);
  assert.ok(t.kraken.bursts.some((b) => !b.heavy));
  assert.ok(t.kraken.grabs.length <= 8);
  g.time = 9.01;
  g.updateCorsair(t);
  assert.equal(t.kraken, null);
});
test("Echo Forge records allied damage, replays it only at the exit, caps huge hits, and discards dead or rewound records", () => {
  const { g, t } = fixture("echo-forge", 1),
    gate = g.echoGate(t),
    e = foe(g, gate.start + 5);
  g.updateEcho(t);
  assert.equal(t.echoRecords[0].hp, e.hp);
  g.hit(e, 1000, 0, true);
  const hp = e.hp;
  g.updateEcho(t);
  assert.equal(e.hp, hp);
  move(g, e, gate.end + 1);
  g.updateEcho(t);
  assert.equal(
    hp - e.hp,
    g.stats(t).damage * 7,
    "six-times stored cap plus scan base",
  );
  const after = e.hp;
  g.updateEcho(t);
  assert.equal(e.hp, after, "no repeat echo outside gates");
  const dead = foe(g, gate.start + 5),
    back = foe(g, gate.start + 10);
  g.updateEcho(t);
  g.hit(dead, 1e9, 0, true);
  move(g, back, gate.start - 1);
  g.updateEcho(t);
  assert.equal(t.echoRecords.length, 0);
  assert.equal(g.abilities(0).length, 0);
});
test("new tower states survive a live save with exact subsequent simulation and older saves need no drone orders", () => {
  const g = new Game({
    count: 1,
    seed: 98,
    loadouts: [["drone", "corsair", "boxer", "echo-forge", "reaper"]],
  });
  g.cash = 1e8;
  for (let i = 0; i < 4; i++) {
    g.select(0, i);
    g.setCursor(0, 4 + (i % 2), 6 + Math.floor(i / 2));
    const t = g.place(0).tower;
    assert.ok(t);
    t.level = 6;
    t.abilityReady = 0;
  }
  g.phase = "playing";
  g.wave = 12;
  g.queue = ["crawler"];
  g.nextSpawn = 1e9;
  const e = foe(g, 5 * C);
  g.ability(0, g.towers[0]);
  g.deployDrones(0);
  g.ability(0, g.towers[1]);
  for (let i = 0; i < 20; i++) g.step();
  const data = JSON.parse(JSON.stringify(g.serialize())),
    r = Game.restore(data);
  assert.ok(r);
  g.events = [];
  r.events = [];
  for (let i = 0; i < 180; i++) {
    g.step();
    r.step();
  }
  assert.deepEqual(r.serialize(), g.serialize());
  delete data.data.droneOrders;
  assert.ok(Game.restore(data));
  data.data.towers[0].droneMission.homeAt = "bad";
  assert.equal(Game.restore(data), null);
});
test("Reaper ultimate has a visible charge before damage and the rift opens only after blade impact", () => {
  const { g, t } = fixture("reaper"),
    e = foe(g);
  assert.ok(g.ability(0, t).ok);
  assert.equal(t.reapCutAt - g.time, 1.15);
  g.time = 1;
  g.updateReaper(t);
  assert.equal(e.hp, e.maxHp);
  assert.equal(g.chasms.length, 0);
  g.time = 1.16;
  g.updateReaper(t);
  assert.ok(e.hp < e.maxHp);
  assert.equal(g.chasms.length, 1);
  assert.ok(g.chasms[0].openAt > g.time);
});

test("wave cleanup cancels queued contacts and lets remaining Kraken effects expire during preparation", () => {
  const { g, t } = fixture("corsair");
  foe(g);
  g.fire(t);
  g.fire(t);
  assert.ok(t.waterStrike);
  g.ability(0, t);
  g.updateCorsair(t);
  g.enemies = [];
  g.finishWave();
  assert.equal(t.waterStrike, null);
  assert.deepEqual(t.kraken.grabs, []);
  for (let i = 0; i < 60; i++) g.step();
  assert.equal(t.kraken, null);
});
