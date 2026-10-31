import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import * as T from "three";
import { WANDS, WAND_IDS } from "../public/cosmetics.js";
const manifest = JSON.parse(
  readFileSync(
    new URL("../assets/source/wands/manifest.json", import.meta.url),
  ),
);
test("all 20 uploaded cosmetics retain their source, normalized grip and valid materials", () => {
  assert.equal(WANDS.length, 20);
  assert.equal(new Set(WAND_IDS).size, 20);
  for (const entry of manifest) {
    const path = new URL(
        "../public/models/wands/" + entry.id + "/model.json",
        import.meta.url,
      ),
      raw = readFileSync(path),
      j = JSON.parse(raw);
    assert.deepEqual(gunzipSync(readFileSync(new URL(path.href + ".gz"))), raw);
    assert.equal(
      j.object.userData.sha256,
      createHash("sha256")
        .update(
          readFileSync(
            new URL("../assets/source/wands/" + entry.source, import.meta.url),
          ),
        )
        .digest("hex"),
    );
    for (const image of j.images || []) {
      assert.ok(image.url.startsWith("/models/wands/" + entry.id + "/"));
      assert.ok(
        readFileSync(new URL("../public" + image.url, import.meta.url)).length >
          0,
      );
    }
    delete j.images;
    delete j.textures;
    for (const material of j.materials) delete material.map;
    const root = new T.ObjectLoader().parse(j);
    root.updateMatrixWorld(true);
    const bounds = new T.Box3().setFromObject(root),
      size = bounds.getSize(new T.Vector3()),
      length = entry.kind === "staff" ? 1.65 : 0.72;
    assert.ok(Math.abs(size.y - length) < 0.001, entry.id + " length");
    assert.ok(
      Math.abs(bounds.min.y + length * 0.2) < 0.001,
      entry.id + " grip",
    );
    assert.ok(size.x < length && size.z < length, entry.id + " upright");
    root.traverse((o) => {
      if (!o.isMesh) return;
      const count = Array.isArray(o.material) ? o.material.length : 1;
      assert.ok(
        (Array.isArray(o.material) ? o.material : [o.material]).every(
          (m) => m.opacity > 0,
        ),
        entry.id + " visible material",
      );
      for (const g of o.geometry.groups)
        assert.ok(
          g.materialIndex >= 0 && g.materialIndex < count,
          entry.id + " material",
        );
    });
  }
});
