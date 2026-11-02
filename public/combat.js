export const WEAPONS = {
  sword: {
    name: "Longsword",
    asset: "sword",
    length: 1.08,
    damage: 30,
    heavy: 46,
    windup: 0.12,
    duration: 0.28,
    recovery: 0.42,
    stamina: 15,
    shield: true,
  },
  greatsword: {
    name: "Greatsword",
    asset: "greatsword",
    length: 1.55,
    damage: 43,
    heavy: 65,
    windup: 0.2,
    duration: 0.38,
    recovery: 0.64,
    stamina: 25,
    shield: false,
  },
  axe: {
    name: "Battle axe",
    asset: "axe",
    length: 0.95,
    damage: 37,
    heavy: 56,
    windup: 0.18,
    duration: 0.31,
    recovery: 0.55,
    stamina: 21,
    shield: true,
  },
};
export const SPELLS = {
  force: { name: "Force push", mana: 30, cooldown: 4 },
  fire: { name: "Fireball", mana: 24, cooldown: 1.5 },
  lightning: { name: "Lightning", mana: 28, cooldown: 2.2 },
};
export const TEAM = {
  blue: { name: "Azure", color: 0x7196b6 },
  red: { name: "Crimson", color: 0xb16a58 },
};
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export function rotate(v, yaw) {
  return {
    x: Math.cos(yaw) * v.x + Math.sin(yaw) * v.z,
    y: v.y,
    z: -Math.sin(yaw) * v.x + Math.cos(yaw) * v.z,
  };
}
export function point(p, v) {
  const r = rotate(v, p.yaw);
  return { x: p.x + r.x, y: p.y + r.y, z: p.z + r.z };
}
export function bladePose(p, time) {
  const w = WEAPONS[p.weapon] || WEAPONS.sword,
    a = p.attack;
  let phase = 0,
    charge = 0,
    returning = 0;
  if (a) {
    charge = clamp(((a.releasedAt ?? time) - a.startedAt) / 0.85, 0, 1);
    if (a.releasedAt != null) {
      phase = clamp(
        (Math.min(time, a.stoppedAt ?? Infinity) - a.releasedAt) / w.duration,
        0,
        1,
      );
      returning =
        a.stoppedAt != null
          ? clamp((time - a.stoppedAt - 0.065) / 0.22, 0, 1)
          : clamp((time - a.releasedAt - w.duration) / w.recovery, 0, 1);
    }
  }
  let grip = { x: 0.3, y: 1.05, z: -0.32 },
    dir = { x: 0.12, y: 0.98, z: -0.08 };
  if (a) {
    const side = a.style === "left" ? -1 : 1;
    if (a.style === "overhead") {
      const angle = lerp(1.3, -0.65, phase);
      grip = { x: 0.2, y: lerp(1.18, 0.95, phase), z: -0.32 };
      dir = { x: 0.08, y: Math.sin(angle), z: -Math.cos(angle) };
    } else {
      const angle = side * lerp(1.08, -1.05, phase);
      grip = { x: 0.28 + Math.sin(angle) * 0.11, y: 1.05, z: -0.32 };
      dir = { x: Math.sin(angle) * 0.93, y: 0.28, z: -Math.cos(angle) * 0.93 };
    }
    if (a.releasedAt == null) {
      dir = {
        x: side * (0.7 + charge * 0.15),
        y: 0.6 - charge * 0.18,
        z: -0.22,
      };
      grip.y += charge * 0.12;
    }
    grip = {
      x: lerp(grip.x, 0.3, returning),
      y: lerp(grip.y, 1.05, returning),
      z: lerp(grip.z, -0.32, returning),
    };
    dir = {
      x: lerp(dir.x, 0.12, returning),
      y: lerp(dir.y, 0.98, returning),
      z: lerp(dir.z, -0.08, returning),
    };
  }
  if (p.blocking && !w.shield && !a) {
    grip = { x: 0.1, y: 1.35, z: -0.46 };
    dir = { x: 0.94, y: 0.24, z: -0.15 };
  }
  if (!w.shield && !p.blocking) grip.x *= 0.25;
  const pitch = p.pitch || 0,
    dy = dir.y;
  dir.y = dy * Math.cos(pitch) - dir.z * Math.sin(pitch);
  dir.z = dy * Math.sin(pitch) + dir.z * Math.cos(pitch);
  grip.y += Math.sin(pitch) * 0.18;
  const shoulder = { x: w.shield ? 0.17 : 0, y: 0.85, z: 0 },
    reach = w.shield ? 0.42 : 0.38;
  const dx = grip.x - shoulder.x,
    dyArm = grip.y - shoulder.y,
    dzArm = grip.z - shoulder.z,
    length = Math.hypot(dx, dyArm, dzArm);
  if (length > reach) {
    grip.x = shoulder.x + (dx / length) * reach;
    grip.y = shoulder.y + (dyArm / length) * reach;
    grip.z = shoulder.z + (dzArm / length) * reach;
  }
  const n = Math.hypot(dir.x, dir.y, dir.z);
  dir = { x: dir.x / n, y: dir.y / n, z: dir.z / n };
  const handle = point(p, grip),
    direction = rotate(dir, p.yaw),
    tip = {
      x: handle.x + direction.x * w.length,
      y: handle.y + direction.y * w.length,
      z: handle.z + direction.z * w.length,
    };
  return { handle, tip, direction, length: w.length, phase, charge };
}
export function shieldPose(p) {
  return point(
    p,
    p.blocking ? { x: -0.1, y: 1.08, z: -0.35 } : { x: -0.34, y: 0.9, z: -0.2 },
  );
}
export function segmentDistance(a, b, c, d) {
  const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }),
    dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z,
    u = sub(b, a),
    v = sub(d, c),
    w = sub(a, c),
    aa = dot(u, u),
    bb = dot(u, v),
    cc = dot(v, v),
    dd = dot(u, w),
    ee = dot(v, w),
    den = aa * cc - bb * bb;
  let s = den > 1e-9 ? clamp((bb * ee - cc * dd) / den, 0, 1) : 0,
    t = cc > 1e-9 ? clamp((bb * s + ee) / cc, 0, 1) : 0;
  s = aa > 1e-9 ? clamp((bb * t - dd) / aa, 0, 1) : 0;
  return Math.hypot(
    w.x + s * u.x - t * v.x,
    w.y + s * u.y - t * v.y,
    w.z + s * u.z - t * v.z,
  );
}
export function strikeSegments(a, b) {
  return [
    [b.handle, b.tip],
    [a.tip, b.tip],
    [a.handle, b.handle],
    [
      {
        x: (a.handle.x + a.tip.x) / 2,
        y: (a.handle.y + a.tip.y) / 2,
        z: (a.handle.z + a.tip.z) / 2,
      },
      {
        x: (b.handle.x + b.tip.x) / 2,
        y: (b.handle.y + b.tip.y) / 2,
        z: (b.handle.z + b.tip.z) / 2,
      },
    ],
  ];
}
export function facing(p, target, angle = 1.15) {
  const dx = target.x - p.x,
    dz = target.z - p.z;
  return (
    (-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) /
      Math.max(0.001, Math.hypot(dx, dz)) >
    Math.cos(angle)
  );
}
export const RAG = [
  { name: "hips", pos: [0, 0.9, 0], size: [0.32, 0.2, 0.23], mass: 16 },
  { name: "chest", pos: [0, 1.25, 0], size: [0.34, 0.23, 0.23], mass: 22 },
  { name: "head", pos: [0, 1.7, 0], size: [0.22, 0.24, 0.22], mass: 6 },
  {
    name: "upperarm.l",
    pos: [-0.46, 1.32, 0],
    size: [0.13, 0.22, 0.13],
    mass: 4,
  },
  {
    name: "lowerarm.l",
    pos: [-0.59, 1.02, -0.06],
    size: [0.12, 0.22, 0.12],
    mass: 3,
  },
  {
    name: "upperarm.r",
    pos: [0.46, 1.32, 0],
    size: [0.13, 0.22, 0.13],
    mass: 4,
  },
  {
    name: "lowerarm.r",
    pos: [0.59, 1.02, -0.06],
    size: [0.12, 0.22, 0.12],
    mass: 3,
  },
  {
    name: "upperleg.l",
    pos: [-0.19, 0.64, 0],
    size: [0.15, 0.26, 0.15],
    mass: 8,
  },
  {
    name: "lowerleg.l",
    pos: [-0.19, 0.23, 0.02],
    size: [0.13, 0.23, 0.14],
    mass: 5,
  },
  {
    name: "upperleg.r",
    pos: [0.19, 0.64, 0],
    size: [0.15, 0.26, 0.15],
    mass: 8,
  },
  {
    name: "lowerleg.r",
    pos: [0.19, 0.23, 0.02],
    size: [0.13, 0.23, 0.14],
    mass: 5,
  },
];
