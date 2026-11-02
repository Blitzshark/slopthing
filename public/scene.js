import * as T from "three";
import { model, rig, template, gun } from "./assets.js";
import { dimensions, rayBox, GUNS, HUNTER_ROOM } from "./hunt-world.js";
import { Hands } from "./hands.js";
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
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    this.scene = new T.Scene();
    this.scene.background = new T.Color("#a9c4b7");
    this.scene.fog = new T.Fog("#a9c4b7", 45, 110);
    this.scene.add(new T.HemisphereLight(0xdceee5, 0x566044, 2.3));
    this.sun = new T.DirectionalLight(0xffe2ae, 3);
    this.sun.position.set(-20, 32, 15);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, {
      left: -30,
      right: 30,
      top: 30,
      bottom: -30,
      near: 1,
      far: 90,
    });
    this.sun.shadow.bias = -0.0004;
    this.scene.add(this.sun);
    this.camera = new T.PerspectiveCamera(68, 1, 0.05, 150);
    this.camera.rotation.order = "YXZ";
    this.world = new T.Group();
    this.scene.add(this.world);
    this.entities = new Map();
    this.trails = [];
    this.rockets = new Map();
    this.bursts = [];
    this.hands = new Hands();
    this.seed = null;
    this.state = null;
    this.previewTime = 0;
    this.camera.position.set(26, 18, 28);
    this.camera.lookAt(0, 0, 0);
    addEventListener("resize", () => this.resize());
    this.resize();
  }
  resize() {
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
  }
  low(value) {
    this.renderer.shadowMap.enabled = !value;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, value ? 1 : 1.5));
    this.resize();
  }
  clear() {
    while (this.world.children.length) {
      const o = this.world.children[0];
      this.world.remove(o);
      o.traverse((n) => {
        if (n.isMesh) {
          n.geometry?.dispose();
          if (Array.isArray(n.material)) n.material.forEach((m) => m.dispose());
          else n.material?.dispose();
        }
      });
    }
    this.entities.clear();
  }
  box(w, h, d, color, x, y, z) {
    const m = new T.Mesh(
      new T.BoxGeometry(w, h, d),
      new T.MeshStandardMaterial({ color, roughness: 0.9 }),
    );
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    this.world.add(m);
    return m;
  }
  map(data) {
    if (this.seed === data.seed) return;
    this.seed = data.seed;
    this.clear();
    const palettes = [
      ["#a9ad88", "#b6b096", "#776e57"],
      ["#98ad80", "#d1c5a1", "#6b826a"],
      ["#8f9e97", "#aeb7b2", "#617c83"],
    ];
    const [ground, wall, trim] = palettes[data.theme];
    this.box(51, 0.3, 51, ground, 0, -0.15, 0);
    for (const w of data.walls) {
      if (w.type === "truck") {
        const truck = model("truck", w.w, w.h, w.d);
        truck.position.set(w.x, 0, w.z);
        this.world.add(truck);
        continue;
      }
      this.box(w.w, w.h, w.d, wall, w.x, w.h / 2, w.z);
      this.box(w.w + 0.2, 0.16, w.d + 0.2, trim, w.x, w.h + 0.08, w.z);
      if (w.type === "stall") {
        for (const side of [-1, 1])
          this.box(
            0.12,
            2.5,
            0.12,
            trim,
            w.x + side * (w.w / 2 - 0.15),
            1.25,
            w.z,
          );
        this.box(
          w.w + 0.3,
          0.14,
          w.d + 0.5,
          data.theme === 2 ? "#597c86" : "#c4a56b",
          w.x,
          2.5,
          w.z,
        );
      } else if (w.w < 10 && w.d < 10 && w.h > 2) {
        this.box(w.w + 0.5, 0.25, w.d + 0.5, trim, w.x, w.h + 0.3, w.z);
        for (const side of [-1, 1]) {
          this.box(
            1.2,
            1.1,
            0.08,
            "#354b49",
            w.x + side * 1.4,
            1.9,
            w.z + w.d / 2 + 0.05,
          );
          this.box(
            1.3,
            0.1,
            0.2,
            trim,
            w.x + side * 1.4,
            1.3,
            w.z + w.d / 2 + 0.1,
          );
        }
      }
    }
    // Narrow paving strips connect the courtyards; surrounding silhouettes provide depth.
    for (const v of [-7.5, 7.5]) {
      this.box(3, 0.015, 49, "#c1ba9d", v, 0.01, 0);
      this.box(49, 0.016, 3, "#c1ba9d", 0, 0.015, v);
    }
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2,
        r = 54 + (i % 3) * 5;
      this.box(
        5 + (i % 4),
        5 + (i % 5) * 2,
        6,
        trim,
        Math.sin(a) * r,
        2.5 + (i % 5),
        Math.cos(a) * r,
      );
    }
    const room = HUNTER_ROOM;
    this.readyWalls = [
      {
        x: room.x - room.w / 2,
        z: room.z,
        w: 0.25,
        d: room.d,
        h: room.h,
        y: room.h / 2,
      },
      {
        x: room.x + room.w / 2,
        z: room.z,
        w: 0.25,
        d: room.d,
        h: room.h,
        y: room.h / 2,
      },
      {
        x: room.x,
        z: room.z - room.d / 2,
        w: room.w,
        d: 0.25,
        h: room.h,
        y: room.h / 2,
      },
      {
        x: room.x,
        z: room.z + room.d / 2,
        w: room.w,
        d: 0.25,
        h: room.h,
        y: room.h / 2,
      },
      { x: room.x, z: room.z, w: room.w, d: room.d, h: 0.2, y: room.h },
    ];
    this.box(room.w, 0.25, room.d, "#384744", room.x, -0.125, room.z);
    for (const w of this.readyWalls)
      this.box(w.w, w.h, w.d, "#283c3d", w.x, w.y, w.z);
    this.box(2.1, 2.7, 0.1, "#63736b", 0, 1.35, room.z - room.d / 2 + 0.16);
    this.box(8, 0.12, 0.7, "#67756b", 0, 0.85, room.z + room.d / 2 - 0.6);
    for (const x of [-3.4, 3.4])
      this.box(0.15, 0.85, 0.6, "#434f46", x, 0.425, room.z + room.d / 2 - 0.6);
    for (const [i, key] of [
      "pistol",
      "akm",
      "shotgun",
      "sniper",
      "rpg",
      "bazooka",
    ].entries()) {
      const item = gun(key);
      item.position.set(-4.5 + i * 1.8, 1.9, room.z + room.d / 2 - 0.35);
      item.rotation.y = Math.PI / 2;
      this.world.add(item);
    }
    for (const [i, key] of ["gun_case", "gun_case_weapons"].entries()) {
      const c = model(key, 1.8, 0.35, 0.65);
      c.position.set(-2.5 + i * 4.5, 0.92, room.z + room.d / 2 - 0.7);
      this.world.add(c);
    }

    const lamp = new T.PointLight(0xffe5b8, 12, 14, 2);
    lamp.position.set(0, 3, room.z);
    this.world.add(lamp);
    const signCanvas = document.createElement("canvas");
    signCanvas.width = 1024;
    signCanvas.height = 256;
    const ctx = signCanvas.getContext("2d");
    ctx.fillStyle = "#1c2a2c";
    ctx.fillRect(0, 0, 1024, 256);
    ctx.textAlign = "center";
    ctx.fillStyle = "#dfd2a9";
    ctx.font = "bold 62px sans-serif";
    ctx.fillText("HUNTER READY ROOM", 512, 105);
    ctx.font = "30px sans-serif";
    ctx.fillStyle = "#a8c0b3";
    ctx.fillText("DEPLOYMENT BEGINS WHEN HIDING TIME ENDS", 512, 173);
    const sign = new T.Mesh(
      new T.PlaneGeometry(4, 0.6),
      new T.MeshBasicMaterial({
        map: Object.assign(new T.CanvasTexture(signCanvas), {
          colorSpace: T.SRGBColorSpace,
        }),
        toneMapped: false,
      }),
    );
    sign.position.set(0, 3.08, room.z - room.d / 2 + 0.32);
    this.world.add(sign);
    for (const [x, z] of [
      [-22, -22],
      [-22, 22],
      [22, -22],
      [22, 22],
    ]) {
      this.box(0.2, 3, 0.2, trim, x, 1.5, z);
      const l = new T.Mesh(
        new T.SphereGeometry(0.25, 10, 8),
        new T.MeshStandardMaterial({
          color: 0xffe4ad,
          emissive: 0xffb95a,
          emissiveIntensity: 1.5,
        }),
      );
      l.position.set(x, 3, z);
      this.world.add(l);
    }
  }
  entity(id, kind, scale = 1) {
    let e = this.entities.get(id);
    if (e?.kind !== kind) {
      if (e) {
        this.world.remove(e.root);
        e.root.traverse((o) => {
          if (o.isMesh) {
            o.geometry?.dispose();
            if (Array.isArray(o.material))
              o.material.forEach((m) => m.dispose());
            else o.material?.dispose();
          }
        });
      }
      const root = new T.Group();
      let visual,
        mixer = null;
      if (kind === "human") {
        visual = rig("human_survivor", 1.8);
        const data = template("human_survivor");
        mixer = new T.AnimationMixer(visual);
        const clip = data.animations.find((a) => a.name === "idle");
        if (clip) mixer.clipAction(clip).play();
      } else if (kind.startsWith("farm_")) {
        visual = rig(kind, dimensions(kind).h);
        mixer = new T.AnimationMixer(visual);
        const clip = template(kind).animations.find((a) =>
          /Idle$/i.test(a.name),
        );
        if (clip) mixer.clipAction(clip).play();
      } else {
        const d = dimensions(kind);
        visual = model(kind, d.w, d.h, d.d);
      }
      root.add(visual);
      this.world.add(root);
      e = { root, visual, kind, mixer, lastX: 0, lastZ: 0, started: false };
      this.entities.set(id, e);
    }
    return e;
  }
  stateUpdate(state, id) {
    this.state = state;
    this.id = id;
    this.map(state.map);
    const keep = new Set();
    for (const o of state.objects) {
      keep.add(o.id);
      this.place(o, o.id);
    }
    for (const p of state.players) {
      if (!p.alive || p.role === "spectator") continue;
      keep.add(p.id);
      this.place(p, p.id);
    }
    for (const [key, e] of this.entities)
      if (!keep.has(key)) {
        e.root.visible = false;
        e.active = false;
      }
    for (const event of state.events || [])
      if (event.type === "shot") this.shot(event);
      else if (event.type === "explosion") {
        const mesh = new T.Mesh(
          new T.SphereGeometry(0.2, 12, 8),
          new T.MeshBasicMaterial({
            color: 0xffbb55,
            transparent: true,
            opacity: 1,
          }),
        );
        mesh.position.set(event.x, event.y, event.z);
        this.scene.add(mesh);
        this.bursts.push({ mesh, life: 0.45 });
      }
    const rocketIds = new Set();
    for (const p of state.projectiles || []) {
      rocketIds.add(p.id);
      let r = this.rockets.get(p.id);
      if (!r) {
        r = gun("missile");
        this.rockets.set(p.id, r);
        this.scene.add(r);
      }
      if (!r.userData.target) r.position.set(p.x, p.y, p.z);
      r.userData.target = new T.Vector3(p.x, p.y, p.z);
      r.quaternion.setFromUnitVectors(
        new T.Vector3(0, 0, -1),
        new T.Vector3(p.dir.x, p.dir.y, p.dir.z),
      );
    }
    for (const [id, r] of this.rockets)
      if (!rocketIds.has(id)) {
        this.scene.remove(r);
        r.traverse((o) => {
          if (o.isMesh) {
            o.geometry.dispose();
            (Array.isArray(o.material) ? o.material : [o.material]).forEach(
              (m) => m.dispose(),
            );
          }
        });
        this.rockets.delete(id);
      }
  }
  place(p, id) {
    const e = this.entity(id, p.kind);
    e.target = new T.Vector3(p.x, 0, p.z);
    e.yaw = p.yaw;
    e.scale = p.scale || 1;
    e.root.visible = true;
    e.active = true;
    if (!e.started || e.root.position.distanceTo(e.target) > 8) {
      e.root.position.copy(e.target);
      e.started = true;
    }
    e.player = p;
    if (p.role === "hunter" && e.gunType !== p.weapon) {
      if (e.gun) e.gun.removeFromParent();
      e.gun = gun(p.weapon);
      e.gunType = p.weapon;
      e.gun.position.set(0.24, 1.15, -0.35);
      e.root.add(e.gun);
    }
  }
  shot(event) {
    const a = new T.Vector3(event.from.x, event.from.y, event.from.z),
      b = new T.Vector3(event.to.x, event.to.y, event.to.z),
      delta = b.clone().sub(a),
      m = new T.Mesh(
        new T.CylinderGeometry(0.012, 0.012, delta.length(), 5),
        new T.MeshBasicMaterial({
          color: event.hit ? 0xadef91 : 0xffd88a,
          transparent: true,
          opacity: 0.9,
        }),
      );
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize());
    this.scene.add(m);
    this.trails.push({ mesh: m, life: 0.12 });
  }
  update(dt, yaw, pitch, third, ads) {
    for (const e of this.entities.values()) {
      if (!e.active) continue;
      const before = e.root.position.clone();
      e.root.position.lerp(e.target, 1 - Math.exp(-16 * dt));
      const turn = Math.atan2(
        Math.sin(e.yaw - e.root.rotation.y),
        Math.cos(e.yaw - e.root.rotation.y),
      );
      e.root.rotation.y += turn * (1 - Math.exp(-18 * dt));
      e.root.scale.setScalar(e.scale);
      if (e.mixer) {
        const moving = before.distanceTo(e.root.position) > 0.001;
        if (moving !== e.walking) {
          const clips = template(
              e.kind === "human" ? "human_survivor" : e.kind,
            ).animations,
            clip = clips.find((c) =>
              new RegExp(
                "(?:^|[|])" + (moving ? "walk" : "idle") + "$",
                "i",
              ).test(c.name),
            );
          if (clip) {
            if (e.action) e.action.fadeOut(0.16);
            e.action = e.mixer.clipAction(clip);
            e.action.reset().fadeIn(0.16).play();
          }
          e.walking = moving;
        }
        e.mixer.update(dt);
      }
    }
    const me = this.state?.players.find((p) => p.id === this.id);
    let target = me;
    if (me && !me.alive)
      target =
        this.state.players.find((p) => p.id === this.state.hunter && p.alive) ||
        this.state.players.find((p) => p.alive);
    this.first = false;
    this.scoped = false;
    this.ads = ads;
    if (target) {
      const entity = this.entities.get(target.id),
        p = entity?.root.position || new T.Vector3(target.x, 0, target.z),
        isHunter = target.role === "hunter";
      this.first = isHunter && !third && target.id === this.id;
      const tyaw = target.id === this.id ? yaw : target.yaw,
        tpitch = target.id === this.id ? pitch : target.pitch;
      if (this.first) {
        this.camera.position.copy(p).add(new T.Vector3(0, 1.55, 0));
        this.camera.rotation.set(tpitch, tyaw, 0);
        if (entity) entity.root.visible = false;
        this.scoped = ads && GUNS[target.weapon]?.type === "scope";
        this.hands.update(
          { ...target, ads },
          this.state.time,
          dt,
          this.camera.aspect,
        );
      } else {
        const focus = p
            .clone()
            .add(new T.Vector3(0, isHunter ? 1.25 : 0.65, 0)),
          distance = isHunter ? 3.8 : 4.5,
          dir = new T.Vector3(
            Math.sin(tyaw) * Math.cos(tpitch),
            -Math.sin(tpitch),
            Math.cos(tyaw) * Math.cos(tpitch),
          );
        let allowed = distance;
        for (const wall of this.state.phase === "hide" &&
        target.role === "hunter"
          ? this.readyWalls
          : this.state.map.walls) {
          const t = rayBox(
            focus,
            dir,
            { ...wall, y: wall.y ?? wall.h / 2 },
            allowed,
          );
          if (t < allowed) allowed = Math.max(0.2, t - 0.25);
        }
        this.camera.position.copy(focus).addScaledVector(dir, allowed);
        this.camera.lookAt(focus);
        if (entity) entity.root.visible = true;
      }
      this.camera.fov =
        this.first && ads
          ? GUNS[target.weapon]?.type === "scope"
            ? 24
            : 48
          : 68;
      this.camera.updateProjectionMatrix();
    } else {
      this.previewTime += dt * 0.035;
      this.camera.position.set(
        Math.sin(this.previewTime + 0.6) * 36,
        22,
        Math.cos(this.previewTime + 0.6) * 36,
      );
      this.camera.lookAt(0, 0, 0);
    }
    for (let i = this.trails.length - 1; i >= 0; i--) {
      const t = this.trails[i];
      t.life -= dt;
      t.mesh.material.opacity = Math.max(0, t.life / 0.12);
      if (t.life <= 0) {
        this.scene.remove(t.mesh);
        t.mesh.geometry.dispose();
        t.mesh.material.dispose();
        this.trails.splice(i, 1);
      }
    }
    for (const r of this.rockets.values())
      if (r.userData.target)
        r.position.lerp(r.userData.target, 1 - Math.exp(-24 * dt));
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.life -= dt;
      b.mesh.scale.setScalar(1 + (1 - b.life / 0.45) * 9);
      b.mesh.material.opacity = Math.max(0, b.life / 0.45);
      if (b.life <= 0) {
        this.scene.remove(b.mesh);
        b.mesh.geometry.dispose();
        b.mesh.material.dispose();
        this.bursts.splice(i, 1);
      }
    }
    this.renderer.render(this.scene, this.camera);
    if (this.first && !this.scoped) this.hands.render(this.renderer);
  }
}
