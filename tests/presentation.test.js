import test from "node:test";
import assert from "node:assert/strict";
import { combatAppearance } from "../public/shared.js";
import {
  DEFAULT_BINDINGS,
  validBinding,
  keyLabel,
} from "../public/controls.js";
import { createMap } from "../public/maps.js";
import { findPath } from "../navigation.js";

test("opponents are red for either observer team while teammates retain customization", () => {
  for (const team of ["red", "blue"]) {
    const custom = { shirt: "#123456", pants: "#abcdef" };
    const friendly = combatAppearance({ team, appearance: custom }, team);
    const enemy = combatAppearance(
      { team: team === "red" ? "blue" : "red", appearance: custom },
      team,
    );
    assert.equal(friendly.shirt, custom.shirt);
    assert.equal(friendly.enemy, false);
    assert.equal(enemy.shirt, "#a34b43");
    assert.equal(enemy.enemy, true);
  }
});
test("fire defaults to left mouse and saved bindings accept keyboard and all five mouse buttons", () => {
  assert.equal(DEFAULT_BINDINGS.fire, "Mouse0");
  for (const code of [
    "Mouse0",
    "Mouse1",
    "Mouse2",
    "Mouse3",
    "Mouse4",
    "KeyH",
    "Space",
  ])
    assert.equal(validBinding(code), true);
  for (const code of ["Mouse5", "Mouse-1", "Key<script>", ""])
    assert.equal(validBinding(code), false);
  assert.equal(keyLabel("Mouse0"), "Left mouse");
  assert.equal(keyLabel("Mouse2"), "Right mouse");
});
test("Old Quarter has connected rooms, objectives and flanking routes with collision-safe spawn exits", () => {
  for (const seed of [1, 81, 123]) {
    const map = createMap("district", seed);
    assert.ok(map.boxes.filter((b) => b.kind === "architecture").length >= 40);
    for (const start of [
      { x: -44, z: 0 },
      { x: 44, z: 0 },
    ])
      for (const [x, z] of [
        [28, 24],
        [28, -24],
        [-28, 24],
        [-28, -24],
        [0, 0],
        [0, 15],
        [-16, -18],
        [18, -18],
        [-44, 28],
        [44, -28],
      ]) {
        const path = findPath(map, start, { x, z });
        assert.ok(path.length, `missing route ${seed} ${x},${z}`);
        const end = path.at(-1);
        assert.ok(
          Math.hypot(end.x - x, end.z - z) < 3,
          `inaccessible destination ${seed} ${x},${z}`,
        );
      }
  }
});

test("recoil springs settle identically at different render frame rates", async () => {
  const { spring } = await import("../public/animation.js");
  const results = [];
  for (const hz of [30, 60, 144]) {
    let p = 0,
      v = 4.2;
    for (let i = 0; i < hz; i++) [p, v] = spring(p, v, 1 / hz);
    results.push([p, v]);
  }
  for (const r of results) {
    assert.ok(Math.abs(r[0] - results[0][0]) < 1e-10);
    assert.ok(Math.abs(r[1] - results[0][1]) < 1e-10);
  }
});
test("six weapons and the banana RPG skin have two different complete inspect timelines", async () => {
  const { INSPECTS, inspectPose } = await import("../public/animation.js");
  for (const id of [
    "revolver",
    "rpg",
    "marksman",
    "banana",
    "sniper",
    "smg",
    "shotgun",
  ]) {
    assert.equal(INSPECTS[id].length, 2);
    assert.notDeepEqual(inspectPose(id, 0, 0.9), inspectPose(id, 1, 0.9));
    assert.deepEqual(inspectPose(id, 0, 10), {});
    for (let t = 0; t < 3.1; t += 0.05)
      assert.ok(Object.values(inspectPose(id, 0, t)).every(Number.isFinite));
  }
});
test("remote motion interpolation handles wrapped aim and limits extrapolation during packet loss", async () => {
  const { sampleMotion, correctionTarget } =
    await import("../public/motion.js");
  const a = {
      time: 1000,
      x: 0,
      y: 0,
      z: 0,
      yaw: 3.1,
      pitch: 0,
      vx: 5,
      vz: 0,
      vy: 0,
    },
    b = { ...a, time: 1100, x: 0.5, yaw: -3.1 };
  const mid = sampleMotion([a, b], 1050);
  assert.equal(mid.x, 0.25);
  assert.ok(Math.abs(mid.yaw - Math.PI) < 0.01);
  assert.ok(sampleMotion([a, b], 9000).x <= 0.81);
  const map = {
    boxes: [{ id: "wall", x: 1, y: 1, z: 0, w: 1, h: 2, d: 2 }],
    destroyed: [],
  };
  assert.deepEqual(correctionTarget({ ...a, x: 0 }, 500, map), { x: 0, z: 0 });
});

test("Dust routes link both spawns to A, B, mid and the opposing spawn", () => {
  const map = createMap("dust", 81);
  assert.ok(map.boxes.some((b) => b.kind === "wooddoor"));
  assert.ok(map.boxes.some((b) => b.ramp));
  for (const start of [
    { x: -22, z: 36 },
    { x: 20, z: -39 },
  ])
    for (const to of [
      ...map.secureSites,
      { x: 27, z: -38 },
      { x: -22, z: 36 },
    ]) {
      if (Math.hypot(start.x - to.x, start.z - to.z) < 3) continue;
      const path = findPath(map, start, to),
        end = path.at(-1);
      assert.ok(end);
      assert.ok(Math.hypot(end.x - to.x, end.z - to.z) < 3);
    }
});
