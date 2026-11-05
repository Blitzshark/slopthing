// Original gun-game assets and bone retargeting, recovered from c37ee68.
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { solveArm } from "./rig-motion.js";
import { weaponPose } from "./weapon-poses.js";
import { reloadPose } from "./reloads.js";
const templates = {};
export async function loadFPSHands() {
  await Promise.all(
    ["arms", "akm"].map(async (id) => {
      const r = await fetch("/models/fps/" + id + ".json");
      if (!r.ok) throw Error("Could not load original " + id + " rig");
      templates[id] = await new T.ObjectLoader().parseAsync(await r.json());
    }),
  );
  const g = await new GLTFLoader().loadAsync(
    "/models/camouflage/rainbow-shotgun.glb",
  );
  templates.shotgun = g.scene;
  templates.shotgun.scale.setScalar(0.78);
  templates.shotgun.userData.muzzle = [0, 0.195 * 0.78, -1.045 * 0.78];
  templates.shotgun.userData.referenceScale = 0.78;
  templates.shotgun.userData.referenceShotgun = true;
}
export function createFPSHands(type) {
  if (!templates.arms) return null;
  const id =
      type === "p" || type === "k"
        ? "pistol"
        : type === "n"
          ? "shotgun"
          : type === "b"
            ? "sniper"
            : "akm",
    handgun = id === "pistol",
    longGun = id === "sniper" || id === "shotgun",
    model = clone(templates[handgun ? "glock" : "akm"]),
    root = new T.Group(),
    normalized = new T.Group();
  root.add(normalized);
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
  const original = model.getObjectByName("ArmModel");
  if (original) original.visible = false;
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
  let staticModel = null;
  if (longGun) {
    const old = model.getObjectByName("AKM_model");
    if (old) old.visible = false;
    staticModel = templates[id].clone(true);
    root.add(staticModel);
  }
  const bounds = staticModel ? new T.Box3().setFromObject(staticModel) : null,
    profile = weaponPose(id, bounds?.max.z, bounds?.max.y),
    joints = ["R", "L"].map((side) => {
      const suffix = side === "R" ? "R001" : "L";
      return {
        side,
        upper: arms.getObjectByName("UpperArm" + suffix),
        lower: arms.getObjectByName("LowerArm" + suffix),
        hand: arms.getObjectByName("Hand" + suffix),
        source: model.getObjectByName("Hand" + suffix),
      };
    });
  if (staticModel?.userData.referenceShotgun) {
    profile.hip = [0.13, -0.26, -0.52];
    profile.adsZ = -0.6;
    profile.sightY = 0.178;
    profile.left = profile.left.map((v) => v * 0.78);
    profile.right = profile.right.map((v) => v * 0.78);
  }
  root.traverse((o) => {
    if (o.isMesh) {
      o.frustumCulled = false;
      o.castShadow = false;
      o.material = Array.isArray(o.material)
        ? o.material.map((m) => m.clone())
        : o.material.clone();
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        m.transparent = false;
        m.opacity = 1;
        if (handgun) m.side = T.DoubleSide;
      }
    }
  });
  arms.traverse((o) => {
    if (o.isMesh) {
      o.userData.handSurface = true;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        const palette = { Shirt: 0xf1f3ef, Glove: 0xe9ece7, Skin: 0xf8f9f5 };
        if (Object.hasOwn(palette, m.name)) m.color.setHex(palette[m.name]);
        m.metalness = 0;
        m.roughness = 0.88;
      }
    }
  });
  const rest = new Map();
  model.traverse((o) => {
    if (o.isBone) rest.set(o, o.position.clone());
  });
  const flash = new T.Mesh(
    new T.ConeGeometry(0.035, 0.14, 7),
    new T.MeshBasicMaterial({
      color: 0xffd49b,
      transparent: true,
      opacity: 0.85,
    }),
  );
  flash.rotation.x = -Math.PI / 2;
  flash.position.set(
    0,
    handgun ? 0.11 : 0.095,
    handgun
      ? -0.29
      : id === "sniper"
        ? -0.635
        : id === "shotgun"
          ? -0.63
          : -0.35,
  );
  if (staticModel?.userData.muzzle)
    flash.position.fromArray(staticModel.userData.muzzle);
  flash.visible = false;
  root.add(flash);
  let lastShot = -10,
    aimBlend = 0,
    poseReady = false;
  const smoothHand = new T.Vector3(),
    targetPosition = new T.Vector3(),
    targetRotation = new T.Quaternion();
  const payload = new T.Mesh(
    id === "shotgun"
      ? new T.CylinderGeometry(0.009, 0.009, 0.05, 10)
      : new T.BoxGeometry(0.035, 0.09, 0.05),
    new T.MeshStandardMaterial({
      color: id === "shotgun" ? 0xa84c3b : 0x39414a,
      roughness: 0.4,
      metalness: 0.6,
    }),
  );
  payload.visible = false;
  root.add(payload);
  root.userData.originalFPS = true;
  root.userData.update = (
    dt,
    now,
    camera,
    aim,
    reloadProgress,
    shotAt,
    lean = 0,
  ) => {
    mixer.update(dt);
    aimBlend = T.MathUtils.damp(aimBlend, aim, id === "sniper" ? 10 : 14, dt);
    const rp = reloadPose(id, reloadProgress),
      age = now - shotAt,
      recoil = age >= 0 ? (1 - Math.exp(-age * 160)) * Math.exp(-age * 20) : 0;
    flash.visible = age >= 0 && age < 0.045;
    flash.scale.setScalar(0.8 + Math.max(0, 1 - age / 0.045) * 0.4);
    smoothHand.lerp(new T.Vector3(...rp.hand), 1 - Math.exp(-20 * dt));
    targetPosition.set(
      T.MathUtils.lerp(profile.hip[0], -profile.sightX, aimBlend) +
        rp.position[0],
      T.MathUtils.lerp(profile.hip[1], -profile.sightY, aimBlend) +
        rp.position[1],
      T.MathUtils.lerp(profile.hip[2], profile.adsZ, aimBlend) +
        rp.position[2] +
        recoil * 0.025,
    );
    targetRotation.setFromEuler(
      new T.Euler(
        rp.rotation[0] + recoil * 0.08,
        rp.rotation[1],
        rp.rotation[2] - lean * 0.1,
      ),
    );
    if (!poseReady) {
      root.position.copy(targetPosition);
      root.quaternion.copy(targetRotation);
      poseReady = true;
    } else {
      root.position.lerp(targetPosition, 1 - Math.exp(-20 * dt));
      root.quaternion.slerp(targetRotation, 1 - Math.exp(-20 * dt));
    }
    if (shotAt !== lastShot && id === "akm") {
      const a = actions.shoot;
      if (a) {
        a.reset().setLoop(T.LoopOnce, 1).play();
        a.clampWhenFinished = false;
      }
    }
    lastShot = shotAt;
    for (const name of ["Slide", "Bolt", "Magazine"]) {
      const b = model.getObjectByName(name);
      if (b && rest.has(b)) b.position.copy(rest.get(b));
    }
    if (handgun && now - shotAt >= 0 && now - shotAt < 0.15) {
      const slide = model.getObjectByName("Slide");
      if (slide) {
        model.updateMatrixWorld(true);
        const cycle =
            now - shotAt < 0.025
              ? (now - shotAt) / 0.025
              : Math.max(0, 1 - (now - shotAt - 0.025) / 0.125),
          q = slide.parent.getWorldQuaternion(new T.Quaternion()).invert(),
          s = slide.parent.getWorldScale(new T.Vector3()),
          delta = normalized
            .localToWorld(new T.Vector3(-35 * cycle, 0, 0))
            .sub(normalized.localToWorld(new T.Vector3()))
            .applyQuaternion(q)
            .divide(s);
        slide.position.add(delta);
      }
    }
    function offsetBone(bone, shift) {
      if (!bone) return;
      root.updateMatrixWorld(true);
      const delta = root
        .localToWorld(shift)
        .sub(root.localToWorld(new T.Vector3()))
        .applyQuaternion(
          bone.parent.getWorldQuaternion(new T.Quaternion()).invert(),
        )
        .divide(bone.parent.getWorldScale(new T.Vector3()));
      bone.position.add(delta);
    }
    offsetBone(
      model.getObjectByName("Magazine"),
      new T.Vector3(0, -rp.magazine * 0.12, rp.magazine * 0.03),
    );
    offsetBone(
      model.getObjectByName(handgun ? "Slide" : "Bolt"),
      new T.Vector3(0, 0, rp.bolt * 0.025),
    );
    let pumpPull = 0;
    const pump = staticModel?.getObjectByName("pump");
    if (pump) {
      const cycle =
        age > 0.18 && age < 0.65
          ? Math.sin(((age - 0.18) / 0.47) * Math.PI) * 0.065
          : 0;
      pumpPull = cycle + rp.pump * 0.045;
      if (staticModel.userData.referenceShotgun) pump.position.y = -pumpPull;
      else pump.position.z = pumpPull;
    }
    payload.visible = !!rp.payload;
    for (const [t, s] of pairs) {
      t.position.copy(s.position);
      t.quaternion.copy(s.quaternion);
      t.scale.copy(s.scale);
    }
    root.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    for (const j of joints) {
      if (!j.hand) continue;
      const sign = j.side === "R" ? 1 : -1,
        wrist = staticModel
          ? root.localToWorld(
              new T.Vector3(...(j.side === "R" ? profile.right : profile.left)),
            )
          : (j.source || j.hand).getWorldPosition(new T.Vector3());
      if (j.side === "L" && pumpPull)
        wrist.add(
          root
            .localToWorld(
              new T.Vector3(
                0,
                0,
                pumpPull * (staticModel?.userData.referenceScale || 1),
              ),
            )
            .sub(root.localToWorld(new T.Vector3())),
        );
      if (j.side === "L" && reloadProgress >= 0 && reloadProgress < 1)
        wrist.add(
          root
            .localToWorld(smoothHand.clone())
            .sub(root.localToWorld(new T.Vector3())),
        );
      const q = j.hand.getWorldQuaternion(new T.Quaternion()),
        shoulder = camera.localToWorld(new T.Vector3(sign * 0.2, -0.35, -0.1)),
        pole = camera.localToWorld(new T.Vector3(sign * 0.43, -0.5, -0.03));
      solveArm(j.upper, j.lower, j.hand, shoulder, wrist, pole, q);
      if (j.side === "L" && payload.visible) {
        payload.position
          .copy(root.worldToLocal(j.hand.getWorldPosition(new T.Vector3())))
          .add(new T.Vector3(0, 0.02, -0.01));
        payload.rotation.set(id === "shotgun" ? Math.PI / 2 : 0, 0, 0.1);
      }
    }
  };
  root.userData.dispose = () => {
    flash.geometry.dispose();
    payload.geometry.dispose();
    root.traverse((o) => {
      if (o.isSkinnedMesh) o.skeleton.dispose();
      if (o.isMesh)
        for (const m of Array.isArray(o.material) ? o.material : [o.material])
          m.dispose();
    });
  };
  return root;
}
