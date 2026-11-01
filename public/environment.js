import { mergeGeometries } from "/vendor/utils/BufferGeometryUtils.js";
import * as T from "three";
// Authored room dressing shares the same building footprints as server collision.
function texture(type) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const x = c.getContext("2d");
  x.fillStyle =
    type === "wood" ? "#756654" : type === "concrete" ? "#727b79" : "#555943";
  x.fillRect(0, 0, 256, 256);
  let seed = 173;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 6000; i++) {
    x.fillStyle = i % 2 ? "#0000000e" : "#ffffff0c";
    x.fillRect(
      random() * 256,
      random() * 256,
      type === "wood" ? random() * 38 + 1 : random() * 3 + 1,
      1,
    );
  }
  if (type === "wood")
    for (let i = 0; i < 8; i++) {
      x.fillStyle = "#241f1c66";
      x.fillRect(0, i * 32, 256, 1);
      x.fillRect((i % 2) * 128, i * 32, 1, 32);
    }
  else if (type === "concrete") {
    x.strokeStyle = "#252f2b40";
    x.lineWidth = 1;
    for (let i = 0; i < 6; i++) {
      x.beginPath();
      x.moveTo(random() * 256, 0);
      x.lineTo(random() * 256, 100);
      x.lineTo(random() * 256, 256);
      x.stroke();
    }
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(type === "wood" ? 3 : 2, 3);
  return t;
}
export function dressEnvironment(a) {
  const root = a.mapRoot,
    w = a.world,
    forest = w.id === "pinewatch",
    wood = texture("wood"),
    concrete = texture("concrete");
  a.scene.background.setHex(forest ? 0x283a3a : 0x30383c);
  a.scene.fog.color.copy(a.scene.background);
  a.scene.fog.near = 16;
  a.scene.fog.far = forest ? 62 : 72;
  a.ambient.intensity = 1.5;
  a.moon.intensity = 2.1;
  const B = (x, y, z, sx, sy, sz, color, extra = {}) =>
    a.box(root, x, y, z, sx, sy, sz, color, extra);
  // Worn tracks connect the rooms and break up the uninterrupted baseplate.
  const path = (x1, z1, x2, z2, width) => {
    const d = Math.hypot(x2 - x1, z2 - z1),
      m = B(
        (x1 + x2) / 2,
        0.015,
        (z1 + z2) / 2,
        width,
        0.025,
        d,
        forest ? 0x797360 : 0x737b78,
      );
    m.rotation.y = Math.atan2(x2 - x1, z2 - z1);
    m.material.map = concrete.clone();
    m.material.map.repeat.set(width, d);
    m.material.roughness = 1;
  };
  path(0, 29, 0, -27, forest ? 2.4 : 4);
  path(-27, -15, 23, 15, forest ? 2.2 : 3);
  path(-25, 18, 23, -18, 3);
  if (!forest) {
    for (let z = -24; z < 27; z += 4) B(-8, 0.04, z, 0.12, 0.02, 1.7, 0xc4b182);
    for (let z = -24; z < 27; z += 4) B(9, 0.04, z, 0.12, 0.02, 1.7, 0xc4b182);
  }
  // Real perimeter and distant silhouettes close off the horizon.
  for (const sign of [-1, 1]) {
    B(
      sign * (w.width / 2 + 0.3),
      1.3,
      0,
      0.3,
      2.6,
      w.depth + 1,
      forest ? 0x4d594d : 0x596263,
    );
    B(
      0,
      1.3,
      sign * (w.depth / 2 + 0.3),
      w.width + 1,
      2.6,
      0.3,
      forest ? 0x4d594d : 0x596263,
    );
  }
  for (const wall of root.children) {
    if (
      wall.isMesh &&
      wall.geometry?.type === "BoxGeometry" &&
      wall.scale.y === 1 &&
      wall.geometry.parameters.height > 2.5
    ) {
      wall.material.map = forest ? wood.clone() : concrete.clone();
      wall.material.needsUpdate = true;
    }
  }
  for (const b of w.buildings) {
    const industrial = b.industrial,
      floor = B(b.x, 0.065, b.z, b.w - 0.4, 0.05, b.d - 0.4, 0xaaa99b);
    floor.material.map = industrial ? concrete.clone() : wood.clone();
    // Ceiling, beams and warm room lighting; third-person camera collides with ceilings.
    B(
      b.x,
      b.h + 0.05,
      b.z,
      b.w + 0.2,
      0.15,
      b.d + 0.2,
      industrial ? 0x404c50 : 0x414b40,
    );
    for (let z = b.z - b.d / 2 + 1; z < b.z + b.d / 2; z += 3.2)
      B(b.x, b.h - 0.12, z, b.w, 0.15, 0.14, industrial ? 0x3d494b : 0x514331);
    for (const sign of [-1, 1]) {
      const x = b.x + sign * 2.3;
      B(x, b.h - 0.2, b.z, 1.15, 0.08, 0.3, 0xe1cf9f, {
        emissive: 0xffd5a1,
        emissiveIntensity: 2,
      });
      const light = new T.PointLight(
        industrial ? 0xb9d7d6 : 0xffd2a3,
        24,
        12,
        1.6,
      );
      light.position.set(x, b.h - 0.4, b.z);
      a.scene.add(light);
      a.lamps.push(light);
    }
    // Desks, folding chairs, lockers and storage. Furniture positions are collision-backed.
    const x = b.x - b.w / 2 + 2,
      z = b.z + 1.5;
    B(x, 0.8, z, 2, 0.12, 0.85, 0x8a7457);
    for (const dx of [-0.8, 0.8])
      for (const dz of [-0.3, 0.3])
        B(x + dx, 0.4, z + dz, 0.07, 0.75, 0.07, 0x3c4444);
    B(x, 1.18, z - 0.12, 0.8, 0.52, 0.08, 0x2c3638);
    B(x, 1.18, z - 0.17, 0.7, 0.4, 0.02, 0x78a6a2, {
      emissive: 0x548b86,
      emissiveIntensity: 0.7,
    });
    B(x, 0.88, z + 0.2, 0.65, 0.035, 0.23, 0x454e4d);
    B(x, 0.45, z + 1.1, 0.55, 0.1, 0.55, 0x616858);
    B(x, 0.83, z + 1.35, 0.55, 0.65, 0.07, 0x616858);
    for (const dx of [-0.22, 0.22])
      for (const dz of [-0.22, 0.22])
        B(x + dx, 0.22, z + 1.1 + dz, 0.05, 0.44, 0.05, 0x343e3d);
    for (let i = 0; i < 3; i++) {
      const lx = b.x + b.w / 2 - 1,
        lz = b.z - b.d / 2 + 2 + i * 0.68;
      B(lx, 1, lz, 0.75, 2, 0.62, 0x5d716d);
      B(lx - 0.39, 1, lz, 0.025, 1.9, 0.52, 0x77857c);
      B(lx - 0.42, 1.1, lz + 0.17, 0.045, 0.17, 0.04, 0xb1b5aa);
      for (let j = 0; j < 3; j++)
        B(lx - 0.42, 1.55 + j * 0.08, lz, 0.03, 0.025, 0.3, 0x273f3b);
    }
    for (let i = 0; i < 5; i++) {
      const paper = B(
        x + (i % 3) * 0.32 - 0.35,
        0.872,
        z + 0.12 + (i % 2) * 0.15,
        0.21,
        0.004,
        0.28,
        0xc9c5aa,
      );
      paper.rotation.y = i * 0.4;
    }
    const notice = B(
      b.x + b.w / 2 - 0.22,
      1.65,
      b.z + 2,
      0.025,
      1.2,
      1.5,
      0x8b7459,
    );
    for (let i = 0; i < 4; i++)
      B(
        b.x + b.w / 2 - 0.24,
        1.4 + (i % 2) * 0.4,
        b.z + 1.6 + Math.floor(i / 2) * 0.5,
        0.012,
        0.28,
        0.32,
        i % 2 ? 0xc9c2a4 : 0xadbbad,
      );
    // Door jambs, threshold strips, and weathered trim.
    for (const sz of [-1, 1]) {
      for (const sx of [-1, 1])
        B(b.x + sx * 1.3, 1.4, b.z + (sz * b.d) / 2, 0.13, 2.8, 0.3, 0x3f4943);
      B(b.x, 2.8, b.z + (sz * b.d) / 2, 2.75, 0.15, 0.3, 0x3f4943);
      B(b.x, 0.08, b.z + (sz * b.d) / 2, 2.6, 0.05, 0.5, 0x6f725f);
    }
  }
  // Generators gain physical controls, monitors, cables, and an accessible keyboard.
  for (const g of w.generators) {
    a.tasks.get(g.id).m.visible = false;
    B(g.x, 0.58, g.z, 1.2, 1.16, 0.8, 0x354540, { metalness: 0.35 });
    B(g.x, 0.12, g.z, 1.35, 0.18, 0.95, 0x263431);
    for (let i = 0; i < 5; i++)
      B(g.x - 0.62, 0.28 + i * 0.12, g.z, 0.025, 0.035, 0.48, 0x142321);

    B(g.x, 0.95, g.z + 0.55, 1.08, 0.75, 0.25, 0x384b4a);
    const screen = B(g.x, 1.08, g.z + 0.69, 0.8, 0.38, 0.025, 0x77a8a1, {
      emissive: 0x568d81,
      emissiveIntensity: 1.1,
    });
    const panel = document.createElement("canvas");
    panel.width = 512;
    panel.height = 256;
    const ctx = panel.getContext("2d");
    ctx.fillStyle = "#101e23";
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = "#8eccc0";
    ctx.font = "20px monospace";
    ctx.fillText("POWER CONTROL / " + g.id.toUpperCase(), 24, 36);
    ctx.fillStyle = "#5e8b82";
    ctx.font = "14px monospace";
    ctx.fillText("LOCAL ACCESS     STATUS LINK", 24, 64);
    for (let line = 0; line < 4; line++) {
      ctx.fillStyle = "#263d3b";
      ctx.fillRect(24, 94 + line * 32, 460, 12);
      ctx.fillStyle = "#73a79c";
      ctx.fillRect(24, 94 + line * 32, 80 + line * 75, 12);
    }
    const display = new T.CanvasTexture(panel);
    display.colorSpace = T.SRGBColorSpace;
    screen.material.dispose();
    screen.material = new T.MeshBasicMaterial({
      map: display,
      color: 0xffffff,
    });
    B(g.x, 0.63, g.z + 0.86, 1.04, 0.08, 0.43, 0x3e4e4a);
    const geo = new T.BoxGeometry(0.07, 0.025, 0.055),
      mat = a.mat(0xabb4a1),
      keys = new T.InstancedMesh(geo, mat, 36),
      matrix = new T.Matrix4();
    for (let i = 0; i < 36; i++) {
      matrix.makeTranslation(
        g.x - 0.4 + (i % 12) * 0.073,
        0.69,
        g.z + 0.73 + Math.floor(i / 12) * 0.09,
      );
      keys.setMatrixAt(i, matrix);
    }
    root.add(keys);
    const cable = new T.CatmullRomCurve3([
        new T.Vector3(g.x - 0.5, 0.5, g.z),
        new T.Vector3(g.x - 1, 0.08, g.z - 0.4),
        new T.Vector3(g.x - 1.3, 0.05, g.z - 1.8),
      ]),
      tube = new T.Mesh(
        new T.TubeGeometry(cable, 12, 0.035, 5, false),
        a.mat(0x1c2728),
      );
    root.add(tube);
    const marker = a.label("!  LOUD NOISE", 2.3, "#ff9a77");
    marker.position.set(g.x, 3.4, g.z);
    marker.visible = false;
    marker.material.depthTest = false;
    marker.renderOrder = 20;
    root.add(marker);
    a.tasks.get(g.id).alert = marker;
    screen.userData.live = true;
    a.tasks.get(g.id).screen = screen;
  }
  // Ground cover uses one draw call, with a clear margin around traversable paths.
  if (forest) {
    const blades = new T.InstancedMesh(
        new T.ConeGeometry(0.11, 0.42, 3),
        a.mat(0x71816a),
        650,
      ),
      matrix = new T.Matrix4();
    for (let i = 0; i < 650; i++) {
      const x = Math.sin(i * 78.31) * 36,
        z = Math.cos(i * 13.17) * 31;
      const inside = w.buildings.some(
        (b) =>
          Math.abs(x - b.x) < b.w / 2 + 0.5 &&
          Math.abs(z - b.z) < b.d / 2 + 0.5,
      );
      matrix.compose(
        new T.Vector3(x, inside || Math.abs(x) < 3 ? -5 : 0.18, z),
        new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), i),
        new T.Vector3(1, 1 + (i % 3) * 0.4, 1),
      );
      blades.setMatrixAt(i, matrix);
    }
    root.add(blades);
  }
}

