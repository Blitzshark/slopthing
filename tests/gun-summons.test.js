import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import * as T from "three";
for (const id of ["pistol", "shotgun", "rocket"])
  test(`${id} summon preserves the supplied geometry at a one-metre normalized size`, () => {
    const raw = readFileSync(
        new URL("../public/models/guns/" + id + ".json", import.meta.url),
      ),
      json = JSON.parse(raw);
    assert.deepEqual(
      gunzipSync(
        readFileSync(
          new URL("../public/models/guns/" + id + ".json.gz", import.meta.url),
        ),
      ),
      raw,
    );
    assert.ok(json.geometries.length > 0);
    const model = new T.ObjectLoader().parse(json);
    model.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(model),
      size = box.getSize(new T.Vector3()),
      center = box.getCenter(new T.Vector3());
    assert.ok(Math.abs(Math.max(size.x, size.y, size.z) - 1) < 0.001);
    assert.ok(center.length() < 0.001);
    assert.ok(size.z > size.x && size.z > size.y);
  });
