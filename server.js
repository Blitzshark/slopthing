import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";
import { validSkins } from "./public/rules.js";
import { Match } from "./battle.js";
const root = fileURLToPath(new URL(".", import.meta.url));
export function createGameServer() {
  const rooms = new Map(),
    clients = new Map();
  const server = createServer(async (req, res) => {
    const path = req.url.split("?")[0];
    if (path === "/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(
        JSON.stringify({
          ok: true,
          game: "Checkfire",
          version: "5.4.0",
          rooms: rooms.size,
        }),
      );
    }
    const map = {
      "/": "public/index.html",
      "/vendor/three.js": "node_modules/three/build/three.module.js",
      "/vendor/skeleton.js":
        "node_modules/three/examples/jsm/utils/SkeletonUtils.js",
      "/vendor/three.core.js": "node_modules/three/build/three.core.js",
    };
    let file = map[path];
    if (
      !file &&
      /^\/(game\.js|shooting-bindings\.js|arena-environments\.js|models\.js|rules\.js|fps-hands\.js|rig-motion\.js|weapon-poses\.js|reloads\.js|style\.css)$/.test(
        path,
      )
    )
      file = "public" + path;
    if (!file && /^\/models\/chess\/(p|n|b|r|q|k|sahur)\.json$/.test(path))
      file = "public" + path;
    if (
      !file &&
      /^\/models\/fps\/(arms|glock|akm|sniper|shotgun)\.json$/.test(path)
    )
      file = "public" + path;
    if (!file && /^\/models\/guns\/(pistol|shotgun)\.json$/.test(path))
      file = "public" + path;
    if (!file) {
      res.writeHead(404);
      return res.end("Not found");
    }
    const compressed =
      file.startsWith("public/models/fps/") &&
      String(req.headers["accept-encoding"] || "").includes("gzip");
    if (compressed) file += ".gz";
    try {
      const bytes = await readFile(resolve(root, file));
      res.writeHead(200, {
        "Content-Type": {
          ".html": "text/html",
          ".js": "text/javascript",
          ".json": "application/json",
          ".css": "text/css",
        }[extname(file.replace(/\.gz$/, ""))],
        ...(compressed
          ? { "Content-Encoding": "gzip", Vary: "Accept-Encoding" }
          : {}),
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(bytes);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  const wss = new WebSocketServer({ server, maxPayload: 4096 });
  const send = (ws, data) => {
    if (ws.readyState === WebSocket.OPEN && ws.bufferedAmount < 500000)
      ws.send(JSON.stringify(data));
  };
  wss.on("connection", (ws) => {
    if (clients.size >= 200) {
      ws.close(1013);
      return;
    }
    const session = { room: null, color: null, count: 0, at: Date.now() };
    clients.set(ws, session);
    ws.on("error", () => {});
    ws.on("message", (raw) => {
      try {
        if (Date.now() - session.at > 1000) {
          session.count = 0;
          session.at = Date.now();
        }
        if (++session.count > 90) return;
        const m = JSON.parse(raw);
        if (m.type === "join" && !session.room) {
          let room;
          if (m.room) {
            room = rooms.get(String(m.room).toUpperCase());
            if (!room)
              return send(ws, { type: "error", message: "Room not found." });
            if (room.people.w && room.people.b)
              return send(ws, {
                type: "error",
                message: "This match is full.",
              });
          } else
            room = [...rooms.values()].find((r) => !r.people.w || !r.people.b);
          if (!room) {
            if (rooms.size >= 100) return;
            const code = randomBytes(3).toString("hex").toUpperCase();
            room = new Match(code);
            rooms.set(code, room);
          }
          session.color = room.people.w ? "b" : "w";
          session.room = room;
          room.people[session.color] = ws;
          send(ws, { type: "joined", color: session.color, code: room.code });
        }
        const room = session.room;
        if (!room) return;
        if (m.type === "skins" && room.phase !== "duel")
          room.skins[session.color] = validSkins(m.skins);
        if (m.type === "move") room.move(session.color, m.from, m.to);
        if (m.type === "input") room.input(session.color, m);
        if (
          m.type === "rematch" &&
          session.color === "w" &&
          room.phase !== "duel"
        )
          room.start();
      } catch {
        send(ws, { type: "error", message: "Invalid request." });
      }
    });
    ws.on("close", () => {
      const room = session.room;
      if (room) {
        room.people[session.color] = null;
        if (!room.people.w && !room.people.b) rooms.delete(room.code);
      }
      clients.delete(ws);
    });
  });
  let n = 0,
    last = performance.now(),
    acc = 0;
  const timer = setInterval(() => {
    const now = performance.now();
    acc = Math.min(0.2, acc + (now - last) / 1000);
    last = now;
    while (acc >= 1 / 60) {
      for (const room of rooms.values()) room.tick();
      acc -= 1 / 60;
      if (++n % 3 === 0)
        for (const room of rooms.values()) {
          const events = room.events.splice(0);
          for (const color of ["w", "b"])
            if (room.people[color])
              send(room.people[color], {
                type: "state",
                ...room.snapshot(color),
                events,
              });
        }
    }
  }, 8);
  return {
    server,
    rooms,
    clients,
    close: () =>
      new Promise((r) => {
        clearInterval(timer);
        for (const ws of clients.keys()) ws.terminate();
        wss.close();
        server.close(r);
      }),
  };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { server } = createGameServer();
  server.listen(Number(process.env.PORT) || 3000, "0.0.0.0", () =>
    console.log("Checkfire listening"),
  );
}
