import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { WebSocketServer, WebSocket } from "ws";
import { Arena } from "./arena.js";
import { profile } from "./public/shared.js";
import { Accounts } from "./accounts.js";
const files = {
  "/": ["public/index.html", "text/html"],
  "/game.js": ["public/game.js", "text/javascript"],
  "/scene.js": ["public/scene.js", "text/javascript"],
  "/menu.js": ["public/menu.js", "text/javascript"],
  "/shared.js": ["public/shared.js", "text/javascript"],
  "/style.css": ["public/style.css", "text/css"],
  "/fps-hands.js": ["public/fps-hands.js", "text/javascript"],
  "/rig-motion.js": ["public/rig-motion.js", "text/javascript"],
  "/weapon-poses.js": ["public/weapon-poses.js", "text/javascript"],
  "/reloads.js": ["public/reloads.js", "text/javascript"],
  "/vendor/three.js": [
    "node_modules/three/build/three.module.js",
    "text/javascript",
  ],
  "/vendor/three.core.js": [
    "node_modules/three/build/three.core.js",
    "text/javascript",
  ],
  "/models/human.glb": ["public/models/human.glb", "model/gltf-binary"],
  "/models/generator.glb": ["public/models/generator.glb", "model/gltf-binary"],
  "/models/knife.glb": ["public/models/knife.glb", "model/gltf-binary"],
  "/models/demon.glb": ["public/models/demon.glb", "model/gltf-binary"],
};
export function createGameServer({ bots = 6, dataDir } = {}) {
  const accounts = new Accounts(dataDir),
    arena = new Arena({ bots }),
    clients = new Map();
  const server = createServer(async (req, res) => {
    const path = req.url.split("?")[0];
    try {
      if (await accounts.handle(req, res, path)) return;
    } catch (e) {
      console.error("Account operation failed:", e.message);
      res.writeHead(503, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          error: "Account storage is unavailable. Try again shortly.",
        }),
      );
      return;
    }
    if (path === "/health") {
      res.writeHead(200, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      return res.end(
        JSON.stringify({
          ok: true,
          game: "Lights Out",
          version: "8.0.0",
          players: [...clients.values()].filter((c) => c.id).length,
        }),
      );
    }
    if (path === "/favicon.ico") {
      res.writeHead(204);
      return res.end();
    }
    let entry = files[path];
    if (!entry && /^\/vendor\/addons\/[A-Za-z0-9_\/-]+\.js$/.test(path))
      entry = [
        "node_modules/three/examples/jsm/" +
          path.slice("/vendor/addons/".length),
        "text/javascript",
      ];
    if (/^\/models\/fps\/(arms|glock)\.json$/.test(path))
      entry = ["public" + path, "application/json"];
    if (!entry) {
      res.writeHead(404);
      return res.end("Not found");
    }
    try {
      let file = entry[0],
        compressed =
          file.endsWith(".json") &&
          String(req.headers["accept-encoding"] || "").includes("gzip");
      if (compressed) file += ".gz";
      const bytes = await readFile(new URL("./" + file, import.meta.url));
      res.writeHead(200, {
        "Content-Type": entry[1],
        "Cache-Control": "no-cache",
        "X-Content-Type-Options": "nosniff",
        ...(compressed
          ? { "Content-Encoding": "gzip", Vary: "Accept-Encoding" }
          : {}),
        "Content-Security-Policy":
          "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self' ws: wss:; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
      });
      res.end(bytes);
    } catch {
      res.writeHead(404);
      res.end("Not found");
    }
  });
  const wss = new WebSocketServer({
    server,
    maxPayload: 2048,
    perMessageDeflate: false,
  });
  const send = (ws, m) => {
    if (ws.readyState === WebSocket.OPEN && ws.bufferedAmount < 65536)
      ws.send(JSON.stringify(m));
  };
  const leave = (c) => {
    if (c.id) {
      arena.remove(c.id);
      c.id = null;
    }
  };
  wss.on("connection", (ws, req) => {
    if (clients.size >= 80) {
      ws.close(1013, "Server full");
      return;
    }
    if (req.headers.origin) {
      try {
        if (new URL(req.headers.origin).host !== req.headers.host) {
          ws.close(1008);
          return;
        }
      } catch {
        ws.close(1008);
        return;
      }
    }
    const user = accounts.user(req),
      c = {
        id: null,
        user,
        alive: true,
        budget: 0,
        reset: Date.now(),
        lastProfile: 0,
      };
    clients.set(ws, c);
    send(ws, { type: "menu", user: accounts.public(user), version: "8.0.0" });
    ws.on("pong", () => (c.alive = true));
    ws.on("message", (bytes) => {
      const now = Date.now();
      if (now - c.reset >= 1000) {
        c.reset = now;
        c.budget = 0;
      }
      if (++c.budget > 160) return;
      let m;
      try {
        m = JSON.parse(bytes.toString());
      } catch {
        return;
      }
      if (!m || typeof m !== "object") return;
      if (m.type === "join") {
        if (c.id) return;
        if (m.mode !== undefined && m.mode !== "lights") {
          send(ws, { type: "error", message: "Only Lights Out is available" });
          return;
        }
        if ([...clients.values()].filter((c) => c.id).length >= 40) {
          send(ws, { type: "error", message: "Lobby full" });
          return;
        }
        if (![...arena.players.values()].some((p) => !p.bot) && arena.time > 0)
          arena.newRound();
        const firstHuman = ![...arena.players.values()].some((p) => !p.bot);
        const p = arena.add({ ...m, name: user?.name || m.name });
        c.id = p.id;
        arena.fillBots();
        if (firstHuman) arena.assignRoles();
        send(ws, {
          type: "welcome",
          id: p.id,
          map: arena.map,
          round: arena.round,
          version: "8.0.0",
        });
        send(ws, arena.snapshot(p.id));
      }
      if (m.type === "leave") {
        leave(c);
        send(ws, { type: "menu", user: accounts.public(user) });
      }
      if (c.id) {
        const p = arena.players.get(c.id);
        if (m.type === "input") arena.input(c.id, m);
        if (m.type === "use") arena.attack(c.id, m);
        if (m.type === "equipment") arena.equipment(c.id);
        if (m.type === "throw") arena.throwKnife(c.id, m);
        if (m.type === "reveal") arena.revealForm(c.id);
        if (m.type === "cancelTask") arena.checks.delete(c.id);
        if (m.type === "ultimate") arena.ultimate(c.id, m);
        if (m.type === "ability") arena.ability(c.id, m);
        if (m.type === "interact") arena.interact(c.id);
        if (
          m.type === "skill" &&
          m.checkId === arena.checks.get(c.id)?.id &&
          m.step === arena.checks.get(c.id)?.step
        )
          arena.skill(c.id, m.choice, m.checkId);
        if (m.type === "sabotage") arena.sabotage(c.id, m.kind);
        if (m.type === "disguise") arena.disguise(c.id, m);
        if (m.type === "spectate" && p?.dead)
          p.spectateIndex = (p.spectateIndex || 0) + 1;
        if (m.type === "profile" && now - c.lastProfile > 500) {
          c.lastProfile = now;
          if (p) {
            const looks = profile({ ...m, name: user?.name || m.name });
            Object.assign(p, looks);
            p.realName = looks.name;
            p.realColor = looks.color;
          }
        }
      }
      if (m.type === "ping" && Number.isFinite(m.at))
        send(ws, { type: "pong", at: m.at });
    });
    ws.on("close", () => {
      leave(c);
      clients.delete(ws);
    });
    ws.on("error", () => ws.terminate());
  });
  let previous = performance.now(),
    acc = 0,
    broadcast = 0,
    lastRound = arena.round;
  const loop = setInterval(() => {
    const now = performance.now();
    acc += Math.min(0.1, (now - previous) / 1000);
    previous = now;
    while (acc >= 1 / 60) {
      if ([...arena.players.values()].some((p) => !p.bot)) arena.tick(1 / 60);
      acc -= 1 / 60;
      broadcast++;
    }
    if (broadcast >= 2) {
      broadcast %= 2;
      for (const [ws, c] of clients) {
        if (!c.id) continue;
        if (lastRound !== arena.round)
          send(ws, { type: "map", map: arena.map, round: arena.round });
        send(ws, arena.snapshot(c.id));
      }
      lastRound = arena.round;
    }
  }, 8);
  const heartbeat = setInterval(() => {
    for (const [ws, c] of clients) {
      if (!c.alive) {
        ws.terminate();
        continue;
      }
      c.alive = false;
      ws.ping();
    }
  }, 15000);
  const close = () =>
    new Promise((resolve) => {
      clearInterval(loop);
      clearInterval(heartbeat);
      for (const [ws] of clients) ws.terminate();
      wss.close();
      server.close(resolve);
    });
  return { server, arena, accounts, wss, close };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const game = createGameServer(),
    { server } = game;
  let stopping = false;
  const shutdown = async (signal) => {
    if (stopping) return;
    stopping = true;
    console.log(`Received ${signal}; closing server.`);
    const deadline = setTimeout(() => process.exit(0), 5000);
    deadline.unref();
    await game.close();
    clearTimeout(deadline);
    process.exit(0);
  };
  process.once("SIGTERM", () => shutdown("SIGTERM"));
  process.once("SIGINT", () => shutdown("SIGINT"));
  server.listen(Number(process.env.PORT) || 3000, "0.0.0.0", () =>
    console.log("Lights Out listening on " + server.address().port),
  );
}
