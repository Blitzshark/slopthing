import test from "node:test";
import assert from "node:assert/strict";
import { SPELL_IDS } from "../public/spells.js";
import { recognizeRune, sampleRune, identifyRune } from "../public/gestures.js";
test("25 different runes accept mouse/touch scale, modest rotation and drawing direction", () => {
  for (const id of SPELL_IDS) {
    const points = sampleRune(id);
    assert.ok(recognizeRune(id, points).ok, id);
    assert.ok(recognizeRune(id, [...points].reverse()).ok, id + " reversed");
    const angle = 0.18,
      c = Math.cos(angle),
      s = Math.sin(angle);
    const altered = points.map(([x, y], i) => [
      (x * c - y * s) * 1.7 + 0.2 + Math.sin(i) * 0.001,
      (x * s + y * c) * 1.7 + 0.3,
    ]);
    assert.ok(recognizeRune(id, altered).ok, id + " scaled");
  }
});
test("other spell patterns, taps, unfinished shapes, random scribbles and malicious points are rejected", () => {
  for (const id of SPELL_IDS) {
    assert.equal(identifyRune(sampleRune(id)).id, id);
    assert.equal(
      identifyRune(
        sampleRune(id),
        SPELL_IDS.filter((other) => other !== id),
      ).ok,
      false,
      id + " unavailable rune must never become an available weaker spell",
    );
  }
  for (const points of [
    [],
    [[0, 0]],
    Array(50).fill([0.5, 0.5]),
    Array(200).fill([0.2, 0.4]),
    [[Infinity, 1]],
    { toString: 0 },
  ])
    assert.equal(recognizeRune("fireball", points).ok, false);
  assert.equal(
    recognizeRune("fireball", sampleRune("fireball").slice(0, 20)).ok,
    false,
  );
});
