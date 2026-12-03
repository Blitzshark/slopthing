const test = require("node:test"),
  assert = require("node:assert/strict");
const {
  Game,
  DEF,
  TOWERS,
  LEVELS,
  ENEMIES,
  MODES,
  DT,
  CELL: C,
  position,
  wavePlan,
  reinforcementHp,
  VEHICLES,
} = require("../public/core.js");
const { TowerPreview } = require("../public/almanac.js"),
  Relics = require("../public/relics.js");
function setup(kind, level = 6) {
  const p = new TowerPreview(kind);
  p.setLevel(level);
  const g = p.game,
    t = p.tower;
  g.enemies = [];
  t.fireAt = 1e9;
  t.abilityReady = 0;
  return { p, g, t };
}
function foe(g, kind = "armored", progress = 5 * C) {
  const e = g.spawn(kind, 0, progress, false);
  Object.assign(e, {
    hp: 1e8,
    maxHp: 1e8,
    speed: 0,
    armor: 0,
    shield: 0,
    burrowUntil: 0,
    jamAt: 1e9,
    skillAt: 1e9,
    attackAt: 1e9,
  });
  return e;
}
function tick(g, t, seconds) {
  for (let i = 0; i < Math.ceil(seconds / DT); i++) {
    g.time += DT;
    g.updateRelic(t, DT);
  }
}
test("placement costs rise modestly for every tower while upgrade ladders and historical spending remain intact", () => {
  assert.equal(TOWERS.length, 29);
  for (const d of TOWERS) {
    assert.equal(d.price, Math.ceil((d.upgradePrice * 110) / 500) * 5);
    assert.ok(d.price > d.upgradePrice);
    assert.ok(d.price <= d.upgradePrice * 1.15, d.id);
  }
  assert.equal(DEF.scout.price, 155);
  assert.equal(DEF.mirror.price, 40);
  assert.equal(DEF.drone.price, 715);
  const g = new Game({ count: 1 });
  g.cash = 1e6;
  const t = g.place(0).tower;
  assert.equal(g.upgradeCost(t), Math.ceil((140 * LEVELS[2].cost) / 5) * 5);
  t.spent = 140;
  const saved = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.equal(saved.towers[0].spent, 140);
});
test("Drone Bay damage is reduced thirty percent at home and on deployment at every tier", () => {
  assert.equal(DEF.drone.damage, 13 * 0.7);
  for (const level of [1, 3, 6]) {
    const { g, t } = setup("drone", level),
      e = foe(g);
    g.fireDrone(t);
    assert.ok(
      Math.abs(g.shots[0].damage - 13 * 0.7 * LEVELS[level].damage) < 1e-8,
    );
    g.shots = [];
    g.dispatchDrones(t, [0], e.x, e.y);
    g.time = t.droneMissions[0].arriveAt + 0.1;
    g.fireDrone(t);
    assert.ok(
      Math.abs(
        g.shots.find((s) => s.damage > 0).damage -
          13 * 0.7 * LEVELS[level].damage * 1.5,
      ) < 1e-8,
    );
  }
});
test("Military Base reinforcements have substantially less HP while Scout troops and Ranger pets retain theirs", () => {
  const { g, t } = setup("warden"),
    s = g.stats(t);
  for (const kind of [
    "trooper",
    "sentry",
    "jeep",
    "buggy",
    "apc",
    "tank",
    "rocket",
  ]) {
    const unit = g.spawnReinforcement(t, s, 0, kind);
    assert.equal(unit.maxHp, Math.max(1, Math.round(VEHICLES[kind].hp * 0.4)));
    assert.ok(unit.maxHp < VEHICLES[kind].hp);
  }
  const scout = { ...t, kind: "scout" },
    ranger = { ...t, kind: "ranger" };
  assert.equal(
    g.spawnReinforcement(scout, s, 0, "trooper").maxHp,
    VEHICLES.trooper.hp,
  );
  assert.equal(
    g.spawnReinforcement(ranger, s, 0, "bear").maxHp,
    VEHICLES.bear.hp,
  );
});
test("old saves migrate reduced HP, Drone shots and Driller timing exactly once without healing units or altering spent cash", () => {
  const g = new Game({
    count: 1,
    loadouts: [["warden", "drone", "driller", "scout", "farm"]],
  });
  g.cash = 1e7;
  const t = g.place(0).tower;
  t.level = 6;
  const unit = g.spawnReinforcement(t, g.stats(t), 0, "tank");
  unit.maxHp = 9;
  unit.hp = 4.5;
  g.select(0, 2);
  g.setCursor(0, 5, 7);
  const drill = g.place(0).tower;
  drill.level = 3;
  drill.drillMoveAt = 10;
  const e = foe(g);
  g.select(0, 1);
  g.setCursor(0, 6, 7);
  const drone = g.place(0).tower;
  g.fireDrone(drone);
  const shot = g.shots.find((s) => s.kind === "drone");
  assert.ok(shot);
  shot.damage /= 0.7;
  const old = JSON.parse(JSON.stringify(g.serialize()));
  delete old.data.towerBalanceRevision;
  const r = Game.restore(old);
  assert.ok(r);
  assert.equal(r.devices[0].maxHp, 4);
  assert.equal(r.devices[0].hp, 2);
  assert.equal(r.towers.find((t) => t.kind === "driller").drillMoveAt, 16);
  assert.equal(r.towers[0].spent, t.spent);
  assert.ok(Math.abs(r.shots[0].damage - DEF.drone.damage) < 1e-8);
  assert.deepEqual(
    Game.restore(JSON.parse(JSON.stringify(r.serialize()))).serialize(),
    r.serialize(),
  );
});
test("Driller burrows every sixteen seconds and retains low-ground and combat-only crater rules", () => {
  const { g, t } = setup("driller", 3);
  foe(g, "armored", 14 * C);
  g.updateDriller(t);
  assert.equal(t.drillMoveAt, 16);
  g.time = 10;
  g.updateDriller(t);
  assert.equal(t.drillJourney, undefined);
  g.time = 16;
  g.updateDriller(t);
  assert.ok(t.drillJourney);
  assert.equal(t.drillMoveAt, 32);
});
test("Cathedral Bell has traveling fronts with one direct hit per enemy and a stronger third-toll shatter", () => {
  const { g, t } = setup("cathedral-bell", 1),
    e = foe(g);
  g.fireRelic(t);
  assert.equal(e.hp, e.maxHp);
  tick(g, t, 0.3);
  assert.equal(e.hp, e.maxHp);
  tick(g, t, 1.2);
  assert.ok(Math.abs(e.maxHp - e.hp - g.stats(t).damage) < 1e-6);
  g.fireRelic(t);
  tick(g, t, 1.5);
  const hp = e.hp;
  g.fireRelic(t);
  tick(g, t, 1.5);
  assert.ok(Math.abs(hp - e.hp - g.stats(t).damage * 4.5) < 1e-6);
  assert.ok(t.bellMarks.some((q) => q.id === e.id && q.count === 0));
});
test("bell waves and their shatters remain bounded to tower range and never damage a target twice directly", () => {
  const { g, t } = setup("cathedral-bell"),
    e = foe(g),
    far = foe(g, "armored", 16 * C),
    hp = e.hp;
  g.fireRelic(t);
  tick(g, t, 2);
  assert.equal(e.hp, hp - g.stats(t).damage);
  assert.equal(far.hp, far.maxHp);
  tick(g, t, 2);
  assert.equal(e.hp, hp - g.stats(t).damage);
  assert.equal(t.bellWaves.length, 0);
});
test("Grandmaster unlocks four materially different patterns and damage waits for their physical attack", () => {
  for (const [level, expected] of [
    [1, ["knight"]],
    [2, ["knight", "rook"]],
    [3, ["knight", "rook", "bishop"]],
    [6, ["knight", "rook", "bishop", "queen"]],
  ]) {
    const { g, t } = setup("grandmaster", level),
      e = foe(g);
    const kinds = [];
    for (let i = 0; i < expected.length; i++) {
      g.fireRelic(t);
      const cast = t.chessCasts.at(-1);
      kinds.push(cast.piece);
      const before = e.hp;
      tick(g, t, 0.2);
      assert.equal(e.hp, before);
      tick(g, t, 2);
      assert.ok(e.hp < before, cast.piece);
    }
    assert.deepEqual(kinds, expected);
  }
});
test("Grandmaster bishops cut diagonally while queens add straight lanes; all remain within reach", () => {
  for (const [piece, index] of [
    ["bishop", 2],
    ["queen", 3],
  ]) {
    const { g, t } = setup("grandmaster"),
      center = foe(g);
    t.chessSerial = index;
    g.fireRelic(t);
    const cast = t.chessCasts[0];
    const diagonal = foe(g),
      straight = foe(g),
      off = foe(g),
      far = foe(g);
    Object.assign(diagonal, { x: cast.x + 35, y: cast.y + 35 });
    Object.assign(straight, { x: cast.x + 50, y: cast.y });
    Object.assign(off, { x: cast.x + 65, y: cast.y + 28 });
    Object.assign(far, { x: t.x + 1000, y: t.y });
    tick(g, t, 1.3);
    assert.ok(diagonal.hp < diagonal.maxHp, piece);
    assert.equal(straight.hp < straight.maxHp, piece === "queen");
    assert.equal(off.hp, off.maxHp);
    assert.equal(far.hp, far.maxHp);
  }
});
test("both expensive towers, their temporary copies and active effects resume exactly after saving", () => {
  for (const kind of Relics.ids) {
    assert.ok(DEF[kind].price >= 33000);
    assert.equal(DEF[kind].limit, 1);
    const g = new Game({
      count: 1,
      seed: 422,
      loadouts: [[kind, "mimic", "scout", "tesla", "warden"]],
    });
    g.cash = 1e9;
    g.setCursor(0, 4, 7);
    const t = g.place(0).tower;
    t.level = 6;
    g.select(0, 1);
    g.setCursor(0, 5, 7);
    assert.ok(g.place(0).tower.mimic);
    g.phase = "playing";
    g.wave = 16;
    g.queue = ["crawler"];
    g.nextSpawn = 1e9;
    for (let i = 0; i < 9; i++) foe(g, "armored", (3.5 + i * 0.2) * C);
    for (let i = 0; i < 55; i++) g.step();
    const r = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
    assert.ok(r);
    g.events = [];
    for (let i = 0; i < 120; i++) {
      g.step();
      r.step();
    }
    assert.deepEqual(r.serialize(), g.serialize(), kind);
  }
});
test("relic effect state stays bounded and malformed state is rejected", () => {
  for (const kind of Relics.ids) {
    const { p, t } = setup(kind);
    for (let i = 0; i < 2400; i++) p.advance(DT);
    assert.ok(Relics.validState(t));
  }
  const { g, t } = setup("grandmaster");
  foe(g);
  g.fireRelic(t);
  t.chessCasts[0].piece = "invalid";
  assert.equal(Game.restore(JSON.parse(JSON.stringify(g.serialize()))), null);
});
test("Defense runs thirty waves with bounded, deterministic later formations introducing four new enemies", () => {
  assert.equal(MODES.defense.waves, 30);
  for (const [wave, kind] of [
    [16, "bastion"],
    [19, "burrower"],
    [22, "courier"],
    [25, "aegis"],
  ]) {
    const plan = wavePlan(wave, 2, 422);
    assert.ok(plan.includes(kind));
    assert.ok(plan.length <= 45);
    assert.deepEqual(wavePlan(wave, 2, 422), plan);
  }
  const g = new Game({ count: 1 });
  g.wave = 20;
  g.phase = "playing";
  g.finishWave();
  assert.equal(g.phase, "build");
  g.wave = 30;
  g.phase = "playing";
  g.finishWave();
  assert.equal(g.phase, "won");
});
test("ground convoys keep visual separation, faster followers do not pile into their leader, and air uses a separate lane", () => {
  const g = new Game({ count: 1 });
  g.phase = "playing";
  g.queue = ["crawler"];
  g.nextSpawn = 1e9;
  const lead = foe(g, "armored", 5 * C),
    follower = foe(g, "runner", 4 * C),
    plane = foe(g, "air", 4 * C);
  lead.speed = 20;
  follower.speed = 100;
  plane.speed = 100;
  for (let i = 0; i < 180; i++) {
    g.time += DT;
    for (const e of [...g.enemies].sort((a, b) => b.progress - a.progress))
      g.updateEnemy(e, DT);
  }
  assert.ok(lead.progress - follower.progress >= 42 - 1e-6);
  assert.ok(plane.progress > lead.progress);
  assert.ok(follower.progress > 4 * C);
});
test("entry gates hold queued enemies until space opens and combat never exceeds the scheduled active-unit cap", () => {
  const g = new Game({ count: 1 });
  g.phase = "playing";
  g.wave = 25;
  g.queue = Array(90).fill("armored");
  g.nextSpawn = 0;
  g.baseHp = g.baseMax = 1e9;
  const e = foe(g, "armored", 0);
  assert.equal(g.entryClear("armored", 0), false);
  assert.equal(g.entryClear("air", 0), true);
  g.step();
  assert.equal(g.queue.length, 90);
  g.enemies = [];
  for (let i = 0; i < 60 * 70; i++) {
    g.step();
    assert.ok(g.enemies.length <= 48);
  }
  assert.ok(g.queue.length > 0);
  const sorted = g.enemies.slice().sort((a, b) => b.progress - a.progress);
  for (let i = 1; i < sorted.length; i++)
    assert.ok(sorted[i - 1].progress - sorted[i].progress >= 42 - 1e-5);
});
test("new enemy mechanics provide regeneration, short burrows, solo sprints and a non-stacking escort field", () => {
  const g = new Game({ count: 1 }),
    b = g.spawn("bastion"),
    m = g.spawn("burrower", 0, 3 * C),
    courier = g.spawn("courier", 0, 8 * C),
    aegis = g.spawn("aegis", 0, 12 * C),
    other = g.spawn("armored", 0, 12.5 * C);
  b.shield = 0;
  b.guardRegenAt = 0;
  b.hitAt = -10;
  g.updateEnemy(b, DT);
  assert.ok(b.shield > 0);
  m.burrowAt = 0;
  g.updateEnemy(m, DT);
  assert.ok(m.burrowUntil > g.time);
  assert.equal(g.visibleTo(m, { air: true, hidden: true }), false);
  g.updateEnemy(courier, DT);
  assert.equal(courier.courierBoost, true);
  aegis.auraAt = 0;
  g.updateEnemy(aegis, DT);
  assert.ok(other.guardUntil > g.time);
  other.hp = 1000;
  other.shield = 0;
  other.armor = 0;
  g.hit(other, 100, 0);
  assert.equal(other.hp, 915);
});

test("split enemies and summoned reinforcements share a hard live-unit cap without inflating unresolved wave totals", () => {
  const g = new Game({ count: 1 });
  for (let i = 0; i < 55; i++) assert.ok(g.spawn("armored", 0, i * C));
  const carrier = g.spawn("brood", 0, 5 * C);
  g.waveTotal = 56;
  assert.equal(g.spawn("air"), null);
  g.hit(carrier, 1e9, 0, true);
  assert.equal(g.enemies.filter((e) => !e.dead).length, 56);
  assert.equal(g.waveResolved, 1);
  assert.equal(g.waveTotal, 57);
  assert.ok(
    g.enemies.filter((e) => e.kind === "runner").every((e) => e.reward === 0),
  );
});
