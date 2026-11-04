export const WIDTH = 3600,
  HEIGHT = 2400,
  RADIUS = 18,
  SPEED = 265,
  TICK = 1 / 60,
  SCALE = 1 / 60;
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
export const CREATURES = {
  wraith: {
    name: "Wraith",
    color: "#ba9cff",
    attack: "Lunge",
    ultimate: "Blackout",
    description: "Lunge forward. Blackout reduces survivor vision.",
  },
  brute: {
    name: "Brute",
    color: "#ff9879",
    attack: "Roar",
    ultimate: "Charge",
    description: "Roar slows nearby survivors. Charge gives a speed burst.",
  },
  stalker: {
    name: "Stalker",
    color: "#ff83b5",
    attack: "Shadow step",
    ultimate: "Hunt",
    description: "Step forward. Hunt reveals survivor direction.",
  },
};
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
    walls = [],
    zones = [],
    lamps = [];
  const labels = [
    "CAFETERIA",
    "REACTOR",
    "MED BAY",
    "SECURITY",
    "STORAGE",
    "ELECTRICAL",
    "ARCHIVE",
    "WORKSHOP",
    "EXIT HALL",
  ];
  const wall = (x, y, w, h, kind = 3) => walls.push({ x, y, w, h, kind });
  for (let row = 0; row < 3; row++)
    for (let col = 0; col < 3; col++) {
      const x = 130 + col * 1160,
        y = 150 + row * 740,
        w = 900,
        h = 590;
      zones.push({ x, y, w, h, label: labels[row * 3 + col], kind: "room" });
      wall(x, y, w, 20);
      wall(x, y + h - 20, 365, 20);
      wall(x + 535, y + h - 20, w - 535, 20);
      wall(x, y, 20, 215);
      wall(x, y + 375, 20, h - 375);
      wall(x + w - 20, y, 20, 215);
      wall(x + w - 20, y + 375, 20, h - 375);
      wall(x + 110 + rng() * 60, y + 110, 180, 60, 4);
      wall(x + 570, y + 100, 110, 110, 4);
      wall(x + 160, y + 400, 150, 55, 4);
      wall(x + 580, y + 400, 160, 55, 4);
      lamps.push({ x: x + 450, y: y + 300 });
    }
  const spots = [];
  for (let y = 80; y < HEIGHT - 50; y += 80)
    for (let x = 80; x < WIDTH - 50; x += 80)
      if (!solid(x, y, walls, 30)) spots.push({ x, y });
  const wanted = [
    { x: 580, y: 450 },
    { x: 2900, y: 450 },
    { x: 1740, y: 1190 },
    { x: 580, y: 1930 },
    { x: 2900, y: 1930 },
  ];
  const generators = wanted.map((p, id) => ({
    id,
    ...spots.reduce((a, b) =>
      Math.hypot(b.x - p.x, b.y - p.y) < Math.hypot(a.x - p.x, a.y - p.y)
        ? b
        : a,
    ),
    progress: 0,
  }));
  return {
    seed,
    width: WIDTH,
    height: HEIGHT,
    walls,
    zones,
    lamps,
    spots,
    generators,
    mode: "lights",
  };
}
export function solid(x, y, walls, r = RADIUS, bounds = {}) {
  if (
    x < r ||
    y < r ||
    x > (bounds.width || WIDTH) - r ||
    y > (bounds.height || HEIGHT) - r
  )
    return true;
  return walls.some((w) => {
    const cx = Math.max(w.x, Math.min(x, w.x + w.w)),
      cy = Math.max(w.y, Math.min(y, w.y + w.h));
    return (x - cx) ** 2 + (y - cy) ** 2 < r * r;
  });
}
export function lineClear(a, b, map, r = 4) {
  const d = Math.hypot(b.x - a.x, b.y - a.y),
    n = Math.ceil(d / 10);
  for (let i = 1; i <= n; i++)
    if (
      solid(
        a.x + ((b.x - a.x) * i) / n,
        a.y + ((b.y - a.y) * i) / n,
        map.walls,
        r,
        map,
      )
    )
      return false;
  return true;
}
export function move(p, dx, dy, map) {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 8));
  for (let i = 0; i < n; i++) {
    const nx = Math.max(
      RADIUS,
      Math.min((map.width || WIDTH) - RADIUS, p.x + dx / n),
    );
    if (!solid(nx, p.y, map.walls, RADIUS, map)) p.x = nx;
    const ny = Math.max(
      RADIUS,
      Math.min((map.height || HEIGHT) - RADIUS, p.y + dy / n),
    );
    if (!solid(p.x, ny, map.walls, RADIUS, map)) p.y = ny;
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
  p.crouched = !!input.crouch;
  p.flashlight = input.light !== false;
  if ((p.stamina ?? 100) <= 0) p.exhausted = true;
  if ((p.stamina ?? 100) >= 20) p.exhausted = false;
  const sprint =
    !!input.sprint &&
    !p.exhausted &&
    !p.crouched &&
    (p.stamina ?? 100) > 0 &&
    length > 0.1 &&
    !p.dead;
  p.sprinting = sprint;
  p.stamina = Math.max(
    0,
    Math.min(100, (p.stamina ?? 100) + (sprint ? -28 : 18) * dt),
  );
  const speed =
    SPEED *
    (sprint ? 1.45 : 1) *
    (p.crouched ? 0.55 : 1) *
    (p.dash > 0 ? 1.55 : 1) *
    (p.slow > 0 ? 0.55 : 1);
  if (!p.dead && !(p.transforming > 0))
    move(p, x * speed * dt, y * speed * dt, map);
  if (Number.isFinite(input.ax) && Number.isFinite(input.ay)) {
    const d = Math.hypot(input.ax, input.ay);
    if (d > 0.01) {
      p.ax = input.ax / d;
      p.ay = input.ay / d;
    }
  }
  for (const key of [
    "transforming",
    "dash",
    "slow",
    "immune",
    "cooldown",
    "attackCd",
  ])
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
    name: name || "Survivor",
    color: COLORS.includes(data.color) ? data.color : COLORS[0],
    cosmetic: COSMETICS.includes(data.cosmetic) ? data.cosmetic : "classic",
  };
}
