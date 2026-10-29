import test from "node:test";
import assert from "node:assert/strict";
import { botInput, navigationPath } from "../bots.js";
import { MAPS } from "../public/maps.js";
import { move, STEP } from "../public/shared.js";
import { wallHit } from "../public/training.js";
import { roundController } from "../rounds.js";
function actor(id, team, x, z, mapId) {
  return {
    id,
    team,
    x,
    z,
    y: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    grounded: true,
    health: 100,
    yaw: 0,
    pitch: 0,
    received: 0,
    botIndex: 0,
    weapon: "pistol",
    mapId,
  };
}
test("bots physically navigate from both spawns to plant and defuse every bomb site, even with a nearby visible enemy", () => {
  for (const [mapId, map] of Object.entries(MAPS)) {
    if (mapId === "training") continue;
    for (const [siteIndex, site] of map.sites.entries())
      for (const team of [0, 1]) {
        const [x, z] = map.spawns[team],
          bot = actor("bot", team, x, z, mapId);
        bot.botIndex = siteIndex;
        const enemy = actor("enemy", 1 - team, x + 2, z, mapId);
        const round = roundController({ map: mapId, duration: 120 });
        round.start(0, [bot, enemy], "bomb");
        Object.assign(
          round.state.bomb,
          team === 1
            ? { armed: true, site, plantedAt: 0 }
            : { carrier: bot.id },
        );
        let reached = false;
        for (let i = 0; i < 35 / STEP; i++) {
          // A visible opponent must not make the objective bot stop in its tracks.
          enemy.x = bot.x + 2;
          enemy.z = bot.z;
          const input = botInput(
            bot,
            [bot, enemy],
            round.state,
            i * STEP,
            () => null,
          );
          bot.interact = input.interact;
          move(bot, { ...input, mapId }, STEP);
          if (input.interact && Math.hypot(bot.vx, bot.vz) < 1.2) {
            reached = true;
            break;
          }
        }
        assert.ok(
          reached,
          `${mapId} site ${siteIndex} team ${team}: stopped at ${bot.x},${bot.z}`,
        );
        if (team === 1) {
          for (let i = 0; i < 310; i++) {
            const input = botInput(
              bot,
              [bot, enemy],
              round.state,
              35 + i * STEP,
              () => null,
            );
            bot.interact = input.interact;
            move(bot, { ...input, mapId }, STEP);
            round.tick(35 + i * STEP, STEP, [bot, enemy]);
            if (round.state.phase === "results") break;
          }
          assert.equal(
            round.state.reason,
            "BOMB DEFUSED",
            `${mapId} site ${siteIndex}`,
          );
        }
      }
  }
});
test("navigation segments never cross player-inflated walls, including the connection from an off-grid position", () => {
  for (const [mapId, map] of Object.entries(MAPS)) {
    if (mapId === "training") continue;
    for (const [sx, sz] of map.spawns)
      for (const [x, z] of map.sites) {
        let from = { x: sx + 0.13, z: sz + 0.17 };
        const path = navigationPath(mapId, from, { x, z });
        assert.ok(path.length);
        const inflated = map.boxes
          .filter((b) => (b.base || 0) <= 1.7)
          .map((b) => ({ ...b, w: b.w + 0.7, d: b.d + 0.7 }));
        for (const next of path) {
          const distance = Math.hypot(next.x - from.x, next.z - from.z);
          if (distance > 1e-6)
            assert.equal(
              wallHit(
                { ...from, y: 0.1 },
                {
                  x: (next.x - from.x) / distance,
                  y: 0,
                  z: (next.z - from.z) / distance,
                },
                distance,
                inflated,
              ),
              null,
              `${mapId} collision`,
            );
          from = next;
        }
      }
  }
});
test("a bot starting next to a thin wall recovers instead of repeatedly walking into it", () => {
  const bot = actor("bot", 1, -28, -2.34, "depot");
  const enemy = actor("enemy", 0, 28, 28, "depot");
  const round = {
    mode: "bomb",
    mapId: "depot",
    bomb: { armed: true, site: [-28, -8] },
  };
  // Keep a stale route into the wall, as can happen when an objective changes.
  Object.assign(bot, {
    path: [{ x: -28, z: -8 }],
    pathAt: 100,
    pathGoal: { x: -28, z: -8 },
  });
  let reached = false;
  for (let i = 0; i < 20 / STEP; i++) {
    const input = botInput(bot, [bot, enemy], round, i * STEP, () => 0);
    move(bot, { ...input, mapId: "depot" }, STEP);
    if (input.interact) {
      reached = true;
      break;
    }
  }
  assert.ok(reached, `stuck at ${bot.x},${bot.z}`);
});
