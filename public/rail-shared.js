export const WORLD_H = 1080,
  TRACK_Y = 650,
  WORLD_W = 100000;
export const COLORS = [
  "#e9b56c",
  "#6ec6bb",
  "#e18a85",
  "#a4a0d4",
  "#9db875",
  "#7eadd5",
];
export const WEAPONS = {
  revolver: {
    name: "Revolver",
    clip: 6,
    damage: 34,
    cooldown: 0.27,
    reload: 1.05,
    speed: 1150,
    spread: 0.02,
    pellets: 1,
    range: 1000,
  },
  rifle: {
    name: "Repeater",
    clip: 12,
    damage: 30,
    cooldown: 0.16,
    reload: 1.5,
    speed: 1400,
    spread: 0.04,
    pellets: 1,
    range: 1200,
  },
  shotgun: {
    name: "Coach gun",
    clip: 4,
    damage: 17,
    cooldown: 0.72,
    reload: 1.6,
    speed: 1100,
    spread: 0.25,
    pellets: 7,
    range: 560,
  },
};
export const STAGES = [
  {
    name: "Ember Badlands",
    subtitle: "Riders on the red horizon",
    boss: "rider",
    bossName: "THE IRON RIDER",
    color: "#dbac77",
    weather: "clear",
    duration: 45,
  },
  {
    name: "The Drowned Reach",
    subtitle: "Something is keeping pace",
    boss: "mire",
    bossName: "HEART OF THE MIRE",
    color: "#92c9ae",
    weather: "mist",
    duration: 50,
  },
  {
    name: "Stormbreak Viaduct",
    subtitle: "No brakes. No way back.",
    boss: "engine",
    bossName: "THE STORM ENGINE",
    color: "#aaa2dd",
    weather: "storm",
    duration: 55,
  },
];
export const POWERS = {
  overdrive: {
    name: "Overdrive",
    description: "Double firing speed for 14 seconds.",
    color: "#f0b567",
    duration: 14,
  },
  piercing: {
    name: "Ghost rounds",
    description: "Shots pierce three targets for 16 seconds.",
    color: "#a5badf",
    duration: 16,
  },
  shock: {
    name: "Chain lightning",
    description: "Hits arc to nearby enemies for 14 seconds.",
    color: "#b4a1ec",
    duration: 14,
  },
  barrier: {
    name: "Aegis",
    description: "Gain 60 points of personal shield.",
    color: "#87d6c2",
    duration: 0,
  },
  repair: {
    name: "Field repair",
    description: "Restore 70 train hull.",
    color: "#a8c985",
    duration: 0,
  },
};
export const UPGRADES = {
  hull: {
    name: "Reinforced plating",
    description: "+100 maximum train hull. Restore 150 hull.",
    icon: "▣",
  },
  damage: {
    name: "Match-grade rounds",
    description: "The entire crew deals 18% more damage.",
    icon: "↗",
  },
  medic: {
    name: "Field hospital",
    description: "+20 maximum health and one extra medical kit.",
    icon: "+",
  },
  shield: {
    name: "Arc shielding",
    description: "Everyone gains 50 shield at each stage.",
    icon: "◇",
  },
  coolant: {
    name: "Pressure regulators",
    description: "Emergency deadlines last 7 seconds longer.",
    icon: "◷",
  },
};
export const TASKS = {
  boiler: {
    name: "VENT PRESSURE",
    description: "Release the safety valve",
    offset: 155,
    color: "#f0b469",
  },
  furnace: {
    name: "STOKE THE FURNACE",
    description: "Keep the engine turning",
    offset: 0,
    color: "#e3a378",
  },
  breach: {
    name: "PATCH THE BRAKE LINE",
    description: "Seal the damaged coupling",
    offset: -175,
    color: "#93c6c2",
  },
  fire: {
    name: "EXTINGUISH THE FIRE",
    description: "Save the cargo wagon",
    offset: -340,
    color: "#e78670",
  },
  signal: {
    name: "RESET THE RELAY",
    description: "Clear the signal interference",
    offset: -485,
    color: "#b6a5d8",
  },
};
export const ITEM_INFO = Object.fromEntries(
  Object.entries(POWERS).map(([k, v]) => [k, { name: v.name, color: v.color }]),
);
export const DEFAULT_BINDS = {
  up: "KeyW",
  down: "KeyS",
  left: "KeyA",
  right: "KeyD",
  fire: "Mouse0",
  interact: "KeyE",
  reload: "KeyR",
  heal: "KeyQ",
  sprint: "ShiftLeft",
};
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export function randomSource(seed) {
  let n = seed >>> 0;
  return () => {
    n += 0x6d2b79f5;
    let t = n;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function cleanInput(v) {
  if (!v || typeof v !== "object") v = {};
  const out = {};
  for (const k of Object.keys(DEFAULT_BINDS)) out[k] = !!v[k];
  out.aim = Number.isFinite(v.aim) ? v.aim : 0;
  out.slot = Number.isInteger(v.slot) && v.slot >= 0 && v.slot < 3 ? v.slot : 0;
  return out;
}
export function segmentHit(a, b, r) {
  let lo = 0,
    hi = 1;
  for (const [s, d, m, M] of [
    [a.x, b.x - a.x, r.x, r.x + r.w],
    [a.y, b.y - a.y, r.y, r.y + r.h],
  ]) {
    if (Math.abs(d) < 1e-8) {
      if (s < m || s > M) return null;
    } else {
      let t = (m - s) / d,
        u = (M - s) / d;
      if (t > u) [t, u] = [u, t];
      lo = Math.max(lo, t);
      hi = Math.min(hi, u);
      if (lo > hi) return null;
    }
  }
  return lo;
}
export function onTrain(p, t, pad = 0) {
  return (
    p.x >= t.x - 550 - pad &&
    p.x <= t.x + 235 + pad &&
    Math.abs(p.y - TRACK_Y) <= 66 + pad
  );
}
export function nearEngine(p, t) {
  return Math.abs(p.x - t.x - 155) < 75;
}
export function makeWorld(seed) {
  const rand = randomSource(seed),
    props = [],
    stations = [];
  for (let i = 0; i < 100; i++) {
    const x = 480 + i * 1000;
    stations.push({
      x,
      name: STAGES[Math.floor(i / 8) % 3].name,
      index: Math.floor(i / 8) % 6,
      biome: ["grassland", "desert", "graveyard", "quarry", "marsh", "ruins"][
        Math.floor(i / 8) % 6
      ],
    });
    for (let j = 0; j < 12; j++)
      props.push({
        id: i * 12 + j,
        type: [
          "rock",
          "cactus",
          "deadtree",
          "grave",
          "wagon",
          "ore",
          "reeds",
          "obelisk",
        ][Math.floor(rand() * 8)],
        x: x - 500 + rand() * 1000,
        y: rand() < 0.5 ? 50 + rand() * 450 : 800 + rand() * 230,
        w: 35,
        h: 28,
      });
  }
  return { seed, buildings: [], colliders: [], props, stations, loot: [] };
}
