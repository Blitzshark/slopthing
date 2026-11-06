import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";
import { Arena } from "./arena.js";
import { cleanInput, WEAPONS } from "./public/duel-shared.js";
export function createGameServer({ bots = 2 } = {}) {
  const rooms = new Map(),
    clients = new Map();
  const makeRoom = (
    code,
    name,
    privateRoom = false,
    slots = Math.max(2, bots),
  ) => {
    const r = {
      code,
      name,
      private: privateRoom,
      arena: new Arena({ bots: slots }),
      capacity: slots,
      clients: new Set(),
    };
    rooms.set(code, r);
    return r;
  };
  makeRoom("PUBLIC", "Quick Play");
  const server = createServer(async (req, res) => {
    const path = req.url.split("?")[0];
    if (path === "/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(
        JSON.stringify({
          ok: true,
          game: "Stickshift",
          version: "10.1.0",
          players: clients.size,
        }),
      );
    }
    const routes = {
      "/": ["index.html", "text/html"],
      "/game.js": ["game.js", "text/javascript"],
      "/duel-physics.js": ["duel-physics.js", "text/javascript"],
      "/duel-shared.js": ["duel-shared.js", "text/javascript"],
      "/style.css": ["style.css", "text/css"],
    };
    const entry = routes[path];
    if (!entry) {
      res.writeHead(path === "/favicon.ico" ? 204 : 404);
      return res.end();
    }
    try {
      const body = await readFile(
        new URL("./public/" + entry[0], import.meta.url),
      );
      res.writeHead(200, {
        "Content-Type": entry[1],
        "Cache-Control": "no-cache",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy":
          "default-src 'self'; style-src 'self'; script-src 'self'; connect-src 'self' ws: wss:; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'",
      });
      res.end(body);
    } catch {
      res.writeHead(500);
      res.end("Unable to load game");
    }
  });
  const wss = new WebSocketServer({
    server,
    maxPayload: 4096,
    perMessageDeflate: false,
  });
  const send = (ws, m) => {
    if (ws.readyState === WebSocket.OPEN && ws.bufferedAmount < 100000)
      ws.send(JSON.stringify(m));
  };
  function leave(ws) {
    const c = clients.get(ws);
    if (c?.room) {
      c.room.clients.delete(ws);
      c.room.arena.remove(c.id);
      if (c.room.code !== "PUBLIC" && !c.room.clients.size)
        rooms.delete(c.room.code);
    }
    if (c) c.room = null;
  }
  function join(ws, room, m) {
    const c = clients.get(ws);
    if (!room) return send(ws, { type: "error", message: "Room not found." });
    if (room.clients.size >= room.capacity && c.room !== room)
      return send(ws, { type: "error", message: "This room is full." });
    leave(ws);
    c.room = room;
    room.clients.add(ws);
    const player = room.arena.join(c.id, m.name, m.color);
    player.classic = m.classic !== false;
    if (Object.hasOwn(WEAPONS, m.weapon)) {
      player.loadout = m.weapon;
      player.weapon = m.weapon;
    }
    send(ws, { type: "welcome", id: c.id, code: room.code, name: room.name });
    send(ws, { type: "state", ...room.arena.snapshot() });
  }
  wss.on("connection", (ws) => {
    if (clients.size >= 200) {
      ws.close(1013, "Server full");
      return;
    }
    const c = {
      id: randomBytes(7).toString("hex"),
      room: null,
      last: Date.now(),
      count: 0,
      window: Date.now(),
    };
    clients.set(ws, c);
    ws.on("message", (raw) => {
      const now = Date.now();
      if (now - c.window > 1000) {
        c.count = 0;
        c.window = now;
      }
      if (++c.count > 100) return;
      let m;
      try {
        m = JSON.parse(raw);
      } catch {
        return;
      }
      if (!m || typeof m !== "object") return;
      c.last = now;
      for (const key of ["name", "color", "roomName", "code", "weapon"])
        if (m[key] !== undefined && typeof m[key] !== "string")
          m[key] = undefined;
      switch (m.type) {
        case "list":
          send(ws, {
            type: "rooms",
            rooms: [...rooms.values()]
              .filter((r) => !r.private)
              .map((r) => ({
                code: r.code,
                name: r.name,
                players: r.clients.size,
                capacity: r.capacity,
              })),
          });
          break;
        case "join":
          {
            let code = String(m.code || "PUBLIC").toUpperCase();
            let room = rooms.get(code);
            if (code === "PUBLIC" && room.clients.size >= room.capacity) {
              room =
                [...rooms.values()].find(
                  (r) => r.name === "Quick Play" && r.clients.size < r.capacity,
                ) ||
                makeRoom(
                  randomBytes(3).toString("hex").toUpperCase(),
                  "Quick Play",
                );
            }
            join(ws, room, m);
          }
          break;
        case "create":
          if (c.room?.clients.size === 1 && c.room.code !== "PUBLIC") leave(ws);
          if (rooms.size >= 80)
            return send(ws, {
              type: "error",
              message: "Too many rooms. Join an existing room.",
            });
          join(
            ws,
            makeRoom(
              randomBytes(3).toString("hex").toUpperCase(),
              String(m.roomName || "Duel Room")
                .replace(/[<>\x00-\x1f]/g, "")
                .slice(0, 28),
              !!m.private,
              m.slots === 4 ? 4 : 2,
            ),
            m,
          );
          break;
        case "input":
          if (c.room) {
            const p = c.room.arena.players.get(c.id);
            if (p) {
              p.input = cleanInput(m.input);
              c.inputAt = now;
            }
          }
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
  let previous = performance.now(),
    acc = 0,
    ticks = 0;
  const loop = setInterval(() => {
    const now = performance.now();
    acc += Math.min(0.15, (now - previous) / 1000);
    previous = now;
    while (acc >= 1 / 60) {
      for (const c of clients.values())
        if (c.room && Date.now() - (c.inputAt || 0) > 300) {
          const p = c.room.arena.players.get(c.id);
          if (p) p.input = cleanInput();
        }
      for (const r of rooms.values()) if (r.clients.size) r.arena.step(1 / 60);
      acc -= 1 / 60;
      if (++ticks % 2 === 0)
        for (const r of rooms.values())
          if (r.clients.size) {
            const state = { type: "state", ...r.arena.snapshot() };
            for (const ws of r.clients) send(ws, state);
          }
    }
  }, 1000 / 60);
  const heartbeat = setInterval(() => {
    for (const [ws, c] of clients)
      if (Date.now() - c.last > 30000) ws.terminate();
  }, 10000);
  const close = () =>
    new Promise((resolve) => {
      clearInterval(loop);
      clearInterval(heartbeat);
      for (const ws of clients.keys()) ws.terminate();
      wss.close();
      server.close(resolve);
    });
  return { server, wss, rooms, close };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const game = createGameServer();
  game.server.listen(Number(process.env.PORT) || 3000, "0.0.0.0", () =>
    console.log("Stickshift listening on " + game.server.address().port),
  );
  for (const signal of ["SIGTERM", "SIGINT"])
    process.once(signal, async () => {
      await game.close();
      process.exit(0);
    });
}
