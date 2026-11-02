import test from "node:test";
import assert from "node:assert/strict";
import * as C from "cannon-es";
import { Battle } from "../battle.js";
import {
  bladePose,
  segmentDistance,
  WEAPONS,
  SPELLS,
} from "../public/combat.js";
import { followHeight } from "../public/camera.js";
import { battlefield, route } from "../public/world.js";
function duel() {
  const h = new Battle("TEST"),
    p = [...h.players.values()][0],
    q = [...h.players.values()].find((p) => p.team === "red");
  for (const a of [...h.players.values()])
    if (a !== p && a !== q) {
      h.world.removeBody(a.body);
      h.players.delete(a.id);
    }
  h.phase = "active";
  for (const a of [p, q]) {
    a.bot = false;
    a.weapon = "sword";
    a.safeUntil = 0;
    a.x = 0;
    a.y = 0;
    a.z = a === p ? 2 : 0.5;
    a.body.position.set(a.x, 0.9, a.z);
  }
  return { h, p, q };
}
function advance(h, seconds) {
  for (let t = 0; t < seconds; t += 1 / 30) {
    for (const p of h.players.values()) if (!p.bot) h.input(p, {});
    h.tick();
  }
}
test("armies have 16 soldiers per side and joining deploys a fresh selected loadout", () => {
  const h = new Battle("TEST");
  assert.equal(h.players.size, 32);
  assert.equal(
    [...h.players.values()].filter((p) => p.team === "red").length,
    16,
  );
  const p = h.join("me", "<Bryan>", "red", "axe");
  assert.equal(p.name, "Bryan");
  assert.equal(p.weapon, "axe");
  assert.equal(p.team, "red");
  assert.equal(p.health, 120);
  assert.equal(h.players.size, 32);
  h.leave("me");
  assert.equal([...h.players.values()].filter((p) => !p.bot).length, 0);
  assert.equal(h.players.size, 32);
});
test("blade segment math is geometric and view pitch changes strike height", () => {
  assert.equal(
    segmentDistance(
      { x: -1, y: 0, z: 0 },
      { x: 1, y: 0, z: 0 },
      { x: 0, y: -1, z: 0 },
      { x: 0, y: 1, z: 0 },
    ),
    0,
  );
  const p = {
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    pitch: 0,
    weapon: "sword",
    attack: { startedAt: 0, releasedAt: 0.2, style: "right" },
  };
  const straight = bladePose(p, 0.34);
  p.pitch = -0.7;
  const down = bladePose(p, 0.34);
  assert.ok(down.tip.y < straight.tip.y);
  assert.ok(
    Math.abs(
      Math.hypot(
        straight.tip.x - straight.handle.x,
        straight.tip.y - straight.handle.y,
        straight.tip.z - straight.handle.z,
      ) - WEAPONS.sword.length,
    ) < 1e-6,
  );
});
test("swept blade contact damages once per swing and holding does not deal damage", () => {
  const { h, p, q } = duel();
  assert.ok(h.startAttack(p));
  advance(h, 0.3);
  assert.equal(q.health, 120);
  h.releaseAttack(p);
  advance(h, 0.6);
  const health = q.health;
  assert.ok(health < 120);
  advance(h, 0.3);
  assert.equal(q.health, health);
});
test("fully charged attacks deal more damage than light cuts", () => {
  const a = duel();
  a.h.startAttack(a.p);
  a.h.releaseAttack(a.p);
  advance(a.h, 0.7);
  const light = 120 - a.q.health;
  const b = duel();
  b.h.startAttack(b.p);
  advance(b.h, 0.85);
  b.h.releaseAttack(b.p);
  advance(b.h, 0.7);
  assert.ok(120 - b.q.health > light);
});
test("a stale frontal block absorbs a blow and drains stamina", () => {
  const { h, p, q } = duel();
  h.block(q, true);
  q.blockAt = -5;
  h.startAttack(p);
  h.releaseAttack(p);
  advance(h, 0.5);
  assert.equal(q.health, 120);
  assert.ok(h.events.some((e) => e.type === "block"));
  assert.ok(q.stamina < 100);
});
test("timed parries stagger the attacker and attacks from behind bypass guard", () => {
  const a = duel();
  a.h.startAttack(a.p);
  a.h.releaseAttack(a.p);
  advance(a.h, 0.16);
  a.h.block(a.q, true);
  advance(a.h, 0.3);
  assert.equal(a.q.health, 120);
  assert.ok(a.h.events.some((e) => e.type === "parry"));
  assert.ok(a.p.guardUntil > a.h.time);
  const b = duel();
  b.q.yaw = 0;
  b.h.block(b.q, true);
  b.h.startAttack(b.p);
  b.h.releaseAttack(b.p);
  advance(b.h, 0.6);
  assert.ok(b.q.health < 120);
});
test("static collision stops the blade before an enemy behind the wall", () => {
  const { h, p, q } = duel();
  const wall = new C.Body({
    mass: 0,
    shape: new C.Box(new C.Vec3(3, 2, 0.12)),
    position: new C.Vec3(0, 1, 1.1),
    collisionFilterGroup: 1,
  });
  h.world.addBody(wall);
  h.startAttack(p);
  h.releaseAttack(p);
  advance(h, 0.7);
  assert.equal(q.health, 120);
  assert.ok(h.events.some((e) => e.type === "clash"));
});
test("stamina gates attacks and shield kicks stagger targets", () => {
  const { h, p, q } = duel();
  p.stamina = 0;
  assert.equal(h.startAttack(p), false);
  p.stamina = 100;
  q.z = 0.4;
  q.body.position.z = 0.4;
  assert.ok(h.kick(p));
  assert.ok(q.rag);
  assert.equal(q.rag.length, 11);
  assert.ok(q.health < 120);
  assert.equal(h.kick(p), false);
});
test("force magic consumes mana and creates constrained ragdolls that recover", () => {
  const { h, p, q } = duel();
  p.spell = "force";
  assert.ok(h.spell(p));
  assert.equal(p.mana, 70);
  assert.equal(h.spell(p), false);
  assert.equal(q.rag.length, 11);
  assert.ok(q.ragJoints.length >= 10);
  assert.equal(h.recover(q), false);
  advance(h, 3);
  assert.equal(q.rag, null);
  assert.ok(h.world.bodies.includes(q.body));
});
test("fireball is a traveling projectile with damage and physical knockdown", () => {
  const { h, p, q } = duel();
  p.spell = "fire";
  assert.ok(h.spell(p));
  assert.equal(h.projectiles.length, 1);
  advance(h, 0.7);
  assert.ok(q.health < 120);
  assert.ok(q.rag);
  assert.ok(h.events.some((e) => e.type === "fireburst"));
});
test("grabs and throws use constraints and cannot hold a respawn forever", () => {
  const { h, p, q } = duel();
  q.health = 50;
  q.z = 0.5;
  q.body.position.z = 0.5;
  assert.ok(h.grab(p));
  assert.equal(q.grabbedBy, p.id);
  assert.equal(h.recover(q), false);
  assert.ok(p.grab.constraint);
  h.release(p, true);
  assert.equal(q.grabbedBy, null);
  assert.ok(q.rag[1].velocity.z < 0);
  h.hurt(q, 999, p);
  advance(h, 6.5);
  assert.equal(q.alive, true);
  assert.equal(q.rag, null);
  assert.ok(h.world.bodies.includes(q.body));
  assert.equal(h.score.blue, 1);
});
test("kills score for the army, round results reset and refill the ranks", () => {
  const { h, p, q } = duel();
  h.hurt(q, 999, p);
  assert.equal(h.score.blue, 1);
  assert.equal(q.alive, false);
  h.finish("blue");
  h.time = h.endsAt + 0.1;
  h.tick();
  assert.equal(h.players.size, 32);
  assert.equal(h.phase, "countdown");
  assert.equal(h.score.blue, 0);
  assert.equal(q.alive, true);
});
test("castle routes connect the opposing spawn fields", () => {
  const w = battlefield();
  assert.ok(route(w, w.spawns.blue, w.spawns.red).length > 10);
});
test("walking does not add bob, roll, or sprint FOV changes", () => {
  let y = 1.65;
  for (let i = 0; i < 120; i++)
    y = followHeight(y, 1.65 + Math.sin(i) * 0.02, {
      grounded: i % 2 === 0,
      dt: 1 / 60,
    });
  assert.equal(y, 1.65);
});
test("large armies actually march, fight, respawn and remain finite", () => {
  const h = new Battle("WAR");
  for (let i = 0; i < 1350; i++) h.tick();
  assert.ok(h.score.blue + h.score.red > 0);
  assert.equal(h.players.size, 32);
  assert.ok([...h.players.values()].some((p) => p.deaths > 0));
  for (const b of h.world.bodies)
    assert.ok(
      [
        ...b.position.toArray(),
        ...b.quaternion.toArray(),
        ...b.velocity.toArray(),
      ].every(Number.isFinite),
    );
  assert.ok(h.world.bodies.length < 420);
});
test("holding guard during greatsword recovery raises it when the swing finishes", () => {
  const { h, p } = duel();
  p.weapon = "greatsword";
  h.startAttack(p);
  h.releaseAttack(p);
  assert.equal(h.block(p, true), false);
  assert.equal(p.guardHeld, true);
  advance(h, 1.5);
  assert.equal(p.attack, null);
  assert.equal(p.blocking, true);
  h.block(p, false);
  advance(h, 0.1);
  assert.equal(p.blocking, false);
});
