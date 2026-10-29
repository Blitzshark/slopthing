import test from "node:test";
import assert from "node:assert/strict";
import {
  GRAPHICS_KEY,
  readGraphics,
  saveGraphics,
  QUALITY,
} from "../public/graphics-settings.js";
test("Low graphics persists independently of controls and invalid settings recover to High", () => {
  const data = new Map([["placeholder.keybinds.v1", "controls"]]),
    storage = {
      getItem: (key) => data.get(key) || null,
      setItem: (key, value) => data.set(key, value),
    };
  assert.equal(readGraphics(storage), "high");
  assert.equal(saveGraphics(storage, "low"), true);
  assert.equal(readGraphics(storage), "low");
  assert.equal(data.get("placeholder.keybinds.v1"), "controls");
  data.set(GRAPHICS_KEY, "broken JSON");
  assert.equal(readGraphics(storage), "high");
  data.set(GRAPHICS_KEY, JSON.stringify({ quality: "unsupported" }));
  assert.equal(readGraphics(storage), "high");
  assert.equal(QUALITY.low.post, false);
  assert.equal(QUALITY.low.shadows, false);
  assert.equal(QUALITY.low.clouds, false);
});
test("unavailable device storage does not prevent changing graphics for the session", () => {
  const blocked = {
    getItem() {
      throw Error("blocked");
    },
    setItem() {
      throw Error("blocked");
    },
  };
  assert.equal(readGraphics(blocked), "high");
  assert.equal(saveGraphics(blocked, "low"), false);
});
