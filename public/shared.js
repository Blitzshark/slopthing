export const W = 1440,
  H = 980,
  R = 18,
  TICK = 1 / 60,
  ROUND = 90;
export const COLORS = [
  "#f6bc54",
  "#76c9d5",
  "#e59caa",
  "#b5a1ed",
  "#9bca8a",
  "#f49d65",
];
export const BINDS = {
  up: "KeyW",
  left: "KeyA",
  down: "KeyS",
  right: "KeyD",
  dash: "Space",
  interact: "KeyE",
};
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export const cleanName = (s) =>
  typeof s === "string"
    ? s
        .replace(/[<>\x00-\x1f]/g, "")
        .trim()
        .slice(0, 16)
    : "Thief";
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const box = (x, y, w, h, kind = "counter") => ({ x, y, w, h, kind });
export const MAPS = [
  {
    name: "MIDNIGHT BANK",
    accent: "#d5af67",
    floor: "#334541",
    tile: "#3a4d47",
    wall: "#748c7b",
    van: { x: 210, y: 870 },
    vault: { x: 720, y: 175 },
    spawn: { x: 330, y: 820 },
    obstacles: [
      box(210, 335, 190, 66),
      box(1210, 335, 190, 66),
      box(465, 480, 28, 260, "wall"),
      box(975, 480, 28, 260, "wall"),
      box(720, 600, 290, 60),
      box(575, 325, 52, 52, "plant"),
      box(865, 325, 52, 52, "plant"),
      box(250, 675, 150, 55, "sofa"),
      box(1190, 675, 150, 55, "sofa"),
      box(675, 855, 170, 38, "car"),
      box(1120, 860, 190, 42, "car"),
    ],
    caches: [
      { x: 215, y: 180 },
      { x: 1225, y: 180 },
      { x: 245, y: 485 },
      { x: 1195, y: 485 },
      { x: 720, y: 390 },
      { x: 720, y: 735 },
      { x: 1090, y: 735 },
    ],
    patrol: [
      { x: 680, y: 310 },
      { x: 300, y: 540 },
      { x: 1140, y: 570 },
    ],
    lasers: [box(720, 475, 265, 8, "laser")],
  },
  {
    name: "THE GILDED GALLERY",
    accent: "#b7acdf",
    floor: "#3d3c51",
    tile: "#45435a",
    wall: "#91879f",
    van: { x: 1220, y: 870 },
    vault: { x: 230, y: 170 },
    spawn: { x: 1100, y: 810 },
    obstacles: [
      box(460, 235, 32, 210, "wall"),
      box(460, 680, 32, 200, "wall"),
      box(980, 480, 32, 350, "wall"),
      box(710, 270, 95, 80, "art"),
      box(710, 710, 95, 80, "art"),
      box(230, 440, 115, 70, "art"),
      box(1225, 430, 115, 70, "art"),
      box(710, 495, 145, 95, "art"),
      box(370, 860, 190, 42, "car"),
    ],
    caches: [
      { x: 200, y: 625 },
      { x: 690, y: 150 },
      { x: 1240, y: 160 },
      { x: 1240, y: 630 },
      { x: 555, y: 480 },
      { x: 835, y: 480 },
      { x: 720, y: 830 },
    ],
    patrol: [
      { x: 320, y: 350 },
      { x: 770, y: 370 },
      { x: 1130, y: 590 },
    ],
    lasers: [box(460, 450, 8, 160, "laser"), box(995, 720, 170, 8, "laser")],
  },
  {
    name: "NEON EXCHANGE",
    accent: "#71cfce",
    floor: "#293e4d",
    tile: "#304656",
    wall: "#6d8793",
    van: { x: 210, y: 870 },
    vault: { x: 1190, y: 175 },
    spawn: { x: 340, y: 820 },
    obstacles: [
      box(270, 310, 200, 60),
      box(760, 310, 200, 60),
      box(1175, 455, 210, 55),
      box(270, 590, 200, 60),
      box(760, 590, 200, 60),
      box(505, 460, 34, 200, "wall"),
      box(995, 630, 34, 150, "wall"),
      box(590, 160, 70, 65, "plant"),
      box(1050, 820, 190, 42, "car"),
    ],
    caches: [
      { x: 210, y: 175 },
      { x: 740, y: 175 },
      { x: 1200, y: 320 },
      { x: 250, y: 450 },
      { x: 735, y: 450 },
      { x: 1210, y: 650 },
      { x: 710, y: 790 },
    ],
    patrol: [
      { x: 1080, y: 290 },
      { x: 720, y: 485 },
      { x: 340, y: 520 },
    ],
    lasers: [box(700, 700, 240, 8, "laser"), box(1015, 330, 8, 150, "laser")],
  },
];
export function command(v) {
  if (!v || !Number.isSafeInteger(v.s) || v.s < 1) return null;
  let x = Number.isFinite(v.x) ? clamp(v.x, -1, 1) : 0,
    y = Number.isFinite(v.y) ? clamp(v.y, -1, 1) : 0;
  const n = Math.hypot(x, y);
  if (n > 1) {
    x /= n;
    y /= n;
  }
  return { s: v.s, x, y, d: v.d === true, e: v.e === true };
}
export const load = (p) => (p.bag || []).reduce((n, v) => n + v.weight, 0);
export const value = (p) => (p.bag || []).reduce((n, v) => n + v.value, 0);
export function blocked(x, y, map, r = R) {
  return (
    x < 50 + r ||
    y < 70 + r ||
    x > W - 50 - r ||
    y > H - 40 - r ||
    map.obstacles.some(
      (o) => Math.abs(x - o.x) < o.w / 2 + r && Math.abs(y - o.y) < o.h / 2 + r,
    )
  );
}
export function collide(p, map, r = R) {
  p.x = clamp(p.x, 50 + r, W - 50 - r);
  p.y = clamp(p.y, 70 + r, H - 40 - r);
  for (const o of map.obstacles) {
    const dx = p.x - clamp(p.x, o.x - o.w / 2, o.x + o.w / 2),
      dy = p.y - clamp(p.y, o.y - o.h / 2, o.y + o.h / 2),
      n = Math.hypot(dx, dy);
    if (n >= r) continue;
    if (n > 0.001) {
      p.x += (dx / n) * (r - n + 0.02);
      p.y += (dy / n) * (r - n + 0.02);
    } else {
      const ex = o.w / 2 - Math.abs(p.x - o.x),
        ey = o.h / 2 - Math.abs(p.y - o.y);
      if (ex < ey) p.x += (p.x < o.x ? -1 : 1) * (ex + r + 0.02);
      else p.y += (p.y < o.y ? -1 : 1) * (ey + r + 0.02);
    }
  }
}
export function rayDistance(x, y, dx, dy, range, map) {
  let hit = range;
  for (const o of map.obstacles) {
    let lo = 0,
      hi = hit;
    for (const [p, d, min, max] of [
      [x, dx, o.x - o.w / 2, o.x + o.w / 2],
      [y, dy, o.y - o.h / 2, o.y + o.h / 2],
    ]) {
      if (Math.abs(d) < 1e-8) {
        if (p < min || p > max) {
          hi = -1;
          break;
        }
      } else {
        let a = (min - p) / d,
          b = (max - p) / d;
        if (a > b) [a, b] = [b, a];
        lo = Math.max(lo, a);
        hi = Math.min(hi, b);
      }
    }
    if (hi >= lo && lo >= 0) hit = Math.min(hit, lo);
  }
  return hit;
}
export const clearLine = (a, b, map) => {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    n = Math.hypot(dx, dy);
  return n < 1 || rayDistance(a.x, a.y, dx / n, dy / n, n, map) >= n - 0.5;
};
export const laserActive = (i, t, alarm) =>
  (t + i * 1.35) % (alarm ? 3.2 : 4.6) < (alarm ? 1.4 : 1.6);
