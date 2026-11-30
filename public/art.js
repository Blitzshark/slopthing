(function (root) {
  "use strict";
  const { CELL: C, MAPS, DEF, ENEMIES, clamp, water } = root.GridDefense,
    A = root.GridAssets,
    TAU = Math.PI * 2;
  function round(g, x, y, w, h, r = 5) {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
  }
  function sprite(g, key, x, y, w, h = w, angle = 0) {
    const im = A.images[key];
    if (!im) return;
    g.save();
    g.translate(x, y);
    if (angle) g.rotate(angle);
    g.drawImage(im, -w / 2, -h / 2, w, h);
    g.restore();
  }
  function icon(
    g,
    x,
    y,
    kind,
    size = 40,
    level = 1,
    angle = -Math.PI / 2,
    time = 0,
  ) {
    const d = DEF[kind];
    g.save();
    g.translate(x, y);
    const scale = size / 40;
    g.scale(scale, scale);
    g.fillStyle = "#071e2938";
    g.beginPath();
    g.ellipse(1, 6, 23, 15, 0, 0, TAU);
    g.fill();
    sprite(g, d.base, 0, 0, 40);
    if (kind === "farm") {
      g.fillStyle = "#c9ac60";
      round(g, -16, -15, 32, 30, 3);
      g.fill();
      g.fillStyle = "#6f8854";
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 3; i++) {
          sprite(g, "tdPlant", -11 + i * 11, -10 + j * 10, 10);
        }
      g.fillStyle = "#c9db7b";
      g.fillRect(-17, 11, 34, 4);
    } else if (kind === "beacon") {
      sprite(g, "tdBeacon", 0, -1, 37);
      g.strokeStyle = d.color + "aa";
      g.lineWidth = 2;
      g.beginPath();
      g.arc(0, 0, 11 + Math.sin(time * 2) * 3, 0, TAU);
      g.stroke();
    } else if (kind === "drone") {
      sprite(g, "tdMortar", 0, 0, 25);
      sprite(
        g,
        "tdPlane",
        Math.cos(time * 1.6) * 15,
        Math.sin(time * 1.6) * 10 - 3,
        31,
        31,
        time * 0.5,
      );
    } else if (kind === "prism") {
      sprite(g, "gem", 0, -4, 29);
      g.fillStyle = d.color + "55";
      g.beginPath();
      g.arc(0, -4, 8 + Math.sin(time * 3) * 2, 0, TAU);
      g.fill();
    } else {
      sprite(
        g,
        d.gun,
        0,
        -2,
        kind === "railgun" || kind === "sniper" ? 43 : 37,
        kind === "railgun" ? 47 : 37,
        angle + Math.PI / 2,
      );
      if (kind === "tesla") {
        g.strokeStyle = d.color;
        g.lineWidth = 2;
        g.beginPath();
        g.arc(0, -1, 12, 0, TAU);
        g.stroke();
      }
    }
    for (let i = 0; i < level; i++) {
      g.fillStyle = d.color;
      g.fillRect(-10 + i * 6, 19, 4, 3);
    }
    if (level >= 3) {
      g.strokeStyle = d.color + "aa";
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(0, 0, 22, -0.6, 0.6);
      g.stroke();
      g.beginPath();
      g.arc(0, 0, 22, Math.PI - 0.6, Math.PI + 0.6);
      g.stroke();
    }
    g.restore();
  }
  root.GridArt = {
    icon,
    create(g) {
      const floors = new Map();
      function floor(index) {
        const m = MAPS[index];
        let cached = floors.get(index);
        if (!cached || cached.ready !== A.ready) {
          const canvas = document.createElement("canvas");
          canvas.width = m.w;
          canvas.height = m.h;
          const c = canvas.getContext("2d");
          c.fillStyle = "#5b936b";
          c.fillRect(0, 0, m.w, m.h);
          for (let r = 0; r < m.rows; r++)
            for (let x = 0; x < m.cols; x++) {
              const isWater = water(m, x, r),
                key = isWater
                  ? "tdWater"
                  : m.theme === "grass"
                    ? (x + r) % 4
                      ? "tdGrass"
                      : "tdGrassPlain"
                    : m.theme === "quarry"
                      ? (x + r) % 5
                        ? "tdSand"
                        : "tdDirt"
                      : "tdStone";
              const im = A.images[key];
              if (im) c.drawImage(im, x * C, r * C, C, C);
              else {
                c.fillStyle = isWater
                  ? "#749fab"
                  : m.theme === "snow"
                    ? "#b4c7c9"
                    : m.theme === "quarry"
                      ? "#d2c69c"
                      : "#58a773";
                c.fillRect(x * C, r * C, C, C);
              }
              if (m.theme === "snow" && !isWater) {
                c.fillStyle = "#ecf4ed55";
                c.fillRect(x * C, r * C, C, C);
              }
              if (isWater) {
                c.fillStyle = "#507f9b33";
                c.fillRect(x * C, r * C, C, C);
              }
            }
          for (const path of m.paths) {
            c.lineWidth = C * 0.94;
            c.lineCap = "square";
            c.lineJoin = "round";
            c.strokeStyle = "#6d603e44";
            c.beginPath();
            path.cells.forEach((p, i) =>
              i
                ? c.lineTo((p.c + 0.5) * C, (p.r + 0.5) * C + 4)
                : c.moveTo((p.c + 0.5) * C, (p.r + 0.5) * C + 4),
            );
            c.stroke();
            c.lineWidth = C * 0.87;
            c.strokeStyle = A.images.tdDirt
              ? c.createPattern(A.images.tdDirt, "repeat")
              : "#b99465";
            c.beginPath();
            path.cells.forEach((p, i) =>
              i
                ? c.lineTo((p.c + 0.5) * C, (p.r + 0.5) * C)
                : c.moveTo((p.c + 0.5) * C, (p.r + 0.5) * C),
            );
            c.stroke();
            c.strokeStyle = "#ecd2952b";
            c.lineWidth = 2;
            c.setLineDash([5, 17]);
            c.stroke();
            c.setLineDash([]);
          }
          c.strokeStyle = "#0c352713";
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
          c.strokeStyle = "#1c403b88";
          c.lineWidth = 4;
          c.strokeRect(2, 2, m.w - 4, m.h - 4);
          cached = { canvas, ready: A.ready };
          floors.set(index, cached);
        }
        g.drawImage(cached.canvas, 0, 0);
      }
      function decor(game) {
        const m = MAPS[game.map],
          occupied = new Set(game.towers.map((t) => t.c + "," + t.r));
        for (let r = 0; r < m.rows; r++)
          for (let c = 0; c < m.cols; c++) {
            if (
              m.roads.has(c + "," + r) ||
              water(m, c, r) ||
              occupied.has(c + "," + r) ||
              game.players.some((p) => p.c === c && p.r === r)
            )
              continue;
            const hash = (c * 97 + r * 43 + game.map * 37) % 67;
            if (hash === 0 || (hash === 1 && c < 3)) {
              sprite(
                g,
                m.theme === "grass" ? "tdTree" : "tdRock",
                (c + 0.5) * C,
                (r + 0.5) * C,
                hash === 0 ? 36 : 24,
              );
            }
          }
      }
      function base(game, t) {
        const m = MAPS[game.map],
          last = m.paths[0].cells.at(-1),
          x = (last.c + 0.5) * C,
          y = (last.r + 0.5) * C;
        g.save();
        g.translate(x, y);
        g.fillStyle = "#113f5944";
        g.beginPath();
        g.arc(0, 0, 34, 0, TAU);
        g.fill();
        sprite(g, "tdBase", 0, 0, 66, 47);
        sprite(g, "tdMortar", 0, -5, 32);
        g.fillStyle = "#ecf6d4";
        g.font = "bold 8px system-ui";
        g.textAlign = "center";
        g.fillText("BASE", 0, -36);
        g.restore();
        for (let i = 0; i < m.paths.length; i++) {
          const p = m.paths[i].cells[0];
          g.save();
          g.translate((p.c + 0.5) * C, (p.r + 0.5) * C);
          g.fillStyle = "#e1c287";
          g.beginPath();
          g.moveTo(-14, -11);
          g.lineTo(0, 0);
          g.lineTo(-14, 11);
          g.closePath();
          g.fill();
          g.restore();
        }
      }
      function range(t, game) {
        const s = game.stats(t);
        if (!s.range) return;
        g.fillStyle = DEF[t.kind].color + "18";
        g.strokeStyle = DEF[t.kind].color + "77";
        g.lineWidth = 1.5;
        g.beginPath();
        g.arc(t.x, t.y, s.range, 0, TAU);
        g.fill();
        g.stroke();
        if (t.kind === "mortar") {
          g.strokeStyle = "#c65e5855";
          g.beginPath();
          g.arc(t.x, t.y, C * 1.5, 0, TAU);
          g.stroke();
        }
      }
      function tower(t, game) {
        icon(g, t.x, t.y, t.kind, 43, t.level, t.angle, game.time);
        if (t.stunUntil > game.time) {
          g.save();
          g.strokeStyle = "#e3a36c";
          g.lineWidth = 2;
          g.setLineDash([3, 4]);
          g.beginPath();
          g.arc(t.x, t.y, 25, 0, TAU);
          g.stroke();
          g.setLineDash([]);
          g.fillStyle = "#efc082";
          g.font = "bold 17px system-ui";
          g.textAlign = "center";
          g.fillText("!", t.x, t.y - 23);
          g.restore();
        }
        if (t.activeUntil > game.time || t.rallyUntil > game.time) {
          g.strokeStyle = DEF[t.kind].color + "88";
          g.lineWidth = 2;
          g.beginPath();
          g.arc(t.x, t.y, 25 + Math.sin(game.time * 5) * 2, 0, TAU);
          g.stroke();
        }
        if (t.level >= 2 && t.abilityReady <= game.time) {
          g.fillStyle = DEF[t.kind].color;
          g.beginPath();
          g.arc(t.x + 18, t.y - 20, 3.5, 0, TAU);
          g.fill();
        }
      }
      function enemy(e, game, alpha) {
        const d = ENEMIES[e.kind],
          x = e.px + (e.x - e.px) * alpha,
          y = e.py + (e.y - e.py) * alpha,
          r =
            e.kind === "boss"
              ? 34
              : e.kind === "shard"
                ? 9
                : e.kind === "armored"
                  ? 19
                  : e.air
                    ? 19
                    : 15,
          t = game.time;
        g.save();
        g.translate(x, y + (e.air ? -7 - Math.sin(t * 3 + e.progress) * 2 : 0));
        g.fillStyle = "#153b3459";
        g.beginPath();
        g.ellipse(2, e.air ? 13 : 5, r + 4, r * 0.62, 0, 0, TAU);
        g.fill();
        if (e.kind === "boss") {
          if (e.bossType === 1) {
            sprite(g, "tdBase", 0, 0, 62, 77, e.angle + Math.PI / 2);
            sprite(g, "tdCannon", 0, 0, 72, 72, e.angle + Math.PI / 2);
            for (const sign of [-1, 1]) {
              g.save();
              g.rotate(e.angle);
              g.fillStyle = "#435d62";
              round(g, -27, sign * 27 - 7, 54, 14, 4);
              g.fill();
              g.restore();
            }
          } else if (e.bossType === 2) {
            sprite(g, "tdJet", 0, 0, 94, 94, e.angle + Math.PI / 2);
            for (const sign of [-1, 1])
              sprite(g, "tdTesla", sign * 27, 0, 27, 27, t * 0.5);
          } else if (e.bossType === 3) {
            sprite(g, "tdHex", 0, 0, 74);
            for (let i = 0; i < 3; i++) {
              const a = (i * TAU) / 3 + t * 0.18;
              sprite(g, "gem", Math.cos(a) * 19, Math.sin(a) * 19, 34);
            }
          } else {
            sprite(g, "tdArmor", 0, 0, 86, 86, e.angle + Math.PI / 2);
            sprite(g, "tdMortar", 0, 0, 66, 66, e.angle + Math.PI / 2);
            sprite(g, "tdTesla", 0, 0, 35, 35, t * 0.6);
          }
          g.strokeStyle = e.phase === 2 ? "#eea383bb" : "#e9c38988";
          g.lineWidth = 2.5;
          g.beginPath();
          g.arc(0, 0, 43, 0, TAU);
          g.stroke();
        } else {
          sprite(g, d.sprite, 0, 0, r * 2.3, r * 2.3, e.angle + Math.PI / 2);
          if (e.kind === "armored") {
            sprite(g, "tdHex", 0, 0, 28, 28, e.angle);
            g.strokeStyle = "#e0e9da88";
            g.lineWidth = 2;
            g.beginPath();
            g.arc(0, 0, 19, 0, TAU);
            g.stroke();
          }
          if (e.kind === "healer") {
            g.fillStyle = "#e3f1c1";
            g.fillRect(-2, -9, 4, 18);
            g.fillRect(-9, -2, 18, 4);
          }
          if (e.kind === "splitter") {
            for (let i = 0; i < 3; i++) {
              const a = (i * TAU) / 3 + t;
              sprite(g, "gem", Math.cos(a) * 14, Math.sin(a) * 14, 11);
            }
          }
          if (e.kind === "sapper") {
            sprite(g, "tdTesla", 0, 0, 22, 22, t * 0.7);
            g.strokeStyle = "#d39ba088";
            g.beginPath();
            g.arc(0, 0, 20, 0, TAU);
            g.stroke();
          }
        }
        if (e.shield > 0) {
          g.fillStyle = "#83c9ef19";
          g.strokeStyle = "#abe0f288";
          g.lineWidth = 2;
          g.beginPath();
          g.arc(0, 0, r + 8, 0, TAU);
          g.fill();
          g.stroke();
        }
        if (e.stunUntil > t || e.slowUntil > t) {
          g.strokeStyle = e.stunUntil > t ? "#d9f6fd" : "#8fe7ec99";
          g.lineWidth = 2;
          g.beginPath();
          for (let i = 0; i < 6; i++) {
            const a = (i * TAU) / 6;
            i
              ? g.lineTo(Math.cos(a) * (r + 5), Math.sin(a) * (r + 5))
              : g.moveTo(Math.cos(a) * (r + 5), Math.sin(a) * (r + 5));
          }
          g.closePath();
          g.stroke();
        }
        if (e.burnUntil > t) {
          for (let i = 0; i < 2; i++)
            sprite(
              g,
              "tdFire",
              -8 + i * 16,
              4 + Math.sin(t * 12 + i) * 3,
              15,
              24,
            );
        }
        if (e.hitAt > t - 0.07) {
          g.fillStyle = "#fff4d733";
          g.beginPath();
          g.arc(0, 0, r, 0, TAU);
          g.fill();
        }
        if (e.hp < e.maxHp || e.kind === "boss") {
          const w = e.kind === "boss" ? 64 : 30;
          g.fillStyle = "#15313bea";
          round(g, -w / 2, -r - 19, w, 4, 2);
          g.fill();
          g.fillStyle = d.color;
          round(g, -w / 2, -r - 19, w * clamp(e.hp / e.maxHp, 0, 1), 4, 2);
          g.fill();
        }
        g.restore();
        if (e.warnUntil > game.time) {
          for (const id of e.jamTargets) {
            const tower = game.towers.find((t) => t.id === id);
            if (!tower) continue;
            g.strokeStyle = "#ebad7e99";
            g.lineWidth = 1.5;
            g.setLineDash([5, 6]);
            g.beginPath();
            g.moveTo(x, y);
            g.lineTo(tower.x, tower.y);
            g.stroke();
            g.setLineDash([]);
            g.strokeRect(tower.x - 24, tower.y - 24, 48, 48);
          }
        }
      }
      function shots(game) {
        for (const s of game.shots) {
          const f = clamp((game.time - s.born) / (s.at - s.born), 0, 1),
            x = s.fromX + (s.toX - s.fromX) * f,
            y =
              s.fromY +
              (s.toY - s.fromY) * f -
              (s.kind === "mortar"
                ? Math.sin(f * Math.PI) * 65
                : s.kind === "cannon"
                  ? Math.sin(f * Math.PI) * 18
                  : 0),
            angle = Math.atan2(s.toY - s.fromY, s.toX - s.fromX);
          if (s.kind === "mortar") {
            sprite(g, "tdRocket", x, y, 18, 27, angle + Math.PI / 2);
            g.fillStyle = "#243c3430";
            g.beginPath();
            g.ellipse(x, s.fromY + (s.toY - s.fromY) * f, 6, 3, 0, 0, TAU);
            g.fill();
          } else {
            g.strokeStyle = s.kind === "freezer" ? "#a2e2ed" : "#f1d891";
            g.lineWidth = s.kind === "cannon" ? 5 : 2;
            g.lineCap = "round";
            g.beginPath();
            g.moveTo(x - Math.cos(angle) * 11, y - Math.sin(angle) * 11);
            g.lineTo(x, y);
            g.stroke();
            g.fillStyle = s.kind === "cannon" ? "#4f4b47" : "#f9f1d0";
            g.beginPath();
            g.arc(x, y, s.kind === "cannon" ? 4 : 2, 0, TAU);
            g.fill();
          }
        }
        for (const f of game.fields) {
          g.fillStyle = "#e5a66622";
          g.strokeStyle = "#d9956177";
          g.lineWidth = 1.5;
          g.beginPath();
          g.arc(f.x, f.y, f.r, 0, TAU);
          g.fill();
          g.stroke();
          for (let i = 0; i < 6; i++) {
            const a = (i * TAU) / 6 + game.time * 0.4;
            sprite(
              g,
              "tdFire",
              f.x + Math.cos(a) * f.r * 0.6,
              f.y + Math.sin(a) * f.r * 0.6,
              20,
              32,
            );
          }
        }
      }
      function cursor(p, game, alpha, active) {
        const x = (p.c + 0.5) * C,
          y = (p.r + 0.5) * C,
          t = game.towerAt(p.c, p.r),
          check = game.placement(p.id);
        g.save();
        g.strokeStyle = p.color;
        g.fillStyle = p.color + "16";
        g.lineWidth = active ? 2 : 1.5;
        round(g, x - C / 2 + 2, y - C / 2 + 2, C - 4, C - 4, 6);
        g.fill();
        g.stroke();
        if (!t) {
          g.globalAlpha = check.ok ? 0.38 : 0.17;
          icon(g, x, y, p.loadout[p.slot], 38, 1, -Math.PI / 2, game.time);
          g.globalAlpha = 1;
          const bx = p.px + (p.x - p.px) * alpha,
            by = p.py + (p.y - p.py) * alpha;
          sprite(
            g,
            p.id ? "thief3_stand" : "thief1_stand",
            bx + 11,
            by + 12,
            21,
            30,
            Math.PI / 2,
          );
          if (!check.ok) {
            g.strokeStyle = "#d9706f99";
            g.lineWidth = 2;
            g.beginPath();
            g.moveTo(x - 7, y - 7);
            g.lineTo(x + 7, y + 7);
            g.moveTo(x + 7, y - 7);
            g.lineTo(x - 7, y + 7);
            g.stroke();
          }
        }
        g.font = "bold 8px ui-monospace,monospace";
        g.textAlign = "center";
        g.fillStyle = p.color;
        g.fillText("P" + (p.id + 1), x, y - C / 2 - 8);
        g.restore();
      }
      function preview(canvas, index) {
        const c = canvas.getContext("2d"),
          m = MAPS[index],
          s = Math.min(canvas.width / m.w, canvas.height / m.h);
        c.clearRect(0, 0, canvas.width, canvas.height);
        c.fillStyle =
          index === 0 ? "#6d9f75" : index === 1 ? "#c3b18a" : "#adbec2";
        c.fillRect(0, 0, canvas.width, canvas.height);
        c.save();
        c.translate(
          (canvas.width - m.w * s) / 2,
          (canvas.height - m.h * s) / 2,
        );
        c.scale(s, s);
        c.strokeStyle = "#ecce9a";
        c.lineWidth = C * 0.85;
        c.lineJoin = "round";
        for (const p of m.paths) {
          c.beginPath();
          p.cells.forEach((q, i) =>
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
        base,
        range,
        tower,
        enemy,
        shots,
        cursor,
        preview,
      };
    },
  };
})(globalThis);
