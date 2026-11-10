const weaponCategory = (id) =>
  id === "pistol"
    ? "Pistol"
    : id === "shotgun"
      ? "Shotgun"
      : id === "sniper"
        ? "Sniper"
        : "Rifle";
export const RELOAD_TIMES = {
  grenade: 0,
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
  grenade: "Grenade ready",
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
export const RELOAD_STYLES = {
  pistol: {
    out: 0.12,
    seat: 0.58,
    tilt: [0.12, -0.18, -0.14],
    hand: [-0.07, -0.12, 0.025],
  },
  akm: {
    out: 0.15,
    seat: 0.61,
    tilt: [0.18, -0.24, -0.32],
    hand: [-0.085, -0.14, 0.035],
  },
  sniper: {
    out: 0.18,
    seat: 0.62,
    tilt: [0.16, -0.21, -0.18],
    hand: [-0.065, -0.12, 0.045],
  },
  shotgun: {
    out: 0.1,
    seat: 0.74,
    tilt: [-0.1, 0.14, -0.16],
    hand: [-0.035, -0.09, 0.21],
  },
  m21: {
    out: 0.16,
    seat: 0.56,
    tilt: [0.16, -0.22, -0.19],
    hand: [-0.065, -0.13, 0.035],
  },
  mdr: {
    out: 0.18,
    seat: 0.64,
    tilt: [0.17, 0.3, -0.12],
    hand: [-0.075, -0.105, 0.12],
  },
  mk14: {
    out: 0.2,
    seat: 0.59,
    tilt: [0.2, -0.26, -0.22],
    hand: [-0.085, -0.135, 0.035],
  },
  mpx: {
    out: 0.1,
    seat: 0.54,
    tilt: [0.12, -0.14, -0.1],
    hand: [-0.055, -0.115, 0.02],
  },
  mp5: {
    out: 0.13,
    seat: 0.55,
    tilt: [0.15, -0.21, -0.18],
    hand: [-0.07, -0.13, 0.02],
  },
  mp5sd: {
    out: 0.19,
    seat: 0.62,
    tilt: [0.13, -0.19, -0.14],
    hand: [-0.065, -0.12, 0.045],
  },
  p226: {
    out: 0.14,
    seat: 0.6,
    tilt: [0.14, -0.22, -0.16],
    hand: [-0.06, -0.115, 0.025],
  },
  p320: {
    out: 0.11,
    seat: 0.53,
    tilt: [0.11, -0.15, -0.12],
    hand: [-0.075, -0.1, 0.02],
  },
  pcr: {
    out: 0.22,
    seat: 0.65,
    tilt: [0.21, -0.2, -0.15],
    hand: [-0.07, -0.13, 0.04],
  },
  rpg: {
    out: 0.18,
    seat: 0.52,
    tilt: [-0.22, -0.25, 0.32],
    hand: [-0.085, -0.15, 0.28],
  },
  rev38: {
    out: 0.17,
    seat: 0.57,
    tilt: [0.16, -0.37, 0.24],
    hand: [-0.1, -0.035, 0.035],
  },
  rev44: {
    out: 0.22,
    seat: 0.64,
    tilt: [0.2, -0.44, 0.28],
    hand: [-0.13, -0.055, 0.055],
  },
  sr1mp: {
    out: 0.12,
    seat: 0.59,
    tilt: [0.15, -0.18, -0.17],
    hand: [-0.065, -0.125, 0.025],
  },
  srsa1: {
    out: 0.21,
    seat: 0.67,
    tilt: [0.19, 0.32, -0.18],
    hand: [-0.075, -0.11, 0.13],
  },
};
export function reloadPose(id, progress) {
  const u = Math.max(0, Math.min(1, progress)),
    style = RELOAD_STYLES[id] || RELOAD_STYLES.pistol,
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
    withdraw =
      ease((u - style.out) / 0.22) * (1 - ease((u - style.seat) / 0.24)),
    seat = Math.sin(
      Math.max(0, Math.min(1, (u - style.seat) / 0.24)) * Math.PI,
    ),
    revolver = id === "rev38" || id === "rev44",
    launcher = category === "Launcher",
    shellFeed = category === "Shotgun",
    bullpup = id === "mdr" || id === "srsa1",
    slap = id === "mp5" || id === "mp5sd",
    cycle = shellFeed ? Math.sin(u * Math.PI * 12) : 0;
  if (launcher) {
    const lower = ease(u / 0.17) * (1 - ease((u - 0.82) / 0.18)),
      draw = ease((u - 0.18) / 0.22),
      insert = ease((u - 0.52) / 0.24),
      latch = Math.sin(ease((u - 0.76) / 0.12) * Math.PI);
    return {
      position: [-0.045 * lower, -0.085 * lower, -0.15 * lower],
      rotation: [-0.22 * lower + 0.035 * latch, -0.25 * lower, 0.32 * lower],
      hand: [
        -0.085 * draw * (1 - insert),
        -0.15 * draw * (1 - insert),
        0.28 * insert * lower,
      ],
      payload: u > 0.22 && u < 0.79,
      magazine: draw * (1 - insert),
      bolt: latch,
      pump: 0,
      shell: 0,
      insert,
    };
  }
  const hand = shellFeed
    ? [
        style.hand[0] * inOut,
        style.hand[1] * inOut + Math.max(0, cycle) * 0.025,
        style.hand[2] * inOut + cycle * 0.025,
      ]
    : style.hand.map((x) => x * withdraw);
  return {
    position: [-0.025 * inOut, -0.018 * inOut, 0.02 * inOut],
    rotation: style.tilt.map(
      (x, i) => x * inOut + (i === 0 ? seat * 0.035 : 0),
    ),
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
