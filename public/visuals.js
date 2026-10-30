import * as T from "three";
import { ISLANDS, COVERS } from "./world.js";
import { SPELLS } from "./spells.js";
const sphere = new T.SphereGeometry(1, 12, 8),
  cone = new T.ConeGeometry(1, 1, 10),
  cylinder = new T.CylinderGeometry(1, 1, 1, 12),
  box = new T.BoxGeometry(1, 1, 1),
  octa = new T.OctahedronGeometry(1),
  ring = new T.TorusGeometry(1, 0.014, 5, 48);
const materials = new Map();
const mat = (color, basic = false) => {
  const key = color + ":" + basic;
  if (!materials.has(key))
    materials.set(
      key,
      basic
        ? new T.MeshBasicMaterial({ color })
        : new T.MeshStandardMaterial({
            color,
            roughness: 0.78,
            metalness: 0.07,
          }),
    );
  return materials.get(key);
};
function mesh(parent, geometry, color, size, pos = [0, 0, 0], basic = false) {
  const o = new T.Mesh(geometry, mat(color, basic));
  o.scale.set(...size);
  o.position.set(...pos);
  o.castShadow = o.receiveShadow = !basic;
  parent.add(o);
  return o;
}
function softTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d"),
    g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "#ffffffff");
  g.addColorStop(0.12, "#ffffffbb");
  g.addColorStop(0.4, "#ffffff30");
  g.addColorStop(1, "#ffffff00");
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(c);
}
const glow = softTexture(),
  spriteMaterials = new Map();
