import * as T from "three";
let pistolTemplate;
export async function loadPistol() {
  const response = await fetch("/assets/pistol.json");
  if (!response.ok) throw new Error("Pistol model unavailable");
  pistolTemplate = new T.ObjectLoader().parse(await response.json());
}
const glove = new T.MeshStandardMaterial({ color: 0xc3c7c3, roughness: 0.85 });
const palmMaterial = new T.MeshStandardMaterial({
  color: 0x828a88,
  roughness: 0.95,
});
const seamMaterial = new T.MeshStandardMaterial({
  color: 0x616966,
  roughness: 0.9,
});
const sleeve = new T.MeshStandardMaterial({ color: 0x303c44, roughness: 0.94 });
const dark = new T.MeshStandardMaterial({ color: 0x1b2226, roughness: 0.72 });
function add(parent, geometry, material, position = [0, 0, 0]) {
  const mesh = new T.Mesh(geometry, material);
  mesh.position.fromArray(position);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}
function rounded(parent, w, h, d, material, position, bevel = 0.012) {
  const r = Math.min(bevel, w / 3, h / 3, d / 3),
    shape = new T.Shape();
  const x = w / 2 - r,
    y = h / 2 - r;
  shape.moveTo(-x, -y);
  shape.lineTo(x, -y);
  shape.lineTo(x, y);
  shape.lineTo(-x, y);
  shape.closePath();
  const geo = new T.ExtrudeGeometry(shape, {
    depth: d - 2 * r,
    bevelEnabled: true,
    bevelThickness: r,
    bevelSize: r,
    bevelSegments: 4,
    steps: 1,
    curveSegments: 4,
  });
  geo.translate(0, 0, -(d - 2 * r) / 2);
  geo.computeVertexNormals();
  return add(parent, geo, material, position);
}
function curve(parent, points, radius, material) {
  return add(
    parent,
    new T.TubeGeometry(
      new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))),
      24,
      radius,
      8,
      false,
    ),
    material,
  );
}
function segment(parent, a, b, radius, material) {
  const mesh = add(
    parent,
    new T.CylinderGeometry(radius * 0.82, radius, 1, 20),
    material,
  );
  fit(mesh, a, b);
  return mesh;
}
function fit(mesh, a, b) {
  const d = new T.Vector3().subVectors(b, a);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.scale.y = d.length();
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
}
function hand(parent, left = false) {
  const group = new T.Group();
  group.name = left ? "Support glove" : "Trigger glove";
  parent.add(group);
  rounded(group, 0.091, 0.116, 0.048, glove, [0, -0.012, 0], 0.014);
  const back = add(
    group,
    new T.SphereGeometry(1, 20, 12),
    glove,
    [0, -0.006, 0.021],
  );
  back.scale.set(0.046, 0.055, 0.016);
  const palm = add(
    group,
    new T.SphereGeometry(1, 20, 12),
    palmMaterial,
    [0, -0.015, -0.022],
  );
  palm.scale.set(0.039, 0.05, 0.01);
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.021,
      len = i === 3 ? 0.043 : i === 0 ? 0.059 : 0.064;
    const points = [
      [x, 0.033, 0],
      [x, 0.055, -0.012],
      [x, 0.06, -len * 0.7],
      [x, 0.041, -len],
      [x, 0.019, -len * 0.95],
    ];
    if (i === 0 && !left) {
      points[2] = [x - 0.005, 0.075, -0.055];
      points[3] = [x - 0.005, 0.073, -0.092];
      points[4] = [x - 0.004, 0.059, -0.102];
    }
    curve(group, points, i === 3 ? 0.008 : 0.0095, glove);
    add(
      group,
      new T.SphereGeometry(i === 3 ? 0.008 : 0.0095, 12, 8),
      glove,
      points.at(-1),
    );
    const pad = add(group, new T.SphereGeometry(1, 12, 8), palmMaterial, [
      x,
      0.041,
      0.006,
    ]);
    pad.scale.set(0.008, 0.014, 0.004);
    curve(
      group,
      [
        [x - 0.005, 0.019, 0.024],
        [x - 0.007, -0.012, 0.03],
        [x - 0.006, -0.038, 0.022],
      ],
      0.0008,
      seamMaterial,
    );
  }
  const side = left ? 1 : -1;
  curve(
    group,
    [
      [side * 0.034, -0.023, 0],
      [side * 0.058, -0.002, -0.012],
      [side * 0.058, 0.026, -0.039],
      [side * 0.039, 0.041, -0.059],
    ],
    0.014,
    glove,
  );
  add(group, new T.SphereGeometry(0.014, 14, 10), glove, [
    side * 0.039,
    0.041,
    -0.059,
  ]);
  curve(
    group,
    [
      [side * 0.037, -0.058, 0.011],
      [side * 0.045, -0.015, 0.021],
      [side * 0.038, 0.025, 0.016],
    ],
    0.0012,
    seamMaterial,
  );
  const cuff = add(
    group,
    new T.CylinderGeometry(0.041, 0.043, 0.044, 24),
    dark,
    [0, -0.088, 0],
  );
  cuff.scale.z = 0.8;
  rounded(group, 0.047, 0.019, 0.008, palmMaterial, [0, -0.087, 0.034], 0.003);
  return group;
}
export function createPistol() {
  const group = new T.Group();
  group.name = "Pistol";
  if (!pistolTemplate) throw new Error("Pistol has not been loaded");
  const model = pistolTemplate.clone(true);
  group.add(model);
  const slide = model.getObjectByName("slide"),
    magazine = model.getObjectByName("magazine");
  const muzzle = new T.Object3D();
  muzzle.position.set(0, 0.118, -0.34);
  group.add(muzzle);
  return { group, slide, magazine, muzzle };
}
function keyframe(t, keys) {
  let a = keys[0],
    b = keys.at(-1);
  for (let i = 1; i < keys.length; i++)
    if (t <= keys[i][0]) {
      a = keys[i - 1];
      b = keys[i];
      break;
    }
  let u = T.MathUtils.clamp((t - a[0]) / (b[0] - a[0] || 1), 0, 1);
  u = u * u * (3 - 2 * u);
  return a.slice(1).map((v, i) => T.MathUtils.lerp(v, b[i + 1], u));
}
export function createViewmodel(camera) {
  const root = new T.Group();
  camera.add(root);
  const pose = new T.Group();
  root.add(pose);
  const gun = createPistol();
  pose.add(gun.group);
  const right = hand(pose);
  right.position.set(0.019, -0.06, 0.073);
  right.rotation.set(0.12, 0.08, -0.12);
  const left = hand(pose, true);
  left.position.set(-0.058, -0.075, 0.077);
  left.rotation.set(0.18, -0.1, -0.25);
  const armR = segment(
    pose,
    new T.Vector3(0.02, -0.15, 0.08),
    new T.Vector3(0.23, -0.29, 0.38),
    0.053,
    sleeve,
  );
  const armL = segment(
    pose,
    new T.Vector3(-0.06, -0.16, 0.08),
    new T.Vector3(-0.34, -0.28, 0.35),
    0.054,
    sleeve,
  );
  const flash = add(
    gun.muzzle,
    new T.ConeGeometry(0.034, 0.14, 7),
    new T.MeshBasicMaterial({
      color: 0xffd59a,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
    [0, 0, -0.055],
  );
  flash.rotation.x = -Math.PI / 2;
  flash.visible = false;
  const light = new T.PointLight(0xffc68c, 0, 2);
  gun.muzzle.add(light);
  const rim = new T.PointLight(0xb4ceec, 0.65, 1.5);
  rim.position.set(-0.4, 0.25, 0.05);
  root.add(rim);
  let shotAt = -10,
    reloadAt = -10,
    inspectAt = -10,
    ads = 0,
    sprint = 0,
    phase = 0,
    swayX = 0,
    swayY = 0,
    lastVy = 0,
    landing = 0;
  const rightElbow = new T.Vector3(0.23, -0.29, 0.38),
    leftElbow = new T.Vector3(-0.34, -0.28, 0.35),
    wrist = new T.Vector3();
  return {
    root,
    gun,
    muzzle: gun.muzzle,
    fire(t) {
      shotAt = t;
      inspectAt = -10;
    },
    reload(t) {
      reloadAt = t;
      inspectAt = -10;
    },
    inspect(t) {
      if (t - reloadAt > 1.9) inspectAt = t;
    },
    reset() {
      shotAt = reloadAt = inspectAt = -10;
    },
    update(dt, now, state, input, look) {
      const speed = Math.hypot(state.vx, state.vz),
        moving = state.grounded ? Math.min(1, speed / 5) : 0;
      ads = T.MathUtils.damp(ads, input.aim ? 1 : 0, 14, dt);
      sprint = T.MathUtils.damp(
        sprint,
        input.sprint && speed > 5 && !input.aim ? 1 : 0,
        10,
        dt,
      );
      phase += speed * dt * 1.8;
      swayX = T.MathUtils.damp(
        swayX,
        T.MathUtils.clamp(look.x, -0.04, 0.04),
        12,
        dt,
      );
      swayY = T.MathUtils.damp(
        swayY,
        T.MathUtils.clamp(look.y, -0.04, 0.04),
        12,
        dt,
      );
      if (state.grounded && lastVy < -0.3)
        landing = Math.min(0.04, -lastVy * 0.004);
      lastVy = state.vy;
      landing = T.MathUtils.damp(landing, 0, 16, dt);
      const shot = now - shotAt,
        kick =
          shot >= 0 && shot < 0.35
            ? Math.exp(-shot * 18) *
              Math.sin((Math.min(1, shot / 0.02) * Math.PI) / 2)
            : 0;
      const r = now - reloadAt,
        inspect = now - inspectAt;
      let rx = 0,
        ry = 0,
        rz = 0,
        px = 0,
        py = 0,
        pz = 0;
      if (r >= 0 && r < 1.9)
        [rx, ry, rz, px, py, pz] = keyframe(r, [
          [0, 0, 0, 0, 0, 0, 0],
          [0.25, 0.1, -0.2, -0.35, -0.02, -0.03, 0.06],
          [0.7, 0.12, -0.25, -0.4, -0.03, -0.01, 0.07],
          [1.35, 0.12, -0.25, -0.4, -0.03, -0.01, 0.07],
          [1.6, -0.09, -0.12, -0.2, 0, 0.01, 0.02],
          [1.9, 0, 0, 0, 0, 0, 0],
        ]);
      else if (inspect >= 0 && inspect < 3.3)
        [rx, ry, rz, px, py, pz] = keyframe(inspect, [
          [0, 0, 0, 0, 0, 0, 0],
          [0.5, -0.12, -0.9, -0.2, -0.08, 0.035, 0.02],
          [1.3, 0.08, -1.1, -0.15, -0.07, 0.03, 0],
          [2, -0.2, 0.7, 0.24, -0.1, 0.025, 0.04],
          [2.65, -0.12, 0.85, 0.12, -0.08, 0.03, 0.02],
          [3.3, 0, 0, 0, 0, 0, 0],
        ]);
      pose.position.set(
        T.MathUtils.lerp(0.19, 0, ads) + px - swayX * 0.35,
        T.MathUtils.lerp(-0.21, -0.151, ads) +
          py +
          Math.cos(phase * 2) * 0.003 * moving -
          landing +
          swayY * 0.2,
        T.MathUtils.lerp(-0.46, -0.37, ads) + pz + kick * 0.07,
      );
      pose.rotation.set(
        rx + kick * 0.16 + sprint * 0.35 + Math.sin(phase) * 0.004 * moving,
        ry + swayX + (1 - ads) * 0.1,
        rz - swayX * 0.45,
      );
      gun.slide.position.z = kick * 0.035;
      const pull =
        r >= 0 && r < 1.9
          ? keyframe(r, [
              [0, 0],
              [0.3, 0],
              [0.65, 1],
              [0.9, 1],
              [1.25, 0],
              [1.9, 0],
            ])[0]
          : 0;
      gun.magazine.position.y = -pull * 0.23;
      left.position.set(
        -0.058 - pull * 0.055,
        -0.075 - pull * 0.22,
        0.077 + pull * 0.025,
      );
      fit(armR, right.position.clone().add(wrist.set(0, -0.09, 0)), rightElbow);
      fit(armL, left.position.clone().add(wrist.set(0, -0.09, 0)), leftElbow);
      flash.visible = shot >= 0 && shot < 0.04;
      flash.rotation.y = shotAt * 17;
      light.intensity = flash.visible ? 2.5 : 0;
      return ads;
    },
  };
}
export function createPlayer(bot = false) {
  const group = new T.Group(),
    body = new T.MeshStandardMaterial({
      color: bot ? 0x73564c : 0x4c555b,
      roughness: 0.9,
    });
  rounded(group, 0.44, 0.54, 0.25, body, [0, 1.12, 0], 0.045);
  rounded(group, 0.41, 0.36, 0.29, dark, [0, 1.16, -0.02], 0.025);
  const head = add(
    group,
    new T.SphereGeometry(0.162, 20, 16),
    glove,
    [0, 1.63, 0],
  );
  head.scale.set(0.85, 1.1, 0.9);
  add(
    group,
    new T.SphereGeometry(0.178, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
    body,
    [0, 1.68, 0],
  );
  rounded(group, 0.23, 0.064, 0.035, dark, [0, 1.66, -0.145], 0.012);
  const limbs = [];
  for (const side of [-1, 1]) {
    const leg = new T.Group();
    leg.position.set(side * 0.115, 0.88, 0);
    group.add(leg);
    segment(leg, new T.Vector3(), new T.Vector3(0, -0.37, 0), 0.085, body);
    const knee = new T.Group();
    knee.position.y = -0.37;
    leg.add(knee);
    segment(knee, new T.Vector3(), new T.Vector3(0, -0.34, 0), 0.07, body);
    rounded(knee, 0.145, 0.12, 0.26, dark, [0, -0.37, -0.05], 0.025);
    const arm = new T.Group();
    arm.position.set(side * 0.29, 1.34, 0);
    group.add(arm);
    segment(
      arm,
      new T.Vector3(),
      new T.Vector3(side * 0.015, -0.24, -0.13),
      0.065,
      body,
    );
    segment(
      arm,
      new T.Vector3(side * 0.015, -0.24, -0.13),
      new T.Vector3(-side * 0.15, -0.15, -0.35),
      0.05,
      body,
    );
    const h = hand(arm, side < 0);
    h.position.set(-side * 0.15, -0.13, -0.36);
    h.rotation.x = -Math.PI / 2;
    limbs.push({ leg, knee, arm, side });
  }
  const gun = createPistol();
  gun.group.position.set(0.1, 1.2, -0.43);
  group.add(gun.group);
  const flash = add(
    gun.muzzle,
    new T.SphereGeometry(0.05, 6, 4),
    new T.MeshBasicMaterial({ color: 0xffd88b }),
  );
  flash.visible = false;
  return { group, limbs, gun, flash };
}
