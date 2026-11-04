import { randomBytes } from "node:crypto";
import {
  makeMap,
  move,
  simulate,
  profile,
  CLASSES,
  POWERS,
  CREATURES,
  ROUND_SECONDS,
  RADIUS,
  random,
  lineClear,
  solid,
} from "./public/shared.js";
import { Navigation } from "./navigation.js";
export class Arena {
  constructor({
    bots = 6,
    seed = Date.now() >>> 0,
    mode = "tag",
    onReward = () => {},
  } = {}) {
    this.mode = mode;
    this.players = new Map();
    this.botTarget = bots;
    this.round = 0;
    this.events = [];
    this.time = 0;
    this.serial = 0;
    this.rng = random(seed);
    this.onReward = onReward;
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
  reset(p, spot) {
    Object.assign(p, {
      x: spot.x,
      y: spot.y,
      vy: 0,
      grounded: this.mode === "battle",
      groundId: spot.platformId || "floor",
      jumpHeld: false,
      dropHeld: false,
      jumpBuffer: 0,
      coyote: 0,
      dropTime: 0,
      dropId: null,
      fx: 1,
      fy: 0,
      ax: 1,
      ay: 0,
      tagged: false,
      monster: false,
      creature: null,
      dead: false,
      escaped: false,
      hp: this.mode === "battle" ? 100 : 3,
      maxHp: this.mode === "battle" ? 100 : 3,
      kills: p.kills || 0,
      deaths: p.deaths || 0,
      chargeTime: 0,
      chargeX: 0,
      chargeY: 0,
      chargeHits: [],
      knockX: 0,
      knockY: 0,
      wallImpact: false,
      wallBonusPending: false,
      knockFrom: null,
      abilityCd: 0,
      respawnAt: 0,
      power: null,
      dash: 0,
      shield: 0,
      ghost: 0,
      slow: 0,
      tetherSlow: 0,
      immune: 3,
      cooldown: 0,
      attackCd: 0,
      ultimate: 0,
      stamina: 100,
      exhausted: false,
      survived: 0,
      repairs: 0,
      queue: [],
      input: { x: 0, y: 0 },
      path: [],
      lastSeen: null,
      patrol: null,
      nextPath: 0,
      nextRepair: 0,
    });
  }
  add(data = {}, bot = false) {
    const id = this.id(),
      p = {
        id,
        ...profile(data),
        classId:
          this.mode === "battle"
            ? Object.hasOwn(CLASSES, data.classId)
              ? data.classId
              : "guard"
            : null,
        bot,
        score: 0,
        tags: 0,
        seq: 0,
        lastInput: this.time,
        joined: this.time,
      };
    this.reset(p, this.spawn());
    this.players.set(id, p);
    if (![...this.players.values()].some((q) => q.tagged || q.monster))
      this.chooseTagger();
    return p;
  }
  spawn() {
    return this.map.spots[Math.floor(this.rng() * this.map.spots.length)];
  }
  remove(id) {
    const p = this.players.get(id),
      was = p?.tagged || p?.monster;
    this.players.delete(id);
    this.checks.delete(id);
    this.tethers = this.tethers.filter((t) => t.from !== id && t.to !== id);
    if (was) this.chooseTagger();
    this.fillBots();
  }
  fillBots() {
    const humans = [...this.players.values()].filter((p) => !p.bot).length,
      bots = [...this.players.values()].filter((p) => p.bot),
      need = Math.max(0, this.botTarget - humans);
    while (bots.length > need) {
      const p = bots.pop(),
        was = p.tagged || p.monster;
      this.players.delete(p.id);
      if (was) this.chooseTagger();
    }
    const names = ["Miso", "Pebble", "Juno", "Basil", "Clover", "Echo"];
    while (bots.length < need) {
      const n = bots.length,
        p = this.add(
          {
            name: names[n % 6],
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
            classId: n % 2 ? "courier" : "guard",
          },
          true,
        );
      p.dead = false;
      p.spectator = false;
      bots.push(p);
    }
  }
  chooseTagger() {
    const list =
      this.mode === "battle"
        ? []
        : [...this.players.values()].filter((p) => !p.dead);
    for (const p of this.players.values()) {
      p.tagged = false;
      p.monster = false;
      p.creature = null;
    }
    if (list.length) {
      const p = list[Math.floor(this.rng() * list.length)];
      p.immune = 3;
      if (this.mode === "lights") {
        p.monster = true;
        const types = Object.keys(CREATURES);
        p.creature = types[Math.floor(this.rng() * types.length)];
        p.ultimate = 0;
        p.hp = 999;
      } else p.tagged = true;
    }
  }
  newRound() {
    this.round++;
    this.map = makeMap(Math.floor(this.rng() * 0xffffffff), this.mode);
    this.nav = new Navigation(this.map);
    this.remaining =
      this.mode === "lights"
        ? 240
        : this.mode === "battle"
          ? 120
          : ROUND_SECONDS;
    this.phase = "playing";
    this.startedAt = this.time;
    const powerKeys = Object.keys(POWERS);
    for (let i = powerKeys.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [powerKeys[i], powerKeys[j]] = [powerKeys[j], powerKeys[i]];
    }
    this.powers = this.mode === "tag" ? powerKeys.slice(0, 3) : [];
    this.pickups = [];
    if (this.mode === "tag")
      for (let i = 0; i < 16; i++) {
        let spot = this.spawn();
        if (
          this.pickups.some((p) => Math.hypot(p.x - spot.x, p.y - spot.y) < 65)
        )
          continue;
        this.pickups.push({
          id: this.id(),
          ...spot,
          type: this.powers[Math.floor(this.rng() * this.powers.length)],
          respawn: 0,
        });
      }
    this.projectiles = [];
    this.tethers = [];
    this.fields = [];
    this.decoys = [];
    this.checks = new Map();
    this.blackout = 0;
    this.reveal = 0;
    this.exitOpen = false;
    this.escaped = 0;
    this.result = null;
    this.generators = this.map.generators.map((g) => ({ ...g }));
    this.exit = { x: 1200, y: 1510 };
    for (const p of this.players.values()) {
      this.reset(p, this.spawn());
      p.kills = 0;
      p.deaths = 0;
      p.spectator = false;
    }
    this.chooseTagger();
    this.emit("round", { round: this.round });
  }
  input(id, m) {
    const p = this.players.get(id);
    if (
      !p ||
      p.bot ||
      !Number.isInteger(m.seq) ||
      m.seq <= p.seq ||
      m.seq > 1e10 ||
      p.queue.length >= 12 ||
      m.seq <= (p.queue.at(-1)?.seq || p.seq)
    )
      return;
    p.queue.push({
      seq: m.seq,
      x: Number.isFinite(m.x) ? Math.max(-1, Math.min(1, m.x)) : 0,
      y: Number.isFinite(m.y) ? Math.max(-1, Math.min(1, m.y)) : 0,
      ax: Number.isFinite(m.ax) ? Math.max(-1, Math.min(1, m.ax)) : 0,
      ay: Number.isFinite(m.ay) ? Math.max(-1, Math.min(1, m.ay)) : 0,
      sprint: !!m.sprint,
      jump: !!m.jump,
      drop: !!m.drop,
    });
    p.lastInput = this.time;
  }
  enemy(p, q) {
    return (
      p !== q &&
      !q.dead &&
      (this.mode === "battle"
        ? true
        : this.mode === "tag"
          ? p.tagged !== q.tagged
          : p.monster !== q.monster)
    );
  }
  attack(id) {
    const p = this.players.get(id);
    if (!p || p.dead || this.phase !== "playing") return;
    if (this.mode === "tag") {
      this.usePower(id);
      return;
    }
    if (this.mode === "lights" && !p.monster) return;
    if (p.monster) {
      if (p.attackCd > 0) return;
      p.attackCd = 0.95;
      const targets = [...this.players.values()].filter(
        (q) =>
          this.enemy(p, q) &&
          q.immune <= 0 &&
          Math.hypot(p.x - q.x, p.y - q.y) < 78 &&
          lineClear(p, q, this.map),
      );
      const q = targets[0];
      this.emit("claw", { x: p.x, y: p.y, player: id });
      if (q) {
        q.hp--;
        q.immune = 1.5;
        q.slow = 0.6;
        this.emit("hit", { x: q.x, y: q.y, player: q.id, hp: q.hp });
        if (q.hp <= 0) {
          q.dead = true;
          this.checks.delete(q.id);
          this.emit("down", { player: q.id, name: q.name, x: q.x, y: q.y });
        }
      }
      return;
    }
    if (p.cooldown > 0) return;
    const cls = CLASSES[p.classId];
    p.cooldown =
      this.mode === "battle"
        ? p.classId === "guard"
          ? 0.75
          : 0.65
        : cls.cooldown;
    if (p.classId === "guard" || this.mode === "battle") {
      this.projectiles.push({
        id: this.id(),
        from: id,
        x: p.x + (p.ax ?? p.fx) * 24,
        y: p.y + (p.ay ?? p.fy) * 24,
        vx: (p.ax ?? p.fx) * 760,
        vy: (p.ay ?? p.fy) * 760,
        life: this.mode === "battle" ? 0.65 : 0.45,
        damage: p.classId === "guard" ? 18 : 24,
        kind: p.classId === "guard" ? "taser" : "pulse",
      });
      this.emit("shot", { x: p.x, y: p.y, player: id });
    } else {
      this.decoys.push({
        id: this.id(),
        owner: id,
        x: p.x,
        y: p.y,
        fx: p.ax,
        fy: p.ay,
        color: p.color,
        name: p.name,
        cosmetic: p.cosmetic,
        life: 5,
      });
      this.emit("decoy", { x: p.x, y: p.y, player: id });
    }
  }
  damage(from, target, amount, kind) {
    if (
      this.phase !== "playing" ||
      this.mode !== "battle" ||
      !from ||
      target.dead ||
      target.immune > 0
    )
      return;
    if (target.chargeTime > 0 && kind === "projectile") {
      const dx = from.x - target.x,
        dy = from.y - target.y,
        d = Math.hypot(dx, dy) || 1;
      if ((dx * target.chargeX + dy * target.chargeY) / d > 0.2) {
        this.emit("block", { x: target.x, y: target.y });
        return;
      }
    }
    target.hp = Math.max(0, target.hp - amount);
    from.ultimate = Math.min(100, from.ultimate + amount * 0.15);
    this.emit("hit", {
      x: target.x,
      y: target.y,
      player: target.id,
      hp: target.hp,
      damage: amount,
    });
    if (target.hp <= 0) {
      target.dead = true;
      target.deaths++;
      target.respawnAt = this.time + 3;
      from.kills++;
      from.score += 100;
      this.tethers = this.tethers.filter(
        (t) => t.from !== target.id && t.to !== target.id,
      );
      this.emit("elimination", {
        player: from.id,
        target: target.id,
        name: from.name,
        victim: target.name,
        x: target.x,
        y: target.y,
      });
      if (from.kills >= 10) this.finish("Match complete");
    }
  }
  shieldContacts(p) {
    if (p.chargeTime <= 0 || p.dead) return;
    for (const q of this.players.values())
      if (
        q !== p &&
        !q.dead &&
        !p.chargeHits.includes(q.id) &&
        Math.hypot(q.x - p.x, q.y - p.y) < 74 &&
        lineClear(p, q, this.map, 8)
      ) {
        p.chargeHits.push(q.id);
        q.knockX = p.chargeX * 1250;
        q.knockY = p.chargeY * 1250;
        if (this.map.platformer) {
          q.vy = -360;
          q.grounded = false;
        }
        q.knockFrom = p.id;
        q.wallBonusPending = this.enemy(p, q);
        q.wallImpact = false;
        if (this.enemy(p, q)) this.damage(p, q, 45, "shield");
        const slam = false;
        q.slow = 0.4;
        this.emit("shieldhit", {
          x: q.x,
          y: q.y,
          player: p.id,
          target: q.id,
          slam,
          damage: 45,
        });
      }
  }
  usePower(id) {
    const p = this.players.get(id);
    if (
      this.mode !== "tag" ||
      !p ||
      !p.power ||
      p.dead ||
      this.phase !== "playing"
    )
      return;
    const type = p.power;
    p.power = null;
    if (type === "dash") p.dash = 2;
    if (type === "shield") p.shield = 3;
    if (type === "ghost") p.ghost = 1.8;
    if (type === "blink")
      move(p, (p.ax ?? p.fx) * 240, (p.ay ?? p.fy) * 240, this.map);
    if (type === "pulse" || type === "frost")
      for (const q of this.players.values())
        if (
          q !== p &&
          !q.dead &&
          q.shield <= 0 &&
          Math.hypot(q.x - p.x, q.y - p.y) < 220 &&
          lineClear(p, q, this.map)
        ) {
          if (type === "frost") q.slow = 2.5;
          else {
            const d = Math.hypot(q.x - p.x, q.y - p.y) || 1;
            q.knockX = ((q.x - p.x) / d) * 950;
            q.knockY = ((q.y - p.y) / d) * 950;
          }
        }
    this.emit("power", { player: id, power: type, x: p.x, y: p.y });
  }
  use(id) {
    return this.attack(id);
  }
  ultimate(id) {
    const p = this.players.get(id);
    if (
      !p ||
      p.dead ||
      p.ultimate < 100 ||
      this.phase !== "playing" ||
      (this.mode !== "battle" && !p.monster)
    )
      return;
    p.ultimate = 0;
    if (p.monster) {
      if (p.creature === "wraith") this.blackout = 6;
      if (p.creature === "brute") p.dash = 3;
      if (p.creature === "stalker") this.reveal = 6;
    } else if (p.classId === "guard") {
      p.chargeTime = 1.05;
      p.chargeX = p.ax ?? p.fx;
      p.chargeY = this.map.platformer ? 0 : (p.ay ?? p.fy);
      if (this.map.platformer) p.chargeX = (p.ax ?? p.fx) < 0 ? -1 : 1;
      p.chargeHits = [];
    } else {
      p.dash = 5;
      p.stamina = 100;
      p.ghost = 1.5;
    }
    this.emit("ultimate", {
      x: p.x,
      y: p.y,
      player: id,
      kind: p.monster ? p.creature : p.classId,
    });
  }
  ability(id) {
    const p = this.players.get(id);
    if (
      p &&
      this.mode === "battle" &&
      !p.monster &&
      p.classId === "courier" &&
      !p.dead &&
      p.abilityCd <= 0 &&
      this.phase === "playing"
    ) {
      p.abilityCd = 10;
      this.decoys.push({
        id: this.id(),
        owner: id,
        x: p.x,
        y: p.y,
        fx: p.ax,
        fy: p.ay,
        color: p.color,
        name: p.name,
        cosmetic: p.cosmetic,
        life: 5,
      });
      return;
    }
    if (
      !p ||
      !p.monster ||
      p.dead ||
      p.cooldown > 0 ||
      this.phase !== "playing"
    )
      return;
    p.cooldown = p.creature === "brute" ? 10 : 8;
    if (p.creature === "brute") {
      for (const q of this.players.values())
        if (
          this.enemy(p, q) &&
          Math.hypot(p.x - q.x, p.y - q.y) < 220 &&
          lineClear(p, q, this.map)
        )
          q.slow = 2;
    } else
      move(
        p,
        (p.ax ?? p.fx) * (p.creature === "stalker" ? 240 : 140),
        (p.ay ?? p.fy) * (p.creature === "stalker" ? 240 : 140),
        this.map,
      );
    this.emit("creature", { x: p.x, y: p.y, player: id, kind: p.creature });
  }
  interact(id) {
    const p = this.players.get(id);
    if (
      !p ||
      p.dead ||
      p.monster ||
      this.phase !== "playing" ||
      this.mode !== "lights" ||
      this.checks.has(id)
    )
      return;
    if (
      this.exitOpen &&
      Math.hypot(p.x - this.exit.x, p.y - this.exit.y) < 95 &&
      lineClear(p, this.exit, this.map)
    ) {
      p.dead = true;
      p.escaped = true;
      this.escaped++;
      this.emit("escaped", { player: id, name: p.name });
      return;
    }
    const g = this.generators.find(
      (g) =>
        g.progress < 100 &&
        Math.hypot(p.x - g.x, p.y - g.y) < 95 &&
        lineClear(p, g, this.map),
    );
    if (!g) return;
    const target = 0.32 + this.rng() * 0.4;
    this.checks.set(id, {
      generator: g.id,
      start: this.time,
      duration: 2.4,
      target,
      width: 0.2,
    });
  }
  skill(id) {
    const p = this.players.get(id),
      c = this.checks.get(id);
    if (!p || !c) return;
    this.checks.delete(id);
    const g = this.generators.find((g) => g.id === c.generator),
      f = (this.time - c.start) / c.duration;
    if (
      !g ||
      p.dead ||
      Math.hypot(p.x - g.x, p.y - g.y) > 105 ||
      !lineClear(p, g, this.map)
    )
      return;
    const success = Math.abs(f - c.target) <= c.width / 2 + 0.025;
    if (success) {
      g.progress = Math.min(100, g.progress + 12.5);
      p.score += 15;
      p.repairs++;

      this.emit("repair", { x: g.x, y: g.y, player: id, success: true });
    } else {
      g.progress = Math.max(0, g.progress - 5);
      this.alert = { x: g.x, y: g.y, until: this.time + 7 };
      this.emit("repair", { x: g.x, y: g.y, player: id, success: false });
    }
    if (this.generators.every((g) => g.progress >= 100)) {
      this.exitOpen = true;
      this.emit("exit");
    }
  }
  platformBot(p, dt) {
    const enemy =
      this.decoys.find(
        (d) => d.owner !== p.id && Math.hypot(d.x - p.x, d.y - p.y) < 300,
      ) ||
      [...this.players.values()]
        .filter((q) => this.enemy(p, q))
        .sort(
          (a, b) =>
            Math.hypot(a.x - p.x, (a.y - p.y) * 1.3) -
            Math.hypot(b.x - p.x, (b.y - p.y) * 1.3),
        )[0];
    if (!enemy) {
      simulate(p, { x: 0 }, dt, this.map);
      return;
    }
    const platforms = [
        ...this.map.platforms,
        { id: "floor", x: 0, y: 1480, w: 2400 },
      ],
      current = platforms.find((q) => q.id === p.groundId) || platforms.at(-1);
    const goal =
      platforms
        .filter((q) => q.y >= enemy.y + 16)
        .sort(
          (a, b) =>
            Math.abs(a.y - enemy.y - 18) +
            Math.max(0, a.x - enemy.x, enemy.x - a.x - a.w) -
            Math.abs(b.y - enemy.y - 18) -
            Math.max(0, b.x - enemy.x, enemy.x - b.x - b.w),
        )[0] || platforms.at(-1);
    const queue = [current],
      came = new Map([[current.id, null]]);
    for (let i = 0; i < queue.length && !came.has(goal.id); i++) {
      const a = queue[i];
      for (const b of platforms) {
        if (came.has(b.id)) continue;
        const gap = Math.max(0, b.x - a.x - a.w, a.x - b.x - b.w);
        if (
          (b.y < a.y && a.y - b.y <= 205 && gap <= 190) ||
          (b.y > a.y && gap <= 160)
        ) {
          came.set(b.id, a.id);
          queue.push(b);
        }
      }
    }
    let next = goal;
    if (came.has(goal.id)) {
      let key = goal.id;
      while (came.get(key) && came.get(key) !== current.id) key = came.get(key);
      next = platforms.find((q) => q.id === key) || goal;
    }
    const targetX =
      next.id === current.id
        ? enemy.x
        : Math.max(next.x + 40, Math.min(next.x + next.w - 40, p.x));
    const dx = enemy.x - p.x,
      dy = enemy.y - p.y,
      d = Math.hypot(dx, dy) || 1;
    const jump =
      !!p.grounded &&
      !p.jumpHeld &&
      next.y < current.y &&
      Math.abs(targetX - p.x) < 170;
    const input = {
      x:
        Math.abs(targetX - p.x) > 35
          ? Math.sign(targetX - p.x)
          : next.id === current.id && Math.abs(dx) > 250
            ? Math.sign(dx)
            : 0,
      y: 0,
      jump,
      drop: !!p.grounded && next.y > current.y && current.id !== "floor",
      ax: dx / d,
      ay: dy / d,
      sprint: Math.abs(dx) > 450,
    };
    p.input = input;
    simulate(p, input, dt, this.map);
    if (d < 480 && lineClear(p, enemy, this.map) && this.rng() < dt * 2.3)
      this.attack(p.id);
    if (Math.abs(dx) < 300 && Math.abs(dy) < 65 && p.ultimate >= 100)
      this.ultimate(p.id);
    if (p.classId === "courier" && d < 350 && this.rng() < dt * 0.3)
      this.ability(p.id);
  }
  bot(p, dt) {
    if (p.dead) return;
    if (this.mode === "battle" && this.map.platformer) {
      this.platformBot(p, dt);
      return;
    }
    if (this.mode === "tag" && p.power) {
      const opponent = [...this.players.values()].find(
        (q) => q !== p && q.tagged !== p.tagged,
      );
      if (
        opponent &&
        Math.hypot(p.x - opponent.x, p.y - opponent.y) < 300 &&
        this.rng() < dt * 1.4
      )
        this.usePower(p.id);
    }
    const all = [...this.players.values()],
      hunter = all.find((q) => q.monster || q.tagged);
    let goal;
    const threatening =
      hunter &&
      hunter !== p &&
      Math.hypot(hunter.x - p.x, hunter.y - p.y) <
        (this.mode === "lights" && this.blackout > 0 ? 180 : 420) &&
      (this.mode === "tag" ||
        lineClear(hunter, p, this.map) ||
        Math.hypot(hunter.x - p.x, hunter.y - p.y) < 110);
    if (p.monster || p.tagged || this.mode === "battle") {
      let candidates = all.filter(
        (q) =>
          this.enemy(p, q) &&
          q.ghost <= 0 &&
          (!p.monster ||
            this.reveal > 0 ||
            (Math.hypot(q.x - p.x, q.y - p.y) < 430 &&
              lineClear(p, q, this.map))),
      );
      const decoy = this.decoys.find(
        (d) => d.owner !== p.id && Math.hypot(d.x - p.x, d.y - p.y) < 340,
      );
      const q = candidates.sort(
        (a, b) =>
          Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y),
      )[0];
      if (decoy && lineClear(p, decoy, this.map)) goal = decoy;
      else if (q) {
        const predicted = {
          x: q.x + (q.input?.x || 0) * 60,
          y: q.y + (q.input?.y || 0) * 60,
        };
        goal = solid(predicted.x, predicted.y, this.map.walls, 25)
          ? { x: q.x, y: q.y }
          : predicted;
        p.lastSeen = { x: q.x, y: q.y, until: this.time + 7 };
      } else if (
        p.monster &&
        this.alert?.until > this.time &&
        Math.hypot(this.alert.x - p.x, this.alert.y - p.y) > 65
      )
        goal = this.alert;
      else if (p.monster && p.lastSeen?.until > this.time) goal = p.lastSeen;
      else if (p.monster) {
        if (!p.patrol || Math.hypot(p.x - p.patrol.x, p.y - p.patrol.y) < 90)
          p.patrol =
            this.generators[Math.floor(this.rng() * this.generators.length)];
        goal = p.patrol;
      }
    } else if (threatening) {
      if (!p.fleeGoal || this.time > p.fleeUntil) {
        const candidates = this.map.spots.filter(
          (s) =>
            Math.hypot(s.x - p.x, s.y - p.y) < 650 &&
            Math.hypot(s.x - p.x, s.y - p.y) > 180,
        );
        p.fleeGoal = candidates.sort(
          (a, b) =>
            Math.hypot(b.x - hunter.x, b.y - hunter.y) -
            Math.hypot(b.x - p.x, b.y - p.y) * 0.25 -
            (Math.hypot(a.x - hunter.x, a.y - hunter.y) -
              Math.hypot(a.x - p.x, a.y - p.y) * 0.25),
        )[0];
        p.fleeUntil = this.time + 1.1;
      }
      goal = p.fleeGoal;
    } else if (this.mode === "lights") {
      goal = this.exitOpen
        ? this.exit
        : this.generators
            .filter((g) => g.progress < 100)
            .sort(
              (a, b) =>
                Math.hypot(a.x - p.x, a.y - p.y) -
                Math.hypot(b.x - p.x, b.y - p.y),
            )[0];
    }
    if (!goal) {
      if (
        !p.goal ||
        Math.hypot(p.x - p.goal.x, p.y - p.goal.y) < 55 ||
        this.time > (p.goalUntil || 0)
      ) {
        p.goal = this.spawn();
        p.goalUntil = this.time + 5;
      }
      goal = p.goal;
    }
    if (!goal) return;
    if (this.time >= p.nextPath || !p.path?.length) {
      p.path = this.nav.path(p, goal);
      p.nextPath = this.time + 0.65 + this.rng() * 0.25;
    }
    while (p.path?.length > 1 && lineClear(p, p.path[1], this.map, 22))
      p.path.shift();
    if (p.path?.length && Math.hypot(p.x - p.path[0].x, p.y - p.path[0].y) < 22)
      p.path.shift();
    const next = p.path?.[0] || p;
    const angle = Math.atan2(next.y - p.y, next.x - p.x),
      dist = Math.hypot(next.x - p.x, next.y - p.y);
    const input = {
      x: dist > 8 ? Math.cos(angle) : 0,
      y: dist > 8 ? Math.sin(angle) : 0,
      sprint: threatening && p.stamina > 18,
      ax: Math.cos(angle),
      ay: Math.sin(angle),
    };
    const enemy = all
      .filter((q) => this.enemy(p, q))
      .sort(
        (a, b) =>
          Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y),
      )[0];
    if (enemy) {
      const d = Math.hypot(enemy.x - p.x, enemy.y - p.y) || 1;
      input.ax = (enemy.x - p.x) / d;
      input.ay = (enemy.y - p.y) / d;
      if (d < 300 && lineClear(p, enemy, this.map) && this.rng() < dt * 1.2)
        this.attack(p.id);
      if (d < 360 && p.ultimate >= 100) this.ultimate(p.id);
      if (p.monster && d < 220 && this.rng() < dt * 0.5) this.ability(p.id);
    }
    p.input = input;
    simulate(p, input, dt, this.map);
    if (this.mode === "lights" && !p.monster && !threatening) {
      if (this.checks.has(p.id)) {
        const c = this.checks.get(p.id);
        c.botMiss ??= this.rng() < 0.18;
        if (
          (this.time - c.start) / c.duration >=
          c.target + (c.botMiss ? 0.23 : 0)
        ) {
          this.skill(p.id);
          p.nextRepair = this.time + 1.8;
        }
      } else if (this.time >= p.nextRepair && this.rng() < dt * 1.8)
        this.interact(p.id);
    }
  }
  finish(result) {
    if (this.phase !== "playing") return;
    this.phase = "results";
    this.remaining = 9;
    this.result = result;
    this.winners = [...this.players.values()]
      .filter((p) => !p.monster)
      .sort((a, b) =>
        this.mode === "battle"
          ? b.kills - a.kills || a.deaths - b.deaths
          : b.survived - a.survived,
      )
      .slice(0, 3)
      .map((p) => ({
        name: p.name,
        color: p.color,
        time: Math.floor(p.survived),
        kills: p.kills,
        deaths: p.deaths,
      }));
    for (const p of this.players.values())
      if (!p.bot && this.time - p.joined > 10)
        this.onReward(p, 30 + (p.escaped ? 20 : 0));
    this.emit("results", { result, winners: this.winners });
  }
  tick(dt = 1 / 60) {
    this.time += dt;
    this.remaining -= dt;
    if (this.phase === "results") {
      if (this.remaining <= 0) this.newRound();
      return;
    }
    this.blackout = Math.max(0, this.blackout - dt);
    this.reveal = Math.max(0, this.reveal - dt);
    for (const p of this.players.values()) {
      if (p.bot) this.bot(p, dt);
      else {
        const next = p.queue.shift();
        if (next) {
          p.input = next;
          p.seq = next.seq;
        }
        if (this.time - p.lastInput > 0.2) p.input = { x: 0, y: 0 };
        simulate(p, p.input, dt, this.map);
      }
      if (!p.dead) {
        if (this.mode === "battle" || p.monster)
          p.ultimate = Math.min(100, p.ultimate + dt * 2.3);
        if (this.mode !== "battle" && !p.tagged && !p.monster) {
          p.survived += dt;
          p.score += dt;
        }
      }
    }
    if (this.mode === "tag") {
      for (const item of this.pickups) {
        if (item.respawn > 0) {
          item.respawn = Math.max(0, item.respawn - dt);
          if (!item.respawn)
            item.type =
              this.powers[Math.floor(this.rng() * this.powers.length)];
        }
      }
      for (const p of this.players.values())
        if (!p.power && !p.dead)
          for (const item of this.pickups)
            if (!item.respawn && Math.hypot(p.x - item.x, p.y - item.y) < 35) {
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
    if (this.mode === "battle")
      for (const p of this.players.values())
        if (p.dead && this.time >= p.respawnAt) {
          const kills = p.kills,
            deaths = p.deaths,
            ult = p.ultimate;
          this.reset(p, this.spawn());
          p.kills = kills;
          p.deaths = deaths;
          p.ultimate = ult;
          p.immune = 1.5;
        }
    for (const p of this.players.values()) {
      if (p.wallImpact && p.wallBonusPending) {
        p.wallBonusPending = false;
        p.wallImpact = false;
        const from = this.players.get(p.knockFrom);
        this.damage(from, p, 30, "wall");
        this.emit("shieldhit", {
          x: p.x,
          y: p.y,
          player: p.knockFrom,
          target: p.id,
          slam: true,
          damage: 30,
        });
      }
      if (Math.hypot(p.knockX || 0, p.knockY || 0) < 3)
        p.wallBonusPending = false;
      this.shieldContacts(p);
    }
    for (const bolt of this.projectiles) {
      const from = this.players.get(bolt.from),
        old = { x: bolt.x, y: bolt.y };
      bolt.x += bolt.vx * dt;
      bolt.y += bolt.vy * dt;
      bolt.life -= dt;
      if (!lineClear(old, bolt, this.map, 4)) bolt.life = 0;
      if (bolt.life > 0 && from)
        for (const q of this.players.values())
          if (
            this.enemy(from, q) &&
            Math.hypot(q.x - bolt.x, q.y - bolt.y) < 24
          ) {
            const distance = Math.hypot(from.x - q.x, from.y - q.y) || 1;
            if (
              q.chargeTime > 0 &&
              ((from.x - q.x) * q.chargeX + (from.y - q.y) * q.chargeY) /
                distance >
                0.2
            ) {
              bolt.life = 0;
              this.emit("block", { x: q.x, y: q.y });
              break;
            }
            if (bolt.kind !== "pulse")
              this.tethers.push({
                from: from.id,
                to: q.id,
                life: this.mode === "battle" ? 0.7 : 2.2,
              });
            this.damage(from, q, bolt.damage || 18, "projectile");
            from.ultimate = Math.min(100, from.ultimate + 8);
            bolt.life = 0;
            this.emit("tether", {
              player: from.id,
              target: q.id,
              x: q.x,
              y: q.y,
            });
            break;
          }
    }
    this.projectiles = this.projectiles.filter((b) => b.life > 0);
    this.tethers = this.tethers.filter((t) => {
      t.life -= dt;
      const a = this.players.get(t.from),
        b = this.players.get(t.to);
      if (
        !a ||
        !b ||
        a.dead ||
        b.dead ||
        t.life <= 0 ||
        Math.hypot(a.x - b.x, a.y - b.y) > 370 ||
        !lineClear(a, b, this.map)
      )
        return false;
      a.tetherSlow = 0.08;
      b.slow = 0.08;
      return true;
    });
    for (const f of this.fields) {
      f.life -= dt;
      const from = this.players.get(f.from);
      if (from)
        for (const p of this.players.values())
          if (
            this.enemy(from, p) &&
            Math.hypot(p.x - f.x, p.y - f.y) < f.radius
          )
            p.slow = 0.08;
    }
    this.fields = this.fields.filter((f) => f.life > 0);
    for (const d of this.decoys) {
      d.life -= dt;
      if (this.map.platformer)
        simulate(d, { x: d.fx < 0 ? -1 : 1 }, dt, this.map);
      else move(d, d.fx * 250 * dt, d.fy * 250 * dt, this.map);
    }
    this.decoys = this.decoys.filter((d) => d.life > 0);
    for (const [id, c] of this.checks) {
      const p = this.players.get(id),
        g = this.generators.find((g) => g.id === c.generator);
      if (!p || p.dead || Math.hypot(p.x - g.x, p.y - g.y) > 105)
        this.checks.delete(id);
      else if (this.time > c.start + c.duration + 0.2) {
        this.checks.delete(id);
        this.alert = { x: g.x, y: g.y, until: this.time + 7 };
        this.emit("repair", { x: g.x, y: g.y, player: id, success: false });
      }
    }
    if (this.mode === "tag") {
      const hunter = [...this.players.values()].find((p) => p.tagged);
      if (hunter && hunter.immune <= 0)
        for (const p of this.players.values())
          if (
            p !== hunter &&
            !p.dead &&
            p.immune <= 0 &&
            p.ghost <= 0 &&
            p.shield <= 0 &&
            Math.hypot(p.x - hunter.x, p.y - hunter.y) < RADIUS * 2 + 3 &&
            lineClear(p, hunter, this.map, 8)
          ) {
            hunter.tagged = false;
            hunter.immune = 2;
            p.tagged = true;
            p.immune = 1;
            hunter.tags++;
            hunter.score += 25;

            this.emit("tag", { from: hunter.id, to: p.id, x: p.x, y: p.y });
            break;
          }
    } else if (this.mode === "lights") {
      const alive = [...this.players.values()].filter(
        (p) => !p.monster && !p.dead,
      );
      if (!alive.length && this.players.size > 1)
        this.finish(this.escaped ? "Survivors escaped" : "Creature wins");
    }
    if (this.remaining <= 0)
      this.finish(
        this.mode === "lights"
          ? this.escaped
            ? "Survivors escaped"
            : "Creature wins"
          : "Round complete",
      );
  }
  snapshot(viewerId) {
    const viewer = this.players.get(viewerId);
    const living = [...this.players.values()].filter(
      (p) => !p.dead && !p.monster,
    );
    const focus = viewer?.dead
      ? living[viewer.spectateIndex % living.length || 0] || viewer
      : viewer;
    const vision =
      this.mode === "lights"
        ? focus?.monster
          ? 410
          : this.blackout > 0
            ? 145
            : 300
        : 9999;
    const visible = (p) =>
      this.mode !== "lights" ||
      !focus ||
      p.id === viewerId ||
      (!p.dead && Math.hypot(p.x - focus.x, p.y - focus.y) < vision + 35) ||
      (viewer?.monster && this.reveal > 0);
    const players = [...this.players.values()].filter(visible).map((p) => {
      const {
        queue,
        input,
        path,
        goal,
        fleeGoal,
        lastSeen,
        patrol,
        chargeHits,
        ...safe
      } = p;
      delete safe.nextPath;
      delete safe.goalUntil;
      delete safe.fleeUntil;
      return {
        ...safe,
        x: Math.round(p.x * 10) / 10,
        y: Math.round(p.y * 10) / 10,
        score: Math.floor(p.score),
        survived: Math.floor(p.survived),
      };
    });
    const checks = viewer && this.checks.get(viewer.id);
    return {
      type: "state",
      mode: this.mode,
      time: this.time,
      round: this.round,
      remaining: this.remaining,
      phase: this.phase,
      result: this.result,
      winners: this.winners || [],
      powers: this.powers,
      pickups: this.pickups.map((p) => ({
        ...p,
        respawn: Math.ceil(p.respawn),
      })),
      players,
      roster: [...this.players.values()].map(
        ({
          id,
          name,
          color,
          score,
          tags,
          bot,
          monster,
          dead,
          tagged,
          kills,
          deaths,
        }) => ({
          id,
          name,
          color,
          score: Math.floor(score),
          tags,
          bot,
          monster,
          dead,
          tagged,
          kills,
          deaths,
        }),
      ),
      projectiles: this.projectiles.filter(visible),
      tethers: this.tethers.filter(
        (t) =>
          players.some((p) => p.id === t.from) &&
          players.some((p) => p.id === t.to),
      ),
      fields: this.fields.filter(visible),
      decoys: this.decoys.filter(visible),
      generators: this.generators,
      exit: this.exitOpen ? this.exit : null,
      vision,
      focusId: focus?.id,
      check: checks ? { ...checks } : null,
      alert:
        viewer?.monster && this.alert?.until > this.time ? this.alert : null,
      blackout: this.blackout,
      hunt: !!viewer?.monster && this.reveal > 0,
      events: this.events
        .slice(-20)
        .filter(
          (e) =>
            e.x === undefined ||
            this.mode !== "lights" ||
            (focus && Math.hypot(e.x - focus.x, e.y - focus.y) < vision + 50) ||
            (e.type === "repair" && e.success === false && viewer?.monster),
        ),
    };
  }
}
