import { bakeGeometry } from "./bake.js";
import * as T from "three";
import { GLTFLoader } from "/vendor/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "/vendor/libs/meshopt_decoder.module.js";
import { ITEMS } from "./catalog.js";
const cache = new Map();
export async function loadAssets(progress = () => {}) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  let loaded = 0;
  await Promise.all(
    Object.keys(ITEMS).map(async (id) => {
      const g = await loader.loadAsync("/assets/bb_" + id + ".glb"),
        clip = g.animations.find((c) => /idle/i.test(c.name));
      if (clip) {
        const mix = new T.AnimationMixer(g.scene);
        mix.clipAction(clip).play();
        mix.setTime(0.01);
      }
      g.scene.updateMatrixWorld(true);
      g.scene.traverse((o) => {
        if (o.isSkinnedMesh) o.skeleton.update();
      });
      const baked = new T.Group();
      g.scene.traverse((o) => {
        if (!o.isMesh) return;
        const geometry = bakeGeometry(o);
        const m = new T.Mesh(geometry, o.material);
        m.castShadow = true;
        m.receiveShadow = true;
        baked.add(m);
      });
      const bounds = new T.Box3().setFromObject(baked);
      cache.set(id, {
        model: baked,
        center: bounds.getCenter(new T.Vector3()),
        size: bounds.getSize(new T.Vector3()),
      });
      progress(++loaded / Object.keys(ITEMS).length);
    }),
  );
}
export function model(id, length = ITEMS[id]?.length || 1) {
  const data = cache.get(id);
  if (!data) throw Error("Model not loaded: " + id);
  const root = new T.Group(),
    body = data.model.clone(true),
    s = length / Math.max(data.size.x, data.size.y, data.size.z);
  body.scale.setScalar(s);
  body.position.copy(data.center).multiplyScalar(-s);
  root.add(body);
  root.userData.shared = true;
  return root;
}
