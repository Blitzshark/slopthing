export const PIECES = {
  p: {
    name: "Pawn",
    gun: "P9 / SIDEARM",
    damage: 24,
    interval: 0.34,
    mag: 12,
    reload: 1.35,
    spread: 0.018,
    pellets: 1,
    range: 80,
  },
  n: {
    name: "Knight",
    gun: "BREACH / SHOTGUN",
    damage: 10,
    interval: 0.82,
    mag: 6,
    reload: 2,
    spread: 0.085,
    pellets: 8,
    range: 28,
  },
  b: {
    name: "Bishop",
    gun: "VIGIL / SNIPER",
    damage: 80,
    interval: 1.35,
    mag: 5,
    reload: 2.3,
    spread: 0.003,
    pellets: 1,
    range: 100,
  },
  r: {
    name: "Rook",
    gun: "BASTION / LMG",
    damage: 16,
    interval: 0.11,
    mag: 40,
    reload: 2.65,
    spread: 0.032,
    pellets: 1,
    range: 80,
  },
  q: {
    name: "Queen",
    gun: "REGENT / RIFLE",
    damage: 22,
    interval: 0.17,
    mag: 24,
    reload: 1.75,
    spread: 0.012,
    pellets: 1,
    range: 90,
  },
  k: {
    name: "King",
    gun: "SOVEREIGN / HAND CANNON",
    damage: 48,
    interval: 0.62,
    mag: 6,
    reload: 1.8,
    spread: 0.007,
    pellets: 1,
    range: 85,
  },
};
export const COVER = [
  [-4, 0, 0, 2.4, 2.1, 3],
  [4, 0, 0, 2.4, 2.1, 3],
  [0, 0, 5, 3, 1.35, 1.4],
  [0, 0, -5, 3, 1.35, 1.4],
  [-7, 0, 6, 1.4, 3.8, 1.4],
  [7, 0, -6, 1.4, 3.8, 1.4],
];
export function blocked(x, z, r = 0.4) {
  return (
    Math.abs(x) > 10 - r ||
    Math.abs(z) > 13 - r ||
    COVER.some(
      ([cx, , cz, w, , d]) =>
        Math.abs(x - cx) < w / 2 + r && Math.abs(z - cz) < d / 2 + r,
    )
  );
}
export function wallDistance(origin, dir, max = 100) {
  let nearest = max;
  for (const [cx, cy, cz, w, h, d] of COVER) {
    let lo = 0,
      hi = max;
    for (const [o, v, mn, mx] of [
      [origin.x, dir.x, cx - w / 2, cx + w / 2],
      [origin.y, dir.y, cy, cy + h],
      [origin.z, dir.z, cz - d / 2, cz + d / 2],
    ]) {
      if (Math.abs(v) < 1e-8) {
        if (o < mn || o > mx) {
          hi = -1;
          break;
        }
      } else {
        let a = (mn - o) / v,
          b = (mx - o) / v;
        if (a > b) [a, b] = [b, a];
        lo = Math.max(lo, a);
        hi = Math.min(hi, b);
      }
    }
    if (hi >= lo) nearest = Math.min(nearest, lo);
  }
  return nearest;
}
export const direction = (yaw, pitch) => ({
  x: -Math.sin(yaw) * Math.cos(pitch),
  y: Math.sin(pitch),
  z: -Math.cos(yaw) * Math.cos(pitch),
});
// A small navigation grid keeps bot routes away from the solid arena cover.
export function pathStep(x, z, targetX, targetZ) {
  const start = [Math.round(x), Math.round(z)],
    goal = [Math.round(targetX), Math.round(targetZ)],
    key = (x, z) => x + "," + z;
  const queue = [start],
    parent = new Map([[key(...start), null]]);
  let end = null;
  for (let i = 0; i < queue.length; i++) {
    const node = queue[i];
    if (Math.hypot(node[0] - goal[0], node[1] - goal[1]) < 1.5) {
      end = node;
      break;
    }
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const next = [node[0] + dx, node[1] + dz],
        id = key(...next);
      if (!parent.has(id) && !blocked(...next, 0.5)) {
        parent.set(id, node);
        queue.push(next);
      }
    }
  }
  if (!end) return null;
  while (
    parent.get(key(...end)) &&
    parent.get(key(...parent.get(key(...end)))) !== null
  )
    end = parent.get(key(...end));
  return { x: end[0], z: end[1] };
}
