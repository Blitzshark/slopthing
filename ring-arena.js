import {
  CX,
  CY,
  BASE_RADIUS,
  PLAYER_RADIUS,
  TICK,
  MAPS,
  COLORS,
  clamp,
  cleanName,
  cleanColor,
  cleanCommand,
  randomSource,
  obstructs,
  integrate,
  collideWorld,
  resolveCircles,
  MAX_PLAYERS,
} from "./public/ring-shared.js";
export class RingArena {
  constructor({
    slots = MAX_PLAYERS,
    botFill = true,
    seed = (Math.random() * 2 ** 31) | 0,
    onRound = () => {},
  } = {}) {
    this.slots = clamp(Math.floor(slots) || MAX_PLAYERS, 2, MAX_PLAYERS);
    this.botFill = botFill;
    this.random = randomSource(seed);
    this.onRound = onRound;
    this.players = new Map();
    this.events = [];
    this.serial = 0;
    this.time = 0;
    this.round = 0;
    this.mapIndex = Math.floor(this.random() * MAPS.length);
    this.phase = "lobby";
    this.radius = BASE_RADIUS;
    this.fillBots();
  }
  emit(type, data = {}) {
    this.events.push({ id: ++this.serial, type, ...data });
    if (this.events.length > 48) this.events.shift();
  }
  add(id, name, color, bot = false) {
    const p = {
      id,
      name: cleanName(name) || "Player",
      color: cleanColor(color),
      bot,
      wins: 0,
      kos: 0,
      ack: 0,
      queue: [],
      input: { x: 0, y: 0 },
      inputAt: this.time,
    };
    this.players.set(id, p);
    this.spawn(p, Math.max(0, this.players.size - 1));
    return p;
  }
  spawn(p, index) {
    let x, y;
    for (let n = 0; n < 50; n++) {
      const angle = index * 2.399963 + this.random() * 0.18,
        d = BASE_RADIUS * (0.42 + this.random() * 0.37);
      x = CX + Math.cos(angle) * d;
      y = CY + Math.sin(angle) * d;
      if (
        !obstructs(x, y, PLAYER_RADIUS + 15, MAPS[this.mapIndex]) &&
        ![...this.players.values()].some(
          (q) => q !== p && q.alive && Math.hypot(q.x - x, q.y - y) < 85,
        )
      )
        break;
    }
    Object.assign(p, {
      x,
      y,
      mx: 0,
      my: 0,
      kx: 0,
      ky: 0,
      alive: true,
      spawnUntil: this.time + 1.25,
      lastHit: null,
      lastHitAt: 0,
      impact: 0,
      eliminatedAt: null,
      kos: 0,
      input: { x: 0, y: 0 },
      inputAt: this.time,
      queue: [],
    });
  }
  fillBots() {
    let bots = [...this.players.values()].filter((p) => p.bot);
    const humans = this.players.size - bots.length,
      needed = this.botFill ? Math.max(0, this.slots - humans) : 0;
    while (bots.length > needed) this.players.delete(bots.pop().id);
    while (bots.length < needed) {
      let i = 1;
      while (this.players.has("bot-" + i)) i++;
      bots.push(
        this.add(
          "bot-" + i,
          "Bot " + String(i).padStart(2, "0"),
          COLORS[(i - 1) % COLORS.length],
          true,
        ),
      );
    }
  }
  join(id, name, color) {
    if (this.players.has(id)) return this.players.get(id);
    const bot =
      [...this.players.values()].find((p) => p.bot && p.alive) ||
      [...this.players.values()].find((p) => p.bot);
    if (!bot && this.players.size >= this.slots) return null;
    const inherited = bot && { ...bot };
    if (bot) this.players.delete(bot.id);
    const p = this.add(id, name, color);
    if (this.phase !== "lobby" && this.phase !== "results") {
      if (inherited) {
        for (const k of [
          "x",
          "y",
          "mx",
          "my",
          "kx",
          "ky",
          "alive",
          "eliminatedAt",
        ])
          p[k] = inherited[k];
        p.spawnUntil = this.time + 0.8;
      } else p.alive = false;
    }
    this.fillBots();
    return p;
  }
  remove(id) {
    const p = this.players.get(id);
    if (!p) return;
    this.players.delete(id);
    if (this.botFill) {
      let i = 1;
      while (this.players.has("bot-" + i)) i++;
      const bot = this.add(
        "bot-" + i,
        "Bot " + String(i).padStart(2, "0"),
        p.color,
        true,
      );
      for (const k of [
        "x",
        "y",
        "mx",
        "my",
        "kx",
        "ky",
        "alive",
        "eliminatedAt",
      ])
        bot[k] = p[k];
    }
    this.fillBots();
  }
  configure({ slots = this.slots, botFill = this.botFill } = {}) {
    if (this.phase !== "lobby") return false;
    const size = clamp(Math.floor(slots) || MAX_PLAYERS, 2, MAX_PLAYERS);
    if ([...this.players.values()].filter((p) => !p.bot).length > size)
      return false;
    this.slots = size;
    this.botFill = botFill !== false;
    this.fillBots();
    return true;
  }
  lobby() {
    this.phase = "lobby";
    this.events = [];
    this.radius = BASE_RADIUS;
    for (const [i, p] of [...this.players.values()].entries()) this.spawn(p, i);
    this.fillBots();
  }
  start() {
    if (
      (this.phase !== "lobby" && this.phase !== "results") ||
      this.players.size < 2
    )
      return false;
    this.round++;
    this.mapIndex =
      (this.mapIndex + 1 + Math.floor(this.random() * (MAPS.length - 1))) %
      MAPS.length;
    this.started = null;
    this.phase = "countdown";
    this.phaseEnds = this.time + 4;
    this.radius = BASE_RADIUS;
    this.winner = null;
    this.results = [];
    this.events = [];
    for (const [i, p] of [...this.players.values()].entries()) this.spawn(p, i);
    return true;
  }
  queueInput(id, batch) {
    const p = this.players.get(id);
    if (!p || p.bot || !Array.isArray(batch)) return;
    for (const raw of batch.slice(0, 16)) {
      const c = cleanCommand(raw);
      if (
        !c ||
        c.s <= p.ack ||
        c.s > p.ack + 240 ||
        p.queue.some((q) => q.s === c.s)
      )
        continue;
      p.queue.push(c);
    }
    p.queue.sort((a, b) => a.s - b.s);
    if (p.queue.length > 16) p.queue.splice(0, p.queue.length - 16);
    if (p.queue.length) p.inputAt = this.time;
  }
  botInput(p) {
    if (p.aiAt > this.time) return p.input;
    p.aiAt = this.time + 0.13 + this.random() * 0.08;
    const enemies = [...this.players.values()].filter(
      (q) => q !== p && q.alive,
    );
    if (!enemies.length) return { x: 0, y: 0 };
    const nearest = enemies.sort(
      (a, b) =>
        Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y),
    )[0];
    const dx = nearest.x + nearest.mx * 0.25 - p.x,
      dy = nearest.y + nearest.my * 0.25 - p.y,
      d = Math.hypot(dx, dy) || 1;
    let x = dx / d,
      y = dy / d;
    // Approach from the center-facing side, then commit to a collision.
    // Periodically reposition instead of circling opponents indefinitely.
    if (
      d > 95 &&
      d < 260 &&
      Math.sin(this.time * 0.9 + Number(p.id.slice(4))) > 0.25
    ) {
      const ex = nearest.x - CX,
        ey = nearest.y - CY,
        ed = Math.hypot(ex, ey) || 1;
      const tx = nearest.x - (ex / ed) * 100 - p.x,
        ty = nearest.y - (ey / ed) * 100 - p.y,
        td = Math.hypot(tx, ty) || 1;
      x = tx / td;
      y = ty / td;
    }
    const edge = Math.hypot(p.x - CX, p.y - CY);
    if (edge > this.radius - 110) {
      const urgency = clamp((edge - this.radius + 110) / 70, 0, 3);
      x += ((CX - p.x) / edge) * urgency;
      y += ((CY - p.y) / edge) * urgency;
    }
    for (const o of MAPS[this.mapIndex].obstacles) {
      const dx = p.x - o.x,
        dy = p.y - o.y,
        dist = Math.hypot(dx, dy) || 1,
        range = (o.r || Math.max(o.w, o.h) / 2) + 115;
      if (dist < range) {
        x += ((dx / dist) * (range - dist)) / 70;
        y += ((dy / dist) * (range - dist)) / 70;
        const side = Number(p.id.replace(/\D/g, "")) % 2 ? 1 : -1;
        x -= (dy / dist) * side * 0.5;
        y += (dx / dist) * side * 0.5;
      }
    }
    const n = Math.hypot(x, y) || 1;
    return { x: x / n, y: y / n };
  }
  eliminate(p) {
    if (!p.alive) return;
    p.alive = false;
    p.eliminatedAt = this.time;
    const killer =
      this.time - p.lastHitAt < 7 ? this.players.get(p.lastHit) : null;
    if (killer) {
      killer.kos++;
    }
    this.emit("out", {
      player: p.id,
      name: p.name,
      x: p.x,
      y: p.y,
      color: p.color,
      killer: killer?.name || null,
    });
  }
  finish(alive) {
    this.phase = "results";
    this.phaseEnds = this.time + 9;
    this.winner = alive[0]?.id || null;
    if (alive[0]) alive[0].wins++;
    this.results = [...this.players.values()]
      .sort(
        (a, b) =>
          Number(b.alive) - Number(a.alive) ||
          (b.eliminatedAt || 0) - (a.eliminatedAt || 0) ||
          b.kos - a.kos,
      )
      .map((p) => ({
        id: p.id,
        name: p.name,
        color: p.color,
        kos: p.kos,
        alive: p.alive,
        bot: p.bot,
      }));
    this.onRound(this.results, this.winner);
    this.emit("finish", { winner: this.winner });
  }
  step(dt = TICK) {
    this.time += dt;
    for (const p of this.players.values())
      if (!p.bot) {
        const c = p.queue.shift();
        if (c) {
          p.ack = c.s;
          p.input = c;
        } else if (this.time - p.inputAt > 0.25) p.input = { x: 0, y: 0 };
      }
    if (this.phase === "lobby") return;
    if (this.phase === "countdown") {
      if (this.time >= this.phaseEnds) {
        this.phase = "playing";
        this.started = this.time;
        for (const p of this.players.values()) p.spawnUntil = this.time + 1;
      }
      return;
    }
    if (this.phase === "results") {
      if (this.time >= this.phaseEnds) this.start();
      return;
    }
    const elapsed = this.time - this.started;
    this.radius = Math.max(20, BASE_RADIUS - Math.max(0, elapsed - 75) * 12);
    for (const p of this.players.values())
      if (p.alive) {
        if (p.bot) p.input = this.botInput(p);
        integrate(p, p.input, dt, MAPS[this.mapIndex]);
      }
    const alive = [...this.players.values()].filter((p) => p.alive);
    for (let i = 0; i < alive.length; i++)
      for (let j = i + 1; j < alive.length; j++) {
        const a = alive[i],
          b = alive[j];
        const contact = resolveCircles(
          a,
          b,
          a.spawnUntil <= this.time && b.spawnUntil <= this.time,
        );
        if (contact) {
          a.lastHit = b.id;
          a.lastHitAt = this.time;
          b.lastHit = a.id;
          b.lastHitAt = this.time;
          if (contact.power > 100) this.emit("bump", contact);
        }
      }
    // A second positional pass settles multi-body piles without adding energy.
    for (let i = 0; i < alive.length; i++) {
      for (let j = i + 1; j < alive.length; j++)
        resolveCircles(alive[i], alive[j], false);
      collideWorld(alive[i], MAPS[this.mapIndex]);
    }
    for (const p of alive)
      if (Math.hypot(p.x - CX, p.y - CY) > this.radius) this.eliminate(p);
    const remaining = alive.filter((p) => p.alive);
    if (remaining.length <= 1) this.finish(remaining);
  }
  snapshot() {
    return {
      time: this.time,
      phase: this.phase,
      round: this.round,
      map: this.mapIndex,
      radius: this.radius,
      started: this.started,
      phaseEnds: this.phaseEnds,
      winner: this.winner,
      results: this.results || [],
      events: this.events,
      players: [...this.players.values()].map(
        ({
          queue,
          input,
          aiAt,
          profileId,
          lastHit,
          lastHitAt,
          inputAt,
          ...p
        }) => p,
      ),
    };
  }
}
