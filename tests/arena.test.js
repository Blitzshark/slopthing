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
    a = room.add({ id: "a", username: "Alice" }),
    b = room.add({ id: "b", username: "Bob" });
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
  });
  return { room, a, b, events };
}
function equip(p, id) {
  p.slot = 0;
  p.inventory[0] = { id, ammo: weaponById(id).mag, reloading: 0 };
}
test("each respawn rolls three distinct weapons and resets health, ammo and temporary effects", () => {
  const { room, a } = duel(),
    rolls = new Set();
  for (let i = 0; i < 80; i++) {
    a.hp = 1;
    a.stunnedUntil = 999999;
    room.spawn(a, 9000 + i);
    assert.equal(a.hp, 100);
    assert.equal(a.stunnedUntil, 0);
    assert.equal(new Set(a.inventory.map((w) => w.id)).size, 3);
    for (const item of a.inventory)
      assert.equal(item.ammo, weaponById(item.id).mag);
    rolls.add(a.inventory.map((w) => w.id).join(","));
  }
  assert.ok(rolls.size > 60);
  assert.ok(WEAPONS.length >= 18);
});
test("hits are authoritative, consume ammunition, enforce cooldowns, and reload magazines", () => {
  const { room, a, b } = duel();
  equip(a, "pistol");
  assert.equal(room.shoot(a, 8200), true);
  assert.ok(b.hp < 100);
  const hp = b.hp;
  assert.equal(room.shoot(a, 8201), false);
  assert.equal(b.hp, hp);
  assert.equal(a.inventory[0].ammo, 11);
  a.inventory[0].ammo = 0;
  assert.equal(room.shoot(a, 8600), false);
  assert.equal(a.inventory[0].reloading, 9700);
  room.tick(9800, 0.02);
  assert.equal(a.inventory[0].ammo, 12);
  assert.equal(a.inventory[0].reloading, 0);
});
test("team damage is blocked and spawn protection ends when the protected player attacks", () => {
  const { room, a, b } = duel();
  equip(a, "pistol");
  b.team = a.team;
  room.shoot(a, 8200);
  assert.equal(b.hp, 100);
  b.team = "blue";
  b.protectedUntil = 99999;
  room.shoot(a, 8500);
  assert.equal(b.hp, 100);
  a.protectedUntil = 99999;
  room.shoot(a, 8800);
  assert.equal(a.protectedUntil, 0);
});
test("walls block gunfire; destroyable cover is shared and permanent for the round", () => {
  const { room, a, b } = duel(),
    map = room.getMap(),
    cover = map.boxes.find((b) => b.destructible);
  Object.assign(a, {
    x: cover.x - 5,
    y: 0,
    z: cover.z,
    yaw: -Math.PI / 2,
    pitch: -0.08,
  });
  Object.assign(b, { x: cover.x + 5, y: 0, z: cover.z });
  equip(a, "rail");
  room.shoot(a, 8200);
  assert.equal(b.hp, 100);
  assert.ok(cover.hp < 120);
  room.damageBox(cover, 500);
  assert.ok(room.snapshot().map.destroyed.includes(cover.id));
  room.shoot(a, 10000);
  assert.ok(b.hp < 100);
});
test("Death Note requires continuous aim and writing time, then a real elimination", () => {
  const { room, a, b, events } = duel();
  equip(a, "note");
  assert.equal(room.shoot(a, 8200), false);
  assert.equal(b.hp, 100);
  assert.equal(a.noteTarget, b.id);
  assert.equal(room.shoot(a, 9900), false);
  assert.equal(room.shoot(a, 10001), true);
  assert.equal(b.hp, 0);
  assert.equal(a.kills, 1);
  assert.equal(b.deaths, 1);
  assert.equal(room.snapshot().scores.red, 1);
  assert.ok(events.some((e) => e.type === "kill" && e.weaponId === "note"));
});
test("rockets travel through the shared simulation and cause splash damage", () => {
  const { room, a, b } = duel();
  equip(a, "rocket");
  room.shoot(a, 8200);
  assert.equal(room.projectiles.size, 1);
  for (let i = 0; i < 15; i++) room.tick(8250 + i * 50, 0.05);
  assert.ok(b.hp < 100);
  assert.equal(room.projectiles.size, 0);
});
test("Egg launcher destroys a broad area of cover without removing the arena boundary", () => {
  const { room, a } = duel();
  equip(a, "egg");
  a.pitch = -0.7;
  room.shoot(a, 8200);
  for (let i = 0; i < 20; i++) room.tick(8250 + i * 50, 0.05);
  const map = room.getMap();
  assert.ok(map.destroyed.length >= 2);
  assert.ok(
    map.boxes
      .filter((b) => b.kind === "boundary")
      .every((b) => !map.destroyed.includes(b.id)),
  );
});
test("banana peels arm, trip another player, impart momentum and expire", () => {
  const { room, a, b } = duel();
  equip(a, "peel");
  a.pitch = -0.7;
  room.shoot(a, 8200);
  for (let i = 0; i < 10; i++) room.tick(8250 + i * 50, 0.05);
  assert.ok(room.hazards.size > 0);
  const peel = [...room.hazards.values()][0];
  Object.assign(b, { x: peel.x, y: 0, z: peel.z, protectedUntil: 0 });
  room.tick(10000, 0.02);
  assert.ok(b.stunnedUntil > 10000);
  assert.ok(b.vy > 0);
  assert.equal(room.hazards.size, 0);
});
test("pickup pads replace only the equipped slot and cannot be collected remotely or twice", () => {
  const { room, a } = duel(),
    pad = [...room.pickups.values()][0],
    other = a.inventory[1].id;
  a.x = -45;
  a.z = -40;
  assert.equal(room.pickup(a, 8200), false);
  a.x = pad.x;
  a.z = pad.z;
  const id = pad.weapon;
  assert.equal(room.pickup(a, 8200), true);
  assert.equal(a.inventory[0].id, id);
  assert.equal(a.inventory[1].id, other);
  assert.ok(pad.readyAt > 8200);
  assert.equal(room.pickup(a, 8201), false);
});
test("deaths schedule automatic respawn with a different random loadout", () => {
  const { room, a, b } = duel();
  equip(a, "note");
  room.shoot(a, 8200);
  room.shoot(a, 10001);
  const old = b.inventory.map((w) => w.id).join(",");
  assert.equal(b.respawnAt, 10001 + RESPAWN_DELAY);
  room.tick(10002 + RESPAWN_DELAY, 0.02);
  assert.equal(b.hp, 100);
  assert.equal(b.respawnAt, 0);
  assert.notEqual(b.inventory.map((w) => w.id).join(","), old);
});
test("Frontlines moves a shared capture front and ends only when a team reaches the enemy base", () => {
  const { room, a, b } = duel("frontlines");
  b.hp = 0;
  b.respawnAt = Infinity;
  let now = 8200;
  for (let sector = 2; sector < 5; sector++) {
    const zone = room.snapshot().zones[sector];
    Object.assign(a, {
      x: zone.x,
      z: zone.z,
      y: groundAt(room.getMap(), zone.x, zone.z),
      input: {},
      lastInput: now,
    });
    for (let i = 0; i < 105; i++) {
      now += 50;
      a.lastInput = now;
      room.tick(now, 0.05);
    }
  }
  const snap = room.snapshot();
  assert.equal(snap.phase, "results");
  assert.equal(snap.winner, "red");
});
test("Secure captures zones, scores held objectives and pauses contested capture", () => {
  const { room, a, b } = duel("secure"),
    zone = room.snapshot().zones[0];
  b.hp = 0;
  b.respawnAt = Infinity;
  Object.assign(a, {
    x: zone.x,
    z: zone.z,
    y: groundAt(room.getMap(), zone.x, zone.z),
  });
  let now = 8200;
  for (let i = 0; i < 150; i++) {
    now += 50;
    a.lastInput = now;
    room.tick(now, 0.05);
  }
  assert.equal(room.snapshot().zones[0].owner, "red");
  assert.ok(room.snapshot().scores.red > 0);
  Object.assign(b, {
    hp: 100,
    x: a.x,
    z: a.z,
    y: a.y,
    respawnAt: 0,
    protectedUntil: 0,
  });
  const before = room.snapshot().zones[0].progress;
  room.tick(now + 50, 0.05);
  assert.equal(room.snapshot().zones[0].progress, before);
  assert.equal(room.snapshot().zones[0].contested, true);
});
test("map rotations avoid consecutive repeats and use next-mode votes", () => {
  const { room, a } = duel();
  let last = room.getMap().id;
  const maps = new Set([last]);
  for (let i = 0; i < 12; i++) {
    a.vote = "secure";
    room.start(20000 + i * 10000, true);
    const next = room.getMap().id;
    assert.notEqual(next, last);
    assert.equal(room.getMode(), "secure");
    maps.add(next);
    last = next;
  }
  assert.equal(maps.size, 4);
});
test("maps are deterministic, include usable spawns and maintain a playable central route", () => {
  for (const definition of MAPS) {
    const map = createMap(definition.id, 123);
    assert.deepEqual(map, createMap(definition.id, 123));
    assert.ok(map.boxes.length > 15);
    assert.ok(map.pads.length >= 4);
    for (const team of ["red", "blue"])
      for (const [x, z] of map.spawns[team])
        assert.ok(!collides(map, x, 0, z), `${map.id} ${team} spawn`);
    for (const x of [-32, -16, 0, 16, 32])
      assert.ok(
        !collides(map, x, groundAt(map, x, 0), 0),
        `${map.id} objective ${x}`,
      );
  }
});
test("shared movement normalizes diagonals, jumps, lands and respects solid collision", () => {
  const map = createMap("depot", 1),
    a = { x: -44, y: 0, z: -39, yaw: 0, grounded: true },
    b = { ...a };
  for (let i = 0; i < 30; i++) {
    move(a, { forward: true }, map, 1 / 60);
    move(b, { forward: true, right: true }, map, 1 / 60);
  }
  assert.ok(
    Math.abs(Math.hypot(a.x + 44, a.z + 39) - Math.hypot(b.x + 44, b.z + 39)) <
      0.1,
  );
  move(a, { jump: true }, map, 1 / 60);
  assert.ok(a.y > 0);
  for (let i = 0; i < 120; i++) move(a, {}, map, 1 / 60);
  assert.equal(a.y, 0);
  assert.equal(a.grounded, true);
  a.x = -50.5;
  for (let i = 0; i < 60; i++) move(a, { left: true }, map, 1 / 60);
  assert.ok(a.x > -51);
});
test("ray intersection handles ramps and proximity audio stays bounded", () => {
  const ramp = { x: 0, z: 0, w: 4, h: 3, d: 12, ramp: true };
  assert.ok(
    Number.isFinite(
      boxRay({ x: 0, y: 1, z: -10 }, { x: 0, y: 0, z: 1 }, ramp, 30),
    ),
  );
  assert.equal(
    boxRay({ x: 6, y: 1, z: -10 }, { x: 0, y: 0, z: 1 }, ramp, 30),
    Infinity,
  );
  assert.equal(voiceGain({ x: 0, z: 0 }, { x: 40, z: 0 }), 0);
  assert.equal(voiceGain({ x: 0, z: 0 }, { x: 2, z: 0 }), 1);
});

