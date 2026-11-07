export const W = 3400,
  H = 2400,
  CX = 1700,
  CY = 1200;
export const COLORS = [
  "#eba875",
  "#88cfc6",
  "#d6a1cb",
  "#a8b8ee",
  "#b8ce89",
  "#dfc481",
];
const skill = (name, cooldown, description) => ({
  name,
  cooldown,
  description,
});
export const KITS = {
  swordsman: {
    name: "Swordsman",
    role: "Melee · counterplay",
    color: "#efb48c",
    hp: 135,
    speed: 230,
    primary: "Blade combo",
    attack: 0.34,
    damage: 38,
    range: 120,
    skills: [
      skill("Crescent slash", 5, "Send a piercing blade through your target."),
      skill("Whirlwind", 8, "Drive a spinning cut toward the cursor."),
      skill("Riposte", 10, "Brace with a shield and punish nearby enemies."),
    ],
    ultimate: skill(
      "Blade rush",
      0,
      "Six directed cuts converge at the cursor.",
    ),
  },
  magician: {
    name: "Magician",
    role: "Ranged · support",
    color: "#a9b6f3",
    hp: 105,
    speed: 215,
    primary: "Arcane bolt",
    attack: 0.3,
    damage: 29,
    range: 850,
    ranged: true,
    skills: [
      skill("Arcane barrage", 5, "Release five converging magic bolts."),
      skill(
        "Astral blink",
        7,
        "Blink in your aim direction with brief protection.",
      ),
      skill("Mending circle", 12, "Place a healing circle at the cursor."),
    ],
    ultimate: skill(
      "Meteor",
      0,
      "Call down a charged meteor at your aim point.",
    ),
  },
  defender: {
    name: "Defender",
    role: "Tank · protection",
    color: "#8fd0c0",
    hp: 185,
    speed: 195,
    primary: "Shield bash",
    attack: 0.48,
    damage: 34,
    range: 105,
    skills: [
      skill("Challenge", 7, "Draw the boss toward you and gain 70 shield."),
      skill("Bulwark", 11, "Give nearby allies 45 shield."),
      skill(
        "Retribution",
        12,
        "Brace and strike back with an armored shockwave.",
      ),
    ],
    ultimate: skill(
      "Team barrier",
      0,
      "Grant the party shield and restore health.",
    ),
  },
  ember: {
    name: "Fire Knight",
    role: "Fire damage",
    color: "#ffb16c",
    hp: 125,
    speed: 225,
    primary: "Flame edge",
    attack: 0.38,
    damage: 37,
    range: 135,
    skills: [
      skill("Flame lance", 6, "Hurl a narrow lance of fire."),
      skill("Ember step", 8, "Dash through enemies, leaving a burning impact."),
      skill("Cinder ring", 11, "Raise a fire eruption at the cursor."),
    ],
    ultimate: skill("Meteor", 0, "A concentrated meteor strikes your target."),
  },
  frost: {
    name: "Ice Guardian",
    role: "Ice and shields",
    color: "#9cdaef",
    hp: 145,
    speed: 205,
    primary: "Ice shard",
    attack: 0.38,
    damage: 33,
    range: 850,
    ranged: true,
    skills: [
      skill("Crystal lance", 6, "Pierce enemies with a glacial spear."),
      skill("Crystal ward", 10, "Shield allies around you."),
      skill("Frost nova", 11, "Shatter ice spikes at the cursor."),
    ],
    ultimate: skill(
      "Whiteout",
      0,
      "A lingering blizzard strikes your target repeatedly.",
    ),
  },
  storm: {
    name: "Storm Golem",
    role: "Lightning damage",
    color: "#c0afff",
    hp: 115,
    speed: 240,
    primary: "Static bolt",
    attack: 0.31,
    damage: 29,
    range: 850,
    ranged: true,
    skills: [
      skill(
        "Chain surge",
        6,
        "A lightning strike arcs between nearby enemies.",
      ),
      skill("Static blink", 7, "Blink through danger with brief protection."),
      skill("Storm field", 12, "Place four lightning pulses at the cursor."),
    ],
    ultimate: skill(
      "Thunderstrike",
      0,
      "Strike the cursor position and energize the party.",
    ),
  },
  eclipse: {
    name: "Rift Guardian",
    role: "Void damage",
    color: "#e8a3df",
    hp: 130,
    speed: 220,
    primary: "Crescent scythe",
    attack: 0.43,
    damage: 43,
    range: 145,
    skills: [
      skill("Void spear", 6, "Launch a piercing spear of dark energy."),
      skill("Gravity strike", 9, "Crush foes at your aim point."),
      skill("Veil", 12, "Protect nearby allies with a void barrier."),
    ],
    ultimate: skill(
      "Singularity",
      0,
      "Create a pulsing gravitational collapse.",
    ),
  },
};
export const DEFAULT_KITS = ["swordsman", "magician", "defender"];
export const BOSSES = [
  {
    id: "ember",
    name: "FIRE KNIGHT",
    subtitle: "Avoid the charge and sword sweeps.",
    title: "Volcanic Forge",
    color: "#ffb16c",
    hp: 18000,
    phases: 3,
  },
  {
    id: "frost",
    name: "ICE GUARDIAN",
    subtitle: "Watch the ice fissures and crystals.",
    title: "Frozen Reservoir",
    color: "#9cdaef",
    hp: 26000,
    phases: 3,
  },
  {
    id: "storm",
    name: "STORM GOLEM",
    subtitle: "Move before the lightning lands.",
    title: "Power Station",
    color: "#c0afff",
    hp: 36000,
    phases: 3,
  },
  {
    id: "eclipse",
    name: "RIFT GUARDIAN",
    subtitle: "Stay out of the rift. Find the safe zones.",
    title: "Rift Ruins",
    color: "#e8a3df",
    hp: 48000,
    phases: 4,
  },
];
export const ATTACK_NAMES = {
  ember: [
    "Slam combo",
    "Fire volley",
    "Flame ring",
    "Sword sweep",
    "Charge",
    "Reinforcements",
    "Lava burst",
    "Cross slash",
  ],
  frost: [
    "Ice fissure",
    "Shard volley",
    "Ice ring",
    "Ice wall",
    "Ice charge",
    "Crystals",
    "Freeze field",
    "Shatter",
  ],
  storm: [
    "Lightning strikes",
    "Bolt fan",
    "Arc ring",
    "Beam",
    "Blink strike",
    "Sentries",
    "Safe zones",
    "Power surge",
  ],
  eclipse: [
    "Void marks",
    "Void spears",
    "Void ring",
    "Rift beam",
    "Warp strike",
    "Echoes",
    "Gravity field",
    "Rift cross",
  ],
};
export const PHASE_NAMES = {
  ember: ["Armored", "Burning", "Broken armor"],
  frost: ["Crystal guard", "Frozen floor", "Shattered crown"],
  storm: ["Charged", "Overload", "Unstable"],
  eclipse: ["Veiled", "Rift", "Collapse", "Final form"],
};
export const DEFAULT_BINDS = {
  up: "KeyW",
  down: "KeyS",
  left: "KeyA",
  right: "KeyD",
  attack: "Mouse0",
  guard: "Mouse2",
  skill1: "KeyQ",
  skill2: "KeyE",
  skill3: "KeyR",
  ultimate: "KeyG",
  dash: "Space",
  revive: "KeyF",
  bag: "KeyB",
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
  const o = {};
  for (const k of Object.keys(DEFAULT_BINDS)) o[k] = !!v[k];
  o.autoFire = v.autoFire === true;
  o.aim = Number.isFinite(v.aim) ? v.aim : 0;
  o.aimX = Number.isFinite(v.aimX) ? clamp(v.aimX, 70, W - 70) : CX;
  o.aimY = Number.isFinite(v.aimY) ? clamp(v.aimY, 140, H - 70) : CY;
  return o;
}
export function confine(p) {
  p.x = clamp(p.x, 170, W - 170);
  p.y = clamp(p.y, 200, H - 170);
}
export function zoneContains(z, p) {
  const d = Math.hypot(p.x - z.x, p.y - z.y);
  if (z.shape === "donut")
    return (
      d < z.r &&
      !(z.safes || [{ x: z.safeX, y: z.safeY, r: z.safeR }]).some(
        (s) => Math.hypot(p.x - s.x, p.y - s.y) <= s.r,
      )
    );
  if (z.shape === "cone") {
    const angle = Math.atan2(p.y - z.y, p.x - z.x);
    return (
      d < z.r + 12 && Math.cos(angle - z.angle) > Math.cos(z.spread || 0.7)
    );
  }
  if (z.shape === "beam") {
    const x = p.x - z.x,
      y = p.y - z.y,
      along = x * Math.cos(z.angle) + y * Math.sin(z.angle),
      across = -x * Math.sin(z.angle) + y * Math.cos(z.angle);
    return (
      Math.abs(along) < z.length / 2 && Math.abs(across) < z.width / 2 + 12
    );
  }
  return d < z.r + 12;
}

