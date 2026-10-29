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
  pistol: {
    name: "Press check",
    duration: 2.7,
    angles: [-0.16, -0.6, 0.28],
    hand: [-0.04, 0.045, 0.045],
    check: 0.035,
  },
  akm: {
    name: "Receiver and magazine",
    duration: 3.3,
    angles: [0.14, -0.48, -0.24],
    hand: [-0.045, -0.015, 0.02],
    check: 0.018,
  },
  sniper: {
    name: "Scope and bolt check",
    duration: 3.8,
    angles: [0.2, -0.3, -0.15],
    hand: [0.025, 0.06, 0.075],
    check: 0.055,
  },
  shotgun: {
    name: "Chamber and pump check",
    duration: 3.5,
    angles: [-0.18, 0.38, -0.18],
    hand: [0, -0.015, 0.075],
    check: 0.065,
  },
  m21: {
    name: "Receiver roll",
    duration: 3.2,
    angles: [0.12, -0.52, 0.16],
    hand: [-0.035, 0.01, 0.02],
    check: 0.028,
  },
  mdr: {
    name: "Bullpup port check",
    duration: 3,
    angles: [-0.12, 0.48, -0.24],
    hand: [-0.04, -0.025, 0.07],
    check: 0.025,
  },
  mk14: {
    name: "Magazine and sight check",
    duration: 3.6,
    angles: [0.16, -0.44, 0.26],
    hand: [-0.03, -0.055, 0.025],
    check: 0.032,
  },
  mpx: {
    name: "Compact receiver check",
    duration: 2.5,
    angles: [-0.12, 0.48, 0.25],
    hand: [-0.025, 0.035, 0.015],
    check: 0.02,
  },
  mp5: {
    name: "Charging handle check",
    duration: 3.1,
    angles: [-0.16, 0.42, 0.17],
    hand: [-0.035, 0.06, -0.02],
    check: 0.03,
  },
  mp5sd: {
    name: "Suppressor and chamber",
    duration: 3.7,
    angles: [0.17, 0.34, -0.2],
    hand: [-0.025, 0.025, -0.045],
    check: 0.022,
  },
  p226: {
    name: "Slide and sight check",
    duration: 2.8,
    angles: [-0.12, -0.55, 0.32],
    hand: [-0.03, 0.055, 0.03],
    check: 0.03,
  },
  p320: {
    name: "Grip and press check",
    duration: 2.4,
    angles: [0.16, -0.45, -0.2],
    hand: [-0.04, 0.025, 0.025],
    check: 0.028,
  },
  pcr: {
    name: "Precision breech check",
    duration: 4,
    angles: [0.24, -0.34, 0.12],
    hand: [0.025, 0.055, 0.07],
    check: 0.06,
  },
  rpg: {
    name: "Warhead and sight check",
    duration: 3.9,
    angles: [-0.23, -0.3, 0.2],
    hand: [-0.025, 0.025, 0.04],
    check: 0,
  },
  rev38: {
    name: "Cylinder turn",
    duration: 2.9,
    angles: [-0.13, -0.58, 0.3],
    hand: [-0.065, 0.025, 0.025],
    check: 0.025,
  },
  rev44: {
    name: "Heavy cylinder check",
    duration: 3.4,
    angles: [0.12, -0.62, 0.24],
    hand: [-0.07, 0.035, 0.03],
    check: 0.035,
  },
  sr1mp: {
    name: "Grip and chamber check",
    duration: 2.6,
    angles: [-0.2, 0.4, 0.23],
    hand: [-0.025, 0.045, 0.04],
    check: 0.032,
  },
  srsa1: {
    name: "Rear bolt inspection",
    duration: 3.65,
    angles: [0.2, 0.35, -0.22],
    hand: [-0.035, 0.035, 0.085],
    check: 0.045,
  },
  grenade: {
    name: "Fuse and safety check",
    duration: 2.3,
    angles: [-0.2, -0.35, 0.22],
    hand: [-0.03, 0.02, 0.025],
    check: 0,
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
  const smooth = (x) => {
    x = Math.max(0, Math.min(1, x));
    return x * x * (3 - 2 * x);
  };
  const lift = smooth(u / 0.22) * (1 - smooth((u - 0.76) / 0.24));
  const roll = smooth((u - 0.3) / 0.18) * (1 - smooth((u - 0.59) / 0.15));
  const check = Math.sin(smooth((u - 0.4) / 0.24) * Math.PI);
  return {
    position: [-0.025 * lift, 0.028 * lift, 0.015 * roll],
    rotation: [
      p.angles[0] * lift,
      p.angles[1] * (lift - 0.42 * roll),
      p.angles[2] * (lift - 1.4 * roll),
    ],
    hand: p.hand.map((x) => x * check),
    check: p.check * check,
  };
}
