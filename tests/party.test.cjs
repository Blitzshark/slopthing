"use strict";
const test = require("node:test"), assert = require("node:assert/strict"),
  C = require("../public/dungeon-core.js"), D = require("../public/dungeon-data.js"),
  Companion = require("../public/companion.js"), Minigames = require("../public/minigames.js");
const three = [
  { classId: "knight", controller: "human" },
  { classId: "arcanist", controller: "human" },
  { classId: "rogue", controller: "ai" },
];
function create(party = three) { return new C.Game(C.profile(), "knight", 41, { party }); }
function clear(g) {
  Object.assign(g.room, { type: "test", cleared: true, exits: [], fixtures: [], terrain: [] });
  g.room.tiles = Array.from({ length: g.room.h }, (_, y) => Array.from({ length: g.room.w }, (_, x) => x === 0 || y === 0 || x === g.room.w - 1 || y === g.room.h - 1 ? 1 : 0));
  g.enemies = g.room.enemies = []; g.drops = g.room.drops = []; g.projectiles = []; g.hazards = [];
  g.players.forEach((p, i) => Object.assign(p, { x: 10 + i * 7, y: 15, iframes: 0 }));
  return g;
}
function defeat(g) {
  for (let frame = 0; frame < 1800 && g.status === "active"; frame++) {
    for (const e of [...g.enemies]) if (e.hp > 0) g._hitEnemy(e, 100000);
    g.advance(1 / 60);
    if (g.room.cleared || g.arena?.waiting) return;
  }
}

test("party setup caps the group at three, requires a human leader and allows at most two humans", () => {
  const g = create([...three.map((p) => ({ ...p, controller: "human" })), { classId: "knight", controller: "ai" }]);
  assert.equal(g.players.length, 3); assert.equal(g.humanCount, 2);
  assert.deepEqual(g.players.map((p) => p.controller), ["human", "human", "ai"]);
  assert.deepEqual(g.party, g.players.map((p) => ({ classId: p.classId, controller: p.controller, raceId: p.raceId, powerId: p.powerId })));
  assert.ok(g.party.every((member) => member.raceId === "human" && member.powerId === "none"));
  const bots = create(three.map((p) => ({ ...p, controller: "ai" })));
  assert.equal(bots.players[0].controller, "human"); assert.equal(bots.humanCount, 1);
  assert.equal(create([]).players.length, 1);
  assert.equal(create([three[0]]).coop, false);
  for (let count = 1; count <= 3; count++) {
    const group = clear(create(three.slice(0, count))), enemy = group._spawn("skeleton", 24, 9);
    assert.equal(enemy.maxHp, Math.round(D.enemies.skeleton.hp * [1, 1.55, 2][count - 1]));
  }
});

test("three members move, attack, heal and equip independently through indexed inputs and actions", () => {
  const g = clear(create()), [a, b, c] = g.players;
  assert.deepEqual(g.players.map((p) => p.maxHp), three.map((p) => D.classes[p.classId].hp));
  assert.equal(new Set(g.players.map((p) => p.inventory[0].id)).size, 3);
  g.advance(1 / 60, { players: [
    { x: 1, attack: true, aimX: 30, aimY: 15 },
    { y: -1, attack: true, aimX: 17, aimY: 1 },
    { x: -1, y: 1, attack: true, aimX: 1, aimY: 22 },
  ] });
  assert.ok(a.x > 10 && b.y < 15 && c.x < 24 && c.y > 15);
  assert.ok(g.players.every((p) => p.attackCooldown > 0));
  assert.ok(g.projectiles.some((p) => p.owner === "player" && p.playerIndex === 1));
  a.hp -= 20; b.hp -= 20; c.hp -= 40;
  const health = [a.hp, b.hp];
  assert.equal(g.usePotion(2), true);
  assert.deepEqual([a.hp, b.hp], health);
  assert.deepEqual(g.players.map((p) => p.potions), [3, 3, 2]);
  const armor = g.makeItem("armor", "dusk_plate", "rare", 1); c.inventory.push(armor);
  assert.equal(g.equip(armor.id, 2), true);
  assert.equal(c.equipped.armor, armor.id); assert.equal(a.equipped.armor, null); assert.equal(b.equipped.armor, null);
  assert.ok(c.maxHp > D.classes.rogue.hp);
  assert.equal(g.p, a); assert.equal(g.stats, a.stats);
});

