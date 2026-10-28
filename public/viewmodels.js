import { finishById } from "./cosmetics.js";
import { batchStatic } from "./batching.js";
import { spring, inspectPose } from "./animation.js";
import * as T from "/vendor/three.js";
import { weaponById } from "./shared.js";
const materials = new Map(),
  roundedGeometries = new Map();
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
function metalize(m, color = "#75838b", roughness = 0.28) {
  m.material = new T.MeshStandardMaterial({
    color,
    metalness: 0.85,
    roughness,
  });
  m.material.userData.owned = true;
  return m;
}
export function rounded(
  parent,
  w,
  h,
  d,
  color,
  x = 0,
  y = 0,
  z = 0,
  bevel = 0.018,
) {
  const key = [w, h, d, bevel].join(":");
  if (roundedGeometries.has(key))
    return mesh(parent, roundedGeometries.get(key), color, x, y, z);
  const shape = new T.Shape(),
    r = Math.min(bevel, w / 4, h / 4);
  shape.moveTo(-w / 2 + r, -h / 2);
  shape.lineTo(w / 2 - r, -h / 2);
  shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  shape.lineTo(w / 2, h / 2 - r);
  shape.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  shape.lineTo(-w / 2 + r, h / 2);
  shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  shape.lineTo(-w / 2, -h / 2 + r);
  shape.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  const geometry = new T.ExtrudeGeometry(shape, {
    depth: d,
    bevelEnabled: true,
    bevelSize: r * 0.35,
    bevelThickness: r * 0.35,
    bevelSegments: 2,
    steps: 1,
  });
  geometry.translate(0, 0, -d / 2);
  if (roundedGeometries.size < 512) {
    geometry.userData.shared = true;
    roundedGeometries.set(key, geometry);
  }
  return mesh(parent, geometry, color, x, y, z);
}
export function bananaModel() {
  const g = new T.Group();
  const path = new T.QuadraticBezierCurve3(
    new T.Vector3(-0.43, 0, 0),
    new T.Vector3(0, -0.42, 0),
    new T.Vector3(0.43, 0, 0),
  );
  const body = mesh(
    g,
    new T.TubeGeometry(path, 20, 0.095, 10, false),
    "#e1c451",
  );
  body.material = material("#d9bb46", 0.12);
  for (const x of [-0.43, 0.43]) {
    const tip = mesh(
      g,
      new T.ConeGeometry(0.078, 0.12, 10),
      "#524c2e",
      x,
      0.025,
      0,
    );
    tip.rotation.z = x > 0 ? -0.85 : 0.85;
  }
  for (const z of [-0.075, 0.075]) {
    const stripe = mesh(
      g,
      new T.TubeGeometry(path, 20, 0.008, 4, false),
      "#b69b39",
    );
    stripe.position.z = z;
  }
  return g;
}
export function weaponModel(id, skin = null) {
  const w = weaponById(id),
    g = new T.Group(),
    steel = "#55616a",
    dark = "#202a30",
    bright = "#a6afb4",
    brass = "#c1a568",
    visualId = w.id === "rpg" && skin === "banana" ? "banana" : w.id;
  if (w.id === "smg") {
    metalize(
      rounded(g, 0.115, 0.17, 0.43, "#536568", 0, 0.01, -0.22, 0.025),
      "#536568",
      0.4,
    );
    rounded(g, 0.1, 0.12, 0.24, dark, 0, -0.05, -0.48, 0.02);
    metalize(tube(g, 0.026, 0.27, steel, 0, 0.035, -0.65), steel);
    metalize(tube(g, 0.042, 0.07, dark, 0, 0.035, -0.81), dark);
    tube(g, 0.015, 0.008, "#111c21", 0, 0.035, -0.852);
    for (let i = 0; i < 6; i++)
      rounded(g, 0.125, 0.012, 0.022, dark, 0, 0.11, -0.42 + i * 0.043, 0.003);
    const grip = rounded(
      g,
      0.095,
      0.23,
      0.12,
      "#26373b",
      0,
      -0.17,
      -0.02,
      0.022,
    );
    grip.rotation.x = -0.18;
    const magazine = rounded(
      g,
      0.073,
      0.29,
      0.12,
      "#44555b",
      0,
      -0.23,
      -0.24,
      0.015,
    );
    g.userData.magazine = magazine;
    g.userData.magazineBase = -0.23;
    for (const side of [-1, 1])
      rounded(g, 0.016, 0.06, 0.25, steel, side * 0.075, -0.02, 0.18, 0.008);
    rounded(g, 0.16, 0.2, 0.045, dark, 0, -0.04, 0.31, 0.02);
    for (const z of [-0.52, -0.02])
      rounded(g, 0.035, 0.05, 0.035, dark, 0, 0.12, z, 0.006);
    rounded(g, 0.018, 0.018, 0.018, "#c0d0c7", 0, 0.15, -0.52, 0.003);
    const bolt = rounded(
      g,
      0.03,
      0.03,
      0.07,
      steel,
      0.075,
      0.035,
      -0.19,
      0.006,
    );
    g.userData.bolt = bolt;
    g.userData.boltBase = -0.19;
  } else if (w.id === "shotgun") {
    metalize(
      rounded(g, 0.13, 0.15, 0.32, "#65716e", 0, 0.02, -0.14, 0.024),
      "#65716e",
      0.33,
    );
    metalize(tube(g, 0.036, 0.67, steel, 0, 0.055, -0.64), "#677673");
    tube(g, 0.026, 0.02, "#111c1e", 0, 0.055, -0.985);
    metalize(tube(g, 0.027, 0.55, steel, 0, -0.035, -0.58), steel);
    const pump = rounded(
      g,
      0.13,
      0.115,
      0.29,
      "#554b3a",
      0,
      -0.035,
      -0.5,
      0.025,
    );
    g.userData.pump = pump;
    for (let i = 0; i < 7; i++)
      rounded(
        pump,
        0.14,
        0.008,
        0.012,
        "#302f27",
        0,
        0,
        -0.11 + i * 0.035,
        0.003,
      );
    const grip = rounded(g, 0.1, 0.18, 0.14, "#534a39", 0, -0.12, 0.04, 0.025);
    grip.rotation.x = -0.22;
    rounded(g, 0.1, 0.13, 0.37, "#635943", 0, -0.04, 0.25, 0.03);
    rounded(g, 0.14, 0.2, 0.04, dark, 0, -0.05, 0.44, 0.015);
    rounded(g, 0.025, 0.03, 0.025, "#cd684d", 0, 0.105, -0.9, 0.005);
  } else if (w.id === "sniper") {
    metalize(
      rounded(g, 0.12, 0.13, 0.56, "#586461", 0, 0.015, -0.2),
      "#687775",
      0.3,
    );
    metalize(tube(g, 0.025, 0.75, steel, 0, 0.04, -0.78), "#9da6a5", 0.23);
    metalize(tube(g, 0.045, 0.095, dark, 0, 0.04, -1.16), dark);
    tube(g, 0.018, 0.01, "#10191e", 0, 0.04, -1.213);
    rounded(g, 0.13, 0.16, 0.44, "#344343", 0, -0.055, -0.48, 0.025);
    for (let i = 0; i < 7; i++)
      rounded(g, 0.14, 0.012, 0.025, dark, 0, 0.035, -0.34 - i * 0.035, 0.004);
    const stock = rounded(
      g,
      0.105,
      0.2,
      0.32,
      "#334143",
      0,
      -0.065,
      0.25,
      0.03,
    );
    rounded(g, 0.15, 0.23, 0.04, dark, 0, -0.065, 0.42, 0.014);
    rounded(g, 0.1, 0.1, 0.15, "#5a6c6b", 0, 0.04, 0.24, 0.02);
    const grip = rounded(
      g,
      0.09,
      0.23,
      0.11,
      "#293538",
      0,
      -0.16,
      0.005,
      0.025,
    );
    grip.rotation.x = -0.24;
    const magazine = rounded(
      g,
      0.095,
      0.2,
      0.13,
      "#3d4a49",
      0,
      -0.19,
      -0.21,
      0.018,
    );
    g.userData.magazine = magazine;
    for (let i = 0; i < 4; i++)
      rounded(magazine, 0.1, 0.008, 0.1, dark, 0, -0.07 + i * 0.035, 0, 0.003);
    for (const z of [-0.42, -0.12]) {
      rounded(g, 0.045, 0.1, 0.04, dark, 0, 0.13, z, 0.01);
      metalize(tube(g, 0.065, 0.035, steel, 0, 0.21, z), steel);
    }
    metalize(tube(g, 0.046, 0.42, dark, 0, 0.21, -0.25), dark);
    for (const z of [-0.5, 0.015])
      metalize(tube(g, 0.072, 0.12, steel, 0, 0.21, z), "#45585c");
    const lens = ball(g, 0.062, "#63a4aa", 0, 0.21, 0.078, 1, 1, 0.08);
    lens.material = material("#3f7d87", 0.55).clone();
    lens.material.userData.owned = true;
    lens.userData.noFinish = true;
    g.userData.lens = lens;
    ball(g, 0.06, "#427c82", 0, 0.21, -0.565, 1, 1, 0.08);
    tube(g, 0.035, 0.07, dark, 0.07, 0.22, -0.18).rotation.z = Math.PI / 2;
    const bolt = new T.Group();
    bolt.position.set(0.075, 0.045, -0.02);
    g.add(bolt);
    const handle = tube(bolt, 0.013, 0.105, steel, 0.055, 0, 0);
    handle.rotation.z = Math.PI / 2;
    metalize(handle, steel);
    metalize(ball(bolt, 0.027, dark, 0.105, -0.015, 0), dark);
    g.userData.bolt = bolt;
    for (const z of [-0.68, -0.56])
      for (const side of [-1, 1]) {
        const bipod = rounded(
          g,
          0.017,
          0.2,
          0.018,
          dark,
          side * 0.055,
          -0.11,
          z,
          0.005,
        );
        bipod.rotation.z = side * 0.25;
      }
  } else if (visualId === "banana") {
    const openTube = (r, len, color, z) => {
      const m = mesh(
        g,
        new T.CylinderGeometry(r, r, len, 24, 1, true),
        color,
        0,
        0.03,
        z,
      );
      m.rotation.x = Math.PI / 2;
      return m;
    };
    metalize(openTube(0.135, 1.02, "#c6ac48", -0.28), "#bca34f", 0.4);
    openTube(0.109, 1.04, dark, -0.28);
    for (const z of [-0.8, 0.23])
      metalize(openTube(0.15, 0.06, "#424d47", z), "#59634e");
    mesh(g, new T.TorusGeometry(0.13, 0.018, 8, 28), "#485342", 0, 0.03, 0.255);
    mesh(g, new T.CircleGeometry(0.108, 24), "#111c19", 0, 0.03, 0.03);
    const badge = bananaModel();
    badge.scale.setScalar(0.42);
    badge.position.set(-0.15, 0.08, -0.28);
    badge.rotation.y = Math.PI / 2;
    g.add(badge);
    rounded(g, 0.13, 0.24, 0.13, "#35433c", 0, -0.17, 0.04, 0.025);
    rounded(g, 0.15, 0.065, 0.32, "#5f6c49", 0, -0.08, -0.37, 0.02);
    for (let i = 0; i < 6; i++)
      rounded(
        g,
        0.16,
        0.013,
        0.025,
        "#344336",
        0,
        -0.12,
        -0.47 + i * 0.04,
        0.004,
      );
    rounded(g, 0.025, 0.2, 0.035, dark, 0, 0.17, -0.5, 0.006);
    rounded(g, 0.14, 0.025, 0.035, dark, 0, 0.27, -0.5, 0.006);
    const payload = bananaModel();
    payload.scale.setScalar(0.38);
    payload.position.set(0, 0.03, -0.9);
    payload.rotation.y = Math.PI / 2;
    g.add(payload);
    g.userData.payload = payload;
    rounded(g, 0.055, 0.1, 0.025, "#d8b857", 0.14, 0.035, -0.14, 0.008);
    for (let i = 0; i < 3; i++)
      rounded(
        g,
        0.008,
        0.02,
        0.008,
        "#1e3129",
        0.171,
        0.02 + i * 0.024,
        -0.14,
        0.001,
      );
  } else if (w.id === "rpg") {
    metalize(tube(g, 0.105, 0.94, "#566348", 0, 0.015, -0.23), "#59654c", 0.42);
    tube(g, 0.08, 0.98, "#172025", 0, 0.015, -0.24);
    for (const z of [-0.68, 0.18])
      metalize(tube(g, 0.119, 0.065, steel, 0, 0.015, z), steel);
    const flare = mesh(
      g,
      new T.CylinderGeometry(0.14, 0.105, 0.14, 24),
      steel,
      0,
      0.015,
      0.29,
    );
    flare.rotation.x = Math.PI / 2;
    metalize(flare, steel);
    const warhead = mesh(
      g,
      new T.ConeGeometry(0.102, 0.3, 24),
      "#78805a",
      0,
      0.015,
      -0.86,
    );
    warhead.rotation.x = -Math.PI / 2;
    metalize(warhead, "#79815e", 0.45);
    for (const side of [-1, 1])
      rounded(g, 0.065, 0.2, 0.14, "#3c3b31", side * 0.035, -0.13, -0.02);
    rounded(g, 0.14, 0.07, 0.25, "#303b37", 0, -0.08, 0.08);
    rounded(g, 0.09, 0.22, 0.1, "#34372d", 0, -0.2, 0.02);
    for (const z of [-0.37, 0.05]) {
      rounded(g, 0.025, 0.16, 0.035, steel, 0, 0.15, z);
      rounded(g, 0.12, 0.025, 0.035, steel, 0, 0.24, z);
    }
    rounded(g, 0.05, 0.13, 0.035, "#1d2b31", 0, 0.19, -0.36);
    rounded(g, 0.12, 0.045, 0.16, "#79856a", 0, -0.065, -0.4);
    for (let i = 0; i < 5; i++)
      rounded(g, 0.13, 0.012, 0.025, "#454c3c", 0, -0.105, -0.48 + i * 0.035);
    const scope = tube(g, 0.035, 0.21, dark, -0.14, 0.09, -0.25);
    metalize(scope, dark);
    ball(g, 0.028, "#739ca3", -0.14, 0.09, -0.36, 1, 1, 0.2);
    g.userData.warhead = warhead;
  } else {
    const marks = w.id === "marksman",
      body = marks ? "#42867b" : "#737f87";
    metalize(
      rounded(g, 0.12, 0.13, 0.38, body, 0, 0.01, -0.09),
      body,
      marks ? 0.3 : 0.23,
    );
    metalize(rounded(g, 0.09, 0.045, 0.55, steel, 0, 0.105, -0.26), steel);
    metalize(
      tube(
        g,
        marks ? 0.038 : 0.033,
        marks ? 0.42 : 0.34,
        steel,
        0,
        0.04,
        marks ? -0.48 : -0.42,
      ),
      marks ? "#718f91" : "#8a959c",
    );
    metalize(tube(g, 0.047, 0.035, dark, 0, 0.04, marks ? -0.7 : -0.59), dark);
    tube(g, 0.022, 0.04, "#10191e", 0, 0.04, marks ? -0.72 : -0.61);
    for (const side of [-1, 1]) {
      metalize(
        rounded(
          g,
          0.012,
          0.045,
          0.24,
          marks ? "#aad2bc" : "#a5acb0",
          side * 0.064,
          0.015,
          -0.3,
        ),
        marks ? "#83b7a4" : bright,
      );
      for (let i = 0; i < 4; i++)
        rounded(
          g,
          0.014,
          0.008,
          0.026,
          "#35434a",
          side * 0.071,
          0.04,
          -0.34 + i * 0.045,
        );
    }
    const grip = rounded(
      g,
      0.115,
      0.235,
      0.13,
      marks ? "#283f43" : "#41382f",
      0,
      -0.165,
      0.075,
    );
    grip.rotation.x = -0.23;
    for (const side of [-1, 1])
      for (let i = 0; i < 7; i++) {
        const cut = rounded(
          g,
          0.008,
          0.008,
          0.09,
          "#262e31",
          side * 0.06,
          -0.09 - i * 0.019,
          0.06,
        );
        cut.rotation.x = -0.23;
      }
    for (const side of [-1, 1])
      metalize(ball(g, 0.014, brass, side * 0.064, -0.16, 0.07), brass);
    const guard = mesh(
      g,
      new T.TorusGeometry(0.057, 0.009, 6, 24, Math.PI * 1.8),
      steel,
      0,
      -0.092,
      -0.025,
    );
    guard.rotation.y = Math.PI / 2;
    guard.scale.z = 1.2;
    metalize(guard, steel);
    metalize(rounded(g, 0.013, 0.05, 0.015, bright, 0, -0.068, -0.035), bright);
    const pivot = new T.Group();
    pivot.position.set(-0.055, 0.015, -0.09);
    g.add(pivot);
    const drum = new T.Group();
    drum.position.x = 0.055;
    pivot.add(drum);
    metalize(
      tube(drum, 0.073, 0.16, steel, 0, 0, 0),
      marks ? "#507b78" : "#79858d",
    );
    const cartridges = [];
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3,
        x = Math.cos(a) * 0.046,
        y = Math.sin(a) * 0.046;
      const hole = tube(drum, 0.018, 0.165, "#172329", x, y, -0.002);
      metalize(hole, "#27373f");
      const cartridge = tube(drum, 0.014, 0.11, brass, x, y, 0.03);
      metalize(cartridge, brass);
      cartridges.push(cartridge);
      metalize(ball(drum, 0.01, brass, x, y, 0.094, 1, 1, 0.18), brass);
    }
    const hammer = new T.Group();
    hammer.position.set(0, 0.08, 0.09);
    g.add(hammer);
    metalize(rounded(hammer, 0.04, 0.06, 0.025, steel, 0, 0.022, 0), steel);
    metalize(
      rounded(hammer, 0.065, 0.015, 0.04, bright, 0, 0.052, 0.012),
      bright,
    );
    for (const z of [-0.48, 0.09])
      metalize(rounded(g, 0.028, 0.028, 0.025, dark, 0, 0.14, z), dark);
    if (marks) {
      rounded(g, 0.09, 0.025, 0.28, "#5aa68d", 0, 0.145, -0.22);
      for (const side of [-1, 1])
        rounded(g, 0.008, 0.02, 0.14, "#b1b981", side * 0.069, -0.005, -0.08);
    }
    for (const side of [-1, 1]) {
      for (const z of [-0.18, 0.035]) {
        const screw = ball(
          g,
          0.012,
          "#abb3b6",
          side * 0.067,
          0.014,
          z,
          0.25,
          1,
          1,
        );
        metalize(screw, "#abb3b6");
        rounded(
          g,
          0.002,
          0.002,
          0.014,
          "#28343b",
          side * 0.071,
          0.014,
          z,
          0.001,
        );
      }
      for (let i = 0; i < 5; i++)
        rounded(
          g,
          0.006,
          0.008,
          0.009,
          marks ? "#779d8a" : "#8c8f87",
          side * 0.066,
          -0.11 - i * 0.018,
          0.112,
          0.002,
        );
    }
    ball(g, 0.007, "#d86649", 0, 0.154, -0.48, 1, 0.7, 1);
    g.userData.cartridges = cartridges;
    g.userData.cylinderPivot = pivot;
    g.userData.drum = drum;
    g.userData.hammer = hammer;
  }
  g.userData.weapon = w;
  g.userData.skin = skin;
  g.userData.visualId = visualId;
  return g;
}
export function applyFinish(root, id) {
  const finish = finishById(id);
  if (!finish || finish.weapon || root.userData.skin) return root;
  root.traverse((m) => {
    if (m.isMesh && !m.userData.noFinish && m.material?.metalness > 0.4) {
      m.material = m.material.clone();
      m.material.color.lerp(new T.Color(finish.color), 0.72);
      m.material.metalness = finish.metalness;
      m.material.roughness = finish.roughness;
      m.material.userData.owned = true;
    }
  });
  return root;
}
export function worldWeaponModel(id, finish, skin = null) {
  const g = applyFinish(weaponModel(id, skin), finish);
  g.userData.savedDrawCalls = batchStatic(g, [g], true);
  return g;
}
export function dispose(group) {
  group.traverse((m) => {
    if (!m.geometry?.userData.shared) m.geometry?.dispose();
    if (m.material?.userData.owned) {
      m.material.map?.dispose();
      m.material.dispose();
    }
    if (m.isSprite) {
      m.material.map?.dispose();
      m.material.dispose();
    }
  });
}
function hand(parent, side) {
  const g = new T.Group();
  parent.add(g);
  rounded(g, 0.088, 0.12, 0.052, "#333c40", 0, 0, 0);
  rounded(g, 0.077, 0.05, 0.055, "#465259", 0, -0.064, 0);
  const fingers = [];
  for (let i = 0; i < 4; i++) {
    const finger = new T.Group();
    finger.position.set((i - 1.5) * 0.021, 0.055, -0.006);
    g.add(finger);
    rounded(finger, 0.018, 0.035, 0.027, "#30393d", 0, 0.015, -0.005);
    const joint = rounded(
      finger,
      0.018,
      0.028,
      0.024,
      "#788181",
      0,
      0.035,
      -0.021,
    );
    joint.rotation.x = -0.65;
    fingers.push(finger);
    rounded(
      g,
      0.016,
      0.018,
      0.012,
      "#6a7479",
      (i - 1.5) * 0.021,
      0.036,
      0.03,
      0.004,
    );
  }
  const thumb = rounded(
    g,
    0.029,
    0.055,
    0.035,
    "#555f61",
    side * -0.05,
    0.015,
    -0.014,
  );
  thumb.rotation.z = side * 0.45;
  rounded(g, 0.06, 0.075, 0.008, "#273237", 0, -0.003, 0.03, 0.012);
  for (const x of [-0.038, 0.038])
    for (let y = 0; y < 4; y++)
      rounded(
        g,
        0.003,
        0.006,
        0.003,
        "#88918d",
        x,
        -0.02 + y * 0.015,
        0.032,
        0.001,
      );
  g.userData.fingers = fingers;
  g.userData.side = side;
  return g;
}
export function createViewmodel(renderer) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(63, innerWidth / innerHeight, 0.01, 10);
  scene.add(new T.HemisphereLight("#e5edf1", "#26313c", 1.8));
  const keyLight = new T.DirectionalLight("#fff0dc", 3.6);
  keyLight.position.set(-3, 4, 2);
  scene.add(keyLight);
  const rim = new T.DirectionalLight("#96bedb", 2);
  rim.position.set(4, 1, -2);
  scene.add(rim);
  const faces = [];
  for (let i = 0; i < 6; i++) {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const ctx = c.getContext("2d"),
      gradient = ctx.createLinearGradient(0, 0, 0, 64);
    gradient.addColorStop(0, "#bbc7d1");
    gradient.addColorStop(0.45, "#45515e");
    gradient.addColorStop(0.5, "#edf1f4");
    gradient.addColorStop(0.57, "#3c4854");
    gradient.addColorStop(1, "#18232e");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
    faces.push(c);
  }
  scene.environment = new T.CubeTexture(faces);
  scene.environment.needsUpdate = true;
  const rig = new T.Group(),
    weaponRoot = new T.Group();
  scene.add(rig);
  rig.add(weaponRoot);
  const right = hand(rig, 1),
    left = hand(rig, -1),
    sleeves = [];
  for (const side of [-1, 1]) {
    const sleeve = rounded(rig, 0.1, 0.1, 0.4, "#35454d");
    sleeves.push(sleeve);
  }
  const flash = new T.PointLight("#ffd4a0", 0, 3);
  scene.add(flash);
  const flashMesh = mesh(rig, new T.ConeGeometry(0.045, 0.19, 6), "#fff2c7");
  flashMesh.material = new T.MeshBasicMaterial({
    color: "#fff2c7",
    transparent: true,
    opacity: 0.9,
  });
  flashMesh.rotation.x = -Math.PI / 2;
  flashMesh.visible = false;
  const feedRocket = new T.Mesh(
    new T.ConeGeometry(0.102, 0.3, 24),
    material("#79815e", 0.5),
  );
  rig.add(feedRocket);
  feedRocket.visible = false;
  const speedLoader = new T.Group();
  rig.add(speedLoader);
  speedLoader.visible = false;
  const loader = mesh(
    speedLoader,
    new T.CylinderGeometry(0.065, 0.065, 0.035, 12),
    "#242e34",
  );
  loader.rotation.x = Math.PI / 2;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    metalize(
      tube(
        speedLoader,
        0.012,
        0.11,
        "#c1a568",
        Math.cos(a) * 0.043,
        Math.sin(a) * 0.043,
        -0.06,
      ),
      "#c1a568",
    );
  }
  const inspectCoin = mesh(
    rig,
    new T.CylinderGeometry(0.035, 0.035, 0.006, 20),
    "#d5b363",
  );
  inspectCoin.visible = false;
  const feedBanana = bananaModel();
  feedBanana.scale.setScalar(0.38);
  feedBanana.visible = false;
  rig.add(feedBanana);
  const cases = [];
  const coinBag = new T.Group();
  rig.add(coinBag);
  coinBag.visible = false;
  rounded(coinBag, 0.12, 0.14, 0.09, "#695b40", 0, 0, 0, 0.025);
  rounded(coinBag, 0.1, 0.015, 0.09, "#252e30", 0, 0.06, 0, 0.005);
  for (let i = 0; i < 4; i++) {
    const coin = mesh(
      coinBag,
      new T.CylinderGeometry(0.025, 0.025, 0.006, 12),
      "#d5b363",
      (i - 1.5) * 0.025,
      0.08,
      0,
    );
    coin.rotation.x = 0.8;
  }
  let model = null,
    id = "",
    finishId = null,
    skinId = null,
    kick = 0,
    kickVelocity = 0,
    inspectAt = -Infinity,
    inspectVariant = 0,
    inspectCounts = {},
    flashUntil = 0,
    abilityAt = -Infinity,
    abilityKind = "",
    lastReload = 0,
    ejectedReload = 0,
    lastYaw = null,
    lastPitch = null,
    swayX = 0,
    swayY = 0,
    drumAngle = 0,
    adsAmount = 0,
    sprintAmount = 0,
    slideAmount = 0,
    inspectRotation = new T.Vector3(),
    sniperEjected = 0,
    shotEmpowered = false,
    bobPhase = 0,
    bobAmount = 0,
    landOffset = 0,
    landVelocity = 0,
    lastGrounded = true,
    transition = 0;
  const smooth = (a, b, t) => a + (b - a) * t;
  function arm(sleeve, wrist, elbow) {
    const delta = new T.Vector3().subVectors(wrist, elbow);
    sleeve.position.copy(wrist).add(elbow).multiplyScalar(0.5);
    sleeve.scale.z = delta.length() / 0.4;
    sleeve.quaternion.setFromUnitVectors(
      new T.Vector3(0, 0, 1),
      delta.normalize(),
    );
  }
  return {
    environment: scene.environment,
    rig,
    weaponRoot,
    fire(powered = false) {
      shotEmpowered = !!powered;
      kickVelocity +=
        id === "smg"
          ? 0.95
          : id === "shotgun"
            ? 5.2
            : id === "sniper"
              ? powered
                ? 5.6
                : 4.8
              : id === "rpg"
                ? 5.5
                : 3.5;
      flashUntil = performance.now() + 75;
      inspectAt = -Infinity;
    },
    inspect() {
      inspectVariant = inspectCounts[id] || 0;
      inspectCounts[id] = inspectVariant + 1;
      inspectAt = performance.now();
    },
    ability(kind) {
      abilityAt = performance.now();
      abilityKind = kind;
      inspectAt = -Infinity;
    },
    cancelInspect() {
      inspectAt = -Infinity;
    },
    render(
      self,
      {
        time = 0,
        dt = 0.016,
        aim = false,
        moving = false,
        now = Date.now(),
        lookYaw = 0,
        lookPitch = 0,
      } = {},
    ) {
      if (!self?.hp) return;
      camera.aspect = innerWidth / innerHeight;
      camera.updateProjectionMatrix();
      const item = self.inventory?.[self.slot];
      if (!item) return;
      const w = weaponById(item.id);
      const weaponSkin = self.skins?.[w.id] || null;
      if (
        id !== w.id ||
        finishId !== (self.finish || null) ||
        skinId !== weaponSkin
      ) {
        for (const c of cases) {
          rig.remove(c.model);
          dispose(c.model);
        }
        cases.length = 0;
        flashUntil = 0;
        shotEmpowered = false;
        kick = kickVelocity = 0;
        lastReload = ejectedReload = 0;
        drumAngle = (-self.shotSerial * Math.PI) / 3;
        if (model) {
          weaponRoot.remove(model);
          dispose(model);
        }
        model = applyFinish(weaponModel(w.id, weaponSkin), self.finish);
        skinId = weaponSkin;
        finishId = self.finish || null;
        weaponRoot.add(model);
        id = w.id;
        transition = 1;
        weaponRoot.position.set(0.24, -0.6, -0.8);
        inspectAt = -Infinity;
      }
      transition = Math.max(0, transition - dt * 5);
      const real = performance.now(),
        inspection =
          !aim && !item.reloading
            ? inspectPose(
                model.userData.visualId,
                inspectVariant,
                (real - inspectAt) / 1000,
              )
            : {},
        reload = item.reloading
          ? clamp01(1 - (item.reloading - now) / w.reload)
          : 0,
        reloadPose = Math.sin(reload * Math.PI),
        t = 1 - Math.exp(-14 * dt),
        abilityAge = (real - abilityAt) / 1000;
      const turn =
        lastYaw === null
          ? 0
          : Math.atan2(
              Math.sin(lookYaw - lastYaw),
              Math.cos(lookYaw - lastYaw),
            );
      const tilt = lastPitch === null ? 0 : lookPitch - lastPitch;
      lastYaw = lookYaw;
      lastPitch = lookPitch;
      swayX = smooth(swayX, Math.max(-0.06, Math.min(0.06, -turn * 0.45)), t);
      swayY = smooth(swayY, Math.max(-0.04, Math.min(0.04, -tilt * 0.4)), t);
      [kick, kickVelocity] = spring(kick, kickVelocity, dt, 15);
      if (self.grounded && !lastGrounded) landVelocity = -0.8;
      lastGrounded = self.grounded;
      [landOffset, landVelocity] = spring(landOffset, landVelocity, dt, 14);
      sprintAmount = smooth(sprintAmount, self.sprinting && !aim ? 1 : 0, t);
      slideAmount = smooth(slideAmount, self.sliding ? 1 : 0, t);
      for (const [axis, key] of [
        ["x", "rx"],
        ["y", "ry"],
        ["z", "rz"],
      ]) {
        const delta = (inspection[key] || 0) - inspectRotation[axis];
        inspectRotation[axis] +=
          Math.atan2(Math.sin(delta), Math.cos(delta)) *
          (1 - Math.exp(-24 * dt));
      }
      bobAmount = smooth(bobAmount, moving && !aim ? 1 : 0, t);
      bobPhase += dt * (self.sprinting ? 12 : 9);
      const bob =
        Math.sin(bobPhase) * 0.004 * bobAmount +
        Math.sin(time * 1.6) * 0.001 * (1 - bobAmount);
      const launcher = w.type === "projectile",
        sniper = w.id === "sniper";
      adsAmount = smooth(adsAmount, aim ? 1 : 0, t);
      rig.visible = !(sniper && adsAmount > 0.82);
      const px = aim ? 0 : launcher ? 0.28 : sniper ? 0.25 : 0.22,
        py = aim ? -0.105 : launcher ? -0.24 : sniper ? -0.23 : -0.18,
        pz = launcher || sniper ? -0.95 : -0.88;
      weaponRoot.position.set(
        smooth(weaponRoot.position.x, px + (inspection.x || 0) + swayX, t),
        smooth(
          weaponRoot.position.y,
          py -
            reloadPose * 0.16 -
            transition * 0.18 -
            sprintAmount * 0.1 +
            bob +
            swayY +
            (inspection.y || 0) +
            landOffset,
          t,
        ),
        smooth(weaponRoot.position.z, pz + kick * 0.6 + (inspection.z || 0), t),
      );
      weaponRoot.rotation.set(
        kick * (sniper ? 1.5 : 1.1) +
          reloadPose * 0.35 +
          -sprintAmount * 0.32 +
          inspectRotation.x,
        inspectRotation.y,
        inspectRotation.z -
          reloadPose * 0.28 +
          slideAmount * 0.12 +
          swayX * 0.7,
      );
      model.scale.setScalar(launcher || sniper ? 0.82 : 0.95);
      if (model.userData.cylinderPivot) {
        model.userData.cylinderPivot.rotation.z =
          reload > 0.13 && reload < 0.87
            ? Math.sin(((reload - 0.13) / 0.74) * Math.PI) * 1.05
            : inspection.cylinder || 0;
        drumAngle = smooth(drumAngle, (-self.shotSerial * Math.PI) / 3, t);
        model.userData.drum.rotation.z =
          drumAngle +
          (reload ? Math.sin(reload * Math.PI) * 1.5 : 0) +
          (inspection.drum || 0);
        for (const [i, cartridge] of model.userData.cartridges.entries())
          cartridge.visible = reload
            ? reload < 0.28 || reload > 0.66
            : i < item.ammo;
        model.userData.hammer.rotation.x = kick * 5;
      }
      if (model.userData.warhead)
        model.userData.warhead.visible = !!item.ammo || reload > 0.68;
      if (model.userData.payload) {
        model.userData.payload.visible = !!item.ammo || reload > 0.65;
        model.userData.payload.position.z = -0.9 + (inspection.payload || 0);
      }
      if (model.userData.lens) {
        model.userData.lens.material.emissive.set(
          self.sniperRounds > 0 && now < self.sniperUntil
            ? "#235661"
            : "#000000",
        );
        model.userData.lens.material.emissiveIntensity = 0.6;
      }
      const boltCycle =
        w.id === "smg"
          ? Math.sin(clamp01((real - (flashUntil - 75)) / 80) * Math.PI)
          : sniper || w.id === "shotgun"
            ? Math.sin(
                clamp01(
                  (real - (flashUntil - 75) - (shotEmpowered ? 100 : 180)) /
                    (shotEmpowered ? 350 : 600),
                ) * Math.PI,
              )
            : 0;
      if (model.userData.pump)
        model.userData.pump.position.z = -0.5 + boltCycle * 0.16;
      if (model.userData.bolt) {
        model.userData.bolt.position.z =
          (model.userData.boltBase || -0.02) +
          (w.id === "smg" ? 0.05 : 0.13) *
            Math.max(boltCycle, inspection.bolt || 0);
        model.userData.bolt.rotation.z =
          (w.id === "smg" ? 0 : -0.7) *
          Math.max(boltCycle, inspection.bolt || 0);
      }
      if (sniper && boltCycle > 0.7 && sniperEjected !== self.shotSerial) {
        sniperEjected = self.shotSerial;
        const c = tube(rig, 0.012, 0.09, "#c7a16a");
        metalize(c, "#c7a16a");
        c.position
          .copy(weaponRoot.position)
          .add(new T.Vector3(0.1, 0.04, -0.05));
        cases.push({ model: c, life: 0.9, v: new T.Vector3(0.65, 0.4, 0.1) });
      }
      if (model.userData.magazine)
        model.userData.magazine.position.y =
          (model.userData.magazineBase || -0.19) -
          (inspection.magazine || 0) -
          (reload > 0 && reload < 0.8
            ? Math.sin((reload / 0.8) * Math.PI) * 0.25
            : 0);
      if (item.reloading && lastReload !== item.reloading) {
        lastReload = item.reloading;
        ejectedReload = 0;
      }
      if (
        model.userData.cylinderPivot &&
        reload > 0.28 &&
        reload < 0.6 &&
        ejectedReload !== lastReload
      ) {
        ejectedReload = lastReload;
        for (let i = 0; i < 6; i++) {
          const c = tube(rig, 0.012, 0.075, "#c7a16a");
          metalize(c, "#c7a16a");
          const start = new T.Vector3(-0.11, 0.025, -0.04)
            .applyQuaternion(weaponRoot.quaternion)
            .add(weaponRoot.position);
          c.position.copy(start);
          cases.push({
            model: c,
            life: 0.9,
            v: new T.Vector3(
              -0.2 - Math.random() * 0.35,
              0.3 + Math.random() * 0.3,
              0.3 + Math.random() * 0.2,
            ),
          });
        }
      }
      for (let i = cases.length - 1; i >= 0; i--) {
        const c = cases[i];
        c.life -= dt;
        c.v.y -= 1.7 * dt;
        c.model.position.addScaledVector(c.v, dt);
        c.model.rotation.x += dt * 8;
        c.model.rotation.z += dt * 6;
        if (c.life <= 0) {
          rig.remove(c.model);
          dispose(c.model);
          cases.splice(i, 1);
        }
      }
      const fan =
        w.id === "revolver" && abilityKind === "special" && abilityAge < 0.65;
      const upShot =
        w.id === "rpg" && abilityKind === "ultimate" && abilityAge < 0.65
          ? Math.sin((abilityAge / 0.65) * Math.PI)
          : 0;
      weaponRoot.rotation.x += upShot * 0.9;
      speedLoader.visible =
        !!model.userData.cylinderPivot && reload > 0.45 && reload < 0.72;
      const throwPose =
        w.id === "marksman" && abilityAge >= 0 && abilityAge < 0.55
          ? Math.sin((abilityAge / 0.55) * Math.PI)
          : 0;
      right.position
        .copy(
          new T.Vector3(launcher ? 0.015 : 0, -0.165, 0.07).applyQuaternion(
            weaponRoot.quaternion,
          ),
        )
        .add(weaponRoot.position);
      right.quaternion.copy(weaponRoot.quaternion);
      right.rotateX(-0.1);
      right.rotateZ(-0.1);
      for (const [i, finger] of right.userData.fingers.entries())
        finger.rotation.x = i === 0 ? -kick * 3 : -0.1;
      left.position.set(
        aim ? -0.08 : 0.12 - reloadPose * 0.2,
        -0.37 + reloadPose * 0.12 + throwPose * 0.2,
        -0.95 + reloadPose * 0.3,
      );
      left.rotation.set(-0.25 - throwPose * 0.6, 0.3, reloadPose * 0.8);
      if (launcher) {
        left.position.set(
          0.17 - reloadPose * 0.3,
          -0.35 + reloadPose * 0.12,
          -1.12 + reloadPose * 0.55,
        );
        feedRocket.visible =
          w.id === "rpg" &&
          weaponSkin !== "banana" &&
          reload > 0.28 &&
          reload < 0.76;
        feedRocket.position.set(
          -0.17 + reload * 0.55,
          -0.38 + reload * 0.18,
          -1.1 + reload * 0.2,
        );
        feedRocket.rotation.x = -Math.PI / 2;
      } else {
        feedRocket.visible = false;
        if (!reload && !throwPose) {
          left.position
            .copy(
              new T.Vector3(-0.075, -0.17, 0.015).applyQuaternion(
                weaponRoot.quaternion,
              ),
            )
            .add(weaponRoot.position);
          left.quaternion.copy(weaponRoot.quaternion);
          left.rotateY(0.25);
        }
        if (fan) {
          left.position
            .copy(weaponRoot.position)
            .add(new T.Vector3(-0.035, 0.14, 0.08));
          left.rotation.set(-0.4 + Math.sin(abilityAge * 65) * 0.28, 0.3, 0.2);
        }
      }
      if ((sniper || w.id === "smg" || w.id === "shotgun") && !reload) {
        left.position
          .copy(
            new T.Vector3(-0.06, -0.11, -0.4).applyQuaternion(
              weaponRoot.quaternion,
            ),
          )
          .add(weaponRoot.position);
        left.quaternion.copy(weaponRoot.quaternion);
      }
      if ((sniper || w.id === "smg") && reload) {
        const position = new T.Vector3();
        model.userData.magazine.getWorldPosition(position);
        left.position.copy(position).add(new T.Vector3(-0.06, -0.02, 0.02));
      }
      feedBanana.visible =
        weaponSkin === "banana" && reload > 0.25 && reload < 0.75;
      feedBanana.position.copy(left.position).add(new T.Vector3(0, 0.08, -0.1));
      feedBanana.rotation.y = Math.PI / 2;
      left.position.add(
        new T.Vector3(
          inspection.lx || 0,
          inspection.ly || 0,
          inspection.lz || 0,
        ),
      );
      const coinAge = (real - inspectAt) / 1000,
        flight = clamp01((coinAge - 0.45) / 1.2);
      inspectCoin.visible =
        !!inspection.coin && coinAge >= 0.45 && coinAge <= 1.75;
      if (inspectCoin.visible) {
        inspectCoin.position
          .copy(left.position)
          .add(
            new T.Vector3(
              0.01,
              0.075 + Math.sin(flight * Math.PI) * 0.26,
              -0.02,
            ),
          );
        inspectCoin.rotation.set(
          0.4 + flight * Math.PI * 4,
          flight * Math.PI * 2,
          0.2,
        );
      }
      speedLoader.position
        .copy(left.position)
        .add(new T.Vector3(0.04, 0.05, -0.07));
      speedLoader.rotation.copy(weaponRoot.rotation);
      coinBag.visible =
        w.id === "marksman" && abilityKind === "ultimate" && abilityAge < 0.4;
      coinBag.position.copy(left.position).add(new T.Vector3(0, 0.07, -0.04));
      coinBag.rotation.copy(left.rotation);
      arm(sleeves[0], left.position, new T.Vector3(-0.13, -0.78, -0.13));
      arm(sleeves[1], right.position, new T.Vector3(0.48, -0.77, -0.09));
      flashMesh.visible = real < flashUntil;
      flashMesh.material.color.set(shotEmpowered ? "#c3f5ff" : "#fff2c7");
      const muzzle = new T.Vector3(
        0,
        0.04,
        sniper
          ? -1.21
          : w.id === "shotgun"
            ? -0.99
            : w.id === "smg"
              ? -0.85
              : launcher
                ? -0.86
                : -0.64,
      )
        .multiplyScalar(model.scale.x)
        .applyQuaternion(weaponRoot.quaternion)
        .add(weaponRoot.position);
      flashMesh.position.copy(muzzle);
      flashMesh.quaternion.copy(weaponRoot.quaternion);
      flashMesh.rotateX(-Math.PI / 2);
      flashMesh.scale.setScalar(launcher ? 1.7 : sniper ? 1.25 : 1);
      flash.position.copy(flashMesh.position);
      flash.intensity = real < flashUntil ? 3 : 0;
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(scene, camera);
      renderer.autoClear = true;
    },
  };
}
const clamp01 = (n) => Math.max(0, Math.min(1, n));
