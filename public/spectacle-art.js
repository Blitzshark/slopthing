(function (root) {
  "use strict";
  const TAU = Math.PI * 2,
    C = 48,
    clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  function line(g, points, color, width = 1) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.beginPath();
    points.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p)));
    g.stroke();
  }
  function oval(g, x, y, rx, ry, color, rotation = 0) {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rotation, 0, TAU);
    g.fill();
  }
  function poly(g, points, color) {
    g.fillStyle = color;
    g.beginPath();
    points.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p)));
    g.closePath();
    g.fill();
  }
  function gradient(g, x, y, w, h, a, b) {
    const v = g.createLinearGradient(x - w, y - h, x + w, y + h);
    v.addColorStop(0, a);
    v.addColorStop(1, b);
    return v;
  }
  const glowStamps = new Map(),
    cloudStamps = new Map();
  function glow(g, x, y, r, color) {
    let stamp = glowStamps.get(color);
    if (!stamp) {
      stamp = document.createElement("canvas");
      stamp.width = stamp.height = 64;
      const c = stamp.getContext("2d"),
        v = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      v.addColorStop(0, color);
      v.addColorStop(1, color.slice(0, 7) + "00");
      c.fillStyle = v;
      c.fillRect(0, 0, 64, 64);
      if (glowStamps.size >= 48)
        glowStamps.delete(glowStamps.keys().next().value);
      glowStamps.set(color, stamp);
    }
    g.drawImage(stamp, x - r, y - r, r * 2, r * 2);
  }
  function plate(g) {
    oval(g, 0, 13, 25, 13, "#0b1e29aa");
    poly(
      g,
      [
        [-23, 5],
        [0, -5],
        [23, 5],
        [23, 12],
        [0, 22],
        [-23, 12],
      ],
      "#243b48",
    );
    line(
      g,
      [
        [-23, 5],
        [0, 15],
        [23, 5],
      ],
      "#8b9b9d",
      1.1,
    );
  }

  function cloud(g, x, y, size, time, storm = false) {
    let stamp = cloudStamps.get(storm);
    if (!stamp) {
      stamp = document.createElement("canvas");
      stamp.width = 128;
      stamp.height = 64;
      const c = stamp.getContext("2d");
      c.translate(64, 32);
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4,
          xx = Math.cos(a) * (16 + (i % 3) * 4),
          yy = Math.sin(a) * 7;
        oval(
          c,
          xx,
          yy,
          15 + (i % 2) * 4,
          9 + (i % 3),
          gradient(
            c,
            xx,
            yy,
            15,
            9,
            storm ? "#8a9db7" : "#c5dbe0",
            storm ? "#263c58" : "#516b80",
          ),
        );
      }
      line(
        c,
        [
          [-25, 5],
          [-14, 9],
          [1, 10],
          [16, 8],
          [29, 3],
        ],
        "#c5dfed66",
        0.8,
      );
      cloudStamps.set(storm, stamp);
    }
    g.save();
    g.translate(x, y);
    g.scale(size * (1 + Math.sin(time * 1.7) * 0.018), size);
    g.drawImage(stamp, -64, -32);
    if (storm) {
      glow(g, 1, 4, 24, "#b0cafa50");
      line(
        g,
        [
          [-10, 0],
          [-3, 5],
          [3, 1],
          [14, 5],
        ],
        "#d4e7ff",
        1,
      );
    }
    g.restore();
  }
  function stormglass(g, l, a, time, t) {
    plate(g);
    const metal = gradient(g, 0, -6, 22, 35, "#d5bc84", "#655848");
    for (const side of [-1, 1]) {
      line(
        g,
        [
          [side * 19, 11],
          [side * 20, -20],
          [side * 11, -33],
        ],
        metal,
        4,
      );
      oval(g, side * 19, 9, 4, 2, "#bba877");
    }
    oval(g, 0, 10, 17, 7, metal);
    g.fillStyle = gradient(g, 0, -8, 14, 24, "#9dd6e36a", "#182f4766");
    g.beginPath();
    g.moveTo(-12, 8);
    g.bezierCurveTo(-17, -10, -13, -27, 0, -28);
    g.bezierCurveTo(13, -27, 17, -10, 12, 8);
    g.closePath();
    g.fill();
    g.save();
    g.beginPath();
    g.ellipse(0, -9, 12, 20, 0, 0, TAU);
    g.clip();
    cloud(g, 0, -10, 0.42, time, l >= 3);
    g.restore();
    line(
      g,
      [
        [-8, -21],
        [-10, -10],
        [-9, -1],
      ],
      "#deeff4aa",
      1.2,
    );
    for (const side of [-1, 1])
      line(
        g,
        [
          [side * 5, -29],
          [side * 8, -38],
          [side * 13, -39],
        ],
        metal,
        2.3,
      );
    if (l >= 2)
      for (const side of [-1, 1]) {
        oval(
          g,
          side * 17,
          -5,
          4,
          11,
          gradient(g, side * 17, -5, 5, 12, "#bccacf", "#405771"),
        );
        for (let i = 0; i < 4; i++)
          line(
            g,
            [
              [side * 14, -12 + i * 4],
              [side * 20, -12 + i * 4],
            ],
            "#d8c59a",
            1.3,
          );
      }
    if (l >= 4) {
      g.save();
      g.translate(0, -10);
      g.rotate(Math.sin(time) * 0.25);
      g.strokeStyle = "#c5aa76";
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(0, 0, 21, 11, -0.55, 0, TAU);
      g.stroke();
      for (const side of [-1, 1])
        oval(g, side * 17, -side * 6, 2.5, 2.5, "#e3f5f4");
      g.restore();
    }
    if (l >= 6) {
      for (const side of [-1, 1]) {
        poly(
          g,
          [
            [side * 20, -15],
            [side * 28, -22],
            [side * 30, 4],
            [side * 22, 9],
          ],
          gradient(g, side * 25, -8, 8, 20, "#b4aa82", "#425466"),
        );
        line(
          g,
          [
            [side * 24, -14],
            [side * 26, -3],
            [side * 23, 3],
          ],
          "#b7eeff",
          1.1,
        );
      }
      glow(g, 0, -10, 17, "#90cbe733");
    }
    oval(g, 0, -29, 13, 3, metal);
    if (l >= 3) {
      oval(g, 0, -38, 17, 3, metal);
      line(
        g,
        [
          [-17, -38],
          [-17, -33],
        ],
        "#b6dae3",
        1,
      );
      line(
        g,
        [
          [17, -38],
          [17, -33],
        ],
        "#b6dae3",
        1,
      );
    }
    if (l >= 5)
      for (let i = 0; i < 5; i++) {
        const x = -12 + i * 6;
        line(
          g,
          [
            [x, -40],
            [x, -47 - (i % 2) * 5],
          ],
          "#b5c6cd",
          1.6,
        );
        oval(g, x, -47 - (i % 2) * 5, 1.7, 1.7, "#dcf5ee");
      }
    if (t.spectacle?.active) glow(g, 0, -10, 23, "#add8ff88");
    line(
      g,
      [
        [-8, 5],
        [0, 8],
        [8, 5],
      ],
      "#e4d6a4",
      1.5,
    );
  }
  function portal(g, x, y, r, time, color = "#b8a0ef", open = 1) {
    g.save();
    g.translate(x, y);
    g.scale(Math.max(0.01, open), Math.max(0.01, open));
    glow(g, 0, 0, r * 1.4, color + "33");
    oval(g, 0, 0, r * 0.53, r, "#100f28ee");
    for (let i = 0; i < 4; i++) {
      g.strokeStyle = [color + "22", color + "55", color, "#fff3fa"][i];
      g.lineWidth = [9, 5, 2.2, 0.75][i];
      g.beginPath();
      g.ellipse(
        0,
        0,
        r * (0.5 + i * 0.012),
        r * (1 + i * 0.014),
        0,
        time * 0.6 + i * 0.15,
        time * 0.6 + i * 0.15 + TAU * 0.94,
      );
      g.stroke();
    }
    g.save();
    g.beginPath();
    g.ellipse(0, 0, r * 0.48, r * 0.95, 0, 0, TAU);
    g.clip();
    for (let i = 0; i < 6; i++) {
      const a = time * (i % 2 ? -0.7 : 0.5) + i * 2.4,
        rad = r * (0.2 + (i % 3) * 0.24);
      g.strokeStyle = color + "55";
      g.lineWidth = 0.65;
      g.beginPath();
      g.ellipse(
        Math.cos(a) * rad * 0.1,
        Math.sin(a) * rad * 0.2,
        rad * 0.45,
        rad,
        Math.sin(a) * 0.1,
        a,
        a + 3.6,
      );
      g.stroke();
      oval(g, Math.cos(a) * rad * 0.42, Math.sin(a) * rad, 1, 1, "#f7e7ff");
    }
    g.restore();
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8 + time * 0.8;
      g.save();
      g.translate(Math.cos(a) * r * 0.64, Math.sin(a) * r * 1.14);
      g.rotate(a);
      poly(
        g,
        [
          [-1, -3],
          [2, 0],
          [-1, 3],
        ],
        i % 2 ? color : "#eae2fe",
      );
      g.restore();
    }
    g.restore();
  }
  function hailstone(g, x, y, size, spin) {
    g.save();
    g.translate(x, y);
    g.rotate(spin);
    poly(
      g,
      [
        [0, -size],
        [-size * 0.7, -size * 0.3],
        [-size * 0.55, size * 0.6],
        [size * 0.25, size],
        [size * 0.8, 0],
      ],
      "#c6e8f5",
    );
    poly(
      g,
      [
        [0, -size],
        [0, size * 0.25],
        [-size * 0.55, size * 0.6],
        [-size * 0.7, -size * 0.3],
      ],
      "#f2fbf5",
    );
    poly(
      g,
      [
        [0, size * 0.25],
        [size * 0.8, 0],
        [size * 0.25, size],
      ],
      "#679ebb",
    );
    line(
      g,
      [
        [0, -size],
        [0, size * 0.25],
        [size * 0.25, size],
      ],
      "#ffffffbb",
      0.7,
    );
    g.restore();
  }

  function riftLantern(g, l, a, time, t) {
    plate(g);
    for (const side of [-1, 1])
      for (let i = 0; i < (l >= 4 ? 4 : 3); i++) {
        const y = 9 - i * 15,
          xx = side * (22 - Math.max(0, i - 1) * 5),
          sway = Math.sin(time * 1.2 + i) * 1.2;
        poly(
          g,
          [
            [xx - side * 5, y - 5 + sway],
            [xx + side * 4, y - 9 + sway],
            [xx + side * 7, y + 4 + sway],
            [xx - side * 4, y + 7 + sway],
          ],
          gradient(g, xx, y, 8, 9, "#a7a3ba", "#36364b"),
        );
        line(
          g,
          [
            [xx - side * 3, y - 4 + sway],
            [xx + side * 3, y - 6 + sway],
          ],
          "#ded5d1",
          0.7,
        );
        line(
          g,
          [
            [xx, y - 2],
            [xx - side * 2, y + 2],
            [xx + side * 1, y + 4],
          ],
          "#bc99ec",
          0.9,
        );
      }
    if (l >= 2)
      for (const side of [-1, 1]) {
        line(
          g,
          [
            [side * 12, -17],
            [side * 9, -32],
            [side * 4, -38],
          ],
          "#ad967a",
          1,
        );
        oval(g, side * 9, -30, 1.4, 2, "#ead1ff");
      }
    if (l >= 4)
      for (const side of [-1, 1]) {
        poly(
          g,
          [
            [side * 7, -47],
            [side * 12, -55],
            [side * 15, -42],
          ],
          gradient(g, side * 12, -47, 6, 9, "#d1bedb", "#605576"),
        );
        line(
          g,
          [
            [side * 10, -48],
            [side * 13, -44],
          ],
          "#f4dcff",
          0.7,
        );
      }
    if (l >= 6) {
      for (let i = 0; i < 6; i++) {
        const phase = time * 0.6 + (i * TAU) / 6,
          x = Math.cos(phase) * 29,
          y = -9 + Math.sin(phase) * 10;
        poly(
          g,
          [
            [x - 2, y],
            [x, y - 5],
            [x + 3, y],
            [x, y + 4],
          ],
          gradient(g, x, y, 3, 5, "#eee2fe", "#8569bb"),
        );
      }
      glow(g, 0, -14, 24, "#bb9bea22");
    }
    g.save();
    g.translate(0, -15 + Math.sin(time * 2) * 2);
    for (const side of [-1, 1])
      line(
        g,
        [
          [side * 6, -18],
          [side * 5, -6],
        ],
        "#b6a483",
        1.2,
      );
    oval(
      g,
      0,
      -2,
      12,
      15,
      gradient(g, 0, -2, 12, 15, "#bf9ee277", "#34284999"),
    );
    portal(g, 0, -3, 9, time, "#d2a9f8");
    for (let i = 0; i < 4; i++) {
      const a = (i * TAU) / 4 + time * 0.6;
      oval(g, Math.cos(a) * 16, -3 + Math.sin(a) * 7, 1.6, 1.6, "#ebe3ff");
    }
    for (const y of [-19, 12]) {
      poly(
        g,
        [
          [-14, y],
          [0, y - 4],
          [14, y],
          [8, y + 4],
          [-8, y + 4],
        ],
        gradient(g, 0, y, 14, 4, "#cdbfa0", "#5b5364"),
      );
    }
    if (l >= 3) {
      poly(
        g,
        [
          [-7, -24],
          [0, -34],
          [7, -24],
          [0, -20],
        ],
        "#b8a6d5",
      );
      line(
        g,
        [
          [0, -33],
          [0, -22],
        ],
        "#ece0ff",
        1,
      );
    }
    if (l >= 5) {
      for (const side of [-1, 1])
        line(
          g,
          [
            [side * 9, 9],
            [side * 16, 15],
            [side * 12, 20],
          ],
          "#e3c8ac",
          1.2,
        );
    }
    g.restore();
  }
  function tower(g, d, l, a, time, t = {}) {
    if (d.id === "stormglass") stormglass(g, l, a, time, t);
    else riftLantern(g, l, a, time, t);
  }
  function bolt(g, x, y, height, time, width = 2) {
    const points = [];
    for (let i = 0; i <= 7; i++) {
      const f = i / 7;
      points.push([
        x +
          (i === 0 || i === 7
            ? 0
            : Math.sin(i * 19 + time * 55) * 10 * (1 - f * 0.5)),
        y - height + height * f,
      ]);
    }
    line(g, points, "#7ca2ff44", width * 5);
    line(g, points, "#b4dcff", width * 2);
    line(g, points, "#f4fcff", width * 0.65);
  }

  function draw(g, game, low) {
    const now = game.time;
    sharedEffects(g, game, low);
    let budget = low ? 65 : 150;
    for (const t of game.towers) {
      const q = t.spectacle;
      if (!q) continue;
      if (t.kind === "stormglass") {
        const charging = !!q.active;
        cloud(
          g,
          q.cloudX,
          q.cloudY - 68,
          charging ? 1.3 : 0.73,
          now,
          charging || t.level >= 3,
        );
        if (charging) {
          const a = q.active,
            fade = clamp((a.until - now) / 0.6) * clamp((now - a.start) / 0.5);
          g.save();
          g.globalAlpha = fade * 0.7;
          for (let i = 0; i < (low ? 10 : 25); i++) {
            const phase = (now * 2.5 + i * 0.14) % 1,
              x = a.x - 55 + ((i * 37) % 110),
              y = a.y - 64 + phase * 70;
            line(
              g,
              [
                [x, y],
                [x - 2, y + 9],
              ],
              "#9bbfdd",
              0.8,
            );
          }
          g.restore();
        }
      }
      const a = q.active;
      if (t.kind === "rift-lantern" && a) {
        const f = clamp((now - a.start) / 0.7) * clamp((a.until - now) / 0.6),
          r = C * 1.65;
        g.save();
        g.globalAlpha = f;
        oval(g, a.x, a.y, r, r * 0.38, "#191c3ca0");
        for (let i = 0; i < 3; i++) {
          const phase = now * 1.8 + (i * TAU) / 3,
            x = a.x + Math.cos(phase) * r,
            y = a.y + Math.sin(phase) * r * 0.4;
          portal(g, x, y - 7, 11, now + i, "#c6a2f5", f);
          line(
            g,
            [
              [x, y],
              [a.x, a.y],
            ],
            "#c4a4ef33",
            2,
          );
        }
        g.restore();
      }
      for (const e of q.events) {
        if (--budget < 0) break;
        const f = clamp((now - e.start) / (e.at - e.start || 0.1)),
          hit = now >= e.at,
          fade = hit
            ? clamp((e.until - now) / Math.max(0.01, e.until - e.at))
            : 1;
        g.save();
        if (e.type === "hail") {
          if (!hit) {
            const x = e.x + Math.sin(e.id) * 15 * (1 - f),
              y = e.y - 78 * (1 - f);
            line(
              g,
              [
                [x - 2, y - 17],
                [x, y],
              ],
              "#b4e0f177",
              5,
            );
            line(
              g,
              [
                [x, y - 12],
                [x, y],
              ],
              "#e5f7ffcc",
              1.1,
            );
            hailstone(g, x, y, 5.5, e.id + f * 1.5);
          } else {
            g.globalAlpha = fade;
            const radius = 4 + (1 - fade) * 22;
            for (let i = 0; i < (low ? 4 : 7); i++) {
              const a = (i * TAU) / 7 + e.id;
              hailstone(
                g,
                e.x + Math.cos(a) * radius,
                e.y +
                  Math.sin(a) * radius * 0.55 -
                  Math.sin(fade * Math.PI) * 7,
                1.5 + fade * 1.8,
                a,
              );
            }
            g.strokeStyle = "#c4e8f066";
            g.lineWidth = 0.9;
            g.beginPath();
            g.ellipse(e.x, e.y, radius, radius * 0.35, 0, 0, TAU);
            g.stroke();
          }
        } else if (e.type === "lightning" || e.type === "storm") {
          g.globalAlpha = fade;
          if (hit) {
            bolt(g, e.x, e.y, e.type === "storm" ? 88 : 66, now, 2.1);
            glow(g, e.x, e.y, 30, "#b8ddff77");
            for (let i = 0; i < 5; i++) {
              const a = (i * TAU) / 5;
              line(
                g,
                [
                  [e.x, e.y],
                  [e.x + Math.cos(a) * 18, e.y + Math.sin(a) * 12],
                  [e.x + Math.cos(a + 0.2) * 35, e.y + Math.sin(a + 0.2) * 20],
                ],
                "#c2dfff",
                1,
              );
            }
          } else {
            oval(g, e.x, e.y, 14, 6, "#a1c3e455");
          }
        } else if (e.type === "lance") {
          const open = hit ? fade : Math.sin((f * Math.PI) / 2),
            side = { x: Math.cos(e.angle), y: Math.sin(e.angle) };
          portal(
            g,
            t.x + Math.cos(t.angle) * 20,
            t.y + Math.sin(t.angle) * 20 - 8,
            11,
            now,
            "#a58dd9",
            open,
          );
          portal(
            g,
            e.x - side.x * 42,
            e.y - side.y * 42,
            16,
            now + 0.5,
            e.heavy ? "#f0b6dd" : "#b9a3ec",
            open,
          );
          if (hit) {
            g.globalAlpha = fade;
            const from = [e.x - side.x * 42, e.y - side.y * 42],
              to = [e.x + side.x * 70, e.y + side.y * 70];
            line(g, [from, to], "#ad85e74a", 13);
            line(g, [from, to], e.heavy ? "#f0b5ea" : "#c3a5fa", 4);
            line(g, [from, to], "#faf1ff", 1.2);
            glow(g, e.x, e.y, 18, "#c6a4f177");
            for (const winding of [-1, 1]) {
              const points = [];
              for (let i = 0; i <= 10; i++) {
                const n = i / 10,
                  offset = Math.sin(n * TAU * 1.6 - now * 16) * 5 * winding;
                points.push([
                  from[0] + (to[0] - from[0]) * n - side.y * offset,
                  from[1] + (to[1] - from[1]) * n + side.x * offset,
                ]);
              }
              line(g, points, "#d3a7ed99", 1.2);
            }

            for (let i = 0; i < 6; i++) {
              const x = e.x + Math.cos(i * 6 + now) * 22 * (1 - fade),
                y = e.y + Math.sin(i * 6 + now) * 22 * (1 - fade);
              oval(g, x, y, 1.4, 1.4, "#edddff");
            }
          }
        } else if (e.type === "orbit") {
          g.globalAlpha = fade;
          for (let i = 0; i < 4; i++) {
            const a = now * 5 + (i * TAU) / 4;
            line(
              g,
              [
                [
                  e.x + Math.cos(a) * e.radius,
                  e.y + Math.sin(a) * e.radius * 0.38,
                ],
                [e.x, e.y],
              ],
              "#b59ae888",
              1.8,
            );
          }
        } else if (e.type === "collapse") {
          g.globalAlpha = fade;
          const r = e.radius * (1 - fade);
          glow(g, e.x, e.y, r + 10, "#b495e977");
          for (let i = 0; i < 9; i++) {
            const a = (i * TAU) / 9;
            line(
              g,
              [
                [e.x + Math.cos(a) * r * 0.4, e.y + Math.sin(a) * r * 0.4],
                [e.x + Math.cos(a) * r, e.y + Math.sin(a) * r],
              ],
              "#e8d8ff",
              1.6,
            );
          }
        }
        g.restore();
      }
    }
  }
  // Shared accents are bounded and generated from existing simulation events. No new particle simulation.
  function sharedEffects(g, game, low) {
    let count = 0;
    const now = game.time;
    for (const p of game.shots) {
      if (++count > (low ? 24 : 70)) break;
      if (
        ![p.fromX, p.fromY, p.toX, p.toY, p.born, p.at].every(
          Number.isFinite,
        ) ||
        p.at <= p.born
      )
        continue;
      const f = clamp((now - p.born) / (p.at - p.born));
      if (f <= 0 || f >= 1) continue;
      const dx = p.toX - p.fromX,
        dy = p.toY - p.fromY,
        len = Math.hypot(dx, dy) || 1,
        lift =
          p.kind === "mortar"
            ? Math.sin(f * Math.PI) * 70
            : p.kind === "cannon"
              ? Math.sin(f * Math.PI) * 20
              : 0,
        x = p.fromX + dx * f,
        y = p.fromY + dy * f - lift,
        color = game.stats ? root.GridDefense.DEF[p.kind]?.color : "#bedbdd";
      if (!color) continue;
      g.save();
      line(
        g,
        [
          [x - (dx / len) * 10, y - (dy / len) * 10],
          [x, y],
        ],
        color + "55",
        3,
      );
      if (p.kind === "mortar" || p.kind === "cannon" || p.kind === "magician")
        glow(g, x, y, 8, color + "55");
      g.restore();
    }
    count = 0;
    for (let i = game.events.length - 1; i >= 0; i--) {
      if (++count > (low ? 22 : 65)) break;
      const e = game.events[i],
        age = now - e.t;
      if (age > 0.5) break;
      if (age < 0 || ![e.x, e.y].every(Number.isFinite)) continue;
      if (!["destroy", "upgrade", "blast"].includes(e.type)) continue;
      const fade = 1 - age / 0.5,
        n = e.type === "upgrade" ? 8 : 5,
        r = 5 + age * (e.type === "blast" ? 100 : 45);
      g.save();
      g.globalAlpha = fade * 0.65;
      for (let j = 0; j < n; j++) {
        const a = (j * TAU) / n + e.id * 0.7,
          x = e.x + Math.cos(a) * r,
          y = e.y + Math.sin(a) * r * 0.65 - age * 12;
        line(
          g,
          [
            [x, y],
            [x + Math.cos(a) * 4, y + Math.sin(a) * 4],
          ],
          e.type === "upgrade"
            ? "#d6e6b4"
            : e.type === "blast"
              ? "#f4c18c"
              : "#b1c2ba",
          1.2,
        );
      }
      g.restore();
    }
  }
  const api = { tower, draw, stormglass, riftLantern };
  root.GridSpectacleArt = api;
})(globalThis);
