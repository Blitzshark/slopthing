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
test("Couch Combat assets, public matching, private codes, solo isolation and input ownership", async () => {
  const app = createGameServer({ autoTick: false });
  app.server.listen(0, "127.0.0.1");
  await once(app.server, "listening");
  const base = "http://127.0.0.1:" + app.server.address().port,
    ws = base.replace("http", "ws");
  try {
    assert.equal(
      (await (await fetch(base + "/health")).json()).game,
      "Couch Combat",
    );
    for (const path of [
      "/",
      "/couch/game.js",
      "/couch/view.js",
      "/couch/shared.js",
      "/vendor/three.js",
    ])
      assert.equal((await fetch(base + path)).status, 200);
    for (const path of [
      "/game.js",
      "/facility-world.js",
      "/assets/returned_monster_animated.glb",
      "/../server.js",
    ])
      assert.equal((await fetch(base + path)).status, 404);
    const a = await connect(ws, { type: "join", name: "Alice" }),
      b = await connect(ws, { type: "join", name: "Bob" });
    assert.equal(a.data.code, b.data.code);
    const c = await connect(ws, { type: "join", private: true }),
      d = await connect(ws, { type: "join", room: c.data.code });
    assert.equal(c.data.code, d.data.code);
    assert.notEqual(a.data.code, c.data.code);
    const s = await connect(ws, { type: "join", solo: true });
    assert.notEqual(s.data.code, a.data.code);
    assert.equal(app.rooms.get(s.data.code).players.size, 1);
    const p = app.rooms.get(a.data.code).players.get(a.data.id),
      other = app.rooms.get(a.data.code).players.get(b.data.id);
    a.ws.send(
      JSON.stringify({ type: "input", id: b.data.id, x: 1, z: 0, yaw: 0 }),
    );
    await new Promise((r) => setTimeout(r, 30));
    assert.equal(p.input.x, 1);
    assert.equal(other.input.x, undefined);
  } finally {
    await app.close();
  }
});
