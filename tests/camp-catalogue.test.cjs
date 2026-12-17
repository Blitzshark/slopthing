"use strict";
const test = require("node:test"), assert = require("node:assert/strict"),
  Minigames = require("../public/minigames.js");
const catalogue = new Minigames({}).catalogue;
const families = ["survival", "collect-bank", "rune-order", "hill-hold", "beacon-trail", "conveyor-run", "pressure-tiles", "meteor-catch", "color-shelter", "coin-heist", "statue-sneak", "orb-push"];
const party = [{ classId: "knight", controller: "human" }, { classId: "rogue", controller: "human" }, { classId: "arcanist", controller: "ai" }];
function view() {
  const methods = { measureText: (value) => ({ width: String(value).length * 8 }) };
  const c = new Proxy(methods, { get(target, key) {
    if (key in target) return target[key];
    return (...args) => {
      for (const value of args) if (typeof value === "number") assert.ok(Number.isFinite(value), `${String(key)} received a nonfinite coordinate`);
      return { addColorStop() {} };
    };
  } });
  return { c, canvas: { width: 720, height: 450 }, sprite() {}, anim: (prefix) => prefix };
}
function game(family, finish) { return new Minigames(view(), finish).start(`${family}--open-court--ember-rain`, false, 721); }
function step(g, seconds, input = []) { for (let frame = 0; frame < Math.ceil(seconds * 60); frame++) g.step(1 / 60, input); }
function place(p, q) { p.x = q.x; p.y = q.y; }
function snapshot(g) {
  return JSON.stringify({ id: g.id, family: g.family, seed: g.seed, time: g.time, objective: g.objective,
    obstacles: g.arenaObstacles, zones: g.ruleZones, players: g.players, hazards: g.hazards, bolts: g.bolts,
    bats: g.bats, crystals: g.crystals, camp: g.camp, runes: g.runes, sequence: g.sequence,
    beacon: g.beacon, gate: g.gate, tiles: g.tiles, meteors: g.meteors, safe: g.safeZones, orb: g.orb, goal: g.orbGoal });
}
function finite(value, path = "game") {
  if (typeof value === "number") assert.ok(Number.isFinite(value), `${path} is finite`);
  else if (Array.isArray(value)) value.forEach((v, index) => finite(v, `${path}[${index}]`));
  else if (value && typeof value === "object") for (const [key, entry] of Object.entries(value)) finite(entry, `${path}.${key}`);
}

test("the camp lists 1080 unique playable objective, collision arena and rule combinations", () => {
  assert.equal(catalogue.length, 1080);
  assert.equal(new Set(catalogue.map((entry) => entry.id)).size, 1080);
  assert.deepEqual([...new Set(catalogue.map((entry) => entry.family))].sort(), [...families].sort());
  assert.equal(new Set(catalogue.map((entry) => entry.arena)).size, 10);
  assert.equal(new Set(catalogue.map((entry) => entry.rule)).size, 9);
  const combinations = new Set(), arenaGeometry = new Map();
  for (const entry of catalogue) {
    assert.ok(entry.name && entry.goal && entry.controls && entry.instructions.length >= 3);
    const g = new Minigames(view()).start(entry.id, party, 721);
    assert.equal(g.id, entry.id);
    assert.equal(g.family, entry.family);
    assert.ok(g.objective.target > 0);
    const geometry = JSON.stringify(g.arenaObstacles);
    if (arenaGeometry.has(entry.arena)) assert.equal(geometry, arenaGeometry.get(entry.arena));
    else arenaGeometry.set(entry.arena, geometry);
    combinations.add(JSON.stringify([g.family, geometry, g.challenge.rule]));
    for (const p of g.players) assert.equal(g.walkable(p), true, entry.id);
    g.step(.25, [{ x: 1 }, { y: -1 }, { x: -1 }]);
    finite({ players: g.players, hazards: g.hazards, bolts: g.bolts, bats: g.bats, obstacles: g.arenaObstacles, objective: g.objective });
    assert.doesNotThrow(() => g.draw(1 / 60), entry.id);
  }
  assert.equal(new Set(arenaGeometry.values()).size, 10, "arenas change actual collision geometry");
  assert.equal(combinations.size, 1080);
});

