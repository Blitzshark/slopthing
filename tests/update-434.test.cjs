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
test("removed Glassblower saves refund placements once and clear obsolete shells", () => {
  const g = new Game({ count: 1, seed: 435 });
  const s = snapshot(g);
  delete s.data.release435Revision;
  s.data.towers.push({
    id: "retired",
    kind: "glassblower",
    level: 6,
    owner: 0,
    c: 5,
    r: 2,
    x: 264,
    y: 120,
    spent: 1234,
  });
  s.data.players[0].loadout[0] = "glassblower";
  const r = Game.restore(s);
  assert.ok(r);
  assert.equal(DEF.glassblower, undefined);
  assert.equal(r.towers.length, 0);
  assert.equal(r.balance(0), g.balance(0) + 1234);
  assert.ok(r.players[0].loadout.every((k) => DEF[k]));
  assert.equal(Game.restore(snapshot(r)).balance(0), r.balance(0));
});
