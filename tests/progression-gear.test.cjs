"use strict";
const test = require("node:test"), assert = require("node:assert/strict"),
  D = require("../public/dungeon-data.js"), Gear = require("../public/gear.js"),
  Progression = require("../public/progression.js"), Campaigns = require("../public/campaigns.js"),
  C = require("../public/dungeon-core.js"), Companion = require("../public/companion.js"),
  Panels = require("../public/dungeon-panels.js"), Minigames = require("../public/minigames.js");
function item(kind, baseId, id, multiplier = 1) { return { id, kind, baseId, rarity: "common", level: 1, multiplier, passives: [] }; }

test("best-equipment ranking is class-aware, independent of current health and stable on equal items", () => {
  const sword = item("weapon", "iron_sword", "sword", 1.05), wand = item("weapon", "ember_wand", "wand"), daggers = item("weapon", "twin_daggers", "daggers"), inventory = [sword, wand, daggers];
  const original = JSON.stringify(inventory);
  for (const [classId, expected] of [["knight", sword], ["arcanist", wand], ["rogue", daggers]]) {
    const player = { classId, hp: 1, equipped: {}, stats: { damage: 500 } };
    assert.equal(Gear.bestEquipment(inventory, player, D).weapon, expected);
    player.hp = 1000; player.stats.damage = .01;
    assert.equal(Gear.bestEquipment([...inventory].reverse(), player, D).weapon, expected);
  }
  const current = { ...sword, id: "z-current" }, equal = { ...sword, id: "a-spare" }, player = { classId: "knight", equipped: { weapon: current.id } };
  assert.equal(Gear.bestEquipment([equal, current], player, D).weapon, current);
  assert.equal(Gear.bestEquipment([current, equal], player, D).weapon, current);
  assert.equal(JSON.stringify(inventory), original);
});

test("gear comparisons preserve signed improvements and lower-is-better attack timing", () => {
  const player = { classId: "rogue" }, before = item("weapon", "twin_daggers", "before"), after = item("weapon", "greatsword", "after");
  const rows = Gear.compare(before, after, player, D), damage = rows.find((row) => row.key === "damage"), timing = rows.find((row) => row.key === "cooldown");
  assert.ok(damage.delta > 0 && damage.higherIsBetter);
  assert.ok(timing.delta > 0 && timing.higherIsBetter === false);
  const reversed = Gear.compare(after, before, player, D).find((row) => row.key === "cooldown");
  assert.ok(reversed.delta < 0 && reversed.higherIsBetter === false);
  const armor = Gear.compare(item("armor", "dusk_plate", "plate"), item("armor", "leather", "leather"), player, D);
  assert.ok(armor.find((row) => row.key === "defense").delta < 0);
  assert.equal(armor.find((row) => row.key === "defense").unit, "%");
});

test("class purchases and selections are atomic while retired powers cannot be bought or selected", () => {
  const raw = { embers: 1000, selectedClass: "knight", stats: { wins: 3 }, custom: { keep: true }, powers: ["invalid", "none", "none"] }, original = JSON.stringify(raw);
  const normalized = Progression.normalizeProfile(raw);
  assert.deepEqual(normalized.classes, ["knight", "arcanist", "rogue"]);
  assert.deepEqual(normalized.races, ["human", "elf", "dwarf"]); assert.deepEqual(normalized.powers, ["none"]);
  assert.equal(Progression.select(raw, "class", "necromancer"), null);
  let owned = Progression.purchase(raw, "class", "necromancer");
  assert.ok(owned); assert.equal(owned.embers, raw.embers - Progression.classes.necromancer.cost);
  assert.equal(Progression.purchase(owned, "class", "necromancer"), null);
  assert.equal(Progression.purchase({ embers: 0 }, "class", "necromancer"), null);
  assert.equal(Progression.purchase(raw, "power", "not-a-power"), null);
  assert.deepEqual(owned.stats, raw.stats); assert.deepEqual(owned.custom, raw.custom);
  owned = Progression.select(owned, "class", "necromancer"); assert.equal(owned.selectedClass, "necromancer");
  for (const id of ["none", "stormheart", "bloodpact", "bulwark", "soulkeeper"]) {
    assert.equal(Progression.purchase(owned, "power", id), null);
    assert.equal(Progression.select({ ...owned, powers: ["none", id], selectedPower: id }, "power", id), null);
  }
  assert.equal(JSON.stringify(raw), original);
});

