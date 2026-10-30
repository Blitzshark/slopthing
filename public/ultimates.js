export const ULTIMATES = Object.freeze({
  rpg: {
    name: "STORM SALVO",
    description: "Launch three homing rockets toward visible enemies.",
    duration: 3,
    kind: "salvo",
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
});
export const ultimateActive = (p, time) =>
  p.ultUntil > time && (!ULTIMATES[p.ultWeapon]?.charges || p.ultCharges > 0);
