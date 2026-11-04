import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  writeFileSync,
  readFileSync,
  mkdirSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { WebSocket } from "ws";
import { createGameServer } from "../server.js";
import { accountStorage, migrateAccountStore } from "../storage.js";
import { Match } from "../battle.js";
import {
  EXECUTION_SECONDS,
  EXECUTION_STYLES,
} from "../public/execution-timing.js";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn) {
  for (let i = 0; i < 300; i++) {
    if (fn()) return;
    await wait(10);
  }
  throw Error("Timed out");
}
test("storage detects a Railway volume without DATA_DIR and migration never replaces an existing account store", () => {
  assert.equal(
    accountStorage("/app", { RAILWAY_VOLUME_MOUNT_PATH: "/data" }, []).dir,
    "/data",
  );
  assert.equal(accountStorage("/app", {}, ["/", "/data"]).dir, "/data");
  assert.equal(
    accountStorage(
      "/app",
      { DATA_DIR: "/custom", RAILWAY_VOLUME_MOUNT_PATH: "/data" },
      [],
    ).dir,
    "/custom",
  );
  const dir = mkdtempSync(join(tmpdir(), "checkfire-migrate-")),
    old = join(dir, "old"),
    target = join(dir, "volume");
  try {
    mkdirSync(old);
    const state = JSON.stringify({
      version: 1,
      users: [{ id: "keep", hash: "existing-password-hash" }],
      sessions: [],
    });
    writeFileSync(join(old, "accounts.json"), state);
    assert.equal(migrateAccountStore(old, target), true);
    assert.equal(readFileSync(join(target, "accounts.json"), "utf8"), state);
    writeFileSync(
      join(old, "accounts.json"),
      JSON.stringify({ version: 1, users: [], sessions: [] }),
    );
    assert.equal(migrateAccountStore(old, target), false);
    assert.equal(readFileSync(join(target, "accounts.json"), "utf8"), state);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
test("expired room links recover into a new bot match using the same socket", async () => {
  const g = createGameServer();
  g.server.listen(0, "127.0.0.1");
  await once(g.server, "listening");
  try {
    const ws = new WebSocket("ws://127.0.0.1:" + g.server.address().port),
      events = [];
    ws.on("message", (raw) => events.push(JSON.parse(raw)));
    await once(ws, "open");
    ws.send(JSON.stringify({ type: "join", room: "DEAD00" }));
    await until(() => events.some((e) => e.code === "room_missing"));
    ws.send(JSON.stringify({ type: "join", fresh: true }));
    await until(() => events.some((e) => e.type === "joined"));
    const joined = events.find((e) => e.type === "joined");
    assert.equal(joined.color, "w");
    assert.equal(g.rooms.get(joined.code).snapshot("w").people.b, "BOT");
    ws.terminate();
  } finally {
    await g.close();
  }
});
test("bot fire waits for a reaction window, leaves burst pauses and deals less damage than human fire", () => {
  const m = new Match("T", () => 0.5);
  m.people = { w: true, b: true };
  m.move("w", "e2", "e4");
  m.move("b", "d7", "d5");
  m.move("w", "e4", "d5");
  m.time = m.duel.start;
  m.duel.arena.cover = [];
  const p = m.duel.players.w,
    q = m.duel.players.b;
  Object.assign(p, { x: 0, z: 5, yaw: 0, pitch: Math.atan2(-0.55, 10) });
  Object.assign(q, { x: 0, z: -5 });
  m.people.w = null;
  for (let i = 0; i < 50; i++) {
    m.time += 1 / 60;
    m.bot(p, q);
    assert.equal(p.input.fire, false);
  }
  m.shoot(p);
  assert.ok(100 - q.health < 24);
  assert.ok(p.nextFire - m.time >= 0.45 - 1e-8);
  m.time += 1;
  let firing = 0,
    paused = 0;
  for (let i = 0; i < 180; i++) {
    m.time += 1 / 60;
    m.bot(p, q);
    if (p.input.fire) firing++;
    else paused++;
  }
  assert.ok(firing > 0);
  assert.ok(paused > firing);
});
test("each weapon cinematic has a valid distinct shooting timeline within its shared duration", () => {
  assert.equal(EXECUTION_SECONDS, 5.6);
  for (const s of Object.values(EXECUTION_STYLES)) {
    assert.ok(s.shots.length > 0);
    assert.ok(s.shots.every((t) => t > 0 && t < s.impact));
    assert.ok(s.impact < EXECUTION_SECONDS - 1);
  }
  assert.equal(EXECUTION_STYLES.b.slowBullet, true);
  assert.ok(EXECUTION_STYLES.r.shots.length > EXECUTION_STYLES.p.shots.length);
});
