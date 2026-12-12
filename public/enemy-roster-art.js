(function (root) {
  "use strict";
  const TAU = Math.PI * 2;
  function box(g, x, y, w, h, c, r = 3) {
    g.fillStyle = c;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
  }
  function line(g, p, c, w = 2) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.lineJoin = "round";
    g.lineCap = "round";
    g.beginPath();
    p.forEach((v, i) => (i ? g.lineTo(...v) : g.moveTo(...v)));
    g.stroke();
  }
  function oval(g, x, y, rx, ry, c) {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU);
    g.fill();
  }
  function poly(g, p, c) {
    g.fillStyle = c;
    g.beginPath();
    p.forEach((v, i) => (i ? g.lineTo(...v) : g.moveTo(...v)));
    g.closePath();
    g.fill();
  }
  function chassis(g, e, c) {
    for (const y of [-14, 14]) {
      box(g, -21, y - 5, 42, 10, "#243b43", 4);
      for (let i = 0; i < 5; i++) {
        oval(g, -15 + i * 7, y, 3, 3, "#647b73");
        const phase = e.progress * 0.18 + i;
        line(
          g,
          [
            [-15 + i * 7 - Math.cos(phase) * 2, y - Math.sin(phase) * 2],
            [-15 + i * 7 + Math.cos(phase) * 2, y + Math.sin(phase) * 2],
          ],
          "#c5d3b6",
          0.8,
        );
        line(
          g,
          [
            [-17 + i * 7, y - 4],
            [-17 + i * 7, y + 4],
          ],
          "#afba9c66",
          1,
        );
      }
    }
    box(g, -20, -11, 40, 22, "#526e6b", 4);
    line(
      g,
      [
        [-17, -9],
        [17, -9],
      ],
      "#acbca6",
      1,
    );
    box(g, -14, -8, 30, 16, c, 4);
  }
  function body(g, e, d, heading, aim, time, low) {
    const c = e.look?.accent || d.color;
    g.save();
    g.rotate(heading);
    g.scale(e.look?.scale || 1, e.look?.scale || 1);
    if (e.kind === "afterburner") {
      poly(
        g,
        [
          [-17, -4],
          [-25, -24],
          [7, -20],
          [28, 0],
          [7, 20],
          [-25, 24],
          [-17, 4],
        ],
        "#6d8f8a",
      );
      for (const side of [-1, 1]) {
        box(g, -21, side * 13 - 5, 24, 10, "#a3b3a0", 4);
        box(g, -24, side * 13 - 4, 6, 8, "#263d49", 2);
        if (e.afterburned) {
          poly(
            g,
            [
              [-25, side * 13 - 3],
              [-43 - Math.sin(time * 21) * 5, side * 13],
              [-25, side * 13 + 3],
            ],
            "#f4c686",
          );
          poly(
            g,
            [
              [-25, side * 13 - 2],
              [-34, side * 13],
              [-25, side * 13 + 2],
            ],
            "#d7f1da",
          );
        }
      }
      poly(
        g,
        [
          [-13, -9],
          [13, -8],
          [30, 0],
          [13, 8],
          [-13, 9],
        ],
        c,
      );
      oval(g, 8, 0, 8, 5, "#345362");
      line(
        g,
        [
          [6, -2],
          [13, -2],
        ],
        "#bbd7cb",
        1,
      );
    } else {
      chassis(g, e, c);
      if (e.kind === "bracer") {
        for (const side of [-1, 1]) {
          poly(
            g,
            [
              [-20, side * 7],
              [-12, side * 22],
              [10, side * 22],
              [23, side * 7],
            ],
            "#879f90",
          );
          line(
            g,
            [
              [-11, side * 18],
              [12, side * 18],
            ],
            c,
            3,
          );
        }
        oval(g, 0, 0, 13, 11, "#344f56");
        for (let i = 0; i < 6; i++) {
          let a = (i * TAU) / 6;
          poly(
            g,
            [
              [Math.cos(a) * 15, Math.sin(a) * 13],
              [Math.cos(a + 0.5) * 10, Math.sin(a + 0.5) * 9],
              [Math.cos(a + 1) * 15, Math.sin(a + 1) * 13],
            ],
            e.armor > 0.3 ? "#d5d0ad" : c,
          );
        }
        oval(g, 0, 0, 5, 5, "#ccd7ba");
      } else if (e.kind === "rally") {
        box(g, -14, -8, 19, 16, "#3a5256", 3);
        for (const side of [-1, 1]) {
          line(
            g,
            [
              [0, side * 4],
              [15, side * 9],
            ],
            "#ccb887",
            5,
          );
          oval(g, 17, side * 10, 6, 6, "#a68f60");
          oval(g, 18, side * 10, 4, 4, "#2f4853");
        }
        line(
          g,
          [
            [-16, -10],
            [-20, -28],
          ],
          "#bbc6ae",
          2,
        );
        poly(
          g,
          [
            [-20, -28],
            [-6, -23],
            [-18, -17],
          ],
          "#d0b987",
        );
      } else if (e.kind === "nullifier") {
        box(g, -15, -11, 30, 22, "#596c7b", 4);
        oval(g, 0, 0, 13, 13, "#2b4657");
        for (let i = 0; i < 3; i++) {
          g.save();
          g.rotate(time * (i % 2 ? -0.7 : 0.5) + i);
          g.strokeStyle = i % 2 ? "#c0c8db" : c;
          g.lineWidth = 2;
          g.beginPath();
          g.ellipse(0, 0, 11 + i * 4, 5 + i * 4, 0, 0.2, Math.PI * 1.8);
          g.stroke();
          g.restore();
        }
        oval(g, 0, 0, 4, 4, "#d5e6dd");
      } else if (e.kind === "scavenger") {
        box(g, -19, -10, 32, 20, "#6f7560", 3);
        box(g, -15, -7, 21, 14, "#334d50", 2);
        for (let i = 0; i < (e.scrapStacks || 0) + 2; i++) {
          g.save();
          g.translate(-9 + (i % 3) * 7, -3 + Math.floor(i / 3) * 7);
          g.rotate(i * 0.7);
          box(g, -3, -4, 6, 8, i % 2 ? "#c2b58e" : "#9faea2", 1);
          g.restore();
        }
        for (const side of [-1, 1])
          line(
            g,
            [
              [10, side * 7],
              [24, side * 14],
              [32, side * 9],
            ],
            "#c7c5a0",
            3,
          );
        line(
          g,
          [
            [22, -8],
            [22, 8],
          ],
          "#617c76",
          3,
        );
      } else if (e.kind === "husk") {
        if (!e.reformed) {
          poly(
            g,
            [
              [-17, -13],
              [5, -17],
              [21, -7],
              [22, 8],
              [4, 17],
              [-17, 13],
            ],
            "#a5aa92",
          );
          poly(
            g,
            [
              [-11, -10],
              [6, -12],
              [15, -6],
              [15, 7],
              [3, 12],
              [-11, 9],
            ],
            c,
          );
          line(
            g,
            [
              [2, -14],
              [-3, -4],
              [7, 0],
              [1, 13],
            ],
            "#53676a",
            2,
          );
          oval(g, 10, -3, 3, 2, "#3b515a");
        } else {
          for (const y of [-7, 7])
            line(
              g,
              [
                [-16, y],
                [18, y],
              ],
              "#bac5aa",
              3,
            );
          for (let i = 0; i < 4; i++)
            line(
              g,
              [
                [-9 + i * 7, -9],
                [-9 + i * 7, 9],
              ],
              "#d7d8bc",
              2,
            );
          oval(g, 5, 0, 8, 7, "#899f94");
          oval(g, 10, -2, 3, 3, "#344e59");
        }
      }
    }
    g.restore();
    if (
      (e.kind === "rally" || e.kind === "nullifier") &&
      (e.traitWarnUntil > time || time - (e.traitPulseAt ?? -10) < 0.7)
    ) {
      const charge = e.traitWarnUntil > time,
        f = charge
          ? 1 - (e.traitWarnUntil - time) / 0.9
          : (time - e.traitPulseAt) / 0.7;
      g.save();
      g.strokeStyle = e.kind === "rally" ? "#e6cc91" : "#c3d6e7";
      g.globalAlpha = charge ? 0.6 : 1 - f;
      g.lineWidth = charge ? 1.5 : 2.5;
      g.beginPath();
      g.arc(0, 0, charge ? 24 + f * 8 : 24 + f * 86, 0, TAU);
      g.stroke();
      g.restore();
    }
    if (e.rallyUntil > time) {
      for (const x of [-6, 5])
        line(
          g,
          [
            [x - 4, -24],
            [x, -30],
            [x + 4, -24],
          ],
          "#e7d19c",
          1.5,
        );
    }
  }
  root.GridEnemyRosterArt = { body };
})(globalThis);
