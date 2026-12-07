(function (root) {
  "use strict";
  const TAU = Math.PI * 2;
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
  function plate(g, x, y, w, h, c) {
    const m = g.createLinearGradient(x, y, x + w, y + h);
    m.addColorStop(0, c);
    m.addColorStop(0.55, "#657b76");
    m.addColorStop(1, "#2d454c");
    box(g, x, y, w, h, m, 3);
    line(
      g,
      [
        [x + 3, y + 2],
        [x + w - 3, y + 2],
      ],
      "#c8d1bb77",
      1,
    );
  }
  function tracks(g, length, width, progress) {
    for (const side of [-1, 1]) {
      box(g, -length / 2, side * width - 4, length, 8, "#1c323b", 3);
      for (let i = 0; i < 5; i++) {
        const x = -length / 2 + 3 + (i * (length - 6)) / 4;
        disk(g, x, side * width, 2.7, "#687b76");
      }
      for (let i = 0; i < 5; i++) {
        const x = -length / 2 + ((i * 7 + progress * 0.2) % length);
        line(
          g,
          [
            [x, side * width - 3],
            [x, side * width + 3],
          ],
          "#9aab9755",
          0.8,
        );
      }
    }
  }
  function bolts(g, w, h) {
    for (const x of [-w, w])
      for (const y of [-h, h]) disk(g, x, y, 1.1, "#c5c9ad");
  }
  function body(g, e, d, heading, aim, time, low) {
    if (root.GridEnemyRoster.ids.includes(e.kind)) {
      root.GridEnemyRosterArt.body(g, e, d, heading, aim, time, low);
      return;
    }
    const c = e.look?.accent || d.color || "#9eaea1",
      scale = e.look?.scale || 1,
      phase = e.progress * 0.12;
    g.save();
    g.rotate(heading);
    g.scale(scale, scale);
    if (e.kind === "burrower" && e.burrowUntil > time) {
      g.fillStyle = "#a58c6777";
      g.beginPath();
      g.ellipse(0, 1, 22, 11, 0, 0, TAU);
      g.fill();
      for (let i = 0; i < 4; i++)
        line(
          g,
          [
            [-18 + i * 9, 6],
            [-14 + i * 9, -3],
            [-8 + i * 9, 5],
          ],
          "#bda47e",
          1.5,
        );
      g.restore();
      return;
    }
    if (e.air) {
      if (e.kind === "aegis") {
        plate(g, -12, -10, 24, 20, c);
        for (const side of [-1, 1])
          for (const x of [-15, 15]) {
            line(
              g,
              [
                [x * 0.4, side * 5],
                [x, side * 18],
              ],
              "#9db8b6",
              3,
            );
            disk(g, x, side * 18, 7, "#314a5577");
            const a = time * 25 + x;
            line(
              g,
              [
                [x + Math.cos(a) * 5, side * 18 + Math.sin(a) * 5],
                [x - Math.cos(a) * 5, side * 18 - Math.sin(a) * 5],
              ],
              "#b6c5be",
              1.2,
            );
          }
        disk(g, 0, 0, 7, "#77aebb");
        disk(g, 0, 0, 3, "#d9f1dc");
        g.strokeStyle = "#9bd1d577";
        g.lineWidth = 1;
        g.beginPath();
        g.arc(0, 0, 27, 0, TAU);
        g.stroke();
      } else {
        const wide = e.kind === "bomber",
          stealth = e.kind === "specter";
        poly(
          g,
          [
            [-13, 0],
            [-21, -(wide ? 24 : 21)],
            [7, -10],
            [22, 0],
            [7, 10],
            [-21, wide ? 24 : 21],
          ],
          stealth ? "#5f6c83" : "#6e8988",
        );
        poly(
          g,
          [
            [-18, -(wide ? 22 : 19)],
            [-5, -10],
            [15, 0],
            [-5, -3],
          ],
          c,
        );
        poly(
          g,
          [
            [-18, wide ? 22 : 19],
            [-5, 10],
            [15, 0],
            [-5, 3],
          ],
          "#405d68",
        );
        plate(g, -17, -5, 36, 10, c);
        poly(
          g,
          [
            [11, -5],
            [25, 0],
            [11, 5],
          ],
          "#c1d1c1",
        );
        box(g, 7, -3, 8, 6, "#293f52", 2);
        line(
          g,
          [
            [9, -2],
            [13, -2],
          ],
          "#a6d1cf",
          1,
        );
        for (const side of [-1, 1]) {
          box(g, -15, side * (wide ? 14 : 11) - 3, 13, 6, "#2a414d", 2);
          box(g, -18, side * (wide ? 14 : 11) - 2, 4, 4, "#dfab6b", 1);
          line(
            g,
            [
              [-17, side * 18],
              [-6, side * 11],
            ],
            "#b6c0b066",
            1,
          );
          if (wide) {
            box(g, -7, side * 19 - 3, 9, 6, "#a79d7f", 2);
            box(g, -6, side * 19 - 2, 2, 4, "#d4b17e", 1);
          }
        }
        if (stealth) {
          poly(
            g,
            [
              [-22, -9],
              [-8, 0],
              [-22, 9],
              [-17, 0],
            ],
            "#968db7",
          );
          line(
            g,
            [
              [3, -7],
              [20, 0],
              [3, 7],
            ],
            "#bbc0dc88",
            0.8,
          );
        }
      }
    } else if (
      ["runner", "sprinter", "stalker", "shard", "courier"].includes(e.kind)
    ) {
      const fast = e.kind === "sprinter" || e.kind === "courier",
        small = e.kind === "shard";
      if (small) g.scale(0.7, 0.7);
      for (const side of [-1, 1])
        for (const xx of [-11, 10]) {
          const step = Math.sin(phase + xx * 0.12 + side) * 3;
          line(
            g,
            [
              [xx, side * 5],
              [xx - 5 + step, side * 12],
              [xx + 2 + step, side * 17],
            ],
            "#2c4650",
            4,
          );
          line(
            g,
            [
              [xx - 5 + step, side * 12],
              [xx + 2 + step, side * 17],
            ],
            "#9da995",
            1.5,
          );
        }
      plate(g, -17, -9, 30, 18, c);
      poly(
        g,
        [
          [9, -8],
          [22, 0],
          [9, 8],
        ],
        fast ? "#d6ba7a" : "#94b3a7",
      );
      box(g, 0, -4, 16, 8, "#263f4e", 3);
      box(g, 9, -2, 8, 4, e.hidden ? "#c0b1e1" : "#e5d1a3", 1);
      if (e.kind === "courier") {
        box(g, -20, -8, 10, 16, "#b69162", 2);
        line(
          g,
          [
            [-18, -6],
            [-12, 0],
            [-18, 6],
          ],
          "#d7c8a2",
          1,
        );
      }
      if (e.kind === "stalker") {
        poly(
          g,
          [
            [-12, -10],
            [6, -13],
            [14, -6],
            [-6, -5],
          ],
          "#5c6679",
        );
        line(
          g,
          [
            [-10, 7],
            [7, 11],
          ],
          "#c3b7dd",
          1,
        );
      }
      if (fast)
        for (const side of [-1, 1])
          line(
            g,
            [
              [-10, side * 10],
              [8, side * 8],
            ],
            "#ead19a",
            1.2,
          );
    } else if (e.kind === "splitter" || e.kind === "brood") {
      const big = e.kind === "brood";
      tracks(g, big ? 42 : 32, big ? 17 : 13, e.progress);
      plate(g, -22, -15, big ? 44 : 37, 30, big ? "#8f7c69" : c);
      for (let i = 0; i < (big ? 3 : 2); i++) {
        const x = -13 + i * 12;
        g.fillStyle = i % 2 ? "#c7b18a" : "#a69b8b";
        g.beginPath();
        g.ellipse(x, 0, 7, 12, 0, 0, TAU);
        g.fill();
        line(
          g,
          [
            [x - 4, -8],
            [x + 3, 8],
          ],
          "#e0ccb077",
          1,
        );
        box(g, x - 2, -6, 4, 12, "#5f6961", 2);
      }
      for (const side of [-1, 1]) box(g, 17, side * 8 - 2, 5, 4, "#dfc58e", 1);
    } else if (e.kind === "healer" || e.kind === "sapper") {
      tracks(g, 36, 14, e.progress);
      plate(g, -19, -11, 36, 22, c);
      box(g, 6, -9, 12, 18, "#34545d", 3);
      if (e.kind === "healer") {
        box(g, -13, -7, 15, 14, "#c5d2bc", 2);
        box(g, -7, -5, 3, 10, "#688e75", 1);
        box(g, -10, -2, 9, 3, "#688e75", 1);
        disk(g, -5, -14, 3, "#d1e2c2");
        line(
          g,
          [
            [-17, 10],
            [-17, 22],
          ],
          "#97ad9e",
          1,
        );
        disk(g, -17, 22, 2, "#c1d5ba");
      } else {
        disk(g, -4, 0, 9, "#314854");
        disk(g, -4, 0, 6, "#b0b7a0");
        for (let i = 0; i < 4; i++)
          line(
            g,
            [
              [-12 + i * 5, -7],
              [-12 + i * 5, 7],
            ],
            "#8f9daa",
            1,
          );
        poly(
          g,
          [
            [3, -15],
            [14, -19],
            [13, -8],
            [3, -5],
          ],
          "#adb4a1",
        );
        disk(g, 10, -12, 3, "#6e7187");
      }
    } else {
      const heavy =
          e.kind === "armored" || e.kind === "bulwark" || e.kind === "bastion",
        big = e.kind === "bulwark" || e.kind === "bastion";
      tracks(g, big ? 46 : 36, big ? 19 : 14, e.progress);
      plate(
        g,
        big ? -24 : -19,
        big ? -16 : -12,
        big ? 47 : 38,
        big ? 32 : 24,
        c,
      );
      if (e.kind === "burrower") {
        poly(
          g,
          [
            [12, -12],
            [32, 0],
            [12, 12],
          ],
          "#b5b5a0",
        );
        for (let i = 0; i < 4; i++)
          line(
            g,
            [
              [13 + i * 4, -10 + i * 2],
              [17 + i * 4, 8 - i * 2],
            ],
            "#657871",
            1.5,
          );
        box(g, -15, -7, 20, 14, "#728a80", 3);
      } else {
        g.save();
        g.rotate(aim - heading);
        disk(g, 0, 0, heavy ? 12 : 9, "#8d9c8b");
        box(g, -8, -7, 19, 14, "#455f62", 4);
        box(g, 6, -3, heavy ? 23 : 18, 6, "#b4bdaa", 1);
        box(g, heavy ? 27 : 22, -4, 5, 8, "#314853", 1);
        box(g, -8, -3, 8, 6, "#91aba1", 1);
        g.restore();
      }
      if (big) {
        for (const side of [-1, 1])
          box(g, -19, side * 12 - 3, 27, 6, "#9eaa92", 2);
        bolts(g, 19, 12);
      }
      if (e.kind === "shield" || e.kind === "bastion") {
        box(g, 19, -22, 8, 44, e.kind === "bastion" ? "#b4ad8d" : "#7aabba", 2);
        line(
          g,
          [
            [26, -18],
            [28, 0],
            [26, 18],
          ],
          "#d2dec8",
          2,
        );
        for (let i = 0; i < 4; i++) box(g, 20, -16 + i * 9, 4, 5, "#425e65", 1);
      }
      if (!heavy) bolts(g, 14, 8);
    }
    if (e.look?.stripe && !e.air)
      line(
        g,
        [
          [-13, -5],
          [-6, -5],
        ],
        "#e4d6b3",
        2,
      );
    g.restore();
  }
  function bossDetail(g, e, heading, time) {
    g.save();
    g.rotate(heading);
    const c = e.phase === 2 ? "#f2ac81" : "#cbbf97";
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++)
        disk(g, -21 + i * 14, side * 22, 1.6, "#c8d1b8");
      box(g, -28, side * 14 - 4, 8, 8, "#253e49", 2);
      box(g, -30, side * 14 - 2, 3, 4, c, 1);
    }
    if (e.phase === 2)
      line(
        g,
        [
          [16, -9],
          [23, -5],
          [18, 1],
          [26, 9],
        ],
        "#e5b49b99",
        1.3,
      );
    g.restore();
  }
  root.GridEnemyArt = { body, bossDetail };
})(globalThis);
