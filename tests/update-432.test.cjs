const test = require("node:test"),
  assert = require("node:assert/strict");
const {
  Game,
  DEF,
  TOWERS,
  CELL: C,
  DT,
  position,
} = require("../public/core.js");
const P = require("../public/progression.js"),
  { TowerPreview } = require("../public/almanac.js");
function fixture(kind, level = 6) {
  const p = new TowerPreview(kind);
  p.setLevel(level);
  const g = p.game,
    t = p.tower;
  g.enemies = [];
  g.phase = "playing";
  g.wave = 12;
  g.queue = ["crawler"];
  g.nextSpawn = 1e9;
  t.fireAt = 0;
  return { p, g, t };
}
function enemy(g, kind = "armored", progress = C * 5) {
  const e = g.spawn(kind, 0, progress);
  e.hp = e.maxHp = 1e7;
  e.speed = 0;
  e.armor = 0;
  e.shield = 0;
  e.jamAt = e.attackAt = e.skillAt = 1e9;
  return e;
}
test("eleven removals leave 29 towers and refund all removed placements only once without changing drafts into invalid cards", () => {
  assert.equal(TOWERS.length, 29);
  assert.equal(P.removed.length, 11);
  for (const kind of P.removed) assert.equal(DEF[kind], undefined);
  for (const shared of [true, false]) {
    const g = new Game({ count: 2, shared, randomized: true, seed: 432 });
    const s = JSON.parse(JSON.stringify(g.serialize()));
    delete s.data.release432Revision;
    s.data.towers = P.removed.map((kind, i) => ({
      kind,
      id: "retired" + i,
      level: 6,
      owner: i % 2,
      spent: 100,
      c: i,
      r: 2,
      x: i * C,
      y: 2 * C,
    }));
    s.data.players[0].loadout = P.removed.slice(0, 5);
    const r = Game.restore(s);
    assert.ok(r);
    assert.equal(r.towers.length, 0);
    assert.ok(r.players[0].loadout.every((k) => DEF[k]));
    assert.equal(r.balance(0) - g.balance(0), shared ? 1100 : 600);
    assert.equal(
      Game.restore(JSON.parse(JSON.stringify(r.serialize()))).balance(0),
      r.balance(0),
    );
  }
});
test("Ranger traps and direct abilities cannot target the far end of the map or chain beyond tower reach", () => {
  const { g, t } = fixture("ranger");
  const far = enemy(g, "armored", C * 15);
  t.abilityReady = 0;
  assert.equal(g.ability(0, t).ok, false);
  assert.equal(g.bearTraps.length, 0);
  far.dead = true;
  enemy(g);
  assert.equal(g.ability(0, t).ok, true);
  assert.ok(g.bearTraps.length > 0);
  for (const q of g.bearTraps)
    assert.ok(Math.hypot(q.x - t.x, q.y - t.y) <= g.stats(t).range);
  assert.equal(g.throwBearTrap(t, 0, C * 15), null);
});
test("Mirror charges segments sequentially; additional relays increase damage, latency and connected coverage", () => {
  let previousDelay = 0;
  for (const count of [0, 1, 2, 3]) {
    const { g, t } = fixture("mirror", 3);
    g.towers = g.towers.slice(0, 1);
    const e = enemy(g);
    g.players[0].slot = 0;
    for (const c of [6, 10, 14].slice(0, count)) {
      g.setCursor(0, c, 1);
      assert.ok(g.place(0).ok);
    }
    g.fire(t);
    const b = t.mirrorBeam;
    assert.ok(b);
    assert.equal(b.nodes.length, count);
    assert.ok(b.hitAt - b.start > previousDelay);
    previousDelay = b.hitAt - b.start;
    assert.equal(b.damage, g.stats(t).damage * (1 + 0.6 * count));
    for (let i = 0; i < b.segmentAt.length; i++) {
      assert.ok(b.segmentEnd[i] > b.segmentAt[i]);
      if (i) assert.ok(b.segmentAt[i] >= b.segmentEnd[i - 1]);
    }
    g.time = b.hitAt - 0.001;
    g.updateMirror(t);
    assert.equal(e.hp, e.maxHp);
    g.time = b.hitAt;
    g.updateMirror(t);
    assert.ok(e.hp < e.maxHp);
  }
});
test("disconnected mirrors cannot grant global range, and a connected chain reaches beyond the main cannon", () => {
  const { g, t } = fixture("mirror", 3);
  g.towers = g.towers.slice(0, 1);
  g.players[0].slot = 0;
  for (const c of [6, 10, 14]) {
    g.setCursor(0, c, 1);
    g.place(0);
  }
  const far = enemy(g, "armored", C * 14);
  g.fire(t);
  assert.ok(t.mirrorBeam);
  assert.equal(t.mirrorBeam.target, far.id);
  g.towers = g.towers.slice(0, 1);
  t.mirrorBeam = null;
  t.fireAt = 0;
  g.fire(t);
  assert.equal(t.mirrorBeam, null);
});
test("Boxer flurry hits multiple targets rapidly and KO stuns only ordinary enemies for 3–5 seconds", () => {
  const { g, t } = fixture("boxer");
  const a = enemy(g),
    b = enemy(g, "crawler", C * 5.1),
    boss = enemy(g, "boss", C * 5.2),
    mini = enemy(g, "bulwark", C * 5.3);
  for (const e of g.enemies) {
    e.x = t.x + 30;
    e.y = t.y;
  }
  t.flurryLeft = 5;
  g.fireBoxer(t);
  assert.ok(t.fireAt - g.time <= 0.046);
  g.time = t.boxerStrike.at;
  g.updateBoxer(t);
  assert.ok(a.hp < a.maxHp && b.hp < b.maxHp);
  t.koAt = 0;
  g.updateProgression(t, DT);
  for (const e of [a, b])
    assert.ok(e.koUntil - g.time >= 3 && e.koUntil - g.time <= 5);
  assert.ok(!boss.koUntil && !mini.koUntil);
});
test("Stag applies a real bleeding impale and Bear adds a damaging maul while animals move against traffic", () => {
  for (const vehicle of ["stag", "bear"]) {
    const { g, t } = fixture("ranger");
    const e = enemy(g);
    const p = g.spawnReinforcement(t, g.stats(t), 0, vehicle, 0, e.progress);
    p.contactAt = 0;
    const hp = e.hp;
    g.updateDevices(0);
    assert.ok(e.hp < hp);
    assert.ok(p.speed < 0);
    if (vehicle === "stag") {
      assert.ok(e.animalBleedUntil > g.time);
      const before = e.hp;
      g.updateEnemy(e, 0.2);
      assert.ok(e.hp < before);
    } else assert.equal(e.mauledAt, g.time);
  }
});
test("base upgrade offers refresh after each fifth wave and preserve purchased upgrades and tower hands", () => {
  const g = new Game({ count: 1, randomized: true, seed: 432 });
  g.cash = 1e6;
  const hand = g.players[0].loadout.slice(),
    old = g.baseOffers.slice();
  assert.ok(g.buyBaseUpgrade(0, "saw").ok);
  const purchased = old[0];
  g.wave = 4;
  g.finishWave();
  assert.deepEqual(g.baseOffers, old);
  g.wave = 5;
  g.finishWave();
  assert.ok(!g.baseOffers.includes(purchased));
  assert.ok(g.baseUpgrades[purchased]);
  assert.deepEqual(g.players[0].loadout, hand);
  const r = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.ok(r);
  assert.deepEqual(r.baseOffers, g.baseOffers);
});
test("Photocopier is stronger and faster but cannot fire without ink, which refills and resumes across saves", () => {
  const { g, t } = fixture("photocopier", 1);
  enemy(g);
  assert.equal(DEF.photocopier.damage, 90);
  assert.equal(DEF.photocopier.rate, 0.9);
  t.ink = 1;
  g.fire(t);
  assert.equal(t.ink, 0);
  const casts = t.collectionCasts.length;
  g.fire(t);
  assert.ok(t.inkRefillUntil > g.time);
  assert.equal(t.collectionCasts.length, casts);
  const r = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.ok(r);
  const rt = r.towers[0];
  r.time = rt.inkRefillUntil;
  r.updateProgression(rt, DT);
  assert.equal(rt.ink, r.inkCapacity(rt));
});
test("high-level hives deal local passive damage and Queen consumes every hive for a bounded massive attack", () => {
  const { g, t } = fixture("beekeeper");
  const e = enemy(g);
  t.hiveAt = 0;
  g.updateProgression(t, DT);
  assert.ok(t.hives.length === 1);
  t.hives[0].x = e.x;
  t.hives[0].y = e.y;
  t.hives[0].pulseAt = 0;
  const hp = e.hp;
  g.updateProgression(t, DT);
  assert.ok(e.hp < hp);
  t.abilityReady = 0;
  assert.ok(g.ability(0, t).ok);
  assert.equal(t.hives.length, 0);
  assert.ok(t.queen);
  g.time = t.queen.emerge;
  const old = e.hp;
  g.updateProgression(t, 1);
  assert.ok(e.hp < old);
  assert.ok(Game.restore(JSON.parse(JSON.stringify(g.serialize()))));
});
test("high-level magnet rarely lifts and instantly destroys an ordinary enemy, never a boss or miniboss", () => {
  const { g, t } = fixture("scrap-magnet");
  const e = enemy(g, "husk"),
    boss = enemy(g, "boss"),
    mini = enemy(g, "bulwark");
  t.enemyMagnetAt = 0;
  g.updateProgression(t, DT);
  assert.equal(t.magnetToss.id, e.id);
  assert.ok(!e.dead);
  g.time = t.magnetToss.at;
  g.updateProgression(t, DT);
  assert.ok(e.dead);
  assert.ok(!boss.dead && !mini.dead);
  assert.ok(t.enemyMagnetAt > g.time + 20);
  const r = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.ok(r);
});
test("Necromancer needs an equipped max-level Reaper with 50 real minion kills, freezes combat during evolution, and restores the scene", () => {
  const { g, t } = fixture("reaper");
  g.evolutionEquipped[0] = true;
  g._previewUnlimitedAbilities = false;
  t.minionKills = 49;
  t.towerKills = 49;
  assert.equal(g.evolve(0, t).ok, false);
  const e = enemy(g);
  g.hit(e, e.hp + 1, 0, true, t, true);
  assert.equal(t.towerKills, 50);
  assert.equal(t.minionKills, 50);
  assert.ok(g.evolve(0, t).ok);
  const time = g.time;
  assert.equal(g.advance(0.1), 0);
  g.step(DT);
  assert.equal(g.time, time);
  const r = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.ok(r);
  assert.ok(r.evolutionScene);
  r.finishEvolution();
  const rt = r.towers[0];
  assert.ok(rt.necromancer);
  r.wave = 1;
  assert.equal(r.abilityUnlocked(rt), true);
  assert.ok(r.stats(rt).damage > g.stats(t).damage * 2);
  assert.equal(r.canEvolve(0, rt), false);
});
test("evolved Reaper attacks and summons a capped local undead army instead of gaining infinite reach", () => {
  const { g, t } = fixture("reaper");
  t.necromancer = true;
  enemy(g);
  g.spawnUndead(t, 20);
  assert.equal(g.devices.filter((p) => p.necro).length, 8);
  g.fire(t);
  assert.ok(t.soulCharge);
  assert.equal(g.shots.length, 0);
  for (const p of g.devices) {
    assert.ok(p.leash <= g.stats(t).range);
    p.x = p.leashX + p.leash + 1;
  }
  g.time += 2;
  g.updateDevices(DT);
  assert.equal(g.devices.length, 0);
});
test("new persistent resource, hive and evolution states reject malformed saves", () => {
  const { g, t } = fixture("beekeeper");
  t.hives = [{ x: 1, y: 1, start: 0, pulseAt: 0 }];
  const saved = JSON.parse(JSON.stringify(g.serialize()));
  saved.data.towers[0].hives.push(
    ...Array(5).fill(saved.data.towers[0].hives[0]),
  );
  assert.equal(Game.restore(saved), null);
  const d = new Game().serialize();
  d.data.evolutionScene = { towerId: "t1", remaining: Infinity };
  assert.equal(Game.restore(d), null);
});

