(function (root) {
  "use strict";
  const C = 48;
  const removed = [
    "sandcastle",
    "paperwright",
    "paint-mixer",
    "pressure-chef",
    "domino-depot",
    "gravity-press",
    "jack-in-the-box",
    "vacuum-works",
    "stitchwitch",
    "pinball",
    "mycelium",
  ];
  function configure(towers) {
    for (let i = towers.length - 1; i >= 0; i--)
      if (removed.includes(towers[i].id)) towers.splice(i, 1);
    const find = (k) => towers.find((d) => d.id === k);
    find("cathedral-bell").price *= 0.9;
    find("boxer").damage *= 1.25;
    find("boxer").rate *= 0.8;
    find("ranger").range *= 1.1;
    find("ranger").desc +=
      " Stags cause bleeding impales; bears add a heavy maul.";
    find("boxer").desc +=
      " Flurries strike every enemy in reach. Periodic KO stuns ordinary enemies for 3–5 seconds.";
    find("boxer").upgrades[0].note =
      "Fast punches deal 11–29 damage before later upgrades.";
    find("scrap-magnet").desc =
      "Strips armor and launches high-speed piercing metal. From level 5, occasionally lifts and throws a normal ground enemy, instantly killing it on impact. Bosses and minibosses cannot be grabbed.";
    find("scrap-magnet").upgrades[4].note =
      "Occasionally captures and throws an ordinary enemy, with a long recovery between captures.";
    find("beekeeper").desc +=
      " From level 4, grows small damaging hives. Mastery unlocks Queen Bee, which consumes those hives for a giant royal attack.";
    find("beekeeper").passiveText =
      "PASSIVE · NECTAR & HIVES · MAX ABILITY: QUEEN BEE";
    find("beekeeper").upgrades[3].note =
      "Grows up to four small damaging hives on the local path.";
    find("beekeeper").upgrades[5].note =
      "Queen Bee consumes all spawned hives and emerges to deal massive damage within range.";
    find("photocopier").damage *= 2;
    find("photocopier").rate *= 0.5;
    find("photocopier").desc =
      "Rapid, heavy scanning attacks consume ink. The cartridge automatically refills for three seconds when empty; refill early from the tower panel. Every fourth scan prints a weak copy, including bosses at mastery.";
    Object.assign(find("beekeeper"), {
      activeAbility: true,
      ability: "Queen Bee",
      abilityText:
        "Consumes the spawned hives to summon a giant queen for massive local damage.",
      abilityLevel: 6,
      abilityWave: 12,
      cooldown: 65,
    });
  }
  function install(Game, api) {
    const oldUnlock = Game.prototype.abilityUnlocked;
    Game.prototype.abilityUnlocked = function (t) {
      return !!t?.necromancer || oldUnlock.call(this, t);
    };
    const oldStats = Game.prototype.stats,
      oldCollection = Game.prototype.fireCollection,
      oldAbility = Game.prototype.signatureAbility,
      oldFire = Game.prototype.fire,
      oldUpdateEnemy = Game.prototype.updateEnemy;
    Game.prototype.stats = function (t, ...args) {
      const s = oldStats.call(this, t, ...args);
      if (t.necromancer) {
        s.damage *= 2.8;
        s.rate *= 0.58;
        s.range *= 1.65;
        s.air = true;
        s.hidden = true;
        s.pierce = true;
      }
      return s;
    };
    Game.prototype.fire = function (t) {
      if (t.necromancer) {
        if (t.evolving || t.stunUntil > this.time) return;
        const s = this.stats(t),
          e = this.targets(t, s)[0];
        if (!e) return;
        t.angle = Math.atan2(e.y - t.y, e.x - t.x);
        this.specialShot(t, e, { ...s, color: "#a7e4ba" }, 1, 0.25);
        t.fireAt = this.time + s.rate;
        t.soulShotAt = this.time;
        return;
      }
      return oldFire.call(this, t);
    };
    Game.prototype.fireCollection = function (t) {
      if (t.stunUntil > this.time || t.disabledUntil > this.time) return;
      if (t.kind === "photocopier") {
        t.ink ??= this.inkCapacity(t);
        if (t.inkRefillUntil > this.time) return;
        if (t.ink <= 0) {
          this.refillInk(t.owner, t);
          return;
        }
        if (this.targets(t, this.stats(t)).length) t.ink--;
      }
      return oldCollection.call(this, t);
    };
    Game.prototype.signatureAbility = function (id, t) {
      if (t.kind === "beekeeper") {
        const s = this.stats(t),
          e = this.targets(t, s)[0];
        if (!e) return { ok: false, reason: "No target in range." };
        if (!t.hives?.length)
          return { ok: false, reason: "Wait for the colony to grow a hive." };
        t.queen = {
          start: this.time,
          emerge: this.time + 1.4,
          until: this.time + 7.4,
          x: t.x,
          y: t.y,
          damage: s.damage * (4 + t.hives.length * 2),
          pulseAt: this.time + 1.4,
        };
        t.hives = [];
        t.hiveAt = this.time + 18;
        t.abilityReady = this.time + 65;
        this.emit("ability", { x: t.x, y: t.y, kind: t.kind });
        return { ok: true };
      }
      if (t.necromancer) {
        const e = this.targets(t, this.stats(t))[0];
        if (!e) return { ok: false, reason: "No target in range." };
        this.spawnUndead(t, 6);
        t.abilityReady = this.time + 40;
        t.necroRitualAt = this.time;
        for (const q of this.targets(t, this.stats(t)))
          this.hit(q, this.stats(t).damage * 3, t.owner, true, t);
        return { ok: true };
      }
      return oldAbility.call(this, id, t);
    };
    Game.prototype.updateEnemy = function (e, dt) {
      if (e.animalBleedUntil > this.time)
        this.hit(e, (e.animalBleed || 0) * dt, e.animalBleedOwner, true);
      if (e.dead) return;
      return oldUpdateEnemy.call(this, e, dt);
    };
    Object.assign(Game.prototype, {
      inkCapacity(t) {
        return 16 + t.level * 4;
      },
      refillInk(id, t) {
        if (!t || t.kind !== "photocopier" || !this.canControl(id, t))
          return { ok: false, reason: "Select a Photocopier." };
        if (t.inkRefillUntil > this.time)
          return { ok: false, reason: "Already refilling." };
        if ((t.ink ?? this.inkCapacity(t)) >= this.inkCapacity(t))
          return { ok: false, reason: "Ink is full." };
        t.inkRefillUntil = this.time + 3;
        t.fireAt = Math.max(t.fireAt, t.inkRefillUntil);
        return { ok: true };
      },
      canEvolve(id, t) {
        return !!(
          t &&
          t.kind === "reaper" &&
          !t.mimic &&
          !t.necromancer &&
          !t.evolving &&
          t.level >= 6 &&
          (t.towerKills ?? t.harvested ?? 0) >= 30 &&
          this.evolutionEquipped?.[t.owner] &&
          this.canControl(id, t) &&
          !this.evolutionScene
        );
      },
      evolve(id, t) {
        if (!this.canEvolve(id, t))
          return {
            ok: false,
            reason:
              "Equip Necromancer in the almanac, then reach Reaper level 6 and 30 kills.",
          };
        t.evolving = true;
        this.evolutionScene = { towerId: t.id, owner: t.owner, remaining: 4.2 };
        return { ok: true };
      },
      finishEvolution() {
        const t = this.towers.find(
          (t) => t.id === this.evolutionScene?.towerId,
        );
        if (t) {
          t.evolving = false;
          t.necromancer = true;
          t.evolvedAt = this.time;
          t.abilityReady = this.time;
          t.necroSpawnAt = this.time + 1;
        }
        this.evolutionScene = null;
      },
      spawnUndead(t, count) {
        const s = this.stats(t),
          e = this.targets(t, s)[0];
        if (!e) return;
        for (
          let i = 0;
          i < count &&
          this.devices.length < 32 &&
          this.devices.filter((p) => p.necro && p.sourceId === t.id).length < 8;
          i++
        ) {
          const p = this.spawnReinforcement(
            t,
            { ...s, damage: s.damage * 0.32 },
            e.lane,
            "trooper",
            i * 0.12,
            e.progress,
          );
          if (!p) break;
          p.necro = true;
          p.hp = p.maxHp = 8;
          p.range = C * 2;
          p.rate = 0.6;
          p.until = this.time + 14;
          p.leashX = t.x;
          p.leashY = t.y;
          p.leash = s.range;
          p.air = true;
          p.hidden = true;
        }
      },
      updateProgression(t, dt) {
        const s = this.stats(t),
          stopped = t.stunUntil > this.time || t.disabledUntil > this.time;
        if (t.kind === "photocopier") {
          t.ink ??= this.inkCapacity(t);
          if (t.inkRefillUntil && t.inkRefillUntil <= this.time) {
            t.ink = this.inkCapacity(t);
            t.inkRefillUntil = 0;
          }
          if (t.ink <= 0 && !t.inkRefillUntil) this.refillInk(t.owner, t);
        }
        if (t.necromancer && !stopped) {
          t.necroSpawnAt ??= this.time + 8;
          if (t.necroSpawnAt <= this.time) {
            this.spawnUndead(t, 2);
            t.necroSpawnAt = this.time + 8;
          }
        }
        if (stopped) return;
        if (t.kind === "boxer") {
          t.koAt ??= this.time + 14;
          if (t.koAt <= this.time && this.targets(t, s).length) {
            t.koAt = this.time + 16;
            t.koFlashAt = this.time;
            for (const e of this.targets(t, s))
              if (e.kind !== "boss" && !e.miniboss) {
                const duration = 3 + this.towerRandom(t) * 2;
                e.koUntil = this.time + duration;
                e.stunUntil = Math.max(e.stunUntil, e.koUntil);
                e.koStart = this.time;
              }
          }
        }
        if (t.kind === "beekeeper" && t.level >= 4) {
          t.hives ??= [];
          t.hiveAt ??= this.time + 6;
          if (
            t.hiveAt <= this.time &&
            t.hives.length < 4 &&
            !t.queen &&
            this.targets(t, s).length
          ) {
            const sites = this.arena.paths
              .flatMap((p, lane) =>
                p.cells.map((q, i) => ({
                  x: (q.c + 0.5) * C,
                  y: (q.r + 0.5) * C,
                  lane,
                  progress: i * C,
                })),
              )
              .filter(
                (q) =>
                  api.dist(q, t) < s.range &&
                  api.dist(q, t) > C * 0.6 &&
                  !t.hives.some((h) => api.dist(q, h) < C),
              );
            if (sites.length) {
              const h = sites[Math.floor(this.towerRandom(t) * sites.length)];
              t.hives.push({ ...h, start: this.time, pulseAt: this.time });
            }
            t.hiveAt = this.time + 9;
          }
          for (const h of t.hives)
            if (h.pulseAt <= this.time) {
              h.pulseAt = this.time + 0.5;
              for (const e of this.enemies)
                if (
                  this.visibleTo(e, s) &&
                  api.dist(e, h) < C * 0.8 &&
                  api.dist(e, t) < s.range
                )
                  this.hit(e, s.damage * 0.12, t.owner, true, t);
            }
          if (t.queen) {
            const q = t.queen,
              e = this.targets(t, s)[0];
            if (this.time >= q.emerge && e) {
              q.x += (e.x - q.x) * Math.min(1, dt * 4);
              q.y += (e.y - q.y) * Math.min(1, dt * 4);
              if (q.pulseAt <= this.time) {
                q.pulseAt = this.time + 0.7;
                for (const v of this.targets(t, s))
                  if (api.dist(v, q) < C * 1.7)
                    this.hit(v, q.damage, t.owner, true, t);
              }
            }
            if (q.until <= this.time) t.queen = null;
          }
        }
        if (t.kind === "scrap-magnet" && t.level >= 5) {
          t.enemyMagnetAt ??= this.time + 24;
          if (t.magnetToss) {
            const q = t.magnetToss,
              e = this.enemies.find((e) => e.id === q.id && !e.dead);
            if (this.time >= q.at && !q.done) {
              q.done = true;
              if (e && api.dist(e, t) < s.range)
                this.hit(e, e.hp + e.shield + 1, t.owner, true, t, true);
              for (const v of this.targets(t, s))
                if (v !== e && api.dist(v, q) < C)
                  this.hit(v, s.damage * 2, t.owner, true, t);
            }
            if (q.until <= this.time) t.magnetToss = null;
          }
          if (!t.magnetToss && t.enemyMagnetAt <= this.time) {
            const e = this.targets(t, s).find(
              (e) => e.kind !== "boss" && !e.miniboss && !e.air,
            );
            if (e) {
              t.magnetToss = {
                id: e.id,
                kind: e.kind,
                look: e.look,
                x: e.x,
                y: e.y,
                start: this.time,
                at: this.time + 1.2,
                until: this.time + 1.7,
                done: false,
              };
              e.stunUntil = Math.max(e.stunUntil, this.time + 1.3);
              e.magnetLiftUntil = this.time + 1.2;
              t.enemyMagnetAt = this.time + 26 + this.towerRandom(t) * 8;
            }
          }
        }
      },
    });
  }
  function validState(t) {
    for (const k of [
      "ink",
      "inkRefillUntil",
      "towerKills",
      "koAt",
      "enemyMagnetAt",
      "necroSpawnAt",
    ])
      if (t[k] !== undefined && (!Number.isFinite(t[k]) || t[k] < 0))
        return false;
    if (t.ink !== undefined && t.ink > 16 + t.level * 4) return false;
    if (t.towerKills !== undefined && !Number.isSafeInteger(t.towerKills))
      return false;
    if (t.evolving !== undefined && typeof t.evolving !== "boolean")
      return false;
    if (t.necromancer !== undefined && typeof t.necromancer !== "boolean")
      return false;
    if (
      t.hives &&
      (!Array.isArray(t.hives) ||
        t.hives.length > 4 ||
        !t.hives.every((h) =>
          ["x", "y", "start", "pulseAt"].every((k) => Number.isFinite(h[k])),
        ))
    )
      return false;
    if (
      t.queen &&
      !["start", "emerge", "until", "x", "y", "damage", "pulseAt"].every((k) =>
        Number.isFinite(t.queen[k]),
      )
    )
      return false;
    if (
      t.magnetToss &&
      !["x", "y", "start", "at", "until"].every((k) =>
        Number.isFinite(t.magnetToss[k]),
      )
    )
      return false;
    return true;
  }
  const api = { removed, configure, install, validState };
  root.GridProgression = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
