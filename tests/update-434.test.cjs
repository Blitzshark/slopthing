const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("fs"),
  path = require("path");
const {
  Game,
  DT,
  CELL: C,
  TOWERS,
  DEF,
  highGround,
} = require("../public/core.js");
const { TowerPreview } = require("../public/almanac.js");
const Casting = require("../public/casting.js");
function fixture(level = 6) {
  const p = new TowerPreview("glassblower");
  p.setLevel(level);
  const g = p.game,
    t = p.tower;
  g.enemies = [];
  return { p, g, t };
}
function enemy(g, t, dx = 70, dy = 0, kind = "armored") {
  const e = g.spawn(kind, 0, C * 5);
  e.x = t.x + dx;
  e.y = t.y + dy;
  e.hp = e.maxHp = 1e7;
  e.armor = e.shield = 0;
  e.speed = 0;
  e.skillAt = e.attackAt = e.jamAt = 1e9;
  return e;
}
function snapshot(g) {
  return JSON.parse(JSON.stringify(g.serialize()));
}
test("casting stays in the world, preserves player zoom, and returns precisely to the same framing", () => {
  const scene = { towerId: "t1", remaining: 6, total: 6 },
    tower = { id: "t1", x: 300, y: 500 },
    base = { x: 900, y: 700, z: 0.8 },
    view = { w: 1280, h: 800, usableW: 1080, usableH: 600 };
  assert.deepEqual(Casting.frame(scene, tower, view, base), base);
  scene.remaining = 3;
  const focus = Casting.frame(scene, tower, view, base);
  assert.deepEqual(base, { x: 900, y: 700, z: 0.8 });
  assert.equal(focus.x, 300);
  assert.equal(focus.y, 463);
  assert.ok(focus.z > base.z);
  scene.remaining = 0;
  assert.deepEqual(Casting.frame(scene, tower, view, base), base);
  assert.deepEqual(Casting.frame(null, tower, view, base), base);
  assert.deepEqual(
    Casting.frame(scene, { ...tower, id: "other" }, view, base),
    base,
  );
  const html = fs.readFileSync(
    path.join(__dirname, "../public/index.html"),
    "utf8",
  );
  assert.ok(!html.includes("evolution-cinema"));
  assert.ok(!html.includes("evolution-model"));
});
test("both split views frame the caster safely and the shop preview receives its own zoom", () => {
  const scene = { towerId: "t", total: 6, remaining: 3 },
    t = { id: "t", x: 150, y: 150 };
  for (const v of [
    { w: 600, h: 600, usableW: 430, usableH: 400 },
    { w: 680, h: 360 },
  ]) {
    const base = { x: 500, y: 500, z: 1.05 },
      f = Casting.frame(scene, t, v, base);
    assert.ok(f.z > base.z && f.z <= 3.1);
    assert.ok(Object.values(f).every(Number.isFinite));
    assert.equal(f.x, t.x);
  }
  assert.ok(Casting.pose(scene).reveal === 1);
});
test("Glassblower is one new base card, with hidden and air detection introduced on separate upgrades", () => {
  assert.equal(TOWERS.length, 29);
  assert.ok(DEF.glassblower);
  assert.equal(TOWERS.filter((t) => t.id === "glassblower").length, 1);
  const { g, t } = fixture(1);
  assert.equal(g.stats(t).hidden, false);
  assert.equal(g.stats(t).air, false);
  t.level = 3;
  assert.equal(g.stats(t).hidden, true);
  assert.equal(g.stats(t).air, false);
  t.level = 4;
  assert.equal(g.stats(t).air, true);
  assert.equal(g.maxLevel(t), 6);
});
test("glass beads travel before coating, then allied damage pressurizes a shell into a local burst", () => {
  const { g, t } = fixture(1),
    a = enemy(g, t),
    b = enemy(g, t, 85, 10),
    far = enemy(g, t, 600);
  const hp = a.hp;
  g.fire(t);
  assert.equal(a.hp, hp);
  assert.equal(a.glassShell, undefined);
  assert.equal(t.glassBeads.length, 1);
  g.time = t.glassBeads[0].at;
  g.updateProgression(t, DT);
  assert.ok(a.glassShell);
  assert.ok(a.hp < hp);
  const pressure = a.glassShell.pressure,
    threshold = a.glassShell.threshold,
    before = b.hp;
  assert.ok(pressure > 0 && pressure < threshold);
  g.hit(a, threshold, 0, true);
  assert.equal(a.glassShell, null);
  assert.ok(b.hp < before);
  assert.equal(far.hp, far.maxHp);
  assert.equal(t.glassBursts.length, 1);
});
test("glass shatters cannot chain into other shells and cannot coat hidden or flying enemies too early", () => {
  const { g, t } = fixture(1),
    a = enemy(g, t),
    b = enemy(g, t, 80, 0);
  g.coatGlass(a, t, 50);
  g.coatGlass(b, t, 50);
  const shell = b.glassShell;
  g.hit(a, 1000, 0, true);
  assert.equal(b.glassShell, shell);
  assert.equal(shell.pressure, 0);
  assert.equal(g._glassBurst, false);
  const invisible = enemy(g, t, 60, 0, "stalker"),
    air = enemy(g, t, 40, 0, "air");
  g.enemies = [invisible, air];
  g.fire(t);
  assert.equal(t.glassBeads?.length || 0, 0);
});
test("Crystal Canopy is late, bounded, disrupted by stuns and respects its cooldown", () => {
  const { g, t } = fixture(5),
    e = enemy(g, t);
  assert.equal(g.ability(0, t).ok, false);
  t.level = 6;
  t.abilityReady = 0;
  assert.equal(g.ability(0, t).ok, true);
  assert.equal(t.glassCanopy.until - g.time, 12);
  assert.equal(t.abilityReady - g.time, 50);
  assert.equal(g.ability(0, t).ok, false);
  g.updateProgression(t, DT);
  assert.ok(e.glassShell);
  assert.equal(e.glassShell.damage, g.stats(t).damage * 1.5);
  e.glassShell = null;
  g.time += 2;
  t.stunUntil = g.time + 2;
  g.updateProgression(t, DT);
  assert.equal(e.glassShell, null);
  t.stunUntil = 0;
  g.time = t.glassCanopy.until + 0.1;
  g.updateProgression(t, DT);
  assert.equal(e.glassShell, null);
});
test("expired, sold-source and invulnerable shells never create unwanted bursts", () => {
  const { g, t } = fixture(),
    e = enemy(g, t);
  g.coatGlass(e, t, 100);
  g.time = 7;
  g.hit(e, 1e6, 0, true);
  assert.equal(t.glassBursts, undefined);
  g.coatGlass(e, t, 100);
  e.burrowUntil = g.time + 3;
  const pressure = e.glassShell.pressure;
  g.hit(e, 1e6, 0, true);
  assert.equal(e.glassShell.pressure, pressure);
  g.towers = [];
  g.shatterGlass(e, e.glassShell);
  assert.equal(t.glassBursts, undefined);
});
test("glass resources and delayed hits restore deterministically during 20x combat", () => {
  const g = new Game({
    count: 1,
    seed: 434,
    speed: 20,
    loadouts: [["glassblower", "scout", "cannon", "freezer", "sniper"]],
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
  g.phase = "playing";
  g.wave = 12;
  g.queue = ["crawler"];
  g.nextSpawn = 1e9;
  for (let i = 0; i < 8; i++) {
    const e = g.spawn("armored", 0, C * (4 + i * 0.2));
    e.hp = e.maxHp = 1e8;
    e.speed = 1;
    e.skillAt = e.attackAt = e.jamAt = 1e9;
  }
  g.coatGlass(g.enemies[0], t, g.stats(t).damage);
  g.fire(t);
  const r = Game.restore(snapshot(g));
  assert.ok(r);
  for (let i = 0; i < 30; i++) {
    g.advance(DT);
    r.advance(DT);
  }
  assert.deepEqual(r.serialize(), g.serialize());
  assert.ok((t.glassBeads || []).length <= 8);
  assert.ok((t.glassBursts || []).length <= 16);
  const bad = snapshot(g);
  bad.data.enemies[0].glassShell = {
    sourceId: t.id,
    owner: 0,
    start: 0,
    until: 10,
    pressure: Infinity,
    threshold: 5,
    damage: 1,
    radius: 3,
  };
  assert.equal(Game.restore(bad), null);
});
