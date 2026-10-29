import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import * as T from "three";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
const colors = {
  Wood: 0x856343,
  DarkWood: 0x4d3727,
  Metal: 0x727d84,
  DarkMetal: 0x353f46,
  Black: 0x20272b,
  Green: 0x55604d,
  Glass: 0x24424b,
  Grey: 0x626b70,
  LightMetal: 0xa6aeb0,
};
for (const [id, file] of Object.entries({
  shotgun: "Quaternius-Shotgun_3.fbx",
  sniper: "Quaternius-SniperRifle_1.fbx",
})) {
  const b = readFileSync(new URL("../assets/source/" + file, import.meta.url)),
    source = new FBXLoader().parse(
      b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength),
      "",
    );
  source.updateMatrixWorld(true);
  const root = new T.Group();
  root.name = id;
  root.userData = { author: "Quaternius", source: file };
  source.traverse((o) => {
    if (!o.isMesh) return;
    let geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
    if (geo.index) geo = geo.toNonIndexed();
    const p = geo.attributes.position,
      n = geo.attributes.normal,
      parts = { body: [], [id === "shotgun" ? "pump" : "scope"]: [] };
    for (let i = 0; i < p.count; i += 3) {
      const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3,
        y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
      let mat = 0;
      for (const g of geo.groups)
        if (i >= g.start && i < g.start + g.count) mat = g.materialIndex;
      const name =
        id === "sniper" && y > 33
          ? "scope"
          : id === "shotgun" && x > 70 && x < 230 && y < 8
            ? "pump"
            : "body";
      parts[name].push({ i, mat });
    }
    const materials = o.material.map(
      (m) =>
        new T.MeshStandardMaterial({
          name: m.name,
          color: colors[m.name] || 0x60686f,
          metalness: /Metal/.test(m.name) ? 0.8 : 0.12,
          roughness: /Wood|Green/.test(m.name) ? 0.8 : 0.35,
        }),
    );
    for (const [name, triangles] of Object.entries(parts)) {
      const vertices = [],
        normals = [],
        g = new T.BufferGeometry();
      triangles.sort((a, b) => a.mat - b.mat);
      for (const { i, mat } of triangles) {
        const start = vertices.length / 3;
        for (let j = i; j < i + 3; j++) {
          vertices.push(
            p.getZ(j) * 0.0014,
            p.getY(j) * 0.0014 + 0.065,
            -p.getX(j) * 0.0014 + 0.1,
          );
          normals.push(n.getZ(j), n.getY(j), -n.getX(j));
        }
        const last = g.groups.at(-1);
        if (last && last.materialIndex === mat) last.count += 3;
        else g.addGroup(start, 3, mat);
      }
      g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
      g.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
      const mesh = new T.Mesh(g, materials);
      mesh.name = name;
      root.add(mesh);
    }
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
  console.log(id, data.length);
}
