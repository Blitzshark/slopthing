import test from "node:test";
import assert from "node:assert/strict";
import { Arena } from "../arena.js";
import { BOSSES } from "../public/boss-shared.js";
function setup(id, seed = 42, cinematics = false) {
  const a = new Arena({
    tutorials: false,
    objectiveDelay: 0,
    slots: 1,
    botFill: false,
    seed,
    cinematics,
    bosses: [id],
  });
  const p = a.join("p");
  a.cinematic = null;
  a.sceneQueue = [];
  p.inv = 100;
  return [a, p, a.encounter];
}
test("objective layouts and requirements vary by seed and always remain in bounds", () => {
  for (const b of BOSSES) {
    const layouts = [];
    for (const seed of [1, 42, 125, 888]) {
      const [a, p, e] = setup(b.id, seed);
      layouts.push(JSON.stringify(e.objects));
      assert.ok(e.objects.length > 0);
      for (const o of e.objects) {
        assert.ok(o.x >= 250 && o.x <= 3150);
        assert.ok(o.y >= 250 && o.y <= 2250);
      }
      assert.ok(["Standard", "Hard", "Extreme"].includes(e.challenge));
      assert.ok(e.required >= 1);
    }
    assert.ok(new Set(layouts).size > 1, b.id);
  }
});
test("collecting items, activating objectives and breaking shields never pause combat", () => {
  {
    const [a, p, e] = setup("eclipse", 42, true);
    p.realm = 1;
    const crystal = e.objects.find(
      (o) => o.kind === "rift-crystal" && o.realm === 1,
    );
    p.x = crystal.x;
    p.y = crystal.y;
    e.step(a, 0.05);
    assert.equal(p.carried, 1);
    assert.equal(a.cinematic, null);
    assert.equal(a.snapshot().players[0].carried, 1);
  }
  {
    const [a, p, e] = setup("thorn", 42, true);
    const seed = e.objects.find((o) => o.kind === "burning-seed");
    p.x = seed.x;
    p.y = seed.y;
    p.input.revive = true;
    e.step(a, 0.05);
    assert.equal(p.carried, 1);
    assert.equal(a.cinematic, null);
  }
  {
    const [a, p, e] = setup("ember", 42, true);
    e.active = false;
    e.objects = [];
    e.activate(a);
    assert.equal(a.cinematic, null);
    a.cinematic = null;
    e.complete(a, e.objects[0]);
    assert.equal(a.cinematic, null);
    e.expose(a);
    assert.equal(a.cinematic, null);
  }
});
test("random dimension routes remain navigable for companions", () => {
  for (const seed of [1, 42, 125]) {
    const a = new Arena({
      tutorials: false,
      objectiveDelay: 0,
      cinematics: false,
      slots: 4,
      bosses: ["eclipse"],
      seed,
    });
    a.cinematic = null;
    for (const p of a.players.values()) p.hp = p.maxHp = 10000;
    for (let t = 0; t < 240 && !a.encounter.solved; t += 1 / 60) a.step(1 / 60);
    assert.equal(a.encounter.solved, true, "seed " + seed);
  }
});
