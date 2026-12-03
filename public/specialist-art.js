(function (root) {
  "use strict";
  const TAU = Math.PI * 2,
    C = 48,
    clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function disk(g, x, y, r, c) {
    if (r <= 0) return;
    g.fillStyle = c;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }
  function line(g, p, c, w = 2) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.beginPath();
    p.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p)));
    g.stroke();
  }
  function box(g, x, y, w, h, c, r = 2) {
    g.fillStyle = c;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
  }
  function fist(g, x, y, angle, size = 1, glow = false) {
    g.save();
    g.translate(x, y);
    g.rotate(angle + Math.PI / 2);
    g.scale(size, size);
    const m = g.createLinearGradient(-8, -10, 8, 8);
    m.addColorStop(0, "#f1bbb1");
    m.addColorStop(0.4, "#b94e58");
    m.addColorStop(1, "#702c3e");
    box(g, -8, -11, 16, 18, m, 5);
    box(g, -5, 5, 10, 6, "#acb6b4", 1);
    box(g, -10, -3, 5, 10, "#d1767a", 3);
    for (let i = 0; i < 4; i++)
      box(g, -6 + i * 3, -10, 2, 5, glow ? "#fff0d8" : "#edb2a4", 1);
    line(
      g,
      [
        [-5, 1],
        [5, 1],
      ],
      "#6e3544",
      1,
    );
    g.restore();
  }
  function trident(g, x, y, a, size = 1) {
    g.save();
    g.translate(x, y);
    g.rotate(a + Math.PI / 2);
    g.scale(size, size);
    line(
      g,
      [
        [0, 19],
        [0, -22],
      ],
      "#aa9258",
      3,
    );
    line(
      g,
      [
        [1, 15],
        [1, -21],
      ],
      "#f1dba5",
      1,
    );
    for (const s of [-1, 0, 1]) {
      line(
        g,
        [
          [0, -16],
          [s * 6, -22],
          [s * 6, -35 - (s === 0 ? 5 : 0)],
        ],
        "#f3d9a0",
        2.5,
      );
      g.fillStyle = "#e2e8d3";
      g.beginPath();
      g.moveTo(s * 6, -39 - (s === 0 ? 5 : 0));
      g.lineTo(s * 6 - 3, -32 - (s === 0 ? 5 : 0));
      g.lineTo(s * 6 + 3, -32 - (s === 0 ? 5 : 0));
      g.fill();
    }
    g.restore();
  }
  function cutlass(g, x, y, a, size = 1) {
    g.save();
    g.translate(x, y);
    g.rotate(a + Math.PI / 2);
    g.scale(size, size);
    line(
      g,
      [
        [0, 8],
        [0, -9],
      ],
      "#7e5c44",
      3,
    );
    g.fillStyle = "#c9d9d8";
    g.beginPath();
    g.moveTo(-2, -9);
    g.bezierCurveTo(-3, -24, 6, -35, 13, -37);
    g.bezierCurveTo(5, -26, 5, -17, 2, -9);
    g.closePath();
    g.fill();
    line(
      g,
      [
        [2, -12],
        [6, -25],
        [11, -34],
      ],
      "#f6eee0",
      1,
    );
    line(
      g,
      [
        [-6, -8],
        [5, -8],
        [8, -3],
        [4, 3],
      ],
      "#e0bf76",
      2,
    );
    g.restore();
  }
  function tower(g, d, l, a, time, t) {
    g.save();
    box(g, -23, -18, 46, 38, "#344d55", 5);
    line(
      g,
      [
        [-18, 16],
        [18, 16],
      ],
      "#a9b7ad",
      2,
    );
    if (d.id === "boxer") {
      // Pneumatic boxing machine: a steel receiver, optical visor and detached gauntlets.
      const metal = g.createLinearGradient(-18, -22, 20, 20);
      metal.addColorStop(0, "#adb9b7");
      metal.addColorStop(0.4, "#526a75");
      metal.addColorStop(1, "#243c4b");
      for (const side of [-1, 1]) {
        box(g, side * 16 - 5, -9, 10, 25, "#273d48", 3);
        line(
          g,
          [
            [side * 16, -7],
            [side * 16, 13],
          ],
          "#8ca4a6",
          2,
        );
        disk(g, side * 16, 14, 3, "#bdba9c");
      }
      box(g, -15, -20, 30, 32, metal, 5);
      box(g, -11, -16, 22, 9, "#152d3a", 3);
      box(g, -8, -13, 16, 3, l >= 5 ? "#ffcfa0" : "#a3e8df", 1);
      box(g, -9, -3, 18, 13, "#803f4b", 3);
      for (let i = 0; i < 3; i++) box(g, -6, -1 + i * 3, 12, 1, "#d29886", 0);
      disk(g, 0, 6, 3, "#eadba8");
      for (const side of [-1, 1]) {
        const flurry =
          t?.flurryLeft > 0 || time - (t?.flurryStarted ?? -10) < 0.8;
        const age = time - (t?.punchAt ?? -10),
          ext =
            !flurry && age >= 0 && age < 0.23
              ? Math.sin((age / 0.23) * Math.PI) * 14
              : 0;
        const x = side * 23 + Math.cos(a) * ext,
          y = -5 + Math.sin(a) * ext;
        if (!flurry)
          line(
            g,
            [
              [side * 16, -2],
              [side * 22, -5],
              [x, y],
            ],
            "#8b9fa3",
            4,
          );
        fist(g, x, y, a, 0.75);
      }
      if (l >= 4) {
        box(g, -17, 10, 34, 6, "#c6b480", 2);
        box(g, -5, 10, 10, 7, "#e8d7a0", 1);
      }
    } else {
      // Upright captain, pressure cylinders, braided hose, brass nozzle and worn coat.
      for (const side of [-1, 1]) {
        box(g, side * 11 - 5, 10, 10, 13, "#263a43", 3);
        box(g, side * 12 - 6, 19, 12, 5, "#7b7054", 2);
      }
      box(g, -24, -17, 12, 31, "#2b4f60", 5);
      box(g, -22, -15, 8, 24, "#62b9c8", 3);
      line(
        g,
        [
          [-20, -12],
          [-20, 5],
        ],
        "#c9f0e6",
        1,
      );
      box(g, -25, -10, 14, 3, "#a8ab91", 1);
      box(g, -25, 5, 14, 3, "#a8ab91", 1);
      const coat = g.createLinearGradient(-15, -17, 14, 18);
      coat.addColorStop(0, "#567783");
      coat.addColorStop(0.45, "#27475a");
      coat.addColorStop(1, "#182f42");
      g.fillStyle = coat;
      g.beginPath();
      g.moveTo(-13, -15);
      g.lineTo(12, -15);
      g.quadraticCurveTo(14, 6, 19, 19);
      g.lineTo(3, 16);
      g.lineTo(0, 8);
      g.lineTo(-3, 18);
      g.lineTo(-18, 19);
      g.closePath();
      g.fill();
      line(
        g,
        [
          [-10, -11],
          [-6, 5],
          [0, 8],
          [7, -10],
        ],
        "#d5be88",
        2,
      );
      box(g, -12, 6, 24, 5, "#6d513f", 1);
      box(g, -3, 5, 6, 7, "#dab86c", 1);
      for (const side of [-1, 1]) {
        disk(g, side * 13, -11, 4, "#c2af85");
        for (let i = 0; i < 3; i++)
          box(g, side * 12 - 2, -14 + i * 3, 4, 1, "#e1ce96", 0);
      }
      disk(g, 0, -19, 8, "#c9ad8c");
      g.fillStyle = "#5c4b3d";
      g.beginPath();
      g.moveTo(-6, -17);
      g.lineTo(0, -7);
      g.lineTo(6, -17);
      g.fill();
      line(
        g,
        [
          [-5, -19],
          [-2, -19],
        ],
        "#27343c",
        1,
      );
      line(
        g,
        [
          [2, -19],
          [5, -19],
        ],
        "#27343c",
        1,
      );
      g.fillStyle = "#263e50";
      g.beginPath();
      g.moveTo(-17, -25);
      g.quadraticCurveTo(-8, -33, 0, -28);
      g.quadraticCurveTo(10, -34, 18, -25);
      g.lineTo(0, -21);
      g.closePath();
      g.fill();
      line(
        g,
        [
          [-16, -25],
          [0, -22],
          [17, -25],
        ],
        "#d6bc80",
        2,
      );
      disk(g, 0, -26, 2, "#b9ded0");
      line(
        g,
        [
          [-19, 14],
          [-10, 18],
          [10, 7],
          [15, -5],
        ],
        "#243847",
        5,
      );
      line(
        g,
        [
          [-19, 14],
          [-10, 18],
          [10, 7],
          [15, -5],
        ],
        "#8daca8",
        2,
      );
      const attacking =
        t?.waterWeapon !== "water" && time - (t?.weaponAt ?? -10) < 0.35;
      const swing = attacking
        ? Math.sin(((time - t.weaponAt) / 0.35) * Math.PI) * 0.7
        : 0;
      if (l >= 4 && !(t?.tridentRecoverAt > time))
        trident(g, 15, -3, a + swing, 0.65);
      else cutlass(g, 15, 0, a + swing, 0.65);
      g.save();
      g.translate(-6, -5);
      g.rotate(a + Math.PI / 2);
      line(
        g,
        [
          [0, 8],
          [0, -21],
        ],
        "#aebebb",
        7,
      );
      box(g, -6, -22, 12, 6, "#d7c58b", 2);
      box(g, -3, -25, 6, 4, "#86d8e1", 1);
      box(g, -8, -7, 16, 4, "#345368", 1);
      g.restore();
      if (l >= 5) {
        line(
          g,
          [
            [-11, -10],
            [-6, -5],
            [0, -8],
            [6, -5],
            [11, -10],
          ],
          "#e2c989",
          2,
        );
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
    // The hood stays upright; only the scythe winds up.
    if (Math.cos(angle) < -0.3) g.scale(-1, 1);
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
      disk(g, side * 4, -14, winding ? 2 : 1.1, "#f24d58");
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
    disk(g, 0, 7, 3, "#bd293c");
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
    g.strokeStyle = winding ? "#ff7782" : "#d99193";
    g.lineWidth = winding ? 2.4 : 1.2;
    g.beginPath();
    g.moveTo(10, -29);
    g.bezierCurveTo(-4, -40, -23, -28, -29, -12);
    g.stroke();
    disk(g, 13, -25, 3, "#f6636b");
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

  // Shaded, articulated hand silhouettes with modeled palms, fingers, nails and tendons.
  function hand(g, x, y, f, side = 1, heavy = false) {
    const lift =
        Math.sin((Math.min(1, f / 0.25) * Math.PI) / 2) * (heavy ? 12 : 44),
      sink = heavy ? 0 : clamp((f - 0.73) / 0.27, 0, 1) * 65;
    g.save();
    g.translate(x + side * 14, y - lift + sink);
    g.scale(side, 1);
    const skin = g.createLinearGradient(-12, 0, 14, 12);
    skin.addColorStop(0, "#2e2029");
    skin.addColorStop(0.35, "#94786d");
    skin.addColorStop(0.6, "#ba9c83");
    skin.addColorStop(1, "#46333a");
    g.fillStyle = skin;
    g.beginPath();
    g.moveTo(-8, 27);
    g.bezierCurveTo(-10, 15, -11, 1, -8, -7);
    g.bezierCurveTo(-7, -16, 4, -17, 10, -7);
    g.bezierCurveTo(14, 3, 9, 11, 7, 27);
    g.closePath();
    g.fill();
    const curl = clamp((f - 0.22) * 3, 0, 1);
    const lengths = [21, 27, 25, 19];
    function bone(a, b, w) {
      const dx = b.x - a.x,
        dy = b.y - a.y,
        len = Math.hypot(dx, dy);
      g.save();
      g.translate(a.x, a.y);
      g.rotate(Math.atan2(dy, dx));
      const shade = g.createLinearGradient(0, -w, 0, w);
      shade.addColorStop(0, "#3c3035");
      shade.addColorStop(0.3, "#d6bda0");
      shade.addColorStop(0.65, "#a18b75");
      shade.addColorStop(1, "#5c4547");
      box(g, -w * 0.4, -w / 2, len + w * 0.8, w, shade, w * 0.45);
      disk(g, len, 0, w * 0.47, "#bca58b");
      line(
        g,
        [
          [len - 1, -w * 0.33],
          [len + 1, w * 0.2],
        ],
        "#6d5050",
        0.65,
      );
      g.restore();
    }
    for (let i = 0; i < 4; i++) {
      const fx = -8 + i * 5,
        fy = -6,
        len = lengths[i];
      const a = { x: fx, y: fy + 2 },
        b = { x: fx - 2 + i * 0.4, y: fy - len * 0.5 },
        c = { x: fx + curl * (7 - i), y: fy - len },
        d = { x: fx + curl * (13 - i * 1.7), y: fy - len + 8 + curl * 5 };
      bone(a, b, 4.4);
      bone(b, c, 3.7);
      bone(c, d, 2.8);
      g.save();
      g.translate(d.x, d.y);
      g.rotate(Math.atan2(d.y - c.y, d.x - c.x));
      box(g, -3, -1, 3.8, 2, "#e1d4b2", 1);
      g.restore();
      line(
        g,
        [
          [fx, fy + 4],
          [fx + 1, 17],
        ],
        "#c3a98e",
        0.7,
      );
    }
    g.fillStyle = skin;
    g.beginPath();
    g.moveTo(6, 9);
    g.bezierCurveTo(22, 8, 24, -5, 19, -8);
    g.bezierCurveTo(14, -13, 13, 0, 7, 0);
    g.closePath();
    g.fill();
    line(
      g,
      [
        [13, 3],
        [18, -3],
      ],
      "#dcc4a1",
      1.2,
    );
    line(
      g,
      [
        [-5, 9],
        [1, 12],
        [5, 7],
      ],
      "#66504e",
      1,
    );
    g.restore();
  }
  function undeadHands(g, x, y, f, heavy = false, low = false) {
    for (const side of [-1, 1]) {
      g.save();
      const reach = Math.min(1, f * 5),
        sink = heavy ? 0 : clamp((f - 0.73) / 0.27, 0, 1) * 65;
      line(
        g,
        [
          [x + side * 36, y + 22],
          [x + side * 25, y + 7],
          [x + side * 14, y - 22 * reach + sink],
        ],
        "#352831",
        11,
      );
      line(
        g,
        [
          [x + side * 35, y + 20],
          [x + side * 24, y + 4],
          [x + side * 14, y - 22 * reach + sink],
        ],
        "#a18a76",
        5,
      );
      hand(g, x, y, f, side, heavy);
      g.restore();
    }
  }
  // Curved tapered tentacle mesh; suckers follow the actual curved underside.
  function tentacle(g, x, y, height, lean, time, low = false, width = 18) {
    const pts = [],
      n = 44;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      let px = x + lean * u + Math.sin(u * Math.PI) * 30,
        py = y - height * u;
      if (u > 0.72) {
        const v = (u - 0.72) / 0.28,
          theta = v * Math.PI * 1.65,
          baseX = x + lean * 0.72 + Math.sin(0.72 * Math.PI) * 30,
          baseY = y - height * 0.72,
          r = height * 0.18;
        px = baseX + (1 - Math.cos(theta)) * r;
        py = baseY - Math.sin(theta) * r - v * height * 0.12;
      }
      pts.push({ x: px, y: py, w: width * Math.pow(1 - u, 0.7) + 0.8 });
    }
    const normals = pts.map((p, i) => {
      const prev = pts[Math.max(0, i - 1)],
        next = pts[Math.min(n, i + 1)],
        len = Math.hypot(next.x - prev.x, next.y - prev.y) || 1;
      return { x: -(next.y - prev.y) / len, y: (next.x - prev.x) / len };
    });
    const skin = g.createLinearGradient(
      x - width,
      y,
      x + width + lean,
      y - height,
    );
    skin.addColorStop(0, "#3b1123");
    skin.addColorStop(0.3, "#8c203e");
    skin.addColorStop(0.55, "#d24d62");
    skin.addColorStop(0.75, "#992a43");
    skin.addColorStop(1, "#56172d");
    g.fillStyle = skin;
    g.strokeStyle = "#4e1b2e";
    g.lineWidth = 1.5;
    g.beginPath();
    for (let i = 0; i <= n; i++) {
      const p = pts[i],
        v = normals[i];
      i
        ? g.lineTo(p.x + v.x * p.w, p.y + v.y * p.w)
        : g.moveTo(p.x + v.x * p.w, p.y + v.y * p.w);
    }
    for (let i = n; i >= 0; i--) {
      const p = pts[i],
        v = normals[i];
      g.lineTo(p.x - v.x * p.w, p.y - v.y * p.w);
    }
    g.closePath();
    g.fill();
    g.stroke();
    if (!low) {
      line(
        g,
        pts
          .slice(1, -2)
          .map((p, i) => [
            p.x + normals[i + 1].x * p.w * 0.7,
            p.y + normals[i + 1].y * p.w * 0.7,
          ]),
        "#ed7a813d",
        2,
      );
    }
    for (let i = 2; i < n - 2; i += low ? 4 : 2) {
      const p = pts[i],
        v = normals[i];
      for (const side of [-1, 1]) {
        const xx = p.x + v.x * p.w * 0.42 * side,
          yy = p.y + v.y * p.w * 0.42 * side,
          r = Math.max(1.1, p.w * 0.24);
        disk(g, xx, yy, r + 1, "#681d37");
        disk(g, xx, yy, r, "#ec979d");
        disk(g, xx + 0.3, yy + 0.4, r * 0.53, "#7a2d43");
      }
    }
  }
  function spray(g, t, game, low) {
    if (!t.waterSpraying || t.stunUntil > game.time) return;
    const r = t.waterReach || game.stats(t).range;
    g.save();
    g.translate(t.x, t.y);
    g.rotate(t.angle);
    g.lineCap = "round";
    for (let j = 0; j < (low ? 3 : 5); j++) {
      const points = [];
      for (let i = 0; i < 10; i++) {
        const x = 20 + ((r - 20) * i) / 9;
        points.push([
          x,
          Math.sin(i * 1.8 - game.time * 25 + j) * (0.8 + i * 0.25) +
            (j - 2) * i * 0.6,
        ]);
      }
      line(g, points, j === 2 ? "#e0fbf1cc" : "#72cddd88", j === 2 ? 3 : 1.5);
    }
    for (let i = 0; i < (low ? 7 : 18); i++) {
      const f = (game.time * 2 + i * 0.117) % 1,
        x = 22 + f * (r - 22);
      disk(g, x, Math.sin(i * 8) * f * 10, (1 - f) * 1.7 + 0.5, "#b6f0edbb");
    }
    g.restore();
  }
  function draw(g, game, low = false) {
    for (const t of game.towers) {
      const time = game.time;
      if (t.kind === "boxer") {
        const flurry = time - (t.flurryStarted ?? -10) < 0.8;
        const e = game.enemies.find((e) => e.id === t.punchTarget && !e.dead);
        if (e && flurry) {
          g.save();
          const a = Math.atan2(e.y - t.y, e.x - t.x),
            dx = e.x - t.x,
            dy = e.y - t.y;
          for (let i = 0; i < (low ? 5 : 10); i++) {
            const f = (time * 6 + i * 0.131) % 1,
              off = Math.sin(i * 7.1) * 24,
              x = t.x + dx * (0.3 + f * 0.7) - Math.sin(a) * off,
              y = t.y + dy * (0.3 + f * 0.7) + Math.cos(a) * off;
            g.globalAlpha = Math.sin(f * Math.PI) * 0.85;
            line(
              g,
              [
                [x - Math.cos(a) * 22, y - Math.sin(a) * 22],
                [x - Math.cos(a) * 7, y - Math.sin(a) * 7],
              ],
              "#f5eee1",
              1,
            );
            fist(g, x, y, a, 0.65 + (i % 3) * 0.1, true);
          }
          g.restore();
        }
        const age = time - (t.punchImpact?.time ?? -10);
        if (age >= 0 && age < 0.16) {
          const p = t.punchImpact,
            f = age / 0.16;
          g.save();
          g.globalAlpha = 1 - f;
          for (let i = 0; i < 5; i++) {
            const a = (i * TAU) / 5;
            line(
              g,
              [
                [p.x + Math.cos(a) * 5, p.y + Math.sin(a) * 5],
                [
                  p.x + Math.cos(a) * (12 + f * 12),
                  p.y + Math.sin(a) * (12 + f * 12),
                ],
              ],
              "#fff0d1",
              1.5,
            );
          }
          g.restore();
        }
      }
      if (t.kind === "tesla") {
        const age = time - (t.dischargeAt ?? -10);
        if (age >= 0 && age < 0.8) {
          const r = game.stats(t).range * 1.25,
            f = age / 0.8;
          g.save();
          g.globalAlpha = 1 - f;
          for (let i = 0; i < (low ? 12 : 24); i++) {
            const a = (i * TAU) / (low ? 12 : 24),
              pts = [[t.x, t.y]];
            for (let k = 1; k <= 5; k++) {
              const rr = (r * f * k) / 5,
                aa = a + Math.sin(k * 8 + i) * 0.07;
              pts.push([t.x + Math.cos(aa) * rr, t.y + Math.sin(aa) * rr]);
            }
            line(g, pts, "#64bff44f", 7);
            line(g, pts, "#e0f8ff", 1.6);
          }
          g.strokeStyle = "#b6eaff";
          g.lineWidth = 3;
          g.beginPath();
          g.arc(t.x, t.y, Math.max(1, r * f), 0, TAU);
          g.stroke();
          g.restore();
        }
      }
      if (t.disabledUntil > time || t.mirrorCoolUntil > time) {
        g.save();
        for (let i = 0; i < (low ? 3 : 7); i++) {
          const f = (time * 0.6 + i * 0.16) % 1;
          g.globalAlpha = (1 - f) * 0.24;
          disk(
            g,
            t.x + Math.sin(i * 3 + f * 3) * 10,
            t.y - 14 - f * 55,
            4 + f * 10,
            "#a8b0a7",
          );
        }
        g.restore();
      }
      if (t.kind === "mirror" && !t.mirrorPanel && t.level >= 2) {
        g.save();
        box(g, t.x - 18, t.y + 28, 36, 3, "#203843", 1);
        box(
          g,
          t.x - 18,
          t.y + 28,
          36 * clamp((t.mirrorHeat || 0) / 8, 0, 1),
          3,
          t.mirrorCoolUntil > time ? "#84b4c4" : "#ee8763",
          1,
        );
        g.restore();
      }
      if (t.kind !== "corsair") continue;
      spray(g, t, game, low);
      const age = time - (t.weaponAt ?? -10);
      if (
        (t.waterWeapon === "cutlass" || t.waterWeapon === "trident") &&
        age >= 0 &&
        age < 0.34
      ) {
        const f = age / 0.34,
          r = t.waterWeapon === "trident" ? C * 2.1 : C * 1.35;
        g.save();
        g.translate(t.x, t.y);
        g.rotate(t.angle);
        g.globalAlpha = Math.sin(f * Math.PI) * 0.9;
        if (t.waterWeapon === "trident")
          line(
            g,
            [
              [20, -3],
              [20 + r * Math.sin(f * Math.PI), 0],
            ],
            "#d7e8d1",
            2,
          );
        else {
          g.strokeStyle = "#dde8d6";
          g.lineWidth = 3;
          g.beginPath();
          g.arc(0, 0, r, -0.9 + f * 0.6, 0.6 + f * 0.6);
          g.stroke();
          g.lineWidth = 1;
          g.strokeStyle = "#fff9e6";
          g.stroke();
        }
        g.restore();
      }
      const flight = t.tridentFlight;
      if (flight) {
        let x = flight.x,
          y = flight.y,
          angle = flight.angle;
        const f = clamp(
          (time - flight.start) / (flight.hitAt - flight.start),
          0,
          1,
        );
        if (time < flight.hitAt) {
          x = flight.fromX + (flight.x - flight.fromX) * f;
          y =
            flight.fromY +
            (flight.y - flight.fromY) * f -
            Math.sin(f * Math.PI) * 20;
        } else if (time > flight.returnAt) {
          const back = clamp(
            (time - flight.returnAt) / (flight.until - flight.returnAt),
            0,
            1,
          );
          x = flight.x + (t.x - flight.x) * back;
          y =
            flight.y + (t.y - flight.y) * back - Math.sin(back * Math.PI) * 22;
          angle = Math.atan2(t.y - flight.y, t.x - flight.x);
        }
        trident(g, x, y, angle, 0.8);
      }
      const k = t.kraken;
      if (!k || k.until <= time) continue;
      const p = root.GridDefense.position(game.arena, k.lane, k.progress),
        rise = clamp((time - k.start) / 0.85, 0, 1);
      g.save();
      g.fillStyle = "#341e2c44";
      g.beginPath();
      g.ellipse(p.x, p.y, C * 3.1, C * 0.8, 0, 0, TAU);
      g.fill();
      g.restore();
      const before = clamp((k.slamAt - time) / 1.3, 0, 1),
        impactAge = k.slamPoint ? time - k.slamPoint.time : 10;
      for (const side of [-1, 1]) {
        const slam = impactAge >= 0 && impactAge < 0.55,
          height = slam
            ? 22 + Math.pow(impactAge / 0.55, 2) * 20
            : (k.slamAt - time < 0.22
                ? 24 +
                  130 * Math.pow(Math.max(0, (k.slamAt - time) / 0.22), 0.45)
                : 95 + Math.sin(before * Math.PI) * 65) * rise;
        tentacle(
          g,
          p.x + side * 95,
          p.y + 25,
          height,
          side * (slam ? -70 : -25),
          time,
          low,
          slam ? 24 : 21,
        );
      }
      if (k.slamPoint) {
        const q = k.slamPoint,
          age = time - q.time;
        if (age < 1.4) {
          const f = age / 1.4;
          g.save();
          g.globalAlpha = 1 - f;
          for (let i = 0; i < 8; i++) {
            const a = (i * TAU) / 8;
            line(
              g,
              [
                [q.x, q.y],
                [q.x + Math.cos(a) * 25, q.y + Math.sin(a) * 15],
                [q.x + Math.cos(a + 0.16) * 65, q.y + Math.sin(a + 0.16) * 35],
              ],
              "#352c2d",
              3,
            );
            if (!low)
              disk(
                g,
                q.x + Math.cos(a) * (20 + f * 70),
                q.y + Math.sin(a) * (10 + f * 40) - Math.sin(f * Math.PI) * 25,
                3 * (1 - f),
                "#a5967a",
              );
          }
          g.restore();
        }
      }
      for (const grab of k.grabs) {
        if (grab.done) continue;
        const f = clamp((time - grab.start) / (grab.end - grab.start), 0, 1),
          up =
            Math.sin((Math.min(1, f / 0.3) * Math.PI) / 2) *
            (grab.heavy ? 12 : 44),
          shake = f > 0.3 ? Math.sin(time * 38) * 3 : 0;
        for (const side of [-1, 1])
          tentacle(
            g,
            grab.x + side * 28,
            grab.y + 16,
            up + 14,
            side * -22 + shake,
            time,
            low,
            grab.heavy ? 10 : 8,
          );
      }
      for (const b of k.bursts) {
        const age = time - b.time;
        if (age < 0 || age > 0.7) continue;
        const f = age / 0.7;
        g.save();
        g.globalAlpha = 1 - f;
        for (let i = 0; i < (low ? 5 : 13); i++) {
          const a = i * 2.4,
            r = 8 + f * (20 + (i % 4) * 8);
          disk(
            g,
            b.x + Math.cos(a) * r,
            b.y - 20 + Math.sin(a) * r + f * f * 20,
            (1 - f) * (2 + (i % 3)),
            b.heavy ? "#dc8d9c" : "#a82f4c",
          );
        }
        g.restore();
      }
    }
  }
  function reaping(g, game, low = false) {
    for (const t of game.towers) {
      if (t.kind !== "reaper" || !(t.reapVisualUntil > game.time)) continue;
      const winding = t.reapCutAt > game.time,
        age = game.time - (t.reaperImpactAt ?? game.time),
        r = t.reapRadius || C * 3.5;
      g.save();
      g.translate(t.x, t.y);
      if (winding) {
        const f = clamp(
            (game.time - t.reapStartAt) / (t.reapCutAt - t.reapStartAt),
            0,
            1,
          ),
          fog = g.createRadialGradient(0, 0, 4, 0, 0, r * 0.9);
        fog.addColorStop(0, "#1e0b19c9");
        fog.addColorStop(0.5, "#6a142744");
        fog.addColorStop(1, "#340c1c00");
        g.fillStyle = fog;
        g.fillRect(-r, -r, r * 2, r * 2);
        for (let i = 0; i < (low ? 9 : 22); i++) {
          const q = (game.time * 0.6 + i * 0.117) % 1,
            a = i * 2.4,
            rr = (1 - q) * (r * 0.7),
            x = Math.cos(a) * rr,
            y = Math.sin(a) * rr * 0.4 - q * 26;
          g.globalAlpha = Math.sin(q * Math.PI) * (0.3 + f * 0.6);
          line(
            g,
            [
              [x + Math.cos(a) * 14, y + Math.sin(a) * 5],
              [x, y],
            ],
            "#b72d4e",
            1.2,
          );
          disk(g, x, y, 1.2 + f, "#ff6d79");
        }
        g.globalAlpha = 1;
        disk(g, 0, -13, 2 + f * 2, "#ff7a84");
      } else if (age >= 0 && age < 0.9) {
        const f = age / 0.9;
        g.rotate(t.angle);
        g.globalAlpha = (1 - f) * 0.9;
        // A single filled blade-shaped sweep with a narrow bright cutting edge.
        g.fillStyle = "#661c31bb";
        g.beginPath();
        g.moveTo(18, -12);
        g.bezierCurveTo(r * 0.8, -r * 0.7, r * 1.1, -r * 0.2, r * 0.8, r * 0.5);
        g.bezierCurveTo(r * 0.83, 0, r * 0.5, -r * 0.2, 18, -12);
        g.fill();
        g.strokeStyle = "#f7b3ad";
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(22, -14);
        g.bezierCurveTo(r * 0.8, -r * 0.7, r * 1.1, -r * 0.2, r * 0.8, r * 0.5);
        g.stroke();
      }
      g.restore();
    }
  }
  root.GridSpecialArt = { tower, reaper, draw, reaping, undeadHands };
})(globalThis);