test("human aim stays continuous with AI allies or a second human", () => {
  for (const humans of [1, 2]) {
    const g = clear(create(three.map((p, i) => ({ ...p, controller: i < humans ? "human" : "ai" }))));
    const inputs = g.players.map((p) => ({ aimX: p.x + Math.cos(.23) * 6, aimY: p.y + Math.sin(.23) * 6 }));
    g.advance(1 / 60, { players: inputs });
    assert.equal(g.humanCount, humans);
    assert.ok(Math.abs(g.players[0].facing - .23) < .001);
    if (humans === 2) assert.ok(Math.abs(g.players[1].facing - .23) < .001);
  }
  const g = clear(create()), human = g.players[0], enemy = g._spawn("guardian", 12, 15);
  enemy.cooldown = enemy.stun = 1000;
  g.advance(1 / 60, { players: [{ aimX: enemy.x, aimY: enemy.y }, {}, {}] });
  assert.equal(enemy.hp, enemy.maxHp, "aim assistance must not fire without an attack input");
  g.advance(1 / 60, { players: [{ aimX: enemy.x, aimY: enemy.y, attack: true }, {}, {}] });
  assert.ok(enemy.hp < enemy.maxHp);
});

test("three-member saves retain controllers, classes, separate gear and downed state, while legacy saves still load", () => {
  const g = create(), third = g.players[2], armor = g.makeItem("armor", "chainmail", "rare", 1);
  third.inventory.push(armor); g.equip(armor.id, 2); third.coins = 91; third.potions = 1; third.iframes = 0;
  g._hurt(100000, undefined, undefined, 2);
  const restored = C.Game.restore(JSON.stringify(g.save()));
  assert.ok(restored); assert.equal(restored.players.length, 3); assert.equal(restored.humanCount, 2);
  assert.deepEqual(restored.party, g.party);
  assert.deepEqual(restored.players[2].inventory, third.inventory);
  assert.deepEqual(restored.players[2].equipped, third.equipped);
  assert.equal(restored.players[2].coins, 91); assert.equal(restored.players[2].potions, 1);
  assert.equal(restored.players[2].hp, 0); assert.equal(restored.players[2].downed, true);
  assert.equal(restored.p, restored.players[0]);
  const legacy = new C.Game(C.profile(), "knight", 41, { coop: true, class2: "arcanist", partnerMode: "ai" }).save();
  delete legacy.party;
  for (const p of legacy.players) delete p.controller;
  const old = C.Game.restore(legacy);
  assert.ok(old); assert.equal(old.players.length, 2); assert.equal(old.humanCount, 1);
  assert.deepEqual(old.players.map((p) => p.controller), ["human", "ai"]);
});

test("a third survivor can revive either ally and defeat settles only when the whole party falls", () => {
  const g = clear(create()), [a, b, c] = g.players;
  Object.assign(a, { x: 10, y: 15 }); Object.assign(b, { x: 15, y: 15 }); Object.assign(c, { x: 16, y: 15 });
  g._hurt(100000, undefined, undefined, 0); g._hurt(100000, undefined, undefined, 1);
  assert.equal(g.status, "active");
  const hp = c.hp;
  for (let frame = 0; frame < 185; frame++) g.advance(1 / 60, {}, {}, {});
  assert.equal(a.hp, 0); assert.equal(b.downed, false); assert.equal(b.hp, Math.round(b.maxHp * .35));
  assert.equal(c.hp, hp);
  c.iframes = 0; g._hurt(100000, undefined, undefined, 2);
  assert.equal(g.status, "active");
  b.iframes = 0; g._hurt(100000, undefined, undefined, 1);
  assert.equal(g.status, "dead"); assert.equal(g.profile.stats.runs, 1);
  const embers = g.profile.embers; g._finish(false); assert.equal(g.profile.embers, embers);
});

