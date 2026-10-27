export const RESPAWN_DELAY = 2000;
export const VERSION = "1.0.1";
export const TEAM_COLORS = { red: "#f4876e", blue: "#74c5e9" };
export const DEFAULT_APPEARANCE = {
  skin: "#bc8d69",
  hair: "#443629",
  shirt: "#567389",
  pants: "#35404e",
};
export function appearance(value = {}) {
  return Object.fromEntries(
    Object.entries(DEFAULT_APPEARANCE).map(([k, v]) => [
      k,
      /^#[0-9a-f]{6}$/i.test(value?.[k]) ? value[k] : v,
    ]),
  );
}
export const MODES = [
  {
    id: "tdm",
    name: "Team Deathmatch",
    short: "TDM",
    goal: "Every elimination scores. First to 40 wins.",
    target: 40,
  },
  {
    id: "frontlines",
    name: "Frontlines",
    short: "FRONTLINES",
    goal: "Capture the active sector and push the front to the enemy base.",
    target: 5,
  },
  {
    id: "secure",
    name: "Secure",
    short: "SECURE",
    goal: "Capture three zones. Held zones score every second.",
    target: 180,
  },
];
export const WEAPONS = [
  {
    id: "pistol",
    name: "Pistol",
    kind: "pistol",
    type: "hitscan",
    damage: 26,
    delay: 260,
    mag: 12,
    reload: 1100,
    range: 85,
    color: "#e4c9a6",
    description: "Semi-automatic sidearm.",
  },
  {
    id: "revolver",
    name: "Revolver",
    kind: "revolver",
    type: "hitscan",
    damage: 55,
    delay: 650,
    mag: 6,
    reload: 1700,
    range: 90,
    color: "#c2d1dd",
    description: "High-damage revolver.",
  },
  {
    id: "smg",
    name: "SMG",
    kind: "rifle",
    type: "hitscan",
    damage: 12,
    delay: 85,
    mag: 30,
    reload: 1500,
    range: 65,
    spread: 0.025,
    color: "#98c5b2",
    description: "Automatic weapon with a 30-round magazine.",
  },
  {
    id: "shotgun",
    name: "Shotgun",
    kind: "shotgun",
    type: "hitscan",
    damage: 11,
    pellets: 8,
    delay: 850,
    mag: 6,
    reload: 1900,
    range: 30,
    spread: 0.1,
    color: "#c1946d",
    description: "Close-range weapon with an eight-pellet spread.",
  },
  {
    id: "rail",
    name: "Rail Rifle",
    kind: "rail",
    type: "hitscan",
    damage: 95,
    delay: 1400,
    mag: 3,
    reload: 2000,
    range: 130,
    color: "#ab9ee6",
    description: "Long-range rifle with a three-round magazine.",
  },
  {
    id: "rocket",
    name: "Rocket Launcher",
    kind: "launcher",
    type: "projectile",
    damage: 100,
    blast: 8,
    delay: 1100,
    mag: 3,
    reload: 2100,
    speed: 37,
    color: "#a1aa85",
    description: "Fires rockets that deal splash damage.",
  },
  {
    id: "egg",
    name: "Egg Launcher",
    kind: "egg",
    type: "projectile",
    damage: 180,
    blast: 32,
    delay: 3000,
    mag: 1,
    reload: 4200,
    speed: 25,
    gravity: 5,
    color: "#f6e4a6",
    description: "Large blast radius that destroys cover.",
    rare: true,
  },
  {
    id: "banana",
    name: "Banana Bazooka",
    kind: "banana",
    type: "projectile",
    damage: 65,
    blast: 6,
    delay: 1100,
    mag: 4,
    reload: 1800,
    speed: 30,
    gravity: 3,
    peels: 5,
    color: "#f5d666",
    description: "Explosive launcher that drops banana peels.",
  },
  {
    id: "note",
    name: "Death Note",
    kind: "book",
    type: "note",
    damage: 1000,
    delay: 2800,
    mag: 2,
    reload: 3300,
    range: 42,
    charge: 1800,
    color: "#343440",
    description: "Hold a target in sight for 1.8 seconds to eliminate them.",
    rare: true,
  },
  {
    id: "pan",
    name: "Frying Pan",
    kind: "pan",
    type: "melee",
    damage: 62,
    delay: 750,
    mag: 0,
    range: 3.4,
    knock: 13,
    color: "#7b8992",
    description: "Close-range melee weapon.",
  },
  {
    id: "glove",
    name: "Boxing Glove",
    kind: "glove",
    type: "melee",
    damage: 40,
    delay: 600,
    mag: 0,
    range: 5,
    knock: 22,
    color: "#ef857c",
    description: "Melee weapon with strong knockback.",
  },
  {
    id: "duck",
    name: "Duck Launcher",
    kind: "duck",
    type: "projectile",
    damage: 36,
    blast: 3,
    delay: 500,
    mag: 8,
    reload: 1400,
    speed: 32,
    bounce: 2,
    color: "#f1d56f",
    description: "Fires bouncing projectiles.",
  },
  {
    id: "snow",
    name: "Snowball Launcher",
    kind: "snow",
    type: "projectile",
    damage: 30,
    delay: 380,
    mag: 10,
    reload: 1300,
    speed: 40,
    gravity: 5,
    slow: 1300,
    color: "#d3eff8",
    description: "Slows players on impact.",
  },
  {
    id: "toast",
    name: "Toaster Launcher",
    kind: "toast",
    type: "projectile",
    damage: 24,
    delay: 190,
    mag: 16,
    reload: 1700,
    speed: 48,
    gravity: 3,
    color: "#d6a174",
    description: "Rapid-fire projectile launcher.",
  },
  {
    id: "paint",
    name: "Paintball Rifle",
    kind: "rifle",
    type: "hitscan",
    damage: 20,
    delay: 160,
    mag: 18,
    reload: 1300,
    range: 70,
    spread: 0.015,
    color: "#caa0dc",
    description: "Semi-automatic paintball rifle.",
  },
  {
    id: "gravity",
    name: "Gravity Launcher",
    kind: "gravity",
    type: "projectile",
    damage: 28,
    blast: 5,
    delay: 900,
    mag: 5,
    reload: 1900,
    speed: 35,
    knock: 24,
    color: "#83dcce",
    description: "Explosive projectiles with strong knockback.",
  },
  {
    id: "peel",
    name: "Banana Peel",
    kind: "peel",
    type: "projectile",
    damage: 0,
    delay: 450,
    mag: 8,
    reload: 1500,
    speed: 16,
    gravity: 16,
    peels: 1,
    color: "#f1d462",
    description: "Throwable peel that trips players.",
  },
  {
    id: "confetti",
    name: "Confetti Shotgun",
    kind: "confetti",
    type: "hitscan",
    damage: 8,
    pellets: 10,
    delay: 900,
    mag: 5,
    reload: 1800,
    range: 24,
    spread: 0.13,
    knock: 7,
    color: "#e8a5c3",
    description: "Close-range shotgun with a wide spread.",
  },
];
export const weaponById = (id) =>
  WEAPONS.find((w) => w.id === id) || WEAPONS[0];
