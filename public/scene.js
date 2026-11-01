import * as T from "three";
import { RoundedBoxGeometry } from "/vendor/geometries/RoundedBoxGeometry.js";
import { EffectComposer } from "/vendor/postprocessing/EffectComposer.js";
import { RenderPass } from "/vendor/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "/vendor/postprocessing/UnrealBloomPass.js";
import { SMAAPass } from "/vendor/postprocessing/SMAAPass.js";
import { OutputPass } from "/vendor/postprocessing/OutputPass.js";
import { model } from "./assets.js";
import { ITEMS, AVATARS } from "./catalog.js";
import { makeMap, randomSource } from "./world.js";
import { Effects } from "./effects.js";
import { followHeight } from "./camera.js";
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const colors = { mint: 0x8ee4d2, orange: 0xf6b16b, blue: 0x86bfff };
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
    this.renderer.toneMappingExposure = 1.12;
    this.scene = new T.Scene();
    this.scene.fog = new T.Fog(0xe4d5c7, 48, 150);
    this.camera = new T.PerspectiveCamera(65, 1, 0.06, 350);
    this.camera.rotation.order = "YXZ";
    this.scene.add(new T.HemisphereLight(0xf0f1e7, 0x929aa2, 2.5));
    this.sun = new T.DirectionalLight(0xffe4c0, 3);
    this.sun.position.set(-28, 48, 24);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, {
      left: -44,
      right: 44,
      top: 38,
      bottom: -38,
      near: 1,
      far: 120,
    });
    this.sun.shadow.normalBias = 0.04;
    this.sun.shadow.bias = -0.0001;
    this.scene.add(this.sun);
    this.mapRoot = new T.Group();
    this.scene.add(this.mapRoot);
    this.items = new Map();
    this.players = new Map();
    this.previewItems = [];
    this.materials = new Map();
    this.eyeGeometry = new T.SphereGeometry(1, 14, 10);
    this.geometries = new Map();
    this.pointLights = [];
    this.pads = [];
    this.ray = new T.Raycaster();
    this.pickRay = new T.Raycaster();
    this.first = false;
    this.low = false;
    this.cameraPosition = V(0, 5, 15);
    this.height = NaN;
    this.effects = new Effects(this.scene);
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new T.Vector2(1, 1), 0.45, 0.5, 1.15);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new SMAAPass());
    this.composer.addPass(new OutputPass());
    this.highlight = new T.Box3Helper(new T.Box3(), 0x66ffdc);
    this.highlight.material.depthTest = false;
    this.highlight.material.transparent = true;
    this.highlight.material.opacity = 0.7;
    this.highlight.visible = false;
    this.scene.add(this.highlight);
    this.sky = new T.Mesh(
      new T.SphereGeometry(290, 32, 16),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        uniforms: {
          top: { value: new T.Color(0x86b4bd) },
          bottom: { value: new T.Color(0xf5dcc3) },
        },
        vertexShader:
          "varying vec3 vPosition;void main(){vPosition=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader:
          "uniform vec3 top;uniform vec3 bottom;varying vec3 vPosition;void main(){float t=smoothstep(-20.,160.,vPosition.y);gl_FragColor=vec4(mix(bottom,top,t),1.);}",
      }),
    );
    this.scene.add(this.sky);
    this.resize();
  }
  material(color, extra = {}) {
    const key = color + "|" + JSON.stringify(extra);
    if (!this.materials.has(key))
      this.materials.set(
        key,
        new T.MeshStandardMaterial({ color, roughness: 0.72, ...extra }),
      );
    return this.materials.get(key);
  }
  box(x, y, z, w, h, d, color, rx = 0, ry = 0, rz = 0, extra = {}) {
    const key = [w, h, d].join(",");
    if (!this.geometries.has(key))
      this.geometries.set(
        key,
        new RoundedBoxGeometry(
          w,
          h,
          d,
          2,
          Math.min(0.08, w * 0.08, h * 0.08, d * 0.08),
        ),
      );
    const mesh = new T.Mesh(
      this.geometries.get(key),
      this.material(color, extra),
    );
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = h > 0.2;
    mesh.receiveShadow = true;
    this.mapRoot.add(mesh);
    return mesh;
  }
  label(text, w = 3) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#263b43";
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = "#e8d7bb";
    ctx.strokeRect(8, 8, 496, 112);
    ctx.fillStyle = "#f4e9d6";
    ctx.font = "bold 34px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 256, 67, 465);
    const texture = new T.CanvasTexture(c);
    texture.colorSpace = T.SRGBColorSpace;
    const mesh = new T.Mesh(
      new T.PlaneGeometry(w, w / 4),
      new T.MeshBasicMaterial({ map: texture, side: T.DoubleSide }),
    );
    mesh.userData.own = true;
    return mesh;
  }
  loadMap(id, seed) {
    const key = id + seed;
    if (this.mapKey === key) return;
    this.mapKey = key;
    this.world = makeMap(id, seed);
    const sharedGeometry = new Set(this.geometries.values());
    for (const child of [...this.mapRoot.children]) {
      child.traverse((o) => {
        if (o.userData.own) {
          o.geometry?.dispose();
          o.material?.map?.dispose();
          o.material?.dispose();
        } else if (o.geometry && !sharedGeometry.has(o.geometry))
          o.geometry.dispose();
      });
      child.removeFromParent();
    }
    for (const l of this.pointLights) l.removeFromParent();
    this.pointLights = [];
    this.pads = [];
    this.solids = [];
    this.effects.clear();
    const m = this.world,
      rng = randomSource(seed),
      indoor = id === "afterhours";
    this.sky.material.uniforms.top.value.setHex(
      id === "skyworks" ? 0x6eacbd : indoor ? 0x4b5e83 : 0x8bacb3,
    );
    this.sky.material.uniforms.bottom.value.setHex(
      id === "skyworks" ? 0xe8f0df : indoor ? 0xa3a8bc : 0xf5d0b0,
    );
    this.scene.fog.color.copy(this.sky.material.uniforms.bottom.value);
    this.sun.color.setHex(indoor ? 0xc6d7f0 : 0xffe5c5);
    this.sun.intensity = indoor ? 1.7 : 3;
    for (const b of m.boxes) {
      const mesh = this.box(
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
        b.tag === "water"
          ? {
              metalness: 0.25,
              roughness: 0.15,
              transparent: true,
              opacity: 0.85,
            }
          : {},
      );
      if (b.tag !== "water") this.solids.push(mesh);
      if (b.tag === "ground") {
        for (let x = -b.w / 2 + 3; x < b.w / 2; x += 6)
          this.box(
            b.x + x,
            b.y + b.h / 2 + 0.002,
            b.z,
            0.025,
            0.007,
            b.d,
            indoor ? 0x5c6876 : 0xbdc8bc,
          );
        for (let z = -b.d / 2 + 3; z < b.d / 2; z += 6)
          this.box(
            b.x,
            b.y + b.h / 2 + 0.004,
            b.z + z,
            b.w,
            0.008,
            0.025,
            indoor ? 0x5c6876 : 0xbdc8bc,
          );
      }
      if (b.tag === "bumper") {
        const cap = this.box(
          b.x,
          b.y + b.h / 2 + 0.025,
          b.z,
          b.w + 0.06,
          0.06,
          b.d + 0.06,
          0xf0d6a7,
          0,
          b.ry,
          0,
        );
      }
    }
    for (const pad of m.pads) {
      const ring = new T.Mesh(
        new T.TorusGeometry(1.45, 0.075, 10, 56),
        this.material(pad.kind === "launch" ? 0xffb75c : 0x8ae3ff, {
          emissive: pad.kind === "launch" ? 0xffb75c : 0x8ae3ff,
          emissiveIntensity: 1.7,
        }),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(pad.x, pad.y + 0.09, pad.z);
      this.mapRoot.add(ring);
      this.pads.push(ring);
      const sign = this.label(pad.kind === "launch" ? "LAUNCH" : "BOUNCE", 1.6);
      sign.position.set(pad.x, 1.2 + pad.y, pad.z - 2.6);
      this.mapRoot.add(sign);
      this.box(pad.x, 0.5 + pad.y, pad.z - 2.6, 0.1, 1, 0.1, 0x536775);
    }
    const home = new T.Mesh(
      new T.RingGeometry(1.5, 1.65, 64),
      this.material(0x7edbca, { emissive: 0x7edbca, emissiveIntensity: 1 }),
    );
    home.rotation.x = -Math.PI / 2;
    home.position.set(m.spawn.x, 0.045, m.spawn.z);
    this.mapRoot.add(home);
    if (!indoor) {
      const geo = new T.IcosahedronGeometry(1, 1),
        mountains = new T.InstancedMesh(
          geo,
          this.material(id === "skyworks" ? 0xb8d2d7 : 0xb8b7a6),
          40,
        ),
        matrix = new T.Matrix4();
      for (let i = 0; i < 40; i++) {
        const angle = (i * Math.PI * 2) / 40,
          r = 90 + rng() * 30;
        matrix.compose(
          V(Math.cos(angle) * r, -12 + rng() * 5, Math.sin(angle) * r),
          new T.Quaternion(),
          V(15 + rng() * 20, 10 + rng() * 22, 15 + rng() * 20),
        );
        mountains.setMatrixAt(i, matrix);
      }
      this.mapRoot.add(mountains);
      const clouds = new T.InstancedMesh(
        new T.SphereGeometry(1, 12, 8),
        this.material(0xf6eee3, {
          roughness: 1,
          transparent: true,
          opacity: 0.9,
          depthWrite: false,
        }),
        80,
      );
      for (let i = 0; i < 80; i++) {
        const angle = i * 0.71;
        matrix.compose(
          V(Math.sin(angle) * 90, 25 + rng() * 13, Math.cos(angle) * 90),
          new T.Quaternion(),
          V(8 + rng() * 10, 1.1 + rng() * 1.5, 4 + rng() * 4),
        );
        clouds.setMatrixAt(i, matrix);
      }
      this.mapRoot.add(clouds);
      if (id === "sunset") {
        for (let i = 0; i < 22; i++) {
          const angle = (i * Math.PI * 2) / 22,
            x = Math.cos(angle) * 44,
            z = Math.sin(angle) * 37;
          const trunk = this.box(x, 2, z, 0.5, 4, 0.5, 0x9d8571);
          const leaf = new T.Mesh(
            new T.IcosahedronGeometry(2, 1),
            this.material(i % 2 ? 0x9aaa89 : 0xa7b69b),
          );
          leaf.position.set(x, 4.5, z);
          leaf.scale.set(1, 1.3, 1);
          leaf.castShadow = true;
          this.mapRoot.add(leaf);
        }
        for (const side of [-1, 1]) {
          this.box(side * 40, 3, -18, 7, 5, 5, 0xd9bf9d);
          this.box(side * 40, 5.6, -18, 7.5, 0.2, 5.5, 0x798d84);
          for (let i = 0; i < 3; i++)
            this.box(
              side * 40 - 2 + i * 2,
              3.4,
              -27.45,
              1.1,
              1.5,
              0.08,
              0x536e75,
            );
        }
      }
    } else {
      for (let i = 0; i < 7; i++) {
        this.box(-24 + i * 8, 8.3, 0, 0.5, 0.25, 49, 0x7f90a1);
        this.box(-24 + i * 8, 8.1, -2, 2, 0.06, 12, 0xa6dbef, 0, 0, 0, {
          emissive: 0xa6dbef,
          emissiveIntensity: 1.8,
        });
      }
      for (const [x, z, c] of [
        [-18, -8, 0xffd0a3],
        [18, -8, 0xb7cfff],
        [0, 16, 0xceb2ff],
      ]) {
        const l = new T.PointLight(c, 65, 22, 1.4);
        l.position.set(x, 6, z);
        l.visible = !this.low || x === 0;
        this.scene.add(l);
        this.pointLights.push(l);
      }
      for (let i = 0; i < 3; i++) {
        const sign = this.label(
          ["SANDBOX / 01", "MOTION LAB", "AFTER HOURS"][i],
          5,
        );
        sign.position.set(-20 + i * 20, 5, -24.65);
        this.mapRoot.add(sign);
      }
    }
    // Suspended wrecking ball; visual follows the server's constrained rigid body.
    const s = m.swing;
    this.swingMesh = new T.Mesh(
      new T.SphereGeometry(1.05, 24, 16),
      this.material(0x536c77, { metalness: 0.5, roughness: 0.4 }),
    );
    this.swingMesh.castShadow = true;
    this.mapRoot.add(this.swingMesh);
    const stripe = new T.Mesh(
      new T.TorusGeometry(1.05, 0.08, 8, 40),
      this.material(0xf4c778),
    );
    stripe.rotation.x = Math.PI / 2;
    this.swingMesh.add(stripe);
    this.rope = new T.Mesh(
      new T.CylinderGeometry(0.035, 0.035, 1, 7),
      this.material(0x485962),
    );
    this.mapRoot.add(this.rope);
    this.mapRoot.updateMatrixWorld(true);
  }
  createItem(data) {
    const group = new T.Group(),
      body = model(data.asset);
    group.add(body);
    group.userData = { kind: "item", id: data.id };
    const face = new T.Group(),
      s = ITEMS[data.asset].size,
      r = Math.min(0.18, Math.max(0.09, s[0] * 0.12));
    for (const sign of [-1, 1]) {
      const eye = new T.Mesh(this.eyeGeometry, this.material(0xf6f1e9));
      eye.scale.setScalar(r);
      eye.position.set(sign * r * 1.3, s[1] * 0.15, -s[2] / 2 - 0.025);
      const pupil = new T.Mesh(this.eyeGeometry, this.material(0x20313c));
      pupil.scale.setScalar(0.47);
      pupil.position.set(0, 0, -0.83);
      eye.add(pupil);
      face.add(eye);
    }
    face.visible = !!data.owner;
    group.add(face);
    group.userData.face = face;
    this.scene.add(group);
    return group;
  }
  createPlayer(p) {
    const body = new T.Group(),
      mesh = model(p.avatar, 1.1);
    mesh.rotation.y = Math.PI;
    body.add(mesh);
    body.userData = { kind: "player", id: p.id };
    const limbs = [];
    for (let i = 0; i < 4; i++) {
      const geo = this.eyeGeometry,
        m = new T.Mesh(
          geo,
          this.material(AVATARS[p.avatar].color, { roughness: 0.48 }),
        );
      m.scale.setScalar(i < 2 ? 0.17 : 0.2);
      m.castShadow = true;
      m.userData = { kind: "player", id: p.id };
      this.scene.add(m);
      limbs.push(m);
    }
    this.scene.add(body);
    return { body, limbs };
  }
  pose(mesh, data, dt, immediate = false) {
    const pos = V(data[0], data[1], data[2]),
      q = new T.Quaternion(data[3], data[4], data[5], data[6]),
      a = 1 - Math.exp(-20 * dt);
    if (immediate || mesh.position.distanceTo(pos) > 12)
      mesh.position.copy(pos);
    else mesh.position.lerp(pos, a);
    mesh.quaternion.slerp(q, a);
  }
  swing(pose) {
    if (!pose) return;
    this.swingMesh.position.set(...pose.slice(0, 3));
    this.swingMesh.quaternion.fromArray(pose.slice(3));
    const s = this.world.swing,
      a = V(s.x, s.y, s.z),
      b = this.swingMesh.position,
      d = b.clone().sub(a);
    this.rope.position.copy(a.clone().add(b).multiplyScalar(0.5));
    this.rope.scale.y = d.length();
    this.rope.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  }
  preview(avatar, dt, time) {
    this.loadMap("sunset", 71);
    if (this.previewKey !== avatar) {
      if (this.previewCharacter) this.previewCharacter.removeFromParent();
      this.previewCharacter = model(avatar, 2.3);
      this.scene.add(this.previewCharacter);
      this.previewKey = avatar;
    }
    this.previewCharacter.visible = true;
    this.previewCharacter.position.set(5, 1.6, 7);
    this.previewCharacter.rotation.y = 0.25;
    this.camera.position.set(12, 6.5, 16);
    this.camera.lookAt(2, 1.3, 0);
    this.camera.fov = 50;
    this.camera.updateProjectionMatrix();
    if (!this.previewItems.length) {
      for (const [asset, x, y, z] of [
        ["chest", 1, 1.2, 5],
        ["crystal", 8, 0.9, 3],
        ["tank", -3, 0.9, -1],
        ["coin", 5, 1.3, 2],
        ["frog", -3, 0.5, 6],
        ["slime_pink", 9, 0.8, 8],
      ]) {
        const m = model(asset);
        m.position.set(x, y, z);
        this.scene.add(m);
        this.previewItems.push(m);
      }
    }
    for (const m of this.previewItems) m.visible = true;
    this.swing([
      this.world.swing.x,
      this.world.swing.y - this.world.swing.length,
      this.world.swing.z,
      0,
      0,
      0,
      1,
    ]);
    this.effects.update(dt);
    this.draw();
  }
  update(state, id, yaw, pitch, dt, pointer = { x: 0, y: 0 }) {
    if (this.previewCharacter) this.previewCharacter.visible = false;
    for (const m of this.previewItems) m.visible = false;
    this.loadMap(state.mapId, state.seed);
    const self = state.players.find((p) => p.id === id);
    if (!self) return;
    const present = new Set();
    for (const o of state.items) {
      present.add(o.id);
      let m = this.items.get(o.id);
      if (!m) {
        m = this.createItem(o);
        this.items.set(o.id, m);
        this.pose(m, o.pose, dt, true);
        if (state.time - o.bornAt < 1.5)
          this.effects.burst(o.pose[0], o.pose[1], o.pose[2], 0x9fe9dc, 14, 2);
      }
      this.pose(m, o.pose, dt);
      m.visible = !(this.first && o.owner === id);
      m.userData.face.visible = !!o.owner;
    }
    for (const [key, m] of this.items)
      if (!present.has(key)) {
        this.effects.burst(
          m.position.x,
          m.position.y,
          m.position.z,
          0xb9e8ea,
          10,
          1.5,
        );
        m.removeFromParent();
        this.items.delete(key);
      }
    const players = new Set();
    for (const p of state.players) {
      players.add(p.id);
      let a = this.players.get(p.id);
      if (!a) {
        a = this.createPlayer(p);
        this.players.set(p.id, a);
        this.pose(a.body, p.parts[0], dt, true);
        for (let i = 0; i < 4; i++)
          this.pose(a.limbs[i], p.parts[i + 1], dt, true);
      }
      this.pose(a.body, p.parts[0], dt);
      for (let i = 0; i < 4; i++) this.pose(a.limbs[i], p.parts[i + 1], dt);
      const visible = !p.possessed && !(this.first && p.id === id);
      a.body.visible = visible;
      for (const l of a.limbs) l.visible = visible;
    }
    for (const [key, a] of this.players)
      if (!players.has(key)) {
        a.body.removeFromParent();
        for (const l of a.limbs) l.removeFromParent();
        this.players.delete(key);
      }
    this.swing(state.swing);
    for (const r of this.pads)
      r.material.emissiveIntensity = 1.35 + Math.sin(state.time * 2) * 0.25;
    const controlled = self.possessed
      ? this.items.get(self.possessed)
      : this.players.get(id)?.body;
    if (!controlled) return;
    const extra = self.possessed
        ? Math.max(
            0.6,
            ITEMS[state.items.find((o) => o.id === self.possessed)?.asset]
              ?.size[1] /
              2 +
              0.45,
          )
        : 0.55,
      rawY = controlled.position.y + extra,
      teleport = this.cameraPosition.distanceTo(controlled.position) > 18;
    this.height = followHeight(this.height, rawY, {
      grounded: self.grounded,
      ragdoll: self.ragdoll,
      dt,
      teleport,
    });
    const center = V(controlled.position.x, this.height, controlled.position.z),
      distance = self.possessed ? 7 : 5.4,
      goal = this.first
        ? center.clone()
        : center
            .clone()
            .add(V(Math.sin(yaw) * distance, 2.1, Math.cos(yaw) * distance));
    let obstructed = false;
    if (!this.first) {
      const dir = goal.clone().sub(center),
        len = dir.length();
      this.ray.set(center, dir.normalize());
      this.ray.far = len;
      const hit = this.ray.intersectObjects(this.solids, false)[0];
      if (hit) {
        goal
          .copy(center)
          .addScaledVector(dir, Math.max(0.35, hit.distance - 0.25));
        obstructed = true;
      }
    }
    if (teleport || obstructed) this.cameraPosition.copy(goal);
    else this.cameraPosition.lerp(goal, 1 - Math.exp(-16 * dt));
    this.camera.position.copy(this.cameraPosition);
    if (this.first) this.camera.rotation.set(pitch, yaw, 0);
    else
      this.camera.lookAt(
        center
          .clone()
          .add(V(-Math.sin(yaw) * 3, Math.sin(pitch) * 5, -Math.cos(yaw) * 3)),
      );
    this.camera.fov = 65;
    this.camera.updateProjectionMatrix();
    if (!this.first && this.camera.position.distanceTo(center) < 1)
      this.players.get(id).body.visible = false;
    const selectable = [...this.items.values()].filter(
      (m) => state.items.find((o) => o.id === m.userData.id)?.owner !== id,
    );
    for (const [key, a] of this.players)
      if (key !== id && a.body.visible) selectable.push(a.body, ...a.limbs);
    this.pickRay.setFromCamera(pointer, this.camera);
    this.pickRay.far = 15;
    const hits = this.pickRay.intersectObjects(
      [...selectable, ...this.solids],
      true,
    );
    let target = null;
    if (hits.length) {
      let node = hits[0].object;
      while (node && !node.userData.kind) node = node.parent;
      if (node?.userData.kind) {
        const distance = controlled.position.distanceTo(node.position);
        if (distance < 6.1)
          target = { id: node.userData.id, type: node.userData.kind, distance };
      }
    }
    this.target = target;
    this.highlight.visible = !!target;
    if (target) {
      const selected =
        target.type === "item"
          ? this.items.get(target.id)
          : this.players.get(target.id)?.body;
      if (selected) this.highlight.box.setFromObject(selected);
    }
    this.effects.update(dt);
    this.draw();
  }
  clearSession() {
    for (const m of this.items.values()) m.removeFromParent();
    this.items.clear();
    for (const a of this.players.values()) {
      a.body.removeFromParent();
      for (const l of a.limbs) l.removeFromParent();
    }
    this.players.clear();
    this.height = NaN;
    this.highlight.visible = false;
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
    for (const l of this.pointLights) l.visible = !low || l.position.x === 0;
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
