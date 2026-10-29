export const CRATE_COST = 100;
export const SKINS = [
  {
    id: "steel",
    name: "FACTORY",
    rarity: "Standard",
    weight: 0,
    color: 0xcccccc,
    pattern: "none",
  },
  {
    id: "field",
    name: "FIELD",
    rarity: "Common",
    weight: 2000,
    color: 0x66734d,
    pattern: "camo",
  },
  {
    id: "desert",
    name: "DUNE",
    rarity: "Common",
    weight: 2000,
    color: 0xad9366,
    pattern: "camo",
  },
  {
    id: "ash",
    name: "ASH",
    rarity: "Common",
    weight: 2000,
    color: 0x61666e,
    pattern: "digital",
  },
  {
    id: "woodland",
    name: "WOODLAND",
    rarity: "Uncommon",
    weight: 1250,
    color: 0x38604e,
    pattern: "camo",
  },
  {
    id: "urban",
    name: "URBAN DIGITAL",
    rarity: "Uncommon",
    weight: 1250,
    color: 0x799bab,
    pattern: "digital",
  },
  {
    id: "arctic",
    name: "ARCTIC FRACTURE",
    rarity: "Rare",
    weight: 500,
    color: 0xbddff1,
    pattern: "fracture",
  },
  {
    id: "circuit",
    name: "CIRCUIT",
    rarity: "Rare",
    weight: 500,
    color: 0x43cabb,
    pattern: "circuit",
  },
  {
    id: "inferno",
    name: "INFERNO",
    rarity: "Epic",
    weight: 150,
    color: 0xe66436,
    pattern: "tiger",
  },
  {
    id: "prism",
    name: "PRISM",
    rarity: "Epic",
    weight: 150,
    color: 0xa18ce4,
    pattern: "fracture",
  },
  {
    id: "bazooka",
    name: "CREATIVE BAZOOKA",
    rarity: "Epic",
    weight: 100,
    weapon: "rpg",
    model: "bazooka",
    color: 0xa6a472,
  },
  {
    id: "cosmic",
    name: "COSMIC",
    rarity: "Legendary",
    weight: 100,
    color: 0x8a5df2,
    pattern: "cosmic",
  },
];
export const skinById = (id) => SKINS.find((s) => s.id === id);
export function crateCatalog(weapon = "rpg") {
  return SKINS.filter((s) => !s.model || s.weapon === weapon).map((s) => ({
    ...s,
    weight: s.weight + (weapon !== "rpg" && s.id === "prism" ? 100 : 0),
  }));
}
export function rollSkin(roll, weapon = "rpg") {
  if (!Number.isInteger(roll) || roll < 0 || roll >= 10000)
    throw Error("Invalid crate roll");
  let cumulative = 0;
  for (const s of crateCatalog(weapon)) {
    cumulative += s.weight;
    if (roll < cumulative) return s;
  }
  throw Error("Invalid crate catalog");
}
export const duplicateCredits = (rarity) =>
  ({ Common: 15, Uncommon: 25, Rare: 40, Epic: 75, Legendary: 100 })[rarity] ||
  0;
