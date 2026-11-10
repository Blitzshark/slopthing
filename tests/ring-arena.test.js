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
  cleanCommand,
  obstructs,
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
  Object.assign(p, { x: CX - 300, y: CY + 300, spawnUntil: 0 });
  Object.assign(q, { x: CX + 300, y: CY + 300, spawnUntil: 0 });
  return [a, p, q];
}
test("only Bomber is available and bot fill respects 2–20 slot limits", () => {
  const a = new RingArena();
  assert.equal(a.players.size, 20);
  assert.ok(
    [...a.players.values()].every((p) => p.class === "bomber" && p.bot),
  );
  a.configure({ slots: 4 });
  assert.equal(a.players.size, 4);
  a.configure({ slots: 100 });
  assert.equal(a.players.size, 20);
  a.configure({ slots: 2, botFill: false });
  assert.equal(a.players.size, 0);
  a.join("p");
  assert.equal(a.start(), false);
});
test("a new human takes over a bot without exceeding capacity", () => {
  const a = new RingArena({ slots: 3 });
  a.start();
  advance(a, 4.1);
  const bot = [...a.players.values()][0];
  bot.x = 1200;
  bot.kx = 250;
  bot.charges = 1;
  const p = a.join("p", "Player");
  assert.equal(a.players.size, 3);
  assert.equal(p.x, 1200);
  assert.equal(p.kx, 250);
  assert.equal(p.charges, 1);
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
  let predicted = { ...p };
  for (let s = 1; s <= 120; s++) {
    const command = { s, x: 1, y: s < 50 ? 0.4 : 0, m: false };
    const c = cleanCommand(command);
    a.queueInput(p.id, [command]);
    integrate(predicted, c, TICK, MAPS[0]);
    a.step();
    assert.ok(Math.abs(predicted.x - p.x) < 0.00001);
    assert.ok(Math.abs(predicted.y - p.y) < 0.00001);
  }
  assert.equal(p.ack, 120);
});
test("input batches cannot advance physics faster or replay mine placement", () => {
  const [a, p] = duel();
  const x = p.x;
  a.queueInput(
    p.id,
    Array.from({ length: 16 }, (_, i) => ({ s: i + 1, x: 1, y: 0, m: true })),
  );
  a.step();
  assert.equal(p.ack, 1);
  assert.ok(p.x - x < 2);
  assert.equal(a.mines.length, 1);
  a.queueInput(p.id, [{ s: 1, x: 1, y: 0, m: true }]);
  a.step();
  assert.equal(a.mines.length, 1);
  a.queueInput(p.id, [{ s: 9999999, x: 1, y: 0 }]);
  assert.ok(!p.queue.some((q) => q.s === 9999999));
});
test("idle input times out and stopping has no abrupt velocity jump", () => {
  const [a, p] = duel();
  a.queueInput(p.id, [{ s: 1, x: 1, y: 0 }]);
  advance(a, 0.2);
  const v = p.mx;
  assert.ok(v > 250);
  advance(a, 0.1);
  assert.ok(p.mx < v && p.mx > 0);
  advance(a, 0.6);
  assert.ok(p.mx < 1);
});
test("a touched mine launches the enemy in its travel direction and spares its owner", () => {
  const [a, p, q] = duel();
  p.x = CX;
  p.y = CY + 300;
  a.placeMine(p);
  const mine = a.mines[0];
  advance(a, 0.7);
  Object.assign(q, {
    x: mine.x + 20,
    y: mine.y,
    mx: 220,
    my: 0,
    input: { x: 1, y: 0 },
    inputAt: a.time,
  });
  a.step();
  assert.ok(q.kx > 1000);
  assert.ok(Math.abs(q.ky) < 1);
  assert.equal(p.kx, 0);
  assert.equal(a.mines.length, 0);
  assert.equal(q.lastHit, p.id);
});
test("stationary mine victims use their last heading without invalid velocity", () => {
  const [a, p, q] = duel();
  a.placeMine(p);
  q.x = p.x + 20;
  q.y = p.y;
  q.hx = 0;
  q.hy = 1;
  q.mx = q.my = q.kx = q.ky = 0;
  a.explode(a.mines[0], q);
  assert.ok(q.ky > 1000);
  assert.ok(Number.isFinite(q.kx));
  assert.equal(p.kx, 0);
});
test("mines have an arming window, charges, cooldown and bounded active count", () => {
  const [a, p, q] = duel();
  a.placeMine(p);
  q.x = p.x + 20;
  q.y = p.y;
  a.step();
  assert.equal(a.mines.length, 1);
  assert.equal(p.charges, 2);
  assert.equal(a.placeMine(p), false);
  for (let i = 0; i < 8; i++) {
    p.charges = 3;
    a.time += 0.34;
    a.placeMine(p);
  }
  assert.equal(a.mines.filter((m) => m.owner === p.id).length, 4);
  q.x = CX + 600;
  q.y = CY;
  advance(a, 4.1);
  assert.equal(p.charges, 3);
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
test("the next round restores everyone and selects a different large map", () => {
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
  assert.ok([...a.players.values()].every((p) => p.alive && p.charges === 3));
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
test("overtime closes the arena and a 20-bot match remains bounded", () => {
  const a = new RingArena({ seed: 42 });
  a.start();
  let blasts = 0,
    outs = 0,
    last = 0;
  for (let t = 0; t < 100; t += TICK) {
    a.step();
    for (const e of a.events)
      if (e.id > last) {
        if (e.type === "blast") blasts++;
        if (e.type === "out") outs++;
      }
    last = a.events.at(-1)?.id || last;
    assert.ok(a.players.size <= 20);
    assert.ok(a.mines.length <= 80);
    for (const p of a.players.values())
      assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
  }
  assert.ok(blasts > 5, `blasts=${blasts}`);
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
