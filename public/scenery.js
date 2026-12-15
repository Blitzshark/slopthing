(function (root) {
  "use strict";
  const TAU = Math.PI * 2,
    R = root.DeepRules,
    clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const palettes = {
    quarry: {
      top: "#17232a",
      bottom: "#090f16",
      wall: "#34363a",
      edge: "#75634e",
      light: "#e4b77d",
      mist: "#41505b",
      dark: "#242b30",
    },
    abyss: {
      top: "#102c38",
      bottom: "#06141f",
      wall: "#173d49",
      edge: "#326478",
      light: "#8ee6d4",
      mist: "#1b5661",
      dark: "#0d2736",
    },
    orbit: {
      top: "#15162c",
      bottom: "#080b18",
      wall: "#34374b",
      edge: "#66667b",
      light: "#c5b5f6",
      mist: "#3e3564",
      dark: "#22283a",
    },
    grove: {
      top: "#182d2c",
      bottom: "#071919",
      wall: "#29413b",
      edge: "#537354",
      light: "#b4e4a2",
      mist: "#2a594d",
      dark: "#18352f",
    },
    caldera: {
      top: "#2c2428",
      bottom: "#120e19",
      wall: "#413036",
      edge: "#86513e",
      light: "#f9ab77",
      mist: "#663838",
      dark: "#2a232d",
    },
  };
  function poly(c, points, color) {
    c.fillStyle = color;
    c.beginPath();
    points.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)));
    c.closePath();
    c.fill();
  }
  function line(c, points, color, width = 1) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.beginPath();
    points.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)));
    c.stroke();
  }
  function oval(c, x, y, rx, ry, color, angle = 0) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), angle, 0, TAU);
    c.fill();
  }
  function box(c, x, y, w, h, color, r = 3) {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  }
  const glows = new Map();
  function glow(c, x, y, r, color) {
    let can = glows.get(color);
    if (!can) {
      can = document.createElement("canvas");
      can.width = can.height = 96;
      const g = can.getContext("2d"),
        v = g.createRadialGradient(48, 48, 0, 48, 48, 48);
      v.addColorStop(0, color);
      v.addColorStop(1, color.slice(0, 7) + "00");
      g.fillStyle = v;
      g.fillRect(0, 0, 96, 96);
      glows.set(color, can);
    }
    c.drawImage(can, x - r, y - r, r * 2, r * 2);
  }
  function random(n) {
    return R.rng((n * 10391) >>> 0);
  }
  function icon(c, id, x, y, size, time = 0, motion = 0) {
    c.save();
    c.translate(x, y);
    c.scale(size / 36, size / 36);
    c.rotate(
      id === "plane"
        ? Math.sin(time * 0.8) * 0.08 + motion * 0.12
        : Math.sin(time * 0.7) * 0.025,
    );
    oval(c, 1, 23, 18, 4, "#00000033");
    if (id === "pod") {
      line(
        c,
        [
          [-13, -17],
          [-13, -25],
          [12, -25],
          [12, -17],
        ],
        "#968c7c",
        2,
      );
      box(c, -17, -19, 34, 39, "#8d795b", 9);
      box(c, -15, -19, 30, 34, "#e6c591", 8);
      box(c, -17, -5, 4, 18, "#80745f");
      box(c, 13, -5, 4, 18, "#80745f");
      oval(c, 0, -2, 11, 13, "#253c43");
      oval(c, 0, -3, 8, 10, "#98c9c7");
      oval(c, -3, -6, 3, 5, "#dcf2da", 0.5);
      line(
        c,
        [
          [-8, 13],
          [8, 13],
        ],
        "#6e7869",
        1,
      );
      oval(c, -10, 18, 2, 2, "#b9e0c2");
      oval(c, 10, 18, 2, 2, "#b9e0c2");
    } else if (id === "ball") {
      const g = c.createRadialGradient(-7, -10, 1, 0, 0, 24);
      g.addColorStop(0, "#565d66");
      g.addColorStop(0.35, "#242b34");
      g.addColorStop(1, "#050910");
      oval(c, 0, 0, 23, 23, g);
      oval(c, 1, -2, 11, 11, "#efede1");
      c.fillStyle = "#1c2730";
      c.font = "bold 18px Georgia";
      c.textAlign = "center";
      c.fillText("8", 1, 4);
      oval(c, -10, -13, 3, 5, "#ffffff44", 0.6);
    } else if (id === "jelly") {
      for (let i = 0; i < 6; i++) {
        const x = -15 + i * 6;
        line(
          c,
          [
            [x, 7],
            [x + Math.sin(time * 2 + i) * 5, 22],
            [x + Math.sin(time * 2 + i + 1) * 6, 36],
          ],
          i % 2 ? "#b9a4dd99" : "#f5cfec99",
          1.6,
        );
      }
      glow(c, 0, 0, 45, "#e6b9ef44");
      oval(c, 0, 0, 23, 17, "#d8b8e1bb");
      oval(c, 0, 6, 22, 8, "#f3d3efaa");
      oval(c, -6, -5, 8, 4, "#fff3ed55");
      oval(c, -7, 5, 2, 2, "#4c4563");
      oval(c, 7, 5, 2, 2, "#4c4563");
    } else if (id === "plane") {
      poly(
        c,
        [
          [-29, -16],
          [28, 0],
          [-23, 21],
          [-12, 2],
        ],
        "#eee7d5",
      );
      poly(
        c,
        [
          [-29, -16],
          [-12, 2],
          [28, 0],
        ],
        "#c1c3b8",
      );
      poly(
        c,
        [
          [-12, 2],
          [-5, 14],
          [28, 0],
        ],
        "#faf0da",
      );
      line(
        c,
        [
          [-12, 2],
          [28, 0],
        ],
        "#9ca99f",
        1,
      );
    } else if (id === "satellite") {
      c.rotate(0.4);
      for (const s of [-1, 1]) {
        box(c, s * 25 - 12, -12, 24, 26, "#456b94", 1);
        for (let i = 0; i < 3; i++)
          line(
            c,
            [
              [s * 25 - 10, -8 + i * 8],
              [s * 25 + 10, -8 + i * 8],
            ],
            "#a8c7df",
            0.7,
          );
        line(
          c,
          [
            [s * 25, -12],
            [s * 25, 14],
          ],
          "#9cb5c8",
          0.7,
        );
        line(
          c,
          [
            [s * 10, 0],
            [s * 13, 0],
          ],
          "#a7b4b5",
          3,
        );
      }
      box(c, -11, -15, 22, 30, "#bec1b0");
      box(c, -8, -12, 16, 9, "#829eaf");
      line(
        c,
        [
          [0, 16],
          [0, 28],
        ],
        "#d1d4bc",
        2,
      );
      oval(c, 0, 27, 9, 3, "#aebbbb");
    } else if (id === "moth") {
      const f = 0.75 + Math.sin(time * 4) * 0.2;
      for (const s of [-1, 1]) {
        oval(c, s * 15, -5, 17 * f, 12, "#d9dba5", s * 0.5);
        oval(c, s * 12, 10, 12 * f, 9, "#b4c78e", -s * 0.6);
        oval(c, s * 18, -6, 5, 4, "#788e72");
        oval(c, s * 19, -7, 2, 2, "#ead9a7");
        line(
          c,
          [
            [s * 2, -12],
            [s * 10, -24],
          ],
          "#ddd6b2",
          1,
        );
      }
      oval(c, 0, 2, 5, 18, "#7c9475");
      oval(c, 0, -13, 6, 6, "#d5dbac");
    } else {
      glow(c, 0, 0, 48, "#b8a5e844");
      poly(
        c,
        [
          [-27, 0],
          [-9, -16],
          [9, -16],
          [27, 0],
          [9, 16],
          [-9, 16],
        ],
        "#b0a0ce",
      );
      oval(c, 0, 0, 17, 13, "#e7dfed");
      oval(c, Math.sin(time) * 4, 0, 8, 11, "#6e5b99");
      oval(c, Math.sin(time) * 4, 0, 3, 9, "#17212c");
      oval(c, -3, -5, 2, 2, "#ffffff");
    }
    c.restore();
  }
  function background(c, w, h, map, depth, time, low) {
    const p = palettes[map] || palettes.quarry,
      g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, p.top);
    g.addColorStop(1, p.bottom);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    const scroll = depth * 0.58,
      unit = Math.max(52, w * 0.085),
      gap = w * 0.235;
    if (map === "orbit") {
      for (let i = 0; i < (low ? 45 : 100); i++) {
        const r = random(i + 781),
          x = r() * w,
          y = (r() * h - ((scroll * 0.075 * (0.4 + r())) % h) + h) % h;
        oval(c, x, y, 0.4 + r() * 0.9, 0.4 + r() * 0.9, "#c8c9e899");
      }
      glow(
        c,
        w * 0.68,
        h * 0.25 - ((scroll * 0.015) % h),
        w * 0.5,
        "#7761b022",
      );
      const y = (h * 0.36 - ((scroll * 0.025) % h) + h) % h;
      oval(c, w * 0.77, y, w * 0.09, w * 0.09, "#635872");
      oval(c, w * 0.79, y - 2, w * 0.077, w * 0.087, "#41374e");
      c.save();
      c.translate(w * 0.77, y);
      c.rotate(-0.3);
      c.strokeStyle = "#8c7a9666";
      c.lineWidth = 4;
      c.beginPath();
      c.ellipse(0, 0, w * 0.15, w * 0.035, 0, 0, TAU);
      c.stroke();
      c.restore();
    } else {
      glow(c, w * 0.5, h * 0.4, w * 0.5, p.mist + "55");
      for (let i = 0; i < 5; i++) {
        const xx = w * (0.1 + i * 0.2),
          y = (i * 153 - scroll * 0.13) % (h + 180);
        line(
          c,
          [
            [xx, -100],
            [xx + Math.sin(i + 1) * 35, h + 100],
          ],
          p.mist + "18",
          w * 0.045,
        );
      }
    }
    // Seeded wall sections continue at any depth, without allocating terrain meshes.
    const first = Math.floor(scroll / unit) - 2,
      last = first + Math.ceil(h / unit) + 5;
    if (map !== "orbit")
      for (const side of [-1, 1]) {
        const edgeX = side < 0 ? w * 0.5 - gap : w * 0.5 + gap,
          outer = side < 0 ? -10 : w + 10,
          pts = [[outer, -100]];
        for (let n = first; n <= last; n++) {
          const r = random(n + 991 + side * 187),
            y = n * unit - scroll,
            xx = edgeX + side * (r() - 0.25) * w * 0.045;
          pts.push([xx, y]);
        }
        pts.push([outer, h + 100]);
        poly(c, pts, p.dark);
        for (let n = first; n <= last; n++) {
          const r = random(n + 991 + side * 187),
            y = n * unit - scroll,
            xx = edgeX + side * (r() - 0.25) * w * 0.045;
          poly(
            c,
            [
              [outer, y - 10],
              [xx, y],
              [xx + side * (8 + r() * 22), y + unit * 0.7],
              [outer, y + unit + 18],
            ],
            n % 2 ? p.wall : p.dark,
          );
          line(
            c,
            [
              [xx + side * 4, y + 2],
              [xx + side * (11 + r() * 18), y + unit * 0.7],
            ],
            p.edge + "88",
            1,
          );
          if (n % 3 === 0)
            poly(
              c,
              [
                [xx, y + 12],
                [xx + side * 18, y + 25],
                [xx + side * 10, y + 38],
              ],
              p.edge + "88",
            );
          if (map === "quarry" && n % 4 === 0) {
            box(c, xx + side * 10 - 5, y + 15, 10, 17, "#645e51", 2);
            box(c, xx + side * 10 - 3, y + 19, 6, 9, "#e9be7f", 2);
            glow(c, xx + side * 10, y + 23, 45, "#ecb66a33");
          }
          if (map === "grove") {
            const x = xx + side * 8;
            line(
              c,
              [
                [x, y],
                [x - side * 16, y + 20],
                [x - side * 4, y + 45],
                [x - side * 22, y + 68],
              ],
              "#6d8b6255",
              2,
            );
            if (n % 3 === 0) {
              const sx = xx - side * 15;
              line(
                c,
                [
                  [sx, y + 42],
                  [sx, y + 24],
                ],
                "#91b488",
                3,
              );
              oval(c, sx, y + 20, 21, 9, n % 2 ? "#a8d9a1" : "#9b87bc");
              oval(c, sx, y + 24, 18, 3, "#d2eabd77");
              glow(c, sx, y + 20, 38, "#c3e9ad33");
            }
          }
          if (map === "abyss" && n % 3 === 0) {
            const x = xx + side * 3;
            box(c, x - 7, y, 14, unit * 0.8, "#346273", 1);
            for (let i = 0; i < 3; i++)
              line(
                c,
                [
                  [x - 4, y + 9 + i * 11],
                  [x + 4, y + 9 + i * 11],
                ],
                "#8ca9a355",
                0.7,
              );
          }
          if (map === "caldera") {
            const x = xx + side * 10;
            line(
              c,
              [
                [x, y],
                [x - side * 9, y + 21],
                [x + side * 2, y + 39],
                [x - side * 14, y + unit],
              ],
              "#bd604455",
              4,
            );
            line(
              c,
              [
                [x, y],
                [x - side * 9, y + 21],
                [x + side * 2, y + 39],
              ],
              "#f4ad7666",
              1.2,
            );
            if (n % 3 === 0) glow(c, x, y + 30, 60, "#e5733d33");
          }
        }
      }
    if (map === "orbit")
      for (let i = 0; i < 9; i++) {
        const r = random(i + 9001),
          x = r() > 0.5 ? w * 0.84 : w * 0.13,
          y =
            ((((r() * h - scroll * 0.27) % (h + 140)) + h + 140) % (h + 140)) -
            70;
        c.save();
        c.translate(x, y);
        c.rotate(r() * 3 + time * 0.01);
        box(c, -14, -28, 28, 56, "#424658", 3);
        box(c, -10, -22, 20, 34, "#272e44");
        line(
          c,
          [
            [-10, 18],
            [10, 18],
          ],
          "#9491a277",
          1,
        );
        oval(c, 0, -18, 2, 2, "#c2b3f3");
        c.restore();
      }
    if (map === "abyss")
      for (let i = 0; i < 5; i++) {
        const r = random(i + 7001),
          x = w * (0.16 + r() * 0.68),
          y =
            ((((r() * h - scroll * 0.11 + time * (2 + i)) % (h + 100)) +
              h +
              100) %
              (h + 100)) -
            50;
        c.save();
        c.globalAlpha = 0.2 + r() * 0.2;
        const s = 14 + r() * 13;
        oval(c, x, y, s, s * 0.6, "#8dc7d5");
        for (let j = 0; j < 4; j++)
          line(
            c,
            [
              [x - s * 0.6 + j * s * 0.4, y + s * 0.2],
              [
                x - s * 0.6 + j * s * 0.4 + Math.sin(time * 0.9 + i + j) * 5,
                y + s * 1.5,
              ],
            ],
            "#8bcac9",
            0.7,
          );
        c.restore();
      }
    const particles = low ? 20 : 55;
    for (let i = 0; i < particles; i++) {
      const r = random(i + 451),
        x = r() * w,
        y =
          ((((r() * h -
            scroll * (0.04 + r() * 0.07) +
            time * (r() - 0.35) * 5) %
            (h + 20)) +
            h +
            20) %
            (h + 20)) -
          10,
        rr = 0.4 + r() * 1.3;
      if (map === "abyss") {
        c.strokeStyle = "#9bd7d233";
        c.lineWidth = 0.8;
        c.beginPath();
        c.arc(x, y, rr + 1, 0, TAU);
        c.stroke();
      } else
        oval(
          c,
          x + Math.sin(time * 0.3 + i) * 3,
          y,
          rr,
          rr,
          p.light + (map === "caldera" ? "77" : "44"),
        );
    }
    // Survey ticks are world anchored, so every descent has a visible scale.
    c.font = "10px ui-monospace,monospace";
    c.textAlign = "left";
    c.fillStyle = p.light + "77";
    const metersPerPixel = 1 / 0.58,
      tickStep = 250,
      zero = h * 0.39;
    for (
      let d = Math.floor((depth - zero * metersPerPixel) / tickStep) * tickStep;
      d < depth + (h - zero) * metersPerPixel;
      d += tickStep
    ) {
      if (d < 0) continue;
      const y = zero + (d - depth) * 0.58;
      if (y < 20 || y > h - 10) continue;
      line(
        c,
        [
          [w * 0.88, y],
          [w * 0.88 + 8, y],
        ],
        p.light + "66",
        1,
      );
      c.fillText(d.toLocaleString() + " m", w * 0.88 + 14, y + 3);
    }
    for (
      let d = Math.floor(depth / 1000) * 1000;
      d <= depth + 2000;
      d += 1000
    ) {
      if (d <= 0) continue;
      const y = h * 0.39 + (d - depth) * 0.58;
      if (y < -30 || y > h + 30) continue;
      const l = w * 0.5 - gap,
        r = w * 0.5 + gap;
      for (const xx of [l, r]) {
        box(c, xx - 7, y - 14, 14, 28, p.edge, 2);
        box(c, xx - 3, y - 8, 6, 16, p.light, 1);
        glow(c, xx, y, 23, p.light + "33");
      }
      line(
        c,
        [
          [l + 7, y],
          [l + 23, y],
        ],
        p.light + "66",
        1,
      );
      line(
        c,
        [
          [r - 23, y],
          [r - 7, y],
        ],
        p.light + "66",
        1,
      );
    }
    const shade = c.createLinearGradient(0, 0, w, 0);
    shade.addColorStop(0, "#03091077");
    shade.addColorStop(0.32, "#03091000");
    shade.addColorStop(0.68, "#03091000");
    shade.addColorStop(1, "#03091088");
    c.fillStyle = shade;
    c.fillRect(0, 0, w, h);
  }
  class Scene {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.map = "quarry";
      this.icon = "pod";
      this.depth = 0;
      this.target = 0;
      this.time = 0;
      this.effects = [];
      this.low = false;
      this.reduced = false;
      this.paused = false;
      this.flash = 0;
      this.flashColor = "#e4b77d";
      this.seed = 0;
    }
    equip(map, token) {
      this.map = palettes[map] ? map : "quarry";
      this.icon = token || "pod";
    }
    setDepth(depth, snap = false) {
      this.target = depth;
      if (snap || this.reduced) this.depth = depth;
    }
    burst(result) {
      this.flashColor = R.tier(result.rarity).color;
      this.flash = result.sensitive ? 0.15 : result.rarity / 100;
      const random = R.rng(this.target + result.rarity * 73);
      const count =
        this.low || this.reduced
          ? 8
          : Math.min(75, 18 + Math.floor(result.rarity * 0.55));
      for (let i = 0; i < count; i++)
        this.effects.push({
          a: random() * TAU,
          v: 30 + random() * 110,
          age: 0,
          life: 0.5 + random() * 1.1,
          size: 0.8 + random() * 2.8,
          color: result.sensitive ? "#c1ccc9" : R.tier(result.rarity).color,
        });
      this.effects = this.effects.slice(-110);
    }
    render(dt) {
      const can = this.canvas,
        c = this.ctx,
        rect = can.getBoundingClientRect(),
        w = rect.width,
        h = rect.height;
      if (!w || !h) return;
      const ratio = Math.min(devicePixelRatio || 1, 1.75);
      if (
        can.width !== Math.round(w * ratio) ||
        can.height !== Math.round(h * ratio)
      ) {
        can.width = Math.round(w * ratio);
        can.height = Math.round(h * ratio);
      }
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      if (!this.paused) this.time += Math.min(dt, 0.05);
      const old = this.depth;
      if (!this.paused)
        this.depth +=
          (this.target - this.depth) *
          (1 - Math.exp(-dt * (this.reduced ? 100 : 3.1)));
      if (Math.abs(this.target - this.depth) < 0.2) this.depth = this.target;
      const speed = clamp(
          (this.depth - old) / Math.max(0.001, dt) / 1200,
          0,
          1,
        ),
        p = palettes[this.map];
      background(
        c,
        w,
        h,
        this.map,
        this.depth,
        this.time,
        this.low || this.reduced,
      );
      const x = w * 0.5,
        y =
          h * 0.46 +
          (this.reduced ? 0 : Math.sin(this.time * 1.3) * 3) +
          speed * 18;
      if (!this.reduced) {
        for (let i = 0; i < 9; i++) {
          const a = i / 9;
          c.globalAlpha = speed * (1 - a) * 0.3;
          line(
            c,
            [
              [x + (i % 2 ? 1 : -1) * (16 + i * 8), y - 28 - a * 120],
              [x + (i % 2 ? 1 : -1) * (16 + i * 8), y - 42 - a * 120],
            ],
            p.light,
            1,
          );
        }
        c.globalAlpha = 1;
      }
      glow(c, x, y, 95, p.light + "22");
      icon(c, this.icon, x, y, 37, this.time, speed);
      box(c, x - 19, y + 49, 38, 18, "#12222bcc", 5);
      c.fillStyle = "#d7ddd4";
      c.font = "600 8px ui-monospace,monospace";
      c.textAlign = "center";
      c.fillText("YOU", x, y + 61);
      if (!this.paused) {
        this.flash = Math.max(0, this.flash - dt * 0.7);
        for (const q of this.effects) q.age += dt;
        this.effects = this.effects.filter((q) => q.age < q.life);
      }
      for (const q of this.effects) {
        const f = q.age / q.life;
        c.globalAlpha = (1 - f) * 0.8;
        const r = q.age * q.v;
        oval(
          c,
          x + Math.cos(q.a) * r,
          y + Math.sin(q.a) * r + q.age * q.age * 18,
          q.size * (1 - f) + 0.1,
          q.size * 0.65 + 0.1,
          q.color,
        );
      }
      c.globalAlpha = 1;
      if (this.flash > 0.35 && !this.reduced) {
        glow(c, x, y, 160, this.flashColor + "22");
        c.globalAlpha = (this.flash - 0.35) * 0.35;
        for (let i = 0; i < 10; i++) {
          const a = (i * TAU) / 10 + this.time * 0.03,
            r = 70 + (1 - this.flash) * 180;
          line(
            c,
            [
              [x + Math.cos(a) * r, y + Math.sin(a) * r * 0.55],
              [x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.32],
            ],
            this.flashColor,
            1,
          );
        }
        c.globalAlpha = 1;
      }
      if (this.flash > 0 && !this.reduced) {
        c.strokeStyle = this.flashColor + "66";
        c.lineWidth = 1.2;
        c.globalAlpha = this.flash * 0.7;
        c.beginPath();
        c.ellipse(
          x,
          y,
          25 + (1 - this.flash) * 180,
          10 + (1 - this.flash) * 60,
          0,
          0,
          TAU,
        );
        c.stroke();
        c.globalAlpha = 1;
      }
      const fade = c.createLinearGradient(0, 0, 0, h);
      fade.addColorStop(0, p.top + "ee");
      fade.addColorStop(0.22, p.top + "00");
      fade.addColorStop(0.8, p.bottom + "00");
      fade.addColorStop(1, p.bottom + "ee");
      c.fillStyle = fade;
      c.fillRect(0, 0, w, h);
    }
  }
  function preview(canvas, type, id) {
    const c = canvas.getContext("2d"),
      w = canvas.width,
      h = canvas.height;
    c.clearRect(0, 0, w, h);
    if (type === "maps") {
      background(c, w, h, id, 400, 3, true);
      icon(c, "pod", w * 0.5, h * 0.47, 19, 0);
    } else if (type === "icons") {
      background(c, w, h, "quarry", 0, 2, true);
      icon(c, id, w * 0.5, h * 0.48, 30, 1);
    } else {
      const colors = {
        carbon: ["#16222a", "#deb17b", "#e8e7dd"],
        midnight: ["#1d1b32", "#b9adfa", "#e8e4ef"],
        paper: ["#e7e0cb", "#3e6957", "#273d35"],
        terminal: ["#101c15", "#a9d38f", "#d1dfc7"],
      }[id];
      c.fillStyle = colors[0];
      c.fillRect(0, 0, w, h);
      box(c, 18, 18, w - 36, 8, colors[2] + "44", 2);
      box(c, 18, 34, w * 0.5, 5, colors[2] + "22", 2);
      box(c, 18, h - 32, w - 36, 16, colors[1], 3);
      oval(c, w - 32, 40, 7, 7, colors[1]);
    }
  }
  root.DeepScenery = { Scene, icon, preview, palettes };
})(globalThis);
