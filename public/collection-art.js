(function (root) {
  "use strict";
  const TAU = Math.PI * 2,
    clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function oval(g, x, y, rx, ry, c) {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), 0, 0, TAU);
    g.fill();
  }
  function box(g, x, y, w, h, c, r = 3) {
    g.fillStyle = c;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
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
  function poly(g, p, c) {
    g.fillStyle = c;
    g.beginPath();
    p.forEach((a, i) => (i ? g.lineTo(...a) : g.moveTo(...a)));
    g.closePath();
    g.fill();
  }
  function club(g, x, y, a, c) {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    line(
      g,
      [
        [-13, 0],
        [15, 0],
      ],
      "#ede0bc",
      3,
    );
    oval(g, 5, 0, 10, 5, c);
    box(g, -15, -3, 5, 6, "#c9b27b", 2);
    g.restore();
  }
  function kite(g, x, y, a, c) {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    poly(
      g,
      [
        [0, -20],
        [14, 0],
        [0, 22],
        [-14, 0],
      ],
      c,
    );
    line(
      g,
      [
        [0, -20],
        [0, 22],
      ],
      "#eedbb8",
      1,
    );
    line(
      g,
      [
        [-14, 0],
        [14, 0],
      ],
      "#eedbb8",
      1,
    );
    line(
      g,
      [
        [0, 22],
        [-7, 31],
        [3, 39],
        [-4, 47],
      ],
      "#e4c190",
      1.4,
    );
    g.restore();
  }
  function tower(g, d, l, angle, time, state) {
    state ||= {};
    g.save();
    oval(g, 0, 24, 29, 8, "#142d3650");
    const age = time - (state.collectionShotAt ?? -10),
      pulse = age >= 0 && age < 0.4 ? Math.sin((age / 0.4) * Math.PI) : 0;
    if (d.id === "pufferfish") {
      oval(g, 0, 14, 29, 13, "#527a85");
      oval(g, 0, 12, 24, 10, "#2e535f");
      g.save();
      g.translate(0, -4);
      g.rotate(angle);
      const r = 21 + pulse * 7 + l * 0.4;
      for (let i = 0; i < 16; i++) {
        const a = (i * TAU) / 16;
        poly(
          g,
          [
            [Math.cos(a - 0.1) * r, Math.sin(a - 0.1) * r],
            [Math.cos(a) * (r + 6 + l), Math.sin(a) * (r + 6 + l)],
            [Math.cos(a + 0.1) * r, Math.sin(a + 0.1) * r],
          ],
          "#c9c79c",
        );
      }
      const fill = g.createRadialGradient(-6, -9, 2, 0, 0, r);
      fill.addColorStop(0, "#e0d49b");
      fill.addColorStop(1, "#829f6c");
      oval(g, 0, 0, r, r, fill);
      oval(g, r - 5, -7, 6, 7, "#e7e6ca");
      oval(g, r - 2, -7, 2.3, 4, "#243d45");
      oval(g, r - 3, 8, 3, 2, "#4c6150");
      for (let i = 0; i < 7; i++)
        oval(
          g,
          Math.cos(i * 2) * 13,
          Math.sin(i * 2) * 13,
          2.5,
          2.5,
          "#708965",
        );
      g.restore();
    } else if (d.id === "sandcastle") {
      box(g, -31, 9, 62, 17, "#b89566");
      for (const x of [-22, 22]) {
        box(g, x - 10, -12 - l * 2, 20, 36 + l * 2, "#d5ba86");
        for (let i = -1; i <= 1; i++)
          box(g, x + i * 7 - 3, -18 - l * 2, 6, 10, "#e8d0a0", 1);
        box(g, x - 3, -4, 6, 9, "#765d43", 2);
      }
      box(g, -20, 0, 40, 23, "#ddc18c");
      g.fillStyle = "#816342";
      g.beginPath();
      g.arc(0, 18, 9, Math.PI, 0);
      g.lineTo(9, 26);
      g.lineTo(-9, 26);
      g.fill();
      for (let i = 0; i < 6; i++)
        line(
          g,
          [
            [-19 + i * 8, 5],
            [-15 + i * 8, 5],
          ],
          "#b39567",
          1,
        );
      line(
        g,
        [
          [0, -4],
          [0, -36],
        ],
        "#756c51",
        2,
      );
      poly(
        g,
        [
          [0, -36],
          [19, -31],
          [0, -25],
        ],
        l >= 5 ? "#a1514c" : "#819c8c",
      );
    } else if (d.id === "kite-keeper") {
      box(g, -23, 5, 46, 21, "#846e59");
      oval(g, 0, 5, 22, 8, "#b79b72");
      for (const x of [-16, 16]) {
        line(
          g,
          [
            [x, 15],
            [x, -10],
          ],
          "#d5b887",
          3,
        );
        oval(g, x, -10, 6, 6, "#bd8f67");
      }
      line(
        g,
        [
          [-18, 0],
          [26, -30],
        ],
        "#ddccaa",
        2,
      );
      kite(g, 20, -31, Math.sin(time) * 0.12, "#bd746e");
      if (l >= 4) kite(g, -14, -26, -0.3, "#79a89a");
    } else if (d.id === "juggler") {
      for (const x of [-12, 12]) {
        line(
          g,
          [
            [x, 12],
            [x, 23],
          ],
          "#4e4a65",
          7,
        );
        oval(g, x + 2, 25, 9, 4, "#8769a2");
      }
      box(g, -17, -5, 34, 23, "#87699d", 9);
      poly(
        g,
        [
          [-17, 0],
          [0, 12],
          [17, 0],
          [7, -7],
          [-7, -7],
        ],
        "#dbc095",
      );
      oval(g, 0, -17, 12, 12, "#d1aa8d");
      poly(
        g,
        [
          [-14, -21],
          [-8, -39],
          [0, -29],
          [11, -39],
          [15, -21],
        ],
        "#b87b9f",
      );
      oval(g, -4, -18, 2, 2, "#32424e");
      oval(g, 5, -18, 2, 2, "#32424e");
      for (let i = 0; i < 3; i++) {
        let a = time * 1.4 + (i * TAU) / 3;
        club(
          g,
          Math.cos(a) * 28,
          -20 + Math.sin(a) * 20,
          a,
          ["#cd8875", "#b5a3d2", "#84b6ad"][i],
        );
      }
    } else if (d.id === "bonsai") {
      oval(g, 0, 13, 29, 10, "#745f50");
      poly(
        g,
        [
          [-27, 12],
          [27, 12],
          [18, 29],
          [-18, 29],
        ],
        "#a7745a",
      );
      line(
        g,
        [
          [-28, 12],
          [28, 12],
        ],
        "#d29b73",
        4,
      );
      line(
        g,
        [
          [0, 14],
          [-6, -2],
          [3, -18],
          [18, -28],
        ],
        "#746747",
        9,
      );
      line(
        g,
        [
          [-5, 0],
          [-20, -15],
          [-27, -21],
        ],
        "#85724e",
        5,
      );
      line(
        g,
        [
          [1, -12],
          [-1, -33],
        ],
        "#85724e",
        5,
      );
      for (const [x, y, r] of [
        [-24, -23, 15],
        [0, -34, 18],
        [23, -30, 18],
        [9, -15, 16],
      ]) {
        oval(g, x, y, r, r * 0.65, "#467459");
        oval(g, x - 3, y - 4, r * 0.8, r * 0.5, "#90ad72");
        if (l >= 3)
          for (let i = 0; i < 4; i++)
            oval(
              g,
              x + Math.cos(i * 2) * r * 0.7,
              y + Math.sin(i * 2) * r * 0.3,
              2,
              2,
              l >= 6 ? "#f2bdcb" : "#d4d9a0",
            );
      }
    } else if (d.id === "paint-mixer") {
      box(g, -26, 2, 52, 23, "#65777b");
      for (let i = 0; i < 3; i++) {
        box(
          g,
          -24 + i * 17,
          -18,
          14,
          29,
          ["#bd6d60", "#658ba6", "#d3b76a"][i],
          4,
        );
        oval(g, -17 + i * 17, -18, 7, 3, "#ded7b9");
      }
      g.save();
      g.rotate(angle);
      box(g, 0, -6, 36 + l * 2, 12, "#b7bdaf");
      box(g, 33 + l * 2, -8, 8, 16, "#425e66");
      g.restore();
      for (let i = 0; i < 3; i++)
        oval(g, -15 + i * 15, 12, 4, 4, ["#e08878", "#82b0ca", "#e1c97b"][i]);
    } else if (d.id === "bonewright") {
      box(g, -27, 9, 54, 18, "#69685b");
      for (let i = -2; i <= 2; i++) {
        line(
          g,
          [
            [i * 8, 4],
            [i * 8 + 5, -10],
          ],
          "#bcbca5",
          5,
        );
        oval(g, i * 8, 4, 4, 4, "#ded9bd");
      }
      oval(g, 0, -20, 17, 17, "#d0cfb8");
      oval(g, -6, -23, 5, 6, "#3b4b4d");
      oval(g, 7, -23, 5, 6, "#3b4b4d");
      poly(
        g,
        [
          [-3, -15],
          [3, -15],
          [0, -20],
        ],
        "#4d5750",
      );
      for (let i = -1; i <= 1; i++) box(g, i * 6 - 2, -8, 4, 5, "#ece0bc", 1);
      line(
        g,
        [
          [-26, -4],
          [24, -9],
        ],
        "#ddd8b9",
        5,
      );
      if (l >= 4) {
        for (const x of [-25, 25])
          line(
            g,
            [
              [x, 8],
              [x, -22],
              [x + Math.sign(x) * 6, -30],
            ],
            "#a9a891",
            5,
          );
      }
      for (let i = 0; i < (state.boneCharge || 0); i++)
        oval(g, -24 + i * 7, 26, 2.5, 3, "#e7dfbc");
    } else if (d.id === "scarecrow") {
      line(
        g,
        [
          [0, 26],
          [0, -21],
        ],
        "#8b6c4c",
        7,
      );
      line(
        g,
        [
          [-29, -5],
          [29, -5],
        ],
        "#a68d60",
        6,
      );
      poly(
        g,
        [
          [-17, -11],
          [16, -11],
          [21, 17],
          [0, 11],
          [-21, 17],
        ],
        "#837451",
      );
      for (const x of [-28, 28])
        for (let i = 0; i < 4; i++)
          line(
            g,
            [
              [x, -6],
              [x + Math.sign(x) * (5 + i), i * 3 - 5],
            ],
            "#cfbb7c",
            1.4,
          );
      oval(g, 0, -23, 13, 14, "#c3aa77");
      poly(
        g,
        [
          [-19, -32],
          [18, -32],
          [9, -47],
          [-6, -43],
        ],
        "#535756",
      );
      line(
        g,
        [
          [-21, -30],
          [22, -30],
        ],
        "#454e4b",
        4,
      );
      for (const x of [-5, 5])
        line(
          g,
          [
            [x - 2, -24],
            [x + 2, -22],
          ],
          l >= 4 ? "#dcac74" : "#454e4b",
          2,
        );
      line(
        g,
        [
          [-6, -16],
          [0, -18],
          [6, -16],
        ],
        "#655849",
        1.5,
      );
      if (l >= 3) {
        oval(g, 25, -17, 8, 5, "#293d48");
        poly(
          g,
          [
            [19, -20],
            [23, -30],
            [27, -20],
          ],
          "#293d48",
        );
      }
    } else if (d.id === "photocopier") {
      box(g, -28, -10, 56, 37, "#9aa9a5", 5);
      box(g, -25, -18, 50, 12, "#d1d5c4", 3);
      box(g, -20, -16, 40, 7, "#45676c", 2);
      line(
        g,
        [
          [-18, -13],
          [18, -13],
        ],
        "#9de0bf",
        2,
      );
      box(g, -21, 9, 42, 12, "#3e555e", 2);
      box(g, -17, 9, 34, 5, "#e9e7d2", 1);
      box(g, 12, -5, 12, 7, "#354f5b", 1);
      oval(g, 19, -1, 1.5, 1.5, "#91d2b6");
      for (let i = 0; i < l; i++)
        line(
          g,
          [
            [-17, 25 - i * 2],
            [13, 25 - i * 2],
          ],
          "#d7d8c6",
          1,
        );
      if (l >= 4) {
        box(g, -34, -2, 10, 20, "#7e918f", 2);
        box(g, -40, 0, 13, 4, "#dedecb", 1);
      }
    } else if (d.id === "survey-saucer") {
      const hover = Math.sin(time * 1.6) * 3;
      oval(g, 0, 20, 26, 6, "#3d687266");
      g.translate(0, hover - 9);
      oval(g, 0, 5, 33, 11, "#526e76");
      oval(g, 0, 0, 35, 11, "#a8b8af");
      oval(g, 0, -7, 18, 15, "#698f91");
      oval(g, -4, -12, 10, 8, "#b0d4c8");
      line(
        g,
        [
          [-31, 1],
          [31, 1],
        ],
        "#e0d9ac",
        2,
      );
      for (let i = 0; i < 7; i++) {
        let a = (i * Math.PI) / 6;
        oval(
          g,
          Math.cos(a) * 28,
          4 + Math.sin(a) * 5,
          2,
          2,
          i % 2 ? "#e7cc83" : "#86d4c3",
        );
      }
      if (l >= 4)
        for (const x of [-29, 29])
          line(
            g,
            [
              [x, 0],
              [x * 1.3, -11],
              [x * 1.2, -17],
            ],
            "#afc0ae",
            2,
          );
    }
    // Shared construction details make each upgrade visibly more equipped without changing its silhouette.
    if (l >= 2)
      for (const side of [-1, 1]) oval(g, side * 23, 20, 2, 2, "#d5c89b");
    if (l >= 5) {
      line(
        g,
        [
          [-17, 28],
          [17, 28],
        ],
        "#cfb273",
        3,
      );
      for (let i = 0; i < l - 3; i++)
        oval(g, -9 + i * 9, 28, 1.5, 1.5, "#fff0c1");
    }
    g.restore();
  }
  function draw(g, game, low) {
    for (const t of game.towers) {
      if (!root.GridCollection.ids.includes(t.kind)) continue;
      g.save();
      if (t.mimic) g.filter = "grayscale(1) brightness(1.3)";
      for (const q of t.collectionCasts || []) {
        if (game.time < q.start) continue;
        const p = root.GridCollection.pose(t, q, game.time),
          age = game.time - q.start,
          after = game.time - q.at;
        g.save();
        g.globalAlpha = clamp((q.until - game.time) * 4, 0, 1);
        if (q.type === "quill") {
          line(
            g,
            [
              [p.x - 8 * Math.cos(t.angle), p.y - 8 * Math.sin(t.angle)],
              [p.x, p.y],
            ],
            "#d9e0aa",
            3,
          );
        } else if (q.type === "club")
          club(
            g,
            p.x,
            p.y,
            age * 14,
            ["#ca8e77", "#ae99cf", "#7dafa4"][Math.floor(q.angle) % 3],
          );
        else if (q.type === "kite") {
          line(
            g,
            [
              [t.x, t.y],
              [p.x, p.y],
            ],
            "#e0c6a1",
            1.5,
          );
          kite(
            g,
            p.x,
            p.y,
            Math.atan2(p.y - t.y, p.x - t.x) + Math.PI / 2,
            "#d4a39c",
          );
        } else if (q.type === "crow") {
          const a = Math.atan2(q.y - q.fromY, q.x - q.fromX);
          g.translate(p.x, p.y);
          g.rotate(a);
          const flap = Math.sin(age * 23) * 11;
          poly(
            g,
            [
              [-8, 0],
              [-5, -15 - flap],
              [7, -5],
              [12, 0],
              [5, 5],
              [-5, 15 + flap],
            ],
            "#2b3c49",
          );
          line(
            g,
            [
              [-12, 0],
              [8, 0],
            ],
            "#71828a",
            2,
          );
        } else if (q.type === "wall") {
          const f = clamp(age / 0.6, 0, 1);
          g.translate(q.x, q.y);
          if (q.broken) {
            for (let i = 0; i < 8; i++)
              box(
                g,
                Math.cos(i * 2) * (10 + after * 15),
                Math.sin(i * 2) * (10 + after * 12),
                7,
                5,
                "#d7bd8c",
                1,
              );
          } else {
            box(g, -24, -17 * f, 48, 25 * f, "#d8bc86");
            for (let i = -2; i <= 2; i++)
              box(g, i * 10 - 4, -24 * f, 8, 10 * f, "#ebd5a5", 1);
            line(
              g,
              [
                [-23, -4 * f],
                [23, -4 * f],
              ],
              "#ab8d61",
              1,
            );
          }
        } else if (q.type === "root") {
          g.translate(q.x, q.y);
          const f =
            after < 0 ? 0 : Math.sin(clamp(after / 0.9, 0, 1) * Math.PI);
          oval(g, 0, 7, q.r, 8, "#5b493d66");
          for (let i = -1; i <= 1; i++) {
            line(
              g,
              [
                [i * 15, 9],
                [i * 14 - 5, -5 * f],
                [i * 8, -35 * f],
              ],
              "#6c6446",
              7,
            );
            line(
              g,
              [
                [i * 8, -25 * f],
                [i * 8 + 10, -34 * f],
              ],
              "#9aad74",
              3,
            );
          }
        } else if (q.type === "paint") {
          const c = ["#d77e72", "#75a9c7", "#dcc570"][q.color];
          if (after < 0) oval(g, p.x, p.y, 6, 6, c);
          else {
            oval(g, q.x, q.y, 18, 13, c + "99");
            for (let i = 0; i < 6; i++)
              oval(
                g,
                q.x + Math.cos(i * 3) * 23,
                q.y + Math.sin(i * 3) * 18,
                3,
                3,
                c,
              );
          }
        } else if (q.type === "bone") {
          line(
            g,
            [
              [p.x - 9, p.y - 4],
              [p.x + 9, p.y + 4],
            ],
            "#dedbc0",
            5,
          );
          for (const x of [-9, 9])
            oval(g, p.x + x, p.y + x / 2, 3, 4, "#e7dfc1");
        } else if (q.type === "scan") {
          const f = clamp(age / 0.45, 0, 1);
          line(
            g,
            [
              [t.x - 17, t.y - 12],
              [q.x - 10 + f * 20, q.y - 18],
              [q.x - 10 + f * 20, q.y + 18],
              [t.x + 17, t.y - 12],
            ],
            "#a7dbc280",
            1,
          );
          line(
            g,
            [
              [q.x - 10 + f * 20, q.y - 18],
              [q.x - 10 + f * 20, q.y + 18],
            ],
            "#d3ffe0",
            2,
          );
        } else if (q.type === "fear") {
          g.strokeStyle = "#8c87b055";
          g.lineWidth = 2;
          g.beginPath();
          g.arc(t.x, t.y, q.r * clamp(age / 0.8, 0, 1), 0, TAU);
          g.stroke();
        } else if (q.type === "polygon") {
          const v = root.GridCollection.polygon(q),
            f = clamp(age / 1.2, 0, 1);
          g.strokeStyle = after < 0 ? "#9edbce" : "#e0f9d6";
          g.lineWidth = after < 0 ? 2 : 4;
          g.beginPath();
          v.forEach((a, i) => {
            if (i <= Math.floor(f * v.length))
              i ? g.lineTo(a.x, a.y) : g.moveTo(a.x, a.y);
          });
          if (f === 1) g.closePath();
          g.stroke();
          if (after >= 0) {
            g.globalAlpha *= 0.35;
            g.fillStyle = "#a6d6c1";
            g.fill();
            for (const a of v)
              line(
                g,
                [
                  [a.x, a.y],
                  [q.x, q.y],
                ],
                "#d8ffe8",
                2,
              );
          }
        } else if (q.type === "fist") {
          const f =
            after < 0 ? clamp(age / 0.4, 0, 1) : 1 - clamp(after / 0.5, 0, 1);
          g.translate(q.x, q.y - 35 * (1 - f));
          for (let i = -2; i <= 2; i++) {
            line(
              g,
              [
                [i * 7, 15],
                [i * 8, -12 * f],
              ],
              "#bdbda9",
              8,
            );
            oval(g, i * 8, -12 * f, 5, 5, "#e5dec1");
          }
          if (after >= 0) {
            g.strokeStyle = "#d8d0a3";
            g.lineWidth = 2;
            g.beginPath();
            g.ellipse(0, 18, 40 * after * 2, 15 * after * 2, 0, 0, TAU);
            g.stroke();
          }
        }
        g.restore();
      }
      g.restore();
    }
  }
  root.GridCollectionArt = { tower, draw };
})(globalThis);
