import * as T from "/vendor/three.js";
import { weaponById } from "./shared.js";
const materials = new Map();
export function material(color, metal = 0) {
  const key = color + metal;
  if (!materials.has(key))
    materials.set(
      key,
      new T.MeshStandardMaterial({ color, roughness: 0.52, metalness: metal }),
    );
  return materials.get(key);
}
export function mesh(parent, geometry, color, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geometry, material(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
export const box = (p, w, h, d, c, x = 0, y = 0, z = 0) =>
  mesh(p, new T.BoxGeometry(w, h, d), c, x, y, z);
export const ball = (p, r, c, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => {
  const m = mesh(p, new T.SphereGeometry(r, 12, 9), c, x, y, z);
  m.scale.set(sx, sy, sz);
  return m;
};
export function tube(p, r, length, c, x = 0, y = 0, z = 0) {
  const m = mesh(p, new T.CylinderGeometry(r, r, length, 14), c, x, y, z);
  m.rotation.x = Math.PI / 2;
  return m;
}
export function textSprite(text, color = "#fff", width = 2) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#112331c9";
  ctx.beginPath();
  ctx.roundRect(0, 0, 512, 96, 22);
  ctx.fill();
  ctx.font = "700 37px system-ui";
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.fillText(text, 256, 62, 490);
  const texture = new T.CanvasTexture(canvas),
    m = new T.Sprite(new T.SpriteMaterial({ map: texture, depthTest: true }));
  m.scale.set(width, (width * 96) / 512, 1);
  return m;
}
export function bananaModel() {
  const g = new T.Group(),
    curve = new T.CatmullRomCurve3([
      new T.Vector3(-0.3, 0, 0),
      new T.Vector3(-0.15, 0.16, 0),
      new T.Vector3(0.12, 0.18, 0),
      new T.Vector3(0.36, 0.04, 0),
    ]);
  mesh(g, new T.TubeGeometry(curve, 12, 0.08, 7, false), "#f5d267");
  ball(g, 0.085, "#706044", -0.3, 0, 0);
  ball(g, 0.065, "#706044", 0.36, 0.04, 0);
  return g;
}
export function weaponModel(id) {
  const w = weaponById(id),
    g = new T.Group(),
    dark = "#293b48",
    silver = "#a3b7c0",
    c = w.color;
  if (w.kind === "book") {
    box(g, 0.48, 0.07, 0.62, c, 0, 0, 0);
    box(g, 0.43, 0.045, 0.56, "#ece3c7", 0, 0.055, 0);
    box(g, 0.01, 0.008, 0.55, "#837960", 0, 0.083, 0);
    for (const side of [-1, 1])
      for (let i = 0; i < 6; i++)
        box(
          g,
          0.17,
          0.003,
          0.005,
          "#8f8a7e",
          side * 0.11,
          0.083,
          -0.18 + i * 0.055,
        );
    const cover = box(g, 0.24, 0.02, 0.62, c, -0.26, 0.15, 0);
    cover.rotation.z = -0.5;
    const title = textSprite("DEATH NOTE", "#e8e4da", 0.26);
    title.position.set(-0.28, 0.18, 0.02);
    title.rotation.x = -Math.PI / 2;
    g.add(title);
  } else if (w.kind === "pan") {
    const pan = mesh(
      g,
      new T.CylinderGeometry(0.32, 0.29, 0.055, 28),
      "#465764",
      0,
      0.04,
      -0.28,
    );
    pan.rotation.x = Math.PI / 2;
    mesh(g, new T.TorusGeometry(0.3, 0.02, 6, 28), "#b5c3ca", 0, 0.04, -0.31);
    box(g, 0.1, 0.09, 0.6, dark, 0, 0, 0.18);
    box(g, 0.07, 0.03, 0.22, silver, 0, 0.06, 0.17);
  } else if (w.kind === "glove") {
    ball(g, 0.24, c, 0, 0.04, -0.16, 1, 1, 1.2);
    ball(g, 0.11, c, -0.21, -0.03, -0.1);
    tube(g, 0.13, 0.25, "#e8d0bd", 0, 0, 0.15);
    box(g, 0.23, 0.12, 0.12, "#e6dfd1", 0, -0.02, 0.05);
  } else if (w.kind === "peel") g.add(bananaModel());
  else if (w.kind === "banana") {
    for (const x of [-0.11, 0, 0.11]) {
      const banana = bananaModel();
      banana.rotation.y = Math.PI / 2;
      banana.scale.setScalar(1.3);
      banana.position.set(x, 0, -0.24);
      g.add(banana);
    }
    tube(g, 0.18, 0.22, dark, 0, 0, 0.16);
    box(g, 0.1, 0.23, 0.12, dark, 0, -0.18, 0.1);
    box(g, 0.045, 0.04, 0.15, "#f0dd9b", 0, 0.24, -0.22);
  } else if (w.kind === "egg") {
    tube(g, 0.2, 0.7, c, 0, 0.02, -0.23);
    tube(g, 0.23, 0.08, "#d8b766", 0, 0.02, -0.62);
    ball(g, 0.18, "#fbf1d8", 0.23, 0.16, -0.07, 0.8, 1.3, 0.8);
    ball(g, 0.18, "#fbf1d8", -0.23, 0.16, -0.07, 0.8, 1.3, 0.8);
    box(g, 0.12, 0.25, 0.14, dark, 0, -0.18, 0.05);
    box(g, 0.33, 0.08, 0.2, silver, 0, 0.25, 0.07);
  } else if (w.kind === "duck") {
    ball(g, 0.21, c, 0, 0, -0.21, 1, 1, 1.5);
    ball(g, 0.13, c, 0, 0.2, -0.44);
    box(g, 0.15, 0.05, 0.13, "#e8a064", 0, 0.17, -0.56);
    for (const x of [-0.06, 0.06]) ball(g, 0.016, dark, x, 0.23, -0.54);
    box(g, 0.12, 0.23, 0.12, dark, 0, -0.2, 0.03);
    tube(g, 0.09, 0.25, dark, 0, 0, -0.53);
  } else if (w.kind === "toast") {
    box(g, 0.36, 0.27, 0.42, silver, 0, 0, -0.17);
    box(g, 0.04, 0.03, 0.35, dark, -0.1, 0.15, -0.17);
    box(g, 0.04, 0.03, 0.35, dark, 0.1, 0.15, -0.17);
    for (const x of [-0.1, 0.1])
      box(g, 0.05, 0.2, 0.22, "#d7a274", x, 0.24, -0.15);
    tube(g, 0.095, 0.29, c, 0, -0.01, -0.5);
    box(g, 0.1, 0.25, 0.12, dark, 0, -0.22, 0.04);
    ball(g, 0.035, "#ef8a64", 0.2, 0.02, -0.04);
  } else if (["launcher", "gravity", "snow"].includes(w.kind)) {
    tube(g, w.kind === "launcher" ? 0.17 : 0.14, 0.95, c, 0, 0, -0.25);
    tube(g, 0.19, 0.08, dark, 0, 0, -0.76);
    tube(g, 0.19, 0.08, silver, 0, 0, 0.22);
    box(g, 0.12, 0.27, 0.13, dark, 0, -0.2, 0.03);
    box(g, 0.14, 0.04, 0.26, dark, 0, 0.2, -0.1);
    ball(g, 0.07, w.kind === "gravity" ? "#9ee7da" : "#f6d796", 0, 0.14, -0.38);
    if (w.kind === "gravity")
      for (let i = 0; i < 3; i++)
        mesh(
          g,
          new T.TorusGeometry(0.17, 0.015, 6, 18),
          c,
          0,
          0,
          -0.4 + i * 0.12,
        );
  } else {
    const pistol = ["pistol", "revolver"].includes(w.kind),
      shot = w.kind === "shotgun";
    box(g, pistol ? 0.16 : 0.17, 0.15, pistol ? 0.4 : 0.72, c, 0, 0.02, -0.15);
    tube(
      g,
      shot ? 0.055 : 0.036,
      pistol ? 0.24 : 0.48,
      dark,
      0,
      0.04,
      pistol ? -0.43 : -0.68,
    );
    box(g, 0.11, 0.27, 0.15, dark, 0, -0.18, pistol ? -0.01 : 0.04);
    box(g, 0.04, 0.04, 0.04, silver, 0, 0.13, -0.3);
    box(g, 0.08, 0.02, 0.09, dark, 0, 0.12, 0.02);
    if (!pistol) {
      box(g, 0.13, 0.23, 0.17, dark, 0, -0.18, -0.27);
      box(g, 0.16, 0.2, 0.3, dark, 0, -0.03, 0.35);
      box(g, 0.19, 0.1, 0.29, shot ? "#97704f" : dark, 0, -0.06, -0.52);
      tube(
        g,
        0.065,
        0.24,
        w.kind === "rail" ? "#c3a9f0" : silver,
        0,
        0.18,
        -0.18,
      );
    }
    if (w.kind === "revolver") {
      const drum = mesh(
        g,
        new T.CylinderGeometry(0.12, 0.12, 0.17, 10),
        dark,
        0,
        0,
        -0.07,
      );
      drum.rotation.z = Math.PI / 2;
    }
    if (w.kind === "confetti")
      for (let i = 0; i < 4; i++)
        box(
          g,
          0.03,
          0.02,
          0.04,
          ["#ef9eaf", "#f4dc79", "#8cd5ce", "#aa9ed8"][i],
          (i - 1.5) * 0.03,
          0.13,
          -0.48,
        );
  }
  g.userData.weapon = w;
  return g;
}
export function dispose(group) {
  group.traverse((m) => {
    m.geometry?.dispose();
    if (m.isSprite) m.material.map?.dispose();
  });
}
export function createViewmodel(renderer) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(62, innerWidth / innerHeight, 0.01, 10);
  scene.add(new T.HemisphereLight("#f8f4e9", "#6b8191", 2.7));
  const light = new T.DirectionalLight("#fff0d5", 3);
  light.position.set(-2, 4, 2);
  scene.add(light);
  const rig = new T.Group();
  scene.add(rig);
  let model = null,
    key = "",
    recoil = 0,
    punch = 0;
  const arms = [];
  for (const side of [-1, 1]) {
    const arm = new T.Group();
    arm.position.set(side * 0.29, -0.46, side < 0 ? -0.73 : -0.54);
    arm.scale.setScalar(0.75);
    arm.rotation.x = -0.9;
    arm.rotation.z = side * 0.12;
    rig.add(arm);
    mesh(
      arm,
      new T.CapsuleGeometry(0.078, 0.26, 4, 10),
      "#435d70",
      0,
      -0.12,
      0,
    );
    mesh(arm, new T.CapsuleGeometry(0.066, 0.21, 4, 10), "#bd9473", 0, 0.12, 0);
    ball(arm, 0.081, "#bd9473", 0, 0.28, 0, 1, 1.3, 0.8);
    box(arm, 0.12, 0.06, 0.1, "#43505c", 0, 0.29, -0.015);
    for (let i = 0; i < 4; i++)
      box(arm, 0.021, 0.065, 0.04, "#c8a081", (i - 1.5) * 0.027, 0.34, -0.02);
    ball(arm, 0.033, "#bd9473", side * -0.08, 0.28, 0);
    arms.push(arm);
  }
  const flash = new T.PointLight("#ffd796", 0, 3);
  flash.position.set(0.3, -0.16, -1.25);
  scene.add(flash);
  return {
    fire() {
      recoil = 0.12;
      flash.intensity = 2.5;
    },
    melee() {
      punch = 1;
    },
    render(
      self,
      {
        time = 0,
        dt = 0.016,
        aim = false,
        moving = false,
        now = Date.now(),
      } = {},
    ) {
      camera.aspect = innerWidth / innerHeight;
      camera.updateProjectionMatrix();
      if (!self?.hp) return;
      const item = self.inventory?.[self.slot],
        id = item?.id;
      if (!id) return;
      if (key !== id) {
        if (model) {
          rig.remove(model);
          dispose(model);
        }
        model = weaponModel(id);
        rig.add(model);
        key = id;
      }
      const w = weaponById(id),
        reload = item.reloading
          ? Math.sin(
              Math.max(0, Math.min(1, 1 - (item.reloading - now) / w.reload)) *
                Math.PI,
            )
          : 0;
      recoil *= Math.exp(-15 * dt);
      punch *= Math.exp(-9 * dt);
      flash.intensity *= Math.exp(-35 * dt);
      const bob = moving
        ? Math.sin(time * 10) * 0.008
        : Math.sin(time * 2) * 0.002;
      rig.position.set(0, bob - reload * 0.12, -punch * 0.4);
      rig.rotation.set(recoil + reload * 0.3, 0, -reload * 0.3);
      model.position.set(
        aim ? 0 : w.kind === "book" ? 0.12 : 0.33,
        w.kind === "book" ? -0.34 : -0.32,
        -0.85 + recoil * 0.35,
      );
      model.rotation.set(w.kind === "book" ? 0.23 : 0, aim ? 0 : -0.025, 0);
      model.scale.setScalar(w.kind === "book" ? 0.65 : 0.55);
      arms[0].position.x = aim ? -0.08 : w.kind === "book" ? -0.14 : 0.06;
      arms[1].position.x = aim ? 0.16 : 0.3;
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(scene, camera);
      renderer.autoClear = true;
    },
  };
}
