const test = require("node:test"),
  assert = require("node:assert/strict");
const { Game, DEF, TOWERS } = require("../public/core.js");
const removed = ["gatling", "firework-stand", "flare-lantern"];
test("removed towers leave the roster and all randomized drafts", () => {
  assert.equal(TOWERS.length, 28);
  for (const k of removed) assert.equal(DEF[k], undefined);
  for (let seed = 0; seed < 100; seed++) {
    const g = new Game({ count: 2, randomized: true, seed });
    g.wave = 12;
    g.initializeDraft();
    for (const p of g.players) {
      assert.equal(p.loadout.length, 5);
      assert.ok(p.loadout.every((k) => !removed.includes(k) && DEF[k]));
    }
  }
});
test("4.29 saves refund removed towers once, clean effects, and preserve random offers and redraws", () => {
  for (const shared of [true, false]) {
    const g = new Game({ count: 2, randomized: true, shared, seed: 429 });
    g.rerollDraft(0);
    const save = JSON.parse(JSON.stringify(g.serialize()));
    delete save.data.release430Revision;
    save.data.players[0].loadout = [
      "gatling",
      "firework-stand",
      "flare-lantern",
      "tesla",
      "farm",
    ];
    save.data.towers = removed.map((kind, i) => ({
      id: "old" + i,
      kind,
      owner: i === 1 ? 1 : 0,
      level: 3,
      spent: 100 + i * 100,
      x: 120,
      y: 120,
      c: 2,
      r: 2,
    }));
    save.data.shots = [{ kind: "gatling", sourceKind: "gatling" }];
    save.data.fields = [{ sourceKind: "flare-lantern" }];
    const r = Game.restore(save);
    assert.ok(r);
    assert.equal(r.towers.length, 0);
    assert.equal(r.shots.length, 0);
    assert.equal(r.fields.length, 0);
    assert.equal(r.randomized, true);
    assert.deepEqual(r.baseOffers, g.baseOffers);
    assert.deepEqual(r.draftRolls, g.draftRolls);
    assert.ok(
      r.players[0].loadout.every((k) => DEF[k] && !removed.includes(k)),
    );
    assert.equal(r.balance(0) - g.balance(0), shared ? 600 : 400);
    assert.equal(r.balance(1) - g.balance(1), shared ? 600 : 200);
    const again = Game.restore(JSON.parse(JSON.stringify(r.serialize())));
    assert.ok(again);
    assert.equal(again.balance(0), r.balance(0));
    assert.equal(again.balance(1), r.balance(1));
  }
});
