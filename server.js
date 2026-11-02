import { createServer } from "node:http";
import { readFile as readAsync } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { randomBytes, randomUUID } from "node:crypto";
import { WebSocketServer } from "ws";
import { Battle } from "./battle.js";
const root = new URL(".", import.meta.url),
  manifest = JSON.parse(
    readFileSync(new URL("public/assets/battle-manifest.json", root)),
  );
export function createGameServer({ autoTick = true } = {}) {
  const rooms = new Map(),
    clients = new Map(),
    files = new Map([
      ["/", "public/index.html"],
      ["/credits", "public/credits.html"],
      ...[
        "game.js",
        "scene.js",
        "effects.js",
        "camera.js",
        "bake.js",
        "world.js",
        "combat.js",
        "knight.js",
        "assets.js",
        "style.css",
      ].map((p) => ["/" + p, "public/" + p]),
      ["/assets/manifest.json", "public/assets/battle-manifest.json"],

      ["/vendor/three.js", "node_modules/three/build/three.module.js"],
      ["/vendor/three.core.js", "node_modules/three/build/three.core.js"],
    ]);
  for (const a of manifest)
    files.set("/assets/" + a.file, "public/assets/" + a.file);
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
          game: "Ironbound",
          version: "11.0.0",
          rooms: rooms.size,
        }),
      );
    }
    let file = files.get(path);
    if (
      !file &&
      /^\/vendor\/(loaders|utils|libs|postprocessing|shaders|geometries)\/[A-Za-z0-9_.-]+\.js$/.test(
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
        "Cache-Control": file.endsWith(".glb")
          ? "public, max-age=86400"
          : "no-store",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(data);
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
    if (clients.size >= 64) {
      ws.close(1013);
      return;
    }
    const s = {
      id: randomUUID(),
      room: null,
      count: 0,
      at: Date.now(),
      chatAt: 0,
    };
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
            room = rooms.get(String(m.room).toUpperCase());
            if (!room)
              throw Error("Room not found. Check the code or create a battle.");
          } else if (!m.private && !m.fresh)
            room = [...rooms.values()].find(
              (r) =>
                !r.private &&
                [...r.players.values()].filter((p) => !p.bot).length < 8,
            );
          if (!room) {
            if (rooms.size >= 8)
              throw Error("Servers are full. Try again shortly.");
            room = new Battle(randomBytes(3).toString("hex").toUpperCase());
            room.private = !!m.private;
            rooms.set(room.code, room);
          }
          const p = room.join(s.id, m.name, m.team, m.weapon);
          s.room = room;
          send(ws, {
            type: "joined",
            id: s.id,
            code: room.code,
            team: p.team,
            weapon: p.weapon,
          });
          send(ws, { type: "state", ...room.snapshot(), events: [] });
          return;
        }
        if (!s.room) return;
        const p = s.room.players.get(s.id);
        if (m.type === "input") s.room.input(p, m);
        if (m.type === "action") s.room.action(p, m);
        if (m.type === "chat" && Date.now() - s.chatAt > 800) {
          const message = String(m.message || "")
            .replace(/[\x00-\x1f]/g, "")
            .trim()
            .slice(0, 160);
          if (message) {
            s.chatAt = Date.now();
            s.room.emit("chat", { owner: p.id, name: p.name, message });
          }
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
    for (const r of rooms.values()) r.tick();
    if (++count % 2 === 0)
      for (const r of rooms.values()) {
        const events = r.events.splice(0),
          state = r.snapshot();
        for (const [ws, s] of clients)
          if (s.room === r) send(ws, { type: "state", ...state, events });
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
    console.log("Ironbound listening"),
  );
}
