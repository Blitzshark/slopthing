import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { BODY_DIMENSIONS } from "./appearance.js";
import { SCALE } from "./shared.js";
let template = null,
  animations = [],
  ready;
const variants = {
  cube: 1.16,
  round: 1.1,
  capsule: 1,
  cylinder: 0.94,
  cone: 0.84,
};
export function loadCharacterModel(manager) {
  if (!ready)
    ready = new GLTFLoader(manager)
      .loadAsync("/models/camouflage/rounded-character.glb")
      .then((g) => {
        template = g.scene;
        animations = g.animations;
        template.traverse((o) => {
          if (o.isMesh) {
            o.geometry = o.geometry.clone();
            const uv = o.geometry.getAttribute("uv");
            if (uv) {
              for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
              uv.needsUpdate = true;
            }
          }
        });
        dispatchEvent(new Event("character-ready"));
        return template;
      });
  return ready;
}
function fallback() {
  const g = new T.Group();
  const sphere = (x, y, z, w, h, d) => {
    const o = new T.Mesh(new T.SphereGeometry(1, 16, 10));
    o.position.set(x, y, z);
    o.scale.set(w, h, d);
    g.add(o);
  };
  sphere(0, 1.02, 0, 0.23, 0.43, 0.15);
  sphere(0, 1.64, 0, 0.155, 0.195, 0.14);
  for (const s of [-1, 1]) {
    sphere(s * 0.11, 0.37, 0, 0.1, 0.37, 0.1);
    sphere(s * 0.48, 1.27, 0, 0.4, 0.1, 0.1);
  }
  return g;
}
export function paintedBody(
  shape = "capsule",
  texture = null,
  color = "#f3f4f1",
) {
  const d = BODY_DIMENSIONS[shape] || BODY_DIMENSIONS.capsule,
    model = template ? clone(template) : fallback(),
    root = new T.Group(),
    normal = new T.Group();
  normal.add(model);
  root.add(normal);
  const bounds = new T.Box3().setFromObject(model),
    size = bounds.getSize(new T.Vector3()),
    center = bounds.getCenter(new T.Vector3()),
    k = (d.height * SCALE) / (size.y || 1);
  normal.scale.set(k * (variants[shape] || 1), k, k);
  model.position.set(-center.x, -bounds.min.y, -center.z);
  const skin = new T.MeshStandardMaterial({
    color: texture ? "#ffffff" : color,
    map: texture,
    roughness: 0.67,
  });
  model.traverse((o) => {
    if (o.isMesh) {
      o.material = skin;
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false;
    }
  });
  const mixer = new T.AnimationMixer(model),
    actions = new Map(animations.map((a) => [a.name, mixer.clipAction(a)]));
  let current = null,
    painting = false;
  root.userData.character = true;
  root.userData.source = "local-reference-model";
  root.userData.material = skin;
  root.userData.setPaint = (map, tint = "#ffffff") => {
    if (skin.map !== map) {
      skin.map = map;
      skin.needsUpdate = true;
    }
    skin.color.set(map ? "#ffffff" : tint);
  };
  root.userData.update = (dt, movement = 0, run = false, paint = false) => {
    if (paint) {
      if (!painting) {
        mixer.stopAllAction();
        model.traverse((o) => {
          if (o.isSkinnedMesh) o.skeleton.pose();
        });
        painting = true;
        current = null;
      }
      return;
    }
    painting = false;
    const name =
        movement > 0.15
          ? run
            ? "Character_Run"
            : "Character_Walk"
          : "Character_Idle",
      next = actions.get(name);
    if (next && next !== current) {
      current?.fadeOut(0.14);
      next.reset().fadeIn(0.14).play();
      current = next;
    }
    mixer.update(Math.min(0.05, dt));
  };
  root.userData.dispose = () => {
    mixer.stopAllAction();
    skin.dispose();
  };
  return root;
}
