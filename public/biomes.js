(function (root) {
  "use strict";
  const palettes = {
    grass: {
      name: "Pine Ridge",
      accent: "#9ab98d",
      dark: "#233f36",
      boss: "Briar Marshal",
      lore: "The ridge was the first evacuation route. The abandoned convoys still follow their last orders.",
    },
    quarry: {
      name: "Split Quarry",
      accent: "#d3ad79",
      dark: "#47423b",
      boss: "The Quarry Engine",
      lore: "The quarry dug through an old relay vault. Its mining machines now defend whatever was buried there.",
    },
    snow: {
      name: "Frost Frontier",
      accent: "#a3dae3",
      dark: "#354d62",
      boss: "The Last Icebreaker",
      lore: "Supply crews vanished in a whiteout. Their sealed machines returned, still searching for the outpost.",
    },
    fungal: {
      name: "The Underbloom",
      accent: "#ad9ed1",
      dark: "#262f43",
      boss: "The Spore Regent",
      lore: "A failed underground greenhouse spread beneath the road. Its spores grew around the missing patrols and learned to march.",
    },
    ruins: {
      name: "The Relay Circuit",
      accent: "#cbb182",
      dark: "#414c4b",
      boss: "The Circuit Custodian",
      lore: "This circular supply road once fed the signal towers. The Custodian keeps the route open for a convoy that will never return.",
    },
  };
  const layouts = Array.from({ length: 24 }, (_, i) => ({
    id: 120 + i,
    name:
      i < 12
        ? "Underbloom " +
          ["Grotto", "Rootwalk", "Hollow", "Sporeway"][i % 4] +
          " " +
          (1 + Math.floor(i / 4))
        : "Relay Circuit " + (i - 11),
    style: i < 12 ? 10 : 11,
    region: i % 12,
  }));
  function makeMap(index, seed, id, map) {
    const v = id % 12,
      cols = 42 + index * 4 + (v % 3) * 2,
      rows = 30 + index * 2 + Math.floor(v / 4) * 2,
      mid = Math.floor(rows / 2),
      left = 7 + (v % 3),
      right = cols - 10,
      top = 7 + (v % 2),
      bottom = rows - 7;
    const loop = id >= 132,
      points = loop
        ? [
            [0, mid],
            [left, mid],
            [left, top],
            [right, top],
            [right, bottom],
            [left, bottom],
            [left, mid],
            [cols - 1, mid],
          ]
        : [
            [0, mid],
            [left, mid],
            [left, top],
            [Math.floor(cols * 0.43), top],
            [Math.floor(cols * 0.43), mid + 4],
            [right, mid + 4],
            [right, mid],
            [cols - 1, mid],
          ];
    if (seed % 2) for (const p of points) p[1] = rows - 1 - p[1];
    const theme = loop ? "ruins" : "fungal";
    const m = map(
      palettes[theme].name.toUpperCase(),
      cols,
      rows,
      theme,
      [points],
      [],
      { c: 4, r: Math.max(1, points[0][1] - 2) },
    );
    Object.assign(m, {
      seed: seed >>> 0,
      layoutId: id,
      layoutName: layouts[id - 120].name,
      shape: loop ? "SINGLE CIRCUIT" : "ROOTWAY",
      routeLoops: loop ? 1 : 0,
      key: index + "-" + seed + "-427-" + id,
      lore: palettes[theme].lore,
    });
    return m;
  }
  function faction(theme) {
    return palettes[theme] || palettes.grass;
  }
  function look(e, theme) {
    const f = faction(theme);
    e.look = { ...e.look, environment: theme, accent: f.accent };
    if (e.kind === "boss") {
      const names = {
        fungal: [
          "Root Marshal",
          "Rotwalk Colossus",
          "Spore Carrier",
          "Bloomheart Brood",
          "Mycelium Bastion",
          "Pale Cap Sentinel",
          "Underroot Leviathan",
          "Spore Regent",
        ],
        ruins: [
          "Relay Warden",
          "Fallen Colossus",
          "Signal Carrier",
          "Echo Brood",
          "Circuit Custodian",
          "Vault Sentinel",
          "Buried Engine",
          "Last Regent",
        ],
      };
      e.name = names[theme]?.[e.bossType] || f.boss;
      e.lore = f.lore;
    }
  }
  const api = { palettes, layouts, makeMap, faction, look };
  root.GridBiomes = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
