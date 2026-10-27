import { villageLife } from "./village.js";
import { loadout } from "./public/catalog.js";
import { VERSION, CHANGELOG } from "./public/release.js";
import { bossRoom } from "./bosses.js";
import { teleportRequests } from "./social.js";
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
  voiceGain,
  canStand,
  WORLD_LIMIT,
  jump,
  vertical,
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
    "release.js",
    "music.js",
    "boss-view.js",
    "boss-rules.js",
    "extras.js",
    "catalog.js",
    "controls.js",
    "expansion.js",
    "equipment-view.js",
    "shared.js",
    "voice.js",
    "voice-processor.js",
    "ui.js",
    "chat-bubbles.js",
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
  let closed = false;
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
    village = villageLife(physics),
    tp = teleportRequests(),
    boss = bossRoom({
      onVictory: (fight) => {
        for (const m of fight.players)
          if (m.accountId && m.damage >= 20)
            accounts.reward(m.accountId, "boss:" + fight.id, 60);
        broadcast({ type: "round-rewards" });
      },
    }),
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
    grabbed: p.grabbed || p.grabbedPlayer || null,
    grabbedBy: p.grabbedBy || null,
    vy: p.vy || 0,
    hp: p.hp || 100,
    sitting: p.sitting || null,
    wanted: Date.now() < (p.wantedUntil || 0),
    punchAt: p.punchAt || 0,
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
  function sessionCookie(req, res, token) {
    const proto = String(req.headers["x-forwarded-proto"] || "")
      .split(",")[0]
      .trim();
    const secure = proto === "https" || req.socket.encrypted;
    res.setHeader(
      "Set-Cookie",
      `session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=7776000${secure ? "; Secure" : ""}`,
    );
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
    if (path === "/api/version")
      return json(200, { version: VERSION, changelog: CHANGELOG });
    if (path === "/health")
      return json(200, { ok: true, players: players.size });
    if (path.startsWith("/api/")) {
      try {
        if (req.method === "GET" && path === "/api/me") {
          const token = cookie(req),
            a = accounts.current(token);
          if (a) {
            accounts.renew(token);
            sessionCookie(req, res, token);
          }
          return json(200, { account: accounts.publicAccount(a) });
        }
        if (req.method === "GET" && path === "/api/friends") {
          const a = accounts.current(cookie(req));
          return a
            ? json(200, accounts.social(a))
            : json(401, { error: "Sign in to add friends." });
        }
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
          sessionCookie(req, res, token);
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
            "session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0",
          );
          return json(200, { ok: true });
        }
        const a = accounts.current(cookie(req));
        if (path === "/api/save") {
          const p = players.get(body.playerId);
          if (p?.accountId && p.accountId !== a?.id)
            return json(403, { error: "Sign in to save this player." });
          const position =
            p && !p.party && !p.vehicle && !p.ragdoll
              ? { x: p.x, z: p.z }
              : undefined;
          const profile = a
            ? accounts.saveProfile(a, { position, settings: body.settings })
            : {
                position: position || null,
                home: p?.home || null,
                settings: body.settings || {},
              };
          return json(200, {
            profile,
            appearance:
              p?.appearance || (a && JSON.parse(a.appearance)) || appearance(),
            version: VERSION,
          });
        }
        if (!a) return json(401, { error: "Sign in first." });
        if (path === "/api/friends") {
          if (body.action) {
            if (!rate("social:" + a.id, 20, 60000))
              return json(429, {
                error: "Wait a moment before sending more friend requests.",
              });
            const result = accounts.friend(a, body.action, body.target);
            broadcast({ type: "social-refresh" });
            return json(200, result);
          }
          return json(200, accounts.social(a));
        }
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
    const saved = a ? accounts.profile(a.id) : null;
    if (saved?.position && canStand(saved.position.x, saved.position.z))
      Object.assign(p, saved.position);
    p.home = saved?.home || null;
    p.hp = 100;
    p.vy = 0;
    p.loadout = loadout(saved?.settings?.loadout);
    p.allowGrab = saved?.settings?.allowGrab !== false;
    players.set(id, p);
    ws.playerId = id;
    send(ws, {
      type: "welcome",
      id,
      time: Date.now(),
      games: GAMES,
      version: VERSION,
      authenticated: !!a,
      home: p.home,
      settings: saved?.settings || {},
    });
    ws.on("pong", () => {
      p.alive = true;
    });
    ws.on("message", (data, isBinary) => {
      try {
        if (closed) return;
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
              voiceGain(p, players.get(other.playerId)) > 0 &&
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
          if (!p.sitting) p.yaw = m.yaw % (Math.PI * 2);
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
        } else if (m.type === "jump") {
          jump(p);
        } else if (m.type === "loadout" && !boss.member(id)) {
          p.loadout = loadout(m.loadout);
          const a = accounts.current(p.token);
          if (a) accounts.saveProfile(a, { settings: { loadout: p.loadout } });
          send(ws, { type: "loadout", loadout: p.loadout });
        } else if (m.type === "grab-permission") {
          p.allowGrab = m.allow !== false;
          const a = accounts.current(p.token);
          if (a)
            accounts.saveProfile(a, { settings: { allowGrab: p.allowGrab } });
        } else if (m.type === "punch") {
          try {
            const result = village.punch(p, now);
            if (result)
              send(ws, {
                type: "notice",
                text: result.npc + ": " + result.text,
              });
          } catch (e) {
            send(ws, { type: "notice", text: e.message });
          }
        } else if (m.type === "vendor") {
          try {
            const result = village.trade(
              p,
              m.id,
              m.steal === true,
              accounts,
              accounts.current(p.token),
              now,
            );
            send(ws, { type: "notice", text: result.text });
            send(ws, { type: "round-rewards" });
          } catch (e) {
            send(ws, { type: "notice", text: e.message });
          }
        } else if (m.type === "boss-join" && rate("bossjoin:" + id, 3, 3000)) {
          try {
            if (p.ragdoll) throw Error("Get up first.");
            physics.exit(p);
            physics.release(p);
            game.leave(id);
            boss.join(p, m.boss, m.bots, now);
          } catch (e) {
            send(ws, { type: "notice", text: e.message });
          }
        } else if (m.type === "boss-leave") {
          boss.leave(p);
          Object.assign(p, { x: 0, z: 13, vx: 0, vz: 0, input: {} });
        } else if (m.type === "boss-fire") {
          boss.fire(id, now);
        } else if (m.type === "boss-revive") {
          try {
            boss.revive(p, players, now);
          } catch (e) {
            send(ws, { type: "notice", text: e.message });
          }
        } else if (m.type === "tp-request" && rate("tpreq:" + id, 3, 10000)) {
          try {
            const target = players.get(m.to),
              request = tp.request(p, target, now);
            const targetWs = [...wss.clients].find(
              (c) => c.playerId === target.id,
            );
            if (targetWs) send(targetWs, { type: "tp-request", request });
            send(ws, {
              type: "notice",
              text: "Teleport request sent. It expires in 30 seconds.",
            });
          } catch (e) {
            send(ws, { type: "notice", text: e.message });
          }
        } else if (m.type === "tp-respond") {
          try {
            const from = tp.respond(m.id, p, m.accept === true, players, now);
            if (from)
              broadcast({
                type: "notice-private",
                to: from.id,
                text: "Teleport accepted.",
              });
          } catch (e) {
            send(ws, { type: "notice", text: e.message });
          }
        } else if (m.type === "home-set" && rate("homeset:" + id, 2, 3000)) {
          try {
            if (p.party || p.vehicle || p.ragdoll)
              throw Error("Set home while free and on foot.");
            p.home = { x: p.x, z: p.z };
            const a = accounts.current(p.token);
            if (a) accounts.saveProfile(a, { home: p.home });
            send(ws, { type: "home", home: p.home });
          } catch (e) {
            send(ws, { type: "notice", text: e.message });
          }
        } else if (m.type === "home-warp" && rate("home:" + id, 2, 5000)) {
          if (p.party || p.vehicle || p.ragdoll)
            send(ws, {
              type: "notice",
              text: "Leave your activity or car before warping home.",
            });
          else {
            const a = accounts.current(p.token),
              home = a ? accounts.profile(a.id).home : p.home;
            Object.assign(p, home || { x: 0, z: 13 }, {
              vx: 0,
              vz: 0,
              input: {},
            });
          }
        } else if (m.type === "resume" && !p.accountId && !p.party) {
          if (
            m.position &&
            Number.isFinite(m.position.x) &&
            Number.isFinite(m.position.z) &&
            Math.abs(m.position.x) <= WORLD_LIMIT &&
            Math.abs(m.position.z) <= WORLD_LIMIT &&
            canStand(m.position.x, m.position.z)
          )
            Object.assign(p, {
              x: m.position.x,
              z: m.position.z,
              vx: 0,
              vz: 0,
            });
          if (
            m.home &&
            Number.isFinite(m.home.x) &&
            Number.isFinite(m.home.z) &&
            canStand(m.home.x, m.home.z)
          )
            p.home = { x: m.home.x, z: m.home.z };
        } else if (m.type === "game-join" && rate("join:" + id, 3, 3000)) {
          try {
            if (p.ragdoll) throw Error("Get up before joining a game.");
            physics.exit(p);
            physics.release(p);
            p.vx = 0;
            p.vz = 0;
            boss.leave(p);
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
            const result = village.interact(p, physics, now);
            send(ws, { type: "interaction", interaction: result });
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
            boss.leave(p);
            Object.assign(p, destination, { vx: 0, vz: 0, input: {}, y: 0 });
          }
        } else if (m.type === "sandbox" && rate("sandbox:" + id, 5, 1000)) {
          try {
            if (p.ragdoll || p.vehicle)
              throw Error("Use sandbox tools on foot.");
            if (m.action === "spawn") physics.spawn(p, m.prop);
            else if (m.action === "grab")
              physics.grab(p, new Map([...players, ...village.npcs]));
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
      const a = closed ? null : accounts.current(p.token);
      if (a && !p.party && !p.vehicle && !p.ragdoll && canStand(p.x, p.z))
        accounts.saveProfile(a, { position: { x: p.x, z: p.z } });
      p.party = false;
      boss.leave(p);
      tp.disconnect(id);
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
      if (!p.vehicle && !p.ragdoll && !p.sitting) {
        const controls = Date.now() - p.lastInput > 500 ? {} : p.input;
        if (
          !boss.control(p, controls, dt, Date.now()) &&
          !game.control(p, controls, dt, Date.now())
        )
          move(p, controls, p.yaw, dt);
        if (!p.party) vertical(p, dt);
        else p.y = terrainHeight(p.x, p.z);
        if (Math.hypot(p.vx || 0, p.vz || 0) > 0.5) p.emote = null;
      }
    village.tick(players, Date.now(), dt);
    physics.tick(new Map([...players, ...village.npcs]), dt, Date.now());
    game.tick(players, Date.now(), dt);
    boss.tick(players, Date.now(), dt);
    if (++ticks % 2 === 0)
      broadcast({
        type: "state",
        time: Date.now(),
        players: [...players.values()].map(publicPlayer),
        game: game.snapshot(),
        physics: physics.snapshot(),
        boss: boss.snapshot(Date.now()),
        npcs: village.snapshot(),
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
    closed = true;
    clearInterval(tick);
    clearInterval(heartbeat);
    clearInterval(cleanRate);
    accounts.close();
  });
  return { server, wss, physics, players, boss, village };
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
