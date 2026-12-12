const test = require("node:test"),
  assert = require("node:assert/strict");
const {
  Game,
  TOWERS,
  DEF,
  MAPS,
  CELL: C,
  DT,
  highGround,
  highGroundPlan,
  generateMap,
  position,
} = require("../public/core.js");
const { TowerPreview } = require("../public/almanac.js");
const tick = (g, s) => {
  for (let i = 0; i < Math.ceil(s / DT); i++) g.step();
};
function foe(g, kind = "armored", progress = 5 * C) {
  const e = g.spawn(kind, 0, progress, false);
  e.hp = e.maxHp = 1e7;
  e.armor = 0;
  e.shield = 0;
  e.speed = 0;
  e.burrowUntil = 0;
  return e;
}
function setup(kind = "scout", level = 6) {
  const g = new Game({
    count: 1,
    seed: 418,
    loadouts: [[kind, "mimic", "scout", "freezer", "tesla"]],
  });
  g.arena.highGround = new Set(
    ["sniper", "mortar", "ranger"].includes(kind) ? ["4,7", "5,7"] : [],
  );
  g.cash = 1e8;
  g.setCursor(0, 4, 7);
  const t = g.place(0).tower;
  assert.ok(t, kind);
  t.level = Math.min(level, g.maxLevel(t));
  t.fireAt = 1e9;
  t.abilityReady = 0;
  g.phase = "playing";
  g.wave = 12;
  g.queue = ["crawler"];
  g.nextSpawn = 1e9;
  return { g, t };
}
function copy(g, c = 5, r = 7) {
  g.select(0, 1);
  g.setCursor(0, c, r);
  const result = g.place(0);
  assert.ok(result.ok, result.reason);
  return result.tower;
}
test("cliff shelves are deterministic, usable, and never overlap roads or water across random maps", () => {
  for (let seed = 0; seed < 40; seed++)
    for (let biome = 0; biome < 3; biome++) {
      const a = generateMap(biome, seed),
        b = generateMap(biome, seed);
      assert.deepEqual([...highGroundPlan(a)], [...highGroundPlan(b)]);
      assert.ok(highGroundPlan(a).size >= 12);
      for (const key of highGroundPlan(a)) {
        const [c, r] = key.split(",").map(Number);
        assert.ok(!a.roads.has(key));
        assert.ok(c >= 0 && r >= 0 && c < a.cols && r < a.rows);
      }
    }
});
test("Sniper, Mortar and Ranger require marked high ground; other towers can still use ordinary land", () => {
  for (const kind of ["sniper", "mortar", "ranger"]) {
    const g = new Game({
      count: 1,
      loadouts: [[kind, "scout", "freezer", "tesla", "farm"]],
    });
    g.cash = 1e6;
    const low = [];
    for (let r = 0; r < g.arena.rows; r++)
      for (let c = 0; c < g.arena.cols; c++) {
        g.setCursor(0, c, r);
        const result = g.placement(0);
        if (!result.ok && result.reason.startsWith("High ground"))
          low.push({ c, r });
      }
    assert.ok(low.length);
    g.setCursor(0, low[0].c, low[0].r);
    assert.match(g.place(0).reason, /High ground/);
    g.select(0, 1);
    assert.ok(g.place(0).ok);
    g.select(0, 0);
    const cell = [...highGroundPlan(g.arena)]
      .map((k) => k.split(",").map(Number))
      .find(([c, r]) => !g.towerAt(c, r));
    g.setCursor(0, ...cell);
    assert.ok(g.place(0).ok);
  }
});
test("Mimic copies one adjacent current-tier tower, costs $50, cannot upgrade, and its expiry grants no refund", () => {
  const { g, t } = setup("scout", 6),
    e = foe(g);
  const cash = g.cash,
    m = copy(g);
  assert.equal(g.cash, cash - 50);
  assert.equal(m.kind, t.kind);
  assert.equal(m.level, 6);
  assert.ok(m.mimic);
  assert.equal(g.upgrade(0, m).ok, false);
  assert.ok(!g.abilities(0).includes(m));
  tick(g, 2);
  assert.ok(e.hp < e.maxHp);
  g.phase = "build";
  const left = m.mimicUntil - g.elapsed;
  tick(g, 10);
  assert.equal(m.mimicUntil - g.elapsed, left);
  g.phase = "playing";
  const before = g.cash;
  tick(g, 29);
  assert.ok(!g.towers.includes(m));
  assert.equal(g.cash, before);
  assert.ok(g.mimicFades.some((f) => f.id === m.id));
  tick(g, 2);
  assert.equal(g.mimicFades.length, 0);
});
test("Mimic chooses among adjacent originals, never copies another Mimic, and respects a two-copy cap", () => {
  const { g, t } = setup("scout");
  g.players[0].loadout[2] = "tesla";
  g.select(0, 2);
  g.setCursor(0, 5, 6);
  const tesla = g.place(0).tower;
  assert.ok(tesla);
  tesla.level = 5;
  g.towerRandom = () => 0.999;
  const first = copy(g);
  assert.equal(first.kind, "tesla");
  assert.equal(first.level, 5);
  const second = copy(g, 3, 7);
  assert.equal(second.kind, "scout");
  g.select(0, 1);
  g.setCursor(0, 3, 6);
  assert.match(g.place(0).reason, /limit/);
  g.towers = [first];
  g.setCursor(0, 6, 7);
  assert.match(g.place(0).reason, /beside a tower/);
});
test("Mimic repeats actual passives and automatic abilities across the retained roster without opening player controls", () => {
  for (const d of TOWERS.filter((d) => d.id !== "mimic")) {
    const { g, t } = setup(d.id, d.maxLevel || 6);
    const e = foe(g);
    const m = copy(g);
    tick(g, 3);
    assert.ok(g.towers.includes(m), d.id);
    assert.equal(
      g.airstrikes.length,
      0,
      d.id + " must not take over missile camera",
    );
    assert.equal(
      g.droneOrders.length,
      0,
      d.id + " must not take over targeting",
    );
    assert.ok(Number.isFinite(e.hp), d.id);
    if (d.id === "tesla") assert.ok(m.disabledUntil > g.time);
    if (d.id === "drone") assert.ok(m.droneMissions.some(Boolean));
    if (d.id === "warden") assert.ok(m.abilityReady > g.time);
  }
});
test("automatic Mimic abilities do not confirm a real player drone command", () => {
  const { g, t } = setup("tesla");
  g.players[0].loadout[2] = "drone";
  g.select(0, 2);
  g.setCursor(0, 8, 7);
  const bay = g.place(0).tower;
  bay.level = 6;
  bay.abilityReady = 0;
  foe(g);
  assert.ok(g.ability(0, bay).ok);
  const order = { ...g.droneOrderFor(0) };
  const m = copy(g);
  tick(g, 1);
  assert.ok(m.disabledUntil > g.time);
  assert.equal(g.droneOrderFor(0).sourceId, order.sourceId);
  assert.ok(!bay.droneMissions?.some(Boolean));
});
test("Mimic lifetimes, active weapons and electrocution ghosts restore deterministically; Corsair migrates", () => {
  const { g, t } = setup("tesla");
  const e = foe(g);
  e.hp = 1;
  const m = copy(g);
  m.fireAt = 1e9;
  tick(g, 1);
  assert.ok(g.electrocutions.length);
  const saved = JSON.parse(JSON.stringify(g.serialize())),
    r = Game.restore(saved);
  assert.ok(r);
  g.events = [];
  r.events = [];
  tick(g, 1);
  tick(r, 1);
  assert.deepEqual(r.serialize(), g.serialize());
  const old = JSON.parse(JSON.stringify(saved));
  old.data.towers[0].kind = "corsair";
  old.data.players[0].loadout[0] = "corsair";
  const migrated = Game.restore(old);
  assert.ok(migrated);
  assert.equal(migrated.towers[0].kind, "flame");
  assert.equal(DEF.corsair, undefined);
});
test("Discharge kills and rewards once, retains black-body/skeleton/dust state, and survivors recover", () => {
  const { g, t } = setup("tesla");
  const lethal = foe(g),
    survivor = foe(g);
  lethal.hp = 1;
  const cash = g.cash;
  assert.ok(g.ability(0, t).ok);
  assert.ok(lethal.dead);
  assert.ok(!survivor.dead);
  assert.equal(g.electrocutions.length, 2);
  assert.ok(g.electrocutions.find((f) => f.lethal).actor);
  assert.ok(survivor.electroUntil > g.time);
  const kills = g.kills;
  tick(g, 1);
  assert.equal(g.kills, kills);
  assert.equal(g.cash, cash); // fixture enemies carry no reward.
  tick(g, 2);
  assert.equal(g.electrocutions.length, 0);
  assert.ok(survivor.electroUntil < g.time);
});
test("drones return to the bay continuously, land for rearming, then ease back into home patrol", () => {
  const { g, t } = setup("drone");
  g.dispatchDrones(t, [0], 18 * C, 12 * C);
  const mission = { ...t.droneMissions[0] };
  for (const boundary of [mission.arriveAt, mission.returnAt, mission.homeAt]) {
    g.time = boundary - 0.001;
    const a = g.dronePosition(t, 0);
    g.time = boundary + 0.001;
    g.updateDrone(t);
    const b = g.dronePosition(t, 0);
    assert.ok(
      Math.hypot(a.x - b.x, a.y - b.y) < 2,
      JSON.stringify({ boundary, a, b }),
    );
  }
  assert.equal(g.dronePosition(t, 0).phase, "rearm");
  assert.ok(
    Math.hypot(g.dronePosition(t, 0).x - t.x, g.dronePosition(t, 0).y - t.y) <
      0.01,
  );
  g.time = mission.homeAt + 3.001;
  const a = g.dronePosition(t, 0);
  assert.ok(Math.hypot(a.x - t.x, a.y - t.y) < 0.01);
  g.time += 0.6;
  const b = g.dronePosition(t, 0);
  assert.ok(Math.hypot(b.x - t.x, b.y - t.y) > 10);
});
test("Mirror visits every connected mirror and returns from a distant tail to reach an earlier enemy", () => {
  const { g, t } = setup("mirror", 3);
  const e = foe(g);
  g.players[0].loadout[2] = "mirror";
  g.select(0, 2);
  for (const c of [5, 6, 8]) {
    g.setCursor(0, c, 7);
    assert.ok(g.place(0).ok);
  }
  const route = g.mirrorRoute(t);
  assert.equal(route.nodes.length, 3);
  t.fireAt = 0;
  g.fire(t);
  assert.equal(t.mirrorBeam.nodes.length, 3);
  // A distant tail is still visited, then the chain returns to an in-range endpoint.
  g.setCursor(0, 12, 7);
  assert.ok(g.place(0).ok);
  const rerouted = g.mirrorRoute(t);
  assert.ok(rerouted);
  assert.equal(rerouted.target, e);
  const relayIds = g.towers
    .filter((q) => q !== t && q.kind === "mirror")
    .map((q) => q.id);
  assert.ok(relayIds.every((id) => rerouted.nodes.includes(id)));
  const end = g.towers.find((q) => q.id === rerouted.nodes.at(-1)) || t;
  assert.ok(Math.hypot(end.x - e.x, end.y - e.y) < g.stats(t).range);
  assert.equal(g.stats({ kind: "mirror", level: 1 }).damage, 16);
  assert.equal(g.stats({ kind: "mirror", level: 2 }).damage, 10);
});
test("Boxer barrage lasts about two seconds with lower per-punch damage, and Last Rites persists through its fade", () => {
  const p = new TowerPreview("boxer");
  p.setLevel(6);
  const g = p.game,
    t = p.tower;
  g.enemies = [];
  const e = foe(g);
  g.time = 5;
  t.flurryAt = 5;
  g.updateBoxer(t);
  assert.ok(t.flurryUntil - g.time >= 1.7);
  g.towerRandom = () => 1;
  g.fire(t);
  assert.ok(t.boxerStrike.damage <= g.stats(t).maxDamage * 0.22);
  const r = new TowerPreview("reaper");
  r.setLevel(6);
  r.game.enemies = [];
  const normal = foe(r.game);
  assert.ok(r.useAbility().ok);
  r.game.finishEvolution();
  r.game.time = r.tower.lastRites.dropAt + 0.01;
  r.game.updateReaper(r.tower);
  assert.ok(r.tower.lastRites.dropped);
  const rites = r.tower.lastRites;
  r.game.time = rites.until - 0.01;
  r.game.updateReaper(r.tower);
  assert.equal(r.tower.lastRites, rites);
  r.game.time = rites.until + 0.01;
  r.game.updateReaper(r.tower);
  assert.equal(r.tower.lastRites, null);
});

