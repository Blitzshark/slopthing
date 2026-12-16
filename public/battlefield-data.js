(function (root) {
  "use strict";
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n)),
    smooth = (t) => t * t * (3 - 2 * t);
  const maps = {};
  function make(id, name, theme, bounds) {
    return (maps[id] = {
      id,
      name,
      theme,
      bounds,
      walls: [],
      buildings: [],
      props: [],
      trenches: [],
      lamps: [],
      spawns: [],
      loot: [],
      objective: [],
      extract: null,
      start: null,
    });
  }
  function ground(map, x, z) {
    if (typeof map === "string") map = maps[map];
    if (!map) return 0;
    let h =
      map.id === "outpost"
        ? Math.sin(x * 0.07) * Math.sin(z * 0.09) * 0.13
        : map.id === "quarry"
          ? Math.sin(x * 0.1) * Math.sin(z * 0.07) * 0.06
          : 0;
    for (const t of map.trenches) {
      const dx = Math.max(0, Math.abs(x - t.x) - t.w / 2),
        dz = Math.max(0, Math.abs(z - t.z) - t.d / 2),
        f = 1 - smooth(clamp(Math.hypot(dx, dz) / 2.4, 0, 1));
      h = Math.min(h, -t.depth * f);
    }
    for (const b of map.buildings)
      if (
        Math.abs(x - b.x) < b.w / 2 + 0.15 &&
        Math.abs(z - b.z) < b.d / 2 + 0.15
      )
        h = Math.max(h, b.y || 0.05);
    return h;
  }
  function wall(m, x, z, w, d, h = 2.3, kind = "barrier", y = null) {
    const b = {
      id: "wall" + m.walls.length,
      x,
      z,
      w,
      d,
      h,
      y: y === null ? ground(m, x, z) : y,
      kind,
    };
    m.walls.push(b);
    return b;
  }
  function building(m, x, z, w, d, h, kind = "bunker") {
    const b = {
      id: "building" + m.buildings.length,
      x,
      z,
      w,
      d,
      h,
      kind,
      y: 0.05,
    };
    m.buildings.push(b);
    wall(m, x - w / 2, z, 0.4, d, h, "building", 0.05);
    wall(m, x + w / 2, z, 0.4, d, h, "building", 0.05);
    wall(m, x, z - d / 2, w, 0.4, h, "building", 0.05);
    const door = 2.8;
    for (const s of [-1, 1])
      wall(
        m,
        x + s * (w / 4 + door / 4),
        z + d / 2,
        (w - door) / 2,
        0.4,
        h,
        "building",
        0.05,
      );
    wall(m, x, z + d / 2, door, 0.4, h - 2.8, "lintel", 2.85);
    wall(m, x, z, w + 0.7, d + 0.7, 0.27, "roof", h + 0.05);
    return b;
  }
  function prop(m, kind, x, z, w, d, h, angle = 0) {
    const q = {
      id: "cover" + m.props.length,
      kind,
      x,
      z,
      w,
      d,
      h,
      angle,
      y: ground(m, x, z),
      health: kind === "barrel" ? 90 : kind === "supply" ? 200 : 1e9,
    };
    m.props.push(q);
    return q;
  }
  const a = make("outpost", "Forward Base Kestrel", "grass", {
    x0: -50,
    x1: 50,
    z0: -37,
    z1: 37,
  });
  a.start = { x: -43, z: 28, yaw: -Math.PI / 2 };
  a.extract = { x: -44, z: 28 };
  a.objective = [
    { id: "drive-a", name: "Command intelligence", x: -17, z: -18 },
    { id: "drive-b", name: "Signals intelligence", x: 27, z: 16 },
  ];
  a.trenches = [
    { x: -8, z: 0, w: 3.6, d: 39, depth: 1.25 },
    { x: 13, z: -17, w: 39, d: 3.5, depth: 1.3 },
    { x: -22, z: 17, w: 22, d: 3.8, depth: 1.2 },
  ];
  building(a, -17, -20, 14, 10, 4.1);
  building(a, 28, 14, 13, 10, 3.8);
  building(a, 3, 27, 14, 8, 3.6, "barracks");
  for (const q of [
    [-32, 4, 9, 1],
    [-21, -8, 1, 8],
    [17, -3, 8, 1],
    [34, -14, 1, 10],
    [17, 26, 7, 1],
  ])
    wall(a, ...q, 1.25, "sandbag");
  prop(a, "truck", -30, 28, 3, 7.2, 2.75, Math.PI / 2);
  prop(a, "truck", 25, -26, 3, 7, 2.75, 0);
  for (const q of [
    [-37, -15],
    [-18, 4],
    [10, 9],
    [33, 26],
    [-3, -28],
    [20, -9],
    [38, -3],
    [0, 13],
  ])
    prop(a, "supply", ...q, 1.7, 1.2, 1.1);
  prop(a, "barrel", -29, -13, 1, 1, 1.4);
  prop(a, "barrel", 30, 3, 1, 1, 1.4);
  a.spawns = [
    { x: 35, z: 25 },
    { x: 18, z: 7 },
    { x: -18, z: -18 },
    { x: 24, z: -27 },
    { x: 0, z: -28 },
    { x: 4, z: 25 },
    { x: 40, z: -10 },
  ];
  a.loot = [
    [-35, 27],
    [-25, -18],
    [23, 14],
    [7, 28],
    [-1, -23],
  ];
  a.lamps = [
    [-20, -16],
    [28, 17],
    [2, 28],
    [-42, 23],
  ];
  const b = make("quarry", "Redstone Quarry", "sand", {
    x0: -53,
    x1: 53,
    z0: -38,
    z1: 38,
  });
  b.start = { x: -45, z: -28, yaw: -Math.PI / 2 };
  b.extract = { x: 44, z: 28 };
  b.objective = [
    { id: "relay-a", name: "West power relay", x: -19, z: 22 },
    { id: "relay-b", name: "East power relay", x: 31, z: -19 },
  ];
  building(b, -20, 20, 15, 12, 4.6, "warehouse");
  building(b, 30, -21, 17, 12, 5, "warehouse");
  building(b, 29, 23, 11, 9, 3.5);
  for (const q of [
    [-3, 15, 1.1, 14],
    [5, -13, 13, 1.1],
    [-25, -7, 10, 1],
    [42, 7, 1, 11],
  ])
    wall(b, ...q, 1.6, "concrete");
  for (const q of [
    [-35, 4, 3, 8, 0],
    [-3, -27, 3, 8, Math.PI / 2],
    [14, 25, 3, 8, 0],
  ])
    prop(b, "truck", q[0], q[1], q[2], q[3], 2.75, q[4]);
  for (const q of [
    [-34, -26],
    [-25, 2],
    [-3, -3],
    [12, 7],
    [24, -1],
    [40, -28],
    [0, 27],
    [40, 20],
  ])
    prop(b, "rocks", ...q, 3.2, 2.2, 1.9);
  for (const q of [
    [-36, 19],
    [13, -27],
    [33, -14],
    [-18, -23],
  ])
    prop(b, "supply", ...q, 1.8, 1.2, 1.15);
  prop(b, "barrel", 24, 8, 1, 1, 1.4);
  b.spawns = [
    { x: 34, z: -20 },
    { x: -20, z: 21 },
    { x: 14, z: 26 },
    { x: 33, z: 23 },
    { x: 4, z: -25 },
    { x: -15, z: -9 },
    { x: 38, z: 3 },
  ];
  b.loot = [
    [-39, -26],
    [-20, 21],
    [30, -22],
    [30, 22],
    [9, 25],
  ];
  b.lamps = [
    [-22, 22],
    [31, -19],
    [28, 25],
  ];
  const c = make("dock", "Blackwater Terminal", "wet", {
    x0: -51,
    x1: 51,
    z0: -37,
    z1: 37,
  });
  c.start = { x: -44, z: 27, yaw: -Math.PI / 2 };
  c.extract = { x: 44, z: -29 };
  c.objective = [];
  building(c, -26, -22, 16, 10, 4.5, "warehouse");
  building(c, 30, 24, 16, 10, 4.5, "warehouse");
  for (const q of [
    [-24, 5, 12, 3, 0],
    [-8, -15, 3, 12, Math.PI / 2],
    [12, 14, 12, 3, 0],
    [27, -10, 12, 3, 0],
    [-5, 28, 12, 3, 0],
    [38, 7, 3, 12, Math.PI / 2],
  ])
    prop(c, "container", q[0], q[1], q[2], q[3], 2.8, q[4]);
  prop(c, "truck", -34, 25, 3, 7.2, 2.75, Math.PI / 2);
  prop(c, "truck", 23, -28, 3, 7.2, 2.75, 0);
  for (const q of [
    [-35, -5],
    [-10, 8],
    [17, -3],
    [35, 28],
    [2, -27],
    [-19, -28],
  ])
    prop(c, "supply", ...q, 1.8, 1.25, 1.1);
  for (const q of [
    [-10, -3],
    [10, 26],
    [34, -29],
  ])
    prop(c, "barrel", ...q, 1, 1, 1.4);
  c.spawns = [
    { x: 29, z: 23 },
    { x: 23, z: -25 },
    { x: 1, z: -27 },
    { x: -26, z: -22 },
    { x: 8, z: 13 },
    { x: 39, z: 1 },
    { x: -17, z: 4 },
  ];
  c.loot = [
    [-40, 25],
    [-27, -21],
    [30, 22],
    [15, -24],
    [3, 8],
  ];
  c.lamps = [
    [-39, 24],
    [-25, -17],
    [-7, 9],
    [7, -22],
    [24, 20],
    [38, -26],
    [33, 0],
    [9, 28],
  ];
  const api = { maps, ground };
  root.BattleWorld = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
