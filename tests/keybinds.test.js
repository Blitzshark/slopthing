import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULTS,
  sanitizeBindings,
  assignBinding,
  keyLabel,
  validCode,
} from "../public/keybinds.js";
test("bindings accept keyboard and five mouse buttons, and reject browser-reserved input", () => {
  for (const code of ["KeyF", "Space", "Mouse0", "Mouse4", "ShiftRight", "Tab"])
    assert.ok(validCode(code));
  for (const code of ["Escape", "F5", "F11", "Mouse5", "<script>"])
    assert.ok(!validCode(code));
  assert.equal(keyLabel("Mouse1"), "Mouse 3");
  assert.equal(keyLabel("ArrowLeft"), "←");
});
test("a binding conflict swaps the displaced action, including alternate keys", () => {
  const original = sanitizeBindings(DEFAULTS),
    swapped = assignBinding(original, "fire", 0, "KeyR");
  assert.equal(swapped.fire[0], "KeyR");
  assert.equal(swapped.reload[0], "Mouse0");
  assert.equal(original.fire[0], "Mouse0");
  const alternate = assignBinding(swapped, "jump", 1, "ArrowUp");
  assert.equal(alternate.forward[1], "");
  assert.equal(alternate.jump[1], "ArrowUp");
});
test("saved bindings validate unknown data and deduplicate safely", () => {
  const b = sanitizeBindings({
    ...DEFAULTS,
    fire: ["Mouse4", "KeyT"],
    aim: ["Mouse4", "Escape"],
  });
  assert.deepEqual(b.fire, ["Mouse4", "KeyT"]);
  assert.deepEqual(b.aim, ["", ""]);
  const unbound = assignBinding(b, "fire", 0, "");
  assert.equal(unbound.fire[0], "");
  assert.deepEqual(sanitizeBindings(null), DEFAULTS);
});
test("new weapon defaults do not replace existing saved custom bindings", () => {
  const old = { ...DEFAULTS, settings: ["Digit3", ""], gunsmith: ["KeyB", ""] };
  delete old.sniper;
  delete old.rpg;
  old.shotgun = ["Digit4", ""];
  old.flash = ["Digit6", ""];
  old.axe = ["Digit7", ""];
  const migrated = sanitizeBindings(old);
  assert.equal(migrated.settings[0], "Digit3");
  assert.equal(migrated.sniper[0], "");
  assert.equal(migrated.rpg[0], "Digit5");
  assert.equal(migrated.shotgun[0], "Digit4");
  assert.equal(migrated.flash, undefined);
  assert.equal(migrated.axe, undefined);
});
