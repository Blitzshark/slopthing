import * as T from "three";
import { clone } from "/vendor/skeleton.js";
let template;
export async function loadSurvivor() {
  const r = await fetch("/models/survivor.json");
  if (!r.ok) throw Error("Survivor model unavailable");
  template = await new T.ObjectLoader().parseAsync(await r.json());
}
function mesh(g, geo, mat, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  g.add(m);
  return m;
}
export function survivor() {
  const root = new T.Group(),
    body = clone(template);
  body.rotation.y = Math.PI;
  root.add(body);
  const mixer = new T.AnimationMixer(body);
  if (template.animations[0]) mixer.clipAction(template.animations[0]).play();
  const joints = {};
  body.traverse((o) => {
    if (o.isMesh) {
      o.frustumCulled = false;
      o.castShadow = o.receiveShadow = true;
    }
    if (o.isBone) joints[o.name.replace("mixamorig", "")] = o;
  });
  let previous = 0;
  return {
    root,
    update(p, time) {
      const dt = Math.max(0, Math.min(0.08, time - previous));
      previous = time;
      if (p.alive) {
        if ((p.speed || 0) > 0.2)
          mixer.update(dt * Math.min(1.7, (p.speed || 0) / 3.65));
        else mixer.setTime(0);
      }
      if (!p.alive) {
        root.rotation.z = T.MathUtils.damp(root.rotation.z, -1.25, 8, dt);
        root.position.y = T.MathUtils.damp(root.position.y, 0.25, 8, dt);
        return;
      }
      root.rotation.z = 0;
      root.scale.y = T.MathUtils.damp(
        root.scale.y,
        p.crouch ? 0.58 : 1,
        12,
        dt,
      );
      const moving = Math.min(1, (p.speed || 0) / 3),
        cycle = time * (p.sprint ? 12 : 8);
      for (const [side, offset] of [
        ["Left", 0],
        ["Right", Math.PI],
      ]) {
        if (joints[side + "UpLeg"])
          joints[side + "UpLeg"].rotation.x +=
            Math.sin(cycle + offset) * 0.52 * moving;
        if (joints[side + "Leg"])
          joints[side + "Leg"].rotation.x +=
            Math.max(0, -Math.sin(cycle + offset)) * 0.7 * moving;
        if (joints[side + "Arm"]) {
          joints[side + "Arm"].rotation.z += (side === "Left" ? 1 : -1) * 0.04;
          joints[side + "Arm"].rotation.x +=
            Math.sin(cycle + offset + Math.PI) * 0.35 * moving;
        }
        if (joints[side + "ForeArm"])
          joints[side + "ForeArm"].rotation.x -= p.working ? 0.9 : 0.22;
      }
      if (joints.Head) joints.Head.rotation.x -= p.pitch * 0.35;
    },
    dispose() {
      mixer.stopAllAction();
      body.traverse((o) => {
        if (o.isSkinnedMesh) o.skeleton.dispose();
      });
    },
  };
}
export function shade() {
  const root = new T.Group(),
    body = new T.Group();
  root.add(body);
  const black = new T.MeshStandardMaterial({
      color: 0x030408,
      emissive: 0x151327,
      emissiveIntensity: 0.25,
      roughness: 0.9,
    }),
    edge = new T.MeshStandardMaterial({ color: 0x14131e, roughness: 0.75 }),
    eye = new T.MeshBasicMaterial({ color: 0xc2c1df });
  const torso = mesh(
    body,
    new T.CapsuleGeometry(0.31, 0.75, 8, 18),
    black,
    0,
    1.45,
  );
  torso.scale.set(1, 1.13, 0.68);
  mesh(body, new T.SphereGeometry(0.25, 20, 16), black, 0, 2.45).scale.set(
    0.85,
    1.25,
    0.8,
  );
  for (const s of [-1, 1]) {
    mesh(body, new T.SphereGeometry(0.021, 10, 6), eye, s * 0.075, 2.48, -0.19);
    const leg = mesh(
      body,
      new T.CapsuleGeometry(0.105, 0.83, 6, 12),
      black,
      s * 0.2,
      0.55,
    );
    leg.name = "leg" + s;
    leg.rotation.z = s * 0.08;
    mesh(
      body,
      new T.ConeGeometry(0.12, 0.4, 8),
      edge,
      s * 0.2,
      0.12,
      -0.06,
    ).rotation.x = Math.PI;
  }
  const arms = [];
  for (const s of [-1, 1]) {
    const arm = new T.Group();
    arm.position.set(s * 0.37, 1.95, 0);
    body.add(arm);
    const upper = mesh(
      arm,
      new T.CapsuleGeometry(0.095, 0.65, 6, 12),
      black,
      s * 0.05,
      -0.4,
    );
    upper.rotation.z = -s * 0.12;
    mesh(arm, new T.CapsuleGeometry(0.07, 0.7, 6, 12), black, s * 0.13, -1.05);
    const palm = mesh(
      arm,
      new T.SphereGeometry(0.14, 12, 8),
      black,
      s * 0.13,
      -1.5,
      -0.04,
    );
    palm.scale.set(0.7, 1.3, 0.5);
    for (let i = 0; i < 5; i++) {
      const points = [
        new T.Vector3(s * 0.13 + (i - 2) * 0.035, -1.5, -0.04),
        new T.Vector3(s * 0.13 + (i - 2) * 0.045, -1.72, -0.15),
        new T.Vector3(s * 0.13 + (i - 2) * 0.04, -1.8, -0.34),
      ];
      mesh(
        arm,
        new T.TubeGeometry(new T.CatmullRomCurve3(points), 8, 0.012, 5, false),
        edge,
      );
    }
    arms.push(arm);
  }
  const tendrils = [];
  for (let i = 0; i < 7; i++) {
    const points = [
      new T.Vector3(0, 1.7, 0.1),
      new T.Vector3(Math.sin(i * 2.3) * 0.6, 1, 0.4),
      new T.Vector3(Math.sin(i * 2.3) * 0.75, 0.1, 0.5 + Math.cos(i) * 0.3),
    ];
    const t = mesh(
      body,
      new T.TubeGeometry(new T.CatmullRomCurve3(points), 14, 0.025, 5, false),
      black,
    );
    tendrils.push(t);
  }
  const smokeCanvas = document.createElement("canvas");
  smokeCanvas.width = smokeCanvas.height = 64;
  const sc = smokeCanvas.getContext("2d"),
    gradient = sc.createRadialGradient(32, 32, 2, 32, 32, 32);
  gradient.addColorStop(0, "rgba(2,3,9,.7)");
  gradient.addColorStop(0.5, "rgba(4,5,14,.35)");
  gradient.addColorStop(1, "rgba(4,5,14,0)");
  sc.fillStyle = gradient;
  sc.fillRect(0, 0, 64, 64);
  const smokeTexture = new T.CanvasTexture(smokeCanvas),
    wisps = [];
  for (let i = 0; i < 14; i++) {
    const m = new T.SpriteMaterial({
      map: smokeTexture,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const sprite = new T.Sprite(m);
    sprite.scale.setScalar(0.7 + (i % 3) * 0.23);
    body.add(sprite);
    wisps.push(sprite);
  }
  return {
    root,
    update(p, time) {
      const pulse = Math.max(0, 1 - (time - p.attackAt) / 0.55);
      const moving = Math.min(1, (p.speed || 0) / 5);
      body.position.y = Math.sin(time * 2) * 0.035;
      body.rotation.z = Math.sin(time * 1.8) * 0.025;
      arms.forEach((a, i) => {
        a.rotation.x = -(pulse * Math.PI * 0.8) + Math.sin(time * 4 + i) * 0.05;
        a.rotation.z = (i ? 1 : -1) * Math.sin(pulse * Math.PI) * 0.7;
      });
      for (const s of [-1, 1])
        root.getObjectByName("leg" + s).rotation.x =
          Math.sin(time * 8 + s) * 0.35 * moving;
      wisps.forEach((s, i) => {
        s.position.set(
          Math.sin(i * 2.4 + time * 0.4) * 0.4,
          0.4 + (i % 7) * 0.27 + Math.sin(time + i) * 0.08,
          Math.cos(i * 2.4 + time * 0.4) * 0.3,
        );
        s.material.opacity = 0.4 + Math.sin(time * 1.3 + i) * 0.15;
      });
      tendrils.forEach(
        (t, i) => (t.rotation.y = Math.sin(time * 2 + i) * 0.12),
      );
    },
    dispose() {
      body.traverse((o) => o.geometry?.dispose());
      wisps.forEach((s) => s.material.dispose());
      smokeTexture.dispose();
      black.dispose();
      edge.dispose();
      eye.dispose();
    },
  };
}
export function firstHands(role) {
  const root = new T.Group();
  const skin = new T.MeshStandardMaterial({
      color: role === "monster" ? 0x090a11 : 0xb89f85,
      roughness: 0.8,
    }),
    cloth = new T.MeshStandardMaterial({
      color: role === "monster" ? 0x10111a : 0x45574f,
      roughness: 0.8,
    });
  const arms = [];
  for (const s of [-1, 1]) {
    const arm = new T.Group();
    arm.position.set(s * 0.33, -0.38, -0.45);
    root.add(arm);
    const forearm = mesh(
      arm,
      new T.CapsuleGeometry(role === "monster" ? 0.045 : 0.055, 0.45, 6, 12),
      cloth,
      0,
      -0.07,
      0.17,
    );
    forearm.rotation.x = -0.5;
    const palm = mesh(
      arm,
      new T.SphereGeometry(0.075, 12, 8),
      skin,
      0,
      0.06,
      -0.03,
    );
    palm.scale.set(0.8, 1.1, 0.65);
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 0.027;
      if (role === "monster") {
        const path = new T.CatmullRomCurve3([
          new T.Vector3(x, 0.11, -0.05),
          new T.Vector3(x * 1.2, 0.19, -0.15),
          new T.Vector3(x, 0.1, -0.28),
        ]);
        mesh(arm, new T.TubeGeometry(path, 8, 0.009, 5, false), skin);
      } else {
        const finger = mesh(
          arm,
          new T.CapsuleGeometry(0.012, 0.07, 3, 6),
          skin,
          x,
          0.075,
          -0.09,
        );
        finger.rotation.x = 1;
      }
    }
    arms.push(arm);
  }
  let torch;
  if (role === "survivor") {
    torch = new T.Group();
    root.add(torch);
    torch.position.set(0.33, -0.27, -0.56);
    const shell = mesh(
      torch,
      new T.CylinderGeometry(0.055, 0.045, 0.26, 16),
      cloth,
    );
    shell.rotation.x = Math.PI / 2;
    mesh(
      torch,
      new T.CircleGeometry(0.047, 16),
      new T.MeshBasicMaterial({ color: 0xe6efd2 }),
      0,
      0,
      -0.135,
    );
  }
  return {
    root,
    update(p, time) {
      const pulse =
        role === "monster" ? Math.max(0, 1 - (time - p.attackAt) / 0.6) : 0;
      arms.forEach((a, i) => {
        a.rotation.x = -pulse * 0.8;
        a.rotation.y = (i ? 1 : -1) * Math.sin(pulse * Math.PI) * 0.9;
        a.position.y =
          -0.38 +
          Math.sin(time * (p.sprint ? 12 : 8) + i) *
            Math.min(0.018, (p.speed || 0) * 0.004);
        a.position.z = -0.45 - Math.sin(pulse * Math.PI) * 0.1;
      });
      if (torch) torch.visible = p.flashlight;
      root.position.y = p.sprint ? -0.07 : 0;
    },
    dispose() {
      root.traverse((o) => o.geometry?.dispose());
      skin.dispose();
      cloth.dispose();
    },
  };
}