test("branched mirror placements form a unique chain and never double-count damage", () => {
  const g = new Game({ count: 1 });
  g.phase = "playing";
  g.wave = 12;
  g.queue = ["crawler"];
  g.nextSpawn = 1e9;
  g.towers = [];
  for (const [i, [c, r]] of [
    [15, 15],
    [9, 15],
    [21, 15],
    [15, 9],
    [15, 21],
  ].entries())
    g.towers.push({
      id: "t" + i,
      kind: "mirror",
      owner: 0,
      c,
      r,
      x: (c + 0.5) * C,
      y: (r + 0.5) * C,
      level: 3,
      fireAt: 0,
      stunUntil: 0,
      priority: "first",
    });
  const t = g.towers[0],
    e = foe(g);
  e.x = g.towers.at(-1).x;
  e.y = g.towers.at(-1).y;
  const route = g.mirrorRoute(t);
  assert.ok(route);
  assert.ok(!route.nodes.includes(t.id));
  assert.equal(new Set(route.nodes).size, route.nodes.length);
  for (const m of g.towers.slice(1)) assert.ok(route.nodes.includes(m.id));
  g.fire(t);
  assert.equal(t.mirrorBeam.damage, 30 * (1 + 0.6 * 4));
  const restored = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.ok(restored);
  assert.deepEqual(restored.towers[0].mirrorBeam.nodes, t.mirrorBeam.nodes);
});

