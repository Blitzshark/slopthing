(function (root) {
  "use strict";
  const TAU = Math.PI * 2,
    clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  function oval(g, x, y, rx, ry, c, a = 0) {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(x, y, rx, ry, a, 0, TAU);
    g.fill();
  }
  function line(g, p, c, w = 1) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.beginPath();
    p.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q)));
    g.stroke();
  }
  function grad(g, x, y, w, h, a, b) {
    const q = g.createLinearGradient(x - w, y - h, x + w, y + h);
    q.addColorStop(0, a);
    q.addColorStop(1, b);
    return q;
  }
  function shard(g, x, y, size, a, color) {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, -size);
    g.lineTo(size * 0.48, size * 0.3);
    g.lineTo(-size * 0.4, size * 0.8);
    g.closePath();
    g.fill();
    g.strokeStyle = "#e4f4d3aa";
    g.lineWidth = 0.6;
    g.stroke();
    g.restore();
  }
  function tower(g, level, angle, time, t) {
    const work = clamp(1 - (time - (t.glassBlownAt ?? -10)) / 0.5, 0, 1);
    g.save();
    oval(g, 0, 18, 28, 9, "#142a2466");
    g.fillStyle = "#344b47";
    g.fillRect(-24, -5, 48, 26);
    g.fillStyle = "#7f9583";
    g.fillRect(-24, -8, 48, 5);
    for (const x of [-23, 23]) {
      oval(g, x, 17, 6, 9, "#253d38");
      oval(g, x, 17, 3, 5, "#9ca98c");
    }
    g.fillStyle = grad(g, -5, -9, 19, 21, "#c2aa79", "#634e3a");
    g.beginPath();
    g.moveTo(-21, 10);
    g.lineTo(-21, -17);
    g.quadraticCurveTo(-21, -30, -6, -30);
    g.quadraticCurveTo(9, -30, 10, -17);
    g.lineTo(10, 10);
    g.closePath();
    g.fill();
    g.fillStyle = "#263b35";
    g.beginPath();
    g.arc(-6, -9, 11, Math.PI, TAU);
    g.lineTo(5, 5);
    g.lineTo(-17, 5);
    g.closePath();
    g.fill();
    const heat = grad(g, -6, -3, 10, 12, "#f9dc9a", "#ac6c45");
    oval(g, -6, -3, 8, 10, heat);
    for (let i = 0; i < 4; i++) {
      const y = 3 - i * 3.5;
      g.strokeStyle = i % 2 ? "#f4c382" : "#ffdfa6";
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(-14, y);
      g.quadraticCurveTo(-6, y - 4 + Math.sin(time * 3 + i) * 2, 2, y);
      g.stroke();
    }
    line(
      g,
      [
        [-21, 10],
        [10, 10],
      ],
      "#d2ba88",
      2,
    );
    for (const x of [-19, 8])
      for (const y of [-17, 8]) oval(g, x, y, 1.3, 1.3, "#e0d2aa");
    line(
      g,
      [
        [3, -23],
        [17, -31],
        [25, -28],
        [25, -12],
      ],
      "#414f45",
      6,
    );
    line(
      g,
      [
        [3, -24],
        [17, -32],
        [25, -29],
      ],
      "#d1c5a1",
      1.6,
    );
    g.save();
    g.translate(25, -13);
    g.rotate(Math.sin(time * 0.9) * 0.08);
    oval(
      g,
      0,
      -7,
      6 + level * 0.5,
      10 + level * 0.7,
      grad(g, 0, -7, 9, 15, "#cee2bb88", "#6ab5ae33"),
    );
    line(
      g,
      [
        [-3, -15],
        [-4, -5],
        [-2, 1],
      ],
      "#e7f0d8bb",
      1,
    );
    g.restore();
    g.save();
    g.translate(0, -11);
    g.rotate(angle);
    line(
      g,
      [
        [5, 0],
        [29 + work * 3, 0],
      ],
      "#a6aa8b",
      3.5,
    );
    line(
      g,
      [
        [8, -1],
        [28 + work * 3, -1],
      ],
      "#ddd9ae",
      0.9,
    );
    oval(
      g,
      31 + work * 3,
      0,
      3 + work * 4,
      3 + work * 4,
      work ? "#f4dfaf" : "#9fb8a0",
    );
    g.restore();
    for (let i = 0; i < Math.min(5, level); i++) {
      const x = -18 + i * 8;
      g.fillStyle = ["#89b6aa", "#b3b5c2", "#bdbb81"][i % 3];
      g.fillRect(x, 12, 5, 5);
      line(
        g,
        [
          [x + 1, 12],
          [x + 3, 12],
        ],
        "#e1ebd1",
        0.6,
      );
    }
    if (level >= 3) {
      line(
        g,
        [
          [-13, -28],
          [-13, -41],
          [-5, -44],
          [2, -40],
          [2, -29],
        ],
        "#8f9f8b",
        2,
      );
      oval(g, -5, -37, 5, 5, "#a2ccbc88");
      line(
        g,
        [
          [-7, -40],
          [-8, -36],
        ],
        "#e8ebd2",
        1,
      );
    }
    if (level >= 5) {
      g.strokeStyle = "#c5c5a3";
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(-6, -13, 25, Math.PI, TAU);
      g.stroke();
      for (const s of [-1, 1])
        line(
          g,
          [
            [s * 24 - 6, -13],
            [s * 24 - 6, 6],
          ],
          "#a5bba7",
          1.4,
        );
    }
    if (level === 6) {
      shard(g, -6, -51, 7, 0, "#b9dbcc");
      for (let i = 0; i < 3; i++) oval(g, -17 + i * 11, -31, 1, 1, "#efdfb2");
    }
    g.restore();
  }
  function draw(g, game, low) {
    for (const e of game.enemies) {
      const s = e.glassShell;
      if (!s || s.until <= game.time || e.dead) continue;
      const radius = e.kind === "boss" ? 27 : e.miniboss ? 22 : 16,
        f = clamp((game.time - s.start) / 0.3, 0, 1),
        pressure = s.pressure / s.threshold;
      g.save();
      g.translate(e.x, e.y - 4);
      g.globalAlpha = f * clamp((s.until - game.time) / 0.4, 0, 1);
      g.fillStyle = grad(g, 0, 0, radius, radius, "#c5ead91f", "#9dbbc733");
      g.strokeStyle = pressure > 0.7 ? "#f1d5a0bb" : "#b6dcd6bb";
      g.lineWidth = 1.2;
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8 - Math.PI / 8,
          x = Math.cos(a) * radius,
          y = Math.sin(a) * radius * 1.15;
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.closePath();
      g.fill();
      g.stroke();
      line(
        g,
        [
          [-radius * 0.7, -radius * 0.5],
          [-radius * 0.8, radius * 0.25],
        ],
        "#ecf2d7aa",
        1.4,
      );
      for (let i = 0; i < Math.ceil(pressure * 5); i++) {
        const a = i * 2.4 + (s.start % 4),
          x = Math.cos(a) * radius * 0.8,
          y = Math.sin(a) * radius * 0.8;
        line(
          g,
          [
            [x, y],
            [x * 0.35 + 3, y * 0.4],
            [x * 0.2 - 3, y * 0.2 + 5],
          ],
          "#e2ddbaaa",
          0.8,
        );
      }
      g.restore();
    }
    for (const t of game.towers) {
      if (t.kind !== "glassblower") continue;
      for (const q of t.glassBeads || []) {
        const f = clamp((game.time - q.start) / (q.at - q.start), 0, 1),
          x = q.fromX + (q.toX - q.fromX) * f,
          y = q.fromY + (q.toY - q.fromY) * f - Math.sin(f * Math.PI) * 14;
        line(
          g,
          [
            [x - (q.toX - q.fromX) * 0.07, y - (q.toY - q.fromY) * 0.07],
            [x, y],
          ],
          "#e0bc8388",
          3,
        );
        oval(g, x, y, 5, 6, grad(g, x, y, 5, 6, "#fff0c3", "#ba9671"));
        line(
          g,
          [
            [x - 2, y - 3],
            [x - 2, y],
          ],
          "#f4f7df",
          0.7,
        );
      }
      for (const q of t.glassBursts || []) {
        if (q.until <= game.time) continue;
        const f = (game.time - q.start) / 0.55;
        g.save();
        g.globalAlpha = (1 - f) * 0.85;
        const count = low ? 7 : 14;
        for (let i = 0; i < count; i++) {
          const a = (i * TAU) / count + q.seed * 0.3,
            r = f * q.radius;
          shard(
            g,
            q.x + Math.cos(a) * r,
            q.y + Math.sin(a) * r - Math.sin(f * Math.PI) * 12,
            4 * (1 - f) + 1,
            a + f * 4,
            i % 3 ? "#b8dfcf" : "#e5c6a0",
          );
        }
        g.restore();
      }
      const c = t.glassCanopy;
      if (c?.until > game.time) {
        const radius = game.stats(t).range,
          fade = Math.min(
            1,
            (game.time - c.start) / 0.6,
            (c.until - game.time) / 0.8,
          );
        g.save();
        g.translate(t.x, t.y);
        g.globalAlpha = Math.max(0, fade) * 0.6;
        g.strokeStyle = "#c5dac3";
        g.lineWidth = 1.1;
        for (const side of [-1, 0, 1]) {
          g.beginPath();
          g.ellipse(
            0,
            -10,
            radius * (side === 0 ? 1 : 0.55),
            radius * 0.6,
            side * 0.6,
            Math.PI,
            TAU,
          );
          g.stroke();
        }
        g.strokeStyle = "#d0bfa1";
        g.beginPath();
        g.ellipse(0, 8, radius, radius * 0.35, 0, 0, TAU);
        g.stroke();
        if (!low)
          for (let i = 0; i < 8; i++) {
            const a = (i * TAU) / 8;
            shard(
              g,
              Math.cos(a) * radius * 0.8,
              -18 + Math.sin(a) * radius * 0.4,
              5,
              game.time * 0.4 + a,
              "#accdc288",
            );
          }
        g.restore();
      }
    }
  }
  root.GridGlassArt = { tower, draw };
})(globalThis);
