import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  existsSync,
  unlinkSync,
} from "node:fs";
import { gzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import * as T from "three";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import { OBJLoader } from "three/addons/loaders/OBJLoader.js";
import { MTLLoader } from "three/addons/loaders/MTLLoader.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
const entries = JSON.parse(readFileSync("assets/source/wands/manifest.json"));
let blobs = [],
  paths = [],
  current;
globalThis.window = {
  URL: {
    createObjectURL(blob) {
      const path =
        "/models/wands/" +
        current +
        "/texture-" +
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
    const events = {};
    return {
      data: new Uint8Array([255, 255, 255, 255]),
      width: 1,
      height: 1,
      addEventListener(k, f) {
        events[k] = f;
      },
      removeEventListener(k) {
        delete events[k];
      },
      set src(v) {
        this._src = v;
        queueMicrotask(() => events.load?.call(this));
      },
      get src() {
        return this._src;
      },
    };
  },
};
for (const entry of entries) {
  current = entry.id;
  blobs = [];
  paths = [];
  const bytes = readFileSync("assets/source/wands/" + entry.source);
  let model;
  if (entry.source.endsWith(".fbx"))
    model = new FBXLoader().parse(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      "",
    );
  else {
    const loader = new OBJLoader();
    if (entry.mtl) {
      const creator = new MTLLoader().parse(
        readFileSync("assets/source/wands/" + entry.mtl, "utf8"),
        "",
      );
      creator.preload();
      loader.setMaterials(creator);
    }
    model = loader.parse(bytes.toString());
  }
  await new Promise((r) => setTimeout(r, 0));
  model.animations = [];
  const textures = new Map();
  let vertices = 0;
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry.deleteAttribute("uv1");
    o.geometry = mergeVertices(o.geometry, 1e-5);
    vertices += o.geometry.attributes.position.count;
    o.material = (Array.isArray(o.material) ? o.material : [o.material]).map(
      (m) => {
        if (m.map && m.map.image?.src?.startsWith("/models/"))
          textures.set(m.map.source.uuid, m.map.image.src);
        else if (m.map) m.map = null;
        return new T.MeshStandardMaterial({
          name: m.name,
          color: m.color,
          map: m.map,
          vertexColors: !!o.geometry.attributes.color,
          roughness: 0.7,
          metalness: 0.08,
          side: T.DoubleSide,
          transparent: m.opacity > 0 && m.opacity < 1,
          opacity: m.opacity > 0 ? m.opacity : 1,
        });
      },
    );
    if (o.material.length === 1) o.material = o.material[0];
    for (const g of o.geometry.groups)
      if (
        g.materialIndex < 0 ||
        g.materialIndex >= (Array.isArray(o.material) ? o.material.length : 1)
      )
        g.materialIndex = 0;
  });
  model.updateMatrixWorld(true);
  const b = new T.Box3().setFromObject(model),
    size = b.getSize(new T.Vector3()),
    pivot = new T.Group();
  pivot.add(model);
  // All cosmetics have tip along +Y and a grip origin 20% above the butt.
  if (size.x > size.y && size.x > size.z) pivot.rotation.z = Math.PI / 2;
  else if (size.z > size.y) pivot.rotation.x = -Math.PI / 2;
  if (["honey-wand", "paintbrush"].includes(entry.id)) {
    const pts = [],
      mean = new T.Vector3();
    model.traverse((o) => {
      if (!o.isMesh) return;
      const a = o.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) {
        const p = new T.Vector3()
          .fromBufferAttribute(a, i)
          .applyMatrix4(o.matrixWorld);
        pts.push(p);
        mean.add(p);
      }
    });
    mean.divideScalar(pts.length);
    const axis = new T.Vector3(0, 1, 0);
    for (let n = 0; n < 20; n++) {
      const sum = new T.Vector3();
      for (const p of pts) {
        const v = p.clone().sub(mean);
        sum.addScaledVector(v, v.dot(axis));
      }
      axis.copy(sum.normalize());
    }
    if (axis.y < 0) axis.negate();
    pivot.quaternion.setFromUnitVectors(axis, new T.Vector3(0, 1, 0));
  }
  if (["wooden-wand", "carved-wand", "oak-wand", "shovel"].includes(entry.id))
    pivot.quaternion.premultiply(
      new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), Math.PI),
    );
  pivot.updateMatrixWorld(true);
  const bounds = new T.Box3().setFromObject(pivot),
    sz = bounds.getSize(new T.Vector3()),
    length = entry.kind === "staff" ? 1.65 : 0.72,
    scale = length / sz.y;
  const offset = new T.Group();
  offset.add(pivot);
  offset.position.set(
    -(bounds.min.x + bounds.max.x) / 2,
    -bounds.min.y - sz.y * 0.2,
    -(bounds.min.z + bounds.max.z) / 2,
  );
  const root = new T.Group();
  root.add(offset);
  root.scale.setScalar(scale);
  root.userData = {
    id: entry.id,
    author: entry.author,
    source: entry.source,
    sha256: createHash("sha256").update(bytes).digest("hex"),
    length,
    grip: 0.2,
  };
  root.updateMatrixWorld(true);
  const json = root.toJSON();
  for (const image of json.images || [])
    if (textures.has(image.uuid)) image.url = textures.get(image.uuid);
  mkdirSync("public/models/wands/" + entry.id, { recursive: true });
  const used = new Set((json.images || []).map((i) => i.url));
  for (let i = 0; i < blobs.length; i++) {
    const path = "public" + paths[i];
    if (!used.has(paths[i])) {
      if (existsSync(path)) unlinkSync(path);
      continue;
    }
    writeFileSync(path, Buffer.from(await blobs[i].arrayBuffer()));
    execFileSync("convert", [path, "-resize", "1024x1024>", path]);
  }
  const raw = JSON.stringify(json);
  writeFileSync("public/models/wands/" + entry.id + "/model.json", raw);
  writeFileSync(
    "public/models/wands/" + entry.id + "/model.json.gz",
    gzipSync(raw),
  );
  console.log(
    entry.id,
    JSON.stringify({
      sourceSize: size.toArray(),
      size: sz.toArray(),
      vertices,
      textures: paths,
      bytes: raw.length,
    }),
  );
}
