// Fixed-step Verlet joints: distances preserve the skeleton while limbs settle against cover.
const JOINTS = [
  [0, 0.85, 0],
  [0, 1.3, 0],
  [0, 1.68, 0],
  [-0.4, 1.32, 0],
  [-0.48, 1.02, -0.1],
  [-0.5, 0.76, -0.15],
  [0.4, 1.32, 0],
  [0.48, 1.02, -0.1],
  [0.5, 0.76, -0.15],
  [-0.17, 0.46, 0],
  [-0.17, 0.1, -0.07],
  [0.17, 0.46, 0],
  [0.17, 0.1, -0.07],
];
export const RAGDOLL_BONES = [
  [0, 1, 0.25, "shirt"],
  [1, 2, 0.12, "skin"],
  [1, 3, 0.14, "shirt"],
  [3, 4, 0.09, "shirt"],
  [4, 5, 0.075, "skin"],
  [1, 6, 0.14, "shirt"],
  [6, 7, 0.09, "shirt"],
  [7, 8, 0.075, "skin"],
  [0, 9, 0.115, "pants"],
  [9, 10, 0.1, "pants"],
  [0, 11, 0.115, "pants"],
  [11, 12, 0.1, "pants"],
];
export function createRagdoll(player) {
  const c = Math.cos(player.yaw),
    s = Math.sin(player.yaw),
    v = player.deathVelocity || { x: 0, y: 2, z: 0 };
  const points = JOINTS.map(([x, y, z], i) => {
    const px = player.x + x * c + z * s,
      py = player.y + y,
      pz = player.z - x * s + z * c;
    return {
      x: px,
      y: py,
      z: pz,
      px: px - (v.x + (i % 2 ? 0.65 : -0.65)) / 60,
      py: py - (v.y + 0.4) / 60,
      pz: pz - (v.z + 1.8) / 60,
      r: i === 2 ? 0.23 : 0.1,
    };
  });
  const pairs = [
    ...RAGDOLL_BONES.map((b) => b.slice(0, 2)),
    [3, 6],
    [0, 3],
    [0, 6],
    [9, 11],
    [1, 9],
    [1, 11],
  ];
  return {
    points,
    constraints: pairs.map(([a, b]) => ({
      a,
      b,
      length: Math.hypot(
        points[a].x - points[b].x,
        points[a].y - points[b].y,
        points[a].z - points[b].z,
      ),
    })),
    age: 0,
    accumulator: 0,
  };
}
function collide(p, map) {
  p.y = Math.max(p.r, p.y);
  for (const b of map.boxes) {
    if (map.destroyed?.includes(b.id) || b.ramp) continue;
    const min = [
      b.x - b.w / 2 - p.r,
      (b.y ?? b.h / 2) - b.h / 2 - p.r,
      b.z - b.d / 2 - p.r,
    ];
    const max = [
      b.x + b.w / 2 + p.r,
      (b.y ?? b.h / 2) + b.h / 2 + p.r,
      b.z + b.d / 2 + p.r,
    ];
    const vals = [p.x, p.y, p.z];
    if (vals.some((v, i) => v <= min[i] || v >= max[i])) continue;
    let best = Infinity,
      axis = 0,
      value = 0;
    for (let i = 0; i < 3; i++)
      for (const edge of [min[i], max[i]])
        if (Math.abs(vals[i] - edge) < best) {
          best = Math.abs(vals[i] - edge);
          axis = i;
          value = edge;
        }
    p[["x", "y", "z"][axis]] = value;
  }
}
export function stepRagdoll(body, map, dt) {
  body.age += Math.min(dt, 0.05);
  if (body.age > 9) return;
  body.accumulator += Math.min(dt, 0.05);
  while (body.accumulator >= 1 / 60) {
    body.accumulator -= 1 / 60;
    for (const p of body.points) {
      const x = p.x,
        y = p.y,
        z = p.z,
        grounded = p.y <= p.r + 0.015,
        drag = grounded ? 0.72 : 0.985;
      p.x += (p.x - p.px) * drag;
      p.y += (p.y - p.py) * 0.985 - 18 / 3600;
      p.z += (p.z - p.pz) * drag;
      p.px = x;
      p.py = y;
      p.pz = z;
    }
    for (let n = 0; n < 7; n++) {
      for (const { a, b, length } of body.constraints) {
        const p = body.points[a],
          q = body.points[b],
          dx = q.x - p.x,
          dy = q.y - p.y,
          dz = q.z - p.z;
        const d = Math.hypot(dx, dy, dz) || 0.001,
          k = ((d - length) / d) * 0.5;
        p.x += dx * k;
        p.y += dy * k;
        p.z += dz * k;
        q.x -= dx * k;
        q.y -= dy * k;
        q.z -= dz * k;
      }
      for (const p of body.points) collide(p, map);
    }
  }
}
