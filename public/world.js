export function battlefield() {
  const w = {
    name: "CASTLE APPROACH",
    boxes: [],
    spawns: { blue: { x: 0, z: 32 }, red: { x: 0, z: -32 } },
    width: 68,
    depth: 88,
  };
  const box = (x, y, z, sx, sy, sz, color, rx = 0, ry = 0, rz = 0, tag = "") =>
    w.boxes.push({ x, y, z, w: sx, h: sy, d: sz, color, rx, ry, rz, tag });
  box(0, -0.6, 0, 78, 1.2, 100, 0x71816a, 0, 0, 0, "ground");
  box(0, 0.015, 0, 12, 0.04, 80, 0x9a947b, 0, 0, 0, "road");
  for (const team of [-1, 1]) {
    const z = team * 39;
    for (const side of [-1, 1]) {
      box(side * 20, 3, z, 25, 6, 2, 0x858984, 0, 0, 0, "castle");
      box(side * 8.2, 4, z - 2 * team, 5.8, 8, 6, 0x747b79, 0, 0, 0, "tower");
      box(side * 31, 2.5, team * 32, 2, 5, 18, 0x7b817b, 0, 0, 0, "castle");
      for (let i = 0; i < 7; i++)
        box(
          side * (10 + i * 3.6),
          6.6,
          z,
          1.5,
          1.2,
          2.2,
          0x8e9389,
          0,
          0,
          0,
          "battlement",
        );
    }
    box(0, 6.5, z, 11, 2.8, 2, 0x7e8580, 0, 0, 0, "gate");
    for (let i = 0; i < 4; i++) {
      box(
        -22 + i * 14.6,
        0.75,
        team * 22,
        5,
        1.5,
        1.5,
        0x80745d,
        0,
        0,
        0,
        "cover",
      );
    }
    box(-20, 1.4, team * 9, 10, 2.8, 8, 0x83877f, 0, 0, 0, "ruin");
    box(-20, 3.1, team * 9, 10.5, 0.6, 8.5, 0x969b8f);
    box(-12.2, 1.35, team * 9, 7, 0.3, 4, 0xa6a28e, 0, 0, 0.4, "ramp");
    box(20, 0.65, team * 12, 10, 1.3, 2, 0x8b7a64, 0, 0, 0, "cover");
  }
  for (const side of [-1, 1]) {
    box(side * 33, 1, 0, 2, 2, 30, 0x7d8178);
    for (let i = 0; i < 4; i++)
      box(
        side * (13 + i * 5),
        0.7,
        0,
        3.5,
        1.4,
        2,
        0x8d8876,
        0,
        0.15 * side,
        0,
        "cover",
      );
  }
  box(0, -0.04, 0, 13, 0.1, 8, 0x7c8d89, 0, 0, 0, "bridge");
  return w;
}
export function blocked(world, x, z, r = 0.38) {
  return (
    Math.abs(x) > 36 ||
    Math.abs(z) > 43 ||
    world.boxes.some(
      (b) =>
        b.h > 0.6 &&
        b.y + b.h / 2 > 0.7 &&
        b.tag !== "ramp" &&
        Math.abs(x - b.x) < b.w / 2 + r &&
        Math.abs(z - b.z) < b.d / 2 + r,
    )
  );
}
export function lineClear(w, a, b, height = 1.2) {
  for (const o of w.boxes) {
    if (o.y + o.h / 2 < height || o.y - o.h / 2 > height || o.tag === "ramp")
      continue;
    let lo = 0,
      hi = 1;
    for (const [p, d, min, max] of [
      [a.x, b.x - a.x, o.x - o.w / 2, o.x + o.w / 2],
      [a.z, b.z - a.z, o.z - o.d / 2, o.z + o.d / 2],
    ]) {
      if (Math.abs(d) < 1e-8) {
        if (p < min || p > max) {
          hi = -1;
          break;
        }
      } else {
        let t = (min - p) / d,
          q = (max - p) / d;
        if (t > q) [t, q] = [q, t];
        lo = Math.max(lo, t);
        hi = Math.min(hi, q);
      }
    }
    if (hi >= lo && hi > 0 && lo < 1) return false;
  }
  return true;
}
export function route(w, start, target) {
  const step = 1.5;
  if (!w._nav) {
    w._nav = new Set();
    for (let x = -24; x <= 24; x++)
      for (let z = -29; z <= 29; z++)
        if (blocked(w, x * step, z * step, 0.46)) w._nav.add(x + "," + z);
  }
  const key = (x, z) => x + "," + z,
    s = [Math.round(start.x / step), Math.round(start.z / step)],
    queue = [s],
    parents = new Map([[key(...s), null]]);
  let end;
  for (let i = 0; i < queue.length && i < 5000; i++) {
    const p = queue[i];
    if (Math.hypot(p[0] * step - target.x, p[1] * step - target.z) < 2.2) {
      end = p;
      break;
    }
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const n = [p[0] + dx, p[1] + dz],
        k = key(...n);
      if (
        !parents.has(k) &&
        !w._nav.has(k) &&
        Math.abs(n[0]) <= 24 &&
        Math.abs(n[1]) <= 29
      ) {
        parents.set(k, p);
        queue.push(n);
      }
    }
  }
  if (!end) return [];
  const out = [];
  while (parents.get(key(...end))) {
    out.unshift({ x: end[0] * step, z: end[1] * step });
    end = parents.get(key(...end));
  }
  return out;
}
