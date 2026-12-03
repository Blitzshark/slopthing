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
  function disk(g, x, y, r, c) {
    g.fillStyle = c;
    g.beginPath();
    g.arc(x, y, Math.max(0, r), 0, TAU);
    g.fill();
  }
  function polygon(g, p, c) {
    g.fillStyle = c;
    g.beginPath();
    p.forEach((v, i) => (i ? g.lineTo(...v) : g.moveTo(...v)));
    g.closePath();
    g.fill();
  }
  function paper(g, x, y, a, time, shape, size = 1) {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.scale(size, size);
    const flap = Math.sin(time * 13) * 0.35;
    if (shape === "dragon") {
      polygon(
        g,
        [
          [-20, 0],
          [-11, -4],
          [-2, 0],
          [8, -5],
          [20, 0],
          [9, 4],
          [0, 0],
          [-10, 4],
        ],
        "#d5a4a4",
      );
      polygon(
        g,
        [
          [-8, 0],
          [-20, -17 - flap * 8],
          [6, -8],
          [9, 0],
        ],
        "#e2c0b0",
      );
      polygon(
        g,
        [
          [-8, 0],
          [-20, 17 + flap * 8],
          [6, 8],
          [9, 0],
        ],
        "#b58c9a",
      );
      line(
        g,
        [
          [-18, -14],
          [1, -2],
          [10, 0],
        ],
        "#9f7785",
        0.7,
      );
      line(
        g,
        [
          [-18, 14],
          [1, 2],
          [10, 0],
        ],
        "#e0bcaf",
        0.7,
      );
      polygon(
        g,
        [
          [14, -3],
          [13, -9],
          [18, -3],
        ],
        "#ead5b4",
      );
      disk(g, 16, -1, 1, "#453b48");
    } else if (shape === "dart") {
      polygon(
        g,
        [
          [18, 0],
          [-14, -9],
          [-6, 0],
          [-14, 9],
        ],
        "#dcdac1",
      );
      polygon(
        g,
        [
          [18, 0],
          [-6, 0],
          [-14, 9],
        ],
        "#a8b6b1",
      );
      line(
        g,
        [
          [18, 0],
          [-6, 0],
        ],
        "#667f85",
        0.7,
      );
    } else {
      polygon(
        g,
        [
          [-8, 0],
          [0, -4],
          [12, 0],
          [2, 3],
        ],
        "#d5d0b6",
      );
      polygon(
        g,
        [
          [-4, 0],
          [-12, -15 - flap * 10],
          [7, -4],
        ],
        "#f0e4c7",
      );
      polygon(
        g,
        [
          [-4, 0],
          [-12, 15 + flap * 10],
          [7, 4],
        ],
        "#a8c0bb",
      );
      polygon(
        g,
        [
          [4, 0],
          [11, -9],
          [16, -7],
          [11, -6],
          [10, 0],
        ],
        "#ece4c9",
      );
      line(
        g,
        [
          [-11, -13],
          [0, -3],
          [5, 0],
        ],
        "#c5b893",
        0.6,
      );
    }
    g.restore();
  }
  function mushroom(g, x, y, size, time, phase = 0) {
    g.save();
    g.translate(x, y);
    g.scale(size, size);
    const rise = 1 + Math.sin(time * 1.8 + phase) * 0.025;
    line(
      g,
      [
        [0, 7],
        [0, -4 * rise],
      ],
      "#b5c2aa",
      4,
    );
    const cap = g.createLinearGradient(-10, -12, 9, 1);
    cap.addColorStop(0, "#b0b9d0");
    cap.addColorStop(0.45, "#777994");
    cap.addColorStop(1, "#474b66");
    g.fillStyle = cap;
    g.beginPath();
    g.moveTo(-13, -2);
    g.bezierCurveTo(-11, -19, 8, -19, 13, -2);
    g.quadraticCurveTo(0, 5, -13, -2);
    g.fill();
    for (const [xx, yy, r] of [
      [-6, -6, 2],
      [1, -10, 2.6],
      [7, -4, 1.5],
    ])
      disk(g, xx, yy, r, "#c7ddcb");
    line(
      g,
      [
        [-9, 0],
        [8, 0],
      ],
      "#b6bed0",
      1,
    );
    g.restore();
  }
  function cannon(g, level, angle, recoil) {
    g.save();
    g.rotate(angle);
    for (const side of [-1, 1]) {
      box(g, -16, side * 19 - 5, 30, 10, "#243843", 4);
      box(g, -13, side * 19 - 2, 24, 3, "#65746d", 1);
    }
    polygon(
      g,
      [
        [-27, -17],
        [-9, -10],
        [7, -10],
        [7, 10],
        [-9, 10],
        [-27, 17],
      ],
      "#826a4d",
    );
    line(
      g,
      [
        [-25, -15],
        [-7, -8],
      ],
      "#ba956c",
      2,
    );
    line(
      g,
      [
        [-25, 15],
        [-7, 8],
      ],
      "#ba956c",
      2,
    );
    disk(g, -3, 0, 15, "#4d6262");
    disk(g, -3, 0, 11, "#a7b4a5");
    g.translate(-recoil * 6, 0);
    const tube = g.createLinearGradient(0, -10, 0, 10);
    tube.addColorStop(0, "#abc0b7");
    tube.addColorStop(0.4, "#71898a");
    tube.addColorStop(0.8, "#354f59");
    tube.addColorStop(1, "#263e4a");
    box(g, -12, -10, 43 + (level >= 3 ? 7 : 0), 20, tube, 5);
    disk(g, -10, 0, 9, "#b1b9aa");
    for (const x of [0, 15, level >= 3 ? 31 : 26])
      box(g, x, -12, 5, 24, "#3d555c", 2);
    const muzzle = level >= 3 ? 39 : 32;
    box(g, muzzle - 4, -13, 9, 26, "#b4ae8d", 2);
    box(g, muzzle, -9, 6, 18, "#203540", 3);
    line(
      g,
      [
        [muzzle, -7],
        [muzzle + 2, -7],
      ],
      "#718a8a",
      1.3,
    );
    if (level >= 4) {
      polygon(
        g,
        [
          [-4, -23],
          [13, -18],
          [13, -11],
          [-4, -11],
        ],
        "#8a9b8c",
      );
      polygon(
        g,
        [
          [-4, 23],
          [13, 18],
          [13, 11],
          [-4, 11],
        ],
        "#647e76",
      );
    }
    if (level >= 5) {
      box(g, -23, -10, 8, 20, "#545f55", 2);
      for (let i = 0; i < 3; i++) {
        disk(g, -19, -6 + i * 6, 2, "#d5b16e");
      }
    }
    for (const side of [-1, 1]) disk(g, -2, side * 15, 2, "#d2c7a6");
    g.restore();
  }
  function bee(g, x, y, a, time, royal = false, nectar = false) {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.scale(royal ? 1.25 : 1, royal ? 1.25 : 1);
    const wing = Math.abs(Math.sin(time * 48));
    g.fillStyle = "#e1f5f0bd";
    for (const side of [-1, 1]) {
      g.beginPath();
      g.ellipse(
        -2,
        side * (4 + wing * 3),
        6,
        3 + wing * 2,
        side * 0.35,
        0,
        TAU,
      );
      g.fill();
    }
    g.fillStyle = royal ? "#ffd37c" : "#e6b74e";
    g.beginPath();
    g.ellipse(0, 0, 7, 4.5, 0, 0, TAU);
    g.fill();
    line(
      g,
      [
        [-3, -3],
        [-3, 3],
      ],
      "#423829",
      2,
    );
    line(
      g,
      [
        [1, -3.5],
        [1, 3.5],
      ],
      "#423829",
      2,
    );
    disk(g, 6, -0.5, 2.5, "#343837");
    if (nectar) disk(g, -5, 4, 2.5, "#ffc252");
    if (royal)
      polygon(
        g,
        [
          [-3, -5],
          [-5, -10],
          [0, -8],
          [4, -11],
          [3, -5],
        ],
        "#ffe9ad",
      );
    g.restore();
  }
  function tower(g, d, level, angle, time, state) {
    state ||= {};
    g.save();
    if (d.id === "beekeeper") {
      box(g, -29, 15, 58, 12, "#596e61", 3);
      for (let i = 0; i < 4; i++) {
        const w = 48 - i * 5,
          y = 5 - i * 11;
        box(g, -w / 2, y, w, 13, i % 2 ? "#bb873c" : "#e2b35c", 4);
        line(
          g,
          [
            [-w / 2 + 3, y + 3],
            [w / 2 - 3, y + 3],
          ],
          "#f5d18c",
          1.4,
        );
      }
      box(g, -12, 7, 24, 7, "#4e4634", 3);
      box(g, -13, 13, 26, 3, "#f4d797", 1);
      polygon(
        g,
        [
          [-28, -25],
          [0, -42],
          [28, -25],
        ],
        "#798a64",
      );
      for (let i = 0; i < 5; i++)
        disk(
          g,
          -16 + i * 8,
          23,
          2.3,
          i < (state.nectar || 0) ? "#ffde7b" : "#6b5d41",
        );
      if (level >= 3) {
        box(g, 24, 2, 13, 22, "#b17b3b", 3);
        box(g, 23, 0, 15, 5, "#e2b967", 2);
      }
      if (level >= 5) {
        line(
          g,
          [
            [-30, 3],
            [-40, -22],
          ],
          "#8b6c49",
          3,
        );
        g.strokeStyle = "#d8e4cb";
        g.lineWidth = 1.5;
        g.beginPath();
        g.ellipse(-40, -27, 9, 13, -0.3, 0, TAU);
        g.stroke();
      }
      for (let i = 0; i < (level >= 3 ? 3 : 2); i++)
        bee(
          g,
          Math.cos(time * 1.8 + i * 3) * 28,
          -18 + Math.sin(time * 2 + i * 2) * 13,
          time + i,
          time,
          false,
          false,
        );
    } else if (d.id === "paperwright") {
      box(g, -27, 10, 54, 14, "#80624e", 3);
      line(
        g,
        [
          [-23, 12],
          [23, 12],
        ],
        "#d5b790",
        1.5,
      );
      for (const side of [-1, 1]) box(g, side * 22 - 3, 22, 6, 7, "#3b4c4c");
      for (let i = 0; i < 3; i++)
        polygon(
          g,
          [
            [-19 + i * 2, -8 + i * 3],
            [9 + i * 2, -15 + i * 3],
            [19 + i * 2, 6 + i * 3],
            [-10 + i * 2, 12 + i * 3],
          ],
          i % 2 ? "#c8c6ae" : "#e4d9b9",
        );
      line(
        g,
        [
          [-10, -7],
          [6, 4],
        ],
        "#b2a88c",
        0.8,
      );
      box(g, 16, -12, 8, 14, "#435d63", 2);
      line(
        g,
        [
          [20, -11],
          [22, -29],
        ],
        "#d9c4a4",
        1.5,
      );
      paper(
        g,
        -3,
        -10,
        -0.3,
        time,
        level >= 4 ? "dragon" : level >= 3 ? "dart" : "crane",
        0.8,
      );
      if (level >= 3) {
        box(g, -25, -5, 7, 10, "#8a9290", 1);
        disk(g, -22, -3, 2, "#ad8e82");
      }
      if (level >= 6) {
        box(g, -28, 18, 56, 3, "#ccb27f", 1);
        paper(g, 23, -19, -1, time, "crane", 0.3);
      }
    } else if (d.id === "mycelium") {
      g.fillStyle = "#3d544d";
      g.beginPath();
      g.ellipse(0, 16, 29, 14, 0, 0, TAU);
      g.fill();
      for (let i = 0; i < 7; i++) {
        const a = (i * TAU) / 7;
        line(
          g,
          [
            [0, 9],
            [Math.cos(a) * 24, 14 + Math.sin(a) * 9],
          ],
          "#8caa95",
          1.2,
        );
      }
      mushroom(g, 0, -3, 1.45, time);
      mushroom(g, -18, 10, 0.72, time, 1);
      mushroom(g, 18, 13, 0.65, time, 2);
      if (level >= 3) mushroom(g, 15, -7, 0.7, time, 3);
      if (level >= 5) {
        mushroom(g, -20, -6, 0.8, time, 4);
        for (let i = 0; i < 5; i++)
          disk(
            g,
            Math.sin(i * 4) * 22,
            8 + Math.cos(i * 3) * 9,
            1.5,
            "#b5e0bf",
          );
      }
    } else if (d.id === "scrap-magnet") {
      box(g, -25, 8, 50, 19, "#41565c", 4);
      for (let i = 0; i < 5; i++)
        line(
          g,
          [
            [-19 + i * 9, 24],
            [-16 + i * 9, 16],
          ],
          "#d1b07b",
          3,
        );
      box(g, -21, -4, 22, 20, "#8b9c8f", 3);
      box(g, -18, -1, 16, 9, "#304e59", 2);
      line(
        g,
        [
          [-4, 1],
          [5, -27],
          [23, -31],
        ],
        "#344c55",
        8,
      );
      line(
        g,
        [
          [-4, 1],
          [5, -27],
          [23, -31],
        ],
        "#b4b7a0",
        4,
      );
      line(
        g,
        [
          [23, -31],
          [23, -17],
        ],
        "#b6c0b4",
        1.5,
      );
      g.strokeStyle = "#b66d6b";
      g.lineWidth = 7;
      g.beginPath();
      g.arc(23, -9, 9, Math.PI * 0.1, Math.PI * 0.9, true);
      g.stroke();
      box(g, 12, -6, 6, 7, "#ced7c6", 1);
      box(g, 28, -6, 6, 7, "#ced7c6", 1);
      for (let i = 0; i < Math.min(5, state.scrapCharge || 0); i++)
        disk(g, -16 + i * 7, 14, 2, "#dfc58a");
      if (level >= 3)
        for (let i = 0; i < 3; i++)
          line(
            g,
            [
              [0 + i * 2, -12],
              [9 + i * 2, -12],
            ],
            "#d8a57c",
            1.4,
          );
      if (level >= 5) {
        box(g, -24, 0, 4, 14, "#c2b07e", 1);
        disk(g, -7, 4, 3, "#c2d7b8");
      }
    }
    g.restore();
  }
  function draw(g, game, low) {
    const time = game.time;
    for (const t of game.towers) {
      if (!root.GridOddities.ids.includes(t.kind)) continue;
      g.save();
      if (t.mimic) g.filter = "grayscale(1) brightness(1.4)";
      for (const f of [...(t.paperFlights || []), ...(t.metalFlights || [])]) {
        const age = time - f.start;
        if (time < f.born && f.shape === "metal") {
          if (time - f.start >= 0.45) {
            g.save();
            g.translate(f.x, f.y);
            g.rotate(time * 3 + (f.orbitIndex || 0));
            box(g, -6, -4, 12, 8, "#bfccc6", 1);
            line(
              g,
              [
                [-4, -2],
                [4, -2],
              ],
              "#f1e4bf",
              1.3,
            );
            g.restore();
          }
          continue;
        }
        if (time < f.born) {
          const v = clamp(age / (f.born - f.start), 0, 1);
          g.save();
          g.translate(t.x, t.y - 15);
          g.scale(1, Math.max(0.1, Math.abs(Math.cos(v * Math.PI * 2))));
          polygon(
            g,
            [
              [-10, -8],
              [9, -8],
              [9, 8],
              [-10, 8],
            ],
            "#e6d6b5",
          );
          line(
            g,
            [
              [-10, -8],
              [9, 8],
            ],
            "#a9b4a4",
            0.8,
          );
          g.restore();
          continue;
        }
        if (!low && f.trail.length > 1)
          line(
            g,
            f.trail.map((p) => [p.x, p.y]),
            f.shape === "metal" ? "#e3e8b8aa" : "#d9d8b633",
            f.shape === "metal" ? 3.5 : 2,
          );
        if (f.shape === "metal") {
          g.save();
          g.translate(f.x, f.y);
          g.rotate(time * 16);
          polygon(
            g,
            [
              [-6, -3],
              [4, -5],
              [7, 2],
              [-3, 5],
            ],
            "#b7c7bd",
          );
          line(
            g,
            [
              [-4, -2],
              [4, -3],
            ],
            "#e3dfc3",
            1,
          );
          g.restore();
        } else
          paper(
            g,
            f.x,
            f.y,
            f.angle,
            time,
            f.shape,
            f.shape === "dragon" ? 1.05 : 0.68,
          );
      }
      for (const c of t.colonies || []) {
        const f = clamp((time - c.start) / 0.6, 0, 1),
          fade = clamp(c.until - time, 0, 1);
        g.globalAlpha = fade;
        g.save();
        g.translate(c.x, c.y);
        g.scale(f, f);
        disk(g, 0, 3, 27, "#234838bb");
        g.strokeStyle = "#c7f8b9bb";
        g.lineWidth = 1.6;
        g.beginPath();
        g.ellipse(0, 3, 27, 16, 0, 0, TAU);
        g.stroke();
        for (let i = 0; i < 5; i++) {
          const a = (i * TAU) / 5;
          line(
            g,
            [
              [0, 5],
              [Math.cos(a) * 20, Math.sin(a) * 14 + 7],
            ],
            "#85ac9b88",
            1,
          );
        }
        mushroom(g, 0, 1, 1.25, time);
        mushroom(g, 18, 10, 0.65, time, 1);
        mushroom(g, -16, 9, 0.7, time, 2);
        g.restore();
        if (!low)
          for (let i = 0; i < 4; i++) {
            const v = (time * 0.5 + i * 0.23) % 1;
            disk(
              g,
              c.x + Math.sin(i * 4 + time) * 20,
              c.y - v * 30,
              1.2,
              "#b3d9c67a",
            );
          }
        g.globalAlpha = 1;
      }
      for (const q of t.infections || []) {
        const e = game.enemies.find((e) => e.id === q.id && !e.dead);
        if (!e) continue;
        for (let i = 0; i < (low ? 2 : 4); i++) {
          const a = time * 0.8 + (i * TAU) / 4;
          disk(
            g,
            e.x + Math.cos(a) * 18,
            e.y - 8 + Math.sin(a) * 11,
            1.6,
            "#bac9c4",
          );
        }
      }
      for (const b of t.bees || []) {
        if (b.phaseAt > time) continue;
        if (b.royal && !low)
          line(
            g,
            [
              [b.x - Math.cos(b.angle) * 18, b.y - Math.sin(b.angle) * 18],
              [b.x, b.y],
            ],
            "#ffe4a066",
            3,
          );
        bee(g, b.x, b.y, b.angle, time, b.royal, b.carrying);
      }
      if (
        t.kind === "scrap-magnet" &&
        (t.scrapCharge || 0) > 0 &&
        time - (t.salvageAt ?? -10) > 0.45
      ) {
        for (let i = 0; i < t.scrapCharge; i++) {
          const a = time * 3.5 + (i * TAU) / Math.max(3, t.scrapCharge),
            x = t.x + Math.cos(a) * 29,
            y = t.y - 12 + Math.sin(a) * 15;
          g.save();
          g.translate(x, y);
          g.rotate(a);
          box(g, -5, -3, 10, 6, "#c1cfc3", 1);
          line(
            g,
            [
              [-3, -1],
              [3, -1],
            ],
            "#f4dba3",
            1,
          );
          g.restore();
        }
      }
      if (t.magnetLock) {
        const lock = t.magnetLock,
          e = game.enemies.find((e) => e.id === lock.id && !e.dead);
        if (e) {
          const f = clamp((time - lock.start) / 0.28, 0, 1);
          for (const side of [-1, 1]) {
            g.strokeStyle =
              "#98c2bc" +
              Math.round(20 + f * 90)
                .toString(16)
                .padStart(2, "0");
            g.lineWidth = 1;
            g.beginPath();
            g.moveTo(t.x + 23, t.y - 6);
            g.quadraticCurveTo(
              (t.x + e.x) / 2 + side * 25,
              (t.y + e.y) / 2 - side * 25,
              e.x,
              e.y,
            );
            g.stroke();
          }
        }
      }
      const salvage = time - (t.salvageAt ?? -10);
      if (salvage >= 0 && salvage < 0.45 && t.salvageFrom) {
        const f = salvage / 0.45;
        for (let i = 0; i < 3; i++) {
          const x = t.salvageFrom.x + (t.x - t.salvageFrom.x) * f,
            y =
              t.salvageFrom.y +
              (t.y - t.salvageFrom.y) * f -
              Math.sin(f * Math.PI) * 18;
          box(g, x + i * 3, y + i * 4, 4, 4, "#bdc7b5", 1);
        }
      }
      g.restore();
    }
  }
  root.GridOddityArt = { tower, draw, cannon };
})(globalThis);
