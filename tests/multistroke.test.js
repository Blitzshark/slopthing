import test from "node:test";
import assert from "node:assert/strict";
import { SPELL_IDS } from "../public/spells.js";
import {
  sampleRune,
  identifyDrawing,
  compactDrawing,
  validDrawing,
  strokeLimit,
  effectiveStrokeCount,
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
      effectiveStrokeCount(strokes) <= strokeLimit(id),
      id + " distinct line budget",
    );
  }
  assert.equal(strokeLimit("fireball"), 1);
  assert.equal(strokeLimit("prism"), 4);
  assert.equal(strokeLimit("dragon"), 6);
  assert.equal(strokeLimit("blackhole"), 10);
});
test("retracing every rune neither changes recognition nor consumes more lines", () => {
  for (const id of SPELL_IDS) {
    const p = sampleRune(id);
    const r = identifyDrawing([[...p, ...p.slice().reverse(), ...p]]);
    assert.equal(r.id, id, id);
    assert.ok(r.ok, id);
    assert.equal(r.lines, 1);
    assert.equal(effectiveStrokeCount([p, p.slice().reverse(), p]), 1);
  }
});
test("advanced sigils allow substantial rotation, uneven proportions and hand wobble", () => {
  for (const id of ["meteor", "dragon", "phoenix", "blackhole", "golem"]) {
    const p = sampleRune(id).map(([x, y], i) => {
      x -= 0.5;
      y -= 0.5;
      return [
        0.5 +
          x * 1.1 * Math.cos(0.5) -
          y * 0.85 * Math.sin(0.5) +
          0.012 * Math.sin(i),
        0.5 +
          x * 1.1 * Math.sin(0.5) +
          y * 0.85 * Math.cos(0.5) +
          0.012 * Math.cos(i * 0.8),
      ];
    });
    const r = identifyDrawing([p]);
    assert.ok(r.ok, id);
    assert.equal(r.id, id);
  }
});
