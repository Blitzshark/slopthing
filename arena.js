import { randomBytes } from "node:crypto";
import {
  makeMap,
  move,
  simulate,
  profile,
  CREATURES,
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
    mode = "lights",
    onReward = () => {},
  } = {}) {
    this.mode = "lights";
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
      fx: 1,
      fy: 0,
      ax: 1,
      ay: 0,
      aimPitch: 0,
      crouched: false,
      flashlight: true,
      sheriff: false,
      sheriffAmmo: 0,
      gunEquipped: false,
      knifeEquipped: false,
      knifeReadyAt: 0,
      revealed: false,
      transforming: 0,
      revealCd: 0,
      nextHuntAt: 0,
      fakeTaskUntil: 0,
      suspect: null,
      sabotageCd: 0,
      disguiseCd: 0,
      monster: false,
      creature: null,
      dead: false,
      escaped: false,
      hp: 3,
      dash: 0,
      slow: 0,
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
        bot,
        score: 0,
        tags: 0,
        seq: 0,
        lastInput: this.time,
        joined: this.time,
      };
    this.reset(p, this.spawn());
    this.players.set(id, p);
    if (![...this.players.values()].some((q) => q.monster)) this.assignRoles();
    this.ensureSheriff();
    return p;
  }
  spawn() {
    return this.map.spots[Math.floor(this.rng() * this.map.spots.length)];
  }
  remove(id) {
    const p = this.players.get(id),
      was = p?.monster;
    if (p?.sheriff && !p.dead) this.dropGun(p);
    this.players.delete(id);
    this.checks.delete(id);
    if (was) this.assignRoles();
    this.fillBots();
    this.ensureSheriff();
  }
  fillBots() {
    const humans = [...this.players.values()].filter((p) => !p.bot).length,
      bots = [...this.players.values()].filter((p) => p.bot),
      need = Math.max(0, this.botTarget - humans);
    while (bots.length > need) {
      const p = bots.pop(),
        was = p.monster;
      this.players.delete(p.id);
      if (was) this.assignRoles();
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
      !!this.gunDrop ||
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
  assignRoles() {
    const list = [...this.players.values()].filter((p) => !p.dead);
    for (const p of this.players.values()) {
      p.monster = false;
      p.creature = null;
      p.sheriff = false;
      p.sheriffAmmo = 0;
      p.gunEquipped = false;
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
        p.nextHuntAt = this.time + 18 + this.rng() * 12;
      }
    }
    this.ensureSheriff();
  }
  newRound() {
    this.round++;
    this.map = makeMap(Math.floor(this.rng() * 0xffffffff));
    this.nav = new Navigation(this.map);
    this.remaining = 480;
    this.phase = "playing";
    this.startedAt = this.time;

    this.gunDrop = null;
    this.sheriffSpent = false;
    this.bodies = [];
    this.jammed = 0;

    this.projectiles = [];
    this.tethers = [];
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
    this.assignRoles();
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
      crouch: !!m.crouch,
      light: m.light !== false,
    });
    p.lastInput = this.time;
  }
  enemy(p, q) {
    return p !== q && !q.dead && p.monster !== q.monster;
  }
  setAim(p, data) {
    if (Number.isFinite(data?.pitch))
      p.aimPitch = Math.max(-1.3, Math.min(1.3, data.pitch));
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
      if (p.sheriffAmmo <= 0 || !p.gunEquipped || p.transforming > 0) return;
      p.sheriffAmmo = 0;
      p.gunEquipped = false;
      this.sheriffSpent = true;
      this.projectiles.push({
        id: this.id(),
        from: id,
        x: p.x + (p.ax ?? 1) * 25,
        y: p.y + (p.ay ?? 0) * 25,
        vx: (p.ax ?? 1) * 1100 * Math.cos(p.aimPitch || 0),
        vy: (p.ay ?? 0) * 1100 * Math.cos(p.aimPitch || 0),
        elevation: p.crouched ? 60 : 92,
        elevationV: Math.sin(p.aimPitch || 0) * 1100,
        life: 1.2,
        kind: "sheriff",
      });
      this.emit("shot", { player: id, x: p.x, y: p.y });
      return;
    }
    if (p.monster) {
      if (p.transforming > 0 || this.time < p.knifeReadyAt) return;
      p.knifeEquipped = true;
      this.emit("stab", { x: p.x, y: p.y, player: id });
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
      this.kill(p, q);
      return;
    }
  }
  dropGun(p) {
    if (!p.sheriff) return;
    this.gunDrop = {
      id: this.id(),
      x: p.x,
      y: p.y,
      ammo: p.sheriffAmmo,
      droppedAt: this.time,
    };
    p.sheriff = false;
    p.sheriffAmmo = 0;
    p.gunEquipped = false;
    this.emit("gunDrop", { x: p.x, y: p.y });
  }
  kill(killer, victim) {
    if (victim.dead) return;
    victim.dead = true;
    victim.hp = 0;
    this.checks.delete(victim.id);
    this.dropGun(victim);
    this.bodies.push({
      id: victim.id,
      name: victim.name,
      color: victim.color,
      x: victim.x,
      y: victim.y,
    });
    for (const witness of this.players.values())
      if (
        witness !== killer &&
        !witness.dead &&
        Math.hypot(witness.x - killer.x, witness.y - killer.y) < 300 &&
        lineClear(witness, killer, this.map)
      )
        witness.suspect = killer.id;
    this.emit("down", {
      player: victim.id,
      name: victim.name,
      x: victim.x,
      y: victim.y,
    });
    killer.nextHuntAt = this.time + 24 + this.rng() * 8;
  }
  equipment(id) {
    const p = this.players.get(id);
    if (!p || p.dead || this.phase !== "playing") return;
    if (p.sheriff) p.gunEquipped = !p.gunEquipped;
    else if (p.monster) p.knifeEquipped = !p.knifeEquipped;
  }
  throwKnife(id, aimData) {
    const p = this.players.get(id);
    if (
      !p ||
      p.dead ||
      !p.monster ||
      this.time < p.knifeReadyAt ||
      p.attackCd > 0 ||
      p.transforming > 0 ||
      this.phase !== "playing"
    )
      return;
    this.setAim(p, aimData);
    p.knifeEquipped = true;
    p.knifeReadyAt = this.time + 5;
    p.attackCd = 5;
    this.projectiles.push({
      id: this.id(),
      from: id,
      x: p.x + (p.ax ?? 1) * 28,
      y: p.y + (p.ay ?? 0) * 28,
      vx: (p.ax ?? 1) * 1000 * Math.cos(p.aimPitch || 0),
      vy: (p.ay ?? 0) * 1000 * Math.cos(p.aimPitch || 0),
      elevation: p.crouched ? 60 : 90,
      elevationV: Math.sin(p.aimPitch || 0) * 1000,
      life: 1.15,
      kind: "knife",
    });
    this.emit("throw", { player: id, x: p.x, y: p.y });
  }
  revealForm(id) {
    const p = this.players.get(id);
    if (
      !p ||
      !p.monster ||
      p.dead ||
      p.revealCd > 0 ||
      this.phase !== "playing"
    )
      return;
    p.revealed = !p.revealed;
    p.transforming = p.revealed ? 1.8 : 1;
    p.revealCd = 8;
    p.knifeEquipped = false;
    this.emit("transform", {
      player: id,
      x: p.x,
      y: p.y,
      revealed: p.revealed,
    });
  }
  ultimate(id, aimData) {
    const p = this.players.get(id);
    if (
      !p ||
      p.dead ||
      !p.monster ||
      p.ultimate < 100 ||
      this.phase !== "playing"
    )
      return;
    this.setAim(p, aimData);
    p.ultimate = 0;
    if (p.creature === "wraith") this.blackout = 6;
    if (p.creature === "brute") p.dash = 3;
    if (p.creature === "stalker") this.reveal = 6;
    this.emit("ultimate", { x: p.x, y: p.y, player: id, kind: p.creature });
  }
  ability(id, aimData) {
    const p = this.players.get(id);
    if (
      !p ||
      p.dead ||
      !p.monster ||
      p.cooldown > 0 ||
      this.phase !== "playing"
    )
      return;
    this.setAim(p, aimData);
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
        (p.ax ?? 1) * (p.creature === "stalker" ? 240 : 140),
        (p.ay ?? 0) * (p.creature === "stalker" ? 240 : 140),
        this.map,
      );
    this.emit("creature", { x: p.x, y: p.y, player: id, kind: p.creature });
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
      p.revealed ||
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
      this.checks.has(id)
    )
      return;
    if (
      this.gunDrop &&
      Math.hypot(p.x - this.gunDrop.x, p.y - this.gunDrop.y) < 85
    ) {
      p.sheriff = true;
      p.sheriffAmmo = this.gunDrop.ammo;
      p.gunEquipped = false;
      this.gunDrop = null;
      this.emit("gunPickup", { player: id, x: p.x, y: p.y });
      return;
    }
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
    if (this.jammed > 0) return;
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
      hunter = all.find((q) => q.monster && p.suspect === q.id);
    let goal;
    const threatening =
      hunter &&
      hunter !== p &&
      Math.hypot(hunter.x - p.x, hunter.y - p.y) <
        (this.mode === "lights" && this.blackout > 0 ? 180 : 420) &&
      (lineClear(hunter, p, this.map) ||
        Math.hypot(hunter.x - p.x, hunter.y - p.y) < 110);
    p.aiHuntTarget = null;
    if (p.monster && !p.revealed) {
      const isolated = all
        .filter(
          (q) =>
            this.enemy(p, q) &&
            Math.hypot(p.x - q.x, p.y - q.y) < 430 &&
            lineClear(p, q, this.map) &&
            !all.some(
              (w) =>
                w !== p &&
                w !== q &&
                !w.dead &&
                Math.hypot(w.x - q.x, w.y - q.y) < 330 &&
                lineClear(w, q, this.map),
            ),
        )
        .sort(
          (a, b) =>
            Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y),
        )[0];
      const exposed = all.some(
        (q) => q.suspect === p.id && Math.hypot(q.x - p.x, q.y - p.y) < 300,
      );
      if (exposed && p.revealCd <= 0) this.revealForm(p.id);
      if (!p.revealed && (this.time < p.nextHuntAt || !isolated)) {
        p.knifeEquipped = false;
        let g = p.goalUntil > this.time && p.goal ? p.goal : null;
        if (!g) {
          const choices = this.generators.filter(
            (g) => g.id !== p.lastFakeGenerator && g.progress < 100,
          );
          g = (choices.length ? choices : this.generators)[
            Math.floor(this.rng() * (choices.length || this.generators.length))
          ];
          p.goal = g;
          p.goalUntil = this.time + 14;
        }
        if (g && Math.hypot(p.x - g.x, p.y - g.y) < 90) {
          if (!p.fakeTaskUntil)
            p.fakeTaskUntil = this.time + 3 + this.rng() * 2;
          if (this.time < p.fakeTaskUntil) {
            p.input = { x: 0, ax: 0, ay: 1 };
            simulate(p, p.input, dt, this.map);
            return;
          }
          p.lastFakeGenerator = g.id;
          p.fakeTaskUntil = 0;
          p.goalUntil = 0;
          p.goal = null;
        }
        goal = g || this.spawn();
      } else if (isolated) {
        goal = isolated;
        p.aiHuntTarget = isolated.id;
      }
    }
    if (p.monster && !goal) {
      let candidates = all.filter(
        (q) =>
          this.enemy(p, q) &&
          q.ghost <= 0 &&
          (!p.monster ||
            this.reveal > 0 ||
            (Math.hypot(q.x - p.x, q.y - p.y) < 430 &&
              lineClear(p, q, this.map))),
      );
      const q = candidates.sort(
        (a, b) =>
          Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y),
      )[0];
      if (q) {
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
    if (
      !p.monster &&
      this.gunDrop &&
      this.time - this.gunDrop.droppedAt > 2 &&
      Math.hypot(p.x - this.gunDrop.x, p.y - this.gunDrop.y) < 600
    )
      goal = this.gunDrop;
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
          (this.mode !== "lights" ||
            (p.monster
              ? p.revealed || p.aiHuntTarget === q.id
              : p.suspect === q.id)),
      )
      .sort(
        (a, b) =>
          Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y),
      )[0];
    if (enemy) {
      const d = Math.hypot(enemy.x - p.x, enemy.y - p.y) || 1;
      input.ax = (enemy.x - p.x) / d;
      input.ay = (enemy.y - p.y) / d;
      if (p.sheriff && p.suspect === enemy.id) p.gunEquipped = true;
      if (
        (!p.monster || p.revealed || this.time >= p.nextHuntAt) &&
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
      p.revealCd = Math.max(0, (p.revealCd || 0) - dt);
      if (!p.dead) {
        if (p.monster) p.ultimate = Math.min(100, p.ultimate + dt * 2.3);
        if (!p.monster) {
          p.survived += dt;
          p.score += dt;
        }
      }
    }
    for (const bolt of this.projectiles) {
      const from = this.players.get(bolt.from),
        old = { x: bolt.x, y: bolt.y };
      bolt.x += bolt.vx * dt;
      bolt.y += bolt.vy * dt;
      bolt.life -= dt;
      bolt.elevation += bolt.elevationV * dt;
      if (bolt.elevation < 0 || bolt.elevation > 215) bolt.life = 0;
      if (!lineClear(old, bolt, this.map, 4)) bolt.life = 0;
      if (bolt.life > 0 && from)
        for (const q of this.players.values())
          if (
            (bolt.kind === "sheriff"
              ? q !== from && !q.dead
              : this.enemy(from, q)) &&
            Math.hypot(q.x - bolt.x, q.y - bolt.y) < 24 &&
            bolt.elevation > 10 &&
            bolt.elevation < (q.crouched ? 78 : 115)
          ) {
            if (bolt.kind === "knife") {
              bolt.life = 0;
              from.attackCd = Math.max(from.attackCd, 18);
              this.kill(from, q);
              break;
            }
            if (bolt.kind === "sheriff") {
              bolt.life = 0;
              this.kill(from, q);
              this.emit("hit", { player: q.id, x: q.x, y: q.y });
              this.finish(
                q.monster
                  ? "Survivors win · Impostor shot"
                  : "Impostor wins · Sheriff shot an innocent",
              );
              break;
            }
          }
    }
    this.projectiles = this.projectiles.filter((b) => b.life > 0);
    for (const [id, c] of this.checks) {
      const p = this.players.get(id),
        g = this.generators.find((g) => g.id === c.generator);
      if (!p || p.dead || Math.hypot(p.x - g.x, p.y - g.y) > 105)
        this.checks.delete(id);
      else if (this.time > c.start + c.duration + 0.2) {
        this.finishCheck(id, false);
      }
    }
    const alive = [...this.players.values()].filter(
      (p) => !p.monster && !p.dead,
    );
    if (!alive.length && this.players.size > 1)
      this.finish(this.escaped ? "Survivors escaped" : "Impostor wins");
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
        lastFakeGenerator,
        botGoal,
        botGoalUntil,
        botTarget,
        lastBotCheck,
        lastBotX,
        lastBotY,
        recoveryUntil,
        recoveryDir,
        escapeFrom,
        noTagBackId,
        noTagBackUntil,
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
        safe.monster = !!p.revealed;
        safe.creature = p.revealed ? p.creature : null;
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
        safe.nextHuntAt = 0;
        safe.fakeTaskUntil = 0;
        safe.revealCd = 0;
        safe.knifeReadyAt = 0;
        delete safe.aiHuntTarget;
        safe.hp = p.dead ? 0 : 3;
      }

      return {
        ...safe,
        working: this.checks.has(p.id) || p.fakeTaskUntil > this.time,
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
      gunDrop: this.gunDrop && visible(this.gunDrop) ? this.gunDrop : null,
      jammed: this.jammed,
      projectiles: this.projectiles.filter(visible),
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
