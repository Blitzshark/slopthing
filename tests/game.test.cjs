"use strict";
const test = require("node:test"),
  assert = require("node:assert/strict"),
  C = require("../public/raid-core.js"),
  D = require("../public/raid-data.js"),
  W = require("../public/battlefield-data.js");
const create = (id = "recovery", diff = "regular") =>
    new C.Raid(C.profile(), id, diff, 41),
  step = (g, s, input = {}) => {
    for (let i = 0; i < Math.ceil(s * 60); i++) g.step(1 / 60, input);
  };
function arena(g) {
  g.map = { ...g.map, id: "test", trenches: [], buildings: [] };
  g.walls = [];
  g.props = [];
  g.enemies = [];
  g.loot = [];
  g.objectives = [{ id: "test", x: 20, z: 10, done: false }];
  Object.assign(g.player, { x: 0, z: 0, y: 0, yaw: 0, pitch: 0 });
}
function enemy(g, x = 0, z = -8, extra = {}) {
  g.spawnSquad(1);
  const a = g.enemies.at(-1);
  Object.assign(a, {
    x,
    z,
    yaw: Math.PI,
    thinkAt: 1000,
    patrolAt: 1000,
    nextPath: 1000,
    ...extra,
  });
  return a;
}
test("raid layouts have valid starts, connected objectives, cover and seeded squads without mutating contract definitions", () => {
  const original = JSON.stringify(D.contracts),
    originalMaps = JSON.stringify(W.maps),
    layouts = new Set();
  assert.deepEqual(
    D.contracts.map((c) => c.map).sort(),
    ["dock", "outpost", "quarry"],
  );
  for (const c of D.contracts) {
    const a = create(c.id),
      b = create(c.id);
    assert.equal(a.map.id, c.map);
    assert.deepEqual(a.contract.spawn, a.map.start);
    assert.deepEqual(a.contract.extraction, a.map.extract);
    assert.deepEqual(
      a.objectives.map(({ id, name, x, z }) => ({ id, name, x, z })),
      a.map.objective,
    );
    assert.equal(a.obstacle(a.player.x, a.player.z), false);
    assert.equal(a.player.y, a.floor(a.player.x, a.player.z));
    assert.deepEqual(a.enemies, b.enemies);
    assert.ok(a.nodes.length > 1000);
    assert.ok(a.props.length >= 6);
    layouts.add(JSON.stringify([a.map.walls, a.map.props, a.map.trenches]));
    for (const q of [...a.objectives, a.contract.extraction]) {
      assert.equal(a.obstacle(q.x, q.z), false, `${c.id}: blocked goal`);
      const path = a.path(a.player, q),
        end = path.at(-1) || a.player;
      assert.ok(
        Math.hypot(end.x - q.x, end.z - q.z) < 2.8,
        `${c.id}: path must reach interaction distance of ${q.id || "extract"}`,
      );
      for (const p of path)
        assert.equal(a.obstacle(p.x, p.z, 0.4), false);
      assert.ok(
        a.visible(
          { ...end, y: a.floor(end.x, end.z) + 1.65 },
          { ...q, y: a.floor(q.x, q.z) + 0.8 },
        ),
        `${c.id}: goal must be visible from its reachable approach`,
      );
    }
  }
  assert.equal(layouts.size, 3);
  assert.equal(JSON.stringify(D.contracts), original);
  assert.equal(JSON.stringify(W.maps), originalMaps);
});
test("outpost trenches lower the floor, have sloped exits and can be crossed on foot", () => {
  const g = create();
  for (const trench of g.map.trenches)
    assert.equal(g.floor(trench.x, trench.z), -trench.depth);
  const t = g.map.trenches[0],
    edge = t.x + t.w / 2,
    ramp = g.floor(edge + 1.2, 0);
  assert.ok(ramp > -t.depth && ramp < -0.1);
  assert.ok(g.floor(edge + 2.5, 0) > -0.15);
  g.enemies = [];
  g.loot = [];
  g.objectives = [{ id: "pending", x: 40, z: 30, done: false }];
  Object.assign(g.player, { x: t.x, z: 8, y: g.floor(t.x, 8), yaw: 0 });
  step(g, 3, { z: 1 });
  assert.ok(g.player.z < -3);
  assert.equal(g.player.y, -t.depth);
  g.player.yaw = -Math.PI / 2;
  step(g, 1.8, { z: 1 });
  assert.ok(g.player.x > edge + 2.4);
  assert.ok(g.player.y > -0.15);
  assert.equal(g.player.y, g.floor(g.player.x, g.player.z));
  assert.equal(g.player.grounded, true);
});
test("every bunker doorway allows standing passage beneath its lintel and solid roof", () => {
  for (const c of D.contracts)
    for (const building of W.maps[c.map].buildings) {
      const g = create(c.id),
        doorZ = building.z + building.d / 2,
        label = `${c.map}/${building.id}`;
      g.enemies = [];
      g.loot = [];
      g.objectives = [{ id: "pending", x: 40, z: 30, done: false }];
      assert.equal(g.obstacle(building.x, doorZ), false, label);
      assert.equal(g.obstacle(building.x, building.z), false, label);
      assert.equal(g.obstacle(building.x - building.w / 2, building.z), true);
      assert.equal(g.obstacle(building.x, doorZ, 0.33, 2.9, 0.2), true);
      const roofHit = g.trace(
        { x: building.x, z: building.z, y: building.y + building.h + 1 },
        { x: 0, z: 0, y: -1 },
        10,
      );
      assert.equal(roofHit.wall.kind, "roof", label);
      Object.assign(g.player, {
        x: building.x,
        z: doorZ + 1.2,
        y: g.floor(building.x, doorZ + 1.2),
        yaw: 0,
      });
      step(g, 1.2, { z: 1 });
      assert.ok(g.player.z < doorZ - 1, label);
      assert.equal(g.player.crouch, 0);
      assert.equal(g.player.y, building.y);
    }
});
test("ray intersections handle parallel rays, height, nearest obstruction and geometry collision hooks", () => {
  const box = { x: 0, z: -5, y: 0, w: 2, d: 2, h: 2 };
  assert.equal(C.rayBox({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: -1 }, box), 4);
  assert.equal(
    C.rayBox({ x: 3, y: 1, z: 0 }, { x: 0, y: 0, z: -1 }, box),
    null,
  );
  const g = create();
  arena(g);
  g.walls = [box];
  assert.equal(
    g.trace({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: -1 }, 50).distance,
    4,
  );
  g.worldRay = () => 2.5;
  assert.equal(
    g.trace({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: -1 }, 50).distance,
    2.5,
  );
});
test("movement accelerates and decelerates, normalizes diagonal speed and respects walls", () => {
  const a = create(),
    b = create();
  arena(a);
  arena(b);
  step(a, 0.5, { z: 1 });
  step(b, 0.5, { x: 1, z: 1 });
  assert.ok(
    Math.abs(
      Math.hypot(a.player.x, a.player.z) - Math.hypot(b.player.x, b.player.z),
    ) < 0.01,
  );
  const v = Math.hypot(a.player.vx, a.player.vz);
  step(a, 0.2);
  assert.ok(Math.hypot(a.player.vx, a.player.vz) < v * 0.1);
  a.walls = [{ x: 0, z: -4, y: 0, w: 8, d: 1, h: 4 }];
  step(a, 2, { z: 1 });
  assert.ok(a.player.z > -3.25);
  assert.ok(a.advance(20) <= 8);
});
test("sprint spends stamina; crouching during sprint slides, slows later, and jump is edge-triggered", () => {
  const g = create();
  arena(g);
  step(g, 0.5, { z: 1, sprint: true });
  assert.ok(g.player.stamina < 100);
  g.step(1 / 60, { z: 1, sprint: true, crouch: true });
  assert.ok(g.player.slide > 0.5);
  assert.ok(g.player.stamina < 75);
  step(g, 0.8, { crouch: true });
  assert.equal(g.player.slide, 0);
  assert.ok(g.player.crouch > 0.95);
  step(g, 0.5);
  const before = g.player.y;
  g.step(1 / 60, { jump: true });
  assert.ok(g.player.y > before);
  step(g, 2, { jump: true });
  assert.equal(g.player.grounded, true);
  assert.equal(g.player.y, 0);
});
test("fire cadence, headshots, reserve ammunition and weapon selection behave independently", () => {
  const g = create();
  arena(g);
  const a = enemy(g, 0, -8, { hp: 500, maxHp: 500 });
  assert.ok(g.fire());
  assert.equal(g.mags.akm, 29);
  assert.equal(g.fire(), false);
  step(g, 0.14);
  assert.ok(g.fire());
  assert.ok(a.hp < 500);
  g.select(1);
  step(g, 0.2);
  assert.equal(g.fire(false), false);
  assert.ok(g.fire(true));
  assert.equal(g.mags.pistol, 14);
  assert.equal(g.mags.akm, 28);
  assert.ok(g.events.some((e) => e.type === "fire" && e.ends.length === 1));
});
test("cover and actual-map collision hooks stop bullets for both player and enemies", () => {
  const g = create();
  arena(g);
  const a = enemy(g);
  g.walls = [{ id: "wall", x: 0, z: -4, y: 0, w: 4, d: 1, h: 4 }];
  g.fire();
  assert.equal(a.hp, a.maxHp);
  g.walls = [];
  g.worldRay = () => 2;
  step(g, 0.2);
  g.fire();
  assert.equal(a.hp, a.maxHp);
  const hp = g.player.health;
  g.enemyFire(a);
  assert.equal(g.player.health, hp);
});
test("reloading uses available ammunition at completion and switching cancels without consuming reserves", () => {
  const g = create();
  arena(g);
  g.mags.akm = 0;
  g.reserves.akm = 5;
  assert.ok(g.reload());
  g.reserves.akm = 2;
  step(g, 2.7);
  assert.equal(g.mags.akm, 2);
  assert.equal(g.reserves.akm, 0);
  g.mags.akm = 0;
  g.reserves.akm = 10;
  assert.ok(g.reload());
  g.select(1);
  step(g, 3);
  assert.equal(g.mags.akm, 0);
  assert.equal(g.reserves.akm, 10);
  g.select(0);
  g.reserves.akm = 0;
  assert.equal(g.reload(), false);
});
test("shotgun pellets have finite range and damage falls with distance", () => {
  const g = create();
  arena(g);
  g.equipped[0] = "shotgun";
  const near = enemy(g, 0, -3, { hp: 1000, maxHp: 1000 });
  g.fire();
  const closeDamage = 1000 - near.hp;
  assert.ok(closeDamage > 50 && closeDamage < 260);
  assert.equal(g.events.find((e) => e.type === "fire").ends.length, 8);
  g.enemies = [];
  const far = enemy(g, 0, -24, { hp: 1000, maxHp: 1000 });
  step(g, 1);
  g.fire();
  assert.ok(1000 - far.hp < closeDamage);
});
test("enemy detection reacts after a delay, shoots in bounded bursts and uses traversable paths", () => {
  const g = create();
  arena(g);
  const a = enemy(g, 0, -10, {
    thinkAt: 0,
    nextShot: 0,
    spawnAt: -10,
    patrolAt: 1000,
    nextPath: 1000,
  });
  step(g, 0.5);
  assert.equal(
    g.events.some((e) => e.type === "fire"),
    false,
  );
  step(g, 0.8);
  assert.ok(g.events.some((e) => e.type === "fire" && e.owner === a.id));
  assert.ok(a.ammo < 20);
  const shots = g.events.filter((e) => e.type === "fire").length;
  assert.ok(shots <= 3);
  const original = create();
  for (const a of original.enemies) {
    const path = original.path(a, original.player);
    for (const q of path) assert.equal(original.obstacle(q.x, q.z, 0.4), false);
  }
});
test("armor absorbs damage, medkits take time and being hit interrupts healing", () => {
  const g = create();
  arena(g);
  g.damagePlayer(20);
  assert.equal(g.player.armor, 37);
  assert.equal(g.player.health, 93);
  g.player.health = 30;
  const kits = g.player.medkits;
  assert.ok(g.heal());
  step(g, 1);
  assert.equal(g.player.medkits, kits);
  g.damagePlayer(1);
  assert.equal(g.healState, null);
  assert.ok(g.heal());
  step(g, 2.1);
  assert.equal(g.player.medkits, kits - 1);
  assert.ok(g.player.health > 80);
});
test("grenades follow an arc, consume one charge and resolve damage once with cover occlusion", () => {
  const g = create();
  arena(g);
  const a = enemy(g, 0, -8, { hp: 1000, maxHp: 1000 });
  assert.ok(g.throwGrenade());
  assert.equal(g.player.grenades, 1);
  assert.equal(g.throwGrenade(), false);
  const y = g.grenades[0].y;
  step(g, 0.15);
  assert.ok(g.grenades[0].y > y);
  step(g, 2.5);
  assert.equal(g.grenades.length, 0);
  assert.equal(g.events.filter((e) => e.type === "explosion").length, 1);
  const hp = a.hp;
  g.walls = [{ x: 0, z: -6, y: 0, w: 8, d: 1, h: 5 }];
  g.explode({ x: 0, y: 0.5, z: -4 }, 8, 100, true);
  assert.equal(a.hp, hp);
});
test("loot pickups refill supplies once; looting and interaction require proximity", () => {
  const g = create();
  arena(g);
  g.loot = [{ id: "ammo", x: 0, z: -1, y: 0, kind: "ammo", taken: false }];
  g.reserves.akm = 0;
  assert.ok(g.interact());
  assert.equal(g.reserves.akm, 45);
  g.interact();
  assert.equal(g.reserves.akm, 45);
  g.loot.push({ id: "far", x: 0, z: -12, kind: "armor", taken: false });
  assert.equal(g.interact(), false);
});
test("objective work takes time and movement interrupts it; completing objectives calls the boss", () => {
  const g = create();
  arena(g);
  g.objectives = [{ id: "a", name: "Drive", x: 0, z: -1, done: false }];
  assert.ok(g.interact());
  step(g, 0.5);
  assert.equal(g.objectives[0].done, false);
  g.step(1 / 60, { x: 1 });
  assert.equal(g.interaction, null);
  Object.assign(g.player, { x: 0, z: 0, vx: 0, vz: 0 });
  assert.ok(g.interact());
  step(g, 1.5);
  assert.ok(g.objectives[0].done);
  assert.ok(g.bossSpawned);
  assert.ok(g.enemies.some((a) => a.boss));
});
test("commander changes phases, deploys armor and adds reinforcements, telegraphs area attacks and unlocks extraction on death", () => {
  const g = create();
  arena(g);
  g.spawnSquad(1, true);
  const boss = g.enemies.at(-1);
  Object.assign(boss, {
    x: 0,
    z: -10,
    spawnAt: -10,
    thinkAt: 0,
    nextShot: 1000,
    nextPath: 1000,
    patrolAt: 1000,
    specialAt: 1000,
    alertUntil: 100,
  });
  g.damageEnemy(boss, boss.maxHp * 0.4);
  g.step(1 / 60);
  assert.equal(boss.phase, 2);
  assert.ok(boss.shield);
  assert.ok(g.enemies.length >= 3);
  boss.hp = boss.maxHp * 0.25;
  boss.thinkAt = 0;
  boss.specialAt = 0;
  g.step(1 / 60);
  assert.equal(boss.phase, 3);
  assert.equal(boss.shield, false);
  assert.ok(g.danger.length > 0);
  assert.ok(g.danger[0].until > g.t + 1.5);
  g.damageEnemy(boss, 1e5);
  assert.ok(g.readyToExtract);
  assert.equal(g.danger.length, 0);
});
test("commander strikes land above bunker roofs and damage exposed players outdoors", () => {
  const g = create(),
    bunker = g.map.buildings[0],
    roof = g.walls.find(
      (w) => w.kind === "roof" && w.x === bunker.x && w.z === bunker.z,
    );
  g.enemies = [];
  g.loot = [];
  g.objectives = [{ id: "pending", x: 40, z: 30, done: false }];
  g.spawnSquad(1, true);
  const boss = g.enemies[0];
  Object.assign(boss, {
    x: 10,
    z: -20,
    spawnAt: -10,
    nextShot: 1000,
    nextPath: 1000,
    patrolAt: 1000,
    alertUntil: 100,
  });
  function strike(x, z) {
    Object.assign(g.player, { x, z, y: g.floor(x, z) });
    boss.specialAt = 0;
    boss.thinkAt = 0;
    g.step(1 / 60);
    assert.equal(g.danger.length, 1);
    const warning = { ...g.danger[0] };
    boss.thinkAt = 1000;
    step(g, 1.8);
    assert.equal(g.danger.length, 0);
    return warning;
  }
  const sheltered = strike(bunker.x, bunker.z);
  assert.ok(sheltered.y > roof.y + roof.h);
  assert.equal(g.player.health, 100);
  assert.equal(g.player.armor, 50);
  const blast = g.events.find((e) => e.type === "explosion");
  assert.ok(blast.y > roof.y + roof.h);
  strike(-35, -20);
  assert.ok(g.player.health < 100);
  assert.ok(g.player.armor < 50);
});
test("siege advances through distinct squads and spawns a boss only in the last squad", () => {
  const g = create("siege");
  for (const a of g.enemies) g.damageEnemy(a, 1e6);
  step(g, 6.2);
  assert.equal(g.wave, 2);
  assert.equal(g.bossSpawned, false);
  for (const a of g.enemies) if (a.hp > 0) g.damageEnemy(a, 1e6);
  step(g, 6.2);
  assert.equal(g.wave, 3);
  assert.ok(g.bossSpawned);
});
test("extraction requires holding position and rewards are credited exactly once", () => {
  const g = create();
  arena(g);
  g.contract.extraction = { x: 0, z: -1 };
  g.readyToExtract = true;
  const credits = g.profile.credits;
  g.kills = 4;
  assert.ok(g.interact());
  step(g, 4.1);
  assert.equal(g.status, "extracted");
  assert.ok(g.profile.credits > credits);
  assert.equal(g.profile.stats.extractions, 1);
  const paid = g.profile.credits;
  g.finish(true);
  assert.equal(g.profile.credits, paid);
  assert.equal(g.profile.stats.raids, 1);
});
test("profile sanitization, progression unlocks and permanent upgrades are atomic and capped", () => {
  const p = C.profile({
    version: 1,
    credits: 10000,
    unlocked: ["invalid"],
    upgrades: { armor: 99 },
    stats: { kills: -5 },
  });
  assert.equal(p.upgrades.armor, 2);
  assert.equal(p.stats.kills, 0);
  assert.ok(!p.unlocked.includes("invalid"));
  assert.ok(C.purchase(p, "shotgun"));
  const cash = p.credits;
  assert.equal(C.purchase(p, "shotgun"), false);
  assert.equal(p.credits, cash);
  assert.ok(C.purchase(p, "supply"));
  assert.ok(C.purchase(p, "supply"));
  assert.equal(C.purchase(p, "supply"), false);
  const g = new C.Raid(p);
  assert.equal(g.player.armor, 110);
  assert.equal(g.player.medkits, 4);
  assert.deepEqual(C.profile(JSON.parse(JSON.stringify(p))), p);
});
