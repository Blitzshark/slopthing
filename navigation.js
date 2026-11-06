import { WORLD_W, WORLD_H, segmentHit } from "./public/rail-shared.js";
export class Navigator {
  constructor(colliders) {
    this.cell = 24;
    this.cols = Math.ceil(WORLD_W / 24);
    this.rows = Math.ceil(WORLD_H / 24);
    this.colliders = colliders;
    this.blocked = new Uint8Array(this.cols * this.rows);
    for (const r of colliders) {
      const x0 = Math.max(0, Math.floor((r.x - 16) / 24)),
        x1 = Math.min(this.cols - 1, Math.floor((r.x + r.w + 16) / 24)),
        y0 = Math.max(0, Math.floor((r.y - 16) / 24)),
        y1 = Math.min(this.rows - 1, Math.floor((r.y + r.h + 16) / 24));
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const cx = x * 24 + 12,
            cy = y * 24 + 12;
          if (
            cx > r.x - 16 &&
            cx < r.x + r.w + 16 &&
            cy > r.y - 16 &&
            cy < r.y + r.h + 16
          )
            this.blocked[y * this.cols + x] = 1;
        }
    }
  }
  clear(a, b) {
    return !this.colliders.some(
      (r) =>
        segmentHit(a, b, {
          x: r.x - 16,
          y: r.y - 16,
          w: r.w + 32,
          h: r.h + 32,
        }) !== null,
    );
  }
  nearest(p) {
    const x = Math.max(0, Math.min(this.cols - 1, Math.floor(p.x / 24))),
      y = Math.max(0, Math.min(this.rows - 1, Math.floor(p.y / 24)));
    for (let radius = 0; radius < 5; radius++)
      for (let dy = -radius; dy <= radius; dy++)
        for (let dx = -radius; dx <= radius; dx++) {
          const X = x + dx,
            Y = y + dy,
            id = Y * this.cols + X;
          if (
            X >= 0 &&
            Y >= 0 &&
            X < this.cols &&
            Y < this.rows &&
            !this.blocked[id]
          )
            return id;
        }
    return -1;
  }
  path(a, b) {
    const start = this.nearest(a),
      end = this.nearest(b);
    if (start < 0 || end < 0) return [];
    const costs = new Map([[start, 0]]),
      parent = new Map(),
      heap = [];
    const heuristic = (id) =>
      Math.abs((id % this.cols) - (end % this.cols)) +
      Math.abs(Math.floor(id / this.cols) - Math.floor(end / this.cols));
    const push = (id, score) => {
      let i = heap.length;
      heap.push({ id, score });
      while (i) {
        const p = (i - 1) >> 1;
        if (heap[p].score <= score) break;
        [heap[p], heap[i]] = [heap[i], heap[p]];
        i = p;
      }
    };
    const pop = () => {
      const top = heap[0],
        last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        let i = 0;
        while (true) {
          let j = i * 2 + 1;
          if (j >= heap.length) break;
          if (j + 1 < heap.length && heap[j + 1].score < heap[j].score) j++;
          if (heap[i].score <= heap[j].score) break;
          [heap[i], heap[j]] = [heap[j], heap[i]];
          i = j;
        }
      }
      return top.id;
    };
    push(start, heuristic(start));
    let steps = 0;
    const visited = new Set();
    while (heap.length && steps++ < 5000) {
      const id = pop();
      if (id === end) {
        const path = [];
        let n = end;
        while (n !== start) {
          path.unshift({
            x: (n % this.cols) * 24 + 12,
            y: Math.floor(n / this.cols) * 24 + 12,
          });
          n = parent.get(n);
          if (n === undefined) return [];
        }
        return path;
      }
      if (visited.has(id)) continue;
      visited.add(id);
      const x = id % this.cols,
        y = Math.floor(id / this.cols);
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const X = x + dx,
          Y = y + dy,
          next = Y * this.cols + X;
        if (
          X < 0 ||
          Y < 0 ||
          X >= this.cols ||
          Y >= this.rows ||
          this.blocked[next]
        )
          continue;
        const cost = costs.get(id) + 1;
        if (cost < (costs.get(next) ?? Infinity)) {
          costs.set(next, cost);
          parent.set(next, id);
          push(next, cost + heuristic(next));
        }
      }
    }
    return [];
  }
}
