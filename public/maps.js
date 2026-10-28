import { random, collides } from "./shared.js";
export const MAPS = [
  {
    id: "dust",
    name: "Dust",
    tag: "Desert routes · long doors, mid, catwalk & B tunnels",
    sky: "#c5d6df",
    ground: "#b5a58b",
    wall: "#ceb790",
    accent: "#d8a658",
    fog: "#d3cebc",
  },
  {
    id: "district",
    name: "Old Quarter",
    tag: "Urban lanes · connected rooms, courtyards & tight corners",
    sky: "#c3ccd0",
    ground: "#827d72",
    wall: "#c9bda7",
    accent: "#d3ac73",
    fog: "#bfc4bf",
  },
  {
    id: "depot",
    name: "Freight Depot",
    tag: "Cargo yard · long lanes & breakable freight",
    sky: "#b4d3d7",
    ground: "#59777b",
    wall: "#b4bdad",
    accent: "#f3c474",
    fog: "#a8c5c9",
  },
  {
    id: "rooftops",
    name: "Rooftops",
    tag: "Rooftop terraces · ramps & vertical fights",
    sky: "#b8c4d9",
    ground: "#81848b",
    wall: "#bdc3ca",
    accent: "#f4a58b",
    fog: "#b3c5d6",
  },
  {
    id: "diner",
    name: "Desert Outpost",
    tag: "Desert crossroads · diner, buildings & cover",
    sky: "#e6c8aa",
    ground: "#c7ae88",
    wall: "#d1bb99",
    accent: "#8cd1cc",
    fog: "#d3bd9d",
  },
  {
    id: "moon",
    name: "Lunar Base",
    tag: "Lunar outpost · low gravity & jump pads",
    sky: "#192a43",
    ground: "#606c83",
    wall: "#7b91a8",
    accent: "#a9e2e0",
    fog: "#344660",
    gravity: 15,
  },
];
export function createMap(id = "dust", seed = 1) {
  const theme = MAPS.find((m) => m.id === id) || MAPS[0],
    rng = random(seed),
    boxes = [],
    decor = [];
  let serial = 0;
  const add = (
    x,
    z,
    w,
    h,
    d,
    kind = "crate",
    destructible = true,
    extra = {},
  ) =>
    boxes.push({
      id: "b" + serial++,
      x,
      y: h / 2,
      z,
      w,
      h,
      d,
      kind,
      destructible,
      hp: destructible ? 120 : 0,
      ...extra,
    });
  const cover = (x, z, w = 3, h = 2, d = 3, kind = "crate", extra = {}) =>
    add(x, z, w, h, d, kind, true, extra);
  for (const [x, z, w, h, d] of [
    [-52, 0, 2, 8, 94],
    [52, 0, 2, 8, 94],
    [0, -46, 106, 8, 2],
    [0, 46, 106, 8, 2],
  ])
    add(x, z, w, h, d, "boundary", false);
  if (id === "dust") {
    const wall = (x, z, w, d, h = 5.7) =>
      add(x, z, w, h, d, "architecture", false, { color: "#c9b38f" });
    // Original reconstruction of the familiar long / mid / catwalk / tunnel route structure.
    wall(-42, -25, 1.5, 24);
    wall(-29, -37, 27, 1.5);
    wall(-18, -31, 1.5, 12);
    wall(-18, -12, 1.5, 10);
    add(-18, -24, 0.55, 3.6, 1.5, "wooddoor", false);
    add(-18, -18, 0.55, 3.6, 1.5, "wooddoor", false);
    add(-18, -21, 1.6, 0.5, 8, "architecture", false, {
      y: 5.55,
      color: "#baa07b",
    });
    wall(-36, -10, 12, 1.5);
    wall(-24, -10, 8, 1.5);
    // Bent B tunnels, with overhead cover and a second exit toward lower mid.
    wall(-37, 6, 1.5, 28, 4.2);
    wall(-22, 10, 1.5, 18, 4.2);
    wall(-30, 21, 15, 1.5, 4.2);
    wall(-26, 23, 1.5, 7, 4.2);
    wall(-16, 16, 12, 1.5, 4.2);
    wall(-11, 8, 1.5, 14, 4.2);
    add(-29, 5, 14, 0.4, 27, "architecture", false, {
      y: 4.4,
      color: "#af9774",
    });
    // Mid double doors and the CT cross, with open approaches on both sides.
    wall(-10, -7, 10, 1.5);
    wall(10, -7, 10, 1.5);
    add(-3.8, -7, 2.1, 3.6, 0.55, "wooddoor", false);
    add(3.8, -7, 2.1, 3.6, 0.55, "wooddoor", false);
    add(0, -7, 6.8, 0.5, 1.6, "architecture", false, {
      y: 5.55,
      color: "#baa07b",
    });
    wall(-9, -23, 1.5, 14);
    wall(4, -31, 11, 1.5);
    // A long has two bends and a door court before the outside lane.
    wall(32, 1, 1.5, 30);
    wall(44, 9, 1.5, 29);
    wall(36, 24, 17, 1.5);
    wall(21, 17, 1.5, 16);
    wall(13, 26, 17, 1.5);
    wall(8, 15, 1.5, 15);
    wall(27, 21, 1.5, 5, 4.8);
    wall(34, 21, 1.5, 5, 4.8);
    add(28.7, 21, 1.2, 3.5, 0.55, "wooddoor", false);
    add(33.7, 21, 1.2, 3.5, 0.55, "wooddoor", false);
    // Raised short/catwalk and a low underpass. The floor route remains open below it.
    add(10, -18, 22, 0.45, 5.5, "platform", false, { y: 2.05 });
    add(7, -9, 5, 2.275, 12, "ramp", false, { ramp: true, color: "#b49d7a" });
    wall(14, -22, 15, 1.2, 3);
    wall(22, -11, 1.2, 13);
    wall(40, -27, 1.5, 13);
    wall(29, -35, 21, 1.2, 4.2);
    // A and B retain open fighting space around fixed, readable cover.
    for (const [x, z, w, h, d] of [
      [-34, -29, 3, 2.7, 3],
      [-26, -28, 4, 1.6, 3],
      [-33, -18, 3, 2, 2],
      [-23, -34, 2, 2.8, 2],
      [27, -28, 4, 2.8, 3],
      [33, -22, 3, 1.5, 3],
      [23, -23, 2, 2, 2],
      [37, -31, 2, 2.3, 3],
      [-5, 10, 2, 1.4, 2],
      [15, 5, 3, 1.6, 2],
      [-15, 29, 3, 1.6, 2],
      [38, 17, 2, 2.4, 2],
    ])
      cover(x, z, w, h, d, "crate");
    for (const [x, z] of [
      [-40, 32],
      [-7, 31],
      [46, -20],
      [24, -40],
    ])
      decor.push({ kind: "palm", x, z });
    decor.push(
      { kind: "arch", x: 0, z: -7, width: 6 },
      { kind: "arch", x: 31, z: 21, width: 5.4 },
      { kind: "arch", x: -18, z: -21, width: 6, axis: "x" },
      { kind: "dome", x: -38, z: -54 },
      { kind: "site", x: -29, z: -25, label: "B" },
      { kind: "site", x: 29, z: -25, label: "A" },
    );
    // Wall buttresses add readable corners without blocking the movement corridors.
    for (const [x, z] of [
      [-41, -31],
      [-41, -20],
      [-36, 0],
      [-36, 12],
      [-21, 6],
      [-21, 15],
      [31, -7],
      [31, 7],
      [43, -2],
      [43, 17],
      [20, 12],
      [20, 21],
      [-9, -3],
      [9, -3],
      [0, -30],
      [-40, -5],
      [-40, 20],
      [46, 0],
      [46, 30],
    ])
      wall(x, z, 1, 1, 4.5);
  } else if (id === "district") {
    const wall = (x, z, w, d, color = "#c6b99f") =>
      add(x, z, w, 5.4, d, "architecture", false, { color });
    // Four rooms link the outer alleys to the inner lanes. Doors stay at least four metres wide.
    for (const side of [-1, 1])
      for (const row of [-1, 1]) {
        const cx = side * 28,
          cz = row * 24,
          color = row < 0 ? "#c4b59b" : "#acb8b4";
        wall(cx - 6, cz - 8, 4, 1.2, color);
        wall(cx + 4, cz - 8, 8, 1.2, color);
        wall(cx - 4, cz + 8, 8, 1.2, color);
        wall(cx + 6, cz + 8, 4, 1.2, color);
        // Long faces have offset entrances, so both sides of a doorway can be checked.
        for (const face of [-1, 1]) {
          wall(cx + face * 8, cz - 5, 1.2, 6, color);
          wall(cx + face * 8, cz + 5, 1.2, 6, color);
        }
        wall(cx + side * 2, cz + row * 2, 1.1, 6, color);
        cover(cx - side * 3, cz - row * 3, 2.2, 1.25, 1.6, "pallet");
        decor.push({ kind: "streetlamp", x: cx - side * 10, z: cz + row * 10 });
      }
    for (const side of [-1, 1]) {
      // Dog-leg lane dividers leave separate routes into each capture area.
      wall(side * 12, side * 13, 1.4, 10, "#cbbb9f");
      wall(side * 16, side * 18, 9.4, 1.4, "#cbbb9f");
      wall(side * 24, 0, 1.4, 10, "#b1b8b0");
      wall(side * 6, -side * 29, 1.4, 10, "#b9b19f");
      wall(side * 10, -side * 34, 9.4, 1.4, "#b9b19f");
      cover(side * 3, side * 9, 3.4, 1.15, 1.2, "planter");
      cover(side * 16, -side * 10, 2.2, 1.8, 2.2, "crate");
    }
    decor.push(
      { kind: "streetlamp", x: 0, z: -8 },
      { kind: "streetlamp", x: 0, z: 26 },
    );
  } else if (id === "depot") {
    for (const side of [-1, 1])
      for (const row of [-1, 0, 1]) {
        add(
          side * 26,
          row === 0 ? 11 : row * 25,
          13,
          4.5,
          7,
          "container",
          true,
          { color: side < 0 ? "#a96d67" : "#708ca4" },
        );
        cover(side * 39, row * 25 + 7, 3, 2.6, 3);
        cover(side * 35, row * 25 - 6, 4, 2, 3, "barrel");
      }
    for (const side of [-1, 1]) {
      cover(side * 9, side * 16, 5, 2.8, 3);
      cover(side * 6, -side * 10, 3, 1.6, 5);
    }
    decor.push(
      { kind: "crane", x: -10, z: -39 },
      { kind: "crane", x: 30, z: 38 },
    );
  } else if (id === "rooftops") {
    add(0, 0, 18, 3, 14, "platform", false);
    add(0, -13, 8, 3, 12, "ramp", false, { ramp: true });
    add(0, 13, 8, 3, 12, "ramp", false, { ramp: true, reverse: true });
    for (const side of [-1, 1])
      for (const z of [-28, 0, 28]) {
        add(side * 28, z, 12, 1.8, 9, "platform", false);
        cover(side * 27, z + 1, 4, 2.8, 3, "vent", { y: 3.2 });
        cover(side * 15, z - 8, 3, 1.5, 4);
      }
    for (const side of [-1, 1]) {
      cover(side * 8, side * 30, 7, 2.5, 3, "vent");
      decor.push({ kind: "tower", x: side * 44, z: -side * 35 });
    }
  } else if (id === "diner") {
    for (const side of [-1, 1]) {
      add(side * 23, side * 29, 24, 6, 11, "diner", false);
      cover(side * 25, -side * 17, 7, 2, 3, "car");
      cover(side * 10, side * 13, 3, 2, 4, "barrel");
      cover(side * 34, -side * 30, 4, 3, 4, "crate");
    }
    for (const side of [-1, 1]) {
      cover(side * 4, side * 27, 5, 1.5, 3);
      cover(side * 16, -side * 5, 5, 2, 3);
      decor.push({ kind: "billboard", x: side * 42, z: side * 12 });
    }
  } else {
    for (const side of [-1, 1])
      for (const z of [-28, 0, 28]) {
        add(side * 28, z === 0 ? 12 : z, 12, 4.5, 7, "module", false);
        cover(side * 39, z - 10, 3, 2.3, 3, "crate");
      }
    for (const side of [-1, 1]) {
      cover(side * 7, side * 13, 5, 2.2, 4, "reactor");
      cover(side * 9, -side * 29, 5, 3.4, 4, "vent");
      decor.push({ kind: "satellite", x: side * 37, z: -side * 38 });
    }
  }
  // Small cover variations preserve every spawn and capture route.
  for (let i = 0; id !== "dust" && i < 10; i++) {
    const x = (rng() - 0.5) * 70,
      z = (rng() - 0.5) * 68;
    if (
      Math.hypot(x, z) < 9 ||
      Math.abs(z) < 6 ||
      Math.hypot(x + 16, z + 18) < 8 ||
      Math.hypot(x - 18, z + 18) < 8 ||
      Math.hypot(x, z - 15) < 8
    )
      continue;
    if (
      !boxes.some(
        (b) =>
          Math.abs(x - b.x) < b.w / 2 + 4 && Math.abs(z - b.z) < b.d / 2 + 4,
      )
    )
      cover(x, z, 2, 1.6 + rng(), 2, "crate");
  }
  const map = {
    ...theme,
    id: theme.id,
    seed,
    width: 104,
    depth: 92,
    boxes,
    decor,
    destroyed: [],
    spawns: {
      red: [
        [-44, -28],
        [-44, 0],
        [-44, 28],
        [-38, 36],
      ],
      blue: [
        [44, 28],
        [44, 0],
        [44, -28],
        [38, -36],
      ],
    },
    secureSites:
      id === "dust"
        ? [
            { id: "A", x: 29, z: -25 },
            { id: "M", x: 0, z: 0 },
            { id: "B", x: -29, z: -25 },
          ]
        : null,
    frontlineSites:
      id === "dust"
        ? [
            { x: -18, z: 32 },
            { x: 0, z: 20 },
            { x: 0, z: 0 },
            { x: 4, z: -20 },
            { x: 27, z: -38 },
          ]
        : null,
    pads: [],
    jumpPads:
      id === "moon"
        ? [
            { x: -14, z: 24 },
            { x: 14, z: -24 },
          ]
        : [],
  };
  if (id === "dust")
    map.spawns = {
      red: [
        [-30, 34],
        [-22, 36],
        [-12, 34],
        [2, 35],
      ],
      blue: [
        [20, -39],
        [30, -39],
        [8, -36],
        [40, -39],
      ],
    };
  // Balanced cover clusters narrow the open spaces without blocking objectives or spawn exits.
  const pickupPoints = [
    [0, -32],
    [-34, -15],
    [34, 15],
    [-15, 29],
    [15, -29],
    [-38, 28],
    [38, -28],
  ];
  const reserved = [
    ...Object.values(map.spawns)
      .flat()
      .map(([x, z]) => ({ x, z, r: 3.5 })),
    ...[-32, -16, 0, 16, 32].map((x) => ({ x, z: 0, r: 3 })),
    ...[
      [-16, -18],
      [18, -18],
      [0, 15],
      [16, 18],
      [-18, 18],
      [0, -15],
    ].map(([x, z]) => ({ x, z, r: 4 })),
    ...pickupPoints.map(([x, z]) => ({ x, z, r: 2.2 })),
    ...map.jumpPads.map((p) => ({ ...p, r: 2.5 })),
  ];
  const candidates = [];
  for (let x = -42; x <= 42; x += 6.5)
    for (let z = -38; z <= 38; z += 6.5)
      if (x > 0)
        candidates.push({ x: x + (rng() - 0.5), z: z + (rng() - 0.5) });
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  const palettes = {
    district: ["crate", "planter", "pallet", "barrier"],
    depot: ["crate", "barrel", "pallet", "barrier"],
    rooftops: ["vent", "planter", "tank", "barrier"],
    diner: ["kiosk", "planter", "pallet", "barrier"],
    moon: ["reactor", "tank", "vent", "barrier"],
  };
  function site(x, z, w, h, d) {
    if (
      reserved.some(
        (p) =>
          Math.abs(p.x - x) < w / 2 + p.r && Math.abs(p.z - z) < d / 2 + p.r,
      )
    )
      return null;
    if (
      boxes.some(
        (b) =>
          b.ramp &&
          Math.abs(b.x - x) < b.w / 2 + w / 2 + 2 &&
          Math.abs(b.z - z) < b.d / 2 + d / 2 + 2,
      )
    )
      return null;
    const support = boxes.find(
      (b) =>
        b.kind === "platform" &&
        Math.abs(x - b.x) + w / 2 < b.w / 2 - 0.2 &&
        Math.abs(z - b.z) + d / 2 < b.d / 2 - 0.2,
    );
    const bottom = support ? (support.y ?? support.h / 2) + support.h / 2 : 0;
    if (
      boxes.some(
        (b) =>
          bottom < (b.y ?? b.h / 2) + b.h / 2 - 0.05 &&
          bottom + h > (b.y ?? b.h / 2) - b.h / 2 + 0.05 &&
          Math.abs(x - b.x) < (w + b.w) / 2 + 1.2 &&
          Math.abs(z - b.z) < (d + b.d) / 2 + 1.2,
      )
    )
      return null;
    return { y: bottom + h / 2 };
  }
  for (const p of id === "dust" ? [] : candidates) {
    if (boxes.length >= 72) break;
    const kinds = palettes[id] || palettes.moon,
      kind = kinds[Math.floor(rng() * kinds.length)];
    const w =
        kind === "barrier" ? 4.6 : kind === "kiosk" ? 3.6 : 2.2 + rng() * 0.8,
      d = kind === "barrier" ? 1 : kind === "kiosk" ? 3 : 2.1 + rng() * 0.8,
      h =
        kind === "barrier"
          ? 1.35
          : kind === "kiosk"
            ? 3.1
            : kind === "tank"
              ? 3
              : 1.5 + rng() * 0.8;
    const a = site(p.x, p.z, w, h, d),
      b = site(-p.x, -p.z, w, h, d);
    if (!a || !b) continue;
    cover(p.x, p.z, w, h, d, kind, a);
    cover(-p.x, -p.z, w, h, d, kind, b);
  }
  for (const [i, [x, z]] of [
    [0, -32],
    [-34, -15],
    [34, 15],
    [-15, 29],
    [15, -29],
    [-38, 28],
    [38, -28],
  ].entries()) {
    let p = { x, z };
    if (collides(map, x, 0, z)) p = { x: x + 6, z: z + 7 };
    if (!collides(map, p.x, 0, p.z)) map.pads.push({ id: "pad" + i, ...p });
  }
  return map;
}
