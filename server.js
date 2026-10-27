import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { WebSocketServer, WebSocket } from "ws";
import { randomUUID } from "node:crypto";
import { accountStore } from "./accounts.js";
import { gameRoom } from "./minigames.js";
import {
  appearance,
  move,
  GAMES,
  EMOTES,
  SANDBOX,
  ARENA,
  terrainHeight,
  SHOP_ITEMS,
  ACCESSORY_SLOTS,
  environmentAt,
} from "./public/shared.js";
import { sandboxPhysics } from "./physics.js";

const root = fileURLToPath(new URL("./public/", import.meta.url));
const assets = new Map([
  ["/", ["index.html", "text/html"]],
  ...[
    "game.js",
    "world.js",
    "explore.js",
    "party.js",
    "atmosphere.js",
    "shared.js",
    "voice.js",
    "voice-processor.js",
    "ui.js",
  ].map((f) => ["/" + f, [f, "text/javascript"]]),
  ["/style.css", ["style.css", "text/css"]],
  [
    "/vendor/three.js",
    ["../node_modules/three/build/three.module.js", "text/javascript"],
  ],
  [
    "/vendor/three.core.js",
    ["../node_modules/three/build/three.core.js", "text/javascript"],
  ],
]);
const cookie = (req) => {
  const value = String(req.headers.cookie || "")
    .split(";")
    .map((s) => s.trim())
    .find((s) => s.startsWith("session="));
  return value?.slice(8);
};
export function createGameServer({
  database = join(
    process.env.DATA_DIR || process.env.RAILWAY_VOLUME_MOUNT_PATH || "./data",
    "placeholder.sqlite",
  ),
} = {}) {
  const accounts = accountStore(database),
    players = new Map(),
    game = gameRoom({
      onFinish: (round) => {
        for (const member of round.players)
          if (member.accountId && member.coins > 0)
            accounts.reward(member.accountId, round.roundId, member.coins);
        broadcast({ type: "round-rewards", roundId: round.roundId });
      },
    }),
    physics = sandboxPhysics(),
    attempts = new Map();
  const cleanRate = setInterval(() => {
    for (const [k, v] of attempts) if (v.until < Date.now()) attempts.delete(k);
  }, 60000);
  cleanRate.unref();
  function rate(key, max, window) {
    const now = Date.now();
    let r = attempts.get(key);
    if (!r || r.until < now) {
      r = { count: 0, until: now + window };
      attempts.set(key, r);
    }
    return ++r.count <= max;
  }
  const publicPlayer = (p) => ({
    id: p.id,
    x: p.x,
    z: p.z,
    yaw: p.yaw,
    username: p.username,
    appearance: p.appearance,
    voice: p.voice,
    y: p.y || 0,
    vx: p.vx || 0,
    vz: p.vz || 0,
    vehicle: p.vehicle || null,
    ragdoll: !!p.ragdoll,
    emote: p.emoteUntil > Date.now() ? p.emote : null,
    emoteUntil: p.emoteUntil || 0,
    grabbed: p.grabbed || null,
  });
  const send = (ws, m) => {
    if (ws.readyState === WebSocket.OPEN && ws.bufferedAmount < 131072)
      ws.send(JSON.stringify(m));
  };
  const broadcast = (m) => {
    for (const ws of wss.clients) send(ws, m);
  };
  function syncAccount(id) {
    for (const p of players.values())
      if (p.accountId === id) {
        const a = accounts.current(p.token);
        if (a) {
          p.username = a.username;
          p.appearance = appearance(JSON.parse(a.appearance));
        }
      }
  }
  const server = createServer(async (req, res) => {
    const path = new URL(req.url, "http://localhost").pathname;
    const json = (code, body) => {
      res.writeHead(code, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(JSON.stringify(body));
    };
    if (path === "/health")
      return json(200, { ok: true, players: players.size });
    if (path.startsWith("/api/")) {
      try {
        if (req.method === "GET" && path === "/api/me")
          return json(200, {
            account: accounts.publicAccount(accounts.current(cookie(req))),
          });
        if (req.method === "GET" && path === "/api/shop")
          return json(200, {
            items: SHOP_ITEMS,
            account: accounts.publicAccount(accounts.current(cookie(req))),
          });
        if (req.method !== "POST")
          return json(405, { error: "Method not allowed." });
        const origin = req.headers.origin;
        if (origin && new URL(origin).host !== req.headers.host)
          return json(403, { error: "Invalid origin." });
        if (!String(req.headers["content-type"]).startsWith("application/json"))
          return json(415, { error: "Expected JSON." });
        let text = "";
        for await (const chunk of req) {
          text += chunk;
          if (text.length > 4096)
            return json(413, { error: "Request too large." });
        }
        const body = JSON.parse(text || "{}");
        if (path === "/api/register" || path === "/api/login") {
          // Also cap globally because Railway's reverse proxy can multiplex addresses.
          if (!rate("auth:" + req.socket.remoteAddress, 30, 60000))
            return json(429, {
              error: "Too many attempts. Try again in a minute.",
            });
          const a =
            path === "/api/register"
              ? await accounts.register(
                  body.username,
                  body.password,
                  appearance(body.appearance),
                )
              : await accounts.login(body.username, body.password);
          const token = accounts.session(a);
          const secure =
            req.headers["x-forwarded-proto"] === "https" ||
            req.socket.encrypted;
          res.setHeader(
            "Set-Cookie",
            `session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000${secure ? "; Secure" : ""}`,
          );
          return json(200, { account: accounts.publicAccount(a) });
        }
        if (path === "/api/logout") {
          const token = cookie(req);
          accounts.logout(token);
          for (const p of players.values())
            if (p.token === token) {
              p.accountId = null;
              p.username = "Guest " + p.id.slice(0, 4);
              p.token = null;
            }
          res.setHeader(
            "Set-Cookie",
            "session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0",
          );
          return json(200, { ok: true });
        }
        const a = accounts.current(cookie(req));
        if (!a) return json(401, { error: "Sign in first." });
        if (path === "/api/shop/buy") {
          const updated = accounts.purchase(a, body.id);
          return json(200, { account: accounts.publicAccount(updated) });
        }
        if (path === "/api/shop/equip") {
          const updated = accounts.equip(a, body.id);
          syncAccount(a.id);
          return json(200, { account: accounts.publicAccount(updated) });
        }
        if (path === "/api/rename") {
          const renamed = accounts.rename(a, body.username);
          syncAccount(a.id);
          return json(200, { account: accounts.publicAccount(renamed) });
        }
        if (path === "/api/appearance") {
          accounts.saveLook(a, appearance(body));
          syncAccount(a.id);
          return json(200, { ok: true });
        }
        return json(404, { error: "Not found." });
      } catch (e) {
        if (e instanceof SyntaxError)
          return json(400, { error: "Invalid request." });
        console.error(
          "Account request:",
          e.message.startsWith("database") ? "Database failure" : e.message,
        );
        return json(400, { error: e.message });
      }
    }
    const asset = assets.get(path);
    if (!asset) {
      res.writeHead(404);
      return res.end("Not found");
    }
    try {
      const body = await readFile(root + asset[0]);
      res.writeHead(200, {
        "Content-Type": asset[1],
        "Cache-Control": "no-cache",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "same-origin",
        "Permissions-Policy": "microphone=(self)",
      });
      res.end(body);
    } catch {
      res.writeHead(500);
      res.end("Unable to load asset");
    }
  });
  const wss = new WebSocketServer({
    server,
    path: "/multiplayer",
    maxPayload: 16384,
    verifyClient: ({ origin, req }) => {
      try {
        return !origin || new URL(origin).host === req.headers.host;
      } catch {
        return false;
      }
    },
  });
  wss.on("connection", (ws, req) => {
    if (players.size >= 64) return ws.close(1013, "Village full");
    const id = randomUUID(),
      token = cookie(req),
      a = accounts.current(token);
    const p = {
      id,
      x: (Math.random() - 0.5) * 6,
      z: 9 + Math.random() * 4,
      yaw: 0,
      username: a?.username || "Guest " + id.slice(0, 4),
      appearance: a ? appearance(JSON.parse(a.appearance)) : appearance(),
      accountId: a?.id,
      token,
      input: {},
      lastInput: 0,
      alive: true,
      voice: false,
      y: 0,
      pitch: 0,
      vx: 0,
      vz: 0,
      vehicle: null,
      ragdoll: false,
    };
    players.set(id, p);
    ws.playerId = id;
    send(ws, { type: "welcome", id, time: Date.now(), games: GAMES });
    ws.on("pong", () => {
      p.alive = true;
    });
    ws.on("message", (data, isBinary) => {
      try {
        if (isBinary) {
          if (
            !p.voice ||
            data.byteLength !== 1280 ||
            !rate("audio:" + id, 30, 1000)
          )
            return;
          const packet = Buffer.concat([Buffer.from(id), data]);
          for (const other of wss.clients)
            if (
              other !== ws &&
              players.get(other.playerId)?.voice &&
              other.readyState === WebSocket.OPEN &&
              other.bufferedAmount < 32768
            )
              other.send(packet, { binary: true });
          return;
        }
        if (!rate("ws:" + id, 160, 1000)) return;
        const m = JSON.parse(data),
          now = Date.now();
        if (m.type === "input" && Number.isFinite(m.yaw)) {
          p.yaw = m.yaw % (Math.PI * 2);
          p.lastInput = now;
          if (Number.isFinite(m.pitch))
            p.pitch = Math.max(-1.4, Math.min(1.4, m.pitch));
          p.input = {
            forward: m.forward === true,
            backward: m.backward === true,
            left: m.left === true,
            right: m.right === true,
            sprint: m.sprint === true,
            brake: m.brake === true,
          };
        } else if (m.type === "ping")
          send(ws, { type: "pong", sent: m.sent, time: now });
        else if (m.type === "auth") {
          const current = accounts.current(p.token);
          if (current) {
            p.accountId = current.id;
            p.username = current.username;
            p.appearance = appearance(JSON.parse(current.appearance));
          }
        } else if (m.type === "appearance" && rate("look:" + id, 6, 1000)) {
          const current = accounts.current(p.token);
          p.appearance = accounts.authorizeLook(current, m.appearance);
          if (current) accounts.saveLook(current, p.appearance);
        } else if (
          m.type === "chat" &&
          typeof m.text === "string" &&
          rate("chat:" + id, 5, 5000)
        ) {
          const text = m.text
            .replace(/[\u0000-\u001f\u007f]/g, "")
            .trim()
            .slice(0, 240);
          if (text)
            broadcast({ type: "chat", id, name: p.username, text, time: now });
        } else if (m.type === "voice") {
          p.voice = m.enabled === true;
          if (!p.voice) broadcast({ type: "voice-left", id });
        } else if (m.type === "game-join" && rate("join:" + id, 3, 3000)) {
          try {
            if (p.ragdoll) throw Error("Get up before joining a game.");
            physics.exit(p);
            physics.release(p);
            p.vx = 0;
            p.vz = 0;
            game.join(p, m.id, now);
            broadcast({ type: "game", game: game.snapshot() });
          } catch (e) {
            send(ws, { type: "notice", text: e.message });
          }
        } else if (m.type === "game-ready") {
          game.ready(id);
        } else if (m.type === "interact" && rate("interact:" + id, 4, 1000)) {
          try {
            if (p.party)
              throw Error("Leave the minigame before entering a car.");
            physics.enter(p);
            game.leave(id);
          } catch (e) {
            send(ws, { type: "notice", text: e.message });
          }
        } else if (
          m.type === "emote" &&
          EMOTES.includes(m.emote) &&
          rate("emote:" + id, 3, 3000)
        ) {
          if (!p.vehicle && !p.ragdoll && !p.party) {
            p.emote = m.emote;
            p.emoteUntil = now + 4500;
          }
        } else if (m.type === "ragdoll" && rate("ragdoll:" + id, 2, 2000)) {
          if (p.ragdoll) physics.recover(p);
          else physics.ragdoll(p);
        } else if (m.type === "travel" && rate("travel:" + id, 3, 5000)) {
          const destination = {
            village: { x: 0, z: 13 },
            games: { x: ARENA.x, z: ARENA.z + 25 },
            sandbox: { x: SANDBOX.x, z: SANDBOX.z + 22 },
          }[m.destination];
          if (destination && !p.ragdoll) {
            physics.exit(p);
            physics.release(p);
            game.leave(id);
            Object.assign(p, destination, { vx: 0, vz: 0, input: {}, y: 0 });
          }
        } else if (m.type === "sandbox" && rate("sandbox:" + id, 5, 1000)) {
          try {
            if (p.ragdoll || p.vehicle)
              throw Error("Use sandbox tools on foot.");
            if (m.action === "spawn") physics.spawn(p, m.prop);
            else if (m.action === "grab") physics.grab(p);
            else if (m.action === "throw") physics.throwProp(p);
            else if (m.action === "clear") physics.clearProps(p);
          } catch (e) {
            send(ws, { type: "notice", text: e.message });
          }
        } else if (m.type === "game-leave") {
          game.leave(id);
        } else if (m.type === "game-action") game.action(p, now);
      } catch {
        /* Malformed messages do not affect other players. */
      }
    });
    ws.on("error", () => {});
    ws.on("close", () => {
      p.party = false;
      physics.disconnect(p);
      players.delete(id);
      game.leave(id);
      broadcast({ type: "voice-left", id });
    });
  });
  let previous = performance.now(),
    ticks = 0;
  const tick = setInterval(() => {
    const now = performance.now(),
      dt = Math.min((now - previous) / 1000, 0.1);
    previous = now;
    for (const p of players.values())
      if (!p.vehicle && !p.ragdoll) {
        const controls = Date.now() - p.lastInput > 500 ? {} : p.input;
        if (!game.control(p, controls, dt, Date.now()))
          move(p, controls, p.yaw, dt);
        p.y = terrainHeight(p.x, p.z);
        if (Math.hypot(p.vx || 0, p.vz || 0) > 0.5) p.emote = null;
      }
    physics.tick(players, dt, Date.now());
    game.tick(players, Date.now(), dt);
    if (++ticks % 2 === 0)
      broadcast({
        type: "state",
        time: Date.now(),
        players: [...players.values()].map(publicPlayer),
        game: game.snapshot(),
        physics: physics.snapshot(),
        environment: environmentAt(Date.now()),
      });
  }, 1000 / 60);
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      const p = players.get(ws.playerId);
      if (!p) continue;
      if (!p.alive) {
        ws.terminate();
        continue;
      }
      p.alive = false;
      ws.ping();
    }
  }, 15000);
  server.on("close", () => {
    clearInterval(tick);
    clearInterval(heartbeat);
    clearInterval(cleanRate);
    accounts.close();
  });
  return { server, wss, physics, players };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { server, wss } = createGameServer();
  server.listen(Number(process.env.PORT || 3000), "0.0.0.0", () =>
    console.log("Placeholder listening on", server.address().port),
  );
  const stop = () => {
    for (const ws of wss.clients) ws.terminate();
    wss.close();
    server.close();
  };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
}
