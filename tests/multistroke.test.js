import test from "node:test";
import assert from "node:assert/strict";
import { SPELL_IDS } from "../public/spells.js";
import {
  sampleRune,
  identifyDrawing,
  compactDrawing,
  validDrawing,
  strokeLimit,
} from "../public/gestures.js";
import { Arena } from "../simulation.js";
test("all 25 runes accept reordered, reversed, gapped and uneven strokes", () => {
  for (const id of SPELL_IDS) {
    const p = sampleRune(id).map(([x, y], i) => [
      x + 0.025 * Math.sin(i * 0.7),
      y + 0.025 * Math.cos(i * 1.1),
    ]);
    const strokes =
      strokeLimit(id) > 1
        ? [p.slice(0, 30), p.slice(32, 64), p.slice(66)]
            .reverse()
            .map((s) => s.reverse())
        : [[...p].reverse()];
    const r = identifyDrawing(strokes);
    assert.ok(r.ok, id + JSON.stringify(r));
    assert.equal(r.id, id);
    assert.equal(
      identifyDrawing(
        strokes,
        SPELL_IDS.filter((s) => s !== id),
      ).ok,
      false,
    );
  }
});
test("broken drawings reject taps, scribbles, malformed and oversized ink", () => {
  for (const s of [
    [],
    [[[0, 0]]],
    [Array.from({ length: 100 }, (_, i) => [i % 2, 0.5 + Math.sin(i) * 0.1])],
  ])
    assert.equal(identifyDrawing(s).ok, false, JSON.stringify(s).slice(0, 80));
});
test("multi-stroke casts remain server-validated and do not charge for incorrect shapes", () => {
  const a = new Arena({ bots: 0 }),
    p = a.add("Caster"),
    q = a.add("Rival");
  a.join(p);
  a.join(q);
  a.phase = "active";
  p.spells = ["prism", "fireball"];
  const points = sampleRune("prism"),
    strokes = [points.slice(0, 33), points.slice(32, 65), points.slice(64)];
  assert.ok(a.cast(p, compactDrawing(strokes)));
  assert.equal(p.castSpell, "prism");
  assert.equal(p.mana, 75);
  assert.equal(
    a.cast(p, [
      [
        [0, 0],
        [1, 1],
      ],
    ]),
    false,
  );
  assert.equal(p.mana, 75);
  assert.ok(validDrawing(compactDrawing(strokes)));
});
test("maps are randomized on creation and change between adjacent rounds", () => {
  const seen = new Set();
  for (const v of [0.01, 0.21, 0.41, 0.61, 0.81]) {
    const a = new Arena({ random: () => v });
    seen.add(a.mapId);
    const old = a.mapId;
    a.round = 2;
    a.startRound();
    assert.notEqual(a.mapId, old);
  }
  assert.equal(seen.size, 5);
});

test("simple spells use one line and harder spells enforce their larger budgets", () => {
  for (const id of SPELL_IDS) {
    const points = sampleRune(id),
      n = strokeLimit(id) + 1,
      strokes = Array.from({ length: n }, (_, i) =>
        points.slice(
          Math.floor((i * (points.length - 1)) / n),
          Math.floor(((i + 1) * (points.length - 1)) / n) + 1,
        ),
      );
    assert.equal(
      identifyDrawing(strokes).ok,
      false,
      id + " exceeded line budget",
    );
  }
  assert.equal(strokeLimit("fireball"), 1);
  assert.equal(strokeLimit("prism"), 4);
  assert.equal(strokeLimit("dragon"), 6);
  assert.equal(strokeLimit("blackhole"), 10);
});
