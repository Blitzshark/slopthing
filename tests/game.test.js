import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import WebSocket from "ws";
import { createGameServer } from "../server.js";
import { move, spawn, STEP, raySphere, aim } from "../public/shared.js";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(check, timeout = 3000) {
  const start = Date.now();
  while (!check()) {
    if (Date.now() - start > timeout) throw new Error("Timed out");
    await wait(15);
  }
}
async function connect(port) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}`),
    events = [];
  ws.on("message", (b) => events.push(JSON.parse(b)));
  await until(() => events.some((e) => e.type === "welcome"));
  return {
    ws,
    events,
    id: events.find((e) => e.type === "welcome").id,
    seq: 0,
  };
}
function command(client, extra = {}) {
  client.ws.send(
    JSON.stringify({
      type: "input",
      seq: ++client.seq,
      x: 0,
      z: 0,
      yaw: 0,
      pitch: -0.075,
      ...extra,
    }),
  );
}
test("movement is frame-step deterministic, normalized, and bounded", () => {
  const a = spawn(),
    b = spawn();
  for (let i = 0; i < 600; i++) {
    const input = { x: 1, z: -1, yaw: 0.2, sprint: true, jump: i === 20 };
    move(a, input);
    move(b, input, STEP);
  }
  assert.deepEqual(a, b);
  assert.ok(Math.hypot(a.vx, a.vz) <= 8.001);
  assert.ok(a.y >= 0 && Math.abs(a.x) < 80 && Math.abs(a.z) < 80);
});
test("jump is edge-triggered; crouching reduces speed", () => {
  const p = spawn();
  let jumps = 0,
    last = false;
  for (let i = 0; i < 180; i++) {
    move(p, { jump: true });
    if (p.vy > 0 && !last) jumps++;
    last = p.vy > 0;
  }
  assert.equal(jumps, 1);
  const c = spawn();
  for (let i = 0; i < 120; i++) move(c, { z: -1, crouch: true });
  assert.ok(Math.abs(c.vz - -2.5) < 0.01);
});
test("aim and ray tests agree for an upward shot; cover-free ray misses away from target", () => {
  const d = aim(0, 0.2);
  assert.ok(d.y > 0);
  assert.ok(
    raySphere(
      { x: 0, y: 1, z: 0 },
      aim(0, 0),
      { x: 0, y: 1, z: -10 },
      0.5,
      20,
    ) > 9,
  );
  assert.equal(
    raySphere({ x: 0, y: 1, z: 0 }, d, { x: 0, y: 1, z: -10 }, 0.5, 20),
    null,
  );
});
test("fresh server serves only the new game and auto-joins without an account", async (t) => {
  const game = createGameServer();
  game.server.listen(0, "127.0.0.1");
  await once(game.server, "listening");
  t.after(() => game.close());
  const port = game.server.address().port;
  const page = await fetch(`http://127.0.0.1:${port}/`);
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.ok(html.includes("9999"));
  assert.ok(!html.includes("sign in"));
  assert.equal(
    (await fetch(`http://127.0.0.1:${port}/api/account`)).status,
    404,
  );
  const a = await connect(port);
  assert.equal(game.players.get(a.id).ammo, 6);
  assert.equal((await fetch(`http://127.0.0.1:${port}/health`)).status, 200);
});
test("server validates movement, firing cadence, reload, hits and auto-respawn", async (t) => {
  const game = createGameServer();
  game.server.listen(0, "127.0.0.1");
  await once(game.server, "listening");
  t.after(() => game.close());
  const port = game.server.address().port,
    a = await connect(port),
    b = await connect(port);
  const p = game.players.get(a.id),
    target = game.players.get(b.id);
  Object.assign(p, { x: 0, z: 0, y: 0 });
  Object.assign(target, { x: 0, z: -10, y: 0 });
  command(a, { x: Infinity });
  await wait(30);
  assert.equal(p.seq, 0);
  command(a, { fire: true });
  await until(() => target.health === 60);
  assert.equal(p.ammo, 5);
  command(a, { fire: false });
  command(a, { fire: true });
  await wait(100);
  assert.equal(p.ammo, 5);
  await wait(250);
  command(a, { fire: false });
  command(a, { fire: true });
  await until(() => target.health === 20);
  await wait(350);
  command(a, { fire: false });
  command(a, { fire: true });
  await until(() => target.health === 0);
  assert.equal(p.ammo, 3);
  a.ws.send(JSON.stringify({ type: "reload" }));
  await until(() => p.reloadUntil > 0);
  command(a, { fire: false });
  command(a, { fire: true });
  await wait(100);
  assert.equal(p.ammo, 3);
  await until(() => target.health === 100);
  assert.equal(target.ammo, 6);
  assert.ok(b.events.some((e) => e.type === "respawn"));
  await until(() => p.ammo === 6);
  assert.equal(p.reloadUntil, 0);
  assert.ok(a.events.filter((e) => e.type === "shot").length === 3);
});
