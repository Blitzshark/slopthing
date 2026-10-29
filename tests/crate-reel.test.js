import test from "node:test";
import assert from "node:assert/strict";
import { reelItems } from "../public/crate-reel.js";
test("crate reel centers the server-selected skin and keeps other frames weapon-specific", () => {
  const reel = reelItems("pistol", "cosmic", () => 0.985);
  assert.equal(reel.items[reel.index].id, "cosmic");
  assert.ok(reel.items.every((s) => s.id !== "bazooka"));
  assert.equal(reel.items.length, 42);
  assert.throws(() => reelItems("rpg", "forged"), /Invalid server reward/);
});
