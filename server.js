import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { WebSocketServer, WebSocket } from "ws";
import { Arena } from "./arena.js";
import { profile, CLASSES } from "./public/shared.js";
import { Accounts } from "./accounts.js";
const files = {
  "/": ["index.html", "text/html"],
  "/game.js": ["game.js", "text/javascript"],
  "/menu.js": ["menu.js", "text/javascript"],
  "/shared.js": ["shared.js", "text/javascript"],
  "/style.css": ["style.css", "text/css"],
};
export function createGameServer({ bots = 6, dataDir } = {}) {
  const accounts = new Accounts(dataDir),
    clients = new Map();
  const reward = (p, amount) => {
    const c = [...clients.values()].find((c) => c.id === p.id);
    if (c?.userId) {
      try {
        accounts.reward(c.userId, amount);
      } catch (error) {
        console.error("Could not persist round reward:", error.message);
      }
    } else if (c) c.guest.credits += amount;
  };
  const arenas = {
    tag: new Arena({ bots, mode: "tag", onReward: reward }),
    lights: new Arena({ bots, mode: "lights", onReward: reward }),
  };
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
          game: "TAG",
          version: "7.0.0",
          players: [...clients.values()].filter((c) => c.id).length,
        }),
      );
    }
    const file = files[path];
    if (!file) {
      res.writeHead(404);
      return res.end("Not found");
    }
    try {
      const bytes = await readFile(
        new URL("./public/" + file[0], import.meta.url),
      );
      res.writeHead(200, {
        "Content-Type": file[1] + "; charset=utf-8",
        "Cache-Control": "no-cache",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy":
          "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' ws: wss:; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
      });
      res.end(bytes);
    } catch {
      res.writeHead(500);
      res.end("Unable to load game");
    }
  });
  const wss = new WebSocketServer({
    server,
    maxPayload: 2048,
    perMessageDeflate: false,
  });
  const send = (ws, m) => {
    if (ws.readyState === WebSocket.OPEN && ws.bufferedAmount < 65536)
      ws.send(JSON.stringify(m));
  };
  const progress = (c) =>
    c.userId ? accounts.db.users.find((u) => u.id === c.userId) : c.guest;
  const leave = (c) => {
    if (c.id) {
      arenas[c.mode].remove(c.id);
      c.id = null;
    }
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
        mode: "tag",
        userId: user?.id,
        alive: true,
        budget: 0,
        reset: Date.now(),
        lastProfile: 0,
        guest: { credits: 100, unlocked: ["guard"], classId: "guard" },
      };
    clients.set(ws, c);
    send(ws, {
      type: "menu",
      user: accounts.public(user),
      progress: accounts.public(user) || c.guest,
    });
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
      if (m.type === "join") {
        if (c.id) return;
        if (m.mode !== undefined && !["tag", "lights"].includes(m.mode)) {
          send(ws, { type: "error", message: "Mode unavailable" });
          return;
        }
        const mode = m.mode === "lights" ? "lights" : "tag";
        if (
          [...clients.values()].filter((c) => c.id && c.mode === mode).length >=
          40
        ) {
          send(ws, { type: "error", message: "Lobby full" });
          return;
        }
        c.mode = mode;
        const a = arenas[mode],
          owned = progress(c),
          classId = mode === "tag" ? owned?.classId || "guard" : null;
        if (![...a.players.values()].some((p) => !p.bot) && a.time > 0)
          a.newRound();
        const p = a.add({ ...m, name: user?.name || m.name, classId });
        c.id = p.id;
        a.fillBots();
        send(ws, {
          type: "welcome",
          id: p.id,
          map: a.map,
          round: a.round,
          mode,
          tickRate: 60,
          snapshotRate: 30,
        });
        send(ws, a.snapshot(p.id));
      }
      if (m.type === "leave") {
        leave(c);
        send(ws, {
          type: "menu",
          user: accounts.public(user),
          progress: c.userId ? accounts.public(progress(c)) : c.guest,
        });
      }
      if (m.type === "unlock" || m.type === "class") {
        if (c.id) {
          send(ws, {
            type: "error",
            message: "Return to the menu to change class.",
          });
          return;
        }
        const owned = progress(c),
          cls = Object.hasOwn(CLASSES, m.classId) ? CLASSES[m.classId] : null;
        if (!cls) return;
        const previous = {
          credits: owned.credits,
          unlocked: [...(owned.unlocked || ["guard"])],
          classId: owned.classId,
        };
        owned.unlocked ??= ["guard"];
        owned.credits ??= 100;
        if (m.type === "unlock" && !owned.unlocked.includes(m.classId)) {
          if (owned.credits < cls.cost) {
            send(ws, { type: "error", message: "Not enough credits" });
            return;
          }
          owned.credits -= cls.cost;
          owned.unlocked.push(m.classId);
        }
        if (!owned.unlocked.includes(m.classId)) return;
        owned.classId = m.classId;
        if (c.userId) {
          try {
            accounts.save();
          } catch {
            Object.assign(owned, previous);
            send(ws, {
              type: "error",
              message: "Could not save class. Try again.",
            });
            return;
          }
        }
        send(ws, {
          type: "progress",
          progress: accounts.public(c.userId ? owned : null) || owned,
        });
      }
      if (c.id) {
        const a = arenas[c.mode],
          p = a.players.get(c.id);
        if (m.type === "input") a.input(c.id, m);
        if (m.type === "use") a.attack(c.id, m);
        if (m.type === "ultimate") a.ultimate(c.id, m);
        if (m.type === "ability") a.ability(c.id, m);
        if (m.type === "interact") a.interact(c.id);
        if (
          m.type === "skill" &&
          m.checkId === a.checks.get(c.id)?.id &&
          m.step === a.checks.get(c.id)?.step
        )
          a.skill(c.id, m.choice, m.checkId);
        if (m.type === "sabotage") a.sabotage(c.id, m.kind);
        if (m.type === "disguise") a.disguise(c.id, m);
        if (m.type === "spectate" && p?.dead)
          p.spectateIndex = (p.spectateIndex || 0) + 1;
        if (m.type === "profile" && now - c.lastProfile > 500) {
          c.lastProfile = now;
          if (p) {
            const looks = profile({ ...m, name: user?.name || m.name });
            Object.assign(p, looks);
            p.realName = looks.name;
            p.realColor = looks.color;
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
  const rounds = {
    tag: arenas.tag.round,
    lights: arenas.lights.round,
  };
  const loop = setInterval(() => {
    const now = performance.now();
    acc += Math.min(0.1, (now - previous) / 1000);
    previous = now;
    while (acc >= 1 / 60) {
      for (const a of Object.values(arenas))
        if ([...a.players.values()].some((p) => !p.bot)) a.tick(1 / 60);
      acc -= 1 / 60;
      broadcast++;
    }
    if (broadcast >= 2) {
      broadcast %= 2;
      for (const [ws, c] of clients) {
        if (!c.id) continue;
        const a = arenas[c.mode];
        if (rounds[c.mode] !== a.round)
          send(ws, { type: "map", map: a.map, round: a.round });
        send(ws, a.snapshot(c.id));
      }
      for (const k in arenas) rounds[k] = arenas[k].round;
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
  return { server, arena: arenas.tag, arenas, accounts, wss, close };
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
    console.log("TAG listening on " + server.address().port),
  );
}
