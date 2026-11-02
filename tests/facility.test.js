import test from "node:test";
import assert from "node:assert/strict";
import { Facility } from "../facility.js";
import {
  facility,
  blocked,
  front,
  route,
  distance,
  visible,
} from "../public/facility-world.js";
function room(n = 1, rng = 0.99) {
  const r = new Facility("TEST", { random: () => rng });
  for (let i = 0; i < n; i++) r.join("h" + i, "Human " + i);
  r.start();
  for (const p of r.players.values()) p.bot = false;
  r.time = 20;
  return r;
}
const survivor = (r) =>
  [...r.players.values()].find((p) => p.role === "survivor");
const monster = (r) => r.players.get(r.monster);
test("solo survivor faces a bot monster, other seats fill, and multiplayer draws a human creature", () => {
  const r = new Facility("SOLO");
  r.join("h", "Human");
  r.start();
  assert.equal(r.players.get("h").role, "survivor");
  assert.equal(r.players.get(r.monster).bot, true);
  assert.equal(r.players.size, 5);
  const b = room(3, 0.5);
  assert.ok(b.monster.startsWith("h"));
  assert.equal(
    [...b.players.values()].filter((p) => p.role === "monster").length,
    1,
  );
});
test("facility objectives and locker entrances are accessible along connected routes", () => {
  const m = facility();
  for (const l of m.lockers) {
    const f = front(l, 1.1);
    assert.equal(blocked(m, f.x, f.z), false, l.id);
    assert.ok(route(m, m.survivorSpawns[0], f).length, l.id);
  }
  for (const t of [...m.fuseSpawns, m.power, m.monsterSpawn, m.exit])
    assert.ok(route(m, m.survivorSpawns[0], t).length, JSON.stringify(t));
  assert.equal(visible(m, { x: -9, z: 5 }, { x: -5, z: 5 }), false);
});
test("stamina gates sprinting, crouching reduces speed/noise, stale inputs stop movement", () => {
  const r = room(),
    p = survivor(r);
  p.x = 0;
  p.z = 12;
  r.input(p, { z: 1, yaw: 0, sprint: true });
  r.tick(0.2);
  assert.ok(p.stamina < 100);
  assert.equal(p.speed, 6);
  r.input(p, { z: 1, yaw: 0, crouch: true, sprint: true });
  r.tick(0.1);
  assert.equal(p.crouch, true);
  assert.equal(p.speed, 1.65);
  assert.equal(p.noise, 1);
  const z = p.z;
  r.time += 2;
  r.tick(0.1);
  assert.equal(p.z, z);
});
test("cells are carried, installed with uninterrupted channels, and open the south exit", () => {
  const r = room(),
    p = survivor(r);
  for (const f of r.fuses) {
    p.x = f.x;
    p.z = f.z;
    r.interact(p);
    assert.equal(p.carrying, f.id);
    p.x = r.map.power.x;
    p.z = r.map.power.z;
    r.input(p, {});
    r.interact(p);
    assert.equal(p.channel.type, "power");
    r.time += 1.9;
    p.lastInput = r.time;
    r.channel(p);
    assert.equal(p.carrying, null);
  }
  assert.equal(r.power, 3);
  p.x = 0;
  p.z = r.map.exit.z;
  r.time = r.exitOpenAt + 1;
  r.interact(p);
  assert.equal(p.escaped, true);
  assert.equal(p.alive, false);
});
test("moving cancels cell installation and downing a carrier drops a recoverable cell", () => {
  const r = room(),
    p = survivor(r),
    f = r.fuses[0];
  p.x = f.x;
  p.z = f.z;
  r.interact(p);
  p.x = r.map.power.x;
  p.z = r.map.power.z;
  r.input(p, {});
  r.interact(p);
  p.x += 1;
  r.channel(p);
  assert.equal(p.channel, null);
  r.drop(p);
  assert.equal(f.state, "ground");
  assert.equal(f.owner, null);
});
test("four telegraphed claws down a survivor, allies can revive, and finishing/bleeding out eliminates", () => {
  const r = room(),
    m = monster(r),
    p = survivor(r);
  Object.assign(m, { x: 0, z: 5.3, yaw: 0 });
  Object.assign(p, { x: 0, z: 4 });
  for (let i = 0; i < 4; i++) {
    r.attack(m);
    r.time += 0.3;
    r.hit(m);
    r.time += 1.1;
  }
  assert.equal(p.down, true);
  const friend = [...r.players.values()].find(
    (q) => q.role === "survivor" && q !== p,
  );
  Object.assign(friend, { x: 0.6, z: 4, lastInput: r.time });
  r.interact(friend);
  r.time += 2.6;
  friend.lastInput = r.time;
  r.channel(friend);
  assert.equal(p.down, false);
  assert.equal(p.hp, 60);
  assert.ok(p.safeUntil > r.time);
  r.time += 5;
  p.down = true;
  p.downAt = r.time - 5;
  r.attack(m);
  r.time += 0.3;
  r.hit(m);
  assert.equal(p.alive, false);
});
test("mimic copies visible identity, hides monster role from survivors, and clawing breaks it", () => {
  const r = room(),
    m = monster(r),
    p = survivor(r);
  Object.assign(m, { x: 0, z: 5, yaw: 0 });
  Object.assign(p, { x: 0, z: 2 });
  r.mimic(m);
  assert.equal(m.mimic.name, p.name);
  const disguised = r.snapshot(p.id).players.find((q) => q.id === m.id);
  assert.equal(disguised.kind, "survivor");
  assert.equal(disguised.role, "survivor");
  assert.equal(disguised.name, p.name);
  assert.equal(
    r.snapshot(m.id).players.find((q) => q.id === m.id).role,
    "monster",
  );
  r.attack(m);
  assert.equal(m.mimic, null);
});
function search(rng = 0.99) {
  const r = room(1, rng),
    p = survivor(r),
    m = monster(r),
    l = r.map.lockers[0];
  Object.assign(p, front(l));
  r.interact(p);
  assert.equal(p.hidden, l.id);
  Object.assign(m, front(l));
  r.learned.cracks = true;
  r.interact(m);
  assert.equal(r.search.victim, p.id);
  return { r, p, m, l };
}
test("locker occupancy is private, escape is blocked during inspection, and three accurate beats avoid detection", () => {
  const { r, p, m } = search();
  assert.ok(!r.snapshot(m.id).players.some((q) => q.id === p.id));
  r.interact(p);
  assert.ok(p.hidden);
  for (let i = 0; i < 3; i++) {
    r.time = r.search.start + i * 1.6 + 0.8;
    r.beat(p, r.time);
  }
  assert.deepEqual(r.search.hits, [true, true, true]);
  r.time = r.search.endsAt;
  r.tick(0.01);
  assert.ok(p.hidden);
  assert.equal(r.search, null);
});
test("failed beats drag survivors out; an unlucky successful check costs health, not instant death", () => {
  for (const unlucky of [false, true]) {
    const { r, p } = search(unlucky ? 0.05 : 0.99);
    if (unlucky)
      for (let i = 0; i < 3; i++) {
        r.time = r.search.start + i * 1.6 + 0.8;
        r.beat(p, r.time);
      }
    r.time = r.search.endsAt;
    r.tick(0.01);
    assert.equal(p.hidden, null);
    assert.equal(p.hp, 75);
    assert.equal(p.alive, true);
    assert.ok(r.events.some((e) => e.type === "pull" && e.unlucky === unlucky));
  }
});
test("beat attempts outside a window cannot be overwritten by later spam or forged future time", () => {
  const { r, p } = search();
  r.time = r.search.start + 0.1;
  r.beat(p, r.time);
  r.time = r.search.start + 0.8;
  r.beat(p, r.time);
  assert.equal(r.search.hits[0], false);
  r.beat(p, r.time + 30);
  assert.equal(r.search.hits[1], null);
});
test("repeated tricks unlock distinct adaptations, and light resistance still permits repels", () => {
  const r = room(),
    m = monster(r),
    p = survivor(r);
  r.adapt = { lockers: 2, light: 3, sprint: 16 };
  r.learn();
  assert.deepEqual(r.learned, {
    cracks: true,
    resistance: true,
    hearing: true,
  });
  Object.assign(p, { x: 0, z: 4, yaw: 0, flash: true });
  Object.assign(m, { x: 0, z: 1 });
  for (let i = 0; i < 100; i++) {
    p.lastInput = r.time;
    r.tick(0.033);
  }
  assert.ok(m.stunUntil > 0);
  assert.ok(r.adapt.light > 3);
});
test("timeout, complete elimination, and round reset have consistent outcomes", () => {
  const r = room();
  r.time = r.endsAt;
  r.tick(0.01);
  assert.equal(r.winner, "monster");
  r.time = r.endsAt;
  r.tick(0.01);
  assert.equal(r.phase, "waiting");
  assert.equal(r.power, 0);
  const b = room();
  for (const p of b.players.values())
    if (p.role === "survivor") p.alive = false;
  b.check();
  assert.equal(b.winner, "monster");
  const c = room();
  for (const p of c.players.values())
    if (p.role === "survivor") {
      p.alive = false;
      p.escaped = true;
    }
  c.check();
  assert.equal(c.winner, "survivors");
});
test("a live human disconnect becomes a bot without ending the expedition", () => {
  const r = room();
  r.leave("h0");
  assert.equal(r.players.get("h0").bot, true);
  assert.equal(r.phase, "active");
});
test("bots patrol, collect cells, and maintain finite states in a simulated match", () => {
  const r = new Facility("BOTS", { random: () => 0.41 });
  r.join("h", "Observer");
  r.start();
  for (let i = 0; i < 100 * 30 && r.phase === "active"; i++) r.tick();
  assert.ok(r.fuses.some((f) => f.state !== "ground") || r.power > 0);
  for (const p of r.players.values())
    assert.ok([p.x, p.z, p.stamina, p.hp].every(Number.isFinite));
  if (r.time - r.startedAt >= 80) assert.ok(r.learned.cracks);
  else assert.equal(r.phase, "results");
});
test("a second real player can take over the solo bot creature without duplicate seats", () => {
  const r = new Facility("TAKEOVER");
  r.join("a", "A");
  r.start();
  const before = r.players.get(r.monster);
  assert.equal(before.bot, true);
  r.join("b", "B");
  assert.equal(r.monster, "b");
  assert.equal(r.players.get("b").role, "monster");
  assert.equal(r.players.size, 5);
  assert.equal(
    [...r.players.values()].filter((p) => p.role === "monster").length,
    1,
  );
});
test("hiding lets a survivor recover sprint stamina", () => {
  const { r, p } = search();
  p.stamina = 20;
  r.tick(0.5);
  assert.ok(p.stamina > 20);
  assert.equal(p.hidden, r.map.lockers[0].id);
});
test("complex is 2.4 times the original footprint and expeditions allow ten minutes", () => {
  const r = room();
  assert.deepEqual(r.map.bounds, { x: 36, z: 32 });
  assert.ok(r.map.rooms.length >= 10);
  assert.equal(r.endsAt - r.startedAt, 600);
  assert.equal(r.releaseAt - r.startedAt, 20);
});
test("claw wind-up allows movement to dodge before contact", () => {
  const r = room(),
    m = monster(r),
    p = survivor(r);
  Object.assign(m, { x: 0, z: 5.3, yaw: 0 });
  Object.assign(p, { x: 0, z: 4 });
  r.attack(m);
  assert.equal(p.hp, 100);
  p.x = 4;
  r.time += 0.3;
  r.hit(m);
  assert.equal(p.hp, 100);
  assert.equal(m.pendingAttack, null);
});
test("listening pulse only marks noisy moving survivors and is private, costly, and on cooldown", () => {
  const r = room(),
    m = monster(r),
    p = survivor(r);
  Object.assign(m, { x: 0, z: 0, stamina: 100 });
  Object.assign(p, { x: 0, z: 8, noise: 8, crouch: false });
  for (const q of r.players.values()) if (q !== m && q !== p) q.noise = 0;
  r.ability(m, "sense");
  assert.equal(m.pings.length, 1);
  assert.equal(m.stamina, 75);
  assert.equal(r.snapshot(p.id).pings.length, 0);
  assert.equal(r.snapshot(m.id).pings.length, 1);
  r.ability(m, "sense");
  assert.equal(m.stamina, 75);
  r.time += 23;
  p.crouch = true;
  r.ability(m, "sense");
  assert.equal(m.pings.length, 0);
});
test("blackout is local and temporary, preserves survivor flashlights, and breaks disguise", () => {
  const r = room(),
    m = monster(r),
    p = survivor(r);
  Object.assign(m, { x: 0, z: 0, stamina: 100, mimic: { name: "Borrowed" } });
  p.flash = true;
  r.ability(m, "blackout");
  assert.equal(m.stamina, 65);
  assert.equal(m.mimic, null);
  assert.equal(r.blackout.radius, 12);
  assert.equal(p.flash, true);
  r.time += 7;
  r.tick(0.01);
  assert.equal(r.blackout, null);
});
