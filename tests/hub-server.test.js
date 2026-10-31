import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import WebSocket from "ws";
import { createGameServer } from "../server.js";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn) {
  for (let i = 0; i < 300; i++) {
    if (fn()) return;
    await wait(10);
  }
  throw Error("Timed out");
}
test("the game browser serves six experiences, private links pair players and rooms stay isolated", async (t) => {
  const g = createGameServer();
  g.server.listen(0, "127.0.0.1");
  await once(g.server, "listening");
  t.after(() => g.close());
  const base = "http://127.0.0.1:" + g.server.address().port;
  const html = await (await fetch(base)).text();
  assert.match(html, /playroom/);
  for (const path of [
    "/hub.js",
    "/hub-world.js",
    "/hub.css",
    "/catalog.js",
    "/worlds.js",
    "/chess",
  ])
    assert.equal((await fetch(base + path)).status, 200);
  assert.equal((await (await fetch(base + "/api/games")).json()).length, 6);
  async function join(game, options = {}) {
    const ws = new WebSocket(base.replace("http", "ws") + "/hub"),
      events = [];
    ws.on("message", (raw) => events.push(JSON.parse(raw)));
    await once(ws, "open");
    ws.send(
      JSON.stringify({ type: "hub-join", game, name: "Tester", ...options }),
    );
    await until(() => events.some((e) => e.type === "hub-joined"));
    return { ws, events, joined: events.find((e) => e.type === "hub-joined") };
  }
  const a = await join("pocket", { fresh: true, private: true }),
    r = g.hub.rooms.get(a.joined.code);
  assert.ok([...r.players.values()].some((p) => p.bot));
  assert.ok(
    !(await (await fetch(base + "/api/games")).json())[0].rooms.some(
      (s) => s.code === r.code,
    ),
  );
  const b = await join("pocket", { room: r.code });
  await until(() => r.players.size === 2);
  assert.ok([...r.players.values()].every((p) => !p.bot));
  assert.notEqual(a.joined.id, b.joined.id);
  const other = await join("cargo", { fresh: true });
  assert.notEqual(other.joined.code, r.code);
  const p = r.players.get(a.joined.id),
    q = r.players.get(b.joined.id),
    z = q.z;
  a.ws.send(
    JSON.stringify({ type: "hub-input", id: q.id, forward: 1, yaw: 0 }),
  );
  await wait(150);
  assert.ok(p.z < r.world.spawn.z);
  assert.equal(q.input.forward, undefined);
  await until(() =>
    b.events.some(
      (e) =>
        e.type === "hub-state" && e.players.some((p) => p.id === a.joined.id),
    ),
  );
  a.ws.terminate();
  await until(() => !r.players.has(a.joined.id));
  assert.ok([...r.players.values()].some((p) => p.bot));
  r.score = 2;
  b.ws.send(JSON.stringify({ type: "hub-restart" }));
  await until(() => r.score === 0);
  b.ws.terminate();
  other.ws.terminate();
});
