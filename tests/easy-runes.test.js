import test from "node:test";
import assert from "node:assert/strict";
import { identifyDrawing, resample } from "../public/gestures.js";
// Independent sketches rather than samples of the game's templates.
const sketches = {
  vines: [
    [0.35, -0.4],
    [0.1, -0.48],
    [-0.2, -0.4],
    [-0.35, -0.2],
    [-0.1, -0.04],
    [0.2, 0.08],
    [0.36, 0.24],
    [0.28, 0.4],
    [0.02, 0.48],
    [-0.32, 0.4],
  ],
  lifesteal: [
    [0, -0.15],
    [-0.18, -0.42],
    [-0.42, -0.38],
    [-0.5, -0.1],
    [-0.35, 0.2],
    [0, 0.5],
    [0.36, 0.18],
    [0.5, -0.12],
    [0.4, -0.4],
    [0.16, -0.43],
    [0, -0.15],
  ],
};
test("Bramble accepts an ordinary handwritten S and Siphon a plain heart without retracing", () => {
  for (const [id, sketch] of Object.entries(sketches)) {
    for (const reverse of [false, true])
      for (const noisy of [false, true]) {
        let points = resample(sketch, 90).map(([x, y], i) => [
          x * 0.3 + 0.5 + (noisy ? Math.sin(i) * 0.006 : 0),
          y * 0.3 + 0.5 + (noisy ? Math.cos(i * 0.7) * 0.006 : 0),
        ]);
        if (reverse) points.reverse();
        const result = identifyDrawing([points]);
        assert.equal(result.id, id, JSON.stringify(result));
        assert.ok(result.ok);
      }
  }
});
