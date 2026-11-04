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
      grounded: this.mode === "tag",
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
      sheriff: false,
      sheriffAmmo: 0,
      suspect: null,
      sabotageCd: 0,
      disguiseCd: 0,
      monster: false,
      creature: null,
      dead: false,
      escaped: false,
      hp: 3,
      maxHp: 3,
      knockX: 0,
      knockY: 0,
      wallImpact: false,
      abilityCd: 0,
      power: null,
      stun: 0,
      temporalHaste: 0,
      stolenAbility: null,
      stolenUltimates: [],
      anchor: null,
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
        realName: profile(data).name,
        realColor: profile(data).color,
        classId:
          this.mode === "tag"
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
    this.ensureSheriff();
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
    this.ensureSheriff();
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
            classId: ["guard", "mimic", "chronos"][n % 3],
          },
          true,
        );
      p.dead = false;
      p.spectator = false;
      bots.push(p);
    }
    this.ensureSheriff();
  }
  ensureSheriff() {
    if (
      this.mode !== "lights" ||
      [...this.players.values()].some((p) => p.sheriff)
    )
      return;
    const candidates = [...this.players.values()].filter(
      (p) => !p.monster && !p.dead,
    );
    if (candidates.length) {
      const p = candidates[Math.floor(this.rng() * candidates.length)];
      p.sheriff = true;
      p.sheriffAmmo = this.sheriffSpent ? 0 : 1;
    }
  }
  chooseTagger() {
    const list = [...this.players.values()].filter((p) => !p.dead);
    for (const p of this.players.values()) {
      p.tagged = false;
      p.monster = false;
      p.creature = null;
      p.sheriff = false;
      p.sheriffAmmo = 0;
    }
    if (list.length) {
      const p = list[Math.floor(this.rng() * list.length)];
      p.immune = 3;
      if (this.mode === "lights") {
        p.monster = true;
        const types = Object.keys(CREATURES);
        p.creature = types[Math.floor(this.rng() * types.length)];
        p.ultimate = 0;
        p.hp = 3;
        p.attackCd = 12;
      } else p.tagged = true;
    }
    this.ensureSheriff();
  }
  newRound() {
    this.round++;
    this.map = makeMap(Math.floor(this.rng() * 0xffffffff), this.mode);
    this.nav = new Navigation(this.map);
    this.remaining = this.mode === "lights" ? 480 : ROUND_SECONDS;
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
    this.sheriffSpent = false;
    this.bodies = [];
    this.jammed = 0;
    this.traps = [];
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
    this.exit = {
      x: (this.map.width || 2400) / 2,
      y: (this.map.height || 1600) - 90,
    };
    for (const p of this.players.values()) {
      this.reset(p, this.spawn());
      p.name = p.realName || p.name;
      p.color = p.realColor || p.color;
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
      (this.mode === "tag" ? p.tagged !== q.tagged : p.monster !== q.monster)
    );
  }
  setAim(p, data) {
    if (!data || !Number.isFinite(data.ax) || !Number.isFinite(data.ay)) return;
    const d = Math.hypot(data.ax, data.ay);
    if (d > 0.00001) {
      p.ax = data.ax / d;
      p.ay = data.ay / d;
    }
  }
  attack(id, aimData) {
    const p = this.players.get(id);
    if (!p || p.dead || p.stun > 0 || this.phase !== "playing") return;
    this.setAim(p, aimData);
    if (this.mode === "lights" && p.sheriff) {
      if (p.sheriffAmmo <= 0) return;
      p.sheriffAmmo = 0;
      this.sheriffSpent = true;
      this.projectiles.push({
        id: this.id(),
        from: id,
        x: p.x + (p.ax ?? 1) * 25,
        y: p.y + (p.ay ?? 0) * 25,
        vx: (p.ax ?? 1) * 1100,
        vy: (p.ay ?? 0) * 1100,
        life: 0.7,
        kind: "sheriff",
      });
      this.emit("shot", { player: id, x: p.x, y: p.y });
      return;
    }
    if (p.monster) {
      if (p.attackCd > 0) return;
      const q = [...this.players.values()].find(
        (q) =>
          this.enemy(p, q) &&
          q.immune <= 0 &&
          Math.hypot(q.x - p.x, q.y - p.y) < 75 &&
          lineClear(p, q, this.map),
      );
      if (!q) return;
      p.attackCd = 18;
      q.hp = 0;
      q.dead = true;
      this.checks.delete(q.id);
      this.bodies.push({
        id: q.id,
        name: q.name,
        color: q.color,
        x: q.x,
        y: q.y,
      });
      for (const witness of this.players.values())
        if (
          witness !== p &&
          !witness.dead &&
          Math.hypot(witness.x - p.x, witness.y - p.y) < 300 &&
          lineClear(witness, p, this.map)
        )
          witness.suspect = p.id;
      this.emit("claw", { x: p.x, y: p.y, player: id });
      this.emit("down", { player: q.id, name: q.name, x: q.x, y: q.y });
      return;
    }
    if (this.mode !== "tag") return;
    if (p.classId === "mimic") {
      if (!p.stolenAbility) return;
      const copied = p.stolenAbility;
      p.stolenAbility = null;
      this.castNormal(p, copied, true);
      return;
    }
    this.castNormal(p, p.classId, false);
  }
  castNormal(p, type, copied = false) {
    if (type === "chronos" && p.anchor) {
      const a = p.anchor;
      p.anchor = null;
      if (this.time < a.until && !solid(a.x, a.y, this.map.walls)) {
        p.x = a.x;
        p.y = a.y;
        p.vy = 0;
        p.stamina = 100;
        p.grounded = false;
        this.emit("rewind", { x: p.x, y: p.y, player: p.id });
        return;
      }
    }
    if (!copied && p.cooldown > 0) return;
    if (type === "guard") {
      if (!copied) p.cooldown = 7;
      this.projectiles.push({
        id: this.id(),
        from: p.id,
        x: p.x + (p.ax || 0) * 24,
        y: p.y + (p.ay || 0) * 24,
        vx: (p.ax ?? 1) * 760,
        vy: (p.ay ?? 0) * 760,
        life: 0.45,
        kind: "taser",
      });
      this.emit("shot", { x: p.x, y: p.y, player: p.id });
    } else if (type === "chronos") {
      if (!copied) p.cooldown = 10;
      // A copied anchor resolves automatically after 2 seconds, so it remains one activation.
      p.anchor = {
        x: p.x,
        y: p.y,
        until: this.time + (copied ? 2 : 6),
        automatic: copied,
      };
      this.emit("anchor", { x: p.x, y: p.y, player: p.id });
    }
  }
  usePower(id) {
    const p = this.players.get(id);
    if (
      this.mode !== "tag" ||
      !p ||
      !p.power ||
      p.dead ||
      p.stun > 0 ||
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
  ultimate(id, aimData) {
    const p = this.players.get(id);
    if (!p || p.dead || p.stun > 0 || this.phase !== "playing") return;
    this.setAim(p, aimData);
    if (p.monster) {
      if (p.ultimate < 100) return;
      p.ultimate = 0;
      if (p.creature === "wraith") this.blackout = 6;
      if (p.creature === "brute") p.dash = 3;
      if (p.creature === "stalker") this.reveal = 6;
      this.emit("ultimate", { x: p.x, y: p.y, player: id, kind: p.creature });
      return;
    }
    if (this.mode !== "tag") return;
    if (p.classId === "mimic" && p.stolenUltimates.length) {
      this.castUltimate(p, p.stolenUltimates.shift());
      return;
    }
    if (p.ultimate < 100) return;
    if (p.classId === "mimic") {
      const targets = [...this.players.values()].filter(
        (q) =>
          q !== p &&
          !q.dead &&
          q.classId &&
          (q.classId !== "mimic" || q.stolenUltimates.length),
      );
      for (let i = targets.length - 1; i > 0; i--) {
        const j = Math.floor(this.rng() * (i + 1));
        [targets[i], targets[j]] = [targets[j], targets[i]];
      }
      p.stolenUltimates = targets
        .slice(0, 3)
        .map((q) => (q.classId === "mimic" ? q.stolenUltimates[0] : q.classId));
      if (!p.stolenUltimates.length) return;
      p.ultimate = 0;
      this.emit("theft", {
        player: id,
        count: p.stolenUltimates.length,
        x: p.x,
        y: p.y,
      });
      return;
    }
    p.ultimate = 0;
    this.castUltimate(p, p.classId);
  }
  castUltimate(p, type) {
    if (type === "guard") {
      const candidates = [...this.map.spots].filter(
        (s) =>
          Math.hypot(s.x - p.x, s.y - p.y) > 120 &&
          !this.traps.some((t) => Math.hypot(t.x - s.x, t.y - (s.y + 14)) < 90),
      );
      let added = 0;
      while (candidates.length && added < 3) {
        const i = Math.floor(this.rng() * candidates.length),
          spot = candidates.splice(i, 1)[0];
        this.traps.push({
          id: this.id(),
          owner: p.id,
          x: spot.x,
          y: spot.y + 14,
          life: 45,
          armAt: this.time + 0.75,
        });
        added++;
      }
      const owned = this.traps.filter((t) => t.owner === p.id);
      while (owned.length > 18) {
        const oldest = owned.shift();
        this.traps = this.traps.filter((t) => t !== oldest);
      }
    } else if (type === "chronos") {
      p.dash = 5;
      p.temporalHaste = 5;
      p.stamina = 100;
      for (const q of this.players.values())
        if (
          q !== p &&
          !q.dead &&
          q.shield <= 0 &&
          Math.hypot(p.x - q.x, p.y - q.y) < 460 &&
          lineClear(p, q, this.map)
        )
          q.slow = 4;
    }
    this.emit("ultimate", { x: p.x, y: p.y, player: p.id, kind: type });
  }
  ability(id, aimData) {
    const p = this.players.get(id);
    if (!p || p.dead || p.stun > 0 || this.phase !== "playing") return;
    this.setAim(p, aimData);
    if (this.mode === "tag") {
      this.usePower(id);
      return;
    }
    if (!p.monster || p.cooldown > 0) return;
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
  transferTag(hunter, p) {
    if (hunter.classId === "mimic")
      hunter.stolenAbility =
        p.classId === "mimic" ? p.stolenAbility : p.classId;
    hunter.tagged = false;
    hunter.immune = 2;
    p.tagged = true;
    p.immune = 1;
    hunter.tags++;
    hunter.score += 25;
    hunter.ultimate = Math.min(100, hunter.ultimate + 15);
    this.emit("tag", { from: hunter.id, to: p.id, x: p.x, y: p.y });
  }
  sabotage(id, kind) {
    const p = this.players.get(id);
    if (
      this.mode !== "lights" ||
      !p?.monster ||
      p.dead ||
      p.sabotageCd > 0 ||
      this.phase !== "playing"
    )
      return;
    if (kind === "jam") {
      this.jammed = 18;
      this.checks.clear();
    } else this.blackout = 12;
    p.sabotageCd = 30;
    this.emit("sabotage", {
      kind: kind === "jam" ? "jam" : "blackout",
      duration: kind === "jam" ? 18 : 12,
    });
  }
  disguise(id, data) {
    const p = this.players.get(id);
    if (
      this.mode !== "lights" ||
      !p?.monster ||
      p.dead ||
      p.disguiseCd > 0 ||
      this.phase !== "playing"
    )
      return;
    const looks = profile(data);
    p.name = looks.name;
    p.color = looks.color;
    p.disguiseCd = 8;
    this.emit("disguise", { player: id, x: p.x, y: p.y });
  }
  interact(id) {
    const p = this.players.get(id);
    if (
      !p ||
      p.dead ||
      p.monster ||
      this.phase !== "playing" ||
      this.mode !== "lights" ||
      this.jammed > 0 ||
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
    const target = 0.28 + this.rng() * 0.44,
      kind = ["timing", "sequence", "memory", "match"][
        Math.floor(this.rng() * 4)
      ];
    const pattern = Array.from(
      { length: kind === "sequence" ? 6 : kind === "memory" ? 4 : 5 },
      () => Math.floor(this.rng() * 4),
    );
    this.checks.set(id, {
      id: this.id(),
      kind,
      pattern,
      step: 0,
      lastChoiceAt: -100,
      generator: g.id,
      start: this.time + 4,
      work: 4,
      duration:
        kind === "timing"
          ? 3.2
          : kind === "sequence"
            ? 10
            : kind === "memory"
              ? 12
              : 9,
      target,
      width: 0.08,
    });
  }
  finishCheck(id, success) {
    const p = this.players.get(id),
      c = this.checks.get(id);
    if (!p || !c) return;
    this.checks.delete(id);
    const g = this.generators.find((g) => g.id === c.generator);
    if (!g) return;
    if (success) {
      g.progress = Math.min(100, g.progress + 5);
      p.score += 15;
      p.repairs++;
    } else {
      g.progress = Math.max(0, g.progress - 7);
      this.alert = { x: g.x, y: g.y, until: this.time + 7 };
    }
    this.emit("repair", { x: g.x, y: g.y, player: id, success });
    if (this.generators.every((g) => g.progress >= 100)) {
      this.exitOpen = true;
      this.emit("exit");
    }
  }
  skill(id, choice, checkId) {
    const p = this.players.get(id),
      c = this.checks.get(id);
    if (
      !p ||
      !c ||
      (checkId !== undefined && checkId !== c.id) ||
      this.time < c.start
    )
      return;
    const g = this.generators.find((g) => g.id === c.generator);
    if (
      !g ||
      p.dead ||
      Math.hypot(p.x - g.x, p.y - g.y) > 105 ||
      !lineClear(p, g, this.map)
    ) {
      this.checks.delete(id);
      return;
    }
    if (this.time > c.start + c.duration) {
      this.finishCheck(id, false);
      return;
    }
    if (c.kind === "timing") {
      const f = (this.time - c.start) / c.duration;
      this.finishCheck(id, Math.abs(f - c.target) <= c.width / 2 + 0.015);
      return;
    }
    if (c.kind === "memory" && this.time < c.start + 1.8) return;
    if (
      !Number.isInteger(choice) ||
      choice < 0 ||
      choice > 3 ||
      this.time - c.lastChoiceAt < 0.12
    )
      return;
    c.lastChoiceAt = this.time;
    if (choice !== c.pattern[c.step]) {
      this.finishCheck(id, false);
      return;
    }
    c.step++;
    if (c.step >= c.pattern.length) this.finishCheck(id, true);
  }
  platformBot(p, dt) {
    const hunter = [...this.players.values()].find((q) => q.tagged),
      target = p.tagged
        ? [...this.players.values()]
            .filter((q) => q !== p && !q.dead)
            .sort(
              (a, b) =>
                Math.hypot(a.x - p.x, a.y - p.y) -
                Math.hypot(b.x - p.x, b.y - p.y),
            )[0]
        : hunter;
    if (!target) {
      simulate(p, { x: 0 }, dt, this.map);
      return;
    }
    const platforms = [
        ...this.map.platforms,
        { id: "floor", x: 0, y: 1480, w: 2400 },
      ],
      current = platforms.find((q) => q.id === p.groundId) || platforms.at(-1);
    let goal =
        platforms.find((q) => q.id === target.groundId) || platforms.at(-1),
      targetX = target.x;
    if (!p.tagged && Math.hypot(p.x - target.x, p.y - target.y) < 500) {
      const choices = platforms.filter(
        (q) =>
          q.id !== current.id &&
          Math.abs(q.y - current.y) <= 200 &&
          Math.max(0, q.x - current.x - current.w, current.x - q.x - q.w) < 160,
      );
      goal =
        choices.sort(
          (a, b) =>
            Math.hypot(b.x + b.w / 2 - target.x, b.y - target.y) -
            Math.hypot(a.x + a.w / 2 - target.x, a.y - target.y),
        )[0] || current;
      targetX = p.x < target.x ? current.x + 35 : current.x + current.w - 35;
    }
    const queue = [current],
      came = new Map([[current.id, null]]);
    for (let i = 0; i < queue.length && !came.has(goal.id); i++) {
      const a = queue[i];
      for (const b of platforms) {
        if (came.has(b.id)) continue;
        const gap = Math.max(0, b.x - a.x - a.w, a.x - b.x - b.w);
        if (
          (b.y < a.y && a.y - b.y <= 205 && gap <= 160) ||
          (b.y > a.y && gap <= 150)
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
    if (next.id !== current.id)
      targetX = Math.max(next.x + 35, Math.min(next.x + next.w - 35, p.x));
    const dx = target.x - p.x,
      dy = target.y - p.y,
      d = Math.hypot(dx, dy) || 1;
    const input = {
      x: Math.abs(targetX - p.x) > 25 ? Math.sign(targetX - p.x) : 0,
      jump:
        !!p.grounded &&
        !p.jumpHeld &&
        next.y < current.y &&
        Math.abs(targetX - p.x) < 155,
      drop: !!p.grounded && next.y > current.y && current.id !== "floor",
      ax: dx / d,
      ay: dy / d,
      sprint: p.stamina > 20,
    };
    p.input = input;
    simulate(p, input, dt, this.map);
    if (d < 340 && this.rng() < dt * 0.8) this.attack(p.id);
    if (p.ultimate >= 100 || p.stolenUltimates.length) {
      if (this.rng() < dt * 0.5) this.ultimate(p.id);
    }
    if (p.power && d < 300 && this.rng() < dt) this.usePower(p.id);
  }
  clearSheriffLine(p, target) {
    const dx = target.x - p.x,
      dy = target.y - p.y,
      d = Math.hypot(dx, dy) || 1;
    return ![...this.players.values()].some((q) => {
      if (q === p || q === target || q.dead) return false;
      const along = ((q.x - p.x) * dx + (q.y - p.y) * dy) / d,
        side = Math.abs((q.x - p.x) * dy - (q.y - p.y) * dx) / d;
      return along > 0 && along < d && side < 35;
    });
  }
  bot(p, dt) {
    if (p.dead) return;
    if (this.mode === "tag" && this.map.platformer) {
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
    if (p.monster && p.bot) {
      if (p.sabotageCd <= 0 && this.rng() < dt * 0.015)
        this.sabotage(p.id, this.rng() < 0.5 ? "jam" : "blackout");
      const visible = [...this.players.values()].find(
        (q) =>
          q !== p &&
          !q.dead &&
          Math.hypot(q.x - p.x, q.y - p.y) < 300 &&
          lineClear(p, q, this.map),
      );
      if (visible && p.disguiseCd <= 0 && this.rng() < dt * 0.025)
        this.disguise(p.id, { name: visible.name, color: visible.color });
    }
    const all = [...this.players.values()],
      hunter = all.find((q) => q.tagged || (q.monster && p.suspect === q.id));
    let goal;
    const threatening =
      hunter &&
      hunter !== p &&
      Math.hypot(hunter.x - p.x, hunter.y - p.y) <
        (this.mode === "lights" && this.blackout > 0 ? 180 : 420) &&
      (this.mode === "tag" ||
        lineClear(hunter, p, this.map) ||
        Math.hypot(hunter.x - p.x, hunter.y - p.y) < 110);
    if (p.monster || p.tagged) {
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
      .filter(
        (q) =>
          this.enemy(p, q) &&
          (this.mode !== "lights" || p.monster || p.suspect === q.id),
      )
      .sort(
        (a, b) =>
          Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y),
      )[0];
    if (enemy) {
      const d = Math.hypot(enemy.x - p.x, enemy.y - p.y) || 1;
      input.ax = (enemy.x - p.x) / d;
      input.ay = (enemy.y - p.y) / d;
      if (
        d < (p.sheriff ? 550 : 300) &&
        lineClear(p, enemy, this.map) &&
        this.rng() < dt * 1.2 &&
        (!p.sheriff ||
          (p.suspect === enemy.id && this.clearSheriffLine(p, enemy)))
      )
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
        if (this.time >= c.start) {
          if (c.kind === "timing") {
            if (
              (this.time - c.start) / c.duration >=
              c.target + (c.botMiss ? 0.23 : 0)
            ) {
              this.skill(p.id);
              p.nextRepair = this.time + 1.8;
            }
          } else if (
            this.time - c.lastChoiceAt > 0.5 &&
            (c.kind !== "memory" || this.time > c.start + 1.8)
          ) {
            this.skill(
              p.id,
              c.botMiss ? (c.pattern[c.step] + 1) % 4 : c.pattern[c.step],
            );
            if (!this.checks.has(p.id)) p.nextRepair = this.time + 1.8;
          }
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
      .sort((a, b) => b.survived - a.survived)
      .slice(0, 3)
      .map((p) => ({
        name: p.name,
        color: p.color,
        time: Math.floor(p.survived),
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
    this.jammed = Math.max(0, this.jammed - dt);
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
      p.sabotageCd = Math.max(0, (p.sabotageCd || 0) - dt);
      p.disguiseCd = Math.max(0, (p.disguiseCd || 0) - dt);
      if (!p.dead) {
        if (this.mode === "tag" || p.monster)
          p.ultimate = Math.min(100, p.ultimate + dt * 2.3);
        if (!p.tagged && !p.monster) {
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
    for (const p of this.players.values())
      if (p.anchor && this.time >= p.anchor.until) {
        const a = p.anchor;
        p.anchor = null;
        if (a.automatic && !solid(a.x, a.y, this.map.walls)) {
          p.x = a.x;
          p.y = a.y;
          p.vy = 0;
          p.stamina = 100;
          this.emit("rewind", { player: p.id, x: p.x, y: p.y });
        }
      }
    for (const trap of this.traps) {
      trap.life -= dt;
      if (this.time < trap.armAt) continue;
      for (const p of this.players.values())
        if (
          p.id !== trap.owner &&
          !p.dead &&
          p.immune <= 0 &&
          p.shield <= 0 &&
          Math.abs(p.x - trap.x) < 32 &&
          Math.abs(p.y + 14 - trap.y) < 35
        ) {
          p.stun = 5;
          p.knockX = 0;
          p.knockY = 0;
          trap.life = 0;
          this.emit("trap", {
            x: trap.x,
            y: trap.y,
            player: p.id,
            owner: trap.owner,
          });
          break;
        }
    }
    this.traps = this.traps.filter((t) => t.life > 0);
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
            (bolt.kind === "sheriff"
              ? q !== from && !q.dead
              : this.enemy(from, q)) &&
            Math.hypot(q.x - bolt.x, q.y - bolt.y) < 24
          ) {
            if (bolt.kind === "sheriff") {
              bolt.life = 0;
              q.dead = true;
              q.hp = 0;
              this.emit("hit", { player: q.id, x: q.x, y: q.y });
              this.finish(
                q.monster
                  ? "Survivors win · Impostor shot"
                  : "Impostor wins · Sheriff shot an innocent",
              );
              break;
            }
            if (bolt.kind !== "pulse")
              this.tethers.push({
                from: from.id,
                to: q.id,
                life: 2.2,
              });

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
        this.finishCheck(id, false);
      }
    }
    if (this.mode === "tag") {
      const hunter = [...this.players.values()].find((p) => p.tagged);
      if (hunter && hunter.immune <= 0 && hunter.stun <= 0)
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
            this.transferTag(hunter, p);
            break;
          }
    } else if (this.mode === "lights") {
      const alive = [...this.players.values()].filter(
        (p) => !p.monster && !p.dead,
      );
      if (!alive.length && this.players.size > 1)
        this.finish(this.escaped ? "Survivors escaped" : "Impostor wins");
    }
    if (this.remaining <= 0)
      this.finish(
        this.mode === "lights"
          ? this.escaped
            ? "Survivors escaped"
            : "Impostor wins"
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
        realName,
        realColor,
        suspect,
        ...safe
      } = p;
      delete safe.nextPath;
      delete safe.goalUntil;
      delete safe.fleeUntil;
      if (this.mode === "tag") {
        delete safe.hp;
        delete safe.maxHp;
        delete safe.kills;
        delete safe.deaths;
      }
      if (this.mode === "lights" && p.id !== viewerId) {
        safe.monster = false;
        safe.creature = null;
        safe.sheriff = false;
        safe.sheriffAmmo = 0;
        safe.sabotageCd = 0;
        safe.disguiseCd = 0;
        safe.ultimate = 0;
        safe.attackCd = 0;
        safe.cooldown = 0;
        safe.score = 0;
        safe.survived = 0;
        safe.tags = 0;
        safe.nextRepair = 0;
        safe.hp = p.dead ? 0 : 3;
      }

      return {
        ...safe,
        x: Math.round(p.x * 10) / 10,
        y: Math.round(p.y * 10) / 10,
        score:
          this.mode === "lights" && p.id !== viewerId ? 0 : Math.floor(p.score),
        survived:
          this.mode === "lights" && p.id !== viewerId
            ? 0
            : Math.floor(p.survived),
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
      traps: this.traps,
      pickups: this.pickups.map((p) => ({
        ...p,
        respawn: Math.ceil(p.respawn),
      })),
      players,
      roster: [...this.players.values()].map((p) => ({
        id: p.id,
        name: p.name,
        color: p.color,
        score: this.mode === "lights" ? 0 : Math.floor(p.score),
        tags: p.tags,
        bot: p.bot,
        monster: p.id === viewerId && p.monster,
        dead: p.dead,
        tagged: p.tagged,
        sheriff: p.id === viewerId && p.sheriff,
      })),
      bodies: this.bodies.filter(visible),
      jammed: this.jammed,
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
      check: checks
        ? {
            id: checks.id,
            generator: checks.generator,
            kind: checks.kind,
            start: checks.start,
            work: checks.work,
            duration: checks.duration,
            target: checks.target,
            width: checks.width,
            step: checks.step,
            length: checks.pattern.length,
            pattern:
              checks.kind === "sequence" ||
              (checks.kind === "memory" && this.time < checks.start + 1.8)
                ? checks.pattern
                : undefined,
            symbol:
              checks.kind === "match" ? checks.pattern[checks.step] : undefined,
          }
        : null,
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
