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
