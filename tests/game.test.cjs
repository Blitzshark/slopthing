"use strict";
const test = require("node:test"),
  assert = require("node:assert/strict"),
  C = require("../public/dungeon-core.js"),
  D = require("../public/dungeon-data.js"),
  Story = require("../public/story.js"),
  Minigames = require("../public/minigames.js"),
  Controls = require("../public/controls.js");
const create = (classId = "knight", seed = 41, meta = C.profile()) =>
    new C.Game(meta, classId, seed),
  step = (g, seconds, input = {}) => {
    for (let i = 0; i < Math.ceil(seconds * 60); i++) g.step(1 / 60, input);
  };
function arena(g) {
  g.room.type = "test";
  g.room.cleared = true;
  g.room.tiles = Array.from({ length: g.room.h }, (_, y) =>
    Array.from({ length: g.room.w }, (_, x) =>
      x === 0 || y === 0 || x === g.room.w - 1 || y === g.room.h - 1 ? 1 : 0,
    ),
  );
  g.room.exits = [];
  g.room.fixtures = [];
  g.enemies = g.room.enemies = [];
  g.drops = g.room.drops = [];
  g.projectiles = [];
  g.hazards = [];
  Object.assign(g.p, { x: 17, y: 15, iframes: 0, facing: 0 });
  return g;
}
function target(g, kind, x = 19, y = 15, options = {}) {
  const e = g._spawn(kind, x, y, options);
  Object.assign(e, { cooldown: 1000, stun: 1000 });
  return e;
}
function floor(g, index) {
  g.floorIndex = index;
  g._generateFloor();
  g._enter("entrance");
}
function defeat(g) {
  for (let frame = 0; frame < 1800 && g.status === "active"; frame++) {
    for (const e of [...g.enemies]) if (e.hp > 0) g._hitEnemy(e, 100000);
    g.step(1 / 60);
    if (g.room.cleared || g.arena?.waiting) return;
  }
}
function interactAt(g, fixture) {
  Object.assign(g.p, { x: fixture.x, y: fixture.y });
  assert.equal(g.interact(), true);
}
function solveRunes(g) {
  for (const index of g.room.puzzle.order)
    interactAt(
      g,
      g.room.fixtures.find((f) => f.kind === "rune" && f.index === index),
    );
}
function solveCrates(g) {
  for (const crate of g.room.fixtures.filter((f) => f.kind === "crate")) {
    Object.assign(g.p, { x: crate.x, y: crate.y + 1 });
    for (let i = 0; i < 100 && Math.abs(crate.y - 9) > 0.25; i++)
      g.step(1 / 60, { y: -1 });
  }
  g.step(1 / 60);
}
function solveMirrors(g) {
  for (const mirror of g.room.fixtures.filter((f) => f.kind === "mirror"))
    interactAt(g, mirror);
}
function solve(g) {
  g._enter("puzzle");
  ({ runes: solveRunes, crates: solveCrates, mirrors: solveMirrors })[
    g.room.puzzle.kind
  ](g);
  assert.equal(g.room.puzzle.solved, true, D.floors[g.floorIndex].name);
}

test("player two has compact keypad and arrow-cluster action schemes with reserved keys", () => {
  const expected = {
    keypad: {
      attack: "Numpad0",
      skill: "Numpad1",
      race: "NumpadDecimal",
      dodge: "Numpad3",
      interact: "Numpad7",
      potion: "Numpad9",
      inventory: "NumpadAdd",
    },
    arrowcluster: {
      attack: "Period",
      skill: "Slash",
      race: "Semicolon",
      dodge: "ShiftRight",
      interact: "Enter",
      potion: "Quote",
      inventory: "BracketRight",
    },
  };
  for (const [scheme, actions] of Object.entries(expected)) {
    assert.deepEqual(Controls.schemes[scheme].actions, actions);
    const reserved = new Set(Controls.reserved(scheme));
    for (const [action, code] of Object.entries(actions)) {
      assert.equal(Controls.p2Action(code, scheme), action);
      assert.ok(reserved.has(code));
      assert.ok(Controls.label(code).length > 0);
    }
    for (const code of [
      "ArrowUp",
      "ArrowLeft",
      "ArrowRight",
      "ArrowDown",
      "Numpad8",
      "Numpad4",
      "Numpad6",
      "Numpad5",
      "Numpad2",
    ])
      assert.ok(reserved.has(code), `${scheme}: ${code}`);
    for (const code of [
      "KeyW",
      "KeyA",
      "KeyS",
      "KeyD",
      "KeyF",
      "KeyE",
      "KeyQ",
      "KeyR",
      "KeyI",
      "Space",
    ])
      assert.equal(
        reserved.has(code),
        false,
        `${scheme} overlaps player one: ${code}`,
      );
  }
  assert.equal(Controls.p2Action("Period", "keypad"), null);
  assert.equal(Controls.p2Action("Numpad0", "arrowcluster"), null);
  assert.equal(Controls.p2Action("KeyJ", "keypad"), null);
  assert.equal(Controls.p2Action("KeyF", "arrowcluster"), null);
});

test("cooperative movement separates players and accepts keypad or arrows without doubling a direction", () => {
  assert.deepEqual(Controls.movement(new Set(["KeyD", "ArrowUp"]), 0, true), {
    x: 1,
    y: 0,
  });
  assert.deepEqual(Controls.movement(new Set(["KeyD", "ArrowUp"]), 1, true), {
    x: 0,
    y: -1,
  });
  assert.deepEqual(
    Controls.movement(new Set(["ArrowRight", "ArrowUp"]), 0, false),
    { x: 1, y: -1 },
  );
  assert.deepEqual(
    Controls.movement(new Set(["Numpad6", "Numpad8"]), 1, true),
    { x: 1, y: -1 },
  );
  assert.deepEqual(Controls.movement(new Set(["Numpad2"]), 1, true), {
    x: 0,
    y: 1,
  });
  assert.deepEqual(
    Controls.movement(new Set(["Numpad5", "ArrowDown"]), 1, true),
    { x: 0, y: 1 },
  );
  assert.deepEqual(
    Controls.movement(
      new Set(["ArrowLeft", "Numpad6", "Numpad8", "Numpad5"]),
      1,
      true,
    ),
    { x: 0, y: 0 },
  );
  const pressed = new Set(["Numpad6", "ArrowRight"]);
  assert.deepEqual(Controls.movement(pressed, 1, true), { x: 1, y: 0 });
  assert.equal(pressed.size, 2);
});

test("both human heroes attack in their supplied direction and retain facing when stationary", () => {
  for (let playerIndex = 0; playerIndex < 2; playerIndex++)
    for (let direction = 0; direction < 8; direction++) {
      const g = arena(
          new C.Game(C.profile(), "knight", 41, {
            coop: true,
            class2: "rogue",
          }),
        ),
      angle = (direction * Math.PI) / 4 + .07,
        x = Math.cos(angle),
        y = Math.sin(angle);
      Object.assign(g.players[1 - playerIndex], { x: 27, y: 20 });
      Object.assign(g.players[playerIndex], {
        x: 17,
        y: 15,
        facing: -Math.PI / 2,
      });
      const p = g.players[playerIndex],
        front = target(g, "guardian", p.x + x * 2, p.y + y * 2),
        rear = target(g, "guardian", p.x - x * 2, p.y - y * 2);
      const input = {
          x,
          y,
      aimX: p.x + Math.cos(angle) * 6,
      aimY: p.y + Math.sin(angle) * 6,
          attack: true,
        },
        inputs = [{}, {}];
      inputs[playerIndex] = input;
      g.advance(1 / 60, ...inputs);
      assert.ok(
        Math.abs(
          Math.atan2(Math.sin(p.facing - angle), Math.cos(p.facing - angle)),
        ) < 0.001,
      );
      assert.ok(
        front.hp < front.maxHp,
        `player ${playerIndex + 1}: direction ${direction}`,
      );
      assert.equal(rear.hp, rear.maxHp);
      const facing = p.facing;
      g.advance(1 / 60, {}, {});
      assert.equal(p.facing, facing);
    }
  const solo = arena(create());
  solo.advance(1 / 60, {
    aimX: solo.p.x + Math.cos(0.23) * 6,
    aimY: solo.p.y + Math.sin(0.23) * 6,
  });
  assert.ok(
    Math.abs(solo.p.facing - 0.23) < 0.001,
    "solo aiming stays continuous",
  );
});

test("the starting classes, varied weapons and three distinct vaults generate deterministic connected room graphs", () => {
  const original = JSON.stringify(D);
  for (const id of ["arcanist", "knight", "rogue"]) assert.ok(D.classes[id]);
  assert.ok(Object.keys(D.weapons).length >= 12);
  assert.equal(new Set(D.floors.map((f) => f.boss)).size, 3);
  assert.equal(new Set(D.floors.map((f) => f.miniboss)).size, 3);
  assert.deepEqual(
    D.floors.map((f) => f.puzzle),
    ["runes", "crates", "mirrors"],
  );
  assert.deepEqual(create().save(), create().save());
  for (const seed of [1, 2, 7, 41, 300, 7919, 8128, 123456])
    for (let index = 0; index < 3; index++) {
      const g = create("knight", seed);
      floor(g, index);
      const visited = new Set(["entrance"]),
        queue = ["entrance"];
      while (queue.length) {
        const roomId = queue.shift(),
          r = g.rooms.find((r) => r.id === roomId);
        for (const exit of r.exits) {
          const next = g.rooms.find((room) => room.id === exit.to);
          assert.ok(next.exits.some((back) => back.to === r.id));
          assert.equal(r.tiles[Math.floor(exit.y)][Math.floor(exit.x)], 0);
          if (!visited.has(exit.to)) {
            visited.add(exit.to);
            queue.push(exit.to);
          }
        }
        // Flood the floor tiles: every exit and fixture has an accessible approach.
        const open = new Set(),
          tiles = [[Math.floor(r.w / 2), r.h - 6]];
        while (tiles.length) {
          const [x, y] = tiles.shift(),
            id = `${x},${y}`;
          if (open.has(id) || r.tiles[y]?.[x] !== 0) continue;
          open.add(id);
          tiles.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
        }
        for (const goal of [...r.exits, ...r.fixtures])
          assert.ok(
            [...open].some((id) => {
              const [x, y] = id.split(",").map(Number);
              return Math.hypot(x + 0.5 - goal.x, y + 0.5 - goal.y) < 2;
            }),
            `${r.id}: unreachable fixture/exit`,
          );
      }
      assert.equal(visited.size, g.rooms.length);
      assert.equal(g._walkable(g.p.x, g.p.y, 0.32), true);
    }
  assert.equal(JSON.stringify(D), original);
});

