import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import * as T from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import { execFileSync } from "node:child_process";
const blobs = [],
  paths = [];
globalThis.window = {
  URL: {
    createObjectURL(blob) {
      const path =
        "/models/dragon-texture-" +
        blobs.length +
        (blob.type.includes("jpeg") ? ".jpg" : ".png");
      blobs.push(blob);
      paths.push(path);
      return path;
    },
    revokeObjectURL() {},
  },
};
globalThis.document = {
  createElementNS() {
    const listeners = {};
    return {
      data: new Uint8Array([255, 255, 255, 255]),
      width: 1,
      height: 1,
      addEventListener(k, fn) {
        listeners[k] = fn;
      },
      removeEventListener(k) {
        delete listeners[k];
      },
      set src(value) {
        this._src = value;
        queueMicrotask(() => listeners.load?.call(this));
      },
      get src() {
        return this._src;
      },
    };
  },
};
const bytes = readFileSync(
  new URL(
    "../assets/source/dragon/fbx/Dragon_Baked_Actions_fbx_7.4_binary.fbx",
    import.meta.url,
  ),
);
const model = new FBXLoader().parse(
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  "",
);
await new Promise((r) => setTimeout(r, 0));
model.animations = model.animations
  .filter((c) => c.name.includes("Fly"))
  .map((c) => c.optimize());
model.updateMatrixWorld(true);
const bounds = new T.Box3().setFromObject(model),
  size = bounds.getSize(new T.Vector3());
const textures = new Map();
model.traverse((o) => {
  if (!o.isMesh) return;
  o.geometry.deleteAttribute("uv1");
  o.geometry = mergeVertices(o.geometry, 1e-5);
  const materials = Array.isArray(o.material) ? o.material : [o.material];
  o.material = materials.map((m) => {
    if (m.map) {
      m.map.image.src = m.map.image.src.includes("Bump")
        ? "/models/dragon-detail.jpg"
        : m.map.image.src.includes("dragon-detail")
          ? "/models/dragon-detail.jpg"
          : "/models/dragon-color.jpg";
      textures.set(m.map.source.uuid, m.map.image.src);
    }
    return new T.MeshStandardMaterial({
      name: m.name,
      color: 0xffffff,
      map: m.map,
      vertexColors: m.vertexColors,
      roughness: 0.78,
      metalness: 0.03,
      side: T.DoubleSide,
    });
  });
  if (o.material.length === 1) o.material = o.material[0];
});

const wrapper = new T.Group(),
  scale = 5 / Math.max(size.x, size.y, size.z);
wrapper.add(model);
wrapper.scale.setScalar(scale);
wrapper.position.set(
  (-(bounds.min.x + bounds.max.x) / 2) * scale,
  -bounds.min.y * scale,
  (-(bounds.min.z + bounds.max.z) / 2) * scale,
);
wrapper.updateMatrix();
wrapper.updateMatrixWorld(true);
wrapper.name = "Black Dragon";
wrapper.animations = model.animations;
wrapper.userData = {
  author: "3DHaupt",
  source: "Dragon_Baked_Actions_fbx_7.4_binary.fbx",
  sha256: createHash("sha256").update(bytes).digest("hex"),
  span: 5,
};
const json = wrapper.toJSON();
for (const image of json.images || [])
  if (textures.has(image.uuid)) image.url = textures.get(image.uuid);
mkdirSync(new URL("../public/models/", import.meta.url), { recursive: true });
writeFileSync(
  new URL("../public/models/dragon.json", import.meta.url),
  JSON.stringify(json),
);
writeFileSync(
  new URL("../public/models/dragon.json.gz", import.meta.url),
  gzipSync(JSON.stringify(json)),
);
for (let i = 0; i < blobs.length; i++)
  writeFileSync(
    new URL("../public" + paths[i], import.meta.url),
    Buffer.from(await blobs[i].arrayBuffer()),
  );
console.log(
  JSON.stringify({
    size: size.toArray(),
    bounds: [bounds.min.toArray(), bounds.max.toArray()],
    textures: paths,
    animations: model.animations.map((c) => c.name),
    meshes: json.geometries.length,
  }),
);

copyFileSync(
  new URL(
    "../assets/source/dragon/fbx/textures/Dragon_ground_color.jpg",
    import.meta.url,
  ),
  new URL("../public/models/dragon-color.jpg", import.meta.url),
);
execFileSync("convert", [
  new URL(
    "../assets/source/dragon/fbx/textures/Dragon_Bump_Col2.jpg",
    import.meta.url,
  ).pathname,
  "-resize",
  "1024x1024",
  "-quality",
  "88",
  new URL("../public/models/dragon-detail.jpg", import.meta.url).pathname,
]);
