import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import * as T from "three";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import { OBJLoader } from "three/addons/loaders/OBJLoader.js";
const texturesDir = new URL("../public/assets/textures/", import.meta.url);
mkdirSync(texturesDir, { recursive: true });
const blobs = new Map();
globalThis.window = {
  URL: {
    createObjectURL(blob) {
      const id = "blob:pack-" + blobs.size;
      blobs.set(id, blob);
      return id;
    },
  },
};
const specs = [
  ["c4", "c4/C4.fbx", 0.45, "case"],
  ["grenade", "creative-grenade/Hand_grenade.001.fbx", 0.19, "y"],
  ["range-grenade", "fps-pack/Grenade/Grenade.fbx", 0.22, "y"],
  ["shotgun", "fps-pack/Mossberg 590A1/Mossberg590A1.fbx", 1.02, "gun"],
  ["truck", "fps-pack/M939 Truck/m939Truck.fbx", 8, "truck"],
  ["gun-case", "fps-pack/Gun Case/GunCase.obj", 1.2, "case"],
  [
    "gun-case-weapons",
    "fps-pack/Gun Case Weapons/GunCaseWeapons.obj",
    1.2,
    "case",
  ],
  ["ammo-rifle", "fps-pack/7.62x39mm/7.62x39mm.obj", 0.07, "ammo"],
  ["ammo-pistol", "fps-pack/9x19mm/9x19mm.obj", 0.033, "ammo"],
];
for (const [id, file, length, kind] of specs) {
  const bytes = readFileSync(
      new URL("../assets/source/" + file, import.meta.url),
    ),
    loaded = [],
    manager = new T.LoadingManager();
  manager.addHandler(/.*/, {
    setPath() {
      return this;
    },
    load(url) {
      const t = new T.Texture();
      t.userData.url = url;
      t.image = {
        data: new Uint8Array([255, 255, 255, 255]),
        width: 1,
        height: 1,
      };
      t.colorSpace = T.SRGBColorSpace;
      loaded.push(t);
      return t;
    },
  });
  const source = file.endsWith(".obj")
    ? new OBJLoader().parse(bytes.toString())
    : new FBXLoader(manager).parse(
        bytes.buffer.slice(
          bytes.byteOffset,
          bytes.byteOffset + bytes.byteLength,
        ),
        "",
      );
  source.updateMatrixWorld(true);
  const urls = new Map();
  for (const texture of loaded) {
    const blob = blobs.get(texture.userData.url);
    if (!blob) continue;
    const data = Buffer.from(await blob.arrayBuffer()),
      hash = createHash("sha256").update(data).digest("hex").slice(0, 20),
      name = hash + ".png",
      out = new URL(name, texturesDir);
    if (!existsSync(out)) {
      const temp = "/tmp/pack-" + hash;
      writeFileSync(temp, data);
      const r = spawnSync(
        "python",
        [
          "-c",
          "from PIL import Image;import sys;im=Image.open(sys.argv[1]);im.thumbnail((1024,1024));im.convert('RGB').save(sys.argv[2],format='PNG')",
          temp,
          out.pathname,
        ],
        { timeout: 15000 },
      );
      if (r.status !== 0) throw Error("Could not decode " + name);
    }
    urls.set(texture.source.uuid, "/assets/textures/" + name);
  }
  const bounds = new T.Box3().setFromObject(source),
    size = bounds.getSize(new T.Vector3()),
    center = bounds.getCenter(new T.Vector3()),
    scale =
      length /
      (kind === "gun" || kind === "truck"
        ? size.x
        : kind === "y"
          ? size.y
          : Math.max(size.x, size.y, size.z)),
    root = new T.Group(),
    batches = new Map();
  let offsetY = kind === "gun" ? 0.105 : 0,
    offsetZ = kind === "gun" ? -0.12 : 0;
  source.traverse((o) => {
    if (!o.isMesh) return;
    let g = o.geometry.clone().applyMatrix4(o.matrixWorld);
    g.translate(
      -center.x,
      -(kind === "truck" ? bounds.min.y : center.y),
      -center.z,
    );
    if (kind === "gun" || kind === "truck") g.rotateY(Math.PI / 2);
    g.scale(scale, scale, scale);
    if (kind === "gun") g.translate(0, offsetY, offsetZ);
    const p = g.attributes.position,
      n = g.attributes.normal,
      uv = g.attributes.uv,
      index = g.index,
      materials = Array.isArray(o.material) ? o.material : [o.material];
    for (const group of g.groups.length
      ? g.groups
      : [
          { start: 0, count: index ? index.count : p.count, materialIndex: 0 },
        ]) {
      const old = materials[group.materialIndex || 0],
        key = old.uuid;
      let batch = batches.get(key);
      if (!batch) {
        const color = old.color?.clone() || new T.Color(0x606c71);
        if (file.endsWith(".obj"))
          color.setHex(kind === "ammo" ? 0xa88a45 : 0x3d4c46);
        const map = old.map && urls.has(old.map.source.uuid) ? old.map : null;
        const material = new T.MeshStandardMaterial({
          name: old.name || o.name,
          color: map ? 0xffffff : color,
          map,
          metalness:
            /screen|tape|grenade_green|body|cover|wood|plastic|seat/i.test(
              old.name,
            )
              ? 0.12
              : 0.55,
          roughness: 0.58,
          side: T.DoubleSide,
        });
        if (/screen|light_front/i.test(old.name)) {
          material.emissive.setHex(0x6c9e83);
          material.emissiveIntensity = 0.45;
        }
        batch = { material, p: [], n: [], uv: [] };
        batches.set(key, batch);
      }
      for (let k = group.start; k < group.start + group.count; k++) {
        const i = index ? index.getX(k) : k;
        batch.p.push(p.getX(i), p.getY(i), p.getZ(i));
        batch.n.push(n?.getX(i) ?? 0, n?.getY(i) ?? 1, n?.getZ(i) ?? 0);
        batch.uv.push(uv?.getX(i) || 0, uv?.getY(i) || 0);
      }
    }
  });
  for (const batch of batches.values()) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(batch.p, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(batch.n, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(batch.uv, 2));
    const mesh = new T.Mesh(g, batch.material);
    mesh.name = batch.material.name;
    root.add(mesh);
  }
  if (id === "shotgun") {
    const pump = new T.Group();
    pump.name = "pump";
    for (const mesh of [...root.children]) {
      const attributes = mesh.geometry.attributes,
        body = { position: [], normal: [], uv: [] },
        moving = { position: [], normal: [], uv: [] };
      for (let i = 0; i < attributes.position.count; i += 3) {
        let movable = true;
        for (let k = 0; k < 3; k++) {
          const z = attributes.position.getZ(i + k),
            y = attributes.position.getY(i + k);
          movable &&= z > -0.45 && z < -0.18 && y < 0.159;
        }
        const target = movable ? moving : body;
        for (const name of ["position", "normal", "uv"]) {
          const a = attributes[name];
          for (let k = 0; k < 3; k++)
            for (let c = 0; c < a.itemSize; c++)
              target[name].push(a.array[(i + k) * a.itemSize + c]);
        }
      }
      const geometry = (data) => {
        const g = new T.BufferGeometry();
        for (const name of ["position", "normal", "uv"])
          g.setAttribute(
            name,
            new T.Float32BufferAttribute(data[name], name === "uv" ? 2 : 3),
          );
        return g;
      };
      if (moving.position.length) {
        mesh.geometry.dispose();
        mesh.geometry = geometry(body);
        const part = new T.Mesh(geometry(moving), mesh.material);
        part.name = "Fore-end";
        pump.add(part);
      }
    }
    if (pump.children.length) root.add(pump);
  }
  root.name = id;
  root.userData = {
    author: id === "grenade" ? "CreativeTrio" : "J-Toastie",
    source: file,
    sha256: createHash("sha256").update(bytes).digest("hex"),
  };
  if (kind === "gun")
    Object.assign(root.userData, { muzzle: [0, 0.185, -0.63], forward: "-Z" });
  const json = root.toJSON();
  for (const image of json.images || [])
    image.url = urls.get(image.uuid) || image.url;
  const text = JSON.stringify(json);
  writeFileSync(
    new URL("../public/assets/" + id + ".json", import.meta.url),
    text,
  );
  writeFileSync(
    new URL("../public/assets/" + id + ".json.gz", import.meta.url),
    gzipSync(text),
  );
  console.log(
    id,
    "meshes",
    root.children.length,
    "size",
    new T.Box3()
      .setFromObject(root)
      .getSize(new T.Vector3())
      .toArray()
      .map((v) => v.toFixed(3)),
  );
}