test("room locks and floor stairs move the whole three-member party onto valid separated ground", () => {
  const g = create(); g._enter("hall");
  assert.ok(g.room.exits.every((exit) => exit.combatLocked));
  defeat(g);
  const gateRoom = g.rooms.find((room) => room.exits.some((exit) => exit.to === "boss"));
  g._enter(gateRoom.id); defeat(g);
  const gate = g.room.exits.find((exit) => exit.to === "boss");
  assert.ok(gate && gate.locked);
  g.seals = { puzzle: true, miniboss: true }; g._updateDoors(); g._transitionCooldown = 0;
  Object.assign(g.players[2], { x: gate.x, y: gate.y });
  assert.equal(g.interact(2), true); assert.equal(g.room.type, "boss");
  const valid = () => {
    for (const p of g.players) assert.equal(g._walkable(p.x, p.y, .32), true);
    for (let i = 0; i < g.players.length; i++) for (let j = i + 1; j < g.players.length; j++)
      assert.ok(Math.hypot(g.players[i].x - g.players[j].x, g.players[i].y - g.players[j].y) > .64);
  };
  valid(); defeat(g);
  const stairs = g.room.fixtures.find((fixture) => fixture.kind === "stairs");
  Object.assign(g.players[2], { x: stairs.x, y: stairs.y });
  assert.equal(g.interact(2), true); assert.equal(g.floorIndex, 1); assert.equal(g.players.length, 3); valid();
});

test("a third-slot AI companion can revive another ally while the human leader remains alive", () => {
  const g = clear(create(three.map((p, i) => ({ ...p, controller: i === 0 ? "human" : "ai" })))), [leader, fallen, rescuer] = g.players;
  Object.assign(leader, { x: 10, y: 15 }); Object.assign(fallen, { hp: 0, downed: true, x: 17, y: 15 }); Object.assign(rescuer, { x: 18, y: 15, potions: 0 });
  const hp = rescuer.hp, ai = new Companion(g, 2);
  for (let frame = 0; frame < 240 && fallen.downed; frame++) g.advance(1 / 60, {}, {}, ai.step(1 / 60));
  ai.step(1 / 60);
  assert.equal(leader.hp, leader.maxHp);
  assert.equal(fallen.downed, false); assert.equal(fallen.hp, Math.round(fallen.maxHp * .35));
  assert.equal(rescuer.hp, hp); assert.equal(ai.rescues, 1);
});

test("three-member camp games normalize controllers and accept independent movement for the third actor", () => {
  const party = three.map((p, i) => ({ ...p, controller: i === 0 ? "human" : "ai" }));
  const mini = new Minigames({}).start("crystal-relay", party);
  assert.equal(mini.players.length, 3); assert.equal(mini.humanCount, 1); assert.equal(mini.goal, 38);
  assert.deepEqual(mini.players.map((p) => p.controller), ["human", "ai", "ai"]);
  assert.equal(new Set(mini.players.map((p) => p.id)).size, 3);
  const x = mini.players.map((p) => p.x), y = mini.players[2].y;
  mini.step(1 / 60, [{ x: 1 }, { x: -1 }, { y: -1 }]);
  assert.ok(mini.players[0].x > x[0] && mini.players[1].x < x[1] && mini.players[2].y < y);
  const capped = new Minigames({}).start("rune-echo", [...three, three[0]].map((p) => ({ ...p, controller: "human" })));
  assert.equal(capped.players.length, 3); assert.equal(capped.humanCount, 2);
});

test("the third camp-game actor can be the only survivor or deliver the complete three-member relay quota", () => {
  const survival = new Minigames({}).start("ember-dodge", three);
  survival.nextHazard = survival.nextBolt = Infinity;
  survival.players[0].hp = survival.players[1].hp = 0;
  survival.players[2].invulnerable = 100;
  for (let i = 0; i < 180; i++) survival.step(.25, []);
  assert.equal(survival.status, "won"); assert.equal(survival.players[2].hp, 3);
  const relay = new Minigames({}).start("crystal-relay", three), runner = relay.players[2];
  runner.invulnerable = 100;
  for (let i = 0; i < 13; i++) {
    relay.crystals = Array.from({ length: 3 }, () => ({ x: 100, y: 150, readyAt: 0, phase: 0 }));
    Object.assign(runner, { x: 100, y: 150 }); relay.step(1 / 60, []);
    Object.assign(runner, { x: relay.camp.x, y: relay.camp.y }); relay.step(1 / 60, []);
  }
  assert.equal(relay.status, "won"); assert.ok(relay.banked >= 38);
});

