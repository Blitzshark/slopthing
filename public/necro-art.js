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
    evolved = evolved || !!t.necromancer || (t.evolving && t.castPose > 0.45);
    g.save();
    if (t.evolving || t.domainCharging) {
      time += (t.castPose || 0) * 9;
      g.translate(0, -Math.sin((t.castPose || 0) * Math.PI) * 4);
    }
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
  function fingers(g, x, y, side, spread = 1, color = "#b8bea1") {
    oval(g, x, y, 4, 5, "#45594a");
    for (let i = 0; i < 4; i++)
      line(
        g,
        [
          [x + (i - 1.5) * 1.8, y],
          [x + (i - 1.5) * 2.5 * spread, y + side * 7],
          [x + (i - 1.5) * 2.7 * spread - 1, y + side * 10],
        ],
        color,
        0.9,
      );
  }
  function joint(g, p, color, w) {
    line(g, p, "#11271e", w + 2);
    line(g, p, color, w);
    for (const q of p.slice(1, -1)) oval(g, ...q, w * 0.7, w * 0.6, "#a5ae89");
  }
  function demon(g, p, time) {
    const born = clamp((time - (p.enterAt || 0)) / 0.5, 0, 1),
      fade = clamp((p.until - time) / 0.5, 0, 1),
      walk = Math.sin((p.progress || 0) * 0.13),
      recoil = clamp(((p.recoilUntil || 0) - time) / 0.2, 0, 1),
      skill = clamp(1 - (time - (p.demonSkillAt ?? -10)) / 0.65, 0, 1),
      side = Math.cos(p.angle || 0) < 0 ? -1 : 1;
    g.save();
    g.globalAlpha *= born * fade;
    g.translate(0, (1 - born) * 9);
    g.scale(side, 1);
    const kind = p.demonKind;
    if (kind === "brute") {
      g.translate(skill * 2, -Math.abs(walk) * 1.8 + skill * 3);
      for (const s of [-1, 1]) {
        const stride = walk * s;
        joint(
          g,
          [
            [s * 8, 3],
            [s * 12 + stride * 2, 12 - stride * 2],
            [s * 14 - stride * 3, 21],
          ],
          "#71836b",
          5,
        );
        poly(
          g,
          [
            [s * 14 - stride * 3 - 5, 19],
            [s * 14 - stride * 3 + 6, 20],
            [s * 14 - stride * 3 + 8, 24],
            [s * 14 - stride * 3 - 5, 24],
          ],
          "#3e5140",
        );
      }
      g.fillStyle = gradient(g, 0, -9, 19, 22, "#745247", "#142a20");
      g.beginPath();
      g.moveTo(-11, 8);
      g.bezierCurveTo(-23, -1, -24, -24, -10, -29);
      g.quadraticCurveTo(4, -36, 18, -22);
      g.bezierCurveTo(23, -3, 18, 5, 10, 8);
      g.closePath();
      g.fill();
      for (const s of [-1, 1]) {
        oval(
          g,
          s * 17,
          -20,
          10,
          8,
          gradient(g, s * 17, -20, 10, 8, "#a4ad8a", "#3a4c3c"),
          s * 0.4,
        );
        for (let j = 0; j < 3; j++)
          poly(
            g,
            [
              [s * (15 + j * 3), -22 - j],
              [s * (16 + j * 4), -35 - j * 2],
              [s * (19 + j * 3), -21 - j],
            ],
            "#b2b998",
          );
        const reach = (s === 1 ? recoil : 0) * 13 + skill * 6,
          elbow = [s * (26 + reach * 0.4), -4 - skill * 9],
          hand = [s * (25 + reach), 9 - skill * 14 + walk * s];
        joint(g, [[s * 17, -17], elbow, hand], "#64785d", 7);
        fingers(g, ...hand, 1, 1 + skill * 0.4);
        for (let i = 0; i < 4; i++)
          line(
            g,
            [
              [s * 3, -21 + i * 6],
              [s * 12, -24 + i * 6],
              [s * 16, -18 + i * 6],
            ],
            "#9f9f7d",
            1.5,
          );
      }
      oval(g, 0, -17, 3, 8, "#bf5d42");
      skull(g, 2, -31, 1.05, "#f0a46b");
      for (const s of [-1, 1]) {
        line(
          g,
          [
            [s * 5, -37],
            [s * 14, -46],
            [s * 17, -56],
          ],
          "#bdc4a0",
          3.5,
        );
        line(
          g,
          [
            [s * 7, -35],
            [s * 12, -40],
          ],
          "#efddae",
          1,
        );
      }
      if (skill) {
        g.globalAlpha *= skill;
        g.strokeStyle = "#c47d4c";
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(
          0,
          20,
          20 + (1 - skill) * 38,
          8 + (1 - skill) * 12,
          0,
          0,
          TAU,
        );
        g.stroke();
      }
    } else if (kind === "imp") {
      const flap = Math.sin(time * 14 + (p.id || 0)) * 0.28;
      g.translate(0, Math.sin(time * 5) * 2 - 4);
      for (const s of [-1, 1]) {
        g.save();
        g.translate(s * 6, -13);
        g.rotate(s * flap);
        g.fillStyle = gradient(g, s * 14, -8, 20, 18, "#aa654d", "#402b25");
        g.beginPath();
        g.moveTo(0, 2);
        g.lineTo(s * 31, -23);
        g.quadraticCurveTo(s * 32, -4, s * 26, 8);
        g.quadraticCurveTo(s * 17, -2, s * 15, 12);
        g.quadraticCurveTo(s * 8, 4, 0, 9);
        g.fill();
        for (const end of [
          [31, -23],
          [26, 8],
          [15, 12],
        ])
          line(
            g,
            [
              [0, 2],
              [s * end[0], end[1]],
            ],
            "#d6a073",
            0.8,
          );
        g.restore();
        joint(
          g,
          [
            [s * 4, 7],
            [s * 9, 13 + walk * s * 2],
            [s * 6 + walk * s, 20],
          ],
          "#988569",
          2.5,
        );
      }
      g.strokeStyle = "#96805b";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(-3, 4);
      g.bezierCurveTo(-26, 12, -23, -9, -34, -1 + walk * 2);
      g.stroke();
      poly(
        g,
        [
          [-35, -4 + walk * 2],
          [-39, 2 + walk * 2],
          [-30, 1 + walk * 2],
        ],
        "#d49159",
      );
      oval(g, 0, -3, 8, 13, gradient(g, 0, -3, 8, 13, "#9b6e45", "#293b29"));
      for (let i = 0; i < 4; i++)
        line(
          g,
          [
            [-5, -9 + i * 4],
            [0, -7 + i * 4],
            [5, -9 + i * 4],
          ],
          "#c49a64",
          1,
        );
      skull(g, 1, -18, 0.76, "#ffc17c");
      for (const s of [-1, 1])
        line(
          g,
          [
            [s * 4, -24],
            [s * 9, -34],
            [s * 6, -38],
          ],
          "#bfa978",
          2,
        );
      const reach = recoil * 10 + skill * 12;
      joint(
        g,
        [
          [5, -10],
          [13 + reach * 0.35, -7 - reach * 0.3],
          [19 + reach, -12],
        ],
        "#b99b69",
        2,
      );
      fingers(g, 19 + reach, -12, -1, 0.6, "#e4c68b");
      joint(
        g,
        [
          [-5, -10],
          [-12, -3],
          [-7, 2],
        ],
        "#99764e",
        2,
      );
      const orb = 3 + skill * 4 + recoil * 2;
      oval(
        g,
        21 + reach,
        -18,
        orb,
        orb,
        gradient(g, 21 + reach, -18, orb, orb, "#ffe1a4", "#b55335"),
      );
      oval(g, 22 + reach, -19, orb * 0.45, orb * 0.6, "#fff0c5");
    } else {
      const float = Math.sin(time * 3.4 + (p.id || 0)) * 3;
      g.translate(0, float - 4);
      g.fillStyle = gradient(g, 0, -5, 19, 35, "#426e51", "#071e18");
      g.beginPath();
      g.moveTo(-9, -25);
      g.bezierCurveTo(-18, -13, -10, 0, -22, 21);
      for (let i = 0; i < 6; i++) {
        const x = -22 + i * 8,
          y = 21 + Math.sin(time * 4 + i) * 4;
        g.quadraticCurveTo(x + 4, y - 10, x + 8, y + 3);
      }
      g.bezierCurveTo(11, -6, 18, -16, 8, -25);
      g.quadraticCurveTo(0, -33, -9, -25);
      g.fill();
      oval(g, 0, -18, 8, 12, "#061712");
      skull(g, 0, -19, 0.68, "#a3efb8");
      for (let i = 0; i < 3; i++) {
        g.strokeStyle = "#6d997466";
        g.lineWidth = 0.8;
        g.beginPath();
        g.moveTo(-7 + i * 7, -5);
        g.bezierCurveTo(-12 + i * 9, 5, 6 + i * 4, 9, -12 + i * 12, 20);
        g.stroke();
      }
      for (const s of [-1, 1]) {
        const reach = skill * 7 + recoil * 5;
        joint(
          g,
          [
            [s * 9, -10],
            [s * (18 + reach * 0.4), -5],
            [s * (24 + reach), -13 - reach * 0.6],
          ],
          "#75987a",
          2.3,
        );
        fingers(g, s * (24 + reach), -13 - reach * 0.6, -1, 0.9);
      }
      if (skill) {
        g.strokeStyle = "#a4d8a1";
        g.lineWidth = 1.2;
        for (const s of [-1, 1]) {
          g.beginPath();
          g.ellipse(
            s * 29,
            -19,
            7 + skill * 6,
            12 + skill * 3,
            s * 0.6,
            0,
            TAU,
          );
          g.stroke();
        }
      }
    }
    g.restore();
  }
  function monster(g, m, time) {
    const emerge = clamp((time - m.start) / 0.65, 0, 1),
      fade = clamp((m.until - time) / 0.8, 0, 1),
      attack = clamp(1 - (time - (m.attackAt ?? -10)) / 0.55, 0, 1);
    g.save();
    g.translate(m.x, m.y);
    g.globalAlpha *= emerge * fade;
    g.scale(0.8 + emerge * 0.2, 0.2 + emerge * 0.8);
    oval(g, 0, 12, 23, 8, "#06170daa");
    if (m.variant === 0) {
      const opening = attack * 9 + Math.sin(time * 1.8) * 1.5;
      for (const s of [-1, 1]) {
        g.fillStyle = gradient(g, s * 8, -9, 15, 28, "#6a6750", "#172f20");
        g.beginPath();
        g.moveTo(0, 13);
        g.bezierCurveTo(
          s * 28,
          13,
          s * (24 + opening),
          -21,
          s * (10 + opening * 0.7),
          -39,
        );
        g.quadraticCurveTo(s * 8, -15, 0, 13);
        g.fill();
        for (let i = 0; i < 6; i++) {
          const y = -29 + i * 6;
          line(
            g,
            [
              [s * (11 + opening * 0.5), y],
              [s * (18 + opening * 0.5), y + 4],
            ],
            "#9b9d7e",
            1.4,
          );
          poly(
            g,
            [
              [s * (9 + opening * 0.55), y],
              [s * 2, y + 3],
              [s * (8 + opening * 0.4), y + 6],
            ],
            "#d6cfaa",
          );
        }
        for (let i = 0; i < 3; i++) {
          g.strokeStyle = "#4b7050";
          g.lineWidth = 3;
          g.beginPath();
          g.moveTo(s * 8, 7);
          g.bezierCurveTo(
            s * (30 + i * 5),
            -2,
            s * (29 + i * 6),
            20,
            s * (40 + i * 6),
            7,
          );
          g.stroke();
        }
      }
      oval(g, 0, -28, 4, 3, "#dd8555");
      if (attack) {
        g.strokeStyle = "#a9ce98";
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(
          0,
          7,
          20 + (1 - attack) * 24,
          8 + (1 - attack) * 8,
          0,
          0,
          TAU,
        );
        g.stroke();
      }
    } else if (m.variant === 1) {
      const side = Math.cos(m.angle || 0) < 0 ? -1 : 1;
      g.scale(side, 1);
      const pull = clamp(1 - (m.fireAt - time) / 0.35, 0, 1) * (1 - attack) * 8;
      joint(
        g,
        [
          [-5, 1],
          [-12, 12],
          [-18, 18],
        ],
        "#9eaa8c",
        3,
      );
      joint(
        g,
        [
          [5, 1],
          [12, 9],
          [14, 18],
        ],
        "#b4b99a",
        3,
      );
      line(
        g,
        [
          [0, -24],
          [0, 4],
        ],
        "#acb79a",
        3,
      );
      for (let i = 0; i < 5; i++)
        for (const s of [-1, 1]) {
          g.strokeStyle = "#b4ba9d";
          g.lineWidth = 1.6;
          g.beginPath();
          g.moveTo(0, -19 + i * 4);
          g.quadraticCurveTo(s * 13, -24 + i * 4, s * 8, -13 + i * 4);
          g.stroke();
        }
      skull(g, 1, -31, 0.86);
      poly(
        g,
        [
          [-9, -39],
          [1, -48],
          [10, -38],
          [6, -30],
          [1, -37],
          [-7, -30],
        ],
        "#2a4636",
      );
      joint(
        g,
        [
          [7, -22],
          [17, -15],
          [25, -18],
        ],
        "#b9c0a0",
        2,
      );
      joint(
        g,
        [
          [-7, -22],
          [-12 - pull, -18],
          [6 - pull, -17],
        ],
        "#a4b295",
        2,
      );
      g.strokeStyle = "#9e7f5e";
      g.lineWidth = 2;
      g.beginPath();
      g.arc(18, -18, 19, -1.25, 1.25);
      g.stroke();
      line(
        g,
        [
          [24, -36],
          [10 - pull, -18],
          [24, 0],
        ],
        "#b1d3a0",
        0.7,
      );
      line(
        g,
        [
          [7 - pull, -18],
          [33, -18],
        ],
        "#b9dfaa",
        1.3,
      );
      poly(
        g,
        [
          [34, -18],
          [28, -21],
          [28, -15],
        ],
        "#d2e5b5",
      );
    } else {
      const sway = Math.sin(time * 2.5) * 2;
      for (let i = 0; i < 5; i++) {
        const x = -14 + i * 7;
        g.strokeStyle = i % 2 ? "#72926a" : "#344c35";
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(x, -3);
        g.bezierCurveTo(x * 2 + sway, 10, x * 1.6 - sway, 20, x * 2.2, 11);
        g.stroke();
      }
      g.translate(0, -3 - attack * 3);
      oval(
        g,
        0,
        -17,
        20,
        18,
        gradient(g, 0, -17, 20, 18, "#6f8059", "#0c2217"),
      );
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI + (i * Math.PI) / 4;
        line(
          g,
          [
            [Math.cos(a) * 16, -17 + Math.sin(a) * 15],
            [Math.cos(a) * 23, -17 + Math.sin(a) * 22],
          ],
          "#8b9b72",
          2,
        );
      }
      const dx = Math.cos(m.angle || 0) * 3,
        dy = Math.sin(m.angle || 0) * 2;
      oval(g, 0, -17, 14, 10 * (1 - attack * 0.25), "#c9c198");
      oval(g, dx, -17 + dy, 7 + attack * 2, 9, "#618754");
      oval(g, dx, -17 + dy, 1.5, 7, "#9e493c");
      oval(g, dx + 2, -21 + dy, 2, 2, "#dee7bd");
      line(
        g,
        [
          [-16, -24],
          [-8, -29],
          [5, -30],
          [17, -24],
        ],
        "#a1ab7d",
        1.5,
      );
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
        if (p.variant === 0) {
          g.strokeStyle = "#a8c88f";
          g.lineWidth = 3 * (1 - f) + 0.5;
          g.beginPath();
          g.ellipse(p.toX, p.toY, 8 + f * 33, 4 + f * 16, 0, 0, TAU);
          g.stroke();
        } else if (p.variant === 1) {
          const x = p.x + (p.toX - p.x) * f,
            y = p.y - 14 + (p.toY - p.y + 14) * f;
          g.translate(x, y);
          g.rotate(Math.atan2(p.toY - p.y + 14, p.toX - p.x));
          line(
            g,
            [
              [-13, 0],
              [7, 0],
            ],
            "#e0dfb2",
            1.3,
          );
          poly(
            g,
            [
              [9, 0],
              [3, -3],
              [3, 3],
            ],
            "#b4e0a4",
          );
          line(
            g,
            [
              [-13, -2],
              [-9, 0],
              [-13, 2],
            ],
            "#729b72",
            1,
          );
        } else {
          line(
            g,
            [
              [p.x, p.y - 14],
              [p.toX, p.toY],
            ],
            "#5b9c7566",
            7 * (1 - f) + 1,
          );
          line(
            g,
            [
              [p.x, p.y - 14],
              [p.toX, p.toY],
            ],
            "#d3e9b7",
            1.2,
          );
        }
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
  function castBackdrop(g, game, scene, now) {
    if (["regent", "verdict"].includes(scene?.kind)) {
      root.GridFinalArt.castBackdrop(g, game, scene, now);
      return;
    }
    if (!scene) return;
    const t = game.towers.find((t) => t.id === scene.towerId);
    if (!t) return;
    const p = root.GridCasting.pose(scene),
      time = now / 1000;
    g.save();
    g.translate(t.x, t.y);
    const glow = g.createRadialGradient(0, -20, 4, 0, -20, 112);
    glow.addColorStop(0, "#73d79b40");
    glow.addColorStop(1, "#091c1600");
    g.fillStyle = glow;
    g.fillRect(-112, -132, 224, 224);
    g.save();
    g.translate(0, -62);
    g.scale(0.53, 0.53);
    boneBeast(
      g,
      time,
      p.reveal * (1 - clamp((p.progress - 0.87) / 0.13, 0, 0.8)),
    );
    g.restore();
    for (let i = 0; i < 3; i++) {
      g.strokeStyle = i === 1 ? "#92cc9b99" : "#486f5677";
      g.lineWidth = 1.2;
      g.beginPath();
      g.ellipse(0, 10, 29 + i * 12 + p.charge * 9, 11 + i * 5, 0, 0, TAU);
      g.stroke();
    }
    g.restore();
  }
  function castForeground(g, game, scene, now) {
    if (["regent", "verdict"].includes(scene?.kind)) {
      root.GridFinalArt.castForeground(g, game, scene, now);
      return;
    }
    if (!scene) return;
    const t = game.towers.find((t) => t.id === scene.towerId);
    if (!t) return;
    const p = root.GridCasting.pose(scene),
      time = now / 1000;
    g.save();
    g.translate(t.x, t.y);
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12 + time * 0.35,
        r = 65 * (1 - p.charge) + 17;
      g.strokeStyle = i % 3 ? "#92d5a7bb" : "#c1815b99";
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(Math.cos(a) * r, -18 + Math.sin(a) * r * 0.8);
      g.quadraticCurveTo(
        Math.cos(a + 0.5) * r * 0.6,
        -35 + Math.sin(a + 0.5) * r * 0.5,
        0,
        -24 - p.lift,
      );
      g.stroke();
    }
    if (p.release) {
      g.globalAlpha = (1 - p.release) * 0.8;
      g.strokeStyle = "#c5e9b6";
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(0, 9, 25 + p.release * 130, 10 + p.release * 48, 0, 0, TAU);
      g.stroke();
    }
    if (scene.kind === "domain") {
      g.globalAlpha = 0.4 * (1 - p.release);
      g.strokeStyle = "#a95a45";
      g.lineWidth = 1.8;
      g.beginPath();
      g.ellipse(0, 0, 30 + p.charge * 85, 35 + p.charge * 75, 0, Math.PI, TAU);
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
    monster,
    domainGround,
    domainSky,
    draw,
    castBackdrop,
    castForeground,
  };
  root.GridNecroArt = api;
  root.GridProgressionArt.reaper = reaper;
  root.GridProgressionArt.necromancer = necromancer;
})(globalThis);
