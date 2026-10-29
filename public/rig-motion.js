import * as T from "three";
import { WEAPON_IDS, weaponCategory } from "./catalog.js";
const Y = new T.Vector3(0, 1, 0);
export function rotateWorld(bone, axis, angle) {
  if (!bone) return;
  bone.updateWorldMatrix(true, false);
  const q = bone
      .getWorldQuaternion(new T.Quaternion())
      .premultiply(new T.Quaternion().setFromAxisAngle(axis, angle)),
    parent = bone.parent.getWorldQuaternion(new T.Quaternion()).invert();
  bone.quaternion.copy(parent.multiply(q));
  bone.updateWorldMatrix(false, true);
}
export function solveArm(
  upper,
  lower,
  hand,
  shoulder,
  wrist,
  pole,
  handQuaternion,
  l1 = 0.26,
  l2 = 0.3,
) {
  if (!upper || !lower || !hand) return;
  // A target can move out of reach during reloads/inspection; never resize a limb.
  const requested = wrist.clone(),
    reach = shoulder.distanceTo(requested),
    maximum = l1 + l2 - 0.005,
    minimum = Math.abs(l1 - l2) + 0.005;
  requested.sub(shoulder);
  if (requested.lengthSq() < 1e-10) requested.set(0, -1, 0);
  wrist = shoulder
    .clone()
    .add(
      requested
        .normalize()
        .multiplyScalar(Math.max(minimum, Math.min(maximum, reach))),
    );
  const direction = wrist.clone().sub(shoulder).normalize(),
    projection = pole.clone().sub(shoulder);
  projection.addScaledVector(direction, -projection.dot(direction));
  if (projection.lengthSq() < 1e-6) projection.set(0, -1, 0);
  projection.normalize();
  const distance = Math.max(0.01, shoulder.distanceTo(wrist)),
    along = (l1 * l1 - l2 * l2 + distance * distance) / (2 * distance),
    height = Math.sqrt(Math.max(0, l1 * l1 - along * along)),
    elbow = shoulder
      .clone()
      .addScaledVector(direction, along)
      .addScaledVector(projection, height);
  upper.position.copy(upper.parent.worldToLocal(shoulder.clone()));
  upper.updateWorldMatrix(true, true);
  function orient(bone, target) {
    const current = Y.clone().applyQuaternion(
        bone.getWorldQuaternion(new T.Quaternion()),
      ),
      desired = target
        .clone()
        .sub(bone.getWorldPosition(new T.Vector3()))
        .normalize();
    const q = bone
      .getWorldQuaternion(new T.Quaternion())
      .premultiply(new T.Quaternion().setFromUnitVectors(current, desired));
    bone.quaternion.copy(
      bone.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(q),
    );
    bone.updateWorldMatrix(false, true);
  }
  orient(upper, elbow);
  const s1 = upper.getWorldScale(new T.Vector3()).y;
  lower.position.set(0, l1 / s1, 0);
  lower.updateWorldMatrix(false, true);
  orient(lower, wrist);
  hand.position.set(0, l2 / lower.getWorldScale(new T.Vector3()).y, 0);
  hand.updateWorldMatrix(false, true);
  hand.quaternion.copy(
    lower
      .getWorldQuaternion(new T.Quaternion())
      .invert()
      .multiply(handQuaternion),
  );
  hand.updateWorldMatrix(false, true);
}
export function inspectPose(id, t) {
  const index = WEAPON_IDS.indexOf(id),
    category = weaponCategory(id),
    duration = 2.8 + (index % 5) * 0.18;
  if (t < 0 || t > duration)
    return { position: [0, 0, 0], rotation: [0, 0, 0] };
  const u = t / duration,
    envelope = Math.sin(u * Math.PI) ** 2,
    second = Math.sin(u * Math.PI * 2) * envelope;
  const profiles = {
    Pistol: [-0.13, -0.47, 0.21, -0.055, 0.025, 0.01],
    Assault: [0.12, -0.38, -0.16, -0.04, 0.014, 0.02],
    SMG: [-0.1, 0.43, 0.17, -0.03, 0.02, 0.015],
    Marksman: [0.16, -0.32, 0.11, -0.04, 0.016, 0.01],
    Sniper: [0.18, -0.28, -0.1, -0.045, 0.018, 0.015],
    Shotgun: [-0.16, 0.33, -0.14, -0.035, 0.01, 0.02],
    Launcher: [-0.26, -0.21, 0.12, -0.02, -0.02, 0.01],
  };
  const p = profiles[category] || profiles.Assault,
    variation = 1 + (index % 4) * 0.08;
  return {
    position: [p[3] * envelope, p[4] * envelope, p[5] * envelope],
    rotation: [
      p[0] * envelope + second * 0.06,
      p[1] * envelope * variation + second * (0.05 + index * 0.005),
      p[2] * envelope + second * 0.08,
    ],
  };
}
