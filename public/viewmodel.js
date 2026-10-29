import { weaponPose } from "./weapon-poses.js";
import { reloadPose } from "./reloads.js";
import { finishApplicator, skinBodywork } from "./skin-materials.js";
import { BUNDLE, weaponCategory, WEAPON_IDS } from "./catalog.js";
import { solveArm, rotateWorld, inspectPose } from "./rig-motion.js";
import { attachmentModel } from "./weapon-parts.js";
import { sanitizeSetup } from "./attachments.js";
import * as T from "three";
import { clone } from "/vendor/skeleton.js";
import { WEAPONS, weaponStats } from "./shared.js";
const templates = {};
let localLook = { finish: "steel", models: {} };
export async function loadPistol() {
  await Promise.all(
    [
      "akm",
      "glock",
      "arms",
      "human",
      "sniper",
      "shotgun",
      "bazooka",
      "missile",
      "c4",
      "grenade",
      "range-grenade",
      "truck",
      "gun-case",
      "gun-case-weapons",
      "ammo-rifle",
      "ammo-pistol",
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
function rig(id, withArms = true, cosmetics = { finish: "steel", models: {} }) {
  const variant =
    id === "rpg" && cosmetics.models?.rpg === "bazooka" ? "bazooka" : id;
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
  const slideBase = new Map();
  const meshRest = new Map();
  model.traverse((o) => {
    if (o.isBone) slideBase.set(o, o.position.clone());
  });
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
    staticModel = templates[variant].clone(true);
    if (id === "grenade") staticModel.position.set(0, 0.065, 0.02);
    group.add(staticModel);
  }
  staticModel?.traverse((o) => {
    if (o.isMesh) meshRest.set(o, o.position.clone());
  });
  const bounds = staticModel ? new T.Box3().setFromObject(staticModel) : null;
  const profile = weaponPose(id, bounds?.max.z, bounds?.max.y);
  const originalArms = model.getObjectByName("ArmModel");
  if (originalArms) originalArms.visible = false;
  let sync = () => {},
    anchor = () => {};
  if (withArms) {
    const arms = clone(templates.arms);
    normalized.add(arms);
    arms.scale.setScalar(0.00055 / scale);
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
    arms.traverse((o) => {
      if (o.isMesh) {
        o.frustumCulled = false;
        o.castShadow = false;
      }
    });
    const joints = Object.fromEntries(
      ["R", "L"].map((side) => {
        const suffix = side === "R" ? "R001" : "L";
        return [
          side,
          {
            upper: arms.getObjectByName("UpperArm" + suffix),
            lower: arms.getObjectByName("LowerArm" + suffix),
            hand: arms.getObjectByName("Hand" + suffix),
            source: model.getObjectByName("Hand" + suffix),
          },
        ];
      }),
    );
    anchor = (camera, aim = 0) => {
      group.updateWorldMatrix(true, true);
      for (const side of ["R", "L"]) {
        const suffix = side === "R" ? "R001" : "L",
          { upper, lower, hand, source } = joints[side];
        if (!hand) continue;
        const wrist = staticModel
            ? group.localToWorld(
                new T.Vector3(...(side === "R" ? profile.right : profile.left)),
              )
            : (source || hand).getWorldPosition(new T.Vector3()),
          q = hand.getWorldQuaternion(new T.Quaternion()),
          sign = side === "R" ? 1 : -1;
        if (staticModel && side === "L") {
          const offset = new T.Vector3(
            0,
            id === "srsa1" ? -aim * 0.035 : 0,
            aim * (id === "shotgun" ? 0.08 : id === "srsa1" ? 0.07 : 0.05),
          );
          wrist.add(
            group.localToWorld(offset).sub(group.localToWorld(new T.Vector3())),
          );
        }
        const shoulder = camera.localToWorld(
            new T.Vector3(sign * 0.2, -0.35, -0.1),
          ),
          pole = camera.localToWorld(new T.Vector3(sign * 0.43, -0.5, -0.03));
        if (
          side === "L" &&
          id === "shotgun" &&
          !reloading &&
          shotAge > 0.18 &&
          shotAge < 0.65
        ) {
          wrist.add(
            group
              .localToWorld(
                new T.Vector3(
                  0,
                  0,
                  Math.sin(((shotAge - 0.18) / 0.47) * Math.PI) * 0.065,
                ),
              )
              .sub(group.localToWorld(new T.Vector3())),
          );
        }
        if (staticModel) {
          const correction =
            side === "R" ? profile.rightRotation : profile.leftRotation;
          if (correction)
            q.premultiply(
              group
                .getWorldQuaternion(new T.Quaternion())
                .multiply(
                  new T.Quaternion().setFromEuler(new T.Euler(...correction)),
                )
                .multiply(
                  group.getWorldQuaternion(new T.Quaternion()).invert(),
                ),
            );
        }
        if (side === "L" && inspection)
          wrist.add(
            group
              .localToWorld(new T.Vector3(...inspection.hand))
              .sub(group.localToWorld(new T.Vector3())),
          );
        if (side === "L" && reloading) {
          const delta = group
            .localToWorld(new T.Vector3(...reloading.hand))
            .sub(group.localToWorld(new T.Vector3()));
          wrist.add(delta);
          if (payload.visible) {
            payload.position
              .copy(group.worldToLocal(wrist.clone()))
              .add(new T.Vector3(0, 0.025, -0.015));
            payload.rotation.set(
              category === "Launcher" ? -Math.PI / 2 : 0,
              0,
              id === "akm" ? 0.25 : 0,
            );
            if (category === "Launcher")
              payload.position.lerp(
                new T.Vector3(0, 0.12, 0.36),
                reloading.insert || 0,
              );
          }
        }
        solveArm(upper, lower, hand, shoulder, wrist, pole, q);
        // Held ammunition follows the solved wrist, not an unreachable IK target.
        if (side === "L" && payload.visible && category !== "Launcher")
          payload.position
            .copy(group.worldToLocal(hand.getWorldPosition(new T.Vector3())))
            .add(new T.Vector3(0, 0.025, -0.015));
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
        if (id === "pistol") {
          m.side = T.DoubleSide;
          m.polygonOffset = true;
          m.polygonOffsetFactor = 1;
          m.polygonOffsetUnits = 1;
        }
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
    profile.aimY = profile.sightY + (setup.optic === "none" ? 0 : 0.025);
    if (attached) {
      group.remove(attached);
      attached.traverse((o) => o.geometry?.dispose());
    }
    const result =
      id === "grenade"
        ? { group: new T.Group(), extension: 0 }
        : attachmentModel(id, setup, baseMuzzle, profile);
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
      if (materials.every((m) => /scope|optic|lens/i.test(m.name)))
        mesh.visible = setup.optic === "none";
    });
  }
  configure(null);
  const weaponMeshes = [];
  model.traverse((o) => {
    if (o.isMesh && o.name !== "ArmModel") weaponMeshes.push(o);
  });
  staticModel?.traverse((o) => {
    if (o.isMesh) weaponMeshes.push(o);
  });
  const finish = finishApplicator(weaponMeshes);
  const bodywork = skinBodywork(group, id, bounds);
  finish.apply(
    variant === "bazooka"
      ? "steel"
      : cosmetics.finishes
        ? cosmetics.finishes[id] || "steel"
        : cosmetics.finish || "steel",
  );
  bodywork.apply(
    variant === "bazooka"
      ? "steel"
      : cosmetics.finishes?.[id] || cosmetics.finish || "steel",
  );
  const payload = new T.Group();
  payload.name = "Reload payload";
  group.add(payload);
  const ammoMat = new T.MeshStandardMaterial({
      color:
        category === "Launcher"
          ? 0x626b47
          : category === "Shotgun"
            ? 0x9f4732
            : 0x27343a,
      metalness: 0.65,
      roughness: 0.4,
    }),
    brassMat = new T.MeshStandardMaterial({
      color: 0xb89b5a,
      metalness: 0.8,
      roughness: 0.3,
    });
  const ammo = new T.Mesh(
    category === "Shotgun"
      ? new T.CylinderGeometry(0.009, 0.009, 0.05, 14)
      : category === "Launcher"
        ? new T.ConeGeometry(0.026, 0.18, 12)
        : new T.BoxGeometry(0.037, category === "Pistol" ? 0.085 : 0.11, 0.055),
    ammoMat,
  );
  payload.add(ammo);
  if (category === "Launcher") {
    ammo.geometry.dispose();
    ammo.geometry = new T.CylinderGeometry(0.024, 0.024, 0.28, 12);
    const nose = new T.Mesh(new T.ConeGeometry(0.025, 0.085, 12), brassMat);
    nose.position.y = 0.182;
    payload.add(nose);
    const collar = new T.Mesh(
      new T.CylinderGeometry(0.03, 0.03, 0.025, 12),
      brassMat,
    );
    collar.position.y = -0.13;
    payload.add(collar);
  }

  if (id === "rev38" || id === "rev44") {
    ammo.visible = false;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3,
        m = new T.Mesh(
          new T.CylinderGeometry(0.006, 0.006, 0.035, 10),
          brassMat,
        );
      m.position.set(Math.cos(a) * 0.023, 0, Math.sin(a) * 0.023);
      payload.add(m);
    }
  }
  payload.visible = false;
  let reloading = null,
    inspection = null;
  function setReload(progress) {
    reloading = progress >= 0 && progress < 1 ? reloadPose(id, progress) : null;
    payload.visible = !!reloading?.payload;
    if (id === "rpg")
      staticModel?.traverse((o) => {
        if (o.isMesh && /Rocket_mat/i.test(o.material?.name))
          o.visible = !reloading || progress > 0.79;
      });
  }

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
    variant,
    profile,
    setReload,
    setInspect(pose) {
      inspection = pose;
    },
    payloadAt(wrist) {
      if (payload.visible)
        payload.position
          .copy(group.worldToLocal(wrist.clone()))
          .add(new T.Vector3(0, 0.025, -0.015));
    },
    finish(id) {
      finish.apply(variant === "bazooka" ? "steel" : id);
      bodywork.apply(variant === "bazooka" ? "steel" : id);
    },
    dispose() {
      finish.dispose();
      bodywork.dispose();
      attached?.traverse((o) => o.geometry?.dispose());
      payload.traverse((o) => o.geometry?.dispose());
      ammoMat.dispose();
      brassMat.dispose();
      group.traverse((o) => {
        if (o.isSkinnedMesh) o.skeleton.dispose();
      });
    },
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
      // Bone translations not keyed by an idle clip must be restored before recoil.
      for (const name of ["Slide", "Bolt", "Magazine"]) {
        const bone = model.getObjectByName(name);
        if (bone && slideBase.has(bone))
          bone.position.copy(slideBase.get(bone));
      }
      mixer.update(dt);
      shotAge += dt;
      if (inspection?.check && !reloading) {
        const bolt = model.getObjectByName(id === "pistol" ? "Slide" : "Bolt");
        if (bolt) {
          model.updateWorldMatrix(true, true);
          const shift = group
            .localToWorld(new T.Vector3(0, 0, inspection.check))
            .sub(group.localToWorld(new T.Vector3()));
          bolt.position.add(
            shift
              .applyQuaternion(
                bolt.parent.getWorldQuaternion(new T.Quaternion()).invert(),
              )
              .divide(bolt.parent.getWorldScale(new T.Vector3())),
          );
        }
      }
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
      if (reloading) {
        const magazine = model.getObjectByName("Magazine"),
          slide = model.getObjectByName(id === "pistol" ? "Slide" : "Bolt");
        function offsetBone(bone, vector) {
          if (!bone) return;
          model.updateWorldMatrix(true, true);
          const world = group
            .localToWorld(vector)
            .sub(group.localToWorld(new T.Vector3()));
          bone.position.add(
            world
              .applyQuaternion(
                bone.parent.getWorldQuaternion(new T.Quaternion()).invert(),
              )
              .divide(bone.parent.getWorldScale(new T.Vector3())),
          );
        }
        offsetBone(
          magazine,
          new T.Vector3(
            id === "akm" ? reloading.magazine * 0.025 : 0,
            -reloading.magazine * 0.12,
            0,
          ),
        );
        offsetBone(slide, new T.Vector3(0, 0, reloading.bolt * 0.025));
        staticModel?.traverse((mesh) => {
          if (!mesh.isMesh) return;
          const name = (
            Array.isArray(mesh.material) ? mesh.material : [mesh.material]
          )
            .map((m) => m.name)
            .join(" ");
          if (/magazine|magazines/i.test(name))
            mesh.position
              .copy(meshRest.get(mesh))
              .add(new T.Vector3(0, -reloading.magazine * 0.1, 0));
        });
      } else
        staticModel?.traverse((mesh) => {
          if (
            mesh.isMesh &&
            /magazine|magazines/i.test(
              (Array.isArray(mesh.material) ? mesh.material : [mesh.material])
                .map((m) => m.name)
                .join(" "),
            )
          )
            mesh.position.copy(meshRest.get(mesh));
        });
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
  let currentLoadouts = {},
    cosmetics = localLook;
  function ensure(id) {
    if (!rigs[id]) {
      rigs[id] = rig(id, true, cosmetics);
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
    reloadDuration = 1,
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
    setCosmetics(finishId, models = {}, local = false, finishes) {
      cosmetics = { finish: finishId || "steel", models, finishes };
      if (local) localLook = cosmetics;
      for (const id of Object.keys(rigs)) {
        const variant =
          id === "rpg" && models.rpg === "bazooka" ? "bazooka" : id;
        if (rigs[id].variant !== variant) {
          pose.remove(rigs[id].group);
          rigs[id].dispose();
          delete rigs[id];
          ensure(id);
        }
        rigs[id].finish(finishes ? finishes[id] || "steel" : cosmetics.finish);
      }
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
      reloadDuration = duration;
      inspectAt = -10;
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
        if (id === selected) {
          r.setInspect(inspectPose(id, now - inspectAt));
          r.setReload((now - reloadAt) / reloadDuration);
          r.update(animationDelta);
        }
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
      const inspect = inspectPose(selected, now - inspectAt),
        reload = reloadPose(selected, (now - reloadAt) / reloadDuration);
      pose.position.set(
        T.MathUtils.lerp(
          rigs[selected].profile.hip[0],
          -rigs[selected].profile.sightX,
          ads,
        ) -
          swayX * 0.3 +
          inspect.position[0] +
          reload.position[0],
        T.MathUtils.lerp(
          rigs[selected].profile.hip[1],
          -(rigs[selected].profile.aimY || rigs[selected].profile.sightY),
          ads,
        ) +
          Math.cos(phase * 2) * 0.003 * moving +
          swayY * 0.2 +
          inspect.position[1] +
          reload.position[1],
        T.MathUtils.lerp(
          rigs[selected].profile.hip[2],
          Math.min(
            rigs[selected].profile.hip[2] + 0.02,
            rigs[selected].profile.adsZ,
          ),
          ads,
        ) +
          kick * 0.035 +
          inspect.position[2] +
          reload.position[2],
      );
      pose.rotation.set(
        (selected === "grenade" && shot >= 0 && shot < 0.6
          ? Math.sin((shot / 0.6) * Math.PI) * -0.8
          : 0) +
          sprint * 0.26 +
          kick * 0.035 +
          Math.sin(phase) * 0.004 * moving +
          inspect.rotation[0] +
          reload.rotation[0],
        swayX + inspect.rotation[1] + reload.rotation[1],
        -swayX * 0.4 + inspect.rotation[2] + reload.rotation[2],
      );
      root.updateWorldMatrix(true, true);
      rigs[selected].anchor(camera, ads);
      rigs[selected].flash.visible =
        shot >= 0 &&
        shot < 0.04 &&
        !stats.suppressed &&
        !stats.melee &&
        !stats.throwable;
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
  const outlineMaterial = new T.MeshBasicMaterial({
    color: 0x92c8ed,
    side: T.BackSide,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    opacity: 0.72,
  });
  outlineMaterial.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\ntransformed += normal * 0.075;",
    );
  };
  outlineMaterial.customProgramCacheKey = () => "spectator-outline-v1";
  const outlines = [];
  const originals = [];
  model.traverse((o) => {
    if (o.isSkinnedMesh) originals.push(o);
  });
  for (const source of originals) {
    const outline = new T.SkinnedMesh(source.geometry, outlineMaterial);
    outline.position.copy(source.position);
    outline.quaternion.copy(source.quaternion);
    outline.scale.copy(source.scale);
    outline.bind(source.skeleton, source.bindMatrix);
    outline.frustumCulled = false;
    outline.renderOrder = 30;
    outline.visible = false;
    source.parent.add(outline);
    outlines.push(outline);
  }
  let presentation = {
      outline: false,
      selected: false,
      observer: false,
      viewerTeam: null,
    },
    currentCloak = false;
  const mixer = new T.AnimationMixer(model);
  if (model.animations[0]) mixer.clipAction(model.animations[0]).play();
  const weapons = {};
  let actorLook = { finish: "steel", models: {} };
  function ensure(id) {
    const variant =
      id === "rpg" && actorLook.models.rpg === "bazooka" ? "bazooka" : id;
    if (weapons[id] && weapons[id].variant !== variant) {
      group.remove(weapons[id].group);
      weapons[id].dispose();
      delete weapons[id];
    }
    if (!weapons[id]) {
      const r = rig(id, false, actorLook);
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
    presentation(value) {
      presentation = value;
      for (const outline of outlines) outline.visible = !!value.outline;
      outlineMaterial.color.setHex(value.selected ? 0xffe9b5 : 0x83c3f2);
    },
    dispose() {
      material.dispose();
      outlineMaterial.dispose();
      for (const r of Object.values(weapons)) r.dispose();
      model.traverse((o) => {
        if (o.isSkinnedMesh) o.skeleton.dispose();
      });
    },
    limbs: [],
    gun: null,
    update(dt, s, now) {
      selected = Object.hasOwn(WEAPONS, s.weapon) ? s.weapon : "pistol";
      actorLook = { finish: s.finish || "steel", models: s.models || {} };
      const current = ensure(selected);
      current.finish(actorLook.finish);
      if ((s.shotCount || 0) > lastCounter) {
        shotAt = now;
        current.play("shoot", 0.2);
      }
      lastCounter = s.shotCount || 0;
      const enemy =
        presentation.viewerTeam !== null && s.team !== presentation.viewerTeam;
      material.color.setHex(
        bot ? 0xbe725e : s.team === 1 ? 0x9b685e : 0x6c91ad,
      );
      outlineMaterial.color.setHex(
        presentation.selected ? 0xffedb5 : s.team === 1 ? 0xf08678 : 0x7bc8ef,
      );
      const cloaked = !!s.cloaked && !presentation.observer;
      if (cloaked !== currentCloak) {
        currentCloak = cloaked;
        material.transparent = cloaked;
        material.opacity = cloaked ? 0.16 : 1;
        material.depthWrite = !cloaked;
        material.needsUpdate = true;
      }
      for (const outline of outlines)
        outline.visible = !!presentation.outline && s.health > 0;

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
        r.group.visible = id === selected && s.health > 0 && !currentCloak;
        if (id !== selected) continue;
        r.configure(s.attachments?.[id]);
        r.setReload(
          s.reload > 0
            ? 1 -
                s.reload /
                  (s.reloadDuration ||
                    weaponStats(id, s.attachments?.[id]).reload)
            : -1,
        );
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
            reload =
              s.reload > 0
                ? reloadPose(
                    selected,
                    1 -
                      s.reload /
                        (s.reloadDuration || weaponStats(selected).reload),
                  )
                : null,
            handOffset = reload?.hand || [0, 0, 0];
          const local = new T.Vector3(
            ...(side === "Right"
              ? current.profile.right
              : current.profile.left),
          );
          if (side === "Left") local.add(new T.Vector3(...handOffset));
          const wrist = current.group.localToWorld(local),
            shoulder = upper.getWorldPosition(new T.Vector3()),
            pole = group.localToWorld(new T.Vector3(sign * 0.48, 1.03, 0.05));
          const q = current.group
            .getWorldQuaternion(new T.Quaternion())
            .multiply(
              new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2, 0, 0)),
            );
          solveArm(upper, lower, hand, shoulder, wrist, pole, q, 0.26, 0.33);
          if (side === "Left") current.payloadAt(wrist);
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
export function createWeaponPreview(id, setup, look = localLook) {
  const r = rig(id, false, look);
  r.configure(setup);
  r.update(0.01);
  return { group: r.group, dispose: () => r.dispose() };
}

export function worldAsset(id) {
  return templates[id]?.clone(true) || new T.Group();
}
