import test from "node:test";
import assert from "node:assert/strict";
import { Arena } from "../simulation.js";
import { sampleRune } from "../public/gestures.js";
const ticks = (a, n) => {
  for (let i = 0; i < n; i++) a.tick();
};
function duel() {
  const a = new Arena({ bots: 0 }),
    p = a.add("Caster"),
    q = a.add("Rival");
  a.join(p);
  a.join(q);
  ticks(a, 160);
  p.spells = ["fireball", "freeze", "shield"];
  q.spells = ["shield", "illusion", "dragon"];
  return { a, p, q };
}
test("duels anchor two players and only complete drawn runes spend energy and start cooldowns", () => {
  const { a, p, q } = duel();
  assert.notEqual(p.side, q.side);
  assert.equal(a.cast(p, 0), false);
  assert.equal(a.cast(p, 0, sampleRune("dragon")), false);
  assert.equal(p.mana, 100);
  assert.ok(a.cast(p, 0, sampleRune("fireball")));
  assert.equal(p.mana, 88);
  assert.equal(a.cast(p, 0, sampleRune("fireball")), false);
  assert.equal(a.cast(p, 3, sampleRune("meteor")), false);
});
test("projectiles cross the gap, freeze interrupts drawing, and a shield returns spells", () => {
  const { a, p, q } = duel();
  assert.ok(a.cast(p, 1, sampleRune("freeze")));
  q.drawing = { spell: "shield", start: a.time, updated: a.time, duration: 2 };
  ticks(a, 560);
  assert.ok(q.freeze > 0);
  assert.equal(q.drawing, null);
  ticks(a, 150);
  q.freeze = 0;
  p.cooldowns = {};
  assert.ok(a.cast(p, 0, sampleRune("fireball")));
  ticks(a, 600);
  assert.ok(a.cast(q, 0, sampleRune("shield")));
  ticks(a, 190);
  assert.ok(a.events.some((e) => e.type === "reflect" && e.owner === q.id));
  ticks(a, 760);
  assert.ok(p.health < 100);
  assert.equal(q.health, 90);
});
test("knockouts award rounds, reroll spells, and first to three rotates the map", () => {
  const { a, p, q } = duel();
  const previous = [...p.spells].sort().join(),
    map = a.mapId;
  a.hurt(q, 100, p.id);
  assert.equal(a.wins[0], 1);
  assert.equal(a.phase, "roundover");
  ticks(a, 250);
  assert.notEqual([...p.spells].sort().join(), previous);
  ticks(a, 160);
  a.hurt(q, 100, p.id);
  ticks(a, 410);
  a.hurt(q, 100, p.id);
  assert.equal(a.phase, "matchover");
  assert.equal(a.wins[0], 3);
  const previousMap = a.mapId;
  ticks(a, 490);
  assert.notEqual(a.mapId, previousMap);
  assert.deepEqual(a.wins, [0, 0]);
});
test("a human replaces the opposing bot and disconnecting brings a bot back", () => {
  const a = new Arena();
  const p = a.add("First");
  a.join(p);
  assert.equal([...a.players.values()].filter((p) => p.joined).length, 2);
  assert.equal([...a.players.values()].filter((p) => p.bot).length, 1);
  const q = a.add("Friend");
  a.join(q);
  assert.equal([...a.players.values()].filter((p) => p.bot).length, 0);
  assert.notEqual(p.side, q.side);
  a.remove(q.id);
  assert.equal([...a.players.values()].filter((p) => p.bot).length, 1);
  assert.equal([...a.players.values()].filter((p) => p.joined).length, 2);
});
test("illusion decoys and a dragon have real combat state and bounded lifetimes", () => {
  const { a, p, q } = duel();
  p.spells = ["illusion", "dragon", "shield"];
  a.cast(p, 0, sampleRune("illusion"));
  assert.equal(a.illusions.length, 3);
  p.mana = 100;
  a.cast(p, 1, sampleRune("dragon"));
  assert.equal(a.dragons.length, 1);
  ticks(a, 80);
  assert.ok(a.shots.some((b) => b.dragon));
  ticks(a, 680);
  assert.equal(a.illusions.length, 0);
  assert.equal(a.dragons.length, 0);
});
