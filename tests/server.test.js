import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import WebSocket from "ws";
import { createGameServer } from "../server.js";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(check) {
  for (let i = 0; i < 150; i++) {
    if (check()) return;
    await wait(10);
  }
  throw Error("Timed out");
}
test("HTTP serves only the new game and health check; shooter assets and private files are unavailable", async (t) => {
  const g = createGameServer({ bots: 0 });
  g.server.listen(0, "127.0.0.1");
  await once(g.server, "listening");
  t.after(() => g.close());
  const base = `http://127.0.0.1:${g.server.address().port}`;
  assert.equal(
    (await (await fetch(base + "/health")).json()).game,
    "Wizard Riot",
  );
  assert.match(await (await fetch(base)).text(), /SUMMON|SPELL ARENA/);
  for (const path of [
    "/game.js",
    "/visuals.js",
    "/spells.js",
    "/world.js",
    "/vendor/three.js",
  ])
    assert.equal((await fetch(base + path)).status, 200);
  for (const path of [
    "/assets/glock.json",
    "/accounts.js",
    "/.env",
    "/api/signin",
    "/gunsmith.js",
  ])
    assert.equal((await fetch(base + path)).status, 404);
});
test("two clients share spell casts and the server rejects forged slots and movement", async (t) => {
  const g = createGameServer({ bots: 0 });
  g.server.listen(0, "127.0.0.1");
  await once(g.server, "listening");
  t.after(() => g.close());
  const connect = async () => {
    const events = [],
      ws = new WebSocket(`ws://127.0.0.1:${g.server.address().port}`);
    ws.on("message", (d) => events.push(JSON.parse(d)));
    await until(() => events.some((e) => e.type === "welcome"));
    const id = events.find((e) => e.type === "welcome").id;
    ws.send(JSON.stringify({ type: "join", name: "Wizard" }));
    await until(() => g.arena.players.get(id).joined);
    return { ws, events, p: g.arena.players.get(id) };
  };
  const a = await connect(),
    b = await connect();
  a.p.spells = ["fireball", "shield", "dragon"];
  Object.assign(a.p, { x: 0, z: 14, invulnerable: 0, yaw: 0, pitch: 0 });
  Object.assign(b.p, { x: 0, z: 8, invulnerable: 0 });
  const mana = a.p.mana;
  a.ws.send(JSON.stringify({ type: "cast", slot: 99 }));
  a.ws.send(JSON.stringify({ type: "cast", slot: { toString: 0 } }));
  a.ws.send(JSON.stringify({ type: "cast", slot: "constructor" }));
  a.ws.send(
    JSON.stringify({ type: "input", seq: 1, x: 2, z: 0, yaw: 0, pitch: 0 }),
  );
  await wait(60);
  assert.equal(a.p.mana, mana);
  assert.equal(a.p.received, 0);
  a.ws.send(JSON.stringify({ type: "cast", slot: 0, yaw: 0, pitch: 0 }));
  await until(() =>
    b.events.some((e) =>
      e.events?.some((e) => e.type === "cast" && e.owner === a.p.id),
    ),
  );
  await until(() => b.p.health < 100);
  assert.ok(a.p.mana < 100);
  a.ws.send(
    JSON.stringify({ type: "input", seq: 2, x: 1, z: 0, yaw: 0, pitch: 0 }),
  );
  await until(() => a.p.seq === 2);
  assert.ok(a.p.x > 0);
});
