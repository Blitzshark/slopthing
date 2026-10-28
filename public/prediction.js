import { move } from "./shared.js";
export const MOVE_STEP = 1 / 60;
export const MOVE_FIELDS = [
  "x",
  "y",
  "z",
  "yaw",
  "pitch",
  "vx",
  "vy",
  "vz",
  "grounded",
  "stamina",
  "staminaAt",
  "exhausted",
  "slideUntil",
  "slideYaw",
  "slideSpeed",
  "wasCrouch",
  "wasJump",
  "jumpBufferedUntil",
  "coyoteUntil",
  "nextSlideAt",
  "crouching",
  "sprinting",
  "sliding",
  "knockX",
  "knockZ",
  "slowUntil",
  "stunnedUntil",
];
export function movementState(p) {
  return Object.fromEntries(MOVE_FIELDS.map((k) => [k, p[k]]));
}
export function replayMovement(
  motion,
  time,
  commands,
  map,
  scale = 1,
  previous = null,
) {
  const state = { ...motion },
    result = {
      state,
      previous: previous || { x: state.x, y: state.y, z: state.z },
      time,
    };
  for (const command of commands) {
    result.previous = { x: state.x, y: state.y, z: state.z };
    result.time += MOVE_STEP * 1000;
    state.now = result.time;
    state.yaw = command.yaw;
    state.pitch = command.pitch;
    move(state, command, map, MOVE_STEP * scale);
  }
  return result;
}
