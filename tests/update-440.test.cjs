const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
const {
  Game,
  DEF,
  TOWERS,
  MODES,
  CELL: C,
  DT,
  position,
} = require("../public/core");
const Campaign = require("../public/campaign"),
  O = require("../public/ordnance"),
  E = require("../public/expedition");
const snapshot = (g) => JSON.parse(JSON.stringify(g.serialize()));
function play(mission = 0, count = 1) {
  const g = new Game({ ...Campaign.options(mission, 440), count });
  g.campaign.scene.time = 1;
  assert.ok(g.skipStory());
  return g;
}
function foe(g, kind = "crawler", back = 3) {
  g.wave = 6;
  const e = g.spawn(kind, 0, g.arena.paths[0].total - C * back);
  e.hp = e.maxHp = 1e6;
  e.shield = e.maxShield = 0;
  e.speed = 0;
  e.attackAt = e.skillAt = e.jamAt = 1e9;
  return e;
}
function install(g, kind, owner = 0) {
  g.cash = 1e7;
  g.players.forEach((p) => (p.cash = 1e7));
  g.baseOffers = [kind];
  assert.equal(g.buyBaseUpgrade(owner, "saw").ok, true);
}
test("Enemy Command and Geode Heart are removed, while unrelated enemy art and modes remain", () => {
  assert.equal(TOWERS.length, 31);
  assert.ok(!DEF["geode-heart"]);
  assert.ok(!MODES.enemy);
  assert.ok(MODES.campaign);
  for (const file of ["invasion.js", "frontier.js"])
    assert.equal(
      fs.existsSync(require("node:path").join(__dirname, "../public", file)),
      false,
    );
  const html = fs.readFileSync(
    require("node:path").join(__dirname, "../public/index.html"),
    "utf8",
  );
  assert.doesNotMatch(
    html,
    /enemy-command|enemy-lobby-help|src="invasion.js"|src="frontier.js"/,
  );
  const art = fs.readFileSync(
    require("node:path").join(__dirname, "../public/frontier-art.js"),
    "utf8",
  );
  assert.match(art, /wardweaver/);
  assert.match(art, /function floor/);
  const bad = snapshot(new Game());
  bad.data.mode = "enemy";
  assert.equal(Game.restore(bad), null);
});
test("legacy Geode placements and copied Geodes refund their owners once; drafts and effects are sanitized", () => {
  for (const shared of [true, false]) {
    const g = new Game({ count: 2, shared, seed: 440 }),
      s = snapshot(g);
    delete s.data.release440Revision;
    s.data.towers = [
      { kind: "geode-heart", id: "removed", spent: 1234, owner: 0 },
      {
        kind: "mimic",
        sourceKind: "geode-heart",
        id: "copy",
        spent: 125,
        owner: 1,
      },
    ];
    s.data.players[0].loadout[0] = "geode-heart";
    s.data.shots.push({ kind: "geode-heart" });
    const r = Game.restore(s);
    assert.ok(r);
    assert.equal(r.towers.length, 0);
    assert.equal(r.shots.length, 0);
    assert.ok(r.players[0].loadout.every((k) => DEF[k]));
    assert.equal(r.balance(0), g.balance(0) + (shared ? 1359 : 1234));
    assert.equal(r.balance(1), g.balance(1) + (shared ? 1359 : 125));
    const rr = Game.restore(snapshot(r));
    assert.equal(rr.balance(0), r.balance(0));
    assert.equal(rr.balance(1), r.balance(1));
  }
});
test("fresh randomized base offers favor four attacks and contain no armor or plating; installed legacy upgrades survive", () => {
  const found = new Set();
  for (let seed = 0; seed < 120; seed++) {
    const g = new Game({ randomized: true, seed });
    g.baseOffers.forEach((k) => found.add(k));
  }
  assert.deepEqual([...found].sort(), E.offered.slice().sort());
  for (const k of ["armor", "reserve", "frostline"]) assert.ok(!found.has(k));
  const g = new Game({ randomized: true, seed: 3 });
  g.baseUpgrades.armor = true;
  g.baseUpgrades.reserve = true;
  g.baseMax = 155;
  g.baseHp = 150;
  g.baseOffers = ["armor", "reserve"];
  const r = Game.restore(snapshot(g));
  assert.ok(r);
  assert.ok(r.baseUpgrades.armor && r.baseUpgrades.reserve);
  assert.equal(r.baseHp, 150);
  assert.ok(r.baseOffers.every((k) => E.offered.includes(k)));
});
test("Siege Mortar is a delayed area impact, not immediate damage, and excludes air and concealed targets", () => {
  const g = new Game({ randomized: true, count: 1, seed: 440 });
  g.phase = "playing";
  const e = foe(g),
    near = foe(g, "armored", 3.5),
    far = foe(g, "crawler", 8),
    air = foe(g, "air", 3),
    hidden = foe(g, "stalker", 3);
  hidden.hidden = true;
  install(g, "mortar");
  g.elapsed = 2;
  g.updateBaseSaws(DT);
  const q = g.baseOrdnance[0];
  assert.equal(q.kind, "mortar");
  assert.equal(e.hp, e.maxHp);
  g.time = q.impactAt + 0.01;
  g.updateBaseSaws(DT);
  assert.equal(e.maxHp - e.hp, 280);
  assert.equal(near.maxHp - near.hp, 280);
  for (const f of [far, air, hidden]) assert.equal(f.hp, f.maxHp);
  g.updateBaseSaws(DT);
  assert.equal(e.maxHp - e.hp, 280);
  g.finishWave();
  assert.equal(g.baseOrdnance.length, 0);
});
test("Rail Battery pierces a line and aircraft but does not hit off-line enemies or fire beyond its nine-tile range", () => {
  const g = new Game({ randomized: true, count: 1, seed: 440 });
  g.phase = "playing";
  const b = position(g.arena, 0, g.arena.paths[0].total),
    near = foe(g),
    air = foe(g, "air"),
    off = foe(g),
    far = foe(g);
  Object.assign(near, { x: b.x - 100, y: b.y });
  Object.assign(air, { x: b.x - 180, y: b.y });
  Object.assign(off, { x: b.x - 100, y: b.y + 65 });
  Object.assign(far, { x: b.x - 500, y: b.y });
  install(g, "arcrail");
  g.elapsed = 2;
  g.updateBaseSaws(DT);
  const q = g.baseOrdnance[0];
  g.time = q.impactAt + 0.01;
  g.updateBaseSaws(DT);
  assert.equal(near.maxHp - near.hp, 210);
  assert.equal(air.maxHp - air.hp, 210);
  assert.equal(off.hp, off.maxHp);
  assert.equal(far.hp, far.maxHp);
  g.baseOrdnance = [];
  g.enemies = [far];
  g.elapsed = 100;
  g.updateBaseSaws(DT);
  assert.equal(g.baseOrdnance.length, 0);
});
test("Flame Gate waits for the base approach, ticks over time, and never persists into preparation", () => {
  const g = new Game({ randomized: true, count: 1 });
  g.phase = "playing";
  const e = foe(g, "crawler", 8);
  install(g, "flamegate");
  g.elapsed = 3;
  g.updateBaseSaws(DT);
  assert.equal(g.baseOrdnance.length, 0);
  e.progress = g.arena.paths[0].total - C * 3;
  Object.assign(e, position(g.arena, 0, e.progress));
  g.updateBaseSaws(DT);
  const q = g.baseOrdnance[0];
  g.time = q.impactAt + 0.01;
  g.updateBaseSaws(DT);
  assert.equal(e.maxHp - e.hp, 95);
  g.updateBaseSaws(DT);
  assert.equal(e.maxHp - e.hp, 95);
  g.time += 0.31;
  g.updateBaseSaws(DT);
  assert.equal(e.maxHp - e.hp, 190);
  g.phase = "build";
  g.updateBaseSaws(DT);
  assert.equal(g.baseOrdnance.length, 0);
});
test("active base ordnance preserves damage timing and ownership across checkpoints at 20x", () => {
  for (const kind of O.kinds) {
    const g = new Game({ randomized: true, count: 2, seed: 440 });
    g.phase = "playing";
    foe(g);
    install(g, kind, 1);
    g.elapsed = 3;
    g.updateBaseSaws(DT);
    g.queue = ["crawler"];
    g.nextSpawn = 1e9;
    const r = Game.restore(snapshot(g));
    assert.ok(r);
    assert.equal(r.baseOrdnance[0].owner, 1);
    g.setSpeed(20);
    r.setSpeed(20);
    for (let i = 0; i < 20; i++) {
      g.advance(0.025);
      r.advance(0.025);
    }
    assert.deepEqual(r.serialize(), g.serialize());
  }
});
test("base ordnance rejects malformed or unbounded saved effects", () => {
  const g = new Game({ randomized: true, count: 1 });
  g.phase = "playing";
  foe(g);
  install(g, "arcrail");
  g.elapsed = 3;
  g.updateBaseSaws(DT);
  for (const patch of [
    { dx: NaN },
    { fromX: Infinity },
    { owner: 2 },
    { damage: -1 },
    { until: 100 },
  ]) {
    const s = snapshot(g);
    Object.assign(s.data.baseOrdnance[0], patch);
    assert.equal(Game.restore(s), null);
  }
  const s = snapshot(g);
  s.data.baseBattery.arcrail = -1;
  assert.equal(Game.restore(s), null);
});
test("campaign missions use distinct themed maps, finite objectives and deterministic enemy escalation", () => {
  const themes = new Set();
  for (let i = 0; i < 4; i++) {
    const g = play(i);
    themes.add(g.arena.theme);
    const restored = Game.restore(snapshot(g));
    assert.ok(restored);
    assert.equal(restored.arena.theme, g.arena.theme);
    assert.deepEqual(restored.arena.paths, g.arena.paths);
    assert.equal(g.layoutId, Campaign.missions[i].layout);
    assert.equal(g.waveLimit(), Campaign.missions[i].waves);
    g.players[0].loadout[0] = "scout";
    g.players[0].slot = 0;
    g.cash = 1e6;
    let placed = false;
    for (let r = 0; r < g.arena.rows && !placed; r++)
      for (let c = 0; c < g.arena.cols && !placed; c++) {
        g.players[0].c = c;
        g.players[0].r = r;
        if (g.placement(0).ok) {
          g.place(0);
          placed = true;
        }
      }
    assert.ok(g.startWave());
    assert.ok(g.queue.length > 5);
    assert.deepEqual(
      g.queue,
      (() => {
        const h = play(i);
        h.towers = g.towers;
        h.startWave();
        return h.queue;
      })(),
    );
    g.wave = g.waveLimit();
    const boss = g.spawn("boss");
    assert.equal(boss.name, Campaign.missions[i].bossName);
    assert.equal(boss.bossType, Campaign.missions[i].boss);
  }
  assert.equal(themes.size, 4);
});
test("animated story scenes freeze combat, use real time independently of 20x, pause by withholding story ticks, and can skip after one second", () => {
  const g = new Game({ mode: "campaign", count: 2, speed: 20 });
  const before = snapshot(g),
    time = g.time;
  assert.equal(g.canStart(), false);
  assert.equal(g.startWave(), false);
  assert.equal(g.skipStory(), false);
  g.advance(0.1);
  g.step(DT);
  assert.equal(g.time, time);
  assert.equal(g.campaign.scene.time, 0);
  for (let i = 0; i < 10; i++) g.advanceStory(0.1);
  assert.ok(g.campaign.scene.time < 1.01);
  assert.equal(g.time, time);
  const r = Game.restore(snapshot(g));
  assert.ok(r);
  assert.deepEqual(r.campaign, g.campaign);
  assert.equal(r.advanceStory(NaN), false);
  g.advanceStory(0.01);
  assert.ok(g.skipStory());
  assert.equal(g.campaign.scene, null);
  assert.equal(g.time, before.data.time);
  const h = new Game({ mode: "campaign" });
  for (let i = 0; i < 121; i++) h.advanceStory(0.1);
  assert.equal(h.campaign.scene, null);
});
test("midpoint and final story beats happen once, stop accelerated stepping immediately, and preserve mission results", () => {
  for (let id = 0; id < 4; id++) {
    const g = play(id);
    g.wave = Math.floor(g.waveLimit() / 2);
    g.finishWave();
    assert.equal(g.campaign.scene.beat, "midpoint");
    assert.equal(g.campaign.midpoint, true);
    const r = Game.restore(snapshot(g));
    assert.ok(r);
    assert.deepEqual(r.campaign, g.campaign);
    r.campaign.scene.time = 1;
    r.skipStory();
    r.wave++;
    r.finishWave();
    assert.equal(r.campaign.scene, null);
    r.wave = r.waveLimit();
    r.finishWave();
    assert.equal(r.phase, "won");
    assert.equal(r.campaign.completed, true);
    assert.equal(r.campaign.scene.beat, "outro");
    assert.ok(Game.restore(snapshot(r)));
    r.campaign.scene.time = 1;
    r.skipStory();
    assert.equal(r.phase, "won");
  }
});
test("campaign unlock ledger is unique and bounded; obsolete and malformed campaign saves cannot resume", () => {
  assert.deepEqual(Campaign.progress([0, 0, "1", -1, 8], 1), [0, 1]);
  assert.deepEqual(Campaign.progress([0], 99), [0]);
  const g = play(2);
  for (const patch of [
    { revision: 0 },
    { mission: 4 },
    { scene: { beat: "bad", time: 0, total: 12 } },
    { scene: { beat: "intro", time: Infinity, total: 12 } },
    { completed: true },
  ]) {
    const s = snapshot(g);
    Object.assign(s.data.campaign, patch);
    assert.equal(Game.restore(s), null);
  }
  const s = snapshot(g);
  s.data.campaign = { id: "last-signal" };
  assert.equal(Game.restore(s), null);
});
test("Event Horizon formation now has a longer staged camera sequence, retains its frozen simulation, and the source includes low-effect lensing", () => {
  const { TowerPreview } = require("../public/almanac"),
    p = new TowerPreview("rift-lantern");
  p.setLevel(6);
  const g = p.game,
    t = p.tower;
  g.enemies = [];
  g.phase = "playing";
  g.wave = 12;
  const e = g.spawn("crawler", 0, C * 5);
  e.x = t.x + 70;
  e.y = t.y;
  e.hp = e.maxHp = 1e8;
  assert.ok(p.useAbility().ok);
  assert.equal(g.evolutionScene.total, 3.8);
  const Casting = require("../public/casting"),
    base = { x: 0, y: 0, z: 1 },
    view = { w: 1000, h: 700 };
  g.evolutionScene.remaining = 3.8 * 0.75;
  const first = Casting.frame(g.evolutionScene, t, view, base);
  g.evolutionScene.remaining = 3.8 * 0.5;
  const second = Casting.frame(g.evolutionScene, t, view, base);
  assert.ok(second.x > first.x);
  assert.deepEqual(base, { x: 0, y: 0, z: 1 });
  const time = g.time;
  g.advance(0.1);
  assert.equal(g.time, time);
  g.finishEvolution();
  assert.ok(t.blackHole);
  assert.ok(!t.holeCharge);
  const art = fs.readFileSync(
    require("node:path").join(__dirname, "../public/aftermath-art.js"),
    "utf8",
  );
  assert.match(art, /function gravityField/);
  assert.match(art, /game\._lowEffects/);
});
