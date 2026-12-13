(function (root) {
  "use strict";
  const CELL = 48,
    DT = 1 / 60,
    clamp = (n, a, b) => Math.max(a, Math.min(b, n)),
    dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function route(points) {
    const cells = [];
    for (let i = 0; i < points.length - 1; i++) {
      let [c, r] = points[i];
      const [dc, dr] = [
        Math.sign(points[i + 1][0] - c),
        Math.sign(points[i + 1][1] - r),
      ];
      if (!i) cells.push({ c, r });
      while (c !== points[i + 1][0] || r !== points[i + 1][1]) {
        c += dc;
        r += dr;
        cells.push({ c, r });
      }
    }
    return { cells, total: (cells.length - 1) * CELL };
  }
  function map(name, cols, rows, theme, ways, water, start) {
    const paths = ways.map(route),
      roads = new Set(
        paths.flatMap((p) => p.cells.map((q) => q.c + "," + q.r)),
      );
    return {
      name,
      cols,
      rows,
      w: cols * CELL,
      h: rows * CELL,
      theme,
      paths,
      roads,
      water,
      start,
    };
  }
  const MAPS = [
    map(
      "PINE RIDGE",
      28,
      18,
      "grass",
      [
        [
          [0, 5],
          [7, 5],
          [7, 12],
          [16, 12],
          [16, 4],
          [23, 4],
          [23, 14],
          [27, 14],
        ],
      ],
      [
        { c: 11, r: 2, w: 3, h: 4 },
        { c: 2, r: 11, w: 2, h: 4 },
      ],
      { c: 4, r: 7 },
    ),
    map(
      "SPLIT QUARRY",
      34,
      22,
      "quarry",
      [
        [
          [0, 15],
          [6, 15],
          [6, 5],
          [16, 5],
          [16, 16],
          [26, 16],
          [26, 7],
          [33, 7],
        ],
        [
          [0, 3],
          [6, 3],
          [6, 5],
          [16, 5],
          [16, 16],
          [26, 16],
          [26, 7],
          [33, 7],
        ],
      ],
      [
        { c: 10, r: 9, w: 3, h: 4 },
        { c: 29, r: 14, w: 3, h: 5 },
      ],
      { c: 4, r: 12 },
    ),
    map(
      "FROST FRONTIER",
      38,
      24,
      "snow",
      [
        [
          [0, 6],
          [8, 6],
          [8, 17],
          [17, 17],
          [17, 6],
          [28, 6],
          [28, 18],
          [37, 18],
        ],
        [
          [0, 19],
          [8, 19],
          [8, 17],
          [17, 17],
          [17, 6],
          [28, 6],
          [28, 18],
          [37, 18],
        ],
      ],
      [
        { c: 12, r: 8, w: 3, h: 4 },
        { c: 31, r: 2, w: 4, h: 5 },
        { c: 21, r: 19, w: 4, h: 3 },
      ],
      { c: 5, r: 9 },
    ),
  ];
  const LEGACY_MAPS = [...MAPS];
  for (let i = 0; i < MAPS.length; i++) {
    const m = MAPS[i],
      cells = m.paths[0].cells;
    MAPS[i] = {
      ...m,
      paths: [m.paths[0]],
      roads: new Set(cells.map((q) => q.c + "," + q.r)),
    };
  }
  const HIGH_TOWERS = new Set(["sniper", "mortar", "ranger"]),
    heightPlans = new WeakMap();
  function highGroundPlan(m) {
    if (m.highGround) return m.highGround;
    let plan = heightPlans.get(m);
    if (plan) return plan;
    plan = new Set();
    const legal = (c, r) =>
      c >= 0 &&
      r >= 0 &&
      c < m.cols &&
      r < m.rows &&
      !m.roads.has(c + "," + r) &&
      !(
        m.start &&
        Math.abs(c - m.start.c) <= 1 &&
        Math.abs(r - m.start.r) <= 1
      ) &&
      !water(m, c, r);
    for (const path of m.paths)
      for (let i = 1; i < path.cells.length - 1; i += 5) {
        const p = path.cells[i],
          h =
            (Math.imul(i + 3, 73856093) ^ Math.imul(m.seed || 7, 19349663)) >>>
            0,
          side = h % 2 ? 1 : -1;
        const next = path.cells[i + 1],
          horizontal = next.c !== p.c,
          bc = p.c + (horizontal ? 0 : side * 2),
          br = p.r + (horizontal ? side * 2 : 0);
        for (let dy = 0; dy < 2; dy++)
          for (let dx = 0; dx < 3; dx++) {
            const c = bc + dx - 1,
              r = br + dy;
            if (legal(c, r)) plan.add(c + "," + r);
          }
      }
    for (const offset of [0, 4])
      for (let dy = -1; dy <= 0; dy++)
        for (let dx = 0; dx < 2; dx++) {
          const c = (m.start?.c || 4) + offset + dx,
            r = (m.start?.r || 7) + dy;
          if (legal(c, r)) plan.add(c + "," + r);
        }
    heightPlans.set(m, plan);
    return plan;
  }
  function highGround(m, c, r) {
    return highGroundPlan(m).has(c + "," + r);
  }
  const CASH_MULTIPLIER = 1.5;
  const TOWERS = [
    {
      id: "scout",
      name: "Scout",
      tag: "RAPID FIRE",
      price: 140,
      unlock: 0,
      damage: 8,
      rate: 0.6,
      range: 3.1,
      air: true,
      color: "#88c3ad",
      base: "tdPlate",
      gun: "tdScout",
      ability: "Rapid Fire",
      abilityText: "Fire 2.7× faster for 6 seconds.",
      cooldown: 23,
      desc: "Reliable, fast shots. Hits ground and air.",
    },
    {
      id: "cannon",
      name: "Cannon",
      tag: "SPLASH",
      price: 325,
      unlock: 0,
      damage: 30,
      rate: 1.8,
      range: 3.5,
      air: false,
      color: "#e0a47c",
      base: "tdHex",
      gun: "tdCannon",
      ability: "Bombardment",
      abilityText: "Four heavy blasts along the enemy line.",
      cooldown: 30,
      desc: "Explosive shells punish tightly packed enemies.",
    },
    {
      id: "freezer",
      name: "Freezer",
      tag: "SLOW",
      price: 225,
      unlock: 0,
      damage: 3,
      rate: 0.7,
      range: 2.8,
      air: false,
      color: "#8bd7e8",
      base: "tdSquare",
      gun: "tdFreezer",
      ability: "Deep Freeze",
      abilityText: "Freeze nearby enemies. Bosses resist the duration.",
      cooldown: 27,
      desc: "Slows ground enemies. From level 4, direct hits can encase targets in an ice cube; higher tiers improve the chance.",
    },
    {
      id: "tesla",
      name: "Tesla",
      tag: "CHAIN",
      price: 450,
      unlock: 0,
      damage: 18,
      rate: 0.9,
      range: 3.2,
      air: true,
      color: "#b8a1e9",
      base: "tdDiamond",
      gun: "tdTesla",
      ability: "Overload",
      abilityText: "Stronger lightning chains to six enemies for 6 seconds.",
      cooldown: 32,
      desc: "Lightning jumps between nearby ground and air targets.",
    },
    {
      id: "farm",
      name: "Farm",
      tag: "INCOME",
      price: 250,
      unlock: 0,
      damage: 0,
      rate: 0,
      range: 0,
      air: false,
      color: "#d8ca83",
      base: "tdSquare",
      gun: "tdPlant",
      ability: "Harvest",
      abilityText: "Collect an extra payout once this wave.",
      cooldown: 40,
      desc: "Earn cash after every wave. Limit: 3 per player.",
    },
    {
      id: "sniper",
      name: "Sniper",
      tag: "LONG RANGE",
      price: 425,
      unlock: 100,
      damage: 70,
      rate: 3.2,
      range: 6.4,
      air: true,
      color: "#aab7cf",
      base: "tdPlate",
      gun: "tdSniper",
      ability: "Execution",
      activeAbility: false,
      passiveLevel: 6,
      abilityText:
        "At maximum level, automatically locks a target every ten seconds. A 2.4-second charge ends in a lethal shot: normal enemies die, minibosses are killed and bosses lose 60% maximum HP.",
      cooldown: 32,
      desc: "Huge range and strong armor penetration. No active ability. At maximum level, automatically charges Execution every ten seconds.",
    },
    {
      id: "flame",
      name: "Flamethrower",
      tag: "BURN",
      price: 350,
      unlock: 150,
      damage: 4,
      rate: 0.19,
      range: 2.5,
      air: false,
      color: "#e8a36c",
      base: "tdHex",
      gun: "tdFlame",
      ability: "Firewall",
      abilityText: "Leave a burning field for 8 seconds.",
      cooldown: 33,
      desc: "Burns groups in a cone. Fire keeps hurting after they leave.",
    },
    {
      id: "mortar",
      name: "Mortar",
      tag: "ARTILLERY",
      price: 600,
      unlock: 250,
      damage: 90,
      rate: 3.2,
      range: 7,
      air: false,
      color: "#b6bf90",
      base: "tdSquare",
      gun: "tdMortar",
      ability: "Carpet Fire",
      abilityText: "Six large shells strike along the path.",
      cooldown: 40,
      desc: "Lobs wide explosions. Cannot hit very close targets.",
    },
    {
      id: "drone",
      name: "Drone Bay",
      tag: "AIR SUPPORT",
      price: 650,
      unlock: 250,
      damage: 13,
      rate: 0.22,
      range: 4.6,
      air: true,
      color: "#d4bb88",
      base: "tdPlate",
      gun: "tdPlane",
      ability: "Airstrike",
      abilityText: "Drones bomb five targets anywhere on the map.",
      cooldown: 34,
      desc: "A fast-firing drone patrols above the battlefield.",
    },
    {
      id: "prism",
      name: "Prism",
      tag: "RAMPING BEAM",
      price: 800,
      unlock: 450,
      damage: 6,
      rate: 0.12,
      range: 4.8,
      air: true,
      color: "#dd9cce",
      base: "tdDiamond",
      gun: "gem",
      ability: "Solar Flare",
      abilityText: "Blast and slow enemies in a wide area.",
      cooldown: 38,
      desc: "A continuous beam grows stronger against the same target.",
    },
  ];
  const EXTRA =
    typeof module !== "undefined" && module.exports
      ? require("./catalog.js")
      : root.GridRoster;
  TOWERS.forEach((d, i) =>
    Object.assign(d, {
      rarity:
        i < 5 ? "common" : ["drone", "prism"].includes(d.id) ? "epic" : "rare",
      abilityLevel: 5,
      abilityWave: 8,
      family: d.id,
      variant: i % 6,
      passive: d.damage === 0,
    }),
  );
  for (const kind of ["scout", "farm", "flame", "freezer", "prism"]) {
    const d = TOWERS.find((d) => d.id === kind);
    d.activeAbility = false;
    d.ability = "";
    d.abilityText = "";
  }
  const SPECIALISTS =
    typeof module !== "undefined" && module.exports
      ? require("./specialists.js")
      : root.GridSpecialists;
  const HYDRA =
    typeof module !== "undefined" && module.exports
      ? require("./hydra.js")
      : root.GridHydra;
  const CURIO =
    typeof module !== "undefined" && module.exports
      ? require("./curios.js")
      : root.GridCurios;
  const ODD =
    typeof module !== "undefined" && module.exports
      ? require("./oddities.js")
      : root.GridOddities;
  const RELICS =
    typeof module !== "undefined" && module.exports
      ? require("./relics.js")
      : root.GridRelics;
  const MIRROR =
    typeof module !== "undefined" && module.exports
      ? require("./mirror.js")
      : root.GridMirror;
  const WORKSHOP =
    typeof module !== "undefined" && module.exports
      ? require("./workshop.js")
      : root.GridWorkshop;
  const COLLECTION =
    typeof module !== "undefined" && module.exports
      ? require("./collection.js")
      : root.GridCollection;
  const ODDWORKS =
    typeof module !== "undefined" && module.exports
      ? require("./oddworks.js")
      : root.GridOddworks;
  const BIOMES =
    typeof module !== "undefined" && module.exports
      ? require("./biomes.js")
      : root.GridBiomes;
  const FUN =
    typeof module !== "undefined" && module.exports
      ? require("./fun-towers.js")
      : root.GridFunTowers;
  TOWERS.push(...FUN.definitions);
  TOWERS.push(...ODDWORKS.definitions);
  TOWERS.push(...WORKSHOP.definitions);
  TOWERS.push(...COLLECTION.definitions);
  TOWERS.push(...EXTRA);
  TOWERS.push(...SPECIALISTS.definitions);
  TOWERS.push(HYDRA.definition);
  TOWERS.push(...CURIO.definitions);
  TOWERS.push(...ODD.definitions);
  TOWERS.push(...RELICS.definitions);
  TOWERS.push({
    id: "mirror",
    name: "Mirror",
    tag: "REFRACTED LIGHT",
    family: "mirror",
    rarity: "common",
    variant: 0,
    price: 35,
    unlock: 50,
    damage: 16,
    rate: 1,
    range: 3,
    air: true,
    color: "#a6e4ef",
    base: "tdPlate",
    gun: "tdCannon",
    maxLevel: 3,
    limit: 5,
    upgradeCosts: [0, 60, 140],
    passive: false,
    activeAbility: false,
    passiveLevel: 3,
    ability: "Reflect",
    abilityLevel: 3,
    abilityWave: 0,
    cooldown: 1,
    abilityText:
      "One beam visits every owned reflector once. Each adds 60% base damage. The oldest Reflect cannon powers the network; it holds the beam for eight seconds before cooling for four.",
    desc: "A $40 light cannon flanked by two mirrors. Long Exposure sustains a powerful slowing beam, switching targets until it overheats. Reflect turns new placements into large relay mirrors. Limit: 5 per player, including relays.",
    upgrades: [
      {
        name: "Light Cannon",
        note: "Focused light pulses deal 16 damage. Hits ground and air.",
      },
      {
        name: "Long Exposure",
        note: "A 56 DPS beam tracks consecutive enemies for 8 seconds, then recharges for 4 seconds. Adds hidden detection.",
      },
      {
        name: "Reflect",
        note: "Unlocks relay-mirror placements. Each reflector adds 60% damage; a single stable ray passes through the whole network. Reflected beams grow wider and shift from gold to red as the chain grows.",
      },
    ],
  });
  Object.assign(
    TOWERS.find((d) => d.id === "drone"),
    {
      activeAbility: true,
      ability: "Deploy Squadron",
      cooldown: 30,
      abilityText:
        "Choose a grid. Drones patrol a wide area for 14 seconds, return to the bay, and rearm for redeployment.",
      desc: "Home patrol drones provide covering fire. At level 5, deploy individual drones or groups to separate grids, then redeploy after they return.",
    },
  );
  Object.assign(
    TOWERS.find((d) => d.id === "tesla"),
    {
      activeAbility: true,
      ability: "Discharge",
      abilityText:
        "Explodes with electricity for massive area damage, then shuts down and smokes for 10 seconds.",
      cooldown: 55,
    },
  );
  const PROGRESSION =
    typeof module !== "undefined" && module.exports
      ? require("./progression.js")
      : root.GridProgression;
  const NECRO =
    typeof module !== "undefined" && module.exports
      ? require("./necro.js")
      : root.GridNecro;
  const FINALE =
    typeof module !== "undefined" && module.exports
      ? require("./finale.js")
      : root.GridFinale;
  const SPECTACLE =
    typeof module !== "undefined" && module.exports
      ? require("./spectacle.js")
      : root.GridSpectacle;
  TOWERS.push(...FINALE.definitions, ...SPECTACLE.definitions);
  const AFTERMATH =
    typeof module !== "undefined" && module.exports
      ? require("./aftermath.js")
      : root.GridAftermath;
  const CAMPAIGN =
    typeof module !== "undefined" && module.exports
      ? require("./campaign.js")
      : root.GridCampaign;
  const ORDNANCE =
    typeof module !== "undefined" && module.exports
      ? require("./ordnance.js")
      : root.GridOrdnance;
  PROGRESSION.configure(TOWERS);
  FINALE.configure(TOWERS);
  AFTERMATH.configure(TOWERS);
  // Placement prices rise independently of the existing upgrade price ladder.
  for (const d of TOWERS) {
    d.upgradePrice = d.price;
    d.price = Math.ceil((d.price * 110) / 500) * 5;
  }
  TOWERS.find((d) => d.id === "drone").damage *= 0.7;
  TOWERS.find((d) => d.id === "boxer").price = 250;
  const RETIRED_TOWERS = Object.freeze(
    Object.fromEntries(
      Object.entries({
        ...(EXTRA.retired || root.GridRetired || {}),
        ...Object.fromEntries(PROGRESSION.removed.map((k) => [k, "scout"])),
        glassblower: "scout",
        dreamcatcher: "scout",
        mantis: "scout",
        gearspider: "scout",
        "geode-heart": "scout",
        ferrofluid: "scout",
        "harpoon-winch": "scout",
        "storm-umbrella": "tesla",
        switchboard: "prism",
        gatling: "scout",
        "firework-stand": "cannon",
        "flare-lantern": "freezer",
        shellback: "pressure-chef",
        bonsai: "scout",
        pufferfish: "scout",
        juggler: "scout",
        "kite-keeper": "scout",
        scarecrow: "scout",
        bonewright: "scout",
        "survey-saucer": "scout",

        "echo-forge": "tesla",
        corsair: "flame",
        puppeteer: "magician",
        beacon: "chronologist",
        railgun: "sniper",
        "storm-relay": "tesla",
        ballista: "sniper",
        fortress: "cannon",
        "titan-forge": "mortar",
        "plasma-howitzer": "cannon",
        "tremor-mortar": "mortar",
        "rocket-rack": "harrier",
        catapult: "mortar",
        "meteor-ring": "comet",
        astrolabe: "orrery",
        moonwell: "freezer",
        satellite: "sniper",
        deathwatch: "reaper",
        oathkeeper: "harpoon",
        duelist: "sniper",
        "bounty-hunter": "ranger",
        silencer: "disruptor",
        leech: "soul-lantern",
        "hex-doll": "eclipse-oracle",
        mint: "bank",
        "oil-derrick": "bank",
        salvager: "bank",
        orchard: "farm",
        seraph: "beacon",
      }).filter(([kind]) => !TOWERS.some((d) => d.id === kind)),
    ),
  );
  function resolveTower(kind) {
    if (typeof kind !== "string") return kind;
    for (let i = 0; i < 8 && Object.hasOwn(RETIRED_TOWERS, kind); i++)
      kind = RETIRED_TOWERS[kind];
    return kind;
  }
  function normalizeLoadout(list) {
    const result = [
      ...new Set(
        (Array.isArray(list) ? list : STARTERS)
          .map(resolveTower)
          .filter(
            (k) => typeof k === "string" && TOWERS.some((d) => d.id === k),
          ),
      ),
    ].slice(0, 5);
    for (const k of STARTERS)
      if (result.length < 5 && !result.includes(k)) result.push(k);
    return result;
  }
  const VEHICLES = Object.freeze({
    "royal-guard": {
      hp: 60,
      speed: 42,
      range: 0.7,
      rate: 0.8,
      damage: 0.04,
      air: false,
      splash: 0,
    },
    rabbit: {
      hp: 24,
      speed: 82,
      range: 1,
      rate: 0.8,
      damage: 4,
      air: false,
      splash: 0,
    },
    bear: {
      hp: 5,
      speed: 58,
      range: 0.6,
      rate: 0.7,
      damage: 3,
      air: false,
      splash: 0,
    },
    stag: {
      hp: 3,
      speed: 104,
      range: 0.6,
      rate: 0.5,
      damage: 2,
      air: false,
      splash: 0,
    },
    fox: {
      hp: 2,
      speed: 118,
      range: 0.6,
      rate: 0.4,
      damage: 1.4,
      air: false,
      splash: 0,
    },
    trooper: {
      hp: 2,
      speed: 46,
      range: 2.1,
      rate: 0.75,
      damage: 0.5,
      air: true,
      splash: 0,
    },
    sentry: {
      hp: 4,
      speed: 36,
      range: 2.4,
      rate: 0.32,
      damage: 0.65,
      air: true,
      splash: 0,
    },
    wolf: {
      hp: 2,
      speed: 92,
      range: 0.6,
      rate: 0.5,
      damage: 1.6,
      air: false,
      splash: 0,
    },
    boar: {
      hp: 3,
      speed: 75,
      range: 0.6,
      rate: 0.6,
      damage: 2.1,
      air: false,
      splash: 0,
    },
    jeep: {
      hp: 3,
      speed: 52,
      range: 1.8,
      rate: 0.7,
      damage: 0.8,
      air: true,
      splash: 0,
    },
    buggy: {
      hp: 3,
      speed: 64,
      range: 1.9,
      rate: 0.55,
      damage: 0.65,
      air: true,
      splash: 0,
    },
    apc: {
      hp: 6,
      speed: 42,
      range: 2,
      rate: 0.4,
      damage: 1,
      air: true,
      splash: 0,
    },
    tank: {
      hp: 9,
      speed: 32,
      range: 2.5,
      rate: 1.5,
      damage: 3.2,
      air: false,
      splash: 0.9,
    },
    rocket: {
      hp: 7,
      speed: 38,
      range: 2.7,
      rate: 1,
      damage: 1.7,
      air: true,
      splash: 0.65,
    },
  });
  function reinforcementHp(sourceKind, vehicle) {
    const hp = VEHICLES[vehicle].hp;
    return sourceKind === "warden" ? Math.max(1, Math.round(hp * 0.4)) : hp;
  }
  function patrolVehicle(level, index) {
    return level >= 6
      ? ["tank", "rocket", "apc"][index % 3]
      : level >= 5
        ? ["tank", "apc"][index % 2]
        : level >= 4
          ? "apc"
          : level >= 3
            ? ["jeep", "buggy"][index % 2]
            : "jeep";
  }
  function droneOffset(time, level, index = 0) {
    const count = level >= 6 ? 3 : level >= 3 ? 2 : 1,
      a = time * 0.85 + (index * Math.PI * 2) / count;
    const radius = CELL * (1.5 + level * 0.12);
    return { x: Math.cos(a) * radius, y: Math.sin(a) * radius };
  }
  const LEVELS = [
    null,
    { name: "DEPLOYED", damage: 1, rate: 1, range: 1, cost: 0 },
    { name: "REINFORCED", damage: 1.65, rate: 0.94, range: 1.05, cost: 0.75 },
    { name: "SPECIALIST", damage: 3.2, rate: 0.88, range: 1.13, cost: 1.4 },
    { name: "ELITE", damage: 5.2, rate: 0.82, range: 1.18, cost: 2.5 },
    { name: "COMMAND", damage: 9, rate: 0.74, range: 1.27, cost: 4.5 },
    { name: "MASTERY", damage: 16, rate: 0.64, range: 1.4, cost: 7.5 },
  ];
  const MODES = {
    campaign: {
      name: "Campaign",
      waves: 10,
      hp: 1,
      speed: 1,
      income: 1.15,
      spawn: 1,
      desc: "Four linked missions. Escort the evacuation, recover the relay and shut down the source. Animated story scenes; solo or local co-op.",
    },
    defense: {
      name: "Defense",
      waves: 30,
      hp: 1,
      speed: 1,
      income: 1,
      spawn: 1,
      desc: "30 escalating waves. Varied formations and bosses every five waves.",
    },
    rush: {
      name: "Rush",
      waves: 15,
      hp: 0.85,
      speed: 1.2,
      income: 1.35,
      spawn: 0.55,
      desc: "Fast convoys, shorter breaks and extra cash. 15 waves.",
    },
    siege: {
      name: "Boss Siege",
      waves: 12,
      hp: 1.1,
      speed: 0.9,
      income: 1.5,
      spawn: 0.85,
      desc: "An elite escort each wave; a boss every second wave. 12 waves.",
    },
    endurance: {
      name: "Endurance",
      waves: Infinity,
      hp: 1,
      speed: 1,
      income: 1.1,
      spawn: 0.95,
      desc: "No final wave. Survive as long as your base holds.",
    },
  };
  function legacyMap(index, seed) {
    const random = rng((seed + index * 91193) >>> 0),
      pick = (a, b) => a + Math.floor(random() * (b - a + 1));
    const cols = 40 + index * 6,
      rows = 28 + index * 4,
      a = pick(6, 9),
      b = pick(16, 20) + index * 2,
      c = cols - pick(7, 10),
      top = pick(3, 6),
      bottom = rows - pick(4, 7),
      mid = Math.floor(rows / 2) + pick(-2, 2),
      shape = pick(0, 3),
      flip = random() < 0.5;
    let points;
    if (shape === 0)
      points = [
        [0, top],
        [a, top],
        [a, bottom],
        [b, bottom],
        [b, top],
        [c, top],
        [c, bottom],
        [cols - 1, bottom],
      ];
    if (shape === 1)
      points = [
        [0, mid],
        [a, mid],
        [a, top],
        [b, top],
        [b, bottom],
        [a, bottom],
        [a, mid],
        [c, mid],
        [c, bottom],
        [cols - 1, bottom],
      ];
    if (shape === 2)
      points = [
        [0, top],
        [a, top],
        [a, bottom],
        [b, bottom],
        [b, mid],
        [a, mid],
        [a, top],
        [c, top],
        [c, bottom],
        [b, bottom],
        [b, mid],
        [cols - 1, mid],
      ];
    if (shape === 3)
      points = [
        [0, bottom],
        [a, bottom],
        [a, top],
        [c, top],
        [c, bottom],
        [b, bottom],
        [b, mid],
        [a, mid],
        [a, top],
        [c, top],
        [c, mid],
        [cols - 1, mid],
      ];
    let ways = [points];
    if (index > 0)
      ways.push([
        [0, shape === 0 ? bottom : rows - 1 - top],
        [a, shape === 0 ? bottom : rows - 1 - top],
        [a, points[1][1]],
        ...points.slice(2),
      ]);
    if (flip)
      ways = ways.map((path) => path.map(([x, y]) => [x, rows - 1 - y]));
    const lakes = Array.from({ length: 4 + index }, () => ({
      c: pick(2, cols - 7),
      r: pick(2, rows - 7),
      w: pick(2, 4),
      h: pick(2, 4),
    }));
    const m = map(
      ["PINE RIDGE", "SPLIT QUARRY", "FROST FRONTIER"][index],
      cols,
      rows,
      ["grass", "quarry", "snow"][index],
      ways,
      lakes,
      { c: 4, r: Math.floor(rows / 2) },
    );
    m.seed = seed >>> 0;
    m.shape = ["SWITCHBACK", "LOOP", "CROSSROADS", "DOUBLE LOOP"][shape];
    m.key = index + "-" + (seed >>> 0);
    return m;
  }
  const ROUTE_STYLES = [
    "Switchback",
    "Valley Road",
    "Ridgeline",
    "Long Curve",
    "Terraces",
    "Canal Run",
    "Canyon Pass",
    "Stairway",
    "Orchard Road",
    "River Bend",
  ];
  const REGIONS = [
    "Highland",
    "Riverbank",
    "Overlook",
    "Lowland",
    "Hinterland",
    "Basin",
    "Borderland",
    "Outpost",
    "Plateau",
    "Crossing",
    "Foothills",
    "Valley",
  ];
  const MAP_VARIANTS = Array.from({ length: 120 }, (_, id) => ({
    id,
    name: REGIONS[id % 12] + " " + ROUTE_STYLES[Math.floor(id / 12)],
    style: Math.floor(id / 12),
    region: id % 12,
  }));
  MAP_VARIANTS.push(...BIOMES.layouts);
  function chooseLayout(seed, index = 0) {
    return Math.floor(
      rng((Math.imul(seed >>> 0, 0x9e3779b1) ^ (index * 7919)) >>> 0)() *
        MAP_VARIANTS.length,
    );
  }
  function oldGeneratedMap(index, seed, layoutId = null) {
    if (layoutId === null || layoutId === undefined)
      return legacyMap(index, seed);
    const layout = MAP_VARIANTS[clamp(layoutId | 0, 0, 119)],
      v = layout.region,
      random = rng((seed + layout.id * 39119 + index * 91193) >>> 0),
      pick = (a, b) => a + Math.floor(random() * (b - a + 1));
    const cols = 40 + index * 6 + (v % 3) * 2,
      rows = 28 + index * 4 + Math.floor(v / 3) * 2,
      a = 6 + (v % 3),
      b = Math.floor(cols * 0.47) + (v % 2),
      c = cols - 7 - (v % 2),
      top = 3 + Math.floor(v / 4),
      bottom = rows - 4 - (v % 4),
      mid = Math.floor((top + bottom) / 2),
      x2 = Math.floor((a + b) / 2),
      x3 = Math.floor((b + c) / 2);
    let points;
    switch (layout.style) {
      case 0:
        points = [
          [0, top],
          [a, top],
          [a, bottom],
          [b, bottom],
          [b, top],
          [c, top],
          [c, bottom],
          [cols - 1, bottom],
        ];
        break;
      case 1:
        points = [
          [0, mid],
          [a, mid],
          [a, top],
          [b, top],
          [b, bottom],
          [a, bottom],
          [a, mid],
          [c, mid],
          [c, bottom],
          [cols - 1, bottom],
        ];
        break;
      case 2:
        points = [
          [0, top],
          [a, top],
          [a, bottom],
          [b, bottom],
          [b, mid],
          [a, mid],
          [a, top],
          [c, top],
          [c, bottom],
          [b, bottom],
          [b, mid],
          [cols - 1, mid],
        ];
        break;
      case 3:
        points = [
          [0, bottom],
          [a, bottom],
          [a, top],
          [b, top],
          [b, mid],
          [a, mid],
          [a, bottom],
          [c, bottom],
          [c, mid],
          [b, mid],
          [b, top],
          [cols - 1, top],
        ];
        break;
      case 4:
        points = [
          [0, top],
          [a, top],
          [a, bottom],
          [x2, bottom],
          [x2, mid],
          [b, mid],
          [b, top],
          [x3, top],
          [x3, bottom],
          [c, bottom],
          [c, mid],
          [cols - 1, mid],
        ];
        break;
      case 5:
        points = [
          [0, bottom],
          [a, bottom],
          [a, top],
          [c, top],
          [c, mid],
          [b, mid],
          [b, bottom],
          [c, bottom],
          [c, mid],
          [cols - 1, mid],
        ];
        break;
      case 6:
        points = [
          [0, mid],
          [a, mid],
          [a, top],
          [c, top],
          [c, bottom],
          [x2, bottom],
          [x2, mid],
          [x3, mid],
          [x3, top + 3],
          [b, top + 3],
          [b, mid],
          [cols - 1, mid],
        ];
        break;
      case 7:
        points = [
          [0, bottom],
          [a, bottom],
          [a, mid + 3],
          [x2, mid + 3],
          [x2, top],
          [b, top],
          [b, mid],
          [x3, mid],
          [x3, bottom],
          [c, bottom],
          [c, top],
          [cols - 1, top],
        ];
        break;
      case 8:
        points = [
          [0, mid],
          [a, mid],
          [a, top],
          [b, top],
          [b, mid],
          [a, mid],
          [a, bottom],
          [c, bottom],
          [c, mid],
          [b, mid],
          [b, top],
          [c, top],
          [c, mid],
          [cols - 1, mid],
        ];
        break;
      case 9:
        points = [
          [0, top],
          [a, top],
          [c, top],
          [c, mid],
          [a, mid],
          [a, bottom],
          [c, bottom],
          [c, mid],
          [cols - 1, mid],
        ];
        break;
    }
    let ways = [points];
    if (index > 0)
      ways.push([
        [0, points[0][1] === top ? bottom : top],
        [a, points[0][1] === top ? bottom : top],
        [a, points[1][1]],
        ...points.slice(2),
      ]);
    if (random() < 0.5)
      ways = ways.map((path) => path.map(([x, y]) => [x, rows - 1 - y]));
    const lakes = Array.from({ length: 3 + (v % 4) + index }, () => ({
      c: pick(2, cols - 7),
      r: pick(2, rows - 7),
      w: pick(2, 4),
      h: pick(2, 4),
    }));
    const m = map(
      ["PINE RIDGE", "SPLIT QUARRY", "FROST FRONTIER"][index],
      cols,
      rows,
      ["grass", "quarry", "snow"][index],
      ways,
      lakes,
      { c: 4, r: Math.floor(rows / 2) },
    );
    m.seed = seed >>> 0;
    m.layoutId = layout.id;
    m.layoutName = layout.name;
    m.shape = ROUTE_STYLES[layout.style].toUpperCase();
    m.key = index + "-" + seed + "-layout-" + layout.id;
    return m;
  }
  // One entrance, one exit, no repeated cells. Horizontal progress is monotonic.
  function generateMap(index, seed, layoutId = null) {
    const id =
      layoutId == null
        ? chooseLayout(seed, index)
        : clamp(layoutId | 0, 0, MAP_VARIANTS.length - 1);
    if (id >= 120) return BIOMES.makeMap(index, seed, id, map);
    const layout = MAP_VARIANTS[id],
      v = layout.region,
      random = rng((seed + id * 39119 + index * 91193) >>> 0),
      pick = (a, b) => a + Math.floor(random() * (b - a + 1)),
      cols = 40 + index * 6 + (v % 3) * 2,
      rows = 28 + index * 4 + Math.floor(v / 3) * 2,
      center = Math.floor(rows / 2) + pick(-3, 3),
      step = 3 + (v % 3),
      patterns = [
        [0, -1, 0],
        [0, 1, 1],
        [-1, 0, 1],
        [1, 0, -1],
        [-1, 0, 0, 1],
        [1, 0, 0, -1],
        [0, -1, 0, 1],
        [-1, 0, 1, 1],
        [1, 1, 0, -1],
        [0, 1, 0, -1],
      ],
      levels = patterns[layout.style],
      flip = random() < 0.5 ? -1 : 1,
      laneRows = levels.map((n) =>
        clamp(center + n * step * flip, 3, rows - 4),
      ),
      entryRow = 3 + v,
      entryX = 3 + layout.style;
    if (laneRows[0] === entryRow)
      for (let i = 0; i < laneRows.length; i++)
        laneRows[i] += entryRow < rows / 2 ? 2 : -2;
    const points = [
      [0, entryRow],
      [entryX, entryRow],
      [entryX, laneRows[0]],
    ];
    for (let i = 1; i < laneRows.length; i++) {
      const x =
        entryX +
        Math.floor(((cols - entryX) * i) / laneRows.length) +
        pick(-1, 1);
      points.push([x, laneRows[i - 1]], [x, laneRows[i]]);
    }
    points.push([cols - 1, laneRows.at(-1)]);
    const lakes = Array.from({ length: 3 + (v % 4) + index }, () => ({
      c: pick(2, cols - 7),
      r: pick(2, rows - 7),
      w: pick(2, 4),
      h: pick(2, 4),
    }));
    const m = map(
      ["PINE RIDGE", "SPLIT QUARRY", "FROST FRONTIER"][index],
      cols,
      rows,
      ["grass", "quarry", "snow"][index],
      [points],
      lakes,
      { c: 4, r: clamp(laneRows[0] + 2, 1, rows - 2) },
    );
    m.seed = seed >>> 0;
    m.layoutId = id;
    m.layoutName = layout.name;
    m.shape = ROUTE_STYLES[layout.style].toUpperCase();
    m.key = index + "-" + seed + "-single-" + id;
    return m;
  }
  for (const d of TOWERS)
    if (["driller", "hydra", "grandmaster"].includes(d.id)) d.damage *= 0.92;
  const ENEMY_HEALTH_MULTIPLIER = 1.2;
  function endlessThreat(wave, mode, endless = false) {
    const depth =
      mode === "endurance"
        ? Math.max(0, wave - 1)
        : endless
          ? Math.max(0, wave - (MODES[mode]?.waves || 30))
          : 0;
    return {
      depth,
      hp: Math.min(1e8, Math.pow(1.11, depth)),
      speed: 1 + Math.min(0.85, depth * 0.018),
      spawn: Math.max(0.3, Math.pow(0.98, depth)),
    };
  }
  function threatHealth(kind) {
    return 1.375 * (kind === "boss" ? 2.5 : ENEMIES[kind]?.miniboss ? 2 : 1);
  }

  const BOSSES = [
    { name: "Overlord", skill: "Command Relay", color: "#d9b77d" },
    { name: "Rust Colossus", skill: "Siege Stomp", color: "#d4a080" },
    { name: "Storm Carrier", skill: "Drone Sortie", color: "#a8d5e1" },
    { name: "Crystal Brood", skill: "Crystal Hatch", color: "#c3a3de" },
    { name: "Iron Bastion", skill: "Fortification", color: "#c1c9b2" },
    { name: "Frost Sentinel", skill: "Cold Front", color: "#a8dfe8" },
    { name: "Dune Leviathan", skill: "Burrow", color: "#d6bd8d" },
    { name: "Ember Regent", skill: "Cinder Barrage", color: "#e5a082" },
  ];
  function bossFor(wave, seed) {
    const round = Math.max(0, Math.floor(wave / 5) - 1),
      bag = Array.from({ length: 8 }, (_, i) => i),
      r = EXPEDITION.rng(
        (seed ^ Math.imul(Math.floor(round / 8) + 1, 39439)) >>> 0,
      );
    for (let i = 7; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    return bag[round % 8];
  }
  const DEF = Object.fromEntries(TOWERS.map((t) => [t.id, t])),
    STARTERS = ["scout", "cannon", "freezer", "tesla", "farm"];
  const HIDDEN_LEVELS = {
    gargoyle: 2,
    "geode-heart": 3,
    stormglass: 4,
    "rift-lantern": 2,

    "vacuum-works": 3,
    "jack-in-the-box": 2,
    sandcastle: 3,
    "paint-mixer": 3,
    photocopier: 3,
    mimic: 1,
    boxer: 2,
    hydra: 3,
    "cathedral-bell": 1,
    grandmaster: 1,
    beekeeper: 3,
    "pressure-chef": 2,
    "rail-marshal": 3,
    paperwright: 2,
    mycelium: 3,
    "scrap-magnet": 3,
    pinball: 3,
    stitchwitch: 2,
    bubbleworks: 3,
    "wrecking-ball": 4,
    mirror: 2,
    scout: 2,
    cannon: 4,
    flame: 3,
    freezer: 3,
    mortar: 4,
    sniper: 2,
    ranger: 2,
    drone: 3,
    tesla: 4,
    prism: 2,
    magician: 2,
    "domino-depot": 3,
    "gravity-press": 3,
    chronologist: 3,
    warden: 3,
    reaper: 2,
    driller: 3,
  };
  const AIR_LEVELS = {
    "geode-heart": 4,
    cannon: 3,
    freezer: 4,
    flame: 4,
    mortar: 4,
    "pressure-chef": 5,
  };
  for (const d of TOWERS) {
    d.hiddenLevel = HIDDEN_LEVELS[d.id] || null;
    d.airLevel = d.air ? 1 : AIR_LEVELS[d.id] || null;
  }
  for (const [kind, level] of Object.entries(AIR_LEVELS)) {
    const d = DEF[kind];
    if (d && !d.air) {
      d.desc += " Air targeting at level " + level + ".";
      if (d.upgrades?.[level - 1])
        d.upgrades[level - 1].note += " Unlocks air targeting.";
    }
  }
  for (const [kind, level] of Object.entries(HIDDEN_LEVELS)) {
    const d = DEF[kind];
    if (!d) continue;
    if (
      d.upgrades?.[level - 1] &&
      !["ranger", "magician", "mirror"].includes(kind)
    )
      d.upgrades[level - 1].note += " Unlocks hidden detection.";
    if (!["ranger", "magician", "mirror"].includes(kind))
      d.desc += " Hidden detection at level " + level + ".";
  }
  const ENEMY_ROSTER =
    typeof module !== "undefined" && module.exports
      ? require("./enemy-roster.js")
      : root.GridEnemyRoster;
  const EXPEDITION =
    typeof module !== "undefined" && module.exports
      ? require("./expedition.js")
      : root.GridExpedition;
  const ENEMIES = {
    crawler: {
      name: "Crawler",
      hp: 1,
      speed: 1,
      armor: 0,
      leak: 1,
      reward: 20,
      sprite: "tdTank",
      color: "#84b899",
    },
    runner: {
      name: "Runner",
      hp: 0.65,
      speed: 1.8,
      armor: 0,
      leak: 1,
      reward: 22,
      sprite: "tdRunner",
      color: "#dcaf75",
    },
    armored: {
      name: "Armored",
      hp: 2.7,
      speed: 0.68,
      armor: 0.4,
      leak: 3,
      reward: 40,
      sprite: "tdArmor",
      color: "#a7b9c3",
    },
    shield: {
      name: "Shieldbearer",
      hp: 1.6,
      speed: 0.82,
      armor: 0.1,
      leak: 2,
      reward: 36,
      sprite: "tdSplitter",
      color: "#8dc4e5",
    },
    healer: {
      name: "Medic",
      hp: 1.6,
      speed: 0.9,
      armor: 0,
      leak: 2,
      reward: 38,
      sprite: "tdTank",
      color: "#a4d5a1",
    },
    splitter: {
      name: "Splitter",
      hp: 1.9,
      speed: 0.85,
      armor: 0,
      leak: 2,
      reward: 38,
      sprite: "tdSplitter",
      color: "#cba2d9",
    },
    shard: {
      name: "Shard",
      hp: 0.3,
      speed: 1.7,
      armor: 0,
      leak: 0.5,
      reward: 0,
      sprite: "tdRunner",
      color: "#b99bd5",
    },
    sapper: {
      name: "Disruptor",
      hp: 2,
      speed: 0.85,
      armor: 0.15,
      leak: 2,
      reward: 46,
      sprite: "tdArmor",
      color: "#e3a588",
    },
    air: {
      name: "Air Drone",
      hp: 0.95,
      speed: 1.35,
      armor: 0,
      leak: 2,
      reward: 32,
      sprite: "tdPlane",
      color: "#9dd3c7",
    },
    stalker: {
      name: "Stalker",
      hp: 1.25,
      speed: 1.15,
      armor: 0,
      leak: 2,
      reward: 38,
      sprite: "tdRunner",
      color: "#9d9bc7",
      hidden: true,
    },
    specter: {
      name: "Veil Wing",
      hp: 1.4,
      speed: 1.25,
      armor: 0.05,
      leak: 3,
      reward: 50,
      sprite: "tdPlane",
      color: "#b59ee4",
      hidden: true,
      air: true,
    },
    brood: {
      name: "Brood Carrier",
      hp: 3.4,
      speed: 0.62,
      armor: 0.15,
      leak: 4,
      reward: 60,
      sprite: "tdSplitter",
      color: "#ca9b78",
      children: "runner",
      childCount: 3,
    },
    bulwark: {
      name: "Bulwark",
      miniboss: true,
      minibossStrength: 0.85,
      hp: 4,
      speed: 0.55,
      armor: 0.55,
      leak: 5,
      reward: 65,
      sprite: "tdArmor",
      color: "#a89a83",
    },
    sprinter: {
      name: "Sprinter",
      hp: 0.9,
      speed: 2.25,
      armor: 0,
      leak: 2,
      reward: 36,
      sprite: "tdRunner",
      color: "#e0c067",
    },
    bomber: {
      name: "Bomb Drone",
      hp: 2.1,
      speed: 0.9,
      armor: 0.15,
      leak: 4,
      reward: 52,
      sprite: "tdPlane",
      color: "#db9275",
      air: true,
    },
    bastion: {
      name: "Bastion",
      hp: 4.1,
      speed: 0.6,
      armor: 0.35,
      leak: 5,
      reward: 78,
      sprite: "tdArmor",
      color: "#c2b391",
    },
    burrower: {
      name: "Burrower",
      hp: 2.4,
      speed: 0.95,
      armor: 0.12,
      leak: 3,
      reward: 64,
      sprite: "tdTank",
      color: "#b69a77",
    },
    courier: {
      name: "Courier",
      hp: 1.5,
      speed: 1.3,
      armor: 0.05,
      leak: 3,
      reward: 58,
      sprite: "tdRunner",
      color: "#d5ac6c",
    },
    aegis: {
      name: "Aegis Drone",
      hp: 2.7,
      speed: 0.85,
      armor: 0.1,
      leak: 4,
      reward: 82,
      sprite: "tdPlane",
      color: "#8eb6c4",
      air: true,
    },
    boss: {
      name: "Rust Colossus",
      hp: 1,
      speed: 0.58,
      armor: 0.2,
      leak: 60,
      reward: 360,
      sprite: "tdArmor",
      color: "#e9ab7c",
    },
  };
  Object.assign(ENEMIES, ENEMY_ROSTER.definitions);
  function water(m, c, r) {
    if (m.landCells) return !m.landCells.has(c + "," + r);
    return (
      !m.roads.has(c + "," + r) &&
      m.water.some(
        (w) =>
          c >= w.c &&
          c < w.c + w.w &&
          r >= w.r &&
          r < w.r + w.h &&
          (!m.key ||
            Math.pow((c + 0.5 - w.c - w.w / 2) / (w.w / 2), 2) +
              Math.pow((r + 0.5 - w.r - w.h / 2) / (w.h / 2), 2) <
              1),
      )
    );
  }
  function position(m, lane, progress) {
    const path = m.paths[lane % m.paths.length],
      d = clamp(progress, 0, path.total),
      i = Math.min(path.cells.length - 2, Math.floor(d / CELL)),
      f = (d - i * CELL) / CELL,
      a = path.cells[i],
      b = path.cells[i + 1];
    return {
      x: (a.c + 0.5 + (b.c - a.c) * f) * CELL,
      y: (a.r + 0.5 + (b.r - a.r) * f) * CELL,
      angle: Math.atan2(b.r - a.r, b.c - a.c),
    };
  }
  function rng(seed) {
    let n = seed >>> 0;
    return () => {
      n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
      return n / 4294967296;
    };
  }
  function wavePlan(wave, count, seed, mode = "defense") {
    const random = rng((seed + wave * 73519) >>> 0),
      n = Math.min(44, 8 + wave * 2 + (count - 1) * 3),
      units = [];
    for (let i = 0; i < n; i++) {
      const r = random();
      let kind = "crawler";
      if ((wave >= 2 && r < 0.24) || (wave === 1 && i > 3 && r < 0.12))
        kind = "runner";
      if (wave >= 3 && r >= 0.24 && r < 0.4) kind = "armored";
      if (wave >= 4 && r >= 0.4 && r < 0.5) kind = "shield";
      if (wave >= 6 && r >= 0.5 && r < 0.58) kind = "air";
      if (wave >= 7 && r >= 0.65 && r < 0.75) kind = "healer";
      if (wave >= 8 && r >= 0.75 && r < 0.86) kind = "splitter";
      if (wave >= 9 && r >= 0.86 && r < 0.93) kind = "sapper";
      if (wave >= 5 && r > 0.93) kind = "stalker";
      if (wave >= 10 && r < 0.09) kind = "sprinter";
      if (wave >= 11 && r > 0.82 && r < 0.89) kind = "brood";
      if (wave >= 12 && r > 0.15 && r < 0.23) kind = "bulwark";
      if (wave >= 13 && r > 0.56 && r < 0.63) kind = "bomber";
      if (wave >= 14 && r > 0.93) kind = "specter";
      if (wave >= 16 && r >= 0.09 && r < 0.16) kind = "bastion";
      if (wave >= 19 && r >= 0.4 && r < 0.47) kind = "burrower";
      if (wave >= 22 && r < 0.06) kind = "courier";
      if (wave >= 25 && r >= 0.65 && r < 0.72) kind = "aegis";
      units.push(kind);
    }
    if (wave === 3) units[units.length - 1] = "armored";
    if (wave === 4) units[units.length - 1] = "shield";
    if (wave === 5) units[units.length - 1] = "stalker";
    if (wave === 6) units[units.length - 1] = "air";
    for (const [intro, kind] of [
      [10, "sprinter"],
      [11, "brood"],
      [12, "bulwark"],
      [13, "bomber"],
      [14, "specter"],
      [16, "bastion"],
      [19, "burrower"],
      [22, "courier"],
      [25, "aegis"],
    ])
      if (wave === intro) units[units.length - 1] = kind;
    if (wave === 7) units[units.length - 1] = "healer";
    if (wave === 8) units[units.length - 1] = "splitter";
    if (wave === 9) units[units.length - 1] = "sapper";
    ENEMY_ROSTER.waveMix(units, wave, random);
    // Replace some optional flyers with grounded counterparts; retain introductions.
    for (let i = 0; i < units.length; i++)
      if (
        (units[i] === "air" || ENEMIES[units[i]]?.air) &&
        !(wave === 6 && i === units.length - 1) &&
        !(ENEMY_ROSTER.info[units[i]]?.[0] === wave) &&
        !(units[i] === "specter" && wave === 14) &&
        random() < 0.6
      )
        units[i] =
          units[i] === "specter"
            ? "stalker"
            : units[i] === "afterburner"
              ? "runner"
              : units[i] === "bomber"
                ? "sapper"
                : units[i] === "aegis"
                  ? "shield"
                  : "armored";
    if (wave % 5 === 0) units.push("boss");
    if (mode === "rush")
      for (let i = 0; i < Math.floor(wave * 0.6); i++)
        units.unshift(i % 3 ? "runner" : "crawler");
    if (mode === "siege") {
      const boss = units.indexOf("boss");
      if (boss >= 0) units.splice(boss, 1);
      units.splice(0, Math.floor(units.length * 0.35));
      if (wave % 2 === 0 && !units.includes("boss")) units.push("boss");
      if (wave >= 2) units.unshift("armored", "shield");
    }
    const boss = units.indexOf("boss");
    if (boss >= 0) units.splice(boss, 1);
    for (let i = units.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [units[i], units[j]] = [units[j], units[i]];
    }
    if (boss >= 0) units.push("boss");
    return units;
  }
  function waveIntel(plan) {
    return {
      air: plan.filter((k) => k === "air" || ENEMIES[k]?.air).length,
      hidden: plan.filter((k) => ENEMIES[k]?.hidden).length,
      stealthAir: plan.filter(
        (k) => ENEMIES[k]?.hidden && (k === "air" || ENEMIES[k]?.air),
      ).length,
      boss: plan.filter((k) => k === "boss").length,
      miniboss: plan.filter((k) => ENEMIES[k]?.miniboss).length,
    };
  }
  function freshProfile() {
    return { coins: 250, unlocked: [...STARTERS], loadout: [...STARTERS] };
  }
  function routeMarkers(game) {
    if (game.phase !== "build") return [];
    const markers = [],
      spacing = CELL * 3,
      offset = (game.time * 105) % spacing;
    game.arena.paths.forEach((path, lane) => {
      for (let progress = offset; progress < path.total; progress += spacing)
        markers.push({ ...position(game.arena, lane, progress), lane });
    });
    return markers;
  }
  // Fresh runs draw a biome and route from a seed; saved defenses retain theirs.
  function randomBattlefield(seed) {
    const random = rng(Math.imul(seed >>> 0, 0x9e3779b1) ^ 0x67a1b39d),
      map = Math.floor(random() * MAPS.length);
    return {
      map,
      seed: seed >>> 0,
      procedural: true,
      layoutId: chooseLayout(seed, map),
    };
  }
  function cameraLayout(width, height, count = 2, split = false) {
    if (split && count === 2) {
      const paneWidth = width / 2,
        side = width > 1100 ? 194 : width > 760 ? 162 : 0;
      return [0, 1].map((id) => ({
        id,
        x: id * paneWidth,
        y: 0,
        w: paneWidth,
        h: height,
        cx: id * paneWidth + (paneWidth + side) / 2,
        cy: (height - 150 + 100) / 2,
        usableW: Math.max(160, paneWidth - side - 24),
        usableH: Math.max(160, height - 250),
      }));
    }
    const side =
      width > 1100 ? (count === 2 ? 245 : 280) : width > 760 ? 215 : 0;
    return [
      {
        id: null,
        x: 0,
        y: 0,
        w: width,
        h: height,
        cx: count === 2 ? width / 2 : (width - side) / 2,
        cy: (height - 180 + 110) / 2,
        usableW: Math.max(160, width - side * (count === 2 ? 2 : 1)),
        usableH: Math.max(160, height - 290),
      },
    ];
  }
  function enemyLook(seed, wave, serial, kind, theme = "grass") {
    const random = rng(
      (seed ^ Math.imul(wave + 1, 73519) ^ Math.imul(serial, 19391)) >>> 0,
    );
    return {
      variant: Math.floor(random() * 4),
      accent: BIOMES.faction(theme).accent,
      environment: theme,
      scale: kind === "boss" ? 1 : 0.93 + random() * 0.14,
      stripe: random() > 0.5,
      wear: Math.floor(random() * 4),
    };
  }
  // Scenic tiles remain buildable. Their props clear beneath builders and towers.
  function sceneryPlan(m) {
    const random = rng((m.seed || 1) ^ 0x51a79c13),
      items = [];
    const safe = (c, r) =>
      c >= 1 &&
      r >= 1 &&
      c < m.cols - 1 &&
      r < m.rows - 1 &&
      !m.roads.has(c + "," + r) &&
      !water(m, c, r) &&
      Math.hypot(c - m.start.c, r - m.start.r) > 2.5;
    const nearRoad = (c, r) =>
      [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].some(([dc, dr]) => m.roads.has(c + dc + "," + (r + dr)));
    const clusters = Array.from({ length: 7 }, () => ({
      c: random() * m.cols,
      r: random() * m.rows,
    }));
    for (let r = 1; r < m.rows - 1; r++)
      for (let c = 1; c < m.cols - 1; c++) {
        if (!safe(c, r)) continue;
        const edge = nearRoad(c, r),
          center = Math.min(
            ...clusters.map((p) => Math.hypot(c - p.c, r - p.r)),
          ),
          cluster = center < 2.6;
        const roll = random();
        if (roll > (edge ? 0.025 : cluster ? 0.34 : 0.028)) continue;
        const kinds =
          m.theme === "fungal"
            ? ["mushroom", "mushroom", "rock", "bush"]
            : m.theme === "ruins"
              ? ["ruin", "rock", "ore", "sign"]
              : edge
                ? ["lamp", "crate", "barrier", "sign"]
                : m.theme === "grass"
                  ? center < 1.1
                    ? ["tent", "crate", "lamp"]
                    : ["pine", "pine", "tree", "bush", "rock"]
                  : m.theme === "quarry"
                    ? [
                        "rock",
                        "rock",
                        "ore",
                        "pipe",
                        "crate",
                        "pump",
                        "barrier",
                      ]
                    : center < 1.1
                      ? ["hut", "antenna", "crate"]
                      : ["pine", "rock", "ice", "ice"];
        const kind = kinds[Math.floor(random() * kinds.length)];
        if (items.some((p) => Math.hypot(p.c - c, p.r - r) < 1.9)) continue;
        if (
          (!edge && nearRoad(c + 1, r)) ||
          (!edge && nearRoad(c - 1, r)) ||
          (!edge && nearRoad(c, r + 1)) ||
          (!edge && nearRoad(c, r - 1))
        )
          continue;
        items.push({
          c,
          r,
          kind,
          size: 0.8 + random() * 0.35,
          rotation: (Math.floor(random() * 4) * Math.PI) / 2,
          variant: Math.floor(random() * 3),
        });
      }
    return items;
  }
  class Game {
    constructor({
      count = 2,
      map = 0,
      shared = true,
      difficulty = "standard",
      auto = false,
      loadouts = [STARTERS, STARTERS],
      seed = Date.now(),
      procedural = false,
      randomized = false,
      evolutions = [false, false],
      regents = [false, false],
      mode = "defense",
      campaignMission = 0,
      layoutId = null,
      speed = 1,
    } = {}) {
      this.randomized = !!randomized;
      this.evolutionEquipped = [!!evolutions[0], !!evolutions[1]];
      this.regentEquipped = [!!regents[0], !!regents[1]];
      this.release435Revision = 1;
      this.release436Revision = 1;
      this.release438Revision = 1;
      this.release439Revision = 1;
      this.release440Revision = 1;
      this.evolutionScene = null;
      this.necroDomain = null;
      this.release433Revision = 1;
      this.release432Revision = 1;
      this.draftRolls = [0, 0];
      this.baseOffers = [];
      this.count = count === 1 ? 1 : 2;
      this.map = clamp(Math.floor(map) || 0, 0, 2);
      this.shared = !!shared;
      this.difficulty = ["relaxed", "standard", "veteran"].includes(difficulty)
        ? difficulty
        : "standard";
      this.auto = !!auto;
      this.layoutId =
        Number.isInteger(layoutId) &&
        layoutId >= 0 &&
        layoutId < MAP_VARIANTS.length
          ? layoutId
          : null;
      this.speed =
        Number.isInteger(speed) && speed >= 1 && speed <= 20 ? speed : 1;
      this.routeRevision = 2;
      this.balanceRevision = 2;
      this.towerBalanceRevision = 1;
      this.courtRevision = 1;
      this.enemyHealthRevision = 1;
      this.mirrorRevision = 2;
      this.threatRevision = 1;
      this.balance426Revision = 1;
      this.balance427Revision = 1;
      this.release428Revision = 1;
      this.release430Revision = 1;
      this.siege431Revision = 1;
      this.themeOverride = null;
      this.bossHazards = [];
      this.bossShots = [];
      this.devices = [];
      this.airstrikes = [];
      this.droneOrders = [];
      this.railOrders = [];
      this.railTunnels = [];
      this.railTrains = [];
      this.chasms = [];
      this.electrocutions = [];
      this.mimicFades = [];
      this.bearTraps = [];
      this.drilledGround = [];
      this.seed = seed >>> 0;
      this.procedural = !!procedural;
      this.mode = MODES[mode] ? mode : "defense";
      this.campaign =
        this.mode === "campaign" ? CAMPAIGN.create(campaignMission) : null;
      if (this.campaign) {
        const m = CAMPAIGN.missions[this.campaign.mission];
        this.map = m.map;
        this.layoutId = m.layout;
        this.procedural = true;
      }
      this.runId =
        this.seed +
        "-" +
        Date.now() +
        "-" +
        Math.random().toString(36).slice(2, 7);
      this.time = 0;
      this.elapsed = 0;
      this.wave = 0;
      this.phase = "build";
      this.baseMax =
        this.difficulty === "relaxed"
          ? 140
          : this.difficulty === "veteran"
            ? 80
            : 100;
      this.baseHp = this.baseMax;
      this.baseUpgrades = {
        saw: false,
        armor: false,
        sawOwner: 0,
        nextSawAt: 0,
      };
      this.baseSaws = [];
      this.baseOrdnance = [];
      this.baseBattery = {
        mortar: 0,
        arcrail: 0,
        flamegate: 0,
        mortarOwner: 0,
        arcrailOwner: 0,
        flamegateOwner: 0,
      };
      this.cash = this.count * 500;
      this.players = Array.from({ length: this.count }, (_, id) => {
        const m = this.arena,
          startC = m.start.c + id * 3,
          startR = m.start.r + id;
        let c = startC,
          r = startR;
        const legal = (x, y) =>
          x >= 0 &&
          y >= 0 &&
          x < m.cols &&
          y < m.rows &&
          !m.roads.has(x + "," + y) &&
          !water(m, x, y);
        if (!legal(c, r)) {
          let found = false;
          for (let radius = 1; radius < m.cols + m.rows && !found; radius++)
            for (let dy = -radius; dy <= radius && !found; dy++)
              for (const dx of [-radius + Math.abs(dy), radius - Math.abs(dy)])
                if (legal(startC + dx, startR + dy)) {
                  c = startC + dx;
                  r = startR + dy;
                  found = true;
                  break;
                }
        }
        return {
          id,
          color: id ? "#efbd78" : "#8ed2db",
          c,
          r,
          x: (c + 0.5) * CELL,
          y: (r + 0.5) * CELL,
          px: (c + 0.5) * CELL,
          py: (r + 0.5) * CELL,
          cash: 500,
          slot: 0,
          loadout: [
            ...new Set((loadouts[id] || STARTERS).filter((k) => DEF[k])),
          ].slice(0, 5),
          kills: 0,
          damage: 0,
        };
      });
      for (const p of this.players)
        for (const key of STARTERS)
          if (p.loadout.length < 5 && !p.loadout.includes(key))
            p.loadout.push(key);
      this.towers = [];
      this.enemies = [];
      this.shots = [];
      this.fields = [];
      this.queue = [];
      this.events = [];
      this.serial = 0;
      this.kills = 0;
      this.leaks = 0;
      this.waveResolved = 0;
      this.waveTotal = 0;
      this.coinsEarned = 0;
      this.prepUntil = 0;
      this.endless = false;
      this.nextSpawn = 0;
      this.waveSpawns = 0;
      if (this.randomized) this.initializeDraft();
    }
    get arena() {
      if (!this.procedural && !this.themeOverride) return MAPS[this.map];
      if (!this._arena)
        this._arena = this.procedural
          ? generateMap(this.map, this.seed, this.layoutId)
          : { ...MAPS[this.map] };
      if (this.themeOverride) this._arena.theme = this.themeOverride;
      return this._arena;
    }
    setSpeed(value) {
      if (!Number.isInteger(value) || value < 1 || value > 20) return false;
      this.speed = value;
      return true;
    }
    resetFrameClock() {
      this._accumulator = 0;
    }
    advance(realSeconds, beforeStep = () => {}) {
      if (
        ["won", "over"].includes(this.phase) ||
        this.evolutionScene ||
        this.campaign?.scene
      )
        return 0;
      const maxSteps = Math.max(18, this.speed * 6);
      this._accumulator = Math.min(
        maxSteps * DT,
        (this._accumulator || 0) + clamp(realSeconds, 0, 0.1) * this.speed,
      );
      let steps = 0;
      while (this._accumulator + 1e-10 >= DT && steps < maxSteps) {
        beforeStep();
        this.step(DT);
        this._accumulator = Math.max(0, this._accumulator - DT);
        steps++;
        if (["won", "over"].includes(this.phase) || this.campaign?.scene) {
          this._accumulator = 0;
          break;
        }
      }
      return steps;
    }
    get frameAlpha() {
      return clamp((this._accumulator || 0) / DT, 0, 1);
    }
    maxLevel(kind) {
      if (typeof kind !== "string" && kind.mimic) return 1;
      return DEF[typeof kind === "string" ? kind : kind.kind].maxLevel || 6;
    }
    mirrorReflectUnlocked(owner) {
      return this.towers.some(
        (t) =>
          t.kind === "mirror" &&
          t.owner === owner &&
          !t.mirrorPanel &&
          !t.mimic &&
          t.level >= 3,
      );
    }
    abilityUnlocked(t) {
      const d = DEF[t.kind];
      return (
        d.activeAbility !== false &&
        t.level >= d.abilityLevel &&
        this.wave >= d.abilityWave
      );
    }
    abilities(id) {
      return this.towers.filter(
        (t) => !t.mimic && t.owner === id && this.abilityUnlocked(t),
      );
    }
    upgradeName(kind, level) {
      const d = DEF[kind],
        names = {
          scout: [
            "Scout",
            "Range Kit",
            "Dual Fire",
            "Combat Armor",
            "Rapid Fire",
            "Field Commander",
          ],
          sniper: [
            "Spotter",
            "Optic Kit",
            "Marked Rounds",
            "Anti-Materiel",
            "Stabilized Optics",
            "Execution",
          ],
          cannon: [
            "Field Gun",
            "Breech Kit",
            "Blast Shells",
            "Heavy Barrel",
            "Bombardment",
            "Siege Cannon",
          ],
          freezer: [
            "Coolant Gun",
            "Chiller",
            "Ice Burst",
            "Cryo Chamber",
            "Cryogenic Array",
            "Polar Battery",
          ],
          tesla: [
            "Arc Coil",
            "Capacitor",
            "Chain Node",
            "High Voltage",
            "Overload",
            "Storm Coil",
          ],
          farm: [
            "Smallholding",
            "Irrigation",
            "Greenhouse",
            "Plantation",
            "Harvest Crew",
            "Agri Complex",
          ],
          flame: [
            "Burner",
            "Fuel Tank",
            "Wide Nozzle",
            "Pressurized Fuel",
            "Inferno",
            "Dragonfire",
          ],
          mortar: [
            "Mortar",
            "Loader",
            "Heavy Shells",
            "Fortified Pit",
            "Barrage",
            "Siege Mortar",
          ],
          beacon: [
            "Beacon",
            "Signal Boost",
            "Command Link",
            "Forward HQ",
            "Rally Station",
            "High Command",
          ],
          drone: [
            "Drone Dock",
            "Flight Control",
            "Wingman",
            "Armored Hangar",
            "Sortie",
            "Carrier Dock",
          ],
          prism: [
            "Lens",
            "Focus Ring",
            "Refraction",
            "Resonator",
            "Prism Storm",
            "Spectrum Array",
          ],
        };
      const specialistNames = {
        burst: [
          "Breech Kit",
          "Triple Breech",
          "Penetrator",
          "Fire Control",
          "Barrage Frame",
        ],
        scatter: [
          "Choke Kit",
          "Spread Rack",
          "Flechettes",
          "Fire Control",
          "Broadside",
        ],
        ricochet: [
          "Hard Edges",
          "Third Bounce",
          "Piercing Rim",
          "Circuit Drive",
          "Return Array",
        ],
        venom: [
          "Pressure Kit",
          "Long Exposure",
          "Corrosive Mix",
          "Catalyst Control",
          "Bio Reactor",
        ],
        cryo: [
          "Coolant Kit",
          "Deep Chill",
          "Ice Lenses",
          "Cryo Control",
          "Glacial Core",
        ],
        seismic: [
          "Hydraulic Kit",
          "Wide Impact",
          "Tungsten Ram",
          "Pulse Control",
          "Fault Engine",
        ],
        laser: [
          "Focus Kit",
          "Split Lens",
          "Particle Core",
          "Beam Control",
          "Radiant Array",
        ],
        gravity: [
          "Mass Kit",
          "Wide Field",
          "Dense Core",
          "Field Control",
          "Event Engine",
        ],
        traps: [
          "Contact Fuse",
          "Heavy Charge",
          "Shaped Charge",
          "Remote Control",
          "Road Network",
        ],
        summon: [
          "Flight Kit",
          "Wingman",
          "Armored Wings",
          "Squadron Control",
          "Fleet Dock",
        ],
        support: [
          "Signal Kit",
          "Wide Coverage",
          "Hardened Relay",
          "Command Link",
          "Network Core",
        ],
        industry: [
          "Production Kit",
          "Assembly Line",
          "Heavy Industry",
          "Supply Control",
          "Industrial Hub",
        ],
        hex: [
          "Etched Core",
          "Deep Mark",
          "Bound Sigil",
          "Ritual Control",
          "Eclipse Shrine",
        ],
        execution: [
          "Optic Kit",
          "Heavy Rounds",
          "Piercing Chamber",
          "Target Control",
          "Judgment Frame",
        ],
        orbit: [
          "Tracking Kit",
          "Orbital Links",
          "Dense Payload",
          "Orbital Control",
          "Celestial Array",
        ],
        siege: [
          "Loading Kit",
          "Heavy Payload",
          "Shaped Shell",
          "Battery Control",
          "Fortress Frame",
        ],
      };
      return (
        d.upgrades?.[level - 1]?.name ||
        names[kind]?.[level - 1] ||
        (level > 1 && specialistNames[d.family]?.[level - 2]) ||
        [
          d.name,
          "Reinforced " + d.name,
          "Specialist " + d.name,
          "Elite " + d.name,
          "Command " + d.name,
          "Masterwork " + d.name,
        ][level - 1]
      );
    }
    upgradeNote(t) {
      const d = DEF[t.kind],
        next = t.level + 1;
      if (next > this.maxLevel(t)) return "Mastery complete.";
      if (d.upgrades) return d.upgrades[next - 1].note;
      if (
        d.activeAbility === false &&
        !["sniper", "freezer"].includes(t.kind) &&
        next === 5
      )
        return t.kind === "farm"
          ? "Expanded planting and increased wave income. No active ability."
          : "Improved damage, fire rate and coverage. No active ability.";
      if (t.kind === "sniper" && next === 5)
        return "Stabilized Optics · Stronger precision fire. Execution unlocks at maximum level; no active ability.";
      if (t.kind === "sniper" && next === 6)
        return "Execution · Automatically charges a lethal shot every 10s: kills normal enemies, 100% maximum HP against minibosses, 60% against bosses.";
      if (t.kind === "freezer" && next >= 4)
        return [
          "Cryo Chamber · Direct hits have a 15% chance to encase enemies in ice.",
          "Cryogenic Array · Ice-cube chance rises to 24%; improved fire and range.",
          "Polar Battery · Ice-cube chance rises to 35%. Minibosses and bosses resist duration; thawed enemies briefly resist refreezing.",
        ][next - 4];
      if (d.upgrades) return d.upgrades[next - 1].note;
      const specialty = {
        scout: "Adds a second firing lane.",
        cannon: "Wider explosive radius.",
        freezer: "Ice rounds chill nearby enemies.",
        tesla: "Lightning gains another jump.",
        farm: "Larger crops and wave payouts.",
        sniper: "Precision rounds mark their target.",
        flame: "Hotter burns and a wider flame cone.",
        mortar: "Larger shells and explosion radius.",
        beacon: "Stronger damage and fire-rate support.",
        drone: "An additional drone targets another enemy.",
        prism: "Beam damage ramps faster.",
        burst: "Adds another barrel to each burst.",
        scatter: "Hits additional enemies each volley.",
        ricochet: "Projectiles gain another bounce.",
        venom: "Poison persists two seconds longer.",
        cryo: "Extra ice targets and wider piercing shots.",
        seismic: "Wider shockwave coverage.",
        laser: "Wider lances and additional split beams.",
        gravity: "Wider gravity fields.",
        traps: "Mines deal a much stronger contact blast.",
        summon: "An additional aircraft joins the squadron.",
        support: "Increases the support aura's reach and strength.",
        industry: "Larger income payouts and production.",
        hex: "Stronger curses and soul damage.",
        execution: "Stronger armor-piercing finishing shots.",
        orbit: "Additional orbital impact targets.",
        siege: "A wider and heavier artillery barrage.",
      };
      return (
        this.upgradeName(t.kind, next) +
        " · " +
        (next === 3
          ? specialty[d.family]
          : next === 4
            ? "Armor-piercing rounds; stronger support and income."
            : next === 5
              ? "Ability: level " +
                d.abilityLevel +
                " / wave " +
                d.abilityWave +
                "."
              : next === 6
                ? "16× base damage, faster fire and expanded coverage."
                : "65% more damage and reinforced platform.")
      );
    }
    emit(type, data = {}) {
      this.events.push({ id: ++this.serial, type, t: this.time, ...data });
      if (this.events.length > 130) this.events.shift();
    }
    balance(id) {
      return this.shared ? this.cash : this.players[id]?.cash || 0;
    }
    spend(id, cost) {
      if (!Number.isFinite(cost) || cost < 0 || this.balance(id) < cost)
        return false;
      if (this.shared) this.cash -= cost;
      else this.players[id].cash -= cost;
      return true;
    }
    cashBonus() {
      return this.shared && this.count > 1 ? 1.1 : 1;
    }
    addCash(amount, owner = 0, split = false, reward = true) {
      if (reward) amount *= this.cashBonus();
      if (this.shared) this.cash += amount;
      else if (split) {
        for (const p of this.players) p.cash += amount / this.count;
      } else if (this.players[owner]) this.players[owner].cash += amount;
      return amount;
    }
    select(id, slot) {
      const p = this.players[id];
      if (!p || !Number.isInteger(slot) || slot < 0 || slot >= 5) return false;
      p.slot = slot;
      return true;
    }
    setCursor(id, c, r) {
      const p = this.players[id],
        m = this.arena;
      if (!p || !Number.isInteger(c) || !Number.isInteger(r)) return false;
      p.c = clamp(c, 0, m.cols - 1);
      p.r = clamp(r, 0, m.rows - 1);
      return true;
    }
    moveCursor(id, dx, dy) {
      const p = this.players[id];
      return p && this.setCursor(id, p.c + Math.sign(dx), p.r + Math.sign(dy));
    }
    towerAt(c, r) {
      return this.towers.find((t) => t.c === c && t.r === r) || null;
    }
    placement(id, c = this.players[id]?.c, r = this.players[id]?.r) {
      const p = this.players[id],
        m = this.arena,
        def = p && DEF[p.loadout[p.slot]];
      if (!p || !def) return { ok: false, reason: "Select a tower." };
      if (!["build", "playing"].includes(this.phase))
        return { ok: false, reason: "The match has ended." };
      if (c < 0 || r < 0 || c >= m.cols || r >= m.rows)
        return { ok: false, reason: "Outside the map." };
      if (m.roads.has(c + "," + r))
        return { ok: false, reason: "Keep the enemy path clear." };
      if (water(m, c, r))
        return { ok: false, reason: "Towers need solid ground." };
      if (this.towerAt(c, r))
        return { ok: false, reason: "A tower is already here." };
      const crater = this.drilledAt(c, r);
      if (crater)
        return {
          ok: false,
          reason:
            "Drilled ground recovers in " +
            Math.ceil(crater.until - this.time) +
            "s.",
        };
      if (
        def.limit &&
        this.towers.filter((t) => t.kind === def.id && t.owner === id).length >=
          def.limit
      )
        return {
          ok: false,
          reason:
            def.name +
            " limit: " +
            def.limit +
            " per player, including relays.",
        };
      if (this.towers.filter((t) => t.owner === id).length >= 18)
        return { ok: false, reason: "Tower limit: 18 per player." };
      if (
        (def.id === "farm" || def.family === "industry") &&
        this.towers.filter(
          (t) =>
            t.owner === id &&
            (t.kind === "farm" || DEF[t.kind].family === "industry"),
        ).length >= 3
      )
        return { ok: false, reason: "Economy limit: 3 per player." };
      if (HIGH_TOWERS.has(def.id) && !highGround(m, c, r))
        return {
          ok: false,
          reason: "High ground only. Choose a raised stone shelf.",
        };
      if (def.id !== "mimic" && !HIGH_TOWERS.has(def.id) && highGround(m, c, r))
        return {
          ok: false,
          reason: "Low ground only. Choose ordinary land, not a stone shelf.",
        };
      if (def.id === "mimic") {
        if (this.towers.filter((t) => t.mimic && t.owner === id).length >= 2)
          return { ok: false, reason: "Mimic limit: two per player." };
        if (!this.mimicCandidates(c, r).length)
          return {
            ok: false,
            reason:
              "Place beside a tower. High-ground copies also need a stone shelf.",
          };
      }
      if (this.balance(id) < def.price)
        return {
          ok: false,
          reason: "Need $" + Math.ceil(def.price - this.balance(id)) + " more.",
        };
      return {
        ok: true,
        price: def.price,
        kind: def.id,
        mirrorPanel: def.id === "mirror" && this.mirrorReflectUnlocked(id),
      };
    }
    place(id) {
      const p = this.players[id],
        check = this.placement(id);
      if (!check.ok) return check;
      if (!this.spend(id, check.price))
        return { ok: false, reason: "Not enough cash." };
      const t = {
        id: "t" + ++this.serial,
        kind: check.kind,
        owner: id,
        c: p.c,
        r: p.r,
        x: (p.c + 0.5) * CELL,
        y: (p.r + 0.5) * CELL,
        level: check.mirrorPanel ? 3 : 1,
        ...(check.kind === "mirror"
          ? { mirrorPanel: !!check.mirrorPanel }
          : {}),
        spent: check.price,
        angle: -Math.PI / 2,
        fireAt: this.time + 0.1,
        abilityReady: this.time + DEF[check.kind].cooldown,
        activeUntil: 0,
        rallyUntil: 0,
        stunUntil: 0,
        target: null,
        lockAt: 0,
        priority: "first",
        lastHarvest: -1,
      };
      if (check.kind === "mimic") {
        const candidates = this.mimicCandidates(p.c, p.r),
          source =
            candidates[Math.floor(this.towerRandom(t) * candidates.length)];
        t.kind = source.kind;
        t.level = source.level;
        t.mimic = true;
        t.mimicSource = source.id;
        t.mimicStart = this.elapsed;
        t.mimicUntil = this.elapsed + 30;
        t.mimicFormAt = this.time;
        t.abilityReady = this.time + 0.6;
        if (t.kind === "sniper" && t.level >= 6)
          t.deadshotReadyAt = this.time + 1;
      }
      this.towers.push(t);
      this.emit("build", { x: t.x, y: t.y, owner: id });
      return { ok: true, tower: t };
    }
    canControl(id, t) {
      return !!t && (t.owner === id || this.shared);
    }
    canUpgrade(id, t) {
      return !!this.players[id] && !!t && !t.mimic;
    }
    upgradeCost(t) {
      if (DEF[t.kind].upgradeCosts)
        return DEF[t.kind].upgradeCosts[t.level] || 0;
      const supplier = this.towers
        .filter(
          (b) =>
            DEF[b.kind].trait === "discount" &&
            b.stunUntil <= this.time &&
            dist(b, t) < this.stats(b, false).range,
        )
        .sort((a, b) => b.level - a.level)[0];
      const discount = supplier ? 0.85 - (supplier.level - 1) * 0.03 : 1;
      return (
        Math.ceil(
          ((DEF[t.kind].upgradePrice ?? DEF[t.kind].price) *
            LEVELS[Math.min(6, t.level + 1)].cost *
            discount) /
            5,
        ) * 5
      );
    }
    upgrade(id, t = this.towerAt(this.players[id]?.c, this.players[id]?.r)) {
      if (!["build", "playing"].includes(this.phase))
        return { ok: false, reason: "The match has ended." };
      if (t?.mimic)
        return { ok: false, reason: "Temporary Mimics cannot be upgraded." };
      if (!this.canUpgrade(id, t))
        return { ok: false, reason: "Select a tower to upgrade." };
      if (t.level >= this.maxLevel(t))
        return { ok: false, reason: "Maximum upgrade reached." };
      const price = this.upgradeCost(t);
      if (!this.spend(id, price))
        return {
          ok: false,
          reason: "Need $" + Math.ceil(price - this.balance(id)) + " more.",
        };
      t.level++;
      if (t.kind === "mirror") t.mirrorBeam = null;
      if (t.kind === "rail-marshal" && t.level === 4)
        t.abilityReady = this.time;
      if (t.kind === "sniper" && t.level === 6) {
        t.deadshotReadyAt = this.time + 10;
        t.snipeLock = null;
      }
      t.spent += price;
      if (t.level === DEF[t.kind].abilityLevel) t.abilityReady = this.time + 2;
      t.upgradeAt = this.time;
      this.emit("upgrade", {
        x: t.x,
        y: t.y,
        owner: t.owner,
        kind: t.kind,
        level: t.level,
        color: DEF[t.kind].color,
      });
      return { ok: true };
    }
    sell(id, t = this.towerAt(this.players[id]?.c, this.players[id]?.r)) {
      if (!["build", "playing"].includes(this.phase) || !t || t.owner !== id)
        return { ok: false, reason: "Only the owner can sell this tower." };
      const amount = Math.floor(t.spent * 0.7);
      this.addCash(amount, id, false, false);
      this.towers = this.towers.filter((q) => q !== t);
      this.emit("sell", { x: t.x, y: t.y });
      return { ok: true, amount };
    }
    setPriority(
      id,
      t = this.towerAt(this.players[id]?.c, this.players[id]?.r),
    ) {
      if (!this.canControl(id, t)) return false;
      const values = ["first", "strong", "last", "fast"];
      t.priority = values[(values.indexOf(t.priority) + 1) % values.length];
      return true;
    }
    stats(t, buffs = true) {
      const d = DEF[t.kind],
        s = {
          damage: d.damage * LEVELS[t.level].damage,
          rate: d.rate * LEVELS[t.level].rate,
          range: d.range * CELL * LEVELS[t.level].range,
          air: d.air || !!(AIR_LEVELS[t.kind] && t.level >= AIR_LEVELS[t.kind]),
          hidden: this.detectsHidden(t),
          slow: Math.max(0.25, 0.65 - (t.level - 1) * 0.08),
          splash:
            (t.kind === "mortar" ? 1.5 : 1.1) *
            CELL *
            (1 + (t.level - 1) * 0.08),
          chain: 3 + Math.floor((t.level - 1) / 2),
          pierce: t.level >= 4,
          count: 2 + (t.level >= 3 ? 1 : 0) + (t.level >= 6 ? 2 : 0),
          trait: d.trait,
          family: d.family,
          active: t.activeUntil > this.time,
          color: d.color,
          source: t.kind,
          level: t.level,
        };
      if (t.kind === "mirror") {
        const level = clamp(t.level, 1, 3);
        s.damage = t.mirrorPanel ? 0 : [0, 16, 10, 30][level];
        s.rate = [0, 1, 0.18, 0.18][level];
        s.range = (t.mirrorPanel ? 6 : [0, 3, 4.4, 4.8][level]) * CELL;
        s.slow = 0.65;
        s.pierce = level >= 3;
      }
      if (CURIO.ids.includes(t.kind)) s.damage *= 0.72;
      if (t.kind === "hydra")
        s.damage *= t.level === 1 ? 0.88 : t.level === 2 ? 0.95 : 1;
      if (t.kind === "boxer")
        s.damage = d.damage * (1 + (LEVELS[t.level].damage - 1) * 0.48);
      if (t.kind === "reaper" && t.level === 6) s.damage *= 0.65;
      if (t.level >= 3) {
        if (t.kind === "cannon") s.splash *= 1.4;
        if (t.kind === "freezer") s.splash = CELL * (0.8 + t.level * 0.05);
        if (t.kind === "flame") s.range *= 1.1;
      }
      if (buffs) {
        let bonus = 0,
          rate = 0;
        for (const b of this.towers)
          if (
            b.kind === "beacon" &&
            b !== t &&
            b.stunUntil <= this.time &&
            dist(b, t) < this.stats(b, false).range
          ) {
            bonus = Math.max(bonus, 0.18 + (b.level - 1) * 0.08);
            rate = Math.max(rate, 0.1 + (b.level - 1) * 0.04);
          }
        s.damage *= 1 + bonus;
        s.rate *= 1 - rate;
      }
      if (buffs)
        for (const family of ["range", "haste", "blessing", "reveal"]) {
          const b = this.towers
            .filter(
              (b) =>
                b !== t &&
                DEF[b.kind].trait === family &&
                b.stunUntil <= this.time &&
                dist(b, t) < this.stats(b, false).range,
            )
            .sort((a, b) => b.level - a.level)[0];
          if (b) {
            if (family === "range" || family === "blessing")
              s.range *= 1.12 + b.level * 0.06;
            if (family === "haste") s.rate *= 0.9 - b.level * 0.05;
            if (family === "blessing") s.damage *= 1.12 + b.level * 0.09;
            if (family === "reveal") s.pierce = true;
          }
        }
      if (d.trait === "soul")
        s.damage *= 1 + Math.min(1.5, (t.souls || 0) * 0.04);
      if (t.activeUntil > this.time && d.trait) {
        s.damage *= 2;
        s.rate *= 0.6;
        s.count += 2;
      }
      if (t.chilledUntil > this.time) s.rate *= 1.3;
      if (t.scorchedUntil > this.time) s.rate *= 1.18;
      if (t.rallyUntil > this.time) {
        s.damage *= 1.4;
        s.rate *= 0.6;
      }
      if (t.activeUntil > this.time) {
        if (t.kind === "scout") s.rate /= 2.7;
        if (t.kind === "tesla") {
          s.damage *= 2.5;
          s.chain = 6;
        }
      }
      if (t.kind === "boxer") {
        s.minDamage = Math.round(s.damage * 0.55);
        s.maxDamage = Math.round(s.damage * 1.45);
      }
      return s;
    }
    waveLimit() {
      return MODES[this.mode].waves;
    }
    canStart() {
      return (
        this.phase === "build" &&
        this.towers.some((t) => !DEF[t.kind].passive && !t.mirrorPanel)
      );
    }
    startWave() {
      if (!this.canStart()) return false;
      this.wave++;
      this.waveSpawns = 0;
      this.queue = wavePlan(this.wave, this.count, this.seed, this.mode);
      const threat = endlessThreat(this.wave, this.mode, this.endless);
      if (threat.depth >= 10) {
        const escort = ["bastion", "bulwark", "brood", "aegis"];
        for (let i = 0; i < Math.min(6, 1 + Math.floor(threat.depth / 12)); i++)
          this.queue.splice(
            Math.min(this.queue.length - 1, 3 + i * 5),
            0,
            escort[(this.wave + i) % escort.length],
          );
      }
      this.waveTotal = this.queue.length;
      this.waveResolved = 0;
      this.phase = "playing";
      this.nextSpawn = this.time + 1.4;
      this.emit("wave", { wave: this.wave });
      return true;
    }
    spawn(kind, lane = 0, progress = 0, reward = true) {
      if (this.enemies.filter((e) => !e.dead).length >= 56) return null;
      const def = ENEMIES[kind];
      if (!def) return null;
      const factor =
          this.mode === "enemy"
            ? this.difficulty === "relaxed"
              ? 1.25
              : this.difficulty === "veteran"
                ? 0.8
                : 1
            : this.difficulty === "relaxed"
              ? 0.78
              : this.difficulty === "veteran"
                ? 1.28
                : 1,
        base = (24 + this.wave * 4) * Math.pow(1.16, this.wave - 1),
        bossHp =
          this.wave <= 5
            ? 1150
            : this.wave <= 10
              ? 5700
              : this.wave <= 15
                ? 22000
                : 80000 * Math.pow(1.16, this.wave - 20),
        hp = Math.min(
          1e12,
          (kind === "boss" ? bossHp * 0.264 : base * def.hp) *
            factor *
            (this.count === 2 ? 1.3 : 1) *
            MODES[this.mode].hp *
            (kind === "boss" && this.mode === "siege" ? 0.9 : 1) *
            ENEMY_HEALTH_MULTIPLIER *
            threatHealth(kind) *
            endlessThreat(this.wave, this.mode, this.endless).hp,
        ),
        point = position(this.arena, lane, progress),
        bossType = bossFor(
          this.mode === "siege" ? Math.floor(this.wave / 2) * 5 : this.wave,
          this.seed,
        );
      const e = {
        id: "e" + ++this.serial,
        kind,
        look: enemyLook(
          this.seed,
          this.wave,
          this.serial,
          kind,
          this.arena.theme,
        ),
        lane,
        progress,
        x: point.x,
        y: point.y,
        px: point.x,
        py: point.y,
        angle: point.angle,
        hp,
        maxHp: hp,
        shield: kind === "shield" ? hp * 0.6 : 0,
        maxShield: kind === "shield" ? hp * 0.6 : 0,
        armor: def.armor,
        speed:
          (40 + this.wave * 0.65) *
          def.speed *
          (this.difficulty === "veteran" ? 1.07 : 1) *
          MODES[this.mode].speed *
          (kind === "boss" && this.mode === "siege" ? 1.12 : 1) *
          1.1 *
          endlessThreat(this.wave, this.mode, this.endless).speed,
        slow: 1,
        slowUntil: 0,
        stunUntil: 0,
        burnUntil: 0,
        burn: 0,
        burnOwner: 0,
        healAt: this.time + 2,
        jamAt: this.time + 7,
        hitAt: -10,
        dead: false,
        reward: reward ? def.reward * CASH_MULTIPLIER : 0,
        bossType,
        phase: 1,
        jamTargets: [],
        warnUntil: 0,
      };
      if (kind === "boss") {
        e.name = BOSSES[bossType].name;
        e.skillAt = this.time + 7;
        e.skillWarnUntil = 0;
        e.skillTargets = [];
        e.burrowUntil = 0;
        e.attackAt = this.time + 5;
        e.attackWarnUntil = 0;
        e.attackTargets = [];
        e.lastShotAt = -10;
        if (bossType === 2) e.air = true;
      }
      if (kind === "air" || def.air) e.air = true;
      if (kind === "burrower") e.burrowAt = this.time + 6;
      if (kind === "bastion") {
        e.maxShield = hp * 0.2;
        e.shield = e.maxShield;
        e.guardRegenAt = this.time + 6;
      }
      if (kind === "aegis") e.auraAt = this.time + 1;
      e.hidden = !!def.hidden;
      e.miniboss = !!def.miniboss;
      if (def.miniboss) e.minibossStrength = def.minibossStrength ?? 0.5;
      BIOMES.look(e, this.arena.theme);
      this.enemies.push(e);
      return e;
    }
    hit(
      e,
      damage,
      owner,
      ignoreArmor = false,
      source = null,
      absolute = false,
    ) {
      if (!e || e.dead || damage <= 0 || e.burrowUntil > this.time) return;
      let actual = absolute
        ? damage
        : damage *
          (e.guardUntil > this.time ? 0.85 : 1) *
          (ignoreArmor ? 1 : 1 - e.armor) *
          Math.max(
            e.exposedUntil > this.time ? 1.25 : 1,
            e.rangerMarkUntil > this.time ? e.rangerMultiplier || 1.25 : 1,
          ) *
          (e.doomUntil > this.time
            ? 1 + Math.min(0.6, (e.doom || 0) * 0.04)
            : 1);
      if (!absolute && e.fearUntil > this.time) actual *= 1.25;
      if (!absolute && e.paintVulnerableUntil > this.time) actual *= 1.35;
      const absorbed = absolute ? 0 : Math.min(e.shield, actual);
      e.shield -= absorbed;
      actual -= absorbed;
      e.hp -= actual;
      e.hitAt = this.time;
      if (e.kind === "bracer" && !ignoreArmor && !absolute)
        e.armor = Math.min(0.5, e.armor + 0.035);
      if (this.players[owner]) this.players[owner].damage += actual + absorbed;
      if (e.hp <= 0 && e.kind === "husk" && !e.reformed && !absolute) {
        e.hp = e.maxHp * 0.35;
        e.armor = 0;
        e.reformed = true;
        e.reformAt = this.time;
        e.stunUntil = Math.max(e.stunUntil, this.time + 1.1);
        return;
      }
      if (e.hp <= 0) {
        e.dead = true;
        if (source && this.towers.includes(source)) {
          source.towerKills = (source.towerKills ?? source.harvested ?? 0) + 1;
          if (e.kind !== "boss" && !e.miniboss && !ENEMIES[e.kind]?.miniboss)
            source.minionKills = (source.minionKills || 0) + 1;
        }
        this.reinforceScavengers(e);
        this.onSporeDeath(e);
        this.kills++;
        this.waveResolved++;
        if (
          source?.kind === "reaper" &&
          source.level >= 6 &&
          !source.necromancer
        ) {
          this.baseHp = Math.min(this.baseMax, this.baseHp + 1);
          source.harvested = (source.harvested || 0) + 1;
          source.lastSoulAt = this.time;
        }
        if (this.players[owner]) this.players[owner].kills++;
        this.addCash(
          (e.reward + (e.bounty || 0) * CASH_MULTIPLIER) *
            (this.baseUpgrades.salvage ? 1.12 : 1),
          owner,
          true,
        );
        if (e.leechUntil > this.time)
          this.baseHp = Math.min(this.baseMax, this.baseHp + 0.35);
        for (const t of this.towers)
          if (
            DEF[t.kind].trait === "soul" &&
            dist(t, e) < this.stats(t, false).range
          )
            t.souls = Math.min(38, (t.souls || 0) + 1);
        if (e.contagionUntil > this.time)
          for (const q of this.enemies)
            if (q !== e && !q.dead && dist(q, e) < CELL * 1.6) {
              q.poisonUntil = this.time + 4;
              q.poison = Math.max(q.poison || 0, e.poison || 0);
              q.poisonOwner = owner;
            }
        this.emit("destroy", { x: e.x, y: e.y, kind: e.kind, air: e.air });
        if (e.kind === "splitter" || ENEMIES[e.kind].children)
          for (let i = 0; i < (ENEMIES[e.kind].childCount || 2); i++) {
            if (
              this.spawn(
                ENEMIES[e.kind].children || "shard",
                e.lane,
                e.progress - i * (ENEMIES[e.kind].children ? 42 : 26),
                false,
              )
            )
              this.waveTotal++;
          }
      }
    }
    slowEnemy(e, factor, duration) {
      if (e.kind === "boss") factor = Math.max(0.75, factor);
      if (e.slowUntil <= this.time || factor < e.slow) e.slow = factor;
      e.slowUntil = Math.max(e.slowUntil, this.time + duration);
    }
    detectsHidden(t) {
      const level = HIDDEN_LEVELS[t.kind];
      return !!level && t.level >= level;
    }
    visibleTo(e, s) {
      return (
        !e.dead &&
        !(e.burrowUntil > this.time) &&
        (!e.air || s.air) &&
        (!e.hidden || s.hidden || e.revealedUntil > this.time)
      );
    }
    targets(t, s = this.stats(t)) {
      if (t.kind === "drone")
        return this.droneTargets(t, s, t.droneIndex ?? null);
      return this.enemies
        .filter(
          (e) =>
            this.visibleTo(e, s) &&
            !(t.kind === "reaper" && e.chasmPullUntil > this.time) &&
            (t.x - e.x) ** 2 + (t.y - e.y) ** 2 < s.range * s.range &&
            (t.kind !== "mortar" ||
              (t.x - e.x) ** 2 + (t.y - e.y) ** 2 > CELL * CELL * 2.25),
        )
        .sort((a, b) =>
          t.priority === "strong"
            ? b.hp - a.hp
            : t.priority === "fast"
              ? b.speed - a.speed
              : t.priority === "last"
                ? this.arena.paths[b.lane].total -
                  b.progress -
                  (this.arena.paths[a.lane].total - a.progress)
                : this.arena.paths[a.lane].total -
                  a.progress -
                  (this.arena.paths[b.lane].total - b.progress),
        );
    }
    blast(x, y, radius, damage, owner, air = false, ignore = false) {
      for (const e of this.enemies)
        if (!e.dead && (!e.air || air) && Math.hypot(e.x - x, e.y - y) < radius)
          this.hit(e, damage, owner, ignore);
      this.emit("blast", { x, y, r: radius });
    }
    entryClear() {
      // Enemy bodies may overlap; only the bounded active-unit cap gates spawning.
      return true;
    }
    enemyVelocity(e) {
      if (
        e.underworldHoldUntil > this.time ||
        e.krakenHoldUntil > this.time ||
        e.hydraHeldUntil > this.time ||
        e.bubbleUntil > this.time
      )
        return 0;
      if (e.timeRewindUntil > this.time) return -(e.rewindSpeed || 70);
      return e.stunUntil > this.time
        ? 0
        : Math.min(
            e.speed *
              (e.courierBoost ? 1.4 : 1) *
              (e.rallyUntil > this.time ? 1.2 : 1) *
              (e.slowUntil > this.time ? e.slow : 1),
            e.flowAt >= this.time - DT * 1.1
              ? Math.max(0, e.flowVelocity)
              : Infinity,
          );
    }
    launch(t, e, s, mult = 1) {
      if (this.shots.length >= 650) return;
      let duration =
        t.kind === "mortar"
          ? 0.75 + dist(t, e) / 900
          : t.kind === "cannon"
            ? 0.28 + dist(t, e) / 1100
            : 0.12 + dist(t, e) / 2000;
      const future = position(
          this.arena,
          e.lane,
          e.progress + this.enemyVelocity(e) * duration,
        ),
        target = t.kind === "mortar" || t.kind === "cannon" ? future : e;
      const offset =
        t.kind === "drone"
          ? (() => {
              const p = this.dronePosition(
                t,
                t.droneIndex ??
                  (t.launched || 0) % (t.level >= 6 ? 3 : t.level >= 3 ? 2 : 1),
              );
              return { x: p.x - t.x, y: p.y - t.y };
            })()
          : ["scout", "cannon"].includes(t.kind)
            ? {
                x: Math.cos(Math.atan2(e.y - t.y, e.x - t.x)) * 26,
                y: Math.sin(Math.atan2(e.y - t.y, e.x - t.x)) * 26,
              }
            : { x: 0, y: 0 };
      if (t.kind === "drone")
        duration =
          0.12 + Math.hypot(t.x + offset.x - e.x, t.y + offset.y - e.y) / 2000;
      t.launched = (t.launched || 0) + 1;
      this.shots.push({
        id: ++this.serial,
        kind: t.kind,
        iceRoll:
          t.kind === "freezer" && t.level >= 4 ? this.towerRandom(t) : null,
        owner: t.owner,
        x: t.x,
        y: t.y,
        fromX: t.x + offset.x,
        fromY: t.y + offset.y,
        toX: target.x,
        toY: target.y,
        target: e.id,
        born: this.time,
        at: this.time + duration,
        damage: s.damage * mult,
        splash: s.splash,
        air: s.air,
        slow: s.slow,
        level: t.level,
        pierce: s.pierce,
      });
    }
    protected(t) {
      if (t.drillJourney && t.drillJourney.arriveAt > this.time) return true;
      if (t.kind === "ranger") return true;
      return this.towers.some(
        (b) =>
          b !== t &&
          ["cleanse", "blessing", "fortress"].includes(DEF[b.kind].trait) &&
          b.stunUntil <= this.time &&
          dist(b, t) < this.stats(b, false).range,
      );
    }
    rewind(e, amount) {
      if (e.dead) return;
      e.progress = Math.max(
        0,
        e.progress - amount * (e.kind === "boss" ? 0.12 : 1),
      );
      Object.assign(e, position(this.arena, e.lane, e.progress));
      e.px = e.x;
      e.py = e.y;
      e.previousAngle = e.angle;
    }
    applyTrait(t, e, s, mult = 1) {
      if (!e || e.dead) return;
      const d = DEF[t.kind],
        trait = d.trait;
      let damage = s.damage * mult;
      if (trait === "crit" && (t.fired || 0) % 3 === 0) damage *= 2.5;
      if (
        ["heavy", "hunt"].includes(trait) &&
        (e.armor > 0 || e.kind === "boss" || e.air)
      )
        damage *= 1.7;
      if (trait === "antiair") damage *= e.air ? 3 : 0.65;
      if (["missing", "execute"].includes(trait)) {
        damage *= 1 + Math.min(2.5, (1 - e.hp / e.maxHp) * 2.5);
        if (trait === "execute" && e.kind !== "boss" && e.hp / e.maxHp < 0.22)
          damage = Math.max(damage, (e.hp + e.shield) * 2);
      }
      if (
        trait === "catalyst" &&
        (e.burnUntil > this.time || e.poisonUntil > this.time)
      )
        this.blast(e.x, e.y, CELL * 0.85, damage * 0.75, t.owner, s.air);
      if (trait === "shred" || trait === "plasma" || trait === "dragon")
        e.armor = Math.max(0, e.armor - (t.level >= 3 ? 0.08 : 0.04));
      if (["mark", "brittle", "reveal"].includes(trait) && t.kind !== "ranger")
        e.exposedUntil = this.time + 4;
      if (trait === "doom") {
        e.doom = Math.min(15, (e.doom || 0) + 1);
        e.doomUntil = this.time + 7;
      }
      if (trait === "bounty")
        e.bounty = Math.max(e.bounty || 0, 3 + t.level * 2);
      if (trait === "leech") e.leechUntil = this.time + 4;
      if (trait === "silence") {
        e.silencedUntil = this.time + 2.5;
        e.warnUntil = 0;
        e.jamTargets = [];
      }
      if (trait === "shield" || trait === "plasma")
        e.shield = Math.max(0, e.shield - damage * 2);
      if (
        ["poison", "contagion", "web", "root", "swarm"].includes(trait) ||
        d.family === "venom"
      ) {
        e.poison = Math.max(
          e.poison || 0,
          damage * (trait === "web" ? 0.45 : 0.8),
        );
        e.poisonUntil = this.time + 4 + (t.level >= 3 ? 2 : 0);
        e.poisonOwner = t.owner;
        if (trait === "contagion") e.contagionUntil = this.time + 7;
      }
      if (["burn", "dragon", "comet", "solar", "meteor"].includes(trait)) {
        e.burn = Math.max(e.burn || 0, damage * 0.4);
        e.burnUntil = this.time + 3;
        e.burnOwner = t.owner;
      }
      if (trait === "bleed") {
        e.poison = Math.min(damage * 4, (e.poison || 0) + damage * 0.55);
        e.poisonUntil = this.time + 5;
        e.poisonOwner = t.owner;
      }
      if (
        [
          "cone",
          "pierce",
          "brittle",
          "hail",
          "freeze",
          "time",
          "web",
          "root",
          "drag",
          "tar",
          "tide",
        ].includes(trait)
      )
        this.slowEnemy(e, s.slow, 2 + (t.level >= 3 ? 1.5 : 0));
      if (
        ["freeze", "root", "stun"].includes(trait) &&
        (t.fired || 0) % 4 === 0
      )
        e.stunUntil = Math.max(
          e.stunUntil,
          this.time + (e.kind === "boss" ? 0.25 : 0.7 + t.level * 0.1),
        );
      if (trait === "push") this.rewind(e, 10 + t.level * 4);
      this.hit(
        e,
        damage,
        t.owner,
        (trait === "shield" && (t.fired || 0) % 2 === 0) ||
          s.pierce ||
          ["beam", "line", "pierce", "solar", "orbit", "forge"].includes(trait),
      );
      if (t.level >= 3 && trait === "contagion")
        for (const q of this.enemies)
          if (q !== e && !q.dead && dist(q, e) < CELL * 0.8) {
            q.poison = Math.max(q.poison || 0, damage * 0.3);
            q.poisonUntil = this.time + 3;
            q.poisonOwner = t.owner;
          }
    }
    specialShot(t, e, s, mult = 1, delay = 0.2, splash = 0) {
      if (this.shots.length >= 650) return;
      const d = DEF[t.kind],
        p = position(
          this.arena,
          e.lane,
          e.progress + this.enemyVelocity(e) * delay,
        );
      const shot = {
        id: ++this.serial,
        kind: "special",
        sourceKind: t.kind,
        owner: t.owner,
        level: t.level,
        fired: t.fired,
        fromX: t.x,
        fromY: t.y,
        x: t.x,
        y: t.y,
        toX: splash ? p.x : e.x,
        toY: splash ? p.y : e.y,
        born: this.time,
        at: this.time + delay,
        target: e.id,
        damage: s.damage * mult,
        trait: d.trait,
        family: d.family,
        color: d.color,
        splash,
        air: s.air,
        pierce: s.pierce,
        slow: s.slow,
        lob: splash > 0 && d.trait !== "missiles",
        splashTrack: d.trait === "missiles",
        piercingBolt:
          d.trait === "bolt" ? (t.level >= 6 ? 5 : t.level >= 3 ? 3 : 2) : 0,
        burnPatch: d.trait === "cinder",
      };
      this.shots.push(shot);
      return shot;
    }
    specialField(t, e, s, extra = {}) {
      if (this.fields.length >= 36) this.fields.shift();
      const d = DEF[t.kind];
      this.fields.push({
        x: e.x,
        y: e.y,
        r: CELL * (1.1 + t.level * 0.1),
        damage: s.damage * 0.6,
        owner: t.owner,
        until: this.time + 3,
        air: s.air,
        color: d.color,
        form: d.family,
        sourceKind: t.kind,
        level: t.level,
        ...extra,
      });
    }
    fireSpecial(t, s, targets) {
      const d = DEF[t.kind],
        trait = d.trait;
      let e = targets[0];
      if (trait === "hunt")
        e = targets.slice().sort((a, b) => b.speed - a.speed)[0];
      if (trait === "duel" || trait === "heavy")
        e = targets.slice().sort((a, b) => b.hp - a.hp)[0];
      if (!e) return;
      if (t.target !== e.id) {
        t.target = e.id;
        t.lockAt = this.time;
      }
      t.fired = (t.fired || 0) + 1;
      t.angle = Math.atan2(e.y - t.y, e.x - t.x);
      t.fireAt = this.time + Math.max(0.09, s.rate);
      t.recoilUntil = this.time + 0.07;
      if (t.kind === "reaper") {
        t.swingStartAt = this.time;
        t.swingAt = this.time + 0.24;
        t.swingDamage = s.damage;
        return;
      }
      if (t.kind === "driller") {
        t.drillTarget = e.id;
        t.drillX = e.x;
        t.drillY = e.y;
        t.drillingUntil = this.time + Math.max(0.25, s.rate + 0.04);
        this.hit(e, s.damage, t.owner, s.pierce, t);
        return;
      }
      this.emit("shot", { x: t.x, y: t.y, kind: t.kind, color: d.color });
      const beam = (q, mult = 1) => {
        this.applyTrait(t, q, s, mult);
        this.emit("beam", {
          x: t.x,
          y: t.y,
          x2: q.x,
          y2: q.y,
          color: d.color,
          small: s.rate < 0.4,
          big: t.activeUntil > this.time,
        });
      };
      const group = (n) => [e, ...targets.filter((q) => q !== e)].slice(0, n);
      const line = (width = 20) => {
        for (const q of targets) {
          const along =
              (q.x - t.x) * Math.cos(t.angle) + (q.y - t.y) * Math.sin(t.angle),
            across = Math.abs(
              (q.x - t.x) * Math.sin(t.angle) - (q.y - t.y) * Math.cos(t.angle),
            );
          if (along > 0 && across < width) this.applyTrait(t, q, s);
        }
        this.emit("beam", {
          x: t.x,
          y: t.y,
          x2: t.x + Math.cos(t.angle) * s.range,
          y2: t.y + Math.sin(t.angle) * s.range,
          color: d.color,
          big: s.active,
        });
      };
      if (trait === "clock") {
        const shot = this.specialShot(t, e, s, 1, 0.27);
        if (shot) {
          shot.family = "clock";
          shot.clockRewind = t.clockArmed ? CELL * 5 : 0;
          t.clockArmed = false;
        }
      } else if (
        d.family === "arsenal" ||
        ["ranger", "magician"].includes(t.kind)
      )
        this.fireArsenal(t, s, targets);
      else if (d.family === "burst") {
        for (
          let i = 0;
          i < Math.min(12, s.count + (trait === "burst" ? 1 : 0));
          i++
        )
          this.specialShot(
            t,
            e,
            s,
            trait === "chain" ? 0.8 : 1,
            0.17 + i * 0.08,
          );
        if (trait === "chain" && targets[1])
          this.specialShot(t, targets[1], s, 0.75, 0.3);
      } else if (d.family === "scatter") {
        for (const q of group(
          trait === "nova" ? 20 : trait === "multi" ? s.count + 2 : s.count,
        ))
          this.specialShot(
            t,
            q,
            s,
            1,
            0.18,
            trait === "antiair" ? CELL * 0.7 : 0,
          );
      } else if (d.family === "ricochet") {
        let q = e,
          visited = [];
        for (
          let i = 0;
          i < Math.min(10, s.count + (trait === "fork" ? 3 : 0)) && q;
          i++
        ) {
          this.applyTrait(t, q, s, trait === "escalate" ? 1 + i * 0.3 : 1);
          const last = visited.at(-1) || t;
          this.emit("arc", {
            x: last.x,
            y: last.y,
            x2: q.x,
            y2: q.y,
            color: d.color,
          });
          visited.push(q);
          q = targets
            .filter((n) => !visited.includes(n) && dist(n, q) < CELL * 3)
            .sort((a, b) => dist(a, q) - dist(b, q))[0];
        }
        if (trait === "return" && !e.dead) this.specialShot(t, e, s, 1, 0.45);
      } else if (d.family === "venom") {
        this.specialShot(t, e, s, 1, 0.23);
        if (trait === "root" || s.active)
          this.specialField(t, e, s, { slow: 0.5 });
      } else if (d.family === "cryo") {
        if (trait === "pierce") line(t.level >= 3 ? 30 : 18);
        else if (trait === "cone") {
          for (const q of targets) {
            const a = Math.atan2(q.y - t.y, q.x - t.x) - t.angle;
            if (Math.cos(a) > 0.6) this.applyTrait(t, q, s);
          }
          this.emit("flame", {
            x: t.x,
            y: t.y,
            angle: t.angle,
            r: s.range,
            color: d.color,
            form: "cryo",
          });
        } else if (trait === "hail")
          this.specialShot(t, e, s, 1, 0.65, s.splash);
        else {
          beam(e);
          if (t.level >= 3 && targets[1])
            this.applyTrait(t, targets[1], s, 0.5);
        }
      } else if (d.family === "seismic") {
        if (trait === "line") line(28);
        else for (const q of targets) this.applyTrait(t, q, s);
        this.emit("pulse", {
          x: t.x,
          y: t.y,
          r: s.range,
          color: d.color,
          form: "seismic",
        });
        if (trait === "echo")
          this.specialField(t, t, s, {
            r: s.range,
            damage: 0,
            pulseAt: this.time + 0.5,
            pulseDamage: s.damage * 0.5,
            until: this.time + 0.6,
          });
        if (trait === "burn") this.specialField(t, e, s);
      } else if (d.family === "laser") {
        if (["line", "solar"].includes(trait)) line(t.level >= 3 ? 30 : 18);
        else
          for (const q of group(trait === "split" ? s.count : 1))
            beam(
              q,
              trait === "ramp"
                ? 1 + Math.min(3, (this.time - t.lockAt) * 0.45)
                : 1,
            );
        if (trait === "solar")
          this.blast(e.x, e.y, CELL, s.damage * 0.35, t.owner, true, true);
      } else if (d.family === "gravity") {
        if (trait === "heavy") beam(e, 1.2);
        else if (trait === "wave" && t.fired % 2 === 0) line(32);
        else {
          for (const q of targets.filter((q) => dist(e, q) < CELL * 1.5))
            this.applyTrait(t, q, s);
          this.emit("pulse", {
            x: e.x,
            y: e.y,
            r: CELL * 1.6,
            color: d.color,
            form: "gravity",
          });
        }
        if (["vortex", "collapse"].includes(trait))
          this.specialField(t, e, s, { slow: 0.55, r: CELL * 1.6 });
      } else if (d.family === "traps") {
        const p = position(this.arena, e.lane, e.progress + e.speed * 0.7);
        this.specialField(t, p, s, {
          r: CELL * 0.65,
          damage: 0,
          mine: true,
          triggerDamage: s.damage * (t.level >= 3 ? 2 : 1.4),
          until: this.time + 14,
          slow: trait === "tar" ? 0.4 : 0,
        });
      } else if (d.family === "summon") {
        if (trait === "dragon") {
          for (const q of targets)
            if (dist(e, q) < CELL * 1.6) this.applyTrait(t, q, s);
          this.emit("flame", {
            x: t.x,
            y: t.y,
            angle: t.angle,
            r: s.range,
            color: d.color,
          });
        } else
          for (const q of group(
            trait === "hunt" ? 1 : s.count + (trait === "swarm" ? 2 : 0),
          ))
            this.specialShot(
              t,
              q,
              s,
              1,
              trait === "bomb" ? 0.8 : 0.22,
              trait === "bomb" ? s.splash : 0,
            );
      } else if (d.family === "support" || d.family === "industry") {
        this.specialShot(t, e, s, 1, 0.2);
      } else if (d.family === "hex") {
        beam(e, trait === "soul" ? 1.2 : 1);
        if (trait === "reflect" && targets[1]) {
          const q = targets[1];
          q.shield = 0;
          beam(q, 0.8);
        }
        if (trait === "mark" && t.level >= 3 && targets[1])
          targets[1].exposedUntil = this.time + 3;
      } else if (d.family === "execution") {
        beam(
          e,
          trait === "duel" ? 1 + Math.min(2, (this.time - t.lockAt) * 0.4) : 1,
        );
      } else if (d.family === "orbit") {
        if (["comet", "ring", "nova"].includes(trait))
          for (const q of group(trait === "comet" ? 1 : s.count))
            this.specialShot(t, q, s, 1, 0.8, s.splash);
        else {
          beam(e, trait === "tide" && t.fired % 2 === 0 ? 2 : 1);
          if (trait === "mark" && targets[1]) beam(targets[1], 0.5);
        }
      } else if (d.family === "siege") {
        for (
          let i = 0;
          i < (trait === "salvo" ? s.count : trait === "fortress" ? 2 : 1);
          i++
        )
          this.specialShot(
            t,
            group(s.count)[i % Math.min(s.count, targets.length)],
            s,
            1,
            0.7 + i * 0.14,
            s.splash * (trait === "meteor" ? 1.6 : 1),
          );
      }
    }
    fireArsenal(t, s, targets) {
      const d = DEF[t.kind],
        e = targets[0];
      if (!e) return;
      if (t.kind === "ranger") {
        const shot = this.specialShot(t, e, s, 1, 0.06 + dist(t, e) / 1800);
        if (shot) {
          shot.arrow = true;
          shot.family = "crossbow";
        }
        return;
      }
      if (t.kind === "magician") {
        const serial = t.orbsFired || 0;
        t.orbsFired = serial + 1;
        const element =
          t.level >= 3 && t.orbsFired % 5 === 0
            ? ["fire", "poison", "lightning", "frost"][
                Math.floor(serial / 5) % 4
              ]
            : "arcane";
        const shot = this.specialShot(
          t,
          e,
          s,
          1,
          0.35 + dist(t, e) / 650,
          element !== "arcane" && t.level >= 4 ? CELL * 0.85 : 0,
        );
        if (shot) {
          shot.element = element;
          shot.family = "magic";
          shot.color = {
            arcane: "#bfa2ff",
            fire: "#ffa453",
            poison: "#9ce65c",
            lightning: "#8fdfff",
            frost: "#cef5ff",
          }[element];
          shot.lob = false;
        }
        return;
      }
      if (t.kind === "warden") {
        const n = t.level >= 3 ? 2 : 1;
        for (let i = 0; i < n; i++) {
          this.spawnReinforcement(
            t,
            s,
            e.lane,
            patrolVehicle(t.level, t.patrolSerial || 0),
            i * 0.35,
          );
          t.patrolSerial = (t.patrolSerial || 0) + 1;
        }
        this.spawnReinforcement(t, s, e.lane, "trooper", n * 0.35);
        if (t.level >= 4)
          this.spawnReinforcement(
            t,
            s,
            e.lane,
            t.level >= 6 ? "sentry" : "trooper",
            (n + 1) * 0.35,
          );
        return;
      }
      if (d.trait === "bolt") {
        const shot = this.specialShot(t, e, s, 1, s.range / 580);
        if (shot?.sourceKind === t.kind) {
          shot.toX = t.x + Math.cos(t.angle) * s.range;
          shot.toY = t.y + Math.sin(t.angle) * s.range;
          shot.hitIds = [];
          shot.lastF = 0;
        }
      } else if (d.trait === "missiles") {
        const n = t.level >= 6 ? 6 : t.level >= 3 ? 4 : 2;
        for (let i = 0; i < n; i++) {
          const shot = this.specialShot(
            t,
            targets[i % targets.length],
            s,
            0.7,
            0.5,
            CELL * (t.level >= 6 ? 1.05 : t.level >= 4 ? 0.85 : 0.6),
          );
          if (shot?.sourceKind === t.kind) {
            shot.born += i * 0.12;
            shot.at += i * 0.12;
          }
        }
      } else if (d.trait === "cinder")
        this.specialShot(t, e, s, 1, 0.68, CELL * (t.level >= 4 ? 1.05 : 0.75));
      else {
        const patrol = d.trait === "patrol",
          n = t.level >= 3 ? 2 : 1;
        for (let i = 0; i < n; i++) {
          if (this.devices.length >= 32) break;
          const progress = Math.max(
              0,
              e.progress + (patrol ? CELL : -CELL - i * CELL * 0.65),
            ),
            p = position(this.arena, e.lane, progress),
            vehicle = patrol
              ? patrolVehicle(t.level, t.patrolSerial || 0)
              : null,
            spec = vehicle ? VEHICLES[vehicle] : null;
          if (patrol) t.patrolSerial = (t.patrolSerial || 0) + 1;
          this.devices.push({
            id: ++this.serial,
            form: patrol ? "patrol" : "saw",
            sourceKind: t.kind,
            sourceId: t.id,
            vehicle,
            owner: t.owner,
            level: t.level,
            lane: e.lane,
            progress,
            x: p.x,
            y: p.y,
            px: p.x,
            py: p.y,
            angle: p.angle + (patrol ? Math.PI : 0),
            turretAngle: p.angle,
            speed: patrol ? -spec.speed : 190,
            remaining:
              CELL *
              (t.level >= 6 || (patrol && t.level >= 5)
                ? 8
                : t.level >= 3
                  ? 6
                  : 4),
            damage: s.damage * (patrol ? spec.damage : 0.7),
            air: patrol ? spec.air : s.air,
            range: patrol ? CELL * spec.range : 0,
            rate: patrol ? spec.rate : 0,
            splash: patrol ? CELL * spec.splash : 0,
            pierce: s.pierce,
            hp: patrol ? reinforcementHp(t.kind, vehicle) : 1,
            maxHp: patrol ? reinforcementHp(t.kind, vehicle) : 1,
            fireAt: this.time + i * 0.15,
            contactAt: 0,
            hitIds: {},
            until: this.time + (patrol ? 12 : 5),
            color: d.color,
          });
        }
      }
    }
    tryIceCube(e, level, roll) {
      const chance =
        level >= 6 ? 0.35 : level === 5 ? 0.24 : level === 4 ? 0.15 : 0;
      if (
        !chance ||
        !e ||
        e.dead ||
        e.air ||
        !Number.isFinite(roll) ||
        roll >= chance ||
        e.iceCubeImmuneUntil > this.time ||
        e.burrowUntil > this.time
      )
        return false;
      const duration =
        e.kind === "boss"
          ? 0.45
          : e.miniboss || ENEMIES[e.kind].miniboss
            ? 1.1
            : 2;
      e.iceCubeStart = this.time;
      e.iceCubeUntil = this.time + duration;
      e.iceCubeImmuneUntil = e.iceCubeUntil + 4;
      e.stunUntil = Math.max(e.stunUntil, e.iceCubeUntil);
      return true;
    }
    updateSniper(t) {
      if (t.level < 6) {
        t.snipeLock = null;
        t.deadshotReadyAt = null;
        return;
      }
      t.deadshotReadyAt ??= this.time + 10;
      const s = this.stats(t);
      if (t.snipeLock) {
        const lock = t.snipeLock,
          e = this.enemies.find((e) => e.id === lock.target);
        if (
          t.stunUntil > this.time ||
          !e ||
          !this.visibleTo(e, s) ||
          dist(t, e) >= s.range
        ) {
          t.snipeLock = null;
          t.fireAt = this.time + 0.15;
          return;
        }
        t.angle = Math.atan2(e.y - t.y, e.x - t.x);
        if (this.time >= lock.fireAt) {
          const damage =
            e.kind === "boss"
              ? e.maxHp * 0.6
              : e.miniboss || ENEMIES[e.kind].miniboss
                ? e.maxHp
                : e.hp + 1;
          this.hit(e, damage, t.owner, true, t, true);
          this.emit("deadshot", {
            x: t.x,
            y: t.y,
            x2: e.x,
            y2: e.y,
            sourceId: t.id,
            color: "#ef675e",
          });
          t.snipeLock = null;
          t.fireAt = this.time + 0.55;
          t.recoilUntil = this.time + 0.3;
        }
        return;
      }
      if (t.stunUntil > this.time || this.time < t.deadshotReadyAt) return;
      const e = this.targets(t, s)[0];
      if (!e) {
        t.deadshotReadyAt = this.time + 0.25;
        return;
      }
      t.snipeLock = { target: e.id, start: this.time, fireAt: this.time + 2.4 };
      t.deadshotReadyAt = this.time + 10;
    }
    updateReaper(t) {
      if (t.reapCutAt > 0) {
        if (this.time >= t.reapCutAt) {
          const s = this.stats(t);
          for (const e of this.targets(t, { ...s, range: t.reapRadius })) {
            const a = Math.atan2(e.y - t.y, e.x - t.x) - t.angle;
            if (Math.cos(a) > Math.cos(1.5))
              this.hit(e, s.damage * 0.9, t.owner, s.pierce, t);
          }
          if (t.reapSite && this.chasms.length < 12)
            this.chasms.push({
              id: ++this.serial,
              sourceId: t.id,
              owner: t.owner,
              level: t.level,
              lane: t.reapSite.lane,
              progress: t.reapSite.progress,
              start: this.time,
              openAt: this.time + 0.3,
              until: this.time + 9,
              half: CELL * 2.3,
              damage: s.damage * 0.4,
              grabs: [],
            });
          t.reapCutAt = 0;
          t.reaperImpactAt = this.time;
          t.reapVisualUntil = this.time + 0.9;
          t.swingStartAt = this.time;
          t.swingAt = 0;
        }
        return;
      }
      if (t.swingAt > 0 && this.time >= t.swingAt) {
        t.swingAt = 0;
        if (t.stunUntil > this.time) return;
        const s = this.stats(t);
        for (const e of this.targets(t, s)) {
          const angle = Math.atan2(e.y - t.y, e.x - t.x) - t.angle;
          if (Math.cos(angle) > Math.cos(1.1))
            this.hit(e, t.swingDamage, t.owner, s.pierce, t);
          t.reaperImpactAt = this.time;
        }
      }
    }
    drilledAt(c, r) {
      return this.drilledGround.find(
        (p) => p.c === c && p.r === r && p.until > this.time,
      );
    }
    scarGround(c, r) {
      const old = this.drilledAt(c, r);
      if (old) {
        old.start = this.time;
        old.until = this.time + 18;
        return;
      }
      if (this.drilledGround.length >= 108) this.drilledGround.shift();
      this.drilledGround.push({
        c,
        r,
        start: this.time,
        until: this.time + 18,
      });
    }
    drillSite(t, s = this.stats(t)) {
      const m = this.arena;
      const enemies = this.enemies
        .filter((e) => this.visibleTo(e, s))
        .sort(
          (a, b) =>
            m.paths[a.lane].total -
            a.progress -
            (m.paths[b.lane].total - b.progress),
        );
      for (const e of enemies.slice(0, 16)) {
        let best = null,
          score = -Infinity;
        const travel = 0.6 + dist(t, e) / (CELL * 4),
          lead = position(
            m,
            e.lane,
            Math.min(
              m.paths[e.lane].total - CELL * 0.5,
              e.progress + Math.max(0, this.enemyVelocity(e)) * (travel + 1.1),
            ),
          ),
          ec = Math.floor(lead.x / CELL),
          er = Math.floor(lead.y / CELL);
        for (let dy = -2; dy <= 2; dy++)
          for (let dx = -2; dx <= 2; dx++) {
            const c = ec + dx,
              r = er + dy,
              p = { x: (c + 0.5) * CELL, y: (r + 0.5) * CELL };
            if (
              c < 0 ||
              r < 0 ||
              c >= m.cols ||
              r >= m.rows ||
              m.roads.has(c + "," + r) ||
              water(m, c, r) ||
              highGround(m, c, r) ||
              this.towerAt(c, r) ||
              this.drilledAt(c, r) ||
              dist(p, lead) > s.range * 0.88
            )
              continue;
            const coverage = enemies.filter((q) => dist(p, q) < s.range).length;
            const value =
              coverage * CELL * 0.25 - dist(p, lead) * 0.9 - dist(p, t) * 0.003;
            if (value > score) {
              best = { c, r, ...p };
              score = value;
            }
          }
        if (best) return best;
      }
      return null;
    }
    updateDriller(t) {
      if (t.drillJourney) {
        const j = t.drillJourney;
        // Cancel an older saved burrow whose destination is now a raised shelf.
        if (highGround(this.arena, t.c, t.r)) {
          t.c = Math.floor(j.fromX / CELL);
          t.r = Math.floor(j.fromY / CELL);
          t.x = j.fromX;
          t.y = j.fromY;
          t.drillJourney = null;
          t.drillMoveAt = this.time + 1;
          return;
        }
        if (this.time < j.arriveAt) {
          const f = clamp(
              (this.time - j.start - 0.3) / (j.arriveAt - j.start - 0.6),
              0,
              1,
            ),
            smooth = f * f * (3 - 2 * f);
          t.x = j.fromX + (j.toX - j.fromX) * smooth;
          t.y = j.fromY + (j.toY - j.fromY) * smooth;
          return;
        }
        t.x = j.toX;
        t.y = j.toY;
        this.scarGround(t.c, t.r);
        t.drillJourney = null;
        t.drillSurfaceAt = this.time;
        t.drillMoveAt = this.time + 5 + this.towerRandom(t) * 5;
        t.fireAt = this.time + 0.12;
      }
      if (this.phase !== "playing" || t.level < 3 || t.stunUntil > this.time)
        return;
      t.drillMoveAt ??= this.time + 5 + this.towerRandom(t) * 5;
      if (t.drillMoveAt > this.time) return;
      const s = this.stats(t),
        current = this.targets(t, s),
        urgent = this.enemies
          .filter((e) => this.visibleTo(e, s))
          .sort(
            (a, b) =>
              this.arena.paths[a.lane].total -
              a.progress -
              (this.arena.paths[b.lane].total - b.progress),
          )[0],
        site =
          !current.length || (urgent && dist(t, urgent) > s.range)
            ? this.drillSite(t, s)
            : null;
      t.drillMoveAt = this.time + 5 + this.towerRandom(t) * 5;
      if (!site || dist(site, t) < CELL * 0.75) return;
      this.scarGround(t.c, t.r);
      t.drillingUntil = 0;
      t.drillJourney = {
        fromX: t.x,
        fromY: t.y,
        toX: site.x,
        toY: site.y,
        start: this.time,
        arriveAt: this.time + 0.6 + dist(site, t) / (CELL * 4),
      };
      t.c = site.c;
      t.r = site.r;
    }
    updateFlamethrower(t, dt) {
      t.streaming = false;
      if (t.stunUntil > this.time) return;
      const s = this.stats(t);
      let e = this.enemies.find(
        (e) =>
          e.id === t.target && this.visibleTo(e, s) && dist(e, t) < s.range,
      );
      if (!e || !(t.flameAcquireAt > this.time)) {
        e = this.targets(t, s)[0];
        t.target = e?.id;
        t.flameAcquireAt = this.time + 0.12;
      }
      if (!e) return;
      t.angle = Math.atan2(e.y - t.y, e.x - t.x);
      t.streaming = true;
      t.streamRange = s.range;
      const dps = s.damage / Math.max(0.08, s.rate);
      for (const q of this.enemies)
        if (this.visibleTo(q, s) && dist(q, t) < s.range) {
          const angle = Math.atan2(q.y - t.y, q.x - t.x) - t.angle;
          if (Math.cos(angle) > Math.cos(0.65)) {
            const flash = q.hitAt;
            this.hit(q, dps * dt, t.owner, s.pierce);
            if (this.time - flash < 0.16) q.hitAt = flash;
            q.burnUntil = this.time + 3;
            q.burn = Math.max(q.burn || 0, s.damage * 0.65);
            q.burnOwner = t.owner;
          }
        }
    }
    towerRandom(t) {
      t.randomState =
        (Math.imul(
          t.randomState ??
            Math.imul(
              this.seed ^
                (Number(String(t.id).replace(/\D/g, "")) || this.serial) ^
                7919,
              0x9e3779b1,
            ),
          1664525,
        ) +
          1013904223) >>>
        0;
      return t.randomState / 4294967296;
    }
    updateRanger(t) {
      const s = this.stats(t),
        targets = this.targets(t, s);
      if (targets.length && !(t.markAt > this.time)) {
        const e = targets[0];
        e.rangerMultiplier = 1.25 + this.towerRandom(t) * 0.25;
        e.rangerMarkedAt = this.time;
        e.rangerMarkUntil = this.time + 5;
        t.markAt =
          this.time +
          (t.level >= 6
            ? 2 + this.towerRandom(t) * 3
            : 5 + this.towerRandom(t) * 5);
        this.emit("mark", { x: e.x, y: e.y, color: "#df7770" });
      }
      if (t.level >= 6) {
        t.animalAt ??= this.time + 10;
        if (this.time >= t.animalAt && this.enemies.some((e) => !e.dead)) {
          const lane =
            targets[0]?.lane ?? this.enemies.find((e) => !e.dead)?.lane ?? 0;
          this.spawnReinforcement(
            t,
            s,
            lane,
            ["wolf", "boar", "bear", "stag", "fox"][(t.animalSerial || 0) % 5],
          );
          t.animalSerial = (t.animalSerial || 0) + 1;
          t.animalAt = this.time + 12;
        }
      }
    }
    spawnReinforcement(t, s, lane, vehicle, delay = 0, entryProgress = null) {
      if (this.devices.length >= 32) return null;
      const spec = VEHICLES[vehicle],
        path = this.arena.paths[lane],
        progress = clamp(entryProgress ?? path.total, 0, path.total),
        p = position(this.arena, lane, progress),
        animal = ["wolf", "boar", "bear", "stag", "fox", "rabbit"].includes(
          vehicle,
        );
      const device = {
        id: ++this.serial,
        form: animal ? "animal" : "patrol",
        sourceKind: t.kind,
        sourceId: t.id,
        vehicle,
        owner: t.owner,
        level: t.level,
        lane,
        progress,
        x: p.x,
        y: p.y,
        px: p.x,
        py: p.y,
        angle: p.angle + Math.PI,
        turretAngle: p.angle + Math.PI,
        speed: -spec.speed,
        remaining: progress,
        damage: s.damage * spec.damage,
        air: spec.air,
        hidden: s.hidden || vehicle === "rabbit",
        range: CELL * spec.range,
        rate: spec.rate,
        splash: CELL * spec.splash,
        pierce: s.pierce,
        hp: reinforcementHp(t.kind, vehicle),
        maxHp: reinforcementHp(t.kind, vehicle),
        fireAt: this.time + delay,
        contactAt: 0,
        hitIds: {},
        enterAt: this.time + delay,
        until: this.time + delay + progress / spec.speed + 15,
        color: DEF[t.kind].color,
      };
      this.devices.push(device);
      return device;
    }
    throwBearTrap(t, lane, progress, delay = 0, generation = 0) {
      if (this.bearTraps.length >= 64) return null;
      const path = this.arena.paths[lane],
        p = position(this.arena, lane, clamp(progress, 0, path.total)),
        s = this.stats(t);
      if (dist(p, t) > s.range) return null;
      const trap = {
        id: ++this.serial,
        sourceId: t.id,
        owner: t.owner,
        lane,
        progress: clamp(progress, 0, path.total),
        x: p.x,
        y: p.y,
        fromX: t.x,
        fromY: t.y,
        start: this.time,
        landAt: this.time + 0.4 + delay,
        until: this.time + 30,
        damage: s.damage * 1.25,
        generation,
      };
      this.bearTraps.push(trap);
      return trap;
    }
    updateBearTraps() {
      for (const trap of [...this.bearTraps]) {
        if (
          trap.triggeredAt !== undefined ||
          this.time < trap.landAt ||
          this.time >= trap.until
        )
          continue;
        const e = this.enemies.find(
          (e) =>
            !e.dead &&
            !e.air &&
            !(e.burrowUntil > this.time) &&
            e.lane === trap.lane &&
            Math.abs(e.progress - trap.progress) < CELL * 0.45,
        );
        if (!e) continue;
        const source = this.towers.find((t) => t.id === trap.sourceId) || {
          id: trap.sourceId,
          kind: "ranger",
          level: 6,
          owner: trap.owner,
          x: trap.fromX,
          y: trap.fromY,
        };
        this.hit(e, trap.damage, trap.owner, true, source);
        trap.triggeredAt = this.time;
        trap.until = this.time + 1.2;
        if (e.dead) {
          if (trap.generation < 12 && this.towerRandom(source) < 0.5)
            this.throwBearTrap(
              source,
              trap.lane,
              trap.progress + CELL * 0.8,
              0,
              trap.generation + 1,
            );
        } else {
          e.trappedUntil =
            this.time + (e.kind === "boss" ? 0.5 : e.miniboss ? 1.6 : 3.2);
          e.stunUntil = Math.max(e.stunUntil, e.trappedUntil);
          this.slowEnemy(e, 0.4, 3);
        }
        this.emit("impact", {
          x: trap.x,
          y: trap.y,
          color: "#d6c6a2",
          family: "trap",
        });
      }
      this.bearTraps = this.bearTraps.filter((t) => t.until > this.time);
    }
    baseUpgradeCost(kind) {
      return { saw: 650, armor: 450 }[kind] || 0;
    }
    buyBaseUpgrade(id, kind) {
      const price = this.baseUpgradeCost(kind);
      if (!this.players[id] || !price)
        return { ok: false, reason: "Choose a base upgrade." };
      if (!["build", "playing"].includes(this.phase))
        return { ok: false, reason: "The match has ended." };
      if (this.baseUpgrades[kind])
        return { ok: false, reason: "Already installed." };
      if (!this.spend(id, price))
        return {
          ok: false,
          reason: "Need $" + Math.ceil(price - this.balance(id)) + " more.",
        };
      this.baseUpgrades[kind] = true;
      if (kind === "armor") {
        this.baseMax += 20;
        this.baseHp += 20;
      } else {
        this.baseUpgrades.sawOwner = id;
        this.baseUpgrades.nextSawAt = this.elapsed + 30;
      }
      this.emit("baseupgrade", { kind, owner: id });
      return { ok: true };
    }
    baseDamage(e) {
      return ENEMIES[e.kind].leak * (this.baseUpgrades.armor ? 0.8 : 1);
    }
    updateBaseSaws(dt) {
      if (
        this.phase === "playing" &&
        this.baseUpgrades.saw &&
        this.elapsed >= this.baseUpgrades.nextSawAt
      ) {
        this.baseUpgrades.nextSawAt = this.elapsed + 30;
        if (this.baseSaws.length < 8) {
          const lane = 0,
            progress = this.arena.paths[lane].total,
            p = position(this.arena, lane, progress);
          this.baseSaws.push({
            id: ++this.serial,
            lane,
            progress,
            x: p.x,
            y: p.y,
            px: p.x,
            py: p.y,
            angle: p.angle + Math.PI,
            owner: this.baseUpgrades.sawOwner,
            damage: 450,
            hitIds: [],
            born: this.time,
          });
          this.emit("sawlaunch", { x: p.x, y: p.y });
        }
      }
      for (const saw of this.baseSaws) {
        const from = saw.progress;
        saw.progress -= 240 * dt;
        for (const e of this.enemies)
          if (
            !e.dead &&
            !e.air &&
            !(e.burrowUntil > this.time) &&
            e.lane === saw.lane &&
            e.progress >= saw.progress - CELL * 0.45 &&
            e.progress <= from + CELL * 0.45 &&
            saw.hitIds.length < 256 &&
            !saw.hitIds.includes(e.id)
          ) {
            saw.hitIds.push(e.id);
            this.hit(e, saw.damage, saw.owner, true);
            this.emit("impact", {
              x: e.x,
              y: e.y,
              family: "saw",
              color: "#d3dfc7",
            });
          }
        saw.px = saw.x;
        saw.py = saw.y;
        const at = position(this.arena, saw.lane, Math.max(0, saw.progress));
        saw.x = at.x;
        saw.y = at.y;
        saw.angle = at.angle + Math.PI;
      }
      this.baseSaws = this.baseSaws.filter((s) => s.progress >= 0);
    }
    airstrikeFor(id) {
      return this.airstrikes.find((a) => a.owner === id);
    }
    guideAirstrike(id, x, y) {
      const a = this.airstrikeFor(id);
      if (!a) return false;
      const n = Math.hypot(x, y) || 1;
      a.inputX = clamp(x / n, -1, 1);
      a.inputY = clamp(y / n, -1, 1);
      return true;
    }
    boostAirstrike(id) {
      const a = this.airstrikeFor(id);
      if (!a) return false;
      if (!a.boosted) {
        a.boostAt = this.time;
        a.boostElapsed = 0;
      }
      a.boostFactor = 3;
      a.boosted = true;
      return true;
    }
    diveAirstrike(id) {
      const a = this.airstrikeFor(id);
      if (!a) return { ok: false, reason: "No missile in flight." };
      a.dive = true;
      return { ok: true };
    }
    updateAirstrikes(dt) {
      dt = clamp(dt, 0, 0.05);
      for (const a of this.airstrikes) {
        const realDt = dt / this.speed;
        if (a.boosted) a.boostElapsed = (a.boostElapsed || 0) + realDt;
        const boost = a.boosted ? 3 : 1;
        a.boostFactor = boost;
        a.flightLeft ??= Math.max(0, (a.impactAt - this.time) / this.speed);
        a.flightLeft = Math.max(0, a.flightLeft - realDt * boost);
        const steer = 360 + (boost - 1) * 100;
        a.x = clamp(
          a.x + (a.inputX || 0) * steer * realDt,
          CELL * 0.5,
          this.arena.w - CELL * 0.5,
        );
        a.y = clamp(
          a.y + (a.inputY || 0) * steer * realDt,
          CELL * 0.5,
          this.arena.h - CELL * 0.5,
        );
        a.altitude = (a.launchAltitude || CELL * 16) * (a.flightLeft / 9);
        a.impactAt = this.time + (a.flightLeft * this.speed) / boost;
        if ((a.dive && this.time > a.start + 0.4) || a.flightLeft <= 0) {
          for (const e of [...this.enemies])
            if (
              !e.dead &&
              !(e.burrowUntil > this.time) &&
              dist(a, e) < a.radius
            )
              this.hit(
                e,
                a.damage * (dist(a, e) < CELL * 1.2 ? 2 : 1),
                a.credit,
                true,
              );
          a.done = true;
          this.emit("airstrike", {
            x: a.x,
            y: a.y,
            r: a.radius,
            color: "#f2b76c",
          });
        }
      }
      this.airstrikes = this.airstrikes.filter((a) => !a.done);
    }
    updateMagician(t) {
      const s = this.stats(t),
        hat = t.magicHat;
      if (hat && !hat.spawned && this.time >= hat.landAt) {
        hat.spawned = true;
        this.spawnReinforcement(
          t,
          { ...s, hidden: true },
          hat.lane,
          "rabbit",
          0,
          hat.progress,
        );
        this.emit("pulse", {
          x: hat.x,
          y: hat.y,
          r: CELL * 1.25,
          color: "#d8b7f1",
          form: "magic",
        });
      }
      if (t.stunUntil > this.time) return;
      t.deckAt ??= this.time + 15;
      if (this.time < t.deckAt) return;
      const targets = this.targets(t, s);
      if (
        !targets.length ||
        this.shots.length > 570 ||
        this.shots.filter((s) => s.suit).length > 104
      ) {
        t.deckAt = this.time + 0.5;
        return;
      }
      const suits = ["hearts", "clubs", "diamonds", "spades"],
        elements = ["fire", "poison", "lightning", "frost"],
        colors = ["#f38e69", "#9ee073", "#f2db8a", "#a8e5f1"];
      for (let i = 0; i < 52; i++) {
        const k = i % 4,
          shot = this.specialShot(
            t,
            targets[i % targets.length],
            s,
            0.18,
            0.5 + i * 0.007,
          );
        if (shot) {
          shot.suit = suits[k];
          shot.element = elements[k];
          shot.color = colors[k];
          shot.family = "cards";
          shot.lob = false;
          shot.fromX = t.x + Math.cos(i * 0.43) * 12;
          shot.fromY = t.y + Math.sin(i * 0.43) * 12;
        }
      }
      t.deckAt = this.time + 15;
      t.cardThrowAt = this.time;
    }
    updateChasms(dt) {
      for (const c of this.chasms) {
        if (this.time >= c.until || this.time < c.openAt) continue;
        const source = this.towers.find((t) => t.id === c.sourceId) || {
          kind: "reaper",
          owner: c.owner,
          level: c.level,
        };
        for (const grab of c.grabs) {
          const e = this.enemies.find((e) => e.id === grab.id && !e.dead);
          if (!e || grab.done) continue;
          grab.x = e.x;
          grab.y = e.y;
          if (this.time >= grab.end) {
            const heavy =
              e.kind === "boss" || e.miniboss || ENEMIES[e.kind].miniboss;
            this.hit(
              e,
              heavy ? e.maxHp * (e.kind === "boss" ? 0.04 : 0.18) : e.hp + 1,
              c.owner,
              true,
              source,
              true,
            );
            grab.done = true;
          } else e.underworldHoldUntil = this.time + 0.08;
        }
        const victims = this.enemies.filter(
          (e) =>
            !e.dead &&
            !e.air &&
            !(e.burrowUntil > this.time) &&
            e.lane === c.lane &&
            Math.abs(e.progress - c.progress) < c.half,
        );
        for (const e of victims)
          if (!(e.chasmPullUntil > this.time))
            this.hit(e, c.damage * dt, c.owner, false, source);
        const active = c.grabs.filter(
          (g) => !g.done && g.end > this.time,
        ).length;
        for (const e of victims
          .filter((e) => !e.dead && !(e.chasmImmuneUntil > this.time))
          .slice(0, Math.max(0, 5 - active))) {
          const duration =
            e.kind === "boss"
              ? 2.8
              : e.miniboss || ENEMIES[e.kind].miniboss
                ? 2.5
                : 2.2;
          e.chasmImmuneUntil = this.time + 10;
          e.chasmGrabAt = this.time;
          e.chasmPullUntil = this.time + duration;
          e.underworldHoldUntil = this.time + 0.08;
          c.grabs.push({
            id: e.id,
            x: e.x,
            y: e.y,
            start: this.time,
            end: this.time + duration,
            heavy:
              e.kind === "boss" || e.miniboss || !!ENEMIES[e.kind].miniboss,
          });
        }
        c.grabs = c.grabs.filter((g) => this.time < g.end + 1.1).slice(-12);
      }
      this.chasms = this.chasms.filter((c) => c.until > this.time);
    }
    updateClock(t) {
      t.clockStart ??= this.time;
      t.clockPulseAt ??= this.time + 5;
      t.clockCycleAt ??= this.time + 10;
      const s = this.stats(t);
      if (this.time >= t.clockPulseAt) {
        for (const e of this.targets(t, s))
          if (!(e.timeStopImmuneUntil > this.time)) {
            e.stunUntil = Math.max(
              e.stunUntil,
              this.time + (e.kind === "boss" ? 0.15 : 0.65 + t.level * 0.06),
            );
            e.timeStopImmuneUntil = this.time + 3;
          }
        this.emit("pulse", {
          x: t.x,
          y: t.y,
          r: s.range,
          color: DEF[t.kind].color,
          form: "clock",
        });
        t.clockPulseAt = this.time + 5;
      }
      if (this.time >= t.clockCycleAt) {
        t.clockArmed = true;
        t.clockCycleAt = this.time + 10;
      }
    }
    updateDevices(dt) {
      for (const p of this.devices) {
        if (
          p.until <= this.time ||
          p.hp <= 0 ||
          p.remaining <= 0 ||
          p.enterAt > this.time
        )
          continue;
        if (p.necro && Math.hypot(p.x - p.leashX, p.y - p.leashY) > p.leash) {
          p.until = this.time;
          continue;
        }
        p.px = p.x;
        p.py = p.y;
        const movement = p.speed * dt;
        p.progress += movement;
        p.remaining -= Math.abs(movement);
        if (p.progress < 0 || p.progress > this.arena.paths[p.lane].total) {
          p.until = this.time;
          continue;
        }
        Object.assign(p, position(this.arena, p.lane, p.progress));
        if (p.speed < 0) p.angle += Math.PI;
        const nearby = this.enemies.filter((e) => this.visibleTo(e, p));
        if (p.vehicle === "royal-guard") {
          const contacts = nearby.filter(
            (e) => !e.air && e.lane === p.lane && dist(e, p) < 32,
          );
          if (contacts.length) {
            p.progress = Math.max(0, p.progress - movement);
            p.remaining += Math.abs(movement);
            Object.assign(p, position(this.arena, p.lane, p.progress));
            p.angle += Math.PI;
            for (const e of contacts) e.royalBlockedUntil = this.time + 0.09;
            if (p.contactAt <= this.time) {
              p.hp -= Math.min(
                12,
                contacts.reduce(
                  (n, e) => n + (e.kind === "boss" ? 8 : e.miniboss ? 3 : 1),
                  0,
                ),
              );
              p.contactAt = this.time + 0.45;
            }
            if (p.fireAt <= this.time) {
              for (const e of contacts.slice(0, 3))
                this.hit(e, p.damage, p.owner, true);
              p.fireAt = this.time + 0.8;
              p.recoilUntil = this.time + 0.18;
            }
          }
        } else if (p.form === "patrol") {
          const target = nearby
            .filter((e) => dist(e, p) < (p.range || CELL * 1.8))
            .sort((a, b) => dist(a, p) - dist(b, p))[0];
          if (target && p.fireAt <= this.time) {
            p.turretAngle = Math.atan2(target.y - p.y, target.x - p.x);
            const shot = this.specialShot(
              {
                kind: p.sourceKind,
                owner: p.owner,
                level: p.level,
                x: p.x,
                y: p.y,
                fired: 1,
                demonKind: p.demonKind,
              },
              target,
              { damage: p.damage, pierce: p.pierce, air: p.air, slow: 0.8 },
              1,
              p.splash ? 0.38 : 0.13,
              p.splash || 0,
            );
            if (shot && p.vehicle === "tank") shot.vehicleShell = "tank";
            if (shot && p.vehicle === "rocket") {
              shot.trait = "missiles";
              shot.splashTrack = true;
              shot.lob = false;
            }
            p.recoilUntil = this.time + 0.2;
            p.fireAt = this.time + (p.rate || (p.level >= 4 ? 0.45 : 0.7));
          }
          if (
            p.contactAt <= this.time &&
            nearby.some((e) => !e.air && dist(e, p) < 21)
          ) {
            p.hp--;
            p.contactAt = this.time + 0.6;
            for (const e of nearby)
              if (!e.air && dist(e, p) < 21) this.slowEnemy(e, 0.35, 0.45);
            this.emit("impact", {
              x: p.x,
              y: p.y,
              color: p.color,
              family: "patrol",
            });
          }
        } else
          for (const e of nearby)
            if (
              !e.air &&
              dist(e, p) < (p.vehicle === "rabbit" ? CELL * 1.35 : 25) &&
              (p.hitIds[e.id] || 0) <= this.time
            ) {
              this.hit(e, p.damage, p.owner, p.pierce);
              if (p.vehicle === "stag") {
                e.animalBleed = Math.max(e.animalBleed || 0, p.damage * 0.3);
                e.animalBleedUntil = this.time + 4;
                e.animalBleedOwner = p.owner;
                e.impaledAt = this.time;
              }
              if (p.vehicle === "bear") {
                this.hit(e, p.damage * 0.5, p.owner, true);
                e.mauledAt = this.time;
                this.slowEnemy(e, 0.55, 0.8);
              }
              if (p.form === "animal") {
                this.slowEnemy(e, 0.35, 0.5);
                if (p.vehicle === "rabbit") {
                  this.rewind(e, e.kind === "boss" ? CELL * 4 : CELL * 1.5);
                  e.stunUntil = Math.max(
                    e.stunUntil,
                    this.time + (e.kind === "boss" ? 0.15 : 0.35),
                  );
                  if (!(p.stompAt > this.time)) {
                    p.stompAt = this.time + 0.35;
                    this.emit("pulse", {
                      x: p.x,
                      y: p.y,
                      r: CELL * 1.4,
                      color: "#efdec7",
                      form: "stomp",
                    });
                  }
                }
                if (p.contactAt <= this.time) {
                  p.hp--;
                  p.contactAt = this.time + 0.6;
                }
              }
              p.hitIds[e.id] = this.time + (p.level >= 6 ? 0.22 : 0.32);
              this.emit("impact", {
                x: e.x,
                y: e.y,
                color: p.color,
                family: "saw",
              });
            }
      }
      this.devices = this.devices.filter(
        (p) => p.until > this.time && p.hp > 0 && p.remaining > 0,
      );
    }
    updateBolt(s) {
      const dx = s.toX - s.fromX,
        dy = s.toY - s.fromY,
        length = Math.hypot(dx, dy),
        f = clamp((this.time - s.born) / (s.at - s.born), 0, 1),
        previous = s.lastF || 0,
        dirX = dx / length,
        dirY = dy / length;
      const contacts = this.enemies
        .filter((e) => {
          const along = (e.x - s.fromX) * dirX + (e.y - s.fromY) * dirY,
            across = Math.abs((e.x - s.fromX) * dirY - (e.y - s.fromY) * dirX);
          return (
            !e.dead &&
            !(e.burrowUntil > this.time) &&
            (!e.air || s.air) &&
            !s.hitIds.includes(e.id) &&
            across < (s.level >= 4 ? 24 : 16) &&
            along >= previous * length - 12 &&
            along <= f * length + 12 &&
            along >= 0 &&
            along <= length
          );
        })
        .sort(
          (a, b) =>
            dist(a, { x: s.fromX, y: s.fromY }) -
            dist(b, { x: s.fromX, y: s.fromY }),
        );
      for (const e of contacts) {
        this.hit(e, s.damage, s.owner, s.pierce);
        s.hitIds.push(e.id);
        this.emit("impact", { x: e.x, y: e.y, color: s.color, family: "bolt" });
        if (s.hitIds.length >= s.piercingBolt) {
          s.done = true;
          break;
        }
      }
      s.lastF = f;
      if (f >= 1) s.done = true;
    }
    signatureAbility(id, t) {
      const d = DEF[t.kind],
        s = this.stats(t),
        targets = this.targets(t, {
          ...s,
          range:
            t.kind === "warden"
              ? 1e9
              : t.kind === "reaper"
                ? CELL * 3.5
                : s.range,
          air: s.air,
        }),
        e = targets[0];
      if (
        !e &&
        ((!d.passive && !["industry", "support"].includes(d.family)) ||
          d.trait === "oil")
      )
        return { ok: false, reason: "No target in this tower's range." };
      if (t.kind === "warden" && this.airstrikeFor(id))
        return {
          ok: false,
          reason: "Finish piloting your current airstrike first.",
        };
      if (t.kind === "magician" && t.magicHat && !t.magicHat.spawned)
        return { ok: false, reason: "The hat is still in the air." };
      if (t.kind === "reaper" && this.chasms.length >= 12)
        return { ok: false, reason: "Too many open rifts." };
      if (t.kind === "magician" && this.devices.length >= 32)
        return {
          ok: false,
          reason: "The road reinforcement limit is reached.",
        };
      if (t.kind === "reaper" && t.reapCutAt > this.time)
        return {
          ok: false,
          reason: "The Reaper is already winding up.",
        };
      t.abilityReady = this.time + d.cooldown;
      t.activeUntil = this.time + 8;
      if (t.kind === "ranger") {
        t.activeUntil = 0;
        for (let i = 0; i < 5; i++)
          this.throwBearTrap(
            t,
            e.lane,
            e.progress + CELL * ((i - 2) * 0.55),
            i * 0.1,
          );
      } else if (t.kind === "reaper") {
        t.angle = Math.atan2(e.y - t.y, e.x - t.x);
        t.activeUntil = 0;
        t.swingAt = 0;
        t.reapStartAt = this.time;
        t.reapCutAt = this.time + 1.15;
        t.reapVisualUntil = this.time + 2.1;
        t.reapRadius = CELL * 3.5;
        t.reapSite = { lane: e.lane, progress: e.progress };
        t.lifeThreads = [];
        t.fireAt = t.reapCutAt + 0.35;
      } else if (t.kind === "warden") {
        t.activeUntil = 0;
        this.airstrikes.push({
          id: ++this.serial,
          owner: id,
          credit: t.owner,
          sourceId: t.id,
          x: e.x,
          y: e.y,
          start: this.time,
          impactAt: this.time + 9 * this.speed,
          flightLeft: 9,
          altitude:
            CELL *
            Math.min(
              16,
              Math.max(6, Math.min(this.arena.cols, this.arena.rows) * 0.75),
            ),
          launchAltitude:
            CELL *
            Math.min(
              16,
              Math.max(6, Math.min(this.arena.cols, this.arena.rows) * 0.75),
            ),
          boosted: false,
          radius: CELL * 3.25,
          damage: s.damage * 120,
          inputX: 0,
          inputY: 0,
        });
      } else if (t.kind === "magician") {
        t.activeUntil = 0;
        t.rabbitCastAt = this.time;
        const progress = Math.min(
            this.arena.paths[e.lane].total - CELL * 0.25,
            e.progress + CELL * 2.5,
          ),
          p = position(this.arena, e.lane, progress);
        t.magicHat = {
          fromX: t.x,
          fromY: t.y,
          x: p.x,
          y: p.y,
          lane: e.lane,
          progress,
          start: this.time,
          landAt: this.time + 0.7,
          until: this.time + 3.5,
          mode: "rabbit",
          spawned: false,
        };
      } else if (d.trait === "clock") {
        t.activeUntil = 0;
        for (const q of targets) {
          q.warnUntil = 0;
          q.jamTargets = [];
          q.attackWarnUntil = 0;
          q.attackTargets = [];
          q.skillWarnUntil = 0;
          q.skillTargets = [];
          q.timeRewindStart = this.time;
          q.timeRewindUntil = this.time + (q.kind === "boss" ? 2.5 : 5);
          q.rewindSpeed = Math.max(70, q.speed * 1.5);
        }
        this.emit("pulse", {
          x: t.x,
          y: t.y,
          r: s.range,
          color: "#bfc6c7",
          form: "clock",
        });
      } else if (d.family === "support") {
        if (d.trait === "discount")
          this.addCash(100 * t.level * CASH_MULTIPLIER, t.owner);
        if (d.trait === "cleanse")
          this.baseHp = Math.min(this.baseMax, this.baseHp + 12);
        for (const q of this.towers)
          if (dist(q, t) < s.range) {
            q.rallyUntil = this.time + 8;
            q.stunUntil = 0;
            if (d.trait === "haste")
              q.abilityReady = Math.max(this.time, q.abilityReady - 10);
          }
      } else if (d.family === "industry") {
        if (d.trait === "mint") t.dividend = true;
        else if (d.trait === "oil" && e)
          this.specialField(t, e, s, {
            damage: 80 * t.level,
            until: this.time + 10,
            r: CELL * 2.2,
          });
        else if (d.trait === "forge")
          for (const p of this.players)
            this.addCash(100 * t.level * CASH_MULTIPLIER, p.id);
        else
          this.addCash(
            Math.round(d.price * 0.6 * t.level) * CASH_MULTIPLIER,
            t.owner,
          );
      } else if (d.family === "traps") {
        for (let i = 0; i < Math.min(8, targets.length + 3); i++) {
          const q = targets[i % targets.length],
            p = position(this.arena, q.lane, q.progress + (i - 2) * CELL * 0.7);
          this.specialField(t, p, s, {
            damage: 0,
            mine: true,
            triggerDamage: s.damage * 5,
            r: CELL * 0.85,
            until: this.time + 16,
          });
        }
      } else if (d.family === "gravity") {
        if (d.trait === "heavy") {
          this.hit(e, s.damage * 14, t.owner, true);
          this.emit("beam", {
            x: t.x,
            y: t.y,
            x2: e.x,
            y2: e.y,
            color: d.color,
            big: true,
          });
        } else if (d.trait === "push") {
          for (const q of targets) {
            this.rewind(q, CELL * 3);
            this.applyTrait(t, q, s, 4);
          }
        } else {
          if (d.trait === "wave") for (const q of targets) this.rewind(q, CELL);
          this.specialField(t, e, s, {
            damage: s.damage * (d.trait === "vortex" ? 2 : 1.8),
            slow: d.trait === "drag" ? 0.25 : 0.35,
            r: CELL * (d.trait === "vortex" ? 2.8 : 2.5),
            until: this.time + (d.trait === "vortex" ? 10 : 4),
            pulseAt: d.trait === "collapse" ? this.time + 3.8 : 0,
            pulseDamage: s.damage * 10,
          });
        }
      } else if (d.family === "cryo") {
        for (const q of targets) {
          q.stunUntil = this.time + (q.kind === "boss" ? 0.7 : 3);
          this.slowEnemy(q, 0.3, 7);
          this.applyTrait(t, q, s, d.trait === "pierce" ? 6 : 3);
          if (d.trait === "brittle") q.exposedUntil = this.time + 10;
        }
      } else if (d.family === "venom") {
        for (const q of targets) {
          this.applyTrait(t, q, s, 3);
          if (d.trait === "shred") q.armor = 0;
          if (d.trait === "root" || d.trait === "web")
            q.stunUntil = this.time + (q.kind === "boss" ? 0.5 : 2.5);
          if (d.trait === "catalyst")
            this.blast(q.x, q.y, CELL * 1.2, s.damage * 5, t.owner, s.air);
          this.specialField(t, q, s, {
            damage: s.damage * 2,
            slow: d.trait === "root" ? 0.35 : 0,
            until: this.time + 6,
          });
          if (this.fields.length > 24) break;
        }
      } else if (d.family === "siege" || d.family === "orbit") {
        for (let i = 0; i < 6 + d.variant; i++)
          this.specialShot(
            t,
            targets[i % targets.length],
            s,
            3,
            0.6 + i * 0.16,
            s.splash * 1.5,
          );
      } else if (d.family === "hex") {
        if (d.trait === "soul") t.souls = Math.min(38, (t.souls || 0) + 12);
        for (const q of targets) {
          if (d.trait === "leech")
            this.baseHp = Math.min(this.baseMax, this.baseHp + 1);
          if (d.trait === "silence") q.silencedUntil = this.time + 8;
          this.applyTrait(t, q, s, d.trait === "doom" ? 4 + (q.doom || 0) : 5);
        }
      } else if (d.family === "seismic") {
        for (const q of targets) {
          this.applyTrait(t, q, s, 6);
          if (d.trait === "push") this.rewind(q, CELL * 2);
        }
        this.specialField(t, t, s, {
          damage: 0,
          r: s.range,
          pulseAt: this.time + 0.8,
          pulseDamage: s.damage * 4,
          until: this.time + 1,
        });
      } else {
        const boosted = {
          ...s,
          damage: s.damage * 2,
          active: true,
          count: s.count + 3,
        };
        for (let i = 0; i < (d.family === "burst" ? 3 : 1); i++)
          this.fireSpecial(t, boosted, targets);
      }
      if (!["warden", "magician", "reaper"].includes(t.kind))
        this.emit("signature", {
          x: t.x,
          y: t.y,
          x2: e?.x ?? t.x,
          y2: e?.y ?? t.y,
          r: s.range,
          color: d.color,
          form: d.family,
          variant: d.variant,
          mythic: d.rarity === "mythic",
        });
      this.emit("ability", { x: t.x, y: t.y, kind: t.kind, color: d.color });
      return { ok: true };
    }
    fire(t) {
      if (FUN.ids.includes(t.kind)) return this.fireFun(t);
      if (WORKSHOP.ids.includes(t.kind)) return this.fireWorkshop(t);
      if (COLLECTION.ids.includes(t.kind)) return this.fireCollection(t);
      if (ODDWORKS.ids.includes(t.kind)) return this.fireOddworks(t);
      if (t.disabledUntil > this.time) return;
      if (RELICS.ids.includes(t.kind)) return this.fireRelic(t);
      if (ODD.ids.includes(t.kind)) return this.fireOddity(t);
      if (CURIO.ids.includes(t.kind)) return this.fireCurio(t);
      if (t.kind === "hydra") return this.fireHydra(t);
      if (t.kind === "boxer") return this.fireBoxer(t);

      if (t.kind === "drone") return this.fireDrone(t);
      if (t.kind === "mirror") return this.fireMirror(t);
      if (t.drillJourney || t.reapCutAt > this.time || t.snipeLock) return;
      if (t.kind === "flame") return this.updateFlamethrower(t, DT);
      const s = this.stats(t),
        targets = this.targets(t, s);
      if (t.kind === "warden" && !targets.length) {
        const enemy = this.enemies.find((e) => !e.dead);
        if (enemy) targets.push(enemy);
      }
      const e = targets[0];
      if (!e) return;
      if (DEF[t.kind].trait) return this.fireSpecial(t, s, targets);
      if (t.target !== e.id) {
        t.target = e.id;
        t.lockAt = this.time;
      }
      t.angle = Math.atan2(e.y - t.y, e.x - t.x);
      if (t.kind === "scout")
        t.barrelAngles = targets
          .slice(0, t.level >= 6 ? 3 : t.level >= 3 ? 2 : 1)
          .map((q) => Math.atan2(q.y - t.y, q.x - t.x));
      t.fireAt = this.time + s.rate;
      t.recoilUntil = this.time + (t.kind === "mortar" ? 0.2 : 0.07);
      this.emit("shot", { x: t.x, y: t.y, kind: t.kind });
      if (t.kind === "tesla") {
        let current = e,
          hit = [];
        for (let i = 0; i < s.chain && current; i++) {
          this.hit(current, s.damage * Math.pow(0.8, i), t.owner);
          this.emit("arc", {
            x: i ? hit[i - 1].x : t.x,
            y: i ? hit[i - 1].y : t.y,
            x2: current.x,
            y2: current.y,
          });
          hit.push(current);
          current = targets
            .filter((q) => !hit.includes(q) && dist(q, current) < CELL * 2.8)
            .sort((a, b) => dist(a, current) - dist(b, current))[0];
        }
      } else if (t.kind === "sniper") {
        this.hit(e, s.damage, t.owner, true);
        if (t.level >= 3) e.exposedUntil = this.time + 3;
        this.emit("beam", {
          x: t.x,
          y: t.y,
          x2: e.x,
          y2: e.y,
          color: "#d8dac5",
        });
      } else if (t.kind === "prism") {
        const ramp =
          1 + Math.min(2, (this.time - t.lockAt) * (t.level >= 3 ? 0.95 : 0.6));
        this.hit(e, s.damage * ramp, t.owner);
        this.emit("beam", {
          x: t.x,
          y: t.y,
          x2: e.x,
          y2: e.y,
          color: "#e4a6dc",
          small: true,
        });
      } else {
        this.launch(t, e, s);
        if (t.level >= 3 && ["scout", "drone"].includes(t.kind))
          for (const q of targets.slice(1, t.level >= 6 ? 3 : 2))
            this.launch(t, q, { ...s, damage: s.damage * 0.65 });
      }
    }
    ability(id, t = this.towerAt(this.players[id]?.c, this.players[id]?.r)) {
      if (this.phase !== "playing")
        return { ok: false, reason: "Abilities are used during a wave." };
      if (this.railOrderFor(id) && !t?.mimic) return this.confirmRailTunnel(id);
      if (this.droneOrderFor(id) && !t?.mimic) return this.deployDrones(id);
      if (!this.canControl(id, t))
        return { ok: false, reason: "Select one of your towers." };
      if (t.drillJourney)
        return { ok: false, reason: "The Driller is still underground." };
      if (DEF[t.kind].activeAbility === false)
        return {
          ok: false,
          reason: DEF[t.kind].name + " has no active ability.",
        };
      if (!this.abilityUnlocked(t))
        return {
          ok: false,
          reason:
            "Requires level " +
            DEF[t.kind].abilityLevel +
            " and wave " +
            DEF[t.kind].abilityWave +
            ".",
        };
      if (t.stunUntil > this.time)
        return { ok: false, reason: "This tower is disrupted." };
      if (t.abilityReady > this.time)
        return {
          ok: false,
          reason:
            "Ability ready in " + Math.ceil(t.abilityReady - this.time) + "s.",
        };
      if (t.disabledUntil > this.time)
        return { ok: false, reason: "Tower is cooling down." };
      if (t.kind === "cathedral-bell") return this.beginGrandPeal(t);
      if (t.kind === "rail-marshal") return this.beginRailTunnel(id, t);
      if (
        ["beekeeper", ...FINALE.ids, ...SPECTACLE.ids].includes(t.kind) ||
        t.necromancer
      )
        return this.signatureAbility(id, t);
      if (CURIO.ids.includes(t.kind)) return this.curioAbility(t);
      if (t.kind === "hydra") return this.beginHydraFeed(t);
      if (t.kind === "drone") return this.beginDroneOrder(id, t);
      if (t.kind === "tesla") {
        const s = this.stats(t);
        t.abilityReady = this.time + DEF.tesla.cooldown;
        t.dischargeAt = this.time;
        t.disabledUntil = this.time + 10;
        t.activeUntil = 0;
        t.fireAt = t.disabledUntil;
        for (const e of this.targets(t, { ...s, range: s.range * 1.25 })) {
          this.hit(e, s.damage * 22, t.owner, true, t);
          this.recordDischarge(e, e.dead);
        }
        this.emit("ability", { x: t.x, y: t.y, kind: t.kind });
        return { ok: true };
      }

      if (t.kind === "farm" && t.lastHarvest === this.wave)
        return { ok: false, reason: "Already harvested this wave." };
      if (DEF[t.kind].trait) return this.signatureAbility(id, t);
      const def = DEF[t.kind],
        s = this.stats(t),
        targets = this.targets(t, {
          ...s,
          range: t.kind === "drone" ? 1e9 : s.range,
        }),
        e = targets[0];
      if (
        !["scout", "tesla", "farm", "beacon", "freezer"].includes(t.kind) &&
        !e
      )
        return { ok: false, reason: "No target in range." };
      t.abilityReady = this.time + def.cooldown;
      if (t.kind === "scout" || t.kind === "tesla")
        t.activeUntil = this.time + 6;
      else if (t.kind === "farm") {
        this.addCash(90 * t.level * CASH_MULTIPLIER, t.owner);
        t.lastHarvest = this.wave;
        this.emit("cash", {
          x: t.x,
          y: t.y,
          value: 90 * t.level * CASH_MULTIPLIER,
        });
      } else if (t.kind === "beacon") {
        for (const q of this.towers)
          if (dist(t, q) < s.range) q.rallyUntil = this.time + 6;
      } else if (t.kind === "freezer") {
        for (const q of targets) {
          q.stunUntil = Math.max(
            q.stunUntil,
            this.time + (q.kind === "boss" ? 0.6 : 2.8),
          );
          this.slowEnemy(q, 0.4, 5);
        }
        this.emit("freeze", { x: t.x, y: t.y, r: s.range });
      } else if (t.kind === "cannon" || t.kind === "mortar") {
        const n = t.kind === "mortar" ? 6 : 4;
        for (let i = 0; i < n && this.shots.length < 650; i++) {
          const p = position(
            this.arena,
            e.lane,
            e.progress + (i - 1) * CELL * 0.85,
          );
          this.shots.push({
            id: ++this.serial,
            kind: "mortar",
            sourceId: t.id,
            owner: t.owner,
            fromX: t.x + Math.cos(Math.atan2(p.y - t.y, p.x - t.x)) * 26,
            fromY: t.y + Math.sin(Math.atan2(p.y - t.y, p.x - t.x)) * 26,
            x: t.x,
            y: t.y,
            toX: p.x,
            toY: p.y,
            born: this.time + i * 0.18,
            at: this.time + 0.35 + i * 0.18,
            damage: s.damage * 2,
            splash: s.splash * 1.35,
            air: false,
          });
        }
      } else if (t.kind === "flame") {
        this.fields.push({
          x: e.x,
          y: e.y,
          r: CELL * 2,
          damage: s.damage * 14,
          owner: t.owner,
          until: this.time + 8,
          color: DEF[t.kind].color,
          form: "cinder",
        });
      } else if (t.kind === "drone") {
        for (const q of targets.slice(0, 5))
          this.blast(q.x, q.y, CELL * 1.1, s.damage * 12, t.owner, true);
      } else if (t.kind === "prism") {
        this.blast(e.x, e.y, CELL * 2.3, s.damage * 30, t.owner, true);
        for (const q of this.enemies)
          if (dist(e, q) < CELL * 2.3) this.slowEnemy(q, 0.3, 4);
      }
      this.emit("ability", {
        x: t.x,
        y: t.y,
        kind: t.kind,
        name: def.ability,
        owner: t.owner,
      });
      return { ok: true };
    }
    bossAttack(e) {
      if (e.burrowUntil > this.time) {
        e.attackWarnUntil = 0;
        e.attackTargets = [];
        e.attackAt = Math.max(e.attackAt || 0, this.time + 1.5);
        return;
      }
      e.attackAt ??= this.time + 5;
      if (e.attackWarnUntil && e.attackWarnUntil <= this.time) {
        const targets = (e.attackTargets || [])
          .map((id) => this.towers.find((t) => t.id === id))
          .filter(Boolean);
        for (const [i, t] of targets.entries()) {
          if (this.bossShots.length >= 64) break;
          const form =
            [
              "plasma",
              "shell",
              "arc",
              "crystal",
              "shell",
              "frost",
              "quake",
              "fire",
            ][e.bossType] || "shell";
          this.bossShots.push({
            id: ++this.serial,
            boss: e.id,
            form,
            color: e.look?.accent || BOSSES[e.bossType]?.color || "#e4ae82",
            fromX: e.x,
            fromY: e.y,
            toX: t.x,
            toY: t.y,
            born: this.time + i * 0.1,
            at: this.time + 0.65 + i * 0.1,
            r: CELL * (form === "shell" || form === "quake" ? 0.85 : 0.55),
          });
          e.attackAngle = Math.atan2(t.y - e.y, t.x - e.x);
        }
        if (targets.length) {
          e.lastShotAt = this.time;
          this.emit("bossfire", {
            x: e.x,
            y: e.y,
            color: BOSSES[e.bossType]?.color,
            angle: e.attackAngle,
          });
        }
        e.attackWarnUntil = 0;
        e.attackTargets = [];
      }
      if (!e.attackWarnUntil && e.attackAt <= this.time) {
        const targets = this.towers
          .filter((t) => !this.protected(t) && dist(e, t) < CELL * 6)
          .sort((a, b) => dist(a, e) - dist(b, e))
          .slice(0, e.phase === 2 ? 2 : 1);
        e.attackAt =
          this.time + (targets.length ? (e.phase === 2 ? 11 : 14) : 2);
        if (targets.length) {
          e.attackWarnUntil = this.time + 1.1;
          e.attackTargets = targets.map((t) => t.id);
          e.attackAngle = Math.atan2(targets[0].y - e.y, targets[0].x - e.x);
        }
      }
    }
    updateBossShots() {
      for (const s of this.bossShots)
        if (s.at <= this.time && !s.done) {
          for (const t of this.towers)
            if (dist(t, { x: s.toX, y: s.toY }) < s.r && !this.protected(t)) {
              if (s.form === "frost" || s.form === "crystal")
                t.chilledUntil = Math.max(t.chilledUntil || 0, this.time + 3);
              else if (s.form === "fire")
                t.scorchedUntil = Math.max(t.scorchedUntil || 0, this.time + 3);
              else
                t.stunUntil = Math.max(
                  t.stunUntil,
                  this.time + (s.form === "arc" ? 0.2 : 0.3),
                );
            }
          this.emit("bossimpact", {
            x: s.toX,
            y: s.toY,
            r: s.r,
            color: s.color,
            form: s.form,
          });
          s.done = true;
        }
      this.bossShots = this.bossShots.filter((s) => !s.done);
    }
    updateBoss(e) {
      if (e.silencedUntil > this.time) {
        e.skillWarnUntil = 0;
        e.skillTargets = [];
        e.attackWarnUntil = 0;
        e.attackTargets = [];
        e.attackAt = this.time + 3;
        return;
      }
      this.bossAttack(e);
      e.skillAt ??= this.time + 7;
      if (e.skillWarnUntil && e.skillWarnUntil <= this.time) {
        const d = BOSSES[e.bossType] || BOSSES[0],
          near = this.enemies.filter(
            (q) => q !== e && !q.dead && dist(q, e) < CELL * 3.6,
          ),
          targets = (e.skillTargets || [])
            .map((id) => this.towers.find((t) => t.id === id))
            .filter(Boolean);
        if (e.bossType === 0) {
          for (const q of near) {
            q.shield = Math.max(q.shield, q.maxHp * 0.3);
            q.maxShield = Math.max(q.maxShield || 0, q.shield);
          }
        } else if (e.bossType === 1) {
          for (const t of this.towers)
            if (
              dist(t, e) <
                (e.skillRadius || CELL * (e.phase === 2 ? 4 : 3.2)) &&
              !this.protected(t)
            )
              t.stunUntil = Math.max(t.stunUntil, this.time + 0.65);
        } else if (e.bossType === 2 || e.bossType === 3) {
          for (let i = 0; i < (e.phase === 2 ? 4 : 2); i++)
            if (
              this.spawn(
                e.bossType === 2 ? "air" : "shard",
                e.lane,
                Math.max(0, e.progress - CELL * 1.8 - i * CELL * 0.85),
                false,
              )
            )
              this.waveTotal++;
        } else if (e.bossType === 4) {
          e.shield = Math.max(
            e.shield,
            e.maxHp * (e.phase === 2 ? 0.055 : 0.035),
          );
          e.maxShield = Math.max(e.maxShield, e.shield);
          for (const q of near) q.armor = Math.min(0.6, q.armor + 0.05);
        } else if (e.bossType === 5) {
          for (const t of this.towers)
            if (
              dist(t, e) < (e.skillRadius || CELL * (e.phase === 2 ? 5 : 4)) &&
              !this.protected(t)
            )
              t.chilledUntil = this.time + 5;
        } else if (e.bossType === 6) {
          e.burrowUntil = this.time + (e.phase === 2 ? 3 : 2);
        } else if (e.bossType === 7) {
          for (const t of targets)
            this.bossHazards.push({
              x: t.x,
              y: t.y,
              r: CELL * 1.1,
              until: this.time + 4,
              boss: e.id,
              color: d.color,
            });
          this.bossHazards = this.bossHazards.slice(-12);
        }
        this.emit("bossstrike", {
          x: e.x,
          y: e.y,
          r: CELL * 3,
          color: d.color,
          form: e.bossType,
        });
        e.skillWarnUntil = 0;
        e.skillTargets = [];
      }
      if (!e.skillWarnUntil && e.skillAt <= this.time) {
        e.skillAt = this.time + (e.phase === 2 ? 23 : 28);
        e.skillWarnUntil = this.time + 1.3;
        e.skillRadius =
          CELL *
          (e.bossType === 1
            ? e.phase === 2
              ? 4
              : 3.2
            : e.bossType === 5
              ? e.phase === 2
                ? 5
                : 4
              : 2);
        e.skillTargets = (e.bossType === 7 ? this.towers : [])
          .filter((t) => dist(t, e) < CELL * 6 && !this.protected(t))
          .sort((a, b) => dist(a, e) - dist(b, e))
          .slice(0, e.phase === 2 ? 4 : 2)
          .map((t) => t.id);
        this.emit("bosswarn", {
          x: e.x,
          y: e.y,
          r: CELL * 3,
          color: e.look?.accent || BOSSES[e.bossType]?.color || "#dcc195",
        });
      }
    }
    updateEnemy(e, dt) {
      if (
        this.baseUpgrades.frostline &&
        this.arena.paths[e.lane].total - e.progress < CELL * 3
      )
        this.slowEnemy(e, 0.65, 0.15);
      e.px = e.x;
      e.py = e.y;
      e.previousAngle = e.angle;
      if (e.burnUntil > this.time) this.hit(e, e.burn * dt, e.burnOwner);
      if (e.dead) return;
      if (e.kind === "boss" && e.hp < e.maxHp * 0.5 && e.phase === 1) {
        e.phase = 2;
        e.speed *= 1.18;
        e.shield = e.maxHp * 0.08;
        e.maxShield = e.shield;
        this.emit("bossphase", { x: e.x, y: e.y, name: e.name });
        if (e.bossType === 3 || e.bossType === 2)
          for (let i = 0; i < 3; i++)
            if (
              this.spawn(
                e.bossType === 2 ? "air" : "shard",
                e.lane,
                Math.max(0, e.progress - CELL * 1.8 - i * CELL * 0.85),
                false,
              )
            )
              this.waveTotal++;
      }
      if (e.warnUntil && e.warnUntil <= this.time) {
        for (const id of e.jamTargets) {
          const t = this.towers.find((t) => t.id === id);
          if (t)
            if (!this.protected(t))
              t.stunUntil = Math.max(
                t.stunUntil,
                this.time + (e.kind === "boss" ? 0.65 : 1.6),
              );
        }
        e.warnUntil = 0;
        e.jamTargets = [];
        this.emit("jam", { x: e.x, y: e.y });
      }
      if (e.poisonUntil > this.time)
        this.hit(e, e.poison * dt, e.poisonOwner, true);
      if (e.dead) return;
      if (this.updateCurioEnemy(e, dt)) return;
      if (
        e.underworldHoldUntil > this.time ||
        e.krakenHoldUntil > this.time ||
        e.hydraHeldUntil > this.time
      )
        return;
      if (e.timeRewindUntil > this.time) {
        e.progress = Math.max(0, e.progress - (e.rewindSpeed || 70) * dt);
        const p = position(this.arena, e.lane, e.progress);
        e.x = p.x;
        e.y = p.y;
        e.angle = p.angle + Math.PI;
        return;
      }
      if (e.stunUntil > this.time) return;
      this.updateEnemyTraits(e, dt);
      if (e.kind === "boss") this.updateBoss(e);
      if (
        (e.kind === "sapper" || e.kind === "bomber" || e.kind === "boss") &&
        e.jamAt <= this.time &&
        !(e.silencedUntil > this.time)
      ) {
        e.jamAt = this.time + (e.kind === "boss" ? 20 : 8);
        const nearby = this.towers
          .filter(
            (t) =>
              dist(t, e) < CELL * (e.kind === "boss" ? 4 : 2.8) &&
              t.kind !== "farm" &&
              !this.protected(t),
          )
          .sort((a, b) => dist(a, e) - dist(b, e))
          .slice(0, 1);
        if (nearby.length) {
          e.jamTargets = nearby.map((t) => t.id);
          e.warnUntil = this.time + 0.8;
        }
      }
      if (
        e.kind === "healer" &&
        e.healAt <= this.time &&
        !(e.silencedUntil > this.time)
      ) {
        e.healAt = this.time + 1.5;
        for (const q of this.enemies)
          if (q !== e && !q.dead && dist(q, e) < CELL * 2.1)
            q.hp = Math.min(q.maxHp, q.hp + q.maxHp * 0.035);
        this.emit("heal", { x: e.x, y: e.y, r: CELL * 2.1 });
      }
      if (e.kind === "burrower" && !(e.burrowAt > this.time)) {
        e.burrowUntil = this.time + 2;
        e.burrowAt = this.time + 10;
      }
      if (e.kind === "bastion" && e.guardRegenAt <= this.time) {
        e.guardRegenAt = this.time + 6;
        if (this.time - e.hitAt > 2)
          e.shield = Math.min(e.maxShield, e.shield + e.maxShield * 0.5);
      }
      if (e.kind === "aegis" && e.auraAt <= this.time) {
        e.auraAt = this.time + 0.6;
        for (const q of this.enemies)
          if (q !== e && !q.dead && dist(q, e) < CELL * 2)
            q.guardUntil = this.time + 0.75;
      }
      e.courierBoost =
        e.kind === "courier" &&
        !this.enemies.some(
          (q) =>
            q !== e &&
            !q.dead &&
            q.lane === e.lane &&
            Math.abs(q.progress - e.progress) < CELL * 2,
        );
      const slow =
        (e.royalBlockedUntil > this.time ? 0 : 1) *
        (e.courierBoost ? 1.4 : 1) *
        (e.rallyUntil > this.time ? 1.2 : 1) *
        (e.slowUntil > this.time ? e.slow : 1) *
        (e.burrowUntil > this.time ? 1.55 : 1);
      const push = Math.min(e.wreckPushLeft || 0, 80 * dt);
      if (push > 0) e.wreckPushLeft -= push;
      const previousProgress = e.progress;
      let next = Math.max(0, e.progress + e.speed * slow * dt - push);
      e.flowVelocity = (next - previousProgress) / Math.max(DT / 2, dt);
      e.flowAt = this.time;
      e.progress = next;
      const path = this.arena.paths[e.lane];
      if (e.progress >= path.total) {
        e.dead = true;
        e.escaped = true;
        this.leaks++;
        this.waveResolved++;
        const damage = this.baseDamage(e);
        this.baseHp = Math.max(0, this.baseHp - damage);
        this.emit("leak", { damage });
        return;
      }
      const p = position(this.arena, e.lane, e.progress);
      e.x = p.x;
      e.y = p.y;
      e.angle = p.angle;
    }
    income(t) {
      const d = DEF[t.kind];
      if (t.kind === "farm")
        return (
          Math.round(55 * Math.pow(1.75, t.level - 1)) *
          CASH_MULTIPLIER *
          this.cashBonus()
        );
      if (d.family !== "industry" || d.trait === "bounty") return 0;
      let amount = d.price * 0.19 * LEVELS[t.level].damage;
      if (d.trait === "interest")
        amount = Math.min(
          amount * 2,
          this.balance(t.owner) * 0.055 + amount * 0.45,
        );
      if (d.trait === "mint") amount *= 1 + Math.min(1, this.wave * 0.035);
      return (
        Math.round(amount * (t.dividend ? 2 : 1)) *
        CASH_MULTIPLIER *
        this.cashBonus()
      );
    }
    finishWave() {
      if (this.randomized && this.wave > 0 && this.wave % 5 === 0)
        this.refreshBaseOffers(true);
      if (this.baseUpgrades.medbay)
        this.baseHp = Math.min(this.baseMax, this.baseHp + 5);
      this.airstrikes = [];
      this.droneOrders = [];
      this.railOrders = [];
      this.railTrains = [];
      for (const t of this.towers) {
        t.queen = null;
        t.magnetToss = null;
        if (FUN.ids.includes(t.kind)) {
          t.funWindup = null;
          t.funPops = [];
        }
        t.streaming = false;
        t.swingAt = 0;
        t.reapCutAt = 0;
        t.snipeLock = null;
        t.mirrorBeam = null;
        if (CURIO.ids.includes(t.kind)) this.clearCurio(t);
        if (ODD.ids.includes(t.kind)) this.clearOddity(t);
        if (RELICS.ids.includes(t.kind)) this.clearRelic(t);
        if (WORKSHOP.ids.includes(t.kind)) this.clearWorkshop(t);
        if (COLLECTION.ids.includes(t.kind)) this.clearCollection(t);
        if (ODDWORKS.ids.includes(t.kind)) t.oddworkCasts = [];
        if (t.hydraFeed?.until > this.time) {
          t.hydraFeed.ended = true;
          this.endHydraFeed(t);
        }
        t.boxerStrike = null;
        t.flurryLeft = 0;
        t.waterStrike = null;
        t.waterSpraying = false;
        if (t.kraken) {
          t.kraken.until = Math.min(t.kraken.until, this.time + 0.8);
          t.kraken.grabs = [];
        }
      }
      const bonus =
        Math.round((85 + this.wave * 9) * MODES[this.mode].income) *
        CASH_MULTIPLIER *
        this.cashBonus();
      for (const p of this.players) this.addCash(bonus, p.id, false, false);
      let income = 0;
      for (const t of this.towers) {
        const amount = this.income(t);
        if (amount) {
          this.addCash(amount, t.owner, false, false);
          income += amount;
          t.dividend = false;
          this.emit("cash", { x: t.x, y: t.y, value: amount });
        }
        if (DEF[t.kind].trait === "cleanse")
          this.baseHp = Math.min(
            this.baseMax,
            this.baseHp + t.level * t.level * 0.5,
          );
      }
      const coins = Math.round(
        (20 + Math.floor(this.wave / 2) + (this.wave % 5 === 0 ? 40 : 0)) *
          MODES[this.mode].income,
      );
      this.coinsEarned += coins;
      this.emit("clear", { wave: this.wave, coins, income, bonus });
      this.phase =
        this.wave >= this.waveLimit() && !this.endless ? "won" : "build";
      this.prepUntil = this.time + (this.mode === "rush" ? 10 : 18);
      this.shots = [];
      this.devices = this.devices.filter(
        (p) => p.form === "patrol" || p.form === "animal",
      );
      this.fields = [];
      this.bossHazards = [];
      this.bossShots = [];
      if (this.wave % 5 === 0)
        this.baseHp = Math.min(this.baseMax, this.baseHp + 8);
    }
    continueEndless() {
      if (this.phase !== "won") return false;
      this.endless = true;
      this.phase = "build";
      return true;
    }
    step(dt = DT) {
      dt = clamp(dt, 0, 0.05);
      if (["over", "won"].includes(this.phase) || this.evolutionScene) return;
      this.time += dt;
      this.updateNecroDomain(dt);
      for (const t of this.towers)
        if (t.fortunes?.length) this.updateFortunes(t);
      if (this.phase === "build")
        for (const hole of this.drilledGround) {
          hole.start += dt;
          hole.until += dt;
        }
      this.electrocutions = this.electrocutions.filter(
        (e) => e.until > this.time,
      );
      this.mimicFades = this.mimicFades.filter((e) => e.until > this.time);
      this.drilledGround = this.drilledGround.filter(
        (p) => p.until > this.time,
      );
      for (const t of this.towers) {
        if (t.kraken && t.kraken.until <= this.time) t.kraken = null;
        if (t.tridentFlight && t.tridentFlight.until <= this.time) {
          t.tridentFlight = null;
          t.tridentRecoverAt = 0;
        }
        if (t.kind === "cannon") {
          const shot = this.shots.findLast(
            (s) =>
              s.owner === t.owner &&
              (s.sourceId === t.id || (s.fromX === t.x && s.fromY === t.y)) &&
              s.born <= this.time &&
              s.at > this.time,
          );
          if (shot) t.angle = Math.atan2(shot.toY - t.y, shot.toX - t.x);
        }
        if (t.kind === "drone") this.updateDrone(t);
        if (t.kind === "driller") this.updateDriller(t);
        if (t.kind === "reaper" && this.phase === "playing")
          this.updateReaper(t);
      }
      for (const p of this.players) {
        p.px = p.x;
        p.py = p.y;
        p.x += ((p.c + 0.5) * CELL - p.x) * (1 - Math.exp(-22 * dt));
        p.y += ((p.r + 0.5) * CELL - p.y) * (1 - Math.exp(-22 * dt));
      }
      if (this.phase === "build") {
        for (const t of this.towers)
          if (
            t.kind === "photocopier" &&
            t.inkRefillUntil &&
            t.inkRefillUntil <= this.time
          ) {
            t.ink = this.inkCapacity(t);
            t.inkRefillUntil = 0;
          }
        for (const t of this.towers)
          if (t.kind === "mirror")
            t.mirrorHeat = Math.max(0, (t.mirrorHeat || 0) - dt);
        this.updateBaseSaws(dt);
        this.updateDevices(dt);
        this.chasms = this.chasms.filter((c) => c.until > this.time);
        this.bearTraps = this.bearTraps.filter((t) => t.until > this.time);
        if (
          this.auto &&
          this.wave > 0 &&
          this.time >= this.prepUntil &&
          this.canStart()
        )
          this.startWave();
        return;
      }
      this.elapsed += dt;
      this.updateAirstrikes(dt);
      if (
        this.queue.length &&
        this.time >= this.nextSpawn &&
        this.enemies.filter((e) => !e.dead).length < 48
      ) {
        const kind = this.queue[0],
          lane = (this.serial + this.wave) % this.arena.paths.length;
        if (this.entryClear(kind, lane)) {
          this.queue.shift();
          this.spawn(kind, lane);
          this.waveSpawns = (this.waveSpawns || 0) + 1;
          this.nextSpawn =
            this.time +
            (kind === "boss"
              ? 2.5
              : this.waveSpawns % 6 === 0
                ? 2.4
                : Math.max(0.7, 1.05 - this.wave * 0.008)) *
              MODES[this.mode].spawn *
              endlessThreat(this.wave, this.mode, this.endless).spawn;
        } else this.nextSpawn = this.time + 0.12;
      }
      for (const e of [...this.enemies].sort((a, b) => b.progress - a.progress))
        if (!e.dead) this.updateEnemy(e, dt);
      this.updateChasms(dt);
      this.updateBaseSaws(dt);
      this.updateBearTraps();
      this.updateRailTunnels(dt);
      for (const t of this.towers) {
        this.updateProgression(t, dt);
        if (t.kind === "magician") this.updateMagician(t);
        if (t.kind === "sniper") this.updateSniper(t);
        if (t.kind === "flame") this.updateFlamethrower(t, dt);
        if (t.kind === "mirror") this.updateMirror(t, dt);
        if (t.kind === "hydra") this.updateHydra(t, dt);
        if (CURIO.ids.includes(t.kind)) this.updateCurio(t, dt);
        if (ODD.ids.includes(t.kind)) this.updateOddity(t, dt);
        if (RELICS.ids.includes(t.kind)) this.updateRelic(t, dt);
        if (WORKSHOP.ids.includes(t.kind)) this.updateWorkshop(t, dt);
        if (COLLECTION.ids.includes(t.kind)) this.updateCollection(t, dt);
        if (ODDWORKS.ids.includes(t.kind)) this.updateOddworks(t, dt);
        if (FUN.ids.includes(t.kind)) this.updateFun(t);
        if (t.kind === "boxer") this.updateBoxer(t);
        if (t.mimic) {
          this.updateMimic(t);
          if (!this.towers.includes(t)) continue;
        }

        if (t.kind === "ranger" && t.stunUntil <= this.time)
          this.updateRanger(t);
        if (DEF[t.kind].trait === "clock" && t.stunUntil <= this.time)
          this.updateClock(t);
      }
      for (const t of this.towers)
        if (
          t.kind !== "flame" &&
          !DEF[t.kind].passive &&
          !t.mirrorPanel &&
          t.stunUntil <= this.time &&
          t.fireAt <= this.time &&
          this.shots.length < 650
        )
          this.fire(t);
      for (const s of this.shots) {
        if (this.time < s.born) continue;
        if (s.piercingBolt) {
          this.updateBolt(s);
          continue;
        }
        if (
          s.target &&
          (!s.lob || s.splashTrack) &&
          !s.piercingBolt &&
          !["cannon", "mortar"].includes(s.kind)
        ) {
          const target = this.enemies.find((e) => e.id === s.target && !e.dead);
          if (target) {
            s.toX = target.x;
            s.toY = target.y;
          }
        }
        if (s.at <= this.time) {
          if (s.kind === "special") {
            const t = {
              kind: s.sourceKind,
              owner: s.owner,
              level: s.level,
              fired: s.fired,
              x: s.fromX,
              y: s.fromY,
            };
            const stats = {
              damage: s.damage,
              pierce: s.pierce,
              slow: s.slow,
              air: s.air,
            };
            const victims = s.splash
              ? this.enemies.filter(
                  (e) =>
                    !e.dead &&
                    (!e.air || s.air) &&
                    Math.hypot(e.x - s.toX, e.y - s.toY) < s.splash,
                )
              : this.enemies.filter((e) => e.id === s.target && !e.dead);
            for (const e of victims) {
              this.applyTrait(t, e, stats);
              if (s.clockRewind) this.rewind(e, s.clockRewind);
              if (s.element && s.element !== "arcane") {
                e.magicStatuses ||= {};
                e.magicStatuses[s.element] =
                  this.time +
                  ({ fire: 4, poison: 6, lightning: 1, frost: 3 }[s.element] ||
                    1);
              }
              if (s.element === "fire") {
                e.burn = Math.max(e.burn || 0, s.damage * 0.4);
                e.burnUntil = this.time + 4;
                e.burnOwner = s.owner;
              }
              if (s.element === "poison") {
                e.poison = Math.max(e.poison || 0, s.damage * 0.3);
                e.poisonUntil = this.time + 6;
                e.poisonOwner = s.owner;
              }
              if (s.element === "frost") {
                this.slowEnemy(e, 0.4, 3);
                e.stunUntil = Math.max(
                  e.stunUntil,
                  this.time + (e.kind === "boss" ? 0.15 : 0.5),
                );
              }
              if (s.element === "lightning") {
                e.stunUntil = Math.max(
                  e.stunUntil,
                  this.time + (e.kind === "boss" ? 0.12 : 0.35),
                );
                for (const q of this.enemies
                  .filter(
                    (q) =>
                      q !== e &&
                      this.visibleTo(q, { ...stats, hidden: true }) &&
                      dist(q, e) < CELL * 1.7,
                  )
                  .slice(0, 3)) {
                  this.hit(q, s.damage * 0.5, s.owner, s.pierce);
                  this.emit("arc", {
                    x: e.x,
                    y: e.y,
                    x2: q.x,
                    y2: q.y,
                    color: "#8fdfff",
                  });
                }
              }
            }
            if (s.burnPatch)
              this.specialField(t, { x: s.toX, y: s.toY }, stats, {
                form: "cinder",
                r: s.splash,
                damage: s.damage * 0.45,
                until: this.time + (s.level >= 6 ? 5 : s.level >= 3 ? 3 : 2),
              });

            if (!s.splash)
              this.emit("impact", {
                x: s.toX,
                y: s.toY,
                color: s.color,
                family: s.family || s.kind,
                element: s.element,
                angle: Math.atan2(s.toY - s.fromY, s.toX - s.fromX),
              });
            if (s.splash)
              this.emit("blast", {
                x: s.toX,
                y: s.toY,
                r: s.splash,
                color: s.color,
                element: s.element,
              });
          } else if (s.kind === "cannon" || s.kind === "mortar")
            this.blast(s.toX, s.toY, s.splash, s.damage, s.owner, s.air);
          else {
            const target = this.enemies.find(
              (e) => e.id === s.target && !e.dead,
            );
            if (target) {
              this.hit(target, s.damage, s.owner, s.pierce);
              this.emit("impact", {
                x: target.x,
                y: target.y,
                color: DEF[s.kind]?.color || "#eed39b",
                family: s.kind,
              });
              if (s.kind === "freezer") {
                this.tryIceCube(target, s.level, s.iceRoll);
                this.slowEnemy(target, s.slow, 1.8);
                if (s.level >= 3)
                  for (const q of this.enemies)
                    if (!q.dead && dist(target, q) < CELL * 0.9)
                      this.slowEnemy(q, s.slow, 1.8);
                this.emit("ice", { x: target.x, y: target.y });
              }
            }
          }
          s.done = true;
        }
      }
      this.shots = this.shots.filter((s) => !s.done);
      for (const field of this.fields) {
        if (field.until <= this.time) continue;
        const victims = this.enemies.filter(
          (e) => !e.dead && (!e.air || field.air) && dist(e, field) < field.r,
        );
        if (field.mine && victims.length) {
          const t = {
            kind: field.sourceKind,
            owner: field.owner,
            level: field.level,
            fired: 4,
          };
          for (const e of victims)
            this.applyTrait(t, e, {
              damage: field.triggerDamage,
              air: field.air,
              slow: 0.4,
            });
          this.emit("blast", {
            x: field.x,
            y: field.y,
            r: field.r * 1.5,
            color: field.color,
          });
          field.until = this.time;
          continue;
        }
        for (const e of victims) {
          if (field.damage) this.hit(e, field.damage * dt, field.owner);
          if (field.slow) this.slowEnemy(e, field.slow, 0.3);
        }
        if (field.pulseAt && field.pulseAt <= this.time) {
          for (const e of victims)
            this.hit(e, field.pulseDamage, field.owner, true);
          this.emit("pulse", {
            x: field.x,
            y: field.y,
            r: field.r,
            color: field.color,
            form: field.form,
          });
          field.pulseAt = 0;
        }
      }
      this.fields = this.fields.filter((f) => f.until > this.time).slice(-36);
      this.updateDevices(dt);
      this.updateBossShots();
      this.bossHazards = this.bossHazards.filter((h) => h.until > this.time);
      for (const h of this.bossHazards)
        for (const t of this.towers)
          if (dist(h, t) < h.r && !this.protected(t))
            t.scorchedUntil = this.time + 0.3;
      this.enemies = this.enemies.filter((e) => !e.dead);
      this.refreshMirrorVisuals();
      if (this.baseHp <= 0) {
        this.phase = "over";
        this.emit("over");
        return;
      }
      if (!this.queue.length && !this.enemies.length) this.finishWave();
    }
    serialize() {
      const data = {};
      for (const key of Object.keys(this))
        if (key !== "events" && !key.startsWith("_")) data[key] = this[key];
      return { version: 3, data };
    }
    static restore(save) {
      const raw = save?.version === 3 && save.data;
      const hasRetired =
        raw &&
        [
          raw.players,
          raw.towers,
          raw.shots,
          raw.fields,
          raw.devices,
          raw.mimicFades,
        ].some(
          (list) =>
            Array.isArray(list) &&
            list.some(
              (item) =>
                item &&
                (Object.hasOwn(RETIRED_TOWERS, item.kind) ||
                  Object.hasOwn(RETIRED_TOWERS, item.sourceKind) ||
                  (Array.isArray(item.loadout) &&
                    item.loadout.some((k) =>
                      Object.hasOwn(RETIRED_TOWERS, k),
                    ))),
            ),
        );
      const d = hasRetired
        ? {
            ...raw,
            players: Array.isArray(raw.players)
              ? raw.players.map((p) => ({
                  ...p,
                  loadout: normalizeLoadout(p.loadout),
                }))
              : raw.players,
            ...Object.fromEntries(
              ["towers", "shots", "fields", "devices", "mimicFades"]
                .filter((k) => Array.isArray(raw[k]))
                .map((k) => [
                  k,
                  raw[k]
                    .filter(
                      (t) =>
                        ![
                          ...PROGRESSION.removed,
                          "glassblower",
                          "dreamcatcher",
                          "mantis",
                          "gearspider",
                          "geode-heart",
                          "ferrofluid",
                          "gatling",
                          "firework-stand",
                          "flare-lantern",
                          "harpoon-winch",
                          "storm-umbrella",
                          "switchboard",
                          "bonsai",
                          "pufferfish",
                          "juggler",
                          "kite-keeper",
                          "scarecrow",
                          "bonewright",
                          "survey-saucer",
                        ].includes(t.kind) &&
                        ![
                          ...PROGRESSION.removed,
                          "glassblower",
                          "dreamcatcher",
                          "mantis",
                          "gearspider",
                          "geode-heart",
                          "ferrofluid",
                          "gatling",
                          "firework-stand",
                          "flare-lantern",
                          "harpoon-winch",
                          "storm-umbrella",
                          "switchboard",
                          "bonsai",
                          "pufferfish",
                          "juggler",
                          "kite-keeper",
                          "scarecrow",
                          "bonewright",
                          "survey-saucer",
                        ].includes(t.sourceKind),
                    )
                    .map((t) => ({
                      ...t,
                      kind: resolveTower(t.kind),
                      ...(t.sourceKind
                        ? { sourceKind: resolveTower(t.sourceKind) }
                        : {}),
                    })),
                ]),
            ),
          }
        : raw;
      if (
        !d ||
        d.mode === "enemy" ||
        !CAMPAIGN.validSave(d) ||
        !ORDNANCE.validSave(d) ||
        (d.evolutionEquipped !== undefined &&
          (!Array.isArray(d.evolutionEquipped) ||
            d.evolutionEquipped.length !== 2 ||
            !d.evolutionEquipped.every((v) => typeof v === "boolean"))) ||
        !NECRO.validSave(d) ||
        !FINALE.validSave(d) ||
        !AFTERMATH.validSave(d) ||
        (d.evolutionScene &&
          (!Number.isFinite(d.evolutionScene.remaining) ||
            d.evolutionScene.remaining < 0 ||
            d.evolutionScene.remaining > 7 ||
            typeof d.evolutionScene.towerId !== "string")) ||
        (d.randomized !== undefined && typeof d.randomized !== "boolean") ||
        (d.baseOffers !== undefined &&
          (!Array.isArray(d.baseOffers) ||
            d.baseOffers.length > 2 ||
            !d.baseOffers.every((k) => EXPEDITION.upgrades[k]))) ||
        (d.draftRolls !== undefined &&
          (!Array.isArray(d.draftRolls) ||
            d.draftRolls.length !== 2 ||
            !d.draftRolls.every((n) => n === 0 || n === 1))) ||
        !WORKSHOP.validRailState(d) ||
        !Number.isInteger(d.map) ||
        d.map < 0 ||
        d.map >= MAPS.length ||
        !["build", "playing", "won", "over"].includes(d.phase) ||
        !Array.isArray(d.players) ||
        ![1, 2].includes(d.players.length) ||
        !Array.isArray(d.towers) ||
        d.towers.length > 36 ||
        !d.towers.every(
          (t) =>
            DEF[t.kind] &&
            Number.isFinite(t.x) &&
            Number.isFinite(t.y) &&
            t.level >= 1 &&
            t.level <= (DEF[t.kind].maxLevel || 6) &&
            SPECIALISTS.validState(t) &&
            HYDRA.validState(t) &&
            CURIO.validState(t) &&
            ODD.validState(t) &&
            RELICS.validState(t) &&
            WORKSHOP.validState(t) &&
            COLLECTION.validState(t) &&
            ODDWORKS.validState(t) &&
            FUN.validState(t) &&
            PROGRESSION.validState(t) &&
            NECRO.validTower(t) &&
            FINALE.validTower(t) &&
            SPECTACLE.validTower(t) &&
            AFTERMATH.validTower(t) &&
            (!t.mirrorBeam ||
              (Array.isArray(t.mirrorBeam.nodes) &&
                t.mirrorBeam.nodes.length <= 23 &&
                t.mirrorBeam.nodes.every((id) => typeof id === "string") &&
                ["start", "hitAt", "until", "pulseAt", "damage"].every((key) =>
                  Number.isFinite(t.mirrorBeam[key]),
                ) &&
                t.mirrorBeam.damage >= 0 &&
                t.mirrorBeam.hitAt >= t.mirrorBeam.start &&
                t.mirrorBeam.until > t.mirrorBeam.hitAt)),
        ) ||
        !Array.isArray(d.enemies) ||
        d.enemies.length > 125 ||
        (d.baseUpgrades !== undefined &&
          (!d.baseUpgrades ||
            typeof d.baseUpgrades.saw !== "boolean" ||
            typeof d.baseUpgrades.armor !== "boolean" ||
            !Number.isFinite(d.baseUpgrades.nextSawAt))) ||
        (d.baseSaws !== undefined &&
          (!Array.isArray(d.baseSaws) ||
            d.baseSaws.length > 8 ||
            !d.baseSaws.every(
              (s) =>
                s &&
                Number.isFinite(s.progress) &&
                Array.isArray(s.hitIds) &&
                s.hitIds.length <= 256,
            ))) ||
        !Array.isArray(d.shots) ||
        d.shots.length > 700 ||
        !Array.isArray(d.fields) ||
        (d.devices !== undefined &&
          (!Array.isArray(d.devices) || d.devices.length > 32)) ||
        (d.drilledGround !== undefined &&
          (!Array.isArray(d.drilledGround) ||
            d.drilledGround.length > 108 ||
            !d.drilledGround.every(
              (p) =>
                p &&
                Number.isInteger(p.c) &&
                Number.isInteger(p.r) &&
                Number.isFinite(p.start) &&
                Number.isFinite(p.until),
            ))) ||
        (d.droneOrders !== undefined &&
          (!Array.isArray(d.droneOrders) ||
            d.droneOrders.length > 2 ||
            !d.droneOrders.every(
              (o) =>
                o &&
                Number.isInteger(o.c) &&
                Number.isInteger(o.r) &&
                Number.isInteger(o.owner),
            ))) ||
        (d.airstrikes !== undefined &&
          (!Array.isArray(d.airstrikes) ||
            d.airstrikes.length > 2 ||
            !d.airstrikes.every(
              (a) =>
                a &&
                Number.isFinite(a.x) &&
                Number.isFinite(a.y) &&
                Number.isFinite(a.impactAt),
            ))) ||
        (d.chasms !== undefined &&
          (!Array.isArray(d.chasms) ||
            d.chasms.length > 12 ||
            !d.chasms.every(
              (c) =>
                c &&
                Number.isFinite(c.until) &&
                Array.isArray(c.grabs) &&
                c.grabs.length <= 12,
            ))) ||
        (d.bearTraps !== undefined &&
          (!Array.isArray(d.bearTraps) ||
            d.bearTraps.length > 64 ||
            !d.bearTraps.every(
              (t) =>
                t && Number.isFinite(t.until) && Number.isFinite(t.progress),
            ))) ||
        (d.electrocutions !== undefined &&
          (!Array.isArray(d.electrocutions) ||
            d.electrocutions.length > 125 ||
            !d.electrocutions.every(
              (e) =>
                e &&
                Number.isFinite(e.until) &&
                Number.isFinite(e.start) &&
                e.actor &&
                ENEMIES[e.actor.kind],
            ))) ||
        (d.mimicFades !== undefined &&
          (!Array.isArray(d.mimicFades) ||
            d.mimicFades.length > 16 ||
            !d.mimicFades.every(
              (e) => e && DEF[e.kind] && Number.isFinite(e.until),
            ))) ||
        !Array.isArray(d.queue) ||
        !Number.isFinite(d.time) ||
        !Number.isFinite(d.cash) ||
        !Number.isSafeInteger(d.wave) ||
        !d.players.every(
          (p) =>
            p &&
            Number.isFinite(p.cash) &&
            Number.isFinite(p.c) &&
            Number.isFinite(p.r) &&
            Array.isArray(p.loadout) &&
            p.loadout.length === 5 &&
            p.loadout.every((k) => DEF[k]),
        )
      )
        return null;
      const g = new Game({
        count: d.players.length,
        map: d.map,
        seed: d.seed,
        procedural: d.procedural,
        mode: d.mode,
        campaignMission: d.campaign?.mission || 0,
        layoutId: d.layoutId,
        speed: d.speed,
      });
      for (const key of Object.keys(g))
        if (key !== "events" && !key.startsWith("_") && Object.hasOwn(d, key))
          g[key] = d[key];
      g._draftInitialized = !!g.randomized;
      g.speed =
        Number.isInteger(g.speed) && g.speed >= 1 && g.speed <= 20
          ? g.speed
          : 1;
      for (const p of g.players) {
        if (p.firstPerson || Number.isFinite(p.fpX)) {
          p.x = p.px = (p.c + 0.5) * CELL;
          p.y = p.py = (p.r + 0.5) * CELL;
        }
        for (const field of [
          "firstPerson",
          "fpX",
          "fpY",
          "fpYaw",
          "fpPitch",
          "controlledTower",
        ])
          delete p[field];
      }
      for (const t of g.towers) {
        if (t.droneMission) {
          t.droneMissions = Array.from({ length: g.droneCount(t) }, () => ({
            ...t.droneMission,
          }));
          t.droneReady = Array(g.droneCount(t)).fill(t.droneMission.homeAt + 3);
          delete t.droneMission;
        }
        delete t.kraken;
        delete t.tridentFlight;
        delete t.tridentRecoverAt;
        delete t.waterStrike;
        delete t.waterSpraying;
        delete t.echoGate;
        delete t.echoRecords;
        delete t.echoScanAt;
        delete t.echoBurst;
        if (
          ["scout", "driller", "bubbleworks", "wrecking-ball"].includes(t.kind)
        )
          t.activeUntil = 0;
        if (t.kind === "wrecking-ball" && t.swing) {
          t.swing.full = false;
          t.swing.arc = 2.6;
          t.swing.settle = true;
        }
        delete t.dolls;
        if (t.kind === "tesla" && !t.dischargeAt) t.activeUntil = 0;
        delete t.manualTarget;
        delete t.manualFiringUntil;
      }
      if (d.routeRevision !== 2) {
        const oldMap = g.procedural
          ? oldGeneratedMap(g.map, g.seed, g.layoutId)
          : LEGACY_MAPS[g.map];
        const remap = (actor) => {
          if (!actor || !Number.isFinite(actor.progress)) return;
          const oldPath = oldMap.paths[actor.lane || 0] || oldMap.paths[0];
          actor.progress =
            clamp(actor.progress / oldPath.total, 0, 1) *
            g.arena.paths[0].total;
          actor.lane = 0;
          const at = position(g.arena, 0, actor.progress);
          actor.x = actor.px = at.x;
          actor.y = actor.py = at.y;
          actor.angle = at.angle;
        };
        for (const actor of [
          ...g.enemies,
          ...g.devices,
          ...g.bearTraps,
          ...g.chasms,
        ])
          remap(actor);
        for (const t of g.towers) {
          if (t.reapSite) remap(t.reapSite);
          if (t.magicHat) remap(t.magicHat);
          t.drillJourney = null;
          let c = Number.isInteger(t.c) ? t.c : Math.floor(t.x / CELL),
            r = Number.isInteger(t.r) ? t.r : Math.floor(t.y / CELL);
          const legal = (c, r) =>
            c >= 0 &&
            r >= 0 &&
            c < g.arena.cols &&
            r < g.arena.rows &&
            !g.arena.roads.has(c + "," + r) &&
            !water(g.arena, c, r) &&
            !g.towers.some((q) => q !== t && q.c === c && q.r === r);
          if (!legal(c, r)) {
            const sites = [];
            for (let y = 0; y < g.arena.rows; y++)
              for (let x = 0; x < g.arena.cols; x++)
                if (legal(x, y))
                  sites.push({ c: x, r: y, d: Math.hypot(x - c, y - r) });
            const site = sites.sort((a, b) => a.d - b.d)[0];
            if (site) {
              c = site.c;
              r = site.r;
            }
          }
          t.c = c;
          t.r = r;
          t.x = (c + 0.5) * CELL;
          t.y = (r + 0.5) * CELL;
        }
        g.routeRevision = 2;
      }
      if (d.balanceRevision !== 2) {
        for (const e of g.enemies) {
          if (e.kind === "boss") {
            e.hp *= 0.3;
            e.maxHp *= 0.3;
            e.shield = (e.shield || 0) * 0.3;
            e.maxShield = (e.maxShield || 0) * 0.3;
          }
          e.reward *= CASH_MULTIPLIER;
          e.speed =
            (40 + g.wave * 0.65) *
            ENEMIES[e.kind].speed *
            (g.difficulty === "veteran" ? 1.07 : 1) *
            MODES[g.mode].speed *
            1.1;
        }
        g.balanceRevision = 2;
      }
      if (d.towerBalanceRevision !== 1) {
        for (const t of g.towers) {
          if (t.kind === "driller" && Number.isFinite(t.drillMoveAt))
            t.drillMoveAt = g.time + Math.max(0, t.drillMoveAt - g.time) * 1.6;
        }
        for (const unit of g.devices)
          if (unit.sourceKind === "warden" && VEHICLES[unit.vehicle]) {
            const previous = unit.maxHp || VEHICLES[unit.vehicle].hp;
            const hp = reinforcementHp("warden", unit.vehicle);
            unit.hp = Math.min(hp, Math.max(0, (unit.hp / previous) * hp));
            unit.maxHp = hp;
          }
        for (const shot of g.shots)
          if (shot.kind === "drone") shot.damage *= 0.7;
        if (
          g.mode === "defense" &&
          g.phase === "won" &&
          g.wave < 30 &&
          !g.endless
        ) {
          g.phase = "build";
          g.prepUntil = g.time + 18;
        }
        g.towerBalanceRevision = 1;
      }
      if (d.courtRevision !== 1) {
        for (const t of g.towers) {
          if (t.kind === "driller" && Number.isFinite(t.drillMoveAt))
            t.drillMoveAt = g.time + clamp(t.drillMoveAt - g.time, 5, 10);
          if (t.kind === "cathedral-bell")
            for (const w of t.bellWaves || []) w.damage *= 130 / 1800;
          if (t.kind === "grandmaster") {
            t.chessCasts = [];
            t.chessEjections = [];
            t.chessSerial = 0;
          }
        }
        g.courtRevision = 1;
      }
      if (d.enemyHealthRevision !== 1) {
        for (const e of g.enemies)
          for (const key of ["hp", "maxHp", "shield", "maxShield"])
            if (Number.isFinite(e[key])) e[key] *= ENEMY_HEALTH_MULTIPLIER;
        g.enemyHealthRevision = 1;
      }
      if (d.mirrorRevision !== 2) {
        for (const t of g.towers)
          if (t.kind === "mirror") {
            t.mirrorBeam = null;
            delete t.mirrorDriver;
            t.mirrorLitUntil = 0;
            t.fireAt = Math.max(g.time, t.mirrorCoolUntil || 0);
          }
        g.mirrorRevision = 2;
      }
      if (d.threatRevision !== 1) {
        for (const e of g.enemies) {
          const scale =
            threatHealth(e.kind) * endlessThreat(g.wave, g.mode, g.endless).hp;
          for (const k of ["hp", "maxHp", "shield", "maxShield"])
            if (Number.isFinite(e[k])) e[k] = Math.min(1e12, e[k] * scale);
          e.speed *= endlessThreat(g.wave, g.mode, g.endless).speed;
        }
        g.threatRevision = 1;
      }
      if (!d.balance426Revision) {
        for (const owner of [0, 1]) {
          const mirrors = g.towers.filter(
            (t) => t.kind === "mirror" && t.owner === owner,
          );
          for (const t of mirrors.slice(5)) {
            if (g.shared) g.cash += t.spent || 0;
            else g.players[owner].cash += t.spent || 0;
            g.towers = g.towers.filter((q) => q.id !== t.id);
          }
        }
        for (const t of g.towers) {
          if (t.kind === "mirror") t.mirrorBeam = null;
          if (t.kind === "cathedral-bell") {
            t.bellWaves = [];
            t.bellBursts = [];
            t.grandPeal = null;
          }
          if (t.kind === "pressure-chef") {
            delete t.shellRoll;
            delete t.shellSnaps;
          }
          if (t.kind === "rail-marshal") {
            t.railCasts = [];
            t.fireAt = Math.min(t.fireAt, g.time + 0.5);
            if (t.level >= 4) t.abilityReady = g.time;
          }
        }
        g.devices = g.devices.filter((d) => d.vehicle !== "royal-guard");
        g.balance426Revision = 1;
      }
      g.railOrders = g.railOrders.filter(
        (o) =>
          o.c < g.arena.cols &&
          o.r < g.arena.rows &&
          g.towers.some(
            (t) =>
              t.id === o.sourceId &&
              t.kind === "rail-marshal" &&
              !t.railTunnelUsed &&
              g.canControl(o.owner, t),
          ),
      );
      g.railTunnels = g.railTunnels.filter(
        (o) =>
          o.c < g.arena.cols &&
          o.r < g.arena.rows &&
          g.towers.some(
            (t) =>
              t.id === o.sourceId &&
              t.kind === "rail-marshal" &&
              t.railTunnelUsed,
          ),
      );
      if (!d.balance427Revision) {
        for (const e of g.enemies) BIOMES.look(e, g.arena.theme);
        const removed = [
          "bonsai",
          "pufferfish",
          "juggler",
          "kite-keeper",
          "scarecrow",
          "bonewright",
          "survey-saucer",
        ];
        for (const t of raw.towers || [])
          if (removed.includes(t.kind) && Number.isFinite(t.spent))
            g.addCash(t.spent, t.owner, false, false);
        for (const o of g.railTunnels) {
          const wall = g.railDock(o.c, o.r);
          Object.assign(o, wall, {
            x: (wall.c + 0.5) * CELL,
            y: (wall.r + 0.5) * CELL,
          });
        }
        for (const o of g.railOrders) Object.assign(o, g.railDock(o.c, o.r));
        g.railTrains = [];
        g.balance427Revision = 1;
      }
      if (!d.release428Revision) {
        const removed = ["harpoon-winch", "storm-umbrella", "switchboard"];
        for (const t of raw.towers || [])
          if (removed.includes(t.kind) && Number.isFinite(t.spent))
            g.addCash(t.spent, t.owner, false, false);
        for (const e of g.enemies) {
          if (e.naturalAir) e.air = true;
          delete e.naturalAir;
          delete e.groundedUntil;
          delete e.harpoonRecovery;
        }
        g.release428Revision = 1;
      }
      if (!d.release430Revision) {
        const removed = ["gatling", "firework-stand", "flare-lantern"];
        for (const t of raw.towers || [])
          if (removed.includes(t.kind) && Number.isFinite(t.spent))
            g.addCash(t.spent, t.owner, false, false);
        g.release430Revision = 1;
      }
      if (!d.siege431Revision) {
        if (g.mode === "siege")
          for (const e of g.enemies)
            if (e.kind === "boss") {
              for (const key of ["hp", "maxHp", "shield", "maxShield"])
                if (Number.isFinite(e[key])) e[key] *= 0.9;
              e.speed *= 1.12;
            }
        g.siege431Revision = 1;
      }
      if (!d.release432Revision) {
        for (const t of raw.towers || [])
          if (PROGRESSION.removed.includes(t.kind) && Number.isFinite(t.spent))
            g.addCash(t.spent, t.owner, false, false);
        for (const t of g.towers) {
          if (t.kind === "mirror") {
            t.mirrorBeam = null;
            t.mirrorHeat = 0;
            t.mirrorCoolUntil = 0;
          }
          if (t.kind === "photocopier") t.ink = g.inkCapacity(t);
        }
        g.devices = g.devices.filter(
          (p) => !PROGRESSION.removed.includes(p.sourceKind),
        );
        g.bearTraps = g.bearTraps.filter((trap) => {
          const source = g.towers.find((t) => t.id === trap.sourceId);
          return (
            source &&
            Math.hypot(trap.x - source.x, trap.y - source.y) <=
              g.stats(source).range
          );
        });
        g.release432Revision = 1;
      }
      FINALE.migrate(g, raw);
      FINALE.migrate438(g, raw);
      AFTERMATH.migrate(g, raw);
      ORDNANCE.migrate(g, raw);
      if (!d.release433Revision) {
        for (const t of g.towers) {
          t.minionKills ??= 0;
          if (t.necromancer) {
            t.soulMultiplier = 1;
            t.soulCharge = null;
            t.domainCharging = false;
          }
        }
        g.release433Revision = 1;
      }
      // Apply balance changes to saves from earlier versions as well.
      for (const t of g.towers)
        if (t.kind === "magician" && Number.isFinite(t.deckAt))
          t.deckAt = Math.min(t.deckAt, g.time + 15);
      g.devices = g.devices.filter(
        (d) =>
          !(
            d.sourceKind === "magician" &&
            ["trooper", "sentry"].includes(d.vehicle)
          ),
      );
      for (const d of g.devices)
        if (d.sourceKind === "ranger" && VEHICLES[d.vehicle]) {
          d.maxHp = Math.min(
            d.maxHp || VEHICLES[d.vehicle].hp,
            VEHICLES[d.vehicle].hp,
          );
          d.hp = Math.min(d.hp, d.maxHp);
        }
      g.droneOrders = g.droneOrders.filter(
        (o, i, orders) =>
          o.owner >= 0 &&
          o.owner < g.count &&
          o.c >= 0 &&
          o.r >= 0 &&
          o.c < g.arena.cols &&
          o.r < g.arena.rows &&
          orders.findIndex((q) => q.owner === o.owner) === i &&
          g.towers.some(
            (t) =>
              t.id === o.sourceId &&
              t.kind === "drone" &&
              g.droneAvailable(t).length > 0 &&
              g.canControl(o.owner, t),
          ),
      );
      for (const o of g.droneOrders) {
        const t = g.towers.find((t) => t.id === o.sourceId),
          free = g.droneAvailable(t);
        o.indices = Array.isArray(o.indices)
          ? [...new Set(o.indices)].filter(
              (i) => Number.isInteger(i) && free.includes(i),
            )
          : [free[0]];
        if (!o.indices.length) o.indices = [free[0]];
        o.offset = o.offset || 0;
      }
      for (const e of g.enemies) {
        delete e.puppetUntil;
        delete e.puppetSource;
        delete e.puppetStart;
      }
      g.airstrikes.forEach((a) => {
        a.inputX = 0;
        a.inputY = 0;
      });
      g.events = [];
      return g;
    }
  }
  const api = {
    ENEMY_HEALTH_MULTIPLIER,
    threatHealth,
    endlessThreat,
    HIGH_TOWERS,
    highGround,
    highGroundPlan,
    CASH_MULTIPLIER,
    CELL,
    DT,
    MAPS,
    LEVELS,
    resolveTower,
    normalizeLoadout,
    VEHICLES,
    reinforcementHp,
    patrolVehicle,
    droneOffset,
    MODES,
    generateMap,
    MAP_VARIANTS,
    biomeLore: BIOMES.faction,
    chooseLayout,
    randomBattlefield,
    cameraLayout,
    enemyLook,
    sceneryPlan,
    BOSSES,
    bossFor,
    routeMarkers,
    TOWERS,
    DEF,
    STARTERS,
    ENEMIES,
    Game,
    clamp,
    dist,
    water,
    position,
    wavePlan,
    waveIntel,
    freshProfile,
  };
  SPECIALISTS.install(Game, api);
  HYDRA.install(Game, api);
  CURIO.install(Game, api);
  ODD.install(Game, api);
  RELICS.install(Game, api);
  MIRROR.install(Game, api);
  WORKSHOP.install(Game, api);
  ODDWORKS.install(Game, api);
  ENEMY_ROSTER.install(Game, api);
  EXPEDITION.install(Game, api);
  FUN.install(Game, api);
  COLLECTION.install(Game, api);
  PROGRESSION.install(Game, api);
  NECRO.install(Game, api);
  FINALE.install(Game, api);
  SPECTACLE.install(Game, api);
  AFTERMATH.install(Game, api);
  ORDNANCE.install(Game, api);
  CAMPAIGN.install(Game, api);

  root.GridDefense = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
