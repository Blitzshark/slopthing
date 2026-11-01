import * as T from "three";
import { GLTFLoader } from "/vendor/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "/vendor/meshopt_decoder.module.js";
import { clone } from "/vendor/skeleton.js";
const templates = new Map(),
  loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const ALL = [
  "human_survivor",
  "fps_arms",
  "mini_male_a",
  "mini_male_c",
  "mini_female_b",
  "worker",
  "hooded_adventurer",
  "axe",
  "sword",
  "generator",
  "generator_large",
  "tree_pine",
  "tree_pine_tall",
  "tree_dark",
  "rock_large",
  "rock_small",
  "rock_tall",
  "bush",
  "bush_large",
  "tent",
  "log",
  "stump",
  "barrel",
  "barrels",
  "crate",
  "fence",
  "campfire",
  "truck_flat",
  "hangar",
  "digger",
  "column_broken",
  "column",
];
export async function loadAssets(progress = () => {}) {
  let n = 0;
  await Promise.all(
    ALL.map(async (id) => {
      const g = await loader.loadAsync("/assets/" + id + ".glb");
      g.scene.updateMatrixWorld(true);
      const clip = g.animations.find((a) =>
        /^(idle|.*\|idle|.*\|man_idle)$/i.test(a.name),
      );
      if (clip) {
        const mix = new T.AnimationMixer(g.scene);
        mix.clipAction(clip).play();
        mix.setTime(0.01);
        g.scene.updateMatrixWorld(true);
        g.scene.traverse((o) => {
          if (o.isSkinnedMesh) {
            o.skeleton.update();
            o.computeBoundingBox();
          }
        });
        mix.stopAllAction();
      }
      const bounds = new T.Box3().setFromObject(g.scene);
      g.scene.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = o.receiveShadow = true;
          o.frustumCulled = !o.isSkinnedMesh;
        }
      });
      const anchorNode =
        g.scene.getObjectByName("Hips") ||
        g.scene.getObjectByName("mixamorigHips") ||
        g.scene.getObjectByName("root");
      const anchor = anchorNode
        ? anchorNode.getWorldPosition(new T.Vector3())
        : bounds.getCenter(new T.Vector3());
      templates.set(id, {
        ...g,
        bounds,
        size: bounds.getSize(new T.Vector3()),
        center: bounds.getCenter(new T.Vector3()),
        anchor,
      });
      progress(++n / ALL.length);
    }),
  );
}
export function template(id) {
  const data = templates.get(id);
  if (!data) throw Error("Missing asset " + id);
  return data;
}
export function prop(id, height = 1) {
  const data = template(id),
    root = new T.Group(),
    body = data.scene.clone(true),
    scale = height / data.size.y;
  root.add(body);
  body.scale.multiplyScalar(scale);
  body.position.sub(data.center.clone().multiplyScalar(scale));
  body.position.y += (data.size.y * scale) / 2;
  root.userData.shared = true;
  return root;
}
export function characterAsset(id, height) {
  const data = template(id),
    root = new T.Group(),
    pivot = new T.Group(),
    model = clone(data.scene);
  const scale = height / data.size.y;
  root.add(pivot);
  pivot.rotation.y = Math.PI;
  pivot.add(model);
  model.scale.multiplyScalar(scale);
  model.position.set(
    -data.anchor.x * scale,
    -data.bounds.min.y * scale,
    -data.anchor.z * scale,
  );
  root.updateMatrixWorld(true);
  return { root, pivot, model, clips: data.animations };
}
