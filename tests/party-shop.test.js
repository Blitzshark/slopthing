import test from "node:test";
import assert from "node:assert/strict";
import { accountStore } from "../accounts.js";
import { gameRoom } from "../minigames.js";
import {
  environmentAt,
  roundPhase,
  ARENA,
  GAMES,
  SHOP_ITEMS,
  partyInput,
} from "../public/shared.js";
test("party rounds teach rules, share a countdown, lock movement, and ready up together", () => {
  const room = gameRoom(),
    a = { id: "a", username: "Alice", x: 0, z: 12, vx: 0, vz: 0 },
    b = { id: "b", username: "Bob", x: 0, z: 12 };
  room.join(a, "coin-1", 1000);
  room.join(b, "coin-1", 2000);
  let round = room.snapshot();
  assert.equal(roundPhase(round, 2000), "intro");
  const before = { x: a.x, z: a.z };
  room.control(a, { right: true }, 1, 3000);
  assert.deepEqual({ x: a.x, z: a.z }, before);
  room.ready("a");
  room.ready("b");
  room.tick(
    new Map([
      ["a", a],
      ["b", b],
    ]),
    5000,
    0.1,
  );
  round = room.snapshot();
  assert.equal(round.start, 8000);
  assert.equal(roundPhase(round, 6000), "countdown");
  assert.throws(() => room.join({ id: "late" }, "coin-1", 6500), /started/);
  room.control(a, { right: true }, 0.2, 8100);
  assert.ok(a.x > before.x);
  assert.equal(roundPhase(round, 8100), "play");
  room.control(a, { right: true }, 50, 9000);
  assert.ok(a.x <= ARENA.x + 19);
  assert.equal(
    partyInput({ forward: true, right: true, sprint: true }, "sprint").forward,
    false,
  );
  assert.deepEqual(partyInput({ right: true }, "reaction"), {});
});
test("completed party games award results once and rank tied players fairly", () => {
  const awards = [],
    room = gameRoom({ onFinish: (r) => awards.push(r) }),
    a = { id: "a", accountId: "account", username: "Alice", x: 0, z: 0 },
    b = { id: "b", username: "Bob", x: 0, z: 0 };
  room.join(a, "zone-1", 0);
  room.join(b, "zone-1", 1000);
  const start = room.snapshot().start;
  // The moving zone is authoritative: both players occupy it for six seconds.
  for (let i = 0; i < 60; i++) {
    const elapsed = i / 10;
    for (const p of [a, b]) {
      p.x = ARENA.x + Math.sin(elapsed * 0.25) * 11;
      p.z = ARENA.z + Math.cos(elapsed * 0.21) * 11;
    }
    room.tick(
      new Map([
        ["a", a],
        ["b", b],
      ]),
      start + i * 100,
      0.1,
    );
  }
  room.tick(
    new Map([
      ["a", a],
      ["b", b],
    ]),
    room.snapshot().end + 1,
    0.1,
  );
  room.tick(
    new Map([
      ["a", a],
      ["b", b],
    ]),
    room.snapshot().end + 2,
    0.1,
  );
  assert.equal(awards.length, 1);
  assert.equal(awards[0].players[0].rank, 1);
  assert.equal(awards[0].players[1].rank, 1);
  assert.equal(awards[0].players[0].coins, 30);
  assert.equal(roundPhase(room.snapshot(), room.snapshot().end), "results");
});
test("accessory purchases debit the server price once, enforce ownership, and equip saved slots", async () => {
  const db = accountStore(":memory:");
  try {
    const a = await db.register("Shopper", "long-enough-password", {
      hat: "crown",
    });
    assert.equal(db.publicAccount(a).coins, 100);
    assert.equal(JSON.parse(a.appearance).hat, "none");
    assert.throws(() => db.equip(a, "crown"), /Buy/);
    assert.throws(() => db.purchase(a, "crown"), /Not enough/);
    assert.equal(db.publicAccount(a).coins, 100);
    db.purchase(a, "cap");
    db.purchase(a, "cap");
    assert.equal(db.publicAccount(a).coins, 60);
    assert.deepEqual(db.publicAccount(a).inventory, ["cap"]);
    const equipped = db.equip(a, "cap");
    assert.equal(JSON.parse(equipped.appearance).hat, "cap");
    assert.equal(db.authorizeLook(a, { hat: "crown" }).hat, "none");
    assert.equal(db.authorizeLook(a, { hat: "cap" }).hat, "cap");
    db.saveLook(a, { hat: "wings", back: "backpack" });
    assert.equal(db.authorizeLook(a, { back: "backpack" }).back, "none");
    assert.equal(db.reward(a.id, "round1", 30), true);
    assert.equal(db.reward(a.id, "round1", 30), false);
    assert.equal(db.publicAccount(a).coins, 90);
    assert.equal(JSON.parse(db.equip(equipped, "hat").appearance).hat, "none");
  } finally {
    db.close();
  }
});
test("day and night and all weather types follow one deterministic clock", () => {
  const noon = environmentAt((18 * 60 * 1000) / 4),
    night = environmentAt(18 * 60 * 1000 * 0.75);
  assert.ok(noon.daylight > 0.95);
  assert.ok(night.daylight < 0.1);
  const weather = new Set();
  for (let i = 0; i < 20; i++) {
    const now = i * 240000 + 120000,
      a = environmentAt(now),
      b = environmentAt(now);
    assert.deepEqual(a, b);
    weather.add(a.weather);
    assert.equal(a.intensity, 1);
    assert.ok(a.hour >= 0 && a.hour < 24);
  }
  assert.deepEqual([...weather].sort(), [
    "clear",
    "cloudy",
    "rain",
    "snow",
    "storm",
  ]);
  const periods = Array.from(
    { length: 20 },
    (_, i) => environmentAt(i * 240000 + 120000).weather,
  );
  assert.ok(
    periods.filter((w) => w === "clear").length >
      periods.filter((w) => w !== "clear").length,
  );
  assert.equal(SHOP_ITEMS.length, 8);
  assert.equal(new Set(GAMES.map((g) => g.id)).size, 108);
});
test("owned accessories, equipped slots and currency survive a database restart", async () => {
  const { mkdtempSync, rmSync } = await import("node:fs"),
    { tmpdir } = await import("node:os"),
    { join } = await import("node:path");
  const dir = mkdtempSync(join(tmpdir(), "placeholder-shop-"));
  let db;
  try {
    const file = join(dir, "accounts.sqlite");
    db = accountStore(file);
    const a = await db.register("KeepStyle", "long-enough-password", {}),
      token = db.session(a);
    db.purchase(a, "cap");
    db.equip(a, "cap");
    db.reward(a.id, "test-round", 30);
    db.close();
    db = accountStore(file);
    const account = db.publicAccount(db.current(token));
    assert.equal(account.coins, 90);
    assert.deepEqual(account.inventory, ["cap"]);
    assert.equal(account.appearance.hat, "cap");
    assert.equal(db.reward(a.id, "test-round", 30), false);
  } finally {
    db?.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
