import { randomUUID } from "node:crypto";
import {
  WEAPONS,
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
    hazards = new Map(),
    pickups = new Map();
  let map = createMap(MAPS[Math.floor(rng() * 4)].id, seed),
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
    lastScore = 0;
  const event = (type, data = {}) => onEvent({ type, ...data });
  const choose = (array) => array[Math.floor(rng() * array.length)];
  function inventory() {
    const pool = WEAPONS.filter((w) => !w.rare || rng() < 0.2),
      ids = [];
    while (ids.length < 3) {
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
      start(now, false);
    }
    p.team = teamFor(p);
    p.active = true;
    spawn(p, now);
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
      protectedUntil: now + 1800,
      lastHit: 0,
      shotAt: 0,
      noteTarget: null,
      noteAt: 0,
      stunnedUntil: 0,
      slowUntil: 0,
      knockX: 0,
      knockZ: 0,
      grounded: true,
      input: {},
    });
    p.yaw = p.team === "red" ? -Math.PI / 2 : Math.PI / 2;
    p.pitch = 0;
    p.spawnSerial = (p.spawnSerial || 0) + 1;
    event("respawn", { id: p.id, team: p.team });
  }
  function start(now, rotate = true) {
    if (!rotate) map = createMap(map.id, map.seed);
    if (rotate) {
      const ids = MAPS.filter((m) => m.id !== map.id);
      map = createMap(choose(ids).id, Math.floor(rng() * 2147483647));
      const votes = [...players.values()]
        .filter((p) => p.active && !p.bot && p.vote)
        .map((p) => p.vote);
      mode = votes.length ? choose(votes) : choose(MODES).id;
      round++;
    }
    phase = "countdown";
    starts = now + 7000;
    ends = starts + 240000;
    scores = { red: 0, blue: 0 };
    front = 2;
    winner = null;
    lastScore = now;
    zones =
      mode === "secure"
        ? [
            { id: "A", x: -16, z: -18, owner: null, progress: 0 },
            { id: "B", x: 0, z: 15, owner: null, progress: 0 },
            { id: "C", x: 18, z: -18, owner: null, progress: 0 },
          ]
        : Array.from({ length: 5 }, (_, i) => ({
            id: String(i + 1),
            x: (i - 2) * 16,
            z: 0,
            owner: i < 2 ? "red" : i > 2 ? "blue" : null,
            progress: 0,
          }));
    projectiles.clear();
    hazards.clear();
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
      p.noteTarget = null;
      p.noteAt = 0;
    }
  }
  function reload(p, now) {
    const item = p.inventory[p.slot];
    if (!active(p, now) || !item) return;
    const w = weaponById(item.id);
    if (w.mag && item.ammo < w.mag && !item.reloading) {
      item.reloading = now + w.reload;
      p.noteAt = 0;
      p.noteTarget = null;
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
      target.respawnAt = now + 3200;
      target.input = {};
      if (source && source.id !== target.id) {
        source.kills++;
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
        killer: source?.username || "The universe",
        victim: target.username,
        weapon: w.name,
        weaponId: w.id,
        killerId: source?.id,
        victimId: target.id,
        team: source?.team,
        quip: w.quip,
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
  function blast(proj, pos, now) {
    const w = weaponById(proj.weapon),
      source = players.get(proj.owner),
      radius = w.blast || 0;
    if (radius) {
      for (const b of map.boxes)
        if (
          b.destructible &&
          Math.hypot(b.x - pos.x, b.z - pos.z) < radius + Math.max(b.w, b.d) / 2
        )
          damageBox(b, w.damage * 2);
      for (const p of players.values()) {
        const d = Math.hypot(p.x - pos.x, p.y + 0.8 - pos.y, p.z - pos.z);
        if (d < radius) {
          const amount =
            w.damage *
            (0.35 + 0.65 * (1 - d / radius)) *
            (p.id === source?.id ? 0.45 : 1);
          hurt(p, amount, source, w.id, now, w.knock || 12, pos);
        }
      }
    }
    if (w.peels) {
      for (let i = 0; i < w.peels; i++) {
        const id = "peel-" + serial++,
          a = rng() * Math.PI * 2,
          r = w.peels === 1 ? 0 : 1 + rng() * 4;
        hazards.set(id, {
          id,
          x: clamp(pos.x + Math.cos(a) * r, -50, 50),
          z: clamp(pos.z + Math.sin(a) * r, -44, 44),
          expires: now + 24000,
          armedAt: now + 500,
        });
      }
    }
    event("blast", {
      x: pos.x,
      y: pos.y,
      z: pos.z,
      radius: radius || 1,
      color: w.color,
      weapon: w.id,
    });
  }
  function shoot(p, now) {
    if (!active(p, now) || now < (p.stunnedUntil || 0)) return false;
    const item = p.inventory[p.slot];
    if (!item) return false;
    const w = weaponById(item.id);
    if (item.reloading || now - p.shotAt < w.delay) return false;
    if (w.mag && item.ammo <= 0) {
      reload(p, now);
      return false;
    }
    const eye = { x: p.x, y: p.y + (p.input.crouch ? 1.2 : 1.58), z: p.z },
      dir = direction(p.yaw, p.pitch);
    if (w.type === "note") {
      const hit = ray(eye, dir, w.range, p.id, p.team);
      if (!hit.player) {
        p.noteAt = 0;
        p.noteTarget = null;
        return false;
      }
      if (p.noteTarget !== hit.player.id) {
        p.noteTarget = hit.player.id;
        p.noteAt = now;
        return false;
      }
      if (now - p.noteAt < w.charge) return false;
      hurt(hit.player, w.damage, p, w.id, now);
      p.noteTarget = null;
      p.noteAt = 0;
    } else if (w.type === "projectile") {
      const id = "shot-" + serial++;
      projectiles.set(id, {
        id,
        owner: p.id,
        team: p.team,
        weapon: w.id,
        x: eye.x,
        y: eye.y,
        z: eye.z,
        vx: dir.x * w.speed,
        vy: dir.y * w.speed,
        vz: dir.z * w.speed,
        expires: now + 5000,
        bounces: w.bounce || 0,
      });
    } else {
      const pellets = w.pellets || 1;
      for (let i = 0; i < pellets; i++) {
        const aim = direction(
            p.yaw + (rng() - 0.5) * (w.spread || 0),
            p.pitch + (rng() - 0.5) * (w.spread || 0),
          ),
          hit = ray(eye, aim, w.range || 80, p.id, p.team);
        if (hit.player)
          hurt(
            hit.player,
            w.damage * (hit.head ? 1.5 : 1),
            p,
            w.id,
            now,
            w.knock || 0,
            eye,
          );
        if (hit.box) damageBox(hit.box, w.damage);
        event("tracer", {
          owner: p.id,
          from: eye,
          to: {
            x: eye.x + aim.x * hit.distance,
            y: eye.y + aim.y * hit.distance,
            z: eye.z + aim.z * hit.distance,
          },
          color: w.color,
          hit: !!hit.player,
          weapon: w.id,
        });
      }
    }
    p.protectedUntil = 0;
    p.shotAt = now;
    p.shotSerial++;
    if (w.mag) item.ammo--;
    event("shot", { id: p.id, weapon: w.id });
    return true;
  }
  function melee(p, now) {
    if (!active(p, now) || now - (p.meleeAt || 0) < 650) return;
    p.meleeAt = now;
    p.protectedUntil = 0;
    const eye = { x: p.x, y: p.y + 1.3, z: p.z },
      hit = ray(eye, direction(p.yaw, p.pitch), 3, p.id, p.team);
    if (hit.player) hurt(hit.player, 35, p, "glove", now, 9, eye);
    event("melee", { id: p.id });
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
    const enemies = [...players.values()].filter(
        (q) => q.active && q.hp > 0 && q.team !== p.team,
      ),
      enemy = enemies.sort(
        (a, b) =>
          Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z),
      )[0];
    let target =
      mode === "tdm"
        ? enemy
        : mode === "frontlines"
          ? zones[clamp(front, 0, 4)]
          : zones
              .filter((q) => q.owner !== p.team)
              .sort(
                (a, b) =>
                  Math.hypot(a.x - p.x, a.z - p.z) -
                  Math.hypot(b.x - p.x, b.z - p.z),
              )[0] || enemy;
    if (!target) return;
    let dx = target.x - p.x,
      dz = target.z - p.z;
    const distance = enemy ? Math.hypot(enemy.x - p.x, enemy.z - p.z) : 999;
    if (enemy && distance < 32) {
      target = enemy;
      dx = enemy.x - p.x;
      dz = enemy.z - p.z;
      p.pitch =
        Math.atan2(enemy.y + 0.9 - (p.y + 1.5), Math.hypot(dx, dz)) +
        (rng() - 0.5) * 0.08;
      p.yaw = Math.atan2(-dx, -dz) + (rng() - 0.5) * 0.08;
    } else {
      p.yaw = Math.atan2(-dx, -dz);
      p.pitch = 0;
    }
    const ahead = direction(p.yaw);
    p.input = {
      forward: Math.hypot(dx, dz) > 6,
      backward: distance < 7,
      left: Math.sin(now / 1200 + p.botSeed) > 0.6,
      right: Math.sin(now / 1200 + p.botSeed) < -0.6,
      jump:
        collides(map, p.x + ahead.x * 1.2, p.y, p.z + ahead.z * 1.2) ||
        now % 3000 < 35,
      fire: !!enemy && distance < 60 && now > p.botReady,
    };
    p.lastInput = now;
    const item = p.inventory[p.slot];
    if (item && weaponById(item.id).type === "melee" && distance > 8)
      p.slot = (p.slot + 1) % 3;
    if (p.noteTarget && rng() < 0.005) p.input.fire = false;
  }
  function fillBots(now) {
    const human = [...players.values()].filter(
        (p) => p.active && !p.bot,
      ).length,
      target = human ? Math.max(0, 6 - human) : 0,
      bots = [...players.values()].filter((p) => p.bot);
    while (bots.length > target) {
      const p = bots.pop();
      players.delete(p.id);
    }
    while (bots.length < target) {
      const n = bots.length,
        p = add({
          username: [
            "Tax Evasion",
            "Soup Inspector",
            "Unpaid Intern",
            "Goose Attorney",
            "Captain Oops",
            "Mild Inconvenience",
          ][n],
          bot: true,
        });
      p.team = teamFor(p);
      p.active = true;
      p.botSeed = rng() * 8;
      p.botReady = now + 1800;
      spawn(p, now);
      bots.push(p);
    }
  }
  function tick(now, dt) {
    dt = clamp(dt, 0, 0.05);
    fillBots(now);
    if (phase === "waiting") return;
    if (phase === "results") {
      if (now >= ends) start(now, true);
      return;
    }
    if (phase === "countdown" && now >= starts) phase = "active";
    for (const p of players.values()) {
      if (!p.active) continue;
      if (p.hp <= 0) {
        if (now >= p.respawnAt) spawn(p, now);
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
      const input = now - p.lastInput < 600 ? p.input : {};
      move(p, input, map, dt);
      if (input.fire) shoot(p, now);
      else {
        p.noteTarget = null;
        p.noteAt = 0;
      }
      if (p.hp < 100 && now - p.lastHit > 5500)
        p.hp = Math.min(100, p.hp + 10 * dt);
      for (const pad of map.jumpPads)
        if (p.grounded && Math.hypot(p.x - pad.x, p.z - pad.z) < 1.8) {
          p.vy = 13;
          p.grounded = false;
          event("boing", { id: p.id, x: p.x, z: p.z });
        }
      for (const [id, h] of hazards)
        if (
          now > h.armedAt &&
          now > (p.protectedUntil || 0) &&
          Math.hypot(p.x - h.x, p.z - h.z) < 1.1 &&
          p.y < groundAt(map, h.x, h.z) + 1
        ) {
          p.stunnedUntil = now + 900;
          p.knockX = -Math.sin(p.yaw) * 13;
          p.knockZ = -Math.cos(p.yaw) * 13;
          p.vy = 5;
          p.grounded = false;
          hazards.delete(id);
          event("slip", { id: p.id, name: p.username });
        }
    }
    for (const [id, proj] of projectiles) {
      const w = weaponById(proj.weapon),
        old = { x: proj.x, y: proj.y, z: proj.z };
      proj.vy -= (w.gravity || 0) * dt;
      const dx = proj.vx * dt,
        dy = proj.vy * dt,
        dz = proj.vz * dt,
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
      const floor = groundAt(map, proj.x, proj.z, proj.y + 0.5),
        contact = hit.distance < len || proj.y < floor + 0.12;
      if (contact && proj.bounces > 0 && !hit.player) {
        proj.bounces--;
        proj.vy = Math.abs(proj.vy) + 5;
        proj.vx *= -0.7;
        proj.vz *= -0.7;
        proj.y = Math.max(floor + 0.2, old.y);
      } else if (contact || now > proj.expires) {
        if (hit.distance < len) {
          proj.x = old.x + (dx / len) * hit.distance;
          proj.y = old.y + (dy / len) * hit.distance;
          proj.z = old.z + (dz / len) * hit.distance;
          if (hit.player && !w.blast)
            hurt(
              hit.player,
              w.damage,
              players.get(proj.owner),
              w.id,
              now,
              w.knock || 0,
              old,
            );
          if (hit.box && !w.blast) damageBox(hit.box, w.damage);
        }
        blast(proj, proj, now);
        projectiles.delete(id);
      }
    }
    for (const [id, h] of hazards) if (now >= h.expires) hazards.delete(id);
    for (const [id, p] of pickups)
      if (p.expires && now > p.expires) pickups.delete(id);
    if (phase === "active") {
      if (mode !== "tdm")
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
          shotAt: p.shotAt,
          shotSerial: p.shotSerial,
          spawnSerial: p.spawnSerial,
          respawnAt: p.respawnAt,
          protectedUntil: p.protectedUntil,
          crouch: !!p.input.crouch,
          grounded: p.grounded,
          stunnedUntil: p.stunnedUntil,
          voice: p.voice,
        })),
      projectiles: [...projectiles.values()].map((p) => ({ ...p })),
      hazards: [...hazards.values()],
      pickups: [...pickups.values()].filter((p) => p.readyAt <= now),
    };
  }
  return {
    players,
    projectiles,
    pickups,
    hazards,
    add,
    join,
    spawn,
    tick,
    shoot,
    melee,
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
