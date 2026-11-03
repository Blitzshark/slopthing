import * as T from "three";
import { createFPSHands } from "./fps-hands.js";
import { SKINS } from "./rules.js";
const skinData = {};
export async function loadSkins() {
  await Promise.all(
    [...Object.keys({ p: 1, n: 1, b: 1, r: 1, q: 1, k: 1 }), "sahur"].map(
      async (id) => {
        const r = await fetch("/models/chess/" + id + ".json");
        if (!r.ok) throw Error("Could not load chess skin " + id);
        skinData[id] = await r.json();
      },
    ),
  );
}

const ivory = new T.MeshStandardMaterial({
    color: 0xe9dfc8,
    roughness: 0.27,
    metalness: 0.17,
  }),
  obsidian = new T.MeshStandardMaterial({
    color: 0x263039,
    roughness: 0.28,
    metalness: 0.45,
  }),
  gold = new T.MeshStandardMaterial({
    color: 0xbda36d,
    roughness: 0.25,
    metalness: 0.75,
  }),
  steel = new T.MeshStandardMaterial({
    color: 0x30373c,
    roughness: 0.28,
    metalness: 0.7,
  }),
  black = new T.MeshStandardMaterial({ color: 0x11171b, roughness: 0.65 }),
  skin = new T.MeshStandardMaterial({ color: 0xa67a57, roughness: 0.85 });
