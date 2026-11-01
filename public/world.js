export const MAP_IDS = ["pinewatch", "ironworks"];
function wall(x, z, w, d, h = 2.8, style = "wood") {
  return { x, z, w, d, h, style };
}
function cabin(out, x, z, w, d, label) {
  const h = 3.2;
  out.walls.push(
    wall(x - w / 2, z, 0.35, d, h),
    wall(x + w / 2, z, 0.35, d, h),
    wall(x - w / 4 - 0.65, z - d / 2, w / 2 - 1.3, 0.35, h),
    wall(x + w / 4 + 0.65, z - d / 2, w / 2 - 1.3, 0.35, h),
    wall(x - w / 4 - 0.65, z + d / 2, w / 2 - 1.3, 0.35, h),
    wall(x + w / 4 + 0.65, z + d / 2, w / 2 - 1.3, 0.35, h),
  );
  out.buildings.push({ x, z, w, d, h, label });
}
export function makeWorld(id) {
  const world = {
    id: id === "ironworks" ? "ironworks" : "pinewatch",
    name: id === "ironworks" ? "IRONWORKS" : "PINEWATCH CAMP",
    width: 76,
    depth: 66,
    walls: [],
    props: [],
    buildings: [],
    generators: [],
    pallets: [],
    vaults: [],
    spawns: {
      killer: { x: 0, z: -27 },
      survivors: [
        { x: -2, z: 26 },
        { x: 2, z: 26 },
        { x: -4, z: 26 },
        { x: 4, z: 26 },
      ],
    },
  };
  const prop = (asset, x, z, h, rotation = 0, collision = 0) => {
    if (
      collision &&
      [world.spawns.killer, ...world.spawns.survivors].some(
        (s) => Math.hypot(s.x - x, s.z - z) < collision / 2 + 2,
      )
    )
      return;
    world.props.push({ asset, x, z, h, rotation });
    if (collision)
      world.walls.push(wall(x, z, collision, collision, h * 0.55, "prop"));
  };
  if (world.id === "pinewatch") {
    cabin(world, -20, -15, 14, 12, "RANGER LODGE");
    cabin(world, 19, 15, 14, 12, "WORKSHOP");
    cabin(world, 21, -17, 10, 8, "BUNKHOUSE");
    world.walls.push(
      wall(-4, 1, 9, 0.8, 1.15, "log"),
      wall(6, -1, 8, 0.8, 1.15, "log"),
      wall(-12, 15, 0.8, 9, 1.8, "fence"),
      wall(11, -14, 0.8, 8, 1.8, "fence"),
    );
    world.generators = [
      { id: "g1", x: -23, z: -17, label: "LODGE" },
      { id: "g2", x: 22, z: -18, label: "BUNKHOUSE" },
      { id: "g3", x: -24, z: 17, label: "CAMPSITE" },
      { id: "g4", x: 20, z: 17, label: "WORKSHOP" },
      { id: "g5", x: 1, z: 17, label: "MAINTENANCE" },
    ];
    world.pallets = [
      { id: "p1", x: -20, z: -9, w: 2.6, d: 0.5, rotation: 0 },
      { id: "p2", x: 19, z: 9, w: 2.6, d: 0.5, rotation: 0 },
      { id: "p3", x: 6, z: -5, w: 0.5, d: 2.6, rotation: Math.PI / 2 },
    ];
    world.vaults = [
      { x: -4, z: 1, axis: "z" },
      { x: 6, z: -1, axis: "z" },
    ];
    prop("tent", -24, 14, 2.6, 0.4);
    prop("tent", -16, 20, 2.3, -0.7);
    prop("campfire", -20, 12, 0.6);
    prop("log", -20, 9, 0.7, Math.PI / 2, 1);
    prop("stump", -17, 11, 0.7, 0, 0.6);
    prop("crate", -24, -13, 1.1, 0, 0.9);
    prop("barrels", -16, -18, 1.3, 0, 1.4);
    prop("crate", 17, 13, 1.4, 0, 1.2);
    prop("truck_flat", 15, 23, 2.3, Math.PI / 2, 3);
    for (let i = 0; i < 64; i++) {
      const a = i * 2.39996,
        r = 31 + (i % 3) * 3;
      let x = Math.cos(a) * r,
        z = Math.sin(a) * r * 0.87;
      if (Math.abs(x) > 37 || Math.abs(z) > 32) continue;
      prop(
        i % 3 ? "tree_pine" : "tree_pine_tall",
        x,
        z,
        6 + (i % 5),
        a,
        i % 3 ? 0.7 : 0.9,
      );
    }
    for (const [x, z] of [
      [-10, -21],
      [9, 18],
      [-29, 1],
      [29, -4],
      [3, 15],
      [-6, -12],
      [15, 0],
    ])
      prop("rock_tall", x, z, 2.2, 0.4, 1.8);
    for (let i = 0; i < 15; i++)
      prop("bush", Math.sin(i * 7) * 31, Math.cos(i * 9) * 26, 0.8, i);
  } else {
    cabin(world, -23, 0, 14, 26, "WAREHOUSE A");
    cabin(world, 23, -4, 14, 22, "WAREHOUSE B");
    world.buildings.forEach((b) => (b.industrial = true));
    world.walls.forEach((w) => (w.style = "metal"));
    world.walls.push(
      wall(-5, -13, 10, 3, 2.2, "container"),
      wall(6, 10, 12, 3, 2.2, "container"),
      wall(3, -4, 3, 8, 1.2, "machinery"),
      wall(-9, 12, 1, 7, 1.8, "fence"),
      wall(12, -16, 1, 7, 1.8, "fence"),
    );
    world.generators = [
      { id: "g1", x: -25, z: -9, label: "WAREHOUSE A" },
      { id: "g2", x: 25, z: 2, label: "WAREHOUSE B" },
      { id: "g3", x: 1, z: -23, label: "POWER BANK" },
      { id: "g4", x: -21, z: 22, label: "LOADING BAY" },
      { id: "g5", x: 1, z: 17, label: "CONTROL ROOM" },
    ];
    world.pallets = [
      { id: "p1", x: -23, z: 13, w: 2.6, d: 0.5, rotation: 0 },
      { id: "p2", x: 23, z: -15, w: 2.6, d: 0.5, rotation: 0 },
      { id: "p3", x: -3, z: 3, w: 0.5, d: 2.6, rotation: Math.PI / 2 },
    ];
    world.vaults = [{ x: 3, z: -4, axis: "x" }];
    for (const [x, z] of [
      [-25, -5],
      [-20, 4],
      [20, -8],
      [26, 5],
      [-15, 20],
      [16, 23],
      [-8, -20],
      [9, 20],
    ]) {
      prop("crate", x, z, 1.3, 0.2, 1.2);
      prop("barrel", x + 1.5, z + 1, 1.1, 0, 0.8);
    }
    prop("digger", 0, -25, 3.5, 0.4, 4);
    prop("truck_flat", -24, 22, 2.6, Math.PI / 2, 3);
    prop("generator_large", 23, 24, 2.4, 0, 2);
    prop("hangar", 0, 38, 7, 0);
    for (let i = 0; i < 8; i++)
      prop(
        "column_broken",
        i % 2 ? -34 : 34,
        -25 + Math.floor(i / 2) * 14,
        2.5,
        0,
        1.1,
      );
    for (let i = 0; i < 20; i++)
      prop(
        "rock_large",
        Math.sin(i * 7) * 35,
        Math.cos(i * 7) * 30,
        1.2 + (i % 2),
        i,
        1.4,
      );
  }
  // Furnished interiors and yard structures use the same collision layout for bots and humans.
  if (world.id === "pinewatch") {
    cabin(world, -2, -14, 12, 12, "RADIO OPERATIONS");
    cabin(world, 0, 17, 12, 10, "MAINTENANCE");
    world.walls.push(
      wall(-14, 0, 0.4, 12, 2.1, "fence"),
      wall(17, -1, 0.4, 12, 2.1, "fence"),
      wall(-20, 7, 9, 0.35, 1.7, "fence"),
    );
    for (const [x, z] of [
      [-10, 5],
      [12, 6],
      [-15, -26],
      [28, 7],
      [-30, 24],
      [30, -26],
    ])
      prop("tree_dark", x, z, 7, 0, 0.65);
  } else {
    cabin(world, 0, 17, 12, 10, "CONTROL ROOM");
    world.buildings.at(-1).industrial = true;
    world.walls.push(
      wall(-10, -3, 6, 0.4, 2.6, "metal"),
      wall(12, 0, 7, 0.4, 2.6, "metal"),
      wall(-12, -20, 0.4, 8, 2.6, "metal"),
      wall(13, 18, 0.4, 8, 2.6, "metal"),
    );
  }
  const removed = new Set();
  world.props = world.props.filter((p) => {
    if (!/tree|rock|bush|log|stump|tent|truck|campfire/.test(p.asset))
      return true;
    const inside = world.buildings.some(
      (b) =>
        Math.abs(p.x - b.x) < b.w / 2 + 0.4 &&
        Math.abs(p.z - b.z) < b.d / 2 + 0.4,
    );
    if (inside) removed.add(p.x + "," + p.z);
    return !inside;
  });
  world.walls = world.walls.filter(
    (w) => w.style !== "prop" || !removed.has(w.x + "," + w.z),
  );
  for (const b of world.buildings) {
    world.walls.push(
      wall(b.x - b.w / 2 + 2, b.z + 1.5, 2, 0.85, 0.9, "furniture"),
    );
    world.walls.push(
      wall(b.x - b.w / 2 + 2, b.z + 2.6, 0.55, 0.55, 1.2, "furniture"),
    );
    world.walls.push(
      wall(b.x + b.w / 2 - 1, b.z - b.d / 2 + 2.7, 0.75, 2, 2, "furniture"),
    );
  }
  for (const g of world.generators)
    world.walls.push(wall(g.x, g.z, 1.4, 0.85, 1.4, "generator"));
  return world;
}
export function blocked(world, x, z, height = 1.75, r = 0.36, pallets = []) {
  return (
    Math.abs(x) > world.width / 2 - r ||
    Math.abs(z) > world.depth / 2 - r ||
    [
      ...world.walls,
      ...pallets
        .filter((p) => p.state === "down")
        .map((p) => ({ ...p, h: 0.9 })),
    ].some(
      (o) => Math.abs(x - o.x) < o.w / 2 + r && Math.abs(z - o.z) < o.d / 2 + r,
    )
  );
}
export function clearLine(world, a, b, height = 1.4, pallets = []) {
  for (const o of [
    ...world.walls,
    ...pallets.filter((p) => p.state === "down").map((p) => ({ ...p, h: 0.9 })),
  ]) {
    if (height > o.h) continue;
    let lo = 0,
      hi = 1;
    for (const [p, d, mn, mx] of [
      [a.x, b.x - a.x, o.x - o.w / 2, o.x + o.w / 2],
      [a.z, b.z - a.z, o.z - o.d / 2, o.z + o.d / 2],
    ]) {
      if (Math.abs(d) < 1e-8) {
        if (p < mn || p > mx) {
          hi = -1;
          break;
        }
      } else {
        let t1 = (mn - p) / d,
          t2 = (mx - p) / d;
        if (t1 > t2) [t1, t2] = [t2, t1];
        lo = Math.max(lo, t1);
        hi = Math.min(hi, t2);
      }
    }
    if (hi >= lo && hi > 0 && lo < 1) return false;
  }
  return true;
}
export const yawTo = (a, b) => Math.atan2(a.x - b.x, a.z - b.z);
export function route(world, start, target, height, pallets = []) {
  const step = 1,
    first = [Math.round(start.x), Math.round(start.z)],
    key = (x, z) => x + "," + z,
    queue = [first],
    parents = new Map([[key(...first), null]]);
  let end;
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i];
    if (Math.hypot(p[0] - target.x, p[1] - target.z) < 1.9) {
      end = p;
      break;
    }
    for (const [dx, dz] of [
      [step, 0],
      [-step, 0],
      [0, step],
      [0, -step],
    ]) {
      const n = [p[0] + dx, p[1] + dz],
        k = key(...n);
      if (
        !parents.has(k) &&
        !blocked(world, n[0], n[1], height, 0.43, pallets)
      ) {
        parents.set(k, p);
        queue.push(n);
      }
    }
  }
  if (!end) return [];
  const out = [];
  while (parents.get(key(...end))) {
    out.unshift({ x: end[0], z: end[1] });
    end = parents.get(key(...end));
  }
  return out;
}
