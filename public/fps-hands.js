// Original gun-game assets and bone retargeting, recovered from c37ee68.
import * as T from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { solveArm } from "./rig-motion.js";
import { weaponPose } from "./weapon-poses.js";
import { reloadPose } from "./reloads.js";
const templates = {};
export async function loadFPSHands() {
  await Promise.all(
    ["arms", "glock", "akm", "sniper", "shotgun"].map(async (id) => {
      const r = await fetch("/models/fps/" + id + ".json");
      if (!r.ok) throw Error("Could not load original " + id + " rig");
      templates[id] = await new T.ObjectLoader().parseAsync(await r.json());
    }),
  );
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
  const rest = new Map();
  model.traverse((o) => {
    if (o.isBone) rest.set(o, o.position.clone());
  });
  let lastShot = -10;
  root.userData.originalFPS = true;
  root.userData.update = (dt, now, camera, aim, reloadProgress, shotAt) => {
    mixer.update(dt);
    const rp = reloadPose(id, reloadProgress),
      recoil = Math.max(0, 1 - (now - shotAt) / 0.2);
    root.position.set(
      T.MathUtils.lerp(profile.hip[0], -profile.sightX, aim) + rp.position[0],
      T.MathUtils.lerp(profile.hip[1], -profile.sightY, aim) + rp.position[1],
      T.MathUtils.lerp(profile.hip[2], profile.adsZ, aim) +
        rp.position[2] +
        recoil * 0.025,
    );
    root.rotation.set(
      rp.rotation[0] + recoil * 0.06,
      rp.rotation[1],
      rp.rotation[2],
    );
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
      if (j.side === "L" && reloadProgress >= 0 && reloadProgress < 1)
        wrist.add(
          root
            .localToWorld(new T.Vector3(...rp.hand))
            .sub(root.localToWorld(new T.Vector3())),
        );
      const q = j.hand.getWorldQuaternion(new T.Quaternion()),
        shoulder = camera.localToWorld(new T.Vector3(sign * 0.2, -0.35, -0.1)),
        pole = camera.localToWorld(new T.Vector3(sign * 0.43, -0.5, -0.03));
      solveArm(j.upper, j.lower, j.hand, shoulder, wrist, pole, q);
    }
  };
  root.userData.dispose = () => {
    root.traverse((o) => {
      if (o.isSkinnedMesh) o.skeleton.dispose();
      if (o.isMesh)
        for (const m of Array.isArray(o.material) ? o.material : [o.material])
          m.dispose();
    });
  };
  return root;
}
