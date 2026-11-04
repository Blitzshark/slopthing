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
export const CLASSES = {
  guard: {
    name: "Security Guard",
    rarity: "Uncommon",
    cost: 0,
    color: "#8ed78f",
    attack: "Taser",
    description: "A ranged tether slows its target and you for 2.2 seconds.",
    cooldown: 7,
    ultimate: "Bear Traps",
    ultimateDescription:
      "Place three random bear traps. Each trap stuns an opponent for 5 seconds.",
  },
  mimic: {
    name: "Mimic",
    rarity: "Epic",
    cost: 100,
    color: "#c49bff",
    attack: "Copy Ability",
    description:
      "Tag a player to copy their normal ability. One use per successful tag.",
    cooldown: 0,
    ultimate: "Ultimate Theft",
    ultimateDescription:
      "Steal up to three players’ ultimates. Press ultimate again for each stored cast, with no cooldown.",
  },
  chronos: {
    name: "Chronomancer",
    rarity: "Legendary",
    cost: 250,
    color: "#ffd276",
    attack: "Time Anchor",
    description:
      "Place a time anchor. Use again within 6 seconds to return and refill stamina.",
    cooldown: 10,
    ultimate: "Time Fracture",
    ultimateDescription:
      "Slow nearby opponents for 4 seconds and accelerate yourself for 5 seconds.",
  },
};
export const POWERS = {
  dash: {
    name: "Speed boost",
    icon: "»",
    color: "#b4ee85",
    description: "Move faster for 2 seconds.",
  },
  shield: {
    name: "Bubble",
    icon: "◈",
    color: "#74c7ff",
    description: "Block contact tags for 3 seconds.",
  },
  blink: {
    name: "Blink",
    icon: "↗",
    color: "#ba9cff",
    description: "Move forward up to 240 pixels. Walls block travel.",
  },
  pulse: {
    name: "Repulsor",
    icon: "◎",
    color: "#ff9879",
    description: "Push nearby runners away.",
  },
  frost: {
    name: "Cold snap",
    icon: "✳",
    color: "#69e4d3",
    description: "Slow nearby runners for 2.5 seconds.",
  },
  ghost: {
    name: "Phase",
    icon: "◇",
    color: "#ff8fbb",
    description: "Become untaggable for 1.8 seconds.",
  },
};
export const CREATURES = {
  wraith: {
    name: "Wraith",
    color: "#ba9cff",
    attack: "Lunge",
    ultimate: "Blackout",
    description:
      "Lunge forward. Blackout reduces survivor vision for 6 seconds.",
  },
  brute: {
    name: "Brute",
    color: "#ff9879",
    attack: "Roar",
    ultimate: "Charge",
    description:
      "Roar slows nearby survivors. Charge grants a short speed burst.",
  },
  stalker: {
    name: "Stalker",
    color: "#ff83b5",
    attack: "Shadow step",
    ultimate: "Hunt",
    description:
      "Step toward your aim. Hunt reveals survivor positions to you for 6 seconds.",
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
export function makeMap(seed, mode = "tag") {
  const rng = random(seed),
    theme = Math.floor(rng() * THEMES.length),
    walls = [],
    zones = [],
    lamps = [];
  const wall = (x, y, w, h, kind = 1) => walls.push({ x, y, w, h, kind });
  if (mode === "tag") {
    const shift = Math.floor(rng() * 3) * 30;
    const platforms = [
      { id: "p0", x: 130, y: 1300, w: 480 },
      { id: "p1", x: 880, y: 1300, w: 550 },
      { id: "p2", x: 1720, y: 1300, w: 540 },
      { id: "p3", x: 390 + shift, y: 1120, w: 470 },
      { id: "p4", x: 1140 - shift, y: 1120, w: 470 },
      { id: "p5", x: 1850, y: 1120, w: 360 },
      { id: "p6", x: 130, y: 940, w: 480 },
      { id: "p7", x: 870, y: 940, w: 550 },
      { id: "p8", x: 1670, y: 940, w: 540 },
      { id: "p9", x: 420 + shift, y: 760, w: 530 },
      { id: "p10", x: 1250 - shift, y: 760, w: 530 },
      { id: "p11", x: 910, y: 580, w: 580 },
    ];
    wall(0, 1480, WIDTH, 120, 5);
    wall(0, 0, 24, 1480, 5);
    wall(WIDTH - 24, 0, 24, 1480, 5);
    const spots = [];
    for (const platform of [
      ...platforms,
      { id: "floor", x: 30, y: 1480, w: WIDTH - 60 },
    ])
      for (let x = platform.x + 65; x < platform.x + platform.w - 45; x += 130)
        spots.push({ x, y: platform.y - RADIUS, platformId: platform.id });
    return {
      seed,
      theme,
      walls,
      zones: [],
      lamps: [],
      spots,
      generators: [],
      platforms,
      platformer: true,
      mode,
    };
  } else if (mode === "lights") {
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
    for (let row = 0; row < 3; row++)
      for (let col = 0; col < 3; col++) {
        const x = 130 + col * 1160,
          y = 150 + row * 740,
          w = 900,
          h = 590;
        zones.push({ x, y, w, h, label: labels[row * 3 + col], kind: "room" });
        wall(x, y, w, 20, 3);
        wall(x, y + h - 20, 365, 20, 3);
        wall(x + 535, y + h - 20, w - 535, 20, 3);
        wall(x, y, 20, 215, 3);
        wall(x, y + 375, 20, h - 375, 3);
        wall(x + w - 20, y, 20, 215, 3);
        wall(x + w - 20, y + 375, 20, h - 375, 3);
        wall(x + 110 + rng() * 60, y + 110, 180, 60, 4);
        wall(x + 570, y + 100, 110, 110, 4);
        wall(x + 160, y + 400, 150, 55, 4);
        wall(x + 580, y + 400, 160, 55, 4);
        lamps.push({ x: x + 450, y: y + 300 });
      }
  } else {
    // Distinct blocks around a central plaza; doors through buildings and wide side alleys.
    for (let row = 0; row < 3; row++)
      for (let col = 0; col < 4; col++) {
        const x = 130 + col * 570,
          y = 130 + row * 480,
          w = 340 + Math.floor(rng() * 55),
          h = 265 + Math.floor(rng() * 45);
        const type = (row + col + theme) % 3;
        if (type === 0) {
          zones.push({
            x,
            y,
            w,
            h,
            label:
              theme === 0 ? "CONSERVATORY" : theme === 1 ? "MARKET" : "DEPOT",
            kind: "room",
          });
          wall(x, y, 110, 18, 3);
          wall(x + 240, y, w - 240, 18, 3);
          wall(x, y + h - 18, 110, 18, 3);
          wall(x + 240, y + h - 18, w - 240, 18, 3);
          wall(x, y, 18, h, 3);
          wall(x + w - 18, y, 18, h, 3);
          wall(x + 60, y + 80, 65, 75, 0);
          wall(x + w - 120, y + h - 120, 65, 65, 0);
        } else if (type === 1) {
          zones.push({
            x,
            y,
            w,
            h,
            label: theme === 0 ? "GARDEN" : theme === 1 ? "COURT" : "DOCK",
            kind: "plaza",
          });
          wall(x + 25, y + 25, 90, 65, 0);
          wall(x + w - 115, y + h - 90, 90, 65, 0);
          wall(x + 25, y + h - 75, 120, 24, 2);
          wall(x + w - 145, y + 50, 120, 24, 2);
        } else {
          wall(x, y, w * 0.45, h * 0.55, 1);
          wall(x + w * 0.6, y + h * 0.55, w * 0.4, h * 0.45, 1);
          wall(x + 20, y + h - 35, 90, 24, 2);
          zones.push({ x, y, w, h, label: "LOADING", kind: "yard" });
        }
        lamps.push({ x: x + w + 50, y: y + h / 2 });
      }
  }
  const width = mode === "lights" ? 3600 : WIDTH,
    height = mode === "lights" ? 2400 : HEIGHT;
  const spots = [];
  for (let y = 80; y < height - 50; y += 80)
    for (let x = 80; x < width - 50; x += 80)
      if (!solid(x, y, walls, 30, { width, height })) spots.push({ x, y });
  const wanted = [
    { x: 580, y: 450 },
    { x: 2900, y: 450 },
    { x: 1740, y: 1190 },
    { x: 580, y: 1930 },
    { x: 2900, y: 1930 },
  ];
  const generators =
    mode === "lights"
      ? wanted.map((p, i) => ({
          id: i,
          ...spots.reduce((a, b) =>
            Math.hypot(b.x - p.x, b.y - p.y) < Math.hypot(a.x - p.x, a.y - p.y)
              ? b
              : a,
          ),
          progress: 0,
        }))
      : [];
  return {
    seed,
    theme,
    walls,
    spots,
    zones,
    lamps,
    generators,
    mode,
    width,
    height,
  };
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
export function move(p, dx, dy, map) {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 8));
  for (let i = 0; i < steps; i++) {
    const nx = Math.max(
      RADIUS,
      Math.min((map.width || WIDTH) - RADIUS, p.x + dx / steps),
    );
    if (!solid(nx, p.y, map.walls, RADIUS, map)) p.x = nx;
    const ny = Math.max(
      RADIUS,
      Math.min((map.height || HEIGHT) - RADIUS, p.y + dy / steps),
    );
    if (!solid(p.x, ny, map.walls, RADIUS, map)) p.y = ny;
  }
}
export function platformStep(p, input, dt, map, speed) {
  p.vy = Number.isFinite(p.vy) ? p.vy : 0;
  const jump = !!input.jump,
    drop = !!input.drop;
  p.jumpBuffer = Math.max(0, (p.jumpBuffer || 0) - dt);
  p.coyote = Math.max(0, (p.coyote || 0) - dt);
  p.dropTime = Math.max(0, (p.dropTime || 0) - dt);
  if (p.grounded) p.coyote = 0.1;
  if (jump && !p.jumpHeld) p.jumpBuffer = 0.12;
  if (drop && !p.dropHeld && p.grounded && p.groundId !== "floor") {
    p.dropTime = 0.3;
    p.dropId = p.groundId;
    p.grounded = false;
    p.coyote = 0;
    p.jumpBuffer = 0;
    p.y += 3;
    p.vy = 100;
  }
  if (p.jumpBuffer > 0 && p.coyote > 0 && !drop) {
    p.vy = -900;
    p.grounded = false;
    p.coyote = 0;
    p.jumpBuffer = 0;
  }
  p.jumpHeld = jump;
  p.dropHeld = drop;
  let dx = Math.max(-1, Math.min(1, Number(input.x) || 0)) * speed * dt;
  const knock = (p.knockX || 0) * dt,
    beforeX = p.x;
  move(p, dx + knock, 0, map);
  if (Math.abs(p.x - beforeX) < Math.abs(dx + knock) * 0.65) {
    if (Math.abs(knock) > 1) p.wallImpact = true;
    p.knockX = 0;
  }
  p.knockX = (p.knockX || 0) * Math.exp(-5 * dt);
  p.knockY = 0;
  const beforeY = p.y;
  p.vy = Math.min(1100, p.vy + 2100 * dt);
  let nextY = p.y + p.vy * dt;
  p.grounded = false;
  if (p.vy >= 0) {
    let landing = null;
    for (const platform of [
      ...map.platforms,
      { id: "floor", x: 0, y: 1480, w: WIDTH },
    ]) {
      if (platform.id === p.dropId && p.dropTime > 0) continue;
      if (
        p.x + RADIUS * 0.65 > platform.x &&
        p.x - RADIUS * 0.65 < platform.x + platform.w &&
        beforeY + RADIUS <= platform.y + 2 &&
        nextY + RADIUS >= platform.y &&
        (!landing || platform.y < landing.y)
      )
        landing = platform;
    }
    if (landing) {
      nextY = landing.y - RADIUS;
      p.vy = 0;
      p.grounded = true;
      p.groundId = landing.id;
    }
  }
  p.y = Math.max(RADIUS, Math.min(1480 - RADIUS, nextY));
  if (p.y >= 1480 - RADIUS) {
    p.grounded = true;
    p.groundId = "floor";
    p.vy = 0;
  }
  if (p.y <= RADIUS && p.vy < 0) p.vy = 0;
}
export function simulate(p, input, dt, map) {
  let x = Number(input.x) || 0,
    y = Number(input.y) || 0;
  const length = Math.hypot(x, y);
  if (length > 1 && !map.platformer) {
    x /= length;
    y /= length;
  }
  if (length > 0.05) {
    p.fx = x / (Math.hypot(x, y) || 1);
    p.fy = y / (Math.hypot(x, y) || 1);
  }
  if ((p.stamina ?? 100) <= 0) p.exhausted = true;
  if ((p.stamina ?? 100) >= 20) p.exhausted = false;
  const slipstream = p.temporalHaste > 0 && !p.monster;
  const sprint =
    !!input.sprint &&
    !p.exhausted &&
    !slipstream &&
    (p.stamina ?? 100) > 0 &&
    length > 0.1 &&
    (!p.monster || map.mode === "lights") &&
    !p.dead &&
    !(p.stun > 0);
  p.sprinting = sprint || slipstream;
  p.stamina = Math.max(
    0,
    Math.min(100, (p.stamina ?? 100) + (sprint ? -28 : 18) * dt),
  );
  const speed =
    SPEED *
    (p.monster && map.mode !== "lights" ? 1.06 : p.tagged ? 1.07 : 1) *
    (sprint ? 1.45 : 1) *
    (p.dash > 0 ? 1.55 : 1) *
    (p.slow > 0 ? 0.55 : 1) *
    (p.tetherSlow > 0 ? 0.72 : 1);
  if (p.stun > 0) {
    x = 0;
    y = 0;
    input = { ...input, x: 0, y: 0, jump: false, drop: false };
    p.knockX = 0;
    p.knockY = 0;
  }
  if (!p.dead && map.platformer) platformStep(p, input, dt, map, speed);
  if (!p.dead && !map.platformer) move(p, x * speed * dt, y * speed * dt, map);
  if (
    !p.dead &&
    !map.platformer &&
    Math.hypot(p.knockX || 0, p.knockY || 0) > 2
  ) {
    const before = { x: p.x, y: p.y },
      dx = (p.knockX || 0) * dt,
      dy = (p.knockY || 0) * dt;
    move(p, dx, dy, map);
    if (
      Math.hypot(p.x - before.x, p.y - before.y) <
      Math.hypot(dx, dy) * 0.65
    ) {
      p.wallImpact = true;
      p.knockX = 0;
      p.knockY = 0;
    }
    p.knockX *= Math.exp(-5 * dt);
    p.knockY *= Math.exp(-5 * dt);
  }
  if (Number.isFinite(input.ax) && Number.isFinite(input.ay)) {
    const d = Math.hypot(input.ax, input.ay);
    if (d > 0.01) {
      p.ax = input.ax / d;
      p.ay = input.ay / d;
    }
  }
  for (const key of [
    "dash",
    "shield",
    "ghost",
    "slow",
    "immune",
    "tetherSlow",
    "cooldown",
    "attackCd",
    "abilityCd",
    "stun",
    "temporalHaste",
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
    name: name || "Runner",
    color: COLORS.includes(data.color) ? data.color : COLORS[0],
    cosmetic: COSMETICS.includes(data.cosmetic) ? data.cosmetic : "classic",
  };
}
