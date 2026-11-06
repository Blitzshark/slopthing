import { Navigator } from "./navigation.js";
import {
  WEAPONS,
  COLORS,
  TRACK_Y,
  WORLD_W,
  WORLD_H,
  clamp,
  randomSource,
  makeWorld,
  cleanInput,
  moveBody,
  segmentHit,
  onTrain,
  nearEngine,
} from "./public/rail-shared.js";
const bots = ["Ada", "Silas", "June", "Otis", "Ruth", "Milo"];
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
    this.random = randomSource(seed);
    this.seed = seed;
    this.events = [];
    this.serial = 0;
    this.time = 0;
    this.reset(waiting);
    this.fillBots();
  }
  emit(type, data = {}) {
    this.events.push({ type, id: ++this.serial, ...data });
    if (this.events.length > 40) this.events.shift();
  }
  reset(waiting = false) {
    this.seed = (this.seed + 7919) >>> 0;
    this.random = randomSource(this.seed);
    this.world = makeWorld(this.seed);
    this.nav = new Navigator(this.world.colliders);
    this.train = {
      x: 480,
      hp: 400,
      maxHp: 400,
      fuel: 65,
      moving: false,
      fire: 0,
    };
    this.items = this.world.loot.map((q) => ({ ...q, taken: false }));
    this.enemies = [];
    this.bullets = [];
    this.zones = [];
    this.station = 0;
    this.nextStop = 1;
    this.kills = 0;
    this.cash = 0;
    this.bossCleared = [];
    this.phase = waiting ? "lobby" : "playing";
    this.cinematic = null;
    this.weather = "clear";
    this.weatherUntil = 0;
    this.nextEvent = this.time + 24;
    this.eventTitle = "";
    this.eventUntil = 0;
    this.arrivals = new Set([0]);
    this.bossCounter = 0;
    this.threatClock = 0;
    for (const p of this.players.values()) this.spawn(p);
    this.emit("reset");
  }
  start() {
    if (this.phase === "lobby") {
      this.phase = "playing";
      this.cutscene(
        "THE LAST LANTERN",
        "Keep the boiler burning. Reach the Last Gate.",
        480,
        650,
        3,
      );
    }
  }
  cutscene(title, subtitle, x, y, duration = 4) {
    this.cinematic = { title, subtitle, x, y, remaining: duration, duration };
    this.emit("cinematic", { title });
  }
  addPlayer(id, name = "Traveler", color = COLORS[0], bot = false) {
    const p = {
      id,
      name:
        typeof name === "string"
          ? name.replace(/[<>\x00-\x1f]/g, "").slice(0, 18) || "Traveler"
          : "Traveler",
      color:
        typeof color === "string" && /^#[a-f\d]{6}$/i.test(color)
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
      x: this.train.x - 100 + (i % 3) * 55,
      y: TRACK_Y - 20 + Math.floor(i / 3) * 32,
      hp: 100,
      stamina: 100,
      ammo: 48,
      inventory: { coal: 1, scrap: 1, medkit: 1 },
      weapons: ["revolver"],
      weapon: "revolver",
      loaded: { revolver: 6, rifle: 9, shotgun: 2 },
      reload: 0,
      shot: 0,
      down: 0,
      dead: false,
      revive: 0,
      kills: 0,
      aim: 0,
      inv: 2,
      last: cleanInput(),
    });
  }
  fillBots() {
    let existing = [...this.players.values()].filter((p) => p.bot);
    const human = [...this.players.values()].filter((p) => !p.bot).length,
      needed = this.botFill ? Math.max(0, this.slots - human) : 0;
    while (existing.length > needed) this.players.delete(existing.pop().id);
    while (existing.length < needed) {
      let i = 0;
      while (this.players.has("bot" + i)) i++;
      existing.push(
        this.addPlayer("bot" + i, bots[i % 6], COLORS[i % 6], true),
      );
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
  enemy(type, x, y) {
    const spec = {
      walker: [65, 48, 13],
      hound: [45, 112, 10],
      outlaw: [75, 58, 12],
      brute: [180, 35, 24],
      marshal: [950, 42, 22],
      bellkeeper: [1700, 33, 28],
      barricade: [120, 0, 0],
    }[type];
    const e = {
      id: "enemy" + ++this.serial,
      type,
      x,
      y,
      hp: Math.round(
        spec[0] *
          (spec[0] > 500 ? 0.55 + 0.15 * Math.max(1, this.players.size) : 1),
      ),
      maxHp: Math.round(
        spec[0] *
          (spec[0] > 500 ? 0.55 + 0.15 * Math.max(1, this.players.size) : 1),
      ),
      speed: spec[1],
      damage: spec[2],
      cooldown: 1 + this.random(),
      attack: 2,
      phase: 0,
      angle: 0,
      stuck: 0,
    };
    this.enemies.push(e);
    return e;
  }
  arrive(index) {
    this.station = index;
    this.train.moving = false;
    this.nextStop = Math.min(5, index + 1);
    if (this.arrivals.has(index)) return;
    this.arrivals.add(index);
    const s = this.world.stations[index];
    this.eventTitle = s.name.toUpperCase();
    this.eventUntil = this.time + 5;
    for (const p of this.players.values()) if (p.dead) this.spawn(p);
    for (let i = 0; i < 3 + index + Math.max(0, this.players.size - 1) * 2; i++)
      this.enemy(
        i % 4 === 0 ? "outlaw" : i % 5 === 0 ? "hound" : "walker",
        s.x - 400 + this.random() * 850,
        i % 2 ? 460 : 800,
      );
    if (index === 3 || index === 5) {
      this.train.moving = false;
      const type = index === 3 ? "marshal" : "bellkeeper",
        boss = this.enemy(type, s.x + 360, 540);
      this.cutscene(
        index === 3 ? "THE IRON MARSHAL" : "THE BELLKEEPER",
        index === 3
          ? "Break its armor. Watch the warning rings."
          : "Nothing passes the Last Gate without a fight.",
        boss.x,
        boss.y,
        5,
      );
    }
    this.emit("arrival", { index, name: s.name });
  }
  loot(p, item) {
    if (!item || item.taken || Math.hypot(p.x - item.x, p.y - item.y) > 72)
      return false;
    if (item.cost > this.cash) return false;
    this.cash -= item.cost || 0;
    item.taken = true;
    switch (item.type) {
      case "coal":
        p.inventory.coal++;
        break;
      case "scrap":
        p.inventory.scrap += 2;
        break;
      case "ammo":
        p.ammo += 24;
        break;
      case "medkit":
        p.inventory.medkit++;
        break;
      case "money":
        this.cash += 15 + Math.floor(this.random() * 16);
        break;
      default:
        if (WEAPONS[item.type]) {
          if (!p.weapons.includes(item.type)) p.weapons.push(item.type);
          p.weapon = item.type;
          p.ammo += 12;
        }
    }
    this.emit("pickup", {
      x: item.x,
      y: item.y,
      name: item.type,
      player: p.name,
    });
    return true;
  }
  interact(p) {
    const down = [...this.players.values()].find(
      (q) =>
        q !== p &&
        q.down > 0 &&
        !q.dead &&
        Math.hypot(p.x - q.x, p.y - q.y) < 70,
    );
    if (down) return;
    const loot = this.items
      .filter((q) => !q.taken && Math.hypot(p.x - q.x, p.y - q.y) < 65)
      .sort(
        (a, b) =>
          Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y),
      )[0];
    if (loot) {
      this.loot(p, loot);
      return;
    }
    if (nearEngine(p, this.train)) {
      if (this.station === 5 && this.bossCleared.includes("bellkeeper")) {
        this.phase = "won";
        this.train.moving = false;
        this.cutscene(
          "BEYOND THE LAST GATE",
          "The lantern is still burning. Your crew made it.",
          this.train.x,
          650,
          5,
        );
        return;
      }
      if (
        this.enemies.some(
          (e) => e.type === "marshal" || e.type === "bellkeeper",
        )
      )
        return;
      if (this.train.fuel > 0) this.train.moving = !this.train.moving;
    }
  }
  damage(p, n) {
    if (p.down || p.dead || p.inv > 0) return;
    p.hp = Math.max(0, p.hp - n);
    p.inv = 0.4;
    this.emit("hurt", { x: p.x, y: p.y, color: p.color });
    if (!p.hp) {
      p.down = 40;
      p.revive = 0;
      this.emit("down", { x: p.x, y: p.y, name: p.name });
    }
  }
  shoot(p) {
    const w = WEAPONS[p.weapon];
    if (p.shot > 0 || p.reload > 0) return;
    if (p.loaded[p.weapon] <= 0) {
      this.reload(p);
      return;
    }
    p.loaded[p.weapon]--;
    p.shot = w.cooldown;
    for (let i = 0; i < w.pellets; i++) {
      const a = p.aim + (this.random() - 0.5) * w.spread * 2;
      this.bullets.push({
        id: ++this.serial,
        x: p.x + Math.cos(a) * 25,
        y: p.y + Math.sin(a) * 25,
        vx: Math.cos(a) * w.speed,
        vy: Math.sin(a) * w.speed,
        life: w.range / w.speed,
        damage: w.damage,
        owner: p.id,
        kind: p.weapon,
      });
    }
    this.emit("shot", { x: p.x, y: p.y, a: p.aim, weapon: p.weapon });
  }
  reload(p) {
    if (
      p.reload <= 0 &&
      p.ammo > 0 &&
      p.loaded[p.weapon] < WEAPONS[p.weapon].clip
    ) {
      p.reload = WEAPONS[p.weapon].reload;
      p.reloadingWeapon = p.weapon;
    }
  }
  drop(type, x, y, cost = 0) {
    this.items.push({
      id: "drop" + ++this.serial,
      type,
      x,
      y,
      cost,
      taken: false,
    });
  }
  damageEnemy(e, n, owner) {
    if (e.hp <= 0) return;
    e.hp -= n;
    this.emit("hit", { x: e.x, y: e.y, damage: n, boss: e.maxHp > 500 });
    if (e.hp <= 0) {
      this.kills++;
      const p = this.players.get(owner);
      if (p) p.kills++;
      this.emit("death", { x: e.x, y: e.y, type: e.type });
      if (e.maxHp > 500) {
        this.bossCleared.push(e.type);
        this.cash += 100;
        this.drop("medkit", e.x, e.y);
        this.drop("ammo", e.x + 35, e.y);
        this.drop("coal", e.x - 35, e.y);
        this.cutscene(
          e.type === "marshal" ? "THE MARSHAL FALLS" : "THE GATE IS OPEN",
          e.type === "marshal"
            ? "Take what you need. The journey is not over."
            : "Return to the locomotive. Leave this place.",
          e.x,
          e.y,
          3,
        );
      } else {
        if (e.type === "brute") this.cash += 25;
        if (this.random() < 0.38)
          this.drop(this.random() < 0.6 ? "ammo" : "money", e.x, e.y);
      }
    }
  }
  event(forced) {
    const choices = [
        "dust",
        "bandits",
        "wolves",
        "supply",
        "storm",
        "merchant",
        "swarm",
        "fire",
        "bounty",
        "engineer",
        "ghost",
        "cache",
      ],
      kind = forced || choices[Math.floor(this.random() * choices.length)],
      x = this.train.x;
    const titles = {
      dust: "DUST FRONT",
      bandits: "RAILWAY HOLDUP",
      wolves: "HOWLS IN THE DARK",
      supply: "FALLEN SUPPLIES",
      storm: "ELECTRICAL STORM",
      merchant: "TRAVELING MERCHANT",
      swarm: "THE DEAD ARE RUNNING",
      fire: "BOILER FIRE",
      bounty: "WANTED: DEAD OR ALIVE",
      engineer: "STRANDED ENGINEER",
      ghost: "PHANTOM EXPRESS",
      cache: "BURIED STRONGBOX",
    };
    this.eventTitle = titles[kind];
    this.eventUntil = this.time + 6;
    this.emit("encounter", { kind, title: this.eventTitle });
    if (kind === "dust" || kind === "storm") {
      this.weather = kind;
      this.weatherUntil = this.time + 24;
    }
    if (["bandits", "wolves", "swarm", "bounty"].includes(kind))
      for (let i = 0; i < (kind === "bounty" ? 2 : 5); i++)
        this.enemy(
          kind === "bandits"
            ? "outlaw"
            : kind === "wolves"
              ? "hound"
              : kind === "bounty"
                ? "brute"
                : "walker",
          clamp(x + 350 + (this.random() - 0.5) * 250, 40, WORLD_W - 40),
          this.random() < 0.5 ? 490 : 830,
        );
    if (kind === "fire") this.train.fire = 20;
    if (kind === "supply" || kind === "cache") {
      for (const [i, type] of ["coal", "ammo", "scrap", "money"].entries())
        this.drop(type, x - 30 + i * 36, 550);
    }
    if (kind === "merchant") {
      for (const [i, type] of ["rifle", "shotgun", "medkit", "coal"].entries())
        this.drop(type, x + 40 + i * 45, 520, type === "coal" ? 10 : 25);
    }
    if (kind === "engineer") {
      this.train.hp = Math.min(400, this.train.hp + 70);
      this.drop("scrap", x + 80, 550);
    }
    if (kind === "ghost") {
      for (let i = 0; i < 5; i++)
        this.zones.push({
          id: ++this.serial,
          x: x - 160 + i * 85,
          y: TRACK_Y,
          r: 42,
          at: this.time + 2,
          damage: 18,
          kind: "ghost",
        });
    }
  }
  walkToward(p, target, speed, dt) {
    let goal = target;
    if (!this.nav.clear(p, target)) {
      if (
        !p._nav ||
        this.time > p._nav.until ||
        Math.hypot(target.x - p._nav.x, target.y - p._nav.y) > 90
      )
        p._nav = {
          x: target.x,
          y: target.y,
          until: this.time + 1.2,
          path: this.nav.path(p, target),
        };
      while (
        p._nav.path.length &&
        Math.hypot(p._nav.path[0].x - p.x, p._nav.path[0].y - p.y) < 13
      )
        p._nav.path.shift();
      if (p._nav.path.length) goal = p._nav.path[0];
    }
    const dx = goal.x - p.x,
      dy = goal.y - p.y,
      d = Math.hypot(dx, dy);
    if (d < 4) return;
    moveBody(
      p,
      (dx / d) * Math.min(d, speed * dt),
      (dy / d) * Math.min(d, speed * dt),
      this.world.colliders,
      15,
    );
  }

  botStep(p, dt) {
    const enemy = this.enemies
        .filter((e) => e.hp > 0)
        .sort(
          (a, b) =>
            Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y),
        )[0],
      down = [...this.players.values()].find(
        (q) => q !== p && q.down > 0 && !q.dead,
      );
    p.input = cleanInput();
    p.input.slot = Math.max(0, p.weapons.indexOf(p.weapon));
    if (down && Math.hypot(down.x - p.x, down.y - p.y) < 550) {
      this.walkToward(p, down, 145, dt);
      if (Math.hypot(down.x - p.x, down.y - p.y) < 65) p.input.interact = true;
    } else if (
      p.ammo < 6 &&
      this.items.some(
        (q) =>
          !q.taken &&
          q.type === "ammo" &&
          Math.hypot(q.x - p.x, q.y - p.y) < 500,
      )
    ) {
      const ammo = this.items
        .filter((q) => !q.taken && q.type === "ammo")
        .sort(
          (a, b) =>
            Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y),
        )[0];
      this.walkToward(p, ammo, 160, dt);
      this.loot(p, ammo);
    } else if (enemy && Math.hypot(enemy.x - p.x, enemy.y - p.y) < 620) {
      const dist = Math.hypot(enemy.x - p.x, enemy.y - p.y);
      p.aim = Math.atan2(enemy.y - p.y, enemy.x - p.x);
      if (dist < 130)
        this.walkToward(
          p,
          { x: p.x - (enemy.x - p.x), y: p.y - (enemy.y - p.y) },
          110,
          dt,
        );
      else if (dist > 330) this.walkToward(p, enemy, 110, dt);
      if (!this.world.colliders.some((b) => segmentHit(p, enemy, b) !== null))
        this.shoot(p);
    } else if (this.train.moving) {
      if (!onTrain(p, this.train))
        this.walkToward(p, { x: this.train.x - 80, y: TRACK_Y }, 220, dt);
    } else {
      const loot = this.items
        .filter(
          (q) =>
            !q.taken &&
            !q.cost &&
            Math.abs(q.x - this.train.x) < 600 &&
            (q.type !== "money" || this.cash < 100),
        )
        .sort(
          (a, b) =>
            Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y),
        )[0];
      if (loot) {
        this.walkToward(p, loot, 155, dt);
        if (Math.hypot(loot.x - p.x, loot.y - p.y) < 60) this.loot(p, loot);
      } else this.walkToward(p, { x: this.train.x - 80, y: TRACK_Y }, 140, dt);
    }
    if (p.hp < 45 && p.inventory.medkit > 0) {
      p.hp = Math.min(100, p.hp + 55);
      p.inventory.medkit--;
    }
    if (onTrain(p, this.train, 45)) {
      if (this.train.fuel < 75 && p.inventory.coal > 0) {
        p.inventory.coal--;
        this.train.fuel = Math.min(100, this.train.fuel + 25);
      }
      if ((this.train.hp < 330 || this.train.fire) && p.inventory.scrap > 0) {
        p.inventory.scrap--;
        this.train.hp = Math.min(400, this.train.hp + 35);
        this.train.fire = 0;
      }
    }
    if (p.loaded[p.weapon] === 0) this.reload(p);
  }
  bossAttack(e) {
    const targets = [...this.players.values()].filter(
        (p) => !p.dead && !p.down,
      ),
      target = targets[Math.floor(this.random() * targets.length)];
    if (!target) return;
    const stage = e.phase++ % 4,
      final = e.type === "bellkeeper";
    e.attack = e.hp < e.maxHp * 0.5 ? 2.6 : 4;
    this.emit("bossmove", {
      name: final
        ? ["Gravefall", "Soul barrage", "Raise the dead", "Death toll"][stage]
        : ["Mortar volley", "Gatling sweep", "Reinforcements", "Rail charge"][
            stage
          ],
      x: e.x,
      y: e.y,
    });
    if (stage === 0) {
      for (let i = 0; i < (final ? 8 : 5); i++)
        this.zones.push({
          id: ++this.serial,
          x: clamp(target.x + (this.random() - 0.5) * 340, 30, WORLD_W - 30),
          y: clamp(target.y + (this.random() - 0.5) * 240, 60, 1030),
          r: final ? 62 : 48,
          at: this.time + 1.6 + i * 0.12,
          damage: final ? 30 : 22,
          kind: final ? "grave" : "mortar",
        });
    }
    if (stage === 1) {
      const a = Math.atan2(target.y - e.y, target.x - e.x);
      for (let i = -4; i <= 4; i++) {
        const angle = a + i * 0.17;
        this.bullets.push({
          id: ++this.serial,
          x: e.x,
          y: e.y,
          vx: Math.cos(angle) * 260,
          vy: Math.sin(angle) * 260,
          life: 3,
          damage: final ? 17 : 13,
          enemy: true,
          kind: final ? "soul" : "enemy",
        });
      }
    }
    if (stage === 2) {
      for (let i = 0; i < 4; i++)
        this.enemy(
          final ? "hound" : "outlaw",
          e.x + (this.random() - 0.5) * 250,
          e.y + (this.random() - 0.5) * 200,
        );
    }
    if (stage === 3) {
      if (final) {
        for (let i = 0; i < 16; i++) {
          const a = (i * Math.PI) / 8;
          this.bullets.push({
            id: ++this.serial,
            x: e.x,
            y: e.y,
            vx: Math.cos(a) * 200,
            vy: Math.sin(a) * 200,
            life: 4,
            damage: 19,
            enemy: true,
            kind: "soul",
          });
        }
      } else {
        for (let i = 0; i < 5; i++)
          this.zones.push({
            id: ++this.serial,
            x: target.x - 180 + i * 90,
            y: target.y,
            r: 55,
            at: this.time + 1.5,
            damage: 28,
            kind: "mortar",
          });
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
    if (this.phase !== "playing") return;
    this.time += dt;
    if (this.weatherUntil < this.time) this.weather = "clear";
    if (
      this.time > this.nextEvent &&
      this.station > 0 &&
      !this.enemies.some((e) => e.maxHp > 500)
    ) {
      this.event();
      this.nextEvent = this.time + 24 + this.random() * 18;
    }
    if (
      this.weather === "storm" &&
      Math.floor(this.time / 4) > Math.floor((this.time - dt) / 4)
    )
      this.zones.push({
        id: ++this.serial,
        x: this.train.x + (this.random() - 0.5) * 450,
        y: 500 + this.random() * 280,
        r: 45,
        at: this.time + 1.6,
        damage: 20,
        kind: "lightning",
      });
    const train = this.train,
      dx = train.moving
        ? Math.min(90 * dt, this.world.stations[this.nextStop].x - train.x)
        : 0;
    if (train.moving) {
      train.fuel = Math.max(0, train.fuel - dt);
      if (!train.fuel) train.moving = false;
      for (const p of this.players.values())
        if (onTrain(p, train, 5)) {
          p.x += dx;
        }
      train.x += dx;
      if (train.x >= this.world.stations[this.nextStop].x - 0.1)
        this.arrive(this.nextStop);
      this.threatClock += dt;
      if (this.threatClock > 9) {
        this.threatClock = 0;
        for (let i = 0; i < 2 + this.station; i++)
          this.enemy(
            i % 3 ? "walker" : "hound",
            train.x + 350 + this.random() * 100,
            450 + this.random() * 370,
          );
      }
    }
    if (train.fire > 0) {
      train.fire = Math.max(0, train.fire - dt);
      train.hp -= 3 * dt;
    }
    for (const p of this.players.values()) {
      if (p.dead) continue;
      if (p.down > 0) {
        if (this.time - (p.reviveHelp || 0) > 0.25) p.revive = 0;
        p.down -= dt;
        if (p.down <= 0) {
          p.dead = true;
          p.down = 0;
        }
        continue;
      }
      p.inv = Math.max(0, p.inv - dt);
      p.shot = Math.max(0, p.shot - dt);
      if (p.reload > 0) {
        p.reload -= dt;
        if (p.reload <= 0) {
          const gun = p.reloadingWeapon,
            amount = Math.min(p.ammo, WEAPONS[gun].clip - p.loaded[gun]);
          p.loaded[gun] += amount;
          p.ammo -= amount;
        }
      }
      if (p.bot) this.botStep(p, dt);
      else {
        const i = p.input;
        p.aim = i.aim;
        p.weapon = p.weapons[i.slot] || p.weapon;
        const mx = Number(i.right) - Number(i.left),
          my = Number(i.down) - Number(i.up),
          len = Math.hypot(mx, my) || 1,
          sprint = i.sprint && p.stamina > 0 && (mx || my);
        p.stamina = clamp(p.stamina + (sprint ? -26 : 18) * dt, 0, 100);
        moveBody(
          p,
          (mx / len) * (sprint ? 225 : 150) * dt,
          (my / len) * (sprint ? 225 : 150) * dt,
          this.world.colliders,
        );
        if (i.fire) this.shoot(p);
        if (i.reload) this.reload(p);
        if (i.interact && !p.last.interact) this.interact(p);
        if (i.heal && !p.last.heal && p.inventory.medkit > 0 && p.hp < 100) {
          p.inventory.medkit--;
          p.hp = Math.min(100, p.hp + 60);
          this.emit("heal", { x: p.x, y: p.y });
        }
        if (
          i.repair &&
          !p.last.repair &&
          onTrain(p, train, 65) &&
          p.inventory.scrap > 0 &&
          (train.hp < 400 || train.fire)
        ) {
          p.inventory.scrap--;
          train.hp = Math.min(400, train.hp + 45);
          train.fire = 0;
          this.emit("repair", { x: train.x, y: 650 });
        }
        if (
          i.fuel &&
          !p.last.fuel &&
          onTrain(p, train, 65) &&
          p.inventory.coal > 0
        ) {
          p.inventory.coal--;
          train.fuel = Math.min(100, train.fuel + 25);
          this.emit("fuel", { x: train.x, y: 650 });
        }
        p.last = { ...i };
      }
      if (p.input.interact) {
        const q = [...this.players.values()].find(
          (q) =>
            q !== p &&
            q.down > 0 &&
            !q.dead &&
            Math.hypot(q.x - p.x, q.y - p.y) < 70,
        );
        if (q) {
          q.reviveHelp = this.time;
          q.revive += dt;
          if (q.revive >= 2.4) {
            q.down = 0;
            q.hp = 55;
            q.revive = 0;
            q.inv = 2;
            this.emit("revive", { x: q.x, y: q.y, name: q.name });
          }
        }
      }
    }
    const living = [...this.players.values()].filter((p) => !p.down && !p.dead);
    // Keep cooperative crews from occupying the same body, especially on deck.
    for (let i = 0; i < living.length; i++)
      for (let j = i + 1; j < living.length; j++) {
        const a = living[i],
          b = living[j],
          dx = b.x - a.x,
          dy = b.y - a.y,
          d = Math.hypot(dx, dy);
        if (d < 24) {
          const angle = d > 0.01 ? Math.atan2(dy, dx) : (i + j) * 2.4,
            n = (24 - d) * 0.5;
          moveBody(
            a,
            -Math.cos(angle) * n,
            -Math.sin(angle) * n,
            this.world.colliders,
            15,
          );
          moveBody(
            b,
            Math.cos(angle) * n,
            Math.sin(angle) * n,
            this.world.colliders,
            15,
          );
        }
      }
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const target = living
        .filter((p) => Math.hypot(p.x - e.x, p.y - e.y) < 900)
        .sort(
          (a, b) =>
            Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y),
        )[0];
      const goal = target || { x: train.x, y: TRACK_Y },
        dist = Math.hypot(goal.x - e.x, goal.y - e.y);
      e.angle = Math.atan2(goal.y - e.y, goal.x - e.x);
      e.cooldown -= dt;
      if (e.maxHp > 500) {
        e.attack -= dt;
        if (e.attack <= 0) this.bossAttack(e);
      }
      if (e.type === "outlaw" && target && dist < 450) {
        if (
          this.world.colliders.some((b) => segmentHit(e, target, b) !== null)
        ) {
          this.walkToward(e, target, e.speed, dt);
        } else if (e.cooldown <= 0) {
          e.cooldown = 1.7 + this.random();
          this.bullets.push({
            id: ++this.serial,
            x: e.x,
            y: e.y,
            vx: Math.cos(e.angle) * 370,
            vy: Math.sin(e.angle) * 370,
            life: 2,
            damage: 12,
            enemy: true,
            kind: "enemy",
          });
        }
      } else if (dist > 35 && e.speed) {
        this.walkToward(e, goal, e.speed, dt);
      }
      if (target && dist < 40 && e.cooldown <= 0) {
        this.damage(target, e.damage);
        e.cooldown = 1.1;
      }
      if (
        (!target || dist > 80) &&
        Math.abs(e.x - train.x) < 230 &&
        Math.abs(e.y - TRACK_Y) < 75 &&
        e.cooldown <= 0
      ) {
        train.hp -= e.damage;
        e.cooldown = 1.4;
      }
    }
    for (const b of this.bullets) {
      b.life -= dt;
      const old = { x: b.x, y: b.y };
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      let wall = Infinity;
      for (const r of this.world.colliders) {
        const hit = segmentHit(old, b, r);
        if (hit !== null) wall = Math.min(wall, hit);
      }
      let target = null,
        nearest = wall;
      const candidates = b.enemy
        ? living
        : this.enemies.filter((e) => e.hp > 0);
      for (const p of candidates) {
        const r = p.maxHp > 500 ? 45 : p.type === "brute" ? 25 : 17,
          hit = segmentHit(old, b, {
            x: p.x - r,
            y: p.y - r,
            w: r * 2,
            h: r * 2,
          });
        if (hit !== null && hit < nearest) {
          target = p;
          nearest = hit;
        }
      }
      if (nearest !== Infinity) {
        b.life = 0;
        if (target) {
          if (b.enemy) this.damage(target, b.damage);
          else this.damageEnemy(target, b.damage, b.owner);
        }
      }
    }
    this.bullets = this.bullets.filter((b) => b.life > 0);
    for (const z of this.zones) {
      if (z.at <= this.time && !z.done) {
        z.done = true;
        for (const p of living)
          if (Math.hypot(p.x - z.x, p.y - z.y) < z.r) this.damage(p, z.damage);
        if (Math.hypot(train.x - z.x, TRACK_Y - z.y) < z.r + 120)
          train.hp -= z.damage * 0.4;
        this.emit("blast", { x: z.x, y: z.y, r: z.r, kind: z.kind });
      }
    }
    this.zones = this.zones.filter((z) => z.at > this.time - 0.5);
    this.enemies = this.enemies.filter(
      (e) => e.hp > 0 && Math.abs(e.x - train.x) < 1450,
    );
    this.items = this.items.filter((q) => !q.taken || q.id.startsWith("loot"));
    if (train.hp <= 0 || !living.length) {
      this.phase = "lost";
      train.moving = false;
      this.cutscene(
        train.hp <= 0 ? "THE LANTERN GOES DARK" : "NO ONE LEFT TO DRIVE",
        "The desert keeps another train.",
        train.x,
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
      station: this.station,
      nextStop: this.nextStop,
      kills: this.kills,
      cash: this.cash,
      weather: this.weather,
      eventTitle: this.eventTitle,
      eventUntil: this.eventUntil,
      bossCleared: this.bossCleared,
      players: [...this.players.values()].map(
        ({ input, last, _nav, ...p }) => p,
      ),
      enemies: this.enemies.map(({ _nav, ...e }) => e),
      bullets: this.bullets,
      items: this.items.filter((q) => !q.taken),
      zones: this.zones,
      events: this.events,
    };
  }
}
