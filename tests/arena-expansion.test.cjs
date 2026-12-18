"use strict";
const test = require("node:test"), assert = require("node:assert/strict"),
  C = require("../public/dungeon-core.js"), D = require("../public/dungeon-data.js");

const create = (seed = 840) => new C.Game(C.profile(), "knight", seed, { mode: "arena" });
function encounter(kind, raidId, seed = 840) {
  const g = create(seed);
  if (raidId) {
    g.arena.wave = g.arena.round = g.arena.limit;
    g.arena.clearedWaves = g.arena.rewardedWave = g.arena.wave - 1;
    g.arena.defeated = g.arena.order.slice(0, -1);
    g.arena.raidId = raidId; g.arena.order[g.arena.limit - 1] = kind;
  } else g.arena.order[0] = kind;
  g._startArenaWave();
  return g;
}
function canApproach(g, actor) {
  const queue = [[Math.floor(g.p.x), Math.floor(g.p.y)]], seen = new Set();
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i], key = `${x},${y}`;
    if (seen.has(key) || !g._walkable(x + .5, y + .5, .32)) continue;
    seen.add(key);
    if (Math.hypot(x + .5 - actor.x, y + .5 - actor.y) < actor.radius + 1.5) return true;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx > 0 && nx < g.room.w - 1 && ny > 0 && ny < g.room.h - 1 && !seen.has(`${nx},${ny}`)) queue.push([nx, ny]);
    }
  }
  return false;
}
const originalMinis = { bone_captain: ["charge", "fan", "sweep"], root_brute: ["quake", "spores", "roots"], prism_sentinel: ["prismfan", "cross", "orbits"] },
  originalBosses = { cinder_king: ["fan", "charge", "meteors", "ring"], bloom_matriarch: ["roots", "spores", "summon", "quake"], archivist: ["prismfan", "cross", "orbits", "blink"] };
function subject(kind, raidId, seed) {
  const g = encounter(raidId || D.enemies[kind].style === "miniboss" ? kind : "bone_captain", raidId, seed);
  if (!raidId && D.enemies[kind].style === "boss") {
    g.enemies = g.room.enemies = [];
    g._spawn(kind, g.room.w / 2, 8, { boss: true });
  }
  g.cinematic = null; g.arena.modifier = "relentless";
  return [g, g.enemies.find((enemy) => enemy.boss || enemy.miniboss)];
}
function choose(g, actor, kind) {
  for (let attempt = 0; attempt < 160; attempt++) {
    g.hazards = []; g.effects = []; g.projectiles = []; actor.attack = null;
    g._windup(actor);
    if (actor.attack.kind === kind) return actor.attack;
  }
  assert.fail(`${actor.kind} never selected ${kind}`);
}
function resolve(g, actor) { g._enemy(actor, actor.attack.timer + .001); }
function outside(hazard, x, y) {
  return hazard.w ? Math.abs(x - hazard.x) > hazard.w / 2 + .32 || Math.abs(y - hazard.y) > hazard.h / 2 + .32
    : Math.hypot(x - hazard.x, y - hazard.y) > hazard.radius + .32;
}

test("the duelist and Iron Leviathan have breakable guards and expose themselves after a rush", () => {
  for (const [kind, id, guard, rush] of [["ash_duelist", null, "duelist_guard", "lunge"], ["iron_leviathan", "iron_leviathan", "iron_shell", "iron_dash"]]) {
    const [g, actor] = subject(kind, id, 844); actor.phase = id ? 3 : 2; g.stats.crit = 0;
    choose(g, actor, guard); resolve(g, actor);
    assert.ok(actor.shellTime > 0);
    g._hitEnemy(actor, 20); const guarded = actor.maxHp - actor.hp;
    actor.hp = actor.maxHp;
    g._hitEnemy(actor, 20, "charge"); const broken = actor.maxHp - actor.hp;
    assert.equal(actor.shellTime, 0); assert.ok(actor.exposedTime > 0);
    assert.ok(broken > guarded * 2, "a heavy charge breaks the guard and rewards the opening");
    actor.exposedTime = 0;
    choose(g, actor, rush); const start = { x: actor.x, y: actor.y }; resolve(g, actor);
    assert.ok(Math.hypot(actor.x - start.x, actor.y - start.y) > 1);
    assert.equal(g._walkable(actor.x, actor.y, actor.radius), true);
    assert.ok(actor.exposedTime > 0); assert.equal(actor.shellTime, 0);
    if (id) {
      choose(g, actor, "crushing_cross");
      const beams = g.hazards.filter((hazard) => hazard.kind === "beam");
      assert.equal(beams.length, 2);
      assert.ok(beams.some((hazard) => hazard.w > hazard.h) && beams.some((hazard) => hazard.h > hazard.w));
      assert.ok(beams[1].time > beams[0].time, "the crossing strikes are staggered");
    }
  }
});

