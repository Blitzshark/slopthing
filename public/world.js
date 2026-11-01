export const WORLD = { width: 46, depth: 40 };
export const WALLS = [
  { x: -23, z: 0, w: 0.6, d: 40, h: 4.8 },
  { x: 23, z: 0, w: 0.6, d: 40, h: 4.8 },
  { x: 0, z: -20, w: 46, d: 0.6, h: 4.8 },
  { x: 0, z: 20, w: 46, d: 0.6, h: 4.8 },
  ...[-6, 6].flatMap((x) => [
    { x, z: -15, w: 0.45, d: 8, h: 4.6 },
    { x, z: -5, w: 0.45, d: 4, h: 4.6 },
    { x, z: 5, w: 0.45, d: 4, h: 4.6 },
    { x, z: 15, w: 0.45, d: 8, h: 4.6 },
  ]),
  ...[-3, 3].flatMap((z) => [
    { x: -20, z, w: 6, d: 0.45, h: 4.6 },
    { x: -9.5, z, w: 7, d: 0.45, h: 4.6 },
    { x: 9.5, z, w: 7, d: 0.45, h: 4.6 },
    { x: 20, z, w: 6, d: 0.45, h: 4.6 },
  ]),
  { x: -15, z: 3, w: 4, d: 0.45, h: 4.6, clearance: 1.05, style: "shutter" },
  { x: 15, z: -3, w: 4, d: 0.45, h: 4.6, clearance: 1.05, style: "shutter" },
  ...[-16, 16].flatMap((x) =>
    [-10, 10].map((z) => ({ x, z, w: 5, d: 1, h: 1.2, style: "shelf" })),
  ),
  { x: -10, z: -15, w: 1.4, d: 5, h: 2, style: "shelf" },
  { x: 10, z: 15, w: 1.4, d: 5, h: 2, style: "shelf" },
  { x: 0, z: 0, w: 3, d: 3, h: 1.2, style: "planter" },
];
export const LAMPS = [
  ...[-14, 0, 14].flatMap((x) => [-13, 0, 13].map((z) => ({ x, z }))),
  { x: 0, z: -6 },
  { x: 0, z: 6 },
].map((l, i) => ({ ...l, id: "light" + i, radius: 7 }));
export const STATIONS = [
  {
    id: "pharmacy",
    name: "Restore pharmacy power",
    x: -19,
    z: -15,
    label: "PHARMACY",
  },
  { id: "arcade", name: "Repair arcade relay", x: 19, z: -15, label: "ARCADE" },
  {
    id: "service",
    name: "Restart ventilation",
    x: 0,
    z: -18,
    label: "SERVICE",
  },
  {
    id: "books",
    name: "Reconnect bookstore fuse",
    x: -19,
    z: 15,
    label: "BOOKSTORE",
  },
  {
    id: "food",
    name: "Reset food court breaker",
    x: 19,
    z: 15,
    label: "FOOD COURT",
  },
];
export const POWERS = {
  travel: { name: "Shadow Travel", key: "1", cooldown: 18, duration: 5 },
  curse: { name: "Curse of Blinding", key: "2", cooldown: 24, duration: 8 },
  blackout: { name: "Lights Out", key: "3", cooldown: 45, duration: 10 },
  warp: { name: "Shadow Warp", key: "RMB", cooldown: 12 },
};
export function blocked(x, z, height = 1.75, r = 0.36) {
  return (
    Math.abs(x) > WORLD.width / 2 - r ||
    Math.abs(z) > WORLD.depth / 2 - r ||
    STATIONS.some(
      (t) => Math.abs(x - t.x) < 0.5 + r && Math.abs(z - t.z) < 0.3 + r,
    ) ||
    WALLS.some(
      (o) =>
        height > (o.clearance || 0) &&
        Math.abs(x - o.x) < o.w / 2 + r &&
        Math.abs(z - o.z) < o.d / 2 + r,
    )
  );
}
export function clearLine(a, b, height = 1.4) {
  for (const o of WALLS) {
    if (height <= (o.clearance || 0) || height > o.h) continue;
    let lo = 0,
      hi = 1;
    for (const [p, d, mn, mx] of [
      [a.x, b.x - a.x, o.x - o.w / 2, o.x + o.w / 2],
      [a.z, b.z - a.z, o.z - o.d / 2, o.z + o.d / 2],
    ]) {
      if (Math.abs(d) < 1e-8) {
        if (p < mn || p > mx) {
          hi = -1;
          break;
        }
      } else {
        let t1 = (mn - p) / d,
          t2 = (mx - p) / d;
        if (t1 > t2) [t1, t2] = [t2, t1];
        lo = Math.max(lo, t1);
        hi = Math.min(hi, t2);
      }
    }
    if (hi >= lo && hi > 0 && lo < 1) return false;
  }
  return true;
}
export const yawTo = (a, b) => Math.atan2(a.x - b.x, a.z - b.z);
export function roomLights(time, monster, blackoutUntil) {
  return LAMPS.map((l, i) => {
    const distance = monster?.alive
      ? Math.hypot(l.x - monster.x, l.z - monster.z)
      : 99;
    const forced = time < blackoutUntil;
    return {
      ...l,
      on:
        !forced &&
        distance > 2.2 &&
        (distance > 4.8 || Math.sin(time * 19 + i * 2.4) > 0.15),
      flicker: !forced && distance < 4.8 && distance > 2.2,
    };
  });
}
export function inLight(p, lights, players, time, blackoutUntil) {
  if (
    lights.some(
      (l) =>
        l.on &&
        Math.hypot(l.x - p.x, l.z - p.z) < l.radius &&
        clearLine(l, p, 2),
    )
  )
    return true;
  if (time < blackoutUntil) return false;
  return players.some(
    (q) =>
      q.role === "survivor" &&
      q.alive &&
      q.flashlight &&
      Math.hypot(q.x - p.x, q.z - p.z) < 10 &&
      Math.abs(
        Math.atan2(
          Math.sin(yawTo(q, p) - q.yaw),
          Math.cos(yawTo(q, p) - q.yaw),
        ),
      ) < 0.42 &&
      clearLine(q, p, q.crouch ? 0.8 : 1.45),
  );
}
export function warpDestination(p, lights, players, time, blackoutUntil) {
  if (inLight(p, lights, players, time, blackoutUntil)) return null;
  for (let distance = 13; distance >= 4; distance -= 0.75) {
    const target = {
      x: p.x - Math.sin(p.yaw) * distance,
      z: p.z - Math.cos(p.yaw) * distance,
    };
    if (
      !blocked(target.x, target.z, 2.65) &&
      !inLight(target, lights, players, time, blackoutUntil)
    )
      return target;
  }
  return null;
}
export function route(worldStart, target, height) {
  const step = 1,
    start = [Math.round(worldStart.x), Math.round(worldStart.z)],
    goal = [Math.round(target.x), Math.round(target.z)],
    key = (x, z) => x + "," + z,
    queue = [start],
    parents = new Map([[key(...start), null]]);
  let end;
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i];
    if (Math.hypot(p[0] - goal[0], p[1] - goal[1]) < 1.5) {
      end = p;
      break;
    }
    for (const [dx, dz] of [
      [step, 0],
      [-step, 0],
      [0, step],
      [0, -step],
    ]) {
      const n = [p[0] + dx, p[1] + dz],
        id = key(...n);
      if (!parents.has(id) && !blocked(n[0], n[1], height, 0.43)) {
        parents.set(id, p);
        queue.push(n);
      }
    }
  }
  if (!end) return null;
  const path = [];
  while (parents.get(key(...end))) {
    path.unshift({ x: end[0], z: end[1] });
    end = parents.get(key(...end));
  }
  return path;
}
