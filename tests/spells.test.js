import test from "node:test";
import assert from "node:assert/strict";
import { SPELLS, SPELL_IDS, randomSpells } from "../public/spells.js";
test("25 spells roll five distinct spells with affordable offense and guaranteed reactive defense", () => {
  assert.equal(SPELL_IDS.length, 25);
  let previous = [];
  for (let i = 0; i < 250; i++) {
    const next = randomSpells(previous);
    assert.equal(next.length, 5);
    assert.equal(new Set(next).size, 5);
    assert.ok(next.every((id) => SPELLS[id]));
    assert.ok(next.includes("shield"));
    assert.ok(next.some((id) => SPELLS[id].cinematic));
    assert.ok(next.includes("fireball") || next.includes("spark"));
    if (previous.length)
      assert.notEqual([...next].sort().join(), [...previous].sort().join());
    previous = next;
  }
  assert.notDeepEqual(
    randomSpells(["freeze", "fireball", "shield"], () => 0).sort(),
    ["freeze", "fireball", "shield"].sort(),
  );
});
