(function (root) {
  "use strict";
  const TAU = Math.PI * 2,
    clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
    smooth = (v) => {
      v = clamp(v);
      return v * v * (3 - 2 * v);
    };
  function line(g, p, c, w = 1) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.beginPath();
    p.forEach((a, i) => (i ? g.lineTo(...a) : g.moveTo(...a)));
    g.stroke();
  }
  function oval(g, x, y, rx, ry, c, a = 0) {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), a, 0, TAU);
    g.fill();
  }
  function poly(g, p, c) {
    g.fillStyle = c;
    g.beginPath();
    p.forEach((a, i) => (i ? g.lineTo(...a) : g.moveTo(...a)));
    g.closePath();
    g.fill();
  }
  function gradient(g, x, y, w, h, a, b) {
    const c = g.createLinearGradient(x - w, y - h, x + w, y + h);
    c.addColorStop(0, a);
    c.addColorStop(1, b);
    return c;
  }
  const halos = new Map();
  function glow(g, x, y, r, color) {
    let c = halos.get(color);
    if (!c) {
      c = document.createElement("canvas");
      c.width = c.height = 96;
      const ctx = c.getContext("2d"),
        v = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
      v.addColorStop(0, color);
      v.addColorStop(1, color.slice(0, 7) + "00");
      ctx.fillStyle = v;
      ctx.fillRect(0, 0, 96, 96);
      halos.set(color, c);
    }
    g.drawImage(c, x - r, y - r, r * 2, r * 2);
  }
  function diskArc(g, r, front, time, color, width) {
    g.save();
    g.rotate(-0.19);
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    g.ellipse(
      0,
      0,
      r * 1.72,
      r * 0.38,
      0,
      front ? 0 : Math.PI,
      front ? Math.PI : TAU,
    );
    g.stroke();
    g.restore();
  }
  function gravityField(g, x, y, r, time, strength, low) {
    g.save();
    g.translate(x, y);
    g.globalAlpha *= strength;
    const shade = g.createRadialGradient(0, 0, r * 0.25, 0, 0, r * 3.8);
    shade.addColorStop(0, "#02040b00");
    shade.addColorStop(0.35, "#04071688");
    shade.addColorStop(1, "#04071600");
    oval(g, 0, 0, r * 3.8, r * 3.3, shade);
    // Nearby light bends toward the well, tracing a warped spatial grid.
    if (!low)
      for (let side = -3; side <= 3; side++)
        for (const vertical of [false, true]) {
          const offset = side * r * 0.47;
          g.strokeStyle = "#afbbd322";
          g.lineWidth = 0.65;
          g.beginPath();
          for (let i = 0; i <= 16; i++) {
            const u = (i / 8 - 1) * r * 2.5,
              d = Math.hypot(u, offset),
              bend = 1 - 0.53 * Math.exp((-d * d) / (r * r * 2.7));
            const x = vertical ? offset * bend : u,
              y = vertical ? u : offset * bend;
            i ? g.lineTo(x, y) : g.moveTo(x, y);
          }
          g.stroke();
        }
    for (let i = 0; i < (low ? 8 : 24); i++) {
      const f = (time * 0.19 + i * 0.127) % 1,
        a = i * 2.399 + f * 1.1,
        rr = r * (2.8 - f * 1.6),
        x = Math.cos(a) * rr,
        y = Math.sin(a) * rr * 0.49;
      g.save();
      g.translate(x, y);
      g.rotate(a + time * 0.3);
      g.globalAlpha *= Math.sin(f * Math.PI) * 0.65;
      poly(
        g,
        [
          [-3, -1],
          [-1, -4],
          [4, -2],
          [3, 3],
          [-2, 3],
        ],
        i % 3 ? "#8c919a" : "#dec8ac",
      );
      g.restore();
    }
    g.restore();
  }
  function blackHole(g, x, y, r, time, form = 1, collapse = 0, low = false) {
    g.save();
    g.translate(x, y);
    g.globalAlpha *=
      Math.min(1, form * 2) * (1 - clamp((collapse - 0.1) / 0.9));
    const scale = smooth(form) * (1 - smooth(collapse / 0.42)),
      radius = Math.max(0.05, r * scale);
    glow(g, 0, 0, r * 2.4, "#cb926b2a");
    if (!low && scale > 0.05) {
      // A split, Doppler-shifted halo gives the disk depth around its black silhouette.
      g.save();
      g.rotate(-0.19);
      g.strokeStyle = "#96baff44";
      g.lineWidth = 4;
      g.beginPath();
      g.ellipse(0, 0, radius * 1.92, radius * 0.48, 0, Math.PI, TAU);
      g.stroke();
      g.strokeStyle = "#ffaf6e66";
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(0, 0, radius * 1.92, radius * 0.48, 0, 0, Math.PI);
      g.stroke();
      g.restore();
    }
    // Lensed starlight curves around the event horizon, with the back of the disk occluded by the sphere.
    for (let i = 0; i < (low ? 8 : 18); i++) {
      const a = i * 2.399 + time * (0.35 + (i % 3) * 0.15),
        orbit = r * (1.7 + (i % 5) * 0.15),
        drift = (time * 0.4 + i * 0.23) % 1;
      const x = Math.cos(a) * orbit * (1 - drift * 0.2),
        y = Math.sin(a) * orbit * 0.48;
      g.strokeStyle = i % 3 ? "#c4bedb66" : "#f4d5aa88";
      g.lineWidth = 0.8;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(
        x * 0.6,
        y * 0.2,
        Math.cos(a + 0.2) * radius * 1.2,
        Math.sin(a + 0.2) * radius * 0.6,
      );
      g.stroke();
      oval(g, x, y, 1, 1, i % 3 ? "#e7deef" : "#ffe9c7");
    }
    if (scale > 0.01) {
      for (let i = 0; i < 4; i++)
        diskArc(
          g,
          radius * (1 + i * 0.06),
          false,
          time,
          ["#a5756033", "#dca27688", "#f2c696", "#fff0cb"][i],
          [15, 8, 3, 1.1][i],
        );
      g.strokeStyle = "#e1be9988";
      g.lineWidth = 1.2;
      g.beginPath();
      g.ellipse(
        0,
        -radius * 0.08,
        radius * 1.04,
        radius * 1.15,
        0,
        Math.PI,
        TAU,
      );
      g.stroke();
      const shade = g.createRadialGradient(
        -radius * 0.2,
        -radius * 0.3,
        0,
        0,
        0,
        radius,
      );
      shade.addColorStop(0, "#000106");
      shade.addColorStop(0.94, "#020209");
      shade.addColorStop(1, "#684b48");
      oval(g, 0, 0, radius, radius, shade);
      g.strokeStyle = "#f6d8b1";
      g.lineWidth = 1.25;
      g.beginPath();
      g.arc(0, 0, radius * 1.015, 0, TAU);
      g.stroke();
      for (let i = 0; i < 4; i++)
        diskArc(
          g,
          radius * (1 + i * 0.06),
          true,
          time,
          ["#b8815c55", "#e6b17baa", "#f1cca1", "#fff3d3"][i],
          [11, 6, 2.5, 0.85][i],
        );
      for (let i = 0; i < (low ? 5 : 12); i++) {
        const a = time * (1.8 + (i % 3) * 0.2) + (i * TAU) / 12,
          rr = radius * (1.4 + (i % 3) * 0.1);
        g.save();
        g.rotate(-0.19);
        g.strokeStyle = i % 3 ? "#ffe8c7" : "#eebf92";
        g.lineWidth = i % 2 ? 1 : 1.5;
        g.beginPath();
        g.ellipse(0, 0, rr * 1.2, rr * 0.27, 0, a, a + 0.15);
        g.stroke();
        g.restore();
      }
    }
    if (collapse > 0) {
      const f = clamp(collapse / 0.9);
      g.strokeStyle = "#e6dbcc66";
      g.lineWidth = 1 + 4 * (1 - f);
      g.beginPath();
      g.ellipse(0, 0, r * (0.4 + f * 3.1), r * (0.12 + f * 0.8), -0.19, 0, TAU);
      g.stroke();
      if (!low) {
        g.save();
        g.globalAlpha *= Math.exp(-collapse * 12);
        line(
          g,
          [
            [-r * 3.5, 0],
            [r * 3.5, 0],
          ],
          "#fff6df",
          2,
        );
        line(
          g,
          [
            [0, -r * 1.8],
            [0, r * 1.8],
          ],
          "#e6ecff",
          1,
        );
        g.restore();
      }
      g.globalAlpha *= 1 - f;
      const shock = r * (0.2 + f * 3.4);
      glow(g, 0, 0, r * (1 - f) + 6, "#ffe7c688");
      for (let i = 0; i < (low ? 10 : 22); i++) {
        const a = (i * TAU) / (low ? 10 : 22) + 0.3,
          inner = shock * 0.6,
          outer = shock * (0.9 + (i % 4) * 0.08);
        line(
          g,
          [
            [Math.cos(a) * inner, Math.sin(a) * inner * 0.65],
            [Math.cos(a) * outer, Math.sin(a) * outer * 0.65],
          ],
          i % 3 ? "#d4b99e" : "#fff1d5",
          i % 3 ? 1 : 2,
        );
      }
      g.strokeStyle = "#dcbda899";
      g.lineWidth = 1.2;
      g.beginPath();
      g.ellipse(0, 0, shock, shock * 0.6, 0, 0, TAU);
      g.stroke();
    }
    g.restore();
  }
  function chain(g, a, b, time, fade = 1) {
    g.save();
    g.globalAlpha *= fade;
    const length = Math.hypot(b.x - a.x, b.y - a.y),
      n = Math.min(20, Math.max(2, Math.ceil(length / 7)));
    line(
      g,
      [
        [a.x, a.y],
        [b.x, b.y],
      ],
      "#571d2a77",
      3,
    );
    for (let i = 0; i <= n; i++) {
      const f = i / n,
        x = a.x + (b.x - a.x) * f,
        y = a.y + (b.y - a.y) * f;
      g.save();
      g.translate(x, y);
      g.rotate(Math.atan2(b.y - a.y, b.x - a.x));
      g.strokeStyle = i % 3 ? "#c4828d" : "#e4c3b5";
      g.lineWidth = 1;
      g.beginPath();
      g.ellipse(0, 0, 3, i % 2 ? 1.1 : 2, 0, 0, TAU);
      g.stroke();
      g.restore();
    }
    g.restore();
  }
  function guillotine(g, x, y, time, form = 1, drop = 0, fade = 1) {
    g.save();
    g.translate(x, y);
    g.globalAlpha *= fade * Math.min(1, form * 3);
    glow(g, 0, -24, 90, "#aa354c22");
    oval(g, 0, 9, 54, 16, "#160e1cd9");
    const top = 12 - 108 * smooth(form),
      width = 30;
    for (const side of [-1, 1]) {
      const xx = side * width;
      poly(
        g,
        [
          [xx - 5, 12],
          [xx - 5, top],
          [xx + 5, top - 3],
          [xx + 6, 13],
        ],
        gradient(g, xx, top / 2, 6, 55, "#ada18e", "#3d3940"),
      );
      poly(
        g,
        [
          [xx + 5, top - 3],
          [xx + 10, top + 1],
          [xx + 10, 15],
          [xx + 6, 13],
        ],
        "#302b37",
      );
      line(
        g,
        [
          [xx - 3, 10],
          [xx - 3, top + 2],
        ],
        "#e0c6b5",
        1,
      );
      for (let i = 0; i < 4; i++) {
        const yy = top + ((12 - top) * (i + 0.4)) / 4;
        oval(g, xx, yy, 1.4, 1.4, "#6d4854");
      }
      poly(
        g,
        [
          [xx - 9, 14],
          [xx + 12, 14],
          [xx + 15, 20],
          [xx - 12, 20],
        ],
        "#433842",
      );
    }
    poly(
      g,
      [
        [-38, top + 1],
        [38, top + 1],
        [41, top + 10],
        [-41, top + 10],
      ],
      gradient(g, 0, top + 5, 40, 10, "#c5b69a", "#57434a"),
    );
    // A carved funerary mask and hooked crossbeam make the silhouette read as a single machine.
    poly(
      g,
      [
        [-10, top - 14],
        [0, top - 19],
        [10, top - 14],
        [9, top - 2],
        [4, top + 5],
        [-4, top + 5],
        [-9, top - 2],
      ],
      "#bcb69b",
    );
    poly(
      g,
      [
        [-7, top - 10],
        [-2, top - 8],
        [-3, top - 4],
        [-7, top - 5],
      ],
      "#292436",
    );
    poly(
      g,
      [
        [7, top - 10],
        [2, top - 8],
        [3, top - 4],
        [7, top - 5],
      ],
      "#292436",
    );
    for (const side of [-1, 1])
      line(
        g,
        [
          [side * 9, top - 11],
          [side * 17, top - 20],
          [side * 19, top - 27],
        ],
        "#bcb69b",
        2,
      );
    const bladeY = top + 25 + (82 * form - 10) * smooth(drop);
    for (const side of [-1, 1])
      chain(
        g,
        { x: side * 18, y: top + 7 },
        { x: side * 18, y: bladeY - 6 },
        time,
        0.85,
      );
    poly(
      g,
      [
        [-22, bladeY - 10],
        [22, bladeY - 10],
        [22, bladeY + 5],
        [-22, bladeY + 16],
      ],
      gradient(g, 0, bladeY, 25, 15, "#e8dbcd", "#746a7c"),
    );
    line(
      g,
      [
        [-22, bladeY + 16],
        [22, bladeY + 5],
      ],
      "#fff1df",
      1.3,
    );
    line(
      g,
      [
        [-19, bladeY - 7],
        [19, bladeY - 7],
      ],
      "#a55b6c",
      1.7,
    );
    oval(g, 0, bladeY - 4, 2, 2, "#6b3b4a");
    if (drop > 0.95) {
      for (let i = 0; i < 6; i++) {
        const a = (i * TAU) / 6,
          r = 18 + (1 - fade) * 45;
        line(
          g,
          [
            [Math.cos(a) * 8, 12],
            [Math.cos(a) * r, 12 + Math.sin(a) * r * 0.4],
          ],
          "#bc7787",
          1.5,
        );
      }
    }
    g.restore();
  }
  function cleave(g, t, q, now, low) {
    if (now < q.start || now > q.until) return;
    const sweep = clamp((now - q.start) / 0.42),
      fade = clamp((q.until - now) / 0.3),
      direction = q.step === 1 ? -1 : 1,
      angle = q.angle - q.arc * direction + sweep * q.arc * 2 * direction,
      r = q.range * (0.72 + sweep * 0.23);
    g.save();
    g.translate(t.x, t.y);
    g.globalAlpha *= fade;
    for (let i = 0; i < (low ? 2 : 4); i++) {
      const end = angle - direction * i * 0.16,
        start = end - direction * (q.step === 2 ? 0.95 : 0.6);
      g.strokeStyle = i ? "#833c5155" : "#dfc7b4";
      g.lineWidth = i ? (q.step === 2 ? 10 : 5) : 2.2;
      g.beginPath();
      g.arc(
        0,
        0,
        Math.max(3, r - i * 4),
        Math.min(start, end),
        Math.max(start, end),
      );
      g.stroke();
    }
    if (now >= q.at) {
      const f = clamp((now - q.at) / 0.4);
      for (let i = 0; i < 5; i++) {
        const a = q.angle - 0.4 + i * 0.2,
          rr = r * 0.75 + f * 20;
        line(
          g,
          [
            [Math.cos(a) * rr, Math.sin(a) * rr],
            [Math.cos(a) * (rr + 9), Math.sin(a) * (rr + 9)],
          ],
          q.step === 2 ? "#f5dcc2" : "#ba8e91",
          1,
        );
      }
    }
    g.restore();
  }
  function groundbreaker(g, q, now, low) {
    const f = clamp((now - q.start) / (q.until - q.start));
    g.save();
    g.translate(q.x, q.y);
    g.globalAlpha *= 1 - f;
    oval(
      g,
      0,
      7,
      q.radius * (0.3 + f * 0.7),
      q.radius * (0.12 + f * 0.22),
      "#302b2d55",
    );
    for (let i = 0; i < (low ? 5 : 9); i++) {
      const a = (i * TAU) / 9 + q.start * 0.2,
        r = q.radius * (0.6 + (i % 3) * 0.15);
      line(
        g,
        [
          [Math.cos(a) * 8, Math.sin(a) * 4],
          [Math.cos(a + 0.12) * r * 0.5, Math.sin(a + 0.12) * r * 0.25],
          [Math.cos(a) * r, Math.sin(a) * r * 0.5],
        ],
        "#2b3038",
        2,
      );
      line(
        g,
        [
          [Math.cos(a + 0.12) * r * 0.5 + 1, Math.sin(a + 0.12) * r * 0.25 - 1],
          [Math.cos(a) * r + 1, Math.sin(a) * r * 0.5 - 1],
        ],
        "#c9b99b99",
        0.7,
      );
      const x = Math.cos(a) * r * f,
        y =
          Math.sin(a) * r * f * 0.4 - Math.sin(f * Math.PI) * (9 + (i % 3) * 4);
      poly(
        g,
        [
          [x - 3, y],
          [x + 1, y - 5],
          [x + 5, y - 1],
          [x + 2, y + 3],
        ],
        i % 2 ? "#b4a48b" : "#78827d",
      );
    }
    g.restore();
  }
  function draw(g, game, low) {
    const now = game.time;
    for (const t of game.towers) {
      if (t.blackHole?.until > now) {
        const q = t.blackHole;
        const f = 1;
        gravityField(
          g,
          q.x,
          q.y,
          42,
          now,
          q.collapsed ? clamp(1 - (now - q.collapseAt) / 0.8) : 0.8,
          low,
        );
        blackHole(
          g,
          q.x,
          q.y,
          42,
          now,
          f,
          q.collapsed ? now - q.collapseAt : 0,
          low,
        );
      }
      if (t.kind === "reaper" && !t.necromancer && !t.evolving) {
        if (t.graveStrike) cleave(g, t, t.graveStrike, now, low);
        const q = t.lastRites;
        if (q && q.until > now) {
          const drop = clamp((now - q.dropAt + 0.18) / 0.18),
            fade = clamp((q.until - now) / 0.65);
          if (!q.dropped)
            for (const id of q.targets) {
              const e = game.enemies.find((e) => e.id === id && !e.dead);
              if (e)
                chain(
                  g,
                  { x: q.x + (e.x < q.x ? -31 : 31), y: q.y - 5 },
                  { x: e.x, y: e.y - 3 },
                  now,
                  fade,
                );
            }
          guillotine(g, q.x, q.y, now, 1, drop, fade);
        }
      }
      if (t.groundbreaker?.until > now)
        groundbreaker(g, t.groundbreaker, now, low);
    }
  }
  function castBackdrop(g, game, scene, now) {
    const t = game.towers.find((t) => t.id === scene.towerId);
    if (!t) return;
    const p = root.GridCasting.progress(scene),
      q = t.holeCharge || t.ritesCharge;
    if (!q) return;
    if (scene.kind === "singularity") {
      const f = smooth((p - 0.1) / 0.6),
        low = !!game._lowEffects;
      gravityField(g, q.x, q.y, 42, now / 1000, f, low);
      glow(g, t.x, t.y, 75, "#a4c9ee44");
      g.save();
      g.globalAlpha = Math.sin(p * Math.PI) * 0.6;
      for (let i = 0; i < (low ? 2 : 5); i++) {
        const h = (p * 2 + i * 0.2) % 1,
          x = t.x + (q.x - t.x) * h,
          y = t.y + (q.y - t.y) * h - Math.sin(h * Math.PI) * (14 + i * 7);
        line(
          g,
          [
            [t.x, t.y],
            [x, y],
            [q.x, q.y],
          ],
          i % 2 ? "#d7c7b688" : "#acd0ee66",
          0.8,
        );
        oval(g, x, y, 2, 2, "#fff2d7");
      }
      g.restore();
    } else {
      const f = smooth(p / 0.82);
      guillotine(g, q.x, q.y, now / 1000, f, 0, 1);
      for (const e of game.enemies
        .filter((e) => !e.dead && Math.hypot(e.x - q.x, e.y - q.y) < 64)
        .slice(0, 10))
        chain(
          g,
          { x: q.x + (e.x < q.x ? -31 : 31), y: q.y - 5 },
          { x: e.x, y: e.y - 3 },
          now / 1000,
          f,
        );
    }
  }
  function castForeground(g, game, scene, now) {
    const t = game.towers.find((t) => t.id === scene.towerId),
      q = t?.holeCharge || t?.ritesCharge;
    if (!q) return;
    const p = root.GridCasting.progress(scene);
    if (scene.kind === "last-rites") {
      const f = smooth(p / 0.82);
      for (const e of game.enemies
        .filter((e) => !e.dead && Math.hypot(e.x - q.x, e.y - q.y) < 64)
        .slice(0, 10))
        chain(
          g,
          { x: q.x + (e.x < q.x ? -31 : 31), y: q.y - 5 },
          { x: e.x, y: e.y - 3 },
          now / 1000,
          f * 0.65,
        );
      return;
    }
    blackHole(
      g,
      q.x,
      q.y,
      42,
      now / 1000,
      smooth((p - 0.18) / 0.62),
      0,
      !!game._lowEffects,
    );
    if (p > 0.6) {
      g.save();
      g.globalAlpha = Math.sin(clamp((p - 0.6) / 0.4) * Math.PI) * 0.45;
      line(
        g,
        [
          [q.x - 140, q.y],
          [q.x - 55, q.y],
          [q.x + 55, q.y],
          [q.x + 140, q.y],
        ],
        "#e8d9c355",
        0.8,
      );
      g.restore();
    }
    g.save();
    g.globalAlpha = Math.sin(p * Math.PI) * 0.6;
    for (let i = 0; i < (game._lowEffects ? 5 : 12); i++) {
      const a = (i * TAU) / 12 + now * 0.0002,
        r = 80 * (1 - p) + 25;
      line(
        g,
        [
          [q.x + Math.cos(a) * r, q.y + Math.sin(a) * r * 0.6],
          [
            q.x + Math.cos(a + 0.2) * r * 0.6,
            q.y + Math.sin(a + 0.2) * r * 0.3,
          ],
        ],
        "#d5bfa9",
        0.8,
      );
    }
    g.restore();
  }
  root.GridAftermathArt = {
    draw,
    castBackdrop,
    castForeground,
    blackHole,
    guillotine,
    cleave,
    groundbreaker,
  };
})(globalThis);
