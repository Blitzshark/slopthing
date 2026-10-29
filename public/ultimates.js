export const ULTIMATES = Object.freeze({
  grenade: {
    name: "CLUSTER DISRUPTOR",
    description:
      "Launch five staggered fragmentation charges in a forward fan.",
    duration: 3,
    kind: "cluster",
  },
  pistol: {
    name: "TARGET EXECUTION",
    description: "Six guided critical shots against visible enemies.",
    duration: 6,
    charges: 6,
    kind: "lock",
    damage: 1.5,
  },
  akm: {
    name: "DRAGON ROUNDS",
    description: "Incendiary rounds burn enemies for eight seconds.",
    duration: 8,
    kind: "burn",
  },
  sniper: {
    name: "RAIL LANCE",
    description: "Three overcharged rounds pierce players and cover.",
    duration: 8,
    charges: 3,
    kind: "pierce",
    damage: 1.7,
  },
  shotgun: {
    name: "SEISMIC BREACH",
    description: "Release a shockwave and empower three explosive shells.",
    duration: 8,
    charges: 3,
    kind: "breach",
  },
  m21: {
    name: "PULSE OVERWATCH",
    description: "Reveal enemies to your team and fire five boosted rounds.",
    duration: 10,
    charges: 5,
    kind: "reveal",
    damage: 1.35,
  },
  mdr: {
    name: "PHASE STEP",
    description:
      "Blink forward through open space, reload and briefly phase out of damage.",
    duration: 1.2,
    kind: "blink",
  },
  mk14: {
    name: "CHAIN LIGHTNING",
    description: "Six shots arc to nearby enemies in sight.",
    duration: 8,
    charges: 6,
    kind: "chain",
  },
  mpx: {
    name: "OVERDRIVE",
    description:
      "Eight seconds of rapid fire, infinite rounds and increased movement speed.",
    duration: 8,
    kind: "overdrive",
  },
  mp5: {
    name: "ECHO SQUAD",
    description: "Deploy two armed decoys that distract and harass enemies.",
    duration: 8,
    kind: "decoys",
  },
  mp5sd: {
    name: "SPECTRAL VEIL",
    description: "Cloak for eight seconds and briefly blind nearby enemies.",
    duration: 8,
    kind: "cloak",
  },
  p226: {
    name: "MIRROR AEGIS",
    description:
      "A frontal shield absorbs 90 damage and reflects 35% back at the shooter.",
    duration: 8,
    kind: "shield",
  },
  p320: {
    name: "VAMPIRIC SURGE",
    description: "Recover health and gain lifesteal and accelerated handling.",
    duration: 8,
    kind: "heal",
  },
  pcr: {
    name: "SOLAR DESIGNATOR",
    description: "Mark the ground ahead for a delayed orbital strike.",
    duration: 2,
    kind: "orbital",
  },
  rpg: {
    name: "STORM SALVO",
    description: "Launch three homing rockets toward visible enemies.",
    duration: 3,
    kind: "salvo",
  },
  rev38: {
    name: "COINSHOT",
    description:
      "Orbiting coins empower six guided gold rounds against visible enemies.",
    duration: 8,
    charges: 6,
    kind: "coins",
    damage: 1.6,
  },
  rev44: {
    name: "SINGULARITY",
    description: "A gravity well drags enemies inward before collapsing.",
    duration: 6,
    kind: "gravity",
  },
  sr1mp: {
    name: "CRYO LOCK",
    description: "Frost rounds slow enemies and deal increased damage.",
    duration: 8,
    kind: "frost",
    damage: 1.2,
  },
  srsa1: {
    name: "STASIS DOME",
    description: "Slow nearby enemies for six seconds and empower two shots.",
    duration: 6,
    charges: 2,
    kind: "chrono",
    damage: 1.45,
  },
});
export const ultimateActive = (p, time) =>
  p.ultUntil > time && (!ULTIMATES[p.ultWeapon]?.charges || p.ultCharges > 0);
