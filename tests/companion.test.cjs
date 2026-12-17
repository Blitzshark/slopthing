"use strict";
const test = require("node:test"),
  assert = require("node:assert/strict"),
  C = require("../public/dungeon-core.js"),
  D = require("../public/dungeon-data.js"),
  Companion = require("../public/companion.js"),
  Story = require("../public/story.js");
function create(class2 = "rogue") {
  const g = new C.Game(C.profile(), "knight", 41, {
    coop: true,
    class2,
    partnerMode: "ai",
  });
  Object.assign(g.room, {
    type: "test",
    cleared: true,
    exits: [],
    fixtures: [],
    terrain: [],
  });
  g.room.tiles = Array.from({ length: g.room.h }, (_, y) =>
    Array.from({ length: g.room.w }, (_, x) =>
      x === 0 || y === 0 || x === g.room.w - 1 || y === g.room.h - 1 ? 1 : 0,
    ),
  );
  g.enemies = g.room.enemies = [];
  g.drops = g.room.drops = [];
  g.hazards = [];
  g.projectiles = [];
  for (let i = 0; i < 2; i++)
    Object.assign(g.players[i], { x: 12 + i * 3, y: 15, iframes: 0 });
  return g;
}
function run(g, ai, seconds) {
  for (let i = 0; i < Math.ceil(seconds * 60); i++)
    g.advance(1 / 60, {}, ai.step(1 / 60));
}

test("the AI uses only its own potion and gear while preserving the human's player and stats aliases", () => {
  const g = create(),
    [human, bot] = g.players,
    playerAlias = g.p,
    statsAlias = g.stats;
  human.hp = 30;
  bot.hp = 20;
  const armor = g.makeItem("armor", "dusk_plate", "rare", 1);
  bot.inventory.push(armor);
  const ai = new Companion(g, 1);
  ai.step(1 / 60);
  assert.equal(human.hp, 30);
  assert.equal(human.potions, 3);
  assert.ok(bot.hp > 20);
  assert.equal(bot.potions, 2);
  assert.equal(bot.equipped.armor, armor.id);
  assert.equal(human.equipped.armor, null);
  assert.equal(g.p, playerAlias);
  assert.equal(g.stats, statsAlias);
  const saved = ai.save(),
    continued = new Companion(g, 1, saved).save();
  for (const key of [
    "seed",
    "time",
    "caution",
    "hitsTaken",
    "rescues",
    "evades",
  ])
    assert.equal(continued[key], saved[key]);
  assert.equal(g.save().partnerMode, "ai");
});

test("AI companions stand beside fallen allies to complete free revives even at low health", () => {
  const g = create(),
    [human, bot] = g.players;
  Object.assign(human, { hp: 0, downed: true, x: 12, y: 15 });
  Object.assign(bot, { x: 13, y: 15, potions: 0 });
  const hp = bot.hp,
    ai = new Companion(g, 1);
  run(g, ai, 2);
  assert.equal(human.downed, true);
  run(g, ai, 1.2);
  assert.equal(human.downed, false);
  assert.equal(human.hp, Math.round(human.maxHp * 0.35));
  assert.equal(bot.hp, hp);
  assert.equal(ai.rescues, 1);
  assert.equal(g.status, "active");
  Object.assign(human, { hp: 0, downed: true });
  bot.hp = 1;
  const weak = new Companion(g, 1);
  run(g, weak, 3.2);
  assert.equal(human.downed, false);
  assert.equal(human.hp, Math.round(human.maxHp * 0.35));
  assert.equal(bot.hp, 1);
  bot.hp = 0;
  bot.downed = true;
  const input = weak.step(0.2);
  assert.equal(bot.hp, 0);
  assert.equal(input.attack, false);
  assert.equal(input.skill, false);
  assert.deepEqual([input.x, input.y], [0, 0]);
});

