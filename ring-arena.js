import {
  CX,
  CY,
  BASE_RADIUS,
  PLAYER_RADIUS,
  TICK,
  MAPS,
  COLORS,
  MAX_CHARGES,
  MAX_MINES,
  MINE_RECHARGE,
  MINE_COOLDOWN,
  clamp,
  cleanName,
  cleanColor,
  cleanCommand,
  randomSource,
  obstructs,
  integrate,
} from "./public/ring-shared.js";
export class RingArena {
  constructor({
    slots = 20,
    botFill = true,
    seed = (Math.random() * 2 ** 31) | 0,
    onRound = () => {},
  } = {}) {
    this.slots = clamp(Math.floor(slots) || 20, 2, 20);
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
    this.mines = [];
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
      class: "bomber",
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
      hx: 0,
      hy: -1,
      alive: true,
      charges: MAX_CHARGES,
      recharge: 0,
      mineCd: 0,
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
          "hx",
          "hy",
          "alive",
          "charges",
          "recharge",
          "mineCd",
          "eliminatedAt",
        ])
          p[k] = inherited[k];
        p.spawnUntil = this.time + 0.8;
        for (const mine of this.mines)
          if (mine.owner === bot.id) mine.owner = id;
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
        "hx",
        "hy",
        "alive",
        "charges",
        "recharge",
        "mineCd",
        "eliminatedAt",
      ])
        bot[k] = p[k];
      for (const mine of this.mines) if (mine.owner === id) mine.owner = bot.id;
    } else this.mines = this.mines.filter((m) => m.owner !== id);
    this.fillBots();
  }
  configure({ slots = this.slots, botFill = this.botFill } = {}) {
    if (this.phase !== "lobby") return false;
    const size = clamp(Math.floor(slots) || 20, 2, 20);
    if ([...this.players.values()].filter((p) => !p.bot).length > size)
      return false;
    this.slots = size;
    this.botFill = botFill !== false;
    this.fillBots();
    return true;
  }
  lobby() {
    this.phase = "lobby";
    this.mines = [];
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
    this.mines = [];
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
  placeMine(p, seq = 0) {
    if (
      !p?.alive ||
      this.phase !== "playing" ||
      p.charges < 1 ||
      p.mineCd > this.time
    )
      return false;
    const owned = this.mines.filter((m) => m.owner === p.id);
    if (owned.length >= MAX_MINES)
      this.mines = this.mines.filter((m) => m.id !== owned[0].id);
    p.charges--;
    p.mineCd = this.time + MINE_COOLDOWN;
    const m = {
      id: "mine-" + ++this.serial,
      owner: p.id,
      x: p.x,
      y: p.y,
      armedAt: this.time + 0.65,
      until: this.time + 22,
      seq,
    };
    this.mines.push(m);
    this.emit("plant", { x: m.x, y: m.y, owner: p.id });
    return true;
  }
  impulse(p, x, y, power, owner) {
    p.kx += x * power;
    p.ky += y * power;
    const speed = Math.hypot(p.kx, p.ky);
    if (speed > 1550) {
      p.kx *= 1550 / speed;
      p.ky *= 1550 / speed;
    }
    p.impact++;
    if (owner && owner !== p.id) {
      p.lastHit = owner;
      p.lastHitAt = this.time;
    }
  }
  explode(m, trigger) {
    const victims = [];
    for (const p of this.players.values())
      if (
        p.alive &&
        p.id !== m.owner &&
        p.spawnUntil <= this.time &&
        Math.hypot(p.x - m.x, p.y - m.y) < 150
      ) {
        let x = p.mx + p.kx,
          y = p.my + p.ky,
          d = Math.hypot(x, y);
        if (d < 25) {
          x = p.hx;
          y = p.hy;
          d = Math.hypot(x, y);
        }
        if (d < 0.1) {
          x = p.x - m.x;
          y = p.y - m.y;
          d = Math.hypot(x, y) || 1;
        }
        const power = p === trigger ? 1120 : 800;
        this.impulse(p, x / d, y / d, power, m.owner);
        victims.push({ id: p.id, x: p.x, y: p.y, dx: x / d, dy: y / d });
      }
    this.emit("blast", { x: m.x, y: m.y, owner: m.owner, victims });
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
    if (d < 180) {
      const side = Number(p.id.replace(/\D/g, "")) % 2 ? 1 : -1;
      x = x * 0.25 - (dy / d) * side * 0.85;
      y = y * 0.25 + (dx / d) * side * 0.85;
    }
    const edge = Math.hypot(p.x - CX, p.y - CY);
    if (edge > this.radius - 190) {
      const urgency = clamp((edge - this.radius + 190) / 90, 0, 3);
      x += ((CX - p.x) / edge) * urgency;
      y += ((CY - p.y) / edge) * urgency;
    }
    for (const mine of this.mines)
      if (mine.owner !== p.id) {
        const dx = p.x + p.mx * 0.3 - mine.x,
          dy = p.y + p.my * 0.3 - mine.y,
          dist = Math.hypot(dx, dy) || 1;
        if (dist < 185) {
          const force = (185 - dist) / 65;
          x += (dx / dist) * force;
          y += (dy / dist) * force;
        }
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
    if (
      d < 210 &&
      p.charges > 0 &&
      this.random() < 0.7 &&
      !this.mines.some(
        (m) => m.owner === p.id && Math.hypot(m.x - p.x, m.y - p.y) < 95,
      )
    )
      this.placeMine(p);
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
        p.newMine = c?.m === true;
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
        p.recharge += dt;
        if (p.charges >= MAX_CHARGES) p.recharge = 0;
        else if (p.recharge >= MINE_RECHARGE) {
          p.charges++;
          p.recharge = 0;
        }
        if (p.bot) p.input = this.botInput(p);
        else if (p.newMine) this.placeMine(p, p.ack);
        integrate(p, p.input, dt, MAPS[this.mapIndex]);
      }
    const alive = [...this.players.values()].filter((p) => p.alive);
    for (let i = 0; i < alive.length; i++)
      for (let j = i + 1; j < alive.length; j++) {
        const a = alive[i],
          b = alive[j];
        let dx = b.x - a.x,
          dy = b.y - a.y,
          d = Math.hypot(dx, dy);
        if (d >= PLAYER_RADIUS * 2) continue;
        if (d < 0.001) {
          dx = 1;
          dy = 0;
          d = 1;
        }
        const nx = dx / d,
          ny = dy / d,
          depth = (PLAYER_RADIUS * 2 - d) / 2 + 0.01;
        a.x -= nx * depth;
        a.y -= ny * depth;
        b.x += nx * depth;
        b.y += ny * depth;
        const closing =
          (a.mx + a.kx - b.mx - b.kx) * nx + (a.my + a.ky - b.my - b.ky) * ny;
        if (
          closing > 35 &&
          a.spawnUntil <= this.time &&
          b.spawnUntil <= this.time
        ) {
          const power = clamp(closing * 0.65 + 80, 80, 490);
          this.impulse(a, -nx, -ny, power, b.id);
          this.impulse(b, nx, ny, power, a.id);
          if (power > 190)
            this.emit("bump", { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
        }
      }
    const exploded = new Set();
    for (const mine of this.mines)
      if (mine.armedAt <= this.time && mine.until > this.time) {
        const trigger = alive.find(
          (p) =>
            p.id !== mine.owner &&
            p.spawnUntil <= this.time &&
            Math.hypot(p.x - mine.x, p.y - mine.y) < PLAYER_RADIUS + 18,
        );
        if (trigger) {
          exploded.add(mine.id);
          this.explode(mine, trigger);
        }
      }
    this.mines = this.mines.filter(
      (m) => !exploded.has(m.id) && m.until > this.time,
    );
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
      mines: this.mines,
      events: this.events,
      players: [...this.players.values()].map(
        ({
          queue,
          input,
          aiAt,
          newMine,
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
