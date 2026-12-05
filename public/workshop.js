(function (root) {
  "use strict";
  const C = 48,
    clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const specs = [
    {
      id: "shellback",
      name: "Shellback",
      tag: "ARMORED ROLL",
      rarity: "epic",
      price: 680,
      unlock: 280,
      damage: 36,
      rate: 1.25,
      range: 1.9,
      air: false,
      color: "#a6bc83",
      desc: "An armored tortoise snaps at nearby ground enemies. From level 3, every sixth attack becomes a shell roll through the road and back, cracking armor without pushing enemies into loops.",
      names: [
        "Moss Shell",
        "Iron Jaw",
        "Rolling Shell",
        "Stone Scutes",
        "War Harness",
        "Mountain Back",
      ],
      notes: [
        "A winding bite lands only when the target is still in reach.",
        "A heavier jaw and longer reach.",
        "Every sixth attack rolls across nearby ground enemies and returns home.",
        "Rolls pierce armor and crack a small portion of plating.",
        "Stronger bites and quicker rolls.",
        "Every fourth attack rolls; double-strength shell impacts.",
      ],
    },
    {
      id: "pressure-chef",
      name: "Pressure Chef",
      tag: "STICK / SIMMER / BURST",
      rarity: "epic",
      price: 550,
      unlock: 250,
      damage: 28,
      rate: 1.8,
      range: 3.4,
      air: false,
      color: "#e2b386",
      desc: "A copper cooker launches sticky dumplings that simmer on enemies before bursting. They still explode where they fell if their carrier dies. Upgrades add lingering heat and a larger pressure-release dumpling.",
      names: [
        "Copper Pot",
        "Seasoned Filling",
        "Pressure Gauge",
        "Hot Stock",
        "Steam Vent",
        "Full Pressure",
      ],
      notes: [
        "Sticky dumplings burst after a visible fuse.",
        "Sharper bursts and hidden detection.",
        "Every fourth launch releases an oversized pressure dumpling.",
        "Bursts leave enemies burning for three seconds.",
        "A high-pressure nozzle reaches flying enemies.",
        "Every third launch is oversized, with a wider burst and stronger lingering heat.",
      ],
    },
    {
      id: "rail-marshal",
      name: "Rail Marshal",
      tag: "CROSSING EXPRESS",
      rarity: "legendary",
      price: 1250,
      unlock: 520,
      damage: 110,
      rate: 4.8,
      range: 4,
      air: false,
      color: "#d9c48d",
      desc: "A signal booth lays a temporary crossing through the road. Warning lights flash before a freight train sweeps across enemies. The train crosses the road rather than following it.",
      names: [
        "Crossing Signal",
        "Freight Cars",
        "Signal Box",
        "Heavy Locomotive",
        "Main Line",
        "Express Service",
      ],
      notes: [
        "A warning signal precedes a physical train crossing.",
        "Longer freight trains and stronger impacts.",
        "Hidden detection and quicker dispatch.",
        "Armored locomotives pierce enemy plating.",
        "A wider crossing and stronger locomotives.",
        "Every third dispatch sends a second express train; each enemy can be struck once per train.",
      ],
    },
  ];
  const definitions = specs.map(({ names, notes, ...d }) => ({
      ...d,
      family: d.id,
      variant: 0,
      base: "tdPlate",
      gun: "tdScout",
      passive: false,
      activeAbility: false,
      passiveText: "PASSIVE · " + d.tag,
      ability: d.tag,
      abilityLevel: 6,
      abilityWave: 12,
      cooldown: 40,
      upgrades: names.map((name, i) => ({ name, note: notes[i] })),
    })),
    ids = definitions.map((d) => d.id);
  function rollPose(t, q, time) {
    const f = clamp((time - q.start) / (q.until - q.start), 0, 1),
      v = f < 0.5 ? f * 2 : (1 - f) * 2;
    return {
      x: t.x + (q.x - t.x) * v,
      y: t.y + (q.y - t.y) * v,
      angle: Math.atan2(q.y - t.y, q.x - t.x),
      f,
    };
  }
  function trainPose(q, time, index = 0) {
    const f = clamp((time - q.runAt - index * 0.65) / 1.35, 0, 1);
    return {
      x: q.x + Math.cos(q.angle) * q.half * (f * 2 - 1),
      y: q.y + Math.sin(q.angle) * q.half * (f * 2 - 1),
      f,
    };
  }
  function segment(p, a, b) {
    const dx = b.x - a.x,
      dy = b.y - a.y,
      n = dx * dx + dy * dy || 1,
      v = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / n, 0, 1);
    return Math.hypot(p.x - a.x - v * dx, p.y - a.y - v * dy);
  }
  function install(Game, api) {
    const { dist, position } = api;
    Object.assign(Game.prototype, {
      clearWorkshop(t) {
        t.shellSnaps = [];
        t.shellRoll = null;
        t.dumplings = [];
        t.chefBursts = [];
        t.railCasts = [];
      },
      fireWorkshop(t) {
        if (t.stunUntil > this.time || t.disabledUntil > this.time) return;
        const s = this.stats(t),
          e = this.targets(t, s)[0];
        t.fireAt = this.time + s.rate;
        if (!e || t.shellRoll) return;
        t.angle = Math.atan2(e.y - t.y, e.x - t.x);
        t.workshopShotAt = this.time;
        t.workshopSerial = (t.workshopSerial || 0) + 1;
        if (t.kind === "shellback") {
          if (t.level >= 3 && t.workshopSerial % (t.level >= 6 ? 4 : 6) === 0) {
            const d = Math.min(dist(t, e) + C * 0.4, s.range),
              a = t.angle;
            t.shellRoll = {
              x: t.x + Math.cos(a) * d,
              y: t.y + Math.sin(a) * d,
              start: this.time,
              until: this.time + 1.65,
              hitIds: [],
              damage: s.damage * (t.level >= 6 ? 5.6 : 2.8),
              px: t.x,
              py: t.y,
            };
            t.fireAt = t.shellRoll.until + 0.15;
          } else {
            t.shellSnaps ??= [];
            if (t.shellSnaps.length < 3)
              t.shellSnaps.push({
                target: e.id,
                x: e.x,
                y: e.y,
                start: this.time,
                at: this.time + 0.22,
                until: this.time + 0.48,
                damage: s.damage,
                hit: false,
              });
          }
        } else if (t.kind === "pressure-chef") {
          t.dumplings ??= [];
          if (t.dumplings.length >= 10) return;
          const big =
            t.level >= 3 && t.workshopSerial % (t.level >= 6 ? 3 : 4) === 0;
          t.dumplings.push({
            target: e.id,
            fromX: t.x,
            fromY: t.y - 15,
            x: e.x,
            y: e.y,
            start: this.time,
            landAt: this.time + 0.48,
            burstAt: this.time + 1.85,
            damage: s.damage * (big ? 7 : 3.8),
            r: C * (big ? 1.6 : 1),
            big,
          });
        } else {
          t.railCasts ??= [];
          if (t.railCasts.length >= 2) return;
          const at = position(
            this.arena,
            e.lane,
            Math.min(
              this.arena.paths[e.lane].total,
              e.progress + this.enemyVelocity(e) * 1.475,
            ),
          );
          const d = dist(t, at),
            scale = d > s.range ? s.range / d : 1,
            x = t.x + (at.x - t.x) * scale,
            y = t.y + (at.y - t.y) * scale;
          const express = t.level >= 6 && t.workshopSerial % 3 === 0;
          t.railCasts.push({
            x,
            y,
            angle: at.angle + Math.PI / 2,
            start: this.time,
            runAt: this.time + 0.8,
            until: this.time + 0.8 + 1.35 + (express ? 0.65 : 0) + 0.35,
            half: C * (t.level >= 5 ? 3.4 : 2.8),
            damage: s.damage * 4.5,
            express,
            hitIds: [[], []],
            previous: [null, null],
          });
        }
      },
      updateWorkshop(t, dt) {
        const s = this.stats(t),
          stopped = t.stunUntil > this.time || t.disabledUntil > this.time;
        if (t.kind === "shellback") {
          for (const q of t.shellSnaps || [])
            if (!q.hit && this.time >= q.at) {
              q.hit = true;
              const e = this.enemies.find(
                (e) =>
                  e.id === q.target &&
                  this.visibleTo(e, s) &&
                  dist(t, e) < s.range + 12,
              );
              if (e && !stopped) {
                q.x = e.x;
                q.y = e.y;
                this.hit(e, q.damage, t.owner, s.pierce, t);
              }
            }
          t.shellSnaps = (t.shellSnaps || []).filter(
            (q) => q.until > this.time,
          );
          const q = t.shellRoll;
          if (q) {
            const p = rollPose(t, q, this.time);
            if (!stopped)
              for (const e of this.enemies)
                if (
                  this.visibleTo(e, s) &&
                  dist(t, e) < s.range + 30 &&
                  !q.hitIds.includes(e.id) &&
                  q.hitIds.length < 125 &&
                  segment(e, { x: q.px, y: q.py }, p) < 34
                ) {
                  q.hitIds.push(e.id);
                  this.hit(e, q.damage, t.owner, t.level >= 4, t);
                  if (!e.dead && t.level >= 4)
                    e.armor = Math.max(0, e.armor - 0.025);
                }
            q.px = p.x;
            q.py = p.y;
            if (this.time >= q.until) t.shellRoll = null;
          }
        } else if (t.kind === "pressure-chef") {
          t.chefBursts = (t.chefBursts || []).filter(
            (q) => q.until > this.time,
          );
          const keep = [];
          for (const q of t.dumplings || []) {
            const carrier = this.enemies.find(
              (e) => e.id === q.target && !e.dead,
            );
            if (carrier) {
              q.x = carrier.x;
              q.y = carrier.y;
            }
            if (this.time < q.burstAt) {
              keep.push(q);
              continue;
            }
            if (!stopped) {
              for (const e of this.enemies)
                if (this.visibleTo(e, s) && dist(e, q) < q.r) {
                  this.hit(e, q.damage, t.owner, s.pierce, t);
                  if (!e.dead && t.level >= 4) {
                    e.burn = Math.max(e.burn || 0, q.damage * 0.08);
                    e.burnUntil = this.time + 3;
                    e.burnOwner = t.owner;
                  }
                }
              t.chefBursts.push({
                x: q.x,
                y: q.y,
                r: q.r,
                start: this.time,
                until: this.time + 0.6,
                big: q.big,
              });
              if (t.chefBursts.length > 10) t.chefBursts.shift();
            }
          }
          t.dumplings = keep;
        } else {
          for (const q of t.railCasts || [])
            for (let i = 0; i < (q.express ? 2 : 1); i++) {
              if (this.time < q.runAt + i * 0.65) continue;
              const p = trainPose(q, this.time, i),
                previous = q.previous[i] || p;
              if (!stopped && p.f < 1)
                for (const e of this.enemies)
                  if (
                    this.visibleTo(e, s) &&
                    dist(t, e) < s.range + 30 &&
                    !q.hitIds[i].includes(e.id) &&
                    q.hitIds[i].length < 125 &&
                    segment(e, previous, p) < 32
                  ) {
                    q.hitIds[i].push(e.id);
                    this.hit(e, q.damage, t.owner, t.level >= 4, t);
                  }
              q.previous[i] = p;
            }
          t.railCasts = (t.railCasts || []).filter((q) => q.until > this.time);
        }
      },
    });
  }
  // Validate persisted transient effects, so an old or truncated save cannot stall combat.
  function valid(t) {
    const finite = (o, k) => o && k.every((p) => Number.isFinite(o[p])),
      hits = (a) =>
        Array.isArray(a) &&
        a.length <= 125 &&
        a.every((id) => typeof id === "string"),
      list = (k, n, check) =>
        t[k] === undefined ||
        (Array.isArray(t[k]) && t[k].length <= n && t[k].every(check));
    return (
      list(
        "shellSnaps",
        3,
        (q) =>
          finite(q, ["x", "y", "start", "at", "until", "damage"]) &&
          typeof q.target === "string",
      ) &&
      (!t.shellRoll ||
        (finite(t.shellRoll, [
          "x",
          "y",
          "start",
          "until",
          "damage",
          "px",
          "py",
        ]) &&
          hits(t.shellRoll.hitIds))) &&
      list(
        "dumplings",
        10,
        (q) =>
          finite(q, [
            "fromX",
            "fromY",
            "x",
            "y",
            "start",
            "landAt",
            "burstAt",
            "damage",
            "r",
          ]) && typeof q.target === "string",
      ) &&
      list("chefBursts", 10, (q) =>
        finite(q, ["x", "y", "r", "start", "until"]),
      ) &&
      list(
        "railCasts",
        2,
        (q) =>
          finite(q, [
            "x",
            "y",
            "angle",
            "start",
            "runAt",
            "until",
            "half",
            "damage",
          ]) &&
          Array.isArray(q.hitIds) &&
          q.hitIds.length === 2 &&
          q.hitIds.every(hits) &&
          Array.isArray(q.previous) &&
          q.previous.length === 2 &&
          q.previous.every((p) => p === null || finite(p, ["x", "y", "f"])),
      )
    );
  }
  const api = {
    definitions,
    ids,
    install,
    validState: valid,
    rollPose,
    trainPose,
  };
  root.GridWorkshop = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
