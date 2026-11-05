import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { WebSocket } from "ws";
import { createGameServer } from "../server.js";
import { cleanAppearance, BODY_DIMENSIONS } from "../public/appearance.js";
import { bodyBox } from "../public/shared.js";
async function host(t) {
  const g = createGameServer({
    dataDir: mkdtempSync(join(tmpdir(), "lobbies-test-")),
  });
  await new Promise((r) => g.server.listen(0, "127.0.0.1", r));
  t.after(() => g.close());
  return { g, url: `ws://127.0.0.1:${g.server.address().port}` };
}
async function client(t, url) {
  const ws = new WebSocket(url),
    messages = [],
    waiters = [];
  t.after(() => ws.terminate());
  ws.on("message", (raw) => {
    const m = JSON.parse(raw);
    messages.push(m);
    for (const w of [...waiters])
      if (w.predicate(m)) {
        clearTimeout(w.timer);
        waiters.splice(waiters.indexOf(w), 1);
        w.resolve(m);
      }
  });
  function wait(predicate) {
    const found = messages.find(predicate);
    if (found) return Promise.resolve(found);
    return new Promise((resolve, reject) => {
      const w = {
        predicate,
        resolve,
        timer: setTimeout(
          () => reject(Error("WebSocket message timed out")),
          4000,
        ),
      };
      waiters.push(w);
    });
  }
  await wait((m) => m.type === "menu");
  return {
    ws,
    messages,
    wait,
    send: (m) => ws.send(JSON.stringify(m)),
    clear: () => messages.splice(0),
  };
}
test("public and private rooms are isolated, only public rooms are discoverable", async (t) => {
  const { g, url } = await host(t),
    a = await client(t, url),
    b = await client(t, url),
    browser = await client(t, url);
  a.send({
    type: "createLobby",
    lobbyName: "Public friends",
    visibility: "public",
  });
  const ar = await a.wait((m) => m.type === "lobby");
  assert.equal(ar.visibility, "public");
  b.send({
    type: "createLobby",
    lobbyName: "Private friends",
    visibility: "private",
  });
  const br = await b.wait((m) => m.type === "lobby");
  assert.notEqual(ar.code, br.code);
  browser.send({ type: "listLobbies" });
  const list = await browser.wait((m) => m.type === "lobbies");
  assert.deepEqual(
    list.rooms.map((r) => r.code),
    [ar.code],
  );
  assert.equal(g.lobbies.size, 3);
  assert.equal(ar.players.length, 1);
  assert.equal(br.players.length, 1);
});
test("friends join by code, guests cannot start, and the host starts a shared match with bots", async (t) => {
  const { g, url } = await host(t),
    a = await client(t, url),
    b = await client(t, url);
  a.send({ type: "createLobby", visibility: "private", botFill: true });
  const ar = await a.wait((m) => m.type === "lobby");
  a.clear();
  b.send({ type: "joinLobby", code: ar.code.toLowerCase() });
  const br = await b.wait((m) => m.type === "lobby");
  assert.equal(br.isHost, false);
  assert.equal(br.players.length, 2);
  assert.equal(
    (await a.wait((m) => m.type === "lobby" && m.players.length === 2)).isHost,
    true,
  );
  b.send({ type: "startLobby" });
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(g.lobbies.get(ar.code).started, false);
  a.send({ type: "startLobby" });
  const aw = await a.wait((m) => m.type === "welcome"),
    bw = await b.wait((m) => m.type === "welcome");
  assert.equal(aw.lobbyCode, bw.lobbyCode);
  assert.equal(g.lobbies.get(ar.code).arena.players.size, 6);
  assert.ok(
    (await b.wait((m) => m.type === "state")).players.some(
      (p) => p.id === aw.id,
    ),
  );
  assert.ok(!g.arena.players.has(aw.id));
});
test("host departure transfers ownership; empty rooms are deleted", async (t) => {
  const { g, url } = await host(t),
    a = await client(t, url),
    b = await client(t, url);
  a.send({ type: "createLobby" });
  const ar = await a.wait((m) => m.type === "lobby");
  b.send({ type: "joinLobby", code: ar.code });
  await b.wait((m) => m.type === "lobby");
  b.clear();
  a.send({ type: "leave" });
  const promoted = await b.wait((m) => m.type === "lobby" && m.isHost);
  assert.equal(promoted.players.length, 1);
  b.send({ type: "leave" });
  await b.wait((m) => m.type === "menu");
  assert.equal(g.lobbies.has(ar.code), false);
});
test("room capacity, invalid codes and solo starts without bots are validated", async (t) => {
  const { url } = await host(t),
    a = await client(t, url),
    b = await client(t, url),
    c = await client(t, url);
  a.send({ type: "createLobby", botFill: false, maxPlayers: 2 });
  const r = await a.wait((m) => m.type === "lobby");
  a.send({ type: "startLobby" });
  assert.match(
    (await a.wait((m) => m.type === "error")).message,
    /another player/,
  );
  b.send({ type: "joinLobby", code: r.code });
  await b.wait((m) => m.type === "lobby");
  c.send({ type: "joinLobby", code: r.code });
  assert.match((await c.wait((m) => m.type === "error")).message, /full/);
});
test("paint data is room-scoped, bounded, absent from tick snapshots, and preserved across rounds", async (t) => {
  const { g, url } = await host(t),
    a = await client(t, url),
    b = await client(t, url);
  const color = "#3a6744";
  a.send({
    type: "createLobby",
    appearance: {
      shape: "capsule",
      color,
      paint: "data:image/svg+xml;base64,abc",
    },
  });
  const r = await a.wait((m) => m.type === "lobby");
  b.send({ type: "joinLobby", code: r.code });
  await b.wait((m) => m.type === "lobby");
  a.send({ type: "startLobby" });
  const welcome = await a.wait((m) => m.type === "welcome");
  const appearances = await b.wait((m) => m.type === "appearances");
  assert.equal(
    appearances.players.find((p) => p.id === welcome.id).shape,
    "capsule",
  );
  assert.equal(appearances.players.find((p) => p.id === welcome.id).paint, "");
  const arena = g.lobbies.get(r.code).arena,
    p = arena.players.get(welcome.id);
  arena.newRound();
  assert.equal(p.appearance.shape, "capsule");
  assert.equal(p.appearance.color, color);
  const snapshot = arena.snapshot(p.id);
  assert.equal(snapshot.players.find((q) => q.id === p.id).paint, undefined);
  assert.equal(
    cleanAppearance({ shape: "invalid", paint: "x".repeat(50000) }).shape,
    "capsule",
  );
  assert.equal(cleanAppearance(null).shape, "capsule");
  for (const shape of Object.keys(BODY_DIMENSIONS)) {
    const box = bodyBox({
      role: "prop",
      bodyShape: shape,
      form: "crate",
      x: 0,
      y: 0,
      scale: 1,
    });
    assert.equal(box.h, BODY_DIMENSIONS[shape].height);
  }
});

test("malformed lobby settings and body fields cannot crash a public server", async (t) => {
  const { url } = await host(t),
    c = await client(t, url),
    bad = { toString: null, valueOf: null };
  c.send({
    type: "createLobby",
    maxPlayers: bad,
    appearance: { shape: bad, color: bad },
  });
  const room = await c.wait((m) => m.type === "lobby");
  assert.equal(room.maxPlayers, 8);
  assert.equal(cleanAppearance({ shape: bad, color: bad }).shape, "capsule");
});
