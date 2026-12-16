import fs from "node:fs/promises";
import path from "node:path";
import { execFileSync, execFile } from "node:child_process";
import { promisify } from "node:util";
import { gzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { textureCompress, prune, dedup } from "@gltf-transform/functions";
import sharp from "sharp";
const exec = promisify(execFile),
  root = path.resolve(import.meta.dirname, ".."),
  cache = "/tmp/raid-assets",
  dir = path.join(root, "public/assets");
await fs.mkdir(cache, { recursive: true });
await fs.mkdir(dir + "/models", { recursive: true });
await fs.mkdir(dir + "/licenses", { recursive: true });
const manifest = [];
async function fetch(url, file) {
  await exec("curl", ["-LfsS", "--max-time", "90", url, "-o", file]);
  return fs.readFile(file);
}
async function put(
  id,
  bytes,
  type,
  credit,
  license,
  source,
  changes = "Bundled and gzip-compressed for offline play.",
) {
  const file =
    "assets/models/" +
    id +
    "." +
    (type === "json" ? "json" : type === "hdr" ? "hdr" : "glb") +
    ".gz";
  const encoded = gzipSync(bytes, { level: 9 });
  await fs.writeFile(path.join(root, "public", file), encoded);
  manifest.push({
    id,
    path: file,
    type,
    credit,
    license,
    source,
    changes,
    bytes: bytes.length,
    sha256: createHash("sha256").update(bytes).digest("hex"),
  });
  console.log(id, Math.round(encoded.length / 1024) + " KB");
}
const old = (ref, file) =>
  execFileSync("git", ["show", ref + ":" + file], {
    cwd: root,
    maxBuffer: 30 * 1024 * 1024,
  });
for (const [id, file] of [
  ["akm", "akm"],
  ["pistol", "glock"],
  ["shotgun", "shotgun"],
])
  await put(
    id,
    old("c37ee68", "public/assets/" + file + ".json"),
    "json",
    "J-Toastie — supplied FPS pack",
    "User-supplied asset",
    "Original uploads supplied by the game owner; preserved in commit c37ee68 under assets/source.",
    "Converted from the supplied FBX. Original skeletal firing and reload clips retained for AKM and Glock. Shotgun is a static mesh with locally animated pump and reload. Materials adjusted for physically based lighting.",
  );
for (const id of ["barrel"])
  await put(
    id,
    old("95fec18", "public/assets/props/" + id + ".glb"),
    "glb",
    "Babylon.js Assets contributors",
    "CC-BY-4.0",
    "https://github.com/BabylonJS/Assets",
  );
await put(
  "sunset",
  await fetch(
    "https://raw.githubusercontent.com/pmndrs/drei-assets/master/hdri/venice_sunset_1k.hdr",
    cache + "/sunset.hdr",
  ),
  "hdr",
  "HDRI Haven / Poly Haven",
  "CC0-1.0",
  "https://polyhaven.com/a/venice_sunset",
);
const base =
  "https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/";
await put(
  "operator",
  await fetch(
    base + "CesiumMan/glTF-Binary/CesiumMan.glb",
    cache + "/operator.glb",
  ),
  "glb",
  "Cesium, 2017",
  "CC-BY-4.0",
  base + "CesiumMan/README.md",
  "Animation reused and edited at runtime for patrol, aiming and death. Tactical gear added; uniform tinted. Cesium logo is part of the source artwork and implies no affiliation.",
);
const helmetUrl = base + "FlightHelmet/glTF/",
  helmetFile = cache + "/FlightHelmet.gltf";
const json = JSON.parse(
  (await fetch(helmetUrl + "FlightHelmet.gltf", helmetFile)).toString(),
);
const files = [...json.buffers, ...json.images].map((a) => a.uri);
for (let i = 0; i < files.length; i += 4)
  await Promise.all(
    files
      .slice(i, i + 4)
      .map((name) => fetch(helmetUrl + name, cache + "/" + name)),
  );
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS),
  doc = await io.read(helmetFile);
await doc.transform(
  textureCompress({ encoder: sharp, targetFormat: "webp", resize: [512, 512] }),
  dedup(),
  prune(),
);
await put(
  "helmet",
  await io.writeBinary(doc),
  "glb",
  "Gary Hsu / glTF Sample Assets",
  "CC0-1.0",
  base + "FlightHelmet/README.md",
  "Textures resized to 512 and encoded as WebP. Scaled and repositioned on the boss character.",
);
for (const f of ["CC-BY-4.0.txt", "CC0-1.0.txt"])
  await fs.writeFile(
    dir + "/licenses/" + f,
    old("95fec18", "assets/licenses/" + f),
  );
for (const [id, file] of [
  ["CesiumMan", "operator-source.md"],
  ["FlightHelmet", "helmet-source.md"],
])
  await fs.writeFile(
    dir + "/licenses/" + file,
    await fetch(base + id + "/README.md", cache + "/" + file),
  );
await fs.writeFile(
  dir + "/licenses/owner-supplied-fps.txt",
  "FPS rigs, arm meshes, authored animation clips and Mossberg shotgun: J-Toastie. Files supplied by the game owner in this conversation (FPS Rig AKM, FPS Rig, Rigged FPS Arms, and FPS Pack). Recovered from their previously imported game assets at c37ee68. The original source FBX files remain in repository history. These uploads are used under the game owner's authorization; no independent commercial license is asserted. Other included third-party assets have the separate licenses recorded in manifest.json.\n",
);
await fs.writeFile(
  dir + "/licenses/polyhaven.txt",
  "Venice Sunset HDRI — HDRI Haven / Poly Haven. https://polyhaven.com/a/venice_sunset . CC0 1.0 Universal. Source HDRI obtained through https://github.com/pmndrs/drei-assets . Environment converted to a PMREM cube map at runtime.\n",
);
await fs.writeFile(
  dir + "/manifest.json",
  JSON.stringify(manifest, null, 2) + "\n",
);

const { prepareOperators } = await import("./prepare-operators.mjs");
await prepareOperators();
