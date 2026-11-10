import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";
import { RingArena } from "./ring-arena.js";
import { Profiles } from "./ring-profiles.js";
import {
  MAPS,
  MAX_PLAYERS,
  cleanName,
  cleanColor,
  usernameKey,
  clamp,
} from "./public/ring-shared.js";
export function createGameServer({ slots = MAX_PLAYERS, dataDir } = {}) {
  const profiles = new Profiles(dataDir),
    rooms = new Map(),
    clients = new Map();
  const send = (ws, m) => {
    if (ws.readyState === WebSocket.OPEN && ws.bufferedAmount < 128 * 1024)
      ws.send(typeof m === "string" ? m : JSON.stringify(m));
  };
  function makeRoom(
    code,
    {
      name = "Public Arena",
      private: privateRoom = false,
      slots: size = slots,
      botFill = true,
    } = {},
  ) {
    const room = {
      code,
      name: cleanName(name) || "Arena",
      private: !!privateRoom,
      clients: new Set(),
      host: null,
    };
    room.arena = new RingArena({
      slots: size,
      botFill,
      onRound: (rows, winner) =>
        profiles.award(rows, winner, room.arena.players),
    });
    rooms.set(code, room);
    return room;
  }
  makeRoom("PUBLIC");
  const routes = {
    "/": ["index.html", "text/html"],
    "/game.js": ["game.js", "text/javascript"],
    "/ring-shared.js": ["ring-shared.js", "text/javascript"],
    "/arena-art.js": ["arena-art.js", "text/javascript"],
    "/style.css": ["style.css", "text/css"],
  };
  const server = createServer(async (req, res) => {
    const path = req.url.split("?")[0];
    if (path === "/api/profile") return profiles.handle(req, res);
    if (path === "/health") {
      res.writeHead(200, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      return res.end(
        JSON.stringify({
          ok: true,
          game: "Ringfall",
          version: "16.2.0",
          players: [...clients.values()].filter((c) => c.room).length,
        }),
      );
    }
    const route = routes[path];
    if (!route) {
      res.writeHead(path === "/favicon.ico" ? 204 : 404);
      return res.end();
    }
    try {
      const body = await readFile(
        new URL("./public/" + route[0], import.meta.url),
      );
      res.writeHead(200, {
        "Content-Type": route[1],
        "Cache-Control": "no-cache",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy":
          "default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self' ws: wss:; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'",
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
  const roomState = (r) => ({
    type: "state",
    code: r.code,
    roomName: r.name,
    host: r.host,
    capacity: r.arena.slots,
    botFill: r.arena.botFill,
    ...r.arena.snapshot(),
  });
  function leave(ws) {
    const c = clients.get(ws),
      r = c?.room;
    if (!r) return;
    r.clients.delete(ws);
    r.arena.remove(c.id);
    c.room = null;
    if (r.host === c.id)
      r.host = clients.get(r.clients.values().next().value)?.id || null;
    if (!r.clients.size) {
      if (r.code !== "PUBLIC") rooms.delete(r.code);
      else r.arena.lobby();
    }
  }
  function join(ws, r, m) {
    const c = clients.get(ws);
    if (!r) return send(ws, { type: "error", message: "Room not found." });
    if (c.room === r) return send(ws, roomState(r));
    if (r.clients.size >= r.arena.slots)
      return send(ws, { type: "error", message: "This room is full." });
    const name =
      cleanName(m.name) ||
      profiles.get(c.token).username ||
      "Player-" + c.token.slice(0, 6);
    if (
      [...clients.values()].some(
        (q) =>
          q !== c &&
          q.room &&
          usernameKey(q.room.arena.players.get(q.id)?.name) ===
            usernameKey(name),
      )
    )
      return send(ws, {
        type: "error",
        message: "That username is already online.",
      });
    const record = profiles.claim(c.token, name, m.color);
    if (record.error) return send(ws, { type: "error", message: record.error });
    leave(ws);
    c.room = r;
    r.clients.add(ws);
    if (!r.host) r.host = c.id;
    const p = r.arena.join(c.id, record.username, record.color);
    p.profileId = c.token;
    send(ws, { type: "welcome", id: c.id, code: r.code, username: p.name });
    send(ws, { type: "profile", ...record });
    send(ws, roomState(r));
  }
  wss.on("headers", (headers, req) => {
    if (!profiles.token(req)) {
      req.profileToken = randomBytes(24).toString("hex");
      headers.push(
        `Set-Cookie: ringfall=${req.profileToken}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax${req.headers["x-forwarded-proto"] === "https" ? "; Secure" : ""}`,
      );
    }
  });
  wss.on("connection", (ws, req) => {
    if (clients.size >= 300) {
      ws.close(1013, "Server full");
      return;
    }
    const c = {
      id: randomBytes(7).toString("hex"),
      token:
        profiles.token(req) ||
        req.profileToken ||
        randomBytes(24).toString("hex"),
      last: Date.now(),
      window: Date.now(),
      count: 0,
      room: null,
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
      c.last = now;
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
                capacity: r.arena.slots,
                bots: [...r.arena.players.values()].filter((p) => p.bot).length,
                phase: r.arena.phase,
                map: MAPS[r.arena.mapIndex].name,
              })),
          });
          break;
        case "quick": {
          const r =
            [...rooms.values()].find(
              (r) => !r.private && r.clients.size < r.arena.slots,
            ) || makeRoom(randomBytes(3).toString("hex").toUpperCase());
          join(ws, r, m);
          if (c.room === r && r.host === c.id && r.arena.phase === "lobby") {
            r.arena.start();
            send(ws, roomState(r));
          }
          break;
        }
        case "join":
          join(
            ws,
            rooms.get(typeof m.code === "string" ? m.code.toUpperCase() : ""),
            m,
          );
          break;
        case "create":
          if (rooms.size > 60) {
            send(ws, {
              type: "error",
              message: "Join an existing room; the server is full.",
            });
            break;
          }
          join(
            ws,
            makeRoom(randomBytes(3).toString("hex").toUpperCase(), {
              name: m.roomName,
              private: m.private === true,
              slots: Number.isInteger(m.slots)
                ? clamp(m.slots, 2, MAX_PLAYERS)
                : MAX_PLAYERS,
              botFill: m.botFill !== false,
            }),
            m,
          );
          break;
        case "configure":
          if (c.room?.host === c.id) {
            if (c.room.arena.configure({ slots: m.slots, botFill: m.botFill }))
              send(ws, roomState(c.room));
            else
              send(ws, {
                type: "error",
                message: "Room settings can only change in the lobby.",
              });
          }
          break;
        case "start":
          if (c.room?.host === c.id && !c.room.arena.start())
            send(ws, {
              type: "error",
              message:
                "Two participants are needed. Enable bots or invite a friend.",
            });
          break;
        case "lobby":
          if (c.room?.host === c.id) c.room.arena.lobby();
          break;
        case "input":
          if (c.room) c.room.arena.queueInput(c.id, m.commands);
          break;
        case "color":
          if (c.room) {
            const p = c.room.arena.players.get(c.id);
            p.color = cleanColor(m.color);
            profiles.claim(c.token, p.name, p.color);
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
  let last = performance.now(),
    acc = 0,
    tick = 0;
  const loop = setInterval(() => {
    const now = performance.now();
    acc += Math.min(0.12, (now - last) / 1000);
    last = now;
    let steps = 0,
      broadcast = false;
    while (acc >= 1 / 60 && steps++ < 5) {
      for (const r of rooms.values()) if (r.clients.size) r.arena.step(1 / 60);
      acc -= 1 / 60;
      if (++tick % 3 === 0) broadcast = true;
    }
    if (steps >= 5) acc = Math.min(acc, 1 / 60);
    if (broadcast)
      for (const r of rooms.values())
        if (r.clients.size) {
          const s = roomState(r);
          s.events = s.events.filter((e) => e.id > (r.lastEvent || 0));
          r.lastEvent = r.arena.events.at(-1)?.id || r.lastEvent || 0;
          const data = JSON.stringify(s);
          for (const ws of r.clients) send(ws, data);
        }
  }, 1000 / 60);
  const heartbeat = setInterval(() => {
    for (const [ws, c] of clients)
      if (Date.now() - c.last > 30000) ws.terminate();
  }, 10000);
  const close = async () => {
    clearInterval(loop);
    clearInterval(heartbeat);
    for (const ws of clients.keys()) ws.terminate();
    await profiles.flush();
    await new Promise((resolve) => {
      wss.close();
      server.close(resolve);
    });
  };
  return { server, wss, rooms, close, profiles };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const game = createGameServer();
  game.server.listen(Number(process.env.PORT) || 3000, "0.0.0.0", () =>
    console.log("Ringfall listening on " + game.server.address().port),
  );
  for (const signal of ["SIGINT", "SIGTERM"])
    process.once(signal, async () => {
      await game.close();
      process.exit(0);
    });
}
