import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import * as T from "three";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
const blobs = [],
  paths = [];
globalThis.window = {
  URL: {
    createObjectURL(blob) {
      const path =
        "/models/wizard-texture-" +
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
  new URL("../assets/source/wizardus/WizardusMaximus.fbx", import.meta.url),
);
const model = new FBXLoader().parse(
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  "",
);
await new Promise((r) => setTimeout(r, 0));
model.updateMatrixWorld(true);
const bounds = new T.Box3().setFromObject(model),
  size = bounds.getSize(new T.Vector3());
const textures = new Map();
model.traverse((o) => {
  if (!o.isMesh) return;
  const materials = Array.isArray(o.material) ? o.material : [o.material];
  o.material = materials.map((m) => {
    if (m.map) textures.set(m.map.source.uuid, m.map.image?.src);
    return new T.MeshStandardMaterial({
      name: m.name,
      color: m.color,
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
  scale = 2.5 / size.y;
wrapper.add(model);
wrapper.scale.setScalar(scale);
wrapper.position.set(
  (-(bounds.min.x + bounds.max.x) / 2) * scale,
  -bounds.min.y * scale,
  (-(bounds.min.z + bounds.max.z) / 2) * scale,
);
wrapper.updateMatrix();
wrapper.updateMatrixWorld(true);
wrapper.name = "Wizardus Maximus";
wrapper.animations = model.animations;
wrapper.userData = {
  author: "madtrollstudio",
  source: "WizardusMaximus.fbx",
  sha256: createHash("sha256").update(bytes).digest("hex"),
  height: 2.5,
};
const json = wrapper.toJSON();
for (const image of json.images || [])
  if (textures.has(image.uuid)) image.url = textures.get(image.uuid);
mkdirSync(new URL("../public/models/", import.meta.url), { recursive: true });
writeFileSync(
  new URL("../public/models/wizard.json", import.meta.url),
  JSON.stringify(json),
);
writeFileSync(
  new URL("../public/models/wizard.json.gz", import.meta.url),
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
