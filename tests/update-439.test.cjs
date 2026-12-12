const test = require("node:test"),
  assert = require("node:assert/strict");
const {
  Game,
  TOWERS,
  DEF,
  CELL: C,
  DT,
  position,
} = require("../public/core.js");
const { TowerPreview } = require("../public/almanac.js");
const Casting = require("../public/casting.js");
const snapshot = (g) => JSON.parse(JSON.stringify(g.serialize()));
function setup(kind, level = 6) {
  const p = new TowerPreview(kind);
  p.setLevel(level);
  const g = p.game,
    t = p.tower;
  g.enemies = [];
  g.phase = "playing";
  g.wave = 12;
  g.queue = ["crawler"];
  g.nextSpawn = 1e9;
  return { p, g, t };
}
function foe(g, t, dx = 60, dy = 0, kind = "armored") {
  const e = g.spawn(kind, 0, 5 * C);
  Object.assign(e, {
    x: t.x + dx,
    y: t.y + dy,
    hp: 1e9,
    maxHp: 1e9,
    shield: 0,
    armor: 0,
    speed: 0,
    attackAt: 1e9,
    skillAt: 1e9,
    jamAt: 1e9,
  });
  if (kind === "boss") e.air = false;
  return e;
}
test("Mantis and Gearspider leave all new drafts; old placements refund once and their loadouts normalize", () => {
  assert.equal(TOWERS.length, 32);
  assert.equal(DEF.mantis, undefined);
  assert.equal(DEF.gearspider, undefined);
  for (const shared of [true, false]) {
    const g = new Game({ count: 2, seed: 439, shared }),
      save = snapshot(g);
    delete save.data.release439Revision;
    save.data.players[0].loadout[0] = "mantis";
    save.data.players[1].loadout[0] = "gearspider";
    save.data.towers = [
      {
        id: "old1",
        kind: "mantis",
        level: 6,
        owner: 0,
        c: 2,
        r: 2,
        x: 120,
        y: 120,
        spent: 900,
      },
      {
        id: "old2",
        kind: "gearspider",
        level: 6,
        owner: 1,
        c: 4,
        r: 2,
        x: 216,
        y: 120,
        spent: 1100,
      },
    ];
    const r = Game.restore(save);
    assert.ok(r);
    assert.equal(r.towers.length, 0);
    assert.equal(r.balance(0), g.balance(0) + (shared ? 2000 : 900));
    assert.equal(r.balance(1), g.balance(1) + (shared ? 2000 : 1100));
    assert.ok(r.players.every((p) => p.loadout.every((k) => DEF[k])));
    assert.equal(Game.restore(snapshot(r)).balance(0), r.balance(0));
  }
  for (let seed = 0; seed < 120; seed++) {
    const g = new Game({ seed, randomized: true });
    assert.ok(
      g.players.every(
        (p) => !p.loadout.some((k) => ["mantis", "gearspider"].includes(k)),
      ),
    );
  }
});
test("old Enemy Command defenses refund removed AI towers into the AI bank and repair the AI deck", () => {
  const g = new Game({ mode: "enemy", count: 1, seed: 439 }),
    s = snapshot(g);
  delete s.data.release439Revision;
  const t = s.data.towers[0];
  t.kind = "mantis";
  t.spent = 800;
  s.data.invasion.pool[2] = "gearspider";
  const bank = s.data.invasion.bank,
    money = g.cash;
  const r = Game.restore(s);
  assert.ok(r);
  assert.equal(r.invasion.bank, bank + 800);
  assert.equal(r.cash, money);
  assert.ok(r.invasion.pool.every((k) => DEF[k]));
  assert.equal(Game.restore(snapshot(r)).invasion.bank, r.invasion.bank);
});
test("Grave Cleave is an impact-timed three-swing combo; the finisher hits a wider cone with strictly finite melee reach", () => {
  const { g, t } = setup("reaper"),
    e = foe(g, t),
    wide = foe(g, t, 20, 70),
    behind = foe(g, t, -60),
    far = foe(g, t, 600),
    s = g.stats(t),
    hp = e.hp;
  for (let step = 0; step < 3; step++) {
    g.fire(t);
    assert.equal(t.graveStrike.step, step);
    const before = e.hp;
    g.time = t.graveStrike.at - 0.01;
    g.updateReaper(t);
    assert.equal(e.hp, before);
    g.time += 0.02;
    g.updateReaper(t);
    assert.ok(e.hp < before);
    if (step < 2) assert.equal(wide.hp, hp);
    g.time = t.graveStrike.until + 0.01;
    g.updateReaper(t);
  }
  assert.ok(Math.abs(hp - e.hp - s.damage * 3.55) < 1e-5);
  assert.ok(wide.hp < hp);
  assert.equal(behind.hp, hp);
  assert.equal(far.hp, hp);
  assert.equal(g.shots.length, 0);
  assert.equal(t.cleaveNext, 0);
});
test("a disrupted melee strike does no damage, and a long idle gap resets the three-hit sequence", () => {
  const { g, t } = setup("reaper"),
    e = foe(g, t);
  g.fire(t);
  t.stunUntil = 1;
  g.time = 0.3;
  g.updateReaper(t);
  assert.equal(e.hp, e.maxHp);
  assert.equal(t.graveStrike, null);
  t.stunUntil = 0;
  g.time = 10;
  g.fire(t);
  assert.equal(t.graveStrike.step, 0);
});
test("Last Rites freezes formation, binds without hard-stunning bosses, lands once and never creates the old rift", () => {
  const { g, t, p } = setup("reaper"),
    e = foe(g, t),
    near = foe(g, t, 70, 10),
    boss = foe(g, t, 75, 0, "boss"),
    far = foe(g, t, 600),
    hp = e.hp;
  assert.equal(p.useAbility().ok, true);
  assert.equal(g.evolutionScene.kind, "last-rites");
  const time = g.time;
  g.advance(0.5);
  assert.equal(g.time, time);
  assert.equal(e.hp, hp);
  g.finishEvolution();
  const q = t.lastRites;
  g.time = q.dropAt - 0.1;
  g.updateReaper(t);
  assert.equal(e.hp, hp);
  assert.ok(near.slow < 1);
  assert.equal(boss.stunUntil, 0);
  g.fire(t);
  assert.equal(t.graveStrike, null);
  g.time = q.dropAt + 0.01;
  g.updateReaper(t);
  assert.ok(e.hp < hp && near.hp < hp && boss.hp < hp);
  assert.equal(far.hp, hp);
  assert.equal(g.chasms.length, 0);
  const after = e.hp;
  g.updateReaper(t);
  assert.equal(e.hp, after);
  g.enemies = [];
  g.queue = [];
  g.finishWave();
  assert.equal(t.lastRites, q);
  assert.ok(q.visualOnly);
});
test("Necromancer retains soul slashes and its domain, with automatic evolution after Reaper progress", () => {
  const { g, t } = setup("reaper");
  foe(g, t);
  g._previewUnlimitedAbilities = false;
  t.minionKills = 50;
  assert.ok(g.canEvolve(0, t));
  g.evolve(0, t);
  g.finishEvolution();
  assert.ok(t.necromancer);
  g.fire(t);
  assert.ok(t.soulCharge);
  assert.equal(t.graveStrike, null);
  t.abilityReady = 0;
  assert.ok(g.ability(0, t).ok);
  assert.equal(g.evolutionScene.kind, "domain");
  g.finishEvolution();
  assert.ok(g.necroDomain);
});
test("Event Horizon forms at the target during a frozen mini sequence and keeps the requested saved camera unchanged", () => {
  const { g, t, p } = setup("rift-lantern"),
    e = foe(g, t, 90, 0);
  assert.ok(p.useAbility().ok);
  const scene = g.evolutionScene;
  assert.equal(scene.kind, "singularity");
  assert.equal(t.holeCharge.x, e.x);
  const base = { x: 0, y: 0, z: 1 },
    view = { w: 1000, h: 800, usableW: 900, usableH: 650 };
  scene.remaining = scene.total * 0.5;
  const frame = Casting.frame(scene, t, view, base);
  assert.equal(frame.x, e.x);
  assert.deepEqual(base, { x: 0, y: 0, z: 1 });
  const before = g.time;
  g.advance(0.8);
  assert.equal(g.time, before);
  const r = Game.restore(snapshot(g));
  assert.ok(r);
  r.finishEvolution();
  assert.ok(r.towers[0].blackHole);
  assert.equal(r.evolutionScene, null);
});
test("gravity pulls ordinary enemies smoothly, resists bosses, never rewinds path progress and remains stable through another stun", () => {
  const { g, t, p } = setup("rift-lantern");
  const e = foe(g, t),
    boss = foe(g, t, 70, 0, "boss");
  e.progress = 5 * C;
  boss.progress = 5.1 * C;
  Object.assign(e, position(g.arena, 0, e.progress));
  Object.assign(boss, position(g.arena, 0, boss.progress));
  e.speed = boss.speed = 40;
  g.enemies = [e, boss];
  assert.ok(p.useAbility().ok);
  g.finishEvolution();
  const q = t.blackHole;
  e.hp = boss.hp = 1e9;
  const before = e.progress;
  for (let i = 0; i < 60; i++) g.step(DT);
  assert.equal(e.progress, before);
  assert.ok(boss.progress > 5.1 * C);
  assert.ok(e.gravityActive);
  assert.ok(Math.hypot(e.gravityX, e.gravityY) <= q.radius);
  e.stunUntil = g.time + 2;
  for (let i = 0; i < 60; i++) g.step(DT);
  assert.ok(Math.hypot(e.gravityX, e.gravityY) <= q.radius);
  assert.ok(e.x >= q.x - q.radius && e.x <= q.x + q.radius);
  t.blackHole = null;
  e.stunUntil = 0;
  for (let i = 0; i < 90; i++) g.step(DT);
  assert.ok(Math.abs(e.gravityX) + Math.abs(e.gravityY) < 0.1);
});
test("black-hole collapse deals its large local hit exactly once and subsequent waves receive only fading artwork", () => {
  const { g, t, p } = setup("rift-lantern"),
    e = foe(g, t),
    far = foe(g, t, 1000);
  p.useAbility();
  g.finishEvolution();
  const q = t.blackHole,
    hp = e.hp;
  g.time = q.collapseAt + 0.01;
  g.updateBlackHole(t);
  assert.ok(Math.abs(hp - e.hp - q.damage * 16) < 1e-5);
  assert.equal(far.hp, far.maxHp);
  const after = e.hp;
  g.updateBlackHole(t);
  assert.equal(e.hp, after);
  g.enemies = [];
  g.queue = [];
  g.finishWave();
  assert.ok(q.visualOnly);
  const next = foe(g, t);
  g.time += 0.1;
  g.updateBlackHole(t);
  assert.equal(next.hp, next.maxHp);
});
test("new cast and effect state survives checkpoints, while malformed timers, geometry and counters are rejected", () => {
  for (const kind of ["reaper", "rift-lantern"]) {
    const { g, t, p } = setup(kind);
    foe(g, t);
    p.useAbility();
    let r = Game.restore(snapshot(g));
    assert.ok(r);
    assert.equal(r.evolutionScene.kind, g.evolutionScene.kind);
    g.finishEvolution();
    r = Game.restore(snapshot(g));
    assert.ok(r);
    for (const damage of [
      (s) => {
        const q = s.data.towers[0].lastRites || s.data.towers[0].blackHole;
        q.until = 1e9;
      },
      (s) => (s.data.towers[0].cleaveNext = 7),
      (s) => (s.data.enemies[0].gravityX = Infinity),
    ]) {
      const bad = snapshot(g);
      damage(bad);
      assert.equal(Game.restore(bad), null);
    }
  }
});
test("Wrecking Ball alternates physical sweeps and triggers one Groundbreaker on each third successful swing", () => {
  const { g, t } = setup("wrecking-ball"),
    e = foe(g, t, 65),
    far = foe(g, t, 1000),
    directions = [];
  for (let n = 0; n < 3; n++) {
    g.beginWreck(t, e);
    directions.push(t.swing.direction);
    for (let i = 0; i < 70; i++) {
      g.time += 0.02;
      g.updateCurio(t, 0.02);
    }
    assert.equal(t.wreckHits, n + 1);
    if (n < 2) assert.equal(t.groundbreaker, undefined);
  }
  assert.deepEqual(directions, [1, -1, 1]);
  assert.ok(t.groundbreaker);
  assert.ok(e.hp < e.maxHp);
  assert.equal(far.hp, far.maxHp);
  assert.ok(e.wreckPushReady > 0);
  assert.equal(g.abilityUnlocked(t), false);
  const r = Game.restore(snapshot(g));
  assert.ok(r);
  assert.equal(r.towers[0].wreckHits, 3);
});
test("missed sweeps never earn a Groundbreaker charge", () => {
  const { g, t } = setup("wrecking-ball"),
    e = foe(g, t, 65);
  g.beginWreck(t, e);
  e.x = t.x + 1000;
  for (let i = 0; i < 80; i++) {
    g.time += 0.02;
    g.updateCurio(t, 0.02);
  }
  assert.equal(t.wreckHits, undefined);
  assert.equal(t.groundbreaker, undefined);
});
test("both new abilities resume deterministically at 20x on real map geometry", () => {
  for (const kind of ["reaper", "rift-lantern"]) {
    const g = new Game({
      count: 1,
      seed: 439,
      speed: 20,
      loadouts: [[kind, "scout", "sniper", "cannon", "farm"]],
    });
    g.cash = 1e9;
    const cell = g.arena.paths[0].cells[6],
      center = { x: (cell.c + 0.5) * C, y: (cell.r + 0.5) * C },
      sites = [];
    for (let r = 0; r < g.arena.rows; r++)
      for (let c = 0; c < g.arena.cols; c++) {
        g.setCursor(0, c, r);
        if (g.placement(0).ok)
          sites.push({
            c,
            r,
            d: Math.hypot((c + 0.5) * C - center.x, (r + 0.5) * C - center.y),
          });
      }
    sites.sort((a, b) => a.d - b.d);
    g.setCursor(0, sites[0].c, sites[0].r);
    const t = g.place(0).tower;
    t.level = 6;
    t.abilityReady = 0;
    g.phase = "playing";
    g.wave = 12;
    g.queue = ["crawler"];
    g.nextSpawn = 1e9;
    for (let i = 0; i < 5; i++) {
      const e = g.spawn("armored", 0, C * (6 + i * 0.1));
      e.hp = e.maxHp = 1e9;
      e.speed = 10;
      e.attackAt = e.skillAt = e.jamAt = 1e9;
    }
    assert.ok(g.ability(0, t).ok);
    g.finishEvolution();
    g.advance(DT);
    const r = Game.restore(snapshot(g));
    assert.ok(r);
    g.events = [];
    for (let i = 0; i < 30; i++) {
      g.advance(DT);
      r.advance(DT);
    }
    assert.deepEqual(r.serialize(), g.serialize());
  }
});
