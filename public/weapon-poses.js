import { weaponCategory } from "./catalog.js";
export function weaponPose(id, maxRear = 0.25, top = 0.243) {
  const category = weaponCategory(id),
    pistol = category === "Pistol",
    launcher = category === "Launcher";
  return {
    hip: [
      launcher ? 0.22 : pistol ? 0.15 : 0.14,
      launcher ? -0.27 : pistol ? -0.22 : -0.245,
      id === "shotgun"
        ? -0.32
        : Math.min(launcher ? -0.54 : pistol ? -0.48 : -0.4, -maxRear + 0.04),
    ],
    adsZ: Math.min(-0.42, -maxRear - 0.08),
    sightY: launcher
      ? top + 0.052
      : id === "shotgun"
        ? 0.225
        : pistol
          ? 0.153
          : {
              sniper: 0.155,
              srsa1: 0.125,
              mdr: 0.175,
              m21: 0.165,
              pcr: 0.17,
              mpx: 0.165,
              mp5: 0.16,
              mp5sd: 0.16,
              mk14: 0.165,
            }[id] || 0.17,
    sightX: launcher ? -0.055 : 0,
    left:
      id === "grenade"
        ? [-0.2, -0.3, 0.1]
        : id === "shotgun"
          ? [-0.015, 0.08, -0.18]
          : launcher
            ? [-0.04, 0.065, 0.17]
            : pistol
              ? [-0.025, -0.02, 0.065]
              : [-0.015, 0.035, id === "srsa1" ? -0.03 : -0.06],
    right:
      id === "grenade"
        ? [0.012, 0.025, 0.035]
        : id === "shotgun"
          ? [0.012, 0.065, 0.12]
          : launcher
            ? [0.018, 0.045, 0.29]
            : [0.012, -0.02, 0.075],
  };
}
export const aimFov = (base, zoom) =>
  (2 * Math.atan(Math.tan((base * Math.PI) / 360) / Math.max(1, zoom)) * 180) /
  Math.PI;
export const isMagnified = (stats) => stats.zoom >= 2;
