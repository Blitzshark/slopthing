export const W = 3400,
  H = 2400,
  CX = W / 2,
  CY = H / 2,
  BASE_RADIUS = 1030,
  PLAYER_RADIUS = 27,
  TICK = 1 / 60;
export const MOVE_SPEED = 330,
  MINE_COOLDOWN = 0.32,
  MINE_RECHARGE = 4,
  MAX_CHARGES = 3,
  MAX_MINES = 4;
export const COLORS = [
  "#efac76",
  "#76c7dc",
  "#bd98e2",
  "#9fd0a0",
  "#e58b9d",
  "#e2ca83",
  "#82a3e4",
  "#b3c5c6",
];
export const DEFAULT_BINDS = {
  up: "KeyW",
  left: "KeyA",
  down: "KeyS",
  right: "KeyD",
  mine: "Space",
  altMine: "KeyE",
};
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export const usernameKey = (s) => cleanName(s).toLowerCase();
export const cleanName = (s) =>
  typeof s === "string"
    ? s
        .replace(/[<>\x00-\x1f]/g, "")
        .trim()
        .replace(/\s+/g, " ")
        .slice(0, 18)
    : "";
export const cleanColor = (s) =>
  typeof s === "string" && /^#[0-9a-f]{6}$/i.test(s) ? s : COLORS[0];
export function randomSource(seed) {
  let n = seed >>> 0;
  return () => {
    n += 0x6d2b79f5;
    let t = n;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rock = (x, y, r = 65) => ({ shape: "circle", x: CX + x, y: CY + y, r });
const wall = (x, y, w, h) => ({ shape: "box", x: CX + x, y: CY + y, w, h });
export const MAPS = [
  {
    name: "Volcanic Forge",
    background: "#191b21",
    floor: "#363137",
    accent: "#d18c61",
    hazards: [],
    obstacles: [
      rock(-590, -240, 92),
      rock(590, 240, 92),
      wall(-240, 460, 180, 76),
      wall(240, -460, 180, 76),
    ],
  },
  {
    name: "Frozen Reservoir",
    background: "#121d29",
    floor: "#304151",
    accent: "#8cbcd0",
    hazards: [],
    obstacles: [
      rock(-510, 280, 78),
      rock(510, -280, 78),
      rock(-270, -440, 56),
      rock(270, 440, 56),
    ],
  },
  {
    name: "Power Station",
    background: "#171b2a",
    floor: "#303649",
    accent: "#b3a6cf",
    hazards: [],
    obstacles: [
      wall(-490, 0, 95, 250),
      wall(490, 0, 95, 250),
      wall(0, -430, 250, 95),
      wall(0, 430, 250, 95),
    ],
  },
  {
    name: "Rift Ruins",
    background: "#181923",
    floor: "#343240",
    accent: "#bc8bb9",
    hazards: [],
    obstacles: [
      rock(0, 0, 86),
      rock(-490, -260, 58),
      rock(490, 260, 58),
      wall(-200, 510, 150, 65),
      wall(200, -510, 150, 65),
    ],
  },
  {
    name: "Overgrown Conservatory",
    background: "#14241c",
    floor: "#304239",
    accent: "#a6cf83",
    hazards: [],
    obstacles: [
      wall(-440, -260, 220, 90),
      wall(440, 260, 220, 90),
      rock(-260, 410, 62),
      rock(260, -410, 62),
    ],
  },
  {
    name: "Siege Foundry",
    background: "#24201a",
    floor: "#454039",
    accent: "#d6b581",
    hazards: [],
    obstacles: [
      wall(-400, -300, 150, 120),
      wall(400, 300, 150, 120),
      wall(-400, 300, 150, 120),
      wall(400, -300, 150, 120),
    ],
  },
  {
    name: "Sunken Causeway",
    background: "#122d34",
    floor: "#34545c",
    accent: "#7fd6cf",
    hazards: [],
    obstacles: [
      rock(-540, 0, 70),
      rock(540, 0, 70),
      wall(0, -420, 220, 85),
      wall(0, 420, 220, 85),
    ],
  },
  {
    name: "Buried Observatory",
    background: "#302a20",
    floor: "#5c5141",
    accent: "#e2ca92",
    hazards: [],
    obstacles: [
      rock(-470, -300, 68),
      rock(470, 300, 68),
      rock(-470, 300, 68),
      rock(470, -300, 68),
    ],
  },
];
export function cleanCommand(v) {
  if (!v || !Number.isSafeInteger(v.s) || v.s < 1) return null;
  let x = Number.isFinite(v.x) ? clamp(v.x, -1, 1) : 0,
    y = Number.isFinite(v.y) ? clamp(v.y, -1, 1) : 0;
  const d = Math.hypot(x, y);
  if (d > 1) {
    x /= d;
    y /= d;
  }
  return { s: v.s, x, y, m: v.m === true };
}
export function obstructs(x, y, r, map) {
  return map.obstacles.some((o) =>
    o.shape === "circle"
      ? Math.hypot(x - o.x, y - o.y) < r + o.r
      : Math.abs(x - o.x) < o.w / 2 + r && Math.abs(y - o.y) < o.h / 2 + r,
  );
}
export function collideWorld(p, map) {
  for (const o of map.obstacles) {
    let dx, dy, depth;
    if (o.shape === "circle") {
      dx = p.x - o.x;
      dy = p.y - o.y;
      const d = Math.hypot(dx, dy) || 1;
      depth = PLAYER_RADIUS + o.r - d;
      if (depth <= 0) continue;
      dx /= d;
      dy /= d;
    } else {
      const x = clamp(p.x, o.x - o.w / 2, o.x + o.w / 2),
        y = clamp(p.y, o.y - o.h / 2, o.y + o.h / 2);
      dx = p.x - x;
      dy = p.y - y;
      const d = Math.hypot(dx, dy);
      if (d >= PLAYER_RADIUS) continue;
      if (d > 0.001) {
        depth = PLAYER_RADIUS - d;
        dx /= d;
        dy /= d;
      } else {
        const ex = o.w / 2 - Math.abs(p.x - o.x),
          ey = o.h / 2 - Math.abs(p.y - o.y);
        if (ex < ey) {
          dx = p.x < o.x ? -1 : 1;
          dy = 0;
          depth = ex + PLAYER_RADIUS;
        } else {
          dx = 0;
          dy = p.y < o.y ? -1 : 1;
          depth = ey + PLAYER_RADIUS;
        }
      }
    }
    p.x += dx * (depth + 0.05);
    p.y += dy * (depth + 0.05);
    const knock = p.kx * dx + p.ky * dy;
    if (knock < 0) {
      p.kx -= dx * knock * 1.45;
      p.ky -= dy * knock * 1.45;
    }
    const motor = p.mx * dx + p.my * dy;
    if (motor < 0) {
      p.mx -= dx * motor;
      p.my -= dy * motor;
    }
  }
}
export function integrate(p, command, dt, map) {
  const steering = Math.hypot(p.kx, p.ky) > 400 ? 0.32 : 1,
    blend = 1 - Math.exp(-17 * steering * dt);
  p.mx += (command.x * MOVE_SPEED - p.mx) * blend;
  p.my += (command.y * MOVE_SPEED - p.my) * blend;
  const damping = Math.exp(-1.55 * dt);
  p.kx *= damping;
  p.ky *= damping;
  if (Math.hypot(command.x, command.y) > 0.1) {
    p.hx = command.x;
    p.hy = command.y;
  }
  p.x += (p.mx + p.kx) * dt;
  p.y += (p.my + p.ky) * dt;
  collideWorld(p, map);
}
