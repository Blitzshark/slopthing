import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { bakeGeometry } from "../public/bake.js";
const manifest = JSON.parse(
  readFileSync(new URL("../public/assets/hunt-manifest.json", import.meta.url)),
);
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({
  width: 1,
  height: 1,
  close() {},
});
globalThis.ProgressEvent = class {};
test("active prop-hunt assets match their recorded provenance hashes", () => {
  for (const a of manifest) {
    const bytes = readFileSync(
      new URL("../public/assets/" + a.file, import.meta.url),
    );
    assert.equal(bytes.length, a.bytes);
    assert.equal(createHash("sha256").update(bytes).digest("hex"), a.sha256);
    assert.ok(a.license === "CC0-1.0" || a.source);
    assert.ok(a.creator);
    assert.ok(a.sourcePage || a.source);
  }
});
test("retained gun-game survivor has its original skeleton and animations", () => {
  const bytes = readFileSync(
      new URL("../public/assets/human_survivor.glb", import.meta.url),
    ),
    j = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)));
  assert.ok(j.skins[0].joints.length > 30);
  for (const n of ["idle", "walk", "run"])
    assert.ok(j.animations.some((a) => a.name === n));
});
test("compressed weapon meshes bake into correct finite float positions", async () => {
  const bytes = readFileSync(
      new URL("../public/assets/crate.glb", import.meta.url),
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
  assert.ok(bounds.getSize(new T.Vector3()).y > 0.1);
});
test("uploaded animal pack has seventeen unique rigged models and retained animation takes", () => {
  const animals = manifest.filter((a) => a.file.startsWith("farm_"));
  assert.equal(animals.length, 17);
  assert.equal(new Set(animals.map((a) => a.file)).size, 17);
  for (const a of animals) {
    const bytes = readFileSync(
        new URL("../public/assets/" + a.file, import.meta.url),
      ),
      j = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)));
    assert.ok(j.skins.length > 0, a.file);
    assert.ok(
      j.animations.some((c) => /Idle$/i.test(c.name)),
      a.file,
    );
    if (!/llama|pig|pug|sheep/.test(a.file))
      assert.ok(
        j.animations.some((c) => /Walk$/i.test(c.name)),
        a.file,
      );
    const names = j.animations.map((c) => c.name.split("|").at(-1));
    assert.equal(
      new Set(names).size,
      names.length,
      a.file + " duplicate takes",
    );
  }
});
test("cloned animated animals retain intended height and face the movement direction", async () => {
  const { createRig } = await import("../public/rig.js"),
    { dimensions } = await import("../public/hunt-world.js");
  for (const a of manifest.filter((a) => a.file.startsWith("farm_"))) {
    const bytes = readFileSync(
        new URL("../public/assets/" + a.file, import.meta.url),
      ),
      g = await new GLTFLoader().parseAsync(
        bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
        "",
      ),
      height = dimensions(a.file.replace(".glb", "")).h,
      root = createRig(g, height),
      mixer = new T.AnimationMixer(root);
    mixer.clipAction(g.animations.find((c) => /Idle$/i.test(c.name))).play();
    mixer.update(0.3);
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (o.isSkinnedMesh) {
        o.skeleton.update();
        o.computeBoundingBox();
      }
    });
    const h = new T.Box3().setFromObject(root).getSize(new T.Vector3()).y;
    assert.ok(
      h > height * 0.8 && h < height * 1.2,
      a.file + " animated height " + h,
    );
    const head = root.getObjectByName("Head"),
      torso = root.getObjectByName("Body") || root.getObjectByName("Torso");
    assert.ok(
      head.getWorldPosition(new T.Vector3()).z <
        torso.getWorldPosition(new T.Vector3()).z,
      a.file + " facing",
    );
  }
});
test("all twenty-one hunter guns are unique active models with opaque materials", async () => {
  const { GUNS } = await import("../public/hunt-world.js");
  assert.equal(Object.keys(GUNS).length, 21);
  for (const key of Object.keys(GUNS)) {
    const item = manifest.find((a) => a.file === "hunter_" + key + ".glb");
    assert.ok(item, key);
    const b = readFileSync(
        new URL("../public/assets/" + item.file, import.meta.url),
      ),
      g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)));
    assert.ok(g.meshes.length, key);
    for (const m of g.materials || [])
      assert.ok(
        !m.pbrMetallicRoughness?.baseColorFactor ||
          m.pbrMetallicRoughness.baseColorFactor[3] === 1,
        key + " opacity",
      );
  }
  assert.equal(Object.keys(GUNS).filter((k) => k === "rpg").length, 1);
});
