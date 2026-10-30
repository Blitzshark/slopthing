import test from "node:test";
import assert from "node:assert/strict";
import { MAPS } from "../public/maps.js";
import { navigationPath } from "../bots.js";
import { WEAPONS } from "../public/shared.js";
import { canEquip } from "../public/loadout.js";
import { aimFov, isMagnified, weaponPose } from "../public/weapon-poses.js";
test("all combat maps retain navigable routes from both spawns to both bomb sites and their capture objective", () => {
  for (const [id, map] of Object.entries(MAPS)) {
    if (id === "training") continue;
    for (const [x, z] of map.spawns)
      for (const [gx, gz] of [...map.sites, map.secure]) {
        const route = navigationPath(id, { x, z }, { x: gx, z: gz });
        assert.ok(route.length > 0, `${id}: ${x},${z} to ${gx},${gz}`);
        assert.ok(
          Math.hypot(route.at(-1).x - gx, route.at(-1).z - gz) < 3.2,
          `${id}: destination accessible`,
        );
      }
  }
});
test("removed equipment cannot be equipped and sniper retains real magnified sight behavior", () => {
  for (const id of ["knife", "axe", "flash", "grenade", "mpx"]) {
    assert.equal(WEAPONS[id], undefined);
    assert.equal(canEquip({ slots: ["pistol", "akm", "rpg"] }, id), false);
  }
  assert.equal(isMagnified(WEAPONS.sniper), true);
  assert.ok(aimFov(77, 2.5) < 40);
  assert.ok(aimFov(77, 6) < 20);
  for (const rear of [0.577, 0.508, 0.463, 0.108]) {
    const profile = weaponPose("rpg", rear);
    assert.ok(profile.adsZ + rear <= -0.075);
  }
});

test("sprint crouch starts a bounded slide, preserves prediction and requires a new crouch press", async () => {
  const { move, spawn, STEP } = await import("../public/shared.js"),
    p = { ...spawn(), x: -40, z: 20 };
  for (let i = 0; i < 60; i++) move(p, { z: -1, sprint: true, yaw: 0 });
  assert.ok(Math.hypot(p.vx, p.vz) > 7);
  move(p, { z: -1, sprint: true, crouch: true, yaw: 0 });
  assert.ok(p.slideTime > 0.7);
  assert.equal(p.crouch, true);
  const predicted = structuredClone(p);
  for (let i = 0; i < 12; i++) {
    const command = { z: -1, sprint: true, crouch: true, yaw: 0 };
    move(p, command, STEP);
    move(predicted, command, STEP);
  }
  assert.deepEqual(p, predicted);
  for (let i = 0; i < 120; i++)
    move(p, { z: -1, sprint: true, crouch: true, yaw: 0 });
  assert.equal(p.slideTime, 0);
  assert.ok(Math.hypot(p.vx, p.vz) < 3);
});
test("map weather favors sunny daytime and is included in authoritative round snapshots", async () => {
  const { chooseWeather } = await import("../public/weather.js"),
    { roundController } = await import("../rounds.js");
  for (const id of Object.keys(MAPS)) {
    let sunny = 0;
    for (let i = 0; i < 100; i++) {
      const w = chooseWeather(id, (i + 0.5) / 100);
      if (w.kind === "sunny") sunny++;
      assert.ok(w.daylight >= 0.5);
    }
    assert.ok(sunny >= 70);
  }
  assert.equal(chooseWeather("courtyard", 0.99).kind, "dust");
  const r = roundController({ map: "foundry" });
  r.start(0, [], "tdm");
  assert.deepEqual(r.snapshot(1).weather, r.state.weather);
});

test("warehouse and raised arcade provide real walkable interiors with height-aware cover", async () => {
  const { wallHit, collide } = await import("../public/training.js");
  assert.equal(
    wallHit(
      { x: 0, y: 1.6, z: -7 },
      { x: 0, y: 0, z: 1 },
      14,
      MAPS.depot.boxes,
    ),
    null,
  );
  const roof = MAPS.courtyard.boxes.find((b) => b.base === 2.9),
    p = { x: 7, y: 0, z: 10, vx: 0, vz: 0, crouch: false };
  collide(p, 0.35, [roof]);
  assert.equal(p.x, 7);
  assert.equal(p.z, 10);
  assert.equal(
    wallHit({ x: 7, y: 1.6, z: 2 }, { x: 0, y: 0, z: 1 }, 16, [roof]),
    null,
  );
  assert.notEqual(
    wallHit({ x: 7, y: 4, z: 2 }, { x: 0, y: 0, z: 1 }, 16, [roof]),
    null,
  );
});

test("restored launcher uses magnified aiming with an open, glass-free scope tube", async () => {
  const { attachmentModel } = await import("../public/weapon-parts.js");
  const optic = attachmentModel(
    "rpg",
    {},
    { x: 0, y: 0.1, z: -0.3 },
    weaponPose("rpg"),
  ).group;
  const housing = optic.getObjectByName("Open scope housing");
  assert.ok(housing);
  assert.equal(housing.geometry.parameters.openEnded, true);
  const glass = [];
  optic.traverse((o) => {
    if (
      o.isMesh &&
      (Array.isArray(o.material) ? o.material : [o.material]).some(
        (m) => m.transparent,
      )
    )
      glass.push(o);
  });
  assert.equal(glass.length, 0);
  assert.equal(WEAPONS.rpg.zoom, 2.5);
  assert.equal(WEAPONS.rpg.explosive, true);
  assert.equal(canEquip({ slots: ["rpg", "pistol", "akm"] }, "rpg"), true);
});
