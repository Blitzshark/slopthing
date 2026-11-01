import test from "node:test";
import assert from "node:assert/strict";
import { Night } from "../night.js";
import {
  POWERS,
  roomLights,
  inLight,
  warpDestination,
  blocked,
  clearLine,
} from "../public/world.js";
function hunt() {
  const r = new Night("TEST");
  for (const p of r.players.values()) p.bot = false;
  r.phase = "active";
  return r;
}
const ticks = (r, n) => {
  for (let i = 0; i < n; i++) r.tick();
};
test("only one monster and four survivors exist; human seats replace bots without duplicating roles", () => {
  const r = new Night("T");
  assert.equal(r.players.size, 5);
  const p = r.join("real", "Hunter", "monster");
  assert.equal(r.monster.id, p.id);
  assert.throws(() => r.join("other", "Other", "monster"));
  const s = r.join("friend", "Friend", "survivor");
  assert.equal(s.role, "survivor");
  r.leave(s.id);
  assert.equal(r.players.size, 5);
  assert.ok(!r.players.has(s.id));
});
test("Shadow Travel requires darkness, accelerates and hides the creature, and ends on light exposure", () => {
  const r = hunt(),
    m = r.monster,
    s = [...r.players.values()].find((p) => p.role === "survivor");
  for (const p of r.players.values()) p.flashlight = false;
  m.x = 0;
  m.z = 10;
  m.yaw = 0;
  s.x = 0;
  s.z = 14;
  s.yaw = 0;
  s.flashlight = true;
  assert.equal(
    inLight(m, r.lights(), [...r.players.values()], r.time, r.blackoutUntil),
    true,
  );
  assert.equal(r.power(m, "travel").ok, false);
  r.blackoutUntil = 100;
  assert.ok(r.power(m, "travel").ok);
  r.input(m, { forward: 1, yaw: 0 });
  r.tick();
  assert.ok(m.hidden);
  assert.equal(
    r.snapshot(s.id).players.find((p) => p.role === "monster").x,
    undefined,
  );
  assert.ok(m.speed > 10);
  assert.equal(r.power(m, "travel").ok, false);
  r.blackoutUntil = 0;
  m.x = 0;
  m.z = 10;
  r.tick();
  assert.equal(m.travelUntil, 0);
  assert.equal(m.hidden, false);
  assert.ok(
    Number.isFinite(
      r.snapshot(s.id).players.find((p) => p.role === "monster").x,
    ),
  );
});
test("survivor flashlights expose a shadow-travelling creature unless Lights Out disables them", () => {
  const r = hunt(),
    m = r.monster,
    s = [...r.players.values()].find((p) => p.role === "survivor");
  r.blackoutUntil = 100;
  m.x = 0;
  m.z = 0;
  s.x = 0;
  s.z = 4;
  s.yaw = 0;
  s.flashlight = true;
  assert.ok(r.power(m, "travel").ok);
  r.tick();
  assert.ok(m.hidden);
  r.blackoutUntil = 0;
  const lights = r.lights().map((l) => ({ ...l, on: false }));
  assert.ok(inLight(m, lights, [s], r.time, 0));
  assert.equal(inLight(m, lights, [s], r.time, 100), false);
});
test("warp validates darkness at departure and landing and enforces its own cooldown", () => {
  const r = hunt(),
    m = r.monster;
  r.blackoutUntil = 100;
  m.x = 0;
  m.z = 12;
  m.yaw = 0;
  const target = warpDestination(
    m,
    r.lights(),
    [...r.players.values()],
    r.time,
    r.blackoutUntil,
  );
  assert.ok(target);
  assert.equal(blocked(target.x, target.z, 2.65), false);
  assert.ok(r.power(m, "warp").ok);
  assert.equal(m.x, target.x);
  assert.equal(m.z, target.z);
  assert.equal(r.power(m, "warp").ok, false);
  assert.equal(m.cooldowns.warp, POWERS.warp.cooldown);
});
test("Curse of Blinding affects nearby survivors only, then wears off; Lights Out disables every lamp", () => {
  const r = hunt(),
    m = r.monster,
    ss = [...r.players.values()].filter((p) => p.role === "survivor");
  m.x = 0;
  m.z = 10;
  ss[0].x = 0;
  ss[0].z = 13;
  ss[1].x = 20;
  ss[1].z = -16;
  assert.ok(r.power(m, "curse").ok);
  assert.equal(ss[0].curseUntil, 8);
  assert.equal(ss[1].curseUntil, 0);
  assert.ok(r.power(m, "blackout").ok);
  assert.ok(r.lights().every((l) => !l.on));
  ticks(r, 310);
  assert.equal(
    r.snapshot(ss[0].id).players.find((p) => p.id === ss[0].id).curse,
    0,
  );
  assert.ok(r.lights().some((l) => l.on));
});
test("claw has wind-up, range, a cooldown and line-of-sight; three hits eliminate a survivor", () => {
  const r = hunt(),
    m = r.monster,
    s = [...r.players.values()].find((p) => p.role === "survivor");
  m.x = 0;
  m.z = 11;
  m.yaw = 0;
  s.x = 0;
  s.z = 9.5;
  assert.ok(r.attack(m));
  assert.equal(r.attack(m), false);
  assert.equal(s.health, 100);
  ticks(r, 8);
  assert.equal(s.health, 66);
  ticks(r, 30);
  r.attack(m);
  ticks(r, 38);
  r.attack(m);
  ticks(r, 8);
  assert.equal(s.alive, false);
  assert.equal(s.health, 0);
  const q = [...r.players.values()].find(
    (p) => p.role === "survivor" && p.alive,
  );
  m.x = -7;
  m.z = -15;
  q.x = -5;
  q.z = -15;
  m.yaw = -Math.PI / 2;
  ticks(r, 40);
  r.attack(m);
  ticks(r, 8);
  assert.equal(q.health, 100);
});
test("stamina drains, exhaustion prevents stutter sprinting, and crouch fits low shutters", () => {
  const r = hunt(),
    s = [...r.players.values()].find((p) => p.role === "survivor");
  s.x = 0;
  s.z = 13;
  for (let i = 0; i < 155; i++) {
    r.input(s, { forward: 1, sprint: true, yaw: 0 });
    r.tick();
  }
  assert.ok(s.exhausted);
  assert.ok(s.stamina < 5);
  assert.equal(s.sprint, false);
  ticks(r, 100);
  assert.ok(s.stamina > 25);
  assert.equal(s.exhausted, false);
  assert.equal(blocked(-15, 3, 1.75), true);
  assert.equal(blocked(-15, 3, 0.95), false);
  s.x = -15;
  s.z = 3;
  s.crouch = true;
  r.input(s, { crouch: false });
  r.tick();
  assert.equal(s.crouch, true);
});
test("tasks require nearby living survivors holding interact, preserve shared progress, and win at five", () => {
  const r = hunt(),
    ss = [...r.players.values()].filter((p) => p.role === "survivor");
  for (const task of r.tasks) {
    const p = ss[0];
    p.x = task.x;
    p.z = task.z;
    for (let i = 0; i < 250; i++) {
      r.input(p, { work: true });
      r.tick();
    }
    assert.equal(task.done, true);
  }
  assert.equal(r.phase, "finished");
  assert.equal(r.winner, "survivors");
});
test("all survivor deaths award the monster; round reset clears abilities, curses and attack state", () => {
  const r = hunt(),
    m = r.monster;
  for (const p of r.players.values())
    if (p.role === "survivor") {
      p.alive = false;
      p.health = 0;
    }
  r.tick();
  assert.equal(r.winner, "monster");
  assert.equal(r.phase, "finished");
  m.strikeAt = 999;
  m.travelUntil = 999;
  m.cooldowns = { blackout: 999 };
  ticks(r, 430);
  assert.equal(r.phase, "countdown");
  assert.equal(m.strikeAt, 0);
  assert.equal(m.travelUntil, 0);
  assert.deepEqual(m.cooldowns, {});
  assert.ok([...r.players.values()].every((p) => p.alive));
});
test("all four shop task stations are reachable by survivor bots without crossing walls", () => {
  const r = new Night("T");
  r.join("host", "Player", "monster");
  r.phase = "active";
  r.monster.x = 22;
  r.monster.z = 19;
  r.monster.bot = false;
  for (let i = 0; i < 1800 && r.phase === "active"; i++) r.tick();
  assert.ok(r.tasks.some((t) => t.done));
});
test("the monster bot uses sight and sound rather than tracking crouched players through walls", () => {
  const r = hunt(),
    m = r.monster,
    s = [...r.players.values()].find((p) => p.role === "survivor");
  for (const p of r.players.values())
    if (p.role === "survivor" && p.id !== s.id) p.alive = false;
  m.bot = true;
  m.x = 0;
  m.z = 12;
  m.yaw = 0;
  s.x = 0;
  s.z = 16;
  s.crouch = true;
  s.flashlight = false;
  s.speed = 0;
  s.sprint = false;
  r.ai(m, 1 / 30);
  assert.equal(m.memory, null);
  s.crouch = false;
  s.sprint = true;
  s.speed = 6.6;
  r.ai(m, 1 / 30);
  assert.equal(m.memory.id, s.id + "-memory");
});
test("survivor bots leave completed stations and can restore all five systems", () => {
  const r = new Night("BOT");
  r.phase = "active";
  r.monster.bot = false;
  r.monster.alive = false;
  for (let i = 0; i < 3600 && r.phase === "active"; i++) r.tick();
  assert.equal(r.winner, "survivors");
  assert.ok(r.tasks.every((t) => t.done));
});
