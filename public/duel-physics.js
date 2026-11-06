// Shared weapon geometry: the server hits exactly the blade drawn by the client.
import { WEAPONS, clamp } from "./duel-shared.js";
export const angleDelta = (a, b) =>
  Math.atan2(Math.sin(a - b), Math.cos(a - b));
export function updateWeapon(p, dt, time) {
  const w = WEAPONS[p.weapon],
    a = p.input.aim;
  p.bodySpin ??= 0;
  p.bodyAngle ??= 0;
  p.armAngle ??= a;
  p.armSpeed ??= 0;
  const target =
    clamp(p.vx * 0.0011, -0.55, 0.55) +
    (p.ground ? Math.sin(time * 8) * 0.025 : 0);
  p.bodySpin += ((target - p.bodyAngle) * 37 - p.bodySpin * 5) * dt;
  p.bodyAngle += p.bodySpin * dt;
  const orbit = w.projectile ? 0 : Math.sin(time * 5 + p.x * 0.002) * 0.65;
  const desired = a + orbit + (p.input.guard ? -p.face * 0.85 : 0);
  const spring = w.heavy ? 35 : 65;
  p.armSpeed +=
    (angleDelta(desired, p.armAngle) * spring -
      p.armSpeed * (w.heavy ? 4 : 6)) *
    dt;
  p.armSpeed = clamp(p.armSpeed, -19, 19);
  p.armAngle += p.armSpeed * dt;
  // Keep long sessions numerically stable without changing angular momentum.
  p.armAngle = Math.atan2(Math.sin(p.armAngle), Math.cos(p.armAngle));
  p.bodyAngle = clamp(p.bodyAngle, -2.7, 2.7);
}
export function blade(p, angle = p.armAngle ?? p.input?.aim ?? 0) {
  const w = WEAPONS[p.weapon],
    lean = p.bodyAngle || 0;
  const sx = p.x + Math.sin(lean) * 23,
    sy = p.y - Math.cos(lean) * 22;
  const hand = { x: sx + Math.cos(angle) * 36, y: sy + Math.sin(angle) * 36 };
  return {
    start: hand,
    end: {
      x: hand.x + Math.cos(angle) * w.reach,
      y: hand.y + Math.sin(angle) * w.reach,
    },
  };
}
export function segmentDistance(p, a, b) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    t = clamp(
      ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1),
      0,
      1,
    );
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
}
// Connected Verlet skeletons. Used for passive limbs and whole-body knockout falls.
const layout = [
  [0, -48],
  [0, -23],
  [0, 6],
  [-22, -3],
  [-35, 16],
  [24, -9],
  [43, -2],
  [-16, 28],
  [-23, 51],
  [17, 29],
  [24, 51],
];
export const BONES = [
  [0, 1],
  [1, 2],
  [1, 3],
  [3, 4],
  [1, 5],
  [5, 6],
  [2, 7],
  [7, 8],
  [2, 9],
  [9, 10],
];
export class Puppet {
  constructor(x, y, color, vx = 0, vy = 0) {
    this.color = color;
    this.points = layout.map(([dx, dy]) => ({
      x: x + dx,
      y: y + dy,
      px: x + dx - vx / 120,
      py: y + dy - vy / 120,
    }));
    this.lengths = BONES.map(([a, b]) =>
      Math.hypot(layout[a][0] - layout[b][0], layout[a][1] - layout[b][1]),
    );
    this.life = 4;
    this.acc = 0;
  }
  step(dt, platforms, anchors = null) {
    this.acc += Math.min(dt, 0.04);
    while (this.acc >= 1 / 120) {
      this.acc -= 1 / 120;
      for (const p of this.points) {
        const vx = (p.x - p.px) * 0.992,
          vy = (p.y - p.py) * 0.992;
        p.px = p.x;
        p.py = p.y;
        p.x += vx;
        p.y += vy + 1300 / 14400;
      }
      for (let it = 0; it < 7; it++) {
        for (let i = 0; i < BONES.length; i++) {
          const [a, b] = BONES[i],
            p = this.points[a],
            q = this.points[b],
            dx = q.x - p.x,
            dy = q.y - p.y,
            d = Math.hypot(dx, dy) || 1,
            k = ((d - this.lengths[i]) / d) * 0.5;
          p.x += dx * k;
          p.y += dy * k;
          q.x -= dx * k;
          q.y -= dy * k;
        }
        if (anchors)
          for (const [i, a] of Object.entries(anchors)) {
            const p = this.points[i];
            p.x = a.x;
            p.y = a.y;
          }
        for (const p of this.points)
          for (const a of platforms)
            if (
              p.x > a[0] - 3 &&
              p.x < a[0] + a[2] + 3 &&
              p.py <= a[1] &&
              p.y > a[1] - 4 &&
              p.y < a[1] + a[3] + 12
            ) {
              p.y = a[1] - 4;
              p.px = p.x - (p.x - p.px) * 0.65;
              p.py = p.y + (p.y - p.py) * 0.25;
            }
      }
    }
  }
}