export function move(p, c, dt, map, t) {
  if (Math.hypot(c.x, c.y) > 0.1) {
    p.fx = c.x;
    p.fy = c.y;
  }
  if (c.d && p.stunUntil <= t && p.dashReady <= t) {
    p.dashUntil = t + 0.19;
    p.dashReady = t + 2.4;
    p.dx = p.fx || 0;
    p.dy = p.fy || 1;
  }
  let speed = 245 - load(p) * 4;
  if (p.stunUntil > t) speed = 0;
  const dash = p.dashUntil > t && p.stunUntil <= t,
    tx = dash ? p.dx * 760 : c.x * speed,
    ty = dash ? p.dy * 760 : c.y * speed,
    k = 1 - Math.exp(-(dash ? 42 : 19) * dt);
  p.vx += (tx - p.vx) * k;
  p.vy += (ty - p.vy) * k;
  p.kx *= Math.exp(-7 * dt);
  p.ky *= Math.exp(-7 * dt);
  p.x += (p.vx + p.kx) * dt;
  p.y += (p.vy + p.ky) * dt;
  collide(p, map);
}
// Static route grid is built once per room/map; direct paths avoid searching.
export class Navigator {
  constructor(map) {
    this.map = map;
    this.size = 52;
    this.cols = Math.ceil(W / 52);
    this.rows = Math.ceil(H / 52);
    this.nodes = Array.from({ length: this.cols * this.rows }, (_, i) => {
      const x = ((i % this.cols) + 0.5) * 52,
        y = (Math.floor(i / this.cols) + 0.5) * 52;
      return { x, y, open: !blocked(x, y, map, 22) };
    });
  }
  nearest(p) {
    let best = -1,
      d = Infinity;
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (n.open) {
        const q = dist(n, p);
        if (q < d) {
          d = q;
          best = i;
        }
      }
    }
    return best;
  }
  route(a, b) {
    if (
      clearLine(a, b, this.map) &&
      !this.map.obstacles.some((o) => {
        const expanded = { obstacles: [{ ...o, w: o.w + 42, h: o.h + 42 }] };
        return !clearLine(a, b, expanded);
      })
    )
      return [b];
    const start = this.nearest(a),
      goal = this.nearest(b);
    if (start < 0 || goal < 0) return [];
    const open = new Set([start]),
      came = new Map(),
      g = new Map([[start, 0]]),
      f = new Map([[start, dist(this.nodes[start], this.nodes[goal])]]);
    let steps = 0;
    while (open.size && steps++ < this.nodes.length) {
      let cur = -1,
        best = Infinity;
      for (const n of open)
        if (f.get(n) < best) {
          best = f.get(n);
          cur = n;
        }
      if (cur === goal) {
        const path = [b];
        while (cur !== start) {
          path.unshift(this.nodes[cur]);
          cur = came.get(cur);
        }
        return path;
      }
      open.delete(cur);
      const col = cur % this.cols,
        row = Math.floor(cur / this.cols);
      for (const [dc, dr] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const x = col + dc,
          y = row + dr;
        if (x < 0 || x >= this.cols || y < 0 || y >= this.rows) continue;
        const next = y * this.cols + x;
        if (!this.nodes[next].open) continue;
        const cost = g.get(cur) + 52;
        if (cost < (g.get(next) ?? Infinity)) {
          came.set(next, cur);
          g.set(next, cost);
          f.set(next, cost + dist(this.nodes[next], this.nodes[goal]));
          open.add(next);
        }
      }
    }
    return [];
  }
}
