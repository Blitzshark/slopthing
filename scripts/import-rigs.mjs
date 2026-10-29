import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import * as T from "three";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
const colors = {
  Shirt: 0x384550,
  Glove: 0x9ca6a4,
  Skin: 0xb89078,
  Frame: 0x373d42,
  Black: 0x222629,
  Slide: 0x667079,
  White: 0xd8d9cf,
  GrayShade2: 0x525c64,
  Magazine: 0x323a40,
  BulletCasing: 0xbfa06b,
  BulletTip: 0xa88763,
  BulletCasing2: 0xbfa06b,
  Metal1: 0x535f68,
  Metal2: 0x3b454d,
  DarkPlastic: 0x242c30,
  Wood: 0x795039,
  BakeliteMag: 0x76503d,
  Metal3: 0x69747c,
  Bullet1: 0xb6a26e,
  Bullet2: 0xa88462,
};
for (const [id, file] of Object.entries({
  akm: "FpsAKM.fbx",
  glock: "FpsGlock.fbx",
  arms: "RiggedFpsArms.fbx",
  human: "HumanTemplate.fbx",
})) {
  const b = readFileSync(
    new URL("../assets/source/j-toastie/" + file, import.meta.url),
  );
  const root = new FBXLoader().parse(
    b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength),
    "",
  );
  if (id === "human")
    for (const clip of root.animations)
      for (const track of clip.tracks)
        if (track.name === "mixamorigHips.position")
          for (let i = 0; i < track.values.length; i += 3) {
            track.values[i] = track.values[0];
            track.values[i + 2] = track.values[2];
          }
  root.userData = { author: "J-Toastie", source: file };
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    o.castShadow = true;
    o.material = (Array.isArray(o.material) ? o.material : [o.material]).map(
      (m) =>
        new T.MeshStandardMaterial({
          name: m.name,
          color: colors[m.name.replace(/\.\d+$/, "")] || 0x7b8993,
          roughness: /Shirt|Glove|Skin|Wood/.test(m.name) ? 0.85 : 0.38,
          metalness: /Metal|Slide|Barrel|Bullet/.test(m.name) ? 0.75 : 0.15,
        }),
    );
    // FBX geometry already groups consecutive material faces. Coalesce redundant groups.
    const groups = [];
    for (const g of o.geometry.groups) {
      const last = groups.at(-1);
      if (
        last &&
        last.materialIndex === g.materialIndex &&
        last.start + last.count === g.start
      )
        last.count += g.count;
      else groups.push({ ...g });
    }
    o.geometry.groups = groups;
  });
  const data = JSON.stringify(root.toJSON());
  writeFileSync(
    new URL("../public/assets/" + id + ".json", import.meta.url),
    data,
  );
  writeFileSync(
    new URL("../public/assets/" + id + ".json.gz", import.meta.url),
    gzipSync(data),
  );
  console.log(
    id,
    data.length,
    root.animations.map((a) => a.name),
  );
}
