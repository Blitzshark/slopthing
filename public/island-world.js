(function (root) {
  "use strict";
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n)),
    lerp = (a, b, t) => a + (b - a) * t,
    smooth = (a, b, v) => {
      const t = clamp((v - a) / (b - a), 0, 1);
      return t * t * (3 - 2 * t);
    };
  function rng(seed) {
    let x = seed >>> 0;
    return () => {
      x += 0x6d2b79f5;
      let t = x;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const towns = [
    { id: "haven", name: "Tidehaven", x: 29, z: 27, y: 2.6 },
    { id: "reef", name: "Reefwatch", x: 130, z: -79, y: 2.8 },
  ];
  function terrain(x, z) {
    let h = -11.5 + Math.sin(x * 0.035) * 0.55 + Math.cos(z * 0.05) * 0.4;
    for (const a of [
      { x: 0, z: 0, r: 88, h: 14 },
      { x: 133, z: -80, r: 43, h: 10 },
      { x: -125, z: -96, r: 35, h: 9 },
    ]) {
      const dx = x - a.x,
        dz = (z - a.z) * 1.08,
        d = Math.hypot(dx, dz) / a.r;
      const v =
        (1 - d) * a.h -
        1.4 +
        (Math.sin(x * 0.075) * Math.cos(z * 0.065) * 1.3 +
          Math.sin(z * 0.11 + x * 0.04) * 0.5) *
          clamp((1 - d) * 3, 0, 1);
      h = Math.max(h, v);
    }
    for (const t of towns) {
      const d = Math.hypot(x - t.x, z - t.z);
      if (d < 23) h = lerp(t.y, h, smooth(15, 23, d));
    }
    return h;
  }
  function ground(x, z) {
    if (x >= 53 && x <= 84 && z >= 39.7 && z <= 46.3)
      return Math.max(terrain(x, z), 1.05);
    return terrain(x, z);
  }
  const water = 0.15;
  function makeWorld(seed = 1) {
    const r = rng(seed),
      buildings = [],
      resources = [],
      loot = [],
      wildlife = [],
      npcs = [];
    const addHouse = (id, model, x, z, w = 6, d = 5, angle = 0) =>
      buildings.push({
        id,
        model,
        x,
        z,
        y: ground(x, z),
        w,
        d,
        angle,
        solid: true,
      });
    addHouse("haven-house-a", "house", 18, 20, 6, 5, 0.1);
    addHouse("haven-house-b", "cottage", 39, 18, 6, 5, -0.1);
    addHouse("haven-market", "market", 38, 34, 7, 5, Math.PI);
    addHouse("haven-forge", "forge", 18, 36, 7, 6, 0);
    addHouse("haven-mill", "windmill", 11, 11, 7, 6, 0.3);
    addHouse("haven-well", "well", 28, 27, 2, 2, 0);
    addHouse("reef-house", "cottage", 120, -84, 6, 5, 0.3);
    addHouse("reef-market", "market", 140, -83, 7, 5, 0);
    addHouse("reef-house2", "house", 132, -68, 6, 5, Math.PI);
    addHouse("reef-well", "well", 130, -80, 2, 2);
    const townClear = (x, z, extra = 0) =>
      towns.every((t) => Math.hypot(x - t.x, z - t.z) > 24 + extra);
    const isClear = (x, z, extra = 0) =>
      buildings.every(
        (b) =>
          Math.abs(x - b.x) > b.w / 2 + extra ||
          Math.abs(z - b.z) > b.d / 2 + extra,
      );
    for (let i = 0; i < 180; i++) {
      const x = -86 + r() * 174,
        z = -84 + r() * 168,
        y = terrain(x, z);
      if (
        y < 0.65 ||
        !townClear(x, z, 2) ||
        !isClear(x, z, 3) ||
        Math.hypot(x - 52, z - 52) < 7
      )
        continue;
      const kind =
        i % 9 === 0
          ? "ore"
          : i % 5 === 0
            ? "rock"
            : i % 4 === 0
              ? "fiber"
              : i % 7 === 0
                ? "fruit"
                : "tree";
      resources.push({
        id: "r" + i,
        kind,
        x,
        z,
        y,
        hp: kind === "tree" ? 3 : kind === "rock" || kind === "ore" ? 3 : 1,
        radius:
          kind === "tree"
            ? 0.45
            : kind === "fiber" || kind === "fruit"
              ? 0.4
              : 0.85,
        variant: r(),
        scale: 0.8 + r() * 0.65,
      });
    }
    for (const [i, q] of [
      { x: 47, z: 47, kind: "tree" },
      { x: 57, z: 45, kind: "tree" },
      { x: 43, z: 49, kind: "rock" },
      { x: 58, z: 52, kind: "fiber" },
      { x: 47, z: 57, kind: "fruit" },
    ].entries())
      resources.push({
        id: "starter" + i,
        ...q,
        y: terrain(q.x, q.z),
        hp: ["tree", "rock"].includes(q.kind) ? 3 : 1,
        radius: q.kind === "tree" ? 0.45 : 0.65,
        variant: 0.4,
        scale: 1,
      });
    for (const [i, q] of [
      { x: -15, z: -50 },
      { x: 5, z: -58 },
      { x: 24, z: -44 },
    ].entries())
      resources.push({
        id: "crystal" + i,
        kind: "crystal",
        event: "meteor",
        ...q,
        y: terrain(q.x, q.z),
        hp: 2,
        radius: 0.7,
        variant: 0.5,
        scale: 1,
      });
    for (let i = 0; i < 26; i++) {
      const x = -110 + r() * 290,
        z = -110 + r() * 245,
        y = terrain(x, z);
      if (y > -0.9 || y < -11.6) continue;
      loot.push({
        id: "l" + i,
        x,
        z,
        y: y + 0.45,
        underwater: true,
        type: i % 6 === 0 ? "relic" : "salvage",
      });
    }
    for (const [i, q] of [
      { x: 86, z: 31 },
      { x: 98, z: 46 },
      { x: 103, z: 20 },
      { x: -65, z: 88 },
      { x: 129, z: -22 },
    ].entries())
      loot.push({
        id: "wreck" + i,
        ...q,
        y: terrain(q.x, q.z) + 0.6,
        underwater: true,
        type: i === 4 ? "relic" : "salvage",
      });
    for (let i = 0; i < 7; i++) {
      let x, z;
      do {
        x = 80 + r() * 62;
        z = 6 + r() * 74;
      } while (terrain(x, z) > -3);
      wildlife.push({
        id: "shark" + i,
        kind: "shark",
        x,
        z,
        y: Math.max(-6, terrain(x, z) + 2),
        homeX: x,
        homeZ: z,
        hp: 85,
        maxHp: 85,
        phase: "patrol",
        phaseUntil: 0,
        attackAt: 0,
        angle: r() * 6.28,
      });
    }
    for (let i = 0; i < 16; i++) {
      const x = -72 + r() * 205,
        z = -70 + r() * 150;
      if (terrain(x, z) > -1.5) continue;
      wildlife.push({
        id: "fish" + i,
        kind: "fish",
        x,
        z,
        y: Math.max(-4, terrain(x, z) + 1.5),
        homeX: x,
        homeZ: z,
        hp: 1,
        maxHp: 1,
        phase: "patrol",
        phaseUntil: 0,
        angle: r() * 6.28,
      });
    }
    const ndefs = [
      ["mara", "Mara", "trader", "haven", 31, 35, "rogue"],
      ["ivo", "Ivo", "diver", "haven", 44, 29, "barbarian"],
      ["rana", "Rana", "builder", "haven", 20, 30, "barbarian"],
      ["suri", "Suri", "grower", "haven", 32, 16, "rogue"],
      ["tala", "Tala", "trader", "reef", 139, -76, "rogue"],
      ["orin", "Orin", "fisher", "reef", 123, -72, "barbarian"],
      ["bell", "Bell", "fisher", "haven", 48, 40, "rogue"],
    ];
    for (const [id, name, role, town, x, z, model] of ndefs)
      npcs.push({
        id,
        name,
        role,
        town,
        x,
        z,
        y: ground(x, z),
        homeX: x,
        homeZ: z,
        model,
        angle: 0,
        path: [],
        nextPath: 0,
        anim: "Idle",
      });
    return {
      seed,
      buildings,
      resources,
      loot,
      wildlife,
      npcs,
      towns,
      water,
      bounds: 218,
      boat: { x: 86, z: 43, y: 0.25, angle: Math.PI / 2 },
    };
  }
  function obstacle(
    world,
    x,
    z,
    r = 0.35,
    removed = {},
    time = 0,
    placed = [],
  ) {
    if (Math.abs(x) > world.bounds || Math.abs(z) > world.bounds) return true;
    for (const b of world.buildings)
      if (
        b.solid &&
        Math.abs(x - b.x) < b.w / 2 + r &&
        Math.abs(z - b.z) < b.d / 2 + r
      )
        return true;
    for (const q of world.resources)
      if (
        ["tree", "rock", "ore"].includes(q.kind) &&
        !(removed[q.id] > time) &&
        Math.hypot(q.x - x, q.z - z) < q.radius + r
      )
        return true;
    for (const b of placed)
      if (
        !["garden", "fire", "catcher", "dock"].includes(b.kind) &&
        Math.hypot(b.x - x, b.z - z) < b.radius + r
      )
        return true;
    return false;
  }
  function move(world, p, dx, dz, removed, time, placed = []) {
    const can = (x, z) =>
      !obstacle(world, x, z, 0.34, removed, time, placed) &&
      ground(x, z) - Math.max(ground(p.x, p.z), p.y) < 0.8;
    const x = p.x + dx,
      z = p.z + dz;
    if (can(x, z)) {
      p.x = x;
      p.z = z;
    } else {
      if (can(x, p.z)) p.x = x;
      if (can(p.x, z)) p.z = z;
    }
  }
  function lineBlocked(
    world,
    a,
    b,
    placed = [],
    removed = null,
    time = 0,
    ignoreId = null,
  ) {
    const length = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z),
      steps = Math.ceil(length / 0.4);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps,
        x = lerp(a.x, b.x, t),
        y = lerp(a.y, b.y, t),
        z = lerp(a.z, b.z, t);
      if (y < terrain(x, z) + 0.1) return true;
      for (const q of [...world.buildings, ...placed]) {
        if (q.id === ignoreId) continue;
        const w = q.w || q.radius * 1.5,
          d = q.d || q.radius * 1.5;
        if (
          q.kind === "garden" ||
          q.kind === "fire" ||
          q.kind === "dock" ||
          q.model === "well"
        )
          continue;
        if (
          Math.abs(x - q.x) < w / 2 &&
          Math.abs(z - q.z) < d / 2 &&
          y > q.y &&
          y < q.y + (q.height || 4.8)
        )
          return true;
      }
    }
    if (removed)
      for (const q of world.resources) {
        if (
          q.id === ignoreId ||
          removed[q.id] > time ||
          !["tree", "rock", "ore"].includes(q.kind)
        )
          continue;
        const dx = b.x - a.x,
          dz = b.z - a.z,
          n = dx * dx + dz * dz,
          t = clamp(
            ((q.x - a.x) * dx + (q.z - a.z) * dz) / Math.max(0.0001, n),
            0,
            1,
          ),
          x = lerp(a.x, b.x, t),
          z = lerp(a.z, b.z, t),
          y = lerp(a.y, b.y, t);
        if (
          Math.hypot(x - q.x, z - q.z) < q.radius &&
          y > q.y &&
          y < q.y + (q.kind === "tree" ? 5 : 1.6)
        )
          return true;
      }
    return false;
  }
  function navPath(world, start, goal, removed = {}, time = 0, placed = []) {
    const size = 2,
      cell = (x, z) => [Math.round(x / size), Math.round(z / size)],
      a = cell(start.x, start.z),
      end = cell(goal.x, goal.z),
      key = (x, z) => x + "," + z,
      open = [{ x: a[0], z: a[1], g: 0, f: 0, parent: null }],
      best = new Map([[key(...a), 0]]);
    let found = null,
      loops = 0;
    while (open.length && loops++ < 480) {
      open.sort((a, b) => b.f - a.f);
      const q = open.pop();
      if (Math.hypot(q.x - end[0], q.z - end[1]) < 1.1) {
        found = q;
        break;
      }
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const x = q.x + dx,
          z = q.z + dz,
          wx = x * size,
          wz = z * size,
          k = key(x, z),
          g = q.g + 1;
        if (
          ground(wx, wz) < 0.6 ||
          obstacle(world, wx, wz, 0.42, removed, time, placed) ||
          (best.has(k) && best.get(k) <= g)
        )
          continue;
        best.set(k, g);
        open.push({
          x,
          z,
          g,
          f: g + Math.hypot(x - end[0], z - end[1]),
          parent: q,
        });
      }
    }
    const result = [];
    while (found && found.parent) {
      result.unshift({ x: found.x * size, z: found.z * size });
      found = found.parent;
    }
    return result;
  }
  const api = {
    clamp,
    lerp,
    smooth,
    rng,
    terrain,
    ground,
    water,
    towns,
    makeWorld,
    obstacle,
    move,
    lineBlocked,
    navPath,
  };
  root.IslandWorld = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
