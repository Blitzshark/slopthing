import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { createRig } from "../public/rig.js";
const manifest = JSON.parse(
  readFileSync(
    new URL("../public/assets/returned-manifest.json", import.meta.url),
  ),
);
globalThis.self = globalThis;
globalThis.ProgressEvent = class {};
globalThis.createImageBitmap = async () => ({
  width: 1,
  height: 1,
  close() {},
});
const bytes = (name) =>
  readFileSync(new URL("../public/assets/" + name, import.meta.url));
const json = (b) => JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)));
test("active uploaded models match provenance hashes and are actually opaque", () => {
  for (const a of manifest) {
    const b = bytes(a.file);
    assert.equal(b.length, a.bytes);
    assert.equal(createHash("sha256").update(b).digest("hex"), a.sha256);
    assert.ok(a.source);
    assert.ok(json(b).meshes.length);
  }
});
test("monster keeps its real skeleton and six authored motion clips; survivor keeps original clips", () => {
  const m = json(bytes("returned_monster.glb"));
  assert.ok(m.skins[0].joints.length > 60);
  for (const name of ["Idle", "Walk", "Run", "Attack", "Search", "Stunned"])
    assert.ok(
      m.animations.some((a) => a.name === name),
      name,
    );
  const s = json(bytes("human_survivor.glb"));
  for (const name of ["idle", "walk", "run", "crouch", "death"])
    assert.ok(
      s.animations.some((a) => a.name === name),
      name,
    );
});
test("cloned monster animates at playable scale without skeleton inflation", async () => {
  const b = bytes("returned_monster.glb"),
    g = await new GLTFLoader().parseAsync(
      b.buffer.slice(b.byteOffset, b.byteOffset + b.length),
      "",
    );
  const root = createRig(g, 2.25),
    mix = new T.AnimationMixer(root);
  mix.clipAction(g.animations.find((a) => a.name === "Walk")).play();
  mix.update(0.2);
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (o.isSkinnedMesh) {
      o.skeleton.update();
      o.computeBoundingBox();
    }
  });
  const size = new T.Box3().setFromObject(root).getSize(new T.Vector3());
  assert.ok(size.y > 1.8 && size.y < 2.7);
  assert.ok([size.x, size.y, size.z].every(Number.isFinite));
});
test("locker retains a separate door mesh for inspection movement", () => {
  const j = json(bytes("returned_locker.glb"));
  assert.ok(j.nodes.some((n) => /door/i.test(n.name)));
  assert.ok(j.meshes.length >= 2);
});
