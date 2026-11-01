export const KILLERS = {
  foreman: {
    name: "The Foreman",
    model: "worker",
    weapon: "axe",
    height: 2.05,
    health: 100,
    walk: 4.1,
    sprint: 6.3,
    stamina: 110,
    damage: 32,
    attackDelay: 0.3,
    recovery: 1.2,
    reach: 2.6,
    description:
      "A relentless axe-wielding killer. Punish short routes and block escapes.",
    abilities: [
      {
        id: "rush",
        name: "Shoulder Rush",
        key: "1",
        cooldown: 20,
        description: "Charge forward; the first survivor hit takes 20 damage.",
      },
      {
        id: "trap",
        name: "Snare",
        key: "2",
        cooldown: 24,
        description:
          "Place a visible floor snare. It briefly roots a survivor.",
      },
      {
        id: "focus",
        name: "Relentless",
        key: "3",
        cooldown: 38,
        description: "Recover stamina and move faster for six seconds.",
      },
    ],
  },
  drifter: {
    name: "The Drifter",
    model: "hooded_adventurer",
    weapon: "sword",
    height: 1.95,
    health: 100,
    walk: 4.2,
    sprint: 6.5,
    stamina: 100,
    damage: 24,
    attackDelay: 0.2,
    recovery: 0.85,
    reach: 2.25,
    description:
      "A fast physical hunter with a knife and a short, dangerous pursuit burst.",
    abilities: [
      {
        id: "throw",
        name: "Throwing Blade",
        key: "1",
        cooldown: 16,
        description: "Throw a blade that damages and slows its target.",
      },
      {
        id: "track",
        name: "Blood Trail",
        key: "2",
        cooldown: 25,
        description: "See recent survivor footprints for eight seconds.",
      },
      {
        id: "focus",
        name: "Adrenaline",
        key: "3",
        cooldown: 34,
        description: "Recover stamina and move faster for six seconds.",
      },
    ],
  },
};
export const SURVIVORS = {
  runner: {
    name: "Scout",
    model: "human_survivor",
    health: 95,
    walk: 3.8,
    sprint: 6.8,
    stamina: 105,
    repair: 1,
    ability: {
      id: "secondwind",
      name: "Second Wind",
      key: "Q",
      cooldown: 28,
      description: "Recover 40 stamina and gain a short speed boost.",
    },
    description:
      "Find routes, bait a chase, and escape before your stamina runs out.",
  },
  medic: {
    name: "Medic",
    model: "human_survivor",
    health: 100,
    walk: 3.7,
    sprint: 6.4,
    stamina: 100,
    repair: 1,
    ability: {
      id: "bandage",
      name: "Field Dressing",
      key: "Q",
      cooldown: 30,
      description: "Heal yourself and nearby teammates for 25 health.",
    },
    description:
      "Keep the group alive. Heal a teammate after the killer leaves.",
  },
  engineer: {
    name: "Mechanic",
    model: "human_survivor",
    health: 110,
    walk: 3.5,
    sprint: 6.1,
    stamina: 100,
    repair: 1.15,
    ability: {
      id: "overclock",
      name: "Overclock",
      key: "Q",
      cooldown: 32,
      description: "Repair twice as quickly for six seconds.",
    },
    description:
      "Repair systems faster and finish objectives while teammates distract the killer.",
  },
};
export const SKINS = {
  default: { name: "Original", body: 0xffffff },
  night: { name: "Night Shift", body: 0x829aa5 },
  rust: { name: "Rust", body: 0xc29570 },
};
export const getCharacter = (p) =>
  p.role === "killer"
    ? KILLERS[p.character] || KILLERS.foreman
    : SURVIVORS[p.character] || SURVIVORS.runner;
