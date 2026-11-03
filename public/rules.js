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
export function blocked(
  x,
  z,
  r = 0.4,
  cover = COVER,
  bounds = { x: 10, z: 13 },
) {
  return (
    Math.abs(x) > bounds.x - r ||
    Math.abs(z) > bounds.z - r ||
    cover.some(([cx, , cz, w, , d, shape]) =>
      shape === "rock"
        ? ((x - cx) / (w / 2 + r)) ** 2 + ((z - cz) / (d / 2 + r)) ** 2 < 1
        : Math.abs(x - cx) < w / 2 + r && Math.abs(z - cz) < d / 2 + r,
    )
  );
}
export function wallDistance(origin, dir, max = 100, cover = COVER) {
  let nearest = max;
  for (const [cx, cy, cz, w, h, d, shape] of cover) {
    if (shape === "rock") {
      const ox = (origin.x - cx) / (w / 2),
        oy = (origin.y - cy - h / 2) / (h / 2),
        oz = (origin.z - cz) / (d / 2),
        dx = dir.x / (w / 2),
        dy = dir.y / (h / 2),
        dz = dir.z / (d / 2),
        a = dx * dx + dy * dy + dz * dz,
        b = 2 * (ox * dx + oy * dy + oz * dz),
        c = ox * ox + oy * oy + oz * oz - 1,
        disc = b * b - 4 * a * c;
      if (c <= 0) {
        nearest = 0;
        continue;
      }
      if (a > 0 && disc >= 0) {
        const t = (-b - Math.sqrt(disc)) / (2 * a);
        if (t >= 0 && t <= max) nearest = Math.min(nearest, t);
      }
      continue;
    }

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
export function pathStep(
  x,
  z,
  targetX,
  targetZ,
  cover = COVER,
  bounds = { x: 10, z: 13 },
) {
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
      if (!parent.has(id) && !blocked(...next, 0.5, cover, bounds)) {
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

export const SKINS = [
  {
    id: "vanguard",
    name: "Vanguard Pawn",
    color: "#588996",
    piece: "p",
    detail: "Armoured helmet, crest and shield",
  },
  {
    id: "charger",
    name: "Iron Charger",
    color: "#727f92",
    piece: "n",
    detail: "Horse armour, mane plates and reins",
  },
  {
    id: "oracle",
    name: "Astral Oracle",
    color: "#9682c6",
    piece: "b",
    detail: "Floating halo, orbiting stars and staff",
  },
  {
    id: "citadel",
    name: "Clockwork Citadel",
    color: "#997644",
    piece: "r",
    detail: "Copper turret, clock face and gears",
  },
  {
    id: "empress",
    name: "Crystal Empress",
    color: "#64b8b2",
    piece: "q",
    detail: "Crystal crown and orbiting gems",
  },
  { id: "classic", name: "Pia • Classic", color: "#e9dfc8" },
  { id: "gilded", name: "Gilded", color: "#d1a444" },
  { id: "jade", name: "Jade", color: "#419f82" },
  { id: "cobalt", name: "Cobalt", color: "#4782c4" },
  { id: "ember", name: "Ember", color: "#bd6448" },
  {
    id: "sahur",
    name: "Tung Tung Tung Sahur",
    color: "#9c6d3d",
    kingOnly: true,
  },
];
export function validSkins(raw = {}) {
  const out = {};
  for (const p of Object.keys(PIECES))
    out[p] = SKINS.some(
      (s) =>
        s.id === raw?.[p] &&
        (!s.kingOnly || p === "k") &&
        (!s.piece || s.piece === p),
    )
      ? raw[p]
      : "classic";
  return out;
}
export function createArena(index, seed) {
  const variants = [
    {
      name: "Sunken Courtyard",
      floor: 0x8b806e,
      coverColor: 0xb3a087,
      accent: 0xe6bd77,
      layout: [
        [-5, -4, 2.4, 2.5, 3],
        [5, 4, 2.4, 2.5, 3],
        [-3, 4, 2, 1.1, 2],
        [3, -4, 2, 1.1, 2],
        [0, 0, 2, 2.7, 2],
        [-7, 1, 1.5, 3.2, 1.5],
        [7, -1, 1.5, 3.2, 1.5],
      ],
    },
    {
      name: "Copper Foundry",
      floor: 0x465256,
      coverColor: 0x697b7e,
      accent: 0xe89958,
      layout: [
        [-5, 0, 2.5, 2.4, 5],
        [5, 0, 2.5, 2.4, 5],
        [0, -5, 3, 1.15, 2],
        [0, 5, 3, 1.15, 2],
        [-7, -6, 2, 2.8, 2],
        [7, 6, 2, 2.8, 2],
      ],
    },
    {
      name: "Jade Archives",
      floor: 0x364f4a,
      coverColor: 0x759386,
      accent: 0xc9ce9b,
      layout: [
        [-6, -4, 1.5, 3.3, 4],
        [0, -3, 1.5, 2.4, 4],
        [6, -2, 1.5, 3.3, 4],
        [-6, 4, 1.5, 3.3, 4],
        [0, 5, 1.5, 2.4, 2],
        [6, 5, 1.5, 3.3, 3],
      ],
    },
    {
      name: "Moonlit Terraces",
      floor: 0x43546a,
      coverColor: 0x8b9aaa,
      accent: 0xa9cbe8,
      layout: [
        [-5, -5, 4, 1.2, 2],
        [4, -4, 2, 3, 2],
        [-4, 4, 2, 3, 2],
        [5, 5, 4, 1.2, 2],
        [-2, 0, 1.4, 2.5, 1.4],
        [2, 0, 1.4, 2.5, 1.4],
        [7, 0, 1.4, 1.1, 3],
        [-7, 0, 1.4, 1.1, 3],
      ],
    },
    {
      name: "Dockyard 07",
      floor: 0x61645d,
      coverColor: 0x536b73,
      accent: 0xd5aa50,
      layout: [
        [-5, -6, 5, 2.8, 2.2],
        [5, 6, 5, 2.8, 2.2],
        [-4, 3, 2.5, 1.2, 2],
        [4, -3, 2.5, 1.2, 2],
        [0, 0, 2.3, 2.7, 3],
        [-7, -1, 1.4, 2.3, 3],
        [7, 1, 1.4, 2.3, 3],
      ],
    },
    {
      name: "Vesper / Alien Badlands",
      floor: 0x695d6c,
      coverColor: 0x6f566a,
      accent: 0x95e5db,
      layout: [
        [-5, -6, 3, 3, 3],
        [5, 6, 3, 3, 3],
        [-3, 3, 2.3, 1.25, 2.2],
        [3, -3, 2.3, 1.25, 2.2],
        [0, 0, 3, 2.8, 2.4],
        [-7, 0, 1.8, 3.8, 2.6],
        [7, 0, 1.8, 3.8, 2.6],
      ],
    },
  ];
  const theme = [4, 5, 0, 1, 2, 3][index % variants.length];
  const base = variants[theme];
  let n = seed >>> 0;
  const random = () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
  const mirror = random() < 0.5 ? -1 : 1;
  const cover = base.layout.map(([x, z, w, h, d]) => [
    x * mirror * 1.65 + (random() - 0.5) * 0.8,
    0,
    z * 1.65 + (random() - 0.5) * 0.8,
    w * 1.3,
    h * 1.1,
    d * 1.3,
  ]);
  for (const side of [-1, 1])
    for (const z of [-12, -5, 5, 12])
      cover.push([side * 13.5, 0, z, 2.3, z === 5 ? 1.15 : 2.6, 3.8]);
  if (theme === 5) for (const c of cover) c.push("rock");
  return {
    bounds: { x: 18, z: 22 },
    theme,
    id: index + "-" + seed,
    name: base.name,
    floor: base.floor,
    coverColor: base.coverColor,
    accent: base.accent,
    cover,
  };
}
