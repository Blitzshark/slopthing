import { drawFireEffect, drawFireQte } from "../public/combat-vfx.js";
import test from "node:test";
import assert from "node:assert/strict";
import {
  drawAbility,
  drawMelee,
  drawProjectile,
} from "../public/boss-effects.js";
import { BOSSES } from "../public/boss-shared.js";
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

test("all eight boss silhouettes, objective models and minion models render safely", () => {
  const c = canvasContext(),
    a = createArt(c);
  for (const b of BOSSES)
    assert.doesNotThrow(() =>
      a.boss({ ...b, x: 0, y: 0, angle: 0, phase: 2, shielded: true }, 1),
    );
  for (const type of [
    "crystal",
    "ember-guard",
    "storm-mote",
    "sand-shade",
    "rift-hound",
    "sporeling",
    "drone",
    "reef-guard",
    "echo",
  ])
    assert.doesNotThrow(() =>
      a.minion({ x: 0, y: 0, type, hp: 50, maxHp: 100 }, 1, "#aabbcc"),
    );
  for (const kind of [
    "portal",
    "rift-crystal",
    "ice-lock",
    "seal",
    "vent",
    "relay",
    "root-heart",
    "burning-seed",
    "anchor",
    "drain",
    "obstacle",
  ])
    assert.doesNotThrow(() =>
      a.objective(
        {
          kind,
          x: 0,
          y: 0,
          r: 115,
          realm: 1,
          active: true,
          progress: 1,
          hp: 50,
          maxHp: 100,
          order: 0,
        },
        1,
      ),
    );
});

test("fallen allies and every cinematic render safely", () => {
  const a = createArt(canvasContext());
  for (const baseKit of ["swordsman", "magician", "defender"])
    for (const dead of [false, true])
      for (const time of [0, 0.2, 1])
        assert.doesNotThrow(() =>
          a.player(
            {
              id: "ally",
              kit: baseKit,
              baseKit,
              x: 0,
              y: 0,
              fallenAt: 0,
              down: dead ? 0 : 20,
              dead,
              color: "#aabbcc",
            },
            time,
          ),
        );
  for (const b of BOSSES)
    for (const kind of [
      "intro",
      "objective",
      "shield",
      "phase",
      "transformation",
      "ultimate",
      "victory",
      "wipe",
    ])
      for (const p of [0, 0.5, 1])
        assert.doesNotThrow(() =>
          a.cinematic({ kind, boss: b.id, color: b.color, x: 0, y: 0 }, p),
        );
});

test("carrier indicators render without altering character state", () => {
  const a = createArt(canvasContext()),
    p = { x: 0, y: 0, carried: 3, carrierKind: "crystal" };
  assert.doesNotThrow(() => a.carrier(p, 1));
  assert.equal(p.carried, 3);
  assert.doesNotThrow(() => a.carrier({ ...p, carrierKind: "seed" }, 2));
});

test("portal floor cache reuses all three dimension canvases", () => {
  const previous = globalThis.document;
  let allocated = 0;
  globalThis.document = {
    createElement: () => {
      allocated++;
      return { width: 0, height: 0, getContext: () => canvasContext() };
    },
  };
  try {
    const a = createArt(canvasContext()),
      main = a.prepareFloor(3),
      garden = a.prepareFloor(4),
      glass = a.prepareFloor(7);
    for (let i = 0; i < 10; i++) {
      assert.equal(a.prepareFloor(3), main);
      assert.equal(a.prepareFloor(4), garden);
      assert.equal(a.prepareFloor(7), glass);
    }
    assert.equal(allocated, 3);
    a.prepareFloor(0);
    assert.equal(main.canvas.width, 1);
  } finally {
    globalThis.document = previous;
  }
});

test("later-stage task props render through active, closed and completed states", () => {
  const a = createArt(canvasContext());
  for (const visual of [
    "vial",
    "battery",
    "bellows",
    "brazier",
    "mirror",
    "core",
    "pod",
    "parasite",
    "soil",
    "bell",
    "sigil",
    "clock",
    "hourglass",
    "rune",
    "fuse",
    "wheel",
    "rift",
    "relay",
  ])
    for (const active of [true, false])
      for (const time of [0, 1, 100])
        assert.doesNotThrow(() =>
          a.objective(
            {
              id: "trial",
              kind: "trial-hit",
              visual,
              x: 0,
              y: 0,
              realm: 0,
              active,
              label: "TASK",
              order: 1,
              hp: 50,
              maxHp: 100,
              progress: 1,
              workRequired: 4,
            },
            time,
          ),
        );
});

test("fire effects and timing circles keep finite geometry and balanced canvas state", () => {
  const c = canvasContext();
  let depth = 0;
  c.globalAlpha = 1;
  c.save = () => depth++;
  c.restore = () => {
    depth--;
    assert.ok(depth >= 0);
  };
  const a = createArt(c);
  for (const kind of [
    "flame-rend",
    "fire-ground",
    "heat-wave",
    "heat-ground",
    "incineration-blast",
    "incineration-ground",
    "incineration-charge",
    "fire-dash",
    "combo-start",
    "combo-perfect",
    "combo-miss",
    "fire-projectile",
  ])
    for (const progress of [0, 0.5, 0.999, 1, 1.2]) {
      drawFireEffect(
        c,
        a,
        {
          kind,
          x: 0,
          y: 0,
          x2: 300,
          y2: 0,
          angle: 0.7,
          r: 230,
          shape: kind.startsWith("incineration") ? "beam" : "cone",
          length: 820,
          width: 220,
          level: 2,
        },
        5,
        progress,
      );
      assert.equal(depth, 0, kind);
    }
  for (const time of [0, 0.5, 0.75, 1.2]) {
    drawFireQte(c, a, { key: "KeyJ", at: 0.75, opens: 0 }, time, 100, 100);
    assert.equal(depth, 0);
  }
});
