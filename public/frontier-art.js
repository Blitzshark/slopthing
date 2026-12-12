(function (root) {
  "use strict";
  const TAU = Math.PI * 2,
    C = 48,
    clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const enemyKinds = [
    "bulldozer",
    "wardweaver",
    "skimmer",
    "cinderling",
    "wisp",
  ];
  function line(g, p, c, w = 1) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.beginPath();
    p.forEach((v, i) => (i ? g.lineTo(...v) : g.moveTo(...v)));
    g.stroke();
  }
  function oval(g, x, y, rx, ry, c, a = 0) {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), a, 0, TAU);
    g.fill();
  }
  function poly(g, p, c) {
    g.fillStyle = c;
    g.beginPath();
    p.forEach((v, i) => (i ? g.lineTo(...v) : g.moveTo(...v)));
    g.closePath();
    g.fill();
  }
  function grad(g, x, y, w, h, a, b) {
    const c = g.createLinearGradient(x - w, y - h, x + w, y + h);
    c.addColorStop(0, a);
    c.addColorStop(1, b);
    return c;
  }
  function facet(g, x, y, size, a, color = "#e7adcf") {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    poly(
      g,
      [
        [0, -size],
        [-size * 0.35, -size * 0.25],
        [-size * 0.32, size * 0.4],
        [0, size * 0.6],
        [size * 0.4, size * 0.2],
        [size * 0.3, -size * 0.4],
      ],
      color,
    );
    poly(
      g,
      [
        [0, -size],
        [-size * 0.35, -size * 0.25],
        [0, size * 0.6],
      ],
      "#f5e5ed99",
    );
    poly(
      g,
      [
        [0, -size],
        [size * 0.3, -size * 0.4],
        [size * 0.4, size * 0.2],
        [0, size * 0.6],
      ],
      "#6f5d9b77",
    );
    line(
      g,
      [
        [0, -size],
        [0, size * 0.6],
      ],
      "#fff2ecaa",
      0.7,
    );
    g.restore();
  }
  function web(g, x, y, r, alpha = 1) {
    g.save();
    g.translate(x, y);
    g.globalAlpha *= alpha;
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8;
      line(
        g,
        [
          [0, 0],
          [Math.cos(a) * r, Math.sin(a) * r * 0.65],
        ],
        "#dce5caaa",
        0.8,
      );
    }
    for (let n = 1; n < 4; n++) {
      const rad = (r * n) / 3;
      g.strokeStyle = "#b8d4c088";
      g.lineWidth = 0.7;
      g.beginPath();
      for (let i = 0; i <= 8; i++) {
        const a = (i * TAU) / 8;
        i
          ? g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad * 0.65)
          : g.moveTo(rad, 0);
      }
      g.stroke();
    }
    g.restore();
  }
  function tower(g, d, l, a, time, t = {}) {
    oval(g, 0, 17, 26, 9, "#0b23309a");
    if (d.id === "gearspider") {
      g.save();
      g.rotate(a + Math.PI / 2);
      const q = t.frontier,
        kick = clamp(1 - (time - (q?.attackAt ?? -10)) / 0.35);
      for (const side of [-1, 1])
        for (let i = 0; i < 4; i++) {
          const y = -12 + i * 8,
            sway = Math.sin(time * 1.5 + i) * 1.5;
          line(
            g,
            [
              [side * 7, y],
              [side * (20 + i * 2), y - 8],
              [side * (30 + i), y + 10 + sway],
            ],
            "#182d35",
            5,
          );
          line(
            g,
            [
              [side * 7, y],
              [side * (20 + i * 2), y - 8],
              [side * (30 + i), y + 10 + sway],
            ],
            grad(g, 0, 0, 30, 20, "#d4c69b", "#586a65"),
            2.4,
          );
          oval(g, side * (20 + i * 2), y - 8, 2.8, 2.8, "#a3c8ae");
        }
      oval(g, 0, 7, 14, 18, grad(g, 0, 7, 15, 20, "#d4cfaa", "#455e59"));
      for (let i = 0; i < 4; i++)
        line(
          g,
          [
            [-10, 1 + i * 7],
            [0, 5 + i * 7],
            [10, 1 + i * 7],
          ],
          "#344d4f",
          1,
        );
      oval(g, 0, -13, 11, 12, grad(g, 0, -13, 12, 14, "#7f9b87", "#253e45"));
      for (const side of [-1, 1])
        for (let i = 0; i < (l >= 4 ? 4 : 2); i++)
          oval(g, side * (3 + i * 2), -18 + (i % 2) * 4, 1.5, 1.5, "#e6f5bd");
      for (const side of [-1, 1])
        line(
          g,
          [
            [side * 6, -20],
            [side * (12 - kick * 5), -28],
            [side * 4, -30 - kick * 4],
          ],
          "#c8d8ac",
          2.4,
        );
      if (l >= 2) {
        oval(g, 0, 8, 8, 11, "#273b45");
        for (let i = 0; i < 4; i++)
          line(
            g,
            [
              [-5, 1 + i * 4],
              [5, 1 + i * 4],
            ],
            "#c2ceb4",
            1,
          );
      }
      if (l >= 3) {
        for (const side of [-1, 1]) oval(g, side * 12, 8, 3, 10, "#c8ded5");
      }
      if (l >= 5)
        for (const side of [-1, 1])
          poly(
            g,
            [
              [side * 10, -8],
              [side * 19, -2],
              [side * 16, 12],
              [side * 11, 17],
            ],
            "#b3b38a",
          );
      if (l >= 6) {
        web(g, 0, 7, 20, 0.55);
        facet(g, 0, 3, 7, 0, "#c2e9bd");
      }
      g.restore();
    } else {
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8,
          x = Math.cos(a) * 19,
          y = 8 + Math.sin(a) * 9;
        poly(
          g,
          [
            [x - 5, y - 3],
            [x + 5, y - 3],
            [x + 7, y + 3],
            [x - 4, y + 5],
          ],
          i % 2 ? "#65717d" : "#a2a4a3",
        );
      }
      const charge = t.frontier?.charge || 0,
        pulse = 1 + Math.sin(time * 2) * 0.025;
      g.save();
      g.scale(pulse, pulse);
      for (let i = 0; i < 3 + Math.floor(l / 2); i++) {
        const a = -0.8 + (i * 1.6) / (2 + Math.floor(l / 2)),
          x = Math.sin(a) * 16,
          y = -7 + Math.abs(Math.sin(a)) * 7;
        facet(g, x, y, 18 + l * 2 + (i % 2) * 7, a, "#d89dbe");
      }
      facet(
        g,
        0,
        -14,
        24 + l * 2,
        0,
        grad(g, 0, -16, 18, 30, "#f1d1d7", "#b383c2"),
      );
      if (l >= 2)
        for (const side of [-1, 1])
          facet(g, side * 17, -2, 12, -side * 0.8, "#b5c9e8");
      if (l >= 4) {
        for (let i = 0; i < 4; i++) {
          const a = time * 0.45 + (i * TAU) / 4;
          facet(g, Math.cos(a) * 24, -18 + Math.sin(a) * 7, 5, -a, "#e7c6df");
        }
      }
      if (l >= 6)
        for (const side of [-1, 1])
          facet(g, side * 23, -21, 18, side * 0.7, "#cbb5e9");
      if (charge)
        for (let i = 0; i < charge; i++)
          oval(g, -10 + i * 5, 14, 1.8, 2, "#fff1db");
      g.restore();
    }
  }
  function wheel(g, x, y, r, phase) {
    oval(g, x, y, r, r, "#22353f");
    oval(g, x, y, r * 0.7, r * 0.7, "#89998d");
    for (let i = 0; i < 3; i++) {
      const a = phase + (i * TAU) / 3;
      line(
        g,
        [
          [x, y],
          [x + Math.cos(a) * r * 0.65, y + Math.sin(a) * r * 0.65],
        ],
        "#d6d5b5",
        0.8,
      );
    }
    oval(g, x, y, 1.2, 1.2, "#e3d6aa");
  }
  function enemy(g, e, d, heading, aim, time, low) {
    g.save();
    g.rotate(heading);
    const walk = e.progress * 0.15,
      c = e.look?.accent || d.color;
    if (e.kind === "bulldozer") {
      for (const side of [-1, 1]) {
        poly(
          g,
          [
            [-24, side * 11],
            [-24, side * 20],
            [23, side * 20],
            [23, side * 11],
          ],
          "#344950",
        );
        for (let i = 0; i < 5; i++)
          wheel(g, -18 + i * 9, side * 15, 4, e.progress * 0.15);
      }
      poly(
        g,
        [
          [-22, -11],
          [17, -11],
          [26, 0],
          [17, 11],
          [-22, 11],
        ],
        grad(g, 0, 0, 25, 15, "#b9a278", "#5c655e"),
      );
      poly(
        g,
        [
          [14, -17],
          [30, -21],
          [35, 19],
          [18, 16],
        ],
        "#798b7f",
      );
      line(
        g,
        [
          [30, -18],
          [33, 16],
        ],
        "#ddd4aa",
        2,
      );
      for (let i = 0; i < 3; i++)
        line(
          g,
          [
            [-15, -6 + i * 6],
            [7, -6 + i * 6],
          ],
          "#354f55",
          2,
        );
      oval(g, 10, 0, 5, 5, "#e2c88f");
    } else if (e.kind === "wardweaver") {
      for (const side of [-1, 1])
        for (let i = 0; i < 3; i++) {
          const y = -12 + i * 12;
          line(
            g,
            [
              [0, y],
              [side * 16, y - 5],
              [side * 24, y + Math.sin(walk + i) * 5],
            ],
            "#bacbb5",
            2.5,
          );
        }
      poly(
        g,
        [
          [-12, -18],
          [13, -14],
          [17, 5],
          [0, 20],
          [-16, 5],
        ],
        grad(g, 0, 0, 18, 22, "#a9c5ad", "#355b63"),
      );
      for (let i = 0; i < 3; i++) {
        g.strokeStyle = "#b4e9d0";
        g.lineWidth = 1.3;
        g.beginPath();
        g.ellipse(0, 0, 7 + i * 4, 10 + i * 3, time * 0.4 + i, 0, TAU);
        g.stroke();
      }
      oval(g, 0, 0, 4, 4, "#e2f3d5");
    } else if (e.kind === "skimmer") {
      g.save();
      g.scale(1, 1 + Math.sin(walk * 0.3) * 0.08);
      for (const side of [-1, 1]) {
        poly(
          g,
          [
            [19, 0],
            [-21, side * 25],
            [-10, side * 7],
            [-27, side * 9],
            [-12, 0],
          ],
          grad(g, 0, 0, 25, 25, "#c5d7d9", "#49677d"),
        );
        line(
          g,
          [
            [-18, side * 21],
            [8, side * 3],
          ],
          "#d9e8df",
          1,
        );
      }
      oval(g, 0, 0, 20, 5, "#344f62");
      poly(
        g,
        [
          [15, -3],
          [26, 0],
          [15, 3],
        ],
        "#ede0b9",
      );
      line(
        g,
        [
          [-20, -3],
          [-31, -3],
        ],
        "#b2dcf1",
        2,
      );
      line(
        g,
        [
          [-20, 3],
          [-31, 3],
        ],
        "#b2dcf1",
        2,
      );
      g.restore();
    } else if (e.kind === "cinderling") {
      for (const side of [-1, 1])
        line(
          g,
          [
            [side * 6, 0],
            [side * 12, side * 11],
            [side * 20 + Math.sin(walk) * 5, side * 13],
          ],
          "#a99b7d",
          2.5,
        );
      poly(
        g,
        [
          [-14, -11],
          [10, -9],
          [19, 0],
          [10, 9],
          [-14, 11],
          [-21, 0],
        ],
        grad(g, 0, 0, 20, 12, "#b67755", "#493f40"),
      );
      for (let i = 0; i < 4; i++)
        line(
          g,
          [
            [-11 + i * 6, -6],
            [-11 + i * 6, 6],
          ],
          "#ffc78a",
          1.5,
        );
      for (let i = 0; i < 3; i++)
        poly(
          g,
          [
            [-15, i * 4 - 4],
            [-28 - (Math.sin(time * 12 + i) + 1) * 4, i * 4 - 5],
            [-20, i * 4],
          ],
          i % 2 ? "#f7bd7188" : "#f19066aa",
        );
    } else {
      const lift = Math.sin(time * 2.4) * 3;
      for (let i = 0; i < 4; i++) {
        const a = time * 0.5 + (i * TAU) / 4;
        facet(g, Math.cos(a) * 14, lift + Math.sin(a) * 9, 7, a, c);
      }
      oval(g, 0, lift, 8, 13, grad(g, 0, 0, 9, 15, "#e1d4ed", "#695eab"));
      oval(g, 2, -4 + lift, 2.3, 1.6, "#f4f0c9");
      for (let i = 0; i < 4; i++)
        line(
          g,
          [
            [-6, 8 + lift],
            [-15 - i * 4, 7 + Math.sin(time * 3 + i) * 4],
          ],
          "#bcaae977",
          1.2,
        );
    }
    g.restore();
  }
  function floor(g, m) {
    const sky = m.theme === "sky",
      lava = m.theme === "volcanic";
    if (!sky && !lava && m.theme !== "tidal") return;
    const bg = g.createLinearGradient(0, 0, 0, m.h);
    bg.addColorStop(0, sky ? "#6f96b1" : lava ? "#3b2f35" : "#2c5662");
    bg.addColorStop(1, sky ? "#b3ccd2" : lava ? "#181f2a" : "#163840");
    g.fillStyle = bg;
    g.fillRect(0, 0, m.w, m.h);
    if (sky)
      for (let i = 0; i < 70; i++) {
        const x = (i * 197 + m.seed) % m.w,
          y = (i * 311 + m.seed) % m.h;
        oval(g, x, y, 50 + (i % 5) * 18, 11 + (i % 4) * 5, "#eaf3ed16");
      }
    for (let r = 0; r < m.rows; r++)
      for (let c = 0; c < m.cols; c++) {
        const x = c * C,
          y = r * C,
          wet = root.GridDefense.water(m, c, r);
        if (sky && wet) continue;
        if (!wet) {
          if (sky && !m.landCells.has(c + "," + (r + 1)))
            poly(
              g,
              [
                [x, y + C],
                [x + C, y + C],
                [x + C - 5, y + C + 22],
                [x + 8, y + C + 35],
              ],
              "#4e626c",
            );
          g.fillStyle = sky
            ? (c + r) % 3
              ? "#7d9c8b"
              : "#86a18b"
            : lava
              ? (c + r) % 3
                ? "#46474c"
                : "#505054"
              : (c + r) % 3
                ? "#6e8c82"
                : "#77988a";
          g.fillRect(x, y, C + 0.4, C + 0.4);
          if ((c * 17 + r * 29) % 11 === 0)
            line(
              g,
              [
                [x + 9, y + 29],
                [x + 19, y + 16],
                [x + 31, y + 27],
              ],
              sky ? "#c3c9a933" : lava ? "#a8776d44" : "#a0c5ae44",
              1,
            );
        } else {
          g.fillStyle = lava ? "#ba5b3c" : "#326e7a";
          g.fillRect(x, y, C, C);
          line(
            g,
            [
              [x + 3, y + 21],
              [x + 19, y + 15],
              [x + 37, y + 24],
            ],
            lava ? "#ffd19588" : "#95d8d166",
            1.5,
          );
        }
      }
    for (const path of m.paths) {
      const points = path.cells.map((p) => [(p.c + 0.5) * C, (p.r + 0.5) * C]);
      line(g, points, sky ? "#3e5967" : lava ? "#272c36" : "#31535b", 43);
      line(g, points, sky ? "#c4b591" : lava ? "#8b7e70" : "#b6aa8e", 31);
      line(g, points, "#ece0bc55", 1);
    }
    for (let r = 0; r < m.rows; r++)
      for (let c = 0; c < m.cols; c++)
        if (root.GridDefense.highGround(m, c, r)) {
          const x = c * C,
            y = r * C;
          poly(
            g,
            [
              [x + 2, y + 8],
              [x + 46, y + 8],
              [x + 46, y + 45],
              [x + 2, y + 45],
            ],
            "#556975",
          );
          g.fillStyle = sky ? "#b9c4b2" : lava ? "#9f8c80" : "#a1b9ae";
          g.fillRect(x + 3, y + 3, 42, 32);
          line(
            g,
            [
              [x + 5, y + 4],
              [x + 44, y + 4],
            ],
            "#dfe3c5",
            1,
          );
        }
  }
  function draw(g, game, low) {
    const now = game.time;
    let budget = low ? 36 : 90;
    for (const t of game.towers) {
      if (t.regentSlash?.until > now) {
        const q = t.regentSlash,
          f = clamp((now - q.at) / (q.until - q.at));
        if (now >= q.at) {
          g.save();
          g.translate(t.x, t.y);
          g.rotate(q.angle);
          g.globalAlpha = 1 - f;
          for (let i = 0; i < 3; i++) {
            g.strokeStyle = i % 2 ? "#e4cfb5" : "#c08d81";
            g.lineWidth = 5 - i;
            g.beginPath();
            g.arc(-10, 0, 45 + f * 45 + i * 9, -0.85, 0.85);
            g.stroke();
          }
          g.restore();
        }
      }
      const q = t.frontier;
      if (!q) continue;
      for (const trap of q.traps)
        web(g, trap.x, trap.y, 22, clamp((trap.until - now) / 0.5));
      if (q.active && t.kind === "gearspider") {
        const a = q.active;
        web(
          g,
          a.x,
          a.y,
          C * 1.7,
          clamp((now - a.start) / 0.5) * clamp((a.until - now) / 0.6),
        );
      }
      if (now - (q.eruptAt ?? -10) < 0.7) {
        const f = (now - q.eruptAt) / 0.7;
        g.save();
        g.globalAlpha = 1 - f;
        for (let i = 0; i < 7; i++) {
          const a = (i * TAU) / 7;
          facet(
            g,
            t.x + Math.cos(a) * f * 60,
            t.y + Math.sin(a) * f * 36,
            10 * (1 - f) + 2,
            a,
            "#ecc0df",
          );
        }
        g.restore();
      }
      for (const e of q.events) {
        if (--budget < 0) break;
        const f = clamp((now - e.start) / (e.at - e.start)),
          hit = now >= e.at,
          fade = hit ? clamp((e.until - now) / 0.6) : 1;
        g.save();
        g.globalAlpha = fade;
        if (e.type === "silk") {
          if (!hit) {
            const x = t.x + (e.x - t.x) * f,
              y = t.y + (e.y - t.y) * f;
            line(
              g,
              [
                [t.x, t.y],
                [x, y],
              ],
              "#d8e8c8",
              1.3,
            );
            web(g, x, y, 5, 1);
          } else web(g, e.x, e.y, 18 + (1 - fade) * 8, fade);
        } else if (e.type === "crystal") {
          if (!hit) {
            const x = t.x + (e.x - t.x) * f,
              y = t.y + (e.y - t.y) * f - Math.sin(f * Math.PI) * 17;
            facet(
              g,
              x,
              y,
              10,
              Math.atan2(e.y - t.y, e.x - t.x) + Math.PI / 2,
              "#edbfda",
            );
          } else
            for (let i = 0; i < 5; i++) {
              const a = (i * TAU) / 5;
              facet(
                g,
                e.x + Math.cos(a) * (1 - fade) * 25,
                e.y + Math.sin(a) * (1 - fade) * 18,
                4,
                a,
                "#f0d7e6",
              );
            }
        } else {
          const grow = hit ? fade : f;
          facet(g, e.x, e.y - 7 * grow, 8 + grow * 36, 0, "#dda3cf");
          for (let i = 0; i < 4; i++) {
            const a = (i * TAU) / 4;
            facet(
              g,
              e.x + Math.cos(a) * (hit ? (1 - fade) * 45 : 18),
              e.y + Math.sin(a) * (hit ? (1 - fade) * 25 : 9),
              hit ? 6 : 9,
              a,
              "#d8c1eb",
            );
          }
        }
        g.restore();
      }
    }
    let n = 0;
    for (const e of game.enemies) {
      if (e.fearUntil > now && n++ < (low ? 15 : 35)) {
        g.save();
        g.globalAlpha = clamp((e.fearUntil - now) / 0.5);
        for (let i = 0; i < 3; i++) {
          const y = e.y - 24 - ((now * 14 + i * 7) % 17);
          poly(
            g,
            [
              [e.x - 8 + i * 8, y],
              [e.x - 5 + i * 8, y - 5],
              [e.x - 2 + i * 8, y],
            ],
            "#c4a0db",
          );
        }
        g.restore();
      }
    }
    if (game.mode === "enemy")
      for (const path of game.arena.paths) {
        const p = path.cells[0],
          x = (p.c + 0.5) * C,
          y = (p.r + 0.5) * C;
        g.strokeStyle = "#f4d397";
        g.lineWidth = 3;
        g.beginPath();
        g.ellipse(x, y, 17 + Math.sin(now * 3) * 2, 25, 0, 0, TAU);
        g.stroke();
      }
  }
  root.GridFrontierArt = { enemyKinds, enemy, tower, floor, draw };
})(globalThis);
