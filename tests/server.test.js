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
test("serves only the new chess game and synchronizes two authenticated-by-seat players", async (t) => {
  const g = createGameServer();
  g.server.listen(0, "127.0.0.1");
  await once(g.server, "listening");
  t.after(() => g.close());
  const base = "http://127.0.0.1:" + g.server.address().port;
  for (const path of [
    "/",
    "/game.js",
    "/arena-environments.js",
    "/fps-hands.js",
    "/vendor/skeleton.js",
    "/models/fps/arms.json",
    "/models.js",
    "/rules.js",
    "/vendor/three.js",
    "/models/guns/pistol.json",
  ])
    assert.equal((await fetch(base + path)).status, 200);
  const legacy = await fetch(base + "/models/fps/arms.json");
  assert.equal(legacy.headers.get("content-encoding"), "gzip");
  assert.equal((await legacy.json()).object.userData.author, "J-Toastie");
  for (const path of ["/gestures.js", "/api/signin", "/.env", "/../battle.js"])
    assert.equal((await fetch(base + path)).status, 404);
  assert.equal(
    (await (await fetch(base + "/health")).json()).game,
    "Checkfire",
  );
  async function join(room) {
    const events = [],
      ws = new WebSocket(base.replace("http", "ws"));
    ws.on("message", (d) => events.push(JSON.parse(d)));
    await once(ws, "open");
    ws.send(JSON.stringify({ type: "join", room }));
    await until(() => events.some((e) => e.type === "joined"));
    return { ws, events, joined: events.find((e) => e.type === "joined") };
  }
  const a = await join(),
    b = await join(a.joined.code);
  assert.equal(a.joined.color, "w");
  assert.equal(b.joined.color, "b");
  const room = g.rooms.get(a.joined.code);
  a.ws.send(
    JSON.stringify({
      type: "skins",
      skins: { k: "sahur", p: "jade" },
      color: "b",
    }),
  );
  await until(() => room.skins.w.k === "sahur");
  assert.equal(room.skins.b.k, "classic");
  await until(() => b.events.some((e) => e.skins?.w?.k === "sahur"));
  b.ws.send(JSON.stringify({ type: "move", from: "e2", to: "e4", color: "w" }));
  await wait(70);
  assert.equal(room.chess.turn(), "w");
  a.ws.send(JSON.stringify({ type: "move", from: "e2", to: "e4" }));
  await until(() => room.chess.turn() === "b");
  b.ws.send(JSON.stringify({ type: "move", from: "d7", to: "d5" }));
  await until(() => room.chess.turn() === "w");
  a.ws.send(JSON.stringify({ type: "move", from: "e4", to: "d5" }));
  await until(
    () =>
      a.events.some((e) => e.phase === "duel") &&
      b.events.some((e) => e.phase === "duel"),
  );
  assert.equal(room.phase, "duel");
  room.resolve("w");
  await until(() =>
    b.events.some(
      (e) =>
        e.type === "state" &&
        e.board?.find((p) => p.square === "d5" && p.color === "w"),
    ),
  );
  a.ws.terminate();
  await until(() => room.people.w === null);
  assert.ok(room.people.b);
  b.ws.terminate();
});

test("departing White is replaced by a bot and remaining Black can start new matches", async (t) => {
  const g = createGameServer();
  g.server.listen(0, "127.0.0.1");
  await once(g.server, "listening");
  t.after(() => g.close());
  const url = "ws://127.0.0.1:" + g.server.address().port;
  async function join(room) {
    const ws = new WebSocket(url),
      events = [];
    ws.on("message", (raw) => events.push(JSON.parse(raw)));
    await once(ws, "open");
    ws.send(JSON.stringify({ type: "join", room }));
    await until(() => events.some((e) => e.type === "joined"));
    return { ws, events, joined: events.find((e) => e.type === "joined") };
  }
  const a = await join(),
    b = await join(a.joined.code),
    r = g.rooms.get(a.joined.code);
  assert.equal(r.canRematch("b"), false);
  r.chess.move("e4");
  b.ws.send(JSON.stringify({ type: "rematch" }));
  await wait(80);
  assert.equal(r.chess.get("e4").type, "p");
  a.ws.terminate();
  await until(() => !r.people.w);
  await until(() =>
    b.events.some((e) => e.people?.w === "BOT" && e.canRematch === true),
  );
  assert.equal(r.names.w, "Guest White");
  r.phase = "finished";
  r.result = "Test result";
  b.ws.send(JSON.stringify({ type: "rematch" }));
  await until(() => r.phase === "board");
  assert.equal(r.chess.get("e2").type, "p");
  assert.equal(r.chess.turn(), "w");
  await until(() => r.chess.turn() === "b");
  assert.ok(r.people.b);
  const replacement = await join(r.code);
  assert.equal(replacement.joined.color, "w");
  assert.equal(r.canRematch("b"), false);
  replacement.ws.terminate();
  b.ws.terminate();
});