test("retiring purchased powers refunds each known unlock once and preserves progression without mutating input", () => {
  const raw = { embers: 37, powers: ["none", "stormheart", "stormheart", "bloodpact", "bulwark", "soulkeeper", "unknown"], selectedPower: "stormheart",
    classes: ["knight", "necromancer"], selectedClass: "necromancer", races: ["elf"], selectedRace: "elf",
    upgrades: { force: 2 }, stats: { wins: 3 }, completedCampaigns: ["heartfire"], custom: { keep: true } }, original = JSON.stringify(raw);
  const migrated = Progression.migrateProfile(raw);
  assert.equal(migrated.embers, 37 + 120 + 90 + 100 + 130);
  assert.equal(migrated.powersRetired, true); assert.deepEqual(migrated.powers, ["none"]); assert.equal(migrated.selectedPower, "none");
  assert.ok(migrated.classes.includes("necromancer")); assert.equal(migrated.selectedClass, "necromancer"); assert.equal(migrated.selectedRace, "elf");
  for (const key of ["upgrades", "stats", "completedCampaigns", "custom"]) assert.deepEqual(migrated[key], raw[key]);
  assert.deepEqual(Progression.migrateProfile(migrated), migrated);
  assert.deepEqual(Progression.migrateProfile(JSON.stringify(raw)), migrated);
  assert.equal(Progression.migrateProfile({ embers: 12, selectedPower: "stormheart" }).embers, 12, "selection alone does not prove a purchase");
  assert.equal(Progression.migrateProfile({ embers: 12, powers: ["stormheart"], powersRetired: true }).embers, 12);
  assert.equal(JSON.stringify(raw), original);
});

test("core profiles and restored legacy runs retire powers without refunding an unlock twice", () => {
  const legacy = { embers: 19, powers: ["none", "stormheart", "stormheart"], selectedPower: "stormheart" }, original = JSON.stringify(legacy);
  const profile = C.profile(legacy);
  assert.equal(profile.embers, 139); assert.equal(profile.powersRetired, true);
  assert.deepEqual(profile.powers, ["none"]); assert.equal(profile.selectedPower, "none");
  assert.deepEqual(C.profile(JSON.stringify(profile)), profile);
  const g = new C.Game(profile, "knight", 41), saved = g.save();
  saved.profile = legacy; saved.party[0].powerId = saved.players[0].powerId = saved.p.powerId = "stormheart";
  const restored = C.Game.restore(saved); assert.ok(restored);
  assert.equal(restored.profile.embers, 139); assert.equal(restored.profile.powersRetired, true); assert.equal(restored.p.powerId, "none");
  assert.ok(Math.abs(restored.stats.damage - 1.06) < 1e-9); assert.equal(restored.stats.crit, .05);
  const continued = C.Game.restore(restored.save()); assert.ok(continued); assert.deepEqual(continued.profile, restored.profile);
  assert.equal(JSON.stringify(legacy), original);
});

test("imbroke grants exactly 100000 embers once and preserves unrelated progression", () => {
  const raw = { ...C.profile(), embers: 73, classes: ["knight", "arcanist", "rogue", "necromancer"], selectedClass: "necromancer", selectedRace: "elf",
    upgrades: { ...C.profile().upgrades, force: 2 }, stats: { runs: 8, wins: 3, kills: 41, bestFloor: 2 },
    unlockedCampaigns: ["heartfire", "mirebound"], completedCampaigns: ["heartfire"], custom: { keep: true } }, original = JSON.stringify(raw);
  const result = Progression.redeem(raw, "  ImBrOkE\n");
  assert.equal(result.ok, true); assert.equal(result.reason, "redeemed"); assert.equal(result.amount, 100000);
  assert.equal(result.profile.embers, 100073); assert.deepEqual(result.profile.redeemedCodes, ["imbroke"]); assert.notEqual(result.profile, raw);
  for (const key of ["classes", "selectedClass", "selectedRace", "upgrades", "stats", "unlockedCampaigns", "completedCampaigns", "custom"]) assert.deepEqual(result.profile[key], raw[key]);
  assert.equal(JSON.stringify(raw), original);
  const second = Progression.redeem(result.profile, "IMBROKE");
  assert.equal(second.ok, false); assert.equal(second.reason, "already-redeemed"); assert.equal(second.amount, 0);
  assert.deepEqual(second.profile, result.profile); assert.equal(result.profile.embers, 100073);
  assert.equal(Progression.redeem(C.profile(), "imbroke").profile.embers, 100000, "a separate profile may redeem the code");
});

