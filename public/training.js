export const COMBAT_ZONE = Object.freeze({
  minX: 14,
  maxX: 35,
  minZ: -28,
  maxZ: -3,
});
export const inCombat = (p) =>
  p.x > COMBAT_ZONE.minX &&
  p.x < COMBAT_ZONE.maxX &&
  p.z > COMBAT_ZONE.minZ &&
  p.z < COMBAT_ZONE.maxZ;
export const DUMMIES = Object.freeze([
  { id: "dummy-1", x: -13, z: -8 },
  { id: "dummy-2", x: -7, z: -14 },
  { id: "dummy-3", x: -1, z: -20 },
]);
// Identical geometry drives rendering, player collision and projectile obstruction.
export const BOXES = Object.freeze([
  { x: -22, z: 0, w: 4, d: 1.2, h: 1 },
  { x: 13.7, z: -15.5, w: 0.4, d: 25, h: 2.8 },
  { x: 35.3, z: -15.5, w: 0.4, d: 25, h: 2.8 },
  { x: 24.5, z: -28.3, w: 22, d: 0.4, h: 2.8 },
  { x: 17, z: -3, w: 6, d: 0.4, h: 1.2 },
  { x: 32, z: -3, w: 6, d: 0.4, h: 1.2 },
  { x: 19, z: -15, w: 3, d: 1.2, h: 1.05 },
  { x: 29, z: -21, w: 3, d: 1.2, h: 1.05 },
  { x: -7, z: -24, w: 20, d: 0.5, h: 3 },
]);
export function collide(p, radius = 0.35, boxes = BOXES) {
  for (const b of boxes) {
    if (p.y >= b.h || p.y + (p.crouch ? 1.2 : 1.7) < (b.base || 0)) continue;
    const minX = b.x - b.w / 2 - radius,
      maxX = b.x + b.w / 2 + radius,
      minZ = b.z - b.d / 2 - radius,
      maxZ = b.z + b.d / 2 + radius;
    if (p.x <= minX || p.x >= maxX || p.z <= minZ || p.z >= maxZ) continue;
    const sides = [p.x - minX, maxX - p.x, p.z - minZ, maxZ - p.z],
      side = sides.indexOf(Math.min(...sides));
    if (side === 0) {
      p.x = minX;
      p.vx = Math.min(0, p.vx);
    }
    if (side === 1) {
      p.x = maxX;
      p.vx = Math.max(0, p.vx);
    }
    if (side === 2) {
      p.z = minZ;
      p.vz = Math.min(0, p.vz);
    }
    if (side === 3) {
      p.z = maxZ;
      p.vz = Math.max(0, p.vz);
    }
  }
}
export function wallHit(origin, direction, maxDistance, boxes = BOXES) {
  let closest = null;
  for (const b of boxes) {
    let lo = 0,
      hi = maxDistance;
    for (const [axis, min, max] of [
      ["x", b.x - b.w / 2, b.x + b.w / 2],
      ["y", b.base || 0, b.h],
      ["z", b.z - b.d / 2, b.z + b.d / 2],
    ]) {
      if (Math.abs(direction[axis]) < 1e-8) {
        if (origin[axis] < min || origin[axis] > max) {
          hi = -1;
          break;
        }
      } else {
        let a = (min - origin[axis]) / direction[axis],
          c = (max - origin[axis]) / direction[axis];
        if (a > c) [a, c] = [c, a];
        lo = Math.max(lo, a);
        hi = Math.min(hi, c);
      }
    }
    if (lo <= hi && hi >= 0 && (closest === null || lo < closest)) closest = lo;
  }
  return closest;
}
