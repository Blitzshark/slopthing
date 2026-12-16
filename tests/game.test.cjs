"use strict";
const test = require("node:test"),
  assert = require("node:assert/strict");
const G = require("../public/survival.js"),
  D = require("../public/island-data.js"),
  W = require("../public/island-world.js"),
  F = require("../public/data.js");
const game = () => new G.Game(G.fresh(42));
const ticks = (g, seconds, input = {}) => {
  for (let n = 0; n < Math.ceil(seconds * 60); n++) g.step(G.STEP, input);
};
function at(g, x, z, y = W.ground(x, z)) {
  Object.assign(g.player, { x, z, y, vy: 0 });
}
function face(g, x, z) {
  g.player.yaw = Math.atan2(g.player.x - x, g.player.z - z);
  g.player.pitch = 0;
}
function rich(g) {
  for (const id of Object.keys(g.p.inventory)) g.p.inventory[id] = 500;
}
function site(g, kind) {
  for (let x = 44; x < 65; x++)
    for (let z = 45; z < 61; z++) {
      at(g, x, z);
      if (g.canBuild(kind, x + 3, z).ok) return { x: x + 3, z };
    }
  throw Error("No site found");
}
test("three-island world is deterministic, towns and starting beach are navigable, wildlife stays underwater", () => {
  const a = W.makeWorld(42),
    b = W.makeWorld(42);
  assert.deepEqual(a, b);
  assert.ok(a.resources.length > 50);
  assert.equal(a.towns.length, 2);
  assert.ok(a.buildings.length >= 10);
  assert.ok(W.terrain(0, 0) > 5);
  assert.ok(W.terrain(133, -80) > 2);
  assert.ok(W.terrain(-125, -96) > 0);
  assert.ok(W.terrain(180, 160) < -5);
  assert.ok(!W.obstacle(a, 52, 52));
  for (const q of a.wildlife) assert.ok(q.y < 0, q.id);
  const path = W.navPath(a, { x: 25, z: 34 }, { x: 44, z: 29 });
  assert.ok(path.length > 0);
  for (const q of path) assert.equal(W.obstacle(a, q.x, q.z, 0.42), false);
  const p = { x: 13, y: W.ground(13, 20), z: 20 };
  W.move(a, p, 5, 0, {}, 40);
  assert.ok(!W.obstacle(a, p.x, p.z, 0.34));
});
test("movement is time-based, sprint uses stamina, crouching slows movement and fixed-step clamps long stalls", () => {
  const a = game(),
    b = game();
  at(a, 0, 0);
  at(b, 0, 0);
  a.player.yaw = b.player.yaw = 0;
  ticks(a, 1, { z: 1 });
  ticks(b, 1, { z: 1, crouch: true });
  assert.ok(Math.abs(a.player.z) > Math.abs(b.player.z));
  const c = game();
  at(c, 0, 0);
  ticks(c, 1, { z: 1, sprint: true });
  assert.ok(c.player.stamina < 100);
  ticks(c, 2);
  assert.equal(c.player.stamina, 100);
  assert.ok(c.advance(10) <= 8);
  assert.ok(Number.isFinite(c.player.y));
});
test("survival air drains only while submerged, refills at surface, eating restores needs, rescue preserves supplies", () => {
  const g = game();
  g.animals = [];
  at(g, 100, 60, -5);
  const air = g.player.air;
  ticks(g, 2);
  assert.ok(g.player.air < air - 1.9);
  at(g, 100, 60, -1);
  ticks(g, 2);
  assert.equal(g.player.air, g.maxAir);
  g.player.food = g.player.water = 30;
  assert.ok(g.eat("coconut"));
  assert.equal(g.player.food, 43);
  assert.equal(g.player.water, 46);
  assert.ok(!g.eat("metal"));
  const wood = g.p.inventory.wood;
  g.player.health = 1;
  g.hurt(10);
  assert.equal(g.player.health, 100);
  assert.equal(g.p.inventory.wood, wood);
  assert.equal(g.p.coins, 60);
});
test("resources require the right tool and real timed swings; gathering pays the first goal once", () => {
  const g = game(),
    q = g.world.resources.find((q) => q.id === "starter0");
  at(g, q.x + 2, q.z);
  face(g, q.x, q.z);
  const n = g.p.inventory.wood;
  for (let i = 0; i < 3; i++) {
    g.primary();
    ticks(g, 0.7);
  }
  assert.equal(g.p.inventory.wood, n + 3);
  assert.ok(g.p.removed[q.id] > g.p.time);
  assert.ok(!g.p.resourceHits[q.id]);
  const rock = g.world.resources.find((q) => q.id === "starter2");
  at(g, rock.x + 2, rock.z);
  face(g, rock.x, rock.z);
  g.primary();
  ticks(g, 0.7);
  assert.equal(g.p.resourceHits[rock.id], undefined);
  g.select(1);
  for (let i = 0; i < 3; i++) {
    g.primary();
    ticks(g, 0.7);
  }
  assert.equal(g.p.inventory.stone, 5);
  assert.equal(g.p.claimed.includes("gather"), false);
  g.add({ wood: 1 });
  g.checkQuests();
  assert.ok(g.p.claimed.includes("gather"));
  const coins = g.p.coins;
  g.checkQuests();
  assert.equal(g.p.coins, coins);
});
test("building is validated before spending, shelters set home, garden and collector production are timed", () => {
  const g = game();
  rich(g);
  assert.equal(g.canBuild("shelter", 29, 27).ok, false);
  at(g, 100, 60);
  assert.equal(g.canBuild("shelter", 100, 60).ok, false);
  const q = site(g, "shelter"),
    wood = g.p.inventory.wood;
  assert.ok(g.build("shelter", q.x, q.z).ok);
  assert.equal(g.p.inventory.wood, wood - 12);
  assert.equal(g.p.home.x, q.x);
  assert.equal(g.build("shelter", q.x, q.z).ok, false);
  const s = site(g, "garden");
  assert.ok(g.build("garden", s.x, s.z).ok);
  const garden = g.p.buildings.at(-1);
  assert.ok(garden.readyAt > g.p.time);
  at(g, s.x + 2, s.z);
  face(g, s.x, s.z);
  const veg = g.p.inventory.vegetable;
  g.interact();
  assert.equal(g.p.inventory.vegetable, veg);
  g.p.time = garden.readyAt + 1;
  g.interact();
  assert.equal(g.p.inventory.vegetable, veg + 4);
  const t = site(g, "catcher");
  assert.ok(g.build("catcher", t.x, t.z).ok);
  const catcher = g.p.buildings.at(-1);
  g.startEvent("rain");
  assert.equal(catcher.readyAt, g.p.time + 15);
});
test("crafting is atomic, gun unlocks fill a magazine, upgrades cap and cooking needs a fire", () => {
  const g = game(),
    before = structuredClone(g.p.inventory);
  assert.equal(g.craft("speargun").ok, false);
  assert.deepEqual(g.p.inventory, before);
  rich(g);
  assert.ok(g.craft("speargun").ok);
  assert.ok(g.p.equipment.includes("speargun"));
  assert.equal(g.p.mags.speargun, 5);
  const after = structuredClone(g.p.inventory);
  assert.equal(g.craft("speargun").ok, false);
  assert.deepEqual(g.p.inventory, after);
  const tank = D.recipes.find((r) => r.upgrade === "tank");
  assert.ok(g.craft(tank.id).ok);
  assert.ok(g.craft(tank.id).ok);
  assert.equal(g.craft(tank.id).ok, false);
  assert.equal(g.maxAir, 165);
  assert.equal(g.craft("cooked").ok, false);
  assert.ok(g.craft("cooked", "fire").ok);
});
test("guns produce finite visible projectiles, use ammunition, respect terrain and cannot shoot through houses or trees", () => {
  const g = game();
  rich(g);
  g.craft("speargun");
  at(g, 100, 60, -4);
  g.animals = [];
  g.player.yaw = 0;
  g.primary();
  assert.equal(g.projectiles.length, 1);
  assert.equal(g.p.mags.speargun, 4);
  assert.equal(g.projectiles[0].type, "speargun");
  ticks(g, 2);
  assert.equal(g.projectiles.length, 0);
  g.p.mags.speargun = 0;
  g.p.inventory.spears = 3;
  assert.ok(g.reload());
  g.p.inventory.spears = 1;
  ticks(g, 1.7);
  assert.equal(g.p.mags.speargun, 1);
  assert.equal(g.p.inventory.spears, 0);
  const w = g.world,
    b = w.buildings.find((b) => b.model === "house");
  assert.ok(
    W.lineBlocked(
      w,
      { x: b.x - 9, y: b.y + 1, z: b.z },
      { x: b.x + 9, y: b.y + 1, z: b.z },
    ),
  );
  const q = w.resources.find((q) => q.id === "starter0");
  const a = { x: q.x - 2, y: q.y + 1, z: q.z },
    c = { x: q.x + 2, y: q.y + 1, z: q.z };
  assert.ok(W.lineBlocked(w, a, c, [], {}, 40));
  assert.ok(!W.lineBlocked(w, a, c, [], { [q.id]: 100 }, 40));
  g.craft("rifle");
  g.primary();
  assert.equal(g.projectiles.length, 0);
  assert.ok(g.events.some((e) => e.text?.includes("Keep the rifle dry")));
});
test("harpoons hit sharks and underwater salvage can be collected only once", () => {
  const g = game();
  rich(g);
  g.craft("speargun");
  at(g, 100, 60, -4);
  g.player.yaw = 0;
  g.player.pitch = 0;
  g.animals = [
    {
      id: "test",
      kind: "shark",
      x: 100,
      y: -2.45,
      z: 56,
      homeX: 100,
      homeZ: 56,
      hp: 20,
      maxHp: 85,
      phase: "patrol",
      attackAt: 1000,
      phaseUntil: 1000,
      angle: 0,
    },
  ];
  g.primary();
  ticks(g, 0.15);
  assert.ok(g.animals[0].hp <= 0);
  const q = g.world.loot.find((q) => q.id === "wreck1");
  g.animals = [];
  at(g, q.x + 1.5, q.z, q.y - 0.5);
  face(g, q.x, q.z);
  const n = g.p.inventory.scrap;
  assert.equal(g.interactTarget()?.id, q.id);
  g.interact();
  assert.equal(g.p.stats.dived, 1);
  assert.ok(g.p.inventory.scrap > n);
  g.interact();
  assert.equal(g.p.stats.dived, 1);
});
test("trading, jobs, harvest profits and random event rewards fund progression without repeated one-time rewards", () => {
  const g = game();
  at(g, 31, 39);
  g.add({ scrap: 10 });
  const c = g.p.coins;
  g.startEvent("market");
  assert.equal(g.sell("scrap", 2).value, 66);
  assert.equal(g.p.coins, c + 66);
  assert.ok(g.deliver("diver").ok);
  assert.ok(g.p.rep >= 6);
  assert.equal(g.sell("scrap", 999).ok, false);
  const start = g.p.coins;
  assert.ok(g.buy("water").ok);
  assert.equal(g.p.coins, start - 10);
  g.startEvent("drift");
  at(g, 60, 50);
  face(g, 58, 50);
  assert.equal(g.interactTarget()?.type, "event");
  const wood = g.p.inventory.wood;
  g.interact();
  assert.equal(g.p.inventory.wood, wood + 8);
  g.interact();
  assert.equal(g.p.inventory.wood, wood + 8);
  const history = [];
  for (let i = 0; i < 20; i++) {
    g.startEvent();
    assert.ok(!history.slice(-3).includes(g.event.id));
    history.push(g.event.id);
  }
  g.startEvent("meteor");
  const q = g.world.resources.find((r) => r.kind === "crystal");
  assert.equal(g.p.removed[q.id], undefined);
});
test("fishing can be caught by tracking the fish, records discoveries and can become food", () => {
  const g = game();
  at(g, 79, 43, 1.05);
  g.player.yaw = -Math.PI / 2;
  g.select(2);
  assert.ok(g.cast());
  for (let i = 0; i < 350 && g.fishing.phase !== "bite"; i++) g.step(G.STEP);
  assert.equal(g.fishing.phase, "bite");
  g.primary();
  for (let i = 0; i < 1600 && g.fishing; i++)
    g.step(G.STEP, { reel: g.fishing.bar > g.fishing.fishY });
  assert.equal(g.p.catches.length, 1);
  assert.equal(Object.keys(g.p.collection).length, 1);
  assert.equal(F.fish.length, 48);
  const fish = g.p.inventory.fish;
  assert.ok(g.prepareCatch(0));
  assert.equal(g.p.inventory.fish, fish + 1);
  assert.equal(g.p.catches.length, 0);
  assert.ok(!g.prepareCatch(0));
});
test("saves roundtrip progression, sanitize invalid data, and migrate the previous fishing save", () => {
  const g = game();
  rich(g);
  g.craft("speargun");
  const q = site(g, "shelter");
  g.build("shelter", q.x, q.z);
  g.startEvent("market");
  const r = G.Game.restore(g.save());
  assert.deepEqual(r.p, g.p);
  assert.equal(r.projectiles.length, 0);
  assert.equal(r.reloadState, null);
  assert.equal(G.Game.restore({ version: 1 }), null);
  const bad = G.sanitize({
    ...G.fresh(42),
    coins: NaN,
    player: { x: Infinity, health: -5 },
    equipment: ["evil"],
    mags: { rifle: 999 },
  });
  assert.equal(bad.player.health, 0);
  assert.equal(bad.player.x, 52);
  assert.equal(bad.mags.rifle, 12);
  assert.ok(!bad.equipment.includes("evil"));
  const f = F.fish[0],
    old = {
      version: 1,
      seed: 55,
      coins: 480,
      upgrades: { rod: 2, line: 1 },
      collection: { [f.id]: { count: 2, best: 1, perfect: false } },
      cargo: [{ fish: f.id, value: 30, weight: 1 }],
    };
  const p = G.migrate(old);
  assert.equal(p.coins, 480);
  assert.equal(p.upgrades.rod, 2);
  assert.equal(p.catches.length, 1);
  assert.equal(p.collection[f.id].count, 2);
});
