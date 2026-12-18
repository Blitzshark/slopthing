"use strict";
const test = require("node:test"), assert = require("node:assert/strict"),
  C = require("../public/dungeon-core.js"), D = require("../public/dungeon-data.js"), Hallway = require("../public/hallway.js");
const party = [{ classId: "knight", controller: "human" }, { classId: "rogue", controller: "human" }];
const create = (seed = 971, members) => new C.Game(C.profile(), "knight", seed, { mode: "hallway", party: members });
function step(g, seconds) { for (let i = 0; i < Math.round(seconds * 60); i++) g.advance(1 / 60); }
function trigger(g, batch) { Object.assign(g.p, { x: batch.x, y: batch.y + 2 }); g.advance(1 / 60); }
function kill(g) {
  for (let frame = 0; frame < 600; frame++) {
    if (!g.cinematic) for (const e of [...g.enemies]) if (e.hp > 0) g._hitEnemy(e, 1e9);
    g.advance(1 / 60);
    if (!g.cinematic && !g.enemies.some((e) => e.hp > 0)) { g.advance(1 / 60); return; }
  }
  assert.fail("hallway combat did not finish");
}
function clearDepth(g) {
  for (const batch of g.hallway.batches) if (batch.state !== "cleared") { trigger(g, batch); assert.equal(batch.state, "active"); kill(g); }
  if (g.hallway.checkpoint) { Object.assign(g.p, { x: 13.5, y: 10.5 }); g.advance(1 / 60); kill(g); }
  assert.equal(g.room.cleared, true);
}
function eventGame(kind, members) {
  for (let seed = 1; seed < 100; seed++) {
    const g = create(seed, members), event = g.hallway.events.find((e) => e.kind === kind);
    if (event) return [g, event, g.room.fixtures.find((f) => f.eventId === event.id && !Number.isInteger(f.runeIndex))];
  }
  assert.fail(`no seeded ${kind} event`);
}

function connected(plan, from, to) {
  const queue = [[Math.floor(from.x), Math.floor(from.y)]], seen = new Set();
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i], key = `${x},${y}`;
    if (seen.has(key) || plan.tiles[y]?.[x] !== 0) continue;
    seen.add(key);
    if (x === Math.floor(to.x) && y === Math.floor(to.y)) return true;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!seen.has(`${x + dx},${y + dy}`)) queue.push([x + dx, y + dy]);
  }
  return false;
}

test("Hallway seeds reproduce connected long passages with five encounters and varied side events", () => {
  const layouts = new Set(), events = new Set();
  for (let seed = 1; seed <= 36; seed++) for (const depth of [1, 4, 9]) {
    const plan = Hallway.generatePlan(seed, depth);
    assert.deepEqual(plan, Hallway.generatePlan(seed, depth)); layouts.add(JSON.stringify(plan.tiles));
    assert.ok(plan.h > plan.w * 2 && plan.start.y > plan.finish.y + 30);
    assert.equal(plan.batches.length, 5); assert.ok(plan.events.length >= 2);
    assert.equal(connected(plan, plan.start, plan.finish), true);
    for (const batch of plan.batches) {
      assert.equal(batch.state, "pending"); assert.ok(batch.kinds.length >= 3);
      assert.ok(batch.kinds.every((kind) => D.enemies[kind]));
      assert.equal(connected(plan, plan.start, batch), true);
    }
    for (const event of plan.events) {
      assert.ok(Hallway.eventTypes.includes(event.kind)); events.add(event.kind);
      assert.equal(connected(plan, plan.start, event), true, `${event.kind}, seed ${seed}`);
    }
    assert.equal(plan.checkpoint, depth % 4 === 0);
    if (plan.checkpoint) assert.ok(D.raids[plan.raidId]); else assert.equal(plan.raidId, null);
  }
  assert.ok(layouts.size > 20); assert.deepEqual([...events].sort(), [...Hallway.eventTypes].sort());
});

