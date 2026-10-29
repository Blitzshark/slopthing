import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import WebSocket from "ws";
import { createGameServer } from "../server.js";
import { roundController } from "../rounds.js";
import { MAPS } from "../public/maps.js";
import { wallHit, collide } from "../public/training.js";
import { randomWeapons } from "../public/loadout.js";
import { accountStore } from "../accounts.js";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(check, ms = 4000) {
  const end = Date.now() + ms;
  while (!check()) {
    if (Date.now() > end) throw Error("Timed out");
    await wait(10);
  }
}
async function fixture(t, options = {}) {
  const game = createGameServer({ database: ":memory:", ...options });
  game.server.listen(0, "127.0.0.1");
  await once(game.server, "listening");
  t.after(() => game.close());
  return { game, port: game.server.address().port };
}
async function client(port, join = true, mode = "tdm") {
  const ws = new WebSocket(`ws://127.0.0.1:${port}`),
    events = [];
  ws.on("message", (b) => events.push(JSON.parse(b)));
  await until(() => events.some((e) => e.type === "welcome"));
  const c = {
    ws,
    events,
    id: events.find((e) => e.type === "welcome").id,
    seq: 0,
  };
  if (join) {
    ws.send(JSON.stringify({ type: "join", mode }));
    await until(() => events.some((e) => e.type === "respawn"));
  }
  return c;
}
function input(c, extra = {}) {
  c.ws.send(
    JSON.stringify({
      type: "input",
      seq: ++c.seq,
      x: 0,
      z: 0,
      yaw: 0,
      pitch: 0,
      ...extra,
    }),
  );
}
test("each spawn receives exactly three distinct firearms and rejects unowned gun selection", async (t) => {
  for (let n = 0; n < 50; n++) {
    const slots = randomWeapons();
    assert.equal(new Set(slots).size, 3);
    assert.ok(!slots.includes("knife"));
  }
  const { game, port } = await fixture(t, { bots: 0 }),
    c = await client(port),
    p = game.players.get(c.id);
  assert.equal(p.slots.length, 3);
  assert.ok(p.slots.includes(p.weapon));
  const blocked = ["pistol", "akm", "sniper", "shotgun"].find(
      (id) => !p.slots.includes(id),
    ),
    before = p.weapon;
  input(c, { weapon: blocked });
  await until(() => p.seq === 1);
  assert.equal(p.weapon, before);
  input(c, { weapon: "knife" });
  await until(() => p.weapon === "knife");
});
test("empty guns auto reload while utility ammunition remains finite", async (t) => {
  const { game, port } = await fixture(t, { bots: 0 }),
    c = await client(port),
    p = game.players.get(c.id);
  p.ammo = 0;
  await until(() => p.reloadUntil > 0);
  p.reloadUntil = 0.001;
  await until(() => p.ammo > 0);
  Object.assign(p, { weapon: "grenade", ammo: 0, reloadUntil: 0 });
  await wait(80);
  assert.equal(p.reloadUntil, 0);
  assert.equal(p.ammo, 0);
});
test("empty match slots fill with bots and human players replace them", async (t) => {
  const { game, port } = await fixture(t),
    a = await client(port);
  await until(() => game.players.size === 8);
  assert.equal([...game.players.values()].filter((p) => p.isBot).length, 7);
  assert.equal(
    [...game.players.values()].filter((p) => p.team === 0).length,
    4,
  );
  const start = new Map(
    [...game.players.values()]
      .filter((p) => p.isBot)
      .map((p) => [p.id, [p.x, p.z]]),
  );
  await wait(350);
  assert.ok(
    [...game.players.values()].some(
      (p) =>
        p.isBot &&
        start.has(p.id) &&
        Math.hypot(p.x - start.get(p.id)[0], p.z - start.get(p.id)[1]) > 0.1,
    ),
  );
  const b = await client(port);
  await until(
    () => [...game.players.values()].filter((p) => p.isBot).length === 6,
  );
  assert.equal(game.players.size, 8);
  assert.equal(game.players.get(a.id).isBot, undefined);
  assert.equal(game.players.get(b.id).isBot, undefined);
});
test("map voting selects authoritative layout and all new cover blocks movement and shots", () => {
  const r = roundController();
  r.state.mapVotes.set("a", "foundry");
  r.state.mapVotes.set("b", "foundry");
  r.state.mapVotes.set("c", "courtyard");
  r.start(0, [], "tdm");
  assert.equal(r.state.mapId, "foundry");
  assert.equal(r.state.mapVotes.size, 0);
  for (const id of ["depot", "courtyard", "foundry"]) {
    const box = MAPS[id].boxes.find((b) => b.x === 0 && b.z !== 0);
    const p = { x: box.x, y: 0, z: box.z, vx: 1, vz: 1 };
    collide(p, 0.35, MAPS[id].boxes);
    assert.ok(p.x !== box.x || p.z !== box.z);
    assert.notEqual(
      wallHit(
        { x: box.x, y: 1, z: box.z - 10 },
        { x: 0, y: 0, z: 1 },
        20,
        MAPS[id].boxes,
      ),
      null,
    );
  }
});
const actor = (id, team, x, z) => ({
  id,
  team,
  x,
  z,
  y: 0,
  health: 100,
  inLobby: false,
  grounded: true,
  vx: 0,
  vz: 0,
  interact: false,
});
test("Bomb requires uninterrupted planting/defusing and continues its fuse beyond the round timer", () => {
  const r = roundController({ map: "depot" }),
    [x, z] = MAPS.depot.sites[0],
    a = actor("a", 0, x, z),
    b = actor("b", 1, 29, -27);
  r.start(0, [a, b], "bomb");
  a.interact = true;
  r.tick(1, 1, [a, b]);
  assert.equal(r.state.bomb.plantProgress, 1);
  a.interact = false;
  r.tick(2, 1, [a, b]);
  assert.equal(r.state.bomb.plantProgress, 0);
  a.interact = true;
  r.tick(118, 3, [a, b]);
  assert.equal(r.state.bomb.armed, true);
  r.tick(121, 0, [a, b]);
  assert.equal(r.state.phase, "active");
  Object.assign(b, { x, z, interact: true });
  r.tick(122, 4, [a, b]);
  assert.equal(r.state.phase, "active");
  r.tick(123, 1, [a, b]);
  assert.equal(r.state.reason, "BOMB DEFUSED");
  assert.equal(r.state.winner, 1);
  r.start(200, [a, b], "bomb");
  b.interact = false;
  r.tick(203, 3, [a, b]);
  r.tick(244, 0, [a, b]);
  assert.equal(r.state.reason, "BOMB DETONATED");
  assert.equal(r.state.winner, 0);
});
test("voice signaling and quick commands stay within the sender team", async (t) => {
  const { game, port } = await fixture(t, { bots: 0 }),
    a = await client(port),
    b = await client(port),
    c = await client(port);
  for (const p of [a, b, c])
    p.ws.send(JSON.stringify({ type: "voice-join", enabled: true }));
  await until(() => [...game.players.values()].every((p) => p.voice));
  a.ws.send(
    JSON.stringify({
      type: "voice-signal",
      to: c.id,
      signal: { candidate: { candidate: "test" } },
    }),
  );
  a.ws.send(
    JSON.stringify({
      type: "voice-signal",
      to: b.id,
      signal: { candidate: { candidate: "blocked" } },
    }),
  );
  a.ws.send(JSON.stringify({ type: "quick", command: "help" }));
  await until(() => c.events.some((e) => e.type === "voice-signal"));
  assert.ok(!b.events.some((e) => e.type === "voice-signal"));
  assert.ok(!b.events.some((e) => e.type === "quick"));
  assert.ok(c.events.some((e) => e.type === "quick"));
});
test("Bryan has unlimited crate credits without affecting other accounts", async () => {
  const store = accountStore(":memory:");
  try {
    const a = await store.register("Bryan", "bryan-password-123");
    store.db.prepare("UPDATE fps_accounts SET credits=0 WHERE id=?").run(a.id);
    for (let i = 0; i < 5; i++) store.openCrate(a.id, () => 9800);
    assert.equal(store.profile(a.id).unlimitedCredits, true);
    assert.equal(store.byId(a.id).credits, 0);
    const b = await store.register("Other", "other-password-123");
    assert.equal(store.profile(b.id).unlimitedCredits, false);
    store.openCrate(b.id, () => 9800);
    assert.equal(store.profile(b.id).credits, 200);
  } finally {
    store.close();
  }
});

