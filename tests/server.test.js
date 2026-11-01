import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { WebSocket } from "ws";
import { createGameServer } from "../server.js";
async function connect(url, m) {
  const ws = new WebSocket(url);
  await once(ws, "open");
  const next = once(ws, "message");
  ws.send(JSON.stringify(m));
  return { ws, data: JSON.parse((await next)[0]) };
}
test("sandbox HTTP assets, private rooms, and player input isolation", async () => {
  const app = createGameServer({ autoTick: false });
  app.server.listen(0, "127.0.0.1");
  await once(app.server, "listening");
  const base = "http://127.0.0.1:" + app.server.address().port;
  try {
    const health = await (await fetch(base + "/health")).json();
    assert.equal(health.game, "Borrowed Body");
    assert.equal(health.version, "10.0.0");
    for (const path of [
      "/",
      "/credits",
      "/camera.js",
      "/bake.js",
      "/assets/bb_blob_bird.glb",
      "/vendor/postprocessing/UnrealBloomPass.js",
      "/vendor/geometries/RoundedBoxGeometry.js",
    ])
      assert.equal((await fetch(base + path)).status, 200, path);
    for (const path of [
      "/hunt.js",
      "/hands.js",
      "/assets/human_survivor.glb",
      "/assets/../../server.js",
      "/vendor/../server.js",
      "/assets/nope.glb",
    ])
      assert.equal((await fetch(base + path)).status, 404, path);
    const a = await connect(base.replace("http", "ws"), {
      type: "join",
      name: "Owner",
      avatar: "blob_yeti",
      private: true,
    });
    assert.equal(a.data.type, "joined");
    const b = await connect(base.replace("http", "ws"), {
      type: "join",
      room: a.data.code,
      name: "Friend",
      avatar: "blob_alien",
    });
    assert.equal(b.data.code, a.data.code);
    const room = app.rooms.get(a.data.code);
    assert.equal(room.players.size, 2);
    assert.equal(room.players.get(a.data.id).avatar, "blob_yeti");
    b.ws.send(JSON.stringify({ type: "input", id: a.data.id, forward: 1 }));
    await new Promise((r) => setTimeout(r, 30));
    assert.equal(room.players.get(a.data.id).input.forward, undefined);
    assert.equal(room.players.get(b.data.id).input.forward, 1);
    app.tick();
    app.tick();
    assert.ok(room.items.size > 20);
    a.ws.close();
    b.ws.close();
  } finally {
    await app.close();
  }
});
