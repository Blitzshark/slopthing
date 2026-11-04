import test from "node:test";
import assert from "node:assert/strict";
import { WebSocket } from "ws";
import { Arena } from "../arena.js";
import {
  makeMap,
  solid,
  simulate,
  move,
  profile,
  SPEED,
  TICK,
  WIDTH,
  HEIGHT,
  POWERS,
} from "../public/shared.js";
import { createGameServer } from "../server.js";
test("seeded maps are deterministic, varied and every spawn is reachable through connected lanes", () => {
  const themes = new Set();
  for (let seed = 1; seed <= 25; seed++) {
    const map = makeMap(seed);
    assert.deepEqual(map, makeMap(seed));
    themes.add(map.theme);
    assert.ok(map.spots.length > 60);
    for (const p of map.spots)
      assert.equal(solid(p.x, p.y, map.walls, 36), false);
    // Flood-fill traversable space at a player-sized sampling interval.
    const step = 20,
      cols = WIDTH / step,
      rows = HEIGHT / step,
      seen = new Set(),
      queue = [[2, 2]];
    for (let i = 0; i < queue.length; i++) {
      const [x, y] = queue[i];
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = x + dx,
          ny = y + dy,
          k = ny * cols + nx;
        if (
          nx < 1 ||
          ny < 1 ||
          nx >= cols ||
          ny >= rows ||
          seen.has(k) ||
          solid(nx * step, ny * step, map.walls, 20)
        )
          continue;
        seen.add(k);
        queue.push([nx, ny]);
      }
    }
    for (const p of map.spots) {
      let reachable = false;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++)
          if (
            seen.has(
              (Math.round(p.y / step) + dy) * cols +
                Math.round(p.x / step) +
                dx,
            )
          )
            reachable = true;
      assert.ok(reachable, `unreachable spawn ${seed} ${p.x},${p.y}`);
    }
  }
  assert.equal(themes.size, 3);
});
test("movement is fixed-step, diagonal-normalized and never passes through walls or arena bounds", () => {
  const map = { walls: [{ x: 200, y: 50, w: 60, h: 400 }] },
    p = { x: 100, y: 100 };
  for (let i = 0; i < 60; i++) simulate(p, { x: 1, y: 0 }, TICK, map);
  assert.ok(p.x <= 182.01);
  assert.equal(solid(p.x, p.y, map.walls), false);
  move(p, 5000, -5000, map);
  assert.ok(p.x >= 18 && p.x <= WIDTH - 18 && p.y >= 18 && p.y <= HEIGHT - 18);
  const q = { x: 500, y: 500 };
  simulate(q, { x: 1, y: 1 }, 1, { walls: [] });
  assert.ok(Math.abs(Math.hypot(q.x - 500, q.y - 500) - SPEED) < 0.001);
});
test("bots fill a shared lobby and human departure always leaves exactly one tagger", () => {
  const a = new Arena({ bots: 6, seed: 42 });
  assert.equal(a.players.size, 6);
  const p = a.add({ name: "A" });
  a.fillBots();
  assert.equal(a.players.size, 6);
  assert.equal([...a.players.values()].filter((p) => p.bot).length, 5);
  for (const q of a.players.values()) q.tagged = q === p;
  a.remove(p.id);
  assert.equal(a.players.size, 6);
  assert.equal([...a.players.values()].filter((p) => p.tagged).length, 1);
});
function duel() {
  const a = new Arena({ bots: 0, seed: 123 });
  a.map = { ...makeMap(1), walls: [] };
  const p = a.add({ name: "Hunter" }),
    q = a.add({ name: "Runner" });
  Object.assign(p, { x: 100, y: 100, tagged: true, immune: 0 });
  Object.assign(q, { x: 130, y: 100, tagged: false, immune: 0 });
  return { a, p, q };
}
test("tag passes once, rewards the passer and grants anti-tagback protection", () => {
  const { a, p, q } = duel();
  a.tick();
  assert.equal(p.tagged, false);
  assert.equal(q.tagged, true);
  assert.equal(p.tags, 1);
  assert.ok(p.immune > 0);
  a.tick();
  assert.equal(q.tagged, true);
  assert.equal(p.tags, 1);
});
test("shields, phase and walls block tags", () => {
  for (const field of ["shield", "ghost"]) {
    const { a, p, q } = duel();
    q[field] = 1;
    a.tick();
    assert.equal(p.tagged, true);
    assert.equal(q.tagged, false);
  }
  const { a, p, q } = duel();
  a.map.walls = [{ x: 117, y: 0, w: 3, h: 200 }];
  a.tick();
  assert.equal(p.tagged, true);
});
test("powers are consumed once and blink cannot travel through cover", () => {
  const { a, p, q } = duel();
  p.power = "pulse";
  q.x = 200;
  a.use(p.id);
  assert.equal(p.power, null);
  assert.ok(q.x > 300);
  const end = q.x;
  a.use(p.id);
  assert.equal(q.x, end);
  p.power = "blink";
  p.fx = 1;
  p.fy = 0;
  a.map.walls = [{ x: 200, y: 30, w: 50, h: 300 }];
  a.use(p.id);
  assert.ok(p.x <= 182.01);
  for (const type of ["dash", "shield", "ghost"]) {
    p.power = type;
    a.use(p.id);
    assert.ok(p[type] > 0);
  }
  p.power = "frost";
  q.x = 160;
  q.shield = 0;
  a.use(p.id);
  assert.equal(q.slow, 2.5);
});
test("input floods cannot increase speed and stale or invalid packets cannot move a player", () => {
  const { a, p } = duel();
  p.x = 500;
  p.y = 500;
  for (let i = 1; i <= 500; i++) a.input(p.id, { seq: i, x: 100, y: 0 });
  assert.equal(p.queue.length, 12);
  a.tick();
  assert.ok(p.x - 500 <= SPEED * 1.035 * TICK + 0.01);
  assert.equal(p.seq, 1);
  a.input(p.id, { seq: 0, x: 1, y: 1 });
  a.input(p.id, { seq: NaN, x: 1, y: 0 });
  assert.equal(p.queue.length, 11);
  for (let i = 0; i < 60; i++) a.tick();
  const x = p.x;
  a.tick();
  assert.equal(p.x, x);
});
test("rounds select three powers, freeze for results and start a new shared map", () => {
  const a = new Arena({ seed: 10 });
  const old = a.map.seed;
  assert.equal(new Set(a.powers).size, 3);
  assert.ok(
    a.pickups.every((p) => a.powers.includes(p.type) && POWERS[p.type]),
  );
  a.remaining = 0.001;
  a.tick();
  assert.equal(a.phase, "results");
  const p = [...a.players.values()][0],
    x = p.x;
  a.tick();
  assert.equal(p.x, x);
  a.remaining = 0.001;
  a.tick();
  assert.equal(a.round, 2);
  assert.notEqual(a.map.seed, old);
  assert.equal(a.phase, "playing");
  assert.equal([...a.players.values()].filter((p) => p.tagged).length, 1);
});
test("profiles reject arbitrary colors, cosmetics and markup", () => {
  assert.deepEqual(
    profile({ name: "<Bob>\x00", color: "url(x)", cosmetic: "admin" }),
    { name: "Bob", color: "#a9f36b", cosmetic: "classic" },
  );
});
function wait(ws, type) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("Timed out: " + type)),
      3000,
    );
    const on = (data) => {
      const m = JSON.parse(data);
      if (m.type === type) {
        clearTimeout(timer);
        ws.off("message", on);
        resolve(m);
      }
    };
    ws.on("message", on);
  });
}
test("two real clients share one arena, profiles, movement, powers, ping and round transitions", async (t) => {
  const game = createGameServer({ bots: 6 });
  await new Promise((r) => game.server.listen(0, "127.0.0.1", r));
  t.after(() => game.close());
  const port = game.server.address().port,
    url = `http://127.0.0.1:${port}`;
  const health = await (await fetch(url + "/health")).json();
  assert.equal(health.game, "TAG / After Hours");
  assert.equal((await fetch(url + "/vendor/three.js")).status, 404);
  assert.equal((await fetch(url + "/")).status, 200);
  const a = new WebSocket(`ws://127.0.0.1:${port}`),
    b = new WebSocket(`ws://127.0.0.1:${port}`);
  const [wa, wb] = await Promise.all([wait(a, "welcome"), wait(b, "welcome")]);
  assert.equal(wa.map.seed, wb.map.seed);
  assert.notEqual(wa.id, wb.id);
  assert.equal(game.arena.players.size, 6);
  a.send(
    JSON.stringify({
      type: "profile",
      name: "Test Runner",
      color: "#74c7ff",
      cosmetic: "halo",
    }),
  );
  a.send(JSON.stringify({ type: "input", seq: 1, x: 1, y: 0 }));
  let state = await wait(b, "state");
  if (state.players.find((p) => p.id === wa.id).name !== "Test Runner")
    state = await wait(b, "state");
  const p = state.players.find((p) => p.id === wa.id);
  assert.equal(p.name, "Test Runner");
  assert.equal(p.color, "#74c7ff");
  const pong = wait(a, "pong");
  a.send(JSON.stringify({ type: "ping", at: 123 }));
  assert.equal((await pong).at, 123);
  const real = game.arena.players.get(wa.id);
  real.power = "shield";
  a.send(JSON.stringify({ type: "use" }));
  await wait(a, "state");
  assert.ok(real.shield > 0);
  game.arena.phase = "results";
  game.arena.remaining = 0.001;
  const map = await wait(b, "map");
  assert.equal(map.round, 2);
  a.close();
  await new Promise((r) => a.once("close", r));
  assert.ok([...game.arena.players.values()].some((p) => p.bot));
  b.close();
});
