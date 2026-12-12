(function (root) {
  "use strict";
  const TAU = Math.PI * 2,
    clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  function line(g, p, c, w = 2) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.beginPath();
    p.forEach((a, i) => (i ? g.lineTo(...a) : g.moveTo(...a)));
    g.stroke();
  }
  function box(g, x, y, w, h, c, r = 3) {
    g.fillStyle = c;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
  }
  function oval(g, x, y, rx, ry, c) {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), 0, 0, TAU);
    g.fill();
  }
  function poly(g, p, c) {
    g.fillStyle = c;
    g.beginPath();
    p.forEach((a, i) => (i ? g.lineTo(...a) : g.moveTo(...a)));
    g.closePath();
    g.fill();
  }
  function metal(g, x, y, w, h, a = "#9bafa5", b = "#425963") {
    const c = g.createLinearGradient(x, y, x + w, y + h);
    c.addColorStop(0, a);
    c.addColorStop(0.5, "#728a86");
    c.addColorStop(1, b);
    box(g, x, y, w, h, c, 3);
  }
  function magician(g, l, angle, time, state) {
    state ||= {};
    const cast = time - (state.lastOrbAt ?? state.rabbitCastAt ?? -10),
      lift = cast >= 0 && cast < 0.6 ? Math.sin((cast / 0.6) * Math.PI) * 5 : 0;
    oval(g, 0, 23, 27, 8, "#152b3b55");
    poly(
      g,
      [
        [-19, 16],
        [-10, -12],
        [10, -12],
        [22, 16],
        [6, 21],
        [-9, 19],
      ],
      "#433b62",
    );
    poly(
      g,
      [
        [-16, 15],
        [-7, -7],
        [0, 2],
        [-2, 20],
      ],
      "#76618f",
    );
    line(
      g,
      [
        [-18, 16],
        [0, 20],
        [20, 15],
      ],
      "#c6ad79",
      2,
    );
    box(g, -9, -14, 18, 16, "#d4b299", 6);
    oval(g, -4, -9, 1.6, 2, "#283d4b");
    oval(g, 5, -9, 1.6, 2, "#283d4b");
    poly(
      g,
      [
        [-9, -7],
        [-4, 8],
        [0, 13],
        [9, -7],
        [1, -3],
      ],
      "#d0d3cc",
    );
    oval(g, 0, -18, 20, 6, "#292d47");
    metal(g, -13, -42, 26, 25, "#5f527d", "#292d47");
    box(g, -13, -23, 26, 5, "#af77a4", 1);
    oval(g, 0, -42, 13, 4, "#7a6894");
    poly(
      g,
      [
        [7, -29],
        [10, -33],
        [13, -29],
        [10, -26],
      ],
      "#e6cc8e",
    );
    g.save();
    g.rotate(angle);
    line(
      g,
      [
        [8, 8],
        [22 + lift, 5],
      ],
      "#54446b",
      8,
    );
    oval(g, 23 + lift, 4, 5, 4, "#e1c9ae");
    line(
      g,
      [
        [21 + lift, 3],
        [43 + lift, 3],
      ],
      "#252c44",
      4,
    );
    box(g, 40 + lift, 1, 7, 4, "#e7dfc6", 1);
    g.restore();
    if (l >= 3)
      for (let i = 0; i < 4; i++) {
        const a = time * 0.8 + (i * TAU) / 4;
        g.save();
        g.translate(Math.cos(a) * 29, -7 + Math.sin(a) * 16);
        g.rotate(a * 0.4);
        box(g, -3, -5, 6, 10, "#ded7bc", 1);
        g.fillStyle = ["#b66d72", "#544666", "#b66d72", "#544666"][i];
        g.font = "7px serif";
        g.textAlign = "center";
        g.fillText(["♥", "♠", "♦", "♣"][i], 0, 2);
        g.restore();
      }
    if (l >= 5) {
      line(
        g,
        [
          [-22, 5],
          [-28, -2],
          [-27, -11],
        ],
        "#c0a678",
        2,
      );
      oval(g, -27, -14, 5, 5, "#c4b0ed");
    }
    if (l >= 6)
      for (let i = 0; i < 5; i++) {
        const a = (i * TAU) / 5 - time * 0.3;
        oval(g, Math.cos(a) * 22, 20 + Math.sin(a) * 6, 1.6, 1.6, "#dbc2ff");
      }
  }
  function soldier(g, angle, aim, time, recoil, scale = 1) {
    g.save();
    g.scale(scale, scale);
    g.rotate(angle);
    const walk = Math.sin(time * 9) * 3;
    for (const side of [-1, 1]) {
      line(
        g,
        [
          [side * 5, 3],
          [side * 7, 12 + walk * side],
        ],
        "#46594c",
        5,
      );
      box(g, side * 7 - 3, 10 + walk * side, 7, 5, "#293a3b", 2);
    }
    box(g, -10, -10, 20, 22, "#657c64", 6);
    box(g, -7, -8, 14, 15, "#3d554a", 3);
    for (const x of [-5, 1]) box(g, x, -3, 5, 6, "#9b9c7e", 1);
    box(g, -11, -8, 5, 13, "#a2a18a", 2);
    oval(g, 0, -16, 9, 10, "#b59b7b");
    oval(g, 0, -20, 11, 7, "#7d8e74");
    box(g, -11, -20, 22, 5, "#52685b", 2);
    box(g, -6, -16, 12, 4, "#30464a", 2);
    g.save();
    g.rotate(aim - angle);
    line(
      g,
      [
        [-9, -5],
        [4, -8],
        [20, -8],
      ],
      "#657c64",
      5,
    );
    line(
      g,
      [
        [7, -8],
        [28 - recoil * 4, -8],
      ],
      "#243840",
      5,
    );
    line(
      g,
      [
        [15, -10],
        [27 - recoil * 4, -10],
      ],
      "#b7bbad",
      1,
    );
    box(g, 8, -5, 5, 8, "#4b5c56", 1);
    if (recoil > 0.3)
      poly(
        g,
        [
          [29, -11],
          [38, -8],
          [29, -5],
          [32, -8],
        ],
        "#ffdda0",
      );
    g.restore();
    g.restore();
  }
  function vehicle(g, type, angle, aim, time, recoil, scale = 1) {
    if (["trooper", "sentry"].includes(type)) {
      soldier(g, angle, aim, time, recoil, scale);
      return;
    }
    if (type === "jeep" || type === "buggy") {
      g.save();
      g.scale(scale, scale);
      g.rotate(angle);
      oval(g, 0, 4, 27, 15, "#172d3a55");
      for (const x of [-17, 16])
        for (const side of [-1, 1]) {
          box(g, x - 6, side * 14 - 4, 12, 8, "#25373b", 3);
          box(g, x - 3, side * 14 - 2, 6, 4, "#7c8d83", 1);
        }
      metal(g, -25, -12, 50, 24, "#9ca589", "#435d53");
      box(g, 5, -11, 17, 22, "#7d926f", 2);
      for (let i = 0; i < 4; i++)
        line(
          g,
          [
            [9 + i * 3, -8],
            [9 + i * 3, 8],
          ],
          "#50684f",
          1,
        );
      box(g, -20, -10, 23, 20, "#2a4145", 2);
      for (const side of [-1, 1]) {
        box(g, -17, side * 6 - 3, 10, 6, "#8b9e84", 2);
        line(
          g,
          [
            [-24, side * 10],
            [1, side * 10],
          ],
          "#b8c3a5",
          2,
        );
        oval(g, 24, side * 8, 2.5, 3, "#e7dfb2");
      }
      box(g, 0, -12, 4, 24, "#adc2b2", 1);
      box(g, 1, -10, 2, 20, "#799c9f", 1);
      line(
        g,
        [
          [-19, -12],
          [-19, 12],
        ],
        "#b5bfa2",
        2,
      );
      line(
        g,
        [
          [-23, -6],
          [-23, -21],
        ],
        "#a7bca6",
        1,
      );
      g.save();
      g.translate(-10, 0);
      g.rotate(aim - angle);
      box(g, -4, -5, 12, 10, "#5c7569", 2);
      line(
        g,
        [
          [5, 0],
          [23 - recoil * 3, 0],
        ],
        "#2a4149",
        3,
      );
      line(
        g,
        [
          [7, -1],
          [22 - recoil * 3, -1],
        ],
        "#c6ceb7",
        1,
      );
      g.restore();
      line(
        g,
        [
          [25, -9],
          [28, -9],
          [28, 9],
          [25, 9],
        ],
        "#b0ba9f",
        2,
      );
      g.restore();
      return;
    }
    g.save();
    g.scale(scale, scale);
    g.rotate(angle);
    const tank = type === "tank",
      apc = type === "apc",
      rocket = type === "rocket",
      w = tank ? 48 : apc ? 45 : 38,
      h = tank ? 34 : apc ? 31 : 27;
    oval(g, 1, 4, w * 0.65, h * 0.65, "#132d3955");
    for (const side of [-1, 1]) {
      box(g, -w / 2 - 3, side * (h / 2) - 5, w + 6, 10, "#23363a", 4);
      for (let i = 0; i < (tank ? 6 : apc ? 4 : 2); i++) {
        const x = -w * 0.4 + (i * w * 0.8) / ((tank ? 6 : apc ? 4 : 2) - 1);
        box(g, x - 3, side * (h / 2) - 4, 7, 8, "#526663", 2);
        line(
          g,
          [
            [x - 2, (side * h) / 2 - 2],
            [x + 2, (side * h) / 2 + 2],
          ],
          "#8d9a86",
          1,
        );
      }
    }
    metal(g, -w / 2, -h / 2, w, h, "#a2aa87", "#3a5550");
    poly(
      g,
      [
        [-w / 2, -h / 2],
        [w / 2 - 6, -h / 2],
        [w / 2, h / 2 - 5],
        [w / 2 - 5, h / 2],
        [-w / 2, h / 2],
      ],
      "#627b65",
    );
    for (const side of [-1, 1]) {
      line(
        g,
        [
          [-w / 2 + 3, side * (h / 2 - 3)],
          [w / 2 - 5, side * (h / 2 - 3)],
        ],
        "#b2b59a",
        1,
      );
      box(g, -w / 2 + 2, side * 8 - 2, 6, 4, "#d8d0a0", 1);
    }
    box(g, -14, -9, 12, 18, "#415c5c", 2);
    box(g, -12, -7, 8, 14, "#8bafb0", 1);
    box(g, -13, -7, 2, 14, "#c0d3c4", 1);
    if (tank) {
      for (const x of [-19, -10, 0, 10])
        line(
          g,
          [
            [x, -18],
            [x + 5, -18],
          ],
          "#c8c9a7",
          2,
        );
    } else {
      box(g, 5, -8, 11, 16, "#425950", 2);
      for (let i = 0; i < 3; i++)
        line(
          g,
          [
            [8 + i * 3, -6],
            [8 + i * 3, 6],
          ],
          "#a9b39a",
          1,
        );
    }
    g.save();
    g.rotate(aim - angle);
    if (rocket) {
      for (let i = -1; i <= 1; i++) {
        metal(g, -5, i * 6 - 2, 26, 5, "#c7c4a6", "#4d675d");
        box(g, 18, i * 6 - 2, 5, 5, "#283f47", 1);
      }
    } else {
      oval(g, 0, 0, tank ? 13 : 9, tank ? 11 : 8, "#304c4a");
      metal(g, -8, -7, tank ? 22 : 17, 14, "#a2ae91", "#4b695d");
      line(
        g,
        [
          [6, 0],
          [tank ? 37 : 28 - recoil * 3, 0],
        ],
        "#293f44",
        tank ? 6 : 4,
      );
      line(
        g,
        [
          [9, -1],
          [tank ? 36 : 28 - recoil * 3, -1],
        ],
        "#bfc8b0",
        1.5,
      );
      box(g, tank ? 34 : 26, -4, tank ? 8 : 5, 8, "#3b5052", 1);
    }
    g.restore();
    line(
      g,
      [
        [-18, -7],
        [-23, -20],
      ],
      "#7d9894",
      1,
    );
    oval(g, -23, -20, 1.5, 1.5, "#bdc8a8");
    g.restore();
  }
  function military(g, l, angle, time, state) {
    state ||= {};
    oval(g, 0, 24, 37, 10, "#122d3b55");
    metal(g, -34, 7, 68, 24, "#929b82", "#3d5650");
    poly(
      g,
      [
        [-34, -20],
        [-18, -33],
        [24, -33],
        [35, -19],
      ],
      "#a5ae91",
    );
    box(g, -33, -19, 66, 29, "#667d6a", 3);
    box(g, -23, -15, 41, 29, "#223b42", 3);
    for (let i = 0; i < 6; i++)
      line(
        g,
        [
          [-20 + i * 6, -13],
          [-20 + i * 6, 11],
        ],
        "#496158",
        1,
      );
    box(g, -23, 11, 41, 4, "#b4b59b", 1);
    for (const x of [-31, 30]) {
      box(g, x, -16, 4, 31, "#b4b79c", 1);
      for (let y = -12; y < 14; y += 8)
        line(
          g,
          [
            [x, y],
            [x + 4, y + 4],
          ],
          "#756440",
          2,
        );
    }
    for (let i = 0; i < 5; i++)
      line(
        g,
        [
          [-25 + i * 11, 19],
          [-18 + i * 11, 26],
        ],
        "#d1c28b",
        2,
      );
    vehicle(g, l >= 6 ? "tank" : l >= 4 ? "apc" : "jeep", 0, 0, time, 0, 0.48);
    if (l >= 3) {
      box(g, 24, -33, 17, 28, "#526e66", 2);
      box(g, 27, -29, 10, 8, "#b1c6b6", 1);
      line(
        g,
        [
          [32, -33],
          [32, -56],
        ],
        "#aebbaa",
        2,
      );
      line(
        g,
        [
          [24, -48],
          [39, -48],
        ],
        "#bbc6ad",
        1,
      );
      oval(g, 32, -54, 3, 3, "#8cd3b0");
    }
    if (l >= 5) {
      box(g, -42, -9, 10, 28, "#5b7565", 2);
      for (let i = 0; i < 3; i++) box(g, -40, -6 + i * 7, 6, 4, "#b6b196", 1);
    }
    if (l >= 6) {
      g.save();
      g.translate(-16, -34);
      g.rotate(Math.sin(time * 0.4) * 0.3);
      g.strokeStyle = "#a4c5b8";
      g.lineWidth = 2;
      g.beginPath();
      g.arc(0, 0, 12, 0, Math.PI);
      g.stroke();
      line(
        g,
        [
          [-12, 0],
          [0, 7],
          [12, 0],
        ],
        "#b5c3a9",
        2,
      );
      g.restore();
    }
  }
  function oddTower(g, d, l, angle, time, state) {
    state ||= {};
    oval(g, 0, 25, 31, 8, "#142c3955");
    if (d.id === "domino-depot") {
      metal(g, -28, 12, 56, 17, "#929d92", "#49605f");
      for (let i = 0; i < Math.min(6, l + 2); i++) {
        const x = -24 + i * 9;
        box(
          g,
          x,
          -17 - (i % 2) * 6,
          8,
          34 + (i % 2) * 6,
          i % 2 ? "#434e53" : "#d9d9c3",
          2,
        );
        line(
          g,
          [
            [x + 1, 0],
            [x + 7, 0],
          ],
          i % 2 ? "#bac2b0" : "#687a75",
          1,
        );
        for (const y of [-9, 8])
          oval(g, x + 4, y, 1.4, 1.4, i % 2 ? "#e4dfbf" : "#4c5d5d");
      }
      line(
        g,
        [
          [-25, 24],
          [25, 24],
        ],
        "#c6b381",
        3,
      );
      if (l >= 5) {
        box(g, -33, -4, 6, 24, "#a9b5a2", 2);
        box(g, 28, -4, 6, 24, "#a9b5a2", 2);
      }
    } else {
      metal(g, -31, 14, 62, 16, "#a4b1a6", "#354f57");
      for (const x of [-26, 26]) {
        metal(g, x - 5, -38, 10, 54, "#aebdb1", "#3b565d");
        line(
          g,
          [
            [x - 1, -34],
            [x - 1, 10],
          ],
          "#d1dcc5",
          2,
        );
      }
      metal(g, -33, -42, 66, 13, "#c4c7ae", "#526e6e");
      box(g, -20, -25, 40, 12, "#344e58", 3);
      const f = Math.sin(time * 0.7) * 2;
      metal(g, -8, -30, 16, 23 + f, "#9ac3bc", "#34565f");
      box(g, -20, -11 + f, 40, 9, "#627e80", 2);
      for (let i = 0; i < 4; i++)
        line(
          g,
          [
            [-17 + i * 10, -10 + f],
            [-12 + i * 10, -4 + f],
          ],
          "#d3bd7e",
          2,
        );
      oval(g, 0, 10, 19, 5, "#273f4a");
      oval(g, 0, 9, 14, 3, "#95d3cd");
      if (l >= 4)
        for (const x of [-34, 34]) {
          box(g, x - 3, -20, 6, 26, "#405f65", 2);
          oval(g, x, -17, 2, 3, "#a7e0cf");
        }
    }
  }
  function mushroom(g, x, y, size, variant = 0) {
    g.save();
    g.translate(x, y);
    g.scale(size, size);
    line(
      g,
      [
        [0, 15],
        [-2, -5],
      ],
      "#8eaaa3",
      6,
    );
    const c = variant % 2 ? "#9b86b5" : "#6fa6a1";
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(-21, -5);
    g.bezierCurveTo(-18, -33, 18, -33, 22, -5);
    g.quadraticCurveTo(0, 4, -21, -5);
    g.fill();
    oval(g, 0, -4, 21, 5, "#9fe2d0");
    for (let i = -2; i <= 2; i++)
      line(
        g,
        [
          [i * 8, -4],
          [i * 4, 0],
        ],
        "#507879",
        1,
      );
    for (let i = 0; i < 5; i++)
      oval(
        g,
        Math.cos(i * 2) * 12,
        -12 + Math.sin(i * 2) * 6,
        2.2,
        1.8,
        "#dbdbbc",
      );
    g.restore();
  }
  function floorTheme(g, m) {
    if(["sky","tidal","volcanic"].includes(m.theme)){root.GridFrontierArt.floor(g,m);return;}
    if (!["fungal", "ruins"].includes(m.theme)) return;
    const fungal = m.theme === "fungal";
    const bg = g.createLinearGradient(0, 0, m.w, m.h);
    bg.addColorStop(0, fungal ? "#263844" : "#3f5050");
    bg.addColorStop(1, fungal ? "#1d2b35" : "#283d40");
    g.fillStyle = bg;
    g.fillRect(0, 0, m.w, m.h);
    for (let i = 0; i < 500; i++) {
      const x = (i * 193 + (m.seed || 0)) % m.w,
        y = (i * 317 + (m.seed || 0) * 3) % m.h;
      oval(
        g,
        x,
        y,
        8 + (i % 19),
        3 + (i % 6),
        fungal ? "#7593880b" : "#c0ba9410",
      );
    }
    for (const p of m.paths) {
      for (const [w, c] of [
        [51, fungal ? "#112936" : "#1b3138"],
        [39, fungal ? "#52626b" : "#89927e"],
        [30, fungal ? "#647078" : "#a6aa91"],
      ])
        line(
          g,
          p.cells.map((q) => [(q.c + 0.5) * 48, (q.r + 0.5) * 48]),
          c,
          w,
        );
      g.setLineDash(fungal ? [2, 20] : [10, 14]);
      line(
        g,
        p.cells.map((q) => [(q.c + 0.5) * 48, (q.r + 0.5) * 48]),
        fungal ? "#aac7b445" : "#d9cda76b",
        1,
      );
      g.setLineDash([]);
    }
    for (let i = 0; i < 40; i++) {
      const x = (i * 193 + 23) % m.w,
        y = (i * 237 + 49) % m.h;
      if (m.roads.has(Math.floor(x / 48) + "," + Math.floor(y / 48))) continue;
      if (fungal) {
        for (let j = 0; j < 3; j++)
          line(
            g,
            [
              [x, y],
              [x + 12 + j * 8, y + 12],
              [x + 25 + j * 7, y + 23],
            ],
            "#79b9a51b",
            2,
          );
      } else {
        box(g, x, y, 18 + (i % 16), 9, "#5d736d", 1);
        line(
          g,
          [
            [x + 3, y + 2],
            [x + 14, y + 2],
          ],
          "#9ca88a",
          1,
        );
      }
    }
    g.strokeStyle = fungal ? "#639d9859" : "#bac09c66";
    g.lineWidth = 4;
    g.strokeRect(2, 2, m.w - 4, m.h - 4);
  }
  function dressing(g, e, heading, time, low) {
    const theme = e.look?.environment;
    if (!theme) return;
    g.save();
    g.rotate(heading);
    const boss = e.kind === "boss",
      size = boss ? 1.5 : 1,
      air = e.air;
    g.scale(size, size);
    if (theme === "fungal") {
      if (boss) {
        for (let i = 0; i < 5; i++)
          line(
            g,
            [
              [-28 + i * 13, 10],
              [-35 + i * 16, 24 + Math.sin(time + i) * 5],
            ],
            "#8caa9277",
            4,
          );
        mushroom(g, 0, -19, 0.95, e.bossType);
        for (const x of [-23, 23]) mushroom(g, x, 1, 0.5, 1);
      } else {
        mushroom(g, -4, -7, air ? 0.38 : 0.48, e.look.variant);
        for (const x of [-12, 12]) oval(g, x, 5, 3, 2, "#a0d9b3");
      }
    } else if (theme === "ruins") {
      for (const x of [-13, 13]) {
        poly(
          g,
          [
            [x - 5, -11],
            [x + 5, -13],
            [x + 7, 10],
            [x - 4, 13],
          ],
          "#a69e79",
        );
        line(
          g,
          [
            [x, -7],
            [x + 3, -1],
            [x - 1, 7],
          ],
          "#e1d6a0",
          1,
        );
      }
      if (boss) {
        for (let i = 0; i < 4; i++) {
          const a = (i * TAU) / 4 + time * 0.1;
          box(
            g,
            Math.cos(a) * 34 - 4,
            Math.sin(a) * 27 - 5,
            8,
            10,
            "#d1bf8c",
            1,
          );
        }
      }
    } else if (theme === "snow") {
      for (const x of [-12, 11])
        poly(
          g,
          [
            [x - 5, -9],
            [x + 1, -20],
            [x + 6, -7],
          ],
          "#c8e9e1",
        );
    } else if (theme === "grass") {
      for (const x of [-12, 12]) {
        oval(g, x, -6, 5, 3, "#789d69");
        line(
          g,
          [
            [x, 0],
            [x + 3, -8],
          ],
          "#a6b98b",
          1,
        );
      }
    } else if (theme === "quarry") {
      for (const x of [-13, 13])
        poly(
          g,
          [
            [x - 5, -8],
            [x, -17],
            [x + 5, -8],
            [x, 1],
          ],
          "#bdaa83",
        );
    }
    g.restore();
  }
  function futureBall(g, b, t, time, low) {
    const pending = b.fortuneAt > time,
      f = pending ? clamp((time - (b.rollStart ?? b.born)) / 3, 0, 1) : 1,
      r = pending ? 39 + Math.sin(f * Math.PI) * 6 : 25;
    g.save();
    g.translate(b.x, b.y);
    const shine = g.createRadialGradient(-r * 0.35, -r * 0.4, 2, 0, 0, r);
    shine.addColorStop(0, "#555968");
    shine.addColorStop(0.35, "#1d2633");
    shine.addColorStop(1, "#070f1a");
    oval(g, 0, 0, r, r, shine);
    g.save();
    g.rotate((b.x + b.y) * 0.025 + time * 0.35);
    g.strokeStyle = "#c9b67c";
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(0, 0, r * 0.92, r * 0.53, Math.PI / 3, 0, TAU);
    g.stroke();
    oval(g, r * 0.52, -r * 0.5, 9, 9, "#e4e0ca");
    g.fillStyle = "#1c2b37";
    g.font = "bold 12px serif";
    g.textAlign = "center";
    g.fillText("8", r * 0.52, -r * 0.5 + 4);
    g.restore();
    if (pending) {
      g.save();
      g.beginPath();
      g.arc(0, 0, r * 0.74, 0, TAU);
      g.clip();
      g.globalAlpha = 0.9;
      g.fillStyle = b.fortuneTheme === "fungal" ? "#253744" : "#385152";
      g.fillRect(-r, -r, r * 2, r * 2);
      for (let i = 0; i < 12; i++)
        oval(
          g,
          Math.sin(i * 13) * r * 0.7,
          Math.cos(i * 7) * r * 0.7,
          1,
          1,
          "#e8e0b26b",
        );
      if (b.fortuneType === "upgrade") {
        root.GridArt.icon(
          g,
          0,
          3,
          b.fortuneKind,
          18,
          b.fortuneLevel,
          -Math.PI / 2,
          time,
          0,
          {},
        );
        for (let i = 0; i < 3; i++)
          poly(
            g,
            [
              [-6 + i * 7, 23],
              [-3 + i * 7, 17],
              [i * 7, 23],
            ],
            "#e3cc89",
          );
      } else if (b.fortuneType === "death") {
        root.GridEnemyArt.body(
          g,
          {
            kind: b.fortuneKind,
            progress: 0,
            look: { scale: 0.8, accent: "#ddc185" },
          },
          root.GridDefense.ENEMIES[b.fortuneKind],
          0,
          0,
          time,
          true,
        );
        line(
          g,
          [
            [-17, -17],
            [16, 17],
          ],
          "#efbe99",
          2,
        );
        for (let i = 0; i < 8; i++)
          oval(
            g,
            Math.cos(i * 2) * f * 26,
            Math.sin(i * 2) * f * 25,
            1.5,
            1.5,
            "#f1d2aa",
          );
      } else {
        if (b.fortuneTheme === "fungal") mushroom(g, 0, 3, 0.9, 1);
        else if (b.fortuneTheme === "ruins") {
          for (const x of [-13, 13])
            metal(g, x - 5, -20, 10, 41, "#c7b589", "#5b736b");
          box(g, -22, -22, 44, 9, "#b5a67f");
        } else if (b.fortuneTheme === "snow") {
          for (let i = 0; i < 5; i++)
            poly(
              g,
              [
                [-26 + i * 10, 23],
                [-17 + i * 10, -15],
                [i * 10 - 7, 23],
              ],
              "#bed9d3",
            );
        } else {
          line(
            g,
            [
              [-24, 14],
              [24, -4],
            ],
            "#c3bb8f",
            16,
          );
          for (const x of [-20, 15])
            oval(
              g,
              x,
              -12,
              8,
              12,
              b.fortuneTheme === "grass" ? "#7e9b77" : "#a39b85",
            );
        }
      }
      g.restore();
      g.strokeStyle = "#e3ce8a";
      g.lineWidth = 2.3;
      g.beginPath();
      g.arc(0, 0, r * 0.79, -Math.PI / 2, -Math.PI / 2 + TAU * f);
      g.stroke();
      g.fillStyle = "#f0e3b8";
      g.font = "bold 9px monospace";
      g.textAlign = "center";
      g.fillText("+" + Math.ceil(b.fortuneAt - time) + "s", 0, r + 12);
    }
    g.restore();
  }
  function draw(g, game, low) {
    for (const t of game.towers) {
      for (const q of t.oddworkCasts || []) {
        g.save();
        if (q.type === "domino") {
          q.cells.forEach((p, i) => {
            const f = q.triggeredAt
              ? clamp((game.time - q.triggeredAt - i * 0.15) / 0.22, 0, 1)
              : 0;
            g.save();
            g.translate(p.x, p.y);
            g.rotate(p.angle + Math.PI / 2);
            const h = 34 * (1 - f) + 8 * f;
            g.translate(0, -(1 - f) * 10);
            box(g, -10, -h / 2, 20, h, i % 2 ? "#435459" : "#dfdfc4", 2);
            line(
              g,
              [
                [-8, 0],
                [8, 0],
              ],
              i % 2 ? "#c4ccbb" : "#6f7f79",
              1,
            );
            for (const y of [-7, 7])
              for (const x of [-4, 4])
                oval(
                  g,
                  x,
                  y * (1 - f),
                  1.6,
                  1.6,
                  i % 2 ? "#dedcbf" : "#475a5b",
                );
            if (f > 0 && f < 1) {
              g.strokeStyle = "#e5d4a180";
              g.lineWidth = 2;
              g.beginPath();
              g.ellipse(0, 12, 22 * f, 8 * f, 0, 0, TAU);
              g.stroke();
            }
            g.restore();
          });
        } else {
          const f = clamp((game.time - q.start) / (q.at - q.start), 0, 1);
          for (const v of q.victims) {
            const e = game.enemies.find((e) => e.id === v.id),
              x = e?.x ?? v.x,
              y = e?.y ?? v.y;
            g.strokeStyle = game.time < q.at ? "#9ed9cf99" : "#f0e9bd";
            g.lineWidth = game.time < q.at ? 1.5 : 3;
            g.beginPath();
            g.ellipse(
              x,
              y + 8,
              28 + (game.time > q.at ? (game.time - q.at) * 75 : 0),
              11,
              0,
              0,
              TAU,
            );
            g.stroke();
            if (game.time < q.at)
              for (const side of [-1, 1])
                line(
                  g,
                  [
                    [x + side * 20, y],
                    [x + side * 13, y - 35 * f],
                  ],
                  "#9dd9cd66",
                  1.5,
                );
          }
        }
        g.restore();
      }
      if (t.kind === "paint-mixer" && t.level >= 6) {
        const c = ["#e59386", "#8ebeda", "#e3d28b"][t.chosenPaint ?? 0];
        g.save();
        g.strokeStyle = c;
        g.lineWidth = 2;
        g.beginPath();
        g.arc(
          t.x,
          t.y,
          28,
          -Math.PI / 2,
          -Math.PI / 2 +
            TAU * clamp(1 - ((t.paintChooseNext ?? 0) - game.time) / 8, 0, 1),
        );
        g.stroke();
        oval(g, t.x, t.y - 31, 5, 5, c);
        g.restore();
      }
      for (const q of t.fortunes || [])
        if (q.done) {
          const f = clamp((game.time - q.at) / 1.5, 0, 1);
          g.save();
          g.globalAlpha = 1 - f;
          g.strokeStyle = "#f3d893";
          g.lineWidth = 3 * (1 - f);
          g.beginPath();
          g.arc(q.tx, q.ty, 18 + f * 80, 0, TAU);
          g.stroke();
          for (let i = 0; i < 12; i++) {
            const a = (i * TAU) / 12;
            oval(
              g,
              q.tx + Math.cos(a) * f * 70,
              q.ty + Math.sin(a) * f * 50,
              3,
              5,
              "#ead18b",
            );
          }
          g.restore();
        }
    }
  }
  root.GridReworkArt = {
    magician,
    military,
    vehicle,
    oddTower,
    mushroom,
    floorTheme,
    dressing,
    futureBall,
    draw,
  };
})(globalThis);
