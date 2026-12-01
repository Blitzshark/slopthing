(function (root) {
  "use strict";
  const { CELL: C, DEF, ENEMIES, water, position, clamp } = root.GridDefense,
    A = root.GridAssets,
    TAU = Math.PI * 2;
  function box(g, x, y, w, h, r = 3) {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
  }
  function circle(g, x, y, r, color) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }
  function image(g, key, x, y, w, h = w, angle = 0) {
    const im = A.images[key];
    if (!im) return;
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.drawImage(im, -w / 2, -h / 2, w, h);
    g.restore();
  }
  function portrait(g, x, y, kind, level = 0, size = 160, time = 0) {
    const scout = kind === "scout",
      s = size / 130,
      blue = scout ? "#467baf" : "#667d56",
      dark = scout ? "#234769" : "#3b5039",
      cloth = scout ? "#6098c5" : "#85966a";
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    g.fillStyle = "#06131a50";
    g.beginPath();
    g.ellipse(0, 59, 37, 8, 0, 0, TAU);
    g.fill();
    if (level === 4 && scout) {
      g.fillStyle = "#384c55";
      box(g, 17, -27, 15, 53, 4);
      g.fill();
      g.strokeStyle = "#c0c9bb";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(28, -23);
      g.lineTo(30, -56);
      g.stroke();
    }
    if (!scout && level >= 2) {
      g.fillStyle = "#4b6245";
      g.beginPath();
      g.moveTo(-20, -33);
      g.lineTo(-34, 36);
      g.lineTo(30, 39);
      g.lineTo(22, -34);
      g.closePath();
      g.fill();
      for (let i = 0; i < (level === 4 ? 32 : 15); i++) {
        g.fillStyle = i % 2 ? "#6f8452" : "#88985b";
        const xx = ((i * 13) % 55) - 27,
          yy = ((i * 19) % 63) - 26;
        g.beginPath();
        g.ellipse(xx, yy, 4, 9, (i % 3) - 0.8, 0, TAU);
        g.fill();
      }
    }
    for (const side of [-1, 1]) {
      g.fillStyle = "#253c4b";
      box(g, side * 12 - 8, 19, 16, 35, 3);
      g.fill();
      g.fillStyle = "#71828a";
      g.fillRect(side * 12 - 7, 36, 14, 4);
      g.fillStyle = "#172b36";
      box(g, side * 12 - 9, 49, 19, 12, 3);
      g.fill();
      g.fillStyle = "#455b64";
      g.fillRect(side * 12 - 7, 51, 14, 3);
    }
    const gradient = g.createLinearGradient(-23, -25, 25, 28);
    gradient.addColorStop(0, cloth);
    gradient.addColorStop(0.5, blue);
    gradient.addColorStop(1, dark);
    g.fillStyle = gradient;
    box(g, -23, -27, 46, 57, 7);
    g.fill();
    g.strokeStyle = "#09253260";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, -12);
    g.lineTo(0, 23);
    g.stroke();
    g.fillStyle = level >= 2 ? "#263d45" : dark;
    box(g, -23, 21, 46, 8, 2);
    g.fill();
    g.fillStyle = "#b6ad86";
    g.fillRect(-4, 23, 8, 4);
    if (level >= 2) {
      g.fillStyle = "#2c4147";
      box(g, -18, -23, 36, 41, 4);
      g.fill();
      g.fillStyle = dark;
      g.fillRect(-16, -20, 6, 35);
      g.fillRect(10, -20, 6, 35);
      g.fillStyle = "#78909a";
      for (let i = 0; i < 3; i++) {
        box(g, -13 + i * 9, 0, 7, 15, 1);
        g.fill();
      }
      g.fillStyle = "#c3c4a2";
      g.fillRect(-4, -15, 8, 5);
    }
    for (const side of [-1, 1]) {
      g.save();
      g.translate(side * 25, -18);
      g.rotate((scout && level === 4 ? -0.2 : 0.1) * side);
      g.fillStyle = blue;
      box(g, -7, -4, 14, 37, 5);
      g.fill();
      g.fillStyle = level >= 3 ? "#2c3d42" : "#d2b48d";
      circle(g, 0, 31, 7, g.fillStyle);
      g.restore();
    }
    circle(g, 0, -34, 20, "#c8a780");
    g.fillStyle = "#e0c09b";
    box(g, -16, -45, 32, 24, 8);
    g.fill();
    g.fillStyle = "#ae8864";
    g.fillRect(-5, -21, 10, 3);
    if (scout && level === 0) {
      g.fillStyle = "#5b4b3b";
      g.beginPath();
      g.arc(0, -39, 19, Math.PI, TAU);
      g.fill();
    }
    if (level >= 1) {
      g.fillStyle = "#1c2a30";
      box(g, -15, -37, 13, 7, 2);
      g.fill();
      box(g, 2, -37, 13, 7, 2);
      g.fill();
      g.fillRect(-3, -35, 6, 2);
    } else {
      circle(g, -7, -33, 2, "#273039");
      circle(g, 7, -33, 2, "#273039");
    }
    if ((scout && level >= 2) || (!scout && level < 2)) {
      g.fillStyle = scout ? "#21486b" : "#405b3b";
      g.beginPath();
      g.arc(0, -43, 20, Math.PI, TAU);
      g.lineTo(20, -42);
      g.lineTo(-20, -42);
      g.fill();
      box(g, -24, -45, 46, 6, 2);
      g.fill();
    }
    if (!scout && level >= 2) {
      g.strokeStyle = "#455e3e";
      g.lineWidth = 9;
      g.beginPath();
      g.arc(0, -33, 21, Math.PI * 0.8, TAU + Math.PI * 0.2);
      g.stroke();
    }
    if (scout && level === 3) {
      g.strokeStyle = "#313f49";
      g.lineWidth = 4;
      g.beginPath();
      g.arc(0, -35, 22, Math.PI, TAU);
      g.stroke();
      for (const side of [-1, 1]) {
        g.fillStyle = "#1c303e";
        box(g, side * 21 - 4, -41, 8, 17, 3);
        g.fill();
      }
      g.strokeStyle = "#81939b";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(24, -25);
      g.lineTo(16, -19);
      g.stroke();
    }
    if (scout && level === 4) {
      g.fillStyle = "#244f7b";
      g.beginPath();
      g.ellipse(-2, -50, 24, 10, -0.15, 0, TAU);
      g.fill();
      g.fillStyle = "#dbb66f";
      g.fillRect(8, -52, 6, 7);
    }
    if (scout) {
      for (const side of level === 4 ? [-1, 1] : [1]) {
        g.save();
        g.translate(side * 29, 12);
        g.rotate(side === 1 ? -0.55 : 0.55);
        g.fillStyle = "#182d38";
        box(g, -5, -22, 10, 27, 2);
        g.fill();
        g.fillStyle = level >= 3 ? "#a9b6bb" : "#607783";
        box(g, -5, -24, 10, 17, 2);
        g.fill();
        g.fillStyle = "#101e28";
        g.fillRect(-4, 0, 8, 11);
        g.fillStyle = "#d0aa80";
        circle(g, 0, 2, 5, "#d0aa80");
        if (level >= 3) circle(g, 3, -18, 2, "#e37562");
        g.restore();
      }
    } else {
      g.save();
      g.translate(0, 8);
      g.rotate(-0.45);
      g.fillStyle = "#4d392a";
      box(g, -42, -3, 76, 10, 3);
      g.fill();
      g.fillStyle = "#23343e";
      box(g, -28, -8, 68 + (level >= 3 ? 15 : 0), 9, 2);
      g.fill();
      g.fillStyle = "#111f28";
      g.fillRect(32, -6, 26 + (level === 4 ? 13 : 0), 5);
      if (level >= 1) {
        box(g, -13, -17, 31, 8, 3);
        g.fill();
        circle(g, 16, -13, 4, level === 4 ? "#c18c54" : "#a3c3cb");
      }
      if (level >= 3) {
        g.strokeStyle = "#7e8e91";
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(21, 0);
        g.lineTo(28, 13);
        g.moveTo(21, 0);
        g.lineTo(16, 13);
        g.stroke();
      }
      if (level === 4) {
        g.fillStyle = "#697d56";
        for (let i = 0; i < 5; i++) g.fillRect(i * 8 - 20, -7, 4, 11);
      }
      g.restore();
    }
    g.restore();
  }
  function unit(
    g,
    x,
    y,
    kind,
    level,
    angle,
    time,
    ownerColor = "#8db8d3",
    hurt = false,
  ) {
    const scout = kind !== "sniper",
      troop = kind === "troop";
    g.save();
    g.translate(x, y);
    g.fillStyle = "#10232e50";
    g.beginPath();
    g.ellipse(1, 6, 16, 10, 0, 0, TAU);
    g.fill();
    g.strokeStyle = ownerColor + "bb";
    g.lineWidth = 1.7;
    g.beginPath();
    g.arc(0, 0, 20, 0, TAU);
    g.stroke();
    g.rotate(angle);
    if (!scout && level >= 2) {
      g.fillStyle = "#667e49";
      for (let i = 0; i < 10; i++) {
        const a = (i * TAU) / 10;
        g.beginPath();
        g.ellipse(Math.cos(a) * 11, Math.sin(a) * 11, 8, 4, a, 0, TAU);
        g.fill();
      }
    }
    g.fillStyle = "#253746";
    g.fillRect(-9, -12, 7, 8);
    g.fillRect(-9, 4, 7, 8);
    g.fillStyle = hurt
      ? "#ddd4c0"
      : troop
        ? "#71827b"
        : scout
          ? "#467fae"
          : "#6f8454";
    box(g, -9, -11, 23, 22, 6);
    g.fill();
    if (level >= 2) {
      g.fillStyle = "#2e4857";
      box(g, -4, -9, 14, 18, 3);
      g.fill();
    }
    circle(g, 0, 0, 7, hurt ? "#f5d9c0" : "#d6b08b");
    if (level >= 2 || !scout) {
      g.fillStyle = troop ? "#5f756c" : scout ? "#244d72" : "#455e3c";
      g.beginPath();
      g.arc(-1, 0, 8, Math.PI / 2, Math.PI * 1.5);
      g.fill();
      g.fillRect(-3, -7, 6, 14);
    }
    g.fillStyle = "#263a47";
    const recoil = 0;
    if (scout && !troop) {
      box(g, 10, -8, 14, 5, 2);
      g.fill();
      if (level === 4) {
        box(g, 10, 3, 14, 5, 2);
        g.fill();
      }
    } else {
      box(g, 8, -4, 28 + (level >= 3 ? 6 : 0), 5, 2);
      g.fill();
      g.fillStyle = "#b2c0b8";
      g.fillRect(14, -6, 10, 2);
    }
    if (level >= 1 && scout && !troop) {
      g.fillStyle = "#182a37";
      g.fillRect(4, -6, 3, 12);
    }
    g.restore();
  }
  function create(g) {
    const floors = new WeakMap(),
      decorations = new WeakMap();
    function floor(game) {
      const m = game.arena,
        phase = game.environment,
        cache = floors.get(m) || new Map();
      let canvas = cache.get(phase + "-" + A.ready);
      if (!canvas) {
        canvas = document.createElement("canvas");
        canvas.width = m.w;
        canvas.height = m.h;
        const c = canvas.getContext("2d");
        for (let r = 0; r < m.rows; r++)
          for (let x = 0; x < m.cols; x++) {
            const wet = water(m, x, r),
              key = wet
                ? "tdWater"
                : m.theme === "grass"
                  ? (x + r) % 4
                    ? "tdGrass"
                    : "tdGrassPlain"
                  : m.theme === "quarry"
                    ? "tdSand"
                    : "tdStone";
            const im = A.images[key];
            c.fillStyle = wet
              ? "#6a9196"
              : m.theme === "grass"
                ? "#739379"
                : m.theme === "quarry"
                  ? "#b5a488"
                  : "#a7b6ba";
            c.fillRect(x * C, r * C, C, C);
            if (im) {
              c.globalAlpha = wet ? 0.5 : 0.22;
              c.drawImage(im, x * C, r * C, C, C);
              c.globalAlpha = 1;
            }
          }
        c.fillStyle =
          m.theme === "grass"
            ? "#203e3548"
            : m.theme === "snow"
              ? "#e0edf342"
              : "#59433524";
        c.fillRect(0, 0, m.w, m.h);
        for (const path of m.paths) {
          c.lineCap = "square";
          c.lineJoin = "round";
          c.lineWidth = C * 0.97;
          c.strokeStyle = "#263d3e55";
          c.beginPath();
          path.cells.forEach((q, i) =>
            i
              ? c.lineTo((q.c + 0.5) * C, (q.r + 0.5) * C + 3)
              : c.moveTo((q.c + 0.5) * C, (q.r + 0.5) * C + 3),
          );
          c.stroke();
          c.lineWidth = C * 0.82;
          c.strokeStyle = m.theme === "snow" ? "#7f9299" : "#b4a181";
          c.beginPath();
          path.cells.forEach((q, i) =>
            i
              ? c.lineTo((q.c + 0.5) * C, (q.r + 0.5) * C)
              : c.moveTo((q.c + 0.5) * C, (q.r + 0.5) * C),
          );
          c.stroke();
          c.strokeStyle = "#e1d5b34a";
          c.lineWidth = 2;
          c.setLineDash([3, 14]);
          c.stroke();
          c.setLineDash([]);
        }
        c.strokeStyle = "#17392d16";
        c.lineWidth = 1;
        for (let x = 0; x <= m.cols; x++) {
          c.beginPath();
          c.moveTo(x * C, 0);
          c.lineTo(x * C, m.h);
          c.stroke();
        }
        for (let y = 0; y <= m.rows; y++) {
          c.beginPath();
          c.moveTo(0, y * C);
          c.lineTo(m.w, y * C);
          c.stroke();
        }
        if (phase >= 2) {
          const color =
            game.map === 0
              ? "#612f3045"
              : game.map === 1
                ? "#392b584f"
                : "#243c624f";
          c.fillStyle = color;
          c.fillRect(0, 0, m.w, m.h);
          c.strokeStyle =
            game.map === 0
              ? "#f3a66688"
              : game.map === 1
                ? "#b79aeaaa"
                : "#bddfea99";
          c.lineWidth = phase === 3 ? 4 : 2;
          for (let i = 0; i < (phase === 3 ? 30 : 12); i++) {
            const x = (i * 719 + game.seed) % m.w,
              y = (i * 541 + game.seed) % m.h;
            c.beginPath();
            c.moveTo(x, y);
            c.lineTo(x + 40, y + 70);
            c.lineTo(x + 20, y + 100);
            c.lineTo(x + 95, y + 150);
            c.stroke();
          }
        }
        c.strokeStyle = "#273f4388";
        c.lineWidth = 4;
        c.strokeRect(2, 2, m.w - 4, m.h - 4);
        cache.set(phase + "-" + A.ready, canvas);
        floors.set(m, cache);
      }
      g.drawImage(canvas, 0, 0);
    }
    function decor(game) {
      const m = game.arena;
      let list = decorations.get(m);
      if (!list) {
        list = [];
        for (let r = 0; r < m.rows; r++)
          for (let c = 0; c < m.cols; c++)
            if (
              !m.roads.has(c + "," + r) &&
              !water(m, c, r) &&
              (c * 71 + r * 113 + game.seed) % 47 === 0
            )
              list.push({ c, r });
        decorations.set(m, list);
      }
      const occupied = new Set(game.towers.map((t) => t.c + "," + t.r));
      for (const q of list)
        if (!occupied.has(q.c + "," + q.r)) {
          const x = (q.c + 0.5) * C,
            y = (q.r + 0.5) * C;
          if (game.environment >= 2) {
            g.fillStyle =
              game.map === 0
                ? "#3e4138"
                : game.map === 1
                  ? "#60526c"
                  : "#647e8a";
            if (game.map === 0) {
              box(g, x - 5, y - 10, 10, 24, 2);
              g.fill();
              g.strokeStyle = "#414337";
              g.lineWidth = 5;
              g.beginPath();
              g.moveTo(x, y);
              g.lineTo(x - 12, y - 12);
              g.moveTo(x, y - 7);
              g.lineTo(x + 11, y - 20);
              g.stroke();
              if (game.environment >= 3) circle(g, x, y + 8, 3, "#e8b67b");
            } else {
              g.beginPath();
              g.moveTo(x - 12, y + 14);
              g.lineTo(x - 7, y - 17);
              g.lineTo(x + 3, y - 27);
              g.lineTo(x + 13, y + 14);
              g.closePath();
              g.fill();
              g.strokeStyle = game.map === 1 ? "#b9a0da" : "#badce2";
              g.lineWidth = 2;
              g.beginPath();
              g.moveTo(x + 3, y - 23);
              g.lineTo(x + 2, y + 10);
              g.stroke();
            }
          } else {
            g.save();
            g.globalAlpha = 0.7;
            image(g, m.theme === "grass" ? "tdTree" : "tdRock", x, y, 38);
            g.restore();
          }
        }
    }

    function route(game) {
      if (game.phase !== "build" && game.time > game.routeUntil) return;
      g.save();
      g.fillStyle = "#f7dea1";
      g.strokeStyle = "#59482a66";
      g.lineWidth = 1.5;
      for (let lane = 0; lane < game.arena.paths.length; lane++) {
        const path = game.arena.paths[lane];
        for (let d = (game.time * 110) % (C * 7); d < path.total; d += C * 7) {
          const p = position(game.arena, lane, d);
          g.save();
          g.translate(p.x, p.y);
          g.rotate(p.angle);
          g.beginPath();
          g.moveTo(15, 0);
          g.lineTo(-6, -11);
          g.lineTo(-2, 0);
          g.lineTo(-6, 11);
          g.closePath();
          g.fill();
          g.stroke();
          g.restore();
        }
      }
      g.restore();
    }
    function base(game) {
      const m = game.arena,
        end = m.paths[0].cells.at(-1);
      image(g, "tdBase", (end.c + 0.5) * C, (end.r + 0.5) * C, 66, 48);
      for (const path of m.paths) {
        const start = path.cells[0];
        g.fillStyle = "#493b32";
        g.fillRect(start.c * C, start.r * C + 5, 8, C - 10);
      }
    }
    function range(t, game, color) {
      const s = game.stats(t);
      g.save();
      g.fillStyle = color + "0c";
      g.strokeStyle = color + "99";
      g.lineWidth = 1.5;
      g.setLineDash([7, 7]);
      g.beginPath();
      g.arc(t.x, t.y, s.range, 0, TAU);
      g.fill();
      g.stroke();
      g.restore();
    }
    function tower(t, game) {
      unit(
        g,
        t.x,
        t.y,
        t.kind,
        t.level,
        t.angle,
        game.time,
        game.players[t.owner].color,
        t.stunUntil > game.time,
      );
      g.fillStyle = game.players[t.owner].color;
      for (let i = 0; i < t.level + 1; i++)
        g.fillRect(t.x - 10 + i * 4, t.y + 23, 3, 3);
      if (game.time - t.recoil < 0.055) {
        g.save();
        g.translate(t.x, t.y);
        g.rotate(t.angle);
        circle(g, 26, 0, 5, "#ffe4a2");
        g.restore();
      }
      if (t.stunUntil > game.time) {
        g.strokeStyle = "#e0ae6a";
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(t.x - 4, t.y - 27);
        g.lineTo(t.x + 2, t.y - 21);
        g.lineTo(t.x - 2, t.y - 17);
        g.lineTo(t.x + 4, t.y - 11);
        g.stroke();
      }
    }
    function enemy(e, game, alpha) {
      const x = e.px + (e.x - e.px) * alpha,
        y = e.py + (e.y - e.py) * alpha,
        boss = e.kind === "boss",
        elite = e.kind === "miniboss",
        scale = boss ? 2.7 : elite ? 1.7 : e.kind === "armored" ? 1.25 : 1;
      g.save();
      g.translate(x, y);
      g.scale(scale, scale);
      g.fillStyle = "#1e263b4a";
      g.beginPath();
      g.ellipse(0, 11, 16, 10, 0, 0, TAU);
      g.fill();
      g.rotate(e.angle + Math.PI / 2);
      const color = boss
        ? game.map === 0
          ? "#a66f52"
          : game.map === 1
            ? "#8d7caa"
            : "#6f9ba9"
        : ENEMIES[e.kind].color;
      if (boss) {
        for (const side of [-1, 1]) {
          g.fillStyle = "#2b3b44";
          box(g, side * 17 - 8, -13, 16, 30, 4);
          g.fill();
          g.fillStyle = color;
          box(g, side * 18 - 9, -21, 18, 13, 3);
          g.fill();
          g.fillStyle = "#172a32";
          for (let k = 0; k < 3; k++)
            g.fillRect(side * 18 - 5, -17 + k * 3, 10, 1);
        }
      }
      const step =
        Math.sin(game.time * e.speed * 0.065 + e.progress * 0.02) * 3;
      g.fillStyle = "#2c3640";
      g.fillRect(-11, 9 + step, 8, 12);
      g.fillRect(3, 9 - step, 8, 12);
      g.fillStyle = game.time - e.hitAt < 0.07 ? "#ded7c9" : color;
      box(g, -13, -12, 26, 28, 4);
      g.fill();
      if (e.kind === "armored" || elite || boss) {
        g.fillStyle = "#455a61";
        box(g, -10, -10, 20, 22, 3);
        g.fill();
        g.strokeStyle = color;
        g.lineWidth = 2;
        g.strokeRect(-7, -7, 14, 16);
      }
      circle(g, 0, -11, 8, boss ? "#273b43" : "#ba9c85");
      if (e.kind !== "walker" && e.kind !== "runner") {
        g.fillStyle = "#303e46";
        box(g, -9, -18, 18, 13, 3);
        g.fill();
      }
      g.fillStyle = boss && e.phase >= 2 ? "#ffe6a0" : "#e5a28c";
      g.fillRect(-6, -13, 12, 3);
      if (e.kind === "medic") {
        g.fillStyle = "#d4e3bb";
        g.fillRect(-2, -1, 4, 12);
        g.fillRect(-6, 3, 12, 4);
      }
      if (e.kind === "sapper") {
        circle(g, 0, 4, 6, "#dcb37c");
        circle(g, 0, 4, 3, "#6d4e36");
      }
      if (boss) {
        circle(
          g,
          0,
          3,
          7,
          game.map === 0 ? "#d7a56c" : game.map === 1 ? "#c2a6e1" : "#a7d8e2",
        );
        circle(g, 0, 3, 3, "#fbefcc");
        if (e.phase >= 2) {
          g.strokeStyle = "#eacb9b";
          g.beginPath();
          g.moveTo(-11, -5);
          g.lineTo(-3, 2);
          g.lineTo(10, 7);
          g.stroke();
        }
      }
      g.restore();
      const width = boss ? 88 : elite ? 52 : 29,
        top = y - (boss ? 65 : elite ? 38 : 25);
      if (e.hp < e.maxHp || boss || elite) {
        g.fillStyle = "#1e3135";
        g.fillRect(x - width / 2, top, width, 4);
        g.fillStyle = boss ? "#dfb777" : "#c8857d";
        g.fillRect(x - width / 2, top, width * Math.max(0, e.hp / e.maxHp), 4);
      }
      if (e.shield > 0) {
        g.strokeStyle = "#b8cdd291";
        g.lineWidth = 2;
        g.beginPath();
        g.arc(x, y, 21 * scale, 0, TAU);
        g.stroke();
      }
    }
    function troop(u, game, alpha) {
      const x = u.px + (u.x - u.px) * alpha,
        y = u.py + (u.y - u.py) * alpha;
      unit(
        g,
        x,
        y,
        "troop",
        2,
        u.angle,
        game.time,
        game.players[u.owner].color,
        game.time - u.hitAt < 0.12,
      );
      for (let i = 0; i < 3; i++)
        circle(g, x - 6 + i * 6, y - 24, 2.2, i < u.hp ? "#c6dbba" : "#334d51");
    }
    function shots(game) {
      for (const s of game.shots) {
        if (s.born > game.time) continue;
        const f = clamp((game.time - s.born) / (s.at - s.born), 0, 1),
          x = s.fromX + (s.toX - s.fromX) * f,
          y = s.fromY + (s.toY - s.fromY) * f,
          a = Math.atan2(s.toY - s.fromY, s.toX - s.fromX);
        g.strokeStyle = s.kind === "sniper" ? "#fff0bb" : "#ecce8b";
        g.lineWidth = s.kind === "sniper" ? 2 : 2.8;
        g.lineCap = "round";
        g.beginPath();
        g.moveTo(
          x - Math.cos(a) * (s.kind === "sniper" ? 35 : 15),
          y - Math.sin(a) * (s.kind === "sniper" ? 35 : 15),
        );
        g.lineTo(x, y);
        g.stroke();
      }
    }
    function hazards(game) {
      for (const h of game.hazards) {
        const warning = game.time < h.at;
        g.fillStyle = warning ? "#e6b36b28" : "#d8866c3b";
        g.strokeStyle = warning ? "#f0c77d" : "#e08d76";
        g.lineWidth = 2;
        g.setLineDash(warning ? [5, 5] : []);
        box(g, h.x - C * 0.9, h.y - C * 0.9, C * 1.8, C * 1.8, 7);
        g.fill();
        g.stroke();
        g.setLineDash([]);
        if (warning) {
          g.beginPath();
          g.arc(h.x, h.y, 12 + ((h.at - game.time) / 1.8) * 25, 0, TAU);
          g.stroke();
        } else {
          g.beginPath();
          g.moveTo(h.x - 7, h.y - 20);
          g.lineTo(h.x + 3, h.y - 1);
          g.lineTo(h.x - 6, h.y + 1);
          g.lineTo(h.x + 8, h.y + 20);
          g.stroke();
        }
      }
      for (const r of game.rifts) {
        g.strokeStyle =
          game.map === 0 ? "#efb885" : game.map === 1 ? "#bca2eb" : "#9cd9e7";
        g.lineWidth = 5;
        g.beginPath();
        g.ellipse(r.x, r.y, 22, 30, game.time * 0.8, 0, TAU);
        g.stroke();
        g.fillStyle = "#203044aa";
        g.fill();
      }
    }
    function cursor(p, game, alpha) {
      const x = (p.c + 0.5) * C,
        y = (p.r + 0.5) * C,
        t = game.towerAt(p.c, p.r);
      g.strokeStyle = p.color;
      g.fillStyle = p.color + "1a";
      g.lineWidth = 3;
      box(g, x - C / 2 + 1, y - C / 2 + 1, C - 2, C - 2, 5);
      g.fill();
      g.stroke();
      if (!t) {
        const kind = p.loadout[p.slot];
        if (kind) {
          g.save();
          g.globalAlpha = game.placement(p.id).ok ? 0.45 : 0.18;
          unit(g, x, y, kind, 0, -Math.PI / 2, game.time, p.color);
          g.restore();
        }
      }
      g.font = "bold 11px ui-monospace,monospace";
      g.textAlign = "center";
      g.fillStyle = p.color;
      g.fillText("P" + (p.id + 1), x, y - 30);
    }
    function preview(canvas, m) {
      const c = canvas.getContext("2d"),
        s = Math.min(canvas.width / m.w, canvas.height / m.h),
        ox = (canvas.width - m.w * s) / 2,
        oy = (canvas.height - m.h * s) / 2;
      c.clearRect(0, 0, canvas.width, canvas.height);
      c.fillStyle =
        m.theme === "grass"
          ? "#6b8973"
          : m.theme === "quarry"
            ? "#ab9a7e"
            : "#9dadae";
      c.fillRect(0, 0, canvas.width, canvas.height);
      c.save();
      c.translate(ox, oy);
      c.scale(s, s);
      c.strokeStyle = "#e1cfaa";
      c.lineWidth = C * 0.8;
      c.lineJoin = "round";
      for (const path of m.paths) {
        c.beginPath();
        path.cells.forEach((q, i) =>
          i
            ? c.lineTo((q.c + 0.5) * C, (q.r + 0.5) * C)
            : c.moveTo((q.c + 0.5) * C, (q.r + 0.5) * C),
        );
        c.stroke();
      }
      c.restore();
    }
    return {
      floor,
      decor,
      route,
      base,
      range,
      tower,
      enemy,
      troop,
      shots,
      hazards,
      cursor,
      preview,
    };
  }
  root.GridArt = { create, portrait, unit };
})(globalThis);