test("the third AI minigame participant confirms a rune it actually observed", () => {
  const mini = new Minigames({}).start("rune-echo", three), symbol = mini.sequence[0], rune = mini.runes[symbol];
  mini.phaseTime = .1; mini.time = .1;
  Companion.minigameInput(mini, 2);
  Object.assign(mini.players[2], { x: rune.x, y: rune.y });
  mini.phase = "input"; mini.time = 4; Companion.minigameInput(mini, 2);
  mini.time = 4.5;
  const input = Companion.minigameInput(mini, 2);
  assert.equal(input.attack, true);
  mini.step(1 / 60, [{}, {}, input]);
  assert.equal(mini.sequenceIndex, 1);
});

test("regular enemies cycle through distinct melee, ranged and dash attack patterns", () => {
  const expected = { melee: ["strike", "lunge", "sweep"], ranged: ["shot", "spreadshot", "markedshot"], dash: ["dash", "pounce"] };
  for (const [kind, definition] of Object.entries(D.enemies)) {
    if (!expected[definition.style]) continue;
    const g = clear(create([three[0]])), enemy = g._spawn(kind, 18, 10), patterns = [];
    for (let i = 0; i < expected[definition.style].length * 2; i++) {
      enemy.attack = null; g._windup(enemy); patterns.push(enemy.attack.kind);
      assert.ok(enemy.attack.timer >= .5);
    }
    assert.deepEqual(patterns, [...expected[definition.style], ...expected[definition.style]], kind);
  }
});

test("regular attack variants produce real spread bolts, delayed ground marks, directional sweeps and landing bursts", () => {
  const ranged = clear(create([three[0]])), imp = ranged._spawn("imp", 18, 10);
  imp.facing = 0; imp.cycle = 1; ranged._windup(imp);
  assert.equal(imp.attack.kind, "spreadshot");
  ranged._executeEnemy(imp, imp.attack);
  assert.equal(ranged.projectiles.length, 3);
  assert.equal(new Set(ranged.projectiles.map((p) => p.angle)).size, 3);
  assert.ok(ranged.projectiles.every((p) => p.damage < D.enemies.imp.damage));
  imp.attack = null; ranged._windup(imp);
  assert.equal(imp.attack.kind, "markedshot");
  const mark = ranged.hazards.find((h) => h.kind === "markedshot");
  assert.ok(mark && mark.warning);
  const hp = ranged.p.hp;
  ranged._hazards(.99); assert.equal(ranged.p.hp, hp);
  ranged._hazards(.02); assert.ok(ranged.p.hp < hp);
  const sweep = clear(create()), sentry = sweep._spawn("skeleton", 18, 15);
  Object.assign(sweep.players[0], { x: 20, y: 15 }); Object.assign(sweep.players[1], { x: 16, y: 15 });
  sentry.facing = 0; sentry.cycle = 2; sweep._windup(sentry);
  const health = sweep.players.map((p) => p.hp);
  sweep._hazards(.83);
  assert.ok(sweep.players[0].hp < health[0]); assert.equal(sweep.players[1].hp, health[1]);
  const blocked = clear(create([three[0]]));
  for (let y = 2; y < blocked.room.h - 2; y++) blocked.room.tiles[y][20] = 1;
  Object.assign(blocked.p, { x: 22, y: 15 });
  const charger = blocked._spawn("skeleton", 18, 15);
  blocked._executeEnemy(charger, { kind: "lunge", angle: 0 });
  assert.ok(charger.x < 19.7); assert.equal(blocked.p.hp, blocked.p.maxHp);
  const landing = clear(create([three[0]])), bat = landing._spawn("bat", 18, 10);
  landing._executeEnemy(bat, { kind: "pounce", angle: Math.PI / 2 });
  assert.ok(Math.abs(bat.y - 13.5) < .01);
  assert.ok(landing.hazards.some((h) => h.kind === "pounce" && h.warning && h.time >= .39));
});
