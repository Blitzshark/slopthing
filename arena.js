import {
  WEAPONS,
  COLORS,
  STAGES,
  POWERS,
  UPGRADES,
  TASKS,
  TRACK_Y,
  clamp,
  randomSource,
  makeWorld,
  cleanInput,
  segmentHit,
  onTrain,
} from "./public/rail-shared.js";
const botNames = ["Ada", "Silas", "June", "Otis", "Ruth", "Milo"];
export class Arena {
  constructor({
    slots = 4,
    botFill = true,
    seed = (Math.random() * 2 ** 31) | 0,
    waiting = false,
  } = {}) {
    this.slots = clamp(Number(slots) || 4, 1, 6);
    this.botFill = botFill;
    this.players = new Map();
    this.seed = seed;
    this.serial = 0;
    this.events = [];
    this.time = 0;
    this.reset(waiting);
    this.fillBots();
  }
  emit(type, data = {}) {
    this.events.push({ type, id: ++this.serial, ...data });
    if (this.events.length > 45) this.events.shift();
  }
  reset(waiting = false) {
    this.seed = (this.seed + 7919) >>> 0;
    this.random = randomSource(this.seed);
    this.world = makeWorld(this.seed);
    this.train = {
      x: 850,
      hp: 650,
      maxHp: 650,
      fuel: 100,
      moving: true,
      fire: 0,
    };
    this.phase = waiting ? "lobby" : "playing";
    this.cinematic = null;
    this.stage = 0;
    this.stageTime = 0;
    this.stageMode = "waves";
    this.enemies = [];
    this.bullets = [];
    this.zones = [];
    this.items = [];
    this.tasks = [];
    this.kills = 0;
    this.cash = 0;
    this.completedTasks = 0;
    this.nextWave = 3;
    this.nextTask = 12;
    this.nextPower = 16;
    this.nextEvent = 22;
    this.eventTitle = "";
    this.eventUntil = 0;
    this.weather = "clear";
    this.weatherUntil = 0;
    this.upgrades = [];
    this.upgradeChoices = [];
    this.votes = {};
    this.mods = { damage: 1, health: 100, shield: 0, deadline: 0, kits: 2 };
    for (const p of this.players.values()) this.spawn(p);
    this.emit("reset");
  }
  start() {
    if (this.phase === "lobby") {
      this.phase = "playing";
      this.intro();
    }
  }
  intro() {
    this.cutscene(
      "IRONBOUND",
      "Three crossings. One train. Keep each other alive.",
      this.train.x - 100,
      650,
      3,
    );
  }
  cutscene(title, subtitle, x, y, duration = 3.5) {
    this.cinematic = { title, subtitle, x, y, remaining: duration, duration };
    this.emit("cinematic", { title });
  }
  addPlayer(id, name = "Gunner", color = COLORS[0], bot = false) {
    const p = {
      id,
      name:
        typeof name === "string"
          ? name.replace(/[<>\x00-\x1f]/g, "").slice(0, 18) || "Gunner"
          : "Gunner",
      color:
        typeof color === "string" && /^#[\da-f]{6}$/i.test(color)
          ? color
          : COLORS[this.players.size % 6],
      bot,
      input: cleanInput(),
      last: cleanInput(),
    };
    this.players.set(id, p);
    this.spawn(p);
    return p;
  }
  spawn(p) {
    const i = [...this.players.keys()].indexOf(p.id);
    Object.assign(p, {
      x: this.train.x - 300 + i * 75,
      y: TRACK_Y + (i % 2 ? 25 : -20),
      hp: this.mods.health,
      maxHp: this.mods.health,
      shield: this.mods.shield,
      stamina: 100,
      ammo: 120,
      weapons: ["revolver", "rifle", "shotgun"],
      weapon: "rifle",
      loaded: { revolver: 6, rifle: 12, shotgun: 4 },
      inventory: { medkit: this.mods.kits },
      reload: 0,
      shot: 0,
      aim: -Math.PI / 2,
      down: 0,
      dead: false,
      revive: 0,
      inv: 2,
      powers: {},
      last: cleanInput(),
      serviceUntil: 0,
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
    delete this.votes[id];
    this.fillBots();
  }
  task(kind) {
    const active = this.tasks.filter((t) => !t.done),
      limit = Math.max(1, Math.ceil(this.players.size / 2));
    if (active.length >= limit) return null;
    kind = kind || Object.keys(TASKS)[Math.floor(this.random() * 5)];
    if (active.some((t) => t.kind === kind)) return null;
    const t = {
      id: ++this.serial,
      kind,
      x: this.train.x + TASKS[kind].offset,
      y: TRACK_Y,
      progress: 0,
      required: this.players.size <= 1 ? 2 : 3.2,
      deadline: this.time + 22 + this.mods.deadline,
      done: false,
      worker: null,
    };
    this.tasks.push(t);
    if (kind === "fire") this.train.fire = 1;
    this.emit("task", { name: TASKS[kind].name, x: t.x, y: t.y });
    return t;
  }
  work(p, t, dt) {
    if (t.done || p.dead || p.down || Math.hypot(p.x - t.x, p.y - t.y) > 64)
      return;
    t.progress += dt;
    t.worker = p.id;
    if (t.progress >= t.required) {
      t.done = true;
      this.completedTasks++;
      this.train.hp = Math.min(this.train.maxHp, this.train.hp + 25);
      this.train.fuel = Math.min(100, this.train.fuel + 18);
      if (t.kind === "fire") this.train.fire = 0;
      this.emit("taskdone", { x: t.x, y: t.y, name: TASKS[t.kind].name });
    }
  }
  power(kind, x = this.train.x - 200, y = TRACK_Y) {
    const q = {
      id: "power" + ++this.serial,
      type: kind || Object.keys(POWERS)[Math.floor(this.random() * 5)],
      x,
      y,
      until: this.time + 22,
    };
    this.items.push(q);
    return q;
  }
  collect(p, q) {
    if (Math.hypot(p.x - q.x, p.y - q.y) > 38 || q.taken) return false;
    q.taken = true;
    const power = POWERS[q.type];
    if (q.type === "repair")
      this.train.hp = Math.min(this.train.maxHp, this.train.hp + 70);
    else if (q.type === "barrier") p.shield = Math.min(120, p.shield + 60);
    else p.powers[q.type] = this.time + power.duration;
    this.emit("pickup", { x: p.x, y: p.y, name: power.name, player: p.id });
    return true;
  }
  enemy(type, x, y, boss = false) {
    const spec = {
      walker: [60, 50, 11],
      hound: [45, 100, 10],
      outlaw: [85, 70, 12],
      brute: [190, 40, 22],
      rider: [1600, 25, 20],
      mire: [2200, 20, 23],
      engine: [2800, 25, 25],
    }[type];
    const hp = Math.round(
      spec[0] * (boss ? 0.6 + 0.4 * Math.max(1, this.players.size) : 1),
    );
    const e = {
      id: "enemy" + ++this.serial,
      type,
      x,
      y,
      hp,
      maxHp: hp,
      speed: spec[1],
      damage: spec[2],
      boss,
      cooldown: 1 + this.random(),
      attack: 2.5,
      phase: 0,
      angle: 0,
    };
    this.enemies.push(e);
    return e;
  }
  wave() {
    const n = 2 + Math.ceil(this.players.size * 0.65) + this.stage;
    for (let i = 0; i < n; i++) {
      const top = this.random() < 0.5,
        type =
          this.random() < 0.43
            ? "outlaw"
            : this.random() < 0.5
              ? "hound"
              : this.stage > 0 && this.random() < 0.25
                ? "brute"
                : "walker";
      this.enemy(
        type,
        this.train.x - 600 + this.random() * 1100,
        TRACK_Y + (top ? -1 : 1) * (170 + this.random() * 180),
      );
    }
    this.emit("wave");
  }
  beginBoss() {
    this.stageMode = "boss";
    const spec = STAGES[this.stage],
      boss = this.enemy(spec.boss, this.train.x + 260, TRACK_Y - 200, true);
    this.cutscene(
      spec.bossName,
      [
        "The riders found their captain.",
        "Aim for the light beneath the roots.",
        "Break the engine before it breaks the line.",
      ][this.stage],
      boss.x - 100,
      boss.y + 90,
      4,
    );
  }
  damage(p, n) {
    if (p.dead || p.down || p.inv > 0) return;
    const absorbed = Math.min(p.shield, n);
    p.shield -= absorbed;
    n -= absorbed;
    p.hp = Math.max(0, p.hp - n);
    p.inv = 0.3;
    this.emit("hurt", { x: p.x, y: p.y, color: p.color });
    if (p.hp === 0) {
      p.down = 30;
      p.revive = 0;
      this.emit("down", { x: p.x, y: p.y, name: p.name });
    }
  }
  reload(p) {
    if (
      p.reload > 0 ||
      p.ammo <= 0 ||
      p.loaded[p.weapon] >= WEAPONS[p.weapon].clip
    )
      return;
    p.reload =
      WEAPONS[p.weapon].reload *
      (this.tasks.some((t) => !t.done && t.kind === "boiler") ? 1.4 : 1);
    p.reloadingWeapon = p.weapon;
  }
  shoot(p) {
    if (p.shot > 0 || p.reload > 0 || p.dead || p.down) return;
    const w = WEAPONS[p.weapon];
    if (p.loaded[p.weapon] <= 0) {
      this.reload(p);
      return;
    }
    p.loaded[p.weapon]--;
    p.shot = w.cooldown * (p.powers.overdrive > this.time ? 0.5 : 1);
    for (let i = 0; i < w.pellets; i++) {
      const a = p.aim + (this.random() - 0.5) * w.spread * 2;
      this.bullets.push({
        id: ++this.serial,
        x: p.x + Math.cos(a) * 25,
        y: p.y + Math.sin(a) * 25,
        vx: Math.cos(a) * w.speed,
        vy: Math.sin(a) * w.speed,
        life: w.range / w.speed,
        damage: w.damage * this.mods.damage,
        owner: p.id,
        kind: p.weapon,
        pierce: p.powers.piercing > this.time ? 3 : 1,
        shock: p.powers.shock > this.time,
        hit: [],
      });
    }
    this.emit("shot", { x: p.x, y: p.y, a: p.aim, weapon: p.weapon });
  }
  hit(e, n, owner) {
    if (e.hp <= 0) return;
    e.hp -= n;
    this.emit("hit", { x: e.x, y: e.y, damage: Math.round(n) });
    if (e.hp <= 0) {
      this.kills++;
      this.emit("death", { x: e.x, y: e.y, type: e.type });
      if (e.boss) {
        this.stageClear();
        return;
      }
      if (this.random() < 0.28)
        this.power(
          null,
          clamp(e.x, this.train.x - 500, this.train.x + 175),
          TRACK_Y + (this.random() - 0.5) * 70,
        );
    }
  }
  stageClear() {
    this.enemies = [];
    this.bullets = [];
    this.zones = [];
    this.tasks = [];
    this.train.fire = 0;
    if (this.stage === STAGES.length - 1) {
      this.phase = "won";
      this.cutscene(
        "THE LINE HOLDS",
        "The engine is battered. The crew is still here.",
        this.train.x - 150,
        650,
        5,
      );
      return;
    }
    this.phase = "intermission";
    this.intermission = 12;
    this.upgradeChoices = Object.keys(UPGRADES)
      .sort(() => this.random() - 0.5)
      .slice(0, 3);
    this.votes = {};
    for (const p of this.players.values()) {
      if (p.bot)
        this.votes[p.id] = this.upgradeChoices[Math.floor(this.random() * 3)];
      if (p.down || p.dead) this.spawn(p);
      p.hp = Math.min(p.maxHp, p.hp + 40);
      p.ammo = Math.max(100, p.ammo);
      p.inventory.medkit = Math.max(this.mods.kits, p.inventory.medkit);
    }
    this.emit("clear", { stage: this.stage });
  }
  vote(id, key) {
    if (
      this.phase === "intermission" &&
      this.players.has(id) &&
      this.upgradeChoices.includes(key)
    )
      this.votes[id] = key;
  }
  nextStage() {
    const chosen = this.upgradeChoices.reduce(
      (a, b) =>
        Object.values(this.votes).filter((x) => x === b).length >
        Object.values(this.votes).filter((x) => x === a).length
          ? b
          : a,
      this.upgradeChoices[0],
    );
    this.upgrades.push(chosen);
    if (chosen === "hull") {
      this.train.maxHp += 100;
      this.train.hp = Math.min(this.train.maxHp, this.train.hp + 150);
    }
    if (chosen === "damage") this.mods.damage *= 1.18;
    if (chosen === "medic") {
      this.mods.health += 20;
      this.mods.kits++;
      for (const p of this.players.values()) {
        p.maxHp = this.mods.health;
        p.hp = Math.min(p.maxHp, p.hp + 20);
        p.inventory.medkit++;
      }
    }
    if (chosen === "shield") this.mods.shield += 50;
    if (chosen === "coolant") this.mods.deadline += 7;
    for (const p of this.players.values())
      p.shield = Math.max(p.shield, this.mods.shield);
    this.stage++;
    this.stageTime = 0;
    this.stageMode = "waves";
    this.nextWave = this.time + 3;
    this.nextTask = this.time + 9;
    this.nextPower = this.time + 8;
    this.nextEvent = this.time + 20;
    this.weather = STAGES[this.stage].weather;
    this.phase = "playing";
    this.cutscene(
      STAGES[this.stage].name.toUpperCase(),
      STAGES[this.stage].subtitle,
      this.train.x - 130,
      650,
      3,
    );
  }
  encounter(kind) {
    kind =
      kind ||
      ["crossfire", "supply", "blackout", "wolves", "lightning"][
        Math.floor(this.random() * 5)
      ];
    this.eventTitle = {
      crossfire: "CROSSFIRE · BOTH FLANKS",
      supply: "SUPPLY DROP INBOUND",
      blackout: "BLACKOUT · WATCH THE DECK",
      wolves: "A PACK IS KEEPING PACE",
      lightning: "STATIC SURGE · RELAY OFFLINE",
    }[kind];
    this.eventUntil = this.time + 5;
    if (kind === "supply")
      for (let i = 0; i < 3; i++)
        this.power(null, this.train.x - 450 + i * 220, 650);
    if (kind === "crossfire") {
      this.wave();
    }
    if (kind === "wolves")
      for (let i = 0; i < 4; i++)
        this.enemy("hound", this.train.x - 400 + i * 150, 850);
    if (kind === "blackout") {
      this.weather = "blackout";
      this.weatherUntil = this.time + 14;
    }
    if (kind === "lightning") this.task("signal");
    this.emit("encounter", { kind, title: this.eventTitle });
  }
  bossAttack(e) {
    const crew = [...this.players.values()].filter((p) => !p.dead && !p.down),
      p = crew[Math.floor(this.random() * crew.length)];
    if (!p) return;
    const n = e.phase++ % 4;
    e.attack = e.hp < e.maxHp * 0.5 ? 2.5 : 3.8;
    const title = {
      rider: [
        "Dynamite volley",
        "Deadman's fan",
        "Call the riders",
        "Ricochet sweep",
      ],
      mire: ["Root eruption", "Spore barrage", "Wake the brood", "Mire pulse"],
      engine: ["Lightning rods", "Arc cannon", "Boarding crew", "Railbreaker"],
    }[e.type][n];
    this.emit("bossmove", { name: title });
    if (n === 0 || (n === 3 && e.type !== "mire")) {
      for (let i = 0; i < (n === 0 ? 4 : 6); i++)
        this.zones.push({
          id: ++this.serial,
          x: this.train.x - 500 + this.random() * 700,
          y: TRACK_Y + (this.random() - 0.5) * 105,
          r: 38 + this.stage * 6,
          at: this.time + 1.8 + i * 0.12,
          damage: 20 + this.stage * 3,
          kind:
            e.type === "engine"
              ? "lightning"
              : e.type === "mire"
                ? "grave"
                : "mortar",
        });
    }
    if (n === 1 || (n === 3 && e.type === "mire")) {
      const a = Math.atan2(p.y - e.y, p.x - e.x),
        count = n === 3 ? 18 : 9;
      for (let i = 0; i < count; i++) {
        const angle =
          n === 3
            ? (i * Math.PI * 2) / count
            : a + (i - (count - 1) / 2) * 0.14;
        this.bullets.push({
          id: ++this.serial,
          x: e.x,
          y: e.y,
          vx: Math.cos(angle) * 220,
          vy: Math.sin(angle) * 220,
          life: 5,
          damage: 14 + this.stage * 2,
          enemy: true,
          kind: e.type === "mire" ? "soul" : "enemy",
        });
      }
    }
    if (n === 2) {
      for (let i = 0; i < 3 + this.stage; i++)
        this.enemy(
          e.type === "mire" ? "hound" : "outlaw",
          this.train.x - 450 + i * 140,
          TRACK_Y - 160,
        );
      this.task();
    }
  }
  move(p, target, speed, dt) {
    const x = target.x - p.x,
      y = target.y - p.y,
      d = Math.hypot(x, y) || 1;
    p.x += (x / d) * Math.min(d, speed * dt);
    p.y += (y / d) * Math.min(d, speed * dt);
  }
  bot(p, dt) {
    p.input = cleanInput();
    if (p.hp < p.maxHp * 0.45 && p.inventory.medkit > 0) {
      p.hp = Math.min(p.maxHp, p.hp + 65);
      p.inventory.medkit--;
    }
    const danger = this.zones.find(
        (z) =>
          !z.done &&
          z.at - this.time < 1.15 &&
          Math.hypot(z.x - p.x, z.y - p.y) < z.r + 24,
      ),
      bullet = this.bullets.find(
        (b) =>
          b.enemy &&
          Math.hypot(b.x + b.vx * 0.3 - p.x, b.y + b.vy * 0.3 - p.y) < 26,
      );
    if (danger || bullet) {
      const threat = danger || bullet;
      let side = p.x >= threat.x ? 1 : -1;
      if (p.x > this.train.x + 140) side = -1;
      if (p.x < this.train.x - 470) side = 1;
      p.x += side * 190 * dt;
      const enemy = this.enemies
        .filter((e) => e.hp > 0)
        .sort(
          (a, b) =>
            Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y),
        )[0];
      if (enemy) {
        p.aim = Math.atan2(enemy.y - p.y, enemy.x - p.x);
        this.shoot(p);
      }
      return;
    }
    const down = [...this.players.values()].find(
      (q) => q !== p && q.down > 0 && !q.dead,
    );
    if (down) {
      this.move(p, down, 190, dt);
      p.input.interact = Math.hypot(p.x - down.x, p.y - down.y) < 58;
      return;
    }
    const bots = [...this.players.values()].filter(
        (q) => q.bot && !q.down && !q.dead,
      ),
      index = bots.indexOf(p),
      tasks = this.tasks.filter((t) => !t.done),
      task = tasks[index];
    if (task) {
      this.move(p, task, 175, dt);
      if (Math.hypot(p.x - task.x, p.y - task.y) < 58) this.work(p, task, dt);
      return;
    }
    if (p.ammo < 20) {
      this.move(p, { x: this.train.x - 450, y: 650 }, 180, dt);
      if (
        Math.abs(p.x - this.train.x + 450) < 65 &&
        p.serviceUntil < this.time &&
        !this.tasks.some((t) => !t.done && t.kind === "fire")
      ) {
        p.ammo += 50;
        p.serviceUntil = this.time + 8;
      }
      return;
    }
    const q = this.items
      .filter((q) => !q.taken)
      .sort(
        (a, b) =>
          Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y),
      )[0];
    if (q && Math.hypot(q.x - p.x, q.y - p.y) < 130) this.move(p, q, 150, dt);
    else {
      const pos = {
        x: this.train.x - 340 + index * 130,
        y: 650 + (index % 2 ? 30 : -28),
      };
      this.move(p, pos, 80, dt);
    }
    const e = this.enemies
      .filter((e) => e.hp > 0)
      .sort(
        (a, b) =>
          Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y),
      )[0];
    if (e) {
      p.weapon = e.boss
        ? "rifle"
        : Math.hypot(e.x - p.x, e.y - p.y) < 180
          ? "shotgun"
          : "rifle";
      p.aim = Math.atan2(e.y - p.y, e.x - p.x) + (this.random() - 0.5) * 0.05;
      this.shoot(p);
    }
    if (p.hp < p.maxHp * 0.4 && p.inventory.medkit > 0) {
      p.hp = Math.min(p.maxHp, p.hp + 60);
      p.inventory.medkit--;
    }
  }
  step(dt) {
    if (this.phase === "lobby") return;
    if (this.cinematic) {
      this.cinematic.remaining -= dt;
      if (this.cinematic.remaining > 0) return;
      this.cinematic = null;
    }
    if (!["playing", "intermission"].includes(this.phase)) return;
    this.time += dt;
    const dx =
      (this.phase === "intermission" ? 45 : this.train.fuel < 15 ? 65 : 105) *
      dt;
    this.train.x += dx;
    for (const list of [
      this.players.values(),
      this.enemies,
      this.bullets,
      this.zones,
      this.items,
      this.tasks,
    ])
      for (const q of list) q.x += dx;
    if (this.phase === "intermission") {
      this.intermission -= dt;
      if (this.intermission <= 0) this.nextStage();
      return;
    }
    this.stageTime += dt;
    this.train.fuel = Math.max(0, this.train.fuel - dt * 0.15);
    if (this.weatherUntil && this.time > this.weatherUntil) {
      this.weather = STAGES[this.stage].weather;
      this.weatherUntil = 0;
    }
    if (
      this.stageMode === "waves" &&
      this.stageTime >= STAGES[this.stage].duration
    )
      this.beginBoss();
    if (this.time >= this.nextWave) {
      if (this.stageMode === "waves") this.wave();
      this.nextWave = this.time + 7 + this.random() * 2;
    }
    if (this.time >= this.nextTask) {
      this.task();
      this.nextTask = this.time + 16;
    }
    if (this.time >= this.nextPower) {
      this.power();
      this.nextPower = this.time + 17;
    }
    if (this.time >= this.nextEvent) {
      if (this.stageMode === "waves") this.encounter();
      this.nextEvent = this.time + 24;
    }
    for (const t of this.tasks) {
      t.worker = null;
      if (!t.done) {
        if (t.kind === "breach") this.train.hp -= dt * 1.5;
        if (t.kind === "fire") this.train.hp -= dt * 2;
        if (t.kind === "furnace")
          this.train.fuel = Math.max(0, this.train.fuel - dt * 0.8);
      }
      if (!t.done && this.time > t.deadline) {
        t.done = true;
        this.train.hp -= t.kind === "breach" || t.kind === "fire" ? 45 : 65;
        if (t.kind === "signal") {
          this.weather = "blackout";
          this.weatherUntil = this.time + 8;
          this.enemy("brute", this.train.x - 300, TRACK_Y - 130);
        }
        this.train.fuel = Math.max(0, this.train.fuel - 15);
        if (t.kind === "fire") this.train.fire = 0;
        this.emit("taskfail", { x: t.x, y: t.y, name: TASKS[t.kind].name });
      }
    }
    for (const p of this.players.values()) {
      if (p.dead) continue;
      if (p.down > 0) {
        if (this.time - (p.helpAt || 0) > 0.2) p.revive = 0;
        p.down -= dt;
        if (p.down <= 0) {
          p.down = 0;
          p.dead = true;
        }
        continue;
      }
      p.inv = Math.max(0, p.inv - dt);
      p.shot = Math.max(0, p.shot - dt);
      if (p.reload > 0) {
        p.reload -= dt;
        if (p.reload <= 0) {
          const w = p.reloadingWeapon,
            n = Math.min(p.ammo, WEAPONS[w].clip - p.loaded[w]);
          p.loaded[w] += n;
          p.ammo -= n;
        }
      }
      if (p.bot) this.bot(p, dt);
      else {
        const i = p.input;
        p.aim = i.aim;
        p.weapon = p.weapons[i.slot] || p.weapon;
        const x = Number(i.right) - Number(i.left),
          y = Number(i.down) - Number(i.up),
          d = Math.hypot(x, y) || 1,
          run = i.sprint && p.stamina > 0;
        p.stamina = clamp(
          p.stamina + (run && Math.hypot(x, y) ? -25 : 18) * dt,
          0,
          100,
        );
        p.x += (x / d) * (run ? 230 : 155) * dt;
        p.y += (y / d) * (run ? 230 : 155) * dt;
        if (i.fire) this.shoot(p);
        if (i.reload) this.reload(p);
        if (
          i.heal &&
          !p.last.heal &&
          p.inventory.medkit > 0 &&
          p.hp < p.maxHp
        ) {
          p.inventory.medkit--;
          p.hp = Math.min(p.maxHp, p.hp + 65);
          this.emit("heal", { x: p.x, y: p.y });
        }
        if (i.interact && !i.fire) {
          const task = this.tasks.find(
            (t) => !t.done && Math.hypot(t.x - p.x, t.y - p.y) < 64,
          );
          if (task) this.work(p, task, dt);
          else if (
            Math.abs(p.x - this.train.x + 450) < 65 &&
            p.serviceUntil < this.time &&
            !this.tasks.some((t) => !t.done && t.kind === "fire")
          ) {
            p.ammo += 60;
            p.serviceUntil = this.time + 8;
            this.emit("resupply", { x: p.x, y: p.y });
          }
        }
        p.last = { ...i };
      }
      p.x = clamp(p.x, this.train.x - 530, this.train.x + 205);
      p.y = clamp(p.y, TRACK_Y - 48, TRACK_Y + 48);
      for (const q of this.items) this.collect(p, q);
      if (p.input.interact) {
        const q = [...this.players.values()].find(
          (q) =>
            q !== p &&
            q.down > 0 &&
            !q.dead &&
            Math.hypot(q.x - p.x, q.y - p.y) < 64,
        );
        if (q) {
          q.helpAt = this.time;
          q.revive += dt;
          if (q.revive >= 2.3) {
            q.down = 0;
            q.hp = p.maxHp * 0.5;
            q.revive = 0;
            q.inv = 2;
            this.emit("revive", { x: q.x, y: q.y, name: q.name });
          }
        }
      }
    }
    const living = [...this.players.values()].filter((p) => !p.down && !p.dead);
    for (let i = 0; i < living.length; i++)
      for (let j = i + 1; j < living.length; j++) {
        const a = living[i],
          b = living[j],
          x = b.x - a.x,
          y = b.y - a.y,
          d = Math.hypot(x, y);
        if (d < 22) {
          const angle = d > 0.1 ? Math.atan2(y, x) : (i + j) * 2.4,
            push = (22 - d) * 0.5;
          a.x -= Math.cos(angle) * push;
          a.y -= Math.sin(angle) * push;
          b.x += Math.cos(angle) * push;
          b.y += Math.sin(angle) * push;
        }
      }
    for (const p of living) {
      p.x = clamp(p.x, this.train.x - 530, this.train.x + 205);
      p.y = clamp(p.y, TRACK_Y - 48, TRACK_Y + 48);
    }
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      e.cooldown -= dt;
      const p = living
        .slice()
        .sort(
          (a, b) =>
            Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y),
        )[0];
      if (!p) continue;
      e.angle = Math.atan2(p.y - e.y, p.x - e.x);
      if (e.boss) {
        e.attack -= dt;
        this.move(
          e,
          {
            x: this.train.x + 220 + Math.sin(this.time * 0.4) * 100,
            y: TRACK_Y - 205 + Math.sin(this.time * 0.7) * 35,
          },
          e.speed,
          dt,
        );
        if (e.attack <= 0) this.bossAttack(e);
      } else if (e.type === "outlaw") {
        if (Math.hypot(p.x - e.x, p.y - e.y) > 360)
          this.move(e, p, e.speed, dt);
        if (e.cooldown <= 0) {
          e.cooldown = 1.6 + this.random() * 0.8;
          const a = e.angle + (this.random() - 0.5) * 0.16;
          this.bullets.push({
            id: ++this.serial,
            x: e.x,
            y: e.y,
            vx: Math.cos(a) * 320,
            vy: Math.sin(a) * 320,
            life: 3,
            damage: 11,
            enemy: true,
            kind: "enemy",
          });
        }
      } else {
        this.move(e, p, e.speed, dt);
        if (Math.hypot(e.x - p.x, e.y - p.y) < 32 && e.cooldown <= 0) {
          this.damage(p, e.damage);
          e.cooldown = 1.1;
        }
      }
    }
    for (const b of this.bullets) {
      b.life -= dt;
      const a = { x: b.x, y: b.y };
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      let target = null,
        tmin = Infinity;
      for (const q of b.enemy
        ? living
        : this.enemies.filter((e) => e.hp > 0 && !b.hit.includes(e.id))) {
        const r = q.boss ? 60 : q.type === "brute" ? 24 : 17,
          t = segmentHit(a, b, { x: q.x - r, y: q.y - r, w: r * 2, h: r * 2 });
        if (t !== null && t < tmin) {
          tmin = t;
          target = q;
        }
      }
      if (target) {
        if (b.enemy) {
          this.damage(target, b.damage);
          b.life = 0;
        } else {
          this.hit(target, b.damage, b.owner);
          b.hit.push(target.id);
          if (b.shock) {
            for (const q of this.enemies
              .filter(
                (q) =>
                  q !== target &&
                  q.hp > 0 &&
                  Math.hypot(q.x - target.x, q.y - target.y) < 180,
              )
              .slice(0, 3)) {
              this.hit(q, b.damage * 0.55, b.owner);
              this.emit("arc", { x: target.x, y: target.y, x2: q.x, y2: q.y });
            }
          }
          if (--b.pierce <= 0) b.life = 0;
        }
      } else if (b.enemy) {
        const aboard = onTrain(b, this.train);
        if (b.deckEntered && !aboard) {
          this.train.hp -= 2;
          b.life = 0;
        }
        if (aboard) b.deckEntered = true;
      }
    }
    for (const z of this.zones)
      if (!z.done && z.at <= this.time) {
        z.done = true;
        for (const p of living)
          if (Math.hypot(p.x - z.x, p.y - z.y) < z.r) this.damage(p, z.damage);
        this.train.hp -= 10;
        this.emit("blast", { x: z.x, y: z.y, r: z.r, kind: z.kind });
      }
    this.bullets = this.bullets.filter((b) => b.life > 0);
    this.enemies = this.enemies.filter((e) => e.hp > 0);
    this.zones = this.zones.filter((z) => z.at > this.time - 0.4);
    this.items = this.items.filter((q) => !q.taken && q.until > this.time);
    this.tasks = this.tasks.filter((t) => !t.done);
    if (this.train.hp <= 0 || !living.length) {
      this.phase = "lost";
      this.cutscene(
        "THE LINE BREAKS",
        "A crew falls together. A crew returns together.",
        this.train.x - 180,
        650,
        4,
      );
    }
  }
  snapshot() {
    return {
      seed: this.seed,
      time: this.time,
      phase: this.phase,
      cinematic: this.cinematic,
      train: this.train,
      stage: this.stage,
      stageTime: this.stageTime,
      stageMode: this.stageMode,
      intermission: this.intermission,
      upgradeChoices: this.upgradeChoices,
      votes: this.votes,
      upgrades: this.upgrades,
      kills: this.kills,
      cash: this.cash,
      completedTasks: this.completedTasks,
      weather: this.weather,
      eventTitle: this.eventTitle,
      eventUntil: this.eventUntil,
      players: [...this.players.values()].map(({ input, last, ...p }) => p),
      enemies: this.enemies,
      bullets: this.bullets.map(({ hit, ...b }) => b),
      items: this.items,
      zones: this.zones,
      tasks: this.tasks,
      events: this.events,
    };
  }
}
