"use strict";
const test = require("node:test"), assert = require("node:assert/strict"),
  C = require("../public/dungeon-core.js"), D = require("../public/dungeon-data.js"),
  Progression = require("../public/progression.js");

function create() {
  const profile = Progression.purchase({ ...C.profile(), embers: 1000 }, "class", "necromancer");
  const g = new C.Game(profile, "necromancer", 431);
  Object.assign(g.room, { type: "entrance", cleared: true, exits: [], fixtures: [], terrain: [] });
  g.room.tiles = Array.from({ length: g.room.h }, (_, y) => Array.from({ length: g.room.w }, (_, x) => x === 0 || y === 0 || x === g.room.w - 1 || y === g.room.h - 1 ? 1 : 0));
  g.enemies = g.room.enemies = []; g.drops = g.room.drops = [];
  Object.assign(g.p, { x: 17, y: 15, facing: 0 });
  return g;
}
function step(g, seconds) {
  for (let frame = 0; frame < Math.round(seconds * 60); frame++) g.advance(1 / 60);
}
function target(g) {
  const e = g._spawn("guardian", 19, 15);
  Object.assign(e, { hp: 1000000, maxHp: 1000000, stun: 1000, cooldown: 1000 });
  return e;
}

test("Army minions die naturally after 40 seconds even while fighting and invulnerable", () => {
  const g = create(), e = target(g);
  assert.equal(g._skill(), true);
  assert.equal(g.summons.length, 8);
  assert.ok(g.summons.every(s => s.persistent && s.ttl === 40 && s.maxTtl === 40));
  assert.deepEqual([...new Set(g.summons.map(s => s.maxHp))].sort((a, b) => a - b), [32, 44, 58]);
  step(g, 39.5);
  assert.ok(e.hp < e.maxHp, "the army actively fought its living target");
  assert.ok(g.summons.every(s => s.hp === s.maxHp && Math.abs(s.ttl - .5) < 1e-8));
  g.summons.forEach(s => { s.iframes = 1; });
  step(g, .5);
  assert.equal(g.summons.length, 8, "expired allies stay visible for their death animation");
  assert.ok(g.summons.every(s => s.hp === 0 && s.ttl === 0 && s.deathTime > 0));
  assert.equal(g.events.filter(e => e.type === "summondeath").length, 8);
  assert.ok(g.effects.filter(e => e.kind === "poof" || e.kind === "impact").length >= 8);
  step(g, .75);
  assert.equal(g.summons.length, 0);
  assert.equal(g.events.filter(e => e.type === "summondeath").length, 8, "each ally dies once");
});

test("passive weak undead keep their 10-second idle timer and renew it in combat", () => {
  const g = create(), s = g._summon(0);
  assert.equal(s.persistent, false); assert.equal(s.maxHp, 22); assert.equal(s.maxTtl, 10);
  step(g, 9.5);
  assert.ok(s.hp > 0 && Math.abs(s.ttl - .5) < 1e-8);
  target(g); step(g, 20);
  assert.equal(s.hp, s.maxHp); assert.equal(s.ttl, 10);
  g.enemies = g.room.enemies = [];
  step(g, 9.5); assert.ok(s.hp > 0);
  step(g, .5); assert.equal(s.hp, 0); assert.ok(s.deathTime > 0);
});

test("individual Army ages survive room changes and repeated Continue without renewal", () => {
  const g = create(), first = g._summon(0, "skeleton", true);
  step(g, 12.5);
  const second = g._summon(0, "ghoul", true);
  step(g, 22.5);
  assert.ok(Math.abs(first.ttl - 5) < 1e-8);
  assert.ok(Math.abs(second.ttl - 17.5) < 1e-8);
  const before = g.summons.map(s => s.ttl);
  g._enter("hall");
  assert.deepEqual(g.summons.map(s => s.ttl), before, "room travel preserves each remaining lifetime");
  // Continue in the safe room so only the lifetime, rather than incoming attacks, decides death.
  g._enter("entrance");
  let restored = C.Game.restore(g.save());
  assert.ok(restored); assert.deepEqual(restored.summons.map(s => s.ttl), before);
  step(restored, 4.5);
  const remaining = restored.summons.map(s => s.ttl);
  restored = C.Game.restore(restored.save());
  assert.ok(restored); assert.deepEqual(restored.summons.map(s => s.ttl), remaining);
  step(restored, .5);
  assert.equal(restored.summons[0].hp, 0);
  assert.ok(restored.summons[1].hp > 0 && Math.abs(restored.summons[1].ttl - 12.5) < 1e-8);
  const duringDeath = C.Game.restore(restored.save());
  assert.ok(duringDeath);
  assert.equal(duringDeath.summons[0].ttl, 0); assert.equal(duringDeath.summons[0].hp, 0);
  assert.equal(duringDeath.summons[0].deathTime, restored.summons[0].deathTime);
  step(restored, .75);
  assert.deepEqual(restored.summons.map(s => s.id), [second.id], "later allies expire on their own clocks");
});

test("legacy unlimited Army saves migrate to a bounded lifetime and finite saved ages stay exact", () => {
  const g = create(); g._skill();
  const saved = g.save(), ttls = [-7, 0, 4.25, 200, null, undefined, "bad", Infinity];
  saved.summons.forEach((s, index) => { s.ttl = ttls[index]; s.maxTtl = 100000; });
  const restored = C.Game.restore(saved);
  assert.ok(restored);
  assert.deepEqual(restored.summons.map(s => s.ttl), [0, 0, 4.25, 40, 40, 40, 40, 40]);
  assert.ok(restored.summons.every(s => s.maxTtl === 40 && s.persistent));
  restored.advance(1 / 60);
  assert.ok(restored.summons.slice(0, 2).every(s => s.hp === 0 && s.deathTime > 0));
  const again = C.Game.restore(restored.save());
  assert.ok(again); assert.deepEqual(again.summons.map(s => s.ttl), restored.summons.map(s => s.ttl));
});

test("Army can be renewed on its existing cooldown while older cohorts expire", () => {
  const g = create();
  assert.equal(D.weaponAbilities.skull_staff.count, 8);
  assert.equal(D.weaponAbilities.skull_staff.cooldown, 24);
  assert.match(D.weaponAbilities.skull_staff.description, /40 seconds/);
  assert.match(D.weapons.skull_staff.description, /40 seconds/);
  assert.equal(g._skill(), true); step(g, 24);
  // A single extra simulation step clears harmless floating-point cooldown residue.
  g.advance(1 / 60);
  assert.equal(g._skill(), true); assert.equal(g.summons.filter(s => s.hp > 0).length, 16);
  step(g, 16);
  assert.equal(g.summons.filter(s => s.hp > 0).length, 8);
  assert.ok(g.summons.filter(s => s.hp > 0).every(s => Math.abs(s.ttl - 24) < 1e-8));
});
