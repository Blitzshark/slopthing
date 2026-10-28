// Convert the supplied FBX once; the game loads Three.js JSON without a runtime FBX decoder.
import { readFileSync, writeFileSync } from "node:fs";
import * as T from "three";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
const buffer = readFileSync(
  new URL("../assets/source/Quaternius-Pistol_5.fbx", import.meta.url),
);
const source = new FBXLoader().parse(
  buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength),
  "",
);
source.updateMatrixWorld(true);
const root = new T.Group();
root.name = "Quaternius Pistol";
root.userData = { author: "Quaternius", source: "User-supplied Pistol_5.fbx" };
source.traverse((o) => {
  if (!o.isMesh) return;
  let geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
  if (geo.index) geo = geo.toNonIndexed();
  const p = geo.attributes.position,
    n = geo.attributes.normal;
  const parts = { frame: [], slide: [], magazine: [] };
  for (let i = 0; i < p.count; i += 3) {
    const minY = Math.min(p.getY(i), p.getY(i + 1), p.getY(i + 2)),
      maxY = Math.max(p.getY(i), p.getY(i + 1), p.getY(i + 2));
    const part = minY > 26 ? "slide" : maxY < -24 ? "magazine" : "frame";
    let material = 0;
    for (const g of geo.groups)
      if (i >= g.start && i < g.start + g.count) material = g.materialIndex;
    parts[part].push({ i, material });
  }
  const materials = [
    new T.MeshStandardMaterial({
      name: "Metal",
      color: 0x626b75,
      metalness: 0.88,
      roughness: 0.3,
    }),
    new T.MeshStandardMaterial({
      name: "Black",
      color: 0x22262b,
      metalness: 0.18,
      roughness: 0.75,
    }),
    new T.MeshStandardMaterial({
      name: "LightMetal",
      color: 0xa5adb0,
      metalness: 0.92,
      roughness: 0.24,
    }),
  ];
  for (const [name, triangles] of Object.entries(parts)) {
    const vertices = [],
      normals = [],
      geometry = new T.BufferGeometry();
    triangles.sort((a, b) => a.material - b.material);
    for (const { i, material } of triangles) {
      const start = vertices.length / 3;
      for (let j = i; j < i + 3; j++) {
        vertices.push(
          p.getZ(j) * 0.0023,
          p.getY(j) * 0.0023 - 0.015,
          -p.getX(j) * 0.0023,
        );
        normals.push(n.getZ(j), n.getY(j), -n.getX(j));
      }
      const last = geometry.groups.at(-1);
      if (last && last.materialIndex === material) last.count += 3;
      else geometry.addGroup(start, 3, material);
    }
    geometry.setAttribute(
      "position",
      new T.Float32BufferAttribute(vertices, 3),
    );
    geometry.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
    const mesh = new T.Mesh(geometry, materials);
    mesh.name = name;
    root.add(mesh);
  }
});
writeFileSync(
  new URL("../public/assets/pistol.json", import.meta.url),
  JSON.stringify(root.toJSON()),
);
