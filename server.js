import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { randomBytes, randomUUID } from "node:crypto";
import { WebSocketServer } from "ws";
import { Facility } from "./facility.js";
const root = new URL(".", import.meta.url),
  manifest = JSON.parse(
    readFileSync(new URL("public/assets/returned-manifest.json", root)),
  );
export function createGameServer({ autoTick = true } = {}) {
  const rooms = new Map(),
    clients = new Map(),
    files = new Map([
      ["/", "public/index.html"],
      ["/credits", "public/credits.html"],
      ["/assets/manifest.json", "public/assets/returned-manifest.json"],
      ...[
        "game.js",
        "bindings.js",
        "scene.js",
        "assets.js",
        "rig.js",
        "bake.js",
        "hands.js",
        "hand-viewmodel.js",
        "facility-world.js",
        "style.css",
      ].map((f) => ["/" + f, "public/" + f]),
      ["/vendor/three.js", "node_modules/three/build/three.module.js"],
      ["/vendor/three.core.js", "node_modules/three/build/three.core.js"],
    ]);
  for (const a of manifest)
    files.set("/assets/" + a.file, "public/assets/" + a.file);
  const server = createServer(async (req, res) => {
    const path = req.url?.split("?")[0];
    if (path === "/favicon.ico") {
      res.writeHead(204);
      return res.end();
    }
    if (path === "/health") {
      res.writeHead(200, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      return res.end(
        JSON.stringify({
          ok: true,
          game: "Returned",
          version: "13.1.0",
          rooms: rooms.size,
        }),
      );
    }
    let file = files.get(path);
    if (
      !file &&
      /^\/vendor\/(loaders|utils|libs|curves|postprocessing|shaders|geometries)\/[A-Za-z0-9_.-]+\.js$/.test(
        path,
      ) &&
      !path.includes("..")
    )
      file = "node_modules/three/examples/jsm/" + path.slice(8);
    if (!file) {
      res.writeHead(404);
      return res.end("Not found");
    }
    try {
      const b = await readFile(new URL(file, root));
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
        "Cache-Control": file.endsWith(".glb")
          ? "public, max-age=86400"
          : "no-store",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(b);
    } catch {
      res.writeHead(404);
      res.end("Not found");
    }
  });
  const send = (ws, m) => {
    if (ws.readyState === 1 && ws.bufferedAmount < 500000)
      ws.send(JSON.stringify(m));
  };
  const wss = new WebSocketServer({ server, maxPayload: 4096 });
  wss.on("connection", (ws) => {
    if (clients.size >= 40) {
      ws.close(1013);
      return;
    }
    const s = { id: randomUUID(), room: null, count: 0, at: Date.now() };
    clients.set(ws, s);
    ws.on("error", () => {});
    ws.on("message", (raw) => {
      try {
        if (Date.now() - s.at > 1000) {
          s.at = Date.now();
          s.count = 0;
        }
        if (++s.count > 80) return;
        const m = JSON.parse(raw);
        if (m.type === "join" && !s.room) {
          let room;
          if (m.room) {
            room = rooms.get(String(m.room).trim().toUpperCase());
            if (!room)
              throw Error("Room not found. Check the expedition code.");
          } else if (!m.private) {
            const available = [...rooms.values()].filter(
              (r) =>
                !r.private &&
                [...r.players.values()].filter((p) => !p.bot).length < 5,
            );
            room =
              available.find((r) => r.phase === "waiting") ||
              available.find((r) =>
                [...r.players.values()].some(
                  (p) => p.bot && p.role === "survivor" && p.alive && !p.down,
                ),
              );
          }
          if (!room) {
            if (rooms.size >= 8)
              throw Error("All expeditions are full. Try again shortly.");
            room = new Facility(randomBytes(3).toString("hex").toUpperCase());
            room.private = !!m.private;
            rooms.set(room.code, room);
          }
          room.join(s.id, m.name);
          s.room = room;
          send(ws, { type: "joined", id: s.id, code: room.code });
          send(ws, { type: "state", ...room.snapshot(s.id), events: [] });
          return;
        }
        if (!s.room) return;
        const p = s.room.players.get(s.id);
        if (m.type === "input") s.room.input(p, m);
        if (m.type === "action") s.room.action(p, m);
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
    for (const r of rooms.values()) r.tick();
    if (++count % 2 === 0)
      for (const r of rooms.values()) {
        const events = r.events.splice(0);
        for (const [ws, s] of clients)
          if (s.room === r) {
            const state = r.snapshot(s.id);
            delete state.map;
            send(ws, {
              type: "state",
              ...state,
              events: events.filter(
                (e) =>
                  !["personal", "beat", "pull"].includes(e.type) ||
                  e.id === s.id,
              ),
            });
          }
      }
  }
  const timer = autoTick ? setInterval(tick, 1000 / 30) : null;
  return {
    server,
    rooms,
    clients,
    tick,
    close: () =>
      new Promise((resolve) => {
        clearInterval(timer);
        for (const ws of clients.keys()) ws.terminate();
        wss.close();
        server.close(resolve);
      }),
  };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const app = createGameServer();
  app.server.listen(Number(process.env.PORT) || 3000, "0.0.0.0", () =>
    console.log("Returned listening"),
  );
}