test("invalid codes grant nothing and claimed codes survive normalization, core profiles and saved runs", () => {
  const raw = { ...C.profile(), embers: 999999 }, original = JSON.stringify(raw);
  for (const code of [undefined, null, 0, {}, "", " ", "imbrok", "imbroke extra"]) {
    const result = Progression.redeem(raw, code);
    assert.equal(result.ok, false); assert.equal(result.reason, "invalid"); assert.equal(result.amount, 0); assert.equal(result.profile.embers, 999999);
  }
  assert.equal(JSON.stringify(raw), original);
  const malformed = { redeemedCodes: [" IMBROKE ", "imbroke", null, 0] }, before = JSON.stringify(malformed);
  assert.deepEqual(Progression.normalizeProfile(malformed).redeemedCodes, ["imbroke"]);
  assert.equal(JSON.stringify(malformed), before);
  const claimed = Progression.redeem(raw, "imbroke").profile;
  const normalized = C.profile(JSON.stringify(claimed));
  assert.equal(normalized.embers, 1099999); assert.deepEqual(normalized.redeemedCodes, ["imbroke"]);
  const g = new C.Game(normalized, "knight", 41), restored = C.Game.restore(JSON.stringify(g.save())); assert.ok(restored);
  assert.equal(restored.profile.embers, 1099999); assert.deepEqual(restored.profile.redeemedCodes, ["imbroke"]);
  const again = Progression.redeem(C.profile(restored.profile), "  imBROKE ");
  assert.equal(again.ok, false); assert.equal(again.reason, "already-redeemed"); assert.equal(again.amount, 0); assert.equal(again.profile.embers, 1099999);
});

test("Human, Elf and Dwarf are free baseline races for fresh and legacy profiles", () => {
  for (const raw of [undefined, {}, { races: [] }, { races: ["human", "unknown", "human"] }]) {
    const profile = C.profile(raw);
    assert.deepEqual(profile.races, ["human", "elf", "dwarf"]);
    for (const id of profile.races) {
      assert.equal(Progression.races[id].cost, 0);
      assert.equal(Progression.owns(profile, "race", id), true);
      const selected = Progression.select(profile, "race", id);
      assert.equal(selected.selectedRace, id); assert.equal(selected.embers, profile.embers);
      assert.equal(Progression.purchase(profile, "race", id), null);
    }
  }
  assert.deepEqual(Progression.races.human.bonuses, { damage: .06 });
  assert.deepEqual(Progression.races.elf.bonuses, { speed: .4 });
  assert.deepEqual(Progression.races.dwarf.bonuses, { hp: 20 });
  assert.equal(Progression.normalizeProfile({ selectedRace: "unknown" }).selectedRace, "human");
  assert.equal(Progression.classes.necromancer.rarity, "Mythical");
  assert.ok(Progression.classes.necromancer.cost > 0);
});

test("race bonuses apply once and retired powers add no effects or mutate definitions", () => {
  const definitions = JSON.stringify({ races: Progression.races, powers: Progression.powers });
  const human = Progression.bonuses("human", "stormheart"), dwarf = Progression.bonuses("dwarf", "bulwark");
  assert.deepEqual(human, { damage: .06 }); assert.deepEqual(dwarf, { hp: 20 });
  assert.deepEqual(Progression.bonuses("elf", "bloodpact"), { speed: .4 });
  assert.deepEqual(Progression.bonuses("unknown", "unknown"), {});
  human.damage = 100; dwarf.hp = 100;
  assert.equal(JSON.stringify({ races: Progression.races, powers: Progression.powers }), definitions);
});

