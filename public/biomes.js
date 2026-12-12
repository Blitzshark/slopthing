(function (root) {
  "use strict";
  const palettes = {
    sky: {
      name: "Skyward Isles",
      accent: "#c1dfed",
      dark: "#405c76",
      boss: "The Stormbound Ark",
      lore: "The last signal islands broke free of the earth. Their bridges still carry the old defense machines.",
    },
    tidal: {
      name: "Sunken Causeway",
      accent: "#7ed4c6",
      dark: "#235a63",
      boss: "The Drowned Admiral",
      lore: "The sea claimed the outer district. Saltbound engines patrol the remaining causeways.",
    },
    volcanic: {
      name: "Cinder Caldera",
      accent: "#ef9f72",
      dark: "#4b3438",
      boss: "The Furnace Monarch",
      lore: "A city-sized furnace fractured beneath the foundry. The evacuation road now crosses its molten heart.",
    },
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
  for (let i = 0; i < 36; i++)
    layouts.push({
      id: 144 + i,
      name:
        ["Skyward Crossing", "Sunken Causeway", "Cinder Caldera"][
          Math.floor(i / 12)
        ] +
        " " +
        ((i % 12) + 1),
      style: 12 + Math.floor(i / 12),
      region: i % 12,
    });
  function frontierMap(index, seed, id, map) {
    const theme = ["sky", "tidal", "volcanic"][Math.floor((id - 144) / 12)],
      v = id % 12,
      cols = 42 + index * 4 + (v % 3) * 2,
      rows = 30 + index * 2 + Math.floor(v / 3) * 2,
      mid = Math.floor(rows / 2),
      top = 6 + (v % 3),
      bottom = rows - 7;
    const points =
      theme === "sky"
        ? [
            [0, mid],
            [8, mid],
            [8, top],
            [Math.floor(cols / 2), top],
            [Math.floor(cols / 2), bottom],
            [cols - 9, bottom],
            [cols - 9, mid],
            [cols - 1, mid],
          ]
        : theme === "tidal"
          ? [
              [0, top],
              [9, top],
              [9, mid],
              [cols - 11, mid],
              [cols - 11, bottom],
              [cols - 1, bottom],
            ]
          : [
              [0, mid],
              [10, mid],
              [10, bottom],
              [Math.floor(cols * 0.55), bottom],
              [Math.floor(cols * 0.55), top],
              [cols - 8, top],
              [cols - 8, mid],
              [cols - 1, mid],
            ];
    if (seed % 2) for (const p of points) p[1] = rows - 1 - p[1];
    const m = map(
      palettes[theme].name.toUpperCase(),
      cols,
      rows,
      theme,
      [points],
      [],
      { c: 4, r: Math.max(1, points[0][1] - 2) },
    );
    if (theme === "sky") {
      m.landCells = new Set(m.roads);
      m.islands = points
        .filter((_, i) => i !== 2 && i !== 4)
        .map(([c, r], i) => ({
          c,
          r,
          radius: i === 0 ? 5 : 5 + ((v + i) % 3),
        }));
      for (const island of m.islands)
        for (let r = 0; r < rows; r++)
          for (let c = 0; c < cols; c++)
            if (Math.hypot((c - island.c) * 0.85, r - island.r) < island.radius)
              m.landCells.add(c + "," + r);
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++)
          m.landCells.add(m.start.c + dx + "," + (m.start.r + dy));
    } else {
      for (let i = 0; i < 6; i++) {
        const c = 5 + ((i * 7 + v) % Math.max(1, cols - 10)),
          r = 3 + ((i * 11 + v) % Math.max(1, rows - 8));
        m.water.push({ c, r, w: 3 + (v % 3), h: 3 + (i % 3) });
      }
    }
    return Object.assign(m, {
      seed: seed >>> 0,
      layoutId: id,
      layoutName: layouts[id - 120].name,
      shape:
        theme === "sky"
          ? "ISLAND BRIDGES"
          : theme === "tidal"
            ? "FLOODED DISTRICT"
            : "CALDERA CROSSING",
      routeLoops: 0,
      key: index + "-" + seed + "-438-" + id,
      lore: palettes[theme].lore,
    });
  }
  function makeMap(index, seed, id, map) {
    if (id >= 144) return frontierMap(index, seed, id, map);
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
