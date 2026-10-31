import * as T from "three";
import { WANDS, WAND_IDS, DEFAULT_WAND } from "./cosmetics.js";
const templates = new Map();
export function loadWand(id) {
  if (!WAND_IDS.includes(id)) return Promise.reject(Error("Unknown wand"));
  if (!templates.has(id))
    templates.set(
      id,
      (async () => {
        const response = await fetch("/models/wands/" + id + "/model.json");
        if (!response.ok) throw Error("Wand unavailable");
        const model = await new T.ObjectLoader().parseAsync(
          await response.json(),
        );
        model.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = true;
            o.receiveShadow = true;
          }
        });
        return model;
      })().catch((e) => {
        templates.delete(id);
        throw e;
      }),
    );
  return templates.get(id);
}
export function createWandMount(
  parent,
  { ghost = false, onLoad = () => {}, onError = () => {} } = {},
) {
  const root = new T.Group();
  root.name = "cosmetic-wand";
  parent.add(root);
  let selected = null,
    token = 0,
    disposed = false,
    failedId = null,
    retryAt = 0;
  const owned = [];
  function clear() {
    root.clear();
    for (const m of owned) m.dispose();
    owned.length = 0;
  }
  return {
    root,
    get id() {
      return selected;
    },
    set(id) {
      if (id !== "none" && !WAND_IDS.includes(id)) id = DEFAULT_WAND;
      if (
        id === selected ||
        disposed ||
        (id === failedId && performance.now() < retryAt)
      )
        return;
      selected = id;
      root.userData.wand = id;
      const version = ++token;
      clear();
      if (id === "none") {
        onLoad(root, id);
        return;
      }
      loadWand(id)
        .then((template) => {
          if (disposed || version !== token) return;
          const model = template.clone(true);
          if (ghost)
            model.traverse((o) => {
              if (!o.isMesh) return;
              const list = Array.isArray(o.material)
                ? o.material
                : [o.material];
              o.material = list.map((m) => {
                const copy = m.clone();
                copy.transparent = true;
                copy.opacity = 0.35;
                copy.depthWrite = false;
                owned.push(copy);
                return copy;
              });
              if (o.material.length === 1) o.material = o.material[0];
            });
          root.add(model);
          onLoad(root, id);
        })
        .catch((e) => {
          if (!disposed && version === token) {
            selected = null;
            failedId = id;
            retryAt = performance.now() + 5000;
            onError(e, id);
          }
        });
    },
    dispose() {
      disposed = true;
      token++;
      clear();
      root.removeFromParent();
    },
  };
}
export function createWandPreview(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  renderer.setPixelRatio(1);
  renderer.setSize(340, 190, false);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(36, 340 / 190, 0.01, 50),
    holder = new T.Group();
  scene.add(holder);
  scene.add(new T.HemisphereLight(0xe3f2ff, 0x756151, 2.7));
  const sun = new T.DirectionalLight(0xffe5bc, 3);
  sun.position.set(2, 4, 3);
  scene.add(sun);
  const mount = createWandMount(holder, {
    onLoad(root, id) {
      holder.rotation.set(0, 0, 0);
      holder.updateMatrixWorld(true);
      root.updateMatrixWorld(true);
      if (id === "none") {
        camera.position.set(0, 0, 2);
        camera.lookAt(0, 0, 0);
        return;
      }
      const b = new T.Box3().setFromObject(root),
        c = b.getCenter(new T.Vector3()),
        sz = b.getSize(new T.Vector3());
      root.position.sub(c);
      camera.position.set(0, 0, Math.max(sz.y, sz.x) * 2.05);
      camera.lookAt(0, 0, 0);
    },
    onError() {},
  });
  return {
    set(id) {
      if (mount.id === id) return;
      holder.rotation.set(0, 0, 0);
      mount.root.position.set(0, 0, 0);
      mount.set(id);
    },
    update(time) {
      holder.rotation.y = Math.sin(time * 0.5) * 0.55;
      renderer.render(scene, camera);
    },
    dispose() {
      mount.dispose();
      renderer.dispose();
    },
  };
}
