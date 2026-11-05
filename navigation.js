import { WIDTH, HEIGHT, solid, lineClear } from "./public/shared.js";
export class Navigation {
  constructor(map, clearance = 35) {
    this.clearance = clearance;
    this.map = map;
    this.step = 30;
    this.cols = Math.floor((map.width || WIDTH) / this.step);
    this.rows = Math.floor((map.height || HEIGHT) / this.step);
    this.nodes = new Map();
    for (let y = 1; y < this.rows; y++)
      for (let x = 1; x < this.cols; x++) {
        const p = {
          x: x * this.step,
          y: y * this.step,
          key: y * this.cols + x,
          links: [],
        };
        if (!solid(p.x, p.y, map.walls, this.clearance, map))
          this.nodes.set(p.key, p);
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
        if (
          q &&
          Math.abs(q.x - n.x) <= this.step &&
          lineClear(n, q, map, this.clearance)
        )
          n.links.push(q.key);
      }
  }
  connectedComponent() {
    const seen = new Set();
    let largest = [];
    for (const key of this.nodes.keys()) {
      if (seen.has(key)) continue;
      const q = [key];
      seen.add(key);
      for (let i = 0; i < q.length; i++)
        for (const k of this.nodes.get(q[i]).links)
          if (!seen.has(k)) {
            seen.add(k);
            q.push(k);
          }
      if (q.length > largest.length) largest = q;
    }
    this.reachable = new Set(largest);
    return this.reachable;
  }
  nearby(p) {
    const cx = Math.round(p.x / this.step),
      cy = Math.round(p.y / this.step);
    let best,
      dist = 85;
    for (let y = cy - 3; y <= cy + 3; y++)
      for (let x = cx - 3; x <= cx + 3; x++) {
        const n = this.nodes.get(y * this.cols + x);
        if (!n || (this.reachable && !this.reachable.has(n.key))) continue;
        const d = Math.hypot(n.x - p.x, n.y - p.y);
        if (d < dist && lineClear(p, n, this.map, this.clearance)) {
          best = n;
          dist = d;
        }
      }
    return best;
  }
  nearest(p) {
    let best,
      dist = Infinity;
    for (const n of this.nodes.values()) {
      if (this.reachable && !this.reachable.has(n.key)) continue;
      const d = (n.x - p.x) ** 2 + (n.y - p.y) ** 2;
      if (d < dist && lineClear(p, n, this.map, this.clearance)) {
        dist = d;
        best = n;
      }
    }
    return best;
  }
  path(from, to) {
    if (lineClear(from, to, this.map, this.clearance))
      return [{ x: to.x, y: to.y }];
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
