export const WORLD_LIMIT = 200000;
export const SPEED = 7;
export const ARENA = { x: 165, z: 0, radius: 20 };
export const SANDBOX = { x: 165, z: 90, radius: 36 };
export const CHUNK_SIZE = 64;
export const EMOTES = ["wave", "dance", "cheer", "sit", "point"];
export const PROP_TYPES = ["crate", "ball", "barrel", "plank"];
export const HOUSES = [
  [-53, -48, 10, 9, 0],
  [-32, -48, 11, 8, 1],
  [-10, -48, 9, 10, 2],
  [14, -48, 11, 8, 0],
  [38, -48, 9, 10, 1],
  [59, -48, 10, 9, 2],
  [-55, -24, 10, 8, 1],
  [-30, -24, 10, 9, 2],
  [28, -24, 11, 9, 0],
  [54, -24, 10, 8, 1],
  [-55, 2, 11, 10, 2],
  [-30, 5, 9, 9, 0],
  [29, 3, 10, 8, 1],
  [55, 1, 11, 10, 0],
  [-55, 30, 10, 9, 0],
  [-29, 31, 10, 8, 1],
  [-54, 56, 11, 9, 2],
  [-28, 57, 9, 10, 0],
  [21, 57, 10, 9, 1],
  [77, -68, 10, 9, 2],
  [77, -42, 9, 10, 0],
  [77, -15, 10, 8, 1],
  [76, 42, 10, 10, 2],
  [52, 70, 11, 8, 0],
  [-77, -70, 10, 9, 1],
  [-77, -42, 9, 10, 2],
  [-77, 10, 10, 8, 0],
  [-77, 43, 9, 9, 1],
  [40, -73, 10, 8, 2],
  [-10, -73, 11, 9, 0],
  [-40, -73, 9, 10, 1],
].map(([x, z, w, d, style]) => ({ x, z, w, d, style }));

