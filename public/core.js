(function (root) {
  "use strict";
  const W = 1440,
    H = 980,
    R = 18,
    DT = 1 / 60,
    clamp = (n, a, b) => Math.max(a, Math.min(b, n)),
    distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const box = (x, y, w, h, kind = "table") => ({ x, y, w, h, kind });
  const MAPS = [
    {
      name: "NORTH DEPOT",
      floor: "#283d45",
      tile: "#304750",
      accent: "#8bd4cf",
      props: [
        box(330, 285, 180, 54),
        box(1110, 285, 180, 54),
        box(450, 615, 52, 180, "wall"),
        box(990, 615, 52, 180, "wall"),
        box(720, 355, 68, 68, "plant"),
        box(235, 735, 150, 58, "sofa"),
        box(1205, 735, 150, 58, "sofa"),
      ],
    },
    {
      name: "FOUNDRY COURT",
      floor: "#3a353a",
      tile: "#453d42",
      accent: "#eeb083",
      props: [
        box(380, 295, 180, 60),
        box(1060, 685, 180, 60),
        box(1060, 295, 150, 60),
        box(380, 685, 150, 60),
        box(720, 255, 58, 90, "wall"),
        box(720, 725, 58, 90, "wall"),
        box(230, 490, 60, 60, "plant"),
        box(1210, 490, 60, 60, "plant"),
      ],
    },
    {
      name: "THE CONSERVATORY",
      floor: "#293f39",
      tile: "#304b42",
      accent: "#acd3a0",
      props: [
        box(375, 300, 100, 65, "plant"),
        box(1065, 300, 100, 65, "plant"),
        box(375, 680, 100, 65, "plant"),
        box(1065, 680, 100, 65, "plant"),
        box(720, 265, 190, 55, "sofa"),
        box(720, 715, 190, 55, "sofa"),
      ],
    },
  ];
  const UPGRADES = [
    {
      id: "damage",
      name: "Heavy rounds",
      text: "+22% weapon damage.",
      max: 6,
      kind: "WEAPON",
      color: "#f1ba79",
    },
    {
      id: "rate",
      name: "Quick trigger",
      text: "Fire 18% faster.",
      max: 5,
      kind: "WEAPON",
      color: "#f1ba79",
    },
    {
      id: "pierce",
      name: "Piercing shot",
      text: "Bullets pass through one more enemy.",
      max: 3,
      kind: "WEAPON",
      color: "#f1ba79",
    },
    {
      id: "speed",
      name: "Light feet",
      text: "+9% movement speed.",
      max: 4,
      kind: "MOBILITY",
      color: "#92d5d1",
    },
    {
      id: "health",
      name: "Field armor",
      text: "+25 maximum health. Heal 35.",
      max: 5,
      kind: "SURVIVAL",
      color: "#aacd92",
    },
    {
      id: "regen",
      name: "Recovery kit",
      text: "Recover 1 health per second after avoiding damage.",
      max: 4,
      kind: "SURVIVAL",
      color: "#aacd92",
    },
    {
      id: "magnet",
      name: "Salvage magnet",
      text: "Pull in salvage from much farther away.",
      max: 3,
      kind: "SUPPORT",
      color: "#c2aced",
    },
    {
      id: "dash",
      name: "Second wind",
      text: "Dash recharges 20% faster.",
      max: 4,
      kind: "MOBILITY",
      color: "#92d5d1",
    },
    {
      id: "shield",
      name: "Pulse shield",
      text: "Block a hit. Recharges every 8 seconds.",
      max: 3,
      kind: "SURVIVAL",
      color: "#aacd92",
    },
    {
      id: "drone",
      name: "Companion drone",
      text: "An orbiting drone shoots nearby enemies.",
      max: 3,
      kind: "SUPPORT",
      color: "#c2aced",
    },
    {
      id: "chain",
      name: "Arc rounds",
      text: "Shots chain to another nearby enemy.",
      max: 2,
      kind: "WEAPON",
      color: "#c2aced",
    },
    {
      id: "blast",
      name: "Impact charge",
      text: "Shots burst on impact for area damage.",
      max: 2,
      kind: "WEAPON",
      color: "#f1ba79",
    },
    {
      id: "repair",
      name: "Field supplies",
      text: "Heal 30 and gain 5 salvage.",
      max: 99999,
      kind: "SUPPLY",
      color: "#aacd92",
    },
  ];
  function collide(p, map, r = R) {
    p.x = clamp(p.x, 48 + r, W - 48 - r);
    p.y = clamp(p.y, 64 + r, H - 48 - r);
    for (let pass = 0; pass < 2; pass++)
      for (const o of map.props) {
        const x = clamp(p.x, o.x - o.w / 2, o.x + o.w / 2),
          y = clamp(p.y, o.y - o.h / 2, o.y + o.h / 2),
          dx = p.x - x,
          dy = p.y - y,
          d = Math.hypot(dx, dy);
        if (d >= r) continue;
        if (d > 0.001) {
          p.x += (dx / d) * (r - d + 0.01);
          p.y += (dy / d) * (r - d + 0.01);
        } else {
          const ex = o.w / 2 - Math.abs(p.x - o.x),
            ey = o.h / 2 - Math.abs(p.y - o.y);
          if (ex < ey) p.x += (p.x < o.x ? -1 : 1) * (ex + r + 0.01);
          else p.y += (p.y < o.y ? -1 : 1) * (ey + r + 0.01);
        }
      }
  }
  function blocked(x, y, map, r = R) {
    return (
      x < 48 + r ||
      x > W - 48 - r ||
      y < 64 + r ||
      y > H - 48 - r ||
      map.props.some(
        (o) =>
          Math.abs(x - o.x) < o.w / 2 + r && Math.abs(y - o.y) < o.h / 2 + r,
      )
    );
  }
  function segmentBox(a, b, o, pad = 0) {
    let lo = 0,
      hi = 1;
    for (const [v, d, min, max] of [
      [a.x, b.x - a.x, o.x - o.w / 2 - pad, o.x + o.w / 2 + pad],
      [a.y, b.y - a.y, o.y - o.h / 2 - pad, o.y + o.h / 2 + pad],
    ]) {
      if (Math.abs(d) < 1e-9) {
        if (v < min || v > max) return null;
      } else {
        let t1 = (min - v) / d,
          t2 = (max - v) / d;
        if (t1 > t2) [t1, t2] = [t2, t1];
        lo = Math.max(lo, t1);
        hi = Math.min(hi, t2);
        if (hi < lo) return null;
      }
    }
    return lo;
  }
  function lineClear(a, b, map, pad = 0) {
    return !map.props.some((o) => segmentBox(a, b, o, pad) !== null);
  }
  function segmentCircle(a, b, p, r) {
    const dx = b.x - a.x,
      dy = b.y - a.y,
      ox = a.x - p.x,
      oy = a.y - p.y,
      A = dx * dx + dy * dy,
      C = ox * ox + oy * oy - r * r;
    if (C <= 0) return 0;
    if (A < 1e-12) return null;
    const B = 2 * (ox * dx + oy * dy),
      disc = B * B - 4 * A * C;
    if (disc < 0) return null;
    const t = (-B - Math.sqrt(disc)) / (2 * A);
    return t >= 0 && t <= 1 ? t : null;
  }
  class Navigation {
    constructor(map) {
      this.map = map;
      this.cols = Math.ceil(W / 52);
      this.rows = Math.ceil(H / 52);
      this.nodes = Array.from({ length: this.cols * this.rows }, (_, i) => ({
        x: ((i % this.cols) + 0.5) * 52,
        y: (Math.floor(i / this.cols) + 0.5) * 52,
      }));
      this.open = this.nodes.map((p) => !blocked(p.x, p.y, map, 24));
    }
    nearest(p) {
      let best = -1,
        dd = Infinity;
      for (let i = 0; i < this.nodes.length; i++)
        if (this.open[i]) {
          const d = distance(this.nodes[i], p);
          if (d < dd) {
            dd = d;
            best = i;
          }
        }
      return best;
    }
    path(a, b) {
      if (lineClear(a, b, this.map, 23)) return [b];
      const start = this.nearest(a),
        end = this.nearest(b);
      if (start < 0 || end < 0) return [];
      const queue = new Set([start]),
        prev = new Map(),
        cost = new Map([[start, 0]]),
        score = new Map([[start, distance(a, b)]]);
      let count = 0;
      while (queue.size && count++ < this.nodes.length) {
        let cur = -1,
          best = Infinity;
        for (const i of queue)
          if (score.get(i) < best) {
            best = score.get(i);
            cur = i;
          }
        if (cur === end) {
          const path = [b];
          while (cur !== start) {
            path.unshift(this.nodes[cur]);
            cur = prev.get(cur);
          }
          return path;
        }
        queue.delete(cur);
        const x = cur % this.cols,
          y = Math.floor(cur / this.cols);
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const xx = x + dx,
            yy = y + dy,
            n = yy * this.cols + xx;
          if (
            xx < 0 ||
            xx >= this.cols ||
            yy < 0 ||
            yy >= this.rows ||
            !this.open[n]
          )
            continue;
          const next = cost.get(cur) + 52;
          if (next < (cost.get(n) ?? Infinity)) {
            cost.set(n, next);
            score.set(n, next + distance(this.nodes[n], this.nodes[end]));
            prev.set(n, cur);
            queue.add(n);
          }
        }
      }
      return [];
    }
  }
  function hero(id) {
    return {
      id,
      name: id === 0 ? "PLAYER 1" : "PLAYER 2",
      color: id === 0 ? "#8ed9e2" : "#f1c17c",
      sprite: id === 0 ? "thief1" : "thief3",
      x: W / 2 + (id ? 42 : -42),
      y: H / 2 + 65,
      px: W / 2 + (id ? 42 : -42),
      py: H / 2 + 65,
      vx: 0,
      vy: 0,
      kx: 0,
      ky: 0,
      fx: 0,
      fy: -1,
      angle: -Math.PI / 2,
      hp: 100,
      maxHp: 100,
      down: false,
      revive: 0,
      invuln: 0,
      lastHurt: -99,
      dashUntil: 0,
      dashReady: 0,
      dx: 0,
      dy: -1,
      fireAt: 0,
      droneAt: 0,
      shieldAt: 0,
      kills: 0,
      levels: {},
      ready: false,
      cards: [],
      rerolled: false,
    };
  }
  class Game {
    constructor({
      count = 2,
      difficulty = "standard",
      seed = Date.now(),
    } = {}) {
      this.count = count === 1 ? 1 : 2;
      this.difficulty = ["relaxed", "standard", "veteran"].includes(difficulty)
        ? difficulty
        : "standard";
      this.seed = seed >>> 0;
      this.time = 0;
      this.totalTime = 0;
      this.wave = 0;
      this.map = 0;
      this.phase = "playing";
      this.players = Array.from({ length: this.count }, (_, i) => hero(i));
      this.enemies = [];
      this.bullets = [];
      this.pickups = [];
      this.portals = [];
      this.events = [];
      this.serial = 0;
      this.gems = 0;
      this.kills = 0;
      this.bestCombo = 0;
      this.spawnRemaining = 0;
      this.startWave();
    }
    random() {
      this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
      return this.seed / 4294967296;
    }
    emit(type, data = {}) {
      this.events.push({ id: ++this.serial, type, t: this.time, ...data });
      if (this.events.length > 160) this.events.shift();
    }
    factor() {
      return this.difficulty === "relaxed"
        ? 0.72
        : this.difficulty === "veteran"
          ? 1.35
          : 1;
    }
    startWave() {
      this.wave++;
      this.map = Math.floor((this.wave - 1) / 3) % MAPS.length;
      this.nav = new Navigation(MAPS[this.map]);
      this.phase = "playing";
      this.waveAt = this.time;
      this.enemies = [];
      this.bullets = [];
      this.pickups = [];
      this.portals = [];
      this.spawnRemaining = Math.min(48, 6 + this.wave * 2 + this.count * 2);
      this.waveTotal = this.spawnRemaining + (this.wave % 5 === 0 ? 1 : 0);
      this.waveKills = 0;
      this.bossPending = this.wave % 5 === 0;
      this.spawnAt = this.time + 1.8;
      this.clearedAt = 0;
      for (const p of this.players) {
        p.ready = false;
        p.cards = [];
        p.rerolled = false;
        p.choice = null;
        p.vx = p.vy = p.kx = p.ky = 0;
        p.invuln = this.time + 2;
        p.dashUntil = 0;
        p.dashReady = this.time;
        p.revive = 0;
        p.down = false;
        if (this.wave === 1 || (this.wave - 1) % 3 === 0) {
          p.x = W / 2 + (p.id ? 42 : -42);
          p.y = H / 2 + 65;
        }
        p.px = p.x;
        p.py = p.y;
        collide(p, MAPS[this.map]);
      }
      this.emit("wave", { wave: this.wave, map: this.map });
    }
    spawnPoint() {
      let point;
      for (let i = 0; i < 50; i++) {
        const side = Math.floor(this.random() * 4),
          along = this.random();
        point =
          side === 0
            ? { x: 80 + along * (W - 160), y: 93 }
            : side === 1
              ? { x: W - 80, y: 100 + along * (H - 200) }
              : side === 2
                ? { x: 80 + along * (W - 160), y: H - 80 }
                : { x: 80, y: 100 + along * (H - 200) };
        if (
          !blocked(point.x, point.y, MAPS[this.map], 24) &&
          this.players.every((p) => p.down || distance(p, point) > 235)
        )
          break;
      }
      return point;
    }
    spawn(kind, point = this.spawnPoint()) {
      if (this.enemies.length >= 52) return null;
      const scale = 1 + (this.wave - 1) * 0.16,
        hp =
          (kind === "boss"
            ? 620 + this.wave * 50
            : kind === "brute"
              ? 100
              : kind === "gunner"
                ? 38
                : kind === "charger"
                  ? 42
                  : 28) *
          scale *
          (this.count === 2 ? 1.12 : 1) *
          (this.difficulty === "relaxed"
            ? 0.85
            : this.difficulty === "veteran"
              ? 1.2
              : 1);
      const e = {
        id: "e" + ++this.serial,
        kind,
        x: point.x,
        y: point.y,
        px: point.x,
        py: point.y,
        vx: 0,
        vy: 0,
        kx: 0,
        ky: 0,
        hp,
        maxHp: hp,
        r: kind === "boss" ? 37 : kind === "brute" ? 26 : 18,
        angle: 0,
        fireAt: this.time + 1 + this.random(),
        mode: "walk",
        until: 0,
        aimX: 0,
        aimY: 1,
        attack: 0,
        lastAttacks: [],
        route: [],
        routeAt: 0,
        hitAt: 0,
        dead: false,
      };
      collide(e, MAPS[this.map], e.r);
      this.enemies.push(e);
      this.emit("spawn", { x: e.x, y: e.y, kind });
      return e;
    }
    shoot(p, angle, drone = false) {
      if (this.bullets.length > 560) return;
      const level = p.levels,
        damage =
          (p.id === 1 && !drone ? 10 : 14) *
          (1 + (level.damage || 0) * 0.22) *
          (drone ? 0.65 : 1),
        pellets = p.id === 1 && !drone ? 3 : 1;
      for (let i = 0; i < pellets; i++) {
        const spread = (i - (pellets - 1) / 2) * 0.12,
          a = angle + spread,
          ox = Math.cos(a) * 24,
          oy = Math.sin(a) * 24;
        this.bullets.push({
          id: ++this.serial,
          owner: p.id,
          enemy: false,
          x: p.x + ox,
          y: p.y + oy,
          px: p.x + ox,
          py: p.y + oy,
          vx: Math.cos(a) * (drone ? 590 : 730),
          vy: Math.sin(a) * (drone ? 590 : 730),
          damage,
          life: drone ? 1.1 : p.id === 1 ? 0.62 : 1.1,
          r: 3,
          pierce: level.pierce || 0,
          chain: level.chain || 0,
          blast: level.blast || 0,
          hit: [],
          color: p.color,
        });
      }
      this.emit("shot", { player: p.id, x: p.x, y: p.y, angle });
    }
    enemyShot(e, angle, speed = 235) {
      if (this.bullets.length >= 600) return;
      this.bullets.push({
        id: ++this.serial,
        enemy: true,
        x: e.x,
        y: e.y,
        px: e.x,
        py: e.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        damage: e.kind === "boss" ? 16 : 10,
        life: 3.5,
        r: e.kind === "boss" ? 6 : 5,
        color: e.kind === "boss" ? "#ee9975" : "#d8a2d2",
      });
    }
    hurt(p, damage, source) {
      if (p.down || p.invuln > this.time || p.dashUntil > this.time)
        return false;
      if (p.levels.shield && p.shieldAt <= this.time) {
        p.shieldAt = this.time + Math.max(4, 9 - p.levels.shield);
        p.invuln = this.time + 0.45;
        this.emit("shield", { x: p.x, y: p.y, player: p.id });
        return false;
      }
      p.hp = Math.max(0, p.hp - damage * this.factor());
      p.lastHurt = this.time;
      p.invuln = this.time + 0.72;
      if (source) {
        const n = distance(p, source) || 1;
        p.kx += ((p.x - source.x) / n) * 190;
        p.ky += ((p.y - source.y) / n) * 190;
      }
      this.emit("hurt", { x: p.x, y: p.y, player: p.id });
      if (p.hp <= 0) {
        p.down = true;
        p.revive = 0;
        p.vx = p.vy = 0;
        this.emit("down", { x: p.x, y: p.y, player: p.id });
      }
      return true;
    }
    damageEnemy(e, damage, owner, source = null) {
      if (e.dead) return;
      e.hp -= damage;
      e.hitAt = this.time;
      if (source && e.kind !== "boss") {
        const n = distance(e, source) || 1;
        e.kx += ((e.x - source.x) / n) * 35;
        e.ky += ((e.y - source.y) / n) * 35;
      }
      if (e.hp <= 0) {
        e.dead = true;
        this.kills++;
        this.waveKills++;
        const p = this.players[owner];
        if (p) p.kills++;
        this.pickups.push({
          id: "p" + ++this.serial,
          x: e.x,
          y: e.y,
          value: e.kind === "boss" ? 20 : e.kind === "brute" ? 3 : 1,
          heal: e.kind !== "boss" && this.random() < 0.055,
          born: this.time,
        });
        this.emit("kill", {
          x: e.x,
          y: e.y,
          kind: e.kind,
          color: e.kind === "boss" ? "#edbd79" : "#9ca0c7",
        });
      } else this.emit("impact", { x: e.x, y: e.y });
    }
    moveHero(p, input, dt) {
      p.px = p.x;
      p.py = p.y;
      if (p.down) {
        p.vx = p.vy = 0;
        return;
      }
      let x = Number.isFinite(input.x) ? clamp(input.x, -1, 1) : 0,
        y = Number.isFinite(input.y) ? clamp(input.y, -1, 1) : 0,
        n = Math.hypot(x, y);
      if (n > 1) {
        x /= n;
        y /= n;
      }
      if (n > 0.1) {
        p.fx = x;
        p.fy = y;
      }
      if (input.dash && p.dashReady <= this.time) {
        p.dashUntil = this.time + 0.18;
        p.dashReady = this.time + 2.5 * Math.pow(0.8, p.levels.dash || 0);
        const d = Math.hypot(p.fx, p.fy) || 1;
        p.dx = p.fx / d;
        p.dy = p.fy / d;
        this.emit("dash", { player: p.id, x: p.x, y: p.y });
      }
      const dashing = p.dashUntil > this.time,
        speed = 240 * (1 + (p.levels.speed || 0) * 0.09),
        tx = dashing ? p.dx * 650 : x * speed,
        ty = dashing ? p.dy * 650 : y * speed,
        blend = 1 - Math.exp(-(dashing ? 44 : 22) * dt);
      p.vx += (tx - p.vx) * blend;
      p.vy += (ty - p.vy) * blend;
      p.kx *= Math.exp(-8 * dt);
      p.ky *= Math.exp(-8 * dt);
      for (let sub = 0; sub < 2; sub++) {
        p.x += ((p.vx + p.kx) * dt) / 2;
        p.y += ((p.vy + p.ky) * dt) / 2;
        collide(p, MAPS[this.map]);
      }
      if (p.levels.regen && this.time - p.lastHurt > 4)
        p.hp = Math.min(p.maxHp, p.hp + p.levels.regen * dt);
      let target = null,
        best = Infinity;
      for (const e of this.enemies)
        if (!e.dead) {
          const d = distance(p, e);
          if (d < best && d < 680 && lineClear(p, e, MAPS[this.map])) {
            best = d;
            target = e;
          }
        }
      if (target) {
        p.angle = Math.atan2(target.y - p.y, target.x - p.x);
        if (p.fireAt <= this.time) {
          this.shoot(p, p.angle);
          p.fireAt =
            this.time +
            (p.id === 1 ? 0.68 : 0.27) * Math.pow(0.82, p.levels.rate || 0);
        }
        if (p.levels.drone && p.droneAt <= this.time) {
          this.shoot(p, p.angle, true);
          p.droneAt = this.time + 1.1 / p.levels.drone;
        }
      } else if (n > 0.1) p.angle = Math.atan2(y, x);
    }
    steer(e, p, speed) {
      if (lineClear(e, p, MAPS[this.map], e.r + 2)) {
        const n = distance(e, p) || 1;
        return { x: ((p.x - e.x) / n) * speed, y: ((p.y - e.y) / n) * speed };
      }
      if (e.routeAt <= this.time || !e.route.length) {
        e.route = this.nav.path(e, p);
        e.routeAt = this.time + 0.65 + this.random() * 0.15;
      }
      while (e.route.length > 1 && distance(e, e.route[0]) < 33)
        e.route.shift();
      const q = e.route[0] || p,
        n = distance(e, q) || 1;
      return { x: ((q.x - e.x) / n) * speed, y: ((q.y - e.y) / n) * speed };
    }
    updateEnemy(e, dt) {
      e.px = e.x;
      e.py = e.y;
      const alive = this.players.filter((p) => !p.down);
      if (!alive.length) return;
      let p = alive.reduce((a, b) => (distance(e, a) < distance(e, b) ? a : b)),
        d = distance(e, p),
        speed =
          (e.kind === "brute"
            ? 72
            : e.kind === "boss"
              ? 85
              : 112 + this.wave * 2) *
          (this.difficulty === "veteran" ? 1.1 : 1);
      let vx = 0,
        vy = 0;
      if (e.kind === "boss" && e.hp < e.maxHp * 0.5 && !e.enraged) {
        e.enraged = true;
        this.emit("phase", { x: e.x, y: e.y });
      }
      if (e.mode === "charge") {
        vx = e.aimX * (e.kind === "boss" ? 700 : 560);
        vy = e.aimY * (e.kind === "boss" ? 700 : 560);
        if (e.until <= this.time) {
          e.mode = "walk";
          e.fireAt = this.time + 1.6;
        }
      } else if (e.mode === "windup") {
        if (e.until <= this.time) {
          if (e.attack === 1) {
            e.mode = "charge";
            e.until = this.time + (e.kind === "boss" ? 0.42 : 0.32);
          } else if (e.attack === 2) {
            const count = e.enraged ? 14 : 10;
            for (let i = 0; i < count; i++)
              this.enemyShot(e, (i * Math.PI * 2) / count + e.angle, 205);
            e.mode = "walk";
            e.fireAt = this.time + 2.6;
          } else if (e.attack === 3) {
            for (let i = -2; i <= 2; i++)
              this.enemyShot(e, e.angle + i * 0.12, 265);
            e.mode = "walk";
            e.fireAt = this.time + 2.4;
          } else if (e.attack === 4) {
            for (const q of alive)
              if (distance(e, q) < 150) this.hurt(q, 28, e);
            this.emit("slam", { x: e.x, y: e.y });
            e.mode = "walk";
            e.fireAt = this.time + 2.8;
          } else {
            this.enemyShot(e, e.angle, 245);
            e.mode = "walk";
            e.fireAt = this.time + 1.7;
          }
        }
      } else {
        if (e.kind === "gunner" && d < 180 && lineClear(e, p, MAPS[this.map])) {
          const n = d || 1;
          vx = ((e.x - p.x) / n) * 70;
          vy = ((e.y - p.y) / n) * 70;
        } else if (e.kind !== "gunner" || d > 285) {
          const v = this.steer(e, p, speed);
          vx = v.x;
          vy = v.y;
        }
        if (
          e.fireAt <= this.time &&
          lineClear(e, p, MAPS[this.map]) &&
          d < 620 &&
          (e.kind === "gunner" || e.kind === "charger" || e.kind === "boss")
        ) {
          e.mode = "windup";
          e.angle = Math.atan2(p.y - e.y, p.x - e.x);
          e.aimX = Math.cos(e.angle);
          e.aimY = Math.sin(e.angle);
          e.until = this.time + (e.kind === "boss" ? 0.9 : 0.65);
          if (e.kind === "boss") {
            const options = [1, 2, 3, 4].filter(
              (n) => !e.lastAttacks.includes(n),
            );
            e.attack = options[Math.floor(this.random() * options.length)];
            e.lastAttacks.push(e.attack);
            if (e.lastAttacks.length > 2) e.lastAttacks.shift();
          } else e.attack = e.kind === "charger" ? 1 : 0;
          this.emit("warn", { x: e.x, y: e.y, kind: e.attack });
        }
      }
      if (e.mode === "walk") {
        for (const q of this.enemies) {
          if (q === e || q.dead) continue;
          const n = distance(e, q),
            gap = e.r + q.r + 8;
          if (n > 0 && n < gap) {
            vx += ((e.x - q.x) / n) * (gap - n) * 3;
            vy += ((e.y - q.y) / n) * (gap - n) * 3;
          }
        }
      }
      if (Math.hypot(vx, vy) > 1 && e.mode !== "windup")
        e.angle = Math.atan2(vy, vx);
      e.vx = vx;
      e.vy = vy;
      e.kx *= Math.exp(-8 * dt);
      e.ky *= Math.exp(-8 * dt);
      for (let sub = 0; sub < 2; sub++) {
        e.x += ((vx + e.kx) * dt) / 2;
        e.y += ((vy + e.ky) * dt) / 2;
        collide(e, MAPS[this.map], e.r);
      }
      for (const q of alive)
        if (distance(e, q) < e.r + R - 2)
          this.hurt(q, e.kind === "boss" ? 22 : e.kind === "brute" ? 16 : 9, e);
    }
    updateBullets(dt) {
      const map = MAPS[this.map];
      for (const b of this.bullets) {
        b.px = b.x;
        b.py = b.y;
        b.life -= dt;
        const end = { x: b.x + b.vx * dt, y: b.y + b.vy * dt };
        let wall = 1.01;
        for (const o of map.props) {
          const t = segmentBox(b, end, o, b.r);
          if (t !== null && t < wall) wall = t;
        }
        const targets = b.enemy
            ? this.players.filter((p) => !p.down)
            : this.enemies.filter((e) => !e.dead && !b.hit.includes(e.id)),
          hits = [];
        for (const p of targets) {
          const t = segmentCircle(b, end, p, (p.r || R) + b.r);
          if (t !== null && t <= wall) hits.push({ t, p });
        }
        hits.sort((a, b) => a.t - b.t);
        for (const { p } of hits) {
          if (b.enemy) {
            this.hurt(p, b.damage, b);
            b.life = -1;
            break;
          }
          this.damageEnemy(p, b.damage, b.owner, b);
          b.hit.push(p.id);
          if (b.chain) {
            const others = this.enemies
              .filter(
                (q) =>
                  q !== p &&
                  !q.dead &&
                  distance(q, p) < 155 &&
                  lineClear(p, q, map),
              )
              .sort((a, c) => distance(a, p) - distance(c, p))
              .slice(0, b.chain);
            for (const q of others) {
              this.damageEnemy(q, b.damage * 0.55, b.owner);
              this.emit("arc", { x: p.x, y: p.y, x2: q.x, y2: q.y });
            }
          }
          if (b.blast) {
            for (const q of this.enemies)
              if (
                q !== p &&
                !q.dead &&
                distance(q, p) < 65 + b.blast * 15 &&
                lineClear(p, q, map)
              )
                this.damageEnemy(q, b.damage * 0.4, b.owner);
            this.emit("blast", { x: p.x, y: p.y, r: 65 + b.blast * 15 });
          }
          if (b.pierce-- <= 0) {
            b.life = -1;
            break;
          }
        }
        b.x = end.x;
        b.y = end.y;
        if (wall <= 1 || b.x < 35 || b.x > W - 35 || b.y < 45 || b.y > H - 35)
          b.life = -1;
      }
      this.bullets = this.bullets.filter((b) => b.life > 0);
    }
    finishWave() {
      this.gems += this.pickups.reduce((n, p) => n + p.value, 0);
      this.pickups = [];
      this.bullets = [];
      this.phase = "upgrade";
      for (const p of this.players) {
        p.down = false;
        p.hp = Math.min(p.maxHp, Math.max(p.hp, p.maxHp * 0.55) + 16);
        p.ready = false;
        p.rerolled = false;
        p.cards = this.roll(p);
      }
      this.emit("clear", { wave: this.wave });
    }
    roll(p) {
      const pool = UPGRADES.filter(
          (u) => u.id !== "repair" && (p.levels[u.id] || 0) < u.max,
        ),
        out = [];
      if (pool.length < 3) pool.push(UPGRADES.find((u) => u.id === "repair"));
      while (pool.length && out.length < 3) {
        const i = Math.floor(this.random() * pool.length);
        out.push(pool.splice(i, 1)[0].id);
      }
      return out;
    }
    choose(id, index) {
      const p = this.players[id];
      if (this.phase !== "upgrade" || !p || p.ready || !Number.isInteger(index))
        return false;
      const key = p.cards[index],
        u = UPGRADES.find((u) => u.id === key);
      if (!u || (p.levels[key] || 0) >= u.max) return false;
      p.levels[key] = (p.levels[key] || 0) + 1;
      if (key === "health") {
        p.maxHp += 25;
        p.hp = Math.min(p.maxHp, p.hp + 35);
      }
      if (key === "repair") {
        p.hp = Math.min(p.maxHp, p.hp + 30);
        this.gems += 5;
      }
      p.ready = true;
      p.choice = index;
      this.emit("upgrade", { player: id, key });
      if (this.players.every((p) => p.ready)) this.startWave();
      return true;
    }
    reroll(id) {
      const p = this.players[id];
      if (
        this.phase !== "upgrade" ||
        !p ||
        p.ready ||
        p.rerolled ||
        this.gems < 8
      )
        return false;
      this.gems -= 8;
      p.rerolled = true;
      p.cards = this.roll(p);
      return true;
    }
    step(inputs = [], dt = DT) {
      if (this.phase !== "playing") return;
      dt = clamp(dt, 0, 0.04);
      this.time += dt;
      this.totalTime += dt;
      for (const p of this.players) this.moveHero(p, inputs[p.id] || {}, dt);
      for (const p of this.players)
        if (p.down) {
          const helper = this.players.find(
            (q) =>
              !q.down && distance(p, q) < 65 && Math.hypot(q.vx, q.vy) < 45,
          );
          p.revive = helper ? p.revive + dt : Math.max(0, p.revive - dt * 0.5);
          if (p.revive >= 1.8) {
            p.down = false;
            p.hp = p.maxHp * 0.5;
            p.invuln = this.time + 2;
            p.revive = 0;
            this.emit("revive", { x: p.x, y: p.y, player: p.id });
          }
        }
      if (this.players.every((p) => p.down)) {
        this.phase = "over";
        this.emit("over");
        return;
      }
      if (
        this.spawnAt <= this.time &&
        this.enemies.length + this.portals.length < 28
      ) {
        if (this.spawnRemaining > 0) {
          const roll = this.random(),
            kind =
              this.wave >= 3 && roll < 0.16
                ? "brute"
                : this.wave >= 2 && roll < 0.4
                  ? "gunner"
                  : this.wave >= 2 && roll < 0.6
                    ? "charger"
                    : "runner";
          this.portals.push({
            ...this.spawnPoint(),
            kind,
            at: this.time + 0.7,
          });
          this.spawnRemaining--;
          this.spawnAt = this.time + Math.max(0.22, 0.64 - this.wave * 0.025);
        } else if (this.bossPending) {
          this.portals.push({
            ...this.spawnPoint(),
            kind: "boss",
            at: this.time + 1.4,
          });
          this.bossPending = false;
        }
      }
      for (const portal of this.portals)
        if (portal.at <= this.time) {
          this.spawn(portal.kind, portal);
          portal.done = true;
        }
      this.portals = this.portals.filter((p) => !p.done);
      for (const e of this.enemies) if (!e.dead) this.updateEnemy(e, dt);
      this.updateBullets(dt);
      this.enemies = this.enemies.filter((e) => !e.dead);
      for (const drop of this.pickups) {
        const p = this.players
          .filter((p) => !p.down)
          .sort((a, b) => distance(a, drop) - distance(b, drop))[0];
        if (!p) continue;
        const d = distance(drop, p),
          range = 105 + (p.levels.magnet || 0) * 70;
        if (d < range) {
          const n = d || 1,
            sp = 200 + (range - d) * 5;
          drop.x += ((p.x - drop.x) / n) * Math.min(sp * dt, d);
          drop.y += ((p.y - drop.y) / n) * Math.min(sp * dt, d);
        }
        if (d < 24) {
          this.gems += drop.value;
          if (drop.heal) p.hp = Math.min(p.maxHp, p.hp + 15);
          drop.done = true;
          this.emit("pickup", { x: drop.x, y: drop.y, value: drop.value });
        }
      }
      this.pickups = this.pickups.filter((p) => !p.done).slice(-180);
      if (
        !this.spawnRemaining &&
        !this.bossPending &&
        !this.portals.length &&
        !this.enemies.length
      )
        this.finishWave();
    }
    serialize() {
      const data = {};
      for (const k of Object.keys(this))
        if (k !== "nav" && k !== "events") data[k] = this[k];
      data.events = [];
      return { version: 2, data };
    }
    static restore(save) {
      const d = save?.version === 2 && save.data;
      if (
        !d ||
        !Array.isArray(d.players) ||
        ![1, 2].includes(d.players.length) ||
        !["playing", "upgrade", "over"].includes(d.phase) ||
        !Number.isFinite(d.time) ||
        !Number.isFinite(d.totalTime) ||
        !Number.isFinite(d.gems) ||
        !Number.isInteger(d.map) ||
        d.map < 0 ||
        d.map >= MAPS.length ||
        !Number.isInteger(d.spawnRemaining) ||
        d.spawnRemaining < 0 ||
        d.spawnRemaining > 48 ||
        !Array.isArray(d.pickups) ||
        d.pickups.length > 180 ||
        !Array.isArray(d.portals) ||
        d.portals.length > 52 ||
        Object.keys(d).some((k) =>
          ["__proto__", "constructor", "prototype"].includes(k),
        ) ||
        !Number.isSafeInteger(d.wave) ||
        d.wave < 1 ||
        !Array.isArray(d.enemies) ||
        d.enemies.length > 60 ||
        !Array.isArray(d.bullets) ||
        d.bullets.length > 650 ||
        !d.players.every(
          (p) =>
            p &&
            Number.isFinite(p.x) &&
            Number.isFinite(p.y) &&
            Number.isFinite(p.hp) &&
            Number.isFinite(p.maxHp) &&
            p.maxHp > 0 &&
            Number.isFinite(p.dashReady) &&
            Number.isFinite(p.invuln) &&
            Array.isArray(p.cards) &&
            p.cards.every((id) => UPGRADES.some((u) => u.id === id)) &&
            p.levels &&
            typeof p.levels === "object",
        )
      )
        return null;
      const g = new Game({ count: d.players.length });
      Object.assign(g, d);
      g.events = [];
      g.nav = new Navigation(MAPS[g.map % MAPS.length]);
      return g;
    }
  }
  const api = {
    W,
    H,
    R,
    DT,
    MAPS,
    UPGRADES,
    Game,
    Navigation,
    clamp,
    distance,
    collide,
    blocked,
    lineClear,
    segmentBox,
    segmentCircle,
  };
  root.LastLight = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
