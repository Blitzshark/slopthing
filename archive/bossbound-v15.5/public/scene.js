import { buildIndoor, loadIndoorMaterials } from "./indoor-scene.js";
import { paintedBody, loadCharacterModel } from "./body-model.js";
import { HUNTER_SCALE, eyeHeight } from "./appearance.js";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";
import { COURTYARD } from "./map-data.js";
import { FORMS, SCALE, WEAPONS } from "./shared.js";
import { loadFPSHands, createFPSHands } from "./fps-hands.js";
const u = SCALE,
  materialCache = new Map();
const mat = (c, options = {}) => {
  const key = c + JSON.stringify(options);
  if (!materialCache.has(key))
    materialCache.set(
      key,
      new T.MeshStandardMaterial({ color: c, roughness: 0.8, ...options }),
    );
  return materialCache.get(key);
};
const geo = {
  box: new T.BoxGeometry(1, 1, 1),
  cylinder: new T.CylinderGeometry(1, 1, 1, 16),
  sphere: new T.SphereGeometry(1, 12, 8),
  cone: new T.ConeGeometry(0.24, 0.73, 16),
  pot: new T.CylinderGeometry(0.3, 0.22, 0.47, 12),
  band: new T.CylinderGeometry(0.105, 0.145, 0.13, 16),
};
function box(root, w, h, d, m, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(geo.box, m);
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  root.add(mesh);
  return mesh;
}
function cylinder(root, r, h, m, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(geo.cylinder, m);
  o.scale.set(r, h, r);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  root.add(o);
  return o;
}
function sign(text, w = 512, h = 128) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const x = c.getContext("2d");
  x.fillStyle = "#274a52";
  x.fillRect(0, 0, w, h);
  x.fillStyle = "#f5ecd3";
  x.font = "700 52px sans-serif";
  x.textAlign = "center";
  x.fillText(text, w / 2, h * 0.65);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}
