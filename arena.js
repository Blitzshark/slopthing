import { Encounter } from "./encounters.js";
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
  bossSelection,
  BOSS_ULTIMATES,
  REVIVE_SECONDS,
  cleanUsername,
  usernameKey,
  DIFFICULTIES,
  equippedSkills,
  ALTERNATE_MOVES,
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
    bosses,
    cinematics = true,
    difficulty = "normal",
    objectiveDelay = 10,
    randomObjectives = true,
    onReward = () => {},
  } = {}) {
    this.slots = clamp(Number(slots) || 4, 1, 6);
    this.botFill = botFill;
    this.random = randomSource(seed);
    this.players = new Map();
    this.onUnlock = onUnlock;
    this.onReward = onReward;
    this.objectiveDelay = objectiveDelay;
    this.randomObjectives = randomObjectives;
    this.difficulty = Object.hasOwn(DIFFICULTIES, difficulty)
      ? difficulty
      : "normal";
    this.time = 0;
    this.serial = 0;
    this.events = [];
    this.ascension = 0;
    this.cinematics = cinematics;
    this.bossQueue = bossSelection(bosses);
    if (!this.bossQueue.length) this.bossQueue = BOSSES.map((b) => b.id);
    this.reset(waiting);
    this.fillBots();
    if (!waiting && !this.boss) this.beginBoss();
  }
  emit(type, data = {}) {
    this.events.push({ ...data, id: ++this.serial, type });
    if (this.events.length > 36) this.events.shift();
  }
  reset(waiting = false) {
    this.round = 0;
    this.stage = BOSSES.findIndex((b) => b.id === this.bossQueue[0]);
    this.phase = waiting ? "lobby" : "playing";
    this.boss = null;
    this.zones = [];
    this.projectiles = [];
    this.pendingShots = [];
    this.fields = [];
    this.adds = [];
    this.cinematic = null;
    this.sceneQueue = [];
    this.encounter = null;
    this.deployables = [];
    this.kills = 0;
    this.scars = [];
    this.ready = [];
    this.battleTime = 0;
    for (const p of this.players.values()) this.spawn(p);
    if (!waiting && this.players.size) this.beginBoss();
  }
  configureBosses(ids, difficulty = this.difficulty) {
    const selected = bossSelection(ids);
    if (this.phase !== "lobby" || !selected.length) return false;
    if (!Object.hasOwn(DIFFICULTIES, difficulty)) return false;
    this.difficulty = difficulty;
    this.bossQueue = selected;
    this.round = 0;
    this.stage = BOSSES.findIndex((b) => b.id === selected[0]);
    return true;
  }
  startScene(kind, data = {}, duration = 2.5) {
    if (!this.cinematics) return;
    const scene = {
      id: ++this.serial,
      kind,
      title: "",
      subtitle: "",
      x: this.boss?.x || CX,
      y: this.boss?.y || CY,
      realm: 0,
      boss: this.boss?.id,
      color: BOSSES[this.stage].color,
      ...data,
      duration,
      remaining: duration,
    };
    if (this.cinematic) {
      if (kind === "shield")
        this.sceneQueue = this.sceneQueue.filter((s) => s.kind !== "objective");
      if (kind === "objective")
        this.sceneQueue = this.sceneQueue.filter((s) => s.kind !== "objective");
      if (this.sceneQueue.length < 3) this.sceneQueue.push(scene);
    } else this.cinematic = scene;
    for (const p of this.players.values()) {
      p.input = cleanInput();
      p.last = cleanInput();
    }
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
    const base = cleanUsername((bot ? "Bot " : "") + p.name) || "Player";
    p.name = base;
    for (
      let n = 2;
      [...this.players.values()].some(
        (q) => usernameKey(q.name) === usernameKey(p.name),
      );
      n++
    )
      p.name = base.slice(0, 14) + " " + n;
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
    const rank = p.mastery?.[p.kit] || {};
    p.stats = {
      power: rank.power || 0,
      vitality: rank.vitality || 0,
      agility: rank.agility || 0,
    };
    p.skillSlots = p.moveLoadouts?.[p.kit] || [null, null, null];
    const health = Math.round(k.hp * (1 + p.stats.vitality * 0.12));
    Object.assign(p, {
      realm: 0,
      carried: 0,
      portalAt: 0,
      counterUntil: 0,
      siegeUntil: 0,
      hasteUntil: 0,
      hp: health,
      maxHp: health,
      shield: 0,
      stamina: 100,
      energy: 0,
      down: 0,
      dead: false,
      fallenAt: null,
      riftAnchor: null,
      attackHasteUntil: 0,
      revive: 0,
      inv: 2,
      aim: -Math.PI / 2,
      attackCd: 0,
      dashCd: 0,
      staminaReadyAt: 0,
      dodgeUntil: 0,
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
    const p = this.players.get(id);
    if (p?.carried && this.encounter?.id === "eclipse")
      for (let i = 0; i < p.carried; i++)
        this.encounter.object("rift-crystal", p.x + i * 30, p.y, {
          realm: p.realm || 0,
        });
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
    if (this.phase === "playing") return false;
    if (!["lobby", "camp", "won", "lost"].includes(this.phase)) return false;
    p.kit = kit;
    this.spawn(p);
    return true;
  }
  beginBoss() {
    const spec = BOSSES[this.stage],
      scale = 0.7 + 0.32 * Math.max(1, this.players.size),
      hp = Math.round(
        spec.hp *
          scale *
          (1 + this.ascension * 0.3) *
          DIFFICULTIES[this.difficulty].hp,
      );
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
    this.pendingShots = [];
    this.adds = [];
    this.battleTime = 0;
    this.cinematic = {
      id: ++this.serial,
      kind: "intro",
      x: CX,
      y: CY - 100,
      realm: 0,
      boss: spec.id,
      color: spec.color,
      title: spec.name,
      subtitle: spec.subtitle,
      remaining: 3,
      duration: 3,
    };
    this.encounter = new Encounter(this);
    this.deployables = [];
    this.emit("intro", { boss: spec.id });
  }
  damage(p, n, source = { x: CX, y: CY }) {
    if (this.cinematic || p.dead || p.down || p.inv > 0) return;
    n *= DIFFICULTIES[this.difficulty].damage;
    const k = KITS[p.kit];
    if (
      !source.dodgeOnly &&
      !["lava", "rift", "arc", "seed", "flood"].includes(source.kind) &&
      p.guard &&
      p.stamina > 5 &&
      Math.cos(Math.atan2(source.y - p.y, source.x - p.x) - p.aim) > 0.1
    ) {
      p.stamina = Math.max(0, p.stamina - 18);
      n *= p.kit === "defender" ? 0.18 : 0.4;
      this.emit("guard", { x: p.x, y: p.y, color: k.color });
    }
    if (
      p.counterUntil > this.time &&
      this.boss &&
      source.kind === this.boss.id &&
      (p.realm || 0) === 0
    )
      this.hit(this.boss, n * 0.8, p.id);
    const absorb = source.dodgeOnly ? 0 : Math.min(n * 0.8, p.shield);
    p.shield -= absorb;
    p.energy = clamp(p.energy + absorb * 0.25, 0, 100);
    n -= absorb;
    p.hp = Math.max(0, p.hp - n);
    if (source.kind === "tide" && n > 0) {
      const a = Math.atan2(p.y - source.y, p.x - source.x);
      p.x += Math.cos(a) * 90;
      p.y += Math.sin(a) * 90;
      confine(p);
    }
    if (n > 0 && source.kind === "frost") p.slowUntil = this.time + 1.4;
    p.inv = 0.35;
    this.emit("hurt", {
      x: p.x,
      y: p.y,
      color: k.color,
      realm: p.realm || 0,
      target: p.id,
    });
    if (p.hp === 0) {
      if (p.carried && this.encounter?.id === "eclipse") {
        for (let i = 0; i < p.carried; i++)
          this.encounter.object("rift-crystal", p.x + i * 30, p.y, {
            realm: p.realm || 0,
          });
        p.carried = 0;
      }
      p.fallenAt = this.time;
      p.down = 30;
      p.revive = 0;
      this.emit("down", { x: p.x, y: p.y, name: p.name });
    }
  }
  hit(target, n, owner) {
    if (this.cinematic) return;
    const attacker = this.players.get(owner);
    if ((attacker?.realm || 0) !== (target.realm || 0)) return;
    if (attacker) n *= 1 + (attacker.stats?.power || 0) * 0.08;
    if (target.objective) {
      this.encounter?.hit(this, target, n, attacker);
      return;
    }
    if (target === this.boss && target.shielded) return;
    if (attacker?.bot) n *= BOT_DAMAGE;
    if (
      target.hp <= 0 ||
      (target === this.boss && target.inv > 0) ||
      this.phase !== "playing"
    )
      return;
    const floor =
      target === this.boss && this.encounter && !this.encounter.active
        ? (target.maxHp * (target.phases - target.phase)) / target.phases + 1
        : 0;
    target.hp = Math.max(floor, target.hp - n);
    if (target === this.boss)
      target.waitingForObjective = floor > 0 && target.hp <= floor;
    const p = this.players.get(owner);
    if (p) p.energy = clamp(p.energy + n * 0.065 * (p.bot ? 0.6 : 1), 0, 100);
    this.emit("hit", {
      x: target.x,
      y: target.y,
      damage: Math.round(n),
      color: p ? KITS[p.kit].color : "#ddd",
      realm: target.realm || 0,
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
      if (!p.bot) this.onReward(p, DIFFICULTIES[this.difficulty].reward);
      this.spawn(p);
    }
    this.zones = [];
    this.projectiles = [];
    this.pendingShots = [];
    this.fields = [];
    this.adds = [];
    this.kills++;
    this.phase = this.round >= this.bossQueue.length - 1 ? "won" : "camp";
    this.campTime = 22;
    this.ready = [];
    this.sceneQueue = [];
    this.cinematic = {
      id: ++this.serial,
      kind: "victory",
      x: this.boss.x,
      y: this.boss.y,
      realm: 0,
      boss: id,
      color: BOSSES[this.stage].color,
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
    if (this.round >= this.bossQueue.length - 1) return;
    this.round++;
    this.stage = BOSSES.findIndex((b) => b.id === this.bossQueue[this.round]);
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
  targets(p) {
    return [
      this.boss,
      ...this.adds,
      ...(this.encounter?.objects || []).filter(
        (o) => ["ice-lock", "seal"].includes(o.kind) && !o.done,
      ),
    ].filter((t) => t && t.hp > 0 && (t.realm || 0) === (p?.realm || 0));
  }
  pulse(p, x, y, r, damage, type = "pulse", delay = 0.25) {
    this.fields.push({
      id: ++this.serial,
      x,
      y,
      r,
      damage,
      owner: p.id,
      realm: p.realm || 0,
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
      realm: p.realm || 0,
      pierce,
      hit: [],
      kind,
      color: KITS[p.kit].color,
    });
  }
  attack(p) {
    if (p.attackCd > 0 || p.down || p.dead) return;
    const k = KITS[p.kit];
    p.attackCd =
      k.attack * (p.bot ? 1.4 : 1) * (p.attackHasteUntil > this.time ? 0.6 : 1);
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
      for (const t of this.targets(p))
        if (
          t &&
          t.hp > 0 &&
          Math.hypot(t.x - p.x, t.y - p.y) <
            k.range + (t === this.boss ? 70 : 16) &&
          Math.cos(Math.atan2(t.y - p.y, t.x - p.x) - p.aim) > 0.15
        )
          this.hit(t, k.damage * (p.siegeUntil > this.time ? 3 : 1), p.id);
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
  deploy(p, kind, point, options = {}) {
    const d = {
      id: ++this.serial,
      kind,
      x: point.x,
      y: point.y,
      realm: p.realm || 0,
      owner: p.id,
      color: KITS[p.kit].color,
      until: this.time + 6,
      next: 0,
      angle: p.aim,
      ...options,
    };
    this.deployables.push(d);
    return d;
  }
  pull(p, point, r = 260, strength = 140) {
    for (const t of this.targets(p))
      if (!t.objective && Math.hypot(t.x - point.x, t.y - point.y) < r) {
        const angle = Math.atan2(point.y - t.y, point.x - t.x);
        t.x += Math.cos(angle) * strength;
        t.y += Math.sin(angle) * strength;
        confine(t);
      }
  }
  stepDeployables(dt) {
    for (const d of this.deployables) {
      const p = this.players.get(d.owner);
      if (!p || d.until < this.time || (p.realm || 0) !== d.realm) continue;
      const targets = this.targets(p).filter(
        (t) =>
          !t.objective && Math.hypot(t.x - d.x, t.y - d.y) < (d.range || 230),
      );
      if (d.follow) {
        d.x = p.x + Math.cos(p.aim) * 55;
        d.y = p.y + Math.sin(p.aim) * 55;
        d.angle = p.aim;
      }
      if (d.kind === "wall" || d.kind === "reflector") {
        for (const q of this.projectiles)
          if (
            q.enemy &&
            (q.realm || 0) === d.realm &&
            Math.hypot(q.x - d.x, q.y - d.y) < 95
          ) {
            q.life = 0;
            if (d.kind === "reflector" && this.time > d.next) {
              this.projectile(p, q.damage, 1000, 3, p.aim, "crescent");
              d.next = this.time + 0.15;
            }
          }
      } else if (
        ["mine", "bramble", "chain-mine"].includes(d.kind) &&
        targets.length
      ) {
        for (const t of targets) {
          this.hit(t, d.kind === "mine" ? 200 : 90, p.id);
          t.frozenUntil = this.time + (d.kind === "bramble" ? 2.5 : 0.5);
        }
        this.emit("impact", {
          ...d,
          r: 100,
          kind:
            d.kind === "mine"
              ? "arcane"
              : d.kind === "chain-mine"
                ? "thunderstrike"
                : "ice-spikes",
        });
        if (d.kind === "chain-mine")
          for (const t of this.targets(p)
            .filter(
              (t) => !t.objective && Math.hypot(t.x - d.x, t.y - d.y) < 300,
            )
            .slice(0, 3))
            this.hit(t, 65, p.id);
        d.until = 0;
      } else if (d.kind === "flame-wall" && this.time > d.next) {
        for (const t of targets) this.hit(t, 30, p.id);
        d.next = this.time + 0.5;
      } else if (d.kind === "vortex") this.pull(p, d, 260, 65 * dt);
      else if (d.kind === "heal-pool") {
        for (const ally of this.players.values())
          if (
            !ally.down &&
            !ally.dead &&
            (ally.realm || 0) === d.realm &&
            Math.hypot(ally.x - d.x, ally.y - d.y) < 100
          )
            ally.hp = Math.min(ally.maxHp, ally.hp + dt * 5);
      } else if (d.kind === "pylon" && targets.length && this.time > d.next) {
        const t = targets[0];
        this.hit(t, 45, p.id);
        this.emit("arc", {
          x: d.x,
          y: d.y,
          x2: t.x,
          y2: t.y,
          color: d.color,
          realm: d.realm,
        });
        d.next = this.time + 0.8;
      } else if (d.kind === "decoy" && this.time > d.next) {
        const a = p.aim;
        this.projectile(p, 24, 850, 1, a, "sand");
        const q = this.projectiles.at(-1);
        q.x = d.x;
        q.y = d.y;
        d.next = this.time + 0.65;
      }
    }
    this.deployables = this.deployables.filter(
      (d) => d.until > this.time && this.players.has(d.owner),
    );
  }
  speedFor(p) {
    return KITS[p.kit].speed * (1 + (p.stats?.agility || 0) * 0.04);
  }
  advancedSkill(p, index, point, slot) {
    const kit = p.kit,
      aim = p.aim,
      near = this.targets(p).filter(
        (t) => !t.objective && Math.hypot(t.x - point.x, t.y - point.y) < 110,
      ),
      target = near[0];
    if (kit === "swordsman") {
      if (index === 0)
        for (let i = 0; i < 2; i++)
          this.pulse(
            p,
            p.x + Math.cos(aim) * (100 + i * 90),
            p.y + Math.sin(aim) * (100 + i * 90),
            105,
            75,
            "slash",
            0.1 + i * 0.2,
          );
      else
        this.deploy(p, "reflector", p, { until: this.time + 2, follow: true });
    }
    if (kit === "magician") {
      if (index === 0) {
        this.projectile(p, 85, 1000, 3, aim, "arcane-orb");
        this.pulse(p, point.x, point.y, 105, 110, "arcane", 0.8);
      } else if (target) {
        const hp = target.hp;
        this.hit(target, 95, p.id);
        if (target.hp < hp) p.energy = clamp(p.energy + 25, 0, 100);
      }
    }
    if (kit === "defender") {
      if (index === 0) {
        p.shield = Math.min(180, p.shield + 35);
        this.pulse(
          p,
          p.x + Math.cos(aim) * 110,
          p.y + Math.sin(aim) * 110,
          160,
          140,
          "riposte",
          0.35,
        );
        for (const t of near) t.frozenUntil = this.time + 1.5;
      } else
        for (const ally of this.players.values())
          if (
            !ally.down &&
            !ally.dead &&
            (ally.realm || 0) === (p.realm || 0) &&
            Math.hypot(ally.x - p.x, ally.y - p.y) < 280
          ) {
            ally.hp = Math.min(ally.maxHp, ally.hp + 25);
            ally.hasteUntil = this.time + 2;
          }
    }
    if (kit === "ember") {
      if (index === 0)
        for (const offset of [-0.1, 0, 0.1])
          this.projectile(p, 65, 1050, 2, aim + offset, "fire");
      else if (target) {
        target.burnUntil = this.time + 5;
        target.burnOwner = p.id;
        target.burnNext = 0;
        this.hit(target, 40, p.id);
      }
    }
    if (kit === "frost") {
      if (index === 0)
        for (const offset of [-0.12, 0, 0.12]) {
          this.projectile(p, 48, 950, 2, aim + offset, "frost");
          this.projectiles.at(-1).freeze = 1.5;
        }
      else {
        p.shield = Math.min(180, p.shield + 65);
        p.slowUntil = this.time + 1;
        this.deploy(p, "heal-pool", p, { until: this.time + 3 });
      }
    }
    if (kit === "storm") {
      if (index === 0) {
        const old = { x: p.x, y: p.y };
        this.blink(p);
        this.pulse(
          p,
          (p.x + old.x) / 2,
          (p.y + old.y) / 2,
          100,
          125,
          "shield-wave",
          0.1,
        );
      } else
        this.deploy(p, "chain-mine", point, {
          range: 100,
          until: this.time + 12,
        });
    }
    if (kit === "eclipse") {
      if (index === 0) {
        if (
          p.riftAnchor &&
          p.riftAnchor.until > this.time &&
          p.riftAnchor.realm === (p.realm || 0)
        ) {
          const old = { x: p.x, y: p.y };
          p.x = p.riftAnchor.x;
          p.y = p.riftAnchor.y;
          p.inv = 0.3;
          p.riftAnchor = null;
          this.pulse(p, old.x, old.y, 120, 110, "void", 0.1);
        } else {
          p.riftAnchor = {
            x: p.x,
            y: p.y,
            realm: p.realm || 0,
            until: this.time + 8,
          };
          this.deploy(p, "return-anchor", p, { until: this.time + 8 });
          p.cooldowns[slot] = 1;
        }
      } else
        this.pulse(
          p,
          p.x + Math.cos(aim) * 210,
          p.y + Math.sin(aim) * 210,
          160,
          170,
          "shield-wave",
          0.35,
        );
    }
    if (kit === "thorn") {
      if (index === 0 && target) {
        target.burnUntil = this.time + 5;
        target.burnOwner = p.id;
        target.burnNext = 0;
        this.hit(target, 30, p.id);
      } else if (index === 1)
        this.deploy(p, "wall", p, { until: this.time + 3, follow: true });
    }
    if (kit === "iron") {
      if (index === 0) {
        this.projectile(p, 105, 560, 6, aim, "iron");
        const q = this.projectiles.at(-1);
        q.returnAt = this.time + 0.75;
        q.life = 3;
      } else {
        p.attackHasteUntil = this.time + 4;
        p.hasteUntil = this.time + 4;
      }
    }
    if (kit === "tide") {
      if (index === 0)
        this.deploy(p, "bramble", point, { until: this.time + 10, range: 110 });
      else {
        for (const t of this.targets(p))
          if (
            !t.objective &&
            Math.hypot(t.x - p.x, t.y - p.y) < 260 &&
            Math.cos(Math.atan2(t.y - p.y, t.x - p.x) - aim) > 0.2
          ) {
            t.x += Math.cos(aim) * 160;
            t.y += Math.sin(aim) * 160;
            confine(t);
          }
        for (const ally of this.players.values())
          if (
            !ally.down &&
            !ally.dead &&
            (ally.realm || 0) === (p.realm || 0) &&
            Math.hypot(ally.x - p.x, ally.y - p.y) < 240
          )
            ally.hp = Math.min(ally.maxHp, ally.hp + 30);
      }
    }
    if (kit === "sand") {
      if (index === 0) {
        this.deploy(p, "decoy", p, { until: this.time + 3 });
        this.blink(p);
      } else if (target) {
        this.hit(target, 95, p.id);
        target.frozenUntil = this.time + 3;
      }
    }
  }
  alternateSkill(p, index, point, slot) {
    if (index >= 2) {
      this.advancedSkill(p, index - 2, point, slot);
      return;
    }
    const kit = p.kit;
    if (kit === "swordsman") {
      if (index === 0) {
        this.blink(p);
        this.pulse(p, p.x, p.y, 130, 130, "slash", 0.1);
      } else p.counterUntil = this.time + 2;
    }
    if (kit === "magician")
      this.deploy(p, index === 0 ? "pylon" : "wall", point, { range: 300 });
    if (kit === "defender") {
      if (index === 0) {
        this.projectile(p, 90, 650, 5, p.aim, "crescent");
        const q = this.projectiles.at(-1);
        q.returnAt = this.time + 0.7;
        q.life = 2.5;
      } else {
        this.blink(p);
        this.shield(p, 60);
      }
    }
    if (kit === "ember") {
      if (index === 0) this.deploy(p, "mine", point, { range: 100 });
      else {
        this.pull(p, point, 270, 150);
        this.pulse(p, point.x, point.y, 130, 150, "fire", 0.5);
      }
    }
    if (kit === "frost") {
      if (index === 0) this.deploy(p, "bramble", point, { range: 100 });
      else {
        const start = { x: p.x, y: p.y };
        this.blink(p);
        this.pulse(p, start.x, start.y, 130, 115, "ice-spikes", 0.4);
      }
    }
    if (kit === "storm") {
      if (index === 0) this.projectile(p, 160, 1500, 10, p.aim, "static-bolt");
      else this.pulse(p, point.x, point.y, 180, 190, "thunderstrike", 1);
    }
    if (kit === "eclipse") {
      if (index === 0) {
        const t = this.targets(p).find(
          (t) => !t.objective && Math.hypot(t.x - point.x, t.y - point.y) < 100,
        );
        if (t) {
          const old = { x: p.x, y: p.y };
          p.x = t.x;
          p.y = t.y;
          t.x = old.x;
          t.y = old.y;
        }
      } else {
        this.deploy(p, "vortex", point);
        this.pulse(p, point.x, point.y, 150, 160, "void", 2);
      }
    }
    if (kit === "thorn") {
      if (index === 0) this.deploy(p, "heal-pool", point);
      else
        for (const offset of [-0.12, 0, 0.12])
          this.projectile(p, 55, 900, 3, p.aim + offset, "thorn");
    }
    if (kit === "iron") {
      if (index === 0) this.pull(p, point, 320, 240);
      else this.pulse(p, point.x, point.y, 140, 210, "meteor", 1.2);
    }
    if (kit === "tide") {
      if (index === 0) this.deploy(p, "wall", point);
      else {
        p.hasteUntil = this.time + 4;
        p.shield = Math.min(180, p.shield + 40);
      }
    }
    if (kit === "sand") {
      if (index === 0) {
        this.deploy(p, "decoy", point);
        this.deploy(p, "mine", p, { range: 100 });
      } else
        for (const offset of [-0.3, 0.3]) {
          this.projectile(p, 95, 1100, 4, p.aim + offset, "sand");
          const q = this.projectiles.at(-1);
          q.x = point.x;
          q.y = point.y;
        }
    }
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
    p.cooldowns[index] = equippedSkills(p)[index].cooldown * (p.bot ? 1.3 : 1);
    const variant = ALTERNATE_MOVES[p.kit]?.findIndex(
      (m) => m.id === p.skillSlots?.[index],
    );
    if (variant >= 0) {
      this.alternateSkill(p, variant, point, index);
      return true;
    }
    p.castUntil = this.time + 0.35;
    this.emit("cast", {
      x: p.x,
      y: p.y,
      color: k.color,
      kind: p.kit,
      realm: p.realm || 0,
    });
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
      if (index === 0)
        for (let i = 0; i < 4; i++)
          this.pulse(
            p,
            p.x + Math.cos(p.aim) * (100 + i * 80),
            p.y + Math.sin(p.aim) * (100 + i * 80),
            70,
            42,
            "fire",
            0.15 + i * 0.12,
          );
      if (index === 1) {
        const x = p.x,
          y = p.y;
        this.blink(p);
        for (let i = 0; i < 4; i++)
          this.pulse(
            p,
            x + ((p.x - x) * i) / 3,
            y + ((p.y - y) * i) / 3,
            65,
            40,
            "fire",
            0.2 + i * 0.25,
          );
      }
      if (index === 2) this.pulse(p, point.x, point.y, 125, 240, "meteor", 1.4);
    }
    if (p.kit === "frost") {
      if (index === 0) {
        this.projectile(p, 90, 1050, 4, p.aim, "frost");
        this.projectiles.at(-1).freeze = 2.5;
      }
      if (index === 1) this.deploy(p, "wall", point, { until: this.time + 5 });
      if (index === 2)
        for (const t of this.targets(p))
          if (Math.hypot(t.x - point.x, t.y - point.y) < 180) {
            this.hit(t, t.frozenUntil > this.time ? 280 : 80, p.id);
            t.frozenUntil = 0;
            this.emit("impact", {
              x: t.x,
              y: t.y,
              r: 90,
              color: k.color,
              kind: "ice-spikes",
              realm: p.realm || 0,
            });
          }
    }
    if (p.kit === "storm") {
      if (index === 0) {
        const targets = this.targets(p),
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
      if (index === 1) {
        this.blink(p);
        p.hasteUntil = this.time + 2;
      }
      if (index === 2)
        this.deploy(p, "pylon", point, { until: this.time + 6, range: 340 });
    }
    if (p.kit === "eclipse") {
      if (index === 0) {
        this.projectile(p, 130, 1050, 5, p.aim, "void");
        const q = this.projectiles.at(-1);
        q.x = point.x;
        q.y = point.y;
      }
      if (index === 1) {
        this.pull(p, point, 300, 170);
        this.deploy(p, "vortex", point, { until: this.time + 3 });
      }
      if (index === 2) {
        p.inv = 1.2;
        p.hasteUntil = this.time + 1.2;
      }
    }
    if (p.kit === "thorn") {
      if (index === 0)
        this.deploy(p, "bramble", point, { until: this.time + 10, range: 100 });
      if (index === 1) {
        const t = this.targets(p).find(
          (t) => Math.hypot(t.x - point.x, t.y - point.y) < 100,
        );
        if (t) {
          const hp = t.hp;
          this.hit(t, 120, p.id);
          p.hp = Math.min(p.maxHp, p.hp + Math.min(35, hp - t.hp));
        }
      }
      if (index === 2) this.deploy(p, "wall", point);
    }
    if (p.kit === "iron") {
      if (index === 0) {
        const start = { x: p.x, y: p.y };
        this.blink(p);
        this.pulse(
          p,
          (p.x + start.x) / 2,
          (p.y + start.y) / 2,
          130,
          175,
          "shield-wave",
          0.1,
        );
      }
      if (index === 1) {
        p.counterUntil = this.time + 2;
        p.shield = Math.min(180, p.shield + 45);
      }
      if (index === 2)
        for (let i = 0; i < 5; i++)
          this.pulse(
            p,
            p.x + Math.cos(p.aim) * (100 + i * 110),
            p.y + Math.sin(p.aim) * (100 + i * 110),
            70,
            55,
            "riposte",
            0.2 + i * 0.12,
          );
    }
    if (p.kit === "tide") {
      if (index === 0) {
        this.projectile(p, 80, 650, 5, p.aim, "tide");
        const q = this.projectiles.at(-1);
        q.returnAt = this.time + 0.65;
        q.life = 2.5;
      }
      if (index === 1) {
        this.pull(p, point, 340, 220);
        this.pulse(p, point.x, point.y, 120, 70, "tide", 0.2);
      }
      if (index === 2) {
        this.deploy(p, "heal-pool", p, { until: this.time + 5 });
        this.blink(p);
      }
    }
    if (p.kit === "sand") {
      if (index === 0) {
        this.deploy(p, "decoy", p);
        this.blink(p);
      }
      if (index === 1)
        this.deploy(p, "mine", point, { until: this.time + 12, range: 100 });
      if (index === 2) this.projectile(p, 180, 1550, 12, p.aim, "sand");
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
      realm: p.realm || 0,
    });
    if (p.kit === "defender") {
      this.shield(p, 100, 6000);
      for (const q of this.players.values())
        if (!q.dead && !q.down) q.hp = Math.min(q.maxHp, q.hp + 45);
      p.energy = 0;
    } else if (p.kit === "swordsman") {
      for (let i = 0; i < 6; i++)
        this.pulse(p, point.x, point.y, 190, 70, "slash", 0.2 + i * 0.15);
    } else if (p.kit === "ember") {
      for (const offset of [-135, -45, 45, 135])
        this.deploy(
          p,
          "flame-wall",
          {
            x: point.x - Math.sin(p.aim) * offset,
            y: point.y + Math.cos(p.aim) * offset,
          },
          { range: 95, until: this.time + 6 },
        );
    } else if (p.kit === "frost") {
      for (const t of this.targets(p))
        if (Math.hypot(t.x - point.x, t.y - point.y) < 300) {
          t.frozenUntil = this.time + 5;
          this.hit(t, 260, p.id);
        }
      this.emit("impact", {
        x: point.x,
        y: point.y,
        r: 200,
        color,
        kind: "ice-spikes",
        realm: p.realm || 0,
      });
    } else if (p.kit === "eclipse") {
      this.deploy(p, "vortex", point, { until: this.time + 8 });
      for (let i = 0; i < 4; i++)
        this.pulse(p, point.x, point.y, 125, 70, "void", 1 + i * 1.5);
    } else if (p.kit === "thorn") {
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        this.deploy(
          p,
          "bramble",
          { x: point.x + Math.cos(a) * 150, y: point.y + Math.sin(a) * 150 },
          { until: this.time + 12, range: 120 },
        );
      }
    } else if (p.kit === "iron") {
      p.siegeUntil = this.time + 8;
      p.shield = Math.min(180, p.shield + 100);
    } else if (p.kit === "tide") {
      for (const offset of [-0.15, 0, 0.15]) {
        this.projectile(p, 120, 700, 10, p.aim + offset, "tide");
        const q = this.projectiles.at(-1);
        q.returnAt = this.time + 0.8;
        q.life = 3;
      }
    } else if (p.kit === "sand") {
      for (const dx of [-100, 0, 100])
        this.deploy(
          p,
          "decoy",
          { x: p.x + dx, y: p.y - 60 },
          { until: this.time + 8 },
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
    if (!z.warningOnly)
      z.at =
        this.time + (z.at - this.time) * DIFFICULTIES[this.difficulty].warning;
    if (z.lockAt) z.lockAt = z.at - 0.18;
    z.warn = Math.max(0.1, z.at - this.time);
    z.realm ??= 0;
    z.major ??= this.bossCasting === true;
    if (this.bossCasting && !z.warningOnly) z.damage *= 1.25;
    if (z.major)
      this.boss.recoveryUntil = Math.max(
        this.boss.recoveryUntil || 0,
        z.at + 1.1 * DIFFICULTIES[this.difficulty].cadence,
      );
    this.zones.push(z);
    return z;
  }
  dodge(p, side = 0) {
    if (p.dead || p.down || p.dashCd > 0 || p.stamina < 40) {
      if (!p.bot)
        this.emit("dodgefail", {
          target: p.id,
          realm: p.realm || 0,
          reason: p.stamina < 40 ? "Not enough stamina" : "Dodge recovering",
        });
      return false;
    }
    const i = p.input || {},
      x = Number(i.right) - Number(i.left),
      y = Number(i.down) - Number(i.up);
    const angle =
      side < 0
        ? Math.PI
        : side > 0
          ? 0
          : Math.hypot(x, y)
            ? Math.atan2(y, x)
            : p.aim;
    const start = { x: p.x, y: p.y };
    p.x += Math.cos(angle) * 260;
    p.y += Math.sin(angle) * 260;
    confine(p);
    p.stamina -= 40;
    p.staminaReadyAt = this.time + 0.7;
    p.dashCd = 0.65;
    p.inv = Math.max(p.inv, 0.28);
    p.dodgeUntil = this.time + 0.28;
    this.emit("dodge", {
      ...start,
      x2: p.x,
      y2: p.y,
      realm: p.realm || 0,
      color: KITS[p.kit].color,
    });
    return true;
  }
  queueEnemyShot(shot, delay = 0.6) {
    delay *= DIFFICULTIES[this.difficulty].warning;
    const speed = Math.hypot(shot.vx, shot.vy),
      angle = Math.atan2(shot.vy, shot.vx),
      length = Math.min(
        1800,
        speed * shot.life * (shot.kind === "storm" ? 1.4 : 1),
      );
    const realm = shot.realm || 0,
      boss = this.bossCasting === true;
    shot.damage *= boss ? 1.3 : 1.15;
    this.pendingShots.push({ ...shot, realm, releaseAt: this.time + delay });
    this.zone(
      "beam",
      shot.x + (Math.cos(angle) * length) / 2,
      shot.y + (Math.sin(angle) * length) / 2,
      {
        realm,
        angle,
        length,
        width: 40,
        damage: 0,
        warningOnly: true,
        major: boss,
        at: this.time + delay,
      },
    );
    if (boss)
      this.boss.windupUntil = Math.max(
        this.boss.windupUntil || 0,
        this.time + delay,
      );
  }
  bossTarget() {
    const b = this.boss;
    if (!b) return null;
    const alive = (p) => p && !p.down && !p.dead && !p.realm;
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
    this.bossCasting = true;
    try {
      return this.performBossAttack();
    } finally {
      this.bossCasting = false;
    }
  }
  performBossAttack() {
    const b = this.boss,
      live = [...this.players.values()].filter(
        (p) => !p.dead && !p.down && !p.realm,
      );
    if (!live.length) return;
    const p = this.bossTarget(),
      phase = b.phase,
      available = Array.from({ length: 8 }, (_, i) => i).filter(
        (i) => !(b.recentMoves || []).includes(i),
      ),
      n =
        b.id === "iron" && b.shielded
          ? 4
          : b.nextAttack !== undefined
            ? b.nextAttack
            : available[Math.floor(this.random() * available.length)];
    delete b.nextAttack;
    b.sequence++;
    b.recentMoves = [...(b.recentMoves || []), n].slice(-2);
    b.angle = Math.atan2(p.y - b.y, p.x - b.x);
    b.attackTimer =
      Math.max(1.8, 2.75 - phase * 0.14 - this.ascension * 0.04) *
      DIFFICULTIES[this.difficulty].cadence;
    if (n === 2 || n === 7)
      this.zone("circle", p.x, p.y, {
        r: 175,
        at: this.time + 1.05,
        trackTarget: p.id,
        lockAt: this.time + 0.87,
        dodgeOnly: true,
        damage: 85 + phase * 10,
      });
    if (n === 7 && b.ultimateScenePhase !== phase) {
      b.ultimateScenePhase = phase;
      this.startScene(
        "ultimate",
        {
          title: BOSS_ULTIMATES[b.id],
          subtitle: "BOSS ULTIMATE",
          x: b.x,
          y: b.y,
        },
        2.4,
      );
    }
    this.attackName = ATTACK_NAMES[b.id][n];
    this.attackUntil = this.time + 2;
    this.emit("bossmove", {
      name: this.attackName,
      x: b.x,
      y: b.y,
      color: BOSSES[this.stage].color,
    });
    if (n === 0 && b.id === "thorn") {
      const dx = Number(p.input.right) - Number(p.input.left),
        dy = Number(p.input.down) - Number(p.input.up);
      for (let i = 0; i < 4; i++)
        this.zone(
          "circle",
          clamp(p.x + dx * i * 90, 220, W - 220),
          clamp(p.y + dy * i * 90, 230, H - 200),
          { r: 65, at: this.time + 0.8 + i * 0.35, damage: 23 },
        );
      return;
    }
    if (n === 0 && b.id === "iron") {
      this.zone("cone", b.x, b.y, {
        r: 420,
        angle: b.angle,
        spread: 1,
        at: this.time + 1,
        damage: 42,
      });
      this.zone("circle", p.x, p.y, { r: 90, at: this.time + 1.7, damage: 25 });
      return;
    }
    if (n === 0 && b.id === "tide") {
      for (let i = -1; i <= 1; i++)
        this.zone("beam", p.x + i * 240, p.y, {
          angle: Math.PI / 2,
          length: 1000,
          width: 100,
          at: this.time + 1 + Math.abs(i) * 0.4,
          damage: 26,
        });
      return;
    }
    if (n === 0 && b.id === "sand") {
      for (let i = 0; i < 3; i++)
        this.zone("circle", p.x + (i - 1) * 200, p.y, {
          r: 90,
          at: this.time + 1.2,
          damage: i === 1 ? 35 : 0,
          decoy: i !== 1,
        });
      return;
    }
    if (n === 3 && b.id === "thorn") {
      for (let i = -2; i <= 2; i++)
        this.zone("circle", p.x + i * 125, p.y, {
          r: 60,
          at: this.time + 0.8,
          damage: 27,
        });
      return;
    }
    if (n === 3 && b.id === "tide") {
      this.zone("beam", p.x, p.y, {
        length: 1500,
        width: 170,
        angle: b.angle,
        at: this.time + 1,
        damage: 30,
      });
      return;
    }
    if (n === 3 && b.id === "sand") {
      const x = b.x,
        y = b.y;
      b.x = clamp(p.x + 450, 220, W - 220);
      b.y = clamp(p.y - 200, 230, H - 200);
      this.emit("blink", {
        x,
        y,
        x2: b.x,
        y2: b.y,
        color: BOSSES[this.stage].color,
      });
      this.zone("beam", (b.x + p.x) / 2, (b.y + p.y) / 2, {
        length: 1200,
        width: 65,
        angle: Math.atan2(p.y - b.y, p.x - b.x),
        at: this.time + 1,
        damage: 34,
      });
      return;
    }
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
        this.queueEnemyShot({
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
          type:
            b.id === "frost"
              ? "crystal"
              : b.id === "thorn"
                ? "sporeling"
                : b.id === "iron"
                  ? "drone"
                  : b.id === "tide"
                    ? "reef-guard"
                    : "echo",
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
    const danger = this.zones.find(
      (z) =>
        !z.done &&
        z.dodgeOnly &&
        (z.realm || 0) === (p.realm || 0) &&
        z.at - this.time < 0.23 &&
        z.at > this.time &&
        zoneContains(z, p),
    );
    if (danger && p.dodgeSeen !== danger.id) {
      p.dodgeSeen = danger.id;
      if (this.random() < 0.7)
        this.dodge(p, Number(p.id.replace(/\D/g, "")) % 2 ? -1 : 1);
    }

    const rawGoal = this.encounter?.botGoal(this, p);
    const objective = rawGoal ? this.encounter.navigate(p, rawGoal) : null;
    if (objective) {
      const dx = objective.x - p.x,
        dy = objective.y - p.y,
        d = Math.hypot(dx, dy) || 1;
      p.input = cleanInput({
        revive: true,
        aim: Math.atan2(dy, dx),
        aimX: objective.x,
        aimY: objective.y,
      });
      p.aim = p.input.aim;
      if (d > 45) {
        p.x += (dx / d) * this.speedFor(p) * 0.85 * dt;
        p.y += (dy / d) * this.speedFor(p) * 0.85 * dt;
      }
      if (["ice-lock", "seal"].includes(objective.kind)) this.attack(p);
      return;
    }

    if (p.aiNext > this.time && p.aiGoal) {
      p.input = cleanInput();
      p.input.revive = !!p.aiRevive;
      const dx = p.aiGoal.x - p.x,
        dy = p.aiGoal.y - p.y,
        d = Math.hypot(dx, dy) || 1;
      if (d > 18) {
        const speed =
          this.speedFor(p) * 0.95 * (p.slowUntil > this.time ? 0.7 : 1);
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
          (x / d) *
          this.speedFor(p) *
          0.95 *
          (p.slowUntil > this.time ? 0.7 : 1) *
          dt;
        p.y +=
          (y / d) *
          this.speedFor(p) *
          0.95 *
          (p.slowUntil > this.time ? 0.7 : 1) *
          dt;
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
      this.cinematic = this.sceneQueue.shift() || null;
      for (const p of this.players.values()) {
        p.input = cleanInput();
        p.last = cleanInput();
      }
      if (this.cinematic) return;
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
    for (const t of [b, ...this.adds])
      if (
        t.hp > 0 &&
        t.burnUntil > this.time &&
        (t.burnNext || 0) < this.time
      ) {
        this.hit(t, 18, t.burnOwner);
        t.burnNext = this.time + 1;
      }
    if (this.cinematic || this.phase !== "playing") return;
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
      this.pendingShots = [];
      b.attackTimer = 2.5;
      b.recoveryUntil = this.time + 1.3;
      this.zones = [];
      this.projectiles = this.projectiles.filter((q) => !q.enemy);
      this.encounter = new Encounter(this);
      this.startScene(
        "phase",
        {
          title: PHASE_NAMES[b.id][b.phase - 1],
          subtitle: `STAGE ${b.phase} / ${b.phases}`,
        },
        2.6,
      );
      this.emit("phase", { x: b.x, y: b.y, color: spec.color, phase: b.phase });
    }
    if (this.cinematic) return;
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
      p.shield = Math.max(0, p.shield - dt * 7);
      p.attackCd = Math.max(0, p.attackCd - dt);
      p.dashCd = Math.max(0, p.dashCd - dt);
      p.swapCd = Math.max(0, (p.swapCd || 0) - dt);
      p.cooldowns = p.cooldowns.map((n) => Math.max(0, n - dt));
      p.energy = clamp(p.energy + dt * 0.7, 0, 100);
      p.stamina = clamp(
        p.stamina +
          dt *
            (p.input.guard
              ? -12
              : this.time >= (p.staminaReadyAt || 0)
                ? 22
                : 0),
        0,
        100,
      );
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
            this.speedFor(p) *
            1.15 *
            (p.slowUntil > this.time ? 0.7 : 1) *
            (i.guard ? 0.55 : 1) *
            (p.hasteUntil > this.time ? 1.2 : 1);
        p.x += (x / d) * speed * dt;
        p.y += (y / d) * speed * dt;
        if (i.dodgeLeft && !p.last.dodgeLeft) this.dodge(p, -1);
        else if (i.dodgeRight && !p.last.dodgeRight) this.dodge(p, 1);
        else if (i.dash && !p.last.dash) this.dodge(p);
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
        if (p.realm || !zoneContains(terrain, p)) continue;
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
            (q.realm || 0) === (p.realm || 0) &&
            q.down &&
            !q.dead &&
            Math.hypot(q.x - p.x, q.y - p.y) < 75,
        );
        if (q) {
          q.helpAt = this.time;
          q.revive += dt;
          if (q.revive >= REVIVE_SECONDS) {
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
        this.encounter?.chargeImpact(this, b.charge.x, b.charge.y);
        b.x = b.charge.x;
        b.y = b.charge.y;
        b.charge = null;
        b.recoveryUntil = Math.max(
          b.recoveryUntil || 0,
          this.time + 1.1 * DIFFICULTIES[this.difficulty].cadence,
        );
      } else if (this.time >= b.charge.at) {
        const dx = b.charge.x - b.x,
          dy = b.charge.y - b.y,
          d = Math.hypot(dx, dy) || 1;
        b.x += (dx / d) * Math.min(d, 1400 * dt);
        b.y += (dy / d) * Math.min(d, 1400 * dt);
        if (d < 15) {
          this.encounter?.chargeImpact(this, b.x, b.y);
          b.charge = null;
          b.recoveryUntil = Math.max(
            b.recoveryUntil || 0,
            this.time + 1.1 * DIFFICULTIES[this.difficulty].cadence,
          );
        }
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
        const slow =
          b.windupUntil > this.time ? 0 : b.frozenUntil > this.time ? 0.35 : 1;
        b.x += b.vx * dt * slow;
        b.y += b.vy * dt * slow;
      }
    }
    confine(b);
    const close = [...this.players.values()].find(
      (p) =>
        !p.realm &&
        !p.dead &&
        !p.down &&
        Math.hypot(p.x - b.x, p.y - b.y) < 110,
    );
    if (
      close &&
      !b.charge &&
      (b.meleeAt || 0) < this.time &&
      this.time >= (b.recoveryUntil || 0)
    ) {
      this.zone("cone", b.x, b.y, {
        angle: Math.atan2(close.y - b.y, close.x - b.x),
        r: 190,
        spread: 0.9,
        at: this.time + 0.6,
        damage: 30,
        trackBoss: true,
        lockAt: this.time + 0.4,
      });
      b.meleeAt = this.time + 2.5;
      b.recoveryUntil =
        this.time + 0.6 + 1.1 * DIFFICULTIES[this.difficulty].cadence;
    }
    if (b.charge) this.encounter?.chargeImpact(this, b.x, b.y);
    b.attackTimer -= dt;
    if (
      b.attackTimer <= 0 &&
      this.time >= (b.recoveryUntil || 0) &&
      !this.zones.some((z) => !z.done && !z.repeat && z.major)
    )
      this.bossAttack();
    if (this.cinematic) return;
    for (const e of this.adds) {
      if (e.hp <= 0) continue;
      const p = [...this.players.values()]
        .filter((p) => !p.down && !p.dead && (p.realm || 0) === (e.realm || 0))
        .sort(
          (p, q) =>
            Math.hypot(p.x - e.x, p.y - e.y) - Math.hypot(q.x - e.x, q.y - e.y),
        )[0];
      if (!p) continue;
      if (
        Math.hypot(p.x - e.x, p.y - e.y) < 60 &&
        (e.meleeAt || 0) < this.time
      ) {
        this.zone("circle", e.x, e.y, {
          realm: e.realm || 0,
          r: 80,
          at: this.time + 0.6,
          damage: 20,
          repeat: true,
        });
        e.meleeAt = this.time + 1.8;
      }
      const a = Math.atan2(p.y - e.y, p.x - e.x);
      if (e.type !== "crystal") {
        e.x += Math.cos(a) * 65 * dt * (e.frozenUntil > this.time ? 0.25 : 1);
        e.y += Math.sin(a) * 65 * dt * (e.frozenUntil > this.time ? 0.25 : 1);
      }
      e.attack -= dt;
      if (e.attack <= 0) {
        e.attack = 1.8;
        this.queueEnemyShot({
          id: ++this.serial,
          x: e.x,
          y: e.y,
          vx: Math.cos(a) * 180,
          vy: Math.sin(a) * 180,
          life: 4,
          damage: 16,
          enemy: true,
          realm: e.realm || 0,
          kind: b.id,
          color: spec.color,
        });
      }
    }
    this.encounter?.step(this, dt);
    if (this.cinematic) return;
    this.stepDeployables(dt);
    for (const z of this.zones)
      if (!z.done && this.time < (z.lockAt || 0)) {
        const target = z.trackBoss ? b : this.players.get(z.trackTarget);
        if (target && (target.realm || 0) === (z.realm || 0)) {
          z.x = target.x;
          z.y = target.y;
        }
      }
    const ready = this.pendingShots.filter((q) => q.releaseAt <= this.time);
    this.pendingShots = this.pendingShots.filter(
      (q) => q.releaseAt > this.time,
    );
    this.projectiles.push(...ready.map(({ releaseAt, ...q }) => q));
    const living = [...this.players.values()].filter((p) => !p.down && !p.dead);
    for (const z of this.zones)
      if (!z.done && z.at <= this.time) {
        z.done = true;
        if (z.warningOnly) continue;
        if (
          z.kind === "ember" &&
          z.shape === "circle" &&
          !z.repeat &&
          !z.dodgeOnly
        )
          for (let i = 1; i <= 3; i++)
            this.zone("circle", z.x, z.y, {
              kind: "ember",
              r: z.r * 0.55,
              damage: 12,
              at: this.time + i * 0.6,
              repeat: true,
            });
        for (const p of living)
          if ((p.realm || 0) === (z.realm || 0) && zoneContains(z, p))
            this.damage(p, z.damage, z);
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
          realm: z.realm || 0,
          angle: z.angle,
          length: z.length,
          width: z.width,
          kind: z.kind,
        });
      }
    for (const f of this.fields)
      if (!f.done && f.at <= this.time) {
        f.done = true;
        const caster = this.players.get(f.owner);
        if (!caster || (caster.realm || 0) !== (f.realm || 0)) continue;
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
        for (const target of this.targets(this.players.get(f.owner)))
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
          realm: f.realm || 0,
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
      if (q.returnAt && this.time >= q.returnAt) {
        if (!q.returned) {
          q.returned = true;
          q.hit = [];
        }
        const owner = this.players.get(q.owner);
        if (owner) {
          const a = Math.atan2(owner.y - q.y, owner.x - q.x);
          q.vx = Math.cos(a) * 750;
          q.vy = Math.sin(a) * 750;
          if (Math.hypot(owner.x - q.x, owner.y - q.y) < 25) q.life = 0;
        }
      }
      if (
        !q.enemy &&
        (this.players.get(q.owner)?.realm || 0) !== (q.realm || 0)
      )
        q.life = 0;
      if (q.life <= 0) continue;
      const ox = q.x,
        oy = q.y;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      for (const target of q.enemy
        ? living.filter((p) => (p.realm || 0) === (q.realm || 0))
        : this.targets(this.players.get(q.owner)).filter(
            (t) => !q.hit.includes(t.id),
          )) {
        const dx = q.x - ox,
          dy = q.y - oy,
          t = clamp(
            ((target.x - ox) * dx + (target.y - oy) * dy) /
              (dx * dx + dy * dy || 1),
            0,
            1,
          ),
          r = q.enemy ? 20 : target === b ? 70 : target.objective ? 32 : 22;
        if (Math.hypot(target.x - ox - dx * t, target.y - oy - dy * t) < r) {
          if (q.enemy) {
            this.damage(target, q.damage, q);
            q.life = 0;
            break;
          } else {
            this.hit(target, q.damage, q.owner);
            if (q.freeze) target.frozenUntil = this.time + q.freeze;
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
      this.sceneQueue = [];
      this.cinematic = {
        id: ++this.serial,
        kind: "wipe",
        x: b.x,
        y: b.y,
        realm: 0,
        boss: b.id,
        color: spec.color,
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
      bossQueue: this.bossQueue,
      difficulty: this.difficulty,
      round: this.round,
      phase: this.phase,
      stage: this.stage,
      ascension: this.ascension,
      battleTime: this.battleTime,
      campTime: this.campTime,
      ready: this.ready,
      cinematic: this.cinematic,
      boss: this.boss,
      encounter: this.encounter?.summary(this.time),
      deployables: this.deployables || [],
      attackName: this.attackName,
      attackUntil: this.attackUntil,
      kills: this.kills,
      players: [...this.players.values()].map(
        ({
          input,
          last,
          profileId,
          objectivePath,
          objectiveDetour,
          mastery,
          moveLoadouts,
          moveLibrary,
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
