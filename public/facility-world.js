export const VERSION = "13.1.0";
export const COLORS = ["#8bada6", "#b89778", "#8691af", "#b495a1"];
export const ROOMS = [
  { name: "ARCHIVE", x: -15, z: -13 },
  { name: "INFIRMARY", x: -15, z: 0 },
  { name: "DORMITORY", x: -15, z: 13 },
  { name: "OBSERVATION", x: 15, z: -13 },
  { name: "SECURITY", x: 15, z: 0 },
  { name: "QUARANTINE", x: 15, z: 13 },
  { name: "STORAGE", x: -30, z: -25 },
  { name: "BIOLOGY", x: 30, z: -25 },
  { name: "ISOLATION", x: 30, z: 25 },
  { name: "MAINTENANCE", x: -30, z: 25 },
];
export function facility() {
  const walls = [
    { x: -36, z: 0, w: 0.6, d: 64, h: 3.6 },
    { x: 36, z: 0, w: 0.6, d: 64, h: 3.6 },
    { x: 0, z: -32, w: 72, d: 0.6, h: 3.6 },
    { x: -19, z: 32, w: 34, d: 0.6, h: 3.6 },
    { x: 19, z: 32, w: 34, d: 0.6, h: 3.6 },
  ];
  for (const x of [-24, 24])
    for (const [a, b] of [
      [-20, -14],
      [-10, -2],
      [2, 10],
      [14, 20],
    ])
      walls.push({ x, z: (a + b) / 2, w: 0.4, d: b - a, h: 3.6 });
  for (const z of [-20, 20])
    for (const [a, b] of [
      [-24, -18],
      [-14, -2],
      [2, 14],
      [18, 24],
    ])
      walls.push({ x: (a + b) / 2, z, w: b - a, d: 0.4, h: 3.6 });
  for (const x of [-18, 18])
    for (const side of [-1, 1])
      for (const [a, b] of [
        [20, 23],
        [27, 32],
      ])
        walls.push({ x, z: (side * (a + b)) / 2, w: 0.4, d: b - a, h: 3.6 });
  for (const z of [-7, 7])
    for (const side of [-1, 1])
      for (const [a, b] of [
        [24, 28],
        [32, 36],
      ])
        walls.push({ x: (side * (a + b)) / 2, z, w: b - a, d: 0.4, h: 3.6 });
  for (const x of [-7, 7])
    for (const [a, b] of [
      [-20, -14],
      [-10, -2],
      [2, 10],
      [14, 20],
    ])
      walls.push({ x, z: (a + b) / 2, w: 0.4, d: b - a, h: 3.6 });
  for (const z of [-7, 7]) {
    for (const [a, b] of [
      [-24, -18],
      [-14, -7],
      [7, 14],
      [18, 24],
    ])
      walls.push({ x: (a + b) / 2, z, w: b - a, d: 0.4, h: 3.6 });
    for (const side of [-1, 1])
      walls.push({ x: side * 4.7, z, w: 4.2, d: 0.4, h: 3.6 });
  }
  const furniture = [];
  const add = (x, z, w, d, h, type) => {
    const b = { x, z, w, d, h, type };
    walls.push(b);
    furniture.push(b);
  };
  // Storage racks, infirmary beds, laboratory benches, dorm bunks, security consoles.
  for (const z of [-17, -13, -9]) add(-22, z, 1.4, 2.1, 2.3, "shelf");
  for (const z of [-4, 0, 4]) {
    add(-20, z, 2.5, 1.4, 0.8, "bed");
    add(-10, z, 2.5, 1.4, 0.8, "bed");
  }
  for (const x of [-21, -17, -10]) add(x, 16, 2.2, 1.5, 1.5, "bunk");
  for (const z of [-17, -12, -9]) add(21, z, 1.3, 2.2, 1.1, "lab");
  add(14, -18, 5, 1.2, 1.1, "lab");
  add(21, 0, 1.3, 8, 1.3, "console");
  add(13, 4, 4, 1.2, 1.1, "console");
  add(21, 13, 1.2, 8, 1.5, "shelf");
  add(13, 17, 5, 1.2, 1.1, "lab");
  add(-3, 3, 4, 1.1, 1.1, "reception");
  for (const z of [-29, -24]) {
    add(-34, z, 1.1, 2.4, 2.3, "shelf");
    add(34, z, 1.1, 2.4, 1.1, "lab");
  }
  add(-29, -30, 5, 1.1, 2.3, "shelf");
  add(29, -30, 5, 1.1, 1.1, "lab");
  for (const z of [23, 28]) {
    add(34, z, 1.1, 2.2, 1.1, "lab");
    add(-34, z, 1.1, 2.2, 1.8, "shelf");
  }
  add(0, -29, 4, 1.1, 1.1, "console");
  add(-10, 29, 5, 1.1, 1.1, "lab");
  add(10, 29, 5, 1.1, 1.1, "lab");
  const lockers = [
    [-22, -5.7, Math.PI / 2],
    [-22, 5.7, Math.PI / 2],
    [-22, 11, Math.PI / 2],
    [-11, 18.8, Math.PI],
    [22, -5.8, -Math.PI / 2],
    [22, 5.8, -Math.PI / 2],
    [9, 14, Math.PI / 2],
    [9, -18, 0],
    [-34, -18, Math.PI / 2],
    [34, -18, -Math.PI / 2],
    [-34, 18, Math.PI / 2],
    [34, 18, -Math.PI / 2],
  ].map(([x, z, yaw], i) => ({
    id: "locker" + i,
    x,
    z,
    yaw,
    w: 0.78,
    d: 0.72,
    h: 2.2,
  }));
  for (const l of lockers) walls.push({ ...l, type: "locker" });
  const doors = [];
  for (const x of [-7, 7])
    for (const z of [-12, 0, 12]) doors.push({ x, z, yaw: Math.PI / 2 });
  for (const z of [-7, 7])
    for (const x of [-16, 0, 16]) doors.push({ x, z, yaw: 0 });
  for (const x of [-24, 24])
    for (const z of [-12, 0, 12]) doors.push({ x, z, yaw: Math.PI / 2 });
  for (const z of [-20, 20])
    for (const x of [-16, 0, 16]) doors.push({ x, z, yaw: 0 });
  const lights = [
    [-2, -15],
    [2, -5],
    [-2, 5],
    [2, 15],
    ...ROOMS.map((r) => [r.x, r.z]),
    ...[-30, 30].flatMap((x) => [-18, -6, 6, 18].map((z) => [x, z])),
    ...[-26, 26].flatMap((z) => [-12, 0, 12].map((x) => [x, z])),
  ].map(([x, z], i) => ({ x, z, id: i }));
  return {
    name: "Harrow Research Complex",
    bounds: { x: 36, z: 32 },
    walls,
    furniture,
    lockers,
    doors,
    lights,
    rooms: ROOMS,
    power: { x: -18, z: 1 },
    exit: { x: 0, z: 30.4 },
    fuseSpawns: [
      { x: -29, z: -26 },
      { x: 29, z: -26 },
      { x: 29, z: 26 },
    ],
    waitingSpawns: [-4, -2, 0, 2, 4].map((x) => ({ x, z: 16 })),
    survivorSpawns: [
      { x: -2, z: 15 },
      { x: 2, z: 15 },
      { x: -2, z: 12 },
      { x: 2, z: 12 },
    ],
    monsterSpawn: { x: 0, z: -26 },
  };
}
export function blocked(map, x, z, r = 0.32) {
  return (
    Math.abs(x) > map.bounds.x - 0.6 ||
    z < -map.bounds.z + 0.6 ||
    z > map.bounds.z - 0.6 ||
    map.walls.some(
      (b) => Math.abs(x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r,
    )
  );
}
export function rayBox(o, d, b, max = Infinity) {
  let near = 0,
    far = max;
  for (const k of ["x", "y", "z"]) {
    const half = b[{ x: "w", y: "h", z: "d" }[k]] / 2,
      min = b[k] - half,
      high = b[k] + half;
    if (Math.abs(d[k]) < 1e-8) {
      if (o[k] < min || o[k] > high) return Infinity;
    } else {
      let a = (min - o[k]) / d[k],
        c = (high - o[k]) / d[k];
      if (a > c) [a, c] = [c, a];
      near = Math.max(near, a);
      far = Math.min(far, c);
      if (near > far) return Infinity;
    }
  }
  return near;
}
export function visible(map, a, b) {
  const dy = (b.crouch ? 0.9 : 1.35) - (a.crouch ? 0.9 : 1.35),
    dx = b.x - a.x,
    dz = b.z - a.z,
    length = Math.hypot(dx, dy, dz);
  if (length < 0.01) return true;
  return !map.walls.some(
    (w) =>
      rayBox(
        { x: a.x, y: a.crouch ? 0.9 : 1.35, z: a.z },
        { x: dx / length, y: dy / length, z: dz / length },
        { ...w, y: w.h / 2 },
        length - 0.1,
      ) <
      length - 0.1,
  );
}
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function front(l, offset = 1) {
  return {
    x: l.x + Math.sin(l.yaw) * offset,
    z: l.z + Math.cos(l.yaw) * offset,
  };
}
const caches = new WeakMap();
export function route(map, from, to) {
  const bx = map.bounds.x,
    bz = map.bounds.z,
    w = bx * 2 + 1,
    h = bz * 2 + 1;
  let grid = caches.get(map);
  if (!grid) {
    grid = Array.from(
      { length: w * h },
      (_, i) => !blocked(map, (i % w) - bx, Math.floor(i / w) - bz, 0.42),
    );
    caches.set(map, grid);
  }
  const node = (p) => {
    const x = Math.max(0, Math.min(w - 1, Math.round(p.x) + bx)),
      z = Math.max(0, Math.min(h - 1, Math.round(p.z) + bz));
    for (let r = 0; r < 5; r++)
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++) {
          const nx = x + dx,
            nz = z + dz;
          if (nx >= 0 && nx < w && nz >= 0 && nz < h && grid[nz * w + nx])
            return nz * w + nx;
        }
    return -1;
  };
  const start = node(from),
    end = node(to);
  if (start < 0 || end < 0) return [];
  const prev = new Int32Array(w * h).fill(-1),
    q = [start];
  prev[start] = start;
  for (let head = 0; head < q.length && prev[end] < 0; head++) {
    const i = q[head],
      x = i % w,
      z = Math.floor(i / w);
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = x + dx,
        nz = z + dz,
        n = nz * w + nx;
      if (nx < 0 || nx >= w || nz < 0 || nz >= h || !grid[n] || prev[n] >= 0)
        continue;
      prev[n] = i;
      q.push(n);
    }
  }
  if (prev[end] < 0) return [];
  const out = [];
  for (let n = end; n !== start; n = prev[n])
    out.push({ x: (n % w) - bx, z: Math.floor(n / w) - bz });
  return out.reverse();
}
