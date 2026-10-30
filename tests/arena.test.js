import test from "node:test";
import assert from "node:assert/strict";
import { Arena } from "../simulation.js";
function duel() {
  const a = new Arena({ bots: 0 }),
    p = a.add("Caster"),
    q = a.add("Target");
  a.join(p);
  a.join(q);
  Object.assign(p, {
    x: 0,
    y: 0,
    z: 14,
    yaw: 0,
    pitch: 0,
    spells: ["fireball", "freeze", "shield"],
    invulnerable: 0,
  });
  Object.assign(q, { x: 0, y: 0, z: 8, yaw: Math.PI, invulnerable: 0 });
  return { a, p, q };
}
const ticks = (a, n) => {
  for (let i = 0; i < n; i++) a.tick();
};
test("casts enforce inventory, mana, cooldowns, death and exact slot validation", () => {
  const { a, p } = duel();
  assert.equal(a.cast(p, 3), false);
  assert.equal(a.cast(p, "0"), false);
  assert.ok(a.cast(p, 0));
  assert.equal(p.mana, 88);
  assert.equal(a.cast(p, 0), false);
  p.mana = 0;
  assert.equal(a.cast(p, 1), false);
  p.mana = 100;
  p.health = 0;
  assert.equal(a.cast(p, 1), false);
});
test("fireballs damage and fling enemies; freeze stops them; respawns randomize loadouts", () => {
  const { a, p, q } = duel();
  assert.ok(a.cast(p, 0));
  ticks(a, 45);
  assert.ok(q.health < 100);
  assert.ok(Math.abs(q.pushZ) > 0);
  Object.assign(q, {
    x: 0,
    z: 8,
    y: 0,
    vy: 0,
    pushX: 0,
    pushZ: 0,
    vx: 0,
    vz: 0,
  });
  assert.ok(a.cast(p, 1));
  ticks(a, 25);
  assert.ok(q.freeze > 0);
  const old = [...q.spells].sort().join();
  a.hurt(q, 100, p.id);
  assert.equal(q.health, 0);
  assert.equal(p.kills, 1);
  ticks(a, 190);
  assert.equal(q.health, 100);
  assert.notEqual([...q.spells].sort().join(), old);
});
test("shield reflects incoming magic with ownership changed to the defender", () => {
  const { a, p, q } = duel();
  q.spells = ["shield", "illusion", "dragon"];
  assert.ok(a.cast(q, 0));
  assert.ok(a.cast(p, 0));
  ticks(a, 25);
  assert.equal(q.health, 100);
  assert.ok(a.events.some((e) => e.type === "reflect" && e.owner === q.id));
  assert.ok(a.shots.some((s) => s.owner === q.id && s.reflects === 1));
  ticks(a, 45);
  assert.ok(p.health < 100);
});
test("illusions spawn three decoys and expire; dragons fly, fire and expire", () => {
  const { a, p, q } = duel();
  p.spells = ["illusion", "dragon", "shield"];
  assert.ok(a.cast(p, 0));
  assert.equal(a.illusions.length, 3);
  p.mana = 100;
  assert.ok(a.cast(p, 1));
  assert.equal(a.dragons.length, 1);
  ticks(a, 50);
  assert.ok(a.shots.some((s) => s.dragon));
  ticks(a, 400);
  assert.equal(a.illusions.length, 0);
  ticks(a, 300);
  assert.equal(a.dragons.length, 0);
});
test("bots fill six places and are replaced by humans; rounds end at fifteen knockouts", () => {
  const a = new Arena({ bots: 6 });
  a.fill();
  assert.equal(a.players.size, 6);
  const p = a.add("Friend");
  a.join(p);
  assert.equal([...a.players.values()].filter((p) => p.bot).length, 5);
  p.kills = 15;
  a.tick();
  assert.equal(a.winner, "Friend");
  assert.ok(a.intermission > a.time);
  ticks(a, 430);
  assert.equal(p.kills, 0);
  assert.equal(a.intermission, 0);
});

test("freeze recovery prevents chain locking and self-fireballs launch without self-damage", () => {
  const { a, p, q } = duel();
  p.spells = ["freeze", "fireball", "shield"];
  a.cast(p, 0);
  ticks(a, 30);
  assert.ok(q.freeze > 0);
  const thaw = a.time + q.freeze;
  p.cooldowns.freeze = 0;
  p.mana = 100;
  a.cast(p, 0);
  ticks(a, 30);
  assert.ok(a.time + q.freeze <= thaw + 0.03);
  const health = p.health;
  a.impact({ spell: "fireball", owner: p.id, x: p.x + 0.5, y: 0, z: p.z });
  assert.equal(p.health, health);
  assert.ok(p.pushX < 0);
  assert.ok(p.vy > 0);
});
