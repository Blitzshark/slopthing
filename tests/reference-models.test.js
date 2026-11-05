import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CONTROL_GROUPS,
  DEFAULT_BINDS,
  migrateBindings,
} from "../public/controls.js";
import { makeMap } from "../public/shared.js";
import { Arena } from "../arena.js";
function glb(name) {
  const file = readFileSync(
    new URL("../public/models/camouflage/" + name + ".glb", import.meta.url),
  );
  return {
    file,
    json: JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12))),
  };
}
test("reference character is a small skinned humanoid with paint UVs and authored movement clips", () => {
  const { file, json: j } = glb("rounded-character");
  assert.ok(file.length < 1000000);
  assert.equal(j.skins.length, 1);
  const names = j.nodes.map((n) => n.name);
  for (const name of [
    "Head",
    "Chest",
    "Hips",
    "UpperArm_L",
    "UpperArm_R",
    "Thigh_L",
    "Thigh_R",
  ])
    assert.ok(names.includes(name), name);
  for (const clip of ["Character_Idle", "Character_Walk", "Character_Run"])
    assert.ok(
      j.animations.some((a) => a.name === clip && a.channels.length > 0),
    );
  assert.ok(
    j.meshes.every((m) =>
      m.primitives.every(
        (p) =>
          p.attributes.TEXCOORD_0 !== undefined &&
          p.attributes.WEIGHTS_0 !== undefined,
      ),
    ),
  );
});
test("reference shotgun has a real moving fore-end, twin tubes and bright paint materials", () => {
  const { file, json: j } = glb("rainbow-shotgun");
  assert.ok(file.length < 1000000);
  const names = j.nodes.map((n) => n.name);
  for (const name of ["pump", "Upper_barrel", "Magazine_tube", "Pistol_grip"])
    assert.ok(
      names.includes(name) || names.includes(name.replaceAll("_", " ")),
      name,
    );
  assert.ok(j.materials.some((m) => m.name.includes("magenta")));
  assert.ok(j.materials.some((m) => m.name.includes("cyan")));
  assert.ok(j.materials.some((m) => m.name.includes("lime")));
});
test("legacy keybind actions are discarded and the current role controls remain complete", () => {
  const binds = migrateBindings({
    ultimate: "KeyG",
    ability: "KeyF",
    transform: "KeyE",
    inspect: "KeyI",
    weapon4: "Digit4",
    up: "ArrowUp",
    attack: "Mouse1",
  });
  assert.equal(binds.up, "ArrowUp");
  assert.equal(binds.attack, "Mouse1");
  assert.equal(binds.rotate, "KeyE");
  assert.equal(binds.reload, "KeyR");
  for (const old of ["ultimate", "ability", "transform", "inspect", "weapon4"])
    assert.equal(binds[old], undefined);
  assert.deepEqual(
    Object.keys(binds).sort(),
    Object.keys(DEFAULT_BINDS).sort(),
  );
  assert.deepEqual(
    CONTROL_GROUPS.map((g) => g.name),
    ["Movement", "Camouflage", "Hunter", "Spectator"],
  );
});
test("chosen lobby maps remain selected while map rotation changes between rounds", () => {
  for (const mapId of ["townhouse", "workshop", "sponza"]) {
    const a = new Arena({ bots: 0, seed: 12, mapId });
    assert.equal(a.map.environment, mapId);
    a.newRound();
    assert.equal(a.map.environment, mapId);
    assert.ok(a.map.spots.length > 20);
  }
  const a = new Arena({ bots: 0, seed: 12 });
  for (let i = 0; i < 3; i++) {
    const old = a.map.environment;
    a.newRound();
    assert.notEqual(a.map.environment, old);
  }
});

test("every indoor room has a route for the enlarged hunters", () => {
  for (const mapId of ["townhouse", "workshop"]) {
    const a = new Arena({ bots: 0, seed: 7, mapId });
    for (const z of a.map.zones) {
      const accessible = [...a.nav.nodes.values()].some(
        (n) =>
          a.nav.reachable.has(n.key) &&
          n.x > z.x &&
          n.x < z.x + z.w &&
          n.y > z.y &&
          n.y < z.y + z.h,
      );
      assert.ok(accessible, mapId + ": " + z.label);
    }
  }
});

test("hunter bots leave the ready room and patrol both furnished maps without stuck-room errors", () => {
  for (const mapId of ["townhouse", "workshop"]) {
    const a = new Arena({ seed: 84, mapId }),
      hunters = [...a.players.values()].filter((p) => p.role === "hunter"),
      start = hunters.map((p) => ({ x: p.x, y: p.y }));
    for (let i = 0; i < 45 * 60; i++) a.tick();
    assert.ok(
      hunters.some(
        (p, i) => Math.hypot(p.x - start[i].x, p.y - start[i].y) > 120,
      ),
      mapId,
    );
    assert.ok(
      hunters.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)),
    );
  }
});
