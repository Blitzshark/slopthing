import test from "node:test";
import assert from "node:assert/strict";
import { arenaRoom } from "../arena.js";
import {
  WEAPONS,
  RESPAWN_DELAY,
  weaponById,
  direction,
  move,
  collides,
  groundAt,
  boxRay,
  voiceGain,
} from "../public/shared.js";
import { MAPS, createMap } from "../public/maps.js";
function duel(mode = "tdm") {
  const events = [],
    room = arenaRoom({ seed: 81, onEvent: (e) => events.push(e) }),
    a = room.add({ id: "a", username: "Alpha" }),
    b = room.add({ id: "b", username: "Bravo" });
  room.join(a, mode, 1000);
  room.join(b, mode, 1000);
  room.tick(8100, 0.01);
  for (const p of room.players.values())
    if (p.bot) {
      p.hp = 0;
      p.respawnAt = Infinity;
    }
  Object.assign(a, {
    x: -5,
    y: 0,
    z: -40,
    yaw: -Math.PI / 2,
    pitch: 0,
    protectedUntil: 0,
    input: {},
    lastInput: 8100,
    grounded: true,
  });
  Object.assign(b, {
    x: 5,
    y: 0,
    z: -40,
    yaw: Math.PI / 2,
    pitch: 0,
    protectedUntil: 0,
    input: {},
    lastInput: 8100,
    grounded: true,
  });
  return { room, a, b, events };
}
function equip(p, id) {
  p.slot = 0;
  p.inventory[0] = { id, ammo: weaponById(id).mag, reloading: 0 };
}
function ticks(room, start, n, dt = 0.02) {
  for (let i = 0; i < n; i++) room.tick(start + i * dt * 1000, dt);
}
test("only six requested weapons are allowed and each respawn rolls two distinct slots", () => {
  assert.deepEqual(
    WEAPONS.map((w) => w.id),
    ["revolver", "rpg", "marksman", "sniper", "smg", "shotgun"],
  );
  const { room, a } = duel(),
    rolls = new Set();
  for (let i = 0; i < 60; i++) {
    room.spawn(a, 9000 + i);
    assert.equal(a.inventory.length, 2);
    assert.equal(new Set(a.inventory.map((w) => w.id)).size, 2);
    assert.equal(a.stamina, 100);
    rolls.add(a.inventory.map((w) => w.id).join(","));
  }
  assert.ok(rolls.size >= 4);
});
test("standard revolver enforces moderate fire rate, magazines and reloads", () => {
  const { room, a, b } = duel();
  equip(a, "revolver");
  assert.equal(room.shoot(a, 8200), true);
  assert.ok(b.hp < 100);
  assert.equal(a.inventory[0].ammo, 5);
  assert.equal(room.shoot(a, 8300), false);
  a.inventory[0].ammo = 0;
  room.shoot(a, 8700);
  assert.equal(a.inventory[0].reloading, 10600);
  room.tick(10601, 0.02);
  assert.equal(a.inventory[0].ammo, 6);
});
test("fan fire empties only the loaded cylinder, respects cooldown and can be cancelled by switching", () => {
  const { room, a } = duel();
  equip(a, "revolver");
  a.yaw = 0;
  a.inventory[0].ammo = 4;
  assert.equal(room.special(a, 8200), true);
  ticks(room, 8200, 25);
  assert.equal(a.inventory[0].ammo, 0);
  assert.equal(a.fan, null);
  assert.equal(room.special(a, 8800), false);
  a.inventory[0].ammo = 6;
  room.special(a, 17000);
  room.switchWeapon(a, 1);
  ticks(room, 17000, 10);
  assert.equal(a.inventory[0].ammo, 6);
});
test("a shared earned ultimate meter can activate either equipped weapon and is preserved on respawn", () => {
  const { room, a, b } = duel();
  equip(a, "revolver");
  a.ultimateCharge = 0;
  room.shoot(a, 8200);
  assert.ok(a.ultimateCharge > 0);
  assert.equal(room.ultimate(a, 8300), false);
  a.ultimateCharge = 75;
  room.spawn(a, 9000);
  assert.equal(a.ultimateCharge, 75);
  equip(a, "marksman");
  a.ultimateCharge = 100;
  assert.equal(room.ultimate(a, 10000), true);
  assert.equal(a.ultimateCharge, 0);
  assert.equal(room.coins.size, 12);
  assert.equal(a.stormShots, 12);
});
test("Deadeye slows every other player and their reloads while the owner remains at full speed", () => {
  const { room, a, b } = duel();
  equip(a, "revolver");
  equip(b, "revolver");
  a.ultimateCharge = 100;
  b.inventory[0].ammo = 1;
  room.reload(b, 8200);
  const end = b.inventory[0].reloading;
  assert.equal(room.ultimate(a, 8200), true);
  a.input = { forward: true };
  b.input = { forward: true };
  let now = 8200;
  for (let i = 0; i < 30; i++) {
    now += 20;
    a.lastInput = b.lastInput = now;
    room.tick(now, 0.02);
  }
  assert.equal(a.timeScale, 1);
  assert.equal(b.timeScale, 0.35);
  assert.ok(b.inventory[0].reloading > end + 350);
  assert.ok(Math.hypot(a.x + 5, a.z + 40) > Math.hypot(b.x - 5, b.z + 40));
  room.tick(15000, 0.02);
  assert.equal(room.snapshot(15000).slow.owner, null);
});
test("Deadeye locks only visible enemies and never shoots through cover", () => {
  const { room, a, b } = duel();
  equip(a, "revolver");
  a.ultimateCharge = 100;
  room.ultimate(a, 8200);
  a.yaw -= 0.1;
  room.shoot(a, 8300);
  assert.ok(b.hp < 100);
  assert.equal(a.lockTarget, b.id);
  const map = room.getMap(),
    cover = map.boxes.find(
      (b) => b.kind === "container" || (b.kind === "architecture" && b.w > 6),
    );
  Object.assign(a, { x: cover.x - 5, y: 0, z: cover.z, yaw: -Math.PI / 2 });
  Object.assign(b, { x: cover.x + 5, y: 0, z: cover.z, hp: 100 });
  room.shoot(a, 8800);
  assert.equal(b.hp, 100);
  assert.equal(a.lockTarget, null);
});
test("RPG rockets travel, explode, and apply enemy splash damage", () => {
  const { room, a, b } = duel();
  equip(a, "rpg");
  room.shoot(a, 8200);
  assert.equal(room.projectiles.size, 1);
  ticks(room, 8220, 30);
  assert.ok(b.hp < 100);
  assert.equal(room.projectiles.size, 0);
});
test("shooting below the player causes a rocket jump without any self damage", () => {
  const { room, a } = duel();
  equip(a, "rpg");
  a.pitch = -1.1;
  room.shoot(a, 8200);
  let launched = false;
  for (let i = 0; i < 30; i++) {
    room.tick(8220 + i * 20, 0.02);
    if (a.vy > 5) launched = true;
  }
  assert.equal(a.hp, 100);
  assert.ok(launched);
});
test("rocket ride arms the next rocket, follows it, and jump dismounts", () => {
  const { room, a } = duel();
  equip(a, "rpg");
  a.pitch = 0.25;
  assert.equal(room.special(a, 8200), true);
  room.shoot(a, 8201);
  assert.ok(a.rideRocket);
  ticks(room, 8220, 5);
  const r = room.projectiles.get(a.rideRocket);
  assert.ok(r);
  assert.ok(Math.abs(a.x - r.x) < 0.01);
  assert.ok(a.y > r.y);
  a.input = { jump: true };
  a.lastInput = 8340;
  room.tick(8340, 0.02);
  assert.equal(a.rideRocket, null);
  assert.ok(a.vy > 5);
  assert.equal(a.hp, 100);
});
test("RPG ultimate fires upward and then homes toward an enemy, without using magazine ammo", () => {
  const { room, a, b } = duel();
  equip(a, "rpg");
  a.ultimateCharge = 100;
  const ammo = a.inventory[0].ammo;
  assert.equal(room.ultimate(a, 8200), true);
  const r = [...room.projectiles.values()][0];
  assert.equal(r.homing, b.id);
  assert.ok(r.vy > 20);
  assert.equal(a.inventory[0].ammo, ammo);
  ticks(room, 8220, 60);
  assert.ok(r.vx > 0);
  assert.ok(r.vy < 20);
  assert.equal(a.ultimateCharge < 3, true);
});
test("marksman special throws a physical coin and hitting it redirects to a visible enemy", () => {
  const { room, a, b, events } = duel();
  equip(a, "marksman");
  room.special(a, 8200);
  assert.equal(room.coins.size, 1);
  const c = [...room.coins.values()][0];
  Object.assign(c, { x: 0, y: 1.58, z: -40, vx: 0, vy: 0, vz: 0 });
  room.shoot(a, 8300);
  assert.equal(room.coins.size, 0);
  assert.ok(b.hp <= 40);
  assert.ok(events.filter((e) => e.type === "tracer" && e.coin).length >= 2);
});
test("coin redirection respects walls and cannot select teammates", () => {
  const { room, a, b } = duel();
  equip(a, "marksman");
  b.team = a.team;
  room.special(a, 8200);
  Object.assign([...room.coins.values()][0], { x: 0, y: 1.58, z: -40 });
  room.shoot(a, 8300);
  assert.equal(b.hp, 100);
  const cover = room
    .getMap()
    .boxes.find(
      (b) => b.kind === "container" || (b.kind === "architecture" && b.w > 6),
    );
  b.team = "blue";
  Object.assign(a, { x: cover.x - 5, z: cover.z, y: 0 });
  Object.assign(b, { x: cover.x + 5, z: cover.z, y: 0 });
  room.coins.set("test", {
    id: "test",
    owner: a.id,
    x: cover.x - 3,
    y: 1.58,
    z: cover.z,
    expires: 20000,
  });
  room.shoot(a, 9000);
  assert.equal(b.hp, 100);
});
test("marksman ultimate creates twelve coins and automatically fires ricochet bursts", () => {
  const { room, a, b, events } = duel();
  equip(a, "marksman");
  a.ultimateCharge = 100;
  room.ultimate(a, 8200);
  ticks(room, 8220, 110);
  assert.equal(a.stormShots, 0);
  assert.ok(
    events.filter((e) => e.type === "shot" && e.weapon === "marksman").length >=
      8,
  );
  assert.ok(events.some((e) => e.type === "coin-hit"));
  assert.equal(a.inventory[0].ammo, 6);
});
test("abilities have weapon-specific cooldowns and unknown weapon choices are never accepted", () => {
  const { room, a } = duel();
  equip(a, "marksman");
  assert.equal(room.special(a, 8200), true);
  assert.equal(room.special(a, 8300), false);
  a.inventory[1] = { id: "rpg", ammo: 1, reloading: 0 };
  room.switchWeapon(a, 1);
  assert.equal(room.special(a, 8400), true);
  assert.equal(room.special(a, 8500), false);
});
test("bots have delayed reactions, limited cadence and reduced damage", () => {
  const { room, a, b } = duel();
  a.bot = true;
  equip(a, "revolver");
  room.shoot(a, 8200);
  assert.ok(b.hp > 50);
  const bot = [...room.players.values()].find((p) => p.bot && p.id !== a.id);
  Object.assign(bot, {
    hp: 100,
    respawnAt: 0,
    x: -5,
    y: 0,
    z: -40,
    yaw: -Math.PI / 2,
    botSeed: 0,
    botReady: 0,
  });
  b.hp = 100;
  room.tick(8400, 0.02);
  assert.equal(bot.input.fire, false);
  assert.ok(bot.botSeen > 8400);
});
test("sprint consumes stamina, C crouches and a moving sprint crouch starts a bounded slide", () => {
  const map = createMap("depot", 81),
    p = {
      x: -44,
      y: 0,
      z: 0,
      yaw: 0,
      grounded: true,
      stamina: 100,
      now: 10000,
    };
  for (let i = 0; i < 45; i++) {
    p.now += 16;
    move(p, { forward: true, sprint: true }, map, 0.016);
  }
  assert.ok(p.stamina < 90);
  assert.ok(p.sprinting);
  const before = p.stamina;
  p.now += 16;
  move(p, { forward: true, sprint: true, crouch: true }, map, 0.016);
  assert.ok(p.sliding);
  assert.ok(p.stamina <= before - 20);
  assert.ok(p.crouching);
  for (let i = 0; i < 70; i++) {
    p.now += 16;
    move(p, { crouch: true }, map, 0.016);
  }
  assert.equal(p.sliding, false);
  assert.ok(Math.hypot(p.vx, p.vz) < 0.1);
  for (let i = 0; i < 150; i++) {
    p.now += 16;
    move(p, {}, map, 0.016);
  }
  assert.ok(p.stamina > 90);
});
test("deaths schedule automatic respawns with two new weapons", () => {
  const { room, a, b } = duel();
  equip(a, "revolver");
  room.shoot(a, 8200);
  room.shoot(a, 8600);
  assert.equal(b.hp, 0);
  assert.equal(b.respawnAt, 8600 + RESPAWN_DELAY);
  room.tick(10601, 0.02);
  assert.equal(b.hp, 100);
  assert.equal(b.inventory.length, 2);
});
test("both objective modes still share scoring and capture state", () => {
  for (const mode of ["frontlines", "secure"]) {
    const { room, a, b } = duel(mode);
    b.hp = 0;
    b.respawnAt = Infinity;
    const z = room.snapshot().zones[mode === "frontlines" ? 2 : 0];
    Object.assign(a, { x: z.x, z: z.z, y: groundAt(room.getMap(), z.x, z.z) });
    ticks(room, 8200, 300);
    const state = room.snapshot();
    assert.ok(
      state.scores.red > 0 || state.zones.some((z) => z.owner === "red"),
    );
  }
});
test("maps remain deterministic with clear spawn areas and dense cover", () => {
  for (const m of MAPS) {
    const map = createMap(m.id, 123);
    assert.deepEqual(map, createMap(m.id, 123));
    assert.ok(map.boxes.length >= 70);
    for (const points of Object.values(map.spawns))
      for (const [x, z] of points) assert.ok(!collides(map, x, 0, z));
  }
});

