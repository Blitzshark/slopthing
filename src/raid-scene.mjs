import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { mergeGroups } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { SSAOPass } from "three/addons/postprocessing/SSAOPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { FXAAShader } from "three/addons/shaders/FXAAShader.js";
import { gunzipSync } from "three/addons/libs/fflate.module.js";
import { computeBoundsTree, acceleratedRaycast } from "three-mesh-bvh";
import { buildBattlefield, makeBattleCover } from "./battlefields.mjs";
const W = globalThis.BattleWorld;
const D = globalThis.RaidData,
  C = globalThis.RaidCore,
  V = T.Vector3,
  clamp = C.clamp;
const G = {
  box: new T.BoxGeometry(1, 1, 1),
  sphere: new T.SphereGeometry(1, 12, 8),
  cylinder: new T.CylinderGeometry(1, 1, 1, 12),
  round: new RoundedBoxGeometry(1, 1, 1, 2, 0.12),
};
function material(color, roughness = 0.8, metalness = 0.1) {
  return new T.MeshStandardMaterial({ color, roughness, metalness });
}
function mesh(geometry, m, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
  const q = new T.Mesh(geometry, m);
  q.position.set(x, y, z);
  q.scale.set(sx, sy, sz);
  q.castShadow = true;
  q.receiveShadow = true;
  return q;
}
function bytes(s) {
  const b = atob(s),
    a = new Uint8Array(b.length);
  for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i);
  return gunzipSync(a);
}
function textureGlow() {
  const can = document.createElement("canvas");
  can.width = can.height = 128;
  const c = can.getContext("2d"),
    g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,250,217,1)");
  g.addColorStop(0.13, "rgba(255,202,121,.9)");
  g.addColorStop(0.35, "rgba(215,117,48,.45)");
  g.addColorStop(1, "rgba(80,52,35,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(can);
}
function finishSurface(m) {
  const kind = /Wood|Bakelite/.test(m.name)
    ? "wood"
    : /Shirt|Glove/.test(m.name)
      ? "cloth"
      : /Metal|Slide|Frame|Plastic|Black/.test(m.name)
        ? "metal"
        : null;
  if (!kind) return;
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = "varying vec3 vRaidSurface;\n" + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nvRaidSurface=position;",
    );
    shader.fragmentShader =
      "varying vec3 vRaidSurface;\n" + shader.fragmentShader;
    const surface =
      kind === "wood"
        ? "float g=sin(vRaidSurface.x*.12+sin(vRaidSurface.y*.04)*2.8+sin(vRaidSurface.z*.2)*.8);diffuseColor.rgb*=.88+.12*g;"
        : kind === "cloth"
          ? "float g=sin(vRaidSurface.x*1.1)*sin(vRaidSurface.z*1.1);diffuseColor.rgb*=.96+.04*g;"
          : "float g=fract(sin(dot(floor(vRaidSurface*.7),vec3(12.9898,78.233,45.17)))*43758.5453);diffuseColor.rgb*=.97+.03*g;";
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      "#include <color_fragment>\n" + surface,
    );
  };
  m.customProgramCacheKey = () => "raid-surface-" + kind;
}
function poseArm(upper, lower, wrist, target, pole) {
  if (!upper || !lower || !wrist) return;
  upper.updateWorldMatrix(true, true);
  const s = upper.getWorldPosition(new V()),
    e = lower.getWorldPosition(new V()),
    w = wrist.getWorldPosition(new V()),
    a = s.distanceTo(e),
    b = e.distanceTo(w),
    toward = target.clone().sub(s),
    length = clamp(toward.length(), 0.02, Math.max(0.03, a + b - 0.005));
  toward.normalize();
  const bend = pole.clone().sub(s);
  bend.addScaledVector(toward, -bend.dot(toward)).normalize();
  const along = clamp((a * a + length * length - b * b) / (2 * length), -a, a),
    elbow = s
      .clone()
      .addScaledVector(toward, along)
      .addScaledVector(bend, Math.sqrt(Math.max(0, a * a - along * along)));
  const rotate = (bone, from, to) => {
    const parent = bone.parent.getWorldQuaternion(new T.Quaternion()),
      delta = new T.Quaternion().setFromUnitVectors(
        from.normalize(),
        to.normalize(),
      );
    bone.quaternion.premultiply(
      parent.clone().invert().multiply(delta).multiply(parent),
    );
    bone.updateWorldMatrix(false, true);
  };
  rotate(upper, e.clone().sub(s), elbow.clone().sub(s));
  const now = lower.getWorldPosition(new V()),
    hand = wrist.getWorldPosition(new V());
  rotate(lower, hand.sub(now), target.clone().sub(now));
}
export class RaidScene {
  constructor(canvas, settings, onProgress = () => {}) {
    this.canvas = canvas;
    this.settings = settings;
    this.progress = onProgress;
    this.assets = {};
    this.fields = new Map();
    this.ready = false;
    this.game = null;
    this.time = 0;
    this.effects = [];
    this.tracers = [];
    this.enemies = new Map();
    this.props = new Map();
    this.loot = new Map();
    this.objectives = new Map();
    this.grenades = new Map();
    this.zones = new Map();
    this.solids = [];
    this.flashAt = 0;
    this.kick = 0;
    this.vms = {};
    this.shock = 0;
    this.basePixel = 1;
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
      alpha: false,
    });
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.shadowMap.enabled = settings.quality !== "low";
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.scene = new T.Scene();
    this.scene.background = new T.Color("#8c9ca3");
    this.scene.fog = new T.FogExp2("#aaa89c", 0.008);
    this.camera = new T.PerspectiveCamera(settings.fov || 74, 1, 0.06, 180);
    this.camera.rotation.order = "YXZ";
    this.ray = new T.Raycaster();
    this.ray.firstHitOnly = true;
    this.sun = new T.DirectionalLight("#ffdfb1", 3);
    this.sun.position.set(-42, 85, -25);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, {
      left: -68,
      right: 68,
      top: 60,
      bottom: -60,
      near: 1,
      far: 210,
    });
    this.sun.shadow.bias = -0.0001;
    this.sun.shadow.normalBias = 0.035;
    this.scene.add(this.sun, this.sun.target);
    this.hemi = new T.HemisphereLight("#c6d4dd", "#4c4841", 0.85);
    this.scene.add(this.hemi);
    this.lights = [];
    this.headlamp = new T.SpotLight("#d7e5f0", 0, 48, 0.48, 0.6, 1.5);
    this.headlamp.target = new T.Object3D();
    this.scene.add(this.headlamp, this.headlamp.target);
    this.dynamic = new T.Group();
    this.scene.add(this.dynamic);
    this.world = new T.Group();
    this.scene.add(this.world);
    this.vmScene = new T.Scene();
    this.vmCamera = new T.PerspectiveCamera(62, 1, 0.01, 8);
    this.vmScene.add(new T.HemisphereLight("#dce8eb", "#4b4e50", 1.8));
    this.vmLight = new T.DirectionalLight("#ffe2b5", 2.6);
    this.vmLight.position.set(-3, 4, 1);
    this.vmScene.add(this.vmLight);
    this.vmRoot = new T.Group();
    this.vmScene.add(this.vmRoot);
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.ssao = new SSAOPass(this.scene, this.camera, 600, 400, 12);
    this.ssao.kernelRadius = 1.4;
    this.ssao.minDistance = 0.002;
    this.ssao.maxDistance = 0.12;
    this.composer.addPass(this.ssao);
    this.bloom = new UnrealBloomPass(new T.Vector2(600, 400), 0.19, 0.4, 1.25);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.fxaa = new ShaderPass(FXAAShader);
    this.composer.addPass(this.fxaa);
    this.glowTexture = textureGlow();
    this.makeEffects();
    this.pending = this.load();
  }
  async load() {
    const list = globalThis.RAID_MANIFEST || [],
      loader = new GLTFLoader();
    let n = 0;
    await Promise.all(
      list.map(async (a) => {
        const data = bytes(globalThis.RAID_ASSETS[a.id]);
        if (a.type === "json") {
          this.assets[a.id] = new T.ObjectLoader().parse(
            JSON.parse(new TextDecoder().decode(data)),
          );
          this.assets[a.id].traverse((o) => {
            if (o.isMesh) {
              if (o.geometry.groups.length > 16) mergeGroups(o.geometry);
              o.frustumCulled = false;
              for (const m of Array.isArray(o.material)
                ? o.material
                : [o.material]) {
                m.side = T.DoubleSide;
                m.transparent = false;
                m.opacity = 1;
                m.depthWrite = true;
                finishSurface(m);
                if (/Skin/.test(m.name)) {
                  m.color.set("#b88b70");
                  m.roughness = 0.75;
                  m.metalness = 0;
                }
                if (/Shirt|Glove/.test(m.name)) {
                  m.roughness = 0.95;
                  m.metalness = 0;
                }
                if (/Metal|Slide/.test(m.name)) {
                  m.metalness = 0.78;
                  m.roughness = 0.36;
                }
              }
            }
          });
        } else if (a.type === "texture") {
          const url = URL.createObjectURL(
            new Blob([data], { type: "image/jpeg" }),
          );
          try {
            const texture = await new T.TextureLoader().loadAsync(url);
            texture.colorSpace = a.id.endsWith("color")
              ? T.SRGBColorSpace
              : T.NoColorSpace;
            texture.wrapS = texture.wrapT = T.RepeatWrapping;
            texture.anisotropy = Math.min(
              8,
              this.renderer.capabilities.getMaxAnisotropy(),
            );
            this.assets[a.id] = texture;
          } finally {
            URL.revokeObjectURL(url);
          }
        } else if (a.type === "hdr") {
          const parsed = new HDRLoader().parse(
              data.buffer.slice(
                data.byteOffset,
                data.byteOffset + data.byteLength,
              ),
            ),
            tex = new T.DataTexture(
              parsed.data,
              parsed.width,
              parsed.height,
              T.RGBAFormat,
              parsed.type,
            );
          tex.mapping = T.EquirectangularReflectionMapping;
          tex.needsUpdate = true;
          const pmrem = new T.PMREMGenerator(this.renderer);
          pmrem.compileEquirectangularShader();
          this.environment = pmrem.fromEquirectangular(tex).texture;
          this.scene.environment = this.environment;
          this.vmScene.environment = this.environment;
          tex.dispose();
          pmrem.dispose();
        } else
          this.assets[a.id] = await loader.parseAsync(
            data.buffer.slice(
              data.byteOffset,
              data.byteOffset + data.byteLength,
            ),
            "",
          );
        this.progress(++n / list.length);
      }),
    );
    this.assets.helmet.scene.traverse((o) => {
      if (o.isMesh)
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          if (m.transmission > 0) {
            m.transmission = 0;
            m.roughness = 0.3;
            m.metalness = 0.4;
          }
        }
    });
    this.makeMap();
    this.makeWeapons();
    const warm = this.character({ boss: true, heavy: true });
    this.scene.add(warm.obj);
    this.renderer.compile(this.scene, this.camera);
    this.scene.remove(warm.obj);
    this.ready = true;
    this.setLight("dawn");
    this.renderer.compile(this.scene, this.camera);
    this.renderer.compile(this.vmScene, this.vmCamera);
    return this;
  }
  staticMesh(object) {
    object.updateMatrixWorld(true);
    object.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.userData.noCollision) return;
      o.castShadow = true;
      o.receiveShadow = true;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        m.envMapIntensity = 0.7;
      }
      if (!o.geometry.boundsTree) {
        try {
          computeBoundsTree.call(o.geometry, { maxLeafSize: 12 });
        } catch {}
      }
      o.raycast = acceleratedRaycast;
      this.solids.push(o);
    });
  }
  instance(id, height = 1) {
    const obj = clone(this.assets[id].scene || this.assets[id]);
    obj.updateMatrixWorld(true);
    const b = new T.Box3().setFromObject(obj),
      s = b.getSize(new V()),
      c = b.getCenter(new V());
    if (id === "helmet") {
      b.min.y = 0.27;
      b.getSize(s);
      b.getCenter(c);
    }
    obj.position.set(-c.x, -b.min.y, -c.z);
    const g = new T.Group();
    g.add(obj);
    g.scale.setScalar(height / Math.max(0.01, s.y));
    return g;
  }
  makeMap() {
    this.useField("outpost");
  }
  useField(id) {
    if (this.fieldId === id) return;
    let field = this.fields.get(id);
    if (!field) {
      field = buildBattlefield(this, W.maps[id]);
      this.world.add(field.group);
      this.solids = [];
      this.staticMesh(field.group);
      field.solids = this.solids.slice();
      this.fields.set(id, field);
    }
    for (const [key, q] of this.fields) q.group.visible = key === id;
    this.field = field;
    this.fieldId = id;
    this.solids = field.solids.slice();
    this.lights = field.lights;
    this.menuPoint = new V(
      id === "quarry" ? 9 : 4,
      1.6,
      id === "dock" ? -1 : 0,
    );
    this.renderer.shadowMap.needsUpdate = true;
  }
  preview(id, light) {
    this.useField(id);
    this.setLight(light);
  }
  setLight(kind) {
    this.light = kind;
    const night = kind === "night";
    this.sun.intensity = night ? 0.35 : kind === "dusk" ? 2 : 3.2;
    if (this.field) {
      this.field.sky.visible = !night;
      this.scene.fog.density =
        this.field.theme === "sand"
          ? 0.007
          : this.field.theme === "wet"
            ? 0.011
            : 0.004;
    }
    this.sun.position.set(
      kind === "dusk" ? -70 : -42,
      night ? 75 : kind === "dusk" ? 30 : 85,
      -25,
    );
    this.hemi.intensity = night ? 0.38 : 0.85;
    this.sun.color.set(
      night ? "#7faddb" : kind === "dusk" ? "#ffad7b" : "#ffe2ba",
    );
    this.scene.background.set(
      night ? "#141e2b" : kind === "dusk" ? "#95918a" : "#a7b7bf",
    );
    this.scene.fog.color.copy(this.scene.background);
    this.scene.environmentIntensity = night ? 0.4 : 0.85;
    this.vmScene.environmentIntensity = night ? 0.5 : 0.8;
    for (const l of this.lights) {
      l.intensity = night ? 16 : kind === "dusk" ? 6 : 1;
      l.visible = this.settings.quality !== "low";
    }
    this.vmLight.intensity = night ? 1.8 : 2.6;
  }
  clearRaid() {
    for (const c of this.enemies.values()) this.dynamic.remove(c.obj);
    this.enemies.clear();
    for (const q of this.props.values()) this.dynamic.remove(q);
    this.props.clear();
    for (const q of this.loot.values()) this.dynamic.remove(q);
    this.loot.clear();
    for (const q of this.objectives.values()) this.dynamic.remove(q);
    this.objectives.clear();
    for (const q of this.zones.values()) this.dynamic.remove(q);
    this.zones.clear();
    for (const q of this.grenades.values()) this.dynamic.remove(q);
    this.grenades.clear();
    if (this.extraction) this.dynamic.remove(this.extraction);
    this.solids = this.solids.filter((o) => !o.userData.raidProp);
    this.tracers = [];
    this.shells = [];
    this.sparks = [];
    for (const e of this.effects) {
      this.scene.remove(e.obj);
      e.obj.material?.dispose();
    }
    this.effects = [];
  }
  attach(game) {
    this.clearRaid();
    this.game = game;
    game.worldRay = (o, d, max) => this.worldRay(o, d, max);
    this.useField(game.map.id);
    this.setLight(game.contract.light);
    for (const p of game.props) {
      const obj = makeBattleCover(this, p);
      obj.position.set(p.x, p.y || 0, p.z);
      obj.updateMatrixWorld(true);
      const bounds = new T.Box3().setFromObject(obj).getSize(new V());
      p.w = bounds.x;
      p.d = bounds.z;
      p.h = bounds.y;
      this.dynamic.add(obj);
      obj.userData.prop = p.id;
      obj.traverse((o) => {
        if (o.isMesh) o.userData.raidProp = p.id;
      });
      this.props.set(p.id, obj);
      this.staticMesh(obj);
    }
    for (const o of game.objectives) {
      const obj = this.terminal(game.contract.id === "blackout");
      obj.position.set(o.x, o.y || 0, o.z);
      obj.rotation.y = o.z < 0 ? 0 : Math.PI;
      this.dynamic.add(obj);
      this.objectives.set(o.id, obj);
    }
    const g = new T.Group(),
      ring = new T.Mesh(
        new T.RingGeometry(2.1, 2.2, 64),
        new T.MeshBasicMaterial({
          color: "#89bdaf",
          side: T.DoubleSide,
          transparent: true,
          opacity: 0.7,
        }),
      );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    g.add(ring);
    g.position.set(
      game.contract.extraction.x,
      game.floor(game.contract.extraction.x, game.contract.extraction.z),
      game.contract.extraction.z,
    );
    this.dynamic.add(g);
    this.extraction = g;
    this.flashAt = 0;
    this.kick = 0;
    this.lastSlot = "";
    this.shadowAt = -1;
    this.renderer.shadowMap.needsUpdate = true;
    this.spawnVisuals();
  }
  terminal(relay) {
    const g = new T.Group(),
      metal = material("#2f3d43", 0.65, 0.7),
      screen = new T.MeshStandardMaterial({
        color: "#80a799",
        emissive: "#4fbfb0",
        emissiveIntensity: 1.2,
        roughness: 0.5,
      });
    g.add(mesh(G.round, metal, 0, 0.48, 0, 0.78, 0.85, 0.5));
    const top = mesh(G.round, metal, 0, 0.95, 0, 0.8, 0.09, 0.58);
    top.rotation.x = -0.3;
    g.add(top);
    g.add(mesh(G.box, screen, 0, 1.03, -0.04, 0.48, 0.04, 0.28));
    if (relay) {
      g.add(mesh(G.cylinder, metal, 0.25, 1.38, 0.1, 0.025, 0.8, 0.025));
      g.add(mesh(G.box, metal, -0.22, 0.48, -0.27, 0.24, 0.3, 0.1));
    }
    return g;
  }
  spawnVisuals() {
    if (!this.game) return;
    for (const a of this.game.enemies)
      if (!this.enemies.has(a.id)) {
        const c = this.character(a);
        this.enemies.set(a.id, c);
        this.dynamic.add(c.obj);
      }
    for (const q of this.game.loot)
      if (!this.loot.has(q.id)) {
        const g = new T.Group(),
          m = material(
            q.kind === "medkit"
              ? "#c0b6a1"
              : q.kind === "armor"
                ? "#34424b"
                : "#5d6758",
          );
        g.add(mesh(G.round, m, 0, 0.18, 0, 0.46, 0.28, 0.32));
        const stripe = mesh(
          G.box,
          new T.MeshStandardMaterial({
            color: q.kind === "medkit" ? "#dc8d72" : "#b1bd9e",
            emissive: "#65563d",
            emissiveIntensity: 0.25,
          }),
          0,
          0.33,
          0,
          0.3,
          0.02,
          0.06,
        );
        g.add(stripe);
        g.position.set(q.x, q.y || 0, q.z);
        this.dynamic.add(g);
        this.loot.set(q.id, g);
      }
  }
  bakeGun() {
    const source = clone(this.assets.akm),
      mixer = new T.AnimationMixer(source);
    mixer
      .clipAction(source.animations.find((a) => a.name.endsWith("|Idle")))
      .play();
    mixer.update(0.01);
    source.updateMatrixWorld(true);
    const gun = source.getObjectByName("AKM_model"),
      g = gun.geometry.clone(),
      p = g.attributes.position,
      pt = new V();
    for (let i = 0; i < p.count; i++) {
      gun.getVertexPosition(i, pt);
      pt.applyMatrix4(gun.matrixWorld);
      p.setXYZ(i, pt.x, pt.y, pt.z);
    }
    g.deleteAttribute("skinIndex");
    g.deleteAttribute("skinWeight");
    g.computeVertexNormals();
    const m = new T.Mesh(g, gun.material);
    m.scale.setScalar(0.0004);
    m.rotation.y = Math.PI / 2;
    const group = new T.Group();
    group.add(m);
    group.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(group),
      c = box.getCenter(new V());
    m.position.sub(c);
    this.staticGun = group;
  }
  character(a) {
    const obj = this.instance("operator", a.boss ? 2.18 : 1.82),
      model = obj.children[0],
      mixer = new T.AnimationMixer(model),
      clip = this.assets.operator.animations[0].clone();
    for (const track of clip.tracks)
      if (
        track.name.endsWith(".position") &&
        /torso_joint_1|Armature/.test(track.name)
      ) {
        for (let i = 0; i < track.values.length; i += 3) {
          track.values[i] = track.values[0];
          track.values[i + 2] = track.values[2];
        }
      }
    const action = mixer.clipAction(clip);
    action.play();
    mixer.update(0);
    const body = new T.Group();
    body.add(obj);
    model.traverse((o) => {
      if (o.isMesh) {
        o.material = o.material.clone();
        o.material.color.set(a.boss ? "#273237" : "#3d484b");
        o.material.roughness = 0.95;
        o.castShadow = true;
      }
    });
    const armor = material(
        a.boss ? "#323b3e" : a.heavy ? "#525c50" : "#464f52",
        0.84,
        0.25,
      ),
      web = material("#222b2e", 0.98),
      gear = new T.Group();
    gear.add(mesh(G.round, armor, 0, 1.12, 0.04, 0.47, 0.5, 0.33));
    gear.add(mesh(G.round, armor, 0, 1.42, 0, 0.44, 0.16, 0.3));
    for (const x of [-0.16, 0, 0.16])
      gear.add(mesh(G.round, web, x, 0.98, 0.22, 0.12, 0.2, 0.09));
    for (const x of [-0.25, 0.25])
      gear.add(mesh(G.round, armor, x, 1.3, 0, 0.13, 0.19, 0.29));
    gear.add(
      mesh(
        G.box,
        new T.MeshStandardMaterial({
          color: "#ac5843",
          emissive: "#412014",
          roughness: 0.8,
        }),
        0.23,
        1.28,
        0.16,
        0.08,
        0.08,
        0.01,
      ),
    );
    body.add(gear);
    const helmet = this.instance("helmet", a.boss ? 0.52 : 0.43);
    helmet.position.set(0, a.boss ? 1.75 : 1.45, 0);
    body.add(helmet);
    if (a.boss) gear.scale.set(1.22, 1.17, 1.15);
    const shield = new T.Group();
    shield.add(
      mesh(
        G.round,
        material("#283237", 0.75, 0.7),
        0,
        1.08,
        0.42,
        0.85,
        1.35,
        0.085,
      ),
    );
    shield.add(
      mesh(
        G.round,
        material("#101d23", 0.24, 0.5),
        0,
        1.48,
        0.472,
        0.38,
        0.15,
        0.015,
      ),
    );
    for (const x of [-0.32, 0.32])
      for (const y of [0.6, 1.1, 1.6])
        shield.add(
          mesh(
            G.sphere,
            material("#78837c", 0.4, 0.8),
            x,
            y,
            0.475,
            0.018,
            0.018,
            0.012,
          ),
        );
    shield.visible = false;
    body.add(shield);
    const weapon = this.staticGun.clone(true);
    weapon.position.set(0.14, 1.14, 0.28);
    weapon.rotation.y = Math.PI;
    body.add(weapon);
    const flash = new T.Sprite(
      new T.SpriteMaterial({
        map: this.glowTexture,
        blending: T.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    );
    flash.scale.set(0.3, 0.3, 1);
    flash.position.set(0.13, 1.27, 0.78);
    body.add(flash);
    flash.visible = false;
    const bones = {};
    model.traverse((o) => {
      if (o.isBone) bones[o.name] = o;
    });
    body.position.set(a.x || 0, 0, a.z || 0);
    body.rotation.y = (a.yaw || 0) + Math.PI;
    return {
      obj: body,
      model,
      mixer,
      action,
      weapon,
      flash,
      shield,
      bones,
      dead: false,
      walkTime: 0,
    };
  }
  makeWeapons() {
    this.bakeGun();
    for (const id of ["akm", "pistol", "shotgun"]) {
      const source = clone(this.assets[id === "shotgun" ? "akm" : id]),
        normal = new T.Group(),
        root = new T.Group();
      normal.add(source);
      root.add(normal);
      normal.scale.setScalar(id === "pistol" ? 0.0007 : 0.0004);
      normal.rotation.y = Math.PI / 2;
      normal.position.set(
        id === "pistol" ? -0.255 : -0.077,
        0,
        id === "pistol" ? 0.1 : 0.15,
      );
      const mixer = new T.AnimationMixer(source),
        actions = {};
      for (const clip of source.animations) {
        const name = clip.name.split("|").at(-1).toLowerCase();
        actions[name] = mixer.clipAction(clip);
        if (name !== "idle") {
          actions[name].setLoop(T.LoopOnce, 1);
          actions[name].clampWhenFinished = true;
        }
      }
      actions.idle.play();
      mixer.update(0.01);
      let pump = null;
      if (id === "shotgun") {
        source.getObjectByName("AKM_model").visible = false;
        const gun = clone(this.assets.shotgun);
        root.add(gun);
        pump = gun.getObjectByName("pump");
      }
      source.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = false;
          o.receiveShadow = false;
        }
      });
      root.position.set(
        id === "pistol" ? 0.15 : 0.14,
        id === "pistol" ? -0.22 : -0.245,
        id === "shotgun" ? -0.42 : id === "pistol" ? -0.48 : -0.44,
      );
      this.vmRoot.add(root);
      const flash = new T.Sprite(
        new T.SpriteMaterial({
          map: this.glowTexture,
          blending: T.AdditiveBlending,
          depthWrite: false,
          transparent: true,
        }),
      );
      flash.scale.set(id === "shotgun" ? 0.25 : 0.16, 0.13, 1);
      flash.position.set(
        0,
        id === "pistol" ? 0.11 : 0.06,
        id === "pistol" ? -0.32 : id === "shotgun" ? -0.63 : -0.43,
      );
      flash.visible = false;
      root.add(flash);
      root.visible = false;
      this.vms[id] = {
        root,
        source,
        normal,
        mixer,
        actions,
        current: "idle",
        flash,
        pump,
      };
    }
  }
  playVM(name, id) {
    const v = this.vms[id];
    if (!v) return;
    if (id === "shotgun" && name === "reload") name = "idle";
    const action = v.actions[name];
    if (!action) return;
    for (const [a, b] of Object.entries(v.actions)) if (a !== name) b.stop();
    action.reset().play();
    if (name === "shoot") {
      const w = D.weapons.find((w) => w.id === id);
      action.setEffectiveTimeScale(action.getClip().duration / w.rate);
    }
    v.current = name;
  }
  worldRay(o, d, max) {
    if (!this.ready) return null;
    this.ray.set(new V(o.x, o.y, o.z), new V(d.x, d.y, d.z));
    this.ray.far = max;
    const hit = this.ray.intersectObjects(
      this.solids.filter(
        (m) =>
          m.visible &&
          (!m.userData.raidProp ||
            !this.game?.props.find((p) => p.id === m.userData.raidProp)
              ?.destroyed),
      ),
      false,
    )[0];
    return hit ? hit.distance : null;
  }
  makeEffects() {
    this.tracerG = new T.BufferGeometry();
    this.tracerG.setAttribute(
      "position",
      new T.BufferAttribute(new Float32Array(96 * 6), 3),
    );
    this.tracerG.setAttribute(
      "color",
      new T.BufferAttribute(new Float32Array(96 * 6), 3),
    );
    this.tracerLines = new T.LineSegments(
      this.tracerG,
      new T.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.tracerLines.frustumCulled = false;
    this.scene.add(this.tracerLines);
    this.tracerG.setDrawRange(0, 0);
    this.shells = [];
    this.shellMesh = new T.InstancedMesh(
      G.cylinder,
      material("#b6a16d", 0.3, 0.8),
      64,
    );
    this.shellMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.shellMesh.frustumCulled = false;
    this.shellMesh.count = 0;
    this.scene.add(this.shellMesh);
    this.sparks = [];
    this.sparkMesh = new T.InstancedMesh(
      G.sphere,
      new T.MeshBasicMaterial({
        color: "#ffd49e",
        transparent: true,
        opacity: 0.85,
      }),
      180,
    );
    this.sparkMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.sparkMesh.frustumCulled = false;
    this.sparkMesh.count = 0;
    this.scene.add(this.sparkMesh);
    this.dummy = new T.Object3D();
  }
  event(e) {
    if (e.type === "fire") {
      if (e.owner === "player") {
        this.kick = Math.min(0.1, this.kick + 0.035);
        this.flashAt = this.time + 0.055;
        this.firedFrame = true;
        this.playVM("shoot", e.weapon);
      }
      for (const end of e.ends) {
        this.tracers.push({
          start: new V(e.origin.x, e.origin.y, e.origin.z),
          end: new V(end.x, end.y, end.z),
          age: 0,
          color:
            e.owner === "player"
              ? new T.Color("#ffe4af")
              : new T.Color("#ffa778"),
        });
      }
      this.tracers = this.tracers.slice(-96);
      if (e.owner === "player" && this.game) {
        const p = this.game.player,
          d = C.direction(p.yaw),
          right = new V(Math.cos(p.yaw), 0, -Math.sin(p.yaw));
        this.shells.push({
          x: e.origin.x + right.x * 0.15 + d.x * 0.2,
          y: e.origin.y - 0.13,
          z: e.origin.z + right.z * 0.15 + d.z * 0.2,
          vx: right.x * 2 + d.x * 0.2,
          vy: 1.8,
          vz: right.z * 2 + d.z * 0.2,
          age: 0,
          bounces: 0,
        });
        this.shells = this.shells.slice(-64);
      }
    }
    if (e.type === "reload") this.playVM("reload", e.weapon);
    if (e.type === "equip") {
      this.lastSlot = "";
      this.switchAt = this.time;
    }
    if (e.type === "impact" || e.type === "hit") {
      for (let i = 0; i < (e.enemy || e.type === "hit" ? 3 : 5); i++)
        this.sparks.push({
          x: e.x,
          y: e.y,
          z: e.z,
          vx: (Math.random() - 0.5) * 3,
          vy: Math.random() * 2.5,
          vz: (Math.random() - 0.5) * 3,
          life: 0.2 + Math.random() * 0.3,
        });
      this.sparks = this.sparks.slice(-180);
    }
    if (e.type === "explosion") {
      const sprite = new T.Sprite(
        new T.SpriteMaterial({
          map: this.glowTexture,
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      );
      sprite.position.set(e.x, e.y + 0.7, e.z);
      sprite.scale.setScalar(0.1);
      this.scene.add(sprite);
      this.effects.push({
        obj: sprite,
        age: 0,
        life: 0.65,
        radius: e.radius * 2,
        kind: "blast",
      });
      this.shock = 0.18;
      for (let i = 0; i < 24; i++)
        this.sparks.push({
          x: e.x,
          y: e.y + 0.4,
          z: e.z,
          vx: (Math.random() - 0.5) * 12,
          vy: Math.random() * 8,
          vz: (Math.random() - 0.5) * 12,
          life: 0.7,
        });
    }
    if (e.type === "phase") this.shock = 0.1;
  }
  updateEffects(dt, paused) {
    if (!paused) {
      for (const t of this.tracers) t.age += dt;
      this.tracers = this.tracers.filter((t) => t.age < 0.45);
      for (const q of this.shells) {
        q.age += dt;
        q.vy -= dt * 9.8;
        q.x += q.vx * dt;
        q.z += q.vz * dt;
        q.y += q.vy * dt;
        if (q.y < 0.025) {
          q.y = 0.025;
          q.vy = Math.abs(q.vy) * 0.35;
          q.vx *= 0.65;
          q.vz *= 0.65;
          q.bounces++;
        }
      }
      this.shells = this.shells.filter((q) => q.age < 2);
      for (const p of this.sparks) {
        p.life -= dt;
        p.vy -= dt * 8;
        p.x += p.vx * dt;
        p.y = Math.max(0.04, p.y + p.vy * dt);
        p.z += p.vz * dt;
      }
      this.sparks = this.sparks.filter((p) => p.life > 0).slice(-180);
      for (const e of this.effects) e.age += dt;
    }
    const pos = this.tracerG.attributes.position,
      col = this.tracerG.attributes.color;
    let count = 0;
    for (const q of this.tracers) {
      const d = q.end.clone().sub(q.start),
        len = d.length(),
        head = Math.min(len, q.age * 150 + 0.3),
        tail = Math.max(0, head - 2.1);
      if (q.age > len / 150 + 0.035) continue;
      const a = q.start.clone().addScaledVector(d, tail / Math.max(0.01, len)),
        b = q.start.clone().addScaledVector(d, head / Math.max(0.01, len));
      pos.setXYZ(count * 2, a.x, a.y, a.z);
      pos.setXYZ(count * 2 + 1, b.x, b.y, b.z);
      col.setXYZ(count * 2, q.color.r * 0.4, q.color.g * 0.4, q.color.b * 0.4);
      col.setXYZ(count * 2 + 1, q.color.r, q.color.g, q.color.b);
      count++;
    }
    pos.needsUpdate = col.needsUpdate = true;
    this.tracerG.setDrawRange(0, count * 2);
    this.shellMesh.count = this.shells.length;
    for (const [i, q] of this.shells.entries()) {
      this.dummy.position.set(q.x, q.y, q.z);
      this.dummy.rotation.set(
        q.bounces ? Math.PI / 2 : q.age * 8,
        q.age * 5,
        0.5,
      );
      this.dummy.scale.set(0.007, 0.034, 0.007);
      this.dummy.updateMatrix();
      this.shellMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.shellMesh.instanceMatrix.needsUpdate = true;
    this.dummy.rotation.set(0, 0, 0);
    this.sparkMesh.count = this.sparks.length;
    for (const [i, p] of this.sparks.entries()) {
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.scale.setScalar(Math.min(0.025, p.life * 0.12));
      this.dummy.updateMatrix();
      this.sparkMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.sparkMesh.instanceMatrix.needsUpdate = true;
    this.effects = this.effects.filter((e) => {
      if (e.age >= e.life) {
        this.scene.remove(e.obj);
        e.obj.material.dispose();
        return false;
      }
      const f = e.age / e.life;
      e.obj.scale.setScalar(0.2 + e.radius * Math.sin(f * Math.PI * 0.6));
      e.obj.material.opacity = (1 - f) * (1 - f);
      return true;
    });
  }
  updateActors(dt, paused) {
    const game = this.game,
      p = game.player;
    this.spawnVisuals();
    for (const a of game.enemies) {
      const c = this.enemies.get(a.id);
      c.obj.position.lerp(new V(a.x, a.y || 0, a.z), 1 - Math.exp(-dt * 35));
      const targetYaw = a.yaw + Math.PI;
      c.obj.rotation.y +=
        Math.atan2(
          Math.sin(targetYaw - c.obj.rotation.y),
          Math.cos(targetYaw - c.obj.rotation.y),
        ) *
        (1 - Math.exp(-dt * 12));
      c.flash.visible = a.hp > 0 && game.t - a.lastShot < 0.12;
      if (a.hp <= 0) {
        const f = clamp((game.t - a.deadAt) / 0.7, 0, 1);
        c.obj.rotation.z = f * Math.PI * 0.49;
        c.obj.position.y = (a.y || 0) + f * 0.24;
        c.obj.position.x = a.x + f * 0.14;
        c.weapon.visible = f < 0.4;
        c.shield.visible = false;
        c.flash.visible = false;
        continue;
      }
      c.weapon.visible = true;
      c.action.timeScale = a.moving ? (a.state === "patrol" ? 0.65 : 1.2) : 0;
      c.mixer.update(paused ? 0 : dt);
      if (a.moving) c.walkTime += dt;
      const scale = a.boss ? 1.2 : 1,
        gunY = (a.alertUntil > game.t ? 1.2 : 1.05) * scale;
      c.weapon.position.y = gunY;
      c.weapon.position.z = 0.28 * scale;
      c.weapon.scale.setScalar(scale);
      c.obj.updateMatrixWorld(true);
      const world = (x, y, z) =>
        c.obj.localToWorld(new V(x * scale, y * scale, z * scale));
      poseArm(
        c.bones.Skeleton_arm_joint_R,
        c.bones.Skeleton_arm_joint_R__2_,
        c.bones.Skeleton_arm_joint_R__3_,
        world(0.13, gunY / scale - 0.02, 0.18),
        world(0.55, 1.03, -0.18),
      );
      poseArm(
        c.bones.Skeleton_arm_joint_L__4_,
        c.bones.Skeleton_arm_joint_L__3_,
        c.bones.Skeleton_arm_joint_L__2_,
        world(-0.08, gunY / scale + 0.01, 0.5),
        world(-0.55, 1.05, 0),
      );
      c.shield.visible = !!a.shield;
      c.shield.rotation.x = a.chargeUntil > game.t ? -0.08 : 0;
      if (a.boss) c.obj.scale.setScalar(1 + (a.phase - 1) * 0.025);
    }
    for (const q of game.props) {
      const obj = this.props.get(q.id);
      obj.visible = !q.destroyed;
    }
    for (const q of game.loot) {
      const obj = this.loot.get(q.id);
      obj.visible = !q.taken;
    }
    for (const q of game.objectives) {
      const obj = this.objectives.get(q.id);
      obj.visible = !q.done;
    }
    this.extraction.visible = game.readyToExtract;
    this.extraction.children[0].material.opacity =
      0.5 + Math.sin(this.time * 3) * 0.15;
    const active = new Set();
    for (const q of game.grenades) {
      active.add(q.id);
      let obj = this.grenades.get(q.id);
      if (!obj) {
        obj = mesh(
          G.sphere,
          material("#485346", 0.5, 0.65),
          0,
          0,
          0,
          0.065,
          0.09,
          0.065,
        );
        this.dynamic.add(obj);
        this.grenades.set(q.id, obj);
      }
      obj.position.set(q.x, q.y, q.z);
      obj.rotation.z = this.time * 9;
    }
    for (const [id, obj] of this.grenades)
      if (!active.has(id)) {
        this.dynamic.remove(obj);
        this.grenades.delete(id);
      }
    const dangers = new Set();
    for (const q of game.danger) {
      dangers.add(q.id);
      let obj = this.zones.get(q.id);
      if (!obj) {
        obj = new T.Group();
        const ring = new T.Mesh(
          new T.RingGeometry(q.radius - 0.06, q.radius, 48),
          new T.MeshBasicMaterial({
            color: "#ef9a63",
            side: T.DoubleSide,
            transparent: true,
            opacity: 0.85,
          }),
        );
        ring.rotation.x = -Math.PI / 2;
        obj.add(ring);
        const blast = mesh(
          G.sphere,
          new T.MeshBasicMaterial({ color: "#ffc693" }),
          0,
          4,
          0,
          0.08,
          0.08,
          0.08,
        );
        obj.add(blast);
        obj.position.set(q.x, (q.y ?? game.floor(q.x, q.z)) + 0.06, q.z);
        this.dynamic.add(obj);
        this.zones.set(q.id, obj);
      }
      obj.children[1].position.y = Math.max(0.1, (q.until - game.t) * 7);
      obj.children[0].material.opacity = 0.55 + Math.sin(game.t * 17) * 0.3;
    }
    for (const [id, obj] of this.zones)
      if (!dangers.has(id)) {
        this.dynamic.remove(obj);
        this.zones.delete(id);
      }
  }
  resize() {
    const w = innerWidth,
      h = innerHeight,
      pixel =
        Math.min(
          devicePixelRatio || 1,
          this.settings.quality === "low" ? 0.85 : 1.35,
        ) * this.basePixel;
    if (this.width === w && this.height === h && this.pixel === pixel) return;
    this.width = w;
    this.height = h;
    this.pixel = pixel;
    this.renderer.setPixelRatio(pixel);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(pixel);
    this.composer.setSize(w, h);
    this.ssao.setSize(Math.ceil(w * pixel * 0.5), Math.ceil(h * pixel * 0.5));
    this.camera.aspect = this.vmCamera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.vmCamera.updateProjectionMatrix();
    this.fxaa.material.uniforms.resolution.value.set(
      1 / (w * pixel),
      1 / (h * pixel),
    );
  }
  render(dt, { playing = false, paused = false, aim = false } = {}) {
    this.resize();
    this.time += paused ? 0 : dt;
    const low = this.settings.quality === "low";
    this.ssao.enabled = this.settings.quality === "high";
    this.bloom.enabled = this.settings.quality === "high";
    this.renderer.shadowMap.enabled = !low;
    if (this.time > (this.shadowAt || 0)) {
      this.renderer.shadowMap.needsUpdate = true;
      this.shadowAt = this.time + 0.15;
    }
    if (!playing || !this.game) {
      this.headlamp.intensity = 0;
      const point =
        this.fieldId === "outpost"
          ? [-9, 7, 40]
          : this.fieldId === "quarry"
            ? [-21, 9, 35]
            : [-27, 8, 32];
      this.camera.position.set(...point);
      const menuFov = this.settings.fov || 74;
      if (this.camera.fov !== menuFov) {
        this.camera.fov = menuFov;
        this.camera.updateProjectionMatrix();
      }
      this.camera.lookAt(this.menuPoint || new V());
    } else {
      const game = this.game,
        p = game.player;
      this.updateActors(dt, paused);
      const eye = game.eye();
      this.camera.position.set(eye.x, eye.y, eye.z);
      this.headlamp.intensity = p.flashlight
        ? this.light === "night"
          ? 140
          : 18
        : 0;
      this.headlamp.position.set(eye.x, eye.y - 0.1, eye.z);
      const dir = C.direction(p.yaw, p.pitch);
      this.headlamp.target.position.set(
        eye.x + dir.x * 20,
        eye.y + dir.y * 20,
        eye.z + dir.z * 20,
      );
      this.camera.rotation.set(p.pitch, p.yaw, -p.lean * 0.045, "YXZ");
      const fov = aim
        ? (this.settings.fov || 74) - 18
        : this.settings.fov || 74;
      if (Math.abs(this.camera.fov - fov) > 0.02) {
        this.camera.fov += (fov - this.camera.fov) * (1 - Math.exp(-dt * 13));
        this.camera.updateProjectionMatrix();
      }
    }
    if (this.field?.weather.visible) {
      const eye = playing ? this.game.eye() : this.camera.position;
      this.field.weather.position.set(
        eye.x,
        eye.y - ((this.time * 14) % 24),
        eye.z,
      );
    }
    if (this.dust) this.dust.position.y = Math.sin(this.time * 0.08) * 0.25;
    this.updateEffects(dt, paused);
    this.renderer.autoClear = true;
    if (this.ready && !low) this.composer.render(dt);
    else this.renderer.render(this.scene, this.camera);
    if (playing && this.game && this.ready && this.game.status !== "dead") {
      const game = this.game,
        w = game.weapon,
        v = this.vms[w.id];
      if (this.lastSlot !== w.id) {
        for (const [id, q] of Object.entries(this.vms))
          q.root.visible = id === w.id;
        this.lastSlot = w.id;
        this.switchAt = this.time;
        this.playVM("idle", w.id);
      }
      if (!paused) v.mixer.update(dt);
      if (
        v.current === "shoot" &&
        v.actions.shoot?.time >= v.actions.shoot.getClip().duration - 0.01
      )
        this.playVM("idle", w.id);
      if (v.current === "reload" && !game.reloadState)
        this.playVM("idle", w.id);
      const aiming = aim && !game.reloadState,
        normalPos =
          w.id === "pistol"
            ? [0.15, -0.22, -0.48]
            : w.id === "shotgun"
              ? [0.14, -0.245, -0.42]
              : [0.14, -0.245, -0.44],
        target = new V(
          aiming ? 0 : normalPos[0],
          aiming ? (w.id === "pistol" ? -0.153 : -0.12) : normalPos[1],
          normalPos[2] - (aiming ? 0.04 : 0),
        );
      this.kick *= Math.exp(-dt * 17);
      target.z += this.kick;
      target.y -= Math.max(0, 0.2 - (this.time - this.switchAt)) * 0.8;
      const inspect =
        game.inspectUntil > game.t
          ? Math.sin(
              clamp(
                (game.inspectUntil - game.t) / (w.id === "pistol" ? 2.1 : 2.6),
                0,
                1,
              ) * Math.PI,
            )
          : 0;
      v.root.position.lerp(target, 1 - Math.exp(-dt * 16));
      v.root.rotation.set(
        inspect * (w.id === "shotgun" ? -0.2 : w.id === "akm" ? -0.08 : 0.22),
        inspect * (w.id === "akm" ? -0.48 : 0.65),
        inspect * (w.id === "akm" ? 0.25 : -0.35) + game.player.lean * -0.03,
      );
      v.flash.visible =
        (this.time < this.flashAt || this.firedFrame) && !paused;
      if (w.id === "shotgun") {
        v.root.updateMatrixWorld(true);
        const loading = !!game.reloadState,
          elapsed = loading ? game.t - game.reloadState.started : 0,
          cycle = (elapsed / 0.5) % 1,
          reach = loading ? Math.sin(cycle * Math.PI) : 0;
        const target = v.root.localToWorld(
            new V(
              -0.04 - reach * 0.04,
              0.075 - reach * 0.3,
              0.13 + reach * 0.08,
            ),
          ),
          pole = v.root.localToWorld(new V(-0.5, -0.2, 0.22));
        poseArm(
          v.source.getObjectByName("UpperArmL"),
          v.source.getObjectByName("LowerArmL"),
          v.source.getObjectByName("HandL"),
          target,
          pole,
        );
      }
      if (v.pump)
        v.pump.position.z =
          -Math.sin(clamp((game.cooldown - game.t) / w.rate, 0, 1) * Math.PI) *
          0.09;
      this.vmRoot.position.y = game.player.sprinting
        ? -0.06
        : game.healState
          ? -0.2
          : 0;
      this.renderer.autoClear = false;
      this.renderer.clearDepth();
      this.renderer.render(this.vmScene, this.vmCamera);
      this.renderer.autoClear = true;
      this.firedFrame = false;
    }
  }
  project(point) {
    const q = new V(point.x, point.y || 1, point.z).project(this.camera);
    return {
      x: (q.x * 0.5 + 0.5) * this.width,
      y: (-0.5 * q.y + 0.5) * this.height,
      visible: q.z < 1 && q.z > 0 && Math.abs(q.x) < 1 && Math.abs(q.y) < 1,
    };
  }
}
