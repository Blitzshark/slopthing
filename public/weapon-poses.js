const weaponCategory = (id) =>
  id === "pistol"
    ? "Pistol"
    : id === "shotgun"
      ? "Shotgun"
      : id === "sniper"
        ? "Sniper"
        : "Rifle";
// Wrist targets are authored in each converted weapon's local meter space.
const GRIPS = {
  p226: [
    [-0.025, -0.02, 0.065],
    [0.032, -0.02, 0.095],
  ],
  p320: [
    [-0.024, -0.018, 0.06],
    [0.03, -0.015, 0.095],
  ],
  sr1mp: [
    [-0.025, -0.024, 0.065],
    [0.032, -0.025, 0.1],
  ],
  rev38: [
    [-0.028, -0.035, 0.08],
    [0.032, -0.032, 0.115],
  ],
  rev44: [
    [-0.03, -0.035, 0.095],
    [0.034, -0.025, 0.13],
  ],
  m21: [
    [-0.025, 0.035, -0.075],
    [0.028, -0.02, 0.23],
  ],
  mk14: [
    [-0.025, 0.03, -0.08],
    [0.028, -0.025, 0.24],
  ],
  mdr: [
    [-0.025, 0.045, -0.065],
    [0.03, -0.03, 0.2],
  ],
  mpx: [
    [-0.025, 0.035, -0.045],
    [0.028, -0.035, 0.2],
  ],
  mp5: [
    [-0.025, 0.035, -0.04],
    [0.028, -0.035, 0.22],
  ],
  mp5sd: [
    [-0.025, 0.035, -0.055],
    [0.028, -0.035, 0.22],
  ],
  pcr: [
    [-0.025, 0.04, -0.055],
    [0.028, -0.03, 0.24],
  ],
  sniper: [
    [-0.02, 0.04, -0.075],
    [0.028, -0.025, 0.23],
  ],
  srsa1: [
    [-0.02, 0.04, -0.025],
    [0.03, -0.035, 0.25],
  ],
  rpg: [
    [-0.045, 0.07, 0.17],
    [0.03, 0.005, 0.4],
  ],
  shotgun: [
    [-0.02, 0.08, -0.16],
    [0.03, 0.035, 0.28],
  ],
};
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
    leftRotation:
      id === "shotgun"
        ? [0, 0, -0.12]
        : launcher
          ? [0, -0.15, 0.12]
          : pistol
            ? [0.08, 0, -0.08]
            : [0, 0, 0],
    rightRotation: pistol ? [0.04, 0, 0] : launcher ? [0, 0.12, 0] : [0, 0, 0],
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
      GRIPS[id]?.[0] ||
      (id === "grenade" ? [-0.2, -0.3, 0.1] : [-0.015, 0.035, -0.06]),
    right:
      GRIPS[id]?.[1] ||
      (id === "grenade" ? [0.012, 0.025, 0.035] : [0.032, -0.02, 0.095]),
  };
}
export const aimFov = (base, zoom) =>
  (2 * Math.atan(Math.tan((base * Math.PI) / 360) / Math.max(1, zoom)) * 180) /
  Math.PI;
export const isMagnified = (stats) => stats.zoom >= 2;
