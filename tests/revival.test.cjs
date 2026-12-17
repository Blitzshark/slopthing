"use strict";
const test = require("node:test"), assert = require("node:assert/strict"),
  C = require("../public/dungeon-core.js");

function openParty() {
  const g = new C.Game(C.profile(), "knight", 41, { party: [
    { classId: "knight", controller: "human" },
    { classId: "rogue", controller: "human" },
    { classId: "arcanist", controller: "ai" },
  ] });
  Object.assign(g.room, { type: "test", cleared: true, exits: [], fixtures: [], terrain: [], pendingSpawns: [] });
  g.room.tiles = Array.from({ length: g.room.h }, (_, y) => Array.from({ length: g.room.w }, (_, x) => x === 0 || y === 0 || x === g.room.w - 1 || y === g.room.h - 1 ? 1 : 0));
  g.enemies = g.room.enemies = []; g.drops = g.room.drops = []; g.hazards = []; g.projectiles = [];
  g.cinematic = g.encounter = null;
  g.players.forEach((p, i) => Object.assign(p, { x: 10 + i * 5, y: 15, iframes: 0 }));
  return g;
}
function wait(g, seconds) { for (let i = 0; i < Math.round(seconds * 60); i++) g.advance(1 / 60); }

test("revive circles require a living helper within about one tile and reset when that helper leaves", () => {
  const g = openParty(), [helper, fallen, distant] = g.players;
  g._hurt(1e9, undefined, undefined, 1);
  helper.hp = 1;
  Object.assign(helper, { x: fallen.x + 1.2, y: fallen.y });
  wait(g, 3.2);
  assert.equal(fallen.hp, 0);
  assert.equal(fallen.reviveProgress || 0, 0);
  helper.x = fallen.x + 1;
  wait(g, 1.5);
  assert.equal(fallen.downed, true);
  assert.ok(fallen.reviveProgress >= 1.4 && fallen.reviveProgress <= 1.6);
  assert.equal(fallen.beingRevived, true);
  helper.x = fallen.x + 1.2;
  wait(g, .1);
  assert.equal(fallen.reviveProgress, 0);
  assert.equal(fallen.beingRevived, false);
  helper.x = fallen.x + 1;
  wait(g, 2.9);
  assert.equal(fallen.hp, 0);
  wait(g, .2);
  assert.equal(fallen.downed, false);
  assert.equal(fallen.hp, Math.round(fallen.maxHp * .35));
  assert.equal(helper.hp, 1);
  assert.equal(distant.hp, distant.maxHp);
  assert.ok(fallen.iframes > 0, "the revived ally gets time to leave the body");
});

test("two nearby helpers do not shorten the three-second automatic revive", () => {
  const g = openParty(), [left, fallen, right] = g.players;
  g._hurt(1e9, undefined, undefined, 1);
  Object.assign(left, { x: fallen.x - .9, y: fallen.y });
  Object.assign(right, { x: fallen.x + .9, y: fallen.y });
  wait(g, 1.6);
  assert.equal(fallen.hp, 0);
  assert.ok(fallen.reviveProgress < 1.7);
  wait(g, 1.5);
  assert.equal(fallen.downed, false);
  assert.equal(left.hp, left.maxHp);
  assert.equal(right.hp, right.maxHp);
});
