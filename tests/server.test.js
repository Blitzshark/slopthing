import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { WebSocket } from "ws";
import { createGameServer } from "../server.js";
function message(ws, type) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      ws.off("message", handler);
      reject(Error("Timeout " + type));
    }, 3000);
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
test("real clients share one room, replace bots, transfer host and load online artwork locally", async () => {
  const g = createGameServer();
  g.server.listen(0, "127.0.0.1");
  await once(g.server, "listening");
  const url = "http://127.0.0.1:" + g.server.address().port,
    a = new WebSocket(url.replace("http", "ws")),
    b = new WebSocket(url.replace("http", "ws"));
  try {
    await Promise.all([once(a, "open"), once(b, "open")]);
    let wait = message(a, "welcome");
    a.send(
      JSON.stringify({ type: "create", name: "Host", private: true, slots: 3 }),
    );
    const room = await wait;
    wait = message(b, "welcome");
    b.send(JSON.stringify({ type: "join", code: room.code, name: "Friend" }));
    await wait;
    let state = await message(b, "state");
    assert.equal(state.players.length, 3);
    assert.equal(state.players.filter((p) => !p.bot).length, 2);
    b.send(JSON.stringify({ type: "start" }));
    state = await message(b, "state");
    assert.equal(state.phase, "lobby");
    a.send(JSON.stringify({ type: "start" }));
    state = await message(b, "state");
    assert.equal(state.phase, "countdown");
    a.close();
    await once(a, "close");
    state = await message(b, "state");
    assert.equal(state.host, state.players.find((p) => p.name === "Friend").id);
    assert.equal(state.players.length, 3);
    const manifest = await fetch(url + "/assets/manifest.json").then((r) =>
      r.json(),
    );
    assert.equal(manifest.license, "CC0 1.0");
    assert.equal(
      (await fetch(url + manifest.images.thief0_stand)).headers.get(
        "content-type",
      ),
      "image/png",
    );
    assert.equal(
      (await fetch(url + "/assets/licenses/topdown-shooter.txt")).status,
      200,
    );
    assert.equal((await fetch(url + "/../package.json")).status, 404);
  } finally {
    a.terminate();
    b.terminate();
    await g.close();
  }
});
