(function (root) {
  "use strict";
  const T = root.GridThree,
    C = root.GridDefense.CELL,
    DEF = root.GridDefense.DEF,
    EN = root.GridDefense.ENEMIES;
  let renderer,
    canvas,
    scene,
    terrain,
    dynamic,
    sun,
    key = null,
    towerCount = 0,
    renderWidth = 0,
    renderHeight = 0,
    cameras = [],
    weaponScenes = [],
    models = new Map(),
    enemies = new Map(),
    devices = new Map(),
    traps = new Map(),
    shots = new Map(),
    extras = new Map(),
    workers = [];
  const mats = new Map(),
    protos = new Map(),
    geos = new Map();
  function mat(color, glow = false, alpha = 1) {
    const key = color + glow + alpha;
    if (!mats.has(key))
      mats.set(
        key,
        new T.MeshStandardMaterial({
          color,
          roughness: glow ? 0.35 : 0.78,
          metalness: glow ? 0.35 : 0.16,
          emissive: glow ? color : 0,
          emissiveIntensity: glow ? 0.5 : 0,
          transparent: alpha < 1,
          opacity: alpha,
        }),
      );
    return mats.get(key);
  }
  function geo(type) {
    if (!geos.has(type))
      geos.set(
        type,
        type === "box"
          ? new T.BoxGeometry(1, 1, 1)
          : type === "ball"
            ? new T.SphereGeometry(0.5, 10, 7)
            : type === "cyl"
              ? new T.CylinderGeometry(0.5, 0.5, 1, 12)
              : type === "cone"
                ? new T.ConeGeometry(0.5, 1, 10)
                : new T.TorusGeometry(0.5, 0.08, 6, 20),
      );
    return geos.get(type);
  }
  function shape(
    g,
    type,
    x,
    y,
    z,
    sx,
    sy,
    sz,
    color,
    rot = 0,
    glow = false,
    alpha = 1,
  ) {
    const m = new T.Mesh(geo(type), mat(color, glow, alpha));
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.rotation.z = rot;
    m.castShadow = alpha === 1;
    m.receiveShadow = true;
    g.add(m);
    return m;
  }
  const box = (g, x, y, z, w, h, d, c) => shape(g, "box", x, y, z, w, h, d, c),
    ball = (g, x, y, z, w, h, d, c) => shape(g, "ball", x, y, z, w, h, d, c),
    cyl = (g, x, y, z, w, h, d, c, r = 0) =>
      shape(g, "cyl", x, y, z, w, h, d, c, r);
  function merge(g) {
    g.updateMatrixWorld(true);
    const batches = new Map();
    g.traverse((o) => {
      if (o.isMesh) {
        const a = batches.get(o.material) || [];
        a.push(o.geometry.clone().applyMatrix4(o.matrixWorld));
        batches.set(o.material, a);
      }
    });
    const result = new T.Group();
    for (const [material, list] of batches) {
      const geometry = root.GridMergeGeometry(list, false);
      list.forEach((g) => g.dispose());
      if (!geometry) continue;
      const m = new T.Mesh(geometry, material);
      m.castShadow = !material.transparent;
      m.receiveShadow = true;
      result.add(m);
    }
    return result;
  }
  function tower(kind, level) {
    const cache = "t:" + kind + level;
    if (protos.has(cache)) return protos.get(cache).clone();
    const g = new T.Group(),
      d = DEF[kind],
      color = d.color,
      elite = level >= 3;
    box(g, 0, 0.12, 0, 0.82, 0.24, 0.78, "#3b5255");
    for (const z of [-0.32, 0.32])
      box(g, 0, 0.28, z, 0.7, 0.14, 0.12, "#647a74");
    if (kind === "farm") {
      box(g, 0, 0.4, 0, 0.72, 0.4, 0.65, "#a18a62");
      shape(g, "cone", 0, 0.86, 0, 1, 0.45, 0.9, "#455f4b");
      for (let i = 0; i < 6; i++)
        ball(
          g,
          ((i % 3) - 0.9) * 0.22,
          0.33,
          (Math.floor(i / 3) - 0.5) * 0.35,
          0.16,
          0.18,
          0.18,
          "#88a565",
        );
    } else if (kind === "reaper") {
      shape(g, "cone", 0, 0.8, 0, 0.75, 1.35, 0.7, "#202936");
      ball(g, 0, 1.45, 0, 0.53, 0.65, 0.5, "#29303e");
      ball(g, 0.17, 1.44, 0, 0.27, 0.4, 0.35, "#d5d2ba");
      for (const z of [-0.1, 0.1])
        ball(g, 0.3, 1.5, z, 0.07, 0.08, 0.07, "#7fcfc4");
      for (const z of [-0.34, 0.34]) {
        shape(g, "cone", 0, 1.12, z, 0.2, 0.32, 0.2, "#b4bda6");
        box(g, 0.22, 0.96, z, 0.38, 0.16, 0.15, "#596369");
      }
      cyl(g, 0.48, 1.02, 0.25, 0.07, 1.7, 0.07, "#706251", -0.18);
      const curve = new T.QuadraticBezierCurve3(
        new T.Vector3(0.48, 1.8, 0.25),
        new T.Vector3(1.12, 1.9, 0.25),
        new T.Vector3(1.08, 1.15, 0.25),
      );
      const blade = new T.Mesh(
        new T.TubeGeometry(curve, 12, 0.045, 5, false),
        mat("#d1ddd1"),
      );
      g.add(blade);
    } else if (kind === "magician") {
      cyl(g, 0, 0.75, 0, 0.54, 1, 0.54, "#30334b");
      cyl(g, 0, 1.32, 0, 0.9, 0.1, 0.9, "#1d2538");
      cyl(g, 0, 1.5, 0, 0.5, 0.4, 0.5, "#222b42");
      cyl(g, 0, 1.36, 0, 0.53, 0.08, 0.53, "#a17bb5");
      cyl(g, 0.4, 0.9, 0.25, 0.06, 1.15, 0.06, "#d3c2a7");
      ball(g, 0.4, 1.5, 0.25, 0.14, 0.16, 0.14, "#bca6ed");
    } else if (kind === "chronologist") {
      box(g, 0, 0.9, 0, 0.55, 1.4, 0.6, "#82734e");
      box(g, 0.285, 1.12, 0, 0.03, 0.57, 0.57, "#d8d4b7");
      for (const z of [-0.18, 0.18])
        ball(g, 0.31, 1.12, z, 0.035, 0.035, 0.035, "#314d56");
      box(g, 0.31, 1.23, 0, 0.03, 0.2, 0.025, "#334e56");
      box(g, 0.31, 1.12, 0.08, 0.03, 0.025, 0.18, "#334e56");
    } else if (kind === "warden") {
      box(g, 0, 0.5, 0, 0.85, 0.6, 0.75, "#59766a");
      box(g, 0.44, 0.48, 0, 0.04, 0.4, 0.55, "#1d3541");
      box(g, 0, 0.88, 0, 0.55, 0.18, 0.5, color);
      cyl(g, -0.25, 1.25, -0.22, 0.04, 0.8, 0.04, "#b8c6ad");
      ball(g, -0.25, 1.65, -0.22, 0.1, 0.1, 0.1, "#eccb7e");
    } else if (kind === "drone") {
      box(g, 0, 0.35, 0, 0.95, 0.2, 0.95, "#a2b6a6");
      box(g, 0, 0.47, 0, 0.83, 0.04, 0.83, "#435e65");
      box(g, 0, 0.51, 0, 0.5, 0.02, 0.08, "#e0cf97");
      box(g, 0, 0.51, 0, 0.08, 0.02, 0.5, "#e0cf97");
    } else if (kind === "mortar") {
      cyl(g, 0, 0.34, 0, 0.6, 0.12, 0.6, "#667a73");
      const tube = cyl(g, 0.1, 0.77, 0, 0.34, 0.92, 0.34, "#788b81", -0.6);
      cyl(g, 0.35, 1.12, 0, 0.37, 0.12, 0.37, "#233b43", -0.6);
      for (const z of [-0.28, 0.28])
        box(g, 0.17, 0.44, z, 0.6, 0.08, 0.08, "#485c63");
    } else if (kind === "tesla" || kind === "prism") {
      cyl(g, 0, 0.8, 0, 0.32, 1.1, 0.32, "#637a7a");
      for (let i = 0; i < 3; i++)
        cyl(g, 0, 0.6 + i * 0.25, 0, 0.6, 0.09, 0.6, color);
      shape(
        g,
        kind === "prism" ? "cone" : "ball",
        0,
        1.44,
        0,
        0.5,
        0.65,
        0.5,
        color,
        0,
        true,
      );
    } else {
      cyl(g, 0, 0.7, 0, 0.55, 0.75, 0.55, "#647c78");
      box(g, 0.12, 1.02, 0, 0.5, 0.3, 0.37, color);
      const length = kind === "sniper" ? 1.05 : kind === "cannon" ? 0.7 : 0.58;
      const width = kind === "cannon" ? 0.25 : 0.11;
      cyl(
        g,
        0.3 + length * 0.5,
        1.05,
        0,
        width,
        length,
        width,
        "#344a54",
        Math.PI / 2,
      );
      cyl(
        g,
        0.3 + length,
        1.05,
        0,
        width * 1.25,
        0.09,
        width * 1.25,
        "#acb8aa",
        Math.PI / 2,
      );
      if (kind === "sniper") {
        cyl(g, 0.3, 1.3, 0, 0.16, 0.4, 0.16, "#273f4a", Math.PI / 2);
        ball(g, 0.51, 1.3, 0, 0.03, 0.12, 0.12, "#8cb8be");
      }
      if (kind === "flame" || kind === "freezer")
        for (const z of [-0.29, 0.29])
          cyl(
            g,
            -0.15,
            0.8,
            z,
            0.22,
            0.8,
            0.22,
            kind === "flame" ? "#c3a05e" : "#8bc4cc",
          );
      if (kind === "ranger") {
        for (const z of [-0.38, 0.38])
          box(g, 0.58, 1.05, z, 0.12, 0.08, 0.52, "#9fba9e");
        box(g, 0.58, 1.05, 0, 0.09, 0.06, 0.83, "#ced4b6");
        box(g, 0.1, 0.97, -0.3, 0.5, 0.1, 0.14, "#617852");
      }
      if (kind === "driller") {
        shape(
          g,
          "cone",
          0.62,
          0.85,
          0,
          0.42,
          0.85,
          0.42,
          "#bdc9c0",
          -Math.PI / 2,
        );
        for (let i = 0; i < 4; i++)
          cyl(
            g,
            0.35 + i * 0.13,
            0.85,
            0,
            0.28 - i * 0.05,
            0.035,
            0.28 - i * 0.05,
            "#566d6b",
            Math.PI / 2,
          );
      }
    }
    if (elite)
      for (const z of [-0.35, 0.35])
        box(g, -0.2, 0.43, z, 0.3, 0.2, 0.12, color);
    const proto = merge(g);
    protos.set(cache, proto);
    return proto.clone();
  }
  function enemy(kind) {
    const key = "e:" + kind;
    if (protos.has(key)) return protos.get(key).clone();
    const g = new T.Group(),
      d = EN[kind],
      big = kind === "boss",
      s = big ? 1.7 : kind === "bulwark" ? 1.25 : 1;
    box(g, 0, 0.46, 0, 0.8 * s, 0.48 * s, 0.58 * s, d.color);
    box(g, 0.25 * s, 0.8 * s, 0, 0.45 * s, 0.27 * s, 0.4 * s, "#435d65");
    for (const z of [-0.32, 0.32]) {
      box(g, 0, 0.25, z * s, 0.9 * s, 0.3 * s, 0.13 * s, "#293c44");
      for (let i = 0; i < 3; i++)
        cyl(
          g,
          (-0.3 + i * 0.3) * s,
          0.24,
          z * s,
          0.2 * s,
          0.15 * s,
          0.2 * s,
          "#6b7972",
          Math.PI / 2,
        );
    }
    box(
      g,
      0.5 * s,
      0.52 * s,
      0,
      0.05,
      0.16 * s,
      0.35 * s,
      kind === "boss" ? "#ea8f70" : "#b9d8b8",
    );
    if (d.air || kind === "air") {
      box(g, 0, 0.5, 0, 0.5, 0.2, 1.6, "#849d99");
      for (const z of [-0.7, 0.7])
        cyl(g, 0, 0.45, z, 0.3, 0.3, 0.3, "#3f5961", Math.PI / 2);
    }
    if (kind === "brood")
      for (let i = 0; i < 3; i++)
        ball(g, -0.2 + i * 0.2, 0.87, 0, 0.16, 0.2, 0.24, "#c7b69c");
    if (big) {
      box(g, -0.2, 1.25, 0, 0.9, 0.3, 0.8, "#637774");
      for (const z of [-0.5, 0.5])
        shape(g, "cone", 0, 1.5, z, 0.2, 0.55, 0.2, "#c7b79a");
    }
    const p = merge(g);
    protos.set(key, p);
    return p.clone();
  }
  function animal(type) {
    const key = "a:" + type;
    if (protos.has(key)) return protos.get(key).clone();
    const g = new T.Group(),
      rabbit = type === "rabbit",
      scale = rabbit ? 2.2 : 1,
      coat =
        {
          wolf: "#a6ada0",
          boar: "#8d806b",
          bear: "#735f50",
          stag: "#bca078",
          fox: "#d18c54",
          rabbit: "#f1eee1",
        }[type] || "#a1b297";
    ball(g, 0, 0.5, 0, 0.8, 0.46, 0.43, coat);
    ball(g, 0.4, 0.65, 0, 0.38, 0.36, 0.32, coat);
    for (const x of [-0.25, 0.25])
      for (const z of [-0.18, 0.18]) cyl(g, x, 0.25, z, 0.12, 0.45, 0.12, coat);
    ball(g, -0.45, 0.55, 0, 0.36, 0.14, 0.14, coat);
    for (const z of [-0.13, 0.13]) {
      shape(g, "cone", 0.36, 0.9, z, 0.12, rabbit ? 0.65 : 0.25, 0.1, coat);
      ball(g, 0.56, 0.73, z, 0.06, 0.04, 0.04, "#393b35");
    }
    if (type === "stag")
      for (const z of [-0.18, 0.18]) {
        box(g, 0.3, 1, z, 0.07, 0.5, 0.07, "#d0c0a0");
        box(g, 0.2, 1.2, z, 0.35, 0.05, 0.05, "#d0c0a0");
      }
    const p = merge(g);
    p.scale.setScalar(scale);
    protos.set(key, p);
    return p.clone();
  }
  function vehicle(type) {
    if (["wolf", "boar", "bear", "stag", "fox", "rabbit"].includes(type))
      return animal(type);
    if (type === "trooper") {
      const g = new T.Group();
      box(g, 0, 0.55, 0, 0.3, 0.45, 0.3, "#6e8d71");
      ball(g, 0, 0.93, 0, 0.3, 0.3, 0.3, "#acb99b");
      for (const z of [-0.09, 0.09])
        box(g, 0, 0.2, z, 0.12, 0.4, 0.12, "#344e48");
      box(g, 0.24, 0.6, 0, 0.5, 0.07, 0.07, "#273f48");
      return merge(g);
    }
    return enemy(type === "tank" ? "bulwark" : "crawler");
  }
  function sync(pool, list, create, update) {
    const ids = new Set();
    for (const data of list) {
      ids.add(data.id);
      let model = pool.get(data.id);
      if (!model) {
        model = create(data);
        pool.set(data.id, model);
        dynamic.add(model);
      }
      update(model, data);
    }
    for (const [id, m] of pool)
      if (!ids.has(id)) {
        dynamic.remove(m);
        pool.delete(id);
      }
  }
  function groundMaterial(color) {
    const name = "ground" + color;
    if (mats.has(name)) return mats.get(name);
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const x = c.getContext("2d");
    x.fillStyle = "#deded3";
    x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      const a = (i * 61) % 256,
        b = (i * 97) % 256,
        v = 170 + ((i * 13) % 60);
      x.fillStyle = "rgba(" + v + "," + v + "," + (v - 8) + ",.26)";
      x.fillRect(a, b, 1 + (i % 3), 1 + (i % 2));
    }
    const tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(12, 12);
    tex.colorSpace = T.SRGBColorSpace;
    const m = mat(color).clone();
    m.map = tex;
    mats.set(name, m);
    return m;
  }
  function build(g) {
    key = g;
    towerCount = g.towers.length;
    terrain.traverse((o) => {
      if (o.isMesh) o.geometry.dispose();
    });
    terrain.clear();
    dynamic.clear();
    models.clear();
    enemies.clear();
    devices.clear();
    traps.clear();
    shots.clear();
    extras.clear();
    workers = [];
    const map = g.arena,
      w = map.cols,
      h = map.rows,
      colors =
        map.theme === "snow"
          ? ["#7f9793", "#a7ada0"]
          : map.theme === "quarry"
            ? ["#8c846b", "#a79c7a"]
            : ["#486448", "#9a9676"];
    const raw = new T.Group();
    box(raw, w / 2, -0.18, h / 2, w, 0.3, h, colors[0]).material =
      groundMaterial(colors[0]);
    for (const str of map.roads) {
      const [x, z] = str.split(",").map(Number);
      box(raw, x + 0.5, 0.015, z + 0.5, 1.02, 0.07, 1.02, colors[1]);
      if ((x + z) % 3 === 0)
        box(raw, x + 0.5, 0.058, z + 0.5, 0.1, 0.008, 0.3, "#c6bb93");
    }
    for (const water of map.water) {
      box(
        raw,
        water.c + water.w / 2,
        -0.02,
        water.r + water.h / 2,
        water.w,
        0.08,
        water.h,
        "#4c8993",
      );
    }
    for (const z of [0, h]) box(raw, w / 2, 0.35, z, w, 0.7, 0.18, "#60736a");
    for (const x of [0, w]) box(raw, x, 0.35, h / 2, 0.18, 0.7, h, "#60736a");
    let seed = g.seed || 1;
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    g._fpObstacles = [];
    for (let i = 0; i < Math.min(170, w * h * 0.11); i++) {
      const x = Math.floor(rand() * w) + 0.5,
        z = Math.floor(rand() * h) + 0.5;
      if (
        map.roads.has(Math.floor(x) + "," + Math.floor(z)) ||
        root.GridDefense.water(map, Math.floor(x), Math.floor(z)) ||
        g.towers.some((t) => Math.hypot(t.x / C - x, t.y / C - z) < 1.5) ||
        g.players.some(
          (p) => Math.hypot((p.fpX ?? p.x) / C - x, (p.fpY ?? p.y) / C - z) < 1,
        )
      )
        continue;
      const r = rand();
      if (r < 0.55) {
        cyl(raw, x, 0.75, z, 0.18, 1.5, 0.18, "#6e6553");
        shape(
          raw,
          "cone",
          x,
          1.85,
          z,
          1.2,
          1.7,
          1.2,
          map.theme === "snow" ? "#98aca3" : "#3c5943",
        );
        shape(raw, "cone", x, 2.55, z, 0.9, 1.2, 0.9, "#526e4b");
        g._fpObstacles.push({ x: x * C, y: z * C, r: C * 0.2 });
      } else if (r < 0.8) {
        shape(raw, "ball", x, 0.3, z, 0.8, 0.6, 0.7, "#87918a");
        g._fpObstacles.push({ x: x * C, y: z * C, r: C * 0.3 });
      } else {
        box(raw, x, 0.3, z, 0.6, 0.6, 0.6, "#9a8968");
        box(raw, x, 0.61, z, 0.64, 0.06, 0.64, "#b2a17d");
      }
    }
    const end = map.paths[0].cells.at(-1);
    box(raw, end.c + 0.5, 0.35, end.r + 0.5, 1.6, 0.7, 1.5, "#526d69");
    for (const z of [-0.6, 0.6])
      box(raw, end.c + 0.5, 1, end.r + 0.5 + z, 1.7, 1.2, 0.22, "#81928a");
    box(raw, end.c + 0.5, 1.8, end.r + 0.5, 0.3, 0.3, 1.4, "#bac5ac");
    terrain.add(merge(raw));
    const sky = document.createElement("canvas");
    sky.width = 8;
    sky.height = 256;
    const skyctx = sky.getContext("2d"),
      gradient = skyctx.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, "#6d91a2");
    gradient.addColorStop(0.7, "#b8c8c0");
    gradient.addColorStop(1, "#d8d7bc");
    skyctx.fillStyle = gradient;
    skyctx.fillRect(0, 0, 8, 256);
    scene.background = new T.CanvasTexture(sky);
    scene.background.colorSpace = T.SRGBColorSpace;
    scene.fog = new T.Fog("#b8c8c0", 18, 55);
    sun.position.set(w * 0.3, 25, h * 0.2);
    sun.target.position.set(w * 0.5, 0, h * 0.5);
    for (const p of g.players) {
      const m = vehicle("trooper");
      dynamic.add(m);
      workers.push(m);
    }
  }
  function init() {
    if (renderer) return true;
    try {
      canvas = document.createElement("canvas");
      canvas.id = "arena-3d";
      canvas.style.display = "none";
      const context = canvas.getContext("webgl2", {
        antialias: true,
        alpha: false,
      });
      if (!context) return false;
      renderer = new T.WebGLRenderer({
        canvas,
        context,
        antialias: true,
        powerPreference: "high-performance",
      });
      renderer.autoClear = false;
      renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, 1.25));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = T.PCFSoftShadowMap;
      renderer.shadowMap.autoUpdate = false;
      renderer.outputColorSpace = T.SRGBColorSpace;
      renderer.toneMapping = T.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
      document.body.append(canvas);
      scene = new T.Scene();
      terrain = new T.Group();
      dynamic = new T.Group();
      scene.add(terrain, dynamic);
      scene.add(new T.HemisphereLight("#d8e9ed", "#3c4a33", 2.3));
      sun = new T.DirectionalLight("#fff2ce", 3);
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      Object.assign(sun.shadow.camera, {
        left: -30,
        right: 30,
        top: 30,
        bottom: -30,
        near: 0.1,
        far: 100,
      });
      sun.shadow.bias = -0.001;
      scene.add(sun, sun.target);
      for (let i = 0; i < 2; i++) {
        const camera = new T.PerspectiveCamera(78, 1, 0.05, 75);
        cameras.push(camera);
        const view = new T.Scene();
        view.add(camera, new T.HemisphereLight("#e1eef0", "#606d62", 2.5));
        const light = new T.DirectionalLight("#fff4dd", 2);
        light.position.set(2, 3, 1);
        view.add(light);
        weaponScenes.push(view);
      }
      return true;
    } catch {
      return false;
    }
  }
  function visible(value) {
    if (canvas) canvas.style.display = value ? "block" : "none";
    const hud = document.getElementById("first-person-hud");
    if (hud) hud.hidden = !value;
  }
  function weapon(kind, level) {
    const g = new T.Group(),
      color = DEF[kind].color;
    if (kind === "reaper") {
      cyl(g, 0.1, 0, 0, 0.045, 1.4, 0.045, "#74664f", -0.2);
      shape(g, "cone", 0.4, 0.55, 0, 0.2, 0.7, 0.1, "#d6ded1", Math.PI / 2);
    } else if (kind === "magician" || kind === "chronologist") {
      cyl(g, 0, 0, 0, 0.05, 1, 0.05, "#9b8462", -0.2);
      ball(g, 0.1, 0.54, 0, 0.18, 0.2, 0.18, color);
    } else {
      box(g, 0, 0, 0, 0.4, 0.2, 0.2, color);
      cyl(
        g,
        0.4,
        0,
        0,
        kind === "cannon" ? 0.16 : 0.07,
        0.6,
        0.07,
        "#334b54",
        Math.PI / 2,
      );
      box(g, -0.15, -0.14, 0, 0.1, 0.24, 0.15, "#334b54");
      if (kind === "sniper")
        cyl(g, 0.03, 0.19, 0, 0.1, 0.35, 0.1, "#435e67", Math.PI / 2);
      if (kind === "ranger") box(g, 0.2, 0, 0, 0.07, 0.06, 0.75, "#abbda3");
    }
    for (const z of [-0.14, 0.14]) {
      cyl(g, -0.35, -0.18, z, 0.14, 0.5, 0.14, "#4d6769", -0.75);
      box(g, -0.16, -0.08, z, 0.17, 0.13, 0.14, "#9aab97");
      for (let i = 0; i < 3; i++)
        box(g, -0.08 + i * 0.035, -0.03, z, 0.025, 0.07, 0.1, "#b1bca8");
    }
    return merge(g);
  }
  function render(g, w, h, low, effects = []) {
    if (!init() || renderer.getContext().isContextLost()) return false;
    if (key !== g || towerCount !== g.towers.length) build(g);
    visible(true);
    if (renderWidth !== w || renderHeight !== h) {
      renderer.setSize(w, h, false);
      renderWidth = w;
      renderHeight = h;
    }
    renderer.shadowMap.enabled = !low;
    renderer.shadowMap.needsUpdate = !low;
    renderer.setScissorTest(true);
    sync(
      models,
      g.towers,
      (t) => {
        const m = tower(t.kind, t.level);
        m.userData.kind = t.kind;
        m.userData.level = t.level;
        return m;
      },
      (m, t) => {
        if (m.userData.level !== t.level) {
          dynamic.remove(m);
          models.delete(t.id);
          return;
        }
        m.position.set(t.x / C, 0, t.y / C);
        m.rotation.y = -t.angle;
        m.visible = !t.drillJourney;
      },
    );
    sync(
      enemies,
      g.enemies,
      (e) => {
        const m = enemy(e.kind);
        m.traverse((o) => {
          if (o.isMesh) {
            o.material = o.material.clone();
            o.userData.baseColor = o.material.color.clone();
            if (e.hidden) {
              o.material.transparent = true;
              o.material.opacity = 0.4;
              o.material.depthWrite = false;
              o.castShadow = false;
            }
          }
        });
        const cube = new T.Mesh(geo("box"), mat("#b6eff5", false, 0.3));
        cube.scale.set(
          e.kind === "boss" ? 2.1 : 1.1,
          e.kind === "boss" ? 2.3 : 1.3,
          e.kind === "boss" ? 1.8 : 1,
        );
        cube.position.y = 0.65;
        cube.visible = false;
        m.add(cube);
        m.userData.cube = cube;
        return m;
      },
      (m, e) => {
        let y = e.air ? 2.5 : 0,
          scale = 1;
        if (e.chasmPullUntil > g.time) {
          const f =
              (g.time - e.chasmGrabAt) / (e.chasmPullUntil - e.chasmGrabAt),
            heavy = e.kind === "boss" || e.miniboss,
            up = heavy ? 0.18 : 0.75;
          y +=
            f < 0.25
              ? (up * f) / 0.25
              : f < 0.7
                ? up + Math.sin(f * 45) * 0.04
                : up - ((f - 0.7) / 0.3) * (heavy ? up : up + 1.1);
          scale = heavy
            ? 1
            : f < 0.75
              ? 1
              : Math.max(0.06, 1 - ((f - 0.75) / 0.25) * 0.94);
        }
        m.position.set(e.x / C, y, e.y / C);
        m.rotation.y =
          -e.angle +
          (e.chasmPullUntil > g.time ? Math.sin(g.time * 25) * 0.06 : 0);
        m.scale.setScalar(scale);
        m.userData.cube.visible = e.iceCubeUntil > g.time;
        m.traverse((o) => {
          if (o.userData.baseColor) {
            const c = o.userData.baseColor;
            if (e.timeRewindUntil > g.time) {
              const k = c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
              o.material.color.setRGB(k, k, k);
            } else o.material.color.copy(c);
          }
        });
      },
    );
    sync(
      devices,
      g.devices.filter((d) => !(d.enterAt > g.time)),
      (d) => vehicle(d.vehicle || "jeep"),
      (m, d) => {
        m.position.set(d.x / C, 0.025, d.y / C);
        m.rotation.y = -d.angle;
      },
    );
    sync(
      traps,
      g.bearTraps || [],
      (d) => {
        const m = new T.Group();
        cyl(m, 0, 0.04, 0, 0.6, 0.08, 0.6, "#575e5b");
        for (const side of [-1, 1])
          for (let i = 0; i < 6; i++)
            shape(
              m,
              "cone",
              (i - 2.5) * 0.07,
              0.15,
              side * 0.18,
              0.07,
              0.2,
              0.07,
              "#bdc6b5",
            );
        return m;
      },
      (m, d) => {
        const f = Math.min(1, (g.time - d.start) / (d.landAt - d.start));
        m.position.set(
          (d.fromX + (d.x - d.fromX) * f) / C,
          Math.sin(f * Math.PI) * 2 + 0.05,
          (d.fromY + (d.y - d.fromY) * f) / C,
        );
        m.rotation.y = f * 4;
        m.scale.y = d.triggeredAt !== undefined ? 0.4 : 1;
      },
    );
    sync(
      shots,
      [...g.shots, ...g.bossShots.map((s) => ({ ...s, id: "boss" + s.id }))],
      (s) => {
        const m = new T.Mesh(
          geo(s.suit ? "box" : "ball"),
          mat(s.color || DEF[s.sourceKind || s.kind]?.color || "#ead9a8", true),
        );
        m.scale.set(s.suit ? 0.12 : 0.08, s.suit ? 0.18 : 0.08, 0.08);
        return m;
      },
      (m, s) => {
        const f = Math.min(1, Math.max(0, (g.time - s.born) / (s.at - s.born)));
        m.position.set(
          (s.fromX + (s.toX - s.fromX) * f) / C,
          1.1 * (1 - f) +
            (g.enemies.find((e) => e.id === s.target)?.air ? 2.8 : 0.55) * f +
            (s.lob || s.kind === "mortar" ? Math.sin(f * Math.PI) * 2 : 0),
          (s.fromY + (s.toY - s.fromY) * f) / C,
        );
        m.rotation.set(g.time * 7, 0, g.time * 4);
      },
    );
    const items = [];
    for (const e of effects)
      if (
        [
          "beam",
          "arc",
          "deadshot",
          "manualshot",
          "airstrike",
          "blast",
          "impact",
        ].includes(e.type)
      )
        items.push({
          id: "fx" + e.id,
          type: e.x2 !== undefined ? "beamfx" : "burstfx",
          e,
        });
    for (const s of g.bossShots)
      items.push({ id: "warn" + s.id, type: "warning", s });
    for (const t of g.towers) {
      if (t.magicHat && t.magicHat.until > g.time)
        items.push({ id: "hat" + t.id, type: "hat", t });
      if (t.kind === "drone")
        for (let i = 0; i < (t.level >= 6 ? 3 : t.level >= 3 ? 2 : 1); i++)
          items.push({ id: "drone" + t.id + i, type: "drone", t, i });
      if (t.kind === "flame" && t.streaming)
        items.push({ id: "fire" + t.id, type: "fire", t });
    }
    for (const c of g.chasms || [])
      if (g.time > c.openAt) items.push({ id: "void" + c.id, type: "void", c });
    sync(
      extras,
      items,
      (a) => {
        if (a.type === "beamfx" || a.type === "burstfx") {
          const m = new T.Mesh(
            geo(a.type === "beamfx" ? "cyl" : "ball"),
            mat(a.e.color || "#e9d5a2", true, 0.7),
          );
          m.castShadow = false;
          return m;
        }
        if (a.type === "warning") {
          const m = new T.Mesh(geo("ring"), mat("#df8877", true, 0.65));
          m.rotation.x = -Math.PI / 2;
          return m;
        }
        if (a.type === "hat") {
          const m = new T.Group();
          cyl(m, 0, 0.07, 0, 0.7, 0.1, 0.7, "#24283d");
          cyl(m, 0, 0.28, 0, 0.4, 0.4, 0.4, "#35304a");
          return m;
        }
        if (a.type === "drone") {
          const m = new T.Group();
          box(m, 0, 0, 0, 0.3, 0.1, 0.25, "#aebfaf");
          for (const x of [-0.28, 0.28])
            for (const z of [-0.28, 0.28]) {
              box(m, x / 2, 0, z / 2, 0.3, 0.035, 0.3, "#485d64");
              cyl(m, x, 0.04, z, 0.28, 0.015, 0.28, "#a9c0ba");
            }
          return m;
        }
        if (a.type === "fire") {
          const m = shape(
            new T.Group(),
            "cone",
            0,
            0,
            0,
            0.55,
            1,
            0.55,
            "#f4b565",
            0,
            true,
            0.45,
          );
          m.geometry = geo("cone");
          return m;
        }
        const m = new T.Group(),
          c = a.c;
        for (
          let p = Math.max(0, c.progress - c.half);
          p < c.progress + c.half;
          p += C * 0.3
        ) {
          const point = root.GridDefense.position(g.arena, c.lane, p);
          box(m, point.x / C, 0.06, point.y / C, 0.38, 0.08, 0.38, "#141221");
        }
        for (let i = 0; i < 5; i++) {
          const hand = new T.Group();
          box(hand, 0, 0.5, 0, 0.15, 1, 0.14, "#8e9b7b");
          ball(hand, 0, 1, 0, 0.25, 0.23, 0.13, "#b1baa0");
          for (let j = 0; j < 4; j++)
            box(hand, (j - 1.5) * 0.065, 1.18, 0, 0.04, 0.28, 0.045, "#c3c9ae");
          hand.name = "hand" + i;
          m.add(hand);
        }
        return m;
      },
      (m, a) => {
        if (a.type === "beamfx") {
          const e = a.e,
            start = new T.Vector3(e.x / C, 1.25, e.y / C),
            end = new T.Vector3(
              e.x2 / C,
              e.type === "manualshot"
                ? 1.35 +
                    (Math.tan(e.pitch || 0) *
                      Math.hypot(e.x2 - e.x, e.y2 - e.y)) /
                      C
                : 0.6,
              e.y2 / C,
            ),
            d = end.clone().sub(start);
          m.position.copy(start.add(end).multiplyScalar(0.5));
          m.quaternion.setFromUnitVectors(
            new T.Vector3(0, 1, 0),
            d.clone().normalize(),
          );
          m.scale.set(0.035, d.length(), 0.035);
        } else if (a.type === "burstfx") {
          m.position.set(a.e.x / C, 0.3, a.e.y / C);
          const f = Math.min(1, (performance.now() - a.e.born) / a.e.life);
          m.scale.setScalar((a.e.r ? a.e.r / C : 0.3) * (1 + f));
          m.visible = f < 0.85;
        } else if (a.type === "warning") {
          m.position.set(a.s.toX / C, 0.07, a.s.toY / C);
          m.scale.setScalar(((a.s.r || 30) / C) * 2);
        } else if (a.type === "hat") {
          const h = a.t.magicHat,
            f = Math.min(1, (g.time - h.start) / (h.landAt - h.start));
          m.position.set(
            (h.fromX + (h.x - h.fromX) * f) / C,
            0.25 + Math.sin(f * Math.PI) * 2,
            (h.fromY + (h.y - h.fromY) * f) / C,
          );
          m.rotation.z = f < 1 ? f * 6 : 0;
        } else if (a.type === "drone") {
          const o = root.GridDefense.droneOffset(g.time, a.t.level, a.i);
          m.position.set((a.t.x + o.x) / C, 2.2, (a.t.y + o.y) / C);
          m.rotation.y = g.time * 0.85;
        } else if (a.type === "fire") {
          const t = a.t,
            range = (t.streamRange || 80) / C;
          m.position.set(
            t.x / C + Math.cos(t.angle) * range * 0.5,
            1,
            t.y / C + Math.sin(t.angle) * range * 0.5,
          );
          m.scale.set(1, range, 1);
          m.rotation.set(0, -t.angle, Math.PI / 2);
        } else {
          for (let i = 0; i < 5; i++) {
            const hand = m.getObjectByName("hand" + i),
              grab = a.c.grabs[i];
            hand.visible = !!grab;
            if (grab) {
              const f = Math.min(
                1,
                (g.time - grab.start) / (grab.end - grab.start),
              );
              hand.position.set(
                grab.x / C,
                -0.7 + Math.min(1, f * 4) * 0.6,
                grab.y / C,
              );
              hand.rotation.z = Math.sin(g.time * 8 + i) * 0.15;
            }
          }
        }
      },
    );
    g.players.forEach((p, i) => {
      workers[i].position.set((p.fpX ?? p.x) / C, 0, (p.fpY ?? p.y) / C);
      workers[i].rotation.y = -(p.fpYaw || 0);
    });
    const hud = [];
    const count = g.count;
    for (let i = 0; i < count; i++) {
      const p = g.players[i],
        t = g.controlledTower(i),
        cam = cameras[i],
        vw = count === 2 ? w / 2 : w,
        vx = count === 2 ? (i * w) / 2 : 0;
      const x = t ? t.x : p.fpX,
        y = t ? t.y : p.fpY;
      cam.position.set(x / C, 1.35, y / C);
      cam.aspect = vw / h;
      cam.updateProjectionMatrix();
      cam.lookAt(
        x / C + Math.cos(p.fpYaw || 0) * Math.cos(p.fpPitch || 0),
        1.35 + Math.sin(p.fpPitch || 0),
        y / C + Math.sin(p.fpYaw || 0) * Math.cos(p.fpPitch || 0),
      );
      if (t && cam.userData.weaponKey !== t.kind + t.level) {
        if (cam.userData.weapon) cam.remove(cam.userData.weapon);
        const vm = weapon(t.kind, t.level);
        vm.position.set(0.25, -0.3, -0.65);
        vm.rotation.y = Math.PI / 2;
        vm.scale.setScalar(0.7);
        cam.add(vm);
        cam.userData.weapon = vm;
        cam.userData.weaponKey = t.kind + t.level;
      }
      if (cam.userData.weapon) {
        cam.userData.weapon.visible = !!t;
        if (t) {
          const vm = cam.userData.weapon,
            recoil = Math.max(0, (t.recoilUntil || 0) - g.time);
          vm.position.z = -0.65 + recoil * 0.4;
          vm.position.x = 0.25;
          vm.rotation.z = 0;
          const age = g.time - (t.swingStartAt ?? -10);
          if (t.kind === "reaper" && age >= 0 && age < 0.4) {
            const swing = Math.sin((age / 0.4) * Math.PI);
            vm.rotation.z = -swing * 0.65;
            vm.position.x += swing * 0.2;
          }
        }
      }
      cam.updateMatrixWorld(true);
      workers.forEach((m, j) => (m.visible = j !== i));
      const own = t && models.get(t.id);
      if (own) own.visible = false;
      renderer.setViewport(vx, 0, vw, h);
      renderer.setScissor(vx, 0, vw, h);
      renderer.setClearColor("#b8c8c0");
      renderer.clear();
      renderer.render(scene, cam);
      renderer.clearDepth();
      renderer.render(weaponScenes[i], cam);
      if (own) own.visible = true;
      const controls = i
        ? "ARROWS MOVE · HOME/END TURN · PGUP/PGDN LOOK · ENTER CONTROL · DELETE FIRE"
        : "WASD MOVE · IJKL LOOK · E CONTROL · SPACE FIRE · B BUILD";
      const near = !t && g.nearestTower(i),
        stats = t && g.stats(t),
        detail = t
          ? "LEVEL " +
            t.level +
            " · HIDDEN " +
            (stats.hidden ? "YES" : "LV " + DEF[t.kind].hiddenLevel) +
            " · AIR " +
            (stats.air
              ? "YES"
              : DEF[t.kind].airLevel
                ? "LV " + DEF[t.kind].airLevel
                : "GROUND ONLY") +
            (t.stunUntil > g.time ? " · DISRUPTED" : "")
          : near
            ? "NEARBY " +
              DEF[near.kind].name.toUpperCase() +
              " · R / RSHIFT UPGRADE"
            : "BUILD WITH " + (i ? "INSERT" : "B") + " · SELECT A LOADOUT SLOT";
      hud.push(
        '<div class="fp-pane" style="left:' +
          vx +
          "px;width:" +
          vw +
          'px"><div class="fp-crosshair">+</div><div class="fp-caption"><b>P' +
          (i + 1) +
          " · " +
          (t ? DEF[t.kind].name.toUpperCase() : "FIELD VIEW") +
          "</b><span>" +
          detail +
          "</span><span>" +
          controls +
          "</span><span>TAB MAP · " +
          (i ? "RSHIFT UPGRADE · / ABILITY" : "R UPGRADE · F ABILITY") +
          " · FIRE STARTS THE NEXT WAVE</span></div></div>",
      );
    }
    const el = document.getElementById("first-person-hud");
    if (el && el.innerHTML !== hud.join("")) el.innerHTML = hud.join("");
    return true;
  }
  root.GridFirstPerson = {
    init,
    render,
    visible,
    get canvas() {
      return canvas;
    },
    get cameras() {
      return cameras;
    },
  };
})(globalThis);
