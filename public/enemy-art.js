(function (root) {
  "use strict";
  const TAU = Math.PI * 2;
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
  function poly(g, p, c) {
    g.fillStyle = c;
    g.beginPath();
    p.forEach((v, i) => (i ? g.lineTo(...v) : g.moveTo(...v)));
    g.closePath();
    g.fill();
  }
  function plate(g, x, y, w, h, c) {
    const m = g.createLinearGradient(x, y, x + w, y + h);
    m.addColorStop(0, c);
    m.addColorStop(0.55, "#657b76");
    m.addColorStop(1, "#2d454c");
    box(g, x, y, w, h, m, 3);
    line(
      g,
      [
        [x + 3, y + 2],
        [x + w - 3, y + 2],
      ],
      "#c8d1bb77",
      1,
    );
  }
  function tracks(g, length, width, progress) {
    for (const side of [-1, 1]) {
      box(g, -length / 2, side * width - 4, length, 8, "#1c323b", 3);
      for (let i = 0; i < 5; i++) {
        const x = -length / 2 + 3 + (i * (length - 6)) / 4;
        disk(g, x, side * width, 2.7, "#687b76");
        const phase = progress * 0.2 + i * 0.5;
        line(
          g,
          [
            [x - Math.cos(phase) * 2, side * width - Math.sin(phase) * 2],
            [x + Math.cos(phase) * 2, side * width + Math.sin(phase) * 2],
          ],
          "#b8c8ad",
          0.7,
        );
      }
      for (let i = 0; i < 5; i++) {
        const x = -length / 2 + ((i * 7 + progress * 0.2) % length);
        line(
          g,
          [
            [x, side * width - 3],
            [x, side * width + 3],
          ],
          "#9aab9755",
          0.8,
        );
      }
    }
  }
  function bolts(g, w, h) {
    for (const x of [-w, w])
      for (const y of [-h, h]) disk(g, x, y, 1.1, "#c5c9ad");
  }
  function body(g, e, d, heading, aim, time, low) {
    if (e.kind === "boss") {
      boss(g, e, heading, aim, time, low);
      return;
    }
    if (root.GridFrontierArt.enemyKinds.includes(e.kind)) {
      root.GridFrontierArt.enemy(g, e, d, heading, aim, time, low);
      return;
    }
    if (root.GridEnemyRoster.ids.includes(e.kind)) {
      root.GridEnemyRosterArt.body(g, e, d, heading, aim, time, low);
      return;
    }
    const c = e.look?.accent || d.color || "#9eaea1",
      scale = e.look?.scale || 1,
      phase = e.progress * 0.12,
      shotAge = time - (e.lastShotAt ?? -10),
      kick = Math.max(0, 1 - shotAge / 0.18) * 3;
    g.save();
    g.rotate(heading);
    g.scale(scale, scale);
    if (e.kind === "burrower" && e.burrowUntil > time) {
      g.fillStyle = "#a58c6777";
      g.beginPath();
      g.ellipse(0, 1, 22, 11, 0, 0, TAU);
      g.fill();
      for (let i = 0; i < 4; i++)
        line(
          g,
          [
            [-18 + i * 9, 6],
            [-14 + i * 9, -3],
            [-8 + i * 9, 5],
          ],
          "#bda47e",
          1.5,
        );
      g.restore();
      return;
    }
    if (e.air) {
      if (e.kind === "aegis") {
        plate(g, -12, -10, 24, 20, c);
        for (const side of [-1, 1])
          for (const x of [-15, 15]) {
            line(
              g,
              [
                [x * 0.4, side * 5],
                [x, side * 18],
              ],
              "#9db8b6",
              3,
            );
            disk(g, x, side * 18, 7, "#314a5577");
            const a = time * 25 + x;
            line(
              g,
              [
                [x + Math.cos(a) * 5, side * 18 + Math.sin(a) * 5],
                [x - Math.cos(a) * 5, side * 18 - Math.sin(a) * 5],
              ],
              "#b6c5be",
              1.2,
            );
          }
        disk(g, 0, 0, 7, "#77aebb");
        disk(g, 0, 0, 3, "#d9f1dc");
        g.strokeStyle = "#9bd1d577";
        g.lineWidth = 1;
        g.beginPath();
        g.arc(0, 0, 27, 0, TAU);
        g.stroke();
      } else {
        const wide = e.kind === "bomber",
          stealth = e.kind === "specter";
        poly(
          g,
          [
            [-13, 0],
            [-21, -(wide ? 24 : 21)],
            [7, -10],
            [22, 0],
            [7, 10],
            [-21, wide ? 24 : 21],
          ],
          stealth ? "#5f6c83" : "#6e8988",
        );
        poly(
          g,
          [
            [-18, -(wide ? 22 : 19)],
            [-5, -10],
            [15, 0],
            [-5, -3],
          ],
          c,
        );
        poly(
          g,
          [
            [-18, wide ? 22 : 19],
            [-5, 10],
            [15, 0],
            [-5, 3],
          ],
          "#405d68",
        );
        plate(g, -17, -5, 36, 10, c);
        poly(
          g,
          [
            [11, -5],
            [25, 0],
            [11, 5],
          ],
          "#c1d1c1",
        );
        box(g, 7, -3, 8, 6, "#293f52", 2);
        line(
          g,
          [
            [9, -2],
            [13, -2],
          ],
          "#a6d1cf",
          1,
        );
        for (const side of [-1, 1]) {
          box(g, -15, side * (wide ? 14 : 11) - 3, 13, 6, "#2a414d", 2);
          box(g, -18, side * (wide ? 14 : 11) - 2, 4, 4, "#dfab6b", 1);
          line(
            g,
            [
              [-17, side * 18],
              [-6, side * 11],
            ],
            "#b6c0b066",
            1,
          );
          if (wide) {
            box(g, -7, side * 19 - 3, 9, 6, "#a79d7f", 2);
            box(g, -6, side * 19 - 2, 2, 4, "#d4b17e", 1);
          }
        }
        if (stealth) {
          poly(
            g,
            [
              [-22, -9],
              [-8, 0],
              [-22, 9],
              [-17, 0],
            ],
            "#968db7",
          );
          line(
            g,
            [
              [3, -7],
              [20, 0],
              [3, 7],
            ],
            "#bbc0dc88",
            0.8,
          );
        }
      }
    } else if (
      ["runner", "sprinter", "stalker", "shard", "courier"].includes(e.kind)
    ) {
      const fast = e.kind === "sprinter" || e.kind === "courier",
        small = e.kind === "shard";
      if (small) g.scale(0.7, 0.7);
      for (const side of [-1, 1])
        for (const xx of [-11, 10]) {
          const step = Math.sin(phase + xx * 0.12 + side) * 3;
          line(
            g,
            [
              [xx, side * 5],
              [xx - 5 + step, side * 12],
              [xx + 2 + step, side * 17],
            ],
            "#2c4650",
            4,
          );
          line(
            g,
            [
              [xx - 5 + step, side * 12],
              [xx + 2 + step, side * 17],
            ],
            "#9da995",
            1.5,
          );
        }
      plate(g, -17, -9, 30, 18, c);
      poly(
        g,
        [
          [9, -8],
          [22, 0],
          [9, 8],
        ],
        fast ? "#d6ba7a" : "#94b3a7",
      );
      box(g, 0, -4, 16, 8, "#263f4e", 3);
      box(g, 9, -2, 8, 4, e.hidden ? "#c0b1e1" : "#e5d1a3", 1);
      if (e.kind === "courier") {
        box(g, -20, -8, 10, 16, "#b69162", 2);
        line(
          g,
          [
            [-18, -6],
            [-12, 0],
            [-18, 6],
          ],
          "#d7c8a2",
          1,
        );
      }
      if (e.kind === "stalker") {
        poly(
          g,
          [
            [-12, -10],
            [6, -13],
            [14, -6],
            [-6, -5],
          ],
          "#5c6679",
        );
        line(
          g,
          [
            [-10, 7],
            [7, 11],
          ],
          "#c3b7dd",
          1,
        );
      }
      if (fast)
        for (const side of [-1, 1])
          line(
            g,
            [
              [-10, side * 10],
              [8, side * 8],
            ],
            "#ead19a",
            1.2,
          );
    } else if (e.kind === "splitter" || e.kind === "brood") {
      const big = e.kind === "brood";
      tracks(g, big ? 42 : 32, big ? 17 : 13, e.progress);
      plate(g, -22, -15, big ? 44 : 37, 30, big ? "#8f7c69" : c);
      for (let i = 0; i < (big ? 3 : 2); i++) {
        const x = -13 + i * 12;
        g.fillStyle = i % 2 ? "#c7b18a" : "#a69b8b";
        g.beginPath();
        g.ellipse(x, 0, 7, 12, 0, 0, TAU);
        g.fill();
        line(
          g,
          [
            [x - 4, -8],
            [x + 3, 8],
          ],
          "#e0ccb077",
          1,
        );
        box(g, x - 2, -6, 4, 12, "#5f6961", 2);
      }
      for (const side of [-1, 1]) box(g, 17, side * 8 - 2, 5, 4, "#dfc58e", 1);
    } else if (e.kind === "healer" || e.kind === "sapper") {
      tracks(g, 36, 14, e.progress);
      plate(g, -19, -11, 36, 22, c);
      box(g, 6, -9, 12, 18, "#34545d", 3);
      if (e.kind === "healer") {
        box(g, -13, -7, 15, 14, "#c5d2bc", 2);
        box(g, -7, -5, 3, 10, "#688e75", 1);
        box(g, -10, -2, 9, 3, "#688e75", 1);
        disk(g, -5, -14, 3, "#d1e2c2");
        line(
          g,
          [
            [-17, 10],
            [-17, 22],
          ],
          "#97ad9e",
          1,
        );
        disk(g, -17, 22, 2, "#c1d5ba");
      } else {
        disk(g, -4, 0, 9, "#314854");
        disk(g, -4, 0, 6, "#b0b7a0");
        for (let i = 0; i < 4; i++)
          line(
            g,
            [
              [-12 + i * 5, -7],
              [-12 + i * 5, 7],
            ],
            "#8f9daa",
            1,
          );
        poly(
          g,
          [
            [3, -15],
            [14, -19],
            [13, -8],
            [3, -5],
          ],
          "#adb4a1",
        );
        disk(g, 10, -12, 3, "#6e7187");
      }
    } else {
      const heavy =
          e.kind === "armored" || e.kind === "bulwark" || e.kind === "bastion",
        big = e.kind === "bulwark" || e.kind === "bastion";
      tracks(g, big ? 46 : 36, big ? 19 : 14, e.progress);
      plate(
        g,
        big ? -24 : -19,
        big ? -16 : -12,
        big ? 47 : 38,
        big ? 32 : 24,
        c,
      );
      if (e.kind === "burrower") {
        poly(
          g,
          [
            [12, -12],
            [32, 0],
            [12, 12],
          ],
          "#b5b5a0",
        );
        for (let i = 0; i < 4; i++)
          line(
            g,
            [
              [13 + i * 4, -10 + i * 2],
              [17 + i * 4, 8 - i * 2],
            ],
            "#657871",
            1.5,
          );
        box(g, -15, -7, 20, 14, "#728a80", 3);
      } else {
        g.save();
        g.rotate(aim - heading);
        g.translate(-kick, 0);
        disk(g, 0, 0, heavy ? 12 : 9, "#8d9c8b");
        box(g, -8, -7, 19, 14, "#455f62", 4);
        box(g, 6, -3, heavy ? 23 : 18, 6, "#b4bdaa", 1);
        box(g, heavy ? 27 : 22, -4, 5, 8, "#314853", 1);
        box(g, -8, -3, 8, 6, "#91aba1", 1);
        g.restore();
      }
      if (big) {
        for (const side of [-1, 1])
          box(g, -19, side * 12 - 3, 27, 6, "#9eaa92", 2);
        bolts(g, 19, 12);
      }
      if (e.kind === "shield" || e.kind === "bastion") {
        box(g, 19, -22, 8, 44, e.kind === "bastion" ? "#b4ad8d" : "#7aabba", 2);
        line(
          g,
          [
            [26, -18],
            [28, 0],
            [26, 18],
          ],
          "#d2dec8",
          2,
        );
        for (let i = 0; i < 4; i++) box(g, 20, -16 + i * 9, 4, 5, "#425e65", 1);
      }
      if (!heavy) bolts(g, 14, 8);
    }
    if (e.look?.stripe && !e.air)
      line(
        g,
        [
          [-13, -5],
          [-6, -5],
        ],
        "#e4d6b3",
        2,
      );
    g.restore();
  }
  function boss(g, e, heading, aim, time, low = false) {
    const type = e.bossType || 0,
      accent =
        e.look?.accent || root.GridDefense?.BOSSES[type]?.color || "#c6b68b",
      hot = e.phase === 2,
      age = time - (e.lastShotAt ?? -10),
      recoil = Math.max(0, 1 - age / 0.22) * 4;
    g.save();
    g.rotate(heading);
    const gun = (x, y, width, length, color = accent) => {
      g.save();
      g.translate(x, y);
      g.rotate(aim - heading);
      disk(g, 0, 0, width + 4, "#2c414a");
      plate(g, -width, -width + 1, width * 2 + 3, width * 2 - 2, color);
      box(g, 3 - recoil, -width * 0.42, length, width * 0.84, "#bac5b4", 2);
      box(g, length - recoil, -width * 0.6, 6, width * 1.2, "#304953", 1);
      box(
        g,
        length + 4 - recoil,
        -width * 0.35,
        2,
        width * 0.7,
        "#132c36",
        0.5,
      );
      line(
        g,
        [
          [7 - recoil, -width * 0.2],
          [length - 2 - recoil, -width * 0.2],
        ],
        "#e7e6c9",
        1,
      );
      g.restore();
    };
    const engine = (x, y, large = false) => {
      box(g, x - 5, y - 5, 15, 10, "#2b414b", 3);
      box(g, x - 8, y - 3, 5, 6, hot ? "#f1a66c" : "#d9b88b", 1);
      if (!low) {
        const f = (((time * 2.2 + y * 0.13) % 1) + 1) % 1;
        g.save();
        g.globalAlpha *= (1 - f) * 0.2;
        disk(
          g,
          x - 11 - f * 8,
          y - f * 3,
          2 + f * 3,
          large ? "#e1c1a2" : "#a9c1bd",
        );
        g.restore();
      }
    };
    const leg = (x, side, size, phase) => {
      const step = Math.sin(e.progress * 0.08 + phase) * 2.5;
      line(
        g,
        [
          [x, side * 12],
          [x - 8 + step, side * (size - 5)],
          [x + 3 + step, side * size],
        ],
        "#263e48",
        6,
      );
      line(
        g,
        [
          [x, side * 12],
          [x - 8 + step, side * (size - 5)],
          [x + 3 + step, side * size],
        ],
        "#849a91",
        2.5,
      );
      box(g, x + step - 1, side * size - 3, 10, 6, "#b5bca4", 2);
    };
    if (type === 2) {
      // Carrier: one fuselage, swept wings, fixed engine nacelles and missile bays.
      poly(
        g,
        [
          [-38, -5],
          [-40, -38],
          [-10, -20],
          [37, -8],
          [49, 0],
          [37, 8],
          [-10, 20],
          [-40, 38],
          [-38, 5],
        ],
        "#647f83",
      );
      for (const side of [-1, 1]) {
        poly(
          g,
          [
            [-34, side * 30],
            [-13, side * 16],
            [30, side * 5],
            [-9, side * 10],
          ],
          accent,
        );
        plate(g, -31, side * 22 - 6, 33, 12, "#7e9692");
        engine(-33, side * 22, true);
        for (let i = 0; i < 3; i++)
          box(g, -5 + i * 8, side * 13 - 3, 6, 6, "#d5c8a0", 1);
        disk(
          g,
          -26,
          side * 33,
          1.6,
          Math.sin(time * 3 + side) > 0 ? "#b5ddcb" : "#577874",
        );
      }
      plate(g, -30, -8, 66, 16, "#9aada5");
      poly(
        g,
        [
          [28, -7],
          [46, 0],
          [28, 7],
        ],
        "#b7c8bb",
      );
      box(g, 18, -5, 12, 10, "#274657", 4);
      line(
        g,
        [
          [21, -3],
          [27, -3],
        ],
        "#9dd1cf",
        1.5,
      );
      gun(-3, 0, 7, 20);
    } else if (type === 3) {
      // Brood: walking nursery with three protected crystal growth chambers.
      for (const side of [-1, 1])
        for (let i = 0; i < 3; i++) leg(-22 + i * 20, side, 32, i + side);
      poly(
        g,
        [
          [-36, -15],
          [-23, -26],
          [21, -23],
          [33, 0],
          [21, 23],
          [-23, 26],
          [-36, 15],
        ],
        "#455968",
      );
      plate(g, -28, -17, 54, 34, "#8a91a0");
      for (const [x, y, s] of [
        [-17, -10, 10],
        [-17, 10, 10],
        [5, 0, 15],
      ]) {
        disk(g, x, y, s + 3, "#354b58");
        poly(
          g,
          [
            [x - s * 0.8, y],
            [x - s * 0.3, y - s],
            [x + s * 0.5, y - s * 0.65],
            [x + s * 0.85, y],
            [x + s * 0.3, y + s],
            [x - s * 0.55, y + s * 0.6],
          ],
          accent,
        );
        line(
          g,
          [
            [x - s * 0.3, y - s],
            [x, y],
            [x + s * 0.3, y + s],
          ],
          "#eee4e9",
          1.2,
        );
        poly(
          g,
          [
            [x - s * 0.3, y - s],
            [x + s * 0.5, y - s * 0.65],
            [x, y],
          ],
          "#e0d7e0",
        );
      }
      gun(23, 0, 6, 15, "#c5b7cf");
    } else if (type === 5) {
      // Sentinel: stable four-legged cryogenic platform; crystals attach to the armor.
      for (const side of [-1, 1])
        for (const x of [-22, 20]) leg(x, side, 31, x * 0.1 + side);
      poly(
        g,
        [
          [-29, -13],
          [-14, -25],
          [19, -22],
          [31, 0],
          [19, 22],
          [-14, 25],
          [-29, 13],
        ],
        "#6f8e9a",
      );
      plate(g, -23, -15, 46, 30, "#a5bfc0");
      for (const side of [-1, 1])
        for (const x of [-17, 1, 17]) {
          poly(
            g,
            [
              [x - 6, side * 13],
              [x - 2, side * 27],
              [x + 5, side * 23],
              [x + 7, side * 13],
            ],
            "#b1d5d7",
          );
          line(
            g,
            [
              [x - 2, side * 27],
              [x + 1, side * 17],
            ],
            "#e5f3e8",
            1.4,
          );
        }
      disk(g, -11, 0, 8, "#264857");
      disk(g, -11, 0, 4 + Math.sin(time * 2) * 0.5, "#a9e3dc");
      gun(9, 0, 9, 27, "#c2d5cb");
    } else if (type === 6) {
      // Leviathan: connected armored segments with a jointed shovel jaw.
      for (let i = 4; i >= 0; i--) {
        const x = -i * 16,
          y = Math.sin(time * 2.2 - i * 0.7) * 1.6,
          w = 26 - i * 2;
        if (i) box(g, x + 9, y - 5, 12, 10, "#263d46", 3);
        for (const side of [-1, 1]) {
          const sweep = Math.sin(e.progress * 0.08 + i) * 2;
          line(
            g,
            [
              [x, y + side * w * 0.4],
              [x - 5 + sweep, y + side * w * 0.75],
            ],
            "#6b786a",
            4,
          );
          box(g, x - 8 + sweep, y + side * w * 0.75 - 2, 8, 4, "#c2b58d", 1);
        }
        plate(g, x - 11, y - w * 0.5, 25, w, i ? "#a59676" : accent);
        line(
          g,
          [
            [x - 7, y - w * 0.5 + 3],
            [x + 8, y - w * 0.5 + 3],
          ],
          "#d3c8a7",
          1,
        );
      }
      const jaw =
        2 + Math.sin(time * 2) * 1 + (e.skillWarnUntil > time ? 3 : 0);
      for (const side of [-1, 1])
        poly(
          g,
          [
            [11, side * 4],
            [34, side * (9 + jaw)],
            [29, side * 2],
          ],
          "#b8b6a0",
        );
      box(g, 11, -3, 12, 6, "#344d56", 2);
      disk(g, 11, -7, 2, "#e5c88b");
      disk(g, 11, 7, 2, "#e5c88b");
    } else if (type === 7) {
      // Regent: furnace carrier with anchored heat exchangers and one forward nozzle.
      tracks(g, 56, 25, e.progress);
      plate(g, -29, -21, 58, 42, "#817264");
      for (const side of [-1, 1]) {
        plate(g, -26, side * 15 - 5, 44, 10, "#ad9074");
        for (let x = -20; x < 16; x += 7)
          box(g, x, side * 15 - 3, 3, 6, "#3d4b4c", 1);
        engine(-30, side * 13, true);
      }
      plate(g, -17, -14, 31, 28, "#495b5b");
      box(g, -12, -10, 18, 20, "#352e2b", 3);
      const glow = 0.65 + Math.sin(time * 6) * 0.12;
      g.save();
      g.globalAlpha *= glow;
      box(g, -10, -8, 14, 16, "#e6a570", 2);
      g.restore();
      for (let y = -7; y <= 7; y += 5) box(g, -13, y, 20, 2, "#647168", 1);
      gun(14, 0, 10, 28, "#bda58a");
    } else {
      const heavy = type === 1 || type === 4;
      tracks(g, heavy ? 62 : 54, heavy ? 25 : 21, e.progress);
      plate(
        g,
        heavy ? -32 : -27,
        heavy ? -21 : -18,
        heavy ? 64 : 54,
        heavy ? 42 : 36,
        type === 1 ? "#9b8068" : accent,
      );
      for (const side of [-1, 1]) {
        plate(g, -26, side * (heavy ? 18 : 15) - 4, 45, 8, "#89998a");
        engine(-29, side * 12, type === 1);
      }
      plate(g, -21, -13, 40, 26, "#546f73");
      if (type === 4) {
        // Bastion's forward shield is physically braced to its chassis.
        line(
          g,
          [
            [15, -13],
            [29, -23],
          ],
          "#607b7b",
          5,
        );
        line(
          g,
          [
            [15, 13],
            [29, 23],
          ],
          "#607b7b",
          5,
        );
        plate(g, 27, -28, 10, 56, "#b6ae8e");
        for (const side of [-1, 1]) gun(1, side * 15, 6, 23);
        box(g, -17, -7, 13, 14, "#344d54", 3);
      } else if (type === 1) {
        for (const side of [-1, 1])
          plate(g, -11, side * 16 - 5, 25, 10, "#a99a80");
        gun(5, 0, 14, 38, "#b4a184");
        line(
          g,
          [
            [-22, -8],
            [-18, 0],
            [-22, 8],
          ],
          "#dbc49a",
          2,
        );
      } else {
        gun(4, 0, 11, 31);
        box(g, -23, -11, 12, 22, "#7d9691", 2);
        disk(g, -17, 0, 7, "#2c4854");
        line(
          g,
          [
            [-22, 0],
            [-12, 0],
          ],
          "#c2d0b6",
          2,
        );
        line(
          g,
          [
            [-17, 0],
            [-17 + Math.cos(time * 0.8) * 5, Math.sin(time * 0.8) * 5],
          ],
          "#acc6c1",
          1.3,
        );
        box(g, -20, 13, 15, 4, "#d4be86", 1);
      }
    }
    g.restore();
  }
  function bossDetail(g, e, heading, time) {
    if (e.phase !== 2) return;
    g.save();
    g.rotate(heading);
    const c = e.bossType === 5 ? "#c8edf0" : "#e7b590";
    for (const side of [-1, 1])
      line(
        g,
        [
          [-22, side * 8],
          [-18, side * 5],
          [-13, side * 7],
        ],
        c,
        1.2,
      );
    g.restore();
  }
  root.GridEnemyArt = { body, boss, bossDetail };
})(globalThis);
