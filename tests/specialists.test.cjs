const test = require("node:test"),
  assert = require("node:assert/strict");
const { Game, DEF, CELL: C, DT, position } = require("../public/core.js");
const { TowerPreview } = require("../public/almanac.js");
function fixture(kind, level = 6) {
  const p = new TowerPreview(kind);
  p.setLevel(level);
  const g = p.game,
    t = p.tower;
  g.enemies = [];
  g.shots = [];
  g.events = [];
  t.fireAt = 0;
  t.abilityReady = 0;
  return { p, g, t };
}
function foe(g, progress = 5 * C, kind = "crawler") {
  const e = g.spawn(kind, 0, progress, false);
  e.hp = e.maxHp = 1e6;
  e.speed = 0;
  e.armor = 0;
  e.shield = 0;
  e.burrowUntil = 0;
  return e;
}
function tick(g, s) {
  for (let i = 0; i < Math.ceil(s / DT); i++) g.step();
}
function move(g, e, progress) {
  e.progress = progress;
  Object.assign(e, position(g.arena, 0, progress));
}
test("Drone Bay sends a chosen aircraft alone and the other two remain available for a different group destination", () => {
  const { g, t } = fixture("drone");
  const builder = { ...g.players[0] };
  foe(g, 13 * C);
  assert.ok(g.ability(0, t).ok);
  assert.deepEqual(g.droneOrderFor(0).indices, [0]);
  g.selectDrones(0, 1, true);
  assert.deepEqual(g.droneOrderFor(0).indices, [1]);
  g.droneOrderFor(0).c = 12;
  g.droneOrderFor(0).r = 3;
  g.deployDrones(0);
  assert.ok(g.droneMissions === undefined);
  assert.ok(t.droneMissions[1]);
  assert.deepEqual(g.droneAvailable(t), [0, 2]);
  assert.ok(g.ability(0, t).ok);
  g.selectDrones(0, 2);
  const order = g.droneOrderFor(0);
  assert.deepEqual(order.indices, [0, 2]);
  order.c = 4;
  order.r = 3;
  g.deployDrones(0);
  assert.deepEqual(g.droneAvailable(t), []);
  assert.notEqual(t.droneMissions[0].x, t.droneMissions[1].x);
  assert.equal(t.droneMissions[2].x, t.droneMissions[0].x);
  assert.deepEqual(g.players[0], builder);
  assert.equal(g.ability(0, t).ok, false);
  g.time = Math.max(...t.droneMissions.map((m) => m.arriveAt)) + 0.1;
  assert.equal(g.dronePosition(t, 1).phase, "patrol");
  assert.ok(g.droneTargets(t, g.stats(t), 1).length);
  const e = foe(g, 4 * C);
  g.fire(t);
  assert.equal(g.shots.length, 3);
  const m = { ...t.droneMissions[1] };
  g.time = m.returnAt + 0.1;
  assert.equal(g.dronePosition(t, 1).phase, "return");
  g.time = Math.max(...t.droneMissions.map((m) => m.homeAt)) + 0.01;
  g.updateDrone(t);
  assert.deepEqual(g.droneAvailable(t), [0, 1, 2]);
  assert.ok(g.ability(0, t).ok);
  g.cancelDroneOrder(0);
});
test("Drone groups are limited to ready aircraft, obey level/wave gates, and rearm individually in live combat", () => {
  const { g, t } = fixture("drone", 4);
  assert.equal(g.ability(0, t).ok, false);
  t.level = 5;
  g.wave = 7;
  assert.equal(g.ability(0, t).ok, false);
  g.wave = 8;
  g._previewUnlimitedAbilities = false;
  assert.ok(g.ability(0, t).ok);
  g.selectDrones(0, 3);
  assert.equal(g.droneOrderFor(0).indices.length, 2);
  g.deployDrones(0);
  const home = Math.max(...t.droneMissions.map((m) => m.homeAt));
  g.time = home + 0.1;
  g.updateDrone(t);
  assert.equal(g.droneAvailable(t).length, 0);
  g.time = home + 3.01;
  g.updateDrone(t);
  assert.equal(g.droneAvailable(t).length, 2);
});
test("Boxer varies contact damage and misses out-of-range enemies; five-second flurries have no active ability", () => {
  const { p, g, t } = fixture("boxer", 1),
    e = foe(g),
    s = g.stats(t);
  assert.equal(DEF.boxer.rarity, "rare");
  assert.equal(p.useAbility().ok, false);
  g.towerRandom = () => 0;
  g.fire(t);
  assert.equal(e.hp, e.maxHp);
  g.time = 0.09;
  g.updateBoxer(t);
  assert.equal(e.maxHp - e.hp, s.minDamage);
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
  g.fire(t);
  assert.ok(t.punchFlurry);
  assert.equal(t.flurryLeft, 5);
  assert.equal(g.shots.length, 0);
});
test("Corsair sprays continuous water without bullets and alternates clean melee contacts", () => {
  const { g, t } = fixture("corsair", 1),
    e = foe(g),
    air = foe(g, 5 * C, "air");
  g.towerRandom = () => 1;
  g.fire(t);
  assert.equal(t.waterWeapon, "water");
  assert.equal(t.waterSpraying, true);
  assert.equal(g.shots.length, 0);
  const dps = (g.stats(t).damage / g.stats(t).rate) * 1.3;
  for (let i = 0; i < 10; i++) {
    g.time += DT;
    g.updateCorsair(t, DT);
  }
  assert.ok(Math.abs(e.maxHp - e.hp - dps * 10 * DT) < 1e-6);
  g.fire(t);
  assert.equal(t.waterWeapon, "cutlass");
  assert.equal(t.waterSpraying, false);
  g.time += 0.18;
  g.updateCorsair(t);
  assert.ok(e.hp < e.maxHp);
  assert.equal(air.hp, air.maxHp);
  t.level = 4;
  t.waterVolley = 1;
  g.fire(t);
  assert.equal(t.waterWeapon, "trident");
  assert.equal(t.waterStrike.range, 2.3 * C);
});
test("trident throws are random, hit after flight, and take five to ten seconds to return", () => {
  const { g, t } = fixture("corsair", 4),
    e = foe(g);
  g.towerRandom = () => 0.2;
  g.fire(t);
  assert.equal(t.waterWeapon, "throw");
  const f = t.tridentFlight;
  assert.ok(t.tridentRecoverAt >= 5 && t.tridentRecoverAt <= 10);
  assert.equal(e.hp, e.maxHp);
  g.time = f.hitAt + 0.01;
  g.updateCorsair(t);
  assert.ok(Math.abs(e.maxHp - e.hp - g.stats(t).damage * 3) < 1e-6);
  g.towerRandom = () => 0;
  t.waterVolley = 1;
  g.fire(t);
  assert.equal(t.waterWeapon, "cutlass", "uses cutlass while trident is out");
  g.time = f.until + 0.01;
  g.updateCorsair(t);
  assert.equal(t.tridentFlight, null);
  assert.equal(t.tridentRecoverAt, 0);
});
test("Kraken lifts and squeezes, while bosses and minibosses resist; slammed targets are flattened", () => {
  const { g, t } = fixture("corsair"),
    e = foe(g),
    boss = foe(g, 5.2 * C, "boss"),
    mini = foe(g, 5.4 * C, "bulwark"),
    air = foe(g, 5 * C, "air");
  assert.ok(g.ability(0, t).ok);
  g.updateCorsair(t);
  assert.ok(e.krakenGrabUntil > 0);
  assert.equal(g.enemyVelocity(e), 0);
  assert.ok(!g.targets(t).includes(e));
  g.time = 1.51;
  g.updateCorsair(t);
  assert.equal(boss.maxHp - boss.hp, boss.maxHp * 0.08);
  assert.equal(mini.maxHp - mini.hp, mini.maxHp * 0.25);
  const other = foe(g, t.kraken.progress - C * 1.35);
  other.krakenImmuneUntil = 20;
  g.time = 1.61;
  g.updateCorsair(t);
  assert.ok(other.flattenUntil > g.time);
  g.time = 2.31;
  g.updateCorsair(t);
  assert.equal(e.dead, true);
  assert.equal(air.hp, air.maxHp);
  g.enemies = [];
  g.finishWave();
  tick(g, 1);
  assert.equal(t.kraken, null);
  assert.equal(t.waterSpraying, false);
});
test("Tesla Discharge causes massive radial damage but is completely disabled for ten seconds, including preview", () => {
  const { p, g, t } = fixture("tesla"),
    e = foe(g),
    far = foe(g, 15 * C);
  const hp = e.hp;
  assert.ok(p.useAbility().ok);
  assert.ok(hp - e.hp >= g.stats(t).damage * 20);
  assert.equal(far.hp, far.maxHp);
  assert.equal(t.disabledUntil, 10);
  const after = e.hp;
  g.time = 1;
  g.fire(t);
  assert.equal(e.hp, after);
  assert.equal(p.useAbility().ok, false);
  g.time = 10.01;
  g.fire(t);
  assert.ok(e.hp < after);
  assert.equal(p.useAbility().ok, true);
  const scout = fixture("scout");
  assert.equal(scout.p.useAbility().ok, false);
  assert.equal(scout.g.abilities(0).length, 0);
});
test("Mirror keeps the same live beam across kills, deals heavy damage and must cool after sustained firing", () => {
  const { g, t } = fixture("mirror", 3),
    e = foe(g),
    next = foe(g, 5.1 * C);
  g.fire(t);
  const b = t.mirrorBeam;
  g.time = b.hitAt;
  g.updateMirror(t);
  assert.equal(e.maxHp - e.hp, 0, "first priority chose the further enemy");
  assert.ok(next.hp < next.maxHp - 100);
  next.hp = 1;
  g.time += 0.11;
  g.updateMirror(t);
  assert.equal(next.dead, true);
  g.time += DT;
  g.updateMirror(t);
  assert.equal(t.mirrorBeam, b);
  assert.equal(b.target, e.id);
  tick(g, 8.3);
  assert.equal(t.mirrorBeam, null);
  assert.ok(t.mirrorCoolUntil > g.time);
  const hp = e.hp;
  tick(g, 1);
  assert.equal(e.hp, hp);
  tick(g, 4);
  assert.ok(e.hp < hp);
});
test("new aircraft/weapon states save exactly, and old Echo Forge defenses migrate to Tesla without corrupting profiles", () => {
  const g = new Game({
    count: 1,
    seed: 98,
    loadouts: [["drone", "corsair", "boxer", "tesla", "reaper"]],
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
  foe(g, 5 * C);
  g.ability(0, g.towers[0]);
  g.deployDrones(0);
  tick(g, 0.3);
  const save = JSON.parse(JSON.stringify(g.serialize())),
    r = Game.restore(save);
  assert.ok(r);
  g.events = [];
  r.events = [];
  tick(g, 2);
  tick(r, 2);
  assert.deepEqual(r.serialize(), g.serialize());
  save.data.towers[3].kind = "echo-forge";
  save.data.players[0].loadout[3] = "echo-forge";
  save.data.towers[3].echoRecords = [{ id: 1, hp: 10 }];
  const migrated = Game.restore(save);
  assert.ok(migrated);
  assert.equal(migrated.towers[3].kind, "tesla");
  assert.equal(migrated.towers[3].echoRecords, undefined);
  assert.equal(DEF["echo-forge"], undefined);
  save.data.towers[0].droneMissions[0].homeAt = "bad";
  assert.equal(Game.restore(save), null);
});
test("Reaper has a charged windup before the rift opens and remains compatible with saved casts", () => {
  const { g, t } = fixture("reaper"),
    e = foe(g);
  assert.ok(g.ability(0, t).ok);
  g.time = 1;
  g.updateReaper(t);
  assert.equal(e.hp, e.maxHp);
  assert.equal(g.chasms.length, 0);
  g.time = 1.16;
  g.updateReaper(t);
  assert.ok(e.hp < e.maxHp);
  assert.equal(g.chasms.length, 1);
});

test("returning tridents clean up during preparation and cannon barrages rotate toward each timed shell", () => {
  const { g, t } = fixture("corsair", 4);
  foe(g);
  g.towerRandom = () => 0.1;
  g.fire(t);
  assert.ok(t.tridentFlight);
  g.phase = "build";
  g.time = t.tridentFlight.until + 0.01;
  g.step();
  assert.equal(t.tridentFlight, null);
  const c = fixture("cannon", 6);
  foe(c.g);
  assert.ok(c.g.ability(0, c.t).ok);
  const shots = c.g.shots;
  assert.ok(shots[1].born > shots[0].born);
  c.t.fireAt = 1e9;
  c.g.time = shots[2].born + 0.01;
  c.g.step();
  assert.ok(
    Math.abs(
      c.t.angle - Math.atan2(shots[2].toY - c.t.y, shots[2].toX - c.t.x),
    ) < 1e-8,
  );
});