test("seeded expeditions change routes and each dungeon's actual room geometry", () => {
  const graphs = new Set(),
    layouts = D.floors.map(() => new Set());
  for (let seed = 1; seed <= 20; seed++)
    for (const campaignId of ["heartfire", "mirebound", "voidarchive"])
    for (let index = 0; index < 3; index++) {
      const g = new C.Game(C.profile({ completedCampaigns: ["heartfire", "mirebound"] }), "knight", seed, { campaignId });
      floor(g, index);
      graphs.add(
        JSON.stringify(
          g.rooms.map((r) => [
            r.id,
            r.mapX,
            r.mapY,
            r.exits.map((e) => [e.dir, e.to]),
          ]),
        ),
      );
      layouts[index].add(
        JSON.stringify(g.rooms.find((r) => r.id === "hall").tiles),
      );
      assert.equal(
        new Set(g.rooms.map((r) => `${r.mapX},${r.mapY}`)).size,
        g.rooms.length,
      );
      for (const r of g.rooms) {
        assert.equal(new Set(r.exits.map((exit) => exit.dir)).size, r.exits.length,
          `${r.id} must not overlap two destinations on one door`);
        for (const exit of r.exits) {
          const next = g.rooms.find((room) => room.id === exit.to),
            offset = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[exit.dir],
            opposite = { n: "s", s: "n", e: "w", w: "e" }[exit.dir];
          assert.ok(next && offset, `${r.id}: invalid destination or direction`);
          assert.deepEqual([Math.sign(next.mapX - r.mapX), Math.sign(next.mapY - r.mapY)], offset,
            `${r.id} ${exit.dir} to ${next.id}: map and doorway must agree`);
          assert.equal(next.exits.filter((back) => back.to === r.id && back.dir === opposite).length, 1,
            `${r.id} to ${next.id}: each door needs one opposite return door`);
        }
      }
    }
  assert.ok(graphs.size >= 3, "expeditions must vary their connected routes");
  for (let index = 0; index < layouts.length; index++)
    assert.ok(
      layouts[index].size >= 3,
      `${D.floors[index].name} needs distinct playable geometry`,
    );
});

test("the four expedition conditions change treasure, patrols, shop stock, prices, speed and loot", () => {
  const expected = {
    lantern_road: 1,
    wild_magic: 4,
    relic_tide: 7,
    iron_patrol: 12,
  };
  for (const [id, seed] of Object.entries(expected)) {
    const g = create("knight", seed);
    assert.equal(g.expedition.id, id);
    assert.deepEqual(g.expedition, D.expeditions[id]);
    assert.deepEqual(create("knight", seed).expedition, g.expedition);
    const treasure = g.rooms.find((r) => r.type === "treasure"),
      merchant = g.rooms.find((r) => r.type === "merchant");
    assert.equal(
      treasure.fixtures.filter((f) => f.kind === "chest").length,
      id === "relic_tide" ? 2 : 1,
    );
    assert.equal(
      merchant.offers.filter((offer) => offer.item).length,
      id === "lantern_road" ? 4 : 3,
    );
    assert.equal(
      merchant.offers.find((offer) => offer.kind === "potion").price,
      id === "lantern_road" ? 14 : 18,
    );
    assert.ok(g.stats.gold >= 1 + (g.expedition.goldBonus || 0));
    const raw = g.save();
    raw.expedition.quality = 1000;
    raw.expedition.enemySpeed = 0;
    const restored = C.Game.restore(raw);
    assert.ok(restored);
    assert.deepEqual(
      restored.expedition,
      D.expeditions[id],
      "saved numeric bonuses must come from the known condition",
    );
  }
  const plain = create(),
    patrol = create();
  plain.expedition = {};
  patrol.expedition = { ...D.expeditions.iron_patrol };
  plain.rng = patrol.rng = 1221;
  plain._generateFloor();
  patrol._generateFloor();
  const hall = plain.rooms.find((r) => r.id === "hall"),
    ironHall = patrol.rooms.find((r) => r.id === "hall");
  assert.equal(ironHall.encounterCount, hall.encounterCount + 2);
  assert.ok(ironHall.eliteChance > hall.eliteChance);
  plain.random = patrol.random = () => 0.2;
  plain._enter("hall");
  patrol._enter("hall");
  assert.ok(plain.enemies.every((e) => !D.enemies[e.kind].elite));
  assert.ok(patrol.enemies.some((e) => D.enemies[e.kind].elite));
  const normal = arena(create()),
    wild = arena(create());
  normal.expedition = {};
  wild.expedition = { ...D.expeditions.wild_magic };
  const a = normal._spawn("skeleton", 23, 15),
    b = wild._spawn("skeleton", 23, 15);
  a.cooldown = b.cooldown = 100;
  normal.advance(0.15);
  wild.advance(0.15);
  assert.ok(23 - b.x > (23 - a.x) * 1.1);
  normal.random = wild.random = () => 0.8;
  assert.equal(normal.rollItem().rarity, "uncommon");
  assert.equal(wild.rollItem().rarity, "rare");
  normal.random = wild.random = () => 0;
  normal._hitEnemy(a, 100000);
  wild._hitEnemy(b, 100000);
  assert.equal(
    normal.drops.some((drop) => drop.kind === "potion"),
    false,
  );
  assert.equal(
    wild.drops.some((drop) => drop.kind === "potion"),
    true,
  );
});

test("movement normalizes diagonals, collides with stone and clamps long frames", () => {
  const a = arena(create()),
    b = arena(create());
  step(a, 0.5, { x: 1 });
  step(b, 0.5, { x: 1, y: 1 });
  assert.ok(
    Math.abs(
      Math.hypot(a.p.x - 17, a.p.y - 15) - Math.hypot(b.p.x - 17, b.p.y - 15),
    ) < 0.001,
  );
  for (let y = 1; y < a.room.h - 1; y++) a.room.tiles[y][21] = 1;
  step(a, 3, { x: 1 });
  assert.ok(a.p.x < 20.7);
  const elapsed = a.elapsed;
  a.step(20, { x: 1 });
  assert.ok(a.elapsed - elapsed <= 0.150001);
  assert.ok(a.p.x < 20.7);
});

test("every door entry places both heroes on free, separated ground and all spawned enemies fit the room", () => {
  for (const seed of [1, 7, 41, 8128])
    for (let index = 0; index < 3; index++) {
      const g = new C.Game(C.profile(), "knight", seed, {
        coop: true,
        class2: "arcanist",
      });
      floor(g, index);
      for (const source of g.rooms)
        for (const exit of source.exits) {
          assert.equal(g._enter(exit.to, exit.dir), true);
          for (const p of g.players)
            assert.equal(
              g._walkable(p.x, p.y, 0.32),
              true,
              `seed ${seed}, floor ${index}, ${source.id} -> ${exit.to}: embedded hero`,
            );
          assert.ok(
            Math.hypot(
              g.players[0].x - g.players[1].x,
              g.players[0].y - g.players[1].y,
            ) > 0.64,
          );
          for (const e of g.enemies)
            if (e.hp > 0)
              assert.equal(
                g._walkable(e.x, e.y, e.radius),
                true,
                `seed ${seed}, floor ${index}, ${exit.to}: embedded ${e.kind}`,
              );
        }
    }
});

test("enemies spawn clear of stone, recover an embedded position and navigate around a blocking wall", () => {
  const g = arena(create());
  for (let y = 4; y <= 20; y++) g.room.tiles[y][19] = 1;
  const e = g._spawn("skeleton", 19.5, 15.5);
  assert.equal(g._walkable(e.x, e.y, e.radius), true);
  Object.assign(e, { x: 19.5, y: 15.5, cooldown: 1000 });
  g._repairActors();
  assert.equal(g._walkable(e.x, e.y, e.radius), true);
  Object.assign(e, { x: 23, y: 15, cooldown: 1000 });
  Object.assign(g.p, { x: 17, y: 15 });
  for (let i = 0; i < 14 * 60; i++) {
    g.advance(1 / 60);
    assert.equal(g._walkable(e.x, e.y, e.radius), true);
  }
  assert.ok(
    Math.hypot(e.x - g.p.x, e.y - g.p.y) < 2.1,
    "the enemy must use the opening instead of staying against the wall",
  );
});

