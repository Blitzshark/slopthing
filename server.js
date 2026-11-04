import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { WebSocketServer, WebSocket } from "ws";
import { Arena } from "./arena.js";
import { profile } from "./public/shared.js";
const files = {
  "/": ["index.html", "text/html"],
  "/game.js": ["game.js", "text/javascript"],
  "/shared.js": ["shared.js", "text/javascript"],
  "/style.css": ["style.css", "text/css"],
};
export function createGameServer({ bots = 6 } = {}) {
  const arena = new Arena({ bots }),
    clients = new Map();
  const server = createServer(async (req, res) => {
    const path = req.url.split("?")[0];
    if (path === "/health") {
      res.writeHead(200, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      return res.end(
        JSON.stringify({
          ok: true,
          game: "TAG / After Hours",
          version: "6.0.0",
          players: clients.size,
          round: arena.round,
        }),
      );
    }
    const file = files[path];
    if (!file) {
      res.writeHead(404);
      return res.end("Not found");
    }
    try {
      const bytes = await readFile(
        new URL("./public/" + file[0], import.meta.url),
      );
      res.writeHead(200, {
        "Content-Type": file[1] + "; charset=utf-8",
        "Cache-Control": "no-cache",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy":
          "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' ws: wss:; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
      });
      res.end(bytes);
    } catch {
      res.writeHead(500);
      res.end("Unable to load game");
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
  wss.on("connection", (ws, req) => {
    if (clients.size >= 40) {
      ws.close(1013, "Lobby full. Try again shortly.");
      return;
    }
    const origin = req.headers.origin;
    if (origin) {
      try {
        if (new URL(origin).host !== req.headers.host) {
          ws.close(1008, "Invalid origin");
          return;
        }
      } catch {
        ws.close(1008);
        return;
      }
    }
    const player = arena.add();
    clients.set(ws, {
      id: player.id,
      alive: true,
      budget: 0,
      reset: Date.now(),
      lastProfile: 0,
    });
    arena.fillBots();
    send(ws, {
      type: "welcome",
      id: player.id,
      map: arena.map,
      round: arena.round,
      tickRate: 60,
      snapshotRate: 30,
    });
    send(ws, arena.snapshot());
    ws.on("pong", () => {
      const c = clients.get(ws);
      if (c) c.alive = true;
    });
    ws.on("message", (bytes) => {
      const c = clients.get(ws);
      if (!c) return;
      const now = Date.now();
      if (now - c.reset >= 1000) {
        c.reset = now;
        c.budget = 0;
      }
      if (++c.budget > 150) return;
      let m;
      try {
        m = JSON.parse(bytes.toString());
      } catch {
        return;
      }
      if (!m || typeof m !== "object") return;
      if (m.type === "input") arena.input(c.id, m);
      if (m.type === "use") arena.use(c.id);
      if (m.type === "profile" && now - c.lastProfile > 500) {
        c.lastProfile = now;
        const p = arena.players.get(c.id);
        if (p) Object.assign(p, profile(m));
      }
      if (m.type === "ping" && Number.isFinite(m.at))
        send(ws, { type: "pong", at: m.at });
    });
    ws.on("close", () => {
      clients.delete(ws);
      arena.remove(player.id);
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
      arena.tick(1 / 60);
      acc -= 1 / 60;
      broadcast++;
    }
    if (broadcast >= 2) {
      broadcast %= 2;
      const changed = lastRound !== arena.round;
      lastRound = arena.round;
      const state = JSON.stringify(arena.snapshot());
      for (const [ws] of clients) {
        if (changed)
          send(ws, { type: "map", map: arena.map, round: arena.round });
        if (ws.readyState === WebSocket.OPEN && ws.bufferedAmount < 65536)
          ws.send(state);
      }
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
  return { server, arena, wss, close };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { server } = createGameServer();
  server.listen(Number(process.env.PORT) || 3000, "0.0.0.0", () =>
    console.log("TAG / After Hours listening on " + server.address().port),
  );
}
