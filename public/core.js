(function (root) {
  "use strict";
  const CELL = 48,
    DT = 1 / 60,
    clamp = (n, a, b) => Math.max(a, Math.min(b, n)),
    dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function route(points) {
    const cells = [];
    for (let i = 0; i < points.length - 1; i++) {
      let [c, r] = points[i];
      const [dc, dr] = [
        Math.sign(points[i + 1][0] - c),
        Math.sign(points[i + 1][1] - r),
      ];
      if (!i) cells.push({ c, r });
      while (c !== points[i + 1][0] || r !== points[i + 1][1]) {
        c += dc;
        r += dr;
        cells.push({ c, r });
      }
    }
    return { cells, total: (cells.length - 1) * CELL };
  }
  function map(name, cols, rows, theme, ways, water, start) {
    const paths = ways.map(route),
      roads = new Set(
        paths.flatMap((p) => p.cells.map((q) => q.c + "," + q.r)),
      );
    return {
      name,
      cols,
      rows,
      w: cols * CELL,
      h: rows * CELL,
      theme,
      paths,
      roads,
      water,
      start,
    };
  }
  const MAPS = [
    map(
      "PINE RIDGE",
      28,
      18,
      "grass",
      [
        [
          [0, 5],
          [7, 5],
          [7, 12],
          [16, 12],
          [16, 4],
          [23, 4],
          [23, 14],
          [27, 14],
        ],
      ],
      [
        { c: 11, r: 2, w: 3, h: 4 },
        { c: 2, r: 11, w: 2, h: 4 },
      ],
      { c: 4, r: 7 },
    ),
    map(
      "SPLIT QUARRY",
      34,
      22,
      "quarry",
      [
        [
          [0, 15],
          [6, 15],
          [6, 5],
          [16, 5],
          [16, 16],
          [26, 16],
          [26, 7],
          [33, 7],
        ],
        [
          [0, 3],
          [6, 3],
          [6, 5],
          [16, 5],
          [16, 16],
          [26, 16],
          [26, 7],
          [33, 7],
        ],
      ],
      [
        { c: 10, r: 9, w: 3, h: 4 },
        { c: 29, r: 14, w: 3, h: 5 },
      ],
      { c: 4, r: 12 },
    ),
    map(
      "FROST FRONTIER",
      38,
      24,
      "snow",
      [
        [
          [0, 6],
          [8, 6],
          [8, 17],
          [17, 17],
          [17, 6],
          [28, 6],
          [28, 18],
          [37, 18],
        ],
        [
          [0, 19],
          [8, 19],
          [8, 17],
          [17, 17],
          [17, 6],
          [28, 6],
          [28, 18],
          [37, 18],
        ],
      ],
      [
        { c: 12, r: 8, w: 3, h: 4 },
        { c: 31, r: 2, w: 4, h: 5 },
        { c: 21, r: 19, w: 4, h: 3 },
      ],
      { c: 5, r: 9 },
    ),
  ];
  const TOWERS = [
    {
      id: "scout",
      name: "Scout",
      tag: "RAPID FIRE",
      price: 150,
      unlock: 0,
      damage: 8,
      rate: 0.6,
      range: 3.1,
      air: true,
      color: "#88c3ad",
      base: "tdPlate",
      gun: "tdScout",
      ability: "Rapid Fire",
      abilityText: "Fire 2.7× faster for 6 seconds.",
      cooldown: 23,
      desc: "Reliable, fast shots. Hits ground and air.",
    },
    {
      id: "cannon",
      name: "Cannon",
      tag: "SPLASH",
      price: 325,
      unlock: 0,
      damage: 30,
      rate: 1.8,
      range: 3.5,
      air: false,
      color: "#e0a47c",
      base: "tdHex",
      gun: "tdCannon",
      ability: "Bombardment",
      abilityText: "Four heavy blasts along the enemy line.",
      cooldown: 30,
      desc: "Explosive shells punish tightly packed enemies.",
    },
    {
      id: "freezer",
      name: "Freezer",
      tag: "SLOW",
      price: 225,
      unlock: 0,
      damage: 3,
      rate: 0.7,
      range: 2.8,
      air: false,
      color: "#8bd7e8",
      base: "tdSquare",
      gun: "tdFreezer",
      ability: "Deep Freeze",
      abilityText: "Freeze nearby enemies. Bosses resist the duration.",
      cooldown: 27,
      desc: "Slows ground enemies so other towers can finish them.",
    },
    {
      id: "tesla",
      name: "Tesla",
      tag: "CHAIN",
      price: 450,
      unlock: 0,
      damage: 18,
      rate: 0.9,
      range: 3.2,
      air: true,
      color: "#b8a1e9",
      base: "tdDiamond",
      gun: "tdTesla",
      ability: "Overload",
      abilityText: "Stronger lightning chains to six enemies for 6 seconds.",
      cooldown: 32,
      desc: "Lightning jumps between nearby ground and air targets.",
    },
    {
      id: "farm",
      name: "Farm",
      tag: "INCOME",
      price: 250,
      unlock: 0,
      damage: 0,
      rate: 0,
      range: 0,
      air: false,
      color: "#d8ca83",
      base: "tdSquare",
      gun: "tdPlant",
      ability: "Harvest",
      abilityText: "Collect an extra payout once this wave.",
      cooldown: 40,
      desc: "Earn cash after every wave. Limit: 3 per player.",
    },
    {
      id: "sniper",
      name: "Sniper",
      tag: "LONG RANGE",
      price: 425,
      unlock: 100,
      damage: 70,
      rate: 2.3,
      range: 6.4,
      air: true,
      color: "#aab7cf",
      base: "tdPlate",
      gun: "tdSniper",
      ability: "Deadshot",
      abilityText: "A precision shot deals 8× damage.",
      cooldown: 32,
      desc: "Huge range and strong armor penetration.",
    },
    {
      id: "flame",
      name: "Flamethrower",
      tag: "BURN",
      price: 350,
      unlock: 150,
      damage: 4,
      rate: 0.19,
      range: 2.5,
      air: false,
      color: "#e8a36c",
      base: "tdHex",
      gun: "tdFlame",
      ability: "Firewall",
      abilityText: "Leave a burning field for 8 seconds.",
      cooldown: 33,
      desc: "Burns groups in a cone. Fire keeps hurting after they leave.",
    },
    {
      id: "mortar",
      name: "Mortar",
      tag: "ARTILLERY",
      price: 600,
      unlock: 250,
      damage: 90,
      rate: 3.2,
      range: 7,
      air: false,
      color: "#b6bf90",
      base: "tdSquare",
      gun: "tdMortar",
      ability: "Carpet Fire",
      abilityText: "Six large shells strike along the path.",
      cooldown: 40,
      desc: "Lobs wide explosions. Cannot hit very close targets.",
    },
    {
      id: "beacon",
      name: "Beacon",
      tag: "SUPPORT",
      price: 450,
      unlock: 150,
      damage: 0,
      rate: 0,
      range: 3.2,
      air: false,
      color: "#89d1bf",
      base: "tdDiamond",
      gun: "tdBeacon",
      ability: "Rally",
      abilityText: "Nearby towers fire faster and hit harder for 6 seconds.",
      cooldown: 37,
      desc: "Boosts nearby towers. Multiple beacons do not stack.",
    },
    {
      id: "railgun",
      name: "Railgun",
      tag: "PIERCING",
      price: 1000,
      unlock: 400,
      damage: 140,
      rate: 2,
      range: 5.3,
      air: true,
      color: "#8ccbd8",
      base: "tdSquare",
      gun: "tdRail",
      ability: "Piercing Lance",
      abilityText: "A giant beam pierces the enemy line for 5× damage.",
      cooldown: 42,
      desc: "Armor-piercing beams strike everything along their line.",
    },
    {
      id: "drone",
      name: "Drone Bay",
      tag: "AIR SUPPORT",
      price: 650,
      unlock: 250,
      damage: 13,
      rate: 0.22,
      range: 4.6,
      air: true,
      color: "#d4bb88",
      base: "tdPlate",
      gun: "tdPlane",
      ability: "Airstrike",
      abilityText: "Drones bomb five targets anywhere on the map.",
      cooldown: 34,
      desc: "A fast-firing drone patrols above the battlefield.",
    },
    {
      id: "prism",
      name: "Prism",
      tag: "RAMPING BEAM",
      price: 800,
      unlock: 450,
      damage: 6,
      rate: 0.12,
      range: 4.8,
      air: true,
      color: "#dd9cce",
      base: "tdDiamond",
      gun: "gem",
      ability: "Solar Flare",
      abilityText: "Blast and slow enemies in a wide area.",
      cooldown: 38,
      desc: "A continuous beam grows stronger against the same target.",
    },
  ];
  const DEF = Object.fromEntries(TOWERS.map((t) => [t.id, t])),
    STARTERS = ["scout", "cannon", "freezer", "tesla", "farm"];
  const ENEMIES = {
    crawler: {
      name: "Crawler",
      hp: 1,
      speed: 1,
      armor: 0,
      leak: 1,
      reward: 10,
      sprite: "tdTank",
      color: "#84b899",
    },
    runner: {
      name: "Runner",
      hp: 0.65,
      speed: 1.8,
      armor: 0,
      leak: 1,
      reward: 11,
      sprite: "tdRunner",
      color: "#dcaf75",
    },
    armored: {
      name: "Armored",
      hp: 2.7,
      speed: 0.68,
      armor: 0.4,
      leak: 3,
      reward: 20,
      sprite: "tdArmor",
      color: "#a7b9c3",
    },
    shield: {
      name: "Shieldbearer",
      hp: 1.6,
      speed: 0.82,
      armor: 0.1,
      leak: 2,
      reward: 18,
      sprite: "tdSplitter",
      color: "#8dc4e5",
    },
    healer: {
      name: "Medic",
      hp: 1.6,
      speed: 0.9,
      armor: 0,
      leak: 2,
      reward: 19,
      sprite: "tdTank",
      color: "#a4d5a1",
    },
    splitter: {
      name: "Splitter",
      hp: 1.9,
      speed: 0.85,
      armor: 0,
      leak: 2,
      reward: 19,
      sprite: "tdSplitter",
      color: "#cba2d9",
    },
    shard: {
      name: "Shard",
      hp: 0.3,
      speed: 1.7,
      armor: 0,
      leak: 0.5,
      reward: 0,
      sprite: "tdRunner",
      color: "#b99bd5",
    },
    sapper: {
      name: "Disruptor",
      hp: 2,
      speed: 0.85,
      armor: 0.15,
      leak: 2,
      reward: 23,
      sprite: "tdArmor",
      color: "#e3a588",
    },
    air: {
      name: "Air Drone",
      hp: 0.95,
      speed: 1.35,
      armor: 0,
      leak: 2,
      reward: 16,
      sprite: "tdPlane",
      color: "#9dd3c7",
    },
    boss: {
      name: "Rust Colossus",
      hp: 1,
      speed: 0.58,
      armor: 0.2,
      leak: 20,
      reward: 180,
      sprite: "tdArmor",
      color: "#e9ab7c",
    },
  };
  function water(m, c, r) {
    return (
      !m.roads.has(c + "," + r) &&
      m.water.some(
        (w) => c >= w.c && c < w.c + w.w && r >= w.r && r < w.r + w.h,
      )
    );
  }
  function position(m, lane, progress) {
    const path = m.paths[lane % m.paths.length],
      d = clamp(progress, 0, path.total),
      i = Math.min(path.cells.length - 2, Math.floor(d / CELL)),
      f = (d - i * CELL) / CELL,
      a = path.cells[i],
      b = path.cells[i + 1];
    return {
      x: (a.c + 0.5 + (b.c - a.c) * f) * CELL,
      y: (a.r + 0.5 + (b.r - a.r) * f) * CELL,
      angle: Math.atan2(b.r - a.r, b.c - a.c),
    };
  }
  function rng(seed) {
    let n = seed >>> 0;
    return () => {
      n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
      return n / 4294967296;
    };
  }
  function wavePlan(wave, count, seed) {
    const random = rng((seed + wave * 73519) >>> 0),
      n = Math.min(55, 8 + wave * 2 + (count - 1) * 3),
      units = [];
    for (let i = 0; i < n; i++) {
      const r = random();
      let kind = "crawler";
      if (wave >= 2 && r < 0.24) kind = "runner";
      if (wave >= 3 && r >= 0.24 && r < 0.4) kind = "armored";
      if (wave >= 4 && r >= 0.4 && r < 0.5) kind = "shield";
      if (wave >= 6 && r >= 0.5 && r < 0.65) kind = "air";
      if (wave >= 7 && r >= 0.65 && r < 0.75) kind = "healer";
      if (wave >= 8 && r >= 0.75 && r < 0.86) kind = "splitter";
      if (wave >= 9 && r >= 0.86 && r < 0.93) kind = "sapper";
      units.push(kind);
    }
    if (wave === 3) units[units.length - 1] = "armored";
    if (wave === 4) units[units.length - 1] = "shield";
    if (wave === 6) units[units.length - 1] = "air";
    if (wave === 7) units[units.length - 1] = "healer";
    if (wave === 8) units[units.length - 1] = "splitter";
    if (wave === 9) units[units.length - 1] = "sapper";
    if (wave % 5 === 0) units.push("boss");
    return units;
  }
  function freshProfile() {
    return { coins: 250, unlocked: [...STARTERS], loadout: [...STARTERS] };
  }
  class Game {
    constructor({
      count = 2,
      map = 0,
      shared = true,
      difficulty = "standard",
      auto = false,
      loadouts = [STARTERS, STARTERS],
      seed = Date.now(),
    } = {}) {
      this.count = count === 1 ? 1 : 2;
      this.map = clamp(Math.floor(map) || 0, 0, 2);
      this.shared = !!shared;
      this.difficulty = ["relaxed", "standard", "veteran"].includes(difficulty)
        ? difficulty
        : "standard";
      this.auto = !!auto;
      this.seed = seed >>> 0;
      this.runId = this.seed + "-" + Date.now();
      this.time = 0;
      this.elapsed = 0;
      this.wave = 0;
      this.phase = "build";
      this.baseMax =
        this.difficulty === "relaxed"
          ? 140
          : this.difficulty === "veteran"
            ? 80
            : 100;
      this.baseHp = this.baseMax;
      this.cash = this.count * 500;
      this.players = Array.from({ length: this.count }, (_, id) => {
        const m = MAPS[this.map],
          r = m.start.r + id;
        let c = m.start.c + id * 3;
        while (m.roads.has(c + "," + r) || water(m, c, r)) c++;
        return {
          id,
          color: id ? "#efbd78" : "#8ed2db",
          c,
          r,
          x: (c + 0.5) * CELL,
          y: (r + 0.5) * CELL,
          px: (c + 0.5) * CELL,
          py: (r + 0.5) * CELL,
          cash: 500,
          slot: 0,
          loadout: [
            ...new Set((loadouts[id] || STARTERS).filter((k) => DEF[k])),
          ].slice(0, 5),
          kills: 0,
          damage: 0,
        };
      });
      for (const p of this.players)
        for (const key of STARTERS)
          if (p.loadout.length < 5 && !p.loadout.includes(key))
            p.loadout.push(key);
      this.towers = [];
      this.enemies = [];
      this.shots = [];
      this.fields = [];
      this.queue = [];
      this.events = [];
      this.serial = 0;
      this.kills = 0;
      this.leaks = 0;
      this.waveResolved = 0;
      this.waveTotal = 0;
      this.coinsEarned = 0;
      this.prepUntil = 0;
      this.endless = false;
      this.nextSpawn = 0;
    }
    emit(type, data = {}) {
      this.events.push({ id: ++this.serial, type, t: this.time, ...data });
      if (this.events.length > 130) this.events.shift();
    }
    balance(id) {
      return this.shared ? this.cash : this.players[id]?.cash || 0;
    }
    spend(id, cost) {
      if (!Number.isFinite(cost) || cost < 0 || this.balance(id) < cost)
        return false;
      if (this.shared) this.cash -= cost;
      else this.players[id].cash -= cost;
      return true;
    }
    addCash(amount, owner = 0, split = false) {
      if (this.shared) this.cash += amount;
      else if (split) {
        for (const p of this.players) p.cash += amount / this.count;
      } else if (this.players[owner]) this.players[owner].cash += amount;
    }
    select(id, slot) {
      const p = this.players[id];
      if (!p || !Number.isInteger(slot) || slot < 0 || slot >= 5) return false;
      p.slot = slot;
      return true;
    }
    setCursor(id, c, r) {
      const p = this.players[id],
        m = MAPS[this.map];
      if (!p || !Number.isInteger(c) || !Number.isInteger(r)) return false;
      p.c = clamp(c, 0, m.cols - 1);
      p.r = clamp(r, 0, m.rows - 1);
      return true;
    }
    moveCursor(id, dx, dy) {
      const p = this.players[id];
      return p && this.setCursor(id, p.c + Math.sign(dx), p.r + Math.sign(dy));
    }
    towerAt(c, r) {
      return this.towers.find((t) => t.c === c && t.r === r) || null;
    }
    placement(id, c = this.players[id]?.c, r = this.players[id]?.r) {
      const p = this.players[id],
        m = MAPS[this.map],
        def = p && DEF[p.loadout[p.slot]];
      if (!p || !def) return { ok: false, reason: "Select a tower." };
      if (!["build", "playing"].includes(this.phase))
        return { ok: false, reason: "The match has ended." };
      if (c < 0 || r < 0 || c >= m.cols || r >= m.rows)
        return { ok: false, reason: "Outside the map." };
      if (m.roads.has(c + "," + r))
        return { ok: false, reason: "Keep the enemy path clear." };
      if (water(m, c, r))
        return { ok: false, reason: "Towers need solid ground." };
      if (this.towerAt(c, r))
        return { ok: false, reason: "A tower is already here." };
      if (this.towers.filter((t) => t.owner === id).length >= 18)
        return { ok: false, reason: "Tower limit: 18 per player." };
      if (
        def.id === "farm" &&
        this.towers.filter((t) => t.owner === id && t.kind === "farm").length >=
          3
      )
        return { ok: false, reason: "Farm limit: 3 per player." };
      if (this.balance(id) < def.price)
        return {
          ok: false,
          reason: "Need $" + Math.ceil(def.price - this.balance(id)) + " more.",
        };
      return { ok: true, price: def.price, kind: def.id };
    }
    place(id) {
      const p = this.players[id],
        check = this.placement(id);
      if (!check.ok) return check;
      if (!this.spend(id, check.price))
        return { ok: false, reason: "Not enough cash." };
      const t = {
        id: "t" + ++this.serial,
        kind: check.kind,
        owner: id,
        c: p.c,
        r: p.r,
        x: (p.c + 0.5) * CELL,
        y: (p.r + 0.5) * CELL,
        level: 1,
        spent: check.price,
        angle: -Math.PI / 2,
        fireAt: this.time + 0.1,
        abilityReady: this.time + DEF[check.kind].cooldown,
        activeUntil: 0,
        rallyUntil: 0,
        stunUntil: 0,
        target: null,
        lockAt: 0,
        priority: "first",
        lastHarvest: -1,
      };
      this.towers.push(t);
      this.emit("build", { x: t.x, y: t.y, owner: id });
      return { ok: true, tower: t };
    }
    canControl(id, t) {
      return !!t && (t.owner === id || this.shared);
    }
    upgradeCost(t) {
      return (
        Math.ceil((DEF[t.kind].price * 0.8 * Math.pow(t.level, 1.5)) / 5) * 5
      );
    }
    upgrade(id, t = this.towerAt(this.players[id]?.c, this.players[id]?.r)) {
      if (!["build", "playing"].includes(this.phase))
        return { ok: false, reason: "The match has ended." };
      if (!this.canControl(id, t))
        return { ok: false, reason: "This tower belongs to the other player." };
      if (t.level >= 4)
        return { ok: false, reason: "Maximum upgrade reached." };
      const price = this.upgradeCost(t);
      if (!this.spend(id, price))
        return {
          ok: false,
          reason: "Need $" + Math.ceil(price - this.balance(id)) + " more.",
        };
      t.level++;
      t.spent += price;
      if (t.level === 2 && t.kind !== "farm") t.abilityReady = this.time + 2;
      this.emit("upgrade", { x: t.x, y: t.y, owner: t.owner });
      return { ok: true };
    }
    sell(id, t = this.towerAt(this.players[id]?.c, this.players[id]?.r)) {
      if (!["build", "playing"].includes(this.phase) || !t || t.owner !== id)
        return { ok: false, reason: "Only the owner can sell this tower." };
      const amount = Math.floor(t.spent * 0.7);
      this.addCash(amount, id);
      this.towers = this.towers.filter((q) => q !== t);
      this.emit("sell", { x: t.x, y: t.y });
      return { ok: true, amount };
    }
    setPriority(
      id,
      t = this.towerAt(this.players[id]?.c, this.players[id]?.r),
    ) {
      if (!this.canControl(id, t)) return false;
      const values = ["first", "strong", "last", "fast"];
      t.priority = values[(values.indexOf(t.priority) + 1) % values.length];
      return true;
    }
    stats(t, buffs = true) {
      const d = DEF[t.kind],
        s = {
          damage: d.damage * Math.pow(1.85, t.level - 1),
          rate: d.rate * Math.pow(0.88, t.level - 1),
          range: d.range * CELL * (1 + (t.level - 1) * 0.1),
          air: d.air,
          slow: Math.max(0.25, 0.65 - (t.level - 1) * 0.08),
          splash:
            (t.kind === "mortar" ? 1.5 : 1.1) *
            CELL *
            (1 + (t.level - 1) * 0.08),
          chain: 3 + Math.floor((t.level - 1) / 2),
        };
      if (buffs) {
        let bonus = 0,
          rate = 0;
        for (const b of this.towers)
          if (
            b.kind === "beacon" &&
            b !== t &&
            b.stunUntil <= this.time &&
            dist(b, t) < this.stats(b, false).range
          ) {
            bonus = Math.max(bonus, 0.18 + (b.level - 1) * 0.08);
            rate = Math.max(rate, 0.1 + (b.level - 1) * 0.04);
          }
        s.damage *= 1 + bonus;
        s.rate *= 1 - rate;
      }
      if (t.rallyUntil > this.time) {
        s.damage *= 1.4;
        s.rate *= 0.6;
      }
      if (t.activeUntil > this.time) {
        if (t.kind === "scout") s.rate /= 2.7;
        if (t.kind === "tesla") {
          s.damage *= 2.5;
          s.chain = 6;
        }
      }
      return s;
    }
    canStart() {
      return (
        this.phase === "build" &&
        this.towers.some((t) => !["farm", "beacon"].includes(t.kind))
      );
    }
    startWave() {
      if (!this.canStart()) return false;
      this.wave++;
      this.queue = wavePlan(this.wave, this.count, this.seed);
      this.waveTotal = this.queue.length;
      this.waveResolved = 0;
      this.phase = "playing";
      this.nextSpawn = this.time + 1.4;
      this.emit("wave", { wave: this.wave });
      return true;
    }
    spawn(kind, lane = 0, progress = 0, reward = true) {
      if (this.enemies.length >= 120) return null;
      const def = ENEMIES[kind];
      if (!def) return null;
      const factor =
          this.difficulty === "relaxed"
            ? 0.78
            : this.difficulty === "veteran"
              ? 1.28
              : 1,
        base = (24 + this.wave * 4) * Math.pow(1.16, this.wave - 1),
        bossHp =
          this.wave <= 5
            ? 1150
            : this.wave <= 10
              ? 5700
              : this.wave <= 15
                ? 22000
                : 80000 * Math.pow(1.16, this.wave - 20),
        hp =
          (kind === "boss" ? bossHp : base * def.hp) *
          factor *
          (this.count === 2 ? 1.3 : 1),
        point = position(MAPS[this.map], lane, progress),
        bossType = Math.floor(this.wave / 5) % 4;
      const e = {
        id: "e" + ++this.serial,
        kind,
        lane,
        progress,
        x: point.x,
        y: point.y,
        px: point.x,
        py: point.y,
        angle: point.angle,
        hp,
        maxHp: hp,
        shield: kind === "shield" ? hp * 0.6 : 0,
        maxShield: kind === "shield" ? hp * 0.6 : 0,
        armor: def.armor,
        speed:
          (40 + this.wave * 0.65) *
          def.speed *
          (this.difficulty === "veteran" ? 1.07 : 1),
        slow: 1,
        slowUntil: 0,
        stunUntil: 0,
        burnUntil: 0,
        burn: 0,
        burnOwner: 0,
        healAt: this.time + 2,
        jamAt: this.time + 7,
        hitAt: -10,
        dead: false,
        reward: reward ? def.reward : 0,
        bossType,
        phase: 1,
        jamTargets: [],
        warnUntil: 0,
      };
      if (kind === "boss") {
        e.name = [
          "Overlord",
          "Rust Colossus",
          "Storm Carrier",
          "Crystal Brood",
        ][bossType];
        if (bossType === 2) e.air = true;
      }
      if (kind === "air") e.air = true;
      this.enemies.push(e);
      return e;
    }
    hit(e, damage, owner, ignoreArmor = false) {
      if (!e || e.dead || damage <= 0) return;
      let actual = damage * (ignoreArmor ? 1 : 1 - e.armor);
      const absorbed = Math.min(e.shield, actual);
      e.shield -= absorbed;
      actual -= absorbed;
      e.hp -= actual;
      e.hitAt = this.time;
      if (this.players[owner]) this.players[owner].damage += actual + absorbed;
      if (e.hp <= 0) {
        e.dead = true;
        this.kills++;
        this.waveResolved++;
        if (this.players[owner]) this.players[owner].kills++;
        this.addCash(e.reward, owner, true);
        this.emit("destroy", { x: e.x, y: e.y, kind: e.kind, air: e.air });
        if (e.kind === "splitter")
          for (let i = 0; i < 2; i++) {
            if (this.spawn("shard", e.lane, e.progress - i * 15, false))
              this.waveTotal++;
          }
      }
    }
    slowEnemy(e, factor, duration) {
      if (e.kind === "boss") factor = Math.max(0.75, factor);
      if (e.slowUntil <= this.time || factor < e.slow) e.slow = factor;
      e.slowUntil = Math.max(e.slowUntil, this.time + duration);
    }
    targets(t, s = this.stats(t)) {
      return this.enemies
        .filter(
          (e) =>
            !e.dead &&
            (!e.air || s.air) &&
            dist(t, e) < s.range &&
            (t.kind !== "mortar" || dist(t, e) > CELL * 1.5),
        )
        .sort((a, b) =>
          t.priority === "strong"
            ? b.hp - a.hp
            : t.priority === "fast"
              ? b.speed - a.speed
              : t.priority === "last"
                ? MAPS[this.map].paths[b.lane].total -
                  b.progress -
                  (MAPS[this.map].paths[a.lane].total - a.progress)
                : MAPS[this.map].paths[a.lane].total -
                  a.progress -
                  (MAPS[this.map].paths[b.lane].total - b.progress),
        );
    }
    blast(x, y, radius, damage, owner, air = false, ignore = false) {
      for (const e of this.enemies)
        if (!e.dead && (!e.air || air) && Math.hypot(e.x - x, e.y - y) < radius)
          this.hit(e, damage, owner, ignore);
      this.emit("blast", { x, y, r: radius });
    }
    launch(t, e, s, mult = 1) {
      const duration =
        t.kind === "mortar"
          ? 0.75 + dist(t, e) / 900
          : t.kind === "cannon"
            ? 0.28 + dist(t, e) / 1100
            : 0.12 + dist(t, e) / 2000;
      const future = position(
          MAPS[this.map],
          e.lane,
          e.progress +
            (e.stunUntil > this.time
              ? 0
              : e.speed * (e.slowUntil > this.time ? e.slow : 1) * duration),
        ),
        target = t.kind === "mortar" || t.kind === "cannon" ? future : e;
      this.shots.push({
        id: ++this.serial,
        kind: t.kind,
        owner: t.owner,
        x: t.x,
        y: t.y,
        fromX: t.x,
        fromY: t.y,
        toX: target.x,
        toY: target.y,
        target: e.id,
        born: this.time,
        at: this.time + duration,
        damage: s.damage * mult,
        splash: s.splash,
        air: s.air,
        slow: s.slow,
      });
    }
    fire(t) {
      const s = this.stats(t),
        targets = this.targets(t, s),
        e = targets[0];
      if (!e) return;
      if (t.target !== e.id) {
        t.target = e.id;
        t.lockAt = this.time;
      }
      t.angle = Math.atan2(e.y - t.y, e.x - t.x);
      t.fireAt = this.time + s.rate;
      this.emit("shot", { x: t.x, y: t.y, kind: t.kind });
      if (t.kind === "tesla") {
        let current = e,
          hit = [];
        for (let i = 0; i < s.chain && current; i++) {
          this.hit(current, s.damage * Math.pow(0.8, i), t.owner);
          this.emit("arc", {
            x: i ? hit[i - 1].x : t.x,
            y: i ? hit[i - 1].y : t.y,
            x2: current.x,
            y2: current.y,
          });
          hit.push(current);
          current = targets
            .filter((q) => !hit.includes(q) && dist(q, current) < CELL * 2.8)
            .sort((a, b) => dist(a, current) - dist(b, current))[0];
        }
      } else if (t.kind === "sniper") {
        this.hit(e, s.damage, t.owner, true);
        this.emit("beam", {
          x: t.x,
          y: t.y,
          x2: e.x,
          y2: e.y,
          color: "#d8dac5",
        });
      } else if (t.kind === "railgun") {
        const dx = Math.cos(t.angle),
          dy = Math.sin(t.angle);
        for (const q of targets) {
          const along = (q.x - t.x) * dx + (q.y - t.y) * dy,
            across = Math.abs((q.x - t.x) * dy - (q.y - t.y) * dx);
          if (along > 0 && across < 20) this.hit(q, s.damage, t.owner, true);
        }
        this.emit("beam", {
          x: t.x,
          y: t.y,
          x2: t.x + dx * s.range,
          y2: t.y + dy * s.range,
          color: "#92dce5",
        });
      } else if (t.kind === "prism") {
        const ramp = 1 + Math.min(2, (this.time - t.lockAt) * 0.6);
        this.hit(e, s.damage * ramp, t.owner);
        this.emit("beam", {
          x: t.x,
          y: t.y,
          x2: e.x,
          y2: e.y,
          color: "#e4a6dc",
          small: true,
        });
      } else if (t.kind === "flame") {
        for (const q of targets) {
          const delta = Math.atan2(
            Math.sin(Math.atan2(q.y - t.y, q.x - t.x) - t.angle),
            Math.cos(Math.atan2(q.y - t.y, q.x - t.x) - t.angle),
          );
          if (Math.abs(delta) < 0.65) {
            this.hit(q, s.damage, t.owner);
            q.burnUntil = this.time + 3;
            q.burn = Math.max(q.burn, s.damage * 0.65);
            q.burnOwner = t.owner;
          }
        }
        this.emit("flame", { x: t.x, y: t.y, angle: t.angle, r: s.range });
      } else this.launch(t, e, s);
    }
    ability(id, t = this.towerAt(this.players[id]?.c, this.players[id]?.r)) {
      if (this.phase !== "playing")
        return { ok: false, reason: "Abilities are used during a wave." };
      if (!this.canControl(id, t))
        return { ok: false, reason: "Select one of your towers." };
      if (t.level < 2)
        return {
          ok: false,
          reason: "Upgrade to level 2 to unlock the ability.",
        };
      if (t.stunUntil > this.time)
        return { ok: false, reason: "This tower is disrupted." };
      if (t.abilityReady > this.time)
        return {
          ok: false,
          reason:
            "Ability ready in " + Math.ceil(t.abilityReady - this.time) + "s.",
        };
      if (t.kind === "farm" && t.lastHarvest === this.wave)
        return { ok: false, reason: "Already harvested this wave." };
      const def = DEF[t.kind],
        s = this.stats(t),
        targets = this.targets(t, {
          ...s,
          range: t.kind === "drone" ? 1e9 : s.range,
        }),
        e = targets[0];
      if (
        !["scout", "tesla", "farm", "beacon", "freezer"].includes(t.kind) &&
        !e
      )
        return { ok: false, reason: "No target in range." };
      t.abilityReady = this.time + def.cooldown;
      if (t.kind === "scout" || t.kind === "tesla")
        t.activeUntil = this.time + 6;
      else if (t.kind === "farm") {
        this.addCash(90 * t.level, t.owner);
        t.lastHarvest = this.wave;
        this.emit("cash", { x: t.x, y: t.y, value: 90 * t.level });
      } else if (t.kind === "beacon") {
        for (const q of this.towers)
          if (dist(t, q) < s.range) q.rallyUntil = this.time + 6;
      } else if (t.kind === "freezer") {
        for (const q of targets) {
          q.stunUntil = Math.max(
            q.stunUntil,
            this.time + (q.kind === "boss" ? 0.6 : 2.8),
          );
          this.slowEnemy(q, 0.4, 5);
        }
        this.emit("freeze", { x: t.x, y: t.y, r: s.range });
      } else if (t.kind === "sniper") {
        this.hit(e, s.damage * 8, t.owner, true);
        this.emit("beam", {
          x: t.x,
          y: t.y,
          x2: e.x,
          y2: e.y,
          color: "#fff0bb",
          big: true,
        });
      } else if (t.kind === "cannon" || t.kind === "mortar") {
        const n = t.kind === "mortar" ? 6 : 4;
        for (let i = 0; i < n; i++) {
          const p = position(
            MAPS[this.map],
            e.lane,
            e.progress + (i - 1) * CELL * 0.85,
          );
          this.shots.push({
            id: ++this.serial,
            kind: "mortar",
            owner: t.owner,
            fromX: t.x,
            fromY: t.y,
            x: t.x,
            y: t.y,
            toX: p.x,
            toY: p.y,
            born: this.time,
            at: this.time + 0.35 + i * 0.15,
            damage: s.damage * 2,
            splash: s.splash * 1.35,
            air: false,
          });
        }
      } else if (t.kind === "flame") {
        this.fields.push({
          x: e.x,
          y: e.y,
          r: CELL * 2,
          damage: s.damage * 14,
          owner: t.owner,
          until: this.time + 8,
        });
      } else if (t.kind === "railgun") {
        const range = s.range * 1.2,
          dx = Math.cos(t.angle),
          dy = Math.sin(t.angle);
        for (const q of this.enemies)
          if (!q.dead) {
            const along = (q.x - t.x) * dx + (q.y - t.y) * dy,
              across = Math.abs((q.x - t.x) * dy - (q.y - t.y) * dx);
            if (along > 0 && along < range && across < 34)
              this.hit(q, s.damage * 5, t.owner, true);
          }
        this.emit("beam", {
          x: t.x,
          y: t.y,
          x2: t.x + dx * range,
          y2: t.y + dy * range,
          color: "#bceaf2",
          big: true,
        });
      } else if (t.kind === "drone") {
        for (const q of targets.slice(0, 5))
          this.blast(q.x, q.y, CELL * 1.1, s.damage * 12, t.owner, true);
      } else if (t.kind === "prism") {
        this.blast(e.x, e.y, CELL * 2.3, s.damage * 30, t.owner, true);
        for (const q of this.enemies)
          if (dist(e, q) < CELL * 2.3) this.slowEnemy(q, 0.3, 4);
      }
      this.emit("ability", {
        x: t.x,
        y: t.y,
        kind: t.kind,
        name: def.ability,
        owner: t.owner,
      });
      return { ok: true };
    }
    updateEnemy(e, dt) {
      e.px = e.x;
      e.py = e.y;
      if (e.burnUntil > this.time) this.hit(e, e.burn * dt, e.burnOwner);
      if (e.dead) return;
      if (e.kind === "boss" && e.hp < e.maxHp * 0.5 && e.phase === 1) {
        e.phase = 2;
        e.speed *= 1.18;
        e.shield = e.maxHp * 0.08;
        e.maxShield = e.shield;
        this.emit("bossphase", { x: e.x, y: e.y, name: e.name });
        if (e.bossType === 3 || e.bossType === 2)
          for (let i = 0; i < 3; i++)
            if (
              this.spawn(
                e.bossType === 2 ? "air" : "shard",
                e.lane,
                e.progress - i * 20,
                false,
              )
            )
              this.waveTotal++;
      }
      if (e.warnUntil && e.warnUntil <= this.time) {
        for (const id of e.jamTargets) {
          const t = this.towers.find((t) => t.id === id);
          if (t)
            t.stunUntil = Math.max(
              t.stunUntil,
              this.time + (e.kind === "boss" ? 2.2 : 1.6),
            );
        }
        e.warnUntil = 0;
        e.jamTargets = [];
        this.emit("jam", { x: e.x, y: e.y });
      }
      if (e.stunUntil > this.time) return;
      if ((e.kind === "sapper" || e.kind === "boss") && e.jamAt <= this.time) {
        e.jamAt = this.time + (e.kind === "boss" ? 9 : 8);
        const nearby = this.towers
          .filter(
            (t) =>
              dist(t, e) < CELL * (e.kind === "boss" ? 4 : 2.8) &&
              t.kind !== "farm",
          )
          .sort((a, b) => dist(a, e) - dist(b, e))
          .slice(0, e.kind === "boss" ? 3 : 1);
        if (nearby.length) {
          e.jamTargets = nearby.map((t) => t.id);
          e.warnUntil = this.time + 0.8;
        }
      }
      if (e.kind === "healer" && e.healAt <= this.time) {
        e.healAt = this.time + 1.5;
        for (const q of this.enemies)
          if (q !== e && !q.dead && dist(q, e) < CELL * 2.1)
            q.hp = Math.min(q.maxHp, q.hp + q.maxHp * 0.035);
        this.emit("heal", { x: e.x, y: e.y, r: CELL * 2.1 });
      }
      const slow = e.slowUntil > this.time ? e.slow : 1;
      e.progress += e.speed * slow * dt;
      const path = MAPS[this.map].paths[e.lane];
      if (e.progress >= path.total) {
        e.dead = true;
        e.escaped = true;
        this.leaks++;
        this.waveResolved++;
        this.baseHp = Math.max(0, this.baseHp - ENEMIES[e.kind].leak);
        this.emit("leak", { damage: ENEMIES[e.kind].leak });
        return;
      }
      const p = position(MAPS[this.map], e.lane, e.progress);
      e.x = p.x;
      e.y = p.y;
      const delta = Math.atan2(
        Math.sin(p.angle - e.angle),
        Math.cos(p.angle - e.angle),
      );
      e.angle += delta * (1 - Math.exp(-10 * dt));
    }
    finishWave() {
      const bonus = 85 + this.wave * 9;
      for (const p of this.players) this.addCash(bonus, p.id);
      let income = 0;
      for (const t of this.towers)
        if (t.kind === "farm") {
          const amount = 55 * Math.pow(1.75, t.level - 1);
          this.addCash(Math.round(amount), t.owner);
          income += Math.round(amount);
          this.emit("cash", { x: t.x, y: t.y, value: Math.round(amount) });
        }
      const coins =
        12 + Math.floor(this.wave / 3) + (this.wave % 5 === 0 ? 25 : 0);
      this.coinsEarned += coins;
      this.emit("clear", { wave: this.wave, coins, income, bonus });
      this.phase = this.wave >= 20 && !this.endless ? "won" : "build";
      this.prepUntil = this.time + 18;
      this.shots = [];
      this.fields = [];
      if (this.wave % 5 === 0)
        this.baseHp = Math.min(this.baseMax, this.baseHp + 8);
    }
    continueEndless() {
      if (this.phase !== "won") return false;
      this.endless = true;
      this.phase = "build";
      return true;
    }
    step(dt = DT) {
      dt = clamp(dt, 0, 0.05);
      if (["over", "won"].includes(this.phase)) return;
      this.time += dt;
      for (const p of this.players) {
        p.px = p.x;
        p.py = p.y;
        p.x += ((p.c + 0.5) * CELL - p.x) * (1 - Math.exp(-22 * dt));
        p.y += ((p.r + 0.5) * CELL - p.y) * (1 - Math.exp(-22 * dt));
      }
      if (this.phase === "build") {
        if (
          this.auto &&
          this.wave > 0 &&
          this.time >= this.prepUntil &&
          this.canStart()
        )
          this.startWave();
        return;
      }
      this.elapsed += dt;
      if (
        this.queue.length &&
        this.time >= this.nextSpawn &&
        this.enemies.length < 100
      ) {
        const kind = this.queue.shift(),
          lane = (this.serial + this.wave) % MAPS[this.map].paths.length;
        this.spawn(kind, lane);
        this.nextSpawn =
          this.time +
          (kind === "boss" ? 1.8 : Math.max(0.28, 0.86 - this.wave * 0.022));
      }
      for (const e of [...this.enemies]) if (!e.dead) this.updateEnemy(e, dt);
      for (const t of this.towers)
        if (
          !["farm", "beacon"].includes(t.kind) &&
          t.stunUntil <= this.time &&
          t.fireAt <= this.time &&
          this.shots.length < 650
        )
          this.fire(t);
      for (const s of this.shots) {
        if (s.target && !["cannon", "mortar"].includes(s.kind)) {
          const target = this.enemies.find((e) => e.id === s.target && !e.dead);
          if (target) {
            s.toX = target.x;
            s.toY = target.y;
          }
        }
        if (s.at <= this.time) {
          if (s.kind === "cannon" || s.kind === "mortar")
            this.blast(s.toX, s.toY, s.splash, s.damage, s.owner, s.air);
          else {
            const target = this.enemies.find(
              (e) => e.id === s.target && !e.dead,
            );
            if (target) {
              this.hit(target, s.damage, s.owner);
              if (s.kind === "freezer") {
                this.slowEnemy(target, s.slow, 1.8);
                this.emit("ice", { x: target.x, y: target.y });
              }
            }
          }
          s.done = true;
        }
      }
      this.shots = this.shots.filter((s) => !s.done);
      for (const field of this.fields)
        for (const e of this.enemies)
          if (!e.dead && !e.air && dist(e, field) < field.r)
            this.hit(e, field.damage * dt, field.owner);
      this.fields = this.fields.filter((f) => f.until > this.time).slice(-20);
      this.enemies = this.enemies.filter((e) => !e.dead);
      if (this.baseHp <= 0) {
        this.phase = "over";
        this.emit("over");
        return;
      }
      if (!this.queue.length && !this.enemies.length) this.finishWave();
    }
    serialize() {
      const data = {};
      for (const key of Object.keys(this))
        if (key !== "events") data[key] = this[key];
      return { version: 3, data };
    }
    static restore(save) {
      const d = save?.version === 3 && save.data;
      if (
        !d ||
        !Number.isInteger(d.map) ||
        d.map < 0 ||
        d.map >= MAPS.length ||
        !["build", "playing", "won", "over"].includes(d.phase) ||
        !Array.isArray(d.players) ||
        ![1, 2].includes(d.players.length) ||
        !Array.isArray(d.towers) ||
        d.towers.length > 36 ||
        !d.towers.every(
          (t) =>
            DEF[t.kind] &&
            Number.isFinite(t.x) &&
            Number.isFinite(t.y) &&
            t.level >= 1 &&
            t.level <= 4,
        ) ||
        !Array.isArray(d.enemies) ||
        d.enemies.length > 125 ||
        !Array.isArray(d.shots) ||
        d.shots.length > 700 ||
        !Array.isArray(d.fields) ||
        !Array.isArray(d.queue) ||
        !Number.isFinite(d.time) ||
        !Number.isFinite(d.cash) ||
        !Number.isSafeInteger(d.wave) ||
        !d.players.every(
          (p) =>
            p &&
            Number.isFinite(p.cash) &&
            Number.isFinite(p.c) &&
            Number.isFinite(p.r) &&
            Array.isArray(p.loadout) &&
            p.loadout.length === 5 &&
            p.loadout.every((k) => DEF[k]),
        )
      )
        return null;
      const g = new Game({ count: d.players.length, map: d.map });
      for (const key of Object.keys(g))
        if (key !== "events" && Object.hasOwn(d, key)) g[key] = d[key];
      g.events = [];
      return g;
    }
  }
  const api = {
    CELL,
    DT,
    MAPS,
    TOWERS,
    DEF,
    STARTERS,
    ENEMIES,
    Game,
    clamp,
    dist,
    water,
    position,
    wavePlan,
    freshProfile,
  };
  root.GridDefense = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
