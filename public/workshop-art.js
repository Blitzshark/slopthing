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
  function tower(g, d, level, angle, time, state = {}) {
    state ||= {};
    g.save();
    if (d.id === "pressure-chef") {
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
    for (const q of [...game.railTunnels, ...game.railOrders]) {
      const x = q.x ?? (q.c + 0.5) * 48,
        y = q.y ?? (q.r + 0.5) * 48,
        ghost = q.x === undefined;
      g.save();
      g.translate(x, y);
      g.rotate((q.direction * Math.PI) / 2);
      g.globalAlpha = ghost ? 0.7 : 1;
      box(g, -21, -26, 42, 52, "#7b8076", 5);
      box(g, -15, -20, 30, 40, "#253b44", 8);
      box(g, -16, -21, 7, 42, "#b2ad92", 2);
      for (const side of [-1, 1])
        line(
          g,
          [
            [3, side * 12],
            [70, side * 12],
          ],
          "#c0bea4",
          2,
        );
      if (ghost) {
        line(
          g,
          [
            [25, 0],
            [85, 0],
            [72, -10],
            [85, 0],
            [72, 10],
          ],
          "#f5d287",
          4,
        );
        g.rotate((-q.direction * Math.PI) / 2);
        g.fillStyle = "#fff0c3";
        g.font = "bold 12px sans-serif";
        g.textAlign = "center";
        g.fillText(
          "P" + (q.owner + 1) + " · ROTATE Q / RCTRL · CONFIRM E / ENTER",
          0,
          -40,
        );
      }
      g.restore();
    }
    for (const q of game.railTrains) {
      const t = game.towers.find((t) => t.id === q.sourceId);
      if (t) train(g, q.x, q.y, q.angle, t.level, time);
    }
    for (const t of game.towers) {
      if (!root.GridWorkshop.ids.includes(t.kind)) continue;
      g.save();
      if (t.mimic) g.filter = "grayscale(1) brightness(1.4)";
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
        for (let i = 0; i < (q.junction ? 3 : q.express ? 2 : 1); i++)
          if (
            time >= q.runAt + i * (q.stagger ?? 0.65) &&
            time <
              q.runAt + i * (q.stagger ?? 0.65) + (q.duration ?? 1.35) + 0.2
          ) {
            const p = root.GridWorkshop.trainPose(q, time, i);
            train(g, p.x, p.y, p.angle, t.level, time);
          }
        g.restore();
      }
      g.restore();
    }
  }
  root.GridWorkshopArt = { tower, draw };
})(globalThis);
