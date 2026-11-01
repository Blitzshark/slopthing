import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import WebSocket from "ws";
import { createGameServer } from "../server.js";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn) {
  for (let i = 0; i < 250; i++) {
    if (fn()) return;
    await wait(10);
  }
  throw Error("Timed out");
}
test("role-locked friends share tasks and powers; hidden monster coordinates are withheld from survivors", async (t) => {
  const g = createGameServer({ autoTick: false });
  g.server.listen(0, "127.0.0.1");
  await once(g.server, "listening");
  t.after(() => g.close());
  const base = "http://127.0.0.1:" + g.server.address().port;
  for (const path of [
    "/",
    "/world.js",
    "/actors.js",
    "/scene.js",
    "/models/survivor.json",
    "/vendor/skeleton.js",
  ])
    assert.equal((await fetch(base + path)).status, 200);
  for (const path of [
    "/night.js",
    "/assets/source/j-toastie/HumanTemplate.fbx",
    "/hub.js",
    "/.env",
  ])
    assert.equal((await fetch(base + path)).status, 404);
  assert.equal((await (await fetch(base + "/health")).json()).game, "Blackout");
  async function join(role, room) {
    const ws = new WebSocket(base.replace("http", "ws")),
      events = [];
    ws.on("message", (d) => events.push(JSON.parse(d)));
    await once(ws, "open");
    ws.send(JSON.stringify({ type: "join", role, room, name: role }));
    await until(() => events.some((e) => e.type === "joined"));
    return { ws, events, joined: events.find((e) => e.type === "joined") };
  }
  const m = await join("monster"),
    room = g.rooms.get(m.joined.code),
    s = await join("survivor", room.code);
  room.phase = "active";
  for (const p of room.players.values()) {
    p.bot = false;
    p.flashlight = false;
  }
  room.blackoutUntil = 100;
  const monster = room.monster;
  assert.ok(room.power(monster, "travel").ok);
  g.tick();
  g.tick();
  await until(() => s.events.some((e) => e.type === "state"));
  const packet = s.events.findLast((e) => e.type === "state");
  assert.equal(packet.players.find((p) => p.role === "monster").x, undefined);
  assert.ok(
    Number.isFinite(
      m.events
        .findLast((e) => e.type === "state")
        .players.find((p) => p.role === "monster").x,
    ),
  );
  s.ws.send(
    JSON.stringify({
      type: "action",
      action: "power",
      power: "blackout",
      id: monster.id,
    }),
  );
  await wait(30);
  assert.equal(monster.cooldowns.blackout, undefined);
  m.ws.terminate();
  await until(() => !room.players.has(m.joined.id));
  assert.equal(room.monster.bot, true);
  s.ws.terminate();
});
