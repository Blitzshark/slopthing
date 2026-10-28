import * as T from "three";
const steel = new T.MeshStandardMaterial({
  color: 0x59616a,
  metalness: 0.94,
  roughness: 0.26,
});
const edge = new T.MeshStandardMaterial({
  color: 0x8c9499,
  metalness: 1,
  roughness: 0.22,
});
const dark = new T.MeshStandardMaterial({
  color: 0x1a1d21,
  metalness: 0.75,
  roughness: 0.32,
});
const rubber = new T.MeshStandardMaterial({ color: 0x191b1d, roughness: 0.87 });
const glove = new T.MeshStandardMaterial({ color: 0xbfc4bf, roughness: 0.74 });
const trim = new T.MeshStandardMaterial({ color: 0x51595b, roughness: 0.7 });
const sleeve = new T.MeshStandardMaterial({ color: 0x373f44, roughness: 0.92 });
const brass = new T.MeshStandardMaterial({
  color: 0xb99a54,
  metalness: 0.85,
  roughness: 0.26,
});
function mesh(g, geometry, material, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  g.add(m);
  return m;
}
function box(g, w, h, d, m, x, y, z, bevel = 0.01) {
  // Beveled edges catch light without oversized outlines.
  const s = new T.Shape(),
    a = w / 2,
    b = h / 2,
    r = Math.min(bevel, a, b);
  s.moveTo(-a + r, -b);
  s.lineTo(a - r, -b);
  s.quadraticCurveTo(a, -b, a, -b + r);
  s.lineTo(a, b - r);
  s.quadraticCurveTo(a, b, a - r, b);
  s.lineTo(-a + r, b);
  s.quadraticCurveTo(-a, b, -a, b - r);
  s.lineTo(-a, -b + r);
  s.quadraticCurveTo(-a, -b, -a + r, -b);
  const geo = new T.ExtrudeGeometry(s, {
    depth: d,
    bevelEnabled: false,
    curveSegments: 3,
  });
  geo.translate(0, 0, -d / 2);
  return mesh(g, geo, m, x, y, z);
}
function cylinder(g, r1, r2, length, m, x, y, z, axis = "z", segments = 24) {
  const o = mesh(
    g,
    new T.CylinderGeometry(r1, r2, length, segments),
    m,
    x,
    y,
    z,
  );
  if (axis === "z") o.rotation.x = Math.PI / 2;
  return o;
}
function link(g, a, b, r1, r2, material) {
  const delta = new T.Vector3().subVectors(b, a);
  const o = mesh(
    g,
    new T.CylinderGeometry(r2, r1, delta.length(), 12),
    material,
  );
  o.position.copy(a).add(b).multiplyScalar(0.5);
  o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize());
  return o;
}
export function createRevolver() {
  const group = new T.Group();
  box(group, 0.115, 0.19, 0.07, steel, 0, 0.06, 0.008);
  // Cylinder opening; frame rails wrap around a real six-chamber drum.
  box(group, 0.14, 0.038, 0.29, edge, 0, 0.185, -0.14);
  box(group, 0.12, 0.03, 0.23, steel, 0, -0.055, -0.16);
  cylinder(group, 0.045, 0.048, 0.37, steel, 0, 0.119, -0.43, "z", 8);
  cylinder(group, 0.028, 0.028, 0.025, dark, 0, 0.119, -0.624);
  cylinder(group, 0.017, 0.017, 0.027, rubber, 0, 0.119, -0.639);
  box(group, 0.065, 0.035, 0.34, steel, 0, 0.066, -0.425);
  cylinder(group, 0.018, 0.018, 0.28, edge, 0, 0.036, -0.43);
  box(group, 0.026, 0.029, 0.032, dark, 0, 0.218, -0.595);
  box(group, 0.07, 0.026, 0.058, dark, 0, 0.218, -0.018);
  box(group, 0.026, 0.023, 0.06, rubber, 0, 0.222, -0.022);
  // Visible screws, extractor, cylinder release and barrel rib machining.
  for (const side of [-1, 1]) {
    for (const [y, z] of [
      [0.08, -0.016],
      [-0.025, 0.005],
      [-0.12, 0.08],
    ]) {
      const screw = cylinder(
        group,
        0.009,
        0.009,
        0.006,
        edge,
        side * 0.061,
        y,
        z,
      );
      screw.rotation.set(0, 0, Math.PI / 2);
      const slot = box(group, 0.002, 0.011, 0.002, dark, side * 0.065, y, z);
      slot.rotation.y = Math.PI / 2;
    }
    box(group, 0.007, 0.023, 0.041, dark, side * 0.06, 0.102, -0.012);
    for (let i = 0; i < 5; i++)
      box(
        group,
        0.002,
        0.018,
        0.002,
        edge,
        side * 0.065,
        0.102,
        -0.027 + i * 0.007,
      );
  }
  const swing = new T.Group();
  swing.position.set(-0.055, -0.042, -0.12);
  group.add(swing);
  const drum = new T.Group();
  drum.position.set(0.055, 0.115, -0.03);
  swing.add(drum);
  cylinder(drum, 0.084, 0.084, 0.174, steel, 0, 0, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3,
      x = Math.cos(a) * 0.051,
      y = Math.sin(a) * 0.051;
    cylinder(drum, 0.017, 0.017, 0.178, dark, x, y, 0);
    cylinder(drum, 0.014, 0.014, 0.008, brass, x, y, 0.094);
    cylinder(drum, 0.007, 0.007, 0.009, edge, x, y, 0.099);
    const flute = cylinder(
      drum,
      0.012,
      0.012,
      0.125,
      dark,
      Math.cos(a) * 0.081,
      Math.sin(a) * 0.081,
      -0.003,
    );
    flute.scale.x = 0.65;
  }
  cylinder(drum, 0.013, 0.013, 0.205, edge, 0, 0, 0);
  const grip = new T.Group();
  grip.position.set(0, -0.13, 0.035);
  grip.rotation.x = -0.28;
  group.add(grip);
  box(grip, 0.105, 0.255, 0.1, rubber, 0, -0.035, 0.025, 0.025);
  for (const side of [-1, 1]) {
    box(grip, 0.007, 0.216, 0.075, trim, side * 0.052, -0.034, 0.026, 0.015);
    for (let i = 0; i < 17; i++)
      box(
        grip,
        0.008,
        0.003,
        0.062,
        rubber,
        side * 0.056,
        -0.13 + i * 0.012,
        0.024,
      );
    const s = cylinder(
      grip,
      0.009,
      0.009,
      0.008,
      edge,
      side * 0.058,
      -0.032,
      0.022,
    );
    s.rotation.set(0, 0, Math.PI / 2);
  }
  // Curved trigger guard and articulated trigger/hammer.
  const curve = new T.CatmullRomCurve3([
    new T.Vector3(0, -0.045, -0.25),
    new T.Vector3(0, -0.12, -0.24),
    new T.Vector3(0, -0.15, -0.17),
    new T.Vector3(0, -0.13, -0.075),
    new T.Vector3(0, -0.07, -0.025),
  ]);
  mesh(group, new T.TubeGeometry(curve, 18, 0.009, 8, false), steel);
  const trigger = new T.Group();
  trigger.position.set(0, -0.045, -0.15);
  group.add(trigger);
  box(trigger, 0.012, 0.063, 0.018, edge, 0, -0.028, 0);
  trigger.rotation.x = -0.3;
  const hammer = new T.Group();
  hammer.position.set(0, 0.15, 0.019);
  group.add(hammer);
  box(hammer, 0.023, 0.074, 0.025, dark, 0, 0.025, 0.006);
  box(hammer, 0.046, 0.014, 0.035, edge, 0, 0.064, 0.015);
  for (let i = 0; i < 5; i++)
    box(hammer, 0.047, 0.002, 0.002, dark, 0, 0.073, 0.001 + i * 0.006);
  // Small engraved caliber label, not a UI label.
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#7d868c";
  ctx.fillRect(0, 0, 256, 64);
  ctx.font = "20px Arial";
  ctx.fillStyle = "#282e32";
  ctx.fillText(".357 MAGNUM", 20, 41);
  const decal = new T.Mesh(
    new T.PlaneGeometry(0.19, 0.045),
    new T.MeshStandardMaterial({
      map: new T.CanvasTexture(canvas),
      metalness: 0.8,
      roughness: 0.35,
    }),
  );
  decal.position.set(0.0455, 0.118, -0.43);
  decal.rotation.y = Math.PI / 2;
  group.add(decal);
  const muzzle = new T.Object3D();
  muzzle.position.set(0, 0.119, -0.66);
  group.add(muzzle);
  return { group, swing, drum, hammer, trigger, muzzle };
}
function hand(parent, left = false) {
  const g = new T.Group();
  parent.add(g);
  box(g, 0.086, 0.12, 0.045, glove, 0, -0.01, 0, 0.021);
  box(g, 0.076, 0.075, 0.013, trim, 0, 0.006, 0.028, 0.014);
  // Separate tapered finger segments, glove seams and knuckle panels.
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.021,
      finger = new T.Group();
    finger.position.set(x, 0.036, -0.008);
    finger.rotation.x = -1.05 - (i === 0 ? 0.15 : 0);
    g.add(finger);
    const len = 0.043 - (i === 3 ? 0.009 : 0);
    box(finger, 0.018, len, 0.021, glove, 0, len / 2, 0, 0.008);
    box(
      finger,
      0.017,
      0.03,
      0.02,
      glove,
      0,
      len + 0.009,
      -0.012,
      0.007,
    ).rotation.x = -0.9;
    box(finger, 0.014, 0.014, 0.006, trim, 0, 0.025, 0.012, 0.005);
  }
  const thumb = new T.Group();
  thumb.position.set(left ? 0.049 : -0.049, 0.006, 0);
  thumb.rotation.set(-0.6, 0, left ? -0.6 : 0.6);
  g.add(thumb);
  box(thumb, 0.027, 0.056, 0.028, glove, 0, 0.015, -0.008, 0.012);
  box(thumb, 0.024, 0.029, 0.026, glove, 0, 0.044, -0.023, 0.011).rotation.x =
    -0.65;
  cylinder(g, 0.05, 0.046, 0.06, trim, 0, -0.087, 0.007, "y");
  return g;
}
const frames = (t, keys) => {
  let a = keys[0],
    b = keys[keys.length - 1];
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i][0]) {
      a = keys[i - 1];
      b = keys[i];
      break;
    }
  }
  let u = T.MathUtils.clamp((t - a[0]) / (b[0] - a[0] || 1), 0, 1);
  u = u * u * (3 - 2 * u);
  return a.slice(1).map((v, i) => T.MathUtils.lerp(v, b[i + 1], u));
};
export function createViewmodel(camera) {
  const root = new T.Group();
  camera.add(root);
  const pose = new T.Group();
  pose.scale.setScalar(0.8);
  root.add(pose);
  const gun = createRevolver();
  pose.add(gun.group);
  const right = hand(pose);
  right.position.set(0.014, -0.17, 0.135);
  right.rotation.set(0.08, 0.06, -0.08);
  const left = hand(pose, true);
  left.position.set(-0.074, -0.18, 0.16);
  left.rotation.set(0.18, 0.15, -0.3);
  const loader = new T.Group();
  left.add(loader);
  loader.position.set(0, 0.095, -0.11);
  cylinder(loader, 0.055, 0.055, 0.024, dark, 0, 0, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    cylinder(
      loader,
      0.013,
      0.013,
      0.067,
      brass,
      Math.cos(a) * 0.037,
      Math.sin(a) * 0.037,
      -0.04,
    );
  }
  loader.visible = false;
  const arms = new T.Group();
  pose.add(arms);
  link(
    arms,
    new T.Vector3(0.015, -0.265, 0.145),
    new T.Vector3(0.14, -0.36, 0.37),
    0.046,
    0.068,
    sleeve,
  );
  link(
    arms,
    new T.Vector3(-0.075, -0.275, 0.17),
    new T.Vector3(-0.38, -0.39, 0.37),
    0.047,
    0.071,
    sleeve,
  );
  // Raised fabric seams on forearms.
  link(
    arms,
    new T.Vector3(0.054, -0.28, 0.15),
    new T.Vector3(0.19, -0.37, 0.36),
    0.002,
    0.003,
    trim,
  );
  const flash = new T.Group();
  gun.muzzle.add(flash);
  const flashMat = new T.MeshBasicMaterial({
    color: 0xffd891,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const burst = mesh(
    flash,
    new T.ConeGeometry(0.047, 0.18, 7),
    flashMat,
    0,
    0,
    -0.07,
  );
  burst.rotation.x = -Math.PI / 2;
  const light = new T.PointLight(0xffc68c, 0, 3);
  gun.muzzle.add(light);
  let shotAt = -10,
    reloadAt = -10,
    inspectAt = -10,
    round = 0,
    phase = 0,
    lastY = 0,
    land = 0;
  let ads = 0,
    sprint = 0,
    swayX = 0,
    swayY = 0;
  return {
    root,
    gun,
    muzzle: gun.muzzle,
    fire(now) {
      shotAt = now;
      round++;
      inspectAt = -10;
    },
    reload(now) {
      reloadAt = now;
      inspectAt = -10;
    },
    inspect(now) {
      if (now - reloadAt > 2.65) inspectAt = now;
    },
    reset() {
      reloadAt = -10;
      inspectAt = -10;
      shotAt = -10;
    },
    update(dt, now, state, input, look) {
      const velocity = Math.hypot(state.vx, state.vz),
        moving = state.grounded ? Math.min(1, velocity / 5) : 0;
      ads = T.MathUtils.damp(ads, input.aim ? 1 : 0, 14, dt);
      sprint = T.MathUtils.damp(
        sprint,
        input.sprint && velocity > 5 && !input.aim ? 1 : 0,
        10,
        dt,
      );
      phase += velocity * dt * 1.8;
      if (state.grounded && lastY < -0.3) land = Math.min(0.06, -lastY * 0.005);
      lastY = state.vy;
      land = T.MathUtils.damp(land, 0, 16, dt);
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
      const shot = now - shotAt,
        kick =
          shot < 0.38
            ? Math.exp(-shot * 15) *
              Math.sin((Math.min(1, shot / 0.025) * Math.PI) / 2)
            : 0;
      const r = now - reloadAt,
        inspecting = now - inspectAt;
      let rx = 0,
        ry = 0,
        rz = 0,
        px = 0,
        py = 0,
        pz = 0;
      if (r >= 0 && r < 2.65) {
        [rx, ry, rz, px, py, pz] = frames(r, [
          [0, 0, 0, 0, 0, 0, 0],
          [0.28, 0.23, -0.28, -0.4, -0.04, -0.1, 0.1],
          [0.65, 0.4, -0.45, -0.6, -0.02, -0.08, 0.12],
          [0.95, -0.3, -0.5, -0.55, -0.02, 0.03, 0.1],
          [1.2, 0.35, -0.45, -0.6, -0.02, -0.08, 0.12],
          [2.05, 0.35, -0.45, -0.6, -0.02, -0.08, 0.12],
          [2.35, 0.15, -0.2, -0.25, 0, -0.04, 0.04],
          [2.65, 0, 0, 0, 0, 0, 0],
        ]);
      } else if (inspecting >= 0 && inspecting < 3.7) {
        [rx, ry, rz, px, py, pz] = frames(inspecting, [
          [0, 0, 0, 0, 0, 0, 0],
          [0.55, -0.08, -0.95, -0.18, -0.09, 0.08, 0.02],
          [1.4, 0.12, -1.12, -0.1, -0.08, 0.07, 0],
          [2.1, -0.3, 0.55, 0.3, -0.14, 0.06, 0.05],
          [2.85, -0.15, 0.8, 0.18, -0.1, 0.08, 0.02],
          [3.7, 0, 0, 0, 0, 0, 0],
        ]);
      }
      pose.position.set(
        T.MathUtils.lerp(0.2, 0, ads) + px - swayX * 0.4,
        T.MathUtils.lerp(-0.22, -0.174, ads) +
          py +
          Math.cos(phase * 2) * 0.004 * moving -
          land +
          swayY * 0.25,
        T.MathUtils.lerp(-0.65, -0.45, ads) + pz + kick * 0.105,
      );
      pose.rotation.set(
        rx + kick * 0.14 + sprint * 0.35 + Math.sin(phase) * 0.006 * moving,
        ry + swayX + (1 - ads) * 0.12,
        rz - swayX * 0.6 + Math.cos(phase) * 0.008 * moving,
      );
      const opening =
        r >= 0 && r < 2.65
          ? frames(r, [
              [0, 0],
              [0.3, 0],
              [0.63, 1],
              [2.1, 1],
              [2.38, 0],
              [2.65, 0],
            ])[0]
          : 0;
      gun.swing.rotation.z = opening * 1.08;
      gun.drum.rotation.z = T.MathUtils.damp(
        gun.drum.rotation.z,
        (round * Math.PI) / 3,
        25,
        dt,
      );
      gun.hammer.rotation.x = -0.15 - kick * 0.75;
      gun.trigger.rotation.x = -0.3 - kick * 0.5;
      left.position.x = -0.074 - opening * 0.17;
      left.position.y = -0.18 - opening * 0.04;
      loader.visible = r > 1.15 && r < 2.05;
      flash.visible = shot < 0.045;
      flash.rotation.z = round * 2.4;
      light.intensity = shot < 0.045 ? 3 : 0;
      return ads;
    },
  };
}
export function createPlayer() {
  const group = new T.Group(),
    body = new T.MeshStandardMaterial({ color: 0x4c555b, roughness: 0.9 }),
    vest = new T.MeshStandardMaterial({ color: 0x30373b, roughness: 0.85 });
  box(group, 0.44, 0.54, 0.25, body, 0, 1.12, 0, 0.06);
  box(group, 0.41, 0.38, 0.29, vest, 0, 1.15, -0.015, 0.035);
  for (let i = 0; i < 3; i++)
    box(group, 0.105, 0.14, 0.055, trim, -0.13 + i * 0.13, 1.12, -0.18, 0.015);
  cylinder(group, 0.12, 0.11, 0.09, trim, 0, 1.47, 0, "y");
  mesh(group, new T.SphereGeometry(0.165, 20, 16), glove, 0, 1.63, 0).scale.set(
    0.85,
    1.12,
    0.9,
  );
  mesh(
    group,
    new T.SphereGeometry(0.179, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
    vest,
    0,
    1.68,
    0,
  );
  box(group, 0.23, 0.067, 0.033, dark, 0, 1.66, -0.143, 0.02);
  const limbs = [];
  for (const side of [-1, 1]) {
    const leg = new T.Group();
    leg.position.set(side * 0.115, 0.88, 0);
    group.add(leg);
    link(leg, new T.Vector3(), new T.Vector3(0, -0.37, 0), 0.085, 0.07, body);
    const knee = new T.Group();
    knee.position.y = -0.37;
    leg.add(knee);
    link(knee, new T.Vector3(), new T.Vector3(0, -0.34, 0), 0.07, 0.055, body);
    box(knee, 0.145, 0.12, 0.26, rubber, 0, -0.37, -0.05, 0.035);
    const arm = new T.Group();
    arm.position.set(side * 0.29, 1.34, 0);
    group.add(arm);
    link(
      arm,
      new T.Vector3(),
      new T.Vector3(side * 0.015, -0.24, -0.13),
      0.065,
      0.05,
      body,
    );
    link(
      arm,
      new T.Vector3(side * 0.015, -0.24, -0.13),
      new T.Vector3(side * 0.13, -0.15, -0.35),
      0.05,
      0.041,
      body,
    );
    const h = hand(arm, side < 0);
    h.scale.setScalar(0.9);
    h.position.set(side * 0.13, -0.13, -0.36);
    h.rotation.x = -Math.PI / 2;
    limbs.push({ leg, knee, arm, side });
  }
  const gun = createRevolver();
  gun.group.position.set(0.12, 1.21, -0.4);
  group.add(gun.group);
  return { group, limbs, gun };
}
