import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {
  CINEMATIC_DURATION,
  cinematicPose,
  createSpectacle,
} from "../public/cinematics.js";
import { FIELD_TIMING } from "../public/pacing.js";
test("multi-stage cameras cover the major impacts and stay finite on both platform sides", () => {
  for (const [spell, duration] of Object.entries(CINEMATIC_DURATION)) {
    for (const side of [0, 1])
      for (let t = 0; t < duration; t += 0.1) {
        const pose = cinematicPose(spell, t, side, side ? -19 : 19);
        assert.ok(
          [...pose.position, ...pose.target, pose.fov].every(Number.isFinite),
        );
        assert.ok(pose.fov >= 40 && pose.fov <= 80);
        assert.ok(pose.position.every((n) => Math.abs(n) < 100));
      }
    assert.notDeepEqual(
      cinematicPose(spell, 0.2, 0, 19).position,
      cinematicPose(spell, duration - 0.3, 0, 19).position,
    );
  }
  assert.ok(CINEMATIC_DURATION.meteor > FIELD_TIMING.meteor.delay);
  assert.ok(CINEMATIC_DURATION.blackhole > FIELD_TIMING.blackhole.delay);
});
test("spectacles deduplicate synchronized fields, bound shards and dispose expired geometry", () => {
  const scene = new T.Scene(),
    fx = createSpectacle(scene);
  let disposed = 0;
  const fields = ["meteor", "blackhole", "phoenix"].map((spell, i) => ({
    id: "field-" + i,
    spell,
    owner: "caster",
    x: 0,
    z: spell === "blackhole" ? 0 : -19,
    born: 0,
    triggerAt: FIELD_TIMING[spell].delay,
  }));
  fx.sync(fields, 0);
  fx.sync(fields, 0);
  assert.equal(fx.count, 3);
  for (const root of scene.children)
    root.traverse((o) =>
      o.geometry?.addEventListener("dispose", () => disposed++),
    );
  fx.update(0.5);
  assert.equal(fx.shardCount, 720);
  fx.setLow(true);
  fx.update(1);
  assert.equal(fx.shardCount, 192);
  fx.update(10);
  assert.equal(fx.count, 0);
  assert.equal(scene.children.length, 0);
  assert.ok(disposed > 10);
  fx.sync(fields, 10);
  assert.equal(fx.count, 0);
  fx.revive({ owner: "caster", x: 0, z: 19 }, 11);
  assert.equal(fx.count, 1);
  fx.clear();
  assert.equal(scene.children.length, 0);
});