test("the Mire Caller warns bounded adds, while the Glass Harrier warns its teleport and arrival volley separately", () => {
  const [mire, caller] = subject("mire_caller", null, 845); caller.phase = 2;
  const brood = choose(mire, caller, "brood_call");
  assert.ok(brood.summonPositions.length >= 2);
  for (const position of brood.summonPositions) assert.ok(mire.effects.some((effect) => effect.kind === "poof" && effect.x === position.x && effect.y === position.y));
  for (let i = 0; i < 12; i++) mire._executeEnemy(caller, brood);
  const adds = mire.enemies.filter((actor) => actor.summon && actor.hp > 0);
  assert.equal(adds.length, 4);
  for (const add of adds) {
    assert.equal(add.kind, "slime"); assert.ok(add.cooldown >= 1.3);
    assert.equal(mire._walkable(add.x, add.y, add.radius), true); assert.equal(canApproach(mire, add), true);
  }
  const [glass, harrier] = subject("glass_harrier", null, 846); harrier.phase = 2;
  const blink = choose(glass, harrier, "glass_blink"), start = { x: harrier.x, y: harrier.y };
  assert.ok(glass.effects.some((effect) => effect.kind === "poof" && effect.x === blink.destX && effect.y === blink.destY));
  resolve(glass, harrier);
  assert.ok(Math.hypot(harrier.x - start.x, harrier.y - start.y) > 1);
  assert.equal(glass._walkable(harrier.x, harrier.y, harrier.radius), true);
  assert.equal(glass.projectiles.length, 0);
  assert.equal(harrier.attack.kind, "prismfan"); assert.ok(harrier.attack.timer >= .69);
  glass._enemy(harrier, .65); assert.equal(glass.projectiles.length, 0);
  glass._enemy(harrier, .06); assert.ok(glass.projectiles.length >= 5);
  assert.equal(harrier.attack, null);
});

test("the Hollow Choir staggers separated beams and releases missiles from a moving orbit", () => {
  const [g, choir] = subject("hollow_choir", "hollow_choir", 847); choir.phase = 3;
  choose(g, choir, "choir_beams");
  const beams = g.hazards.filter((hazard) => hazard.choirBeam);
  assert.equal(beams.length, 3);
  assert.ok(beams.every((hazard) => hazard.warning && hazard.time >= 1.4));
  assert.ok(beams[0].time < beams[1].time && beams[1].time < beams[2].time);
  let safe = false;
  for (let y = 2; y < g.room.h - 2; y++) for (let x = 2; x < g.room.w - 2; x++) {
    if (g._walkable(x + .5, y + .5, .32) && beams.every((hazard) => outside(hazard, x + .5, y + .5))) safe = true;
  }
  assert.equal(safe, true);
  choose(g, choir, "choir_orbit"); resolve(g, choir);
  assert.ok(g.projectiles.length >= 6 && g.projectiles.every((shot) => shot.orbitOwner === choir.id));
  const shot = g.projectiles[0], angle = shot.orbitAngle;
  g.projectiles = [shot]; g._projectiles(.1);
  assert.ok(shot.orbitAngle > angle); assert.ok(shot.orbitTime > 0);
  assert.ok(Math.abs(Math.hypot(shot.x - choir.x, shot.y - choir.y) - shot.orbitRadius) < 1e-8);
  choir.x += .5; g._projectiles(.1);
  assert.ok(Math.abs(Math.hypot(shot.x - choir.x, shot.y - choir.y) - shot.orbitRadius) < 1e-8, "the missiles follow their moving owner");
  shot.orbitTime = .05; g._projectiles(.06);
  assert.equal(shot.orbitTime, 0); assert.ok(Math.abs(Math.hypot(shot.vx, shot.vy) - 5.5) < 1e-8);
  assert.ok(shot.ttl > 0 && shot.ttl < 5.5);
});

