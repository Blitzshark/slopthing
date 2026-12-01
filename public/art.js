(function (root) {
  "use strict";
  const {
      CELL: C,
      MAPS,
      DEF,
      ENEMIES,
      BOSSES,
      routeMarkers,
      clamp,
      water,
    } = root.GridDefense,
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
  function specialist(g, d, level, angle, time) {
    const f = d.family,
      v = d.variant,
      c = d.color,
      elite = level >= 3,
      mythic = d.rarity === "mythic",
      n = elite ? 3 : 2;
    g.save();
    const metal = g.createLinearGradient(-20, -20, 20, 20);
    metal.addColorStop(0, "#d9e5de");
    metal.addColorStop(0.35, "#617f89");
    metal.addColorStop(1, "#203643");
    g.fillStyle = metal;
    g.strokeStyle = "#142e3b";
    g.lineWidth = 1.5;
    round(g, -17, -16, 34, 32, 5);
    g.fill();
    g.stroke();
    g.fillStyle = c;
    g.globalAlpha = 0.25;
    round(g, -13, -12, 26, 24, 3);
    g.fill();
    g.globalAlpha = 1;
    if (level >= 4) {
      g.strokeStyle = c;
      g.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        const a = (i * TAU) / 4;
        g.beginPath();
        g.moveTo(Math.cos(a) * 18, Math.sin(a) * 18);
        g.lineTo(Math.cos(a) * 24, Math.sin(a) * 24);
        g.stroke();
      }
    }
    const disk = (x, y, r, color) => {
      g.fillStyle = color;
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    };
    const barrel = (x, y, w, h) => {
      g.fillStyle = "#263e49";
      round(g, x - w / 2, y, w, h, 2);
      g.fill();
      g.fillStyle = "#a7bec0";
      g.fillRect(x - w * 0.28, y + 2, w * 0.22, h - 4);
      g.fillStyle = c;
      g.fillRect(x - w / 2, y + h - 5, w, 3);
    };
    if (["burst", "scatter", "execution", "siege", "laser"].includes(f))
      g.rotate(angle + Math.PI / 2);
    if (f === "burst") {
      for (let i = 0; i < n; i++) barrel((i - (n - 1) / 2) * 9, -25, 6, 30);
      disk(0, 5, 10, metal);
      disk(0, 5, 4, c);
    }
    if (f === "scatter") {
      disk(0, 0, 16, "#344b57");
      for (let i = 0; i < n + 1; i++) {
        const a = -0.6 + (i * 1.2) / n;
        g.save();
        g.rotate(a);
        barrel(0, -27, 7, 25);
        g.restore();
      }
      disk(0, 4, 8, c);
    }
    if (f === "ricochet") {
      g.rotate(time * 0.9);
      g.strokeStyle = c;
      g.lineWidth = 4;
      for (let i = 0; i < 3 + (v % 2); i++) {
        g.rotate(TAU / (3 + (v % 2)));
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(8, -17);
        g.lineTo(-6, -12);
        g.stroke();
      }
      disk(0, 0, 7, metal);
    }
    if (f === "venom") {
      for (let i = 0; i < n + 1; i++) {
        const a = (i * TAU) / (n + 1);
        disk(Math.cos(a) * 11, Math.sin(a) * 11, 7, "#334a35");
        disk(Math.cos(a) * 11 - 1, Math.sin(a) * 11 - 2, 5, c);
      }
      disk(0, 0, 5, "#e5f2b2");
    }
    if (f === "cryo") {
      g.strokeStyle = "#bddde5";
      g.lineWidth = 3;
      for (let i = 0; i < 6; i++) {
        g.rotate(TAU / 6);
        g.beginPath();
        g.moveTo(0, -5);
        g.lineTo(0, -23);
        g.moveTo(0, -15);
        g.lineTo(6, -20);
        g.stroke();
      }
      sprite(g, "gem", 0, -2, 23);
    }
    if (f === "seismic") {
      disk(0, 0, 17, "#293c43");
      g.strokeStyle = c;
      g.lineWidth = 3;
      g.strokeRect(-11, -11, 22, 22);
      g.fillStyle = metal;
      round(g, -9, -13 + Math.sin(time * 3) * 2, 18, 23, 3);
      g.fill();
      g.fillStyle = c;
      g.fillRect(-8, -5, 16, 5);
    }
    if (f === "laser") {
      barrel(0, -29, 11, 35);
      g.fillStyle = c;
      g.globalAlpha = 0.5;
      g.fillRect(-5, -21, 10, 15);
      g.globalAlpha = 1;
      disk(0, 1, 12, metal);
      disk(0, 0, 7, c);
      disk(-2, -2, 3, "#fff7e5");
    }
    if (f === "gravity") {
      g.save();
      g.rotate(time * 0.8);
      g.strokeStyle = c;
      for (let i = 0; i < 3; i++) {
        g.rotate(TAU / 3);
        g.beginPath();
        g.ellipse(0, 0, 20, 8, 0, 0, TAU);
        g.stroke();
      }
      g.restore();
      disk(0, 0, 10, "#101421");
      g.strokeStyle = c;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(0, 0, 11, 0, TAU);
      g.stroke();
    }
    if (f === "traps") {
      g.fillStyle = "#303e47";
      round(g, -17, -13, 34, 26, 4);
      g.fill();
      for (let i = -1; i <= 1; i++) {
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(i * 10 - 4, 8);
        g.lineTo(i * 10, -12);
        g.lineTo(i * 10 + 4, 8);
        g.fill();
      }
      disk(0, 10, 3, "#faf0c7");
    }
    if (f === "summon") {
      sprite(g, "tdMortar", 0, 0, 29);
      if (d.trait === "dragon") {
        g.fillStyle = c;
        for (const side of [-1, 1]) {
          g.beginPath();
          g.moveTo(0, 0);
          g.lineTo(side * 27, -15);
          g.lineTo(side * 18, 5);
          g.lineTo(side * 7, 1);
          g.fill();
        }
        sprite(g, "gem", 0, -2, 17);
      } else
        for (let i = 0; i < n; i++) {
          const a = time + (i * TAU) / n;
          sprite(
            g,
            v % 2 ? "tdJet" : "tdPlane",
            Math.cos(a) * 20,
            Math.sin(a) * 15 - 2,
            19,
            19,
            a + Math.PI / 2,
          );
        }
    }
    if (f === "support") {
      g.strokeStyle = "#bbd5cf";
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(0, 14);
      g.lineTo(0, -21);
      g.stroke();
      g.strokeStyle = c;
      g.lineWidth = 2;
      for (let i = 1; i <= n; i++) {
        g.beginPath();
        g.arc(0, -9, i * 5, -Math.PI * 0.85, -Math.PI * 0.15);
        g.stroke();
      }
      disk(0, -10, 5, c);
    }
    if (f === "industry") {
      g.fillStyle = "#253c44";
      g.fillRect(-18, -11, 36, 25);
      for (let i = 0; i < 3; i++) {
        g.fillStyle = i % 2 ? c : metal;
        g.fillRect(-15 + i * 10, -17 + (i % 2) * 5, 8, 24);
      }
      g.fillStyle = c;
      g.fillRect(-18, 12, 36, 3);
      disk(0, 2, 7, "#e7cd83");
      g.fillStyle = "#6c583b";
      g.font = "bold 10px monospace";
      g.textAlign = "center";
      g.fillText("$", 0, 6);
    }
    if (f === "hex") {
      g.strokeStyle = "#afc2cc";
      g.lineWidth = 3;
      g.strokeRect(-11, -16, 22, 31);
      g.fillStyle = c;
      g.globalAlpha = 0.5;
      g.fillRect(-8, -11, 16, 22);
      g.globalAlpha = 1;
      sprite(g, "gem", 0, 0, 20);
      g.strokeStyle = c;
      g.beginPath();
      g.arc(0, 0, 23, time, time + Math.PI * 1.5);
      g.stroke();
    }
    if (f === "execution") {
      barrel(0, -32, 8, 43);
      barrel(8, -17, 5, 21);
      disk(0, 8, 9, metal);
      g.strokeStyle = c;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(0, -6, 7, 0, TAU);
      g.stroke();
    }
    if (f === "orbit") {
      disk(0, 0, 10, c);
      g.strokeStyle = "#b9c6d5";
      g.beginPath();
      g.ellipse(0, 0, 23, 12, -0.5, 0, TAU);
      g.stroke();
      for (let i = 0; i < n; i++) {
        const a = time * 0.6 + (i * TAU) / n;
        disk(
          Math.cos(a) * 22,
          Math.sin(a) * 12,
          4,
          i % 2 ? "#edc78e" : "#c9e7e8",
        );
      }
    }
    if (f === "siege") {
      sprite(g, "tdArmor", 0, 4, 40);
      for (let i = 0; i < (elite ? 2 : 1); i++)
        barrel((i - (elite ? 0.5 : 0)) * 13, -29, 11, 34);
      g.fillStyle = c;
      g.fillRect(-17, 11, 34, 4);
    }
    if (v === 1) {
      g.fillStyle = "#324b56";
      g.fillRect(-24, -9, 5, 18);
      g.fillStyle = c;
      g.fillRect(-24, -4, 5, 3);
    }
    if (v === 2) {
      g.strokeStyle = "#bed1d1";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(14, 8);
      g.lineTo(22, -16);
      g.stroke();
      disk(22, -16, 3, c);
    }
    if (v === 3) {
      for (const side of [-1, 1]) {
        g.fillStyle = "#243f4c";
        round(g, side * 21 - 3, -10, 6, 20, 2);
        g.fill();
        disk(side * 21, 0, 3, c);
      }
    }
    if (v === 4) {
      g.fillStyle = "#3b5863";
      for (const side of [-1, 1]) {
        g.beginPath();
        g.moveTo(side * 15, -16);
        g.lineTo(side * 27, -10);
        g.lineTo(side * 23, 17);
        g.lineTo(side * 16, 12);
        g.closePath();
        g.fill();
        g.strokeStyle = c;
        g.stroke();
      }
    }
    if (mythic) {
      g.strokeStyle = c;
      g.lineWidth = 1.5;
      g.save();
      g.rotate(-time * 0.25);
      g.setLineDash([8, 5]);
      g.beginPath();
      g.arc(0, 0, 30, 0, TAU);
      g.stroke();
      g.setLineDash([]);
      for (let i = 0; i < 4; i++) {
        g.rotate(TAU / 4);
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(0, -34);
        g.lineTo(3, -28);
        g.lineTo(0, -25);
        g.lineTo(-3, -28);
        g.fill();
      }
      g.restore();
    }
    g.restore();
  }
  function signature(g, e, t, low) {
    const color = e.color || "#b9d9e4",
      rad = Math.min(e.r || 100, 300),
      life = 1 - t,
      blast = Math.sin((Math.min(1, t * 2) * Math.PI) / 2),
      f = e.form;
    g.save();
    g.translate(e.x2 ?? e.x, e.y2 ?? e.y);
    g.globalAlpha = life;
    if (!low) {
      const glow = g.createRadialGradient(0, 0, 0, 0, 0, rad * blast);
      glow.addColorStop(0, color + "66");
      glow.addColorStop(0.5, color + "20");
      glow.addColorStop(1, color + "00");
      g.fillStyle = glow;
      g.fillRect(-rad, -rad, rad * 2, rad * 2);
    }
    g.strokeStyle = color;
    g.fillStyle = color;
    g.lineWidth = e.mythic ? 3 : 2;
    if (["gravity", "hex", "orbit"].includes(f)) {
      for (let j = 0; j < (low ? 2 : 4); j++) {
        g.save();
        g.rotate(t * (j % 2 ? 1 : -1) * 2 + j);
        g.beginPath();
        g.ellipse(
          0,
          0,
          rad * blast * (0.4 + j * 0.14),
          rad * blast * (0.18 + j * 0.08),
          0,
          0,
          Math.PI * 2,
        );
        g.stroke();
        g.restore();
      }
      if (f === "gravity") {
        g.fillStyle = "#07101bea";
        g.beginPath();
        g.arc(0, 0, rad * 0.23 * Math.sin(t * Math.PI), 0, TAU);
        g.fill();
      }
      for (let i = 0; i < (low ? 6 : 14); i++) {
        const a = (i * TAU) / 14 + t * 2,
          rr = rad * (0.2 + t * 0.7);
        g.save();
        g.translate(Math.cos(a) * rr, Math.sin(a) * rr);
        g.rotate(a);
        g.strokeRect(-3, -3, 6, 6);
        g.restore();
      }
    } else if (f === "cryo" || f === "venom" || f === "traps") {
      for (let i = 0; i < (low ? 6 : 12); i++) {
        g.save();
        g.rotate((i * TAU) / 12);
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(rad * 0.4 * blast, 8);
        g.lineTo(rad * 0.8 * blast, -8);
        g.lineTo(rad * blast, 0);
        g.stroke();
        g.restore();
      }
    } else if (f === "laser" || f === "execution" || f === "siege") {
      g.fillStyle = color + "66";
      g.fillRect(-12 * (1 - t), -rad * 1.8, 24 * (1 - t), rad * 2.6);
      g.fillStyle = "#fff6db";
      g.fillRect(-3, -rad * 1.8, 6, rad * 2.6);
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.ellipse(0, 0, (35 + i * 25) * blast, (12 + i * 8) * blast, 0, 0, TAU);
        g.stroke();
      }
    } else if (f === "industry" || f === "support") {
      for (let i = 0; i < (low ? 6 : 12); i++) {
        const a = (i * TAU) / 12,
          x = Math.cos(a) * rad * 0.7 * t,
          y = Math.sin(a) * rad * 0.7 * t;
        g.strokeRect(x - 4, y - 4, 8, 8);
      }
      g.beginPath();
      g.arc(0, 0, rad * blast, 0, TAU);
      g.stroke();
    } else {
      for (let j = 0; j < 3; j++) {
        g.beginPath();
        g.arc(0, 0, rad * blast * (0.45 + j * 0.22), 0, TAU);
        g.stroke();
      }
      for (let i = 0; i < (low ? 6 : 18); i++) {
        const a = (i * TAU) / 18 + e.variant * 0.2;
        g.beginPath();
        g.moveTo(Math.cos(a) * rad * t * 0.45, Math.sin(a) * rad * t * 0.45);
        g.lineTo(Math.cos(a) * rad * t, Math.sin(a) * rad * t);
        g.stroke();
      }
    }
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
    if (d.trait) specialist(g, d, level, angle, time);
    else if (kind === "farm") {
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
    if (level >= 2) {
      g.fillStyle = "#28434e";
      g.strokeStyle = "#9fb5b55a";
      g.lineWidth = 1;
      for (const side of [-1, 1]) {
        round(g, side * 20 - 3, -12, 6, 23, 2);
        g.fill();
        g.stroke();
        g.fillStyle = d.color;
        g.fillRect(side * 20 - 2, -6, 4, 4);
        g.fillStyle = "#28434e";
      }
    }
    if (level >= 4) {
      g.strokeStyle = d.color + "88";
      g.lineWidth = 2;
      for (const side of [-1, 1]) {
        g.beginPath();
        g.moveTo(side * 13, 15);
        g.lineTo(side * 22, 15);
        g.lineTo(side * 25, 9);
        g.stroke();
      }
    }
    if (level >= 5) {
      g.fillStyle = "#e7e9d2";
      for (let i = 0; i < 3; i++) g.fillRect(-8 + i * 7, -22, 3, 2);
    }
    if (level === 6) {
      g.strokeStyle = d.color;
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(0, 0, 27, -0.3, Math.PI * 0.35);
      g.stroke();
      g.beginPath();
      g.arc(0, 0, 27, Math.PI - 0.3, Math.PI * 1.35);
      g.stroke();
    }
    for (let i = 0; i < level; i++) {
      g.fillStyle = d.color;
      g.fillRect(-16 + i * 6, 21, 4, 3);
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
    signature,
    create(g) {
      const floors = new WeakMap(),
        decorations = new WeakMap(),
        towerFrames = new WeakMap();
      function floor(index) {
        const m = typeof index === "object" ? index : MAPS[index];
        let cached = floors.get(m);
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
          c.fillStyle =
            m.theme === "grass"
              ? "#18392932"
              : m.theme === "quarry"
                ? "#70534b13"
                : "#273e5522";
          c.fillRect(0, 0, m.w, m.h);
          for (let i = 0; i < 15; i++) {
            const x = (i * 7919 + (m.seed || 1)) % m.w,
              y = (i * 3457 + (m.seed || 7)) % m.h,
              r = 120 + (i % 4) * 70,
              glow = c.createRadialGradient(x, y, 0, x, y, r);
            glow.addColorStop(
              0,
              m.theme === "grass" ? "#dfd4a914" : "#eeeeee14",
            );
            glow.addColorStop(1, "#ffffff00");
            c.fillStyle = glow;
            c.fillRect(x - r, y - r, r * 2, r * 2);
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
          floors.set(m, cached);
        }
        g.drawImage(cached.canvas, 0, 0);
      }
      function decor(game) {
        const m = game.arena,
          occupied = new Set(game.towers.map((t) => t.c + "," + t.r));
        let items = decorations.get(m);
        if (!items) {
          items = [];
          for (let r = 0; r < m.rows; r++)
            for (let c = 0; c < m.cols; c++) {
              if (m.roads.has(c + "," + r) || water(m, c, r)) continue;
              const hash =
                (c * 97 + r * 43 + ((game.seed || 0) % 997) + game.map * 37) %
                67;
              if (hash === 0 || (hash === 1 && c < 3))
                items.push({ c, r, hash });
            }
          decorations.set(m, items);
        }
        for (const item of items)
          if (
            !occupied.has(item.c + "," + item.r) &&
            !game.players.some((p) => p.c === item.c && p.r === item.r)
          )
            sprite(
              g,
              m.theme === "grass" ? "tdTree" : "tdRock",
              (item.c + 0.5) * C,
              (item.r + 0.5) * C,
              item.hash === 0 ? 36 : 24,
            );
        if (m.layoutId !== undefined)
          for (const item of items.slice(0, 3 + (m.layoutId % 4)))
            if (!occupied.has(item.c + "," + item.r)) {
              const x = (item.c + 0.5) * C,
                y = (item.r + 0.5) * C;
              sprite(
                g,
                m.layoutId % 3 === 0
                  ? "tdPlate"
                  : m.layoutId % 3 === 1
                    ? "tdRock"
                    : "tdTree",
                x + 12,
                y + 10,
                20,
              );
            }
      }
      function pathIndicators(game) {
        if (game.phase !== "build") return;
        g.save();
        g.strokeStyle = "#b0e5f133";
        g.lineWidth = C * 0.22;
        g.lineJoin = "round";
        for (const path of game.arena.paths) {
          g.beginPath();
          path.cells.forEach((q, i) =>
            i
              ? g.lineTo((q.c + 0.5) * C, (q.r + 0.5) * C)
              : g.moveTo((q.c + 0.5) * C, (q.r + 0.5) * C),
          );
          g.stroke();
        }
        for (const marker of routeMarkers(game)) {
          g.save();
          g.translate(marker.x, marker.y);
          g.rotate(marker.angle);
          g.fillStyle = "#b4efff";
          g.strokeStyle = "#244f61";
          g.lineWidth = 2.5;
          g.beginPath();
          g.moveTo(-12, -11);
          g.lineTo(2, -11);
          g.lineTo(14, 0);
          g.lineTo(2, 11);
          g.lineTo(-12, 11);
          g.lineTo(-2, 0);
          g.closePath();
          g.fill();
          g.stroke();
          g.restore();
        }
        g.restore();
      }
      function base(game, t) {
        const m = game.arena,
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
        // Cache detailed tower bodies independently of the 60 Hz simulation,
        // projectiles and screen movement. Angles invalidate immediately.
        const frame = Math.floor(game.time * 30),
          key =
            t.kind +
            ":" +
            t.level +
            ":" +
            Math.round((t.angle * 32) / TAU) +
            ":" +
            frame +
            ":" +
            A.ready;
        let cached = towerFrames.get(t);
        if (!cached) {
          const canvas = document.createElement("canvas");
          canvas.width = 80;
          canvas.height = 80;
          cached = { canvas, key: null };
          towerFrames.set(t, cached);
        }
        if (cached.key !== key) {
          const c = cached.canvas.getContext("2d");
          c.clearRect(0, 0, 80, 80);
          icon(c, 40, 40, t.kind, 43, t.level, t.angle, game.time);
          cached.key = key;
        }
        g.drawImage(cached.canvas, t.x - 40, t.y - 40);
        if (t.recoilUntil > game.time) {
          g.save();
          g.translate(t.x, t.y);
          g.rotate(t.angle);
          g.fillStyle = DEF[t.kind].color;
          g.beginPath();
          g.moveTo(24, 0);
          g.lineTo(31, -5);
          g.lineTo(29, 0);
          g.lineTo(31, 5);
          g.closePath();
          g.fill();
          g.fillStyle = "#f8edcf";
          g.fillRect(24, -1, 5, 2);
          g.restore();
        }
        if (t.chilledUntil > game.time || t.scorchedUntil > game.time) {
          g.strokeStyle = t.chilledUntil > game.time ? "#bce3ec" : "#e4aa7c";
          g.lineWidth = 2;
          g.beginPath();
          g.arc(t.x, t.y, 27, 0, TAU);
          g.stroke();
        }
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
        if (game.abilityUnlocked(t) && t.abilityReady <= game.time) {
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
          t = game.time,
          heading =
            (e.previousAngle ?? e.angle) +
            Math.atan2(
              Math.sin(e.angle - (e.previousAngle ?? e.angle)),
              Math.cos(e.angle - (e.previousAngle ?? e.angle)),
            ) *
              alpha,
          aim =
            e.attackWarnUntil > t || t - (e.lastShotAt ?? -10) < 0.8
              ? (e.attackAngle ?? heading)
              : heading;
        g.save();
        g.translate(x, y + (e.air ? -7 - Math.sin(t * 3 + e.progress) * 2 : 0));
        g.fillStyle = "#153b3459";
        g.beginPath();
        g.ellipse(2, e.air ? 13 : 5, r + 4, r * 0.62, 0, 0, TAU);
        g.fill();
        if (e.kind === "boss") {
          if (e.burrowUntil > t) g.globalAlpha = 0.3;
          if (e.bossType === 1) {
            sprite(g, "tdBase", 0, 0, 62, 77, heading);
            sprite(g, "tdCannon", 0, 0, 72, 72, aim + Math.PI / 2);
            for (const sign of [-1, 1]) {
              g.save();
              g.rotate(heading);
              g.fillStyle = "#435d62";
              round(g, -27, sign * 27 - 7, 54, 14, 4);
              g.fill();
              g.restore();
            }
          } else if (e.bossType === 2) {
            sprite(g, "tdJet", 0, 0, 94, 94, heading);
            for (const sign of [-1, 1])
              sprite(g, "tdTesla", sign * 27, 0, 27, 27, t * 0.5);
          } else if (e.bossType === 3) {
            sprite(g, "tdHex", 0, 0, 74);
            for (let i = 0; i < 3; i++) {
              const a = (i * TAU) / 3 + t * 0.18;
              sprite(g, "gem", Math.cos(a) * 19, Math.sin(a) * 19, 34);
            }
          } else if (e.bossType === 4) {
            sprite(g, "tdBase", 0, 0, 94, 80, heading);
            sprite(g, "tdArmor", 0, 0, 70, 70, heading);
            for (const side of [-1, 1]) {
              sprite(g, "tdSquare", side * 33, 0, 30);
              sprite(g, "tdCannon", side * 31, -4, 35, 35, aim + Math.PI / 2);
            }
            g.strokeStyle = "#ced4b9";
            g.lineWidth = 4;
            g.beginPath();
            g.arc(0, 0, 48, t * 0.2, t * 0.2 + Math.PI * 1.6);
            g.stroke();
          } else if (e.bossType === 5) {
            sprite(g, "tdDiamond", 0, 0, 80);
            for (let i = 0; i < 6; i++) {
              const a = (i * TAU) / 6 + t * 0.15;
              sprite(g, "gem", Math.cos(a) * 27, Math.sin(a) * 27, 25, 35, a);
            }
            sprite(g, "tdFreezer", 0, 0, 43);
            g.strokeStyle = "#a8dfe8";
            g.lineWidth = 2;
            g.beginPath();
            g.arc(0, 0, 43, 0, TAU);
            g.stroke();
          } else if (e.bossType === 6) {
            g.save();
            g.rotate(heading);
            for (let i = 3; i >= 0; i--) {
              sprite(g, "tdHex", -i * 20, Math.sin(t * 2 + i) * 4, 40 - i * 3);
              sprite(
                g,
                "tdArmor",
                -i * 20,
                Math.sin(t * 2 + i) * 4,
                32 - i * 2,
              );
            }
            sprite(g, "tdCannon", 12, 0, 44, 44, aim - heading + Math.PI / 2);
            g.restore();
          } else if (e.bossType === 7) {
            sprite(g, "tdDiamond", 0, 0, 78);
            for (let i = 0; i < 4; i++) {
              const a = (i * TAU) / 4 + t * 0.3;
              sprite(
                g,
                "tdFlame",
                Math.cos(a) * 27,
                Math.sin(a) * 27,
                34,
                34,
                a + Math.PI / 2,
              );
            }
            sprite(g, "tdMortar", 0, 0, 42);
            sprite(g, "tdFire", 0, -5, 27, 38);
          } else {
            sprite(g, "tdArmor", 0, 0, 86, 86, heading);
            sprite(g, "tdMortar", 0, 0, 66, 66, aim + Math.PI / 2);
            sprite(g, "tdTesla", 0, 0, 35, 35, t * 0.6);
          }
          g.globalAlpha = 1;
          if (t - (e.lastShotAt ?? -10) < 0.13) {
            g.save();
            g.rotate(aim);
            g.fillStyle = BOSSES[e.bossType]?.color || "#e6b17d";
            g.beginPath();
            g.moveTo(31, 0);
            g.lineTo(49, -10);
            g.lineTo(44, 0);
            g.lineTo(49, 10);
            g.closePath();
            g.fill();
            g.restore();
          }
          const bossColor = BOSSES[e.bossType]?.color || "#e9c389";
          g.strokeStyle = bossColor + "aa";
          g.lineWidth = 2.5;
          g.beginPath();
          g.arc(0, 0, 43, 0, TAU);
          g.stroke();
          if (e.phase === 2) {
            g.fillStyle = bossColor;
            for (let i = 0; i < 4; i++) {
              const a = t * 0.6 + (i * TAU) / 4;
              g.fillRect(Math.cos(a) * 45 - 2, Math.sin(a) * 45 - 2, 4, 4);
            }
          }
          if (e.burrowUntil > t) {
            g.strokeStyle = "#d6bd8d88";
            g.lineWidth = 3;
            g.beginPath();
            g.ellipse(-10, 8, 58, 25, 0, 0, TAU);
            g.stroke();
          }
          if (e.skillWarnUntil > t) {
            const radius =
              (e.skillRadius || C * 3) *
              (1 - Math.max(0, e.skillWarnUntil - t) / 1.3);
            g.strokeStyle = bossColor + "99";
            g.lineWidth = 2;
            g.setLineDash([8, 8]);
            g.beginPath();
            g.arc(0, 0, Math.max(3, radius), 0, TAU);
            g.stroke();
            g.setLineDash([]);
          }
        } else {
          sprite(g, d.sprite, 0, 0, r * 2.3, r * 2.3, heading);
          if (e.kind === "armored") {
            sprite(g, "tdHex", 0, 0, 28, 28, heading);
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
              (s.kind === "mortar" || s.lob
                ? Math.sin(f * Math.PI) * 65
                : s.kind === "cannon"
                  ? Math.sin(f * Math.PI) * 18
                  : 0),
            angle = Math.atan2(s.toY - s.fromY, s.toX - s.fromX);
          if (s.kind === "mortar" || s.lob) {
            sprite(g, "tdRocket", x, y, 18, 27, angle + Math.PI / 2);
            g.fillStyle = "#243c3430";
            g.beginPath();
            g.ellipse(x, s.fromY + (s.toY - s.fromY) * f, 6, 3, 0, 0, TAU);
            g.fill();
          } else if (
            ["venom", "gravity", "cryo"].includes(s.family) ||
            s.kind === "freezer"
          ) {
            const color =
              s.color || (s.kind === "freezer" ? "#a2e2ed" : "#b7d478");
            g.save();
            for (let i = 3; i >= 0; i--) {
              g.globalAlpha = (4 - i) / 5;
              g.fillStyle = color;
              g.beginPath();
              g.arc(
                x - Math.cos(angle) * i * 7,
                y - Math.sin(angle) * i * 7,
                Math.max(1, 4 - i),
                0,
                TAU,
              );
              g.fill();
            }
            g.globalAlpha = 1;
            g.translate(x, y);
            g.rotate(angle);
            g.fillStyle = "#e8f4dc";
            if (s.family === "cryo" || s.kind === "freezer") {
              g.beginPath();
              g.moveTo(7, 0);
              g.lineTo(0, -4);
              g.lineTo(-5, 0);
              g.lineTo(0, 4);
              g.closePath();
              g.fill();
            } else {
              g.beginPath();
              g.arc(0, 0, 2, 0, TAU);
              g.fill();
            }
            g.restore();
          } else {
            g.strokeStyle =
              s.color || (s.kind === "freezer" ? "#a2e2ed" : "#f1d891");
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
          g.fillStyle = (f.color || "#e5a666") + "22";
          g.strokeStyle = (f.color || "#d99561") + "99";
          g.lineWidth = 1.5;
          g.beginPath();
          g.arc(f.x, f.y, f.r, 0, TAU);
          g.fill();
          g.stroke();
          if (f.mine) {
            sprite(g, "tdPlate", f.x, f.y, 20);
            g.fillStyle = f.color || "#ecb67a";
            g.fillRect(f.x - 3, f.y - 3, 6, 6);
            continue;
          }
          for (let i = 0; i < 6; i++) {
            const a = (i * TAU) / 6 + game.time * 0.4;
            sprite(
              g,
              f.sourceKind && DEF[f.sourceKind].family !== "siege"
                ? "gem"
                : "tdFire",
              f.x + Math.cos(a) * f.r * 0.6,
              f.y + Math.sin(a) * f.r * 0.6,
              20,
              32,
            );
          }
        }
      }
      function bossProjectiles(game) {
        for (const s of game.bossShots || []) {
          if (game.time < s.born) continue;
          const f = clamp((game.time - s.born) / (s.at - s.born), 0, 1),
            a = Math.atan2(s.toY - s.fromY, s.toX - s.fromX),
            lob = s.form === "shell" || s.form === "fire",
            x = s.fromX + (s.toX - s.fromX) * f,
            y =
              s.fromY +
              (s.toY - s.fromY) * f -
              (lob ? Math.sin(f * Math.PI) * 55 : 0);
          g.save();
          g.strokeStyle = s.color + "bb";
          g.lineWidth = 2;
          g.setLineDash([4, 5]);
          g.beginPath();
          g.arc(s.toX, s.toY, s.r, 0, TAU);
          g.stroke();
          g.setLineDash([]);
          g.lineCap = "round";
          g.strokeStyle = "#19323b99";
          g.lineWidth = 9;
          g.beginPath();
          g.moveTo(x - Math.cos(a) * 26, y - Math.sin(a) * 26);
          g.lineTo(x, y);
          g.stroke();
          g.strokeStyle = s.color;
          g.lineWidth = 4;
          g.stroke();
          if (s.form === "crystal" || s.form === "frost") {
            g.translate(x, y);
            g.rotate(a);
            g.fillStyle = "#d5f1f2";
            g.beginPath();
            g.moveTo(10, 0);
            g.lineTo(-6, -5);
            g.lineTo(-3, 0);
            g.lineTo(-6, 5);
            g.closePath();
            g.fill();
          } else if (s.form === "shell") {
            sprite(g, "tdRocket", x, y, 13, 22, a + Math.PI / 2);
          } else {
            g.fillStyle = s.color + "55";
            g.beginPath();
            g.arc(x, y, 11, 0, TAU);
            g.fill();
            g.fillStyle = s.color;
            g.beginPath();
            g.arc(x, y, 6, 0, TAU);
            g.fill();
            g.fillStyle = "#fff0d2";
            g.beginPath();
            g.arc(x - 1, y - 1, 2.5, 0, TAU);
            g.fill();
            if (s.form === "fire")
              sprite(
                g,
                "tdFire",
                x - Math.cos(a) * 10,
                y - Math.sin(a) * 10,
                15,
                24,
                a - Math.PI / 2,
              );
          }
          g.restore();
        }
      }
      function bossHazards(game) {
        for (const e of game.enemies)
          if (e.kind === "boss" && e.attackWarnUntil > game.time)
            for (const id of e.attackTargets || []) {
              const t = game.towers.find((t) => t.id === id);
              if (!t) continue;
              g.save();
              g.strokeStyle = BOSSES[e.bossType]?.color || "#e5bb91";
              g.lineWidth = 2;
              g.setLineDash([4, 4]);
              g.beginPath();
              g.arc(t.x, t.y, C * 0.6, 0, TAU);
              g.stroke();
              g.setLineDash([]);
              g.beginPath();
              g.moveTo(t.x - 9, t.y);
              g.lineTo(t.x + 9, t.y);
              g.moveTo(t.x, t.y - 9);
              g.lineTo(t.x, t.y + 9);
              g.stroke();
              g.restore();
            }
        for (const h of game.bossHazards || []) {
          g.fillStyle = h.color + "20";
          g.strokeStyle = h.color + "88";
          g.lineWidth = 2;
          g.beginPath();
          g.arc(h.x, h.y, h.r, 0, TAU);
          g.fill();
          g.stroke();
          for (let i = 0; i < 4; i++) {
            const a = (i * TAU) / 4 + game.time * 0.4;
            sprite(
              g,
              "tdFire",
              h.x + Math.cos(a) * h.r * 0.5,
              h.y + Math.sin(a) * h.r * 0.5,
              14,
              22,
            );
          }
        }
        for (const e of game.enemies)
          if (e.kind === "boss" && e.skillWarnUntil > game.time)
            for (const id of e.skillTargets || []) {
              const t = game.towers.find((t) => t.id === id);
              if (!t) continue;
              g.strokeStyle = (BOSSES[e.bossType]?.color || "#e5bf8a") + "aa";
              g.lineWidth = 1.5;
              g.setLineDash([4, 5]);
              g.beginPath();
              g.arc(t.x, t.y, C * 0.7, 0, TAU);
              g.stroke();
              g.setLineDash([]);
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
          m = typeof index === "object" ? index : MAPS[index],
          s = Math.min(canvas.width / m.w, canvas.height / m.h);
        c.clearRect(0, 0, canvas.width, canvas.height);
        c.fillStyle =
          m.theme === "grass"
            ? "#6d9f75"
            : m.theme === "quarry"
              ? "#c3b18a"
              : "#adbec2";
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
        pathIndicators,
        decor,
        base,
        range,
        tower,
        enemy,
        shots,
        bossHazards,
        bossProjectiles,
        cursor,
        preview,
      };
    },
  };
})(globalThis);