test("race selections apply per member, combine with class stats and survive saving", () => {
  const profile = C.profile({ embers: 1000, powers: ["stormheart"], selectedPower: "stormheart" }),
    party = ["human", "elf", "dwarf"].map((raceId, index) => ({ classId: "arcanist", raceId, controller: index < 2 ? "human" : "ai" })),
    g = new C.Game(profile, "arcanist", 41, { party });
  for (const [index, raceId] of ["human", "elf", "dwarf"].entries()) {
    const player = g.players[index];
    assert.equal(player.raceId, raceId); assert.equal(player.powerId, "none");
    assert.ok(Math.abs(player.stats.damage - (raceId === "human" ? 1.14 : 1.08)) < 1e-9);
    assert.ok(Math.abs(player.stats.speed - (D.classes.arcanist.speed + (raceId === "elf" ? .4 : 0))) < 1e-9);
    assert.equal(player.maxHp, D.classes.arcanist.hp + (raceId === "dwarf" ? 20 : 0));
    assert.equal(g.ability(index).weaponId, D.classes.arcanist.weapon);
    assert.equal(g.raceAbility(index).kind, D.raceAbilities.arcanist.kind);
  }
  const restored = C.Game.restore(g.save()); assert.ok(restored);
  assert.deepEqual(restored.party, g.party);
  assert.deepEqual(restored.players.map((p) => ({ raceId: p.raceId, powerId: p.powerId, stats: p.stats, maxHp: p.maxHp })),
    g.players.map((p) => ({ raceId: p.raceId, powerId: p.powerId, stats: p.stats, maxHp: p.maxHp })));
  const elf = Progression.select(C.profile(), "race", "elf"), solo = new C.Game(elf, "knight", 41);
  assert.equal(solo.p.raceId, "elf"); assert.equal(solo.p.stats.speed, D.classes.knight.speed + .4);
});

test("campaign completion unlocks only the next playable campaign and keeps other profile fields", () => {
  const initial = Campaigns.normalize({ embers: 39, marker: "keep", unlockedCampaigns: ["heartfire", "bad", "heartfire"] });
  assert.deepEqual(initial.unlockedCampaigns, ["heartfire"]);
  assert.equal(Campaigns.canPlay(initial, "mirebound"), false);
  assert.deepEqual(Campaigns.complete(initial, "voidarchive").completedCampaigns, []);
  const first = Campaigns.complete(initial, "heartfire");
  assert.deepEqual(first.unlockedCampaigns, ["heartfire", "mirebound"]);
  const second = Campaigns.complete(first, "mirebound");
  assert.deepEqual(second.unlockedCampaigns, ["heartfire", "mirebound", "voidarchive"]);
  assert.deepEqual(Campaigns.complete(second, "mirebound"), second);
  assert.equal(second.embers, 39); assert.equal(second.marker, "keep");
  assert.deepEqual(initial.completedCampaigns, []);
  const restored = Campaigns.normalize({ completedCampaigns: ["heartfire", "heartfire", "invalid"] });
  assert.deepEqual(restored.completedCampaigns, ["heartfire"]); assert.equal(Campaigns.canPlay(restored, "mirebound"), true);
});

test("campaigns have different realm orders, harder encounters and their own editable story scenes", () => {
  const list = Campaigns.list();
  assert.equal(new Set(list.map((campaign) => campaign.realmOrder.join(","))).size, 3);
  assert.ok(list[1].enemyHpMultiplier > list[0].enemyHpMultiplier && list[2].enemyDamageMultiplier > list[1].enemyDamageMultiplier);
  assert.ok(list.every((campaign) => campaign.combatRoomBonus >= 1));
  assert.equal(Campaigns.sceneFor("heartfire", "awakening"), null);
  for (const id of ["mirebound", "voidarchive"]) for (const chapter of ["awakening", "bargain", "archive", "ending"]) {
    const scene = Campaigns.sceneFor(id, chapter); assert.ok(scene && scene.title && scene.lines.length === 3 && scene.choices.length > 0);
    assert.ok(scene.lines.every((line) => line.length === 2 && line.every((part) => typeof part === "string")));
    scene.lines[0][1] = "changed";
    assert.notEqual(Campaigns.sceneFor(id, chapter).lines[0][1], "changed");
  }
});

