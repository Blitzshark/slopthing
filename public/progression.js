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
  const powers = { none: { id: "none", name: "None", cost: 0, bonuses: {} } };
  const retiredCosts = { bloodpact: 90, stormheart: 120, bulwark: 100, soulkeeper: 130 };
  const codes = { imbroke: 100000 };
  const sets = { class: classes, race: races, power: powers }, fields = { class: "classes", race: "races", power: "powers" };
  function object(raw) { if (typeof raw === "string") { try { raw = JSON.parse(raw); } catch (_) { raw = {}; } } return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {}; }
  function normalizeProfile(raw) {
    const p = object(raw), owned = (field, source, defaults) => [...new Set([...defaults, ...(Array.isArray(p[field]) ? p[field].filter(id => typeof id === "string" && source[id]) : [])])];
    const out = { classes: owned("classes", classes, ["knight", "arcanist", "rogue"]), races: owned("races", races, ["human", "elf", "dwarf"]), powers: ["none"], powersRetired: true,
      redeemedCodes: [...new Set(Array.isArray(p.redeemedCodes) ? p.redeemedCodes.filter(code => typeof code === "string").map(code => code.trim().toLowerCase()).filter(code => Object.hasOwn(codes, code)) : [])] };
    out.selectedRace = out.races.includes(p.selectedRace) ? p.selectedRace : "human";
    out.selectedPower = "none";
    return out;
  }
  function migrateProfile(raw) {
    const p = object(raw);
    const refund = p.powersRetired === true ? 0 : [...new Set(Array.isArray(p.powers) ? p.powers : [])].reduce((sum, id) => sum + (Object.hasOwn(retiredCosts, id) ? retiredCosts[id] : 0), 0);
    return { ...p, ...normalizeProfile(p), embers: Math.min(1000000000, Math.max(0, Math.floor(Number(p.embers) || 0)) + refund) };
  }
  function owns(raw, kind, id) { return !!sets[kind]?.[id] && normalizeProfile(raw)[fields[kind]].includes(id); }
  function purchase(raw, kind, id) {
    if (kind === "power") return null;
    const p = migrateProfile(raw), entry = sets[kind]?.[id];
    if (!entry || owns(p, kind, id) || !Number.isFinite(p.embers) || p.embers < entry.cost) return null;
    return { ...p, ...normalizeProfile(p), embers: Math.floor(p.embers - entry.cost), [fields[kind]]: [...normalizeProfile(p)[fields[kind]], id] };
  }
  function select(raw, kind, id) {
    if (kind === "power") return null;
    const p = migrateProfile(raw); if (!owns(p, kind, id)) return null;
    const key = { class: "selectedClass", race: "selectedRace", power: "selectedPower" }[kind];
    return { ...p, ...normalizeProfile(p), [key]: id };
  }
  function bonuses(raceId, powerId) {
    const total = {};
    for (const source of [races[raceId]?.bonuses])
      for (const [key, amount] of Object.entries(source || {})) total[key] = (total[key] || 0) + amount;
    return total;
  }
  function redeem(raw, input) {
    const profile = migrateProfile(raw), code = typeof input === "string" ? input.trim().toLowerCase() : "";
    if (!Object.hasOwn(codes, code)) return { ok: false, reason: "invalid", profile, amount: 0 };
    if (profile.redeemedCodes.includes(code)) return { ok: false, reason: "already-redeemed", profile, amount: 0 };
    if (profile.embers + codes[code] > 1000000000) return { ok: false, reason: "balance-limit", profile, amount: 0 };
    profile.embers += codes[code]; profile.redeemedCodes.push(code);
    return { ok: true, reason: "redeemed", profile, amount: codes[code] };
  }
  const api = { classes, races, powers, normalizeProfile, migrateProfile, owns, purchase, select, bonuses, redeem };
  root.DungeonProgression = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