test("the Drowned Regent leaves a reachable gap between tide rows and limits wall ricochets", () => {
  const [g, regent] = subject("drowned_regent", "drowned_regent", 848); regent.phase = 3;
  const tide = choose(g, regent, "tidal_rows"), rows = g.hazards.filter((hazard) => hazard.tide);
  assert.equal(rows.length, 6);
  const rowYs = [...new Set(rows.map((hazard) => hazard.y))]; assert.equal(rowYs.length, 3);
  for (const y of rowYs) {
    let escape;
    for (let x = Math.ceil(tide.safeGap - 2); x < tide.safeGap + 2; x++) {
      if (g._walkable(x + .5, y, .32) && rows.every((hazard) => outside(hazard, x + .5, y))) { escape = { x: x + .5, y, radius: 0 }; break; }
    }
    assert.ok(escape, `tide row ${y} has an open gap`); assert.equal(canApproach(g, escape), true);
  }
  choose(g, regent, "brine_bounce"); resolve(g, regent);
  assert.ok(g.projectiles.length >= 5 && g.projectiles.every((shot) => shot.kind === "spore" && shot.bounces === 2));
  const shot = g.projectiles[0]; g.projectiles = [shot];
  let edge;
  for (let y = 2; y < g.room.h - 2 && !edge; y++) for (let x = 2; x < g.room.w - 2; x++) {
    if (!g._wall(x + .5, y + .5) && g._wall(x - .5, y + .5)) { edge = { x: x + .1, y: y + .5 }; break; }
  }
  assert.ok(edge);
  for (let remaining = 1; remaining >= 0; remaining--) {
    Object.assign(shot, edge, { vx: -8, vy: 0 }); g._projectiles(.05);
    assert.equal(shot.bounces, remaining); assert.ok(shot.vx > 0 && shot.ttl > 0);
  }
  Object.assign(shot, edge, { vx: -8, vy: 0 }); g._projectiles(.05);
  assert.equal(g.projectiles.includes(shot), false, "a third wall impact destroys the projectile");
});

test("boss, miniboss and raid attacks are seeded, varied, phase-legal and never immediately repeated", () => {
  const entries = [
    ...Object.keys(D.enemies).filter((kind) => D.enemies[kind].style === "miniboss").map((kind) => [kind, null, D.enemies[kind].patterns || originalMinis[kind]]),
    ...Object.entries(originalBosses).map(([kind, patterns]) => [kind, null, patterns]),
    ...Object.entries(D.raids).map(([id, raid]) => [raid.kind, id, raid.patterns]),
  ], laterPhase = new Set(["ring", "blink", "orbits", "raid_fracture", "furnace_salvo", "resonance", "undertow", "bog_ring", "ember_feint", "mirror_volley"]);
  function sequence(kind, raidId, patterns, phase, seed) {
    const [g, enemy] = subject(kind, raidId, seed), seen = [];
    enemy.phase = phase;
    for (let i = 0; i < 32; i++) {
      g.hazards = []; g.effects = []; g.projectiles = []; enemy.attack = null;
      g._windup(enemy);
      const attack = enemy.attack;
      assert.ok(patterns.includes(attack.kind), `${raidId || kind}: ${attack.kind}`);
      if (phase === 1) {
        assert.equal(laterPhase.has(attack.kind), false, `${kind}: ${attack.kind} must wait for a later phase`);
        if (kind === "bone_captain") assert.notEqual(attack.kind, "sweep");
        if (kind === "root_brute") assert.notEqual(attack.kind, "roots");
      }
      assert.notEqual(attack.kind, seen.at(-1), `${kind} repeated ${attack.kind}`);
      assert.ok(attack.timer >= .7 && Number.isFinite(attack.timer));
      assert.ok(g.hazards.every((hazard) => hazard.warning && hazard.time >= .7));
      const health = g.players.map((player) => player.hp);
      g._hazards(Math.min(.3, attack.timer / 2));
      assert.deepEqual(g.players.map((player) => player.hp), health, "warning hazards cannot damage before their windup");
      seen.push(attack.kind);
    }
    return seen;
  }
  for (const [kind, id, patterns] of entries) {
    const finalPhase = D.enemies[kind].style === "miniboss" ? 2 : 3;
    for (const phase of [1, finalPhase]) {
      const a = sequence(kind, id, patterns, phase, 841), b = sequence(kind, id, patterns, phase, 841);
      assert.deepEqual(a, b, `${id || kind} phase ${phase} reproduces its seed`);
      assert.ok(new Set(a).size >= 2, `${id || kind} varies its attacks`);
      if (phase === finalPhase) assert.notDeepEqual(a, sequence(kind, id, patterns, phase, 842), `${id || kind} changes choices with the seed`);
    }
  }
});

