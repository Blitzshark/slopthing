import * as T from "three";
import { Sky } from "three/addons/objects/Sky.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
const W = globalThis.BattleWorld,
  V = T.Vector3;
const solidMat = (color, roughness = 0.8, metalness = 0.15) =>
  new T.MeshStandardMaterial({ color, roughness, metalness });
function cube(m, x, y, z, w, h, d, round = 0) {
  const g = round
      ? new RoundedBoxGeometry(w, h, d, 2, round)
      : new T.BoxGeometry(w, h, d),
    uv = g.attributes.uv,
    n = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const nx = Math.abs(n.getX(i)),
      ny = Math.abs(n.getY(i));
    uv.setXY(
      i,
      (uv.getX(i) * (nx > 0.6 ? d : w)) / 3,
      (uv.getY(i) * (ny > 0.6 ? d : h)) / 3,
    );
  }
  const obj = new T.Mesh(g, m);
  obj.position.set(x, y, z);
  obj.castShadow = obj.receiveShadow = true;
  return obj;
}
function beam(group, m, a, b, width = 0.08) {
  const d = new V().subVectors(b, a),
    mesh = new T.Mesh(new T.CylinderGeometry(width, width, d.length(), 6), m);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new V(0, 1, 0), d.normalize());
  mesh.castShadow = true;
  group.add(mesh);
  return mesh;
}
export function buildBattlefield(view, map) {
  const group = new T.Group(),
    rng = globalThis.RaidCore.rng(7182 + map.id.length),
    floor = (x, z) => W.ground(map, x, z),
    materials = {},
    batch = new T.Group(),
    h = map.theme;
  function pbr(
    id,
    color = "#ffffff",
    repeat = 1,
    roughness = 0.9,
    metalness = 0,
  ) {
    const m = new T.MeshStandardMaterial({ color, roughness, metalness });
    for (const [name, key] of [
      ["map", "color"],
      ["normalMap", "normal"],
    ]) {
      const tex = view.assets[id + "-" + key].clone();
      tex.wrapS = tex.wrapT = T.RepeatWrapping;
      tex.repeat.set(repeat, repeat);
      tex.needsUpdate = true;
      m[name] = tex;
    }
    m.normalScale.set(0.16, 0.16);
    return m;
  }
  const groundMat = pbr(
      h === "grass" ? "grass" : h === "sand" ? "sand" : "dirt",
      h === "wet" ? "#869397" : h === "sand" ? "#e4d7b9" : "#dedfcb",
      h === "wet" ? 64 : 72,
      h === "wet" ? 0.82 : 0.98,
      0,
    ),
    concrete = pbr("dirt", h === "sand" ? "#c4bdad" : "#a9b0ab", 1.5, 0.96),
    metal = solidMat("#495657", 0.68, 0.45),
    sandbag = pbr("dirt", "#aaa283", 1, 0.98),
    dark = solidMat("#283538", 0.65, 0.65),
    wood = solidMat("#7e7460", 0.92);
  // Scans retain their fine surface detail at metre scale. Concrete and port
  // hardstanding use the neutral luminance of the dirt scan, with dry normals.
  function neutralScan(mat, saturation = 0.08) {
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        "#include <map_fragment>\nfloat fieldLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));diffuseColor.rgb=mix(vec3(fieldLuma),diffuseColor.rgb,"+saturation.toFixed(2)+");",
      );
    };
    mat.customProgramCacheKey = () => "neutral-field-" + saturation;
  }
  neutralScan(concrete, h === "sand" ? 0.32 : 0.08);
  concrete.normalScale.set(0.075, 0.075);
  if (h === "wet") {
    neutralScan(groundMat, 0.06);
    groundMat.normalScale.set(0.065, 0.065);
  }
  const sizeX = 220,
    sizeZ = 190,
    geo = new T.PlaneGeometry(sizeX, sizeZ, 176, 152);
  geo.rotateX(-Math.PI / 2);
  const positions = geo.attributes.position,
    colors = [];
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i),
      z = positions.getZ(i),
      b = map.bounds,
      out = Math.max(
        0,
        Math.abs(x) - Math.max(Math.abs(b.x0), b.x1),
        Math.abs(z) - Math.max(Math.abs(b.z0), b.z1),
      );
    let y = floor(x, z);
    if (out > 0)
      y +=
        (h === "sand" ? 9 : 4) *
        (1 - Math.exp(-out * 0.07)) *
        (0.7 + 0.3 * Math.sin(x * 0.08 + z * 0.07));
    positions.setY(i, y);
    const tone = 0.92 + Math.sin(x * 0.17 + z * 0.11) * 0.04;
    colors.push(tone, tone, tone);
  }
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  groundMat.vertexColors = true;
  const terrain = new T.Mesh(geo, groundMat);
  terrain.receiveShadow = true;
  group.add(terrain);
  // Vehicle tracks and supply roads follow the same terrain as the collision model.
  const roadMat = pbr(
    "dirt",
    h === "wet" ? "#616e73" : "#d4c8aa",
    1,
    h === "wet" ? 0.88 : 0.98,
    0,
  );
  roadMat.normalScale.set(0.065, 0.065);
  if (h === "wet") neutralScan(roadMat, 0.04);
  const roads =
    h === "grass"
      ? [
          [
            [-49, 28],
            [-25, 28],
            [-25, 6],
            [17, 6],
            [28, -25],
          ],
          [
            [-25, 6],
            [-25, -14],
            [-17, -15],
          ],
        ]
      : h === "sand"
        ? [
            [
              [-50, -28],
              [-8, -28],
              [-8, -4],
              [40, -4],
              [40, 28],
            ],
            [
              [40, -4],
              [30, -14],
            ],
          ]
        : [
            [
              [-49, 27],
              [0, 27],
              [0, -28],
              [49, -28],
            ],
            [
              [-49, -4],
              [45, -4],
            ],
          ];
  for (const points of roads)
    for (let j = 0; j < points.length - 1; j++) {
      const a = points[j],
        b = points[j + 1],
        dx = b[0] - a[0],
        dz = b[1] - a[1],
        length = Math.hypot(dx, dz),
        count = Math.ceil(length),
        p = [],
        uvs = [],
        indices = [];
      for (let n = 0; n <= count; n++) {
        const t = n / count,
          x = a[0] + dx * t,
          z = a[1] + dz * t;
        for (const side of [-1, 1]) {
          const px = x - (dz / length) * 2.1 * side,
            pz = z + (dx / length) * 2.1 * side;
          p.push(px, floor(px, pz) + 0.025, pz);
          uvs.push(side === -1 ? 0 : 1.4, n / 3);
        }
      }
      for (let n = 0; n < count; n++) {
        const i = n * 2;
        indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
      }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
      g.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
      g.setIndex(indices);
      g.computeVertexNormals();
      const m = new T.Mesh(g, roadMat);
      m.receiveShadow = true;
      group.add(m);
    }
  // Every building has a real doorway and a roof. Lintels stay above player collision.
  let bagTransforms = [];
  for (const w of map.walls) {
    if (w.kind === "sandbag") {
      const alongX = w.w > w.d,
        length = alongX ? w.w : w.d,
        count = Math.floor(length / 0.75);
      for (let row = 0; row < 4; row++)
        for (let n = 0; n < count; n++) {
          const x =
              w.x +
              (alongX ? (n - (count - 1) / 2) * 0.76 + (row % 2) * 0.25 : 0),
            z =
              w.z +
              (alongX ? 0 : (n - (count - 1) / 2) * 0.76 + (row % 2) * 0.25);
          bagTransforms.push({
            x,
            y: w.y + 0.19 + row * 0.29,
            z,
            rotation: alongX ? 0 : Math.PI / 2,
          });
        }
      continue;
    }
    batch.add(
      cube(
        w.kind === "roof" ? metal : concrete,
        w.x,
        w.y + w.h / 2,
        w.z,
        w.w,
        w.h,
        w.d,
        0.055,
      ),
    );
  }
  if (bagTransforms.length) {
    const bags = new T.InstancedMesh(
        new RoundedBoxGeometry(0.8, 0.35, 0.65, 2, 0.12),
        sandbag,
        bagTransforms.length,
      ),
      dummy = new T.Object3D();
    bags.castShadow = bags.receiveShadow = true;
    for (const [i, q] of bagTransforms.entries()) {
      dummy.position.set(q.x, q.y, q.z);
      dummy.rotation.y = q.rotation;
      dummy.updateMatrix();
      bags.setMatrixAt(i, dummy.matrix);
    }
    group.add(bags);
  }
  const trim = solidMat(h === "sand" ? "#888675" : "#596661", 0.92, 0.04),
    hazard = solidMat("#b5a56a", 0.9, 0.05);
  for (const [buildingIndex, b] of map.buildings.entries()) {
    batch.add(
      cube(concrete, b.x, 0.02, b.z, b.w + 0.35, 0.15, b.d + 0.35, 0.02),
    );
    for (const x of [b.x - 1.48, b.x + 1.48])
      batch.add(cube(dark, x, 1.45, b.z + b.d / 2 + 0.24, 0.09, 2.8, 0.1));
    const doorLamp = new T.Mesh(
      new T.BoxGeometry(0.7, 0.11, 0.14),
      new T.MeshStandardMaterial({
        color: "#d8c9a5",
        emissive: "#ffb263",
        emissiveIntensity: 2,
      }),
    );
    doorLamp.position.set(b.x, 3.05, b.z + b.d / 2 + 0.22);
    group.add(doorLamp);
    // Imported baked-concrete wall modules dress selected bunker facades.
    if (view.assets["window-module"]) {
      const decor = view.instance("window-module", 1.45);
      decor.position.set(b.x - b.w * 0.25, 1.2, b.z + b.d / 2 + 0.24);
      decor.rotation.y = Math.PI;
      group.add(decor);
    }
    // Foundation bands, precast seams and roof equipment give each bunker a
    // functional scale while keeping the shared collision shell untouched.
    for (const side of [-1, 1]) {
      batch.add(cube(trim, b.x + side * (b.w / 4 + 0.7), 0.3,
        b.z + b.d / 2 + 0.215, (b.w - 2.8) / 2, 0.5, 0.045));
      batch.add(cube(trim, b.x + side * b.w / 2, b.h / 2,
        b.z + b.d / 2 + 0.22, 0.15, b.h, 0.08));
      batch.add(cube(hazard, b.x + side * 1.49, 0.4,
        b.z + b.d / 2 + 0.3, 0.12, 0.7, 0.04));
      batch.add(cube(trim, b.x + side * (b.w / 2 + 0.22), 0.3,
        b.z, 0.06, 0.5, b.d));
    }
    batch.add(cube(trim, b.x, b.h + 0.13, b.z + b.d / 2 + 0.38,
      b.w + 0.9, 0.24, 0.12));
    for (let x = b.x - b.w / 2; x < b.x + b.w / 2; x += 1.2)
      batch.add(cube(dark, x, b.h + 0.32, b.z, 0.035, 0.04, b.d + 0.8));
    for (let z = b.z - b.d / 2 + 1.5; z < b.z + b.d / 2; z += 2.5)
      batch.add(cube(trim, b.x + b.w / 2 + 0.21, b.h / 2, z,
        0.018, b.h - 0.2, 0.025));
    const ventX = b.x + b.w / 2 + 0.24;
    batch.add(cube(dark, ventX, 2.1, b.z, 0.06, 0.85, 1.45));
    for (let y = 1.75; y < 2.5; y += 0.12)
      batch.add(cube(metal, ventX + 0.045, y, b.z, 0.04, 0.045, 1.35));
    batch.add(cube(metal, b.x + b.w * 0.28, b.h + 0.68, b.z - b.d * 0.2,
      1.6, 0.7, 1.2, 0.04));
    for (let y = b.h + 0.4; y < b.h + 0.95; y += 0.13)
      batch.add(cube(dark, b.x + b.w * 0.28, y, b.z - b.d * 0.2 + 0.61,
        1.45, 0.035, 0.03));
    const sign = document.createElement("canvas");
    sign.width = 512; sign.height = 160;
    const ink = sign.getContext("2d");
    ink.fillStyle = "#303b38"; ink.fillRect(0, 0, 512, 160);
    ink.strokeStyle = "#b0b2a1"; ink.lineWidth = 5; ink.strokeRect(9, 9, 494, 142);
    ink.fillStyle = "#e1deca"; ink.font = "bold 55px monospace";
    ink.fillText(["COMMAND", "SIGNALS", "BARRACKS"][buildingIndex % 3], 26, 72);
    ink.font = "22px monospace";
    ink.fillText((h === "wet" ? "PORT SECURITY" : h === "sand" ? "RESTRICTED / INDUSTRIAL" : "KESTREL / OPERATIONS") + "  0" + (buildingIndex + 1), 27, 117);
    const signTex = new T.CanvasTexture(sign);
    signTex.colorSpace = T.SRGBColorSpace;
    const board = new T.Mesh(new T.PlaneGeometry(2.2, 0.69),
      new T.MeshStandardMaterial({ map: signTex, roughness: 0.96, metalness: 0 }));
    board.position.set(b.x + b.w * 0.28, 2.25, b.z + b.d / 2 + 0.225);
    group.add(board);
  }
  // A fence and terrain banks mark the playable perimeter without an invisible edge.
  const fencePts = [],
    bounds = map.bounds;
  for (const side of [0, 1, 2, 3]) {
    const alongX = side < 2,
      length = alongX ? bounds.x1 - bounds.x0 : bounds.z1 - bounds.z0,
      n = Math.ceil(length / 5);
    for (let i = 0; i <= n; i++) {
      const x = alongX
          ? bounds.x0 + (length * i) / n
          : side === 2
            ? bounds.x0 - 0.2
            : bounds.x1 + 0.2,
        z = alongX
          ? side === 0
            ? bounds.z0 - 0.2
            : bounds.z1 + 0.2
          : bounds.z0 + (length * i) / n,
        y = floor(x, z);
      batch.add(cube(dark, x, y + 1.05, z, 0.055, 2.1, 0.055));
      if (i < n) {
        const nx = alongX ? bounds.x0 + (length * (i + 1)) / n : x,
          nz = alongX ? z : bounds.z0 + (length * (i + 1)) / n;
        for (const level of [0.7, 1.25, 1.85])
          fencePts.push(x, y + level, z, nx, floor(nx, nz) + level, nz);
      }
    }
  }
  const fg = new T.BufferGeometry();
  fg.setAttribute("position", new T.Float32BufferAttribute(fencePts, 3));
  group.add(
    new T.LineSegments(fg, new T.LineBasicMaterial({ color: "#4a5656" })),
  );
  // Battlefield-specific landmarks break silhouettes and make navigation readable.
  if (h === "grass") {
    const tower = new T.Group();
    for (const x of [-1, 1])
      for (const z of [-1, 1])
        beam(tower, dark, new V(x, 0, z), new V(x * 0.25, 19, z * 0.25), 0.085);
    for (let y = 1; y < 19; y += 3)
      for (const z of [-1, 1]) {
        beam(tower, dark, new V(-1, y, z), new V(1, y + 2.5, z), 0.04);
        beam(tower, dark, new V(1, y, z), new V(-1, y + 2.5, z), 0.04);
      }
    const dish = new T.Mesh(
      new T.SphereGeometry(1.45, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.42),
      metal,
    );
    dish.rotation.x = Math.PI * 0.7;
    dish.position.set(0, 18, 0.4);
    tower.add(dish);
    tower.position.set(-1, floor(-1, 29), 29);
    group.add(tower);
    // Each scanned fir has three materials; GPU instances keep the entire
    // treeline to three draw calls rather than a separate mesh per branch.
    const prototype = view.instance("field-tree", 1),
      treeCount = 42,
      treeMatrices = [],
      dummy = new T.Object3D();
    prototype.updateMatrixWorld(true);
    for (let i = 0; i < treeCount; i++) {
      const angle = (i / treeCount) * Math.PI * 2,
        x = Math.cos(angle) * (59 + rng() * 18),
        z = Math.sin(angle) * (46 + rng() * 15);
      dummy.position.set(x, floor(x, z) + Math.max(0, Math.hypot(x / 70, z / 58) - 0.85) * 2, z);
      dummy.rotation.y = rng() * Math.PI * 2;
      dummy.scale.setScalar(11 + rng() * 7);
      dummy.updateMatrix();
      treeMatrices.push(dummy.matrix.clone());
    }
    prototype.traverse((part) => {
      if (!part.isMesh) return;
      const trees = new T.InstancedMesh(part.geometry, part.material, treeCount);
      trees.castShadow = trees.receiveShadow = true;
      for (const [i, matrix] of treeMatrices.entries())
        trees.setMatrixAt(i, matrix.clone().multiply(part.matrixWorld));
      trees.computeBoundingSphere();
      group.add(trees);
    });
  } else if (h === "sand") {
    const rockMat = pbr("rock", "#958671", 2, 0.93);
    for (let i = 0; i < 28; i++) {
      const angle = (i / 28) * 6.28,
        x = Math.cos(angle) * (65 + rng() * 6),
        z = Math.sin(angle) * (49 + rng() * 5),
        g = new T.IcosahedronGeometry(1, 2),
        pos = g.attributes.position;
      for (let j = 0; j < pos.count; j++) {
        const noise =
          1 +
          Math.sin(pos.getX(j) * 13 + pos.getY(j) * 7 + pos.getZ(j) * 5) * 0.13;
        pos.setXYZ(
          j,
          pos.getX(j) * noise,
          pos.getY(j) * noise,
          pos.getZ(j) * noise,
        );
      }
      g.computeVertexNormals();
      const r = new T.Mesh(g, rockMat);
      r.scale.set(8 + rng() * 5, 8 + rng() * 10, 7 + rng() * 5);
      r.position.set(x, 2, z);
      r.rotation.y = rng() * 6.28;
      r.castShadow = r.receiveShadow = true;
      group.add(r);
    }
    const conveyor = new T.Group();
    for (let i = 0; i < 7; i++) {
      const x = i * 3 - 9;
      beam(conveyor, dark, new V(x, 0, -0.8), new V(x, 7, 0.8), 0.13);
      beam(conveyor, dark, new V(x, 0, 0.8), new V(x, 7, -0.8), 0.13);
    }
    conveyor.add(cube(metal, 0, 6.9, 0, 25, 0.4, 2));
    conveyor.position.set(-11, 0, 33);
    conveyor.rotation.y = 0.2;
    group.add(conveyor);
  } else {
    const sea = new T.Mesh(
      new T.PlaneGeometry(180, 80),
      new T.MeshStandardMaterial({
        color: "#132b36",
        metalness: 0.5,
        roughness: 0.17,
        transparent: true,
        opacity: 0.95,
      }),
    );
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(30, -0.45, -85);
    group.add(sea);
    for (const x of [-24, 26]) {
      const crane = new T.Group();
      for (const z of [-3, 3]) {
        beam(crane, metal, new V(-3, 0, z), new V(-2, 24, z), 0.26);
        beam(crane, metal, new V(3, 0, z), new V(2, 24, z), 0.26);
      }
      beam(crane, metal, new V(-2, 24, -3), new V(2, 24, -3), 0.4);
      beam(crane, metal, new V(-2, 24, 3), new V(2, 24, 3), 0.4);
      beam(crane, metal, new V(0, 24, 0), new V(0, 27, -25), 0.35);
      beam(crane, metal, new V(0, 27, -25), new V(0, 3, -25), 0.035);
      crane.position.set(x, 0, -48);
      group.add(crane);
    }
    for (let i = 0; i < 28; i++) {
      const x = (rng() - 0.5) * 95,
        z = (rng() - 0.5) * 68;
      if (
        map.walls.some(
          (w) => Math.abs(x - w.x) < w.w / 2 && Math.abs(z - w.z) < w.d / 2,
        )
      )
        continue;
      const puddle = new T.Mesh(
        new T.CircleGeometry(0.7 + rng() * 1.8, 18),
        new T.MeshStandardMaterial({
          color: "#283a44",
          metalness: 0.55,
          roughness: 0.09,
          transparent: true,
          opacity: 0.72,
        }),
      );
      puddle.rotation.x = -Math.PI / 2;
      puddle.scale.y = 0.4 + rng() * 0.7;
      puddle.position.set(x, 0.027, z);
      group.add(puddle);
    }
  }
  // Batch fixed opaque structural geometry into a few draw calls.
  batch.updateMatrixWorld(true);
  const batches = new Map();
  batch.traverse((o) => {
    if (!o.isMesh) return;
    const id = o.material.uuid,
      entry = batches.get(id) || { material: o.material, geometries: [] };
    const geometry = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    geometry.applyMatrix4(o.matrixWorld);
    // RoundedBoxGeometry is non-indexed; ordinary BoxGeometry is indexed.
    // Normalize them so a mixed batch never silently loses all bunker walls.
    entry.geometries.push(geometry);
    batches.set(id, entry);
  });
  for (const item of batches.values()) {
    const g = mergeGeometries(item.geometries);
    if (g) {
      const obj = new T.Mesh(g, item.material);
      obj.castShadow = obj.receiveShadow = true;
      group.add(obj);
    } else {
      for (const geometry of item.geometries) {
        const obj = new T.Mesh(geometry.clone(), item.material);
        obj.castShadow = obj.receiveShadow = true;
        group.add(obj);
      }
    }
    for (const g of item.geometries) g.dispose();
  }
  const sky = new Sky();
  sky.scale.setScalar(400);
  sky.material.uniforms.turbidity.value = h === "sand" ? 12 : 6;
  sky.material.uniforms.rayleigh.value = 2.2;
  sky.material.uniforms.mieCoefficient.value = 0.005;
  sky.material.uniforms.mieDirectionalG.value = 0.8;
  sky.material.uniforms.sunPosition.value.set(
    h === "sand" ? -80 : -35,
    h === "sand" ? 14 : 90,
    -35,
  );
  sky.visible = h !== "wet";
  sky.userData.noCollision = true;
  group.add(sky);
  const lights = [];
  for (const [x, z] of map.lamps) {
    const pole = new T.Group();
    pole.add(cube(dark, 0, 3.1, 0, 0.1, 6.2, 0.1));
    pole.add(cube(dark, 0.55, 6.2, 0, 1.2, 0.08, 0.1));
    pole.add(
      cube(
        new T.MeshStandardMaterial({
          color: "#efe6cf",
          emissive: "#ffcc87",
          emissiveIntensity: 3,
        }),
        1,
        6.08,
        0,
        0.5,
        0.06,
        0.35,
      ),
    );
    pole.position.set(x, floor(x, z), z);
    group.add(pole);
    const light = new T.PointLight("#ffcd92", h === "wet" ? 38 : 1, 17, 2);
    light.position.set(x + 1, 5.8 + floor(x, z), z);
    group.add(light);
    lights.push(light);
  }
  const rainG = new T.BufferGeometry(),
    rain = [];
  for (let i = 0; i < 420; i++) {
    const x = (rng() - 0.5) * 44,
      y = rng() * 24,
      z = (rng() - 0.5) * 44;
    rain.push(x, y, z, x - 0.2, y - 1, z + 0.13);
  }
  rainG.setAttribute("position", new T.Float32BufferAttribute(rain, 3));
  const weather = new T.LineSegments(
    rainG,
    new T.LineBasicMaterial({
      color: "#a6c3ce",
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    }),
  );
  weather.visible = h === "wet";
  weather.frustumCulled = false;
  group.add(weather);
  return { group, lights, weather, sky, terrain, theme: h };
}
export function makeBattleCover(view, p) {
  const m = (id, color, roughness = 0.8, metalness = 0) => {
    const q = new T.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      map: view.assets[id + "-color"],
      normalMap: view.assets[id + "-normal"],
    });
    q.normalScale.set(0.11, 0.11);
    return q;
  };
  if (p.kind === "truck") {
    const obj = view.instance("truck", p.h);
    obj.rotation.y = p.angle || 0;
    return obj;
  }
  if (p.kind === "rocks") {
    const geometry = new T.IcosahedronGeometry(1, 2),
      pos = geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i),
        v = 1 + Math.sin(x * 13 + y * 7 + z * 11) * 0.15;
      pos.setXYZ(i, x * v, y * v, z * v);
    }
    geometry.computeVertexNormals();
    const rock = new T.Mesh(geometry, m("rock", "#8b8979", 0.93));
    rock.scale.set(p.w / 2, p.h / 2, p.d / 2);
    rock.position.y = p.h / 2;
    rock.castShadow = rock.receiveShadow = true;
    return rock;
  }
  if (p.kind === "container") {
    const group = new T.Group(),
      paint = solidMat(p.id.length % 2 ? "#4b6266" : "#816448", 0.78, 0.3),
      edge = solidMat("#283438", 0.5, 0.75),
      longX = p.w > p.d,
      length = Math.max(p.w, p.d),
      width = Math.min(p.w, p.d);
    group.add(cube(paint, 0, p.h / 2, 0, length, p.h, width, 0.06));
    for (let x = -length / 2 + 0.15; x < length / 2; x += 0.35)
      for (const z of [-width / 2, width / 2])
        group.add(cube(paint, x, p.h / 2, z, 0.08, p.h - 0.16, 0.1, 0.02));
    for (const y of [0.1, p.h - 0.1])
      group.add(cube(edge, 0, y, 0, length + 0.12, 0.1, width + 0.1));
    for (const z of [-width * 0.26, width * 0.26]) {
      group.add(
        cube(edge, length / 2 + 0.06, p.h / 2, z, 0.05, p.h - 0.28, 0.07),
      );
      group.add(cube(edge, length / 2 + 0.1, p.h * 0.42, z, 0.07, 0.09, 0.28));
    }
    if (!longX) group.rotation.y = Math.PI / 2;
    return group;
  }
  if (p.kind === "barrel") return view.instance("barrel", p.h);
  const group = new T.Group();
  for (const x of [-p.w * 0.22, p.w * 0.22]) {
    const drum = view.instance("barrel", p.h - 0.06);
    drum.position.set(x, 0.06, 0);
    drum.traverse((o) => {
      if (o.isMesh) {
        o.material = Array.isArray(o.material)
          ? o.material.map((m) => m.clone())
          : o.material.clone();
        for (const mat of Array.isArray(o.material) ? o.material : [o.material])
          mat.color.multiply(new T.Color("#829582"));
      }
    });
    group.add(drum);
  }
  group.add(cube(solidMat("#514c40"), 0, 0.045, 0, p.w, 0.09, p.d));
  return group;
}
