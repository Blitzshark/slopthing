import { RELOAD_TIMES } from "./reloads.js";
import { BUNDLE } from "./catalog.js";
import { applyAttachments } from "./attachments.js";
import { mapInfo } from "./maps.js";
import { collide } from "./training.js";
export const STEP = 1 / 60;
export const SIZE = 80;
export const WEAPONS = Object.freeze({
  grenade: {
    name: "FRAG GRENADE",
    caliber: "FRAGMENTATION",
    magazine: 2,
    reserve: 0,
    damage: 100,
    interval: 1.1,
    reload: 0,
    bulletSpeed: 15,
    range: 45,
    throwable: true,
    recoil: 0,
    blast: 7,
    automatic: false,
  },
  ...Object.fromEntries(
    BUNDLE.map((w) => [
      w.id,
      Object.freeze({
        ...w,
        caliber:
          w.category === "Launcher"
            ? "72.5 MM"
            : w.id === "rev38"
              ? ".38 SPECIAL"
              : w.id === "rev44"
                ? ".44 MAGNUM"
                : w.category === "Sniper" || w.category === "Marksman"
                  ? "7.62 MM"
                  : w.category === "Assault"
                    ? "5.56 MM"
                    : "9 MM",
        reserve: 9999,
        reload: RELOAD_TIMES[w.id],
        bulletSpeed:
          w.category === "Launcher" ? 28 : w.category === "Sniper" ? 250 : 170,
        range:
          w.category === "Launcher" ? 140 : w.category === "Sniper" ? 240 : 180,
        explosive: w.category === "Launcher",
        blast: w.category === "Launcher" ? 6 : 0,
        ads: w.category === "Pistol" ? 0.16 : 0.24,
        recoil:
          w.category === "Launcher" ? 2 : w.category === "Pistol" ? 1 : 1.35,
        suppressed: w.id === "mp5sd",
      }),
    ]),
  ),
  pistol: Object.freeze({
    name: "PISTOL",
    caliber: "9 × 19 MM",
    magazine: 12,
    reserve: 9999,
    damage: 40,
    interval: 0.25,
    reload: 1.9,
    bulletSpeed: 150,
    range: 180,
    automatic: false,
  }),
  akm: Object.freeze({
    name: "AKM",
    caliber: "7.62 × 39 MM",
    magazine: 30,
    reserve: 9999,
    damage: 22,
    interval: 0.105,
    reload: 2.583,
    bulletSpeed: 170,
    range: 180,
    automatic: true,
  }),
  sniper: Object.freeze({
    name: "SNIPER",
    caliber: ".308 WIN",
    magazine: 5,
    reserve: 9999,
    damage: 90,
    interval: 1.15,
    reload: 2.65,
    bulletSpeed: 250,
    range: 240,
    automatic: false,
    zoom: 6,
    ads: 0.28,
    recoil: 1.6,
  }),
  shotgun: Object.freeze({
    name: "MOSSBERG 590A1",
    caliber: "12 GAUGE",
    magazine: 6,
    reserve: 9999,
    damage: 12,
    pellets: 8,
    spread: 0.055,
    interval: 0.85,
    reload: 2.8,
    bulletSpeed: 130,
    range: 70,
    automatic: false,
    ads: 0.2,
    recoil: 1.5,
  }),
});
export const WEAPON = WEAPONS.pistol;
export const weaponStats = (id, setup) =>
  applyAttachments(
    WEAPONS[Object.hasOwn(WEAPONS, id) ? id : "pistol"],
    id === "grenade" ? null : setup,
  );
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function spawn(index = 0) {
  const angle = index * 2.39996;
  return {
    x: Math.sin(angle) * 12,
    y: 0,
    z: Math.cos(angle) * 12,
    vx: 0,
    vy: 0,
    vz: 0,
    grounded: true,
    crouch: false,
    yaw: angle,
    pitch: 0,
    jumpHeld: false,
  };
}
export function move(p, input, dt = STEP) {
  const grounded = p.y <= 0 && p.vy <= 0;
  p.slideCooldown = Math.max(0, (p.slideCooldown || 0) - dt);
  if (
    input.crouch &&
    !p.crouchHeld &&
    input.sprint &&
    grounded &&
    Math.hypot(p.vx, p.vz) > 5.2 &&
    !p.slideCooldown
  ) {
    const length = Math.hypot(p.vx, p.vz);
    p.slideTime = 0.76;
    p.slideCooldown = 1.5;
    p.slideVX = (p.vx / length) * 9.2;
    p.slideVZ = (p.vz / length) * 9.2;
  }
  p.crouchHeld = !!input.crouch;
  p.crouch = (!!input.crouch || p.slideTime > 0) && grounded;
  p.yaw = Number.isFinite(input.yaw) ? input.yaw : p.yaw;
  p.pitch = clamp(
    Number.isFinite(input.pitch) ? input.pitch : p.pitch,
    -1.48,
    1.48,
  );
  let x = clamp(input.x || 0, -1, 1),
    z = clamp(input.z || 0, -1, 1);
  const length = Math.hypot(x, z);
  if (length > 1) {
    x /= length;
    z /= length;
  }
  const speed =
    (p.crouch ? 2.5 : input.sprint && z < 0 ? 8 : 5) *
    weaponStats(input.weapon, input.loadout).mobility *
    (input.speedFactor ?? 1);
  const sin = Math.sin(p.yaw),
    cos = Math.cos(p.yaw);
  const tx = (x * cos + z * sin) * speed,
    tz = (z * cos - x * sin) * speed;
  const blend = 1 - Math.exp(-(grounded ? (length ? 17 : 13) : 3.8) * dt);
  if (p.slideTime > 0 && grounded) {
    const speed = 0.48 + 0.52 * (p.slideTime / 0.76);
    p.vx = p.slideVX * speed;
    p.vz = p.slideVZ * speed;
    p.slideTime = Math.max(0, p.slideTime - dt);
  } else {
    p.slideTime = 0;
    p.vx += (tx - p.vx) * blend;
    p.vz += (tz - p.vz) * blend;
  }
  if (input.jump && !p.jumpHeld && grounded) {
    p.vy = 6.2;
    if (p.slideTime > 0) {
      p.vx *= 1.05;
      p.vz *= 1.05;
      p.slideTime = 0;
    }
    p.crouch = false;
  }
  p.jumpHeld = !!input.jump;
  p.vy -= 18 * dt;
  p.x = clamp(p.x + p.vx * dt, -SIZE + 0.4, SIZE - 0.4);
  p.z = clamp(p.z + p.vz * dt, -SIZE + 0.4, SIZE - 0.4);
  p.y = Math.max(0, p.y + p.vy * dt);
  if (p.y === 0) p.vy = 0;
  p.grounded = p.y === 0;
  if (!input.worldDestroyed)
    collide(p, 0.35, mapInfo(input.mapId || p.mapId).boxes);
  return p;
}
export function raySphere(origin, direction, center, radius, maxDistance) {
  const x = origin.x - center.x,
    y = origin.y - center.y,
    z = origin.z - center.z;
  const b = x * direction.x + y * direction.y + z * direction.z;
  const c = x * x + y * y + z * z - radius * radius;
  const discriminant = b * b - c;
  if (discriminant < 0) return null;
  const distance = -b - Math.sqrt(discriminant);
  return distance >= 0 && distance <= maxDistance ? distance : null;
}
export function aim(yaw, pitch) {
  return {
    x: -Math.sin(yaw) * Math.cos(pitch),
    y: Math.sin(pitch),
    z: -Math.cos(yaw) * Math.cos(pitch),
  };
}