test("continuing a save repairs wall-embedded heroes and enemies without reviving a downed partner", () => {
  const g = new C.Game(C.profile(), "knight", 41, {
    coop: true,
    class2: "rogue",
  });
  g._enter("hall");
  let wall;
  for (let y = 2; y < g.room.h - 2 && !wall; y++)
    for (let x = 2; x < g.room.w - 2; x++)
      if (g.room.tiles[y][x] === 1) {
        wall = { x: x + 0.5, y: y + 0.5 };
        break;
      }
  assert.ok(wall);
  for (const p of g.players) Object.assign(p, wall);
  Object.assign(g.enemies[0], wall);
  g.players[1].hp = 0;
  g.players[1].downed = true;
  const restored = C.Game.restore(g.save());
  assert.ok(restored);
  for (const p of restored.players)
    assert.equal(restored._walkable(p.x, p.y, 0.32), true);
  for (const e of restored.enemies)
    assert.equal(restored._walkable(e.x, e.y, e.radius), true);
  assert.equal(restored.players[1].hp, 0);
  assert.equal(restored.players[1].downed, true);
});

test("60 Hz and 120 Hz displays simulate identical runs and retain an action between ticks", () => {
  const a = arena(create()),
    b = arena(create());
  for (let i = 0; i < 60; i++) a.step(1 / 60, { x: 1, y: 0.5, dodge: i === 0 });
  for (let i = 0; i < 120; i++)
    b.step(1 / 120, { x: 1, y: 0.5, dodge: i === 0 });
  assert.equal(a.p.x, b.p.x);
  assert.equal(a.p.y, b.p.y);
  assert.equal(a.p.stamina, b.p.stamina);
  assert.equal(a.elapsed, b.elapsed);
  assert.equal(a.rng, b.rng);
  const g = arena(create());
  g.step(1 / 120, { skill: true });
  assert.equal(g.p.skillCooldown, 0);
  g.step(1 / 120);
  assert.ok(
    g.p.skillCooldown > 0,
    "the edge-triggered skill survives until the next simulation tick",
  );
});

test("dodges spend stamina, protect briefly, respect walls and give rogues a longer quicker roll", () => {
  const knight = arena(create()),
    rogue = arena(create("rogue"));
  for (const g of [knight, rogue]) {
    for (let y = 1; y < g.room.h - 1; y++) g.room.tiles[y][19] = 1;
    g.step(1 / 60, { x: 1, dodge: true });
    const hp = g.p.hp,
      stamina = g.p.stamina;
    assert.ok(g.p.dodgeTime > 0 && g.p.iframes > 0);
    g._hurt(50);
    assert.equal(g.p.hp, hp);
    g.step(1 / 60, { x: 1, dodge: true });
    assert.ok(
      g.p.stamina >= stamina,
      "cooldown prevents charging a second roll",
    );
    step(g, 0.4, { x: 1 });
    assert.ok(g.p.x < 18.7, "roll cannot tunnel through a wall");
    assert.equal(g.p.dodgeTime, 0);
    g.p.stamina = 0;
    g.p.dodgeCooldown = 0;
    assert.equal(g._dodge(1, 0), false);
  }
  const a = arena(create()),
    b = arena(create("rogue"));
  a._dodge(1, 0);
  b._dodge(1, 0);
  assert.ok(b.p.dodgeTime > a.p.dodgeTime);
  assert.ok(b.p.dodgeCooldown < a.p.dodgeCooldown);
  assert.ok(b.p.stamina > a.p.stamina);
});

test("starting weapons provide Iron Rush, a homing prism or a fan of piercing knives", () => {
  const knight = arena(create()),
    mage = arena(create("arcanist")),
    rogue = arena(create("rogue"));
  const a = target(knight, "guardian", 23, 15);
  assert.equal(knight._skill(), true);
  assert.equal(mage._skill(), true);
  assert.equal(rogue._skill(), true);
  assert.ok(knight.p.chargeTime > 0.15);
  assert.equal(a.hp, a.maxHp, "the charge does not hit before its windup");
  step(knight, 1.1);
  assert.ok(a.hp < a.maxHp);
  assert.ok(mage.abilities.some((ability) => ability.kind === "homing_prism"));
  assert.equal(rogue.projectiles.length, 7);
  assert.ok(
    rogue.projectiles.every((p) => p.kind === "knife" && p.pierce >= 1),
  );
  for (const g of [knight, mage, rogue]) assert.equal(g._skill(), false);
});

test("melee attacks use this frame's aim, enforce their arc and cooldown, and cannot hit through stone", () => {
  const g = arena(create()),
    east = target(g, "guardian", 19, 15),
    west = target(g, "guardian", 15, 15);
  g.step(1 / 60, { aimX: 25, aimY: 15, attack: true });
  assert.ok(east.hp < east.maxHp);
  assert.equal(west.hp, west.maxHp);
  const hp = east.hp;
  g.step(1 / 60, { aimX: 25, aimY: 15, attack: true });
  assert.equal(east.hp, hp);
  g.p.attackCooldown = 0;
  g.step(1 / 60, { aimX: 10, aimY: 15, attack: true });
  assert.ok(west.hp < west.maxHp);
  const blocked = arena(create());
  blocked.room.tiles[15][18] = 1;
  const enemy = target(blocked, "guardian", 19, 15);
  blocked.step(1 / 60, { aimX: 25, aimY: 15, attack: true });
  assert.equal(enemy.hp, enemy.maxHp);
});

test("ranged weapons aim and pierce correctly, while stone stops projectiles", () => {
  const g = arena(create("arcanist"));
  const wand = g.makeItem("weapon", "hunter_bow", "common", 1);
  g.p.inventory.push(wand);
  g.equip(wand.id);
  const near = target(g, "guardian", 20, 15),
    far = target(g, "guardian", 23, 15);
  g.step(1 / 60, { aimX: 30, aimY: 15, attack: true });
  assert.ok(g.projectiles[0].vx > 0 && Math.abs(g.projectiles[0].vy) < 0.001);
  step(g, 0.5);
  assert.ok(near.hp < near.maxHp && far.hp < far.maxHp);
  const blocked = arena(create("arcanist"));
  for (let y = 2; y < blocked.room.h - 2; y++) blocked.room.tiles[y][19] = 1;
  const enemy = target(blocked, "guardian", 22, 15);
  blocked.step(1 / 60, { aimX: 28, aimY: 15, attack: true });
  step(blocked, 0.7);
  assert.equal(enemy.hp, enemy.maxHp);
  assert.equal(blocked.projectiles.length, 0);
});

test("Thorncaster fires three distinct poisoned thorns that can hit a spread of targets", () => {
  const g = arena(create("arcanist")),
    weapon = g.makeItem("weapon", "thorncaster", "common", 1);
  g.p.inventory.push(weapon);
  g.equip(weapon.id);
  g.stats.crit = 0;
  const targets = [-0.16, 0, 0.16].map((angle) =>
    target(g, "guardian", 17 + Math.cos(angle) * 9.5, 15 + Math.sin(angle) * 9.5),
  );
  g.step(1 / 60, { attack: true, aimX: 30, aimY: 15 });
  assert.equal(g.projectiles.length, 3);
  assert.ok(
    g.projectiles.every((p) => p.kind === "thorn" && p.effect === "poison"),
  );
  assert.equal(new Set(g.projectiles.map((p) => p.angle)).size, 3);
  step(g, 0.85);
  assert.ok(
    targets.every((enemy) => enemy.hp < enemy.maxHp && enemy.poison > 0),
  );
});

test("Ironbound armor rewards flanking and charge attacks, while its rush and cleave create different threats", () => {
  const g = arena(create()),
    enemy = g._spawn("ironbound", 20, 15);
  g.stats.crit = 0;
  enemy.facing = Math.PI;
  g._hitEnemy(enemy, 100);
  const frontal = enemy.maxHp - enemy.hp;
  enemy.hp = enemy.maxHp;
  enemy.facing = 0;
  g._hitEnemy(enemy, 100);
  assert.ok(enemy.maxHp - enemy.hp > frontal * 2);
  enemy.hp = enemy.maxHp;
  enemy.facing = Math.PI;
  enemy.attack = { kind: "cleave", timer: 1 };
  g._hitEnemy(enemy, 100);
  assert.ok(enemy.maxHp - enemy.hp > frontal * 2);
  enemy.hp = enemy.maxHp;
  enemy.attack = null;
  g._hitEnemy(enemy, 100, "charge");
  assert.ok(enemy.maxHp - enemy.hp > frontal * 2);
  enemy.hp = enemy.maxHp;
  enemy.x = 23;
  enemy.facing = Math.PI;
  g._windup(enemy);
  assert.equal(enemy.attack.kind, "shieldrush");
  assert.ok(g.effects.some((effect) => effect.kind === "telegraph"));
  g._executeEnemy(enemy, enemy.attack);
  assert.ok(enemy.x < 19);
  Object.assign(g.p, { x: 17, y: 15, iframes: 0 });
  Object.assign(enemy, { x: 18.3, y: 15, facing: Math.PI, attack: null });
  g._windup(enemy);
  assert.equal(enemy.attack.kind, "cleave");
  assert.ok(
    g.hazards.some((hazard) => hazard.kind === "strike" && hazard.warning),
  );
});

test("Thorn Shamans alternate root warnings with healing nearby wounded allies", () => {
  const g = arena(create()),
    shaman = g._spawn("thorn_shaman", 25, 10),
    ally = g._spawn("goblin", 23, 11),
    distant = g._spawn("goblin", 5, 5);
  ally.hp = distant.hp = 10;
  g._windup(shaman);
  assert.equal(shaman.attack.kind, "hex");
  assert.ok(
    g.hazards.some(
      (hazard) =>
        hazard.kind === "root" &&
        hazard.warning &&
        Math.hypot(hazard.x - g.p.x, hazard.y - g.p.y) < 0.01,
    ),
  );
  shaman.attack = null;
  g._windup(shaman);
  assert.equal(shaman.attack.kind, "mend");
  g._executeEnemy(shaman, shaman.attack);
  assert.ok(ally.hp > 10);
  assert.equal(distant.hp, 10);
  ally.hp = 10;
  g._hitEnemy(shaman, 100000);
  step(g, 1.1);
  assert.equal(ally.hp, 10, "defeating the caster interrupts its pending mend");
});

