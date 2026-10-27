import * as THREE from "/vendor/three.js";
import { createAtmosphere } from "./atmosphere.js";
import { createExploration } from "./explore.js";
import {
  HOUSES,
  VILLAGE_WALLS,
  houseWalls,
  SANDBOX,
  ARENA,
  DEFAULT_APPEARANCE,
  npcPosition,
  GAME_COLORS,
  gamePoint,
  zonePoint,
  hazards,
  colorRound,
  reactionTiming,
} from "./shared.js";
const materials = new Map();
const partyShadowMaterial = new THREE.MeshBasicMaterial({
  color: "#183747",
  transparent: true,
  opacity: 0.3,
  depthWrite: false,
});
function mat(color) {
  if (!materials.has(color))
    materials.set(
      color,
      new THREE.MeshStandardMaterial({ color, roughness: 0.88 }),
    );
  return materials.get(color);
}
function shape(parent, geometry, color, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, mat(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
function cuboid(parent, w, h, d, color, x = 0, y = 0, z = 0) {
  return shape(parent, new THREE.BoxGeometry(w, h, d), color, x, y, z);
}
function sphere(parent, r, color, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
  const m = shape(parent, new THREE.SphereGeometry(r, 12, 9), color, x, y, z);
  m.scale.set(sx, sy, sz);
  return m;
}
function cylinder(
  parent,
  r1,
  r2,
  h,
  color,
  x = 0,
  y = 0,
  z = 0,
  segments = 12,
) {
  return shape(
    parent,
    new THREE.CylinderGeometry(r1, r2, h, segments),
    color,
    x,
    y,
    z,
  );
}
function textSign(parent, text, x, y, z, width = 5, color = "#f1dfb4") {
  const c = document.createElement("canvas");
  c.width = 768;
  c.height = 160;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#314a38";
  ctx.fillRect(0, 0, 768, 160);
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 58px sans-serif";
  ctx.fillText(text, 384, 80, 720);
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, (width * 160) / 768),
    new THREE.MeshBasicMaterial({ map: texture, side: THREE.FrontSide }),
  );
  mesh.position.set(x, y, z);
  const back = new THREE.Mesh(mesh.geometry, mesh.material);
  back.rotation.y = Math.PI;
  back.position.z = -0.01;
  mesh.add(back);
  parent.add(mesh);
  return mesh;
}
export function human(look = DEFAULT_APPEARANCE, name = "") {
  const group = new THREE.Group();
  group.userData.look = look;
  const body = new THREE.Group();
  group.add(body);
  const torso = shape(
    body,
    new THREE.CapsuleGeometry(0.23, 0.38, 4, 10),
    look.shirt,
    0,
    1.09,
    0,
  );
  torso.scale.x = 1.25;
  torso.scale.z = 0.72;
  const neck = cylinder(body, 0.085, 0.09, 0.16, look.skin, 0, 1.47, 0);
  sphere(body, 0.225, look.skin, 0, 1.71, 0, 0.85, 1.15, 0.88);
  sphere(body, 0.06, look.skin, -0.19, 1.71, 0, 0.5, 1, 0.7);
  sphere(body, 0.06, look.skin, 0.19, 1.71, 0, 0.5, 1, 0.7);
  sphere(body, 0.036, look.skin, 0, 1.69, -0.2, 0.8, 1, 1.4);
  for (const x of [-0.07, 0.07]) {
    sphere(body, 0.025, "#eee9dd", x, 1.75, -0.174);
    sphere(body, 0.014, "#263128", x, 1.75, -0.198);
  }
  if (look.hairStyle !== "bald") {
    const hair = sphere(
      body,
      0.225,
      look.hair,
      0,
      1.84,
      0.015,
      0.9,
      0.65,
      0.95,
    );
    sphere(
      body,
      0.205,
      look.hair,
      0,
      1.72,
      0.09,
      0.93,
      look.hairStyle === "long" ? 1.8 : 1.02,
      0.65,
    );
  }
  // Accessories are part of the animated human, including previews and car occupants.
  if (look.hat === "cap") {
    const cap = shape(
      body,
      new THREE.SphereGeometry(0.24, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      "#638bb0",
      0,
      1.89,
      0,
    );
    sphere(body, 0.2, "#52789c", 0, 1.91, -0.17, 1, 0.12, 1.1);
  }
  if (look.hat === "crown") {
    cylinder(body, 0.235, 0.23, 0.16, "#e4bd59", 0, 1.99, 0, 12);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      cylinder(
        body,
        0,
        0.055,
        0.17,
        "#f2d174",
        Math.cos(a) * 0.2,
        2.14,
        Math.sin(a) * 0.2,
        6,
      );
    }
  }
  if (look.hat === "halo") {
    const halo = shape(
      body,
      new THREE.TorusGeometry(0.28, 0.035, 7, 24),
      "#f2d67e",
      0,
      2.21,
      0,
    );
    halo.rotation.x = Math.PI / 2;
  }
  if (look.face === "glasses") {
    for (const x of [-0.085, 0.085]) {
      sphere(body, 0.075, "#292f39", x, 1.75, -0.205, 1, 0.72, 0.2);
      const frame = shape(
        body,
        new THREE.TorusGeometry(0.074, 0.008, 5, 14),
        "#c6ab68",
        x,
        1.75,
        -0.22,
      );
      frame.scale.y = 0.75;
    }
    cuboid(body, 0.06, 0.016, 0.02, "#c6ab68", 0, 1.75, -0.222);
  }
  if (look.back === "backpack") {
    const pack = shape(
      body,
      new THREE.CapsuleGeometry(0.19, 0.26, 4, 9),
      "#ad685c",
      0,
      1.12,
      0.25,
    );
    pack.scale.set(1.2, 1, 0.65);
    cuboid(body, 0.18, 0.18, 0.08, "#c89271", 0, 1.06, 0.39);
    for (const x of [-0.19, 0.19])
      cuboid(body, 0.045, 0.45, 0.045, "#bda47b", x, 1.2, -0.16);
  }
  if (look.back === "wings")
    for (const sign of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const wing = sphere(
          body,
          0.3,
          "#eee6cc",
          sign * (0.28 + i * 0.13),
          1.25 + i * 0.12,
          0.22,
          1,
          1.7 - i * 0.2,
          0.15,
        );
        wing.rotation.z = -sign * (0.4 + i * 0.15);
      }
  if (look.neck === "scarf") {
    const scarf = shape(
      body,
      new THREE.TorusGeometry(0.135, 0.052, 7, 16),
      "#c16b5d",
      0,
      1.48,
      0,
    );
    scarf.rotation.x = Math.PI / 2;
    cuboid(body, 0.12, 0.42, 0.05, "#b75c50", 0.12, 1.25, -0.19);
  }
  if (look.neck === "bowtie") {
    for (const sign of [-1, 1]) {
      const bow = cylinder(
        body,
        0.005,
        0.095,
        0.13,
        "#9971ab",
        sign * 0.08,
        1.47,
        -0.19,
        4,
      );
      bow.rotation.z = (sign * Math.PI) / 2;
    }
    sphere(body, 0.04, "#b592c4", 0, 1.47, -0.21);
  }
  const partyShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.5, 18),
    partyShadowMaterial,
  );
  partyShadow.rotation.x = -Math.PI / 2;
  partyShadow.position.y = 0.08;
  partyShadow.visible = false;
  group.add(partyShadow);
  group.userData.partyShadow = partyShadow;
  const mouth = shape(
    body,
    new THREE.TorusGeometry(0.045, 0.008, 4, 12, Math.PI),
    "#8e5d4c",
    0,
    1.61,
    -0.18,
  );
  mouth.rotation.z = Math.PI;
  for (const x of [-0.075, 0.075]) {
    const brow = cuboid(body, 0.07, 0.012, 0.02, look.hair, x, 1.8, -0.19);
    brow.rotation.z = x < 0 ? 0.12 : -0.12;
  }
  for (const x of [-0.14, 0.14])
    sphere(body, 0.105, "#272f2b", x, 0.06, -0.06, 1.05, 0.28, 1.65);
  const limbs = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.34, 1.35, 0);
    body.add(arm);
    cylinder(arm, 0.085, 0.075, 0.29, look.shirt, 0, -0.14, 0);
    cylinder(arm, 0.065, 0.055, 0.28, look.skin, 0, -0.41, 0);
    sphere(arm, 0.07, look.skin, 0, -0.59, 0, 1, 1.3, 0.8);
    const leg = new THREE.Group();
    leg.position.set(side * 0.14, 0.79, 0);
    body.add(leg);
    cylinder(leg, 0.105, 0.085, 0.65, look.pants, 0, -0.32, 0);
    sphere(leg, 0.11, "#33362d", 0, -0.68, -0.055, 1, 0.55, 1.5);
    limbs.push({ arm, leg, side });
  }
  group.userData.animate = (time, moving, emote = null) => {
    body.rotation.set(0, 0, 0);
    for (const { arm, leg } of limbs) {
      arm.rotation.z = 0;
      leg.rotation.z = 0;
    }
    for (const { arm, leg, side } of limbs) {
      const angle = moving
        ? Math.sin(time * 9) * 0.55 * side
        : Math.sin(time * 1.5) * 0.025;
      arm.rotation.x = angle;
      leg.rotation.x = -angle;
    }
    body.position.y = moving
      ? Math.abs(Math.sin(time * 9)) * 0.035
      : Math.sin(time * 1.8) * 0.009;
  };
  group.userData.body = body;
  group.userData.rightArm = limbs[1].arm;
  const animateWalk = group.userData.animate;
  group.userData.animate = (time, moving, emote = null) => {
    animateWalk(time, moving);
    if (!emote) return;
    const left = limbs[0],
      right = limbs[1];
    if (emote === "wave") {
      right.arm.rotation.z = -2.4;
      right.arm.rotation.x = Math.sin(time * 9) * 0.5;
    }
    if (emote === "cheer") {
      left.arm.rotation.z = 2.5;
      right.arm.rotation.z = -2.5;
      body.position.y = Math.abs(Math.sin(time * 6)) * 0.2;
    }
    if (emote === "dance") {
      body.rotation.z = Math.sin(time * 6) * 0.15;
      left.arm.rotation.z = 1 + Math.sin(time * 5) * 0.7;
      right.arm.rotation.z = -1 + Math.sin(time * 5) * 0.7;
      left.leg.rotation.x = Math.sin(time * 6) * 0.6;
      right.leg.rotation.x = -Math.sin(time * 6) * 0.6;
    }
    if (emote === "sit") {
      body.position.y = -0.55;
      left.leg.rotation.x = -1.5;
      right.leg.rotation.x = -1.5;
    }
    if (emote === "point") {
      right.arm.rotation.x = -Math.PI / 2;
      right.arm.rotation.z = -0.1;
    }
  };
  if (name) {
    const label = textSign(group, name, 0, 2.25, 0, 1.8);
    group.userData.label = label;
  }
  return group;
}
export function disposeHuman(model) {
  model.traverse((o) => {
    o.geometry?.dispose();
    if (o.material?.map) {
      o.material.map.dispose();
      o.material.dispose();
    }
  });
}
export function createWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#b7d5d3");
  scene.fog = new THREE.Fog("#c7d9cf", 90, 245);
  const camera = new THREE.PerspectiveCamera(
    75,
    innerWidth / innerHeight,
    0.1,
    300,
  );
  camera.rotation.order = "YXZ";
  camera.position.set(0, 1.72, 13);
  const hemi = new THREE.HemisphereLight("#e4f3e5", "#69754c", 2.7);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight("#fff0c9", 3.2);
  sun.position.set(-60, 90, 30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -100,
    right: 100,
    top: 100,
    bottom: -100,
    far: 220,
  });
  sun.shadow.bias = -0.0004;
  scene.add(sun);
  shape(
    scene,
    new THREE.PlaneGeometry(210, 210),
    "#7d995e",
    0,
    -0.025,
  ).rotation.x = -Math.PI / 2;
  // Tall defensive walls, with a southern road gate and an eastern park gate.
  for (const w of VILLAGE_WALLS)
    cuboid(scene, w.w, w.h, w.d, "#8f9a89", w.x, w.y || w.h / 2, w.z);
  for (let i = -88; i <= 88; i += 5) {
    cuboid(scene, 2.5, 1.6, 3.5, "#8a9583", i, 24.6, -91);
    if (Math.abs(i) > 12) cuboid(scene, 2.5, 1.6, 3.5, "#8a9583", i, 24.6, 91);
    cuboid(scene, 3.5, 1.6, 2.5, "#8a9583", -91, 24.6, i);
    if (i < 4 || i > 35) cuboid(scene, 3.5, 1.6, 2.5, "#8a9583", 91, 24.6, i);
  }
  for (const x of [-90, 90])
    for (const z of [-90, 90]) {
      cylinder(scene, 5, 5.5, 29, "#929f8c", x, 14.5, z, 16);
      cylinder(scene, 6, 5.6, 1.6, "#778575", x, 28.5, z, 16);
      cylinder(scene, 0, 6.5, 7, "#455d53", x, 32.8, z, 16);
    }
  textSign(scene, "OPEN ROAD", 0, 15.5, 89.3, 9).rotation.y = Math.PI;
  const parkSign = textSign(scene, "GAMES & SANDBOX", 89.3, 15.5, 17, 14);
  parkSign.rotation.y = -Math.PI / 2;
  cuboid(scene, 13, 0.05, 75, "#b6b8a3", 0, 0.01, 119);
  cuboid(scene, 85, 0.05, 10, "#c9bc94", 129, 0.02, 17);
  // Main paths and square.
  cuboid(scene, 13, 0.05, 174, "#cabf98", 0, 0.015, 0);
  cuboid(scene, 173, 0.05, 10, "#c9bc94", 0, 0.02, 17);
  const plaza = cylinder(scene, 15, 15, 0.08, "#c9c1a5", 0, 0.025, 0, 48);
  for (let i = -82; i < 85; i += 3) {
    cuboid(
      scene,
      0.1,
      0.012,
      174,
      "#b6ae91",
      i % 2 === 0 ? -4.5 : 4.5,
      0.051,
      0,
    );
  }
  const fountain = cylinder(scene, 3, 3.3, 0.65, "#aaa78e", 0, 0.32, 0, 32);
  cylinder(scene, 2.7, 2.7, 0.05, "#78b5bd", 0, 0.67, 0, 32);
  cylinder(scene, 0.4, 0.65, 2.3, "#b9b69b", 0, 1.2, 0);
  cylinder(scene, 1.8, 1.3, 0.25, "#c7c0a7", 0, 2.3, 0, 24);
  cylinder(scene, 1.5, 1.5, 0.04, "#78b5bd", 0, 2.45, 0, 24);
  sphere(scene, 0.6, "#b8c6a4", 0, 2.9, 0);
  const flowers = [];
  function tree(x, z, scale = 1) {
    const tree = new THREE.Group();
    tree.position.set(x, 0, z);
    tree.scale.setScalar(scale);
    scene.add(tree);
    cylinder(tree, 0.2, 0.36, 3.9, "#766046", 0, 1.9);
    sphere(tree, 2, "#5c854f", 0, 4.1, 0, 1, 1.2, 1);
    sphere(tree, 1.6, "#719657", 1.2, 4.5, 0.3);
    sphere(tree, 1.6, "#87a763", -0.9, 4.9, 0.6);
  }
  for (let i = 0; i < 65; i++) {
    let x = Math.sin(i * 73.13) * 80,
      z = Math.cos(i * 41.77) * 80;
    if (
      Math.abs(x) < 13 ||
      Math.abs(z - 17) < 8 ||
      Math.hypot(x - ARENA.x, z - ARENA.z) < 29 ||
      HOUSES.some(
        (h) =>
          Math.abs(x - h.x) < h.w / 2 + 3 && Math.abs(z - h.z) < h.d / 2 + 3,
      )
    )
      continue;
    tree(x, z, 0.8 + (i % 4) * 0.15);
  }
  const roofColors = [
    "#966a52",
    "#5c7769",
    "#b78662",
    "#7a6984",
    "#647d8c",
    "#8b604b",
  ];
  HOUSES.forEach((h, index) => {
    const group = new THREE.Group();
    group.position.set(h.x, 0, h.z);
    scene.add(group);
    const style = index % 6,
      height = 4.1 + h.style * 0.45;
    const plaster = [
      "#e2d1ac",
      "#d7cfb4",
      "#c4cfd3",
      "#d4bfd1",
      "#c8d6b4",
      "#d6be9f",
    ][style];
    for (const wall of houseWalls(h))
      cuboid(
        group,
        wall.w,
        wall.h,
        wall.d,
        plaster,
        wall.x - h.x,
        wall.y || wall.h / 2,
        wall.z - h.z,
      );
    for (let j = 0; j < Math.ceil(h.w / 0.7); j++)
      cuboid(
        group,
        0.68,
        0.08,
        h.d,
        "#a28b65",
        -h.w / 2 + 0.35 + j * 0.7,
        0.02,
        0,
      );
    if (style === 3) {
      const roof = cylinder(
        group,
        0.4,
        Math.max(h.w, h.d) * 0.78,
        3.5,
        roofColors[style],
        0,
        height + 1.75,
        0,
        8,
      );
      roof.rotation.y = Math.PI / 8;
    } else if (style === 4) {
      cuboid(
        group,
        h.w + 1,
        0.35,
        h.d + 1,
        roofColors[style],
        0,
        height + 0.1,
        0,
      );
      cuboid(
        group,
        h.w + 0.7,
        0.3,
        0.3,
        "#eee3c8",
        0,
        height + 0.4,
        h.d / 2 + 0.3,
      );
    } else {
      const roofShape = new THREE.Shape();
      roofShape.moveTo(-h.w / 2 - 0.65, 0);
      roofShape.lineTo(style === 2 ? -h.w * 0.2 : 0, style === 1 ? 4 : 2.6);
      roofShape.lineTo(h.w / 2 + 0.65, 0);
      roofShape.closePath();
      shape(
        group,
        new THREE.ExtrudeGeometry(roofShape, {
          depth: h.d + 1.1,
          bevelEnabled: false,
        }),
        roofColors[style],
        0,
        height,
        -h.d / 2 - 0.55,
      );
    }
    for (const x of [-h.w / 2 + 0.15, h.w / 2 - 0.15])
      cuboid(group, 0.2, height, 0.3, "#6d604a", x, height / 2, h.d / 2 + 0.04);
    // Open doorway, lintel and doormat; no hidden wall across the entrance.
    for (const x of [-1.4, 1.4])
      cuboid(group, 0.16, 2.9, 0.25, "#6a5c43", x, 1.45, h.d / 2 + 0.08);
    cuboid(group, 2.95, 0.18, 0.28, "#6a5c43", 0, 2.88, h.d / 2 + 0.08);
    cuboid(group, 2, 0.025, 1, "#665d44", 0, 0.08, h.d / 2 - 0.4);
    for (const x of [-h.w * 0.32, h.w * 0.32])
      for (const z of [-h.d / 2 - 0.18, h.d / 2 + 0.18]) {
        cuboid(group, 1.3, 1.6, 0.1, "#736b51", x, 2.6, z);
        cuboid(group, 1.05, 1.34, 0.12, "#a9c9c5", x, 2.6, z);
        cuboid(group, 0.07, 1.4, 0.14, "#eee0b9", x, 2.6, z);
        cuboid(group, 1.1, 0.07, 0.14, "#eee0b9", x, 2.6, z);
        cuboid(group, 1.5, 0.25, 0.6, "#87694a", x, 1.55, z);
        for (let j = 0; j < 3; j++) {
          sphere(group, 0.21, "#7c985d", x - 0.45 + j * 0.45, 1.8, z);
          sphere(
            group,
            0.08,
            ["#ecc391", "#d996a6", "#d7b8e1"][index % 3],
            x - 0.45 + j * 0.45,
            2,
            z,
          );
        }
      }
    // Different furnishings for a home, cafe, library, workshop, inn and studio.
    const rug = cylinder(
      group,
      2,
      2,
      0.015,
      ["#9c6860", "#7d9486", "#9a8ca4"][index % 3],
      0,
      0.08,
      0,
      24,
    );
    rug.scale.z = 0.7;
    const tableX = -h.w * 0.25,
      back = -h.d * 0.25;
    if (style === 2) {
      for (const x of [-h.w / 2 + 0.5, h.w / 2 - 0.5]) {
        cuboid(group, 0.7, 3, h.d * 0.65, "#806c4e", x, 1.5, -0.5);
        for (let row = 0; row < 4; row++)
          for (let j = 0; j < 7; j++)
            cuboid(
              group,
              0.78,
              0.5,
              0.18,
              ["#8d6b59", "#768575", "#8f839e", "#b09c68"][j % 4],
              x,
              0.45 + row * 0.65,
              -h.d * 0.28 + j * 0.6,
            );
      }
    } else if (style === 3) {
      cuboid(group, h.w * 0.65, 0.2, 1.5, "#82694c", 0, 1, -h.d / 2 + 1.1);
      for (let j = 0; j < 4; j++)
        cylinder(
          group,
          0.3,
          0.35,
          0.8,
          ["#a68b6b", "#b3aaa0"][j % 2],
          -2 + j * 1.1,
          1.5,
          -h.d / 2 + 1.1,
        );
    } else {
      cuboid(group, 2.6, 0.2, 1.6, "#8b7251", tableX, 0.9, back);
      for (const dx of [-1, 1])
        for (const dz of [-0.6, 0.6])
          cuboid(
            group,
            0.12,
            0.8,
            0.12,
            "#6c5b42",
            tableX + dx,
            0.4,
            back + dz,
          );
      for (const dz of [-1.4, 1.4]) {
        for (const dx of [-0.3, 0.3])
          for (const legZ of [-0.27, 0.27])
            cuboid(
              group,
              0.09,
              0.46,
              0.09,
              "#615e49",
              tableX + dx,
              0.25,
              back + dz + legZ,
            );
        cuboid(group, 0.85, 0.1, 0.8, "#766c51", tableX, 0.5, back + dz);
        cuboid(
          group,
          0.85,
          0.85,
          0.12,
          "#766c51",
          tableX,
          0.9,
          back + dz + (dz < 0 ? -0.35 : 0.35),
        );
      }
    }
    if (style === 0 || style === 4) {
      cuboid(group, 1.8, 0.35, 3, "#77634a", h.w * 0.25, 0.3, -h.d * 0.22);
      cuboid(
        group,
        1.75,
        0.22,
        2.9,
        style === 0 ? "#9ba78a" : "#9e839a",
        h.w * 0.25,
        0.57,
        -h.d * 0.22,
      );
      cuboid(
        group,
        1.5,
        0.18,
        0.65,
        "#ebe1c8",
        h.w * 0.25,
        0.77,
        -h.d * 0.22 - 1,
      );
    }
    if (style === 1) {
      for (const x of [-2, 2]) {
        cuboid(group, 1.8, 0.7, 1, "#89745a", x, 0.35, -h.d * 0.25);
        cylinder(group, 0.22, 0.25, 0.35, "#e9ddbc", x, 0.9, -h.d * 0.25);
      }
    }
    if (style === 5) {
      cuboid(group, 2, 0.1, 1, "#8f7756", h.w * 0.25, 1.3, -h.d * 0.25);
      const artwork = cuboid(
        group,
        1.4,
        1.4,
        0.08,
        "#9ba8b8",
        h.w * 0.25,
        2.1,
        -h.d * 0.25 - 0.1,
      );
      sphere(group, 0.3, "#b98d6a", -h.w * 0.25, 1.1, 0);
    }
    textSign(
      group,
      ["HOME", "TEA HOUSE", "LIBRARY", "WORKSHOP", "INN", "STUDIO"][style],
      0,
      3.4,
      h.d / 2 + 0.2,
      3.1,
    );
    if (style !== 4)
      cuboid(group, 0.8, 2.2, 0.9, "#a7a08b", h.w * 0.25, height + 1.3, 0);
  });
  // Market stalls, produce, benches, lamps and laundry.
  for (let i = 0; i < 6; i++) {
    const x = i % 2 ? 10 : -11,
      z = -32 + Math.floor(i / 2) * 14;
    for (const dx of [-2, 2])
      for (const dz of [-1.3, 1.3])
        cylinder(scene, 0.07, 0.08, 3.1, "#806c4c", x + dx, 1.55, z + dz);
    cuboid(scene, 4.6, 0.2, 3.3, i % 2 ? "#bd8570" : "#e2cc8c", x, 3.1, z);
    cuboid(scene, 4, 1, 2, "#9e7e55", x, 0.5, z);
    for (let j = 0; j < 15; j++)
      sphere(
        scene,
        0.17,
        ["#c78758", "#a2b064", "#d1a547"][i % 3],
        x - 1.5 + (j % 5) * 0.7,
        1.14,
        z - 0.6 + Math.floor(j / 5) * 0.55,
      );
  }
  for (const z of [-65, -40, 35, 65])
    for (const x of [-9, 9]) {
      cylinder(scene, 0.08, 0.12, 4.8, "#4e5b45", x, 2.4, z);
      sphere(scene, 0.35, "#f9e2a0", x, 4.8, z, 0.75, 1.1, 0.75);
      cylinder(scene, 0.4, 0.1, 0.4, "#4a5c48", x, 5.2, z);
      cuboid(scene, 2, 0.15, 0.65, "#8d7955", x * 1.5, 0.65, z);
      cuboid(scene, 2, 0.65, 0.12, "#8d7955", x * 1.5, 1, z + 0.35);
      for (const dx of [-0.7, 0.7])
        cuboid(scene, 0.12, 0.65, 0.5, "#4a5943", x * 1.5 + dx, 0.3, z);
    }
  // Park pond and reeds.
  const pond = cylinder(scene, 7, 7, 0.05, "#86b8b2", -60, 0.035, 58, 40);
  pond.scale.z = 0.7;
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    sphere(
      scene,
      0.6,
      "#a6ad8c",
      -60 + Math.cos(a) * 7.2,
      0.2,
      58 + Math.sin(a) * 5,
      1,
      0.6,
      0.8,
    );
  }
  // Arena on a raised, colorful courtyard; it is reachable from the main road.
  cuboid(scene, 45, 0.1, 45, "#c2bca4", ARENA.x, 0.04, ARENA.z);
  cuboid(scene, 8, 0.06, 90, "#c9bc94", ARENA.x, 0.03, 43);
  // Dedicated stadium: terraced seating, floodlights and entry arches.
  for (const side of [-1, 1])
    for (let row = 0; row < 4; row++) {
      cuboid(
        scene,
        3,
        0.7 + row * 0.65,
        48,
        "#a9a99a",
        ARENA.x + side * (25 + row * 2.5),
        (0.7 + row * 0.65) / 2,
        ARENA.z,
      );
      for (let seat = 0; seat < 15; seat++)
        cuboid(
          scene,
          0.9,
          0.18,
          1.4,
          row % 2 ? "#7b9c88" : "#b29573",
          ARENA.x + side * (25 + row * 2.5),
          0.85 + row * 0.65,
          ARENA.z - 21 + seat * 3,
        );
    }
  for (const x of [ARENA.x - 24, ARENA.x + 24])
    for (const z of [-25, 25]) {
      cylinder(scene, 0.13, 0.18, 12, "#6f7d75", x, 6, z);
      cuboid(scene, 3, 0.6, 0.5, "#e4e8cb", x, 12, z);
    }
  textSign(scene, "WILLOW GAMES", ARENA.x, 6, -24, 15);
  const tiles = [];
  for (let x = 0; x < 8; x++)
    for (let z = 0; z < 8; z++) {
      const tile = cuboid(
        scene,
        4.94,
        0.025,
        4.94,
        "#b2b49b",
        ARENA.x - 17.5 + x * 5,
        0.11,
        ARENA.z - 17.5 + z * 5,
      );
      tiles.push({ mesh: tile, color: (x + z * 3) % 4 });
    }
  for (const x of [ARENA.x - 22, ARENA.x + 22]) {
    cylinder(scene, 0.18, 0.23, 7, "#7a785a", x, 3.5, ARENA.z - 22);
    const flag = cuboid(
      scene,
      2.8,
      1.5,
      0.05,
      "#b67c64",
      x + 1.4,
      6,
      ARENA.z - 22,
    );
  }
  textSign(scene, "VILLAGE GAMES", ARENA.x, 4.2, ARENA.z - 22, 12);
  cylinder(scene, 0.5, 0.65, 1, "#b68c55", 7, 3, 8);
  cylinder(scene, 0.12, 0.12, 3.5, "#776d54", 7, 1.75, 8);
  textSign(scene, "RING ME · E", 7, 4.2, 8, 3);
  cylinder(scene, 1.8, 1.8, 0.3, "#9cafc2", 155, 0.15, 115, 24);
  cylinder(scene, 1.45, 1.45, 0.08, "#cbe6a3", 155, 0.34, 115, 24);
  textSign(scene, "BOING", 155, 1, 116, 2);
  const dance = cylinder(scene, 2.5, 2.5, 0.08, "#9e85a8", -21, 0.05, 18, 24);
  textSign(scene, "DANCE · E", -21, 1.2, 18, 3);
  scene.updateMatrixWorld(true);
  const batches = new Map(),
    remove = [];
  scene.traverse((o) => {
    if (o.isMesh && !o.material.map && !tiles.some((t) => t.mesh === o)) {
      const geometry = (
        o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
      ).applyMatrix4(o.matrixWorld);
      const key = o.material;
      let batch = batches.get(key);
      if (!batch) {
        batch = [];
        batches.set(key, batch);
      }
      batch.push(geometry);
      remove.push(o);
    }
  });
  for (const o of remove) {
    o.parent.remove(o);
    o.geometry.dispose();
  }
  for (const [material, geometries] of batches) {
    const merged = new THREE.BufferGeometry();
    for (const name of ["position", "normal", "uv"]) {
      const total = geometries.reduce(
        (n, g) => n + (g.attributes[name]?.array.length || 0),
        0,
      );
      if (!total) continue;
      const data = new Float32Array(total);
      let offset = 0;
      for (const g of geometries) {
        const a = g.attributes[name]?.array;
        if (a) {
          data.set(a, offset);
          offset += a.length;
        }
      }
      merged.setAttribute(
        name,
        new THREE.BufferAttribute(data, name === "uv" ? 2 : 3),
      );
    }
    for (const g of geometries) g.dispose();
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
  // Arena tiles change color during Color call; keep these separate from the static batch.

  // Small birds and roaming villagers.
  const birds = Array.from({ length: 9 }, (_, i) => {
    const b = new THREE.Group();
    const left = cuboid(b, 0.7, 0.025, 0.18, "#627264", -0.3, 0, 0),
      right = cuboid(b, 0.7, 0.025, 0.18, "#627264", 0.3, 0, 0);
    scene.add(b);
    return { b, left, right, index: i };
  });
  const villagers = Array.from({ length: 22 }, (_, i) => {
    const colors = ["#a3765f", "#7c8f69", "#798e9a", "#c2a76b", "#9e879e"];
    const model = human({
      ...DEFAULT_APPEARANCE,
      shirt: colors[i % 5],
      skin: ["#d1a47b", "#a57151", "#e1bc97", "#755342"][i % 4],
      hair: ["#42372c", "#a78551", "#a8a496"][i % 3],
      hairStyle: i % 4 === 0 ? "long" : "short",
    });
    scene.add(model);
    return model;
  });
  const activity = new THREE.Group();
  scene.add(activity);
  let activityKey = "";
  function clearActivity() {
    while (activity.children.length) {
      const c = activity.children[0];
      activity.remove(c);
      c.traverse((o) => {
        o.geometry?.dispose();
        if (o.material?.map) {
          o.material.map.dispose();
          o.material.dispose();
        }
      });
    }
  }
  function activityMarker(x, z, color, scale = 1) {
    const m = shape(
      activity,
      new THREE.TorusGeometry(1, 0.12, 8, 24),
      color,
      x,
      1,
      z,
    );
    m.scale.setScalar(scale);
    m.rotation.x = -Math.PI / 2;
    return m;
  }
  function gameVisual(round, game, selfId, now) {
    const member = round?.players.find((p) => p.id === selfId);
    const key =
      game && member && !round.results
        ? `${round.start}:${member.progress}:${game.type}`
        : "";
    if (key !== activityKey) {
      clearActivity();
      activityKey = key;
    }
    tiles.forEach((t) => {
      t.mesh.receiveShadow = !member;
      t.mesh.material = mat(
        game?.type === "color" && member && !round.results
          ? GAME_COLORS[t.color]
          : game && member
            ? {
                coin: "#58868a",
                checkpoint: "#709d79",
                survival: "#8c718a",
                zone: "#687e9f",
                memory: "#707f9a",
                reaction: "#907263",
                sprint: "#698aa0",
                orbit: "#7a8d6b",
              }[game.type] || "#b2b49b"
            : "#b2b49b",
      );
    });
    if (!key || round.results || now < round.start) return;
    const elapsed = Math.max(0, (now - round.start) / 1000);
    if (!activity.children.length) {
      if (["coin", "checkpoint", "memory"].includes(game.type)) {
        const indices =
          game.type === "coin"
            ? Array.from({ length: 12 }, (_, i) => i).filter(
                (i) => !member.collected?.includes(i),
              )
            : game.type === "memory" && elapsed < 6
              ? Array.from({ length: 5 }, (_, i) => i)
              : [member.progress];
        for (const index of indices) {
          const p = gamePoint(game, index);
          if (game.type !== "memory" || elapsed < 6) {
            activityMarker(
              p.x,
              p.z,
              game.type === "coin" ? "#ffdc72" : "#9af3cd",
            );
            if (game.type === "memory")
              textSign(activity, String(index + 1), p.x, 2.7, p.z, 1.2);
          }
        }
      }
      if (game.type === "survival")
        for (const h of hazards(game, elapsed))
          sphere(activity, 0.8, "#d76659", h.x, 0.85, h.z);
      if (game.type === "zone" || game.type === "orbit")
        activityMarker(ARENA.x, ARENA.z, "#b3f59e", 3);
      if (game.type === "sprint") {
        const target = member.progress % 2 ? 1 : -1;
        for (const sign of [-1, 1]) {
          const x = ARENA.x + sign * 14,
            color = sign === target ? "#b8e7a0" : "#8fa0af";
          cylinder(activity, 0.14, 0.16, 3.5, color, x, 1.75, ARENA.z);
          sphere(activity, 0.35, color, x, 3.6, ARENA.z);
        }
        const ring = activityMarker(
          ARENA.x + target * 14,
          ARENA.z,
          "#aedbf1",
          1.8,
        );
        ring.rotation.x = 0;
        ring.position.y = 2;
        ring.userData.gateRing = true;
      }
    }
    if (game.type === "memory" && elapsed >= 6 && activity.children.length)
      clearActivity();
    if (game.type === "survival")
      hazards(game, elapsed).forEach((h, i) =>
        activity.children[i]?.position.set(h.x, 0.85, h.z),
      );
    if (game.type === "zone") {
      const p = zonePoint(game, elapsed);
      activity.children[0]?.position.set(p.x, 0.18, p.z);
      if (activity.children[0]) activity.children[0].rotation.x = -Math.PI / 2;
    } else if (game.type === "orbit") {
      activity.children[0]?.position.set(
        ARENA.x + Math.cos(elapsed * 0.4 * game.difficulty) * 12,
        0.18,
        ARENA.z + Math.sin(elapsed * 0.4 * game.difficulty) * 12,
      );
      if (activity.children[0]) activity.children[0].rotation.x = -Math.PI / 2;
    } else if (game.type === "sprint") {
      for (const m of activity.children)
        if (m.userData.gateRing) m.rotation.z = elapsed;
    } else if (!["survival", "color", "reaction", "sprint"].includes(game.type))
      for (const m of activity.children) {
        if (!m.material?.map) m.rotation.z = elapsed * 1.5;
        m.position.y = 1 + Math.sin(elapsed * 3) * 0.15;
      }
  }
  let npcStates = null;
  function ingestNPCs(states) {
    npcStates = states;
    for (const n of states) {
      const i = n.index;
      if (!villagers[i].userData.named) {
        scene.remove(villagers[i]);
        disposeHuman(villagers[i]);
        villagers[i] = human(n.appearance, n.name);
        villagers[i].userData.named = true;
        scene.add(villagers[i]);
      }
    }
  }
  function update(time) {
    villagers.forEach((v, i) => {
      const n = npcStates?.find((n) => n.index === i);
      const p = n || npcPosition(i, time);
      v.visible = !n?.ragdoll;
      v.position.lerp(new THREE.Vector3(p.x, p.y || 0, p.z), 0.28);
      v.rotation.y = p.yaw;
      v.userData.animate(
        time,
        n ? Math.hypot(n.vx, n.vz) > 0.15 : true,
        n?.state === "angry" ? "point" : null,
      );
      if (v.userData.label) v.userData.label.lookAt(camera.position);
    });
    birds.forEach(({ b, left, right, index: i }) => {
      const t = time * 0.15 + i;
      b.position.set(
        Math.cos(t) * 50,
        15 + Math.sin(t * 1.5) * 3,
        Math.sin(t) * 50,
      );
      b.rotation.y = -t;
      left.rotation.z = Math.sin(time * 6 + i) * 0.5;
      right.rotation.z = -left.rotation.z;
    });
  }
  function resize() {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  }
  resize();
  window.addEventListener("resize", resize);
  const exploration = createExploration(scene, {
    shape,
    cuboid,
    sphere,
    cylinder,
    textSign,
    mat,
    human,
  });
  const atmosphere = createAtmosphere(scene, renderer, sun, hemi);
  return {
    atmosphere,
    ingestNPCs,
    renderer,
    scene,
    camera,
    update,
    gameVisual,
    human,
    disposeHuman,
    exploration,
  };
}
export function createPreview(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setSize(170, 300, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(35, 170 / 300, 0.1, 20);
  camera.position.set(0, 1.2, 4.1);
  camera.lookAt(0, 1, 0);
  scene.add(new THREE.HemisphereLight("#ffffff", "#889877", 3));
  const light = new THREE.DirectionalLight("#ffefda", 3);
  light.position.set(2, 4, 4);
  scene.add(light);
  let model;
  return {
    set(look) {
      if (model) {
        scene.remove(model);
        disposeHuman(model);
      }
      model = human(look);
      model.rotation.y = Math.PI + 0.2;
      scene.add(model);
    },
    render(time) {
      if (model) {
        model.rotation.y = Math.PI + Math.sin(time * 0.6) * 0.3;
        model.userData.animate(time, false);
      }
      renderer.render(scene, camera);
    },
  };
}
