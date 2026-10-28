import { spring, clamp01, ease } from "./animation.js";
import { createEffects } from "./effects.js";
import { batchStatic } from "./batching.js";
import { sampleMotion } from "./motion.js";
import {
  createSoldier,
  animateSoldier,
  soldierFire,
  createBullet,
  advanceBullet,
} from "./combat.js";
import { createRagdoll, stepRagdoll, RAGDOLL_BONES } from "./ragdoll.js";
import { canSpectate } from "./spectator.js";
import * as T from "/vendor/three.js";
import { createMap } from "./maps.js";
import {
  TEAM_COLORS,
  RESPAWN_DELAY,
  combatAppearance,
  weaponById,
  groundAt,
} from "./shared.js";
import {
  mesh,
  box,
  ball,
  tube,
  material,
  textSprite,
  worldWeaponModel,
  bananaModel,
  dispose,
  createViewmodel,
} from "./viewmodels.js";
export function createRenderer(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  let pixelRatio = Math.min(devicePixelRatio, 1.5),
    frameAverage = 16.7,
    qualityClock = 0;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(78, innerWidth / innerHeight, 0.07, 230);
  camera.rotation.order = "YXZ";
  scene.background = new T.Color("#b7d0d6");
  scene.fog = new T.Fog("#bfd4d6", 80, 185);
  const hemi = new T.HemisphereLight("#d2dce7", "#434d52", 1.55);
  scene.add(hemi);
  const sun = new T.DirectionalLight("#fff0d2", 3.1);
  sun.position.set(-35, 65, 30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -65,
    right: 65,
    top: 60,
    bottom: -60,
    near: 1,
    far: 160,
  });
  sun.shadow.bias = -0.0004;
  scene.add(sun);
  let map = null,
    mapKey = "",
    world = new T.Group();
  scene.add(world);
  const models = new Map(),
    shots = new Map(),
    items = new Map(),
    coins = new Map(),
    zones = new Map(),
    effects = [],
    bullets = [],
    bodies = new Map(),
    view = createViewmodel(renderer);
  scene.environment = view.environment;
  const particles = createEffects(scene);
  let selfId = null,
    observedId = null,
    observedShot = 0,
    adsBlend = 0,
    cameraLand = 0,
    cameraLandVelocity = 0,
    lastGrounded = true,
    lastVy = 0,
    cameraSerial = null,
    strafeBank = 0,
    sprintFov = 0;
  const reduceCameraMotion = matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  const effectMaterial = (color) =>
    new T.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
  function floor() {
    const m = mesh(world, new T.PlaneGeometry(104, 92), map.ground);
    m.rotation.x = -Math.PI / 2;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#a2a4a2";
    ctx.fillRect(0, 0, 128, 128);
    let seed = 17;
    for (let i = 0; i < 1600; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const v = 125 + (seed % 60);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(seed % 128, (seed >>> 8) % 128, 1 + (seed % 3), 1);
    }
    ctx.strokeStyle = "#777b7b";
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, 127, 127);
    const tex = new T.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(26, 23);
    tex.colorSpace = T.SRGBColorSpace;
    m.material = m.material.clone();
    m.material.map = tex;
    m.material.userData.owned = true;
    m.material.roughness = 0.85;
    m.receiveShadow = true;
    for (const side of [-1, 1]) {
      const circle = mesh(
        world,
        new T.CircleGeometry(7, 40),
        TEAM_COLORS[side < 0 ? "red" : "blue"],
        side * 44,
        0.015,
        0,
      );
      circle.rotation.x = -Math.PI / 2;
      circle.material = new T.MeshBasicMaterial({
        color: TEAM_COLORS[side < 0 ? "red" : "blue"],
        transparent: true,
        opacity: 0.19,
        depthWrite: false,
      });
    }
    const grid = new T.GridHelper(104, 26, "#d6ded6", "#d6ded6");
    grid.position.y = 0.018;
    grid.material.transparent = true;
    grid.material.opacity = 0.045;
    world.add(grid);
    for (const side of [-1, 1]) {
      const sign = textSprite(
        side < 0 ? "RED BASE" : "BLUE BASE",
        TEAM_COLORS[side < 0 ? "red" : "blue"],
        10,
      );
      sign.position.set(side * 49, 5, 0);
      world.add(sign);
    }
  }
  function plasterTexture(w = 4, h = 4) {
    // Per-wall repeat uses world-scale UVs; a shared canvas keeps masonry detail inexpensive.
    if (!createRenderer.plaster) {
      const c = document.createElement("canvas");
      c.width = c.height = 128;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#d8d5ce";
      ctx.fillRect(0, 0, 128, 128);
      let seed = 81;
      for (let i = 0; i < 2200; i++) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const v = 174 + (seed % 60);
        ctx.fillStyle = `rgba(${v},${v},${v},.3)`;
        ctx.fillRect(seed % 128, (seed >>> 9) % 128, 1, 1);
      }
      ctx.strokeStyle = "#b9b6af";
      ctx.lineWidth = 0.6;
      for (let y = 0; y < 128; y += 24) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(128, y);
        ctx.stroke();
        for (let x = y % 48 ? 24 : 0; x < 128; x += 48) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + 24);
          ctx.stroke();
        }
      }
      createRenderer.plaster = c;
    }
    const tex = new T.CanvasTexture(createRenderer.plaster);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.colorSpace = T.SRGBColorSpace;
    tex.repeat.set(w / 4, h / 4);
    return tex;
  }
  const blocks = new Map();
  function block(b) {
    const g = new T.Group();
    g.position.set(b.x, (b.y ?? b.h / 2) - b.h / 2, b.z);
    world.add(g);
    let color =
      b.color ||
      {
        pallet: "#947e65",
        barrier: "#a2aba9",
        planter: "#89947f",
        tank: "#8298a3",
        kiosk: "#bba88c",
      }[b.kind] ||
      (b.destructible
        ? map.accent
        : b.kind === "boundary"
          ? map.wall
          : ["platform", "diner"].includes(b.kind)
            ? map.wall
            : "#708796");
    if (b.ramp) {
      const p = new T.Shape();
      p.moveTo(-b.d / 2, 0);
      p.lineTo(b.d / 2, 0);
      p.lineTo(b.reverse ? -b.d / 2 : b.d / 2, b.h);
      p.closePath();
      const geo = new T.ExtrudeGeometry(p, { depth: b.w, bevelEnabled: false });
      geo.rotateY(-Math.PI / 2);
      geo.translate(b.w / 2, 0, 0);
      mesh(g, geo, color);
    } else box(g, b.w, b.h, b.d, color, 0, b.h / 2, 0);
    if (b.kind === "architecture") {
      const base = g.children[0];
      base.material = base.material.clone();
      base.material.userData.owned = true;
      base.material.roughness = 0.94;
      base.material.map = plasterTexture(Math.max(b.w, b.d), b.h);
      box(g, b.w + 0.08, 0.22, b.d + 0.08, "#8a8478", 0, 0.12, 0);
      box(g, b.w + 0.15, 0.14, b.d + 0.15, "#ded2bb", 0, b.h - 0.05, 0);
      const horizontal = b.w > b.d,
        length = horizontal ? b.w : b.d;
      if (length > 5 && b.h > 4)
        for (const side of [-1, 1]) {
          const x = horizontal ? 0 : side * (b.w / 2 + 0.025),
            z = horizontal ? side * (b.d / 2 + 0.025) : 0;
          const frame = new T.Group();
          frame.position.set(x, 3.3, z);
          if (!horizontal) frame.rotation.y = Math.PI / 2;
          g.add(frame);
          box(frame, 1.2, 1.4, 0.04, "#59635f", 0, 0, 0);
          box(frame, 1.34, 0.08, 0.14, "#e3d6bc", 0, -0.73, 0);
          for (const dx of [-0.56, 0, 0.56])
            box(frame, 0.045, 1.4, 0.06, "#333e3e", dx, 0, -0.035);
          box(frame, 1.2, 0.045, 0.06, "#333e3e", 0, 0, -0.035);
        }
    }
    if (b.kind === "wooddoor") {
      g.children[0].material = material("#78654b");
      const horizontal = b.w > b.d;
      for (const y of [0.35, 1.5, 2.9])
        box(g, b.w + 0.035, 0.1, b.d + 0.035, "#3f4540", 0, y, 0);
      for (const side of [-1, 1]) {
        const ring = mesh(
          g,
          new T.TorusGeometry(0.12, 0.022, 6, 16),
          "#444c46",
          horizontal ? 0 : side * (b.w / 2 + 0.025),
          1.65,
          horizontal ? side * (b.d / 2 + 0.025) : 0,
        );
        if (!horizontal) ring.rotation.y = Math.PI / 2;
      }
    }
    if (b.kind === "pallet") {
      for (let i = 0; i < 4; i++)
        box(
          g,
          b.w + 0.04,
          0.1,
          b.d + 0.04,
          "#94765a",
          0,
          0.25 + (i * (b.h - 0.4)) / 3,
          0,
        );
      for (const side of [-1, 1])
        box(
          g,
          0.08,
          b.h + 0.02,
          b.d + 0.07,
          "#71818a",
          side * b.w * 0.3,
          b.h / 2,
          0,
        );
    }
    if (b.kind === "barrier") {
      box(g, b.w + 0.15, 0.2, b.d + 0.35, "#71818a", 0, 0.12, 0);
      for (let i = 0; i < 4; i++)
        box(
          g,
          0.3,
          0.18,
          0.02,
          "#414e58",
          -b.w * 0.35 + i * b.w * 0.23,
          b.h * 0.72,
          b.d / 2 + 0.02,
        );
    }
    if (b.kind === "planter") {
      box(g, b.w, 0.12, b.d, "#c4c3ae", 0, b.h * 0.55, 0);
      for (const x of [-0.25, 0.25])
        ball(g, b.w * 0.32, "#648b6d", x * b.w, b.h * 0.73, 0, 1, 0.65, 1);
    }
    if (b.kind === "tank") {
      g.children[0].visible = false;
      const radius = Math.min(b.w, b.d) * 0.45;
      mesh(
        g,
        new T.CylinderGeometry(radius, radius, b.h, 16),
        "#92a5af",
        0,
        b.h / 2,
        0,
      );
      for (const y of [b.h * 0.18, b.h * 0.82])
        mesh(
          g,
          new T.TorusGeometry(radius, 0.055, 6, 20),
          "#506978",
          0,
          y,
          0,
        ).rotation.x = Math.PI / 2;
      box(g, 0.25, 0.2, 0.12, map.accent, 0, b.h * 0.65, -radius);
    }
    if (b.kind === "kiosk") {
      box(g, b.w + 0.3, 0.18, b.d + 0.3, "#78959c", 0, b.h - 0.08, 0);
      box(
        g,
        b.w * 0.65,
        b.h * 0.35,
        0.03,
        "#486c7b",
        0,
        b.h * 0.58,
        b.d / 2 + 0.02,
      );
      box(g, b.w * 0.7, 0.1, 0.4, "#cdbb99", 0, b.h * 0.36, b.d / 2 + 0.12);
    }
    if (b.kind === "container") {
      for (let i = 0; i < Math.floor(b.w); i++) {
        box(
          g,
          0.07,
          b.h - 0.3,
          b.d + 0.05,
          "#000000",
          -b.w / 2 + i + 0.5,
          b.h / 2,
          0,
        ).material = material(b.color === "#a96d67" ? "#95645f" : "#637d93");
      }
      for (const side of [-1, 1])
        box(g, b.w, 0.1, b.d + 0.06, "#bdc4bd", 0, 0.15 + side * 0.02, 0);
      const sign = textSprite("CARGO", "#eddfba", 4);
      sign.position.set(0, 2, b.d / 2 + 0.04);
      g.add(sign);
    }
    if (b.kind === "diner") {
      for (const side of [-1, 1])
        for (let i = 0; i < 4; i++) {
          box(
            g,
            3,
            2,
            0.035,
            "#82b9c5",
            -8 + i * 5,
            2.8,
            side * (b.d / 2 + 0.02),
          );
          box(
            g,
            3.2,
            0.12,
            0.3,
            "#f1dbb2",
            -8 + i * 5,
            1.7,
            side * (b.d / 2 + 0.1),
          );
        }
      box(g, b.w + 0.5, 0.4, b.d + 0.5, "#d98372", 0, b.h + 0.18, 0);
      const label = textSprite("DINER", "#ffe0a9", 10);
      label.position.set(0, b.h + 1, b.d / 2);
      g.add(label);
    }
    if (b.kind === "module") {
      box(g, b.w + 0.2, 0.2, b.d + 0.2, "#9bd9d9", 0, b.h - 0.2, 0);
      for (let i = 0; i < 3; i++)
        box(g, 2, 1.3, 0.08, "#325e78", -3.5 + i * 3.5, 2, b.d / 2 + 0.06);
    }
    if (["crate", "vent", "reactor"].includes(b.kind)) {
      for (const side of [-1, 1])
        box(
          g,
          b.w + 0.035,
          0.1,
          b.d + 0.035,
          b.kind === "crate" ? "#947255" : "#b0c1c1",
          0,
          b.h * (side < 0 ? 0.17 : 0.83),
          0,
        );
      if (b.kind === "vent")
        for (let i = 0; i < 5; i++)
          box(
            g,
            b.w * 0.7,
            0.065,
            0.03,
            "#405568",
            0,
            0.4 + i * 0.3,
            b.d / 2 + 0.03,
          );
      if (b.kind === "reactor") ball(g, 0.55, "#a8e2d9", 0, b.h + 0.25, 0);
    }
    if (b.kind === "barrel") {
      g.children[0].visible = false;
      for (const side of [-1, 1]) {
        const m = mesh(
          g,
          new T.CylinderGeometry(b.w * 0.22, b.w * 0.24, b.h, 14),
          color,
          side * b.w * 0.22,
          b.h / 2,
          0,
        );
        for (const y of [b.h * 0.2, b.h * 0.8])
          mesh(
            g,
            new T.TorusGeometry(b.w * 0.24, 0.045, 6, 16),
            "#667b7b",
            side * b.w * 0.22,
            y,
            0,
          ).rotation.x = Math.PI / 2;
      }
    }
    if (b.kind === "car") {
      box(g, b.w * 0.7, 0.9, b.d * 0.9, "#7aa9b3", 0, b.h + 0.25, 0);
      for (const x of [-1, 1])
        for (const z of [-1, 1]) {
          const tyre = mesh(
            g,
            new T.CylinderGeometry(0.5, 0.5, 0.25, 12),
            "#2f414b",
            x * b.w * 0.4,
            0.45,
            z * b.d * 0.35,
          );
          tyre.rotation.z = Math.PI / 2;
        }
    }
    if (b.kind === "boundary")
      for (let i = -b.w / 2 + 3; i < b.w / 2; i += 8)
        box(g, 0.3, b.h + 0.4, b.d + 0.15, "#96a6a6", i, b.h / 2, 0);
    blocks.set(b.id, g);
  }
  function build(info) {
    for (const b of bullets) {
      scene.remove(b.model);
      dispose(b.model);
    }
    bullets.length = 0;
    particles.clear();
    map = createMap(info.id, info.seed);
    map.destroyed = info.destroyed || [];
    scene.remove(world);
    dispose(world);
    world = new T.Group();
    scene.add(world);
    blocks.clear();
    zones.clear();
    for (const o of [...shots.values(), ...items.values(), ...coins.values()]) {
      scene.remove(o.model);
      dispose(o.model);
    }
    shots.clear();
    items.clear();
    coins.clear();
    scene.background.set(map.sky);
    scene.fog.color.set(map.fog);
    hemi.intensity = map.id === "moon" ? 1.5 : 1.55;
    sun.intensity = map.id === "moon" ? 2 : 3.1;
    floor();
    for (const b of map.boxes) block(b);
    for (const d of map.decor) {
      if (d.kind === "arch") {
        const arch = mesh(
          world,
          new T.TorusGeometry(d.width / 2, 0.32, 8, 32, Math.PI),
          "#c6af89",
          d.x,
          2.8,
          d.z,
        );
        if (d.axis === "x") arch.rotation.y = Math.PI / 2;
        box(
          world,
          d.axis === "x" ? 0.7 : 0.45,
          0.5,
          d.axis === "x" ? 0.45 : 0.7,
          "#dcc6a0",
          d.x,
          2.8 + d.width / 2,
          d.z,
        );
      } else if (d.kind === "palm") {
        const trunk = tube(world, 0.18, 7, "#8b7351", d.x, 3.5, d.z);
        trunk.rotation.x = 0;
        for (let i = 0; i < 7; i++) {
          const leaf = mesh(
            world,
            new T.ConeGeometry(0.8, 4, 4),
            "#6c8054",
            d.x + Math.sin(i) * 1.1,
            6.6,
            d.z + Math.cos(i) * 1.1,
          );
          leaf.rotation.set(0.9, i, 0.75);
          leaf.scale.set(0.65, 1, 0.3);
        }
      } else if (d.kind === "dome") {
        box(world, 13, 9, 13, "#bda787", d.x, 4.5, d.z);
        mesh(
          world,
          new T.SphereGeometry(6.7, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2),
          "#a9b2a1",
          d.x,
          9,
          d.z,
        );
      } else if (d.kind === "site") {
        const label = textSprite(d.label, "#f2dcc0", 3);
        label.position.set(d.x, 3.5, d.z);
        world.add(label);
        const ring = mesh(
          world,
          new T.RingGeometry(2.8, 2.9, 40),
          "#c89b59",
          d.x,
          0.025,
          d.z,
        );
        ring.rotation.x = -Math.PI / 2;
      } else if (d.kind === "streetlamp") {
        tube(world, 0.065, 5, "#39464b", d.x, 2.5, d.z);
        box(world, 1.2, 0.1, 0.12, "#39464b", d.x + 0.5, 4.9, d.z);
        box(world, 0.45, 0.08, 0.3, "#e2d5ac", d.x + 1, 4.8, d.z);
        box(world, 0.22, 0.06, 0.22, "#39464b", d.x, 0.06, d.z);
      } else if (d.kind === "crane") {
        for (const x of [-2, 2])
          box(world, 0.5, 18, 0.5, "#e1b866", d.x + x, 9, d.z);
        box(world, 24, 0.5, 1, "#dbb56b", d.x + 7, 18, d.z);
        box(world, 0.05, 10, 0.05, "#5f7276", d.x + 17, 13, d.z);
        box(world, 3, 1, 2, "#c3a263", d.x + 17, 7.5, d.z);
      } else if (d.kind === "tower") {
        box(world, 5, 15, 5, "#8996a3", d.x, 7.5, d.z);
        for (let i = 0; i < 5; i++)
          box(world, 5.1, 0.35, 5.1, "#b4c3cd", d.x, 2 + i * 3, d.z);
      } else if (d.kind === "billboard") {
        box(world, 0.4, 12, 0.4, "#8e857b", d.x, 6, d.z);
        const sign = textSprite("DINER / NEXT EXIT", "#f2d5b0", 12);
        sign.position.set(d.x, 12, d.z);
        world.add(sign);
      } else {
        tube(world, 0.3, 5, "#a5b8c8", d.x, 6, d.z);
        const dish = mesh(
          world,
          new T.SphereGeometry(3, 16, 10, 0, Math.PI * 2, 0, 0.7),
          "#d1d9dd",
          d.x,
          8,
          d.z,
        );
        dish.rotation.z = 0.5;
      }
    }
    for (let i = 0; i < 20; i++) {
      const a = (i * Math.PI) / 10,
        r = 76 + Math.sin(i) * 10,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      if (map.id === "diner" || map.id === "dust") {
        const rock = mesh(
          world,
          new T.DodecahedronGeometry(8 + (i % 4) * 2, 0),
          "#ac977c",
          x,
          5,
          z,
        );
        rock.scale.y = 1.5;
      } else if (map.id === "moon") {
        const rock = mesh(
          world,
          new T.DodecahedronGeometry(5 + (i % 3), 0),
          "#687489",
          x,
          3,
          z,
        );
      } else {
        box(
          world,
          7 + (i % 3),
          10 + ((i * 7) % 23),
          8,
          "#7f95a5",
          x,
          (10 + ((i * 7) % 23)) / 2,
          z,
        );
      }
    }
    if (map.id === "moon") {
      const planet = ball(world, 19, "#b3a5c9", -55, 62, -95);
      const ring = mesh(
        world,
        new T.TorusGeometry(26, 0.5, 6, 80),
        "#d0b8ce",
        -55,
        62,
        -95,
      );
      ring.rotation.x = 1.3;
    }
    if (map.id !== "dust") {
      const label = textSprite(map.name.toUpperCase(), map.accent, 15);
      label.position.set(0, 10, -44);
      world.add(label);
    }
    for (const p of map.jumpPads) {
      const pad = mesh(
        world,
        new T.CylinderGeometry(1.8, 2, 0.25, 24),
        "#8bdbce",
        p.x,
        0.13,
        p.z,
      );
      const sign = textSprite("↑", map.accent, 1);
      sign.position.set(p.x, 1, p.z);
      world.add(sign);
    }
    batchStatic(
      world,
      map.boxes
        .filter((b) => !b.destructible)
        .map((b) => blocks.get(b.id))
        .filter(Boolean),
    );
  }
  function human(p, team) {
    const g = createSoldier(p, team);
    scene.add(g);
    return g;
  }
  function syncMap(state) {
    const key = state.map.id + ":" + state.map.seed;
    if (mapKey !== key) {
      mapKey = key;
      build(state.map);
    }
    map.destroyed = state.map.destroyed || [];
    for (const [id, g] of blocks) g.visible = !map.destroyed.includes(id);
  }
  function syncObjects(list, store, make) {
    const ids = new Set(list.map((p) => p.id));
    for (const [id, o] of store)
      if (!ids.has(id)) {
        scene.remove(o.model);
        dispose(o.model);
        store.delete(id);
      }
    for (const p of list) {
      let o = store.get(p.id);
      if (!o || o.weapon !== p.weapon) {
        if (o) {
          scene.remove(o.model);
          dispose(o.model);
        }
        o = { model: make(p), state: p, weapon: p.weapon };
        scene.add(o.model);
        store.set(p.id, o);
      }
      o.state = p;
    }
  }
  function clearBodies() {
    for (const o of bodies.values()) {
      scene.remove(o.model);
      dispose(o.model);
    }
    bodies.clear();
  }
  let bodyRound = null;
  function deathBody(p) {
    const physics = createRagdoll(p),
      model = new T.Group();
    const look = combatAppearance(p, models.get(selfId)?.state.team);
    const segments = RAGDOLL_BONES.map(([a, b, r, color]) => {
      const part = mesh(model, new T.CylinderGeometry(r, r, 1, 8), look[color]);
      part.castShadow = true;
      return { a, b, part };
    });
    const head = ball(model, 0.23, look.skin);
    const helmet = ball(model, 0.235, look.hair, 0, 0, 0, 1, 0.55, 1);
    const shoes = [10, 12].map((index) => ({
      index,
      part: ball(model, 0.13, "#394c59", 0, 0, 0, 1, 0.65, 1.5),
    }));
    scene.add(model);
    return {
      physics,
      model,
      segments,
      head,
      helmet,
      shoes,
      serial: p.spawnSerial,
    };
  }
  function ingest(state, id) {
    selfId = id;
    syncMap(state);
    const observerTeam = state.players.find((p) => p.id === id)?.team;
    if (bodyRound !== state.round || state.mode !== "classic") {
      clearBodies();
      bodyRound = state.round;
    }
    for (const [key, body] of bodies) {
      const p = state.players.find((p) => p.id === key);
      if (!p || p.hp > 0 || body.serial !== p.spawnSerial) {
        scene.remove(body.model);
        dispose(body.model);
        bodies.delete(key);
      }
    }
    if (state.mode === "classic")
      for (const p of state.players) {
        if (p.hp <= 0 && p.deathAt && !p.waitingRound && !bodies.has(p.id))
          bodies.set(p.id, deathBody(p));
      }
    const ids = new Set(state.players.map((p) => p.id));
    for (const [id, o] of models)
      if (!ids.has(id)) {
        scene.remove(o.model);
        dispose(o.model);
        models.delete(id);
      }
    for (const p of state.players) {
      let o = models.get(p.id);
      const key = JSON.stringify(p.appearance) + p.team + observerTeam;
      if (!o || o.look !== key) {
        if (o) {
          scene.remove(o.model);
          dispose(o.model);
        }
        o = { model: human(p, observerTeam), look: key, state: p, samples: [] };
        o.model.position.set(p.x, p.y, p.z);
        models.set(p.id, o);
      }
      if (
        o.state.spawnSerial !== p.spawnSerial ||
        Math.hypot(o.state.x - p.x, o.state.z - p.z) > 8
      )
        o.samples = [];
      o.samples.push({ ...p, time: state.time });
      if (o.samples.length > 8) o.samples.shift();
      o.state = p;
      const data = o.model.userData;
      const skin = p.skins?.[p.weapon] || null;
      if (
        data.weaponId !== p.weapon ||
        data.finishId !== p.finish ||
        data.skinId !== skin
      ) {
        if (data.weapon) {
          data.weapon.removeFromParent();
          dispose(data.weapon);
        }
        data.weapon = worldWeaponModel(p.weapon, p.finish, skin);
        data.weapon.scale.setScalar(0.65);
        data.weapon.position.set(0, 0, 0);
        data.rig.mount.add(data.weapon);
        data.weaponId = p.weapon;
        data.finishId = p.finish;
        data.skinId = skin;
      }
    }
    syncObjects(state.projectiles, shots, (p) => {
      if (p.skin === "banana") {
        const g = bananaModel();
        g.scale.setScalar(0.65);
        return g;
      }
      const g = new T.Group();
      const body = tube(g, 0.065, 0.38, "#667457");
      const tip = mesh(
        g,
        new T.ConeGeometry(0.068, 0.2, 12),
        "#899675",
        0,
        0,
        -0.27,
      );
      tip.rotation.x = -Math.PI / 2;
      for (const x of [-1, 1])
        box(g, 0.16, 0.015, 0.12, "#526153", x * 0.055, 0, 0.12);
      const flame = new T.Mesh(
        new T.ConeGeometry(0.065, 0.32, 8),
        effectMaterial("#ffd48a"),
      );
      flame.position.z = 0.33;
      flame.rotation.x = Math.PI / 2;
      g.add(flame);
      g.userData.flame = flame;
      return g;
    });
    syncObjects(state.coins || [], coins, (p) => {
      const g = new T.Group();
      const disk = mesh(
        g,
        new T.CylinderGeometry(0.15, 0.15, 0.028, 24),
        "#d3b262",
      );
      disk.material = new T.MeshStandardMaterial({
        color: "#d3b262",
        metalness: 0.85,
        roughness: 0.22,
      });
      disk.rotation.x = Math.PI / 2;
      const rim = mesh(g, new T.TorusGeometry(0.14, 0.008, 5, 24), "#efcd7d");
      return g;
    });
    syncObjects(state.pickups, items, (p) => {
      const g = new T.Group(),
        w = weaponById(p.weapon),
        m = worldWeaponModel(p.weapon);
      m.scale.setScalar(0.8);
      m.position.y = 1.1;
      g.add(m);
      const ring = mesh(g, new T.TorusGeometry(0.8, 0.035, 6, 28), w.color);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.07;
      const beam = mesh(
        g,
        new T.CylinderGeometry(0.08, 0.3, 1.1, 10),
        w.color,
        0,
        0.55,
        0,
      );
      beam.material = new T.MeshBasicMaterial({
        color: w.color,
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
      });
      g.userData.weapon = m;
      return g;
    });
    for (const [i, z] of state.zones.entries()) {
      let o = zones.get(z.id);
      if (!o) {
        const g = new T.Group(),
          ring = mesh(g, new T.TorusGeometry(6, 0.1, 6, 50), "#d0d7b6");
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.08;
        const text = textSprite(z.id, "#ffffff", 2);
        text.position.y = 3;
        g.add(text);
        world.add(g);
        o = { model: g, ring, text };
        zones.set(z.id, o);
      }
      o.model.position.set(z.x, groundAt(map, z.x, z.z), z.z);
      o.model.visible =
        state.mode === "secure" ||
        (state.mode === "frontlines" && i === state.front);
      o.ring.material = material(z.owner ? TEAM_COLORS[z.owner] : "#e5d5a1");
      o.model.userData.contested = z.contested;
    }
  }
  function spawnEffect(m, duration = 0.5, velocity = null) {
    scene.add(m);
    effects.push({ model: m, life: duration, max: duration, velocity });
  }
  function event(e, me) {
    if (e.type === "shot") {
      if (e.id === selfId) view.fire(e.empowered);
      const model = models.get(e.id)?.model;
      if (model) soldierFire(model, performance.now() / 1000);
    }
    if (e.type === "ability" && e.id === selfId) view.ability(e.ability);
    if (e.type === "tracer") {
      const owner = models.get(e.owner)?.state;
      const from = { ...e.from };
      if (!e.coin && owner) {
        from.x += Math.cos(owner.yaw) * 0.13 - Math.sin(owner.yaw) * 0.35;
        from.y -= 0.13;
        from.z -= Math.sin(owner.yaw) * 0.13 + Math.cos(owner.yaw) * 0.35;
      }
      const scale = owner?.timeScale || 1;
      const bullet = createBullet(
        from,
        e.to,
        e.coin,
        owner?.team !== me?.team,
        scale,
        e.empowered,
      );
      bullet.impact = e;
      scene.add(bullet.model);
      bullets.push(bullet);
      if (bullets.length > 120) {
        const old = bullets.shift();
        scene.remove(old.model);
        dispose(old.model);
      }
    }
    if (e.type === "blast") {
      particles.explosion(e);
      const ring = new T.Mesh(
        new T.TorusGeometry(1, 0.035, 5, 40),
        effectMaterial("#d7c6a8"),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(e.x, 0.12, e.z);
      ring.userData.radius = e.radius;
      spawnEffect(ring, 0.4);
    }
    if (e.type === "break")
      for (let i = 0; i < 8; i++) {
        const bit = new T.Mesh(
          new T.BoxGeometry(0.18, 0.18, 0.18),
          material(e.color),
        );
        bit.position.set(e.x, e.y, e.z);
        spawnEffect(bit, 1.2, {
          x: (Math.random() - 0.5) * 8,
          y: 2 + Math.random() * 5,
          z: (Math.random() - 0.5) * 8,
        });
      }
  }
  function render(dt, local, self, state, options = {}) {
    const time = performance.now() / 1000,
      now = options.now || Date.now();
    if (options.frameMs && options.frameMs < 250) {
      frameAverage += (options.frameMs - frameAverage) * 0.025;
      qualityClock += Math.min(options.frameMs / 1000, 0.1);
      if (qualityClock > 2) {
        qualityClock = 0;
        const next =
          frameAverage > 24
            ? Math.max(0.75, pixelRatio - 0.15)
            : frameAverage < 17
              ? Math.min(devicePixelRatio, 1.5, pixelRatio + 0.1)
              : pixelRatio;
        if (Math.abs(next - pixelRatio) > 0.02) {
          pixelRatio = next;
          renderer.setPixelRatio(pixelRatio);
          renderer.setSize(innerWidth, innerHeight);
        }
      }
    }
    if (!map) return;
    particles.update(dt, camera);
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      if (advanceBullet(b, dt)) {
        particles.impact(
          b.end,
          { x: -b.direction.x, y: -b.direction.y, z: -b.direction.z },
          b.coin,
        );
        scene.remove(b.model);
        dispose(b.model);
        bullets.splice(i, 1);
      }
    }
    const spectating = canSpectate(state, self);
    const watched = spectating ? options.spectator?.target : null;
    for (const o of bodies.values()) {
      stepRagdoll(o.physics, map, dt);
      const points = o.physics.points;
      for (const { a, b, part } of o.segments) {
        const start = new T.Vector3(points[a].x, points[a].y, points[a].z),
          end = new T.Vector3(points[b].x, points[b].y, points[b].z);
        part.position.copy(start).add(end).multiplyScalar(0.5);
        part.scale.y = start.distanceTo(end);
        part.quaternion.setFromUnitVectors(
          new T.Vector3(0, 1, 0),
          end.sub(start).normalize(),
        );
      }
      o.head.position.set(points[2].x, points[2].y, points[2].z);
      o.helmet.position.copy(o.head.position);
      o.helmet.position.y += 0.1;
      for (const { index, part } of o.shoes)
        part.position.set(points[index].x, points[index].y, points[index].z);
    }
    for (const o of models.values()) {
      const sampled = sampleMotion(o.samples, now - 50);
      o.crouchAmount =
        (o.crouchAmount || 0) +
        ((o.state.crouch ? 1 : 0) - (o.crouchAmount || 0)) *
          (1 - Math.exp(-14 * dt));
      const p = { ...o.state, ...sampled, crouchAmount: o.crouchAmount };
      o.model.position.set(p.x, p.y - o.crouchAmount * 0.35, p.z);
      o.model.rotation.y = p.yaw;
      o.model.rotation.z =
        p.hp <= 0
          ? Math.min(1.5, (now - (p.respawnAt - RESPAWN_DELAY)) / 500)
          : now < p.stunnedUntil
            ? 0.6
            : 0;
      animateSoldier(o.model, p, dt * (p.timeScale || 1), time, now);
      const hideFirstPerson =
        watched?.id === p.id && options.spectator?.mode === "first";
      o.model.visible =
        (p.id !== selfId || self?.hp <= 0) &&
        !hideFirstPerson &&
        (state.mode === "classic" ? p.hp > 0 : p.hp > 0 || now < p.respawnAt);
      o.model.userData.name.visible =
        p.hp > 0 &&
        !spectating &&
        p.id !== selfId &&
        (p.team === self?.team ||
          Math.hypot(p.x - local.x, p.z - local.z) < 12);
      for (const hull of o.model.userData.hulls)
        hull.visible = spectating && p.hp > 0 && p.team !== self.team;
    }
    for (const o of shots.values()) {
      const p = o.state;
      const scale =
        state.slow?.until > now && state.slow?.owner !== p.owner ? 0.35 : 1;
      const lead = 0.025;
      o.model.position.lerp(
        new T.Vector3(
          p.x + p.vx * lead * scale,
          p.y + p.vy * lead * scale,
          p.z + p.vz * lead * scale,
        ),
        1 - Math.exp(-35 * dt),
      );
      o.model.lookAt(p.x + p.vx, p.y + p.vy, p.z + p.vz);
      o.model.rotateY(Math.PI);
      if (o.model.userData.flame)
        o.model.userData.flame.scale.y = 0.8 + Math.sin(time * 81) * 0.25;
      if (p.skin === "banana") o.model.rotateZ(time * 8);
      o.smokeAt = (o.smokeAt || 0) + dt;
      if (o.smokeAt > 0.06) {
        o.smokeAt = 0;
        particles.emit({
          x: p.x,
          y: p.y,
          z: p.z,
          radius: 0.07,
          growth: 0.35,
          life: 0.45,
          color: "#a7a59c",
          gravity: 0,
          vy: 0.25,
          alpha: 0.35,
        });
      }
    }
    for (const o of coins.values()) {
      o.model.position.set(o.state.x, o.state.y, o.state.z);
      o.model.rotation.y = time * 8;
      o.model.rotation.z = time * 3;
    }
    for (const o of items.values()) {
      o.model.position.set(
        o.state.x,
        groundAtRender(o.state.x, o.state.z),
        o.state.z,
      );
      o.model.userData.weapon.rotation.y = time * 0.8;
      o.model.userData.weapon.position.y = 1.15 + Math.sin(time * 2) * 0.13;
    }
    for (let i = effects.length - 1; i >= 0; i--) {
      const e = effects[i];
      e.life -= dt;
      if (e.life <= 0) {
        scene.remove(e.model);
        dispose(e.model);
        if (e.model.material?.transparent) e.model.material.dispose();
        effects.splice(i, 1);
        continue;
      }
      if (e.model.userData.radius)
        e.model.scale.setScalar(
          0.4 + (1 - e.life / e.max) * e.model.userData.radius,
        );
      if (e.model.material?.transparent)
        e.model.material.opacity = (e.life / e.max) * 0.55;
      if (e.velocity) {
        e.model.position.x += e.velocity.x * dt;
        e.model.position.z += e.velocity.z * dt;
        e.velocity.y -= 12 * dt;
        e.model.position.y += e.velocity.y * dt;
        e.model.rotation.x += dt * 5;
      }
    }
    if (watched) {
      const position =
        models.get(watched.id)?.model.position ||
        new T.Vector3(watched.x, watched.y, watched.z);
      const eye = new T.Vector3(
        position.x,
        watched.y + (watched.crouch ? 1.15 : 1.6),
        position.z,
      );
      const first = options.spectator.mode === "first";
      camera.rotation.set(watched.pitch, watched.yaw, 0);
      const offset = new T.Vector3(0, 0.65, 4.3).applyEuler(camera.rotation);
      let distance = offset.length();
      if (!first) {
        // Keep the chase camera in front of walls and cover.
        const ray = new T.Raycaster(
          eye,
          offset.clone().normalize(),
          0,
          distance,
        );
        // Text sprites require a camera for raycasting; only solid meshes block the view.
        ray.camera = camera;
        const hit = ray
          .intersectObjects(
            [...blocks.values()].filter((o) => o.visible),
            true,
          )
          .find((hit) => hit.object.isMesh);
        if (hit) distance = Math.max(0.15, hit.distance - 0.2);
      }
      camera.position.copy(eye);
      if (!first) {
        camera.position.addScaledVector(offset.normalize(), distance);
        camera.lookAt(eye);
      }
      camera.fov = 78;
    } else if (spectating) {
      const body = bodies.get(self.id),
        point = body?.physics.points[0];
      camera.position.set(
        point?.x ?? self.x,
        (point?.y ?? self.y) + 3,
        (point?.z ?? self.z) + 4,
      );
      camera.lookAt(point?.x ?? self.x, point?.y ?? self.y, point?.z ?? self.z);
    } else if (self?.active) {
      const eye = self.hp > 0 ? (local.crouching ? 1.15 : 1.6) : 0.65;
      if (cameraSerial !== self.spawnSerial) {
        cameraSerial = self.spawnSerial;
        cameraLand = cameraLandVelocity = strafeBank = adsBlend = 0;
        lastGrounded = local.grounded;
        camera.position.y = local.y + eye;
      }
      if (local.grounded && !lastGrounded)
        cameraLandVelocity = -Math.min(1.2, Math.abs(lastVy) * 0.08);
      lastGrounded = local.grounded;
      lastVy = local.vy || 0;
      [cameraLand, cameraLandVelocity] = spring(
        cameraLand,
        cameraLandVelocity,
        dt,
        18,
      );
      const rightSpeed =
        (local.vx || 0) * Math.cos(options.yaw || 0) -
        (local.vz || 0) * Math.sin(options.yaw || 0);
      strafeBank +=
        ((reduceCameraMotion ? 0 : -rightSpeed * 0.001) - strafeBank) *
        (1 - Math.exp(-10 * dt));
      const desiredY = local.y + eye + (reduceCameraMotion ? 0 : cameraLand);
      camera.position.x = local.x;
      camera.position.z = local.z;
      camera.position.y +=
        (desiredY - camera.position.y) * (1 - Math.exp(-24 * dt));
      camera.rotation.set(
        options.pitch || 0,
        options.yaw || 0,
        (now < (self.stunnedUntil || 0) ? Math.sin(time * 15) * 0.1 : 0) +
          strafeBank,
      );
      adsBlend += ((options.aim ? 1 : 0) - adsBlend) * (1 - Math.exp(-12 * dt));
      sprintFov +=
        ((local.sprinting ? 4 : local.sliding ? 2 : 0) - sprintFov) *
        (1 - Math.exp(-10 * dt));
      const baseFov = 78 + sprintFov,
        aimFov = self?.inventory?.[self.slot]?.id === "sniper" ? 28 : 60;
      camera.fov = baseFov + (aimFov - baseFov) * ease(adsBlend);
    } else {
      camera.position.set(-26, 14, 34);
      camera.lookAt(0, 1, 0);
    }
    const scope = document.querySelector("#scope-overlay");
    if (scope) {
      const sniper = self?.inventory?.[self.slot]?.id === "sniper";
      document.body.classList.toggle(
        "scoped",
        sniper && adsBlend > 0.5 && !!self?.hp && !watched,
      );
      scope.hidden = !self?.hp || !!watched || adsBlend < 0.02;
      scope.style.opacity = String(
        sniper ? clamp01((adsBlend - 0.4) / 0.4) : adsBlend,
      );
    }
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const bracket = document.querySelector("#lock-bracket");
    const target = state?.players.find((p) => p.id === self?.lockTarget);
    if (bracket) {
      bracket.hidden = !target;
      if (target) {
        const point = new T.Vector3(target.x, target.y + 1.2, target.z).project(
          camera,
        );
        bracket.hidden = point.z < 0 || point.z > 1;
        bracket.style.left = `${(point.x * 0.5 + 0.5) * innerWidth}px`;
        bracket.style.top = `${(-point.y * 0.5 + 0.5) * innerHeight}px`;
      }
    }
    renderer.render(scene, camera);
    const firstPersonSpectator = watched && options.spectator.mode === "first";
    if (firstPersonSpectator) {
      if (observedId === watched.id && observedShot !== watched.shotSerial)
        view.fire();
      observedId = watched.id;
      observedShot = watched.shotSerial;
    } else observedId = null;
    if ((self?.active && self.hp > 0) || firstPersonSpectator)
      view.render(
        firstPersonSpectator
          ? {
              ...watched,
              inventory: [{ id: watched.weapon, ammo: 0, reloading: 0 }],
              slot: 0,
            }
          : {
              ...self,
              sprinting: local.sprinting,
              sliding: local.sliding,
              crouch: local.crouching,
            },
        {
          dt,
          time,
          aim: firstPersonSpectator ? false : options.aim,
          moving: Math.hypot(local.vx || 0, local.vz || 0) > 1,
          now,
          lookYaw: firstPersonSpectator ? watched.yaw : options.yaw,
          lookPitch: firstPersonSpectator ? watched.pitch : options.pitch,
          landing: self?.grounded,
        },
      );
  }
  function groundAtRender(x, z) {
    let h = 0;
    for (const b of map.boxes)
      if (
        !map.destroyed.includes(b.id) &&
        Math.abs(x - b.x) < b.w / 2 &&
        Math.abs(z - b.z) < b.d / 2 &&
        !b.ramp
      )
        h = Math.max(h, (b.y ?? b.h / 2) + b.h / 2);
    return h;
  }
  addEventListener("resize", () => {
    renderer.setSize(innerWidth, innerHeight);
  });
  return {
    renderer,
    camera,
    scene,
    ingest,
    event,
    render,
    getMap: () => map,
    models,
    bullets,
    particles,
    view,
  };
}
