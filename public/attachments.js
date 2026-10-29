export const SLOTS = {
  optic: "Optic",
  muzzle: "Muzzle",
  barrel: "Barrel",
  magazine: "Magazine",
  grip: "Underbarrel",
};
export const OPTIONS = {
  optic: {
    none: {
      name: "Factory sights",
      description: "Standard sights and handling",
    },
    reflex: {
      name: "Red dot",
      description: "Clear sight picture · slightly slower aim",
      zoom: 1.35,
      ads: 1.06,
    },
    scope3: {
      name: "3× tactical scope",
      description: "3× zoom · slower aim and handling",
      zoom: 3,
      ads: 1.18,
      mobility: 0.98,
    },
    scope6: {
      name: "6× precision scope",
      description: "6× zoom · slowest aim",
      zoom: 6,
      ads: 1.35,
      mobility: 0.96,
    },
  },
  muzzle: {
    none: {
      name: "Standard muzzle",
      description: "Standard report and control",
    },
    compensator: {
      name: "Compensator",
      description: "−20% recoil · +5% aim time",
      recoil: 0.8,
      ads: 1.05,
    },
    suppressor: {
      name: "Suppressor",
      description: "Quieter shots · −10% range",
      range: 0.9,
      suppressed: true,
    },
  },
  barrel: {
    none: {
      name: "Standard barrel",
      description: "Balanced range and mobility",
    },
    long: {
      name: "Marksman barrel",
      description: "+25% range · tighter spread · slower aim and movement",
      range: 1.25,
      spread: 0.85,
      ads: 1.12,
      mobility: 0.95,
    },
    short: {
      name: "Light barrel",
      description: "Faster aim and movement · shorter range and more recoil",
      range: 0.85,
      ads: 0.86,
      mobility: 1.05,
      recoil: 1.15,
    },
  },
  magazine: {
    none: {
      name: "Standard magazine",
      description: "Standard capacity and reload",
    },
    extended: {
      name: "Extended magazine",
      description: "+40% capacity · slower reload and movement",
      capacity: 1.4,
      reload: 1.18,
      mobility: 0.97,
    },
    fast: {
      name: "Fast reload",
      description: "−20% reload time · reduced capacity",
      capacity: 0.85,
      reload: 0.8,
    },
  },
  grip: {
    none: { name: "Standard grip", description: "Standard handling" },
    vertical: {
      name: "Vertical foregrip",
      description: "−18% recoil · tighter spread · slower aim",
      recoil: 0.82,
      spread: 0.92,
      ads: 1.08,
    },
    tactical: {
      name: "Tactical grip",
      description: "−12% aim time · +8% recoil",
      ads: 0.88,
      recoil: 1.08,
    },
  },
};
export function sanitizeSetup(raw) {
  const result = {};
  for (const slot of Object.keys(SLOTS)) {
    const value = raw?.[slot];
    result[slot] =
      typeof value === "string" && Object.hasOwn(OPTIONS[slot], value)
        ? value
        : "none";
  }
  return result;
}
export function sanitizeLoadouts(raw) {
  return Object.fromEntries(
    ["pistol", "akm", "sniper", "shotgun"].map((id) => [
      id,
      sanitizeSetup(raw?.[id]),
    ]),
  );
}
export function applyAttachments(base, raw) {
  const setup = sanitizeSetup(raw),
    s = {
      ...base,
      recoil: base.recoil ?? 1,
      spread: base.spread ?? 0,
      ads: base.ads ?? 0.16,
      mobility: 1,
      zoom: base.zoom ?? 1.25,
      suppressed: false,
    };
  for (const [slot, value] of Object.entries(setup)) {
    const mod = OPTIONS[slot][value];
    for (const key of [
      "recoil",
      "spread",
      "ads",
      "mobility",
      "range",
      "reload",
    ])
      if (mod[key]) s[key] *= mod[key];
    if (mod.zoom) s.zoom = mod.zoom;
    if (mod.capacity)
      s.magazine = Math.max(1, Math.round(base.magazine * mod.capacity));
    if (mod.suppressed) s.suppressed = true;
  }
  return s;
}
