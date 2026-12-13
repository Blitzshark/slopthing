(function (root) {
  "use strict";
  const TAU = Math.PI * 2,
    clamp = (n) => Math.max(0, Math.min(1, n));
  function box(g, x, y, w, h, c, r = 3) {
    g.fillStyle = c;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
  }
  function line(g, x, y, xx, yy, c, w) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(xx, yy);
    g.stroke();
  }
  function dot(g, x, y, r, c) {
    g.fillStyle = c;
    g.beginPath();
    g.arc(x, y, Math.max(0.01, r), 0, TAU);
    g.fill();
  }
  function draw(g, game, low) {
    const C = root.GridDefense.CELL,
      b = root.GridDefense.position(game.arena, 0, game.arena.paths[0].total),
      t = game.time;
    for (const [i, kind] of ["mortar", "arcrail", "flamegate"].entries())
      if (game.baseUpgrades[kind]) {
        g.save();
        g.translate(b.x - 25 + i * 26, b.y + 37);
        g.fillStyle = "#07192266";
        g.beginPath();
        g.ellipse(0, 5, 14, 7, 0, 0, TAU);
        g.fill();
        box(g, -12, -8, 24, 16, "#2e4852");
        box(g, -9, -9, 18, 5, "#78918e");
        if (kind === "mortar") {
          g.rotate(-0.7);
          box(g, -5, -23, 10, 26, "#49616c");
          box(g, -7, -25, 14, 6, "#aebbb6");
          box(g, -4, -26, 8, 3, "#0c202c");
        }
        if (kind === "arcrail") {
          box(g, -4, -29, 8, 27, "#1c3443");
          for (let j = 0; j < 5; j++) {
            box(g, -7, -27 + j * 5, 14, 2, "#7bd9de");
          }
          box(g, -2, -33, 4, 8, "#e0ffff");
        }
        if (kind === "flamegate") {
          box(g, -10, -15, 7, 15, "#b77a4e");
          box(g, 3, -15, 7, 15, "#b77a4e");
          line(g, -6, -7, 0, -22, "#445a61", 4);
          line(g, 0, -22, 10, -25, "#96a6a4", 4);
          dot(g, 11, -25, 2, "#ffad6e");
        }
        g.restore();
      }
    for (const q of game.baseOrdnance || []) {
      const age = t - q.born,
        after = t - q.impactAt,
        fade = clamp((q.until - t) / 0.45);
      g.save();
      g.globalAlpha = fade;
      if (q.kind === "mortar") {
        if (after < 0) {
          const f = clamp(age / (q.impactAt - q.born)),
            x = q.fromX + (q.x - q.fromX) * f,
            y = q.fromY + (q.y - q.fromY) * f - Math.sin(f * Math.PI) * 120;
          line(g, x - 5, y + 10, x, y, "#e7bd7866", 5);
          dot(g, x, y, 4, "#f2ce83");
          dot(g, x - 1, y - 1, 2, "#fff2c6");
          g.strokeStyle = "#dba77366";
          g.lineWidth = 1;
          g.setLineDash([5, 5]);
          g.beginPath();
          g.ellipse(q.x, q.y, 36, 18, 0, 0, TAU);
          g.stroke();
        } else {
          const f = clamp(after / 0.65);
          g.globalAlpha *= 1 - f * 0.8;
          for (let i = 0; i < (low ? 7 : 18); i++) {
            const a = i * 2.399,
              r = (12 + (i % 5) * 6) * f;
            dot(
              g,
              q.x + Math.cos(a) * r,
              q.y + Math.sin(a) * r * 0.6 - f * 12,
              10 * (1 - f) + 2,
              i % 3 ? "#e5a663" : "#5d5350",
            );
          }
          g.strokeStyle = "#f4d59f";
          g.lineWidth = 3 * (1 - f) + 0.1;
          g.beginPath();
          g.ellipse(q.x, q.y, 76 * f, 40 * f, 0, 0, TAU);
          g.stroke();
        }
      } else if (q.kind === "arcrail") {
        const x = q.fromX + q.dx * C * 9,
          y = q.fromY + q.dy * C * 9;
        if (after < 0) {
          dot(g, q.fromX, q.fromY, 3 + clamp(age / 0.35) * 8, "#b1fbf4");
        } else {
          g.globalAlpha *= clamp(1 - after / 0.65);
          line(g, q.fromX, q.fromY, x, y, "#3bbbbc33", 15);
          line(g, q.fromX, q.fromY, x, y, "#61d5de88", 6);
          line(g, q.fromX, q.fromY, x, y, "#e2fff8", 1.6);
          if (!low)
            for (let i = 0; i < 10; i++) {
              const f = i / 10;
              dot(
                g,
                q.fromX + (x - q.fromX) * f + Math.sin(i * 3 + after * 15) * 7,
                q.fromY + (y - q.fromY) * f + Math.cos(i * 2) * 8,
                1.2,
                "#acffff",
              );
            }
        }
      } else if (after >= 0) {
        const fadeIn = clamp(after / 0.25),
          n = low ? 12 : 36;
        for (let i = 0; i < n; i++) {
          const phase = (after * 1.4 + i * 0.173) % 1,
            a = i * 2.399,
            r = Math.sqrt((i * 0.718) % 1) * C * 1.3;
          const x = q.x + Math.cos(a) * r,
            y = q.y + Math.sin(a) * r * 0.65 - phase * 40;
          g.globalAlpha = fade * fadeIn * (1 - phase);
          g.fillStyle = i % 3 ? "#ffac4b" : "#ffe9ab";
          g.beginPath();
          g.ellipse(
            x + Math.sin(after * 7 + i) * 3,
            y,
            5 * (1 - phase) + 1,
            14 * (1 - phase) + 2,
            -0.2,
            0,
            TAU,
          );
          g.fill();
        }
      }
      g.restore();
    }
  }
  root.GridOrdnanceArt = { draw };
})(globalThis);
