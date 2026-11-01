import { checkHit, checkPosition } from "../public/skill.js";
import test from "node:test";
import assert from "node:assert/strict";
import { Hunt } from "../hunt.js";
import { makeWorld, route, blocked } from "../public/world.js";
function match() {
  const h = new Hunt("TEST");
  h.phase = "active";
  for (const p of h.players.values()) p.bot = false;
  return h;
}
function advance(h, n) {
  for (let t = 0; t < n; t += 1 / 30) h.tick();
}
test("five seats, distinct validated kits, and bot replacement", () => {
  const h = new Hunt("TEST");
  assert.equal(h.players.size, 5);
  assert.equal(h.killer.role, "killer");
  const p = h.join("me", "<Bryan>", "killer", "drifter", "night");
  assert.equal(p.character, "drifter");
  assert.equal(p.name, "Bryan");
  assert.equal(h.players.size, 5);
  assert.throws(() => h.join("two", "Two", "killer"));
  h.leave("me");
  assert.equal(h.players.size, 5);
  assert.ok(h.killer.bot);
});
test("melee has a windup, reach, forward arc, and wall occlusion", () => {
  const h = match(),
    k = h.killer,
    s = [...h.players.values()].find((p) => p.role === "survivor");
  Object.assign(k, { x: 0, z: 15, yaw: 0 });
  Object.assign(s, { x: 0, z: 13 });
  h.attack(k);
  assert.equal(s.health, 95);
  advance(h, 0.34);
  assert.equal(s.health, 63);
  assert.equal(h.attack(k), false);
  advance(h, 1);
  s.x = 0;
  s.z = 17;
  h.attack(k);
  advance(h, 0.34);
  assert.equal(s.health, 63);
  advance(h, 1);
  Object.assign(k, { x: -27.5, z: -15, yaw: -Math.PI / 2 });
  Object.assign(s, { x: -26, z: -15 });
  h.attack(k);
  advance(h, 0.34);
  assert.equal(s.health, 63);
});
test("abilities are role bound with cooldowns; healing and snares function", () => {
  const h = match(),
    k = h.killer,
    s = [...h.players.values()].find((p) => p.role === "survivor");
  Object.assign(k, { x: 0, z: 15, yaw: 0 });
  assert.equal(h.power(s, "rush").ok, false);
  assert.equal(h.power(k, "trap").ok, true);
  assert.equal(h.power(k, "trap").ok, false);
  Object.assign(s, { x: 0, z: 13.3 });
  advance(h, 1.1);
  assert.equal(s.health, 83);
  assert.ok(s.stunUntil > h.time);
  advance(h, 1.6);
  s.character = "medic";
  s.health = 40;
  assert.equal(h.power(s, "bandage").ok, true);
  assert.equal(s.health, 65);
});
test("stamina drains, crouching prevents sprint, exhaustion recovers", () => {
  const h = match(),
    p = [...h.players.values()].find((p) => p.role === "survivor");
  h.input(p, { forward: 1, sprint: true, yaw: 0 });
  advance(h, 0.4);
  assert.ok(p.stamina < p.maxStamina);
  h.input(p, { forward: 1, sprint: true, crouch: true });
  advance(h, 0.2);
  assert.ok(p.crouch);
  assert.equal(p.sprint, false);
  h.input(p, {});
  advance(h, 2);
  assert.equal(p.stamina, p.maxStamina);
});
test("pallet stun and two physical hits break the dropped pallet", () => {
  const h = match(),
    k = h.killer,
    p = [...h.players.values()].find((p) => p.role === "survivor"),
    t = h.pallets[0];
  Object.assign(p, { x: t.x, z: t.z + 1 });
  Object.assign(k, { x: t.x, z: t.z - 1, yaw: Math.PI });
  assert.ok(h.pallet(p));
  assert.ok(k.stunUntil > h.time);
  advance(h, 2.3);
  h.attack(k);
  advance(h, 0.4);
  assert.equal(t.health, 1);
  advance(h, 1);
  h.attack(k);
  advance(h, 0.4);
  assert.equal(t.state, "broken");
});
test("generator work, rescue timer, map rotation and results reset", () => {
  const h = match(),
    p = [...h.players.values()].find((p) => p.role === "survivor"),
    t = h.tasks[0];
  Object.assign(p, { x: t.x, z: t.z + 1.5 });
  assert.equal(h.startRepair(p), true);
  for (let i = 0; i < 1000; i++) {
    h.input(p, {});
    if (p.check && checkHit(p.check, h.time)) h.resolveCheck(p, p.check.id);
    h.tick();
  }
  assert.ok(t.done);
  assert.ok(h.remaining < 190 - 25);
  h.finish("survivors", "Test");
  h.reset();
  assert.equal(h.mapId, "ironworks");
  assert.equal(h.winner, null);
  assert.equal(h.phase, "countdown");
  assert.equal(h.lastSurvivor, false);
});
for (const id of ["pinewatch", "ironworks"])
  test(
    id + " has navigable routes to every generator and bots repair them",
    () => {
      const w = makeWorld(id);
      for (const s of [...w.spawns.survivors, w.spawns.killer])
        assert.equal(blocked(w, s.x, s.z), false);
      for (const t of w.generators) {
        const r = route(w, w.spawns.survivors[0], t, 1.7);
        assert.ok(r.length, t.label + " must be reachable");
      }
      const h = new Hunt("BOTS", id);
      h.killer.bot = false;
      h.killer.alive = false;
      for (let i = 0; i < 5400 && h.phase !== "finished"; i++) h.tick();
      assert.ok(
        h.tasks.every((t) => t.done),
        JSON.stringify(h.tasks),
      );
      assert.equal(h.winner, "survivors");
    },
  );
