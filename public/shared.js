export const WORLD_LIMIT = 88;
export const SPEED = 7;
export const ARENA = { x: 55, z: 50, radius: 20 };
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
  [0, 57, 10, 9, 1],
].map(([x, z, w, d, style]) => ({ x, z, w, d, style }));
export function canStand(x, z) {
  if (Math.abs(x) > WORLD_LIMIT || Math.abs(z) > WORLD_LIMIT) return false;
  if (Math.hypot(x, z) < 3.3) return false; // fountain
  return !HOUSES.some(
    (h) =>
      Math.abs(x - h.x) < h.w / 2 + 0.45 && Math.abs(z - h.z) < h.d / 2 + 0.45,
  );
}
export function move(position, input, yaw, dt) {
  let x = Number(!!input.right) - Number(!!input.left),
    z = Number(!!input.backward) - Number(!!input.forward);
  const length = Math.hypot(x, z) || 1;
  x /= length;
  z /= length;
  const nx = Math.max(
    -WORLD_LIMIT,
    Math.min(
      WORLD_LIMIT,
      position.x + (x * Math.cos(yaw) + z * Math.sin(yaw)) * SPEED * dt,
    ),
  );
  const nz = Math.max(
    -WORLD_LIMIT,
    Math.min(
      WORLD_LIMIT,
      position.z + (z * Math.cos(yaw) - x * Math.sin(yaw)) * SPEED * dt,
    ),
  );
  if (canStand(nx, position.z)) position.x = nx;
  if (canStand(position.x, nz)) position.z = nz;
}
export const DEFAULT_APPEARANCE = {
  skin: "#bd8b65",
  shirt: "#678c71",
  pants: "#394a60",
  hair: "#392920",
  hairStyle: "short",
};
export const HAIR_STYLES = ["short", "long", "bald"];
export function appearance(value = {}) {
  const out = { ...DEFAULT_APPEARANCE };
  for (const key of ["skin", "shirt", "pants", "hair"])
    if (typeof value[key] === "string" && /^#[0-9a-f]{6}$/i.test(value[key]))
      out[key] = value[key];
  if (HAIR_STYLES.includes(value.hairStyle)) out.hairStyle = value.hairStyle;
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
