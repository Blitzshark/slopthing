import fs from "node:fs/promises";
import path from "node:path";
import { execFileSync, execFile } from "node:child_process";
import { promisify } from "node:util";
import { gzipSync, gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import * as T from "three";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import { mergeGroups } from "three/addons/utils/BufferGeometryUtils.js";
const exec = promisify(execFile),
  pub = path.resolve(import.meta.dirname, "../public"),
  cache = "/tmp/raid-assets";
await fs.mkdir(cache, { recursive: true });
const manifest = JSON.parse(
  await fs.readFile(pub + "/assets/manifest.json", "utf8"),
);
async function put(
  id,
  b,
  type,
  source,
  credit,
  license,
  changes = "Bundled locally for the game.",
) {
  const ext = type === "texture" ? "jpg" : type === "json" ? "json" : "glb",
    p = "assets/models/" + id + "." + ext + ".gz";
  await fs.writeFile(path.join(pub, p), gzipSync(b, { level: 9 }));
  const record = {
    id,
    path: p,
    type,
    credit,
    license,
    source,
    changes,
    bytes: b.length,
    sha256: createHash("sha256").update(b).digest("hex"),
  };
  const idx = manifest.findIndex((a) => a.id === id);
  if (idx >= 0) manifest[idx] = record;
  else manifest.push(record);
  console.log(id, Math.round(b.length / 1024) + " KB");
}
async function get(url, file) {
  await exec("curl", ["-LfSs", "--max-time", "70", url, "-o", file]);
  return fs.readFile(file);
}
const base =
  "https://raw.githubusercontent.com/playcanvas/engine/main/examples/assets/textures/terrain/";
for (const [id, name] of [
  ["grass", "sparse_grass"],
  ["dirt", "dirt_aerial_02"],
  ["sand", "aerial_beach_01"],
  ["gravel", "aerial_rocks_02"],
  ["rock", "rock_face_03"],
])
  for (const [suffix, part] of [
    ["color", "diff"],
    ["normal", "nor"],
  ])
    await put(
      id + "-" + suffix,
      await get(
        base + name + "_" + part + "_1k.jpg",
        cache + "/" + id + "-" + suffix + ".jpg",
      ),
      "texture",
      base + "polyhaven.credits.txt",
      "Poly Haven photographers (see terrain credits)",
      "CC0-1.0",
      "Original 1K diffuse and OpenGL normal scans. Repeated and tinted for the battlefield.",
    );
await fs.writeFile(
  pub + "/assets/licenses/terrain-polyhaven.txt",
  await get(base + "polyhaven.credits.txt", cache + "/terrain-credits.txt"),
);
const bab = "https://raw.githubusercontent.com/BabylonJS/Assets/master/meshes/";
for (const [id, file] of [["window-module", "Buildings/window.glb"]])
  await put(
    id,
    await get(bab + file, cache + "/" + id + ".glb"),
    "glb",
    bab + file,
    "Kammertonus / Babylon.js Assets",
    "CC-BY-4.0",
    "Scaled and arranged for the battlefield.",
  );
await fs.writeFile(
  pub + "/assets/licenses/buildings-author.txt",
  await get(bab + "Buildings/licence.md", cache + "/buildings-author.txt"),
);
const bytes = execFileSync(
    "git",
    ["show", "c37ee68:assets/source/fps-pack/M939 Truck/m939Truck.fbx"],
    { maxBuffer: 10 * 1024 * 1024 },
  ),
  obj = new FBXLoader().parse(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    "",
  );
const colors = {
  Tires: "#171d1f",
  tire_2: "#303739",
  grey1: "#59615b",
  grey2: "#353f3c",
  Body: "#4b5948",
  Body2: "#3a483c",
  BackCovering: "#797960",
  seats: "#343c33",
  mirror: "#719699",
  light_front: "#e3d3a6",
  light_back: "#a94c3c",
};
obj.traverse((o) => {
  if (o.isMesh) {
    o.material = (Array.isArray(o.material) ? o.material : [o.material]).map(
      (m) =>
        new T.MeshStandardMaterial({
          name: m.name,
          color: colors[m.name] || "#57604e",
          roughness: /Tire|Cover|seat/.test(m.name) ? 0.95 : 0.58,
          metalness: /Body|grey/.test(m.name) ? 0.45 : 0.05,
        }),
    );
    if (o.geometry.groups.length > 16) mergeGroups(o.geometry);
  }
});
await put(
  "truck",
  Buffer.from(JSON.stringify(obj.toJSON())),
  "json",
  "Original FPS pack uploaded by the game owner, M939 Truck by J-Toastie",
  "J-Toastie",
  "User-supplied asset",
  "Converted from the supplied FBX. Materials adjusted and model scaled for static vehicle cover.",
);
const old = manifest.find((a) => a.id === "courtyard");
if (old) {
  await fs.unlink(path.join(pub, old.path));
  manifest.splice(manifest.indexOf(old), 1);
}
await fs.writeFile(
  pub + "/assets/manifest.json",
  JSON.stringify(manifest, null, 2) + "\n",
);

// The treeline uses a scanned CC0 fir, extracted and decoded for offline play.
await get(
  bab + "PineForest/pine-forest-ruins-f35-b10.glb",
  "/tmp/pine-forest.glb",
);
await fs.writeFile(
  pub + "/assets/licenses/forest-polyhaven.txt",
  await get(bab + "PineForest/LICENSE.txt", cache + "/forest-license.txt"),
);
await exec(process.execPath, [
  path.resolve(import.meta.dirname, "import-forest.mjs"),
]);
