"use strict";
const test = require("node:test"), assert = require("node:assert/strict"),
  C = require("../public/dungeon-core.js");

function step(g, seconds) {
  for (let frame = 0; frame < Math.round(seconds * 60); frame++) g.advance(1 / 60);
}
function clearStage(g) {
  for (let frame = 0; frame < 1800 && g.status === "active"; frame++) {
    if (!g.cinematic) for (const enemy of [...g.enemies]) if (enemy.hp > 0) g._hitEnemy(enemy, 1e9);
    g.advance(1 / 60);
    if (g.arena.waiting) return;
  }
  assert.fail("arena encounter did not clear");
}
const create = (seed = 821, party) => new C.Game(C.profile(), "knight", seed, { mode: "arena", party });
function separate(g, helper, fallen) {
  for (let y = 2; y < g.room.h - 2; y++) for (let x = 2; x < g.room.w - 2; x++) {
    if (Math.hypot(x + .5 - fallen.x, y + .5 - fallen.y) > 7 && g._walkable(x + .5, y + .5, .32)) {
      Object.assign(helper, { x: x + .5, y: y + .5 }); return;
    }
  }
  assert.fail("no place to stand away from the fallen ally");
}

test("an arena starts exactly one next encounter after its eight-second reward break", () => {
  const g = create(); clearStage(g);
  const wave = g.arena.wave, banked = g.arena.bankedEmbers;
  assert.ok(g.arena.nextIn > 7.9 && g.arena.nextIn <= 8);
  step(g, 7.7);
  assert.equal(g.arena.waiting, true); assert.equal(g.arena.wave, wave);
  assert.ok(g.arena.nextIn > .15 && g.arena.nextIn < .35);
  step(g, .4);
  assert.equal(g.arena.wave, wave + 1); assert.equal(g.arena.waiting, false);
  assert.equal(g.arena.nextIn, 0); assert.equal(g.arena.bankedEmbers, banked);
  for (const enemy of g.enemies) enemy.stun = 1000;
  step(g, 9);
  assert.equal(g.arena.wave, wave + 1, "a live encounter cannot be skipped by the timer");
  assert.equal(g.events.filter((event) => event.type === "arena" && event.wave === wave + 1).length, 1);
});

test("automatic arena progression crosses several raid cycles and banks each encounter once", () => {
  const g = create(822), raids = new Set();
  for (let wave = 1; wave <= 18; wave++) {
    assert.equal(g.arena.wave, wave);
    if (g.arena.stage === "raid") raids.add(g.arena.cycle);
    clearStage(g);
    const reward = g.arena.bankedEmbers;
    assert.equal(g.arena.clearedWaves, wave); assert.equal(g.arena.rewardedWave, wave);
    step(g, 8.05);
    assert.equal(g.status, "active"); assert.equal(g.arena.waiting, false);
    assert.equal(g.arena.wave, wave + 1); assert.equal(g.arena.bankedEmbers, reward);
  }
  assert.ok(raids.size >= 3); assert.ok(g.arena.cycle >= 4);
  assert.equal(g.profile.stats.runs, 0); assert.equal(g.profile.stats.wins, 0);
});

test("a downed ally holds the reward countdown until a full three-second proximity revive", () => {
  const g = create(823, [{ classId: "knight", controller: "human" }, { classId: "rogue", controller: "human" }]);
  const [helper, fallen] = g.players;
  fallen.iframes = 0;
  g._hurt(1e9, undefined, undefined, 1); separate(g, helper, fallen);
  clearStage(g);
  const wave = g.arena.wave, countdown = g.arena.nextIn;
  step(g, 10);
  assert.equal(g.status, "active"); assert.equal(g.arena.wave, wave);
  assert.equal(g.arena.waiting, true); assert.equal(g.arena.nextIn, countdown);
  assert.equal(fallen.downed, true); assert.equal(fallen.reviveProgress || 0, 0);
  Object.assign(helper, { x: fallen.x - .9, y: fallen.y });
  step(g, 2.9);
  assert.equal(fallen.hp, 0); assert.equal(fallen.downed, true);
  assert.ok(fallen.reviveProgress > 2.8 && fallen.reviveProgress < 3);
  assert.equal(g.arena.nextIn, countdown);
  step(g, .2);
  assert.equal(fallen.downed, false); assert.ok(fallen.hp > 0);
  assert.equal(g.arena.wave, wave); assert.ok(g.arena.nextIn > 7.8);
  step(g, 7.6); assert.equal(g.arena.wave, wave);
  step(g, .5); assert.equal(g.arena.wave, wave + 1);
});

test("losing every survivor during a reward break ends the run and stops automatic advancement", () => {
  const g = create(824, [{ classId: "knight", controller: "human" }, { classId: "rogue", controller: "human" }]);
  clearStage(g); step(g, 2);
  const wave = g.arena.wave, banked = g.arena.bankedEmbers;
  for (let i = 0; i < g.players.length; i++) {
    g.players[i].iframes = 0; g._hurt(1e9, undefined, undefined, i);
    assert.equal(g.status, i === g.players.length - 1 ? "dead" : "active");
  }
  const profile = JSON.stringify(g.profile);
  step(g, 20);
  assert.equal(g.arena.wave, wave); assert.equal(g.nextArenaBoss(), false);
  assert.equal(g.arena.bankedEmbers, banked); assert.equal(JSON.stringify(g.profile), profile);
  assert.equal(g.profile.stats.runs, 1); assert.equal(g.profile.stats.wins, 0);
  assert.ok(C.Game.restore(g.save()));
});

test("a saved reward break resumes its remaining countdown and restores older missing timers safely", () => {
  const g = create(825); clearStage(g); step(g, 3.25);
  const restored = C.Game.restore(g.save());
  assert.ok(restored); assert.equal(restored.arena.nextIn, g.arena.nextIn);
  const wave = g.arena.wave, remaining = g.arena.nextIn;
  assert.ok(remaining > 4.6 && remaining < 4.8);
  step(g, remaining - .1); step(restored, remaining - .1);
  assert.equal(restored.arena.wave, wave); assert.deepEqual(restored.arena, g.arena);
  step(g, .2); step(restored, .2);
  assert.equal(restored.arena.wave, wave + 1); assert.deepEqual(restored.arena, g.arena);
  assert.equal(restored.enemies[0].kind, g.enemies[0].kind);
  const old = create(826); clearStage(old);
  const raw = old.save(); delete raw.arena.nextIn;
  const oldRestored = C.Game.restore(raw);
  assert.ok(oldRestored); assert.equal(oldRestored.arena.nextIn, 8);
  step(oldRestored, 7.8); assert.equal(oldRestored.arena.wave, 1);
  step(oldRestored, .3); assert.equal(oldRestored.arena.wave, 2);
  for (const value of [-.1, 8.1, null, "4", Infinity, NaN]) {
    const invalid = old.save(); invalid.arena.nextIn = value;
    assert.equal(C.Game.restore(invalid), null, `invalid countdown ${String(value)}`);
  }
  const fighting = create(827).save(); delete fighting.arena.nextIn;
  assert.equal(C.Game.restore(fighting).arena.nextIn, 0);
});
