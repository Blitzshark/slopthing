import { collides } from "./public/shared.js";
// Two-metre navigation grid. Diagonal moves may not cut across a wall corner.
export function findPath(map, from, to) {
  const size = 2,
    nx = 51,
    nz = 45;
  const cell = (p) => [
    Math.max(0, Math.min(nx - 1, Math.round((p.x + 50) / size))),
    Math.max(0, Math.min(nz - 1, Math.round((p.z + 44) / size))),
  ];
  const point = (key) => ({
    x: (key % nx) * size - 50,
    z: Math.floor(key / nx) * size - 44,
  });
  const [sx, sz] = cell(from),
    [tx, tz] = cell(to),
    start = sz * nx + sx,
    goal = tz * nx + tx;
  const walk = new Map(),
    parents = new Map([[start, -1]]),
    queue = [start];
  const open = (x, z) => {
    if (x < 0 || z < 0 || x >= nx || z >= nz) return false;
    const k = z * nx + x;
    if (!walk.has(k)) {
      const p = point(k);
      walk.set(k, !collides(map, p.x, 0, p.z));
    }
    return walk.get(k);
  };
  let found = start,
    best = Infinity;
  for (let i = 0; i < queue.length; i++) {
    const k = queue[i],
      x = k % nx,
      z = Math.floor(k / nx),
      d = Math.hypot(x - tx, z - tz);
    if (d < best) {
      best = d;
      found = k;
    }
    if (k === goal) break;
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ]) {
      const n = (z + dz) * nx + x + dx;
      if (parents.has(n) || !open(x + dx, z + dz)) continue;
      if (dx && dz && (!open(x + dx, z) || !open(x, z + dz))) continue;
      parents.set(n, k);
      queue.push(n);
    }
  }
  const path = [];
  for (let k = found; k !== start && k !== -1; k = parents.get(k))
    path.push(point(k));
  return path.reverse();
}
