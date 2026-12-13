(function (root) {
  "use strict";
  const TAU = Math.PI * 2,
    C = 48,
    clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n)),
    smooth = (n) => {
      n = clamp(n);
      return n * n * (3 - 2 * n);
    };
  function box(g, x, y, w, h, c, r = 2) {
    g.fillStyle = c;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
  }
  function line(g, p, c, w = 2) {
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
    g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), a, 0, TAU);
    g.fill();
  }
  function point(game, f) {
    return root.GridDefense.position(
      game.arena,
      0,
      clamp(f) * game.arena.paths[0].total,
    );
  }
  function shot(game) {
    const s = game.campaign.scene,
      t = s.time;
    return {
      s,
      t,
      index: Math.min(2, Math.floor(t / 4)),
      local: t % 4,
      m: game.campaignMission(),
    };
  }
  function anchor(game, index) {
    return point(game, [0.1, 0.52, 0.89][index]);
  }
  function frame(game, v, base) {
    if (!game.campaign?.scene) return base;
    const q = shot(game),
      at = anchor(game, q.index),
      pan = smooth(q.local / 4);
    return {
      x: at.x + (pan - 0.5) * 55,
      y: at.y - 22,
      z: Math.min(2.1, (v.usableW || v.w) / 470, (v.usableH || v.h) / 300),
    };
  }
  function truck(g, x, y, a, t, core = false) {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    oval(g, 0, 5, 36, 16, "#06151a66");
    for (const s of [-1, 1])
      for (const at of [-23, 13]) {
        box(g, at - 5, s * 14 - 4, 11, 8, "#12242b");
        line(
          g,
          [
            [at - 3, s * 14],
            [at + 3, s * 14],
          ],
          "#8a9389",
          1,
        );
      }
    box(g, -31, -13, 46, 26, "#4d635a", 4);
    box(g, -27, -11, 36, 22, "#789078", 3);
    for (let i = 0; i < 4; i++)
      line(
        g,
        [
          [-24 + i * 8, -10],
          [-24 + i * 8, 10],
        ],
        "#425d56",
        1,
      );
    box(g, 13, -14, 19, 28, "#9ca892", 4);
    box(g, 23, -11, 6, 22, "#172d35");
    line(
      g,
      [
        [25, -10],
        [25, 10],
      ],
      "#6eacb2",
      1,
    );
    box(g, 12, -14, 3, 28, "#41595c");
    for (const y of [-10, 10]) {
      box(g, 30, y - 2, 3, 4, "#fff1bd");
      box(g, -32, y - 2, 3, 4, "#e17866");
    }
    if (core) {
      oval(g, -10, 0, 9, 9, "#18333e");
      oval(g, -10, 0, 5 + Math.sin(t * 3) * 0.6, 5, "#a8e5d9");
      line(
        g,
        [
          [-19, 0],
          [-1, 0],
        ],
        "#efffdc",
        1,
      );
    }
    g.restore();
  }
  function crew(g, x, y, a, t, color) {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    oval(g, 0, 4, 10, 7, "#081b2455");
    for (const s of [-1, 1]) {
      box(g, -3 + Math.sin(t * 8 + s) * 3, s * 5 - 2, 9, 4, "#253e45");
      box(g, 1, s * 6 - 1, 8, 3, color);
    }
    box(g, -4, -6, 12, 12, color, 3);
    box(g, -5, -4, 6, 8, "#314850");
    oval(g, 6, 0, 5, 6, "#c9b899");
    box(g, 4, -7, 6, 14, "#5c7565");
    box(g, 8, -4, 3, 8, "#1b3d47");
    g.restore();
  }
  function engine(g, x, y, t, m, collapse = 0) {
    g.save();
    g.translate(x, y);
    const pulse = Math.sin(t * 3) * 0.5 + 0.5;
    oval(g, 3, 12, 55, 28, "#08182077");
    for (const side of [-1, 1]) {
      g.save();
      g.translate(side * 33, collapse * 18);
      g.rotate(side * collapse * 0.6);
      box(g, -10, -29, 20, 58, "#213540", 6);
      for (let i = 0; i < 8; i++) {
        const y = -25 + ((i * 8 + t * 8) % 52);
        line(
          g,
          [
            [-9, y],
            [9, y],
          ],
          "#6d7f79",
          2,
        );
      }
      g.restore();
    }
    box(g, -29, -29, 58, 58, "#3e5154", 9);
    box(g, -23, -24, 46, 48, "#7d8580", 7);
    box(g, -19, -20, 38, 40, "#283e49", 5);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + t * 0.35;
      line(
        g,
        [
          [Math.cos(a) * 10, Math.sin(a) * 10],
          [Math.cos(a) * 20, Math.sin(a) * 20],
        ],
        m.color,
        3,
      );
    }
    oval(g, 0, 0, 9 + pulse, 9 + pulse, collapse ? "#293f46" : m.color);
    oval(g, -2, -2, 4, 4, "#e3f4de");
    for (const s of [-1, 1]) {
      box(g, s * 20 - 6, -36 - collapse * 15, 12, 22, "#52666b");
      box(
        g,
        s * 20 - 3,
        -39 - collapse * 15,
        6,
        13,
        collapse ? "#8b7462" : "#d7c08a",
      );
    }
    if (m.id === 1)
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05;
        line(
          g,
          [
            [Math.cos(a) * 14, Math.sin(a) * 14],
            [Math.cos(a + 0.2) * 37, Math.sin(a + 0.2) * 32],
            [Math.cos(a) * 52, Math.sin(a) * 42],
          ],
          "#7b6494",
          4,
        );
      }
    if (m.id === 2)
      for (const side of [-1, 1]) {
        box(g, side * 55 - 15, -13, 30, 26, "#607f8c", 6);
        oval(g, side * 55, 0, 13, 6, "#b3e6e1");
        line(
          g,
          [
            [side * 38, 0],
            [side * 75, Math.sin(t * 9) * 6],
          ],
          "#c5edf0",
          1.2,
        );
      }
    if (m.id === 3)
      for (let i = 0; i < 5; i++) {
        box(g, -25 + i * 10, 19, 6, 15, "#9c6d4b");
        line(
          g,
          [
            [-23 + i * 10, 21],
            [-23 + i * 10, 30],
          ],
          "#ffc176",
          2,
        );
      }
    g.restore();
  }
  function relay(g, x, y, t, m, power, broken = false) {
    g.save();
    g.translate(x, y);
    // A bolted service platform supports relays even beside flooded or suspended roads.
    box(g, -34, -9, 68, 39, "#203b46", 5);
    box(g, -31, -12, 62, 34, "#697d78", 4);
    for (const xx of [-27, 27])
      for (const yy of [-7, 17]) oval(g, xx, yy, 1.5, 1.5, "#c7cbb4");
    oval(g, 0, 8, 35, 15, "#0a1c2577");
    box(g, -25, -12, 50, 26, "#334851", 5);
    box(g, -19, -17, 38, 9, "#7c918c");
    for (let i = 0; i < 3; i++) {
      const y = -28 - i * 11,
        dx = broken ? i * 5 : 0;
      box(g, -12 + dx, y, 24, 8, "#4d666b");
      line(
        g,
        [
          [-10 + dx, y + 2],
          [10 + dx, y + 2],
        ],
        power ? m.color : "#232f35",
        2,
      );
    }
    line(
      g,
      [
        [0, -51],
        [0, -74],
      ],
      "#adc0b3",
      3,
    );
    oval(g, 0, -75, 4, 4, power ? "#d6ffdd" : "#a66e65");
    if (power) {
      g.globalAlpha = 0.3 * (1 - ((t * 0.7) % 1));
      g.strokeStyle = m.color;
      g.lineWidth = 1.5;
      g.beginPath();
      g.ellipse(
        0,
        -75,
        12 + ((t * 0.7) % 1) * 50,
        4 + ((t * 0.7) % 1) * 18,
        0,
        0,
        TAU,
      );
      g.stroke();
    }
    g.restore();
  }
  function fragments(g, x, y, t, color, low) {
    for (let i = 0; i < (low ? 9 : 24); i++) {
      const a = i * 2.399,
        r = (16 + (i % 5) * 9) * t;
      box(
        g,
        x + Math.cos(a) * r,
        y + Math.sin(a) * r * 0.5 - Math.sin(clamp(t) * Math.PI) * 25,
        3 + (i % 3),
        3,
        color,
      );
    }
  }
  function world(g, game, low) {
    if (!game.campaign?.scene) return;
    const { s, t, index, local, m } = shot(game),
      a = anchor(game, index),
      f = local / 4,
      out = s.beat === "outro",
      mid = s.beat === "midpoint",
      color = m.color;
    g.save();
    if (index === 0) {
      const route = 0.1 + (out ? 0.018 : 0.026) * Math.max(0, local - 1);
      for (let i = 2; i >= 0; i--) {
        const p = point(game, route - i * 0.014);
        truck(g, p.x, p.y, p.angle, t, out ? i === 0 : i === 1);
      }
      const p = point(game, 0.1);
      for (let i = 0; i < 3; i++)
        crew(
          g,
          p.x - 36 + i * 22 + (mid ? Math.sin(t) * 2 : 0),
          p.y + 36,
          p.angle,
          t + i,
          "#b4c8a3",
        );
      if (mid) {
        relay(g, a.x + 62, a.y - 40, t, m, false, true);
        for (let i = 0; i < 8; i++) {
          const p = (t * 1.2 + i * 0.13) % 1;
          oval(
            g,
            a.x + 64 + Math.sin(i * 2) * 13,
            a.y - 60 - p * 35,
            3,
            6,
            "#866d6655",
          );
        }
      }
      if (out) {
        relay(g, a.x + 65, a.y - 35, t, m, true);
        fragments(g, a.x - 70, a.y - 15, f, "#7b8176", low);
      }
    } else if (index === 1) {
      if (m.id === 3) {
        const heat = out ? 1 - smooth(f) : 0.8 + Math.sin(t * 2) * 0.1;
        g.save();
        g.translate(a.x + 72, a.y - 34);
        oval(g, 0, 10, 65, 46, "#1d2b34");
        oval(g, 0, 0, 60, 44, "#6c6255");
        oval(g, 0, 0, 49, 34, "#26343d");
        for (let i = 0; i < 12; i++) {
          const an = (i * TAU) / 12;
          line(
            g,
            [
              [Math.cos(an) * 42, Math.sin(an) * 29],
              [Math.cos(an) * 58, Math.sin(an) * 41],
            ],
            "#a29275",
            3,
          );
        }
        g.globalAlpha = heat;
        oval(g, 0, 0, 37, 23, "#e68746");
        oval(g, -3, -4, 26, 14, "#ffd495");
        for (let i = 0; i < (low ? 6 : 15); i++) {
          const h = (t * 0.65 + i * 0.173) % 1;
          oval(
            g,
            Math.sin(i * 2.4) * 30,
            8 - h * 70,
            3 * (1 - h) + 0.2,
            9 * (1 - h),
            "#ffd29699",
          );
        }
        g.restore();
      }
      if (out) {
        engine(g, a.x, a.y, t, m, smooth(f));
        fragments(g, a.x, a.y, f * 1.5, "#a6b29c", low);
        g.globalAlpha = 1 - smooth((f - 0.5) / 0.5);
        for (let i = 0; i < 6; i++)
          oval(
            g,
            a.x + Math.sin(i * 2) * 25,
            a.y - 15 - f * 60 - i * 6,
            8 + f * 12,
            6 + f * 8,
            "#c6a57c66",
          );
        g.globalAlpha = 1;
      } else {
        engine(g, a.x + (1 - smooth(f)) * 75, a.y, t, m);
        relay(g, a.x - 80, a.y - 20, t, m, false, true);
        if (m.id === 0) {
          const p = point(game, 0.485);
          truck(g, p.x, p.y, p.angle, t, true);
        }
        if (m.id === 1)
          for (let i = 0; i < 7; i++) {
            const z = smooth((f - i * 0.025) / 0.65);
            line(
              g,
              [
                [a.x + Math.cos(i) * 20, a.y + Math.sin(i) * 15],
                [a.x + Math.cos(i) * 80 * z, a.y + Math.sin(i) * 50 * z],
              ],
              "#9f7ab3",
              3,
            );
            oval(
              g,
              a.x + Math.cos(i) * 80 * z,
              a.y + Math.sin(i) * 50 * z,
              5,
              8,
              "#c0a3d1",
            );
          }
        if (m.id === 2)
          for (let i = 0; i < 6; i++) {
            const h = (f * 2 + i * 0.15) % 1;
            fragments(
              g,
              a.x - 45 + i * 18,
              a.y + 42 + h * 75,
              h,
              "#8eaaa9",
              true,
            );
            line(
              g,
              [
                [a.x - 80, a.y + 40],
                [a.x + 80, a.y + 40],
              ],
              "#364d5c",
              3,
            );
          }
        if (m.id === 3) {
          const rad = 18 + Math.sin(t * 2) * 7;
          oval(g, a.x + 80, a.y - 30, rad, rad * 0.6, "#ffaf7255");
          for (let i = 0; i < (low ? 6 : 15); i++) {
            const h = (f + i * 0.13) % 1;
            oval(
              g,
              a.x + 80 + Math.sin(i * 2) * 26,
              a.y - 30 - h * 60,
              3 + 3 * (1 - h),
              8 * (1 - h),
              i % 2 ? "#f6a45d99" : "#f9d08a99",
            );
          }
        }
        if (mid) {
          const flash = clamp((f - 0.65) * 5);
          g.globalAlpha = flash * 0.7;
          line(
            g,
            [
              [a.x, a.y],
              [a.x - 80, a.y - 20],
            ],
            color,
            3,
          );
          g.globalAlpha = 1;
        }
      }
    } else {
      const powered = out || (mid && f > 0.4);
      relay(g, a.x + 15, a.y - 20, t, m, powered);
      for (let i = 0; i < 3; i++) {
        const walk = smooth(f) * 36;
        crew(
          g,
          a.x - 75 + walk + i * 13,
          a.y + 18 + i * 13,
          -0.5,
          t + i,
          "#afc2a6",
        );
      }
      if (out) {
        const p = point(game, 0.89 + f * 0.045);
        truck(g, p.x - 35, p.y, p.angle, t, true);
        if (m.id === 3) {
          for (let i = 0; i < 8; i++) {
            const h = (t * 0.25 + i * 0.11) % 1;
            oval(g, a.x - 100 + i * 27, a.y - 85 - h * 30, 2, 2, "#ffdfb599");
          }
        }
      } else {
        truck(g, a.x - 70 + smooth(f) * 35, a.y - 20, 0, t, true);
        if (powered) {
          const e = smooth((f - 0.4) / 0.4);
          line(
            g,
            [
              [a.x - 35, a.y - 20],
              [a.x + 15, a.y - 20],
            ],
            color,
            2,
          );
          oval(g, a.x + 15, a.y - 40, 10 + e * 15, 10 + e * 15, color + "33");
        }
      }
    }
    // Foreground dust and weather are animated on story time, independent of simulation speed.
    if (!low)
      for (let i = 0; i < 13; i++) {
        const p = (t * 0.2 + i * 0.071) % 1;
        oval(
          g,
          a.x - 160 + i * 27 + Math.sin(t + i) * 5,
          a.y + 60 - p * 150,
          1,
          1,
          color + "66",
        );
      }
    g.restore();
  }
  function wrap(g, text, w) {
    const words = text.split(" "),
      lines = [];
    let line = "";
    for (const word of words) {
      const q = line ? line + " " + word : word;
      if (g.measureText(q).width > w && line) {
        lines.push(line);
        line = word;
      } else line = q;
    }
    if (line) lines.push(line);
    return lines;
  }
  function hud(g, game, w, h) {
    if (!game.campaign?.scene) return;
    const { s, t, m, index, local } = shot(game),
      bar = Math.min(58, h * 0.08);
    g.save();
    g.fillStyle = "#07151cee";
    g.fillRect(0, 0, w, bar);
    g.fillRect(0, h - bar - 24, w, bar + 24);
    const cuts = (1 - smooth(local / 0.28)) * 0.7,
      fade = Math.max(1 - smooth(t / 0.65), smooth((t - 11.5) / 0.5));
    g.fillStyle = "#061319";
    g.globalAlpha = Math.max(cuts, fade);
    g.fillRect(0, bar, w, h - bar * 2 - 24);
    g.globalAlpha = 1;
    const copy = (
        s.beat === "intro"
          ? m.opening
          : s.beat === "midpoint"
            ? m.midpoint
            : m.ending
      ).split(". "),
      sentence = copy[Math.min(copy.length - 1, index)];
    g.font = "500 " + Math.min(16, w / 52) + "px system-ui";
    g.textAlign = "center";
    g.fillStyle = "#e4ecdf";
    const lines = wrap(g, sentence, Math.min(760, w - 55));
    lines.forEach((q, i) => g.fillText(q, w / 2, h - bar - 2 + i * 20));
    g.fillStyle = m.color;
    g.font = "600 10px system-ui";
    g.fillText(
      (s.beat === "intro"
        ? "ARRIVAL"
        : s.beat === "midpoint"
          ? "CONTACT"
          : "AFTERMATH") +
        " · " +
        m.place.toUpperCase(),
      w / 2,
      h - 14,
    );
    g.fillStyle = m.color;
    g.fillRect(0, h - 2, w * (t / s.total), 2);
    g.restore();
  }
  root.GridCampaignArt = { frame, world, hud };
})(globalThis);
