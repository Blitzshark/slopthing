"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), C = require("../public/dungeon-core.js"), D = require("../public/dungeon-data.js"), legacySave = require("./legacy-arena.cjs"), Campaigns = require("../public/campaigns.js");
function step(g, seconds) { for (let i = 0; i < Math.ceil(seconds * 60); i++) g.advance(1 / 60); }
function clearStage(g) {
  for (let frame = 0; frame < 1800 && g.status === "active"; frame++) {
    if (!g.cinematic) for (const e of [...g.enemies]) if (e.hp > 0) g._hitEnemy(e, 100000);
    g.advance(1 / 60);
    if (g.arena?.waiting || g.room.cleared) return;
  }
}
function raid(id) {
  const g = new C.Game(C.profile(), "knight", 8, { mode: "arena" });
  g.arena.wave = g.arena.round = g.arena.limit;
  g.arena.clearedWaves = g.arena.rewardedWave = g.arena.wave - 1;
  g.arena.defeated = g.arena.order.slice(0, -1);
  g.arena.raidId = id; g.arena.order[g.arena.limit - 1] = D.raids[id].kind; g._startArenaWave(); return g;
}

test("new endless arenas contain three to five seeded miniboss rounds followed by one giant raid per cycle", () => {
  const counts = new Set(), orders = new Set();
  for (let seed = 1; seed <= 12; seed++) {
    const g = new C.Game(C.profile(), "knight", seed, { mode: "arena" }), same = new C.Game(C.profile(), "knight", seed, { mode: "arena" });
    assert.equal(g.arena.version, 3); assert.equal(g.arena.cycle, 1); assert.equal(g.arena.round, 1); assert.ok(g.arena.limit >= 4 && g.arena.limit <= 6); counts.add(g.arena.limit);
    assert.deepEqual(g.arena, same.arena); assert.equal(g.arena.order.length, g.arena.limit);
    assert.ok(g.arena.order.slice(0, -1).every((kind) => D.enemies[kind].style === "miniboss"));
    assert.equal(g.arena.order.at(-1), D.raids[g.arena.raidId].kind);
    assert.equal(g.arena.stage, "miniboss"); assert.ok(g.enemies.some((e) => e.miniboss && !e.raid));
    assert.equal(g.nextArenaBoss(), false); orders.add(JSON.stringify(g.arena.order));
  }
  assert.ok(counts.size > 1 && orders.size > 1);
  const layouts = new Set();
  for (const id of Object.keys(D.raids)) {
    const g = raid(id), boss = g.enemies.find((e) => e.raid);
    assert.ok(boss && boss.raidId === id && boss.scale >= 1.8 && boss.radius >= 1);
    assert.equal(g._walkable(boss.x, boss.y, boss.radius), true);
    layouts.add(JSON.stringify(g.room.tiles));
    const restored = C.Game.restore(g.save()); assert.ok(restored); assert.equal(restored.arena.stage, "raid"); assert.equal(restored.arena.raidId, id);
  }
  assert.equal(layouts.size, Object.keys(D.raids).length);
});

test("a real pre-v2 three-guardian save keeps its original finite sequence and pays once", () => {
  const raw = legacySave(), g = C.Game.restore(raw);
  assert.ok(g); assert.equal(g.arena.limit, 3); assert.notEqual(g.arena.version, 2); assert.deepEqual(g.arena.order, raw.arena.order);
  for (let wave = 0; wave < 3; wave++) {
    assert.equal(g.arena.wave, wave + 1); assert.equal(g.enemies.find((e) => e.boss).kind, raw.arena.order[wave]);
    assert.equal(g.nextArenaBoss(), false); clearStage(g);
    if (wave < 2) { assert.equal(g.status, "active"); assert.equal(g.arena.waiting, true); assert.equal(g.nextArenaBoss(), true); }
  }
  assert.equal(g.status, "won"); assert.equal(g.profile.stats.runs, 1); const paid = g.profile.embers;
  g._finish(true); assert.equal(g.profile.embers, paid); assert.ok(C.Game.restore(g.save()));
});

test("staged arrivals keep combat doors locked, survive saves and reward only a fully cleared room", () => {
  const g = new C.Game(C.profile(), "knight", 41); g._enter("hall");
  if (g.encounter) assert.equal(g.resolveEncounter(true), true);
  while (g.cinematic) g.advance(1 / 60);
  const room = g.room; assert.equal(g.enemies.filter((e) => e.hp > 0).length, 3); assert.ok(room.pendingSpawns.length >= 2);
  for (const e of [...g.enemies]) g._hitEnemy(e, 100000);
  g.advance(1 / 60); assert.equal(room.cleared, false); assert.ok(room.exits.every((exit) => exit.combatLocked));
  step(g, 3.1); assert.ok(g.enemies.some((e) => e.hp > 0)); assert.equal(room.cleared, false);
  for (const e of g.enemies) if (e.hp > 0) assert.equal(g._walkable(e.x, e.y, e.radius), true);
  const restored = C.Game.restore(g.save()); assert.ok(restored); assert.deepEqual(restored.room.pendingSpawns, room.pendingSpawns);
  clearStage(g); assert.equal(room.pendingSpawns.length, 0); assert.equal(room.cleared, true); assert.ok(room.exits.every((exit) => !exit.combatLocked));
  assert.equal(g.events.filter((event) => event.type === "clear" && event.room === room.id).length, 1);
});