test("dense map layouts keep spawn and objective routes connected across seeds", () => {
  for (const definition of MAPS)
    for (const seed of [1, 81, 123, 999]) {
      const map = createMap(definition.id, seed),
        step = 1.5,
        minX = -48,
        minZ = -42,
        nx = 65,
        nz = 57,
        heights = new Float32Array(nx * nz);
      for (let iz = 0; iz < nz; iz++)
        for (let ix = 0; ix < nx; ix++)
          heights[iz * nx + ix] = groundAt(
            map,
            minX + ix * step,
            minZ + iz * step,
          );
      const index = (x, z) =>
        Math.round((z - minZ) / step) * nx + Math.round((x - minX) / step);
      const seen = new Set(),
        queue = [index(-44, 0)];
      seen.add(queue[0]);
      for (let at = 0; at < queue.length; at++) {
        const current = queue[at],
          ix = current % nx,
          iz = Math.floor(current / nx);
        for (const [dx, dz] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const x = ix + dx,
            z = iz + dz;
          if (x < 0 || x >= nx || z < 0 || z >= nz) continue;
          const next = z * nx + x;
          if (seen.has(next) || heights[next] - heights[current] > 1.84)
            continue;
          if (collides(map, minX + x * step, heights[next], minZ + z * step))
            continue;
          seen.add(next);
          queue.push(next);
        }
      }
      assert.ok(map.boxes.length >= 70, definition.id + " cover density");
      for (const [x, z] of [
        ...Object.values(map.spawns).flat(),
        [-32, 0],
        [-16, 0],
        [0, 0],
        [16, 0],
        [32, 0],
        [-16, -18],
        [18, -18],
        [0, 15],
      ]) {
        assert.ok(
          seen.has(index(x, z)),
          `${definition.id} seed ${seed}: route to ${x},${z}`,
        );
      }
    }
});
