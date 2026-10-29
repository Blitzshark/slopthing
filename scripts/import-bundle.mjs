import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import * as T from "three";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import { BUNDLE } from "../public/catalog.js";
const blobs = new Map();
globalThis.window = {
  URL: {
    createObjectURL(blob) {
      const key = "blob:asset-" + blobs.size;
      blobs.set(key, blob);
      return key;
    },
  },
};
const directory = new URL("../public/assets/textures/", import.meta.url);
mkdirSync(directory, { recursive: true });
const manifest = {};
for (const spec of BUNDLE) {
  const b = readFileSync(
      new URL("../assets/source/firearms-bundle/" + spec.file, import.meta.url),
    ),
    manager = new T.LoadingManager(),
    textures = [];
  const handler = {
    path: "",
    setPath(path) {
      this.path = path;
      return this;
    },
    load(url) {
      const t = new T.Texture();
      t.userData.sourceURL = url;
      t.image = {
        data: new Uint8Array([255, 255, 255, 255]),
        width: 1,
        height: 1,
      };
      t.colorSpace = T.SRGBColorSpace;
      textures.push(t);
      return t;
    },
  };
  manager.addHandler(/.*/, handler);
  const source = new FBXLoader(manager).parse(
    b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength),
    "",
  );
  source.updateMatrixWorld(true);
  const bounds = new T.Box3().setFromObject(source),
    scale = spec.length / (bounds.max.z - bounds.min.z),
    root = new T.Group();
  root.name = spec.name;
  root.userData = {
    author: spec.id === "rpg" ? "austincford" : "User-supplied firearms bundle",
    file: spec.file,
    sha256: createHash("sha256").update(b).digest("hex"),
    muzzle: [0, 0.105, -bounds.max.z * scale + 0.08],
  };
  const imageURLs = new Map();
  for (const texture of textures) {
    const blob = blobs.get(texture.userData.sourceURL);
    if (!blob) continue;
    const bytes = Buffer.from(await blob.arrayBuffer());
    if (!bytes.length) continue;
    const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 20),
      file = hash + ".png";
    const input = "/tmp/firearm-texture-" + hash + ".tga",
      output = new URL(file, directory);
    writeFileSync(input, bytes);
    const converted = existsSync(output)
      ? { status: 0 }
      : spawnSync(
          "python",
          [
            "-c",
            "from PIL import Image;import sys;im=Image.open(sys.argv[1]);im.thumbnail((1024,1024));im.convert('RGB').save(sys.argv[2],format='PNG')",
            input,
            output.pathname,
          ],
          { timeout: 15000 },
        );
    if (converted.status !== 0) {
      console.log("texture skipped", hash);
      continue;
    }
    imageURLs.set(texture.source.uuid, "/assets/textures/" + file);
    manifest[file] = true;
  }
  const allY = [],
    samples = [],
    gripZ = [];
  source.traverse((o) => {
    if (o.isMesh) {
      const p = o.geometry.attributes.position,
        v = new T.Vector3();
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
        allY.push(v.y);
        samples.push({ y: v.y, z: v.z });
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        if (mats.some((m) => /Pistol_Grip/.test(m.name))) gripZ.push(v.z);
      }
    }
  });
  allY.sort((a, b) => a - b);
  const offsetY =
    spec.category === "Launcher"
      ? 0.105
      : 0.105 - allY[Math.floor(allY.length * 0.72)] * scale;
  let originZ = 0.08;
  const gripSamples =
    spec.category === "Pistol"
      ? samples
          .filter(
            (v) => v.y < bounds.min.y + (bounds.max.y - bounds.min.y) * 0.2,
          )
          .map((v) => v.z)
      : gripZ;
  if (gripSamples.length)
    originZ =
      0.07 -
      (gripSamples.reduce((a, b) => a + b, 0) / gripSamples.length) * scale;
  root.userData.muzzle = [0, 0.105, bounds.min.z * scale + originZ];
  root.userData.forward = "-Z";
  source.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld);

    g.scale(scale, scale, scale);
    g.translate(0, offsetY, originZ);
    const mats = (Array.isArray(o.material) ? o.material : [o.material]).map(
      (m) => {
        const map = m.map && imageURLs.has(m.map.source.uuid) ? m.map : null;
        return new T.MeshStandardMaterial({
          name: m.name,
          map,
          color: map
            ? 0xffffff
            : /Wood|Bakelite/i.test(m.name)
              ? 0x795941
              : 0x52606a,
          metalness: 0.45,
          roughness: 0.55,
          side: T.DoubleSide,
          transparent: false,
          opacity: 1,
        });
      },
    );
    const mesh = new T.Mesh(g, mats);
    mesh.name = o.name;
    root.add(mesh);
  });
  root.userData.muzzle[1] = 0.105;
  const buckets = new Map();
  for (const mesh of [...root.children]) {
    const g = mesh.geometry,
      p = g.attributes.position,
      n = g.attributes.normal,
      uv = g.attributes.uv,
      index = g.index,
      groups = g.groups.length
        ? g.groups
        : [
            {
              start: 0,
              count: index ? index.count : p.count,
              materialIndex: 0,
            },
          ];
    for (const batch of groups) {
      const material = mesh.material[batch.materialIndex || 0],
        key =
          material.name +
          "|" +
          (material.map ? imageURLs.get(material.map.source.uuid) : "");
      let item = buckets.get(key);
      if (!item) {
        item = { material, p: [], n: [], uv: [] };
        buckets.set(key, item);
      }
      for (let k = batch.start; k < batch.start + batch.count; k++) {
        const i = index ? index.getX(k) : k;
        item.p.push(p.getX(i), p.getY(i), p.getZ(i));
        item.n.push(n.getX(i), n.getY(i), n.getZ(i));
        item.uv.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
      }
    }
    root.remove(mesh);
  }
  for (const item of buckets.values()) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(item.p, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(item.n, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(item.uv, 2));
    root.add(new T.Mesh(g, item.material));
  }
  const json = root.toJSON();
  for (const image of json.images || [])
    image.url = imageURLs.get(image.uuid) || image.url;
  const data = JSON.stringify(json);
  writeFileSync(
    new URL("../public/assets/" + spec.id + ".json", import.meta.url),
    data,
  );
  writeFileSync(
    new URL("../public/assets/" + spec.id + ".json.gz", import.meta.url),
    gzipSync(data),
  );
  console.log(spec.id, root.children.length, data.length);
}
writeFileSync(
  new URL("../public/assets/texture-manifest.json", import.meta.url),
  JSON.stringify(Object.keys(manifest)),
);
