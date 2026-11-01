import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import * as T from "three";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
globalThis.window = {
  URL: {
    createObjectURL() {
      return "";
    },
    revokeObjectURL() {},
  },
};
globalThis.document = {
  createElementNS() {
    const ls = {};
    return {
      addEventListener(k, f) {
        ls[k] = f;
      },
      removeEventListener() {},
      set src(v) {
        queueMicrotask(() => ls.load?.());
      },
    };
  },
};
const bytes = readFileSync("assets/source/j-toastie/HumanTemplate.fbx");
const model = new FBXLoader().parse(
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  "",
);
model.updateMatrixWorld(true);
const bounds = new T.Box3().setFromObject(model),
  size = bounds.getSize(new T.Vector3()),
  center = bounds.getCenter(new T.Vector3());
model.traverse((o) => {
  if (!o.isMesh) return;
  o.geometry = mergeVertices(o.geometry);
  const pos = o.geometry.attributes.position,
    colors = [];
  for (let i = 0; i < pos.count; i++) {
    const p = new T.Vector3()
      .fromBufferAttribute(pos, i)
      .applyMatrix4(o.matrixWorld);
    const h = (p.y - bounds.min.y) / size.y;
    const edge = Math.abs(p.x - center.x) / size.x;
    const c = new T.Color(
      h > 0.83 || (h > 0.45 && edge > 0.31)
        ? 0xbda58b
        : h > 0.48
          ? 0x667669
          : h > 0.08
            ? 0x39434a
            : 0x242b30,
    );
    colors.push(c.r, c.g, c.b);
  }
  o.geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  o.material = new T.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.85,
  });
});
const root = new T.Group(),
  pivot = new T.Group();
root.add(pivot);
pivot.add(model);
const scale = 1.78 / size.y;
pivot.scale.setScalar(scale);
pivot.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
root.animations = model.animations;
root.userData = {
  source: "HumanTemplate.fbx",
  author: "J-Toastie",
  sha256: createHash("sha256").update(bytes).digest("hex"),
  height: 1.78,
};
root.updateMatrixWorld(true);
mkdirSync("public/models", { recursive: true });
writeFileSync("public/models/survivor.json", JSON.stringify(root.toJSON()));
console.log(
  "Imported survivor mesh and skeleton:",
  size.toArray(),
  root.animations.length + " animation",
);
