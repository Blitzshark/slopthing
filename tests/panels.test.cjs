"use strict";
const test = require("node:test"), assert = require("node:assert/strict"),
  C = require("../public/dungeon-core.js"), Panels = require("../public/dungeon-panels.js"),
  Dialogue = require("../public/dialogue.js"), Story = require("../public/story.js");
const party = [{ classId: "knight", controller: "human" }, { classId: "arcanist", controller: "ai" }, { classId: "rogue", controller: "human" }];
const create = () => new C.Game(C.profile(), "knight", 41, { party });

test("the discovery map hides unknown rooms and the contents of discovered but unvisited rooms", () => {
  const g = create(), hidden = g.rooms.find((r) => !r.discovered && !r.visited), unexplored = g.rooms.find((r) => r.discovered && !r.visited);
  assert.ok(hidden && unexplored);
  hidden.name = "SECRET ROOM CONTENT"; unexplored.name = "UNREAD ROOM CONTENT";
  const model = Panels.buildMap(g), ids = new Set(model.rooms.map((r) => r.id));
  assert.equal(ids.has(hidden.id), false);
  assert.doesNotMatch(JSON.stringify(model), /SECRET ROOM CONTENT|UNREAD ROOM CONTENT/);
  const unknown = model.rooms.find((r) => r.id === unexplored.id);
  assert.equal(unknown.name, "Unexplored"); assert.equal(unknown.type, "unknown");
  assert.equal(unknown.tiles, null); assert.deepEqual(unknown.fixtures, []);
  assert.ok(model.links.every((link) => ids.has(link.from) && ids.has(link.to)));
  const links = model.links.map((link) => [link.from, link.to].sort().join("/"));
  assert.equal(new Set(links).size, links.length);
});

test("visited map rooms contain their actual floor geometry and independent positions for all three party members", () => {
  const g = create(); g._enter("hall");
  g.players[2].hp = 0;
  const model = Panels.buildMap(g), room = model.rooms.find((r) => r.current);
  assert.equal(room.id, g.room.id); assert.equal(room.name, g.room.name);
  assert.deepEqual(room.tiles, g.room.tiles);
  const original = g.room.tiles[2][2]; room.tiles[2][2] = 1 - original;
  assert.equal(g.room.tiles[2][2], original, "reading a map must not mutate the dungeon");
  assert.equal(model.markers.length, 3);
  for (let index = 0; index < 3; index++) {
    const marker = model.markers.find((m) => m.index === index), p = g.players[index];
    assert.deepEqual(marker, { roomId: g.room.id, x: p.x, y: p.y, index, down: p.hp <= 0, controller: p.controller });
  }
});

test("inventory details and equipment actions belong to the selected party member", () => {
  const g = create(), item = g.makeItem("weapon", "thorncaster", "rare", 2);
  item.name = "Third member's relic <safe>"; g.players[2].inventory.push(item);
  const html = Panels.inventoryHTML(g, 2, 1), other = Panels.inventoryHTML(g, 0, 0);
  assert.ok(html.includes(item.id)); assert.match(html, /Third member&#39;s relic &lt;safe&gt;/);
  assert.ok(!other.includes(item.id));
  assert.equal((html.match(/role="gridcell"/g) || []).length, 36);
  const health = g.players[0].hp;
  assert.equal(g.equip(item.id, 2), true);
  assert.equal(g.players[2].weaponId, "thorncaster");
  assert.equal(g.players[0].weaponId, "iron_sword"); assert.equal(g.players[0].hp, health);
});

test("editable dialogue supplies every chapter variant without changing saved choice IDs", () => {
  assert.equal(Dialogue.variantCount, Story.variantCount);
  for (const id of ["awakening", "bargain", "archive", "ending"]) {
    assert.equal(Dialogue.variants[id].length, Dialogue.variantCount);
    assert.equal(Dialogue.titles[id].length, Dialogue.variantCount);
    for (const lines of Dialogue.variants[id]) assert.ok(lines.length === 3 && lines.every((line) => typeof line === "string" && line.length > 0));
    for (const choice of Dialogue.chapters[id].choices) assert.ok(["rescue", "focus", "supplies", "cursed", "continue"].includes(choice.id));
  }
  const g = create(); g.story.variant = 3;
  const scene = new Story(g, "awakening");
  assert.equal(scene.title, Dialogue.titles.awakening[3]);
  assert.deepEqual(scene.chapter.lines.map((line) => line[1]), Dialogue.variants.awakening[3]);
});
