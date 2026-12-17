(function (root) {
  "use strict";
  const DEFAULT_DATA = root.DungeonData ||
    (typeof require === "function" ? require("./dungeon-data.js") : {});
  const SLOTS = Object.freeze(["weapon", "armor", "charm"]);
  const finite = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const PASSIVES = Object.freeze({
    cinderweave: Object.freeze({ id: "cinderweave", name: "Cinderweave", description: "Your hits ignite enemies for 1.2 seconds.", effects: Object.freeze({ ignite: 1.2 }) }),
    bloodhunt: Object.freeze({ id: "bloodhunt", name: "Bloodhunt", description: "Heal for 2% of direct damage dealt while alive.", effects: Object.freeze({ lifesteal: 0.02 }) }),
    ironward: Object.freeze({ id: "ironward", name: "Ironward", description: "Block 2 damage from each incoming hit.", effects: Object.freeze({ ward: 2 }) }),
    haggler: Object.freeze({ id: "haggler", name: "Haggler", description: "Merchant purchases cost 10% less gold.", effects: Object.freeze({ shopDiscount: 0.1 }) }),
    warmheart: Object.freeze({ id: "warmheart", name: "Warm Heart", description: "Defeated enemies restore 1 health while you are alive.", effects: Object.freeze({ killHeal: 1 }) }),
    frostthread: Object.freeze({ id: "frostthread", name: "Frostthread", description: "Your hits briefly slow enemies for 0.35 seconds.", effects: Object.freeze({ slow: 0.35 }) }),
  });
  const BASE_PASSIVES = Object.freeze({
    runic_robe: "cinderweave", wolf_fang: "bloodhunt", dusk_plate: "ironward",
    lucky_coin: "haggler", amber_heart: "warmheart", leather: "frostthread",
  });
  const EFFECT_CAPS = Object.freeze({ ignite: 4, lifesteal: 0.08, ward: 8, shopDiscount: 0.3, killHeal: 4, slow: 2 });

  function baseFor(item, data = DEFAULT_DATA) {
    if (!item || !SLOTS.includes(item.kind)) return null;
    const source = item.kind === "weapon" ? data.weapons : item.kind === "armor" ? data.armor : data.charms;
    return source && source[item.baseId] || null;
  }

  function multiplier(item, data = DEFAULT_DATA) {
    if (!item) return 1;
    const explicit = finite(item.multiplier, NaN);
    if (explicit > 0) return explicit;
    const rarity = data.rarities && data.rarities[item.rarity];
    return Math.max(0.01, finite(rarity && rarity.multiplier, 1) * (1 + Math.max(0, finite(item.level, 1) - 1) * 0.16));
  }

  // Passives use fixed, modest effects. Rarity scales the item's ordinary stats,
  // while these descriptions and combat effects stay consistent at every tier.
  function passives(item, data = DEFAULT_DATA) {
    const base = baseFor(item, data);
    if (!base) return [];
    const configured = item.passives !== undefined ? item.passives
      : base.passives !== undefined ? base.passives
        : item.passive !== undefined ? item.passive
          : base.passive !== undefined ? base.passive : BASE_PASSIVES[item.baseId];
    const entries = configured == null ? [] : Array.isArray(configured) ? configured : [configured];
    const seen = new Set();
    return entries.map((entry) => typeof entry === "string" ? PASSIVES[entry] || data.gearPassives?.[entry] : entry)
      .filter((entry) => {
        if (!entry || typeof entry !== "object" || !entry.effects) return false;
        const key = entry.id || entry.name;
        if (key && seen.has(key)) return false;
        if (key) seen.add(key);
        return true;
      }).map((entry) => ({
        id: String(entry.id || entry.name || "passive"),
        name: String(entry.name || entry.id || "Passive"),
        description: String(entry.description || ""),
        effects: Object.fromEntries(Object.keys(EFFECT_CAPS).filter((key) => finite(entry.effects[key]) > 0)
          .map((key) => [key, finite(entry.effects[key])])),
      }));
  }

  function equippedEffects(player, data = DEFAULT_DATA) {
    const effects = Object.fromEntries(Object.keys(EFFECT_CAPS).map((key) => [key, 0]));
    if (!player) return effects;
    const inventory = Array.isArray(player.inventory) ? player.inventory : [];
    for (const kind of SLOTS) {
      const equipped = player.equipped && player.equipped[kind];
      const item = inventory.find((candidate) => candidate && candidate.kind === kind && candidate.id === equipped);
      for (const passive of passives(item, data))
        for (const key of Object.keys(EFFECT_CAPS)) effects[key] += finite(passive.effects[key]);
    }
    for (const key of Object.keys(EFFECT_CAPS)) effects[key] = clamp(effects[key], 0, EFFECT_CAPS[key]);
    return effects;
  }

  function passiveScore(item, data) {
    const weights = { ignite: 2, lifesteal: 130, ward: 2.4, shopDiscount: 20, killHeal: 2.2, slow: 3 };
    return passives(item, data).reduce((total, passive) => total + Object.keys(weights)
      .reduce((sum, key) => sum + finite(passive.effects[key]) * weights[key], 0), 0);
  }

  function score(item, player = {}, data = DEFAULT_DATA) {
    const base = baseFor(item, data);
    if (!base) return 0;
    const m = multiplier(item, data), classId = player && player.classId;
    if (item.kind === "weapon") {
      const crit = clamp((classId === "rogue" ? 0.11 : 0.05) + finite(base.crit), 0, 0.9);
      let result = Math.max(0, finite(base.damage)) * m / Math.max(0.12, finite(base.cooldown, 1));
      result *= 1 + crit * 0.65;
      result *= 1 + (base.effect ? 0.08 : 0) + Math.min(4, Math.max(0, finite(base.shots, 1) - 1)) * 0.3
        + (base.splash ? 0.12 : 0) + Math.min(2, Math.max(0, finite(base.pierce))) * 0.06;
      result *= 1 + clamp((finite(base.range, 2) - 1.5) * 0.012, 0, 0.18);
      if (classId === "arcanist" && base.type === "ranged") result *= 1.24;
      if (classId === "necromancer" && base.type === "ranged") result *= 1.18;
      if (base.homing) result *= 1.08;
      if (classId === "knight" && base.type !== "ranged" && finite(base.range) >= 2.2) result *= 1.2;
      if (classId === "rogue" && base.type !== "ranged" && finite(base.cooldown, 1) < 0.36) result *= 1.22;
      return result + passiveScore(item, data);
    }
    const durability = classId === "knight" ? 1.12 : 1;
    const offense = classId === "arcanist" ? 1.3 : 1;
    const agility = classId === "rogue" ? 1.2 : 1;
    return m * ((finite(base.hp) * 0.75 + finite(base.defense) * 160) * durability
      + finite(base.damage) * 130 * offense + finite(base.crit) * 100 * agility
      + finite(base.speed) * 14 * agility + finite(base.stamina) * 0.25 + finite(base.gold) * 14)
      + passiveScore(item, data);
  }

  function bestEquipment(inventory, player = {}, data = DEFAULT_DATA) {
    const items = Array.isArray(inventory) ? inventory.filter((item) => baseFor(item, data)) : [];
    const result = { weapon: null, armor: null, charm: null };
    for (const kind of SLOTS) {
      // Keeping an equally strong current item prevents tie swaps. Otherwise a
      // stable identity chooses the same winner after inventory rearrangements.
      const currentId = player && player.equipped && player.equipped[kind];
      let best = items.find((item) => item.kind === kind && item.id === currentId) || null;
      let bestScore = best ? score(best, player, data) : -Infinity;
      for (const item of items) {
        if (item.kind !== kind) continue;
        const rank = score(item, player, data), delta = rank - bestScore;
        if (delta > 1e-8 || (Math.abs(delta) <= 1e-8 && (!best || best.id !== currentId)
          && String(item.id || item.baseId) < String(best && (best.id || best.baseId)))) {
          best = item;
          bestScore = rank;
        }
      }
      result[kind] = best;
    }
    return result;
  }

  function itemStats(item, player = {}, data = DEFAULT_DATA) {
    const base = baseFor(item, data);
    if (!base) return {};
    const m = multiplier(item, data);
    if (item.kind === "weapon") {
      const damage = finite(base.damage) * m;
      const cooldown = Math.max(0.12, finite(base.cooldown, 1));
      const crit = clamp((player && player.classId === "rogue" ? 0.11 : 0.05) + finite(base.crit), 0, 0.9);
      return { damage, cooldown, range: finite(base.range), crit: crit * 100, dps: damage / cooldown * (1 + crit * 0.65) * finite(base.shots, 1) };
    }
    return Object.fromEntries(["hp", "defense", "damage", "speed", "crit", "gold", "stamina"]
      .map((key) => [key, finite(base[key]) * m * (["defense", "damage", "crit", "gold"].includes(key) ? 100 : 1)]));
  }

  function compare(current, candidate, player = {}, data = DEFAULT_DATA) {
    const kind = candidate && candidate.kind || current && current.kind;
    if (!SLOTS.includes(kind)) return [];
    const before = current && current.kind === kind ? itemStats(current, player, data) : {};
    const after = candidate && candidate.kind === kind ? itemStats(candidate, player, data) : {};
    const definitions = kind === "weapon"
      ? [["damage", "Base damage", ""], ["cooldown", "Attack interval", "s", false], ["range", "Reach", ""], ["crit", "Critical chance", "%"], ["dps", "Estimated DPS", ""]]
      : [["hp", "Maximum health", ""], ["defense", "Protection", "%"], ["damage", "Damage bonus", "%"], ["speed", "Move speed", "/s"], ["crit", "Critical chance", "%"], ["gold", "Gold bonus", "%"], ["stamina", "Maximum stamina", ""]];
    return definitions.filter(([key]) => kind === "weapon" || finite(before[key]) || finite(after[key]))
      .map(([key, label, unit, higherIsBetter = true]) => {
        const oldValue = finite(before[key]), newValue = finite(after[key]);
        return { key, label, current: oldValue, candidate: newValue, delta: newValue - oldValue, unit, higherIsBetter };
      });
  }

  const api = { SLOTS, PASSIVES, BASE_PASSIVES, baseFor, multiplier, passives, equippedEffects, score, bestEquipment, itemStats, compare, comparisonRows: compare };
  root.DungeonGear = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
