(function (root) {
  "use strict";
  const classes = {
    knight: { id: "knight", name: "Knight", rarity: "Common", cost: 0, description: "Sword and plate. Iron Stampede clears a lane; Rally protects nearby allies." },
    arcanist: { id: "arcanist", name: "Arcanist", rarity: "Common", cost: 0, description: "A Cinder Wand and a rotating homing prism. Arcane Ward absorbs damage and restores stamina." },
    rogue: { id: "rogue", name: "Rogue", rarity: "Common", cost: 0, description: "A quick dagger and Knife Fan. Pickpocket searches fallen enemies for extra supplies; shops charge less." },
    necromancer: { id: "necromancer", name: "Necromancer", rarity: "Mythical", cost: 260, description: "A skull staff, Sanguine Arts and an undead army. Every fifth kill raises a servant; all weapons steal a little life." },
  };
  const races = {
    human: { id: "human", name: "Human", cost: 0, description: "+6% attack damage. A versatile fighter.", bonuses: { damage: .06 } },
    elf: { id: "elf", name: "Elf", cost: 0, description: "+0.4 movement speed. Quick on their feet.", bonuses: { speed: .4 } },
    dwarf: { id: "dwarf", name: "Dwarf", cost: 0, description: "+20 maximum health. Built to endure.", bonuses: { hp: 20 } },
  };
  const powers = {
    none: { id: "none", name: "Unbound", cost: 0, description: "No additional power. Your character and weapon abilities remain available.", bonuses: {} },
    bloodpact: { id: "bloodpact", name: "Blood Pact", cost: 90, description: "Restore 3.5% of direct damage dealt as health.", bonuses: { lifesteal: .035 } },
    stormheart: { id: "stormheart", name: "Stormheart", cost: 120, description: "+10% weapon damage and +3.5% critical chance.", bonuses: { damage: .1, crit: .035 } },
    bulwark: { id: "bulwark", name: "Briar Soul", cost: 100, description: "+18 health. Return 4 damage when struck.", bonuses: { hp: 18, thorns: 4 } },
    soulkeeper: { id: "soulkeeper", name: "Soulkeeper", cost: 130, description: "+20 stamina. Your kills restore 1.5 health.", bonuses: { stamina: 20, onKillHeal: 1.5 } },
  };
  const sets = { class: classes, race: races, power: powers }, fields = { class: "classes", race: "races", power: "powers" };
  function object(raw) { if (typeof raw === "string") { try { raw = JSON.parse(raw); } catch (_) { raw = {}; } } return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {}; }
  function normalizeProfile(raw) {
    const p = object(raw), owned = (field, source, defaults) => [...new Set([...defaults, ...(Array.isArray(p[field]) ? p[field].filter(id => typeof id === "string" && source[id]) : [])])];
    const out = { classes: owned("classes", classes, ["knight", "arcanist", "rogue"]), races: owned("races", races, ["human", "elf", "dwarf"]), powers: owned("powers", powers, ["none"]) };
    out.selectedRace = out.races.includes(p.selectedRace) ? p.selectedRace : "human";
    out.selectedPower = out.powers.includes(p.selectedPower) ? p.selectedPower : "none";
    return out;
  }
  function owns(raw, kind, id) { return !!sets[kind]?.[id] && normalizeProfile(raw)[fields[kind]].includes(id); }
  function purchase(raw, kind, id) {
    const p = object(raw), entry = sets[kind]?.[id];
    if (!entry || owns(p, kind, id) || !Number.isFinite(p.embers) || p.embers < entry.cost) return null;
    return { ...p, ...normalizeProfile(p), embers: Math.floor(p.embers - entry.cost), [fields[kind]]: [...normalizeProfile(p)[fields[kind]], id] };
  }
  function select(raw, kind, id) {
    const p = object(raw); if (!owns(p, kind, id)) return null;
    const key = { class: "selectedClass", race: "selectedRace", power: "selectedPower" }[kind];
    return { ...p, ...normalizeProfile(p), [key]: id };
  }
  function bonuses(raceId, powerId) {
    const total = {};
    for (const source of [races[raceId]?.bonuses, powers[powerId]?.bonuses])
      for (const [key, amount] of Object.entries(source || {})) total[key] = (total[key] || 0) + amount;
    return total;
  }
  const api = { classes, races, powers, normalizeProfile, owns, purchase, select, bonuses };
  root.DungeonProgression = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
