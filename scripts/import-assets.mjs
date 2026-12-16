import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { prune, dedup, resample } from "@gltf-transform/functions";
import fs from "node:fs/promises";
import { execFileSync } from "node:child_process";
import path from "node:path";
const root = path.resolve(import.meta.dirname, ".."),
  cache = "/tmp/low-tide-imports",
  out = path.join(root, "public/assets/models");
await fs.mkdir(cache, { recursive: true });
await fs.mkdir(out, { recursive: true });
const kay =
  "https://raw.githubusercontent.com/KayKit-Game-Assets/KayKit-Medieval-Hexagon-Pack-1.0/main/addons/kaykit_medieval_hexagon_pack/Assets/gltf/";
const chars =
  "https://raw.githubusercontent.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0/main/addons/kaykit_character_pack_adventures/";
const list = [
  ["rogue", chars + "Characters/gltf/Rogue.glb"],
  ["barbarian", chars + "Characters/gltf/Barbarian.glb"],
  ["house", kay + "buildings/blue/building_home_A_blue.gltf"],
  ["cottage", kay + "buildings/green/building_home_B_green.gltf"],
  ["market", kay + "buildings/red/building_market_red.gltf"],
  ["forge", kay + "buildings/blue/building_blacksmith_blue.gltf"],
  ["windmill", kay + "buildings/yellow/building_windmill_yellow.gltf"],
  ["well", kay + "buildings/blue/building_well_blue.gltf"],
  ["tree", kay + "decoration/nature/tree_single_A.gltf"],
  ["pine", kay + "decoration/nature/tree_single_B.gltf"],
  ["rock", kay + "decoration/nature/rock_single_A.gltf"],
  ["axe", chars + "Assets/gltf/axe_1handed.gltf"],
  ["crossbow", chars + "Assets/gltf/crossbow_2handed.gltf"],
  [
    "blaster",
    "https://raw.githubusercontent.com/KenneyNL/Starter-Kit-FPS/main/models/blaster.glb",
  ],
  [
    "repeater",
    "https://raw.githubusercontent.com/KenneyNL/Starter-Kit-FPS/main/models/blaster-repeater.glb",
  ],
  [
    "arms",
    "https://raw.githubusercontent.com/zees-games/zee-gs-weapons/main/assets/arms/arms-rigged.glb",
  ],
];
const keep = [
  "Idle",
  "Walking_A",
  "Running_A",
  "Interact",
  "1H_Melee_Attack_Chop",
  "2H_Ranged_Shoot",
  "2H_Ranged_Reload",
  "Death_A",
];
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
async function download(url, file) {
  execFileSync("curl", [
    "-L",
    "--fail",
    "--silent",
    "--show-error",
    "--max-time",
    "45",
    String(url),
    "-o",
    file,
  ]);
}
for (const [name, url] of list) {
  if (process.argv.length > 2 && !process.argv.slice(2).includes(name))
    continue;
  const dir = path.join(cache, name);
  await fs.mkdir(dir, { recursive: true });
  const file = path.join(dir, path.basename(url));
  await download(url, file);
  const bytes = await fs.readFile(file);
  const data = url.endsWith(".gltf")
    ? JSON.parse(bytes.toString())
    : JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString());
  for (const q of [...(data.buffers || []), ...(data.images || [])])
    if (q.uri && !q.uri.startsWith("data:")) {
      const local = path.join(dir, q.uri);
      await fs.mkdir(path.dirname(local), { recursive: true });
      await download(new URL(q.uri, url), local);
    }

  const doc = await io.read(file);
  for (const anim of doc.getRoot().listAnimations())
    if (!keep.includes(anim.getName())) anim.dispose();
  await doc.transform(resample({ tolerance: 0.001 }), dedup(), prune());
  await io.write(path.join(out, name + ".glb"), doc);
  console.log(name, (await fs.stat(path.join(out, name + ".glb"))).size);
}
const manifest = list.map(([id, source]) => ({
  id,
  path: "assets/models/" + id + ".glb",
  source,
  license: "CC0-1.0",
}));
await fs.writeFile(
  path.join(root, "public/assets/manifest.json"),
  JSON.stringify(manifest, null, 2) + "\n",
);
