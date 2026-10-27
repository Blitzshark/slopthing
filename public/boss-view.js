import * as T from "/vendor/three.js";
import { BOSS_ARENA as A, BOSSES, DEFAULT_APPEARANCE } from "./shared.js";
export function createBossView(scene, human) {
  const group = new T.Group();
  scene.add(group);
  let state = null,
    model = null,
    modelId = null,
    telegraphKey = "",
    lastShot = new Map();
  const bots = new Map(),
    effects = new T.Group(),
    bolts = [];
  scene.add(effects);
  const materials = new Map(),
    geometry = [];
  const mat = (color) => {
    if (!materials.has(color))
      materials.set(
        color,
        new T.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.25 }),
      );
    return materials.get(color);
  };
  function mesh(parent, geo, color, x = 0, y = 0, z = 0) {
    const m = new T.Mesh(geo, mat(color));
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  }
  const floor = new T.Mesh(
    new T.CylinderGeometry(39, 39, 1, 72),
    mat("#444864"),
  );
  floor.position.set(A.x, -0.4, A.z);
  floor.receiveShadow = false;
  scene.add(floor);
  const rim = new T.Mesh(new T.TorusGeometry(38, 0.55, 10, 80), mat("#8a85b5"));
  rim.rotation.x = Math.PI / 2;
  rim.position.set(A.x, 0.2, A.z);
  scene.add(rim);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2,
      pillar = mesh(
        scene,
        new T.CylinderGeometry(0.8, 1.1, 7, 7),
        "#676985",
        A.x + Math.cos(a) * 39,
        3.5,
        A.z + Math.sin(a) * 39,
      );
    mesh(
      scene,
      new T.OctahedronGeometry(1.3),
      "#b4a6e3",
      pillar.position.x,
      7.8,
      pillar.position.z,
    );
  }
  const camera = new T.OrthographicCamera(-54, 54, 38, -38, 0.1, 230);
  camera.position.set(A.x, 73, A.z + 70);
  camera.lookAt(A.x, 0, A.z);
  function createModel(id) {
    if (model) {
      group.remove(model);
      model.traverse((o) => o.geometry?.dispose());
    }
    const boss = BOSSES.find((b) => b.id === id),
      g = new T.Group();
    g.position.set(A.x, 0, A.z);
    g.rotation.y = Math.PI;
    group.add(g);
    g.userData.limbs = [];
    if (id === "astral") {
      const core = mesh(
        g,
        new T.IcosahedronGeometry(2.5, 1),
        boss.core,
        0,
        7,
        0,
      );
      core.material = new T.MeshStandardMaterial({
        color: boss.core,
        emissive: boss.color,
        emissiveIntensity: 0.7,
        metalness: 0.6,
        roughness: 0.2,
      });
      g.userData.core = core;
      for (let i = 0; i < 3; i++) {
        const ring = mesh(
          g,
          new T.TorusGeometry(4 + i * 0.6, 0.18, 8, 48),
          boss.color,
          0,
          7,
          0,
        );
        ring.rotation.set(i * 0.8, 0.3 * i, i);
        g.userData.limbs.push(ring);
      }
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const shard = mesh(
          g,
          new T.OctahedronGeometry(1.2),
          boss.color,
          Math.cos(a) * 6,
          7 + Math.sin(a) * 3,
          Math.sin(a) * 6,
        );
        g.userData.limbs.push(shard);
      }
    } else if (id === "forge") {
      mesh(g, new T.BoxGeometry(5, 5, 3.5), boss.color, 0, 5, 0);
      const core = mesh(
        g,
        new T.SphereGeometry(1.35, 16, 12),
        boss.core,
        0,
        5,
        -1.9,
      );
      core.material = new T.MeshStandardMaterial({
        color: boss.core,
        emissive: "#ff6c35",
        emissiveIntensity: 1,
      });
      g.userData.core = core;
      mesh(g, new T.BoxGeometry(3, 2.3, 2.7), "#7a7170", 0, 9, 0);
      for (const x of [-0.7, 0.7])
        mesh(g, new T.BoxGeometry(0.65, 0.25, 0.15), boss.core, x, 9, -1.4);
      for (const side of [-1, 1]) {
        mesh(
          g,
          new T.CylinderGeometry(0.8, 1, 3, 9),
          "#726f77",
          side * 1.5,
          1.5,
          0,
        );
        const arm = new T.Group();
        arm.position.set(side * 3.6, 6.6, 0);
        g.add(arm);
        mesh(
          arm,
          new T.CylinderGeometry(0.6, 0.9, 4, 9),
          boss.color,
          0,
          -1.5,
          0,
        );
        mesh(arm, new T.BoxGeometry(2.6, 2.5, 2.6), "#777684", 0, -4, 0);
        g.userData.limbs.push(arm);
      }
      for (let i = 0; i < 4; i++)
        mesh(
          g,
          new T.CylinderGeometry(0.4, 0.5, 3, 8),
          "#695f64",
          -1.6 + i * 1.1,
          8,
          1.7,
        );
    } else {
      for (let i = 0; i < 12; i++) {
        const segment = mesh(
          g,
          new T.SphereGeometry(1.5 - i * 0.06, 12, 9),
          i % 2 ? boss.color : "#5d8f9b",
          Math.sin(i * 0.6) * 4,
          6 + Math.cos(i * 0.5) * 2,
          i * 1.4 - 7,
        );
        g.userData.limbs.push(segment);
      }
      const head = mesh(g, new T.ConeGeometry(2, 4, 8), boss.color, 0, 8, -9);
      head.rotation.x = -Math.PI / 2;
      g.userData.core = head;
      for (const side of [-1, 1]) {
        const shape = new T.Shape();
        shape.moveTo(0, 0);
        shape.lineTo(side * 10, 5);
        shape.lineTo(side * 7, -2);
        shape.lineTo(side * 3, -0.8);
        shape.closePath();
        const wing = mesh(
          g,
          new T.ShapeGeometry(shape),
          "#8dc1ce",
          side * 1.5,
          7,
          -2,
        );
        wing.material = new T.MeshStandardMaterial({
          color: "#8dc1ce",
          side: T.DoubleSide,
          emissive: "#294956",
        });
        g.userData.limbs.push(wing);
        mesh(
          g,
          new T.ConeGeometry(0.35, 2.4, 7),
          boss.core,
          side * 1.1,
          10,
          -9,
        );
      }
    }
    g.userData.limbs.forEach((l) => (l.userData.baseY = l.position.y));
    model = g;
    modelId = id;
  }
  function clearEffects() {
    while (effects.children.length) {
      const c = effects.children[0];
      effects.remove(c);
      c.geometry?.dispose();
      c.material?.dispose();
    }
  }
  function shape(s, active) {
    const color = s.outside ? "#77c8b2" : active ? "#e8718b" : "#efc06f";
    let geo;
    if (s.kind === "circle") geo = new T.CircleGeometry(s.r, 40);
    else if (s.kind === "ring")
      geo = new T.RingGeometry(
        Math.max(0.01, s.r - s.width / 2),
        s.r + s.width / 2,
        56,
      );
    else if (s.kind === "line") geo = new T.PlaneGeometry(s.width, s.length);
    else geo = new T.CircleGeometry(s.r, 32, -s.width / 2, s.width);
    const material = new T.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: active ? 0.45 : 0.24,
      side: T.DoubleSide,
      depthWrite: false,
    });
    const m = new T.Mesh(geo, material);
    m.rotation.x = -Math.PI / 2;
    if (s.kind === "line") m.rotation.z = s.angle;
    if (s.kind === "cone") m.rotation.z = s.angle - Math.PI / 2;
    m.position.set(s.x, 0.25, s.z);
    effects.add(m);
    const edge = new T.LineSegments(
      new T.EdgesGeometry(geo),
      new T.LineBasicMaterial({ color, transparent: true, opacity: 0.8 }),
    );
    edge.rotation.copy(m.rotation);
    edge.position.copy(m.position);
    edge.position.y = 0.27;
    effects.add(edge);
  }
  function ingest(value) {
    state = value;
    if (state && state.boss !== modelId) createModel(state.boss);
  }
  function update(dt, time, selfId, width, height) {
    group.visible = !!state;
    effects.visible = !!state;
    const now = time * 1000;
    if (model && state) {
      model.position.y = Math.sin(time * 1.4) * 0.25;
      if (model.userData.core) model.userData.core.rotation.y = time * 0.5;
      model.userData.limbs.forEach((limb, i) => {
        if (modelId === "astral") {
          limb.rotation.y = time * 0.3 + i;
          if (limb.geometry?.type === "TorusGeometry")
            limb.rotation.z = time * 0.2 + i;
        } else if (modelId === "forge")
          limb.rotation.x = Math.sin(time * 2 + i) * 0.25;
        else {
          limb.position.y = limb.userData.baseY + Math.sin(time * 3 + i) * 0.3;
          if (limb.geometry?.type === "ShapeGeometry")
            limb.rotation.z = Math.sin(time * 2) * (i % 2 ? -0.16 : 0.16);
        }
      });
    }
    const currentBots = new Set(
      state?.players.filter((p) => p.bot).map((p) => p.id) || [],
    );
    for (const [id, m] of bots)
      if (!currentBots.has(id)) {
        scene.remove(m);
        m.traverse((o) => o.geometry?.dispose());
        bots.delete(id);
      }
    for (const p of state?.players || []) {
      if (p.bot) {
        let m = bots.get(p.id);
        if (!m) {
          m = human(
            {
              ...DEFAULT_APPEARANCE,
              shirt: ["#9bb6d1", "#d1a483", "#ada1d0"][
                Number(p.id.slice(-1)) % 3
              ],
            },
            p.name,
          );
          m.scale.setScalar(1.65);
          scene.add(m);
          bots.set(p.id, m);
        }
        m.visible = true;
        if (m.userData.partyShadow) m.userData.partyShadow.visible = true;
        m.rotation.z = p.hp <= 0 ? Math.PI / 2 : 0;
        m.position.lerp(new T.Vector3(p.x, 0, p.z), 1 - Math.exp(-20 * dt));
        m.userData.animate(time, p.hp > 0);
        if (m.userData.label)
          m.userData.label.quaternion
            .copy(m.quaternion)
            .invert()
            .multiply(camera.quaternion);
      }
      if (p.shotAt > (lastShot.get(p.id) || 0)) {
        lastShot.set(p.id, p.shotAt);
        const bolt = mesh(
          scene,
          new T.SphereGeometry(0.2, 7, 5),
          p.bot ? "#a9d9eb" : "#e9dc99",
          p.x,
          2,
          p.z,
        );
        bolts.push({ mesh: bolt, start: time, origin: bolt.position.clone() });
      }
    }
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i],
        alpha = (time - b.start) / 0.24;
      b.mesh.position.lerpVectors(
        b.origin,
        new T.Vector3(A.x, 6, A.z),
        Math.min(alpha, 1),
      );
      if (alpha > 1) {
        scene.remove(b.mesh);
        b.mesh.geometry.dispose();
        bolts.splice(i, 1);
      }
    }
    // Geometry is rebuilt at the 10 Hz visual cadence for moving hazards.
    const key = state ? `${Math.floor(time * 10)}:${state.attacks.length}` : "";
    if (key !== telegraphKey) {
      telegraphKey = key;
      clearEffects();
      for (const a of state?.attacks || [])
        for (const s of a.shapes) shape(s, a.active);
      for (const p of state?.pickups || []) {
        const item = new T.Mesh(
          new T.OctahedronGeometry(0.8),
          new T.MeshBasicMaterial({ color: "#92edb3" }),
        );
        item.position.set(p.x, 1.2, p.z);
        effects.add(item);
      }
    }
    const aspect = width / height;
    camera.left = -43 * aspect;
    camera.right = 43 * aspect;
    camera.top = 43;
    camera.bottom = -43;
    camera.updateProjectionMatrix();
    return camera;
  }
  return { ingest, update, state: () => state };
}
