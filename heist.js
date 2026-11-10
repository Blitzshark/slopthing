import {
  MAPS,
  W,
  H,
  R,
  TICK,
  ROUND,
  COLORS,
  clamp,
  cleanName,
  command,
  move,
  dist,
  load,
  value,
  blocked,
  collide,
  clearLine,
  laserActive,
  Navigator,
} from "./public/shared.js";
export class Heist {
  constructor({ slots = 4, bots = true, seed = 1 } = {}) {
    this.slots = clamp(Math.floor(slots) || 4, 2, 6);
    this.bots = bots;
    this.seed = seed >>> 0;
    this.time = 0;
    this.round = 0;
    this.phase = "lobby";
    this.players = new Map();
    this.events = [];
    this.serial = 0;
    this.map = seed % MAPS.length;
    this.setup();
    this.fill();
  }
  random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }
  emit(type, data = {}) {
    this.events.push({ id: ++this.serial, type, t: this.time, ...data });
    if (this.events.length > 60) this.events.shift();
  }
  setup() {
    this.nav = new Navigator(MAPS[this.map]);
    this.loot = [];
    this.guards = [];
    this.vault = { open: false, progress: 0 };
    this.alarm = false;
    this.replenishAt = this.time + 12;
    for (let i = 0; i < 3; i++) this.addGuard(i);
    for (const p of MAPS[this.map].caches)
      for (let j = 0; j < 5; j++)
        this.drop(
          p.x + (this.random() - 0.5) * 105,
          p.y + (this.random() - 0.5) * 85,
          j === 0 ? "gem" : "cash",
        );
  }
  addGuard(i) {
    const p = MAPS[this.map].patrol[i % 3];
    this.guards.push({
      id: "g" + i,
      x: p.x + (i > 2 ? 45 : 0),
      y: p.y,
      home: i % 3,
      angle: Math.PI / 2,
      target: null,
      interest: 0,
      stunUntil: 0,
      vx: 0,
      vy: 0,
      route: [],
      routeAt: 0,
    });
  }
  spawn(p, i) {
    const s = MAPS[this.map].spawn;
    Object.assign(p, {
      x: s.x + (i % 3) * 52,
      y: s.y - Math.floor(i / 3) * 50,
      vx: 0,
      vy: 0,
      kx: 0,
      ky: 0,
      fx: 0,
      fy: -1,
      dx: 0,
      dy: -1,
      dashUntil: 0,
      dashReady: 0,
      stunUntil: 0,
      protectedUntil: 0,
      bag: [],
      banked: 0,
      bankProgress: 0,
      interact: 0,
      ack: p.ack || 0,
      input: { x: 0, y: 0 },
      queue: [],
      inputAt: this.time,
      aiAt: 0,
      route: [],
      routeAt: 0,
    });
  }
  add(id, name, color, bot = false) {
    const p = {
      id,
      name: cleanName(name) || "Thief",
      color: /^#[a-f0-9]{6}$/i.test(color || "")
        ? color
        : COLORS[this.players.size % 6],
      bot,
    };
    this.spawn(p, this.players.size);
    this.players.set(id, p);
    return p;
  }
  fill() {
    const bots = [...this.players.values()].filter((p) => p.bot),
      need = this.bots ? this.slots - (this.players.size - bots.length) : 0;
    while (bots.length > need) this.players.delete(bots.pop().id);
    while (bots.length < need) {
      let i = 1;
      while (this.players.has("bot" + i)) i++;
      bots.push(
        this.add(
          "bot" + i,
          ["Vesper", "Clover", "Knox", "Marlow", "Juno", "Finch"][i - 1],
          COLORS[i % 6],
          true,
        ),
      );
    }
  }
  join(id, name, color) {
    const b = [...this.players.values()].find((p) => p.bot);
    if (!b && this.players.size >= this.slots) return null;
    if (b) this.players.delete(b.id);
    const p = this.add(id, name, color);
    if (b && this.phase !== "lobby")
      for (const k of [
        "x",
        "y",
        "vx",
        "vy",
        "kx",
        "ky",
        "bag",
        "banked",
        "dashUntil",
        "dashReady",
        "stunUntil",
        "protectedUntil",
        "fx",
        "fy",
        "dx",
        "dy",
      ])
        p[k] = b[k];
    this.fill();
    return p;
  }
  leave(id) {
    const p = this.players.get(id);
    if (!p) return;
    this.players.delete(id);
    if (this.bots) {
      let i = 1;
      while (this.players.has("bot" + i)) i++;
      const b = this.add(
        "bot" + i,
        ["Vesper", "Clover", "Knox", "Marlow", "Juno", "Finch"][i - 1],
        p.color,
        true,
      );
      for (const k of [
        "x",
        "y",
        "vx",
        "vy",
        "kx",
        "ky",
        "bag",
        "banked",
        "dashUntil",
        "dashReady",
        "stunUntil",
        "protectedUntil",
      ])
        b[k] = p[k];
    }
    this.fill();
  }
  start() {
    if (!["lobby", "results"].includes(this.phase)) return false;
    this.round++;
    this.map =
      (this.map + 1 + Math.floor(this.random() * (MAPS.length - 1))) %
      MAPS.length;
    this.setup();
    for (const [i, p] of [...this.players.values()].entries()) this.spawn(p, i);
    this.phase = "countdown";
    this.ends = this.time + 2.5;
    this.started = null;
    this.results = [];
    this.events = [];
    return true;
  }
  lobby() {
    this.phase = "lobby";
    this.setup();
    for (const [i, p] of [...this.players.values()].entries()) this.spawn(p, i);
  }
  queue(id, batch) {
    const p = this.players.get(id);
    if (!p || p.bot || !Array.isArray(batch)) return;
    for (const raw of batch.slice(0, 16)) {
      const c = command(raw);
      if (
        c &&
        c.s > p.ack &&
        c.s <= p.ack + 240 &&
        !p.queue.some((q) => q.s === c.s)
      )
        p.queue.push(c);
    }
    p.queue.sort((a, b) => a.s - b.s);
    if (p.queue.length > 16) p.queue.splice(0, p.queue.length - 16);
    if (p.queue.length) p.inputAt = this.time;
  }
  drop(x, y, kind = "cash", item = null, lock = null) {
    const v = item || {
      kind,
      value: kind === "crown" ? 2500 : kind === "gem" ? 450 : 100,
      weight: kind === "crown" ? 4 : kind === "gem" ? 2 : 1,
    };
    const p = {
      id: "l" + ++this.serial,
      x,
      y,
      ...v,
      born: this.time,
      lock,
      lockUntil: this.time + (lock ? 1 : 0.2),
    };
    collide(p, MAPS[this.map], 10);
    if (!blocked(p.x, p.y, MAPS[this.map], 11) && this.loot.length < 100)
      this.loot.push(p);
  }
  hit(p, source, kind) {
    if (p.protectedUntil > this.time || p.stunUntil > this.time) return false;
    const n = dist(p, source) || 1;
    p.kx = ((p.x - source.x) / n) * 390;
    p.ky = ((p.y - source.y) / n) * 390;
    p.stunUntil = this.time + 0.65;
    p.protectedUntil = this.time + 1.8;
    p.dashUntil = 0;
    const lost = p.bag.splice(0, Math.max(1, Math.ceil(p.bag.length * 0.5)));
    for (let i = 0; i < lost.length; i++) {
      const a = this.random() * Math.PI * 2;
      this.drop(
        p.x + Math.cos(a) * (45 + this.random() * 60),
        p.y + Math.sin(a) * (45 + this.random() * 60),
        lost[i].kind,
        lost[i],
        p.id,
      );
    }
    this.emit("hit", {
      x: p.x,
      y: p.y,
      player: p.id,
      source: source.id,
      kind,
      lost: lost.reduce((n, v) => n + v.value, 0),
    });
    return true;
  }
  steer(actor, target, speed) {
    if (actor.routeAt <= this.time || !actor.route?.length) {
      actor.route = this.nav.route(actor, target);
      actor.routeAt = this.time + 0.4;
    }
    while (actor.route.length > 1 && dist(actor, actor.route[0]) < 32)
      actor.route.shift();
    const q = actor.route[0] || target,
      dx = q.x - actor.x,
      dy = q.y - actor.y,
      n = Math.hypot(dx, dy) || 1;
    return { x: (dx / n) * speed, y: (dy / n) * speed };
  }
  bot(p) {
    if (p.aiAt > this.time) return { ...p.input, d: false };
    p.aiAt = this.time + 0.16 + this.random() * 0.08;
    const map = MAPS[this.map],
      elapsed = this.time - this.started,
      bag = value(p);
    let target = null,
      interact = false;
    if (bag && (load(p) >= 7 || bag >= 900 || elapsed > ROUND - 18)) {
      target = map.van;
      interact = dist(p, target) < 68;
    } else if (
      !this.vault.open &&
      elapsed > 23 &&
      Number(p.id.slice(3)) % 3 === 1
    ) {
      target = map.vault;
      interact = dist(p, target) < 72;
    } else {
      let best = Infinity;
      for (const l of this.loot) {
        if (load(p) + l.weight > 12) continue;
        const risk = this.guards.some(
            (g) => g.stunUntil <= this.time && dist(g, l) < 100,
          )
            ? 150
            : 0,
          cost =
            dist(p, l) +
            risk -
            (l.kind === "crown" ? 600 : l.kind === "gem" ? 80 : 0);
        if (cost < best) {
          best = cost;
          target = l;
        }
      }
      if (!target) {
        target = bag
          ? map.van
          : map.caches[Number(p.id.slice(3)) % map.caches.length];
        interact = bag > 0 && dist(p, map.van) < 68;
      }
    }
    if (!target) return { x: 0, y: 0 };
    if (interact) return { x: 0, y: 0, e: true, d: false };
    const v = this.steer(p, target, 1);
    let x = v.x,
      y = v.y;
    const guard = this.guards.find(
      (g) =>
        g.stunUntil <= this.time && dist(g, p) < 125 && clearLine(g, p, map),
    );
    if (guard && dist(p, map.van) > 140) {
      const dx = p.x - guard.x,
        dy = p.y - guard.y,
        n = Math.hypot(dx, dy) || 1;
      x += (dx / n) * 0.7;
      y += (dy / n) * 0.7;
    }
    const n = Math.hypot(x, y) || 1;
    return {
      x: x / n,
      y: y / n,
      e: false,
      d:
        p.dashReady <= this.time &&
        (!!guard || dist(p, target) > 220) &&
        this.random() < 0.55,
    };
  }
  tickGuard(g, dt) {
    if (g.stunUntil > this.time) return;
    const map = MAPS[this.map];
    let target = this.players.get(g.target);
    if (!target || g.interest < this.time) {
      target = null;
      let best = Infinity;
      for (const p of this.players.values()) {
        const d = dist(g, p),
          angle = Math.atan2(p.y - g.y, p.x - g.x),
          delta = Math.atan2(
            Math.sin(angle - g.angle),
            Math.cos(angle - g.angle),
          );
        if (
          (d < 70 || (d < (this.alarm ? 310 : 245) && Math.abs(delta) < 0.8)) &&
          clearLine(g, p, map)
        ) {
          const priority = d - value(p) * 0.025;
          if (priority < best) {
            target = p;
            best = priority;
          }
        }
      }
      g.target = target?.id || null;
      g.interest = this.time + 2.8;
      g.routeAt = 0;
    }
    const home =
        map.patrol[(g.home + Math.floor((this.time + g.home * 7) / 9)) % 3],
      goal = target || home;
    if (!target && dist(g, goal) < 30) {
      g.angle += dt * 0.5;
      return;
    }
    const v = this.steer(g, goal, target ? (this.alarm ? 215 : 195) : 115);
    g.vx = v.x;
    g.vy = v.y;
    g.x += v.x * dt;
    g.y += v.y * dt;
    collide(g, map);
    g.angle = Math.atan2(v.y, v.x);
    for (const p of this.players.values())
      if (dist(g, p) < 35) {
        if (p.dashUntil > this.time) {
          g.stunUntil = this.time + 1.8;
          g.target = null;
          this.emit("guard", { x: g.x, y: g.y });
        } else this.hit(p, g, "guard");
      }
  }
  step(dt = TICK) {
    this.time += dt;
    for (const p of this.players.values())
      if (!p.bot) {
        const c = p.queue.shift();
        p.newDash = c?.d === true;
        if (c) {
          p.ack = c.s;
          p.input = c;
        } else if (this.time - p.inputAt > 0.23) p.input = { x: 0, y: 0 };
      }
    if (this.phase === "lobby") return;
    if (this.phase === "countdown") {
      if (this.time >= this.ends) {
        this.phase = "playing";
        this.started = this.time;
        this.ends = this.time + ROUND;
      }
      return;
    }
    if (this.phase === "results") {
      if (this.time >= this.ends) this.start();
      return;
    }
    const map = MAPS[this.map],
      elapsed = this.time - this.started;
    for (const p of this.players.values()) {
      if (p.bot) p.input = this.bot(p);
      const c = { ...p.input, d: p.bot ? p.input.d : p.newDash };
      move(p, c, dt, map, this.time);
      p.interact = 0;
      if (p.stunUntil <= this.time && p.input.e) {
        if (dist(p, map.van) < 74 && p.bag.length) {
          p.bankProgress += dt;
          p.interact = 1;
          if (p.bankProgress >= 0.4) {
            const amount = value(p);
            p.banked += amount;
            p.bag = [];
            p.bankProgress = 0;
            this.emit("bank", { x: p.x, y: p.y, player: p.id, amount });
          }
        } else if (
          !this.vault.open &&
          elapsed > 20 &&
          dist(p, map.vault) < 78
        ) {
          p.interact = 2;
          this.vault.progress += dt;
          if (this.vault.progress >= 1.4) {
            this.vault.open = true;
            this.drop(map.vault.x, map.vault.y + 60, "crown");
            this.emit("vault", { x: map.vault.x, y: map.vault.y });
          }
        } else p.bankProgress = 0;
      } else p.bankProgress = 0;
      for (const q of this.players.values())
        if (p !== q && p.dashUntil > this.time && dist(p, q) < 35)
          this.hit(q, p, "dash");
      for (let i = 0; i < map.lasers.length; i++)
        if (laserActive(i, elapsed, this.alarm)) {
          const l = map.lasers[i];
          if (
            Math.abs(p.x - l.x) < l.w / 2 + R &&
            Math.abs(p.y - l.y) < l.h / 2 + R
          )
            this.hit(p, { x: l.x, y: l.y, id: "laser" }, "laser");
        }
      if (p.stunUntil > this.time) continue;
      for (let i = this.loot.length - 1; i >= 0; i--) {
        const l = this.loot[i];
        if (
          l.born + 0.15 > this.time ||
          (l.lock === p.id && l.lockUntil > this.time) ||
          load(p) + l.weight > 12 ||
          dist(p, l) > 29
        )
          continue;
        p.bag.push({ kind: l.kind, value: l.value, weight: l.weight });
        this.loot.splice(i, 1);
        this.emit("pickup", {
          x: l.x,
          y: l.y,
          player: p.id,
          kind: l.kind,
          value: l.value,
        });
        if (l.kind === "crown" && !this.alarm) {
          this.alarm = true;
          this.addGuard(3);
          this.addGuard(4);
          this.emit("alarm");
        }
      }
    }
    for (const g of this.guards) this.tickGuard(g, dt);
    if (this.replenishAt < this.time) {
      this.replenishAt = this.time + 10;
      if (this.loot.length < 28)
        for (const p of map.caches)
          for (let i = 0; i < 2; i++)
            this.drop(
              p.x + (this.random() - 0.5) * 95,
              p.y + (this.random() - 0.5) * 75,
              i === 0 && this.random() < 0.3 ? "gem" : "cash",
            );
    }
    if (this.time >= this.ends) {
      this.phase = "results";
      this.ends = this.time + 9;
      this.results = [...this.players.values()]
        .sort((a, b) => b.banked - a.banked)
        .map((p) => ({
          id: p.id,
          name: p.name,
          color: p.color,
          banked: p.banked,
          unbanked: value(p),
          bot: p.bot,
        }));
      this.emit("finish");
    }
  }
  snapshot() {
    return {
      time: this.time,
      round: this.round,
      phase: this.phase,
      started: this.started,
      ends: this.ends,
      map: this.map,
      alarm: this.alarm,
      vault: this.vault,
      results: this.results || [],
      loot: this.loot,
      events: this.events,
      players: [...this.players.values()].map(
        ({ queue, input, newDash, aiAt, route, routeAt, inputAt, ...p }) => ({
          ...p,
          mx: input.x,
          my: input.y,
        }),
      ),
      guards: this.guards.map(({ route, routeAt, interest, ...g }) => g),
    };
  }
}
