import * as T from "three";
import { makeWorld } from "./worlds.js";
import { gameById } from "./catalog.js";
const colors = [0x9bbb8b, 0xd4a77f, 0x9ca3d0, 0x7cbfc8, 0xd293a1, 0xc9bf74];
export class ExperienceView {
  constructor(canvas, onBuild) {
    this.canvas = canvas;
    this.onBuild = onBuild;
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.25;
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(62, 1, 0.05, 220);
    this.scene.add(new T.HemisphereLight(0xe9f1df, 0x66745e, 2.4));
    this.sun = new T.DirectionalLight(0xffe8bd, 3.5);
    this.sun.position.set(-18, 35, 15);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, {
      left: -65,
      right: 65,
      top: 40,
      bottom: -40,
      far: 120,
    });
    this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.sun);
    const rim = new T.DirectionalLight(0xaacbd8, 1);
    rim.position.set(20, 10, -15);
    this.scene.add(rim);
    this.root = new T.Group();
    this.scene.add(this.root);
    this.dynamic = new Map();
    this.avatarMap = new Map();
    this.trapMap = new Map();
    this.ghostMap = new Map();
    this.yaw = 0;
    this.pitch = -0.2;
    this.distance = 6;
    this.first = false;
    this.looking = false;
    this.lastPointer = null;
    this.keys = {};
    this.water = null;
    this.ray = new T.Raycaster();
    this.mouse = new T.Vector2();
    this.plane = new T.Plane(new T.Vector3(0, 1, 0), 0);
    this.eye = new T.Vector3(0, 5, 20);
    this.last = 0;
    this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    this.canvas.addEventListener("pointerdown", (e) => {
      if (e.button === 2 || e.pointerType === "touch") {
        this.looking = true;
        this.lastPointer = [e.clientX, e.clientY];
        this.canvas.setPointerCapture(e.pointerId);
      }
    });
    this.canvas.addEventListener("pointermove", (e) => {
      if (this.looking && this.lastPointer) {
        this.yaw -= (e.clientX - this.lastPointer[0]) * 0.004;
        this.pitch = T.MathUtils.clamp(
          this.pitch - (e.clientY - this.lastPointer[1]) * 0.004,
          -1.1,
          0.9,
        );
        this.lastPointer = [e.clientX, e.clientY];
      }
      if (document.pointerLockElement === this.canvas) {
        this.yaw -= e.movementX * 0.0025;
        this.pitch = T.MathUtils.clamp(
          this.pitch - e.movementY * 0.0025,
          -1.1,
          0.9,
        );
      }
    });
    this.canvas.addEventListener("pointerup", () => {
      this.looking = false;
      this.lastPointer = null;
    });
    this.canvas.addEventListener("pointercancel", () => {
      this.looking = false;
    });
    this.canvas.addEventListener("click", (e) => {
      if (this.state?.phase === "build") {
        const rect = this.canvas.getBoundingClientRect();
        this.mouse.set(
          ((e.clientX - rect.left) / rect.width) * 2 - 1,
          1 - ((e.clientY - rect.top) / rect.height) * 2,
        );
        this.ray.setFromCamera(this.mouse, this.camera);
        const hit = new T.Vector3();
        if (this.ray.ray.intersectPlane(this.plane, hit))
          this.onBuild(hit.x, hit.z);
      } else if (e.pointerType !== "touch") {
        try {
          this.canvas.requestPointerLock?.()?.catch?.(() => {});
        } catch {}
      }
    });
    this.resize();
  }
  mat(color, extra = {}) {
    return new T.MeshStandardMaterial({ color, roughness: 0.7, ...extra });
  }
  box(parent, x, y, z, w, h, d, color, extra = {}) {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), this.mat(color, extra));
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  sphere(parent, x, y, z, r, color) {
    const m = new T.Mesh(new T.SphereGeometry(r, 16, 12), this.mat(color));
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  }
  cylinder(parent, x, y, z, r1, r2, h, color) {
    const m = new T.Mesh(
      new T.CylinderGeometry(r1, r2, h, 20),
      this.mat(color),
    );
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  label(text, color = "#eef4dd", scale = 3) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 96;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#172c20bb";
    ctx.beginPath();
    ctx.roundRect(3, 3, 506, 90, 15);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "bold 23px Arial";
    ctx.fillText(text, 256, 48, 480);
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    const m = new T.Sprite(
      new T.SpriteMaterial({ map: tex, depthWrite: false }),
    );
    m.scale.set(scale, (scale * 96) / 512, 1);
    return m;
  }
  dispose(root) {
    root.traverse((o) => {
      o.geometry?.dispose();
      if (o.material) {
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          m.map?.dispose();
          m.dispose();
        }
      }
    });
    root.removeFromParent();
  }
  load(game) {
    if (this.game === game) return;
    for (const child of [...this.root.children]) this.dispose(child);
    this.dynamic.clear();
    this.avatarMap.clear();
    this.trapMap.clear();
    this.ghostMap.clear();
    this.game = game;
    this.canvas.setAttribute(
      "aria-label",
      gameById(game).name + " multiplayer world",
    );
    this.world = makeWorld(game);
    const g = gameById(game);
    const bg =
      game === "shift" ? 0x26313c : game === "cargo" ? 0xa7bcc2 : 0xbac9ad;
    this.scene.background = new T.Color(bg);
    this.scene.fog = new T.Fog(
      bg,
      game === "raiders" ? 85 : 55,
      game === "raiders" ? 180 : 120,
    );
    const w = this.world;
    this.box(
      this.root,
      0,
      -0.25,
      0,
      w.width,
      0.5,
      w.depth,
      game === "cargo" ? 0x788879 : game === "shift" ? 0x59616c : 0xc3c3a7,
    );
    const grid = new T.GridHelper(
      Math.max(w.width, w.depth),
      Math.max(w.width, w.depth) / 2,
      0x99a18e,
      0xaeb49d,
    );
    grid.position.y = 0.012;
    this.root.add(grid);
    for (const o of w.obstacles) {
      const color =
        o.style === "counter"
          ? 0xe5d9bd
          : o.style === "cabinet"
            ? 0xacc2b4
            : o.style === "table"
              ? 0xb79a74
              : o.style === "planter"
                ? 0x7e997b
                : o.style === "sofa"
                  ? 0xa7aaa6
                  : o.style === "building"
                    ? 0xa1b4b6
                    : game === "shift"
                      ? 0x465461
                      : game === "neighbors"
                        ? colors[Math.abs(Math.round(o.x)) % 6]
                        : 0xb9bea8;
      this.box(this.root, o.x, o.h / 2, o.z, o.w, o.h, o.d, color);
      if (o.style === "counter" || o.style === "cabinet") {
        this.box(
          this.root,
          o.x,
          o.h + 0.08,
          o.z,
          o.w + 0.2,
          0.16,
          o.d + 0.2,
          0xefead9,
        );
        for (let x = o.x - o.w / 2 + 1; x < o.x + o.w / 2; x += 2)
          this.box(
            this.root,
            x,
            o.h * 0.55,
            o.z + o.d / 2 + 0.04,
            1.7,
            o.h * 0.65,
            0.08,
            0x8faaa0,
          );
      }
    }
    for (const z of w.zones) {
      const mesh = new T.Mesh(
        new T.RingGeometry(z.r * 0.8, z.r, 48),
        new T.MeshBasicMaterial({
          color: z.kind === "home" ? colors[z.id.slice(-1)] : 0xdce8a0,
          transparent: true,
          opacity: 0.65,
          side: T.DoubleSide,
        }),
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(z.x, 0.035, z.z);
      this.root.add(mesh);
      const label = this.label(z.label, "#f0f6df", z.kind === "build" ? 5 : 4);
      label.position.set(z.x, 2.5, z.z);
      this.root.add(label);
      if (z.kind === "home") {
        this.box(
          this.root,
          z.x,
          0.025,
          z.z,
          15,
          0.05,
          13,
          colors[Number(z.id.slice(-1))],
        );
      }
      if (z.kind === "delivery") {
        const post = this.box(
          this.root,
          z.x,
          1,
          z.z - 2,
          1.5,
          2,
          1,
          game === "pocket" ? 0x9bad88 : 0x8faeb1,
        );
        if (game === "pocket") {
          this.box(this.root, z.x, 1.2, z.z - 2, 4, 2.4, 2.1, 0xb7c497);
          for (const x of [-1.4, 1.4])
            for (const zz of [-0.8, 0.8])
              this.cylinder(
                this.root,
                z.x + x,
                0.4,
                z.z - 2 + zz,
                0.45,
                0.45,
                0.3,
                0x354039,
              ).rotation.z = Math.PI / 2;
        }
      }
    }
    for (let i = 0; i < w.pads.length; i++) {
      const pad = w.pads[i];
      const m = this.cylinder(
        this.root,
        pad.x,
        0.06,
        pad.z,
        1.5,
        1.5,
        0.12,
        0x9b8fbd,
      );
      m.name = "pad" + i;
      const label = this.label(
        "PLATE " + String.fromCharCode(65 + i),
        "#eee4ff",
        3,
      );
      label.position.set(pad.x, 1.6, pad.z);
      this.root.add(label);
    }
    if (game === "shift") {
      this.vault = this.box(this.root, 0, 3, -15, 9, 6, 0.7, 0x313e4b);
      const door = this.cylinder(
        this.root,
        0,
        3,
        -14.5,
        2.4,
        2.4,
        0.35,
        0x87949b,
      );
      door.rotation.x = Math.PI / 2;
      this.vaultDoor = door;
    }
    if (game === "pocket") {
      this.vacuum = new T.Group();
      this.root.add(this.vacuum);
      this.cylinder(this.vacuum, 0, 0.3, 0, 2, 2, 0.6, 0x535f65);
      this.cylinder(this.vacuum, 0, 0.66, 0, 1.4, 1.4, 0.15, 0xb2c6c6);
      this.box(this.vacuum, 0, 0.27, -1.8, 1.7, 0.25, 0.7, 0x273337);
      const label = this.label("VACUUM", "#fff0dc", 4);
      label.position.y = 2;
      this.vacuum.add(label);
      const spoon = new T.Group();
      this.root.add(spoon);
      spoon.position.set(-6, 0.1, 3);
      spoon.rotation.y = -0.8;
      this.box(spoon, 0, 0.05, 0, 0.5, 0.12, 7, 0xc3c8ba, {
        metalness: 0.8,
        roughness: 0.25,
      });
      this.sphere(spoon, 0, 0.05, -4, 1.2, 0xc3c8ba).scale.set(1, 0.15, 1.4);
    }
    if (game === "cargo") {
      this.water = new T.Mesh(
        new T.PlaneGeometry(w.width, w.depth),
        new T.MeshStandardMaterial({
          color: 0x78b7c8,
          transparent: true,
          opacity: 0.48,
          roughness: 0.15,
          metalness: 0.25,
          side: T.DoubleSide,
        }),
      );
      this.water.rotation.x = -Math.PI / 2;
      this.root.add(this.water);
      for (const x of [-10, 10])
        this.box(this.root, x, 0.015, 0, 7, 0.03, w.depth, 0x59696c);
      this.box(this.root, 0, 0.02, -12, w.width, 0.03, 7, 0x59696c);
      for (let z = -28; z < 28; z += 6)
        for (const x of [-10, 10])
          this.box(this.root, x, 0.045, z, 0.15, 0.02, 2, 0xd8d4ac);
    }
    if (game === "bodies") {
      for (const x of [-21, 21])
        for (const z of [-11, 0, 11]) {
          this.box(this.root, x, 4, z, 2, 8, 7, 0xb9c2b4);
          this.box(this.root, x, 5, z, 2.05, 2, 5, 0x92b2bc);
        }
    }
    this.yaw = 0;
    this.pitch = -0.2;
    this.eye.set(w.spawn.x, 4, w.spawn.z + 6);
  }
  makeItem(o) {
    const g = new T.Group();
    const kind = o.kind;
    if (kind === "truck") {
      this.box(g, 0, 1, 0, 2.7, 1.2, 5, 0x8eaaa3);
      this.box(g, 0, 2, -1.3, 2.6, 1.1, 1.7, 0xa8bcb0);
      this.box(g, 0, 2, -2.17, 2.2, 0.65, 0.04, 0x475e64);
      this.box(g, 0, 1.7, 1.2, 2.6, 0.5, 2, 0x496159);
      for (const x of [-1.4, 1.4])
        for (const z of [-1.7, 1.7])
          this.cylinder(g, x, 0.65, z, 0.6, 0.6, 0.4, 0x263833).rotation.z =
            Math.PI / 2;
    } else if (kind === "body") return this.makeBody(o.body, 0x94baa4);
    else if (kind === "moon") {
      this.sphere(g, 0, 0.3, 0, 0.65, 0xe2dfb8);
      const ring = new T.Mesh(
        new T.TorusGeometry(0.9, 0.04, 6, 40),
        this.mat(0xb2bcdd),
      );
      ring.rotation.x = 1;
      g.add(ring);
    } else if (kind === "storm") {
      this.sphere(g, 0, 0.3, 0, 0.7, 0x789da9);
      for (let i = 0; i < 4; i++)
        this.sphere(
          g,
          Math.sin(i) * 0.4,
          0.65,
          Math.cos(i) * 0.3,
          0.3,
          0xa6bcc7,
        );
    } else if (kind === "furnace") {
      this.box(g, 0, 0.3, 0, 1, 1, 1, 0xa06d54);
      this.box(g, 0, 0.3, 0.51, 0.65, 0.5, 0.02, 0xffbd64);
      this.cylinder(g, 0.3, 1, 0, 0.12, 0.12, 0.7, 0x5f736b);
    } else if (kind === "furniture") {
      if (o.id.startsWith("lamp")) {
        this.cylinder(g, 0, 0.2, 0, 0.07, 0.07, 0.6, 0xb7a97a);
        this.cylinder(g, 0, 0.6, 0, 0.3, 0.5, 0.45, 0xe8d4ac);
        this.cylinder(g, 0, -0.1, 0, 0.3, 0.3, 0.1, 0x8e977d);
      } else {
        this.cylinder(g, 0, 0.1, 0, 0.25, 0.4, 0.5, 0xb78065);
        for (let i = 0; i < 5; i++)
          this.sphere(
            g,
            Math.sin(i) * 0.25,
            0.6 + Math.sin(i) * 0.2,
            Math.cos(i) * 0.25,
            0.25,
            0x7b9d65,
          );
      }
    } else if (kind === "raidkey" || o.id === "key") {
      this.cylinder(g, 0, 0.1, 0, 0.25, 0.25, 0.1, 0xe9c87b).rotation.x =
        Math.PI / 2;
      this.box(g, 0, -0.35, 0, 0.1, 0.65, 0.1, 0xe9c87b);
      this.box(g, 0.12, -0.6, 0, 0.25, 0.1, 0.1, 0xe9c87b);
    } else if (o.id === "watch") {
      this.box(g, 0, 0.1, 0, 0.45, 0.12, 1.6, 0x6d8071);
      this.cylinder(g, 0, 0.2, 0, 0.4, 0.4, 0.15, 0xcbb67e);
      this.cylinder(g, 0, 0.29, 0, 0.31, 0.31, 0.02, 0xe0e8dc);
      this.box(g, 0, 0.31, -0.1, 0.035, 0.02, 0.24, 0x556957);
      this.box(g, 0.09, 0.31, 0, 0.22, 0.02, 0.035, 0x556957);
    } else if (o.id === "ring") {
      const ring = new T.Mesh(
        new T.TorusGeometry(0.4, 0.1, 10, 24),
        this.mat(0xe4ca8c, { metalness: 0.7 }),
      );
      ring.rotation.x = Math.PI / 2;
      g.add(ring);
      this.sphere(g, 0, 0.2, 0.4, 0.18, 0xe4f2ee);
    } else {
      this.box(
        g,
        0,
        0.1,
        0,
        kind === "case" ? 1.2 : 0.75,
        0.7,
        0.6,
        kind === "case" ? 0xa9b4b9 : 0xc5ab86,
      );
      this.box(g, 0, 0.47, 0, 0.1, 0.02, 0.62, 0xe9e2bb);
    }
    const label = this.label(o.label, "#edf5db", 2.5);
    label.position.y = 1.5;
    g.add(label);
    return g;
  }
  makeBody(body, color, ghost = false) {
    const g = new T.Group();
    if (body === "pigeon") {
      this.sphere(g, 0, 0.35, 0, 0.4, 0x9ca7ac).scale.set(1, 1, 1.5);
      this.sphere(g, 0, 0.7, -0.3, 0.25, 0x72898a);
      const beak = new T.Mesh(
        new T.ConeGeometry(0.08, 0.25, 6),
        this.mat(0xd3b276),
      );
      beak.rotation.x = -Math.PI / 2;
      beak.position.set(0, 0.7, -0.6);
      g.add(beak);
      for (const s of [-1, 1]) {
        const wing = this.sphere(g, s * 0.4, 0.35, 0, 0.3, 0x778d8c);
        wing.scale.set(0.25, 0.2, 1.4);
        wing.name = "wing" + s;
      }
    } else if (body === "cart") {
      this.box(g, 0, 0.7, 0, 0.9, 0.6, 1.1, 0x9cb4ad, { wireframe: true });
      for (const x of [-0.4, 0.4])
        for (const z of [-0.4, 0.4])
          this.cylinder(g, x, 0.2, z, 0.15, 0.15, 0.1, 0x3a4e43).rotation.z =
            Math.PI / 2;
      this.box(g, 0, 1.15, 0.55, 0.9, 0.08, 0.08, 0x6e9086);
    } else if (body === "camera") {
      this.box(g, 0, 1.6, 0, 0.6, 0.4, 0.7, 0xc4cfc3);
      this.cylinder(g, 0, 0.75, 0, 0.045, 0.045, 1.5, 0x617e73);
      this.cylinder(g, 0, 1.6, -0.4, 0.15, 0.15, 0.2, 0x344e49).rotation.x =
        Math.PI / 2;
    } else if (body === "vending") {
      this.box(g, 0, 1, 0, 0.95, 2, 0.7, color);
      this.box(g, 0, 1.2, -0.36, 0.7, 1.2, 0.03, 0x3b5856);
      for (let i = 0; i < 6; i++)
        this.box(
          g,
          ((i % 2) - 0.5) * 0.3,
          0.7 + Math.floor(i / 2) * 0.35,
          -0.4,
          0.18,
          0.18,
          0.06,
          colors[i],
        );
    } else {
      this.cylinder(g, 0, 0.8, 0, 0.28, 0.32, 0.8, color);
      this.sphere(g, 0, 1.45, 0, 0.26, 0xe0bd95);
      for (const s of [-1, 1]) {
        const leg = this.box(g, s * 0.15, 0.25, 0, 0.18, 0.5, 0.2, 0x40584c);
        leg.name = "leg" + s;
        const arm = this.box(g, s * 0.39, 0.85, 0, 0.14, 0.65, 0.16, color);
        arm.name = "arm" + s;
      }
      this.box(g, 0, 1.48, -0.255, 0.28, 0.07, 0.025, 0x3c574e);
    }
    if (ghost)
      g.traverse((o) => {
        if (o.material) {
          o.material.transparent = true;
          o.material.opacity = 0.38;
          o.material.color.setHex(0xa7a4e1);
        }
      });
    return g;
  }
  update(state, id, dt, time) {
    this.state = state;
    this.load(state.game);
    const self = state.players.find((p) => p.id === id);
    if (!self) return;
    const ids = new Set();
    for (const p of state.players) {
      ids.add(p.id);
      let entry = this.avatarMap.get(p.id);
      if (!entry || entry.body !== p.body) {
        if (entry) this.dispose(entry.root);
        const root = this.makeBody(p.body, colors[p.slot]);
        const label = this.label(
          p.name + (p.bot ? " / BOT" : ""),
          "#eff5dd",
          2,
        );
        label.position.y = p.body === "vending" ? 2.5 : 2;
        root.add(label);
        this.root.add(root);
        entry = { root, body: p.body };
        this.avatarMap.set(p.id, entry);
        root.position.set(p.x, p.y, p.z);
      }
      entry.root.position.lerp(
        new T.Vector3(p.x, p.y, p.z),
        1 - Math.exp(-18 * dt),
      );
      entry.root.rotation.y = p.yaw || 0;
      entry.root.visible = !(p.id === id && this.first) || !!p.vehicle;
      for (const side of [-1, 1]) {
        const leg = entry.root.getObjectByName("leg" + side);
        if (leg) leg.rotation.x = Math.sin(time * 9 + side) * 0.18;
        const wing = entry.root.getObjectByName("wing" + side);
        if (wing) wing.rotation.z = Math.sin(time * 8) * 0.5 * side;
      }
    }
    for (const [key, e] of this.avatarMap)
      if (!ids.has(key)) {
        this.dispose(e.root);
        this.avatarMap.delete(key);
      }
    const liveObjects = new Set();
    let loadedIndex = 0;
    for (const o of state.objects) {
      if (o.delivered) continue;
      liveObjects.add(o.id);
      let root = this.dynamic.get(o.id);
      if (!root) {
        root = this.makeItem(o);
        this.root.add(root);
        this.dynamic.set(o.id, root);
      }
      root.visible = !o.occupant;
      const loaded = o.loaded ? ((loadedIndex++ % 3) - 1) * 0.75 : 0;
      root.position.lerp(
        new T.Vector3(o.x + loaded, o.y, o.z + (o.loaded ? 0.7 : 0)),
        1 - Math.exp(-18 * dt),
      );
      if (o.kind === "truck") root.rotation.y = o.yaw || 0;
      else if (o.kind !== "body") root.rotation.y = time * 0.25;
      const target =
        state.job?.target === o.id || (state.scan && o.kind === "parcel");
      root.scale.setScalar(target ? 1.18 : 1);
    }
    for (const [key, root] of this.dynamic)
      if (!liveObjects.has(key)) {
        this.dispose(root);
        this.dynamic.delete(key);
      }
    for (const t of state.traps) {
      if (!this.trapMap.has(t.id)) {
        const g = new T.Group();
        if (t.kind === "crate") this.box(g, 0, 0.6, 0, 1.5, 1.2, 1.5, 0xb49a74);
        if (t.kind === "spring") {
          this.cylinder(g, 0, 0.2, 0, 0.75, 0.75, 0.4, 0x9cb7a0);
          const coil = new T.Mesh(
            new T.TorusGeometry(0.55, 0.08, 8, 24),
            this.mat(0xe5ce8c),
          );
          coil.rotation.x = Math.PI / 2;
          coil.position.y = 0.5;
          g.add(coil);
        }
        if (t.kind === "spinner") {
          this.cylinder(g, 0, 0.6, 0, 0.18, 0.25, 1.2, 0x8b9b88);
          this.box(g, 0, 0.8, 0, 3.8, 0.25, 0.3, 0xd69a7d);
        }
        g.position.set(t.x, 0, t.z);
        this.root.add(g);
        this.trapMap.set(t.id, g);
      }
      if (t.kind === "spinner") this.trapMap.get(t.id).rotation.y = time * 3;
    }
    for (const [key, g] of this.trapMap)
      if (!state.traps.some((t) => t.id === key)) {
        this.dispose(g);
        this.trapMap.delete(key);
      }
    for (const g of state.ghosts) {
      let root = this.ghostMap.get(g.id);
      if (!root) {
        root = this.makeBody("person", 0xa9a8df, true);
        this.root.add(root);
        this.ghostMap.set(g.id, root);
      }
      root.position.set(g.x, g.y, g.z);
      root.rotation.y = g.yaw || 0;
    }
    for (const [key, g] of this.ghostMap)
      if (!state.ghosts.some((t) => t.id === key)) {
        this.dispose(g);
        this.ghostMap.delete(key);
      }
    if (state.game === "shift") {
      for (let i = 0; i < 3; i++)
        this.root
          .getObjectByName("pad" + i)
          .material.color.setHex(state.pads[i] ? 0xcde68a : 0x9b8fbd);
      this.vaultDoor.position.x = state.vaultOpen ? 5 : 0;
    }
    if (this.vacuum && state.game === "pocket")
      this.vacuum.position.set(
        Math.sin(state.time * 0.35) * 14,
        0,
        Math.cos(state.time * 0.5) * 6,
      );
    if (this.water && state.game === "cargo") {
      this.water.visible = !!state.water;
      this.water.position.y = 0.35 + Math.sin(time * 1.2) * 0.12;
    }
    const bodyEye = {
      person: 1.5,
      pigeon: 0.7,
      cart: 1.1,
      camera: 1.7,
      vending: 1.8,
    }[self.body];
    const center = new T.Vector3(self.x, self.y + bodyEye, self.z);
    let distance = self.vehicle ? 10 : this.distance;
    const goal =
      this.first && !self.vehicle
        ? center.clone()
        : center
            .clone()
            .add(
              new T.Vector3(
                Math.sin(this.yaw) * distance,
                3 - this.pitch * 3,
                Math.cos(this.yaw) * distance,
              ),
            );
    this.eye.lerp(goal, 1 - Math.exp(-12 * dt));
    this.camera.position.copy(this.eye);
    if (this.first && !self.vehicle) {
      this.camera.rotation.order = "YXZ";
      this.camera.rotation.set(this.pitch, this.yaw, 0);
    } else
      this.camera.lookAt(
        center
          .clone()
          .add(
            new T.Vector3(
              -Math.sin(this.yaw) * 2,
              this.pitch * 2,
              -Math.cos(this.yaw) * 2,
            ),
          ),
      );
    this.renderer.render(this.scene, this.camera);
  }
  resize() {
    const w = this.canvas.clientWidth || innerWidth,
      h = this.canvas.clientHeight || innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  quality(low) {
    this.renderer.shadowMap.enabled = !low;
    this.renderer.setPixelRatio(low ? 1 : Math.min(devicePixelRatio, 1.5));
    this.resize();
  }
  destroy() {
    for (const c of [...this.root.children]) this.dispose(c);
    this.renderer.dispose();
  }
}