function glowSprite(parent, color, size) {
  if (!spriteMaterials.has(color))
    spriteMaterials.set(
      color,
      new T.SpriteMaterial({
        map: glow,
        color,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        opacity: 0.75,
      }),
    );
  const s = new T.Sprite(spriteMaterials.get(color));
  s.scale.setScalar(size);
  parent.add(s);
  return s;
}
function floorTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const x = c.getContext("2d");
  x.fillStyle = "#89939a";
  x.fillRect(0, 0, 512, 512);
  x.strokeStyle = "#565e7344";
  x.lineWidth = 2;
  for (let y = 0; y <= 512; y += 64) {
    x.beginPath();
    x.moveTo(0, y);
    x.lineTo(512, y);
    x.stroke();
    for (let a = 0; a < 512; a += 96) {
      x.beginPath();
      x.moveTo(a + (y % 128 ? 48 : 0), y);
      x.lineTo(a + (y % 128 ? 48 : 0), y + 64);
      x.stroke();
    }
  }
  for (let i = 0; i < 2500; i++) {
    x.fillStyle = i % 2 ? "#ffffff08" : "#00000008";
    x.fillRect((i * 191) % 512, (i * 277) % 512, 1, 1);
  }
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(4, 4);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
export function buildArena(scene) {
  const stone = new T.MeshStandardMaterial({
      color: 0x889097,
      map: floorTexture(),
      roughness: 0.94,
    }),
    dark = 0x4d5873,
    accent = 0x80d2d9;
  const crystals = [];
  for (const island of ISLANDS) {
    const top = new T.Mesh(
      new T.CylinderGeometry(island.r, island.r * 0.97, 1.1, 64),
      stone,
    );
    top.position.set(island.x, -0.55, island.z);
    top.receiveShadow = true;
    scene.add(top);
    const bottom = mesh(
      scene,
      cone,
      dark,
      [island.r * 0.98, 9, island.r * 0.98],
      [island.x, -5.5, island.z],
    );
    bottom.rotation.z = Math.PI;
    for (let j = 0; j < 2; j++) {
      const r = mesh(
        scene,
        ring,
        j ? 0x67769b : accent,
        [
          island.r - 0.3 - j * 0.2,
          island.r - 0.3 - j * 0.2,
          island.r - 0.3 - j * 0.2,
        ],
        [island.x, 0.02, island.z],
        true,
      );
      r.rotation.x = Math.PI / 2;
    }
    if (island.r < 10) {
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5;
        const crystal = mesh(
          scene,
          octa,
          0x9dc9ed,
          [0.2, 0.65, 0.2],
          [island.x + Math.cos(a) * 6, 1.4, island.z + Math.sin(a) * 6],
          true,
        );
        crystals.push(crystal);
      }
    }
  }
  const bridgeMaterial = new T.MeshStandardMaterial({
    color: 0x72848b,
    roughness: 0.8,
  });
  for (const axis of [0, 1]) {
    const b = new T.Mesh(box, bridgeMaterial);
    b.scale.set(axis ? 5.2 : 57, 0.18, axis ? 57 : 5.2);
    b.position.y = -0.07;
    b.receiveShadow = true;
    scene.add(b);
  }
  for (const c of COVERS) {
    const base = mesh(
      scene,
      cylinder,
      0x4e5e77,
      [c.r, c.h, c.r],
      [c.x, c.h / 2, c.z],
    );
    const cap = mesh(
      scene,
      cylinder,
      0xb1b7b2,
      [c.r * 1.1, 0.24, c.r * 1.1],
      [c.x, c.h, c.z],
    );
    for (const y of [0.3, c.h - 0.35]) {
      const line = mesh(
        scene,
        ring,
        accent,
        [c.r * 1.015, c.r * 1.015, c.r * 1.015],
        [c.x, y, c.z],
        true,
      );
      line.rotation.x = Math.PI / 2;
    }
  }
  const core = mesh(
    scene,
    octa,
    0x9bd5ff,
    [0.65, 1.5, 0.65],
    [0, 6.9, 0],
    true,
  );
  glowSprite(core, 0x8dc4fa, 6);
  crystals.push(core);
  const halo = mesh(scene, ring, 0xc8b99a, [3.3, 3.3, 3.3], [0, 0.04, 0], true);
  halo.rotation.x = Math.PI / 2;
  for (let j = 0; j < 12; j++) {
    const a = (j * Math.PI * 2) / 12,
      r = 14.7;
    const mark = mesh(
      scene,
      box,
      0xcabf9b,
      [0.07, 0.018, 0.7],
      [Math.sin(a) * r, 0.015, Math.cos(a) * r],
      true,
    );
    mark.rotation.y = a;
  }
  const rocks = new T.InstancedMesh(octa, mat(0x475574), 100),
    dummy = new T.Object3D();
  for (let i = 0; i < 100; i++) {
    const a = i * 2.39996,
      r = 42 + (i % 9) * 2;
    dummy.position.set(Math.sin(a) * r, -5 - (i % 7) * 2, Math.cos(a) * r);
    dummy.scale.setScalar(0.4 + (i % 5) * 0.35);
    dummy.rotation.set(i * 0.3, i * 0.7, 0);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
  }
  scene.add(rocks);
  const starsGeometry = new T.BufferGeometry(),
    starPos = [];
  for (let i = 0; i < 250; i++) {
    const a = i * 2.39996,
      b = ((i * 0.618) % 1) * Math.PI * 0.45;
    starPos.push(
      Math.cos(a) * Math.sin(b) * 150,
      Math.cos(b) * 150,
      Math.sin(a) * Math.sin(b) * 150,
    );
  }
  starsGeometry.setAttribute(
    "position",
    new T.Float32BufferAttribute(starPos, 3),
  );
  scene.add(
    new T.Points(
      starsGeometry,
      new T.PointsMaterial({
        color: 0xc5ddf2,
        size: 0.15,
        sizeAttenuation: true,
      }),
    ),
  );
  const moon = mesh(scene, sphere, 0xd8ddda, [7, 7, 7], [-28, 24, -55], true);
  moon.material.fog = false;
  const moonHalo = glowSprite(scene, 0x8caed0, 35);
  moonHalo.position.copy(moon.position);
  return {
    update(time) {
      for (let i = 0; i < crystals.length; i++) {
        const c = crystals[i];
        c.rotation.y = time * 0.4 + i;
        c.rotation.z = Math.sin(time * 0.6 + i) * 0.07;
      }
    },
  };
}
export function createWizard(color, ghost = false) {
  const root = new T.Group(),
    body = new T.Group(),
    owned = new Set();
  root.add(body);
  const robe = mesh(body, cone, color, [0.42, 1.08, 0.36], [0, 0.75, 0]);
  const belt = mesh(body, cylinder, 0xd0b887, [0.25, 0.09, 0.24], [0, 0.94, 0]);
  const head = mesh(body, sphere, 0xe4c6a5, [0.205, 0.23, 0.19], [0, 1.42, 0]);
  const hat = new T.Group();
  hat.position.set(0, 1.64, 0);
  hat.rotation.z = -0.12;
  body.add(hat);
  mesh(hat, cone, color, [0.28, 0.69, 0.27], [0, 0.22, 0]);
  mesh(hat, cylinder, color, [0.38, 0.045, 0.36], [0, -0.09, 0]);
  mesh(hat, cylinder, 0xd2b77d, [0.27, 0.065, 0.25], [0, -0.045, 0]);
  mesh(body, cone, 0xe3e0d1, [0.16, 0.32, 0.1], [0, 1.21, -0.17]).rotation.z =
    Math.PI;
  for (const side of [-1, 1]) {
    mesh(
      body,
      sphere,
      0x263344,
      [0.04, 0.047, 0.02],
      [side * 0.073, 1.46, -0.172],
    );
    mesh(
      body,
      sphere,
      0xd1e9e3,
      [0.018, 0.024, 0.011],
      [side * 0.073, 1.465, -0.19],
      true,
    );
    mesh(body, sphere, 0x30384b, [0.12, 0.1, 0.2], [side * 0.15, 0.11, -0.05]);
  }
  const arms = [];
  for (const side of [-1, 1]) {
    const arm = new T.Group();
    arm.position.set(side * 0.25, 1.13, 0);
    arm.rotation.z = side * 0.3;
    body.add(arm);
    mesh(arm, cone, color, [0.13, 0.46, 0.13], [0, -0.18, 0]).rotation.z =
      Math.PI;
    mesh(arm, sphere, 0xe2c4a2, [0.09, 0.09, 0.09], [0, -0.39, -0.02]);
    arms.push(arm);
  }
  const ward = new T.Group();
  ward.position.y = 1;
  root.add(ward);
  for (let i = 0; i < 3; i++) {
    const r = mesh(ward, ring, 0x92f6cb, [1.23, 1.23, 1.23], [0, 0, 0], true);
    r.rotation.set((i * Math.PI) / 3, (i * Math.PI) / 3, 0);
  }
  ward.visible = false;
  const ice = mesh(root, octa, 0x8eeaff, [0.7, 1.15, 0.65], [0, 0.95, 0]);
  ice.material = new T.MeshBasicMaterial({
    color: 0x9ee9ff,
    transparent: true,
    opacity: 0.22,
    wireframe: true,
  });
  ice.visible = false;
  owned.add(ice.material);
  if (ghost)
    root.traverse((o) => {
      if (o.isMesh) {
        o.material = o.material.clone();
        owned.add(o.material);
        o.material.transparent = true;
        o.material.opacity = 0.48;
        o.material.depthWrite = false;
      }
    });
  return {
    root,
    update(p, time) {
      root.visible = p.health > 0;
      body.position.y = Math.sin(time * 3) * 0.014;
      const walking = Math.min(1, Math.hypot(p.vx || 0, p.vz || 0) / 5);
      body.rotation.z = Math.sin(time * 9) * 0.035 * walking;
      hat.rotation.z = -0.12 + Math.sin(time * 6) * 0.04 * walking;
      for (let i = 0; i < arms.length; i++)
        arms[i].rotation.x =
          0.3 +
          Math.sin(time * 9 + i * Math.PI) * 0.3 * walking +
          (time - p.castAt < 0.4 ? 0.8 : 0);
      ward.visible = p.shield > 0;
      ward.rotation.y = time;
      ice.visible = p.freeze > 0;
    },
    dispose() {
      owned.forEach((m) => m.dispose());
    },
  };
}
export function createDragon(color) {
  const root = new T.Group();
  mesh(root, sphere, 0x75877c, [0.35, 0.27, 0.7]);
  mesh(root, sphere, 0xd0bc8c, [0.22, 0.2, 0.45], [0, -0.13, -0.05]);
  mesh(root, sphere, color, [0.27, 0.24, 0.32], [0, 0.14, -0.67]);
  mesh(root, box, color, [0.25, 0.12, 0.34], [0, 0.07, -0.93]);
  for (const side of [-1, 1]) {
    mesh(
      root,
      sphere,
      0xffdf8a,
      [0.045, 0.04, 0.045],
      [side * 0.24, 0.23, -0.81],
      true,
    );
    const h = mesh(
      root,
      cone,
      0xdccba5,
      [0.055, 0.27, 0.055],
      [side * 0.17, 0.4, -0.52],
    );
    h.rotation.z = side * 0.3;
    const foot = mesh(
      root,
      cone,
      0x56685e,
      [0.08, 0.28, 0.08],
      [side * 0.22, -0.3, 0.25],
    );
    foot.rotation.x = 0.5;
  }
  const tail = mesh(root, cone, color, [0.22, 1.4, 0.2], [0, 0, 1]);
  tail.rotation.x = Math.PI / 2;
  const wings = [];
  for (const side of [-1, 1]) {
    const w = new T.Group();
    w.position.set(side * 0.2, 0.12, 0.04);
    root.add(w);
    const geometry = new T.BufferGeometry();
    geometry.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        [
          0,
          0,
          -0.35,
          side * 1.65,
          0.1,
          -0.6,
          side * 1.3,
          0,
          0.6,
          0,
          0,
          -0.35,
          side * 1.3,
          0,
          0.6,
          0,
          0,
          0.45,
        ],
        3,
      ),
    );
    geometry.computeVertexNormals();
    const wing = new T.Mesh(
      geometry,
      new T.MeshStandardMaterial({ color, roughness: 0.8, side: T.DoubleSide }),
    );
    w.add(wing);
    wings.push(w);
  }
  return {
    root,
    update(time) {
      wings.forEach(
        (w, i) =>
          (w.rotation.z = (i ? 1 : -1) * (0.2 + Math.sin(time * 8) * 0.6)),
      );
      root.rotation.z = Math.sin(time * 4) * 0.06;
    },
    dispose() {
      for (const wing of wings)
        for (const mesh of wing.children) {
          mesh.geometry.dispose();
          mesh.material.dispose();
        }
    },
  };
}
export function createHands(camera) {
  const root = new T.Group();
  camera.add(root);
  const hands = [];
  for (const side of [-1, 1]) {
    const hand = new T.Group();
    hand.position.set(side * 0.29, -0.3, -0.49);
    root.add(hand);
    const sleeve = mesh(
      hand,
      cylinder,
      0x506883,
      [0.09, 0.45, 0.09],
      [0, -0.09, 0.27],
    );
    sleeve.rotation.x = Math.PI / 2 + 0.25;
    const cuff = mesh(
      hand,
      cylinder,
      0xc9b68c,
      [0.09, 0.08, 0.09],
      [0, -0.02, 0.065],
    );
    cuff.rotation.x = Math.PI / 2;
    mesh(hand, sphere, 0xd9bda1, [0.08, 0.095, 0.046]);
    for (let i = 0; i < 4; i++) {
      const f = mesh(
        hand,
        cylinder,
        0xd9bda1,
        [0.013, 0.075, 0.013],
        [-0.05 + i * 0.032, 0.08, -0.005],
      );
      f.rotation.x = -0.45;
      mesh(
        hand,
        sphere,
        0xd9bda1,
        [0.013, 0.022, 0.014],
        [-0.05 + i * 0.032, 0.115, -0.025],
      );
    }
    const thumb = mesh(
      hand,
      cylinder,
      0xd9bda1,
      [0.018, 0.075, 0.018],
      [side * 0.075, 0.015, -0.015],
    );
    thumb.rotation.z = -side * 0.7;
    hands.push(hand);
  }
  const orb = mesh(
    hands[1],
    octa,
    0xff985b,
    [0.035, 0.055, 0.035],
    [0, 0.23, -0.03],
    true,
  );
  orb.material = orb.material.clone();
  const aura = glowSprite(hands[1], 0xff985b, 0.65);
  aura.position.copy(orb.position);
  aura.material = aura.material.clone();
  return {
    root,
    update(time, spell, castAge, speed) {
      const color = SPELLS[spell]?.color || 0xff985b;
      orb.material.color.setHex(color);
      aura.material.color.setHex(color);
      orb.rotation.y = time * 2;
      for (let i = 0; i < 2; i++) {
        const h = hands[i],
          pulse =
            castAge < 0.5
              ? Math.sin((Math.max(0, castAge) / 0.5) * Math.PI)
              : 0;
        h.position.y =
          -0.3 +
          Math.sin(time * speed * 1.5 + i) * Math.min(0.012, speed * 0.002) +
          pulse * 0.09;
        h.rotation.x = -pulse * 0.2;
        h.rotation.z = (i ? 1 : -1) * (0.06 + pulse * 0.12);
      }
    },
  };
}
export function createEffects(scene) {
  const particles = [],
    dummy = new T.Object3D(),
    geometry = new T.IcosahedronGeometry(0.06, 0),
    cloud = new T.InstancedMesh(
      geometry,
      new T.MeshBasicMaterial({ color: 0xffffff }),
      360,
    );
  cloud.frustumCulled = false;
  cloud.count = 0;
  cloud.instanceColor = new T.InstancedBufferAttribute(
    new Float32Array(360 * 3).fill(1),
    3,
  );
  scene.add(cloud);
  const color = new T.Color();
  let low = false;
  return {
    setLow(value) {
      low = value;
    },
    spawn(x, y, z, tint, count = 18) {
      for (let i = 0; i < count; i++) {
        if (particles.length >= (low ? 100 : 360)) particles.shift();
        const a = i * 2.39996,
          r = 0.6 + Math.random() * 3;
        particles.push({
          x,
          y,
          z,
          vx: Math.sin(a) * r,
          vy: (Math.random() - 0.25) * 5,
          vz: Math.cos(a) * r,
          life: 0.35 + Math.random() * 0.55,
          color: tint,
        });
      }
    },
    update(dt) {
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vy -= 4 * dt;
      }
      particles.forEach((p, i) => {
        dummy.position.set(p.x, p.y, p.z);
        dummy.scale.setScalar(Math.min(1, p.life * 3));
        dummy.updateMatrix();
        cloud.setMatrixAt(i, dummy.matrix);
        cloud.setColorAt(i, color.setHex(p.color));
      });
      cloud.count = particles.length;
      cloud.instanceMatrix.needsUpdate = true;
      if (cloud.instanceColor) cloud.instanceColor.needsUpdate = true;
    },
  };
}
export function createShot(spell) {
  const root = new T.Group(),
    tint = SPELLS[spell].color;
  const core = mesh(
    root,
    octa,
    tint,
    [spell === "freeze" ? 0.12 : 0.2, 0.22, 0.2],
    [0, 0, 0],
    true,
  );
  glowSprite(root, tint, spell === "freeze" ? 0.8 : 1.4);
  return {
    root,
    update(time) {
      core.rotation.set(time * 4, time * 6, 0);
    },
  };
}
export function createSky(scene) {
  const sky = new T.Mesh(
    new T.SphereGeometry(190, 24, 12),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        "varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec3 dir;void main(){vec3 d=normalize(dir);float t=smoothstep(-.15,.85,d.y);vec3 c=mix(vec3(.24,.36,.46),vec3(.045,.07,.17),t);float w=pow(max(0.,1.-abs(d.y-.18)),14.);c+=vec3(.09,.03,.12)*w;gl_FragColor=vec4(c,1.);}",
    }),
  );
  sky.frustumCulled = false;
  scene.add(sky);
  return sky;
}
