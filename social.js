import { randomUUID } from "node:crypto";
import { canStand } from "./public/shared.js";
export function teleportRequests() {
  const requests = new Map(),
    cooldowns = new Map();
  function prune(now) {
    for (const [id, r] of requests) if (r.expires <= now) requests.delete(id);
    for (const [id, t] of cooldowns) if (t + 30000 < now) cooldowns.delete(id);
  }
  function request(from, to, now) {
    prune(now);
    if (!to || to.id === from.id) throw Error("Choose another online player.");
    if (
      from.party ||
      to.party ||
      from.vehicle ||
      to.vehicle ||
      from.ragdoll ||
      to.ragdoll
    )
      throw Error("Both players need to be free and on foot.");
    if (cooldowns.has(from.id) && now - cooldowns.get(from.id) < 10000)
      throw Error("Wait a moment before requesting again.");
    if (requests.size >= 256) throw Error("Too many pending requests.");
    for (const r of requests.values())
      if (r.from === from.id && r.to === to.id) return r;
    const r = {
      id: randomUUID(),
      from: from.id,
      to: to.id,
      name: from.username,
      expires: now + 30000,
    };
    requests.set(r.id, r);
    cooldowns.set(from.id, now);
    return r;
  }
  function incoming(id, now) {
    prune(now);
    return [...requests.values()].filter((r) => r.to === id);
  }
  function respond(id, target, accept, players, now) {
    prune(now);
    const r = requests.get(id);
    if (!r || r.to !== target.id) throw Error("Teleport request expired.");
    requests.delete(id);
    if (!accept) return null;
    const from = players.get(r.from);
    if (!from) throw Error("Player went offline.");
    if (
      from.party ||
      target.party ||
      from.vehicle ||
      target.vehicle ||
      from.ragdoll ||
      target.ragdoll
    )
      throw Error("Both players need to be free and on foot.");
    const point = [
      [2, 0],
      [-2, 0],
      [0, 2],
      [0, -2],
      [3, 3],
    ]
      .map(([x, z]) => ({ x: target.x + x, z: target.z + z }))
      .find((p) => canStand(p.x, p.z));
    if (!point) throw Error("No safe space near this player.");
    Object.assign(from, point, { vx: 0, vz: 0, input: {}, y: 0 });
    return from;
  }
  function disconnect(id) {
    for (const [key, r] of requests)
      if (r.from === id || r.to === id) requests.delete(key);
    cooldowns.delete(id);
  }
  return { request, incoming, respond, disconnect };
}
