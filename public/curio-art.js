(function (root) {
  "use strict";
  const TAU = Math.PI * 2,
    C = 48,
    clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function line(g, points, color, width = 2) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.beginPath();
    points.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p)));
    g.stroke();
  }
  function box(g, x, y, w, h, color, r = 3) {
    g.fillStyle = color;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
  }
  function disk(g, x, y, r, color) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, Math.max(0, r), 0, TAU);
    g.fill();
  }
  function oval(g, x, y, rx, ry, color) {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, TAU);
    g.fill();
  }
  function steelBall(g, x, y, r, time = 0) {
    const metal = g.createRadialGradient(x - r * 0.4, y - r * 0.5, 1, x, y, r);
    metal.addColorStop(0, "#edf1db");
    metal.addColorStop(0.3, "#a3b8b6");
    metal.addColorStop(0.65, "#536d73");
    metal.addColorStop(1, "#283b45");
    disk(g, x, y, r, metal);
    line(
      g,
      [
        [x - r * 0.5, y - r * 0.25],
        [x - r * 0.25, y - r * 0.5],
      ],
      "#f1edcb",
      1.5,
    );
    if (r > 10)
      for (let i = 0; i < 3; i++) {
        const a = (i * TAU) / 3 + time * 0.4;
        disk(
          g,
          x + Math.cos(a) * r * 0.6,
          y + Math.sin(a) * r * 0.6,
          1.5,
          "#263e43",
        );
      }
  }
  function tower(g, d, level, angle, time, state = {}) {
    state ||= {};
    g.save();
    oval(g, 0, 23, 28, 7, "#102b3355");
    if (d.id === "pinball") {
      box(g, -21, 11, 7, 16, "#313d46");
      box(g, 15, 11, 7, 16, "#313d46");
      box(g, -27, -28, 54, 47, "#76444e", 5);
      box(g, -25, -25, 50, 12, "#233d45");
      box(g, -20, -22, 40, 6, "#e9b56e", 1);
      g.fillStyle = "#533d4c";
      g.beginPath();
      g.moveTo(-25, -10);
      g.lineTo(25, -10);
      g.lineTo(29, 23);
      g.lineTo(-29, 23);
      g.fill();
      g.fillStyle = "#274952";
      g.beginPath();
      g.moveTo(-20, -9);
      g.lineTo(20, -9);
      g.lineTo(23, 17);
      g.lineTo(-23, 17);
      g.fill();
      for (let i = 0; i < Math.min(5, 2 + level); i++) {
        const x = Math.sin(i * 2.3) * 12,
          y = -4 + (i % 3) * 7;
        disk(g, x, y, 4, "#dab478");
        disk(g, x, y, 2.2, i % 2 ? "#a65d64" : "#72b3ad");
      }
      const flick = Math.sin(time * 8) > 0;
      for (const s of [-1, 1]) {
        line(
          g,
          [
            [s * 4, 13],
            [s * 15, 17],
          ],
          "#e6caa0",
          3,
        );
        disk(g, s * 25, 12, 2.5, flick ? "#dba56f" : "#ae7377");
      }
      steelBall(
        g,
        Math.sin(time * 1.4) * 14,
        3 + Math.cos(time * 2.1) * 8,
        2.5,
      );
      box(g, -10, 23, 20, 5, "#b08075", 1);
      box(g, 8, -20, 6, 2, "#fcf1ba", 0);
      if (level >= 3)
        for (const x of [-17, 0, 17]) disk(g, x, -28, 2, "#e5c276");
      if (level >= 5)
        line(
          g,
          [
            [-27, -25],
            [-31, -3],
            [-28, 18],
          ],
          "#84c1ba",
          1.4,
        );
    } else if (d.id === "stitchwitch") {
      box(g, -29, 12, 58, 13, "#69494e");
      box(g, -25, 13, 50, 3, "#c69b84", 1);
      line(
        g,
        [
          [-23, 25],
          [-26, 30],
        ],
        "#394952",
        3,
      );
      line(
        g,
        [
          [23, 25],
          [26, 30],
        ],
        "#394952",
        3,
      );
      const body = g.createLinearGradient(-20, -22, 22, 12);
      body.addColorStop(0, "#536e70");
      body.addColorStop(0.55, "#304a53");
      body.addColorStop(1, "#233c47");
      g.fillStyle = body;
      g.beginPath();
      g.moveTo(-23, 10);
      g.lineTo(-23, -20);
      g.quadraticCurveTo(-23, -26, -12, -25);
      g.lineTo(16, -25);
      g.quadraticCurveTo(25, -24, 24, -11);
      g.lineTo(17, -11);
      g.lineTo(17, -15);
      g.lineTo(-5, -15);
      g.lineTo(-5, 10);
      g.closePath();
      g.fill();
      line(
        g,
        [
          [-19, -20],
          [-16, -22],
          [16, -22],
        ],
        "#89a69c",
        1.2,
      );
      disk(g, -15, -12, 7, "#20343f");
      disk(g, -15, -12, 4, "#c49e7d");
      line(
        g,
        [
          [-15, -12],
          [-15 + Math.cos(time * 7) * 5, -12 + Math.sin(time * 7) * 5],
        ],
        "#394c50",
        1.5,
      );
      const sewing = Math.sin(time * 20) * 2;
      line(
        g,
        [
          [20, -11],
          [20, 7 + sewing],
        ],
        "#d3dfcd",
        1.2,
      );
      box(g, 14, 9, 14, 2, "#b1b8a7", 1);
      box(g, -2, -34, 13, 9, "#bf9a83", 1);
      for (let i = 0; i < 4; i++)
        line(
          g,
          [
            [-2, -32 + i * 2],
            [11, -32 + i * 2],
          ],
          "#d8b2c0",
          1,
        );
      line(
        g,
        [
          [5, -30],
          [20, -26],
          [20, -11],
        ],
        "#dfb2c8",
        0.8,
      );
      if (level >= 3) {
        box(g, -24, 3, 18, 5, "#8c627b", 1);
        line(
          g,
          [
            [-22, 5],
            [-8, 5],
          ],
          "#dfbcc4",
          1,
        );
      }
      if (level >= 5) {
        line(
          g,
          [
            [-25, 12],
            [-31, -6],
            [-26, -2],
            [-24, -12],
          ],
          "#cdb893",
          2,
        );
        disk(g, -28, -6, 4, "#314d55");
      }
    } else if (d.id === "puppeteer") {
      box(g, -28, 15, 56, 12, "#54464f");
      box(g, -24, 14, 48, 4, "#ccae85", 1);
      box(g, -27, -32, 54, 49, "#342e42", 4);
      box(g, -23, -29, 46, 44, "#1a2a36", 2);
      for (const side of [-1, 1]) {
        g.fillStyle = "#9c5965";
        g.beginPath();
        g.moveTo(side * 24, -29);
        g.lineTo(side * 24, 15);
        g.quadraticCurveTo(side * 15, 7, side * 13, -23);
        g.closePath();
        g.fill();
        line(
          g,
          [
            [side * 22, -27],
            [side * 19, 7],
          ],
          "#c37c7e",
          1.5,
        );
        disk(g, side * 19, -3, 2, "#deb98a");
      }
      box(g, -29, -34, 58, 8, "#74545d", 2);
      for (let i = 0; i < 5; i++) disk(g, -20 + i * 10, -31, 1.5, "#dec395");
      const bob = Math.sin(time * 3) * 2;
      line(
        g,
        [
          [-10, -22],
          [-4, -2 + bob],
        ],
        "#acb6b4",
        0.7,
      );
      line(
        g,
        [
          [10, -22],
          [4, -2 - bob],
        ],
        "#acb6b4",
        0.7,
      );
      oval(g, 0, -6 + bob, 6, 7, "#cdbfa1");
      disk(g, -2, -7 + bob, 1, "#3d3947");
      disk(g, 2, -7 + bob, 1, "#3d3947");
      box(g, -5, 1 + bob, 10, 10, "#9a647d", 2);
      line(
        g,
        [
          [-4, 3 + bob],
          [-11, 7 - bob],
        ],
        "#ba9a8e",
        2,
      );
      line(
        g,
        [
          [4, 3 + bob],
          [11, 7 + bob],
        ],
        "#ba9a8e",
        2,
      );
      if (level >= 4) {
        disk(g, -24, 22, 2, "#d8b287");
        disk(g, 24, 22, 2, "#d8b287");
      }
      if (level >= 6) {
        g.fillStyle = "#d8b287";
        g.beginPath();
        g.moveTo(-8, -35);
        g.lineTo(-5, -42);
        g.lineTo(0, -36);
        g.lineTo(5, -42);
        g.lineTo(8, -35);
        g.fill();
      }
    } else if (d.id === "bubbleworks") {
      box(g, -25, 8, 50, 19, "#405966", 5);
      box(g, -21, 10, 42, 3, "#91c1bb", 1);
      box(g, -19, -22, 20, 31, "#476a72", 5);
      box(g, -16, -19, 14, 26, "#2b444d", 4);
      const liquid = g.createLinearGradient(-15, -2, -2, 8);
      liquid.addColorStop(0, "#b4e2c9");
      liquid.addColorStop(1, "#6caeaa");
      box(g, -15, -3 + Math.sin(time) * 2, 12, 10, liquid, 2);
      for (let i = 0; i < 3; i++) {
        const f = (time * 0.5 + i * 0.33) % 1;
        disk(g, -12 + i * 3, 7 - f * 22, 1.2, "#bddfd1");
      }
      box(g, -20, -25, 22, 6, "#a6aaa2", 2);
      line(
        g,
        [
          [-1, -7],
          [10, -7],
          [12, -20],
        ],
        "#9caaa6",
        5,
      );
      g.strokeStyle = "#d1c49f";
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(14, -24, 8, 11, 0.35, 0, TAU);
      g.stroke();
      disk(g, 13, -25, 5, "#a9d8c934");
      line(
        g,
        [
          [10, -29],
          [12, -31],
        ],
        "#d9f1db",
        1,
      );
      box(g, 9, 10, 11, 9, "#31505c", 2);
      disk(g, 14, 14, 3, "#dbc28b");
      if (level >= 4) {
        line(
          g,
          [
            [-21, 0],
            [-28, -5],
            [-28, -20],
          ],
          "#abb6a6",
          3,
        );
        disk(g, -28, -23, 5, "#9dc9c5");
      }
      if (level >= 5) {
        box(g, -20, 21, 40, 3, "#e1c28c", 1);
        disk(g, 21, 6, 3, "#b3cbb8");
      }
    } else if (d.id === "wrecking-ball") {
      for (const side of [-1, 1]) {
        box(g, side * 17 - 8, 6, 16, 23, "#263b44", 5);
        for (let i = 0; i < 4; i++)
          line(
            g,
            [
              [side * 17 - 6, 9 + i * 5],
              [side * 17 + 6, 9 + i * 5],
            ],
            "#52696a",
            1,
          );
      }
      box(g, -21, -4, 42, 24, "#b59257", 4);
      box(g, -16, -8, 22, 23, "#e0bc72", 3);
      box(g, -13, -5, 16, 12, "#354f59", 2);
      line(
        g,
        [
          [-12, -4],
          [0, -4],
        ],
        "#9cafaa",
        1,
      );
      line(
        g,
        [
          [10, 0],
          [18, -30],
          [30, -39],
        ],
        "#2d424b",
        8,
      );
      line(
        g,
        [
          [10, -1],
          [18, -30],
          [30, -39],
        ],
        "#d9b575",
        4,
      );
      line(
        g,
        [
          [-4, -5],
          [30, -39],
        ],
        "#788581",
        1,
      );
      disk(g, 18, -30, 3, "#e7c78d");
      disk(g, 30, -39, 3, "#596c6d");
      if (!state.swing) {
        const x = 29 + Math.sin(time * 1.8) * 3;
        line(
          g,
          [
            [30, -39],
            [x, -9],
          ],
          "#a3b4b0",
          1.5,
        );
        steelBall(g, x, 0, level >= 5 ? 12 : 10);
      }
      for (let i = 0; i < 3; i++)
        line(
          g,
          [
            [8 + i * 5, 13],
            [10 + i * 5, 7],
          ],
          "#394746",
          2,
        );
      if (level >= 3) box(g, -24, -3, 5, 15, "#6f7c70", 1);
      if (level >= 6) {
        box(g, 8, -10, 7, 5, "#bb7770", 1);
        disk(g, 11, -9, 2, Math.sin(time * 6) > 0 ? "#f6c17d" : "#976157");
      }
    }
    g.restore();
  }
  function bubble(g, x, y, r, time, party) {
    const fill = g.createRadialGradient(x - r * 0.4, y - r * 0.5, 1, x, y, r);
    fill.addColorStop(0, "#cbe6d50a");
    fill.addColorStop(0.72, "#87c8c51a");
    fill.addColorStop(1, "#a4d1df77");
    disk(g, x, y, r, fill);
    for (const [i, col] of ["#e7c6db", "#c7ecd0", "#a6d5ef"].entries()) {
      g.strokeStyle = col;
      g.lineWidth = i ? 0.8 : 1.3;
      g.beginPath();
      g.arc(
        x,
        y,
        r - i * 0.5,
        i * 2.1 + time * 0.3,
        i * 2.1 + 1.8 + time * 0.3,
      );
      g.stroke();
    }
    oval(g, x - r * 0.35, y - r * 0.5, r * 0.28, r * 0.1, "#f0f3dfbb");
    if (party)
      oval(g, x + r * 0.45, y + r * 0.4, r * 0.16, r * 0.07, "#ecc1d8aa");
  }
  function draw(g, game, low) {
    const time = game.time;
    for (const t of game.towers) {
      if (!root.GridCurios.ids.includes(t.kind)) continue;
      g.save();
      if (t.mimic) g.filter = "grayscale(1) brightness(1.25)";
      for (const b of t.balls || []) {
        if (time < b.born) continue;
        const trail = b.trail || [];
        for (let i = 1; i < trail.length; i++)
          line(
            g,
            [
              [trail[i - 1].x, trail[i - 1].y],
              [trail[i].x, trail[i].y],
            ],
            "#ebc58b" +
              Math.round(20 + i * 11)
                .toString(16)
                .padStart(2, "0"),
            1 + i * 0.4,
          );
        steelBall(g, b.x, b.y, 5 + Math.min(3, b.hitIds.length * 0.5));
        if (time - (b.bounceAt || -10) < 0.16) {
          const f = (time - b.bounceAt) / 0.16;
          for (let i = 0; i < (low ? 3 : 6); i++) {
            const a = (i * TAU) / 6;
            line(
              g,
              [
                [b.x + Math.cos(a) * 9, b.y + Math.sin(a) * 9],
                [
                  b.x + Math.cos(a) * (9 + 12 * f),
                  b.y + Math.sin(a) * (9 + 12 * f),
                ],
              ],
              "#f5ddb1",
              1,
            );
          }
        }
      }
      for (const q of [...(t.stitches || []), ...(t.ripped || [])]) {
        const ripped = q.start !== undefined,
          f = ripped
            ? clamp((time - q.start) / 0.8, 0, 1)
            : clamp((time - q.born) / 0.35, 0, 1),
          nx = -Math.sin(q.angle),
          ny = Math.cos(q.angle),
          length = C * 0.75;
        const a = { x: q.x + nx * length, y: q.y + ny * length },
          b = { x: q.x - nx * length, y: q.y - ny * length };
        if (!ripped) {
          disk(g, a.x, a.y, 3, "#bdb89f");
          disk(g, b.x, b.y, 3, "#bdb89f");
          const points = Array.from({ length: 9 }, (_, i) => {
            const v = (i / 8) * f,
              shake =
                time - (q.hitAt || -10) < 0.2
                  ? Math.sin(time * 60 + i) * 3
                  : Math.sin(i * 2 + time) * 0.5;
            return [
              a.x + (b.x - a.x) * v + Math.cos(q.angle) * shake,
              a.y + (b.y - a.y) * v + Math.sin(q.angle) * shake,
            ];
          });
          line(g, points, "#343142", 3.2);
          line(
            g,
            points,
            time - (q.hitAt || -10) < 0.2 ? "#f5d4d2" : "#d7a6c4",
            1.5,
          );
          if (f < 1)
            line(g, [[t.x + 20, t.y - 5], points.at(-1)], "#d4bdab99", 0.8);
        } else {
          g.globalAlpha = 1 - f;
          const tangent = {
            x: Math.cos(q.angle) * f * 34,
            y: Math.sin(q.angle) * f * 34,
          };
          for (const side of [-1, 1])
            line(
              g,
              [
                [a.x + tangent.x * side, a.y + tangent.y * side],
                [q.x - tangent.x * side, q.y - tangent.y * side],
                [b.x + tangent.x * side, b.y + tangent.y * side],
              ],
              "#f2bec9",
              4 * (1 - f) + 1,
            );
          g.globalAlpha = 1;
        }
      }
      for (const q of t.dolls || []) {
        const e = game.enemies.find((e) => e.id === q.id && !e.dead);
        if (!e) continue;
        const y = e.y - 25 + Math.sin(time * 7 + e.id) * 3;
        for (const side of [-1, 1]) {
          g.strokeStyle = "#dfc7dc99";
          g.lineWidth = 0.9;
          g.beginPath();
          g.moveTo(t.x + side * 12, t.y - 30);
          g.quadraticCurveTo(
            (t.x + e.x) / 2,
            Math.min(t.y, e.y) - 40,
            e.x + side * 11,
            y,
          );
          g.stroke();
          line(
            g,
            [
              [e.x + side * 11, y],
              [e.x + side * 7, e.y - 4],
            ],
            "#c9b4c7",
            0.8,
          );
        }
        line(
          g,
          [
            [e.x - 13, y],
            [e.x + 13, y],
          ],
          "#cdb993",
          2.5,
        );
        disk(g, e.x, y, 2.5, "#a5728d");
      }
      for (const q of t.bubbles || []) {
        const e = game.enemies.find((e) => e.id === q.id && !e.dead);
        if (!e) continue;
        const f = clamp((time - q.start) / 0.25, 0, 1),
          lift = root.GridCurios.bubbleLift(e, time);
        bubble(
          g,
          e.x,
          e.y - lift - 3,
          (q.party ? 26 : 22) * (0.4 + f * 0.6),
          time,
          q.party,
        );
        if (f < 1)
          line(
            g,
            [
              [t.x + 14, t.y - 24],
              [e.x, e.y - lift],
            ],
            "#bfded899",
            1,
          );
      }
      for (const q of t.popEffects || []) {
        const f = clamp((time - q.start) / 0.55, 0, 1);
        g.globalAlpha = 1 - f;
        for (let i = 0; i < (low ? 5 : 9); i++) {
          const a = (i * TAU) / 9 + 0.3,
            r = 15 + f * 38;
          disk(
            g,
            q.x + Math.cos(a) * r,
            q.y + Math.sin(a) * r,
            1.5 + (1 - f) * 3,
            i % 2 ? "#cbe3d5" : "#ddb5d0",
          );
        }
        g.globalAlpha = 1;
      }
      if (t.swing) {
        const s = t.swing,
          p = root.GridCurios.swingPose(t, time);
        g.strokeStyle = "#1c303b";
        g.lineWidth = 5;
        g.beginPath();
        g.moveTo(t.x + 10, t.y - 18);
        g.lineTo(p.x, p.y);
        g.stroke();
        g.strokeStyle = "#b9beb1";
        g.lineWidth = 1.5;
        g.setLineDash([3, 3]);
        g.beginPath();
        g.moveTo(t.x + 10, t.y - 18);
        g.lineTo(p.x, p.y);
        g.stroke();
        g.setLineDash([]);
        const start = s.angle + (s.f || 0) - s.arc * 0.5;
        g.globalAlpha = 0.2;
        g.strokeStyle = "#d4bd8f";
        g.lineWidth = s.full ? 18 : 11;
        g.beginPath();
        g.arc(t.x, t.y, s.reach, Math.max(start, p.angle - 0.45), p.angle);
        g.stroke();
        g.globalAlpha = 1;
        oval(g, p.x + 3, p.y + 10, 16, 6, "#112c3555");
        steelBall(g, p.x, p.y, s.full ? 19 : t.level >= 5 ? 16 : 13, time);
        if (time - (s.hitAt || -10) < 0.16)
          for (let i = 0; i < 5; i++) {
            const a = (i * TAU) / 5;
            line(
              g,
              [
                [p.x + Math.cos(a) * 18, p.y + Math.sin(a) * 18],
                [p.x + Math.cos(a) * 30, p.y + Math.sin(a) * 30],
              ],
              "#f5d29d",
              2,
            );
          }
      }
      for (const q of t.curioTraces || []) {
        const f = (time - q.start) / (q.until - q.start);
        g.globalAlpha = 1 - f;
        if (q.type === "suds") bubble(g, q.x, q.y, 10 + f * 14, time, false);
        else if (q.type === "needle") {
          const x = q.fromX + (q.x - q.fromX) * f,
            y = q.fromY + (q.y - q.fromY) * f;
          const a = Math.atan2(q.y - q.fromY, q.x - q.fromX);
          line(
            g,
            [
              [x - Math.cos(a) * 12, y - Math.sin(a) * 12],
              [x, y],
            ],
            "#f3d8bd",
            2,
          );
        }
        g.globalAlpha = 1;
      }
      g.restore();
    }
  }
  root.GridCurioArt = { tower, draw };
})(globalThis);