// Merge only fixed, locally built boxes. Animated pallets and live controls stay independent.
export function batchEnvironment(a) {
  const groups = new Map();
  a.mapRoot.updateMatrixWorld(true);
  for (const o of [...a.mapRoot.children]) {
    if (
      !o.isMesh ||
      o.isInstancedMesh ||
      o.userData.live ||
      o.geometry?.type !== "BoxGeometry"
    )
      continue;
    const m = o.material,
      key = [
        m.color.getHex(),
        m.roughness,
        m.metalness,
        m.emissive?.getHex(),
        m.emissiveIntensity,
        m.map?.source.uuid,
        m.map?.repeat.x,
        m.map?.repeat.y,
      ].join("|");
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(o);
  }
  for (const objects of groups.values()) {
    if (objects.length < 2) continue;
    const geometry = mergeGeometries(
        objects.map((o) => o.geometry.clone().applyMatrix4(o.matrixWorld)),
        false,
      ),
      material = objects[0].material.clone(),
      mesh = new T.Mesh(geometry, material);
    mesh.castShadow = objects.some((o) => o.castShadow);
    mesh.receiveShadow = true;
    a.mapRoot.add(mesh);
    for (const o of objects) {
      o.removeFromParent();
      o.geometry.dispose();
      o.material.dispose();
    }
  }
}
