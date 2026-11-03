import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { piece, weapon, viewmodel } from "../public/models.js";
import { PIECES } from "../public/rules.js";
test("all six chess pieces, guns and first-person hands have finite visible geometry", () => {
  for (const type of Object.keys(PIECES))
    for (const root of [
      piece(type, "w"),
      piece(type, "b"),
      weapon(type),
      viewmodel(type, "w"),
    ]) {
      const bounds = new T.Box3().setFromObject(root),
        size = bounds.getSize(new T.Vector3());
      assert.ok(
        size.toArray().every((n) => Number.isFinite(n) && n > 0),
        type,
      );
      let triangles = 0;
      root.traverse((o) => {
        if (o.isMesh) {
          triangles++;
          assert.ok(
            o.geometry.attributes.position.array.every(Number.isFinite),
          );
          o.geometry.dispose();
        }
      });
      assert.ok(triangles >= 3);
    }
});
