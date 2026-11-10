import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";
import { Arena } from "./arena.js";
import {
  cleanInput,
  DEFAULT_KITS,
  bossSelection,
  shuffleBosses,
  cleanUsername,
  usernameKey,
} from "./public/boss-shared.js";
import { Progress } from "./progress.js";
export function createGameServer({
  slots = 4,
  dataDir,
  cinematics = true,
} = {}) {
  const progress = new Progress(dataDir);
  const rooms = new Map(),
    clients = new Map();
  function makeRoom(
    code,
    name,
    privateRoom = false,
    size = slots,
    botFill = true,
    waiting = true,
    bosses,
    difficulty = "normal",
  ) {
    const r = {
      code,
      name,
      private: privateRoom,
      capacity: size,
      botFill,
      host: null,
      clients: new Set(),
      arena: new Arena({
        slots: size,
        botFill,
        waiting,
        bosses: bossSelection(bosses).length
          ? bossSelection(bosses)
          : shuffleBosses(),
        cinematics,
        difficulty,
        onDodgeLearned: (p) => progress.learnDodge(p.profileId),
        onReward: (p, amount) => {
          p.coins = progress.reward(p.profileId, amount);
        },
        onUnlock: (p, boss) => progress.unlock(p.profileId, boss),
      }),
    };
    rooms.set(code, r);
    return r;
  }
  makeRoom("PUBLIC", "Public Lobby");
  const routes = {
    "/": ["index.html", "text/html"],
    "/game.js": ["game.js", "text/javascript"],
    "/boss-shared.js": ["boss-shared.js", "text/javascript"],
    "/trial-art.js": ["trial-art.js", "text/javascript"],
    "/objective-designs.js": ["objective-designs.js", "text/javascript"],
    "/minion-designs.js": ["minion-designs.js", "text/javascript"],
    "/boss-designs.js": ["boss-designs.js", "text/javascript"],
    "/boss-lore.js": ["boss-lore.js", "text/javascript"],
    "/boss-art.js": ["boss-art.js", "text/javascript"],
    "/combat-vfx.js": ["combat-vfx.js", "text/javascript"],
    "/boss-effects.js": ["boss-effects.js", "text/javascript"],
    "/assets/bossfx/spark.png": ["assets/bossfx/spark.png", "image/png"],
    "/assets/bossfx/frost.png": ["assets/bossfx/frost.png", "image/png"],
    "/assets/bossfx/LICENSE.txt": ["assets/bossfx/LICENSE.txt", "text/plain"],
    "/credits.html": ["credits.html", "text/html"],
    "/style.css": ["style.css", "text/css"],
  };
  const server = createServer(async (req, res) => {
    const path = req.url.split("?")[0];
    if (path === "/api/profile") {
      progress.handle(req, res);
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
          game: "Bossbound",
          version: "15.5.0",
          players: [...clients.values()].filter((c) => c.room).length,
        }),
      );
    }
    const entry = routes[path];
    if (!entry) {
      res.writeHead(path === "/favicon.ico" ? 204 : 404);
      return res.end();
    }
    try {
      const bytes = await readFile(
        new URL("./public/" + entry[0], import.meta.url),
      );
      res.writeHead(200, {
        "Content-Type": entry[1],
        "Cache-Control": "no-cache",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy":
          "default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self' ws: wss:; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'",
      });
      res.end(bytes);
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
    if (ws.readyState === WebSocket.OPEN && ws.bufferedAmount < 65536)
      ws.send(typeof m === "string" ? m : JSON.stringify(m));
  };
  function leave(ws) {
    const c = clients.get(ws);
    if (!c?.room) return;
    const r = c.room;
    r.clients.delete(ws);
    r.arena.remove(c.id);
    if (r.host === c.id)
      r.host = clients.get(r.clients.values().next().value)?.id || null;
    c.room = null;
    if (!r.clients.size) {
      if (r.code !== "PUBLIC") rooms.delete(r.code);
      else r.arena.reset(true);
    }
  }
  function join(ws, r, m) {
    const c = clients.get(ws);
    const fail = (message) => {
      if (r && r.code !== "PUBLIC" && !r.clients.size) rooms.delete(r.code);
      return send(ws, { type: "error", message });
    };
    if (!r) return fail("Room not found.");
    if (r.clients.size >= r.capacity && c.room !== r)
      return fail("This room is full.");
    const existing = progress.get(c.token);
    const requested = cleanUsername(m.name);
    const username =
      !requested || requested === "Challenger"
        ? existing.username || "Player-" + c.token.slice(0, 6)
        : requested;
    if (
      [...clients.entries()].some(
        ([other, client]) =>
          other !== ws &&
          client.room &&
          usernameKey(client.room.arena.players.get(client.id)?.name) ===
            usernameKey(username),
      )
    )
      return fail(
        "That username is already online. Choose another or close the other session.",
      );
    const claimed = progress.claimUsername(c.token, username);
    if (claimed.error) return fail(claimed.error);
    leave(ws);
    c.room = r;
    r.clients.add(ws);
    if (!r.host) r.host = c.id;
    for (const bot of r.arena.players.values())
      if (bot.bot && usernameKey(bot.name) === usernameKey(claimed.username))
        bot.name = "Bot " + randomBytes(3).toString("hex");
    const p = r.arena.join(c.id, claimed.username, m.color);
    p.profileId = c.token;
    const record = progress.get(c.token);
    p.unlocks = record.unlocks;
    p.mastery = record.upgrades;
    p.moveLibrary = record.moves;
    p.moveLoadouts = record.loadouts;
    p.coins = record.coins;
    p.unlimitedCoins = record.unlimitedCoins;
    p.dodgeTrained = record.dodgeTrained;
    if (
      typeof m.kit === "string" &&
      (DEFAULT_KITS.includes(m.kit) || p.unlocks.includes(m.kit))
    ) {
      p.kit = m.kit;
      p.baseKit = DEFAULT_KITS.includes(m.baseKit) ? m.baseKit : "swordsman";
    }
    r.arena.spawn(p);
    send(ws, {
      type: "welcome",
      id: c.id,
      code: r.code,
      name: r.name,
      username: p.name,
    });
    send(ws, { type: "profile", ...record });
    sendState(ws, r);
  }
  function sendState(ws, r) {
    send(ws, {
      type: "state",
      code: r.code,
      roomName: r.name,
      host: r.host,
      capacity: r.capacity,
      botFill: r.botFill,
      ...r.arena.snapshot(),
    });
  }
  wss.on("headers", (headers, req) => {
    if (!progress.token(req)) {
      req.newProfileToken = randomBytes(24).toString("hex");
      headers.push(
        `Set-Cookie: bossbound=${req.newProfileToken}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax${req.headers["x-forwarded-proto"] === "https" ? "; Secure" : ""}`,
      );
    }
  });
  wss.on("connection", (ws, req) => {
    if (clients.size >= 200) {
      ws.close(1013, "Server full");
      return;
    }
    const c = {
      id: randomBytes(7).toString("hex"),
      token:
        progress.token(req) ||
        req.newProfileToken ||
        randomBytes(24).toString("hex"),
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
      for (const k of ["name", "color", "roomName", "code"])
        if (typeof m[k] !== "string") m[k] = undefined;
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
                phase: r.arena.phase,
                bosses: r.arena.bossQueue,
                difficulty: r.arena.difficulty,
              })),
          });
          break;
        case "join": {
          let code = (m.code || "PUBLIC").toUpperCase(),
            r = rooms.get(code);
          if (
            code === "PUBLIC" &&
            (r.clients.size >= r.capacity || r.arena.phase !== "lobby")
          )
            r =
              [...rooms.values()].find(
                (q) =>
                  q.name === "Public Lobby" &&
                  q.clients.size < q.capacity &&
                  q.arena.phase === "lobby",
              ) ||
              makeRoom(
                randomBytes(3).toString("hex").toUpperCase(),
                "Public Lobby",
              );
          join(ws, r, m);
          break;
        }
        case "create":
          if (rooms.size > 80)
            return send(ws, {
              type: "error",
              message: "Join an existing expedition; the server is full.",
            });
          join(
            ws,
            makeRoom(
              randomBytes(3).toString("hex").toUpperCase(),
              (m.roomName || "Boss Room")
                .replace(/[<>\x00-\x1f]/g, "")
                .slice(0, 28),
              !!m.private,
              Number.isInteger(m.slots) ? Math.max(1, Math.min(6, m.slots)) : 4,
              m.botFill !== false,
              true,
              m.bosses,
              m.difficulty,
            ),
            m,
          );
          break;
        case "identity": {
          if (c.room)
            return send(ws, {
              type: "error",
              message: "Change your username from the main lobby.",
            });
          const result = progress.claimUsername(c.token, m.name);
          send(
            ws,
            result.error
              ? { type: "error", message: result.error }
              : { type: "profile", ...result },
          );
          break;
        }
        case "configure":
          if (
            c.room?.host === c.id &&
            !c.room.arena.configureBosses(
              m.bosses,
              m.difficulty || c.room.arena.difficulty,
            )
          )
            send(ws, {
              type: "error",
              message: "Choose at least one boss before starting.",
            });
          break;
        case "lobby":
          if (
            c.room?.host === c.id &&
            ["won", "lost"].includes(c.room.arena.phase)
          ) {
            c.room.arena.ascension = 0;
            c.room.arena.reset(true);
          }
          break;
        case "upgrade":
        case "unlockMove":
        case "loadout": {
          if (
            c.room &&
            !["lobby", "camp", "won", "lost"].includes(c.room.arena.phase)
          )
            return send(ws, {
              type: "error",
              message: "Change moves and upgrades between fights.",
            });
          const result =
            m.type === "upgrade"
              ? progress.upgrade(c.token, m.kit, m.stat)
              : m.type === "unlockMove"
                ? progress.unlockMove(c.token, m.kit, m.move)
                : progress.setLoadout(c.token, m.kit, m.slots);
          if (result.error)
            return send(ws, { type: "error", message: result.error });
          const p = c.room?.arena.players.get(c.id);
          if (p) {
            p.mastery = result.upgrades;
            p.moveLibrary = result.moves;
            p.moveLoadouts = result.loadouts;
            p.coins = result.coins;
            p.unlimitedCoins = result.unlimitedCoins;
            c.room.arena.spawn(p);
          }
          send(ws, { type: "profile", ...result });
          break;
        }
        case "equip":
          if (c.room && typeof m.kit === "string")
            c.room.arena.equip(c.id, m.kit);
          break;
        case "ready":
          if (c.room) c.room.arena.readyUp(c.id);
          break;
        case "start":
          if (c.room?.host === c.id) c.room.arena.start();
          break;
        case "restart":
          if (
            c.room?.host === c.id &&
            ["lost", "won"].includes(c.room.arena.phase)
          ) {
            if (c.room.arena.phase === "won" && m.ascend) c.room.arena.ascend();
            else {
              c.room.arena.ascension = 0;
              c.room.arena.reset();
            }
          }
          break;
        case "combat-qte":
          if (
            c.room &&
            typeof m.id === "string" &&
            m.id.length < 64 &&
            typeof m.key === "string"
          )
            c.room.arena.fireQte(c.id, m.id, m.key);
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
  let last = performance.now(),
    acc = 0,
    tick = 0;
  const loop = setInterval(() => {
    const now = performance.now();
    acc += Math.min(0.15, (now - last) / 1000);
    last = now;
    let steps = 0,
      broadcast = false;
    while (acc >= 1 / 60 && steps++ < 5) {
      for (const c of clients.values())
        if (c.room && Date.now() - (c.inputAt || 0) > 300) {
          const p = c.room.arena.players.get(c.id);
          if (p) p.input = cleanInput();
        }
      for (const r of rooms.values()) if (r.clients.size) r.arena.step(1 / 60);
      acc -= 1 / 60;
      if (++tick % 3 === 0) broadcast = true;
    }
    if (steps >= 5) acc = Math.min(acc, 1 / 60);
    if (broadcast)
      for (const r of rooms.values())
        if (r.clients.size) {
          const snapshot = r.arena.snapshot(),
            fresh = snapshot.events.filter((e) => e.id > (r.lastEvent || 0));
          r.lastEvent = snapshot.events.at(-1)?.id || r.lastEvent || 0;
          snapshot.events = fresh;
          const data = JSON.stringify({
            type: "state",
            code: r.code,
            roomName: r.name,
            host: r.host,
            capacity: r.capacity,
            botFill: r.botFill,
            ...snapshot,
          });
          for (const ws of r.clients)
            if (ws.bufferedAmount < 256 * 1024) send(ws, data);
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
    console.log("Bossbound listening on " + game.server.address().port),
  );
  for (const s of ["SIGINT", "SIGTERM"])
    process.once(s, async () => {
      console.log(`Received ${s}; shutting down normally.`);
      await game.close();
      process.exit(0);
    });
}
