import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import WebSocket from "ws";
import { createGameServer } from "../server.js";
import { sampleRune } from "../public/gestures.js";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn) {
  for (let i = 0; i < 1600; i++) {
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
  assert.ok(
    ["sky", "volcano", "forest", "aurora", "desert"].includes(room.mapId),
  );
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
  assert.equal(p.z, 19);
  a.ws.send(JSON.stringify({ type: "cast", stroke: sampleRune("fireball") }));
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
  assert.ok(
    ["sky", "volcano", "forest", "aurora", "desert"].includes(g.arena.mapId),
  );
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

test("automatic drawing ignores a supplied slot; drawing color and slot-free strokes synchronize", async (t) => {
  const { g, connect } = await fixture(t),
    a = await connect(),
    room = g.arena,
    b = await connect({ room: room.code });
  room.phase = "active";
  room.readyAt = 0;
  const p = room.players.get(a.id);
  p.spells = ["shield", "fireball", "heal", "pistol", "meteor"];
  p.selected = 0;
  a.ws.send(JSON.stringify({ type: "preferences", runeColor: "#5fffd3" }));
  a.ws.send(
    JSON.stringify({
      type: "drawing",
      stroke: sampleRune("pistol").slice(0, 40),
    }),
  );
  await until(() => p.drawing?.strokes?.[0]?.length === 40);
  assert.equal(p.runeColor, "#5fffd3");
  a.ws.send(
    JSON.stringify({ type: "cast", slot: 0, stroke: sampleRune("pistol") }),
  );
  await until(() => p.castSpell === "pistol");
  assert.ok(p.cooldowns.pistol > room.time);
  assert.equal(p.shield, 0);
  await until(() =>
    b.events.some((e) =>
      e.players?.some(
        (q) =>
          q.id === p.id &&
          q.runeColor === "#5fffd3" &&
          q.castSpell === "pistol",
      ),
    ),
  );
  a.ws.send(
    JSON.stringify({ type: "preferences", runeColor: { toString: 0 } }),
  );
  a.ws.send(
    JSON.stringify({ type: "preferences", runeColor: "red;position:fixed" }),
  );
  await wait(50);
  assert.equal(p.runeColor, "#5fffd3");
  room.startRound();
  assert.equal(p.runeColor, "#5fffd3");
});
test("gun summons serve the previously supplied models through the compressed asset routes", async (t) => {
  const { base } = await fixture(t);
  for (const id of ["pistol", "shotgun", "rocket"]) {
    const r = await fetch(base + "/models/guns/" + id + ".json", {
      headers: { "Accept-Encoding": "gzip" },
    });
    assert.equal(r.status, 200);
    assert.equal(r.headers.get("content-encoding"), "gzip");
    const j = await r.json();
    assert.ok(j.geometries.length);
    assert.ok(j.object.userData.source);
    assert.ok(j.object.userData.sha256);
  }
});

test("cosmetic equipment is validated, synchronized to the rival and retained after a round reset", async (t) => {
  const { g, connect, base } = await fixture(t),
    a = await connect(),
    room = g.arena,
    b = await connect({ room: room.code }),
    p = room.players.get(a.id);
  a.ws.send(JSON.stringify({ type: "preferences", wand: "star-wand" }));
  await until(() => p.wand === "star-wand");
  await until(() =>
    b.events.some((e) =>
      e.players?.some((p) => p.id === a.id && p.wand === "star-wand"),
    ),
  );
  assert.equal(p.health, 100);
  assert.equal(p.mana, 100);
  for (const wand of ["../../.env", "not-a-wand", { toString: 0 }, ["shovel"]])
    a.ws.send(JSON.stringify({ type: "preferences", wand }));
  await wait(60);
  assert.equal(p.wand, "star-wand");
  room.startRound();
  assert.equal(p.wand, "star-wand");
  const r = await fetch(base + "/models/wands/star-wand/model.json", {
    headers: { "Accept-Encoding": "gzip" },
  });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("content-encoding"), "gzip");
  assert.equal((await r.json()).object.userData.id, "star-wand");
  assert.equal(
    (await fetch(base + "/assets/source/wands/manifest.json")).status,
    404,
  );
});
