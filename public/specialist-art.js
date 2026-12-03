(function (root) {
  "use strict";
  const TAU = Math.PI * 2,
    C = 48,
    clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const disk = (g, x, y, r, c) => {
    g.fillStyle = c;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  };
  const line = (g, pts, c, w = 2) => {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p)));
    g.stroke();
  };
  const box = (g, x, y, w, h, c, r = 2) => {
    g.fillStyle = c;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
  };
  function tower(g, d, level, angle, time, state) {
    g.save();
    box(g, -22, -18, 44, 37, "#344d55", 5);
    line(
      g,
      [
        [-19, 15],
        [19, 15],
      ],
      "#a6b5ad",
      2,
    );
    if (d.id === "boxer") {
      g.rotate(angle + Math.PI / 2);
      const age = time - (state?.punchAt ?? -10),
        p = age >= 0 && age < 0.23 ? Math.sin((age / 0.23) * Math.PI) : 0,
        hand = (state?.boxerHand || 0) % 2 ? 1 : -1;
      for (const side of [-1, 1]) {
        box(g, side * 9 - 4, 7, 8, 15, "#253d4b", 2);
        box(g, side * 10 - 6, 18, 12, 5, "#c5c2ac", 2);
      }
      const shirt = g.createLinearGradient(-13, -12, 12, 15);
      shirt.addColorStop(0, level >= 4 ? "#752f37" : "#a64e4d");
      shirt.addColorStop(1, "#542c38");
      box(g, -13, -11, 26, 27, shirt, 5);
      for (const side of [-1, 1]) {
        const ext = side === hand ? p * 18 : 0;
        line(
          g,
          [
            [side * 12, 0],
            [side * 19, -7 - ext * 0.35],
            [side * 14, -14 - ext],
          ],
          "#c5a187",
          7,
        );
        line(
          g,
          [
            [side * 18, -8 - ext * 0.35],
            [side * 14, -13 - ext],
          ],
          "#f1d1b0",
          3,
        );
        box(
          g,
          side * 14 - 7,
          -23 - ext,
          14,
          14,
          level >= 4 ? "#bd7370" : "#d2746b",
          5,
        );
        line(
          g,
          [
            [side * 14 - 4, -21 - ext],
            [side * 14 + 4, -21 - ext],
          ],
          "#efd2b8",
          2,
        );
      }
      disk(g, 0, -13, 9, "#caab8f");
      box(g, -10, -20, 20, 8, level >= 3 ? "#303f50" : "#793943", 3);
      box(g, -10, -17, 4, 12, "#a45a58", 2);
      box(g, 6, -17, 4, 12, "#a45a58", 2);
      line(
        g,
        [
          [-5, -13],
          [-1, -13],
        ],
        "#273d43",
        1.4,
      );
      line(
        g,
        [
          [2, -13],
          [5, -13],
        ],
        "#273d43",
        1.4,
      );
      line(
        g,
        [
          [-4, -7],
          [4, -7],
        ],
        "#ece4cd",
        2,
      );
      if (level >= 5) {
        box(g, -10, 5, 20, 5, "#d6ba7a", 1);
        disk(g, 0, 8, 4, "#f2dfae");
      }
    } else if (d.id === "corsair") {
      g.rotate(angle + Math.PI / 2);
      const age = time - (state?.weaponAt ?? -10),
        swing = age >= 0 && age < 0.38 ? Math.sin((age / 0.38) * Math.PI) : 0;
      box(g, -12, -12, 24, 29, "#284c65", 4);
      line(
        g,
        [
          [-8, -7],
          [-7, 11],
          [7, 11],
          [8, -7],
        ],
        "#c7c49c",
        2,
      );
      box(g, -11, 6, 22, 5, "#4d3f39", 1);
      disk(g, 0, 8, 3, "#ddc184");
      for (const side of [-1, 1]) {
        box(g, side * 9 - 4, 14, 8, 9, "#263a49", 2);
        disk(g, side * 7, -14, 5, "#d2b494");
      }
      disk(g, 0, -13, 8, "#c8b196");
      box(g, -11, -22, 22, 8, "#37576d", 3);
      line(
        g,
        [
          [-16, -17],
          [15, -17],
        ],
        "#d5d2b7",
        2,
      );
      disk(g, 0, -18, 2, "#b9e6e4");
      box(g, -23, -4, 9, 22, "#3d5c68", 3);
      box(g, -22, -2, 7, 13, "#8fd5da", 2);
      line(
        g,
        [
          [-20, 17],
          [-14, 12],
        ],
        "#91dce1",
        3,
      );
      g.save();
      g.translate(13, 0);
      g.rotate((state?.waterWeapon === "water" ? 0 : swing * 0.85) - 0.2);
      line(
        g,
        [
          [0, 10],
          [0, -19],
        ],
        "#a9b9a9",
        3,
      );
      if (level >= 4) {
        for (const x of [-5, 0, 5]) {
          line(
            g,
            [
              [x, -19],
              [x, -29 - (x === 0 ? 4 : 0)],
            ],
            "#dfd6ab",
            2,
          );
          line(
            g,
            [
              [0, -14],
              [x, -19],
            ],
            "#c6d7d2",
            2,
          );
        }
      } else {
        g.fillStyle = "#cbdcd6";
        g.beginPath();
        g.moveTo(-2, -21);
        g.quadraticCurveTo(12, -24, 8, -33);
        g.quadraticCurveTo(5, -27, 0, -26);
        g.closePath();
        g.fill();
        line(
          g,
          [
            [-5, -15],
            [5, -15],
          ],
          "#d6bf82",
          2,
        );
      }
      g.restore();
      box(g, -19, -14, 10, 16, "#536f79", 2);
      box(g, -16, -28, 5, 20, "#c9e6e5", 1);
      box(g, -19, -27, 11, 5, "#74d9e3", 2);
      if (level >= 6) {
        line(
          g,
          [
            [-14, -24],
            [-4, -29],
            [0, -25],
            [4, -29],
            [14, -24],
          ],
          "#d6bb7f",
          2,
        );
      }
    } else if (d.id === "echo-forge") {
      box(g, -18, -13, 36, 28, "#243b4c", 4);
      for (const side of [-1, 1]) {
        box(g, side * 16 - 4, -21, 8, 38, "#a1a1aa", 2);
        line(
          g,
          [
            [side * 16, -17],
            [side * 16, 13],
          ],
          "#d7c8ee",
          2,
        );
      }
      box(g, -10, -17, 20, 27, "#625a7b", 3);
      for (let i = 0; i < 4; i++) box(g, -7, -13 + i * 6, 14, 3, "#c4b8db", 1);
      disk(g, 0, -1, 8, "#293d52");
      disk(g, 0, -1, 5, "#d6c2e8");
      disk(g, -2, -3, 2, "#f3e8ff");
      for (let i = 0; i < 3; i++) {
        box(g, -13 + i * 10, 15, 6, 5, "#89819e", 1);
      }
      if (level >= 4) {
        line(
          g,
          [
            [-20, -23],
            [-10, -28],
            [10, -28],
            [20, -23],
          ],
          "#e0d6b3",
          2,
        );
      }
      if (level >= 6) {
        disk(g, -16, -22, 4, "#d4e1c5");
        disk(g, 16, -22, 4, "#d4e1c5");
      }
    }
    g.restore();
  }
  function reaper(g, d, level, angle, time, t) {
    const winding = t?.reapCutAt > time,
      f = winding
        ? clamp((time - t.reapStartAt) / (t.reapCutAt - t.reapStartAt), 0, 1)
        : 0,
      age = time - (t?.swingStartAt ?? -10),
      slash = age >= 0 && age < 0.5 ? Math.sin((age / 0.5) * Math.PI) : 0;
    g.save();
    box(g, -20, -15, 40, 34, "#263e42", 4);
    g.rotate(angle + Math.PI / 2);
    for (const side of [-1, 1]) {
      box(g, side * 9 - 4, 13, 8, 10, "#1a2a34", 2);
      line(
        g,
        [
          [side * 12, -7],
          [side * (22 + Math.sin(time * 2) * 2), 15],
          [side * 10, 24],
        ],
        "#243542",
        5,
      );
    }
    const cloth = g.createLinearGradient(-16, -22, 16, 20);
    cloth.addColorStop(0, "#42525a");
    cloth.addColorStop(0.4, "#182932");
    cloth.addColorStop(1, "#0e202a");
    g.fillStyle = cloth;
    g.beginPath();
    g.moveTo(0, -28);
    g.bezierCurveTo(-25, -21, -16, 0, -23, 21);
    g.lineTo(-13, 16);
    g.lineTo(-7, 25);
    g.lineTo(1, 18);
    g.lineTo(9, 25);
    g.lineTo(15, 16);
    g.lineTo(23, 20);
    g.bezierCurveTo(16, -3, 24, -20, 0, -28);
    g.fill();
    line(
      g,
      [
        [-14, -12],
        [-9, 2],
        [-12, 16],
      ],
      "#546968",
      1,
    );
    line(
      g,
      [
        [13, -14],
        [8, 1],
        [11, 17],
      ],
      "#3e5a5b",
      1,
    );
    g.fillStyle = "#0b1a22";
    g.beginPath();
    g.ellipse(0, -12, 11, 14, 0, 0, TAU);
    g.fill();
    line(
      g,
      [
        [-10, -15],
        [-7, -23],
        [0, -27],
        [8, -21],
        [11, -13],
      ],
      "#788b82",
      1.5,
    );
    g.fillStyle = "#d6d6bf";
    g.beginPath();
    g.moveTo(-7, -19);
    g.bezierCurveTo(-11, -13, -6, -7, -5, -4);
    g.lineTo(5, -4);
    g.bezierCurveTo(7, -9, 11, -15, 6, -19);
    g.quadraticCurveTo(0, -23, -7, -19);
    g.fill();
    for (const side of [-1, 1]) {
      disk(g, side * 4, -14, 2.8, "#27383c");
      disk(g, side * 4, -14, winding ? 2 : 1.1, "#b8f3dd");
      line(
        g,
        [
          [side * 10, -4],
          [side * 18, -2],
          [side * 19, 5],
        ],
        "#9ba693",
        3,
      );
    }
    g.fillStyle = "#26373b";
    g.beginPath();
    g.moveTo(0, -12);
    g.lineTo(-2, -8);
    g.lineTo(2, -8);
    g.fill();
    for (let i = 0; i < 4; i++) box(g, -4 + i * 2, -6, 1.2, 3, "#9da98f", 0);
    line(
      g,
      [
        [-10, 3],
        [0, 7],
        [10, 3],
      ],
      "#aab19a",
      1.5,
    );
    disk(g, 0, 7, 3, "#85c6b5");
    if (level >= 3)
      for (const side of [-1, 1]) {
        g.fillStyle = "#8f9e91";
        g.beginPath();
        g.moveTo(side * 9, -6);
        g.lineTo(side * 23, -15);
        g.lineTo(side * 19, 1);
        g.closePath();
        g.fill();
      }
    g.save();
    g.rotate(winding ? -0.65 - f * 0.85 : slash * 0.95 - 0.15);
    line(
      g,
      [
        [13, 21],
        [13, -30],
      ],
      "#6d6b55",
      3,
    );
    line(
      g,
      [
        [14, 15],
        [14, -24],
      ],
      "#b1b69c",
      1,
    );
    for (let i = 0; i < 5; i++)
      line(
        g,
        [
          [11, -8 - i * 4],
          [15, -6 - i * 4],
        ],
        "#c3d4ba",
        1,
      );
    g.fillStyle = level >= 4 ? "#cbddd3" : "#aabdb6";
    g.beginPath();
    g.moveTo(10, -29);
    g.bezierCurveTo(-4, -40, -23, -28, -29, -12);
    g.bezierCurveTo(-17, -23, -4, -27, 13, -23);
    g.closePath();
    g.fill();
    g.strokeStyle = winding ? "#ecfff1" : "#acdcca";
    g.lineWidth = winding ? 2.4 : 1.2;
    g.beginPath();
    g.moveTo(10, -29);
    g.bezierCurveTo(-4, -40, -23, -28, -29, -12);
    g.stroke();
    disk(g, 13, -25, 3, "#bce8d3");
    g.restore();
    if (level >= 6) {
      line(
        g,
        [
          [-8, -24],
          [-11, -31],
          [-4, -27],
          [0, -33],
          [4, -27],
          [11, -31],
          [8, -24],
        ],
        "#becbb7",
        1.6,
      );
      disk(g, -17, 10, 4, "#6da897");
      disk(g, -17, 10, 2, "#c1f5da");
    }
    g.restore();
  }
  function tentacle(g, x, y, tx, ty, width, time, low) {
    const dx = tx - x,
      dy = ty - y,
      curve = Math.sin(time * 0.8 + x * 0.01) * 20;
    g.lineCap = "round";
    g.strokeStyle = "#223c55";
    g.lineWidth = width + 5;
    g.beginPath();
    g.moveTo(x, y);
    g.bezierCurveTo(
      x + dx * 0.05 - curve,
      y + dy * 0.6 - 40,
      tx - dx * 0.35 + curve,
      ty - 45,
      tx,
      ty,
    );
    g.stroke();
    g.strokeStyle = "#4b8c9c";
    g.lineWidth = width;
    g.stroke();
    if (!low) {
      g.strokeStyle = "#83b8b4";
      g.lineWidth = Math.max(1, width * 0.2);
      g.stroke();
    }
    for (let i = 1; i < (low ? 4 : 7); i++) {
      const f = i / (low ? 4 : 7),
        px = x + dx * f + Math.sin(f * Math.PI) * curve,
        py = y + dy * f - Math.sin(f * Math.PI) * 34;
      disk(g, px, py, Math.max(1, width * 0.18) * (1 - f * 0.5), "#c9c4ab");
    }
    disk(g, tx, ty, width * 0.36, "#84b5b8");
  }
  function draw(g, game, low) {
    for (const t of game.towers) {
      if (t.kind === "boxer" && game.time - (t.punchAt ?? -10) < 0.23) {
        const e = game.enemies.find((e) => e.id === t.punchTarget),
          f = clamp((game.time - t.punchAt) / 0.23, 0, 1);
        if (e) {
          g.save();
          g.globalAlpha = Math.sin(f * Math.PI) * 0.8;
          const x = t.x + (e.x - t.x) * Math.min(1, f * 2),
            y = t.y + (e.y - t.y) * Math.min(1, f * 2);
          line(
            g,
            [
              [t.x, t.y],
              [x, y],
            ],
            "#e6b39c66",
            5,
          );
          disk(g, x, y, 7, "#d98d7e");
          line(
            g,
            [
              [x - 4, y - 3],
              [x + 4, y - 3],
            ],
            "#f9e3bf",
            2,
          );
          g.restore();
        }
      }
      if (
        t.kind === "boxer" &&
        game.time - (t.punchImpact?.time ?? -10) < 0.18
      ) {
        const p = t.punchImpact,
          f = (game.time - p.time) / 0.18;
        g.save();
        g.globalAlpha = 1 - f;
        for (let i = 0; i < 5; i++) {
          const a = (i * TAU) / 5;
          line(
            g,
            [
              [p.x + Math.cos(a) * 5, p.y + Math.sin(a) * 5],
              [
                p.x + Math.cos(a) * (10 + f * 13),
                p.y + Math.sin(a) * (10 + f * 13),
              ],
            ],
            "#fff0ce",
            1.5,
          );
        }
        g.restore();
      }
      if (
        t.kind === "corsair" &&
        t.waterWeapon !== "water" &&
        game.time - (t.weaponAt ?? -10) < 0.4
      ) {
        const f = (game.time - t.weaponAt) / 0.4,
          r = C * (t.level >= 4 ? 2.2 : 1.6);
        g.save();
        g.translate(t.x, t.y);
        g.rotate(t.angle);
        g.globalAlpha = Math.sin(f * Math.PI) * 0.8;
        if (t.level >= 4) {
          for (const side of [-1, 0, 1])
            line(
              g,
              [
                [18, side * 4],
                [r * Math.sin(f * Math.PI), side * 10],
              ],
              "#d6ebd7",
              2,
            );
        } else {
          g.strokeStyle = "#d0ebe4";
          g.lineWidth = 4;
          g.beginPath();
          g.arc(0, 0, r * 0.8, -1 + f * 1.5, -0.5 + f * 1.5);
          g.stroke();
        }
        g.restore();
      }
      if (t.kind === "echo-forge") {
        const gate = t.echoGate;
        if (gate) {
          for (const [index, progress] of [gate.start, gate.end].entries()) {
            const p = root.GridDefense.position(
              game.arena,
              gate.lane,
              progress,
            );
            g.save();
            g.translate(p.x, p.y);
            g.rotate(p.angle);
            for (const side of [-1, 1]) {
              box(g, -6, side * 23 - 4, 12, 8, "#6c637e", 2);
              disk(g, 0, side * 23, 3, index ? "#e6cf9c" : "#c7b5e8");
            }
            line(
              g,
              [
                [0, -22],
                [0, 22],
              ],
              index ? "#dfc7a45c" : "#b8a5de66",
              2,
            );
            g.restore();
          }
          const f = (game.time - (t.echoScanAt ?? -10)) / 0.65;
          if (f >= 0 && f < 1) {
            const p = root.GridDefense.position(
              game.arena,
              gate.lane,
              gate.start + (gate.end - gate.start) * f,
            );
            g.save();
            g.translate(p.x, p.y);
            g.rotate(p.angle);
            g.globalAlpha = Math.sin(f * Math.PI);
            line(
              g,
              [
                [0, -24],
                [0, 24],
              ],
              "#e3cef2",
              3,
            );
            g.restore();
          }
        }
        if (game.time - (t.echoBurst?.time ?? -10) < 0.7) {
          const b = t.echoBurst,
            f = (game.time - b.time) / 0.7;
          g.save();
          g.globalAlpha = 1 - f;
          g.strokeStyle = "#d4bee8";
          g.lineWidth = 3;
          g.beginPath();
          g.arc(b.x, b.y, 5 + f * 50, 0, TAU);
          g.stroke();
          g.lineWidth = 1;
          g.strokeRect(
            b.x - 12 - f * 10,
            b.y - 17 - f * 10,
            24 + f * 20,
            34 + f * 20,
          );
          g.restore();
        }
      }
      const k = t.kraken;
      if (!k || k.until <= game.time) continue;
      const p = root.GridDefense.position(game.arena, k.lane, k.progress),
        rise = clamp((game.time - k.start) / 0.8, 0, 1);
      g.save();
      g.globalAlpha = 0.18 * rise;
      g.fillStyle = "#203858";
      g.beginPath();
      g.ellipse(p.x, p.y, C * 2.8, C * 1.15, 0, 0, TAU);
      g.fill();
      g.restore();
      for (const side of [-1, 1]) {
        const reach = Math.sin(game.time * 2 + side) * 18;
        tentacle(
          g,
          p.x + side * 90,
          p.y + 25,
          p.x + side * 55 + reach,
          p.y - 35 * rise,
          13 * rise,
          game.time + side,
          low,
        );
      }
      const next = root.GridDefense.position(
        game.arena,
        k.lane,
        clamp(
          k.progress + (((k.slams || 0) % 3) - 1) * C * 1.35,
          0,
          game.arena.paths[k.lane].total,
        ),
      );
      if (k.slamAt - game.time < 0.45) {
        g.strokeStyle = "#9adce3";
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(next.x, next.y, C * 1.15, C * 0.55, 0, 0, TAU);
        g.stroke();
      }
      if (k.slamPoint && game.time - k.slamPoint.time < 0.7) {
        const s = k.slamPoint,
          f = (game.time - s.time) / 0.7;
        for (const side of [-1, 1])
          tentacle(
            g,
            s.x + side * 65,
            s.y + 30,
            s.x + side * 8,
            s.y - Math.sin(f * Math.PI) * 12,
            18 * (1 - f * 0.55),
            game.time,
            low,
          );
        g.save();
        g.globalAlpha = 1 - f;
        g.strokeStyle = "#ceeff0";
        g.lineWidth = 4;
        g.beginPath();
        g.ellipse(s.x, s.y, 10 + f * 65, 5 + f * 25, 0, 0, TAU);
        g.stroke();
        g.restore();
      }
      for (const grab of k.grabs) {
        if (grab.done) continue;
        const f = clamp(
            (game.time - grab.start) / (grab.end - grab.start),
            0,
            1,
          ),
          lift = grab.heavy ? 12 : 44,
          up = Math.sin((Math.min(1, f / 0.3) * Math.PI) / 2) * lift,
          shake = f > 0.3 ? Math.sin(game.time * 38) * 3 : 0;
        for (const side of [-1, 1])
          tentacle(
            g,
            grab.x + side * 30,
            grab.y + 16,
            grab.x + side * (5 - 3 * clamp((f - 0.75) * 4, 0, 1)) + shake,
            grab.y - up,
            grab.heavy ? 10 : 8,
            game.time + side,
            low,
          );
      }
      for (const b of k.bursts) {
        const age = game.time - b.time;
        if (age > 0.7) continue;
        const f = age / 0.7;
        g.save();
        g.globalAlpha = 1 - f;
        for (let i = 0; i < (low ? 6 : 14); i++) {
          const a = i * 2.4,
            r = 8 + f * (20 + (i % 4) * 8);
          disk(
            g,
            b.x + Math.cos(a) * r,
            b.y - 20 + Math.sin(a) * r + f * f * 20,
            (1 - f) * (2 + (i % 3)),
            b.heavy ? "#8ed1d2" : "#b85060",
          );
        }
        g.restore();
      }
    }
  }
  function reaping(g, game, low) {
    for (const t of game.towers) {
      if (t.kind !== "reaper" || !(t.reapVisualUntil > game.time)) continue;
      const winding = t.reapCutAt > game.time,
        r = t.reapRadius || C * 3.5;
      g.save();
      g.translate(t.x, t.y);
      if (winding) {
        const f = clamp(
          (game.time - t.reapStartAt) / (t.reapCutAt - t.reapStartAt),
          0,
          1,
        );
        g.fillStyle = "#0a182d33";
        g.beginPath();
        g.arc(0, 0, r * 0.8, 0, TAU);
        g.fill();
        g.strokeStyle = "#97c7b8";
        g.lineWidth = 1 + f;
        g.beginPath();
        g.ellipse(0, 8, 28 + f * 12, 13 + f * 8, 0, 0, TAU);
        g.stroke();
        for (let i = 0; i < (low ? 4 : 10); i++) {
          const a = (i * TAU) / 10 + game.time * 0.8,
            rr = (1 - f) * r * 0.65 + 28;
          disk(
            g,
            Math.cos(a) * rr,
            Math.sin(a) * rr * 0.7 - f * 18,
            1 + f * 2,
            "#b8ead5",
          );
        }
        g.rotate(t.angle);
        g.setLineDash([5, 9]);
        g.strokeStyle = "#95c5b97d";
        g.lineWidth = 1.4;
        g.beginPath();
        g.arc(0, 0, r, -1.25, 1.25);
        g.stroke();
        g.setLineDash([]);
        line(
          g,
          [
            [18, -10],
            [r * 0.7, -5],
            [r * 0.9, 0],
          ],
          "#e1f3d4",
          1.2 + f * 3,
        );
      } else {
        const f = clamp(
          (game.time - (t.reaperImpactAt ?? game.time)) / 0.9,
          0,
          1,
        );
        g.rotate(t.angle);
        g.globalAlpha = 1 - f;
        for (const [w, c, scale] of [
          [20, "#30475470", 0.82],
          [8, "#93c9bd", 0.88],
          [2, "#f0ffe8", 0.93],
        ]) {
          g.strokeStyle = c;
          g.lineWidth = w * (1 - f * 0.75);
          g.beginPath();
          g.arc(0, 0, r * scale, -1.5 + f * 2.8, -0.55 + f * 2.8);
          g.stroke();
        }
        if (!low)
          for (let i = 0; i < 14; i++) {
            const a = -1.3 + i * 0.19,
              rr = r * (0.4 + f * 0.7);
            line(
              g,
              [
                [Math.cos(a) * rr, Math.sin(a) * rr],
                [Math.cos(a) * (rr + 12), Math.sin(a) * (rr + 12)],
              ],
              "#cce7d8",
              1,
            );
          }
      }
      g.restore();
    }
  }
  root.GridSpecialArt = { tower, reaper, draw, reaping };
})(globalThis);
