(function (root) {
  "use strict";
  const core =
      typeof module !== "undefined" && module.exports
        ? require("./core.js")
        : root.GridDefense,
    { Game, CELL: C, DEF, STARTERS, clamp } = core;
  // An isolated combat instance: no profiles, storage writes, rewards or real loadout changes.
  class TowerPreview {
    constructor(kind = "scout") {
      this.select(kind);
    }
    select(kind) {
      if (!Object.hasOwn(DEF, kind)) return false;
      if (this.kind === kind) return false;
      this.kind = kind;
      this.level = 1;
      this.restart();
      return true;
    }
    setLevel(level) {
      if (
        !Number.isInteger(level) ||
        level < 1 ||
        level > this.game.maxLevel(this.kind) ||
        level === this.level
      )
        return false;
      const g = this.game,
        t = this.tower,
        oldInterval = this.stats.rate || 1,
        remaining = clamp((t.fireAt - g.time) / oldInterval, 0, 1),
        wasUnlocked = g.abilityUnlocked(t);
      this.level = level;
      t.level = level;
      if (t.kind === "rail-marshal" && level < 4) {
        g.railTunnels = [];
        g.railOrders = [];
        t.railTunnelUsed = false;
      }
      if (t.kind === "mirror") {
        t.mirrorBeam = null;
        this.syncMirrors();
      }
      t.upgradeAt = g.time;
      if (t.kind === "sniper") {
        t.snipeLock = null;
        t.deadshotReadyAt = level >= 6 ? g.time + 10 : null;
      }
      if (!g.abilityUnlocked(t)) t.activeUntil = 0;
      t.fireAt = g.time + remaining * (this.stats.rate || 0);
      if (!wasUnlocked && g.abilityUnlocked(t)) t.abilityReady = g.time;
      g.emit("upgrade", {
        x: t.x,
        y: t.y,
        kind: this.kind,
        level,
        color: DEF[this.kind].color,
      });
      return true;
    }
    useAbility() {
      const g = this.game,
        t = this.tower;
      if (t.kind === "rail-marshal" && !g.railOrderFor(0)) {
        t.railTunnelUsed = false;
        g.railTunnels = g.railTunnels.filter((o) => o.sourceId !== t.id);
      }
      t.abilityReady = g.time;
      t.stunUntil = 0;
      t.lastHarvest = -1;
      const result = g.ability(0, t);
      t.abilityReady = g.time;
      return result;
    }
    restart() {
      const g = new Game({
        count: 1,
        seed: 518,
        map: 0,
        loadouts: [
          [this.kind, ...STARTERS.filter((k) => k !== this.kind)].slice(0, 5),
        ],
      });
      const cells = Array.from({ length: 17 }, (_, c) => ({ c, r: 3 }));
      g.procedural = true;
      g._arena = {
        name: "TEST RANGE",
        cols: 17,
        rows: 6,
        w: C * 17,
        h: C * 6,
        theme: "quarry",
        water: [],
        roads: new Set(cells.map((p) => p.c + "," + p.r)),
        paths: [{ cells, total: C * 16 }],
        start: { c: 5, r: 1 },
        highGround: new Set(Array.from({ length: 17 }, (_, c) => c + ",1")),
      };
      g._previewUnlimitedAbilities = true;
      g.cash = 1e8;
      g.setCursor(
        0,
        5,
        [
          "reaper",
          "driller",
          "boxer",
          "hydra",
          "wrecking-ball",
          "sandcastle",
          "domino-depot",
          "gravity-press",
        ].includes(this.kind)
          ? 2
          : 1,
      );
      if (this.kind === "mimic") {
        g.select(0, 1);
        g.setCursor(0, 4, 1);
        const source = g.place(0).tower;
        source.level = 6;
        g.select(0, 0);
        g.setCursor(0, 5, 1);
      }
      if (this.kind === "mirror") g.setCursor(0, 3, 1);
      this.tower = g.place(0).tower;
      while (this.tower.level < this.level) g.upgrade(0, this.tower);
      this.support = this.kind !== "mimic" && DEF[this.kind].passive;
      if (
        this.support &&
        DEF[this.kind].family !== "industry" &&
        this.kind !== "farm"
      ) {
        g.players[0].loadout[1] = "scout";
        g.select(0, 1);
        g.setCursor(0, 6, 1);
        g.place(0);
        g.select(0, 0);
      }
      g.phase = "playing";
      g.wave = 12;
      g.baseHp = g.baseMax = 1e9;
      g.queue = ["crawler"];
      g.nextSpawn = 1e9;
      this.game = g;
      if (this.kind === "mirror") this.syncMirrors();
      this.spawnSerial = 0;
      this.nextEnemy = 1;
      this.nextBoss = 14;
      this.bossSerial = 0;
      this.nextPayout = 6;
      this.payouts = 0;
      this.shotsFired = 0;
      this.elapsed = 0;
      for (const progress of [C * 2, C * 5, C * 8]) this.spawn(progress);
      this.spawnBoss(C * 1);
      g.events = [];
    }
    syncMirrors() {
      const g = this.game,
        t = this.tower;
      if (!g || t.kind !== "mirror") return;
      g.towers = g.towers.filter((q) => q === t || !q.mirrorPanel);
      if (t.level < 3) return;
      const p = g.players[0],
        cursor = { c: p.c, r: p.r, slot: p.slot };
      p.slot = 0;
      for (const c of [6, 10, 14]) {
        g.setCursor(0, c, 1);
        g.place(0);
      }
      Object.assign(p, cursor);
      this.spawn(C * 11);
    }
    spawn(progress = 0) {
      const g = this.game;
      if (g.enemies.length >= 9) return;
      if (this.kind === "mirror" && this.level >= 3 && progress === 0)
        progress = C * 10.5;
      this.spawnSerial = (this.spawnSerial || 0) + 1;
      const e = g.spawn(
        this.kind === "harpoon-winch" && this.spawnSerial % 3 === 1
          ? "air"
          : "crawler",
        0,
        progress,
        false,
      );
      if (!e) return;
      e.hp = e.maxHp =
        this.kind === "harpoon-winch" && e.air
          ? 2400
          : this.kind === "mirror" && this.level >= 2
            ? this.level >= 3
              ? 6000
              : 1800
            : this.kind === "reaper"
              ? 3000
              : 500;
      e.armor = 0;
      e.shield = e.maxShield = 0;
      e.speed = 38;
      e.reward = 0;
    }
    spawnBoss(progress = 0) {
      const g = this.game;
      if (
        g.enemies.length >= 10 ||
        g.enemies.some((e) => !e.dead && e.kind === "boss")
      )
        return;
      // Rotate actual boss types while keeping preview health manageable.
      const wave = g.wave;
      g.wave = 5 + (this.bossSerial++ % 4) * 5;
      const e = g.spawn("boss", 0, progress, false);
      g.wave = wave;
      if (e) {
        e.hp = e.maxHp =
          this.kind === "mirror" && this.level >= 3 ? 15000 : 2500;
        e.speed = 29;
        e.reward = 0;
        e.jamAt = e.attackAt = e.skillAt = 1e9;
        if (this.kind === "storm-umbrella") e.attackAt = g.time + 2;
      }
    }
    advance(seconds) {
      const g = this.game;
      g.advance(clamp(seconds, 0, 0.08), () => {
        if (this.kind === "mimic" && !g.towers.includes(this.tower)) {
          g.setCursor(0, 5, 1);
          g.select(0, 0);
          const copy = g.place(0);
          if (copy.ok) this.tower = copy.tower;
        }
        if (g.time >= this.nextEnemy) {
          this.spawn();
          this.nextEnemy = g.time + 0.95;
        }
        if (g.time >= this.nextBoss) {
          // Reserve a track slot even in a crowded test.
          if (g.enemies.length >= 10)
            g.enemies = g.enemies.filter((e) => !e.dead).slice(-9);
          this.spawnBoss();
          this.nextBoss = g.time + 14;
        }
        if (g.time >= this.nextPayout) {
          const payout = g.income(this.tower);
          if (payout) {
            this.payouts += payout;
            g.addCash(payout);
            g.emit("cash", { x: this.tower.x, y: this.tower.y, value: payout });
          }
          this.nextPayout = g.time + 6;
        }
      });
      this.elapsed = g.time;
      const events = g.events.splice(0);
      this.shotsFired += events.filter(
        (e) => e.type === "shot" && e.kind === this.kind,
      ).length;
      return events;
    }
    get stats() {
      return this.game.stats(this.tower);
    }
  }
  root.GridAlmanac = { TowerPreview };
  if (typeof module !== "undefined" && module.exports)
    module.exports = { TowerPreview };
})(globalThis);