test("add-spawning attacks are unavailable while four living encounter summons remain", () => {
  for (const [kind, id, pattern] of [["mire_caller", null, "brood_call"], ["bloom_matriarch", null, "summon"], ["bloom_matriarch", "rot_titan", "summon"], ["drowned_regent", "drowned_regent", "tidal_brood"]]) {
    const [g, enemy] = subject(kind, id, 843); enemy.phase = 3;
    for (let i = 0; i < 4; i++) g._spawn("slime", 8 + i * 2, 8, { summon: true });
    for (let i = 0; i < 32; i++) {
      enemy.attack = null; g._windup(enemy);
      assert.notEqual(enemy.attack.kind, pattern, id || kind);
      g.hazards = []; g.effects = [];
    }
    assert.equal(g.enemies.filter((actor) => actor.summon && actor.hp > 0).length, 4);
  }
});

test("the arena draws all six minibosses and six raids from reproducible varied cycles", () => {
  const minis = Object.keys(D.enemies).filter((kind) => D.enemies[kind].style === "miniboss"),
    seenMinis = new Set(), seenRaids = new Set();
  assert.equal(minis.length, 6); assert.equal(Object.keys(D.raids).length, 6);
  for (let seed = 1; seed <= 72; seed++) {
    const g = create(seed), same = create(seed);
    assert.deepEqual(g.arena, same.arena);
    seenRaids.add(g.arena.raidId);
    for (const [index, kind] of g.arena.order.slice(0, -1).entries()) {
      assert.ok(minis.includes(kind)); seenMinis.add(kind);
      if (index) assert.notEqual(kind, g.arena.order[index - 1]);
    }
  }
  assert.deepEqual([...seenMinis].sort(), minis.sort());
  assert.deepEqual([...seenRaids].sort(), Object.keys(D.raids).sort());
});

test("every miniboss and giant raid fits its chamber and has an open approach from the player spawn", () => {
  const entries = [
    ...Object.keys(D.enemies).filter((kind) => D.enemies[kind].style === "miniboss").map((kind) => [kind, null]),
    ...Object.entries(D.raids).map(([id, raid]) => [raid.kind, id]),
  ];
  for (const [kind, id] of entries) for (const seed of [18, 41, 89]) {
    const g = encounter(kind, id, seed), actor = g.enemies.find((enemy) => enemy.boss || enemy.miniboss), label = `${id || kind}, seed ${seed}`;
    assert.ok(actor && actor.kind === kind, label);
    assert.equal(g._walkable(actor.x, actor.y, actor.radius), true, label);
    assert.equal(g._walkable(g.p.x, g.p.y, .32), true, label);
    assert.equal(canApproach(g, actor), true, label);
    if (id) { assert.equal(actor.raidId, id); assert.ok(actor.scale >= 1.8 && actor.radius >= 1); }
    const restored = C.Game.restore(g.save());
    assert.ok(restored, label); assert.equal(restored.enemies[0].kind, actor.kind);
  }
});