test("five patrol gates prevent skipping, open after combat, bank once and lead to stronger gear at greater depth", () => {
  const g = create(), firstLoot = g.makeItem("weapon", "iron_sword", "rare");
  assert.equal(g.mode, "hallway"); assert.equal(g.room.id, "hallway"); assert.equal(g.rooms.length, 1);
  assert.equal(g.nextHallway(), false); assert.equal(g.advanceFloor(), false);
  for (const batch of g.hallway.batches) {
    const gate = g.room.fixtures.find((f) => f.id === batch.id);
    assert.equal(g._wall(gate.cells[0] + .5, gate.y), true);
    trigger(g, batch); assert.equal(batch.state, "active"); assert.equal(g.nextHallway(), false);
    for (const e of g.enemies.filter((e) => e.hp > 0)) assert.equal(g._walkable(e.x, e.y, e.radius), true);
    kill(g); assert.equal(batch.state, "cleared"); assert.equal(gate.locked, false);
    assert.equal(g._wall(gate.cells[0] + .5, gate.y), false);
  }
  assert.equal(g.room.cleared, true); assert.equal(g.hallway.clearedDepths, 1);
  const paid = g.profile.embers; g._clearRoom(); g._clearHallway(); assert.equal(g.profile.embers, paid);
  assert.ok(g.hallway.bankedEmbers > 0); assert.equal(g.profile.stats.runs, 0); assert.equal(g.profile.stats.wins, 0);
  assert.equal(g.advanceFloor(), true); assert.equal(g.hallway.depth, 2);
  assert.ok(g.makeItem("weapon", "iron_sword", "rare").level > firstLoot.level);
  assert.equal(g.room.cleared, false); assert.ok(g.hallway.batches.every((b) => b.state === "pending"));
});

test("every fourth depth requires a real checkpoint raid and all six raids fit its chamber", () => {
  const raids = new Set();
  for (let seed = 1; seed <= 6; seed++) {
    const g = create(seed);
    for (let depth = 1; depth <= 4; depth++) {
      assert.equal(g.hallway.depth, depth);
      if (depth < 4) { clearDepth(g); assert.equal(g.nextHallway(), true); }
    }
    for (const batch of g.hallway.batches) { trigger(g, batch); kill(g); }
    assert.equal(g.room.cleared, false); assert.equal(g.hallway.bossStarted, false); assert.equal(g.nextHallway(), false);
    Object.assign(g.p, { x: 13.5, y: 10.5 }); g.advance(1 / 60);
    const boss = g.enemies.find((e) => e.raid); assert.ok(boss); raids.add(boss.raidId);
    assert.equal(g.cinematic.kind, "intro"); assert.equal(g._walkable(boss.x, boss.y, boss.radius), true);
    assert.ok(C.Game.restore(g.save()), "an introduced hallway raid restores");
    kill(g); assert.equal(g.room.cleared, true); assert.equal(g.hallway.clearedDepths, 4);
    assert.ok(g.room.fixtures.some((f) => f.kind === "stairs")); assert.equal(g.nextHallway(), true);
  }
  assert.deepEqual([...raids].sort(), Object.keys(D.raids).sort());
});

test("partial Hallway saves preserve combat and gates while rejecting forged geometry and progress", () => {
  const g = create(); trigger(g, g.hallway.batches[0]);
  g._hitEnemy(g.enemies[0], 5);
  const restored = C.Game.restore(g.save()); assert.ok(restored);
  assert.deepEqual(restored.hallway, g.hallway); assert.equal(restored.enemies[0].hp, g.enemies[0].hp);
  kill(restored); assert.equal(restored.hallway.batches[0].state, "cleared"); assert.equal(restored.hallway.batches[1].state, "pending");
  for (const mutate of [
    (raw) => { raw.hallway.depth = 0; }, (raw) => { raw.hallway.depth = 1000001; },
    (raw) => { raw.hallway.batches[1].state = "cleared"; }, (raw) => { raw.hallway.bankedEmbers = -1; },
    (raw) => { raw.rooms[0].tiles[1][1] = 1 - raw.rooms[0].tiles[1][1]; },
    (raw) => { raw.hallway.events[0].order.reverse(); },
  ]) { const raw = g.save(); mutate(raw); assert.equal(C.Game.restore(raw), null); }
});

