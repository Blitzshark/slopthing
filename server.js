import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";
import { Heist } from "./heist.js";
import { cleanName, clamp } from "./public/shared.js";
export function createGameServer() {
  const rooms = new Map(),
    clients = new Map();
  const send = (ws, m) => {
    if (ws.readyState === WebSocket.OPEN && ws.bufferedAmount < 128 * 1024)
      ws.send(typeof m === "string" ? m : JSON.stringify(m));
  };
  function room({
    code = randomBytes(3).toString("hex").toUpperCase(),
    slots = 4,
    private: privateRoom = false,
    name = "Public Heist",
  } = {}) {
    const r = {
      code,
      name: cleanName(name),
      private: privateRoom,
      clients: new Set(),
      host: null,
      game: new Heist({ slots, seed: Math.floor(Math.random() * 1e8) }),
    };
    rooms.set(code, r);
    return r;
  }
  room({ code: "PUBLIC" });
  const state = (r) => ({
    type: "state",
    code: r.code,
    roomName: r.name,
    host: r.host,
    capacity: r.game.slots,
    ...r.game.snapshot(),
  });
  function leave(ws) {
    const c = clients.get(ws),
      r = c?.room;
    if (!r) return;
    r.clients.delete(ws);
    r.game.leave(c.id);
    c.room = null;
    if (r.host === c.id)
      r.host = clients.get(r.clients.values().next().value)?.id || null;
    if (!r.clients.size) {
      if (r.code === "PUBLIC") r.game.lobby();
      else rooms.delete(r.code);
    }
  }
  function join(ws, r, m) {
    const c = clients.get(ws);
    if (!r) return send(ws, { type: "error", message: "Room not found." });
    if (c.room === r) return;
    if (r.clients.size >= r.game.slots)
      return send(ws, { type: "error", message: "This room is full." });
    leave(ws);
    c.room = r;
    r.clients.add(ws);
    r.host ||= c.id;
    r.game.join(c.id, cleanName(m.name) || "Thief", m.color);
    send(ws, { type: "welcome", id: c.id, code: r.code });
    send(ws, state(r));
  }
  const routes = {
    "/": ["index.html", "text/html"],
    "/game.js": ["game.js", "text/javascript"],
    "/art.js": ["art.js", "text/javascript"],
    "/shared.js": ["shared.js", "text/javascript"],
    "/style.css": ["style.css", "text/css"],
    "/assets.js": ["assets.js", "text/javascript"],
    "/credits": ["credits.html", "text/html"],
    "/assets/manifest.json": ["assets/manifest.json", "application/json"],
  };
  const manifest = JSON.parse(
    readFileSync(new URL("./public/assets/manifest.json", import.meta.url)),
  );
  for (const path of [
    ...Object.values(manifest.images),
    ...Object.values(manifest.sounds),
  ])
    routes[path] = [
      path.slice(1),
      path.endsWith(".ogg") ? "audio/ogg" : "image/png",
    ];
  for (const pack of ["topdown-shooter", "kenney_rpgaudio", "kenney_uiaudio"])
    routes["/assets/licenses/" + pack + ".txt"] = [
      "assets/licenses/" + pack + ".txt",
      "text/plain",
    ];
  const server = createServer(async (req, res) => {
    const path = req.url.split("?")[0];
    if (path === "/health") {
      res.writeHead(200, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      return res.end(
        JSON.stringify({ ok: true, game: "Vault Rush", version: "1.0.0" }),
      );
    }
    const route = routes[path];
    if (!route) {
      res.writeHead(path === "/favicon.ico" ? 204 : 404);
      return res.end();
    }
    try {
      const data = await readFile(
        new URL("./public/" + route[0], import.meta.url),
      );
      res.writeHead(200, {
        "Content-Type":
          route[1] + (route[1].startsWith("text/") ? "; charset=utf-8" : ""),
        "Cache-Control": "no-cache",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy":
          "default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self' ws: wss:; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'",
      });
      res.end(data);
    } catch {
      res.writeHead(500);
      res.end();
    }
  });
  const wss = new WebSocketServer({
    server,
    maxPayload: 4096,
    perMessageDeflate: false,
  });
  wss.on("connection", (ws) => {
    if (clients.size >= 200) {
      ws.close(1013, "Server full");
      return;
    }
    const c = {
      id: randomBytes(6).toString("hex"),
      room: null,
      at: Date.now(),
      window: Date.now(),
      count: 0,
    };
    clients.set(ws, c);
    send(ws, { type: "connected" });
    ws.on("message", (raw) => {
      const now = Date.now();
      if (now - c.window > 1000) {
        c.window = now;
        c.count = 0;
      }
      if (++c.count > 100) return;
      let m;
      try {
        m = JSON.parse(raw);
      } catch {
        return;
      }
      if (!m || typeof m !== "object") return;
      c.at = now;
      switch (m.type) {
        case "quick": {
          const r =
            [...rooms.values()].find(
              (r) => !r.private && r.clients.size < r.game.slots,
            ) || room();
          join(ws, r, m);
          if (c.room === r && r.host === c.id && r.game.phase === "lobby")
            r.game.start();
          break;
        }
        case "create":
          if (rooms.size >= 50)
            return send(ws, {
              type: "error",
              message: "Join an existing room; the server is full.",
            });
          join(
            ws,
            room({
              slots: Number.isInteger(m.slots) ? clamp(m.slots, 2, 6) : 4,
              private: m.private !== false,
              name: (cleanName(m.name) || "Thief") + "’s heist",
            }),
            m,
          );
          break;
        case "join":
          join(
            ws,
            rooms.get(typeof m.code === "string" ? m.code.toUpperCase() : ""),
            m,
          );
          break;
        case "list":
          send(ws, {
            type: "rooms",
            rooms: [...rooms.values()]
              .filter((r) => !r.private)
              .map((r) => ({
                code: r.code,
                name: r.name,
                players: r.clients.size,
                capacity: r.game.slots,
                phase: r.game.phase,
              })),
          });
          break;
        case "start":
          if (c.room?.host === c.id) c.room.game.start();
          break;
        case "lobby":
          if (c.room?.host === c.id) c.room.game.lobby();
          break;
        case "input":
          c.room?.game.queue(c.id, m.commands);
          break;
        case "leave":
          leave(ws);
          break;
        case "ping":
          send(ws, { type: "pong", at: m.at });
          break;
      }
    });
    ws.on("close", () => {
      leave(ws);
      clients.delete(ws);
    });
    ws.on("error", () => {});
  });
  let last = performance.now(),
    acc = 0,
    tick = 0;
  const loop = setInterval(() => {
    const now = performance.now();
    acc += Math.min(0.12, (now - last) / 1000);
    last = now;
    let n = 0,
      broadcast = false;
    while (acc >= 1 / 60 && n++ < 5) {
      for (const r of rooms.values()) if (r.clients.size) r.game.step();
      acc -= 1 / 60;
      if (++tick % 3 === 0) broadcast = true;
    }
    if (n >= 5) acc = Math.min(acc, 1 / 60);
    if (broadcast)
      for (const r of rooms.values())
        if (r.clients.size) {
          const s = state(r);
          s.events = s.events.filter((e) => e.id > (r.lastEvent || 0));
          r.lastEvent = r.game.serial;
          const data = JSON.stringify(s);
          for (const ws of r.clients) send(ws, data);
        }
  }, 1000 / 60);
  const heartbeat = setInterval(() => {
    for (const [ws, c] of clients)
      if (Date.now() - c.at > 30000) ws.terminate();
  }, 10000);
  const close = async () => {
    clearInterval(loop);
    clearInterval(heartbeat);
    for (const ws of clients.keys()) ws.terminate();
    await new Promise((resolve) => {
      wss.close();
      server.close(resolve);
    });
  };
  return { server, rooms, wss, close };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const g = createGameServer();
  g.server.listen(Number(process.env.PORT) || 3000, "0.0.0.0", () =>
    console.log("Vault Rush ready"),
  );
  for (const signal of ["SIGTERM", "SIGINT"])
    process.once(signal, async () => {
      await g.close();
      process.exit(0);
    });
}
