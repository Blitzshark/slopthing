(function (root) {
  "use strict";
  const C = 48;
  const definition = {
    id: "glassblower",
    name: "Glassblower",
    family: "glass",
    variant: 0,
    price: 1300,
    unlock: 450,
    damage: 42,
    rate: 1.65,
    range: 3.2,
    air: false,
    color: "#b8ddcf",
    base: "tdPlate",
    gun: "tdScout",
    rarity: "epic",
    tag: "PRESSURE / SHATTER",
    passive: false,
    activeAbility: true,
    ability: "Crystal Canopy",
    abilityText:
      "For twelve seconds, hangs a glass canopy over its range. Repeatedly coats nearby enemies in reinforced shells with stronger shatter damage.",
    abilityLevel: 6,
    abilityWave: 12,
    cooldown: 50,
    desc: "Blows molten glass onto enemies. Their shells collect damage from your towers, then burst into nearby enemies. Shatter damage cannot trigger other shells. Ground placement only.",
    upgrades: [
      {
        name: "Molten Workshop",
        note: "Glass beads coat enemies for six seconds. Incoming damage builds pressure; full shells shatter locally.",
      },
      {
        name: "Annealing Furnace",
        note: "More molten glass, stronger shards and faster firing.",
      },
      { name: "Silvered Lens", note: "More range and hidden detection." },
      {
        name: "Floating Glass",
        note: "Coats flying enemies as well as ground targets.",
      },
      {
        name: "Tempered Vessel",
        note: "Heavier pressure bursts and faster glass production.",
      },
      {
        name: "Crystal Canopy",
        note: "Unlocks Crystal Canopy: stronger shells spread across enemies in range for twelve seconds.",
      },
    ],
  };
  function install(Game, api) {
    const oldFire = Game.prototype.fire,
      oldUpdate = Game.prototype.updateProgression,
      oldHit = Game.prototype.hit,
      oldAbility = Game.prototype.signatureAbility;
    Game.prototype.fire = function (t) {
      if (t.kind !== "glassblower") return oldFire.call(this, t);
      if (t.stunUntil > this.time || t.disabledUntil > this.time) return;
      const s = this.stats(t),
        targets = this.targets(t, s),
        e =
          targets.find((e) => !(e.glassShell?.until > this.time)) || targets[0];
      if (!e) {
        t.fireAt = this.time + 0.15;
        return;
      }
      t.angle = Math.atan2(e.y - t.y, e.x - t.x);
      t.fireAt = this.time + s.rate;
      t.glassBlownAt = this.time;
      this.emit("shot", { x: t.x, y: t.y, kind: t.kind });
      t.glassBeads ??= [];
      if (t.glassBeads.length < 8)
        t.glassBeads.push({
          id: ++this.serial,
          target: e.id,
          fromX: t.x,
          fromY: t.y,
          toX: e.x,
          toY: e.y,
          start: this.time,
          at: this.time + 0.18 + api.dist(t, e) / 1400,
          damage: s.damage,
          air: s.air,
          hidden: s.hidden,
        });
    };
    Game.prototype.updateProgression = function (t, dt) {
      oldUpdate.call(this, t, dt);
      if (t.kind !== "glassblower") return;
      for (const bead of t.glassBeads || [])
        if (bead.at <= this.time) {
          const e = this.enemies.find(
            (e) => e.id === bead.target && this.visibleTo(e, bead),
          );
          if (e) {
            this.coatGlass(e, t, bead.damage);
            this.hit(e, bead.damage, t.owner, t.level >= 4, t);
          }
        }
      t.glassBeads = (t.glassBeads || []).filter((q) => q.at > this.time);
      if (
        t.glassCanopy?.until > this.time &&
        !(t.stunUntil > this.time) &&
        !(t.disabledUntil > this.time) &&
        t.glassCanopy.pulseAt <= this.time
      ) {
        const s = this.stats(t);
        for (const e of this.targets(t, s).slice(0, 4))
          this.coatGlass(e, t, s.damage * 1.5, true);
        t.glassCanopy.pulseAt = this.time + 1.2;
      }
    };
    Game.prototype.hit = function (e, ...args) {
      const shell = e?.glassShell,
        before = e ? Math.max(0, e.hp) + Math.max(0, e.shield || 0) : 0,
        result = oldHit.call(this, e, ...args);
      if (shell && !this._glassBurst && shell.until > this.time) {
        const actual = Math.max(
          0,
          before - Math.max(0, e.hp) - Math.max(0, e.shield || 0),
        );
        shell.pressure = Math.min(shell.threshold, shell.pressure + actual);
        if (actual > 0 && (e.dead || shell.pressure >= shell.threshold))
          this.shatterGlass(e, shell);
      }
      return result;
    };
    Game.prototype.signatureAbility = function (id, t) {
      if (t.kind !== "glassblower") return oldAbility.call(this, id, t);
      if (!this.targets(t, this.stats(t)).length)
        return { ok: false, reason: "No enemies in glass range." };
      t.glassCanopy = {
        start: this.time,
        until: this.time + 12,
        pulseAt: this.time,
      };
      t.abilityReady = this.time + 50;
      this.emit("ability", { x: t.x, y: t.y, kind: t.kind });
      return { ok: true };
    };
    Object.assign(Game.prototype, {
      coatGlass(e, t, damage, tempered = false) {
        if (e.dead) return;
        const existing = e.glassShell;
        if (existing?.until > this.time) {
          existing.until = this.time + 6;
          if (damage > existing.damage) {
            existing.damage = damage;
            existing.sourceId = t.id;
            existing.owner = t.owner;
          }
          return;
        }
        e.glassShell = {
          sourceId: t.id,
          owner: t.owner,
          start: this.time,
          until: this.time + 6,
          pressure: 0,
          threshold: damage * (tempered ? 1.8 : 2.8),
          damage,
          radius: C * (t.level >= 5 ? 1.35 : 0.95),
          air: this.stats(t).air,
          hidden: this.stats(t).hidden,
        };
        this.slowEnemy(e, 0.87, 1.2);
      },
      shatterGlass(e, shell) {
        e.glassShell = null;
        const t = this.towers.find((t) => t.id === shell.sourceId);
        if (!t) return;
        const burst = {
          x: e.x,
          y: e.y,
          start: this.time,
          until: this.time + 0.55,
          radius: shell.radius,
          seed: this.serial++,
        };
        t.glassBursts ??= [];
        t.glassBursts.push(burst);
        t.glassBursts = t.glassBursts
          .filter((q) => q.until > this.time)
          .slice(-16);
        this._glassBurst = true;
        try {
          for (const q of this.enemies)
            if (this.visibleTo(q, shell) && api.dist(q, e) <= shell.radius)
              this.hit(
                q,
                shell.damage * (0.6 + (0.9 * shell.pressure) / shell.threshold),
                shell.owner,
                true,
                t,
              );
        } finally {
          this._glassBurst = false;
        }
      },
    });
  }
  function validTower(t) {
    if (
      t.glassBeads !== undefined &&
      (!Array.isArray(t.glassBeads) ||
        t.glassBeads.length > 8 ||
        !t.glassBeads.every(
          (q) =>
            [
              "id",
              "fromX",
              "fromY",
              "toX",
              "toY",
              "start",
              "at",
              "damage",
            ].every((k) => Number.isFinite(q[k])) &&
            q.damage >= 0 &&
            q.at >= q.start &&
            typeof q.target === "string",
        ))
    )
      return false;
    if (
      t.glassBursts !== undefined &&
      (!Array.isArray(t.glassBursts) ||
        t.glassBursts.length > 16 ||
        !t.glassBursts.every((q) =>
          ["x", "y", "start", "until", "radius", "seed"].every((k) =>
            Number.isFinite(q[k]),
          ),
        ))
    )
      return false;
    return (
      !t.glassCanopy ||
      (["start", "until", "pulseAt"].every((k) =>
        Number.isFinite(t.glassCanopy[k]),
      ) &&
        t.glassCanopy.until - t.glassCanopy.start <= 12.01)
    );
  }
  function validSave(d) {
    return (
      !Array.isArray(d.enemies) ||
      d.enemies.every(
        (e) =>
          !e.glassShell ||
          ([
            "start",
            "until",
            "pressure",
            "threshold",
            "damage",
            "radius",
          ].every((k) => Number.isFinite(e.glassShell[k])) &&
            e.glassShell.pressure >= 0 &&
            e.glassShell.threshold > 0 &&
            e.glassShell.pressure <= e.glassShell.threshold &&
            e.glassShell.damage >= 0 &&
            typeof e.glassShell.sourceId === "string" &&
            [0, 1].includes(e.glassShell.owner)),
      )
    );
  }
  const api = { definition, install, validTower, validSave };
  root.GridGlassblower = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
