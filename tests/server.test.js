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
test("health, retained models, private rooms, menu profiles, and isolated input", async () => {
  const app = createGameServer({ autoTick: false });
  app.server.listen(0, "127.0.0.1");
  await once(app.server, "listening");
  const base = "http://127.0.0.1:" + app.server.address().port;
  try {
    assert.equal(
      (await (await fetch(base + "/health")).json()).game,
      "Hideout",
    );
    for (const p of [
      "/",
      "/hunt-world.js",
      "/hands.js",
      "/assets/human_survivor.glb",
      "/assets/fps_arms.glb",
      "/models/pistol.fbx",
      "/models/shotgun.fbx",
      "/models/sniper.fbx",
      "/vendor/loaders/FBXLoader.js",
    ])
      assert.equal((await fetch(base + p)).status, 200, p);
    for (const p of [
      "/combat.js",
      "/knight.js",
      "/assets/iron-knight.glb",
      "/hunt.js",
    ])
      assert.equal((await fetch(base + p)).status, 404, p);
    const menu = await connect(base.replace("http", "ws"), { type: "profile" });
    assert.equal(menu.data.profile.coins, 0);
    assert.deepEqual(menu.data.profile.unlocks, ["pistol"]);
    menu.ws.close();
    const a = await connect(base.replace("http", "ws"), {
      type: "join",
      mode: "animals",
      private: true,
    });
    const b = await connect(base.replace("http", "ws"), {
      type: "join",
      room: a.data.code,
    });
    assert.equal(a.data.code, b.data.code);
    const r = app.rooms.get(a.data.code);
    assert.equal(r.mode, "animals");
    assert.equal(r.players.size, 2);
    b.ws.send(JSON.stringify({ type: "input", id: a.data.id, x: 1 }));
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(r.players.get(a.data.id).input.x, undefined);
    assert.equal(r.players.get(b.data.id).input.x, 1);
    assert.equal(r.snapshot().players[0].coins, undefined);
    a.ws.close();
    b.ws.close();
  } finally {
    await app.close();
  }
});
