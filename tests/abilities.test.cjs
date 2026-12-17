"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), C = require("../public/dungeon-core.js"), D = require("../public/dungeon-data.js");
function create(classId = "knight", party) {
  const g = new C.Game(C.profile(), classId, 41, { party: party || [{ classId, controller: "human" }] });
  Object.assign(g.room, { type: "entrance", cleared: true, exits: [], fixtures: [], terrain: [] });
  g.room.tiles = Array.from({ length: g.room.h }, (_, y) => Array.from({ length: g.room.w }, (_, x) => x === 0 || y === 0 || x === g.room.w - 1 || y === g.room.h - 1 ? 1 : 0));
  g.enemies = g.room.enemies = []; g.drops = g.room.drops = []; g.projectiles = []; g.hazards = [];
  g.players.forEach((p, i) => Object.assign(p, { x: 17 + i * 2, y: 15, facing: 0, iframes: 0 }));
  return g;
}
function equip(g, weaponId, index = 0) { const item = g.makeItem("weapon", weaponId, "common", 1); g.players[index].inventory.push(item); assert.equal(g.equip(item.id, index), true); return item; }
function enemy(g, x = 19, y = 15, options) { const e = g._spawn("guardian", x, y, options); Object.assign(e, { hp: 2000, maxHp: 2000, stun: 1000, cooldown: 1000 }); return e; }
function step(g, seconds, inputs = {}) { for (let i = 0; i < Math.ceil(seconds * 60); i++) g.advance(1 / 60, inputs); }

test("Q follows the equipped weapon for every class while innate bonuses and the cooldown remain", () => {
  for (const [id, ability] of Object.entries(D.weaponAbilities)) {
    assert.ok(D.weapons[id]); assert.equal(ability.weaponId, id); assert.ok(ability.description);
  }
  for (const classId of Object.keys(D.classes)) {
    const g = create(classId), stats = { ...g.stats };
    equip(g, "ember_wand");
    assert.equal(g.ability().weaponId, "ember_wand"); assert.equal(g.ability().kind, "homing_prism");
    assert.equal(g._skill(), true); assert.ok(g.abilities.some((ability) => ability.kind === "homing_prism"));
    const cooldown = g.p.skillCooldown;
    equip(g, "frost_blade");
    assert.equal(g.ability().kind, "frost_nova"); assert.equal(g._skill(), false);
    assert.equal(g.p.skillCooldown, cooldown); assert.equal(g.p.abilityCooldown, cooldown);
    assert.equal(g.stats.defense, stats.defense); assert.equal(g.stats.damage, stats.damage); assert.equal(g.stats.crit, stats.crit);
    if (classId === "knight") assert.equal(g.stats.defense, .06);
    if (classId === "arcanist") assert.ok(Math.abs(g.stats.damage - 1.14) < 1e-9);
    if (classId === "rogue") assert.equal(g.stats.crit, .11);
  }
});

test("Iron Charge keeps its full active time after a hit or a blocked step", () => {
  const g = create(), target = enemy(g, 21, 15);
  assert.equal(g._skill(), true);
  step(g, D.weaponAbilities.iron_sword.windup + .35);
  assert.ok(target.hp < target.maxHp); assert.ok(g.p.chargeDash > .2);
  const x = g.p.x, hp = target.hp;
  step(g, .15);
  assert.ok(g.p.x > x + 1); assert.equal(target.hp, hp);
  const wall = create();
  for (let y = 2; y < wall.room.h - 2; y++) wall.room.tiles[y][19] = 1;
  wall._skill(); step(wall, D.weaponAbilities.iron_sword.windup + .35);
  assert.ok(wall.p.x < 18.7); assert.ok(wall.p.chargeDash > .2);
  step(wall, .5); assert.equal(wall.p.chargeDash, 0);
});