export class HuntView {
  constructor(canvas, { low = false } = {}) {
    this.canvas = canvas;
    this.low = low;
    this.scene = new T.Scene();
    this.scene.background = new T.Color("#a4c9d4");
    this.scene.fog = new T.Fog("#a4c9d4", 38, 95);
    this.camera = new T.PerspectiveCamera(76, 1, 0.045, 160);
    this.camera.rotation.order = "YXZ";
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.scene.add(new T.HemisphereLight("#f2f1df", "#8b9c89", 0.7));
    this.sun = new T.DirectionalLight("#ffebc5", 3);
    this.sun.position.set(8, 55, 25);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, {
      left: -35,
      right: 35,
      top: 35,
      bottom: -35,
      near: 1,
      far: 100,
    });
    this.sun.target.position.set(20, 0, 15);
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.035;
    this.scene.add(this.sun, this.sun.target);
    this.world = new T.Group();
    this.scene.add(this.world);
    this.people = new Map();
    this.appearances = new Map();
    this.paintTextures = new Map();
    this.paintRayProxies = new WeakMap();
    this.decoyModels = new Map();
    this.effects = [];
    this.clock = 0;
    this.indoorLamps = [
      new T.PointLight("#ffe8c4", 12, 14, 2),
      new T.PointLight("#ffe8c4", 8, 12, 2),
    ];
    for (const l of this.indoorLamps) this.scene.add(l);
    this.shotAt = -100;
    this.hands = new Map();
    this.handScene = new T.Scene();
    this.handCamera = new T.PerspectiveCamera(62, 1, 0.02, 5);
    this.handScene.add(new T.HemisphereLight("#fff6df", "#657b85", 2.4));
    const key = new T.DirectionalLight("#fff7e9", 2);
    key.position.set(1, 3, 2);
    this.handScene.add(key);
    this.assetErrors = [];
    this.loadingManager = new T.LoadingManager();
    this.loadingManager.onError = (url) =>
      this.assetErrors.push("Could not load " + url);
    this.templates = {};
    this.assets = Promise.allSettled([
      loadCharacterModel(this.loadingManager),
      loadIndoorMaterials(this.loadingManager),
      ...["chair", "barrel", "crate"].map(async (name) => {
        const g = await new GLTFLoader(this.loadingManager).loadAsync(
          `/assets/props/${name}.glb`,
        );
        this.templates[name] = g.scene;
      }),
      new GLTFLoader(this.loadingManager)
        .loadAsync("/assets/maps/sponza.glb")
        .then((g) => {
          this.mapAsset = g;
          g.scene.updateMatrixWorld(true);
          const plant = new T.Group();
          for (const name of ["Vase_Round007", "Vase_Round_Plants_A"]) {
            const source = g.scene.getObjectByName(name);
            if (source) {
              const m = source.clone(true);
              m.matrix.copy(source.matrixWorld);
              m.matrixAutoUpdate = false;
              plant.add(m);
            }
          }
          if (plant.children.length === 2) this.templates.plant = plant;
          const ivy = g.scene.getObjectByName("Ivy_A");
          if (ivy) this.templates.foliage = ivy.clone();
        }),
      new RGBELoader(this.loadingManager)
        .loadAsync("/assets/environment/venice-sunset.hdr")
        .then((env) => {
          const pmrem = new T.PMREMGenerator(this.renderer);
          this.envTarget = pmrem.fromEquirectangular(env);
          this.scene.environment = this.envTarget.texture;
          this.scene.environmentIntensity = 0.65;
          env.dispose();
          pmrem.dispose();
        }),
      loadFPSHands().then(() => {
        for (const [k, w] of Object.entries(WEAPONS).filter(
          ([k]) => k === "shotgun",
        )) {
          const h = createFPSHands(w.rig);
          h.visible = false;
          this.hands.set(k, h);
          this.handScene.add(h);
        }
      }),
    ]).then((r) => {
      this.assetErrors = [
        ...this.assetErrors,
        ...r
          .filter((x) => x.status === "rejected")
          .map((x) => String(x.reason)),
      ];
      canvas.dataset.modelsReady = String(!this.assetErrors.length);
      if (this.map) this.build(this.map);
      dispatchEvent(
        new CustomEvent("assets-ready", {
          detail: { ok: !this.assetErrors.length },
        }),
      );
    });
    this.setLow(low);
    this.resize();
  }
  beginPainting(value, texture) {
    const p = this.lastFocus || {
      id: "preview",
      x: 1080,
      y: 720,
      z: 0,
      bodyShape: value.shape,
      role: "prop",
      rot: 0,
    };
    const base = p.role === "hunter" ? (p.yaw || 0) + Math.PI : p.rot || 0;
    this.painting = {
      shape: value.shape,
      texture,
      angle: base,
      distance: 2.5,
      height: 0.2,
      id: p.id,
    };
    let best = -1;
    for (const angle of [
      base,
      base + Math.PI / 2,
      base - Math.PI / 2,
      base + Math.PI,
    ]) {
      const result = this.paintCamera(
        { ...p, bodyShape: value.shape },
        angle,
        2.5,
        0.2,
      );
      if (result.clearance > best) {
        best = result.clearance;
        this.painting.angle = angle;
      }
    }
    this.painting.bodyRotation = this.painting.angle;
  }
  endPainting() {
    this.painting = null;
    this.camera.clearViewOffset();
    for (const [id, a] of this.people) {
      const t = this.paintTextures.get(id),
        color = this.appearances.get(id)?.color || "#f3f4f1";
      a.model.userData.setPaint?.(t, color);
    }
  }
  paintCamera(p, angle, distance, height) {
    const H = (eyeHeight({ ...p, role: "prop" }) * u) / 0.88,
      target = new T.Vector3(p.x * u, (p.z || 0) * u + H * 0.53, p.y * u),
      offset = new T.Vector3(
        Math.sin(angle),
        0,
        Math.cos(angle),
      ).multiplyScalar(Math.max(1.25, H * 1.7) * (distance / 2.5));
    offset.y = H * 0.16 + height;
    const desired = target.clone().add(offset);
    if (this.map?.ceiling)
      desired.y = Math.min(desired.y, this.map.ceiling * u - 0.18);
    const direction = desired.clone().sub(target).normalize(),
      ray = new T.Ray(target, direction);
    let clearance = target.distanceTo(desired);
    for (const w of [
      ...(this.map?.walls || []),
      ...(this.map?.visionWalls || []),
    ]) {
      const hit = ray.intersectBox(
        new T.Box3(
          new T.Vector3(w.x * u, 0, w.y * u),
          new T.Vector3((w.x + w.w) * u, w.height * u, (w.y + w.h) * u),
        ),
        new T.Vector3(),
      );
      if (hit)
        clearance = Math.min(
          clearance,
          Math.max(0.7, hit.distanceTo(target) - 0.18),
        );
    }
    return {
      target,
      position: target.clone().addScaledVector(direction, clearance),
      clearance,
    };
  }
  paintTargetAt(clientX, clientY) {
    if (!this.painting) return null;
    const actor = this.people.get(this.painting.id);
    if (!actor) return null;
    const r = this.canvas.getBoundingClientRect(),
      ray = new T.Raycaster();
    ray.setFromCamera(
      new T.Vector2(
        ((clientX - r.left) / r.width) * 2 - 1,
        (-(clientY - r.top) / r.height) * 2 + 1,
      ),
      this.camera,
    );
    actor.model.updateWorldMatrix(true, true);
    const intersections = [];
    // Paint pose is the bind pose, so a static ray proxy avoids skinning every vertex per pointer event.
    actor.model.traverse((o) => {
      if (!o.isMesh) return;
      let proxy = this.paintRayProxies.get(o);
      if (!proxy) {
        proxy = new T.Mesh(o.geometry, o.material);
        this.paintRayProxies.set(o, proxy);
      }
      proxy.matrixWorld.copy(o.matrixWorld);
      proxy.raycast(ray, intersections);
    });
    const hit = intersections.sort((a, b) => a.distance - b.distance)[0];
    return hit?.uv
      ? {
          x: Math.max(0, Math.min(127, hit.uv.x * 128)),
          y: Math.max(0, Math.min(127, (1 - hit.uv.y) * 128)),
        }
      : null;
  }
  sampleColor(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect(),
      size = this.renderer.getDrawingBufferSize(new T.Vector2());
    this.renderer.setRenderTarget(null);
    this.renderer.autoClear = true;
    this.renderer.render(this.scene, this.camera);
    const gl = this.renderer.getContext(),
      pixel = new Uint8Array(4),
      x = Math.max(
        0,
        Math.min(
          size.x - 1,
          Math.floor(((clientX - r.left) / r.width) * size.x),
        ),
      ),
      y = Math.max(
        0,
        Math.min(
          size.y - 1,
          Math.floor(((r.bottom - clientY) / r.height) * size.y),
        ),
      );
    gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    return (
      "#" +
      [...pixel]
        .slice(0, 3)
        .map((v) => v.toString(16).padStart(2, "0"))
        .join("")
    );
  }
  setAppearances(players) {
    for (const p of players) {
      const old = this.appearances.get(p.id);
      if (
        old?.paint === p.paint &&
        old?.color === p.color &&
        old?.shape === p.shape
      )
        continue;
      this.appearances.set(p.id, p);
      const texture = this.paintTextures.get(p.id);
      texture?.dispose();
      this.paintTextures.delete(p.id);
      if (p.paint) {
        const t = new T.TextureLoader().load(p.paint);
        t.colorSpace = T.SRGBColorSpace;
        this.paintTextures.set(p.id, t);
      }
      const a = this.people.get(p.id);
      if (a) {
        this.scene.remove(a.root);
        this.people.delete(p.id);
      }
    }
  }
  body(p) {
    return paintedBody(
      p.bodyShape || "capsule",
      this.paintTextures.get(p.owner || p.id),
      this.appearances.get(p.owner || p.id)?.color || p.paintColor,
    );
  }
  setLow(low) {
    this.low = low;
    this.renderer.shadowMap.enabled = !low;
    this.sun.castShadow = !low;
    this.resize();
  }
  resize() {
    const w = innerWidth,
      h = innerHeight;
    this.renderer.setPixelRatio(
      Math.min(devicePixelRatio || 1, this.low ? 1 : 1.5),
    );
    this.renderer.setSize(w, h, false);
    for (const c of [this.camera, this.handCamera]) {
      c.aspect = w / h;
      c.updateProjectionMatrix();
    }
  }
  importedProp(form) {
    const template = this.templates[form];
    if (!template) return null;
    const root = new T.Group(),
      model = template.clone(true),
      bounds = new T.Box3().setFromObject(model),
      size = bounds.getSize(new T.Vector3()),
      center = bounds.getCenter(new T.Vector3());
    const k = (FORMS[form].height * u) / (size.y || 1),
      offset = new T.Group();
    offset.add(model);
    offset.position.set(-center.x * k, -bounds.min.y * k, -center.z * k);
    offset.scale.setScalar(k);
    root.add(offset);
    root.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = o.receiveShadow = true;
      }
    });
    return root;
  }
  prop(form) {
    const imported = this.importedProp(form);
    if (imported) return imported;
    const f = FORMS[form] || FORMS.crate,
      g = new T.Group(),
      paint = mat(f.color),
      wood = mat("#bc9964"),
      metal = mat("#45565b", { metalness: 0.6, roughness: 0.45 });
    if (form === "barrel") {
      cylinder(g, 0.37, 1.03, paint, 0, 0.52);
      for (const y of [0.12, 0.9]) cylinder(g, 0.385, 0.06, metal, 0, y);
      cylinder(g, 0.35, 0.025, metal, 0, 1.05);
      cylinder(g, 0.035, 0.02, mat("#c1c6b7"), 0.18, 1.07, 0.05);
    } else if (form === "crate") {
      box(g, 0.8, 0.82, 0.8, wood, 0, 0.41);
      for (const x of [-0.36, 0.36])
        for (const z of [-0.415, 0.415])
          box(g, 0.09, 0.82, 0.05, mat("#886a43"), x, 0.41, z);
      for (const y of [0.08, 0.73]) {
        box(g, 0.84, 0.075, 0.86, mat("#987645"), 0, y);
      }
    } else if (form === "plant") {
      const pot = new T.Mesh(geo.pot, paint);
      pot.position.y = 0.235;
      pot.castShadow = true;
      g.add(pot);
      cylinder(g, 0.3, 0.045, mat("#544f39"), 0, 0.48);
      cylinder(g, 0.035, 0.6, mat("#607050"), 0, 0.77);
      if (this.templates.foliage) {
        const leaves = this.templates.foliage.clone();
        leaves.position.set(0, 0, 0);
        leaves.quaternion.identity();
        leaves.scale.setScalar(1);
        const b = new T.Box3().setFromObject(leaves),
          c = b.getCenter(new T.Vector3()),
          size = b.getSize(new T.Vector3()),
          wrap = new T.Group();
        wrap.add(leaves);
        leaves.position.sub(c);
        wrap.scale.set(
          0.55 / (size.x || 1),
          0.75 / (size.y || 1),
          0.55 / (size.z || 1),
        );
        wrap.position.y = 0.87;
        g.add(wrap);
        return g;
      }
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4,
          leaf = new T.Mesh(geo.sphere, mat(i % 2 ? "#72865a" : "#4c7355"));
        leaf.scale.set(0.22, 0.1, 0.12);
        leaf.position.set(
          Math.sin(a) * 0.16,
          0.62 + i * 0.067,
          Math.cos(a) * 0.16,
        );
        leaf.rotation.set(0.2, a, 0.3);
        leaf.castShadow = true;
        g.add(leaf);
      }
    } else if (form === "chair") {
      box(g, 0.66, 0.1, 0.65, paint, 0, 0.59);
      box(g, 0.66, 0.46, 0.08, paint, 0, 0.94, 0.28);
      for (const x of [-0.25, 0.25])
        for (const z of [-0.25, 0.25])
          box(g, 0.065, 0.57, 0.065, metal, x, 0.285, z);
    } else if (form === "cone") {
      box(g, 0.56, 0.045, 0.56, metal, 0, 0.022);
      const mesh = new T.Mesh(geo.cone, paint);
      mesh.position.y = 0.4;
      mesh.castShadow = true;
      g.add(mesh);
      const band = new T.Mesh(geo.band, mat("#f2e6cc"));
      band.position.y = 0.42;
      g.add(band);
    } else {
      box(g, 0.69, 1, 0.69, paint, 0, 0.5);
      box(g, 0.76, 0.1, 0.76, metal, 0, 1.04);
      box(g, 0.35, 0.16, 0.015, mat("#182d32"), 0, 0.83, -0.353);
      for (const x of [-0.22, 0.22])
        cylinder(g, 0.075, 0.08, metal, x, 0.07, 0.28);
    }
    g.userData.form = form;
    return g;
  }
  build(map) {
    this.map = map;
    this.scene.remove(this.world);
    this.world = new T.Group();
    this.scene.add(this.world);
    for (const a of this.people.values()) this.scene.remove(a.root);
    this.people.clear();
    for (const a of this.decoyModels.values()) this.scene.remove(a);
    this.decoyModels.clear();
    if (map.environment !== "sponza") {
      this.world.add(buildIndoor(this, map));
    } else if (this.mapAsset) {
      const architecture = this.mapAsset.scene.clone(true);
      architecture.scale.setScalar(COURTYARD.scale);
      architecture.rotation.y = Math.PI / 2;
      architecture.position.set(COURTYARD.x, COURTYARD.y, COURTYARD.z);
      this.world.add(architecture);
    } else box(this.world, 40, 0.1, 19, mat("#b8b4a1"), 20, -0.1, 9.5);
    for (const o of map.props) {
      const model = this.prop(o.form);
      model.position.set(o.x * u, 0, o.y * u);
      model.rotation.y = o.rot;
      this.world.add(model);
    }
    // Batch identical geometry/materials for the architecture and matching disguises.
    this.world.updateMatrixWorld(true);
    const batches = new Map();
    this.world.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      const key = o.geometry.uuid + o.material.uuid;
      let batch = batches.get(key);
      if (!batch) {
        batch = { geometry: o.geometry, material: o.material, matrices: [] };
        batches.set(key, batch);
      }
      batch.matrices.push(o.matrixWorld.clone());
    });
    this.world.clear();
    for (const b of batches.values()) {
      const mesh = new T.InstancedMesh(
        b.geometry,
        b.material,
        b.matrices.length,
      );
      b.matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      this.world.add(mesh);
    }
    this.renderer.shadowMap.needsUpdate = true;
  }
  actor(p) {
    const root = new T.Group(),
      a = {
        root,
        role: p.role,
        form: p.form,
        bodyShape: p.bodyShape,
        lastX: p.x,
        lastY: p.y,
        moveBlend: 0,
      };
    a.model = this.body(p);
    root.add(a.model);
    this.scene.add(root);
    this.people.set(p.id, a);
    return a;
  }
  event(e, now, ownId) {
    if (e.type === "shot") {
      if (e.player === ownId) this.shotAt = now;
      for (const p of e.impacts) {
        const start = new T.Vector3(
            e.origin.x * u,
            e.origin.y * u,
            e.origin.z * u,
          ),
          end = new T.Vector3(p.x * u, p.y * u, p.z * u);
        const geometry = new T.BufferGeometry().setFromPoints([start, end]),
          line = new T.Line(
            geometry,
            new T.LineBasicMaterial({
              color: "#ffe5a5",
              transparent: true,
              opacity: 0.9,
            }),
          );
        this.scene.add(line);
        this.effects.push({ object: line, until: now + 0.11 });
        const spark = new T.Mesh(
          new T.SphereGeometry(p.hit ? 0.06 : 0.025, 6, 4),
          new T.MeshBasicMaterial({ color: p.hit ? "#e7b76f" : "#eee3cb" }),
        );
        spark.position.copy(end);
        this.scene.add(spark);
        this.effects.push({ object: spark, until: now + 0.2 });
      }
    }
    if (["whistle", "decoyBreak"].includes(e.type)) {
      const ring = new T.Mesh(
        new T.RingGeometry(0.2, 0.25, 40),
        new T.MeshBasicMaterial({
          color: e.type === "whistle" ? "#f1c96c" : "#b5e0b5",
          transparent: true,
          side: T.DoubleSide,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(e.x * u, 0.05 + (e.z || 0) * u, e.y * u);
      this.scene.add(ring);
      this.effects.push({
        object: ring,
        until: now + 1.2,
        start: now,
        ring: true,
      });
    }
  }
  render({
    local,
    people = [],
    state = {},
    yaw = 0,
    pitch = 0,
    dt = 0.016,
    now = 0,
    ads = false,
  }) {
    if (!this.map) return;
    const baseFocus = local?.dead
      ? people.find((p) => p.id === state.focusId) || local
      : local;
    const focus =
      this.painting && baseFocus
        ? { ...baseFocus, bodyShape: this.painting.shape }
        : baseFocus;
    this.lastFocus = focus;
    if (this.painting && focus) this.painting.id = focus.id;
    const third = focus?.role === "prop" || !!this.painting;
    this.aim = T.MathUtils.damp(this.aim || 0, ads && !third ? 1 : 0, 14, dt);
    this.camera.fov = this.painting
      ? 44
      : 76 - this.aim * (focus?.weapon === "sniper" ? 52 : 18);
    this.camera.updateProjectionMatrix();
    if (focus) {
      const eye = Math.max(0.55, eyeHeight(focus) * u),
        target = new T.Vector3(
          focus.x * u,
          (focus.z || 0) * u + eye,
          focus.y * u,
        );
      this.camera.rotation.set(pitch, yaw, 0, "YXZ");
      if (third) {
        const back = new T.Vector3(0, 0.35, 3.7).applyAxisAngle(
          new T.Vector3(0, 1, 0),
          yaw,
        );
        const desired = target.clone().add(back),
          ray = new T.Ray(target, desired.clone().sub(target).normalize());
        let limit = target.distanceTo(desired);
        for (const w of [...this.map.walls, ...(this.map.visionWalls || [])]) {
          const hit = ray.intersectBox(
            new T.Box3(
              new T.Vector3(w.x * u, 0, w.y * u),
              new T.Vector3((w.x + w.w) * u, w.height * u, (w.y + w.h) * u),
            ),
            new T.Vector3(),
          );
          if (hit)
            limit = Math.min(
              limit,
              Math.max(0.35, hit.distanceTo(target) - 0.22),
            );
        }
        this.camera.position.copy(target).addScaledVector(ray.direction, limit);
        this.camera.lookAt(
          target
            .clone()
            .add(
              new T.Vector3(
                -Math.sin(yaw),
                Math.sin(pitch) * 1.5,
                -Math.cos(yaw),
              ).multiplyScalar(2),
            ),
        );
      } else this.camera.position.copy(target);
    }
    if (this.painting && focus) {
      const shot = this.paintCamera(
        focus,
        this.painting.angle,
        this.painting.distance,
        this.painting.height,
      );
      this.camera.position.copy(shot.position);
      this.camera.lookAt(shot.target);
      this.camera.setViewOffset(
        innerWidth,
        innerHeight,
        -innerWidth * 0.075,
        0,
        innerWidth,
        innerHeight,
      );
    } else this.camera.clearViewOffset();
    const rooms =
      this.map.environment !== "sponza"
        ? this.map.zones
            .filter((z) => z.theme !== "hall")
            .sort(
              (a, b) =>
                Math.hypot(
                  (a.x + a.w / 2) * u - this.camera.position.x,
                  (a.y + a.h / 2) * u - this.camera.position.z,
                ) -
                Math.hypot(
                  (b.x + b.w / 2) * u - this.camera.position.x,
                  (b.y + b.h / 2) * u - this.camera.position.z,
                ),
            )
        : [];
    this.indoorLamps.forEach((l, i) => {
      l.visible = !!rooms[i];
      if (rooms[i])
        l.position.set(
          (rooms[i].x + rooms[i].w / 2) * u,
          2.8,
          (rooms[i].y + rooms[i].h / 2) * u,
        );
    });
    const ids = new Set(people.filter((p) => !p.dead).map((p) => p.id));
    for (const [id, a] of this.people)
      if (!ids.has(id)) {
        this.scene.remove(a.root);
        a.mixer?.stopAllAction();
        this.people.delete(id);
      }
    for (const raw of people) {
      const p =
        this.painting && raw.id === focus?.id
          ? { ...raw, bodyShape: this.painting.shape }
          : raw;
      if (p.dead) continue;
      let a = this.people.get(p.id);
      if (
        a &&
        (a.role !== p.role ||
          ((a.form !== p.form || a.bodyShape !== p.bodyShape) &&
            p.role === "prop"))
      ) {
        this.scene.remove(a.root);
        this.people.delete(p.id);
        a = null;
      }
      a ||= this.actor(p);
      a.root.visible = !(p.id === focus?.id && !third);
      a.root.position.set(p.x * u, (p.z || 0) * u, p.y * u);
      a.root.rotation.y =
        this.painting && p.id === focus?.id
          ? this.painting.bodyRotation
          : p.role === "prop"
            ? p.rot || 0
            : (p.yaw || 0) + Math.PI;
      const actorScale =
        (p.scale || 1) * (p.role === "hunter" ? HUNTER_SCALE : 1);
      a.root.scale.set(
        actorScale,
        actorScale * (p.crouched ? 0.7 : 1),
        actorScale,
      );
      if (this.painting && p.id === focus?.id)
        a.model.userData.setPaint?.(this.painting.texture);
      const travelled = Math.hypot(p.x - a.lastX, p.y - a.lastY);
      a.lastX = p.x;
      a.lastY = p.y;
      a.moveBlend = T.MathUtils.damp(
        a.moveBlend,
        travelled > dt * 40 ? 1 : 0,
        10,
        dt,
      );
      a.model.userData.update?.(
        dt,
        a.moveBlend,
        travelled > dt * 270,
        !!this.painting && p.id === focus?.id,
      );
      if (a.mixer) {
        a.mixer.update(dt);
        for (const h of a.hips) {
          h.b.position.x = h.x;
          h.b.position.z = h.z;
        }
      }
    }
    const decoyIds = new Set((state.decoys || []).map((d) => d.id));
    for (const [id, o] of this.decoyModels)
      if (!decoyIds.has(id)) {
        this.scene.remove(o);
        this.decoyModels.delete(id);
      }
    for (const d of state.decoys || []) {
      if (this.decoyModels.has(d.id)) continue;
      const o = this.body(d);
      o.position.set(d.x * u, (d.z || 0) * u, d.y * u);
      o.rotation.y = d.rot;
      o.scale.setScalar(d.scale);
      this.scene.add(o);
      this.decoyModels.set(d.id, o);
    }
    for (const e of this.effects) {
      if (e.ring) {
        const t = (now - e.start) / 1.2;
        e.object.scale.setScalar(1 + t * 12);
        e.object.material.opacity = 1 - t;
      }
      if (e.until < now) {
        this.scene.remove(e.object);
        e.object.geometry?.dispose();
        e.object.material?.dispose();
      }
    }
    this.effects = this.effects.filter((e) => e.until >= now);
    this.renderer.autoClear = true;
    this.renderer.render(this.scene, this.camera);
    for (const h of this.hands.values()) h.visible = false;
    if (
      !this.painting &&
      focus?.role === "hunter" &&
      !local?.dead &&
      state.phase !== "hiding"
    ) {
      const h = this.hands.get(focus.weapon);
      if (h) {
        h.visible = true;
        const w = WEAPONS[focus.weapon],
          reload = focus.reloadUntil
            ? Math.max(0, 1 - (focus.reloadUntil - state.time) / w.reload)
            : -1;
        h.userData.update(
          dt,
          now,
          this.handCamera,
          this.aim,
          reload,
          this.shotAt,
          0,
        );
      }
      this.renderer.autoClear = false;
      this.renderer.clearDepth();
      this.renderer.render(this.handScene, this.handCamera);
    }
  }
}
