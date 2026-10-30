import * as T from "three";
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
export const INSPECTS = {
  rpg: {
    name: "Launcher check",
    duration: 2.1,
    angles: [-0.025, -0.08, 0.035],
  },
  pistol: {
    name: "Side check",
    duration: 1.65,
    angles: [-0.025, -0.12, 0.045],
  },
  akm: {
    name: "Receiver check",
    duration: 1.9,
    angles: [0.025, -0.11, -0.035],
  },
  sniper: { name: "Optic check", duration: 2, angles: [0.02, -0.09, 0.025] },
  shotgun: {
    name: "Action check",
    duration: 1.85,
    angles: [-0.02, 0.1, -0.03],
  },
};
export function inspectPose(id, t) {
  const p = INSPECTS[id] || INSPECTS.pistol,
    u = t / p.duration;
  if (u < 0 || u >= 1)
    return {
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      hand: [0, 0, 0],
      check: 0,
    };
  const ease = (x) => {
    x = Math.max(0, Math.min(1, x));
    return x * x * (3 - 2 * x);
  };
  const hold = ease(u / 0.28) * (1 - ease((u - 0.65) / 0.35));
  return {
    position: [-0.008 * hold, 0.008 * hold, 0],
    rotation: p.angles.map((x) => x * hold),
    hand: [0, 0, 0],
    check: 0,
  };
}