test("nerfed bots still approach distant opponents instead of waiting for spawn line of sight", () => {
  const { room, a, b } = duel(),
    bot = [...room.players.values()].find((p) => p.bot);
  a.team = b.team = "blue";
  Object.assign(a, { x: 44, z: 12, y: 0 });
  Object.assign(b, { x: 44, z: 0, y: 0 });
  Object.assign(bot, {
    team: "red",
    hp: 100,
    respawnAt: 0,
    x: -44,
    z: 0,
    y: 0,
    yaw: -Math.PI / 2,
    botSeed: 0,
  });
  room.tick(8500, 0.02);
  assert.ok(bot.input.forward);
  assert.equal(bot.input.fire, false);
  assert.ok(bot.x > -44);
});

test("Classic deaths wait for the next round, team wipes finish it, and late joins cannot gain an extra life", () => {
  const { room, a, b } = duel("classic");
  const teammate = room.add({ id: "teammate" });
  teammate.active = true;
  teammate.team = b.team;
  room.spawn(teammate, 8100);
  equip(a, "revolver");
  for (const time of [8200, 8600, 9000]) room.shoot(a, time);
  assert.equal(b.hp, 0);
  assert.equal(b.respawnAt, 0);
  assert.equal(b.deathAt, 8600);
  assert.ok(Number.isFinite(b.deathVelocity.x));
  room.tick(12000, 0.02);
  assert.equal(b.hp, 0);
  assert.equal(room.snapshot().phase, "active");
  const late = room.add({ id: "late" });
  room.join(late, "classic", 12000);
  assert.equal(late.hp, 0);
  assert.equal(late.waitingRound, true);
  teammate.hp = 0;
  room.tick(12100, 0.02);
  assert.equal(room.snapshot().phase, "results");
  assert.equal(room.snapshot().winner, a.team);
  room.tick(22200, 0.02);
  assert.equal(room.getMode(), "classic");
  assert.equal(room.getMap().id, "dust");
  assert.equal(b.hp, 100);
  assert.equal(late.hp, 100);
  assert.equal(b.deathAt, 0);
  assert.equal(late.waitingRound, false);
});

