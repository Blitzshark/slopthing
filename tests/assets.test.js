import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { bakeGeometry } from "../public/bake.js";
import { ITEMS, AVATARS } from "../public/catalog.js";
const manifest = JSON.parse(
  readFileSync(
    new URL("../public/assets/sandbox-manifest.json", import.meta.url),
  ),
);
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({
  width: 1,
  height: 1,
  close() {},
});
globalThis.ProgressEvent = class {};
test("every sandbox model is a verified CC0 Poly Pizza asset", () => {
  assert.equal(manifest.length, 23);
  for (const a of manifest) {
    const b = readFileSync(
      new URL("../public/assets/" + a.file, import.meta.url),
    );
    assert.equal(b.length, a.bytes);
    assert.equal(createHash("sha256").update(b).digest("hex"), a.sha256);
    assert.ok(a.sourcePage.startsWith("https://poly.pizza/m/"));
    assert.equal(a.license, "CC0-1.0");
    assert.ok(ITEMS[a.asset]);
  }
  for (const avatar of Object.keys(AVATARS))
    assert.ok(avatar.startsWith("blob_"));
});
test("quantized Poly Pizza meshes bake to finite float geometry without corrupting shapes", async () => {
  for (const asset of ["blob_bird", "tank", "frog", "coin"]) {
    const bytes = readFileSync(
        new URL("../public/assets/bb_" + asset + ".glb", import.meta.url),
      ),
      g = await new GLTFLoader()
        .setMeshoptDecoder(MeshoptDecoder)
        .parseAsync(
          bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
          "",
        );
    const clip = g.animations.find((c) => /idle/i.test(c.name));
    if (clip) {
      const mix = new T.AnimationMixer(g.scene);
      mix.clipAction(clip).play();
      mix.setTime(0.01);
    }
    g.scene.updateMatrixWorld(true);
    g.scene.traverse((o) => {
      if (o.isSkinnedMesh) o.skeleton.update();
    });
    const combined = new T.Box3();
    g.scene.traverse((o) => {
      if (!o.isMesh) return;
      const baked = bakeGeometry(o);
      assert.ok(baked.attributes.position.array instanceof Float32Array);
      assert.ok([...baked.attributes.position.array].every(Number.isFinite));
      combined.union(baked.boundingBox);
    });
    const size = combined.getSize(new T.Vector3());
    assert.ok(size.x > 0.1 && size.y > 0.1);
    if (asset === "tank")
      assert.ok(
        size.x > 10,
        "large world coordinates must survive quantization conversion",
      );
  }
});
