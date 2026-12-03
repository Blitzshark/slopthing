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
      if (Math.cos(a) < -0.3) g.scale(-1, 1);
      const age = time - (t?.punchAt ?? -10),
        p =
          !(t?.flurryUntil > time) && age >= 0 && age < 0.23
            ? Math.sin((age / 0.23) * Math.PI)
            : 0,
        hand = (t?.boxerHand || 0) % 2 ? 1 : -1;
      for (const side of [-1, 1]) {
        box(g, side * 9 - 4, 7, 8, 15, "#253d4b", 2);
        box(g, side * 10 - 6, 18, 12, 5, "#c5c2ac", 2);
      }
      const shirt = g.createLinearGradient(-13, -12, 12, 15);
      shirt.addColorStop(0, l >= 4 ? "#752f37" : "#a64e4d");
      shirt.addColorStop(1, "#542c38");
      box(g, -13, -11, 26, 27, shirt, 5);
      for (const side of [-1, 1]) {
        const ext = side === hand ? p * 18 : 0;
        if (!(t?.flurryUntil > time))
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
        if (!(t?.flurryUntil > time))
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
          l >= 4 ? "#bd7370" : "#d2746b",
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
      box(g, -10, -20, 20, 8, l >= 3 ? "#303f50" : "#793943", 3);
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
      if (l >= 5) {
        box(g, -10, 5, 20, 5, "#d6ba7a", 1);
        disk(g, 0, 8, 4, "#f2dfae");
      }
    } else if (d.id === "mimic") {
      const mist = g.createRadialGradient(0, 0, 3, 0, 0, 25);
      mist.addColorStop(0, "#f3f6f5");
      mist.addColorStop(1, "#829597");
      g.fillStyle = mist;
      g.beginPath();
      g.moveTo(-19, 15);
      g.bezierCurveTo(-27, -4, -13, -24, 2, -20);
      g.bezierCurveTo(22, -27, 29, 1, 18, 17);
      g.quadraticCurveTo(1, 10, -19, 15);
      g.fill();
      disk(g, -7, -5, 3, "#3c535b");
      disk(g, 7, -5, 3, "#3c535b");
      line(
        g,
        [
          [-6, 5],
          [6, 5],
        ],
        "#536970",
        2,
      );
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
      sink = heavy ? 0 : clamp((f - 0.73) / 0.27, 0, 1) * 44;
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
    const fade = 1 - clamp((f - 0.72) / 0.65, 0, 1);
    if (fade <= 0) return;
    for (const side of [-1, 1]) {
      g.save();
      g.globalAlpha *= fade;
      const reach = Math.min(1, f * 5),
        sink = heavy ? 0 : clamp((f - 0.73) / 0.27, 0, 1) * 20;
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
      if (f > 0.72) {
        const fog = g.createRadialGradient(x, y, 4, x, y, 48);
        fog.addColorStop(0, "#071620aa");
        fog.addColorStop(1, "#07162000");
        g.globalAlpha *= clamp((f - 0.72) * 2, 0, 1);
        g.fillStyle = fog;
        g.fillRect(x - 50, y - 35, 100, 85);
      }
      g.restore();
    }
  }
  // Curved tapered tentacle mesh; suckers follow the actual curved underside.
  function draw(g, game, low = false) {
    for (const t of game.towers) {
      const time = game.time;
      if (t.kind === "boxer") {
        const flurry = time < (t.flurryUntil ?? -10);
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
    }
    aftermath(g, game, low);
  }
  const ghosts = new WeakMap();
  function ghostImage(actor, game) {
    let image = ghosts.get(actor);
    if (image) return image;
    image = document.createElement("canvas");
    image.width = image.height = 224;
    const c = image.getContext("2d");
    c.filter = "brightness(0)";
    const art = root.GridArt.create(c);
    art.enemy(
      {
        ...actor,
        x: 112,
        y: 112,
        px: 112,
        py: 112,
        electroUntil: 0,
        hitAt: -100,
        warnUntil: 0,
        attackWarnUntil: 0,
        skillWarnUntil: 0,
        chasmPullUntil: 0,
        iceCubeUntil: 0,
        rangerMarkUntil: 0,
        burnUntil: 0,
      },
      game,
      1,
      true,
    );
    ghosts.set(actor, image);
    return image;
  }
  function aftermath(g, game, low) {
    for (const e of game.electrocutions || []) {
      const age = game.time - e.start,
        ash = e.lethal ? clamp((age - 1.4) / 1.2, 0, 1) : 0,
        scale = e.actor.kind === "boss" ? 1.7 : e.actor.air ? 1.15 : 1;
      g.save();
      g.translate(
        e.x + (ash ? 0 : Math.sin(game.time * 93 + e.id) * 4),
        e.y + (ash ? 0 : Math.cos(game.time * 117 + e.id) * 3),
      );
      if (!ash || ash < 0.25) {
        g.save();
        g.globalAlpha = 1 - ash * 4;
        g.drawImage(ghostImage(e.actor, game), -112, -112);
        g.scale(scale, scale);
        g.strokeStyle = "#f2fbf6";
        g.lineWidth = 2;
        g.lineCap = "round";
        disk(g, 0, -13, 5, "#e6f8f8");
        disk(g, -2, -14, 1.5, "#102230");
        disk(g, 2, -14, 1.5, "#102230");
        line(
          g,
          [
            [0, -8],
            [0, 9],
          ],
          "#e8f7f5",
          2,
        );
        for (let i = 0; i < 4; i++)
          line(
            g,
            [
              [-6, -6 + i * 3],
              [0, -3 + i * 3],
              [6, -6 + i * 3],
            ],
            "#e9f7fa",
            1.4,
          );
        for (const side of [-1, 1]) {
          line(
            g,
            [
              [side * 4, -5],
              [side * 11, 2],
              [side * 14, 7],
            ],
            "#f2ffff",
            2,
          );
          line(
            g,
            [
              [0, 8],
              [side * 7, 14],
              [side * 9, 22],
            ],
            "#e9f9fc",
            2,
          );
        }
        for (let i = 0; i < (low ? 4 : 8); i++) {
          const a = (i * TAU) / (low ? 4 : 8) + game.time * 0.2,
            pts = [];
          for (let k = 0; k < 5; k++) {
            const r = 13 + k * 6,
              aa = a + Math.sin(k * 7 + e.id + game.time * 24) * 0.12;
            pts.push([Math.cos(aa) * r, Math.sin(aa) * r]);
          }
          line(g, pts, "#9de6ff", 1.5);
        }
        g.restore();
      }
      if (e.lethal && age > 1.25) {
        g.save();
        g.globalAlpha = (1 - ash) * 0.85;
        for (let i = 0; i < (low ? 16 : 34); i++) {
          const a = i * 2.399,
            drift = Math.sin(i * 6) * ash * 30,
            x = Math.cos(a) * (12 + (i % 4) * 5) * (1 - ash * 0.4) + drift,
            y = -12 + Math.sin(a) * 24 * (1 - ash) + ash * ash * 32;
          disk(
            g,
            x,
            y,
            (1 - ash * 0.6) * (1 + (i % 3) * 0.35),
            i % 3 ? "#5b6060" : "#b1b4aa",
          );
        }
        g.restore();
      }
      g.restore();
    }
    for (const t of game.towers)
      if (t.mimic) {
        const left = Math.max(0, t.mimicUntil - game.elapsed);
        g.save();
        box(g, t.x - 17, t.y + 28, 34, 3, "#31474d", 1);
        box(g, t.x - 17, t.y + 28, (34 * left) / 30, 3, "#dce4e3", 1);
        g.fillStyle = "#dce5e3";
        g.textAlign = "center";
        g.font = "9px monospace";
        g.fillText(Math.ceil(left) + "s", t.x, t.y + 42);
        g.restore();
        if (t.mimicMissile) {
          const m = t.mimicMissile,
            f = clamp((game.time - m.start) / (m.at - m.start), 0, 1);
          line(
            g,
            [
              [m.x, m.y - 180 * (1 - f)],
              [m.x, m.y - 180 * (1 - f) - 18],
            ],
            "#e9eeec",
            4,
          );
        }
      }
    for (const f of game.mimicFades || []) {
      const age = clamp((game.time - f.start) / (f.until - f.start), 0, 1);
      g.save();
      g.translate(f.x, f.y);
      g.globalAlpha = 1 - age;
      for (let i = 0; i < (low ? 10 : 24); i++) {
        const a = i * 2.4,
          r = 5 + age * (18 + (i % 5) * 7);
        g.save();
        g.translate(Math.cos(a) * r, Math.sin(a) * r - age * 25);
        g.rotate(age * 3 + i);
        box(
          g,
          -2,
          -4,
          4 * (1 - age * 0.6),
          8 * (1 - age * 0.6),
          i % 3 ? "#d8dfdc" : "#859b9c",
          1,
        );
        g.restore();
      }
      g.restore();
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
