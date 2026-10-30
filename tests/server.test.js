import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import WebSocket from "ws";
import { createGameServer } from "../server.js";
import { sampleRune } from "../public/gestures.js";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn) {
  for (let i = 0; i < 250; i++) {
    if (fn()) return;
    await wait(10);
  }
  throw Error("Timed out");
}
async function fixture(t) {
  const g = createGameServer({ bots: 1 });
  g.server.listen(0, "127.0.0.1");
  await once(g.server, "listening");
  t.after(() => g.close());
  const base = `http://127.0.0.1:${g.server.address().port}`;
  const connect = async (message = {}) => {
    const events = [],
      ws = new WebSocket(base.replace("http", "ws"));
    ws.on("message", (d) => events.push(JSON.parse(d)));
    await until(() => events.some((e) => e.type === "welcome"));
    ws.send(JSON.stringify({ type: "join", name: "Wizard", ...message }));
    await until(() =>
      events.some((e) => e.type === "joined" || e.type === "error"),
    );
    return { ws, events, id: events.find((e) => e.type === "welcome").id };
  };
  return { g, base, connect };
}
test("serves the supplied skinned model, texture and new duel modules without old shooter endpoints", async (t) => {
  const { base } = await fixture(t);
  assert.equal(
    (await (await fetch(base + "/health")).json()).game,
    "Wizard Riot",
  );
  for (const path of [
    "/",
    "/gestures.js",
    "/vfx.js",
    "/models/wizard.json",
    "/models/wizard-texture-0.png",
    "/vendor/skeleton.js",
  ])
    assert.equal((await fetch(base + path)).status, 200, path);
  for (const path of [
    "/assets/glock.json",
    "/accounts.js",
    "/.env",
    "/api/signin",
  ])
    assert.equal((await fetch(base + path)).status, 404);
});
test("invite codes pair friends, full duels reject a third player, and snapshots remain isolated", async (t) => {
  const { g, connect } = await fixture(t),
    a = await connect({ map: "volcano" }),
    room = [...g.rooms.values()][0];
  const b = await connect({ room: room.code }),
    c = await connect({ room: room.code });
  assert.equal(room.mapId, "volcano");
  assert.ok(c.events.some((e) => e.type === "error"));
  assert.equal(
    [...room.players.values()].filter((p) => p.joined && !p.bot).length,
    2,
  );
  const d = await connect({ map: "forest" });
  assert.equal(g.rooms.size, 2);
  await until(() => a.events.some((e) => e.type === "state"));
  assert.ok(
    a.events
      .filter((e) => e.type === "state")
      .every((e) => !e.players.some((p) => p.id === d.id)),
  );
});
test("raw clicks, wrong patterns and movement spoofing fail; valid drawn spell synchronizes across both clients", async (t) => {
  const { g, connect } = await fixture(t),
    a = await connect(),
    room = g.arena,
    b = await connect({ room: room.code });
  room.phase = "active";
  room.readyAt = 0;
  const p = room.players.get(a.id),
    q = room.players.get(b.id);
  p.spells = ["fireball", "freeze", "shield"];
  a.ws.send(JSON.stringify({ type: "cast", slot: 0 }));
  a.ws.send(JSON.stringify({ type: "cast", slot: { toString: 0 } }));
  a.ws.send(
    JSON.stringify({ type: "input", seq: 1, x: 500, z: 500, yaw: 9, pitch: 1 }),
  );
  await wait(100);
  assert.equal(p.mana, 100);
  assert.equal(p.x, 0);
  assert.equal(p.z, 7);
  a.ws.send(
    JSON.stringify({ type: "cast", slot: 0, stroke: sampleRune("fireball") }),
  );
  await until(() =>
    b.events.some((e) =>
      e.events?.some((e) => e.type === "cast" && e.owner === a.id),
    ),
  );
  await until(() => q.health < 100);
  assert.equal(q.health, 70);
});

test("malformed join metadata cannot crash the duel server", async (t) => {
  const { connect, g } = await fixture(t);
  const client = await connect({ map: { toString: 0 }, name: { toString: 0 } });
  assert.ok(client.events.some((e) => e.type === "joined"));
  assert.equal(g.arena.mapId, "sky");
  assert.equal(g.arena.players.get(client.id).name, "Wanderer");
});

test("oversized socket messages are rejected without taking down other duels", async (t) => {
  const { base, connect } = await fixture(t);
  const a = await connect();
  const closed = once(a.ws, "close");
  a.ws.send("x".repeat(9000));
  const [code] = await closed;
  assert.equal(code, 1009);
  assert.equal((await fetch(base + "/health")).status, 200);
});
