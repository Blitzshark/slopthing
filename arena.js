import {
  W,
  H,
  R,
  MAPS,
  WEAPONS,
  COLORS,
  clamp,
  cleanInput,
} from "./public/duel-shared.js";
const names = ["Rook", "Juno", "Echo", "Moss"];
export class Arena {
  constructor({ bots = 4, random = Math.random } = {}) {
    this.random = random;
    this.players = new Map();
    this.botCount = bots;
    this.time = 0;
    this.round = 0;
    this.projectiles = [];
    this.events = [];
    this.pickups = [];
    this.serial = 0;
    this.nextRound();
    this.fillBots();
  }
  randWeapon() {
    return Object.keys(WEAPONS)[Math.floor(this.random() * 6)];
  }
  emit(type, data = {}) {
    this.events.push({ id: ++this.serial, type, ...data });
    if (this.events.length > 35) this.events.shift();
  }
  nextRound() {
    this.round++;
    this.mapIndex =
      this.mapIndex === undefined
        ? Math.floor(this.random() * MAPS.length)
        : (this.mapIndex + 1 + Math.floor(this.random() * 3)) % MAPS.length;
    this.map = MAPS[this.mapIndex];
    this.remaining = 150;
    this.phase = "fight";
    this.winner = null;
    this.projectiles = [];
    this.pickups = this.map.platforms
      .slice(0, 4)
      .map((p, i) => ({
        id: i,
        x: p[0] + p[2] / 2,
        y: p[1] - 36,
        weapon: this.randWeapon(),
        ready: 0,
      }));
    for (const p of this.players.values()) {
      p.score = 0;
      this.spawn(p);
    }
    this.emit("round", { map: this.map.name });
  }
  addPlayer(id, name = "Player", color = COLORS[0], bot = false) {
    if (this.players.has(id)) return this.players.get(id);
    const p = {
      id,
      name:
        String(name)
          .replace(/[<>\x00-\x1f]/g, "")
          .slice(0, 18) || "Player",
      color: /^#[\da-f]{6}$/i.test(color)
        ? color
        : COLORS[this.players.size % 6],
      bot,
      score: 0,
      input: cleanInput(),
      lastInput: cleanInput(),
      cooldown: 0,
      dashCd: 0,
      energy: 100,
      dead: 0,
      inv: 1.3,
      weapon: this.randWeapon(),
      face: 1,
      hitBy: null,
      hitAt: 0,
    };
    this.players.set(id, p);
    this.spawn(p);
    return p;
  }
  spawn(p) {
    const s = this.map.spawns[[...this.players.keys()].indexOf(p.id) % 4];
    Object.assign(p, {
      x: s[0],
      y: s[1],
      vx: 0,
      vy: 0,
      hp: 100,
      dead: 0,
      inv: 1.3,
      weapon: this.randWeapon(),
      cooldown: 0.4,
      ground: false,
      jumps: 0,
      hitBy: null,
      energy: 100,
    });
  }
  fillBots() {
    const humans = [...this.players.values()].filter((p) => !p.bot).length;
    const needed = Math.max(0, this.botCount - humans);
    let bots = [...this.players.values()].filter((p) => p.bot);
    while (bots.length > needed) {
      this.players.delete(bots.pop().id);
    }
    while (bots.length < needed) {
      let i = 0;
      while (this.players.has("bot" + i)) i++;
      bots.push(this.addPlayer("bot" + i, names[i % 4], COLORS[i % 6], true));
    }
  }
  join(id, name, color) {
    const bot = [...this.players.values()].find((p) => p.bot);
    if (bot) this.players.delete(bot.id);
    const p = this.addPlayer(id, name, color);
    this.fillBots();
    return p;
  }
  remove(id) {
    this.players.delete(id);
    this.fillBots();
  }
  botInput(p) {
    const targets = [...this.players.values()].filter(
      (q) => q !== p && !q.dead,
    );
    const t = targets.sort(
      (a, b) =>
        Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y),
    )[0];
    if (!t) return cleanInput();
    const dx = t.x - p.x,
      dy = t.y - p.y;
    const ranged = WEAPONS[p.weapon].projectile;
    const supported = this.map.platforms.some(
      (a) =>
        p.x + Math.sign(dx) * 70 > a[0] &&
        p.x + Math.sign(dx) * 70 < a[0] + a[2] &&
        a[1] >= p.y &&
        a[1] < p.y + 100,
    );
    const wantJump =
      p.ground &&
      (dy < -75 || !supported || Math.abs(p.vx) < 35) &&
      Math.sin(this.time * 3 + p.x) > 0.1;
    return cleanInput({
      left: dx < -(ranged ? 280 : 60),
      right: dx > (ranged ? 280 : 60),
      jump: wantJump,
      drop: dy > 140 && Math.abs(dx) < 100,
      attack:
        Math.abs(dx) < (ranged ? 750 : 140) &&
        Math.abs(dy) < (ranged ? 400 : 110) &&
        Math.sin(this.time * 5 + p.x) > 0.05,
      guard: Math.abs(dx) < 150 && Math.sin(this.time * 1.8 + p.x) > 0.8,
      dash: Math.abs(dx) > 300 && p.ground && Math.sin(this.time + p.x) > 0.97,
      swap:
        this.pickups.some(
          (q) => q.ready <= this.time && Math.hypot(q.x - p.x, q.y - p.y) < 65,
        ) && Math.sin(this.time) > 0.5,
      aim: Math.atan2(dy, dx),
    });
  }
  hit(target, owner, damage, kx, ky) {
    if (target.dead || target.inv > 0 || target.id === owner?.id) return;
    const guarding =
      target.input.guard &&
      target.energy > 8 &&
      Math.sign((owner?.x ?? target.x + 1) - target.x) === target.face;
    if (guarding) {
      damage *= 0.18;
      kx *= 0.4;
      ky *= 0.4;
      target.energy = Math.max(0, target.energy - 22);
      this.emit("block", { x: target.x, y: target.y });
    }
    target.hp -= damage;
    target.vx += kx;
    target.vy += ky;
    target.hitBy = owner?.id;
    target.hitAt = this.time;
    target.inv = 0.13;
    this.emit("hit", {
      x: target.x,
      y: target.y,
      damage: Math.round(damage),
      color: target.color,
    });
    if (target.hp <= 0) this.kill(target, owner);
  }
  kill(p, owner) {
    if (p.dead) return;
    p.dead = 2.2;
    this.emit("ko", {
      x: p.x,
      y: p.y,
      color: p.color,
      vx: p.vx,
      vy: p.vy,
      name: p.name,
    });
    if (owner && owner !== p) {
      owner.score++;
      if (owner.score >= 7) this.finish(owner);
    }
    p.hp = 0;
  }
  finish(winner) {
    if (this.phase !== "fight") return;
    this.phase = "results";
    this.resultTime = 6;
    this.winner = winner?.name ?? "Draw";
    this.emit("win", { name: this.winner });
  }
  attack(p) {
    const w = WEAPONS[p.weapon],
      a = p.input.aim;
    p.cooldown = w.cooldown;
    p.attackAt = this.time;
    p.face = Math.cos(a) >= 0 ? 1 : -1;
    this.emit("swing", {
      x: p.x,
      y: p.y,
      angle: a,
      weapon: p.weapon,
      player: p.id,
    });
    if (w.projectile) {
      this.projectiles.push({
        id: ++this.serial,
        owner: p.id,
        x: p.x + Math.cos(a) * 42,
        y: p.y - 8 + Math.sin(a) * 42,
        vx: Math.cos(a) * (p.weapon === "bow" ? 1050 : 790),
        vy: Math.sin(a) * (p.weapon === "bow" ? 1050 : 790),
        weapon: p.weapon,
        life: 2.1,
      });
      return;
    }
    for (const q of this.players.values()) {
      const dx = q.x - p.x,
        dy = q.y - p.y,
        dist = Math.hypot(dx, dy);
      if (
        dist < w.reach + R &&
        Math.cos(Math.atan2(dy, dx) - a) > 0.25 &&
        !this.wallBetween(p, q)
      )
        this.hit(
          q,
          p,
          w.damage,
          Math.cos(a) * w.knock,
          -220 + Math.sin(a) * w.knock * 0.35,
        );
    }
  }
  wallBetween(a, b) {
    return this.map.platforms.some((p) => {
      let near = 0,
        far = 1;
      for (const [start, delta, min, max] of [
        [a.x, b.x - a.x, p[0], p[0] + p[2]],
        [a.y, b.y - a.y, p[1], p[1] + p[3]],
      ]) {
        if (Math.abs(delta) < 1e-8) {
          if (start < min || start > max) return false;
        } else {
          let t0 = (min - start) / delta,
            t1 = (max - start) / delta;
          if (t0 > t1) [t0, t1] = [t1, t0];
          near = Math.max(near, t0);
          far = Math.min(far, t1);
          if (near > far) return false;
        }
      }
      return true;
    });
  }
  step(dt) {
    this.time += dt;
    if (this.phase === "results") {
      this.resultTime -= dt;
      if (this.resultTime <= 0) this.nextRound();
      return;
    }
    this.remaining -= dt;
    if (this.remaining <= 0) {
      const order = [...this.players.values()].sort(
        (a, b) => b.score - a.score,
      );
      this.finish(order[0]?.score === order[1]?.score ? null : order[0]);
      return;
    }
    for (const p of this.players.values()) {
      if (p.dead) {
        p.dead -= dt;
        if (p.dead <= 0) this.spawn(p);
        continue;
      }
      if (p.bot) p.input = this.botInput(p);
      const i = p.input,
        last = p.lastInput;
      p.inv = Math.max(0, p.inv - dt);
      p.cooldown -= dt;
      p.dashCd = Math.max(0, p.dashCd - dt);
      p.energy = clamp(p.energy + (i.guard ? -28 : 22) * dt, 0, 100);
      if (Math.abs(Math.cos(i.aim)) > 0.05)
        p.face = Math.cos(i.aim) > 0 ? 1 : -1;
      const dir = Number(i.right) - Number(i.left),
        speed = i.guard && p.energy > 0 ? 155 : 355;
      p.vx += (dir * speed - p.vx) * (1 - Math.exp(-(p.ground ? 12 : 5) * dt));
      if (i.jump && !last.jump && p.jumps < 2) {
        p.vy = p.jumps === 0 ? -640 : -570;
        p.jumps++;
        p.ground = false;
        this.emit("jump", { x: p.x, y: p.y + R, color: p.color });
      }
      if (i.dash && !last.dash && p.dashCd <= 0 && p.energy >= 25) {
        p.vx = (dir || p.face) * 1050;
        p.vy *= 0.3;
        p.dashCd = 1.4;
        p.energy -= 25;
        this.emit("dash", { x: p.x, y: p.y, color: p.color });
      }
      if (i.drop && !last.drop) {
        p.dropUntil = this.time + 0.25;
        p.y += 6;
        p.ground = false;
      }
      p.vy = Math.min(1150, p.vy + 1500 * dt);
      const oldY = p.y;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.x = clamp(p.x, R, W - R);
      p.ground = false;
      for (const a of this.map.platforms) {
        if (
          p.x + R > a[0] &&
          p.x - R < a[0] + a[2] &&
          oldY + R <= a[1] + 4 &&
          p.y + R >= a[1] &&
          p.vy >= 0 &&
          !(p.dropUntil > this.time)
        ) {
          p.y = a[1] - R;
          p.vy = 0;
          p.ground = true;
          p.jumps = 0;
        }
      }
      if (i.swap && !last.swap) {
        const item = this.pickups.find(
          (q) => q.ready <= this.time && Math.hypot(q.x - p.x, q.y - p.y) < 90,
        );
        if (item) {
          p.weapon = item.weapon;
          item.ready = this.time + 7;
          item.weapon = this.randWeapon();
          p.cooldown = 0.25;
        }
      }
      if (i.attack && p.cooldown <= 0 && !(i.guard && p.energy > 0))
        this.attack(p);
      if (
        p.y > H + 80 ||
        this.map.hazards.some(
          (h) =>
            p.x + R > h[0] &&
            p.x - R < h[0] + h[2] &&
            p.y + R > h[1] &&
            p.y - R < h[1] + h[3],
        )
      )
        this.kill(
          p,
          this.time - p.hitAt < 6 ? this.players.get(p.hitBy) : null,
        );
      p.lastInput = { ...i };
    }
    const bodies = [...this.players.values()].filter((p) => !p.dead);
    for (let i = 0; i < bodies.length; i++)
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i],
          b = bodies[j],
          dx = b.x - a.x,
          dy = b.y - a.y,
          d = Math.hypot(dx, dy);
        if (d < R * 2 && Math.abs(dy) < R * 1.5) {
          const side = dx >= 0 ? 1 : -1,
            push = (R * 2 - Math.abs(dx)) * 0.5;
          a.x -= side * push;
          b.x += side * push;
          a.vx -= side * 35;
          b.vx += side * 35;
        }
      }
    for (const b of this.projectiles) {
      b.life -= dt;
      const old = { x: b.x, y: b.y };
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.weapon === "bow") b.vy += 180 * dt;
      if (this.wallBetween(old, b)) b.life = 0;
      for (const p of this.players.values()) {
        if (b.life <= 0 || p.id === b.owner || p.dead) continue;
        const dx = b.x - old.x,
          dy = b.y - old.y,
          t = clamp(
            ((p.x - old.x) * dx + (p.y - old.y) * dy) /
              (dx * dx + dy * dy || 1),
            0,
            1,
          );
        if (Math.hypot(p.x - old.x - dx * t, p.y - old.y - dy * t) < R + 9) {
          const w = WEAPONS[b.weapon];
          this.hit(
            p,
            this.players.get(b.owner),
            w.damage,
            Math.sign(b.vx) * w.knock,
            -150,
          );
          b.life = 0;
        }
      }
    }
    this.projectiles = this.projectiles.filter(
      (b) => b.life > 0 && b.x > -100 && b.x < W + 100,
    );
  }
  snapshot() {
    return {
      time: this.time,
      round: this.round,
      mapIndex: this.mapIndex,
      phase: this.phase,
      remaining: this.remaining,
      resultTime: this.resultTime,
      winner: this.winner,
      players: [...this.players.values()].map(({ input, lastInput, ...p }) => ({
        ...p,
        aim: input.aim,
        guard: input.guard && p.energy > 0,
      })),
      projectiles: this.projectiles,
      pickups: this.pickups,
      events: this.events,
    };
  }
}
