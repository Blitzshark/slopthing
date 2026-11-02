export const PROPS = ["crate", "barrel", "bush", "rock_small", "stump"];
export const ANIMALS = [
  "farm_cow",
  "farm_horse",
  "farm_llama",
  "farm_pig",
  "farm_pug",
  "farm_sheep",
  "farm_zebra",
  "farm_alpaca",
  "farm_bull",
  "farm_deer",
  "farm_donkey",
  "farm_fox",
  "farm_husky",
  "farm_shibainu",
  "farm_stag",
  "farm_whitehorse",
  "farm_wolf",
];
export const GUNS = {
  pistol: {
    label: "Pistol",
    cost: 0,
    range: 70,
    delay: 0.55,
    length: 0.29,
    type: "sidearm",
  },
  shotgun: {
    label: "Shotgun",
    cost: 120,
    range: 25,
    delay: 1.1,
    length: 0.83,
    type: "shotgun",
  },
  sniper: {
    label: "Sniper",
    cost: 220,
    range: 110,
    delay: 1.5,
    length: 1.03,
    type: "scope",
  },
  akm: {
    label: "AKM",
    cost: 160,
    range: 70,
    delay: 0.65,
    length: 0.85,
    type: "rifle",
  },
  glock: {
    label: "Glock 19",
    cost: 160,
    range: 70,
    delay: 0.65,
    length: 0.28,
    type: "sidearm",
  },
  mossberg: {
    label: "Mossberg 590A1",
    cost: 160,
    range: 70,
    delay: 0.65,
    length: 0.85,
    type: "shotgun",
  },
  m21: {
    label: "M21 EBR",
    cost: 200,
    range: 110,
    delay: 0.9,
    length: 1.0,
    type: "scope",
  },
  mdr: {
    label: "MDR",
    cost: 140,
    range: 65,
    delay: 0.9,
    length: 0.78,
    type: "rifle",
  },
  mk14: {
    label: "MK14",
    cost: 140,
    range: 65,
    delay: 0.9,
    length: 1.0,
    type: "rifle",
  },
  mpx: {
    label: "MPX",
    cost: 140,
    range: 65,
    delay: 0.9,
    length: 0.62,
    type: "rifle",
  },
  mp5: {
    label: "MP5A3",
    cost: 140,
    range: 65,
    delay: 0.9,
    length: 0.65,
    type: "rifle",
  },
  mp5sd: {
    label: "MP5SD",
    cost: 140,
    range: 65,
    delay: 0.9,
    length: 0.78,
    type: "rifle",
  },
  p226: {
    label: "P226",
    cost: 140,
    range: 65,
    delay: 0.9,
    length: 0.28,
    type: "sidearm",
  },
  p320: {
    label: "P320",
    cost: 140,
    range: 65,
    delay: 0.9,
    length: 0.28,
    type: "sidearm",
  },
  pcr: {
    label: "Precision Rifle",
    cost: 200,
    range: 110,
    delay: 0.9,
    length: 1.06,
    type: "scope",
  },
  rpg: {
    label: "RPG-26",
    cost: 300,
    range: 80,
    delay: 1.8,
    length: 0.95,
    type: "launcher",
  },
  revolver38: {
    label: ".38 Revolver",
    cost: 140,
    range: 65,
    delay: 0.9,
    length: 0.3,
    type: "sidearm",
  },
  revolver44: {
    label: ".44 Revolver",
    cost: 140,
    range: 65,
    delay: 0.9,
    length: 0.35,
    type: "sidearm",
  },
  sr1mp: {
    label: "SR1MP",
    cost: 140,
    range: 65,
    delay: 0.9,
    length: 0.28,
    type: "sidearm",
  },
  srsa1: {
    label: "SRSA1",
    cost: 200,
    range: 110,
    delay: 0.9,
    length: 1.04,
    type: "scope",
  },
  bazooka: {
    label: "Bazooka",
    cost: 360,
    range: 80,
    delay: 1.8,
    length: 1.0,
    type: "launcher",
  },
};
export const ROOM_SIZE = 8;
export const HUNTER_ROOM = { x: 0, z: 36, w: 12, d: 8, h: 3.5 };
export function random(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function makeMap(seed, mode = "props") {
  const r = random(seed),
    theme = Math.floor(r() * 3),
    walls = [
      { x: 0, z: -25, w: 52, d: 1, h: 4 },
      { x: 0, z: 25, w: 52, d: 1, h: 4 },
      { x: -25, z: 0, w: 1, d: 50, h: 4 },
      { x: 25, z: 0, w: 1, d: 50, h: 4 },
    ];
  // Three layout families, with seeded footprint/height/placement changes each round.
  if (theme === 2) {
    for (const side of [-1, 1])
      for (const z of [-15, 0, 15])
        walls.push({
          x: side * (14 + r() * 2),
          z: z + (r() - 0.5) * 2,
          w: 5 + r() * 2,
          d: 8 + r() * 3,
          h: 3 + r() * 2,
        });
    for (const side of [-1, 1])
      walls.push({ x: side * 6, z: side * 13, w: 3, d: 6, h: 1.7 });
  } else if (theme === 1) {
    for (const x of [-16, 16])
      for (const z of [-16, 16])
        walls.push({ x, z, w: 6 + r() * 2, d: 6 + r() * 2, h: 3 + r() * 2 });
    for (const z of [-9, 9])
      for (const side of [-1, 1])
        walls.push({
          x: side * (7 + r() * 2),
          z,
          w: 7 + r() * 2,
          d: 1.2,
          h: 1.8,
        });
  } else {
    for (let x = -15; x <= 15; x += 15)
      for (let z = -15; z <= 15; z += 15) {
        if (x === 0 && z === 0) continue;
        if (r() < 0.12) continue;
        walls.push({
          x: x + (r() - 0.5) * 3,
          z: z + (r() - 0.5) * 3,
          w: 5 + r() * 3,
          d: 5 + r() * 3,
          h: 3 + r() * 2,
        });
      }
  }
  // Staggered low cover, market stalls, and courtyards break up long sightlines.
  for (let row = -2; row <= 2; row++)
    for (let col = -2; col <= 2; col++) {
      const x = col * 8 + (row % 2 ? 2 : -2),
        z = row * 8 + 3;
      if (Math.hypot(x, z) < 4.2) continue;
      const w = 2.6 + r() * 1.2,
        d = 1.1 + r() * 0.5;
      if (
        walls.some(
          (b) =>
            Math.abs(b.x - x) < b.w / 2 + w / 2 + 1.1 &&
            Math.abs(b.z - z) < b.d / 2 + d / 2 + 1.1,
        )
      )
        continue;
      walls.push({
        x,
        z,
        w,
        d,
        h: 1.25 + r() * 0.3,
        type: theme === 1 ? "hedge" : "stall",
      });
    }
  walls.push({ x: -21, z: 0, w: 2.8, d: 6, h: 2.8, type: "truck" });
  const blocked = (x, z, margin = 0.7) =>
    walls.some(
      (b) =>
        Math.abs(x - b.x) < b.w / 2 + margin &&
        Math.abs(z - b.z) < b.d / 2 + margin,
    );
  const objects = [];
  for (let i = 0; i < (mode === "animals" ? 82 : 128); i++) {
    const choices = mode === "animals" ? ANIMALS : PROPS;
    const kind = choices[Math.floor(r() * choices.length)];
    const dim = dimensions(kind, 1.15);
    const radius = Math.max(0.7, Math.max(dim.w, dim.d) / 2 + 0.1);
    let x,
      z,
      n = 0;
    do {
      x = (r() - 0.5) * 45;
      z = (r() - 0.5) * 45;
    } while (
      (blocked(x, z, radius) ||
        Math.hypot(x, z) < 4 ||
        objects.some((o) => {
          const d = dimensions(o.kind, o.scale);
          return (
            Math.hypot(o.x - x, o.z - z) < radius + Math.max(d.w, d.d) / 2 + 0.1
          );
        })) &&
      n++ < 100
    );
    if (blocked(x, z, radius)) continue;
    objects.push({
      id: "o" + i,
      kind,
      x,
      z,
      yaw: r() * Math.PI * 2,
      scale: 0.85 + r() * 0.3,
      heading: r() * 6.28,
    });
  }
  return {
    seed,
    theme,
    name: ["Old Quarter", "Garden Market", "Harbor Yard"][theme],
    walls,
    objects,
    hunterRoom: HUNTER_ROOM,
    hunterSpawn: { x: 0, z: 0 },
  };
}
export function blocked(map, x, z, r = 0.35) {
  return map.walls.some(
    (b) => Math.abs(x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r,
  );
}
export function rayBox(origin, dir, box, max = Infinity) {
  let near = 0,
    far = max;
  for (const k of ["x", "y", "z"]) {
    const min = box[k] - box[{ x: "w", y: "h", z: "d" }[k]] / 2,
      maxV = box[k] + box[{ x: "w", y: "h", z: "d" }[k]] / 2;
    if (Math.abs(dir[k]) < 1e-8) {
      if (origin[k] < min || origin[k] > maxV) return Infinity;
    } else {
      let a = (min - origin[k]) / dir[k],
        b = (maxV - origin[k]) / dir[k];
      if (a > b) [a, b] = [b, a];
      near = Math.max(near, a);
      far = Math.min(far, b);
      if (near > far) return Infinity;
    }
  }
  return near;
}
export function dimensions(kind, scale = 1) {
  const a = {
    farm_cow: [0.7058, 1.4, 2.4623],
    farm_horse: [0.5267, 1.8, 2.118],
    farm_llama: [0.4551, 1.7, 1.4242],
    farm_pig: [0.54, 0.75, 1.5976],
    farm_pug: [0.272, 0.5, 0.6585],
    farm_sheep: [0.4843, 0.95, 1.2884],
    farm_zebra: [0.597, 1.65, 2.1537],
    farm_alpaca: [0.3867, 1.65, 1.3143],
    farm_bull: [0.7946, 1.45, 2.5502],
    farm_deer: [0.495, 1.45, 1.4918],
    farm_donkey: [0.4423, 1.5, 1.7861],
    farm_fox: [0.2372, 0.6, 1.26],
    farm_husky: [0.2489, 0.8, 0.9776],
    farm_shibainu: [0.2256, 0.65, 0.8765],
    farm_stag: [0.8488, 1.8, 1.619],
    farm_whitehorse: [0.5267, 1.8, 2.118],
    farm_wolf: [0.3554, 0.9, 1.7752],

    crate: [1, 1, 1],
    barrel: [0.8, 1.25, 0.8],
    bush: [1.25, 1, 1.25],
    rock_small: [1, 0.7, 1],
    stump: [1, 0.65, 1],
    bb_blob_bird: [0.7, 0.8, 0.7],
    bb_frog: [0.8, 0.5, 0.8],
    bb_crab: [0.9, 0.4, 0.9],
  }[kind] || [1, 1, 1];
  return { w: a[0] * scale, h: a[1] * scale, d: a[2] * scale };
}
export function targetBox(o) {
  const d = dimensions(o.kind, o.scale),
    c = Math.abs(Math.cos(o.yaw)),
    s = Math.abs(Math.sin(o.yaw));
  return {
    x: o.x,
    y: d.h / 2,
    z: o.z,
    w: d.w * c + d.d * s,
    h: d.h,
    d: d.w * s + d.d * c,
  };
}
const navigation = new WeakMap();
export function route(map, from, to) {
  let grid = navigation.get(map);
  if (!grid) {
    grid = Array.from(
      { length: 49 * 49 },
      (_, i) => !blocked(map, (i % 49) - 24, Math.floor(i / 49) - 24, 0.45),
    );
    navigation.set(map, grid);
  }
  const node = (p) => {
    let x = Math.max(0, Math.min(48, Math.round(p.x) + 24)),
      z = Math.max(0, Math.min(48, Math.round(p.z) + 24));
    if (grid[z * 49 + x]) return z * 49 + x;
    for (let r = 1; r < 6; r++)
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++) {
          const nx = x + dx,
            nz = z + dz;
          if (nx >= 0 && nx < 49 && nz >= 0 && nz < 49 && grid[nz * 49 + nx])
            return nz * 49 + nx;
        }
    return -1;
  };
  const start = node(from),
    end = node(to);
  if (start < 0 || end < 0) return [];
  const previous = new Int32Array(49 * 49).fill(-1),
    queue = [start];
  previous[start] = start;
  for (let head = 0; head < queue.length && previous[end] < 0; head++) {
    const i = queue[head],
      x = i % 49,
      z = Math.floor(i / 49);
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = x + dx,
        nz = z + dz,
        n = nz * 49 + nx;
      if (
        nx < 0 ||
        nx >= 49 ||
        nz < 0 ||
        nz >= 49 ||
        !grid[n] ||
        previous[n] >= 0
      )
        continue;
      previous[n] = i;
      queue.push(n);
    }
  }
  if (previous[end] < 0) return [];
  const result = [];
  for (let at = end; at !== start; at = previous[at])
    result.push({ x: (at % 49) - 24, z: Math.floor(at / 49) - 24 });
  return result.reverse();
}
