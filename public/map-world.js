import { worldAsset } from "./viewmodel.js";
import * as T from "three";
import { MAPS } from "./maps.js";
export function createMapWorld(scene) {
  const root = new T.Group();
  scene.add(root);
  const cache = new Map();
  function label(g, text, x, z, color) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#162027";
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = color;
    ctx.lineWidth = 12;
    ctx.strokeRect(8, 8, 240, 240);
    ctx.fillStyle = color;
    ctx.font = "bold 160px Arial";
    ctx.textAlign = "center";
    ctx.fillText(text, 128, 184);
    const m = new T.Mesh(
      new T.PlaneGeometry(4, 4),
      new T.MeshStandardMaterial({
        map: new T.CanvasTexture(c),
        side: T.DoubleSide,
      }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.025, z);
    g.add(m);
  }
  function sign(group, text, x, y, z, width = 5, turn = 0) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 128;
    const c = canvas.getContext("2d");
    c.fillStyle = "#1b303b";
    c.fillRect(0, 0, 512, 128);
    c.fillStyle = "#d5be7d";
    c.fillRect(0, 116, 512, 12);
    c.font = "bold 42px Arial";
    c.textAlign = "center";
    c.fillStyle = "#eef0e9";
    c.fillText(text, 256, 80, 490);
    const mesh = new T.Mesh(
      new T.PlaneGeometry(width, width / 4),
      new T.MeshStandardMaterial({
        map: new T.CanvasTexture(canvas),
        side: T.DoubleSide,
      }),
    );
    mesh.position.set(x, y, z);
    mesh.rotation.y = turn;
    group.add(mesh);
  }
  function surface(desert = false) {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#b1b0a9";
    ctx.fillRect(0, 0, 256, 256);
    let seed = 87;
    for (let i = 0; i < 4000; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const x = seed % 256;
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const y = seed % 256;
      ctx.fillStyle = i % 2 ? "#aaa9a1" : "#bab9b1";
      ctx.fillRect(x, y, 1, 1);
    }
    ctx.strokeStyle = "#93948e";
    ctx.lineWidth = 1;
    for (let y = 0; y < 256; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
      for (let x = ((y / 32) % 2) * 32; x < 256; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 32);
        ctx.stroke();
      }
    }
    if (desert) {
      ctx.fillStyle = "#c5b28eaa";
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = "#65543e44";
      ctx.lineWidth = 1;
      for (let i = 0; i < 10; i++) {
        const x = (i * 37) % 256,
          y = (i * 73) % 256;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 5, y + 18);
        ctx.lineTo(x - 3, y + 27);
        ctx.stroke();
      }
    }
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(3, 2);
    return t;
  }
  function build(id) {
    const info = MAPS[id],
      g = new T.Group();
    const material = new T.MeshStandardMaterial({
        color: info.color,
        roughness: 0.85,
        map: surface(id === "desert"),
      }),
      trim = new T.MeshStandardMaterial({
        color: 0x28343b,
        metalness: 0.6,
        roughness: 0.5,
      }),
      window = new T.MeshStandardMaterial({
        color: 0x8acbd4,
        emissive: 0x33505b,
        emissiveIntensity: 0.5,
      });
    const cube = new T.BoxGeometry(1, 1, 1);
    const box = (w, h, d, x, y, z, mat) => {
      const m = new T.Mesh(cube, mat);
      m.scale.set(w, h, d);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
      return m;
    };
    const surfaces = new Map();
    for (const b of info.boxes) {
      const styleKey =
        (b.style || "wall") + (b.style === "container" ? (b.x + b.z) % 3 : "");
      if (!surfaces.has(styleKey)) surfaces.set(styleKey, material.clone());
      const mat = surfaces.get(styleKey);
      if (b.style === "container")
        mat.color.setHex((b.x + b.z) % 3 ? 0x647c86 : 0x8b6751);
      if (b.style === "crate") mat.color.setHex(0x8e7755);
      if (b.style === "truck") {
        const truck = worldAsset("truck");
        truck.position.set(b.x, 0, b.z);
        truck.traverse((o) => {
          if (o.isMesh) o.castShadow = o.receiveShadow = true;
        });
        g.add(truck);
        continue;
      }
      box(
        b.w,
        b.h - (b.base || 0),
        b.d,
        b.x,
        (b.h + (b.base || 0)) / 2,
        b.z,
        mat,
      );
      box(b.w + 0.04, 0.12, b.d + 0.04, b.x, b.h, b.z, trim);
      if (b.style === "container") {
        for (let n = -b.d / 2 + 0.35; n < b.d / 2; n += 0.55) {
          box(0.07, b.h, 0.07, b.x - b.w / 2 - 0.03, b.h / 2, b.z + n, trim);
          box(0.07, b.h, 0.07, b.x + b.w / 2 + 0.03, b.h / 2, b.z + n, trim);
        }
      }
      if (b.style === "building") {
        for (let x = -b.w / 2 + 1; x < b.w / 2; x += 2) {
          box(
            0.8,
            0.95,
            0.035,
            b.x + x,
            b.h - 1.8,
            b.z + b.d / 2 + 0.025,
            window,
          );
          box(
            0.8,
            0.95,
            0.035,
            b.x + x,
            b.h - 1.8,
            b.z - b.d / 2 - 0.025,
            window,
          );
        }
        for (let z = -b.d / 2 + 1; z < b.d / 2; z += 2)
          if (!b.base)
            for (const side of [-1, 1]) {
              box(
                0.035,
                1,
                0.8,
                b.x + side * (b.w / 2 + 0.04),
                b.h - 1.8,
                b.z + z,
                window,
              );
              box(
                0.15,
                0.12,
                1,
                b.x + side * (b.w / 2 + 0.08),
                b.h - 2.35,
                b.z + z,
                trim,
              );
            }
        if (!b.base) box(b.w + 0.08, 0.35, b.d + 0.08, b.x, 0.18, b.z, trim);
        for (const x of [-1, 1])
          for (const z of [-1, 1])
            box(
              0.17,
              b.h,
              0.17,
              b.x + (x * b.w) / 2,
              b.h / 2,
              b.z + (z * b.d) / 2,
              trim,
            );
        if (!b.base)
          for (const side of [-1, 1]) {
            box(
              1.1,
              2.15,
              0.08,
              b.x,
              1.08,
              b.z + side * (b.d / 2 + 0.05),
              trim,
            );
            box(1.6, 0.12, 0.65, b.x, 2.4, b.z + side * (b.d / 2 + 0.2), trim);
          }
        box(1.3, 0.8, 1.5, b.x + 1, b.h + 0.4, b.z, trim);
        box(b.w + 0.6, 0.25, b.d + 0.6, b.x, b.h + 0.12, b.z, trim);
      }
      if (b.style === "turbine" || b.style === "machine") {
        for (let n = 0; n < 3; n++)
          box(b.w + 0.1, 0.12, b.d + 0.1, b.x, 0.6 + n * 0.6, b.z, trim);
      }
    }
    for (const b of info.boxes.filter((b) => b.style === "crate").slice(0, 3)) {
      const c = worldAsset("gun-case");
      c.position.set(b.x, b.h + 0.26, b.z);
      g.add(c);
    }
    for (let team = 0; team < 2; team++) {
      const [x, z] = info.spawns[team];
      label(g, team ? "R" : "B", x, z, team ? "#e89383" : "#8ccde7");
    }
    info.sites.forEach(([x, z], i) => label(g, i ? "B" : "A", x, z, "#e7c970"));
    // Road markings and service lights make lanes readable without hiding collision geometry.
    for (let z = -28; z <= 28; z += 7)
      for (const x of [-33, 33]) {
        box(0.12, 0.015, 2, x, 0.01, z, trim);
        box(0.15, 4, 0.15, x, 2, z, trim);
        const lamp = box(0.8, 0.08, 0.25, x, 4, z, window);
        lamp.material = window;
      }
    if (id === "desert") {
      trim.color.setHex(0x6c5844);
      window.color.setHex(0x49595a);
      window.emissiveIntensity = 0.05;
      const paving = new T.MeshStandardMaterial({
        color: 0xa99b80,
        roughness: 1,
        map: surface(false),
      });
      for (const [x, z, w, d] of [
        [0, 0, 8, 58],
        [28, 0, 7, 44],
        [-26, 7, 8, 28],
        [13, -20, 15, 8],
      ])
        box(w, 0.016, d, x, 0.006, z, paving);
      const archMaterial = new T.MeshStandardMaterial({
        color: 0xddd0ac,
        roughness: 0.95,
      });
      function arch(x, z, width, turn = 0) {
        const shape = new T.Shape();
        const r = width / 2;
        shape.moveTo(-r - 0.4, 2.8);
        shape.lineTo(-r - 0.4, r + 3.2);
        shape.lineTo(r + 0.4, r + 3.2);
        shape.lineTo(r + 0.4, 2.8);
        shape.lineTo(r, 2.8);
        shape.absarc(0, 2.8, r, 0, Math.PI, false);
        shape.lineTo(-r - 0.4, 2.8);
        const mesh = new T.Mesh(
          new T.ExtrudeGeometry(shape, {
            depth: 0.55,
            bevelEnabled: false,
            curveSegments: 16,
          }),
          archMaterial,
        );
        mesh.position.set(x, 0, z);
        mesh.rotation.y = turn;
        mesh.castShadow = mesh.receiveShadow = true;
        g.add(mesh);
      }
      arch(0, -6, 3.1);
      arch(-25, 18, 7);
      arch(26, 19, 5);
      // Distant roofline details stay outside the arena collision boundary.
      for (const [x, z] of [
        [-41, -18],
        [42, 20],
        [-39, 28],
      ]) {
        const dome = new T.Mesh(
          new T.SphereGeometry(3, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2),
          archMaterial,
        );
        dome.position.set(x, 7, z);
        g.add(dome);
        box(7, 7, 7, x, 3.5, z, material);
      }
      const timber = new T.MeshStandardMaterial({
        color: 0x67503a,
        roughness: 0.9,
      });
      const terracotta = new T.MeshStandardMaterial({
        color: 0x976c49,
        roughness: 1,
      });
      for (const b of info.boxes.filter((b) => b.style === "door")) {
        for (let z = -b.d / 2 + 0.25; z < b.d / 2; z += 0.4)
          box(b.w + 0.035, 3.8, 0.12, b.x, 1.9, b.z + z, timber);
        for (const y of [0.6, 2.8])
          box(b.w + 0.08, 0.12, b.d, b.x, y, b.z, trim);
      }
      for (const b of info.boxes.filter((b) => b.style === "building")) {
        box(b.w + 0.25, 0.25, b.d + 0.25, b.x, b.h - 0.3, b.z, terracotta);
        for (let x = -b.w / 2 + 1.4; x < b.w / 2; x += 2.5)
          for (const side of [-1, 1]) {
            box(
              1.05,
              1.6,
              0.12,
              b.x + x,
              b.h - 2,
              b.z + side * (b.d / 2 + 0.09),
              timber,
            );
            for (let y = 0; y < 4; y++)
              box(
                1.1,
                0.07,
                0.16,
                b.x + x,
                b.h - 2.6 + y * 0.35,
                b.z + side * (b.d / 2 + 0.12),
                trim,
              );
          }
        // Roof water tanks, clay coping and drainpipes establish a desert town silhouette.
        box(
          0.12,
          b.h,
          0.12,
          b.x - b.w / 2 - 0.1,
          b.h / 2,
          b.z + b.d / 2 - 0.2,
          trim,
        );
        const tank = new T.Mesh(
          new T.CylinderGeometry(0.65, 0.65, 1.3, 12),
          timber,
        );
        tank.position.set(b.x + 1, b.h + 0.8, b.z);
        tank.castShadow = true;
        g.add(tank);
      }
      sign(g, "A  →  LONG", 23, 3.3, 21.43, 6);
      sign(g, "←  B  TUNNELS", -14, 3.1, 27.56, 7);
      sign(g, "MID  ·  SHORT  →", 4, 3.2, 16.93, 6);
      for (const x of [-33, 33]) {
        const wire = new T.Line(
          new T.BufferGeometry().setFromPoints([
            new T.Vector3(x, 6, -30),
            new T.Vector3(x, 5, 0),
            new T.Vector3(x, 6, 30),
          ]),
          new T.LineBasicMaterial({ color: 0x34312c }),
        );
        g.add(wire);
      }
    }
    if (id === "depot") {
      sign(g, "A  ←  WAREHOUSE  →  B", 0, 3.8, 4.81, 8);
      sign(g, "B  ←  WAREHOUSE  →  A", 0, 3.8, -4.81, 8, Math.PI);
      for (const z of [-2, 2]) box(12, 0.15, 0.15, 0, 4.65, z, trim);
    }
    if (id === "courtyard") sign(g, "COVERED ARCADE", 7, 3.6, 16.03, 7);
    if (id === "foundry") {
      sign(g, "TURBINE HALL", 0, 3.7, -21.4, 7);
      for (const x of [-13, 13])
        for (const z of [-6.2, 6.2]) {
          box(0.3, 0.3, 4.6, x, 3.35, z, window);
        }
    }
    for (let i = 0; i < 2; i++) {
      const [x, z] = info.sites[i];
      sign(g, (i ? "B" : "A") + " · BOMB SITE", x, 2.1, z - 4, 4);
    }
    // Batch decorative boxes to keep the detailed maps inexpensive to render.
    const batches = new Map();
    for (const mesh of [...g.children])
      if (mesh.geometry === cube) {
        mesh.updateMatrix();
        if (!batches.has(mesh.material)) batches.set(mesh.material, []);
        batches.get(mesh.material).push(mesh.matrix.clone());
        g.remove(mesh);
      }
    for (const [mat, matrices] of batches) {
      const mesh = new T.InstancedMesh(cube, mat, matrices.length);
      matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
      mesh.castShadow = mesh.receiveShadow = true;
      g.add(mesh);
    }
    cache.set(id, g);
    root.add(g);
    return g;
  }
  return {
    root,
    set(id, destroyed = false) {
      for (const g of cache.values()) g.visible = false;
      if (id !== "training") {
        const g = cache.get(id) || build(id);
        g.visible = !destroyed;
      }
    },
  };
}

export function addRangeEquipment(group) {
  const bench = new T.Mesh(
    new T.BoxGeometry(4, 1, 1.2),
    new T.MeshStandardMaterial({ color: 0x334149 }),
  );
  bench.position.set(-22, 0.5, 0);
  bench.castShadow = bench.receiveShadow = true;
  group.add(bench);
  for (const [id, x, z, scale] of [
    ["gun-case-weapons", -23, 0, 0.8],
    ["range-grenade", -21.5, 0, 1],
    ["ammo-rifle", -21.15, 0.2, 1],
    ["ammo-pistol", -21.1, -0.2, 1],
  ]) {
    const item = worldAsset(id);
    item.scale.setScalar(scale);
    const bounds = new T.Box3().setFromObject(item);
    item.position.set(x, 1.01 - bounds.min.y, z);
    group.add(item);
  }
}
