(function (root) {
  "use strict";
  const TAU = Math.PI * 2;
  function line(g, p, c, w = 2) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.lineCap = "round";
    g.beginPath();
    p.forEach((a, i) => (i ? g.lineTo(...a) : g.moveTo(...a)));
    g.stroke();
  }
  function oval(g, x, y, rx, ry, c) {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU);
    g.fill();
  }
  function necromancer(g, level, angle, time, t = {}) {
    g.save();
    const sway = Math.sin(time * 1.8) * 1.3;
    oval(g, 0, 24, 29, 9, "#0b242c77");
    g.fillStyle = "#203540";
    g.beginPath();
    g.moveTo(-13, -20);
    g.lineTo(12, -20);
    g.lineTo(27, 22);
    g.lineTo(10 + sway, 27);
    g.lineTo(-5, 22);
    g.lineTo(-26, 27);
    g.closePath();
    g.fill();
    line(
      g,
      [
        [-11, -15],
        [-17, 13],
        [-22, 24],
      ],
      "#536b70",
      2,
    );
    line(
      g,
      [
        [11, -15],
        [15, 11],
        [23, 23],
      ],
      "#9dbdb0",
      1.5,
    );
    g.fillStyle = "#334b55";
    g.beginPath();
    g.moveTo(-17, -15);
    g.quadraticCurveTo(-17, -40, 0, -43);
    g.quadraticCurveTo(18, -37, 18, -15);
    g.closePath();
    g.fill();
    oval(g, 0, -21, 12, 16, "#102b36");
    oval(g, 0, -23, 8, 10, "#b6c4af");
    oval(g, -3, -25, 2, 3, "#8ce8ba");
    oval(g, 3, -25, 2, 3, "#8ce8ba");
    line(
      g,
      [
        [-4, -17],
        [4, -17],
      ],
      "#344c50",
      2,
    );
    for (const side of [-1, 1]) {
      line(
        g,
        [
          [side * 10, -6],
          [side * 23, 1],
          [side * 28, -7],
        ],
        "#bac7b4",
        4,
      );
      oval(g, side * 28, -7, 4, 5, "#d2d6bd");
      line(
        g,
        [
          [side * 12, -13],
          [side * 24, -17],
          [side * 20, -5],
        ],
        "#749b91",
        3,
      );
    }
    line(
      g,
      [
        [28, 22],
        [28, -38],
      ],
      "#9aa995",
      4,
    );
    line(
      g,
      [
        [28, -38],
        [14, -45],
        [4, -43],
      ],
      "#b6d1b7",
      4,
    );
    oval(g, 28, -38, 5, 7, "#85d7aa");
    line(
      g,
      [
        [0, -9],
        [0, 17],
      ],
      "#b3c9af",
      2,
    );
    for (let i = 0; i < 3; i++) {
      const y = -3 + i * 6;
      line(
        g,
        [
          [-8, y - 2],
          [0, y + 1],
          [8, y - 2],
        ],
        "#93b3a4",
        2,
      );
    }
    g.restore();
  }
  function skeleton(g, p, time) {
    if (p.demonKind && root.GridNecroArt) {
      root.GridNecroArt.demon(g, p, time);
      return;
    }
    g.save();
    g.rotate(p.angle);
    const stride = Math.sin(p.progress * 0.17) * 3;
    oval(g, 4, 0, 6, 7, "#d4d9c2");
    oval(g, 6, -2, 1.5, 1.5, "#29444e");
    oval(g, 6, 2, 1.5, 1.5, "#29444e");
    line(
      g,
      [
        [-4, 0],
        [-14, 0],
      ],
      "#bac9b5",
      3,
    );
    for (const side of [-1, 1]) {
      line(
        g,
        [
          [-6, 0],
          [-9 + stride, side * 9],
          [-2 + stride, side * 12],
        ],
        "#d4d9c2",
        2,
      );
      line(
        g,
        [
          [-13, 0],
          [-18 - stride, side * 7],
          [-21, side * 11],
        ],
        "#a3bba8",
        2,
      );
    }
    g.restore();
  }
  function bee(g, x, y, size, time) {
    if (root.GridNecroArt) {
      root.GridNecroArt.queen(g, x, y, size, time);
      return;
    }
    g.save();
    g.translate(x, y);
    g.scale(size, size);
    const flap = Math.sin(time * 22) * 0.3;
    oval(g, -5, -9, 10, 6 + flap, "#d6f1df88");
    oval(g, 6, -9, 10, 6 - flap, "#e3f7ed99");
    oval(g, 0, 0, 12, 8, "#d5b86c");
    for (const xx of [-6, 0, 6])
      line(
        g,
        [
          [xx, -7],
          [xx, 7],
        ],
        "#394a46",
        3,
      );
    oval(g, 11, -1, 6, 6, "#d1bf85");
    oval(g, 13, -3, 1.5, 1.5, "#223a43");
    g.fillStyle = "#e9d9a2";
    g.beginPath();
    g.moveTo(5, -8);
    g.lineTo(4, -15);
    g.lineTo(9, -12);
    g.lineTo(12, -18);
    g.lineTo(15, -12);
    g.lineTo(19, -15);
    g.lineTo(18, -8);
    g.fill();
    g.restore();
  }
  function draw(g, game, low) {
    for (const e of game.enemies) {
      if (e.koUntil > game.time) {
        for (let i = 0; i < 3; i++) {
          const a = game.time * 2 + (i * TAU) / 3,
            x = e.x + Math.cos(a) * 11,
            y = e.y - 22 + Math.sin(a) * 4;
          line(
            g,
            [
              [x - 3, y],
              [x + 3, y],
              [x, y - 3],
              [x, y + 3],
            ],
            "#eed298",
            1.4,
          );
        }
      }
      if (e.animalBleedUntil > game.time && !low) {
        for (let i = 0; i < 2; i++)
          oval(
            g,
            e.x - 5 + i * 9,
            e.y + 10 + ((game.time * 12 + i * 3) % 10),
            1.6,
            2.7,
            "#b86b68",
          );
      }
      if (game.time - (e.mauledAt ?? -10) < 0.3)
        for (let i = 0; i < 3; i++)
          line(
            g,
            [
              [e.x - 9 + i * 5, e.y - 8],
              [e.x - 14 + i * 5, e.y + 7],
            ],
            "#e6d7b5",
            1.7,
          );
    }
    for (const t of game.towers) {
      if (t.necromancer) {
        g.save();
        g.strokeStyle = "#9ce2bc66";
        g.lineWidth = 1.4;
        g.beginPath();
        g.ellipse(t.x, t.y + 12, 31, 12, 0, 0, TAU);
        g.stroke();
        for (let i = 0; i < 3; i++) {
          const a = game.time * 0.8 + (i * TAU) / 3;
          oval(
            g,
            t.x + Math.cos(a) * 25,
            t.y + Math.sin(a) * 9,
            2,
            3,
            "#a4e2be",
          );
        }
        g.restore();
      }
      if (t.kind === "beekeeper") {
        for (const h of t.hives || []) {
          oval(g, h.x, h.y + 8, 13, 5, "#233c4755");
          for (let i = 0; i < 4; i++)
            oval(g, h.x, h.y + 3 - i * 4, 9 - i, 4, "#bc9f67");
          oval(g, h.x + 2, h.y + 2, 3, 4, "#394c46");
          if (!low)
            for (let i = 0; i < 2; i++) {
              const a = game.time * 3 + i * 3;
              oval(
                g,
                h.x + Math.cos(a) * 15,
                h.y - 7 + Math.sin(a) * 7,
                2,
                1,
                "#e2d491",
              );
            }
        }
        if (t.queen) {
          const q = t.queen,
            f = Math.max(0, Math.min(1, (game.time - q.start) / 1.4));
          oval(g, q.x, q.y + 12, 38 * f, 13 * f, "#192f3a66");
          bee(g, q.x, q.y - 28 * f, Math.max(0.1, f * 3.7), game.time);
          if (game.time - q.pulseAt > -0.1 && game.time >= q.emerge && !low) {
            g.strokeStyle = "#efdaa966";
            g.lineWidth = 3;
            g.beginPath();
            g.ellipse(q.x, q.y, 55, 24, 0, 0, TAU);
            g.stroke();
          }
        }
      }
      if (t.magnetToss) {
        const q = t.magnetToss,
          f = Math.max(0, Math.min(1, (game.time - q.start) / 1.2)),
          pull = Math.min(1, f / 0.45);
        let x = q.x + (t.x - q.x) * pull,
          y = q.y + (t.y - q.y) * pull - 40 * Math.sin((pull * Math.PI) / 2);
        if (f > 0.45) {
          const launch = (f - 0.45) / 0.55;
          x = t.x + (q.x - t.x) * launch;
          y = t.y + (q.y - t.y) * launch - 40 * (1 - launch);
        }
        g.save();
        g.translate(x, y);
        g.scale(0.8, 0.8);
        root.GridEnemyArt.body(
          g,
          { kind: q.kind, look: q.look, progress: 0 },
          root.GridDefense.ENEMIES[q.kind],
          f * 5,
          f * 5,
          game.time,
          low,
        );
        g.restore();
        if (!low)
          line(
            g,
            [
              [t.x, t.y],
              [x, y],
            ],
            "#b9d4de55",
            1,
          );
      }
    }
  }
  function evolution(canvas, scene, now) {
    const g = canvas.getContext("2d"),
      w = canvas.width,
      h = canvas.height,
      f = 1 - scene.remaining / 4.2;
    g.clearRect(0, 0, w, h);
    g.save();
    g.translate(w / 2, h * 0.55);
    const rise = Math.min(1, f * 2);
    g.scale(3 + rise, 3 + rise);
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12 + f * 0.8,
        r = 90 * (1 - Math.min(1, f * 1.8)) + 35;
      line(
        g,
        [
          [Math.cos(a) * r, Math.sin(a) * r * 0.4],
          [Math.cos(a) * (r + 12), Math.sin(a) * (r + 12) * 0.4],
        ],
        "#9bd6b27a",
        1,
      );
    }
    if (f < 0.32) {
      g.globalAlpha = 1 - f / 0.4;
      root.GridSpecialArt.reaper(g, 6, 0, now / 1000, {});
    } else {
      const burst = Math.max(0, 1 - Math.abs(f - 0.45) * 6);
      g.save();
      g.globalAlpha = burst * 0.8;
      g.strokeStyle = "#b8f4d0";
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(0, 10, 35 + burst * 45, 15 + burst * 20, 0, 0, TAU);
      g.stroke();
      g.restore();
      necromancer(g, 6, 0, now / 1000, {});
    }
    g.restore();
  }
  root.GridProgressionArt = { draw, necromancer, skeleton, evolution };
})(globalThis);