test("Mimic's autonomous Warden strike retains real center damage and armor penetration", () => {
  const { g, t } = setup("warden"),
    e = foe(g),
    m = copy(g);
  m.fireAt = 1e9;
  m.abilityReady = 0;
  e.armor = 0.8;
  const hp = e.hp;
  g.updateMimic(m);
  assert.ok(m.mimicMissile);
  const damage = g.stats(m).damage * 120 * 2;
  g.time = m.mimicMissile.at + 0.01;
  g.updateMimic(m);
  assert.ok(Math.abs(hp - e.hp - damage) < 1e-6);
  assert.equal(g.airstrikes.length, 0);
});

test("a recovered mirror immediately rejoins a running beam after its disruption ends", () => {
  const { g, t } = setup("mirror", 3);
  foe(g);
  g.players[0].loadout[2] = "mirror";
  g.select(0, 2);
  g.setCursor(0, 5, 7);
  const relay = g.place(0).tower;
  relay.stunUntil = 10;
  t.fireAt = 0;
  g.fire(t);
  assert.deepEqual(t.mirrorBeam.nodes, []);
  g.time = 10.01;
  g.updateMirror(t);
  assert.ok(t.mirrorBeam.nodes.includes(relay.id));
  assert.ok(t.mirrorBeam.hitAt > g.time);
});