test("Classic time limit resolves by surviving players, including ties", () => {
  const tie = duel("classic");
  tie.room.tick(128001, 0.01);
  assert.equal(tie.room.snapshot().phase, "results");
  assert.equal(tie.room.snapshot().winner, "draw");
  const uneven = duel("classic");
  const extra = uneven.room.add({ id: "extra" });
  extra.active = true;
  extra.team = uneven.b.team;
  uneven.room.spawn(extra, 8100);
  uneven.room.tick(128001, 0.01);
  assert.equal(uneven.room.snapshot().winner, uneven.b.team);
});

test("Deadeye acquires visible enemies and fires automatically without fire input, even when facing away", () => {
  const { room, a, b, events } = duel();
  equip(a, "revolver");
  a.ultimateCharge = 100;
  a.yaw = Math.PI / 2;
  a.input = {};
  room.ultimate(a, 8200);
  room.tick(8220, 0.02);
  assert.equal(a.lockTarget, b.id);
  room.tick(8420, 0.02);
  assert.ok(b.hp < 100);
  assert.equal(a.inventory[0].ammo, 5);
  assert.ok(events.some((e) => e.type === "shot" && e.id === a.id));
  const ammo = a.inventory[0].ammo;
  room.switchWeapon(a, 1);
  room.tick(9000, 0.02);
  assert.equal(a.inventory[0].ammo, ammo);
});
test("banana RPG skin changes visuals without changing rocket stats or Rocket Ride", () => {
  const base = duel(),
    styled = duel();
  equip(base.a, "rpg");
  equip(styled.a, "rpg");
  styled.a.skins = { rpg: "banana" };
  base.room.special(base.a, 8200);
  styled.room.special(styled.a, 8200);
  base.room.shoot(base.a, 8250);
  styled.room.shoot(styled.a, 8250);
  const vanilla = [...base.room.projectiles.values()][0],
    banana = [...styled.room.projectiles.values()][0];
  const { skin: originalSkin, ...original } = vanilla,
    { skin, ...reskin } = banana;
  assert.equal(skin, "banana");
  assert.equal(banana.weapon, "rpg");
  assert.deepEqual(reskin, original);
  assert.equal(styled.a.rideRocket, banana.id);
  assert.equal(styled.a.inventory[0].ammo, 0);
  assert.equal(weaponById("rpg").mag, 1);
});
test("Overwatch grants three empowered shots for eight seconds, with faster cycling and no penetration", () => {
  const { room, a, b, events } = duel();
  equip(a, "sniper");
  a.input.aim = true;
  a.pitch = Math.atan2(-0.6, 10);
  a.ultimateCharge = 100;
  const extra = room.add({ id: "extra-target" });
  Object.assign(extra, {
    active: true,
    team: b.team,
    hp: 100,
    x: 10,
    y: 0,
    z: -40,
    protectedUntil: 0,
  });
  assert.equal(room.ultimate(a, 8200), true);
  assert.equal(a.sniperRounds, 3);
  assert.equal(a.sniperUntil, 16200);
  assert.equal(a.ultimateCharge, 0);
  room.shoot(a, 8300);
  assert.equal(b.hp, 0);
  assert.equal(extra.hp, 100);
  assert.equal(a.sniperRounds, 2);
  assert.equal(room.shoot(a, 8800), false);
  room.shoot(a, 8950);
  assert.equal(a.sniperRounds, 1);
  room.shoot(a, 9600);
  assert.equal(a.sniperRounds, 0);
  assert.equal(
    events.filter((e) => e.type === "shot" && e.empowered).length,
    3,
  );
  assert.equal(room.shoot(a, 10300), false);
  const cover = room
    .getMap()
    .boxes.find((b) => b.kind === "architecture" && b.w > 6 && b.w < 10);
  Object.assign(a, {
    x: cover.x - 5,
    y: 0,
    z: cover.z,
    yaw: -Math.PI / 2,
    pitch: 0,
  });
  Object.assign(b, { hp: 100, x: cover.x + 5, y: 0, z: cover.z });
  a.ultimateCharge = 100;
  room.ultimate(a, 12000);
  room.shoot(a, 12000);
  assert.equal(b.hp, 100);
  room.tick(20100, 0.02);
  assert.equal(a.sniperRounds, 0);
});
test("bot sniper shots cannot headshot or deal more than 22 damage", () => {
  const { room, a, b } = duel();
  a.bot = true;
  equip(a, "sniper");
  b.x = a.x + 0.8;
  a.yaw = -Math.PI / 2;
  a.pitch = 0;
  room.shoot(a, 8200);
  assert.equal(b.hp, 78);
});
test("SMG supports rapid controlled fire, immediate reload and timed Overdrive", () => {
  const { room, a, b } = duel();
  equip(a, "smg");
  a.inventory[0].ammo = 3;
  room.reload(a, 8200);
  assert.equal(room.special(a, 8250), true);
  assert.equal(a.inventory[0].ammo, 30);
  assert.equal(a.inventory[0].reloading, 0);
  assert.equal(room.shoot(a, 8300), true);
  assert.equal(room.shoot(a, 8365), false);
  a.ultimateCharge = 100;
  room.ultimate(a, 8310);
  assert.equal(room.shoot(a, 8365), true);
  assert.ok(a.ultimateCharge < 10);
  assert.ok(a.overdriveUntil > 8365);
});
test("shotgun fires eight pellets and has working slug and explosive shells", () => {
  const { room, a, b, events } = duel();
  equip(a, "shotgun");
  b.x = a.x + 2;
  a.pitch = Math.atan2(-0.6, 2);
  room.shoot(a, 8200);
  assert.equal(events.filter((e) => e.type === "tracer").length, 8);
  assert.equal(a.inventory[0].ammo, 5);
  assert.ok(b.hp < 100);
  b.hp = 100;
  room.special(a, 9000);
  room.shoot(a, 9200);
  assert.equal(a.slug, false);
  assert.equal(b.hp, 10);
  b.hp = 100;
  a.ultimateCharge = 100;
  room.ultimate(a, 10500);
  room.shoot(a, 10500);
  assert.equal(a.breach, false);
  assert.ok(events.some((e) => e.type === "blast" && e.weapon === "shotgun"));
});

