import test from "node:test";
import assert from "node:assert/strict";
import { Couch } from "../couch.js";
const make = (solo = false) => {
  const r = new Couch("TEST", { solo }),
    p = r.join("a", "Alice", "dad");
  r.start();
  for (const q of r.players.values()) q.bot = false;
  return { r, p };
};
const advance = (r, n) => {
  for (let i = 0; i < n * 30; i++) r.tick();
};
test("public brawls fill four seats, human joins replace bots, solo stays alone", () => {
  const r = new Couch("TEST");
  r.join("a", "Alice", "dad");
  assert.equal(r.players.size, 4);
  r.join("b", "Bob", "cat");
  assert.equal(r.players.size, 4);
  assert.equal(r.players.get("b").character, "cat");
  assert.equal([...r.players.values()].filter((p) => p.bot).length, 2);
  const s = new Couch("SOLO", { solo: true });
  s.join("a");
  assert.equal(s.players.size, 1);
  assert.throws(() => s.join("b"), /full/);
});
test("held objects are exclusive, throws are physical, and stale movement stops", () => {
  const { r, p } = make();
  const o = [...r.props.values()].find((o) => o.type === "chair");
  p.body.position.set(o.body.position.x, 1, o.body.position.z + 1);
  r.action(p, { action: "grab" });
  assert.equal(o.held, p.id);
  r.time += 0.2;
  r.action(p, { action: "throw", charge: 1 });
  assert.equal(p.held, null);
  assert.equal(o.held, null);
  assert.ok(o.body.velocity.length() > 10);
  r.input(p, { x: Infinity, z: -1, yaw: 0, run: true });
  assert.equal(p.input.x, 0);
  advance(r, 1);
  assert.equal(p.input.z, undefined);
  assert.ok(Number.isFinite(p.body.position.x));
});
test("breakage produces usable debris and oil makes timed slippery areas", () => {
  const { r } = make();
  const chair = [...r.props.values()].find((o) => o.type === "chair"),
    oil = [...r.props.values()].find((o) => o.type === "oil");
  r.breakProp(chair);
  assert.ok([...r.props.values()].some((o) => o.type === "scrap"));
  r.breakProp(oil);
  assert.equal(r.puddles.length, 1);
  advance(r, 17);
  assert.equal(r.puddles.length, 0);
});
test("physical thrown-object impacts damage opponents and knockdowns recover", () => {
  const { r, p } = make();
  const q = [...r.players.values()].find((q) => q !== p),
    o = [...r.props.values()].find((o) => o.type === "pot");
  p.body.position.set(-5, 0.5, 3);
  q.body.position.set(3, 0.5, 3);
  o.body.position.set(3, 0.8, 5);
  o.body.velocity.set(0, 0, -12);
  o.owner = p.id;
  o.thrownAt = r.time;
  advance(r, 0.5);
  assert.ok(q.hp < 100);
  assert.ok(q.ragdoll > 0);
});
test("traps require proximity, enforce cooldowns and survive spoofed indices", () => {
  const { r, p } = make();
  r.action(p, { action: "trap", index: 1 });
  assert.equal(r.puddles.length, 0);
  p.body.position.set(6, 0.5, 6);
  r.time += 0.2;
  r.action(p, { action: "trap", index: 1 });
  assert.equal(r.puddles.length, 1);
  r.time += 0.2;
  r.action(p, { action: "trap", index: 1 });
  assert.equal(r.puddles.length, 1);
  r.time += 0.2;
  r.action(p, { action: "trap", index: 999 });
  assert.equal(r.traps.length, 2);
});
test("knockouts award points and respawn normally but not during Mom sudden death", () => {
  const { r, p } = make();
  const q = [...r.players.values()].find((q) => q !== p);
  r.hurt(q, 150, p.id);
  assert.equal(p.score, 1);
  advance(r, 3.2);
  assert.ok(q.alive);
  r.endsAt = r.time;
  r.tick();
  assert.equal(r.phase, "sudden");
  r.hurt(q, 150, p.id);
  advance(r, 4);
  assert.equal(q.alive, false);
});
test("solo room clears offer working run upgrades, then a three-phase fridge boss", () => {
  const { r, p } = make(true);
  r.kills = 4;
  r.tick();
  assert.equal(r.phase, "upgrade");
  r.choose(p, "rubber");
  assert.equal(r.roomStep, 1);
  assert.ok(r.upgrades.includes("rubber"));
  r.hurt(p, 20);
  assert.equal(p.hp, 84);
  p.safeUntil = 0;
  r.kills = 6;
  r.tick();
  r.choose(p, "static");
  assert.equal(r.roomStep, 2);
  assert.ok(r.boss);
  r.boss.hp = 300;
  r.tick();
  assert.equal(r.boss.phase, 2);
  r.boss.hp = 100;
  r.tick();
  assert.equal(r.boss.phase, 3);
  r.boss.openUntil = r.time + 3;
  r.hitBoss(100, p);
  assert.equal(r.phase, "results");
  assert.equal(r.winner, "HOUSEHOLD RESTORED");
});
test("all maps and simulated bot matches keep bounded finite physics", () => {
  for (let map = 0; map < 3; map++) {
    const r = new Couch("MAP", { map });
    r.join("a");
    r.start();
    advance(r, 14);
    const s = r.snapshot();
    assert.equal(s.map, map);
    assert.ok(s.props.length <= 65);
    for (const p of s.players)
      assert.ok([p.x, p.y, p.z, p.hp, p.stamina].every(Number.isFinite));
    for (const p of s.props)
      assert.ok([p.x, p.y, p.z, ...p.q].every(Number.isFinite));
  }
});

test("knockout ragdolls have connected physical parts and expire without leaking constraints", () => {
  const { r, p } = make();
  const q = [...r.players.values()].find((q) => q !== p);
  r.hurt(q, 150, p.id);
  assert.equal(r.ragdolls.length, 1);
  assert.equal(r.world.constraints.length, 5);
  advance(r, 1);
  for (const part of r.snapshot().ragdolls[0].parts)
    assert.ok([part.x, part.y, part.z, ...part.q].every(Number.isFinite));
  advance(r, 6);
  assert.equal(r.ragdolls.length, 0);
  assert.equal(r.world.constraints.length, 0);
});
