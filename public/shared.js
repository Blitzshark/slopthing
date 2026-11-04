export const WIDTH = 2400,
  HEIGHT = 1600,
  RADIUS = 18,
  SPEED = 265,
  TICK = 1 / 60,
  ROUND_SECONDS = 90;
export const COLORS = [
  "#a9f36b",
  "#74c7ff",
  "#ff8fbb",
  "#ffd16d",
  "#ba9cff",
  "#69e4d3",
  "#ff9879",
  "#f0f2e8",
];
export const COSMETICS = ["classic", "halo", "cap", "crown", "orbit", "sprout"];
export const POWERS = {
  dash: {
    name: "Overdrive",
    icon: "»",
    color: "#a9f36b",
    description: "A burst of speed for 2 seconds.",
    duration: 2,
  },
  shield: {
    name: "Bubble",
    icon: "◈",
    color: "#74c7ff",
    description: "Block tags and pulses for 3 seconds.",
    duration: 3,
  },
  blink: {
    name: "Blink",
    icon: "↗",
    color: "#ba9cff",
    description: "Jump 240 pixels in your movement direction.",
    duration: 0,
  },
  pulse: {
    name: "Repulsor",
    icon: "◎",
    color: "#ff9879",
    description: "Push nearby players away. Break the chase.",
    duration: 0,
  },
  frost: {
    name: "Cold snap",
    icon: "✳",
    color: "#69e4d3",
    description: "Slow nearby opponents for 2.5 seconds.",
    duration: 0,
  },
  ghost: {
    name: "Phase",
    icon: "◇",
    color: "#ff8fbb",
    description: "Become untaggable for 1.8 seconds.",
    duration: 1.8,
  },
};
export const THEMES = [
  {
    name: "MIDNIGHT GARDEN",
    label: "Botanical district",
    ground: "#192b30",
    grid: "#21383a",
    path: "#304345",
    wall: "#41605c",
    edge: "#84b5a0",
    accent: "#b4ee85",
    water: "#173d4b",
    decor: "garden",
  },
  {
    name: "SUNSET BLOCK",
    label: "Rooftop playground",
    ground: "#302d3c",
    grid: "#3a3646",
    path: "#49414d",
    wall: "#755b65",
    edge: "#d1a18e",
    accent: "#ffc78d",
    water: "#293e56",
    decor: "city",
  },
  {
    name: "TIDAL STATION",
    label: "Coastal outpost",
    ground: "#192f40",
    grid: "#203c4e",
    path: "#304b5b",
    wall: "#486678",
    edge: "#91cbd4",
    accent: "#77e9e4",
    water: "#173247",
    decor: "coast",
  },
];
export function random(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function makeMap(seed) {
  const rng = random(seed),
    theme = Math.floor(rng() * THEMES.length),
    walls = [];
  // Blocks occupy cells, leaving generous connected avenues in both directions.
  for (let row = 0; row < 4; row++)
    for (let col = 0; col < 6; col++) {
      if (rng() < 0.12) continue;
      const x = 160 + col * 360 + rng() * 32,
        y = 145 + row * 340 + rng() * 25;
      const w = 155 + rng() * 55,
        h = 105 + rng() * 65;
      walls.push({
        x: Math.round(x),
        y: Math.round(y),
        w: Math.round(w),
        h: Math.round(h),
        kind: Math.floor(rng() * 3),
      });
      if (rng() < 0.5)
        walls.push({
          x: Math.round(x + w + 24),
          y: Math.round(y + 20),
          w: 40,
          h: Math.round(h - 40),
          kind: 2,
        });
    }
  const spots = [];
  for (let y = 90; y < HEIGHT - 50; y += 170)
    for (let x = 85; x < WIDTH - 50; x += 180) {
      if (!solid(x, y, walls, 36)) spots.push({ x, y });
    }
  return { seed, theme, walls, spots };
}
export function solid(x, y, walls, r = RADIUS) {
  if (x < r || y < r || x > WIDTH - r || y > HEIGHT - r) return true;
  return walls.some((w) => {
    const cx = Math.max(w.x, Math.min(x, w.x + w.w)),
      cy = Math.max(w.y, Math.min(y, w.y + w.h));
    return (x - cx) ** 2 + (y - cy) ** 2 < r * r;
  });
}
export function move(p, dx, dy, map) {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 8));
  for (let i = 0; i < steps; i++) {
    const nx = Math.max(RADIUS, Math.min(WIDTH - RADIUS, p.x + dx / steps));
    if (!solid(nx, p.y, map.walls)) p.x = nx;
    const ny = Math.max(RADIUS, Math.min(HEIGHT - RADIUS, p.y + dy / steps));
    if (!solid(p.x, ny, map.walls)) p.y = ny;
  }
}
export function simulate(p, input, dt, map) {
  let x = Number(input.x) || 0,
    y = Number(input.y) || 0;
  const length = Math.hypot(x, y);
  if (length > 1) {
    x /= length;
    y /= length;
  }
  if (length > 0.05) {
    p.fx = x / (Math.hypot(x, y) || 1);
    p.fy = y / (Math.hypot(x, y) || 1);
  }
  const speed =
    SPEED *
    (p.tagged ? 1.035 : 1) *
    (p.dash > 0 ? 1.8 : 1) *
    (p.slow > 0 ? 0.55 : 1);
  move(p, x * speed * dt, y * speed * dt, map);
  for (const key of ["dash", "shield", "ghost", "slow", "immune"])
    p[key] = Math.max(0, (p[key] || 0) - dt);
}
export function profile(data = {}) {
  const name =
    typeof data.name === "string"
      ? data.name
          .replace(/[\x00-\x1f<>]/g, "")
          .trim()
          .slice(0, 18)
      : "";
  return {
    name: name || "Runner",
    color: COLORS.includes(data.color) ? data.color : COLORS[0],
    cosmetic: COSMETICS.includes(data.cosmetic) ? data.cosmetic : "classic",
  };
}
