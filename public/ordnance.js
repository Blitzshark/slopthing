(function (root) {
  "use strict";
  const C = 48,
    kinds = ["mortar", "arcrail", "flamegate"],
    finite = (q, keys) => q && keys.every((k) => Number.isFinite(q[k]));
  function validSave(d) {
    return (
      (d.baseBattery === undefined ||
        d.baseBattery === null ||
        (finite(d.baseBattery, ["mortar", "arcrail", "flamegate"]) &&
          kinds.every((k) => d.baseBattery[k] >= 0) &&
          kinds.every(
            (k) =>
              Number.isInteger(d.baseBattery[k + "Owner"]) &&
              d.baseBattery[k + "Owner"] >= 0 &&
              d.baseBattery[k + "Owner"] < d.players?.length,
          ))) &&
      (d.baseOrdnance === undefined ||
        (Array.isArray(d.baseOrdnance) &&
          d.baseOrdnance.length <= 24 &&
          d.baseOrdnance.every(
            (q) =>
              kinds.includes(q.kind) &&
              finite(q, [
                "x",
                "y",
                "fromX",
                "fromY",
                "born",
                "impactAt",
                "until",
                "damage",
                "owner",
                "tickAt",
              ]) &&
              q.damage >= 0 &&
              q.damage <= 1e6 &&
              (q.kind !== "arcrail" || finite(q, ["dx", "dy"])) &&
              q.until >= q.impactAt &&
              q.impactAt >= q.born &&
              q.until - q.born <= 5 &&
              Number.isInteger(q.owner) &&
              q.owner >= 0 &&
              q.owner < d.players?.length &&
              typeof q.hit === "boolean",
          )))
    );
  }
  function migrate(g, raw) {
    if (!raw.release440Revision) {
      for (const t of raw.towers || [])
        if (
          (t.kind === "geode-heart" || t.sourceKind === "geode-heart") &&
          Number.isFinite(t.spent) &&
          g.players[t.owner]
        )
          g.addCash(t.spent, t.owner, false, false);
      g.release440Revision = 1;
    }
    if (!g.baseBattery)
      g.baseBattery = {
        mortar: 0,
        arcrail: 0,
        flamegate: 0,
        mortarOwner: 0,
        arcrailOwner: 0,
        flamegateOwner: 0,
      };
    if (!g.baseOrdnance) g.baseOrdnance = [];
    // Existing defensive purchases remain installed, but new offers favor attacks.
    if (
      g.baseOffers?.some((k) => ["armor", "reserve", "frostline"].includes(k))
    ) {
      g.baseOffers = [];
      g.refreshBaseOffers(true);
    }
  }
  function install(Game, api) {
    const update = Game.prototype.updateBaseSaws,
      finish = Game.prototype.finishWave;
    Game.prototype.updateBaseSaws = function (dt) {
      update.call(this, dt);
      if (!this.baseBattery)
        this.baseBattery = {
          mortar: 0,
          arcrail: 0,
          flamegate: 0,
          mortarOwner: 0,
          arcrailOwner: 0,
          flamegateOwner: 0,
        };
      if (!this.baseOrdnance) this.baseOrdnance = [];
      if (this.phase !== "playing") {
        this.baseOrdnance = [];
        return;
      }
      const base = api.position(this.arena, 0, this.arena.paths[0].total);
      for (const kind of kinds) {
        if (
          !this.baseUpgrades[kind] ||
          this.elapsed < this.baseBattery[kind] ||
          this.baseOrdnance.length >= 24
        )
          continue;
        const targets = this.enemies
          .filter(
            (e) =>
              !e.dead &&
              !(e.burrowUntil > this.time) &&
              (!e.hidden || e.revealedUntil > this.time) &&
              (kind === "arcrail"
                ? Math.hypot(e.x - base.x, e.y - base.y) <= C * 9
                : !e.air),
          )
          .sort((a, b) => b.progress - a.progress);
        const e = targets.find(
          (e) =>
            kind !== "flamegate" ||
            e.progress > this.arena.paths[e.lane].total - C * 6,
        );
        if (!e) continue;
        const cooldown = { mortar: 18, arcrail: 13, flamegate: 22 }[kind],
          q = {
            kind,
            x: e.x,
            y: e.y,
            fromX: base.x,
            fromY: base.y,
            born: this.time,
            impactAt: this.time + (kind === "mortar" ? 1.15 : 0.35),
            until: this.time + (kind === "flamegate" ? 3.4 : 1.8),
            damage: kind === "mortar" ? 280 : kind === "arcrail" ? 210 : 95,
            owner: this.baseBattery[kind + "Owner"] || 0,
            hit: false,
            tickAt: this.time + 0.35,
          };
        if (kind === "arcrail") {
          const len = Math.hypot(e.x - base.x, e.y - base.y) || 1;
          q.dx = (e.x - base.x) / len;
          q.dy = (e.y - base.y) / len;
        }
        this.baseBattery[kind] = this.elapsed + cooldown;
        this.baseOrdnance.push(q);
        this.emit("sawlaunch", { x: base.x, y: base.y });
      }
      for (const q of this.baseOrdnance) {
        if (this.time < q.impactAt || this.time > q.until) continue;
        if (q.kind === "flamegate" ? this.time < q.tickAt : q.hit) continue;
        q.hit = true;
        q.tickAt = this.time + 0.3;
        for (const e of this.enemies) {
          if (
            e.dead ||
            e.burrowUntil > this.time ||
            (e.hidden && !(e.revealedUntil > this.time))
          )
            continue;
          let hits = false;
          if (q.kind === "arcrail") {
            const x = e.x - q.fromX,
              y = e.y - q.fromY,
              d = x * q.dx + y * q.dy;
            hits = d >= 0 && d <= C * 9 && Math.abs(x * q.dy - y * q.dx) < 22;
          } else
            hits =
              !e.air &&
              Math.hypot(e.x - q.x, e.y - q.y) <
                C * (q.kind === "mortar" ? 1.65 : 1.45);
          if (hits) this.hit(e, q.damage, q.owner, true);
        }
      }
      this.baseOrdnance = this.baseOrdnance.filter((q) => q.until > this.time);
    };
    Game.prototype.finishWave = function () {
      this.baseOrdnance = [];
      return finish.call(this);
    };
  }
  const api = { kinds, validSave, migrate, install };
  root.GridOrdnance = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
