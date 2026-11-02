import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { WebSocket } from "ws";
import { createGameServer } from "../server.js";
async function connect(url, data) {
  const ws = new WebSocket(url);
  await once(ws, "open");
  const next = once(ws, "message");
  ws.send(JSON.stringify(data));
  return { ws, data: JSON.parse((await next)[0]) };
}
test("battlefield assets, army slots, private rooms, and own-player input isolation", async () => {
  const app = createGameServer({ autoTick: false });
  app.server.listen(0, "127.0.0.1");
  await once(app.server, "listening");
  const base = "http://127.0.0.1:" + app.server.address().port;
  try {
    assert.equal(
      (await (await fetch(base + "/health")).json()).game,
      "Ironbound",
    );
    for (const p of [
      "/",
      "/credits",
      "/combat.js",
      "/knight.js",
      "/assets/iron-knight.glb",
      "/vendor/utils/SkeletonUtils.js",
    ])
      assert.equal((await fetch(base + p)).status, 200, p);
    for (const p of [
      "/sandbox.js",
      "/catalog.js",
      "/assets/bb_blob_bird.glb",
      "/assets/../../server.js",
    ])
      assert.equal((await fetch(base + p)).status, 404, p);
    const a = await connect(base.replace("http", "ws"), {
      type: "join",
      team: "red",
      weapon: "axe",
      private: true,
    });
    assert.equal(a.data.team, "red");
    const b = await connect(base.replace("http", "ws"), {
      type: "join",
      room: a.data.code,
      team: "blue",
      weapon: "sword",
    });
    assert.equal(b.data.code, a.data.code);
    const room = app.rooms.get(a.data.code);
    assert.equal(room.players.size, 32);
    assert.equal([...room.players.values()].filter((p) => !p.bot).length, 2);
    b.ws.send(JSON.stringify({ type: "input", id: a.data.id, forward: 1 }));
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(room.players.get(a.data.id).input.forward, undefined);
    assert.equal(room.players.get(b.data.id).input.forward, 1);
    a.ws.close();
    b.ws.close();
  } finally {
    await app.close();
  }
});
