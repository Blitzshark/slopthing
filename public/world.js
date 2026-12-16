(function (root) {
  "use strict";
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n)),
    TAU = Math.PI * 2;
  function rng(seed) {
    let s = seed >>> 0;
    return () => {
      s += 0x6d2b79f5;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function makeWorld(seed, region = 0) {
    const r = rng(seed ^ Math.imul(region + 1, 194783)),
      w = 2800,
      h = 2100,
      dock = { x: 640, y: 990 },
      islands = [{ x: 285, y: 825, rx: 245, ry: 360, seed: 1, port: true }];
    const clear = (x, y, extra = 0) =>
      islands.every(
        (q) =>
          Math.hypot((x - q.x) / (q.rx + extra), (y - q.y) / (q.ry + extra)) >
          1,
      );
    for (let i = 0; i < 19; i++) {
      let found = false;
      for (let k = 0; k < 45 && !found; k++) {
        const x = 200 + r() * (w - 400),
          y = 160 + r() * (h - 320),
          rx = 60 + r() * 140,
          ry = 55 + r() * 120;
        if (
          Math.hypot(x - dock.x, y - dock.y) < 330 ||
          Math.hypot(x - 780, y - 900) < Math.max(rx, ry) + 130
        )
          continue;
        if (
          islands.some(
            (q) =>
              Math.hypot(x - q.x, y - q.y) <
              Math.max(rx, ry) + Math.max(q.rx, q.ry) + 95,
          )
        )
          continue;
        islands.push({
          x,
          y,
          rx,
          ry,
          seed: Math.floor(r() * 99999),
          port: false,
        });
        found = true;
      }
    }
    const safe = (x, y, margin = 22) =>
      x > 50 && y > 50 && x < w - 50 && y < h - 50 && clear(x, y, margin);
    const spots = [
      {
        id: 1,
        x: 780,
        y: 900,
        stock: 5,
        kind: "shoal",
        seed: Math.floor(r() * 1e9),
        respawn: 0,
      },
    ];
    for (let i = 1; i < 18; i++) {
      for (let k = 0; k < 100; k++) {
        const x = 160 + r() * (w - 320),
          y = 140 + r() * (h - 280);
        if (
          !safe(x, y, 70) ||
          Math.hypot(x - dock.x, y - dock.y) < 220 ||
          spots.some((q) => Math.hypot(x - q.x, y - q.y) < 140)
        )
          continue;
        spots.push({
          id: i + 1,
          x,
          y,
          stock: 3 + Math.floor(r() * 4),
          kind: i % 6 === 0 ? "deep" : "shoal",
          seed: Math.floor(r() * 1e9),
          respawn: 0,
        });
        break;
      }
    }
    const crates = [];
    for (let i = 0; i < 8; i++)
      for (let k = 0; k < 80; k++) {
        const x = 170 + r() * (w - 340),
          y = 150 + r() * (h - 300);
        if (!safe(x, y, 55) || Math.hypot(x - dock.x, y - dock.y) < 270)
          continue;
        crates.push({ id: i + 1, x, y, taken: false });
        break;
      }
    return { seed, region, w, h, dock, islands, spots, crates };
  }
  function collides(world, x, y, radius = 15) {
    return (
      x < 28 ||
      y < 28 ||
      x > world.w - 28 ||
      y > world.h - 28 ||
      world.islands.some(
        (q) =>
          Math.hypot((x - q.x) / (q.rx + radius), (y - q.y) / (q.ry + radius)) <
          1,
      )
    );
  }
  function move(world, b, dx, dy) {
    let x = b.x + dx,
      y = b.y + dy;
    if (!collides(world, x, y)) {
      b.x = x;
      b.y = y;
      return;
    }
    if (!collides(world, x, b.y)) b.x = x;
    if (!collides(world, b.x, y)) b.y = y;
  }
  function nearest(list, x, y, max = Infinity, predicate = () => true) {
    let best = null,
      d = max;
    for (const q of list) {
      const n = Math.hypot(q.x - x, q.y - y);
      if (n < d && predicate(q)) {
        d = n;
        best = q;
      }
    }
    return best;
  }
  const api = { rng, clamp, makeWorld, collides, move, nearest, TAU };
  root.TideWorld = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
