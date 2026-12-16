// Extract a single CC0 Poly Haven fir from Babylon's public PineForest scene.
// Download source to /tmp/pine-forest.glb before running this one-time import.
import fs from "node:fs/promises";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { createRequire } from "node:module";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { prune, dequantize } from "@gltf-transform/functions";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import sharp from "sharp";
const require = createRequire(import.meta.url);
const basisPath = new URL(
  "../node_modules/three/examples/jsm/libs/basis/",
  import.meta.url,
);
const basisJS = await fs.readFile(
  new URL("basis_transcoder.js", basisPath),
  "utf8",
);
const basis = { exports: {} };
new Function("module", "exports", "require", "__dirname", basisJS)(
  basis,
  basis.exports,
  require,
  new URL(".", basisPath).pathname,
);
const transcoder = await basis.exports({
  wasmBinary: await fs.readFile(new URL("basis_transcoder.wasm", basisPath)),
});
transcoder.initializeBasis();
await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder });
const doc = await io.read("/tmp/pine-forest.glb");
const root = doc.getRoot();
const tree = root
  .listNodes()
  .find((n) => n.getExtras().sourceObject === "fir_sapling_medium_c");
if (!tree) throw new Error("Source fir missing");
for (const n of [...root.listNodes()]) if (n !== tree) n.dispose();
for (const ext of root.listExtensionsUsed())
  if (ext.extensionName === "EXT_mesh_gpu_instancing") ext.dispose();
tree
  .setName("Poly Haven fir sapling")
  .setTranslation([0, 0, 0])
  .setScale([1, 1, 1])
  .setRotation([0, 0, 0, 1]);
for (const scene of root.listScenes())
  if (!scene.listChildren().includes(tree)) scene.addChild(tree);
await doc.transform(prune(), dequantize());
for (const tex of root.listTextures()) {
  if (tex.getMimeType() !== "image/ktx2") continue;
  const file = new transcoder.KTX2File(tex.getImage());
  if (!file.isValid() || !file.startTranscoding())
    throw new Error("Invalid KTX2");
  const width = file.getWidth(),
    height = file.getHeight();
  const rgba = new Uint8Array(file.getImageTranscodedSizeInBytes(0, 0, 0, 13));
  if (!file.transcodeImage(rgba, 0, 0, 0, 13, 0, -1, -1))
    throw new Error("Failed transcode");
  tex
    .setImage(
      await sharp(rgba, { raw: { width, height, channels: 4 } })
        .png()
        .toBuffer(),
    )
    .setMimeType("image/png");
  file.close();
  file.delete();
}
for (const ext of root.listExtensionsUsed())
  if (
    ["KHR_texture_basisu", "EXT_meshopt_compression"].includes(
      ext.extensionName,
    )
  )
    ext.dispose();
const bytes = Buffer.from(await io.writeBinary(doc));
const pub = new URL("../public/", import.meta.url);
await fs.writeFile(
  new URL("assets/models/field-tree.glb.gz", pub),
  gzipSync(bytes, { level: 9 }),
);
const manifest = JSON.parse(
  await fs.readFile(new URL("assets/manifest.json", pub), "utf8"),
);
let record = manifest.find((x) => x.id === "field-tree");
if (!record) {
  record = {
    id: "field-tree",
    path: "assets/models/field-tree.glb.gz",
    type: "glb",
  };
  manifest.push(record);
}
Object.assign(record, {
  credit: "Poly Haven photographers and artists — Pine Forest collection",
  license: "CC0-1.0",
  source: "https://github.com/BabylonJS/Assets/tree/master/meshes/PineForest",
  changes:
    "One fir sapling extracted from the CC0 Pine Forest scene; instancing removed, quantization decoded and KTX2 textures converted to PNG for offline compatibility.",
  bytes: bytes.length,
  sha256: createHash("sha256").update(bytes).digest("hex"),
});
await fs.writeFile(
  new URL("assets/manifest.json", pub),
  JSON.stringify(manifest, null, 2) + "\n",
);
console.log(
  `Field fir: ${Math.round(bytes.length / 1024)} KB, ${root.listMeshes().length} mesh, ${root.listTextures().length} textures`,
);
