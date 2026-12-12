(function (root) {
  "use strict";
  const C = 48,
    removed = ["mantis", "gearspider"];
  const finite = (o, keys) => o && keys.every((k) => Number.isFinite(o[k]));
  function configure(towers) {
    const reaper = towers.find((t) => t.id === "reaper");
    reaper.ability = "Last Rites";
    reaper.upgrades[0].name = "Grave Cleave";
    reaper.upgrades[5].name = "Last Rites";
    reaper.cooldown = 55;
    reaper.desc =
      "A close-range scythe fighter. Grave Cleave alternates two cuts and a broad finishing sweep. At mastery, Last Rites raises a spectral guillotine over a nearby group. Each minion kill counts toward Necromancer.";
    reaper.abilityText =
      "Last Rites: raises a spectral guillotine, binds a nearby group with chains, then drops the blade for heavy area damage. Bosses resist the binding. No instant-kill rule.";
    reaper.upgrades[0].note =
      "Grave Cleave: two measured cuts followed by a broad third swing. All damage requires blade contact range.";
    reaper.upgrades[5].note =
      "Last Rites raises a chained spectral guillotine. Each kill still restores one base HP. At 50 minion kills, evolve into Necromancer.";
    const rift = towers.find((t) => t.id === "rift-lantern");
    rift.abilityText =
      "Event Horizon: a brief formation sequence creates a black hole that pulls nearby enemies inward and tears at them before a devastating collapse. Bosses resist gravity.";
    rift.upgrades[5].note = rift.abilityText;
    const ball = towers.find((t) => t.id === "wrecking-ball");
    ball.desc +=
      " From level 3, every third successful swing becomes a Groundbreaker impact. Its chain tightens during the strike and successive swings alternate direction.";
    ball.upgrades[2].note =
      "Idle momentum strengthens the opening blow. Every third successful swing releases Groundbreaker: a local shock and brief slow.";
    ball.upgrades[5].note =
      "A massive smooth steel ball, a wider Groundbreaker impact and a counter-swing on each follow-up. No active ability.";
  }
  function install(Game, api) {
    const step = Game.prototype.step;
    Game.prototype.step = function (dt) {
      this._gravitySources = this.towers.filter(
        (t) =>
          t.blackHole &&
          !t.blackHole.visualOnly &&
          !t.blackHole.collapsed &&
          t.blackHole.until > this.time,
      );
      try {
        return step.call(this, dt);
      } finally {
        delete this._gravitySources;
      }
    };
    const fire = Game.prototype.fire,
      ability = Game.prototype.signatureAbility,
      update = Game.prototype.updateProgression,
      oldReaper = Game.prototype.updateReaper,
      finish = Game.prototype.finishEvolution,
      finishWave = Game.prototype.finishWave,
      enemy = Game.prototype.updateEnemy,
      canEvolve = Game.prototype.canEvolve,
      complete = Game.prototype.completeNecromancer,
      wreck = Game.prototype.beginWreck,
      curio = Game.prototype.updateCurio;
    Game.prototype.canEvolve = function (id, t) {
      if (
        t?.kind === "reaper" &&
        (t.lastRites?.until > this.time || t.graveStrike?.until > this.time)
      )
        return false;
      return canEvolve.call(this, id, t);
    };
    Game.prototype.completeNecromancer = function (t) {
      complete.call(this, t);
      t.graveStrike = null;
      t.lastRites = null;
      t.ritesCharge = null;
      t.swingAt = 0;
      t.reapCutAt = 0;
    };
    Game.prototype.fire = function (t) {
      if (
        t.kind === "rift-lantern" &&
        (t.holeCharge || t.blackHole?.until > this.time)
      )
        return;
      if (t.kind !== "reaper" || t.necromancer) return fire.call(this, t);
      if (
        t.evolving ||
        t.ritesCharge ||
        t.lastRites?.until > this.time ||
        t.graveStrike?.at > this.time ||
        t.stunUntil > this.time ||
        t.disabledUntil > this.time
      )
        return;
      const s = this.stats(t),
        target = this.targets(t, s)[0];
      if (!target) {
        t.fireAt = this.time + 0.15;
        return;
      }
      if (this.time - (t.lastCleaveAt ?? -100) > Math.max(3, s.rate * 2.5))
        t.cleaveNext = 0;
      const step = t.cleaveNext || 0;
      t.cleaveNext = (step + 1) % 3;
      t.lastCleaveAt = this.time;
      t.angle = Math.atan2(target.y - t.y, target.x - t.x);
      t.graveStrike = {
        start: this.time,
        at: this.time + 0.24,
        until: this.time + 0.7,
        step,
        angle: t.angle,
        range: s.range,
        damage: s.damage * [0.9, 1, 1.65][step],
        arc: step === 2 ? 1.45 : 1.05,
        hit: false,
      };
      t.swingAt = 0;
      t.fireAt = this.time + s.rate;
      t.recoilUntil = this.time + 0.25;
      this.emit("shot", { kind: t.kind, x: t.x, y: t.y });
    };
    Game.prototype.signatureAbility = function (id, t) {
      if (!(
        (t.kind === "reaper" && !t.necromancer) ||
        t.kind === "rift-lantern"
      ))
        return ability.call(this, id, t);
      if (this.evolutionScene)
        return { ok: false, reason: "Wait for the current cast." };
      if (t.lastRites?.until > this.time || t.blackHole?.until > this.time)
        return { ok: false, reason: "The ability is still resolving." };
      const s = this.stats(t),
        e = this.targets(t, s)[0];
      if (!e) return { ok: false, reason: "No enemies in range." };
      const charge = {
        x: e.x,
        y: e.y,
        range: s.range,
        damage: s.damage,
        target: e.id,
      };
      if (t.kind === "rift-lantern") {
        t.holeCharge = charge;
        if (t.spectacle) t.spectacle.active = null;
      } else {
        t.ritesCharge = charge;
        t.graveStrike = null;
        t.swingAt = 0;
      }
      this.evolutionScene = {
        towerId: t.id,
        owner: t.owner,
        kind: t.kind === "rift-lantern" ? "singularity" : "last-rites",
        total: t.kind === "rift-lantern" ? 2.1 : 1.6,
        remaining: t.kind === "rift-lantern" ? 2.1 : 1.6,
      };
      t.abilityReady = this.time + (t.kind === "rift-lantern" ? 65 : 55);
      this.emit("ability", { kind: t.kind, x: t.x, y: t.y });
      return { ok: true };
    };
    Game.prototype.finishEvolution = function () {
      const scene = this.evolutionScene;
      if (!["singularity", "last-rites"].includes(scene?.kind))
        return finish.call(this);
      const t = this.towers.find((t) => t.id === scene.towerId);
      if (t) {
        if (scene.kind === "singularity" && t.holeCharge) {
          t.blackHole = {
            ...t.holeCharge,
            start: this.time,
            collapseAt: this.time + 5.2,
            until: this.time + 6.3,
            pulseAt: this.time + 0.6,
            radius: C * 2.35,
            collapsed: false,
            visualOnly: false,
          };
          t.holeCharge = null;
        } else if (t.ritesCharge) {
          t.lastRites = {
            ...t.ritesCharge,
            start: this.time,
            dropAt: this.time + 0.65,
            until: this.time + 2.1,
            radius: C * 1.35,
            dropped: false,
            visualOnly: false,
            targets: [],
          };
          t.ritesCharge = null;
        }
        delete t.castPose;
      }
      this.evolutionScene = null;
    };
    Game.prototype.updateReaper = function (t) {
      if (t.necromancer) return oldReaper.call(this, t);
      const strike = t.graveStrike;
      if (strike) {
        if (t.stunUntil > this.time || t.disabledUntil > this.time)
          t.graveStrike = null;
        else if (!strike.hit && strike.at <= this.time) {
          strike.hit = true;
          const s = this.stats(t);
          for (const e of this.targets(t, { ...s, range: strike.range })) {
            const a = Math.atan2(e.y - t.y, e.x - t.x) - strike.angle;
            if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < strike.arc)
              this.hit(e, strike.damage, t.owner, s.pierce, t);
          }
        }
        if (strike.until <= this.time) t.graveStrike = null;
      }
      const q = t.lastRites;
      if (!q) return;
      if (q.until <= this.time) {
        t.lastRites = null;
        return;
      }
      if (q.visualOnly) return;
      const s = this.stats(t),
        targets = this.enemies.filter(
          (e) =>
            this.visibleTo(e, s) &&
            api.dist(e, t) < q.range &&
            api.dist(e, q) < q.radius,
        );
      q.targets = targets.slice(0, 12).map((e) => e.id);
      if (!q.dropped)
        for (const e of targets)
          this.slowEnemy(e, e.kind === "boss" ? 0.85 : 0.55, 0.2);
      if (!q.dropped && q.dropAt <= this.time) {
        q.dropped = true;
        for (const e of targets) {
          this.hit(e, q.damage * 8, t.owner, true, t);
          if (!e.dead) this.slowEnemy(e, e.kind === "boss" ? 0.85 : 0.6, 1.5);
        }
        this.emit("blast", { x: q.x, y: q.y, r: q.radius, color: "#c77683" });
      }
    };
    Game.prototype.updateProgression = function (t, dt) {
      update.call(this, t, dt);
      if (t.kind === "rift-lantern") this.updateBlackHole(t);
    };
    Game.prototype.updateBlackHole = function (t) {
      const q = t.blackHole;
      if (!q) return;
      if (q.until <= this.time) {
        t.blackHole = null;
        return;
      }
      if (q.visualOnly) return;
      const s = this.stats(t),
        targets = this.enemies.filter(
          (e) =>
            this.visibleTo(e, s) &&
            api.dist(e, t) < q.range &&
            api.dist(e, q) < q.radius,
        );
      if (!q.collapsed && this.time >= q.collapseAt) {
        q.collapsed = true;
        for (const e of targets) this.hit(e, q.damage * 16, t.owner, true, t);
        this.emit("blast", { x: q.x, y: q.y, r: q.radius, color: "#f3c492" });
      } else if (!q.collapsed && q.pulseAt <= this.time) {
        q.pulseAt = this.time + 0.5;
        for (const e of targets) this.hit(e, q.damage * 0.65, t.owner, true, t);
      }
    };
    Game.prototype.updateEnemy = function (e, dt) {
      if (
        e.bubbleUntil > this.time ||
        e.hydraHeldUntil > this.time ||
        e.krakenHoldUntil > this.time ||
        e.underworldHoldUntil > this.time
      ) {
        e.gravityX = 0;
        e.gravityY = 0;
        e.gravityActive = false;
        return enemy.call(this, e, dt);
      }
      const route = api.position(this.arena, e.lane, e.progress),
        wells = (this._gravitySources || this.towers).filter((t) => {
          const q = t.blackHole;
          return (
            q &&
            !q.visualOnly &&
            !q.collapsed &&
            q.until > this.time &&
            api.dist(route, t) < q.range &&
            api.dist(route, q) < q.radius &&
            this.visibleTo(e, this.stats(t))
          );
        });
      const source = wells.sort(
          (a, b) => api.dist(route, a.blackHole) - api.dist(route, b.blackHole),
        )[0],
        q = source?.blackHole;
      if (q)
        this.slowEnemy(e, e.kind === "boss" ? 0.8 : e.miniboss ? 0.5 : 0, 0.16);
      const result = enemy.call(this, e, dt);
      if (e.dead) return result;
      const base = api.position(this.arena, e.lane, e.progress);
      const weight = q
          ? (e.kind === "boss" ? 0.12 : e.miniboss ? 0.4 : 0.86) *
            Math.min(1, (this.time - q.start) / 0.65)
          : 0,
        tx = q ? (q.x - base.x) * weight : 0,
        ty = q ? (q.y - base.y) * weight : 0,
        blend = 1 - Math.exp(-dt * (q ? 6 : 9));
      if (q || Math.abs(e.gravityX || 0) + Math.abs(e.gravityY || 0) > 0.05) {
        e.gravityX = (e.gravityX || 0) + (tx - (e.gravityX || 0)) * blend;
        e.gravityY = (e.gravityY || 0) + (ty - (e.gravityY || 0)) * blend;
        e.x = base.x + e.gravityX;
        e.y = base.y + e.gravityY;
        e.gravityActive = !!q;
        e.gravityAngle = q
          ? Math.atan2(q.y - e.y, q.x - e.x)
          : e.gravityAngle || 0;
      } else {
        e.gravityX = 0;
        e.gravityY = 0;
        e.gravityActive = false;
      }
      return result;
    };
    Game.prototype.beginWreck = function (t, e) {
      wreck.call(this, t, e);
      if (!t.swing) return;
      t.wreckSwings = (t.wreckSwings || 0) + 1;
      t.swing.direction = t.wreckSwings % 2 ? 1 : -1;
      t.swing.counted = false;
    };
    Game.prototype.updateCurio = function (t, dt) {
      const before = t.swing?.hitIds.length || 0,
        swing = t.swing;
      curio.call(this, t, dt);
      if (
        t.kind !== "wrecking-ball" ||
        !swing ||
        swing.counted ||
        swing.hitIds.length <= before
      )
        return;
      swing.counted = true;
      t.wreckKickAt = this.time;
      if (t.level < 3) return;
      t.wreckHits = (t.wreckHits || 0) + 1;
      if (t.wreckHits % 3 !== 0) return;
      const at = root.GridCurios?.swingPose(t, this.time) || {
          x: swing.px,
          y: swing.py,
        },
        s = this.stats(t),
        radius = C * (t.level >= 6 ? 1.55 : 1.15);
      t.groundbreaker = {
        x: at.x,
        y: at.y,
        start: this.time,
        until: this.time + 1.15,
        radius,
      };
      for (const e of this.enemies)
        if (
          this.visibleTo(e, s) &&
          api.dist(e, at) < radius &&
          api.dist(e, t) < s.range + C * 0.5
        ) {
          this.hit(e, s.damage * 0.5, t.owner, true, t);
          if (!e.dead) this.slowEnemy(e, 0.8, 0.7);
        }
      this.emit("impact", {
        x: at.x,
        y: at.y,
        color: "#d5b28a",
        family: "wrecking-ball",
      });
    };
    Game.prototype.finishWave = function () {
      const result = finishWave.call(this);
      for (const t of this.towers) {
        if (t.graveStrike) t.graveStrike.hit = true;
        if (t.lastRites) t.lastRites.visualOnly = true;
        if (t.blackHole) t.blackHole.visualOnly = true;
      }
      return result;
    };
  }
  function migrate(g, raw) {
    if (raw.release439Revision) return;
    for (const t of raw.towers || [])
      if (removed.includes(t.kind) && Number.isFinite(t.spent)) {
        if (g.invasion && t.aiControlled) g.invasion.bank += t.spent;
        else g.addCash(t.spent, t.owner, false, false);
      }
    for (const t of g.towers) {
      if (t.kind === "reaper") {
        t.swingAt = 0;
        t.reapCutAt = 0;
        delete t.reapSite;
        delete t.lifeThreads;
      }
      if (t.kind === "rift-lantern" && t.spectacle) {
        t.spectacle.active = null;
        t.spectacle.events = t.spectacle.events.filter(
          (e) =>
            ![
              "claw",
              "razor",
              "razorbug",
              "guillotine",
              "orbit",
              "collapse",
            ].includes(e.type),
        );
      }
    }
    g.chasms = [];
    for (const e of g.enemies) {
      delete e.mantisMarkedUntil;
      delete e.chasmPullUntil;
      delete e.chasmGrabAt;
    }
    if (g.invasion) {
      g.invasion.pool = g.invasion.pool.filter((k) => apiDef(k));
      if (!g.invasion.pool.length) g.invasion.pool = ["scout", "cannon"];
    }
    g.release439Revision = 1;
  }
  const apiDef = (k) => !!root.GridDefense?.DEF[k];
  function validTower(t) {
    for (const k of ["cleaveNext", "wreckSwings", "wreckHits"])
      if (t[k] !== undefined && (!Number.isSafeInteger(t[k]) || t[k] < 0))
        return false;
    if (t.cleaveNext > 2) return false;
    for (const k of ["lastCleaveAt", "wreckKickAt"])
      if (t[k] !== undefined && !Number.isFinite(t[k])) return false;
    for (const key of ["holeCharge", "ritesCharge"])
      if (
        t[key] &&
        (!finite(t[key], ["x", "y", "range", "damage"]) ||
          t[key].range <= 0 ||
          t[key].damage < 0 ||
          typeof t[key].target !== "string")
      )
        return false;
    const strike = t.graveStrike;
    if (
      strike &&
      (!finite(strike, [
        "start",
        "at",
        "until",
        "step",
        "angle",
        "range",
        "damage",
        "arc",
      ]) ||
        ![0, 1, 2].includes(strike.step) ||
        typeof strike.hit !== "boolean" ||
        strike.at < strike.start ||
        strike.until < strike.at ||
        strike.until - strike.start > 1 ||
        strike.damage < 0 ||
        strike.range <= 0)
    )
      return false;
    const rites = t.lastRites;
    if (
      rites &&
      (!finite(rites, [
        "x",
        "y",
        "range",
        "damage",
        "start",
        "dropAt",
        "until",
        "radius",
      ]) ||
        rites.range <= 0 ||
        rites.radius <= 0 ||
        rites.damage < 0 ||
        rites.until < rites.dropAt ||
        rites.until - rites.start > 2.11 ||
        typeof rites.dropped !== "boolean" ||
        (rites.visualOnly !== undefined &&
          typeof rites.visualOnly !== "boolean") ||
        !Array.isArray(rites.targets) ||
        rites.targets.length > 12 ||
        !rites.targets.every((k) => typeof k === "string"))
    )
      return false;
    const hole = t.blackHole;
    if (
      hole &&
      (!finite(hole, [
        "x",
        "y",
        "range",
        "damage",
        "start",
        "collapseAt",
        "until",
        "pulseAt",
        "radius",
      ]) ||
        hole.damage < 0 ||
        hole.range <= 0 ||
        hole.radius <= 0 ||
        hole.radius > C * 2.4 ||
        hole.collapseAt < hole.start ||
        hole.until < hole.collapseAt ||
        hole.until - hole.start > 6.31 ||
        typeof hole.collapsed !== "boolean" ||
        typeof hole.visualOnly !== "boolean")
    )
      return false;
    if (
      t.groundbreaker &&
      (!finite(t.groundbreaker, ["x", "y", "start", "until", "radius"]) ||
        t.groundbreaker.radius <= 0 ||
        t.groundbreaker.until - t.groundbreaker.start > 1.16)
    )
      return false;
    return (
      t.swing?.direction === undefined || [-1, 1].includes(t.swing.direction)
    );
  }
  function validSave(d) {
    return (
      !d.enemies ||
      d.enemies.every(
        (e) =>
          ["gravityX", "gravityY", "gravityAngle"].every(
            (k) => e[k] === undefined || Number.isFinite(e[k]),
          ) &&
          (e.gravityActive === undefined ||
            typeof e.gravityActive === "boolean"),
      )
    );
  }
  const api = { removed, configure, install, migrate, validTower, validSave };
  root.GridAftermath = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
