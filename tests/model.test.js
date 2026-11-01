import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import * as T from "three";
test("survivor is the original uploaded gun-game human with its skin, skeleton and animation", () => {
  const bytes = readFileSync(
      new URL("../assets/source/j-toastie/HumanTemplate.fbx", import.meta.url),
    ),
    j = JSON.parse(
      readFileSync(new URL("../public/models/survivor.json", import.meta.url)),
    );
  assert.equal(
    j.object.userData.sha256,
    createHash("sha256").update(bytes).digest("hex"),
  );
  const root = new T.ObjectLoader().parse(j);
  let skinned = 0,
    bones = 0;
  root.traverse((o) => {
    if (o.isSkinnedMesh) {
      skinned++;
      assert.ok(o.geometry.attributes.skinWeight);
      assert.ok(o.geometry.attributes.color);
    }
    if (o.isBone) bones++;
  });
  assert.ok(skinned > 0 && bones > 40);
  assert.ok(root.animations[0].duration > 0);
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (o.isSkinnedMesh) {
      o.skeleton.update();
      o.computeBoundingBox();
    }
  });
  const bounds = new T.Box3().setFromObject(root),
    size = bounds.getSize(new T.Vector3());
  assert.ok(size.y > 1.7 && size.y < 1.9);
});
