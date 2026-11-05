import { BODY_DIMENSIONS } from "./public/appearance.js";
import { solid } from "./public/shared.js";
import { cleanAppearance } from "./public/appearance.js";
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { WebSocketServer, WebSocket } from "ws";
import { Arena } from "./arena.js";
import { profile } from "./public/shared.js";
import { Accounts } from "./accounts.js";
const files = {
  "/models/camouflage/rounded-character.glb": [
    "public/models/camouflage/rounded-character.glb",
    "model/gltf-binary",
  ],
  "/models/camouflage/rainbow-shotgun.glb": [
    "public/models/camouflage/rainbow-shotgun.glb",
    "model/gltf-binary",
  ],
  "/controls.js": ["public/controls.js", "text/javascript"],
  "/indoor-scene.js": ["public/indoor-scene.js", "text/javascript"],
  "/indoor-maps.js": ["public/indoor-maps.js", "text/javascript"],
  "/body-model.js": ["public/body-model.js", "text/javascript"],
  "/appearance.js": ["public/appearance.js", "text/javascript"],
  "/paint-editor.js": ["public/paint-editor.js", "text/javascript"],
  "/credits.html": ["public/credits.html", "text/html"],
  "/map-data.js": ["public/map-data.js", "text/javascript"],
  "/assets/maps/sponza.glb": [
    "public/assets/maps/sponza.glb",
    "model/gltf-binary",
  ],
  "/assets/props/chair.glb": [
    "public/assets/props/chair.glb",
    "model/gltf-binary",
  ],
  "/assets/props/barrel.glb": [
    "public/assets/props/barrel.glb",
    "model/gltf-binary",
  ],
  "/assets/props/crate.glb": [
    "public/assets/props/crate.glb",
    "model/gltf-binary",
  ],
  "/assets/environment/venice-sunset.hdr": [
    "public/assets/environment/venice-sunset.hdr",
    "application/octet-stream",
  ],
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
  const lobbies = new Map();
  lobbies.set("PUBLIC", {
    code: "PUBLIC",
    name: "Quick Play",
    arena,
    private: false,
    managed: false,
    started: true,
    hostId: null,
    maxPlayers: 40,
    botFill: true,
    lastRound: arena.round,
  });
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
          game: "Camouflage Hunt",
          version: "9.3.0",
          players: [...clients.values()].filter((c) => c.id).length,
        }),
      );
    }
    if (path === "/favicon.ico") {
      res.writeHead(204);
      return res.end();
    }
    let entry = files[path];
    if (
      /^\/assets\/materials\/(hardwood2_(diffuse|bump|roughness)|brick_(diffuse|bump))\.jpg$/.test(
        path,
      )
    )
      entry = ["public" + path, "image/jpeg"];
    if (/^\/licenses\/[A-Za-z0-9.-]+\.(txt|md)$/.test(path))
      entry = ["assets" + path, "text/plain; charset=utf-8"];
    if (!entry && /^\/vendor\/addons\/[A-Za-z0-9_\/-]+\.js$/.test(path))
      entry = [
        "node_modules/three/examples/jsm/" +
          path.slice("/vendor/addons/".length),
        "text/javascript",
      ];
    if (/^\/models\/fps\/(arms|glock|akm|shotgun|sniper)\.json$/.test(path))
      entry = ["public" + path, "application/json"];
    if (!entry) {
      res.writeHead(404);
      return res.end("Not found");
    }
    try {
      let file = entry[0],
        compressed =
          (file.endsWith(".json") || file.endsWith("sponza.glb")) &&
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
          "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self' blob: ws: wss:; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
      });
      res.end(bytes);
    } catch {
      res.writeHead(404);
      res.end("Not found");
    }
  });
  const wss = new WebSocketServer({
    server,
    maxPayload: 65536,
    perMessageDeflate: false,
  });
  const send = (ws, m) => {
    if (ws.readyState === WebSocket.OPEN && ws.bufferedAmount < 65536)
      ws.send(JSON.stringify(m));
  };
  const validateAppearance = (data) => {
    const a = cleanAppearance(data);
    if (a.paint) {
      try {
        const buffer = Buffer.from(a.paint.split(",")[1], "base64");
        if (
          buffer.length < 24 ||
          buffer.readUInt32BE(0) !== 0x89504e47 ||
          buffer.readUInt32BE(16) > 256 ||
          buffer.readUInt32BE(20) > 256
        )
          a.paint = "";
      } catch {
        a.paint = "";
      }
    }
    return a;
  };
  const sendAppearances = (ws, room) =>
    send(ws, {
      type: "appearances",
      players: [...room.arena.players.values()]
        .filter((p) => !p.bot)
        .map((p) => ({ id: p.id, ...(p.appearance || cleanAppearance()) })),
    });
  const roomFor = (c) => lobbies.get(c.lobbyCode || "PUBLIC");
  const lobbyState = (ws, c, room) =>
    send(ws, {
      type: "lobby",
      code: room.code,
      name: room.name,
      hostId: room.hostId,
      selfId: c.id,
      isHost: c.id === room.hostId,
      visibility: room.private ? "private" : "public",
      maxPlayers: room.maxPlayers,
      botFill: room.botFill,
      mapId: room.arena.mapId,
      players: [...room.arena.players.values()]
        .filter((p) => !p.bot)
        .map((p) => ({ id: p.id, name: p.name, color: p.color })),
    });
  const broadcastLobby = (room) => {
    for (const [ws, c] of clients)
      if (c.id && c.lobbyCode === room.code) lobbyState(ws, c, room);
  };
  const welcome = (ws, c, room) => {
    send(ws, {
      type: "welcome",
      id: c.id,
      map: room.arena.map,
      round: room.arena.round,
      lobbyCode: room.code,
      version: "9.3.0",
    });
    sendAppearances(ws, room);
    send(ws, room.arena.snapshot(c.id));
  };
  const leave = (c) => {
    const room = roomFor(c);
    if (c.id && room) {
      room.arena.remove(c.id);
      if (room.hostId === c.id)
        room.hostId =
          [...room.arena.players.values()].find((p) => !p.bot)?.id || null;
    }
    c.id = null;
    c.lobbyCode = null;
    if (room?.managed) {
      if (![...room.arena.players.values()].some((p) => !p.bot))
        lobbies.delete(room.code);
      else if (!room.started) broadcastLobby(room);
    }
  };
  const enter = (ws, c, room, m) => {
    const firstHuman = ![...room.arena.players.values()].some((p) => !p.bot);
    if (!room.managed && firstHuman && room.arena.time > 0)
      room.arena.newRound();
    const p = room.arena.add({ ...m, name: c.user?.name || m.name });
    p.appearance = validateAppearance(m.appearance);
    p.bodyShape = p.appearance.shape;
    p.form = {
      cube: "crate",
      round: "barrel",
      capsule: "barrel",
      cylinder: "barrel",
      cone: "cone",
    }[p.bodyShape];
    c.id = p.id;
    c.lobbyCode = room.code;
    if (room.managed && !room.hostId) room.hostId = p.id;
    if (room.started) {
      room.arena.fillBots();
      if (firstHuman) room.arena.assignRoles();
      welcome(ws, c, room);
      for (const [other, member] of clients)
        if (other !== ws && member.lobbyCode === room.code)
          sendAppearances(other, room);
    } else broadcastLobby(room);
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
        lobbyCode: null,
        lobbyOpAt: 0,
      };
    clients.set(ws, c);
    send(ws, { type: "menu", user: accounts.public(user), version: "9.3.0" });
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
      if (m.type === "listLobbies" && now - (c.lastList || 0) > 1000) {
        c.lastList = now;
        send(ws, {
          type: "lobbies",
          rooms: [...lobbies.values()]
            .filter((r) => r.managed && !r.private)
            .map((r) => ({
              code: r.code,
              name: r.name,
              players: [...r.arena.players.values()].filter((p) => !p.bot)
                .length,
              maxPlayers: r.maxPlayers,
              started: r.started,
            })),
        });
      }
      if (["join", "createLobby", "joinLobby"].includes(m.type)) {
        if (c.id) {
          send(ws, {
            type: "error",
            message: "Leave your current lobby first.",
          });
          return;
        }
        if (now - c.lobbyOpAt < 500) return;
        c.lobbyOpAt = now;
        if ([...clients.values()].filter((c) => c.id).length >= 40) {
          send(ws, {
            type: "error",
            message: "Server full. Try again shortly.",
          });
          return;
        }
        if (m.type === "join") {
          if (m.mode !== undefined && m.mode !== "prop") {
            send(ws, {
              type: "error",
              message: "Only Camouflage Hunt is available",
            });
            return;
          }
          enter(ws, c, lobbies.get("PUBLIC"), m);
        } else if (m.type === "createLobby") {
          if (lobbies.size >= 21) {
            send(ws, {
              type: "error",
              message: "All lobby slots are busy. Try again shortly.",
            });
            return;
          }
          const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
          let code;
          do {
            code = [...randomBytes(6)]
              .map((n) => alphabet[n % alphabet.length])
              .join("");
          } while (lobbies.has(code));
          const name =
            typeof m.lobbyName === "string"
              ? m.lobbyName
                  .replace(/[\x00-\x1f<>]/g, "")
                  .trim()
                  .slice(0, 28)
              : "";
          const room = {
            code,
            name: name || "Friends Lobby",
            arena: new Arena({ bots: 0, mapId: m.mapId }),
            private: m.visibility !== "public",
            managed: true,
            started: false,
            hostId: null,
            maxPlayers: Math.max(
              2,
              Math.min(
                12,
                Math.floor(Number.isFinite(m.maxPlayers) ? m.maxPlayers : 8),
              ),
            ),
            botFill: m.botFill !== false,
            lastRound: 1,
          };
          lobbies.set(code, room);
          enter(ws, c, room, m);
        } else {
          const code = (typeof m.code === "string" ? m.code : "")
              .trim()
              .toUpperCase(),
            room = lobbies.get(code);
          if (!room?.managed) {
            send(ws, {
              type: "error",
              message: "Lobby code not found. Check the six-character code.",
            });
            return;
          }
          if (
            [...room.arena.players.values()].filter((p) => !p.bot).length >=
            room.maxPlayers
          ) {
            send(ws, { type: "error", message: "This lobby is full." });
            return;
          }
          enter(ws, c, room, m);
        }
      }
      if (m.type === "startLobby") {
        const room = roomFor(c);
        if (!room?.managed || room.started || room.hostId !== c.id) return;
        const humans = [...room.arena.players.values()].filter(
          (p) => !p.bot,
        ).length;
        if (humans < 2 && !room.botFill) {
          send(ws, {
            type: "error",
            message: "Add another player or create a lobby with bots enabled.",
          });
          return;
        }
        room.arena.botTarget = room.botFill ? Math.min(6, room.maxPlayers) : 0;
        room.arena.fillBots();
        room.arena.newRound();
        room.started = true;
        room.lastRound = room.arena.round;
        for (const [other, member] of clients)
          if (member.id && member.lobbyCode === room.code)
            welcome(other, member, room);
      }
      if (m.type === "leave") {
        leave(c);
        send(ws, { type: "menu", user: accounts.public(user) });
      }
      if (
        m.type === "appearance" &&
        c.id &&
        now - (c.lastAppearance || 0) > 500
      ) {
        const room = roomFor(c),
          p = room?.arena.players.get(c.id);
        if (p) {
          p.appearance = validateAppearance(m);
          if (room.started && p.role === "prop" && !p.dead) {
            const shape = p.appearance.shape;
            if (
              !solid(
                p.x,
                p.y,
                room.arena.map.walls,
                BODY_DIMENSIONS[shape].radius * (p.scale || 1),
                room.arena.map,
              )
            ) {
              p.bodyShape = shape;
              p.form = {
                cube: "crate",
                round: "barrel",
                capsule: "barrel",
                cylinder: "barrel",
                cone: "cone",
              }[shape];
            } else
              send(ws, {
                type: "error",
                message:
                  "Design saved. Move away from obstacles to change body shape.",
              });
          }
          c.lastAppearance = now;
          for (const [other, member] of clients)
            if (member.lobbyCode === room.code) sendAppearances(other, room);
        }
      }
      const activeRoom = roomFor(c);
      if (c.id && activeRoom?.started) {
        const arena = activeRoom.arena;
        const p = arena.players.get(c.id);
        if (m.type === "input") arena.input(c.id, m);
        if (m.type === "use") arena.fire(c.id, m);
        if (
          [
            "weapon",
            "reload",
            "clone",
            "whistle",
            "rotate",
            "lock",
            "scale",
          ].includes(m.type)
        )
          arena.action(c.id, m);
        if (m.type === "spectate" && p?.dead)
          p.spectateIndex = (p.spectateIndex || 0) + 1;
        if (m.type === "profile" && now - c.lastProfile > 500) {
          c.lastProfile = now;
          if (p) {
            const looks = profile({ ...m, name: user?.name || m.name });
            Object.assign(p, looks);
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
    broadcast = 0;
  const loop = setInterval(() => {
    const now = performance.now();
    acc += Math.min(0.1, (now - previous) / 1000);
    previous = now;
    while (acc >= 1 / 60) {
      for (const room of lobbies.values())
        if (
          room.started &&
          [...room.arena.players.values()].some((p) => !p.bot)
        )
          room.arena.tick(1 / 60);
      acc -= 1 / 60;
      broadcast++;
    }
    if (broadcast >= 2) {
      broadcast %= 2;
      for (const [ws, c] of clients) {
        const room = roomFor(c);
        if (!c.id || !room?.started) continue;
        if (room.lastRound !== room.arena.round)
          send(ws, {
            type: "map",
            map: room.arena.map,
            round: room.arena.round,
          });
        send(ws, room.arena.snapshot(c.id));
      }
      for (const room of lobbies.values()) room.lastRound = room.arena.round;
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
  return { server, arena, lobbies, accounts, wss, close };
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
    console.log("Camouflage Hunt listening on " + server.address().port),
  );
}
