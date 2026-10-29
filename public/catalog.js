// One entry per distinct supplied firearm. The duplicated RPG is intentionally listed once.
export const BUNDLE = [
  ["m21", "M21_EBR.fbx", "M21 EBR", "Marksman", 1.03, 20, 55, 0.3, false, 3],
  ["mdr", "MDR.fbx", "MDR", "Assault", 0.76, 30, 27, 0.12, true, 1.25],
  ["mk14", "MK14.fbx", "MK14", "Marksman", 0.96, 20, 52, 0.28, false, 1.25],
  ["mpx", "MPX.fbx", "MPX", "SMG", 0.66, 30, 18, 0.075, true, 1.25],
  ["mp5", "MP5A3.fbx", "MP5A3", "SMG", 0.68, 30, 20, 0.085, true, 1.25],
  ["mp5sd", "MP5SD.fbx", "MP5SD", "SMG", 0.76, 30, 19, 0.09, true, 1.25],
  ["p226", "P226.fbx", "P226", "Pistol", 0.23, 15, 32, 0.22, false, 1.25],
  ["p320", "P320.fbx", "P320", "Pistol", 0.22, 17, 30, 0.2, false, 1.25],
  ["pcr", "PCR.fbx", "PCR", "Sniper", 1.05, 5, 95, 1.3, false, 6],
  ["rpg", "RPG_26.fbx", "RPG-26", "Launcher", 0.9, 1, 100, 1.5, false, 1.25],
  [
    "rev38",
    "Revolver_38.fbx",
    ".38 REVOLVER",
    "Pistol",
    0.27,
    6,
    42,
    0.36,
    false,
    1.25,
  ],
  [
    "rev44",
    "Revolver_44.fbx",
    ".44 MAGNUM",
    "Pistol",
    0.33,
    6,
    60,
    0.5,
    false,
    1.25,
  ],
  ["sr1mp", "SR1MP.fbx", "SR-1MP", "Pistol", 0.23, 18, 28, 0.19, false, 1.25],
  ["srsa1", "SRSA1.fbx", "SRS A1", "Sniper", 0.95, 6, 88, 1.05, false, 6],
].map(
  ([
    id,
    file,
    name,
    category,
    length,
    magazine,
    damage,
    interval,
    automatic,
    zoom,
  ]) => ({
    id,
    file,
    name,
    category,
    length,
    magazine,
    damage,
    interval,
    automatic,
    zoom,
  }),
);
export const WEAPON_IDS = [
  "pistol",
  "akm",
  "sniper",
  "shotgun",
  ...BUNDLE.map((w) => w.id),
  "knife",
  "grenade",
  "flash",
  "axe",
];
export const weaponCategory = (id) =>
  BUNDLE.find((w) => w.id === id)?.category ||
  { pistol: "Pistol", akm: "Assault", sniper: "Sniper", shotgun: "Shotgun" }[
    id
  ] ||
  { knife: "Melee", axe: "Melee", grenade: "Throwable", flash: "Throwable" }[
    id
  ] ||
  "Assault";
