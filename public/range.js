import * as T from "three";
import { BOXES, COMBAT_ZONE } from "./training.js";
const concrete = new T.MeshStandardMaterial({
  color: 0x414b53,
  roughness: 0.94,
});
const metal = new T.MeshStandardMaterial({
  color: 0x242c32,
  metalness: 0.65,
  roughness: 0.4,
});
const amber = new T.MeshStandardMaterial({
  color: 0xc58843,
  emissive: 0x8b4b12,
  emissiveIntensity: 0.35,
});
function box(scene, w, h, d, material, x, y, z) {
  const m = new T.Mesh(new T.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
  return m;
}
function sign(scene, text, x, y, z, width = 5) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 192;
  const c = canvas.getContext("2d");
  c.fillStyle = "#182127";
  c.fillRect(0, 0, 1024, 192);
  c.fillStyle = "#d6b17a";
  c.font = "bold 66px Arial";
  c.textAlign = "center";
  c.fillText(text, 512, 119);
  const m = new T.Mesh(
    new T.PlaneGeometry(width, (width * 192) / 1024),
    new T.MeshStandardMaterial({
      map: new T.CanvasTexture(canvas),
      roughness: 0.9,
      emissive: 0x6e6351,
      emissiveIntensity: 0.3,
    }),
  );
  m.position.set(x, y, z);
  scene.add(m);
}
export function buildRange(scene) {
  const world = new T.Group();
  scene.add(world);
  scene = world;
  for (const b of BOXES) {
    box(scene, b.w, b.h, b.d, concrete, b.x, b.h / 2, b.z);
    box(scene, b.w, 0.055, b.d + 0.015, metal, b.x, b.h + 0.027, b.z);
  }
  const a = COMBAT_ZONE;
  for (const [x, z, w, d] of [
    [24.5, -3, 21, 0.14],
    [24.5, -28, 21, 0.14],
    [14, -15.5, 0.14, 25],
    [35, -15.5, 0.14, 25],
  ])
    box(scene, w, 0.015, d, amber, x, 0.012, z);
  box(
    scene,
    21,
    0.012,
    25,
    new T.MeshStandardMaterial({ color: 0x27343d, roughness: 0.96 }),
    24.5,
    0.006,
    -15.5,
  );
  sign(scene, "LIVE FIRE", 24.5, 2, -28.06, 6);
  sign(scene, "PRACTICE", -7, 2.1, -23.73, 7);
  box(scene, 9, 0.12, 0.12, metal, 24.5, 2.72, -3);
  sign(scene, "LIVE FIRE", 24.5, 2.32, -2.88, 5.5);
  // Entrance markers remain visible in the dim environment.
  for (const x of [20, 29]) {
    box(scene, 0.09, 2.6, 0.09, metal, x, 1.3, -3);
    box(scene, 0.12, 0.8, 0.12, amber, x, 2, -3);
  }
  for (const [x, z] of [
    [-8, -11],
    [24.5, -17],
  ]) {
    box(scene, 0.13, 6, 0.13, metal, x - 7, 3, z);
    box(scene, 7.3, 0.13, 0.13, metal, x - 3.45, 6, z);
    box(
      scene,
      2,
      0.07,
      0.3,
      new T.MeshBasicMaterial({ color: 0xc1d8e6 }),
      x,
      5.93,
      z,
    );
    const light = new T.SpotLight(0xc4dbef, 90, 32, Math.PI * 0.37, 0.7, 1.3);
    light.position.set(x, 5.8, z);
    light.target.position.set(x, 0, z);
    scene.add(light, light.target);
  }
  return {
    group: world,
    setDestroyed(value) {
      world.visible = !value;
    },
  };
}
export function createDummy() {
  const group = new T.Group(),
    torso = new T.Group();
  torso.position.y = 0.82;
  group.add(torso);
  const shell = new T.MeshStandardMaterial({
      color: 0x9e936e,
      roughness: 0.78,
    }),
    joint = new T.MeshStandardMaterial({
      color: 0x343e43,
      metalness: 0.6,
      roughness: 0.45,
    });
  box(group, 0.8, 0.08, 0.6, joint, 0, 0.04, 0);
  box(group, 0.09, 0.85, 0.09, joint, 0, 0.45, 0);
  const body = new T.Mesh(new T.CapsuleGeometry(0.27, 0.44, 8, 16), shell);
  body.scale.z = 0.66;
  body.position.y = 0.28;
  body.castShadow = true;
  torso.add(body);
  const head = new T.Mesh(new T.SphereGeometry(0.2, 20, 16), shell);
  head.scale.set(0.85, 1.1, 0.86);
  head.position.y = 0.79;
  head.castShadow = true;
  torso.add(head);
  for (const side of [-1, 1]) {
    const arm = new T.Mesh(new T.CapsuleGeometry(0.065, 0.45, 6, 10), joint);
    arm.position.set(side * 0.36, 0.26, 0);
    arm.rotation.z = side * 0.1;
    torso.add(arm);
  }
  for (const [radius, color, z] of [
    [0.17, 0x303d43, 0.187],
    [0.115, 0xbd684c, 0.19],
    [0.045, 0xdec4a0, 0.193],
  ]) {
    const disk = new T.Mesh(
      new T.CircleGeometry(radius, 32),
      new T.MeshStandardMaterial({ color, roughness: 0.85 }),
    );
    disk.position.set(0, 0.34, z);
    torso.add(disk);
  }
  const bar = new T.Mesh(
    new T.PlaneGeometry(0.6, 0.035),
    new T.MeshBasicMaterial({ color: 0xd4b882, side: T.DoubleSide }),
  );
  bar.position.set(0, 2, 0);
  group.add(bar);
  bar.visible = false;
  return { group, torso, bar, limbs: [], gun: null, hitAt: -10 };
}
