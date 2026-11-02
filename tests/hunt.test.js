import test from "node:test";
import assert from "node:assert/strict";
import { Hunt, saveProfile, loadProfile } from "../hunt.js";
import { makeMap, rayBox, blocked } from "../public/hunt-world.js";
function room(n = 2, mode = "props") {
  const r = new Hunt("TEST", mode, { random: () => 0.999 });
  for (let i = 0; i < n; i++) r.join("p" + i, "P" + i);
  r.start();
  return r;
}
function duel() {
  const r = room(),
    h = r.players.get(r.hunter),
    p = [...r.players.values()].find((p) => p.role === "prop");
  for (const [id, q] of r.players) {
    if (q !== h && q !== p) r.players.delete(id);
    else q.bot = false;
  }
  r.guesses = 3;
  r.phase = "hunt";
  r.map.walls = [];
  r.decoys = [];
  Object.assign(h, { x: 0, z: 0, yaw: 0, pitch: -Math.atan(1.05 / 6) });
  Object.assign(p, { x: 0, z: -6, kind: "crate", scale: 1, yaw: 0 });
  return { r, h, p };
}
test("one hunter, hidden humans, hide countdown, and minimum three guesses", () => {
  const r = room();
  assert.equal(
    [...r.players.values()].filter((p) => p.role === "hunter").length,
    1,
  );
  assert.equal(r.phase, "hide");
  assert.equal(r.guesses, 7);
  r.tick(21);
  assert.equal(r.phase, "hunt");
  assert.equal(r.endsAt, r.time + 150);
});
test("guess allowance scales and bots fill empty slots for solo and multiplayer", () => {
  const r = room(8);
  assert.equal(r.guesses, 7);
  const solo = room(1);
  assert.equal(solo.players.size, 8);
  assert.equal([...solo.players.values()].filter((p) => p.bot).length, 7);
});
test("three misses end the round; cooldown prevents spam; hiding phase rejects shots", () => {
  const { r, h } = duel();
  r.phase = "hide";
  r.shoot(h);
  assert.equal(r.guesses, 3);
  r.phase = "hunt";
  h.pitch = 1;
  r.shoot(h);
  r.shoot(h);
  assert.equal(r.guesses, 2);
  r.time += 1;
  r.shoot(h);
  r.time += 1;
  r.shoot(h);
  assert.equal(r.phase, "results");
  assert.equal(r.winner, "props");
  assert.equal(h.coins, 25);
});
test("finding hidden players refunds a shot and awards hunter win", () => {
  const { r, h, p } = duel();
  r.shoot(h);
  assert.equal(p.alive, false);
  assert.equal(r.guesses, 3);
  assert.equal(r.winner, "hunter");
  assert.equal(h.coins, 75);
  assert.equal(h.wins, 1);
});
test("walls and innocent props occlude hidden players", () => {
  for (const wall of [true, false]) {
    const { r, h, p } = duel();
    if (wall) r.map.walls = [{ x: 0, z: -3, w: 3, d: 1, h: 3 }];
    else r.decoys = [{ x: 0, z: -3, kind: "crate", scale: 2, yaw: 0 }];
    r.shoot(h);
    assert.equal(p.alive, true);
    assert.equal(r.guesses, 2);
  }
});
test("props cannot fire, move while locked, exceed resize bounds, or overwrite rotation with view input", () => {
  const { r, p } = duel();
  r.shoot(p);
  assert.equal(r.guesses, 3);
  r.input(p, { x: 1, yaw: 1, rotate: 1, scale: 1 });
  r.tick(0.5);
  assert.ok(p.yaw > 0.5);
  assert.ok(p.scale <= 1.2);
  assert.notEqual(p.yaw, 1);
  r.action(p, { action: "lock" });
  const x = p.x,
    z = p.z,
    scale = p.scale;
  r.tick(0.5);
  assert.equal(p.x, x);
  assert.equal(p.z, z);
  assert.equal(p.scale, scale);
  r.action(p, { action: "lock" });
  for (let i = 0; i < 20; i++) {
    r.input(p, { scale: 1 });
    r.tick(0.1);
  }
  assert.equal(p.scale, 1.2);
});
test("round reset changes layout, draws hunter again, and late humans replace live bots", () => {
  const r = room();
  const old = r.hunter,
    seed = r.map.seed;
  r.join("late", "Late");
  assert.equal(r.players.get("late").alive, true);
  r.finish("props", "test");
  r.tick(11);
  assert.notEqual(r.map.seed, seed);
  r.random = () => 0;
  r.start();
  assert.notEqual(r.hunter, old);
  assert.equal(r.players.get("late").alive, true);
});
test("disconnects transfer live roles to bots without ending the round", () => {
  const r = room(),
    hunter = r.hunter;
  r.leave(hunter);
  assert.equal(r.players.get(hunter).bot, true);
  assert.equal(r.phase, "hide");
  assert.equal(r.players.size, 8);
});
test("signed armory saves reject tampering and enforce unlock costs", () => {
  const r = room(),
    p = r.players.get(r.hunter);
  assert.throws(
    () => r.action(p, { action: "buy", weapon: "sniper" }),
    /credits/,
  );
  assert.throws(
    () => r.action(p, { action: "buy", weapon: "__proto__" }),
    /Unknown weapon/,
  );
  assert.throws(
    () => r.action(p, { action: "buy", weapon: "constructor" }),
    /Unknown weapon/,
  );
  p.coins = 250;
  r.action(p, { action: "buy", weapon: "sniper" });
  assert.equal(p.coins, 30);
  assert.ok(p.unlocks.includes("sniper"));
  const token = saveProfile(p);
  assert.deepEqual(loadProfile(token).unlocks, ["pistol", "sniper"]);
  assert.equal(loadProfile(token + "x").coins, 0);
  assert.equal(loadProfile("garbage").coins, 0);
});
test("animal rounds use matching wandering decoys and free player transforms", () => {
  const r = room(2, "animals");
  assert.ok(r.decoys.every((o) => o.kind.startsWith("farm_")));
  const o = r.decoys.find(
    (o) =>
      !blocked(
        r.map,
        o.x - Math.sin(o.heading) * 0.2,
        o.z - Math.cos(o.heading) * 0.2,
        0.7,
      ),
  );
  o.pauseUntil = r.time + 0.01;
  const x = o.x,
    z = o.z;
  r.tick(0.1);
  assert.ok(o.x !== x || o.z !== z);
  assert.ok(
    [...r.players.values()]
      .filter((p) => p.role === "prop")
      .every((p) => p.kind.startsWith("farm_")),
  );
});
test("maps are seeded and all props avoid solid structures; ray handles parallel axes", () => {
  assert.deepEqual(makeMap(123), makeMap(123));
  assert.notDeepEqual(makeMap(123), makeMap(124));
  for (let seed = 1; seed < 30; seed++) {
    const map = makeMap(seed);
    assert.ok(map.objects.length > 50);
    for (const o of map.objects)
      assert.equal(blocked(map, o.x, o.z, 0.7), false);
  }
  assert.equal(
    rayBox(
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: -1 },
      { x: 5, y: 0, z: -5, w: 1, h: 1, d: 1 },
    ),
    Infinity,
  );
});
test("hunter is picked by a random draw including filled bot seats", () => {
  const selected = new Set();
  for (let n = 0; n < 8; n++) {
    const r = new Hunt("TEST", "props", { random: () => n / 8 + 0.001 });
    r.join("human", "Human");
    const expected = [...r.players.keys()][n];
    r.start();
    assert.equal(r.hunter, expected);
    selected.add(r.hunter);
  }
  assert.equal(selected.size, 8);
});
test("ready room hides live disguises, allows room movement, rejects firing, and releases at countdown", () => {
  const r = room(),
    h = r.players.get(r.hunter);
  assert.equal(h.z, 36);
  const privateState = r.snapshot(h.id);
  assert.equal(privateState.players.length, 1);
  assert.equal(privateState.objects.length, 0);
  assert.equal(privateState.counts.hidden, 7);
  for (let n = 0; n < 100; n++) {
    r.input(h, { z: 1, yaw: 0 });
    r.tick(0.1);
  }
  assert.ok(h.z > 32 && h.z < 40);
  const guesses = r.guesses;
  r.shoot(h);
  assert.equal(r.guesses, guesses);
  r.tick(11);
  assert.equal(r.phase, "hunt");
  assert.ok(Math.hypot(h.x, h.z) < 1);
  assert.equal(r.snapshot(h.id).players.length, 8);
});
test("launcher projectiles consume one guess and can refund a direct hit only after traveling", () => {
  const { r, h, p } = duel();
  h.weapon = "rpg";
  r.shoot(h);
  assert.equal(r.guesses, 2);
  assert.equal(p.alive, true);
  assert.equal(r.projectiles.length, 1);
  for (let i = 0; i < 20 && r.phase === "hunt"; i++) r.tick(1 / 30);
  assert.equal(p.alive, false);
  assert.equal(r.guesses, 3);
  assert.equal(r.projectiles.length, 0);
  assert.equal(r.winner, "hunter");
});
test("last rocket does not end the round until it lands", () => {
  const { r, h } = duel();
  r.guesses = 1;
  h.weapon = "rpg";
  h.pitch = -1;
  r.shoot(h);
  assert.equal(r.phase, "hunt");
  for (let i = 0; i < 30 && r.phase === "hunt"; i++) r.tick(1 / 30);
  assert.equal(r.winner, "props");
});
test("bot hunter patrols and spends guesses without exceeding the budget", () => {
  const r = new Hunt("BOT", "props", { random: () => 0.25 });
  r.join("human", "Human");
  r.start();
  const h = r.players.get(r.hunter);
  assert.equal(h.bot, true);
  r.tick(21);
  const start = { x: h.x, z: h.z },
    budget = r.guesses;
  for (let i = 0; i < 60 * 30 && r.phase === "hunt"; i++) r.tick();
  assert.ok(Math.hypot(h.x - start.x, h.z - start.z) > 1);
  assert.ok(r.guesses < budget || r.events.some((e) => e.type === "shot"));
  assert.ok(r.guesses >= 0);
});
test("humans replace all bot seats including an active bot hunter without inflating the room", () => {
  const r = new Hunt("JOIN", "props", { random: () => 0 });
  for (let i = 0; i < 7; i++) r.join("h" + i, "Human");
  r.start();
  assert.equal(r.players.get(r.hunter).bot, true);
  r.join("last", "Last");
  assert.equal(r.players.size, 8);
  assert.equal([...r.players.values()].filter((p) => p.bot).length, 0);
  assert.equal(r.hunter, "last");
  assert.equal(r.players.get("last").role, "hunter");
});
test("denser seeded layouts keep hunter routes to scenery reachable", async () => {
  const { route } = await import("../public/hunt-world.js");
  for (let seed = 1; seed <= 10; seed++) {
    const map = makeMap(seed);
    assert.ok(map.objects.length >= 110);
    for (const o of map.objects.filter((_, i) => i % 13 === 0))
      assert.ok(
        route(map, { x: 0, z: 0 }, o).length > 0,
        "seed " + seed + " object " + o.id,
      );
  }
});
