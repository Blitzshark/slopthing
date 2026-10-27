import test from "node:test";
import assert from "node:assert/strict";
import { bossRoom } from "../bosses.js";
import { ATTACKS, attackShapes, hitShape } from "../public/boss-rules.js";
import { BOSS_ARENA as A, terrainHeight } from "../public/shared.js";
import { teleportRequests } from "../social.js";
import { accountStore } from "../accounts.js";
const player = (id, x = 0, z = 13) => ({
  id,
  username: id,
  x,
  z,
  yaw: 0,
  vx: 0,
  vz: 0,
});
test("all 36 boss attacks provide finite telegraphs with distinct collision families", () => {
  assert.equal(ATTACKS.length, 36);
  assert.equal(new Set(ATTACKS.map((p) => p.id)).size, 36);
  for (const pattern of ATTACKS) {
    const attack = {
      pattern,
      seed: 3,
      targets: [{ x: A.x + 10, z: A.z + 12 }],
    };
    for (const time of [0, 1, 2.5]) {
      const shapes = attackShapes(attack, time);
      assert.ok(shapes.length > 0, pattern.id);
      for (const s of shapes) {
        assert.ok(Number.isFinite(s.x) && Number.isFinite(s.z));
        assert.equal(typeof hitShape(s, A.x + 12, A.z + 12), "boolean");
      }
    }
  }
  assert.equal(hitShape({ kind: "circle", x: 0, z: 0, r: 4 }, 0, 0), true);
  assert.equal(
    hitShape({ kind: "circle", x: 0, z: 0, r: 4, outside: true }, 0, 0),
    false,
  );
  assert.equal(
    hitShape(
      { kind: "line", x: 0, z: 0, angle: Math.PI / 4, width: 2, length: 30 },
      8,
      8,
    ),
    true,
  );
  assert.equal(terrainHeight(A.x, A.z), 0);
});
test("boss co-op uses shared health, bounded movement, fair shot cooldowns and optional bots", () => {
  const room = bossRoom(),
    a = player("Alice"),
    b = player("Bob"),
    start = 10000;
  room.join(a, "astral", 2, start);
  room.join(b, "astral", 0, start + 100);
  let state = room.snapshot(start);
  assert.equal(state.players.length, 4);
  assert.equal(state.players.filter((p) => p.bot).length, 2);
  assert.equal(room.fire("Alice", start), false);
  const players = new Map([
      ["Alice", a],
      ["Bob", b],
    ]),
    now = state.start + 1;
  assert.equal(room.fire("Alice", now), true);
  assert.equal(room.fire("Alice", now + 10), false);
  room.tick(players, now, 0.016);
  state = room.snapshot(now);
  assert.ok(state.hp < state.maxHp);
  assert.equal(state.attacks.length, 1);
  assert.equal(state.attacks[0].active, false);
  assert.throws(() => room.join(player("late"), "astral", 0, now), /underway/);
  for (let i = 0; i < 600; i++)
    room.control(a, { right: true, sprint: true }, 1 / 60, now + i * 17);
  assert.ok(Math.hypot(a.x - A.x, a.z - A.z) <= A.radius);
  room.leave(a);
  assert.equal(a.party, false);
  room.leave(b);
  assert.equal(room.snapshot(now), null);
});
test("a boss victory rewards exactly once and bots can deal real damage", () => {
  const wins = [],
    room = bossRoom({ onVictory: (f) => wins.push(f) }),
    a = player("Alice");
  a.accountId = "account";
  room.join(a, "forge", 1, 10000);
  const players = new Map([["Alice", a]]),
    start = room.snapshot(10000).start;
  // Keep the human safely moving while exercising the complete authoritative fight.
  for (
    let i = 0;
    i < 3000 && room.snapshot(start + i * 300).status === "active";
    i++
  ) {
    const now = start + i * 300;
    a.x = A.x + Math.cos(i * 0.37) * 28;
    a.z = A.z + Math.sin(i * 0.37) * 28;
    room.fire("Alice", now);
    room.tick(players, now, 0.3);
    const m = room.member("Alice");
    if (m.hp <= 0) m.hp = 100;
  }
  const state = room.snapshot(start + 900000);
  assert.equal(state.status, "victory");
  assert.equal(wins.length, 1);
  assert.ok(state.players.some((p) => p.bot && p.damage > 0));
  room.tick(players, start + 900001, 0.1);
  assert.equal(wins.length, 1);
});
test("TP requires target consent, expires, rejects third-party acceptance and cancels after activity changes", () => {
  const tp = teleportRequests(),
    a = player("Alice"),
    b = player("Bob", 30, 17),
    stranger = player("Mallory"),
    players = new Map([
      ["Alice", a],
      ["Bob", b],
      ["Mallory", stranger],
    ]);
  const r = tp.request(a, b, 10000);
  assert.equal(a.x, 0);
  assert.throws(
    () => tp.respond(r.id, stranger, true, players, 10001),
    /expired/,
  );
  assert.equal(tp.incoming("Bob", 10001).length, 1);
  tp.respond(r.id, b, true, players, 11000);
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) <= 3);
  const r2 = tp.request(a, b, 30000);
  assert.throws(() => tp.respond(r2.id, b, true, players, 61000), /expired/);
  const r3 = tp.request(a, b, 70000);
  b.party = true;
  assert.throws(() => tp.respond(r3.id, b, true, players, 70001), /on foot/);
});
test("friends require acceptance and home/settings profiles are persisted safely", async () => {
  const db = accountStore(":memory:");
  try {
    const a = await db.register("Alice", "long-test-password", {}),
      b = await db.register("Bob", "long-test-password", {});
    db.friend(a, "request", "bob");
    assert.equal(db.social(b).incoming[0].id, a.id);
    assert.equal(db.social(a).friends.length, 0);
    db.friend(b, "accept", a.id);
    assert.equal(db.social(a).friends[0].username, "Bob");
    assert.throws(() => db.friend(a, "request", "Alice"), /own account/);
    db.friend(a, "remove", b.id);
    assert.equal(db.social(b).friends.length, 0);
    db.saveProfile(a, {
      home: { x: 0, z: 20 },
      position: { x: 0, z: 25 },
      settings: {
        music: false,
        musicVolume: 100,
        mouseFree: true,
        unknown: "ignored",
      },
    });
    const p = db.profile(a.id);
    assert.equal(p.home.z, 20);
    assert.equal(p.position.z, 25);
    assert.equal(p.settings.musicVolume, 1);
    assert.equal(p.settings.unknown, undefined);
    assert.throws(() => db.saveProfile(a, { home: { x: NaN, z: 2 } }), /safe/);
  } finally {
    db.close();
  }
});
test("boss warnings become damage and a dodge grants only a short invulnerability window", () => {
  const room = bossRoom(),
    p = player("Alice"),
    players = new Map([["Alice", p]]);
  room.join(p, "astral", 0, 10000);
  const start = room.snapshot(10000).start;
  room.tick(players, start, 0.016);
  const attack = room.snapshot(start).attacks[0];
  const hazard = attack.shapes[0];
  p.x = hazard.x;
  p.z = hazard.z;
  room.tick(players, attack.start + 1, 0.016);
  const hurt = room.member(p.id).hp;
  assert.ok(hurt < 100);
  const later = attack.start + 1100;
  room.control(p, { sprint: true }, 0.001, later);
  room.tick(players, later, 0.016);
  assert.equal(room.member(p.id).hp, hurt);
  room.tick(players, later + 400, 0.016);
  assert.ok(room.member(p.id).hp < hurt);
});
test("friends and saved home/audio settings survive reopening the database", async () => {
  const { mkdtempSync, rmSync } = await import("node:fs"),
    { tmpdir } = await import("node:os"),
    { join } = await import("node:path");
  const dir = mkdtempSync(join(tmpdir(), "placeholder-social-"));
  let db;
  try {
    const file = join(dir, "save.sqlite");
    db = accountStore(file);
    const a = await db.register("Alice", "long-test-password", {}),
      b = await db.register("Bob", "long-test-password", {}),
      token = db.session(a);
    db.friend(a, "request", "Bob");
    db.friend(b, "accept", a.id);
    db.saveProfile(a, {
      home: { x: 0, z: 20 },
      position: { x: 0, z: 24 },
      settings: { music: false, musicVolume: 0.12 },
    });
    db.close();
    db = accountStore(file);
    const current = db.current(token);
    assert.equal(db.social(current).friends[0].username, "Bob");
    assert.equal(db.profile(current.id).home.z, 20);
    assert.equal(db.profile(current.id).position.z, 24);
    assert.equal(db.profile(current.id).settings.music, false);
  } finally {
    db?.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
