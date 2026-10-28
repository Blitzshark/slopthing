import * as T from "/vendor/three.js";
// Static structure details share one draw per material. Originals remain available to camera raycasts.
export function batchStatic(world, groups, byAppearance = false) {
  world.updateMatrixWorld(true);
  const buckets = new Map();
  for (const group of groups)
    group.traverse((m) => {
      if (
        !m.isMesh ||
        !m.visible ||
        Array.isArray(m.material) ||
        !m.geometry.attributes.normal ||
        !m.geometry.attributes.uv
      )
        return;
      const mat = m.material,
        key = byAppearance
          ? [
              mat.type,
              mat.color?.getHex(),
              mat.roughness,
              mat.metalness,
              mat.side,
              mat.map?.uuid,
            ].join(":")
          : mat;
      const bucket = buckets.get(key) || { material: mat, list: [] };
      bucket.list.push(m);
      buckets.set(key, bucket);
    });
  let saved = 0;
  for (const { material, list } of buckets.values()) {
    if (list.length < 3) continue;
    const geometries = list.map((m) =>
      m.geometry.clone().applyMatrix4(m.matrixWorld),
    );
    const count = geometries.reduce(
        (n, g) => n + g.attributes.position.count,
        0,
      ),
      indexCount = geometries.reduce(
        (n, g) => n + (g.index?.count || g.attributes.position.count),
        0,
      );
    const positions = new Float32Array(count * 3),
      normals = new Float32Array(count * 3),
      uvs = new Float32Array(count * 2),
      indices = new Uint32Array(indexCount);
    let vertex = 0,
      index = 0;
    for (const g of geometries) {
      positions.set(g.attributes.position.array, vertex * 3);
      normals.set(g.attributes.normal.array, vertex * 3);
      uvs.set(g.attributes.uv.array, vertex * 2);
      const n = g.index?.count || g.attributes.position.count;
      for (let i = 0; i < n; i++)
        indices[index++] = vertex + (g.index ? g.index.getX(i) : i);
      vertex += g.attributes.position.count;
      g.dispose();
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.BufferAttribute(positions, 3));
    geometry.setAttribute("normal", new T.BufferAttribute(normals, 3));
    geometry.setAttribute("uv", new T.BufferAttribute(uvs, 2));
    geometry.setIndex(new T.BufferAttribute(indices, 1));
    geometry.computeBoundingSphere();
    const batch = new T.Mesh(geometry, material);
    batch.castShadow = true;
    batch.receiveShadow = true;
    world.add(batch);
    for (const m of list) m.visible = false;
    saved += list.length - 1;
  }
  return saved;
}
