import * as T from "/vendor/three.js";
import { mesh, box, ball, rounded, textSprite } from "./viewmodels.js";
import { combatAppearance, clamp } from "./shared.js";
function capsule(parent, r, length, color, x, y, z) {
  return mesh(parent, new T.CapsuleGeometry(r, length, 5, 10), color, x, y, z);
}
export function createSoldier(p, observerTeam) {
  const g = new T.Group(),
    look = combatAppearance(p, observerTeam),
    rig = {};
  const hips = new T.Group();
  hips.position.y = 0.86;
  g.add(hips);
  rig.hips = hips;
  rounded(hips, 0.43, 0.21, 0.28, look.pants, 0, -0.03, 0, 0.06);
  rounded(hips, 0.46, 0.07, 0.3, "#252c30", 0, 0.055, 0, 0.015);
  rounded(hips, 0.07, 0.055, 0.035, "#a7a08b", 0, 0.055, -0.164);
  const torso = new T.Group();
  torso.position.y = 0.12;
  hips.add(torso);
  rig.torso = torso;
  capsule(torso, 0.23, 0.22, look.shirt, 0, 0.23, 0).scale.set(1, 0.95, 0.67);
  rounded(torso, 0.42, 0.39, 0.13, look.vest, 0, 0.23, -0.14, 0.035);
  rounded(torso, 0.33, 0.26, 0.035, "#343b3e", 0, 0.28, -0.218, 0.018);
  for (const side of [-1, 1]) {
    rounded(
      torso,
      0.048,
      0.45,
      0.04,
      "#242d32",
      side * 0.18,
      0.24,
      -0.21,
      0.012,
    );
    for (let i = 0; i < 2; i++)
      rounded(
        torso,
        0.08,
        0.12,
        0.055,
        look.vest,
        side * (0.05 + i * 0.09),
        0.09,
        -0.238,
        0.012,
      );
    rounded(
      torso,
      0.055,
      0.09,
      0.018,
      look.accent,
      side * 0.228,
      0.34,
      0,
      0.009,
    );
  }
  rounded(torso, 0.34, 0.34, 0.16, look.vest, 0, 0.22, 0.16, 0.04);
  for (let i = 0; i < 3; i++)
    rounded(
      torso,
      0.23,
      0.018,
      0.02,
      "#29383f",
      0,
      0.12 + i * 0.085,
      0.248,
      0.005,
    );
  const head = new T.Group();
  head.position.y = 0.6;
  torso.add(head);
  rig.head = head;
  capsule(head, 0.08, 0.08, look.skin, 0, -0.06, 0);
  ball(head, 0.205, look.skin, 0, 0.105, -0.008, 1, 1.18, 0.94);
  ball(head, 0.212, "#333e43", 0, 0.19, 0.015, 1, 0.72, 1);
  rounded(head, 0.35, 0.065, 0.035, "#1f2a31", 0, 0.13, -0.182, 0.02);
  rounded(head, 0.3, 0.025, 0.015, "#637b84", 0, 0.137, -0.207, 0.007);
  ball(head, 0.035, look.skin, 0, 0.06, -0.198, 1, 1.2, 0.85);
  rounded(head, 0.135, 0.09, 0.025, "#424c4c", 0, -0.015, -0.174, 0.025);
  for (const side of [-1, 1]) {
    ball(head, 0.055, "#293c43", side * 0.2, 0.09, 0, 0.6, 1.25, 1);
    const upperLeg = new T.Group();
    upperLeg.position.set(side * 0.135, -0.09, 0);
    hips.add(upperLeg);
    capsule(upperLeg, 0.105, 0.23, look.pants, 0, -0.18, 0);
    rounded(upperLeg, 0.06, 0.16, 0.12, look.vest, side * 0.1, -0.15, 0, 0.02);
    const shin = new T.Group();
    shin.position.y = -0.36;
    upperLeg.add(shin);
    capsule(shin, 0.085, 0.22, look.pants, 0, -0.15, 0);
    rounded(shin, 0.135, 0.16, 0.055, "#35434a", 0, -0.025, -0.08, 0.025);
    rounded(shin, 0.17, 0.13, 0.29, "#252d30", 0, -0.31, -0.055, 0.035);
    rounded(shin, 0.175, 0.025, 0.3, "#171f23", 0, -0.37, -0.055, 0.005);
    const upperArm = new T.Group();
    upperArm.position.set(side * 0.29, 0.43, 0);
    torso.add(upperArm);
    capsule(upperArm, 0.087, 0.16, look.shirt, 0, -0.14, 0);
    rounded(
      upperArm,
      0.105,
      0.09,
      0.06,
      look.accent,
      side * 0.075,
      -0.075,
      0,
      0.014,
    );
    const forearm = new T.Group();
    forearm.position.y = -0.27;
    upperArm.add(forearm);
    capsule(forearm, 0.07, 0.17, look.shirt, 0, -0.12, 0);
    rounded(forearm, 0.09, 0.075, 0.105, "#232d33", 0, -0.2, 0, 0.012);
    const hand = new T.Group();
    hand.position.set(0, -0.255, 0);
    forearm.add(hand);
    rounded(hand, 0.085, 0.105, 0.07, "#354043", 0, -0.025, -0.01, 0.018);
    for (let i = 0; i < 3; i++)
      rounded(
        hand,
        0.016,
        0.045,
        0.028,
        "#677274",
        (i - 1) * 0.022,
        -0.045,
        -0.049,
        0.005,
      );
    const arm = { upper: upperArm, lower: forearm, hand },
      leg = { upper: upperLeg, lower: shin };
    rig[side < 0 ? "leftArm" : "rightArm"] = arm;
    rig[side < 0 ? "leftLeg" : "rightLeg"] = leg;
  }
  const mount = new T.Group();
  mount.position.set(0.16, 0.32, -0.42);
  torso.add(mount);
  rig.mount = mount;
  const flash = new T.Mesh(
    new T.ConeGeometry(0.08, 0.35, 7),
    new T.MeshBasicMaterial({
      color: "#ffe2a5",
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    }),
  );
  flash.material.userData.owned = true;
  flash.rotation.x = -Math.PI / 2;
  flash.visible = false;
  g.add(flash);
  rig.flash = flash;
  const name = textSprite(p.username, look.accent, 2.3);
  name.position.y = 2.1;
  g.add(name);
  const source = [];
  g.traverse((part) => {
    if (part.isMesh && part !== flash) source.push(part);
  });
  const outlineMaterial = new T.MeshBasicMaterial({
    color: "#ff6555",
    side: T.BackSide,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    opacity: 0.75,
  });
  outlineMaterial.userData.owned = true;
  const hulls = source.map((part) => {
    const hull = new T.Mesh(part.geometry.clone(), outlineMaterial);
    hull.geometry.userData.shared = false;
    hull.position.copy(part.position);
    hull.rotation.copy(part.rotation);
    hull.scale.copy(part.scale).multiplyScalar(1.09);
    hull.renderOrder = 30;
    hull.visible = false;
    part.parent.add(hull);
    return hull;
  });
  g.userData = {
    rig,
    name,
    hulls,
    weapon: null,
    weaponId: null,
    shotSerial: p.shotSerial,
    recoil: 0,
    flashUntil: 0,
    phase: 0,
    look,
  };
  return g;
}
export function animateSoldier(model, p, dt, time, now) {
  const data = model.userData,
    r = data.rig,
    speed = Math.hypot(p.vx, p.vz),
    amount = clamp(speed / 5.8, 0, 1),
    crouch = p.crouchAmount ?? (p.crouch ? 1 : 0);
  data.phase += dt * (p.sprinting ? 13 : 9) * Math.max(0.15, amount);
  const stride = Math.sin(data.phase) * amount,
    kick = data.recoil;
  data.recoil *= Math.exp(-dt * 15);
  r.hips.position.y =
    0.86 -
    crouch * 0.12 +
    (p.grounded ? Math.abs(Math.sin(data.phase)) * amount * 0.025 : 0);
  r.torso.rotation.set(
    -crouch * 0.14 - kick * 0.12,
    0,
    Math.sin(data.phase * 0.5) * amount * 0.025,
  );
  r.head.rotation.x = clamp(p.pitch * 0.6, -0.45, 0.45);
  for (const [leg, side] of [
    [r.leftLeg, -1],
    [r.rightLeg, 1],
  ]) {
    leg.upper.rotation.x = stride * side * 0.65 - crouch * 0.6;
    leg.lower.rotation.x =
      Math.max(0, -stride * side) * 0.85 +
      crouch * 0.9 +
      (p.grounded ? 0 : 0.45);
  }
  const reload =
    p.reloadingUntil > now
      ? Math.sin(
          clamp(1 - (p.reloadingUntil - now) / p.reloadDuration, 0, 1) *
            Math.PI,
        )
      : 0;
  r.rightArm.upper.rotation.set(
    1.15 + p.pitch * 0.65 + kick * 0.45 - reload * 0.45,
    0,
    -0.12,
  );
  r.rightArm.lower.rotation.x = 0.38 + reload * 0.5;
  r.leftArm.upper.rotation.set(
    1.08 + p.pitch * 0.65 - reload * 0.5,
    0.25,
    0.22 + reload * 0.25,
  );
  r.leftArm.lower.rotation.x = 0.62 + reload * 0.85;
  if (p.sprinting) {
    r.rightArm.upper.rotation.x = 0.65 + stride * 0.28;
    r.leftArm.upper.rotation.x = 0.85 - stride * 0.28;
  }
  r.mount.rotation.set(p.pitch - kick * 0.4 + reload * 0.55, 0, -reload * 0.35);
  r.mount.position.y = 0.32 - kick * 0.025;
  const muzzle = new T.Vector3(
    0,
    0.04,
    p.weapon === "sniper" ? -1.21 : p.weapon === "rpg" ? -0.86 : -0.64,
  );
  if (data.weapon) {
    data.weapon.updateWorldMatrix(true, false);
    data.weapon.localToWorld(muzzle);
    model.worldToLocal(muzzle);
  }
  r.flash.position.copy(muzzle);
  r.flash.quaternion.copy(r.mount.quaternion);
  r.flash.rotateX(-Math.PI / 2);
  r.flash.visible = p.hp > 0 && time < data.flashUntil;
  r.flash.scale.setScalar(0.8 + Math.sin(time * 117) * 0.25);
}
export function soldierFire(model, time) {
  model.userData.recoil = Math.min(1, model.userData.recoil + 0.8);
  model.userData.flashUntil = time + 0.11;
}
export function createBullet(
  from,
  to,
  coin = false,
  enemy = false,
  slow = 1,
  powered = false,
) {
  const start = new T.Vector3(from.x, from.y, from.z),
    end = new T.Vector3(to.x, to.y, to.z),
    delta = end.clone().sub(start),
    distance = delta.length();
  const root = new T.Group();
  root.userData.bullet = true;
  const color = powered
    ? "#b5efff"
    : coin
      ? "#ffe48f"
      : enemy
        ? "#ffaf7d"
        : "#fff0b2";
  const core = new T.Mesh(
    new T.CapsuleGeometry(0.026, 0.16, 3, 6),
    new T.MeshBasicMaterial({ color, depthWrite: false }),
  );
  core.rotation.x = Math.PI / 2;
  root.add(core);
  const tip = new T.Mesh(
    new T.ConeGeometry(0.03, 0.08, 6),
    new T.MeshBasicMaterial({ color: "#c58d47" }),
  );
  tip.rotation.x = -Math.PI / 2;
  tip.position.z = -0.1;
  root.add(tip);
  const trail = new T.Mesh(
    new T.CylinderGeometry(0.009, 0.025, 1, 5),
    new T.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
    }),
  );
  trail.rotation.x = Math.PI / 2;
  root.add(trail);
  for (const m of [core, tip, trail]) m.material.userData.owned = true;
  root.position.copy(start);
  if (distance > 0.001)
    root.quaternion.setFromUnitVectors(
      new T.Vector3(0, 0, -1),
      delta.normalize(),
    );
  return {
    model: root,
    start,
    end,
    distance,
    direction: delta,
    age: 0,
    duration: Math.max(0.11, distance / ((powered ? 270 : 175) * slow)),
    trail,
    coin,
    powered,
  };
}
export function advanceBullet(b, dt) {
  b.age += dt;
  const t = Math.min(1, b.age / b.duration),
    travel = b.distance * t;
  b.model.position.copy(b.start).addScaledVector(b.direction, travel);
  const length = Math.min(
    b.powered ? 6 : b.coin ? 5 : 3.8,
    travel,
    b.distance - travel + 0.12,
  );
  b.trail.scale.y = Math.max(0.001, length);
  b.trail.position.z = length * 0.5;
  return t >= 1;
}