test("vault moves across low cover, lands exactly, and resets cleanly", () => {
  const h = match(),
    p = [...h.players.values()].find((p) => p.role === "survivor");
  Object.assign(p, { x: -4, z: -1 });
  assert.equal(h.vault(p), true);
  advance(h, 0.3);
  assert.ok(p.y > 0.5);
  assert.equal(h.vault(p), false);
  advance(h, 0.4);
  assert.equal(p.z, 3);
  assert.equal(p.y, 0);
  assert.equal(p.vaultTo, null);
  h.reset();
  assert.equal(p.vaultTo, null);
});
test("Drifter blade deals damage, applies slow, and cannot use Foreman traps", () => {
  const h = match(),
    k = h.killer,
    s = [...h.players.values()].find((p) => p.role === "survivor");
  k.character = "drifter";
  Object.assign(k, { x: 0, z: 15, yaw: 0 });
  Object.assign(s, { x: 0, z: 11 });
  assert.equal(h.power(k, "trap").ok, false);
  assert.equal(h.power(k, "throw").ok, true);
  advance(h, 0.3);
  assert.equal(s.health, 77);
  assert.ok(s.slowUntil > h.time);
  assert.equal(h.projectiles.length, 0);
  assert.equal(h.power(k, "throw").ok, false);
});
test("one press starts repairs; timed checks use the server clock and are private", () => {
  const h = match(),
    p = [...h.players.values()].find((p) => p.role === "survivor"),
    t = h.tasks[0];
  h.random = () => 0.5;
  Object.assign(p, { x: t.x, z: t.z + 1.5 });
  assert.equal(h.action(p, { action: "repair" }), true);
  advance(h, 0.9);
  assert.equal(p.working, t.id);
  assert.ok(p.check);
  assert.equal(
    h.snapshot(p.id).players.find((q) => q.id === p.id).check.id,
    p.check.id,
  );
  assert.equal(
    h.snapshot(h.killer.id).players.find((q) => q.id === p.id).check,
    null,
  );
  assert.equal(h.resolveCheck(p, "forged"), false);
  const before = t.progress;
  advance(h, 0.4);
  assert.equal(t.progress, before);
  while (!checkHit(p.check, h.time)) h.tick();
  const id = p.check.id;
  assert.equal(
    h.action(p, { action: "skillcheck", checkId: id, success: false, time: 0 }),
    true,
  );
  assert.equal(p.check, null);
  assert.equal(h.resolveCheck(p, id), false);
  assert.ok(t.progress > before);
  h.input(p, { forward: 1 });
  h.tick();
  assert.equal(p.working, null);
  assert.equal(p.check, null);
});
test("failed or missed skill checks lose progress and alert the killer for eight seconds", () => {
  const h = match(),
    p = [...h.players.values()].find((p) => p.role === "survivor"),
    t = h.tasks[0];
  Object.assign(p, { x: t.x, z: t.z + 1.5 });
  t.progress = 0.4;
  h.startRepair(p);
  advance(h, 0.9);
  const before = t.progress;
  assert.equal(h.resolveCheck(p, p.check.id), false);
  assert.ok(t.progress < before);
  assert.equal(t.alertUntil, h.time + 8);
  assert.equal(h.killer.memory.x, t.x);
  assert.ok(p.repairPausedUntil > h.time);
  advance(h, 4.1);
  assert.ok(p.check);
  advance(h, 2.4);
  assert.equal(p.checkResult, "failed");
  assert.ok(t.alertUntil > h.time);
  assert.equal(h.startRepair(h.killer), false);
});
test("stopping and restarting cannot skip checks to gain progress", () => {
  const h = match(),
    p = [...h.players.values()].find((p) => p.role === "survivor"),
    t = h.tasks[0];
  Object.assign(p, { x: t.x, z: t.z + 1.5 });
  h.startRepair(p);
  advance(h, 0.9);
  const before = t.progress;
  for (let i = 0; i < 10; i++) {
    h.startRepair(p);
    h.startRepair(p);
    advance(h, 0.2);
  }
  assert.equal(t.progress, before);
});
