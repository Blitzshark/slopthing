import { paintedBody } from "./body-model.js";
import { BODY_DIMENSIONS } from "./appearance.js";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";
import { COURTYARD } from "./map-data.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { FORMS, SCALE, WEAPONS, rayBox } from "./shared.js";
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
    this.decoyModels = new Map();
    this.effects = [];
    this.clock = 0;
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
        for (const [k, w] of Object.entries(WEAPONS)) {
          const h = createFPSHands(w.rig);
          h.visible = false;
          this.hands.set(k, h);
          this.handScene.add(h);
        }
      }),
      new GLTFLoader(this.loadingManager)
        .loadAsync("/models/human.glb")
        .then((g) => {
          this.human = g;
          for (const a of this.people.values())
            if (a.role === "hunter") this.installHuman(a);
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
    return p.bodyShape
      ? paintedBody(
          p.bodyShape,
          this.paintTextures.get(p.owner || p.id),
          this.appearances.get(p.owner || p.id)?.color || p.paintColor,
        )
      : this.prop(p.form);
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
    if (this.mapAsset) {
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
  installHuman(a) {
    if (!this.human) return;
    for (const child of [...a.root.children]) a.root.remove(child);
    const m = clone(this.human.scene),
      b = new T.Box3().setFromObject(m),
      size = b.getSize(new T.Vector3()),
      center = b.getCenter(new T.Vector3()),
      k = 1.8 / size.y;
    m.scale.setScalar(k);
    m.position.set(-center.x * k, -b.min.y * k, -center.z * k);
    m.traverse((o) => {
      if (o.isMesh) {
        o.material = mat("#4e6877");
        o.castShadow = true;
        o.frustumCulled = false;
      }
    });
    a.root.add(m);
    a.model = m;
    a.mixer = new T.AnimationMixer(m);
    if (this.human.animations[0]) {
      a.mixer.clipAction(this.human.animations[0]).play();
      a.mixer.update(0);
    }
    a.hips = [];
    m.traverse((o) => {
      if (o.isBone && /hips/i.test(o.name))
        a.hips.push({ b: o, x: o.position.x, z: o.position.z });
    });
  }
  actor(p) {
    const root = new T.Group(),
      a = { root, role: p.role, form: p.form, bodyShape: p.bodyShape };
    this.scene.add(root);
    if (p.role === "prop") {
      a.model = this.body(p);
      root.add(a.model);
    } else {
      box(root, 0.45, 0.7, 0.25, mat("#4e6877"), 0, 1.1);
      this.installHuman(a);
      if (this.human) {
        for (const c of [...root.children]) if (c !== a.model) root.remove(c);
      }
    }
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
    if (["whistle", "decoyBreak", "transform"].includes(e.type)) {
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
    const focus = local?.dead
      ? people.find((p) => p.id === state.focusId) || local
      : local;
    const third = focus?.role === "prop";
    this.aim = T.MathUtils.damp(this.aim || 0, ads && !third ? 1 : 0, 14, dt);
    this.camera.fov = 76 - this.aim * (focus?.weapon === "sniper" ? 52 : 18);
    this.camera.updateProjectionMatrix();
    if (focus) {
      const eye = third
          ? Math.max(
              0.65,
              ((BODY_DIMENSIONS[focus.bodyShape] || FORMS[focus.form])
                ?.height || 60) *
                u *
                0.7,
            )
          : focus.crouched
            ? 1.17
            : 1.62,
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
    const ids = new Set(people.filter((p) => !p.dead).map((p) => p.id));
    for (const [id, a] of this.people)
      if (!ids.has(id)) {
        this.scene.remove(a.root);
        a.mixer?.stopAllAction();
        this.people.delete(id);
      }
    for (const p of people) {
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
      a.root.rotation.y = p.role === "prop" ? p.rot : p.yaw + Math.PI;
      a.root.scale.setScalar(p.role === "prop" ? p.scale : 1);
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
    if (focus?.role === "hunter" && !local?.dead && state.phase !== "hiding") {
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
