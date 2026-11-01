import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { WebSocket } from "ws";
import { createGameServer } from "../server.js";
async function connect(url, msg) {
  const ws = new WebSocket(url);
  await once(ws, "open");
  const next = once(ws, "message");
  ws.send(JSON.stringify(msg));
  return { ws, data: JSON.parse((await next)[0]) };
}
test("HTTP assets and private multiplayer use the new physical killer kits", async () => {
  const app = createGameServer({ autoTick: false });
  app.server.listen(0, "127.0.0.1");
  await once(app.server, "listening");
  const base = "http://127.0.0.1:" + app.server.address().port;
  try {
    assert.equal(
      (await (await fetch(base + "/health")).json()).version,
      "9.1.0",
    );
    for (const path of [
      "/",
      "/credits",
      "/assets/worker.glb",
      "/vendor/loaders/GLTFLoader.js",
      "/vendor/utils/BufferGeometryUtils.js",
      "/vendor/meshopt_decoder.module.js",
    ])
      assert.equal((await fetch(base + path)).status, 200, path);
    for (const path of [
      "/night.js",
      "/models/survivor.json",
      "/assets/../../server.js",
      "/assets/not-real.glb",
    ])
      assert.equal((await fetch(base + path)).status, 404, path);
    const a = await connect(base.replace("http", "ws"), {
      type: "join",
      role: "killer",
      character: "drifter",
      private: true,
      map: "ironworks",
    });
    assert.equal(a.data.type, "joined");
    const b = await connect(base.replace("http", "ws"), {
      type: "join",
      room: a.data.code,
      role: "survivor",
      character: "medic",
    });
    assert.equal(b.data.code, a.data.code);
    const room = app.rooms.get(a.data.code);
    assert.equal(room.mapId, "ironworks");
    assert.equal(room.killer.character, "drifter");
    assert.equal(room.players.get(b.data.id).character, "medic");
    const c = await connect(base.replace("http", "ws"), {
      type: "join",
      room: a.data.code,
      role: "killer",
    });
    assert.equal(c.data.type, "error");
    const before = room.killer.x;
    b.ws.send(JSON.stringify({ type: "input", id: a.data.id, forward: 1 }));
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(room.killer.x, before);
    assert.equal(room.killer.input.forward, undefined);
    a.ws.close();
    b.ws.close();
    c.ws.close();
  } finally {
    await app.close();
  }
});
