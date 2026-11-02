import * as T from "three";
import { actor, model, template, prop } from "./assets.js";
import { facility, front, rayBox, distance } from "./facility-world.js";
import { Hands } from "./hands.js";
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export class SceneView {
  constructor(canvas) {
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    this.scene = new T.Scene();
    this.scene.background = new T.Color(0x050a0f);
    this.scene.fog = new T.FogExp2(0x070c11, 0.016);
    this.scene.add(new T.HemisphereLight(0xa2b9bf, 0x26322b, 0.7));
    this.camera = new T.PerspectiveCamera(70, 1, 0.04, 100);
    this.camera.rotation.order = "YXZ";
    this.root = new T.Group();
    this.scene.add(this.root);
    this.actors = new Map();
    this.lockers = new Map();
    this.cells = new Map();
    this.lights = [];
    this.map = facility();
    this.state = null;
    this.hands = new Hands();
    this.spots = [];
    for (let i = 0; i < 5; i++) {
      const s = new T.SpotLight(0xd5e7dd, 0, 21, 0.36, 0.6, 1.15);
      s.castShadow = i === 0;
      s.shadow.mapSize.set(1024, 1024);
      s.shadow.bias = -0.0003;
      this.scene.add(s, s.target);
      this.spots.push(s);
    }
    this.senseMarks = [];
    for (let i = 0; i < 4; i++) {
      const ring = new T.Mesh(
        new T.RingGeometry(0.45, 0.55, 32),
        new T.MeshBasicMaterial({
          color: 0xb7ad91,
          transparent: true,
          opacity: 0.6,
          depthTest: false,
          depthWrite: false,
          side: T.DoubleSide,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.visible = false;
      ring.renderOrder = 15;
      this.scene.add(ring);
      this.senseMarks.push(ring);
    }
    this.build();
    this.camera.position.set(0, 1.6, 14);
    this.camera.lookAt(0, 1.4, -15);
    this.resize();
    addEventListener("resize", () => this.resize());
  }
  brightness(value) {
    this.renderer.toneMappingExposure = Math.max(0.85, Math.min(1.65, value));
  }
  resize() {
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
  }
  low(v) {
    this.renderer.shadowMap.enabled = !v;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, v ? 1 : 1.5));
    this.resize();
  }
  material(color) {
    return new T.MeshStandardMaterial({ color, roughness: 0.86 });
  }
  box(w, h, d, c, x, y, z) {
    const m = new T.Mesh(
      new T.BoxGeometry(w, h, d),
      typeof c === "string" || typeof c === "number" ? this.material(c) : c,
    );
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    this.root.add(m);
    return m;
  }
  sign(text, x, y, z, yaw = 0, width = 2) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 128;
    const q = c.getContext("2d");
    q.fillStyle = "#183332";
    q.fillRect(0, 0, 512, 128);
    q.fillStyle = "#b8c9b7";
    q.font = "bold 45px monospace";
    q.textAlign = "center";
    q.fillText(text, 256, 83);
    const tx = new T.CanvasTexture(c);
    tx.colorSpace = T.SRGBColorSpace;
    const m = new T.Mesh(
      new T.PlaneGeometry(width, width / 4),
      new T.MeshBasicMaterial({ map: tx, toneMapped: false }),
    );
    m.position.set(x, y, z);
    m.rotation.y = yaw;
    this.root.add(m);
  }
  build() {
    const texture = document.createElement("canvas");
    texture.width = texture.height = 256;
    const q = texture.getContext("2d");
    q.fillStyle = "#424b4b";
    q.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32)
      for (let x = 0; x < 256; x += 32) {
        q.fillStyle = (x + y) % 64 ? "#48504f" : "#3e4748";
        q.fillRect(x + 1, y + 1, 30, 30);
      }
    for (let n = 0; n < 1800; n++) {
      const k = Math.random() * 255;
      q.fillStyle = "rgba(0,0,0,.08)";
      q.fillRect(k, Math.random() * 255, 2, 1);
    }
    const tex = new T.CanvasTexture(texture);
    tex.colorSpace = T.SRGBColorSpace;
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(30, 26);
    const floor = new T.MeshStandardMaterial({ map: tex, roughness: 0.9 });
    this.box(
      this.map.bounds.x * 2,
      0.15,
      this.map.bounds.z * 2,
      floor,
      0,
      -0.08,
      0,
    );
    this.box(
      this.map.bounds.x * 2,
      0.2,
      this.map.bounds.z * 2,
      "#354345",
      0,
      3.65,
      0,
    );
    for (const w of this.map.walls) {
      if (w.type === "locker") continue;
      const color =
        w.type === "bed"
          ? "#52615c"
          : w.type === "bunk"
            ? "#414e4c"
            : w.type === "lab"
              ? "#69716b"
              : w.type === "console"
                ? "#303f43"
                : w.type === "shelf"
                  ? "#3e4745"
                  : "#4b5554";
      this.box(w.w, w.h, w.d, color, w.x, w.h / 2, w.z);
      if (!w.type) {
        this.box(w.w, 0.12, w.d + 0.01, "#1b3334", w.x, 0.16, w.z);
        this.box(w.w, 0.12, w.d + 0.01, "#314b48", w.x, 1.3, w.z);
      }
      if (w.type === "bed" || w.type === "bunk") {
        this.box(w.w * 0.85, 0.12, w.d * 0.82, "#8d9686", w.x, w.h + 0.03, w.z);
        this.box(
          0.45,
          0.1,
          w.d * 0.65,
          "#b2b5a3",
          w.x - w.w * 0.28,
          w.h + 0.15,
          w.z,
        );
      }
      if (w.type === "lab" || w.type === "console") {
        this.box(0.65, 0.5, 0.15, "#192c2b", w.x, w.h + 0.3, w.z);
        const screen = this.box(
          0.5,
          0.3,
          0.03,
          new T.MeshBasicMaterial({ color: 0x46715e }),
          w.x,
          w.h + 0.32,
          w.z + 0.09,
        );
        if (w.type === "lab") {
          for (const side of [-1, 1]) {
            const vial = new T.Mesh(
              new T.CylinderGeometry(0.06, 0.06, 0.22, 8),
              this.material("#657e6d"),
            );
            vial.position.set(w.x + side * 0.5, w.h + 0.15, w.z);
            this.root.add(vial);
          }
        }
      }
      if (w.type === "shelf")
        for (const y of [0.6, 1.3, 2]) {
          this.box(w.w + 0.05, 0.05, w.d + 0.05, "#182728", w.x, y, w.z);
          for (const side of [-1, 1]) {
            const item = model("crate", 0.42, 0.4, 0.45);
            item.position.set(w.x + side * 0.28, y + 0.025, w.z);
            this.root.add(item);
          }
        }
    }
    for (const l of this.map.lockers) {
      const root = new T.Group(),
        visual = model("locker", l.w, l.h, l.d);
      root.add(visual);
      root.position.set(l.x, 0, l.z);
      root.rotation.y = l.yaw;
      this.root.add(root);
      this.lockers.set(l.id, {
        root,
        door: visual.children.find((o) => /door/i.test(o.name)),
      });
    }
    for (const door of this.map.doors) {
      const g = new T.Group();
      g.position.set(door.x, 0, door.z);
      g.rotation.y = door.yaw;
      const frame = (x, y, w, h) => {
        const m = new T.Mesh(
          new T.BoxGeometry(w, h, 0.28),
          this.material("#1d3433"),
        );
        m.position.set(x, y, 0);
        g.add(m);
      };
      frame(-1.95, 1.6, 0.16, 3.2);
      frame(1.95, 1.6, 0.16, 3.2);
      frame(0, 3.15, 4, 0.18);
      this.root.add(g);
    }
    for (const room of this.map.rooms) {
      this.sign(room.name, room.x, 2.8, room.z - 5.5, 0, 3);
      this.sign(room.name, room.x, 2.8, room.z + 5.5, Math.PI, 3);
    }
    this.sign("SOUTH EXIT", 0, 2.85, 31.5, Math.PI, 3.2);
    this.sign("POWER / INFIRMARY", -7.25, 2.65, 0, -Math.PI / 2, 3);
    this.sign("BIOLOGY →", 0, 2.65, -7.25, Math.PI, 2.7);
    this.fixtures = [];
    for (const l of this.map.lights) {
      const mesh = this.box(
        1.1,
        0.06,
        0.3,
        new T.MeshBasicMaterial({ color: l.id % 3 ? 0xacc5bb : 0xd3b991 }),
        l.x,
        3.5,
        l.z,
      );
      this.fixtures.push({ ...l, mesh });
    }
    for (let i = 0; i < 6; i++) {
      const p = new T.PointLight(0xb5cfc5, 16, 15, 1.6);
      this.scene.add(p);
      this.lights.push(p);
    }
    // Emergency guides remain readable even during the creature's local blackout.
    for (const x of [-5.9, 5.9])
      for (let z = -28; z <= 28; z += 4)
        this.box(
          0.08,
          0.035,
          1.3,
          new T.MeshBasicMaterial({ color: 0x658d7c }),
          x,
          0.04,
          z,
        );
    for (const side of [-1, 1])
      for (let z = -28; z <= 28; z += 7)
        this.box(
          0.07,
          0.035,
          1,
          new T.MeshBasicMaterial({ color: 0x627e77 }),
          side * 25.2,
          0.04,
          z,
        );
    // Place the kit where the facility uses it: radios on consoles, a lab knife, and an exit latch.
    for (const [x, y, z, yaw] of [
      [21, 1.3, 1, Math.PI / 2],
      [13, 1.1, 4, 0],
      [-18, 1.8, 1, 0],
    ]) {
      const radio = prop("kit_radio");
      radio.position.set(x, y, z);
      radio.rotation.y = yaw;
      this.root.add(radio);
    }
    const knife = prop("kit_knife");
    knife.rotation.x = Math.PI / 2;
    knife.position.set(15, 1.12, -18);
    this.root.add(knife);
    const key = prop("kit_key");
    key.rotation.x = Math.PI / 2;
    key.position.set(12.2, 1.12, 4);
    this.root.add(key);
    this.power = this.box(
      1.1,
      1.8,
      0.6,
      "#263c3d",
      this.map.power.x,
      0.9,
      this.map.power.z,
    );
    this.indicator = this.box(
      0.65,
      0.16,
      0.04,
      new T.MeshBasicMaterial({ color: 0xaa453e }),
      this.map.power.x,
      1.45,
      this.map.power.z + 0.32,
    );
    this.exit = this.box(3.7, 3.2, 0.25, "#2b3d3b", 0, 1.6, 19.9);
    this.exitLock = prop("kit_padlock");
    this.exitLock.position.set(1, -0.15, -0.17);
    this.exitLock.rotation.y = Math.PI;
    this.exit.add(this.exitLock);
    this.exitLamp = new T.PointLight(0xab3232, 4, 7, 2);
    this.exitLamp.position.set(0, 2.8, 30);
    this.scene.add(this.exitLamp);
    for (let i = 0; i < 3; i++) {
      const g = new T.Group(),
        body = new T.Mesh(
          new T.CylinderGeometry(0.12, 0.12, 0.4, 12),
          this.material("#546a5c"),
        ),
        ring = new T.Mesh(
          new T.TorusGeometry(0.13, 0.025, 6, 12),
          new T.MeshBasicMaterial({ color: 0x9ccc88 }),
        );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.11;
      body.position.y = 0.25;
      g.add(body, ring);
      this.root.add(g);
      this.cells.set("fuse" + i, g);
    }
  }
  stateUpdate(s, id) {
    this.state = s;
    this.id = id;
    const live = new Set();
    for (const p of s.players) {
      if (!p.alive || p.hidden) continue;
      live.add(p.id);
      let a = this.actors.get(p.id);
      if (!a || a.kind !== p.kind) {
        if (a) this.disposeActor(a);
        const body = actor(p.kind),
          root = new T.Group();
        root.add(body);
        this.root.add(root);
        const mixer = new T.AnimationMixer(body);
        a = {
          root,
          body,
          mixer,
          kind: p.kind,
          actions: {},
          current: null,
          target: V(p.x, 0, p.z),
          p,
        };
        for (const clip of template(p.kind).animations) {
          const action = mixer.clipAction(clip);
          if (
            [
              "death",
              "attack",
              "attackleft",
              "attackright",
              "sense",
              "roar",
              "stunned",
            ].includes(clip.name.toLowerCase())
          ) {
            action.setLoop(T.LoopOnce, 1);
            action.clampWhenFinished = true;
          }
          a.actions[clip.name.toLowerCase()] = action;
        }
        a.root.position.copy(a.target);
        a.color = null;
        if (p.kind === "survivor") {
          a.heldTorch = prop("flashlight");
          a.root.add(a.heldTorch);
          a.wrist =
            body.getObjectByName("mixamorigRightHand") ||
            body.getObjectByName("mixamorig:RightHand");
        }
        this.actors.set(p.id, a);
      }
      a.p = p;
      a.target.set(p.x, 0, p.z);
      a.active = true;
      a.root.visible = true;
      if (a.root.position.distanceTo(a.target) > 5)
        a.root.position.copy(a.target);
      if (p.kind === "survivor" && a.color !== p.color) {
        a.body.traverse((o) => {
          if (o.isMesh)
            for (const m of Array.isArray(o.material)
              ? o.material
              : [o.material])
              m.color?.set(p.color);
        });
        a.color = p.color;
      }
    }
    for (const [id, a] of this.actors)
      if (!live.has(id)) {
        a.active = false;
        a.root.visible = false;
      }
    for (const f of s.fuses) {
      const g = this.cells.get(f.id);
      g.visible = f.state === "ground";
      g.position.set(f.x, 0.1, f.z);
    }
    this.indicator.material.color.setHex(s.power === 3 ? 0x8ad0a0 : 0xaa453e);
    const open = s.exitOpenAt && s.time >= s.exitOpenAt;
    this.exit.position.y = open ? 4.8 : 1.6;
    this.exitLock.visible = !open;
    this.exitLamp.color.setHex(open ? 0x77b997 : 0xab3232);
    for (const [id, l] of this.lockers)
      if (l.door) l.door.rotation.y = s.search?.locker === id ? 0.07 : 0;
  }
  disposeActor(a) {
    this.root.remove(a.root);
    a.mixer.stopAllAction();
    a.body.traverse((o) => {
      if (o.isMesh)
        (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) =>
          m.dispose(),
        );
      if (o.isSkinnedMesh) o.skeleton.dispose();
    });
  }
  update(dt, yaw, pitch, third, clock) {
    const s = this.state,
      me = s?.players.find((p) => p.id === this.id);
    for (const a of this.actors.values()) {
      if (!a.active) continue;
      const p = a.p;
      a.root.position.lerp(a.target, 1 - Math.exp(-18 * dt));
      a.root.rotation.y +=
        Math.atan2(
          Math.sin(p.yaw - a.root.rotation.y),
          Math.cos(p.yaw - a.root.rotation.y),
        ) *
        (1 - Math.exp(-15 * dt));
      let name = p.stunned
        ? "stunned"
        : clock - p.castAt < 1.1
          ? p.castKind === "sense"
            ? "sense"
            : "roar"
          : clock - p.attackAt < 1.05
            ? p.attackSide
              ? "attackleft"
              : "attackright"
            : s?.search?.monster === p.id
              ? "search"
              : p.down
                ? "death"
                : p.activity
                  ? p.activity === "revive"
                    ? "revive"
                    : "interact"
                  : p.crouch
                    ? p.speed > 0.1
                      ? "crouchwalk"
                      : "crouch"
                    : p.speed > 4.5
                      ? "run"
                      : p.speed > 0.1
                        ? p.wounded
                          ? "injuredwalk"
                          : "walk"
                        : p.wounded
                          ? "injured"
                          : "idle";
      if (!a.actions[name]) name = "idle";
      if (a.current !== name) {
        a.actions[a.current]?.fadeOut(0.18);
        a.actions[name]?.reset().fadeIn(0.18).play();
        a.current = name;
      }
      const cycleSpeed =
        name === "run"
          ? Math.max(0.85, p.speed / 4.8)
          : ["walk", "injuredwalk", "crouchwalk"].includes(name)
            ? Math.max(0.7, p.speed / (name === "crouchwalk" ? 1.4 : 2.8))
            : 1;
      if (a.actions[name]) a.actions[name].timeScale = cycleSpeed;
      a.mixer.update(dt);
      if (a.heldTorch && a.wrist) {
        a.body.updateMatrixWorld(true);
        a.heldTorch.position
          .copy(a.root.worldToLocal(a.wrist.getWorldPosition(V())))
          .add(V(0, 0.015, -0.05));
        a.heldTorch.visible = !p.down;
      }
      if (p.down) a.root.position.y = -0.15;
      else a.root.position.y = 0;
    }
    let target = me;
    if (me && !me.alive)
      target =
        s.players.find((p) => p.alive && p.role === "survivor" && !p.hidden) ||
        s.players.find((p) => p.alive && !p.hidden);
    this.first = false;
    if (target) {
      const a = this.actors.get(target.id),
        pos = a?.root.position || V(target.x, 0, target.z),
        own = target.id === this.id,
        isMonster = target.kind === "monster",
        localYaw = own ? yaw : target.yaw,
        localPitch = own ? pitch : target.pitch;
      if (own && target.hidden) {
        const l = s.map.lockers.find((l) => l.id === target.hidden),
          f = front(l, 0.41);
        this.camera.position.set(f.x, 1.45, f.z);
        this.camera.rotation.set(localPitch, l.yaw + Math.PI, 0);
      } else if (own && !third && !isMonster) {
        this.camera.position
          .copy(pos)
          .add(
            V(
              0,
              (this.eyeHeight = T.MathUtils.damp(
                this.eyeHeight ?? 1.55,
                target.down ? 0.45 : target.crouch ? 1.05 : 1.55,
                14,
                dt,
              )),
              0,
            ),
          );
        this.camera.rotation.set(localPitch, localYaw, 0);
        this.first = !target.down;
        if (a) a.root.visible = false;
        this.hands.update(target, clock, this.camera.aspect);
      } else {
        const focus = pos.clone().add(V(0, isMonster ? 1.65 : 1.25, 0)),
          dir = V(
            Math.sin(localYaw) * Math.cos(localPitch),
            -Math.sin(localPitch),
            Math.cos(localYaw) * Math.cos(localPitch),
          );
        let length = isMonster ? 3.8 : 3.2;
        for (const w of s.map.walls) {
          const t = rayBox(focus, dir, { ...w, y: w.h / 2 }, length);
          if (t < length) length = Math.max(0.22, t - 0.2);
        }
        // Keep the orbit camera inside the room when looking steeply up or down.
        for (const y of [3.6, -0.1]) {
          const surface = rayBox(
            focus,
            dir,
            {
              x: 0,
              y,
              z: 0,
              w: s.map.bounds.x * 2,
              h: 0.2,
              d: s.map.bounds.z * 2,
            },
            length,
          );
          if (surface < length) length = Math.max(0.2, surface - 0.2);
        }
        this.camera.position.copy(focus).addScaledVector(dir, length);
        this.camera.lookAt(focus);
      }
    }
    const sources = [];
    if (me?.alive && me.flash && !me.hidden && !me.down) sources.push(me);
    if (s)
      for (const p of s.players)
        if (p.id !== this.id && p.flash && p.alive && !p.hidden && !p.down)
          sources.push(p);
    for (let i = 0; i < 5; i++) {
      const light = this.spots[i],
        p = sources[i];
      light.intensity = p ? 28 : 0;
      if (p) {
        light.position.set(p.x, p.crouch ? 1.02 : 1.55, p.z);
        const y = p.id === this.id ? yaw : p.yaw,
          pit = p.id === this.id ? pitch : p.pitch;
        light.target.position
          .copy(light.position)
          .add(
            V(
              -Math.sin(y) * Math.cos(pit),
              Math.sin(pit),
              -Math.cos(y) * Math.cos(pit),
            ).multiplyScalar(10),
          );
      }
    }
    const creature = s?.players.find((p) => p.kind === "monster" && p.alive);
    const nearest = this.fixtures
      .map((f) => ({
        ...f,
        distance: Math.hypot(
          f.x - this.camera.position.x,
          f.z - this.camera.position.z,
        ),
      }))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 6);
    const disrupted = (f) =>
      s?.blackout &&
      clock < s.blackout.until &&
      Math.hypot(f.x - s.blackout.x, f.z - s.blackout.z) < s.blackout.radius;
    for (const f of this.fixtures) {
      const dark = disrupted(f);
      f.mesh.material.color.setHex(
        dark ? 0x29342f : f.id % 3 ? 0xacc5bb : 0xd3b991,
      );
    }
    for (let i = 0; i < 6; i++) {
      const f = nearest[i],
        l = this.lights[i];
      if (!f) {
        l.intensity = 0;
        continue;
      }
      l.position.set(f.x, 3.1, f.z);
      l.color.setHex(f.id % 3 ? 0xa6c9bf : 0xd3b087);
      const near =
        creature && Math.hypot(f.x - creature.x, f.z - creature.z) < 5;
      const strength = disrupted(f)
        ? 0
        : near
          ? Math.sin(clock * 19 + i) > 0
            ? 7
            : 13
          : 16;
      l.intensity = T.MathUtils.damp(l.intensity, strength, 12, dt);
    }
    for (let i = 0; i < this.senseMarks.length; i++) {
      const marker = this.senseMarks[i],
        ping = s?.pings?.[i];
      marker.visible = !!ping && ping.until > clock;
      if (marker.visible) {
        marker.position.set(ping.x, 0.08, ping.z);
        marker.scale.setScalar(1 + Math.sin(clock * 8) * 0.15);
        marker.material.opacity = Math.max(0, (ping.until - clock) / 3) * 0.65;
      }
    }
    if (!s) {
      this.camera.position.set(1, 1.6, 14);
      this.camera.lookAt(-2 + Math.sin(clock * 0.1), 1.35, -12);
      this.spots[0].intensity = 15;
      this.spots[0].position.copy(this.camera.position);
      this.spots[0].target.position.set(-1, 1, -6);
    }
    this.renderer.render(this.scene, this.camera);
    if (this.first && me?.alive && !me.hidden) this.hands.render(this.renderer);
  }
}
