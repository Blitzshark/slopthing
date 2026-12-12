const test = require("node:test"),
  assert = require("node:assert/strict");
const { Game, DEF, TOWERS, CELL: C, DT } = require("../public/core.js");
const { TowerPreview } = require("../public/almanac.js");
const F = require("../public/finale.js");
function fixture(regent = false) {
  const p = new TowerPreview("gargoyle");
  p.setLevel(6);
  const g = p.game,
    t = p.tower;
  g.enemies = [];
  g.phase = "playing";
  g.wave = 12;
  g.queue = ["crawler"];
  g.nextSpawn = 1e9;
  if (regent) g.completeRegent(t);
  return { p, g, t };
}
function enemy(g, t, dx = 60, dy = 0, kind = "armored") {
  const e = g.spawn(kind, 0, C * 5);
  e.x = t.x + dx;
  e.y = t.y + dy;
  e.hp = e.maxHp = 1e8;
  e.armor = e.shield = 0;
  e.speed = 0;
  e.attackAt = e.skillAt = e.jamAt = 1e9;
  return e;
}
const save = (g) => JSON.parse(JSON.stringify(g.serialize()));
test("both removed classes leave the pool and their placements refund exactly once for shared and separate wallets", () => {
  assert.equal(TOWERS.length, 32);
  assert.equal(DEF.dreamcatcher, undefined);
  assert.equal(DEF.ferrofluid, undefined);
  for (const shared of [true, false]) {
    const g = new Game({ count: 2, seed: 436, shared }),
      s = save(g);
    delete s.data.release436Revision;
    s.data.players[0].loadout[0] = "dreamcatcher";
    s.data.players[1].loadout[0] = "ferrofluid";
    s.data.towers = [
      {
        id: "d",
        kind: "dreamcatcher",
        level: 6,
        owner: 0,
        x: 100,
        y: 100,
        c: 2,
        r: 2,
        spent: 900,
      },
      {
        id: "f",
        kind: "ferrofluid",
        level: 6,
        owner: 1,
        x: 200,
        y: 100,
        c: 4,
        r: 2,
        spent: 1500,
      },
    ];
    const r = Game.restore(s);
    assert.ok(r);
    assert.equal(r.towers.length, 0);
    assert.equal(r.balance(0), g.balance(0) + (shared ? 2400 : 900));
    assert.equal(r.balance(1), g.balance(1) + (shared ? 2400 : 1500));
    assert.ok(r.players.every((p) => p.loadout.every((k) => DEF[k])));
    assert.equal(Game.restore(save(r)).balance(0), r.balance(0));
  }
});
test("old Dreamcatcher sleep and wake bonuses are cleaned without clearing unrelated stuns", () => {
  const { g, t } = fixture();
  const e = enemy(g, t),
    other = enemy(g, t, 80);
  e.dreamSleepUntil = e.stunUntil = g.time + 1;
  e.dreamWake = { sourceId: "removed", until: g.time + 3 };
  other.stunUntil = g.time + 5;
  other.dreamSleepUntil = g.time + 1;
  const s = save(g);
  delete s.data.release436Revision;
  const r = Game.restore(s);
  assert.ok(r);
  assert.equal(r.enemies[0].stunUntil, g.time);
  assert.equal(r.enemies[0].dreamWake, undefined);
  assert.equal(r.enemies[1].stunUntil, g.time + 5);
});
test("four stone-covered wings release separately, then the shell peels away to reveal the existing Regent", () => {
  const phases = [0.23, 0.38, 0.53, 0.68];
  phases.forEach((p, i) => {
    const q = F.transformationPose(p);
    assert.ok(q.wings[i] > 0 && q.wings[i] < 1);
    for (let j = 0; j < i; j++) assert.equal(q.wings[j], 1);
    for (let j = i + 1; j < 4; j++) assert.equal(q.wings[j], 0);
    assert.equal(q.body, 0);
  });
  const first = F.transformationPose(0),
    last = F.transformationPose(1);
  assert.deepEqual(first.wings, [0, 0, 0, 0]);
  assert.equal(first.stone, 1);
  assert.deepEqual(last.wings, [1, 1, 1, 1]);
  assert.equal(last.body, 1);
  assert.equal(last.stone, 0);
  assert.equal(last.crown, 1);
  assert.equal(F.transformationPose(0.5).cracks > 0, true);
});
test("the base active is a petrifying cone, not the passive dive, and leaves targets outside its cone untouched", () => {
  const { g, t } = fixture();
  g._previewUnlimitedAbilities = false;
  const a = enemy(g, t, 80),
    b = enemy(g, t, 85, 20),
    back = enemy(g, t, -60),
    far = enemy(g, t, 1000),
    boss = enemy(g, t, 110, 0, "boss");
  const hp = a.hp;
  assert.equal(g.ability(0, t).ok, true);
  assert.ok(t.stoneGaze);
  assert.ok(!t.dive);
  assert.equal(a.hp, hp);
  g.time = t.stoneGaze.releaseAt;
  g.updateFinale(t, DT);
  assert.ok(a.hp < hp && b.hp < b.maxHp);
  assert.equal(back.hp, back.maxHp);
  assert.equal(far.hp, far.maxHp);
  assert.ok(a.petrifiedUntil > g.time && a.fearUntil > g.time && a.stunUntil <= g.time);
  assert.ok(!(boss.stunUntil > g.time));
  assert.equal(t.diveHits || 0, 0);
  assert.equal(g.ability(0, t).ok, false);
});
test("stuns interrupt Petrifying Gaze, and passive dives resume only after the channel ends", () => {
  const { g, t } = fixture();
  enemy(g, t);
  t.diveAt = 0;
  g.ability(0, t);
  g.updateFinale(t, DT);
  assert.ok(!t.dive);
  t.stunUntil = g.time + 1;
  g.updateFinale(t, DT);
  assert.equal(t.stoneGaze, null);
  t.stunUntil = 0;
  g.updateFinale(t, DT);
  assert.ok(t.dive);
});
test("Obsidian Verdict freezes the charge, then summons four blades and a larger finisher with staged damage", () => {
  const { g, t } = fixture(true);
  g._previewUnlimitedAbilities = false;
  const a = enemy(g, t, 100),
    far = enemy(g, t, 1200);
  const hp = a.hp;
  assert.equal(g.ability(0, t).ok, true);
  assert.equal(g.evolutionScene.kind, "verdict");
  assert.equal(t.verdictCharging, true);
  assert.ok(!t.dive);
  const clock = g.time;
  g.advance(0.2);
  g.step(DT);
  assert.equal(g.time, clock);
  assert.equal(a.hp, hp);
  const restored = Game.restore(save(g));
  assert.ok(restored);
  assert.equal(restored.evolutionScene.kind, "verdict");
  g.finishEvolution();
  assert.ok(t.verdict);
  assert.equal(t.verdict.blades.length, 5);
  assert.equal(t.verdict.blades.filter((q) => q.final).length, 1);
  assert.equal(t.verdictCharging, false);
  assert.equal(t.castPose, undefined);
  const blades = t.verdict.blades;
  g.time = blades[0].at - 0.01;
  g.updateFinale(t, DT);
  assert.equal(a.hp, hp);
  g.time = blades[0].at;
  g.updateFinale(t, DT);
  assert.ok(a.hp < hp);
  assert.equal(blades[1].hit, false);
  const before = a.hp;
  g.time = blades[4].at;
  g.updateFinale(t, DT);
  assert.ok(a.hp < before);
  assert.equal(blades[4].hit, true);
  assert.equal(far.hp, far.maxHp);
  assert.ok(!t.dive);
  assert.equal(t.diveHits || 0, 0);
  assert.ok(t.finaleBursts.some((b) => b.type === "verdict"));
  assert.equal(g.ability(0, t).ok, false);
});
test("resolved blades hit once, remain local and do not turn into dives when their caster is jammed", () => {
  const { g, t } = fixture(true);
  const e = enemy(g, t, 80);
  g.ability(0, t);
  g.finishEvolution();
  t.stunUntil = 100;
  g.time = t.verdict.blades[0].at;
  g.updateFinale(t, DT);
  const hp = e.hp;
  g.updateFinale(t, DT);
  assert.equal(e.hp, hp);
  assert.ok(!t.dive);
  g.time = t.verdict.until + 0.1;
  g.updateFinale(t, DT);
  assert.equal(t.verdict, null);
});
test("gaze, Verdict and transformation state survive saving; malformed blade arrays and timers are rejected", () => {
  for (const regent of [false, true]) {
    const { g, t } = fixture(regent);
    enemy(g, t);
    g.ability(0, t);
    if (regent) g.finishEvolution();
    const r = Game.restore(save(g));
    assert.ok(r);
    assert.deepEqual(r.towers[0].stoneGaze, t.stoneGaze);
    assert.deepEqual(r.towers[0].verdict, t.verdict);
    const bad = save(g);
    if (regent)
      bad.data.towers[0].verdict.blades.push(
        ...Array(6).fill(bad.data.towers[0].verdict.blades[0]),
      );
    else bad.data.towers[0].stoneGaze.range = Infinity;
    assert.equal(Game.restore(bad), null);
  }
});
test("the evolution still needs equipment, max level and 50 petrified enemies, while the shop preview is unrestricted", () => {
  const { g, t } = fixture();
  g._previewUnlimitedAbilities = false;
  g.regentEquipped[0] = true;
  t.petrifiedCount = 49;
  assert.equal(g.evolve(0, t).ok, false);
  t.petrifiedCount = 50;
  assert.equal(g.evolve(0, t).ok, true);
  assert.equal(g.evolutionScene.total, 6);
  const r = Game.restore(save(g));
  assert.ok(r);
  r.finishEvolution();
  assert.equal(r.towers[0].regent, true);
  const p = new TowerPreview("gargoyle");
  assert.equal(p.game.previewRegent(p.tower, true).ok, true);
  assert.equal(p.tower.diveHits, 0);
  assert.equal(p.game.evolutionScene.kind, "regent");
});
test("active Verdict persists visually without further combat damage when the wave ends", () => {
  const { g, t } = fixture(true);
  enemy(g, t);
  g.ability(0, t);
  g.finishEvolution();
  g.enemies = [];
  g.queue = [];
  g.finishWave();
  assert.equal(g.phase, "build");
  assert.equal(t.verdict.visualOnly, true);
  assert.equal(t.dive, null);
  assert.ok(Game.restore(save(g)));
});