test("minigame seeds reproduce layout and events while different seeds change the playable round", () => {
  for (const id of ["ember-dodge", "crystal-relay", "rune-echo"]) {
    const a = new Minigames({}).start(id, false, 721), b = new Minigames({}).start(id, { count: 1, seed: 721 });
    const snapshot = (mini) => JSON.stringify({ seed: mini.roundSeed, variant: mini.variant, layout: mini.layout, camp: mini.camp, runes: mini.runes, sequence: mini.sequence, crystals: mini.crystals, bats: mini.bats, events: mini.roundEvents });
    assert.equal(snapshot(a), snapshot(b));
    const variants = new Set(Array.from({ length: 8 }, (_, seed) => snapshot(new Minigames({}).start(id, false, seed))));
    assert.ok(variants.size > 1);
    assert.ok(a.game.controls && a.game.goal && a.game.instructions);
    for (let frame = 0; frame < 180; frame++) { a.step(1 / 60, []); b.step(1 / 60, []); }
    assert.equal(snapshot(a), snapshot(b));
    assert.ok(a.hazards.every((hazard) => hazard.delay >= .8));
  }
});

function create(classId = "knight", party) {
  const g = new C.Game(C.profile(), classId, 41, { party: party || [{ classId, controller: "human" }] });
  Object.assign(g.room, { type: "entrance", cleared: true, exits: [], fixtures: [], terrain: [], pendingSpawns: [] });
  g.room.tiles = Array.from({ length: g.room.h }, (_, y) => Array.from({ length: g.room.w }, (_, x) => x === 0 || y === 0 || x === g.room.w - 1 || y === g.room.h - 1 ? 1 : 0));
  g.enemies = g.room.enemies = []; g.drops = g.room.drops = []; g.projectiles = []; g.hazards = []; g.cinematic = null; g.encounter = null;
  g.players.forEach((p, i) => Object.assign(p, { x: 6 + i * 8, y: 15, facing: 0, iframes: 0 })); return g;
}
function add(g, kind, base, rarity = "common", index = 0) { const it = g.makeItem(kind, base, rarity, 1); g.players[index].inventory.push(it); return it; }
function target(g, x = g.p.x + 3) { const e = g._spawn("guardian", x, 15); Object.assign(e, { hp: 1000, maxHp: 1000, cooldown: 1000, stun: 1000 }); return e; }

test("single-item salvage pays only its owner, removes the item once and protects equipped slots", () => {
  const g = create("knight", [{ classId: "knight", controller: "human" }, { classId: "arcanist", controller: "human" }, { classId: "rogue", controller: "ai" }]),
    p = g.players[2], armor = add(g, "armor", "leather", "common", 2), charm = add(g, "charm", "amber_heart", "common", 2);
  g.equip(armor.id, 2); g.equip(charm.id, 2);
  const otherMembers = JSON.stringify(g.players.slice(0, 2)), equipped = { ...p.equipped };
  for (const id of Object.values(equipped)) assert.equal(g.salvageItem(id, 2), false);
  assert.equal(g.salvageItem(g.players[0].inventory[0].id, 2), false);
  assert.equal(g.salvageItem("missing", 2), false); assert.equal(g.salvageItem(armor.id, 9), false);
  const rare = add(g, "armor", "runic_robe", "rare", 2), value = g.salvageValue(rare), before = p.coins,
    drops = JSON.stringify(g.drops), stats = JSON.stringify(p.stats);
  assert.ok(Number.isInteger(value) && value > 0);
  assert.equal(g.salvageItem(rare.id, 2), value); assert.equal(p.coins, before + value);
  assert.equal(p.inventory.some((item) => item.id === rare.id), false);
  assert.equal(g.salvageItem(rare.id, 2), false); assert.equal(p.coins, before + value);
  assert.deepEqual(p.equipped, equipped); assert.equal(JSON.stringify(p.stats), stats);
  assert.equal(JSON.stringify(g.drops), drops); assert.equal(JSON.stringify(g.players.slice(0, 2)), otherMembers);
  assert.equal(g.p, g.players[0]); assert.equal(g.stats, g.players[0].stats);
  const events = g.events.filter((event) => event.type === "salvage");
  assert.equal(events.length, 1); assert.equal(events[0].playerIndex, 2); assert.equal(events[0].gold, value);
});