test("the AI follows around walls without changing stats and leaves room transitions to the human", () => {
  const g = create(),
    [human, bot] = g.players;
  Object.assign(human, { x: 10, y: 15 });
  Object.assign(bot, { x: 25, y: 15 });
  for (let y = 5; y <= 19; y++) g.room.tiles[y][19] = 1;
  const hp = bot.hp,
    stats = JSON.stringify(bot.stats),
    ai = new Companion(g, 1);
  run(g, ai, 12);
  assert.ok(Math.hypot(bot.x - human.x, bot.y - human.y) < 4.5);
  assert.equal(g._walkable(bot.x, bot.y, 0.32), true);
  assert.equal(bot.hp, hp);
  assert.equal(JSON.stringify(bot.stats), stats);
  const door = {
    dir: "e",
    to: "hall",
    x: g.room.w - 0.5,
    y: 12.5,
    locked: false,
    combatLocked: false,
  };
  g.room.exits.push(door);
  g._transitionCooldown = 0;
  Object.assign(human, { x: 29.5, y: 12.5 });
  Object.assign(bot, { x: 32.2, y: 12.5 });
  g.drops.push({
    kind: "coin",
    id: "door-bait",
    x: door.x,
    y: door.y,
    amount: 5,
  });
  const room = g.room,
    cautious = new Companion(g, 1);
  assert.equal(cautious.walkable(door.x, door.y), false);
  run(g, cautious, 3);
  assert.equal(g.room, room);
});

test("the AI evades a warning zone but remains vulnerable to ordinary damage", () => {
  const g = create("arcanist"),
    [human, bot] = g.players;
  Object.assign(human, { x: 12, y: 15 });
  Object.assign(bot, { x: 17, y: 15, potions: 0 });
  const ai = new Companion(g, 1),
    hp = bot.hp;
  g._hazard({ id: "warning" }, bot.x, bot.y, 1.25, 0.65, 20, "meteor", 0.3);
  run(g, ai, 1);
  assert.equal(bot.hp, hp);
  assert.ok(ai.evades > 0);
  for (let frame = 0; frame < 600 && (bot.wardTime > 0 || bot.rallyTime > 0); frame++) g.advance(1 / 60);
  assert.ok(!(bot.wardTime > 0 || bot.rallyTime > 0));
  bot.iframes = 0;
  g._hurt(20, undefined, undefined, 1);
  assert.equal(bot.hp, hp - 20);
  assert.equal(human.hp, human.maxHp);
});

test("the minigame AI remembers only observed rune flashes and never reads a hidden input sequence", () => {
  const runes = [
    { x: 135, y: 218 },
    { x: 285, y: 218 },
    { x: 435, y: 218 },
    { x: 585, y: 218 },
  ];
  const make = () => ({
    id: "rune-echo",
    status: "active",
    time: 0,
    round: 1,
    phase: "input",
    phaseTime: 0,
    sequenceIndex: 0,
    runes,
    players: [{ hp: 3 }, { hp: 3, x: 435, y: 218, dodgeCooldown: 0 }],
    bounds: { left: 52, right: 668, top: 116, bottom: 368 },
  });
  const unseen = make();
  Object.defineProperty(unseen, "sequence", {
    get() {
      throw new Error("hidden sequence was read");
    },
  });
  assert.equal(Companion.minigameInput(unseen, 1).attack, false);
  unseen.time = 1;
  assert.equal(Companion.minigameInput(unseen, 1).attack, false);
  const observed = make();
  observed.phase = "watch";
  observed.phaseTime = 0.1;
  observed.sequence = [2, 0, 1];
  Companion.minigameInput(observed, 1);
  observed.phase = "input";
  observed.time = 4;
  Object.defineProperty(observed, "sequence", {
    get() {
      throw new Error("hidden sequence was read");
    },
  });
  Companion.minigameInput(observed, 1);
  observed.time = 4.5;
  assert.equal(Companion.minigameInput(observed, 1).attack, true);
  observed.sequenceIndex = 1;
  observed.time = 5;
  assert.equal(
    Companion.minigameInput(observed, 1).attack,
    false,
    "an unobserved symbol must stay unknown",
  );
});

