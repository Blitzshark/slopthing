export const FINISHES = [
  {
    id: "steel",
    name: "Factory",
    rarity: "Common",
    color: "#88969a",
    metalness: 0.7,
    roughness: 0.32,
    weight: 3000,
  },
  {
    id: "sand",
    name: "Desert Sand",
    rarity: "Common",
    color: "#b8a17a",
    metalness: 0.45,
    roughness: 0.48,
    weight: 3000,
  },
  {
    id: "forest",
    name: "Forest",
    rarity: "Uncommon",
    color: "#527963",
    metalness: 0.55,
    roughness: 0.36,
    weight: 1250,
  },
  {
    id: "ocean",
    name: "Ocean",
    rarity: "Uncommon",
    color: "#437e9d",
    metalness: 0.65,
    roughness: 0.28,
    weight: 1250,
  },
  {
    id: "arctic",
    name: "Arctic",
    rarity: "Rare",
    color: "#c7dde1",
    metalness: 0.75,
    roughness: 0.24,
    weight: 500,
  },
  {
    id: "copper",
    name: "Copper",
    rarity: "Rare",
    color: "#be7e58",
    metalness: 0.8,
    roughness: 0.26,
    weight: 500,
  },
  {
    id: "violet",
    name: "Violet",
    rarity: "Epic",
    color: "#926bc2",
    metalness: 0.75,
    roughness: 0.22,
    weight: 150,
  },
  {
    id: "ember",
    name: "Ember",
    rarity: "Epic",
    color: "#c75340",
    metalness: 0.7,
    roughness: 0.25,
    weight: 150,
  },
  {
    id: "banana",
    name: "Banana Bazooka",
    rarity: "Epic",
    weapon: "rpg",
    model: "banana",
    color: "#d4b655",
    metalness: 0.55,
    roughness: 0.35,
    weight: 100,
  },
  {
    id: "gold",
    name: "Gold",
    rarity: "Legendary",
    color: "#dab85a",
    metalness: 0.95,
    roughness: 0.2,
    weight: 50,
  },
  {
    id: "prism",
    name: "Prism",
    rarity: "Legendary",
    color: "#69beb1",
    metalness: 0.95,
    roughness: 0.17,
    weight: 50,
  },
];
export const finishById = (id) => FINISHES.find((f) => f.id === id) || null;
export function rollFinish(draw) {
  if (!Number.isInteger(draw) || draw < 0 || draw >= 10000)
    throw Error("Invalid crate draw.");
  for (const f of FINISHES) {
    draw -= f.weight;
    if (draw < 0) return f;
  }
  throw Error("Invalid crate table.");
}
