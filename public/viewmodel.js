import { BUNDLE, weaponCategory, WEAPON_IDS } from "./catalog.js";
import { solveArm, rotateWorld, inspectPose } from "./rig-motion.js";
import { attachmentModel } from "./weapon-parts.js";
import { sanitizeSetup } from "./attachments.js";
import * as T from "three";
import { clone } from "/vendor/skeleton.js";
import { WEAPONS, weaponStats } from "./shared.js";
const templates = {};
export async function loadPistol() {
  await Promise.all(
    [
      "akm",
      "glock",
      "arms",
      "human",
      "sniper",
      "shotgun",
      ...BUNDLE.map((w) => w.id),
    ].map(async (id) => {
      const response = await fetch("/assets/" + id + ".json");
      if (!response.ok) throw new Error(id + " model unavailable");
      templates[id] = await new T.ObjectLoader().parseAsync(
        await response.json(),
      );
    }),
  );
}
function rig(id, withArms = true) {
  const category = weaponCategory(id),
    handgun = category === "Pistol";
  const longGun = id !== "pistol" && id !== "akm";
  const model = clone(templates[handgun ? "glock" : "akm"]);
  const group = new T.Group(),
    normalized = new T.Group();
  group.add(normalized);
  normalized.add(model);
  const scale = handgun ? 0.0007 : 0.0004;
  normalized.scale.setScalar(scale);
  normalized.rotation.y = Math.PI / 2;
  normalized.position.set(handgun ? -0.255 : -0.077, 0, handgun ? 0.1 : 0.15);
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
    const sourceWeapon = model.getObjectByName(
      handgun ? "Glock19" : "AKM_model",
    );
    if (sourceWeapon) sourceWeapon.visible = false;
    staticModel = templates[id].clone(true);
    group.add(staticModel);
  }
  const originalArms = model.getObjectByName("ArmModel");
  if (originalArms) originalArms.visible = false;
  let sync = () => {},
    anchor = () => {};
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
    anchor = (camera) => {
      group.updateWorldMatrix(true, true);
      for (const side of ["R", "L"]) {
        const suffix = side === "R" ? "R001" : "L",
          upper = arms.getObjectByName("UpperArm" + suffix),
          lower = arms.getObjectByName("LowerArm" + suffix),
          hand = arms.getObjectByName("Hand" + suffix);
        if (!hand) continue;
        const wrist = hand.getWorldPosition(new T.Vector3()),
          q = hand.getWorldQuaternion(new T.Quaternion()),
          sign = side === "R" ? 1 : -1;
        const shoulder = camera.localToWorld(
            new T.Vector3(sign * 0.29, -0.46, 0.04),
          ),
          pole = camera.localToWorld(new T.Vector3(sign * 0.46, -0.57, 0.04));
        solveArm(upper, lower, hand, shoulder, wrist, pole, q);
      }
    };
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
  if (staticModel?.userData?.muzzle)
    muzzle.position.fromArray(staticModel.userData.muzzle);
  group.add(muzzle);
  model.traverse((o) => {
    if (o.isMesh)
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        m.transparent = false;
        m.opacity = 1;
        if (id === "pistol") m.side = T.DoubleSide;
      }
  });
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
    staticModel?.traverse((mesh) => {
      if (!mesh.isMesh) return;
      const materials = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material];
      if (materials.some((m) => /scope|sights/i.test(m.name)))
        mesh.visible = setup.optic === "none";
    });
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
    anchor,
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
          const delta = normalized
            .localToWorld(new T.Vector3(-35 * cycle, 0, 0))
            .sub(normalized.localToWorld(new T.Vector3()))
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
  const rigs = {};
  let currentLoadouts = {};
  function ensure(id) {
    if (!rigs[id]) {
      rigs[id] = rig(id);
      rigs[id].configure(currentLoadouts[id]);
      pose.add(rigs[id].group);
    }
    return rigs[id];
  }
  ensure("pistol");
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
      if (!Object.hasOwn(WEAPONS, id) || id === selected) return;
      ensure(id);
      rigs[selected].reset();
      selected = id;
      shotAt = inspectAt = reloadAt = -10;
      ads = 0;
    },
    configure(loadouts) {
      currentLoadouts = loadouts || {};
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
      const inspect = inspectPose(selected, now - inspectAt);
      pose.position.set(
        T.MathUtils.lerp(0.17, 0, ads) - swayX * 0.3 + inspect.position[0],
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
          inspect.position[1],
        T.MathUtils.lerp(-0.55, -0.4, ads) + kick * 0.035 + inspect.position[2],
      );
      pose.rotation.set(
        sprint * 0.26 +
          kick * 0.035 +
          Math.sin(phase) * 0.004 * moving +
          inspect.rotation[0],
        swayX + inspect.rotation[1],
        -swayX * 0.4 + inspect.rotation[2],
      );
      root.updateWorldMatrix(true, true);
      rigs[selected].anchor(camera);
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
  const weapons = {};
  function ensure(id) {
    if (!weapons[id]) {
      const r = rig(id, false);
      r.group.position.set(0.08, 1.34, -0.3);
      r.group.scale.setScalar(0.82);
      group.add(r.group);
      weapons[id] = r;
    }
    return weapons[id];
  }
  let selected = "pistol",
    shotAt = -10,
    inspectAt = -10,
    phase = 0,
    deadAt = -1,
    lastCounter = 0;
  return {
    group,
    model,
    limbs: [],
    gun: null,
    update(dt, s, now) {
      selected = Object.hasOwn(WEAPONS, s.weapon) ? s.weapon : "pistol";
      const current = ensure(selected);
      if ((s.shotCount || 0) > lastCounter) {
        shotAt = now;
        current.play("shoot", 0.2);
      }
      lastCounter = s.shotCount || 0;
      if (s.health <= 0 && deadAt < 0) deadAt = now;
      if (s.health > 0) deadAt = -1;
      group.visible = deadAt < 0 || now - deadAt < 3;
      mixer.update(Math.min(0.1, dt));
      body.rotation.z = T.MathUtils.damp(
        body.rotation.z,
        s.health <= 0 ? Math.PI / 2 : 0,
        10,
        dt,
      );
      const speed = Math.hypot(s.vx, s.vz),
        moving =
          s.health > 0
            ? speed > 0.1
              ? Math.max(0.35, Math.min(1, speed / 2.4))
              : 0
            : 0;
      phase += dt * Math.max(3, speed * 4.5);
      group.updateWorldMatrix(true, true);
      const axis = new T.Vector3(1, 0, 0).applyQuaternion(
        group.getWorldQuaternion(new T.Quaternion()),
      );
      for (const side of ["Right", "Left"]) {
        const sign = side === "Right" ? 1 : -1,
          swing = Math.sin(phase + (sign * Math.PI) / 2) * moving * 0.55;
        rotateWorld(
          model.getObjectByName("mixamorig" + side + "UpLeg"),
          axis,
          swing,
        );
        rotateWorld(
          model.getObjectByName("mixamorig" + side + "Leg"),
          axis,
          Math.max(0, -swing) * 1.2,
        );
      }
      rotateWorld(
        model.getObjectByName("mixamorigHead"),
        axis,
        (s.pitch || 0) * 0.55,
      );
      for (const [id, r] of Object.entries(weapons)) {
        r.group.visible = id === selected && s.health > 0;
        if (id !== selected) continue;
        r.configure(s.attachments?.[id]);
        r.update(dt);
        const recoil =
          now - shotAt < 0.25 ? Math.exp(-(now - shotAt) * 20) * 0.045 : 0;
        const inspection = inspectPose(selected, now - inspectAt);
        r.group.position.set(
          0.08 + inspection.position[0] * 0.5,
          1.34 + inspection.position[1] * 0.5,
          -0.3 + inspection.position[2] * 0.5,
        );
        r.group.rotation.set(
          (s.pitch || 0) + recoil + inspection.rotation[0] * 0.7,
          inspection.rotation[1] * 0.7,
          inspection.rotation[2] * 0.7,
        );
        r.flash.visible =
          now - shotAt < 0.05 &&
          !weaponStats(id, s.attachments?.[id]).suppressed;
      }
      if (s.health > 0) {
        group.updateWorldMatrix(true, true);
        for (const side of ["Right", "Left"]) {
          const upper = model.getObjectByName("mixamorig" + side + "Arm"),
            lower = model.getObjectByName("mixamorig" + side + "ForeArm"),
            hand = model.getObjectByName("mixamorig" + side + "Hand");
          if (!upper || !lower || !hand) continue;
          const sign = side === "Right" ? 1 : -1,
            reload = s.reload > 0 ? Math.sin(now * 5) * 0.08 : 0;
          const local = new T.Vector3(
            side === "Right" ? 0.025 : -0.08,
            side === "Right" ? -0.065 : -0.07 - reload,
            side === "Right" ? 0.04 : -0.16,
          );
          local.applyEuler(current.group.rotation).add(current.group.position);
          const wrist = group.localToWorld(local),
            shoulder = upper.getWorldPosition(new T.Vector3()),
            pole = group.localToWorld(new T.Vector3(sign * 0.48, 1.03, 0.05));
          const q = current.group
            .getWorldQuaternion(new T.Quaternion())
            .multiply(
              new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2, 0, 0)),
            );
          solveArm(upper, lower, hand, shoulder, wrist, pole, q, 0.26, 0.33);
        }
      }
    },
    inspect(now) {
      inspectAt = now;
    },
    fire(now) {
      shotAt = now;
      inspectAt = -10;
      ensure(selected).play("shoot", 0.2);
    },
  };
}
export function createWeaponPreview(id, setup) {
  const r = rig(id, false);
  r.configure(setup);
  r.update(0.01);
  return {
    group: r.group,
    dispose() {
      r.group.traverse((o) => {
        if (o.isSkinnedMesh) o.skeleton.dispose();
        if (o.name === "Attachments") o.traverse((n) => n.geometry?.dispose());
      });
    },
  };
}
