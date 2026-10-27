import test from "node:test";
import assert from "node:assert/strict";
import {
  move,
  canStand,
  WORLD_LIMIT,
  terrainHeight,
  chunkDecorations,
  biomeAt,
  HOUSES,
  GAMES,
  ARENA,
  gamePoint,
  zonePoint,
  hazards,
  colorRound,
  tileColor,
  reactionTiming,
} from "../public/shared.js";
import { gameRoom } from "../minigames.js";
import { accountStore } from "../accounts.js";
test("smooth movement, open house doors, solid walls and open world gates", () => {
  const h = HOUSES[0];
  assert.equal(canStand(h.x, h.z), true);
  assert.equal(canStand(h.x, h.z + h.d / 2), true);
  assert.equal(canStand(h.x - h.w / 2, h.z), false);
  assert.equal(canStand(0, 91), true);
  assert.equal(canStand(30, 91), false);
  assert.equal(canStand(91, 17), true);
  assert.equal(canStand(91, -40), false);
  assert.equal(canStand(0, 300), true);
  const p = { x: 0, z: 105 };
  for (let i = 0; i < 120; i++) move(p, { backward: true }, 0, 1 / 60);
  assert.ok(p.z > 117);
  const a = { x: 0, z: 20 },
    b = { ...a };
  for (let i = 0; i < 30; i++) {
    move(a, { forward: true }, 0, 1 / 60);
    move(b, { forward: true, right: true }, 0, 1 / 60);
  }
  assert.ok(
    Math.abs(Math.hypot(a.x, a.z - 20) - Math.hypot(b.x, b.z - 20)) < 0.001,
  );
  const before = a.vz;
  move(a, {}, 0, 1 / 60);
  assert.ok(Math.abs(a.vz) < Math.abs(before) && Math.abs(a.vz) > 0);
});
test("procedural chunks are deterministic, seamless and include different landscapes", () => {
  assert.deepEqual(chunkDecorations(8, -3), chunkDecorations(8, -3));
  assert.notDeepEqual(chunkDecorations(8, -3), chunkDecorations(9, -3));
  assert.equal(terrainHeight(0, 300), 0);
  assert.equal(terrainHeight(165, 0), 0);
  const biomes = new Set();
  for (let x = -2000; x <= 2000; x += 150) {
    biomes.add(biomeAt(x, 1000));
    assert.ok(Number.isFinite(terrainHeight(x, 1000)));
  }
  assert.ok(biomes.size >= 2);
  const x = 512,
    z = 319;
  assert.ok(
    Math.abs(terrainHeight(x - 0.0001, z) - terrainHeight(x + 0.0001, z)) <
      0.01,
  );
});
test("108 unique playable challenges have valid objectives and server scoring", () => {
  assert.equal(new Set(GAMES.map((g) => g.id)).size, 108);
  assert.equal(new Set(GAMES.map((g) => g.type)).size, 9);
  for (const g of GAMES) {
    const room = gameRoom(),
      p = { id: "a", username: "Alice", x: 0, z: 10, input: {} },
      players = new Map([["a", p]]);
    room.join(p, g.id, 0);
    const start = room.snapshot().start;
    const t = start + 1000;
    if (["coin", "checkpoint"].includes(g.type))
      Object.assign(p, gamePoint(g, 0));
    if (g.type === "memory") {
      Object.assign(p, gamePoint(g, 0));
      room.tick(players, start + 7000, 0.1);
    } else if (g.type === "zone") Object.assign(p, zonePoint(g, 1));
    else if (g.type === "sprint")
      Object.assign(p, { x: ARENA.x + 14, z: ARENA.z });
    else if (g.type === "orbit")
      Object.assign(p, {
        x: ARENA.x + Math.cos(0.4 * g.difficulty) * 12,
        z: ARENA.z + Math.sin(0.4 * g.difficulty) * 12,
      });
    else if (g.type === "color") {
      const c = colorRound(g, 4.1);
      let found = false;
      for (let x = ARENA.x - 17.5; x < ARENA.x + 20 && !found; x += 5)
        for (let z = ARENA.z - 17.5; z < ARENA.z + 20; z += 5)
          if (tileColor(x, z) === c.color) {
            Object.assign(p, { x, z });
            found = true;
            break;
          }
      room.tick(players, start + 4100, 0.1);
    } else if (g.type === "reaction") {
      const timing = reactionTiming(g, 0);
      room.action(p, start + (timing.goAt + 0.1) * 1000);
    }
    if (!["memory", "color", "reaction"].includes(g.type))
      room.tick(players, t, 0.5);
    assert.ok(
      room.snapshot().players[0].score > 0,
      g.id + " scores on its intended action",
    );
    room.tick(players, 100000, 0.1);
    assert.equal(room.snapshot().results, true);
  }
});
test("username can change after 30 days and is locked again after a rename", async () => {
  const accounts = accountStore(":memory:");
  try {
    const a = await accounts.register("alice", "long-enough-password", {});
    assert.throws(() => accounts.rename(a, "newalice"), /change your username/);
    a.renamed_at = Date.now() - 31 * 86400000;
    const renamed = accounts.rename(a, "newalice");
    assert.equal(renamed.username, "newalice");
    assert.throws(
      () => accounts.rename(renamed, "another"),
      /change your username/,
    );
  } finally {
    accounts.close();
  }
});
test("account data and sessions survive reopening the SQLite database", async () => {
  const { mkdtempSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const dir = mkdtempSync(join(tmpdir(), "placeholder-accounts-"));
  let db;
  try {
    const file = join(dir, "accounts.sqlite");
    db = accountStore(file);
    const a = await db.register("persistent", "long-enough-password", {
      shirt: "#aabbcc",
    });
    const token = db.session(a);
    db.close();
    db = accountStore(file);
    assert.equal(db.current(token).username, "persistent");
    assert.equal(JSON.parse(db.current(token).appearance).shirt, "#aabbcc");
    assert.equal(
      (await db.login("persistent", "long-enough-password")).id,
      a.id,
    );
  } finally {
    db?.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
