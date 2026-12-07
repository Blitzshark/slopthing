(function (root) {
  "use strict";
  const C = 48,
    TAU = Math.PI * 2;
  const definitions = [
    {
      id: "gatling",
      name: "Gatling",
      price: 620,
      unlock: 220,
      damage: 8,
      rate: 0.22,
      range: 3.3,
      air: true,
      color: "#a7b9ac",
      tag: "SPIN UP",
      names: [
        "Belt Feed",
        "Cooling Jacket",
        "Tracer Belt",
        "Heavy Rotor",
        "Feed Motor",
        "Sustained Fire",
      ],
      desc: "A rotary gun builds heat while tracking enemies. Continuous fire increases damage; switching away or losing targets lets the rotor cool.",
    },
    {
      id: "firework-stand",
      name: "Firework Stand",
      price: 760,
      unlock: 280,
      damage: 48,
      rate: 2.8,
      range: 4.1,
      air: true,
      color: "#d8a896",
      tag: "BURST / STARFALL",
      names: [
        "Festival Rack",
        "Bright Powder",
        "Triple Bloom",
        "Sky Trails",
        "Grand Bouquet",
        "Finale",
      ],
      desc: "Launches arcing fireworks that bloom over the road. Upgrades add staggered bursts; the final tier leaves a shower of damaging stars.",
    },
    {
      id: "flare-lantern",
      name: "Flare Lantern",
      price: 390,
      unlock: 140,
      damage: 16,
      rate: 3,
      range: 3.6,
      air: true,
      color: "#d5c28b",
      tag: "REVEAL / BURN",
      names: [
        "Signal Lamp",
        "Wide Lens",
        "Guiding Light",
        "Long Burn",
        "Beacon Lens",
        "Sunflare",
      ],
      desc: "Places a burning flare on the road. Enemies inside its light are revealed to nearby towers, even when those towers lack hidden detection.",
    },
  ].map(({ names, ...d }) => ({
    ...d,
    family: d.id,
    variant: 0,
    rarity: d.price >= 600 ? "epic" : "rare",
    base: "tdPlate",
    gun: "tdScout",
    passive: false,
    activeAbility: false,
    ability: d.tag,
    passiveText: "PASSIVE · " + d.tag,
    abilityLevel: 6,
    abilityWave: 12,
    cooldown: 30,
    upgrades: names.map((name, i) => ({
      name,
      note:
        d.id === "gatling"
          ? "Stronger feed, faster spin-up and greater sustained damage."
          : d.id === "firework-stand"
            ? "More intense blooms, stronger bursts and longer star trails."
            : "Wider illumination, more burn damage and longer reveals.",
    })),
  }));
  const ids = definitions.map((d) => d.id);
  function install(Game, api) {
    Object.assign(Game.prototype, {
      fireNewTower(t) {
        if (t.stunUntil > this.time || t.disabledUntil > this.time) return;
        const s = this.stats(t),
          targets = this.targets(t, s),
          e = targets[0];
        if (!e) {
          t.fireAt = this.time + 0.15;
          return;
        }
        t.angle = Math.atan2(e.y - t.y, e.x - t.x);
        t.newShotAt = this.time;
        t.fireAt = this.time + s.rate;
        if (t.kind === "gatling") {
          t.spin = Math.min(1, (t.spin || 0) + 0.12);
          const shot = this.specialShot(
            t,
            e,
            { ...s, damage: s.damage * (1 + t.spin * 1.25) },
            1,
            0.08 + api.dist(t, e) / 1700,
          );
          if (shot) shot.color = "#f1d29b";
        } else {
          t.newCasts ??= [];
          if (t.newCasts.length >= 8) return;
          const delay = t.kind === "flare-lantern" ? 0.4 : 0.7,
            p = api.position(
              this.arena,
              e.lane,
              Math.min(
                this.arena.paths[e.lane].total,
                e.progress + this.enemyVelocity(e) * delay,
              ),
            );
          for (
            let i = 0;
            i <
            (t.kind === "flare-lantern"
              ? 1
              : t.level >= 6
                ? 3
                : t.level >= 3
                  ? 2
                  : 1);
            i++
          )
            t.newCasts.push({
              x: p.x + (i - 1) * 18,
              y: p.y,
              start: this.time,
              at: this.time + delay + i * 0.18,
              until:
                this.time +
                delay +
                i * 0.18 +
                (t.kind === "flare-lantern" ? 3 + t.level * 0.25 : 1.1),
              damage: s.damage,
              r:
                C *
                (t.kind === "flare-lantern"
                  ? 1.6 + t.level * 0.13
                  : 1.1 + t.level * 0.04),
              hit: false,
            });
        }
      },
      updateNewTower(t, dt) {
        if (t.kind === "gatling") {
          if (this.time - (t.newShotAt || -10) > 0.35)
            t.spin = Math.max(0, (t.spin || 0) - dt * 0.5);
          return;
        }
        const s = this.stats(t);
        for (const q of t.newCasts || []) {
          if (this.time < q.at) continue;
          if (t.kind === "flare-lantern") {
            for (const e of this.enemies)
              if (!e.dead && api.dist(e, q) < q.r) {
                e.revealedUntil = this.time + 0.4;
                if (this.visibleTo(e, { ...s, hidden: true }))
                  this.hit(e, q.damage * 0.35 * dt, t.owner, true, t);
              }
          } else if (!q.hit) {
            q.hit = true;
            for (const e of this.enemies)
              if (this.visibleTo(e, s) && api.dist(e, q) < q.r)
                this.hit(e, q.damage, t.owner, s.pierce, t);
          } else if (t.level >= 6) {
            for (const e of this.enemies)
              if (this.visibleTo(e, s) && api.dist(e, q) < q.r)
                this.hit(e, q.damage * 0.12 * dt, t.owner, s.pierce, t);
          }
        }
        t.newCasts = (t.newCasts || []).filter((q) => q.until > this.time);
      },
    });
  }
  function box(g, x, y, w, h, c) {
    g.fillStyle = c;
    g.beginPath();
    g.roundRect(x, y, w, h, 3);
    g.fill();
  }
  function oval(g, x, y, rx, ry, c) {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU);
    g.fill();
  }
  function line(g, p, c, w = 2) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.beginPath();
    p.forEach((v, i) => (i ? g.lineTo(...v) : g.moveTo(...v)));
    g.stroke();
  }
  function tower(g, d, l, a, time, t) {
    t ||= {};
    g.save();
    oval(g, 0, 22, 28, 7, "#16313b55");
    box(g, -25, 8, 50, 19, "#526d6c");
    if (d.id === "gatling") {
      g.save();
      g.rotate(a);
      box(g, -19, -14, 33, 28, "#7f998d");
      oval(g, 10, 0, 11, 15, "#2b4752");
      for (let i = 0; i < 4; i++) {
        const y = Math.sin(time * (t.spin ? 20 : 2) + (i * TAU) / 4) * 9;
        line(
          g,
          [
            [8, y],
            [34 + l, y],
          ],
          "#b3c3ae",
          4,
        );
        oval(g, 35 + l, y, 3, 2, "#304a54");
      }
      box(g, -24, -10, 8, 20, "#b9b38e");
      g.restore();
    } else if (d.id === "firework-stand") {
      for (let i = 0; i < Math.min(5, l + 1); i++) {
        const x = -19 + (i * 38) / Math.max(1, Math.min(5, l + 1) - 1);
        box(
          g,
          x - 4,
          -23 - (i % 2) * 7,
          8,
          39 + (i % 2) * 7,
          i % 2 ? "#b8899a" : "#c9b58a",
        );
        box(g, x - 4, -20 - (i % 2) * 7, 8, 4, "#ede2ba");
      }
      box(g, -28, 9, 56, 5, "#c3be9b");
    } else {
      box(g, -18, -27, 36, 41, "#627d7c");
      box(g, -12, -22, 24, 30, "#dbc789");
      oval(g, 0, -8, 8, 13, "#f5e2a8");
      for (const x of [-13, 13])
        line(
          g,
          [
            [x, -23],
            [x, 9],
          ],
          "#2f4e59",
          3,
        );
      box(g, -23, -31, 46, 7, "#a8b7a1");
      box(g, -23, 12, 46, 6, "#a8b7a1");
      if (l >= 3) {
        g.strokeStyle = "#d5c487";
        g.lineWidth = 2;
        g.beginPath();
        g.arc(0, -7, 23, 0, TAU);
        g.stroke();
      }
    }
    if (l >= 5)
      line(
        g,
        [
          [-20, 26],
          [20, 26],
        ],
        "#e1c68f",
        3,
      );
    g.restore();
  }
  function draw(g, game, low) {
    for (const t of game.towers)
      if (ids.includes(t.kind))
        for (const q of t.newCasts || []) {
          g.save();
          const age = game.time - q.start;
          if (game.time < q.at) {
            const f = Math.max(0, Math.min(1, age / (q.at - q.start))),
              x = t.x + (q.x - t.x) * f,
              y = t.y + (q.y - t.y) * f - Math.sin(f * Math.PI) * 90;
            line(
              g,
              [
                [x - 3, y + 12],
                [x, y],
              ],
              "#e6c79c",
              2,
            );
            oval(g, x, y, 3, 4, "#faf0ba");
          } else {
            const f = Math.max(
              0,
              Math.min(1, (game.time - q.at) / (q.until - q.at)),
            );
            if (t.kind === "flare-lantern") {
              g.globalAlpha = 0.1 * (1 - f);
              oval(g, q.x, q.y, q.r, q.r, "#ffe3a1");
              g.globalAlpha = 0.8 * (1 - f);
              oval(g, q.x, q.y, 5, 5, "#fff1bd");
              g.strokeStyle = "#d8c68c";
              g.lineWidth = 1;
              g.beginPath();
              g.arc(q.x, q.y, q.r, 0, TAU);
              g.stroke();
            } else {
              g.globalAlpha = 1 - f;
              for (let i = 0; i < (low ? 8 : 14); i++) {
                const a = (i * TAU) / (low ? 8 : 14),
                  r = q.r * Math.min(1, f * 2);
                line(
                  g,
                  [
                    [
                      q.x + Math.cos(a) * r * 0.55,
                      q.y + Math.sin(a) * r * 0.55,
                    ],
                    [q.x + Math.cos(a) * r, q.y + Math.sin(a) * r],
                  ],
                  ["#e6bd9b", "#b2dfd1", "#d9b4d8"][i % 3],
                  2,
                );
              }
            }
          }
          g.restore();
        }
  }
  function validState(t) {
    return (
      t.newCasts === undefined ||
      (Array.isArray(t.newCasts) &&
        t.newCasts.length <= 10 &&
        t.newCasts.every(
          (q) =>
            q &&
            ["x", "y", "start", "at", "until", "damage", "r"].every((k) =>
              Number.isFinite(q[k]),
            ),
        ))
    );
  }
  const api = { definitions, ids, install, tower, draw, validState };
  root.GridNewTowers = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
