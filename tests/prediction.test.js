import test from "node:test";
import assert from "node:assert/strict";
import { arenaRoom } from "../arena.js";
import { move } from "../public/shared.js";
import {
  MOVE_STEP,
  movementState,
  replayMovement,
} from "../public/prediction.js";
test("acknowledged command replay preserves predicted movement under delayed snapshots", () => {
  for (const lag of [3, 8]) {
    const room = arenaRoom({ seed: 81 }),
      p = room.add({ id: "p" });
    room.join(p, "tdm", 1000);
    room.tick(8100, 0.01);
    for (const q of room.players.values())
      if (q.bot) {
        q.hp = 0;
        q.respawnAt = Infinity;
      }
    Object.assign(p, {
      x: -44,
      y: 0,
      z: 0,
      vx: 0,
      vz: 0,
      vy: 0,
      yaw: -Math.PI / 2,
      grounded: true,
      protectedUntil: 0,
      simulationTime: 8100,
    });
    let local = movementState(p),
      time = 8100,
      pending = [],
      maxError = 0;
    const delivery = [];
    for (let i = 1; i <= 150; i++) {
      const command = {
        seq: i,
        yaw: -Math.PI / 2,
        pitch: 0,
        forward: i < 100,
        sprint: i < 70,
        crouch: i >= 45 && i < 65,
        jump: i === 40,
      };
      time += MOVE_STEP * 1000;
      local.now = time;
      local.yaw = command.yaw;
      move(local, command, room.getMap(), MOVE_STEP);
      pending.push(command);
      delivery.push({ at: i + lag, command });
      const now = 8100 + i * MOVE_STEP * 1000;
      for (const d of delivery.filter((d) => d.at === i)) {
        p.input = d.command;
        p.lastInput = now;
        room.receiveCommand(p, d.command, now);
      }
      room.tick(now, MOVE_STEP);
      if (i % 2 === 0) {
        const before = { ...local };
        pending = pending.filter((c) => c.seq > p.lastProcessedInput);
        const replay = replayMovement(
          movementState(p),
          p.simulationTime,
          pending,
          room.getMap(),
          1,
          p.previousPosition,
        );
        local = replay.state;
        time = replay.time;
        maxError = Math.max(
          maxError,
          Math.hypot(
            before.x - local.x,
            before.y - local.y,
            before.z - local.z,
          ),
        );
      }
    }
    assert.ok(maxError < 1e-6, `rubber band at ${lag} ticks: ${maxError}`);
  }
});
test("commands cannot bypass movement time budget, duplicate acknowledgement or queue bounds", () => {
  const room = arenaRoom({ seed: 81 }),
    p = room.add({ id: "p" });
  room.join(p, "tdm", 1000);
  room.tick(8100, 0.01);
  Object.assign(p, { x: -44, y: 0, z: 0, yaw: -Math.PI / 2, vx: 0, vz: 0 });
  for (let i = 1; i <= 100; i++)
    room.receiveCommand(
      p,
      { seq: i, yaw: -Math.PI / 2, pitch: 0, forward: true },
      8200,
    );
  assert.ok(p.commandQueue.length <= 12);
  room.tick(8217, MOVE_STEP);
  assert.ok(p.x < -43.8);
  assert.equal(
    room.receiveCommand(p, { seq: 1, yaw: 0, pitch: 0 }, 8220),
    false,
  );
  assert.equal(
    room.receiveCommand(p, { seq: 1e9, yaw: 0, pitch: 0 }, 8220),
    false,
  );
});
