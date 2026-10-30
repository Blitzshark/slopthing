export const STEP = 1 / 60;
export const PLATFORMS = Object.freeze([
  { x: 0, z: 19, r: 4.3 },
  { x: 0, z: -19, r: 4.3 },
]);
export const ISLANDS = PLATFORMS;
export const COVERS = [];
export const COLORS = [0x79c8ff, 0xffb779];
export const MAPS = Object.freeze({
  sky: {
    name: "Astral Ruins",
    subtitle: "FLOATING RUINS",
    sky: 0x111c3d,
    horizon: 0x667a9a,
    fog: 0x506681,
    stone: 0x77849a,
    accent: 0x9bdfff,
  },
  volcano: {
    name: "Ember Caldera",
    subtitle: "VOLCANIC CRATER",
    sky: 0x2b1029,
    horizon: 0xb45b46,
    fog: 0x713d49,
    stone: 0x443d50,
    accent: 0xffa36b,
  },
  aurora: {
    name: "Frostveil",
    subtitle: "GLACIER SANCTUARY",
    sky: 0x081a36,
    horizon: 0x386b91,
    fog: 0x3d6381,
    stone: 0x7898b2,
    accent: 0x9affdf,
  },
  desert: {
    name: "Sunken Kingdom",
    subtitle: "ECLIPSE TEMPLES",
    sky: 0x51445e,
    horizon: 0xd6a07e,
    fog: 0xb28c7b,
    stone: 0xb79777,
    accent: 0xffda8c,
  },
  forest: {
    name: "Moonlit Glade",
    subtitle: "FOREST LAKE",
    sky: 0x101d33,
    horizon: 0x3d7774,
    fog: 0x315c64,
    stone: 0x60827b,
    accent: 0x9bedd4,
  },
});
export const ground = (x, z) =>
  PLATFORMS.some((p) => Math.hypot(x - p.x, z - p.z) <= p.r);
export function spawn(side = 0) {
  const p = PLATFORMS[side % 2];
  return {
    x: p.x,
    y: 0,
    z: p.z,
    side: side % 2,
    vx: 0,
    vy: 0,
    vz: 0,
    pushX: 0,
    pushZ: 0,
    grounded: true,
    freeze: 0,
    yaw: side % 2 ? Math.PI : 0,
    pitch: 0,
  };
}
// Both duelists are anchored. Client movement or forged input cannot leave a platform.
export function move(p, input = {}, dt = STEP) {
  const anchor = PLATFORMS[p.side || 0];
  p.x = anchor.x;
  p.y = 0;
  p.z = anchor.z;
  p.vx = p.vy = p.vz = p.pushX = p.pushZ = 0;
  p.grounded = true;
  p.yaw = p.side ? Math.PI : 0;
  p.pitch = 0;
  p.freeze = Math.max(0, (p.freeze || 0) - dt);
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
export const blocked = () => false;
