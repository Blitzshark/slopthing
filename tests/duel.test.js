import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { WebSocket } from "ws";
import { Arena } from "../arena.js";
import { createGameServer } from "../server.js";
import { cleanInput, MAPS } from "../public/duel-shared.js";
test("bots fill seats and humans replace bots", () => {
  const a = new Arena({ bots: 4 });
  assert.equal(a.players.size, 4);
  a.join("a", "Human", "#abcdef");
  assert.equal(a.players.size, 4);
  assert.equal([...a.players.values()].filter((p) => p.bot).length, 3);
  a.remove("a");
  assert.equal(a.players.size, 4);
});
test("jump and double jump are edge triggered; third jump rejected", () => {
  const a = new Arena({ bots: 0 });
  const p = a.addPlayer("a");
  p.x = 300;
  p.y = 698;
  p.ground = true;
  p.jumps = 0;
  p.input = cleanInput({ jump: true });
  a.step(1 / 60);
  assert.equal(p.jumps, 1);
  a.step(1 / 60);
  assert.equal(p.jumps, 1);
  p.input.jump = false;
  a.step(1 / 60);
  p.input.jump = true;
  a.step(1 / 60);
  assert.equal(p.jumps, 2);
  p.input.jump = false;
  a.step(1 / 60);
  p.input.jump = true;
  a.step(1 / 60);
  assert.equal(p.jumps, 2);
});
test("guard reduces damage; elimination ends round without respawning victim", () => {
  const a = new Arena({ bots: 0 }),
    p = a.addPlayer("a"),
    q = a.addPlayer("b");
  p.x = 400;
  q.x = 450;
  q.inv = 0;
  q.face = -1;
  q.input = cleanInput({ guard: true });
  a.hit(q, p, 40, 500, -100);
  assert.ok(q.hp > 90);
  q.inv = 0;
  q.input.guard = false;
  a.hit(q, p, 120, 500, -100);
  assert.ok(q.dead > 0);
  a.step(1 / 60);
  assert.equal(a.phase, "results");
  assert.equal(p.score, 1);
  assert.equal(q.hp, 0);
  for (let i = 0; i < 190; i++) a.step(1 / 60);
  assert.equal(q.hp, 100);
  assert.equal(q.dead, 0);
  assert.equal(p.score, 1);
});
test("fifth round win ends match; next match resets scores and rotates map", () => {
  const a = new Arena({ bots: 0 }),
    p = a.addPlayer("a"),
    q = a.addPlayer("b");
  p.score = 4;
  a.kill(q, p);
  a.step(1 / 60);
  assert.equal(a.phase, "results");
  assert.equal(a.matchOver, true);
  const map = a.mapIndex;
  for (let i = 0; i < 310; i++) a.step(1 / 60);
  assert.equal(a.phase, "fight");
  assert.notEqual(a.mapIndex, map);
  assert.equal(p.score, 0);
});
test("projectiles cannot cross platforms", () => {
  const a = new Arena({ bots: 0 });
  a.map = { ...MAPS[0], platforms: [[300, 400, 400, 30]] };
  assert.equal(a.wallBetween({ x: 400, y: 350 }, { x: 400, y: 470 }), true);
  a.projectiles = [
    {
      id: 1,
      owner: "a",
      x: 400,
      y: 390,
      vx: 0,
      vy: 1000,
      weapon: "blaster",
      life: 1,
    },
  ];
  a.step(1 / 60);
  assert.equal(a.projectiles.length, 0);
});
test("long bot simulation remains finite on every map and changes positions", () => {
  for (let m = 0; m < 4; m++) {
    const a = new Arena({ bots: 4 });
    a.mapIndex = m;
    a.map = MAPS[m];
    for (const p of a.players.values()) a.spawn(p);
    const starts = [...a.players.values()].map((p) => p.x);
    for (let i = 0; i < 3600; i++) a.step(1 / 60);
    for (const p of a.players.values()) {
      assert.ok(
        Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.hp),
      );
    }
    assert.ok(
      [...a.players.values()].some((p, i) => Math.abs(p.x - starts[i]) > 50),
    );
  }
});
async function message(ws, type) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      ws.off("message", handler);
      reject(Error("Timed out " + type));
    }, 3000);
    const handler = (raw) => {
      const m = JSON.parse(raw);
      if (m.type === type) {
        clearTimeout(timer);
        ws.off("message", handler);
        resolve(m);
      }
    };
    ws.on("message", handler);
  });
}
test("online rooms share authoritative state, keep private rooms out of browse, replace departures with bots", async () => {
  const game = createGameServer({ bots: 4 });
  game.server.listen(0, "127.0.0.1");
  await once(game.server, "listening");
  const port = game.server.address().port;
  const a = new WebSocket(`ws://127.0.0.1:${port}`),
    b = new WebSocket(`ws://127.0.0.1:${port}`);
  try {
    await Promise.all([once(a, "open"), once(b, "open")]);
    assert.equal(
      (await fetch(`http://127.0.0.1:${port}/health`).then((r) => r.json()))
        .game,
      "Stickshift",
    );
    let wait = message(a, "welcome");
    a.send(
      JSON.stringify({
        type: "create",
        name: "One",
        roomName: "Test",
        private: true,
        slots: 4,
      }),
    );
    const welcome = await wait;
    wait = message(b, "rooms");
    b.send(JSON.stringify({ type: "list" }));
    assert.ok(!(await wait).rooms.some((r) => r.code === welcome.code));
    wait = message(b, "welcome");
    b.send(JSON.stringify({ type: "join", code: welcome.code, name: "Two" }));
    assert.equal((await wait).code, welcome.code);
    const state = await message(b, "state");
    assert.equal(state.players.filter((p) => !p.bot).length, 2);
    assert.equal(state.players.length, 4);
    a.send(JSON.stringify({ type: "input", input: { right: true, aim: 0 } }));
    a.close();
    await once(a, "close");
    await new Promise((r) => setTimeout(r, 80));
    assert.equal(game.rooms.get(welcome.code).arena.players.size, 4);
    assert.equal(
      [...game.rooms.get(welcome.code).arena.players.values()].filter(
        (p) => !p.bot,
      ).length,
      1,
    );
    b.send("malformed");
    b.send("null");
    assert.equal((await message(b, "state")).type, "state");
  } finally {
    a.terminate();
    b.terminate();
    await game.close();
  }
});

