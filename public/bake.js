import { BufferAttribute, Vector3 } from "three";
// Meshopt GLBs can store normalized integer positions. World-space vertices must
// use a new float attribute; writing world values into the integer array corrupts them.
export function bakeGeometry(mesh) {
  const geometry = mesh.geometry.clone(),
    source = mesh.geometry.attributes.position,
    positions = new Float32Array(source.count * 3),
    v = new Vector3();
  for (let i = 0; i < source.count; i++) {
    mesh.getVertexPosition(i, v);
    v.applyMatrix4(mesh.matrixWorld);
    positions.set([v.x, v.y, v.z], i * 3);
  }
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.deleteAttribute("normal");
  geometry.deleteAttribute("skinIndex");
  geometry.deleteAttribute("skinWeight");
  geometry.morphAttributes = {};
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}
