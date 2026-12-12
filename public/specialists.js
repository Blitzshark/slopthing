(function (root) {
  "use strict";
  const tier = (names, notes) =>
    names.map((name, i) => ({ name, note: notes[i] }));
  const definitions = [
    {
      id: "boxer",
      name: "Boxer",
      tag: "FAST MELEE",
      family: "boxer",
      rarity: "rare",
      variant: 0,
      price: 210,
      unlock: 110,
      damage: 12,
      rate: 0.7,
      range: 1.5,
      air: false,
      color: "#e29a82",
      base: "tdPlate",
      gun: "tdScout",
      passive: false,
      activeAbility: false,
      passiveLevel: 1,
      passiveText: "PASSIVE · FLURRY FROM LEVEL 3",
      ability: "Flurry",
      abilityLevel: 5,
      abilityWave: 8,
      cooldown: 5,
      abilityText:
        "From level 3, every eight seconds throws a tier-scaled flurry of weaker punches. No active ability.",
      desc: "A rotating glove machine punches with extending pistons and variable damage. From level 3, every eight seconds launches a tier-scaled storm of detached fists. Ground-only, short range; no active ability.",
      upgrades: tier(
        [
          "Piston Frame",
          "Twin Cylinders",
          "Targeting Servo",
          "Heavy Gloves",
          "Pressure Drive",
          "Impact Engine",
        ],
        [
          "Measured punches deal 6–17 damage.",
          "Reinforced cylinders and hidden detection.",
          "Longer reach and a 10-punch flurry.",
          "Heavy gloves pierce armor.",
          "Flurries gain two more punches.",
          "A reinforced close-range glove machine. No active ability.",
        ],
      ),
    },
    {
      id: "mimic",
      name: "Mimic",
      tag: "TEMPORARY COPY",
      family: "mimic",
      rarity: "uncommon",
      variant: 0,
      price: 45,
      unlock: 80,
      damage: 0,
      rate: 1,
      range: 1.5,
      air: true,
      color: "#d9dddd",
      base: "tdPlate",
      gun: "tdScout",
      passive: true,
      activeAbility: false,
      maxLevel: 1,
      limit: 2,
      ability: "Borrowed Arsenal",
      abilityLevel: 1,
      abilityWave: 0,
      cooldown: 1,
      desc: "Copies a random adjacent tower at its current level for 30 combat seconds. Uses unlocked passives and abilities automatically. Cannot be upgraded. Limit: two per player.",
      upgrades: [
        {
          name: "Borrowed Arsenal",
          note: "A temporary grey-white copy. Place beside a tower; expires after 30 combat seconds.",
        },
      ],
    },
  ];
  function install(Game, api) {
    const { CELL: C, DEF, clamp, dist, position, droneOffset } = api,
      lerp = (a, b, t) => a + (b - a) * t;
    Object.assign(Game.prototype, {
      droneCount(t) {
        return t.level >= 6 ? 3 : t.level >= 3 ? 2 : 1;
      },
      droneAvailable(t) {
        return Array.from({ length: this.droneCount(t) }, (_, i) => i).filter(
          (i) => !t.droneMissions?.[i] && !(t.droneReady?.[i] > this.time),
        );
      },
      droneOrderFor(id) {
        return this.droneOrders.find((o) => o.owner === id);
      },
      beginDroneOrder(id, t) {
        const free = this.droneAvailable(t);
        if (!free.length)
          return { ok: false, reason: "All drones are deployed or rearming." };
        const e = this.enemies.find((e) => !e.dead),
          p = this.players[id];
        this.cancelDroneOrder(id);
        this.droneOrders.push({
          owner: id,
          sourceId: t.id,
          c: Math.floor(e ? e.x / C : p.c),
          r: Math.floor(e ? e.y / C : p.r),
          indices: [free[0]],
          offset: 0,
        });
        return { ok: true };
      },
      selectDrones(id, count, cycle = false) {
        const o = this.droneOrderFor(id),
          t = o && this.towers.find((t) => t.id === o.sourceId);
        if (!t) return false;
        const free = this.droneAvailable(t);
        if (!free.length) {
          this.cancelDroneOrder(id);
          return false;
        }
        o.offset = ((o.offset || 0) + (cycle ? 1 : 0)) % free.length;
        const n = clamp(count || o.indices.length, 1, free.length);
        o.indices = Array.from(
          { length: n },
          (_, i) => free[(o.offset + i) % free.length],
        );
        return true;
      },
      aimDrones(id, x, y) {
        const o = this.droneOrderFor(id);
        if (!o) return false;
        o.c = clamp(o.c + Math.sign(x), 0, this.arena.cols - 1);
        o.r = clamp(o.r + Math.sign(y), 0, this.arena.rows - 1);
        return true;
      },
      cancelDroneOrder(id) {
        this.droneOrders = this.droneOrders.filter((o) => o.owner !== id);
        return { ok: true };
      },
      deployDrones(id) {
        const o = this.droneOrderFor(id),
          t = o && this.towers.find((t) => t.id === o.sourceId);
        if (
          !t ||
          !this.canControl(id, t) ||
          !this.abilityUnlocked(t) ||
          this.phase !== "playing" ||
          t.stunUntil > this.time
        ) {
          this.cancelDroneOrder(id);
          return { ok: false, reason: "Drone Bay is unavailable." };
        }
        const free = this.droneAvailable(t),
          indices = (o.indices || [free[0]]).filter((i) => free.includes(i));
        if (!indices.length) {
          this.cancelDroneOrder(id);
          return { ok: false, reason: "Selected drones are unavailable." };
        }
        const x = (o.c + 0.5) * C,
          y = (o.r + 0.5) * C;
        this.dispatchDrones(t, indices, x, y);
        this.cancelDroneOrder(id);
        this.emit("ability", { x, y, kind: t.kind, owner: id });
        return { ok: true };
      },
      dispatchDrones(t, indices, x, y) {
        t.droneMissions ??= [];
        t.droneReady ??= [];
        t.droneDocked ??= [];
        for (const i of indices) {
          const from = this.dronePosition(t, i),
            flight = Math.max(1.2, Math.hypot(from.x - x, from.y - y) / 200),
            arriveAt = this.time + flight,
            returnAt = arriveAt + 14;
          const a = returnAt * 0.65 + (i * Math.PI * 2) / this.droneCount(t),
            r = C * (t.level >= 6 ? 3.3 : 2.7),
            returnX = x + Math.cos(a) * r,
            returnY = y + Math.sin(a) * r;
          t.droneMissions[i] = {
            x,
            y,
            fromX: from.x,
            fromY: from.y,
            start: this.time,
            arriveAt,
            returnAt,
            returnX,
            returnY,
            homeAt:
              returnAt +
              Math.max(1.2, Math.hypot(returnX - t.x, returnY - t.y) / 200),
          };
          t.droneReady[i] =
            t.droneMissions[i].homeAt +
            (this._previewUnlimitedAbilities ? 0 : 3);
        }
        t.abilityReady = this.droneAvailable(t).length
          ? this.time
          : Math.min(...t.droneReady.slice(0, this.droneCount(t)));
      },
      droneMissionFor(t, index = 0) {
        return t.droneMissions?.[index] || null;
      },
      droneOnStation(t, index = 0) {
        const m = this.droneMissionFor(t, index);
        return !!m && this.time >= m.arriveAt && this.time < m.returnAt;
      },
      dronePosition(t, index = 0) {
        const home = droneOffset(this.time, t.level, index),
          m = this.droneMissionFor(t, index),
          smooth = (f) => {
            f = clamp(f, 0, 1);
            return f * f * (3 - 2 * f);
          };
        if (!m) {
          const docked = t.droneDocked?.[index],
            ready = t.droneReady?.[index] || 0,
            blend = Number.isFinite(docked)
              ? smooth((this.time - ready) / 1.2)
              : 1;
          return {
            x: t.x + home.x * blend,
            y: t.y + home.y * blend,
            phase: ready > this.time ? "rearm" : "home",
          };
        }
        const n = this.droneCount(t),
          r = C * (t.level >= 6 ? 3.3 : 2.7),
          at = (time) => {
            const a = time * 0.65 + (index * Math.PI * 2) / n;
            return { x: m.x + Math.cos(a) * r, y: m.y + Math.sin(a) * r };
          };
        if (this.time < m.arriveAt) {
          const f = smooth((this.time - m.start) / (m.arriveAt - m.start)),
            end = at(m.arriveAt);
          return {
            x: lerp(m.fromX ?? t.x, end.x, f),
            y: lerp(m.fromY ?? t.y, end.y, f),
            phase: "outbound",
          };
        }
        if (this.time < m.returnAt)
          return { ...at(this.time), phase: "patrol" };
        const from = at(m.returnAt),
          f = smooth((this.time - m.returnAt) / (m.homeAt - m.returnAt));
        return {
          x: lerp(m.returnX ?? from.x, t.x, f),
          y: lerp(m.returnY ?? from.y, t.y, f),
          phase: "return",
        };
      },
      updateDrone(t) {
        t.droneMissions ??= [];
        t.droneReady ??= [];
        t.droneDocked ??= [];
        for (let i = 0; i < this.droneCount(t); i++) {
          const m = t.droneMissions[i];
          if (m && this.time >= m.homeAt) {
            t.droneMissions[i] = null;
            t.droneDocked[i] = m.homeAt;
            t.droneReady[i] =
              m.homeAt + (this._previewUnlimitedAbilities ? 0 : 3);
          }
        }
        t.abilityReady = this.droneAvailable(t).length
          ? Math.min(t.abilityReady || 0, this.time)
          : Math.min(...t.droneReady.slice(0, this.droneCount(t)));
      },
      droneTargets(t, s, index = null) {
        const indices =
          index === null
            ? Array.from({ length: this.droneCount(t) }, (_, i) => i)
            : [index];
        const points = indices.flatMap((i) => {
          const m = this.droneMissionFor(t, i);
          if (m && !this.droneOnStation(t, i)) return [];
          if (!m && t.droneReady?.[i] > this.time) return [];
          return [
            {
              x: m ? m.x : t.x,
              y: m ? m.y : t.y,
              range: m ? C * (t.level >= 6 ? 4.4 : 3.6) : s.range,
            },
          ];
        });
        return this.enemies
          .filter(
            (e) =>
              this.visibleTo(e, s) && points.some((p) => dist(e, p) < p.range),
          )
          .sort((a, b) =>
            t.priority === "strong"
              ? b.hp - a.hp
              : t.priority === "last"
                ? a.progress - b.progress
                : t.priority === "fast"
                  ? b.speed - a.speed
                  : b.progress - a.progress,
          );
      },
      fireDrone(t) {
        if (t.stunUntil > this.time) return;
        const s = this.stats(t);
        let fired = false;
        for (let i = 0; i < this.droneCount(t); i++) {
          const e = this.droneTargets(t, s, i)[0];
          if (!e) continue;
          const active = this.droneOnStation(t, i),
            shotTower = { ...t, droneIndex: i };
          this.launch(shotTower, e, {
            ...s,
            damage: s.damage * (active ? 1.5 : 1) * (i ? 0.7 : 1),
          });
          fired = true;
        }
        if (fired) {
          t.fireAt = this.time + s.rate;
          this.emit("shot", { x: t.x, y: t.y, kind: t.kind });
        }
      },
      fireBoxer(t) {
        if (t.boxerStrike || t.stunUntil > this.time) return;
        const s = this.stats(t),
          e = this.targets(t, s)[0];
        if (!e) return;
        const flurry = t.level >= 3 && t.flurryLeft > 0,
          damage = Math.round(
            s.minDamage + this.towerRandom(t) * (s.maxDamage - s.minDamage),
          );
        t.boxerHand = (t.boxerHand || 0) + 1;
        t.punchAt = this.time;
        t.punchTarget = e.id;
        t.punchReach = Math.min(s.range * 1.08, dist(e, t));
        t.punchFlurry = flurry;
        t.angle = Math.atan2(e.y - t.y, e.x - t.x);
        t.boxerStrike = {
          target: e.id,
          at: this.time + (flurry ? this.boxerInterval(t) : 0.12),
          damage: damage * (flurry ? 0.18 : 1),
          flurry,
        };
        if (flurry) t.flurryLeft--;
        t.fireAt = this.time + (flurry ? this.boxerInterval(t) : s.rate);
        this.emit("shot", { x: t.x, y: t.y, kind: t.kind });
      },
      boxerInterval(t) {
        return [0, 0, 0, 0.12, 0.1, 0.085, 0.065][t.level] || 0.12;
      },
      updateBoxer(t) {
        if (t.level < 3) {
          t.flurryLeft = 0;
          t.flurryUntil = 0;
          if (t.boxerStrike?.flurry) t.boxerStrike = null;
        }

        if (t.stunUntil > this.time) {
          t.boxerStrike = null;
          t.flurryLeft = 0;
          return;
        }
        const s = this.stats(t);
        if (t.boxerStrike && this.time >= t.boxerStrike.at) {
          const b = t.boxerStrike,
            e = this.enemies.find(
              (e) =>
                e.id === b.target &&
                this.visibleTo(e, s) &&
                dist(e, t) < s.range * 1.08,
            );
          if (b.flurry) {
            for (const q of this.targets(t, s))
              this.hit(q, b.damage, t.owner, s.pierce, t);
          } else if (e) {
            this.hit(e, b.damage, t.owner, s.pierce, t);
            t.punchImpact = { x: e.x, y: e.y, time: this.time };
          }
          t.boxerStrike = null;
        }
        if (t.level < 3) return;
        if (t.flurryUntil <= this.time) t.flurryLeft = 0;
        t.flurryAt ??= this.time + 8;
        if (this.time >= t.flurryAt && this.targets(t, s).length) {
          t.flurryAt = this.time + 8;
          t.flurryLeft = [0, 0, 0, 10, 14, 20, 26][t.level];
          t.flurryUntil =
            this.time + t.flurryLeft * this.boxerInterval(t) + 0.1;
          t.flurryStarted = this.time;
          t.fireAt = Math.min(t.fireAt, this.time);
        }
      },
      mimicCandidates(c, r) {
        return this.towers.filter(
          (t) =>
            !t.mimic &&
            !t.mirrorPanel &&
            !t.drillJourney &&
            Math.max(Math.abs(t.c - c), Math.abs(t.r - r)) <= 1 &&
            api.HIGH_TOWERS.has(t.kind) === api.highGround(this.arena, c, r),
        );
      },
      expireMimic(t) {
        this.mimicFades.push({
          id: t.id,
          kind: t.kind,
          level: t.level,
          x: t.x,
          y: t.y,
          angle: t.angle,
          start: this.time,
          until: this.time + 1.4,
        });
        this.mimicFades = this.mimicFades.slice(-16);
        this.towers = this.towers.filter((q) => q !== t);
        this.devices = this.devices.filter((d) => d.sourceId !== t.id);
        this.droneOrders = this.droneOrders.filter((o) => o.sourceId !== t.id);
      },
      updateMimic(t) {
        if (this.elapsed >= t.mimicUntil) {
          this.expireMimic(t);
          return;
        }
        if (t.mimicMissile && this.time >= t.mimicMissile.at) {
          const m = t.mimicMissile;
          for (const e of this.enemies)
            if (
              !e.dead &&
              !(e.burrowUntil > this.time) &&
              dist(m, e) < C * 3.25
            )
              this.hit(
                e,
                m.damage * (dist(m, e) < C * 1.2 ? 2 : 1),
                t.owner,
                true,
                t,
              );
          this.emit("airstrike", {
            x: m.x,
            y: m.y,
            r: C * 3.25,
            owner: t.owner,
          });
          t.mimicMissile = null;
        }
        if (
          !this.abilityUnlocked(t) ||
          t.abilityReady > this.time ||
          t.stunUntil > this.time ||
          t.disabledUntil > this.time
        )
          return;
        const e = this.enemies.find((e) => !e.dead);
        if (!e) return;
        if (t.kind === "drone") {
          const indices = this.droneAvailable(t);
          if (indices.length) this.dispatchDrones(t, indices, e.x, e.y);
          return;
        }
        if (t.kind === "warden") {
          if (!t.mimicMissile) {
            t.mimicMissile = {
              x: e.x,
              y: e.y,
              start: this.time,
              at: this.time + 1.5,
              damage: this.stats(t).damage * 120,
            };
            t.abilityReady = this.time + DEF.warden.cooldown;
          }
          return;
        }
        const result = this.ability(t.owner, t);
        if (!result.ok) t.abilityReady = this.time + 0.3;
      },
      recordDischarge(e, lethal) {
        if (this.electrocutions.length >= 125) this.electrocutions.shift();
        const actor = {
          ...e,
          dead: false,
          electroUntil: 0,
          reward: 0,
          px: e.x,
          py: e.y,
          hitAt: -10,
        };
        this.electrocutions.push({
          id: ++this.serial,
          actor,
          x: e.x,
          y: e.y,
          lethal,
          start: this.time,
          until: this.time + (lethal ? 2.6 : 1.5),
        });
        if (!lethal) {
          e.electroUntil = this.time + 1.5;
          e.stunUntil = Math.max(e.stunUntil, this.time + 1.5);
        }
      },
    });
  }
  // Bound new saved effect/record state before it enters the simulation or renderer.
  function validState(t) {
    const finite = (o, keys) => !!o && keys.every((k) => Number.isFinite(o[k]));

    if (
      t.droneMission &&
      !finite(t.droneMission, [
        "x",
        "y",
        "start",
        "arriveAt",
        "returnAt",
        "homeAt",
      ])
    )
      return false;
    if (
      t.droneMissions &&
      (!Array.isArray(t.droneMissions) ||
        t.droneMissions.length > 3 ||
        !t.droneMissions.every(
          (m) =>
            !m ||
            (finite(m, ["x", "y", "start", "arriveAt", "returnAt", "homeAt"]) &&
              m.start < m.arriveAt &&
              m.arriveAt < m.returnAt &&
              m.returnAt < m.homeAt),
        ))
    )
      return false;
    if (
      t.droneReady &&
      (!Array.isArray(t.droneReady) ||
        t.droneReady.length > 3 ||
        !t.droneReady.every((n) => Number.isFinite(n) || n === null))
    )
      return false;
    if (
      t.droneDocked &&
      (!Array.isArray(t.droneDocked) ||
        t.droneDocked.length > 3 ||
        !t.droneDocked.every((n) => n === null || Number.isFinite(n)))
    )
      return false;
    if (
      t.mimic &&
      (!Number.isFinite(t.mimicUntil) || !Number.isFinite(t.mimicStart))
    )
      return false;
    return true;
  }
  const result = { definitions, install, validState };
  if (typeof module !== "undefined" && module.exports) module.exports = result;
  root.GridSpecialists = result;
})(globalThis);
