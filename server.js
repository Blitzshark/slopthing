import { DUMMIES, COMBAT_ZONE, inCombat, wallHit } from "./public/training.js";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";
import { STEP, WEAPON, spawn, move, aim, raySphere } from "./public/shared.js";
const root = fileURLToPath(new URL("./", import.meta.url));
const routes = new Map([
  ["/assets/pistol.json", ["public/assets/pistol.json", "application/json"]],
  ["/", ["public/index.html", "text/html"]],
  ...["game.js", "shared.js", "viewmodel.js", "training.js", "range.js"].map(
    (f) => ["/" + f, ["public/" + f, "text/javascript"]],
  ),
  ["/style.css", ["public/style.css", "text/css"]],
  [
    "/vendor/environment.js",
    [
      "node_modules/three/examples/jsm/environments/RoomEnvironment.js",
      "text/javascript",
    ],
  ],
  [
    "/vendor/three.js",
    ["node_modules/three/build/three.module.js", "text/javascript"],
  ],
  [
    "/vendor/three.core.js",
    ["node_modules/three/build/three.core.js", "text/javascript"],
  ],
]);
export function createGameServer() {
  const players = new Map(),
    bullets = [];
  const entities = new Map(
    DUMMIES.map((d) => [
      d.id,
      {
        ...spawn(),
        ...d,
        y: 0,
        kind: "dummy",
        health: 100,
        ammo: WEAPON.magazine,
        respawnAt: 0,
      },
    ]),
  );
  entities.set("training-bot", {
    ...spawn(),
    id: "training-bot",
    x: 25,
    z: -22,
    y: 0,
    kind: "bot",
    health: 100,
    ammo: WEAPON.magazine,
    respawnAt: 0,
    nextFire: 0,
    reloadUntil: 0,
    target: null,
    reactionAt: 0,
  });
  let time = 0,
    serial = 0;
  const server = createServer(async (req, res) => {
    if (req.url === "/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(
        JSON.stringify({ ok: true, version: "2.1.0", players: players.size }),
      );
    }
    const entry = routes.get(req.url?.split("?")[0]);
    if (!entry) {
      res.writeHead(404);
      return res.end("Not found");
    }
    try {
      const data = await readFile(root + entry[0]);
      res.writeHead(200, {
        "Content-Type": entry[1],
        "Cache-Control": "no-cache",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(data);
    } catch {
      res.writeHead(500);
      res.end("Unavailable");
    }
  });
  const wss = new WebSocketServer({ server, maxPayload: 4096 });
  const send = (ws, data) => {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
  };
  const broadcast = (data) => {
    for (const p of players.values()) send(p.ws, data);
  };
  function fire(p, bot = false) {
    if (p.health <= 0 || p.reloadUntil || time < p.nextFire || !p.ammo) return;
    p.ammo--;
    p.nextFire = time + WEAPON.interval;
    const direction = aim(p.yaw, p.pitch);
    if (bot) {
      const spread = 0.055;
      direction.x += Math.sin(time * 7.3) * spread;
      direction.y += Math.cos(time * 5.1) * spread;
      const length = Math.hypot(direction.x, direction.y, direction.z);
      for (const axis of ["x", "y", "z"]) direction[axis] /= length;
    }
    const origin = { x: p.x, y: p.y + (p.crouch ? 1.15 : 1.62), z: p.z };
    const bullet = {
      id: ++serial,
      owner: p.id,
      origin,
      direction,
      distance: 0,
      bot,
    };
    bullets.push(bullet);
    broadcast({ type: "shot", ...bullet });
  }
  wss.on("connection", (ws, req) => {
    const origin = req.headers.origin;
    if (
      origin &&
      origin !== `http://${req.headers.host}` &&
      origin !== `https://${req.headers.host}`
    )
      return ws.close(1008, "Invalid origin");
    if (players.size >= 24) return ws.close(1013, "Server full");
    const id = randomUUID(),
      p = {
        ...spawn(players.size),
        id,
        ws,
        health: 100,
        ammo: WEAPON.magazine,
        nextFire: 0,
        reloadUntil: 0,
        respawnAt: 0,
        seq: 0,
        received: 0,
        queue: [],
        budget: 0,
        inspectAt: -10,
        messages: 0,
        window: time,
        trigger: false,
      };
    players.set(id, p);
    send(ws, { type: "welcome", id, state: state(p) });
    ws.on("message", (raw) => {
      if (time - p.window >= 1) {
        p.window = time;
        p.messages = 0;
      }
      if (++p.messages > 160) return ws.close(1008, "Rate limit");
      let m;
      try {
        m = JSON.parse(raw.toString());
      } catch {
        return;
      }
      if (!m || typeof m !== "object") return;
      if (
        m.type === "input" &&
        Number.isSafeInteger(m.seq) &&
        m.seq > p.received &&
        m.seq <= p.received + 180 &&
        p.queue.length < 12 &&
        [m.x, m.z, m.yaw, m.pitch].every(Number.isFinite)
      ) {
        p.received = m.seq;
        p.queue.push({
          ...m,
          x: Math.max(-1, Math.min(1, m.x)),
          z: Math.max(-1, Math.min(1, m.z)),
        });
      }
      if (
        m.type === "reload" &&
        p.health > 0 &&
        p.ammo < WEAPON.magazine &&
        !p.reloadUntil
      )
        p.reloadUntil = time + WEAPON.reload;
      if (m.type === "inspect") {
        p.inspectAt = time;
        broadcast({ type: "inspect", id });
      }
    });
    ws.on("close", () => players.delete(id));
    ws.on("error", () => {});
  });
  function state(p) {
    return {
      id: p.id,
      kind: p.kind || "player",
      engaged: !!p.target,
      x: p.x,
      y: p.y,
      z: p.z,
      vx: p.vx,
      vy: p.vy,
      vz: p.vz,
      yaw: p.yaw,
      pitch: p.pitch,
      grounded: p.grounded,
      crouch: p.crouch,
      jumpHeld: p.jumpHeld,
      health: p.health,
      ammo: p.ammo,
      reload: p.reloadUntil ? Math.max(0, p.reloadUntil - time) : 0,
      seq: p.seq,
    };
  }
  const timer = setInterval(() => {
    time += STEP;
    for (const p of players.values()) {
      if (p.health <= 0 && time >= p.respawnAt) {
        Object.assign(p, spawn(serial++), {
          health: 100,
          ammo: WEAPON.magazine,
          reloadUntil: 0,
          trigger: false,
        });
        p.queue = [];
        p.seq = p.received;
        send(p.ws, { type: "respawn", state: state(p) });
      }
      if (p.reloadUntil && time >= p.reloadUntil) {
        p.ammo = WEAPON.magazine;
        p.reloadUntil = 0;
      }
      p.budget = Math.min(0.12, p.budget + STEP);
      while (p.queue.length && p.budget >= STEP - 1e-6) {
        const input = p.queue.shift();
        p.seq = input.seq;
        p.budget -= STEP;
        if (p.health > 0) {
          move(p, input);
          if (input.fire && !p.trigger) fire(p);
          p.trigger = !!input.fire;
        }
      }
    }
    for (const e of entities.values()) {
      if (e.health <= 0) {
        if (time >= e.respawnAt) {
          e.health = 100;
          e.ammo = WEAPON.magazine;
          e.reloadUntil = 0;
          e.target = null;
          e.reactionAt = time + 1.2;
        } else continue;
      }
      if (e.kind !== "bot") continue;
      const candidates = [...players.values()].filter(
        (p) => p.health > 0 && inCombat(p),
      );
      const target = candidates.sort(
        (a, b) =>
          Math.hypot(a.x - e.x, a.z - e.z) - Math.hypot(b.x - e.x, b.z - e.z),
      )[0];
      if (!target) {
        e.target = null;
        e.vx = e.vz = 0;
        e.x = 25;
        e.z = -22;
        continue;
      }
      if (e.target !== target.id) {
        e.target = target.id;
        e.reactionAt = time + 1.2;
      }
      const oldX = e.x;
      e.x = 25 + Math.sin(time * 0.65) * 3;
      e.vx = (e.x - oldX) / STEP;
      const dx = target.x - e.x,
        dz = target.z - e.z;
      e.yaw = Math.atan2(-dx, -dz);
      e.pitch = Math.atan2(
        target.y + (target.crouch ? 0.7 : 1) - 1.62,
        Math.hypot(dx, dz),
      );
      if (e.reloadUntil && time >= e.reloadUntil) {
        e.ammo = WEAPON.magazine;
        e.reloadUntil = 0;
      }
      if (!e.ammo && !e.reloadUntil) e.reloadUntil = time + WEAPON.reload;
      const origin = { x: e.x, y: 1.62, z: e.z },
        distance = Math.hypot(dx, dz);
      if (
        time >= e.reactionAt &&
        time >= e.nextFire &&
        wallHit(origin, aim(e.yaw, e.pitch), distance) === null
      ) {
        fire(e, true);
        e.nextFire = time + 0.95;
      }
    }
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i],
        step = WEAPON.bulletSpeed * STEP;
      const start = {
        x: b.origin.x + b.direction.x * b.distance,
        y: b.origin.y + b.direction.y * b.distance,
        z: b.origin.z + b.direction.z * b.distance,
      };
      const obstruction = wallHit(start, b.direction, step);
      let nearest = obstruction ?? step,
        victim = null,
        head = false;
      for (const p of [...players.values(), ...entities.values()]) {
        if (b.bot && (p.kind || !inCombat(p))) continue;
        if (p.kind === "bot" && !inCombat(players.get(b.owner) || {})) continue;
        if (p.id === b.owner || p.health <= 0) continue;
        for (const [height, radius, isHead] of [
          [p.crouch ? 1.18 : 1.57, 0.23, true],
          [p.crouch ? 0.66 : 0.87, 0.44, false],
        ]) {
          const hit = raySphere(
            start,
            b.direction,
            { x: p.x, y: p.y + height, z: p.z },
            radius,
            nearest,
          );
          if (hit !== null) {
            nearest = hit;
            victim = p;
            head = isHead;
          }
        }
      }
      b.distance += nearest;
      const pos = {
        x: start.x + b.direction.x * nearest,
        y: start.y + b.direction.y * nearest,
        z: start.z + b.direction.z * nearest,
      };
      if (victim) {
        victim.health = Math.max(
          0,
          victim.health - (b.bot ? 12 : WEAPON.damage * (head ? 2 : 1)),
        );
        if (!victim.health) {
          victim.respawnAt = time + (victim.kind === "bot" ? 4 : 2);
          victim.reloadUntil = 0;
        }
        broadcast({
          type: "impact",
          id: b.id,
          pos,
          target: victim.id,
          owner: b.owner,
          head,
          dead: victim.health === 0,
        });
        bullets.splice(i, 1);
      } else if (
        obstruction !== null ||
        pos.y < 0 ||
        b.distance > WEAPON.range
      ) {
        broadcast({
          type: "impact",
          id: b.id,
          pos: { ...pos, y: Math.max(0.01, pos.y) },
        });
        bullets.splice(i, 1);
      }
    }
    if (Math.round(time / STEP) % 3 === 0)
      broadcast({
        type: "state",
        time,
        players: [...players.values()].map(state),
        entities: [...entities.values()].map(state),
      });
  }, 1000 / 60);
  server.on("close", () => {
    clearInterval(timer);
    wss.close();
  });
  return {
    server,
    wss,
    players,
    entities,
    close: () =>
      new Promise((resolve) => {
        for (const p of players.values()) p.ws.terminate();
        server.close(resolve);
      }),
  };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { server } = createGameServer();
  server.listen(Number(process.env.PORT) || 3000, "0.0.0.0", () =>
    console.log("Placeholder listening"),
  );
}
