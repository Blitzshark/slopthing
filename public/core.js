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
  function water(m, c, r) {
    return (
      !m.roads.has(c + "," + r) &&
      m.water.some(
        (w) =>
          c >= w.c &&
          c < w.c + w.w &&
          r >= w.r &&
          r < w.r + w.h &&
          (!m.key ||
            Math.pow((c + 0.5 - w.c - w.w / 2) / (w.w / 2), 2) +
              Math.pow((r + 0.5 - w.r - w.h / 2) / (w.h / 2), 2) <
              1),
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
  function generateMap(index, seed) {
    const random = rng((seed + index * 91193) >>> 0),
      pick = (a, b) => a + Math.floor(random() * (b - a + 1));
    const cols = 40 + index * 6,
      rows = 28 + index * 4,
      a = pick(6, 9),
      b = pick(16, 20) + index * 2,
      c = cols - pick(7, 10),
      top = pick(3, 6),
      bottom = rows - pick(4, 7),
      mid = Math.floor(rows / 2) + pick(-2, 2),
      shape = pick(0, 3),
      flip = random() < 0.5;
    let points;
    if (shape === 0)
      points = [
        [0, top],
        [a, top],
        [a, bottom],
        [b, bottom],
        [b, top],
        [c, top],
        [c, bottom],
        [cols - 1, bottom],
      ];
    if (shape === 1)
      points = [
        [0, mid],
        [a, mid],
        [a, top],
        [b, top],
        [b, bottom],
        [a, bottom],
        [a, mid],
        [c, mid],
        [c, bottom],
        [cols - 1, bottom],
      ];
    if (shape === 2)
      points = [
        [0, top],
        [a, top],
        [a, bottom],
        [b, bottom],
        [b, mid],
        [a, mid],
        [a, top],
        [c, top],
        [c, bottom],
        [b, bottom],
        [b, mid],
        [cols - 1, mid],
      ];
    if (shape === 3)
      points = [
        [0, bottom],
        [a, bottom],
        [a, top],
        [c, top],
        [c, bottom],
        [b, bottom],
        [b, mid],
        [a, mid],
        [a, top],
        [c, top],
        [c, mid],
        [cols - 1, mid],
      ];
    let ways = [points];
    if (index > 0)
      ways.push([
        [0, shape === 0 ? bottom : rows - 1 - top],
        [a, shape === 0 ? bottom : rows - 1 - top],
        [a, points[1][1]],
        ...points.slice(2),
      ]);
    if (flip)
      ways = ways.map((path) => path.map(([x, y]) => [x, rows - 1 - y]));
    const lakes = Array.from({ length: 4 + index }, () => ({
      c: pick(2, cols - 7),
      r: pick(2, rows - 7),
      w: pick(2, 4),
      h: pick(2, 4),
    }));
    const m = map(
      ["PINE RIDGE", "SPLIT QUARRY", "FROST FRONTIER"][index],
      cols,
      rows,
      ["grass", "quarry", "snow"][index],
      ways,
      lakes,
      { c: 4, r: Math.floor(rows / 2) },
    );
    m.seed = seed >>> 0;
    m.shape = ["SWITCHBACK", "LOOP", "CROSSROADS", "DOUBLE LOOP"][shape];
    m.key = index + "-" + (seed >>> 0);
    return m;
  }
  const MAPS = [
    { name: "Pine Ridge", cols: 40, rows: 28, theme: "grass" },
    { name: "Split Quarry", cols: 46, rows: 32, theme: "quarry" },
    { name: "Frost Frontier", cols: 52, rows: 36, theme: "snow" },
  ];
  const TOWERS = [
    {
      id: "scout",
      name: "Scout",
      role: "Light infantry",
      price: 200,
      unlock: 0,
      color: "#6ca8dc",
      desc: "A low-cost pistol unit. Upgrades improve aim, equipment and fire rate. The final stage carries two pistols and calls in rifle troops.",
      passive: "Reinforcements",
      passiveText:
        "At Double Tap, deploy one rifle troop every 10 seconds during a wave. Troops enter at the base and march backward along the nearest route. They shoot at medium range and survive three contact hits.",
      stages: [
        {
          name: "Scout",
          cost: 0,
          damage: 2,
          rate: 0.95,
          range: 3.1,
          burst: 1,
          pierce: 0,
          gear: "Blue uniform · service pistol",
          note: "Inexpensive early defense.",
        },
        {
          name: "Improved Precision",
          cost: 75,
          damage: 2,
          rate: 0.8,
          range: 3.6,
          burst: 1,
          pierce: 0,
          gear: "Sunglasses · improved sights",
          note: "Longer range and steadier fire.",
        },
        {
          name: "Target Practice",
          cost: 180,
          damage: 4,
          rate: 0.7,
          range: 3.6,
          burst: 1,
          pierce: 0.15,
          gear: "Patrol cap · tactical vest",
          note: "Double damage and light armor penetration.",
        },
        {
          name: "Precise Aiming",
          cost: 475,
          damage: 7,
          rate: 0.56,
          range: 4.1,
          burst: 1,
          pierce: 0.3,
          gear: "Headset · reinforced vest · laser sight",
          note: "Heavier rounds and improved target acquisition.",
        },
        {
          name: "Double Tap",
          cost: 1400,
          damage: 9,
          rate: 0.42,
          range: 4.5,
          burst: 2,
          pierce: 0.4,
          gear: "Dual pistols · radio pack · command beret",
          note: "Fires two shots per attack. Calls a troop every 10 seconds.",
        },
      ],
    },
    {
      id: "sniper",
      name: "Sniper",
      role: "Long-range marksman",
      price: 350,
      unlock: 500,
      color: "#9dbd85",
      desc: "A slow-firing rifle unit with long sightlines. Its high-damage rounds penetrate armor. Later stages add a ghillie cape, heavier rifle and advanced optics.",
      passive: null,
      passiveText:
        "No active ability. Upgrades improve the rifle, optics and armor penetration.",
      stages: [
        {
          name: "Sniper",
          cost: 0,
          damage: 14,
          rate: 3.3,
          range: 6,
          burst: 1,
          pierce: 0.45,
          gear: "Olive fatigues · bolt-action rifle",
          note: "Long-range single-target fire.",
        },
        {
          name: "Improved Handling",
          cost: 120,
          damage: 20,
          rate: 3,
          range: 6.6,
          burst: 1,
          pierce: 0.55,
          gear: "Telescopic sight · rifle sling",
          note: "Faster handling, higher damage and longer range.",
        },
        {
          name: "Enhanced Vision",
          cost: 300,
          damage: 32,
          rate: 2.6,
          range: 7.3,
          burst: 1,
          pierce: 0.7,
          gear: "Ghillie cape · hood · upgraded scope",
          note: "Better coverage and stronger armor penetration.",
        },
        {
          name: "Advanced Training",
          cost: 850,
          damage: 65,
          rate: 2.25,
          range: 8,
          burst: 1,
          pierce: 0.85,
          gear: "Rangefinder · reinforced rifle · bipod",
          note: "Heavy precision rounds with over twice the damage.",
        },
        {
          name: "Marksman",
          cost: 2100,
          damage: 125,
          rate: 1.75,
          range: 9,
          burst: 1,
          pierce: 1,
          gear: "Suppressed heavy rifle · thermal optic · full ghillie suit",
          note: "Maximum coverage. Fully ignores enemy armor.",
        },
      ],
    },
  ];
  const DEF = Object.fromEntries(TOWERS.map((t) => [t.id, t]));
  const MODES = {
    defense: {
      name: "Defense",
      waves: 20,
      hp: 1,
      speed: 1,
      income: 1,
      spawn: 1,
    },
    rush: {
      name: "Rush",
      waves: 15,
      hp: 0.85,
      speed: 1.2,
      income: 1.25,
      spawn: 0.6,
    },
    siege: {
      name: "Boss Siege",
      waves: 12,
      hp: 1.05,
      speed: 0.95,
      income: 1.4,
      spawn: 0.9,
    },
    endurance: {
      name: "Endurance",
      waves: Infinity,
      hp: 1,
      speed: 1,
      income: 1.1,
      spawn: 1,
    },
  };
  const ENEMIES = {
    walker: {
      name: "Walker",
      hp: 1,
      speed: 1,
      armor: 0,
      leak: 1,
      reward: 12,
      color: "#af7972",
    },
    runner: {
      name: "Runner",
      hp: 0.65,
      speed: 1.7,
      armor: 0,
      leak: 1,
      reward: 13,
      color: "#d3a374",
    },
    armored: {
      name: "Armored",
      hp: 2.7,
      speed: 0.7,
      armor: 0.45,
      leak: 3,
      reward: 25,
      color: "#8699a4",
    },
    medic: {
      name: "Field Medic",
      hp: 1.8,
      speed: 0.9,
      armor: 0.1,
      leak: 2,
      reward: 25,
      color: "#9bb898",
    },
    sapper: {
      name: "Sapper",
      hp: 2.2,
      speed: 0.9,
      armor: 0.2,
      leak: 3,
      reward: 28,
      color: "#c49e73",
    },
    miniboss: {
      name: "Bulwark",
      hp: 12,
      speed: 0.65,
      armor: 0.3,
      leak: 12,
      reward: 140,
      color: "#aa8974",
    },
    boss: {
      name: "Colossus",
      hp: 1,
      speed: 0.5,
      armor: 0.25,
      leak: 150,
      reward: 800,
      color: "#ce8d67",
    },
  };
  const EVENTS = {
    haste: {
      name: "Rapid advance",
      detail: "Enemies move 25% faster.",
      speed: 1.25,
      hp: 1,
      armor: 0,
      range: 1,
    },
    armor: {
      name: "Armored convoy",
      detail: "Reinforced enemies have more health and armor.",
      speed: 1,
      hp: 1.2,
      armor: 0.15,
      range: 1,
    },
    fog: {
      name: "Low visibility",
      detail: "Tower range is reduced by 15% for this wave.",
      speed: 1,
      hp: 1,
      armor: 0,
      range: 0.85,
    },
    storm: {
      name: "Electrical storm",
      detail: "Marked ground will discharge and temporarily disrupt towers.",
      speed: 1,
      hp: 1,
      armor: 0,
      range: 1,
    },
  };
  function wavePlan(wave, count = 2, seed = 1, mode = "defense") {
    const random = rng(seed + wave * 73519),
      n = Math.min(52, 7 + Math.floor(wave * 1.4) + (count - 1) * 3),
      units = [];
    for (let i = 0; i < n; i++) {
      const p = random();
      units.push(
        wave >= 8 && p > 0.88
          ? "sapper"
          : wave >= 6 && p > 0.77
            ? "medic"
            : wave >= 3 && p > 0.58
              ? "armored"
              : wave >= 2 && p < 0.27
                ? "runner"
                : "walker",
      );
    }
    if (wave % 5 === 0 || (mode === "siege" && wave % 2 === 0))
      units.push("miniboss");
    if (wave === MODES[mode].waves || (mode === "endurance" && wave % 20 === 0))
      units.push("boss");
    return units;
  }
  function waveEvent(wave, seed) {
    return wave >= 4 && wave % 3 !== 0
      ? Object.keys(EVENTS)[Math.floor(rng(seed + wave * 191)() * 4)]
      : null;
  }
  function freshProfile() {
    return {
      coins: 0,
      unlimitedCoins: true,
      unlocked: ["scout"],
      loadout: ["scout", null, null, null, null],
    };
  }
  function stats(kind, level = 0) {
    return {
      ...DEF[kind].stages[clamp(level, 0, 4)],
      range: DEF[kind].stages[clamp(level, 0, 4)].range * CELL,
    };
  }
  function fixedView(width, height, arena) {
    const side = width >= 1100 ? 230 : width >= 850 ? 190 : 145,
      rect = {
        x: side + 16,
        y: 112,
        w: Math.max(220, width - side * 2 - 32),
        h: Math.max(180, height - 260),
      };
    const scale = Math.min(rect.w / arena.w, rect.h / arena.h);
    return {
      ...rect,
      scale,
      ox: rect.x + (rect.w - arena.w * scale) / 2,
      oy: rect.y + (rect.h - arena.h * scale) / 2,
    };
  }
  class Game {
    constructor({
      count = 2,
      map = 0,
      shared = true,
      difficulty = "standard",
      mode = "defense",
      auto = false,
      seed = Date.now(),
      loadouts = [["scout"], ["scout"]],
    } = {}) {
      this.version = 5;
      this.count = count === 1 ? 1 : 2;
      this.map = clamp(map | 0, 0, 2);
      this.shared = !!shared;
      this.difficulty = ["relaxed", "standard", "veteran"].includes(difficulty)
        ? difficulty
        : "standard";
      this.mode = MODES[mode] ? mode : "defense";
      this.auto = auto;
      this.seed = seed >>> 0;
      this.runId = this.seed + "-" + Math.random().toString(36).slice(2);
      this.time = 0;
      this.elapsed = 0;
      this.wave = 0;
      this.phase = "build";
      this.baseMax =
        difficulty === "relaxed" ? 200 : difficulty === "veteran" ? 110 : 150;
      this.baseHp = this.baseMax;
      this.cash = this.count * 600;
      this.serial = 0;
      this.kills = 0;
      this.event = null;
      this.routeUntil = 1e9;
      this.environment = 0;
      this.nextHazard = 0;
      this.prepUntil = 0;
      this.endless = false;
      this.nextSpawn = 0;
      this.towers = [];
      this.enemies = [];
      this.troops = [];
      this.shots = [];
      this.hazards = [];
      this.queue = [];
      this.events = [];
      this.rifts = [];
      this.waveTotal = 0;
      this.waveResolved = 0;
      this.coinsEarned = 0;
      const m = this.arena;
      this.players = Array.from({ length: this.count }, (_, id) => {
        let c = 4 + id * 3,
          r = Math.floor(m.rows / 2) + id;
        if (m.roads.has(c + "," + r) || water(m, c, r)) {
          let done = false;
          for (let rad = 1; rad < m.cols + m.rows && !done; rad++)
            for (let dy = -rad; dy <= rad && !done; dy++)
              for (const dx of [-rad + Math.abs(dy), rad - Math.abs(dy)]) {
                const x = c + dx,
                  y = r + dy;
                if (
                  x >= 0 &&
                  x < m.cols &&
                  y >= 0 &&
                  y < m.rows &&
                  !m.roads.has(x + "," + y) &&
                  !water(m, x, y)
                ) {
                  c = x;
                  r = y;
                  done = true;
                  break;
                }
              }
        }
        const loadout = Array(5).fill(null);
        for (let i = 0; i < 5; i++) {
          const k = loadouts[id]?.[i];
          if (DEF[k] && !loadout.includes(k)) loadout[i] = k;
        }
        if (!loadout.some(Boolean)) loadout[0] = "scout";
        return {
          id,
          c,
          r,
          x: (c + 0.5) * CELL,
          y: (r + 0.5) * CELL,
          px: (c + 0.5) * CELL,
          py: (r + 0.5) * CELL,
          cash: 600,
          slot: loadout.findIndex(Boolean),
          loadout,
          kills: 0,
          damage: 0,
          color: id ? "#e6b96c" : "#83bddd",
        };
      });
    }
    get arena() {
      if (!this._arena) this._arena = generateMap(this.map, this.seed);
      return this._arena;
    }
    emit(type, data = {}) {
      this.events.push({ type, id: ++this.serial, t: this.time, ...data });
      if (this.events.length > 150) this.events.shift();
    }
    balance(id) {
      return this.shared ? this.cash : this.players[id]?.cash || 0;
    }
    addCash(amount, id = 0, split = false) {
      if (this.shared) this.cash += amount;
      else if (split)
        this.players.forEach((p) => (p.cash += amount / this.count));
      else if (this.players[id]) this.players[id].cash += amount;
    }
    spend(id, cost) {
      if (this.balance(id) < cost) return false;
      if (this.shared) this.cash -= cost;
      else this.players[id].cash -= cost;
      return true;
    }
    select(id, slot) {
      const p = this.players[id];
      if (
        !p ||
        !Number.isInteger(slot) ||
        slot < 0 ||
        slot > 4 ||
        !p.loadout[slot]
      )
        return false;
      p.slot = slot;
      return true;
    }
    setCursor(id, c, r) {
      const p = this.players[id];
      if (!p || !Number.isInteger(c) || !Number.isInteger(r)) return false;
      p.c = clamp(c, 0, this.arena.cols - 1);
      p.r = clamp(r, 0, this.arena.rows - 1);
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
        kind = p?.loadout[p.slot],
        d = DEF[kind],
        m = this.arena;
      if (!d) return { ok: false, reason: "Equip a tower first." };
      if (!["build", "playing"].includes(this.phase))
        return { ok: false, reason: "Defense ended." };
      if (c < 0 || r < 0 || c >= m.cols || r >= m.rows)
        return { ok: false, reason: "Outside the battlefield." };
      if (m.roads.has(c + "," + r))
        return { ok: false, reason: "Enemy route. Build beside it." };
      if (water(m, c, r))
        return { ok: false, reason: "Towers require solid ground." };
      if (this.towerAt(c, r))
        return { ok: false, reason: "This tile is occupied." };
      if (
        this.hazards.some(
          (h) =>
            h.c === c && h.r === r && h.until > this.time && h.at <= this.time,
        )
      )
        return { ok: false, reason: "Wait for the discharge to clear." };
      if (this.towers.filter((t) => t.owner === id).length >= 18)
        return { ok: false, reason: "18 towers per player." };
      if (this.balance(id) < d.price)
        return {
          ok: false,
          reason: "Need $" + Math.ceil(d.price - this.balance(id)) + " more.",
        };
      return { ok: true, kind, price: d.price };
    }
    place(id) {
      const p = this.players[id],
        v = this.placement(id);
      if (!v.ok) return v;
      if (!this.spend(id, v.price)) return { ok: false };
      const t = {
        id: "t" + ++this.serial,
        kind: v.kind,
        owner: id,
        c: p.c,
        r: p.r,
        x: (p.c + 0.5) * CELL,
        y: (p.r + 0.5) * CELL,
        level: 0,
        spent: v.price,
        angle: 0,
        fireAt: this.time + 0.1,
        stunUntil: 0,
        nextTroop: this.time + 10,
        priority: "first",
        recoil: 0,
      };
      this.towers.push(t);
      this.emit("build", { x: t.x, y: t.y, owner: id });
      return { ok: true, tower: t };
    }
    canControl(id, t) {
      return !!t && (t.owner === id || this.shared);
    }
    stats(t) {
      const s = stats(t.kind, t.level),
        event = this.phase === "playing" && EVENTS[this.event];
      if (event) s.range *= event.range;
      if (this.environment >= 3) s.rate *= 1.12;
      return s;
    }
    upgradeCost(t) {
      return t.level >= 4 ? 0 : DEF[t.kind].stages[t.level + 1].cost;
    }
    upgrade(id, t = this.towerAt(this.players[id]?.c, this.players[id]?.r)) {
      if (!["build", "playing"].includes(this.phase) || !this.canControl(id, t))
        return {
          ok: false,
          reason: "Only your towers can be upgraded with separate wallets.",
        };
      if (t.level >= 4) return { ok: false, reason: "Fully upgraded." };
      const cost = this.upgradeCost(t);
      if (!this.spend(id, cost))
        return {
          ok: false,
          reason: "Need $" + Math.ceil(cost - this.balance(id)) + " more.",
        };
      t.level++;
      t.spent += cost;
      if (t.kind === "scout" && t.level === 4) t.nextTroop = this.time + 10;
      this.emit("upgrade", {
        x: t.x,
        y: t.y,
        kind: t.kind,
        level: t.level,
        owner: t.owner,
      });
      return { ok: true };
    }
    sell(id, t = this.towerAt(this.players[id]?.c, this.players[id]?.r)) {
      if (!t || t.owner !== id || !["build", "playing"].includes(this.phase))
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
      const a = ["first", "strong", "last", "fast"];
      t.priority = a[(a.indexOf(t.priority) + 1) % 4];
      return true;
    }
    targets(t, s = this.stats(t)) {
      return this.enemies
        .filter((e) => !e.dead && dist(e, t) <= s.range)
        .sort((a, b) =>
          t.priority === "strong"
            ? b.hp - a.hp
            : t.priority === "fast"
              ? b.speed - a.speed
              : (t.priority === "last" ? -1 : 1) *
                (this.arena.paths[a.lane].total -
                  a.progress -
                  (this.arena.paths[b.lane].total - b.progress)),
        );
    }
    cycleTower(id) {
      const list = this.towers.filter((t) => t.owner === id);
      if (!list.length) return false;
      const p = this.players[id],
        at = list.indexOf(this.towerAt(p.c, p.r)),
        next = list[(at + 1) % list.length];
      return this.setCursor(id, next.c, next.r);
    }
    canStart() {
      return this.phase === "build" && this.towers.length > 0;
    }
    startWave() {
      if (!this.canStart()) return false;
      this.wave++;
      this.phase = "playing";
      this.queue = wavePlan(this.wave, this.count, this.seed, this.mode);
      this.waveTotal = this.queue.length;
      this.waveResolved = 0;
      this.event = waveEvent(this.wave, this.seed);
      this.routeUntil = this.time + 9;
      this.nextSpawn = this.time + 3;
      this.nextHazard = this.time + 7;
      for (const t of this.towers)
        if (t.kind === "scout" && t.level === 4) t.nextTroop = this.time + 10;
      this.emit("wave", { wave: this.wave, event: this.event });
      return true;
    }
    spawn(kind, lane = 0, progress = 0, reward = true) {
      if (this.enemies.length >= 120 || !ENEMIES[kind]) return null;
      const d = ENEMIES[kind],
        p = position(this.arena, lane, progress),
        event = EVENTS[this.event],
        boss = kind === "boss",
        factor =
          this.difficulty === "relaxed"
            ? 0.78
            : this.difficulty === "veteran"
              ? 1.22
              : 1,
        base = (4 + this.wave * 1.2) * Math.pow(1.11, this.wave - 1),
        hp =
          (boss
            ? 18000 * Math.pow(1.13, Math.max(0, this.wave - 20))
            : base * d.hp) *
          (this.count === 2 ? 1.4 : 1) *
          factor *
          MODES[this.mode].hp *
          (event?.hp || 1);
      const e = {
        id: "e" + ++this.serial,
        kind,
        lane,
        progress,
        x: p.x,
        y: p.y,
        px: p.x,
        py: p.y,
        angle: p.angle,
        hp,
        maxHp: hp,
        armor: Math.min(0.7, d.armor + (event?.armor || 0)),
        shield: kind === "miniboss" ? hp * 0.25 : 0,
        maxShield: kind === "miniboss" ? hp * 0.25 : 0,
        speed:
          (68 + this.wave * 0.7) *
          d.speed *
          MODES[this.mode].speed *
          (event?.speed || 1),
        phase: 1,
        dead: false,
        hitAt: -10,
        reward: reward ? d.reward : 0,
        skillAt: this.time + 8,
        contacts: {},
      };
      if (boss) {
        e.name = ["Furnace Colossus", "Quarry Titan", "Frost Sovereign"][
          this.map
        ];
        this.emit("bossarrival", { name: e.name });
      }
      this.enemies.push(e);
      return e;
    }
    hit(e, damage, owner, pierce = 0) {
      if (!e || e.dead || damage <= 0) return;
      let amount = damage * (1 - e.armor * (1 - pierce)),
        absorbed = Math.min(e.shield, amount);
      e.shield -= absorbed;
      amount -= absorbed;
      e.hp -= amount;
      e.hitAt = this.time;
      if (this.players[owner]) this.players[owner].damage += amount + absorbed;
      if (e.hp <= 0) {
        e.dead = true;
        if (e.kind === "boss") this.rifts = [];
        this.kills++;
        this.waveResolved++;
        if (this.players[owner]) this.players[owner].kills++;
        this.addCash(e.reward, owner, true);
        this.emit("destroy", { x: e.x, y: e.y, kind: e.kind });
      }
    }
    shoot(source, e, damage, rate, pierce = 0, delay = 0) {
      if (this.shots.length >= 500) return;
      source.angle = Math.atan2(e.y - source.y, e.x - source.x);
      source.fireAt = this.time + rate;
      source.recoil = this.time;
      this.shots.push({
        id: ++this.serial,
        owner: source.owner,
        fromX: source.x,
        fromY: source.y,
        toX: e.x,
        toY: e.y,
        target: e.id,
        damage,
        pierce,
        kind: source.kind || "troop",
        born: this.time + delay,
        at: this.time + delay + 0.09 + dist(source, e) / 2100,
      });
      this.emit("shot", {
        x: source.x,
        y: source.y,
        kind: source.kind || "troop",
        angle: source.angle,
      });
    }
    deployTroop(t) {
      // Keep the ten-second deployment cadence even in long late-game waves.
      // Retire the oldest unit only when the shared rendering/simulation pool is full.
      if (this.troops.length >= 96) this.troops.shift();
      let lane = 0,
        best = Infinity;
      this.arena.paths.forEach((path, i) => {
        const d = Math.min(
          ...path.cells.map((q) =>
            Math.hypot((q.c + 0.5) * CELL - t.x, (q.r + 0.5) * CELL - t.y),
          ),
        );
        if (d < best) {
          best = d;
          lane = i;
        }
      });
      const progress = this.arena.paths[lane].total,
        p = position(this.arena, lane, progress),
        u = {
          id: "u" + ++this.serial,
          source: t.id,
          owner: t.owner,
          lane,
          progress,
          x: p.x,
          y: p.y,
          px: p.x,
          py: p.y,
          angle: p.angle + Math.PI,
          hp: 3,
          maxHp: 3,
          fireAt: this.time + 0.1,
          hitAt: -10,
          speed: 48,
          kind: "troop",
          contacts: {},
        };
      this.troops.push(u);
      this.emit("troop", { x: u.x, y: u.y, owner: u.owner });
      return u;
    }
    warnHazard(c, r) {
      if (c < 0 || r < 0 || c >= this.arena.cols || r >= this.arena.rows)
        return;
      this.hazards.push({
        c,
        r,
        x: (c + 0.5) * CELL,
        y: (r + 0.5) * CELL,
        at: this.time + 1.8,
        until: this.time + 4.3,
        fired: false,
      });
      if (this.hazards.length > 28) this.hazards.shift();
    }
    transform(e, stage) {
      e.phase = stage;
      this.environment = stage;
      e.speed *= 1.12;
      this.routeUntil = this.time + 8;
      const random = rng(this.seed + stage * 777);
      for (let i = 0; i < 8; i++)
        this.warnHazard(
          Math.floor(random() * this.arena.cols),
          Math.floor(random() * this.arena.rows),
        );
      if (stage === 3)
        this.rifts = this.arena.paths.map((p, lane) => ({
          lane,
          progress: p.total * 0.48,
          ...position(this.arena, lane, p.total * 0.48),
          next: this.time + 4,
        }));
      this.emit("transform", {
        name: e.name,
        phase: stage,
        theme: this.arena.theme,
      });
    }
    updateEnemy(e, dt) {
      e.px = e.x;
      e.py = e.y;
      if (e.kind === "boss") {
        if (e.phase < 2 && e.hp < e.maxHp * 0.7) this.transform(e, 2);
        if (e.phase < 3 && e.hp < e.maxHp * 0.35) this.transform(e, 3);
      }
      if (e.kind === "medic" && e.skillAt <= this.time) {
        for (const q of this.enemies)
          if (!q.dead && q !== e && dist(q, e) < CELL * 2)
            q.hp = Math.min(q.maxHp, q.hp + q.maxHp * 0.025);
        e.skillAt = this.time + 3;
        this.emit("heal", { x: e.x, y: e.y, r: CELL * 2 });
      }
      if (
        ["sapper", "miniboss", "boss"].includes(e.kind) &&
        e.skillAt <= this.time
      ) {
        const list = this.towers
          .filter((t) => dist(t, e) < CELL * (e.kind === "boss" ? 6 : 3))
          .sort((a, b) => dist(a, e) - dist(b, e))
          .slice(0, e.kind === "boss" ? 3 : 1);
        for (const t of list) this.warnHazard(t.c, t.r);
        e.skillAt = this.time + (e.kind === "boss" ? 6 : 9);
      }
      e.progress += e.speed * dt;
      if (e.progress >= this.arena.paths[e.lane].total) {
        e.dead = true;
        this.baseHp = Math.max(0, this.baseHp - ENEMIES[e.kind].leak);
        this.waveResolved++;
        this.emit("leak", { damage: ENEMIES[e.kind].leak });
        return;
      }
      Object.assign(e, position(this.arena, e.lane, e.progress));
    }
    finishWave() {
      const amount = Math.round(
        (95 + this.wave * 11) * MODES[this.mode].income,
      );
      for (const p of this.players) this.addCash(amount, p.id);
      this.coinsEarned += 25;
      this.emit("clear", { wave: this.wave, bonus: amount });
      this.phase =
        this.wave >= MODES[this.mode].waves && !this.endless ? "won" : "build";
      this.prepUntil = this.time + (this.mode === "rush" ? 10 : 18);
      this.shots = [];
      this.hazards = [];
      this.event = null;
      if (this.wave % 5 === 0)
        this.baseHp = Math.min(this.baseMax, this.baseHp + 10);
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
        this.nextSpawn <= this.time &&
        this.enemies.length < 100
      ) {
        this.spawn(
          this.queue.shift(),
          (this.serial + this.wave) % this.arena.paths.length,
        );
        this.nextSpawn =
          this.time +
          Math.max(0.3, 0.92 - this.wave * 0.02) * MODES[this.mode].spawn;
      }
      if (
        (this.event === "storm" || this.environment >= 2) &&
        this.nextHazard <= this.time
      ) {
        const random = rng(this.seed + Math.floor(this.time) * 71);
        for (let i = 0; i < (this.environment >= 3 ? 5 : 2); i++)
          this.warnHazard(
            Math.floor(random() * this.arena.cols),
            Math.floor(random() * this.arena.rows),
          );
        this.nextHazard = this.time + 7;
      }
      for (const rift of this.rifts)
        if (
          this.environment >= 3 &&
          rift.next <= this.time &&
          this.enemies.length < 90
        ) {
          this.spawn("runner", rift.lane, rift.progress, false);
          this.waveTotal++;
          rift.next = this.time + 6;
        }
      for (const e of this.enemies) if (!e.dead) this.updateEnemy(e, dt);
      for (const t of this.towers) {
        if (t.stunUntil > this.time) continue;
        if (t.kind === "scout" && t.level === 4 && t.nextTroop <= this.time) {
          this.deployTroop(t);
          t.nextTroop = this.time + 10;
        }
        if (t.fireAt <= this.time) {
          const s = this.stats(t),
            target = this.targets(t, s)[0];
          if (target)
            for (let i = 0; i < s.burst; i++)
              this.shoot(t, target, s.damage, s.rate, s.pierce, i * 0.085);
        }
      }
      for (const u of this.troops) {
        if (u.hp <= 0) continue;
        u.px = u.x;
        u.py = u.y;
        u.progress -= u.speed * dt;
        Object.assign(u, position(this.arena, u.lane, u.progress));
        u.angle += Math.PI;
        const target = this.enemies
          .filter((e) => !e.dead && dist(e, u) < CELL * 3.8)
          .sort((a, b) => dist(a, u) - dist(b, u))[0];
        if (target && u.fireAt <= this.time)
          this.shoot(u, target, 5, 0.65, 0.25);
        for (const e of this.enemies)
          if (
            !e.dead &&
            dist(e, u) < 22 &&
            (u.contacts[e.id] || 0) <= this.time
          ) {
            u.hp--;
            u.hitAt = this.time;
            u.contacts[e.id] = this.time + 0.85;
            this.emit("troophit", { x: u.x, y: u.y });
          }
        if (u.progress <= 0) u.hp = 0;
      }
      for (const s of this.shots) {
        const e = this.enemies.find((e) => e.id === s.target && !e.dead);
        if (e) {
          s.toX = e.x;
          s.toY = e.y;
        }
        if (s.at <= this.time) {
          if (e) this.hit(e, s.damage, s.owner, s.pierce);
          s.done = true;
        }
      }
      this.shots = this.shots.filter((s) => !s.done);
      this.troops = this.troops.filter((u) => u.hp > 0);
      this.enemies = this.enemies.filter((e) => !e.dead);
      for (const h of this.hazards)
        if (!h.fired && h.at <= this.time) {
          h.fired = true;
          for (const t of this.towers)
            if (Math.abs(t.c - h.c) <= 1 && Math.abs(t.r - h.r) <= 1)
              t.stunUntil = Math.max(t.stunUntil, this.time + 2.5);
          for (const u of this.troops)
            if (dist(u, h) < CELL * 1.2) {
              u.hp--;
              u.hitAt = this.time;
            }
          this.emit("discharge", { x: h.x, y: h.y, r: CELL * 1.5 });
        }
      this.hazards = this.hazards.filter((h) => h.until > this.time);
      this.troops = this.troops.filter((u) => u.hp > 0);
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
        if (key !== "events" && !key.startsWith("_")) data[key] = this[key];
      return { version: 5, data };
    }
    static restore(save) {
      const d = save?.version === 5 && save.data;
      if (
        !d ||
        ![1, 2].includes(d.count) ||
        !Number.isInteger(d.map) ||
        d.map < 0 ||
        d.map > 2 ||
        !MODES[d.mode] ||
        !["build", "playing", "won", "over"].includes(d.phase) ||
        !Number.isFinite(d.time) ||
        !Number.isFinite(d.seed) ||
        !Number.isFinite(d.cash) ||
        !Number.isInteger(d.wave) ||
        !Array.isArray(d.players) ||
        d.players.length !== d.count ||
        !Array.isArray(d.towers) ||
        d.towers.length > 36 ||
        !d.towers.every(
          (t) =>
            DEF[t.kind] &&
            Number.isInteger(t.level) &&
            t.level >= 0 &&
            t.level <= 4 &&
            Number.isFinite(t.x) &&
            Number.isFinite(t.y),
        ) ||
        !Array.isArray(d.enemies) ||
        d.enemies.length > 125 ||
        !Array.isArray(d.troops) ||
        d.troops.length > 96 ||
        !Array.isArray(d.shots) ||
        d.shots.length > 500 ||
        !d.players.every(
          (p) =>
            Number.isFinite(p.cash) &&
            Array.isArray(p.loadout) &&
            p.loadout.length === 5 &&
            p.loadout.every((k) => k === null || !!DEF[k]),
        )
      )
        return null;
      const g = new Game({
        count: d.count,
        map: d.map,
        seed: d.seed,
        mode: d.mode,
      });
      for (const key of Object.keys(g))
        if (!key.startsWith("_") && key !== "events" && Object.hasOwn(d, key))
          g[key] = d[key];
      g.events = [];
      return g;
    }
  }
  const api = {
    CELL,
    DT,
    MAPS,
    MODES,
    TOWERS,
    DEF,
    ENEMIES,
    EVENTS,
    Game,
    stats,
    generateMap,
    water,
    position,
    rng,
    clamp,
    dist,
    wavePlan,
    waveEvent,
    freshProfile,
    fixedView,
  };
  root.GridDefense = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
