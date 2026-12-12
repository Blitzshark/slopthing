(function (root) {
  "use strict";
  const C = 48;
  const cards = [
    ["crawler", 18, 1],
    ["runner", 25, 1],
    ["armored", 42, 1],
    ["shield", 48, 1],
    ["healer", 55, 1],
    ["splitter", 60, 2],
    ["stalker", 55, 2],
    ["air", 65, 2],
    ["sapper", 65, 2],
    ["bulldozer", 90, 2],
    ["husk", 70, 3],
    ["wardweaver", 85, 3],
    ["brood", 95, 3],
    ["nullifier", 95, 3],
    ["skimmer", 80, 3],
    ["bulwark", 120, 4],
    ["specter", 105, 4],
    ["cinderling", 50, 4],
    ["wisp", 75, 4],
    ["bastion", 125, 4],
  ];
  function install(Game, api) {
    const step = Game.prototype.step,
      canStart = Game.prototype.canStart,
      start = Game.prototype.startWave,
      finish = Game.prototype.finishWave,
      addCash = Game.prototype.addCash,
      control = Game.prototype.canControl;
    Game.prototype.canControl = function (id, t) {
      return this.mode === "enemy" && t?.aiControlled && !this._aiAction
        ? false
        : control.call(this, id, t);
    };
    Game.prototype.addCash = function (amount, ...args) {
      if (this.mode === "enemy" && !this._aiAction) {
        if (this.invasion) this.invasion.bank += Math.min(80, amount * 0.3);
        return 0;
      }
      return addCash.call(this, amount, ...args);
    };
    Game.prototype.canStart = function () {
      return this.mode === "enemy"
        ? this.phase === "build"
        : canStart.call(this);
    };
    Game.prototype.startWave = function () {
      if (this.mode !== "enemy") return start.call(this);
      if (this.phase !== "build") return false;
      this.initializeInvasion();
      this.phase = "playing";
      this.wave = 3;
      this.queue = ["crawler"];
      this.nextSpawn = 1e12;
      this.invasion.started = this.time;
      this.emit("wave", { wave: 1 });
      return true;
    };
    Game.prototype.finishWave = function () {
      if (this.mode === "enemy") return;
      return finish.call(this);
    };
    Game.prototype.step = function (dt) {
      if (this.mode !== "enemy") return step.call(this, dt);
      this.initializeInvasion();
      const q = this.invasion;
      // A sentinel prevents the normal wave scheduler from ending an empty assault.
      this.queue = ["crawler"];
      this.nextSpawn = 1e12;
      step.call(this, dt);
      if (this.baseHp <= 0) {
        this.phase = "won";
        q.reason = "The defense has been breached.";
        return;
      }
      if (this.phase !== "playing" || this.evolutionScene) return;
      q.tier = Math.min(4, 1 + Math.floor((this.time - q.started) / 30));
      this.wave = 3 + q.tier * 2;
      if (q.aiAt <= this.time) {
        this.invasionAI();
        q.aiAt = this.time + 7;
      }
      const pending = this.enemies.some((e) => !e.dead);
      if (!pending && this.players.every((p) => this.balance(p.id) < 18))
        q.emptySince ??= this.time;
      else q.emptySince = null;
      if (
        (q.emptySince !== null && this.time - q.emptySince > 2) ||
        this.time - q.started > 240
      ) {
        this.phase = "over";
        q.reason = pending
          ? "The defense held until time ran out."
          : "All deployment reserves are spent.";
      }
    };
    Object.assign(Game.prototype, {
      initializeInvasion() {
        if (this.invasion) return;
        this.randomized = false;
        this.auto = false;
        this.baseMax = this.baseHp =
          this.difficulty === "relaxed"
            ? 12
            : this.difficulty === "veteran"
              ? 24
              : 18;
        this.cash = this.count * 420;
        for (const p of this.players) {
          p.cash = 420;
        }
        this.invasion = {
          tier: 1,
          bank:
            this.difficulty === "relaxed"
              ? 1900
              : this.difficulty === "veteran"
                ? 3400
                : 2600,
          aiAt: 0,
          started: 0,
          emptySince: null,
          seed: (this.seed ^ 0x438ac) >>> 0,
          pages: [0, 0],
          slots: [0, 0],
          lanes: [0, 0],
          readyAt: [0, 0],
          deployed: [0, 0],
          reason: "",
          pool: [],
          buildSerial: 0,
        };
        const random = () => this.invasionRandom();
        const pool = api.TOWERS.filter(
          (d) =>
            d.damage > 0 &&
            !d.passive &&
            ![
              "mirror",
              "driller",
              "reaper",
              "grandmaster",
              "gargoyle",
            ].includes(d.id) &&
            d.price < 3500,
        );
        this.invasion.pool = [
          "scout",
          "cannon",
          ...pool
            .sort((a, b) => a.id.localeCompare(b.id))
            .filter((d) => !["scout", "cannon"].includes(d.id))

            .map((d) => d.id),
        ];
        // Fisher-Yates preserves deterministic saves and gives the AI a different deck each run.
        const rest = this.invasion.pool.slice(2);
        for (let i = rest.length - 1; i > 0; i--) {
          const j = Math.floor(random() * (i + 1));
          [rest[i], rest[j]] = [rest[j], rest[i]];
        }
        this.invasion.pool = ["scout", "cannon", ...rest.slice(0, 4)];
        for (let i = 0; i < 5; i++) this.invasionAI(true);
        this.invasion.aiAt = this.time + 7;
        for (const p of this.players) {
          const e = this.arena.paths[0].cells[1];
          p.c = e.c;
          p.r = e.r;
          p.x = (e.c + 0.5) * C;
          p.y = (e.r + 0.5) * C;
        }
      },
      invasionRandom() {
        const q = this.invasion;
        q.seed = (Math.imul(q.seed, 1664525) + 1013904223) >>> 0;
        return q.seed / 4294967296;
      },
      enemyCards(id) {
        this.initializeInvasion();
        const list = cards.filter((c) => c[2] <= this.invasion.tier),
          pages = Math.ceil(list.length / 5),
          page = this.invasion.pages[id] % pages;
        return list.slice(page * 5, page * 5 + 5);
      },
      cycleEnemyCards(id) {
        if (!this.players[id]) return;
        this.initializeInvasion();
        const n = cards.filter((c) => c[2] <= this.invasion.tier).length;
        this.invasion.pages[id] =
          (this.invasion.pages[id] + 1) % Math.ceil(n / 5);
        this.invasion.slots[id] = 0;
      },
      deployEnemy(id, slot = this.invasion?.slots[id] || 0) {
        if (!this.players[id]) return { ok: false, reason: "No commander." };
        this.initializeInvasion();
        if (this.phase !== "playing")
          return { ok: false, reason: "Start the assault first." };
        const q = this.invasion,
          card = this.enemyCards(id)[slot];
        if (!card) return { ok: false, reason: "Choose an enemy card." };
        if (q.readyAt[id] > this.time)
          return { ok: false, reason: "Deployment gate recharging." };
        if (this.enemies.filter((e) => !e.dead).length >= 48)
          return { ok: false, reason: "Deployment limit reached." };
        if (!this.spend(id, card[1]))
          return { ok: false, reason: "Not enough deployment reserves." };
        const lane = q.lanes[id] % this.arena.paths.length,
          e = this.spawn(card[0], lane, 0, false);
        if (!e) {
          if (this.shared) this.cash += card[1];
          else this.players[id].cash += card[1];
          return { ok: false, reason: "Deployment unavailable." };
        }
        e.hp = e.maxHp = e.maxHp * 1.65;
        e.speed *= 2.2;
        e.commandOwner = id;
        q.deployed[id]++;
        q.readyAt[id] = this.time + 0.55;
        this.waveTotal++;
        this.emit("deploy", { kind: e.kind, x: e.x, y: e.y });
        return { ok: true, enemy: e };
      },
      invasionAI(initial = false) {
        const q = this.invasion;
        if (!q) return;
        q.bank += initial ? 0 : 200 + q.tier * 90;
        const ai = this.towers.filter((t) => t.aiControlled),
          upgrade = ai.filter((t) => t.level < Math.min(6, q.tier + 2));
        const kind = q.pool[q.buildSerial % q.pool.length],
          d = api.DEF[kind];
        let placed = false;
        if (
          ai.length < Math.min(10, 4 + q.tier * 2) &&
          q.bank >= d.price &&
          (initial || !upgrade.length || this.invasionRandom() < 0.5)
        ) {
          const path = this.arena.paths[0],
            fraction = 0.18 + ((q.buildSerial * 13) % 67) / 100,
            center = api.position(this.arena, 0, path.total * fraction),
            sites = [];
          const p = this.players[0],
            m = this.arena;
          for (let dy = -4; dy <= 4; dy++)
            for (let dx = -4; dx <= 4; dx++) {
              const c = Math.floor(center.x / C) + dx,
                r = Math.floor(center.y / C) + dy;
              if (
                c < 0 ||
                r < 0 ||
                c >= m.cols ||
                r >= m.rows ||
                m.roads.has(c + "," + r) ||
                api.water(m, c, r) ||
                this.towerAt(c, r)
              )
                continue;
              if (api.HIGH_TOWERS.has(kind) !== api.highGround(m, c, r))
                continue;
              sites.push({
                c,
                r,
                d: Math.hypot(
                  (c + 0.5) * C - center.x,
                  (r + 0.5) * C - center.y,
                ),
              });
            }
          sites.sort((a, b) => a.d - b.d);
          if (sites.length) {
            const result = this.invasionBuild(() => {
              p.loadout = [kind, "scout", "cannon", "freezer", "tesla"];
              p.slot = 0;
              p.c = sites[0].c;
              p.r = sites[0].r;
              return this.place(0);
            });
            if (result?.ok) {
              result.tower.aiControlled = true;
              placed = true;
              q.buildSerial++;
            }
          } else q.buildSerial++;
        }
        if (!placed && upgrade.length) {
          const t = upgrade[Math.floor(this.invasionRandom() * upgrade.length)];
          this.invasionBuild(() => this.upgrade(0, t));
        }
        if (!initial)
          for (const t of ai)
            if (
              this.abilityUnlocked(t) &&
              t.abilityReady <= this.time &&
              this.targets(t).length
            )
              this.invasionBuild(() => this.ability(0, t));
      },
      invasionBuild(fn) {
        const p = this.players[0],
          saved = {
            loadout: p.loadout,
            slot: p.slot,
            c: p.c,
            r: p.r,
            cash: p.cash,
          },
          cash = this.cash;
        this._aiAction = true;
        this.cash = this.invasion.bank;
        p.cash = this.invasion.bank;
        try {
          return fn();
        } finally {
          this.invasion.bank = this.balance(0);
          this.cash = cash;
          Object.assign(p, saved);
          delete this._aiAction;
        }
      },
    });
  }
  function validSave(d) {
    const q = d.invasion;
    if (q === undefined) return true;
    return (
      d.mode === "enemy" &&
      q &&
      Number.isInteger(q.tier) &&
      q.tier >= 1 &&
      q.tier <= 4 &&
      ["bank", "aiAt", "started", "seed", "buildSerial"].every(
        (k) => Number.isFinite(q[k]) && q[k] >= 0,
      ) &&
      (q.emptySince === null || Number.isFinite(q.emptySince)) &&
      typeof q.reason === "string" &&
      ["pages", "slots", "lanes", "readyAt", "deployed"].every(
        (k) =>
          Array.isArray(q[k]) &&
          q[k].length === 2 &&
          q[k].every((n) => Number.isFinite(n) && n >= 0),
      ) &&
      Array.isArray(q.pool) &&
      q.pool.length <= 8 &&
      q.pool.every(
        (k) =>
          !!root.GridDefense?.DEF[k] || ["mantis", "gearspider"].includes(k),
      )
    );
  }
  root.GridInvasion = { cards, install, validSave };
  if (typeof module !== "undefined" && module.exports)
    module.exports = root.GridInvasion;
})(globalThis);
