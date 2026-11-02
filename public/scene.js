import * as T from "three";
import { EffectComposer } from "/vendor/postprocessing/EffectComposer.js";
import { RenderPass } from "/vendor/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "/vendor/postprocessing/UnrealBloomPass.js";
import { SMAAPass } from "/vendor/postprocessing/SMAAPass.js";
import { OutputPass } from "/vendor/postprocessing/OutputPass.js";
import { createKnight } from "./knight.js";
import { asset, fit } from "./assets.js";
import { battlefield } from "./world.js";
import { Effects } from "./effects.js";
import { TEAM } from "./combat.js";
import { followHeight } from "./camera.js";
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export class SceneView {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.scene = new T.Scene();
    this.scene.background = new T.Color(0x9faeaf);
    this.scene.fog = new T.Fog(0x9faeaf, 40, 130);
    this.scene.add(new T.HemisphereLight(0xdce4e5, 0x555948, 1.9));
    const sun = new T.DirectionalLight(0xffe2b6, 2.9);
    sun.position.set(-30, 55, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, {
      left: -42,
      right: 42,
      top: 48,
      bottom: -48,
      near: 1,
      far: 130,
    });
    sun.shadow.normalBias = 0.045;
    this.scene.add(sun);
    this.camera = new T.PerspectiveCamera(70, 1, 0.035, 220);
    this.camera.rotation.order = "YXZ";
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(
      new UnrealBloomPass(new T.Vector2(1, 1), 0.3, 0.4, 1.3),
    );
    this.composer.addPass(new SMAAPass());
    this.composer.addPass(new OutputPass());
    this.effects = new Effects(this.scene);
    this.actors = new Map();
    this.projectiles = new Map();
    this.mapRoot = new T.Group();
    this.scene.add(this.mapRoot);
    this.first = true;
    this.low = false;
    this.height = NaN;
    this.eye = V(0, 2, 32);
    this.ray = new T.Raycaster();
    this.solids = [];
    this.loaded = false;
    this.previewKey = "";
    this.resize();
  }
  material(c, extra = {}) {
    return new T.MeshStandardMaterial({ color: c, roughness: 0.92, ...extra });
  }
  box(x, y, z, w, h, d, c, rx = 0, ry = 0, rz = 0) {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), this.material(c));
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = m.receiveShadow = true;
    this.mapRoot.add(m);
    return m;
  }
  terrain() {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#879175";
    ctx.fillRect(0, 0, 512, 512);
    let s = 51;
    const r = () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
    for (let i = 0; i < 12000; i++) {
      ctx.fillStyle = i % 3 ? "#34402f18" : "#d1ccb821";
      ctx.fillRect(r() * 512, r() * 512, 2 + r() * 8, 1 + r() * 5);
    }
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(16, 20);
    return t;
  }
  loadMap() {
    if (this.loaded) return;
    this.loaded = true;
    const world = battlefield(),
      grass = this.terrain();
    for (const b of world.boxes) {
      const m = this.box(
        b.x,
        b.y,
        b.z,
        b.w,
        b.h,
        b.d,
        b.color,
        b.rx,
        b.ry,
        b.rz,
      );
      this.solids.push(m);
      if (b.tag === "ground") m.material.map = grass;
      if (["castle", "tower", "ruin", "gate"].includes(b.tag)) {
        if (b.w > b.d) {
          const count = Math.ceil(b.w / 3.2);
          for (let i = 0; i < count; i++) {
            const w = b.w / count,
              tile = fit("wall", w, b.h, 0.4);
            tile.position.set(
              b.x - b.w / 2 + w * (i + 0.5),
              b.y,
              b.z + (b.z > 0 ? -1 : 1) * (b.d / 2 + 0.01),
            );
            this.mapRoot.add(tile);
          }
        } else {
          const count = Math.ceil(b.d / 3.2);
          for (let i = 0; i < count; i++) {
            const d = b.d / count,
              tile = fit("wall", d, b.h, 0.4);
            tile.rotation.y = Math.PI / 2;
            tile.position.set(
              b.x + (b.x > 0 ? -1 : 1) * (b.w / 2 + 0.01),
              b.y,
              b.z - b.d / 2 + d * (i + 0.5),
            );
            this.mapRoot.add(tile);
          }
        }
      }
    }
    for (const team of [-1, 1]) {
      for (const side of [-1, 1]) {
        const tower = asset("pillar", 5.8);
        tower.position.set(side * 7.3, 2.9, team * 34.7);
        this.mapRoot.add(tower);
        const torch = asset("torch", 1.25);
        torch.position.set(side * 5.2, 2.2, team * 36.8);
        this.mapRoot.add(torch);
        const flame = new T.Mesh(
          new T.SphereGeometry(0.13, 10, 8),
          new T.MeshBasicMaterial({ color: 0xffb663 }),
        );
        flame.position.set(side * 5.2, 2.85, team * 36.8);
        this.mapRoot.add(flame);
      }
      const cloth = new T.Mesh(
        new T.PlaneGeometry(2.5, 4, 8, 12),
        this.material(team > 0 ? TEAM.blue.color : TEAM.red.color, {
          side: T.DoubleSide,
        }),
      );
      cloth.position.set(0, 7, team * 37.9);
      this.mapRoot.add(cloth);
      for (let i = 0; i < 12; i++) {
        const stone = fit("floor", 3.35, 0.04, 2.45);
        stone.position.set(
          ((i % 3) - 1) * 3.4,
          0.02,
          team * (28 + Math.floor(i / 3) * 2.5),
        );
        this.mapRoot.add(stone);
      }
      for (const side of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          this.box(
            side * (18 + i * 3),
            0.65,
            team * 30,
            1.8,
            1.3,
            1.8,
            0x76654c,
          );
          this.box(
            side * (18 + i * 3),
            1.35,
            team * 30,
            1.9,
            0.1,
            1.9,
            0x988466,
          );
        }
      }
    }
    const mountains = new T.InstancedMesh(
        new T.IcosahedronGeometry(1, 1),
        this.material(0x687979),
        45,
      ),
      matrix = new T.Matrix4();
    for (let i = 0; i < 45; i++) {
      const angle = (i * Math.PI * 2) / 45;
      matrix.compose(
        V(Math.sin(angle) * 105, -8, Math.cos(angle) * 115),
        new T.Quaternion(),
        V(18 + (i % 3) * 7, 20 + (i % 4) * 7, 18),
      );
      mountains.setMatrixAt(i, matrix);
    }
    this.mapRoot.add(mountains);
    const trees = new T.InstancedMesh(
      new T.ConeGeometry(2.7, 9, 9),
      this.material(0x526455),
      40,
    );
    for (let i = 0; i < 40; i++) {
      const side = i % 2 ? -1 : 1;
      matrix.compose(
        V(side * (41 + (i % 5) * 3), 2, -45 + ((i * 7) % 95)),
        new T.Quaternion(),
        V(1, 0.8 + (i % 3) * 0.2, 1),
      );
      trees.setMatrixAt(i, matrix);
    }
    this.mapRoot.add(trees);
    this.mapRoot.updateMatrixWorld(true);
  }
  addActor(p) {
    const a = createKnight(p);
    this.scene.add(a.root, a.weaponRoot, a.shieldRoot);
    this.actors.set(p.id, a);
    return a;
  }
  preview(team, weapon, dt, time) {
    this.loadMap();
    if (this.previewKey !== team + weapon) {
      if (this.previewActor) {
        this.previewActor.dispose();
        this.scene.remove(
          this.previewActor.root,
          this.previewActor.weaponRoot,
          this.previewActor.shieldRoot,
        );
      }
      this.previewActor = this.addActor({ id: "preview", team, weapon });
      this.actors.delete("preview");
      this.previewKey = team + weapon;
    }
    const p = {
      team,
      weapon,
      x: 4,
      y: 0,
      z: 30,
      yaw: Math.PI - 0.2,
      pitch: 0,
      speed: 0,
      alive: true,
      attack: null,
      blocking: false,
    };
    this.previewActor.root.visible = true;
    this.previewActor.update(p, time, dt, false);
    this.camera.position.set(5.5, 1.6, 34);
    this.camera.lookAt(4, 1.1, 30);
    this.camera.fov = 48;
    this.camera.updateProjectionMatrix();
    this.effects.update(dt);
    this.draw();
  }
  update(state, id, yaw, pitch, dt, now, spectateId) {
    this.loadMap();
    if (this.previewActor) {
      this.previewActor.root.visible = false;
      this.previewActor.weaponRoot.visible = false;
      this.previewActor.shieldRoot.visible = false;
    }
    const self = state.players.find((p) => p.id === id),
      target = state.players.find((p) => p.id === (spectateId || id)) || self;
    if (!target) return;
    const time =
        state.time + Math.min(0.15, Math.max(0, now - state.receivedAt)),
      present = new Set();
    for (const p of state.players) {
      present.add(p.id);
      let a = this.actors.get(p.id);
      if (!a) {
        a = this.addActor(p);
        a.visual = { x: p.x, y: p.y, z: p.z };
      }
      for (const axis of ["x", "y", "z"])
        a.visual[axis] =
          Math.abs(a.visual[axis] - p[axis]) > 12
            ? p[axis]
            : T.MathUtils.damp(a.visual[axis], p[axis], 20, dt);
      const render = { ...p, ...a.visual };
      a.update(
        render,
        time,
        dt,
        this.first && p.id === target.id && p.alive && !p.rag,
        p.id !== target.id && Math.hypot(p.x - target.x, p.z - target.z) > 18,
      );
      a.root.visible = true;
    }
    for (const [key, a] of this.actors)
      if (!present.has(key)) {
        a.dispose();
        this.scene.remove(a.root, a.weaponRoot, a.shieldRoot);
        this.actors.delete(key);
      }
    for (const [key, m] of this.projectiles)
      if (!state.projectiles.some((b) => b.id === key)) {
        m.removeFromParent();
        m.geometry.dispose();
        m.material.dispose();
        this.projectiles.delete(key);
      }
    for (const b of state.projectiles) {
      let m = this.projectiles.get(b.id);
      if (!m) {
        m = new T.Mesh(
          new T.SphereGeometry(0.17, 12, 10),
          new T.MeshBasicMaterial({ color: 0xffb451 }),
        );
        m.material.color.multiplyScalar(3);
        this.scene.add(m);
        this.projectiles.set(b.id, m);
      }
      m.position.set(b.x, b.y, b.z);
      if (Math.random() < dt * 50)
        this.effects.burst(b.x, b.y, b.z, 0xffa447, 2, 1);
    }
    const actor = this.actors.get(target.id),
      position = actor?.visual || target,
      down = !!target.rag,
      first = this.first && target.alive && !down,
      rawY = position.y + (down ? 0.8 : 1.45);
    this.height = followHeight(this.height, rawY, {
      grounded: target.grounded,
      ragdoll: down,
      dt,
      teleport: this.eye.distanceTo(V(position.x, rawY, position.z)) > 15,
    });
    const center = V(position.x, this.height, position.z),
      local = target.id === id,
      viewYaw = local ? yaw : target.yaw,
      viewPitch = local ? pitch : target.pitch,
      goal = first
        ? center.clone()
        : center
            .clone()
            .add(V(Math.sin(viewYaw) * 4.8, 1.5, Math.cos(viewYaw) * 4.8));
    if (!first) {
      const d = goal.clone().sub(center),
        len = d.length();
      this.ray.set(center, d.normalize());
      this.ray.far = len;
      const hit = this.ray.intersectObjects(this.solids, false)[0];
      if (hit)
        goal
          .copy(center)
          .addScaledVector(d, Math.max(0.35, hit.distance - 0.2));
    }
    if (this.eye.distanceTo(goal) > 15) this.eye.copy(goal);
    else this.eye.lerp(goal, 1 - Math.exp(-18 * dt));
    this.camera.position.copy(this.eye);
    if (first) this.camera.rotation.set(viewPitch, viewYaw, 0);
    else
      this.camera.lookAt(
        center
          .clone()
          .add(
            V(
              -Math.sin(viewYaw) * 2,
              Math.sin(viewPitch) * 3,
              -Math.cos(viewYaw) * 2,
            ),
          ),
      );
    this.camera.fov = 70;
    this.camera.updateProjectionMatrix();
    this.effects.update(dt);
    this.draw();
  }
  clearSession() {
    for (const a of this.actors.values()) {
      a.dispose();
      this.scene.remove(a.root, a.weaponRoot, a.shieldRoot);
    }
    this.actors.clear();
    this.height = NaN;
    this.effects.clear();
  }
  draw() {
    if (this.low) this.renderer.render(this.scene, this.camera);
    else this.composer.render();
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
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.composer.setSize(w, h);
  }
}
