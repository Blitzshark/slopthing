import { aim } from "./public/shared.js";
import { mapInfo } from "./public/maps.js";
// Use standing-player clearance for both nodes and the edges between them.
// Checking nodes alone misses thin walls between two otherwise empty cells.
const navigation = new Map();
function navigationFor(map) {
  if (navigation.has(map)) return navigation.get(map);
  const boxes = mapInfo(map).boxes.filter((b) => (b.base || 0) <= 1.7);
  const clear = (a, b, radius = 0.5) =>
    !boxes.some((box) => {
      let lo = 0,
        hi = 1;
      for (const [axis, half] of [
        ["x", box.w / 2 + radius],
        ["z", box.d / 2 + radius],
      ]) {
        const delta = b[axis] - a[axis],
          min = box[axis] - half,
          max = box[axis] + half;
        if (Math.abs(delta) < 1e-8) {
          if (a[axis] < min || a[axis] > max) return false;
        } else {
          const t1 = (min - a[axis]) / delta,
            t2 = (max - a[axis]) / delta;
          lo = Math.max(lo, Math.min(t1, t2));
          hi = Math.min(hi, Math.max(t1, t2));
          if (lo > hi) return false;
        }
      }
      return lo <= hi;
    });
  const nodes = new Map();
  const key = (x, z) => `${x},${z}`;
  for (let x = -38; x <= 38; x++)
    for (let z = -38; z <= 38; z++) {
      const p = { x, z };
      if (clear(p, p)) nodes.set(key(x, z), p);
    }
  const edges = new Map();
  for (const [id, p] of nodes) {
    edges.set(
      id,
      [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]
        .map(([dx, dz]) => key(p.x + dx, p.z + dz))
        .filter((id) => nodes.has(id) && clear(p, nodes.get(id))),
    );
  }
  const result = { nodes, edges, clear };
  navigation.set(map, result);
  return result;
}
export function navigationPath(map, from, to) {
  const { nodes, edges, clear } = navigationFor(map);
  if (clear(from, to)) return [{ x: to.x, z: to.z }];
  const nearest = (p, start = false) =>
    [...nodes.entries()]
      .filter(
        ([, n]) =>
          Math.abs(n.x - p.x) <= 4 &&
          Math.abs(n.z - p.z) <= 4 &&
          (!start || clear(p, n, 0.35)),
      )
      .sort(
        ([, a], [, b]) =>
          Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z),
      )[0]?.[0];
  const start = nearest(from, true),
    end = nearest(to);
  if (!start || !end) return [];
  const queue = [start],
    seen = new Map([[start, null]]);
  for (let i = 0; i < queue.length && !seen.has(end); i++) {
    for (const next of edges.get(queue[i]))
      if (!seen.has(next)) {
        seen.set(next, queue[i]);
        queue.push(next);
      }
  }
  if (!seen.has(end)) return [];
  const route = clear(nodes.get(end), to) ? [{ x: to.x, z: to.z }] : [];
  for (let id = end; id !== null; id = seen.get(id))
    route.unshift(nodes.get(id));
  // Skip only waypoints that can actually be reached without cutting a corner.
  const result = [];
  let point = from;
  for (let i = 0; i < route.length;) {
    let next = i;
    while (next + 1 < route.length && clear(point, route[next + 1])) next++;
    result.push({ ...route[next] });
    point = route[next];
    i = next + 1;
  }
  return result;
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
    interact = false,
    objective = false;
  const bomb = round.bomb;
  if (round.mode === "secure" && !target) {
    const [x, z] = mapInfo(round.mapId).secure;
    goal = { x, z };
  }
  if (round.mode === "bomb" && bomb) {
    if (bomb.armed && p.team === 1) {
      objective = true;
      goal = { x: bomb.site[0], z: bomb.site[1] };
      interact = Math.hypot(p.x - goal.x, p.z - goal.z) < 2.4;
    } else if (bomb.carrier === p.id) {
      objective = true;
      const site = mapInfo(round.mapId).sites[p.botIndex % 2];
      goal = { x: site[0], z: site[1] };
      interact = Math.hypot(p.x - goal.x, p.z - goal.z) < 3.2;
    } else if (bomb.dropped && p.team === 0) {
      objective = true;
      goal = bomb.dropped;
    } else if (!target) {
      const site = mapInfo(round.mapId).sites[p.botIndex % 2];
      goal = { x: site[0], z: site[1] };
    }
  }
  let dx = 0,
    dz = 0;
  if (
    !interact &&
    (objective || !target || Math.hypot(p.x - target.x, p.z - target.z) > 15)
  ) {
    if (
      !p.pathAt ||
      time > p.pathAt ||
      !p.pathGoal ||
      Math.hypot(goal.x - p.pathGoal.x, goal.z - p.pathGoal.z) > 2 ||
      (p.path?.[0] && !navigationFor(round.mapId).clear(p, p.path[0]))
    ) {
      p.path = navigationPath(round.mapId, p, goal);
      p.pathAt = time + 1.5;
      p.pathGoal = { x: goal.x, z: goal.z };
    }
    while (
      p.path?.length &&
      Math.hypot(p.path[0].x - p.x, p.path[0].z - p.z) < 0.12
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
  const turn = p.yaw + Math.max(-0.075, Math.min(0.075, delta));
  const error = Math.sin(time * 2.1 + p.botIndex) * 0.055;
  const yaw = turn + error * 0.38;
  return {
    type: "input",
    seq: ++p.received,
    x: dx * Math.cos(yaw) - dz * Math.sin(yaw),
    z: dz * Math.cos(yaw) + dx * Math.sin(yaw),
    yaw,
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
      !interact &&
      time > p.reactAt &&
      Math.abs(delta) < 0.18 &&
      Math.sin(time * 2.8 + p.botIndex) > 0.18,
  };
}
