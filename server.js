import { botInput } from "./bots.js";
import { MAPS, mapInfo } from "./public/maps.js";
import { randomWeapons, canEquip, FIREARMS } from "./public/loadout.js";
import { accountStore, hashToken } from "./accounts.js";
import { createAccountApi, cookieToken } from "./http-api.js";
import { roundController, MODES } from "./rounds.js";
import { ULTIMATES, ultimateActive } from "./public/ultimates.js";
import { join } from "node:path";
import { BUNDLE } from "./public/catalog.js";
import { readdirSync } from "node:fs";
import { sanitizeLoadouts, sanitizeSetup } from "./public/attachments.js";
import {
  DUMMIES,
  COMBAT_ZONE,
  inCombat,
  wallHit as baseWallHit,
} from "./public/training.js";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { randomUUID, randomInt } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";
import {
  STEP,
  WEAPON,
  WEAPONS,
  weaponStats,
  spawn,
  move,
  aim,
  raySphere,
} from "./public/shared.js";
const root = fileURLToPath(new URL("./", import.meta.url));
const routes = new Map([
  ...[
    "c4",
    "grenade",
    "range-grenade",
    "truck",
    "gun-case",
    "gun-case-weapons",
    "ammo-rifle",
    "ammo-pistol",
  ].map((id) => [
    "/assets/" + id + ".json",
    ["public/assets/" + id + ".json", "application/json"],
  ]),
  ...BUNDLE.map((w) => [
    "/assets/" + w.id + ".json",
    ["public/assets/" + w.id + ".json", "application/json"],
  ]),
  ...readdirSync(root + "public/assets/textures")
    .filter((f) => f.endsWith(".png"))
    .map((f) => [
      "/assets/textures/" + f,
      ["public/assets/textures/" + f, "image/png"],
    ]),
  ...[
    "akm",
    "glock",
    "arms",
    "human",
    "sniper",
    "shotgun",
    "bazooka",
    "missile",
  ].map((id) => [
    "/assets/" + id + ".json",
    ["public/assets/" + id + ".json", "application/json"],
  ]),
  [
    "/vendor/skeleton.js",
    [
      "node_modules/three/examples/jsm/utils/SkeletonUtils.js",
      "text/javascript",
    ],
  ],
  ["/assets/pistol.json", ["public/assets/pistol.json", "application/json"]],
  ["/", ["public/index.html", "text/html"]],
  ...[
    "game.js",
    "radar.js",
    "crate-reel.js",
    "skin-card.js",
    "graphics.js",
    "graphics-settings.js",
    "shared.js",
    "viewmodel.js",
    "training.js",
    "range.js",
    "keybinds.js",
    "attachments.js",
    "gunsmith.js",
    "weapon-parts.js",
    "weapon-poses.js",
    "weather.js",
    "catalog.js",
    "rig-motion.js",
    "ultimates.js",
    "ability-vfx.js",
    "reloads.js",
    "cosmetics.js",
    "account-ui.js",
    "match-ui.js",
    "main-menu.js",
    "skin-materials.js",
    "maps.js",
    "map-world.js",
    "loadout.js",
    "comms.js",
    "voice-capture.js",
  ].map((f) => ["/" + f, ["public/" + f, "text/javascript"]]),
  ["/style.css", ["public/style.css", "text/css"]],
  [
    "/vendor/environment.js",
    [
      "node_modules/three/examples/jsm/environments/RoomEnvironment.js",
      "text/javascript",
    ],
  ],
  [
    "/vendor/three.js",
    ["node_modules/three/build/three.module.js", "text/javascript"],
  ],
  [
    "/vendor/three.core.js",
    ["node_modules/three/build/three.core.js", "text/javascript"],
  ],
]);
export function createGameServer({
  database,
  roundOptions = {},
  bots = 8,
  randomLoadouts = true,
} = {}) {
  const players = new Map(),
    bullets = [];
  const accounts = accountStore(
      database ||
        join(
          process.env.DATA_DIR ||
            process.env.RAILWAY_VOLUME_MOUNT_PATH ||
            "./data",
          "arena.sqlite",
        ),
    ),
    tickets = new Map(),
    rounds = roundController({ map: "desert", ...roundOptions }),
    strikes = [],
    fields = [];
  const api = createAccountApi({ accounts, players, tickets });
  const worldFor = (p) =>
    p?.kind === "dummy" || p?.kind === "bot" || p?.inLobby
      ? "training"
      : rounds.state.mapId;
  const hitWorld = (world, ...args) =>
    world !== "training" && rounds.state.destroyed
      ? null
      : baseWallHit(...args, mapInfo(world).boxes);
  const wallHit = (...args) =>
    rounds.state.destroyed
      ? null
      : baseWallHit(...args, mapInfo(rounds.state.mapId).boxes);

  const entities = new Map(
    DUMMIES.map((d) => [
      d.id,
      {
        ...spawn(),
        ...d,
        y: 0,
        kind: "dummy",
        health: 100,
        ammo: WEAPON.magazine,
        respawnAt: 0,
      },
    ]),
  );
  entities.set("training-bot", {
    ...spawn(),
    id: "training-bot",
    x: 25,
    z: -22,
    y: 0,
    kind: "bot",
    health: 100,
    ammo: WEAPON.magazine,
    respawnAt: 0,
    nextFire: 0,
    reloadUntil: 0,
    target: null,
    reactionAt: 0,
  });
  let time = 0,
    serial = 0;
  const server = createServer(async (req, res) => {
    if (req.url === "/rtc-config") {
      let iceServers = [{ urls: "stun:stun.l.google.com:19302" }];
      try {
        if (process.env.RTC_ICE_SERVERS)
          iceServers = JSON.parse(process.env.RTC_ICE_SERVERS);
      } catch {}
      res.writeHead(200, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      return res.end(JSON.stringify({ iceServers }));
    }
    if (await api(req, res)) return;
    if (req.url === "/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(
        JSON.stringify({ ok: true, version: "3.3.0", players: players.size }),
      );
    }
    const entry = routes.get(req.url?.split("?")[0]);
    if (!entry) {
      res.writeHead(404);
      return res.end("Not found");
    }
    try {
      const compressed =
        entry[0].startsWith("public/assets/") &&
        entry[0].endsWith(".json") &&
        !entry[0].endsWith("pistol.json") &&
        /\bgzip\b/.test(req.headers["accept-encoding"] || "");
      const data = await readFile(root + entry[0] + (compressed ? ".gz" : ""));
      if (compressed) res.setHeader("Content-Encoding", "gzip");
      res.setHeader("Vary", "Accept-Encoding");
      res.writeHead(200, {
        "Content-Type": entry[1],
        "Cache-Control": "no-cache",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(data);
    } catch {
      res.writeHead(500);
      res.end("Unavailable");
    }
  });
  const wss = new WebSocketServer({ server, maxPayload: 4096 });
  const send = (ws, data) => {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
  };
  const broadcast = (data) => {
    if (
      [
        "shot",
        "impact",
        "explosion",
        "arc",
        "ultimate",
        "throw",
        "detonation",
      ].includes(data.type) &&
      !data.world
    )
      data.world = worldFor(
        players.get(data.owner || data.id) ||
          entities.get(data.owner || data.id),
      );
    for (const p of players.values()) send(p.ws, data);
  };

  function activePlayers() {
    return [...players.values()].filter((p) => !p.inLobby);
  }
  function respawnPlayer(p) {
    if (p.savedAttachments) p.attachments = p.savedAttachments;
    p.slots = randomLoadouts ? randomWeapons() : null;
    const initial = p.slots?.[0] || "pistol",
      origin = mapInfo(rounds.state.mapId).spawns[p.team || 0];
    const members = activePlayers().filter((a) => a.team === p.team),
      slot = Math.max(0, members.indexOf(p));
    Object.assign(p, spawn(slot), {
      x: origin[0],
      z: origin[1] + (slot % 3) * 1.5,
      yaw: p.team === 0 ? -Math.PI / 2 : Math.PI / 2,
      health: 100,
      weapon: initial,
      mapId: worldFor(p),
      spectating: !!p.spectating,
      inventory: {},
      ammo: weaponStats(initial, p.attachments?.[initial]).magazine,
      reloadUntil: 0,
      reloadCapacity: null,
      slideTime: 0,
      slideCooldown: 0,
      slideVX: 0,
      slideVZ: 0,
      crouchHeld: false,
      nextFire: time,
      trigger: false,
      burnUntil: 0,
      slowUntil: 0,
      chronoUntil: 0,
      shield: 0,
      invulnerableUntil: 0,
      ultUntil: 0,
      ultCharges: 0,
    });
    p.queue = [];
    p.seq = p.received;
    send(p.ws, { type: "respawn", state: state(p) });
  }
  function enterRange(p) {
    Object.assign(
      p,
      spawn([...players.values()].filter((t) => t.inLobby).indexOf(p)),
      {
        inLobby: true,
        team: null,
        spectating: false,
        slots: null,
        weapon: "pistol",
        ammo: weaponStats("pistol", p.attachments?.pistol).magazine,
        health: 100,
        inventory: {},
        reloadUntil: 0,
        ultUntil: 0,
        ultimate: 0,
        slideTime: 0,
        slideCooldown: 0,
        queue: [],
        trigger: false,
      },
    );
    p.seq = p.received;
    send(p.ws, { type: "respawn", state: state(p) });
  }
  function beginReload(p) {
    const spec = weaponStats(p.weapon, p.attachments?.[p.weapon]);
    if (
      p.health <= 0 ||
      p.spectating ||
      (!p.inLobby && rounds.state.phase !== "active") ||
      p.reloadUntil ||
      p.ammo >= spec.magazine ||
      spec.melee ||
      spec.throwable
    )
      return false;
    p.reloadDuration =
      spec.reload *
      (ultimateActive(p, time) && p.ultWeapon === "p320" ? 0.5 : 1);
    p.reloadUntil = time + p.reloadDuration;
    p.reloadCapacity = spec.magazine;
    return true;
  }
  let botSerial = 0;
  function fillBots() {
    if (!bots) return;
    const count = rounds.state.mapId === "training" ? 0 : Math.floor(bots / 2);
    for (const team of [0, 1]) {
      let members = activePlayers().filter((p) => p.team === team);
      while (members.length > count && members.some((p) => p.isBot)) {
        const bot = members.find((p) => p.isBot);
        players.delete(bot.id);
        members = members.filter((p) => p !== bot);
      }
      while (members.length < count) {
        const index = ++botSerial,
          p = {
            ...spawn(),
            id: "match-bot-" + index,
            isBot: true,
            botIndex: index,
            ws: { readyState: 3 },
            inLobby: false,
            team,
            username:
              ["VANGUARD", "SENTINEL", "RANGER", "STRIKER"][index % 4] +
              " " +
              index,
            attachments: sanitizeLoadouts(null),
            roundKills: 0,
            roundDeaths: 0,
            ultimate: 0,
            nukeUsed: false,
            seq: 0,
            received: 0,
            queue: [],
            budget: 0,
            inspectAt: -10,
            inventory: {},
          };
        players.set(p.id, p);
        respawnPlayer(p);
        if (rounds.state.phase === "active") {
          rounds.join(p, time);
          if (rounds.state.mode === "bomb") {
            p.health = 0;
            p.respawnAt = Infinity;
          }
        }
        members.push(p);
      }
    }
  }
  function startRound(mode) {
    if (!(
      rounds.state.mode === "bomb" &&
      rounds.state.number > 0 &&
      !rounds.state.matchOver
    ))
      rounds.state.mapId = rounds.nextMap();
    fillBots();
    rounds.start(time, activePlayers(), mode);
    bullets.length = 0;
    strikes.length = 0;
    fields.length = 0;
    if (rounds.state.mapId === "training")
      for (const e of entities.values()) {
        e.health = 100;
        e.respawnAt = 0;
      }
    for (const p of activePlayers()) respawnPlayer(p);
    broadcast({ type: "round", round: rounds.snapshot(time) });
  }
  function finalizeRound() {
    if (rounds.state.reason === "BOMB DETONATED" && rounds.state.bomb?.site) {
      const [x, z] = rounds.state.bomb.site;
      broadcast({ type: "explosion", pos: { x, y: 0.5, z }, radius: 18 });
      for (const p of activePlayers())
        if (Math.hypot(p.x - x, p.z - z) < 18) {
          p.health = 0;
          p.respawnAt = Infinity;
        }
    }

    for (const [id, e] of entities) if (e.kind === "decoy") entities.delete(id);
    bullets.length = 0;
    strikes.length = 0;
    fields.length = 0;
    for (const entry of rounds.state.participants.values())
      if (entry.accountId) {
        accounts.reward(
          entry.accountId,
          rounds.state.id,
          entry.team === rounds.state.winner,
          entry.seconds || 0,
        );
        for (const p of players.values())
          if (p.accountId === entry.accountId)
            send(p.ws, {
              type: "profile",
              user: accounts.profile(p.accountId),
            });
      }
    broadcast({ type: "round", round: rounds.snapshot(time) });
  }
  function endRound(winner, reason) {
    if (rounds.finish(time, winner, reason)) finalizeRound();
  }
  function allowedHit(b, target) {
    const owner = players.get(b.owner) || entities.get(b.owner),
      world = b.world || worldFor(owner);
    if (worldFor(target) !== world || target.spectating) return false;
    if (world === "training") {
      if (target.kind === "dummy") return !b.bot;
      if (target.kind === "bot") return !b.bot && inCombat(owner || b.origin);
      if (b.bot) return !target.kind && inCombat(target);
      if (target.inLobby || owner?.inLobby) return false;
    }
    if (rounds.state.phase !== "active" || target.inLobby) return false;
    if (target.kind && target.kind !== "decoy") return false;
    if (b.owner === target.id) return true;
    return b.team !== target.team;
  }
  function damageTarget(target, amount, b, head = false) {
    if (target.health <= 0 || !allowedHit(b, target)) return 0;
    const owner =
      players.get(b.creditOwner || b.owner) || entities.get(b.owner);
    if (target.invulnerableUntil > time) return 0;
    if (target.shield > 0 && target.ultUntil > time) {
      const forward = aim(target.yaw, 0),
        dir = b.direction || { x: 0, y: 0, z: 0 };
      if (forward.x * -dir.x + forward.z * -dir.z > 0.2) {
        const blocked = Math.min(target.shield, amount);
        target.shield -= blocked;
        amount -= blocked;
        if (
          !b.reflected &&
          owner &&
          owner.id !== target.id &&
          target.ultWeapon === "p226"
        ) {
          damageTarget(owner, blocked * 0.35, {
            owner: target.id,
            team: target.team,
            world: worldFor(target),
            origin: target,
            direction: { x: -dir.x, y: -dir.y, z: -dir.z },
            weapon: "p226",
            reflected: true,
          });
          broadcast({
            type: "arc",
            from: { x: target.x, y: target.y + 1.2, z: target.z },
            to: { x: owner.x, y: owner.y + 1.2, z: owner.z },
          });
        }
      }
    }
    const before = target.health;
    target.health = Math.max(0, Math.round(target.health - amount));
    const dealt = before - target.health;
    if (!dealt) return 0;
    if (owner && !owner.kind) {
      owner.ultimate = Math.min(
        100,
        (owner.ultimate || 0) + dealt * (target.kind ? 0.08 : 0.22),
      );
      if (ultimateActive(owner, time) && owner.ultWeapon === "p320")
        owner.health = Math.min(100, owner.health + Math.round(dealt * 0.35));
    }
    if (b.effect === "burn") {
      target.burnUntil = time + 3;
      target.burnOwner = b.creditOwner || b.owner;
      target.burnTeam = b.team;
      target.nextBurn = time + 0.5;
    }
    if (b.effect === "frost") target.slowUntil = time + 2;
    if (target.health === 0) {
      target.respawnAt = time + (target.kind === "bot" ? 4 : 2);
      target.reloadUntil = 0;
      let scored = false;
      if (
        owner &&
        !owner.kind &&
        !target.kind &&
        owner.id !== target.id &&
        (!owner.accountId || owner.accountId !== target.accountId)
      ) {
        scored = rounds.score(owner, target);
        if (scored) {
          owner.ultimate = Math.min(100, (owner.ultimate || 0) + 20);
          accounts.recordKill(owner.accountId);
        }
      }
      if (!scored && !target.kind && !target.inLobby)
        target.roundDeaths = (target.roundDeaths || 0) + 1;
    }
    return dealt;
  }
  function visibleEnemy(p, maxRange = 90) {
    const origin = { x: p.x, y: p.y + 1.5, z: p.z };
    return [...players.values(), ...entities.values()]
      .filter(
        (t) =>
          t.id !== p.id &&
          t.health > 0 &&
          allowedHit({ owner: p.id, team: p.team, origin, bot: false }, t) &&
          t.kind !== "dummy",
      )
      .map((t) => ({
        target: t,
        distance: Math.hypot(t.x - p.x, t.z - p.z, t.y - p.y),
      }))
      .filter((v) => v.distance < maxRange)
      .sort((a, b) => a.distance - b.distance)
      .find((v) => {
        const d = {
          x: (v.target.x - origin.x) / v.distance,
          y: (v.target.y + 1.1 - origin.y) / v.distance,
          z: (v.target.z - origin.z) / v.distance,
        };
        const len = Math.hypot(d.x, d.y, d.z);
        for (const k of ["x", "y", "z"]) d[k] /= len;
        return wallHit(origin, d, v.distance) === null;
      })?.target;
  }
  function groundAim(p, max = 65) {
    const origin = { x: p.x, y: p.y + 1.62, z: p.z },
      d = aim(p.yaw, p.pitch);
    const distance = d.y < -0.02 ? Math.min(max, origin.y / -d.y) : max,
      hit = wallHit(origin, d, distance);
    const t = hit ?? distance;
    return {
      x: origin.x + d.x * t,
      y: Math.max(0.05, origin.y + d.y * t),
      z: origin.z + d.z * t,
    };
  }
  function activateUltimate(p) {
    const descriptor = ULTIMATES[p.weapon];
    if (
      !descriptor ||
      !canEquip(p, p.weapon) ||
      p.inLobby ||
      p.health <= 0 ||
      rounds.state.phase !== "active" ||
      (p.ultimate || 0) < 100 ||
      ultimateActive(p, time)
    )
      return false;
    p.ultimate = 0;
    p.ultWeapon = p.weapon;
    p.ultUntil = time + descriptor.duration;
    p.ultCharges = descriptor.charges || 0;
    const pos = { x: p.x, y: p.y + 1, z: p.z };
    const targetPos = groundAim(p, descriptor.kind === "gravity" ? 35 : 70);
    if (descriptor.kind === "blink") {
      const d = aim(p.yaw, 0);
      let last = { ...p };
      for (let n = 0.4; n <= 8; n += 0.4) {
        const next = { ...p, x: p.x + d.x * n, z: p.z + d.z * n };
        if (wallHit({ x: last.x, y: last.y + 0.8, z: last.z }, d, 0.4) !== null)
          break;
        last = next;
      }
      p.x = last.x;
      p.z = last.z;
      p.invulnerableUntil = time + 1.2;
      p.ammo = weaponStats(p.weapon, p.attachments?.[p.weapon]).magazine;
      send(p.ws, { type: "warp", state: state(p) });
    }
    if (descriptor.kind === "breach")
      explode(
        { owner: p.id, team: p.team, damage: 50, blast: 10, noSelf: true },
        pos,
      );
    if (descriptor.kind === "cluster") {
      for (let i = -2; i <= 2; i++) {
        const d = aim(p.yaw + i * 0.18, 0.4);
        strikes.push({
          kind: "grenade",
          owner: p.id,
          team: p.team,
          world: worldFor(p),
          pos: { ...pos },
          velocity: { x: d.x * 12, y: 6 + Math.abs(i), z: d.z * 12 },
          id: ++serial,
          at: time + 1.4 + Math.abs(i) * 0.25,
        });
      }
    }
    if (descriptor.kind === "shield") p.shield = 90;
    if (descriptor.kind === "overdrive")
      p.ammo = weaponStats(p.weapon, p.attachments?.[p.weapon]).magazine;
    if (descriptor.kind === "heal") p.health = Math.min(100, p.health + 40);
    if (descriptor.kind === "orbital")
      strikes.push({
        owner: p.id,
        team: p.team,
        pos: targetPos,
        at: time + 1.5,
        kind: "orbital",
      });
    if (descriptor.kind === "salvo")
      for (let i = 0; i < 3; i++)
        strikes.push({
          owner: p.id,
          team: p.team,
          pos,
          at: time + i * 0.55,
          kind: "homing",
        });
    if (descriptor.kind === "gravity")
      fields.push({
        owner: p.id,
        team: p.team,
        pos: targetPos,
        until: time + 6,
        kind: "gravity",
      });
    if (descriptor.kind === "chrono")
      fields.push({
        owner: p.id,
        team: p.team,
        pos,
        until: time + 6,
        kind: "chrono",
      });
    if (descriptor.kind === "cloak")
      for (const t of players.values())
        if (
          t.team !== p.team &&
          !t.inLobby &&
          Math.hypot(t.x - p.x, t.z - p.z) < 15
        )
          t.blindUntil = time + 1.4;
    if (descriptor.kind === "decoys")
      for (const sign of [-1, 1]) {
        const e = {
          ...spawn(),
          id: randomUUID(),
          kind: "decoy",
          owner: p.id,
          team: p.team,
          x: p.x + sign * 1.4,
          y: p.y,
          z: p.z - 0.5,
          health: 1,
          weapon: "mp5",
          ammo: 30,
          reloadUntil: 0,
          nextFire: time + 0.5,
          expiresAt: time + 8,
        };
        entities.set(e.id, e);
      }
    for (const effect of [...fields, ...strikes])
      if (effect.owner === p.id && !effect.world) effect.world = worldFor(p);
    broadcast({
      type: "ultimate",
      world: worldFor(p),
      id: p.id,
      weapon: p.weapon,
      kind: descriptor.kind,
      pos,
      target:
        descriptor.kind === "orbital" || descriptor.kind === "gravity"
          ? targetPos
          : null,
      duration: descriptor.duration,
    });
    return true;
  }
  function equip(p, id) {
    if (!Object.hasOwn(WEAPONS, id) || id === p.weapon || !canEquip(p, id))
      return;
    p.inventory ||= {};
    p.inventory[p.weapon || "pistol"] = {
      ammo: p.ammo,
      reloadUntil: p.reloadUntil,
      reloadCapacity: p.reloadCapacity,
      reloadDuration: p.reloadDuration,
      nextFire: p.nextFire,
    };
    Object.assign(
      p,
      p.inventory[id] || {
        ammo: weaponStats(id, p.attachments?.[id]).magazine,
        reloadUntil: 0,
        reloadCapacity: null,
        reloadDuration: weaponStats(id, p.attachments?.[id]).reload,
        nextFire: 0,
      },
    );
    p.weapon = id;
    p.trigger = false;
  }
  function fire(p, bot = false) {
    const spec = { ...weaponStats(p.weapon, p.attachments?.[p.weapon]) };
    if (
      p.spectating ||
      (worldFor(p) !== "training" && rounds.state.phase !== "active")
    )
      return;
    const powered =
        ultimateActive(p, time) && p.ultWeapon === (p.weapon || "pistol"),
      ability = powered ? ULTIMATES[p.ultWeapon] : null;
    if (ability?.kind === "overdrive") {
      spec.interval *= 0.5;
    }
    if (ability?.kind === "heal") spec.interval *= 0.75;
    if (p.chronoUntil > time) spec.interval /= 0.45;
    if (p.health <= 0 || p.reloadUntil || time < p.nextFire || !p.ammo) return;
    if (ability?.kind !== "overdrive" && !spec.melee) p.ammo--;
    p.shotCount = (p.shotCount || 0) + 1;
    p.nextFire = time + spec.interval;
    if (spec.throwable) {
      const d = aim(p.yaw, Math.max(-0.1, p.pitch) + 0.28);
      strikes.push({
        kind: p.weapon,
        owner: p.id,
        world: worldFor(p),
        team: p.team,
        pos: { x: p.x, y: p.y + 1.5, z: p.z },
        velocity: { x: d.x * 16, y: d.y * 16 + 3, z: d.z * 16 },
        id: ++serial,
        at: time + 2.3,
      });
      broadcast({ type: "throw", owner: p.id, kind: p.weapon });
      return;
    }
    const direction = aim(p.yaw, p.pitch);
    if (ability && (ability.kind === "lock" || ability.kind === "coins")) {
      const target = visibleEnemy(p);
      if (target) {
        const dx = target.x - p.x,
          dy = target.y + 1.25 - (p.y + 1.62),
          dz = target.z - p.z,
          len = Math.hypot(dx, dy, dz);
        direction.x = dx / len;
        direction.y = dy / len;
        direction.z = dz / len;
      }
    }
    if (ability?.charges) p.ultCharges--;

    if (p.kind === "decoy") spec.damage = 6;
    if (bot) {
      const spread = 0.065;
      direction.x += Math.sin(time * 7.3) * spread;
      direction.y += Math.cos(time * 5.1) * spread;
      const length = Math.hypot(direction.x, direction.y, direction.z);
      for (const axis of ["x", "y", "z"]) direction[axis] /= length;
    }
    const origin = { x: p.x, y: p.y + (p.crouch ? 1.15 : 1.62), z: p.z };
    for (let pellet = 0; pellet < (spec.pellets || 1); pellet++) {
      const dir = { ...direction };
      if (spec.spread) {
        const spread = spec.spread * (p.aim ? 0.7 : 1),
          a = Math.random() * Math.PI * 2,
          r = Math.sqrt(Math.random()) * spread;
        dir.x += Math.cos(a) * r;
        dir.y += Math.sin(a) * r;
        const length = Math.hypot(dir.x, dir.y, dir.z);
        for (const key of ["x", "y", "z"]) dir[key] /= length;
      }
      const bullet = {
        id: ++serial,
        world: worldFor(p),
        owner: p.id,
        origin,
        direction: dir,
        distance: 0,
        bot,
        weapon: p.weapon || "pistol",
        damage: spec.damage * (ability?.damage || 1) * (p.isBot ? 0.48 : 1),
        team: p.team ?? null,
        creditOwner: p.owner || p.id,
        effect: ability?.kind,
        pierce: ability?.kind === "pierce",
        hitIds: [],
        range: spec.range,
        pellet,
        suppressed: spec.suppressed,
        explosive: !!spec.explosive || ability?.kind === "breach",
        blast: ability?.kind === "breach" ? 2.3 : spec.blast || 0,
      };
      bullets.push(bullet);
      broadcast({ type: "shot", ...bullet });
    }
  }
  function explode(b, pos, direct) {
    const radius = b.blast || 6;
    for (const target of [...players.values(), ...entities.values()]) {
      if (
        target.health <= 0 ||
        !allowedHit(b, target) ||
        (b.noSelf && target.id === b.owner)
      )
        continue;
      const center = { x: target.x, y: target.y + 0.9, z: target.z },
        distance = Math.hypot(
          center.x - pos.x,
          center.y - pos.y,
          center.z - pos.z,
        );
      if (distance > radius) continue;
      const direction = {
        x: (center.x - pos.x) / (distance || 1),
        y: (center.y - pos.y) / (distance || 1),
        z: (center.z - pos.z) / (distance || 1),
      };
      if (
        hitWorld(
          b.world || worldFor(players.get(b.owner) || entities.get(b.owner)),
          {
            ...pos,
            x: pos.x + direction.x * 0.04,
            y: pos.y + direction.y * 0.04,
            z: pos.z + direction.z * 0.04,
          },
          direction,
          Math.max(0, distance - 0.1),
        ) !== null
      )
        continue;
      const damage =
        (b.bot ? 18 : b.damage) *
        (target.id === direct ? 1 : 1 - distance / radius) *
        (target.id === b.owner ? 0.5 : 1);
      damageTarget(target, damage, b);
      broadcast({
        type: "impact",
        id: b.id,
        pos,
        target: target.id,
        owner: b.owner,
        head: false,
        dead: target.health === 0,
      });
    }
    broadcast({ type: "explosion", id: b.id, pos, radius, owner: b.owner });
  }
  wss.on("connection", (ws, req) => {
    const origin = req.headers.origin;
    if (
      origin &&
      origin !== `http://${req.headers.host}` &&
      origin !== `https://${req.headers.host}`
    )
      return ws.close(1008, "Invalid origin");
    if ([...players.values()].filter((p) => !p.isBot).length >= 24)
      return ws.close(1013, "Server full");
    const account = accounts.current(cookieToken(req)),
      profile = account ? accounts.profile(account.id) : null;
    const id = randomUUID(),
      p = {
        ...spawn(players.size),
        id,
        ws,
        inLobby: true,
        team: null,
        username: profile?.username || "Guest",
        accountId: profile?.id || null,
        sessionHash: account ? hashToken(cookieToken(req)) : null,
        finish: profile?.finish || "steel",
        finishes: profile?.weaponFinishes || {},
        models: profile?.models || {},
        roundKills: 0,
        roundDeaths: 0,
        ultimate: 0,
        nukeUsed: false,
        ultUntil: 0,
        ultCharges: 0,

        health: 100,
        ammo: WEAPON.magazine,
        weapon: "pistol",
        inventory: {},
        attachments: sanitizeLoadouts(null),
        nextFire: 0,
        reloadUntil: 0,
        respawnAt: 0,
        seq: 0,
        received: 0,
        queue: [],
        budget: 0,
        inspectAt: -10,
        messages: 0,
        window: time,
        trigger: false,
      };
    players.set(id, p);
    send(ws, { type: "welcome", id, state: state(p) });
    ws.on("message", (raw) => {
      if (time - p.window >= 1) {
        p.window = time;
        p.messages = 0;
      }
      if (++p.messages > 160) return ws.close(1008, "Rate limit");
      let m;
      try {
        m = JSON.parse(raw.toString());
      } catch {
        return;
      }
      if (!m || typeof m !== "object") return;
      if (m.type === "voice-join") {
        p.voice = !!m.enabled;
        return;
      }
      if (
        m.type === "voice-audio" &&
        p.voice &&
        Array.isArray(m.to) &&
        m.to.length <= 24 &&
        typeof m.pcm === "string" &&
        m.pcm.length <= 1800 &&
        Buffer.from(m.pcm, "base64").length === 1280
      ) {
        if (time - (p.voiceWindow || 0) >= 1) {
          p.voiceWindow = time;
          p.voiceFrames = 0;
        }
        if ((p.voiceFrames = (p.voiceFrames || 0) + 1) <= 35)
          for (const id of new Set(m.to)) {
            const target = players.get(id);
            if (
              target?.voice &&
              !target.isBot &&
              (p.inLobby || target.team === p.team) &&
              target.inLobby === p.inLobby
            )
              send(target.ws, { type: "voice-audio", from: p.id, pcm: m.pcm });
          }
        return;
      }
      if (
        m.type === "voice-signal" &&
        p.voice &&
        typeof m.to === "string" &&
        JSON.stringify(m.signal || {}).length < 3000
      ) {
        const target = players.get(m.to);
        if (
          target?.voice &&
          !target.isBot &&
          (p.inLobby || target.team === p.team) &&
          target.inLobby === p.inLobby
        )
          send(target.ws, {
            type: "voice-signal",
            from: p.id,
            signal: m.signal,
          });
        return;
      }
      if (
        m.type === "quick" &&
        time >= (p.nextQuick || 0) &&
        [
          "affirmative",
          "help",
          "attackA",
          "attackB",
          "group",
          "enemy",
        ].includes(m.command)
      ) {
        p.nextQuick = time + 2;
        for (const t of players.values())
          if ((p.inLobby || t.team === p.team) && t.inLobby === p.inLobby)
            send(t.ws, {
              type: "quick",
              from: p.id,
              username: p.username,
              command: m.command,
              pos: { x: p.x, y: p.y + 1, z: p.z },
            });
        return;
      }
      if (m.type === "map-vote" && MAPS[m.map] && m.map !== "training")
        rounds.state.mapVotes.set(p.id, m.map);

      if (
        m.type === "input" &&
        Number.isSafeInteger(m.seq) &&
        m.seq > p.received &&
        m.seq <= p.received + 180 &&
        p.queue.length < 12 &&
        [m.x, m.z, m.yaw, m.pitch].every(Number.isFinite)
      ) {
        p.received = m.seq;
        p.queue.push({
          ...m,
          x: Math.max(-1, Math.min(1, m.x)),
          z: Math.max(-1, Math.min(1, m.z)),
        });
      }
      if (m.type === "reload") beginReload(p);
      if (m.type === "join") {
        if (MODES[m.mode]) rounds.state.votes.set(p.id, m.mode);
        if (p.inLobby) {
          const replacement = activePlayers()
            .filter((a) => a.isBot)
            .sort(
              (a, b) =>
                activePlayers().filter((t) => t.team === b.team).length -
                activePlayers().filter((t) => t.team === a.team).length,
            )[0];
          if (replacement) {
            p.team = replacement.team;
            players.delete(replacement.id);
          }
          p.inLobby = false;
          p.spectating = false;
          p.ultimate = 0;
          const previous = rounds.state.participants.get(p.id);
          p.team =
            previous?.team ??
            p.team ??
            (activePlayers().filter((a) => a.id !== p.id && a.team === 0)
              .length <=
            activePlayers().filter((a) => a.id !== p.id && a.team === 1).length
              ? 0
              : 1);
          if (!previous) {
            p.roundKills = 0;
            p.roundDeaths = 0;
            p.nukeUsed = false;
          }
          rounds.join(p, time);
          if (rounds.state.phase === "idle") startRound(m.mode || "tdm");
          else {
            respawnPlayer(p);
            if (rounds.state.mode === "bomb") {
              p.health = 0;
              p.respawnAt = Infinity;
            }
          }
        }
      }
      if (m.type === "lobby") enterRange(p);
      if (m.type === "spectate" && p.inLobby) {
        p.spectating = !!m.enabled;
        p.queue = [];
        p.trigger = false;
        send(ws, { type: "respawn", state: state(p) });
      }
      if (m.type === "vote" && MODES[m.mode])
        rounds.state.votes.set(p.id, m.mode);
      if (m.type === "auth" && typeof m.ticket === "string") {
        const value = tickets.get(m.ticket);
        tickets.delete(m.ticket);
        if (value && value.expires > Date.now()) {
          p.accountId = value.accountId;
          p.sessionHash = value.sessionHash;
          const a = accounts.profile(p.accountId);
          p.username = a?.username || "Guest";
          p.finish = a?.finish || "steel";
          p.finishes = a?.weaponFinishes || {};
          p.models = a?.models || {};
          const entry = rounds.state.participants.get(p.id);
          if (entry) entry.accountId = p.accountId;
        }
      }
      if (m.type === "ultimate") activateUltimate(p);
      if (
        m.type === "nuke" &&
        !p.inLobby &&
        p.health > 0 &&
        rounds.state.phase === "active" &&
        p.roundKills >= 20 &&
        !p.nukeUsed &&
        !rounds.state.nuke
      ) {
        p.nukeUsed = true;
        rounds.state.nuke = {
          owner: p.id,
          username: p.username,
          team: p.team,
          at: Math.min(time + 5, rounds.state.endsAt),
          started: time,
        };
        broadcast({
          type: "nuke",
          nuke: {
            ...rounds.state.nuke,
            remaining: rounds.state.nuke.at - time,
          },
        });
      }
      if (m.type === "loadout") {
        p.savedAttachments = sanitizeLoadouts(m.loadouts);
        if (!p.inLobby && rounds.state.phase === "active" && randomLoadouts)
          return;
        p.attachments = sanitizeLoadouts(m.loadouts);
        p.ammo = Math.min(
          p.ammo,
          weaponStats(p.weapon, p.attachments[p.weapon]).magazine,
        );
        for (const [id, entry] of Object.entries(p.inventory))
          entry.ammo = Math.min(
            entry.ammo,
            weaponStats(id, p.attachments[id]).magazine,
          );
        send(ws, { type: "loadout", loadouts: p.attachments });
      }
      if (m.type === "inspect") {
        p.inspectAt = time;
        broadcast({ type: "inspect", id });
      }
    });
    ws.on("close", () => {
      players.delete(id);
      rounds.state.votes.delete(id);
      rounds.state.mapVotes.delete(id);
    });
    ws.on("error", () => {});
  });
  function state(p) {
    return {
      id: p.id,
      kind: p.kind || "player",
      mapId: worldFor(p),
      spectating: !!p.spectating,
      slots: p.slots || null,
      isBot: !!p.isBot,
      voice: !!p.voice,
      inLobby: !!p.inLobby,
      team: p.team ?? null,
      username:
        p.username ||
        (p.kind === "bot"
          ? "RANGE BOT"
          : p.kind === "decoy"
            ? "DECOY"
            : "Guest"),
      roundKills: p.roundKills || 0,
      roundDeaths: p.roundDeaths || 0,
      ultimate: p.ultimate || 0,
      nukeReady: !p.inLobby && !p.nukeUsed && p.roundKills >= 20,
      finish: p.finishes?.[p.weapon] || "steel",
      finishes: p.finishes || {},
      models: p.models || {},
      power: ultimateActive(p, time)
        ? {
            weapon: p.ultWeapon,
            remaining: p.ultUntil - time,
            charges: p.ultCharges || 0,
            kind: ULTIMATES[p.ultWeapon]?.kind,
          }
        : null,
      shield: p.shield || 0,
      cloaked: ultimateActive(p, time) && p.ultWeapon === "mp5sd",
      blind: Math.max(0, (p.blindUntil || 0) - time),
      speedFactor: p.speedFactor || 1,
      aim: !!p.aim,
      timeRate: p.chronoUntil > time ? 0.45 : 1,

      engaged: !!p.target,
      x: p.x,
      y: p.y,
      z: p.z,
      vx: p.vx,
      vy: p.vy,
      vz: p.vz,
      yaw: p.yaw,
      pitch: p.pitch,
      grounded: p.grounded,
      crouch: p.crouch,
      slideTime: p.slideTime || 0,
      slideCooldown: p.slideCooldown || 0,
      slideVX: p.slideVX || 0,
      slideVZ: p.slideVZ || 0,
      crouchHeld: !!p.crouchHeld,
      jumpHeld: p.jumpHeld,
      health: p.health,
      ammo: p.ammo,
      shotCount: p.shotCount || 0,
      weapon: p.weapon || "pistol",
      attachments: {
        [p.weapon || "pistol"]:
          p.attachments?.[p.weapon || "pistol"] || sanitizeSetup(null),
      },
      ammoByWeapon: Object.fromEntries(
        Object.keys(WEAPONS).map((id) => [
          id,
          id === (p.weapon || "pistol")
            ? p.ammo
            : (p.inventory?.[id]?.ammo ??
              weaponStats(id, p.attachments?.[id]).magazine),
        ]),
      ),
      reload: p.reloadUntil ? Math.max(0, p.reloadUntil - time) : 0,
      reloadDuration:
        p.reloadDuration ||
        weaponStats(p.weapon, p.attachments?.[p.weapon]).reload,
      seq: p.seq,
    };
  }
  const simulate = () => {
    time += STEP;
    for (const p of players.values()) {
      if (
        p.health <= 0 &&
        !p.spectating &&
        (p.inLobby ||
          (rounds.state.phase === "active" && rounds.state.mode !== "bomb")) &&
        time >= p.respawnAt
      )
        p.inLobby ? enterRange(p) : respawnPlayer(p);
      p.speedFactor =
        (p.slowUntil > time ? 0.4 : 1) *
        (p.chronoUntil > time ? 0.45 : 1) *
        (ultimateActive(p, time) && p.ultWeapon === "mpx" ? 1.2 : 1);
      if (!p.inLobby && rounds.state.phase === "active")
        p.ultimate = Math.min(100, (p.ultimate || 0) + STEP * 1.5);
      if (p.burnUntil > time && time >= (p.nextBurn || 0)) {
        p.nextBurn = time + 0.5;
        damageTarget(p, 4, {
          owner: p.burnOwner,
          team: p.burnTeam,
          direction: { x: 0, y: 0, z: 0 },
          origin: p,
        });
      }
      if (p.reloadUntil && time >= p.reloadUntil) {
        p.ammo = Math.min(
          weaponStats(p.weapon, p.attachments?.[p.weapon]).magazine,
          p.reloadCapacity ?? Infinity,
        );
        p.reloadCapacity = null;
        p.reloadUntil = 0;
      }
      if (
        !p.spectating &&
        p.health > 0 &&
        (p.inLobby || rounds.state.phase === "active") &&
        !p.ammo
      )
        beginReload(p);
      if (
        p.isBot &&
        !p.inLobby &&
        p.health > 0 &&
        rounds.state.phase === "active"
      )
        p.queue.push(botInput(p, activePlayers(), rounds.state, time, wallHit));
      p.budget = Math.min(0.12, p.budget + STEP);
      while (p.queue.length && p.budget >= STEP - 1e-6) {
        const input = p.queue.shift();
        p.seq = input.seq;
        p.budget -= STEP;
        if (
          p.health > 0 &&
          !p.spectating &&
          (p.inLobby || rounds.state.phase === "active")
        ) {
          equip(p, input.weapon);
          input.weapon = p.weapon;
          input.loadout = p.attachments?.[p.weapon];
          input.speedFactor = p.speedFactor;
          input.worldDestroyed = !p.inLobby && rounds.state.destroyed;
          input.mapId = worldFor(p);
          p.interact = !!input.interact;
          p.aim = !!input.aim;
          move(p, input);
          if (
            input.fire &&
            (!p.trigger || WEAPONS[p.weapon || "pistol"].automatic)
          )
            fire(p);
          p.trigger = !!input.fire;
        }
      }
    }
    for (const e of entities.values()) {
      if (e.kind === "decoy") {
        if (time >= e.expiresAt || e.health <= 0) {
          entities.delete(e.id);
          continue;
        }
        const owner = players.get(e.owner);
        if (!owner || owner.inLobby) {
          entities.delete(e.id);
          continue;
        }
        e.yaw = owner.yaw;
        e.pitch = owner.pitch;
        const target = visibleEnemy(e, 45);
        if (target && time >= e.nextFire) {
          e.yaw = Math.atan2(e.x - target.x, e.z - target.z);
          fire(e);
          e.nextFire = time + 0.65;
        }
        continue;
      }

      if (e.burnUntil > time && time >= (e.nextBurn || 0)) {
        e.nextBurn = time + 0.5;
        damageTarget(e, 4, {
          owner: e.burnOwner,
          team: e.burnTeam,
          direction: { x: 0, y: 0, z: 0 },
          origin: e,
        });
      }
      if (e.health <= 0) {
        if (time >= e.respawnAt) {
          e.health = 100;
          if (e.kind === "bot") {
            const pool = FIREARMS.filter((id) => id !== (e.weapon || "pistol"));
            e.weapon = pool[randomInt(pool.length)];
          }
          e.ammo = weaponStats(e.weapon).magazine;
          e.reloadUntil = 0;
          e.target = null;
          e.reactionAt = time + 1.35;
        } else continue;
      }
      if (e.kind !== "bot") continue;
      const candidates = [
        ...players.values(),
        ...Array.from(entities.values()).filter((e) => e.kind === "decoy"),
      ].filter(
        (p) =>
          p.health > 0 &&
          !p.spectating &&
          worldFor(p) === "training" &&
          !(ultimateActive(p, time) && p.ultWeapon === "mp5sd") &&
          inCombat(p),
      );
      const target = candidates.sort(
        (a, b) =>
          Math.hypot(a.x - e.x, a.z - e.z) - Math.hypot(b.x - e.x, b.z - e.z),
      )[0];
      if (!target) {
        e.target = null;
        e.vx = e.vz = 0;
        e.x = 25;
        e.z = -22;
        continue;
      }
      if (e.target !== target.id) {
        e.target = target.id;
        e.reactionAt = time + 1.35;
      }
      const oldX = e.x;
      e.x += Math.max(
        -1.8 *
          STEP *
          (e.slowUntil > time ? 0.4 : 1) *
          (e.chronoUntil > time ? 0.45 : 1),
        Math.min(
          1.8 *
            STEP *
            (e.slowUntil > time ? 0.4 : 1) *
            (e.chronoUntil > time ? 0.45 : 1),
          25 + Math.sin(time * 0.65) * 3 - e.x,
        ),
      );
      e.vx = (e.x - oldX) / STEP;
      const dx = target.x - e.x,
        dz = target.z - e.z;
      e.yaw = Math.atan2(-dx, -dz);
      e.pitch = Math.atan2(
        target.y + (target.crouch ? 0.7 : 1) - 1.62,
        Math.hypot(dx, dz),
      );
      if (e.reloadUntil && time >= e.reloadUntil) {
        e.ammo = weaponStats(e.weapon).magazine;
        e.reloadUntil = 0;
      }
      if (!e.ammo && !e.reloadUntil)
        e.reloadUntil = time + weaponStats(e.weapon).reload;
      const origin = { x: e.x, y: 1.62, z: e.z },
        distance = Math.hypot(dx, dz);
      if (
        time >= e.reactionAt &&
        time >= e.nextFire &&
        hitWorld("training", origin, aim(e.yaw, e.pitch), distance) === null
      ) {
        fire(e, true);
        const spec = weaponStats(e.weapon);
        if (spec.automatic) {
          e.burst = (e.burst || 0) + 1;
          e.nextFire = time + (e.burst % 3 ? 0.18 : 1.4);
        } else e.nextFire = time + Math.max(0.9, spec.interval * 1.4);
      }
    }
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i],
        step = WEAPONS[b.weapon].bulletSpeed * STEP;
      const start = b.position || { ...b.origin };
      if (b.homing) {
        const target = players.get(b.homing) || entities.get(b.homing);
        if (target && target.health > 0 && !target.inLobby) {
          const d = {
              x: target.x - start.x,
              y: target.y + 1 - start.y,
              z: target.z - start.z,
            },
            len = Math.hypot(d.x, d.y, d.z) || 1;
          for (const key of ["x", "y", "z"])
            b.direction[key] += (d[key] / len - b.direction[key]) * 0.16;
          const length = Math.hypot(
            b.direction.x,
            b.direction.y,
            b.direction.z,
          );
          for (const key of ["x", "y", "z"]) b.direction[key] /= length;
        }
      }

      const obstruction = b.pierce
        ? null
        : hitWorld(b.world || rounds.state.mapId, start, b.direction, step);
      let nearest = obstruction ?? step,
        victim = null,
        head = false;
      for (const p of [...players.values(), ...entities.values()]) {
        if (
          !allowedHit(b, p) ||
          p.id === b.owner ||
          p.health <= 0 ||
          b.hitIds?.includes(p.id)
        )
          continue;
        for (const [height, radius, isHead] of [
          [p.crouch ? 1.18 : 1.57, 0.23, true],
          [p.crouch ? 0.66 : 0.87, 0.44, false],
        ]) {
          const hit = raySphere(
            start,
            b.direction,
            { x: p.x, y: p.y + height, z: p.z },
            radius,
            nearest,
          );
          if (hit !== null) {
            nearest = hit;
            victim = p;
            head = isHead;
          }
        }
      }
      b.distance += nearest;
      const pos = {
        x: start.x + b.direction.x * nearest,
        y: start.y + b.direction.y * nearest,
        z: start.z + b.direction.z * nearest,
      };
      b.position = { ...pos };
      if (
        b.explosive &&
        (victim || obstruction !== null || pos.y < 0 || b.distance > b.range)
      ) {
        explode(b, pos, victim?.id);
        bullets.splice(i, 1);
        continue;
      }
      if (victim) {
        const amount = b.bot
          ? WEAPONS[b.weapon].pellets
            ? 3
            : 10
          : b.damage *
            (head ? 2 : 1) *
            (b.weapon === "shotgun"
              ? Math.max(0.35, 1 - Math.max(0, b.distance - 15) / b.range)
              : 1);
        damageTarget(victim, amount, b, head);
        if (b.effect === "chain") {
          const visited = new Set([victim.id]);
          let from = victim;
          for (let chain = 0; chain < 2; chain++) {
            const next = [...players.values(), ...entities.values()]
              .filter(
                (t) =>
                  !visited.has(t.id) &&
                  t.health > 0 &&
                  allowedHit(b, t) &&
                  Math.hypot(t.x - from.x, t.z - from.z) < 9,
              )
              .sort(
                (a, c) =>
                  Math.hypot(a.x - from.x, a.z - from.z) -
                  Math.hypot(c.x - from.x, c.z - from.z),
              )[0];
            if (!next) break;
            const origin = { x: from.x, y: from.y + 1, z: from.z },
              len = Math.hypot(next.x - from.x, next.z - from.z) || 1,
              direction = {
                x: (next.x - from.x) / len,
                y: 0,
                z: (next.z - from.z) / len,
              };
            if (wallHit(origin, direction, len) !== null) break;
            damageTarget(next, 35, { ...b, effect: null }, false);
            broadcast({
              type: "arc",
              from: origin,
              to: { x: next.x, y: next.y + 1, z: next.z },
            });
            visited.add(next.id);
            from = next;
          }
        }
        broadcast({
          type: "impact",
          id: b.id,
          pos,
          target: victim.id,
          owner: b.owner,
          head,
          pierce: !!b.pierce,
          dead: victim.health === 0,
        });
        if (b.pierce) {
          b.hitIds.push(victim.id);
          b.position.x += b.direction.x * 0.05;
          b.position.y += b.direction.y * 0.05;
          b.position.z += b.direction.z * 0.05;
        } else bullets.splice(i, 1);
      } else if (obstruction !== null || pos.y < 0 || b.distance > b.range) {
        broadcast({
          type: "impact",
          id: b.id,
          pos: { ...pos, y: Math.max(0.01, pos.y) },
        });
        bullets.splice(i, 1);
      }
    }

    for (let i = strikes.length - 1; i >= 0; i--) {
      const strike = strikes[i];
      if (strike.velocity) {
        const v = strike.velocity,
          next = {
            x: strike.pos.x + v.x * STEP,
            y: strike.pos.y + v.y * STEP,
            z: strike.pos.z + v.z * STEP,
          },
          len = Math.hypot(v.x, v.y, v.z) * STEP;
        if (
          len &&
          hitWorld(
            strike.world || worldFor(players.get(strike.owner)),
            strike.pos,
            {
              x: (v.x * STEP) / len,
              y: (v.y * STEP) / len,
              z: (v.z * STEP) / len,
            },
            len,
          ) !== null
        ) {
          v.x *= -0.5;
          v.z *= -0.5;
        } else {
          strike.pos.x = next.x;
          strike.pos.z = next.z;
        }
        strike.pos.y = Math.max(0.1, next.y);
        v.y -= 14 * STEP;
        if (next.y <= 0.1) {
          v.y = Math.abs(v.y) * 0.28;
          v.x *= 0.95;
          v.z *= 0.95;
        }
      }
      if (time < strike.at) continue;
      strikes.splice(i, 1);
      const owner = players.get(strike.owner);
      if (
        !owner ||
        owner.spectating ||
        (!owner.inLobby && rounds.state.phase !== "active") ||
        (strike.world && strike.world !== worldFor(owner))
      )
        continue;
      if (strike.kind === "grenade") {
        explode(
          {
            id: strike.id,
            owner: owner.id,
            team: owner.team,
            weapon: "grenade",
            damage: 100,
            blast: 7,
          },
          strike.pos,
        );
        continue;
      }
      if (strike.kind === "orbital")
        explode(
          {
            owner: owner.id,
            world: strike.world,
            team: owner.team,
            damage: 140,
            blast: 10,
            weapon: "pcr",
          },
          strike.pos,
        );
      else {
        const target = visibleEnemy(owner, 140);
        if (!target) continue;
        const origin = { x: owner.x, y: owner.y + 2, z: owner.z },
          b = {
            id: ++serial,
            owner: owner.id,
            world: strike.world,
            team: owner.team,
            origin,
            direction: { x: 0, y: 1, z: 0 },
            distance: 0,
            weapon: "rpg",
            damage: 100,
            blast: 6,
            range: 180,
            pellet: 0,
            explosive: true,
            homing: target.id,
            hitIds: [],
          };
        bullets.push(b);
        broadcast({ type: "shot", ...b });
      }
    }
    for (let i = fields.length - 1; i >= 0; i--) {
      const field = fields[i];
      if (time >= field.until) {
        if (field.kind === "gravity")
          explode(
            {
              owner: field.owner,
              world: field.world,
              team: field.team,
              damage: 90,
              blast: 9,
              weapon: "rev44",
            },
            field.pos,
          );
        fields.splice(i, 1);
        continue;
      }
      for (const target of [...players.values(), ...entities.values()]) {
        if (
          target.health <= 0 ||
          !allowedHit(
            {
              owner: field.owner,
              team: field.team,
              origin: field.pos,
              world: field.world,
            },
            target,
          )
        )
          continue;
        const distance = Math.hypot(
          target.x - field.pos.x,
          target.z - field.pos.z,
        );
        if (field.kind === "chrono" && distance < 18)
          target.chronoUntil = time + 0.15;
        if (field.kind === "gravity" && distance < 9 && distance > 0.5) {
          const force = 2.5 * STEP;
          const dx = ((field.pos.x - target.x) / distance) * force,
            dz = ((field.pos.z - target.z) / distance) * force;
          if (
            wallHit(
              { x: target.x, y: target.y + 0.8, z: target.z },
              { x: dx / force, y: 0, z: dz / force },
              force,
            ) === null
          ) {
            target.x += dx;
            target.z += dz;
          }
        }
      }
    }
    const nuke = rounds.state.nuke;
    if (nuke && time >= nuke.at && rounds.state.phase === "active") {
      rounds.state.destroyed = true;
      for (const target of activePlayers()) {
        target.health = 0;
        target.respawnAt = Infinity;
        target.reloadUntil = 0;
      }
      broadcast({ type: "detonation", owner: nuke.owner });
      endRound(nuke.team, "NUCLEAR STRIKE");
    }
    if (rounds.state.phase === "active") fillBots();
    const phase = rounds.state.phase;
    rounds.tick(time, STEP, [...players.values()]);
    if (phase === "active" && rounds.state.phase === "intermission")
      finalizeRound();
    if (rounds.state.phase === "intermission" && time >= rounds.state.nextAt) {
      if (activePlayers().length) startRound(rounds.nextMode());
      else rounds.state.phase = "idle";
    }
    for (const [key, ticket] of tickets)
      if (ticket.expires < Date.now()) tickets.delete(key);
    if (Math.round(time / STEP) % 3 === 0)
      broadcast({
        type: "state",
        time,
        round: {
          ...rounds.snapshot(time),
          reveals: [
            ...new Set(
              [...players.values()]
                .filter((p) => p.ultUntil > time && p.ultWeapon === "m21")
                .map((p) => p.team),
            ),
          ],
        },
        fields,
        projectiles: bullets
          .filter((b) => b.homing)
          .map((b) => ({
            id: b.id,
            pos: b.position || b.origin,
            direction: b.direction,
          })),
        players: [...players.values()].map(state),
        entities: [...entities.values()].map(state),
        throwables: strikes
          .filter((s) => s.velocity)
          .map((s) => ({
            id: s.id,
            kind: s.kind,
            world: s.world || worldFor(players.get(s.owner)),
            pos: s.pos,
          })),
      });
  };
  let clockPrevious = performance.now() / 1000,
    accumulator = 0;
  const timer = setInterval(() => {
    const current = performance.now() / 1000;
    accumulator = Math.min(1, accumulator + current - clockPrevious);
    clockPrevious = current;
    let steps = 0;
    while (accumulator >= STEP && steps++ < 15) {
      simulate();
      accumulator -= STEP;
    }
  }, 8);
  server.on("close", () => {
    clearInterval(timer);
    wss.close();
    accounts.close();
  });
  return {
    server,
    wss,
    players,
    entities,
    rounds,
    accounts,
    activateUltimate,
    close: () =>
      new Promise((resolve) => {
        for (const p of players.values()) p.ws.terminate?.();
        server.close(resolve);
      }),
  };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { server } = createGameServer();
  server.listen(Number(process.env.PORT) || 3000, "0.0.0.0", () =>
    console.log("Placeholder listening"),
  );
}
