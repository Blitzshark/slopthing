export const W = 1440,
  H = 900,
  R = 22;
export const WEAPONS = {
  sword: {
    name: "Sword",
    reach: 88,
    damage: 24,
    cooldown: 0.43,
    knock: 480,
    color: "#e4f5ff",
  },
  hammer: {
    name: "Hammer",
    heavy: true,
    reach: 80,
    damage: 34,
    cooldown: 0.85,
    knock: 820,
    color: "#ffc56c",
  },
  spear: {
    name: "Spear",
    reach: 132,
    damage: 21,
    cooldown: 0.6,
    knock: 430,
    color: "#7df0d6",
  },
  blaster: {
    name: "Blaster",
    reach: 48,
    damage: 15,
    cooldown: 0.32,
    knock: 270,
    color: "#fd79bd",
    projectile: true,
  },
  bow: {
    name: "Bow",
    reach: 54,
    damage: 27,
    cooldown: 0.8,
    knock: 520,
    color: "#af9aff",
    projectile: true,
  },
  disc: {
    name: "Disc",
    reach: 40,
    damage: 18,
    cooldown: 0.55,
    knock: 390,
    color: "#a4ff6b",
    projectile: true,
  },
};
Object.assign(WEAPONS, {
  axe: {
    name: "Axe",
    reach: 88,
    damage: 29,
    cooldown: 0.7,
    knock: 690,
    color: "#fbb655",
    heavy: true,
  },
  flail: {
    name: "Flail",
    reach: 115,
    damage: 23,
    cooldown: 0.65,
    knock: 610,
    color: "#bec7d5",
    heavy: true,
  },
});
export const MAPS = [
  {
    name: "Grasslands",
    theme: "#9edbfa",
    accent: "#65bb51",
    platforms: [
      [170, 735, 1100, 100],
      [170, 490, 240, 26],
      [1030, 490, 240, 26],
      [590, 380, 260, 26],
    ],
    hazards: [],
    spawns: [
      [420, 660],
      [1020, 660],
      [280, 420],
      [1160, 420],
    ],
  },
  {
    name: "Lava Crossing",
    theme: "#ffd59e",
    accent: "#9a6854",
    platforms: [
      [120, 685, 320, 110],
      [1000, 685, 320, 110],
      [540, 545, 360, 40],
      [200, 350, 220, 26],
      [1020, 350, 220, 26],
    ],
    hazards: [[0, 845, 1440, 55]],
    spawns: [
      [270, 610],
      [1170, 610],
      [640, 475],
      [800, 475],
    ],
  },
  {
    name: "Ice Floes",
    theme: "#c4e7fc",
    accent: "#a0d8f0",
    ice: true,
    platforms: [
      [130, 735, 370, 70],
      [940, 735, 370, 70],
      [560, 560, 320, 34],
      [180, 360, 250, 30],
      [1010, 360, 250, 30],
    ],
    hazards: [[0, 875, 1440, 25]],
    spawns: [
      [300, 660],
      [1140, 660],
      [650, 490],
      [790, 490],
    ],
  },
  {
    name: "The Divide",
    theme: "#e3d8fc",
    accent: "#9b86be",
    platforms: [
      [130, 680, 430, 105],
      [880, 680, 430, 105],
      [605, 490, 230, 35],
      [240, 300, 240, 28],
      [960, 300, 240, 28],
    ],
    hazards: [[560, 850, 320, 50]],
    spawns: [
      [330, 610],
      [1110, 610],
      [690, 420],
      [770, 420],
    ],
  },
];
export const DEFAULT_BINDS = {
  left: "KeyA",
  right: "KeyD",
  jump: "Space",
  drop: "KeyS",
  attack: "Mouse0",
  guard: "Mouse2",
  dash: "ShiftLeft",
  swap: "KeyE",
};
export const COLORS = [
  "#68e7da",
  "#ff7888",
  "#ffc36a",
  "#ac96ff",
  "#95ee79",
  "#72baff",
];
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export function cleanInput(v = {}) {
  if (!v || typeof v !== "object" || Array.isArray(v)) v = {};
  return {
    left: !!v.left,
    right: !!v.right,
    jump: !!v.jump,
    drop: !!v.drop,
    attack: !!v.attack,
    guard: !!v.guard,
    dash: !!v.dash,
    swap: !!v.swap,
    aim: Number.isFinite(v.aim) ? v.aim : 0,
  };
}
