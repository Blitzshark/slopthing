import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import * as T from "three";
test("uploaded dragon retains indexed skin, two atlases and a working flight animation", () => {
  const raw = readFileSync(
      new URL("../public/models/dragon.json", import.meta.url),
    ),
    j = JSON.parse(raw);
  assert.deepEqual(
    gunzipSync(
      readFileSync(new URL("../public/models/dragon.json.gz", import.meta.url)),
    ),
    raw,
  );
  const source = readFileSync(
    new URL(
      "../assets/source/dragon/fbx/Dragon_Baked_Actions_fbx_7.4_binary.fbx",
      import.meta.url,
    ),
  );
  assert.equal(
    j.object.userData.sha256,
    createHash("sha256").update(source).digest("hex"),
  );
  assert.deepEqual(
    new Set(j.images.map((i) => i.url)),
    new Set(["/models/dragon-color.jpg", "/models/dragon-detail.jpg"]),
  );
  assert.ok(j.geometries[0].data.index);
  assert.ok(j.geometries[0].data.attributes.position.array.length / 3 < 30000);
  delete j.images;
  delete j.textures;
  for (const m of j.materials) delete m.map;
  const root = new T.ObjectLoader().parse(j),
    mixer = new T.AnimationMixer(root),
    clip = root.animations[0];
  assert.match(clip.name, /Fly/);
  mixer.clipAction(clip).play();
  const bones = [];
  root.traverse((o) => {
    if (o.isBone) bones.push(o);
  });
  mixer.setTime(0);
  const before = bones.map((b) => b.quaternion.toArray());
  mixer.setTime(0.7);
  assert.ok(
    bones.some((b, i) =>
      b.quaternion.toArray().some((v, k) => Math.abs(v - before[i][k]) > 0.001),
    ),
  );
  mixer.stopAllAction();
  mixer.uncacheRoot(root);
});
