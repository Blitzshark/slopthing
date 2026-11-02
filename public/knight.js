import * as T from "three";
import { knight, asset, shield } from "./assets.js";
import { WEAPONS, RAG, bladePose, shieldPose, TEAM } from "./combat.js";
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export function createKnight(p) {
  const data = knight(),
    { root, body } = data,
    mixer = new T.AnimationMixer(body),
    actions = {},
    materials = [];
  body.traverse((o) => {
    if (!o.isMesh) return;
    o.material = o.material.clone();
    o.material.color.setHex(p.team === "blue" ? 0xcbd9e1 : 0xdfc7bc);
    if (o.name === "Knight_Cape") {
      o.material.map = null;
      o.material.color.setHex(TEAM[p.team].color);
      o.material.roughness = 1;
    }
    materials.push(o.material);
  });
  for (const [k, n] of Object.entries({
    idle: "Idle",
    walk: "Walking_A",
    run: "Running_A",
    attack: "1H_Melee_Attack_Chop",
    jump: "Jump_Idle",
  })) {
    const clip = data.clips.find((c) => c.name === n);
    if (clip) {
      actions[k] = mixer.clipAction(clip);
      if (k === "attack") {
        actions[k].setLoop(T.LoopOnce, 1);
        actions[k].clampWhenFinished = true;
      }
    }
  }
  let current;
  function play(k) {
    const a = actions[k] || actions.idle;
    if (a === current) return;
    a.reset().fadeIn(0.13).play();
    current?.fadeOut(0.13);
    current = a;
  }
  play("idle");
  mixer.update(0.01);
  root.updateMatrixWorld(true);
  for (const n of ["1H_Sword", "Round_Shield"]) {
    const o = body.getObjectByName(n);
    if (o) o.visible = false;
  }
  const nodes = {};
  body.traverse((o) => {
    if (o.isBone) {
      nodes[o.name] = o;
      if (
        /^(upperarm|lowerarm|wrist|hand|upperleg|lowerleg|foot)[lr]$/.test(
          o.name,
        )
      )
        nodes[o.name.slice(0, -1) + "." + o.name.at(-1)] = o;
    }
  });
  const basePose = new Map(
    Object.values(nodes).map((b) => [
      b,
      { p: b.position.clone(), q: b.quaternion.clone(), s: b.scale.clone() },
    ]),
  );
  const rest = new Map();
  for (const n of [
    "hips",
    "spine",
    "chest",
    "head",
    "upperarm.l",
    "lowerarm.l",
    "wrist.l",
    "hand.l",
    "upperarm.r",
    "lowerarm.r",
    "wrist.r",
    "hand.r",
    "upperleg.l",
    "lowerleg.l",
    "foot.l",
    "upperleg.r",
    "lowerleg.r",
    "foot.r",
  ])
    if (nodes[n])
      rest.set(n, {
        position: nodes[n].getWorldPosition(V()),
        quaternion: nodes[n].getWorldQuaternion(new T.Quaternion()),
      });
  const slotOffsets = {};
  for (const side of ["r", "l"]) {
    const slot = body.getObjectByName("handslot" + side),
      hand = nodes["hand." + side];
    slotOffsets[side] = slot
      ? slot.getWorldPosition(V()).sub(hand.getWorldPosition(V()))
      : V();
  }
  const weaponRoot = new T.Group(),
    shieldRoot = shield();
  root.parent?.add(weaponRoot);
  let weaponId = "",
    weaponModel;
  const heads = [];
  body.traverse((o) => {
    if (o.isMesh && /Knight_Head|Knight_Helmet/.test(o.name)) heads.push(o);
  });
  function aim(bone, child, direction) {
    root.updateMatrixWorld(true);
    const from = child
        .getWorldPosition(V())
        .sub(bone.getWorldPosition(V()))
        .normalize(),
      q = new T.Quaternion()
        .setFromUnitVectors(from, direction.normalize())
        .multiply(bone.getWorldQuaternion(new T.Quaternion()));
    bone.quaternion.copy(
      bone.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(q),
    );
  }
  function arm(side, target) {
    const a = nodes["upperarm." + side],
      b = nodes["lowerarm." + side],
      hand = nodes["hand." + side] || nodes["wrist." + side];
    if (!a || !b || !hand) return;
    root.updateMatrixWorld(true);
    const shoulder = a.getWorldPosition(V()),
      elbow = b.getWorldPosition(V()),
      end = hand.getWorldPosition(V()),
      l1 = shoulder.distanceTo(elbow),
      l2 = elbow.distanceTo(end),
      dir = target.clone().sub(shoulder),
      d = Math.min(dir.length(), l1 + l2 - 0.001);
    if (d < 0.01) return;
    dir.normalize();
    const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d),
      h = Math.sqrt(Math.max(0, l1 * l1 - along * along)),
      bend = V(side === "r" ? 1 : -1, -1, 0.3);
    bend.addScaledVector(dir, -bend.dot(dir)).normalize();
    const goal = shoulder
      .clone()
      .addScaledVector(dir, along)
      .addScaledVector(bend, h);
    aim(a, b, goal.sub(shoulder));
    root.updateMatrixWorld(true);
    aim(b, hand, target.clone().sub(b.getWorldPosition(V())));
  }
  function ragPose(p) {
    root.position.set(0, 0, 0);
    root.quaternion.identity();
    play("idle");
    mixer.setTime(0.01);
    root.updateMatrixWorld(true);
    const map = {
      hips: 0,
      spine: 1,
      chest: 1,
      head: 2,
      "upperarm.l": 3,
      "lowerarm.l": 4,
      "wrist.l": 4,
      "hand.l": 4,
      "upperarm.r": 5,
      "lowerarm.r": 6,
      "wrist.r": 6,
      "hand.r": 6,
      "upperleg.l": 7,
      "lowerleg.l": 8,
      "foot.l": 8,
      "upperleg.r": 9,
      "lowerleg.r": 10,
      "foot.r": 10,
    };
    for (const [n, index] of Object.entries(map)) {
      const bone = nodes[n],
        saved = rest.get(n),
        pose = p.rag[index];
      if (!bone || !saved || !pose) continue;
      const q = new T.Quaternion(...pose.slice(3)),
        center = V(...pose.slice(0, 3)),
        offset = saved.position
          .clone()
          .sub(V(...RAG[index].pos))
          .applyQuaternion(q),
        position = center.add(offset),
        orientation = q.clone().multiply(saved.quaternion);
      root.updateMatrixWorld(true);
      bone.position.copy(bone.parent.worldToLocal(position));
      bone.quaternion.copy(
        bone.parent
          .getWorldQuaternion(new T.Quaternion())
          .invert()
          .multiply(orientation),
      );
      bone.updateMatrixWorld(true);
    }
  }
  return {
    root,
    weaponRoot,
    shieldRoot,
    update(p, time, dt, first = false, distant = false) {
      for (const [b, r] of basePose) {
        b.position.copy(r.p);
        b.quaternion.copy(r.q);
        b.scale.copy(r.s);
      }
      if (p.weapon !== weaponId) {
        weaponModel?.removeFromParent();
        weaponId = p.weapon;
        weaponModel = asset(
          WEAPONS[p.weapon].asset,
          WEAPONS[p.weapon].length / 0.84,
        );
        weaponModel.position.y = (WEAPONS[p.weapon].length / 0.84) * 0.35;
        weaponRoot.add(weaponModel);
      }
      for (const h of heads) h.visible = !first;
      weaponRoot.visible = p.alive && !p.rag;
      shieldRoot.visible =
        p.alive &&
        !p.rag &&
        WEAPONS[p.weapon].shield &&
        !p.grabbing &&
        time - (p.castAt ?? -10) > 0.4;
      if (p.rag) {
        ragPose(p);
        return;
      }
      root.position.set(p.x, p.y, p.z);
      root.rotation.set(0, p.yaw, 0);
      play(
        p.attack?.releasedAt != null && time - p.attack.releasedAt < 0.55
          ? "attack"
          : p.speed > 0.4
            ? p.sprint
              ? "run"
              : "walk"
            : "idle",
      );
      mixer.update(Math.min(dt, 0.08));
      root.updateMatrixWorld(true);
      const pose = bladePose(p, time);
      weaponRoot.position.set(pose.handle.x, pose.handle.y, pose.handle.z);
      weaponRoot.quaternion.setFromUnitVectors(
        V(0, 1, 0),
        V(pose.direction.x, pose.direction.y, pose.direction.z),
      );
      const shieldPosition = shieldPose(p);
      shieldRoot.position.set(
        shieldPosition.x,
        shieldPosition.y,
        shieldPosition.z,
      );
      shieldRoot.rotation.set(0, p.yaw + Math.PI, 0);
      if (distant) {
        const right = body.getObjectByName("handslotr"),
          left = body.getObjectByName("handslotl");
        if (right) weaponRoot.position.copy(right.getWorldPosition(V()));
        if (left) shieldRoot.position.copy(left.getWorldPosition(V()));
        return;
      }
      const idle = new T.Quaternion().setFromUnitVectors(
          V(0, 1, 0),
          V(0.12, 0.98, -0.08).normalize(),
        ),
        bladeQ = new T.Quaternion().setFromUnitVectors(
          V(0, 1, 0),
          V(pose.direction.x, pose.direction.y, pose.direction.z),
        ),
        delta = bladeQ.clone().multiply(idle.invert());
      function grip(side, target, desired) {
        const hand = nodes["hand." + side],
          saved = rest.get("hand." + side),
          slot = body.getObjectByName("handslot" + side);
        if (!hand || !saved) return;
        const offset = slotOffsets[side]
          .clone()
          .applyQuaternion(
            desired.clone().multiply(saved.quaternion.clone().invert()),
          );
        arm(side, target.clone().sub(offset));
        root.updateMatrixWorld(true);
        hand.quaternion.copy(
          hand.parent
            .getWorldQuaternion(new T.Quaternion())
            .invert()
            .multiply(desired),
        );
        root.updateMatrixWorld(true);
        return slot?.getWorldPosition(V()) || hand.getWorldPosition(V());
      }
      const right = grip(
        "r",
        V(pose.handle.x, pose.handle.y, pose.handle.z),
        delta.clone().multiply(rest.get("hand.r").quaternion),
      );
      if (right) weaponRoot.position.copy(right);
      if (time - (p.castAt ?? -10) < 0.4)
        grip(
          "l",
          V(
            p.x - Math.sin(p.yaw) * 0.38 - Math.cos(p.yaw) * 0.1,
            p.y + 1.14,
            p.z - Math.cos(p.yaw) * 0.38 + Math.sin(p.yaw) * 0.1,
          ),
          new T.Quaternion()
            .setFromAxisAngle(V(0, 1, 0), p.yaw)
            .multiply(rest.get("hand.l").quaternion),
        );
      else if (p.grabbing)
        grip(
          "l",
          V(
            p.x - Math.sin(p.yaw) * 0.7,
            p.y + 1.1,
            p.z - Math.cos(p.yaw) * 0.7,
          ),
          new T.Quaternion()
            .setFromAxisAngle(V(0, 1, 0), p.yaw)
            .multiply(rest.get("hand.l").quaternion),
        );
      else if (WEAPONS[p.weapon].shield) {
        const behind = V(Math.sin(p.yaw) * 0.05, 0, Math.cos(p.yaw) * 0.05),
          left = grip(
            "l",
            V(shieldPosition.x, shieldPosition.y, shieldPosition.z).add(behind),
            new T.Quaternion()
              .setFromAxisAngle(V(0, 1, 0), p.yaw)
              .multiply(rest.get("hand.l").quaternion),
          );
        if (left) shieldRoot.position.copy(left.sub(behind));
      } else
        grip(
          "l",
          V(
            pose.handle.x - pose.direction.x * 0.13,
            pose.handle.y - pose.direction.y * 0.13,
            pose.handle.z - pose.direction.z * 0.13,
          ),
          delta.clone().multiply(rest.get("hand.l").quaternion),
        );
    },
    dispose() {
      mixer.stopAllAction();
      materials.forEach((m) => m.dispose());
      body.traverse((o) => {
        if (o.isSkinnedMesh) o.skeleton.dispose();
      });
    },
  };
}
