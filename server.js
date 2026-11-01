import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { readFile as readAsync } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { randomBytes, randomUUID } from "node:crypto";
import { WebSocketServer } from "ws";
import { Hunt } from "./hunt.js";
const root = new URL(".", import.meta.url),
  assetFiles = new Set(
    JSON.parse(readFileSync(new URL("public/assets/manifest.json", root))).map(
      (a) => a.file,
    ),
  );
export function createGameServer({ autoTick = true } = {}) {
  const rooms = new Map(),
    clients = new Map();
  const files = new Map([
    ["/", "public/index.html"],
    ...[
      "game.js",
      "skill.js",
      "hands.js",
      "environment.js",
      "world.js",
      "characters.js",
      "assets.js",
      "actors.js",
      "scene.js",
      "style.css",
    ].map((p) => ["/" + p, "public/" + p]),
    ["/credits", "public/credits.html"],
    ["/assets/manifest.json", "public/assets/manifest.json"],
    ["/vendor/three.js", "node_modules/three/build/three.module.js"],
    ["/vendor/three.core.js", "node_modules/three/build/three.core.js"],
    [
      "/vendor/skeleton.js",
      "node_modules/three/examples/jsm/utils/SkeletonUtils.js",
    ],
    [
      "/vendor/loaders/GLTFLoader.js",
      "node_modules/three/examples/jsm/loaders/GLTFLoader.js",
    ],
    [
      "/vendor/utils/BufferGeometryUtils.js",
      "node_modules/three/examples/jsm/utils/BufferGeometryUtils.js",
    ],
    [
      "/vendor/meshopt_decoder.module.js",
      "node_modules/three/examples/jsm/libs/meshopt_decoder.module.js",
    ],
  ]);
  for (const name of assetFiles)
    files.set("/assets/" + name, "public/assets/" + name);
  const server = createServer(async (req, res) => {
    const path = req.url?.split("?")[0];
    if (path === "/health") {
      res.writeHead(200, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      return res.end(
        JSON.stringify({
          ok: true,
          game: "Blackout",
          version: "9.1.0",
          rooms: rooms.size,
        }),
      );
    }
    const file = files.get(path);
    if (!file) {
      res.writeHead(404);
      return res.end("Not found");
    }
    try {
      const data = await readAsync(new URL(file, root));
      res.writeHead(200, {
        "Content-Type": file.endsWith(".html")
          ? "text/html; charset=utf-8"
          : file.endsWith(".css")
            ? "text/css"
            : file.endsWith(".json")
              ? "application/json"
              : file.endsWith(".glb")
                ? "model/gltf-binary"
                : "text/javascript",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(data);
    } catch {
      res.writeHead(503);
      res.end("Unavailable");
    }
  });
  const send = (ws, m) => {
    if (ws.readyState === 1 && ws.bufferedAmount < 350000)
      ws.send(JSON.stringify(m));
  };
  const wss = new WebSocketServer({ server, maxPayload: 4096 });
  wss.on("connection", (ws) => {
    if (clients.size >= 300) {
      ws.close(1013);
      return;
    }
    const s = { id: randomUUID(), room: null, count: 0, at: Date.now() };
    clients.set(ws, s);
    ws.on("error", () => {});
    ws.on("message", (raw) => {
      try {
        if (Date.now() - s.at > 1000) {
          s.count = 0;
          s.at = Date.now();
        }
        if (++s.count > 75) return;
        const m = JSON.parse(raw);
        if (m.type === "join" && !s.room) {
          const role = m.role === "killer" ? "killer" : "survivor";
          let room;
          if (m.room) {
            room = rooms.get(String(m.room).toUpperCase());
            if (!room) throw Error("Room not found. Create a new match.");
          } else if (!m.fresh)
            room = [...rooms.values()].find(
              (r) =>
                !r.private &&
                r.phase !== "finished" &&
                [...r.players.values()].some(
                  (p) => p.bot && p.role === role && p.alive,
                ),
            );
          if (!room) {
            if (rooms.size >= 60) throw Error("Servers are busy.");
            room = new Hunt(
              randomBytes(3).toString("hex").toUpperCase(),
              m.map === "ironworks" ? "ironworks" : "pinewatch",
            );
            room.private = !!m.private;
            rooms.set(room.code, room);
          }
          const p = room.join(s.id, m.name, role, m.character, m.skin);
          s.room = room;
          send(ws, { type: "joined", id: s.id, role: p.role, code: room.code });
        }
        if (!s.room) return;
        const p = s.room.players.get(s.id);
        if (m.type === "input") s.room.input(p, m);
        if (m.type === "action") {
          const result = s.room.action(p, m);
          if (result?.ok === false)
            send(ws, { type: "error", message: result.reason });
        }
        if (m.type === "restart" && s.room.phase === "finished") {
          const human = [...s.room.players.values()].find((p) => !p.bot);
          if (human?.id === s.id) s.room.reset();
        }
      } catch (e) {
        send(ws, { type: "error", message: e.message || "Request failed." });
      }
    });
    ws.on("close", () => {
      if (s.room) {
        s.room.leave(s.id);
        if (![...s.room.players.values()].some((p) => !p.bot))
          rooms.delete(s.room.code);
      }
      clients.delete(ws);
    });
  });
  let count = 0;
  function tick() {
    for (const room of rooms.values()) room.tick();
    if (++count % 2 === 0)
      for (const room of rooms.values()) {
        const events = room.events.splice(0);
        for (const [ws, s] of clients)
          if (s.room === room)
            send(ws, { type: "state", ...room.snapshot(s.id), events });
      }
  }
  const timer = autoTick ? setInterval(tick, 1000 / 30) : null;
  return {
    server,
    rooms,
    clients,
    tick,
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
    console.log("Blackout listening"),
  );
}
