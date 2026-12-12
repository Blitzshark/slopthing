(function (root) {
  "use strict";
  const C = 48,
    make = (
      id,
      name,
      price,
      damage,
      rate,
      range,
      color,
      names,
      notes,
      ability,
    ) => ({
      id,
      name,
      price,
      damage,
      rate,
      range,
      color,
      air: false,
      family: id,
      variant: 0,
      base: "tdPlate",
      gun: "tdScout",
      rarity: "legendary",
      unlock: 650,
      tag: id === "gearspider" ? "WEB / TRAPS" : "CRYSTAL / RESONANCE",
      activeAbility: true,
      passive: false,
      abilityLevel: 6,
      abilityWave: 12,
      cooldown: 48,
      ability,
      abilityText: notes[5],
      upgrades: names.map((name, i) => ({ name, note: notes[i] })),
      desc: notes[0] + " " + notes[2],
    });
  const definitions = [
    make(
      "gearspider",
      "Gearspider",
      850,
      23,
      1.4,
      3.3,
      "#bcc8a0",
      [
        "Clockwork Brood",
        "Silk Canister",
        "Road Weaver",
        "Eight Eyes",
        "Anchor Legs",
        "Silk Cathedral",
      ],
      [
        "An articulated spider fires slowing silk bolts.",
        "Stronger silk and longer reach.",
        "Weaves up to three traps on nearby road tiles. Each trap catches one enemy.",
        "Optics detect hidden enemies.",
        "Faster silk weaving and tougher capture threads.",
        "Silk Cathedral: casts a large woven field near the target, repeatedly binding and damaging enemies inside for six seconds.",
      ],
      "Silk Cathedral",
    ),
    make(
      "geode-heart",
      "Geode Heart",
      1750,
      66,
      2.1,
      3.8,
      "#e2a6c7",
      [
        "Living Quartz",
        "Faceted Crown",
        "Resonant Core",
        "Prismatic Growth",
        "Crystal Grove",
        "Shatterstar",
      ],
      [
        "A living crystal launches heavy splinters.",
        "Larger crystal facets increase damage.",
        "Every fifth hit releases a local crystal eruption.",
        "Splinter optics target flying enemies.",
        "Eruptions gain a wider radius and more damage.",
        "Shatterstar: grows six marked crystal spires beneath nearby enemies, then detonates them in sequence.",
      ],
      "Shatterstar",
    ),
  ];
  const ids = definitions.map((d) => d.id);
  function install(Game, api) {
    const fire = Game.prototype.fire,
      update = Game.prototype.updateProgression,
      ability = Game.prototype.signatureAbility,
      finish = Game.prototype.finishWave;
    Game.prototype.fire = function (t) {
      if (!ids.includes(t.kind)) return fire.call(this, t);
      const q = this.frontierState(t),
        s = this.stats(t),
        e = this.targets(t, s)[0];
      if (!e || t.stunUntil > this.time || t.disabledUntil > this.time) {
        t.fireAt = this.time + 0.15;
        return;
      }
      t.angle = Math.atan2(e.y - t.y, e.x - t.x);
      q.attackAt = this.time;
      t.fireAt = this.time + s.rate;
      this.frontierEvent(
        t,
        t.kind === "gearspider" ? "silk" : "crystal",
        e,
        0.3,
        s.damage,
      );
      this.emit("shot", { kind: t.kind, x: t.x, y: t.y });
    };
    Game.prototype.signatureAbility = function (id, t) {
      if (!ids.includes(t.kind)) return ability.call(this, id, t);
      const q = this.frontierState(t),
        s = this.stats(t),
        targets = this.targets(t, s);
      if (q.active) return { ok: false, reason: "Ability is still active." };
      if (!targets.length) return { ok: false, reason: "No enemies in range." };
      const e = targets[0];
      q.active = {
        start: this.time,
        until: this.time + (t.kind === "gearspider" ? 6 : 3.4),
        x: e.x,
        y: e.y,
        pulseAt: this.time + 0.7,
      };
      if (t.kind === "geode-heart")
        for (let i = 0; i < 6; i++)
          this.frontierEvent(
            t,
            "spire",
            targets[i % targets.length],
            0.9 + i * 0.32,
            s.damage * 2.5,
          );
      t.abilityReady = this.time + 48;
      this.emit("ability", { kind: t.kind, x: t.x, y: t.y });
      return { ok: true };
    };
    Game.prototype.updateProgression = function (t, dt) {
      update.call(this, t, dt);
      if (ids.includes(t.kind)) this.updateFrontier(t, dt);
    };
    Game.prototype.finishWave = function () {
      const r = finish.call(this);
      for (const t of this.towers)
        if (t.frontier) {
          t.frontier.events = [];
          t.frontier.traps = [];
          t.frontier.active = null;
        }
      return r;
    };
    Object.assign(Game.prototype, {
      frontierState(t) {
        return (t.frontier ??= {
          attackAt: -10,
          charge: 0,
          trapAt: this.time + 4,
          events: [],
          traps: [],
          active: null,
        });
      },
      frontierEvent(t, type, e, delay, damage) {
        const q = this.frontierState(t);
        if (q.events.length >= 24) return;
        q.events.push({
          id: ++this.serial,
          type,
          target: e.id,
          x: e.x,
          y: e.y,
          start: this.time,
          at: this.time + delay,
          until: this.time + delay + 0.6,
          damage,
          hit: false,
        });
      },
      updateFrontier(t, dt) {
        const q = this.frontierState(t),
          s = this.stats(t);
        q.events = q.events.filter((e) => e.until > this.time);
        q.traps = q.traps.filter((e) => e.until > this.time && !e.hit);
        if (t.stunUntil > this.time || t.disabledUntil > this.time) {
          q.active = null;
          return;
        }
        for (const event of q.events) {
          if (event.hit) continue;
          const e = this.enemies.find((v) => v.id === event.target && !v.dead);
          if (e && event.type !== "spire" && event.at - this.time > 0.05) {
            event.x = e.x;
            event.y = e.y;
          }
          if (event.at > this.time) continue;
          event.hit = true;
          if (event.type === "spire") {
            for (const v of this.enemies)
              if (
                this.visibleTo(v, s) &&
                api.dist(v, t) < s.range &&
                api.dist(v, event) < C * 1.05
              )
                this.hit(v, event.damage, t.owner, true, t);
          } else if (e && this.visibleTo(e, s) && api.dist(e, t) < s.range) {
            this.hit(e, event.damage, t.owner, s.pierce, t);
            if (t.kind === "gearspider" && !e.dead) this.slowEnemy(e, 0.7, 1.5);
            if (t.kind === "geode-heart" && t.level >= 3) {
              q.charge++;
              if (q.charge >= 5) {
                q.charge = 0;
                q.eruptAt = this.time;
                for (const v of this.enemies)
                  if (
                    this.visibleTo(v, s) &&
                    api.dist(v, t) < s.range &&
                    api.dist(v, event) < C * (t.level >= 5 ? 1.25 : 0.9)
                  )
                    this.hit(v, s.damage * 1.2, t.owner, true, t);
              }
            }
          }
        }
        if (t.kind === "gearspider" && t.level >= 3) {
          if (q.trapAt <= this.time && q.traps.length < 3) {
            const target = this.targets(t, s)[0];
            if (target) {
              const pos = api.position(
                this.arena,
                target.lane,
                Math.max(0, target.progress + C * 0.8),
              );
              if (
                api.dist(pos, t) < s.range &&
                !q.traps.some((v) => api.dist(v, pos) < C * 0.8)
              )
                q.traps.push({
                  ...pos,
                  start: this.time,
                  until: this.time + 12,
                  hit: false,
                });
            }
            q.trapAt = this.time + (t.level >= 5 ? 3 : 5);
          }
          for (const trap of q.traps) {
            const e = this.enemies.find(
              (v) => this.visibleTo(v, s) && !v.air && api.dist(v, trap) < 22,
            );
            if (e) {
              trap.hit = true;
              this.hit(e, s.damage * 0.8, t.owner, true, t);
              this.slowEnemy(e, 0.5, 2);
              if (e.kind !== "boss")
                e.stunUntil = Math.max(e.stunUntil, this.time + 0.4);
            }
          }
        }
        const a = q.active;
        if (!a) return;
        if (a.until <= this.time) {
          q.active = null;
          return;
        }
        if (t.kind === "gearspider" && a.pulseAt <= this.time) {
          for (const e of this.enemies)
            if (
              this.visibleTo(e, s) &&
              api.dist(e, t) < s.range &&
              api.dist(e, a) < C * 1.7
            ) {
              this.hit(e, s.damage * 0.55, t.owner, true, t);
              this.slowEnemy(e, 0.45, 1);
              if (e.kind !== "boss")
                e.stunUntil = Math.max(e.stunUntil, this.time + 0.25);
            }
          a.pulseAt = this.time + 0.6;
        }
      },
    });
  }
  function validTower(t) {
    const q = t.frontier;
    if (q === undefined) return true;
    if (
      !q ||
      !["attackAt", "charge", "trapAt"].every((k) => Number.isFinite(q[k])) ||
      q.charge < 0 ||
      q.charge > 5
    )
      return false;
    if (
      q.active &&
      (!["start", "until", "x", "y", "pulseAt"].every((k) =>
        Number.isFinite(q.active[k]),
      ) ||
        q.active.until - q.active.start > 6.01)
    )
      return false;
    return (
      Array.isArray(q.events) &&
      q.events.length <= 24 &&
      q.events.every(
        (e) =>
          ["silk", "crystal", "spire"].includes(e.type) &&
          ["id", "x", "y", "start", "at", "until", "damage"].every((k) =>
            Number.isFinite(e[k]),
          ) &&
          typeof e.hit === "boolean" &&
          typeof e.target === "string" &&
          e.damage >= 0,
      ) &&
      Array.isArray(q.traps) &&
      q.traps.length <= 3 &&
      q.traps.every(
        (e) =>
          ["x", "y", "start", "until"].every((k) => Number.isFinite(e[k])) &&
          typeof e.hit === "boolean",
      )
    );
  }
  root.GridFrontier = { definitions, ids, install, validTower };
  if (typeof module !== "undefined" && module.exports)
    module.exports = root.GridFrontier;
})(globalThis);