test("older saves discard remote Ranger traps while preserving valid local ones", () => {
  const { g, t } = fixture("ranger");
  enemy(g);
  const trap = g.throwBearTrap(t, 0, C * 5);
  assert.ok(trap);
  const s = JSON.parse(JSON.stringify(g.serialize()));
  delete s.data.release432Revision;
  s.data.bearTraps.push({
    ...trap,
    id: "old-remote",
    x: t.x + C * 30,
    progress: C * 30,
  });
  const r = Game.restore(s);
  assert.ok(r);
  assert.equal(r.bearTraps.length, 1);
  assert.equal(r.bearTraps[0].id, trap.id);
});
test("resources, hives, enemy throws and an evolved army remain bounded and deterministic during sustained 20x play", () => {
  const g = new Game({ count: 1, seed: 432, speed: 20 });
  g.cash = 1e9;
  g.phase = "playing";
  g.wave = 12;
  g.queue = ["crawler"];
  g.nextSpawn = 1e9;
  g.baseHp = g.baseMax = 1e9;
  for (const kind of ["photocopier", "beekeeper", "scrap-magnet", "reaper"]) {
    g.players[0].loadout[0] = kind;
    g.players[0].slot = 0;
    let done = false;
    for (let r = 0; r < g.arena.rows && !done; r++)
      for (let c = 0; c < g.arena.cols; c++) {
        g.setCursor(0, c, r);
        if (!g.placement(0).ok) continue;
        if (
          !g.arena.paths[0].cells.some((p) => Math.hypot(p.c - c, p.r - r) < 2)
        )
          continue;
        const t = g.place(0).tower;
        t.level = 6;
        if (kind === "reaper") t.necromancer = true;
        done = true;
        break;
      }
    assert.ok(done);
  }
  for (let i = 0; i < 20; i++) {
    const e = g.spawn("armored", 0, i * C * 0.6);
    e.hp = e.maxHp = 1e9;
    e.attackAt = e.skillAt = e.jamAt = 1e9;
    e.speed = 1;
  }
  for (let i = 0; i < 40; i++) g.advance(DT);
  const r = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.ok(r);
  g.events = [];
  for (let i = 0; i < 30; i++) {
    g.advance(DT);
    r.advance(DT);
  }
  assert.deepEqual(r.serialize(), g.serialize());
  assert.ok(g.devices.length <= 32);
  for (const t of g.towers) {
    assert.ok(P.validState(t));
    assert.ok((t.hives?.length || 0) <= 4);
  }
});

test("older Reaper harvest counts carry into the new personal kill counter", () => {
  const { g, t } = fixture("reaper");
  t.harvested = 30;
  delete t.towerKills;
  g.evolutionEquipped[0] = true;
  const e = enemy(g);
  g.hit(e, e.hp + 1, 0, true, t, true);
  assert.equal(t.towerKills, 31);
  assert.ok(g.canEvolve(0, t));
});
