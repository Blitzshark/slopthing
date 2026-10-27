import { random, collides } from "./shared.js";
export const MAPS = [
  {
    id: "depot",
    name: "Parcel Panic",
    tag: "Cargo yard · long lanes & breakable freight",
    sky: "#b4d3d7",
    ground: "#59777b",
    wall: "#b4bdad",
    accent: "#f3c474",
    fog: "#a8c5c9",
  },
  {
    id: "rooftops",
    name: "Highrise Nonsense",
    tag: "Rooftop terraces · ramps & vertical fights",
    sky: "#b8c4d9",
    ground: "#81848b",
    wall: "#bdc3ca",
    accent: "#f4a58b",
    fog: "#b3c5d6",
  },
  {
    id: "diner",
    name: "Last Exit Diner",
    tag: "Desert crossroads · diner, signs & chaos",
    sky: "#e6c8aa",
    ground: "#c7ae88",
    wall: "#d1bb99",
    accent: "#8cd1cc",
    fog: "#d3bd9d",
  },
  {
    id: "moon",
    name: "Moonbase Mayhem",
    tag: "Lunar outpost · low gravity & jump pads",
    sky: "#192a43",
    ground: "#606c83",
    wall: "#7b91a8",
    accent: "#a9e2e0",
    fog: "#344660",
    gravity: 15,
  },
];
export function createMap(id = "depot", seed = 1) {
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
  const cover = (x, z, w = 3, h = 2, d = 3, kind = "crate") =>
    add(x, z, w, h, d, kind, true);
  for (const [x, z, w, h, d] of [
    [-52, 0, 2, 8, 94],
    [52, 0, 2, 8, 94],
    [0, -46, 106, 8, 2],
    [0, 46, 106, 8, 2],
  ])
    add(x, z, w, h, d, "boundary", false);
  if (id === "depot") {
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
  for (let i = 0; i < 10; i++) {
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
    pads: [],
    jumpPads:
      id === "moon"
        ? [
            { x: -14, z: 24 },
            { x: 14, z: -24 },
          ]
        : [],
  };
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
