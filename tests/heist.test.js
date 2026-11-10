import test from "node:test";
import assert from "node:assert/strict";
import { Heist } from "../heist.js";
import {
  MAPS,
  TICK,
  move,
  blocked,
  Navigator,
  clearLine,
  load,
  value,
} from "../public/shared.js";
const advance = (g, t) => {
  for (let i = 0; i < t; i += TICK) g.step();
};
function fixture() {
  const g = new Heist({ slots: 2, bots: false, seed: 1 }),
    p = g.join("p", "Player"),
    q = g.join("q", "Rival");
  g.start();
  advance(g, 2.6);
  g.map = 0;
  g.setup();
  g.guards = [];
  g.loot = [];
  p.x = 210;
  p.y = 870;
  q.x = 1100;
  q.y = 850;
  return [g, p, q];
}
const cash = { kind: "cash", value: 100, weight: 1 };
test("players replace bots within capacity and a departing thief preserves their haul", () => {
  const g = new Heist();
  const old = [...g.players.values()][0];
  old.banked = 700;
  old.bag = [cash];
  g.start();
  const b = [...g.players.values()][0];
  b.banked = 700;
  b.bag = [cash];
  const p = g.join("p", "Player", "#aabbcc");
  assert.equal(g.players.size, 4);
  assert.equal(p.banked, 700);
  g.leave("p");
  assert.equal(g.players.size, 4);
  assert.ok(
    [...g.players.values()].some((p) => p.banked === 700 && value(p) === 100),
  );
});
test("banking requires holding interact at the van, and only secured money scores", () => {
  const [g, p] = fixture();
  p.bag = [cash, cash];
  advance(g, 0.5);
  assert.equal(p.banked, 0);
  g.queue("p", [{ s: 1, x: 0, y: 0, e: true }]);
  for (let s = 2; s < 35; s++) {
    g.queue("p", [{ s, x: 0, y: 0, e: true }]);
    g.step();
  }
  assert.equal(p.banked, 200);
  assert.equal(p.bag.length, 0);
  assert.equal(g.events.filter((e) => e.type === "bank").length, 1);
});
test("a dash scatters carried loot once and grants brief hit protection", () => {
  const [g, p, q] = fixture();
  p.bag = [cash, cash, cash, cash];
  q.x = p.x - 30;
  q.y = p.y;
  assert.ok(g.hit(p, q, "dash"));
  assert.equal(p.bag.length, 2);
  assert.equal(g.loot.length, 2);
  assert.equal(g.hit(p, q, "dash"), false);
  assert.ok(g.loot.every((l) => l.lock === "p"));
});
test("pickup capacity is authoritative and a newly dropped bag is owner-locked", () => {
  const [g, p] = fixture();
  p.bag = Array(12).fill(cash);
  g.drop(p.x, p.y, "gem");
  advance(g, 0.3);
  assert.equal(load(p), 12);
  assert.equal(g.loot.length, 1);
  p.bag = [];
  g.drop(p.x, p.y, "cash", cash, p.id);
  advance(g, 0.3);
  assert.equal(value(p), 450);
  assert.equal(g.loot.length, 1);
  advance(g, 1);
  assert.equal(value(p), 550);
});
test("the vault stays locked for twenty seconds and opening it triggers a collectible crown", () => {
  const [g, p] = fixture();
  Object.assign(p, { x: MAPS[0].vault.x, y: MAPS[0].vault.y + 30 });
  for (let s = 1; s <= 100; s++) {
    g.queue(p.id, [{ s, x: 0, y: 0, e: true }]);
    g.step();
  }
  assert.equal(g.vault.open, false);
  g.time = g.started + 21;
  for (let s = 101; s <= 200; s++) {
    g.queue(p.id, [{ s, x: 0, y: 0, e: true }]);
    g.step();
  }
  assert.equal(g.vault.open, true);
  assert.ok(
    g.loot.some((l) => l.kind === "crown") ||
      p.bag.some((l) => l.kind === "crown"),
  );
  const crown = g.loot.find((l) => l.kind === "crown");
  if (crown) {
    p.x = crown.x;
    p.y = crown.y;
    advance(g, 0.3);
  }
  assert.ok(p.bag.some((l) => l.kind === "crown"));
  assert.equal(g.alarm, true);
  assert.equal(g.guards.length, 2);
});
test("input replay cannot add dash casts or speed up simulation", () => {
  const [g, p] = fixture();
  g.queue(
    "p",
    Array.from({ length: 16 }, (_, i) => ({ s: i + 1, x: 1, y: 0, d: true })),
  );
  const x = p.x;
  g.step();
  assert.equal(p.ack, 1);
  assert.ok(p.x - x < 8);
  const ready = p.dashReady;
  g.queue("p", [
    { s: 1, x: 1, y: 0, d: true },
    { s: 99999999, x: 1, y: 0 },
  ]);
  advance(g, 0.15);
  assert.equal(p.dashReady, ready);
  assert.ok(!p.queue.some((c) => c.s === 99999999));
});
test("shared movement prediction agrees with server while carrying loot and dashing", () => {
  const [g, p] = fixture();
  p.bag = [cash, cash];
  const copy = { ...p };
  for (let s = 1; s <= 40; s++) {
    const c = { s, x: 0, y: -1, d: s === 1, e: false };
    g.queue("p", [c]);
    move(copy, c, TICK, MAPS[0], g.time + TICK);
    g.step();
    assert.ok(Math.abs(copy.x - p.x) < 1e-6 && Math.abs(copy.y - p.y) < 1e-6);
  }
});
test("guards cannot see through counters and routes navigate solid props", () => {
  const map = MAPS[0],
    a = { x: 350, y: 480 },
    b = { x: 600, y: 480 };
  assert.equal(clearLine(a, b, map), false);
  const path = new Navigator(map).route(a, b);
  assert.ok(path.length > 2);
  assert.ok(path.every((p) => !blocked(p.x, p.y, map, 18)));
});
test("complete bot heists collect and bank loot, remain bounded and roll into a different map", () => {
  for (let seed = 0; seed < 3; seed++) {
    const g = new Heist({ seed });
    g.start();
    const map = g.map;
    advance(g, 93);
    assert.equal(g.phase, "results");
    assert.ok(
      g.results.some((p) => p.banked > 0),
      "bots must complete the collect-and-bank loop",
    );
    assert.ok(g.loot.length <= 100 && g.events.length <= 60);
    assert.ok(
      [...g.players.values()].every(
        (p) => Number.isFinite(p.x) && load(p) <= 12,
      ),
    );
    advance(g, 9.5);
    assert.equal(g.phase, "countdown");
    assert.notEqual(g.map, map);
  }
});
