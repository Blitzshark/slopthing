import * as T from "three";
import { CHARACTERS, MAPS, ITEMS } from "./shared.js";
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const mat = (color, roughness = 0.75, metalness = 0) =>
  new T.MeshStandardMaterial({ color, roughness, metalness });
export class View {
  constructor(canvas) {
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.3;
    this.scene = new T.Scene();
    this.scene.background = new T.Color("#cdd8c6");
    this.scene.fog = new T.Fog("#cdd8c6", 35, 75);
    this.camera = new T.PerspectiveCamera(48, 1, 0.08, 100);
    this.camera.rotation.order = "YXZ";
    this.world = new T.Group();
    this.scene.add(this.world);
    this.scene.add(new T.HemisphereLight("#f5f2de", "#8d9d80", 2.2));
    const sun = new T.DirectionalLight("#fff2cf", 4);
    sun.position.set(-7, 18, 9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, {
      left: -15,
      right: 15,
      top: 15,
      bottom: -15,
      near: 1,
      far: 50,
    });
    sun.shadow.bias = -0.0003;
    sun.shadow.normalBias = 0.025;
    this.scene.add(sun);
    this.sun = sun;
    const fill = new T.DirectionalLight("#c7dcdf", 1.4);
    fill.position.set(8, 9, -10);
    this.scene.add(fill);
    this.items = new Map();
    this.actors = new Map();
    this.enemies = new Map();
    this.effects = [];
    this.corpses = new Map();
    this.map = -1;
    this.first = false;
    this.resize();
    addEventListener("resize", () => this.resize());
    this.build(0);
  }
  resize() {
    this.renderer.setSize(innerWidth, innerHeight);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
  }
  low(value) {
    this.renderer.shadowMap.enabled = !value;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, value ? 1 : 1.7));
    this.resize();
  }
  box(g, size, pos, color, round = false) {
    const mesh = new T.Mesh(
      new T.BoxGeometry(...size),
      typeof color === "string" || typeof color === "number"
        ? mat(color)
        : color,
    );
    mesh.position.set(...pos);
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
    return mesh;
  }
  ball(g, size, pos, color) {
    const m = new T.Mesh(new T.SphereGeometry(1, 20, 14), mat(color));
    m.scale.set(...size);
    m.position.set(...pos);
    m.castShadow = true;
    g.add(m);
    return m;
  }
  cyl(g, r1, r2, h, pos, color, segments = 24) {
    const m = new T.Mesh(
      new T.CylinderGeometry(r1, r2, h, segments),
      mat(color),
    );
    m.position.set(...pos);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    return m;
  }
  text(g, text, pos, size = 0.3, color = "#314b3c") {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 128;
    const ctx = c.getContext("2d");
    ctx.font = "700 70px sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = color;
    ctx.fillText(text, 512, 90);
    const t = new T.CanvasTexture(c),
      m = new T.Mesh(
        new T.PlaneGeometry(size * text.length * 0.6, size),
        new T.MeshBasicMaterial({
          map: t,
          transparent: true,
          depthWrite: false,
          side: T.DoubleSide,
        }),
      );
    m.position.set(...pos);
    g.add(m);
    return m;
  }
  texture(kind) {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const ctx = c.getContext("2d");
    ctx.fillStyle =
      kind === "wood" ? "#b69b77" : kind === "grass" ? "#81956b" : "#dad9c9";
    ctx.fillRect(0, 0, 512, 512);
    if (kind === "tile") {
      for (let x = 0; x < 4; x++)
        for (let y = 0; y < 4; y++) {
          ctx.fillStyle = (x + y) % 2 ? "#d9d9ca" : "#c4cebf";
          ctx.fillRect(x * 128 + 2, y * 128 + 2, 124, 124);
        }
    } else
      for (let i = 0; i < 1600; i++) {
        ctx.fillStyle = i % 2 ? "#ffffff12" : "#243a2514";
        ctx.fillRect(
          Math.random() * 512,
          Math.random() * 512,
          kind === "wood" ? Math.random() * 120 : 2,
          kind === "wood" ? 1 : 3,
        );
      }
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(6, 6);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  }
  clear(g) {
    g.traverse((o) => {
      if (o.isMesh) {
        o.geometry.dispose();
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          m.map?.dispose();
          m.dispose();
        }
      }
    });
    g.clear();
  }
  build(index) {
    if (this.map === index) return;
    this.map = index;
    this.clear(this.world);
    for (const map of [this.items, this.actors, this.enemies, this.corpses])
      map.clear();
    this.bossModel = null;
    this.momModel = null;
    this.puddleKey = null;
    this.dangerRing = null;
    const map = MAPS[index],
      g = this.world;
    const floor = mat("#ffffff");
    floor.map = this.texture(
      index === 0 ? "tile" : index === 2 ? "grass" : "wood",
    );
    this.box(g, [18, 0.22, 18], [0, -0.13, 0], floor);
    this.box(g, [18, 0.6, 18], [0, -0.55, 0], "#7a8b6b");
    // A cutaway dollhouse: the near walls disappear, the physical boundary remains.
    if (index !== 2) {
      this.box(g, [18, 4.6, 0.22], [0, 2.2, -8.5], map.color);
      this.box(g, [0.22, 4.6, 18], [-8.5, 2.2, 0], map.color);
      this.box(g, [18, 0.15, 0.12], [0, 0.15, -8.3], "#edf0df");
      this.box(g, [0.12, 0.15, 18], [-8.3, 0.15, 0], "#edf0df");
      const win = this.box(g, [3.3, 2, 0.1], [-3.8, 2.6, -8.32], "#f1eddd");
      this.box(g, [3, 1.7, 0.12], [-3.8, 2.6, -8.23], "#a8c7c2");
      this.box(g, [0.08, 1.8, 0.16], [-3.8, 2.6, -8.1], "#f5f0e3");
      this.box(g, [3.1, 0.08, 0.16], [-3.8, 2.6, -8.1], "#f5f0e3");
    } else {
      for (let x = -8; x <= 8; x += 0.45)
        this.box(g, [0.38, 1.8, 0.16], [x, 0.9, -8.4], "#b6a082");
      for (let z = -8; z < 8; z += 0.45)
        this.box(g, [0.16, 1.8, 0.38], [-8.4, 0.9, z], "#b6a082");
      for (const x of [-7.3, 7.3]) {
        this.cyl(g, 0.4, 0.5, 0.6, [x, 0.3, -6], "#c48d70");
        this.ball(g, [0.8, 1.3, 0.8], [x, 1.5, -6], "#789063");
      }
      this.box(g, [5, 0.07, 4], [3, 0.025, 2], "#c3b79f");
    }
    this.box(
      g,
      [2.8, 0.18, 1.65],
      [0, 1.2, -0.8],
      index === 2 ? "#c3a581" : "#b49a75",
    );
    for (const x of [-1.2, 1.2])
      for (const z of [-1.4, -0.2])
        this.box(g, [0.12, 1.2, 0.12], [x, 0.6, z], "#7d806a");
    if (index === 0) {
      for (let x = -7; x <= 7; x += 2) {
        this.box(g, [1.9, 1.25, 0.85], [x, 0.62, -7.8], "#a8b8a4");
        this.box(g, [1.97, 0.1, 1], [x, 1.3, -7.8], "#eee9da");
        for (const dx of [-0.45, 0.45]) {
          this.box(g, [0.86, 1.02, 0.04], [x + dx, 0.65, -7.33], "#bac7af");
          this.box(g, [0.22, 0.035, 0.06], [x + dx, 0.93, -7.28], "#5d7168");
        }
        if (x > 0) {
          this.box(g, [1.9, 1.1, 0.6], [x, 3.25, -8], "#b8c6b0");
          this.box(g, [1.72, 0.92, 0.04], [x, 3.25, -7.67], "#c8d0ba");
        }
      }
      this.box(g, [1.6, 0.06, 0.65], [-1, 1.37, -7.7], "#7b9190");
      this.cyl(g, 0.06, 0.06, 0.5, [-1, 1.6, -7.95], "#859f9c");
      const oven = this.box(g, [1.4, 1, 0.12], [3, 0.7, -7.3], "#4d6260");
      this.box(g, [1.15, 0.58, 0.08], [3, 0.65, -7.2], "#263e3d");
      for (const x of [2.55, 3.45])
        for (const z of [-7.55, -8])
          this.cyl(g, 0.2, 0.2, 0.04, [x, 1.4, z], "#374947");
      for (let j = 0; j < 3; j++) {
        const l = this.cyl(
          g,
          0.12,
          0.45,
          0.35,
          [-3 + j * 3, 3.9, 0],
          "#e6d7b4",
        );
        this.cyl(g, 0.015, 0.015, 1, [-3 + j * 3, 4.5, 0], "#5c6f62");
      }
      this.box(g, [1.6, 1.2, 1], [-6, 0.6, 6], "#aebdb1");
      this.box(g, [1.4, 0.85, 0.06], [-6, 0.6, 6.54], "#718c82");
      this.box(g, [1.6, 1.2, 1], [6, 0.6, 6], "#a8b8a4");
      this.box(g, [1.2, 0.08, 0.7], [6, 1.27, 6], "#869995");
      this.text(g, "HOME / SWEET / HOME", [3.3, 2, -8.3], 0.4);
    }
    if (index === 1) {
      this.box(g, [7, 3.7, 0.15], [1.5, 1.8, -8.3], "#93a7a8");
      for (let y = 0.3; y < 3.7; y += 0.5)
        this.box(g, [6.8, 0.035, 0.07], [1.5, y, -8.18], "#788f91");
      this.box(g, [1.6, 1.3, 1], [-6, 0.65, 6], "#d1a25b");
      this.box(g, [1.6, 0.9, 1], [6, 0.45, 6], "#829a8c");
      this.cyl(g, 0.32, 0.32, 0.9, [6, 1.1, 6], "#cb7051");
      for (let x = -7; x < -1; x += 0.5)
        this.box(g, [0.05, 0.5, 0.1], [x, 2.4, -8.2], "#728f8b");
      this.text(g, "NO PARKING. NO EXCEPTIONS.", [2, 3, -8.15], 0.35);
    }
    if (index === 2) {
      this.box(g, [1.6, 0.8, 1], [-6, 0.4, 6], "#c5a484");
      this.box(g, [1.6, 0.2, 1], [6, 0.1, 6], "#839e87");
      const pool = this.cyl(g, 2, 2, 0.35, [5, 0.2, -4], "#acc6c1", 48);
      this.cyl(g, 1.8, 1.8, 0.04, [5, 0.4, -4], "#87bdb8", 48);
      this.text(g, "THE GRASS IS ALWAYS GREENER", [0, 2.2, -8.2], 0.35);
    }
    for (let i = 0; i < 2; i++) {
      const ring = new T.Mesh(
        new T.RingGeometry(1, 1.07, 48),
        new T.MeshBasicMaterial({
          color: "#d59154",
          side: T.DoubleSide,
          transparent: true,
          opacity: 0.6,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(i ? 6 : -6, 0.025, 6);
      g.add(ring);
      this.text(
        g,
        "T / " + map.traps[i].toUpperCase(),
        [i ? 6 : -6, 1.8, 6],
        0.17,
      );
    }
    const lamp = this.box(g, [1.4, 2.8, 1.2], [7, 1.4, -7.3], "#d8ded2");
    this.box(g, [1.12, 1.4, 0.06], [7, 1.6, -6.66], "#c4d2c4");
    this.box(g, [0.08, 0.7, 0.1], [6.65, 1.7, -6.59], "#79918c");
    this.text(g, "CC", [7, 2.6, -6.58], 0.3);
    this.puddles = new T.Group();
    g.add(this.puddles);
    this.preview = new T.Group();
    g.add(this.preview);
    for (const [type, x, z] of map.props) {
      const m = this.object(type);
      m.position.set(x, ITEMS[type].size[1] / 2, z);
      this.preview.add(m);
    }
    for (const [id, x, z] of [
      ["dad", -1, 3],
      ["cat", 3, -2],
      ["roomba", -3, 0],
      ["kid", 2, 2],
    ]) {
      const m = this.character(id);
      m.position.set(x, 0, z);
      m.rotation.y = 0.4;
      this.preview.add(m);
    }
  }
  object(type) {
    const g = new T.Group(),
      d = ITEMS[type],
      c = d.color,
      box = (s, p, col = c) => this.box(g, s, p, col),
      ball = (s, p, col = c) => this.ball(g, s, p, col),
      cyl = (a, b, h, p, col = c) => this.cyl(g, a, b, h, p, col);
    if (type === "chair" || type === "stool") {
      const h = type === "chair" ? 0.65 : 0.85;
      box([d.size[0], 0.12, d.size[2]], [0, h - d.size[1] / 2, 0]);
      for (const x of [-0.28, 0.28])
        for (const z of [-0.28, 0.28])
          box([0.09, h, 0.09], [x, (h - d.size[1]) / 2, z]);
      if (type === "chair") {
        box([0.75, 0.12, 0.1], [0, 0.5, 0.33]);
        for (const x of [-0.3, 0, 0.3])
          box([0.07, 0.55, 0.07], [x, 0.25, 0.33]);
      }
    } else if (type === "pan") {
      cyl(0.25, 0.25, 0.09, [0, 0, -0.18], "#52615b");
      box([0.12, 0.08, 0.5], [0, 0, 0.22], "#3a4642");
    } else if (["pot", "paint", "flower"].includes(type)) {
      cyl(d.size[0] / 2, (d.size[0] / 2) * 0.8, d.size[1], [0, 0, 0]);
      if (type === "pot") {
        cyl(0.34, 0.32, 0.05, [0, 0.3, 0], "#b0bcac");
        ball([0.08, 0.05, 0.08], [0, 0.35, 0], "#384b43");
        for (const x of [-0.4, 0.4])
          box([0.2, 0.09, 0.13], [x, 0, 0], "#3d4d47");
      }
      if (type === "flower") {
        cyl(0.25, 0.25, 0.03, [0, 0.34, 0], "#536147");
        for (let j = 0; j < 5; j++)
          ball(
            [0.13, 0.2, 0.13],
            [(j - 2) * 0.09, 0.5 + Math.sin(j) * 0.1, 0],
            "#72976e",
          );
      }
    } else if (type === "pin") {
      const a = cyl(0.1, 0.1, 0.6, [0, 0, 0]);
      a.rotation.x = Math.PI / 2;
      for (const z of [-0.37, 0.37]) {
        const a = cyl(0.05, 0.05, 0.22, [0, 0, z], "#997b56");
        a.rotation.x = Math.PI / 2;
      }
    } else if (type === "tyre" || type === "hose") {
      const m = new T.Mesh(
        new T.TorusGeometry(type === "tyre" ? 0.28 : 0.2, 0.12, 12, 28),
        mat(c),
      );
      g.add(m);
      if (type === "hose") m.rotation.x = Math.PI / 2;
    } else if (type === "melon") {
      ball([0.3, 0.26, 0.3], [0, 0, 0]);
      for (let j = 0; j < 5; j++) {
        const m = new T.Mesh(
          new T.TorusGeometry(0.275, 0.012, 6, 24),
          mat("#729556"),
        );
        m.rotation.y = j * 0.6;
        g.add(m);
      }
    } else if (type === "plate") {
      cyl(0.25, 0.22, 0.07, [0, 0, 0]);
      cyl(0.19, 0.19, 0.008, [0, 0.04, 0], "#b9ccbf");
    } else if (type === "cabinet") {
      box(d.size, [0, 0, 0]);
      for (let j = 0; j < 3; j++) {
        box([1.25, 0.62, 0.04], [0, (j - 1) * 0.72, 0.35], "#c4ac87");
        box([0.28, 0.045, 0.07], [0, (j - 1) * 0.72 + 0.16, 0.39], "#657466");
      }
    } else if (type === "ladder") {
      for (const x of [-0.27, 0.27]) box([0.08, 1.8, 0.15], [x, 0, 0]);
      for (let y = -0.7; y < 0.9; y += 0.3) box([0.6, 0.07, 0.15], [0, y, 0]);
    } else if (type === "board") {
      box([0.35, 0.08, 0.95], [0, 0.02, 0]);
      for (const x of [-0.2, 0.2])
        for (const z of [-0.3, 0.3])
          ball([0.08, 0.08, 0.08], [x, -0.07, z], "#374b40");
    } else if (type === "flamingo") {
      ball([0.4, 0.2, 0.48], [0, -0.15, 0]);
      ball([0.09, 0.35, 0.09], [0, 0.05, -0.3]);
      ball([0.14, 0.15, 0.14], [0, 0.28, -0.32]);
      box([0.08, 0.06, 0.15], [0, 0.24, -0.47], "#394a43");
    } else if (type === "umbrella") {
      cyl(0.035, 0.035, 2, [0, 0, 0], "#8c9174");
      const m = new T.Mesh(new T.ConeGeometry(0.72, 0.3, 12), mat(c));
      m.position.y = 0.9;
      g.add(m);
    } else if (type === "barrow") {
      box([0.8, 0.35, 0.8], [0, 0.1, 0]);
      for (const x of [-0.34, 0.34])
        box([0.07, 0.07, 0.7], [x, 0.1, 0.55], "#657a66");
      ball([0.2, 0.2, 0.12], [0, -0.2, -0.48], "#3c4d43");
    } else if (type === "oil") {
      cyl(0.12, 0.12, 0.4, [0, 0, 0]);
      cyl(0.06, 0.06, 0.12, [0, 0.25, 0], "#667b54");
      box([0.2, 0.15, 0.01], [0, 0, 0.125], "#f4e4ac");
    } else if (type === "blower") {
      ball([0.25, 0.2, 0.25], [0, 0, -0.2]);
      const m = cyl(0.07, 0.13, 0.6, [0, 0, 0.25], "#4b5d51");
      m.rotation.x = Math.PI / 2;
    } else {
      box(d.size, [0, 0, 0]);
      if (type === "box") {
        box([0.12, d.size[1] + 0.01, d.size[2] + 0.01], [0, 0, 0], "#d2bc93");
      }
    }
    return g;
  }
  character(id, mom = false) {
    const g = new T.Group(),
      c = CHARACTERS.find((c) => c.id === id) || CHARACTERS[0],
      skin = "#d7ad85",
      cloth = mom ? "#809b87" : c.color;
    g.userData.limbs = [];
    const limb = (x, y, z, w, h, col) => {
      const pivot = new T.Group();
      pivot.position.set(x, y, z);
      g.add(pivot);
      this.box(pivot, [w, h, w], [0, -h / 2, 0], col);
      g.userData.limbs.push(pivot);
      return pivot;
    };
    if (id === "roomba" && !mom) {
      this.cyl(g, 0.52, 0.55, 0.28, [0, 0.25, 0], "#516e68");
      this.cyl(g, 0.44, 0.44, 0.08, [0, 0.42, 0], "#b7d4c9");
      this.box(g, [0.5, 0.17, 0.1], [0, 0.46, -0.43], "#334f4b");
      for (const x of [-0.16, 0.16])
        this.ball(g, [0.045, 0.045, 0.02], [x, 0.49, -0.49], "#e1b86b");
      this.box(g, [0.08, 0.6, 0.08], [0.35, 0.65, 0], "#78998d");
      this.box(g, [0.3, 0.08, 0.1], [0.25, 0.95, 0], "#b4c2b5");
    } else if (id === "cat" && !mom) {
      this.ball(g, [0.58, 0.65, 0.4], [0, 0.9, 0], cloth);
      this.ball(g, [0.43, 0.38, 0.34], [0, 1.55, -0.1], cloth);
      for (const x of [-0.25, 0.25]) {
        const e = new T.Mesh(new T.ConeGeometry(0.16, 0.35, 4), mat(cloth));
        e.position.set(x, 1.9, -0.08);
        g.add(e);
        this.ball(g, [0.045, 0.065, 0.025], [x * 0.7, 1.58, -0.42], "#354d3b");
      }
      this.ball(g, [0.07, 0.05, 0.04], [0, 1.46, -0.45], "#c98178");
      limb(-0.46, 1.15, 0, 0.19, 0.6, cloth);
      limb(0.46, 1.15, 0, 0.19, 0.6, cloth);
      limb(-0.25, 0.5, 0, 0.22, 0.45, cloth);
      limb(0.25, 0.5, 0, 0.22, 0.45, cloth);
      this.ball(g, [0.12, 0.12, 0.55], [0, 0.65, 0.55], cloth);
    } else {
      const kid = id === "kid",
        scale = kid ? 0.78 : 1;
      this.box(g, [0.72, 0.78, 0.42], [0, 1.05, 0], cloth);
      this.ball(g, [0.29, 0.34, 0.28], [0, 1.8, 0], skin);
      this.ball(
        g,
        [0.3, 0.18, 0.27],
        [0, 2, -0.01],
        mom ? "#675345" : "#6d634c",
      );
      this.ball(g, [0.07, 0.08, 0.1], [0, 1.76, -0.28], skin);
      for (const x of [-0.1, 0.1])
        this.ball(g, [0.025, 0.035, 0.02], [x, 1.87, -0.265], "#2c4038");
      const belt = this.box(g, [0.74, 0.1, 0.43], [0, 0.73, 0], "#525f4a");
      limb(-0.44, 1.4, 0, 0.22, 0.7, skin);
      limb(0.44, 1.4, 0, 0.22, 0.7, skin);
      limb(-0.21, 0.7, 0, 0.26, 0.62, "#536b66");
      limb(0.21, 0.7, 0, 0.26, 0.62, "#536b66");
      for (const x of [-0.21, 0.21])
        this.box(g, [0.28, 0.15, 0.44], [x, 0.08, -0.07], "#414e43");
      if (mom) {
        this.box(g, [0.65, 0.6, 0.06], [0, 1, -0.24], "#ded7bf");
        this.ball(g, [0.2, 0.2, 0.2], [0, 2.18, 0.06], "#675345");
      }
      g.scale.setScalar(scale);
    }
    return g;
  }
  appliance(type) {
    const g = new T.Group();
    if (type === "vacuum") {
      this.ball(g, [0.45, 0.3, 0.5], [0, 0.35, 0], "#c8a66a");
      this.cyl(g, 0.16, 0.16, 0.65, [0, 0.7, -0.3], "#576d64");
      this.box(g, [0.7, 0.1, 0.22], [0, 0.18, -0.55], "#7c9282");
    } else if (type === "toaster") {
      this.box(g, [0.8, 0.55, 0.5], [0, 0.5, 0], "#b6c7b6");
      for (const x of [-0.2, 0.2])
        this.box(g, [0.06, 0.02, 0.35], [x, 0.79, 0], "#334b42");
      for (const x of [-0.25, 0.25])
        this.box(g, [0.12, 0.35, 0.12], [x, 0.15, 0], "#748678");
    } else {
      this.box(g, [1.15, 1.1, 1], [0, 0.6, 0], "#c7d1c1");
      const m = this.cyl(g, 0.38, 0.38, 0.1, [0, 0.55, -0.54], "#405c56");
      m.rotation.x = Math.PI / 2;
      this.ball(g, [0.28, 0.28, 0.04], [0, 0.55, -0.61], "#8db6b0");
    }
    for (const x of [-0.15, 0.15])
      this.ball(
        g,
        [0.06, 0.045, 0.025],
        [x, type === "washer" ? 1 : 0.55, -(type === "washer" ? 0.56 : 0.28)],
        "#d67c4a",
      );
    return g;
  }
  refrigerator() {
    const g = new T.Group();
    this.box(g, [1.8, 2.8, 1.4], [0, 1.4, 0], "#cdd7ca");
    const door = new T.Group();
    door.position.set(-0.9, 0, 0.72);
    g.add(door);
    this.box(door, [1.8, 1.95, 0.1], [0.9, 1.06, 0], "#dde2d2");
    this.box(door, [0.12, 0.7, 0.16], [1.5, 1.4, 0.1], "#708d81");
    this.box(door, [0.6, 0.45, 0.06], [0.9, 1.9, 0.09], "#355d58");
    this.text(door, "FR1DG3", [0.9, 1.9, 0.13], 0.16, "#cfe2c9");
    this.box(g, [1.8, 0.7, 0.13], [0, 2.45, 0.75], "#b9c8b9");
    for (let y = 0.4; y < 2; y += 0.2)
      this.box(g, [1.4, 0.04, 0.05], [0, y, 0.75], "#557266");
    g.userData.door = door;
    return g;
  }
  update(state, id, dt, yaw, pitch, first, clock) {
    this.state = state;
    this.id = id;
    if (state) this.build(state.map);
    const g = this.world;
    if (this.preview) this.preview.visible = !state;
    if (state) {
      const live = new Set();
      for (const o of state.props) {
        live.add(o.id);
        let m = this.items.get(o.id);
        if (!m) {
          m = this.object(o.type);
          g.add(m);
          this.items.set(o.id, m);
          m.position.set(o.x, o.y, o.z);
        }
        m.position.lerp(v(o.x, o.y, o.z), 1 - Math.exp(-24 * dt));
        m.quaternion.slerp(new T.Quaternion(...o.q), 1 - Math.exp(-24 * dt));
      }
      for (const [key, m] of this.items)
        if (!live.has(key)) {
          g.remove(m);
          this.clear(m);
          this.items.delete(key);
        }
      const ids = new Set(state.players.map((p) => p.id));
      for (const [key, m] of this.actors)
        if (!ids.has(key)) {
          g.remove(m);
          this.clear(m);
          this.actors.delete(key);
        }
      for (const p of state.players) {
        let m = this.actors.get(p.id);
        if (m && m.userData.character !== p.character) {
          g.remove(m);
          this.clear(m);
          this.actors.delete(p.id);
          m = null;
        }
        if (!m) {
          m = this.character(p.character);
          m.userData.character = p.character;
          m.position.set(p.x, 0, p.z);
          g.add(m);
          this.actors.set(p.id, m);
        }
        m.visible = p.alive && !(p.id === id && first);
        m.position.lerp(v(p.x, p.y - 0.42, p.z), 1 - Math.exp(-20 * dt));
        m.rotation.y = p.yaw;
        const rag = p.ragdoll > state.time;
        m.rotation.z = rag ? Math.sin(clock * 9) * 0.9 : 0;
        m.rotation.x = rag ? 1.1 : 0;
        const walking =
          Math.hypot(m.position.x - p.x, m.position.z - p.z) > 0.015;
        const limbs = m.userData.limbs;
        for (let j = 0; j < limbs.length; j++)
          limbs[j].rotation.x = rag
            ? Math.sin(clock * 12 + j) * 1.4
            : p.held && j < 2
              ? -1.1
              : walking
                ? Math.sin(clock * 10 + (j % 2) * Math.PI) * 0.5
                : 0;
        if (p.crouch) m.scale.y = p.character === "kid" ? 0.5 : 0.65;
        else m.scale.y = p.character === "kid" ? 0.78 : 1;
      }
      const rids = new Set();
      for (const r of state.ragdolls || []) {
        rids.add(r.id);
        let corpse = this.corpses.get(r.id);
        if (!corpse) {
          corpse = new T.Group();
          const col =
            CHARACTERS.find((c) => c.id === r.character)?.color || "#d6ad83";
          for (const [size, i] of [
            [[0.55, 0.65, 0.35], 0],
            [[0.42, 0.42, 0.4], 1],
            [[0.18, 0.65, 0.18], 2],
            [[0.18, 0.65, 0.18], 3],
            [[0.23, 0.65, 0.23], 4],
            [[0.23, 0.65, 0.23], 5],
          ])
            this.box(corpse, size, [0, 0, 0], i === 1 ? "#d6ad83" : col);
          g.add(corpse);
          this.corpses.set(r.id, corpse);
        }
        r.parts.forEach((p, i) => {
          corpse.children[i].position.set(p.x, p.y, p.z);
          corpse.children[i].quaternion.set(...p.q);
        });
      }
      for (const [key, m] of this.corpses)
        if (!rids.has(key)) {
          g.remove(m);
          this.clear(m);
          this.corpses.delete(key);
        }
      const eids = new Set();
      for (const e of state.enemies) {
        eids.add(e.id);
        let m = this.enemies.get(e.id);
        if (!m) {
          m = this.appliance(e.type);
          g.add(m);
          this.enemies.set(e.id, m);
        }
        m.position.lerp(v(e.x, e.y - 0.5, e.z), 1 - Math.exp(-15 * dt));
        const p = state.players.find((p) => p.id === id);
        if (p) m.rotation.y = Math.atan2(-(p.x - e.x), -(p.z - e.z));
        m.rotation.z = Math.sin(clock * 8) * 0.05;
      }
      for (const [key, m] of this.enemies)
        if (!eids.has(key)) {
          g.remove(m);
          this.clear(m);
          this.enemies.delete(key);
        }
      if (state.boss) {
        if (!this.bossModel) {
          this.bossModel = this.refrigerator();
          g.add(this.bossModel);
        }
        this.bossModel.position.set(state.boss.x, 0, state.boss.z);
        this.bossModel.userData.door.rotation.y = T.MathUtils.damp(
          this.bossModel.userData.door.rotation.y,
          state.boss.open ? -1.8 : 0,
          5,
          dt,
        );
      } else if (this.bossModel) {
        g.remove(this.bossModel);
        this.clear(this.bossModel);
        this.bossModel = null;
      }
      if (state.phase === "sudden") {
        if (!this.dangerRing) {
          this.dangerRing = new T.Mesh(
            new T.RingGeometry(0.98, 1, 80),
            new T.MeshBasicMaterial({
              color: "#ca683d",
              side: T.DoubleSide,
              transparent: true,
              opacity: 0.6,
            }),
          );
          this.dangerRing.rotation.x = -Math.PI / 2;
          this.dangerRing.position.y = 0.04;
          g.add(this.dangerRing);
        }
        const safe = Math.max(
          2.5,
          9 - Math.max(0, state.time - state.suddenAt - 8) * 0.15,
        );
        this.dangerRing.scale.setScalar(safe);
        if (!this.momModel) {
          this.momModel = this.character("dad", true);
          g.add(this.momModel);
        }
        const m = this.momModel;
        m.position.lerp(v(state.mom.x, 0, state.mom.z), 1 - Math.exp(-15 * dt));
        const target = state.players.find((p) => p.id === state.mom.target);
        if (target)
          m.rotation.y = Math.atan2(
            -(target.x - state.mom.x),
            -(target.z - state.mom.z),
          );
        m.userData.limbs.forEach(
          (l, i) =>
            (l.rotation.x = Math.sin(clock * 8 + (i % 2) * Math.PI) * 0.5),
        );
      } else if (this.momModel) {
        if (this.dangerRing) {
          g.remove(this.dangerRing);
          this.dangerRing.geometry.dispose();
          this.dangerRing.material.dispose();
          this.dangerRing = null;
        }
        g.remove(this.momModel);
        this.clear(this.momModel);
        this.momModel = null;
      }
      const puddleKey = JSON.stringify(
        state.puddles.map((p) => [p.x, p.z, p.r]),
      );
      if (puddleKey !== this.puddleKey) {
        this.puddleKey = puddleKey;
        this.clear(this.puddles);
        for (const p of state.puddles) {
          const m = new T.Mesh(
            new T.CircleGeometry(p.r, 32),
            new T.MeshStandardMaterial({
              color: state.map === 2 ? "#8c9b72" : "#a3c8c7",
              transparent: true,
              opacity: 0.65,
              roughness: 0.12,
            }),
          );
          m.rotation.x = -Math.PI / 2;
          m.position.set(p.x, 0.012, p.z);
          this.puddles.add(m);
        }
      }
      const self = state.players.find((p) => p.id === id);
      const p = self?.alive ? self : state.players.find((p) => p.alive) || self;
      if (p) {
        const pos = this.actors.get(p.id)?.position || v(p.x, 0, p.z),
          eye = pos
            .clone()
            .add(
              v(0, p.crouch ? 0.8 : p.character === "roomba" ? 0.8 : 1.6, 0),
            );
        if (first && p.alive && p.id === id) {
          this.camera.position.copy(eye);
          this.camera.rotation.set(pitch, yaw, 0);
        } else {
          const distance = p.ragdoll > state.time ? 5 : 4.5,
            dir = v(
              Math.sin(yaw) * Math.cos(pitch),
              0.25 - Math.sin(pitch) * 0.7,
              Math.cos(yaw) * Math.cos(pitch),
            ),
            desired = eye.clone().addScaledVector(dir, distance);
          desired.x = T.MathUtils.clamp(desired.x, -8.1, 8.1);
          desired.z = T.MathUtils.clamp(desired.z, -8.1, 8.1);
          desired.y = Math.max(0.3, desired.y);
          this.camera.position.lerp(desired, 1 - Math.exp(-14 * dt));
          this.camera.lookAt(
            eye
              .clone()
              .add(
                v(
                  -Math.sin(yaw),
                  Math.sin(pitch),
                  -Math.cos(yaw),
                ).multiplyScalar(2),
              ),
          );
        }
        this.camera.fov = T.MathUtils.damp(
          this.camera.fov,
          first ? 75 : 62,
          5,
          dt,
        );
        this.camera.updateProjectionMatrix();
      }
    } else {
      const t = clock * 0.035;
      this.camera.position.set(18 + Math.sin(t) * 2, 16, 22);
      this.camera.lookAt(-1, 0, 0);
      this.camera.fov = 45;
      this.camera.updateProjectionMatrix();
    }
    for (const e of this.effects) {
      e.life -= dt;
      e.mesh.position.addScaledVector(e.velocity, dt);
      e.velocity.y -= 10 * dt;
      e.mesh.rotation.x += dt * 3;
      e.mesh.rotation.z += dt * 2;
      e.mesh.scale.setScalar(Math.min(1, e.life * 3));
    }
    this.effects = this.effects.filter((e) => {
      if (e.life > 0) return true;
      this.scene.remove(e.mesh);
      e.mesh.geometry.dispose();
      e.mesh.material.dispose();
      return false;
    });
    this.renderer.render(this.scene, this.camera);
  }
  event(e) {
    if (e.type === "trap") {
      this.event({
        type: "break",
        x: e.index ? 6 : -6,
        y: 1,
        z: 6,
        color: e.map === 1 ? "#d8b27b" : "#88bec4",
      });
      return;
    }
    if (!["break", "hit", "throw", "shield"].includes(e.type)) return;
    for (let j = 0; j < (e.type === "break" ? 16 : 6); j++) {
      if (this.effects.length > 160) break;
      const mesh = new T.Mesh(
        new T.BoxGeometry(0.08 + Math.random() * 0.1, 0.1, 0.12),
        mat(e.color || "#dcaa6c"),
      );
      mesh.position.set(e.x || 0, e.y || 1, e.z || 0);
      this.scene.add(mesh);
      this.effects.push({
        mesh,
        life: 0.7 + Math.random() * 0.8,
        velocity: v(
          (Math.random() - 0.5) * 5,
          Math.random() * 5,
          (Math.random() - 0.5) * 5,
        ),
      });
    }
  }
}