test("weapon effects slow, burn, poison, chain to two enemies, and heal radiant kills", () => {
  const g = arena(create()),
    victim = target(g, "guardian", 19, 15);
  g._hitEnemy(victim, 1, "frost");
  assert.equal(victim.slow, 3);
  g._hitEnemy(victim, 1, "fire");
  g._hitEnemy(victim, 1, "poison");
  const hp = victim.hp;
  step(g, 0.6);
  assert.ok(victim.hp < hp - 6);
  const a = target(g, "guardian", 20, 15),
    b = target(g, "guardian", 21, 15),
    c = target(g, "guardian", 30, 15);
  g._hitEnemy(victim, 1, "chain");
  assert.ok(a.hp < a.maxHp && b.hp < b.maxHp);
  assert.equal(c.hp, c.maxHp);
  g.p.hp -= 10;
  const before = g.p.hp;
  g._hitEnemy(c, 10000, "radiant");
  assert.equal(g.p.hp, before + 2);
});

test("damage has invulnerability frames and potions consume only when useful", () => {
  const g = arena(create());
  g._hurt(20);
  assert.equal(g.p.hp, 101);
  g._hurt(20);
  assert.equal(g.p.hp, 101);
  step(g, 0.7);
  g._hurt(20);
  assert.equal(g.p.hp, 82);
  const count = g.p.potions;
  assert.equal(g.usePotion(), true);
  assert.equal(g.p.potions, count - 1);
  assert.equal(g.p.hp, g.p.maxHp);
  assert.equal(g.usePotion(), false);
  assert.equal(g.p.potions, count - 1);
  g.p.hp = 1;
  g.p.potions = 0;
  assert.equal(g.usePotion(), false);
});

test("Iron Rush locks its aim, continues through targets and hits each forward target once with heavy knockback", () => {
  const g = arena(create()),
    front = target(g, "guardian", 23, 15),
    behind = target(g, "guardian", 15, 15);
  front.hp = front.maxHp = behind.hp = behind.maxHp = 1000;
  g.step(1 / 60, { aimX: 30, aimY: 15, skill: true });
  assert.ok(g.p.chargeTime > 0.15);
  assert.equal(g.p.chargeAngle, 0);
  assert.equal(g.p.x, 17);
  step(g, 0.1, { aimX: 10, aimY: 15, attack: true });
  assert.equal(
    g.p.chargeAngle,
    0,
    "turning the pointer cannot redirect a committed charge",
  );
  assert.equal(front.hp, 1000);
  assert.equal(behind.hp, 1000, "ordinary attacks cannot bypass the windup");
  step(g, g.ability().windup + g.ability().duration + .1, { aimX: 10, aimY: 15 });
  assert.ok(g.p.x > 23.8 && g.p.x < 25.5);
  assert.ok(
    front.hp <= 920,
    "the thrust is heavier than an ordinary sword swing",
  );
  assert.ok(front.x > 23, "the thrust pushes its target away");
  assert.equal(behind.hp, 1000);
  const hp = front.hp;
  step(g, 0.4);
  assert.equal(
    front.hp,
    hp,
    "one charge cannot repeatedly damage the same target",
  );
});

test("Iron Rush respects stone, limits boss knockback and can be cancelled with a dodge", () => {
  const wall = arena(create());
  for (let y = 2; y < wall.room.h - 2; y++) wall.room.tiles[y][19] = 1;
  const blocked = target(wall, "guardian", 21, 15);
  wall.step(1 / 60, { aimX: 30, aimY: 15, skill: true });
  step(wall, 1);
  assert.ok(wall.p.x < 18.7);
  assert.equal(blocked.hp, blocked.maxHp);
  const g = arena(create()),
    boss = target(g, "cinder_king", 23, 15, { boss: true });
  boss.hp = boss.maxHp = 2000;
  g.step(1 / 60, { aimX: 30, aimY: 15, skill: true });
  step(g, 0.9);
  assert.ok(boss.hp < boss.maxHp);
  assert.ok(boss.x - 23 <= 0.36, "bosses stay in their encounter area");
  const interrupted = arena(create()),
    enemy = target(interrupted, "guardian", 23, 15);
  interrupted._skill();
  assert.equal(interrupted._dodge(0, -1), true);
  assert.equal(interrupted.p.chargeTime, 0);
  assert.equal(interrupted.p.chargeDash, 0);
  step(interrupted, 1);
  assert.equal(enemy.hp, enemy.maxHp);
  const rolling = arena(create());
  rolling._dodge(1, 0);
  assert.equal(rolling._skill(), false);
  assert.equal(rolling.p.skillCooldown, 0);
});

test("potion healing creates a green effect that follows the correct moving hero", () => {
  const g = arena(
    new C.Game(C.profile(), "knight", 41, { coop: true, class2: "rogue" }),
  );
  for (let index = 0; index < 2; index++) {
    g.players[index].hp -= 20;
    assert.equal(g.usePotion(index), true);
  }
  const effects = g.effects.filter((effect) => effect.kind === "heal");
  assert.equal(effects.length, 2);
  assert.deepEqual(effects.map((effect) => effect.followPlayer).sort(), [0, 1]);
  assert.ok(
    effects.every((effect) => effect.color === "#8ad596" && effect.ttl > 0.8),
  );
  for (let i = 0; i < 12; i++) g.advance(1 / 60, { x: -1 }, { x: 1 });
  for (const effect of effects) {
    const p = g.players[effect.followPlayer];
    assert.ok(
      Math.abs(effect.x - p.x) < 0.001 && Math.abs(effect.y - p.y) < 0.001,
    );
    assert.ok(effect.ttl > 0);
  }
  require("../public/dungeon-view.js");
  const stale = { ...effects[1], x: -100, y: -100 },
    p2 = g.players[1];
  assert.deepEqual(global.DungeonView.prototype.effectAnchor(stale, g), {
    x: p2.x * D.tileSize,
    y: p2.y * D.tileSize,
  });
});

test("enemy AI pursues, retreats at close range, telegraphs strikes and fires after its warning", () => {
  const melee = arena(create()),
    ranged = arena(create());
  const a = melee._spawn("skeleton", 23, 15),
    b = ranged._spawn("imp", 20, 15);
  a.cooldown = b.cooldown = 5;
  step(melee, 0.3);
  step(ranged, 0.3);
  assert.ok(a.x < 23, "sentry pursues");
  assert.ok(b.x > 20, "imp seeks room to shoot");
  b.cooldown = 0;
  ranged.step(1 / 60);
  assert.equal(b.attack.kind, "shot");
  assert.equal(ranged.projectiles.length, 0);
  step(ranged, 0.55);
  assert.ok(ranged.projectiles.some((p) => p.owner === "enemy"));
  const strike = arena(create());
  const e = strike._spawn("skeleton", 18.5, 15);
  e.cooldown = 0;
  strike.step(1 / 60);
  assert.equal(e.attack.kind, "strike");
  assert.ok(strike.hazards[0].warning);
  assert.equal(strike.p.hp, strike.p.maxHp);
  step(strike, 0.6);
  assert.ok(strike.p.hp < strike.p.maxHp);
});

test("each miniboss chooses distinct legal opening attacks and stronger enemies change phase", () => {
  const expected = {
    bone_captain: ["charge", "fan"],
    root_brute: ["quake", "spores"],
    prism_sentinel: ["prismfan", "cross"],
  };
  for (const [kind, kinds] of Object.entries(expected)) {
    const g = arena(create()),
      e = g._spawn(kind, 20, 8, { miniboss: true }),
      seen = [];
    for (let i = 0; i < 2; i++) {
      e.attack = null;
      g._windup(e);
      seen.push(e.attack.kind);
    }
    assert.deepEqual([...seen].sort(), [...kinds].sort());
    e.hp = e.maxHp * 0.4;
    e.attack = null;
    e.cooldown = 100;
    g.step(1 / 60);
    assert.equal(e.phase, 2);
  }
});

test("the three bosses have unique phase patterns, bounded summons, warning hazards and cleanup", () => {
  const expected = {
    cinder_king: ["fan", "charge", "meteors", "ring"],
    bloom_matriarch: ["roots", "spores", "summon", "quake"],
    archivist: ["prismfan", "cross", "orbits", "blink"],
  };
  for (const [kind, kinds] of Object.entries(expected)) {
    const g = arena(create()),
      e = g._spawn(kind, 20, 8, { boss: true }),
      seen = [];
    e.hp = e.maxHp * 0.25;
    e.cooldown = 100;
    g.step(1 / 60);
    assert.equal(e.phase, 3);
    for (let i = 0; i < 32; i++) {
      e.attack = null;
      g._windup(e);
      assert.ok(kinds.includes(e.attack.kind));
      assert.notEqual(e.attack.kind, seen.at(-1), "bosses do not immediately repeat an attack");
      seen.push(e.attack.kind);
      assert.ok(e.attack.timer >= 0.8);
      g._executeEnemy(e, e.attack);
    }
    assert.deepEqual([...new Set(seen)].sort(), [...kinds].sort());
    if (kind === "bloom_matriarch") {
      for (let i = 0; i < 10; i++) g._executeEnemy(e, { kind: "summon" });
      assert.equal(g.enemies.filter((e) => e.summon && e.hp > 0).length, 4);
    }
    assert.ok(g.hazards.length > 0);
    assert.ok(g.hazards.every((h) => h.warning && h.time >= 0.8));
    assert.ok(g.projectiles.length > 0);
    g._hitEnemy(e, 100000);
    assert.equal(
      g.hazards.some((h) => h.source === e.id),
      false,
    );
  }
  const g = arena(create()),
    e = g._spawn("cinder_king", 20, 8, { boss: true });
  g._hazard(e, g.p.x, g.p.y, 2, 0.5, 20, "meteor");
  e.stun = 1000;
  step(g, 0.4);
  assert.equal(g.p.hp, g.p.maxHp);
  step(g, 0.15);
  assert.ok(g.p.hp < g.p.maxHp);
});

