(function (root) {
  "use strict";
  const TAU = Math.PI * 2,
    clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function line(g, p, c, w = 2) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.beginPath();
    p.forEach((v, i) => (i ? g.lineTo(...v) : g.moveTo(...v)));
    g.stroke();
  }
  function box(g, x, y, w, h, c, r = 2) {
    g.fillStyle = c;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
  }
  function disk(g, x, y, r, c) {
    g.fillStyle = c;
    g.beginPath();
    g.arc(x, y, Math.max(0, r), 0, TAU);
    g.fill();
  }
  function poly(g, p, c) {
    g.fillStyle = c;
    g.beginPath();
    p.forEach((v, i) => (i ? g.lineTo(...v) : g.moveTo(...v)));
    g.closePath();
    g.fill();
  }
  function bell(g, x, y, size, time, age) {
    g.save();
    g.translate(x, y);
    g.scale(size, size);
    const swing =
      age >= 0 && age < 1.2
        ? Math.sin(age * 16) * 0.23 * Math.exp(-age * 2)
        : Math.sin(time * 0.7) * 0.012;
    g.rotate(swing);
    const bronze = g.createLinearGradient(-17, -22, 20, 22);
    bronze.addColorStop(0, "#5e5246");
    bronze.addColorStop(0.3, "#d4af6b");
    bronze.addColorStop(0.53, "#edcd88");
    bronze.addColorStop(0.76, "#ac834f");
    bronze.addColorStop(1, "#554839");
    g.fillStyle = bronze;
    g.beginPath();
    g.moveTo(-21, 20);
    g.bezierCurveTo(-15, 14, -13, 8, -13, -9);
    g.bezierCurveTo(-13, -27, 13, -27, 13, -9);
    g.bezierCurveTo(13, 8, 15, 14, 21, 20);
    g.quadraticCurveTo(0, 28, -21, 20);
    g.fill();
    g.fillStyle = "#544534";
    g.beginPath();
    g.ellipse(0, 21, 21, 5, 0, 0, TAU);
    g.fill();
    line(
      g,
      [
        [-19, 18],
        [-11, 20],
        [0, 21],
        [11, 20],
        [19, 18],
      ],
      "#f0ce87",
      2,
    );
    line(
      g,
      [
        [-10, -9],
        [-7, -12],
        [8, -12],
        [11, -8],
      ],
      "#92723f",
      1,
    );
    disk(g, 0, -24, 3, "#e8c47c");
    box(g, -3, -30, 6, 6, "#95855a", 1);
    line(
      g,
      [
        [0, 0],
        [Math.sin(time * 5 + age) * 5, 20],
      ],
      "#463e37",
      2,
    );
    disk(g, Math.sin(time * 5 + age) * 5, 20, 4, "#bda171");
    g.strokeStyle = "#a47f46";
    g.lineWidth = 1;
    g.beginPath();
    g.arc(0, 3, 5, 0, TAU);
    g.stroke();
    disk(g, 0, 3, 1.7, "#f4dfac");
    g.restore();
  }
  function piece(g, x, y, kind, size = 1, color = "#ddd9c6", time = 0) {
    g.save();
    g.translate(x, y);
    g.scale(size, size);
    const body = g.createLinearGradient(-14, -35, 15, 14);
    body.addColorStop(0, color);
    body.addColorStop(0.45, color === "#393547" ? "#686275" : "#eee4cf");
    body.addColorStop(1, color === "#393547" ? "#201e2d" : "#8f8ca3");
    g.fillStyle = body;
    g.beginPath();
    g.moveTo(-15, 15);
    g.lineTo(-13, 8);
    g.quadraticCurveTo(-5, 5, -5, -12);
    g.lineTo(5, -12);
    g.quadraticCurveTo(5, 5, 13, 8);
    g.lineTo(15, 15);
    g.closePath();
    g.fill();
    box(g, -16, 12, 32, 6, "#6b6983", 2);
    box(g, -15, 10, 30, 4, color, 1);
    line(
      g,
      [
        [-10, 5],
        [10, 5],
      ],
      "#a4a2ac",
      1,
    );
    if (kind === "pawn") {
      disk(g, 0, -25, 10, body);
      box(g, -9, -13, 18, 5, color, 2);
      line(
        g,
        [
          [-4, -30],
          [0, -33],
          [4, -31],
        ],
        color === "#393547" ? "#a4a2b3" : "#fff7df",
        1.5,
      );
    } else if (kind === "knight") {
      poly(
        g,
        [
          [-9, -7],
          [-10, -20],
          [-4, -32],
          [0, -41],
          [5, -35],
          [12, -31],
          [17, -19],
          [7, -17],
          [4, -22],
          [-1, -18],
          [1, -7],
        ],
        body,
      );
      line(
        g,
        [
          [-6, -21],
          [-2, -32],
          [2, -34],
        ],
        "#7e7d93",
        2,
      );
      disk(g, 7, -29, 1.5, "#4b4c64");
      poly(
        g,
        [
          [-3, -34],
          [-1, -42],
          [2, -35],
        ],
        color,
      );
    } else if (kind === "rook") {
      box(g, -13, -29, 26, 18, body, 1);
      box(g, -15, -34, 8, 9, color, 1);
      box(g, -4, -34, 8, 9, color, 1);
      box(g, 7, -34, 8, 9, color, 1);
      line(
        g,
        [
          [-12, -15],
          [12, -15],
        ],
        "#888599",
        2,
      );
    } else if (kind === "bishop") {
      g.fillStyle = body;
      g.beginPath();
      g.moveTo(0, -42);
      g.bezierCurveTo(-19, -30, -9, -18, 0, -16);
      g.bezierCurveTo(9, -18, 19, -30, 0, -42);
      g.fill();
      line(
        g,
        [
          [7, -35],
          [-1, -26],
        ],
        "#6b6a82",
        2.4,
      );
      disk(g, 0, -43, 2, color);
      box(g, -10, -15, 20, 4, color, 2);
    } else {
      poly(
        g,
        [
          [-11, -16],
          [-15, -33],
          [-7, -26],
          [0, -37],
          [7, -26],
          [15, -33],
          [11, -16],
        ],
        body,
      );
      for (const [xx, yy] of [
        [-15, -34],
        [0, -38],
        [15, -34],
      ])
        disk(g, xx, yy, 2.7, "#e9c77e");
      box(g, -11, -17, 22, 4, "#c2a573", 1);
      if (kind === "king") {
        line(
          g,
          [
            [0, -44],
            [0, -32],
          ],
          "#e6c886",
          3,
        );
        line(
          g,
          [
            [-5, -39],
            [5, -39],
          ],
          "#e6c886",
          3,
        );
      }
    }
    g.restore();
  }
  function guard(g, angle, time, striking) {
    g.save();
    g.rotate(angle);
    const step = Math.sin(time * 8) * 3;
    box(g, -9, -11 - step, 9, 11, "#33434d", 3);
    box(g, -9, step, 9, 11, "#33434d", 3);
    box(g, -10, -11, 18, 22, "#a6a9ad", 4);
    line(
      g,
      [
        [-7, -7],
        [3, -7],
        [5, 7],
        [-7, 7],
      ],
      "#d9d9ca",
      2,
    );
    g.fillStyle = "#b34554";
    g.beginPath();
    g.ellipse(-6, 0, 15, 9, 0, 0, TAU);
    g.fill();
    box(g, -8, -9, 15, 18, "#b5b9b4", 5);
    box(g, 1, -7, 4, 14, "#364753", 1);
    box(g, 9, -13, 8, 26, "#aa3649", 3);
    line(
      g,
      [
        [14, -10],
        [14, 10],
      ],
      "#e5c27c",
      2,
    );
    line(
      g,
      [
        [3, -12],
        [striking ? 30 : 22, -18],
      ],
      "#dfd9bf",
      3,
    );
    disk(g, 3, -12, 3, "#e0bc7a");
    g.restore();
  }
  function tower(g, d, level, angle, time, state) {
    state ||= {};
    g.save();
    if (d.id === "cathedral-bell") {
      box(g, -31, 19, 62, 13, "#435b5d", 3);
      box(g, -34, 29, 68, 6, "#839087", 2);
      line(
        g,
        [
          [-27, 22],
          [27, 22],
        ],
        "#b9b18e",
        1.5,
      );
      for (const side of [-1, 1]) {
        box(g, side * 26 - 5, -36, 10, 57, "#718077", 2);
        box(g, side * 26 - 7, -42, 14, 8, "#a7ad96", 2);
        box(g, side * 26 - 7, 17, 14, 7, "#a7ad96", 2);
        for (let i = 0; i < 5; i++)
          line(
            g,
            [
              [side * 26 - 4, -28 + i * 9],
              [side * 26 + 4, -28 + i * 9],
            ],
            "#455c60",
            1,
          );
      }
      g.strokeStyle = "#a2a993";
      g.lineWidth = 8;
      g.beginPath();
      g.moveTo(-25, -34);
      g.quadraticCurveTo(0, -65, 25, -34);
      g.stroke();
      g.strokeStyle = "#d6bc80";
      g.lineWidth = 2;
      g.stroke();
      bell(g, 0, -8, 1, time, time - (state.bellTollAt ?? -10));
      line(
        g,
        [
          [0, -40],
          [0, -46],
        ],
        "#e0c183",
        3,
      );
      if (level >= 3) {
        bell(g, -21, 10, 0.35, time + 0.5, time - (state.bellTollAt ?? -10));
        bell(g, 21, 10, 0.35, time + 1, time - (state.bellTollAt ?? -10));
      }
      if (level >= 5) {
        box(g, -19, 27, 38, 3, "#d6bc80", 1);
        disk(g, 0, -57, 4, "#c5d2c2");
      }
    } else {
      box(g, -32, 12, 64, 21, "#4b435f", 4);
      box(g, -34, 28, 68, 7, "#aa9c82", 2);
      for (let r = 0; r < 6; r++)
        for (let c = 0; c < 6; c++)
          box(
            g,
            -27 + c * 9,
            -5 + r * 5,
            9,
            5,
            (c + r) % 2 ? "#4e4a63" : "#d2cfb9",
            0,
          );
      line(
        g,
        [
          [-30, -8],
          [-30, 27],
          [30, 27],
          [30, -8],
          [-30, -8],
        ],
        "#bcad85",
        2,
      );
      piece(g, 0, -3, "king", 0.86, "#d9d5bf", time);
      if (level >= 2) piece(g, -22, 11, "knight", 0.35, "#c5c0d0", time);
      if (level >= 3) piece(g, 22, 11, "bishop", 0.35, "#d5cfb6", time);
      if (level >= 4) piece(g, 18, -3, "rook", 0.38, "#d5c8b6", time);
      piece(g, -16, 20, "pawn", 0.3, "#393547", time);
      piece(g, 16, 20, "pawn", 0.3, "#ece5d2", time);
      if (level >= 5) piece(g, 0, -18, "queen", 0.52, "#ece5d2", time);
      if (level >= 6) {
        for (const x of [-32, 32]) {
          disk(g, x, 31, 3, "#e3c786");
          line(
            g,
            [
              [x, 20],
              [x, 2],
            ],
            "#ccb783",
            1.4,
          );
        }
      }
    }
    g.restore();
  }
  function draw(g, game, low) {
    const time = game.time;
    for (const t of game.towers) {
      if (!root.GridRelics.ids.includes(t.kind)) continue;
      g.save();
      if (t.mimic) g.filter = "grayscale(1) brightness(1.35)";
      if (t.grandPeal) {
        const q = t.grandPeal,
          wind = time < q.releaseAt,
          f = wind
            ? clamp((time - q.start) / 2, 0, 1)
            : clamp((time - q.releaseAt) / (q.until - q.releaseAt), 0, 1);
        g.save();
        g.globalAlpha = wind ? 0.25 + f * 0.65 : 1 - f;
        g.strokeStyle = wind ? "#d1ad77" : "#ffe2a6";
        g.lineWidth = wind ? 2 + f * 3 : 7 * (1 - f) + 2;
        for (let i = 0; i < (low ? 1 : 3); i++) {
          const r = wind
            ? 20 + (1 - f) * (q.maxRadius * 0.7) + i * 14
            : Math.max(0, q.radius - i * 13);
          g.beginPath();
          g.arc(t.x, t.y, r, 0, TAU);
          g.stroke();
        }
        if (wind)
          for (let i = 0; i < 8; i++) {
            const a = (i * TAU) / 8 + f * 0.4,
              r = 30 + (1 - f) * q.maxRadius * 0.65;
            line(
              g,
              [
                [t.x + Math.cos(a) * r, t.y + Math.sin(a) * r],
                [t.x + Math.cos(a) * (r + 18), t.y + Math.sin(a) * (r + 18)],
              ],
              "#f4d69c",
              3,
            );
          }
        g.restore();
      }
      for (const w of t.bellWaves || []) {
        if (time < w.born) continue;
        const f = clamp(w.radius / w.maxRadius, 0, 1);
        for (let i = 0; i < (low ? 1 : 3); i++) {
          const radius = w.radius - i * 7;
          if (radius < 1) continue;
          g.strokeStyle = i ? "#dfbc7a44" : "#efd6a5";
          g.lineWidth = i ? 1.1 : 2.4;
          g.globalAlpha = 1 - f * 0.65;
          g.beginPath();
          g.arc(t.x, t.y, radius, 0, TAU);
          g.stroke();
        }
        g.globalAlpha = 1;
      }
      for (const q of t.bellMarks || []) {
        const e = game.enemies.find((e) => e.id === q.id && !e.dead);
        if (!e || !q.count) continue;
        for (let i = 0; i < q.count; i++) {
          g.strokeStyle = "#e2c58d";
          g.lineWidth = 1.2;
          g.beginPath();
          g.arc(e.x, e.y - 12 - i * 5, 7 + i * 3, Math.PI * 1.1, Math.PI * 1.9);
          g.stroke();
        }
      }
      for (const q of t.bellBursts || []) {
        const f = clamp((time - q.start) / 0.65, 0, 1);
        g.globalAlpha = (1 - f) ** 1.5;
        for (let i = 0; i < (low ? 5 : 9); i++) {
          const a = (i * TAU) / 9,
            r = q.radius * f;
          line(
            g,
            [
              [q.x + Math.cos(a) * 5, q.y + Math.sin(a) * 5],
              [
                q.x + Math.cos(a + 0.11) * r * 0.5,
                q.y + Math.sin(a + 0.11) * r * 0.5,
              ],
              [q.x + Math.cos(a) * r, q.y + Math.sin(a) * r],
            ],
            "#ead8ad",
            1.5,
          );
          poly(
            g,
            [
              [q.x + Math.cos(a) * r, q.y + Math.sin(a) * r],
              [q.x + Math.cos(a) * r + 4, q.y + Math.sin(a) * r - 5],
              [q.x + Math.cos(a) * r + 7, q.y + Math.sin(a) * r + 3],
            ],
            i % 2 ? "#cab486" : "#f5e6bf",
          );
        }
        g.globalAlpha = 1;
      }
      for (const cast of t.chessCasts || []) {
        const p = root.GridRelics.chessPose(t, cast, time),
          age = time - cast.activeAt,
          fade = age < 0 ? 1 : clamp((cast.until - time) / 0.35, 0, 1);
        g.save();
        g.globalAlpha = fade;
        if (cast.piece === "queen" && age < 0) {
          const f = clamp(
              (time - cast.start) / (cast.activeAt - cast.start),
              0,
              1,
            ),
            r = 7 + f * 24;
          disk(g, cast.x, cast.y - 30, r * 1.7, "#cc993b18");
          disk(g, cast.x, cast.y - 30, r, "#e6b94f");
          disk(g, cast.x, cast.y - 30, r * 0.6, "#fff4cc");
          for (let i = 0; i < (low ? 5 : 10); i++) {
            const a = time * 2 + (i * TAU) / 10,
              rr = 35 + (1 - ((time * 1.8 + i * 0.15) % 1)) * 65;
            line(
              g,
              [
                [cast.x + Math.cos(a) * rr, cast.y - 30 + Math.sin(a) * rr],
                [
                  cast.x + Math.cos(a) * rr * 0.8,
                  cast.y - 30 + Math.sin(a) * rr * 0.8,
                ],
              ],
              "#ffe29a99",
              2,
            );
          }
        }
        if (time < cast.activeAt) {
          const f = clamp(
            (time - cast.start) / (cast.activeAt - cast.start),
            0,
            1,
          );
          g.strokeStyle = "#d9c8edaa";
          g.lineWidth = 1.4;
          g.setLineDash([4, 4]);
          g.beginPath();
          g.arc(
            cast.x,
            cast.y,
            cast.piece === "knight" ? cast.radius : 28,
            0,
            TAU,
          );
          g.stroke();
          g.setLineDash([]);
          poly(
            g,
            [
              [cast.x - 14, cast.y],
              [cast.x, cast.y - 8],
              [cast.x + 14, cast.y],
              [cast.x, cast.y + 8],
            ],
            "#c8b8d4" +
              Math.round(30 + f * 60)
                .toString(16)
                .padStart(2, "0"),
          );
          if (cast.piece === "knight")
            line(
              g,
              [
                [cast.fromX, cast.fromY],
                [cast.x, cast.fromY],
                [cast.x, cast.y],
              ],
              "#b9bad933",
              1,
            );
        }
        if (age >= 0 && cast.piece !== "rook") {
          const f = clamp(age / 0.4, 0, 1),
            color = cast.piece === "queen" ? "#e7c788" : "#d6c7ec";
          g.save();
          g.beginPath();
          g.arc(t.x, t.y, cast.reach * 1.05, 0, TAU);
          g.clip();
          if (cast.piece === "knight" || cast.piece === "pawn") {
            g.strokeStyle = color;
            g.lineWidth = 4 * (1 - f) + 1;
            g.beginPath();
            g.ellipse(
              cast.x,
              cast.y,
              cast.radius * f,
              cast.radius * f * 0.8,
              0,
              0,
              TAU,
            );
            g.stroke();
            for (let i = 0; i < (low ? 3 : 7); i++) {
              const a = (i * TAU) / 7;
              disk(
                g,
                cast.x + Math.cos(a) * cast.radius * f,
                cast.y + Math.sin(a) * cast.radius * f,
                2 * (1 - f) + 1,
                "#d7c9a0",
              );
            }
          } else {
            const n = cast.piece === "queen" ? 8 : 4;
            for (let i = 0; i < n; i++) {
              const a =
                  cast.piece === "bishop"
                    ? Math.PI / 4 + (i * Math.PI) / 2
                    : (i * Math.PI) / 4,
                r = cast.radius * Math.min(1, 0.2 + f * 1.5);
              const points = [
                [cast.x, cast.y],
                [cast.x + Math.cos(a) * r, cast.y + Math.sin(a) * r],
              ];
              if (!low)
                line(
                  g,
                  points,
                  color + "22",
                  cast.piece === "queen" ? 48 * (1 - f) + 10 : 16,
                );
              line(
                g,
                points,
                color,
                cast.piece === "queen" ? 22 * (1 - f) + 5 : 3,
              );
              line(
                g,
                points,
                "#fff7dd",
                cast.piece === "queen" ? 7 * (1 - f) + 2 : 0.8,
              );
            }
          }
          if (cast.piece === "queen") {
            disk(g, cast.x, cast.y, 24 * (1 - f), "#fff3ca");
            g.strokeStyle = "#ffe5a2";
            g.lineWidth = 5 * (1 - f) + 1;
            g.beginPath();
            g.arc(cast.x, cast.y, cast.radius * f, 0, TAU);
            g.stroke();
          }
          g.restore();
        }
        if (cast.piece === "rook" && age >= 0)
          line(
            g,
            [
              [
                p.x - Math.cos(cast.angle) * 35,
                p.y - Math.sin(cast.angle) * 35,
              ],
              [p.x, p.y],
            ],
            "#cfbfe977",
            13,
          );
        disk(g, p.x, p.y + 10, 12, "#102c3b33");
        piece(
          g,
          p.x,
          p.y - p.z - 8,
          cast.piece,
          cast.piece === "queen" ? 1 : 0.85,
          cast.color || "#ece5d2",
          time,
        );
        if (cast.piece === "pawn")
          piece(
            g,
            p.x + 14,
            p.y - p.z + 5,
            "pawn",
            0.55,
            cast.color || "#ece5d2",
            time,
          );
        g.restore();
      }
      for (const q of t.chessEjections || []) {
        const f = clamp((time - q.start) / 0.85, 0, 1),
          x = q.x + Math.cos(q.angle) * 90 * f,
          y = q.y + Math.sin(q.angle) * 90 * f - Math.sin(f * Math.PI) * 42;
        g.save();
        g.globalAlpha = 1 - f;
        g.translate(x, y);
        g.rotate(f * 5);
        const def = root.GridDefense.ENEMIES[q.kind];
        root.GridEnemyArt.body(
          g,
          { kind: q.kind, progress: f * 90, hp: 1, maxHp: 1 },
          def,
          0,
          0,
          time,
          low,
        );
        g.restore();
      }
      g.restore();
    }
  }
  root.GridRelicArt = { tower, draw, piece, guard };
})(globalThis);
