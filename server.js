import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";
import { validSkins } from "./public/rules.js";
import { accountStorage, migrateAccountStore } from "./storage.js";
import { Accounts } from "./accounts.js";
import { Match } from "./battle.js";
const root = fileURLToPath(new URL(".", import.meta.url));
export function createGameServer({ dataDir } = {}) {
  const storage = accountStorage(root);
  if (dataDir) storage.dir = resolve(dataDir);
  if (!dataDir) migrateAccountStore(storage.oldDir, storage.dir);
  const accounts = new Accounts(storage.dir, storage);
  const rooms = new Map(),
    clients = new Map();
  const server = createServer(async (req, res) => {
    const path = req.url.split("?")[0];
    try {
      if (await accounts.handle(req, res, path)) return;
    } catch {
      res.writeHead(503, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify({ error: "account_store_unavailable" }));
      return;
    }
    if (path === "/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(
        JSON.stringify({
          ok: true,
          game: "Checkfire",
          version: "5.6.0",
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
      /^\/(game\.js|social\.js|combat\.js|execution\.js|execution-timing\.js|shooting-bindings\.js|arena-environments\.js|models\.js|rules\.js|fps-hands\.js|rig-motion\.js|weapon-poses\.js|reloads\.js|style\.css)$/.test(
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
  wss.on("connection", (ws, req) => {
    if (!accounts.sameOrigin(req)) {
      ws.close(1008, "Origin not allowed");
      return;
    }
    if (clients.size >= 200) {
      ws.close(1013);
      return;
    }
    const session = {
      room: null,
      color: null,
      count: 0,
      at: Date.now(),
      user: accounts.user(req.headers),
      lastChatAt: -Infinity,
    };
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
              return send(ws, {
                type: "error",
                code: "room_missing",
                message: "This room has ended.",
              });
            if (room.people.w && room.people.b)
              return send(ws, {
                type: "error",
                message: "This match is full.",
              });
          } else if (!m.fresh)
            room = [...rooms.values()].find((r) => !r.people.w || !r.people.b);
          if (!room) {
            if (rooms.size >= 100)
              return send(ws, {
                type: "error",
                message: "All matches are full. Please try again shortly.",
              });
            const code = randomBytes(3).toString("hex").toUpperCase();
            room = new Match(code);
            rooms.set(code, room);
          }
          const replacingBot = !!(room.people.w || room.people.b);
          session.color = room.people.w ? "b" : "w";
          session.room = room;
          room.people[session.color] = ws;
          const pawn = room.duel?.players[session.color];
          if (pawn) {
            pawn.input = {};
            pawn.lastInput = room.time;
          }
          room.names[session.color] =
            session.user?.username ||
            "Guest " + (session.color === "w" ? "White" : "Black");
          room.members[session.color] = session.user?.id || null;
          if (replacingBot)
            room.emit("player-joined", { color: session.color });
          send(ws, { type: "joined", color: session.color, code: room.code });
        }
        const room = session.room;
        if (!room) return;
        if (session.user && !accounts.user(req.headers)) {
          session.user = null;
          room.members[session.color] = null;
          room.names[session.color] =
            "Guest " + (session.color === "w" ? "White" : "Black");
        }

        if (m.type === "skins" && !["duel", "cinematic"].includes(room.phase))
          room.skins[session.color] = validSkins(m.skins);
        if (m.type === "move") room.move(session.color, m.from, m.to);
        if (m.type === "input") room.input(session.color, m);
        if (m.type === "chat") {
          if (Date.now() - session.lastChatAt < 900)
            return send(ws, {
              type: "error",
              message: "Please wait a moment before sending another message.",
            });
          const text =
            typeof m.text === "string"
              ? m.text
                  .replace(/[\x00-\x1f\x7f]/g, " ")
                  .trim()
                  .slice(0, 240)
              : "";
          if (!text) return;
          session.lastChatAt = Date.now();
          room.addChat(session.color, text);
        }

        if (m.type === "rematch" && room.canRematch(session.color))
          room.start();
      } catch {
        send(ws, { type: "error", message: "Invalid request." });
      }
    });
    ws.on("close", () => {
      const room = session.room;
      if (room) {
        room.leave(session.color, ws);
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
            if (room.people[color]) {
              const state = room.snapshot(color),
                session = clients.get(room.people[color]);
              if (session?.lastChatSeq === room.chatSequence) delete state.chat;
              else if (session) session.lastChatSeq = room.chatSequence;
              send(room.people[color], { type: "state", ...state, events });
            }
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