export const ARENAS = [
  {
    name: "Volcanic Forge",
    background: "#191b21",
    floor: "#363137",
    accent: "#d18c61",
    hazards: [
      { kind: "lava", x: CX - 620, y: CY - 260, r: 190 },
      { kind: "lava", x: CX + 620, y: CY + 260, r: 190 },
    ],
  },
  {
    name: "Frozen Reservoir",
    background: "#121d29",
    floor: "#304151",
    accent: "#8cbcd0",
    hazards: [
      { kind: "ice", x: CX - 560, y: CY + 330, r: 250 },
      { kind: "ice", x: CX + 560, y: CY - 330, r: 250 },
    ],
  },
  {
    name: "Power Station",
    background: "#171b2a",
    floor: "#303649",
    accent: "#b3a6cf",
    hazards: [
      {
        kind: "arc",
        shape: "beam",
        x: CX - 700,
        y: CY,
        angle: 0,
        length: 650,
        width: 95,
      },
      {
        kind: "arc",
        shape: "beam",
        x: CX + 700,
        y: CY,
        angle: 0,
        length: 650,
        width: 95,
      },
    ],
  },
  {
    name: "Rift Ruins",
    background: "#181923",
    floor: "#343240",
    accent: "#bc8bb9",
    hazards: [{ kind: "rift", x: CX, y: CY, r: 155 }],
  },
];
export const BOT_DAMAGE = 0.42;
