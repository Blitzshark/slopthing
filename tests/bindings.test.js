import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_BINDINGS,
  normalizeBindings,
  rebind,
  keyLabel,
  validCode,
} from "../public/bindings.js";
test("controls support keyboard and mouse, preserve defaults, and reject malformed saved input", () => {
  assert.deepEqual(normalizeBindings(null), DEFAULT_BINDINGS);
  for (const code of ["KeyG", "Mouse2", "ShiftRight", "Space", "ArrowUp"])
    assert.equal(validCode(code), true);
  for (const code of ["Escape", "__proto__", "<script>", "Mouse99", null])
    assert.equal(validCode(code), false);
  const b = normalizeBindings({ attack: "bad", interact: "KeyG" });
  assert.equal(b.attack, "Mouse0");
  assert.equal(b.interact, "KeyG");
  assert.equal(keyLabel("Mouse2"), "RMB");
});
test("rebinding a conflict swaps controls and survives serialization without duplicate assignments", () => {
  const b = rebind(DEFAULT_BINDINGS, "interact", "KeyF");
  assert.equal(b.interact, "KeyF");
  assert.equal(b.primary, "KeyE");
  assert.deepEqual(normalizeBindings(JSON.parse(JSON.stringify(b))), b);
  const c = rebind(b, "attack", "Mouse2");
  assert.equal(c.attack, "Mouse2");
  assert.equal(new Set(Object.values(c)).size, Object.keys(c).length);
  assert.equal(rebind(b, "__proto__", "KeyX"), b);
});
