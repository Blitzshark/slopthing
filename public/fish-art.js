(function (root) {
  "use strict";
  const D = root.TideData,
    W = root.IslandWorld,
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
  root.TideRender = { portrait };
})(globalThis);