export function random(seed) {
  let n = seed | 0;
  return () => {
    n ^= n << 13;
    n ^= n >>> 17;
    n ^= n << 5;
    return (n >>> 0) / 4294967296;
  };
}
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export function direction(yaw, pitch = 0) {
  return {
    x: -Math.sin(yaw) * Math.cos(pitch),
    y: Math.sin(pitch),
    z: -Math.cos(yaw) * Math.cos(pitch),
  };
}
export function boxRay(origin, dir, box, max = Infinity) {
  if (box.ramp) return rampRay(origin, dir, box, max);
  let lo = 0,
    hi = max;
  for (const [axis, half] of [
    ["x", box.w / 2],
    ["y", box.h / 2],
    ["z", box.d / 2],
  ]) {
    const center = box[axis] ?? box.h / 2,
      delta = center - origin[axis];
    if (Math.abs(dir[axis]) < 1e-8) {
      if (Math.abs(delta) > half) return Infinity;
      continue;
    }
    let a = (delta - half) / dir[axis],
      b = (delta + half) / dir[axis];
    if (a > b) [a, b] = [b, a];
    lo = Math.max(lo, a);
    hi = Math.min(hi, b);
    if (lo > hi) return Infinity;
  }
  return lo;
}
export function sphereRay(origin, dir, center, radius, max = Infinity) {
  const x = origin.x - center.x,
    y = origin.y - center.y,
    z = origin.z - center.z,
    b = x * dir.x + y * dir.y + z * dir.z,
    c = x * x + y * y + z * z - radius * radius,
    d = b * b - c;
  if (d < 0) return Infinity;
  const t = -b - Math.sqrt(d);
  return t >= 0 && t <= max ? t : Infinity;
}
export function groundAt(map, x, z, y = Infinity) {
  let floor = 0;
  for (const b of map.boxes) {
    if (
      map.destroyed?.includes(b.id) ||
      Math.abs(x - b.x) > b.w / 2 + 0.3 ||
      Math.abs(z - b.z) > b.d / 2 + 0.3
    )
      continue;
    const top = (b.y ?? b.h / 2) + b.h / 2;
    if (b.ramp) {
      const t = clamp((z - (b.z - b.d / 2)) / b.d, 0, 1);
      floor = Math.max(floor, b.h * (b.reverse ? 1 - t : t));
    } else if (top <= y + 0.35) floor = Math.max(floor, top);
  }
  return floor;
}
export function collides(map, x, y, z) {
  return map.boxes.some(
    (b) =>
      !b.ramp &&
      !map.destroyed?.includes(b.id) &&
      Math.abs(x - b.x) < b.w / 2 + 0.36 &&
      Math.abs(z - b.z) < b.d / 2 + 0.36 &&
      y < (b.y ?? b.h / 2) + b.h / 2 - 0.08 &&
      y + 1.65 > (b.y ?? b.h / 2) - b.h / 2 + 0.08,
  );
}
export function move(p, input, map, dt) {
  dt = clamp(dt, 0, 0.06);
  const now = p.now ?? Date.now(),
    stunned = now < (p.stunnedUntil || 0),
    slow = now < (p.slowUntil || 0) ? 0.6 : 1;
  let x = stunned ? 0 : Number(!!input.right) - Number(!!input.left),
    z = stunned ? 0 : Number(!!input.backward) - Number(!!input.forward),
    len = Math.hypot(x, z) || 1;
  x /= len;
  z /= len;
  const speed = (input.sprint ? 11.8 : input.crouch ? 4.5 : 8.2) * slow,
    alpha = 1 - Math.exp(-12 * dt),
    vx = (x * Math.cos(p.yaw) + z * Math.sin(p.yaw)) * speed,
    vz = (z * Math.cos(p.yaw) - x * Math.sin(p.yaw)) * speed;
  p.vx = (p.vx || 0) + (vx - (p.vx || 0)) * alpha;
  p.vz = (p.vz || 0) + (vz - (p.vz || 0)) * alpha;
  if (input.jump && p.grounded && !stunned) {
    p.vy = 8.3;
    p.grounded = false;
  }
  const nx = clamp(
      p.x + (p.vx + (p.knockX || 0)) * dt,
      -map.width / 2 + 1,
      map.width / 2 - 1,
    ),
    nz = clamp(
      p.z + (p.vz + (p.knockZ || 0)) * dt,
      -map.depth / 2 + 1,
      map.depth / 2 - 1,
    );
  if (!collides(map, nx, p.y, p.z)) p.x = nx;
  else p.vx = 0;
  if (!collides(map, p.x, p.y, nz)) p.z = nz;
  else p.vz = 0;
  p.knockX = (p.knockX || 0) * Math.exp(-3 * dt);
  p.knockZ = (p.knockZ || 0) * Math.exp(-3 * dt);
  p.vy = (p.vy || 0) - (map.gravity || 23) * dt;
  p.y += (p.vy || 0) * dt;
  const floor = groundAt(map, p.x, p.z, p.y + Math.max(0, -p.vy * dt));
  if (p.y <= floor) {
    p.y = floor;
    p.vy = 0;
    p.grounded = true;
  } else p.grounded = false;
}
export const VOICE_RANGE = 32;
export function voiceGain(a, b) {
  if (!a || !b) return 0;
  const d = Math.hypot(a.x - b.x, (a.y || 0) - (b.y || 0), a.z - b.z);
  return Number.isFinite(d) && d < 32
    ? Math.pow(1 - Math.max(0, d - 5) / 27, 2)
    : 0;
}

function rampRay(o, d, b, max) {
  const slope = (b.h / b.d) * (b.reverse ? -1 : 1),
    planes = [
      [1, 0, 0, b.x + b.w / 2],
      [-1, 0, 0, -b.x + b.w / 2],
      [0, 0, 1, b.z + b.d / 2],
      [0, 0, -1, -b.z + b.d / 2],
      [0, -1, 0, 0],
      [0, 1, -slope, b.h / 2 - slope * b.z],
    ];
  let lo = 0,
    hi = max;
  for (const [x, y, z, c] of planes) {
    const num = c - x * o.x - y * o.y - z * o.z,
      den = x * d.x + y * d.y + z * d.z;
    if (Math.abs(den) < 1e-8) {
      if (num < 0) return Infinity;
      continue;
    }
    const t = num / den;
    if (den > 0) hi = Math.min(hi, t);
    else lo = Math.max(lo, t);
    if (lo > hi) return Infinity;
  }
  return lo;
}
