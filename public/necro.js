(function (root) {
  "use strict";
  const C = 48,
    EVOLUTION_SECONDS = 6,
    DOMAIN_SECONDS = 30;
  function install(Game, api) {
    const oldStats = Game.prototype.stats,
      oldFire = Game.prototype.fire,
      oldAbility = Game.prototype.signatureAbility,
      oldUpdate = Game.prototype.updateProgression,
      oldEnemy = Game.prototype.updateEnemy,
      oldShot = Game.prototype.specialShot,
      oldDevices = Game.prototype.updateDevices,
      oldLaunch = Game.prototype.launch;
    Game.prototype.stats = function (t, ...args) {
      const s = oldStats.call(this, t, ...args);
      if (this.domainBuffed(t)) {
        s.damage *= 1.35;
        s.demonic = true;
      }
      return s;
    };
    Game.prototype.fire = function (t) {
      if (t.necromancer) return this.beginSoulSlash(t);
      return oldFire.call(this, t);
    };
    Game.prototype.signatureAbility = function (id, t) {
      if (t.necromancer) return this.beginNecroDomain(id, t);
      return oldAbility.call(this, id, t);
    };
    Game.prototype.updateProgression = function (t, dt) {
      oldUpdate.call(this, t, dt);
      if (t.necromancer) this.updateSoulSlash(t, dt);
    };
    Game.prototype.updateEnemy = function (e, dt) {
      if (this.necroDomain?.until > this.time) this.slowEnemy(e, 0.7, 0.15);
      return oldEnemy.call(this, e, dt);
    };
    Game.prototype.specialShot = function (t, ...args) {
      const shot = oldShot.call(this, t, ...args);
      if (shot && (this.domainBuffed(t) || t.demonKind)) {
        shot.demonic = true;
        shot.color = t.demonKind === "imp" ? "#ec7753" : "#9fd78b";
      }
      return shot;
    };
    Game.prototype.launch = function (t, e, s, ...args) {
      const before = this.shots.length,
        result = oldLaunch.call(this, t, e, s, ...args);
      if (this.domainBuffed(t))
        for (let i = before; i < this.shots.length; i++)
          this.shots[i].demonic = true;
      return result;
    };
    Game.prototype.updateDevices = function (dt) {
      oldDevices.call(this, dt);
      const domain = this.necroDomain;
      for (const p of this.devices)
        if (p.demonKind) {
          if (!domain || p.domainId !== domain.id) {
            p.until = this.time;
            continue;
          }
          const nearby = this.enemies.filter(
            (e) => this.visibleTo(e, p) && api.dist(e, p) < C * 2.5,
          );
          if ((p.skillAt || 0) > this.time || !nearby.length) continue;
          p.skillAt = this.time + (p.demonKind === "wraith" ? 5 : 4);
          p.demonSkillAt = this.time;
          if (p.demonKind === "brute")
            for (const e of nearby) {
              this.hit(e, p.damage * 1.6, p.owner, true);
              this.slowEnemy(e, 0.4, 1);
            }
          if (p.demonKind === "imp")
            for (const e of nearby.slice(0, 3)) {
              const shot = this.specialShot(
                { ...p, kind: "reaper", level: 6 },
                e,
                { damage: p.damage * 0.8, pierce: true, air: true },
                1,
                0.22,
                C * 0.45,
              );
              if (shot) {
                shot.demonic = true;
                shot.element = "fire";
                shot.color = "#ef8257";
              }
            }
          if (p.demonKind === "wraith")
            for (const e of nearby) {
              this.hit(e, p.damage * 0.8, p.owner, true);
              this.slowEnemy(e, 0.5, 1.6);
              e.dreadCurseUntil = this.time + 1.6;
            }
        }
    };
    Object.assign(Game.prototype, {
      domainBuffed(t) {
        const d = this.necroDomain;
        if (!d || d.until <= this.time || t.necromancer) return false;
        const source = this.towers.find((q) => q.id === d.sourceId),
          actual = this.towers.find((q) => q.id === t.id);
        return !!(source && actual && api.dist(actual, source) <= C * 3.5);
      },
      previewNecromancer(t, cinematic = false) {
        if (!this._previewUnlimitedAbilities || !t || t.kind !== "reaper")
          return {
            ok: false,
            reason: "Preview is available only in the test range.",
          };
        t.level = 6;
        t.minionKills = 0;
        if (cinematic) {
          t.necromancer = false;
          t.evolving = true;
          this.evolutionScene = {
            towerId: t.id,
            owner: t.owner,
            kind: "evolution",
            total: EVOLUTION_SECONDS,
            remaining: EVOLUTION_SECONDS,
          };
        } else this.completeNecromancer(t);
        return { ok: true };
      },
      completeNecromancer(t) {
        t.evolving = false;
        delete t.castPose;
        t.necromancer = true;
        t.evolvedAt = this.time;
        t.abilityReady = this.time;
        t.soulMultiplier = 1;
        t.soulCharge = null;
        t.soulSlash = null;
        t.domainCharging = false;
      },
      beginSoulSlash(t) {
        if (
          t.evolving ||
          t.domainCharging ||
          t.soulCharge ||
          t.stunUntil > this.time ||
          t.disabledUntil > this.time
        )
          return;
        const s = this.stats(t),
          e = this.targets(t, s)[0];
        if (!e) {
          t.fireAt = this.time + 0.12;
          return;
        }
        const multiplier = Math.min(50, Math.max(1, t.soulMultiplier || 1)),
          duration = multiplier >= 50 ? 1.1 : 0.65;
        t.angle = Math.atan2(e.y - t.y, e.x - t.x);
        t.soulCharge = {
          start: this.time,
          at: this.time + duration,
          angle: t.angle,
          multiplier,
          range: s.range,
          damage: s.damage,
        };
        t.fireAt = this.time + duration + 0.6;
      },
      updateSoulSlash(t) {
        const q = t.soulCharge;
        if (!q) return;
        if (t.stunUntil > this.time || t.disabledUntil > this.time) {
          t.soulCharge = null;
          t.fireAt = this.time + 0.3;
          return;
        }
        if (q.at > this.time) return;
        let hits = 0;
        for (const e of this.enemies) {
          if (!this.visibleTo(e, this.stats(t)) || api.dist(e, t) > q.range)
            continue;
          const a = Math.atan2(e.y - t.y, e.x - t.x),
            off = Math.atan2(Math.sin(a - q.angle), Math.cos(a - q.angle));
          if (Math.abs(off) > 1.25) continue;
          const before = e.hp + e.shield;
          this.hit(e, q.damage * q.multiplier, t.owner, true, t);
          if (e.hp + e.shield < before) {
            hits++;
            if (!e.dead) {
              this.slowEnemy(e, 0.55, 3);
              e.soulDrainedUntil = this.time + 3;
            }
          }
        }
        t.soulSlash = {
          ...q,
          x: t.x,
          y: t.y,
          start: this.time,
          until: this.time + 0.65,
          hits,
        };
        if (hits)
          t.soulMultiplier =
            q.multiplier >= 50
              ? 1
              : Math.min(50, q.multiplier * Math.pow(1.5, hits));
        t.soulCharge = null;
        t.fireAt = this.time + Math.max(0.6, this.stats(t).rate);
      },
      beginNecroDomain(id, t) {
        if (this.necroDomain?.until > this.time)
          return { ok: false, reason: "A domain is already active." };
        if (!this.enemies.some((e) => !e.dead))
          return {
            ok: false,
            reason: "Wait for enemies to enter the battlefield.",
          };
        if (this.evolutionScene)
          return { ok: false, reason: "Finish the transformation first." };
        t.domainCharging = true;
        t.abilityReady = this.time + 90;
        this.evolutionScene = {
          towerId: t.id,
          owner: t.owner,
          kind: "domain",
          total: 3.2,
          remaining: 3.2,
        };
        return { ok: true };
      },
      activateNecroDomain(t) {
        t.domainCharging = false;
        delete t.castPose;
        const m = this.arena;
        this.necroDomain = {
          id: ++this.serial,
          sourceId: t.id,
          owner: t.owner,
          start: this.time,
          until: this.time + DOMAIN_SECONDS,
          x: m.w / 2,
          y: m.h / 2,
          radius: Math.hypot(m.w, m.h) * 0.55,
          spawnAt: this.time + 0.5,
          demonAt: this.time + 0.8,
          serial: 0,
          monsters: [],
          pulses: [],
        };
      },
      updateNecroDomain(dt) {
        const d = this.necroDomain;
        if (!d) return;
        const t = this.towers.find((q) => q.id === d.sourceId && q.necromancer);
        if (!t || d.until <= this.time) {
          this.endNecroDomain();
          return;
        }
        if (this.phase !== "playing") {
          for (const k of ["start", "until", "spawnAt", "demonAt"]) d[k] += dt;
          for (const m of d.monsters) {
            m.start += dt;
            m.until += dt;
            m.fireAt += dt;
          }
          for (const p of this.devices) if (p.domainId === d.id) p.until += dt;
          return;
        }
        d.monsters = d.monsters.filter((m) => m.until > this.time);
        d.pulses = d.pulses.filter((q) => q.until > this.time);
        const s = this.stats(t),
          eligible = this.enemies.filter((e) => !e.dead);
        if (
          d.spawnAt <= this.time &&
          d.until - this.time >= 15 &&
          d.monsters.length < 8 &&
          eligible.length
        ) {
          const target =
              eligible[Math.floor(this.towerRandom(t) * eligible.length)],
            c = Math.floor(target.x / C),
            r = Math.floor(target.y / C),
            sites = [];
          for (let y = r - 2; y <= r + 2; y++)
            for (let x = c - 2; x <= c + 2; x++)
              if (
                x >= 0 &&
                y >= 0 &&
                x < this.arena.cols &&
                y < this.arena.rows &&
                !this.arena.roads.has(x + "," + y) &&
                !api.water(this.arena, x, y) &&
                !api.highGround(this.arena, x, y) &&
                !this.towerAt(x, y) &&
                !d.monsters.some(
                  (m) =>
                    Math.hypot(m.x - (x + 0.5) * C, m.y - (y + 0.5) * C) < C,
                )
              )
                sites.push({ x: (x + 0.5) * C, y: (y + 0.5) * C });
          if (sites.length) {
            sites.sort((a, b) => api.dist(a, target) - api.dist(b, target));
            d.monsters.push({
              ...sites[0],
              id: ++this.serial,
              variant: d.serial++ % 3,
              start: this.time,
              until: this.time + 10 + this.towerRandom(t) * 5,
              fireAt: this.time + 0.4,
              angle: 0,
            });
          }
          d.spawnAt = this.time + 2.5;
        }
        for (const m of d.monsters)
          if (m.fireAt <= this.time) {
            const targets = eligible
                .filter(
                  (e) =>
                    this.visibleTo(e, { hidden: true, air: true }) &&
                    api.dist(e, m) < C * 3,
                )
                .sort((a, b) => api.dist(a, m) - api.dist(b, m)),
              e = targets[0];
            if (e) {
              m.angle = Math.atan2(e.y - m.y, e.x - m.x);
              m.attackAt = this.time;
              const victims =
                m.variant === 0
                  ? targets.filter((q) => api.dist(q, e) < C * 1.1)
                  : m.variant === 1
                    ? targets.slice(0, 3)
                    : targets.slice(0, 1);
              for (const v of victims)
                this.hit(
                  v,
                  s.damage * (m.variant === 2 ? 0.95 : 0.55),
                  t.owner,
                  true,
                  t,
                );
              d.pulses.push({
                x: m.x,
                y: m.y,
                toX: e.x,
                toY: e.y,
                start: this.time,
                until: this.time + 0.35,
                variant: m.variant,
              });
              d.pulses = d.pulses.slice(-24);
            }
            m.fireAt =
              this.time +
              (m.variant === 0 ? 1.2 : m.variant === 1 ? 0.85 : 0.6);
          }
        if (
          d.demonAt <= this.time &&
          this.devices.length < 32 &&
          this.devices.filter((p) => p.domainId === d.id).length < 12
        ) {
          const lane = eligible[0]?.lane ?? 0,
            kind = ["brute", "imp", "wraith"][d.serial++ % 3],
            p = this.spawnReinforcement(
              t,
              { ...s, damage: s.damage * (kind === "brute" ? 0.55 : 0.3) },
              lane,
              "trooper",
            );
          if (p) {
            p.necro = true;
            p.demonKind = kind;
            p.domainId = d.id;
            p.hp = p.maxHp = kind === "brute" ? 24 : kind === "wraith" ? 14 : 9;
            p.speed = kind === "brute" ? -65 : kind === "wraith" ? -100 : -120;
            p.range = C * (kind === "brute" ? 1.4 : 2.4);
            p.rate = kind === "imp" ? 0.65 : 1;
            p.air = true;
            p.hidden = true;
            p.until = d.until;
            p.leashX = d.x;
            p.leashY = d.y;
            p.leash = d.radius * 2;
            p.skillAt = this.time + 2;
          }
          d.demonAt = this.time + 2.4;
        }
      },
      endNecroDomain() {
        const id = this.necroDomain?.id;
        this.devices = this.devices.filter((p) => p.domainId !== id);
        this.necroDomain = null;
      },
    });
  }
  function validTower(t) {
    if (
      t.minionKills !== undefined &&
      (!Number.isSafeInteger(t.minionKills) || t.minionKills < 0)
    )
      return false;
    if (
      t.soulMultiplier !== undefined &&
      (!Number.isFinite(t.soulMultiplier) ||
        t.soulMultiplier < 1 ||
        t.soulMultiplier > 50)
    )
      return false;
    if (t.domainCharging !== undefined && typeof t.domainCharging !== "boolean")
      return false;
    for (const k of ["soulCharge", "soulSlash"]) {
      const q = t[k];
      if (!q) continue;
      if (
        !["start", "at", "angle", "multiplier", "range", "damage"].every((v) =>
          Number.isFinite(q[v]),
        ) ||
        q.multiplier < 1 ||
        q.multiplier > 50 ||
        q.range < 0 ||
        q.damage < 0
      )
        return false;
      if (
        k === "soulSlash" &&
        (!Number.isFinite(q.until) ||
          !Number.isFinite(q.x) ||
          !Number.isFinite(q.y) ||
          !Number.isInteger(q.hits) ||
          q.hits < 0 ||
          q.hits > 125)
      )
        return false;
    }
    return true;
  }
  function validSave(d) {
    const scene = d.evolutionScene;
    if (
      scene &&
      ((scene.kind !== undefined &&
        ![
          "domain",
          "evolution",
          "regent",
          "verdict",
          "singularity",
          "last-rites",
        ].includes(scene.kind)) ||
        (scene.total !== undefined &&
          (!Number.isFinite(scene.total) ||
            scene.total <= 0 ||
            scene.total > 6)))
    )
      return false;
    const q = d.necroDomain;
    if (q) {
      if (
        ![
          "id",
          "start",
          "until",
          "x",
          "y",
          "radius",
          "spawnAt",
          "demonAt",
          "serial",
        ].every((k) => Number.isFinite(q[k])) ||
        q.radius <= 0 ||
        ![0, 1].includes(q.owner) ||
        q.until < q.start ||
        q.until - q.start > 30.01 ||
        typeof q.sourceId !== "string"
      )
        return false;
      if (
        !Array.isArray(q.monsters) ||
        q.monsters.length > 8 ||
        !q.monsters.every(
          (m) =>
            [
              "id",
              "x",
              "y",
              "start",
              "until",
              "fireAt",
              "variant",
              "angle",
            ].every((k) => Number.isFinite(m[k])) &&
            m.until >= m.start &&
            m.until - m.start <= 15.01 &&
            [0, 1, 2].includes(m.variant),
        )
      )
        return false;
      if (
        !Array.isArray(q.pulses) ||
        q.pulses.length > 24 ||
        !q.pulses.every((m) =>
          ["x", "y", "toX", "toY", "start", "until", "variant"].every((k) =>
            Number.isFinite(m[k]),
          ),
        )
      )
        return false;
    }
    return (
      !d.devices ||
      d.devices.every(
        (p) =>
          !p.demonKind ||
          (["brute", "imp", "wraith"].includes(p.demonKind) &&
            ["domainId", "skillAt", "leashX", "leashY", "leash"].every((k) =>
              Number.isFinite(p[k]),
            )),
      )
    );
  }
  const api = {
    install,
    validTower,
    validSave,
    EVOLUTION_SECONDS,
    DOMAIN_SECONDS,
  };
  root.GridNecro = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