test("bulk salvage keeps all equipped and rare or epic items, reports actual gold and persists per member", () => {
  const g = create("knight", [{ classId: "knight", controller: "human" }, { classId: "arcanist", controller: "human" }, { classId: "rogue", controller: "ai" }]), p = g.players[1],
    armor = add(g, "armor", "leather", "common", 1), charm = add(g, "charm", "amber_heart", "uncommon", 1);
  g.equip(armor.id, 1); g.equip(charm.id, 1);
  const rare = add(g, "weapon", "iron_sword", "rare", 1), epic = add(g, "armor", "dusk_plate", "epic", 1),
    junk = [add(g, "weapon", "iron_sword", "common", 1), add(g, "armor", "leather", "uncommon", 1), add(g, "charm", "amber_heart", "common", 1)],
    expectedGold = junk.reduce((sum, item) => sum + g.salvageValue(item), 0), before = p.coins,
    otherMembers = JSON.stringify([g.players[0], g.players[2]]), equipped = { ...p.equipped },
    keptIds = [...Object.values(equipped), rare.id, epic.id].sort();
  assert.deepEqual(g.salvageAll(1), { count: junk.length, gold: expectedGold });
  assert.equal(p.coins, before + expectedGold); assert.deepEqual(p.inventory.map((item) => item.id).sort(), keptIds);
  assert.deepEqual(p.equipped, equipped); assert.deepEqual(g.salvageAll(1), { count: 0, gold: 0 });
  assert.deepEqual(g.salvageAll(9), { count: 0, gold: 0 });
  assert.equal(JSON.stringify([g.players[0], g.players[2]]), otherMembers);
  const restored = C.Game.restore(g.save()); assert.ok(restored);
  assert.equal(restored.players[1].coins, p.coins); assert.deepEqual(restored.players[1].inventory, p.inventory);
  assert.deepEqual(restored.players[1].equipped, equipped); assert.equal(g.p, g.players[0]);
});

test("salvage retains a final weapon and rejects downed or finished characters without changing their packs", () => {
  const g = create(), weapon = g.p.inventory[0];
  g.p.equipped.weapon = null;
  assert.equal(g.salvageItem(weapon.id), false); assert.deepEqual(g.salvageAll(), { count: 0, gold: 0 });
  assert.equal(g.p.inventory.length, 1);
  const armor = add(g, "armor", "leather"), before = JSON.stringify({ inventory: g.p.inventory, coins: g.p.coins });
  g.p.hp = 0;
  assert.equal(g.salvageItem(armor.id), false); assert.deepEqual(g.salvageAll(), { count: 0, gold: 0 });
  g.p.hp = g.p.maxHp; g.status = "won";
  assert.equal(g.salvageItem(armor.id), false); assert.deepEqual(g.salvageAll(), { count: 0, gold: 0 });
  assert.equal(JSON.stringify({ inventory: g.p.inventory, coins: g.p.coins }), before);
});

test("equip-best and pickup auto-equip affect only the selected member and remain stable after saves", () => {
  const party = [{ classId: "knight", controller: "human" }, { classId: "arcanist", controller: "human" }, { classId: "rogue", controller: "ai" }], g = create("knight", party), p = g.players[2];
  const armor = add(g, "armor", "dusk_plate", "epic", 2), charm = add(g, "charm", "wolf_fang", "rare", 2), weapon = add(g, "weapon", "twin_daggers", "epic", 2), before = g.players.slice(0, 2).map((member) => ({ ...member.equipped }));
  assert.equal(g.equipBest(2), true); assert.deepEqual(p.equipped, { weapon: weapon.id, armor: armor.id, charm: charm.id });
  assert.deepEqual(g.players.slice(0, 2).map((member) => member.equipped), before); assert.equal(g.equipBest(2), false);
  const better = g.makeItem("armor", "dusk_plate", "epic", 3); g.setAutoEquipOnPickup(true, 1);
  g.drops.push({ id: "new-armor", kind: "item", item: better, x: g.players[1].x, y: g.players[1].y }); g.advance(1 / 60);
  assert.equal(g.players[1].equipped.armor, better.id); assert.equal(g.players[0].equipped.armor, null);
  assert.equal(g.players[2].autoEquipOnPickup, false);
  const restored = C.Game.restore(g.save()); assert.ok(restored);
  assert.equal(restored.players[1].autoEquipOnPickup, true); assert.equal(restored.players[2].autoEquipOnPickup, false);
  assert.deepEqual(restored.players[2].equipped, p.equipped); assert.deepEqual(restored.players[2].stats.effects, p.stats.effects);
  const a = new C.Game(C.profile(), "knight", 913), b = new C.Game(C.profile(), "knight", 913);
  assert.deepEqual(Array.from({ length: 15 }, () => a.rollItem()), Array.from({ length: 15 }, () => b.rollItem()));
});

