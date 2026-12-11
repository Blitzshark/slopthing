(function (root) {
  "use strict";
  const TAU = Math.PI * 2,
    C = 48,
    clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  function line(g, p, c, w = 1) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.beginPath();
    p.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q)));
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
    p.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q)));
    g.closePath();
    g.fill();
  }
  function grad(g, x, y, w, h, a, b) {
    const q = g.createLinearGradient(x - w, y - h, x + w, y + h);
    q.addColorStop(0, a);
    q.addColorStop(1, b);
    return q;
  }
  function shard(g, x, y, a, size, color) {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    poly(
      g,
      [
        [0, -size],
        [size * 0.4, 0],
        [0, size * 0.7],
        [-size * 0.3, 0],
      ],
      color,
    );
    line(
      g,
      [
        [0, -size],
        [0, size * 0.4],
      ],
      "#e8e7d2",
      0.65,
    );
    g.restore();
  }
  function feather(g, x, y, a, size, color) {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.scale(size, size);
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(-14, 0);
    g.bezierCurveTo(-4, -7, 7, -6, 15, 0);
    g.bezierCurveTo(4, 6, -5, 5, -14, 0);
    g.fill();
    line(
      g,
      [
        [-16, 0],
        [12, 0],
      ],
      "#e6d4ba",
      0.8,
    );
    for (let i = 0; i < 4; i++) {
      const xx = -8 + i * 5;
      line(
        g,
        [
          [xx, 0],
          [xx + 3, -3],
        ],
        "#78877a",
        0.5,
      );
    }
    g.restore();
  }
  function wing(g, side, time, open, level, regent) {
    g.save();
    g.scale(side, 1);
    g.translate(8, -21);
    g.rotate(-0.14 - open * 0.22 + Math.sin(time * 1.5) * 0.035);
    const reach = 34 + level * 2;
    g.fillStyle = grad(
      g,
      reach * 0.5,
      -7,
      reach,
      25,
      regent ? "#443b48" : "#758079",
      regent ? "#100e1c" : "#303d3b",
    );
    g.beginPath();
    g.moveTo(0, 7);
    g.quadraticCurveTo(12, -20, reach, -33);
    g.lineTo(reach - 5, -11);
    g.quadraticCurveTo(reach * 0.65, -15, reach * 0.7, 7);
    g.quadraticCurveTo(15, -7, 14, 17);
    g.quadraticCurveTo(4, 8, 0, 7);
    g.fill();
    line(
      g,
      [
        [0, 6],
        [12, -10],
        [reach, -33],
      ],
      regent ? "#c3a48f" : "#bdc1a8",
      2,
    );
    for (const p of [
      [reach - 5, -11],
      [reach * 0.7, 7],
      [14, 17],
    ])
      line(g, [[12, -10], p], regent ? "#7d5362" : "#586861", 1);
    for (let i = 0; i < (level >= 4 ? 5 : 3); i++) {
      const x = reach - 8 - i * 6;
      poly(
        g,
        [
          [x, -24 + i * 4],
          [x + 5, -36 + i * 3],
          [x + 3, -17 + i * 4],
        ],
        regent ? "#aaa6ab" : "#a4ae9b",
      );
    }
    if (regent) {
      g.strokeStyle = "#c46d6288";
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(9, -7);
      g.quadraticCurveTo(22, -12, reach - 7, -25);
      g.stroke();
    }
    g.restore();
  }
  function guardian(g, level, time, t = {}, flying = false) {
    const regent = !!t.regent || (t.evolving && (t.castPose || 0) > 0.52),
      open = flying ? 1 : t.evolving ? t.castPose || 0 : 0.15,
      breath = Math.sin(time * 1.3) * 0.6;
    g.save();
    g.translate(0, breath - (flying ? 8 : 0));
    for (const side of [-1, 1]) wing(g, side, time, open, level, regent);
    if (regent)
      for (const side of [-1, 1]) {
        g.save();
        g.translate(0, 9);
        g.scale(0.65, 0.65);
        wing(g, side, time + 2, open + 0.5, level, true);
        g.restore();
      }
    for (const side of [-1, 1]) {
      line(
        g,
        [
          [side * 7, 1],
          [side * 14, 10],
          [side * 12, 20],
        ],
        "#45534b",
        6,
      );
      line(
        g,
        [
          [side * 12, 20],
          [side * 20, 21],
        ],
        regent ? "#c4b7ae" : "#b2b99f",
        3,
      );
      for (let i = 0; i < 3; i++)
        line(
          g,
          [
            [side * (10 + i * 4), 20],
            [side * (11 + i * 4), 24],
          ],
          "#d3ccb0",
          1.4,
        );
    }
    g.fillStyle = grad(
      g,
      0,
      -12,
      18,
      24,
      regent ? "#6b5864" : "#9a9f88",
      regent ? "#17131f" : "#33433c",
    );
    g.beginPath();
    g.moveTo(-10, 8);
    g.bezierCurveTo(-17, -2, -19, -17, -9, -30);
    g.quadraticCurveTo(0, -36, 11, -28);
    g.bezierCurveTo(20, -15, 17, 0, 10, 8);
    g.closePath();
    g.fill();
    for (let i = 0; i < 4; i++)
      line(
        g,
        [
          [-10, -18 + i * 6],
          [0, -13 + i * 6],
          [10, -18 + i * 6],
        ],
        regent ? "#ba8c7c" : "#6c7a64",
        1.5,
      );
    line(
      g,
      [
        [0, -25],
        [0, 5],
      ],
      regent ? "#bd6e5c" : "#c0c0a2",
      1.2,
    );
    for (const side of [-1, 1]) {
      const reach = flying ? 5 : 0;
      line(
        g,
        [
          [side * 12, -21],
          [side * (22 + reach), -6],
          [side * (17 + reach), 4],
        ],
        "#596657",
        4,
      );
      for (let i = 0; i < 3; i++)
        line(
          g,
          [
            [side * (17 + reach), 2],
            [side * (17 + reach + i * 2), 9],
          ],
          "#bdbda1",
          1.2,
        );
    }
    g.fillStyle = grad(
      g,
      0,
      -35,
      12,
      12,
      regent ? "#958e8e" : "#acb39b",
      "#35443b",
    );
    g.beginPath();
    g.moveTo(-11, -39);
    g.lineTo(-10, -29);
    g.quadraticCurveTo(0, -16, 10, -29);
    g.lineTo(11, -39);
    g.lineTo(0, -45);
    g.closePath();
    g.fill();
    for (const side of [-1, 1]) {
      poly(
        g,
        [
          [side * 2, -35],
          [side * 9, -37],
          [side * 7, -31],
          [side * 3, -31],
        ],
        "#101f19",
      );
      line(
        g,
        [
          [side * 4, -34],
          [side * 7, -34],
        ],
        regent ? "#efaa81" : "#c3dcaa",
        1.3,
      );
      line(
        g,
        [
          [side * 8, -40],
          [side * 14, -48],
          [side * 13, -56],
        ],
        "#b0b49b",
        3,
      );
    }
    poly(
      g,
      [
        [0, -34],
        [-3, -27],
        [3, -27],
      ],
      "#62765d",
    );
    line(
      g,
      [
        [-5, -25],
        [0, -23],
        [5, -25],
      ],
      "#18291f",
      1.2,
    );
    for (const side of [-1, 1])
      poly(
        g,
        [
          [side * 3, -25],
          [side * 4, -20],
          [side * 6, -26],
        ],
        "#dbd4b6",
      );
    if (regent) {
      for (let i = 0; i < 5; i++)
        shard(
          g,
          -16 + i * 8,
          -55 - Math.sin((i * Math.PI) / 4) * 8,
          0.05 * i,
          5,
          i % 2 ? "#b38473" : "#ded0ae",
        );
      oval(g, 0, -10, 2, 5, "#e3b389");
    }
    g.restore();
  }
  function moth(g, x, y, a, size, time, color) {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.scale(size, size);
    const flap = 0.45 + Math.abs(Math.sin(time * 23)) * 0.6;
    for (const side of [-1, 1]) {
      g.save();
      g.scale(1, side * flap);
      g.fillStyle = grad(g, 0, -4, 8, 7, "#e6d5dc", color);
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(-13, -8, -8, -16, 2, -10);
      g.quadraticCurveTo(11, -8, 0, 0);
      g.fill();
      line(
        g,
        [
          [0, 0],
          [-5, -9],
        ],
        "#b9a0bb",
        0.6,
      );
      g.restore();
    }
    line(
      g,
      [
        [-3, 0],
        [4, 0],
      ],
      "#dfd2bb",
      1.8,
    );
    g.restore();
  }
  function dreamcatcher(g, level, time, t) {
    g.save();
    oval(g, 0, 21, 24, 7, "#0b222655");
    for (const s of [-1, 1])
      line(
        g,
        [
          [s * 5, 8],
          [s * 16, 23],
          [s * 23, 25],
        ],
        "#7b6857",
        3,
      );
    line(
      g,
      [
        [0, 22],
        [0, -26],
      ],
      "#b49c7f",
      4,
    );
    const radius = 18 + level * 0.8;
    g.save();
    g.translate(0, -18);
    g.rotate(Math.sin(time * 0.7) * 0.025);
    g.strokeStyle = "#6c5148";
    g.lineWidth = 4;
    g.beginPath();
    g.ellipse(0, 0, radius, radius * 1.12, 0, 0, TAU);
    g.stroke();
    g.strokeStyle = "#c6ae8e";
    g.lineWidth = 1.3;
    g.stroke();
    for (let i = 0; i < 9; i++) {
      const a = (i * TAU) / 9,
        b = a + (TAU * 4) / 9;
      line(
        g,
        [
          [Math.cos(a) * radius, Math.sin(a) * radius * 1.12],
          [Math.cos(b) * radius, Math.sin(b) * radius * 1.12],
        ],
        "#c8b8bf88",
        0.65,
      );
      oval(
        g,
        Math.cos(a) * radius,
        Math.sin(a) * radius * 1.12,
        1.5,
        1.5,
        i % 2 ? "#d0bacd" : "#d6bf96",
      );
    }
    oval(
      g,
      0,
      0,
      4 + Math.sin(time * 2) * 0.5,
      5,
      grad(g, 0, 0, 5, 5, "#f2dbe0", "#8f759c"),
    );
    if (level >= 4) {
      g.strokeStyle = "#a897bd77";
      g.lineWidth = 0.8;
      g.beginPath();
      g.arc(0, 0, 12, 0, TAU);
      g.stroke();
    }
    for (const s of [-1, 0, 1]) {
      const xx = s * 14,
        yy = radius * 0.8 + 8,
        sway = Math.sin(time * 1.8 + s) * 2;
      line(
        g,
        [
          [xx, yy - 8],
          [xx + sway, yy + 9],
        ],
        "#dac9af",
        0.8,
      );
      g.save();
      g.translate(xx + sway, yy + 13);
      g.rotate(Math.PI / 2 + sway * 0.05);
      feather(g, 0, 0, 0, 0.65, s === 0 ? "#c7a5bc" : "#a8b9c9");
      g.restore();
    }
    g.restore();
    if (level >= 5)
      for (const s of [-1, 1])
        moth(
          g,
          s * 24,
          -30 + Math.sin(time * 2 + s) * 4,
          s,
          0.45,
          time,
          "#a797c1",
        );
    g.restore();
  }
  function fluid(g, level, time, t) {
    const mass = (t.fluidMass ?? 100) / 100,
      work = clamp(1 - (time - (t.finaleAttackAt ?? -10)) / 0.35, 0, 1);
    g.save();
    oval(g, 0, 20, 27, 9, "#12232988");
    g.fillStyle = "#374a4c";
    g.fillRect(-23, 12, 46, 10);
    line(
      g,
      [
        [-23, 12],
        [23, 12],
      ],
      "#b4bfb2",
      2,
    );
    for (const x of [-19, 19]) {
      g.fillStyle = "#c5ceba";
      g.fillRect(x - 2, 14, 4, 5);
    }
    g.fillStyle = grad(g, 0, -5, 25, 30, "#70818a", "#09121b");
    g.beginPath();
    for (let i = 0; i <= 18; i++) {
      const a = (i * TAU) / 18,
        r = 18 + Math.sin(a * 4 + time * 2) * 3 + mass * 4,
        x = Math.cos(a) * r,
        y = Math.sin(a) * r * (0.6 + mass * 0.65) - 5;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.closePath();
    g.fill();
    for (let i = 0; i < 5 + Math.floor(level / 2); i++) {
      const a = -Math.PI + (i * Math.PI) / (4 + Math.floor(level / 2)),
        dx = Math.cos(a),
        dy = Math.sin(a),
        height = (11 + mass * 13) * (1 + 0.15 * Math.sin(time * 1.6 + i));
      g.fillStyle = grad(g, dx * 17, dy * 15, 8, 20, "#7c9aa2", "#0a1721");
      g.beginPath();
      g.moveTo(dx * 14 - 4, dy * 12 - 3);
      g.quadraticCurveTo(
        dx * 22,
        dy * 25 - height * 0.3,
        dx * 24,
        dy * 23 - height,
      );
      g.quadraticCurveTo(dx * 22 + 3, dy * 13, dx * 14 + 5, dy * 12 + 4);
      g.closePath();
      g.fill();
      line(
        g,
        [
          [dx * 16, dy * 12],
          [dx * 24, dy * 23 - height],
        ],
        "#c2dde088",
        0.65,
      );
    }
    g.strokeStyle = "#a5c8cd99";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(-16, -3);
    g.bezierCurveTo(-18, -20, -4, -27, 6, -20);
    g.stroke();
    oval(g, -7, -13, 4, 2, "#d4e8df88", -0.5);
    oval(g, 5, -6, 2, 2, "#8fb8bd");
    if (work) {
      g.save();
      g.rotate(t.angle || 0);
      poly(
        g,
        [
          [8, -7],
          [27 + work * 12, 0],
          [7, 7],
        ],
        grad(g, 20, 0, 20, 8, "#a7c5ca", "#101d29"),
      );
      line(
        g,
        [
          [12, -3],
          [32 + work * 9, 0],
        ],
        "#d9eee4",
        0.8,
      );
      g.restore();
    }
    for (let i = 0; i < 5; i++) {
      g.fillStyle = i < mass * 5 ? "#9bd3d5" : "#213c43";
      g.fillRect(-17 + i * 7, 17, 4, 2);
    }
    g.restore();
  }
  function mimic(g, time) {
    g.save();
    const bob = Math.sin(time * 1.6) * 1.2;
    oval(g, 0, 20, 24, 7, "#132b2f55");
    for (const side of [-1, 1]) {
      line(
        g,
        [
          [side * 11, 13],
          [side * 23, 4],
          [side * 17, -8],
        ],
        "#718489",
        4,
      );
      line(
        g,
        [
          [side * 11, 13],
          [side * 23, 4],
        ],
        "#d4ddda",
        1.2,
      );
      for (let i = 0; i < 3; i++)
        line(
          g,
          [
            [side * 17, -8],
            [side * (12 + i * 3), -11],
          ],
          "#dbe2dc",
          1,
        );
    }
    g.translate(0, bob);
    g.fillStyle = grad(g, 0, 0, 18, 25, "#f1f1e7", "#849697");
    g.beginPath();
    g.moveTo(-17, -18);
    g.quadraticCurveTo(0, -30, 17, -18);
    g.lineTo(14, 6);
    g.quadraticCurveTo(0, 22, -14, 6);
    g.closePath();
    g.fill();
    line(
      g,
      [
        [-15, -17],
        [-3, -11],
        [-6, 4],
        [0, 10],
        [6, 4],
        [3, -11],
        [15, -17],
      ],
      "#b9c7c2",
      1,
    );
    for (const side of [-1, 1]) {
      poly(
        g,
        [
          [side * 3, -8],
          [side * 12, -11],
          [side * 10, -3],
          [side * 4, -2],
        ],
        "#354c51",
      );
      line(
        g,
        [
          [side * 5, -6],
          [side * 9, -7],
        ],
        "#e4eeeb",
        1,
      );
    }
    line(
      g,
      [
        [-5, 9],
        [0, 7],
        [5, 9],
      ],
      "#657c7c",
      1.3,
    );
    line(
      g,
      [
        [-16, -21],
        [-10, -27],
        [0, -24],
        [10, -27],
        [16, -21],
      ],
      "#d2dbd3",
      1.7,
    );
    oval(g, 0, -22, 2, 3, "#667f84");
    g.restore();
  }
  function tower(g, d, level, angle, time, t) {
    if (d.id === "gargoyle") {
      g.save();
      oval(g, 0, 24, 27, 8, "#19302f77");
      g.fillStyle = "#52605a";
      g.fillRect(-19, 7, 38, 20);
      g.fillStyle = "#a4aa94";
      g.fillRect(-23, 5, 46, 5);
      for (const x of [-13, 0, 13])
        line(
          g,
          [
            [x, 10],
            [x, 24],
          ],
          "#3c5148",
          1,
        );
      if (!t.dive) guardian(g, level, time, t);
      g.restore();
    }
    if (d.id === "dreamcatcher") dreamcatcher(g, level, time, t);
    if (d.id === "ferrofluid") fluid(g, level, time, t);
  }
  function resonance(g, x, y, r, strength, time, seed = 0, low = false) {
    const n = low ? 7 : 14;
    g.save();
    g.translate(x, y);
    for (let i = 0; i < n; i++) {
      const a = (i * TAU) / n + seed * 0.1,
        span = 0.1 + 0.03 * Math.sin(i + seed),
        rr = Math.max(6, r + Math.sin(i * 2 + seed) * 3);
      g.save();
      g.rotate(a);
      g.globalAlpha = strength * (0.55 + (i % 3) * 0.2);
      g.strokeStyle = i % 3 ? "#f5ebcc" : "#94bcc3";
      g.lineWidth = 1.2 + strength * 1.8;
      g.beginPath();
      g.moveTo(Math.cos(-span) * rr, Math.sin(-span) * rr);
      g.bezierCurveTo(
        rr + 8,
        -rr * span * 0.4,
        rr + 8,
        rr * span * 0.4,
        Math.cos(span) * rr,
        Math.sin(span) * rr,
      );
      g.stroke();
      g.strokeStyle = "#d2ac7188";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(rr - 7, -rr * span * 0.7);
      g.quadraticCurveTo(rr + 1, 0, rr - 7, rr * span * 0.7);
      g.stroke();
      if (!low) {
        line(
          g,
          [
            [rr + 4, 0],
            [rr + 9 + strength * 7, 0],
          ],
          "#f3dfb6",
          0.8,
        );
        shard(g, rr - 9, 0, Math.PI / 2, 2 + strength * 3, "#d7c5a5");
      }
      g.restore();
    }
    g.restore();
  }
  function bellEffects(g, t, game, low) {
    const time = game.time;
    for (const w of t.bellWaves || []) {
      if (time < w.born) continue;
      const f = clamp(w.radius / w.maxRadius, 0, 1);
      resonance(g, t.x, t.y, w.radius, 1 - f * 0.7, time, w.born, low);
      const strike = clamp(1 - (time - w.born) / 0.35, 0, 1);
      if (strike) {
        g.save();
        g.globalAlpha = strike;
        for (const side of [-1, 1]) {
          g.strokeStyle = "#f2e8c8";
          g.lineWidth = 1.6;
          g.beginPath();
          g.moveTo(t.x + side * 8, t.y - 24);
          g.bezierCurveTo(
            t.x + side * 35,
            t.y - 38,
            t.x + side * 48,
            t.y - 4,
            t.x + side * 27,
            t.y + 12,
          );
          g.stroke();
        }
        g.restore();
      }
    }
    const q = t.grandPeal;
    if (q) {
      const wind = time < q.releaseAt,
        f = wind
          ? clamp((time - q.start) / (q.releaseAt - q.start), 0, 1)
          : clamp((time - q.releaseAt) / (q.until - q.releaseAt), 0, 1);
      g.save();
      if (wind) {
        g.globalAlpha = 0.3 + f * 0.65;
        for (let i = 0; i < (low ? 5 : 10); i++) {
          const a = (i * TAU) / 10 + f * 0.4,
            r = 22 + (1 - f) * 60;
          shard(
            g,
            t.x + Math.cos(a) * r,
            t.y - 24 + Math.sin(a) * r * 0.5,
            a + Math.PI / 2,
            3 + f * 4,
            i % 2 ? "#d9ad71" : "#e9e2c3",
          );
        }
        for (const side of [-1, 1]) {
          g.strokeStyle = "#d1c49d";
          g.lineWidth = 1.5;
          g.beginPath();
          g.moveTo(t.x + side * 16, t.y);
          g.bezierCurveTo(
            t.x + side * (30 + f * 20),
            t.y - 26,
            t.x + side * 24,
            t.y - 65 - f * 15,
            t.x,
            t.y - 68 - f * 15,
          );
          g.stroke();
        }
        oval(g, t.x, t.y - 28, 3 + f * 4, 4 + f * 7, "#f1dfb9");
      } else {
        resonance(g, t.x, t.y, q.radius, 1 - f * 0.6, time, 17, low);
        resonance(
          g,
          t.x,
          t.y,
          Math.max(6, q.radius - 18),
          0.5 * (1 - f),
          time,
          19,
          low,
        );
        g.globalAlpha = (1 - f) ** 2;
        for (let i = 0; i < 12; i++) {
          const a = (i * TAU) / 12;
          g.strokeStyle = i % 2 ? "#d8c18c" : "#e6f2e4";
          g.lineWidth = 1.2;
          g.beginPath();
          g.moveTo(t.x + Math.cos(a) * 18, t.y + Math.sin(a) * 18);
          g.quadraticCurveTo(
            t.x + Math.cos(a + 0.3) * q.radius * 0.55,
            t.y + Math.sin(a + 0.3) * q.radius * 0.55,
            t.x + Math.cos(a) * q.radius,
            t.y + Math.sin(a) * q.radius,
          );
          g.stroke();
        }
      }
      g.restore();
    }
    for (const m of t.bellMarks || []) {
      const e = game.enemies.find((e) => e.id === m.id && !e.dead);
      if (!e) continue;
      for (let i = 0; i < m.count; i++) {
        line(
          g,
          [
            [e.x - 7 + i * 7, e.y - 24],
            [e.x - 5 + i * 7, e.y - 14],
          ],
          "#ecd7ad",
          1.5,
        );
        oval(g, e.x - 6 + i * 7, e.y - 24, 1.5, 2, "#fff0c9");
      }
    }
    for (const b of t.bellBursts || []) {
      const f = (time - b.start) / 0.65;
      g.save();
      g.globalAlpha = 1 - f;
      for (let i = 0; i < (low ? 5 : 10); i++) {
        const a = (i * TAU) / 10,
          r = f * b.radius;
        shard(
          g,
          b.x + Math.cos(a) * r,
          b.y + Math.sin(a) * r - Math.sin(f * Math.PI) * 12,
          a + f,
          4 * (1 - f) + 1,
          i % 2 ? "#d5ba8d" : "#e5f1de",
        );
      }
      g.restore();
    }
  }
  function divePosition(t, time) {
    const q = t.dive;
    if (!q) return { x: t.x, y: t.y };
    const out = clamp((time - q.start) / (q.impactAt - q.start), 0, 1),
      back = clamp((time - q.impactAt) / (q.until - q.impactAt), 0, 1),
      f = time <= q.impactAt ? out : 1 - back;
    return {
      x: t.x + (q.x - t.x) * f,
      y: t.y + (q.y - t.y) * f - Math.sin(f * Math.PI) * 48,
    };
  }
  function draw(g, game, low) {
    const time = game.time,
      tideSeen = new Set();
    let shotBudget = low ? 80 : 200,
      burstBudget = low ? 12 : 36;
    for (const t of game.towers) {
      if (t.kind === "gargoyle" && t.dive) {
        const p = divePosition(t, time);
        oval(g, p.x, p.y + 35, 18, 6, "#18222c44");
        g.save();
        g.translate(p.x, p.y);
        guardian(g, t.level, time * 2, t, true);
        g.restore();
      }
      for (const q of t.finaleShots || []) {
        if (shotBudget-- <= 0) continue;
        const f = clamp((time - q.start) / (q.at - q.start), 0, 1),
          a = Math.atan2(q.toY - q.fromY, q.toX - q.fromX),
          x = q.fromX + (q.toX - q.fromX) * f,
          y = q.fromY + (q.toY - q.fromY) * f;
        if (q.type === "feather") {
          const lift = Math.sin(f * Math.PI) * 12;
          line(
            g,
            [
              [x - Math.cos(a) * 20, y - lift - Math.sin(a) * 20],
              [x, y - lift],
            ],
            t.regent ? "#ba766a77" : "#cfceb388",
            2,
          );
          feather(g, x, y - lift, a, 0.7, t.regent ? "#7e6575" : "#aeb79c");
        }
        if (q.type === "moth") {
          const sway = Math.sin(f * Math.PI * 3 + q.id) * 8;
          g.save();
          g.strokeStyle = "#b7a1c64d";
          g.lineWidth = 1.4;
          g.beginPath();
          g.moveTo(q.fromX, q.fromY - 15);
          g.quadraticCurveTo(
            (q.fromX + x) / 2,
            (q.fromY + y) / 2 - 15,
            x + Math.cos(a + Math.PI / 2) * sway,
            y + Math.sin(a + Math.PI / 2) * sway,
          );
          g.stroke();
          moth(
            g,
            x + Math.cos(a + Math.PI / 2) * sway,
            y + Math.sin(a + Math.PI / 2) * sway,
            a,
            0.65,
            time + q.id,
            "#b0a0c1",
          );
          g.restore();
        }
        if (q.type === "lance") {
          g.save();
          g.translate(x, y);
          g.rotate(a);
          poly(
            g,
            [
              [-30, -3],
              [18, 0],
              [-30, 6],
              [-16, 0],
            ],
            grad(g, 0, 0, 25, 6, "#d4e8e0", "#162c3c"),
          );
          line(
            g,
            [
              [-28, -1],
              [16, 0],
            ],
            "#d7f0e5",
            1,
          );
          if (!low)
            line(
              g,
              [
                [-55, 2],
                [-24, 2],
              ],
              "#89b1be66",
              2,
            );
          g.restore();
        }
        if (q.type === "suds") {
          const lift = Math.sin(f * Math.PI) * 6;
          for (let i = 0; i < 2; i++) {
            const xx = x + Math.sin(q.id + i) * 4,
              yy = y - lift + i * 3;
            oval(g, xx, yy, 3 + i, 3 + i, "#acd4d933");
            g.strokeStyle = "#c8eeea";
            g.lineWidth = 0.8;
            g.beginPath();
            g.arc(xx, yy, 3 + i, 0, TAU);
            g.stroke();
            oval(g, xx - 1, yy - 1, 1, 1, "#f0f6db");
          }
        }
      }
      for (const b of t.finaleBursts || []) {
        if (burstBudget-- <= 0) continue;
        const f = (time - b.start) / 0.7;
        g.save();
        g.globalAlpha = 1 - f;
        if (b.type === "stone" || b.type === "obsidian") {
          for (let i = 0; i < (low ? 7 : 14); i++) {
            const a = (i * TAU) / 14,
              r = f * b.radius;
            shard(
              g,
              b.x + Math.cos(a) * r,
              b.y + Math.sin(a) * r - Math.sin(f * Math.PI) * 15,
              a + f,
              6 * (1 - f) + 2,
              b.type === "obsidian" ? "#9d757b" : "#bfc0a1",
            );
          }
          for (let i = 0; i < 6; i++) {
            const a = (i * TAU) / 6;
            line(
              g,
              [
                [b.x + Math.cos(a) * 8, b.y + Math.sin(a) * 8],
                [
                  b.x + Math.cos(a + 0.1) * b.radius * 0.5,
                  b.y + Math.sin(a + 0.1) * b.radius * 0.5,
                ],
                [b.x + Math.cos(a) * b.radius, b.y + Math.sin(a) * b.radius],
              ],
              b.type === "obsidian" ? "#c17a6b" : "#d5d1b7",
              1.4,
            );
          }
        } else if (b.type === "dream") {
          for (let i = 0; i < 5; i++) {
            const a = (i * TAU) / 5;
            feather(
              g,
              b.x + Math.cos(a) * f * b.radius,
              b.y + Math.sin(a) * f * b.radius,
              a + f,
              0.25,
              "#b5a2ca",
            );
          }
        } else if (b.type === "metal") {
          for (let i = 0; i < 4; i++)
            shard(
              g,
              b.x + (i - 1.5) * f * 9,
              b.y - f * 12,
              f + i,
              5 * (1 - f) + 1,
              "#bfd8d9",
            );
        } else if (b.type === "suds") {
          for (let i = 0; i < 4; i++) {
            const a = (i * TAU) / 4;
            oval(
              g,
              b.x + Math.cos(a) * f * 12,
              b.y + Math.sin(a) * f * 12,
              1.6,
              1.6,
              "#c7e8e0",
            );
          }
        } else {
          line(
            g,
            [
              [b.x - 4, b.y - 2],
              [b.x + 5, b.y + 2],
            ],
            "#d2bfa3",
            1.5,
          );
        }
        g.restore();
      }
      if (t.kind === "dreamcatcher" && t.lullabyUntil > time) {
        const f = (t.lullabyUntil - time) / 1.6;
        for (let i = 0; i < (low ? 4 : 8); i++) {
          const a = time + (i * TAU) / 8;
          moth(
            g,
            t.x + Math.cos(a) * (25 + (1 - f) * 45),
            t.y - 15 + Math.sin(a) * (17 + (1 - f) * 30),
            a + 0.5,
            0.4,
            time + i,
            "#c5a6c1",
          );
        }
      }
      if (t.kind === "ferrofluid" && t.blackTide?.until > time) {
        const range = game.stats(t).range;
        for (const e of game.enemies)
          if (
            !e.dead &&
            !tideSeen.has(e.id) &&
            tideSeen.size < (low ? 20 : 40) &&
            Math.hypot(e.x - t.x, e.y - t.y) < range
          ) {
            tideSeen.add(e.id);
            const surge = (time - t.blackTide.start) % 0.6;
            g.save();
            g.translate(e.x, e.y + 8);
            g.fillStyle = "#152832bb";
            g.beginPath();
            g.ellipse(0, 0, 25, 9, 0, 0, TAU);
            g.fill();
            for (let i = 0; i < 3; i++) {
              const x = -13 + i * 12,
                h = 10 + Math.sin((surge / 0.6) * Math.PI) * 20;
              poly(
                g,
                [
                  [x - 4, 0],
                  [x + 3, -h],
                  [x + 6, 0],
                ],
                grad(g, x, -h * 0.5, 5, h * 0.5, "#a3c6c8", "#1b303c"),
              );
            }
            g.restore();
          }
      }
      if (t.mimic) {
        g.save();
        g.translate(t.x, t.y - 5);
        g.scale(0.33, 0.33);
        mimic(g, time);
        g.restore();
      }
    }
    for (const e of game.enemies) {
      if (e.dreamStackUntil > time)
        for (let i = 0; i < (e.dreamStacks || 0); i++) {
          oval(g, e.x - 4 + i * 7, e.y - 24, 2, 3, "#c5accf");
        }
      if (e.dreamWake?.until > time) {
        g.save();
        g.strokeStyle = "#d1b9cf99";
        g.lineWidth = 1;
        g.beginPath();
        g.ellipse(e.x, e.y - 4, 21, 14, Math.sin(time) * 0.1, 0, TAU);
        g.stroke();
        g.restore();
      }
      if (time - (e.wakeFlashAt ?? -10) < 0.25)
        shard(g, e.x, e.y - 12, Math.PI / 2, 12, "#e2d8e4");
    }
  }
  function castBackdrop(g, game, scene, now) {
    const t = game.towers.find((t) => t.id === scene.towerId);
    if (!t) return;
    const f = root.GridCasting.progress(scene),
      reveal = clamp((f - 0.15) / 0.35, 0, 1);
    g.save();
    g.translate(t.x, t.y);
    g.globalAlpha = reveal * 0.35 * (1 - clamp((f - 0.8) / 0.2, 0, 1));
    g.translate(0, -7);
    g.scale(1.3, 1.3);
    for (const side of [-1, 1]) wing(g, side, now / 1000, 1, 6, true);
    g.restore();
  }
  function castForeground(g, game, scene, now) {
    const t = game.towers.find((t) => t.id === scene.towerId);
    if (!t) return;
    const f = root.GridCasting.progress(scene);
    g.save();
    g.translate(t.x, t.y);
    for (let i = 0; i < 14; i++) {
      const a = (i * TAU) / 14 + f * 0.8,
        r = 45 * (1 - clamp((f - 0.25) / 0.45, 0, 1)) + 16;
      shard(
        g,
        Math.cos(a) * r,
        -30 + Math.sin(a) * r * 0.8,
        a + f * 3,
        4 + f * 2,
        i % 3 ? "#bca7ad" : "#dcbea0",
      );
    }
    const burst = clamp((f - 0.65) / 0.25, 0, 1);
    if (burst) {
      g.globalAlpha = 1 - burst;
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8;
        feather(
          g,
          Math.cos(a) * burst * 100,
          Math.sin(a) * burst * 65,
          a,
          0.6,
          "#c6a19f",
        );
      }
    }
    g.restore();
  }
  const api = {
    tower,
    guardian,
    mimic,
    bellEffects,
    draw,
    divePosition,
    castBackdrop,
    castForeground,
  };
  root.GridFinalArt = api;
})(globalThis);