test("every catalogue challenge and random selection reproduces its seed, including simulation", () => {
  for (const entry of catalogue) {
    const a = new Minigames({}).start(entry.id, { party, seed: 918 }), b = new Minigames({}).start(entry.id, party, 918);
    assert.equal(snapshot(a), snapshot(b), entry.id);
    for (let i = 0; i < 12; i++) { a.step(.25, []); b.step(.25, []); }
    assert.equal(snapshot(a), snapshot(b), entry.id);
  }
  const selected = new Set();
  for (let seed = 1; seed <= 20; seed++) {
    const a = new Minigames({}).start("random", false, seed), b = new Minigames({}).start("random", false, seed);
    assert.equal(snapshot(a), snapshot(b)); selected.add(a.id);
  }
  assert.ok(selected.size > 1);
});

test("the nine environmental rules create distinct hazards, movement forces and timing", () => {
  const make = (rule) => new Minigames({}).start(`survival--open-court--${rule}`, false, 721);
  const rain = make("ember-rain"); rain.time = 2; rain.step(1 / 60);
  assert.ok(rain.hazards.some((h) => h.delay >= 1 && h.radius === 26));
  const crossfire = make("crossfire"); crossfire.time = 2.5; crossfire.step(1 / 60);
  assert.equal(crossfire.bolts.length, 1); assert.ok(crossfire.bolts[0].delay >= .8);
  assert.ok(crossfire.nextHazard - crossfire.time > 3);
  assert.ok(rain.nextHazard - rain.time > 0 && rain.nextHazard - rain.time < crossfire.nextHazard - crossfire.time, "ember rain warns more frequently");
  const bats = make("bat-patrol"), batStart = JSON.stringify(bats.bats);
  assert.equal(bats.bats.length, 3); bats.step(.1); assert.notEqual(JSON.stringify(bats.bats), batStart);
  const ice = make("frozen-ground"), plain = make("ember-rain");
  place(ice.players[0], ice.ruleZones[0]); place(plain.players[0], ice.ruleZones[0]);
  const iceX = ice.players[0].x, plainX = plain.players[0].x;
  ice.step(.1, [{ x: 1 }]); plain.step(.1, [{ x: 1 }]);
  assert.ok(ice.players[0].x - iceX < (plain.players[0].x - plainX) * .6);
  const wind = make("turning-wind");
  assert.ok(wind.environmentForce(wind.players[0]).x > 40); wind.time = 8;
  assert.ok(wind.environmentForce(wind.players[0]).y > 40);
  const mines = make("pulse-mines"); mines.time = 2; mines.step(1 / 60);
  assert.equal(mines.hazards.filter((h) => h.radius === 37 && h.delay >= 1.2).length, 2);
  const laser = make("laser-sweep"); laser.time = 2; laser.step(1 / 60);
  assert.ok(laser.laser && laser.laser.delay >= 1 && laser.laser.duration > 0);
  const gravity = make("gravity-wells");
  place(gravity.players[0], { x: gravity.ruleZones[0].x + 80, y: gravity.ruleZones[0].y });
  assert.ok(gravity.environmentForce(gravity.players[0]).x < -40);
  const tide = make("rising-tide"); tide.time = 6;
  Object.assign(tide.players[0], { y: tide.bounds.bottom, invulnerable: 0 }); tide.step(1 / 60);
  assert.ok(tide.tideY < 300); assert.equal(tide.players[0].hp, 2);
});

