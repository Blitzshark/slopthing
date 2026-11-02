import * as T from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
export function createRig(source, height) {
  const holder = new T.Group();
  if (!source) return holder;
  const root = clone(source.scene);
  const refresh = () => {
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (o.isSkinnedMesh) {
        o.skeleton.update();
        o.computeBoundingBox();
      }
    });
  };
  // Cloned skeleton matrices must be refreshed before measuring; stale matrices inflate rigs.
  refresh();
  const box = new T.Box3().setFromObject(root),
    size = box.getSize(new T.Vector3());
  root.scale.multiplyScalar(height / Math.max(0.01, size.y));
  refresh();
  const b = new T.Box3().setFromObject(root),
    c = b.getCenter(new T.Vector3());
  root.position.sub(new T.Vector3(c.x, b.min.y, c.z));
  root.traverse((o) => {
    if (o.isMesh) {
      o.frustumCulled = false;
      o.castShadow = true;
    }
  });
  holder.add(root);
  holder.rotation.y = Math.PI;
  holder.updateMatrixWorld(true);
  return holder;
}
