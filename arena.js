import { randomBytes } from "node:crypto";
import {
  makeMap,
  move,
  simulate,
  profile,
  POWERS,
  ROUND_SECONDS,
  RADIUS,
  random,
} from "./public/shared.js";
export class Arena {
  constructor({ bots = 6, seed = Date.now() >>> 0 } = {}) {
    this.players = new Map();
    this.botTarget = bots;
    this.round = 0;
    this.events = [];
    this.time = 0;
    this.serial = 0;
    this.rng = random(seed);
    this.newRound();
    this.fillBots();
  }
  id() {
    return randomBytes(5).toString("hex");
  }
  emit(type, data = {}) {
    this.events.push({ id: ++this.serial, time: this.time, type, ...data });
    if (this.events.length > 80) this.events.shift();
  }
  add(data = {}, bot = false) {
    const id = this.id(),
      spot = this.map.spots[Math.floor(this.rng() * this.map.spots.length)];
    const p = {
      id,
      ...profile(data),
      bot,
      x: spot.x,
      y: spot.y,
      fx: 1,
      fy: 0,
      tagged: false,
      power: null,
      dash: 0,
      shield: 0,
      ghost: 0,
      slow: 0,
      immune: 2,
      score: 0,
      survived: 0,
      tags: 0,
      seq: 0,
      input: { x: 0, y: 0 },
      queue: [],
      lastInput: this.time,
      joined: this.time,
    };
    this.players.set(id, p);
    if (![...this.players.values()].some((p) => p.tagged)) this.chooseTagger();
    return p;
  }
  remove(id) {
    const was = this.players.get(id)?.tagged;
    this.players.delete(id);
    if (was) this.chooseTagger();
    this.fillBots();
  }
  fillBots() {
    let humans = [...this.players.values()].filter((p) => !p.bot).length,
      bots = [...this.players.values()].filter((p) => p.bot);
    const need = Math.max(0, this.botTarget - humans);
    while (bots.length > need) {
      const p = bots.pop();
      const tagged = p.tagged;
      this.players.delete(p.id);
      if (tagged) this.chooseTagger();
    }
    const names = ["Miso", "Pebble", "Juno", "Basil", "Clover", "Echo"];
    while (bots.length < need) {
      const n = bots.length;
      bots.push(
        this.add(
          {
            name: names[n % names.length],
            color: [
              "#74c7ff",
              "#ff8fbb",
              "#ffd16d",
              "#ba9cff",
              "#69e4d3",
              "#ff9879",
            ][n % 6],
            cosmetic: ["cap", "sprout", "halo", "classic", "orbit", "crown"][
              n % 6
            ],
          },
          true,
        ),
      );
    }
  }
  chooseTagger() {
    const list = [...this.players.values()];
    for (const p of list) p.tagged = false;
    if (list.length) {
      const p = list[Math.floor(this.rng() * list.length)];
      p.tagged = true;
      p.immune = 2;
    }
  }
  newRound() {
    this.round++;
    this.map = makeMap(Math.floor(this.rng() * 0xffffffff));
    this.remaining = ROUND_SECONDS;
    this.phase = "playing";
    const keys = Object.keys(POWERS);
    for (let i = keys.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [keys[i], keys[j]] = [keys[j], keys[i]];
    }
    this.powers = keys.slice(0, 3);
    this.pickups = [];
    for (let i = 0; i < 16; i++) this.spawnPickup();
    for (const p of this.players.values()) {
      const spot =
        this.map.spots[Math.floor(this.rng() * this.map.spots.length)];
      Object.assign(p, {
        x: spot.x,
        y: spot.y,
        power: null,
        dash: 0,
        shield: 0,
        ghost: 0,
        slow: 0,
        immune: 2,
        survived: 0,
        queue: [],
        input: { x: 0, y: 0 },
      });
    }
    this.chooseTagger();
    this.emit("round", { round: this.round });
  }
  spawnPickup() {
    const spot = this.map.spots[Math.floor(this.rng() * this.map.spots.length)];
    if (this.pickups.some((p) => Math.hypot(p.x - spot.x, p.y - spot.y) < 60))
      return;
    this.pickups.push({
      id: this.id(),
      ...spot,
      type: this.powers[Math.floor(this.rng() * this.powers.length)],
      respawn: 0,
    });
  }
  input(id, m) {
    const p = this.players.get(id);
    if (
      !p ||
      p.bot ||
      !Number.isInteger(m.seq) ||
      m.seq <= p.seq ||
      m.seq > 1e10 ||
      p.queue.length >= 12
    )
      return;
    const last = p.queue.at(-1)?.seq || p.seq;
    if (m.seq <= last) return;
    p.queue.push({
      seq: m.seq,
      x: Number.isFinite(m.x) ? Math.max(-1, Math.min(1, m.x)) : 0,
      y: Number.isFinite(m.y) ? Math.max(-1, Math.min(1, m.y)) : 0,
    });
    p.lastInput = this.time;
  }
  use(id) {
    const p = this.players.get(id);
    if (!p || !p.power || this.phase !== "playing") return;
    const type = p.power;
    p.power = null;
    if (type === "dash") p.dash = 2;
    if (type === "shield") p.shield = 3;
    if (type === "ghost") p.ghost = 1.8;
    if (type === "blink") move(p, p.fx * 240, p.fy * 240, this.map);
    if (type === "pulse" || type === "frost")
      for (const q of this.players.values())
        if (
          q !== p &&
          q.shield <= 0 &&
          Math.hypot(q.x - p.x, q.y - p.y) < 220
        ) {
          if (type === "frost") q.slow = 2.5;
          else {
            const d = Math.hypot(q.x - p.x, q.y - p.y) || 1;
            move(q, ((q.x - p.x) / d) * 190, ((q.y - p.y) / d) * 190, this.map);
            q.slow = 0.35;
          }
        }
    this.emit("power", { player: id, power: type, x: p.x, y: p.y });
  }
  bot(p, dt) {
    const list = [...this.players.values()],
      hunter = list.find((q) => q.tagged);
    let target;
    if (p.tagged)
      target = list
        .filter((q) => q !== p && q.shield <= 0 && q.ghost <= 0)
        .sort(
          (a, b) =>
            Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y),
        )[0];
    else if (hunter && Math.hypot(hunter.x - p.x, hunter.y - p.y) < 420)
      target = { x: p.x + (p.x - hunter.x) * 3, y: p.y + (p.y - hunter.y) * 3 };
    if (!target) {
      if (
        !p.goal ||
        Math.hypot(p.x - p.goal.x, p.y - p.goal.y) < 50 ||
        this.time > (p.goalUntil || 0)
      ) {
        p.goal = this.map.spots[Math.floor(this.rng() * this.map.spots.length)];
        p.goalUntil = this.time + 5;
      }
      target = p.goal;
    }
    if (!target) return;
    const angle = Math.atan2(target.y - p.y, target.x - p.x),
      offsets = [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8, Math.PI];
    let best = -Infinity,
      bx = 0,
      by = 0;
    for (const off of offsets) {
      const a = angle + off,
        test = { x: p.x, y: p.y };
      move(test, Math.cos(a) * 70, Math.sin(a) * 70, this.map);
      const dist = Math.hypot(test.x - p.x, test.y - p.y),
        value = dist - Math.abs(off) * 12;
      if (value > best) {
        best = value;
        bx = Math.cos(a);
        by = Math.sin(a);
      }
    }
    p.input = { x: bx, y: by };
    simulate(p, p.input, dt, this.map);
    if (
      p.power &&
      hunter &&
      Math.hypot(p.x - hunter.x, p.y - hunter.y) < 260 &&
      this.rng() < dt * 0.8
    )
      this.use(p.id);
  }
  tick(dt = 1 / 60) {
    this.time += dt;
    this.remaining -= dt;
    if (this.phase === "results") {
      if (this.remaining <= 0) this.newRound();
      return;
    }
    for (const p of this.players.values()) {
      if (p.bot) this.bot(p, dt);
      else {
        // One fixed-size input per tick: packet floods can never buy extra movement.
        const next = p.queue.shift();
        if (next) {
          p.input = next;
          p.seq = next.seq;
        }
        if (this.time - p.lastInput > 0.2) p.input = { x: 0, y: 0 };
        simulate(p, p.input, dt, this.map);
      }
      if (!p.tagged) {
        p.survived += dt;
        p.score += dt;
      }
      if (!p.power)
        for (const item of this.pickups)
          if (
            item.respawn <= 0 &&
            Math.hypot(p.x - item.x, p.y - item.y) < RADIUS + 17
          ) {
            p.power = item.type;
            item.respawn = 9;
            this.emit("pickup", {
              player: p.id,
              power: item.type,
              x: item.x,
              y: item.y,
            });
            break;
          }
    }
    for (const item of this.pickups)
      if (item.respawn > 0) {
        item.respawn = Math.max(0, item.respawn - dt);
        if (item.respawn === 0)
          item.type = this.powers[Math.floor(this.rng() * this.powers.length)];
      }
    const tagger = [...this.players.values()].find((p) => p.tagged);
    if (tagger && tagger.immune <= 0)
      for (const p of this.players.values())
        if (
          p !== tagger &&
          p.immune <= 0 &&
          p.shield <= 0 &&
          p.ghost <= 0 &&
          Math.hypot(p.x - tagger.x, p.y - tagger.y) < RADIUS * 2 + 3
        ) {
          // A wall between two close bodies still prevents a tag.
          const test = { x: tagger.x, y: tagger.y };
          move(test, p.x - tagger.x, p.y - tagger.y, this.map);
          if (Math.hypot(test.x - p.x, test.y - p.y) > 2) continue;
          tagger.tagged = false;
          tagger.immune = 2;
          p.tagged = true;
          p.immune = 1;
          tagger.tags++;
          tagger.score += 25;
          this.emit("tag", { from: tagger.id, to: p.id, x: p.x, y: p.y });
          break;
        }
    if (this.remaining <= 0) {
      this.phase = "results";
      this.remaining = 7;
      this.winners = [...this.players.values()]
        .sort((a, b) => b.survived - a.survived)
        .slice(0, 3)
        .map((p) => ({
          name: p.name,
          color: p.color,
          time: Math.floor(p.survived),
        }));
      this.emit("results", { winners: this.winners });
    }
  }
  snapshot() {
    return {
      type: "state",
      time: this.time,
      round: this.round,
      remaining: this.remaining,
      phase: this.phase,
      powers: this.powers,
      winners: this.winners || [],
      players: [...this.players.values()].map(
        ({
          id,
          name,
          color,
          cosmetic,
          bot,
          x,
          y,
          fx,
          fy,
          tagged,
          power,
          dash,
          shield,
          ghost,
          slow,
          immune,
          score,
          survived,
          tags,
          seq,
        }) => ({
          id,
          name,
          color,
          cosmetic,
          bot,
          x: Math.round(x * 10) / 10,
          y: Math.round(y * 10) / 10,
          fx,
          fy,
          tagged,
          power,
          dash,
          shield,
          ghost,
          slow,
          immune,
          score: Math.floor(score),
          survived: Math.floor(survived),
          tags,
          seq,
        }),
      ),
      pickups: this.pickups.map((p) => ({
        ...p,
        respawn: Math.ceil(p.respawn),
      })),
      events: this.events.slice(-16),
    };
  }
}
