const test = require("node:test"),
  assert = require("node:assert/strict");
const {
  Game,
  DEF,
  TOWERS,
  DT,
  CELL: C,
  position,
  freshProfile,
  normalizeLoadout,
} = require("../public/core.js");
const { TowerPreview } = require("../public/almanac.js");
const Curios = require("../public/curios.js"),
  Odd = require("../public/oddities.js");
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
    skillAt: 1e9,
    attackAt: 1e9,
  });
  return e;
}
function tick(g, t, seconds, move = false) {
  for (let i = 0; i < Math.ceil(seconds / DT); i++) {
    g.time += DT;
    if (move) for (const e of g.enemies) if (!e.dead) g.updateEnemy(e, DT);
    if (Odd.ids.includes(t.kind)) g.updateOddity(t, DT);
    else g.updateCurio(t, DT);
  }
}
test("removed abilities stay absent at mastery and Puppeteer migrates without losing an old defense", () => {
  assert.equal(TOWERS.length, 30);
  assert.equal(DEF.puppeteer, undefined);
  for (const kind of ["wrecking-ball", "bubbleworks", "driller", ...Odd.ids]) {
    const { g, t } = setup(kind);
    foe(g);
    assert.equal(g.abilityUnlocked(t), false, kind);
    assert.equal(g.ability(0, t).ok, false, kind);
    assert.ok(!g.abilities(0).includes(t));
  }
  const g = new Game({
    count: 1,
    loadouts: [["magician", "scout", "cannon", "tesla", "farm"]],
  });
  g.cash = 1e6;
  g.place(0);
  const e = g.spawn("armored");
  e.puppetUntil = 10;
  e.puppetSource = g.towers[0].id;
  const save = JSON.parse(JSON.stringify(g.serialize()));
  save.data.towers[0].kind = "puppeteer";
  save.data.towers[0].dolls = [];
  save.data.players[0].loadout[0] = "puppeteer";
  const r = Game.restore(save);
  assert.ok(r);
  assert.equal(r.towers[0].kind, "magician");
  assert.equal(r.players[0].loadout[0], "magician");
  assert.equal(r.towers[0].dolls, undefined);
  assert.equal(r.enemies[0].puppetUntil, undefined);
});
test("unrelated mirror placements do not restart a running chain; new connected segments preserve the lit prefix", () => {
  const { g, t } = setup("mirror", 3);
  foe(g, 12 * C);
  t.fireAt = 0;
  g.fire(t);
  const b = t.mirrorBeam;
  g.time = b.hitAt + 0.4;
  g.updateMirror(t);
  const before = b.segmentAt.slice(),
    start = b.start,
    hitAt = b.hitAt;
  g.towers.push({
    ...g.towers[1],
    id: "t100",
    c: 40,
    r: 25,
    x: 40 * C,
    y: 25 * C,
  });
  g.time += DT;
  g.updateMirror(t);
  assert.equal(b.start, start);
  assert.equal(b.hitAt, hitAt);
  assert.deepEqual(b.segmentAt, before);
  g.towers.push({
    ...g.towers[1],
    id: "t101",
    c: 16,
    r: 1,
    x: 16.5 * C,
    y: 1.5 * C,
  });
  g.time += DT;
  g.updateMirror(t);
  assert.ok(b.nodes.includes("t101"));
  assert.ok(b.hitAt > g.time);
  assert.deepEqual(b.segmentAt.slice(0, 3), before.slice(0, 3));
  assert.ok(b.until > b.hitAt);
});
test("shared mirrors have one stable orientation driver and cannot overwrite a cannon's firing direction", () => {
  const { g, t } = setup("mirror", 3);
  foe(g, 12 * C);
  t.fireAt = 0;
  g.fire(t);
  const other = {
    ...t,
    id: "t90",
    c: 5,
    r: 0,
    x: 5.5 * C,
    y: 0.5 * C,
    mirrorBeam: null,
    fireAt: 0,
  };
  g.towers.push(other);
  g.fire(other);
  assert.ok(other.mirrorBeam);
  for (let i = 0; i < 40; i++) {
    g.time += DT;
    g.updateMirror(t);
    const angles = new Map(
      g.towers.filter((m) => m.mirrorPanel).map((m) => [m.id, m.angle]),
    );
    g.updateMirror(other);
    for (const m of g.towers.filter((m) => m.mirrorPanel)) {
      assert.equal(m.mirrorDriver, t.id);
      assert.equal(m.angle, angles.get(m.id));
    }
    const first = g.towers.find((m) => m.id === t.mirrorBeam.nodes[0]);
    assert.equal(t.angle, Math.atan2(first.y - t.y, first.x - t.x));
  }
});
test("an almost overheated Mirror can extend its route and still produce a valid resumable save", () => {
  const g = new Game({
    count: 1,
    loadouts: [["mirror", "scout", "cannon", "tesla", "farm"]],
  });
  g.cash = 1e6;
  g.setCursor(0, 4, 7);
  const t = g.place(0).tower;
  t.level = 3;
  foe(g, 4 * C);
  g.phase = "playing";
  g.wave = 12;
  g.queue = ["crawler"];
  g.nextSpawn = 1e9;
  t.fireAt = 0;
  g.fire(t);
  assert.ok(t.mirrorBeam);
  g.time = 2;
  t.mirrorHeat = 7.9;
  g.setCursor(0, 5, 7);
  const panel = g.place(0).tower;
  assert.ok(panel.mirrorPanel);
  g.updateMirror(t);
  assert.ok(t.mirrorBeam.until > t.mirrorBeam.hitAt);
  const r = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.ok(r);
  g.events = [];
  for (let i = 0; i < 20; i++) {
    g.step();
    r.step();
  }
  assert.deepEqual(r.serialize(), g.serialize());
});
test("Wrecking Ball has continuous windup/return and deals no damage before the physical swing", () => {
  const { g, t } = setup("wrecking-ball", 3),
    e = foe(g);
  g.updateCurio(t, DT);
  const rest = Curios.swingPose(t, g.time);
  g.fireCurio(t);
  const begin = Curios.swingPose(t, g.time);
  assert.ok(Math.hypot(rest.x - begin.x, rest.y - begin.y) < 1e-9);
  tick(g, t, 0.16);
  assert.equal(e.hp, e.maxHp);
  tick(g, t, 0.7);
  assert.ok(e.hp < e.maxHp);
  assert.equal(e.wreckPushLeft, 11);
  const s = t.swing;
  const end = Curios.swingPose(t, s.end);
  assert.ok(Math.hypot(rest.x - end.x, rest.y - end.y) < 1e-6);
  g.time = s.end;
  g.updateCurio(t, DT);
  assert.equal(t.swing, null);
  const after = Curios.swingPose(t, g.time);
  assert.ok(Math.hypot(after.x - end.x, after.y - end.y) < 1e-6);
});
test("multiple wrecking balls share a knockback limit and a moving enemy keeps advancing", () => {
  const { g, t } = setup("wrecking-ball", 6),
    e = foe(g);
  e.speed = 40;
  const peers = [t, { ...t, id: "tB" }, { ...t, id: "tC" }];
  g.towers = peers;
  const start = e.progress;
  let pushes = 0,
    previousReady = 0;
  for (let i = 0; i < 360; i++) {
    g.time += DT;
    g.updateEnemy(e, DT);
    for (const tower of peers) {
      if (!tower.swing) g.beginWreck(tower, e);
      g.updateCurio(tower, DT);
    }
    if (e.wreckPushReady !== undefined && e.wreckPushReady !== previousReady) {
      pushes++;
      previousReady = e.wreckPushReady;
    }
  }
  assert.ok(pushes <= 2);
  assert.ok(e.progress > start + 200);
  assert.ok(!(e.stunUntil > g.time));
});
test("Boxer stores target-length piston punches with actual timed impact and keeps its flurry passive", () => {
  const { g, t } = setup("boxer"),
    e = foe(g);
  g.fireBoxer(t);
  assert.ok(t.punchReach > 20);
  assert.ok(t.punchReach <= g.stats(t).range * 1.08);
  const hp = e.hp;
  g.time = t.boxerStrike.at - 0.001;
  g.updateBoxer(t);
  assert.equal(e.hp, hp);
  g.time += 0.002;
  g.updateBoxer(t);
  assert.ok(e.hp < hp);
  t.flurryAt = g.time;
  g.updateBoxer(t);
  assert.ok(t.flurryLeft >= 18);
  assert.equal(g.abilityUnlocked(t), false);
});
test("Paperwright folds before flight, alternates forms at high tiers and has bounded physical contacts", () => {
  const { g, t } = setup("paperwright"),
    es = [4.5, 5, 5.5].map((v) => foe(g, v * C));
  t.folds = 3;
  g.fireOddity(t);
  const f = t.paperFlights[0];
  assert.equal(f.shape, "dragon");
  tick(g, t, 0.2);
  assert.ok(es.every((e) => e.hp === e.maxHp));
  tick(g, t, 2);
  assert.equal(new Set(f.hitIds).size, 3);
  assert.ok(es.every((e) => e.hp < e.maxHp));
  assert.equal(t.paperFlights.length, 0);
});
test("Mycelium grows a colony on infected death and spreads at most two generations", () => {
  const { g, t } = setup("mycelium"),
    e = foe(g),
    near = foe(g, 5.5 * C),
    far = foe(g, 15 * C);
  e.hp = 10;
  g.infectSpore(t, e, 0, 100);
  tick(g, t, 0.3);
  assert.equal(e.dead, true);
  assert.equal(t.colonies.length, 1);
  tick(g, t, 1);
  assert.ok(near.hp < near.maxHp);
  assert.equal(far.hp, far.maxHp);
  g.enemies = [];
  t.colonies = [];
  g.seedColony(t, { x: 10, y: 10, generation: 2 });
  assert.equal(t.colonies.length, 0);
  for (let i = 0; i < 20; i++)
    g.seedColony(t, { x: i * C, y: 10, generation: 0 });
  assert.equal(t.colonies.length, 8);
  tick(g, t, 10);
  assert.equal(t.colonies.length, 0);
});
test("Scrap Magnet strips armor only on confirmed pulse impact and volleys real collected plates", () => {
  const { g, t } = setup("scrap-magnet"),
    e = foe(g);
  e.armor = 0.4;
  g.fireOddity(t);
  assert.equal(e.armor, 0.4);
  tick(g, t, 0.3);
  assert.ok(Math.abs(e.armor - 0.317) < 1e-9);
  assert.equal(t.scrapCharge, 2);
  g.fireOddity(t);
  tick(g, t, 0.3);
  assert.ok(Math.abs(e.armor - 0.234) < 1e-9);
  assert.equal(t.metalFlights.length, 3);
  assert.equal(t.scrapCharge, 1);
  const hp = e.hp;
  tick(g, t, 1.5);
  assert.ok(e.hp < hp);
  for (let i = 0; i < 10; i++) {
    g.fireOddity(t);
    tick(g, t, 0.3);
  }
  assert.ok(Math.abs(e.armor - 0.2) < 1e-9);
  assert.ok(Math.abs(e.magnetArmorLost - 0.2) < 1e-9);
});
test("three new towers and their Mimic copies resume exact active combat", () => {
  for (const kind of Odd.ids) {
    const g = new Game({
      count: 1,
      seed: 421,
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
    for (let i = 0; i < 12; i++) {
      const e = foe(g, (3.5 + i * 0.15) * C);
      e.armor = 0.4;
    }
    for (let i = 0; i < 80; i++) g.step();
    const r = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
    assert.ok(r, kind);
    g.events = [];
    for (let i = 0; i < 180; i++) {
      g.step();
      r.step();
    }
    assert.deepEqual(r.serialize(), g.serialize(), kind);
  }
});
test("new effects remain bounded and invalid active state is rejected", () => {
  for (const kind of Odd.ids) {
    const { p, t } = setup(kind);
    for (let i = 0; i < 1800; i++) p.advance(DT);
    assert.ok(Odd.validState(t), kind);
  }
  const { g, t } = setup("paperwright");
  foe(g);
  g.fireOddity(t);
  t.paperFlights[0].x = Infinity;
  assert.equal(Odd.validState(t), false);
  assert.equal(Game.restore(JSON.parse(JSON.stringify(g.serialize()))), null);
});

test("a teammate killing a spore-infected enemy seeds exactly one colony before the corpse is removed", () => {
  const { g, t } = setup("mycelium");
  const e = foe(g);
  g.infectSpore(t, e, 0, 100);
  g.hit(e, 2e7, 0, true);
  assert.equal(t.colonies.length, 1);
  g.enemies = g.enemies.filter((e) => !e.dead);
  tick(g, t, 0.1);
  assert.equal(t.colonies.length, 1);
});

test("Driller skips raised shelves and cancels an older burrow into high ground", () => {
  const { g, t } = setup("driller");
  foe(g, 14 * C);
  const first = g.drillSite(t);
  assert.ok(first);
  g.arena.highGround.add(first.c + "," + first.r);
  const next = g.drillSite(t);
  assert.ok(next);
  assert.notEqual(next.c + "," + next.r, first.c + "," + first.r);
  const from = { x: t.x, y: t.y, c: t.c, r: t.r };
  t.drillMoveAt = 0;
  g.updateDriller(t);
  assert.ok(t.drillJourney);
  g.arena.highGround.add(t.c + "," + t.r);
  g.time += 0.4;
  g.updateDriller(t);
  assert.equal(t.drillJourney, null);
  assert.deepEqual({ x: t.x, y: t.y, c: t.c, r: t.r }, from);
  g.arena.highGround = new Set(
    Array.from({ length: g.arena.rows }, (_, r) =>
      Array.from({ length: g.arena.cols }, (_, c) => c + "," + r),
    ).flat(),
  );
  assert.equal(g.drillSite(t), null);
});

test("drilled holes freeze during preparation, persist on reload and recover after eighteen active combat seconds", () => {
  const g = new Game({ count: 1 });
  g.scarGround(2, 2);
  g.auto = false;
  for (let i = 0; i < 60 * 45; i++) g.step();
  assert.ok(g.drilledAt(2, 2));
  assert.ok(Math.abs(g.drilledGround[0].until - g.time - 18) < 1e-7);
  const r = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.ok(r);
  assert.ok(r.drilledAt(2, 2));
  r.phase = "playing";
  r.wave = 1;
  r.queue = ["crawler"];
  r.nextSpawn = 1e9;
  for (let i = 0; i < 60 * 17; i++) r.step();
  assert.ok(r.drilledAt(2, 2));
  r.phase = "build";
  for (let i = 0; i < 60 * 20; i++) r.step();
  assert.ok(r.drilledAt(2, 2));
  r.phase = "playing";
  for (let i = 0; i < 70; i++) r.step();
  assert.equal(r.drilledAt(2, 2), undefined);
});