test("AI equips found upgrades during danger as soon as its attack animation permits", () => {
  const g = create("knight", [{ classId: "knight", controller: "human" }, { classId: "arcanist", controller: "ai" }, { classId: "rogue", controller: "ai" }]), p = g.players[2], ai = new Companion(g, 2);
  target(g, p.x + 2); g._hazard({ id: "warning" }, p.x, p.y, 1, 1, 10, "root");
  ai.step(.01); const armor = add(g, "armor", "dusk_plate", "epic", 2);
  p.attackTime = .2; ai.step(.01); assert.notEqual(p.equipped.armor, armor.id);
  p.attackTime = 0; ai.step(.01); assert.equal(p.equipped.armor, armor.id);
  assert.equal(g.players[0].equipped.armor, null); assert.equal(g.players[1].equipped.armor, null);
  const equippedEvents = g.events.filter((event) => event.type === "equipbest").length;
  for (let i = 0; i < 120; i++) ai.step(1 / 60);
  assert.equal(g.events.filter((event) => event.type === "equipbest").length, equippedEvents);
});

test("comparison colors reflect signed Gear rows and display the item's real passive", () => {
  const g = create("rogue"), candidate = add(g, "weapon", "greatsword"), current = g.equippedItem("weapon");
  const rows = Gear.compare(current, candidate, g.p, D), html = Panels.inventoryHTML(g, 0, g.p.inventory.indexOf(candidate));
  assert.ok(rows.find((row) => row.key === "damage").delta > 0);
  const tableRows = html.match(/<tr>[\s\S]*?<\/tr>/g) || [];
  assert.match(tableRows.find((row) => row.includes(rows.find((stat) => stat.key === "damage").label)), /gear-better/);
  assert.match(tableRows.find((row) => row.includes(rows.find((stat) => stat.key === "cooldown").label)), /gear-worse/);
  const armor = add(g, "armor", "dusk_plate"), details = Panels.inventoryHTML(g, 0, g.p.inventory.indexOf(armor));
  assert.ok(Gear.passives(armor, D).some((passive) => passive.id === "ironward")); assert.match(details, /Ironward/);
});

test("gear passives change direct hits, healing, damage protection and actual merchant charges", () => {
  const g = create(), robe = add(g, "armor", "runic_robe"), fang = add(g, "charm", "wolf_fang"); g.equip(robe.id); g.equip(fang.id); g.p.hp = 50; g.stats.crit = 0;
  const e = target(g); g._hitEnemy(e, 100);
  assert.ok(e.burn >= 1.1); assert.equal(g.p.hp, 52);
  const leather = add(g, "armor", "leather"); g.equip(leather.id); g._hitEnemy(e, 1); assert.ok(e.slow >= .34);
  const heart = add(g, "charm", "amber_heart"); g.equip(heart.id); g.p.hp = 30; const corpse = target(g, 12); corpse.hp = 1; g._hitEnemy(corpse, 2); assert.equal(g.p.hp, 31);
  const plate = add(g, "armor", "dusk_plate"); g.equip(plate.id); g.p.hp = 100; g.p.iframes = 0; const armorDefense = g.stats.defense; g._hurt(20); const protectedDamage = 100 - g.p.hp;
  plate.passives = []; g.equip(plate.id); assert.equal(g.stats.defense, armorDefense); g.p.hp = 100; g.p.iframes = 0; g._hurt(20);
  assert.equal(100 - g.p.hp, protectedDamage + 2);
  const shop = create("rogue"), coin = add(shop, "charm", "lucky_coin"); shop.equip(coin.id); shop.room.type = "merchant";
  const offer = { id: "potion-offer", kind: "potion", price: 40, sold: false }; shop.room.offers = [offer]; shop.p.coins = 100; shop.p.potions = 0;
  assert.equal(shop.offerPrice(offer), 30); assert.equal(shop.buy(offer.id), true); assert.equal(shop.p.coins, 70); assert.equal(shop.p.potions, 1);
});

