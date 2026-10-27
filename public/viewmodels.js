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
function metalize(m, color = "#75838b", roughness = 0.28) {
  m.material = new T.MeshStandardMaterial({
    color,
    metalness: 0.85,
    roughness,
  });
  m.material.userData.owned = true;
  return m;
}
function rounded(parent, w, h, d, color, x = 0, y = 0, z = 0, bevel = 0.018) {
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
  return mesh(parent, geometry, color, x, y, z);
}
export function weaponModel(id) {
  const w = weaponById(id),
    g = new T.Group(),
    steel = "#55616a",
    dark = "#202a30",
    bright = "#a6afb4",
    brass = "#c1a568";
  if (w.id === "rpg") {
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
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3,
        x = Math.cos(a) * 0.046,
        y = Math.sin(a) * 0.046;
      const hole = tube(drum, 0.018, 0.165, "#172329", x, y, -0.002);
      metalize(hole, "#27373f");
      const cartridge = tube(drum, 0.014, 0.11, brass, x, y, 0.03);
      metalize(cartridge, brass);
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
    g.userData.cylinderPivot = pivot;
    g.userData.drum = drum;
    g.userData.hammer = hammer;
  }
  g.userData.weapon = w;
  return g;
}
export function dispose(group) {
  group.traverse((m) => {
    m.geometry?.dispose();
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
  let model = null,
    id = "",
    kick = 0,
    kickVelocity = 0,
    inspectAt = -Infinity,
    flashUntil = 0,
    abilityAt = -Infinity,
    abilityKind = "",
    lastReload = 0,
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
    fire() {
      kickVelocity += 1.8;
      flashUntil = performance.now() + 45;
      inspectAt = -Infinity;
    },
    inspect() {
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
      } = {},
    ) {
      if (!self?.hp) return;
      camera.aspect = innerWidth / innerHeight;
      camera.updateProjectionMatrix();
      const item = self.inventory?.[self.slot];
      if (!item) return;
      const w = weaponById(item.id);
      if (id !== w.id) {
        if (model) {
          weaponRoot.remove(model);
          dispose(model);
        }
        model = weaponModel(w.id);
        weaponRoot.add(model);
        id = w.id;
        transition = 1;
        weaponRoot.position.set(0.24, -0.6, -0.8);
        inspectAt = -Infinity;
      }
      transition = Math.max(0, transition - dt * 5);
      const real = performance.now(),
        inspect = clamp01((real - inspectAt) / 1800),
        inspectPose =
          inspect > 0 && inspect < 1 && !aim && !item.reloading
            ? Math.sin(inspect * Math.PI)
            : 0,
        reload = item.reloading
          ? clamp01(1 - (item.reloading - now) / w.reload)
          : 0,
        reloadPose = Math.sin(reload * Math.PI),
        t = 1 - Math.exp(-14 * dt),
        abilityAge = (real - abilityAt) / 1000;
      kickVelocity += (-kick * 125 - kickVelocity * 18) * dt;
      kick += kickVelocity * dt;
      const sprint = self.sprinting && !aim,
        slide = self.sliding,
        bob =
          moving && !aim
            ? Math.sin(time * 9) * 0.004
            : Math.sin(time * 1.6) * 0.001;
      const px = aim ? 0 : w.id === "rpg" ? 0.31 : 0.24,
        py = aim ? -0.105 : w.id === "rpg" ? -0.3 : -0.25,
        pz = w.id === "rpg" ? -0.82 : -0.76;
      weaponRoot.position.set(
        smooth(weaponRoot.position.x, px - inspectPose * 0.12, t),
        smooth(
          weaponRoot.position.y,
          py - reloadPose * 0.16 - transition * 0.18 - (sprint ? 0.1 : 0) + bob,
          t,
        ),
        smooth(weaponRoot.position.z, pz + kick * 0.6, t),
      );
      weaponRoot.rotation.set(
        -kick * 0.75 + reloadPose * 0.35 + (sprint ? 0.32 : 0),
        inspectPose * 0.75,
        -inspectPose * 0.45 - reloadPose * 0.28 + (slide ? 0.12 : 0),
      );
      model.scale.setScalar(w.id === "rpg" ? 0.82 : 0.95);
      if (model.userData.cylinderPivot) {
        model.userData.cylinderPivot.rotation.z =
          reload > 0.13 && reload < 0.87
            ? Math.sin(((reload - 0.13) / 0.74) * Math.PI) * 1.05
            : 0;
        model.userData.drum.rotation.z =
          (-self.shotSerial * Math.PI) / 3 + (reload ? reload * 18 : 0);
        model.userData.hammer.rotation.x = kick * 5;
      }
      if (model.userData.warhead)
        model.userData.warhead.visible = !!item.ammo || reload > 0.68;
      const throwPose =
        abilityAge >= 0 && abilityAge < 0.55
          ? Math.sin((abilityAge / 0.55) * Math.PI)
          : 0;
      right.position
        .copy(weaponRoot.position)
        .add(new T.Vector3(w.id === "rpg" ? 0.015 : 0, -0.165, 0.07));
      right.rotation.set(-0.1, -0.05, -0.1);
      left.position.set(
        aim ? -0.08 : 0.12 - reloadPose * 0.2,
        -0.37 + reloadPose * 0.12 + throwPose * 0.2,
        -0.95 + reloadPose * 0.3,
      );
      left.rotation.set(-0.25 - throwPose * 0.6, 0.3, reloadPose * 0.8);
      if (w.id === "rpg") {
        left.position.set(
          0.17 - reloadPose * 0.3,
          -0.35 + reloadPose * 0.12,
          -1.12 + reloadPose * 0.55,
        );
        feedRocket.visible = reload > 0.28 && reload < 0.76;
        feedRocket.position.set(
          -0.17 + reload * 0.55,
          -0.38 + reload * 0.18,
          -1.1 + reload * 0.2,
        );
        feedRocket.rotation.x = -Math.PI / 2;
      } else feedRocket.visible = false;
      arm(sleeves[0], left.position, new T.Vector3(-0.13, -0.78, -0.13));
      arm(sleeves[1], right.position, new T.Vector3(0.48, -0.77, -0.09));
      flashMesh.visible = real < flashUntil;
      flashMesh.position
        .copy(weaponRoot.position)
        .add(new T.Vector3(0, 0.04, w.id === "rpg" ? -0.75 : -0.6));
      flashMesh.scale.setScalar(w.id === "rpg" ? 1.7 : 1);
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
