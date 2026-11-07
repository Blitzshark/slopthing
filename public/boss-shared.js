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
      "Blade judgement",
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
      "Astral descent",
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
      "Aegis covenant",
      0,
      "Grant the party shield and restore health.",
    ),
  },
  ember: {
    name: "Cinder Sovereign",
    role: "Boss soul · flameblade",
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
    ultimate: skill("Sunfall", 0, "A concentrated meteor strikes your target."),
  },
  frost: {
    name: "Glacial Warden",
    role: "Boss soul · frostguard",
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
    name: "Tempest Idol",
    role: "Boss soul · lightning",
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
      "Thunderclap",
      0,
      "Strike the cursor position and energize the party.",
    ),
  },
  eclipse: {
    name: "Eclipse Archon",
    role: "Boss soul · voidweaver",
    color: "#e8a3df",
    hp: 130,
    speed: 220,
    primary: "Crescent scythe",
    attack: 0.43,
    damage: 43,
    range: 145,
    skills: [
      skill("Void spear", 6, "Launch a piercing spear of dark energy."),
      skill("Gravitic rupture", 9, "Crush foes at your aim point."),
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
    name: "CINDER SOVEREIGN",
    subtitle: "The throne burns with its king.",
    title: "The Ashen Court",
    color: "#ffb16c",
    hp: 4200,
    phases: 3,
  },
  {
    id: "frost",
    name: "GLACIAL WARDEN",
    subtitle: "Every heartbeat becomes a fracture.",
    title: "Cathedral of Rime",
    color: "#9cdaef",
    hp: 5600,
    phases: 3,
  },
  {
    id: "storm",
    name: "TEMPEST IDOL",
    subtitle: "The sky has chosen its executioner.",
    title: "Sanctum of Thunder",
    color: "#c0afff",
    hp: 7200,
    phases: 3,
  },
  {
    id: "eclipse",
    name: "ECLIPSE ARCHON",
    subtitle: "The last light belongs to no one.",
    title: "The Hollow Zenith",
    color: "#e8a3df",
    hp: 9000,
    phases: 4,
  },
];
export const ATTACK_NAMES = {
  ember: [
    "Cinderfall",
    "Blazing fan",
    "Solar wheel",
    "King's cleave",
    "Furnace charge",
    "Ashen sentries",
    "The floor burns",
    "Cross of ruin",
  ],
  frost: [
    "Crystal burial",
    "Shatter volley",
    "Winter halo",
    "Glacial divide",
    "Fracture rush",
    "Rime echoes",
    "White silence",
    "Frozen cross",
  ],
  storm: [
    "Thunder marks",
    "Arc barrage",
    "Storm orbit",
    "Heaven split",
    "Lightning rush",
    "Static echoes",
    "Eye of the storm",
    "Crosscurrent",
  ],
  eclipse: [
    "Falling stars",
    "Umbral volley",
    "Event horizon",
    "World sever",
    "Void pursuit",
    "Hollow echoes",
    "Last sanctuary",
    "Eclipse lattice",
  ],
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
