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
  function crack(g, points, progress, width = 1) {
    const f = clamp(progress, 0, 1) * (points.length - 1),
      count = Math.floor(f),
      p = points.slice(0, count + 1);
    if (count < points.length - 1) {
      const a = points[count],
        b = points[count + 1],
        t = f - count;
      p.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
    if (p.length < 2) return;
    line(g, p, "#281b23", width + 1.6);
    line(g, p, "#e2b47d", width * 0.55);
  }
  function stoneWing(g, side, level, fracture, release) {
    g.save();
    g.globalAlpha *= 1 - release;
    g.scale(side, 1);
    g.translate(8 + release * 13, -21 - release * 9);
    g.rotate(-0.16 - release * 0.2);
    const r = 34 + level * 2;
    g.fillStyle = grad(g, r * 0.5, -10, r, 26, "#a9ab99", "#505b56");
    g.beginPath();
    g.moveTo(0, 8);
    g.quadraticCurveTo(8, -24, r + 1, -34);
    g.lineTo(r - 4, -10);
    g.lineTo(r * 0.7, 9);
    g.lineTo(14, 18);
    g.closePath();
    g.fill();
    line(
      g,
      [
        [2, 7],
        [12, -13],
        [r - 2, -32],
      ],
      "#d2d0b9",
      1.7,
    );
    line(
      g,
      [
        [12, -13],
        [r - 5, -10],
        [r * 0.7, 9],
      ],
      "#6a7366",
      1.1,
    );
    for (let i = 0; i < 4; i++) {
      const x = 11 + i * 7;
      line(
        g,
        [
          [x, -17 + i * 2],
          [x + 4, -19 + i * 2],
        ],
        "#75807288",
        0.6,
      );
    }
    crack(
      g,
      [
        [7, 3],
        [15, -7],
        [20, -5],
        [25, -17],
        [32, -16],
        [41, -30],
      ],
      fracture,
      1.2,
    );
    crack(
      g,
      [
        [20, -5],
        [27, 0],
        [31, 8],
      ],
      fracture * 0.9,
      0.7,
    );
    g.restore();
  }
  function transformingWings(g, level, time, pose) {
    pose.wings.forEach((r, i) => {
      const side = i % 2 === 0 ? -1 : 1;
      g.save();
      if (i >= 2) {
        g.translate(0, 9);
        g.scale(0.65, 0.65);
      }
      const rest = i >= 2 ? 0.65 : 0.15;
      if (r > 0)
        wing(
          g,
          side,
          time,
          rest + (r * (1 - rest) * (pose.settle - 0.15)) / 0.85,
          level,
          true,
        );
      const fracture = clamp(
        (pose.progress - (pose.starts[i] - 0.12)) / 0.12,
        0,
        1,
      );
      if (r < 1) stoneWing(g, side, level, fracture, r);
      g.restore();
    });
  }
  function stoneShell(g, pose) {
    if (pose.stone <= 0) return;
    g.save();
    g.globalAlpha *= pose.stone;
    poly(
      g,
      [
        [-11, -28],
        [-16, -15],
        [-12, 6],
        [0, 11],
        [12, 6],
        [16, -15],
        [10, -28],
      ],
      grad(g, 0, -9, 17, 23, "#9c9f8b", "#4b5a51"),
    );
    poly(
      g,
      [
        [-11, -40],
        [-10, -28],
        [0, -21],
        [10, -28],
        [11, -40],
        [0, -46],
      ],
      grad(g, 0, -34, 13, 13, "#b4b49b", "#58675b"),
    );
    for (const side of [-1, 1])
      line(
        g,
        [
          [side * 3, -35],
          [side * 8, -36],
        ],
        "#47544c",
        1.5,
      );
    crack(
      g,
      [
        [0, -42],
        [2, -34],
        [-3, -28],
        [1, -21],
        [-2, -12],
        [4, -6],
        [1, 5],
      ],
      pose.cracks,
      1.1,
    );
    crack(
      g,
      [
        [1, -21],
        [-7, -20],
        [-13, -12],
      ],
      pose.cracks * 0.85,
      0.8,
    );
    crack(
      g,
      [
        [-2, -12],
        [7, -15],
        [14, -8],
      ],
      pose.cracks,
      0.9,
    );
    g.restore();
  }
  function bladeMesh(g, x, y, size = 1, tilt = 0, alpha = 1) {
    g.save();
    g.translate(x, y);
    g.rotate(tilt);
    g.scale(size, size);
    g.globalAlpha *= alpha;
    poly(
      g,
      [
        [-7, -40],
        [-10, -25],
        [-7, 7],
        [0, 33],
        [7, 7],
        [10, -25],
        [7, -40],
      ],
      grad(g, 0, -5, 12, 44, "#74636b", "#0d111b"),
    );
    line(
      g,
      [
        [-6, -37],
        [-7, -23],
        [-4, 5],
        [0, 28],
      ],
      "#d4bd9f",
      1.1,
    );
    line(
      g,
      [
        [7, -37],
        [7, -24],
        [4, 6],
        [0, 28],
      ],
      "#b47c76",
      1,
    );
    crack(
      g,
      [
        [1, -36],
        [-2, -25],
        [2, -15],
        [-1, -3],
        [1, 9],
        [0, 24],
      ],
      1,
      0.85,
    );
    for (const side of [-1, 1]) {
      poly(
        g,
        [
          [side * 3, -40],
          [side * 23, -49],
          [side * 16, -37],
          [side * 4, -34],
        ],
        grad(g, side * 13, -43, 14, 8, "#b5a99a", "#3f3844"),
      );
      line(
        g,
        [
          [side * 3, -38],
          [side * 19, -45],
        ],
        "#d4c1a6",
        0.8,
      );
    }
    line(
      g,
      [
        [0, -40],
        [0, -66],
      ],
      "#4d3540",
      4,
    );
    for (let i = 0; i < 5; i++)
      line(
        g,
        [
          [-2, -43 - i * 4],
          [2, -45 - i * 4],
        ],
        "#b79f89",
        0.7,
      );
    shard(g, 0, -71, 0, 6, "#cb957d");
    g.restore();
  }
  function gazeEffects(g, t, game, low) {
    const q = t.stoneGaze,
      time = game.time;
    if (!q || q.until <= time) return;
    const wind = time < q.releaseAt,
      charge = clamp((time - q.start) / (q.releaseAt - q.start), 0, 1),
      fade = clamp((q.until - time) / 0.3, 0, 1);
    g.save();
    g.globalAlpha = fade;
    for (const side of [-1, 1]) {
      const x = t.x + side * 5,
        y = t.y - 34;
      oval(g, x, y, 2 + charge * 2, 1.7 + charge, "#f1d19b");
      if (wind) {
        for (let i = 0; i < 3; i++) {
          const a = (i * TAU) / 3 + time,
            r = 7 + (1 - charge) * 9;
          line(
            g,
            [
              [x + Math.cos(a) * r, y + Math.sin(a) * r],
              [x, y],
            ],
            "#d6b78a99",
            0.8,
          );
        }
      }
    }
    if (!wind) {
      g.fillStyle = "#d8c3a10c";
      g.beginPath();
      g.moveTo(t.x, t.y - 33);
      g.arc(t.x, t.y, q.range, q.angle - 0.7, q.angle + 0.7);
      g.closePath();
      g.fill();
      const targets = q.targets
        .map((id) => game.enemies.find((e) => e.id === id && !e.dead))
        .filter(Boolean)
        .slice(0, low ? 5 : 10);
      for (const e of targets)
        for (const side of [-1, 1]) {
          const x = t.x + side * 5,
            y = t.y - 34;
          g.strokeStyle = "#b6927066";
          g.lineWidth = 4;
          g.beginPath();
          g.moveTo(x, y);
          g.quadraticCurveTo(
            (x + e.x) / 2 + side * 4,
            (y + e.y) / 2,
            e.x,
            e.y - 4,
          );
          g.stroke();
          g.strokeStyle = "#f1e4c8bb";
          g.lineWidth = 0.9;
          g.stroke();
        }
    }
    g.restore();
  }
  function verdictEffects(g, t, game, low) {
    const v = t.verdict,
      time = game.time;
    if (!v || v.until <= time) return;
    v.blades.forEach((q, i) => {
      const appear = q.final ? v.start + 2.55 : v.start + i * 0.1,
        age = time - q.at;
      if (time < appear || age > 1.05) return;
      const material = clamp((time - appear) / 0.45, 0, 1),
        fall = clamp((time - (q.at - 0.22)) / 0.22, 0, 1),
        size = q.final ? 1.65 : 1,
        lift = (q.final ? 128 : 87) * (1 - fall),
        fade = age > 0 ? clamp(1 - age / 1.05, 0, 1) : 1;
      g.save();
      g.globalAlpha = material * fade;
      oval(g, q.x, q.y + 5, q.final ? 38 : 23, q.final ? 12 : 7, "#120f2055");
      if (age < 0) {
        const a = time * 0.3 + i;
        g.strokeStyle = q.final ? "#c7958377" : "#ad839155";
        g.lineWidth = q.final ? 1.6 : 0.8;
        g.beginPath();
        g.moveTo(q.x - 20, q.y);
        g.quadraticCurveTo(
          q.x - 20 - Math.sin(a) * 8,
          q.y - lift * 0.5,
          q.x,
          q.y - lift,
        );
        g.stroke();
        g.beginPath();
        g.moveTo(q.x + 20, q.y);
        g.quadraticCurveTo(
          q.x + 20 + Math.sin(a) * 8,
          q.y - lift * 0.5,
          q.x,
          q.y - lift,
        );
        g.stroke();
        if (!low)
          for (let j = 0; j < 5; j++) {
            const ang = (j * TAU) / 5;
            shard(
              g,
              q.x + Math.cos(ang) * 25,
              q.y + Math.sin(ang) * 8,
              ang,
              2.5,
              "#b89786",
            );
          }
      }
      bladeMesh(
        g,
        q.x,
        q.y - 33 * size - lift + Math.max(0, age) * 9,
        size,
        age < 0 ? Math.sin(time + i) * 0.025 : 0,
        1,
      );
      g.restore();
    });
  }
  function verdictImpact(g, b, time, low) {
    const f = clamp((time - b.start) / (b.until - b.start), 0, 1),
      final = b.type === "verdict";
    g.save();
    g.translate(b.x, b.y);
    g.globalAlpha = 1 - f;
    if (final) {
      const flare = Math.max(0, 1 - f * 4),
        glow = g.createLinearGradient(0, -190, 0, 16);
      glow.addColorStop(0, "#b0666900");
      glow.addColorStop(0.5, "#e1bba866");
      glow.addColorStop(1, "#eed4a8bb");
      g.fillStyle = glow;
      g.beginPath();
      g.moveTo(-7, 15);
      g.lineTo(-14 * flare, -180);
      g.lineTo(14 * flare, -180);
      g.lineTo(7, 15);
      g.fill();
    }
    for (let i = 0; i < (low ? 7 : 15); i++) {
      const a = (i * TAU) / 15,
        r = Math.sqrt(f) * b.radius;
      shard(
        g,
        Math.cos(a) * r,
        Math.sin(a) * r - Math.sin(f * Math.PI) * (final ? 35 : 18),
        a + f,
        (final ? 8 : 5) * (1 - f) + 1,
        i % 3 ? "#917280" : "#e2bea0",
      );
    }
    for (let i = 0; i < (final ? 9 : 6); i++) {
      const a = (i * TAU) / (final ? 9 : 6),
        r = b.radius * (0.4 + f * 0.6);
      line(
        g,
        [
          [Math.cos(a) * 5, Math.sin(a) * 5],
          [Math.cos(a + 0.1) * r * 0.5, Math.sin(a + 0.1) * r * 0.5],
          [Math.cos(a) * r, Math.sin(a) * r],
        ],
        "#301e2c",
        3.2,
      );
      line(
        g,
        [
          [Math.cos(a) * 5, Math.sin(a) * 5],
          [Math.cos(a + 0.1) * r * 0.5, Math.sin(a + 0.1) * r * 0.5],
          [Math.cos(a) * r, Math.sin(a) * r],
        ],
        final ? "#e6ba99" : "#b77d7f",
        0.8,
      );
    }
    g.restore();
  }

  function guardian(g, level, time, t = {}, flying = false) {
    const pose = t.evolving
        ? root.GridFinale.transformationPose(t.castPose || 0)
        : null,
      regent = !!t.regent || !!(pose && pose.body > 0.12),
      open = flying
        ? 1
        : t.verdictCharging
          ? 0.15 + (t.castPose || 0) * 0.85
          : 0.15,
      breath = t.evolving ? 0 : Math.sin(time * 1.3) * 0.6;
    g.save();
    g.translate(0, breath - (flying ? 8 : 0));
    if (pose) transformingWings(g, level, time, pose);
    else {
      for (const side of [-1, 1]) wing(g, side, time, open, level, regent);
      if (regent)
        for (const side of [-1, 1]) {
          g.save();
          g.translate(0, 9);
          g.scale(0.65, 0.65);
          wing(g, side, time + 2, open + 0.5, level, true);
          g.restore();
        }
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
    if (regent && (!pose || pose.crown > 0)) {
      g.save();
      if (pose) g.globalAlpha *= pose.crown;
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
      g.restore();
    }
    if (pose) stoneShell(g, pose);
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
    const time = game.time;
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
      if (t.kind === "gargoyle") {
        gazeEffects(g, t, game, low);
        verdictEffects(g, t, game, low);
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
        if (b.until <= time || burstBudget-- <= 0) continue;
        if (["judgement", "verdict"].includes(b.type)) {
          verdictImpact(g, b, time, low);
          continue;
        }
        const f = clamp((time - b.start) / (b.until - b.start), 0, 1);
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
        } else
          line(
            g,
            [
              [b.x - 4, b.y - 2],
              [b.x + 5, b.y + 2],
            ],
            "#d2bfa3",
            1.5,
          );
        g.restore();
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
      if (e.petrifiedUntil > time) {
        g.save();
        g.translate(e.x, e.y - 6);
        g.globalAlpha = clamp((e.petrifiedUntil - time) / 0.2, 0, 1);
        for (const side of [-1, 1]) {
          shard(g, side * 14, 14, side * 0.2, 4, "#b8baa1");
          crack(
            g,
            [
              [side * 5, -11],
              [side * 7, -4],
              [side * 3, 3],
              [side * 8, 9],
            ],
            1,
            0.65,
          );
        }
        g.restore();
      }
      if (e.verdictHitUntil > time)
        shard(g, e.x, e.y - 18, Math.PI / 2, 10, "#e6bda2");
    }
  }
  function castBackdrop(g, game, scene, now) {
    const t = game.towers.find((t) => t.id === scene.towerId);
    if (!t) return;
    const f = root.GridCasting.progress(scene);
    g.save();
    g.translate(t.x, t.y);
    if (scene.kind === "verdict") {
      const size = 20 + f * 27,
        gradient = g.createRadialGradient(0, -38, 4, 0, -38, size + 12);
      gradient.addColorStop(0, "#080c19");
      gradient.addColorStop(0.72, "#211627");
      gradient.addColorStop(1, "#bb7d6b00");
      g.fillStyle = gradient;
      g.beginPath();
      g.arc(0, -38, size + 12, 0, TAU);
      g.fill();
      g.strokeStyle = "#c79c7c88";
      g.lineWidth = 1;
      g.beginPath();
      g.arc(0, -38, size, Math.PI * 0.1 + f * 0.3, Math.PI * 1.65 + f * 0.3);
      g.stroke();
    } else {
      const strength = Math.sin(f * Math.PI) * 0.4;
      g.globalAlpha = strength;
      for (const side of [-1, 1]) {
        line(
          g,
          [
            [side * 42, 18],
            [side * 45, -31],
            [side * 23, -72],
            [0, -84],
          ],
          "#9f7d7788",
          2,
        );
      }
    }
    g.restore();
  }
  function castForeground(g, game, scene, now) {
    const t = game.towers.find((t) => t.id === scene.towerId);
    if (!t) return;
    const f = root.GridCasting.progress(scene);
    g.save();
    g.translate(t.x, t.y);
    if (scene.kind === "verdict") {
      for (let i = 0; i < 5; i++) {
        const a = (i - 2) * 0.28,
          spread = 24 + f * 12;
        g.save();
        g.translate(Math.sin(a) * spread * 1.8, -48 - Math.cos(a) * 16);
        bladeMesh(g, 0, 0, 0.3, a, clamp(f * 3 - i * 0.13, 0, 1));
        g.restore();
      }
      for (let i = 0; i < 12; i++) {
        const a = (i * TAU) / 12,
          r = 55 * (1 - f) + 14;
        shard(
          g,
          Math.cos(a) * r,
          -30 + Math.sin(a) * r * 0.7,
          a + f * 2,
          2 + f * 2,
          i % 3 ? "#b28a8d" : "#d9b995",
        );
      }
    } else {
      const pose = root.GridFinale.transformationPose(f);
      pose.starts.forEach((start, i) => {
        const age = (f - start) / 0.19;
        if (age <= 0 || age >= 1) return;
        const side = i % 2 === 0 ? -1 : 1,
          lower = i >= 2,
          x = side * (lower ? 23 : 36),
          y = lower ? -17 : -35;
        g.save();
        g.globalAlpha = 1 - age;
        for (let j = 0; j < 8; j++) {
          const a = side < 0 ? Math.PI + (j - 4) * 0.24 : (j - 4) * 0.24,
            travel = age * (20 + j * 2);
          shard(
            g,
            x + Math.cos(a) * travel,
            y + Math.sin(a) * travel - age * 15 + age * age * 28,
            a + age * 3,
            4 * (1 - age) + 1,
            j % 3 ? "#899183" : "#c9c7af",
          );
        }
        g.restore();
      });
      const peel = clamp((f - 0.72) / 0.2, 0, 1);
      if (peel > 0 && peel < 1) {
        g.globalAlpha = 1 - peel;
        for (let i = 0; i < 12; i++) {
          const a = (i * TAU) / 12,
            r = 8 + peel * 38;
          shard(
            g,
            Math.cos(a) * r,
            -19 + Math.sin(a) * r + peel * peel * 12,
            a + peel * 3,
            3 * (1 - peel) + 1,
            i % 2 ? "#858e80" : "#d0c5a7",
          );
        }
      }
    }
    g.restore();
  }

  const api = {
    tower,
    guardian,
    bladeMesh,
    mimic,
    bellEffects,
    draw,
    divePosition,
    castBackdrop,
    castForeground,
  };
  root.GridFinalArt = api;
})(globalThis);
