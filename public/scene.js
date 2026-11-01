import { Hands } from "./hands.js";
import { dressEnvironment, batchEnvironment } from "./environment.js";
import * as T from "three";
import { makeWorld } from "./world.js";
import { createActor } from "./actors.js";
import { prop } from "./assets.js";
export class Arena {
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
    this.renderer.toneMappingExposure = 1.15;
    this.scene = new T.Scene();
    this.scene.background = new T.Color(0x1e3039);
    this.scene.fog = new T.Fog(0x1e3039, 32, 100);
    this.ambient = new T.HemisphereLight(0xa5c9dc, 0x405443, 2.2);
    this.scene.add(this.ambient);
    this.moon = new T.DirectionalLight(0xc3d7ec, 2.5);
    this.moon.position.set(-25, 55, 20);
    this.moon.castShadow = true;
    this.moon.shadow.mapSize.set(2048, 2048);
    Object.assign(this.moon.shadow.camera, {
      left: -45,
      right: 45,
      top: 40,
      bottom: -40,
      far: 120,
    });
    this.moon.shadow.normalBias = 0.05;
    this.scene.add(this.moon);
    this.camera = new T.PerspectiveCamera(66, 1, 0.045, 180);
    this.camera.rotation.order = "YXZ";
    this.mapRoot = new T.Group();
    this.scene.add(this.mapRoot);
    this.actors = new Map();
    this.dynamic = new T.Group();
    this.scene.add(this.dynamic);
    this.traps = new Map();
    this.projectiles = new Map();
    this.low = false;
    this.first = false;
    this.distance = 4.3;
    this.eye = new T.Vector3(0, 3, 25);
    this.tasks = new Map();
    this.pallets = new Map();
    this.lamps = [];
    this.fp = new T.Group();
    this.scene.add(this.fp);
    this.torch = new T.SpotLight(0xfff0cf, 35, 23, 0.48, 0.55, 1.3);
    this.scene.add(this.torch, this.torch.target);
    this.resize();
  }
  mat(c, extra = {}) {
    return new T.MeshStandardMaterial({ color: c, roughness: 0.85, ...extra });
  }
  box(root, x, y, z, w, h, d, c, extra = {}) {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), this.mat(c, extra));
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    root.add(m);
    return m;
  }
  label(text, width = 3, color = "#cbd8cc") {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 96;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#142327d9";
    ctx.fillRect(0, 0, 512, 96);
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "500 27px Arial";
    ctx.fillText(text, 256, 49, 490);
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    const m = new T.Sprite(
      new T.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }),
    );
    m.scale.set(width, (width * 96) / 512, 1);
    return m;
  }
  clearMap() {
    for (const child of [...this.mapRoot.children]) {
      child.traverse((o) => {
        if (!o.userData.shared && !child.userData.shared) {
          o.geometry?.dispose();
          if (o.material && !o.userData.shared) {
            const ms = Array.isArray(o.material) ? o.material : [o.material];
            for (const m of ms) {
              m.map?.dispose();
              m.dispose();
            }
          }
        }
      });
      this.mapRoot.remove(child);
    }
    for (const l of this.lamps) {
      this.scene.remove(l, l.target);
      l.dispose?.();
    }
    this.lamps = [];
    this.tasks.clear();
    this.pallets.clear();
  }
  loadMap(id) {
    if (this.mapId === id) return;
    this.clearMap();
    this.mapId = id;
    this.world = makeWorld(id);
    const w = this.world,
      forest = id === "pinewatch";
    this.scene.background.setHex(forest ? 0x22373d : 0x28353f);
    this.scene.fog.color.copy(this.scene.background);
    this.box(
      this.mapRoot,
      0,
      -0.2,
      0,
      w.width + 25,
      0.4,
      w.depth + 25,
      forest ? 0x405344 : 0x495050,
    );
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = forest ? "#78846b" : "#747b79";
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4500; i++) {
      ctx.fillStyle = i % 2 ? "#20352a18" : "#d4d7b318";
      const hash = Math.sin(i * 12.9898) * 43758.5453;
      const hash2 = Math.sin(i * 78.233) * 19347.283;
      ctx.fillRect(
        (hash - Math.floor(hash)) * 256,
        (hash2 - Math.floor(hash2)) * 256,
        2,
        2,
      );
    }
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(30, 26);
    this.mapRoot.children[0].material.map = tex;
    for (const building of w.buildings) {
      const wallColor = forest ? 0x84755c : 0x7b8787;
      this.box(
        this.mapRoot,
        building.x,
        0.045,
        building.z,
        building.w,
        0.09,
        building.d,
        forest ? 0x7a705c : 0x6c7777,
      );
      for (const z of [-1, 1]) {
        this.box(
          this.mapRoot,
          building.x,
          building.h + 0.1,
          building.z + (z * building.d) / 4,
          building.w + 0.5,
          0.25,
          building.d / 2 + 0.3,
          forest ? 0x4e5d54 : 0x4c5c63,
        ).rotation.x = z * 0.12;
      }
      const sourceLabel = this.label(building.label, 3);
      const sign = new T.Mesh(
        new T.PlaneGeometry(3, 0.5),
        new T.MeshBasicMaterial({
          map: sourceLabel.material.map,
          transparent: true,
        }),
      );
      sourceLabel.material.dispose();
      sign.position.set(building.x, 2.65, building.z + building.d / 2 + 0.4);
      this.mapRoot.add(sign);
    }
    for (const wall of w.walls) {
      if (["prop", "generator", "furniture"].includes(wall.style)) continue;
      let c =
        wall.style === "wood"
          ? 0x7a6b53
          : wall.style === "metal"
            ? 0x62747a
            : wall.style === "container"
              ? 0x596e75
              : wall.style === "fence"
                ? 0x67785f
                : 0x72634b;
      this.box(
        this.mapRoot,
        wall.x,
        wall.h / 2,
        wall.z,
        wall.w,
        wall.h,
        wall.d,
        c,
      );
      if (wall.style === "wood" || wall.style === "metal") {
        const horizontal = wall.w > wall.d;
        for (let y = 0.2; y < wall.h; y += 0.34)
          this.box(
            this.mapRoot,
            wall.x,
            y,
            wall.z,
            horizontal ? wall.w + 0.015 : wall.w + 0.02,
            0.015,
            horizontal ? wall.d + 0.02 : wall.d + 0.015,
            forest ? 0x4e4a3f : 0x485a62,
          );
      }
      if (wall.style === "container")
        for (
          let x = wall.x - wall.w / 2 + 0.3;
          x < wall.x + wall.w / 2;
          x += 0.5
        )
          this.box(
            this.mapRoot,
            x,
            wall.h / 2,
            wall.z + wall.d / 2 + 0.025,
            0.035,
            wall.h,
            0.04,
            0x849394,
          );
    }
    for (const p of w.props) {
      const m = prop(p.asset, p.h);
      m.position.set(p.x, 0, p.z);
      m.rotation.y = p.rotation;
      this.mapRoot.add(m);
    }
    for (const task of w.generators) {
      const m = prop("generator", 1.35);
      m.position.set(task.x, 0, task.z);
      this.mapRoot.add(m);
      const lamp = this.box(
        this.mapRoot,
        task.x,
        1.2,
        task.z + 0.45,
        0.18,
        0.1,
        0.03,
        0xd6b26a,
        { emissive: 0xd6b26a, emissiveIntensity: 1.5 },
      );
      const label = this.label("GENERATOR / " + task.label, 3.3);
      label.position.set(task.x, 2.3, task.z);
      this.mapRoot.add(label);
      lamp.userData.live = true;
      this.tasks.set(task.id, { m, lamp, label });
    }
    for (const p of w.pallets) {
      const root = new T.Group();
      root.position.set(p.x, 0, p.z);
      root.rotation.y = p.rotation;
      const model = new T.Group();
      model.position.x = -1.1;
      for (let i = 0; i < 5; i++)
        this.box(model, i * 0.5, 0.7, 0, 0.4, 1.4, 0.12, 0x9e8562);
      this.box(model, 1, 0.3, 0.02, 2.5, 0.13, 0.18, 0x62583e);
      this.box(model, 1, 1.1, 0.02, 2.5, 0.13, 0.18, 0x62583e);
      root.add(model);
      this.mapRoot.add(root);
      this.pallets.set(p.id, { root, model });
    }
    for (const v of w.vaults) {
      const label = this.label("SPACE / VAULT", 2.1);
      label.position.set(v.x, 1.6, v.z);
      this.mapRoot.add(label);
    }
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4,
        x = Math.cos(angle) * 28,
        z = Math.sin(angle) * 25;
      this.box(this.mapRoot, x, 1.6, z, 0.1, 3.2, 0.1, 0x3b4545);
      const bulb = this.box(this.mapRoot, x, 3.2, z, 0.4, 0.15, 0.4, 0xf3d59d, {
        emissive: 0xf3d59d,
        emissiveIntensity: 2,
      });
      const light = new T.PointLight(0xffd5a1, 18, 10, 1.6);
      light.position.set(x, 3.15, z);
      this.scene.add(light);
      this.lamps.push(light);
    }
    for (let i = 0; i < 34; i++) {
      const angle = (i * Math.PI * 2) / 34,
        x = Math.cos(angle) * (w.width / 2 + 3),
        z = Math.sin(angle) * (w.depth / 2 + 3);
      const t = prop(forest ? "tree_pine_tall" : "tree_dark", forest ? 9 : 7);
      t.position.set(x, 0, z);
      t.rotation.y = angle;
      this.mapRoot.add(t);
    }
    dressEnvironment(this);
    batchEnvironment(this);
    for (const [i, light] of this.lamps.entries())
      light.visible = !this.low || i % 2 === 0;
    if (this.low) this.ambient.intensity = 1.9;
    this.mapRoot.updateMatrixWorld(true);
    this.cameraSolids = [];
    this.mapRoot.traverse((o) => {
      if (o.isMesh) this.cameraSolids.push(o);
    });
    this.cameraRay ||= new T.Raycaster();
  }
  preview(character, role, skin, dt, time) {
    this.loadMap("pinewatch");
    const key = role + character + skin;
    if (this.previewKey !== key) {
      if (this.previewActor) {
        this.previewActor.dispose();
        this.scene.remove(this.previewActor.root);
      }
      this.previewActor = createActor({ role, character, skin });
      this.scene.add(this.previewActor.root);
      this.previewKey = key;
    }
    this.previewActor.root.visible = true;
    const actor = this.previewActor;
    actor.root.position.set(6, 0, 21);
    actor.root.rotation.y = -0.5;
    actor.update(
      {
        alive: true,
        speed: 0,
        attackAt: -999,
        hitAt: -999,
        vaultAt: -999,
        vaultUntil: 0,
      },
      time,
      dt,
      false,
    );
    this.camera.position.set(6, 1.5, 17.3);
    this.camera.lookAt(6, 1.1, 21);
    this.camera.fov = 45;
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);
  }
  update(state, id, yaw, pitch, dt, time, spectateId) {
    if (this.previewActor) this.previewActor.root.visible = false;
    this.loadMap(state.mapId);
    const self = state.players.find((p) => p.id === id),
      target = state.players.find((p) => p.id === (spectateId || id)) || self;
    if (!target) return;
    const renderTime =
      state.time + Math.max(0, Math.min(0.15, time - state.receivedAt));
    const known = new Set();
    for (const p of state.players) {
      known.add(p.id);
      let actor = this.actors.get(p.id);
      const key = p.character + p.skin;
      if (!actor || actor.key !== key) {
        if (actor) {
          actor.dispose();
          this.scene.remove(actor.root);
        }
        actor = createActor(p);
        actor.key = key;
        this.actors.set(p.id, actor);
        this.scene.add(actor.root);
        actor.root.position.set(p.x, 0, p.z);
      }
      actor.root.visible = !(this.first && p.id === target.id && p.alive);
      actor.root.position.x = T.MathUtils.damp(
        actor.root.position.x,
        p.x,
        20,
        dt,
      );
      actor.root.position.z = T.MathUtils.damp(
        actor.root.position.z,
        p.z,
        20,
        dt,
      );
      actor.root.rotation.y = p.yaw;
      actor.update(
        p,
        renderTime,
        dt,
        this.first && p.id === target.id && p.alive,
      );
    }
    for (const [key, a] of this.actors)
      if (!known.has(key)) {
        a.dispose();
        this.scene.remove(a.root);
        this.actors.delete(key);
      }
    for (const task of state.tasks) {
      const e = this.tasks.get(task.id);
      const alert = task.alertUntil > state.time;
      e.lamp.material.color.setHex(
        alert ? 0xff5533 : task.done ? 0x93d9ac : 0xd6b26a,
      );
      e.lamp.material.emissive.setHex(
        alert ? 0xff5533 : task.done ? 0x93d9ac : 0xd6b26a,
      );
      if (e.alert) {
        e.alert.visible = self.role === "killer" && alert;
        e.alert.material.opacity = 0.65 + Math.sin(time * 7) * 0.3;
      }
      if (e.screen)
        e.screen.material.color.setHex(
          alert ? 0xff6655 : task.done ? 0x81e6aa : 0xffffff,
        );
      e.label.visible = false;
      e.label.material.opacity = task.done
        ? 0.3
        : Math.hypot(task.x - target.x, task.z - target.z) < 9
          ? 1
          : 0;
    }
    for (const p of state.pallets) {
      const e = this.pallets.get(p.id);
      e.root.visible = p.state !== "broken";
      e.model.rotation.x = T.MathUtils.damp(
        e.model.rotation.x,
        p.state === "down" ? -Math.PI / 2 : 0,
        15,
        dt,
      );
    }
    for (const [key, m] of this.traps)
      if (!state.traps.some((t) => t.id === key)) {
        this.scene.remove(m);
        m.geometry.dispose();
        m.material.dispose();
        this.traps.delete(key);
      }
    for (const trap of state.traps) {
      if (!this.traps.has(trap.id)) {
        const m = new T.Mesh(
          new T.TorusGeometry(0.4, 0.07, 6, 14),
          this.mat(0x8e8275, { metalness: 0.5 }),
        );
        m.rotation.x = Math.PI / 2;
        m.position.set(trap.x, 0.08, trap.z);
        this.scene.add(m);
        this.traps.set(trap.id, m);
      }
    }
    for (const [key, m] of this.projectiles)
      if (!state.projectiles.some((t) => t.id === key)) {
        this.scene.remove(m);
        this.projectiles.delete(key);
      }
    for (const b of state.projectiles) {
      let m = this.projectiles.get(b.id);
      if (!m) {
        m = prop("sword", 0.45);
        this.scene.add(m);
        this.projectiles.set(b.id, m);
      }
      m.position.set(b.x, 1.1, b.z);
      m.rotation.set(Math.PI / 2, time * 18, 0);
    }
    const steps =
      self.role === "killer" && self.trackUntil > state.time
        ? state.footprints
        : [];
    for (let i = 0; i < Math.max(steps.length, this.fp.children.length); i++) {
      let m = this.fp.children[i];
      if (!m) {
        m = new T.Mesh(
          new T.CircleGeometry(0.12, 8),
          new T.MeshBasicMaterial({
            color: 0xc88e77,
            transparent: true,
            opacity: 0.65,
          }),
        );
        m.rotation.x = -Math.PI / 2;
        this.fp.add(m);
      }
      m.visible = i < steps.length;
      if (m.visible) m.position.set(steps[i].x, 0.025, steps[i].z);
    }
    const local = target.id === id,
      viewYaw = local ? yaw : target.yaw,
      viewPitch = local ? pitch : target.pitch,
      eyeHeight = target.role === "killer" ? 1.74 : target.crouch ? 0.95 : 1.5;
    const center = new T.Vector3(
        target.x,
        (target.y || 0) + eyeHeight,
        target.z,
      ),
      goal = this.first
        ? center.clone()
        : center
            .clone()
            .add(
              new T.Vector3(
                Math.sin(viewYaw) * this.distance,
                1.25,
                Math.cos(viewYaw) * this.distance,
              ),
            );
    let obstructed = false;
    if (!this.first) {
      const d = goal.clone().sub(center),
        distance = d.length();
      this.cameraRay.set(center, d.normalize());
      this.cameraRay.near = 0.08;
      this.cameraRay.far = distance + 0.2;
      const hit = this.cameraRay.intersectObjects(this.cameraSolids, false)[0];
      if (hit) {
        goal.copy(center).addScaledVector(d, Math.max(0.4, hit.distance - 0.3));
        obstructed = true;
      }
    }
    if (obstructed || this.eye.distanceTo(goal) > 9) this.eye.copy(goal);
    else this.eye.lerp(goal, 1 - Math.exp(-16 * dt));
    if (!this.first && this.eye.distanceTo(center) < 0.95)
      this.actors.get(target.id)?.update(target, renderTime, 0, true);
    this.camera.position.copy(this.eye);
    if (this.first) {
      this.camera.rotation.order = "YXZ";
      this.camera.rotation.set(viewPitch, viewYaw, 0);
    } else
      this.camera.lookAt(
        center
          .clone()
          .add(
            new T.Vector3(
              -Math.sin(viewYaw) * 2.5,
              viewPitch * 2,
              -Math.cos(viewYaw) * 2.5,
            ),
          ),
      );
    this.torch.visible = !!target.flashlight && target.alive;
    this.torch.position.copy(center);
    this.torch.target.position
      .copy(center)
      .add(
        new T.Vector3(
          -Math.sin(viewYaw) * 10,
          viewPitch * 7,
          -Math.cos(viewYaw) * 10,
        ),
      );
    this.camera.fov = T.MathUtils.damp(
      this.camera.fov,
      target.sprint ? 74 : 66,
      9,
      dt,
    );
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);
    if (this.first && target.alive) {
      this.hands ||= new Hands();
      this.hands.update(target, renderTime, dt, this.camera.aspect);
      this.hands.render(this.renderer);
    }
  }
  quality(low) {
    this.low = low;
    for (const [i, light] of this.lamps.entries())
      light.visible = !low || i % 2 === 0;
    this.ambient.intensity = low ? 1.9 : 1.5;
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
  }
}