test("Cinder Prism pursues and burns a target, rotates, and explodes exactly once at expiry", () => {
  const g = create(), target = enemy(g, 23, 15); equip(g, "ember_wand");
  g._skill(); const prism = g.abilities[0], start = { x: prism.x, y: prism.y, angle: prism.angle };
  step(g, 1.2);
  assert.ok(prism.x > start.x + 2); assert.ok(prism.angle > start.angle);
  assert.ok(target.hp < target.maxHp && target.burn > 0);
  assert.ok(g.effects.some((effect) => effect.abilityId === prism.id));
  step(g, 2.2); assert.equal(g.abilities.length, 0);
  assert.equal(g.events.filter((event) => event.type === "explosion").length, 1);
  step(g, .5); assert.equal(g.events.filter((event) => event.type === "explosion").length, 1);
  const poison = create(), victim = enemy(poison); equip(poison, "venom_fangs"); poison._skill();
  const cloud = poison.abilities[0], position = [cloud.x, cloud.y];
  poison.p.x = 10; step(poison, 1.1);
  assert.deepEqual([cloud.x, cloud.y], position); assert.ok(victim.poison > 0);
  assert.ok(poison.events.filter((event) => event.type === "hit").length >= 2);
});

test("volley abilities launch distinct piercing projectiles and Bramble Barrage roots on impact", () => {
  const expected = { twin_daggers: [7, "knife"], frost_staff: [5, "frost"], hunter_bow: [5, "arrow"], thorncaster: [9, "thorn"] };
  for (const [weaponId, [count, kind]] of Object.entries(expected)) {
    const g = create(); equip(g, weaponId); g._skill();
    assert.equal(g.projectiles.length, count); assert.equal(new Set(g.projectiles.map((p) => p.angle)).size, count);
    assert.ok(g.projectiles.every((p) => p.kind === kind && p.pierce >= 1));
    if (weaponId === "thorncaster") {
      const target = enemy(g, 22, 15); target.stun = 0; step(g, .5);
      assert.ok(target.hp < target.maxHp && target.poison > 0 && target.stun > .7);
    }
  }
});

test("area and precision abilities heal, stun, clear missiles or hit only aligned targets", () => {
  const frost = create(), chilled = enemy(frost); equip(frost, "frost_blade");
  frost._projectile(18, 15, 0, 1, "enemy", "ember", 10, 3); frost._projectile(28, 15, 0, 1, "enemy", "ember", 10, 3);
  frost._projectile(18, 15, 0, 1, "player", "arrow", 10, 3); frost._skill();
  assert.ok(chilled.slow > 0); assert.equal(frost.projectiles.length, 2);
  const broadsword = create(), untouched = enemy(broadsword); untouched.stun = 0; equip(broadsword, "greatsword");
  assert.equal(broadsword.ability(), null); assert.equal(broadsword._skill(), false);
  assert.equal(broadsword.p.skillCooldown, 0); assert.equal(untouched.hp, untouched.maxHp); assert.equal(untouched.stun, 0);
  const thrust = create(), front = enemy(thrust, 22, 15), second = enemy(thrust, 23.5, 15), side = enemy(thrust, 21, 18), rear = enemy(thrust, 15, 15);
  equip(thrust, "spear"); thrust._skill();
  assert.ok(front.hp < front.maxHp && second.hp < second.maxHp); assert.equal(side.hp, side.maxHp); assert.equal(rear.hp, rear.maxHp);
  const dawn = create(); enemy(dawn); enemy(dawn, 21, 15); dawn.p.hp = 50; equip(dawn, "knight_blade"); dawn._skill();
  assert.equal(dawn.p.hp, 58);
  const thunder = create(), struck = enemy(thunder, 20, 15), distant = enemy(thunder, 30, 15); equip(thunder, "storm_rod"); thunder._skill();
  assert.ok(struck.hp < struck.maxHp); assert.equal(distant.hp, distant.maxHp);
  const party = [{ classId: "knight", controller: "human" }, { classId: "arcanist", controller: "human" }, { classId: "rogue", controller: "ai" }];
  const sanctuary = create("knight", party); sanctuary.players.forEach((p) => { p.hp -= 40; }); sanctuary.players[2].hp = 0; sanctuary.players[2].downed = true;
  const health = sanctuary.players.map((p) => p.hp); equip(sanctuary, "sun_scepter"); sanctuary._skill();
  assert.ok(sanctuary.players[0].hp > health[0] && sanctuary.players[1].hp > health[1]); assert.equal(sanctuary.players[2].hp, 0);
});

