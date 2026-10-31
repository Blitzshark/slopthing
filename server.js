import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { randomUUID, randomBytes } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";
import { Arena } from "./simulation.js";
import { SPELLS } from "./public/spells.js";
import {
  identifyRune,
  validDrawing,
  compactDrawing,
} from "./public/gestures.js";
import { Accounts, sessionToken } from "./accounts.js";
import { accountApi } from "./account-api.js";
import { Profiles, profileCookie } from "./profiles.js";
import { ROUND_COINS } from "./public/cards.js";
import { join as joinPath } from "node:path";
import { WAND_IDS } from "./public/cosmetics.js";
const root = fileURLToPath(new URL("./", import.meta.url));
const files = new Map([
  ["/", ["public/index.html", "text/html"]],
  ...[
    "game.js",
    "visuals.js",
    "world.js",
    "spells.js",
    "gestures.js",
    "vfx.js",
    "spell-visuals.js",
    "landscapes.js",
    "cosmetics.js",
    "wands.js",
    "pacing.js",
    "cards.js",
    "account-ui.js",
    "cinematics.js",
    "style.css",
  ].map((id) => [
    "/" + id,
    ["public/" + id, id.endsWith(".css") ? "text/css" : "text/javascript"],
  ]),
  ["/models/dragon.json", ["public/models/dragon.json", "application/json"]],
  [
    "/models/dragon-detail.jpg",
    ["public/models/dragon-detail.jpg", "image/jpeg"],
  ],
  [
    "/models/dragon-color.jpg",
    ["public/models/dragon-color.jpg", "image/jpeg"],
  ],
  ...["pistol", "shotgun", "rocket"].map((id) => [
    "/models/guns/" + id + ".json",
    ["public/models/guns/" + id + ".json", "application/json"],
  ]),
  ["/models/wizard.json", ["public/models/wizard.json", "application/json"]],
  [
    "/models/wizard-texture-0.png",
    ["public/models/wizard-texture-0.png", "image/png"],
  ],
  [
    "/vendor/three.js",
    ["node_modules/three/build/three.module.js", "text/javascript"],
  ],
  [
    "/vendor/three.core.js",
    ["node_modules/three/build/three.core.js", "text/javascript"],
  ],
  [
    "/vendor/skeleton.js",
    [
      "node_modules/three/examples/jsm/utils/SkeletonUtils.js",
      "text/javascript",
    ],
  ],
]);
for (const id of WAND_IDS) {
  const path = "/models/wands/" + id + "/model.json";
  files.set(path, ["public" + path, "application/json"]);
  const json = JSON.parse(readFileSync(root + "public" + path, "utf8"));
  for (const image of json.images || [])
    if (
      typeof image.url === "string" &&
      image.url.startsWith("/models/wands/" + id + "/")
    )
      files.set(image.url, [
        "public" + image.url,
        image.url.endsWith(".jpg") ? "image/jpeg" : "image/png",
      ]);
}
export function createGameServer({
  bots = 1,
  random = Math.random,
  autoTick = true,
  profileFile = null,
  accountFile = ":memory:",
} = {}) {
  const profiles = new Profiles(profileFile),
    accounts = new Accounts(accountFile);
  function resolveProfile(
    headers,
    account = accounts.current(sessionToken(headers)),
  ) {
    let id = profileCookie(headers);
    if (account) {
      const linked = accounts.linked(account.id);
      if (linked) id = linked;
      else {
        if (id && accounts.profileOwner(id)) id = null;
        const p = profiles.get(id);
        id = p.id;
        accounts.link(account.id, id);
      }
    } else if (id && accounts.profileOwner(id)) id = null;
    const profile = profiles.get(id);
    if (account?.username.toLowerCase() === "bryan")
      profiles.unlockAll(profile.id);
    return profile;
  }
  const api = accountApi({
    accounts,
    profiles,
    resolveProfile,
    onChange(token, headers) {
      for (const [ws, s] of clients)
        if (
          (token && s.token === token) ||
          (!s.accountId && s.profileId === profileCookie(headers))
        )
          ws.close(1000, "Account changed");
    },
  });
  const rooms = new Map(),
    clients = new Map();
  const server = createServer(async (req, res) => {
    const path = req.url?.split("?")[0];
    if (await api(req, res, path)) return;
    if (path === "/health") {
      res.writeHead(200, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      return res.end(
        JSON.stringify({
          ok: true,
          version: "4.9.0",
          game: "Wizard Riot",
          duels: rooms.size,
          players: [...clients.values()].filter((s) => s.player?.joined).length,
        }),
      );
    }
    const entry = files.get(path);
    if (!entry || req.method !== "GET") {
      res.writeHead(404);
      return res.end("Not found");
    }
    try {
      const gzip =
        (path === "/models/wizard.json" ||
          path === "/models/dragon.json" ||
          (path.startsWith("/models/wands/") && path.endsWith("/model.json")) ||
          /^\/models\/guns\/(pistol|shotgun|rocket)\.json$/.test(path)) &&
        /\bgzip\b/.test(req.headers["accept-encoding"] || "");
      const bytes = await readFile(root + entry[0] + (gzip ? ".gz" : ""));
      res.writeHead(200, {
        "Content-Type": entry[1],
        "Cache-Control": "no-cache",
        "X-Content-Type-Options": "nosniff",
        Vary: "Accept-Encoding",
        ...(gzip ? { "Content-Encoding": "gzip" } : {}),
        ...(path === "/"
          ? {
              "Set-Cookie":
                "wizard_profile=" +
                resolveProfile(req.headers).id +
                "; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000" +
                (req.headers["x-forwarded-proto"] === "https"
                  ? "; Secure"
                  : ""),
            }
          : {}),
      });
      res.end(bytes);
    } catch {
      res.writeHead(500);
      res.end("Unavailable");
    }
  });
  const wss = new WebSocketServer({ server, maxPayload: 8192 }),
    send = (ws, data) => {
      if (ws.readyState === WebSocket.OPEN && ws.bufferedAmount < 300000)
        ws.send(JSON.stringify(data));
    };
  function join(session, message, ws) {
    if (session.player?.joined) {
      send(ws, { type: "joined", id: session.id, code: session.arena.code });
      return;
    }
    const requested =
      typeof message.room === "string" ? message.room.trim().toUpperCase() : "";
    let arena;
    if (requested) {
      if (!/^[A-Z0-9]{6}$/.test(requested) || !rooms.has(requested)) {
        send(ws, {
          type: "error",
          message: "That duel was not found. Check the invite code.",
        });
        return;
      }
      arena = rooms.get(requested);
      if (
        [...arena.players.values()].filter((p) => p.joined && !p.bot).length >=
        2
      ) {
        send(ws, {
          type: "error",
          message: "That duel already has two wizards.",
        });
        return;
      }
    } else
      arena = [...rooms.values()].find(
        (a) =>
          [...a.players.values()].filter((p) => p.joined && !p.bot).length ===
          1,
      );
    if (!arena) {
      if (rooms.size >= 12) {
        send(ws, {
          type: "error",
          message: "All dueling platforms are busy. Try again shortly.",
        });
        return;
      }
      let code;
      do {
        code = randomBytes(3).toString("hex").toUpperCase();
      } while (rooms.has(code));
      arena = new Arena({
        bots,
        random,
        code,
        onRoundEnd(winner, players) {
          const rewarded = new Set();
          for (const p of players) {
            if (p.bot || !p.profileId || rewarded.has(p.profileId)) continue;
            rewarded.add(p.profileId);
            profiles.award(
              p.profileId,
              winner
                ? winner.id === p.id
                  ? ROUND_COINS.win
                  : ROUND_COINS.loss
                : ROUND_COINS.draw,
            );
          }
          for (const [ws, s] of clients)
            if (rewarded.has(s.profileId))
              send(ws, { type: "wallet", ...profiles.view(s.profileId) });
        },
      });
      rooms.set(code, arena);
    }
    const p = arena.add(
      session.account?.username ||
        (typeof message.name === "string" ? message.name : "Wanderer"),
      false,
      session.id,
    );
    p.profileId = session.profileId;
    p.collection = profiles.view(session.profileId).owned;
    if (!arena.join(p)) {
      arena.remove(p.id);
      send(ws, { type: "error", message: "That duel is full." });
      return;
    }
    session.arena = arena;
    session.player = p;
    send(ws, { type: "joined", id: p.id, code: arena.code });
  }
  wss.on("connection", (ws, req) => {
    ws.on("error", () => {});
    if (clients.size >= 32) {
      ws.close(1013, "Server full");
      return;
    }
    const account = accounts.current(sessionToken(req.headers));
    const profile = resolveProfile(req.headers, account);
    const session = {
      id: randomUUID(),
      arena: null,
      player: null,
      profileId: profile.id,
      account,
      accountId: account?.id || null,
      token: sessionToken(req.headers),
    };
    clients.set(ws, session);
    send(ws, {
      type: "welcome",
      id: session.id,
      wallet: profiles.view(profile.id),
      user: account,
    });
    let windowAt = Date.now(),
      messages = 0;
    ws.on("message", (bytes) => {
      if (Date.now() - windowAt > 1000) {
        windowAt = Date.now();
        messages = 0;
      }
      if (++messages > 100) {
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
        join(session, m, ws);
        return;
      }
      if (m.type === "buy-card") {
        const result = profiles.buy(session.profileId, m.spell);
        if (result.ok)
          for (const s of clients.values())
            if (s.profileId === session.profileId && s.player)
              s.player.collection = profiles.view(s.profileId).owned;
        for (const [peer, s] of clients)
          if (s.profileId === session.profileId)
            send(peer, {
              type: "wallet",
              ...profiles.view(s.profileId),
              ...(peer === ws ? { purchase: result } : {}),
            });
        return;
      }
      const p = session.player,
        a = session.arena;
      if (!p?.joined) return;
      if (
        m.type === "preferences" &&
        typeof m.runeColor === "string" &&
        /^#[0-9a-fA-F]{6}$/.test(m.runeColor)
      )
        p.runeColor = m.runeColor;
      if (
        m.type === "preferences" &&
        typeof m.wand === "string" &&
        (m.wand === "none" || WAND_IDS.includes(m.wand))
      )
        p.wand = m.wand;
      if (
        m.type === "drawing" &&
        !a.cinematicActive &&
        a.phase === "active" &&
        p.freeze <= 0 &&
        p.silencedUntil <= a.time
      ) {
        const strokes =
          m.strokes || (Array.isArray(m.stroke) ? [m.stroke] : null);
        if (!validDrawing(strokes) || strokes.flat().length > 128) return;
        p.drawing = {
          spell: null,
          start: p.drawing?.start || a.time,
          updated: a.time,
          duration: 2,
          points: null,
          strokes,
        };
      }
      if (m.type === "cancel-drawing") p.drawing = null;
      if (m.type === "cast") {
        if (a.cinematicActive) {
          send(ws, {
            type: "cast-result",
            ok: false,
            reason: "Spell sequence in progress.",
          });
          return;
        }
        const input = m.strokes || m.stroke;
        if (
          !(m.strokes
            ? validDrawing(m.strokes)
            : Array.isArray(m.stroke) &&
              m.stroke.length >= 6 &&
              m.stroke.length <= 192)
        ) {
          send(ws, {
            type: "cast-result",
            ok: false,
            reason: "Draw a complete rune.",
          });
          return;
        }
        const stamp = performance.now();
        if (stamp - (session.runeAt || -1000) < 120) {
          send(ws, {
            type: "cast-result",
            ok: false,
            reason: "Wait a moment before drawing again.",
          });
          return;
        }
        session.runeAt = stamp;
        const gesture = identifyRune(input, p.spells),
          spell = gesture.id;
        const ok = gesture.ok && a.cast(p, input, undefined, gesture);
        p.drawing = null;
        send(ws, {
          type: "cast-result",
          ok,
          spell: spell || null,
          cooldown: Math.max(0, (p.cooldowns[spell] || 0) - a.time),
          reason: !gesture.ok
            ? gesture.reason
            : a.phase !== "active"
              ? "Round not active."
              : p.freeze > 0
                ? "Frozen."
                : p.silencedUntil > a.time
                  ? "Silenced."
                  : p.mana < SPELLS[spell].cost
                    ? "Not enough mana."
                    : "Spell is recovering.",
        });
      }
      // This mode deliberately does not accept movement or client-authored positions.
    });
    ws.on("close", () => {
      clients.delete(ws);
      if (session.arena) {
        session.arena.remove(session.id);
        if (
          ![...session.arena.players.values()].some((p) => p.joined && !p.bot)
        )
          rooms.delete(session.arena.code);
      }
    });
  });
  let ticks = 0,
    last = performance.now(),
    accumulator = 0;
  function tick() {
    for (const a of rooms.values()) a.tick();
    if (++ticks % 3 === 0) {
      const packets = new Map();
      for (const a of rooms.values())
        packets.set(a, {
          type: "state",
          ...a.snapshot(),
          events: a.events.splice(0),
        });
      for (const [ws, s] of clients)
        if (s.arena) send(ws, packets.get(s.arena));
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
    rooms,
    clients,
    profiles,
    accounts,
    get arena() {
      return rooms.values().next().value || null;
    },
    tick,
    close: () =>
      new Promise((resolve) => {
        clearInterval(timer);
        for (const ws of clients.keys()) ws.terminate();
        wss.close();
        server.close(() => {
          accounts.close();
          resolve();
        });
      }),
  };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const saveDirectory =
    process.env.DATA_DIR || process.env.RAILWAY_VOLUME_MOUNT_PATH || "./data";
  const { server } = createGameServer({
    accountFile: joinPath(saveDirectory, "arena.sqlite"),
    profileFile: joinPath(
      process.env.DATA_DIR || process.env.RAILWAY_VOLUME_MOUNT_PATH || "./data",
      "profiles.json",
    ),
  });
  server.listen(Number(process.env.PORT) || 3000, "0.0.0.0", () =>
    console.log("Wizard Riot duels listening"),
  );
}
