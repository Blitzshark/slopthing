(function (root) {
  "use strict";
  const C = 48;
  const base = (
    id,
    name,
    price,
    damage,
    rate,
    range,
    air,
    color,
    rarity,
    tag,
    ability,
    names,
    notes,
    desc,
  ) => ({
    id,
    name,
    price,
    upgradePrice: price,
    unlock: rarity === "legendary" ? 650 : 380,
    damage,
    rate,
    range,
    air,
    color,
    rarity,
    tag,
    family: id,
    variant: 0,
    base: "tdPlate",
    gun: "tdScout",
    activeAbility: true,
    passive: false,
    ability,
    abilityLevel: 6,
    abilityWave: 12,
    cooldown: 55,
    abilityText: notes[5],
    upgrades: names.map((name, i) => ({ name, note: notes[i] })),
    desc,
  });
  const definitions = [
    base(
      "gargoyle",
      "Gargoyle",
      1500,
      88,
      2.05,
      3.6,
      true,
      "#bd9e8a",
      "legendary",
      "PERCH / FEATHERS / DIVE",
      "Petrifying Gaze",
      [
        "Watchstone",
        "Razor Plumes",
        "Living Wings",
        "Obsidian Talons",
        "Dread Roost",
        "Midnight Sentinel",
      ],
      [
        "Casts heavy stone feathers from its perch.",
        "Sharper feathers and hidden detection.",
        "Every ten seconds, swoops onto a local cluster, then returns.",
        "More dive damage and wider wing strikes.",
        "Faster dives and a second feather per volley.",
        "Petrifying Gaze inflicts Fear: 40% slower movement and 25% increased damage taken for four seconds. Affect 50 different enemies with this tower’s Petrifying Gaze to ultra evolve.",
      ],
      "A winged stone guardian launches carved feathers. From level 3, periodically dives into enemies within its home range, then returns to its perch. Can ultra evolve into Obsidian Regent.",
    ),
  ];
  const ids = definitions.map((d) => d.id);
  function configure(towers) {
    const find = (k) => towers.find((t) => t.id === k);
    find("driller").damage *= 1.08;
    find("bubbleworks").damage *= 1.22;
    find("bubbleworks").desc +=
      " From level 2, periodically spits a fast spurt of small damaging bubbles.";
    find("bubbleworks").upgrades[1].note +=
      " Unlocks a spurt of five small damaging bubbles every six seconds.";
  }
  function install(Game, api) {
    const oldUnlock = Game.prototype.abilityUnlocked,
      oldFire = Game.prototype.fire,
      oldUpdate = Game.prototype.updateProgression,
      oldAbility = Game.prototype.signatureAbility,
      oldStats = Game.prototype.stats,
      oldCan = Game.prototype.canEvolve,
      oldEvolve = Game.prototype.evolve,
      oldFinish = Game.prototype.finishEvolution,
      oldFinishWave = Game.prototype.finishWave;
    Game.prototype.finishWave = function () {
      const result = oldFinishWave.call(this);
      for (const t of this.towers) {
        if (t.kind === "gargoyle") {
          t.dive = null;
          t.stoneGaze = null;
          t.regentSlash = null;
          if (t.verdict) t.verdict.visualOnly = true;
        }
        if (t.finaleShots) t.finaleShots = [];
      }
      return result;
    };
    Game.prototype.abilityUnlocked = function (t) {
      return !!t?.regent || oldUnlock.call(this, t);
    };
    Game.prototype.stats = function (t, ...args) {
      const s = oldStats.call(this, t, ...args);
      if (t.regent) {
        s.damage *= 2.1;
        s.rate *= 0.8;
        s.range *= 1.2;
        s.hidden = true;
        s.air = true;
        s.pierce = true;
      }
      return s;
    };
    Game.prototype.fire = function (t) {
      if (t.kind !== "gargoyle") return oldFire.call(this, t);
      if (
        t.evolving ||
        t.dive ||
        t.verdictCharging ||
        t.verdict?.until > this.time ||
        t.stoneGaze?.until > this.time ||
        t.stunUntil > this.time ||
        t.disabledUntil > this.time
      )
        return;
      const s = this.stats(t),
        targets = this.targets(t, s),
        e = targets[0];
      if (!e) {
        t.fireAt = this.time + 0.15;
        return;
      }
      t.angle = Math.atan2(e.y - t.y, e.x - t.x);
      t.finaleAttackAt = this.time;
      t.fireAt = this.time + s.rate;
      t.recoilUntil = this.time + 0.2;
      if (t.regent && api.dist(t, e) <= C * 2.1) {
        t.regentSlash = {
          start: this.time,
          at: this.time + 0.22,
          until: this.time + 0.7,
          angle: t.angle,
          range: C * 2.1,
          damage: s.damage * 1.35,
          hit: false,
        };
        return;
      }
      for (const v of targets.slice(0, t.regent ? 3 : t.level >= 5 ? 2 : 1))
        this.finaleShot(t, v, s.damage, "feather", 0.26, s);
    };
    Game.prototype.updateProgression = function (t, dt) {
      oldUpdate.call(this, t, dt);
      this.updateFinale(t, dt);
    };
    Game.prototype.signatureAbility = function (id, t) {
      if (t.kind !== "gargoyle") return oldAbility.call(this, id, t);
      if (this.evolutionScene)
        return { ok: false, reason: "Wait for the current cast." };
      if (t.dive)
        return { ok: false, reason: "The guardian is returning to its perch." };
      if (t.stoneGaze?.until > this.time || t.verdict?.until > this.time)
        return { ok: false, reason: "The guardian is still channeling." };
      const s = this.stats(t),
        targets = this.targets(t, s);
      if (!targets.length) return { ok: false, reason: "No enemies in range." };
      if (t.regent) {
        t.verdictCharging = true;
        this.evolutionScene = {
          towerId: t.id,
          owner: t.owner,
          kind: "verdict",
          total: 2.8,
          remaining: 2.8,
        };
      } else {
        t.angle = Math.atan2(targets[0].y - t.y, targets[0].x - t.x);
        t.stoneGaze = {
          start: this.time,
          releaseAt: this.time + 0.65,
          until: this.time + 2.8,
          pulseAt: this.time + 0.65,
          angle: t.angle,
          range: s.range,
          damage: s.damage * 0.55,
          targets: [],
        };
      }
      t.abilityReady = this.time + (t.regent ? 65 : 55);
      this.emit("ability", { kind: t.kind, x: t.x, y: t.y });
      return { ok: true };
    };
    Game.prototype.canEvolve = function (id, t) {
      if (t?.kind !== "gargoyle") return oldCan.call(this, id, t);
      return !!(
        !t.mimic &&
        !t.regent &&
        !t.evolving &&
        !t.dive &&
        !(t.stoneGaze?.until > this.time) &&
        t.level >= 6 &&
        this.canControl(id, t) &&
        !this.evolutionScene &&
        (this._previewUnlimitedAbilities || (t.petrifiedCount || 0) >= 50)
      );
    };
    Game.prototype.evolve = function (id, t) {
      if (t?.kind !== "gargoyle") return oldEvolve.call(this, id, t);
      if (!this.canEvolve(id, t))
        return {
          ok: false,
          reason:
            "Reach level 6 and affect 50 different enemies with this tower’s Petrifying Gaze.",
        };
      t.evolving = true;
      this.evolutionScene = {
        towerId: t.id,
        owner: t.owner,
        kind: "regent",
        total: 6,
        remaining: 6,
      };
      return { ok: true };
    };
    Game.prototype.finishEvolution = function () {
      const scene = this.evolutionScene;
      if (!["regent", "verdict"].includes(scene?.kind))
        return oldFinish.call(this);
      const t = this.towers.find((t) => t.id === scene.towerId);
      if (t) {
        if (scene.kind === "regent") this.completeRegent(t);
        else this.releaseObsidianVerdict(t);
      }
      this.evolutionScene = null;
    };
    Object.assign(Game.prototype, {
      completeRegent(t) {
        t.regent = true;
        t.evolving = false;
        t.verdictCharging = false;
        delete t.castPose;
        t.abilityReady = this.time;
        t.diveAt = this.time + 2;
      },
      previewRegent(t, cinematic = false) {
        if (!this._previewUnlimitedAbilities || t?.kind !== "gargoyle")
          return {
            ok: false,
            reason: "Only available in the character preview.",
          };
        t.level = 6;
        t.diveHits = 0;
        t.petrifiedCount = 0;
        t.dive = null;
        t.stoneGaze = null;
        t.verdict = null;
        t.verdictCharging = false;
        if (cinematic) {
          t.regent = false;
          t.evolving = true;
          this.evolutionScene = {
            towerId: t.id,
            owner: t.owner,
            kind: "regent",
            total: 6,
            remaining: 6,
          };
        } else this.completeRegent(t);
        return { ok: true };
      },
      finaleShot(t, e, damage, type, delay, s = this.stats(t)) {
        t.finaleShots ??= [];
        if (t.finaleShots.length >= 40) return;
        t.finaleShots.push({
          id: ++this.serial,
          target: e.id,
          type,
          damage,
          fromX: t.x,
          fromY: t.y,
          toX: e.x,
          toY: e.y,
          start: this.time,
          at: this.time + delay + api.dist(t, e) / 1500,
          air: s.air,
          hidden: s.hidden,
          pierce: s.pierce,
          demonic: !!s.demonic,
        });
      },
      finaleBurst(t, x, y, type, radius) {
        t.finaleBursts ??= [];
        t.finaleBursts.push({
          x,
          y,
          type,
          radius,
          start: this.time,
          until: this.time + (type === "verdict" ? 1.2 : 0.7),
        });
        t.finaleBursts = t.finaleBursts
          .filter((q) => q.until > this.time)
          .slice(-20);
      },
      beginStoneDive(t, e) {
        if (t.dive) return;
        const s = this.stats(t);
        if (api.dist(t, e) > s.range) return;
        t.dive = {
          x: e.x,
          y: e.y,
          start: this.time,
          impactAt: this.time + 0.65,
          until: this.time + 1.8,
          active: false,
          hit: false,
          damage: s.damage * 1.7,
          radius: C * 1.05,
        };
        t.diveAt = this.time + (t.regent ? 7 : t.level >= 5 ? 8 : 10);
      },
      releaseObsidianVerdict(t) {
        t.verdictCharging = false;
        delete t.castPose;
        const s = this.stats(t),
          targets = this.targets(t, s).sort((a, b) => b.hp - a.hp);
        if (!targets.length) return;
        const blades = [];
        for (let i = 0; i < 4; i++) {
          const e = targets[i % targets.length],
            repeat = targets.length < 4,
            offsetX = repeat ? Math.cos((i * Math.PI) / 2) * 22 : 0,
            offsetY = repeat ? Math.sin((i * Math.PI) / 2) * 16 : 0,
            at = this.time + 1.05 + i * 0.55;
          blades.push({
            id: ++this.serial,
            target: e.id,
            x: e.x + offsetX,
            y: e.y + offsetY,
            offsetX,
            offsetY,
            at,
            hit: false,
            final: false,
            radius: C * 1.1,
            damage: s.damage * 2.5,
          });
        }
        const e = targets[0];
        blades.push({
          id: ++this.serial,
          target: e.id,
          x: e.x,
          y: e.y,
          offsetX: 0,
          offsetY: 0,
          at: this.time + 4.2,
          hit: false,
          final: true,
          radius: C * 2.3,
          damage: s.damage * 7,
        });
        t.verdict = {
          start: this.time,
          until: this.time + 5.4,
          range: s.range,
          blades,
          visualOnly: false,
        };
      },
      updateStoneGaze(t) {
        const q = t.stoneGaze;
        if (!q) return;
        if (
          q.until <= this.time ||
          t.stunUntil > this.time ||
          t.disabledUntil > this.time
        ) {
          t.stoneGaze = null;
          return;
        }
        if (q.releaseAt > this.time) return;
        const s = this.stats(t),
          victims = this.enemies.filter((e) => {
            if (!this.visibleTo(e, s) || api.dist(e, t) > q.range) return false;
            const a = Math.atan2(e.y - t.y, e.x - t.x) - q.angle;
            return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.72;
          });
        q.targets = victims.slice(0, 12).map((e) => e.id);
        if (q.pulseAt > this.time) return;
        q.pulseAt = this.time + 0.35;
        for (const e of victims) {
          e.petrifiedBy ??= [];
          if (!e.petrifiedBy.includes(t.id)) {
            e.petrifiedBy.push(t.id);
            t.petrifiedCount = (t.petrifiedCount || 0) + 1;
          }
          e.petrifiedUntil = this.time + 4;
          e.fearUntil = this.time + 4;
          this.slowEnemy(e, e.kind === "boss" ? 0.8 : 0.6, 4);
          this.hit(e, q.damage, t.owner, true, t);
        }
      },
      updateObsidianVerdict(t) {
        const v = t.verdict;
        if (!v) return;
        if (v.until <= this.time) {
          t.verdict = null;
          return;
        }
        if (v.visualOnly) return;
        const s = this.stats(t);
        for (const q of v.blades) {
          if (q.hit) continue;
          const target = this.enemies.find((e) => e.id === q.target && !e.dead);
          if (target && api.dist(target, t) <= v.range) {
            if (q.at - this.time > 0.16) {
              q.x = target.x + q.offsetX;
              q.y = target.y + q.offsetY;
            }
            this.slowEnemy(target, 0.65, 0.2);
          }
          if (q.at > this.time) continue;
          q.hit = true;
          for (const e of this.enemies)
            if (
              this.visibleTo(e, s) &&
              api.dist(e, q) <= q.radius &&
              api.dist(e, t) <= v.range + q.radius
            ) {
              this.hit(e, q.damage, t.owner, true, t);
              if (!e.dead) {
                e.verdictHitUntil = this.time + 0.45;
                e.stunUntil = Math.max(
                  e.stunUntil,
                  this.time +
                    (e.kind === "boss" ? 0.18 : e.miniboss ? 0.35 : 0.75),
                );
              }
            }
          this.finaleBurst(
            t,
            q.x,
            q.y,
            q.final ? "verdict" : "judgement",
            q.radius,
          );
        }
      },
      updateFinale(t, dt) {
        if (t.kind !== "gargoyle" && t.kind !== "bubbleworks") return;
        const stopped = t.stunUntil > this.time || t.disabledUntil > this.time;
        if (t.kind === "bubbleworks" && t.level >= 2 && !stopped) {
          t.spurtAt ??= this.time + 3;
          if (t.spurtAt <= this.time) {
            const s = this.stats(t),
              targets = this.targets(t, s);
            if (targets.length) {
              for (let i = 0; i < 5; i++)
                this.finaleShot(
                  t,
                  targets[i % targets.length],
                  s.damage * 0.18,
                  "suds",
                  0.16 + i * 0.065,
                  s,
                );
              t.spurtAt = this.time + 6;
              t.spurtFlashAt = this.time;
            }
          }
        }
        if (t.kind === "gargoyle") {
          const q = t.regentSlash;
          if (q) {
            if (stopped && !q.hit) t.regentSlash = null;
            else if (!q.hit && q.at <= this.time) {
              q.hit = true;
              const s = this.stats(t);
              for (const e of this.enemies) {
                const a = Math.atan2(e.y - t.y, e.x - t.x) - q.angle;
                if (
                  this.visibleTo(e, s) &&
                  api.dist(e, t) <= q.range &&
                  Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 1.05
                )
                  this.hit(e, q.damage, t.owner, true, t);
              }
            }
            if (q.until <= this.time) t.regentSlash = null;
          }
          this.updateStoneGaze(t);
          this.updateObsidianVerdict(t);
          const channeling =
            t.evolving ||
            t.verdictCharging ||
            t.stoneGaze?.until > this.time ||
            t.verdict?.until > this.time;
          if (t.level >= 3 && !channeling) {
            t.diveAt ??= this.time + 10;
            if (!t.dive && !stopped && t.diveAt <= this.time) {
              const e = this.targets(t, this.stats(t))[0];
              if (e) this.beginStoneDive(t, e);
            }
          }
          if (t.dive) {
            const q = t.dive;
            if (stopped && !q.hit) {
              t.dive = null;
              t.diveAt = this.time + 3;
            } else if (!q.hit && q.impactAt <= this.time) {
              q.hit = true;
              const s = this.stats(t);
              let hits = 0;
              for (const e of this.enemies)
                if (this.visibleTo(e, s) && api.dist(e, q) <= q.radius) {
                  this.hit(e, q.damage, t.owner, true, t);
                  hits++;
                  if (!e.dead) this.slowEnemy(e, 0.6, 1.2);
                }
              t.diveHits = (t.diveHits || 0) + hits;
              this.finaleBurst(
                t,
                q.x,
                q.y,
                t.regent ? "obsidian" : "stone",
                q.radius,
              );
            }
            if (t.dive?.until <= this.time) t.dive = null;
          }
        }
        const flights = t.finaleShots || [];
        for (const q of flights) {
          const e = this.enemies.find((e) => e.id === q.target && !e.dead);
          if (e) {
            q.toX = e.x;
            q.toY = e.y;
          }
          if (q.at > this.time || !e || !this.visibleTo(e, q)) continue;
          this.hit(e, q.damage, t.owner, q.pierce, t);
          if (q.type === "feather") {
            if (t.regent)
              for (const v of this.enemies)
                if (v !== e && this.visibleTo(v, q) && api.dist(v, e) < C * 0.8)
                  this.hit(v, q.damage * 0.45, t.owner, true, t);
            this.finaleBurst(
              t,
              e.x,
              e.y,
              t.regent ? "obsidian" : "feather",
              16,
            );
          } else if (q.type === "suds")
            this.finaleBurst(t, e.x, e.y, "suds", 9);
        }
        t.finaleShots = flights.filter((q) => q.at > this.time);
        if (t.finaleBursts)
          t.finaleBursts = t.finaleBursts.filter((q) => q.until > this.time);
      },
    });
  }
  function migrate(g, raw) {
    g.regentEquipped ??= [false, false];
    if (!raw.release435Revision) {
      for (const t of raw.towers || [])
        if (t.kind === "glassblower" && Number.isFinite(t.spent))
          g.addCash(t.spent, t.owner, false, false);
      for (const e of g.enemies) {
        delete e.glassShell;
        if (e.koUntil > g.time && e.stunUntil === e.koUntil)
          e.stunUntil = g.time;
        delete e.koUntil;
      }
      for (const t of g.towers) {
        delete t.koAt;
        delete t.koFlashAt;
      }
      g.release435Revision = 1;
    }
    if (!raw.release436Revision) {
      for (const t of raw.towers || [])
        if (
          ["dreamcatcher", "ferrofluid"].includes(t.kind) &&
          Number.isFinite(t.spent)
        )
          g.addCash(t.spent, t.owner, false, false);
      for (const e of g.enemies) {
        if (e.dreamSleepUntil > g.time && e.stunUntil === e.dreamSleepUntil)
          e.stunUntil = g.time;
        for (const k of [
          "dreamWake",
          "dreamStacks",
          "dreamStackUntil",
          "dreamSleepUntil",
          "wakeFlashAt",
        ])
          delete e[k];
      }
      for (const t of g.towers) {
        if (t.dive?.active) t.dive = null;
      }
      g.release436Revision = 1;
    }
  }
  function migrate438(g, raw) {
    if (raw.release438Revision) return;
    for (const t of g.towers) {
      if (t.kind === "gargoyle") t.petrifiedCount = 0;
      if (t.kind === "boxer") {
        t.flurryLeft = 0;
        t.flurryUntil = 0;
        t.boxerStrike = null;
        t.flurryAt = g.time + 8;
      }
    }
    g.release438Revision = 1;
  }
  function magnetPose(t, time) {
    const q = t.magnetToss;
    if (!q) return null;
    const f = Math.max(0, Math.min(1, (time - q.start) / (q.at - q.start))),
      angle =
        -Math.PI / 2 + (Math.max(0, Math.min(0.8, f)) - 0.22) * Math.PI * 4,
      orbit = {
        x: t.x + Math.cos(angle) * 34,
        y: t.y - 18 + Math.sin(angle) * 18,
      };
    if (f < 0.22) {
      const n = f / 0.22,
        e = n * n * (3 - 2 * n),
        a = -Math.PI / 2;
      return {
        x: q.x + (t.x + Math.cos(a) * 34 - q.x) * e,
        y: q.y + (t.y - 18 + Math.sin(a) * 18 - q.y) * e,
        phase: "pull",
      };
    }
    if (f < 0.8) return { ...orbit, phase: "orbit" };
    const a = -Math.PI / 2 + (0.8 - 0.22) * Math.PI * 4,
      from = { x: t.x + Math.cos(a) * 34, y: t.y - 18 + Math.sin(a) * 18 },
      n = (f - 0.8) / 0.2;
    return {
      x: from.x + (q.x - from.x) * n,
      y: from.y + (q.y - from.y) * n,
      phase: "throw",
    };
  }
  function transformationPose(progress) {
    const f = Math.max(0, Math.min(1, progress)),
      ease = (x) => {
        x = Math.max(0, Math.min(1, x));
        return x * x * (3 - 2 * x);
      },
      starts = [0.15, 0.3, 0.45, 0.6],
      wings = starts.map((start) => ease((f - start) / 0.12)),
      body = ease((f - 0.72) / 0.17);
    return {
      progress: f,
      starts,
      wings,
      cracks: ease(f / 0.55),
      body,
      stone: 1 - body,
      crown: ease((f - 0.79) / 0.13),
      settle: 1 - 0.85 * ease((f - 0.88) / 0.12),
    };
  }
  function validTower(t) {
    if (t.mirrorAfterglow) {
      const b = t.mirrorAfterglow;
      if (
        !Array.isArray(b.nodes) ||
        b.nodes.length > 4 ||
        !b.nodes.every((id) => typeof id === "string") ||
        !["start", "hitAt", "fadeAt", "fadeUntil"].every((k) =>
          Number.isFinite(b[k]),
        ) ||
        b.idle !== true
      )
        return false;
    }
    for (const b of [t.mirrorBeam, t.mirrorAfterglow])
      if (b) {
        if (
          b.visualPoints !== undefined &&
          (!Array.isArray(b.visualPoints) ||
            b.visualPoints.length > 6 ||
            !b.visualPoints.every(
              (p) => Number.isFinite(p.x) && Number.isFinite(p.y),
            ))
        )
          return false;
        for (const key of ["fadeAt", "fadeUntil"])
          if (b[key] !== undefined && !Number.isFinite(b[key])) return false;
      }

    if (
      t.petrifiedCount !== undefined &&
      (!Number.isSafeInteger(t.petrifiedCount) || t.petrifiedCount < 0)
    )
      return false;
    const slash = t.regentSlash;
    if (
      slash &&
      (!["start", "at", "until", "angle", "range", "damage"].every((k) =>
        Number.isFinite(slash[k]),
      ) ||
        typeof slash.hit !== "boolean" ||
        slash.damage < 0 ||
        slash.range < 0 ||
        slash.until - slash.start > 1)
    )
      return false;

    for (const key of ["regent", "verdictCharging"])
      if (t[key] !== undefined && typeof t[key] !== "boolean") return false;
    if (
      t.diveHits !== undefined &&
      (!Number.isSafeInteger(t.diveHits) || t.diveHits < 0)
    )
      return false;
    for (const [key, max, fields] of [
      [
        "finaleShots",
        40,
        ["id", "damage", "fromX", "fromY", "toX", "toY", "start", "at"],
      ],
      ["finaleBursts", 20, ["x", "y", "radius", "start", "until"]],
    ])
      if (
        t[key] !== undefined &&
        (!Array.isArray(t[key]) ||
          t[key].length > max ||
          !t[key].every((q) => fields.every((k) => Number.isFinite(q[k]))))
      )
        return false;
    if (
      t.dive &&
      !["x", "y", "start", "impactAt", "until", "damage", "radius"].every((k) =>
        Number.isFinite(t.dive[k]),
      )
    )
      return false;
    const q = t.stoneGaze;
    if (
      q &&
      (![
        "start",
        "releaseAt",
        "until",
        "pulseAt",
        "angle",
        "range",
        "damage",
      ].every((k) => Number.isFinite(q[k])) ||
        q.until < q.releaseAt ||
        q.releaseAt < q.start ||
        q.until - q.start > 3 ||
        q.range <= 0 ||
        q.damage < 0 ||
        !Array.isArray(q.targets) ||
        q.targets.length > 12 ||
        !q.targets.every((id) => typeof id === "string"))
    )
      return false;
    const v = t.verdict;
    if (
      v &&
      (!["start", "until", "range"].every((k) => Number.isFinite(v[k])) ||
        v.until < v.start ||
        v.until - v.start > 5.41 ||
        v.range <= 0 ||
        typeof v.visualOnly !== "boolean" ||
        !Array.isArray(v.blades) ||
        v.blades.length < 1 ||
        v.blades.length > 5 ||
        !v.blades.every(
          (b) =>
            [
              "id",
              "x",
              "y",
              "offsetX",
              "offsetY",
              "at",
              "radius",
              "damage",
            ].every((k) => Number.isFinite(b[k])) &&
            typeof b.target === "string" &&
            typeof b.hit === "boolean" &&
            typeof b.final === "boolean" &&
            b.at >= v.start &&
            b.at <= v.until &&
            b.damage >= 0 &&
            b.radius > 0 &&
            b.radius <= C * 2.4,
        ))
    )
      return false;
    return true;
  }
  function validSave(d) {
    if (
      d.regentEquipped !== undefined &&
      (!Array.isArray(d.regentEquipped) ||
        d.regentEquipped.length !== 2 ||
        !d.regentEquipped.every((x) => typeof x === "boolean"))
    )
      return false;
    return (
      !Array.isArray(d.enemies) ||
      d.enemies.every(
        (e) =>
          (e.petrifiedBy === undefined ||
            (Array.isArray(e.petrifiedBy) &&
              e.petrifiedBy.length <= 40 &&
              e.petrifiedBy.every((id) => typeof id === "string"))) &&
          ["petrifiedUntil", "verdictHitUntil", "fearUntil"].every(
            (k) => e[k] === undefined || Number.isFinite(e[k]),
          ),
      )
    );
  }
  const api = {
    definitions,
    ids,
    configure,
    install,
    migrate,
    migrate438,
    validTower,
    validSave,
    magnetPose,
    transformationPose,
  };
  root.GridFinale = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
