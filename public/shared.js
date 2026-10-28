export const RESPAWN_DELAY = 2000;
export const VERSION = "1.6.0";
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
export function combatAppearance(player, observerTeam) {
  const look = appearance(player.appearance);
  const enemy = !!observerTeam && player.team !== observerTeam;
  return {
    ...look,
    shirt: enemy ? "#a34b43" : look.shirt,
    pants: enemy ? "#49393b" : look.pants,
    vest: enemy ? "#703c39" : "#3c515d",
    accent: enemy ? "#ff6555" : "#7ac9eb",
    enemy,
  };
}
export const MODES = [
  {
    id: "classic",
    name: "Classic",
    short: "CLASSIC",
    goal: "One life per round. Eliminate the other team. Spectate teammates after death.",
    target: 1,
  },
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
    id: "revolver",
    name: "Revolver",
    kind: "revolver",
    type: "hitscan",
    damage: 42,
    delay: 380,
    mag: 6,
    reload: 1900,
    range: 100,
    color: "#9ba6ad",
    special: "Fan Fire",
    specialCooldown: 8000,
    ultimate: "Deadeye",
    description:
      "Six-shot revolver. Fan Fire rapidly empties the loaded cylinder.",
  },
  {
    id: "rpg",
    name: "RPG",
    kind: "rpg",
    type: "projectile",
    damage: 100,
    blast: 8,
    delay: 1100,
    mag: 1,
    reload: 2600,
    range: 100,
    speed: 26,
    color: "#8b9877",
    special: "Rocket Ride",
    specialCooldown: 7000,
    ultimate: "Homing Strike",
    description:
      "Explosive launcher. Its blast propels you without dealing self-damage.",
  },
  {
    id: "marksman",
    name: "Marksman Revolver",
    kind: "marksman",
    type: "hitscan",
    damage: 34,
    delay: 400,
    mag: 6,
    reload: 1800,
    range: 100,
    color: "#70b5a5",
    special: "Coin Toss",
    specialCooldown: 3000,
    ultimate: "Coin Storm",
    description:
      "Shots automatically hit your thrown coin for three seconds, then ricochet toward a visible enemy.",
  },
  {
    id: "sniper",
    name: "Sniper",
    kind: "sniper",
    type: "hitscan",
    damage: 90,
    delay: 1300,
    mag: 5,
    reload: 2500,
    range: 160,
    color: "#899b98",
    special: "Focus",
    specialCooldown: 10000,
    ultimate: "Overwatch",
    description:
      "Scoped bolt-action rifle. Focus steadies aim. Overwatch grants three empowered shots for eight seconds, with faster bolt cycling.",
  },
  {
    id: "smg",
    name: "SMG",
    kind: "smg",
    type: "hitscan",
    damage: 14,
    delay: 95,
    mag: 30,
    reload: 1800,
    range: 65,
    color: "#819a9a",
    special: "Quick Reload",
    specialCooldown: 12000,
    ultimate: "Overdrive",
    description:
      "Automatic submachine gun. Quick Reload replaces the magazine; Overdrive increases fire rate for six seconds.",
  },
  {
    id: "shotgun",
    name: "Shotgun",
    kind: "shotgun",
    type: "hitscan",
    damage: 12,
    pellets: 8,
    delay: 900,
    mag: 6,
    reload: 2600,
    range: 35,
    color: "#9f8d74",
    special: "Slug Round",
    specialCooldown: 8000,
    ultimate: "Breach Shell",
    description:
      "Pump-action shotgun. Slug Round primes a precise 90-damage shot; Breach Shell primes an explosive impact.",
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
export function collides(map, x, y, z, height = 1.65) {
  return map.boxes.some(
    (b) =>
      !b.ramp &&
      !map.destroyed?.includes(b.id) &&
      Math.abs(x - b.x) < b.w / 2 + 0.36 &&
      Math.abs(z - b.z) < b.d / 2 + 0.36 &&
      y < (b.y ?? b.h / 2) + b.h / 2 - 0.08 &&
      y + height > (b.y ?? b.h / 2) - b.h / 2 + 0.08,
  );
}
export function move(p, input, map, dt) {
  dt = clamp(dt, 0, 0.06);
  const now = p.now ?? Date.now(),
    stunned = now < (p.stunnedUntil || 0),
    slow = now < (p.slowUntil || 0) ? 0.6 : 1;
  let x = stunned ? 0 : Number(!!input.right) - Number(!!input.left),
    z = stunned ? 0 : Number(!!input.backward) - Number(!!input.forward);
  const magnitude = Math.hypot(x, z);
  x /= magnitude || 1;
  z /= magnitude || 1;
  p.stamina = Number.isFinite(p.stamina) ? p.stamina : 100;
  const crouchPressed = !!input.crouch && !p.wasCrouch,
    jumpPressed = !!input.jump && !p.wasJump;
  p.wasCrouch = !!input.crouch;
  p.wasJump = !!input.jump;
  if (jumpPressed) p.jumpBufferedUntil = now + 120;
  if (p.grounded) p.coyoteUntil = now + 100;
  const wasSliding = p.grounded && now < (p.slideUntil || 0);
  if (crouchPressed && wasSliding) p.slideUntil = 0;
  else if (
    crouchPressed &&
    input.sprint &&
    p.grounded &&
    Math.hypot(p.vx || 0, p.vz || 0) > 4.5 &&
    p.stamina >= 20 &&
    now >= (p.nextSlideAt || 0)
  ) {
    p.slideUntil = now + 800;
    p.nextSlideAt = now + 1050;
    p.slideSpeed = Math.max(7.2, Math.hypot(p.vx || 0, p.vz || 0));
    p.slideYaw = p.yaw;
    p.stamina -= 20;
    p.staminaAt = now;
  }
  p.sliding = now < (p.slideUntil || 0) && p.grounded;
  const canStand = !collides(map, p.x, p.y, p.z, 1.65);
  p.crouching = !!input.crouch || p.sliding || (!canStand && !!p.crouching);
  p.sprinting =
    !!input.sprint &&
    !p.crouching &&
    !input.aim &&
    magnitude > 0 &&
    p.stamina > 0 &&
    !p.exhausted &&
    p.grounded;
  if (p.sprinting) {
    p.stamina = Math.max(0, p.stamina - 16 * dt);
    p.staminaAt = now;
    if (!p.stamina) p.exhausted = true;
  } else if (now - (p.staminaAt || 0) > 900)
    p.stamina = Math.min(100, p.stamina + 24 * dt);
  if (p.stamina > 25) p.exhausted = false;
  const speed =
    (p.sprinting ? 9 : p.crouching ? 2.8 : 5.8) *
    (input.aim ? 0.72 : 1) *
    slow *
    (p.bot ? 0.8 : 1);
  const worldX = x * Math.cos(p.yaw) + z * Math.sin(p.yaw),
    worldZ = z * Math.cos(p.yaw) - x * Math.sin(p.yaw);
  if (p.sliding) {
    const progress = 1 - clamp(((p.slideUntil || now) - now) / 800, 0, 1),
      u = progress < 0.15 ? progress / 0.15 : (progress - 0.15) / 0.85,
      ease = u * u * (3 - 2 * u);
    const amount =
      progress < 0.15
        ? p.slideSpeed + (10.8 - p.slideSpeed) * ease
        : 10.8 + (6.4 - 10.8) * ease;
    p.vx = -Math.sin(p.slideYaw) * amount;
    p.vz = -Math.cos(p.slideYaw) * amount;
  } else if (!p.grounded) {
    if (magnitude) {
      const airSpeed =
          clamp(Math.hypot(p.vx || 0, p.vz || 0), 5.8, 10.8) * slow,
        alpha = 1 - Math.exp(-7.5 * dt);
      p.vx = (p.vx || 0) + (worldX * airSpeed - (p.vx || 0)) * alpha;
      p.vz = (p.vz || 0) + (worldZ * airSpeed - (p.vz || 0)) * alpha;
    } else {
      p.vx = (p.vx || 0) * Math.exp(-0.2 * dt);
      p.vz = (p.vz || 0) * Math.exp(-0.2 * dt);
    }
  } else {
    const alpha =
      1 -
      Math.exp(
        -(magnitude ? (p.sprinting ? 14 : p.crouching ? 18 : 25) : 32) * dt,
      );
    p.vx = (p.vx || 0) + (worldX * speed - (p.vx || 0)) * alpha;
    p.vz = (p.vz || 0) + (worldZ * speed - (p.vz || 0)) * alpha;
  }
  if (
    p.jumpBufferedUntil > 0 &&
    now <= p.jumpBufferedUntil &&
    (p.grounded || now <= (p.coyoteUntil || 0)) &&
    !stunned &&
    canStand
  ) {
    p.vy = 8.3;
    p.grounded = false;
    p.slideUntil = 0;
    p.sliding = false;
    p.crouching = false;
    p.sprinting = false;
    p.jumpBufferedUntil = 0;
    p.coyoteUntil = 0;
  }
  const height = p.crouching ? 1.35 : 1.65;
  function horizontal(axis, value) {
    const nx = axis === "x" ? value : p.x,
      nz = axis === "z" ? value : p.z;
    if (!collides(map, nx, p.y, nz, height)) {
      p[axis] = value;
      return;
    }
    if (p.grounded) {
      const floor = groundAt(
          map,
          nx + (axis === "x" ? Math.sign(value - p.x) * 0.12 : 0),
          nz + (axis === "z" ? Math.sign(value - p.z) * 0.12 : 0),
          p.y + 0.32,
        ),
        rise = floor - p.y;
      if (
        rise > 0.01 &&
        rise <= 0.32 &&
        !collides(map, nx, floor, nz, height)
      ) {
        p.y = floor;
        p[axis] = value;
        return;
      }
    }
    p[axis === "x" ? "vx" : "vz"] = 0;
  }
  horizontal(
    "x",
    clamp(
      p.x + (p.vx + (p.knockX || 0)) * dt,
      -map.width / 2 + 1,
      map.width / 2 - 1,
    ),
  );
  horizontal(
    "z",
    clamp(
      p.z + (p.vz + (p.knockZ || 0)) * dt,
      -map.depth / 2 + 1,
      map.depth / 2 - 1,
    ),
  );
  p.knockX = (p.knockX || 0) * Math.exp(-3 * dt);
  p.knockZ = (p.knockZ || 0) * Math.exp(-3 * dt);
  p.vy = (p.vy || 0) - (map.gravity || 23) * (p.vy < 0 ? 1.12 : 1) * dt;
  let nextY = p.y + p.vy * dt;
  if (p.vy > 0)
    for (const box of map.boxes) {
      if (
        box.ramp ||
        map.destroyed?.includes(box.id) ||
        Math.abs(p.x - box.x) >= box.w / 2 + 0.33 ||
        Math.abs(p.z - box.z) >= box.d / 2 + 0.33
      )
        continue;
      const bottom = (box.y ?? box.h / 2) - box.h / 2;
      if (p.y + height <= bottom + 0.02 && nextY + height > bottom) {
        nextY = Math.min(nextY, bottom - height - 0.001);
        p.vy = 0;
      }
    }
  p.y = nextY;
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
