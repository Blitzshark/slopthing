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
      desc: "Alternates water-gun shots with close-range cutlass strikes. From level 4, the cutlass becomes a piercing trident. Mastery summons a Kraken.",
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
          "Water shots and close cutlass slashes.",
          "Stronger water pressure and longer reach.",
          "Faster volleys and hidden detection.",
          "A long trident replaces the cutlass and pierces close groups.",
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
      desc: "Rapid left-right punches with variable damage. Every five seconds, throws a flurry. Ground-only, short range; no active ability.",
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
    {
      id: "echo-forge",
      name: "Echo Forge",
      tag: "DAMAGE REPLAY",
      family: "echo-forge",
      rarity: "epic",
      variant: 0,
      price: 450,
      unlock: 240,
      damage: 16,
      rate: 1.6,
      range: 4.4,
      air: true,
      color: "#c7b3e1",
      base: "tdPlate",
      gun: "tdTesla",
      passive: false,
      activeAbility: false,
      passiveLevel: 1,
      passiveText: "PASSIVE · PAIRED-GATE DAMAGE REPLAY",
      ability: "Damage Echo",
      abilityLevel: 5,
      abilityWave: 8,
      cooldown: 1,
      abilityText:
        "Records enemy health at the first gate. At the second, replays 45% of health lost between the gates as a capped shockwave.",
      desc: "Two road gates record damage dealt between them. Enemies exiting the second gate receive a delayed damage echo. Scans enemies while they cross; pairs well with allied towers.",
      upgrades: tier(
        [
          "Echo Forge",
          "Sensitive Plates",
          "Wide Capture",
          "Harmonic Lens",
          "Deep Imprint",
          "Perfect Recall",
        ],
        [
          "Scans a short section of road; echoes damage at the exit.",
          "Improved sensors and hidden detection.",
          "Wider gate spacing and multi-target scans.",
          "Armor-piercing scans and larger echo pulses.",
          "Stores a stronger damage echo.",
          "Replays up to ten times its scan damage. No active ability.",
        ],
      ),
    },
  ];
  function install(Game, api) {
    const { CELL: C, DEF, clamp, dist, position, droneOffset } = api,
      lerp = (a, b, t) => a + (b - a) * t;
    Object.assign(Game.prototype, {
      droneOrderFor(id) {
        return this.droneOrders.find((o) => o.owner === id);
      },
      beginDroneOrder(id, t) {
        if (t.droneMission)
          return {
            ok: false,
            reason: "Aircraft must return before redeployment.",
          };
        const e = this.targets(t)[0] || this.enemies.find((e) => !e.dead),
          p = this.players[id];
        this.droneOrders.push({
          owner: id,
          sourceId: t.id,
          c: Math.floor(e ? e.x / C : p.c),
          r: Math.floor(e ? e.y / C : p.r),
        });
        return { ok: true };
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
          t.droneMission ||
          !this.abilityUnlocked(t) ||
          t.abilityReady > this.time
        ) {
          this.cancelDroneOrder(id);
          return { ok: false, reason: "Drone Bay is unavailable." };
        }
        if (this.phase !== "playing" || t.stunUntil > this.time) {
          this.cancelDroneOrder(id);
          return { ok: false, reason: "Drone Bay is disrupted." };
        }
        const x = (o.c + 0.5) * C,
          y = (o.r + 0.5) * C,
          flight = Math.max(0.8, Math.hypot(t.x - x, t.y - y) / 240);
        t.droneMission = {
          x,
          y,
          start: this.time,
          arriveAt: this.time + flight,
          returnAt: this.time + flight + 14,
          homeAt: this.time + flight * 2 + 14,
        };
        t.abilityReady = t.droneMission.homeAt + 3;
        this.cancelDroneOrder(id);
        this.emit("ability", { x, y, kind: t.kind, owner: id });
        return { ok: true };
      },
      droneOnStation(t) {
        const m = t.droneMission;
        return !!m && this.time >= m.arriveAt && this.time < m.returnAt;
      },
      dronePosition(t, index = 0) {
        const home = droneOffset(this.time, t.level, index),
          m = t.droneMission;
        if (!m) return { x: t.x + home.x, y: t.y + home.y, phase: "home" };
        const n = t.level >= 6 ? 3 : t.level >= 3 ? 2 : 1,
          a = this.time * 0.65 + (index * Math.PI * 2) / n,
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
        if (t.droneMission && this.time >= t.droneMission.homeAt) {
          t.droneMission = null;
          t.abilityReady =
            this.time + (this._previewUnlimitedAbilities ? 0 : 3);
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
        const s = this.stats(t),
          targets = this.targets(t, s);
        if (!targets.length) return;
        t.waterVolley = (t.waterVolley || 0) + 1;
        const reach = C * (t.level >= 4 ? 2.3 : 1.65),
          close = targets.find((e) => !e.air && dist(t, e) < reach),
          melee = t.waterVolley % 2 === 0 && close,
          e = melee ? close : targets[0];
        t.angle = Math.atan2(e.y - t.y, e.x - t.x);
        t.weaponAt = this.time;
        t.waterWeapon = melee
          ? t.level >= 4
            ? "trident"
            : "cutlass"
          : "water";
        t.fireAt = this.time + s.rate;
        if (melee)
          t.waterStrike = {
            at: this.time + 0.17,
            angle: t.angle,
            range: reach,
            damage: s.damage * (t.level >= 4 ? 1.9 : 1.6),
          };
        else {
          const shot = this.specialShot(t, e, s, 1, 0.14 + dist(t, e) / 1600);
          if (shot) {
            shot.family = "water";
            shot.color = "#8ae6ee";
          }
        }
        this.emit("shot", { x: t.x, y: t.y, kind: t.kind });
      },
      updateCorsair(t) {
        if (t.waterStrike && this.time >= t.waterStrike.at) {
          const b = t.waterStrike,
            s = this.stats(t);
          if (t.stunUntil <= this.time)
            for (const e of this.targets(t, {
              ...s,
              air: false,
              range: b.range,
            }))
              if (
                Math.cos(Math.atan2(e.y - t.y, e.x - t.x) - b.angle) >
                Math.cos(t.level >= 4 ? 0.52 : 1.15)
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
            )
              this.hit(e, s.damage * 2.2, t.owner, true, t);
          k.slamPoint = { x: p.x, y: p.y, time: this.time };
          k.slams = (k.slams || 0) + 1;
          k.slamAt = this.time + 1.25;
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
      echoGate(t) {
        const m = this.arena,
          key = (m.key || m.name) + ":" + t.level + ":" + t.c + "," + t.r;
        if (t.echoGate?.key === key) return t.echoGate;
        let best = null;
        for (let lane = 0; lane < m.paths.length; lane++)
          for (let i = 0; i < m.paths[lane].cells.length; i++) {
            const p = m.paths[lane].cells[i],
              d = Math.hypot((p.c + 0.5) * C - t.x, (p.r + 0.5) * C - t.y);
            if (!best || d < best.distance)
              best = { lane, center: i * C, distance: d };
          }
        if (!best || best.distance > this.stats(t, false).range) return null;
        const half = C * (1.5 + (t.level - 1) * 0.2);
        return (t.echoGate = {
          key,
          lane: best.lane,
          start: Math.max(0, best.center - half),
          end: Math.min(m.paths[best.lane].total, best.center + half),
        });
      },
      updateEcho(t) {
        const gate = this.echoGate(t),
          s = this.stats(t);
        t.echoRecords ??= [];
        if (!gate || t.stunUntil > this.time) {
          t.echoRecords = [];
          return;
        }
        const cap = s.damage * (t.level >= 6 ? 10 : 6),
          records = [];
        for (const r of t.echoRecords) {
          const e = this.enemies.find((e) => e.id === r.id && !e.dead);
          if (!e || !this.visibleTo(e, s) || e.progress < gate.start) continue;
          if (e.progress > gate.end) {
            const at = position(this.arena, gate.lane, gate.end);
            if (dist(e, at) < C * 2.5) {
              const damage =
                s.damage + Math.min(cap, Math.max(0, r.hp - e.hp) * 0.45);
              this.hit(e, damage, t.owner, true, t);
              for (const q of this.enemies)
                if (q !== e && this.visibleTo(q, s) && dist(e, q) < C * 0.85)
                  this.hit(q, damage * 0.5, t.owner, s.pierce, t);
              t.echoBurst = { x: e.x, y: e.y, time: this.time, damage };
            }
            continue;
          }
          records.push(r);
        }
        for (const e of this.enemies)
          if (
            records.length < 120 &&
            this.visibleTo(e, s) &&
            e.lane === gate.lane &&
            e.progress >= gate.start &&
            e.progress <= gate.end &&
            !records.some((r) => r.id === e.id)
          )
            records.push({ id: e.id, hp: e.hp });
        t.echoRecords = records;
      },
      fireEcho(t) {
        const gate = this.echoGate(t),
          s = this.stats(t);
        if (!gate) return;
        const targets = this.targets(t, s)
          .filter(
            (e) =>
              e.lane === gate.lane &&
              e.progress >= gate.start &&
              e.progress <= gate.end,
          )
          .slice(0, t.level >= 3 ? 3 : 1);
        if (!targets.length) return;
        t.fireAt = this.time + s.rate;
        t.echoScanAt = this.time;
        for (const e of targets) this.hit(e, s.damage, t.owner, s.pierce, t);
        this.emit("shot", { x: t.x, y: t.y, kind: t.kind });
      },
    });
  }
  // Bound new saved effect/record state before it enters the simulation or renderer.
  function validState(t) {
    const finite = (o, keys) => !!o && keys.every((k) => Number.isFinite(o[k]));
    const m = t.droneMission,
      k = t.kraken;
    if (
      m &&
      (!finite(m, ["x", "y", "start", "arriveAt", "returnAt", "homeAt"]) ||
        !(
          m.start < m.arriveAt &&
          m.arriveAt < m.returnAt &&
          m.returnAt < m.homeAt
        ))
    )
      return false;
    if (
      t.echoRecords &&
      (!Array.isArray(t.echoRecords) ||
        t.echoRecords.length > 120 ||
        !t.echoRecords.every((r) => finite(r, ["hp"]) && r.hp >= 0))
    )
      return false;
    if (
      t.echoGate &&
      (!finite(t.echoGate, ["lane", "start", "end"]) ||
        t.echoGate.lane !== 0 ||
        t.echoGate.start < 0 ||
        t.echoGate.end < t.echoGate.start)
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
