import { attachmentModel } from "./weapon-parts.js";
import { sanitizeSetup } from "./attachments.js";
import * as T from "three";
import { clone } from "/vendor/skeleton.js";
import { WEAPONS, weaponStats } from "./shared.js";
const templates = {};
export async function loadPistol() {
  await Promise.all(
    ["akm", "glock", "arms", "human", "sniper", "shotgun"].map(async (id) => {
      const response = await fetch("/assets/" + id + ".json");
      if (!response.ok) throw new Error(id + " model unavailable");
      templates[id] = new T.ObjectLoader().parse(await response.json());
    }),
  );
}
function rig(id, withArms = true) {
  const longGun = id === "sniper" || id === "shotgun";
  const model = clone(templates[id === "pistol" ? "glock" : "akm"]);
  const group = new T.Group(),
    normalized = new T.Group();
  group.add(normalized);
  normalized.add(model);
  const scale = id === "pistol" ? 0.0007 : 0.0004;
  normalized.scale.setScalar(scale);
  normalized.rotation.y = Math.PI / 2;
  normalized.position.set(
    id === "pistol" ? -0.255 : -0.077,
    0,
    id === "pistol" ? 0.1 : 0.15,
  );
  const mixer = new T.AnimationMixer(model),
    actions = {};
  for (const clip of model.animations)
    actions[clip.name.split("|").at(-1).toLowerCase()] = mixer.clipAction(clip);
  actions.idle?.play();
  mixer.update(0.01);
  model.traverse((o) => {
    if (o.isMesh) {
      o.frustumCulled = false;
      o.castShadow = false;
    }
  });
  let staticModel = null;
  if (longGun) {
    model.getObjectByName("AKM_model").visible = false;
    staticModel = templates[id].clone(true);
    group.add(staticModel);
  }
  const originalArms = model.getObjectByName("ArmModel");
  if (originalArms) originalArms.visible = false;
  let sync = () => {};
  if (withArms) {
    const arms = clone(templates.arms);
    normalized.add(arms);
    const pairs = [];
    arms.traverse((b) => {
      if (b.isBone) {
        const source = model.getObjectByName(b.name);
        if (source) pairs.push([b, source]);
      }
    });
    const armature = arms.getObjectByName("Armature"),
      sourceArmature = model.getObjectByName("Armature");
    if (armature && sourceArmature) {
      armature.position.copy(sourceArmature.position);
      armature.quaternion.copy(sourceArmature.quaternion);
      armature.scale.copy(sourceArmature.scale);
    }
    sync = () => {
      for (const [target, source] of pairs) {
        target.position.copy(source.position);
        target.quaternion.copy(source.quaternion);
        target.scale.copy(source.scale);
      }
      arms.updateMatrixWorld(true);
    };
    sync();
  }
  const muzzle = new T.Object3D();
  muzzle.position.set(
    0,
    id === "pistol" ? 0.11 : 0.095,
    id === "pistol"
      ? -0.29
      : id === "sniper"
        ? -0.635
        : id === "shotgun"
          ? -0.503
          : -0.35,
  );
  group.add(muzzle);
  const flash = new T.Mesh(
    new T.ConeGeometry(0.035, 0.14, 7),
    new T.MeshBasicMaterial({
      color: 0xffd49b,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
  );
  flash.rotation.x = -Math.PI / 2;
  flash.position.z = -0.055;
  flash.visible = false;
  muzzle.add(flash);
  const baseMuzzle = muzzle.position.clone();
  let attached = null,
    signature = "",
    setup = sanitizeSetup(null),
    shotAge = 10;
  function configure(raw) {
    const next = sanitizeSetup(raw),
      key = JSON.stringify(next);
    if (key === signature) return;
    signature = key;
    setup = next;
    if (attached) {
      group.remove(attached);
      attached.traverse((o) => o.geometry?.dispose());
    }
    const result = attachmentModel(id, setup, baseMuzzle);
    attached = result.group;
    group.add(attached);
    muzzle.position.copy(baseMuzzle);
    muzzle.position.z -= result.extension;
    const scope = staticModel?.getObjectByName("scope");
    if (scope) scope.visible = setup.optic === "none";
  }
  configure(null);
  let current = null,
    remaining = 0;
  function play(name, duration) {
    if (name === "shoot") {
      shotAge = 0;
      if (id === "pistol" || longGun) {
        current?.stop();
        current = null;
        remaining = 0;
        actions.idle?.setEffectiveWeight(1).play();
        return true;
      }
    }
    const action = actions[name];
    if (!action) return false;
    if (current) current.stop();
    actions.idle?.setEffectiveWeight(0);
    action.reset().setLoop(T.LoopOnce, 1);
    action.clampWhenFinished = true;
    action.timeScale = action.getClip().duration / duration;
    action.setEffectiveWeight(1).play();
    current = action;
    remaining = duration;
    return true;
  }
  return {
    group,
    configure,
    model,
    muzzle,
    flash,
    play,
    reset() {
      shotAge = 10;
      current?.stop();
      current = null;
      remaining = 0;
      actions.idle?.reset().setEffectiveWeight(1).play();
    },
    update(dt) {
      remaining -= dt;
      if (current && remaining <= 0) {
        current.stop();
        current = null;
        actions.idle?.reset().setEffectiveWeight(1).play();
      }
      mixer.update(dt);
      shotAge += dt;
      if (id === "pistol" && shotAge < 0.15) {
        const slide = model.getObjectByName("Slide");
        if (slide) {
          model.updateMatrixWorld(true);
          const q = slide.parent
              .getWorldQuaternion(new T.Quaternion())
              .invert(),
            scale = slide.parent.getWorldScale(new T.Vector3());
          const cycle =
            shotAge < 0.025
              ? shotAge / 0.025
              : Math.max(0, 1 - (shotAge - 0.025) / 0.125);
          const delta = new T.Vector3(-35 * cycle, 0, 0)
            .applyQuaternion(q)
            .divide(scale);
          slide.position.add(delta);
        }
      }
      if (staticModel) {
        const pump = staticModel.getObjectByName("pump");
        if (pump)
          pump.position.z =
            shotAge > 0.18 && shotAge < 0.65
              ? Math.sin(((shotAge - 0.18) / 0.47) * Math.PI) * 0.065
              : 0;
      }
      sync();
    },
  };
}
export function createViewmodel(camera) {
  const root = new T.Group();
  camera.add(root);
  const pose = new T.Group();
  root.add(pose);
  const rigs = Object.fromEntries(
    Object.keys(WEAPONS).map((id) => [id, rig(id)]),
  );
  for (const r of Object.values(rigs)) pose.add(r.group);
  let selected = "pistol",
    ads = 0,
    sprint = 0,
    phase = 0,
    shotAt = -10,
    inspectAt = -10,
    reloadAt = -10,
    swayX = 0,
    swayY = 0,
    previousUpdate = 0;
  const rim = new T.PointLight(0xb4ceec, 0.65, 1.5);
  rim.position.set(-0.4, 0.25, 0.05);
  root.add(rim);
  const api = {
    root,
    get muzzle() {
      return rigs[selected].muzzle;
    },
    get gun() {
      return rigs[selected];
    },
    equip(id) {
      if (!rigs[id] || id === selected) return;
      rigs[selected].reset();
      selected = id;
      shotAt = inspectAt = reloadAt = -10;
      ads = 0;
    },
    configure(loadouts) {
      for (const [id, r] of Object.entries(rigs)) r.configure(loadouts?.[id]);
    },
    fire(t) {
      shotAt = t;
      inspectAt = -10;
      rigs[selected].play("shoot", Math.min(WEAPONS[selected].interval, 0.3));
    },
    reload(t, duration = WEAPONS[selected].reload) {
      reloadAt = t;
      inspectAt = -10;
      rigs[selected].play("reload", duration);
    },
    inspect(t) {
      if (t - reloadAt >= WEAPONS[selected].reload) inspectAt = t;
    },
    reset() {
      for (const r of Object.values(rigs)) r.reset();
      shotAt = inspectAt = reloadAt = -10;
    },
    update(dt, now, state, input, look) {
      const animationDelta = previousUpdate
        ? Math.min(0.2, Math.max(0, now - previousUpdate))
        : dt;
      previousUpdate = now;
      for (const [id, r] of Object.entries(rigs)) {
        r.group.visible = id === selected;
        if (id === selected) r.update(animationDelta);
      }
      const speed = Math.hypot(state.vx, state.vz),
        moving = state.grounded ? Math.min(1, speed / 5) : 0;
      phase += speed * dt * 1.8;
      const stats = weaponStats(selected, input.loadout);
      ads = T.MathUtils.damp(ads, input.aim ? 1 : 0, 2.8 / stats.ads, dt);
      sprint = T.MathUtils.damp(
        sprint,
        input.sprint && speed > 5 && !input.aim ? 1 : 0,
        10,
        dt,
      );
      swayX = T.MathUtils.damp(
        swayX,
        T.MathUtils.clamp(look.x, -0.04, 0.04),
        12,
        dt,
      );
      swayY = T.MathUtils.damp(
        swayY,
        T.MathUtils.clamp(look.y, -0.04, 0.04),
        12,
        dt,
      );
      const shot = now - shotAt,
        kick =
          shot >= 0 && shot < 0.25
            ? (1 - Math.exp(-shot * 180)) * Math.exp(-shot * 22) * stats.recoil
            : 0;
      const it = now - inspectAt,
        inspect = it >= 0 && it < 3.2 ? Math.sin((it / 3.2) * Math.PI) ** 2 : 0;
      pose.position.set(
        T.MathUtils.lerp(0.17, 0, ads) - swayX * 0.3 - inspect * 0.09,
        T.MathUtils.lerp(
          -0.22,
          selected === "sniper"
            ? -0.19
            : selected === "shotgun"
              ? -0.13
              : -0.145,
          ads,
        ) +
          Math.cos(phase * 2) * 0.003 * moving +
          swayY * 0.2 +
          inspect * 0.025,
        T.MathUtils.lerp(-0.55, -0.4, ads) + kick * 0.035,
      );
      pose.rotation.set(
        sprint * 0.26 +
          kick * 0.035 +
          Math.sin(phase) * 0.004 * moving -
          inspect * 0.08,
        swayX - inspect * 0.85,
        -swayX * 0.4 - inspect * 0.15,
      );
      rigs[selected].flash.visible =
        shot >= 0 && shot < 0.04 && !stats.suppressed;
      return ads;
    },
  };
  return api;
}
export function createPlayer(bot = false) {
  const group = new T.Group(),
    model = clone(templates.human),
    body = new T.Group();
  body.scale.setScalar(0.00688);
  body.rotation.y = Math.PI;
  body.position.y = 0.017;
  body.add(model);
  group.add(body);
  const material = new T.MeshStandardMaterial({
    color: bot ? 0x987263 : 0x708692,
    roughness: 0.85,
  });
  model.traverse((o) => {
    if (o.isMesh) {
      o.material = material;
      o.frustumCulled = false;
      o.castShadow = true;
    }
  });
  const mixer = new T.AnimationMixer(model);
  if (model.animations[0]) mixer.clipAction(model.animations[0]).play();
  const weapons = Object.fromEntries(
    Object.keys(WEAPONS).map((id) => [id, rig(id, false)]),
  );
  for (const r of Object.values(weapons)) {
    r.group.position.set(0.08, 1.2, -0.3);
    r.group.scale.setScalar(0.82);
    group.add(r.group);
  }
  let selected = "pistol",
    shotAt = -10;
  return {
    group,
    limbs: [],
    gun: null,
    update(dt, s, now) {
      selected = WEAPONS[s.weapon] ? s.weapon : "pistol";
      mixer.update(
        dt * Math.max(0.3, Math.min(1.8, Math.hypot(s.vx, s.vz) / 3)),
      );
      for (const [id, r] of Object.entries(weapons)) {
        r.group.visible = id === selected;
        if (id === selected) {
          r.configure(s.attachments?.[id]);
          r.update(dt);
          r.group.rotation.x = s.pitch;
          r.flash.visible =
            now - shotAt < 0.05 &&
            !weaponStats(id, s.attachments?.[id]).suppressed;
        }
      }
    },
    fire(now) {
      shotAt = now;
      weapons[selected].play("shoot", 0.2);
    },
  };
}
