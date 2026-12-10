(function (root) {
  "use strict";
  const C = 48,
    TAU = Math.PI * 2,
    clamp = (n, a, b) => Math.max(a, Math.min(b, n)),
    terrain = new WeakMap();
  function line(g, p, c, w = 2) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.beginPath();
    p.forEach((a, i) => (i ? g.lineTo(...a) : g.moveTo(...a)));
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
    p.forEach((a, i) => (i ? g.lineTo(...a) : g.moveTo(...a)));
    g.closePath();
    g.fill();
  }
  function gradient(g, x, y, rx, ry, a, b) {
    const c = g.createLinearGradient(x - rx, y - ry, x + rx, y + ry);
    c.addColorStop(0, a);
    c.addColorStop(1, b);
    return c;
  }
  function skull(g, x, y, s = 1, glow = "#aed4a7") {
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    g.fillStyle = gradient(g, 0, 0, 9, 12, "#e1d9b7", "#707d6d");
    g.beginPath();
    g.moveTo(-8, -9);
    g.bezierCurveTo(-13, -1, -7, 4, -6, 8);
    g.lineTo(6, 8);
    g.bezierCurveTo(8, 2, 12, -3, 7, -10);
    g.quadraticCurveTo(0, -15, -8, -9);
    g.fill();
    poly(
      g,
      [
        [-8, -6],
        [-2, -4],
        [-2, 0],
        [-6, 1],
        [-9, -2],
      ],
      "#081a17",
    );
    poly(
      g,
      [
        [8, -6],
        [2, -4],
        [2, 0],
        [6, 1],
        [9, -2],
      ],
      "#081a17",
    );
    line(
      g,
      [
        [-8, -7],
        [-4, -8],
        [-1, -5],
      ],
      "#a1aa8d",
      1.2,
    );
    line(
      g,
      [
        [8, -7],
        [4, -8],
        [1, -5],
      ],
      "#7d8e75",
      1.2,
    );
    oval(g, -4.5, -2, 0.6, 0.85, glow);
    oval(g, 4.5, -2, 0.6, 0.85, glow);
    poly(
      g,
      [
        [-1, -1],
        [-2.5, 3],
        [1.5, 3],
      ],
      "#3a493c",
    );
    line(
      g,
      [
        [-7, 4],
        [-4, 5],
        [-4, 7],
      ],
      "#62715f",
      1,
    );
    line(
      g,
      [
        [7, 4],
        [4, 5],
        [4, 7],
      ],
      "#536250",
      1,
    );
    g.fillStyle = "#c8c7a7";
    g.beginPath();
    g.moveTo(-5, 7);
    g.lineTo(-4, 12);
    g.quadraticCurveTo(0, 14, 4, 12);
    g.lineTo(5, 7);
    g.fill();
    for (let i = 0; i < 5; i++)
      line(
        g,
        [
          [-4 + i * 2, 6],
          [-3.7 + i * 1.8, 11],
        ],
        "#4b5a48",
        0.55,
      );
    line(
      g,
      [
        [-6, -10],
        [-2, -11],
        [2, -11],
        [6, -9],
      ],
      "#f0e8ce",
      0.8,
    );
    g.restore();
  }
  function reaper(g, level, angle, time, t = {}, evolved = false) {
    t = t || {};
    evolved = evolved || !!t.necromancer;
    g.save();
    const sway = Math.sin(time * 1.4) * 1.2,
      green = evolved ? "#76c78f" : "#a3b1a2",
      charge = t.soulCharge
        ? clamp(
            (time - t.soulCharge.start) /
              (t.soulCharge.at - t.soulCharge.start),
            0,
            1,
          )
        : 0;
    oval(g, 0, 25, 26, 7, "#071a2066");
    const cloak = gradient(
      g,
      0,
      0,
      20,
      30,
      evolved ? "#163c2b" : "#384743",
      evolved ? "#030e0c" : "#091b20",
    );
    g.fillStyle = cloak;
    g.beginPath();
    g.moveTo(-13, -20);
    g.bezierCurveTo(-21, -6, -14, 3, -25 + sway, 26);
    g.quadraticCurveTo(-14, 23, -8, 29);
    g.lineTo(-1, 23);
    g.lineTo(8, 28);
    g.quadraticCurveTo(16, 23, 25 - sway, 25);
    g.bezierCurveTo(17, 6, 22, -5, 13, -21);
    g.closePath();
    g.fill();
    for (const side of [-1, 1]) {
      g.strokeStyle = side < 0 ? "#778d7955" : "#041510";
      g.lineWidth = 1.3;
      g.beginPath();
      g.moveTo(side * 10, -13);
      g.bezierCurveTo(side * 18, 0, side * 9, 9, side * 19 + sway, 23);
      g.stroke();
    }
    g.fillStyle = gradient(
      g,
      0,
      -23,
      15,
      18,
      evolved ? "#244b32" : "#5a6960",
      "#0b201d",
    );
    g.beginPath();
    g.moveTo(-16, -15);
    g.bezierCurveTo(-20, -29, -9, -46, 0, -44);
    g.bezierCurveTo(12, -42, 20, -28, 16, -15);
    g.quadraticCurveTo(9, -24, 0, -30);
    g.quadraticCurveTo(-8, -24, -16, -15);
    g.fill();
    oval(g, 0, -20, 11, 16, "#061311");
    skull(g, 0, -21, 0.94, evolved ? "#b4f5b6" : "#c8d5b5");
    for (const side of [-1, 1]) {
      g.fillStyle = gradient(g, side * 15, -7, 9, 8, "#a6b39a", "#425848");
      g.beginPath();
      g.moveTo(side * 8, -11);
      g.quadraticCurveTo(side * 18, -19, side * 26, -8);
      g.lineTo(side * 18, -3);
      g.closePath();
      g.fill();
      line(
        g,
        [
          [side * 13, -4],
          [side * 23, 4],
          [side * 23, -8],
        ],
        "#97a58a",
        3.8,
      );
      line(
        g,
        [
          [side * 13, -4],
          [side * 23, 4],
        ],
        "#d2d0b0",
        1.2,
      );
      for (let i = 0; i < 3; i++)
        line(
          g,
          [
            [side * 23, -8 + i * 2],
            [side * (26 + i * 0.8), -9 + i * 2],
          ],
          "#c8c6a4",
          0.9,
        );
    }
    if (evolved) {
      for (const side of [-1, 1]) {
        line(
          g,
          [
            [side * 11, -33],
            [side * 19, -44],
            [side * 22, -52],
          ],
          "#c1c5a0",
          3,
        );
        line(
          g,
          [
            [side * 18, -43],
            [side * 26, -45],
          ],
          "#91a48b",
          1.4,
        );
      }
    }
    for (let i = 0; i < 4; i++) {
      const y = -5 + i * 5;
      line(
        g,
        [
          [-7, y - 2],
          [0, y],
          [7, y - 2],
        ],
        evolved ? "#829e76" : "#6b7e6b",
        1.4,
      );
    }
    line(
      g,
      [
        [-10, 15],
        [10, 15],
      ],
      "#8a987b",
      2,
    );
    g.save();
    g.translate(-24, 2);
    g.rotate(
      -0.18 -
        charge * 0.7 +
        Math.max(0, 1 - (time - (t.soulSlash?.start ?? -10)) / 0.45) * 0.8,
    );
    line(
      g,
      [
        [0, 25],
        [0, -45],
      ],
      "#443d2f",
      4,
    );
    line(
      g,
      [
        [-1, 23],
        [-1, -44],
      ],
      "#a69f79",
      1.2,
    );
    g.fillStyle = gradient(g, 18, -42, 24, 13, "#e2e0c8", "#667c70");
    g.beginPath();
    g.moveTo(-3, -45);
    g.bezierCurveTo(14, -63, 39, -49, 52, -24);
    g.bezierCurveTo(35, -40, 19, -43, 1, -39);
    g.closePath();
    g.fill();
    g.strokeStyle = evolved ? "#b1f3b0" : "#eee9d6";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(0, -44);
    g.bezierCurveTo(17, -56, 37, -44, 50, -26);
    g.stroke();
    if (evolved || charge) {
      g.strokeStyle = green;
      g.globalAlpha = 0.5 + charge * 0.5;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(1, -40);
      g.bezierCurveTo(18, -45, 35, -37, 46, -29);
      g.stroke();
    }
    g.restore();
    if (evolved) {
      oval(g, 0, 6, 2, 4, "#a2e5a7");
      line(
        g,
        [
          [-7, 22],
          [-2, 18],
          [2, 22],
          [7, 18],
        ],
        "#52916c",
        1,
      );
    }
    g.restore();
  }
  function necromancer(g, l, a, time, t = {}) {
    reaper(g, l, a, time, t, true);
  }
  function queen(g, x, y, size, time) {
    g.save();
    g.translate(x, y);
    g.scale(size, size);
    const flutter = Math.sin(time * 30) * 0.11;
    for (const side of [-1, 1])
      for (const rear of [false, true]) {
        g.save();
        g.translate(rear ? -6 : 2, side * 3);
        g.rotate(side * (rear ? 0.7 : 0.4) + flutter * side);
        const rx = rear ? 13 : 21,
          ry = rear ? 5 : 8,
          dy = side * (rear ? 11 : 16);
        oval(
          g,
          -5,
          dy,
          rx,
          ry,
          gradient(g, -5, dy, rx, ry, "#e2f2dba8", "#a7ccbf20"),
          side * 0.2,
        );
        g.strokeStyle = "#c5e2cf80";
        g.lineWidth = 0.45;
        g.beginPath();
        g.ellipse(-5, dy, rx, ry, side * 0.2, 0, TAU);
        g.stroke();
        for (let i = 0; i < 4; i++)
          line(
            g,
            [
              [3, 0],
              [-rx + 4 + i * 7, dy + side * (i % 2 ? 4 : -3)],
            ],
            "#a7c3ad80",
            0.35,
          );
        g.restore();
      }
    for (const side of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const px = -11 + i * 9,
          step = Math.sin(time * 7 + i) * 1.5;
        line(
          g,
          [
            [px, side * 4],
            [px - 4, side * 12],
            [px - 8 + step, side * 16],
          ],
          "#293c33",
          1.25,
        );
        line(
          g,
          [
            [px - 4, side * 12],
            [px - 8 + step, side * 16],
          ],
          "#a68c51",
          0.5,
        );
      }
    oval(g, -9, 1, 17, 9, gradient(g, -9, 1, 17, 9, "#c8a658", "#50492f"));
    for (let i = 0; i < 4; i++) {
      const xx = -21 + i * 7;
      g.strokeStyle = "#292e25";
      g.lineWidth = 3.1;
      g.beginPath();
      g.ellipse(xx, 1, 2.5, 7.4 - i * 0.1, -0.05, -Math.PI / 2, Math.PI / 2);
      g.stroke();
    }
    oval(g, 4, 0, 9, 9, gradient(g, 4, 0, 9, 9, "#d0b87a", "#3c4938"));
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12;
      line(
        g,
        [
          [4 + Math.cos(a) * 7, Math.sin(a) * 7],
          [4 + Math.cos(a) * 9, Math.sin(a) * 9],
        ],
        "#b7aa7899",
        0.5,
      );
    }
    oval(g, 14, -1, 7.7, 7, gradient(g, 14, -1, 7, 7, "#9caa76", "#293d30"));
    oval(g, 17, -4, 3.4, 4.5, "#192f2b", -0.4);
    oval(g, 17, 3, 3.4, 3.7, "#1e3229", 0.4);
    oval(g, 18, -5, 1, 1.4, "#c7e0b8");
    for (const side of [-1, 1]) {
      line(
        g,
        [
          [15, side * 4],
          [23, side * 10],
          [28, side * 8],
        ],
        "#687e4d",
        0.9,
      );
      line(
        g,
        [
          [20, side * 2],
          [24, side * 4],
        ],
        "#cfb77d",
        1,
      );
    }
    poly(
      g,
      [
        [-25, 0],
        [-31, 2],
        [-25, 4],
      ],
      "#293a2d",
    );
    line(
      g,
      [
        [-20, -4],
        [-13, -6],
        [-5, -5],
      ],
      "#e0ce9366",
      1,
    );
    g.restore();
  }
  function boneBeast(g, time, reveal = 1) {
    g.save();
    g.globalAlpha *= reveal;
    g.translate(0, (1 - reveal) * 70);
    const breath = Math.sin(time * 1.5) * 2;
    for (const side of [-1, 1]) {
      g.fillStyle = gradient(g, side * 48, -20, 35, 65, "#7d8d74", "#152820");
      g.beginPath();
      g.moveTo(side * 16, -58);
      g.bezierCurveTo(side * 50, -76, side * 73, -40, side * 79, 5);
      g.lineTo(side * 68, 12);
      g.bezierCurveTo(side * 56, -12, side * 49, -43, side * 24, -35);
      g.closePath();
      g.fill();
      line(
        g,
        [
          [side * 69, 7],
          [side * 92, 43],
          [side * 85, 74],
        ],
        "#88977c",
        8,
      );
      line(
        g,
        [
          [side * 69, 7],
          [side * 92, 43],
        ],
        "#c1c3a0",
        2,
      );
      for (let j = 0; j < 4; j++)
        line(
          g,
          [
            [side * (84 + j * 3), 70],
            [side * (85 + j * 7), 85 + j * 2],
            [side * (78 + j * 7), 100 + j],
          ],
          "#a8b18c",
          2.3,
        );
      for (let i = 0; i < 7; i++) {
        const y = -40 + i * 11;
        g.strokeStyle = i % 2 ? "#abb698" : "#74896c";
        g.lineWidth = 5;
        g.beginPath();
        g.moveTo(side * 3, y);
        g.bezierCurveTo(
          side * (47 - i),
          y - 8,
          side * (52 - i * 3),
          y + 12,
          side * (7 + i * 2),
          y + 17 + breath,
        );
        g.stroke();
      }
      line(
        g,
        [
          [side * 6, 42],
          [side * 23, 63],
          [side * 18, 97],
        ],
        "#829876",
        8,
      );
      line(
        g,
        [
          [side * 18, 97],
          [side * 31, 124],
        ],
        "#b1bea0",
        5,
      );
      line(
        g,
        [
          [side * 16, -82],
          [side * 36, -115],
          [side * 40, -137],
        ],
        "#bcc3a0",
        6,
      );
      line(
        g,
        [
          [side * 31, -108],
          [side * 49, -117],
        ],
        "#74876b",
        3,
      );
    }
    line(
      g,
      [
        [0, -68],
        [0, 68],
      ],
      "#879e79",
      5,
    );
    for (let i = 0; i < 11; i++) oval(g, 0, -57 + i * 11, 5, 3, "#b5bea1");
    oval(g, 0, -13, 12, 34, "#082014");
    oval(g, 0, -13, 4, 23, "#80d798");
    skull(g, 0, -77, 2.6, "#b2ef9d");
    g.restore();
  }
  function demon(g, p, time) {
    g.save();
    const side = Math.cos(p.angle) < 0 ? -1 : 1;
    g.scale(side, 1);
    const step = Math.sin((p.progress || 0) * 0.12),
      kind = p.demonKind;
    if (kind === "brute") {
      oval(g, 0, 7, 18, 10, "#09181355");
      for (const sx of [-1, 1]) {
        line(
          g,
          [
            [sx * 8, 1],
            [sx * 14, 10 + step * 2],
            [sx * 10, 18],
          ],
          "#57754c",
          6,
        );
        line(
          g,
          [
            [sx * 11, -12],
            [sx * 24, -2],
            [sx * 22, 8],
          ],
          "#762d30",
          7,
        );
      }
      oval(g, 0, -6, 17, 20, gradient(g, 0, -6, 17, 20, "#5d382e", "#122b22"));
      skull(g, 0, -24, 1, "#e3af70");
      for (const sx of [-1, 1])
        line(
          g,
          [
            [sx * 6, -27],
            [sx * 15, -35],
            [sx * 18, -42],
          ],
          "#c8c3a2",
          3,
        );
      for (let i = 0; i < 3; i++)
        line(
          g,
          [
            [-9, -7 + i * 6],
            [0, -4 + i * 6],
            [9, -7 + i * 6],
          ],
          "#9c4d45",
          2,
        );
    } else if (kind === "imp") {
      for (const sx of [-1, 1]) {
        poly(
          g,
          [
            [sx * 5, -8],
            [sx * 27, -21],
            [sx * 23, 1],
            [sx * 7, 4],
          ],
          "#5a322c",
        );
        line(
          g,
          [
            [sx * 6, -7],
            [sx * 24, -18],
            [sx * 12, 0],
          ],
          "#a55b43",
          1,
        );
        line(
          g,
          [
            [sx * 4, 8],
            [sx * 9, 16 + step],
            [sx * 3, 20],
          ],
          "#9b7750",
          2,
        );
      }
      oval(g, 0, -2, 8, 13, "#654f31");
      skull(g, 0, -14, 0.7, "#d9b35e");
      for (const sx of [-1, 1])
        line(
          g,
          [
            [sx * 4, -19],
            [sx * 8, -27],
          ],
          "#bcaa75",
          2,
        );
      oval(g, 0, 0, 3, 4, "#e8a456");
    } else {
      g.fillStyle = "#0d261fdd";
      g.beginPath();
      g.moveTo(-8, -21);
      g.quadraticCurveTo(0, -32, 9, -20);
      g.lineTo(18, 20);
      g.lineTo(6, 15);
      g.lineTo(0, 24);
      g.lineTo(-8, 16);
      g.lineTo(-18, 22);
      g.closePath();
      g.fill();
      skull(g, 0, -14, 0.72, "#9ef0b1");
      for (const sx of [-1, 1])
        line(
          g,
          [
            [sx * 7, -5],
            [sx * 18, 0],
            [sx * 24, -7],
          ],
          "#5e9e75",
          2,
        );
      line(
        g,
        [
          [0, -4],
          [0, 14],
        ],
        "#315f4b",
        1,
      );
    }
    if (time - (p.demonSkillAt ?? -10) < 0.5) {
      g.strokeStyle = kind === "imp" ? "#c26d48" : "#7cbc7b";
      g.lineWidth = 1;
      g.beginPath();
      g.ellipse(0, 8, 24, 9, 0, 0, TAU);
      g.stroke();
    }
    g.restore();
  }
  function monster(g, m, time) {
    g.save();
    g.translate(m.x, m.y);
    const fade =
      clamp((time - m.start) / 0.5, 0, 1) * clamp((m.until - time) / 0.6, 0, 1);
    g.globalAlpha *= fade;
    g.scale(0.8 + fade * 0.2, 0.8 + fade * 0.2);
    oval(g, 0, 12, 22, 7, "#06170d88");
    if (m.variant === 0) {
      g.fillStyle = gradient(g, 0, -10, 20, 25, "#36543a", "#071710");
      g.beginPath();
      g.moveTo(-19, 12);
      g.bezierCurveTo(-23, -13, -11, -35, 0, -38);
      g.bezierCurveTo(13, -34, 24, -8, 20, 12);
      g.closePath();
      g.fill();
      oval(g, 0, -10, 14, 19, "#08180e");
      for (let i = 0; i < 5; i++) {
        const xx = -10 + i * 5;
        poly(
          g,
          [
            [xx, -25],
            [xx + 3, -13],
            [xx + 6, -25],
          ],
          "#c5c5a1",
        );
        poly(
          g,
          [
            [xx, 5],
            [xx + 3, -5],
            [xx + 6, 5],
          ],
          "#b5c49c",
        );
      }
      oval(g, 0, -27, 4, 2, "#c9765f");
    } else if (m.variant === 1) {
      reaper(g, 6, 0, time, { necromancer: true }, true);
      g.strokeStyle = "#ab4d43";
      g.lineWidth = 2;
      g.beginPath();
      g.arc(21, -11, 22, -1.5, 1.3);
      g.stroke();
      line(
        g,
        [
          [22, -32],
          [22, 10],
        ],
        "#bdba8d",
        0.8,
      );
    } else {
      for (let i = 0; i < 4; i++) {
        g.strokeStyle = "#416e4b";
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(-12 + i * 8, -3);
        g.bezierCurveTo(-20 + i * 14, 8, -14 + i * 7, 19, -23 + i * 14, 15);
        g.stroke();
      }
      oval(
        g,
        0,
        -16,
        19,
        17,
        gradient(g, 0, -16, 19, 17, "#496449", "#0a1e16"),
      );
      oval(g, 0, -16, 13, 9, "#b6b690");
      oval(g, 0, -16, 7, 8, "#4e7c45");
      oval(g, 0, -16, 2, 7, "#ad4b3a");
      oval(g, 2, -20, 2, 2, "#d2e3b2");
    }
    g.restore();
  }
  function buildTerrain(m) {
    let cached = terrain.get(m);
    if (cached) return cached;
    const c = document.createElement("canvas");
    c.width = m.w;
    c.height = m.h;
    const g = c.getContext("2d");
    g.fillStyle = gradient(
      g,
      m.w / 2,
      m.h / 2,
      m.w / 2,
      m.h / 2,
      "#172d21",
      "#06130f",
    );
    g.fillRect(0, 0, m.w, m.h);
    let seed = (m.seed || 7) >>> 0;
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 140; i++) {
      const x = rand() * m.w,
        y = rand() * m.h;
      line(
        g,
        [
          [x, y],
          [x + rand() * 25 - 12, y + 17],
          [x + 18, y + 38],
        ],
        i % 4 === 0 ? "#6d302440" : "#35533b44",
        1 + rand(),
      );
    }
    for (const p of m.paths) {
      g.lineCap = "round";
      g.lineJoin = "round";
      for (const [width, color] of [
        [C * 0.98, "#592d27"],
        [C * 0.82, "#1d2920"],
        [C * 0.66, "#314034"],
      ]) {
        g.strokeStyle = color;
        g.lineWidth = width;
        g.beginPath();
        p.cells.forEach((a, i) =>
          i
            ? g.lineTo((a.c + 0.5) * C, (a.r + 0.5) * C)
            : g.moveTo((a.c + 0.5) * C, (a.r + 0.5) * C),
        );
        g.stroke();
      }
    }
    for (const key of root.GridDefense.highGroundPlan(m)) {
      const [x, y] = key.split(",").map(Number);
      g.fillStyle = "#0b1614";
      g.fillRect(x * C, y * C + 5, C, C);
      g.fillStyle = "#3b4939";
      g.fillRect(x * C, y * C, C - 1, C - 5);
      line(
        g,
        [
          [x * C + 2, y * C + 2],
          [x * C + C - 3, y * C + 2],
        ],
        "#a06a4c",
        1.5,
      );
    }
    const props = [];
    for (let i = 0; i < Math.min(65, Math.floor(m.cols * m.rows * 0.15)); i++) {
      const c = Math.floor(rand() * m.cols),
        r = Math.floor(rand() * m.rows);
      if (!m.roads.has(c + "," + r) && !root.GridDefense.highGround(m, c, r))
        props.push({
          c,
          r,
          x: (c + 0.5) * C,
          y: (r + 0.5) * C,
          size: 0.7 + rand() * 0.7,
        });
    }
    const sky = document.createElement("canvas");
    sky.width = sky.height = 512;
    const s = sky.getContext("2d"),
      gr = s.createRadialGradient(256, 256, 25, 256, 256, 255);
    gr.addColorStop(0, "#08180e00");
    gr.addColorStop(0.72, "#4d8b5520");
    gr.addColorStop(0.94, "#193f2f44");
    gr.addColorStop(1, "#b4603e80");
    s.fillStyle = gr;
    s.beginPath();
    s.arc(256, 256, 255, 0, TAU);
    s.fill();
    cached = { canvas: c, props, sky };
    terrain.set(m, cached);
    return cached;
  }
  function domainGround(g, game) {
    const d = game.necroDomain;
    if (!d) return;
    const m = game.arena,
      c = buildTerrain(m),
      fade = Math.min(
        1,
        (game.time - d.start) / 0.75,
        (d.until - game.time) / 1.2,
      );
    g.save();
    g.globalAlpha = Math.max(0, fade);
    g.drawImage(c.canvas, 0, 0);
    for (const p of c.props) {
      if (
        game.towerAt(p.c, p.r) ||
        d.monsters.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < C)
      )
        continue;
      g.save();
      g.translate(p.x, p.y);
      g.scale(p.size, p.size);
      poly(
        g,
        [
          [-9, 10],
          [-7, -13],
          [-2, -27],
          [4, -18],
          [9, 10],
        ],
        "#293a28",
      );
      line(
        g,
        [
          [-2, -23],
          [0, 4],
        ],
        "#8c423c",
        1,
      );
      for (const side of [-1, 1])
        line(
          g,
          [
            [side * 3, -4],
            [side * 12, -13],
          ],
          "#566d49",
          2,
        );
      g.restore();
    }
    g.restore();
  }
  function domainSky(g, game, low) {
    const d = game.necroDomain;
    if (!d) return;
    const fade = clamp(
      Math.min((game.time - d.start) / 0.8, (d.until - game.time) / 1.2),
      0,
      1,
    );
    g.save();
    g.globalAlpha = fade;
    g.drawImage(
      buildTerrain(game.arena).sky,
      d.x - d.radius,
      d.y - d.radius,
      d.radius * 2,
      d.radius * 2,
    );
    g.strokeStyle = "#8dc28a66";
    g.lineWidth = 4;
    g.beginPath();
    g.arc(d.x, d.y, d.radius, 0, TAU);
    g.stroke();
    if (!low) {
      g.strokeStyle = "#8d654233";
      g.lineWidth = 1.5;
      for (const k of [0.35, 0.7]) {
        g.beginPath();
        g.ellipse(d.x, d.y, d.radius * k, d.radius, 0, 0, TAU);
        g.stroke();
      }
    }
    g.restore();
  }
  function draw(g, game, low) {
    const d = game.necroDomain;
    if (d) {
      for (const m of d.monsters) monster(g, m, game.time);
      for (const p of d.pulses) {
        const f = (game.time - p.start) / 0.35;
        g.save();
        g.globalAlpha = 1 - f;
        line(
          g,
          [
            [p.x, p.y - 14],
            [p.toX, p.toY],
          ],
          p.variant === 2 ? "#bb765b" : "#94cf8b",
          p.variant === 0 ? 5 : 2,
        );
        g.restore();
      }
    }
    for (const p of game.shots)
      if (p.demonic) {
        const f = clamp(
            (game.time - p.born) / Math.max(0.01, p.at - p.born),
            0,
            1,
          ),
          x = p.fromX + (p.toX - p.fromX) * f,
          y = p.fromY + (p.toY - p.fromY) * f;
        g.save();
        line(
          g,
          [
            [x - (p.toX - p.fromX) * 0.08, y - (p.toY - p.fromY) * 0.08],
            [x, y],
          ],
          "#75c28f88",
          5,
        );
        oval(g, x, y, 3.5, 3.5, "#d3efb5");
        g.restore();
      }
    for (const t of game.towers) {
      if (t.necromancer) {
        const q = t.soulCharge;
        if (q) {
          const f = clamp((game.time - q.start) / (q.at - q.start), 0, 1);
          g.save();
          g.globalAlpha = 0.35 + f * 0.6;
          for (let i = 0; i < (low ? 4 : 8); i++) {
            const a = (i * TAU) / 8 + game.time * 0.8,
              r = 20 + (1 - f) * 40;
            line(
              g,
              [
                [t.x + Math.cos(a) * r, t.y + Math.sin(a) * r * 0.6],
                [t.x + Math.cos(a) * 15, t.y + Math.sin(a) * 12],
              ],
              "#89ce99",
              1.5,
            );
          }
          g.fillStyle = "#c3ebba";
          g.font = "bold 10px monospace";
          g.textAlign = "center";
          g.fillText("×" + q.multiplier.toFixed(1), t.x, t.y - 57);
          g.restore();
        }
        const s = t.soulSlash;
        if (s && s.until > game.time) {
          const f = (game.time - s.start) / 0.65,
            r = Math.max(20, s.range * (0.45 + f * 0.55)),
            width = (s.multiplier >= 50 ? 24 : 12) * (1 - f * 0.5);
          g.save();
          g.translate(t.x, t.y);
          g.rotate(s.angle);
          g.globalAlpha = Math.min(1, (1 - f) * 1.6);
          g.fillStyle = "#071b13bb";
          g.beginPath();
          g.arc(0, 0, r + width, -1.2, 1.2);
          g.arc(0, 0, Math.max(1, r - width), 1.2, -1.2, true);
          g.closePath();
          g.fill();
          g.strokeStyle = "#69bb7b";
          g.lineWidth = width;
          g.beginPath();
          g.arc(0, 0, r, -1.1, 1.1);
          g.stroke();
          g.strokeStyle = "#dcf6c5";
          g.lineWidth = 2.2;
          g.beginPath();
          g.arc(0, 0, r + width * 0.4, -1.13, 1.13);
          g.stroke();
          if (!low)
            for (let i = 0; i < 8; i++) {
              const a = -1.1 + i * 0.31;
              line(
                g,
                [
                  [Math.cos(a) * (r - 28), Math.sin(a) * (r - 28)],
                  [Math.cos(a) * (r + 12), Math.sin(a) * (r + 12)],
                ],
                "#94d59c77",
                1,
              );
            }
          g.restore();
        }
      }
      if (d && game.domainBuffed(t)) {
        g.save();
        g.strokeStyle = "#b26a4955";
        g.lineWidth = 1.5;
        g.beginPath();
        g.ellipse(t.x, t.y + 8, 27, 10, 0, 0, TAU);
        g.stroke();
        if (t.recoilUntil > game.time || t.streaming) {
          const a = t.angle || 0;
          for (const side of [-1, 1])
            line(
              g,
              [
                [t.x + Math.cos(a) * 15, t.y + Math.sin(a) * 15],
                [
                  t.x + Math.cos(a + side * 0.3) * 32,
                  t.y + Math.sin(a + side * 0.3) * 32,
                ],
              ],
              "#a5d895",
              2,
            );
        }
        g.restore();
      }
    }
    for (const e of game.enemies)
      if (e.soulDrainedUntil > game.time || e.dreadCurseUntil > game.time) {
        g.strokeStyle = "#77ae7477";
        g.lineWidth = 1;
        g.beginPath();
        g.ellipse(e.x, e.y + 7, 19, 7, 0, 0, TAU);
        g.stroke();
      }
  }
  function evolution(canvas, scene, now) {
    const g = canvas.getContext("2d"),
      w = canvas.width,
      h = canvas.height,
      total = scene.total || 6,
      f = clamp(1 - scene.remaining / total, 0, 1),
      time = now / 1000;
    g.clearRect(0, 0, w, h);
    g.save();
    g.translate(w / 2, h * 0.5);
    const reveal = clamp((f - 0.12) / 0.35, 0, 1);
    g.save();
    g.translate(0, 0);
    g.scale(1.7, 1.7);
    boneBeast(g, time, reveal * (1 - clamp((f - 0.84) / 0.16, 0, 0.5)));
    g.restore();
    for (let i = 0; i < 16; i++) {
      const a = (i * TAU) / 16 + f * 0.3,
        r = 230 * (1 - clamp((f - 0.2) / 0.65, 0, 1)) + 30;
      g.strokeStyle = i % 3 ? "#73ac7b77" : "#a6785b66";
      g.lineWidth = 1.3;
      g.beginPath();
      g.ellipse(0, 100, r, r * 0.23, a * 0.1, 0, TAU);
      if (i % 4 === 0) g.stroke();
    }
    if (f > 0.45) {
      const burst = clamp((f - 0.45) * 3, 0, 1);
      g.strokeStyle = "#a8dfa477";
      g.lineWidth = 6 * (1 - burst) + 1;
      g.beginPath();
      g.ellipse(0, 100, 40 + burst * 450, 15 + burst * 120, 0, 0, TAU);
      g.stroke();
    }
    g.save();
    g.translate(0, 120 - (f > 0.45 ? Math.sin((f - 0.45) * Math.PI) * 12 : 0));
    g.scale(2.5 + f, 2.5 + f);
    reaper(g, 6, 0, time, { necromancer: f > 0.42 }, f > 0.42);
    g.restore();
    if (scene.kind === "domain") {
      g.strokeStyle = "#a85a4277";
      g.lineWidth = 3;
      g.beginPath();
      g.arc(0, 20, 40 + f * 420, Math.PI, TAU);
      g.stroke();
    }
    g.restore();
  }
  const api = {
    queen,
    reaper,
    necromancer,
    boneBeast,
    demon,
    domainGround,
    domainSky,
    draw,
    evolution,
  };
  root.GridNecroArt = api;
  root.GridProgressionArt.reaper = reaper;
  root.GridProgressionArt.necromancer = necromancer;
  root.GridProgressionArt.evolution = evolution;
})(globalThis);
