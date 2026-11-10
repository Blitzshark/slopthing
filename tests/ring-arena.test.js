import test from "node:test";
import assert from "node:assert/strict";
import { RingArena } from "../ring-arena.js";
import {
  CX,
  CY,
  MAPS,
  TICK,
  BASE_RADIUS,
  integrate,
  simulateBodies,
  speedsterState,
  activateSpeedster,
  cleanCommand,
  obstructs,
  resolveCircles,
  MAX_PLAYERS,
  PLAYER_RADIUS,
} from "../public/ring-shared.js";
const advance = (a, t) => {
  for (let i = 0; i < t; i += TICK) a.step(TICK);
};
function duel() {
  const a = new RingArena({ slots: 2, botFill: false, seed: 42 });
  const p = a.join("p", "Player"),
    q = a.join("q", "Other");
  a.start();
  advance(a, 4.1);
  a.mapIndex = 0;
  Object.assign(p, { x: CX - 200, y: CY + 200, spawnUntil: 0 });
  Object.assign(q, { x: CX + 200, y: CY + 200, spawnUntil: 0 });
  return [a, p, q];
}
test("Speedster circles and bot fill respect the reduced 2–8 slot limits", () => {
  const a = new RingArena();
  assert.equal(a.players.size, MAX_PLAYERS);
  assert.ok(
    [...a.players.values()].every(
      (p) => p.bot && p.class === "speedster" && !("charges" in p),
    ),
  );
  a.configure({ slots: 4 });
  assert.equal(a.players.size, 4);
  a.configure({ slots: 100 });
  assert.equal(a.players.size, 8);
  a.configure({ slots: 2, botFill: false });
  assert.equal(a.players.size, 0);
  a.join("p");
  assert.equal(a.start(), false);
  assert.equal("mines" in a.snapshot(), false);
  assert.equal(BASE_RADIUS, 620);
  assert.ok(MAPS.every((map) => map.obstacles.length <= 2));
});
test("a new human takes over a bot without exceeding capacity", () => {
  const a = new RingArena({ slots: 3 });
  a.start();
  advance(a, 4.1);
  const bot = [...a.players.values()][0];
  bot.x = 1200;
  bot.kx = 250;
  const p = a.join("p", "Player");
  assert.equal(a.players.size, 3);
  assert.equal(p.x, 1200);
  assert.equal(p.kx, 250);
  a.join("q");
  a.join("r");
  assert.equal(a.join("overflow"), null);
  assert.equal(a.players.size, 3);
});
test("departing players get a bot with the same elimination state", () => {
  const a = new RingArena({ slots: 2 });
  const p = a.join("p");
  p.alive = false;
  p.x = 999;
  a.remove("p");
  assert.equal(a.players.size, 2);
  assert.ok(
    [...a.players.values()].some((q) => q.bot && !q.alive && q.x === 999),
  );
});
test("movement accelerates smoothly and diagonal input is normalized", () => {
  const [a, p] = duel();
  const before = p.x;
  a.queueInput(p.id, [{ s: 1, x: 1, y: 0 }]);
  a.step();
  const first = p.x - before;
  assert.ok(first > 0 && first < 2);
  a.queueInput(p.id, [{ s: 2, x: 1, y: 1 }]);
  a.step();
  assert.ok(Math.hypot(p.input.x, p.input.y) <= 1.0001);
  assert.equal(cleanCommand({ s: 1, x: NaN, y: Infinity }).x, 0);
  assert.equal(cleanCommand({ s: 1e100 }), null);
});
test("client prediction uses the same movement and obstacle solver as the server", () => {
  const [a, p] = duel();
  const predictedWorld = [...a.players.values()].map((p) => ({ ...p }));
  const predicted = predictedWorld.find((p) => p.id === "p");
  for (let s = 1; s <= 120; s++) {
    const command = { s, x: s < 60 ? 1 : -1, y: 0 };
    const c = cleanCommand(command);
    a.queueInput(p.id, [command]);
    simulateBodies(
      predictedWorld,
      new Map([[p.id, c]]),
      TICK,
      MAPS[0],
      a.time + TICK,
    );
    a.step();
    assert.ok(Math.abs(predicted.x - p.x) < 0.00001);
    assert.ok(Math.abs(predicted.y - p.y) < 0.00001);
  }
  assert.equal(p.ack, 120);
});
test("input batches cannot accelerate physics or reactivate removed abilities", () => {
  const [a, p] = duel();
  const x = p.x;
  a.queueInput(
    p.id,
    Array.from({ length: 16 }, (_, i) => ({ s: i + 1, x: 1, y: 0, m: true })),
  );
  a.step();
  assert.equal(p.ack, 1);
  assert.ok(p.x - x < 2);
  assert.equal("m" in p.input, false);
  a.queueInput(p.id, [{ s: 1, x: 1, y: 0, m: true }]);
  a.step();
  assert.equal("m" in p.input, false);
  a.queueInput(p.id, [{ s: 9999999, x: 1, y: 0 }]);
  assert.ok(!p.queue.some((q) => q.s === 9999999));
});
test("idle input times out and stopping has no abrupt velocity jump", () => {
  const [a, p] = duel();
  a.queueInput(p.id, [{ s: 1, x: 1, y: 0 }]);
  advance(a, 0.2);
  const v = p.mx;
  assert.ok(v > 120 && v < 220);
  advance(a, 0.1);
  assert.ok(p.mx < v && p.mx > 0);
  advance(a, 0.6);
  assert.ok(p.mx < 1);
});
test("glancing collisions preserve tangential velocity and separate overlapping circles", () => {
  const make = (id, x, mx, my) => ({
    id,
    x,
    y: CY,
    mx,
    my,
    kx: 0,
    ky: 0,
    impact: 0,
  });
  const p = make("p", CX - 25, 250, 120),
    q = make("q", CX + 25, -100, 45);
  const hit = resolveCircles(p, q);
  assert.ok(hit.power > 300);
  assert.ok(Math.hypot(p.x - q.x, p.y - q.y) >= PLAYER_RADIUS * 2);
  assert.equal(p.my + p.ky, 120);
  assert.equal(q.my + q.ky, 45);
  assert.ok(p.mx + p.kx < q.mx + q.kx);
  const speed = p.kx;
  resolveCircles(p, q);
  assert.equal(p.kx, speed);
});
test("separating and stationary contacts do not inject bounce energy", () => {
  const p = {
      id: "p",
      x: CX - 20,
      y: CY,
      mx: -120,
      my: 0,
      kx: 0,
      ky: 0,
      impact: 0,
    },
    q = { id: "q", x: CX + 20, y: CY, mx: 120, my: 0, kx: 0, ky: 0, impact: 0 };
  assert.equal(resolveCircles(p, q), null);
  assert.equal(p.kx, 0);
  assert.equal(q.kx, 0);
  p.x = q.x = CX;
  p.mx = q.mx = 0;
  resolveCircles(p, q);
  assert.ok(Number.isFinite(p.x) && Math.abs(p.x - q.x) >= PLAYER_RADIUS * 2);
  assert.equal(p.impact, 0);
});
test("steering changes continuously during knockback and impacts remain bounded", () => {
  const [a, p, q] = duel();
  Object.assign(p, { x: CX - 20, y: CY, mx: 310, kx: 900 });
  Object.assign(q, { x: CX + 20, y: CY, mx: -310, kx: -900 });
  const before = p.kx;
  a.step();
  assert.ok(Math.abs(p.kx) <= 2200 && Math.abs(q.kx) <= 2200);
  assert.notEqual(p.kx, before);
  for (let i = 0; i < 120; i++) {
    a.queueInput(p.id, [{ s: i + 1, x: 1, y: 0 }]);
    a.queueInput(q.id, [{ s: i + 1, x: -1, y: 0 }]);
    a.step();
    assert.ok([p.x, p.y, q.x, q.y, p.kx, q.kx].every(Number.isFinite));
  }
});
test("contact bounces circles apart and only the boundary eliminates them", () => {
  const [a, p, q] = duel();
  p.x = CX - 26;
  q.x = CX + 26;
  p.y = q.y = CY;
  p.mx = 300;
  q.mx = -300;
  p.input = { x: 1, y: 0 };
  q.input = { x: -1, y: 0 };
  p.inputAt = q.inputAt = a.time;
  a.step();
  assert.ok(p.kx < 0 && q.kx > 0);
  assert.ok(p.alive && q.alive);
  p.x = CX + a.radius - 1;
  p.y = CY;
  p.kx = 1000;
  p.ky = 0;
  p.mx = 0;
  p.my = 0;
  a.step();
  assert.equal(p.alive, false);
  assert.equal(a.phase, "results");
  assert.equal(a.winner, q.id);
});
test("the next round restores everyone and selects a different compact map", () => {
  const [a, p, q] = duel();
  const map = a.mapIndex;
  p.x = CX + BASE_RADIUS + 1;
  p.y = CY;
  a.step();
  assert.equal(q.wins, 1);
  advance(a, 9.2);
  assert.equal(a.phase, "countdown");
  assert.equal(a.round, 2);
  assert.notEqual(a.mapIndex, map);
  assert.ok([...a.players.values()].every((p) => p.alive));
  assert.equal(a.radius, BASE_RADIUS);
});
test("an eliminated bot is not resurrected by a late join", () => {
  const a = new RingArena({ slots: 2 });
  a.start();
  advance(a, 4.1);
  for (const p of a.players.values()) p.alive = false;
  const p = a.join("late");
  assert.equal(p.alive, false);
});
test("overtime closes the arena and an eight-bot match remains bounded", () => {
  const a = new RingArena({ seed: 42 });
  a.start();
  let bumps = 0,
    outs = 0,
    last = 0;
  for (let t = 0; t < 100; t += TICK) {
    a.step();
    for (const e of a.events)
      if (e.id > last) {
        if (e.type === "bump") bumps++;
        if (e.type === "out") outs++;
      }
    last = a.events.at(-1)?.id || last;
    assert.ok(a.players.size <= 8);
    for (const p of a.players.values())
      assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
  }
  assert.ok(bumps > 5, `bumps=${bumps}`);
  assert.ok(outs > 0, `outs=${outs}`);
  assert.ok(JSON.stringify(a.snapshot()).length < 35000);
});
test("all spawn points avoid arena obstacles", () => {
  for (let map = 0; map < MAPS.length; map++) {
    const a = new RingArena({ seed: map });
    a.mapIndex = map;
    a.lobby();
    for (const p of a.players.values())
      assert.equal(obstructs(p.x, p.y, 26, MAPS[map]), false, MAPS[map].name);
  }
});

