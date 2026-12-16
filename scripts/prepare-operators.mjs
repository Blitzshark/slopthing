import fs from "node:fs/promises";
import path from "node:path";
import { gzipSync, gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { prune } from "@gltf-transform/functions";
export async function prepareOperators() {
  const pub = path.resolve(import.meta.dirname, "../public"),
    manifest = JSON.parse(
      await fs.readFile(pub + "/assets/manifest.json", "utf8"),
    ),
    io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  for (const id of ["operator", "helmet"]) {
    const a = manifest.find((a) => a.id === id),
      file = path.join(pub, a.path),
      doc = await io.readBinary(gunzipSync(await fs.readFile(file))),
      root = doc.getRoot();
    if (root.getExtras().raidPrepared) continue;
    for (const m of root.listMeshes())
      for (const p of m.listPrimitives()) {
        const index = p.getIndices(),
          positions = p.getAttribute("POSITION");
        if (!index || !positions) continue;
        const old = index.getArray(),
          keep = [];
        for (let i = 0; i < old.length; i += 3) {
          const value =
            (positions.getElement(old[i], [])[id === "operator" ? 2 : 1] +
              positions.getElement(old[i + 1], [])[id === "operator" ? 2 : 1] +
              positions.getElement(old[i + 2], [])[id === "operator" ? 2 : 1]) /
            3;
          if (id === "operator" ? value < 1.25 : value > 0.27)
            keep.push(old[i], old[i + 1], old[i + 2]);
        }
        index.setArray(new old.constructor(keep));
      }
    if (id === "operator")
      for (const m of root.listMaterials())
        m.setBaseColorTexture(null)
          .setNormalTexture(null)
          .setMetallicRoughnessTexture(null)
          .setOcclusionTexture(null)
          .setEmissiveTexture(null)
          .setBaseColorFactor([0.14, 0.18, 0.2, 1])
          .setRoughnessFactor(0.92)
          .setMetallicFactor(0);
    root.setExtras({ ...root.getExtras(), raidPrepared: true });
    await doc.transform(prune());
    const bytes = await io.writeBinary(doc);
    await fs.writeFile(file, gzipSync(bytes, { level: 9 }));
    a.bytes = bytes.length;
    a.sha256 = createHash("sha256").update(bytes).digest("hex");
    a.changes +=
      id === "operator"
        ? " Source head removed and replaced in-game with the Flight Helmet. Body branding texture removed and cloth material substituted; tactical gear and aiming poses added."
        : " Display stand geometry trimmed; helmet fitted to the combat character. Visor transmission disabled at runtime for performance.";
    console.log("Prepared", id, Math.round(bytes.length / 1024) + " KB");
  }
  await fs.writeFile(
    pub + "/assets/manifest.json",
    JSON.stringify(manifest, null, 2) + "\n",
  );
}
if (process.argv[1] === new URL(import.meta.url).pathname)
  await prepareOperators();
