import { wallDistance } from "./rules.js";
export function shotDistance(origin, dir, max, arena) {
  let length = wallDistance(origin, dir, max, arena.cover);
  for (const axis of ["x", "z"]) {
    const v = dir[axis];
    if (Math.abs(v) > 1e-8) {
      const t =
        ((v > 0 ? arena.bounds[axis] : -arena.bounds[axis]) - origin[axis]) / v;
      if (t >= 0) length = Math.min(length, t);
    }
  }
  if (dir.y < -1e-8 && origin.y >= 0)
    length = Math.min(length, -origin.y / dir.y);
  return Math.max(0, length);
}
export function combatEye(p, arena) {
  const y = p.y + (p.eyeHeight ?? (p.input?.crouch ? 1 : 1.5)),
    base = { x: p.x, y, z: p.z },
    amount = (p.lean || 0) * 0.42;
  if (!amount) return base;
  const dir = {
      x: Math.cos(p.yaw) * Math.sign(amount),
      y: 0,
      z: -Math.sin(p.yaw) * Math.sign(amount),
    },
    distance = Math.max(
      0,
      Math.min(
        Math.abs(amount),
        shotDistance(base, dir, Math.abs(amount) + 0.08, arena) - 0.08,
      ),
    );
  return { x: base.x + dir.x * distance, y, z: base.z + dir.z * distance };
}
export function clampCamera(desired, focus, arena) {
  const dx = desired.x - focus.x,
    dy = desired.y - focus.y,
    dz = desired.z - focus.z,
    len = Math.hypot(dx, dy, dz) || 1,
    dir = { x: dx / len, y: dy / len, z: dz / len },
    reach = Math.max(
      0.12,
      Math.min(len, shotDistance(focus, dir, len, arena) - 0.18),
    );
  return {
    x: focus.x + dir.x * reach,
    y: Math.max(0.2, focus.y + dir.y * reach),
    z: focus.z + dir.z * reach,
  };
}
