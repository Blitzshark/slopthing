import { randomUUID } from "node:crypto";
import { movementState } from "./public/prediction.js";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { WebSocketServer, WebSocket } from "ws";
import { arenaRoom } from "./arena.js";
import { accountStore } from "./accounts.js";
import {
  VERSION,
  MODES,
  appearance,
  clamp,
  voiceGain,
} from "./public/shared.js";
const root = fileURLToPath(new URL("./public/", import.meta.url));
const files = new Map([
  ["/", ["index.html", "text/html"]],
  ...[
    "game.js",
    "shared.js",
    "maps.js",
    "controls.js",
    "combat.js",
    "animation.js",
    "motion.js",
    "prediction.js",
    "cosmetics.js",
    "crates.js",
    "effects.js",
    "batching.js",
    "spectator.js",
    "ragdoll.js",
    "render.js",
    "viewmodels.js",
    "voice.js",
    "voice-processor.js",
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
const sessionToken = (req) =>
  (req.headers.cookie || "")
    .split(";")
    .map((s) => s.trim())
    .find((s) => s.startsWith("session="))
    ?.slice(8);
export function createGameServer({ database, seed } = {}) {
  const accounts = accountStore(
      database ||
        join(
          process.env.DATA_DIR ||
            process.env.RAILWAY_VOLUME_MOUNT_PATH ||
            "./data",
          "placeholder.sqlite",
        ),
    ),
    events = [],
    invitations = new Map(),
    rates = new Map();
  const matchSession = randomUUID();
  let eventId = 0;
  const room = arenaRoom({
    seed,
    onEvent: (e) => {
      events.push({ ...e, eventId: ++eventId });
      if (events.length > 150) events.shift();
      if (e.type === "finished") {
        const awarded = new Set();
        for (const p of room.players.values())
          if (
            p.accountId &&
            !p.bot &&
            p.active &&
            Date.now() - (p.joinedAt || Date.now()) >= 30000 &&
            !awarded.has(p.accountId)
          ) {
            accounts.awardCrates(
              { id: p.accountId },
              matchSession + ":" + room.snapshot().round,
              p.team === e.winner ? 2 : 1,
            );
            awarded.add(p.accountId);
          }
      }
    },
  });
  const rate = (key, max, span = 1000) => {
    const now = Date.now();
    let r = rates.get(key);
    if (!r || now >= r.until) {
      r = { count: 0, until: now + span };
      rates.set(key, r);
    }
    return ++r.count <= max;
  };
  const json = (res, data, status = 200) => {
    res.writeHead(status, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(data));
  };
  function cookie(req, res, token) {
    const secure =
      req.socket.encrypted ||
      String(req.headers["x-forwarded-proto"] || "")
        .split(",")[0]
        .trim() === "https";
    res.setHeader(
      "Set-Cookie",
      `session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=7776000${secure ? "; Secure" : ""}`,
    );
  }
  async function body(req) {
    let data = "";
    for await (const chunk of req) {
      data += chunk;
      if (data.length > 4096) throw Error("Request too large.");
    }
    return JSON.parse(data || "{}");
  }
  function online() {
    return [...room.players.values()]
      .filter((p) => !p.bot)
      .map((p) => ({
        id: p.id,
        username: p.username,
        accountId: p.accountId,
        active: p.active,
        team: p.team,
        squad: p.squad,
      }));
  }
  function syncAccount(a) {
    for (const p of room.players.values())
      if (p.accountId === a.id) {
        p.username = a.username;
        p.appearance = appearance(JSON.parse(a.appearance));
        p.finish = accounts.cosmetics(a).equipped;
        p.skins = accounts.cosmetics(a).weaponSkins;
      }
  }
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://localhost");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Referrer-Policy", "same-origin");
      if (url.pathname === "/health")
        return json(res, { ok: true, version: VERSION });
      if (url.pathname.startsWith("/api/")) {
        if (
          req.headers.origin &&
          req.headers.origin !==
            `${req.socket.encrypted ? "https" : "http"}://${req.headers.host}` &&
          req.headers.origin !== `https://${req.headers.host}`
        )
          return json(res, { error: "Origin not allowed." }, 403);
        const token = sessionToken(req),
          a = accounts.current(token),
          path = url.pathname;
        if (req.method === "GET" && path === "/api/version")
          return json(res, { version: VERSION });
        if (req.method === "GET" && path === "/api/me") {
          if (a) {
            accounts.renew(token);
            cookie(req, res, token);
          }
          return json(res, { account: accounts.publicAccount(a) });
        }
        if (req.method === "GET" && path === "/api/crates") {
          if (!a)
            return json(
              res,
              { error: "Sign in to save your crates and finishes." },
              401,
            );
          return json(res, { profile: accounts.cosmetics(a) });
        }
        if (req.method === "GET" && path === "/api/friends") {
          if (!a) return json(res, { error: "Sign in to save friends." }, 401);
          return json(res, {
            ...accounts.social(a),
            online: online().filter((p) => p.accountId !== a.id),
          });
        }
        if (req.method !== "POST")
          return json(res, { error: "Not found." }, 404);
        if (!rate("http:" + req.socket.remoteAddress, 80, 60000))
          return json(
            res,
            { error: "Too many requests. Try again shortly." },
            429,
          );
        const data = await body(req);
        if (path === "/api/register" || path === "/api/login") {
          if (!rate("auth:" + req.socket.remoteAddress, 12, 60000))
            throw Error("Too many sign-in attempts. Wait a minute.");
          const user =
            path === "/api/register"
              ? await accounts.register(
                  data.username,
                  data.password,
                  data.appearance,
                )
              : await accounts.login(data.username, data.password);
          cookie(req, res, accounts.session(user));
          return json(res, { account: accounts.publicAccount(user) });
        }
        if (path === "/api/logout") {
          accounts.logout(token);
          res.setHeader(
            "Set-Cookie",
            "session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0",
          );
          return json(res, { ok: true });
        }
        if (!a) return json(res, { error: "Sign in first." }, 401);
        if (path === "/api/crates") {
          if (!rate("crate:" + a.id, 2, 1000))
            return json(
              res,
              { error: "Wait for the current crate to finish." },
              429,
            );
          const result = accounts.crateAction(a, data);
          syncAccount(a);
          return json(res, result);
        }
        if (path === "/api/friends")
          return json(res, accounts.friend(a, data.action, data.value));
        if (path === "/api/appearance") {
          const updated = accounts.saveLook(a, data);
          syncAccount(updated);
          return json(res, { account: accounts.publicAccount(updated) });
        }
        if (path === "/api/rename") {
          const updated = accounts.rename(a, data.username);
          syncAccount(updated);
          return json(res, { account: accounts.publicAccount(updated) });
        }
        return json(res, { error: "Not found." }, 404);
      }
      const asset = files.get(url.pathname);
      if (!asset) return json(res, { error: "Not found." }, 404);
      const data = await readFile(join(root, asset[0]));
      res.writeHead(200, {
        "Content-Type": asset[1],
        "Cache-Control": "no-cache",
      });
      res.end(data);
    } catch (e) {
      json(res, { error: e.message || "Request failed." }, 400);
    }
  });
  const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });
  const send = (ws, data) => {
    if (ws.readyState === WebSocket.OPEN && ws.bufferedAmount < 180000)
      ws.send(JSON.stringify(data));
  };
  server.on("upgrade", (req, socket, head) => {
    const path = new URL(req.url, "http://localhost").pathname;
    if (
      path !== "/multiplayer" ||
      (req.headers.origin &&
        !["http://" + req.headers.host, "https://" + req.headers.host].includes(
          req.headers.origin,
        ))
    ) {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) =>
      wss.emit("connection", ws, req),
    );
  });
  wss.on("connection", (ws, req) => {
    if ([...room.players.values()].filter((p) => !p.bot).length >= 24) {
      ws.close(1013, "Arena full. Try again shortly.");
      return;
    }
    const token = sessionToken(req),
      account = accounts.current(token),
      p = room.add({
        username:
          account?.username ||
          "Guest " + Math.floor(Math.random() * 9000 + 1000),
        accountId: account?.id,
        look: account ? JSON.parse(account.appearance) : {},
      });
    p.finish = account ? accounts.cosmetics(account).equipped : null;
    p.skins = account ? accounts.cosmetics(account).weaponSkins : {};
    ws.playerId = p.id;
    p.token = token;
    p.alive = true;
    send(ws, {
      type: "welcome",
      id: p.id,
      version: VERSION,
      account: accounts.publicAccount(account),
    });
    ws.on("pong", () => (p.alive = true));
    ws.on("message", (data, binary) => {
      try {
        const now = Date.now();
        if (binary) {
          if (!p.voice || data.length !== 1280 || !rate("audio:" + p.id, 30))
            return;
          const packet = Buffer.concat([Buffer.from(p.id), data]);
          for (const other of wss.clients) {
            const q = room.players.get(other.playerId);
            if (
              other !== ws &&
              other.readyState === WebSocket.OPEN &&
              q?.voice &&
              voiceGain(q, p) > 0 &&
              other.bufferedAmount < 32768
            )
              other.send(packet, { binary: true });
          }
          return;
        }
        if (!rate("ws:" + p.id, 130)) return;
        const m = JSON.parse(data);
        if (m.type === "join") {
          if (rate("join:" + p.id, 2, 2000)) room.join(p, m.mode, now);
        } else if (
          m.type === "input" &&
          rate("input:" + p.id, 100) &&
          Number.isFinite(m.yaw) &&
          Number.isFinite(m.pitch)
        ) {
          p.yaw = m.yaw % (Math.PI * 2);
          p.pitch = clamp(m.pitch, -1.45, 1.45);
          p.input = Object.fromEntries(
            [
              "forward",
              "backward",
              "left",
              "right",
              "jump",
              "sprint",
              "crouch",
              "aim",
              "fire",
            ].map((k) => [k, m[k] === true]),
          );
          p.lastInput = now;
          if (m.seq !== undefined)
            room.receiveCommand(
              p,
              { ...p.input, yaw: p.yaw, pitch: p.pitch, seq: m.seq },
              now,
            );
        } else if (
          m.type === "shoot" &&
          Number.isFinite(m.yaw) &&
          Number.isFinite(m.pitch) &&
          rate("shot:" + p.id, 15)
        ) {
          p.yaw = m.yaw % (Math.PI * 2);
          p.pitch = clamp(m.pitch, -1.45, 1.45);
          p.input.sprint = false;
          p.sprinting = false;
          room.shoot(p, now);
        } else if (m.type === "slot") room.switchWeapon(p, m.slot);
        else if (m.type === "reload") room.reload(p, now);
        else if (m.type === "special") room.special(p, now);
        else if (m.type === "ultimate") room.ultimate(p, now);
        else if (m.type === "pickup") room.pickup(p, now);
        else if (
          m.type === "vote" &&
          MODES.some((mode) => mode.id === m.mode)
        ) {
          p.vote = m.mode;
          send(ws, { type: "notice", text: "Vote saved for the next match." });
        } else if (m.type === "ping")
          send(ws, { type: "pong", sent: m.sent, time: now });
        else if (m.type === "voice") {
          p.voice = m.enabled === true;
        } else if (
          m.type === "chat" &&
          rate("chat:" + p.id, 5, 5000) &&
          typeof m.text === "string"
        ) {
          const text = m.text
            .trim()
            .slice(0, 240)
            .replace(/[\u0000-\u001f]/g, "");
          if (text)
            for (const other of wss.clients)
              send(other, {
                type: "chat",
                id: p.id,
                name: p.username,
                text,
                team: p.team,
              });
        } else if (m.type === "invite" && rate("invite:" + p.id, 3, 10000)) {
          const target = room.players.get(m.id);
          if (!target || target.bot || target.id === p.id)
            throw Error("Choose another online player.");
          const squad = p.squad || p.id;
          if (
            [...room.players.values()].filter((q) => q.squad === squad)
              .length >= 4
          )
            throw Error("Squads hold four players.");
          const id = String(++eventId);
          invitations.set(id, {
            id,
            from: p.id,
            to: target.id,
            expires: now + 30000,
          });
          for (const other of wss.clients)
            if (other.playerId === target.id)
              send(other, {
                type: "invite",
                id,
                from: p.id,
                name: p.username,
                expires: now + 30000,
              });
          send(ws, { type: "notice", text: "Squad invitation sent." });
        } else if (m.type === "invite-reply") {
          const invite = invitations.get(m.id);
          if (!invite || invite.to !== p.id || invite.expires < now)
            throw Error("Invitation expired.");
          invitations.delete(m.id);
          if (!m.accept) return;
          const leader = room.players.get(invite.from);
          if (!leader) throw Error("Player went offline.");
          const squad = leader.squad || leader.id;
          if (
            [...room.players.values()].filter((q) => q.squad === squad)
              .length >= 4
          )
            throw Error("Squad is full.");
          leader.squad = squad;
          p.squad = squad;
          if (leader.active && !p.active) room.join(p, room.getMode(), now);
          if (leader.team && p.team !== leader.team) {
            p.team = leader.team;
            p.hp = 0;
            p.respawnAt = now + 1500;
          }
          send(ws, {
            type: "notice",
            text: `Joined ${leader.username}’s squad. You spawn on the same team.`,
          });
        } else if (m.type === "squad-leave") {
          p.squad = null;
          send(ws, { type: "notice", text: "You left the squad." });
        }
      } catch (e) {
        send(ws, { type: "notice", text: e.message || "Action failed." });
      }
    });
    ws.on("close", () => {
      room.remove(p.id);
      for (const [id, r] of invitations)
        if (r.from === p.id || r.to === p.id) invitations.delete(id);
      for (const key of rates.keys())
        if (key.endsWith(":" + p.id)) rates.delete(key);
    });
    ws.on("error", () => {});
  });
  let previous = performance.now(),
    ticks = 0;
  const timer = setInterval(() => {
    const current = performance.now(),
      now = Date.now();
    room.tick(now, Math.min(0.05, (current - previous) / 1000));
    previous = current;
    if (++ticks % 2 === 0) {
      const state = room.snapshot(now),
        batch = events.splice(0);
      for (const ws of wss.clients) {
        const p = room.players.get(ws.playerId);
        if (!p) continue;
        send(ws, {
          type: "state",
          time: now,
          ...state,
          events: batch,
          online: online(),
          self: {
            ...state.players.find((q) => q.id === p.id),
            active: p.active,
            inventory: p.inventory,
            slot: p.slot,
            motion: movementState(p),
            simulationTime: p.simulationTime,
            lastProcessedInput: p.lastProcessedInput,
            previousPosition: p.previousPosition,

            vote: p.vote,
          },
        });
      }
    }
  }, 1000 / 60);
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      const p = room.players.get(ws.playerId);
      if (!p?.alive) {
        ws.terminate();
        continue;
      }
      p.alive = false;
      ws.ping();
    }
    for (const [id, r] of invitations)
      if (r.expires < Date.now()) invitations.delete(id);
    for (const [key, r] of rates) if (r.until < Date.now()) rates.delete(key);
  }, 15000);
  server.on("close", () => {
    clearInterval(timer);
    clearInterval(heartbeat);
    accounts.close();
  });
  return { server, wss, room, players: room.players, accounts };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { server, wss } = createGameServer();
  server.listen(Number(process.env.PORT || 3000), "0.0.0.0", () =>
    console.log("Placeholder arena listening on", server.address().port),
  );
  const stop = () => {
    for (const ws of wss.clients) ws.terminate();
    wss.close();
    server.close();
  };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
}
