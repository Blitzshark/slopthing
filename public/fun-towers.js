(function (root) {
  "use strict";
  const C = 48,
    TAU = Math.PI * 2;
  const definitions = [
    {
      id: "vacuum-works",
      name: "Vacuum Works",
      price: 630,
      unlock: 240,
      damage: 36,
      rate: 1.8,
      range: 3.5,
      air: true,
      color: "#91bdba",
      tag: "PROJECTILE RECOVERY",
      rarity: "epic",
      names: [
        "Air Pump",
        "Intake Filter",
        "Pressure Vessel",
        "Recovery Hose",
        "Turbo Impeller",
        "Closed Circuit",
      ],
      desc: "Fires compressed air slugs. Its intake catches nearby boss projectiles, storing up to three charges to strengthen its next shot. Cannot catch ground hazards.",
    },
    {
      id: "jack-in-the-box",
      name: "Jack-in-the-Box",
      price: 360,
      unlock: 160,
      damage: 65,
      rate: 3.1,
      range: 2.9,
      air: false,
      color: "#c9a1a0",
      tag: "WIND UP / AREA",
      rarity: "rare",
      names: [
        "Spring Box",
        "Heavy Spring",
        "Wide Surprise",
        "Counterweight",
        "Fast Crank",
        "Encore",
      ],
      desc: "Cranks a spring, then pops up to strike a small area. From level 4, every third pop is stronger. Mastery adds a second, smaller pop. Ground enemies only.",
    },
  ].map(({ names, ...d }) => ({
    ...d,
    family: d.id,
    variant: 0,
    base: "tdPlate",
    gun: "tdScout",
    passive: false,
    activeAbility: false,
    ability: d.tag,
    passiveText: "PASSIVE · " + d.tag,
    abilityLevel: 6,
    abilityWave: 12,
    cooldown: 35,
    upgrades: names.map((name, i) => ({
      name,
      note:
        d.id === "vacuum-works"
          ? "More pressure, faster recovery and stronger air slugs."
          : i === 3
            ? "Every third pop has a wider impact and deals 50% more damage."
            : i === 5
              ? "Every pop triggers a second impact at half damage."
              : "A stronger spring, wider impact and shorter crank time.",
    })),
  }));
  definitions.length = 0;
  const ids = definitions.map((d) => d.id);
  function install(Game, api) {
    Object.assign(Game.prototype, {
      fireFun(t) {
        if (t.stunUntil > this.time || t.disabledUntil > this.time) return;
        const s = this.stats(t),
          e = this.targets(t, s)[0];
        if (!e) {
          t.fireAt = this.time + 0.15;
          return;
        }
        t.angle = Math.atan2(e.y - t.y, e.x - t.x);
        t.fireAt = this.time + s.rate;
        if (t.kind === "vacuum-works") {
          const charges = t.vacuumCharges || 0;
          t.vacuumCharges = 0;
          t.vacuumShotAt = this.time;
          const shot = this.specialShot(
            t,
            e,
            { ...s, damage: s.damage * (1 + charges * 0.65) },
            1,
            0.12 + api.dist(t, e) / 1250,
          );
          if (shot) {
            shot.color = "#b9e3d5";
            shot.family = "air-slug";
          }
        } else if (!t.funWindup) {
          t.jackCount = (t.jackCount || 0) + 1;
          const strong = t.level >= 4 && t.jackCount % 3 === 0,
            delay = t.level >= 5 ? 0.38 : 0.55,
            at = api.position(
              this.arena,
              e.lane,
              Math.min(
                this.arena.paths[e.lane].total,
                e.progress + this.enemyVelocity(e) * delay,
              ),
            );
          t.funWindup = {
            x: at.x,
            y: at.y,
            start: this.time,
            at: this.time + delay,
            damage: s.damage * (strong ? 1.5 : 1),
            r: C * (strong ? 1.7 : 1.2),
            strong,
            echo: false,
          };
        }
      },
      updateFun(t) {
        t.funPops = (t.funPops || []).filter((q) => q.until > this.time);
        if (t.stunUntil > this.time || t.disabledUntil > this.time) {
          if (t.funWindup) {
            t.funWindup = null;
            t.fireAt = Math.max(t.fireAt, this.time + 0.5);
          }
          return;
        }
        const s = this.stats(t);
        if (t.kind === "vacuum-works") {
          if ((t.vacuumCharges || 0) >= 3 || (t.vacuumCatchAt || 0) > this.time)
            return;
          const shot = this.bossShots.find((q) => {
            if (
              q.done ||
              q.born > this.time ||
              q.at <= this.time ||
              q.form === "quake"
            )
              return false;
            const f = api.clamp((this.time - q.born) / (q.at - q.born), 0, 1),
              x = q.fromX + (q.toX - q.fromX) * f,
              y = q.fromY + (q.toY - q.fromY) * f;
            return (
              Math.hypot(x - t.x, y - t.y) <
              Math.min(s.range, C * (1.8 + t.level * 0.12))
            );
          });
          if (shot) {
            const f = api.clamp(
              (this.time - shot.born) / (shot.at - shot.born),
              0,
              1,
            );
            t.vacuumCaught = {
              x: shot.fromX + (shot.toX - shot.fromX) * f,
              y: shot.fromY + (shot.toY - shot.fromY) * f,
              start: this.time,
              until: this.time + 0.32,
            };
            this.bossShots = this.bossShots.filter((q) => q !== shot);
            t.vacuumCharges = (t.vacuumCharges || 0) + 1;
            t.vacuumCatchAt = this.time + Math.max(1.2, 3 - t.level * 0.25);
          }
          return;
        }
        const q = t.funWindup;
        if (!q || q.at > this.time) return;
        t.funPops.push({ ...q, start: this.time, until: this.time + 0.45 });
        t.funPops = t.funPops.slice(-4);
        t.jackPopAt = this.time;
        for (const e of this.enemies)
          if (this.visibleTo(e, s) && api.dist(e, q) < q.r) {
            this.hit(e, q.damage, t.owner, s.pierce, t);
            if (
              !e.dead &&
              !q.echo &&
              !e.miniboss &&
              e.kind !== "boss" &&
              (e.jackImmuneUntil || 0) <= this.time
            ) {
              e.progress = Math.max(0, e.progress - C * 0.25);
              Object.assign(e, api.position(this.arena, e.lane, e.progress));
              e.px = e.x;
              e.py = e.y;
              e.jackImmuneUntil = this.time + 2;
            }
          }
        this.emit("impact", {
          x: q.x,
          y: q.y,
          color: "#dfc6a2",
          family: "spring-pop",
        });
        t.funWindup =
          t.level >= 6 && !q.echo
            ? {
                ...q,
                start: this.time,
                at: this.time + 0.35,
                damage: q.damage * 0.5,
                r: q.r * 0.9,
                echo: true,
              }
            : null;
      },
    });
  }
  function box(g, x, y, w, h, c, r = 3) {
    g.fillStyle = c;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
  }
  function disk(g, x, y, r, c) {
    g.fillStyle = c;
    g.beginPath();
    g.arc(x, y, Math.max(0.1, r), 0, TAU);
    g.fill();
  }
  function line(g, p, c, w = 2) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.beginPath();
    p.forEach((a, i) => (i ? g.lineTo(...a) : g.moveTo(...a)));
    g.stroke();
  }
  function tower(g, d, level, angle, time, t = {}) {
    g.save();
    if (d.id === "vacuum-works") {
      box(g, -27, -19, 54, 40, "#526f77");
      box(g, -24, -16, 48, 33, "#9aaea0");
      for (const side of [-1, 1]) {
        box(g, side * 19 - 5, -14, 10, 27, "#3e5963");
        for (let i = 0; i < 4; i++)
          box(g, side * 19 - 3, -10 + i * 5, 6, 2, "#8fa99d", 1);
      }
      box(g, -12, -14, 24, 29, "#3c5763");
      disk(g, 0, 0, 10, "#93b7b4");
      const spin = time * (4 + (t.vacuumCharges || 0));
      for (let i = 0; i < 3; i++) {
        const a = spin + (i * TAU) / 3;
        line(
          g,
          [
            [0, 0],
            [Math.cos(a) * 7, Math.sin(a) * 7],
          ],
          "#36535e",
          3,
        );
      }
      disk(g, 0, 0, 2, "#d6dac0");
      line(
        g,
        [
          [-17, 14],
          [-18, 23],
          [9, 23],
          [15, 9],
        ],
        "#243f4b",
        6,
      );
      line(
        g,
        [
          [-17, 14],
          [-18, 23],
          [9, 23],
          [15, 9],
        ],
        "#90a69e",
        2,
      );
      for (let i = 0; i < 3; i++)
        disk(
          g,
          -8 + i * 8,
          -18,
          2.2,
          i < (t.vacuumCharges || 0) ? "#cce9c8" : "#4d6e74",
        );
      g.save();
      g.rotate(angle);
      box(g, 8, -8, 22 + level, 16, "#738e90");
      box(g, 27 + level, -12, 8, 24, "#b4c4b1");
      box(g, 31 + level, -9, 5, 18, "#2e4b59", 2);
      line(
        g,
        [
          [32 + level, -7],
          [32 + level, 7],
        ],
        "#9cc7bd",
        1.5,
      );
      g.restore();
      if (level >= 4) {
        box(g, -31, -11, 7, 22, "#b7baa3", 2);
        box(g, -30, -7, 5, 4, "#d9ca94", 1);
      }
    } else {
      const wind =
          t.funWindup && !t.funWindup.echo && t.funWindup.at > time
            ? Math.min(
                1,
                (time - t.funWindup.start) /
                  (t.funWindup.at - t.funWindup.start),
              )
            : 0,
        pop = Math.max(0, 1 - (time - (t.jackPopAt ?? -10)) / 0.55),
        lift = Math.sin(pop * Math.PI) * 24;
      box(g, -22, -12, 44, 37, "#364e5e");
      box(g, -19, -9, 38, 31, "#af8f8c");
      for (const x of [-17, 15]) box(g, x, -7, 3, 27, "#d3c199", 1);
      box(g, -13, -3, 26, 20, "#4d6470");
      g.strokeStyle = "#e5cba0";
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(0, 7, 6, -Math.PI / 2, -Math.PI / 2 + Math.max(0.1, wind) * TAU);
      g.stroke();
      line(
        g,
        [
          [22, 9],
          [29, 9],
          [29, 16],
        ],
        "#b9bca4",
        3,
      );
      disk(g, 29, 16, 3, "#d7bc89");
      const lidY = -15 - wind * 3 - pop * 4;
      box(g, -25, lidY, 50, 7, "#d0ba8f", 2);
      line(
        g,
        [
          [-21, lidY + 1],
          [21, lidY + 1],
        ],
        "#e9dac0",
        1,
      );
      if (pop > 0) {
        const headY = -13 - lift;
        line(
          g,
          [
            [-5, -11],
            [6, headY + 13],
            [-5, headY + 9],
            [4, headY + 5],
          ],
          "#b5c5b5",
          3,
        );
        disk(g, 0, headY, 10, "#e2d1af");
        disk(g, -3.5, headY - 2, 1.3, "#304752");
        disk(g, 3.5, headY - 2, 1.3, "#304752");
        disk(g, 0, headY + 1, 2.5, "#b87573");
        line(
          g,
          [
            [-3, headY + 5],
            [0, headY + 6],
            [3, headY + 5],
          ],
          "#5a5960",
          1.2,
        );
        box(g, -12, headY - 12, 24, 5, "#6d8690", 2);
        box(g, -7, headY - 20, 14, 9, "#5a7480", 2);
        for (const side of [-1, 1]) {
          line(
            g,
            [
              [side * 4, headY + 11],
              [side * 16, headY + 7],
            ],
            "#adbca8",
            3,
          );
          disk(g, side * 17, headY + 6, 4, "#e1d7ba");
        }
      }
      if (level >= 4)
        for (const side of [-1, 1])
          box(g, side * 23 - 2, -3, 4, 20, "#b9bfa7", 1);
    }
    g.restore();
  }
  function draw(g, game, low) {
    for (const t of game.towers) {
      if (t.kind === "vacuum-works" && t.vacuumCaught?.until > game.time) {
        const q = t.vacuumCaught,
          f = (game.time - q.start) / 0.32;
        const x = q.x + (t.x - q.x) * f,
          y = q.y + (t.y - q.y) * f;
        line(
          g,
          [
            [x + (q.x - t.x) * 0.08, y + (q.y - t.y) * 0.08],
            [x, y],
          ],
          "#b7e3d7",
          2,
        );
        disk(g, x, y, 3 * (1 - f) + 1, "#d8f0df");
      }
      if (t.kind !== "jack-in-the-box") continue;
      if (t.funWindup && t.funWindup.at > game.time) {
        const q = t.funWindup,
          f = (game.time - q.start) / (q.at - q.start);
        g.save();
        g.globalAlpha = 0.25 + 0.4 * f;
        g.strokeStyle = "#cbaaaa";
        g.lineWidth = 1.5;
        g.setLineDash([4, 5]);
        g.beginPath();
        g.ellipse(q.x, q.y, q.r, q.r * 0.65, 0, 0, TAU);
        g.stroke();
        g.restore();
      }
      for (const q of t.funPops || []) {
        const f = Math.min(1, (game.time - q.start) / 0.45);
        g.save();
        g.globalAlpha = (1 - f) * 0.75;
        g.strokeStyle = q.strong ? "#e7cf9e" : "#d3b5b0";
        g.lineWidth = 3 * (1 - f) + 0.5;
        g.beginPath();
        g.ellipse(q.x, q.y, q.r * f, q.r * f * 0.65, 0, 0, TAU);
        g.stroke();
        if (!low)
          for (let i = 0; i < 8; i++) {
            const a = (i * TAU) / 8;
            box(
              g,
              q.x + Math.cos(a) * q.r * f,
              q.y + Math.sin(a) * q.r * f * 0.65 - f * 12,
              3,
              3,
              i % 2 ? "#a8c8bb" : "#d6b29c",
              0,
            );
          }
        g.restore();
      }
    }
  }
  function validState(t) {
    for (const k of [
      "vacuumCharges",
      "vacuumCatchAt",
      "vacuumShotAt",
      "jackCount",
      "jackPopAt",
    ])
      if (t[k] !== undefined && !Number.isFinite(t[k])) return false;
    if (
      t.vacuumCharges !== undefined &&
      (!Number.isInteger(t.vacuumCharges) ||
        t.vacuumCharges < 0 ||
        t.vacuumCharges > 3)
    )
      return false;
    const valid = (q) =>
      q &&
      ["x", "y", "start", "damage", "r"].every((k) => Number.isFinite(q[k])) &&
      q.damage >= 0 &&
      q.r > 0 &&
      q.r < C * 4;
    if (
      t.funWindup &&
      (!valid(t.funWindup) ||
        !Number.isFinite(t.funWindup.at) ||
        t.funWindup.at < t.funWindup.start)
    )
      return false;
    if (
      t.funPops &&
      (!Array.isArray(t.funPops) ||
        t.funPops.length > 4 ||
        !t.funPops.every((q) => valid(q) && Number.isFinite(q.until)))
    )
      return false;
    if (
      t.vacuumCaught &&
      !["x", "y", "start", "until"].every((k) =>
        Number.isFinite(t.vacuumCaught[k]),
      )
    )
      return false;
    return true;
  }
  const api = { definitions, ids, install, tower, draw, validState };
  root.GridFunTowers = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
