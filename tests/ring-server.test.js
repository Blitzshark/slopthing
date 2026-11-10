import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { WebSocket } from "ws";
import { createGameServer } from "../server.js";
import { Profiles } from "../ring-profiles.js";
function message(ws, type) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      ws.off("message", handler);
      reject(Error("Timeout " + type));
    }, 3500);
    function handler(raw) {
      const m = JSON.parse(raw);
      if (m.type === type) {
        clearTimeout(timer);
        ws.off("message", handler);
        resolve(m);
      }
    }
    ws.on("message", handler);
  });
}
test("profiles persist names and round results without overwriting the old game save", async () => {
  const dir = mkdtempSync("/tmp/ring-profile-");
  try {
    const old = {
      ["a".repeat(48)]: { username: "Bryan", claimedNames: ["bryan"] },
      ["b".repeat(48)]: { username: "Friend", claimedNames: ["friend"] },
    };
    writeFileSync(dir + "/bossbound-progress.json", JSON.stringify(old));
    const p = new Profiles(dir);
    assert.equal(p.get("a".repeat(48)).username, "Bryan");
    assert.ok(p.claim("c".repeat(48), "FRIEND").error);
    p.claim("a".repeat(48), "Bryan", "#aabbcc");
    p.award(
      [{ id: "p", kos: 2 }],
      "p",
      new Map([["p", { id: "p", bot: false, profileId: "a".repeat(48) }]]),
    );
    await p.flush();
    const restored = new Profiles(dir);
    assert.equal(restored.get("a".repeat(48)).color, "#aabbcc");
    assert.equal(restored.get("b".repeat(48)).username, "Friend");
    assert.equal(restored.get("a".repeat(48)).wins, 1);
    assert.equal(restored.get("a".repeat(48)).kos, 2);
    assert.equal(
      JSON.parse(readFileSync(dir + "/bossbound-progress.json")).hasOwnProperty(
        "b".repeat(48),
      ),
      true,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
test("two clients share a real room, replace bots, and enforce host-only configuration", async () => {
  const dir = mkdtempSync("/tmp/ring-online-"),
    g = createGameServer({ dataDir: dir });
  g.server.listen(0, "127.0.0.1");
  await once(g.server, "listening");
  const url = `http://127.0.0.1:${g.server.address().port}`,
    a = new WebSocket(url.replace("http", "ws")),
    b = new WebSocket(url.replace("http", "ws"));
  try {
    await Promise.all([once(a, "open"), once(b, "open")]);
    assert.equal(
      (await fetch(url + "/health").then((r) => r.json())).game,
      "Ringfall",
    );
    let wait = message(a, "welcome");
    a.send(
      JSON.stringify({
        type: "create",
        name: "Host",
        slots: 4,
        botFill: true,
        private: true,
      }),
    );
    const welcome = await wait;
    assert.equal(g.rooms.get(welcome.code).arena.players.size, 4);
    wait = message(b, "rooms");
    b.send(JSON.stringify({ type: "list" }));
    assert.ok(!(await wait).rooms.some((r) => r.code === welcome.code));
    wait = message(b, "welcome");
    b.send(
      JSON.stringify({ type: "join", name: "Friend", code: welcome.code }),
    );
    await wait;
    let state = await message(b, "state");
    assert.equal(state.players.length, 4);
    assert.equal(state.players.filter((p) => !p.bot).length, 2);
    b.send(JSON.stringify({ type: "start" }));
    state = await message(b, "state");
    assert.equal(state.phase, "lobby");
    a.send(JSON.stringify({ type: "configure", slots: 3, botFill: true }));
    state = await message(a, "state");
    assert.equal(state.capacity, 3);
    assert.equal(state.players.length, 3);
    a.send(JSON.stringify({ type: "start" }));
    state = await message(b, "state");
    assert.equal(state.phase, "countdown");
    a.close();
    await once(a, "close");
    state = await message(b, "state");
    assert.equal(state.host, state.players.find((p) => p.name === "Friend").id);
    assert.equal(state.players.length, 3);
    b.send(
      JSON.stringify({
        type: "input",
        commands: [{ s: 1, x: 100, y: NaN, m: true }],
      }),
    );
    state = await message(b, "state");
    assert.ok(state.players.every((p) => Number.isFinite(p.x)));
  } finally {
    a.terminate();
    b.terminate();
    await g.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
test("quick play fills an eight-seat round and public join shares that running match", async () => {
  const dir = mkdtempSync("/tmp/ring-quick-"),
    g = createGameServer({ dataDir: dir });
  g.server.listen(0, "127.0.0.1");
  await once(g.server, "listening");
  const url = `ws://127.0.0.1:${g.server.address().port}`,
    a = new WebSocket(url),
    b = new WebSocket(url);
  try {
    await Promise.all([once(a, "open"), once(b, "open")]);
    let wait = message(a, "welcome");
    a.send(JSON.stringify({ type: "quick", name: "Player One" }));
    const first = await wait;
    let state = await message(a, "state");
    if (state.phase === "lobby") state = await message(a, "state");
    assert.equal(state.players.length, 8);
    assert.equal(state.phase, "countdown");
    wait = message(b, "welcome");
    b.send(JSON.stringify({ type: "quick", name: "Player Two" }));
    assert.equal((await wait).code, first.code);
    state = await message(b, "state");
    assert.equal(state.players.filter((p) => !p.bot).length, 2);
    assert.equal(state.players.length, 8);
  } finally {
    a.terminate();
    b.terminate();
    await g.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
