import { BUNDLE } from "./public/catalog.js";
import { readdirSync } from "node:fs";
import { sanitizeLoadouts, sanitizeSetup } from "./public/attachments.js";
import { DUMMIES, COMBAT_ZONE, inCombat, wallHit } from "./public/training.js";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { randomUUID, randomInt } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";
import {
  STEP,
  WEAPON,
  WEAPONS,
  weaponStats,
  spawn,
  move,
  aim,
  raySphere,
} from "./public/shared.js";
const root = fileURLToPath(new URL("./", import.meta.url));
const routes = new Map([
  ...BUNDLE.map((w) => [
    "/assets/" + w.id + ".json",
    ["public/assets/" + w.id + ".json", "application/json"],
  ]),
  ...readdirSync(root + "public/assets/textures")
    .filter((f) => f.endsWith(".png"))
    .map((f) => [
      "/assets/textures/" + f,
      ["public/assets/textures/" + f, "image/png"],
    ]),
  ...["akm", "glock", "arms", "human", "sniper", "shotgun"].map((id) => [
    "/assets/" + id + ".json",
    ["public/assets/" + id + ".json", "application/json"],
  ]),
  [
    "/vendor/skeleton.js",
    [
      "node_modules/three/examples/jsm/utils/SkeletonUtils.js",
      "text/javascript",
    ],
  ],
  ["/assets/pistol.json", ["public/assets/pistol.json", "application/json"]],
  ["/", ["public/index.html", "text/html"]],
  ...[
    "game.js",
    "shared.js",
    "viewmodel.js",
    "training.js",
    "range.js",
    "keybinds.js",
    "attachments.js",
    "gunsmith.js",
    "weapon-parts.js",
    "catalog.js",
    "rig-motion.js",
  ].map((f) => ["/" + f, ["public/" + f, "text/javascript"]]),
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
        JSON.stringify({ ok: true, version: "2.4.0", players: players.size }),
      );
    }
    const entry = routes.get(req.url?.split("?")[0]);
    if (!entry) {
      res.writeHead(404);
      return res.end("Not found");
    }
    try {
      const compressed =
        entry[0].startsWith("public/assets/") &&
        entry[0].endsWith(".json") &&
        !entry[0].endsWith("pistol.json") &&
        /\bgzip\b/.test(req.headers["accept-encoding"] || "");
      const data = await readFile(root + entry[0] + (compressed ? ".gz" : ""));
      if (compressed) res.setHeader("Content-Encoding", "gzip");
      res.setHeader("Vary", "Accept-Encoding");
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
  function equip(p, id) {
    if (!Object.hasOwn(WEAPONS, id) || id === p.weapon) return;
    p.inventory ||= {};
    p.inventory[p.weapon || "pistol"] = {
      ammo: p.ammo,
      reloadUntil: p.reloadUntil,
      reloadCapacity: p.reloadCapacity,
      nextFire: p.nextFire,
    };
    Object.assign(
      p,
      p.inventory[id] || {
        ammo: weaponStats(id, p.attachments?.[id]).magazine,
        reloadUntil: 0,
        reloadCapacity: null,
        nextFire: 0,
      },
    );
    p.weapon = id;
    p.trigger = false;
  }
  function fire(p, bot = false) {
    const spec = weaponStats(p.weapon, p.attachments?.[p.weapon]);
    if (p.health <= 0 || p.reloadUntil || time < p.nextFire || !p.ammo) return;
    p.ammo--;
    p.shotCount = (p.shotCount || 0) + 1;
    p.nextFire = time + spec.interval;
    const direction = aim(p.yaw, p.pitch);
    if (bot) {
      const spread = 0.055;
      direction.x += Math.sin(time * 7.3) * spread;
      direction.y += Math.cos(time * 5.1) * spread;
      const length = Math.hypot(direction.x, direction.y, direction.z);
      for (const axis of ["x", "y", "z"]) direction[axis] /= length;
    }
    const origin = { x: p.x, y: p.y + (p.crouch ? 1.15 : 1.62), z: p.z };
    for (let pellet = 0; pellet < (spec.pellets || 1); pellet++) {
      const dir = { ...direction };
      if (spec.spread) {
        const spread = spec.spread * (p.aim ? 0.7 : 1),
          a = Math.random() * Math.PI * 2,
          r = Math.sqrt(Math.random()) * spread;
        dir.x += Math.cos(a) * r;
        dir.y += Math.sin(a) * r;
        const length = Math.hypot(dir.x, dir.y, dir.z);
        for (const key of ["x", "y", "z"]) dir[key] /= length;
      }
      const bullet = {
        id: ++serial,
        owner: p.id,
        origin,
        direction: dir,
        distance: 0,
        bot,
        weapon: p.weapon || "pistol",
        damage: spec.damage,
        range: spec.range,
        pellet,
        suppressed: spec.suppressed,
        explosive: !!spec.explosive,
        blast: spec.blast || 0,
      };
      bullets.push(bullet);
      broadcast({ type: "shot", ...bullet });
    }
  }
  function explode(b, pos, direct) {
    const radius = b.blast || 6;
    for (const target of [...players.values(), ...entities.values()]) {
      if (target.health <= 0 || (b.bot && (target.kind || !inCombat(target))))
        continue;
      if (target.kind === "bot" && !inCombat(players.get(b.owner) || {}))
        continue;
      const center = { x: target.x, y: target.y + 0.9, z: target.z },
        distance = Math.hypot(
          center.x - pos.x,
          center.y - pos.y,
          center.z - pos.z,
        );
      if (distance > radius) continue;
      const direction = {
        x: (center.x - pos.x) / (distance || 1),
        y: (center.y - pos.y) / (distance || 1),
        z: (center.z - pos.z) / (distance || 1),
      };
      if (
        wallHit(
          {
            ...pos,
            x: pos.x + direction.x * 0.04,
            y: pos.y + direction.y * 0.04,
            z: pos.z + direction.z * 0.04,
          },
          direction,
          Math.max(0, distance - 0.1),
        ) !== null
      )
        continue;
      const damage =
        (b.bot ? 18 : b.damage) *
        (target.id === direct ? 1 : 1 - distance / radius) *
        (target.id === b.owner ? 0.5 : 1);
      target.health = Math.max(0, Math.round(target.health - damage));
      if (!target.health) {
        target.respawnAt = time + (target.kind === "bot" ? 4 : 2);
        target.reloadUntil = 0;
      }
      broadcast({
        type: "impact",
        id: b.id,
        pos,
        target: target.id,
        owner: b.owner,
        head: false,
        dead: target.health === 0,
      });
    }
    broadcast({ type: "explosion", id: b.id, pos, radius, owner: b.owner });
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
        weapon: "pistol",
        inventory: {},
        attachments: sanitizeLoadouts(null),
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
        p.ammo < weaponStats(p.weapon, p.attachments?.[p.weapon]).magazine &&
        !p.reloadUntil
      ) {
        const spec = weaponStats(p.weapon, p.attachments?.[p.weapon]);
        p.reloadUntil = time + spec.reload;
        p.reloadCapacity = spec.magazine;
      }
      if (m.type === "loadout") {
        p.attachments = sanitizeLoadouts(m.loadouts);
        p.ammo = Math.min(
          p.ammo,
          weaponStats(p.weapon, p.attachments[p.weapon]).magazine,
        );
        for (const [id, entry] of Object.entries(p.inventory))
          entry.ammo = Math.min(
            entry.ammo,
            weaponStats(id, p.attachments[id]).magazine,
          );
        send(ws, { type: "loadout", loadouts: p.attachments });
      }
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
      shotCount: p.shotCount || 0,
      weapon: p.weapon || "pistol",
      attachments: {
        [p.weapon || "pistol"]:
          p.attachments?.[p.weapon || "pistol"] || sanitizeSetup(null),
      },
      ammoByWeapon: Object.fromEntries(
        Object.keys(WEAPONS).map((id) => [
          id,
          id === (p.weapon || "pistol")
            ? p.ammo
            : (p.inventory?.[id]?.ammo ??
              weaponStats(id, p.attachments?.[id]).magazine),
        ]),
      ),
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
          weapon: "pistol",
          inventory: {},
          ammo: weaponStats("pistol", p.attachments?.pistol).magazine,
          reloadUntil: 0,
          trigger: false,
        });
        p.queue = [];
        p.seq = p.received;
        send(p.ws, { type: "respawn", state: state(p) });
      }
      if (p.reloadUntil && time >= p.reloadUntil) {
        p.ammo = Math.min(
          weaponStats(p.weapon, p.attachments?.[p.weapon]).magazine,
          p.reloadCapacity ?? Infinity,
        );
        p.reloadCapacity = null;
        p.reloadUntil = 0;
      }
      p.budget = Math.min(0.12, p.budget + STEP);
      while (p.queue.length && p.budget >= STEP - 1e-6) {
        const input = p.queue.shift();
        p.seq = input.seq;
        p.budget -= STEP;
        if (p.health > 0) {
          equip(p, input.weapon);
          input.loadout = p.attachments?.[p.weapon];
          p.aim = !!input.aim;
          move(p, input);
          if (
            input.fire &&
            (!p.trigger || WEAPONS[p.weapon || "pistol"].automatic)
          )
            fire(p);
          p.trigger = !!input.fire;
        }
      }
    }
    for (const e of entities.values()) {
      if (e.health <= 0) {
        if (time >= e.respawnAt) {
          e.health = 100;
          if (e.kind === "bot") {
            const pool = Object.keys(WEAPONS).filter(
              (id) => id !== (e.weapon || "pistol"),
            );
            e.weapon = pool[randomInt(pool.length)];
          }
          e.ammo = weaponStats(e.weapon).magazine;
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
      e.x += Math.max(
        -1.8 * STEP,
        Math.min(1.8 * STEP, 25 + Math.sin(time * 0.65) * 3 - e.x),
      );
      e.vx = (e.x - oldX) / STEP;
      const dx = target.x - e.x,
        dz = target.z - e.z;
      e.yaw = Math.atan2(-dx, -dz);
      e.pitch = Math.atan2(
        target.y + (target.crouch ? 0.7 : 1) - 1.62,
        Math.hypot(dx, dz),
      );
      if (e.reloadUntil && time >= e.reloadUntil) {
        e.ammo = weaponStats(e.weapon).magazine;
        e.reloadUntil = 0;
      }
      if (!e.ammo && !e.reloadUntil)
        e.reloadUntil = time + weaponStats(e.weapon).reload;
      const origin = { x: e.x, y: 1.62, z: e.z },
        distance = Math.hypot(dx, dz);
      if (
        time >= e.reactionAt &&
        time >= e.nextFire &&
        wallHit(origin, aim(e.yaw, e.pitch), distance) === null
      ) {
        fire(e, true);
        const spec = weaponStats(e.weapon);
        if (spec.automatic) {
          e.burst = (e.burst || 0) + 1;
          e.nextFire = time + (e.burst % 3 ? 0.18 : 1.4);
        } else e.nextFire = time + Math.max(0.9, spec.interval * 1.4);
      }
    }
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i],
        step = WEAPONS[b.weapon].bulletSpeed * STEP;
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
      if (
        b.explosive &&
        (victim || obstruction !== null || pos.y < 0 || b.distance > b.range)
      ) {
        explode(b, pos, victim?.id);
        bullets.splice(i, 1);
        continue;
      }
      if (victim) {
        victim.health = Math.max(
          0,
          victim.health -
            (b.bot
              ? WEAPONS[b.weapon].pellets
                ? 3
                : 12
              : b.damage *
                (head ? 2 : 1) *
                (b.weapon === "shotgun"
                  ? Math.max(0.35, 1 - Math.max(0, b.distance - 15) / b.range)
                  : 1)),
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
      } else if (obstruction !== null || pos.y < 0 || b.distance > b.range) {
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
