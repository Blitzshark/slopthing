const test = require("node:test");
const assert = require("node:assert/strict");
const { Game, CELL: C, DT, position } = require("../public/core.js");
const { TowerPreview } = require("../public/almanac.js");
function setup(evolved = true) {
  const p = new TowerPreview("reaper");
  p.setLevel(6);
  const g = p.game,
    t = p.tower;
  g.enemies = [];
  g.evolutionEquipped[0] = true;
  g._previewUnlimitedAbilities = false;
  g.baseHp = 50;
  g.baseMax = 200;
  if (evolved) g.completeNecromancer(t);
  return { g, t, p };
}
function enemy(g, t, dx = 70, dy = 0, kind = "armored") {
  const e = g.spawn(kind, 0, C * 5);
  e.x = t.x + dx;
  e.y = t.y + dy;
  e.hp = e.maxHp = 1e8;
  e.shield = e.armor = 0;
  e.speed = 0;
  e.skillAt = e.attackAt = e.jamAt = 1e9;
  return e;
}
function snapshot(g) {
  return JSON.parse(JSON.stringify(g.serialize()));
}
test("only 50 ordinary Reaper kills unlock evolution, while the character demo needs zero", () => {
  const { g, t } = setup(false);
  t.minionKills = 49;
  t.towerKills = 200;
  assert.equal(g.canEvolve(0, t), false);
  for (const kind of ["boss", "bulwark"]) {
    const e = enemy(g, t, 70, 0, kind);
    g.hit(e, 1e10, 0, true, t, true);
  }
  assert.equal(t.minionKills, 49);
  const e = enemy(g, t);
  g.hit(e, 1e10, 0, true, t, true);
  assert.equal(t.minionKills, 50);
  assert.equal(g.canEvolve(0, t), true);
  assert.equal(g.evolve(0, t).ok, true);
  assert.equal(g.evolutionScene.total, 6);
  const before = g.time;
  g.advance(1);
  g.step(DT);
  assert.equal(g.time, before);
  const r = Game.restore(snapshot(g));
  assert.ok(r);
  r.finishEvolution();
  assert.equal(r.towers[0].necromancer, true);
  assert.equal(g.previewNecromancer(t).ok, false);
  const p = new TowerPreview("reaper");
  assert.equal(p.game.previewNecromancer(p.tower).ok, true);
  assert.equal(p.tower.minionKills, 0);
  assert.equal(p.tower.level, 6);
});
test("charged local cone slashes hit multiple targets, slow and exponentially absorb damage without healing", () => {
  const { g, t } = setup();
  const a = enemy(g, t),
    b = enemy(g, t, 80, 30),
    behind = enemy(g, t, -100),
    far = enemy(g, t, 1500);
  const hp = a.hp;
  g.fire(t);
  assert.ok(t.soulCharge);
  assert.equal(a.hp, hp);
  g.time = t.soulCharge.at;
  g.updateSoulSlash(t, DT);
  assert.ok(a.hp < hp && b.hp < hp);
  assert.equal(behind.hp, hp);
  assert.equal(far.hp, hp);
  assert.equal(t.soulMultiplier, 2.25);
  assert.ok(a.slowUntil > g.time);
  assert.equal(g.baseHp, 50);
  t.soulMultiplier = 50;
  const old = a.hp;
  g.fire(t);
  const damage = t.soulCharge.damage;
  g.time = t.soulCharge.at;
  g.updateSoulSlash(t, DT);
  assert.ok(Math.abs(old - a.hp - damage * 50) < 1e-6);
  assert.equal(t.soulMultiplier, 1);
  a.hp = b.hp = 1;
  g.fire(t);
  g.time = t.soulCharge.at;
  g.updateSoulSlash(t, DT);
  assert.ok(a.dead && b.dead);
  assert.equal(g.baseHp, 50);
  assert.ok(t.minionKills >= 2);
});
test("interrupted or missed soul slashes never gain power, and charged attacks survive checkpoints", () => {
  const { g, t } = setup();
  const e = enemy(g, t);
  g.fire(t);
  const r = Game.restore(snapshot(g));
  assert.ok(r);
  assert.deepEqual(r.towers[0].soulCharge, t.soulCharge);
  t.stunUntil = g.time + 1;
  g.updateSoulSlash(t, DT);
  assert.equal(t.soulCharge, null);
  assert.equal(t.soulMultiplier, 1);
  t.stunUntil = 0;
  g.fire(t);
  e.x = t.x - 100;
  g.time = t.soulCharge.at;
  g.updateSoulSlash(t, DT);
  assert.equal(t.soulMultiplier, 1);
  assert.equal(t.soulSlash.hits, 0);
});
test("domain casting freezes combat; domain covers the map without changing routes and buffs only adjacent towers", () => {
  const { g, t } = setup();
  enemy(g, t);
  const path = JSON.stringify(g.arena.paths),
    road = [...g.arena.roads];
  const ally = {
    ...t,
    id: "near",
    kind: "scout",
    necromancer: false,
    x: t.x + C,
    level: 3,
  };
  const far = { ...ally, id: "far", x: t.x + 10 * C };
  g.towers.push(ally, far);
  const base = g.stats(ally).damage,
    farDamage = g.stats(far).damage;
  assert.equal(g.ability(0, t).ok, true);
  const clock = g.time;
  g.step(DT);
  assert.equal(g.time, clock);
  const r = Game.restore(snapshot(g));
  assert.ok(r);
  assert.equal(r.evolutionScene.kind, "domain");
  g.finishEvolution();
  const d = g.necroDomain;
  assert.equal(d.until - d.start, 30);
  for (const [x, y] of [
    [0, 0],
    [0, g.arena.h],
    [g.arena.w, 0],
    [g.arena.w, g.arena.h],
  ])
    assert.ok(Math.hypot(x - d.x, y - d.y) < d.radius);
  assert.equal(g.stats(ally).damage, base * 1.35);
  assert.equal(g.stats(far).damage, farDamage);
  assert.equal(g.beginNecroDomain(0, t).ok, false);
  const e = g.enemies[0];
  g.launch(ally, e, g.stats(ally));
  assert.ok(g.shots.at(-1).demonic);
  assert.equal(JSON.stringify(g.arena.paths), path);
  assert.deepEqual([...g.arena.roads], road);
  g.time = d.until;
  g.updateNecroDomain(DT);
  assert.equal(g.necroDomain, null);
  assert.equal(g.stats(ally).damage, base);
});
test("temporary monster towers and distinct base-spawned demons stay bounded and clean up after 30 combat seconds", () => {
  const { g, t } = setup();
  const e = g.spawn("armored", 0, C * 5);
  e.hp = e.maxHp = 1e9;
  e.armor = 0;
  e.speed = 0;
  g.activateNecroDomain(t);
  const d = g.necroDomain,
    kinds = new Set();
  for (let i = 0; i < 450; i++) {
    g.time += 0.05;
    g.updateNecroDomain(0.05);
    g.updateDevices(0.05);
    for (const p of g.devices) {
      kinds.add(p.demonKind);
      assert.ok(p.speed < 0);
      assert.ok(p.progress <= g.arena.paths[0].total);
      assert.ok(p.until <= d.until);
    }
    assert.ok(d.monsters.length <= 8);
    assert.ok(g.devices.length <= 32);
    for (const m of d.monsters) {
      assert.ok(m.until - m.start >= 10 && m.until - m.start <= 15);
      const c = Math.floor(m.x / C),
        r = Math.floor(m.y / C);
      assert.ok(!g.arena.roads.has(c + "," + r));
      assert.ok(!g.towerAt(c, r));
    }
  }
  assert.deepEqual([...kinds].sort(), ["brute", "imp", "wraith"]);
  assert.ok(e.hp < e.maxHp);
  const r = Game.restore(snapshot(g));
  assert.ok(r);
  assert.deepEqual(r.necroDomain, d);
  const until = d.until;
  g.phase = "build";
  g.time += 1;
  g.updateNecroDomain(1);
  assert.equal(d.until, until + 1);
  g.phase = "playing";
  g.time = d.until;
  g.updateNecroDomain(DT);
  assert.equal(g.devices.filter((p) => p.demonKind).length, 0);
  assert.equal(g.necroDomain, null);
});
test("active domains and minions restore deterministically at 20x, malformed states are rejected", () => {
  const g = new Game({
    count: 1,
    seed: 433,
    speed: 20,
    loadouts: [["reaper", "scout", "freezer", "cannon", "sniper"]],
  });
  g.cash = 1e9;
  let t;
  for (let r = 0; r < g.arena.rows && !t; r++)
    for (let c = 0; c < g.arena.cols; c++) {
      g.setCursor(0, c, r);
      if (g.placement(0).ok) {
        t = g.place(0).tower;
        break;
      }
    }
  t.level = 6;
  g.completeNecromancer(t);
  g.phase = "playing";
  g.wave = 12;
  g.queue = ["crawler"];
  g.nextSpawn = 1e9;
  const e = g.spawn("armored", 0, C * 5);
  e.hp = e.maxHp = 1e9;
  e.speed = 1;
  e.attackAt = e.skillAt = e.jamAt = 1e9;
  g.activateNecroDomain(t);
  for (let i = 0; i < 10; i++) g.advance(DT);
  const r = Game.restore(snapshot(g));
  assert.ok(r);
  g.events = [];
  for (let i = 0; i < 15; i++) {
    g.advance(DT);
    r.advance(DT);
  }
  assert.deepEqual(r.serialize(), g.serialize());
  for (const mutate of [
    (s) => (s.data.towers[0].soulMultiplier = 51),
    (s) => (s.data.towers[0].minionKills = -1),
    (s) => (s.data.necroDomain.until += 100),
    (s) => s.data.necroDomain.monsters.push({ x: NaN }),
  ]) {
    const s = snapshot(g);
    mutate(s);
    assert.equal(Game.restore(s), null);
  }
});
