export const WEAPON_FAMILIES = [
  ["wand", "Wand", 10, 280, "arcane"],
  ["staff", "Staff", 23, 640, "charge"],
  ["bow", "Bow", 17, 420, "pierce"],
  ["crossbow", "Crossbow", 28, 780, "pierce"],
  ["revolver", "Revolver", 19, 480, "critical"],
  ["blaster", "Blaster", 8, 180, "rapid"],
  ["shotgun", "Scattergun", 35, 950, "burst"],
  ["sword", "Sword", 22, 520, "cleave"],
  ["hammer", "Hammer", 46, 1250, "stagger"],
  ["spear", "Spear", 27, 710, "pierce"],
  ["orb", "Orb", 15, 460, "leech"],
  ["harp", "Battle harp", 12, 600, "support"],
];
const AFFINITIES = [
  ["dawn", "#e8c790", "heal"],
  ["ember", "#df8664", "burn"],
  ["frost", "#97cee0", "slow"],
  ["storm", "#b4a8e4", "chain"],
  ["verdant", "#95ba83", "regen"],
  ["void", "#9d83bb", "leech"],
  ["iron", "#a6afb5", "guard"],
  ["solar", "#edd485", "critical"],
  ["tide", "#80bdc2", "shield"],
  ["crystal", "#c6bddf", "echo"],
];
export const WEAPONS = WEAPON_FAMILIES.flatMap(
  ([family, label, damage, cooldown, style], i) =>
    AFFINITIES.map(([prefix, color, effect], j) => ({
      id: `${prefix}-${family}`,
      name: `${prefix[0].toUpperCase() + prefix.slice(1)} ${label}`,
      family,
      style,
      effect,
      color,
      damage: Math.round(damage * (0.88 + j * 0.025)),
      cooldown: Math.round(cooldown * (0.9 + (j % 4) * 0.07)),
      description: `${style} · ${effect} · ${Math.round(damage * (0.88 + j * 0.025))} damage`,
    })),
);
const ARMOR_TYPES = [
  ["cloth", "Robes", 90, 0.03, 1.12],
  ["leather", "Leathers", 105, 0.08, 1.06],
  ["mail", "Chainmail", 115, 0.14, 1],
  ["plate", "Plate", 140, 0.22, 0.9],
  ["scout", "Scout suit", 95, 0.06, 1.15],
  ["guardian", "Guardian set", 150, 0.24, 0.85],
  ["mystic", "Mystic set", 100, 0.1, 1.05],
  ["ranger", "Ranger set", 110, 0.1, 1.08],
  ["duelist", "Duelist set", 105, 0.12, 1.1],
  ["medic", "Medic set", 115, 0.08, 1],
];
const ARMOR_MATERIALS = [
  "Linen",
  "Copper",
  "Bronze",
  "Iron",
  "Steel",
  "Silver",
  "Obsidian",
  "Jade",
  "Sapphire",
  "Amethyst",
  "Sunstone",
  "Moonstone",
];
export const ARMORS = ARMOR_TYPES.flatMap(
  ([family, label, hp, resist, speed], i) =>
    ARMOR_MATERIALS.map((material, j) => ({
      id: `${material.toLowerCase()}-${family}`,
      name: `${material} ${label}`,
      family,
      color: ["#9daaaa", "#b89978", "#a3b39a", "#a59bc0"][j % 4],
      hp: hp + j * 2,
      resist: Math.min(0.4, resist + j * 0.006),
      speed: speed - j * 0.003,
      regen: family === "medic" ? 1.7 : family === "mystic" ? 0.9 : 0.3,
      dodge: family === "scout" ? 2200 : family === "duelist" ? 2400 : 3000,
      description: `${hp + j * 2} HP · ${Math.round((resist + j * 0.006) * 100)}% guard`,
    })),
);
export function loadout(value = {}) {
  return {
    weapon: WEAPONS.some((w) => w.id === value.weapon)
      ? value.weapon
      : WEAPONS[0].id,
    armor: ARMORS.some((a) => a.id === value.armor)
      ? value.armor
      : ARMORS[0].id,
  };
}
const TYPES = [
  ["crate", "Crate", "box", [0.65, 0.65, 0.65], 20, "#aa8a60"],
  ["ball", "Ball", "sphere", [0.65, 0.65, 0.65], 6, "#ce9a6c"],
  ["barrel", "Barrel", "cylinder", [0.55, 0.65, 0.55], 20, "#7a8c87"],
  ["plank", "Plank", "box", [1.8, 0.16, 0.4], 12, "#b79a6c"],
  ["sofa", "Sofa", "box", [1.5, 0.55, 0.65], 60, "#8e7da3"],
  ["chair", "Chair", "box", [0.45, 0.55, 0.45], 12, "#a89270"],
  ["table", "Table", "box", [1, 0.65, 0.6], 35, "#a38762"],
  ["cabinet", "Cabinet", "box", [0.7, 1.1, 0.5], 50, "#95836c"],
  ["fridge", "Fridge", "box", [0.5, 1, 0.5], 80, "#c6d4d0"],
  ["tv", "Television", "box", [0.9, 0.5, 0.18], 18, "#64778a"],
  ["cone", "Traffic cone", "cone", [0.4, 0.6, 0.4], 5, "#d88b52"],
  ["tire", "Tire", "cylinder", [0.5, 0.22, 0.5], 9, "#39473e"],
  ["anvil", "Anvil", "box", [0.7, 0.4, 0.4], 160, "#5e6570"],
  ["safe", "Safe", "box", [0.6, 0.7, 0.6], 200, "#586976"],
  ["boulder", "Boulder", "sphere", [1.2, 1, 1], 120, "#919a87"],
  ["statue", "Statue", "capsule", [0.5, 1.4, 0.5], 75, "#b5b8ac"],
  ["lamp", "Floor lamp", "cylinder", [0.24, 1.1, 0.24], 12, "#b9a577"],
  ["sign", "Street sign", "box", [0.8, 0.8, 0.12], 9, "#87a795"],
  ["trampoline", "Trampoline", "cylinder", [1.5, 0.25, 1.5], 45, "#668c98"],
  ["rocket", "Toy rocket", "capsule", [0.45, 1.5, 0.45], 25, "#d0ad99"],
  ["piano", "Piano", "box", [1.2, 0.85, 0.65], 140, "#676477"],
  ["drum", "Drum", "cylinder", [0.6, 0.5, 0.6], 14, "#b99673"],
  ["chest", "Treasure chest", "box", [0.7, 0.5, 0.45], 30, "#b6985e"],
  ["duck", "Rubber duck", "sphere", [0.55, 0.5, 0.65], 3, "#d8be62"],
  ["bowling", "Bowling pin", "capsule", [0.2, 0.7, 0.2], 4, "#dfdfd2"],
  ["mushroom", "Mushroom", "capsule", [0.45, 0.7, 0.45], 7, "#b97971"],
  ["cactus", "Potted cactus", "capsule", [0.35, 0.9, 0.35], 9, "#79a080"],
  ["bench", "Bench", "box", [1.5, 0.55, 0.4], 30, "#9b835c"],
  ["ramp", "Ramp", "wedge", [2, 0.8, 1.2], 40, "#92a295"],
  ["domino", "Domino", "box", [0.3, 0.8, 0.12], 5, "#d0ccbc"],
  ["books", "Book stack", "box", [0.35, 0.4, 0.25], 5, "#b38c83"],
  ["beachball", "Beach ball", "sphere", [1, 1, 1], 2, "#85b7cb"],
];
export const PROPS = TYPES.flatMap(
  ([base, label, shape, size, mass, color], i) =>
    Array.from({ length: 4 }, (_, variant) => ({
      id: variant
        ? `${base}-${["small", "large", "jumbo"][variant - 1]}`
        : base,
      base,
      name: variant
        ? `${["Small", "Large", "Jumbo"][variant - 1]} ${label}`
        : label,
      shape,
      size: size.map((n) => n * [1, 0.65, 1.35, 1.75][variant]),
      mass: mass * [1, 0.5, 1.7, 2.5][variant],
      color,
      variant,
    })),
);
export function matchProp(text) {
  const query = String(text)
    .toLowerCase()
    .replace(/^(?:(?:please|spawn|make|create|give me|a|an)\s+)+/g, "")
    .trim();
  return (
    PROPS.find((p) => p.id === query) ||
    PROPS.find((p) => p.name.toLowerCase() === query) ||
    PROPS.find((p) => p.name.toLowerCase().includes(query))
  );
}
