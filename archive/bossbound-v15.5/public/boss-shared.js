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
      skill(
        "Flame Rend",
        7,
        "Dash forward into a sweeping slash. The slash burns for 3 seconds.",
      ),
      skill(
        "Heat Wave",
        12,
        "Ignite a large aimed area with low fire damage over 8 seconds.",
      ),
      skill(
        "Scorching Combo",
        16,
        "A randomized chain of dashes, slashes and fire blades. Timed key prompts empower the remaining attacks.",
      ),
    ],
    ultimate: skill(
      "Incineration",
      0,
      "Anchor yourself for a forward blast and 5 seconds of afterburn. Take 1.5× damage while casting.",
    ),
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
      skill(
        "Ice wall",
        10,
        "Block enemy projectiles with a wall at the cursor.",
      ),
      skill(
        "Frost nova",
        11,
        "Shatter chilled enemies for bonus damage at the cursor.",
      ),
    ],
    ultimate: skill(
      "Whiteout",
      0,
      "Freeze enemies at the cursor for five seconds.",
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
      skill(
        "Storm field",
        12,
        "Place a sentry that zaps nearby enemies for six seconds.",
      ),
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
      skill(
        "Gravity strike",
        9,
        "Damage enemies in a vortex. Only minions are pulled.",
      ),
      skill("Veil", 12, "Phase through attacks and move faster for a moment."),
    ],
    ultimate: skill(
      "Singularity",
      0,
      "Create a damaging vortex that pulls minions into its core.",
    ),
  },
};
// Earned kits have separate combat rules, not only elemental artwork.
Object.assign(KITS, {
  thorn: {
    name: "Thorn Matriarch",
    role: "Traps and lifesteal",
    color: "#a6cf83",
    hp: 125,
    speed: 220,
    primary: "Seed dart",
    attack: 0.42,
    damage: 27,
    range: 800,
    ranged: true,
    skills: [
      skill("Bramble trap", 7, "Plant a snaring trap at the cursor."),
      skill("Leech", 9, "Drain health from the enemy under the cursor."),
      skill("Thorn wall", 12, "Grow a wall that blocks enemy projectiles."),
    ],
    ultimate: skill(
      "Overgrowth",
      0,
      "Grow six damaging roots around the cursor.",
    ),
  },
  iron: {
    name: "Iron Behemoth",
    role: "Charge and counter",
    color: "#d6b581",
    hp: 175,
    speed: 195,
    primary: "Hammer",
    attack: 0.6,
    damage: 60,
    range: 140,
    skills: [
      skill("Ram", 7, "Charge through enemies toward the mouse."),
      skill("Counter stance", 10, "Return incoming damage for two seconds."),
      skill("Shock rail", 12, "A narrow line of sequential ground impacts."),
    ],
    ultimate: skill(
      "Siege stance",
      0,
      "Gain armor and triple hammer damage for eight seconds.",
    ),
  },
  tide: {
    name: "Tide Leviathan",
    role: "Returning shots and currents",
    color: "#7fd6cf",
    hp: 130,
    speed: 225,
    primary: "Water blade",
    attack: 0.44,
    damage: 32,
    range: 850,
    ranged: true,
    skills: [
      skill(
        "Returning wave",
        7,
        "A piercing wave returns to you for a second hit.",
      ),
      skill(
        "Undertow",
        10,
        "Pull minions toward the cursor and strike the area.",
      ),
      skill("Water step", 9, "Dash and leave a healing pool behind."),
    ],
    ultimate: skill(
      "Tidal sweep",
      0,
      "Send three broad returning waves toward the mouse.",
    ),
  },
  sand: {
    name: "Sand Wraith",
    role: "Decoys and delayed strikes",
    color: "#e2ca92",
    hp: 115,
    speed: 245,
    primary: "Glass needle",
    attack: 0.3,
    damage: 26,
    range: 900,
    ranged: true,
    skills: [
      skill(
        "Afterimage",
        8,
        "Dash toward the mouse and leave an attacking decoy.",
      ),
      skill("Glass mine", 9, "Place a proximity mine at the cursor."),
      skill(
        "Sand lance",
        11,
        "A fast narrow shot pierces every enemy in its path.",
      ),
    ],
    ultimate: skill(
      "Mirage army",
      0,
      "Three temporary copies fire toward your cursor.",
    ),
  },
});
export const DEFAULT_KITS = ["swordsman", "magician", "defender"];
export const BOSSES = [
  {
    id: "ember",
    name: "FIRE KNIGHT",
    subtitle: "Avoid the charge and sword sweeps.",
    title: "Volcanic Forge",
    color: "#ffb16c",
    hp: 12150,
    phases: 3,
  },
  {
    id: "frost",
    name: "ICE GUARDIAN",
    subtitle: "Watch the ice fissures and crystals.",
    title: "Frozen Reservoir",
    color: "#9cdaef",
    hp: 17550,
    phases: 3,
  },
  {
    id: "storm",
    name: "STORM GOLEM",
    subtitle: "Move before the lightning lands.",
    title: "Power Station",
    color: "#c0afff",
    hp: 24300,
    phases: 3,
  },
  {
    id: "eclipse",
    name: "RIFT GUARDIAN",
    subtitle: "Stay out of the rift. Find the safe zones.",
    title: "Rift Ruins",
    color: "#e8a3df",
    hp: 32400,
    phases: 4,
  },
];
BOSSES.push(
  {
    id: "thorn",
    name: "THORN MATRIARCH",
    subtitle: "Carry burning seeds to the three roots.",
    title: "Overgrown Conservatory",
    color: "#a6cf83",
    hp: 34500,
    phases: 3,
  },
  {
    id: "iron",
    name: "IRON BEHEMOTH",
    subtitle: "Lure its charge into the anchor pylons.",
    title: "Siege Foundry",
    color: "#d6b581",
    hp: 36750,
    phases: 3,
  },
  {
    id: "tide",
    name: "TIDE LEVIATHAN",
    subtitle: "Drain the flood before attacking the exposed core.",
    title: "Sunken Causeway",
    color: "#7fd6cf",
    hp: 39000,
    phases: 3,
  },
  {
    id: "sand",
    name: "SAND WRAITH",
    subtitle: "Strike the real seal when its mark is revealed.",
    title: "Buried Observatory",
    color: "#e2ca92",
    hp: 41250,
    phases: 4,
  },
);
export const ATTACK_NAMES = {
  ember: [
    "Twin cleave",
    "Furnace volley",
    "Execution",
    "Sword fault",
    "Lunge",
    "Ash guard",
    "Forge eruption",
    "Furnace collapse",
  ],
  frost: [
    "Frozen corridors",
    "Pincer shards",
    "Crystal prison",
    "Fracture line",
    "Glacial pursuit",
    "Memory sentinels",
    "Crownfall",
    "Archive shatter",
  ],
  storm: [
    "Conductive pursuit",
    "Capacitor burst",
    "Ground fault",
    "Scanning beams",
    "Arc transit",
    "Coil motes",
    "Split circuit",
    "Reactor overload",
  ],
  eclipse: [
    "Paired ruptures",
    "Portal ambush",
    "Delayed collapse",
    "Severed space",
    "Reverse crossing",
    "Rift hounds",
    "Gravity wells",
    "World incision",
  ],
  thorn: [
    "Root pursuit",
    "Pod spit",
    "Root prison",
    "Hedgerow",
    "Burrow",
    "Sporelings",
    "Strangling branches",
    "Canopy rupture",
  ],
  iron: [
    "Hammerfall",
    "Shrapnel",
    "Pile driver",
    "Rail cannon",
    "Ram",
    "Drones",
    "Mortar grid",
    "Siege barrage",
  ],
  tide: [
    "Geysers",
    "Crest blades",
    "Rolling breakers",
    "Rip current",
    "Breach",
    "Reef guards",
    "Split flood",
    "Deepwater surge",
  ],
  sand: [
    "False blades",
    "Falling needles",
    "False execution",
    "Reflected sun",
    "Time echoes",
    "Shades",
    "Dune collapse",
    "Hourfall",
  ],
};
export const PHASE_NAMES = {
  ember: ["Armored", "Burning", "Broken armor"],
  frost: ["Crystal guard", "Frozen floor", "Shattered crown"],
  storm: ["Charged", "Overload", "Unstable"],
  eclipse: ["Veiled", "Rift", "Collapse", "Final form"],
};
Object.assign(PHASE_NAMES, {
  thorn: ["Bark armor", "Wild growth", "Heartwood"],
  iron: ["Anchored", "Siege engine", "Reactor"],
  tide: ["Submerged", "High tide", "Exposed heart"],
  sand: ["Mirage", "Shifting sands", "False sun", "True form"],
});
export const DEFAULT_BINDS = {
  up: "KeyW",
  down: "KeyS",
  left: "KeyA",
  right: "KeyD",
  attack: "Mouse0",
  guard: "Mouse2",
  skill1: "Digit1",
  skill2: "Digit2",
  skill3: "Digit3",
  ultimate: "KeyG",
  dash: "Space",
  dodgeLeft: "KeyQ",
  dodgeRight: "KeyE",
  revive: "KeyF",
  bag: "KeyB",
};
export function loadBinds(saved = {}) {
  const binds = { ...DEFAULT_BINDS },
    explicit = new Set();
  const old = { skill1: "KeyQ", skill2: "KeyE", skill3: "KeyR" };
  for (const k of Object.keys(binds))
    if (typeof saved.binds?.[k] === "string") {
      if ((saved.bindVersion || 0) < 2 && old[k] === saved.binds[k]) continue;
      binds[k] = saved.binds[k];
      explicit.add(k);
    }
  const preferred = {
    dodgeLeft: "BracketLeft",
    dodgeRight: "BracketRight",
    skill1: "Digit4",
    skill2: "Digit5",
    skill3: "Digit6",
  };
  for (const k of Object.keys(binds))
    if (
      !explicit.has(k) &&
      Object.entries(binds).some(([other, v]) => other !== k && v === binds[k])
    ) {
      binds[k] = [
        preferred[k],
        "BracketLeft",
        "BracketRight",
        "KeyZ",
        "KeyX",
        "KeyC",
        "Digit4",
        "Digit5",
        "Digit6",
        "KeyT",
        "KeyP",
        ...Array.from(
          { length: 26 },
          (_, i) => "Key" + String.fromCharCode(65 + i),
        ),
      ].find((v) => v && !Object.values(binds).includes(v));
    }
  return binds;
}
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

