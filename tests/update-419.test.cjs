const test = require("node:test"),
  assert = require("node:assert/strict");
const { Game, DEF, DT, CELL: C } = require("../public/core.js"),
  { TowerPreview } = require("../public/almanac.js"),
  Hydra = require("../public/hydra.js");
function setup(kind = "hydra", level = 6) {
  const p = new TowerPreview(kind);
  p.setLevel(level);
  const g = p.game,
    t = p.tower;
  g.enemies = [];
  g.shots = [];
  g.devices = [];
  t.fireAt = 1e9;
  t.abilityReady = 0;
  g.baseHp = 20;
  g.baseMax = 100;
  return { p, g, t };
}
function enemy(g, kind = "armored", progress = 5 * C) {
  const e = g.spawn(kind, 0, progress, false);
  e.hp = e.maxHp = 1e7;
  e.speed = 0;
  e.armor = 0;
  e.shield = 0;
  e.burrowUntil = 0;
  return e;
}
function update(g, t, seconds) {
  for (let i = 0; i < Math.ceil(seconds / DT); i++) {
    g.time += DT;
    g.updateHydra(t, DT);
  }
}
test("Hydra has three independently timed breath bursts, applies fire and poison, then actually stops to recover", () => {
  const { g, t } = setup("hydra", 1),
    e = enemy(g);
  g.fireHydra(t);
  assert.equal(t.hydraHeads.length, 3);
  assert.ok(t.hydraHeads[0].until > g.time);
  assert.equal(t.hydraHeads[1].until, 0);
  g.time = 0.5;
  g.fireHydra(t);
  g.time = 0.8;
  g.fireHydra(t);
  const before = e.hp;
  g.updateHydra(t, DT);
  assert.ok(e.hp < before);
  assert.ok(e.burnUntil > g.time);
  assert.ok(e.poisonUntil > g.time);
  g.time = Math.max(...t.hydraHeads.map((h) => h.until)) + 0.01;
  const hp = e.hp;
  g.fireHydra(t);
  g.updateHydra(t, DT);
  assert.equal(e.hp, hp);
  assert.ok(t.hydraHeads.every((h) => h.until < g.time));
  g.time = Math.min(...t.hydraHeads.map((h) => h.readyAt)) + 0.01;
  g.fireHydra(t);
  assert.ok(t.hydraHeads.some((h) => h.until > g.time));
  assert.equal(g.shots.length, 0);
});
test("Hydra has distinct finite idle motion for every head and distinct feeding arcs", () => {
  const t = { x: 100, y: 100, level: 6 };
  const idle = [0, 1, 2].map((i) => Hydra.headPose(t, 1, i));
  for (let i = 0; i < 3; i++) {
    const later = Hydra.headPose(t, 1.6, i);
    assert.ok(Math.hypot(idle[i].x - later.x, idle[i].y - later.y) > 0.1);
  }
  assert.equal(new Set(idle.map((p) => p.y)).size, 3);
  const poses = [];
  for (let i = 0; i < 3; i++) {
    t.hydraFeed = {
      grabs: [{ head: i, x: 180, y: 140, start: 0, eatAt: 1, end: 1.3 }],
    };
    poses.push(Hydra.headPose(t, 0.45, i));
  }
  assert.ok(Math.abs(poses[1].y - poses[0].y) > 10);
  assert.ok(Math.abs(poses[2].x - poses[0].x) > 10);
  assert.ok(
    poses.every((p) => Number.isFinite(p.mouthX) && Number.isFinite(p.angle)),
  );
});
test("feeding swallows many enemies without healing the base and prevents breathing during digestion", () => {
  const { g, t } = setup();
  for (let i = 0; i < 30; i++) enemy(g, "armored", (4 + i * 0.035) * C);
  assert.ok(g.ability(0, t).ok);
  assert.equal(t.abilityReady, 70);
  update(g, t, 8.1);
  assert.ok(t.hydraMealCount >= 15);
  assert.equal(g.baseHp, 20);
  assert.ok(t.hydraFeed.grabs.length <= 24);
  assert.ok(t.hydraDigestUntil > g.time);
  const hp = g.enemies.filter((e) => !e.dead).map((e) => e.hp);
  g.fireHydra(t);
  update(g, t, 1);
  assert.deepEqual(
    g.enemies.filter((e) => !e.dead).map((e) => e.hp),
    hp,
  );
  assert.equal(g.ability(0, t).ok, false);
  g.time = t.hydraDigestUntil + 0.01;
  g.updateHydra(t, DT);
  g.fireHydra(t);
  assert.ok(t.hydraHeads.some((h) => h.until > g.time));
});
test("another tower killing a grabbed target grants no meal; swallowing no longer heals the base", () => {
  const { g, t } = setup(),
    e = enemy(g);
  g.baseHp = 99;
  g.ability(0, t);
  g.updateHydra(t, DT);
  assert.ok(e.hydraHeldUntil > g.time);
  g.hit(e, 1e10, 0, true);
  update(g, t, 1.2);
  assert.equal(g.baseHp, 99);
  assert.equal(t.hydraMealCount, 0);
  const second = enemy(g);
  g.time = 1.8;
  g.updateHydra(t, DT);
  update(g, t, 1.5);
  assert.equal(second.dead, true);
  assert.equal(g.baseHp, 99);
  assert.equal(t.hydraMealCount, 1);
});
test("elites resist swallowing and range remains bounded; no boss is dragged or turned into free base health", () => {
  const { g, t } = setup(),
    boss = enemy(g, "boss"),
    mini = enemy(g, "bulwark", 5.2 * C),
    far = enemy(g, "armored", 15 * C);
  g.ability(0, t);
  update(g, t, 1.8);
  assert.ok(Math.abs(boss.hp - boss.maxHp * 0.96) < 1e-6);
  assert.ok(Math.abs(mini.hp - mini.maxHp * 0.8) < 1e-6);
  assert.ok(!(boss.hydraHeldUntil > 0));
  assert.ok(!(mini.hydraHeldUntil > 0));
  assert.equal(far.hp, far.maxHp);
  assert.equal(g.baseHp, 20);
});
test("feeding unlocks only at mastery/wave twelve and digesting survives wave cleanup", () => {
  const { g, t } = setup("hydra", 5);
  enemy(g);
  assert.equal(g.ability(0, t).ok, false);
  t.level = 6;
  g.wave = 11;
  assert.equal(g.ability(0, t).ok, false);
  g.wave = 12;
  assert.ok(g.ability(0, t).ok);
  g.enemies = [];
  g.finishWave();
  assert.equal(t.hydraDigestUntil - g.time, 6);
  assert.ok(t.hydraFeed.ended);
  assert.equal(t.fireAt, t.hydraDigestUntil);
});
test("Hydra feed state, mouth-carried enemies and digestion restore exactly, including temporary Mimic copies", () => {
  const g = new Game({
    count: 1,
    seed: 419,
    loadouts: [["hydra", "mimic", "scout", "tesla", "freezer"]],
  });
  g.cash = 1e7;
  g.setCursor(0, 4, 7);
  const t = g.place(0).tower;
  t.level = 6;
  t.fireAt = 1e9;
  t.abilityReady = 0;
  g.wave = 12;
  g.phase = "playing";
  g.queue = ["crawler"];
  g.nextSpawn = 1e9;
  for (let i = 0; i < 20; i++) enemy(g, "armored", (4 + i * 0.06) * C);
  g.select(0, 1);
  g.setCursor(0, 5, 7);
  const m = g.place(0).tower;
  assert.ok(m.mimic && m.kind === "hydra");
  g.ability(0, t);
  for (let i = 0; i < 40; i++) g.step();
  const saved = JSON.parse(JSON.stringify(g.serialize())),
    r = Game.restore(saved);
  assert.ok(r);
  g.events = [];
  r.events = [];
  for (let i = 0; i < 120; i++) {
    g.step();
    r.step();
  }
  assert.deepEqual(r.serialize(), g.serialize());
  const corrupt = JSON.parse(JSON.stringify(saved));
  corrupt.data.towers[0].hydraFeed.grabs[0].head = 4;
  assert.equal(Game.restore(corrupt), null);
});
test("Mirror pauses its beam in empty gaps, reacquires without warmup, and overheats only while firing", () => {
  const { g, t } = setup("mirror", 3),
    e = enemy(g, "armored", 12 * C);
  t.fireAt = 0;
  g.fire(t);
  const b = t.mirrorBeam;
  assert.ok(b);
  g.time = b.hitAt;
  g.updateMirror(t);
  g.hit(e, 1e10, 0, true);
  const start = b.start,
    hitAt = b.hitAt;
  for (let i = 0; i < 90; i++) {
    g.time += DT;
    g.updateMirror(t);
  }
  assert.equal(t.mirrorBeam, b);
  assert.equal(b.start, start);
  assert.equal(b.target, null);
  assert.ok(Number.isFinite(b.aimX));
  assert.equal(b.idle, true);
  assert.equal(t.mirrorHeat, 0);
  const next = enemy(g, "armored", 12.1 * C),
    hp = next.hp;
  g.updateMirror(t);
  assert.equal(b.target, next.id);
  assert.equal(b.hitAt, hitAt);
  assert.ok(next.hp < hp);
  for (let i = 0; i < 500 && t.mirrorBeam; i++) {
    g.time += DT;
    g.updateMirror(t);
  }
  assert.equal(t.mirrorBeam, null);
  assert.ok(t.mirrorCoolUntil > g.time);
});
test("Mirror demonstration uses spaced panels and keeps the running fight while upgrading", () => {
  const p = new TowerPreview("mirror");
  p.advance(0.05);
  const time = p.game.time,
    e = p.game.enemies[0];
  p.setLevel(3);
  assert.equal(p.game.time, time);
  assert.ok(p.game.enemies.includes(e));
  const all = [p.tower, ...p.game.towers.filter((t) => t.mirrorPanel)];
  assert.deepEqual(
    all.map((t) => t.c),
    [3, 6, 10, 14],
  );
  for (let i = 1; i < all.length; i++) assert.ok(all[i].c - all[i - 1].c >= 3);
});
test("Military Base keeps its persistent tower ID and a late E boost preserves steering time and altitude", () => {
  assert.equal(DEF.warden.name, "Military Base");
  for (const speed of [1, 3]) {
    const { g, t } = setup("warden");
    enemy(g);
    g.speed = speed;
    g.ability(0, t);
    const a = g.airstrikeFor(0);
    g.time = 8 * speed;
    a.flightLeft = 0.7;
    a.altitude = (a.launchAltitude * 0.7) / 9;
    const altitude = a.altitude;
    assert.ok(g.boostAirstrike(0));
    assert.ok(a.flightLeft >= 6.5);
    for (let i = 0; i < 60 * speed * 2; i++) {
      g.time += DT;
      g.updateAirstrikes(DT);
    }
    assert.equal(g.airstrikes.length, 1);
    assert.ok(a.altitude < altitude);
    assert.ok(a.flightLeft > 0);
    const left = a.flightLeft;
    g.boostAirstrike(0);
    assert.equal(a.flightLeft, left);
    for (let i = 0; i < 60 * speed * 2; i++) {
      g.time += DT;
      g.updateAirstrikes(DT);
    }
    assert.equal(g.airstrikes.length, 1);
    for (let i = 0; i < 60 * speed * 2; i++) {
      g.time += DT;
      g.updateAirstrikes(DT);
    }
    assert.equal(g.airstrikes.length, 0);
  }
});