test("moving blade deals contact damage without a button press; no invisible cone hits", () => {
  const a = new Arena({ bots: 0 });
  a.map = { ...MAPS[0], platforms: [], hazards: [] };
  const p = a.addPlayer("swing"),
    q = a.addPlayer("target");
  Object.assign(p, {
    x: 400,
    y: 400,
    weapon: "sword",
    armAngle: 0,
    armSpeed: 5,
    bodyAngle: 0,
    hitTargets: {},
  });
  Object.assign(q, { x: 500, y: 400, inv: 0, armSpeed: 0 });
  a.contact(p, 0);
  assert.ok(q.hp < 100);
  const hp = q.hp;
  q.inv = 0;
  a.contact(p, 0);
  assert.equal(q.hp, hp, "same blade cannot hit every physics tick");
  q.x = 300;
  q.hp = 100;
  p.hitTargets = {};
  a.contact(p, 0);
  assert.equal(q.hp, 100, "target behind blade is untouched");
  q.x = 500;
  a.map.platforms = [[450, 320, 25, 120]];
  a.contact(p, 0);
  assert.equal(q.hp, 100, "a wall blocks the blade");
});
test("opposing moving weapons clash instead of damaging their owners", () => {
  const a = new Arena({ bots: 0 });
  a.map = { ...MAPS[0], platforms: [] };
  const p = a.addPlayer("a"),
    q = a.addPlayer("b");
  Object.assign(p, {
    x: 400,
    y: 400,
    weapon: "sword",
    armAngle: 0,
    armSpeed: 5,
    bodyAngle: 0,
    hitTargets: {},
  });
  Object.assign(q, {
    x: 550,
    y: 400,
    weapon: "sword",
    armAngle: Math.PI,
    armSpeed: 5,
    bodyAngle: 0,
    inv: 0,
  });
  a.contact(p, 0);
  assert.equal(q.hp, 100);
  assert.ok(p.armSpeed < 0 && q.armSpeed < 0);
  assert.equal(a.events.at(-1).type, "block");
});
test("knockout skeleton remains connected and finite while falling and landing", async () => {
  const { Puppet, BONES } = await import("../public/duel-physics.js");
  const p = new Puppet(500, 300, "#ff0000", 270, -180);
  for (let i = 0; i < 240; i++) p.step(1 / 120, [[100, 700, 1200, 60]]);
  for (const point of p.points)
    assert.ok(Number.isFinite(point.x) && Number.isFinite(point.y));
  for (let i = 0; i < BONES.length; i++) {
    const [a, b] = BONES[i],
      d = Math.hypot(
        p.points[a].x - p.points[b].x,
        p.points[a].y - p.points[b].y,
      );
    assert.ok(Math.abs(d - p.lengths[i]) < 8, "bones keep their rest length");
  }
});