test("coin magnets choose a living recipient, award once and bound animated pickup paths", () => {
  const party = [{ classId: "knight", controller: "human" }, { classId: "arcanist", controller: "ai" }, { classId: "rogue", controller: "ai" }], g = create("knight", party);
  Object.assign(g.players[0], { x: 5, y: 5 }); Object.assign(g.players[1], { x: 10, y: 5 }); Object.assign(g.players[2], { x: 20, y: 15 });
  const coin = { id: "magnet", kind: "coin", x: 25, y: 15, amount: 17 }, far = { id: "far", kind: "coin", x: 30, y: 22, amount: 7 };
  g.drops.push(coin, far); const money = g.players.map((p) => p.coins);
  g.advance(1 / 60); assert.ok(coin.x < 25 && coin.magnetized); assert.deepEqual([far.x, far.y], [30, 22]);
  step(g, 1.5); assert.deepEqual(g.players.map((p) => p.coins), [money[0], money[1], money[2] + 17]);
  step(g, .3); assert.equal(g.players[2].coins, money[2] + 17);
  for (let i = 0; i < 60; i++) g.drops.push({ id: "burst-" + i, kind: "coin", x: 20, y: 15, amount: 1 });
  g.advance(1 / 60); assert.ok(g.pickups.length <= 40); assert.equal(g.players[2].coins, money[2] + 77);
  assert.ok(g.pickups.every((p) => p.toPlayer === 2 && Number.isFinite(p.x + p.y)));
  step(g, .6); assert.equal(g.pickups.length, 0);
});

test("dropping equipment restats only its owner, keeps a usable weapon and allows a teammate to pick it up", () => {
  const party = [{ classId: "knight", controller: "human" }, { classId: "arcanist", controller: "human" }, { classId: "rogue", controller: "ai" }], g = create("knight", party), p = g.players[2];
  assert.equal(g.dropItem(p.equipped.weapon, 2), false);
  const weapon = equip(g, "thorncaster", 2), armor = g.makeItem("armor", "dusk_plate", "rare", 1); p.inventory.push(armor); g.equip(armor.id, 2);
  const maxHp = p.maxHp, leaderHp = g.players[0].maxHp;
  assert.equal(g.dropItem(armor.id, 2), true); assert.ok(p.maxHp < maxHp); assert.equal(g.players[0].maxHp, leaderHp); assert.equal(p.equipped.armor, null);
  assert.equal(g.dropItem(weapon.id, 2), true); assert.equal(p.weaponId, "twin_daggers"); assert.ok(p.inventory.some((item) => item.id === p.equipped.weapon));
  const drop = g.drops.find((d) => d.item.id === weapon.id);
  assert.equal(drop.ownerIndex, 2); assert.ok(drop.reclaimAt >= g.elapsed + .99);
  const restored = C.Game.restore(g.save()); assert.ok(restored); assert.ok(restored.drops.some((d) => d.item.id === weapon.id && d.ownerIndex === 2));
  const dropLocation = { x: drop.x, y: drop.y };
  Object.assign(g.players[1], dropLocation); g.advance(1 / 60);
  assert.ok(g.players[1].inventory.some((item) => item.id === weapon.id)); assert.ok(!p.inventory.some((item) => item.id === weapon.id));
  g.advance(1 / 60); assert.equal(g.players[1].inventory.filter((item) => item.id === weapon.id).length, 1);
  assert.equal(g.p, g.players[0]);
});

test("a dropped item cannot immediately return to its owner but becomes reclaimable after a second", () => {
  const g = create(), armor = g.makeItem("armor", "leather", "common", 1); g.p.inventory.push(armor);
  assert.equal(g.dropItem(armor.id), true);
  step(g, .5); assert.ok(!g.p.inventory.some((item) => item.id === armor.id)); assert.ok(g.drops.some((drop) => drop.item.id === armor.id));
  step(g, .6); assert.ok(g.p.inventory.some((item) => item.id === armor.id)); assert.ok(!g.drops.some((drop) => drop.item.id === armor.id));
});
