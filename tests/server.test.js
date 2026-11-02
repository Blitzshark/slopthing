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
test("HTTP assets, shared public expeditions, private codes, and input ownership", async () => {
  const app = createGameServer({ autoTick: false });
  app.server.listen(0, "127.0.0.1");
  await once(app.server, "listening");
  const base = "http://127.0.0.1:" + app.server.address().port;
  try {
    assert.equal(
      (await (await fetch(base + "/health")).json()).game,
      "Returned",
    );
    for (const path of [
      "/",
      "/facility-world.js",
      "/assets/returned_monster_animated.glb",
      "/assets/kit_flashlight.glb",
      "/assets/returned_locker.glb",
    ])
      assert.equal((await fetch(base + path)).status, 200, path);
    for (const path of ["/hunt.js", "/hunt-world.js", "/assets/hunter_rpg.glb"])
      assert.equal((await fetch(base + path)).status, 404, path);
    const a = await connect(base.replace("http", "ws"), {
        type: "join",
        name: "A",
      }),
      b = await connect(base.replace("http", "ws"), {
        type: "join",
        name: "B",
      });
    assert.equal(a.data.code, b.data.code);
    const c = await connect(base.replace("http", "ws"), {
      type: "join",
      private: true,
    });
    assert.notEqual(a.data.code, c.data.code);
    const r = app.rooms.get(a.data.code);
    assert.equal(r.players.size, 5);
    assert.equal([...r.players.values()].filter((p) => !p.bot).length, 2);
    b.ws.send(JSON.stringify({ type: "input", id: a.data.id, x: 1 }));
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(r.players.get(a.data.id).input.x, undefined);
    assert.equal(r.players.get(b.data.id).input.x, 1);
    a.ws.close();
    b.ws.close();
    c.ws.close();
  } finally {
    await app.close();
  }
});
