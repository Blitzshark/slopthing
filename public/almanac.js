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
        level > 6 ||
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
      t.upgradeAt = g.time;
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
      return this.game.ability(0, this.tower);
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
      };
      g.cash = 1e8;
      g.setCursor(0, 5, 1);
      this.tower = g.place(0).tower;
      while (this.tower.level < this.level) g.upgrade(0, this.tower);
      this.support = DEF[this.kind].passive;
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
      this.nextEnemy = 1;
      this.nextPayout = 6;
      this.payouts = 0;
      this.shotsFired = 0;
      this.elapsed = 0;
      for (const progress of [C * 2, C * 5, C * 8]) this.spawn(progress);
      g.events = [];
    }
    spawn(progress = 0) {
      const g = this.game;
      if (g.enemies.length >= 10) return;
      const e = g.spawn("crawler", 0, progress, false);
      if (!e) return;
      e.hp = e.maxHp = 500;
      e.armor = 0;
      e.shield = e.maxShield = 0;
      e.speed = 38;
      e.reward = 0;
    }
    advance(seconds) {
      const g = this.game;
      g.advance(clamp(seconds, 0, 0.08), () => {
        if (g.time >= this.nextEnemy) {
          this.spawn();
          this.nextEnemy = g.time + 0.95;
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