ARENAS.push(
  {
    name: "Overgrown Conservatory",
    background: "#14241c",
    floor: "#304239",
    accent: "#a6cf83",
    hazards: [],
  },
  {
    name: "Siege Foundry",
    background: "#24201a",
    floor: "#454039",
    accent: "#d6b581",
    hazards: [],
  },
  {
    name: "Sunken Causeway",
    background: "#122d34",
    floor: "#34545c",
    accent: "#7fd6cf",
    hazards: [],
  },
  {
    name: "Buried Observatory",
    background: "#302a20",
    floor: "#5c5141",
    accent: "#e2ca92",
    hazards: [],
  },
);

export function bossSelection(value) {
  if (!Array.isArray(value)) return [];
  return [
    ...new Set(
      value.filter(
        (id) => typeof id === "string" && BOSSES.some((b) => b.id === id),
      ),
    ),
  ].slice(0, BOSSES.length);
}
export function shuffleBosses(
  ids = BOSSES.map((b) => b.id),
  random = Math.random,
) {
  const result = bossSelection(ids);
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
export const BOSS_ULTIMATES = {
  ember: "Furnace collapse",
  frost: "Absolute zero",
  storm: "Reactor overload",
  eclipse: "Rift collapse",
  thorn: "Strangling canopy",
  iron: "Siege barrage",
  tide: "Deepwater surge",
  sand: "False sun",
};

export const DIFFICULTIES = {
  easy: {
    name: "Easy",
    hp: 0.8,
    damage: 0.65,
    cadence: 1.25,
    warning: 1.2,
    reward: 80,
  },
  normal: {
    name: "Normal",
    hp: 1,
    damage: 0.85,
    cadence: 1.1,
    warning: 1.05,
    reward: 100,
  },
  hard: {
    name: "Hard",
    hp: 1.2,
    damage: 1.15,
    cadence: 0.9,
    warning: 0.9,
    reward: 130,
  },
};
export const UPGRADE_STATS = {
  power: { name: "Damage", step: 0.08 },
  vitality: { name: "Health", step: 0.12 },
  agility: { name: "Speed", step: 0.04 },
};
export const ALTERNATE_MOVES = {
  swordsman: [
    skill("Grapple cut", 8, "Dash toward your aim and strike nearby foes."),
    skill("Parry stance", 10, "Return incoming boss damage for two seconds."),
  ],
  magician: [
    skill("Arcane sentry", 12, "Place a magic sentry at the cursor."),
    skill("Phase wall", 10, "Place a projectile-blocking barrier."),
  ],
  defender: [
    skill("Shield throw", 7, "Throw a piercing shield that returns."),
    skill("Rescue dash", 10, "Dash toward your aim and protect nearby allies."),
  ],
  ember: [
    skill("Fire trap", 8, "A proximity trap erupts when an enemy approaches."),
    skill("Backdraft", 11, "Pull minions together and ignite the cursor."),
  ],
  frost: [
    skill("Ice snare", 8, "Snare an enemy in a freezing trap."),
    skill("Frozen step", 9, "Blink and leave ice spikes behind."),
  ],
  storm: [
    skill("Rail bolt", 8, "A fast narrow shot pierces enemies."),
    skill("Pulse grenade", 10, "A delayed lightning blast at the cursor."),
  ],
  eclipse: [
    skill(
      "Exchange",
      10,
      "Swap with a minion, or blink beside a targeted boss.",
    ),
    skill(
      "Rift trap",
      12,
      "A field that pulls minions before a delayed detonation.",
    ),
  ],
  thorn: [
    skill("Bloom", 12, "Grow a small healing pool."),
    skill("Thorn volley", 8, "Throw three piercing thorns toward your aim."),
  ],
  iron: [
    skill("Magnetic pull", 10, "Pull nearby minions toward the cursor."),
    skill("Mortar", 12, "Launch a delayed shell at the cursor."),
  ],
  tide: [
    skill("Reef wall", 10, "Raise a wall that blocks projectiles."),
    skill("Surge", 9, "Gain speed and a small shield."),
  ],
  sand: [
    skill("Ambush", 10, "Place a firing decoy and a nearby trap."),
    skill(
      "Glass crossfire",
      9,
      "Launch crossing glass lances from the cursor.",
    ),
  ],
};
const EXTRA_MOVES = {
  swordsman: [
    skill("Rising cut", 8, "Two advancing cuts follow your mouse direction."),
    skill("Blade guard", 12, "Briefly block and reflect enemy projectiles."),
  ],
  magician: [
    skill("Comet shard", 9, "A piercing bolt followed by an aimed impact."),
    skill("Mana drain", 10, "An aimed hit restores ultimate charge."),
  ],
  defender: [
    skill(
      "Anchor slam",
      10,
      "A close slam slows enemies and grants a small shield.",
    ),
    skill("Rally", 13, "Heal and briefly speed up nearby allies."),
  ],
  ember: [
    skill("Spark barrage", 8, "Three piercing fire bolts follow your aim."),
    skill(
      "Scorch brand",
      12,
      "Mark the enemy at the cursor for damage over time.",
    ),
  ],
  frost: [
    skill("Hail burst", 9, "Three shards briefly chill enemies."),
    skill("Ice cocoon", 12, "Gain a shield and leave a small healing pool."),
  ],
  storm: [
    skill("Thunder dash", 9, "Blink forward and strike along your path."),
    skill("Chain mine", 12, "A proximity mine arcs to nearby enemies."),
  ],
  eclipse: [
    skill(
      "Rift return",
      10,
      "Place an anchor, then cast again to return to it.",
    ),
    skill("Void cleave", 10, "A narrow crushing strike along your mouse aim."),
  ],
  thorn: [
    skill("Venom mark", 10, "Aimed poison damages an enemy for five seconds."),
    skill("Bark guard", 12, "A short barrier follows and protects you."),
  ],
  iron: [
    skill("Hammer throw", 9, "A heavy piercing hammer returns to you."),
    skill("Overclock", 14, "Briefly attack and move faster."),
  ],
  tide: [
    skill("Foam prison", 10, "Place a trap that slows an approaching enemy."),
    skill("Wave crest", 12, "Push foes away and heal nearby allies."),
  ],
  sand: [
    skill("Dune blink", 9, "Blink toward the mouse and leave a short decoy."),
    skill(
      "Sand tether",
      11,
      "An aimed strike slows the enemy under the cursor.",
    ),
  ],
};
for (const [kit, moves] of Object.entries(EXTRA_MOVES))
  ALTERNATE_MOVES[kit].push(...moves);
for (const [kit, moves] of Object.entries(ALTERNATE_MOVES))
  moves.forEach((move, i) => (move.id = kit + "-alt-" + i));
export function equippedSkills(p) {
  return KITS[p.kit].skills.map(
    (base, i) =>
      ALTERNATE_MOVES[p.kit]?.find((m) => m.id === p.skillSlots?.[i]) || base,
  );
}

export const REVIVE_SECONDS = 1.25;
export function cleanUsername(value) {
  return typeof value === "string"
    ? value
        .normalize("NFKC")
        .replace(/[<>\x00-\x1f]/g, "")
        .trim()
        .replace(/\s+/g, " ")
        .slice(0, 18)
    : "";
}
export function usernameKey(value) {
  return cleanUsername(value).toLocaleLowerCase("en-US");
}
export const OBJECTIVE_TITLES = {
  ember: "OPEN THE VALVES",
  frost: "BREAK THE LIT LOCK",
  storm: "CHARGE THE RELAYS",
  eclipse: "RETURN THE CRYSTALS",
  thorn: "BURN THE ROOTS",
  iron: "BREAK THE ANCHORS",
  tide: "DRAIN THE FLOOD",
  sand: "FIND THE REAL SEAL",
};

export const BOSS_PALETTES = {
  ember: {
    dark: "#231c26",
    plate: "#493039",
    edge: "#ad645a",
    core: "#ff654a",
    bone: "#e3c5a0",
  },
  frost: {
    dark: "#182536",
    plate: "#37516a",
    edge: "#82acbd",
    core: "#a9efff",
    bone: "#d8edf0",
  },
  storm: {
    dark: "#232332",
    plate: "#444655",
    edge: "#837b99",
    core: "#c9f575",
    bone: "#c9d3bf",
  },
  eclipse: {
    dark: "#211b32",
    plate: "#46334f",
    edge: "#9674b1",
    core: "#e47ce8",
    bone: "#ddd0d9",
  },
  thorn: {
    dark: "#202b23",
    plate: "#45533a",
    edge: "#897359",
    core: "#c0d879",
    bone: "#d0bda0",
  },
  iron: {
    dark: "#27262b",
    plate: "#555053",
    edge: "#a48b6f",
    core: "#ff9c58",
    bone: "#c6b59d",
  },
  tide: {
    dark: "#162a37",
    plate: "#30515d",
    edge: "#6c9695",
    core: "#6ae5d6",
    bone: "#c6d7c3",
  },
  sand: {
    dark: "#292631",
    plate: "#61523f",
    edge: "#b49b70",
    core: "#f0cf83",
    bone: "#dfd1ab",
  },
};
for (const b of BOSSES) {
  b.color = BOSS_PALETTES[b.id].core;
  KITS[b.id].color = b.color;
}
