import * as T from "three";
import { GLTFLoader } from "/vendor/loaders/GLTFLoader.js";
import { FBXLoader } from "/vendor/loaders/FBXLoader.js";
import { MeshoptDecoder } from "/vendor/libs/meshopt_decoder.module.js";
import { createRig } from "./rig.js";
import { bakeGeometry } from "./bake.js";
import { ANIMALS } from "./hunt-world.js";
const assets = new Map();
export async function loadAssets() {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const names = [
    "human_survivor",
    "fps_arms",
    "crate",
    "barrel",
    "bush",
    "rock_small",
    "stump",
    ...ANIMALS,
  ];
  await Promise.all(
    names.map(async (name) => {
      const g = await loader.loadAsync("/assets/" + name + ".glb");
      assets.set(name, g);
    }),
  );
  // The pack shares leg rigs. Reuse only compatible walk rotations where a take is absent.
  const walk = assets
    .get("farm_zebra")
    .animations.find((a) => /\|Walk$/i.test(a.name));
  for (const name of ANIMALS) {
    const data = assets.get(name);
    if (walk && !data.animations.some((a) => /\|Walk$/i.test(a.name))) {
      const tracks = walk.tracks
        .filter(
          (t) =>
            t.name.endsWith(".quaternion") &&
            data.scene.getObjectByName(t.name.split(".")[0]),
        )
        .map((t) => t.clone());
      data.animations.push(new T.AnimationClip("Walk", walk.duration, tracks));
    }
  }
  await Promise.all(
    ["pistol", "shotgun", "sniper"].map(async (name) => {
      const scene = await new FBXLoader().loadAsync("/models/" + name + ".fbx");
      assets.set(name, { scene, animations: [] });
    }),
  );
}
export function model(name, w = 1, h = 1, d = 1) {
  const source = assets.get(name);
  const root = new T.Group();
  if (!source) return root;
  source.scene.updateMatrixWorld(true);
  source.scene.traverse((o) => {
    if (o.isSkinnedMesh) o.skeleton.update();
    if (o.isMesh) {
      const mat = Array.isArray(o.material)
        ? o.material.map((m) => m.clone())
        : o.material.clone();
      const m = new T.Mesh(bakeGeometry(o), mat);
      m.castShadow = m.receiveShadow = true;
      root.add(m);
    }
  });
  const box = new T.Box3().setFromObject(root),
    size = box.getSize(new T.Vector3()),
    center = box.getCenter(new T.Vector3());
  root.scale.set(
    w / Math.max(0.01, size.x),
    h / Math.max(0.01, size.y),
    d / Math.max(0.01, size.z),
  );
  for (const m of root.children)
    m.position.set(-center.x, -box.min.y, -center.z);
  return root;
}
export function rig(name, height) {
  return createRig(assets.get(name), height);
}

export function template(name) {
  return assets.get(name);
}
export function gun(name) {
  const source = assets.get(name),
    g = new T.Group();
  source.scene.updateMatrixWorld(true);
  source.scene.traverse((o) => {
    if (o.isMesh)
      g.add(
        new T.Mesh(
          bakeGeometry(o),
          Array.isArray(o.material)
            ? o.material.map((m) => m.clone())
            : o.material.clone(),
        ),
      );
  });
  // These user FBXs encode fully opaque metal with legacy FBX opacity zero.
  g.traverse((o) => {
    if (o.isMesh)
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        m.opacity = 1;
        m.transparent = false;
        m.depthWrite = true;
      }
  });
  let b = new T.Box3().setFromObject(g),
    s = b.getSize(new T.Vector3());
  if (s.x > s.z && s.x > s.y) g.rotation.y = Math.PI / 2;
  else if (s.y > s.z && s.y > s.x) g.rotation.x = Math.PI / 2;
  g.updateMatrixWorld(true);
  b = new T.Box3().setFromObject(g);
  s = b.getSize(new T.Vector3());
  const length = name === "pistol" ? 0.29 : name === "shotgun" ? 0.83 : 1.03;
  const k = length / Math.max(s.z, 0.001);
  g.scale.setScalar(k);
  g.updateMatrixWorld(true);
  b = new T.Box3().setFromObject(g);
  const c = b.getCenter(new T.Vector3());
  const holder = new T.Group();
  g.position.sub(c);
  holder.add(g);
  return holder;
}
