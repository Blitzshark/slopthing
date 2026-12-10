const test = require("node:test"),
  assert = require("node:assert/strict");
const {
  Game,
  DEF,
  TOWERS,
  CELL: C,
  highGroundPlan,
  HIGH_TOWERS,
  water,
} = require("../public/core.js");
const { TowerPreview } = require("../public/almanac.js");
const { draft } = require("../public/expedition.js");





test("every ground tower rejects high ground and every high-ground tower rejects ordinary land", () => {
  for (const def of TOWERS.filter((d) => d.id !== "mimic")) {
    const g = new Game({ count: 1, seed: 431 });
    g.cash = 1e7;
    g.players[0].loadout[0] = def.id;
    const high = [...highGroundPlan(g.arena)][0].split(",").map(Number),
      wantsHigh = HIGH_TOWERS.has(def.id);
    g.setCursor(0, ...high);
    assert.equal(g.placement(0).ok, wantsHigh, def.id);
    let low;
    for (let r = 0; r < g.arena.rows && !low; r++)
      for (let c = 0; c < g.arena.cols; c++)
        if (
          !g.arena.roads.has(c + "," + r) &&
          !water(g.arena, c, r) &&
          !highGroundPlan(g.arena).has(c + "," + r)
        ) {
          low = [c, r];
          break;
        }
    g.setCursor(0, ...low);
    assert.equal(g.placement(0).ok, !wantsHigh, def.id);
  }
});
test("Mimic can only copy adjacent towers whose terrain requirement matches its placement", () => {
  const g = new Game({ count: 1, seed: 431 });
  g.cash = 1e7;
  g.arena.highGround = new Set(["4,7", "5,7"]);
  g.players[0].loadout = ["sniper", "scout", "mimic", "freezer", "tesla"];
  g.setCursor(0, 4, 7);
  assert.equal(g.place(0).ok, true);
  g.select(0, 1);
  g.setCursor(0, 4, 8);
  assert.equal(g.place(0).ok, true);
  assert.deepEqual(
    g.mimicCandidates(5, 7).map((t) => t.kind),
    ["sniper"],
  );
  assert.deepEqual(
    g.mimicCandidates(5, 8).map((t) => t.kind),
    ["scout"],
  );
  g.select(0, 2);
  g.setCursor(0, 5, 7);
  assert.equal(g.place(0).tower.kind, "sniper");
  g.setCursor(0, 5, 8);
  assert.equal(g.place(0).tower.kind, "scout");
});
