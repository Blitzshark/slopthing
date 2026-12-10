const test = require("node:test"),
  assert = require("node:assert/strict");
const {
  Game,
  DEF,
  TOWERS,
  CELL: C,
  highGroundPlan,
  HIGH_TOWERS,
  water,
} = require("../public/core.js");
const { TowerPreview } = require("../public/almanac.js");
const { draft } = require("../public/expedition.js");
test("both new towers join the fixed initial draft pool and have real preview upgrades", () => {
  for (const kind of ["vacuum-works", "jack-in-the-box"]) {
    assert.ok(DEF[kind]);
    const p = new TowerPreview(kind);
    assert.ok(p.tower);
    assert.ok(p.setLevel(6));
    assert.equal(p.game.abilityUnlocked(p.tower), false);
    const seeds = Array.from({ length: 200 }, (_, s) => draft(TOWERS, s, 0, 0));
    assert.ok(seeds.some((ids) => ids.includes(kind)));
  }
});
test("Vacuum catches only a nearby, live airborne projectile and respects capacity and recovery", () => {
  const p = new TowerPreview("vacuum-works"),
    g = p.game,
    t = p.tower;
  const shot = (id, form = "shell", distance = 20) => ({
    id,
    form,
    fromX: t.x + distance,
    fromY: t.y,
    toX: t.x,
    toY: t.y,
    born: g.time,
    at: g.time + 1,
    r: 20,
  });
  g.bossShots = [shot(1, "quake"), shot(2, "shell", C * 15), shot(3)];
  g.updateFun(t);
  assert.equal(t.vacuumCharges, 1);
  assert.deepEqual(
    g.bossShots.map((s) => s.id),
    [1, 2],
  );
  g.bossShots.push(shot(4));
  g.updateFun(t);
  assert.equal(t.vacuumCharges, 1);
  g.time = t.vacuumCatchAt;
  g.bossShots = [shot(5)];
  g.updateFun(t);
  assert.equal(t.vacuumCharges, 2);
  g.time = t.vacuumCatchAt;
  g.bossShots = [shot(6)];
  g.updateFun(t);
  assert.equal(t.vacuumCharges, 3);
  g.time = t.vacuumCatchAt;
  g.bossShots = [shot(7)];
  g.updateFun(t);
  assert.equal(g.bossShots.length, 1);
  assert.ok(Game.restore(JSON.parse(JSON.stringify(g.serialize()))));
});
test("Vacuum spends its pressure charges once for a stronger finite-range shot", () => {
  const p = new TowerPreview("vacuum-works"),
    g = p.game,
    t = p.tower;
  t.vacuumCharges = 3;
  g.fire(t);
  const boosted = g.shots.at(-1);
  assert.ok(boosted);
  assert.equal(t.vacuumCharges, 0);
  g.fire(t);
  const ordinary = g.shots.at(-1);
  assert.ok(Math.abs(boosted.damage / ordinary.damage - 2.95) < 1e-9);
  g.enemies = [];
  g.fire(t);
  assert.equal(g.shots.at(-1), ordinary);
});
test("Jack winds up before impact, adds a mastery encore, and preserves a live cast in a save", () => {
  const p = new TowerPreview("jack-in-the-box");
  p.setLevel(6);
  const g = p.game,
    t = p.tower;
  for (const e of g.enemies) {
    e.hp = e.maxHp = 1e6;
    e.speed = 0;
  }
  g.fire(t);
  assert.ok(t.funWindup);
  const q = t.funWindup;
  assert.ok(g.enemies.every((e) => e.hp === e.maxHp));
  const saved = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.ok(saved);
  assert.deepEqual(saved.towers[0].funWindup, q);
  g.time = q.at;
  g.updateFun(t);
  assert.ok(g.enemies.some((e) => e.hp < e.maxHp));
  assert.ok(t.funWindup.echo);
  assert.equal(t.funWindup.damage, q.damage * 0.5);
  g.time = t.funWindup.at;
  g.updateFun(t);
  assert.equal(t.funWindup, null);
  assert.equal(t.funPops.length, 2);
});
test("Jack is ground only; a disruption cancels a windup and invalid casts are rejected", () => {
  const p = new TowerPreview("jack-in-the-box"),
    g = p.game,
    t = p.tower;
  g.fire(t);
  t.stunUntil = g.time + 1;
  g.updateFun(t);
  assert.equal(t.funWindup, null);
  g.enemies = g.enemies.filter((e) => e.kind === "boss");
  for (const e of g.enemies) e.air = true;
  t.stunUntil = 0;
  g.fire(t);
  assert.equal(t.funWindup, null);
  const save = JSON.parse(JSON.stringify(g.serialize()));
  save.data.towers[0].funWindup = {
    x: 0,
    y: 0,
    at: 1,
    start: 0,
    r: Infinity,
    damage: 10,
  };
  assert.equal(Game.restore(save), null);
});
test("every ground tower rejects high ground and every high-ground tower rejects ordinary land", () => {
  for (const def of TOWERS.filter((d) => d.id !== "mimic")) {
    const g = new Game({ count: 1, seed: 431 });
    g.cash = 1e7;
    g.players[0].loadout[0] = def.id;
    const high = [...highGroundPlan(g.arena)][0].split(",").map(Number),
      wantsHigh = HIGH_TOWERS.has(def.id);
    g.setCursor(0, ...high);
    assert.equal(g.placement(0).ok, wantsHigh, def.id);
    let low;
    for (let r = 0; r < g.arena.rows && !low; r++)
      for (let c = 0; c < g.arena.cols; c++)
        if (
          !g.arena.roads.has(c + "," + r) &&
          !water(g.arena, c, r) &&
          !highGroundPlan(g.arena).has(c + "," + r)
        ) {
          low = [c, r];
          break;
        }
    g.setCursor(0, ...low);
    assert.equal(g.placement(0).ok, !wantsHigh, def.id);
  }
});
test("Mimic can only copy adjacent towers whose terrain requirement matches its placement", () => {
  const g = new Game({ count: 1, seed: 431 });
  g.cash = 1e7;
  g.arena.highGround = new Set(["4,7", "5,7"]);
  g.players[0].loadout = ["sniper", "scout", "mimic", "freezer", "tesla"];
  g.setCursor(0, 4, 7);
  assert.equal(g.place(0).ok, true);
  g.select(0, 1);
  g.setCursor(0, 4, 8);
  assert.equal(g.place(0).ok, true);
  assert.deepEqual(
    g.mimicCandidates(5, 7).map((t) => t.kind),
    ["sniper"],
  );
  assert.deepEqual(
    g.mimicCandidates(5, 8).map((t) => t.kind),
    ["scout"],
  );
  g.select(0, 2);
  g.setCursor(0, 5, 7);
  assert.equal(g.place(0).tower.kind, "sniper");
  g.setCursor(0, 5, 8);
  assert.equal(g.place(0).tower.kind, "scout");
});