test("story seeds select different authored scripts and continuing preserves the exact variant and choices", () => {
  assert.equal(Story.variantCount, 5);
  const scripts = new Set(),
    variants = new Set();
  for (let seed = 1; seed <= 20; seed++) {
    const g = new C.Game(C.profile(), "rogue", seed),
      chapters = [];
    for (const id of ["awakening", "bargain", "archive", "ending"]) {
      const scene = new Story(g, id);
      chapters.push([scene.title, scene.chapter.lines]);
      variants.add(scene.variant);
    }
    scripts.add(JSON.stringify(chapters));
  }
  assert.equal(variants.size, 5);
  assert.equal(scripts.size, 5);
  const g = new C.Game(C.profile(), "rogue", 8),
    scene = new Story(g, "awakening");
  scene.reveal();
  assert.equal(scene.choose(0), true);
  const restored = C.Game.restore(g.save());
  assert.ok(restored);
  const continuation = new Story(restored, "awakening");
  assert.equal(continuation.variant, scene.variant);
  assert.equal(continuation.title, scene.title);
  assert.deepEqual(continuation.chapter.lines, scene.chapter.lines);
  assert.deepEqual(restored.story.choices, g.story.choices);
});

test("boss phase changes produce visual effects without text notices", () => {
  const g = create(),
    boss = g._spawn("cinder_king", 22, 8, { boss: true });
  boss.cooldown = 100;
  g.events = [];
  boss.hp = boss.maxHp * 0.6;
  g.advance(1 / 60, {}, {});
  assert.equal(boss.phase, 2);
  boss.hp = boss.maxHp * 0.25;
  g.advance(1 / 60, {}, {});
  assert.equal(boss.phase, 3);
  assert.ok(g.effects.some((effect) => effect.kind === "nova"));
  assert.equal(
    g.events.some((event) => event.type === "notice"),
    false,
  );
});

test("themed bosses create terrain attacks and crystal wards recharge and preserve their save state", () => {
  const expected = ["lavaVent", "sporeBed", "prismNode"];
  for (let index = 0; index < 3; index++) {
    const g = new C.Game(C.profile(), "knight", 41);
    g.floorIndex = index;
    g._generateFloor();
    g._enter("boss");
    const room = g.room,
      ward = room.fixtures.find((f) => f.kind === "arenaWard"),
      boss = g.enemies.find((e) => e.boss);
    assert.ok(boss);
    assert.ok(room.terrain.every((t) => t.kind === expected[index]));
    boss.cooldown = boss.stun = 1000;
    room.advantageTimer = 0.001;
    g._arenaEnvironment(0.01);
    assert.ok(
      g.hazards.some((h) => h.terrainSource) ||
        g.projectiles.some((p) => p.terrainSource),
    );
    if (index < 2) { assert.equal(ward, undefined); continue; }
    assert.ok(ward);
    Object.assign(g.p, { x: ward.x, y: ward.y });
    assert.equal(g.interact(), true);
    assert.equal(room.advantageCooldown, 8);
    assert.equal(ward.recharge, 12);
    assert.ok(room.terrain.every((t) => !t.active));
    assert.equal(
      g.hazards.some((h) => h.terrainSource),
      false,
    );
    assert.equal(
      g.projectiles.some((p) => p.terrainSource),
      false,
    );
    g._arenaEnvironment(4);
    assert.equal(
      g.interact(),
      false,
      "a charging ward cannot reset its timers",
    );
    assert.equal(room.advantageCooldown, 4);
    assert.equal(ward.recharge, 8);
    const restored = C.Game.restore(g.save());
    assert.ok(restored);
    assert.equal(restored.room.advantageCooldown, 4);
    assert.equal(
      restored.room.fixtures.find((f) => f.id === ward.id).recharge,
      8,
    );
    g._arenaEnvironment(4.1);
    assert.ok(room.terrain.every((t) => t.active));
    assert.ok(
      g.hazards.some((h) => h.terrainSource) ||
        g.projectiles.some((p) => p.terrainSource),
    );
  }
});
