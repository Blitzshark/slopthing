(function (root) {
  "use strict";
  const D = root.TideData,
    W = root.TideWorld,
    TAU = Math.PI * 2,
    clamp = W.clamp;
  const fishColors = {
    silver: ["#bed2ce", "#627f8b", "#edf1db"],
    olive: ["#a5b69a", "#506c69", "#d4d4a9"],
    blue: ["#8cb7c6", "#3c687d", "#d9e5d3"],
    rust: ["#c98e70", "#785452", "#edc09a"],
    gold: ["#dec17c", "#97784b", "#fff0ad"],
    teal: ["#87c9bf", "#3f858c", "#cff0d3"],
    lilac: ["#b8abc9", "#6a729d", "#e6dcea"],
    copper: ["#bf9c75", "#746c60", "#e5cba2"],
    pink: ["#cea6b0", "#936c86", "#f1d7cd"],
    sand: ["#cabe99", "#7d8c85", "#e9dfb7"],
    yellow: ["#e2ce87", "#9c9e70", "#fff1c4"],
    coral: ["#d6a283", "#987575", "#f4d5ae"],
  };
  function poly(c, pts, color) {
    c.fillStyle = color;
    c.beginPath();
    pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)));
    c.closePath();
    c.fill();
  }
  function line(c, pts, color, w = 1) {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.beginPath();
    pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)));
    c.stroke();
  }
  function oval(c, x, y, rx, ry, color, a = 0) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), a, 0, TAU);
    c.fill();
  }
  function box(c, x, y, w, h, color, r = 3) {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  }
  const halo = new Map();
  function glow(c, x, y, r, color) {
    let can = halo.get(color);
    if (!can) {
      can = document.createElement("canvas");
      can.width = can.height = 96;
      const g = can.getContext("2d"),
        a = g.createRadialGradient(48, 48, 0, 48, 48, 48);
      a.addColorStop(0, color);
      a.addColorStop(1, color.slice(0, 7) + "00");
      g.fillStyle = a;
      g.fillRect(0, 0, 96, 96);
      halo.set(color, can);
    }
    c.drawImage(can, x - r, y - r, r * 2, r * 2);
  }
  function fish(
    c,
    f,
    x,
    y,
    scale = 1,
    t = 0,
    variant = "standard",
    shadow = false,
  ) {
    if (f.id === "last-lantern") f = { ...f, shape: "angler" };
    if (f.id === "iron-leviathan") f = { ...f, shape: "perch" };
    const colors =
      f.id === "last-lantern"
        ? ["#879f9b", "#344f63", "#f2df9f"]
        : fishColors[f.color] || fishColors.silver;
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    const [light, dark, cream] = shadow
      ? ["#182d3e", "#182d3e", "#182d3e"]
      : variant === "gilded"
        ? ["#e4c57f", "#9b854e", "#fff0b6"]
        : colors;
    if (variant === "luminous" && !shadow) glow(c, 0, 0, 72, "#9ee6d344");
    if (["crab", "shell", "jelly", "squid", "ray"].includes(f.shape)) {
      if (f.shape === "crab") {
        for (const side of [-1, 1]) {
          for (let i = 0; i < 3; i++) {
            const yy = -5 + i * 9;
            line(
              c,
              [
                [side * 13, yy],
                [side * (25 + Math.sin(t * 3 + i) * 2), yy + 6],
                [side * 30, yy + 15],
              ],
              dark,
              3,
            );
            line(
              c,
              [
                [side * 13, yy - 1],
                [side * 25, yy + 5],
              ],
              light,
              1,
            );
          }
          line(
            c,
            [
              [side * 12, -10],
              [side * 25, -21],
              [side * 30, -22],
            ],
            dark,
            6,
          );
          oval(c, side * 32, -26, 9, 12, light, side * 0.5);
          line(
            c,
            [
              [side * 33, -34],
              [side * 31, -24],
            ],
            dark,
            2,
          );
        }
        oval(c, 0, 0, 22, 18, dark);
        oval(c, 0, -3, 20, 15, light);
        for (let i = 0; i < 5; i++)
          oval(c, -12 + i * 6, -7 + (i % 2) * 8, 1.6, 1.6, cream);
        line(
          c,
          [
            [-8, -12],
            [-9, -20],
          ],
          dark,
          3,
        );
        line(
          c,
          [
            [8, -12],
            [9, -20],
          ],
          dark,
          3,
        );
        oval(c, -9, -21, 3, 3, cream);
        oval(c, 9, -21, 3, 3, cream);
        oval(c, -9, -22, 1.4, 1.4, "#17303b");
        oval(c, 9, -22, 1.4, 1.4, "#17303b");
      } else if (f.shape === "shell") {
        for (let i = 0; i < 6; i++) {
          const a = i * 0.6;
          line(
            c,
            [
              [8, 12],
              [19 + Math.sin(t * 2 + a) * 7, 14 + i * 3],
              [30 + Math.sin(t * 2 + a + 1) * 7, 20 + i * 3],
            ],
            light,
            2,
          );
        }
        oval(c, -3, -2, 25, 25, dark);
        oval(c, -4, -4, 23, 23, light);
        c.strokeStyle = cream;
        c.lineWidth = 2;
        c.beginPath();
        for (let i = 0; i < 100; i++) {
          const a = i * 0.13,
            r = 0.5 + i * 0.21;
          c.lineTo(-4 + Math.cos(a) * r, -4 + Math.sin(a) * r);
        }
        c.stroke();
        oval(c, 12, 14, 4, 3, cream);
        oval(c, 13, 14, 2, 2, "#17303b");
      } else if (f.shape === "jelly") {
        for (let i = 0; i < 7; i++) {
          const xx = -20 + i * 6;
          line(
            c,
            [
              [xx, 7],
              [xx + Math.sin(t * 2 + i) * 6, 25],
              [xx + Math.sin(t * 2 + i + 1) * 8, 43],
            ],
            i % 2 ? light : cream,
            1.5,
          );
        }
        if (!shadow) glow(c, 0, 0, 55, light + "33");
        oval(c, 0, -3, 29, 22, light);
        oval(c, 0, 9, 27, 9, cream);
        oval(c, -7, -8, 10, 5, cream);
        for (let i = 0; i < 5; i++)
          oval(c, -18 + i * 9, 7 + Math.sin(i) * 2, 2, 3, dark);
      } else if (f.shape === "squid") {
        for (let i = 0; i < 8; i++)
          line(
            c,
            [
              [-17 + i * 5, 11],
              [-22 + i * 6 + Math.sin(t * 2 + i) * 4, 28],
              [-21 + i * 6 + Math.sin(t * 2 + i + 1) * 7, 43],
            ],
            i % 2 ? dark : light,
            3,
          );
        c.fillStyle = light;
        c.beginPath();
        c.moveTo(0, -37);
        c.bezierCurveTo(-35, -15, -27, 18, 0, 18);
        c.bezierCurveTo(27, 18, 35, -15, 0, -37);
        c.fill();
        poly(
          c,
          [
            [-14, -24],
            [-31, -8],
            [-18, 3],
          ],
          dark,
        );
        poly(
          c,
          [
            [14, -24],
            [31, -8],
            [18, 3],
          ],
          dark,
        );
        oval(c, -8, 7, 6, 7, cream);
        oval(c, 8, 7, 6, 7, cream);
        oval(c, -7, 8, 2, 4, "#18303b");
        oval(c, 7, 8, 2, 4, "#18303b");
        line(
          c,
          [
            [-3, -27],
            [-5, -7],
          ],
          cream,
          2,
        );
      } else {
        const flap = Math.sin(t * 2) * 3;
        c.fillStyle = light;
        c.beginPath();
        c.moveTo(0, -24);
        c.bezierCurveTo(-13, -15, -40, -12 - flap, -42, 8 + flap);
        c.bezierCurveTo(-20, 18, -13, 23, 0, 18);
        c.bezierCurveTo(13, 23, 20, 18, 42, 8 + flap);
        c.bezierCurveTo(40, -12 - flap, 13, -15, 0, -24);
        c.fill();
        line(
          c,
          [
            [0, 12],
            [3, 36],
            [Math.sin(t) * 9, 56],
          ],
          dark,
          3,
        );
        line(
          c,
          [
            [-28, 3],
            [-10, 5],
            [0, 16],
            [10, 5],
            [28, 3],
          ],
          dark + "77",
          1,
        );
        oval(c, -7, -11, 3, 4, cream);
        oval(c, 7, -11, 3, 4, cream);
        oval(c, -7, -12, 1.5, 2, "#17303b");
        oval(c, 7, -12, 1.5, 2, "#17303b");
        for (let i = 0; i < 8; i++)
          oval(c, Math.sin(i * 2) * 28, Math.cos(i) * 8, 1.5, 1.5, cream);
      }
    } else if (f.shape === "eel") {
      c.strokeStyle = dark;
      c.lineWidth = 14;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(-38, 16);
      c.bezierCurveTo(-18, -25, 5, 30, 33, -5);
      c.stroke();
      c.strokeStyle = light;
      c.lineWidth = 10;
      c.stroke();
      c.strokeStyle = cream;
      c.lineWidth = 1.3;
      c.stroke();
      oval(c, 32, -6, 11, 8, light);
      oval(c, 35, -9, 3, 3, cream);
      oval(c, 36, -9, 1.5, 1.5, "#16303b");
      line(
        c,
        [
          [37, -2],
          [43, -1],
        ],
        dark,
        1,
      );
    } else {
      const tall =
          f.shape === "round"
            ? 24
            : f.shape === "slim"
              ? 13
              : f.shape === "crown"
                ? 24
                : 19,
        wide = f.shape === "slim" ? 37 : 32;
      poly(
        c,
        [
          [-wide + 3, 0],
          [-wide - 17, -19],
          [-wide - 13, 0],
          [-wide - 17, 19],
        ],
        dark,
      );
      poly(
        c,
        [
          [-wide + 4, 0],
          [-wide - 13, -14],
          [-wide - 9, 0],
          [-wide - 13, 14],
        ],
        light,
      );
      poly(
        c,
        [
          [-12, -tall + 4],
          [-8, -tall - 12],
          [4, -tall - 5],
          [16, -tall + 2],
        ],
        dark,
      );
      poly(
        c,
        [
          [-9, tall - 3],
          [-4, tall + 10],
          [12, tall + 2],
        ],
        dark,
      );
      oval(c, 0, 0, wide, tall, dark);
      oval(c, 1, -2, wide - 1, tall - 2, light);
      oval(c, 5, tall * 0.32, wide * 0.76, tall * 0.4, cream);
      if (f.shape === "perch" || f.color === "blue" || f.id.includes("striped"))
        for (let i = 0; i < 5; i++)
          line(
            c,
            [
              [-21 + i * 9, -tall * 0.7],
              [-18 + i * 8, tall * 0.12],
            ],
            dark + "66",
            3,
          );
      else
        for (let i = 0; i < 13; i++)
          oval(
            c,
            -22 + (i % 5) * 9,
            -9 + Math.floor(i / 5) * 8,
            1,
            1,
            cream + "99",
          );
      c.strokeStyle = dark;
      c.lineWidth = 1.4;
      c.beginPath();
      c.ellipse(14, 0, 5, tall * 0.65, -0.2, -Math.PI / 2, Math.PI / 2);
      c.stroke();
      poly(
        c,
        [
          [-2, 1],
          [-12, 16],
          [7, 7],
        ],
        dark,
      );
      oval(c, 23, -6, 6, 6, cream);
      oval(c, 24, -6, 3, 3, "#16303b");
      oval(c, 25, -7, 1, 1, "#ffffff");
      line(
        c,
        [
          [wide - 3, 4],
          [wide + 1, 3],
        ],
        dark,
        1.5,
      );
      if (f.id === "clockwork-koi") {
        c.strokeStyle = dark;
        c.lineWidth = 1;
        c.beginPath();
        c.arc(-4, -1, 10, 0, TAU);
        c.stroke();
        line(
          c,
          [
            [-4, -8],
            [-4, -1],
            [2, 2],
          ],
          dark,
          1.4,
        );
        for (let i = 0; i < 8; i++) {
          const a = (i * TAU) / 8;
          oval(c, -4 + Math.cos(a) * 13, -1 + Math.sin(a) * 9, 1, 1, cream);
        }
      }
      if (f.id === "glass-empress") {
        for (const side of [-1, 1]) {
          poly(
            c,
            [
              [0, side * 13],
              [-23, side * 34],
              [11, side * 22],
            ],
            light,
          );
          line(
            c,
            [
              [0, side * 13],
              [-23, side * 34],
            ],
            cream,
            1,
          );
        }
      }
      if (f.id === "iron-leviathan") {
        for (let i = 0; i < 5; i++) {
          poly(
            c,
            [
              [-21 + i * 9, -14],
              [-19 + i * 9, -27],
              [-14 + i * 9, -13],
            ],
            cream,
          );
          line(
            c,
            [
              [-16 + i * 8, -11],
              [-14 + i * 8, 6],
            ],
            dark,
            2,
          );
        }
        line(
          c,
          [
            [26, 5],
            [35, 17],
            [42, 18],
          ],
          dark,
          2,
        );
      }
      if (f.shape === "angler") {
        line(
          c,
          [
            [20, -tall + 3],
            [10, -tall - 25],
            [-5, -tall - 31],
            [-15, -tall - 20],
          ],
          dark,
          2.5,
        );
        glow(c, -15, -tall - 18, 22, "#cee8b955");
        oval(c, -15, -tall - 18, 5, 5, "#dce8b9");
      }
      if (f.shape === "crown") {
        poly(
          c,
          [
            [-14, -tall + 1],
            [-18, -tall - 16],
            [-7, -tall - 10],
            [0, -tall - 24],
            [8, -tall - 10],
            [19, -tall - 16],
            [15, -tall + 1],
          ],
          cream,
        );
        for (const xx of [-17, 0, 18])
          oval(c, xx, -tall - (xx === 0 ? 24 : 16), 2.5, 2.5, "#f3e9bb");
        line(
          c,
          [
            [-14, -tall + 1],
            [14, -tall + 1],
          ],
          dark,
          2,
        );
      }
    }
    c.restore();
  }
  function boat(c, x, y, a, time, coat = "#d6ac72", speed = 0, scale = 1) {
    c.save();
    c.translate(x, y);
    c.rotate(a + Math.PI / 2);
    c.scale(scale, scale);
    oval(c, 3, 7, 20, 39, "#102b3f44");
    for (let side of [-1, 1]) {
      line(
        c,
        [
          [side * 18, 18],
          [side * 24, 29],
        ],
        "#d9e1cb44",
        1,
      );
    }
    c.fillStyle = "#182e3b";
    c.beginPath();
    c.moveTo(0, -42);
    c.bezierCurveTo(-21, -27, -22, 22, -14, 35);
    c.quadraticCurveTo(0, 42, 14, 35);
    c.bezierCurveTo(22, 22, 21, -27, 0, -42);
    c.fill();
    c.fillStyle = "#d0ccb1";
    c.beginPath();
    c.moveTo(0, -39);
    c.bezierCurveTo(-17, -25, -18, 21, -12, 32);
    c.quadraticCurveTo(0, 37, 12, 32);
    c.bezierCurveTo(18, 21, 17, -25, 0, -39);
    c.fill();
    c.fillStyle = coat;
    c.beginPath();
    c.moveTo(0, -33);
    c.bezierCurveTo(-13, -23, -15, 17, -10, 28);
    c.quadraticCurveTo(0, 32, 10, 28);
    c.bezierCurveTo(15, 17, 13, -23, 0, -33);
    c.fill();
    for (let i = 0; i < 6; i++)
      line(
        c,
        [
          [-12, -13 + i * 7],
          [12, -13 + i * 7],
        ],
        "#675e4d33",
        1,
      );
    box(c, -10, -20, 20, 17, "#3b5b66", 3);
    box(c, -8, -18, 16, 11, "#a8d0c4", 2);
    line(
      c,
      [
        [0, -19],
        [0, -8],
      ],
      "#d8dfbf",
      1,
    );
    box(c, -11, -6, 22, 6, "#ddcda6", 2);
    box(c, -10, 20, 20, 5, "#766851", 1);
    box(c, -7, 27, 14, 13, "#4b6270", 3);
    box(c, -4, 30, 8, 7, "#839796", 1);
    line(
      c,
      [
        [0, 39],
        [0, 44],
      ],
      "#a8b7af",
      2,
    );
    // A yellow-coated angler sits behind the small windscreen.
    oval(c, 0, 9, 7, 7, "#9e7951");
    oval(c, 0, 5, 6, 6, "#cfbd95");
    oval(c, 0, 3, 9, 3, "#d9b977");
    oval(c, 0, 0, 6, 5, "#e6c37c");
    line(
      c,
      [
        [-5, 10],
        [-9, 15],
      ],
      "#cfb276",
      3,
    );
    line(
      c,
      [
        [5, 10],
        [8, 16],
      ],
      "#cfb276",
      3,
    );
    line(
      c,
      [
        [10, 17],
        [25, -12],
        [30, -25],
      ],
      "#4a5c64",
      1.5,
    );
    line(
      c,
      [
        [10, 17],
        [25, -12],
      ],
      "#d3cbb0",
      0.6,
    );
    c.restore();
  }
  function house(c, x, y, w, h, color, roof, seed = 1) {
    box(c, x + 5, y + 8, w, h, "#243d3c30", 3);
    box(c, x, y, w, h, color, 2);
    poly(
      c,
      [
        [x - 4, y + 3],
        [x + w * 0.5, y - 15],
        [x + w + 4, y + 3],
        [x + w + 4, y + 15],
        [x - 4, y + 15],
      ],
      roof,
    );
    for (let i = 1; i < 5; i++)
      line(
        c,
        [
          [x - 2, y + 3 + i * 2],
          [x + w + 2, y + 3 + i * 2],
        ],
        "#122f3533",
        0.6,
      );
    for (let i = 0; i < Math.floor(w / 18); i++) {
      box(c, x + 8 + i * 17, y + 22, 8, 11, "#42616a", 1);
      box(c, x + 9 + i * 17, y + 23, 5, 7, "#c1d0b4", 1);
    }
    box(c, x + w * 0.45, y + h - 18, 11, 18, "#5a6559", 1);
    box(c, x + w - 13, y - 12, 8, 16, "#8e9380", 1);
    line(
      c,
      [
        [x + w * 0.45 + 4, y + h - 15],
        [x + w * 0.45 + 4, y + h - 3],
      ],
      "#cbbfa0",
      1,
    );
  }
  function island(c, q, region, time) {
    const r = W.rng(q.seed + 901),
      pts = [];
    for (let i = 0; i < 24; i++) {
      const a = (i * TAU) / 24,
        k = 0.92 + r() * 0.08;
      pts.push([q.x + Math.cos(a) * q.rx * k, q.y + Math.sin(a) * q.ry * k]);
    }
    c.save();
    c.translate(3, 7);
    poly(c, pts, "#102e3b22");
    c.restore();
    c.save();
    c.translate(-2, -3);
    c.strokeStyle = region.edge + "33";
    c.lineWidth = 14;
    c.beginPath();
    pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)));
    c.closePath();
    c.stroke();
    c.restore();
    poly(c, pts, region.edge);
    const land = pts.map(([x, y]) => [
      q.x + (x - q.x) * 0.91,
      q.y + (y - q.y) * 0.93,
    ]);
    poly(c, land, region.land);
    line(c, [...land, land[0]], "#536e6733", 1);
    for (let i = 0; i < 20; i++) {
      const a = r() * TAU,
        k = Math.sqrt(r()) * 0.85,
        x = q.x + Math.cos(a) * q.rx * k,
        y = q.y + Math.sin(a) * q.ry * k;
      if (q.port && x > q.x - 100 && y > q.y - 80 && y < q.y + 270) continue;
      oval(
        c,
        x,
        y,
        7 + r() * 14,
        4 + r() * 9,
        i % 3 ? "#526e6322" : "#f0dda833",
        r() * 3,
      );
    }
    if (q.port) {
      // An irregular harbor neighborhood, with narrow stone paths and a wooden pier.
      line(
        c,
        [
          [q.x - 10, q.y - 170],
          [q.x + 5, q.y + 65],
          [q.x + 120, q.y + 120],
          [q.x + 240, q.y + 120],
        ],
        "#d6cfaa",
        23,
      );
      line(
        c,
        [
          [q.x + 4, q.y - 10],
          [q.x - 120, q.y - 25],
        ],
        "#d6cfaa",
        15,
      );
      house(c, q.x - 89, q.y - 141, 85, 77, "#d7c6a3", "#926e62");
      house(c, q.x + 26, q.y - 57, 73, 63, "#c8c9ad", "#728a81");
      house(c, q.x - 151, q.y - 28, 74, 61, "#c8b99c", "#a17f66");
      house(c, q.x - 62, q.y + 57, 70, 65, "#cec7a4", "#8d8a72");
      // Market awning, fish crates and barrels.
      box(c, q.x + 54, q.y + 52, 66, 38, "#7b8170", 2);
      for (let i = 0; i < 6; i++)
        box(
          c,
          q.x + 52 + i * 12,
          q.y + 49,
          12,
          18,
          i % 2 ? "#d7d4b1" : "#7a9e8e",
          1,
        );
      for (let i = 0; i < 5; i++) {
        box(c, q.x + 69 + i * 10, q.y + 75, 8, 8, "#ae9270", 1);
        line(
          c,
          [
            [q.x + 70 + i * 10, q.y + 76],
            [q.x + 75 + i * 10, q.y + 81],
          ],
          "#6b6e59",
          1,
        );
      }
      // Lighthouse, with a rotating light at dusk.
      oval(c, q.x + 60, q.y - 211, 24, 14, "#63756966");
      box(c, q.x + 42, q.y - 263, 36, 53, "#d6cfac", 4);
      box(c, q.x + 43, q.y - 244, 34, 10, "#a17968", 1);
      box(c, q.x + 40, q.y - 273, 40, 14, "#667e80", 3);
      box(c, q.x + 46, q.y - 271, 28, 10, "#e6d7a4", 1);
      poly(
        c,
        [
          [q.x + 37, q.y - 273],
          [q.x + 60, q.y - 288],
          [q.x + 83, q.y - 273],
        ],
        "#786d62",
      );
      oval(c, q.x + 60, q.y - 266, 4, 5, "#f7e7af");
      const pierX = 502,
        pierY = 926;
      box(c, pierX + 4, pierY + 7, 111, 48, "#16354233", 2);
      box(c, pierX, pierY, 105, 42, "#8c8b72", 2);
      for (let i = 0; i < 12; i++)
        line(
          c,
          [
            [pierX + i * 9, pierY + 2],
            [pierX + i * 9, pierY + 40],
          ],
          "#596c6333",
          1,
        );
      for (const yy of [pierY - 5, pierY + 39])
        for (const xx of [pierX + 6, pierX + 66, pierX + 101]) {
          oval(c, xx, yy + 4, 4, 6, "#5f756d");
          oval(c, xx, yy, 4, 3, "#c4bd95");
        }
      for (let i = 0; i < 3; i++) {
        box(c, pierX + 11 + i * 15, pierY + 14, 12, 12, "#b19c74", 1);
        line(
          c,
          [
            [pierX + 13 + i * 15, pierY + 17],
            [pierX + 21 + i * 15, pierY + 23],
          ],
          "#6d7662",
          1,
        );
      }
    } else {
      const trees = 4 + Math.floor(q.rx / 17);
      for (let i = 0; i < trees; i++) {
        const a = r() * TAU,
          k = Math.sqrt(r()) * 0.75,
          x = q.x + Math.cos(a) * q.rx * k,
          y = q.y + Math.sin(a) * q.ry * k;
        if (region.id === "reach") {
          oval(c, x + 3, y + 8, 12, 8, "#506b6744");
          poly(
            c,
            [
              [x - 15, y],
              [x - 3, y - 25],
              [x + 11, y - 16],
              [x + 18, y + 5],
              [x, y + 12],
            ],
            "#6b827f",
          );
          poly(
            c,
            [
              [x - 3, y - 25],
              [x + 11, y - 16],
              [x + 3, y + 3],
            ],
            "#a4b0a0",
          );
        } else {
          line(
            c,
            [
              [x, y],
              [x, y - 18],
            ],
            "#7e8061",
            4,
          );
          oval(c, x + 4, y - 10, 15, 10, "#5e827244");
          oval(
            c,
            x,
            y - 18,
            18,
            15,
            region.id === "gloam" ? "#6d9192" : "#829e7d",
          );
          oval(
            c,
            x - 5,
            y - 23,
            12,
            11,
            region.id === "gloam" ? "#98b4aa" : "#a7ba8c",
          );
          if (region.id === "reef")
            for (let z = 0; z < 4; z++) {
              const an = z * 1.6;
              line(
                c,
                [
                  [x, y - 20],
                  [x + Math.cos(an) * 23, y - 20 + Math.sin(an) * 11],
                ],
                "#9cb88f",
                4,
              );
            }
        }
      }
      if (q.seed % 3 === 0) {
        const x = q.x + q.rx * 0.3,
          y = q.y + q.ry * 0.25;
        box(c, x - 12, y - 6, 24, 19, "#a9b297", 2);
        poly(
          c,
          [
            [x - 15, y - 5],
            [x, y - 18],
            [x + 15, y - 5],
          ],
          "#728b7f",
        );
        box(c, x - 3, y + 1, 6, 12, "#526e6c", 1);
      }
    }
  }
  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.c = canvas.getContext("2d");
      this.camera = { x: 630, y: 900 };
      this.time = 0;
      this.effects = [];
      this.wakes = [];
      this.birds = [];
      this.lastWake = 0;
      this.region = -1;
      this.terrain = null;
      this.low = false;
      this.reduced = false;
      this.menu = true;
    }
    cacheWorld(game) {
      if (
        this.region === game.profile.region &&
        this.seed === game.profile.seed
      )
        return;
      this.region = game.profile.region;
      this.seed = game.profile.seed;
      this.terrain = document.createElement("canvas");
      this.terrain.width = game.world.w;
      this.terrain.height = game.world.h;
      const c = this.terrain.getContext("2d"),
        r = W.rng(game.profile.seed + game.profile.region * 91);
      // Underwater sandbars and reef patches are baked once per region.
      for (let i = 0; i < 55; i++) {
        const x = r() * game.world.w,
          y = r() * game.world.h;
        if (W.collides(game.world, x, y, 20)) continue;
        c.globalAlpha = 0.035 + r() * 0.04;
        oval(
          c,
          x,
          y,
          35 + r() * 110,
          20 + r() * 65,
          i % 3 ? game.region.edge : "#8cbfba",
          r() * TAU,
        );
      }
      c.globalAlpha = 1;
      for (const q of game.world.islands) island(c, q, game.region, 0);
    }
    effect(e) {
      if (e.type === "catch" || e.type === "salvage")
        for (let i = 0; i < (this.low ? 10 : 28); i++) {
          const a = i * 2.399;
          this.effects.push({
            x: e.x,
            y: e.y,
            age: 0,
            a,
            speed: 22 + (i % 5) * 15,
            color: e.type === "catch" ? "#d8e6c9" : "#e0c68c",
          });
        }
      this.effects = this.effects.slice(-140);
    }
    render(game, dt, menu = false, paused = false) {
      const can = this.canvas,
        c = this.c,
        rect = can.getBoundingClientRect(),
        w = rect.width,
        h = rect.height;
      if (!w || !h) return;
      const dpr = Math.min(devicePixelRatio || 1, 1.6);
      if (
        can.width !== Math.round(w * dpr) ||
        can.height !== Math.round(h * dpr)
      ) {
        can.width = Math.round(w * dpr);
        can.height = Math.round(h * dpr);
      }
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!paused) this.time += Math.min(dt, 0.05);
      this.cacheWorld(game);
      const b = game.boat,
        m = game.world,
        time = this.time,
        z = Math.max(0.6, Math.min(1, Math.min(w / 1050, h / 650))),
        goal = menu ? { x: 580, y: 825 } : b;
      if (this.menu !== menu || this.justTravel) {
        this.camera.x = goal.x;
        this.camera.y = goal.y;
        this.menu = menu;
        this.justTravel = false;
      }
      this.camera.x += (goal.x - this.camera.x) * (1 - Math.exp(-dt * 7));
      this.camera.y += (goal.y - this.camera.y) * (1 - Math.exp(-dt * 7));
      const offsetX = w / 2 - this.camera.x * z,
        offsetY = h * 0.53 - this.camera.y * z;
      const sea = c.createLinearGradient(0, 0, w, h);
      sea.addColorStop(0, game.region.sea[0]);
      sea.addColorStop(0.55, game.region.sea[1]);
      sea.addColorStop(1, game.region.sea[2]);
      c.fillStyle = sea;
      c.fillRect(0, 0, w, h);
      c.save();
      c.translate(offsetX, offsetY);
      c.scale(z, z);
      const left = (0 - offsetX) / z,
        top = (0 - offsetY) / z,
        right = (w - offsetX) / z,
        bottom = (h - offsetY) / z;
      // Water ribbons and foam glide independently of the camera.
      const size = 115;
      for (let row = Math.floor(top / size) - 1; row < bottom / size + 1; row++)
        for (
          let col = Math.floor(left / size) - 1;
          col < right / size + 1;
          col++
        ) {
          const rand = W.rng(row * 7919 + col * 1031 + 5791),
            x = col * size + rand() * 55 + Math.sin(time * 0.15 + row) * 9,
            y = row * size + rand() * 55 + Math.cos(time * 0.2 + col) * 5;
          c.globalAlpha = 0.1 + rand() * 0.1;
          line(
            c,
            [
              [x, y],
              [x + 16 + rand() * 32, y - 2],
              [x + 39 + rand() * 28, y + 1],
            ],
            "#bed6c5",
            0.8,
          );
          if (rand() > 0.6) oval(c, x + 35, y + 21, 1, 1, "#cfdfc6");
        }
      c.globalAlpha = 1;
      c.drawImage(this.terrain, 0, 0);
      // Schools of tiny fish pass beneath the hull and the shoreline.
      for (let i = 0; i < 5; i++) {
        const rand = W.rng(i * 817 + game.profile.seed),
          x = (rand() * m.w + time * (8 + i * 2)) % m.w,
          y = rand() * m.h + Math.sin(time * 0.15 + i) * 28;
        if (
          x < left - 50 ||
          x > right + 50 ||
          y < top - 50 ||
          y > bottom + 50 ||
          W.collides(m, x, y, 45)
        )
          continue;
        for (let j = 0; j < 6; j++)
          oval(c, x - j * 8, y + (j % 2) * 7, 5, 1.5, "#12344733", -0.1);
      }
      for (const q of m.spots)
        if (
          q.stock > 0 &&
          q.x > left - 80 &&
          q.x < right + 80 &&
          q.y > top - 80 &&
          q.y < bottom + 80
        ) {
          const near = Math.hypot(q.x - b.x, q.y - b.y) < 145,
            f = (time * 0.45 + q.id * 0.17) % 1;
          for (let j = 0; j < 3; j++) {
            const k = (f + j / 3) % 1;
            c.globalAlpha = (1 - k) * 0.38;
            c.strokeStyle = q.kind === "deep" ? "#c4b4d9" : "#d2dfc4";
            c.lineWidth = near ? 1.4 : 1;
            c.beginPath();
            c.ellipse(q.x, q.y, 12 + k * 39, 5 + k * 17, 0.1, 0, TAU);
            c.stroke();
          }
          c.globalAlpha = 1;
          for (let j = 0; j < 4; j++) {
            const a = time * 0.5 + j * 1.5;
            oval(
              c,
              q.x + Math.cos(a) * 19,
              q.y + Math.sin(a) * 9,
              5,
              1.5,
              "#bcd2bb55",
              a,
            );
          }
          if (near) {
            line(
              c,
              [
                [q.x - 28, q.y - 27],
                [q.x - 28, q.y - 34],
                [q.x - 20, q.y - 34],
              ],
              "#dce9ca99",
              1,
            );
            line(
              c,
              [
                [q.x + 28, q.y + 27],
                [q.x + 28, q.y + 34],
                [q.x + 20, q.y + 34],
              ],
              "#dce9ca99",
              1,
            );
          }
        }
      for (const q of m.crates)
        if (
          !q.taken &&
          q.x > left - 30 &&
          q.x < right + 30 &&
          q.y > top - 30 &&
          q.y < bottom + 30
        ) {
          c.save();
          c.translate(q.x, q.y + Math.sin(time * 1.4 + q.id) * 2);
          c.rotate(Math.sin(time * 0.5 + q.id) * 0.08);
          oval(c, 0, 8, 20, 8, "#173c4d44");
          box(c, -12, -10, 24, 22, "#9c8f6a", 2);
          box(c, -10, -9, 20, 17, "#c3b287", 1);
          line(
            c,
            [
              [-10, -8],
              [10, 7],
            ],
            "#7a8065",
            2,
          );
          line(
            c,
            [
              [10, -8],
              [-10, 7],
            ],
            "#7a8065",
            2,
          );
          box(c, -3, -10, 6, 21, "#788e83", 1);
          c.restore();
        }
      const speed = Math.hypot(b.vx, b.vy);
      if (!paused && speed > 18 && time - this.lastWake > 0.075) {
        this.lastWake = time;
        this.wakes.push({
          x: b.x - Math.cos(b.angle) * 25,
          y: b.y - Math.sin(b.angle) * 25,
          a: b.angle,
          age: 0,
        });
      }
      this.wakes = this.wakes.slice(-50);
      for (const q of this.wakes) {
        if (!paused) q.age += dt;
        const alpha = Math.max(0, 1 - q.age / 2) * 0.25;
        c.globalAlpha = alpha;
        c.save();
        c.translate(q.x, q.y);
        c.rotate(q.a);
        line(
          c,
          [
            [-q.age * 18, -8 - q.age * 10],
            [0, 0],
            [-q.age * 18, 8 + q.age * 10],
          ],
          "#d5e0cd",
          2 - q.age * 0.5,
        );
        c.restore();
      }
      c.globalAlpha = 1;
      this.wakes = this.wakes.filter((q) => q.age < 2);
      if (game.fishing) {
        const q = game.fishing,
          cast = clamp(q.t / 0.75, 0, 1);
        if (game.phase === "casting") {
          const xx = b.x + (q.x - b.x) * cast,
            yy = b.y + (q.y - b.y) * cast - Math.sin(cast * Math.PI) * 75;
          line(
            c,
            [
              [b.x, b.y],
              [xx, yy],
            ],
            "#e8dbc399",
            0.9,
          );
          oval(c, xx, yy, 3, 4, "#e4b2a0");
        } else if (game.phase !== "omen") {
          c.strokeStyle = game.phase === "reeling" ? "#d8d6b5cc" : "#c6d5c088";
          c.lineWidth = game.phase === "reeling" ? 1.3 : 0.7;
          c.beginPath();
          c.moveTo(b.x, b.y);
          c.quadraticCurveTo((b.x + q.x) / 2, (b.y + q.y) / 2 + 18, q.x, q.y);
          c.stroke();
          const bob =
            game.phase === "bite"
              ? Math.sin(time * 20) * 4
              : Math.sin(time * 3) * 1.4;
          oval(c, q.x, q.y + 4, 8, 3, "#112d4244");
          oval(c, q.x, q.y + bob, 3, 5, "#dddcc1");
          box(c, q.x - 3, q.y - 4 + bob, 6, 4, "#c98572", 1);
          if (game.phase === "bite") {
            glow(c, q.x, q.y, 45, "#edd4a344");
            c.font = "bold 22px Georgia";
            c.textAlign = "center";
            c.fillStyle = "#efe5ba";
            c.fillText("!", q.x, q.y - 23);
          }
        }
      }
      boat(
        c,
        b.x,
        b.y,
        b.angle,
        time,
        D.coats.find((q) => q.id === game.profile.coat).color,
        speed,
      );
      if (!menu && game.docked && game.phase === "sailing") {
        c.font = "600 9px system-ui";
        c.textAlign = "center";
        c.fillStyle = "#e5e7ca";
        c.fillText("E · HARBOR", m.dock.x + 18, m.dock.y - 42);
      }
      for (const e of this.effects) {
        if (!paused) e.age += dt;
        const k = 1 - e.age / 1.1;
        if (k <= 0) continue;
        c.globalAlpha = k * 0.7;
        oval(
          c,
          e.x + Math.cos(e.a) * e.speed * e.age,
          e.y + Math.sin(e.a) * e.speed * e.age - e.age * 20,
          1.5 * k + 0.2,
          1.2 * k + 0.1,
          e.color,
        );
      }
      c.globalAlpha = 1;
      this.effects = this.effects.filter((e) => e.age < 1.1);
      const daylight = game.hour;
      let darkness =
        daylight > 18
          ? (daylight - 18) / 3
          : daylight < 6
            ? (6 - daylight) / 3
            : 0;
      darkness = clamp(darkness, 0, 0.48);
      if (game.region.id === "gloam") darkness = Math.max(0.13, darkness);
      if (darkness > 0) {
        c.fillStyle = "#101a3c";
        c.globalAlpha = darkness;
        c.fillRect(left - 5, top - 5, right - left + 10, bottom - top + 10);
        c.globalAlpha = 1;
        glow(
          c,
          game.world.islands[0].x + 60,
          game.world.islands[0].y - 266,
          120,
          "#f5d98f55",
        );
        if (game.lantern) {
          glow(c, b.x, b.y, 110, "#ead6a844");
          glow(
            c,
            b.x + Math.cos(b.angle) * 60,
            b.y + Math.sin(b.angle) * 60,
            85,
            "#d8dab622",
          );
        }
      }
      if (game.phase === "omen") {
        const q = game.fishing,
          f = D.fishById[q.fish],
          s = Math.sin(clamp(q.t / 2.5, 0, 1) * Math.PI);
        c.save();
        c.globalAlpha = s * 0.48;
        fish(c, f, b.x + 120 - q.t * 55, b.y + 80, 3.8, time, "standard", true);
        c.restore();
        glow(c, q.x, q.y, 180, "#cfb8df33");
      }
      // Navigational boundaries are an open-water current, not solid black edges.
      c.strokeStyle = "#b8cfbe22";
      c.lineWidth = 4;
      c.setLineDash([22, 18]);
      c.strokeRect(20, 20, m.w - 40, m.h - 40);
      c.setLineDash([]);
      c.restore();
      // Rain and drifting mist remain light enough to read the water.
      if (["Rain", "Warm rain", "Storm"].includes(game.weather) && !this.low) {
        c.strokeStyle = "#c2d3d733";
        c.lineWidth = 0.7;
        for (let i = 0; i < 65; i++) {
          const rand = W.rng(i * 811),
            xx = (rand() * w + time * 35) % w,
            yy = ((rand() * h + time * 360) % (h + 50)) - 30;
          line(
            c,
            [
              [xx, yy],
              [xx - 6, yy + 14],
            ],
            "#b5ccce33",
            0.7,
          );
        }
      }
      if (game.weather === "Mist") {
        c.globalAlpha = 0.035;
        for (let i = 0; i < 4; i++)
          oval(
            c,
            ((time * 8 + i * w * 0.33) % (w * 1.5)) - w * 0.2,
            h * (0.2 + i * 0.2),
            w * 0.5,
            40,
            "#dce3d5",
          );
        c.globalAlpha = 1;
      }
      if (game.weather === "Aurora" && game.night && !this.low) {
        const g = c.createLinearGradient(0, 0, w, 0);
        g.addColorStop(0, "#95d9bf00");
        g.addColorStop(0.5, "#95d9bf11");
        g.addColorStop(1, "#ab9ddd00");
        c.fillStyle = g;
        c.fillRect(0, 0, w, h * 0.6);
      }
      // Occasional distant gulls.
      if (!game.night && !this.low)
        for (let i = 0; i < 4; i++) {
          const xx = ((time * 13 + i * 233) % (w + 100)) - 50,
            yy = h * 0.13 + i * 39 + Math.sin(time * 0.35 + i) * 12,
            s = Math.sin(time * 3 + i) * 3;
          line(
            c,
            [
              [xx - 6, yy + s],
              [xx, yy],
              [xx + 6, yy + s],
            ],
            "#e4e8d17a",
            1.2,
          );
        }
      const v = c.createRadialGradient(
        w / 2,
        h * 0.5,
        Math.min(w, h) * 0.23,
        w / 2,
        h * 0.5,
        Math.max(w, h) * 0.8,
      );
      v.addColorStop(0, "#102b3600");
      v.addColorStop(1, "#0b26342e");
      c.fillStyle = v;
      c.fillRect(0, 0, w, h);
    }
    map(canvas, game) {
      const c = canvas.getContext("2d"),
        w = canvas.width,
        h = canvas.height,
        m = game.world,
        s = Math.min((w - 30) / m.w, (h - 30) / m.h),
        ox = (w - m.w * s) / 2,
        oy = (h - m.h * s) / 2;
      c.fillStyle = "#203e4d";
      c.fillRect(0, 0, w, h);
      c.save();
      c.translate(ox, oy);
      c.scale(s, s);
      c.strokeStyle = "#8fb4ad33";
      c.lineWidth = 2 / s;
      for (const q of m.islands) {
        oval(c, q.x, q.y, q.rx, q.ry, q.port ? "#d1c59e" : game.region.land);
      }
      for (const q of m.spots)
        if (q.stock > 0) {
          oval(c, q.x, q.y, 12 / s, 12 / s, "#c9dcb322");
          oval(
            c,
            q.x,
            q.y,
            3 / s,
            3 / s,
            q.kind === "deep" ? "#cebae0" : "#a6d4bc",
          );
        }
      for (const q of m.crates)
        if (!q.taken)
          box(c, q.x - 3 / s, q.y - 3 / s, 6 / s, 6 / s, "#d5be83", 1 / s);
      oval(c, m.dock.x, m.dock.y, 7 / s, 7 / s, "#f1d39c");
      c.fillStyle = "#efdfb7";
      c.font = 10 / s + "px system-ui";
      c.textAlign = "left";
      c.fillText("HARBOR", m.dock.x + 13 / s, m.dock.y + 3 / s);
      c.save();
      c.translate(game.boat.x, game.boat.y);
      c.rotate(game.boat.angle + Math.PI / 2);
      poly(
        c,
        [
          [0, -9 / s],
          [-5 / s, 6 / s],
          [0, 3 / s],
          [5 / s, 6 / s],
        ],
        "#f4efd5",
      );
      c.restore();
      c.restore();
    }
  }
  function portrait(canvas, f, variant = "standard", known = true) {
    const c = canvas.getContext("2d"),
      w = canvas.width,
      h = canvas.height;
    c.clearRect(0, 0, w, h);
    fish(
      c,
      f,
      w / 2,
      h / 2 - 3,
      Math.min(w / 130, h / 115),
      1,
      variant,
      !known,
    );
  }
  root.TideRender = { Renderer, fish, boat, portrait, house };
})(globalThis);
