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
  function oval(g, x, y, rx, ry, c) {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), 0, 0, TAU);
    g.fill();
  }
  function turtle(g, level, angle, time, rolling = false, snap = 0) {
    g.save();
    g.rotate(rolling ? time * 17 : angle);
    oval(g, 0, 7, 32, 20, "#142d3655");
    if (!rolling) {
      for (const x of [-18, 17])
        for (const side of [-1, 1]) {
          const wiggle = Math.sin(time * 2 + x) * 1.3;
          oval(g, x, side * (17 + wiggle), 10, 6, "#658260");
          line(
            g,
            [
              [x + 2, side * 21],
              [x + 6, side * 23],
            ],
            "#c3ba8a",
            1.4,
          );
        }
      line(
        g,
        [
          [-27, 0],
          [-35, 3],
        ],
        "#77996c",
        5,
      );
      const neck = 6 + snap * 18;
      box(g, 19, -8, neck, 16, "#8ea679", 5);
      oval(g, 25 + neck, 0, 13, 11, "#9bb280");
      for (const side of [-1, 1]) {
        oval(g, 30 + neck, side * 6, 3, 3, "#e6d597");
        oval(g, 32 + neck, side * 6, 1.2, 1.8, "#233c39");
      }
      line(
        g,
        [
          [31 + neck, -4],
          [37 + neck, 0],
          [31 + neck, 4],
        ],
        "#42574b",
        1.5,
      );
    }
    const shell = g.createLinearGradient(-20, -22, 22, 23);
    shell.addColorStop(0, level >= 4 ? "#b3b9a0" : "#b1bb83");
    shell.addColorStop(0.4, "#769273");
    shell.addColorStop(1, "#354f4f");
    oval(g, 0, 0, 30, 24, shell);
    oval(g, 0, 1, 26, 20, "#526f60");
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 6,
        x = Math.cos(a) * 15,
        y = Math.sin(a) * 12;
      g.fillStyle = i % 2 ? "#839b74" : "#a0ad81";
      g.beginPath();
      for (let j = 0; j < 6; j++) {
        const b = (j * TAU) / 6;
        j
          ? g.lineTo(x + Math.cos(b) * 9, y + Math.sin(b) * 8)
          : g.moveTo(x + Math.cos(b) * 9, y + Math.sin(b) * 8);
      }
      g.closePath();
      g.fill();
    }
    oval(g, 0, 0, 10, 9, level >= 5 ? "#dfc88b" : "#b1bd8c");
    line(
      g,
      [
        [-4, -4],
        [3, -6],
        [6, 1],
      ],
      "#e3d4a4",
      1.5,
    );
    if (level >= 2)
      for (const side of [-1, 1])
        line(
          g,
          [
            [-23, side * 11],
            [-8, side * 18],
            [12, side * 16],
            [24, side * 6],
          ],
          level >= 4 ? "#c3c8b1" : "#344e4d",
          3,
        );
    if (level >= 6) {
      line(
        g,
        [
          [-2, -22],
          [-2, 22],
        ],
        "#d5bf8b",
        4,
      );
      oval(g, 0, 0, 6, 6, "#f0d9a0");
    }
    g.restore();
  }
  function tower(g, d, level, angle, time, state = {}) {
    state ||= {};
    g.save();
    if (d.id === "shellback") {
      if (!state.shellRoll || !state.curioWorld) {
        const age = time - (state.shellSnaps?.at(-1)?.start ?? -10),
          snap = age >= 0 && age < 0.45 ? Math.sin((age / 0.45) * Math.PI) : 0;
        turtle(g, level, angle, time, false, snap);
      }
    } else if (d.id === "pressure-chef") {
      oval(g, 0, 23, 31, 8, "#142d3655");
      for (const x of [-21, 21]) box(g, x - 4, 15, 8, 14, "#4e5b58", 2);
      const copper = g.createLinearGradient(-25, -20, 25, 24);
      copper.addColorStop(0, "#8d654e");
      copper.addColorStop(0.4, "#e0b68a");
      copper.addColorStop(0.7, "#ab7b58");
      copper.addColorStop(1, "#5b554b");
      box(g, -27, -17, 54, 39, copper, 12);
      oval(g, 0, -17, 27, 10, "#d6b18c");
      oval(g, 0, -20, 24, 9, "#ead2a7");
      box(g, -6, -34, 12, 12, "#3c5053", 3);
      box(g, -9, -37, 18, 5, "#b5c3b4", 2);
      for (const side of [-1, 1])
        box(g, side * 30 - 5, -4, 10, 11, "#344a50", 3);
      oval(g, 0, -5, 11, 11, "#4a5e5b");
      oval(g, 0, -5, 8, 8, "#eddfb8");
      const needle =
        time * 1.6 + (time - (state.workshopShotAt ?? -10) < 0.6 ? 1.2 : 0);
      line(
        g,
        [
          [0, -5],
          [Math.cos(needle) * 6, -5 + Math.sin(needle) * 6],
        ],
        "#b25947",
        1.6,
      );
      for (let i = 0; i < 4; i++) {
        const f = (time * 0.5 + i * 0.24) % 1;
        oval(
          g,
          Math.sin(time * 1.5 + i) * 8,
          -39 - f * 25,
          3 + f * 6,
          4 + f * 5,
          "#dce6d0" +
            Math.round((1 - f) * 90)
              .toString(16)
              .padStart(2, "0"),
        );
      }
      if (level >= 3) {
        box(g, 20, -31, 8, 18, "#c1b386", 2);
        oval(g, 24, -32, 7, 5, "#3c555b");
      }
      if (level >= 5)
        for (const side of [-1, 1])
          line(
            g,
            [
              [side * 23, -8],
              [side * 35, -19],
              [side * 35, -30],
            ],
            "#c4cbbc",
            4,
          );
      if (level >= 6) {
        line(
          g,
          [
            [-22, 16],
            [22, 16],
          ],
          "#e8cb8c",
          4,
        );
        box(g, -22, 18, 44, 5, "#526c62", 2);
      }
    } else {
      oval(g, 0, 27, 34, 9, "#142d3655");
      box(g, -29, 7, 58, 21, "#6c6e61", 3);
      box(g, -24, -25, 48, 40, "#8c9680", 4);
      box(g, -20, -19, 40, 21, "#2c4b56", 2);
      for (const x of [-13, 1, 14])
        line(
          g,
          [
            [x, -17],
            [x, -1],
          ],
          "#bdc4a0",
          1,
        );
      g.fillStyle = "#c9b48a";
      g.beginPath();
      g.moveTo(-30, -25);
      g.lineTo(0, -38);
      g.lineTo(30, -25);
      g.closePath();
      g.fill();
      box(g, -8, 2, 16, 20, "#405a5b", 2);
      oval(g, 4, 12, 1.5, 1.5, "#dfc57f");
      const warning = (state.railCasts || []).some((q) => time < q.runAt),
        lit = Math.floor(time * 7) % 2 === 0;
      for (const x of [-32, 32]) {
        line(
          g,
          [
            [x, 18],
            [x, -10],
          ],
          "#c0b58e",
          3,
        );
        box(g, x - 6, -16, 12, 17, "#2d454a", 3);
        oval(g, x, -11, 3, 3, warning && lit ? "#ff7b65" : "#9b675a");
        oval(g, x, -4, 3, 3, warning && !lit ? "#ffcf83" : "#ad9568");
      }
      if (level >= 3) {
        line(
          g,
          [
            [-21, -32],
            [-21, -52],
          ],
          "#b0b9a4",
          2,
        );
        line(
          g,
          [
            [-26, -45],
            [-16, -45],
          ],
          "#d3c394",
          2,
        );
      }
      if (level >= 5) box(g, -29, 23, 58, 5, "#d4bd83", 2);
    }
    g.restore();
  }
  function train(g, x, y, a, level, time) {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    for (let i = 0; i < Math.min(5, 1 + level); i++) {
      const xx = -35 - i * 25;
      box(g, xx - 10, -10, 22, 20, i % 2 ? "#78867a" : "#a29578", 3);
      for (const side of [-1, 1])
        box(g, xx - 8, side * 11 - 2, 17, 4, "#213942", 2);
      line(
        g,
        [
          [xx - 7, -7],
          [xx + 7, -7],
        ],
        "#cbd1b2",
        1.3,
      );
    }
    for (const side of [-1, 1]) box(g, -24, side * 13 - 3, 45, 6, "#20353e", 3);
    box(g, -27, -12, 48, 24, "#54747c", 5);
    box(g, -25, -10, 15, 20, "#b8b89c", 2);
    box(g, -21, -7, 6, 14, "#284956", 1);
    oval(g, 13, 0, 17, 11, "#768b81");
    box(g, 16, -11, 5, 22, "#d4bb85", 2);
    g.fillStyle = "#d6c18a";
    g.beginPath();
    g.moveTo(26, -11);
    g.lineTo(36, 0);
    g.lineTo(26, 11);
    g.closePath();
    g.fill();
    oval(g, 27, 0, 3, 4, "#fff0bd");
    for (let i = 0; i < 3; i++) {
      const f = (time * 1.7 + i * 0.3) % 1;
      oval(
        g,
        -5 - f * 28,
        Math.sin(i * 4 + time) * 7,
        5 + f * 8,
        4 + f * 6,
        "#cbd6c2" +
          Math.round((1 - f) * 75)
            .toString(16)
            .padStart(2, "0"),
      );
    }
    g.restore();
  }
  function draw(g, game, low) {
    const time = game.time;
    for (const t of game.towers) {
      if (!root.GridWorkshop.ids.includes(t.kind)) continue;
      g.save();
      if (t.mimic) g.filter = "grayscale(1) brightness(1.4)";
      if (t.shellRoll) {
        const q = t.shellRoll,
          p = root.GridWorkshop.rollPose(t, q, time);
        for (let i = 0; i < (low ? 3 : 6); i++)
          oval(
            g,
            p.x - Math.cos(p.angle) * i * 9,
            p.y - Math.sin(p.angle) * i * 9 + 8,
            5 + i,
            3,
            "#b8b39422",
          );
        g.save();
        g.translate(p.x, p.y);
        turtle(g, t.level, p.angle, time, true);
        g.restore();
      }
      for (const q of t.shellSnaps || [])
        if (time - q.at >= 0 && time - q.at < 0.2) {
          const f = (time - q.at) / 0.2;
          line(
            g,
            [
              [q.x - 12 - f * 5, q.y - 9],
              [q.x + 9 + f * 5, q.y + 8],
            ],
            "#e4d7a3",
            3 * (1 - f),
          );
        }
      for (const q of t.dumplings || []) {
        const f = clamp((time - q.start) / (q.landAt - q.start), 0, 1),
          x = q.fromX + (q.x - q.fromX) * f,
          y = q.fromY + (q.y - q.fromY) * f - Math.sin(f * Math.PI) * 65,
          r = q.big ? 13 : 8;
        oval(g, x, y, r + 2, r * 0.8, "#775343");
        oval(g, x, y - 2, r, r * 0.7, "#edd4a5");
        for (let i = -1; i <= 1; i++)
          line(
            g,
            [
              [x + i * 3 - 2, y - 7],
              [x + i * 3, y - 2],
              [x + i * 3 + 2, y - 6],
            ],
            "#ba946c",
            1,
          );
        if (f === 1) {
          const fuse = clamp((time - q.landAt) / (q.burstAt - q.landAt), 0, 1);
          g.strokeStyle = "#eeaa73";
          g.lineWidth = 2;
          g.beginPath();
          g.arc(x, y, r + 5, -Math.PI / 2, -Math.PI / 2 + fuse * TAU);
          g.stroke();
        }
      }
      for (const q of t.chefBursts || []) {
        const f = clamp((time - q.start) / 0.6, 0, 1);
        g.save();
        g.globalAlpha = 1 - f;
        oval(g, q.x, q.y, q.r * f, q.r * f, "#e8b47c22");
        for (let i = 0; i < (low ? 5 : 10); i++) {
          const a = (i * TAU) / 10,
            r = q.r * f;
          oval(
            g,
            q.x + Math.cos(a) * r * 0.7,
            q.y + Math.sin(a) * r * 0.7,
            6 + f * 12,
            5 + f * 9,
            "#e9dbb4aa",
          );
        }
        g.strokeStyle = "#ebbd80";
        g.lineWidth = 3 * (1 - f) + 1;
        g.beginPath();
        g.arc(q.x, q.y, q.r * f, 0, TAU);
        g.stroke();
        g.restore();
      }
      for (const q of t.railCasts || []) {
        g.save();
        const age = time - q.start,
          fade = Math.min(1, (q.until - time) / 0.35);
        g.globalAlpha = fade;
        const dx = Math.cos(q.angle),
          dy = Math.sin(q.angle),
          nx = -dy,
          ny = dx;
        for (const side of [-1, 1])
          line(
            g,
            [
              [
                q.x - dx * q.half + nx * side * 13,
                q.y - dy * q.half + ny * side * 13,
              ],
              [
                q.x + dx * q.half + nx * side * 13,
                q.y + dy * q.half + ny * side * 13,
              ],
            ],
            "#bfc4b0",
            2,
          );
        for (let d = -q.half; d < q.half; d += 19)
          line(
            g,
            [
              [q.x + dx * d - nx * 19, q.y + dy * d - ny * 19],
              [q.x + dx * d + nx * 19, q.y + dy * d + ny * 19],
            ],
            "#7e7964",
            3,
          );
        if (time < q.runAt) {
          g.strokeStyle = Math.floor(time * 8) % 2 ? "#ffc787" : "#f37a66";
          g.lineWidth = 4;
          g.beginPath();
          g.arc(q.x, q.y, 27, 0, TAU);
          g.stroke();
        }
        g.beginPath();
        g.arc(t.x, t.y, game.stats(t).range + 70, 0, TAU);
        g.clip();
        for (let i = 0; i < (q.express ? 2 : 1); i++)
          if (time >= q.runAt + i * 0.65 && time < q.runAt + i * 0.65 + 1.6) {
            const p = root.GridWorkshop.trainPose(q, time, i);
            train(g, p.x, p.y, q.angle, t.level, time);
          }
        g.restore();
      }
      g.restore();
    }
  }
  root.GridWorkshopArt = { tower, draw, turtle };
})(globalThis);