function mesh(root, geo, mat, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(geo, mat);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  root.add(o);
  return o;
}
function decorateSkin(g, type, id) {
  if (!["vanguard", "charger", "oracle", "citadel", "empress"].includes(id))
    return;
  const metal = new T.MeshStandardMaterial({
      color: 0xc5a776,
      metalness: 0.75,
      roughness: 0.28,
    }),
    darkMetal = new T.MeshStandardMaterial({
      color: 0x33444e,
      metalness: 0.65,
      roughness: 0.4,
    }),
    glow = new T.MeshStandardMaterial({
      color: 0x9fdedb,
      emissive: 0x467c9c,
      emissiveIntensity: 0.65,
      metalness: 0.35,
      roughness: 0.2,
    });
  if (id === "vanguard") {
    mesh(
      g,
      new T.SphereGeometry(0.23, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      darkMetal,
      0,
      0.72,
    );
    mesh(g, new T.BoxGeometry(0.38, 0.045, 0.18), metal, 0, 0.75, -0.14);
    mesh(g, new T.ConeGeometry(0.055, 0.28, 5), metal, 0, 1.02);
    mesh(g, new T.BoxGeometry(0.29, 0.34, 0.07), darkMetal, 0.22, 0.36, -0.18);
    mesh(g, new T.BoxGeometry(0.04, 0.24, 0.08), metal, 0.22, 0.36, -0.22);
  }
  if (id === "charger") {
    for (const x of [-0.22, 0.22])
      mesh(g, new T.BoxGeometry(0.07, 0.42, 0.35), metal, x, 0.84, -0.04);
    for (let j = 0; j < 4; j++)
      mesh(
        g,
        new T.ConeGeometry(0.055, 0.18, 4),
        darkMetal,
        0,
        0.87 + j * 0.09,
        0.13 - j * 0.06,
      );
    mesh(g, new T.TorusGeometry(0.16, 0.018, 5, 20), metal, 0, 1, -0.18);
  }
  if (id === "oracle") {
    const ring = mesh(g, new T.TorusGeometry(0.3, 0.03, 8, 32), glow, 0, 1.42);
    ring.rotation.x = Math.PI / 2;
    for (let j = 0; j < 5; j++) {
      const a = (j * Math.PI * 2) / 5;
      const star = mesh(
        g,
        new T.OctahedronGeometry(0.055),
        metal,
        Math.cos(a) * 0.3,
        1.42,
        Math.sin(a) * 0.3,
      );
      star.userData.orbit = true;
    }
    mesh(g, new T.CylinderGeometry(0.025, 0.025, 1, 10), metal, 0.3, 0.7, 0);
    mesh(g, new T.OctahedronGeometry(0.11), glow, 0.3, 1.23, 0);
  }
  if (id === "citadel") {
    mesh(g, new T.CylinderGeometry(0.38, 0.35, 0.16, 12), metal, 0, 1.17);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      mesh(
        g,
        new T.BoxGeometry(0.12, 0.22, 0.12),
        darkMetal,
        Math.cos(a) * 0.32,
        1.32,
        Math.sin(a) * 0.32,
      );
    }
    const dial = mesh(
      g,
      new T.CylinderGeometry(0.17, 0.17, 0.055, 24),
      metal,
      0,
      0.75,
      -0.36,
    );
    dial.rotation.x = Math.PI / 2;
    mesh(g, new T.BoxGeometry(0.025, 0.2, 0.03), darkMetal, 0, 0.78, -0.4);
    mesh(g, new T.BoxGeometry(0.12, 0.025, 0.03), darkMetal, 0.055, 0.75, -0.4);
  }
  if (id === "empress") {
    for (let i = 0; i < 7; i++) {
      const a = (i * Math.PI * 2) / 7;
      mesh(
        g,
        new T.OctahedronGeometry(0.1),
        glow,
        Math.cos(a) * 0.24,
        1.36 + (i % 2) * 0.12,
        Math.sin(a) * 0.24,
      );
    }
    const ring = mesh(
      g,
      new T.TorusGeometry(0.4, 0.022, 8, 40),
      metal,
      0,
      0.85,
    );
    ring.rotation.x = Math.PI / 2;
    for (const x of [-0.42, 0.42])
      mesh(g, new T.OctahedronGeometry(0.1), glow, x, 0.85, 0);
  }
}
export function piece(type, color, skinId = "classic") {
  const skin =
      SKINS.find(
        (s) =>
          s.id === skinId &&
          (!s.kingOnly || type === "k") &&
          (!s.piece || s.piece === type),
      ) || SKINS.find((s) => s.id === "classic"),
    data = skinData[skin.id === "sahur" ? "sahur" : type];
  if (data) {
    const root = new T.Group();
    root.userData.type = type;
    root.userData.skin = skin.id;
    for (const d of data.meshes) {
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.Float32BufferAttribute(d.position, 3));
      geo.setAttribute("normal", new T.Float32BufferAttribute(d.normal, 3));
      const material = new T.MeshStandardMaterial({
        color:
          skin.id === "classic"
            ? color === "w"
              ? 0xe9dfc8
              : 0x263039
            : skin.color,
        roughness: skin.id === "gilded" ? 0.2 : 0.4,
        metalness: skin.id === "gilded" ? 0.8 : 0.2,
      });
      if (skin.id === "sahur") {
        geo.setAttribute("color", new T.Float32BufferAttribute(d.color, 3));
        material.color.set(0xffffff);
        material.vertexColors = true;
      }
      const m = new T.Mesh(geo, material);
      m.castShadow = m.receiveShadow = true;
      if (skin.id === "sahur") m.rotation.y = Math.PI;
      root.add(m);
    }
    decorateSkin(root, type, skin.id);
    mesh(
      root,
      new T.CylinderGeometry(0.42, 0.45, 0.07, 32),
      new T.MeshStandardMaterial({
        color: color === "w" ? 0xf7e9c5 : 0x253d5f,
        roughness: 0.3,
        metalness: 0.5,
      }),
      0,
      0.035,
      0,
    );
    root.traverse((o) => {
      if (o.isMesh) o.userData.ownedMaterial = true;
    });
    return root;
  }

  const g = new T.Group(),
    mat = color === "w" ? ivory : obsidian;
  g.userData.type = type;
  const profiles = {
    p: [
      [0, 0],
      [0.38, 0],
      [0.4, 0.08],
      [0.31, 0.17],
      [0.22, 0.2],
      [0.15, 0.5],
      [0.23, 0.62],
      [0, 0.65],
    ],
    n: [
      [0, 0],
      [0.42, 0],
      [0.43, 0.08],
      [0.29, 0.18],
      [0.19, 0.55],
      [0.26, 0.7],
      [0, 0.7],
    ],
    b: [
      [0, 0],
      [0.41, 0],
      [0.43, 0.08],
      [0.31, 0.19],
      [0.15, 0.63],
      [0.27, 0.78],
      [0.18, 0.88],
      [0, 0.9],
    ],
    r: [
      [0, 0],
      [0.43, 0],
      [0.45, 0.1],
      [0.31, 0.2],
      [0.26, 0.83],
      [0.39, 0.88],
      [0.39, 1.04],
      [0, 1.04],
    ],
    q: [
      [0, 0],
      [0.44, 0],
      [0.46, 0.09],
      [0.32, 0.23],
      [0.16, 0.75],
      [0.31, 0.91],
      [0.26, 1.03],
      [0, 1.04],
    ],
    k: [
      [0, 0],
      [0.45, 0],
      [0.46, 0.1],
      [0.34, 0.22],
      [0.18, 0.79],
      [0.33, 0.94],
      [0.24, 1.08],
      [0, 1.08],
    ],
  };
  mesh(
    g,
    new T.LatheGeometry(
      profiles[type].map((p) => new T.Vector2(...p)),
      40,
    ),
    mat,
  );
  mesh(g, new T.TorusGeometry(0.34, 0.025, 8, 40), gold, 0, 0.16).rotation.x =
    Math.PI / 2;
  if (type === "p") mesh(g, new T.SphereGeometry(0.23, 24, 16), mat, 0, 0.82);
  if (type === "n") {
    const neck = mesh(
      g,
      new T.BoxGeometry(0.27, 0.55, 0.28),
      mat,
      0,
      0.86,
      0.03,
    );
    neck.rotation.x = -0.3;
    const head = mesh(
      g,
      new T.BoxGeometry(0.28, 0.32, 0.5),
      mat,
      0,
      1.13,
      -0.14,
    );
    head.rotation.x = 0.22;
    for (const s of [-1, 1]) {
      mesh(g, new T.ConeGeometry(0.07, 0.2, 4), mat, s * 0.09, 1.36);
      mesh(g, new T.SphereGeometry(0.025, 8, 6), gold, s * 0.148, 1.19, -0.28);
    }
  }
  if (type === "b") {
    const bishop = mesh(g, new T.SphereGeometry(0.25, 24, 16), mat, 0, 1.05);
    bishop.scale.set(0.75, 1.4, 0.75);
    mesh(g, new T.SphereGeometry(0.055, 16, 8), gold, 0, 1.43);
    const cut = mesh(
      g,
      new T.BoxGeometry(0.05, 0.26, 0.29),
      black,
      0.04,
      1.15,
      -0.02,
    );
    cut.rotation.z = -0.5;
  }
  if (type === "r")
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      mesh(
        g,
        new T.BoxGeometry(0.14, 0.22, 0.14),
        mat,
        Math.cos(a) * 0.32,
        1.1,
        Math.sin(a) * 0.32,
      );
    }
  if (type === "q")
    for (let i = 0; i < 7; i++) {
      const a = (i * Math.PI * 2) / 7;
      mesh(
        g,
        new T.ConeGeometry(0.075, 0.34, 8),
        mat,
        Math.cos(a) * 0.23,
        1.19,
        Math.sin(a) * 0.23,
      );
      mesh(
        g,
        new T.SphereGeometry(0.055, 12, 8),
        gold,
        Math.cos(a) * 0.23,
        1.36,
        Math.sin(a) * 0.23,
      );
    }
  if (type === "k") {
    mesh(g, new T.BoxGeometry(0.09, 0.4, 0.09), gold, 0, 1.3);
    mesh(g, new T.BoxGeometry(0.32, 0.09, 0.09), gold, 0, 1.35);
  }
  return g;
}
const templates = {};
export async function loadWeapons() {
  await Promise.all(
    ["pistol", "shotgun"].map(async (id) => {
      try {
        const r = await fetch("/models/guns/" + id + ".json");
        templates[id] = await new T.ObjectLoader().parseAsync(await r.json());
      } catch {}
    }),
  );
}
export function weapon(type) {
  const root = new T.Group();
  const source =
    type === "p" ? templates.pistol : type === "n" ? templates.shotgun : null;
  if (source) {
    const model = source.clone(true);
    model.scale.multiplyScalar(type === "p" ? 0.6 : 0.85);
    root.add(model);
    return root;
  }
  const length = { p: 0.43, n: 0.85, b: 1.22, r: 1.05, q: 0.9, k: 0.63 }[type];
  mesh(root, new T.BoxGeometry(0.13, 0.15, length * 0.42), steel, 0, 0, -0.13);
  mesh(
    root,
    new T.BoxGeometry(0.09, 0.26, 0.12),
    black,
    0,
    -0.16,
    0.02,
  ).rotation.x = -0.22;
  const barrel = mesh(
    root,
    new T.CylinderGeometry(0.025, 0.028, length * 0.7, 16),
    steel,
    0,
    0.025,
    -length * 0.48,
  );
  barrel.rotation.x = Math.PI / 2;
  mesh(
    root,
    new T.TorusGeometry(0.026, 0.007, 6, 16),
    gold,
    0,
    0.025,
    -length * 0.83,
  );
  if (["r", "q", "b", "n"].includes(type)) {
    mesh(root, new T.BoxGeometry(0.11, 0.15, 0.28), black, 0, -0.02, 0.17);
    mesh(root, new T.BoxGeometry(0.08, 0.27, 0.15), steel, 0, -0.19, -0.16);
    for (let i = 0; i < 5; i++)
      mesh(
        root,
        new T.BoxGeometry(0.15, 0.02, 0.025),
        black,
        0,
        0.095,
        -0.1 - i * 0.045,
      );
  }
  if (type === "b") {
    const scope = mesh(
      root,
      new T.CylinderGeometry(0.055, 0.055, 0.3, 20),
      black,
      0,
      0.17,
      -0.18,
    );
    scope.rotation.x = Math.PI / 2;
    mesh(
      root,
      new T.CircleGeometry(0.046, 20),
      new T.MeshStandardMaterial({
        color: 0x458589,
        metalness: 0.8,
        roughness: 0.1,
      }),
      0,
      0.17,
      -0.335,
    );
  }
  if (type === "r")
    mesh(
      root,
      new T.CylinderGeometry(0.12, 0.12, 0.15, 20),
      black,
      0,
      -0.2,
      -0.15,
    ).rotation.z = Math.PI / 2;
  if (type === "k") {
    mesh(
      root,
      new T.CylinderGeometry(0.09, 0.09, 0.13, 12),
      gold,
      0,
      -0.02,
      -0.08,
    ).rotation.x = Math.PI / 2;
    mesh(root, new T.BoxGeometry(0.09, 0.02, 0.36), gold, 0, 0.09, -0.22);
  }
  return root;
}
export function viewmodel(type, color) {
  const original = createFPSHands(type);
  if (original) return original;
  const root = new T.Group();
  root.add(weapon(type));
  const glove = color === "w" ? ivory : obsidian;
  for (const [x, z] of [
    [0.025, 0.035],
    [-0.045, -0.34],
  ]) {
    const arm = mesh(
      root,
      new T.CapsuleGeometry(0.065, 0.45, 6, 12),
      black,
      x,
      -0.32,
      z + 0.23,
    );
    arm.rotation.x = -0.7;
    const palm = mesh(
      root,
      new T.BoxGeometry(0.11, 0.12, 0.14),
      glove,
      x,
      -0.1,
      z,
    );
    palm.rotation.x = -0.2;
    for (let i = 0; i < 4; i++)
      mesh(
        root,
        new T.CapsuleGeometry(0.012, 0.065, 3, 6),
        skin,
        x - 0.033 + i * 0.022,
        -0.09,
        z - 0.065,
      ).rotation.x = Math.PI / 2;
  }
  return root;
}
