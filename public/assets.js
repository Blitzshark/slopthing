import * as T from "three";
import { GLTFLoader } from "/vendor/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "/vendor/libs/meshopt_decoder.module.js";
import { createRig } from "./rig.js";
import { bakeGeometry } from "./bake.js";
const cache = new Map();
export async function loadAssets() {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  for (const [name, file] of [
    ["survivor", "returned_survivor_animated"],
    ["hand", "returned_nouri_hand"],
    ["monster", "returned_monster_animated"],
    ["locker", "returned_locker"],
    ["flashlight", "kit_flashlight"],
    ["kit_radio", "kit_radio"],
    ["kit_padlock", "kit_padlock"],
    ["kit_key", "kit_key"],
    ["kit_knife", "kit_knife"],
    ["crate", "crate"],
    ["barrel", "barrel"],
  ]) {
    const g = await loader.loadAsync("/assets/" + file + ".glb");
    if (name === "monster" || name === "survivor") {
      const m = new T.AnimationMixer(g.scene),
        idle = g.animations.find((a) => a.name.toLowerCase() === "idle");
      if (idle) m.clipAction(idle).play();
      m.update(0.01);
    }
    cache.set(name, g);
  }
}
export const template = (name) => cache.get(name);
export function actor(kind) {
  const g = cache.get(kind),
    root = createRig(g, kind === "monster" ? 2.25 : 1.8);
  root.traverse((o) => {
    if (o.isMesh) {
      o.material = Array.isArray(o.material)
        ? o.material.map((m) => m.clone())
        : o.material.clone();
      o.castShadow = true;
      o.frustumCulled = false;
    }
  });
  return root;
}
export function model(name, w = 1, h = 1, d = 1) {
  const g = cache.get(name),
    root = new T.Group();
  g.scene.updateMatrixWorld(true);
  g.scene.traverse((o) => {
    if (o.isMesh) {
      const m = new T.Mesh(
        bakeGeometry(o),
        Array.isArray(o.material)
          ? o.material.map((m) => m.clone())
          : o.material.clone(),
      );
      m.name = o.name;
      m.castShadow = m.receiveShadow = true;
      root.add(m);
    }
  });
  const box = new T.Box3().setFromObject(root),
    size = box.getSize(new T.Vector3()),
    c = box.getCenter(new T.Vector3());
  root.scale.set(
    w / Math.max(0.001, size.x),
    h / Math.max(0.001, size.y),
    d / Math.max(0.001, size.z),
  );
  for (const o of root.children) o.position.set(-c.x, -box.min.y, -c.z);
  return root;
}

export function prop(name) {
  const root = cache.get(name).scene.clone(true);
  root.traverse((o) => {
    if (o.isMesh) {
      o.material = Array.isArray(o.material)
        ? o.material.map((m) => m.clone())
        : o.material.clone();
      o.castShadow = o.receiveShadow = true;
    }
  });
  return root;
}