test("rune inscription order solves the puzzle; errors reset it and a solved puzzle pays only once", () => {
  const g = create();
  g._enter("puzzle");
  const q = g.room.puzzle;
  interactAt(
    g,
    g.room.fixtures.find((f) => f.kind === "rune" && f.index !== q.order[0]),
  );
  assert.equal(q.progress, 0);
  assert.ok(
    g.room.fixtures.filter((f) => f.kind === "rune").every((f) => !f.lit),
  );
  solveRunes(g);
  assert.equal(q.solved, true);
  assert.equal(g.seals.puzzle, true);
  const coins = g.p.coins,
    chests = g.room.fixtures.filter((f) => f.kind === "chest").length;
  solveRunes(g);
  assert.equal(g.p.coins, coins);
  assert.equal(
    g.room.fixtures.filter((f) => f.kind === "chest").length,
    chests,
  );
});

test("both stone crates can be pushed onto the plates and reset from a bad position", () => {
  const g = create();
  floor(g, 1);
  g._enter("puzzle");
  const crates = g.room.fixtures.filter((f) => f.kind === "crate");
  Object.assign(g.p, { x: crates[0].x, y: crates[0].y + 1 });
  step(g, 0.3, { y: -1 });
  assert.ok(crates[0].y < crates[0].startY);
  interactAt(
    g,
    g.room.fixtures.find((f) => f.kind === "reset"),
  );
  assert.ok(crates.every((c) => c.x === c.startX && c.y === c.startY));
  solveCrates(g);
  assert.equal(g.room.puzzle.solved, true);
  assert.ok(
    g.room.fixtures.filter((f) => f.kind === "plate").every((p) => p.active),
  );
  assert.equal(g.seals.puzzle, true);
});

test("turning both mirrors traces the beam into the receiver and opens the puzzle seal", () => {
  const g = create();
  floor(g, 2);
  g._enter("puzzle");
  assert.equal(g.room.puzzle.solved, false);
  solveMirrors(g);
  assert.equal(g.room.puzzle.solved, true);
  assert.equal(g.seals.puzzle, true);
  assert.equal(g.room.fixtures.find((f) => f.kind === "receiver").active, true);
  assert.equal(g.room.puzzle.beam.length, 3);
  const last = g.room.puzzle.beam.at(-1);
  assert.deepEqual([last.x2, last.y2], [27, 6]);
});

test("both seals gate the boss, combat gates exits, and all three guardian stairs lead to one final reward", () => {
  const g = create();
  assert.equal(g.advanceFloor(), false);
  for (let index = 0; index < 3; index++) {
    assert.equal(g.floorIndex, index);
    g._enter("hall");
    assert.ok(g.room.exits.every((e) => e.combatLocked));
    const gateRoom = g.rooms.find((room) => room.exits.some((e) => e.to === "boss"));
    const gate = gateRoom.exits.find((e) => e.to === "boss");
    assert.equal(gate.locked, true);
    defeat(g);
    assert.ok(g.room.exits.every((e) => !e.combatLocked));
    solve(g);
    assert.equal(
      gate.locked,
      true,
    );
    g._enter("miniboss");
    defeat(g);
    assert.equal(g.seals.miniboss, true);
    g._enter(gateRoom.id);
    defeat(g);
    const exit = g.room.exits.find((e) => e.to === "boss");
    assert.equal(exit.locked, false);
    g._transitionCooldown = 0;
    interactAt(g, exit);
    assert.equal(g.room.type, "boss");
    assert.equal(g.advanceFloor(), false);
    defeat(g);
    const stairs = g.room.fixtures.find((f) => f.kind === "stairs");
    assert.ok(stairs);
    interactAt(g, stairs);
  }
  assert.equal(g.status, "won");
  assert.equal(g.profile.stats.runs, 1);
  assert.equal(g.profile.stats.wins, 1);
  assert.equal(g.profile.stats.bestFloor, 3);
  assert.ok(g.profile.embers >= 65);
  const paid = JSON.stringify(g.profile);
  g._finish(true);
  g._finish(false);
  g.step(1);
  assert.equal(JSON.stringify(g.profile), paid);
  const restored = C.Game.restore(g.save());
  assert.ok(restored);
  restored._finish(true);
  assert.equal(JSON.stringify(restored.profile), paid);
});

test("chests and automatic loot pay once, gear changes stats and merchant purchases are atomic", () => {
  const g = create();
  g._enter("treasure");
  const chest = g.room.fixtures.find((f) => f.kind === "chest");
  interactAt(g, chest);
  const coins = g.p.coins,
    drop = g.drops.find((d) => d.kind === "item");
  assert.equal(g.interact(), false);
  assert.equal(g.p.coins, coins);
  Object.assign(g.p, { x: drop.x, y: drop.y });
  g.step(1 / 60);
  const size = g.p.inventory.length;
  g.step(1 / 60);
  assert.equal(g.p.inventory.length, size);
  const armor = g.makeItem("armor", "dusk_plate", "rare", 1),
    weapon = g.makeItem("weapon", "frost_staff", "epic", 2);
  g.p.inventory.push(armor, weapon);
  const maxHp = g.p.maxHp;
  assert.equal(g.equip(armor.id), true);
  assert.ok(g.p.maxHp > maxHp && g.stats.defense > 0.06);
  assert.equal(g.equip(weapon.id), true);
  assert.equal(g.p.weaponId, "frost_staff");
  assert.equal(g.equip("absent"), false);
  assert.equal(g.buy(0), false);
  g._enter("merchant");
  const offer = g.room.offers[0];
  g.p.coins = offer.price - 1;
  assert.equal(g.buy(offer.id), false);
  assert.equal(offer.sold, false);
  g.p.coins = offer.price;
  assert.equal(g.buy(offer.id), true);
  assert.equal(g.p.coins, 0);
  assert.equal(g.buy(offer.id), false);
  const potion = g.room.offers.find((o) => o.kind === "potion");
  g.p.potions = g.p.maxPotions;
  g.p.coins = 1000;
  assert.equal(g.buy(potion.id), false);
  assert.equal(g.p.coins, 1000);
});

test("death rewards settle once and permanent upgrades are sanitized, capped and applied to new runs", () => {
  const g = arena(create());
  g.kills = 4;
  g._hurt(100000);
  assert.equal(g.status, "dead");
  const paid = g.profile.embers;
  g._finish(false);
  g._hurt(100000);
  assert.equal(g.profile.embers, paid);
  assert.equal(g.profile.stats.runs, 1);
  const p = C.profile({
    embers: 10000000000,
    selectedClass: "invalid",
    upgrades: { vitality: 99, force: -2 },
    stats: { kills: -5 },
  });
  assert.equal(p.upgrades.vitality, D.upgrades.vitality.max);
  assert.equal(p.upgrades.force, 0);
  assert.equal(p.stats.kills, 0);
  assert.equal(p.embers, 1000000000);
  assert.equal(p.selectedClass, "knight");
  assert.equal(C.purchaseUpgrade(p, "vitality"), null);
  assert.equal(C.purchaseUpgrade(p, "invalid"), null);
  const next = C.purchaseUpgrade(p, "force");
  assert.equal(next.upgrades.force, 1);
  assert.equal(p.upgrades.force, 0, "purchase returns a new profile");
  assert.equal(next.embers, p.embers - D.upgradeCost("force", 0));
  assert.equal(
    create("knight", 41, next).p.maxHp,
    D.classes.knight.hp + D.upgrades.vitality.max * 8,
  );
  for (const raw of [null, "null", "invalid json", "[]", 42])
    assert.doesNotThrow(() => C.profile(raw));
});

test("active runs restore gear, cleared rooms, puzzle progress, shop state, RNG and a safe combat grace period", () => {
  const g = create("rogue");
  solve(g);
  g._enter("merchant");
  g.p.coins = 1000;
  g.buy(0);
  g._enter("hall");
  g._windup(g.enemies[0]);
  const raw = g.save(),
    restored = C.Game.restore(JSON.stringify(raw));
  assert.ok(restored);
  assert.equal(restored.classId, g.classId);
  assert.deepEqual(restored.p.inventory, g.p.inventory);
  assert.deepEqual(restored.p.equipped, g.p.equipped);
  assert.deepEqual(restored.seals, g.seals);
  assert.deepEqual(
    restored.rooms.find((r) => r.id === "merchant").offers,
    g.rooms.find((r) => r.id === "merchant").offers,
  );
  assert.equal(
    restored.rooms.find((r) => r.id === "puzzle").puzzle.solved,
    true,
  );
  assert.ok(restored.p.iframes > 0.5);
  assert.ok(restored.enemies.every((e) => !e.attack && e.cooldown >= 0.75));
  assert.equal(restored.hazards.length, 0);
  assert.equal(restored.projectiles.length, 0);
  assert.equal(restored.random(), g.random());
  const enemyCount = restored.enemies.length;
  restored._enter("entrance");
  restored._enter("hall");
  assert.equal(
    restored.enemies.length,
    enemyCount,
    "returning to a saved room does not respawn it",
  );
  assert.equal(C.Game.restore("not json"), null);
  assert.equal(C.Game.restore({ version: 999 }), null);
  const bad = g.save();
  bad.rooms[0].tiles[0] = [];
  assert.equal(C.Game.restore(bad), null);
});

