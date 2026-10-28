import { MOVE_STEP } from "./public/prediction.js";
import { findPath } from "./navigation.js";
import { randomUUID } from "node:crypto";
import {
  WEAPONS,
  RESPAWN_DELAY,
  MODES,
  weaponById,
  random,
  clamp,
  direction,
  boxRay,
  sphereRay,
  move,
  groundAt,
  collides,
  appearance,
} from "./public/shared.js";
import { MAPS, createMap } from "./public/maps.js";
export function arenaRoom({ seed = Date.now(), onEvent = () => {} } = {}) {
  const rng = random(seed),
    players = new Map(),
    projectiles = new Map(),
    coins = new Map(),
    pickups = new Map();
  let map = createMap(MAPS[Math.floor(rng() * MAPS.length)].id, seed),
    mode = "tdm",
    phase = "waiting",
    round = 1,
    starts = 0,
    ends = 0,
    winner = null,
    scores = { red: 0, blue: 0 },
    front = 2,
    zones = [],
    serial = 0,
    lastScore = 0,
    slowOwner = null,
    slowUntil = 0;
  const event = (type, data = {}) => onEvent({ type, ...data });
  const choose = (array) => array[Math.floor(rng() * array.length)];
  function inventory() {
    const pool = WEAPONS,
      ids = [];
    while (ids.length < 2) {
      const w = choose(pool);
      if (!ids.includes(w.id)) ids.push(w.id);
    }
    return ids.map((id) => ({ id, ammo: weaponById(id).mag, reloading: 0 }));
  }
  function add({
    id = randomUUID(),
    username = "Guest",
    accountId = null,
    look = {},
    bot = false,
    squad = null,
  } = {}) {
    const p = {
      id,
      username,
      accountId,
      appearance: appearance(look),
      bot,
      squad,
      active: false,
      team: null,
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      pitch: 0,
      vx: 0,
      vz: 0,
      vy: 0,
      hp: 0,
      kills: 0,
      deaths: 0,
      assists: 0,
      score: 0,
      input: {},
      lastInput: 0,
      grounded: true,
      slot: 0,
      inventory: [],
      shotAt: 0,
      shotSerial: 0,
      respawnAt: 0,
      voice: false,
      commandQueue: [],
      commandSeq: 0,
      lastProcessedInput: 0,
    };
    players.set(id, p);
    return p;
  }
  function teamFor(p, desired) {
    const leader = [...players.values()].find(
      (q) => q.active && p.squad && q.squad === p.squad,
    );
    if (leader) return leader.team;
    const red = [...players.values()].filter(
        (p) => p.active && p.team === "red",
      ).length,
      blue = [...players.values()].filter(
        (p) => p.active && p.team === "blue",
      ).length;
    return desired && Math.abs(red - blue) < 2
      ? desired
      : red <= blue
        ? "red"
        : "blue";
  }
  function join(p, requested, now = Date.now()) {
    if (p.active) return;
    if (!MODES.some((m) => m.id === requested)) requested = mode;
    if (![...players.values()].some((q) => q.active && !q.bot)) {
      mode = requested;
      if (mode === "classic")
        map = createMap("dust", Math.floor(rng() * 2147483647));
      start(now, false);
    }
    p.team = teamFor(p);
    p.active = true;
    p.joinedAt = now;
    spawn(p, now);
    if (mode === "classic" && phase === "active") {
      p.hp = 0;
      p.respawnAt = 0;
      p.waitingRound = true;
    }
    event("joined", { id: p.id, name: p.username, team: p.team });
  }
  function spawn(p, now) {
    const enemies = [...players.values()].filter(
        (e) => e.active && e.hp > 0 && e.team !== p.team,
      ),
      points = map.spawns[p.team];
    const ranked = points
      .map((point) => ({
        point,
        d: Math.min(
          999,
          ...enemies.map((e) => Math.hypot(e.x - point[0], e.z - point[1])),
        ),
      }))
      .sort((a, b) => b.d - a.d);
    const [x, z] = ranked[Math.floor(rng() * Math.min(2, ranked.length))].point;
    Object.assign(p, {
      x: x + (rng() - 0.5) * 2,
      z: z + (rng() - 0.5) * 2,
      y: 0,
      vx: 0,
      vz: 0,
      vy: 0,
      hp: 100,
      slot: 0,
      inventory: inventory(),
      respawnAt: 0,
      deathAt: 0,
      waitingRound: false,
      protectedUntil: now + 1800,
      lastHit: 0,
      shotAt: 0,
      stamina: 100,
      crouching: false,
      sprinting: false,
      sliding: false,
      slideSpeed: 0,
      commandQueue: [],
      usingCommands: false,
      moveBudget: 0,
      simulationTime: now,
      previousPosition: { x, z, y: 0 },
      staminaAt: 0,
      exhausted: false,
      slideUntil: 0,
      wasCrouch: false,
      fan: null,
      stormUntil: 0,
      stormShots: 0,
      specialUntil: 0,
      rideRocket: null,
      rideReadyUntil: 0,
      lockTarget: null,
      lockSince: 0,
      focusUntil: 0,
      piercing: false,
      slug: false,
      breach: false,
      overdriveUntil: 0,
      barrageShots: 0,
      cooldowns: {},
      stunnedUntil: 0,
      slowUntil: 0,
      knockX: 0,
      knockZ: 0,
      grounded: true,
      input: {},
    });
    p.path = [];
    p.pathAt = 0;
    p.botEnemy = null;
    p.botSeen = now + 900;
    p.botNextFire = now + 900;
    p.yaw = p.team === "red" ? -Math.PI / 2 : Math.PI / 2;
    p.pitch = 0;
    p.spawnSerial = (p.spawnSerial || 0) + 1;
    event("respawn", { id: p.id, team: p.team });
  }
  function start(now, rotate = true) {
    if (!rotate) map = createMap(map.id, map.seed);
    if (rotate) {
      const ids = MAPS.filter((m) => m.id !== map.id);
      const votes = [...players.values()]
        .filter((p) => p.active && !p.bot && p.vote)
        .map((p) => p.vote);
      mode = votes.length
        ? choose(votes)
        : mode === "classic"
          ? "classic"
          : choose(MODES).id;
      map =
        mode === "classic"
          ? createMap(
              "dust",
              map.id === "dust" ? map.seed : Math.floor(rng() * 2147483647),
            )
          : createMap(choose(ids).id, Math.floor(rng() * 2147483647));
      round++;
    }
    phase = "countdown";
    starts = now + 7000;
    ends = starts + (mode === "classic" ? 120000 : 240000);
    scores = { red: 0, blue: 0 };
    front = 2;
    winner = null;
    lastScore = now;
    zones =
      mode === "secure"
        ? (
            map.secureSites || [
              { id: "A", x: -16, z: -18, owner: null, progress: 0 },
              { id: "B", x: 0, z: 15, owner: null, progress: 0 },
              { id: "C", x: 18, z: -18, owner: null, progress: 0 },
            ]
          ).map((z) => ({ ...z, owner: null, progress: 0 }))
        : Array.from({ length: 5 }, (_, i) => ({
            id: String(i + 1),
            x: map.frontlineSites?.[i].x ?? (i - 2) * 16,
            z: map.frontlineSites?.[i].z ?? 0,
            owner: i < 2 ? "red" : i > 2 ? "blue" : null,
            progress: 0,
          }));
    projectiles.clear();
    coins.clear();
    slowOwner = null;
    slowUntil = 0;
    pickups.clear();
    for (const pad of map.pads)
      pickups.set(pad.id, {
        ...pad,
        id: pad.id,
        weapon: choose(WEAPONS).id,
        readyAt: now,
      });
    for (const p of players.values())
      if (p.active) {
        p.kills = 0;
        p.deaths = 0;
        p.score = 0;
        p.assists = 0;
        p.ultimateCharge = 0;
        p.vote = null;
        spawn(p, now);
      }
    event("round", { round, map: map.name, mode });
  }
  function finish(now, team) {
    if (phase !== "active") return;
    phase = "results";
    ends = now + 10000;
    winner =
      team ||
      (scores.red === scores.blue
        ? "draw"
        : scores.red > scores.blue
          ? "red"
          : "blue");
    event("finished", { winner });
  }
  function active(p, now) {
    return p?.active && p.hp > 0 && phase === "active" && now >= starts;
  }
  function switchWeapon(p, slot) {
    if (
      Number.isInteger(slot) &&
      slot >= 0 &&
      slot < p.inventory.length &&
      p.slot !== slot
    ) {
      p.slot = slot;
      p.fan = null;
      p.barrageShots = 0;
      p.lockTarget = null;
      p.lockSince = 0;
      p.stormUntil = 0;
      p.stormShots = 0;
    }
  }
  function reload(p, now) {
    const item = p.inventory[p.slot];
    if (!active(p, now) || !item) return;
    const w = weaponById(item.id);
    if (w.mag && item.ammo < w.mag && !item.reloading) {
      item.reloading = now + w.reload;
      p.fan = null;
    }
  }
  function ray(origin, dir, max, ignore, team) {
    let best = { distance: max, player: null, box: null };
    for (const b of map.boxes) {
      if (map.destroyed.includes(b.id)) continue;
      const t = boxRay(origin, dir, b, best.distance);
      if (t < best.distance) best = { distance: t, player: null, box: b };
    }
    for (const p of players.values()) {
      if (!p.active || p.hp <= 0 || p.id === ignore || p.team === team)
        continue;
      const head = sphereRay(
          origin,
          dir,
          { x: p.x, y: p.y + 1.55, z: p.z },
          0.25,
          best.distance,
        ),
        body = sphereRay(
          origin,
          dir,
          { x: p.x, y: p.y + 0.88, z: p.z },
          0.6,
          best.distance,
        ),
        t = Math.min(head, body);
      if (t < best.distance)
        best = { distance: t, player: p, head: head < body };
    }
    return best;
  }
  function hurt(target, damage, source, weapon, now, knock = 0, origin = null) {
    if (
      !target?.active ||
      target.hp <= 0 ||
      now < (target.protectedUntil || 0) ||
      (source && source.team === target.team && source.id !== target.id)
    )
      return false;
    if (source?.bot) damage = Math.min(22, damage * 0.35);
    const dealt = Math.min(target.hp, damage);
    if (source && source.id !== target.id)
      source.ultimateCharge = clamp(
        (source.ultimateCharge || 0) + dealt * 0.18,
        0,
        100,
      );
    target.hp = Math.max(0, target.hp - damage);
    target.lastHit = now;
    target.lastAttacker = source?.id;
    const w = weaponById(weapon);
    if (w.slow) target.slowUntil = now + w.slow;
    if (knock && origin) {
      const dx = target.x - origin.x,
        dz = target.z - origin.z,
        d = Math.hypot(dx, dz) || 1;
      target.knockX = (dx / d) * knock;
      target.knockZ = (dz / d) * knock;
      target.vy = Math.max(target.vy, knock * 0.45);
      target.grounded = false;
    }
    if (target.hp <= 0) {
      target.deaths++;
      target.respawnAt = mode === "classic" ? 0 : now + RESPAWN_DELAY;
      target.deathAt = now;
      target.deathVelocity = {
        x: (target.vx || 0) + (target.knockX || 0),
        y: Math.max(2, target.vy || 0),
        z: (target.vz || 0) + (target.knockZ || 0),
      };
      target.input = {};
      target.rideRocket = null;
      target.fan = null;
      target.barrageShots = 0;
      target.piercing = false;
      target.stormShots = 0;
      if (slowOwner === target.id) {
        slowOwner = null;
        slowUntil = 0;
      }
      if (source && source.id !== target.id) {
        source.kills++;
        source.ultimateCharge = clamp(
          (source.ultimateCharge || 0) + 12,
          0,
          100,
        );
        source.score += 100;
        if (mode === "tdm") scores[source.team]++;
      } else if (mode === "tdm" && source?.id === target.id)
        scores[target.team] = Math.max(0, scores[target.team] - 1);
      const held = target.inventory[target.slot];
      if (held && pickups.size < 32) {
        const id = "drop-" + serial++;
        pickups.set(id, {
          id,
          x: target.x,
          z: target.z,
          y: target.y,
          weapon: held.id,
          readyAt: now,
          expires: now + 16000,
        });
      }
      event("kill", {
        killer: source?.username || "Environment",
        victim: target.username,
        weapon: w.name,
        weaponId: w.id,
        killerId: source?.id,
        victimId: target.id,
        team: source?.team,
      });
    }
    return true;
  }
  function damageBox(b, damage) {
    if (!b?.destructible || map.destroyed.includes(b.id)) return;
    b.hp -= damage;
    if (b.hp <= 0) {
      map.destroyed.push(b.id);
      event("break", {
        id: b.id,
        x: b.x,
        y: b.h / 2,
        z: b.z,
        color: b.color || map.accent,
      });
    }
  }
  function timeScale(id, now) {
    return now < slowUntil && id !== slowOwner ? 0.35 : 1;
  }
  function eyeOf(p) {
    return { x: p.x, y: p.y + (p.crouching ? 1.12 : 1.58), z: p.z };
  }
  function visible(from, target, ignore, team, max = 100) {
    const to = { x: target.x, y: target.y + 1.15, z: target.z },
      dx = to.x - from.x,
      dy = to.y - from.y,
      dz = to.z - from.z,
      d = Math.hypot(dx, dy, dz);
    if (d > max) return false;
    const hit = ray(
      from,
      { x: dx / d, y: dy / d, z: dz / d },
      d + 0.7,
      ignore,
      team,
    );
    return hit.player?.id === target.id;
  }
  function enemyNear(from, p, max = 100, cone = null) {
    return [...players.values()]
      .filter((q) => q.active && q.hp > 0 && q.team !== p.team && q.id !== p.id)
      .map((q) => ({
        q,
        d: Math.hypot(q.x - from.x, q.y + 1.15 - from.y, q.z - from.z),
      }))
      .filter(({ q, d }) => {
        if (cone) {
          const aim = direction(p.yaw, p.pitch),
            dot =
              ((q.x - from.x) * aim.x +
                (q.y + 1.15 - from.y) * aim.y +
                (q.z - from.z) * aim.z) /
              d;
          if (dot < cone) return false;
        }
        return visible(from, q, p.id, p.team, max);
      })
      .sort((a, b) => a.d - b.d)[0]?.q;
  }
  function impulse(p, pos, power) {
    const dx = p.x - pos.x,
      dz = p.z - pos.z,
      d = Math.hypot(dx, dz) || 1;
    p.knockX = (dx / d) * power;
    p.knockZ = (dz / d) * power;
    p.vy = Math.max(p.vy || 0, Math.max(7, power * 0.75));
    p.grounded = false;
    p.slideUntil = 0;
  }
  function blast(proj, pos, now) {
    const w = weaponById(proj.weapon),
      source = players.get(proj.owner),
      radius = proj.blast || w.blast || 8,
      damage = proj.damage || w.damage;
    for (const b of map.boxes)
      if (
        b.destructible &&
        Math.hypot(b.x - pos.x, b.z - pos.z) < radius + Math.max(b.w, b.d) / 2
      )
        damageBox(b, damage * 1.5);
    for (const p of players.values()) {
      if (!p.active || p.hp <= 0) continue;
      const d = Math.hypot(p.x - pos.x, p.y + 0.8 - pos.y, p.z - pos.z);
      if (d >= radius) continue;
      if (p.id === proj.owner) {
        impulse(p, pos, 16 * (1 - d / radius) + 5);
        continue;
      }
      const clear = visible(pos, p, proj.owner, source?.team, radius + 2);
      if (clear)
        hurt(
          p,
          damage * (0.3 + 0.7 * (1 - d / radius)),
          source,
          w.id,
          now,
          12,
          pos,
        );
    }
    for (const p of players.values())
      if (p.rideRocket === proj.id) {
        p.rideRocket = null;
        impulse(p, pos, 15);
      }
    event("blast", {
      x: pos.x,
      y: pos.y,
      z: pos.z,
      radius,
      color: "#e8b372",
      weapon: w.id,
    });
  }
  function tracer(p, from, to, hit, coin = false) {
    event("tracer", {
      owner: p.id,
      from,
      to,
      color: coin ? "#efcc76" : "#e9d9b7",
      hit,
      weapon: p.inventory[p.slot]?.id,
      coin,
    });
  }
  function clearLine(from, to) {
    const dx = to.x - from.x,
      dy = to.y - from.y,
      dz = to.z - from.z,
      length = Math.hypot(dx, dy, dz);
    if (length < 0.01) return true;
    const dir = { x: dx / length, y: dy / length, z: dz / length };
    return !map.boxes.some(
      (b) =>
        !map.destroyed.includes(b.id) &&
        boxRay(from, dir, b, length) < length - 0.1,
    );
  }
  function coinShot(p, coin, now, storm = false) {
    coins.delete(coin.id);
    const origin = { x: coin.x, y: coin.y, z: coin.z };
    tracer(p, eyeOf(p), origin, false, true);
    let from = origin,
      excluded = new Set();
    for (let i = 0; i < (storm ? 3 : 1); i++) {
      const target = [...players.values()]
        .filter(
          (q) =>
            q.active &&
            q.hp > 0 &&
            q.team !== p.team &&
            !excluded.has(q.id) &&
            visible(from, q, p.id, p.team, 100),
        )
        .sort(
          (a, b) =>
            Math.hypot(a.x - from.x, a.z - from.z) -
            Math.hypot(b.x - from.x, b.z - from.z),
        )[0];
      if (!target) break;
      excluded.add(target.id);
      const to = { x: target.x, y: target.y + 1.15, z: target.z };
      tracer(p, from, to, true, true);
      hurt(target, storm ? 32 : 60, p, "marksman", now);
      from = to;
    }
    event("coin-hit", { id: coin.id, x: coin.x, y: coin.y, z: coin.z });
  }
  function tossCoin(p, now, storm = false, index = 0) {
    const own = [...coins.values()].filter((c) => c.owner === p.id);
    if (!storm && own.length >= 3) return false;
    const eye = eyeOf(p),
      dir = direction(p.yaw, p.pitch),
      id = "coin-" + serial++,
      angle = index * 0.85;
    coins.set(id, {
      id,
      owner: p.id,
      x: eye.x,
      y: eye.y + 0.1,
      z: eye.z,
      vx: dir.x * (storm ? 4 : 7) + (storm ? Math.cos(angle) * 4 : 0),
      vy: storm ? 10 + (index % 3) * 1.5 : 9,
      vz: dir.z * (storm ? 4 : 7) + (storm ? Math.sin(angle) * 4 : 0),
      thrownAt: now,
      assistUntil: storm ? 0 : now + 3000,
      expires: now + 4200,
      storm,
    });
    return true;
  }
  function launch(p, now, homing = false, options = {}) {
    const eye = eyeOf(p),
      w = weaponById(options.weapon || p.inventory[p.slot]?.id),
      dir = direction(
        p.yaw + (options.yaw || 0),
        p.pitch + (options.pitch || 0),
      ),
      id = "rocket-" + serial++,
      target = homing
        ? [...players.values()]
            .filter((q) => q.active && q.hp > 0 && q.team !== p.team)
            .sort(
              (a, b) =>
                Math.hypot(a.x - p.x, a.z - p.z) -
                Math.hypot(b.x - p.x, b.z - p.z),
            )[0]
        : null;
    if (homing && !target) return false;
    const rocket = {
      id,
      owner: p.id,
      team: p.team,
      weapon: w.id,
      damage: options.damage || w.damage,
      blast: options.blast || w.blast,
      gravity: w.gravity || 0,
      x: eye.x,
      y: eye.y,
      z: eye.z,
      vx: homing ? 0 : dir.x * (w.speed || 26),
      vy: homing ? 32 : dir.y * (w.speed || 26),
      vz: homing ? 0 : dir.z * (w.speed || 26),
      expires: now + 8000,
      launchAt: now,
      homing: homing ? target.id : null,
    };
    projectiles.set(id, rocket);
    if (w.id === "rpg" && now < (p.rideReadyUntil || 0)) {
      p.rideRocket = id;
      p.rideReadyUntil = 0;
    }
    return rocket;
  }
  function fireRound(p, now, { fan = false } = {}) {
    const item = p.inventory[p.slot],
      w = weaponById(item?.id);
    if (!item || item.reloading || item.ammo <= 0) return false;
    const eye = eyeOf(p);
    let aim = direction(
      p.yaw + (p.bot ? (rng() - 0.5) * 0.14 : 0),
      p.pitch + (p.bot ? (rng() - 0.5) * 0.1 : 0),
    );
    if (w.type === "projectile") launch(p, now);
    else {
      const lock =
        w.id === "revolver" && slowOwner === p.id && now < slowUntil
          ? enemyNear(eye, p, 100)
          : null;
      p.lockTarget = lock?.id || null;
      if (lock) {
        const dx = lock.x - eye.x,
          dy = lock.y + 1.15 - eye.y,
          dz = lock.z - eye.z,
          d = Math.hypot(dx, dy, dz);
        aim = { x: dx / d, y: dy / d, z: dz / d };
      } else {
        const motion = Math.min(1, Math.hypot(p.vx || 0, p.vz || 0) / 6),
          spread =
            (w.id === "sniper" && now < (p.focusUntil || 0)
              ? 0
              : w.id === "sniper"
                ? p.input.aim
                  ? 0.0008 + motion * 0.012
                  : 0.065 + motion * 0.08
                : fan
                  ? 0.065
                  : !p.grounded
                    ? 0.07
                    : 0.0015 + motion * 0.025) *
            (p.input.aim && w.id !== "sniper" ? 0.45 : 1);
        aim = direction(
          p.yaw + (rng() - 0.5) * (spread + (p.bot ? 0.14 : 0)),
          p.pitch + (rng() - 0.5) * (spread + (p.bot ? 0.1 : 0)),
        );
      }
      const hit = ray(eye, aim, w.range, p.id, p.team);
      const coin =
        w.id === "marksman"
          ? [...coins.values()]
              .filter(
                (c) =>
                  c.owner === p.id &&
                  !c.storm &&
                  now <= c.assistUntil &&
                  now >= c.thrownAt,
              )
              .sort((a, b) => b.thrownAt - a.thrownAt)[0] ||
            [...coins.values()]
              .map((c) => ({
                c,
                d: sphereRay(eye, aim, c, 0.48, hit.distance),
              }))
              .filter((q) => q.d < hit.distance && q.d > 0.45)
              .sort((a, b) => a.d - b.d)[0]?.c
          : null;
      if (w.id === "shotgun") {
        const slug = p.slug,
          breach = p.breach;
        p.slug = false;
        p.breach = false;
        const count = slug || breach ? 1 : p.bot ? 4 : w.pellets;
        for (let i = 0; i < count; i++) {
          const shot =
            count === 1
              ? direction(p.yaw, p.pitch)
              : direction(
                  p.yaw + (rng() - 0.5) * 0.15,
                  p.pitch + (rng() - 0.5) * 0.12,
                );
          const impact = ray(eye, shot, slug ? 90 : w.range, p.id, p.team),
            to = {
              x: eye.x + shot.x * impact.distance,
              y: eye.y + shot.y * impact.distance,
              z: eye.z + shot.z * impact.distance,
            };
          if (impact.player)
            hurt(impact.player, slug ? 90 : w.damage, p, w.id, now);
          if (impact.box) damageBox(impact.box, slug ? 90 : w.damage);
          if (breach)
            blast(
              { owner: p.id, team: p.team, weapon: w.id, damage: 85, blast: 4 },
              to,
              now,
            );
          tracer(p, eye, to, !!impact.player);
        }
      } else if (coin) coinShot(p, coin, now);
      else if (w.id === "sniper" && p.piercing) {
        p.piercing = false;
        const wallDistance = Math.min(
          w.range,
          ...map.boxes
            .filter((b) => !map.destroyed.includes(b.id))
            .map((b) => boxRay(eye, aim, b, w.range)),
        );
        let hits = 0;
        for (const q of players.values()) {
          if (!q.active || q.hp <= 0 || q.team === p.team) continue;
          const d = sphereRay(
            eye,
            aim,
            { x: q.x, y: q.y + 0.95, z: q.z },
            0.58,
            wallDistance,
          );
          const head = sphereRay(
            eye,
            aim,
            { x: q.x, y: q.y + 1.6, z: q.z },
            0.25,
            wallDistance,
          );
          if (d < wallDistance || head < wallDistance) {
            hurt(q, 180, p, w.id, now);
            hits++;
          }
        }
        tracer(
          p,
          eye,
          {
            x: eye.x + aim.x * wallDistance,
            y: eye.y + aim.y * wallDistance,
            z: eye.z + aim.z * wallDistance,
          },
          hits > 0,
        );
      } else {
        if (hit.player)
          hurt(
            hit.player,
            w.damage * (hit.head && !p.bot ? 1.65 : 1),
            p,
            w.id,
            now,
          );
        if (hit.box) damageBox(hit.box, w.damage);
        tracer(
          p,
          eye,
          {
            x: eye.x + aim.x * hit.distance,
            y: eye.y + aim.y * hit.distance,
            z: eye.z + aim.z * hit.distance,
          },
          !!hit.player,
        );
      }
    }
    p.protectedUntil = 0;
    p.shotAt = now;
    p.shotSerial++;
    item.ammo--;
    event("shot", { id: p.id, weapon: w.id });
    return true;
  }
  function shoot(p, now) {
    if (
      !active(p, now) ||
      p.sprinting ||
      p.fan ||
      p.stormShots > 0 ||
      p.barrageShots > 0 ||
      now < (p.stunnedUntil || 0)
    )
      return false;
    const item = p.inventory[p.slot],
      w = weaponById(item?.id);
    if (
      !item ||
      item.reloading ||
      now - p.shotAt <
        (w.delay * (w.id === "smg" && now < p.overdriveUntil ? 0.65 : 1)) /
          timeScale(p.id, now)
    )
      return false;
    if (item.ammo <= 0) {
      reload(p, now);
      return false;
    }
    return fireRound(p, now);
  }
  function special(p, now) {
    if (!active(p, now)) return false;
    const item = p.inventory[p.slot],
      w = weaponById(item?.id);
    if (
      !item ||
      (item.reloading && w.id !== "smg") ||
      now < (p.cooldowns?.[w.id] || 0)
    )
      return false;
    if (w.id === "revolver" || w.id === "banana") {
      if (item.ammo <= 0) return false;
      p.fan = {
        slot: p.slot,
        left: w.id === "banana" ? Math.min(3, item.ammo) : item.ammo,
        next: now,
      };
    }
    if (w.id === "smg") {
      item.ammo = w.mag;
      item.reloading = 0;
    }
    if (w.id === "shotgun") p.slug = true;
    if (w.id === "sniper") p.focusUntil = now + 5000;
    if (w.id === "marksman") {
      if (!tossCoin(p, now)) return false;
    }
    if (w.id === "rpg") {
      const rocket = [...projectiles.values()]
        .filter(
          (r) =>
            r.owner === p.id &&
            Math.hypot(r.x - p.x, r.y - p.y, r.z - p.z) < 14,
        )
        .at(-1);
      if (rocket) p.rideRocket = rocket.id;
      else p.rideReadyUntil = now + 5000;
    }
    p.cooldowns ||= {};
    p.cooldowns[w.id] = now + w.specialCooldown;
    event("ability", { id: p.id, weapon: w.id, ability: "special" });
    return true;
  }
  function ultimate(p, now) {
    if (!active(p, now) || (p.ultimateCharge || 0) < 100) return false;
    const item = p.inventory[p.slot],
      w = weaponById(item?.id);
    if (!item) return false;
    if (w.id === "smg") {
      p.overdriveUntil = now + 6000;
      item.ammo = w.mag;
      item.reloading = 0;
    }
    if (w.id === "shotgun") {
      p.breach = true;
      item.ammo = Math.max(1, item.ammo);
      item.reloading = 0;
    }
    if (w.id === "revolver") {
      if (now < slowUntil) return false;
      slowOwner = p.id;
      slowUntil = now + 6000;
      item.ammo = w.mag;
      item.reloading = 0;
      p.lockTarget = null;
      p.lockSince = now;
      p.fan = null;
    }
    if (w.id === "banana") {
      p.barrageShots = 8;
      p.barrageNext = now;
      p.barrageSlot = p.slot;
      item.reloading = 0;
    }
    if (w.id === "sniper" && p.piercing) return false;
    if (w.id === "sniper") {
      p.piercing = true;
      item.ammo = Math.max(1, item.ammo);
      item.reloading = 0;
    }
    if (w.id === "rpg") {
      if (!launch(p, now, true)) return false;
      item.reloading = 0;
    }
    if (w.id === "marksman") {
      for (let i = 0; i < 12; i++) tossCoin(p, now, true, i);
      p.stormUntil = now + 2600;
      p.stormShots = 12;
      p.stormNext = now + 120;
      item.reloading = 0;
    }
    p.ultimateCharge = 0;
    p.protectedUntil = 0;
    event("ability", { id: p.id, weapon: w.id, ability: "ultimate" });
    return true;
  }
  function pickup(p, now) {
    if (!active(p, now)) return false;
    const item = [...pickups.values()]
      .filter((q) => now >= q.readyAt && Math.hypot(q.x - p.x, q.z - p.z) < 2.7)
      .sort(
        (a, b) =>
          Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z),
      )[0];
    if (!item) return false;
    p.inventory[p.slot] = {
      id: item.weapon,
      ammo: weaponById(item.weapon).mag,
      reloading: 0,
    };
    if (item.expires) pickups.delete(item.id);
    else {
      item.readyAt = now + 12000;
      item.weapon = choose(WEAPONS).id;
    }
    event("pickup", { id: p.id, weapon: p.inventory[p.slot].id });
    return true;
  }
  function botInput(p, now) {
    if (!active(p, now)) return;
    const eye = eyeOf(p),
      nearest = [...players.values()]
        .filter((q) => q.active && q.hp > 0 && q.team !== p.team)
        .sort(
          (a, b) =>
            Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z),
        )[0],
      enemy = enemyNear(eye, p, 32),
      goal =
        mode === "tdm" || mode === "classic"
          ? nearest
          : mode === "frontlines"
            ? zones[clamp(front, 0, 4)]
            : zones.find((z) => z.owner !== p.team) || enemy;
    if (!goal) {
      p.input = {};
      return;
    }
    let navigationGoal = goal;
    if (["district", "dust"].includes(map.id) && !enemy) {
      if (now > (p.pathAt || 0) || !p.path?.length || p.pathGoal !== goal.id) {
        p.path = findPath(map, p, goal);
        p.pathAt = now + 1500;
        p.pathGoal = goal.id;
      }
      while (
        p.path?.length &&
        Math.hypot(p.path[0].x - p.x, p.path[0].z - p.z) < 1.1
      )
        p.path.shift();
      navigationGoal = p.path?.[0] || goal;
    }
    let dx = navigationGoal.x - p.x,
      dz = navigationGoal.z - p.z;
    const distance = enemy ? Math.hypot(enemy.x - p.x, enemy.z - p.z) : 100;
    if (enemy) {
      dx = enemy.x - p.x;
      dz = enemy.z - p.z;
      if (p.botEnemy !== enemy.id) {
        p.botEnemy = enemy.id;
        p.botSeen = now + 1500 + rng() * 700;
      }
    } else {
      p.botEnemy = null;
      p.botSeen = now + 1800;
    }
    const wanted = Math.atan2(-dx, -dz),
      diff = Math.atan2(Math.sin(wanted - p.yaw), Math.cos(wanted - p.yaw));
    p.yaw += clamp(diff, -0.018, 0.018);
    p.pitch = enemy
      ? Math.atan2(enemy.y + 0.9 - eye.y, Math.hypot(dx, dz)) +
        0.09 * Math.sin(now / 850 + p.botSeed)
      : 0;
    p.input = {
      forward:
        Math.hypot(dx, dz) >
        (["district", "dust"].includes(map.id) && !enemy ? 0.7 : 11),
      left: Math.sin(now / 2100 + p.botSeed) > 0.8,
      right: Math.sin(now / 2100 + p.botSeed) < -0.8,
      jump: collides(map, p.x - Math.sin(p.yaw), p.y, p.z - Math.cos(p.yaw)),
      fire:
        !!enemy &&
        now > p.botSeen &&
        now > p.botReady &&
        Math.abs(diff) < 0.16 &&
        distance < 26 &&
        now > (p.botNextFire || 0),
    };
    if (
      collides(
        map,
        p.x - Math.sin(p.yaw) * 1.2,
        p.y,
        p.z - Math.cos(p.yaw) * 1.2,
      )
    ) {
      const leftYaw = p.yaw + Math.PI / 2,
        rightYaw = p.yaw - Math.PI / 2,
        leftFree = !collides(
          map,
          p.x - Math.sin(leftYaw) * 1.8,
          p.y,
          p.z - Math.cos(leftYaw) * 1.8,
        ),
        rightFree = !collides(
          map,
          p.x - Math.sin(rightYaw) * 1.8,
          p.y,
          p.z - Math.cos(rightYaw) * 1.8,
        );
      p.input.forward = false;
      p.input.left = leftFree;
      p.input.right = !leftFree && rightFree;
      if (!leftFree && !rightFree) p.input.backward = true;
    }
    if (p.input.fire) p.botNextFire = now + 1800 + rng() * 1200;
    p.lastInput = now;
  }
  function fillBots(now) {
    const human = [...players.values()].filter(
        (p) => p.active && !p.bot,
      ).length,
      target = human ? Math.max(0, 4 - human) : 0,
      bots = [...players.values()].filter((p) => p.bot);
    while (bots.length > target) {
      const p = bots.pop();
      players.delete(p.id);
    }
    while (bots.length < target) {
      const n = bots.length,
        p = add({
          username: `Bot ${String(n + 1).padStart(2, "0")}`,
          bot: true,
        });
      p.team = teamFor(p);
      p.active = true;
      p.botSeed = rng() * 8;
      p.botReady = now + 2500;
      spawn(p, now);
      bots.push(p);
    }
  }
  function receiveCommand(p, command, now) {
    if (
      !p.active ||
      p.hp <= 0 ||
      !Number.isFinite(command.yaw) ||
      !Number.isFinite(command.pitch) ||
      !Number.isSafeInteger(command.seq) ||
      command.seq <= p.commandSeq ||
      command.seq > p.commandSeq + 240 ||
      p.commandQueue.length >= 12
    )
      return false;
    if (!p.usingCommands) {
      p.usingCommands = true;
      p.moveBudget = 0;
      p.simulationTime = now;
    }
    p.commandSeq = command.seq;
    p.lastCommand = now;
    p.commandQueue.push({ ...command });
    return true;
  }
  function applyMovement(p, input, delta, scale) {
    if (!p.rideRocket) move(p, input, map, delta * scale);
    else if (input.jump) {
      const rocket = projectiles.get(p.rideRocket);
      p.rideRocket = null;
      if (rocket) {
        p.knockX = rocket.vx * 0.7;
        p.knockZ = rocket.vz * 0.7;
        p.vy = 9;
        p.grounded = false;
      }
    }
  }
  function tick(now, dt) {
    dt = clamp(dt, 0, 0.05);
    if (!(mode === "classic" && phase === "active")) fillBots(now);
    if (phase === "waiting") return;
    if (phase === "results") {
      if (now >= ends) start(now, true);
      return;
    }
    if (phase === "countdown" && now >= starts) phase = "active";
    for (const p of players.values()) {
      if (!p.active) continue;
      if (p.hp <= 0) {
        if (mode !== "classic" && now >= p.respawnAt) spawn(p, now);
        continue;
      }
      if (p.bot) botInput(p, now);
      for (const item of p.inventory)
        if (item.reloading && now >= item.reloading) {
          item.ammo = weaponById(item.id).mag;
          item.reloading = 0;
        }
      if (phase !== "active") continue;
      p.now = now;
      const scale = timeScale(p.id, now),
        input = now - p.lastInput < 600 ? p.input : {};
      p.timeScale = scale;
      p.ultimateCharge = clamp((p.ultimateCharge || 0) + dt * 1.5, 0, 100);
      if (scale < 1)
        for (const item of p.inventory)
          if (item.reloading > now) item.reloading += dt * 1000 * (1 - scale);
      if (p.usingCommands && now - (p.lastCommand || 0) < 400) {
        p.moveBudget = Math.min(0.15, p.moveBudget + dt);
        while (p.commandQueue.length && p.moveBudget + 1e-9 >= MOVE_STEP) {
          const command = p.commandQueue.shift();
          p.previousPosition = { x: p.x, y: p.y, z: p.z };
          p.simulationTime += MOVE_STEP * 1000;
          p.now = p.simulationTime;
          p.yaw = command.yaw;
          p.pitch = command.pitch;
          applyMovement(p, command, MOVE_STEP, scale);
          p.lastProcessedInput = command.seq;
          p.moveBudget -= MOVE_STEP;
        }
        p.now = now;
      } else {
        p.usingCommands = false;
        p.commandQueue = [];
        p.simulationTime = now;
        applyMovement(p, input, dt, scale);
      }
      if (p.fan && now >= p.fan.next) {
        if (
          p.fan.slot !== p.slot ||
          !fireRound(p, now, { fan: true }) ||
          --p.fan.left <= 0
        )
          p.fan = null;
        else
          p.fan.next =
            now +
            (weaponById(p.inventory[p.slot]?.id).id === "banana" ? 180 : 90) /
              scale;
      }
      if (p.stormShots > 0 && now >= p.stormNext) {
        const coin = [...coins.values()]
          .filter((c) => c.owner === p.id && c.storm && clearLine(eyeOf(p), c))
          .sort(
            (a, b) =>
              Math.hypot(a.x - p.x, a.z - p.z) -
              Math.hypot(b.x - p.x, b.z - p.z),
          )[0];
        if (coin) {
          coinShot(p, coin, now, true);
          p.shotAt = now;
          p.shotSerial++;
          event("shot", { id: p.id, weapon: "marksman" });
        }
        p.stormShots--;
        p.stormNext = now + 155 / scale;
      }
      if (p.barrageShots > 0 && now >= p.barrageNext) {
        if (p.slot !== p.barrageSlot || p.inventory[p.slot]?.id !== "banana")
          p.barrageShots = 0;
        else {
          const n = 8 - p.barrageShots;
          launch(p, now, false, {
            yaw: ((n % 3) - 1) * 0.13,
            pitch: 0.12 + (n % 2) * 0.12,
            damage: 54,
            blast: 5,
          });
          p.barrageShots--;
          p.barrageNext = now + 150 / scale;
          p.shotAt = now;
          p.shotSerial++;
          event("shot", { id: p.id, weapon: "banana" });
        }
      }
      if (input.fire) shoot(p, now);
      if (p.hp < 100 && now - p.lastHit > 6500)
        p.hp = Math.min(100, p.hp + 8 * dt);
      if (
        slowOwner === p.id &&
        now < slowUntil &&
        p.inventory[p.slot]?.id === "revolver"
      ) {
        const target = enemyNear(eyeOf(p), p, 100);
        if (p.lockTarget !== target?.id) {
          p.lockTarget = target?.id || null;
          p.lockSince = now;
        }
        if (
          target &&
          now - p.lockSince >= 180 &&
          !p.inventory[p.slot].reloading &&
          now - p.shotAt >= 380
        ) {
          // Automatic acquisition and fire; no fire input is required.
          fireRound(p, now);
        }
      } else {
        p.lockTarget = null;
        p.lockSince = 0;
      }
      for (const pad of map.jumpPads)
        if (p.grounded && Math.hypot(p.x - pad.x, p.z - pad.z) < 1.8) {
          p.vy = 13;
          p.grounded = false;
          event("boing", { id: p.id, x: p.x, z: p.z });
        }
    }
    if (now >= slowUntil) {
      slowOwner = null;
      slowUntil = 0;
    }
    for (const [id, c] of coins) {
      const delta = dt * timeScale(c.owner, now);
      c.expires += dt * 1000 * (1 - timeScale(c.owner, now));
      c.vy -= 12 * delta;
      c.x += c.vx * delta;
      c.y += c.vy * delta;
      c.z += c.vz * delta;
      const floor = groundAt(map, c.x, c.z, c.y + 0.2) + 0.1;
      if (now > c.expires) coins.delete(id);
      else if (c.y < floor) {
        if (c.storm) coins.delete(id);
        else {
          c.y = floor;
          c.vy = 0;
          const drag = Math.exp(-8 * delta);
          c.vx *= drag;
          c.vz *= drag;
        }
      }
    }
    for (const [id, proj] of projectiles) {
      const delta = dt * timeScale(proj.owner, now),
        old = { x: proj.x, y: proj.y, z: proj.z };
      proj.expires += dt * 1000 * (1 - timeScale(proj.owner, now));
      if (proj.homing && now - proj.launchAt > 650) {
        let target = players.get(proj.homing);
        if (!target || target.hp <= 0)
          target = enemyNear(
            proj,
            players.get(proj.owner) || { team: proj.team },
            130,
          );
        if (target) {
          proj.homing = target.id;
          const dx = target.x - proj.x,
            dy = target.y + 1 - proj.y,
            dz = target.z - proj.z,
            d = Math.hypot(dx, dy, dz),
            a = 1 - Math.exp(-4 * delta);
          proj.vx += ((dx / d) * 34 - proj.vx) * a;
          proj.vy += ((dy / d) * 34 - proj.vy) * a;
          proj.vz += ((dz / d) * 34 - proj.vz) * a;
        }
      }
      proj.vy -= (proj.gravity || 0) * delta;
      const dx = proj.vx * delta,
        dy = proj.vy * delta,
        dz = proj.vz * delta,
        len = Math.hypot(dx, dy, dz) || 1,
        hit = ray(
          old,
          { x: dx / len, y: dy / len, z: dz / len },
          len,
          proj.owner,
          proj.team,
        );
      proj.x += dx;
      proj.y += dy;
      proj.z += dz;
      const impact =
        hit.distance < len ||
        proj.y < groundAt(map, proj.x, proj.z, proj.y + 0.3) + 0.1;
      for (const p of players.values())
        if (p.rideRocket === id) {
          p.x = proj.x;
          p.y = proj.y + 0.25;
          p.z = proj.z;
          p.vx = 0;
          p.vz = 0;
          p.vy = 0;
          p.grounded = false;
        }
      if (impact || now > proj.expires) {
        if (hit.distance < len) {
          proj.x = old.x + (dx / len) * hit.distance;
          proj.y = old.y + (dy / len) * hit.distance;
          proj.z = old.z + (dz / len) * hit.distance;
        }
        blast(proj, proj, now);
        projectiles.delete(id);
      }
    }
    for (const [id, p] of pickups)
      if (p.expires && now > p.expires) pickups.delete(id);
    if (phase === "active") {
      if (mode === "classic") {
        const alive = [...players.values()].filter((p) => p.active && p.hp > 0);
        const red = alive.filter((p) => p.team === "red").length;
        const blue = alive.filter((p) => p.team === "blue").length;
        if (!red || !blue || now >= ends) {
          const team =
            !red && !blue
              ? "draw"
              : !red
                ? "blue"
                : !blue
                  ? "red"
                  : red === blue
                    ? "draw"
                    : red > blue
                      ? "red"
                      : "blue";
          if (team !== "draw") scores[team] = 1;
          finish(now, team);
        }
      }
      if (mode === "frontlines" || mode === "secure")
        for (const [i, z] of zones.entries()) {
          if (mode === "frontlines" && i !== front) continue;
          const inside = [...players.values()].filter(
              (p) =>
                p.active && p.hp > 0 && Math.hypot(p.x - z.x, p.z - z.z) < 6,
            ),
            red = inside.filter((p) => p.team === "red").length,
            blue = inside.filter((p) => p.team === "blue").length;
          z.contested = red > 0 && blue > 0;
          if (z.contested) continue;
          const team = red ? "red" : blue ? "blue" : null;
          if (!team) continue;
          z.progress = clamp(
            z.progress + ((team === "red" ? 1 : -1) * dt) / 5,
            -1,
            1,
          );
          if (
            (z.owner === "red" && z.progress <= 0) ||
            (z.owner === "blue" && z.progress >= 0)
          )
            z.owner = null;
          if (Math.abs(z.progress) >= 1) {
            z.owner = team;
            if (mode === "frontlines") {
              scores[team]++;
              front += team === "red" ? 1 : -1;
              z.progress = 0;
              if (front < 0 || front > 4) {
                finish(now, team);
                break;
              }
            }
          }
        }
      if (mode === "secure" && now - lastScore >= 1000) {
        lastScore = now;
        for (const z of zones) if (z.owner && !z.contested) scores[z.owner]++;
      }
      if (
        now >= ends ||
        (mode !== "frontlines" &&
          Object.values(scores).some(
            (s) => s >= (MODES.find((m) => m.id === mode)?.target || 40),
          ))
      )
        finish(now);
    }
  }
  function remove(id) {
    if (slowOwner === id) {
      slowOwner = null;
      slowUntil = 0;
    }
    players.delete(id);
  }
  function snapshot(now = Date.now()) {
    return {
      round,
      phase,
      starts,
      ends,
      winner,
      mode,
      scores: { ...scores },
      front,
      zones: zones.map((z) => ({ ...z })),
      map: { ...map, boxes: undefined, decor: undefined },
      players: [...players.values()]
        .filter((p) => p.active)
        .map((p) => ({
          id: p.id,
          username: p.username,
          appearance: p.appearance,
          finish: p.finish || null,
          bot: p.bot,
          team: p.team,
          squad: p.squad,
          x: p.x,
          y: p.y,
          z: p.z,
          yaw: p.yaw,
          pitch: p.pitch,
          vx: p.vx,
          vz: p.vz,
          vy: p.vy,
          hp: Math.ceil(p.hp),
          kills: p.kills,
          deaths: p.deaths,
          score: p.score,
          weapon: p.inventory[p.slot]?.id,
          reloadingUntil: p.inventory[p.slot]?.reloading || 0,
          reloadDuration: weaponById(p.inventory[p.slot]?.id).reload,
          shotAt: p.shotAt,
          shotSerial: p.shotSerial,
          spawnSerial: p.spawnSerial,
          respawnAt: p.respawnAt,
          deathAt: p.deathAt,
          deathVelocity: p.deathVelocity,
          waitingRound: !!p.waitingRound,
          protectedUntil: p.protectedUntil,
          crouch: !!p.crouching,
          stamina: p.stamina,
          sliding: !!p.sliding,
          sprinting: !!p.sprinting,
          timeScale: p.timeScale || 1,
          rideRocket: p.rideRocket,
          ultimateCharge: p.ultimateCharge || 0,
          specialUntil: p.cooldowns?.[p.inventory[p.slot]?.id] || 0,
          lockTarget: p.lockTarget,
          focusUntil: p.focusUntil || 0,
          piercing: !!p.piercing,
          slug: !!p.slug,
          breach: !!p.breach,
          overdriveUntil: p.overdriveUntil || 0,
          grounded: p.grounded,
          stunnedUntil: p.stunnedUntil,
          voice: p.voice,
        })),
      projectiles: [...projectiles.values()].map((p) => ({ ...p })),
      coins: [...coins.values()],
      slow: { owner: slowOwner, until: slowUntil },
      pickups: [...pickups.values()].filter((p) => p.readyAt <= now),
    };
  }
  return {
    players,
    receiveCommand,
    projectiles,
    pickups,
    coins,
    add,
    join,
    spawn,
    tick,
    shoot,
    special,
    ultimate,
    pickup,
    reload,
    switchWeapon,
    remove,
    snapshot,
    start,
    getMap: () => map,
    getMode: () => mode,
    damageBox,
  };
}
