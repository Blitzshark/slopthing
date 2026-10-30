import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { gzipSync } from "node:zlib";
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
    const listeners = {};
    return {
      width: 1,
      height: 1,
      data: new Uint8Array([255, 255, 255, 255]),
      addEventListener(k, f) {
        listeners[k] = f;
      },
      removeEventListener(k) {
        delete listeners[k];
      },
      set src(v) {
        queueMicrotask(() => listeners.load?.());
      },
    };
  },
};
const inputs = {
  pistol: ["Quaternius-Pistol_5.fbx", "Quaternius"],
  shotgun: ["Quaternius-Shotgun_3.fbx", "Quaternius"],
  rocket: ["creative-bazooka/Bazooka.001.fbx", "CreativeTrio"],
};
mkdirSync("public/models/guns", { recursive: true });
for (const [id, [source, author]] of Object.entries(inputs)) {
  const bytes = readFileSync("assets/source/" + source),
    model = new FBXLoader().parse(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      "",
    );
  model.animations = [];
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry.deleteAttribute("uv1");
    o.geometry = mergeVertices(o.geometry);
    const list = Array.isArray(o.material) ? o.material : [o.material];
    o.material = list.map(
      (m) =>
        new T.MeshStandardMaterial({
          color: m.color,
          vertexColors: !!o.geometry.attributes.color,
          roughness: 0.48,
          metalness: 0.3,
          side: T.DoubleSide,
        }),
    );
    if (o.material.length === 1) o.material = o.material[0];
  });
  model.updateMatrixWorld(true);
  const bounds = new T.Box3().setFromObject(model),
    size = bounds.getSize(new T.Vector3());
  // Normalize longest axis to forward (-Z), preserving the original artist's proportions.
  const pivot = new T.Group();
  pivot.add(model);
  if (size.x > size.z && size.x > size.y) pivot.rotation.y = Math.PI / 2;
  else if (size.y > size.z) pivot.rotation.x = -Math.PI / 2;
  pivot.updateMatrixWorld(true);
  const b = new T.Box3().setFromObject(pivot),
    sz = b.getSize(new T.Vector3()),
    scale = 1 / Math.max(sz.x, sz.y, sz.z),
    center = b.getCenter(new T.Vector3());
  const root = new T.Group(),
    offset = new T.Group();
  offset.add(pivot);
  offset.position.copy(center).negate();
  root.add(offset);
  root.scale.setScalar(scale);
  root.userData = {
    source,
    author,
    sha256: createHash("sha256").update(bytes).digest("hex"),
  };
  root.updateMatrixWorld(true);
  const json = JSON.stringify(root.toJSON());
  writeFileSync("public/models/guns/" + id + ".json", json);
  writeFileSync("public/models/guns/" + id + ".json.gz", gzipSync(json));
  console.log(id, sz.toArray(), json.length);
}