// Shared wall geometry keeps rendering, walking and rigid-body collisions aligned.
export const VILLAGE_WALLS = [
  { x: 0, z: -91, w: 184, d: 3, h: 24 },
  { x: -91, z: 0, w: 3, d: 184, h: 24 },
  { x: -51, z: 91, w: 80, d: 3, h: 24 },
  { x: 51, z: 91, w: 80, d: 3, h: 24 },
  { x: 0, z: 91, w: 22, d: 3, h: 10, y: 19 },
  { x: 91, z: -43, w: 3, d: 96, h: 24 },
  { x: 91, z: 64, w: 3, d: 58, h: 24 },
  { x: 91, z: 17, w: 3, d: 24, h: 10, y: 19 },
];
export function houseWalls(h) {
  const thickness = 0.32,
    height = 4.1 + h.style * 0.45,
    front = (h.w - 2.6) / 2;
  return [
    { x: h.x, z: h.z - h.d / 2, w: h.w, d: thickness, h: height },
    { x: h.x - h.w / 2, z: h.z, w: thickness, d: h.d, h: height },
    { x: h.x + h.w / 2, z: h.z, w: thickness, d: h.d, h: height },
    {
      x: h.x - (h.w + 2.6) / 4,
      z: h.z + h.d / 2,
      w: front,
      d: thickness,
      h: height,
    },
    {
      x: h.x + (h.w + 2.6) / 4,
      z: h.z + h.d / 2,
      w: front,
      d: thickness,
      h: height,
    },
    {
      x: h.x,
      z: h.z + h.d / 2,
      w: 2.6,
      d: thickness,
      h: height - 2.8,
      y: 2.8 + (height - 2.8) / 2,
    },
  ];
}
export const STALLS = Array.from({ length: 6 }, (_, i) => ({
  id: "stall-" + i,
  x: i % 2 ? 10 : -11,
  z: -32 + Math.floor(i / 2) * 14,
  w: 4,
  d: 2,
  h: 1.05,
  owner: i,
  goods: ["Apple", "Pear", "Loaf", "Berry pie", "Cheese", "Honey"][i],
  price: 5 + i,
}));
export const SEATS = HOUSES.flatMap((h, i) => {
  if ([2, 3, 5].includes(i % 6)) return [];
  return [-1.4, 1.4].map((dz, n) => ({
    id: `seat-${i}-${n}`,
    x: h.x - h.w * 0.25,
    z: h.z - h.d * 0.25 + dz,
    y: 0.55,
    yaw: dz < 0 ? Math.PI : 0,
  }));
});
export const PLAY_SPOTS = [
  { id: "fountain", x: 0, z: 4.5, name: "Make a dramatic wish", kind: "wish" },
  { id: "bell", x: 7, z: 8, name: "Ring the village bell", kind: "bell" },
  { id: "dance", x: -21, z: 18, name: "Dance floor", kind: "dance" },
  { id: "spring", x: 155, z: 115, name: "Spring pad", kind: "spring" },
];
export const SOLID_WALLS = [
  ...VILLAGE_WALLS,
  ...HOUSES.flatMap(houseWalls),
  ...STALLS,
];
export function jump(p) {
  if (p.vehicle || p.ragdoll || p.sitting || p.party || p.grabbedBy)
    return false;
  const ground = terrainHeight(p.x, p.z);
  if ((p.y || ground) > ground + 0.08 || p.vy > 0) return false;
  p.y = ground + 0.02;
  p.vy = 8.4;
  return true;
}
export function vertical(p, dt) {
  const ground = terrainHeight(p.x, p.z);
  p.y = Number.isFinite(p.y) ? p.y : ground;
  if (p.y > ground + 0.001 || p.vy > 0) {
    p.vy = (p.vy || 0) - 21 * dt;
    p.y += p.vy * dt;
    if (p.y <= ground) {
      p.y = ground;
      p.vy = 0;
    }
  } else {
    p.y = ground;
    p.vy = 0;
  }
}
export function inSandbox(x, z) {
  return Math.hypot(x - SANDBOX.x, z - SANDBOX.z) < SANDBOX.radius;
}
export function canStand(x, z, radius = 0.35) {
  if (Math.abs(x) > WORLD_LIMIT || Math.abs(z) > WORLD_LIMIT) return false;
  if (Math.hypot(x, z) < 3.3 + radius) return false;
  if (
    SOLID_WALLS.some(
      (w) =>
        !(w.y && w.y - w.h / 2 > 2) &&
        Math.abs(x - w.x) < w.w / 2 + radius &&
        Math.abs(z - w.z) < w.d / 2 + radius,
    )
  )
    return false;
  const cx = Math.floor(x / CHUNK_SIZE),
    cz = Math.floor(z / CHUNK_SIZE);
  for (let i = cx - 1; i <= cx + 1; i++)
    for (let j = cz - 1; j <= cz + 1; j++)
      for (const d of cachedDecorations(i, j)) {
        if (
          Math.hypot(x - d.x, z - d.z) <
          radius + (d.type === "rock" ? 0.8 : 0.35) * d.scale
        )
          return false;
      }
  return true;
}
export function move(position, input, yaw, dt) {
  let x = Number(!!input.right) - Number(!!input.left),
    z = Number(!!input.backward) - Number(!!input.forward);
  const length = Math.hypot(x, z) || 1;
  x /= length;
  z /= length;
  const speed = input.sprint ? SPEED * 1.55 : SPEED;
  const desiredX = (x * Math.cos(yaw) + z * Math.sin(yaw)) * speed,
    desiredZ = (z * Math.cos(yaw) - x * Math.sin(yaw)) * speed;
  const alpha =
    1 - Math.exp(-(length > 0 && Math.hypot(x, z) > 0 ? 14 : 20) * dt);
  position.vx = (position.vx || 0) + (desiredX - (position.vx || 0)) * alpha;
  position.vz = (position.vz || 0) + (desiredZ - (position.vz || 0)) * alpha;
  const nx = Math.max(
    -WORLD_LIMIT,
    Math.min(WORLD_LIMIT, position.x + position.vx * dt),
  );
  const nz = Math.max(
    -WORLD_LIMIT,
    Math.min(WORLD_LIMIT, position.z + position.vz * dt),
  );
  if (canStand(nx, position.z)) position.x = nx;
  else position.vx = 0;
  if (canStand(position.x, nz)) position.z = nz;
  else position.vz = 0;
}
export function randomAt(x, z, seed = 0) {
  let h =
    Math.imul(x | 0, 374761393) ^
    Math.imul(z | 0, 668265263) ^
    Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const smooth = (t) => t * t * (3 - 2 * t);
function noise(x, z, scale, seed) {
  const xx = x / scale,
    zz = z / scale,
    i = Math.floor(xx),
    j = Math.floor(zz),
    u = smooth(xx - i),
    v = smooth(zz - j);
  const a = randomAt(i, j, seed) * (1 - u) + randomAt(i + 1, j, seed) * u,
    b = randomAt(i, j + 1, seed) * (1 - u) + randomAt(i + 1, j + 1, seed) * u;
  return a * (1 - v) + b * v;
}
export function biomeAt(x, z) {
  const n = noise(x, z, 340, 81);
  return n < 0.35 ? "desert" : n > 0.65 ? "pine" : "meadow";
}
export function terrainHeight(x, z) {
  const edge = Math.max(Math.abs(x) - 108, Math.abs(z) - 108, 0);
  const arena = Math.max(0, Math.hypot(x - ARENA.x, z - ARENA.z) - 46);
  const sandbox = Math.max(0, Math.hypot(x - SANDBOX.x, z - SANDBOX.z) - 50);
  const boss = Math.max(0, Math.hypot(x - BOSS_ARENA.x, z - BOSS_ARENA.z) - 48);
  const road = z > 85 ? Math.max(0, Math.abs(x) - 11) : 100000;
  const blend = smooth(
    Math.min(1, Math.min(edge, arena, sandbox, road, boss) / 45),
  );
  return (
    blend *
    (noise(x, z, 200, 1) * 24 +
      noise(x, z, 65, 7) * 9 +
      noise(x, z, 22, 17) * 2)
  );
}
export function chunkDecorations(cx, cz) {
  const out = [];
  for (let i = 0; i < 14; i++) {
    const x = (cx + randomAt(cx, cz, i * 3 + 9)) * CHUNK_SIZE,
      z = (cz + randomAt(cx, cz, i * 3 + 10)) * CHUNK_SIZE;
    if (
      (Math.abs(x) < 106 && Math.abs(z) < 106) ||
      Math.hypot(x - ARENA.x, z - ARENA.z) < 49 ||
      Math.hypot(x - SANDBOX.x, z - SANDBOX.z) < 52 ||
      Math.hypot(x - BOSS_ARENA.x, z - BOSS_ARENA.z) < 50 ||
      (z > 80 && Math.abs(x) < 15)
    )
      continue;
    const biome = biomeAt(x, z),
      roll = randomAt(cx, cz, i * 3 + 11);
    out.push({
      x,
      z,
      y: terrainHeight(x, z),
      type:
        biome === "desert"
          ? roll < 0.6
            ? "cactus"
            : "rock"
          : roll < 0.7
            ? biome === "pine"
              ? "pine"
              : "tree"
            : "rock",
      scale: 0.7 + roll * 1.2,
    });
  }
  return out;
}
export const DEFAULT_APPEARANCE = {
  skin: "#bd8b65",
  shirt: "#678c71",
  pants: "#394a60",
  hair: "#392920",
  hairStyle: "short",
  hat: "none",
  face: "none",
  back: "none",
  neck: "none",
};
export const HAIR_STYLES = ["short", "long", "bald"];
export function appearance(value = {}) {
  const out = { ...DEFAULT_APPEARANCE };
  for (const key of ["skin", "shirt", "pants", "hair"])
    if (typeof value[key] === "string" && /^#[0-9a-f]{6}$/i.test(value[key]))
      out[key] = value[key];
  if (HAIR_STYLES.includes(value.hairStyle)) out.hairStyle = value.hairStyle;
  for (const slot of ACCESSORY_SLOTS)
    if (
      value[slot] === "none" ||
      SHOP_ITEMS.some((item) => item.slot === slot && item.id === value[slot])
    )
      out[slot] = value[slot];
  return out;
}
const TYPES = [
  ["coin", "Coin run", "Collect gold rings in any order."],
  ["checkpoint", "Trail race", "Reach the markers in order."],
  ["survival", "Dodgeball", "Avoid the moving red orbs."],
  ["zone", "King of the hill", "Stand inside the moving green circle."],
  ["color", "Color call", "Stand on the color named on screen."],
  [
    "memory",
    "Memory path",
    "Watch the route, then visit its markers in order.",
  ],
  [
    "reaction",
    "Quick draw",
    "Press Space when GO appears. Early presses cost points.",
  ],
  ["sprint", "Shuttle sprint", "Run between the two glowing gates."],
  ["orbit", "Ring runner", "Follow the ring around the arena."],
];
const THEMES = [
  "Meadow",
  "Harbor",
  "Lantern",
  "Orchard",
  "Moon",
  "Copper",
  "Willow",
  "Dawn",
  "Rain",
  "Summer",
  "Frost",
  "Festival",
];
export const GAMES = TYPES.flatMap(([type, title, rules], i) =>
  THEMES.map((theme, j) => ({
    id: `${type}-${j + 1}`,
    type,
    title: `${theme} ${title}`,
    rules,
    variant: j,
    duration: 40 + (j % 3) * 10,
    difficulty: 1 + j / 10,
    index: i * 12 + j,
  })),
);
export const GAME_COLORS = ["#e86666", "#669ce8", "#f1ca60", "#8bcf80"];
export function gamePoint(game, index) {
  const angle = index * 2.399963 + game.variant * 0.53,
    radius = 5 + ((index * 7 + game.variant * 3) % 11);
  return {
    x: ARENA.x + Math.cos(angle) * radius,
    z: ARENA.z + Math.sin(angle) * radius,
  };
}
export function zonePoint(game, elapsed) {
  return {
    x: ARENA.x + Math.sin(elapsed * 0.25 * game.difficulty) * 11,
    z: ARENA.z + Math.cos(elapsed * 0.21 * game.difficulty) * 11,
  };
}
export function hazards(game, elapsed) {
  return Array.from({ length: 4 + Math.floor(game.variant / 3) }, (_, i) => ({
    x:
      ARENA.x +
      Math.sin(elapsed * (0.6 + i * 0.05) * game.difficulty + i * 2) * 17,
    z:
      ARENA.z +
      Math.cos(elapsed * (0.5 + i * 0.04) * game.difficulty + i * 3) * 17,
  }));
}
export function colorRound(game, elapsed) {
  const round = Math.floor(elapsed / 6);
  return {
    color: (round * 3 + game.variant) % 4,
    checking: elapsed % 6 >= 4,
    round,
  };
}
export function tileColor(x, z) {
  return (
    (((Math.floor((x - ARENA.x + 20) / 5) +
      Math.floor((z - ARENA.z + 20) / 5) * 3) %
      4) +
      4) %
    4
  );
}
export function reactionTiming(game, elapsed) {
  const round = Math.floor(elapsed / 5),
    within = elapsed % 5;
  const goAt = 1.5 + ((round * 7 + game.variant * 3) % 17) / 10;
  return { round, within, goAt, go: within >= goAt };
}
export function npcPosition(index, time) {
  // Two market lanes and a park loop. All clients use the server clock.
  const t = time * 0.16 + index * 0.8;
  if (index < 8)
    return {
      x: index % 2 ? 7 : -19,
      z: Math.sin(t) * 65,
      yaw: Math.cos(t) > 0 ? Math.PI : 0,
    };
  if (index < 16)
    return {
      x: Math.sin(t) * 68,
      z: 15 + (index % 2) * 4,
      yaw: Math.cos(t) > 0 ? -Math.PI / 2 : Math.PI / 2,
    };
  return {
    x: -54 + Math.cos(t) * 14,
    z: 56 + Math.sin(t) * 15,
    yaw: -t - Math.PI / 2,
  };
}
export const RAGDOLL_PARTS = [
  {
    name: "pelvis",
    offset: [0, 0.85, 0],
    size: [0.23, 0.16, 0.15],
    color: "pants",
  },
  {
    name: "torso",
    offset: [0, 1.23, 0],
    size: [0.27, 0.23, 0.16],
    color: "shirt",
    parent: 0,
  },
  {
    name: "head",
    offset: [0, 1.75, 0],
    size: [0.21, 0.24, 0.2],
    color: "skin",
    parent: 1,
    round: true,
  },
  {
    name: "upperArmL",
    offset: [-0.4, 1.29, 0],
    size: [0.075, 0.18, 0.08],
    color: "shirt",
    parent: 1,
  },
  {
    name: "lowerArmL",
    offset: [-0.4, 0.93, 0],
    size: [0.065, 0.18, 0.07],
    color: "skin",
    parent: 3,
  },
  {
    name: "upperArmR",
    offset: [0.4, 1.29, 0],
    size: [0.075, 0.18, 0.08],
    color: "shirt",
    parent: 1,
  },
  {
    name: "lowerArmR",
    offset: [0.4, 0.93, 0],
    size: [0.065, 0.18, 0.07],
    color: "skin",
    parent: 5,
  },
  {
    name: "thighL",
    offset: [-0.14, 0.55, 0],
    size: [0.1, 0.2, 0.1],
    color: "pants",
    parent: 0,
  },
  {
    name: "shinL",
    offset: [-0.14, 0.15, 0],
    size: [0.085, 0.2, 0.09],
    color: "pants",
    parent: 7,
  },
  {
    name: "thighR",
    offset: [0.14, 0.55, 0],
    size: [0.1, 0.2, 0.1],
    color: "pants",
    parent: 0,
  },
  {
    name: "shinR",
    offset: [0.14, 0.15, 0],
    size: [0.085, 0.2, 0.09],
    color: "pants",
    parent: 9,
  },
];

const decorationCache = new Map();
export function cachedDecorations(cx, cz) {
  const key = `${cx},${cz}`;
  if (!decorationCache.has(key)) {
    if (decorationCache.size >= 512)
      decorationCache.delete(decorationCache.keys().next().value);
    decorationCache.set(key, chunkDecorations(cx, cz));
  }
  return decorationCache.get(key);
}

export const SHOP_ITEMS = [
  {
    id: "cap",
    name: "Canvas cap",
    slot: "hat",
    price: 40,
    icon: "🧢",
    description: "A blue cap with a curved brim.",
  },
  {
    id: "crown",
    name: "Gold crown",
    slot: "hat",
    price: 150,
    icon: "👑",
    description: "A crown for the winner’s circle.",
  },
  {
    id: "halo",
    name: "Halo",
    slot: "hat",
    price: 120,
    icon: "✦",
    description: "A floating golden halo.",
  },
  {
    id: "glasses",
    name: "Sunglasses",
    slot: "face",
    price: 60,
    icon: "🕶",
    description: "Dark lenses and gold frames.",
  },
  {
    id: "backpack",
    name: "Trail pack",
    slot: "back",
    price: 90,
    icon: "🎒",
    description: "A red backpack for exploring.",
  },
  {
    id: "wings",
    name: "Paper wings",
    slot: "back",
    price: 180,
    icon: "🪽",
    description: "Folded ivory wings.",
  },
  {
    id: "scarf",
    name: "Red scarf",
    slot: "neck",
    price: 50,
    icon: "🧣",
    description: "A warm scarf with a trailing end.",
  },
  {
    id: "bowtie",
    name: "Bow tie",
    slot: "neck",
    price: 70,
    icon: "🎀",
    description: "A violet bow tie.",
  },
];
export const ACCESSORY_SLOTS = ["hat", "face", "back", "neck"];
export const GAME_PRESENTATION = {
  coin: {
    title: "Pocket Parade",
    camera: "top",
    example:
      "Sweep through the coins. Grab as many as you can before time runs out.",
    controls: "WASD / arrows — move",
    goal: "Most coins wins",
    color: "#e2b756",
  },
  checkpoint: {
    title: "Garden Dash",
    camera: "angled",
    example:
      "Follow the glowing flags in order. The next flag appears when you reach one.",
    controls: "WASD / arrows — move",
    goal: "Most checkpoints wins",
    color: "#79bcb0",
  },
  survival: {
    title: "Marble Mayhem",
    camera: "angled",
    example: "Keep away from the rolling marbles. Three hits and you are out!",
    controls: "WASD / arrows — dodge",
    goal: "Survive and avoid hits",
    color: "#df8d8d",
  },
  zone: {
    title: "Spotlight Shuffle",
    camera: "top",
    example: "Chase the spotlight and stay inside it to earn points.",
    controls: "WASD / arrows — move",
    goal: "Most time in the spotlight wins",
    color: "#a8c97d",
  },
  color: {
    title: "Color Scramble",
    camera: "top",
    example:
      "Watch the color call, then find a matching tile before the buzzer.",
    controls: "WASD / arrows — move",
    goal: "Reach the called color",
    color: "#b39acb",
  },
  memory: {
    title: "Follow That Path",
    camera: "top",
    example:
      "Remember the five numbered markers. Visit them in order after they disappear.",
    controls: "WASD / arrows — move",
    goal: "Remember the route",
    color: "#80b9d4",
  },
  reaction: {
    title: "Ready, Steady, Snap!",
    camera: "side",
    example: "Wait for GO, then press Space. Pressing early loses points.",
    controls: "Space — react",
    goal: "Fastest reactions win",
    color: "#e5b07c",
  },
  sprint: {
    title: "Back-and-Forth",
    camera: "side",
    example:
      "Race between the two gates. Every completed crossing scores a point.",
    controls: "A / D or left / right — run",
    goal: "Most crossings wins",
    color: "#9ebce0",
  },
  orbit: {
    title: "Round We Go",
    camera: "top",
    example: "Stay inside the moving ring as it travels around the arena.",
    controls: "WASD / arrows — move",
    goal: "Stay with the ring",
    color: "#b5c97d",
  },
};
export function roundPhase(round, now) {
  if (!round) return "none";
  if (round.results || now >= round.end) return "results";
  if (now >= round.start) return "play";
  return now >= round.start - 3000 ? "countdown" : "intro";
}
export function partyInput(input, type) {
  if (type === "reaction") return {};
  return {
    forward: type === "sprint" ? false : !!input.forward,
    backward: type === "sprint" ? false : !!input.backward,
    left: !!input.left,
    right: !!input.right,
  };
}
export function environmentAt(now) {
  const dayLength = 18 * 60 * 1000,
    phase = (((now % dayLength) + dayLength) % dayLength) / dayLength;
  const hour = (phase * 24 + 6) % 24,
    altitude = Math.sin(phase * Math.PI * 2),
    daylight = Math.max(0.04, Math.min(1, (altitude + 0.12) / 0.85));
  const period = 4 * 60 * 1000,
    index = Math.floor(now / period),
    cycle = ((index % 20) + 20) % 20;
  // 65% clear, 15% cloudy, 10% rain, 5% snow and 5% storms.
  const weather = [
    "clear",
    "clear",
    "clear",
    "cloudy",
    "clear",
    "rain",
    "clear",
    "clear",
    "clear",
    "snow",
    "clear",
    "clear",
    "cloudy",
    "clear",
    "clear",
    "rain",
    "clear",
    "clear",
    "cloudy",
    "storm",
  ][cycle];
  const within = (((now % period) + period) % period) / period,
    fade = Math.min(1, within / 0.08, (1 - within) / 0.08);
  return {
    hour,
    phase,
    altitude,
    daylight,
    weather,
    intensity: Math.max(0, fade),
    weatherEndsAt: (index + 1) * period,
  };
}
export const BOSS_ARENA = { x: -170, z: 90, radius: 36 };
export const BOSSES = [
  {
    id: "astral",
    name: "The Astral Warden",
    subtitle: "A shattered star held together by gravity",
    color: "#a59ce5",
    core: "#e2d4ff",
    hp: 5000,
  },
  {
    id: "forge",
    name: "Ironheart Colossus",
    subtitle: "A walking furnace with a molten heart",
    color: "#a88b72",
    core: "#ffad66",
    hp: 5800,
  },
  {
    id: "tempest",
    name: "Tempest Leviathan",
    subtitle: "A storm serpent wrapped in lightning",
    color: "#73b6bb",
    core: "#b8eff7",
    hp: 4600,
  },
];

// Shared by the relay and playback so distant speech never reaches listeners.
export const VOICE_RANGE = 32;
export function voiceGain(listener, speaker) {
  if (!listener || !speaker) return 0;
  const distance = Math.hypot(
    listener.x - speaker.x,
    (listener.y || 0) - (speaker.y || 0),
    listener.z - speaker.z,
  );
  if (!Number.isFinite(distance) || distance >= VOICE_RANGE) return 0;
  return Math.pow(1 - Math.max(0, distance - 5) / (VOICE_RANGE - 5), 2);
}
