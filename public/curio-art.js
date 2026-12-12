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
  }
  function eightBall(g, x, y, r, time) {
    g.save();
    g.translate(x, y);
    const shade = g.createRadialGradient(-r * 0.35, -r * 0.45, 1, 0, 0, r);
    shade.addColorStop(0, "#686d7c");
    shade.addColorStop(0.32, "#292b3e");
    shade.addColorStop(0.8, "#101322");
    shade.addColorStop(1, "#050912");
    disk(g, 0, 0, r + 2, "#e5b860");
    disk(g, 0, 0, r, shade);
    g.rotate(Math.sin(time * 5) * 0.18);
    disk(g, 2, -1, r * 0.49, "#f5edd7");
    g.fillStyle = "#161d29";
    g.font = "bold " + Math.round(r * 0.85) + "px sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("8", 2, 0);
    g.strokeStyle = "#cdd7e688";
    g.lineWidth = 1.8;
    g.beginPath();
    g.arc(0, 0, r * 0.78, Math.PI * 1.07, Math.PI * 1.42);
    g.stroke();
    g.restore();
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
      if (level >= 6) {
        const flash = time - (state.jackpotAt ?? -10) < 1.3;
        box(g, -20, -24, 40, 10, flash ? "#f5cb6d" : "#171d28", 2);
        g.fillStyle = flash ? "#251c21" : "#e2ba6c";
        g.font = "bold 6px monospace";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(flash ? "JACKPOT" : "8 8 8", 0, -19);
        for (const x of [-22, 22])
          disk(g, x, -21, 2, flash ? "#fff6c5" : "#c4a167");
      }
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
      const kick = Math.max(0, 1 - (time - (state.wreckKickAt ?? -10)) / 0.25);
      if (kick) g.translate(Math.sin(time * 60) * kick * 0.9, 0);
      for (const side of [-1, 1]) {
        box(g, -25, side * 17 - 6, 50, 12, "#263b44", 5);
        for (let i = 0; i < 6; i++)
          line(
            g,
            [
              [-21 + i * 8, side * 17 - 4],
              [-21 + i * 8, side * 17 + 4],
            ],
            "#61726e",
            1.5,
          );
      }
      disk(g, 0, 0, 19, "#68786a");
      disk(g, 0, 0, 15, "#c3a264");
      box(g, -21, -12, 19, 24, "#e0bc72", 4);
      box(g, -18, -9, 13, 12, "#354f59", 2);
      line(
        g,
        [
          [-17, -8],
          [-7, -8],
        ],
        "#afc4b8",
        1.3,
      );
      g.save();
      g.rotate(angle);
      box(g, -16, -10, 12, 20, "#8d9075", 2);
      line(
        g,
        [
          [-2, -6],
          [22, -6],
        ],
        "#2c424b",
        9,
      );
      line(
        g,
        [
          [-2, -6],
          [22, -6],
        ],
        "#d6af6c",
        5,
      );
      line(
        g,
        [
          [0, 7],
          [20, -6],
        ],
        "#a6b1a1",
        1.2,
      );
      disk(g, 21, -6, 4, "#4b6161");
      if (level >= 4) {
        line(
          g,
          [
            [-2, 7],
            [15, 7],
            [22, -6],
          ],
          "#c6a46b",
          3,
        );
      }
      g.restore();
      if (level >= 5) {
        box(g, -20, 8, 11, 3, "#786954", 1);
        disk(g, -13, -13, 2, Math.sin(time * 5) > 0 ? "#f3cc82" : "#9f6855");
      }
      if (!state.curioWorld)
        drawWreck(g, { ...state, x: 0, y: 0, angle, level }, time, true);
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
  function drawWreck(g, t, time, low) {
    const p = root.GridCurios.swingPose(t, time),
      a = t.angle || 0;
    const anchor = {
      x: t.x + Math.cos(a) * 22 + Math.sin(a) * 6,
      y: t.y + Math.sin(a) * 22 - Math.cos(a) * 6,
    };
    const sag = p.striking ? 1.3 : 7 + Math.sin(time * 1.6) * 1.3,
      length = Math.hypot(p.x - anchor.x, p.y - anchor.y),
      n = Math.max(1, Math.ceil(length / (low ? 10 : 7)));
    g.strokeStyle = "#142b36";
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(anchor.x, anchor.y);
    g.quadraticCurveTo(
      (anchor.x + p.x) / 2,
      (anchor.y + p.y) / 2 + sag * 2,
      p.x,
      p.y,
    );
    g.stroke();
    for (let i = 0; i <= n; i++) {
      const f = i / n,
        x = anchor.x + (p.x - anchor.x) * f,
        y = anchor.y + (p.y - anchor.y) * f + 4 * f * (1 - f) * sag;
      g.save();
      g.translate(x, y);
      g.rotate(
        Math.atan2(p.y - anchor.y + 4 * (1 - 2 * f) * sag, p.x - anchor.x),
      );
      g.strokeStyle = i % 2 ? "#c4c6b3" : "#7b9390";
      g.lineWidth = 1.1;
      g.beginPath();
      g.ellipse(0, 0, 3, i % 2 ? 1 : 2, 0, 0, TAU);
      g.stroke();
      g.restore();
    }
    if (t.level >= 3) {
      for (let i = 0; i < 3; i++)
        disk(
          g,
          anchor.x - 9 + i * 7,
          anchor.y - 8,
          1.7,
          i < (t.wreckHits || 0) % 3 ? "#e7bf7c" : "#3c5257",
        );
    }
    if (t.swing?.settle && p.striking && !low) {
      const s = t.swing;
      g.save();
      g.globalAlpha = 0.13;
      g.strokeStyle = "#ead4a7";
      g.lineWidth = 11;
      g.beginPath();
      g.arc(
        t.x,
        t.y,
        s.reach,
        p.angle - (s.direction || 1) * 0.23,
        p.angle,
        s.direction === -1,
      );
      g.stroke();
      g.restore();
    }
    oval(g, p.x + 3, p.y + 11, 15, 5, "#112c3555");
    steelBall(g, p.x, p.y, t.level >= 5 ? 16 : 13);
    const impact = time - (t.swing?.hitAt ?? -10);
    if (impact >= 0 && impact < 0.3) {
      const f = impact / 0.3;
      g.save();
      g.globalAlpha = 1 - f;
      for (let i = 0; i < (low ? 3 : 7); i++) {
        const a = (i * TAU) / 7;
        oval(
          g,
          p.x + Math.cos(a) * (12 + f * 18),
          p.y + 10 + Math.sin(a) * f * 7,
          2 + f * 4,
          1.5 + f * 2,
          "#b0ad8f99",
        );
      }
      g.restore();
    }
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
            b.jackpot ? 4 + i * 1.5 : 1 + i * 0.4,
          );
        if (b.jackpot) {
          disk(g, b.x, b.y, 32, "#e5b85a18");
          root.GridReworkArt.futureBall(g, b, t, time, low);
        } else steelBall(g, b.x, b.y, 5 + Math.min(3, b.hitIds.length * 0.5));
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
      for (const q of t.jackpotEffects || []) {
        const age = time - q.start,
          f = clamp(age / 1.5, 0, 1),
          burst = clamp(age / 0.5, 0, 1);
        g.save();
        g.globalAlpha = 1 - f;
        g.strokeStyle = "#f4d68d";
        g.lineWidth = 5 * (1 - burst) + 1;
        g.beginPath();
        g.arc(q.x, q.y, 8 + burst * C * 1.6, 0, TAU);
        g.stroke();
        if (age < 0.25) disk(g, q.x, q.y, 30 * (1 - age / 0.25), "#fff2bf");
        for (let i = 0; i < (low ? 8 : 18); i++) {
          const a = i * 2.39996,
            spread = (35 + (i % 5) * 13) * Math.min(1, age / 0.7),
            x = q.x + Math.cos(a) * spread,
            y = q.y + Math.sin(a) * spread * 0.6 - age * 85 + age * age * 65,
            width = 2 + Math.abs(Math.cos(age * 12 + i)) * 3;
          oval(g, x, y, width + 1, 6, "#9d6c2a");
          oval(g, x, y - 1, width, 5, "#f4cc6d");
          line(
            g,
            [
              [x, y - 4],
              [x, y + 2],
            ],
            "#fff2b4",
            1,
          );
        }
        g.fillStyle = "#fff0b8";
        g.strokeStyle = "#473329";
        g.lineWidth = 3;
        g.font = "bold 16px monospace";
        g.textAlign = "center";
        const label = "+$" + Math.round(q.payout).toLocaleString();
        g.strokeText(label, q.x, q.y - 36 - age * 16);
        g.fillText(label, q.x, q.y - 36 - age * 16);
        g.restore();
      }
      for (const q of [...(t.stitches || []), ...(t.ripped || [])]) {
        const ripped = q.start !== undefined,
          f = ripped
            ? clamp((time - q.start) / 0.8, 0, 1)
            : clamp((time - q.born) / 0.35, 0, 1);
        const nx = -Math.sin(q.angle),
          ny = Math.cos(q.angle),
          tx = Math.cos(q.angle),
          ty = Math.sin(q.angle),
          len = C * 0.65;
        g.save();
        const hit = clamp(1 - (time - (q.hitAt ?? -10)) / 0.22, 0, 1);
        if (!ripped) {
          for (const side of [-1, 1]) {
            const x = q.x + nx * len * side,
              y = q.y + ny * len * side;
            oval(g, x + 1, y + 2, 4, 2, "#172e3c88");
            line(
              g,
              [
                [x - tx * 4, y - ty * 4],
                [x + tx * 5, y + ty * 5],
              ],
              "#c9bc8e",
              2.3,
            );
            disk(g, x, y, 1.5, "#ebe1bf");
          }
          for (let strand = 0; strand < (low ? 1 : 3); strand++) {
            const points = Array.from({ length: 17 }, (_, i) => {
              const v = (i / 16) * f,
                across = (v * 2 - 1) * len,
                twist =
                  Math.sin(v * Math.PI * 8 + time * 2 + strand * 2.1) *
                  (1 + hit * 3);
              return [
                q.x + nx * across + tx * twist,
                q.y + ny * across + ty * twist - 2,
              ];
            });
            line(
              g,
              points,
              strand === 0
                ? "#2b3343"
                : hit > 0
                  ? "#f5dce7"
                  : strand === 1
                    ? "#d4a0bc"
                    : "#f1d7d2",
              strand === 0 ? 3 : 0.8,
            );
          }
          if (f < 1) {
            const end = {
              x: q.x + nx * (f * 2 - 1) * len,
              y: q.y + ny * (f * 2 - 1) * len,
            };
            g.strokeStyle = "#e0bacd77";
            g.lineWidth = 1;
            g.beginPath();
            g.moveTo(t.x + 19, t.y - 12);
            g.quadraticCurveTo(
              (t.x + end.x) / 2,
              Math.min(t.y, end.y) - 24,
              end.x,
              end.y,
            );
            g.stroke();
            line(
              g,
              [
                [end.x - nx * 7, end.y - ny * 7],
                [end.x + nx * 7, end.y + ny * 7],
              ],
              "#edf1df",
              1.7,
            );
          }
          if (hit > 0)
            for (let i = 0; i < (low ? 2 : 5); i++) {
              const v = (i / 5 + time * 2) % 1,
                x = q.x + nx * (v * 2 - 1) * len,
                y = q.y + ny * (v * 2 - 1) * len;
              g.globalAlpha = hit;
              line(
                g,
                [
                  [x - 2, y],
                  [x + 2, y],
                ],
                "#fff4db",
                1,
              );
              line(
                g,
                [
                  [x, y - 2],
                  [x, y + 2],
                ],
                "#fff4db",
                1,
              );
            }
        } else {
          g.globalAlpha = (1 - f) ** 1.5;
          for (const side of [-1, 1]) {
            const spread = f * 34 * side;
            for (let i = 0; i < (low ? 1 : 3); i++) {
              g.strokeStyle = i ? "#f5e5dc" : "#c37a9b";
              g.lineWidth = i ? 0.8 : 4 * (1 - f) + 1;
              g.beginPath();
              g.moveTo(
                q.x - nx * len + tx * spread,
                q.y - ny * len + ty * spread,
              );
              g.bezierCurveTo(
                q.x - nx * len * 0.4 - tx * spread * 0.6,
                q.y - ny * len * 0.4 - ty * spread * 0.6 - i * 2,
                q.x + nx * len * 0.4 - tx * spread * 0.6,
                q.y + ny * len * 0.4 - ty * spread * 0.6 - i * 2,
                q.x + nx * len + tx * spread,
                q.y + ny * len + ty * spread,
              );
              g.stroke();
            }
          }
        }
        g.restore();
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
      if (t.kind === "wrecking-ball") drawWreck(g, t, time, low);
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
