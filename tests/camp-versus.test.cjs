"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), Mini = require("../public/minigames.js");
const party = [{ classId: "knight", controller: "human" }, { classId: "rogue", controller: "human" }];
const families = ["survival", "collect-bank", "rune-order", "hill-hold", "beacon-trail", "conveyor-run", "pressure-tiles", "meteor-catch", "color-shelter", "coin-heist", "statue-sneak", "orb-push"];
function create(family, finish, members = party) {
  const g = new Mini({}, finish).start(`${family}--open-court--ember-rain`, { party: members, versus: true, seed: 951 });
  g.players.forEach((p) => { p.invulnerable = 1000; }); return g;
}
function step(g, seconds, inputs = []) { for (let i = 0; i < Math.round(seconds * 60); i++) g.step(1 / 60, inputs); }
function place(p, q) { p.x = q.x; p.y = q.y; }
function far(g, p) { place(p, g.freePoint(90, 340, 12)); }

test("random camp rounds add a seeded AI rival and all twelve families preserve individual scores", () => {
  const members = [party[0]], original = JSON.stringify(members);
  const a = new Mini({}).start("random", { party: members, seed: 951 }), b = new Mini({}).start("random", { party: members, seed: 951 });
  assert.equal(JSON.stringify(members), original); assert.equal(a.versus, true); assert.equal(a.coop, false);
  assert.deepEqual(a.players.map((p) => p.controller), ["human", "ai"]); assert.equal(a.id, b.id); assert.deepEqual(a.players, b.players);
  for (const family of families) {
    const g = create(family), same = create(family);
    assert.equal(g.versus, true); assert.ok(g.duration >= 60 && g.goal > 0);
    assert.ok(g.players.every((p) => p.score === 0 && p.progress === 0));
    step(g, .5); step(same, .5); assert.deepEqual(g.players, same.players, family);
    const old = new Mini({}).start(`${family}--open-court--ember-rain`, party, 951);
    assert.equal(old.versus, false); assert.equal(old.coop, true);
  }
});

test("crystals go to the closest rival, bank individually, and can be stolen by a shove", () => {
  const g = create("collect-bank"), [a, b] = g.players;
  place(a, { x: 300, y: 250 }); place(b, { x: 325, y: 250 });
  g.crystals = [{ x: 302, y: 250, readyAt: 0, phase: 0 }]; g.step(1 / 60);
  assert.equal(a.carry, 1); assert.equal(b.carry, 0);
  place(a, g.camp); far(g, b); g.step(1 / 60);
  assert.equal(a.progress, 1); assert.equal(a.banked, 1); assert.equal(a.score, 100); assert.equal(b.score, 0);
  place(a, { x: 300, y: 250 }); place(b, { x: 330, y: 250 }); b.carry = 2;
  const x = b.x; g.step(1 / 60, [{ attack: true }, {}]);
  assert.equal(a.carry, 1); assert.equal(b.carry, 1); assert.ok(b.x > x + 20); assert.equal(b.hp, 3);
});

test("contested hills stop scoring and a rival can take ownership of a pressure tile", () => {
  const hill = create("hill-hold"), [a, b] = hill.players;
  place(a, { x: hill.beacon.x - 14, y: hill.beacon.y }); place(b, { x: hill.beacon.x + 14, y: hill.beacon.y });
  step(hill, 1); assert.equal(a.score, 0); assert.equal(b.score, 0);
  far(hill, b); step(hill, 1); assert.ok(a.score > 0 && a.progress > .9); assert.equal(b.score, 0);
  const g = create("pressure-tiles"), [owner, rival] = g.players, tile = g.tiles[0];
  place(owner, { x: tile.x - 14, y: tile.y }); place(rival, { x: tile.x + 14, y: tile.y });
  step(g, 2.1); assert.equal(tile.owner, null);
  far(g, rival); place(owner, tile); step(g, 2.1); assert.equal(tile.owner, owner.id); assert.equal(owner.progress, 1);
  far(g, owner); place(rival, tile); step(g, 2.1);
  assert.equal(tile.owner, rival.id); assert.equal(owner.progress, 0); assert.equal(rival.progress, 1); assert.ok(owner.score > 0 && rival.score > 0);
});

test("gate laps and observed rune sequences track each rival's own progress", () => {
  for (const family of ["conveyor-run", "statue-sneak"]) {
    const g = create(family), [a, b] = g.players;
    place(a, g.raceGates[1]); far(g, b); g.step(1 / 60);
    assert.equal(a.progress, 1); assert.equal(a.gateSide, -1); assert.equal(b.progress, 0); assert.equal(b.gateSide, 1);
    place(b, g.raceGates[1]); g.step(1 / 60); assert.equal(a.progress, 1); assert.equal(b.progress, 1);
    place(a, g.raceGates[0]); g.step(1 / 60); assert.equal(a.progress, 2); assert.equal(b.progress, 1);
  }
  const g = create("rune-order"), [a, b] = g.players;
  step(g, g.sequence.length * .72 + .6); assert.equal(g.phase, "input");
  far(g, b); place(a, g.runes[g.sequence[0]]); g.step(1 / 60, [{ attack: true }, {}]);
  assert.equal(a.sequenceIndex, 1); assert.equal(b.sequenceIndex, 0);
  for (const symbol of g.sequence.slice(1)) { place(a, g.runes[symbol]); g.step(1 / 60); g.step(1 / 60, [{ attack: true }, {}]); }
  assert.equal(a.progress, 1); assert.equal(a.score, 200); assert.equal(b.progress, 0);
  for (const symbol of [...g.sequence]) { place(b, g.runes[symbol]); g.step(1 / 60); g.step(1 / 60, [{}, { attack: true }]); }
  assert.equal(b.progress, 1); assert.equal(b.score, 140); assert.equal(g.phase, "success");
});