test("coin toss is guaranteed for three seconds regardless of aim and stays targetable after landing", () => {
  const { room, a, b, events } = duel();
  equip(a, "marksman");
  room.special(a, 8200);
  const coin = [...room.coins.values()][0];
  ticks(room, 8220, 150);
  assert.ok(room.coins.has(coin.id));
  assert.ok(coin.y >= 0.1);
  assert.equal(coin.assistUntil, 11200);
  a.yaw = Math.PI / 2;
  room.shoot(a, 11200);
  assert.equal(room.coins.has(coin.id), false);
  assert.ok(b.hp <= 40);
  assert.ok(
    events.some(
      (e) =>
        e.type === "tracer" && e.coin && e.to.x === coin.x && e.to.y === coin.y,
    ),
  );
});
test("coin aim assistance expires after three seconds and never selects another player coin", () => {
  const { room, a, b } = duel();
  equip(a, "marksman");
  room.special(a, 8200);
  const coin = [...room.coins.values()][0];
  Object.assign(coin, { x: 0, y: 2, z: -40 });
  a.yaw = Math.PI / 2;
  room.shoot(a, 11201);
  assert.ok(room.coins.has(coin.id));
  coin.thrownAt = 12000;
  coin.assistUntil = 15000;
  coin.owner = b.id;
  room.shoot(a, 12010);
  assert.ok(room.coins.has(coin.id));
});
test("coin assistance uses only the newest own toss and still consumes ammo under normal fire cooldown", () => {
  const { room, a } = duel();
  equip(a, "marksman");
  room.special(a, 8200);
  const older = [...room.coins.values()][0];
  room.special(a, 11200);
  const newer = [...room.coins.values()].find((c) => c.id !== older.id);
  a.yaw = Math.PI / 2;
  room.shoot(a, 11200);
  assert.ok(room.coins.has(older.id));
  assert.equal(room.coins.has(newer.id), false);
  assert.equal(a.inventory[0].ammo, 5);
  assert.equal(room.shoot(a, 11201), false);
  assert.ok(room.coins.has(older.id));
});

test("crouching lowers the combat hitbox instead of leaving an invisible standing head", () => {
  const { room, a, b } = duel();
  equip(a, "sniper");
  b.crouching = true;
  a.input.aim = true;
  room.special(a, 8200);
  room.shoot(a, 8300);
  assert.equal(b.hp, 100);
  a.pitch = Math.atan2(1.18 - 1.58, 10);
  room.shoot(a, 9700);
  assert.equal(b.hp, 0);
});
