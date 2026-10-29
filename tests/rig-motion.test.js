import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { solveArm, inspectPose } from "../public/rig-motion.js";
import { WEAPON_IDS } from "../public/catalog.js";
test("all weapons have distinct bounded inspect paths that return to rest", () => {
  const signatures = new Set();
  for (const id of WEAPON_IDS) {
    const path = inspectPose(id, 1.1);
    signatures.add(JSON.stringify(path));
    for (const v of path.position) assert.ok(Math.abs(v) < 0.1);
    for (const v of path.rotation) assert.ok(Math.abs(v) < 1);
    assert.deepEqual(inspectPose(id, -1), {
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      hand: [0, 0, 0],
      check: 0,
    });
    assert.deepEqual(inspectPose(id, 20), {
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      hand: [0, 0, 0],
      check: 0,
    });
  }
  assert.equal(signatures.size, WEAPON_IDS.length);
});
test("arm solver anchors shoulders and clamps unreachable grips without stretching limbs", () => {
  const root = new T.Group(),
    upper = new T.Bone(),
    lower = new T.Bone(),
    hand = new T.Bone();
  root.add(upper);
  upper.add(lower);
  lower.add(hand);
  for (const wrist of [
    new T.Vector3(0.15, -0.2, -0.4),
    new T.Vector3(-0.2, -0.1, -0.55),
    new T.Vector3(0.3, -0.2, -0.7),
  ]) {
    const shoulder = new T.Vector3(0.29, -0.46, 0.04),
      q = new T.Quaternion().setFromEuler(new T.Euler(0.2, 0.4, -0.1));
    root.updateMatrixWorld(true);
    solveArm(
      upper,
      lower,
      hand,
      shoulder,
      wrist,
      new T.Vector3(0.5, -0.6, 0.08),
      q,
    );
    assert.ok(
      upper.getWorldPosition(new T.Vector3()).distanceTo(shoulder) < 1e-6,
    );
    const actual = hand.getWorldPosition(new T.Vector3()),
      delta = wrist.clone().sub(shoulder),
      clamped = shoulder
        .clone()
        .add(
          delta
            .normalize()
            .multiplyScalar(
              Math.max(0.045, Math.min(0.555, wrist.distanceTo(shoulder))),
            ),
        );
    assert.ok(actual.distanceTo(clamped) < 1e-6);
    assert.ok(
      Math.abs(
        upper
          .getWorldPosition(new T.Vector3())
          .distanceTo(lower.getWorldPosition(new T.Vector3())) - 0.26,
      ) < 1e-6,
    );
    assert.ok(
      Math.abs(
        lower.getWorldPosition(new T.Vector3()).distanceTo(actual) - 0.3,
      ) < 1e-6,
    );
    assert.ok(hand.getWorldQuaternion(new T.Quaternion()).angleTo(q) < 1e-6);
  }
});

test("inspection remains a small side check without moving the support hand off the weapon", () => {
  for (const id of WEAPON_IDS)
    for (let t = 0; t <= 2.2; t += 0.025) {
      const pose = inspectPose(id, t);
      assert.ok(pose.rotation.every((v) => Math.abs(v) <= 0.121));
      assert.ok(pose.position.every((v) => Math.abs(v) <= 0.009));
      assert.deepEqual(pose.hand, [0, 0, 0]);
    }
});