test("corrupted run values are rejected or normalized before they can enter the simulation", () => {
  const g = create();
  for (const mutate of [
    (raw) => {
      raw.floorIndex = 0.5;
    },
    (raw) => {
      raw.p.hp = -100;
      raw.p.coins = -100;
      raw.p.stamina = -1;
      raw.p.potions = 1000000;
    },
    (raw) => {
      raw.p.inventory[0].multiplier = 1000000;
    },
    (raw) => {
      raw.p.x = -1000000;
      raw.p.y = null;
    },
  ]) {
    const raw = g.save();
    mutate(raw);
    const restored = C.Game.restore(raw);
    if (!restored) continue;
    assert.ok(Number.isInteger(restored.floorIndex));
    assert.ok(
      Number.isFinite(restored.p.hp) &&
        restored.p.hp >= 0 &&
        restored.p.hp <= restored.p.maxHp,
    );
    assert.ok(Number.isFinite(restored.p.coins) && restored.p.coins >= 0);
    assert.ok(
      Number.isFinite(restored.p.stamina) &&
        restored.p.stamina >= 0 &&
        restored.p.stamina <= restored.p.maxStamina,
    );
    assert.ok(
      restored.p.potions >= 0 && restored.p.potions <= restored.p.maxPotions,
    );
    assert.ok(restored.p.inventory.every((item) => item.multiplier < 10));
    assert.ok(restored._walkable(restored.p.x, restored.p.y, 0.32));
    assert.doesNotThrow(() => restored.step(1 / 60));
  }
});

test("same-keyboard partners move, attack and spend supplies independently without friendly fire", () => {
  const g = arena(
    new C.Game(C.profile(), "knight", 41, { coop: true, class2: "rogue" }),
  );
  assert.equal(g.players.length, 2);
  assert.equal(g.players[0], g.p);
  const [a, b] = g.players;
  assert.equal(a.classId, "knight");
  assert.equal(b.classId, "rogue");
  assert.notEqual(a.inventory[0].id, b.inventory[0].id);
  Object.assign(a, { x: 12, y: 14, iframes: 0 });
  Object.assign(b, { x: 22, y: 14, iframes: 0 });
  g.advance(
    1 / 60,
    { x: 1, aimX: 25, aimY: 14, attack: true },
    { x: -1, aimX: 10, aimY: 14, attack: true },
  );
  assert.ok(a.x > 12 && b.x < 22);
  assert.ok(a.attackCooldown > 0 && b.attackCooldown > 0);
  a.hp -= 20;
  b.hp -= 20;
  const count = a.potions;
  assert.equal(g.usePotion(1), true);
  assert.equal(a.potions, count);
  assert.equal(b.potions, count - 1);
  const gear = g.makeItem("weapon", "frost_staff", "rare", 1);
  b.inventory.push(gear);
  assert.equal(g.equip(gear.id, 1), true);
  assert.equal(b.weaponId, "frost_staff");
  assert.equal(a.weaponId, "iron_sword");
  assert.equal(
    g.p,
    a,
    "indexed actions must restore the primary player context",
  );
  Object.assign(a, { x: 17, y: 15, attackCooldown: 0 });
  Object.assign(b, { x: 18, y: 15, attackCooldown: 0 });
  const health = [a.hp, b.hp];
  g.advance(
    1 / 60,
    { attack: true, aimX: 25, aimY: 15 },
    { attack: true, aimX: 10, aimY: 15 },
  );
  step(g, 0.3);
  assert.deepEqual([a.hp, b.hp], health);
});

test("enemy targeting and enemy projectiles reach the nearest living partner", () => {
  const g = arena(
      new C.Game(C.profile(), "knight", 41, { coop: true, class2: "arcanist" }),
    ),
    [a, b] = g.players;
  Object.assign(a, { x: 10, y: 15, iframes: 0 });
  Object.assign(b, { x: 22, y: 14, iframes: 0 });
  const enemy = g._spawn("imp", 23, 15);
  enemy.cooldown = 10;
  g.advance(1 / 60, {}, {});
  assert.ok(Math.abs(enemy.facing - Math.atan2(-1, -1)) < 0.02);
  const hp = [a.hp, b.hp];
  g._projectile(b.x - 1, b.y, 0, 10, "enemy", "ember", 15, 1);
  g.advance(0.15, {}, {});
  assert.equal(a.hp, hp[0]);
  assert.ok(b.hp < hp[1]);
  g._hurt(100000, undefined, undefined, 1);
  // The hit above may be protected by the projectile's invulnerability frames.
  b.iframes = 0;
  g._hurt(100000, undefined, undefined, 1);
  enemy.cooldown = 10;
  enemy.attack = null;
  g.advance(1 / 60, {}, {});
  assert.ok(
    Math.abs(enemy.facing - Math.atan2(a.y - enemy.y, a.x - enemy.x)) < 0.1,
  );
});

test("a downed partner cannot act and revives after three seconds beside a living ally without costing health", () => {
  const g = arena(
      new C.Game(C.profile(), "knight", 41, { coop: true, class2: "rogue" }),
    ),
    [a, b] = g.players;
  Object.assign(a, { x: 12, y: 15, iframes: 0 });
  Object.assign(b, { x: 13, y: 15, iframes: 0 });
  g._hurt(100000, undefined, undefined, 1);
  assert.equal(b.hp, 0);
  assert.equal(b.downed, true);
  assert.equal(g.status, "active");
  const position = [b.x, b.y],
    potions = b.potions;
  g.advance(1 / 60, {}, { x: 1, attack: true, dodge: true, skill: true });
  assert.deepEqual([b.x, b.y], position);
  assert.equal(b.attackCooldown, 0);
  assert.equal(b.skillCooldown, 0);
  assert.equal(b.dodgeTime, 0);
  assert.equal(g.usePotion(1), false);
  assert.equal(b.potions, potions);
  a.x = 25;
  for (let frame = 0; frame < 240; frame++) g.advance(1 / 60, {}, {});
  assert.equal(b.downed, true, "a distant ally cannot revive the body");
  a.x = 12;
  a.hp = 1;
  const hp = a.hp;
  g.interact(0);
  assert.equal(b.downed, true, "interact does not instantly revive");
  for (let frame = 0; frame < 120; frame++) g.advance(1 / 60, {}, {});
  assert.equal(b.downed, true, "standing nearby for two seconds is insufficient");
  a.x = 25;
  g.advance(1 / 60, {}, {});
  a.x = 12;
  for (let frame = 0; frame < 120; frame++) g.advance(1 / 60, {}, {});
  assert.equal(b.downed, true, "leaving the circle resets progress");
  for (let frame = 0; frame < 65; frame++) g.advance(1 / 60, {}, {});
  assert.equal(b.downed, false);
  assert.ok(Math.abs(b.hp - b.maxHp * 0.35) <= 1);
  assert.equal(a.hp, hp, "even a one-health survivor can complete a free revive");
  const paid = a.hp;
  assert.equal(g.interact(0), false);
  assert.equal(a.hp, paid);
  for (let index = 0; index < 2; index++) {
    g.players[index].iframes = 0;
    g._hurt(100000, undefined, undefined, index);
  }
  assert.equal(g.status, "dead");
  assert.equal(g.profile.stats.runs, 1);
  const embers = g.profile.embers;
  g._finish(false);
  g._finish(true);
  assert.equal(g.profile.embers, embers);
});

test("cooperative saves preserve both classes, separate gear and a downed partner", () => {
  const g = new C.Game(C.profile(), "arcanist", 91, {
      coop: true,
      class2: "rogue",
    }),
    b = g.players[1];
  const gear = g.makeItem("armor", "dusk_plate", "rare", 1);
  b.inventory.push(gear);
  g.equip(gear.id, 1);
  b.coins = 77;
  b.potions = 1;
  b.iframes = 0;
  g._hurt(100000, undefined, undefined, 1);
  const restored = C.Game.restore(JSON.stringify(g.save()));
  assert.ok(restored);
  assert.equal(restored.players.length, 2);
  assert.equal(restored.p, restored.players[0]);
  assert.deepEqual(
    restored.players.map((p) => p.classId),
    ["arcanist", "rogue"],
  );
  assert.deepEqual(restored.players[1].inventory, b.inventory);
  assert.deepEqual(restored.players[1].equipped, b.equipped);
  assert.equal(restored.players[1].coins, 77);
  assert.equal(restored.players[1].potions, 1);
  assert.equal(restored.players[1].downed, true);
  assert.equal(restored.players[1].hp, 0);
  restored.advance(1 / 60, {}, { x: 1, skill: true });
  assert.equal(restored.players[1].hp, 0);
  const raw = g.save();
  raw.players[1].hp = -100;
  const invalid = C.Game.restore(raw);
  assert.ok(!invalid || invalid.players[1].hp >= 0);
});

