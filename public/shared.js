import { BODY_DIMENSIONS } from "./appearance.js";
import { COURTYARD } from "./map-data.js";
export const WIDTH = 2400,
  HEIGHT = 1140,
  SCALE = 1 / 60,
  TICK = 1 / 60,
  RADIUS = 18,
  SPEED = 235;
export const COLORS = [
  "#b7dd7b",
  "#82bce5",
  "#e89982",
  "#e6c270",
  "#b8a1dc",
  "#80c7b8",
];
export const COSMETICS = ["classic"];
export const FORMS = {
  barrel: {
    name: "Barrel",
    radius: 23,
    height: 66,
    width: 46,
    color: "#526d7b",
  },
  crate: { name: "Crate", radius: 24, height: 27, width: 50, color: "#b68a54" },
  plant: {
    name: "Potted plant",
    radius: 21,
    height: 48,
    width: 42,
    color: "#b56d50",
  },
  chair: { name: "Chair", radius: 29, height: 48, width: 58, color: "#638a80" },
  cone: {
    name: "Traffic cone",
    radius: 18,
    height: 48,
    width: 36,
    color: "#df8547",
  },
  bin: {
    name: "Waste bin",
    radius: 23,
    height: 66,
    width: 46,
    color: "#648477",
  },
};
export const WEAPONS = {
  pistol: {
    name: "Pistol",
    rig: "p",
    damage: 38,
    rate: 0.28,
    mag: 12,
    reload: 1.5,
    pellets: 1,
    spread: 0.004,
    range: 1500,
  },
  rifle: {
    name: "Assault rifle",
    rig: "r",
    damage: 27,
    rate: 0.12,
    mag: 30,
    reload: 2.1,
    pellets: 1,
    spread: 0.012,
    range: 1800,
  },
  shotgun: {
    name: "Shotgun",
    rig: "n",
    damage: 13,
    rate: 0.9,
    mag: 6,
    reload: 2.7,
    pellets: 8,
    spread: 0.065,
    range: 750,
  },
  sniper: {
    name: "Sniper",
    rig: "b",
    damage: 85,
    rate: 1.25,
    mag: 5,
    reload: 2.6,
    pellets: 1,
    spread: 0.001,
    range: 2400,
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
export function profile(data = {}) {
  return {
    name:
      typeof data.name === "string"
        ? data.name
            .replace(/[\x00-\x1f<>]/g, "")
            .trim()
            .slice(0, 18) || "Player"
        : "Player",
    color: COLORS.includes(data.color) ? data.color : COLORS[0],
    cosmetic: "classic",
  };
}
export function makeMap(seed = 1) {
  const rng = random(seed),
    walls = COURTYARD.walls
      .filter((w) => w.kind !== "curtain")
      .map((w) => ({ ...w })),
    props = [];
  const forms = Object.keys(FORMS);
  const place = (form, x, y, rot = 0) => {
    const f = FORMS[form];
    if (solid(x, y, walls, f.radius + 8, { width: WIDTH, height: HEIGHT }))
      return;
    const id = "o" + props.length;
    props.push({ id, form, x, y, rot, scale: 1 });
    walls.push({
      x: x - f.radius,
      y: y - f.radius,
      w: f.radius * 2,
      h: f.radius * 2,
      height: f.height,
      kind: "prop",
      objectId: id,
    });
  };
  // Matching storage and seating groups in the two galleries and at either end.
  for (const y of [120, 220, 355, 485, 620, 755, 900, 1000]) {
    for (const x of [200, 450, 770, 1030, 1280, 1530, 1780, 2030, 2250]) {
      if (rng() < 0.2 && props.length > 45) continue;
      const form = forms[Math.floor(rng() * forms.length)];
      place(
        form,
        x + (rng() - 0.5) * 18,
        y + (rng() - 0.5) * 12,
        (Math.floor(rng() * 4) * Math.PI) / 2,
      );
    }
  }
  const spots = [];
  const bounds = COURTYARD.bounds;
  for (let y = 90; y < HEIGHT - 60; y += 60)
    for (let x = 90; x < WIDTH - 60; x += 60)
      if (
        x > bounds.x0 + 35 &&
        x < bounds.x1 - 35 &&
        y > bounds.y0 + 35 &&
        y < bounds.y1 - 35 &&
        !solid(x, y, walls, 34, { width: WIDTH, height: HEIGHT })
      )
        spots.push({ x, y });
  const hideSpots = spots.filter((p) =>
    props.some((o) => Math.hypot(o.x - p.x, o.y - p.y) < 145),
  );
  const desired = { x: 1200, y: 560 };
  const hunterSpawn = spots.reduce(
    (a, b) =>
      Math.hypot(b.x - desired.x, b.y - desired.y) <
      Math.hypot(a.x - desired.x, a.y - desired.y)
        ? b
        : a,
    spots[0],
  );
  return {
    seed,
    width: WIDTH,
    height: HEIGHT,
    walls,
    props,
    spots,
    hideSpots,
    hunterSpawn,
    visionWalls: COURTYARD.walls.filter((w) => w.kind === "curtain"),
    environment: "sponza",
    name: "Palace Courtyard",
    zones: [
      { x: 30, y: 30, w: 2320, h: 270, label: "SOUTH GALLERY" },
      { x: 30, y: 810, w: 2320, h: 280, label: "NORTH GALLERY" },
      { x: 30, y: 300, w: 750, h: 510, label: "WEST COURT" },
      { x: 1600, y: 300, w: 750, h: 510, label: "EAST COURT" },
    ],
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
    const a = Math.max(w.x, Math.min(x, w.x + w.w)),
      b = Math.max(w.y, Math.min(y, w.y + w.h));
    return (x - a) ** 2 + (y - b) ** 2 < r * r;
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
  const r =
    p.role === "prop"
      ? Math.max(
          12,
          (BODY_DIMENSIONS[p.bodyShape] || FORMS[p.form])?.radius *
            (p.scale || 1) || 18,
        )
      : 18;
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 7));
  for (let i = 0; i < n; i++) {
    const x = p.x + dx / n;
    if (!solid(x, p.y, map.walls, r, map)) p.x = x;
    const y = p.y + dy / n;
    if (!solid(p.x, y, map.walls, r, map)) p.y = y;
  }
}
export function simulate(p, input, dt, map) {
  let x = Number(input.x) || 0,
    y = Number(input.y) || 0,
    d = Math.hypot(x, y);
  if (d > 1) {
    x /= d;
    y /= d;
  }
  p.crouched = !!input.crouch;
  const run = input.sprint && !p.crouched && (p.stamina ?? 100) > 0 && d > 0.1;
  p.stamina = Math.max(
    0,
    Math.min(100, (p.stamina ?? 100) + (run ? -23 : 18) * dt),
  );
  if (!p.dead && !p.locked && !p.frozen)
    move(
      p,
      x * SPEED * (run ? 1.35 : p.crouched ? 0.55 : 1) * dt,
      y * SPEED * (run ? 1.35 : p.crouched ? 0.55 : 1) * dt,
      map,
    );
  if (input.jump && p.z <= 0.01 && !p.dead && !p.frozen && !p.locked)
    p.vz = 245;
  p.vz = (p.vz || 0) - 650 * dt;
  p.z = Math.max(0, (p.z || 0) + p.vz * dt);
  if (p.z <= 0) p.vz = 0;
  if (Number.isFinite(input.yaw)) p.yaw = input.yaw;
  if (Number.isFinite(input.pitch))
    p.pitch = Math.max(-1.35, Math.min(1.35, input.pitch));
}
// Ray against an axis-aligned 3D box. Used by the authoritative weapon simulation.
export function rayBox(origin, dir, box, max = 3000) {
  let near = 0,
    far = max;
  for (const axis of ["x", "y", "z"]) {
    const lo = box[axis],
      hi = lo + box[{ x: "w", y: "h", z: "d" }[axis]],
      v = dir[axis];
    if (Math.abs(v) < 1e-8) {
      if (origin[axis] < lo || origin[axis] > hi) return null;
    } else {
      let a = (lo - origin[axis]) / v,
        b = (hi - origin[axis]) / v;
      if (a > b) [a, b] = [b, a];
      near = Math.max(near, a);
      far = Math.min(far, b);
      if (near > far) return null;
    }
  }
  return near;
}
export function bodyBox(p) {
  const f = BODY_DIMENSIONS[p.bodyShape] || FORMS[p.form] || FORMS.crate,
    r = p.role === "prop" ? f.radius * (p.scale || 1) : 19,
    h = p.role === "prop" ? f.height * (p.scale || 1) : p.crouched ? 76 : 108;
  return { x: p.x - r, y: p.z || 0, z: p.y - r, w: r * 2, h, d: r * 2 };
}

export function visionClear(a, b, map, r = 4) {
  return lineClear(
    a,
    b,
    { ...map, walls: [...map.walls, ...(map.visionWalls || [])] },
    r,
  );
}
