import * as T from "three";
import { BODY_DIMENSIONS } from "./appearance.js";
import { SCALE } from "./shared.js";
const shapes = {
  cube: new T.BoxGeometry(1, 1, 1),
  round: new T.SphereGeometry(0.5, 24, 16),
  capsule: new T.CapsuleGeometry(0.28, 0.44, 8, 20),
  cylinder: new T.CylinderGeometry(0.5, 0.5, 1, 32),
  cone: new T.ConeGeometry(0.5, 1, 32),
};
export function paintedBody(shape = "cube", texture = null, color = "#b5ad92") {
  const dimensions = BODY_DIMENSIONS[shape] || BODY_DIMENSIONS.cube,
    geometry = shapes[shape] || shapes.cube;
  geometry.computeBoundingBox();
  const size = geometry.boundingBox.getSize(new T.Vector3());
  const root = new T.Group(),
    mesh = new T.Mesh(
      geometry,
      new T.MeshStandardMaterial({
        color: texture ? "#ffffff" : color,
        map: texture,
        roughness: 0.86,
      }),
    );
  mesh.scale.set(
    (dimensions.width * SCALE) / size.x,
    (dimensions.height * SCALE) / size.y,
    (dimensions.width * SCALE) / size.z,
  );
  mesh.position.y = (dimensions.height * SCALE) / 2;
  mesh.castShadow = mesh.receiveShadow = true;
  root.add(mesh);
  return root;
}
