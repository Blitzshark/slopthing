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
  for (let i = 0; i < 420; i++) {
    h.input(p, { work: true });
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