test("melee attacks hit at close range and a thrown grenade has authoritative splash damage", async (t) => {
  const { game, port } = await fixture(t, {
      bots: 0,
      roundOptions: { map: "training" },
    }),
    a = await client(port),
    b = await client(port),
    p = game.players.get(a.id),
    enemy = game.players.get(b.id);
  Object.assign(p, { x: -25, z: 20, weapon: "axe", ammo: 1, nextFire: 0 });
  Object.assign(enemy, { x: -25, z: 18.2 });
  input(a, { weapon: "axe", fire: true, pitch: -0.12 });
  await until(() => enemy.health < 100);
  assert.equal(p.ammo, 1);
  Object.assign(p, {
    x: -25,
    z: 20,
    weapon: "grenade",
    ammo: 2,
    nextFire: 0,
    trigger: false,
  });
  Object.assign(enemy, { x: -25, z: -10, health: 100 });
  input(a, { weapon: "grenade", fire: true });
  await until(() => p.ammo === 1);
  await until(() => enemy.health < 100, 3500);
  assert.ok(a.events.some((e) => e.type === "explosion"));
});

test("saved lobby builds are applied to rolled guns and carried across respawns", async (t) => {
  const { game, port } = await fixture(t, { bots: 0 }),
    c = await client(port, false),
    p = game.players.get(c.id);
  const { FIREARMS } = await import("../public/loadout.js");
  c.ws.send(
    JSON.stringify({
      type: "loadout",
      loadouts: Object.fromEntries(
        FIREARMS.map((id) => [id, { muzzle: "suppressor", grip: "vertical" }]),
      ),
    }),
  );
  await until(() => c.events.some((e) => e.type === "loadout"));
  c.ws.send(JSON.stringify({ type: "join", mode: "tdm" }));
  await until(() => c.events.some((e) => e.type === "respawn"));
  assert.equal(p.attachments[p.weapon].muzzle, "suppressor");
  const slots = p.slots;
  p.health = 0;
  p.respawnAt = 0;
  await until(() => p.health === 100 && p.slots !== slots);
  assert.equal(p.slots.length, 3);
  assert.equal(p.attachments[p.weapon].grip, "vertical");
});

test("audio fallback rejects cross-team, disabled and malformed voice packets", async (t) => {
  const { port } = await fixture(t, { bots: 0 }),
    a = await client(port),
    b = await client(port),
    c = await client(port);
  for (const p of [a, b, c])
    p.ws.send(JSON.stringify({ type: "voice-join", enabled: true }));
  await wait(30);
  const packet = {
    type: "voice-audio",
    to: [b.id, c.id],
    pcm: Buffer.alloc(1280).toString("base64"),
  };
  a.ws.send(JSON.stringify(packet));
  await until(() => c.events.some((e) => e.type === "voice-audio"));
  assert.ok(!b.events.some((e) => e.type === "voice-audio"));
  const count = c.events.filter((e) => e.type === "voice-audio").length;
  a.ws.send(JSON.stringify({ ...packet, pcm: "malformed" }));
  a.ws.send(JSON.stringify({ type: "voice-join", enabled: false }));
  a.ws.send(JSON.stringify(packet));
  await wait(50);
  assert.equal(c.events.filter((e) => e.type === "voice-audio").length, count);
});