test("both new actives resume deterministically at 20x on a real battlefield", () => {
  for (const regent of [false, true]) {
    const g = new Game({
      count: 1,
      seed: 436,
      speed: 20,
      loadouts: [["gargoyle", "scout", "sniper", "cannon", "farm"]],
    });
    g.cash = 1e9;
    const cell = g.arena.paths[0].cells[5],
      x = (cell.c + 0.5) * C,
      y = (cell.r + 0.5) * C,
      sites = [];
    for (let r = 0; r < g.arena.rows; r++)
      for (let c = 0; c < g.arena.cols; c++) {
        g.setCursor(0, c, r);
        if (g.placement(0).ok)
          sites.push({
            c,
            r,
            dist: Math.hypot((c + 0.5) * C - x, (r + 0.5) * C - y),
          });
      }
    sites.sort((a, b) => a.dist - b.dist);
    g.setCursor(0, sites[0].c, sites[0].r);
    const t = g.place(0).tower;
    t.level = 6;
    t.abilityReady=0;
    if (regent) g.completeRegent(t);
    g.phase = "playing";
    g.wave = 12;
    g.queue = ["crawler"];
    g.nextSpawn = 1e9;
    for (let i = 0; i < 6; i++) {
      const e = g.spawn("armored", 0, C * (5 + i * 0.12));
      e.hp = e.maxHp = 1e9;
      e.speed = 1;
      e.attackAt = e.skillAt = e.jamAt = 1e9;
    }
    assert.equal(g.ability(0, t).ok, true);
    if (regent) g.finishEvolution();
    for (let i = 0; i < 3; i++) g.advance(DT);
    const r = Game.restore(save(g));
    assert.ok(r);
    g.events = [];
    for (let i = 0; i < 30; i++) {
      g.advance(DT);
      r.advance(DT);
    }
    assert.deepEqual(r.serialize(), g.serialize());
  }
});