test("Hallway supplies, fountains and rune caches resolve once and rune instructions open readable paper", () => {
  const [supplies, cart, fixture] = eventGame("supply_cart"); supplies.p.potions = 0;
  const coins = supplies.p.coins; assert.equal(supplies._interactHallwayEvent(fixture), true);
  assert.ok(supplies.p.coins > coins && supplies.p.potions > 0); assert.equal(cart.state, "resolved");
  const paid = supplies.p.coins; assert.equal(supplies._interactHallwayEvent(fixture), false); assert.equal(supplies.p.coins, paid);
  const [spring, fountain, basin] = eventGame("fountain", party);
  spring.players.forEach((p) => { p.hp = 10; }); spring._interactHallwayEvent(basin);
  assert.ok(spring.players.every((p) => p.hp > 10)); assert.equal(fountain.state, "resolved");
  assert.equal(spring._interactHallwayEvent(basin), false);
  const [g, rune, stone] = eventGame("rune_door");
  g._interactHallwayEvent(stone); const paper = g.events.findLast((e) => e.type === "paper");
  assert.deepEqual(paper.sequence, rune.order.map((i) => Hallway.symbols[i])); assert.equal(rune.progress, 0);
  const seal = (i) => g.room.fixtures.find((f) => f.eventId === rune.id && f.runeIndex === i);
  g._interactHallwayEvent(seal(rune.order[0])); assert.equal(rune.progress, 1);
  assert.ok(C.Game.restore(g.save()), "a partially solved rune cache restores");
  g._interactHallwayEvent(seal(rune.order[0])); assert.equal(rune.progress, 0);
  for (const i of rune.order) g._interactHallwayEvent(seal(i));
  assert.equal(rune.state, "resolved"); assert.equal(rune.progress, 3); assert.equal(g.drops.length, 1);
  assert.equal(g._interactHallwayEvent(seal(rune.order[0])), false); assert.equal(g.drops.length, 1);
});

test("Hallway QTE success, timeout and overrides apply to the event's owning party member", () => {
  const [g, ambush] = eventGame("ambush", party), [first, second] = g.players;
  Object.assign(second, { x: ambush.x, y: ambush.y }); g._tickHallway(1 / 60);
  assert.equal(g.encounter.playerIndex, 1); const coins = g.players.map((p) => p.coins);
  for (const invalid of [-1, 2, 1.5, "1"]) assert.equal(g.resolveEncounter(true, invalid), false);
  assert.equal(g.resolveEncounter(true), true); assert.equal(first.coins, coins[0]); assert.ok(second.coins > coins[1]);
  assert.equal(first.ambushBuffTime || 0, 0); assert.ok(second.ambushBuffTime > 0); assert.equal(g.resolveEncounter(true), false);
  const [bridge, crossing] = eventGame("timed_bridge", party); bridge.players.forEach((p) => { p.iframes = 0; });
  const hp = bridge.players.map((p) => p.hp); bridge._beginHallwayEncounter(crossing, 1); step(bridge, 4.1);
  assert.equal(bridge.players[0].hp, hp[0]); assert.ok(bridge.players[1].hp < hp[1]); assert.equal(crossing.state, "resolved");
  const [override, event] = eventGame("ambush", party); override._beginHallwayEncounter(event, 1);
  assert.equal(override.resolveEncounter(true, 0), true); assert.ok(override.players[0].ambushBuffTime > 0); assert.equal(override.players[1].ambushBuffTime || 0, 0);
});

test("Hallway descent waits for a three-second revive and only the final survivor's fall ends the run", () => {
  const g = create(972, party); clearDepth(g);
  g.players[1].iframes = 0; g._hurt(1e9, undefined, undefined, 1); assert.equal(g.nextHallway(), false);
  Object.assign(g.players[0], { x: g.players[1].x - .9, y: g.players[1].y });
  step(g, 2.9); assert.equal(g.players[1].hp, 0); assert.equal(g.nextHallway(), false);
  step(g, .2); assert.ok(g.players[1].hp > 0); assert.equal(g.nextHallway(), true);
  const banked = g.hallway.bankedEmbers;
  for (let i = 0; i < 2; i++) { g.players[i].iframes = 0; g._hurt(1e9, undefined, undefined, i); assert.equal(g.status, i ? "dead" : "active"); }
  assert.equal(g.hallway.bankedEmbers, banked); assert.equal(g.profile.stats.runs, 1); assert.equal(g.profile.stats.wins, 0);
  const paid = g.profile.embers; g._finish(false); assert.equal(g.profile.embers, paid); assert.ok(C.Game.restore(g.save()));
});
