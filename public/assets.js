import * as T from "three";
import { GLTFLoader } from "/vendor/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "/vendor/libs/meshopt_decoder.module.js";
import { clone } from "/vendor/utils/SkeletonUtils.js";
import { bakeGeometry } from "./bake.js";
import { WEAPONS } from "./combat.js";
const cache = new Map();
export async function loadAssets(progress = () => {}) {
  const list = [
      ["knight", "iron-knight.glb"],
      ["wall", "iron-dungeon-wall.glb"],
      ["floor", "iron-dungeon-floor.glb"],
      ["pillar", "iron-dungeon-pillar.glb"],
      ["torch", "iron-dungeon-torch.glb"],
      ["banner", "iron-dungeon-banner.glb"],
      ["sword", "bb_sword.glb"],
      ["greatsword", "bb_greatsword.glb"],
      ["axe", "bb_axe.glb"],
    ],
    loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  let count = 0;
  await Promise.all(
    list.map(async ([id, file]) => {
      const g = await loader.loadAsync("/assets/" + file);
      if (id === "knight") {
        const mix = new T.AnimationMixer(g.scene);
        mix.clipAction(g.animations.find((a) => a.name === "Idle")).play();
        mix.setTime(0.01);
      }
      g.scene.updateMatrixWorld(true);
      g.scene.traverse((o) => {
        if (o.isSkinnedMesh) {
          o.skeleton.update();
          o.computeBoundingBox();
        }
        if (o.isMesh) {
          o.castShadow = o.receiveShadow = true;
          o.frustumCulled = !o.isSkinnedMesh;
        }
      });
      let root = g.scene;
      if (id !== "knight") {
        root = new T.Group();
        g.scene.traverse((o) => {
          if (o.isMesh) root.add(new T.Mesh(bakeGeometry(o), o.material));
        });
      }
      const box = new T.Box3().setFromObject(root);
      cache.set(id, {
        ...g,
        root,
        size: box.getSize(new T.Vector3()),
        center: box.getCenter(new T.Vector3()),
        min: box.min.clone(),
      });
      progress(++count / list.length);
    }),
  );
}
export function asset(id, dimension = 1, axis = "y") {
  const d = cache.get(id),
    root = new T.Group(),
    body = d.root.clone(true),
    s = dimension / d.size[axis];
  body.scale.setScalar(s);
  body.position.copy(d.center).multiplyScalar(-s);
  root.add(body);
  root.userData.shared = true;
  return root;
}
export function knight() {
  const d = cache.get("knight"),
    root = new T.Group(),
    pivot = new T.Group(),
    body = clone(d.scene),
    scale = 1.9 / d.size.y;
  root.add(pivot);
  pivot.rotation.y = Math.PI;
  pivot.add(body);
  body.scale.setScalar(scale);
  const anchor = d.scene
    .getObjectByName("hips")
    .getWorldPosition(new T.Vector3());
  body.position.set(-anchor.x * scale, -d.min.y * scale, -anchor.z * scale);
  root.updateMatrixWorld(true);
  return { root, body, clips: d.animations };
}
let shieldTemplate;
export function shield() {
  if (!shieldTemplate) {
    const d = cache.get("knight"),
      source = d.scene.getObjectByName("Round_Shield"),
      geometry = source.geometry.clone();
    geometry.computeBoundingBox();
    const box = geometry.boundingBox,
      center = box.getCenter(new T.Vector3()),
      scale = 0.75 / (box.max.y - box.min.y),
      mesh = new T.Mesh(geometry, source.material);
    mesh.scale.setScalar(scale);
    mesh.position.copy(center).multiplyScalar(-scale);
    mesh.castShadow = mesh.receiveShadow = true;
    shieldTemplate = new T.Group();
    shieldTemplate.add(mesh);
  }
  return shieldTemplate.clone(true);
}

export function fit(id, w, h, d) {
  const root = asset(id, 1),
    box = new T.Box3().setFromObject(root),
    size = box.getSize(new T.Vector3());
  root.scale.set(w / size.x, h / size.y, d / size.z);
  return root;
}
