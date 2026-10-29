import test from "node:test";
import assert from "node:assert/strict";
import { reloadPose, RELOAD_TIMES, RELOAD_NAMES } from "../public/reloads.js";
import { FIREARMS as WEAPON_IDS } from "../public/loadout.js";
import { spectatorTargets } from "../public/match-ui.js";
test("all eighteen weapons have distinct bounded reload choreography and named actions", () => {
  const paths = new Set(),
    names = new Set();
  for (const id of WEAPON_IDS) {
    paths.add(JSON.stringify(reloadPose(id, 0.43)));
    names.add(RELOAD_NAMES[id]);
    assert.ok(RELOAD_TIMES[id] > 1 && RELOAD_TIMES[id] < 4);
    for (const t of [0, 0.2, 0.5, 0.8, 1]) {
      const pose = reloadPose(id, t);
      for (const v of [...pose.position, ...pose.hand])
        assert.ok(Math.abs(v) < 0.4);
      for (const v of pose.rotation) assert.ok(Math.abs(v) < 1);
    }
    assert.equal(reloadPose(id, 1).payload, false);
  }
  assert.equal(paths.size, 18);
  assert.equal(names.size, 18);
});
test("spectator targets include alive players on both teams and exclude lobby/dead/self", () => {
  const players = [
    { id: "self", team: 0, health: 100 },
    { id: "ally", team: 0, health: 100 },
    { id: "enemy", team: 1, health: 100 },
    { id: "lobby", team: 1, health: 100, inLobby: true },
    { id: "dead", team: 0, health: 0 },
  ];
  assert.deepEqual(
    spectatorTargets(players, "self").map((p) => p.id),
    ["ally", "enemy"],
  );
});

test("every firearm has a dedicated staged reload profile with unique motion", async () => {
  const { RELOAD_STYLES } = await import("../public/reloads.js");
  const { WEAPON_IDS } = await import("../public/catalog.js");
  const signatures = new Set();
  for (const id of WEAPON_IDS.filter((id) => id !== "grenade")) {
    assert.ok(RELOAD_STYLES[id], id);
    signatures.add(
      JSON.stringify([0.18, 0.43, 0.67, 0.9].map((t) => reloadPose(id, t))),
    );
  }
  assert.equal(signatures.size, WEAPON_IDS.length - 1);
});