function body(id = "p") {
  return {
    id,
    x: CX,
    y: CY,
    mx: 0,
    my: 0,
    kx: 0,
    ky: 0,
    momentum: 0,
    impact: 0,
    alive: true,
    spawnUntil: 0,
    boostAt: -10000,
  };
}
test("holding movement builds speed over a full run-up and releasing brakes smoothly", () => {
  const p = body(),
    map = { obstacles: [] },
    cmd = { x: 1, y: 0 };
  const speeds = [];
  for (let i = 0; i < 90; i++) {
    integrate(p, cmd, TICK, map, i * TICK);
    if ([5, 29, 89].includes(i)) speeds.push(p.mx);
  }
  assert.ok(speeds[0] < speeds[1] && speeds[1] < speeds[2]);
  assert.ok(speeds[2] > 340);
  const v = p.mx;
  integrate(p, { x: 0, y: 0 }, TICK, map, 2);
  assert.ok(p.mx > 0 && p.mx < v);
  for (let i = 0; i < 40; i++)
    integrate(p, { x: 0, y: 0 }, TICK, map, 2 + i * TICK);
  assert.equal(p.mx, 0);
  assert.equal(p.momentum, 0);
});
test("Speedster has exactly five seconds boosted, five recovering and a ten-second cooldown", () => {
  const p = body();
  assert.equal(activateSpeedster(p, 12), true);
  assert.equal(speedsterState(p, 16.999).phase, "boost");
  assert.equal(speedsterState(p, 17).phase, "recovery");
  assert.equal(activateSpeedster(p, 21.999), false);
  assert.equal(speedsterState(p, 22).phase, "ready");
  assert.equal(activateSpeedster(p, 22), true);
  p.alive = false;
  assert.equal(activateSpeedster(p, 40), false);
});
test("boost doubles maximum speed and recovery slows it without a velocity snap", () => {
  const p = body();
  p.momentum = 1;
  p.mx = 350;
  activateSpeedster(p, 0);
  const map = { obstacles: [] };
  for (let i = 0; i < 60; i++)
    integrate(p, { x: 1, y: 0 }, TICK, map, i * TICK);
  assert.ok(Math.abs(p.mx - 700) < 0.001);
  const before = p.mx;
  integrate(p, { x: 1, y: 0 }, TICK, map, 5.01);
  assert.ok(p.mx < before && p.mx > before - 30);
  for (let i = 0; i < 90; i++)
    integrate(p, { x: 1, y: 0 }, TICK, map, 5.1 + i * TICK);
  assert.ok(Math.abs(p.mx - 350 * 0.65) < 0.001);
});
test("a boosted impact doubles outgoing push and recovery multiplies received knockback", () => {
  function hit(boost = false, recovery = false) {
    const p = body("p"),
      q = body("q");
    p.x = CX - 26;
    q.x = CX + 26;
    p.mx = 300;
    if (boost) p.boostAt = 0;
    if (recovery) q.boostAt = -5;
    resolveCircles(p, q, true, 1);
    return q.kx;
  }
  const base = hit();
  assert.ok(Math.abs(hit(true) / base - 2) < 0.00001);
  assert.ok(Math.abs(hit(false, true) / base - 1.6) < 0.00001);
});
test("fast circles touch before rebounding and cannot tunnel through each other", () => {
  const p = body("p"),
    q = body("q");
  p.x = CX - 40;
  q.x = CX + 40;
  p.kx = 2000;
  q.kx = -2000;
  let contact = false;
  simulateBodies([p, q], new Map(), TICK, { obstacles: [] }, 1, (_, a, b) => {
    contact = true;
    assert.ok(Math.abs(Math.hypot(a.x - b.x, a.y - b.y) - 54) < 0.1);
  });
  assert.ok(contact);
  assert.ok(p.x < q.x);
  assert.ok(p.kx < 0 && q.kx > 0);
  const a = body("a"),
    b = body("b");
  a.x = CX - 40;
  b.x = CX + 40;
  assert.equal(resolveCircles(a, b), null);
  assert.equal(a.impact, 0);
});
test("ability sequence replay cannot refresh a boost and new rounds reset its cooldown", () => {
  const [a, p] = duel();
  a.queueInput(p.id, [{ s: 1, x: 0, y: 0, a: true }]);
  a.step();
  const cast = p.boostAt;
  a.queueInput(p.id, [
    { s: 1, x: 0, y: 0, a: true },
    { s: 2, x: 0, y: 0, a: true },
  ]);
  a.step();
  assert.equal(p.boostAt, cast);
  advance(a, 5.1);
  assert.equal(speedsterState(p, a.time).phase, "recovery");
  a.lobby();
  assert.equal(speedsterState(p, a.time).phase, "ready");
  assert.equal(p.momentum, 0);
});
test("knockout score is credited once to the last player that hit the victim", () => {
  const [a, p, q] = duel();
  q.lastHit = p.id;
  q.lastHitAt = a.time;
  a.eliminate(q);
  a.eliminate(q);
  assert.equal(p.kos, 1);
  assert.equal(a.snapshot().players.find((q) => q.id === p.id).kos, 1);
});

test("a full predicted contact matches the server for both bodies, including an activation", () => {
  const [a, p, q] = duel();
  a.mapIndex = 3;
  Object.assign(p, { x: CX - 40, y: CY, mx: 300, momentum: 1 });
  Object.assign(q, { x: CX + 40, y: CY, mx: -300, momentum: 1 });
  const world = [{ ...p }, { ...q }];
  for (let s = 1; s <= 24; s++) {
    const P = { s, x: 1, y: 0, a: s === 1 },
      Q = { s, x: -1, y: 0 };
    a.queueInput(p.id, [P]);
    a.queueInput(q.id, [Q]);
    simulateBodies(
      world,
      new Map([
        [p.id, P],
        [q.id, Q],
      ]),
      TICK,
      MAPS[3],
      a.time + TICK,
    );
    a.step();
    for (let i = 0; i < 2; i++)
      for (const key of ["x", "y", "mx", "my", "kx", "ky", "boostAt"])
        assert.ok(
          Math.abs(world[i][key] - [p, q][i][key]) < 1e-8,
          `${s} ${key}`,
        );
  }
  assert.ok(p.impact > 0 && q.impact > 0);
});
