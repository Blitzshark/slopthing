import * as T from "three";
// Original procedural environments; no inaccessible third-party map geometry is used.
const metal = (c, r = 0.65, m = 0.65) =>
  new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const randomFrom = (seed) => {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
};
function mesh(g, geo, mat, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(geo, mat);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  g.add(o);
  return o;
}
const box = (g, x, y, z, w, h, d, m) =>
  mesh(g, new T.BoxGeometry(w, h, d), m, x, y, z);
function pipe(g, a, b, r, material) {
  const av = new T.Vector3(...a),
    bv = new T.Vector3(...b),
    delta = bv.clone().sub(av),
    mid = av.clone().add(bv).multiplyScalar(0.5);
  const p = mesh(
    g,
    new T.CylinderGeometry(r, r, delta.length(), 12),
    material,
    mid.x,
    mid.y,
    mid.z,
  );
  p.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize());
  return p;
}
function label(g, text, x, y, z, size = 1, color = "#d8b96e") {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext("2d");
  ctx.fillStyle = color;
  ctx.font = "bold 64px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(text, 256, 90);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  const o = mesh(
    g,
    new T.PlaneGeometry(size * 4, size),
    new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
    x,
    y,
    z,
  );
  o.castShadow = false;
  return o;
}
function glow(g, x, y, z, w, h, d, color) {
  return box(
    g,
    x,
    y,
    z,
    w,
    h,
    d,
    new T.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 2,
      roughness: 0.3,
    }),
  );
}
function terrainMaterial(color, accent, scale = 1) {
  const mat = new T.MeshStandardMaterial({ color, roughness: 0.97 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRockAccent = { value: new T.Color(accent) };
    shader.uniforms.uRockScale = { value: scale };
    shader.vertexShader = "varying vec3 vRockWorld;\n" + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      "#include <worldpos_vertex>",
      "#include <worldpos_vertex>\nvRockWorld=(modelMatrix*vec4(transformed,1.0)).xyz;",
    );
    shader.fragmentShader =
      `varying vec3 vRockWorld;uniform vec3 uRockAccent;uniform float uRockScale;
float rockHash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float rockNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(mix(rockHash(i),rockHash(i+vec3(1,0,0)),f.x),mix(rockHash(i+vec3(0,1,0)),rockHash(i+vec3(1,1,0)),f.x),f.y),mix(mix(rockHash(i+vec3(0,0,1)),rockHash(i+vec3(1,0,1)),f.x),mix(rockHash(i+vec3(0,1,1)),rockHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
vec3 rp=vRockWorld*uRockScale;float strata=sin(rp.y*4.0+rockNoise(rp*.7)*5.0)*.5+.5;float grain=rockNoise(rp*32.0);float broad=rockNoise(rp*.45);diffuseColor.rgb*=.65+broad*.52+grain*.17;diffuseColor.rgb=mix(diffuseColor.rgb,uRockAccent,smoothstep(.58,.85,broad)*.35);diffuseColor.rgb*=.94+strata*.06;`,
    );
  };
  mat.customProgramCacheKey = () => "checkfire-rock-v1";
  return mat;
}
function rockBox(g, x, y, z, w, h, d, mat, seed) {
  const geo = new T.BoxGeometry(w, h, d, 3, 3, 3),
    a = geo.attributes.position,
    r = randomFrom(seed);
  for (let i = 0; i < a.count; i++) {
    let px = a.getX(i),
      py = a.getY(i),
      pz = a.getZ(i);
    const top = (py + h / 2) / h;
    const ridge = 0.92 + Math.sin(px * 1.8 + pz * 0.7 + seed) * 0.04;
    px *= ridge;
    pz *= 0.94 + Math.cos(px * 1.3 + seed) * 0.03;
    if (top > 0.98) py -= h * (0.04 + 0.1 * r());
    a.setXYZ(i, px, py, pz);
  }
  geo.computeVertexNormals();
  const o = mesh(g, geo, mat, x, y, z);
  o.userData.solidCover = true;
  return o;
}
function dust(g, seed, color, low) {
  const r = randomFrom(seed),
    arr = [];
  for (let i = 0; i < (low ? 120 : 350); i++)
    arr.push((r() - 0.5) * 80, 0.7 + r() * 14, (r() - 0.5) * 90);
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(arr, 3));
  const points = new T.Points(
    geo,
    new T.PointsMaterial({
      color,
      size: 0.04,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    }),
  );
  points.userData.environmentParticles = true;
  points.onBeforeRender = () => {
    points.rotation.y = Math.sin(performance.now() * 0.00005) * 0.02;
  };
  g.add(points);
}
function industrial(g, a, low) {
  const iron = metal(0x32434a),
    edge = metal(0x7a8d8c),
    concrete = terrainMaterial(0x61645d, 0x898c7a, 0.7),
    rust = metal(0x9b603f, 0.9, 0.35),
    yellow = metal(0xd5aa50, 0.65, 0.4),
    black = metal(0x1b252a),
    light = 0xeac78b;
  const bx = a.bounds.x,
    bz = a.bounds.z;
  box(g, 0, -0.16, 0, bx * 2, 0.32, bz * 2, concrete);
  for (const x of [-bx - 0.4, bx + 0.4]) {
    box(g, x, 3.5, 0, 0.8, 7, bz * 2 + 1, iron);
    for (let z = -bz; z < bz; z += 1)
      box(g, x + (x > 0 ? -0.43 : 0.43), 3.5, z, 0.12, 6.5, 0.07, edge);
  }
  for (const z of [-bz - 0.4, bz + 0.4]) {
    box(g, 0, 3.5, z, bx * 2 + 1, 7, 0.8, iron);
    for (let x = -bx; x < bx; x += 2.5)
      box(g, x, 3.5, z + (z > 0 ? -0.45 : 0.45), 0.18, 6.7, 0.14, edge);
  }
  for (const [i, c] of a.cover.entries()) {
    const [x, y, z, w, h, d] = c,
      paint = metal(
        [0x9d633f, 0x536b73, 0x718078, 0x8b7955][i % 4],
        0.82,
        0.55,
      );
    box(g, x, h / 2, z, w, h, d, paint).userData.solidCover = true;
    box(g, x, h + 0.05, z, w + 0.08, 0.1, d + 0.08, edge);
    for (let t = -w * 0.45; t < w * 0.46; t += 0.42)
      box(g, x + t, h / 2, z + d / 2 + 0.035, 0.07, h * 0.92, 0.08, edge);
    for (const s of [-1, 1]) {
      box(
        g,
        x + s * w * 0.46,
        h / 2,
        z + d / 2 + 0.09,
        0.09,
        h * 0.96,
        0.09,
        iron,
      );
      pipe(
        g,
        [x + s * w * 0.3, 0.22, z + d / 2 + 0.12],
        [x + s * w * 0.3, h - 0.22, z + d / 2 + 0.12],
        0.035,
        yellow,
      );
    }
    if (w > 2)
      label(
        g,
        "CARGO " + String(i + 1).padStart(2, "0"),
        x,
        h * 0.62,
        z + d / 2 + 0.15,
        0.23,
      );
  }
  // Overhead structures sit above both sightlines and walkable cover.
  for (const z of [-13, 11]) {
    for (const x of [-16.6, 16.6]) {
      box(g, x, 5, z, 0.35, 10, 0.5, rust);
      for (let y = 0.5; y < 9; y += 1.3)
        pipe(
          g,
          [x - 0.15, y, z - 0.2],
          [x + 0.15, y + 1.1, z + 0.2],
          0.045,
          yellow,
        );
    }
    box(g, 0, 9, z, 34, 0.5, 0.6, rust);
    for (let x = -16; x < 16; x += 3)
      pipe(g, [x, 8.8, z], [x + 2.8, 9.8, z], 0.055, edge);
    const hook = mesh(
      g,
      new T.TorusGeometry(0.35, 0.08, 8, 20, Math.PI * 1.4),
      yellow,
      4,
      6.5,
      z,
    );
    pipe(g, [4, 6.7, z], [4, 8.8, z], 0.035, black);
  }
  for (const x of [-15.8, 15.8])
    for (const z of [-19, -6, 6, 19]) {
      pipe(g, [x, 0.5, z], [x, 6.5, z], 0.12, iron);
      pipe(g, [x, 6.5, z], [x - Math.sign(x), 6.5, z], 0.12, iron);
      glow(g, x - Math.sign(x), 6.45, z, 0.6, 0.08, 0.35, light);
    }
  for (const x of [-11, 11]) {
    box(g, x, 0.008, 0, 0.1, 0.016, 38, yellow);
    for (let z = -19; z < 20; z += 3)
      box(g, x - Math.sign(x) * 0.7, 0.012, z, 0.7, 0.018, 0.15, yellow);
  }
  for (const z of [-20.4, 20.4])
    for (let x = -8; x < 9; x += 0.8) {
      const strip = box(g, x, 0.015, z, 0.45, 0.025, 1.2, yellow);
      strip.rotation.y = 0.35;
    }
  for (const x of [-25, 25])
    for (const z of [-16, 12]) {
      box(g, x, 6, z, 9, 12, 12, iron);
      pipe(g, [x, 12, z], [x, 24, z], 1.1, rust);
      for (let y = 13; y < 24; y += 3)
        pipe(g, [x - 1.2, y, z], [x + 1.2, y, z], 0.07, edge);
    }
  label(g, "DOCK 07 / CHECKFIRE", 0, 5.5, -bz + 0.05, 0.65);
  dust(g, 512, 0xd1ba8f, low);
}
function alien(g, a, low) {
  const stone = terrainMaterial(0x6c6672, 0xa0969b, 1),
    ground = terrainMaterial(0x615c68, 0x9e969c, 1.1),
    dark = terrainMaterial(0x393743, 0x73677a, 0.7),
    crystal = new T.MeshStandardMaterial({
      color: 0x95e5db,
      emissive: 0x247f85,
      emissiveIntensity: 0.75,
      roughness: 0.22,
      metalness: 0.25,
    }),
    bx = a.bounds.x,
    bz = a.bounds.z;
  box(g, 0, -0.16, 0, bx * 2, 0.32, bz * 2, ground);
  for (const [i, [x, y, z, w, h, d]] of a.cover.entries()) {
    const geo = new T.IcosahedronGeometry(1, 2);
    const positions = geo.attributes.position;
    for (let j = 0; j < positions.count; j++) {
      const x = positions.getX(j),
        y = positions.getY(j),
        z = positions.getZ(j),
        r = 0.97 + 0.025 * Math.sin(x * 7.2 + y * 5.7 + z * 8.1 + i);
      positions.setXYZ(j, x * r, y * r, z * r);
    }
    geo.computeVertexNormals();
    const boulder = mesh(g, geo, stone, x, h / 2, z);
    boulder.scale.set(w / 2, h / 2, d / 2);
    for (let j = 0; j < 2; j++) {
      const c = mesh(
        g,
        new T.ConeGeometry(0.13, 0.55 + j * 0.25, 5),
        crystal,
        x + (j - 0.5) * w * 0.3,
        h * 0.97,
        z,
      );
      c.rotation.z = (j - 0.5) * 0.35;
    }
  }
  for (const x of [-bx - 3, bx + 3]) {
    rockBox(g, x, 3.5, 0, 6, 7, bz * 2 + 4, dark, Math.abs(x));
    for (let z = -bz; z <= bz; z += 5) {
      const m = mesh(g, new T.DodecahedronGeometry(1, 0), stone, x, 5, z);
      m.scale.set(4, 5 + Math.sin(z) * 2, 4);
    }
  }
  for (const z of [-bz - 3, bz + 3])
    rockBox(g, 0, 3.5, z, bx * 2 + 12, 7, 6, dark, Math.abs(z));
  // A displaced distant terrain ring gives the planet a continuous rocky horizon.
  const geo = new T.PlaneGeometry(190, 190, 72, 72);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      distance = Math.max(Math.abs(x) / (bx + 3), Math.abs(z) / (bz + 3)),
      blend = T.MathUtils.smoothstep(distance, 1, 1.5);
    const wave = Math.abs(
      Math.sin(x * 0.085 + Math.cos(z * 0.05)) * Math.cos(z * 0.1 - x * 0.025),
    );
    p.setY(i, -1 + blend * (3 + wave * 22 + Math.sin(x * 0.24 + z * 0.18) * 2));
  }
  geo.computeVertexNormals();
  const terrain = mesh(g, geo, dark);
  terrain.userData.terrain = true;
  for (let i = 0; i < 16; i++) {
    const t = (i * Math.PI * 2) / 16,
      x = Math.sin(t) * (bx + 12),
      z = Math.cos(t) * (bz + 12),
      m = mesh(g, new T.DodecahedronGeometry(1, 0), stone, x, 9, z);
    m.scale.set(3, 8 + (i % 5), 4);
    m.rotation.y = t;
  }
  const planet = mesh(
    g,
    new T.SphereGeometry(8, 40, 24),
    new T.MeshBasicMaterial({ color: 0xc4b4b5 }),
    -38,
    38,
    -65,
  );
  planet.castShadow = false;
  const ring = mesh(
    g,
    new T.TorusGeometry(12, 0.25, 5, 80),
    new T.MeshBasicMaterial({ color: 0x947b9c }),
    -38,
    38,
    -65,
  );
  ring.rotation.set(1.05, 0.2, 0.25);
  ring.castShadow = false;
  const moon = mesh(
    g,
    new T.SphereGeometry(3, 24, 16),
    new T.MeshBasicMaterial({ color: 0x7f9ba8 }),
    28,
    23,
    -60,
  );
  moon.castShadow = false;
  // Sparse mineral veins on the flat combat shelf do not create invisible bumps.
  for (let i = 0; i < 16; i++) {
    const r = randomFrom(811 + i),
      x = (r() - 0.5) * 30,
      z = (r() - 0.5) * 38;
    const vein = box(
      g,
      x,
      0.009,
      z,
      0.025,
      0.012,
      0.8 + r() * 2,
      new T.MeshStandardMaterial({
        color: 0x69b9b0,
        emissive: 0x23565d,
        emissiveIntensity: 0.3,
      }),
    );
    vein.rotation.y = r() * 6.28;
  }
  const stars = [],
    r = randomFrom(2047);
  for (let i = 0; i < (low ? 200 : 500); i++) {
    const yaw = r() * Math.PI * 2,
      pitch = r() * 1.1 + 0.15;
    stars.push(
      Math.sin(yaw) * Math.cos(pitch) * 95,
      Math.sin(pitch) * 95,
      Math.cos(yaw) * Math.cos(pitch) * 95,
    );
  }
  const starGeo = new T.BufferGeometry();
  starGeo.setAttribute("position", new T.Float32BufferAttribute(stars, 3));
  g.add(
    new T.Points(
      starGeo,
      new T.PointsMaterial({
        color: 0xc9cadf,
        size: 0.11,
        fog: false,
        depthWrite: false,
      }),
    ),
  );
  dust(g, 881, 0xc7bdcf, low);
}
// Bake static meshes sharing a material into a single draw call per material.
function batchStatic(root) {
  const groups = new Map();
  for (const m of [...root.children]) {
    if (
      !m.isMesh ||
      Array.isArray(m.material) ||
      m.material.transparent ||
      m.onBeforeRender !== T.Object3D.prototype.onBeforeRender
    )
      continue;
    const key = m.material.uuid;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(m);
  }
  for (const meshes of groups.values()) {
    if (meshes.length < 3) continue;
    const positions = [],
      normals = [],
      uvs = [];
    for (const m of meshes) {
      m.updateMatrix();
      const geo = m.geometry.index
        ? m.geometry.toNonIndexed()
        : m.geometry.clone();
      geo.applyMatrix4(m.matrix);
      positions.push(...geo.attributes.position.array);
      normals.push(...geo.attributes.normal.array);
      uvs.push(...geo.attributes.uv.array);
      geo.dispose();
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
    const combined = new T.Mesh(geo, meshes[0].material);
    combined.castShadow = combined.receiveShadow = true;
    combined.userData.batchedEnvironment = true;
    root.add(combined);
    for (const m of meshes) {
      root.remove(m);
      m.geometry.dispose();
    }
  }
}
export function buildCustomArena(group, arena, low = false) {
  if (arena.theme === 4) {
    industrial(group, arena, low);
    batchStatic(group);
    return true;
  }
  if (arena.theme === 5) {
    alien(group, arena, low);
    batchStatic(group);
    return true;
  }
  return false;
}
export function disposeEnvironment(root) {
  const geometries = new Set(),
    materials = new Set(),
    textures = new Set();
  root.traverse((o) => {
    if (o.geometry) geometries.add(o.geometry);
    for (const m of o.material
      ? Array.isArray(o.material)
        ? o.material
        : [o.material]
      : []) {
      materials.add(m);
      for (const v of Object.values(m)) if (v?.isTexture) textures.add(v);
    }
  });
  for (const t of textures) t.dispose();
  for (const m of materials) m.dispose();
  for (const g of geometries) g.dispose();
  root.clear();
}
