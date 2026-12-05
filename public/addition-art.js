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
    p.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q)));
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
    p.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q)));
    g.closePath();
    g.fill();
  }
  function tower(g, d, l, angle, time, state) {
    state ||= {};
    g.save();
    oval(g, 0, 24, 31, 8, "#132d3a55");
    const age = time - (state.additionShotAt ?? -10),
      recoil = age >= 0 && age < 0.3 ? Math.sin((age / 0.3) * Math.PI) * 5 : 0;
    if (d.id === "harpoon-winch") {
      box(g, -29, 10, 58, 19, "#687d78", 4);
      for (const x of [-23, 23]) {
        box(g, x - 5, -12, 10, 31, "#a6b49f", 2);
        oval(g, x, -9, 6, 7, "#4b6567");
      }
      box(g, -21, -5, 42, 17, "#3d5b60", 4);
      for (let i = 0; i < 7; i++)
        line(
          g,
          [
            [-18 + i * 6, -4],
            [-18 + i * 6, 11],
          ],
          "#b8b699",
          2,
        );
      g.save();
      g.rotate(angle);
      box(g, -9, -8, 35 - recoil, 16, "#7e9690", 4);
      box(g, 8, -5, 32 - recoil, 10, "#c6cbb1", 2);
      line(
        g,
        [
          [13, -1],
          [49 - recoil, -1],
        ],
        "#4e6469",
        3,
      );
      poly(
        g,
        [
          [47 - recoil, -8],
          [59 - recoil, -1],
          [47 - recoil, 6],
          [50 - recoil, -1],
        ],
        "#dfe2c8",
      );
      for (const side of [-1, 1])
        line(
          g,
          [
            [30 - recoil, side * 5],
            [39 - recoil, side * 12],
            [45 - recoil, side * 4],
          ],
          "#b8c0a4",
          2,
        );
      g.restore();
      if (l >= 3)
        line(
          g,
          [
            [-22, -14],
            [-26, -27],
            [-17, -31],
          ],
          "#b8c2ab",
          3,
        );
      if (l >= 6) {
        for (const x of [-29, 29]) box(g, x - 3, 5, 6, 26, "#cfbd83", 2);
      }
    } else if (d.id === "storm-umbrella") {
      box(g, -24, 12, 48, 18, "#5d7b80", 5);
      for (let i = 0; i < 4; i++) {
        box(g, -18 + i * 10, 16, 6, 9, "#293f4e", 2);
        oval(
          g,
          -15 + i * 10,
          19,
          2,
          2,
          (state.caughtShots || 0) > i ? "#c8eed8" : "#6c959b",
        );
      }
      line(
        g,
        [
          [0, 15],
          [0, -25],
        ],
        "#b3c4b3",
        5,
      );
      const open = state.umbrellaCatchAt > time - 0.5 ? 1.08 : 1,
        r = (l >= 5 ? 34 : 29) * open;
      const canopy = g.createLinearGradient(-r, -20, r, 9);
      canopy.addColorStop(0, "#b7d1c2");
      canopy.addColorStop(0.5, "#80a9ae");
      canopy.addColorStop(1, "#3a6473");
      g.fillStyle = canopy;
      g.beginPath();
      g.moveTo(-r, -8);
      g.bezierCurveTo(-r * 0.75, -40, r * 0.75, -40, r, -8);
      for (let i = 0; i < 4; i++) {
        let x = r - (i * r) / 2;
        g.quadraticCurveTo(x - r / 4, 1, x - r / 2, -8);
      }
      g.closePath();
      g.fill();
      for (let i = -2; i <= 2; i++) {
        let x = (i * r) / 2;
        line(
          g,
          [
            [0, -30],
            [x, -8],
          ],
          "#d7dfc09c",
          1,
        );
      }
      oval(g, 0, -31, 3, 3, "#e5d7a5");
      if (l >= 4)
        for (const x of [-21, 21]) {
          line(
            g,
            [
              [x, 9],
              [x, -4],
            ],
            "#b4c9bd",
            2,
          );
          oval(g, x, -5, 3, 3, "#a7dace");
        }
      if (l >= 6)
        line(
          g,
          [
            [-18, 27],
            [0, 31],
            [18, 27],
          ],
          "#d8cc94",
          3,
        );
    } else {
      box(g, -28, 9, 56, 20, "#745d70", 4);
      box(g, -24, -25, 48, 38, "#393c53", 4);
      box(g, -22, -23, 44, 5, "#c1b3af", 1);
      for (let r = 0; r < 3; r++)
        for (let c = 0; c < 4; c++) {
          const x = -15 + c * 10,
            y = -11 + r * 9;
          oval(g, x, y, 3.4, 3.4, "#a5979d");
          oval(
            g,
            x,
            y,
            1.8,
            1.8,
            (c + r + l) % 3 === 0 ? "#e5c6a5" : "#5a5b70",
          );
        }
      const n = l >= 6 ? 5 : l >= 3 ? 3 : 2;
      for (let i = 0; i < n; i++) {
        const x = -19 + (i * 38) / (n - 1);
        line(
          g,
          [
            [x, 16],
            [x + Math.sin(time + i) * 4, 27],
            [x + 4, 30],
          ],
          i % 2 ? "#b599bc" : "#bfac8f",
          2,
        );
        box(g, x - 2, 13, 5, 5, "#ded5b7", 1);
      }
      for (const side of [-1, 1])
        line(
          g,
          [
            [side * 30, 20],
            [side * 30, -13],
            [side * 25, -19],
          ],
          "#ab9aa4",
          3,
        );
      if (l >= 5)
        for (let i = 0; i < 3; i++)
          box(g, -18 + i * 14, -30, 9, 4, "#cbb88e", 1);
    }
    if (l >= 2) for (const x of [-22, 22]) oval(g, x, 23, 2, 2, "#d7d9bb");
    g.restore();
  }
  function draw(g, game, low) {
    for (const t of game.towers) {
      if (!root.GridAdditions.ids.includes(t.kind)) continue;
      g.save();
      if (t.mimic) g.filter = "grayscale(1) brightness(1.6)";
      for (const q of t.harpoons || []) {
        const f = clamp((game.time - q.start) / (q.at - q.start), 0, 1),
          x = q.fromX + (q.x - q.fromX) * f,
          y = q.fromY + (q.y - q.fromY) * f,
          a = Math.atan2(q.y - q.fromY, q.x - q.fromX);
        g.globalAlpha = q.hit ? clamp((q.until - game.time) * 2, 0, 1) : 1;
        const bend = q.hit ? 7 : 0;
        g.strokeStyle = "#c1c1a6";
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(t.x, t.y);
        g.quadraticCurveTo((t.x + x) / 2, (t.y + y) / 2 + bend, x, y);
        g.stroke();
        g.save();
        g.translate(x, y);
        g.rotate(a);
        poly(
          g,
          [
            [8, 0],
            [-4, -5],
            [-1, 0],
            [-4, 5],
          ],
          "#e3e6ce",
        );
        g.restore();
      }
      g.globalAlpha = 1;
      if (t.kind === "switchboard") {
        const list = (t.linkIds || [])
            .map((id) => game.enemies.find((e) => e.id === id && !e.dead))
            .filter(Boolean),
          flash = game.time - (t.linkFlashAt ?? -10) < 0.2;
        for (let i = 0; i < list.length; i++) {
          const e = list[i];
          g.strokeStyle = flash ? "#edcfdb" : "#b79db663";
          g.lineWidth = flash ? 2.2 : 1;
          g.beginPath();
          g.moveTo(t.x, t.y);
          g.quadraticCurveTo(
            (t.x + e.x) / 2 - 12,
            (t.y + e.y) / 2 + 13,
            e.x,
            e.y,
          );
          g.stroke();
          g.strokeStyle = flash ? "#f4ddc6" : "#b8a3bc";
          g.beginPath();
          g.arc(e.x, e.y, 17, 0.3 + i, 3 + i);
          g.stroke();
        }
      }
      if (
        t.kind === "storm-umbrella" &&
        game.time - (t.umbrellaCatchAt ?? -10) < 0.6
      ) {
        const f = (game.time - t.umbrellaCatchAt) / 0.6;
        g.globalAlpha = 1 - f;
        g.strokeStyle = "#c1e6da";
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(t.x, t.y - 12, 26 + f * 24, 13 + f * 12, 0, 0, TAU);
        g.stroke();
        for (let i = 0; i < 6; i++) {
          const a = (i * TAU) / 6;
          line(
            g,
            [
              [t.x + Math.cos(a) * 32, t.y - 12 + Math.sin(a) * 14],
              [
                t.x + Math.cos(a) * (32 + f * 18),
                t.y - 12 + Math.sin(a) * (14 + f * 14),
              ],
            ],
            "#b2dce4",
            1,
          );
        }
      }
      g.restore();
    }
  }
  root.GridAdditionArt = { tower, draw };
})(globalThis);
