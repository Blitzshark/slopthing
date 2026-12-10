(function (root) {
  "use strict";
  const C = 48,
    clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const specs = [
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
      rate: 2.8,
      range: 4,
      air: false,
      color: "#d9c48d",
      desc: "Fast freight crossings strike across the road. Level 4 unlocks one permanent tunnel per tower: dock it on a boundary wall with movement keys, rotate with Q (P1) or Right Ctrl (P2), and confirm with E or Enter. Maximum level dispatches three crossing express lines.",
      names: [
        "Crossing Signal",
        "Freight Cars",
        "Signal Box",
        "Heavy Locomotive",
        "Main Line",
        "Grand Junction",
      ],
      notes: [
        "A warning signal precedes a physical train crossing.",
        "Longer freight trains and stronger impacts.",
        "Hidden detection and quicker dispatch.",
        "Unlocks a one-use tunnel placement. Trains leave it in a straight line every six seconds.",
        "A wider crossing and stronger locomotives.",
        "Grand Junction dispatches three express trains on crossing lines, each with a separate impact.",
      ],
    },
  ];
  const definitions = specs
      .map(({ names, notes, ...d }) => ({
        ...d,
        family: d.id,
        variant: 0,
        base: "tdPlate",
        gun: "tdScout",
        passive: false,
        activeAbility: d.id === "rail-marshal",
        passiveText: "PASSIVE · " + d.tag,
        ability: d.id === "rail-marshal" ? "Tunnel Entrance" : d.tag,
        abilityText:
          d.id === "rail-marshal"
            ? "Once per tower from level 4: choose a boundary wall and rotate a tunnel. A fast train leaves it every six seconds, damaging and ramming enemies backward."
            : d.desc,
        abilityLevel: d.id === "rail-marshal" ? 4 : 6,
        abilityWave: d.id === "rail-marshal" ? 0 : 12,
        cooldown: 40,
        upgrades: names.map((name, i) => ({ name, note: notes[i] })),
      }))
      .filter((d) => d.id !== "pressure-chef"),
    ids = definitions.map((d) => d.id);
  function trainPose(q, time, index = 0) {
    const delay = q.stagger ?? 0.65,
      duration = q.duration ?? 1.35;
    const f = clamp((time - q.runAt - index * delay) / duration, 0, 1);
    const angle = q.angle + (q.junction && index === 1 ? Math.PI / 2 : 0);
    return {
      x: q.x + Math.cos(angle) * q.half * (f * 2 - 1),
      y: q.y + Math.sin(angle) * q.half * (f * 2 - 1),
      f,
      angle,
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
      railWallFacing(c, r, direction) {
        const m = this.arena;
        return (
          (c === 0 && direction === 0) ||
          (r === 0 && direction === 1) ||
          (c === m.cols - 1 && direction === 2) ||
          (r === m.rows - 1 && direction === 3)
        );
      },
      railDock(c, r) {
        const m = this.arena,
          choices = [
            { c: 0, r, direction: 0, d: c },
            { c, r: 0, direction: 1, d: r },
            { c: m.cols - 1, r, direction: 2, d: m.cols - 1 - c },
            { c, r: m.rows - 1, direction: 3, d: m.rows - 1 - r },
          ];
        choices.sort((a, b) => a.d - b.d);
        const { d, ...site } = choices[0];
        return site;
      },
      railOrderFor(id) {
        return this.railOrders.find((o) => o.owner === id);
      },
      beginRailTunnel(id, t) {
        if (t.mimic) {
          if (t.railTunnelUsed)
            return { ok: false, reason: "Tunnel already deployed." };
          const e = this.targets(t, this.stats(t))[0];
          if (!e) return { ok: false, reason: "No target for tunnel." };
          const dock = this.railDock(Math.floor(e.x / C), Math.floor(e.y / C));
          if (
            !this.towerAt(dock.c, dock.r) &&
            !this.railTunnels.some((o) => o.c === dock.c && o.r === dock.r)
          ) {
            this.railTunnels.push({
              ...dock,
              owner: t.owner,
              sourceId: t.id,
              x: (dock.c + 0.5) * C,
              y: (dock.r + 0.5) * C,
              nextAt: this.time,
            });
            t.railTunnelUsed = true;
            return { ok: true };
          }
          return { ok: false, reason: "No tunnel site." };
        }
        if (t.railTunnelUsed)
          return { ok: false, reason: "This tunnel has already been placed." };
        if (this.railOrderFor(id))
          return { ok: false, reason: "Confirm or cancel the current tunnel." };
        t.railCasts = [];
        if (this._previewUnlimitedAbilities)
          this.railTrains = this.railTrains.filter((q) => q.sourceId !== t.id);
        const p = this.players[id];
        this.railOrders.push({
          owner: id,
          sourceId: t.id,
          ...this.railDock(p.c, p.r),
        });
        return {
          ok: true,
          reason:
            "Move to place tunnel · Q / Right Ctrl rotate · E / Enter confirm · Esc cancel.",
        };
      },
      aimRailTunnel(id, x, y) {
        const o = this.railOrderFor(id);
        if (!o) return false;
        o.c = clamp(o.c + Math.sign(x), 0, this.arena.cols - 1);
        o.r = clamp(o.r + Math.sign(y), 0, this.arena.rows - 1);
        if (!this.railWallFacing(o.c, o.r, o.direction)) {
          const dock = this.railDock(o.c, o.r);
          if (dock.c === o.c && dock.r === o.r) o.direction = dock.direction;
        }
        return true;
      },
      rotateRailTunnel(id) {
        const o = this.railOrderFor(id);
        if (o) {
          for (let i = 1; i <= 4; i++) {
            const next = (o.direction + i) % 4;
            if (this.railWallFacing(o.c, o.r, next)) {
              o.direction = next;
              break;
            }
          }
        }
        return !!o;
      },
      cancelRailTunnel(id) {
        this.railOrders = this.railOrders.filter((o) => o.owner !== id);
        return { ok: true };
      },
      confirmRailTunnel(id) {
        const o = this.railOrderFor(id),
          t = this.towers.find((t) => t.id === o?.sourceId);
        if (
          !o ||
          !t ||
          this.phase !== "playing" ||
          !this.canControl(id, t) ||
          t.railTunnelUsed
        )
          return { ok: false, reason: "Tunnel unavailable." };
        if (t.stunUntil > this.time || t.disabledUntil > this.time)
          return { ok: false, reason: "Tower is disrupted." };
        if (
          !this.railWallFacing(o.c, o.r, o.direction) ||
          this.towerAt(o.c, o.r) ||
          api.water(this.arena, o.c, o.r) ||
          api.highGround(this.arena, o.c, o.r) ||
          this.railTunnels.some((q) => q.c === o.c && q.r === o.r)
        )
          return {
            ok: false,
            reason: "Dock the entrance against a boundary wall, facing inward.",
          };
        this.railTunnels.push({
          ...o,
          x: (o.c + 0.5) * C,
          y: (o.r + 0.5) * C,
          nextAt: this.time + 0.5,
        });
        t.railTunnelUsed = true;
        this.cancelRailTunnel(id);
        this.emit("ability", { x: t.x, y: t.y, kind: t.kind });
        return { ok: true };
      },
      updateRailTunnels(dt) {
        this.railOrders = this.railOrders.filter((o) =>
          this.towers.some((t) => t.id === o.sourceId),
        );
        this.railTunnels = this.railTunnels.filter((o) =>
          this.towers.some((t) => t.id === o.sourceId),
        );
        for (const o of this.railTunnels) {
          const t = this.towers.find((t) => t.id === o.sourceId);
          if (
            this.time >= o.nextAt &&
            t.stunUntil <= this.time &&
            !(t.disabledUntil > this.time) &&
            this.railTrains.length < 24
          ) {
            o.nextAt = this.time + 6;
            this.railTrains.push({
              sourceId: t.id,
              owner: t.owner,
              x: o.x,
              y: o.y,
              angle: (o.direction * Math.PI) / 2,
              start: this.time,
              until: this.time + 5,
              damage: this.stats(t).damage * 5,
              hitIds: [],
            });
          }
        }
        for (const q of this.railTrains) {
          const old = { x: q.x, y: q.y },
            t = this.towers.find((t) => t.id === q.sourceId);
          if (!t) continue;
          q.x += Math.cos(q.angle) * 720 * dt;
          q.y += Math.sin(q.angle) * 720 * dt;
          for (const e of this.enemies)
            if (
              this.visibleTo(e, this.stats(t)) &&
              !q.hitIds.includes(e.id) &&
              q.hitIds.length < 125 &&
              segment(e, old, q) < 31
            ) {
              q.hitIds.push(e.id);
              this.hit(e, q.damage, q.owner, true, t);
              if (!e.dead && !(e.railPushReady > this.time)) {
                e.wreckPushLeft = Math.max(
                  e.wreckPushLeft || 0,
                  e.kind === "boss" ? 10 : e.miniboss ? 25 : 65,
                );
                e.railPushReady = this.time + 6;
              }
            }
        }
        this.railTrains = this.railTrains.filter(
          (q) =>
            q.until > this.time &&
            q.x > -180 &&
            q.y > -180 &&
            q.x < this.arena.w + 180 &&
            q.y < this.arena.h + 180 &&
            this.towers.some((t) => t.id === q.sourceId),
        );
      },
      clearWorkshop(t) {
        t.dumplings = [];
        t.chefBursts = [];
        t.railCasts = [];
      },
      fireWorkshop(t) {
        if (
          t.kind === "rail-marshal" &&
          (this.railOrders.some((o) => o.sourceId === t.id) ||
            (this._previewUnlimitedAbilities &&
              this.railTunnels.some((o) => o.sourceId === t.id)))
        ) {
          t.fireAt = this.time + 0.2;
          return;
        }
        if (t.stunUntil > this.time || t.disabledUntil > this.time) return;
        const s = this.stats(t),
          e = this.targets(t, s)[0];
        t.fireAt = this.time + s.rate;
        if (!e) return;
        t.angle = Math.atan2(e.y - t.y, e.x - t.x);
        t.workshopShotAt = this.time;
        t.workshopSerial = (t.workshopSerial || 0) + 1;
        if (t.kind === "pressure-chef") {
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
              e.progress + this.enemyVelocity(e) * 0.8,
            ),
          );
          const d = dist(t, at),
            scale = d > s.range ? s.range / d : 1,
            x = t.x + (at.x - t.x) * scale,
            y = t.y + (at.y - t.y) * scale;
          const express = t.level >= 6;
          t.railCasts.push({
            x,
            y,
            angle: at.angle + Math.PI / 2,
            start: this.time,
            runAt: this.time + 0.4,
            until: this.time + 0.4 + 0.8 + (express ? 0.56 : 0) + 0.35,
            duration: 0.8,
            stagger: 0.28,
            junction: express,
            half: C * (t.level >= 5 ? 3.4 : 2.8),
            damage: s.damage * 4.5,
            express,
            hitIds: [[], [], []],
            previous: [null, null, null],
          });
        }
      },
      updateWorkshop(t, dt) {
        const s = this.stats(t),
          stopped = t.stunUntil > this.time || t.disabledUntil > this.time;
        if (t.kind === "pressure-chef") {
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
            for (let i = 0; i < (q.junction ? 3 : q.express ? 2 : 1); i++) {
              if (this.time < q.runAt + i * (q.stagger ?? 0.65)) continue;
              const p = trainPose(q, this.time, i),
                previous = q.previous[i] || p;
              if (!stopped)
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
          [2, 3].includes(q.hitIds.length) &&
          q.hitIds.every(hits) &&
          Array.isArray(q.previous) &&
          [2, 3].includes(q.previous.length) &&
          q.previous.every((p) => p === null || finite(p, ["x", "y", "f"])),
      )
    );
  }
  const api = {
    definitions,
    ids,
    install,
    validState: valid,
    validRailState(g) {
      const list = (key, max, check) =>
        g[key] === undefined ||
        (Array.isArray(g[key]) && g[key].length <= max && g[key].every(check));
      const coords = (o) =>
        o &&
        typeof o.sourceId === "string" &&
        Number.isInteger(o.owner) &&
        o.owner >= 0 &&
        o.owner < 2 &&
        Number.isInteger(o.c) &&
        o.c >= 0 &&
        Number.isInteger(o.r) &&
        o.r >= 0 &&
        Number.isInteger(o.direction) &&
        o.direction >= 0 &&
        o.direction < 4;
      return (
        list("railOrders", 2, coords) &&
        list(
          "railTunnels",
          36,
          (o) =>
            coords(o) &&
            ["x", "y", "nextAt"].every((k) => Number.isFinite(o[k])),
        ) &&
        list(
          "railTrains",
          24,
          (q) =>
            q &&
            typeof q.sourceId === "string" &&
            ["x", "y", "angle", "start", "until", "damage", "owner"].every(
              (k) => Number.isFinite(q[k]),
            ) &&
            Array.isArray(q.hitIds) &&
            q.hitIds.length <= 125 &&
            q.hitIds.every((id) => typeof id === "string"),
        )
      );
    },
    trainPose,
  };
  root.GridWorkshop = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
