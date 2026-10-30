import test from "node:test";
import assert from "node:assert/strict";
import { SPELLS, SPELL_IDS, randomSpells } from "../public/spells.js";
test("only the requested five spells exist and every spawn has three distinct, changed spells", () => {
  assert.deepEqual([...SPELL_IDS].sort(), [
    "dragon",
    "fireball",
    "freeze",
    "illusion",
    "shield",
  ]);
  let previous = [];
  for (let i = 0; i < 250; i++) {
    const next = randomSpells(previous);
    assert.equal(next.length, 3);
    assert.equal(new Set(next).size, 3);
    assert.ok(next.every((id) => SPELLS[id]));
    if (previous.length)
      assert.notEqual([...next].sort().join(), [...previous].sort().join());
    previous = next;
  }
  assert.notDeepEqual(
    randomSpells(["freeze", "fireball", "shield"], () => 0).sort(),
    ["freeze", "fireball", "shield"].sort(),
  );
});
