import {
  W,
  ARENAS,
  BOT_DAMAGE,
  PHASE_NAMES,
  H,
  CX,
  CY,
  KITS,
  DEFAULT_KITS,
  BOSSES,
  ATTACK_NAMES,
  COLORS,
  clamp,
  randomSource,
  cleanInput,
  confine,
  zoneContains,
} from "./public/boss-shared.js";
const botNames = ["Aster", "Vale", "Rune", "Iris", "Ash", "Nova"];
export class Arena {
  constructor({
    slots = 4,
    botFill = true,
    seed = (Math.random() * 2 ** 31) | 0,
    waiting = false,
    onUnlock = () => {},
  } = {}) {
    this.slots = clamp(Number(slots) || 4, 1, 6);
    this.botFill = botFill;
    this.random = randomSource(seed);
    this.players = new Map();
    this.onUnlock = onUnlock;
    this.time = 0;
    this.serial = 0;
    this.events = [];
    this.ascension = 0;
    this.reset(waiting);
    this.fillBots();
    if (!waiting && !this.boss) this.beginBoss();
  }
  emit(type, data = {}) {
    this.events.push({ id: ++this.serial, type, ...data });
    if (this.events.length > 36) this.events.shift();
  }
  reset(waiting = false) {
    this.stage = 0;
    this.phase = waiting ? "lobby" : "playing";
    this.boss = null;
    this.zones = [];
    this.projectiles = [];
    this.fields = [];
    this.adds = [];
    this.cinematic = null;
    this.kills = 0;
    this.scars = [];
    this.ready = [];
    this.battleTime = 0;
    for (const p of this.players.values()) this.spawn(p);
    if (!waiting && this.players.size) this.beginBoss();
  }
  start() {
    if (this.phase === "lobby") {
      this.phase = "playing";
      this.beginBoss();
    }
  }
  addPlayer(id, name = "Challenger", color = COLORS[0], bot = false) {
    const p = {
      id,
      name:
        typeof name === "string"
          ? name.replace(/[<>\x00-\x1f]/g, "").slice(0, 18) || "Challenger"
          : "Challenger",
      color:
        typeof color === "string" && /^#[a-f\d]{6}$/i.test(color)
          ? color
          : COLORS[this.players.size % 6],
      bot,
      kit: DEFAULT_KITS[this.players.size % 3],
      baseKit: DEFAULT_KITS[this.players.size % 3],
      unlocks: [],
      input: cleanInput(),
      last: cleanInput(),
    };
    this.players.set(id, p);
    this.spawn(p);
    return p;
  }
  spawn(p) {
    if (DEFAULT_KITS.includes(p.kit)) p.baseKit = p.kit;
    else p.baseKit ??= "swordsman";
    const i = [...this.players.keys()].indexOf(p.id),
      a = (i - 2.5) * 0.35;
    p.x = CX + Math.sin(a) * 330;
    p.y = CY + 230 + Math.cos(a) * 30;
    const k = KITS[p.kit];
    Object.assign(p, {
      hp: k.hp,
      maxHp: k.hp,
      shield: 0,
      stamina: 100,
      energy: 0,
      down: 0,
      dead: false,
      revive: 0,
      inv: 2,
      aim: -Math.PI / 2,
      attackCd: 0,
      dashCd: 0,
      cooldowns: [0, 0, 0],
      castUntil: 0,
      guard: false,
      slowUntil: 0,
      swapCd: 0,
      aiNext: 0,
      aiGoal: null,
      terrainHitAt: 0,
      last: cleanInput(),
    });
  }
  fillBots() {
    let b = [...this.players.values()].filter((p) => p.bot);
    const needed = this.botFill
      ? Math.max(
          0,
          this.slots - [...this.players.values()].filter((p) => !p.bot).length,
        )
      : 0;
    while (b.length > needed) this.players.delete(b.pop().id);
    while (b.length < needed) {
      let i = 0;
      while (this.players.has("bot" + i)) i++;
      b.push(this.addPlayer("bot" + i, botNames[i % 6], COLORS[i % 6], true));
    }
  }
  join(id, name, color) {
    const b = [...this.players.values()].find((p) => p.bot);
    if (b) this.players.delete(b.id);
    const p = this.addPlayer(id, name, color);
    this.fillBots();
    return p;
  }
  remove(id) {
    this.players.delete(id);
    this.ready = this.ready.filter((x) => x !== id);
    this.fillBots();
  }
  equip(id, kit) {
    const p = this.players.get(id);
    if (
      !p ||
      !Object.hasOwn(KITS, kit) ||
      (!DEFAULT_KITS.includes(kit) && !p.unlocks.includes(kit)) ||
      p.kit === kit
    )
      return false;
    if (this.phase === "playing") {
      if (p.down || p.dead || p.swapCd > 0 || this.cinematic) return false;
      p.kit = kit;
      if (DEFAULT_KITS.includes(kit)) p.baseKit = kit;
      p.maxHp = KITS[kit].hp;
      p.hp = Math.min(p.hp, p.maxHp);
      p.cooldowns = p.cooldowns.map((n) => Math.max(n, 3));
      p.attackCd = Math.max(p.attackCd, 0.5);
      p.swapCd = 8;
      this.emit("equip", { x: p.x, y: p.y, kind: kit, color: KITS[kit].color });
      return true;
    }
    if (!["lobby", "camp", "won", "lost"].includes(this.phase)) return false;
    p.kit = kit;
    this.spawn(p);
    return true;
  }
  beginBoss() {
    const spec = BOSSES[this.stage],
      scale = 0.7 + 0.32 * Math.max(1, this.players.size),
      hp = Math.round(spec.hp * scale * (1 + this.ascension * 0.3));
    this.boss = {
      id: spec.id,
      name: spec.name,
      x: CX,
      y: CY - 100,
      hp,
      maxHp: hp,
      phase: 1,
      phases: spec.phases,
      attackTimer: 2.2,
      sequence: 0,
      phaseHp: hp / spec.phases,
      phaseMaxHp: hp / spec.phases,
      phaseName: PHASE_NAMES[spec.id][0],
      angle: Math.PI / 2,
      inv: 0.6,
      charge: null,
      vx: 0,
      vy: 0,
      taunt: null,
    };
    this.phase = "playing";
    this.scars = [];
    this.zones = [];
    this.fields = [];
    this.projectiles = [];
    this.adds = [];
    this.battleTime = 0;
    this.cinematic = {
      title: spec.name,
      subtitle: spec.subtitle,
      remaining: 3,
      duration: 3,
    };
    this.emit("intro", { boss: spec.id });
  }
  damage(p, n, source = { x: CX, y: CY }) {
    if (p.dead || p.down || p.inv > 0) return;
    const k = KITS[p.kit];
    if (
      !["lava", "rift", "arc"].includes(source.kind) &&
      p.guard &&
      p.stamina > 5 &&
      Math.cos(Math.atan2(source.y - p.y, source.x - p.x) - p.aim) > 0.1
    ) {
      p.stamina = Math.max(0, p.stamina - 18);
      n *= p.kit === "defender" ? 0.18 : 0.4;
      this.emit("guard", { x: p.x, y: p.y, color: k.color });
    }
    const absorb = Math.min(n, p.shield);
    p.shield -= absorb;
    p.energy = clamp(p.energy + absorb * 0.25, 0, 100);
    n -= absorb;
    p.hp = Math.max(0, p.hp - n);
    if (n > 0 && source.kind === "frost") p.slowUntil = this.time + 1.4;
    p.inv = 0.35;
    this.emit("hurt", { x: p.x, y: p.y, color: k.color });
    if (p.hp === 0) {
      p.down = 30;
      p.revive = 0;
      this.emit("down", { x: p.x, y: p.y, name: p.name });
    }
  }
  hit(target, n, owner) {
    const attacker = this.players.get(owner);
    if (attacker?.bot) n *= BOT_DAMAGE;
    if (
      target.hp <= 0 ||
      (target === this.boss && target.inv > 0) ||
      this.phase !== "playing"
    )
      return;
    target.hp = Math.max(0, target.hp - n);
    const p = this.players.get(owner);
    if (p) p.energy = clamp(p.energy + n * 0.065 * (p.bot ? 0.6 : 1), 0, 100);
    this.emit("hit", {
      x: target.x,
      y: target.y,
      damage: Math.round(n),
      color: p ? KITS[p.kit].color : "#ddd",
    });
    if (target.hp === 0) {
      if (target === this.boss) this.clearBoss();
      else {
        this.kills++;
        this.emit("shatter", {
          x: target.x,
          y: target.y,
          color: BOSSES[this.stage].color,
        });
      }
    }
  }
  clearBoss() {
    const id = this.boss.id;
    for (const p of this.players.values()) {
      if (!p.unlocks.includes(id)) {
        p.unlocks.push(id);
        if (!p.bot) this.onUnlock(p, id);
      }
      this.spawn(p);
    }
    this.zones = [];
    this.projectiles = [];
    this.fields = [];
    this.adds = [];
    this.kills++;
    this.phase = this.stage === BOSSES.length - 1 ? "won" : "camp";
    this.campTime = 22;
    this.ready = [];
    this.cinematic = {
      title: "BOSS DEFEATED",
      subtitle: "Moveset unlocked: " + KITS[id].name,
      remaining: 3,
      duration: 3,
    };
    this.emit("bossdeath", {
      x: this.boss.x,
      y: this.boss.y,
      color: BOSSES[this.stage].color,
      boss: id,
    });
  }
  readyUp(id) {
    if (
      this.phase === "camp" &&
      this.players.has(id) &&
      !this.ready.includes(id)
    )
      this.ready.push(id);
  }
  nextBoss() {
    if (this.stage >= BOSSES.length - 1) return;
    this.stage++;
    for (const p of this.players.values()) this.spawn(p);
    this.beginBoss();
  }
  ascend() {
    this.ascension++;
    this.reset();
  }
  aimPoint(p) {
    const i = p.input,
      dx = i.aimX - p.x,
      dy = i.aimY - p.y,
      d = Math.hypot(dx, dy) || 1;
    return {
      x: p.x + (dx / d) * Math.min(d, 720),
      y: p.y + (dy / d) * Math.min(d, 720),
    };
  }
  pulse(p, x, y, r, damage, type = "pulse", delay = 0.25) {
    this.fields.push({
      id: ++this.serial,
      x,
      y,
      r,
      damage,
      owner: p.id,
      shape:
        type === "shield-wave"
          ? "beam"
          : type === "riposte"
            ? "cone"
            : "circle",
      length: 380,
      width: 120,
      at: this.time + delay,
      kind: type,
      angle: p.aim,
      kit: p.kit,
      color: KITS[p.kit].color,
    });
    this.emit("spell", {
      x,
      y,
      r,
      kind: type,
      angle: p.aim,
      kit: p.kit,
      color: KITS[p.kit].color,
      delay,
      angle: p.aim,
      kit: p.kit,
    });
  }
  projectile(p, damage, speed = 750, pierce = 1, angle = p.aim, kind = "bolt") {
    this.projectiles.push({
      id: ++this.serial,
      x: p.x + Math.cos(angle) * 22,
      y: p.y + Math.sin(angle) * 22,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1.5,
      damage,
      owner: p.id,
      pierce,
      hit: [],
      kind,
      color: KITS[p.kit].color,
    });
  }
  attack(p) {
    if (p.attackCd > 0 || p.down || p.dead) return;
    const k = KITS[p.kit];
    p.attackCd = k.attack * (p.bot ? 1.4 : 1);
    p.castUntil = this.time + 0.2;
    if (k.ranged)
      this.projectile(
        p,
        k.damage,
        750,
        1,
        p.aim,
        p.kit === "frost"
          ? "ice-shard"
          : p.kit === "storm"
            ? "static-bolt"
            : "arcane-orb",
      );
    else {
      this.emit("slash", {
        x: p.x,
        y: p.y,
        angle: p.aim,
        r: k.range,
        color: k.color,
        kind: p.kit,
        combo: (p.combo = (p.combo || 0) + 1) % 3,
      });
      for (const t of [this.boss, ...this.adds])
        if (
          t &&
          t.hp > 0 &&
          Math.hypot(t.x - p.x, t.y - p.y) <
            k.range + (t === this.boss ? 70 : 16) &&
          Math.cos(Math.atan2(t.y - p.y, t.x - p.x) - p.aim) > 0.15
        )
          this.hit(t, k.damage, p.id);
    }
  }
  shield(p, amount, r = 250) {
    for (const q of this.players.values())
      if (!q.down && !q.dead && Math.hypot(q.x - p.x, q.y - p.y) < r) {
        q.shield = Math.min(180, q.shield + amount);
        this.emit("ward", { x: q.x, y: q.y, color: KITS[p.kit].color });
      }
    p.energy = clamp(p.energy + 12, 0, 100);
  }
  blink(p, damage = 0) {
    const x = p.x,
      y = p.y;
    p.x += Math.cos(p.aim) * 250;
    p.y += Math.sin(p.aim) * 250;
    confine(p);
    p.inv = 0.4;
    this.emit("blink", { x, y, x2: p.x, y2: p.y, color: KITS[p.kit].color });
    if (damage) this.pulse(p, p.x, p.y, 110, damage, "fire", 0.1);
  }
  skill(p, index) {
    if (p.cooldowns[index] > 0 || p.down || p.dead || this.phase !== "playing")
      return false;
    const k = KITS[p.kit],
      point = this.aimPoint(p),
      front = {
        x: p.x + Math.cos(p.aim) * 145,
        y: p.y + Math.sin(p.aim) * 145,
      };
    p.cooldowns[index] = k.skills[index].cooldown * (p.bot ? 1.3 : 1);
    p.castUntil = this.time + 0.35;
    this.emit("cast", { x: p.x, y: p.y, color: k.color, kind: p.kit });
    if (p.kit === "swordsman") {
      if (index === 0) this.projectile(p, 90, 1000, 5, p.aim, "crescent");
      if (index === 1) this.pulse(p, front.x, front.y, 165, 125, "whirl");
      if (index === 2) {
        p.shield = Math.min(180, p.shield + 50);
        this.pulse(p, front.x, front.y, 180, 85, "riposte");
      }
    }
    if (p.kit === "magician") {
      if (index === 0)
        for (let i = -2; i <= 2; i++) {
          const sx = p.x + Math.cos(p.aim + Math.PI / 2) * i * 15,
            sy = p.y + Math.sin(p.aim + Math.PI / 2) * i * 15,
            angle = Math.atan2(point.y - sy, point.x - sx);
          this.projectile(p, 30, 800, 1, angle, "arcane-orb");
          const q = this.projectiles.at(-1);
          q.x = sx + Math.cos(angle) * 22;
          q.y = sy + Math.sin(angle) * 22;
        }
      if (index === 1) this.blink(p);
      if (index === 2) {
        for (const q of this.players.values())
          if (
            !q.dead &&
            !q.down &&
            Math.hypot(q.x - point.x, q.y - point.y) < 245
          )
            q.hp = Math.min(q.maxHp, q.hp + 38);
        this.pulse(p, point.x, point.y, 245, 65, "heal");
        p.energy = clamp(p.energy + 15, 0, 100);
      }
    }
    if (p.kit === "defender") {
      if (index === 0) {
        p.shield = Math.min(180, p.shield + 75);
        this.boss.taunt = { id: p.id, until: this.time + 6 };
        this.pulse(p, front.x, front.y, 180, 60, "taunt");
      }
      if (index === 1) this.shield(p, 45);
      if (index === 2) {
        p.shield = Math.min(180, p.shield + 70);
        this.pulse(p, front.x, front.y, 185, 105, "shield-wave");
      }
    }
    if (p.kit === "ember") {
      if (index === 0) this.projectile(p, 105, 950, 4, p.aim, "fire");
      if (index === 1) this.blink(p, 85);
      if (index === 2) this.pulse(p, point.x, point.y, 200, 150, "inferno");
    }
    if (p.kit === "frost") {
      if (index === 0) this.projectile(p, 115, 1000, 4, p.aim, "frost");
      if (index === 1) this.shield(p, 45);
      if (index === 2) this.pulse(p, point.x, point.y, 220, 155, "ice-spikes");
    }
    if (p.kit === "storm") {
      if (index === 0) {
        const targets = [this.boss, ...this.adds].filter((t) => t && t.hp > 0),
          first = targets
            .filter((t) => Math.hypot(t.x - point.x, t.y - point.y) < 85)
            .sort(
              (a, b) =>
                Math.hypot(a.x - point.x, a.y - point.y) -
                Math.hypot(b.x - point.x, b.y - point.y),
            )[0];
        this.emit("arc", {
          x: p.x,
          y: p.y,
          x2: first?.x ?? point.x,
          y2: first?.y ?? point.y,
          color: k.color,
        });
        if (first) {
          this.hit(first, 95, p.id);
          for (const t of targets
            .filter(
              (t) =>
                t !== first && Math.hypot(t.x - first.x, t.y - first.y) < 180,
            )
            .slice(0, 2)) {
            this.hit(t, 55, p.id);
            this.emit("arc", {
              x: first.x,
              y: first.y,
              x2: t.x,
              y2: t.y,
              color: k.color,
            });
          }
        }
      }
      if (index === 1) this.blink(p);
      if (index === 2)
        for (let i = 0; i < 4; i++)
          this.pulse(
            p,
            point.x,
            point.y,
            200,
            45,
            "storm-pylon",
            0.3 + i * 0.5,
          );
    }
    if (p.kit === "eclipse") {
      if (index === 0) this.projectile(p, 120, 900, 5, p.aim, "void");
      if (index === 1) this.pulse(p, point.x, point.y, 165, 140, "void");
      if (index === 2) {
        this.shield(p, 50);
        p.inv = 0.4;
      }
    }
    return true;
  }
  ultimate(p) {
    if (p.energy < 100 || p.dead || p.down || this.phase !== "playing")
      return false;
    p.energy = 0;
    const point = this.aimPoint(p),
      color = KITS[p.kit].color;
    this.emit("ultimate", {
      x: p.x,
      y: p.y,
      x2: point.x,
      y2: point.y,
      color,
      name: KITS[p.kit].ultimate.name,
    });
    if (p.kit === "defender") {
      this.shield(p, 100, 6000);
      for (const q of this.players.values())
        if (!q.dead && !q.down) q.hp = Math.min(q.maxHp, q.hp + 45);
      p.energy = 0;
    } else if (p.kit === "swordsman") {
      for (let i = 0; i < 6; i++)
        this.pulse(p, point.x, point.y, 190, 70, "slash", 0.2 + i * 0.15);
    } else if (p.kit === "frost" || p.kit === "eclipse") {
      for (let i = 0; i < 6; i++)
        this.pulse(
          p,
          point.x,
          point.y,
          210,
          70,
          p.kit === "frost" ? "frost" : "void",
          0.4 + i * 0.35,
        );
    } else if (p.kit === "storm") {
      this.pulse(p, point.x, point.y, 300, 370, "thunderstrike", 0.5);
      for (const q of this.players.values()) q.hasteUntil = this.time + 7;
    } else
      this.pulse(
        p,
        point.x,
        point.y,
        230,
        430,
        p.kit === "ember" ? "meteor" : "arcane",
        1.1,
      );
    return true;
  }
  zone(shape, x, y, options = {}) {
    const z = {
      id: ++this.serial,
      shape,
      x,
      y,
      r: 85,
      damage: 30,
      at: this.time + 1.3,
      color: BOSSES[this.stage].color,
      kind: this.boss.id,
      ...options,
    };
    z.warn = Math.max(0.1, z.at - this.time);
    this.zones.push(z);
    return z;
  }
  bossTarget() {
    const b = this.boss;
    if (!b) return null;
    const alive = (p) => p && !p.down && !p.dead;
    const taunt =
      b.taunt?.until > this.time ? this.players.get(b.taunt.id) : null;
    if (alive(taunt)) {
      b.targetId = taunt.id;
      b.targetUntil = Math.max(b.taunt.until, this.time + 4);
      return taunt;
    }
    const current = this.players.get(b.targetId);
    if (alive(current) && b.targetUntil > this.time) return current;
    const living = [...this.players.values()].filter(alive);
    const humans = living.filter((p) => !p.bot);
    const candidates = humans.length ? humans : living;
    candidates.sort(
      (p, q) =>
        Math.hypot(p.x - b.x, p.y - b.y) - Math.hypot(q.x - b.x, q.y - b.y),
    );
    const next =
      candidates.length > 1 && candidates[0]?.id === b.targetId
        ? candidates[1]
        : candidates[0];
    b.targetId = next?.id || null;
    b.targetUntil = this.time + 12;
    return next || null;
  }
  bossAttack() {
    const b = this.boss,
      live = [...this.players.values()].filter((p) => !p.dead && !p.down);
    if (!live.length) return;
    const p = this.bossTarget(),
      phase = b.phase,
      n = b.sequence++ % 8;
    b.angle = Math.atan2(p.y - b.y, p.x - b.x);
    b.attackTimer = Math.max(1.75, 3.25 - phase * 0.25 - this.ascension * 0.06);
    this.attackName = ATTACK_NAMES[b.id][n];
    this.attackUntil = this.time + 2;
    this.emit("bossmove", {
      name: this.attackName,
      x: b.x,
      y: b.y,
      color: BOSSES[this.stage].color,
    });
    if (n === 0 && b.id === "ember") {
      b.motion = "cleave";
      b.motionUntil = this.time + 1.35;
      this.zone("cone", b.x, b.y, {
        angle: b.angle,
        r: 430,
        spread: 0.65,
        at: this.time + 0.8,
        damage: 35,
      });
      if (phase > 1)
        this.zone("cone", b.x, b.y, {
          angle: b.angle + 0.7,
          r: 450,
          spread: 0.6,
          at: this.time + 1.25,
          damage: 32,
        });
      return;
    }
    if (n === 0 && b.id === "frost") {
      for (let i = -1; i <= 1; i++) {
        const side = b.angle + Math.PI / 2,
          offset = i * 160;
        this.zone(
          "beam",
          b.x + Math.cos(b.angle) * 420 + Math.cos(side) * offset,
          b.y + Math.sin(b.angle) * 420 + Math.sin(side) * offset,
          {
            angle: b.angle,
            length: 1050,
            width: 90,
            at: this.time + 1.05 + Math.abs(i) * 0.25,
            damage: 30,
          },
        );
      }
      return;
    }
    if (n === 0 && b.id === "storm") {
      for (const target of [p])
        for (let i = 0; i < Math.min(phase, 2); i++)
          this.zone("circle", target.x + (i ? 95 : 0), target.y, {
            r: 75,
            at: this.time + 0.8 + i * 0.45,
            damage: 27,
          });
      return;
    }
    if (n === 0 && b.id === "eclipse") {
      for (let i = 0; i < 2; i++)
        this.zone(
          "circle",
          clamp(p.x + (i ? 160 : -160), 220, W - 220),
          clamp(p.y + (i ? 80 : -80), 230, H - 200),
          { r: 125, at: this.time + 1.4, damage: 34 },
        );
      return;
    }
    if (n === 0) {
      for (let i = 0; i < 2 + phase; i++)
        this.zone(
          "circle",
          clamp(p.x + (this.random() - 0.5) * 330, 220, W - 220),
          clamp(p.y + (this.random() - 0.5) * 280, 230, H - 220),
          {
            r: 65 + phase * 7,
            at: this.time + 0.82 + i * 0.14,
            damage: 28 + phase * 3,
          },
        );
    }
    if (n === 1 || n === 2) {
      const count = n === 1 ? 4 + phase : 14 + phase * 2,
        hole = Math.floor(this.random() * count);
      for (let i = 0; i < count; i++) {
        if (
          n === 2 &&
          (i === hole || i === (hole + 1) % count || i === (hole + 2) % count)
        )
          continue;
        const a =
          n === 1
            ? b.angle + (i - (count - 1) / 2) * 0.13
            : (i * Math.PI * 2) / count;
        this.projectiles.push({
          id: ++this.serial,
          x: b.x,
          y: b.y,
          vx: Math.cos(a) * (285 + phase * 35),
          vy: Math.sin(a) * (285 + phase * 35),
          life: 3.4,
          damage: 22 + phase * 2,
          enemy: true,
          kind: b.id,
          color: BOSSES[this.stage].color,
        });
      }
    }
    if (n === 3)
      this.zone(
        "beam",
        b.x + Math.cos(b.angle) * 220,
        b.y + Math.sin(b.angle) * 220,
        {
          angle: b.angle,
          length: 1150,
          width: 65 + phase * 10,
          at: this.time + 0.85,
          damage: 36,
        },
      );
    if (n === 4) {
      const tx = clamp(p.x, 220, W - 220),
        ty = clamp(p.y, 240, H - 220),
        angle = Math.atan2(ty - b.y, tx - b.x);
      this.zone("beam", (b.x + tx) / 2, (b.y + ty) / 2, {
        angle,
        length: Math.hypot(tx - b.x, ty - b.y) + 100,
        width: 90,
        at: this.time + 0.85,
        damage: 28,
      });
      b.charge = { x: tx, y: ty, at: this.time + 1 };
    }
    if (n === 5 && this.adds.length < 6)
      for (let i = 0; i < Math.min(3, 1 + phase) && this.adds.length < 6; i++) {
        const a = (i * Math.PI * 2) / (2 + phase);
        this.adds.push({
          id: "echo" + ++this.serial,
          x: clamp(b.x + Math.cos(a) * 220, 200, W - 200),
          y: clamp(b.y + Math.sin(a) * 220, 220, H - 200),
          hp: b.id === "frost" ? 120 : 85,
          maxHp: b.id === "frost" ? 120 : 85,
          type: b.id === "frost" ? "crystal" : "echo",
          attack: 1.5 + i * 0.2,
        });
      }
    if (n === 6) {
      const safes = live.map((q) => ({
        x: clamp(q.x + (this.random() - 0.5) * 130, 240, W - 240),
        y: clamp(q.y + (this.random() - 0.5) * 130, 260, H - 240),
        r: 135 - phase * 8,
      }));
      const first = safes[0];
      this.zone("donut", CX, CY, {
        r: 5000,
        safeX: first.x,
        safeY: first.y,
        safeR: first.r,
        safes,
        at: this.time + 1.9,
        damage: 50,
      });
    }
    if (n === 7) {
      for (const a of [b.angle, b.angle + Math.PI / 2])
        this.zone("beam", CX, CY, {
          angle: a,
          length: 4100,
          width: 70,
          at: this.time + 1.05,
          damage: 35,
        });
      if (phase >= 2)
        for (let i = 0; i < phase; i++)
          this.zone("circle", p.x + (i - 1) * 110, p.y, {
            r: 55,
            at: this.time + 1.3 + i * 0.16,
            damage: 25,
          });
    }
  }
  bot(p, dt) {
    if (p.aiNext > this.time && p.aiGoal) {
      p.input = cleanInput();
      p.input.revive = !!p.aiRevive;
      const dx = p.aiGoal.x - p.x,
        dy = p.aiGoal.y - p.y,
        d = Math.hypot(dx, dy) || 1;
      if (d > 18) {
        const speed =
          KITS[p.kit].speed * 0.95 * (p.slowUntil > this.time ? 0.7 : 1);
        p.x += (dx / d) * speed * dt;
        p.y += (dy / d) * speed * dt;
      }
      if (p.aiAttack) this.attack(p);
      return;
    }
    p.aiNext = this.time + 0.42;
    const b = this.boss,
      k = KITS[p.kit],
      down = [...this.players.values()].find(
        (q) => q !== p && q.down && !q.dead,
      );
    p.input = cleanInput();
    p.input.aim = Math.atan2(b.y - p.y, b.x - p.x);
    p.aim = p.input.aim;
    p.input.aimX = b.x;
    p.input.aimY = b.y;
    let goal = null;
    const zone = this.zones.find(
      (z) => !z.done && z.at - this.time < 1.2 && zoneContains(z, p),
    );
    if (zone) {
      if (zone.shape === "donut")
        goal = (zone.safes || [{ x: zone.safeX, y: zone.safeY }])
          .slice()
          .sort(
            (a, b) =>
              Math.hypot(a.x - p.x, a.y - p.y) -
              Math.hypot(b.x - p.x, b.y - p.y),
          )[0];
      else if (zone.shape === "beam") {
        const normal = zone.angle + Math.PI / 2,
          side =
            (p.x - zone.x) * Math.cos(normal) +
              (p.y - zone.y) * Math.sin(normal) >=
            0
              ? 1
              : -1;
        goal = {
          x: p.x + Math.cos(normal) * side * 170,
          y: p.y + Math.sin(normal) * side * 170,
        };
      } else {
        const a = Math.atan2(p.y - zone.y, p.x - zone.x);
        goal = { x: p.x + Math.cos(a) * 180, y: p.y + Math.sin(a) * 180 };
      }
    } else if (down) {
      goal = down;
      p.input.revive = Math.hypot(p.x - down.x, p.y - down.y) < 70;
    } else {
      const distance = k.ranged ? 300 : 95,
        a =
          Number(p.id.replace(/\D/g, "") || 0) * 2.39996 +
          Math.sin(this.time * 0.15) * 0.2;
      goal = {
        x: b.x + Math.cos(a) * distance,
        y: b.y + Math.sin(a) * distance,
      };
    }
    p.aiGoal = goal;
    p.aiRevive = p.input.revive;
    p.aiAttack =
      !p.input.revive &&
      (k.ranged || Math.hypot(b.x - p.x, b.y - p.y) < k.range + 45);
    if (goal) {
      const x = goal.x - p.x,
        y = goal.y - p.y,
        d = Math.hypot(x, y) || 1;
      if (d > 15) {
        p.x +=
          (x / d) * k.speed * 0.95 * (p.slowUntil > this.time ? 0.7 : 1) * dt;
        p.y +=
          (y / d) * k.speed * 0.95 * (p.slowUntil > this.time ? 0.7 : 1) * dt;
      }
    }
    if (!p.input.revive) {
      if (k.ranged || Math.hypot(b.x - p.x, b.y - p.y) < k.range + 45)
        this.attack(p);
      if (!zone) {
        for (let i = 0; i < 3; i++)
          if (p.cooldowns[i] <= 0) {
            const ally =
              p.kit === "magician" && i === 2
                ? [...this.players.values()]
                    .filter((q) => !q.down && !q.dead && q.hp / q.maxHp < 0.7)
                    .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0]
                : null;
            if (ally) {
              p.input.aimX = ally.x;
              p.input.aimY = ally.y;
            }
            this.skill(p, i);
            p.input.aimX = b.x;
            p.input.aimY = b.y;
            break; // Stagger companion casts instead of firing every skill together.
          }
        if (p.energy >= 100) this.ultimate(p);
      }
    }
  }
  step(dt) {
    if (this.phase === "lobby") return;
    if (this.cinematic) {
      this.cinematic.remaining -= dt;
      if (this.cinematic.remaining > 0) return;
      this.cinematic = null;
    }
    if (this.phase === "camp") {
      this.campTime -= dt;
      const humans = [...this.players.values()].filter((p) => !p.bot);
      if (
        this.campTime <= 0 ||
        (this.campTime < 19 &&
          humans.length &&
          humans.every((p) => this.ready.includes(p.id)))
      )
        this.nextBoss();
      return;
    }
    if (this.phase !== "playing" || !this.boss) return;
    this.time += dt;
    this.battleTime += dt;
    const b = this.boss;
    b.inv = Math.max(0, b.inv - dt);
    const spec = BOSSES[this.stage],
      newPhase = Math.min(
        spec.phases,
        1 + Math.floor((1 - b.hp / b.maxHp) * spec.phases),
      );
    b.phaseMaxHp = b.maxHp / spec.phases;
    b.phaseHp = Math.max(
      0,
      b.hp - (b.maxHp * (spec.phases - newPhase)) / spec.phases,
    );
    b.phaseName = PHASE_NAMES[b.id][newPhase - 1];
    if (newPhase > b.phase) {
      b.phase = newPhase;
      b.inv = 1.4;
      b.attackTimer = 1.8;
      this.zones = [];
      this.projectiles = this.projectiles.filter((q) => !q.enemy);
      this.emit("phase", { x: b.x, y: b.y, color: spec.color, phase: b.phase });
    }
    for (const p of this.players.values()) {
      if (p.dead) continue;
      if (p.down) {
        if (this.time - (p.helpAt || 0) > 0.2) p.revive = 0;
        p.down -= dt;
        if (p.down <= 0) {
          p.down = 0;
          p.dead = true;
        }
        continue;
      }
      p.inv = Math.max(0, p.inv - dt);
      p.attackCd = Math.max(0, p.attackCd - dt);
      p.dashCd = Math.max(0, p.dashCd - dt);
      p.swapCd = Math.max(0, (p.swapCd || 0) - dt);
      p.cooldowns = p.cooldowns.map((n) => Math.max(0, n - dt));
      p.energy = clamp(p.energy + dt * 0.7, 0, 100);
      p.stamina = clamp(p.stamina + dt * (p.input.guard ? -12 : 25), 0, 100);
      if (p.bot) this.bot(p, dt);
      else {
        const i = p.input,
          k = KITS[p.kit];
        p.aim = i.aim;
        p.guard = i.guard;
        const x = Number(i.right) - Number(i.left),
          y = Number(i.down) - Number(i.up),
          d = Math.hypot(x, y) || 1,
          speed =
            k.speed *
            1.15 *
            (p.slowUntil > this.time ? 0.7 : 1) *
            (i.guard ? 0.55 : 1) *
            (p.hasteUntil > this.time ? 1.2 : 1);
        p.x += (x / d) * speed * dt;
        p.y += (y / d) * speed * dt;
        if (i.dash && !p.last.dash && p.dashCd <= 0 && p.stamina >= 40) {
          const a = Math.hypot(x, y) ? Math.atan2(y, x) : p.aim;
          p.x += Math.cos(a) * 260;
          p.y += Math.sin(a) * 260;
          p.inv = 0.28;
          p.stamina -= 40;
          p.dashCd = 1.1;
          this.emit("blink", {
            x: p.x - Math.cos(a) * 210,
            y: p.y - Math.sin(a) * 210,
            x2: p.x,
            y2: p.y,
            color: k.color,
          });
        }
        if (i.attack || (i.autoFire && !i.guard && !i.revive)) this.attack(p);
        for (let n = 0; n < 3; n++)
          if (i["skill" + (n + 1)] && !p.last["skill" + (n + 1)])
            this.skill(p, n);
        if (i.ultimate && !p.last.ultimate) this.ultimate(p);
        p.last = { ...i };
      }
      if (
        b.id === "eclipse" &&
        b.phase >= 3 &&
        this.zones.some((z) => !z.done && z.shape === "donut")
      ) {
        const angle = Math.atan2(b.y - p.y, b.x - p.x);
        p.x += Math.cos(angle) * 25 * dt;
        p.y += Math.sin(angle) * 25 * dt;
      }
      for (const terrain of ARENAS[this.stage].hazards) {
        if (!zoneContains(terrain, p)) continue;
        if (terrain.kind === "ice")
          p.slowUntil = Math.max(p.slowUntil || 0, this.time + 0.15);
        if (terrain.kind === "rift") {
          const a = Math.atan2(p.y - terrain.y, p.x - terrain.x);
          p.x = terrain.x + Math.cos(a) * (terrain.r + 24);
          p.y = terrain.y + Math.sin(a) * (terrain.r + 24);
        }
        if (
          terrain.kind === "lava" ||
          terrain.kind === "rift" ||
          (terrain.kind === "arc" && this.time % 8 > 6.6)
        ) {
          if ((p.terrainHitAt || 0) < this.time) {
            this.damage(p, terrain.kind === "arc" ? 23 : 16, terrain);
            p.terrainHitAt = this.time + 0.9;
          }
        }
      }
      confine(p);
      if (p.input.revive) {
        const q = [...this.players.values()].find(
          (q) =>
            q !== p &&
            q.down &&
            !q.dead &&
            Math.hypot(q.x - p.x, q.y - p.y) < 75,
        );
        if (q) {
          q.helpAt = this.time;
          q.revive += dt;
          if (q.revive >= 2.5) {
            q.down = 0;
            q.hp = q.maxHp * 0.5;
            q.inv = 2;
            q.revive = 0;
            this.emit("revive", { x: q.x, y: q.y, color: KITS[q.kit].color });
          }
        }
      }
    }
    if (this.phase !== "playing") return;
    if (b.charge) {
      if (b.id === "storm" && this.time >= b.charge.at) {
        this.emit("blink", {
          x: b.x,
          y: b.y,
          x2: b.charge.x,
          y2: b.charge.y,
          color: spec.color,
        });
        b.x = b.charge.x;
        b.y = b.charge.y;
        b.charge = null;
      } else if (this.time >= b.charge.at) {
        const dx = b.charge.x - b.x,
          dy = b.charge.y - b.y,
          d = Math.hypot(dx, dy) || 1;
        b.x += (dx / d) * Math.min(d, 1400 * dt);
        b.y += (dy / d) * Math.min(d, 1400 * dt);
        if (d < 15) b.charge = null;
      }
    } else {
      const target = this.bossTarget();
      if (target) {
        b.angle = Math.atan2(target.y - b.y, target.x - b.x);
        const distance = Math.hypot(target.x - b.x, target.y - b.y),
          preferred =
            b.id === "ember"
              ? 155
              : b.id === "frost"
                ? 310
                : b.id === "storm"
                  ? 240
                  : 280,
          speed =
            b.id === "ember"
              ? 180
              : b.id === "frost"
                ? 140
                : b.id === "storm"
                  ? 235
                  : 170,
          side = Math.sin(this.time * 0.7 + b.phase) > 0 ? 1 : -1;
        const forward =
            distance > preferred ? 1 : distance < preferred - 65 ? -0.7 : 0,
          strafe = b.id === "ember" ? 0.35 : 0.8;
        const vx =
            Math.cos(b.angle) * speed * forward -
            Math.sin(b.angle) * speed * strafe * side,
          vy =
            Math.sin(b.angle) * speed * forward +
            Math.cos(b.angle) * speed * strafe * side;
        b.vx += (vx - b.vx) * (1 - Math.exp(-5 * dt));
        b.vy += (vy - b.vy) * (1 - Math.exp(-5 * dt));
        b.x += b.vx * dt;
        b.y += b.vy * dt;
      }
    }
    confine(b);
    b.attackTimer -= dt;
    if (b.attackTimer <= 0 && !this.zones.some((z) => !z.done && !z.repeat))
      this.bossAttack();
    for (const e of this.adds) {
      if (e.hp <= 0) continue;
      const p = [...this.players.values()]
        .filter((p) => !p.down && !p.dead)
        .sort(
          (p, q) =>
            Math.hypot(p.x - e.x, p.y - e.y) - Math.hypot(q.x - e.x, q.y - e.y),
        )[0];
      if (!p) continue;
      const a = Math.atan2(p.y - e.y, p.x - e.x);
      if (e.type !== "crystal") {
        e.x += Math.cos(a) * 65 * dt;
        e.y += Math.sin(a) * 65 * dt;
      }
      e.attack -= dt;
      if (e.attack <= 0) {
        e.attack = 2.2;
        this.projectiles.push({
          id: ++this.serial,
          x: e.x,
          y: e.y,
          vx: Math.cos(a) * 180,
          vy: Math.sin(a) * 180,
          life: 4,
          damage: 16,
          enemy: true,
          kind: b.id,
          color: spec.color,
        });
      }
    }
    const living = [...this.players.values()].filter((p) => !p.down && !p.dead);
    for (const z of this.zones)
      if (!z.done && z.at <= this.time) {
        z.done = true;
        if (z.kind === "ember" && z.shape === "circle" && !z.repeat)
          for (let i = 1; i <= 3; i++)
            this.zone("circle", z.x, z.y, {
              kind: "ember",
              r: z.r * 0.55,
              damage: 12,
              at: this.time + i * 0.6,
              repeat: true,
            });
        for (const p of living)
          if (zoneContains(z, p)) this.damage(p, z.damage, z);
        if (z.shape !== "donut") {
          this.scars.push({
            x: z.x,
            y: z.y,
            r: z.shape === "beam" ? 60 : z.r,
            shape: z.shape,
            angle: z.angle,
            length: z.length,
            color: z.color,
            kind: z.kind,
            until: this.time + 10,
          });
          if (this.scars.length > 12) this.scars.shift();
        }
        this.emit("impact", {
          x: z.x,
          y: z.y,
          r: z.r,
          color: z.color,
          shape: z.shape,
          angle: z.angle,
          length: z.length,
          width: z.width,
          kind: z.kind,
        });
      }
    for (const f of this.fields)
      if (!f.done && f.at <= this.time) {
        f.done = true;
        if (
          ["meteor", "arcane", "inferno", "ice-spikes", "void"].includes(f.kind)
        ) {
          this.scars.push({
            x: f.x,
            y: f.y,
            r: Math.min(f.r, 200),
            shape: "circle",
            angle: f.angle,
            color: f.color,
            kind: f.kind,
            until: this.time + 30,
          });
          if (this.scars.length > 12) this.scars.shift();
        }
        for (const target of [b, ...this.adds])
          if (
            target.hp > 0 &&
            (f.shape === "beam"
              ? zoneContains(f, target)
              : Math.hypot(target.x - f.x, target.y - f.y) <
                f.r + (target === b ? 40 : 10)) &&
            (f.shape !== "cone" ||
              Math.cos(Math.atan2(target.y - f.y, target.x - f.x) - f.angle) >
                0.1)
          )
            this.hit(target, f.damage, f.owner);
        this.emit("impact", {
          x: f.x,
          y: f.y,
          r: f.r,
          color: f.color,
          kind: f.kind,
          angle: f.angle,
          kit: f.kit,
          shape: f.shape === "beam" ? "beam" : undefined,
          length: f.length,
          width: f.width,
        });
      }
    for (const q of this.projectiles) {
      q.life -= dt;
      if (q.enemy && q.kind === "storm" && Math.hypot(q.vx, q.vy) < 500) {
        q.vx *= 1 + dt * 0.22;
        q.vy *= 1 + dt * 0.22;
      }
      const ox = q.x,
        oy = q.y;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      for (const target of q.enemy
        ? living
        : [b, ...this.adds].filter((t) => t.hp > 0 && !q.hit.includes(t.id))) {
        const dx = q.x - ox,
          dy = q.y - oy,
          t = clamp(
            ((target.x - ox) * dx + (target.y - oy) * dy) /
              (dx * dx + dy * dy || 1),
            0,
            1,
          ),
          r = q.enemy ? 17 : target === b ? 70 : 18;
        if (Math.hypot(target.x - ox - dx * t, target.y - oy - dy * t) < r) {
          if (q.enemy) {
            this.damage(target, q.damage, q);
            q.life = 0;
            break;
          } else {
            this.hit(target, q.damage, q.owner);
            q.hit.push(target.id);
            if (--q.pierce <= 0) {
              q.life = 0;
              break;
            }
          }
        }
      }
    }
    this.zones = this.zones.filter((z) => z.at > this.time - 0.4);
    this.fields = this.fields.filter((f) => f.at > this.time - 0.35);
    this.projectiles = this.projectiles.filter(
      (q) => q.life > 0 && q.x > 20 && q.x < W - 20 && q.y > 70 && q.y < H - 20,
    );
    this.adds = this.adds.filter((e) => e.hp > 0);
    if (!living.length && this.phase === "playing") {
      this.phase = "lost";
      this.cinematic = {
        title: "PARTY DEFEATED",
        subtitle: "Your unlocked movesets are saved.",
        remaining: 3,
        duration: 3,
      };
    }
  }
  snapshot() {
    return {
      time: this.time,
      phase: this.phase,
      stage: this.stage,
      ascension: this.ascension,
      battleTime: this.battleTime,
      campTime: this.campTime,
      ready: this.ready,
      cinematic: this.cinematic,
      boss: this.boss,
      attackName: this.attackName,
      attackUntil: this.attackUntil,
      kills: this.kills,
      players: [...this.players.values()].map(
        ({
          input,
          last,
          profileId,
          aiGoal,
          aiNext,
          aiRevive,
          aiAttack,
          ...p
        }) => p,
      ),
      zones: this.zones,
      fields: this.fields,
      projectiles: this.projectiles.map(({ hit, ...q }) => q),
      adds: this.adds,
      events: this.events,
      scars: this.scars.filter((s) => s.until > this.time),
    };
  }
}
