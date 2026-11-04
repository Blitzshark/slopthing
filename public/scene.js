import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { SCALE, COLORS } from "./shared.js";
import { loadFPSHands, createFPSHands } from "./fps-hands.js";
const unit = SCALE;
const material = (color, extra = {}) =>
  new T.MeshStandardMaterial({ color, roughness: 0.85, ...extra });
function label(
  text,
  color = "#c6d7d6",
  background = "#11242b",
  width = 512,
  height = 128,
) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  const x = c.getContext("2d");
  x.fillStyle = background;
  x.fillRect(0, 0, width, height);
  x.fillStyle = color;
  x.font = `600 ${Math.floor(height * 0.38)}px system-ui`;
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.fillText(text, width / 2, height / 2, width - 28);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return { map, canvas: c };
}
function box(parent, w, h, d, mat, x, y, z) {
  const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
function cylinder(parent, r1, r2, h, mat, x, y, z) {
  const m = new T.Mesh(new T.CylinderGeometry(r1, r2, h, 12), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
export class FacilityView {
  constructor(canvas, { low = false, mobile = false } = {}) {
    this.canvas = canvas;
    this.low = low;
    this.mobile = mobile;
    this.scene = new T.Scene();
    this.scene.background = new T.Color("#101b23");
    this.scene.fog = new T.Fog("#101b23", 1.8, 6.5);
    this.camera = new T.PerspectiveCamera(78, 1, 0.04, 70);
    this.camera.rotation.order = "YXZ";
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: !low,
      powerPreference: "high-performance",
    });
    this.renderer.localClippingEnabled = true;
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    this.renderer.shadowMap.enabled = !low;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.scene.add(new T.HemisphereLight("#a7c5d6", "#1b2530", 1.5));
    this.scene.add(new T.AmbientLight("#b8c8ca", 0.3));
    this.roomLight = new T.PointLight("#adc6d3", 15, 20, 1.7);
    this.roomLight.position.set(30, 3.2, 20);
    this.scene.add(this.roomLight);
    this.flash = new T.SpotLight("#edf0dd", 22, 17, Math.PI / 7, 0.55, 1.3);
    this.flash.castShadow = !low;
    this.flash.shadow.mapSize.set(1024, 1024);
    this.flash.shadow.bias = -0.0007;
    this.flash.shadow.normalBias = 0.025;
    this.scene.add(this.flash, this.flash.target);
    this.handScene = new T.Scene();
    this.handCamera = new T.PerspectiveCamera(62, 1, 0.02, 4);
    this.handScene.add(new T.HemisphereLight("#d8e8ed", "#53606a", 2));
    const handKey = new T.DirectionalLight("#fff0dc", 2.5);
    handKey.position.set(2, 3, 3);
    this.handScene.add(handKey);
    this.people = new Map();
    this.generators = new Map();
    this.bodies = new Map();
    this.trails = [];
    this.shotAt = -100;
    this.clawAt = -100;
    this.clock = 0;
    this.world = new T.Group();
    this.scene.add(this.world);
    this.resize();
    this.humanTemplate = null;
    this.assetErrors = [];
    this.assets = Promise.allSettled([
      ...["generator", "knife", "demon"].map(async (name) => {
        const asset = await new GLTFLoader().loadAsync(`/models/${name}.glb`);
        this[name + "Asset"] = asset;
      }),
      new GLTFLoader().loadAsync("/models/human.glb").then((g) => {
        this.humanTemplate = g.scene;
        this.humanAnimations = g.animations;
        this.prepareTemplate();
        for (const avatar of this.people.values()) this.replaceHuman(avatar);
      }),
      loadFPSHands().then(() => this.installHands()),
    ]).then((results) => {
      for (const r of results)
        if (r.status === "rejected") this.assetErrors.push(String(r.reason));
    });
    this.assets.then(() => {
      this.installProps();
    });
    this.installFallbackHand();
  }
  prop(name, height) {
    const asset = this[name + "Asset"];
    if (!asset) return null;
    const model = clone(asset.scene);
    model.traverse((o) => {
      if (/Ball/i.test(o.name) && name === "demon") o.visible = false;
      if (o.isMesh) {
        o.castShadow = true;
        o.frustumCulled = false;
      }
    });
    const bounds = new T.Box3().setFromObject(model),
      size = bounds.getSize(new T.Vector3()),
      center = bounds.getCenter(new T.Vector3());
    const wrapper = new T.Group(),
      k = height / Math.max(size.y, 0.001);
    model.position.set(-center.x, -bounds.min.y, -center.z);
    wrapper.add(model);
    wrapper.scale.setScalar(k);
    return wrapper;
  }
  installProps() {
    for (const entry of this.generators.values()) {
      if (entry.imported) continue;
      const mesh = this.prop("generator", 1.25);
      if (mesh) {
        for (const child of [...entry.root.children])
          if (child.isMesh && !child.material?.map && child !== entry.bulb)
            entry.root.remove(child);
        mesh.position.z = -0.3;
        entry.root.add(mesh);
        entry.imported = true;
      }
    }
    if (this.handRoot && !this.knifeModel) {
      this.knifeModel = this.prop("knife", 0.38);
      if (this.knifeModel) {
        this.knifeModel.position.set(0.03, -0.03, -0.13);
        this.knifeModel.rotation.x = -Math.PI / 2;
        this.handRoot.add(this.knifeModel);
      }
    }
  }
  updateDemon(a, p, dt) {
    if (p.revealed && !a.demon) {
      a.demon = this.prop("demon", 2.05);
      if (a.demon) {
        a.group.add(a.demon);
        a.demonMixer = new T.AnimationMixer(a.demon);
        a.demonActions = this.demonAsset.animations.map((c) => ({
          name: c.name,
          action: a.demonMixer.clipAction(c),
        }));
      }
    }
    if (!a.demon) return;
    a.demon.visible = !!p.revealed;
    if (p.revealed && p.transforming > 0 && a.model && !a.shell) {
      a.shell = [-1, 1].map((side) => {
        const half = clone(a.model),
          plane = new T.Plane();
        half.traverse((o) => {
          if (o.isMesh) {
            o.material = o.material.clone();
            o.material.clippingPlanes = [plane];
            o.material.side = T.DoubleSide;
          }
        });
        a.group.add(half);
        return { half, plane, side };
      });
    }
    for (const shell of a.shell || []) {
      const t = Math.max(0, 1 - (p.transforming || 0) / 1.8);
      shell.half.visible = !!p.revealed && p.transforming > 0;
      shell.half.position.x =
        this.templateOffset.x * this.templateScale + shell.side * t * 0.6;
      shell.half.rotation.z = -shell.side * t * 0.25;
      const normal = new T.Vector3(shell.side, 0, 0).applyAxisAngle(
        new T.Vector3(0, 1, 0),
        a.group.rotation.y,
      );
      const point = a.group.localToWorld(
        new T.Vector3(shell.side * t * 0.6, 0, 0),
      );
      shell.plane.setFromNormalAndCoplanarPoint(normal, point);
    }
    if (a.model) {
      a.model.visible = !p.revealed;
      // The human disguise tears away while the authored emergence animation plays.
      const t = p.revealed ? Math.max(0, 1 - (p.transforming || 0) / 1.8) : 0;
      a.model.rotation.z = p.revealed ? t * 0.65 : 0;
      a.model.position.x =
        this.templateOffset.x * this.templateScale + (p.revealed ? t * 0.6 : 0);
    }
    const pattern =
      p.transforming > 0
        ? /Come-out1/i
        : p.attackCd > 16
          ? /Punch1/i
          : a.moving > 0.4
            ? /Run1/i
            : /Idle1/i;
    const next = a.demonActions?.find((x) => pattern.test(x.name));
    if (next && next !== a.demonAction) {
      a.demonAction?.action.fadeOut(0.18);
      next.action.reset();
      next.action.setLoop(
        /Come-out|Punch|Throw/.test(next.name) ? T.LoopOnce : T.LoopRepeat,
        Infinity,
      );
      next.action.clampWhenFinished = true;
      next.action.fadeIn(0.18).play();
      a.demonAction = next;
    }
    a.demonMixer?.update(dt);
  }
  resize() {
    const w = innerWidth,
      h = innerHeight;
    this.renderer.setPixelRatio(
      Math.min(devicePixelRatio || 1, this.low ? 1 : 1.5),
    );
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.handCamera.aspect = w / h;
    this.handCamera.updateProjectionMatrix();
  }
  setLow(low) {
    this.low = low;
    this.renderer.shadowMap.enabled = !low;
    this.flash.castShadow = !low;
    this.resize();
  }
  prepareTemplate() {
    const b = new T.Box3().setFromObject(this.humanTemplate),
      size = b.getSize(new T.Vector3()),
      center = b.getCenter(new T.Vector3());
    this.templateScale = 1.78 / (size.y || 1);
    this.templateOffset = new T.Vector3(-center.x, -b.min.y, -center.z);
  }
  installFallbackHand() {
    this.fallbackHand = new T.Group();
    const glove = material("#7e918c"),
      sleeve = material("#3b5260");
    box(this.fallbackHand, 0.13, 0.14, 0.42, sleeve, 0.27, -0.32, -0.22);
    box(this.fallbackHand, 0.12, 0.12, 0.16, glove, 0.25, -0.25, -0.45);
    this.handScene.add(this.fallbackHand);
    this.fallbackHand.add(this.makeFlashlight(0.23, -0.21, -0.46));
  }
  makeFlashlight(x = 0, y = 0.07, z = -0.12) {
    const g = new T.Group(),
      metal = material("#202c35", { metalness: 0.65, roughness: 0.35 });
    g.position.set(x, y, z);
    const body = cylinder(g, 0.036, 0.036, 0.23, metal, 0, 0, 0);
    body.rotation.x = Math.PI / 2;
    const head = cylinder(g, 0.055, 0.044, 0.06, metal, 0, 0, -0.14);
    head.rotation.x = Math.PI / 2;
    const lens = new T.Mesh(
      new T.CircleGeometry(0.045, 16),
      new T.MeshBasicMaterial({ color: "#e7ecd4" }),
    );
    lens.position.z = -0.173;
    lens.rotation.y = Math.PI;
    g.add(lens);
    return g;
  }
  installHands() {
    this.handRoot = createFPSHands("p");
    if (!this.handRoot) return;
    this.handScene.remove(this.fallbackHand);
    this.handScene.add(this.handRoot);
    this.flashlightModel = this.makeFlashlight();
    this.handRoot.add(this.flashlightModel);
    this.gunMesh = this.handRoot.getObjectByName("Glock19");
  }
  build(map) {
    this.disposeWorld();
    this.bodies.clear();
    this.generators.clear();
    this.groundGun = null;
    this.map = map;
    this.world = new T.Group();
    this.scene.add(this.world);
    const roomTints = [
      "#52615a",
      "#555b6b",
      "#53656a",
      "#605968",
      "#676351",
      "#54635d",
      "#5e5862",
      "#625c53",
      "#56646a",
    ];
    const floorCanvas = document.createElement("canvas");
    floorCanvas.width = floorCanvas.height = 256;
    const fx = floorCanvas.getContext("2d");
    fx.fillStyle = "#3b494e";
    fx.fillRect(0, 0, 256, 256);
    fx.strokeStyle = "#516064";
    fx.lineWidth = 2;
    fx.strokeRect(1, 1, 254, 254);
    for (let i = 0; i < 1800; i++) {
      fx.fillStyle = i % 2 ? "#ffffff04" : "#00000008";
      fx.fillRect(Math.random() * 256, Math.random() * 256, 1, 1);
    }
    const texture = new T.CanvasTexture(floorCanvas);
    texture.colorSpace = T.SRGBColorSpace;
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.repeat.set(map.width * unit, map.height * unit);
    const floor = new T.Mesh(
      new T.PlaneGeometry(map.width * unit, map.height * unit),
      material("#bbc5c5", { map: texture }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set((map.width * unit) / 2, 0, (map.height * unit) / 2);
    floor.receiveShadow = true;
    this.world.add(floor);
    const ceiling = new T.Mesh(
      new T.PlaneGeometry(map.width * unit, map.height * unit),
      material("#18282e"),
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set((map.width * unit) / 2, 3.65, (map.height * unit) / 2);
    this.world.add(ceiling);
    const wallMat = material("#657779"),
      trimMat = material("#253a42", { metalness: 0.35 }),
      machineMat = material("#334a54", { metalness: 0.25 }),
      lightMat = new T.MeshStandardMaterial({
        color: "#d8e6db",
        emissive: "#a9d9d0",
        emissiveIntensity: 1.4,
        roughness: 0.4,
      });
    const batches = new Map();
    const addStatic = (w, h, d, mat, x, y, z) => {
      const geometry = new T.BoxGeometry(w, h, d);
      geometry.translate(x, y, z);
      let group = batches.get(mat);
      if (!group) {
        group = [];
        batches.set(mat, group);
      }
      group.push(geometry);
    };
    // Server collision walls and storage cabinets become the same physical geometry in 3D.
    for (const w of map.walls) {
      const x = (w.x + w.w / 2) * unit,
        z = (w.y + w.h / 2) * unit,
        height = w.kind === 4 ? 2.1 : 3.65,
        mat = w.kind === 4 ? machineMat : wallMat;
      addStatic(w.w * unit, height, w.h * unit, mat, x, height / 2, z);
      if (w.kind === 3) {
        addStatic(w.w * unit, 0.16, w.h * unit + 0.025, trimMat, x, 0.1, z);
        addStatic(w.w * unit, 0.1, w.h * unit + 0.025, trimMat, x, 3.5, z);
      } else {
        addStatic(
          w.w * unit * 0.7,
          0.05,
          w.h * unit + 0.035,
          trimMat,
          x,
          1.45,
          z,
        );
        const panel = box(
          this.world,
          0.3,
          0.25,
          0.02,
          material("#71aca6", { emissive: "#426e73", emissiveIntensity: 0.3 }),
          x,
          1.55,
          z + (w.h * unit) / 2 + 0.016,
        );
        panel.castShadow = false;
      }
    }
    for (let i = 0; i < map.zones.length; i++) {
      const r = map.zones[i],
        cx = (r.x + r.w / 2) * unit,
        cz = (r.y + r.h / 2) * unit;
      const inset = new T.Mesh(
        new T.PlaneGeometry((r.w - 45) * unit, (r.h - 45) * unit),
        material(roomTints[i % roomTints.length]),
      );
      inset.rotation.x = -Math.PI / 2;
      inset.position.set(cx, 0.006, cz);
      inset.receiveShadow = true;
      this.world.add(inset);
      // Ceilings, side-entry frames and industrial lighting divide the facility into readable rooms.
      for (const side of [0, 1]) {
        const x = (r.x + (side ? r.w : 0)) * unit,
          z = (r.y + 295) * unit;
        addStatic(0.22, 0.25, 160 * unit, trimMat, x, 2.72, z);
        addStatic(0.23, 2.6, 0.15, trimMat, x, 1.3, z - 80 * unit);
        addStatic(0.23, 2.6, 0.15, trimMat, x, 1.3, z + 80 * unit);
      }
      const bottomZ = (r.y + r.h) * unit;
      addStatic(
        170 * unit,
        0.8,
        0.35,
        trimMat,
        (r.x + 450) * unit,
        3.25,
        bottomZ,
      );
      for (const offset of [-3, 3]) {
        const strip = box(
          this.world,
          2.1,
          0.07,
          0.16,
          lightMat,
          cx + offset,
          3.5,
          cz,
        );
        strip.castShadow = false;
      }
      const tex = label(r.label, "#d9e9e0", "#1b3039");
      const sign = new T.Mesh(
        new T.PlaneGeometry(2.5, 0.5),
        new T.MeshBasicMaterial({ map: tex.map }),
      );
      sign.position.set((r.x + 450) * unit, 2.98, bottomZ + 0.19);
      sign.rotation.y = Math.PI;
      this.world.add(sign);
      // Floor route markings and a room number, all decorative and non-colliding.
      const marker = label(
        String(i + 1).padStart(2, "0"),
        "#a2bab4",
        roomTints[i % roomTints.length],
        256,
        256,
      );
      const decal = new T.Mesh(
        new T.PlaneGeometry(1.3, 1.3),
        new T.MeshBasicMaterial({
          map: marker.map,
          transparent: true,
          opacity: 0.6,
        }),
      );
      decal.rotation.x = -Math.PI / 2;
      decal.position.set(cx, 0.012, (r.y + r.h - 100) * unit);
      this.world.add(decal);
    }
    // Perimeter walls match the authoritative arena bounds.
    addStatic(
      map.width * unit,
      3.65,
      0.2,
      trimMat,
      (map.width * unit) / 2,
      1.825,
      0,
    );
    addStatic(
      map.width * unit,
      3.65,
      0.2,
      trimMat,
      (map.width * unit) / 2,
      1.825,
      map.height * unit,
    );
    addStatic(
      0.2,
      3.65,
      map.height * unit,
      trimMat,
      0,
      1.825,
      (map.height * unit) / 2,
    );
    addStatic(
      0.2,
      3.65,
      map.height * unit,
      trimMat,
      map.width * unit,
      1.825,
      (map.height * unit) / 2,
    );
    for (const [mat, geometries] of batches) {
      const merged = mergeGeometries(geometries);
      for (const g of geometries) g.dispose();
      const mesh = new T.Mesh(merged, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.world.add(mesh);
    }
    this.generators.clear();
    for (const g of map.generators) {
      const root = new T.Group();
      root.position.set(g.x * unit, 0, g.y * unit);
      box(
        root,
        0.8,
        1.15,
        0.52,
        material("#354c55", { metalness: 0.4 }),
        0,
        0.575,
        0,
      );
      box(root, 0.88, 0.12, 0.58, trimMat, 0, 0.08, 0);
      for (let i = 0; i < 5; i++)
        box(root, 0.48, 0.025, 0.03, trimMat, 0, 0.27 + i * 0.07, 0.275);
      const tex = label(
        "GEN " + (g.id + 1) + " / 0%",
        "#e0d29d",
        "#0d2429",
        512,
        256,
      );
      const panel = new T.Mesh(
        new T.PlaneGeometry(0.64, 0.32),
        new T.MeshBasicMaterial({ map: tex.map }),
      );
      panel.position.set(0, 0.88, 0.271);
      root.add(panel);
      const back = panel.clone();
      back.rotation.y = Math.PI;
      back.position.z = -0.271;
      root.add(back);
      const bulb = new T.Mesh(
        new T.SphereGeometry(0.045, 8, 6),
        new T.MeshStandardMaterial({
          color: "#ffd16d",
          emissive: "#ffd16d",
          emissiveIntensity: 2,
        }),
      );
      bulb.position.set(0.31, 1.09, 0.26);
      root.add(bulb);
      this.world.add(root);
      this.generators.set(g.id, { root, tex, bulb, progress: -1 });
    }
    this.exitRoot = new T.Group();
    box(this.exitRoot, 0.15, 2.6, 0.2, trimMat, -0.65, 1.3, 0);
    box(this.exitRoot, 0.15, 2.6, 0.2, trimMat, 0.65, 1.3, 0);
    box(this.exitRoot, 1.45, 0.15, 0.2, lightMat, 0, 2.55, 0);
    const exitLabel = label("EXIT", "#b4ee85", "#13372d");
    const exitSign = new T.Mesh(
      new T.PlaneGeometry(1.2, 0.3),
      new T.MeshBasicMaterial({ map: exitLabel.map }),
    );
    exitSign.position.set(0, 2.27, 0.12);
    this.exitRoot.add(exitSign);
    this.exitRoot.position.set(
      (map.width * unit) / 2,
      0,
      (map.height - 90) * unit,
    );
    this.exitRoot.visible = false;
    this.world.add(this.exitRoot);
    this.installProps();
  }
  disposeWorld() {
    if (!this.world) return;
    this.scene.remove(this.world);
    const geometries = new Set(),
      materials = new Set(),
      textures = new Set();
    this.world.traverse((o) => {
      if (o.geometry) geometries.add(o.geometry);
      for (const m of Array.isArray(o.material)
        ? o.material
        : o.material
          ? [o.material]
          : []) {
        materials.add(m);
        if (m.map) textures.add(m.map);
      }
    });
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    for (const t of textures) t.dispose();
  }
  makeAvatar(p) {
    const group = new T.Group();
    const avatar = {
      id: p.id,
      group,
      color: p.color,
      lastName: p.name,
      lastX: p.x,
      lastY: p.y,
      mixer: null,
      bones: [],
      moving: 0,
    };
    this.scene.add(group);
    const torso = box(group, 0.48, 0.72, 0.28, material(p.color), 0, 1.06, 0);
    const head = new T.Mesh(
      new T.SphereGeometry(0.16, 12, 8),
      material("#be9279"),
    );
    head.position.y = 1.61;
    group.add(head);
    for (const side of [-1, 1]) {
      box(group, 0.16, 0.65, 0.16, material("#263641"), side * 0.15, 0.4, 0);
      box(group, 0.14, 0.61, 0.16, material(p.color), side * 0.32, 1.04, 0);
    }
    avatar.fallback = torso;
    const tex = label(p.name, "#e4eee6", "#112630");
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map: tex.map,
        transparent: true,
        opacity: 0.9,
        depthTest: true,
      }),
    );
    sprite.scale.set(1.05, 0.25, 1);
    sprite.position.y = 2.02;
    group.add(sprite);
    avatar.nameSprite = sprite;
    if (this.humanTemplate) this.replaceHuman(avatar);
    return avatar;
  }
  replaceHuman(avatar) {
    for (const child of [...avatar.group.children])
      if (child !== avatar.nameSprite) {
        avatar.group.remove(child);
        child.traverse((o) => {
          if (o.geometry && avatar.fallback) o.geometry.dispose();
        });
      }
    const model = clone(this.humanTemplate),
      scale = this.templateScale;
    model.scale.setScalar(scale);
    model.position.copy(this.templateOffset).multiplyScalar(scale);
    model.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        o.material = material(avatar.color);
        if (o.isSkinnedMesh) o.frustumCulled = false;
      }
      if (o.isBone && /hips|pelvis/i.test(o.name))
        avatar.bones.push({ bone: o, x: o.position.x, z: o.position.z });
    });
    avatar.group.add(model);
    avatar.model = model;
    avatar.mixer = new T.AnimationMixer(model);
    const clip = this.humanAnimations?.[0];
    if (clip) {
      avatar.action = avatar.mixer.clipAction(clip).play();
      avatar.mixer.update(0);
    }
    avatar.fallback = null;
  }
  updatePeople(list, focusId, dt) {
    const ids = new Set(list.filter((p) => !p.dead).map((p) => p.id));
    for (const [id, a] of this.people)
      if (!ids.has(id)) {
        this.scene.remove(a.group);
        a.mixer?.stopAllAction();
        for (const child of a.group.children) {
          if (child.material?.map) child.material.map.dispose();
        }
        this.people.delete(id);
      }
    for (const p of list) {
      if (p.dead) continue;
      let a = this.people.get(p.id);
      if (!a) {
        a = this.makeAvatar(p);
        this.people.set(p.id, a);
      }
      a.group.visible = p.id !== focusId;
      a.group.position.set(p.x * unit, 0, p.y * unit);
      a.group.rotation.y = Math.atan2(p.ax ?? p.fx ?? 0, p.ay ?? p.fy ?? 1);
      const distance = Math.hypot(p.x - a.lastX, p.y - a.lastY);
      a.moving = T.MathUtils.damp(a.moving, distance > 0.1 ? 1 : 0, 10, dt);
      a.lastX = p.x;
      a.lastY = p.y;
      a.group.scale.y = T.MathUtils.damp(
        a.group.scale.y,
        p.crouched ? 0.7 : 1,
        12,
        dt,
      );
      if (a.color !== p.color) {
        a.color = p.color;
        (a.model || a.group).traverse((o) => {
          if (o.isMesh && o.material?.color) o.material.color.set(p.color);
        });
      }
      if (a.cosmetic !== p.cosmetic) {
        if (a.accessory) a.group.remove(a.accessory);
        a.cosmetic = p.cosmetic;
        const hat = new T.Group(),
          gold = material("#d4b977", { metalness: 0.5, roughness: 0.35 });
        hat.position.y = 1.83;
        if (p.cosmetic === "cap") {
          box(hat, 0.33, 0.1, 0.32, material(p.color), 0, 0, 0);
          box(hat, 0.32, 0.025, 0.22, material(p.color), 0, -0.04, 0.18);
        }
        if (p.cosmetic === "crown")
          for (let i = 0; i < 6; i++) {
            const angle = (i * Math.PI) / 3;
            box(
              hat,
              0.07,
              0.16,
              0.07,
              gold,
              Math.sin(angle) * 0.16,
              0,
              Math.cos(angle) * 0.16,
            );
          }
        if (["halo", "orbit"].includes(p.cosmetic)) {
          const ring = new T.Mesh(
            new T.TorusGeometry(0.23, 0.018, 6, 24),
            gold,
          );
          ring.rotation.x = Math.PI / 2;
          ring.position.y = 0.12;
          hat.add(ring);
        }
        if (p.cosmetic === "sprout") {
          box(hat, 0.035, 0.22, 0.035, material("#638752"), 0, 0.05, 0);
          box(hat, 0.19, 0.035, 0.08, material("#91ae68"), 0.06, 0.15, 0);
        }
        a.group.add(hat);
        a.accessory = hat;
      }
      if (a.accessory) a.accessory.visible = !p.revealed;
      if (a.lastName !== p.name) {
        a.lastName = p.name;
        const t = label(p.name);
        a.nameSprite.material.map.dispose();
        a.nameSprite.material.map = t.map;
      }
      if (!a.heldKnife && this.knifeAsset) {
        a.heldKnife = this.prop("knife", 0.4);
        a.heldKnife.position.set(-0.32, 1.05, 0.32);
        a.heldKnife.rotation.x = Math.PI / 2;
        a.group.add(a.heldKnife);
      }
      if (a.heldKnife) a.heldKnife.visible = !!p.knifeEquipped && !p.revealed;
      if (!a.heldGun && this.handRoot) {
        a.heldGun = createFPSHands("p");
        a.heldGun.traverse((o) => {
          if (o.isMesh) o.visible = o.name === "Glock19";
        });
        a.heldGun.position.set(-0.15, 1.4, 0.35);
        a.heldGun.rotation.y = Math.PI;
        a.group.add(a.heldGun);
      }
      if (a.heldGun) a.heldGun.visible = !!p.gunEquipped;
      this.updateDemon(a, p, dt);
      if (a.mixer) {
        a.mixer.update(dt * (a.moving * 0.8 + 0.12));
        for (const b of a.bones) {
          b.bone.position.x = b.x;
          b.bone.position.z = b.z;
        }
      }
    }
  }
  event(e, now, ownId) {
    if (e.type === "shot") {
      if (e.player === ownId) this.shotAt = now;
      const flash = new T.PointLight("#ffe4b9", 4, 3, 1);
      flash.position.set(e.x * unit, 1.5, e.y * unit);
      this.scene.add(flash);
      this.trails.push({ object: flash, until: now + 0.06 });
    }
    if (["claw", "stab", "throw"].includes(e.type) && e.player === ownId)
      this.clawAt = now;
  }
  render({
    local,
    people,
    state,
    yaw,
    pitch,
    dt,
    now,
    flashlight = true,
    ads = false,
  }) {
    if (!this.map) {
      this.renderer.render(this.scene, this.camera);
      return;
    }
    this.clock = now;
    this.aimBlend = T.MathUtils.damp(
      this.aimBlend || 0,
      ads && local?.gunEquipped ? 1 : 0,
      14,
      dt,
    );
    this.camera.fov = 78 - this.aimBlend * 23;
    this.camera.updateProjectionMatrix();
    const focus = local?.dead
      ? people.find((p) => p.id === state.focusId) || local
      : local;
    if (focus) {
      this.camera.position.x = focus.x * unit;
      this.camera.position.z = focus.y * unit;
      this.eye = T.MathUtils.damp(
        this.eye ?? 1.62,
        focus.crouched ? 1.05 : 1.62,
        14,
        dt,
      );
      this.camera.position.y = this.eye;
      this.camera.rotation.set(pitch, yaw, 0, "YXZ");
    }
    this.scene.fog.far = Math.max(3, (state.vision || 300) * unit + 1.5);
    this.scene.fog.near = this.scene.fog.far * 0.28;
    this.flash.visible = flashlight;
    this.flash.position
      .copy(this.camera.position)
      .add(
        new T.Vector3(0.13, -0.14, -0.1).applyQuaternion(
          this.camera.quaternion,
        ),
      );
    const direction = this.camera.getWorldDirection(new T.Vector3());
    this.flash.target.position
      .copy(this.flash.position)
      .addScaledVector(direction, 10);
    const zone = this.map.zones.find(
      (r) =>
        focus &&
        focus.x >= r.x &&
        focus.x <= r.x + r.w &&
        focus.y >= r.y &&
        focus.y <= r.y + r.h,
    );
    if (zone) {
      this.roomLight.position.set(
        (zone.x + zone.w / 2) * unit,
        3.2,
        (zone.y + zone.h / 2) * unit,
      );
    }
    this.roomLight.visible = !!zone && !(state.blackout > 0);
    this.roomLight.intensity = this.low ? 10 : 15;
    this.updatePeople(people, state.focusId || local?.id, dt);
    for (const g of state.generators || []) {
      const obj = this.generators.get(g.id);
      if (!obj || obj.progress === g.progress) continue;
      obj.progress = g.progress;
      const x = obj.tex.canvas.getContext("2d");
      x.fillStyle = "#0d2429";
      x.fillRect(0, 0, 512, 256);
      x.textAlign = "center";
      x.fillStyle = g.progress >= 100 ? "#b4ee85" : "#dfd39f";
      x.font = "600 40px system-ui";
      x.fillText("GEN " + (g.id + 1), 256, 76);
      x.font = "bold 70px system-ui";
      x.fillText(Math.floor(g.progress) + "%", 256, 170);
      obj.tex.map.needsUpdate = true;
      obj.bulb.material.color.set(g.progress >= 100 ? "#b4ee85" : "#ffd16d");
      obj.bulb.material.emissive.copy(obj.bulb.material.color);
    }
    if (state.gunDrop && !this.groundGun) {
      this.groundGun = createFPSHands("p");
      if (this.groundGun) {
        this.groundGun.traverse((o) => {
          if (o.isMesh) o.visible = o.name === "Glock19";
        });
        this.groundGun.scale.setScalar(1.8);
        this.groundGun.rotation.set(Math.PI / 2, 0, 0);
        this.world.add(this.groundGun);
      }
    }
    if (this.groundGun) {
      this.groundGun.visible = !!state.gunDrop;
      if (state.gunDrop)
        this.groundGun.position.set(
          state.gunDrop.x * unit,
          0.16,
          state.gunDrop.y * unit,
        );
    }
    this.exitRoot.visible = !!state.exit;
    for (const body of state.bodies || []) {
      if (this.bodies.has(body.id)) continue;
      const g = new T.Group();
      g.position.set(body.x * unit, 0.12, body.y * unit);
      box(g, 0.5, 0.22, 1.25, material(body.color), 0, 0, 0);
      const head = new T.Mesh(
        new T.SphereGeometry(0.14, 10, 8),
        material("#be9279"),
      );
      head.position.z = -0.7;
      g.add(head);
      this.world.add(g);
      this.bodies.set(body.id, g);
    }
    for (const t of this.trails)
      if (t.until <= now) {
        this.scene.remove(t.object);
        if (!t.object.isGroup) t.object.geometry?.dispose();
        t.object.material?.dispose();
      }
    this.trails = this.trails.filter((t) => t.until > now);
    for (const bolt of state.projectiles || []) {
      let line = bolt.kind === "knife" ? this.prop("knife", 0.4) : null;
      line ||= new T.Mesh(
        new T.SphereGeometry(0.025, 6, 4),
        new T.MeshBasicMaterial({ color: "#ffe3ad" }),
      );
      line.position.set(
        bolt.x * unit,
        (bolt.elevation || 90) * unit,
        bolt.y * unit,
      );
      if (bolt.kind === "knife") {
        line.rotation.x = Math.PI / 2;
        line.rotation.z = -Math.atan2(bolt.vy, bolt.vx);
      }
      this.scene.add(line);
      this.trails.push({ object: line, until: now + 0.04 });
    }
    this.renderer.autoClear = true;
    this.renderer.render(this.scene, this.camera);
    if (local && !local.dead) {
      const sheriff = local.sheriff && local.gunEquipped;
      const knife =
        local.monster &&
        local.knifeEquipped &&
        state.time >= (local.knifeReadyAt || 0);
      if (this.handRoot) {
        this.handRoot.userData.update(
          dt,
          now,
          this.handCamera,
          this.aimBlend,
          -1,
          sheriff ? this.shotAt : -100,
        );
        if (this.gunMesh) this.gunMesh.visible = !!sheriff;
        this.flashlightModel.visible = !sheriff && !knife;
        if (this.knifeModel) this.knifeModel.visible = !!knife;
        const clawAge = now - this.clawAt;
        if (!sheriff && clawAge >= 0 && clawAge < 0.35) {
          this.handRoot.position.z -=
            Math.sin((clawAge / 0.35) * Math.PI) * 0.16;
          this.handRoot.rotation.z +=
            Math.sin((clawAge / 0.35) * Math.PI) * 0.15;
        }
      }
      this.renderer.autoClear = false;
      this.renderer.clearDepth();
      this.renderer.render(this.handScene, this.handCamera);
    }
  }
}
