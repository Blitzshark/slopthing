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
    if (d.id === "sandcastle") {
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