test("raid introductions and phase transitions freeze attacks, and lane attacks leave a reachable escape", () => {
  for (const id of Object.keys(D.raids)) {
    const g = raid(id), boss = g.enemies.find((e) => e.raid), start = [g.p.x, g.p.y, g.p.hp];
    boss.cooldown = boss.stun = 1000;
    assert.equal(g.cinematic.kind, "intro");
    g.advance(.15, { x: 1, attack: true, skill: true, race: true });
    assert.deepEqual([g.p.x, g.p.y, g.p.hp], start); assert.equal(g.p.skillCooldown, 0); assert.equal(g.p.raceCooldown, 0);
    step(g, 2.3); assert.equal(g.cinematic, null);
    boss.hp = boss.maxHp * .55; g._enemy(boss, 1 / 60);
    assert.equal(boss.phase, 2); assert.equal(g.cinematic.kind, "phase"); assert.ok(g.hazards.every((hazard) => hazard.warning && hazard.time >= .8));
    const hp = g.p.hp; step(g, .5); assert.equal(g.p.hp, hp);
    g.hazards = []; g._raidLanes(boss);
    const lanes = g.hazards.filter((hazard) => hazard.raidLane), event = g.events.findLast((event) => event.type === "raidpattern" && event.pattern === "lanes");
    assert.equal(lanes.length, 4); assert.ok(lanes.every((hazard) => hazard.warning && hazard.time >= .8)); assert.ok(event.safeLane >= 0 && event.safeLane < 5);
    const horizontal = lanes[0].w > lanes[0].h, span = (horizontal ? g.room.h - 4 : g.room.w - 4) / 5;
    let escape = false;
    for (let y = 2; y < g.room.h - 2; y++) for (let x = 2; x < g.room.w - 2; x++) {
      const p = { x: x + .5, y: y + .5 }, coordinate = horizontal ? p.y : p.x;
      if (coordinate < 2 + event.safeLane * span || coordinate >= 2 + (event.safeLane + 1) * span || !g._walkable(p.x, p.y, .32)) continue;
      if (lanes.every((hazard) => !(Math.abs(p.x - hazard.x) < hazard.w / 2 + .32 && Math.abs(p.y - hazard.y) < hazard.h / 2 + .32))) escape = true;
    }
    assert.equal(escape, true, id);
  }
});

test("raid death effects expire and the death cinematic delays room completion without duplicating rewards", () => {
  const g = new C.Game(C.profile(), "knight", 41); g._enter("boss"); g.enemies = g.room.enemies = [];
  const id = "ember_colossus", boss = g._spawn(D.raids[id].kind, 20, 8, { boss: true, raid: true, raidId: id });
  g._hitEnemy(boss, 100000); const kills = g.kills;
  assert.equal(g.cinematic.kind, "death"); assert.ok(g.deaths.some((death) => death.raid && death.ttl >= 3.9));
  g.advance(.1); assert.equal(g.room.cleared, false); assert.equal(g.advanceFloor(), false);
  step(g, 2.5); assert.equal(g.cinematic, null); assert.equal(g.room.cleared, true);
  step(g, 2); assert.equal(g.deaths.length, 0); g._hitEnemy(boss, 100000); assert.equal(g.kills, kills);
});

test("harder campaigns expand routes and ambush decisions resolve once with distinct consequences", () => {
  let profile = Campaigns.complete(C.profile(), "heartfire"); profile = Campaigns.complete(profile, "mirebound");
  const counts = [];
  for (const campaign of Campaigns.list()) {
    const g = new C.Game(profile, "knight", 41, { campaignId: campaign.id }); counts.push(g.rooms.length);
    assert.ok(g.rooms.length >= 11); assert.ok(g.rooms.filter((room) => room.type === "combat").length >= 5);
    const restored = C.Game.restore(g.save()); assert.ok(restored); assert.equal(restored.campaignId, campaign.id);
  }
  assert.ok(counts.at(-1) > counts[0]);
  let ambush;
  for (let seed = 1; seed <= 30 && !ambush; seed++) { const g = new C.Game(profile, "knight", seed); g._enter("hall"); if (g.encounter) ambush = g; }
  assert.ok(ambush); const raw = ambush.save(); const pending = ambush.room.pendingSpawns.length;
  assert.equal(ambush.resolveEncounter(true), true); assert.equal(ambush.resolveEncounter(false), false); assert.ok(ambush.p.ambushBuffTime > 0); assert.equal(ambush.room.pendingSpawns.length, pending);
  const failed = C.Game.restore(raw); assert.ok(failed); failed.encounter = { kind: "ambush", ttl: 3, playerIndex: 0 };
  const before = failed.room.pendingSpawns.length; assert.equal(failed.resolveEncounter(false), true); assert.equal(failed.room.pendingSpawns.length, before + 1);
});