test("each camp objective family completes through its own player actions and pays only once", () => {
  for (const family of families) {
    let finishes = 0;
    const g = game(family, () => finishes++), p = g.players[0];
    p.invulnerable = 100;
    if (family === "survival") step(g, g.duration);
    if (family === "collect-bank") for (let n = 0; n < g.goal / 3; n++) {
      g.crystals = Array.from({ length: 3 }, () => ({ x: 100, y: 150, readyAt: 0, phase: 0 }));
      place(p, { x: 100, y: 150 }); g.step(1 / 60);
      assert.equal(p.carry, 3); place(p, g.camp); g.step(1 / 60);
    }
    if (family === "rune-order") for (let round = 0; round < 3; round++) {
      for (let frame = 0; frame < 600 && g.phase !== "input"; frame++) g.step(1 / 60, []);
      assert.equal(g.phase, "input");
      for (const symbol of [...g.sequence]) {
        place(p, g.runes[symbol]); g.step(1 / 60, []); g.step(1 / 60, [{ attack: true }]);
      }
    }
    if (family === "hill-hold") { place(p, g.beacon); step(g, 20.1); }
    if (family === "beacon-trail") for (let frame = 0; frame < 1200 && g.status === "active"; frame++) { place(p, g.beacon); g.step(1 / 60); }
    if (family === "conveyor-run" || family === "statue-sneak") for (let n = 0; n < g.objective.target; n++) { place(p, g.gate); g.step(1 / 60); }
    if (family === "pressure-tiles") for (const tile of g.tiles) { place(p, tile); step(g, 2.1); assert.equal(tile.lit, true); }
    if (family === "meteor-catch") for (let n = 0; n < g.objective.target; n++) {
      place(p, { x: 200, y: 200 }); g.meteors = [{ x: p.x, y: p.y, age: 1.79, delay: 1.8, radius: 28, resolved: false }]; g.step(1 / 60);
    }
    if (family === "color-shelter") for (let frame = 0; frame < g.duration * 60 && g.status === "active"; frame++) { place(p, g.safeZones[g.safeIndex]); g.step(1 / 60); }
    if (family === "coin-heist") for (let n = 0; n < g.objective.target; n++) {
      place(p, g.vault); step(g, 2.1, [{ attack: true }]); assert.equal(p.carry, 1);
      place(p, g.camp); g.step(1 / 60, []);
    }
    if (family === "orb-push") {
      const start = g.orb.x; place(p, { x: start - 24, y: g.orb.y }); step(g, .2, [{ x: 1 }]);
      assert.ok(g.orb.x > start, "walking into the moonstone pushes it");
      for (let n = 0; n < g.objective.target; n++) { place(g.orb, g.orbGoal); g.step(1 / 60, []); }
    }
    assert.equal(g.status, "won", family);
    assert.ok(g.objective.progress >= g.objective.target, family);
    assert.equal(finishes, 1, family);
    const result = JSON.stringify(g.result);
    g.step(.25, []); g.finish(true, "duplicate", "");
    assert.equal(finishes, 1, family); assert.equal(JSON.stringify(g.result), result, family);
  }
});

test("objective rounds time out without their required actions and every family loses when the entire party falls", () => {
  for (const family of families) {
    const idle = game(family);
    idle.players[0].invulnerable = 100;
    step(idle, idle.duration);
    assert.equal(idle.status, family === "survival" ? "won" : "lost", family);
    const fallen = new Minigames({}).start(`${family}--open-court--ember-rain`, party, 721);
    fallen.players.forEach((p) => { p.hp = 0; p.downed = true; });
    fallen.step(1 / 60);
    assert.equal(fallen.status, "lost", family);
  }
});

test("classic and catalogue camp games require three continuous seconds beside a fallen ally and charge no health", () => {
  for (const id of ["ember-dodge", "crystal-relay", "rune-echo", ...families.map((family) => `${family}--open-court--ember-rain`)]) {
    const g = new Minigames(view()).start(id, party, 721), [helper, fallen, other] = g.players;
    g.players.forEach((p) => { p.invulnerable = 100; });
    Object.assign(fallen, { x: 300, y: 330, hp: 0, downed: true });
    Object.assign(helper, { x: 350, y: 330, hp: 1 });
    Object.assign(other, { x: 600, y: 330 });
    step(g, 3.1); assert.equal(fallen.hp, 0, id);
    helper.x = 330; step(g, 1.5);
    assert.ok(fallen.reviveProgress > 1.4 && fallen.reviveProgress < 1.6, id);
    helper.x = 350; step(g, .1); assert.equal(fallen.reviveProgress, 0, id);
    helper.x = 330; step(g, 2.9); assert.equal(fallen.hp, 0, id);
    step(g, .2); assert.ok(fallen.hp > 0, id);
    assert.equal(helper.hp, 1, id); assert.equal(other.hp, 3, id);
    assert.equal(g.status, "active", id);
    assert.doesNotThrow(() => g.draw(1 / 60), id);
  }
});