test("a released active v2 arena continues its current opponents and gear before entering endless cycles", () => {
  const released = () => {
    const raw = require("./finite-arena-v2.cjs")();
    raw.rooms.find((room) => room.id === raw.roomId).enemies.find((enemy) => enemy.hp > 0).hp -= 20;
    raw.players[0].hp = 42;
    raw.players[0].coins = 97;
    return raw;
  };
  const make = () => C.Game.restore(released()),
    a = make(),
    b = make(),
    seen = [];
  const original = released();
  assert.equal(a.mode, "arena");
  assert.equal(a.arena.version, 3);
  assert.equal(a.arena.wave, original.arena.wave);
  assert.deepEqual(a.arena.order, original.arena.order);
  assert.equal(a.arena.bossKind, original.arena.bossKind);
  assert.deepEqual(a.p.inventory, original.players[0].inventory);
  assert.equal(a.p.hp, 42); assert.equal(a.p.coins, 97);
  assert.equal(a.enemies.find((enemy) => enemy.hp > 0).hp, original.rooms.find((room) => room.id === original.roomId).enemies.find((enemy) => enemy.hp > 0).hp);
  const variants = new Set(
    Array.from({ length: 8 }, (_, seed) => {
      const game = new C.Game(C.profile(), "knight", seed + 1, {
        mode: "arena",
      });
      return JSON.stringify([
        game.enemies.find((e) => e.boss || e.miniboss)?.kind,
        game.arena.modifier,
      ]);
    }),
  );
  assert.ok(
    variants.size > 1,
    "changing the seed changes arena opponents or modifiers",
  );
  assert.equal(a.nextArenaBoss(), false);
  const limit = a.arena.limit;
  assert.ok(limit >= 3 && limit <= 6);
  for (let wave = 0; wave < limit; wave++) {
    assert.equal(a.status, "active");
    assert.equal(a.arena.waiting, false);
    const boss = a.enemies.find((e) => e.boss || e.miniboss),
      other = b.enemies.find((e) => e.boss || e.miniboss);
    assert.ok(boss && other);
    assert.equal(boss.kind, other.kind);
    assert.deepEqual(a.arena.modifier, b.arena.modifier);
    seen.push(boss.kind);
    assert.equal(a.nextArenaBoss(), false);
    defeat(a);
    defeat(b);
    {
      assert.equal(a.status, "active");
      assert.equal(a.arena.waiting, true);
      const restored = C.Game.restore(a.save());
      assert.ok(restored);
      assert.equal(restored.mode, "arena");
      assert.deepEqual(restored.arena, a.arena);
      const gear = a.p.equipped.weapon,
        level = a.p.level;
      assert.equal(a.nextArenaBoss(), true);
      assert.equal(b.nextArenaBoss(), true);
      assert.equal(a.p.equipped.weapon, gear);
      assert.ok(a.p.level >= level);
      assert.equal(a.hazards.length, 0);
      assert.equal(a.projectiles.length, 0);
    }
  }
  assert.ok(new Set(seen).size >= 3);
  assert.equal(a.status, "active");
  assert.equal(a.profile.stats.wins, 0);
  assert.equal(a.profile.stats.runs, 0);
  assert.equal(a.arena.cycle, 2);
  assert.equal(a.arena.round, 1);
  assert.equal(a.arena.wave, limit + 1);
  assert.equal(a.profile.stats.bestFloor, limit);
});

test("arena round transitions keep a downed ally down and restore an active boss without respawning it", () => {
  const g = new C.Game(C.profile(), "knight", 52, {
    mode: "arena",
    coop: true,
    class2: "arcanist",
  });
  const boss = g.enemies.find((e) => e.boss || e.miniboss);
  g._hitEnemy(boss, 20);
  const restored = C.Game.restore(g.save());
  assert.ok(restored);
  assert.equal(restored.mode, "arena");
  assert.equal(restored.players.length, 2);
  assert.equal(restored.enemies.filter((e) => e.boss || e.miniboss).length, 1);
  assert.equal(restored.enemies.find((e) => e.boss || e.miniboss).hp, boss.hp);
  g.players[1].iframes = 0;
  g._hurt(100000, undefined, undefined, 1);
  defeat(g);
  assert.equal(g.nextArenaBoss(), true);
  assert.equal(g.players[1].downed, true);
  assert.equal(g.players[1].hp, 0);
});

test("arena modifiers alter health, phase thresholds, movement, root warnings and projectile patterns", () => {
  const g = new C.Game(C.profile(), "knight", 12, {
    mode: "arena",
    coop: true,
    class2: "rogue",
  });
  g.enemies = g.room.enemies = [];
  g.arena.modifier = "stormbound";
  const baseHealth = g._spawn("cinder_king", 20, 8, { boss: true }).maxHp;
  g.enemies = g.room.enemies = [];
  g.arena.modifier = "unyielding";
  const boss = g._spawn("cinder_king", 20, 8, { boss: true });
  assert.equal(boss.maxHp, Math.round(baseHealth * 1.25));
  boss.hp = boss.maxHp * 0.4;
  boss.cooldown = 100;
  g.advance(1 / 60, {}, {});
  assert.equal(boss.phase, 3);
  g.arena.modifier = "overgrown";
  g.hazards = [];
  boss.cycle = 0;
  g._windup(boss);
  const roots = g.hazards.filter((h) => h.kind === "root");
  assert.equal(roots.length, 2);
  for (const p of g.players)
    assert.ok(roots.some((h) => Math.hypot(h.x - p.x, h.y - p.y) < 0.01));
  g.arena.modifier = "stormbound";
  g.projectiles = [];
  g._executeEnemy(boss, { kind: "charge", angle: 0 });
  assert.equal(g.projectiles.filter((p) => p.kind === "crystal").length, 3);
  const a = new C.Game(C.profile(), "knight", 8, { mode: "arena" }),
    b = new C.Game(C.profile(), "knight", 8, { mode: "arena" });
  a.arena.modifier = "relentless";
  b.arena.modifier = "stormbound";
  const enemyA = a.enemies.find((e) => e.boss || e.miniboss),
    enemyB = b.enemies.find((e) => e.boss || e.miniboss);
  a.cinematic = b.cinematic = null;
  enemyA.cooldown = enemyB.cooldown = 100;
  const start = { x: enemyA.x, y: enemyA.y };
  a.advance(0.1);
  b.advance(0.1);
  assert.ok(
    Math.hypot(enemyA.x - start.x, enemyA.y - start.y) >
      Math.hypot(enemyB.x - start.x, enemyB.y - start.y) * 1.1,
  );
  assert.ok(100 - enemyA.cooldown > (100 - enemyB.cooldown) * 1.2);
});

test("story decisions have distinct party-wide effects, exclude the alternative and survive saves", () => {
  const g = new C.Game(C.profile(), "knight", 41, {
      coop: true,
      class2: "rogue",
    }),
    health = g.players.map((p) => p.maxHp);
  assert.equal(g.chooseStory("rescue"), true);
  assert.deepEqual(
    g.players.map((p) => p.maxHp),
    health.map((hp) => hp + 12),
  );
  assert.equal(g.chooseStory("rescue"), false);
  assert.equal(g.chooseStory("focus"), false);
  const coins = g.players.map((p) => p.coins),
    potions = g.players.map((p) => p.potions);
  assert.equal(g.chooseStory("supplies"), true);
  assert.deepEqual(
    g.players.map((p) => p.coins),
    coins.map((n) => n + 25),
  );
  assert.deepEqual(
    g.players.map((p) => p.potions),
    potions.map((n) => n + 1),
  );
  assert.equal(g.chooseStory("cursed"), false);
  assert.equal(g.chooseStory("unknown"), false);
  const saved = C.Game.restore(g.save());
  assert.ok(saved);
  assert.deepEqual(saved.story, g.story);
  assert.deepEqual(
    saved.players.map((p) => p.maxHp),
    g.players.map((p) => p.maxHp),
  );
  assert.equal(saved.chooseStory("focus"), false);
  const aggressive = create(),
    base = aggressive.stats.damage;
  assert.equal(aggressive.chooseStory("focus"), true);
  assert.ok(aggressive.stats.damage >= base * 1.14);
  assert.equal(aggressive.chooseStory("cursed"), true);
  aggressive._enter("hall");
  assert.ok(aggressive.enemies.every((e) => e.maxHp > D.enemies[e.kind].hp));
});

test("story scenes reveal before accepting a choice, finish once and preserve their viewed chapters", () => {
  const g = create();
  let count = 0,
    selected;
  const scene = new Story(g, "awakening", (choice) => {
    count++;
    selected = choice.id;
  });
  assert.equal(scene.ready, false);
  assert.equal(scene.choose(0), false);
  scene.step(100);
  assert.ok(
    scene.time <= 0.1,
    "a delayed frame must not skip the entire animation",
  );
  assert.equal(scene.ready, false);
  scene.reveal();
  assert.equal(scene.ready, true);
  assert.equal(scene.line.text, scene.line.full);
  assert.equal(scene.choose(99), false);
  assert.equal(scene.choose(0), true);
  assert.equal(selected, "rescue");
  assert.equal(count, 1);
  assert.equal(scene.choose(1), false);
  assert.equal(count, 1);
  assert.equal(g.story.choices.oath, "rescue");
  assert.equal(g.story.seen.filter((id) => id === "awakening").length, 1);
  const restored = C.Game.restore(g.save());
  assert.ok(restored);
  assert.deepEqual(restored.story, g.story);
  const archive = new Story(restored, "archive", () => count++),
    choices = JSON.stringify(restored.story.choices);
  archive.reveal();
  assert.equal(archive.choose(0), true);
  assert.equal(JSON.stringify(restored.story.choices), choices);
  assert.equal(count, 2);
});

test("later dialogue and the ending reflect the scout decision and the cursed bargain", () => {
  const rescued = create(),
    focused = create();
  rescued.chooseStory("rescue");
  rescued.chooseStory("cursed");
  focused.chooseStory("focus");
  focused.chooseStory("supplies");
  const a = new Story(rescued, "archive"),
    b = new Story(focused, "archive");
  for (let i = 0; i < 42; i++) {
    a.step(0.1);
    b.step(0.1);
  }
  assert.match(a.line.full, /scout is still with us/);
  assert.doesNotMatch(b.line.full, /scout is still with us/);
  const good = new Story(rescued, "ending"),
    solemn = new Story(focused, "ending");
  good.reveal();
  solemn.reveal();
  assert.match(good.line.full, /scout returned/);
  assert.match(good.line.full, /something began to stir/);
  assert.match(solemn.line.full, /empty seat/);
  assert.doesNotMatch(solemn.line.full, /something began to stir/);
});

