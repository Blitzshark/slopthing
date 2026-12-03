(function (root) {
  "use strict";
  const tier = (names, notes) =>
    names.map((name, i) => ({ name, note: notes[i] }));
  const definitions = [
    {
      id: "corsair",
      name: "Corsair",
      tag: "WATER / BOARDING",
      family: "corsair",
      rarity: "epic",
      variant: 0,
      price: 340,
      unlock: 180,
      damage: 22,
      rate: 0.85,
      range: 3.4,
      air: true,
      color: "#80cfda",
      base: "tdPlate",
      gun: "tdCannon",
      passive: false,
      activeAbility: true,
      ability: "Kraken Wake",
      abilityLevel: 6,
      abilityWave: 12,
      cooldown: 70,
      abilityText:
        "Tentacles hammer the road, lift enemies and squeeze them. Bosses resist the grab and take limited health damage.",
      desc: "A pressurized water spray alternates with close-range cutlass strikes. From level 4, the cutlass becomes a piercing trident. Mastery summons a Kraken.",
      upgrades: tier(
        [
          "Corsair",
          "Pressure Tank",
          "Boarding Crew",
          "Trident",
          "Deepwater Gear",
          "Kraken Pact",
        ],
        [
          "Continuous water spray and close cutlass slashes.",
          "Stronger water pressure and longer reach.",
          "Faster volleys and hidden detection.",
          "A piercing trident sometimes flies at enemies and recovers in 5–10s.",
          "Heavy pressure tank, improved range and damage.",
          "Unlocks Kraken Wake at wave 12: tentacles slam, grab, lift and squeeze.",
        ],
      ),
    },
    {
      id: "boxer",
      name: "Boxer",
      tag: "FAST MELEE",
      family: "boxer",
      rarity: "rare",
      variant: 0,
      price: 210,
      unlock: 110,
      damage: 16,
      rate: 0.42,
      range: 1.5,
      air: false,
      color: "#e29a82",
      base: "tdPlate",
      gun: "tdScout",
      passive: false,
      activeAbility: false,
      passiveLevel: 1,
      passiveText: "PASSIVE · FLURRY EVERY 5s",
      ability: "Flurry",
      abilityLevel: 5,
      abilityWave: 8,
      cooldown: 5,
      abilityText:
        "Every five seconds, throws six rapid punches. Higher levels add two extra punches. No active ability.",
      desc: "A boxing machine with variable punch damage. Every five seconds, launches a storm of detached fists. Ground-only, short range; no active ability.",
      upgrades: tier(
        [
          "Rookie",
          "Hand Wraps",
          "Footwork",
          "Heavy Gloves",
          "Counterpuncher",
          "Titleholder",
        ],
        [
          "Fast punches deal 9–23 damage.",
          "Reinforced wraps and hidden detection.",
          "Better reach and quicker combinations.",
          "Heavy gloves pierce armor.",
          "Flurries gain two more punches.",
          "A complete close-range boxing kit. No active ability.",
        ],
      ),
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
          y = (o.r + 0.5) * C,
          flight = Math.max(0.8, Math.hypot(t.x - x, t.y - y) / 240);
        t.droneMissions ??= [];
        t.droneReady ??= [];
        for (const i of indices) {
          t.droneMissions[i] = {
            x,
            y,
            start: this.time,
            arriveAt: this.time + flight,
            returnAt: this.time + flight + 14,
            homeAt: this.time + flight * 2 + 14,
          };
          t.droneReady[i] = t.droneMissions[i].homeAt + 3;
        }
        t.abilityReady = this.droneAvailable(t).length
          ? this.time
          : Math.min(...t.droneReady.slice(0, this.droneCount(t)));
        this.cancelDroneOrder(id);
        this.emit("ability", { x, y, kind: t.kind, owner: id });
        return { ok: true };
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
          m = this.droneMissionFor(t, index);
        if (!m)
          return {
            x: t.x + home.x,
            y: t.y + home.y,
            phase: t.droneReady?.[index] > this.time ? "rearm" : "home",
          };
        const a = this.time * 0.65 + (index * Math.PI * 2) / this.droneCount(t),
          r = C * (t.level >= 6 ? 3.3 : 2.7),
          wide = { x: Math.cos(a) * r, y: Math.sin(a) * r };
        let f, phase;
        if (this.time < m.arriveAt) {
          f = clamp((this.time - m.start) / (m.arriveAt - m.start), 0, 1);
          phase = "outbound";
        } else if (this.time < m.returnAt) {
          f = 1;
          phase = "patrol";
        } else {
          f =
            1 - clamp((this.time - m.returnAt) / (m.homeAt - m.returnAt), 0, 1);
          phase = "return";
        }
        f = f * f * (3 - 2 * f);
        return {
          x: lerp(t.x, m.x, f) + lerp(home.x, wide.x, f),
          y: lerp(t.y, m.y, f) + lerp(home.y, wide.y, f),
          phase,
        };
      },
      updateDrone(t) {
        t.droneMissions ??= [];
        t.droneReady ??= [];
        for (let i = 0; i < this.droneCount(t); i++) {
          const m = t.droneMissions[i];
          if (m && this.time >= m.homeAt) {
            t.droneMissions[i] = null;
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
        const flurry = t.flurryLeft > 0,
          damage = Math.round(
            s.minDamage + this.towerRandom(t) * (s.maxDamage - s.minDamage),
          );
        t.boxerHand = (t.boxerHand || 0) + 1;
        t.punchAt = this.time;
        t.punchTarget = e.id;
        t.punchFlurry = flurry;
        t.angle = Math.atan2(e.y - t.y, e.x - t.x);
        t.boxerStrike = {
          target: e.id,
          at: this.time + (flurry ? 0.045 : 0.085),
          damage: damage * (flurry ? 0.65 : 1),
        };
        if (flurry) t.flurryLeft--;
        t.fireAt = this.time + (flurry ? 0.085 : s.rate);
        this.emit("shot", { x: t.x, y: t.y, kind: t.kind });
      },
      updateBoxer(t) {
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
          if (e) {
            this.hit(e, b.damage, t.owner, s.pierce, t);
            t.punchImpact = { x: e.x, y: e.y, time: this.time };
          }
          t.boxerStrike = null;
        }
        t.flurryAt ??= this.time + 5;
        if (this.time >= t.flurryAt && this.targets(t, s).length) {
          t.flurryAt = this.time + 5;
          t.flurryLeft = t.level >= 5 ? 8 : 6;
          t.flurryStarted = this.time;
          t.fireAt = Math.min(t.fireAt, this.time);
        }
      },
      fireCorsair(t) {
        if (t.stunUntil > this.time) return;
        const s = this.stats(t),
          targets = this.targets(t, s);
        if (!targets.length) {
          t.waterSpraying = false;
          return;
        }
        const trident = t.level >= 4 && !(t.tridentRecoverAt > this.time),
          reach = C * (trident ? 2.3 : 1.65),
          close = targets.find((e) => !e.air && dist(t, e) < reach);
        t.waterVolley = (t.waterVolley || 0) + 1;
        const e = close && t.waterVolley % 2 === 0 ? close : targets[0];
        t.angle = Math.atan2(e.y - t.y, e.x - t.x);
        if (trident && this.towerRandom(t) < 0.24) {
          t.waterWeapon = "throw";
          t.weaponAt = this.time;
          t.waterSpraying = false;
          t.tridentRecoverAt = this.time + 5 + this.towerRandom(t) * 5;
          t.tridentFlight = {
            fromX: t.x,
            fromY: t.y,
            x: e.x,
            y: e.y,
            target: e.id,
            start: this.time,
            hitAt: this.time + 0.38,
            returnAt: t.tridentRecoverAt - 0.6,
            until: t.tridentRecoverAt,
            hit: false,
            angle: t.angle,
          };
          t.fireAt = this.time + 0.5;
          return;
        }
        if (close && t.waterVolley % 2 === 0) {
          t.waterWeapon = trident ? "trident" : "cutlass";
          t.weaponAt = this.time;
          t.waterSpraying = false;
          t.waterStrike = {
            at: this.time + 0.17,
            angle: t.angle,
            range: reach,
            damage: s.damage * (trident ? 1.9 : 1.6),
          };
          t.fireAt = this.time + Math.max(0.3, s.rate * 0.8);
        } else {
          t.waterWeapon = "water";
          t.waterTarget = e.id;
          t.waterSpraying = true;
          t.waterSprayUntil = this.time + 0.72;
          t.fireAt = this.time + 0.65;
        }
      },
      updateCorsair(t, dt = 1 / 60) {
        const s = this.stats(t);
        if (t.waterSpraying) {
          const e =
            this.targets(t, s).find((e) => e.id === t.waterTarget) ||
            this.targets(t, s)[0];
          if (!e || t.stunUntil > this.time || this.time > t.waterSprayUntil)
            t.waterSpraying = false;
          else {
            t.angle = Math.atan2(e.y - t.y, e.x - t.x);
            t.waterReach = dist(t, e);
            this.hit(
              e,
              (s.damage / Math.max(0.25, s.rate)) * dt * 1.3,
              t.owner,
              s.pierce,
              t,
            );
          }
        }
        const flight = t.tridentFlight;
        if (flight) {
          if (!flight.hit && this.time >= flight.hitAt) {
            const e = this.enemies.find(
              (e) => e.id === flight.target && !e.dead,
            );
            if (e) {
              flight.x = e.x;
              flight.y = e.y;
              this.hit(e, s.damage * 3, t.owner, true, t);
            }
            flight.hit = true;
          }
          if (this.time >= flight.until) {
            t.tridentFlight = null;
            t.tridentRecoverAt = 0;
          }
        }
        if (t.waterStrike && this.time >= t.waterStrike.at) {
          const b = t.waterStrike;
          if (t.stunUntil <= this.time)
            for (const e of this.targets(t, {
              ...s,
              air: false,
              range: b.range,
            }))
              if (
                Math.cos(Math.atan2(e.y - t.y, e.x - t.x) - b.angle) >
                Math.cos(t.waterWeapon === "trident" ? 0.4 : 1.05)
              )
                this.hit(e, b.damage, t.owner, s.pierce, t);
          t.waterStrike = null;
        }
        const k = t.kraken;
        if (!k) return;
        if (this.time >= k.until) {
          t.kraken = null;
          return;
        }
        for (const grab of k.grabs) {
          const e = this.enemies.find((e) => e.id === grab.id && !e.dead);
          if (grab.done || !e) {
            grab.done = true;
            continue;
          }
          grab.x = e.x;
          grab.y = e.y;
          if (this.time >= grab.end) {
            const heavy = e.kind === "boss" || e.miniboss;
            this.hit(
              e,
              heavy
                ? e.maxHp * (e.kind === "boss" ? 0.08 : 0.25)
                : e.hp + e.shield + 1,
              t.owner,
              true,
              t,
              true,
            );
            grab.done = true;
            k.bursts.push({ x: e.x, y: e.y, time: this.time, heavy });
          } else e.krakenHoldUntil = this.time + 0.1;
        }
        if (this.time >= k.slamAt) {
          const progress = clamp(
              k.progress + (((k.slams || 0) % 3) - 1) * C * 1.35,
              0,
              this.arena.paths[k.lane].total,
            ),
            p = position(this.arena, k.lane, progress),
            s = this.stats(t);
          for (const e of this.enemies)
            if (
              this.visibleTo(e, { ...s, air: false }) &&
              !(e.krakenHoldUntil > this.time) &&
              dist(e, p) < C * 1.25
            ) {
              e.flattenUntil = this.time + 0.65;
              this.hit(e, s.damage * 4, t.owner, true, t);
            }
          k.slamPoint = { x: p.x, y: p.y, time: this.time };
          k.slams = (k.slams || 0) + 1;
          k.slamAt = this.time + 2;
        }
        if (k.grabs.length < 8)
          for (const e of this.enemies) {
            if (k.grabs.length >= 8) break;
            if (
              e.dead ||
              e.air ||
              e.burrowUntil > this.time ||
              e.chasmPullUntil > this.time ||
              e.krakenImmuneUntil > this.time ||
              e.lane !== k.lane ||
              Math.abs(e.progress - k.progress) > C * 3
            )
              continue;
            const duration = e.kind === "boss" ? 0.95 : e.miniboss ? 1.5 : 2.3;
            e.krakenGrabAt = this.time;
            e.krakenGrabUntil = this.time + duration;
            e.krakenHoldUntil = this.time + 0.1;
            e.krakenImmuneUntil = this.time + 12;
            k.grabs.push({
              id: e.id,
              x: e.x,
              y: e.y,
              start: this.time,
              end: this.time + duration,
              heavy: e.kind === "boss" || e.miniboss,
            });
          }
      },
    });
  }
  // Bound new saved effect/record state before it enters the simulation or renderer.
  function validState(t) {
    const finite = (o, keys) => !!o && keys.every((k) => Number.isFinite(o[k]));
    const k = t.kraken;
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
      k &&
      (!finite(k, ["lane", "progress", "start", "until", "slamAt"]) ||
        !Number.isInteger(k.lane) ||
        k.lane !== 0 ||
        !Array.isArray(k.grabs) ||
        k.grabs.length > 8 ||
        !k.grabs.every((g) => finite(g, ["x", "y", "start", "end"])) ||
        !Array.isArray(k.bursts) ||
        k.bursts.length > 8 ||
        !k.bursts.every((b) => finite(b, ["x", "y", "time"])))
    )
      return false;
    return true;
  }
  const result = { definitions, install, validState };
  if (typeof module !== "undefined" && module.exports) module.exports = result;
  root.GridSpecialists = result;
})(globalThis);