test("shoved treasure can be stolen and a moonstone goal rewards its last actual pusher", () => {
  const g = create("coin-heist"), [a, b] = g.players;
  place(a, g.vault); far(g, b); step(g, 2.1, [{ attack: true }, {}]); assert.equal(a.carry, 1);
  place(a, { x: 300, y: 250 }); place(b, { x: 330, y: 250 }); g.step(1 / 60, [{}, { attack: true }]);
  assert.equal(a.carry, 0); assert.equal(g.droppedSacks.length, 1);
  const sack = { ...g.droppedSacks[0] }; far(g, a); far(g, b); step(g, .5);
  place(b, sack); g.step(1 / 60); assert.equal(b.carry, 1);
  place(b, g.camp); g.step(1 / 60); assert.equal(b.progress, 1); assert.equal(b.score, 250); assert.equal(a.score, 0);
  const orb = create("orb-push"), [pusher, spectator] = orb.players;
  place(orb.orb, { x: 360, y: 245 }); place(pusher, { x: 334, y: 245 }); far(orb, spectator);
  const start = orb.orb.x; step(orb, .2, [{ x: 1 }, {}]); assert.ok(orb.orb.x > start);
  place(orb.orb, orb.orbGoal); orb.step(1 / 60);
  assert.equal(pusher.progress, 1); assert.equal(pusher.score, 150); assert.equal(spectator.progress, 0); assert.equal(spectator.score, 0);
});

test("sparks, stars, wisps and shelter arrival bonuses reward the individual who reaches them", () => {
  const sparks = create("survival"), [a, b] = sparks.players;
  far(sparks, a); place(b, { x: 500, y: 250 }); sparks.crystals = [{ x: 500, y: 250, readyAt: 0, phase: 0 }]; sparks.step(1 / 60);
  assert.ok(b.score > a.score + 39);
  const stars = create("meteor-catch"), [watcher, catcher] = stars.players;
  far(stars, watcher); place(catcher, { x: 500, y: 250 });
  stars.meteors = [{ x: 500, y: 250, age: 2.24, delay: 2.25, radius: 28, resolved: false }]; stars.step(1 / 60);
  assert.equal(catcher.progress, 1); assert.equal(watcher.progress, 0);
  const wisps = create("beacon-trail"), [distant, chaser] = wisps.players; far(wisps, distant);
  for (let frame = 0; frame < 110; frame++) { place(chaser, wisps.beacon); wisps.step(1 / 60); }
  assert.ok(chaser.progress >= 1); assert.equal(distant.progress, 0);
  const g = create("color-shelter"), [early, late] = g.players;
  place(early, g.safeZones[g.safeIndex]); far(g, late); step(g, 1); place(late, g.safeZones[g.safeIndex]); step(g, 5.6);
  assert.equal(early.progress, 1); assert.equal(late.progress, 1); assert.ok(early.score > late.score && late.score > 0);
});

test("rivals respawn after three seconds and a stable individual ranking settles once", () => {
  let finishes = 0;
  const g = create("survival", () => finishes++, [party[0]]), [human, bot] = g.players;
  for (const p of g.players) { p.hp = 1; p.invulnerable = 0; p.score = 100; g.hurt(p); }
  assert.ok(g.players.every((p) => p.hp === 0 && p.deaths === 1 && p.score === 50));
  step(g, 2.9); assert.equal(g.status, "active"); assert.ok(g.players.every((p) => p.hp === 0));
  step(g, .2); assert.ok(g.players.every((p) => p.hp === 3 && !p.downed && p.invulnerable > 0));
  human.score = bot.score = 400; human.progress = bot.progress = 3; human.deaths = bot.deaths = 0;
  assert.equal(g.rankPlayers()[0].id, 0); bot.progress = 4; assert.equal(g.rankPlayers()[0].id, 1);
  human.progress = 4; bot.deaths = 1; assert.equal(g.rankPlayers()[0].id, 0);
  bot.score = 500; g.time = g.duration - 1 / 60; g.step(1 / 60);
  assert.equal(g.status, "lost"); assert.equal(g.result.versus, true); assert.equal(g.result.winner.id, 1);
  assert.deepEqual(g.result.ranking.map((p) => p.id), [1, 0]); assert.equal(finishes, 1);
  const result = JSON.stringify(g.result); g.step(.25); g.finishVersus(); g.finish(true, "duplicate", "");
  assert.equal(finishes, 1); assert.equal(JSON.stringify(g.result), result);
});
