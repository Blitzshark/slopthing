import { aim } from "./public/shared.js";
import { mapInfo } from "./public/maps.js";
export function navigationPath(map, from, to) {
  const boxes = mapInfo(map).boxes.filter((b) => (b.base || 0) < 1.8),
    step = 2,
    cell = (p) => [
      Math.max(1, Math.min(33, Math.round((p.x + 34) / step))),
      Math.max(1, Math.min(33, Math.round((p.z + 34) / step))),
    ],
    key = (x, z) => x + z * 35,
    rawStart = cell(from),
    rawEnd = cell(to);
  const free = (x, z) =>
    x >= 1 &&
    z >= 1 &&
    x <= 33 &&
    z <= 33 &&
    !boxes.some(
      (b) =>
        Math.abs(x * step - 34 - b.x) < b.w / 2 + 0.5 &&
        Math.abs(z * step - 34 - b.z) < b.d / 2 + 0.5,
    );
  const nearest = ([x, z]) => {
    if (free(x, z)) return [x, z];
    for (let r = 1; r <= 3; r++) {
      const options = [];
      for (let dx = -r; dx <= r; dx++)
        for (let dz = -r; dz <= r; dz++)
          if (free(x + dx, z + dz)) options.push([x + dx, z + dz]);
      if (options.length)
        return options.sort(
          (a, b) =>
            Math.hypot(a[0] - x, a[1] - z) - Math.hypot(b[0] - x, b[1] - z),
        )[0];
    }
    return null;
  };
  const start = nearest(rawStart),
    end = nearest(rawEnd);
  if (!start || !end) return [];
  const open = [start],
    seen = new Map([[key(...start), null]]);
  let found = start;
  while (open.length) {
    const cur = open.shift();
    found = cur;
    if (cur[0] === end[0] && cur[1] === end[1]) break;
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const x = cur[0] + dx,
        z = cur[1] + dz,
        k = key(x, z);
      if (x < 1 || z < 1 || x > 33 || z > 33 || seen.has(k) || !free(x, z))
        continue;
      seen.set(k, cur);
      open.push([x, z]);
    }
  }
  if (found[0] !== end[0] || found[1] !== end[1]) return [];
  const result = [];
  while (found) {
    result.unshift({ x: found[0] * step - 34, z: found[1] * step - 34 });
    found = seen.get(key(...found));
  }
  return result.slice(1);
}
export function botInput(p, players, round, time, wallHit) {
  const enemies = players.filter(
      (t) => !t.inLobby && t.health > 0 && t.team !== p.team && !t.cloaked,
    ),
    visible = enemies
      .filter((t) => {
        const d = aim(Math.atan2(p.x - t.x, p.z - t.z), 0);
        return (
          wallHit(
            { x: p.x, y: p.y + 1.45, z: p.z },
            d,
            Math.hypot(t.x - p.x, t.z - p.z),
          ) === null
        );
      })
      .sort(
        (a, b) =>
          Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z),
      );
  const target = visible[0];
  if (p.target !== target?.id) {
    p.target = target?.id;
    p.reactAt = time + 0.95 + Math.random() * 0.55;
  }
  let goal = target || enemies[0] || { x: 0, z: 0 },
    interact = false;
  const bomb = round.bomb;
  if (round.mode === "secure" && !target) {
    const [x, z] = mapInfo(round.mapId).secure;
    goal = { x, z };
  }
  if (round.mode === "bomb" && bomb) {
    if (bomb.armed && p.team === 1) {
      goal = { x: bomb.site[0], z: bomb.site[1] };
      interact = Math.hypot(p.x - goal.x, p.z - goal.z) < 2.4;
    } else if (bomb.carrier === p.id) {
      const site = mapInfo(round.mapId).sites[p.botIndex % 2];
      goal = { x: site[0], z: site[1] };
      interact = Math.hypot(p.x - goal.x, p.z - goal.z) < 3.2;
    } else if (bomb.dropped && p.team === 0) goal = bomb.dropped;
    else if (!target) {
      const site = mapInfo(round.mapId).sites[p.botIndex % 2];
      goal = { x: site[0], z: site[1] };
    }
  }
  let dx = 0,
    dz = 0;
  if (
    !interact &&
    (!target || Math.hypot(p.x - target.x, p.z - target.z) > 15)
  ) {
    if (!p.pathAt || time > p.pathAt) {
      p.path = navigationPath(round.mapId, p, goal);
      p.pathAt = time + 1.5;
    }
    while (
      p.path?.length &&
      Math.hypot(p.path[0].x - p.x, p.path[0].z - p.z) < 0.7
    )
      p.path.shift();
    const point = p.path?.[0];
    if (point) {
      const len = Math.hypot(point.x - p.x, point.z - p.z) || 1;
      dx = (point.x - p.x) / len;
      dz = (point.z - p.z) / len;
    }
  }
  const desired = target
    ? Math.atan2(p.x - target.x, p.z - target.z)
    : dx || dz
      ? Math.atan2(-dx, -dz)
      : p.yaw;
  const delta = Math.atan2(
    Math.sin(desired - p.yaw),
    Math.cos(desired - p.yaw),
  );
  const yaw = p.yaw + Math.max(-0.075, Math.min(0.075, delta));
  const error = Math.sin(time * 2.1 + p.botIndex) * 0.055;
  return {
    type: "input",
    seq: ++p.received,
    x: dx * Math.cos(yaw) - dz * Math.sin(yaw),
    z: dz * Math.cos(yaw) + dx * Math.sin(yaw),
    yaw: yaw + error * 0.38,
    pitch: target
      ? Math.atan2(
          target.y + 1.1 - (p.y + 1.62),
          Math.hypot(target.x - p.x, target.z - p.z),
        ) + error
      : 0,
    weapon: p.weapon,
    interact,
    fire:
      !!target &&
      time > p.reactAt &&
      Math.abs(delta) < 0.18 &&
      Math.sin(time * 2.8 + p.botIndex) > 0.18,
  };
}