test("retired powers leave innate and weapon actions independent without adding damage or lifesteal", () => {
  const profile = { embers: 1000, powers: ["stormheart"], selectedPower: "stormheart" };
  const g = new C.Game(profile, "knight", 41); assert.ok(Math.abs(g.p.stats.damage - 1.06) < .001); assert.equal(g.p.stats.crit, .05);
  assert.equal(g.useRaceAbility(0), true); assert.ok(g.p.raceCooldown > 0); assert.equal(g.p.skillCooldown, 0);
  assert.equal(g._skill(), true); assert.ok(g.p.skillCooldown > 0); assert.equal(g.useRaceAbility(0), false);
  const restored = C.Game.restore(g.save()); assert.ok(restored); assert.equal(restored.p.powerId, "none"); assert.ok(restored.p.raceCooldown > 0);
  const blood = { embers: 1000, powers: ["bloodpact"], selectedPower: "bloodpact" }, vampire = new C.Game(blood, "knight", 41);
  vampire.p.hp = 50; vampire.stats.crit = 0; const foe = vampire._spawn("guardian", 22, 15); foe.hp = foe.maxHp = 1000; vampire._hitEnemy(foe, 100);
  assert.equal(vampire.p.hp, 50);
});

test("the mythical Necromancer unlock raises a persistent varied army and saves its owned summons", () => {
  const paid = Progression.purchase({ ...C.profile(), embers: 1000 }, "class", "necromancer"), profile = Progression.select(paid, "class", "necromancer"), g = new C.Game(profile, "necromancer", 41);
  assert.equal(g.p.classId, "necromancer"); assert.equal(g._skill(), true); assert.equal(g.summons.length, 8);
  assert.ok(new Set(g.summons.map((summon) => summon.kind)).size >= 2); assert.ok(g.summons.every((summon) => summon.ownerIndex === 0 && summon.persistent));
  const restored = C.Game.restore(g.save()); assert.ok(restored); assert.equal(restored.summons.length, 8); assert.ok(restored.summons.every((summon) => summon.ownerIndex === 0));
  const cooldown = g.p.skillCooldown; assert.equal(g.useRaceAbility(), true); assert.equal(g.p.skillCooldown, cooldown); assert.ok(g.p.raceCooldown > 0);
  const party = [{ classId: "knight", controller: "human" }, { classId: "arcanist", controller: "human" }, { classId: "necromancer", controller: "ai" }], group = new C.Game(profile, "knight", 41, { party });
  const highTier = group.makeItem("armor", "dusk_plate", "epic", 9);
  assert.equal(highTier.level, 9); group.players[2].inventory.push(highTier);
  group.equipBest(2); group.setAutoEquipOnPickup(true, 2); assert.equal(group._withPlayer(2, () => group._skill()), true);
  const continued = C.Game.restore(group.save()); assert.ok(continued);
  assert.equal(continued.players.length, 3); assert.equal(continued.summons.length, 8);
  assert.ok(continued.summons.every((summon) => summon.ownerIndex === 2));
  assert.equal(continued.players[2].autoEquipOnPickup, true); assert.equal(continued.players[2].equipped.armor, highTier.id);
});

test("Pickpocket grants extra equipment from a corpse once and preserves it through a save", () => {
  const g = new C.Game(C.profile(), "rogue", 41);
  const enemy = g._spawn("slime", g.p.x + 1, g.p.y);
  g._hitEnemy(enemy, 100000);
  const before = g.p.inventory.length, gold = g.p.coins;
  assert.equal(g.useRaceAbility(), true);
  assert.equal(g.p.inventory.length, before + 1);
  assert.ok(g.p.coins > gold);
  assert.ok(g.pickups.some(pickup => pickup.kind === "item" && pickup.toPlayer === 0));
  g.p.raceCooldown = 0;
  assert.equal(g.useRaceAbility(), false);
  assert.equal(g.p.inventory.length, before + 1);
  assert.ok(C.Game.restore(g.save()));
});
