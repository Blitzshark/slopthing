import test from "node:test";
import assert from "node:assert/strict";
import {
  drawAbility,
  drawMelee,
  drawProjectile,
} from "../public/boss-effects.js";
import { createArt } from "../public/boss-art.js";
// Canvas throws on negative radii. Model that browser contract in this regression.
function canvasContext() {
  const radius = (...args) => {
    assert.ok(args[2] >= 0, "negative radius");
    if (args.length > 6) assert.ok(args[3] >= 0, "negative y radius");
  };
  return new Proxy(
    {
      arc: radius,
      ellipse: radius,
      createRadialGradient: () => ({ addColorStop() {} }),
    },
    { get: (o, k) => (k in o ? o[k] : () => {}) },
  );
}
test("impact expiry never draws negative radii or stops rendering", () => {
  const ctx = canvasContext();
  const art = createArt(ctx);
  for (const progress of [0, 0.5, 0.999, 1, 1.001, 1.2, 2])
    for (const kind of [
      "arcane",
      "meteor",
      "slash",
      "frost",
      "void",
      "shield-wave",
      "thunderstrike",
    ])
      assert.doesNotThrow(() =>
        drawAbility(
          ctx,
          art,
          { kind, x: 0, y: 0, r: 150, color: "#aabbcc", impact: true },
          5,
          progress,
        ),
      );
});
test("ellipse helper safely handles zero and expired radii", () => {
  const art = createArt(canvasContext());
  assert.doesNotThrow(() => art.ellipse(0, 0, -1, -3, "#fff"));
});

test("melee and projectile drawings remain valid across all movesets", () => {
  const c = canvasContext(),
    a = createArt(c);
  for (const kind of [
    "swordsman",
    "magician",
    "defender",
    "ember",
    "frost",
    "storm",
    "eclipse",
  ]) {
    assert.doesNotThrow(() =>
      drawMelee(c, a, { kind, x: 0, y: 0, color: "#aabbcc" }, 0.5),
    );
    for (const enemy of [true, false])
      assert.doesNotThrow(() =>
        drawProjectile(
          c,
          a,
          { kind, enemy, vx: 100, vy: 0, color: "#aabbcc" },
          0,
          0,
          1,
        ),
      );
  }
});
