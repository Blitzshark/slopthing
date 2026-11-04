import { WIDTH, HEIGHT, solid, lineClear } from "./public/shared.js";
export class Navigation {
  constructor(map) {
    this.map = map;
    this.step = 60;
    this.cols = Math.floor((map.width || WIDTH) / 60);
    this.rows = Math.floor((map.height || HEIGHT) / 60);
    this.nodes = new Map();
    for (let y = 1; y < this.rows; y++)
      for (let x = 1; x < this.cols; x++) {
        const p = { x: x * 60, y: y * 60, key: y * this.cols + x, links: [] };
        if (!solid(p.x, p.y, map.walls, 23, map)) this.nodes.set(p.key, p);
      }
    for (const n of this.nodes.values())
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [1, 1],
        [-1, 1],
        [1, -1],
        [-1, -1],
      ]) {
        const q = this.nodes.get(n.key + dy * this.cols + dx);
        if (q && Math.abs(q.x - n.x) <= 60 && lineClear(n, q, map, 22))
          n.links.push(q.key);
      }
  }
  nearest(p) {
    let best,
      dist = Infinity;
    for (const n of this.nodes.values()) {
      const d = (n.x - p.x) ** 2 + (n.y - p.y) ** 2;
      if (d < dist && lineClear(p, n, this.map, 20)) {
        dist = d;
        best = n;
      }
    }
    return best;
  }
  path(from, to) {
    if (lineClear(from, to, this.map, 22)) return [{ x: to.x, y: to.y }];
    const start = this.nearest(from),
      goal = this.nearest(to);
    if (!start || !goal) return [];
    const open = [start.key],
      cost = new Map([[start.key, 0]]),
      came = new Map(),
      closed = new Set();
    let found = false;
    while (open.length) {
      let index = 0,
        min = Infinity;
      for (let i = 0; i < open.length; i++) {
        const n = this.nodes.get(open[i]),
          value = cost.get(n.key) + Math.hypot(n.x - goal.x, n.y - goal.y);
        if (value < min) {
          min = value;
          index = i;
        }
      }
      const key = open.splice(index, 1)[0],
        n = this.nodes.get(key);
      if (key === goal.key) {
        found = true;
        break;
      }
      if (closed.has(key)) continue;
      closed.add(key);
      for (const k of n.links) {
        if (closed.has(k)) continue;
        const q = this.nodes.get(k),
          next = cost.get(key) + Math.hypot(q.x - n.x, q.y - n.y);
        if (next < (cost.get(k) ?? Infinity)) {
          cost.set(k, next);
          came.set(k, key);
          if (!open.includes(k)) open.push(k);
        }
      }
    }
    if (!found) return [];
    const path = [{ x: to.x, y: to.y }];
    let k = goal.key;
    while (k !== start.key) {
      path.push(this.nodes.get(k));
      k = came.get(k);
      if (k === undefined) return [];
    }
    path.reverse();
    return path;
  }
}
