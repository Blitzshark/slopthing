import * as T from "three";
import { characterAsset, prop } from "./assets.js";
import { getCharacter, SKINS } from "./characters.js";
const normal = (name) =>
  name
    .split("|")
    .at(-1)
    .replace(/^Man_/, "")
    .replace(/[^a-z0-9]/gi, "")
    .toLowerCase();
export function createActor(player) {
  const def = getCharacter(player),
    data = characterAsset(def.model, def.height || 1.75),
    { root, model, pivot } = data,
    mixer = new T.AnimationMixer(model),
    actions = {};
  const skin = SKINS[player.skin] || SKINS.default;
  const materials = [],
    geometries = [];
  model.traverse((o) => {
    if (!o.isMesh) return;
    if (def.model === "human_survivor" && o.geometry.attributes.color) {
      o.geometry = o.geometry.clone();
      geometries.push(o.geometry);
      const colors = o.geometry.attributes.color,
        base = new T.Color(
          player.character === "medic"
            ? 0x8aa6ad
            : player.character === "engineer"
              ? 0x8e7857
              : 0x667669,
        );
      if (player.skin !== "default") base.multiply(new T.Color(skin.body));
      for (let i = 0; i < colors.count; i++)
        if (
          colors.getY(i) > colors.getX(i) * 1.12 &&
          colors.getY(i) > colors.getZ(i) * 1.05
        )
          colors.setXYZ(i, base.r, base.g, base.b);
    }

    const old = Array.isArray(o.material) ? o.material : [o.material];
    const ms = old.map((m) => {
      const mat = m.clone();
      if (
        player.skin !== "default" &&
        /shirt|pants|brown|body/i.test(o.name + " " + m.name) &&
        !/skin|head|eye/i.test(o.name + " " + m.name)
      )
        mat.color.multiply(new T.Color(skin.body));
      materials.push(mat);
      return mat;
    });
    o.material = Array.isArray(o.material) ? ms : ms[0];
  });
  const find = (names) =>
    data.clips.find((c) => names.includes(normal(c.name)));
  const select = {
    idle: find(["idleneutral", "idle", "standing"]),
    walk: find(["walk", "walkinga"]),
    run: find(["sprint", "run", "runninga"]),
    crouch: find(["crouch"]),
    work: find(["interactright", "interact", "pickup"]),
    attack: find([
      "swordslash",
      "daggerattack",
      "attackmeleeright",
      "1hmeleeattackchop",
      "punch",
    ]),
    hurt: find(["hitrecieve", "recievehit", "hita"]),
    death: find(["die", "death", "deatha"]),
    vault: find(["jump", "jumpstart", "runningjump", "roll"]),
  };
  for (const [name, clip] of Object.entries(select))
    if (clip) {
      const a = mixer.clipAction(clip);
      if (["attack", "hurt", "death", "vault"].includes(name)) {
        a.setLoop(T.LoopOnce, 1);
        a.clampWhenFinished = true;
      }
      actions[name] = a;
    }
  let current = null,
    lastAttack = -999,
    lastHit = -999,
    lastVault = -999;
  function play(name, force = false) {
    const action = actions[name] || actions.idle;
    if (!action) return;
    if (current === action && !force) return;
    action
      .reset()
      .setEffectiveTimeScale(1)
      .setEffectiveWeight(1)
      .fadeIn(0.14)
      .play();
    if (current !== action) current?.fadeOut(0.14);
    current = action;
  }
  play("idle");
  mixer.update(0.01);
  root.updateMatrixWorld(true);
  let weaponRoot = null;
  const nodes = [];
  model.traverse((o) => nodes.push(o));
  const hand =
    nodes.find((o) => /^(PalmR|WristR|arm-right)$/i.test(o.name)) ||
    nodes.find((o) => /right.*hand|hand.*r$/i.test(o.name));
  const head = nodes.find((o) => /^(head|mixamorigHead)$/i.test(o.name));
  if (player.role === "killer") {
    const builtin = model.getObjectByName("Sword");
    if (builtin) builtin.visible = false;
    weaponRoot = prop(def.weapon, player.character === "foreman" ? 0.95 : 0.68);
    weaponRoot.children[0].position.y -=
      player.character === "foreman" ? 0.24 : 0.13;
    root.add(weaponRoot);
    const handPosition =
      hand?.getWorldPosition(new T.Vector3()) || new T.Vector3(0.35, 1.1, 0);
    weaponRoot.position.copy(handPosition);
    weaponRoot.rotation.set(0.15, 0, Math.PI + 0.12);
    root.updateMatrixWorld(true);
    if (hand) hand.attach(weaponRoot);
    if (player.character === "foreman" && head) {
      const mask = new T.Group(),
        mat = new T.MeshStandardMaterial({ color: 0xc5bda8, roughness: 0.8 });
      const face = new T.Mesh(new T.BoxGeometry(0.235, 0.27, 0.065), mat);
      face.castShadow = true;
      mask.add(face);
      for (const s of [-1, 1]) {
        const eye = new T.Mesh(
          new T.BoxGeometry(0.055, 0.025, 0.006),
          new T.MeshBasicMaterial({ color: 0x161b1b }),
        );
        eye.position.set(s * 0.055, 0.035, -0.035);
        mask.add(eye);
      }
      root.add(mask);
      mask.position
        .copy(head.getWorldPosition(new T.Vector3()))
        .add(new T.Vector3(0, 0.04, -0.14));
      root.updateMatrixWorld(true);
      head.attach(mask);
      materials.push(mat);
    }
  }
  const headMeshes = nodes.filter(
    (o) => o.isMesh && /head-mesh|Medieval_Head/i.test(o.name),
  );
  const humanHip = model.getObjectByName("mixamorigHips"),
    hipBase = humanHip?.position.y;
  let hiddenHead = false;
  let originalHeadScale = head?.scale.clone();
  return {
    root,
    model,
    definition: def,
    weapon: weaponRoot,
    update(p, time, dt, firstPerson = false) {
      const alive = p.alive;
      const attacking = time - p.attackAt < 0.62;
      const vaulting = p.vaultUntil > time;
      const hurt = time - p.hitAt < 0.3;
      if (!alive) play("death");
      else if (p.attackAt !== lastAttack && attacking) {
        play("attack", true);
        lastAttack = p.attackAt;
      } else if (p.vaultAt !== lastVault && vaulting) {
        play("vault", true);
        lastVault = p.vaultAt;
      } else if (p.hitAt !== lastHit && hurt && actions.hurt) {
        play("hurt", true);
        lastHit = p.hitAt;
      } else if (!attacking && !vaulting && !hurt) {
        play(
          p.working
            ? "work"
            : p.crouch
              ? "crouch"
              : p.speed > 0.25
                ? p.sprint || p.speed > 5
                  ? "run"
                  : "walk"
                : "idle",
        );
      }
      if (current === actions.walk)
        current.setEffectiveTimeScale(
          Math.max(0.65, Math.min(1.3, (p.speed || 0) / 3.6)),
        );
      if (current === actions.run)
        current.setEffectiveTimeScale(
          Math.max(0.85, Math.min(1.3, (p.speed || 0) / 6.4)),
        );
      if (humanHip) humanHip.position.y = hipBase;
      mixer.update(Math.min(0.08, dt));
      root.position.y = p.y || 0;
      if (def.model === "human_survivor") {
        const hip = model.getObjectByName("mixamorigHips"),
          spine = model.getObjectByName("mixamorigSpine");
        if (hip && p.crouch && p.alive) hip.position.y -= 60;
        if (spine && p.crouch && p.alive) spine.rotation.x += 0.22;
      }
      if (firstPerson !== hiddenHead) {
        hiddenHead = firstPerson;
        for (const mesh of headMeshes) mesh.visible = !firstPerson;
        if (head && !headMeshes.length)
          head.scale.copy(
            firstPerson
              ? new T.Vector3(0.001, 0.001, 0.001)
              : originalHeadScale,
          );
      }
      // Animation tracks may contain head scale; keep the local first-person head out of the camera.
      if (head && firstPerson && !headMeshes.length)
        head.scale.setScalar(0.001);
    },
    dispose() {
      mixer.stopAllAction();
      model.traverse((o) => {
        if (o.isSkinnedMesh) o.skeleton.dispose();
      });
      materials.forEach((m) => m.dispose());
      geometries.forEach((g) => g.dispose());
    },
  };
}
