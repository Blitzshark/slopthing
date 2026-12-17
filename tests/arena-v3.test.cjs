"use strict";
const test = require("node:test"), assert = require("node:assert/strict"),
  C = require("../public/dungeon-core.js"), D = require("../public/dungeon-data.js");

function clearStage(g) {
  for (let frame = 0; frame < 1800 && g.status === "active"; frame++) {
    if (!g.cinematic) for (const e of [...g.enemies]) if (e.hp > 0) g._hitEnemy(e, 1e9);
    g.advance(1 / 60);
    if (g.arena.waiting) return;
  }
  assert.fail("arena encounter did not clear");
}

test("endless raids start another seeded cycle, retain gear, and bank increasing rewards without declaring victory", () => {
  const make = () => new C.Game(C.profile(), "knight", 820, { mode: "arena" });
  const a = make(), b = make(), cycles = new Set(), raids = [], rewards = [], levels = [];
  for (let encounter = 1; encounter <= 18; encounter++) {
    assert.equal(a.arena.wave, encounter);
    assert.equal(a.arena.version, 3);
    assert.equal(a.arena.stage, a.arena.round === a.arena.limit ? "raid" : "miniboss");
    assert.ok(a.arena.limit >= 4 && a.arena.limit <= 6);
    assert.ok(a.arena.order.slice(0, -1).every((kind) => D.enemies[kind].style === "miniboss"));
    assert.equal(a.arena.order.at(-1), D.raids[a.arena.raidId].kind);
    assert.deepEqual(a.arena, b.arena, "the seed reproduces every subsequent cycle");
    cycles.add(a.arena.cycle);
    if (a.arena.stage === "raid") raids.push(a.arena.cycle);
    const prior = a.profile.embers, equipped = a.p.equipped.weapon;
    clearStage(a); clearStage(b);
    rewards.push(a.profile.embers - prior);
    levels.push(Math.max(...a.p.inventory.map((item) => item.level)));
    assert.ok(rewards.at(-1) > 0, "each cleared encounter immediately banks its reward");
    assert.equal(a.status, "active");
    assert.equal(a.arena.waiting, true);
    assert.equal(a.result == null, true);
    assert.equal(a.profile.stats.runs, 0);
    assert.equal(a.profile.stats.wins, 0);
    const paid = JSON.stringify(a.profile), cleared = a.arena.clearedWaves;
    a._arenaCleared();
    assert.equal(JSON.stringify(a.profile), paid, "a duplicate clear cannot pay twice");
    assert.equal(a.arena.clearedWaves, cleared);
    const restored = C.Game.restore(a.save());
    assert.ok(restored, `wave ${encounter} restores`);
    assert.deepEqual(restored.arena, a.arena);
    assert.deepEqual(restored.p.inventory, a.p.inventory);
    const previousCycle = a.arena.cycle, previousRound = a.arena.round, previousLimit = a.arena.limit;
    assert.equal(a.nextArenaBoss(), true);
    assert.equal(b.nextArenaBoss(), true);
    assert.equal(restored.nextArenaBoss(), true);
    assert.deepEqual(restored.arena, a.arena, "continuing a save draws the same next cycle");
    assert.equal(a.p.equipped.weapon, equipped);
    assert.equal(a.arena.wave, encounter + 1);
    assert.equal(a.arena.cycle, previousCycle + (previousRound === previousLimit ? 1 : 0));
    assert.equal(a.arena.round, previousRound === previousLimit ? 1 : previousRound + 1);
    assert.equal(a.nextArenaBoss(), false, "a live encounter cannot be skipped");
  }
  assert.ok(cycles.size >= 3 && raids.length >= 3);
  assert.ok(rewards.at(-1) > rewards[0], "later encounters award more embers");
  assert.ok(levels.at(-1) > 6, "endless loot continues improving beyond the old finite cap");
});

test("later arena cycles increase the same boss's health and damage and safely save high-level equipment", () => {
  const g = new C.Game(C.profile(), "knight", 52, { mode: "arena" });
  g.enemies = g.room.enemies = [];
  g.arena.modifier = "stormbound";
  const early = g._spawn("guardian", 20, 8, { miniboss: true });
  g.enemies = g.room.enemies = [];
  g.arena.cycle = 5;
  const later = g._spawn("guardian", 20, 8, { miniboss: true });
  assert.ok(later.maxHp > early.maxHp);
  assert.ok(later.damageMultiplier > early.damageMultiplier);
  assert.ok(Number.isFinite(later.maxHp) && Number.isFinite(later.damageMultiplier));
  for (const [kind, base] of [["weapon", D.classes.knight.weapon], ["armor", "dusk_plate"], ["charm", Object.keys(D.charms)[0]]]) {
    const item = g.makeItem(kind, base, "epic", 1000);
    assert.equal(item.level, 1000);
    assert.ok(item.multiplier > 1 && Number.isFinite(item.multiplier));
    g.p.inventory.push(item);
    g.equip(item.id);
  }
  // Restore a reachable arena state while retaining the generated late-game items.
  g.arena.cycle = 1;
  g.enemies = g.room.enemies = [early];
  const restored = C.Game.restore(g.save());
  assert.ok(restored, "maximum-level equipped loot remains a valid save");
  assert.deepEqual(restored.p.inventory, g.p.inventory);
  for (const value of Object.values(restored.stats)) if (typeof value === "number") assert.ok(Number.isFinite(value));
  assert.equal(g.makeItem("weapon", D.classes.knight.weapon, "epic", 1e12).level, 1000);
});

test("an endless arena loses only after the last survivor falls and does not repay its banked clears", () => {
  const g = new C.Game(C.profile(), "knight", 53, { mode: "arena", party: [
    { classId: "knight", controller: "human" },
    { classId: "rogue", controller: "human" },
    { classId: "arcanist", controller: "ai" },
  ] });
  clearStage(g);
  const banked = g.arena.bankedEmbers;
  assert.ok(banked > 0);
  assert.equal(g.nextArenaBoss(), true);
  for (let i = 0; i < g.players.length; i++) {
    g.players[i].iframes = 0;
    g._hurt(1e9, undefined, undefined, i);
    assert.equal(g.status, i === g.players.length - 1 ? "dead" : "active");
  }
  assert.equal(g.profile.stats.runs, 1);
  assert.equal(g.profile.stats.wins, 0);
  assert.ok(g.profile.embers >= banked);
  const paid = JSON.stringify(g.profile);
  g._finish(false); g._finish(true); g.nextArenaBoss();
  assert.equal(JSON.stringify(g.profile), paid);
  assert.ok(C.Game.restore(g.save()), "a settled endless loss can be restored");
});
