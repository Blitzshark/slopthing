import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { bakeGeometry } from "../public/bake.js";
const manifest = JSON.parse(
  readFileSync(
    new URL("../public/assets/battle-manifest.json", import.meta.url),
  ),
);
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({
  width: 1,
  height: 1,
  close() {},
});
globalThis.ProgressEvent = class {};
test("battlefield art is licensed CC0 and matches the recorded provenance hashes", () => {
  for (const a of manifest) {
    const bytes = readFileSync(
      new URL("../public/assets/" + a.file, import.meta.url),
    );
    assert.equal(bytes.length, a.bytes);
    assert.equal(createHash("sha256").update(bytes).digest("hex"), a.sha256);
    assert.equal(a.license, "CC0-1.0");
    assert.ok(a.creator);
    assert.ok(a.sourcePage);
  }
});
test("knight has a real humanoid skeleton and authored movement, attack, and death clips", () => {
  const bytes = readFileSync(
      new URL("../public/assets/iron-knight.glb", import.meta.url),
    ),
    j = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)));
  assert.ok(j.skins[0].joints.length > 30);
  for (const n of [
    "Idle",
    "Walking_A",
    "Running_A",
    "1H_Melee_Attack_Chop",
    "Death_A",
  ])
    assert.ok(j.animations.some((a) => a.name === n));
  for (const n of ["upperarm.l", "hand.r", "upperleg.l", "Knight_Helmet"])
    assert.ok(j.nodes.some((a) => a.name === n));
});
test("compressed weapon meshes bake into correct finite float positions", async () => {
  const bytes = readFileSync(
      new URL("../public/assets/bb_greatsword.glb", import.meta.url),
    ),
    g = await new GLTFLoader()
      .setMeshoptDecoder(MeshoptDecoder)
      .parseAsync(
        bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
        "",
      );
  g.scene.updateMatrixWorld(true);
  const bounds = new T.Box3();
  g.scene.traverse((o) => {
    if (!o.isMesh) return;
    const geo = bakeGeometry(o);
    assert.ok(geo.attributes.position.array instanceof Float32Array);
    assert.ok([...geo.attributes.position.array].every(Number.isFinite));
    bounds.union(geo.boundingBox);
  });
  assert.ok(bounds.getSize(new T.Vector3()).y > 6);
});
