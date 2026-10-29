import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import * as T from "three";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import { OBJLoader } from "three/addons/loaders/OBJLoader.js";
const directory = new URL("../public/assets/textures/", import.meta.url);
mkdirSync(directory, { recursive: true });
const blobs = new Map();
globalThis.window = {
  URL: {
    createObjectURL(blob) {
      const url = "blob:round-" + blobs.size;
      blobs.set(url, blob);
      return url;
    },
  },
};
const manager = new T.LoadingManager(),
  textures = [];
manager.addHandler(/.*/, {
  setPath() {
    return this;
  },
  load(url) {
    const t = new T.Texture();
    t.userData.url = url;
    t.image = {
      width: 1,
      height: 1,
      data: new Uint8Array([255, 255, 255, 255]),
    };
    t.colorSpace = T.SRGBColorSpace;
    textures.push(t);
    return t;
  },
});
const b = readFileSync(
    new URL(
      "../assets/source/creative-bazooka/Bazooka.001.fbx",
      import.meta.url,
    ),
  ),
  bazooka = new FBXLoader(manager).parse(
    b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength),
    "",
  );
const maps = new Map();
for (const t of textures) {
  const blob = blobs.get(t.userData.url);
  if (!blob) continue;
  const bytes = Buffer.from(await blob.arrayBuffer()),
    hash = createHash("sha256").update(bytes).digest("hex").slice(0, 20),
    name = hash + ".png",
    file = new URL(name, directory);
  if (!existsSync(file)) {
    const input = "/tmp/round-texture-" + hash;
    writeFileSync(input, bytes);
    const result = spawnSync(
      "python",
      [
        "-c",
        "from PIL import Image;import sys;im=Image.open(sys.argv[1]);im.thumbnail((1024,1024));im.convert('RGB').save(sys.argv[2],format='PNG')",
        input,
        file.pathname,
      ],
      { timeout: 15000 },
    );
    if (result.status !== 0) continue;
  }
  maps.set(t.source.uuid, "/assets/textures/" + name);
}
const missile = new OBJLoader().parse(
    readFileSync(
      new URL("../assets/source/nuke/Missile.obj", import.meta.url),
      "utf8",
    ),
  ),
  missileTexture = new T.Texture();
missileTexture.image = {
  width: 1,
  height: 1,
  data: new Uint8Array([255, 255, 255, 255]),
};
missileTexture.colorSpace = T.SRGBColorSpace;
writeFileSync(
  new URL("nuke-base.png", directory),
  readFileSync(
    new URL(
      "../assets/source/nuke/DefaultMaterial_Base_Color.png",
      import.meta.url,
    ),
  ),
);
maps.set(missileTexture.source.uuid, "/assets/textures/nuke-base.png");
for (const [id, source] of [
  ["bazooka", bazooka],
  ["missile", missile],
]) {
  source.updateMatrixWorld(true);
  const bounds = new T.Box3().setFromObject(source),
    center = bounds.getCenter(new T.Vector3()),
    scale =
      id === "bazooka"
        ? 0.95 / (bounds.max.z - bounds.min.z)
        : 12 / (bounds.max.x - bounds.min.x),
    root = new T.Group();
  root.userData = {
    author: id === "bazooka" ? "CreativeTrio" : "Poly by Google",
    muzzle: id === "bazooka" ? [0, 0.1, -0.425] : undefined,
  };
  source.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
    g.translate(-center.x, -center.y, -center.z);
    if (id === "missile") g.rotateZ(Math.PI / 2);
    g.scale(scale, scale, scale);
    if (id === "bazooka") g.translate(0, 0.1, 0.05);
    const materials = (
      Array.isArray(o.material) ? o.material : [o.material]
    ).map(
      (m) =>
        new T.MeshStandardMaterial({
          name: m.name,
          map:
            id === "missile"
              ? missileTexture
              : m.map && maps.has(m.map.source.uuid)
                ? m.map
                : null,
          color: id === "missile" || m.map ? 0xffffff : 0x8f7850,
          metalness: 0.55,
          roughness: 0.4,
          side: T.DoubleSide,
        }),
    );
    if (materials.length > 1 && !g.groups.length)
      g.addGroup(0, g.getAttribute("position").count, 0);
    root.add(new T.Mesh(g, materials.length === 1 ? materials[0] : materials));
  });
  const j = root.toJSON();
  for (const image of j.images || [])
    image.url = maps.get(image.uuid) || image.url;
  const data = JSON.stringify(j);
  writeFileSync(
    new URL("../public/assets/" + id + ".json", import.meta.url),
    data,
  );
  writeFileSync(
    new URL("../public/assets/" + id + ".json.gz", import.meta.url),
    gzipSync(data),
  );
  console.log(id, data.length);
}
