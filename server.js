import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { WebSocketServer, WebSocket } from "ws";
import { Arena } from "./simulation.js";
import { SPELLS } from "./public/spells.js";
const root = fileURLToPath(new URL("./", import.meta.url));
const files = new Map([
  ["/", ["public/index.html", "text/html"]],
  ...["game.js", "visuals.js", "world.js", "spells.js", "style.css"].map(
    (id) => [
      "/" + id,
      ["public/" + id, id.endsWith(".css") ? "text/css" : "text/javascript"],
    ],
  ),
  [
    "/vendor/three.js",
    ["node_modules/three/build/three.module.js", "text/javascript"],
  ],
  [
    "/vendor/three.core.js",
    ["node_modules/three/build/three.core.js", "text/javascript"],
  ],
]);
export function createGameServer({ bots = 6, random, autoTick = true } = {}) {
  const arena = new Arena({ bots, random });
  arena.fill();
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
          version: "4.0.0",
          game: "Wizard Riot",
          players: [...arena.players.values()].filter((p) => p.joined).length,
        }),
      );
    }
    const entry = files.get(path);
    if (!entry || req.method !== "GET") {
      res.writeHead(404);
      return res.end("Not found");
    }
    try {
      const bytes = await readFile(root + entry[0]);
      res.writeHead(200, {
        "Content-Type": entry[1] + "; charset=utf-8",
        "Cache-Control": "no-cache",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "same-origin",
      });
      res.end(bytes);
    } catch {
      res.writeHead(500);
      res.end("Unavailable");
    }
  });
  const wss = new WebSocketServer({ server, maxPayload: 2048 });
  const clients = new Map();
  const send = (ws, data) => {
    if (ws.readyState === WebSocket.OPEN && ws.bufferedAmount < 250000)
      ws.send(JSON.stringify(data));
  };
  wss.on("connection", (ws) => {
    if (clients.size >= 24) {
      ws.close(1013, "Arena full");
      return;
    }
    const p = arena.add();
    clients.set(ws, p);
    send(ws, { type: "welcome", id: p.id, spells: p.spells });
    let windowAt = Date.now(),
      messages = 0;
    ws.on("message", (bytes) => {
      if (Date.now() - windowAt > 1000) {
        windowAt = Date.now();
        messages = 0;
      }
      if (++messages > 160) {
        ws.close(1008, "Too many messages");
        return;
      }
      let m;
      try {
        m = JSON.parse(bytes);
      } catch {
        return;
      }
      if (!m || typeof m !== "object") return;
      if (m.type === "join") {
        if (!p.joined)
          arena.join(p, typeof m.name === "string" ? m.name : "Wanderer");
        send(ws, { type: "joined", id: p.id });
        return;
      }
      if (!p.joined) return;
      if (m.type === "cast") {
        if (!Number.isInteger(m.slot) || m.slot < 0 || m.slot > 2) return;
        if (Number.isFinite(m.yaw) && Number.isFinite(m.pitch)) {
          p.yaw = m.yaw;
          p.pitch = Math.max(-1.35, Math.min(1.35, m.pitch));
        }
        const spell = p.spells[m.slot],
          ok = arena.cast(p, m.slot);
        send(ws, {
          type: "cast-result",
          ok,
          spell,
          cooldown: Math.max(0, (p.cooldowns[spell] || 0) - arena.time),
          reason:
            p.freeze > 0
              ? "Frozen for a moment."
              : p.mana < (SPELLS[spell]?.cost || 0)
                ? "Arcane energy is recovering."
                : "Spell is recovering.",
        });
      }
      if (
        m.type === "select" &&
        Number.isInteger(m.slot) &&
        m.slot >= 0 &&
        m.slot < 3
      )
        p.selected = m.slot;
      if (
        m.type === "input" &&
        Number.isSafeInteger(m.seq) &&
        m.seq > p.received &&
        p.queue.length < 120 &&
        [m.x, m.z, m.yaw, m.pitch].every(Number.isFinite) &&
        Math.abs(m.x) <= 1 &&
        Math.abs(m.z) <= 1
      ) {
        p.received = m.seq;
        p.queue.push({
          seq: m.seq,
          x: m.x,
          z: m.z,
          yaw: m.yaw,
          pitch: Math.max(-1.35, Math.min(1.35, m.pitch)),
          sprint: !!m.sprint,
          jump: !!m.jump,
        });
      }
    });
    ws.on("close", () => {
      clients.delete(ws);
      arena.remove(p.id);
      arena.fill();
    });
  });
  let ticks = 0,
    last = performance.now(),
    accumulator = 0;
  function tick() {
    arena.tick();
    if (++ticks % 3 === 0) {
      const data = {
        type: "state",
        ...arena.snapshot(),
        events: arena.events.splice(0),
      };
      for (const ws of clients.keys()) send(ws, data);
    }
  }
  const timer = autoTick
    ? setInterval(() => {
        const now = performance.now();
        accumulator = Math.min(0.25, accumulator + (now - last) / 1000);
        last = now;
        let steps = 0;
        while (accumulator >= 1 / 60 && steps++ < 10) {
          tick();
          accumulator -= 1 / 60;
        }
      }, 8)
    : null;
  return {
    server,
    wss,
    arena,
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
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { server } = createGameServer();
  server.listen(Number(process.env.PORT) || 3000, "0.0.0.0", () =>
    console.log("Wizard Riot listening"),
  );
}
