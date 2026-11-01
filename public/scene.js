import * as T from "three";
import { WALLS, LAMPS, STATIONS, clearLine } from "./world.js";
import { survivor, shade, firstHands } from "./actors.js";
export class Mall {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.scene = new T.Scene();
    this.scene.background = new T.Color(0x05080b);
    this.scene.fog = new T.Fog(0x05080b, 6, 44);
    this.camera = new T.PerspectiveCamera(74, 1, 0.045, 100);
    this.camera.rotation.order = "YXZ";
    this.handScene = new T.Scene();
    this.handCamera = new T.PerspectiveCamera(74, 1, 0.02, 5);
    this.handScene.add(new T.HemisphereLight(0x7d93a7, 0x161b22, 0.8));
    this.handLight = new T.DirectionalLight(0xd9e1cd, 1.5);
    this.handLight.position.set(-1, 2, 2);
    this.handScene.add(this.handLight);
    this.ambient = new T.HemisphereLight(0x526477, 0x15191c, 0.11);
    this.scene.add(this.ambient);
    this.actors = new Map();
    this.torches = new Map();
    this.lights = new Map();
    this.taskMeshes = new Map();
    this.low = false;
    this.first = true;
    this.eye = new T.Vector3(0, 1.6, 15);
    this.makeMap();
    this.resize();
  }
  material(color, opts = {}) {
    return new T.MeshStandardMaterial({ color, roughness: 0.8, ...opts });
  }
  box(x, y, z, w, h, d, color, root = this.scene, opts = {}) {
    const m = new T.Mesh(
      new T.BoxGeometry(w, h, d),
      this.material(color, opts),
    );
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    root.add(m);
    return m;
  }
  sign(text, x, y, z, width = 4, color = "#a1b7ae", rotation = 0) {
    const c = document.createElement("canvas");
    c.width = 768;
    c.height = 128;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#0d1719";
    ctx.fillRect(0, 0, 768, 128);
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "500 52px Arial";
    ctx.fillText(text, 384, 68, 730);
    const texture = new T.CanvasTexture(c);
    texture.colorSpace = T.SRGBColorSpace;
    const m = new T.Mesh(
      new T.PlaneGeometry(width, width / 6),
      new T.MeshBasicMaterial({ map: texture, side: T.DoubleSide }),
    );
    m.position.set(x, y, z);
    m.rotation.y = rotation;
    this.scene.add(m);
    return m;
  }
  makeMap() {
    this.box(0, -0.15, 0, 46, 0.3, 40, 0x343e40);
    this.box(0, 4.85, 0, 46, 0.18, 40, 0x12191e);
    const floor = this.scene.children.find(
      (o) => o.isMesh && o.position.y === -0.15,
    );
    const floorCanvas = document.createElement("canvas");
    floorCanvas.width = floorCanvas.height = 256;
    const fc = floorCanvas.getContext("2d");
    for (let x = 0; x < 2; x++)
      for (let y = 0; y < 2; y++) {
        fc.fillStyle = (x + y) % 2 ? "#535c59" : "#48524e";
        fc.fillRect(x * 128, y * 128, 128, 128);
        fc.strokeStyle = "#303936";
        fc.strokeRect(x * 128 + 0.5, y * 128 + 0.5, 127, 127);
      }
    fc.fillStyle = "#202c2820";
    for (let i = 0; i < 400; i++)
      fc.fillRect((i * 73) % 256, (i * 37) % 256, 2, 1);
    const floorTexture = new T.CanvasTexture(floorCanvas);
    floorTexture.colorSpace = T.SRGBColorSpace;
    floorTexture.wrapS = floorTexture.wrapT = T.RepeatWrapping;
    floorTexture.repeat.set(23, 20);
    floor.material.map = floorTexture;
    floor.material.needsUpdate = true;
    for (const o of WALLS) {
      const lower = o.clearance || 0;
      const m = this.box(
        o.x,
        lower + (o.h - lower) / 2,
        o.z,
        o.w,
        o.h - lower,
        o.d,
        o.style === "shelf"
          ? 0x363f3c
          : o.style === "planter"
            ? 0x202e2c
            : 0x303b40,
      );
      if (o.style === "shutter") {
        for (let y = lower + 0.1; y < o.h; y += 0.16)
          this.box(o.x, y, o.z, o.w, 0.025, o.d + 0.02, 0x4d5758);
        this.sign("CROUCH", o.x, 0.58, o.z + 0.28, 2, "#a9bb8c");
      } else if (o.style === "shelf") {
        for (let x = o.x - o.w / 2 + 0.2; x < o.x + o.w / 2; x += 0.45)
          for (let y = 0.35; y < o.h; y += 0.4)
            this.box(
              x,
              y,
              o.z + 0.25,
              0.3,
              0.25,
              0.4,
              Math.floor(x + y) % 2 ? 0x596457 : 0x5d5550,
            );
      } else if (!o.style) {
        this.box(o.x, 0.12, o.z, o.w + 0.025, 0.16, o.d + 0.025, 0x141f22);
      }
    }
    for (const z of [-3.3, 3.3])
      this.box(0, 0.02, z, 45, 0.015, 0.06, 0x858778);
    for (const x of [-6.3, 6.3])
      this.box(x, 0.02, 0, 0.06, 0.015, 39, 0x858778);
    this.sign("NORTHGATE  /  AFTER HOURS", 0, 3.65, -19.5, 11, "#a6b6ba");
    this.sign("EXIT", 0, 3, 19.5, 2, "#83a88b", Math.PI);
    this.sign("PHARMACY", -14, 3.3, -3.4, 7, "#8ba89c");
    this.sign("ARCADE", 14, 3.3, -3.4, 6, "#a895a9");
    this.sign("BOOKSTORE", -14, 3.3, 3.4, 6, "#baa88b", Math.PI);
    this.sign("FOOD COURT", 14, 3.3, 3.4, 7, "#9ba999", Math.PI);
    for (const l of LAMPS) {
      const fixture = this.box(
        l.x,
        4.57,
        l.z,
        1.5,
        0.08,
        0.5,
        0xe3e4cb,
        this.scene,
        { emissive: 0xe3e4cb, emissiveIntensity: 1 },
      );
      const spot = new T.SpotLight(0xd1ddc2, 80, 12, 0.98, 0.6, 1.6);
      spot.position.set(l.x, 4.48, l.z);
      spot.target.position.set(l.x, 0, l.z);
      spot.castShadow = false;
      spot.shadow.mapSize.set(256, 256);
      spot.shadow.bias = -0.0004;
      this.scene.add(spot, spot.target);
      this.lights.set(l.id, { fixture, spot });
    }
    for (const t of STATIONS) {
      const g = new T.Group();
      g.position.set(t.x, 0, t.z);
      this.scene.add(g);
      this.box(0, 1, 0, 1, 1.5, 0.55, 0x2c3a38, g);
      const screen = this.box(0, 1.25, 0.29, 0.65, 0.4, 0.03, 0x768f7d, g, {
        emissive: 0x92bd9a,
        emissiveIntensity: 0.6,
      });
      for (let i = 0; i < 3; i++)
        this.box(
          -0.25 + i * 0.25,
          0.7,
          0.29,
          0.12,
          0.18,
          0.03,
          [0x8a584d, 0x6b7d55, 0x6c7f87][i],
          g,
        );
      const label = this.sign(t.label, t.x, 2, t.z + 0.35, 2.5);
      this.taskMeshes.set(t.id, { root: g, screen, label });
    }
    for (const x of [-19, 19])
      for (const z of [-6, 6]) {
        this.box(x, 0.25, z, 2, 0.5, 0.7, 0x2b3d3b);
        this.box(x, 0.65, z, 2, 0.08, 0.7, 0x52615a);
      }
    for (let i = 0; i < 8; i++) {
      const x = (i % 2 ? 1 : -1) * 2,
        z = -15 + Math.floor(i / 2) * 10;
      this.box(x, 0.05, z, 0.08, 0.03, 1.2, 0x6e7770);
    }
    const dustGeo = new T.BufferGeometry(),
      positions = [];
    for (let i = 0; i < 180; i++)
      positions.push(
        Math.sin(i * 79) * 22,
        Math.abs(Math.sin(i * 19)) * 4,
        Math.cos(i * 51) * 19,
      );
    dustGeo.setAttribute(
      "position",
      new T.Float32BufferAttribute(positions, 3),
    );
    this.dust = new T.Points(
      dustGeo,
      new T.PointsMaterial({
        color: 0x7c8d90,
        size: 0.015,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
      }),
    );
    this.scene.add(this.dust);
  }
  setRole(role) {
    if (this.hand) {
      this.hand.dispose();
      this.handScene.remove(this.hand.root);
    }
    this.hand = firstHands(role);
    this.handScene.add(this.hand.root);
  }
  preview(time) {
    this.ambient.intensity = 0.1;
    this.camera.position.set(1, 1.7, 17);
    this.camera.lookAt(0, 1.9, -8);
    if (!this.menuShade) {
      this.menuShade = shade();
      this.menuShade.root.position.set(3.5, 0, 3);
      this.scene.add(this.menuShade.root);
    }
    this.menuShade.root.visible = true;
    this.menuShade.update({ attackAt: -10, speed: 0 }, time);
    for (const [id, l] of this.lights) {
      l.spot.intensity =
        id === "light1" ? (Math.sin(time * 12) > 0.2 ? 55 : 0) : 40;
      l.fixture.material.emissiveIntensity = l.spot.intensity ? 1 : 0.02;
    }
    this.renderer.autoClear = true;
    this.renderer.render(this.scene, this.camera);
  }
  quality(low) {
    this.low = low;
    this.renderer.shadowMap.enabled = !low;
    this.renderer.setPixelRatio(low ? 1 : Math.min(devicePixelRatio, 1.5));
    this.resize();
  }
  resize() {
    const w = this.canvas.clientWidth || innerWidth,
      h = this.canvas.clientHeight || innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = this.handCamera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.handCamera.updateProjectionMatrix();
  }
  update(state, selfId, yaw, pitch, dt, time, spectateId) {
    if (this.menuShade) this.menuShade.root.visible = false;
    this.offset = state.time - (state.receivedAt || time);
    const self = state.players.find((p) => p.id === selfId),
      target =
        state.players.find((p) => p.id === (spectateId || selfId)) || self;
    if (!self || target.x === undefined) return;
    const viewMonster = target.role === "monster";
    const curse = target.curse || 0;
    this.ambient.intensity = viewMonster
      ? 1.8
      : state.blackout > 0
        ? 0.06
        : 0.6;
    this.handLight.intensity = viewMonster
      ? 0.9
      : state.blackout > 0
        ? 0.04
        : 1.5;
    this.scene.fog.color.setHex(curse ? 0x020306 : 0x05080b);
    this.scene.fog.near = curse ? 0.8 : 6;
    this.scene.fog.far = curse ? 7 : 44;
    const known = new Set();
    for (const p of state.players) {
      known.add(p.id);
      let actor = this.actors.get(p.id);
      if (!actor) {
        actor = p.role === "monster" ? shade() : survivor();
        this.scene.add(actor.root);
        this.actors.set(p.id, actor);
      }
      if (p.x === undefined || p.hidden) {
        actor.root.visible = false;
        continue;
      }
      actor.root.visible = !(p.id === target.id && this.first && p.alive);
      const desired = new T.Vector3(p.x, 0, p.z);
      if (actor.root.position.distanceTo(desired) > 5)
        actor.root.position.copy(desired);
      else {
        actor.root.position.x = T.MathUtils.damp(
          actor.root.position.x,
          p.x,
          18,
          dt,
        );
        actor.root.position.z = T.MathUtils.damp(
          actor.root.position.z,
          p.z,
          18,
          dt,
        );
        if (p.alive) actor.root.position.y = 0;
      }
      actor.root.rotation.y = p.yaw;
      actor.update(p, time + this.offset);
    }
    for (const [id, a] of this.actors)
      if (!known.has(id)) {
        a.dispose();
        this.scene.remove(a.root);
        this.actors.delete(id);
      }
    const nearest = [...state.lights]
      .filter((l) => l.on)
      .sort(
        (a, b) =>
          Math.hypot(a.x - target.x, a.z - target.z) -
          Math.hypot(b.x - target.x, b.z - target.z),
      )
      .slice(0, 3)
      .map((l) => l.id);
    for (const l of state.lights) {
      const entry = this.lights.get(l.id);
      entry.fixture.material.emissiveIntensity = l.on ? 1.1 : 0.015;
      const sameRoom = clearLine(target, l, 2);
      entry.spot.intensity = l.on && sameRoom ? 80 : 0;
      entry.spot.castShadow = !this.low && nearest.includes(l.id);
    }
    for (const p of state.players) {
      if (p.role !== "survivor" || p.x === undefined) continue;
      let torch = this.torches.get(p.id);
      if (!torch) {
        torch = new T.SpotLight(0xe6ead7, 50, 13, 0.43, 0.45, 1.5);
        torch.castShadow = false;
        this.scene.add(torch, torch.target);
        this.torches.set(p.id, torch);
      }
      const y = p.crouch ? 0.8 : 1.45;
      torch.position.set(p.x, y, p.z);
      const a = p.id === selfId ? yaw : p.yaw,
        b = p.id === selfId ? pitch : p.pitch;
      torch.target.position.set(
        p.x - Math.sin(a) * 8,
        y + Math.sin(b) * 8,
        p.z - Math.cos(a) * 8,
      );
      torch.intensity = p.alive && p.flashlight && state.blackout <= 0 ? 55 : 0;
    }
    for (const [id, torch] of this.torches)
      if (!known.has(id)) {
        this.scene.remove(torch, torch.target);
        torch.dispose();
        this.torches.delete(id);
      }
    for (const task of state.tasks) {
      const m = this.taskMeshes.get(task.id);
      m.screen.material.color.setHex(task.done ? 0x6eb98d : 0x768f7d);
      m.screen.material.emissive.setHex(task.done ? 0x77df9a : 0x92bd9a);
    }
    const eyeHeight = viewMonster ? 2.15 : target.crouch ? 0.82 : 1.62;
    const center = new T.Vector3(target.x, eyeHeight, target.z);
    const actualYaw = spectateId ? target.yaw : yaw,
      actualPitch = spectateId ? target.pitch : pitch;
    const goal = this.first
      ? center.clone()
      : center
          .clone()
          .add(
            new T.Vector3(Math.sin(actualYaw) * 3, 1, Math.cos(actualYaw) * 3),
          );
    if (this.lastWarp !== target.warpAt || this.eye.distanceTo(goal) > 6) {
      this.eye.copy(goal);
      this.lastWarp = target.warpAt;
    } else this.eye.lerp(goal, 1 - Math.exp(-18 * dt));
    this.camera.position.copy(this.eye);
    if (this.first) this.camera.rotation.set(actualPitch, actualYaw, 0);
    else
      this.camera.lookAt(
        center
          .clone()
          .add(
            new T.Vector3(
              -Math.sin(actualYaw) * 5,
              Math.sin(actualPitch) * 5,
              -Math.cos(actualYaw) * 5,
            ),
          ),
      );
    this.camera.fov = T.MathUtils.damp(
      this.camera.fov,
      target.sprint ? 80 : viewMonster && target.travel > 0 ? 84 : 74,
      8,
      dt,
    );
    this.camera.updateProjectionMatrix();
    this.handCamera.fov = this.camera.fov;
    this.handCamera.updateProjectionMatrix();
    this.dust.material.opacity = state.blackout > 0 ? 0.05 : 0.25;
    this.renderer.autoClear = true;
    this.renderer.render(this.scene, this.camera);
    if (
      this.first &&
      !spectateId &&
      self.alive &&
      state.phase === "active" &&
      this.hand
    ) {
      this.hand.update(self, time + this.offset);
      this.renderer.autoClear = false;
      this.renderer.clearDepth();
      this.renderer.render(this.handScene, this.handCamera);
    }
  }
}
