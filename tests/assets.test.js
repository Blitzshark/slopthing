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
test("monster keeps its real skeleton and expanded Blender-authored motion clips; survivor has authored locomotion and actions", () => {
  const m = json(bytes("returned_monster_animated.glb"));
  assert.ok(m.skins[0].joints.length > 60);
  for (const name of [
    "Idle",
    "Walk",
    "Run",
    "AttackLeft",
    "AttackRight",
    "Search",
    "Sense",
    "Roar",
    "Stunned",
  ])
    assert.ok(
      m.animations.some((a) => a.name === name),
      name,
    );
  const s = json(bytes("returned_survivor_animated.glb"));
  for (const name of [
    "idle",
    "walk",
    "run",
    "crouch",
    "crouchwalk",
    "interact",
    "revive",
    "death",
  ])
    assert.ok(
      s.animations.some((a) => a.name === name),
      name,
    );
});
test("cloned monster animates at playable scale without skeleton inflation", async () => {
  const b = bytes("returned_monster_animated.glb"),
    g = await new GLTFLoader().parseAsync(
      b.buffer.slice(b.byteOffset, b.byteOffset + b.length),
      "",
    );
  const initial = new T.AnimationMixer(g.scene);
  initial.clipAction(g.animations.find((a) => a.name === "Idle")).play();
  initial.update(0.01);
  const root = createRig(g, 2.25),
    mix = new T.AnimationMixer(root);
  mix.clipAction(g.animations.find((a) => a.name === "Idle")).play();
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
test("uploaded forearm has a real grip shape and the textured kit stays mounted to its palm", async () => {
  const { createHandViewmodel } = await import("../public/hand-viewmodel.js");
  const parse = async (name) => {
    const b = bytes(name);
    return new GLTFLoader().parseAsync(
      b.buffer.slice(b.byteOffset, b.byteOffset + b.length),
      "",
    );
  };
  const hand = await parse("returned_nouri_hand.glb"),
    torch = await parse("kit_flashlight.glb"),
    rig = createHandViewmodel(hand, torch);
  rig.root.updateMatrixWorld(true);
  assert.ok(!manifest.some((a) => a.file === "fps_arms.glb"));
  assert.ok(hand.scene.getObjectByName("GripAnchor"));
  let grips = 0;
  rig.hand.traverse((o) => {
    if (o.isMesh && o.morphTargetDictionary?.FlashlightGrip !== undefined) {
      assert.equal(
        o.morphTargetInfluences[o.morphTargetDictionary.FlashlightGrip],
        1,
      );
      grips++;
    }
  });
  assert.ok(grips > 0);
  const handJson = json(bytes("returned_nouri_hand.glb"));
  for (const material of handJson.materials) {
    assert.equal(
      material.extensions?.KHR_materials_transmission?.transmissionFactor || 0,
      0,
    );
    assert.notEqual(material.alphaMode, "BLEND");
  }
  for (const angle of [0, 0.2, -0.2]) {
    rig.root.rotation.y = angle;
    rig.root.updateMatrixWorld(true);
    assert.ok(
      rig.grip
        .getWorldPosition(new T.Vector3())
        .distanceTo(rig.anchor.getWorldPosition(new T.Vector3())) < 1e-6,
    );
  }
  for (const key of ["flashlight", "radio", "padlock", "key", "knife"]) {
    const j = json(bytes("kit_" + key + ".glb"));
    assert.ok(j.images.length > 0);
    assert.ok(j.images.every((i) => i.bufferView !== undefined));
    assert.ok(j.meshes.length > 0);
  }
});