function miniView() {
  const context = {};
  for (const name of [
    "arc",
    "beginPath",
    "fill",
    "fillRect",
    "fillText",
    "lineTo",
    "moveTo",
    "restore",
    "save",
    "scale",
    "setLineDash",
    "setTransform",
    "stroke",
    "strokeRect",
    "translate",
  ])
    context[name] = () => {};
  return {
    c: context,
    canvas: { width: 720, height: 450 },
    sprite() {},
    anim(prefix) {
      return prefix;
    },
  };
}
function miniStep(g, seconds, inputs = []) {
  for (let i = 0; i < Math.ceil(seconds * 60); i++) g.step(1 / 60, inputs);
}

test("all camp games start and draw without a DOM, with independent bounded movement and edge-triggered dodges", () => {
  const view = miniView(),
    g = new Minigames(view);
  assert.deepEqual(
    g.games.slice(0, 3).map((game) => game.id),
    ["ember-dodge", "crystal-relay", "rune-echo"],
  );
  for (const game of g.games) {
    g.start(game.id, true);
    assert.equal(g.status, "active");
    assert.equal(g.players.length, 2);
    assert.doesNotThrow(() => g.draw(1 / 60));
  }
  g.start("ember-dodge", true);
  g.nextHazard = g.nextBolt = Infinity;
  const [a, b] = g.players,
    start = [a.x, b.x];
  g.step(1 / 60, [{ x: 1 }, { x: -1 }]);
  assert.ok(a.x > start[0] && b.x < start[1]);
  miniStep(g, 2, [
    { x: -1, y: -1 },
    { x: 1, y: 1 },
  ]);
  for (const p of g.players) {
    assert.ok(p.x >= g.bounds.left && p.x <= g.bounds.right);
    assert.ok(p.y >= g.bounds.top && p.y <= g.bounds.bottom);
  }
  g.step(1 / 60, [{ x: 1, dodge: true }]);
  assert.ok(a.dash > 0);
  miniStep(g, 1.2, [{ dodge: true }]);
  assert.equal(
    a.dash,
    0,
    "holding the button cannot repeatedly trigger a dodge",
  );
  g.step(1 / 60, [{}]);
  g.step(1 / 60, [{ dodge: true }]);
  assert.ok(a.dash > 0);
  const elapsed = g.time;
  g.step(100, []);
  assert.ok(g.time - elapsed <= 0.250001);
});

test("Ember Dodge warns before damage, respects dodge immunity and finishes once if either hero survives", () => {
  let finishes = 0;
  const g = new Minigames(miniView(), () => finishes++).start(
      "ember-dodge",
      true,
    ),
    [a, b] = g.players;
  g.nextHazard = g.nextBolt = Infinity;
  a.invulnerable = b.invulnerable = 0;
  g.hazards.push({
    x: a.x,
    y: a.y,
    age: 0,
    delay: 0.3,
    duration: 0.3,
    radius: 10,
  });
  g.step(0.25);
  assert.equal(a.hp, 3);
  g.step(0.1);
  assert.equal(a.hp, 2);
  assert.equal(b.hp, 3);
  g.step(0.1);
  assert.equal(
    a.hp,
    2,
    "one eruption cannot consume every life during invulnerability",
  );
  a.invulnerable = 0;
  a.dash = 0.1;
  assert.equal(g.hurt(a), false);
  a.hp = 0;
  a.dash = 0;
  g.hazards = [];
  miniStep(g, g.duration - g.time);
  assert.equal(g.status, "won");
  assert.equal(finishes, 1);
  const score = g.score;
  g.step(1);
  g.finish(false, "duplicate", "");
  assert.equal(g.score, score);
  assert.equal(finishes, 1);
  const lost = new Minigames(miniView()).start("ember-dodge", true);
  lost.players.forEach((p) => {
    p.hp = 0;
  });
  lost.step(1 / 60);
  assert.equal(lost.status, "lost");
});

test("Crystal Relay caps carrying, banks only at camp, drops recoverable crystals and requires a nearby ally to revive a runner", () => {
  const g = new Minigames(miniView()).start("crystal-relay", true),
    [a, b] = g.players;
  g.crystals = Array.from({ length: 4 }, () => ({
    x: 100,
    y: 150,
    readyAt: 0,
    phase: 0,
  }));
  Object.assign(a, { x: 100, y: 150, invulnerable: 100 });
  Object.assign(b, { x: 100, y: 150, invulnerable: 100 });
  g.step(1 / 60);
  assert.equal(a.carry, 3);
  assert.equal(b.carry, 1, "partners cannot collect the same crystal twice");
  assert.equal(g.banked, 0);
  Object.assign(a, { x: g.camp.x, y: g.camp.y });
  g.step(1 / 60);
  assert.equal(g.banked, 3);
  assert.equal(a.carry, 0);
  g.step(1 / 60);
  assert.equal(g.banked, 3);
  b.invulnerable = 0;
  assert.equal(g.hurt(b, true), true);
  assert.equal(b.carry, 0);
  assert.equal(g.spills, 1);
  assert.ok(
    g.crystals.some(
      (q) =>
        !q.respawnPending &&
        q.readyAt > g.time &&
        Math.hypot(q.x - b.x, q.y - b.y) < 25,
    ),
  );
  for (let i = 0; i < 2; i++) {
    b.invulnerable = 0;
    g.hurt(b, true);
  }
  assert.equal(b.hp, 0);
  Object.assign(a, { x: g.bounds.right, y: g.bounds.bottom });
  miniStep(g, 3.2);
  assert.equal(b.hp, 0, "a fallen runner does not respawn alone");
  Object.assign(a, { x: b.x + 20, y: b.y });
  miniStep(g, 2.1);
  assert.equal(b.hp, 0, "reviving takes three continuous seconds");
  miniStep(g, 1);
  assert.equal(g.status, "active");
  assert.ok(b.hp > 0);
  assert.ok(Math.hypot(b.x - a.x, b.y - a.y) < 40);
});

test("Crystal Relay wins at the solo or cooperative delivery quota and loses if time expires", () => {
  for (const coop of [false, true]) {
    let finishes = 0;
    const g = new Minigames(miniView(), () => finishes++).start(
        "crystal-relay",
        coop,
      ),
      p = g.players[0];
    p.invulnerable = 100;
    assert.equal(g.goal, coop ? 28 : 18);
    for (let delivery = 0; delivery < Math.ceil(g.goal / 3); delivery++) {
      g.crystals = Array.from({ length: 3 }, () => ({
        x: 100,
        y: 150,
        readyAt: 0,
        phase: 0,
      }));
      Object.assign(p, { x: 100, y: 150 });
      g.step(1 / 60);
      Object.assign(p, { x: g.camp.x, y: g.camp.y });
      g.step(1 / 60);
    }
    assert.equal(g.status, "won");
    assert.ok(g.banked >= g.goal && g.result.score > 0);
    assert.equal(finishes, 1);
    g.step(1);
    g.finish(true, "duplicate", "");
    assert.equal(finishes, 1);
  }
  const lost = new Minigames(miniView()).start("crystal-relay", false);
  lost.players[0].invulnerable = 100;
  miniStep(lost, 60);
  assert.equal(lost.status, "lost");
  assert.equal(lost.result.banked, 0);
});

test("Rune Echo resets mistakes, accepts one edge per frame and lets both heroes complete three sequences", () => {
  const g = new Minigames(miniView()).start("rune-echo", true);
  const awaitInput = () => {
    for (let i = 0; i < 40 && g.phase !== "input"; i++) g.step(0.25, []);
    assert.equal(g.phase, "input");
  };
  g.step(1 / 60, [{ attack: true }]);
  assert.equal(
    g.sequenceIndex,
    0,
    "confirming while the runes play does not answer them",
  );
  awaitInput();
  const wrong = g.runes[(g.sequence[0] + 1) % g.runes.length];
  Object.assign(g.players[0], { x: wrong.x, y: wrong.y });
  g.step(1 / 60, []);
  g.step(1 / 60, [{ attack: true }]);
  assert.equal(g.phase, "retry");
  assert.equal(g.mistakes, 1);
  awaitInput();
  const first = g.runes[g.sequence[0]];
  for (const p of g.players) Object.assign(p, { x: first.x, y: first.y });
  g.step(1 / 60, []);
  g.step(1 / 60, [{ attack: true }, { attack: true }]);
  assert.equal(g.sequenceIndex, 1);
  g.step(0.25, [{ attack: true }, { attack: true }]);
  assert.equal(
    g.sequenceIndex,
    1,
    "held or simultaneous confirmations do not skip symbols",
  );
  while (g.completed < 3) {
    awaitInput();
    for (let index = g.sequenceIndex; index < g.sequence.length; index++) {
      const playerIndex = index % 2,
        rune = g.runes[g.sequence[index]],
        inputs = [{}, {}];
      Object.assign(g.players[playerIndex], { x: rune.x, y: rune.y });
      g.step(1 / 60, []);
      inputs[playerIndex] = { interact: true };
      g.step(1 / 60, inputs);
    }
    assert.equal(g.phase, "success");
  }
  miniStep(g, g.duration - g.time);
  assert.equal(g.status, "won");
  assert.equal(g.result.rounds, 3);
  assert.ok(g.result.score > 0);
  const lost = new Minigames(miniView()).start("rune-echo", false);
  miniStep(lost, 60);
  assert.equal(lost.status, "lost");
});
