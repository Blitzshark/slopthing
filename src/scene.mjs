import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone as cloneSkin } from "three/addons/utils/SkeletonUtils.js";
const W = globalThis.IslandWorld,
  D = globalThis.IslandData,
  F = globalThis.TideData;
const V = THREE.Vector3,
  clamp = W.clamp,
  mat = (color, roughness = 0.85) =>
    new THREE.MeshStandardMaterial({ color, roughness }),
  geo = {
    box: new THREE.BoxGeometry(1, 1, 1),
    sphere: new THREE.SphereGeometry(1, 12, 8),
    cylinder: new THREE.CylinderGeometry(1, 1, 1, 10),
    cone: new THREE.ConeGeometry(1, 1, 10),
  };
function mesh(g, m, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.scale.set(sx, sy, sz);
  o.castShadow = true;
  o.receiveShadow = true;
  return o;
}
function base64(s) {
  const text = atob(s),
    a = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) a[i] = text.charCodeAt(i);
  return a.buffer;
}
export class IslandScene {
  constructor(canvas, game, settings, onProgress = () => {}) {
    this.canvas = canvas;
    this.game = game;
    this.settings = settings;
    this.onProgress = onProgress;
    this.ready = false;
    this.time = 0;
    this.models = {};
    this.mixers = [];
    this.resourceObjects = new Map();
    this.buildObjects = new Map();
    this.lootObjects = new Map();
    this.animalObjects = new Map();
    this.npcObjects = new Map();
    this.projectileObjects = new Map();
    this.effects = [];
    this.vmTools = {};
    this.lastTool = "";
    this.vmKick = 0;
    this.ray = new THREE.Raycaster();
    this.solids = [];
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(
      Math.min(devicePixelRatio || 1, settings.quality === "low" ? 1 : 1.6),
    );
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = settings.quality !== "low";
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.shadowAt = -1;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#b6d4d5");
    this.scene.fog = new THREE.FogExp2("#b6d4d5", 0.005);
    this.camera = new THREE.PerspectiveCamera(65, 1, 0.04, 450);
    this.camera.rotation.order = "YXZ";
    this.hemi = new THREE.HemisphereLight("#d7e9ef", "#677956", 2.15);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight("#ffe9bb", 3.1);
    this.sun.position.set(-55, 95, 35);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    Object.assign(this.sun.shadow.camera, {
      left: -95,
      right: 95,
      top: 95,
      bottom: -95,
      near: 1,
      far: 230,
    });
    this.sun.shadow.bias = -0.0007;
    this.sun.shadow.normalBias = 0.06;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);
    this.lamp = new THREE.PointLight("#ffe4ae", 0, 16, 1.8);
    this.scene.add(this.lamp);
    this.vmScene = new THREE.Scene();
    this.vmCamera = new THREE.PerspectiveCamera(62, 1, 0.01, 5);
    this.vmScene.add(new THREE.HemisphereLight("#f4f4e7", "#5a7076", 2.6));
    const vl = new THREE.DirectionalLight("#fff0cc", 2.3);
    vl.position.set(-1, 3, 2);
    this.vmScene.add(vl);
    this.vmGroup = new THREE.Group();
    this.vmScene.add(this.vmGroup);
    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);
    this.makeTerrain();
    this.makeOcean();
    this.makeSky();
    this.makeMeadow();
    this.makePaths();
    this.makeBoat();
    this.makeGhost();
    this.pending = this.load();
  }
  async load() {
    const loader = new GLTFLoader(),
      entries = Object.entries(globalThis.ISLAND_MODELS || {});
    if (!entries.length)
      throw new Error("The bundled models are missing. Rebuild PLAY.html.");
    let done = 0;
    await Promise.all(
      entries.map(async ([id, s]) => {
        this.models[id] = await loader.parseAsync(base64(s), "");
        this.onProgress(++done / entries.length);
      }),
    );
    this.populate();
    this.makeViewmodels();
    this.ready = true;
    this.renderer.compile(this.scene, this.camera);
    this.renderer.compile(this.vmScene, this.vmCamera);
    return this;
  }
  instance(id, height = null, width = null) {
    const original = this.models[id];
    if (!original) return new THREE.Group();
    const obj = cloneSkin(original.scene);
    if (id === "rogue" || id === "barbarian")
      obj.traverse((q) => {
        if (/Crossbow|Knife|Throwable|Axe|Shield|Mug/.test(q.name))
          q.visible = false;
      });
    obj.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(obj),
      size = bounds.getSize(new V()),
      center = bounds.getCenter(new V());
    const scale = height
      ? height / Math.max(0.01, size.y)
      : width
        ? width / Math.max(0.01, size.x, size.z)
        : 1;
    obj.position.set(-center.x, -bounds.min.y, -center.z);
    const group = new THREE.Group();
    group.add(obj);
    group.scale.setScalar(scale);
    obj.traverse((q) => {
      if (q.isMesh) {
        q.castShadow = true;
        q.receiveShadow = true;
        if (q.material) {
          q.material.roughness = 1;
          q.material.metalness = 0;
        }
      }
    });
    group.userData.asset = id;
    return group;
  }
  character(id, height = 1.85) {
    const obj = this.instance(id, height),
      mixer = new THREE.AnimationMixer(obj),
      actions = {};
    for (const clip of this.models[id].animations)
      actions[clip.name] = mixer.clipAction(clip);
    actions.Idle?.play();
    return { obj, mixer, actions, current: "Idle" };
  }
  animateCharacter(c, name, dt) {
    if (!c) return;
    if (name !== c.current && c.actions[name]) {
      c.actions[c.current]?.fadeOut(0.18);
      c.actions[name].reset().fadeIn(0.18).play();
      c.current = name;
    }
    c.mixer.update(dt);
  }
  makeTerrain() {
    const size = 440,
      segments = 176,
      g = new THREE.PlaneGeometry(size, size, segments, segments);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position,
      colors = [];
    const sand = new THREE.Color("#d9cba3"),
      grass = new THREE.Color("#7f9f62"),
      rock = new THREE.Color("#89927c"),
      bottom = new THREE.Color("#648e8e");
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i),
        h = W.terrain(x, z);
      p.setY(i, h);
      let col;
      if (h < 0.1) col = bottom.clone().lerp(sand, clamp((h + 7) / 7, 0, 1));
      else if (h < 1.7) col = sand.clone().lerp(grass, W.smooth(0.8, 1.8, h));
      else col = grass.clone().lerp(rock, W.smooth(6.5, 10, h));
      const grain =
        (Math.sin(x * 2.8 + z * 7.1) + Math.cos(x * 8.7 - z * 2.1)) * 0.012;
      col.offsetHSL(0, 0, grain);
      colors.push(col.r, col.g, col.b);
    }
    g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    this.terrain = new THREE.Mesh(
      g,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }),
    );
    this.terrain.receiveShadow = true;
    this.worldGroup.add(this.terrain);
    this.solids.push(this.terrain);
  }
  makeOcean() {
    const N = 256,
      bytes = new Uint8Array(N * N * 4);
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const h = W.terrain(
          (x / (N - 1)) * 440 - 220,
          (y / (N - 1)) * 440 - 220,
        );
        const v = Math.round(clamp((W.water - h) / 13, 0, 1) * 255),
          i = (y * N + x) * 4;
        bytes[i] = bytes[i + 1] = bytes[i + 2] = v;
        bytes[i + 3] = 255;
      }
    const depth = new THREE.DataTexture(bytes, N, N);
    depth.magFilter = THREE.LinearFilter;
    depth.minFilter = THREE.LinearFilter;
    depth.needsUpdate = true;
    this.waterMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        time: { value: 0 },
        depthTex: { value: depth },
        eye: { value: new V() },
        night: { value: 0 },
      },
      vertexShader: `uniform float time; varying vec3 vWorld; varying vec3 vN;void main(){vec3 p=position;p.y+=sin(p.x*.12+time*.65)*.065+cos(p.z*.16-time*.55)*.045;vN=normalize(vec3(-cos(p.x*.12+time*.65)*.0078,1.,sin(p.z*.16-time*.55)*.0072));vWorld=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);}`,
      fragmentShader: `precision highp float; uniform float time;uniform sampler2D depthTex;uniform vec3 eye;uniform float night;varying vec3 vWorld;varying vec3 vN;void main(){vec2 uv=(vWorld.xz+220.)/440.;float d=texture2D(depthTex,clamp(uv,0.,1.)).r;vec3 shallow=vec3(.20,.60,.61),deep=vec3(.045,.25,.37);vec3 c=mix(shallow,deep,smoothstep(.03,.7,d));vec3 view=normalize(eye-vWorld);float fres=pow(1.-abs(dot(view,vN)),3.);c=mix(c,vec3(.63,.79,.78),fres*.52);float rip=sin(vWorld.x*.43+vWorld.z*.21+time*.8)+sin(vWorld.x*.15-vWorld.z*.41-time*.6);c+=smoothstep(1.85,2.,rip)*.035;float foam=(1.-smoothstep(.01,.1,d))*smoothstep(.67,.95,sin(d*95.-time*1.9));c=mix(c,vec3(.85,.88,.72),foam*.55);float sun=pow(max(0.,dot(reflect(-normalize(vec3(-.4,1.,.2)),vN),view)),64.);c+=sun*.3;c*=1.-night*.55;gl_FragColor=vec4(c,.68+fres*.22);}`,
    });
    const geometry = new THREE.PlaneGeometry(1100, 1100, 100, 100);
    geometry.rotateX(-Math.PI / 2);
    this.ocean = new THREE.Mesh(geometry, this.waterMaterial);
    this.ocean.position.y = W.water;
    this.scene.add(this.ocean);
  }
  makeSky() {
    const cloudMat = new THREE.MeshBasicMaterial({
      color: "#eef0da",
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    });
    for (let i = 0; i < 13; i++) {
      const g = new THREE.Group();
      for (let j = 0; j < 4; j++)
        g.add(
          mesh(
            geo.sphere,
            cloudMat,
            j * 4 - 6,
            Math.sin(j) * 1.1,
            0,
            5.3,
            1.8,
            2.7,
          ),
        );
      const a = (i * Math.PI * 2) / 13;
      g.position.set(Math.cos(a) * 160, 44 + (i % 4) * 4, Math.sin(a) * 160);
      this.scene.add(g);
    }
    this.sunOrb = mesh(
      geo.sphere,
      new THREE.MeshBasicMaterial({ color: "#fff1bd" }),
      -110,
      110,
      -140,
      7,
      7,
      7,
    );
    this.scene.add(this.sunOrb);
  }
  makeMeadow() {
    const grass = new THREE.InstancedMesh(
      new THREE.ConeGeometry(0.1, 0.45, 3),
      mat("#739657"),
      650,
    );
    const flowers = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(0.07, 0),
      mat("#ead3a0"),
      120,
    );
    const dummy = new THREE.Object3D(),
      r = W.rng(this.game.p.seed ^ 619);
    let n = 0,
      f = 0;
    for (let i = 0; i < 2500 && n < 650; i++) {
      const x = -82 + r() * 165,
        z = -80 + r() * 160,
        y = W.terrain(x, z);
      if (
        y < 1.2 ||
        W.towns.some((t) => Math.hypot(x - t.x, z - t.z) < 24) ||
        W.obstacle(this.game.world, x, z, 0.25)
      )
        continue;
      dummy.position.set(x, y + 0.18, z);
      dummy.rotation.set(0, r() * 6.28, (r() - 0.5) * 0.3);
      dummy.scale.setScalar(0.65 + r() * 0.7);
      dummy.updateMatrix();
      grass.setMatrixAt(n++, dummy.matrix);
      if (f < 120 && i % 3 === 0) {
        dummy.position.y = y + 0.3;
        dummy.updateMatrix();
        flowers.setMatrixAt(f++, dummy.matrix);
      }
    }
    grass.count = n;
    flowers.count = f;
    this.worldGroup.add(grass, flowers);
    const g = new THREE.BufferGeometry(),
      coords = new Float32Array(180 * 6);
    for (let i = 0; i < 180; i++) {
      const x = (r() - 0.5) * 42,
        y = r() * 24,
        z = (r() - 0.5) * 42;
      coords.set([x, y, z, x - 0.18, y - 1.1, z + 0.12], i * 6);
    }
    g.setAttribute("position", new THREE.BufferAttribute(coords, 3));
    this.rain = new THREE.LineSegments(
      g,
      new THREE.LineBasicMaterial({
        color: "#b8d3d7",
        transparent: true,
        opacity: 0.45,
      }),
    );
    this.rain.visible = false;
    this.scene.add(this.rain);
    this.meteor = mesh(
      geo.sphere,
      new THREE.MeshBasicMaterial({ color: "#ffcf8e" }),
      0,
      0,
      0,
      0.7,
      0.7,
      0.7,
    );
    this.scene.add(this.meteor);
    this.meteor.visible = false;
    const trail = mesh(
      geo.cone,
      new THREE.MeshBasicMaterial({
        color: "#f2a871",
        transparent: true,
        opacity: 0.4,
      }),
      0,
      4,
      0,
      0.65,
      8,
      0.65,
    );
    this.meteor.add(trail);
    this.meteor.rotation.z = -0.45;
  }
  makePaths() {
    const roadMat = mat("#c4b68f");
    const make = (a, b, width = 2.2) => {
      const dx = b.x - a.x,
        dz = b.z - a.z,
        len = Math.hypot(dx, dz),
        steps = Math.ceil(len / 2),
        positions = [],
        indices = [];
      for (let i = 0; i <= steps; i++) {
        const x = W.lerp(a.x, b.x, i / steps),
          z = W.lerp(a.z, b.z, i / steps),
          nx = ((-dz / len) * width) / 2,
          nz = ((dx / len) * width) / 2;
        for (const s of [-1, 1])
          positions.push(
            x + nx * s,
            W.ground(x + nx * s, z + nz * s) + 0.035,
            z + nz * s,
          );
      }
      for (let i = 0; i < steps; i++) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(positions, 3),
      );
      g.setIndex(indices);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, roadMat);
      m.receiveShadow = true;
      this.worldGroup.add(m);
    };
    for (const t of W.towns) {
      for (const b of this.game.world.buildings.filter(
        (b) => Math.hypot(b.x - t.x, b.z - t.z) < 25,
      ))
        make({ x: t.x, z: t.z }, { x: b.x, z: b.z + 3.2 }, 2.2);
    }
    make({ x: 29, z: 27 }, { x: 56, z: 43 }, 2.4);
    const dock = new THREE.Group(),
      wood = mat("#a58c68"),
      dark = mat("#645d4b");
    for (let x = 53; x <= 83; x += 0.65)
      dock.add(mesh(geo.box, wood, x, 1, 43, 0.6, 0.25, 5.8));
    for (let x = 54; x <= 82; x += 5)
      for (const z of [40, 46])
        dock.add(mesh(geo.cylinder, dark, x, -0.4, z, 0.17, 4, 0.17));
    this.worldGroup.add(dock);
  }
  makeBoat() {
    const g = new THREE.Group(),
      hullMat = mat("#d2c29e"),
      trim = mat("#6c7d78"),
      wood = mat("#a98e68");
    const points = [];
    const rings = [
      { z: -2.3, w: 0.08 },
      { z: -1.2, w: 0.9 },
      { z: 0.4, w: 1.05 },
      { z: 1.65, w: 0.82 },
    ];
    for (const r of rings)
      points.push(
        new V(-r.w, 0.25, r.z),
        new V(-r.w * 0.75, -0.25, r.z),
        new V(0, -0.45, r.z),
        new V(r.w * 0.75, -0.25, r.z),
        new V(r.w, 0.25, r.z),
      );
    const pos = [],
      idx = [];
    points.forEach((p) => pos.push(p.x, p.y, p.z));
    for (let j = 0; j < rings.length - 1; j++)
      for (let i = 0; i < 4; i++) {
        const a = j * 5 + i,
          b = (j + 1) * 5 + i;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    const geoHull = new THREE.BufferGeometry();
    geoHull.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geoHull.setIndex(idx);
    geoHull.computeVertexNormals();
    const hull = new THREE.Mesh(geoHull, hullMat);
    hull.material.side = THREE.DoubleSide;
    hull.castShadow = true;
    g.add(hull);
    for (let z = -1.5; z < 1.5; z += 0.24)
      g.add(mesh(geo.box, wood, 0, 0.03, z, 1.45, 0.1, 0.22));
    for (const z of [-0.85, 0.8])
      g.add(mesh(geo.box, trim, 0, 0.42, z, 1.6, 0.13, 0.28));
    g.add(mesh(geo.box, mat("#596d73"), 0, 0.2, 1.85, 0.48, 0.65, 0.35));
    g.add(mesh(geo.cylinder, trim, 0, -0.35, 1.95, 0.08, 0.7, 0.08));
    this.boat = g;
    this.worldGroup.add(g);
  }
  makeGhost() {
    this.ghost = new THREE.Group();
    this.scene.add(this.ghost);
    this.ghost.visible = false;
  }
  makeBuilt(b, preview = false) {
    const g = new THREE.Group(),
      wood = mat("#ad9470"),
      dark = mat("#6d7060"),
      leaves = mat("#8fa276"),
      stone = mat("#8b9891"),
      canvas = mat("#d1c49b");
    if (b.kind === "shelter") {
      g.add(mesh(geo.box, wood, 0, 0.12, 0, 3.5, 0.25, 3.3));
      for (const x of [-1.5, 1.5])
        for (const z of [-1.4, 1.4])
          g.add(mesh(geo.cylinder, dark, x, 1.25, z, 0.08, 2.5, 0.08));
      const roof = mesh(geo.cone, canvas, 0, 2.7, 0, 2.7, 1.2, 2.4);
      roof.rotation.y = Math.PI / 4;
      g.add(roof);
      g.add(mesh(geo.box, wood, 0, 0.6, -1.5, 3.2, 1.0, 0.12));
      g.add(mesh(geo.box, leaves, -0.6, 0.4, 0, 1.3, 0.4, 2.2));
    } else if (b.kind === "bench") {
      g.add(mesh(geo.box, wood, 0, 1.05, 0, 2.4, 0.2, 1.1));
      for (const x of [-1, 1])
        for (const z of [-0.4, 0.4])
          g.add(mesh(geo.box, dark, x, 0.5, z, 0.14, 1, 0.14));
      g.add(mesh(geo.box, stone, -0.5, 1.25, 0, 0.7, 0.25, 0.6));
      g.add(mesh(geo.box, wood, 0.6, 1.2, 0.1, 0.6, 0.18, 0.3));
    } else if (b.kind === "fire") {
      for (let i = 0; i < 9; i++) {
        const a = (i * Math.PI * 2) / 9;
        g.add(
          mesh(
            geo.sphere,
            stone,
            Math.cos(a) * 0.7,
            0.18,
            Math.sin(a) * 0.7,
            0.22,
            0.17,
            0.2,
          ),
        );
      }
      for (let i = 0; i < 3; i++) {
        const log = mesh(geo.cylinder, wood, 0, 0.2, 0, 0.13, 1.2, 0.13);
        log.rotation.z = Math.PI / 2;
        log.rotation.y = i;
        g.add(log);
      }
      const fire = mesh(
        geo.cone,
        new THREE.MeshBasicMaterial({
          color: "#f6b76c",
          transparent: true,
          opacity: 0.86,
        }),
        0,
        0.65,
        0,
        0.4,
        1.0,
        0.4,
      );
      g.add(fire);
      g.userData.flame = fire;
      const light = new THREE.PointLight("#ffbd77", 2.5, 9);
      light.position.y = 1;
      g.add(light);
    } else if (b.kind === "garden") {
      g.add(mesh(geo.box, mat("#665b49"), 0, 0.13, 0, 2.8, 0.25, 2.8));
      for (const x of [-1.5, 1.5])
        g.add(mesh(geo.box, wood, x, 0.25, 0, 0.12, 0.25, 3));
      for (const z of [-1.5, 1.5])
        g.add(mesh(geo.box, wood, 0, 0.25, z, 3, 0.25, 0.12));
      for (let i = 0; i < 9; i++) {
        const x = -0.8 + (i % 3) * 0.8,
          z = -0.8 + Math.floor(i / 3) * 0.8;
        g.add(mesh(geo.cone, leaves, x, 0.55, z, 0.3, 0.7, 0.3));
      }
    } else if (b.kind === "catcher") {
      g.add(mesh(geo.cylinder, wood, 0, 0.65, 0, 0.65, 1.3, 0.65));
      g.add(mesh(geo.cylinder, mat("#4e9cac"), 0, 1.29, 0, 0.57, 0.025, 0.57));
      for (let i = 0; i < 3; i++) {
        const a = i * 2.094;
        g.add(
          mesh(
            geo.cylinder,
            dark,
            Math.sin(a) * 0.75,
            1.4,
            Math.cos(a) * 0.75,
            0.05,
            2.8,
            0.05,
          ),
        );
      }
      const funnel = mesh(geo.cone, canvas, 0, 2.9, 0, 1.25, 0.35, 1.25);
      funnel.rotation.x = Math.PI;
      g.add(funnel);
    } else {
      for (let x = -2; x <= 2; x += 0.4)
        g.add(mesh(geo.box, wood, x, 0.1, 0, 0.38, 0.2, 3.5));
      for (const x of [-1.7, 1.7])
        for (const z of [-1.4, 1.4])
          g.add(mesh(geo.cylinder, dark, x, -0.5, z, 0.12, 2, 0.12));
    }
    if (preview)
      g.traverse((o) => {
        if (o.isMesh) {
          o.material = o.material.clone();
          o.material.transparent = true;
          o.material.opacity = 0.42;
          o.material.depthWrite = false;
          o.castShadow = false;
        }
      });
    g.position.set(b.x, b.y, b.z);
    g.rotation.y = b.angle || 0;
    return g;
  }
  populate() {
    const game = this.game;
    for (const b of game.world.buildings) {
      const obj = this.instance(b.model, null, Math.max(b.w, b.d));
      obj.position.set(b.x, b.y, b.z);
      obj.rotation.y = b.angle;
      this.worldGroup.add(obj);
      if (b.model !== "well")
        obj.traverse((o) => {
          if (o.isMesh) this.solids.push(o);
        });
    }
    for (const r of game.world.resources) {
      let obj;
      if (r.kind === "tree")
        obj = this.instance(r.variant > 0.5 ? "tree" : "pine", 4.5 * r.scale);
      else if (["rock", "ore", "crystal"].includes(r.kind)) {
        obj = new THREE.Group();
        obj.add(this.instance("rock", 1.5 * r.scale));
        if (r.kind === "ore" || r.kind === "crystal") {
          const glint = mesh(
            geo.cone,
            mat("#83b4ba", 0.25),
            0,
            1.1,
            0,
            0.35,
            0.6,
            0.35,
          );
          obj.add(glint);
        }
      } else if (r.kind === "fiber") {
        obj = new THREE.Group();
        const m = mat("#83a06c");
        for (let i = 0; i < 5; i++) {
          const leaf = mesh(
            geo.cone,
            m,
            Math.cos(i) * 0.25,
            0.35,
            Math.sin(i) * 0.25,
            0.24,
            0.7,
            0.24,
          );
          leaf.rotation.z = Math.sin(i) * 0.25;
          obj.add(leaf);
        }
      } else {
        obj = new THREE.Group();
        const m = mat("#b6a77b");
        for (let i = 0; i < 3; i++)
          obj.add(
            mesh(
              geo.sphere,
              m,
              Math.cos(i * 2) * 0.23,
              0.3,
              Math.sin(i * 2) * 0.2,
              0.24,
              0.27,
              0.24,
            ),
          );
      }
      obj.position.set(r.x, r.y, r.z);
      obj.rotation.y = r.variant * 6.28;
      obj.userData.resourceId = r.id;
      this.worldGroup.add(obj);
      this.resourceObjects.set(r.id, obj);
    }
    for (const q of game.world.loot) {
      const obj = this.crate(q.type === "relic");
      obj.position.set(q.x, q.y, q.z);
      this.worldGroup.add(obj);
      this.lootObjects.set(q.id, obj);
    }
    for (const n of game.npcs) {
      const c = this.character(n.model);
      c.obj.position.set(n.x, n.y, n.z);
      this.scene.add(c.obj);
      this.npcObjects.set(n.id, c);
    }
    this.avatar = this.character("rogue", 1.8);
    this.scene.add(this.avatar.obj);
    for (const a of game.animals) {
      const obj = this.animal(a.kind);
      this.scene.add(obj);
      this.animalObjects.set(a.id, obj);
    }
    this.eventCrate = this.crate(false);
    this.eventCrate.position.set(58, W.ground(58, 50), 50);
    this.scene.add(this.eventCrate);
    this.eventCrate.visible = false;
    this.diver = this.character("rogue");
    this.diver.obj.position.set(92, 0.1, 32);
    this.scene.add(this.diver.obj);
    this.diver.obj.visible = false;
    this.rescueRaft = new THREE.Group();
    for (let i = 0; i < 5; i++)
      this.rescueRaft.add(
        mesh(geo.box, mat("#a18f71"), 91 + i * 0.45, 0.05, 32, 0.42, 0.12, 2),
      );
    this.scene.add(this.rescueRaft);
    this.rescueRaft.visible = false;
    // Coral and wreckage provide landmarks below the surface.
    const coralColors = ["#b78995", "#7faeb1", "#d0b38f"];
    for (let i = 0; i < 58; i++) {
      const r = W.rng(i * 915 + game.p.seed),
        x = 62 + r() * 92,
        z = -16 + r() * 92,
        y = W.terrain(x, z);
      if (y > -1.4) continue;
      const coral = new THREE.Group();
      for (let j = 0; j < 3; j++) {
        const branch = mesh(
          geo.cone,
          mat(coralColors[i % 3]),
          Math.sin(j) * 0.35,
          0.5,
          Math.cos(j) * 0.3,
          0.18,
          0.9 + r() * 0.7,
          0.18,
        );
        branch.rotation.z = Math.sin(i + j) * 0.2;
        coral.add(branch);
      }
      coral.position.set(x, y, z);
      this.worldGroup.add(coral);
    }
    for (const [x, z] of [
      [91, 25],
      [111, -2],
      [-68, 87],
    ]) {
      const group = new THREE.Group(),
        wood = mat("#617c75");
      for (let i = 0; i < 8; i++) {
        const plank = mesh(geo.box, wood, -3.5 + i, 0, 0, 0.8, 0.16, 3.3);
        plank.rotation.z = (i - 4) * 0.06;
        group.add(plank);
      }
      for (let i = 0; i < 5; i++) {
        const rib = mesh(
          geo.box,
          wood,
          -3 + i * 1.4,
          0.65,
          1.3,
          0.18,
          1.7,
          0.16,
        );
        rib.rotation.z = 0.2;
        group.add(rib);
      }
      group.add(mesh(geo.cylinder, wood, 0, 2, 0, 0.12, 4, 0.12));
      group.rotation.set(0.1, 0.25, -0.15);
      group.position.set(x, W.terrain(x, z) + 0.4, z);
      this.worldGroup.add(group);
    }
    this.bobber = mesh(geo.sphere, mat("#e7bf91"), 0, 0, 0, 0.055, 0.08, 0.055);
    this.scene.add(this.bobber);
    this.lineGeometry = new THREE.BufferGeometry().setFromPoints([
      new V(),
      new V(),
    ]);
    this.fishLine = new THREE.Line(
      this.lineGeometry,
      new THREE.LineBasicMaterial({
        color: "#e0d6b7",
        transparent: true,
        opacity: 0.8,
      }),
    );
    this.scene.add(this.fishLine);
  }
  crate(relic = false) {
    const g = new THREE.Group(),
      wood = mat(relic ? "#c8b582" : "#8c9b89"),
      iron = mat("#647b7b");
    g.add(mesh(geo.box, wood, 0, 0.4, 0, 1.1, 0.8, 0.8));
    for (const x of [-0.34, 0.34])
      g.add(mesh(geo.box, iron, x, 0.42, 0, 0.1, 0.85, 0.84));
    g.add(mesh(geo.box, iron, 0, 0.48, 0.41, 0.2, 0.2, 0.06));
    return g;
  }
  animal(kind) {
    const g = new THREE.Group(),
      body = mat(kind === "shark" ? "#78949d" : "#9cbfc0", 0.55);
    g.add(
      mesh(
        geo.sphere,
        body,
        0,
        0,
        0,
        kind === "shark" ? 0.44 : 0.14,
        kind === "shark" ? 0.36 : 0.2,
        kind === "shark" ? 1.25 : 0.46,
      ),
    );
    const snout = mesh(geo.cone, body, 0, 0, -1.22, 0.37, 0.7, 0.35);
    snout.rotation.x = -Math.PI / 2;
    if (kind === "shark") g.add(snout);
    const tail = new THREE.Group();
    tail.position.z = kind === "shark" ? 1.3 : 0.45;
    for (const sign of [-1, 1]) {
      const f = mesh(
        geo.cone,
        body,
        0,
        sign * (kind === "shark" ? 0.35 : 0.15),
        0.15,
        0.07,
        kind === "shark" ? 0.9 : 0.42,
        0.32,
      );
      f.rotation.x = sign * 0.65;
      tail.add(f);
    }
    g.add(tail);
    g.userData.tail = tail;
    const fin = mesh(
      geo.cone,
      body,
      0,
      kind === "shark" ? 0.45 : 0.23,
      0.05,
      0.08,
      kind === "shark" ? 0.85 : 0.35,
      0.5,
    );
    fin.rotation.x = -0.4;
    g.add(fin);
    for (const side of [-1, 1]) {
      const f = mesh(
        geo.cone,
        body,
        side * (kind === "shark" ? 0.5 : 0.16),
        -0.02,
        0,
        0.04,
        kind === "shark" ? 0.9 : 0.35,
        0.35,
      );
      f.rotation.z = side * 1.1;
      g.add(f);
      g.add(
        mesh(
          geo.sphere,
          mat("#122c3d"),
          side * (kind === "shark" ? 0.27 : 0.11),
          0.1,
          kind === "shark" ? -0.85 : -0.25,
          0.055,
          0.055,
          0.055,
        ),
      );
    }
    if (kind === "fish") g.scale.setScalar(0.9);
    return g;
  }
  makeViewmodels() {
    const right = cloneSkin(this.models.arms.scene);
    right.updateMatrixWorld(true);
    const start =
        right.getObjectByName("upper_arm")?.getWorldPosition(new V()) ||
        new V(),
      hand =
        right.getObjectByName("hand")?.getWorldPosition(new V()) ||
        new V(0, 0.5, 0),
      dir = hand.clone().sub(start),
      len = dir.length();
    right.position.sub(start);
    right.traverse((q) => {
      if (q.isMesh) {
        q.frustumCulled = false;
        q.material = q.material.clone();
        q.material.side = THREE.DoubleSide;
        q.material.roughness = 1;
        q.material.color.set(
          q.material.name?.toLowerCase().includes("glove")
            ? "#b9ab83"
            : "#8b9d86",
        );
      }
      if (q.isBone && /^f_.*_[123]$/.test(q.name)) q.rotateX(0.65);
    });
    const arm = new THREE.Group();
    arm.add(right);
    arm.scale.setScalar(0.52 / Math.max(0.1, len));
    arm.quaternion.setFromUnitVectors(
      dir.normalize(),
      new V(0.02, 0.1, -1).normalize(),
    );
    arm.position.set(0.22, -0.35, 0.12);
    this.vmGroup.add(arm);
    this.rightArm = arm;
    const left = cloneSkin(this.models.arms.scene);
    left.updateMatrixWorld(true);
    left.position.sub(start);
    left.traverse((q) => {
      if (q.isMesh) {
        q.frustumCulled = false;
        q.material = q.material.clone();
        q.material.side = THREE.DoubleSide;
        q.material.roughness = 1;
        q.material.color.set(
          q.material.name?.toLowerCase().includes("glove")
            ? "#b9ab83"
            : "#8b9d86",
        );
      }
      if (q.isBone && /^f_.*_[123]$/.test(q.name)) q.rotateX(0.7);
    });
    const la = new THREE.Group();
    la.add(left);
    la.scale.set(
      -0.52 / Math.max(0.1, len),
      0.52 / Math.max(0.1, len),
      0.52 / Math.max(0.1, len),
    );
    la.quaternion.setFromUnitVectors(
      dir.clone(),
      new V(0.5, 0.13, -1).normalize(),
    );
    la.position.set(-0.23, -0.37, 0.15);
    this.vmGroup.add(la);
    this.leftArm = la;
    for (const t of D.tools) {
      const g = new THREE.Group();
      let obj;
      if (t.id === "axe") obj = this.instance("axe", 0.5);
      else if (t.id === "pick") {
        obj = new THREE.Group();
        obj.add(
          mesh(geo.cylinder, mat("#a68c68"), 0, 0, 0, 0.027, 0.76, 0.027),
        );
        const head = mesh(
          geo.cone,
          mat("#81979c"),
          0,
          0.32,
          0,
          0.045,
          0.52,
          0.04,
        );
        head.rotation.z = Math.PI / 2;
        obj.add(head);
      } else if (t.id === "rod") {
        obj = new THREE.Group();
        const rod = mesh(
          geo.cylinder,
          mat("#b7b08b"),
          0,
          0.35,
          0,
          0.012,
          1.5,
          0.012,
        );
        rod.rotation.x = -0.35;
        obj.add(rod);
        obj.add(
          mesh(geo.cylinder, mat("#697f82"), 0.04, -0.18, 0, 0.06, 0.08, 0.06),
        );
      } else {
        obj = this.instance(t.model, null, t.id === "rifle" ? 0.54 : 0.58);
        obj.rotation.y = Math.PI;
      }
      const bounds = new THREE.Box3().setFromObject(obj),
        center = bounds.getCenter(new V());
      obj.position.sub(center);
      g.add(obj);
      g.position.set(0.2, -0.26, -0.62);
      if (t.id === "axe") {
        g.rotation.z = -0.2;
        g.position.set(0.3, -0.32, -0.72);
      }
      if (["speargun", "repeater"].includes(t.id)) {
        const tip = mesh(
          geo.cylinder,
          mat("#abc5c0"),
          0,
          0.05,
          -0.33,
          0.012,
          0.7,
          0.012,
        );
        tip.rotation.x = Math.PI / 2;
        g.add(tip);
      }
      if (t.mag) {
        const flash = mesh(
          geo.sphere,
          new THREE.MeshBasicMaterial({
            color: t.id === "rifle" ? "#ffdb90" : "#b8e2d6",
            transparent: true,
            opacity: 0.75,
          }),
          0,
          0.05,
          -0.33,
          0.035,
          0.035,
          0.09,
        );
        flash.visible = false;
        g.add(flash);
        g.userData.flash = flash;
      }
      g.visible = false;
      this.vmGroup.add(g);
      this.vmTools[t.id] = g;
    }
  }
  updateGhost(kind, x, z, angle) {
    if (!this.ready || !kind) {
      this.ghost.visible = false;
      return null;
    }
    const valid = this.game.canBuild(kind, x, z);
    if (this.ghost.userData.kind !== kind) {
      this.ghost.clear();
      this.ghost.add(
        this.makeBuilt({ kind, x: 0, y: 0, z: 0, angle: 0 }, true),
      );
      this.ghost.userData.kind = kind;
    }
    this.ghost.visible = true;
    this.ghost.position.set(x, valid.y ?? W.terrain(x, z), z);
    this.ghost.rotation.y = angle;
    this.ghost.traverse((o) => {
      if (o.isMesh) o.material.color.set(valid.ok ? "#a7d3b0" : "#d99f8b");
    });
    return valid;
  }
  event(e) {
    if (e.type === "shot") {
      this.vmKick = 0.055;
      this.flashUntil = this.time + 0.06;
    }
    if (
      ["impact", "hit", "loot", "build", "gather", "spark"].includes(e.type)
    ) {
      const color =
        e.type === "hit"
          ? "#b5d7c8"
          : e.kind === "tree"
            ? "#c2a371"
            : "#b7c8b6";
      for (let i = 0; i < 9; i++) {
        const m = mesh(
          geo.box,
          mat(color),
          e.x,
          e.y || 1,
          e.z,
          0.035,
          0.035,
          0.035,
        );
        this.scene.add(m);
        this.effects.push({
          obj: m,
          age: 0,
          v: new V(
            (Math.random() - 0.5) * 2,
            Math.random() * 2,
            (Math.random() - 0.5) * 2,
          ),
        });
      }
    }
    this.effects = this.effects.slice(-100);
  }
  render(
    dt,
    {
      playing = false,
      paused = false,
      aim = false,
      moving = false,
      sprinting = false,
    } = {},
  ) {
    const w = innerWidth,
      h = innerHeight,
      ratio = Math.min(
        devicePixelRatio || 1,
        this.settings.quality === "low" ? 1 : 1.6,
      );
    if (this.renderer.getPixelRatio() !== ratio)
      this.renderer.setPixelRatio(ratio);
    if (this.width !== w || this.height !== h) {
      this.width = w;
      this.height = h;
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.vmCamera.aspect = w / h;
      this.vmCamera.updateProjectionMatrix();
    }
    this.time += paused ? 0 : dt;
    const game = this.game,
      p = game.player,
      time = this.time;
    if (this.renderer.shadowMap.enabled && time > this.shadowAt) {
      this.renderer.shadowMap.needsUpdate = true;
      this.shadowAt = time + 0.22;
    }
    this.rain.visible = game.event?.id === "rain";
    if (this.rain.visible) {
      this.rain.position.set(p.x, p.y - ((time * 12) % 24), p.z);
    }
    const meteorTime =
      game.event?.id === "meteor" ? game.p.event.until - game.p.time : 0;
    this.meteor.visible = meteorTime > 104 && meteorTime < 110;
    if (this.meteor.visible) {
      const f = (110 - meteorTime) / 6;
      this.meteor.position.set(-50 + f * 35, 100 * (1 - f) + 4, -50);
    }

    const underwater = playing && game.underwater,
      night = game.night
        ? clamp((game.hour >= 19 ? game.hour - 18 : 6 - game.hour) / 3, 0, 0.75)
        : 0;
    this.hemi.intensity = 2.15 - night * 1.3;
    this.sun.intensity = 3.1 - night * 2.4;
    const bg = new THREE.Color(
      underwater ? "#367f90" : night > 0.2 ? "#657b96" : "#b6d4d5",
    );
    this.scene.background.copy(bg);
    this.scene.fog.color.copy(bg);
    this.scene.fog.density = underwater
      ? 0.052
      : game.event?.id === "rain"
        ? 0.009
        : 0.005;
    this.waterMaterial.uniforms.time.value = time;
    this.waterMaterial.uniforms.night.value = night;
    this.waterMaterial.uniforms.eye.value.copy(this.camera.position);
    this.lamp.intensity =
      playing && (underwater || night > 0.2) && this.lantern !== false ? 5 : 0;
    this.lamp.position.set(p.x, p.y + 1.5, p.z);
    if (this.ready) {
      for (const [id, obj] of this.resourceObjects) {
        const source = game.world.resources.find((q) => q.id === id);
        obj.visible =
          !(game.p.removed[id] > game.p.time) &&
          (!source.event || game.event?.id === source.event);
      }
      for (const [id, obj] of this.lootObjects)
        obj.visible = !game.p.looted.includes(id);
      for (const b of game.p.buildings)
        if (!this.buildObjects.has(b.id)) {
          const obj = this.makeBuilt(b);
          this.buildObjects.set(b.id, obj);
          this.worldGroup.add(obj);
          obj.traverse((o) => {
            if (o.isMesh && ["shelter", "bench"].includes(b.kind))
              this.solids.push(o);
          });
        }
      for (const b of game.p.buildings) {
        const obj = this.buildObjects.get(b.id);
        if (obj?.userData.flame)
          obj.userData.flame.scale.y = 0.8 + Math.sin(time * 8) * 0.12;
      }
      for (const n of game.npcs) {
        const c = this.npcObjects.get(n.id);
        c.obj.position.set(n.x, n.y, n.z);
        c.obj.rotation.y = n.angle;
        this.animateCharacter(c, n.anim, paused ? 0 : dt);
      }
      for (const a of game.animals) {
        const obj = this.animalObjects.get(a.id);
        obj.visible = a.hp > 0;
        obj.position.set(a.x, a.y, a.z);
        obj.rotation.y =
          a.kind === "shark" && a.phase === "charge"
            ? Math.atan2(p.x - a.x, p.z - a.z) + Math.PI
            : a.angle;
        obj.userData.tail.rotation.y =
          Math.sin(time * (a.kind === "shark" ? 5 : 9)) * 0.28;
      }
      this.avatar.obj.visible = playing && !game.p.firstPerson;
      this.avatar.obj.position.set(p.x, p.y, p.z);
      this.avatar.obj.rotation.y = p.yaw + Math.PI;
      this.animateCharacter(
        this.avatar,
        game.swing
          ? "1H_Melee_Attack_Chop"
          : moving
            ? sprinting
              ? "Running_A"
              : "Walking_A"
            : "Idle",
        paused ? 0 : dt,
      );
      this.boat.position.set(
        game.p.boat.x,
        0.15 + Math.sin(time * 0.6) * 0.035,
        game.p.boat.z,
      );
      this.boat.rotation.y = game.p.boat.angle;
      this.eventCrate.visible =
        game.event?.id === "drift" && !game.p.event.claimed;
      this.diver.obj.visible =
        game.event?.id === "rescue" && !game.p.event.claimed;
      this.rescueRaft.visible = this.diver.obj.visible;
      this.animateCharacter(this.diver, "Interact", paused ? 0 : dt);
      this.bobber.visible = !!game.fishing;
      this.fishLine.visible = !!game.fishing;
      if (game.fishing) {
        const q = game.fishing;
        this.bobber.position.set(
          q.x,
          0.2 + Math.sin(time * (q.phase === "bite" ? 22 : 3)) * 0.03,
          q.z,
        );
        this.fishLine.geometry.setFromPoints([
          new V(p.x + 0.25, p.y + 1, q.z === p.z ? p.z - 0.1 : p.z),
          this.bobber.position,
        ]);
      }
      const active = new Set();
      for (const q of game.projectiles) {
        active.add(q.id);
        let obj = this.projectileObjects.get(q.id);
        if (!obj) {
          obj = mesh(
            geo.cylinder,
            new THREE.MeshBasicMaterial({
              color: q.type === "rifle" ? "#ffe1a3" : "#b4e4d2",
            }),
            0,
            0,
            0,
            0.012,
            q.type === "rifle" ? 0.9 : 0.65,
            0.012,
          );
          this.scene.add(obj);
          this.projectileObjects.set(q.id, obj);
        }
        obj.position.set(q.x, q.y, q.z);
        obj.quaternion.setFromUnitVectors(
          new V(0, 1, 0),
          new V(q.vx, q.vy, q.vz).normalize(),
        );
      }
      for (const [id, obj] of this.projectileObjects)
        if (!active.has(id)) {
          this.scene.remove(obj);
          this.projectileObjects.delete(id);
        }
    }
    if (!playing) {
      this.camera.position.set(69, 25, 73);
      this.camera.lookAt(26, 2, 27);
    } else if (game.p.firstPerson) {
      this.eyeHeight ??= 1.55;
      this.eyeHeight +=
        ((game.crouched ? 1.05 : 1.55) - this.eyeHeight) *
        (1 - Math.exp(-dt * 13));
      this.camera.position.set(p.x, p.y + this.eyeHeight, p.z);
      this.camera.rotation.set(p.pitch, p.yaw, 0, "YXZ");
    } else {
      const forward = new V(
          -Math.sin(p.yaw) * Math.cos(p.pitch),
          Math.sin(p.pitch),
          -Math.cos(p.yaw) * Math.cos(p.pitch),
        ),
        eye = new V(p.x, p.y + 1.45, p.z),
        desired = eye
          .clone()
          .addScaledVector(forward, -4.8)
          .add(new V(0, 0.5, 0)),
        d = desired.clone().sub(eye),
        len = d.length();
      this.ray.set(eye, d.normalize());
      this.ray.far = len;
      const hit = this.ray.intersectObjects(this.solids, false)[0];
      if (hit)
        desired
          .copy(eye)
          .addScaledVector(d, Math.max(0.8, hit.distance - 0.18));
      this.camera.position.copy(desired);
      this.camera.lookAt(eye.clone().addScaledVector(forward, 2));
    }
    const fov = playing && aim ? 54 : 65;
    if (Math.abs(this.camera.fov - fov) > 0.02) {
      this.camera.fov += (fov - this.camera.fov) * (1 - Math.exp(-dt * 12));
      this.camera.updateProjectionMatrix();
    }
    for (const e of this.effects) {
      if (!paused) {
        e.age += dt;
        e.v.y -= dt * 3.2;
        e.obj.position.addScaledVector(e.v, dt);
        e.obj.rotation.x += dt * 3;
      }
      e.obj.scale.setScalar(Math.max(0, 1 - e.age / 1));
    }
    this.effects = this.effects.filter((e) => {
      if (e.age < 1) return true;
      this.scene.remove(e.obj);
      e.obj.material.dispose();
      return false;
    });
    this.renderer.autoClear = true;
    this.renderer.render(this.scene, this.camera);
    if (this.ready && playing && game.p.firstPerson && !game.driving) {
      const t = game.tool;
      if (this.lastTool !== t.id) {
        for (const [id, o] of Object.entries(this.vmTools))
          o.visible = id === t.id;
        this.lastTool = t.id;
      }
      const obj = this.vmTools[t.id];
      if (obj?.userData.flash)
        obj.userData.flash.visible = !paused && this.time < this.flashUntil;
      this.vmKick *= Math.exp(-dt * 18);
      let swing = 0;
      if (game.swing) {
        const f = clamp((game.p.time - game.swing.at + 0.22) / 0.58, 0, 1);
        swing = Math.sin(f * Math.PI);
      }
      const reload = game.reloadState
        ? Math.sin(
            clamp((game.reloadState.until - game.p.time) / t.reload, 0, 1) *
              Math.PI,
          )
        : 0;
      this.vmGroup.position.set(
        aim ? -0.15 : 0,
        Math.sin(time * 1.7) * 0.002 - swing * 0.05 - reload * 0.12,
        this.vmKick,
      );
      this.vmGroup.rotation.set(
        swing * -0.65 + reload * (t.id === "speargun" ? 0.28 : 0.45),
        reload * (t.id === "repeater" ? -0.16 : 0.08),
        swing * -0.7 - reload * (t.id === "rifle" ? 0.38 : 0.18),
      );
      this.leftArm.visible = ["rod", "speargun", "repeater", "rifle"].includes(
        t.id,
      );
      if (obj) {
        obj.position.x = (t.id === "axe" ? 0.3 : 0.2) + (aim ? -0.035 : 0);
        obj.position.y = (t.id === "axe" ? -0.32 : -0.26) + (aim ? 0.025 : 0);
      }
      this.renderer.autoClear = false;
      this.renderer.clearDepth();
      this.renderer.render(this.vmScene, this.vmCamera);
      this.renderer.autoClear = true;
    }
  }
}
