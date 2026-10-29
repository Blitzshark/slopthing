import { weaponCategory, WEAPON_IDS } from "./catalog.js";
export const RELOAD_TIMES = {
  axe: 0,
  knife: 0,
  grenade: 0,
  flash: 0,
  pistol: 1.9,
  akm: 2.583,
  sniper: 2.65,
  shotgun: 2.8,
  m21: 2.45,
  mdr: 2.22,
  mk14: 2.72,
  mpx: 2.05,
  mp5: 2.35,
  mp5sd: 2.55,
  p226: 1.95,
  p320: 1.72,
  pcr: 3.2,
  rpg: 3.4,
  rev38: 2.75,
  rev44: 3.1,
  sr1mp: 1.87,
  srsa1: 2.98,
};
export const RELOAD_NAMES = {
  axe: "Axe ready",
  knife: "Blade ready",
  grenade: "Grenade ready",
  flash: "Flash ready",
  pistol: "Slide-lock magazine change",
  akm: "Rock-and-lock with charging handle",
  sniper: "Bolt-open box magazine",
  shotgun: "Individual shell feed and pump",
  m21: "Magazine paddle and bolt release",
  mdr: "Rear bullpup magazine change",
  mk14: "Angled magazine latch and bolt",
  mpx: "Compact magazine and thumb release",
  mp5: "Charging-handle lock and slap",
  mp5sd: "Retained magazine and suppressed HK slap",
  p226: "Slide catch and indexed magazine",
  p320: "Retained tactical magazine change",
  pcr: "Precision magazine and bolt check",
  rpg: "Rocket seating and launcher reset",
  rev38: "Cylinder eject and speedloader",
  rev44: "Heavy cylinder extraction and thumb-close",
  sr1mp: "Grip magazine catch and rack",
  srsa1: "Rear magazine and short bolt stroke",
};
export function reloadPose(id, progress) {
  const u = Math.max(0, Math.min(1, progress)),
    index = WEAPON_IDS.indexOf(id),
    category = weaponCategory(id);
  if (progress < 0 || progress >= 1)
    return {
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      hand: [0, 0, 0],
      payload: false,
      magazine: 0,
      bolt: 0,
      pump: 0,
      shell: 0,
    };
  const ease = (x) => {
      x = Math.max(0, Math.min(1, x));
      return x * x * (3 - 2 * x);
    },
    inOut = ease(u / 0.16) * (1 - ease((u - 0.84) / 0.16)),
    withdraw = ease((u - 0.12) / 0.22) * (1 - ease((u - 0.58) / 0.24)),
    seat = Math.sin(Math.max(0, Math.min(1, (u - 0.58) / 0.24)) * Math.PI),
    revolver = id === "rev38" || id === "rev44",
    launcher = category === "Launcher",
    shellFeed = category === "Shotgun",
    bullpup = id === "mdr" || id === "srsa1",
    slap = id === "mp5" || id === "mp5sd",
    cycle = shellFeed ? Math.sin(u * Math.PI * 12) : 0;
  const hand = revolver
    ? [
        (id === "rev44" ? -0.13 : -0.1) * withdraw,
        (id === "rev44" ? -0.055 : -0.035) * withdraw,
        (id === "rev44" ? 0.055 : 0.035) * withdraw,
      ]
    : launcher
      ? [-0.08 * withdraw, -0.05 * withdraw, 0.17 * withdraw]
      : shellFeed
        ? [-0.045 * inOut, -0.065 * inOut, 0.055 * inOut + cycle * 0.018]
        : [
            (-0.07 - (index % 3) * 0.012) * withdraw,
            -(0.12 + (index % 4) * 0.012) * withdraw,
            (bullpup ? 0.13 : 0.025) * withdraw,
          ];
  return {
    position: [-0.025 * inOut, -0.018 * inOut, 0.02 * inOut],
    rotation: [
      ((launcher ? -0.24 : shellFeed ? -0.1 : 0.12) + index * 0.004) * inOut +
        seat * 0.035,
      (revolver
        ? id === "rev44"
          ? -0.44
          : -0.37
        : bullpup
          ? 0.3
          : -0.16 - (index % 3) * 0.025) * inOut,
      (id === "akm" ? -0.32 : revolver ? 0.24 : -0.16 + (index % 4) * 0.025) *
        inOut,
    ],
    hand,
    payload: u > 0.22 && u < 0.81,
    magazine: withdraw,
    bolt: slap
      ? ease((u - 0.8) / 0.07) * (1 - ease((u - 0.91) / 0.07))
      : category === "Sniper" || category === "Marksman"
        ? inOut * (u < 0.25 ? u / 0.25 : u > 0.8 ? (1 - u) / 0.2 : 1)
        : seat * 0.6,
    pump: shellFeed ? Math.sin(ease((u - 0.82) / 0.18) * Math.PI) : 0,
    shell: cycle,
  };
}
