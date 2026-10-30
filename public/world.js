export const STEP = 1 / 60;
export const ISLANDS = [
  { x: 0, z: 0, r: 20 },
  { x: 0, z: 27, r: 8 },
  { x: 0, z: -27, r: 8 },
  { x: 27, z: 0, r: 8 },
  { x: -27, z: 0, r: 8 },
];
export const COVERS = [
  { x: 0, z: 0, r: 2.1, h: 5 },
  ...[-1, 1].flatMap((x) =>
    [-1, 1].map((z) => ({ x: x * 9, z: z * 9, r: 1.2, h: 4.8 })),
  ),
];
export const COLORS = [
  0x6cb9ff, 0xffae6c, 0xc296ff, 0x87d5a3, 0xf08fb8, 0xe4ce78, 0x91dce9,
  0xd6a5ee,
];
export const ground = (x, z) =>
  ISLANDS.some((i) => Math.hypot(x - i.x, z - i.z) < i.r) ||
  (Math.abs(x) < 2.6 && Math.abs(z) < 29) ||
  (Math.abs(z) < 2.6 && Math.abs(x) < 29);
export function spawn(index = 0) {
  const a = index * 2.399963;
  return {
    x: Math.sin(a) * 15,
    y: 0,
    z: Math.cos(a) * 15,
    vx: 0,
    vy: 0,
    vz: 0,
    pushX: 0,
    pushZ: 0,
    grounded: true,
    freeze: 0,
    yaw: a,
    pitch: 0,
  };
}
export function move(p, input = {}, dt = STEP) {
  p.freeze = Math.max(0, (p.freeze || 0) - dt);
  p.yaw = Number.isFinite(input.yaw) ? input.yaw : p.yaw;
  p.pitch = Math.max(
    -1.35,
    Math.min(1.35, Number.isFinite(input.pitch) ? input.pitch : p.pitch || 0),
  );
  let x = Math.max(-1, Math.min(1, input.x || 0)),
    z = Math.max(-1, Math.min(1, input.z || 0));
  const n = Math.hypot(x, z);
  if (n > 1) {
    x /= n;
    z /= n;
  }
  const speed = p.freeze > 0 ? 0 : input.sprint ? 7.6 : 5.6,
    sin = Math.sin(p.yaw),
    cos = Math.cos(p.yaw),
    blend = 1 - Math.exp(-(p.grounded ? 16 : 4) * dt);
  p.vx += ((x * cos + z * sin) * speed - p.vx) * blend;
  p.vz += ((z * cos - x * sin) * speed - p.vz) * blend;
  if (input.jump && !p.jumpHeld && p.grounded && p.freeze <= 0) {
    p.vy = 6.8;
    p.grounded = false;
  }
  p.jumpHeld = !!input.jump;
  p.pushX = (p.pushX || 0) * Math.exp(-3 * dt);
  p.pushZ = (p.pushZ || 0) * Math.exp(-3 * dt);
  p.x += (p.vx + p.pushX) * dt;
  p.z += (p.vz + p.pushZ) * dt;
  p.vy -= 18 * dt;
  p.y += p.vy * dt;
  if (ground(p.x, p.z) && p.y <= 0 && p.y > -0.7 && p.vy <= 0) {
    p.y = 0;
    p.vy = 0;
    p.grounded = true;
  } else p.grounded = false;
  for (const b of COVERS) {
    if (p.y >= b.h) continue;
    let dx = p.x - b.x,
      dz = p.z - b.z,
      d = Math.hypot(dx, dz);
    if (d < b.r + 0.4) {
      if (d < 0.001) {
        dx = 1;
        dz = 0;
        d = 1;
      }
      p.x = b.x + (dx / d) * (b.r + 0.4);
      p.z = b.z + (dz / d) * (b.r + 0.4);
    }
  }
  return p;
}
export const direction = (yaw, pitch = 0) => ({
  x: -Math.sin(yaw) * Math.cos(pitch),
  y: Math.sin(pitch),
  z: -Math.cos(yaw) * Math.cos(pitch),
});
export function raySphere(o, d, c, r, range) {
  const x = o.x - c.x,
    y = o.y - c.y,
    z = o.z - c.z,
    b = x * d.x + y * d.y + z * d.z,
    q = b * b - (x * x + y * y + z * z - r * r);
  if (q < 0) return null;
  if (x * x + y * y + z * z <= r * r) return 0;
  const n = -b - Math.sqrt(q);
  return n >= 0 && n <= range ? n : null;
}
export function blocked(a, b, padding = 0) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    dz = b.z - a.z,
    len = Math.hypot(dx, dy, dz);
  if (!len) return false;
  for (const c of COVERS) {
    const vx = dx / len,
      vz = dz / len,
      ox = a.x - c.x,
      oz = a.z - c.z,
      A = vx * vx + vz * vz,
      B = ox * vx + oz * vz,
      C = ox * ox + oz * oz - (c.r + padding) ** 2,
      D = B * B - A * C;
    if (A < 1e-8) {
      if (C <= 0 && Math.max(a.y, b.y) >= 0 && Math.min(a.y, b.y) <= c.h)
        return true;
      continue;
    }
    if (D < 0) continue;
    const t = Math.max(0, (-B - Math.sqrt(D)) / A),
      end = (-B + Math.sqrt(D)) / A;
    if (t <= len && end >= 0) {
      const lo = a.y + (dy * t) / len,
        hi = a.y + (dy * Math.min(len, end)) / len;
      if (Math.max(lo, hi) >= 0 && Math.min(lo, hi) <= c.h) return true;
    }
  }
  return false;
}
