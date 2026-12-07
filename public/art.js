(function (root) {
  "use strict";
  const {
      CELL: C,
      MAPS,
      DEF,
      ENEMIES,
      BOSSES,
      routeMarkers,
      sceneryPlan,
      clamp,
      water,
    } = root.GridDefense,
    A = root.GridAssets,
    TAU = Math.PI * 2;
  const cliffLayers = new WeakMap();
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
  function arsenal(g, d, level, angle, time) {
    const c = d.color,
      elite = level >= 3,
      master = level === 6;
    g.save();
    const metal = g.createLinearGradient(-22, -22, 22, 22);
    metal.addColorStop(0, "#c5d2cb");
    metal.addColorStop(0.45, "#617982");
    metal.addColorStop(1, "#243b45");
    g.fillStyle = "#243e47";
    g.strokeStyle = "#9caeab";
    g.lineWidth = 1;
    round(g, -20, -19, 40, 38, 5);
    g.fill();
    g.stroke();
    const disk = (x, y, r, col) => {
      g.fillStyle = col;
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    };
    const box = (x, y, w, h, col) => {
      g.fillStyle = col;
      round(g, x, y, w, h, 2);
      g.fill();
    };
    if (d.trait === "bolt") {
      g.rotate(angle + Math.PI / 2);
      box(-6, -24, 12, 42, "#9e875f");
      box(-3, -28, 6, 42, metal);
      const bows = master ? [-8, 5] : [0];
      for (const y of bows) {
        g.strokeStyle = "#d4c29a";
        g.lineWidth = elite ? 4 : 3;
        g.beginPath();
        g.moveTo(-24, y + 5);
        g.quadraticCurveTo(0, y - 24, 24, y + 5);
        g.stroke();
        g.strokeStyle = "#d5dfcf";
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(-24, y + 5);
        g.lineTo(0, y + 13);
        g.lineTo(24, y + 5);
        g.stroke();
      }
      box(-2, -30, 4, 34, c);
      g.fillStyle = "#f2e9cc";
      g.beginPath();
      g.moveTo(0, -35);
      g.lineTo(-4, -26);
      g.lineTo(4, -26);
      g.fill();
    } else if (d.trait === "missiles") {
      g.rotate(angle + Math.PI / 2);
      disk(0, 5, 13, "#2a424c");
      const n = master ? 3 : elite ? 2 : 1;
      for (const side of [-1, 1])
        for (let i = 0; i < n; i++) {
          const x = side * (9 + i * 8);
          box(x - 3, -20, 7, 30, metal);
          box(x - 2, -17, 5, 10, "#253c46");
          box(x - 2, 5, 5, 3, "#be9b71");
        }
      box(-5, -7, 10, 17, "#425d66");
      box(-3, -12, 6, 9, "#e6d4a5");
    } else if (d.trait === "saw") {
      box(-19, -13, 38, 26, "#907b53");
      for (const side of [-1, 1]) box(-20, side * 15 - 2, 40, 4, metal);
      for (let k = 0; k < (elite ? 2 : 1); k++) {
        g.save();
        g.translate(elite ? (k ? 10 : -10) : 0, 0);
        g.rotate(time * 5 * (k ? -1 : 1));
        g.fillStyle = "#b2c1b6";
        g.beginPath();
        for (let i = 0; i < 24; i++) {
          const a = (i * TAU) / 24,
            r = i % 2 ? 13 : 18;
          i
            ? g.lineTo(Math.cos(a) * r, Math.sin(a) * r)
            : g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        g.closePath();
        g.fill();
        g.strokeStyle = "#263e43";
        g.stroke();
        disk(0, 0, 7, "#405963");
        disk(0, 0, 3, c);
        g.restore();
      }
    } else if (d.trait === "relay") {
      box(-17, -10, 34, 24, "#304d5c");
      for (const side of [-1, 1]) {
        box(side * 14 - 5, -20, 10, 37, metal);
        for (let i = 0; i < 4; i++)
          box(side * 14 - 7, -14 + i * 7, 14, 3, "#6d9d9f");
        disk(side * 14, -20, 6, c);
      }
      disk(0, 0, elite ? 10 : 7, "#274b60");
      disk(0, 0, elite ? 6 : 4, "#b4e4e1");
      g.strokeStyle = c;
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(-14, -20);
      g.lineTo(-5, -24 - Math.sin(time * 7) * 3);
      g.lineTo(2, -16);
      g.lineTo(14, -20);
      g.stroke();
    } else if (d.trait === "cinder") {
      for (let i = 0; i < (master ? 2 : 1); i++) {
        const x = master ? (i ? 11 : -11) : 0;
        disk(x, 0, master ? 13 : 18, "#485657");
        disk(x, -2, master ? 10 : 14, "#d5c49b");
        disk(x, -2, master ? 7 : 10, "#392e29");
        disk(x, -2, master ? 5 : 8, "#d99254");
        disk(x, -3, 3, "#f7d6a0");
      }
      box(-21, -20, 9, 34, "#6f7a72");
      box(-23, -22, 13, 5, "#a9b6a7");
      if (elite) {
        box(13, -22, 8, 35, "#6f7a72");
        box(11, -24, 12, 5, "#b4c1ae");
      }
      box(-18, 15, 36, 6, "#a0997a");
    } else {
      box(-22, -16, 44, 35, "#698270");
      box(-20, -21, 40, 12, "#a2b49d");
      box(-15, -5, 30, 24, "#213a43");
      box(-18, 18, 36, 5, "#a8b79f");
      for (const side of [-1, 1]) {
        box(side * 15 - 4, -17, 8, 5, "#c2d8c2");
      }
      box(-8, 0, 16, 17, "#9db2a0");
      box(-11, 5, 4, 8, "#30434b");
      box(8, 5, 4, 8, "#30434b");
      box(-5, -5, 10, 8, "#516d73");
      if (elite) {
        g.strokeStyle = c;
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(19, -20);
        g.lineTo(19, -31);
        g.stroke();
        disk(19, -31, 2, "#d8dcb7");
      }
    }
    if (level >= 4) {
      for (const side of [-1, 1]) box(side * 24 - 3, 6, 6, 14, "#a3b4ac");
    }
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
  function mortar(g, d, level, angle, recoil = 0) {
    g.save();
    g.rotate(angle + Math.PI / 2);
    g.fillStyle = "#354b4e";
    g.strokeStyle = "#a2b6ab";
    g.lineWidth = 1.3;
    g.beginPath();
    g.ellipse(0, 14, 20, 13, 0, 0, TAU);
    g.fill();
    g.stroke();
    // A planted base plate, two splayed bipod legs and one open steel tube.
    g.strokeStyle = "#243a40";
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(-4, -8);
    g.lineTo(-19, 21);
    g.moveTo(4, -8);
    g.lineTo(19, 21);
    g.stroke();
    g.strokeStyle = "#aab9aa";
    g.lineWidth = 3;
    g.stroke();
    g.fillStyle = "#293f45";
    g.fillRect(-23, 18, 11, 5);
    g.fillRect(12, 18, 11, 5);
    const width = level >= 4 ? 16 : level >= 2 ? 14 : 12,
      len = level >= 6 ? 40 : level >= 3 ? 36 : 31;
    g.translate(0, recoil * 4);
    const steel = g.createLinearGradient(-width / 2, 0, width / 2, 0);
    steel.addColorStop(0, "#31474e");
    steel.addColorStop(0.35, "#a8bbb5");
    steel.addColorStop(0.58, "#708b8b");
    steel.addColorStop(1, "#253d45");
    g.fillStyle = steel;
    round(g, -width / 2, 9 - len, width, len, 4);
    g.fill();
    for (const y of [-9, 2]) {
      g.fillStyle = "#344d52";
      round(g, -width / 2 - 2, y, width + 4, 4, 1);
      g.fill();
    }
    g.strokeStyle = "#c2d0ba";
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(0, 9 - len, width / 2 + 1, 4, 0, 0, TAU);
    g.stroke();
    g.fillStyle = "#152b32";
    g.beginPath();
    g.ellipse(0, 9 - len, width / 2 - 1, 2.8, 0, 0, TAU);
    g.fill();
    g.fillStyle = d.color;
    g.fillRect(-width / 2, 7 - len, 3, 10);
    if (level >= 3) {
      g.strokeStyle = "#d3c497";
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(9, -9);
      g.lineTo(15, -9);
      g.lineTo(15, -19);
      g.stroke();
      g.fillStyle = "#c5d4ba";
      g.fillRect(12, -21, 6, 4);
    }
    if (level >= 5) {
      g.fillStyle = "#809685";
      round(g, -16, 6, 7, 12, 2);
      g.fill();
      g.fillStyle = "#d5cc9e";
      g.fillRect(-15, 8, 5, 3);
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
    recoil = 0,
    state = null,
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
    if (level >= 3) {
      g.fillStyle = level >= 5 ? "#3d5960" : "#536a6b";
      g.strokeStyle = "#a9bab071";
      g.lineWidth = 1.5;
      round(g, -24, -22, 48, 44, level >= 5 ? 7 : 4);
      g.fill();
      g.stroke();
      g.fillStyle = d.color;
      for (const side of [-1, 1]) g.fillRect(side * 21 - 2, -9, 4, 18);
    }
    sprite(g, d.base, 0, 0, level >= 4 ? 44 : 40);
    const detailed = root.GridHardware.tower(
      g,
      d,
      level,
      angle,
      time,
      recoil,
      state,
    );
    if (detailed) {
    } else if (d.family === "arsenal") arsenal(g, d, level, angle, time);
    else if (d.trait) specialist(g, d, level, angle, time);
    else if (kind === "mortar") mortar(g, d, level, angle, recoil);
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
        kind === "sniper" ? 43 : 37,
        37,
        angle + Math.PI / 2,
      );
      if (level >= 3 && ["scout", "cannon", "sniper", "flame"].includes(kind)) {
        g.save();
        g.rotate(angle + Math.PI / 2);
        const n = kind === "scout" ? (level >= 6 ? 3 : 2) : 1;
        for (let i = 0; i < n; i++) {
          const xx = (i - (n - 1) / 2) * 10,
            len = kind === "sniper" ? 37 : 24;
          g.fillStyle = "#29404a";
          round(g, xx - 3, -len, 6, len, 2);
          g.fill();
          g.fillStyle = "#bdcdc1";
          g.fillRect(xx - 2, -len + 3, 2, len - 6);
          g.fillStyle = d.color;
          g.fillRect(xx - 3, -len, 6, 4);
        }
        if (kind === "sniper") {
          g.fillStyle = "#364f59";
          round(g, -6, -17, 12, 18, 3);
          g.fill();
          g.fillStyle = "#9ec6c5";
          g.fillRect(-4, -15, 8, 4);
        }
        g.restore();
      }
      if (kind === "tesla") {
        g.strokeStyle = d.color;
        g.lineWidth = 2;
        g.beginPath();
        g.arc(0, -1, 12, 0, TAU);
        g.stroke();
      }
    }
    if (!detailed && level >= 2) {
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
    if (!detailed && level >= 4) {
      for (const side of [-1, 1]) {
        g.fillStyle = "#6f898c";
        g.strokeStyle = "#bfd0c2";
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(side * 14, 18);
        g.lineTo(side * 26, 18);
        g.lineTo(side * 27, 7);
        g.lineTo(side * 21, 6);
        g.closePath();
        g.fill();
        g.stroke();
        g.fillStyle = d.color;
        g.fillRect(side * 23 - 2, 12, 4, 3);
      }
    }
    if (!detailed && level >= 5) {
      g.fillStyle = "#243e4a";
      round(g, -12, 12, 24, 10, 3);
      g.fill();
      for (let i = 0; i < 3; i++) {
        g.fillStyle = i === 1 ? "#e0d6a3" : d.color;
        g.fillRect(-8 + i * 7, 14, 4, 5);
      }
      g.fillStyle = "#c6d3c3";
      g.fillRect(18, -23, 6, 5);
    }
    if (!detailed && level === 6) {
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
    if (!detailed && level >= 3) {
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
        towerFrames = new WeakMap(),
        deviceFrames = new WeakMap(),
        aircraftFrames = new Map();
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
                      ? "tdSand"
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
          // Terrain details are baked once, so both cameras reuse the same layer.
          const random = (() => {
            let n = (m.seed || 11) >>> 0;
            return () => {
              n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
              return n / 4294967296;
            };
          })();
          c.fillStyle =
            m.theme === "grass"
              ? "#183e31aa"
              : m.theme === "quarry"
                ? "#443c31aa"
                : "#647d82aa";
          c.fillRect(0, 0, m.w, m.h);
          for (let i = 0; i < 25; i++) {
            const x = random() * m.w,
              y = random() * m.h,
              r = 60 + random() * 150,
              shade = c.createRadialGradient(x, y, 0, x, y, r);
            shade.addColorStop(
              0,
              m.theme === "grass"
                ? i % 2
                  ? "#a7ad6e28"
                  : "#122f3590"
                : m.theme === "quarry"
                  ? i % 2
                    ? "#debd7c28"
                    : "#262c3888"
                  : "#edf5e742",
            );
            shade.addColorStop(1, "#00000000");
            c.fillStyle = shade;
            c.fillRect(x - r, y - r, r * 2, r * 2);
          }
          for (let r = 0; r < m.rows; r++)
            for (let x = 0; x < m.cols; x++) {
              if (m.roads.has(x + "," + r)) continue;
              if (water(m, x, r)) {
                c.fillStyle = m.theme === "snow" ? "#5d8a9b88" : "#2c6c7b88";
                c.fillRect(x * C, r * C, C, C);
                c.strokeStyle = m.theme === "snow" ? "#d6e2d2aa" : "#8c9e7577";
                c.lineWidth = 5;
                for (const [dx, dy] of [
                  [1, 0],
                  [-1, 0],
                  [0, 1],
                  [0, -1],
                ])
                  if (!water(m, x + dx, r + dy)) {
                    c.beginPath();
                    if (dx) {
                      c.moveTo((x + (dx > 0 ? 1 : 0)) * C, r * C);
                      c.lineTo((x + (dx > 0 ? 1 : 0)) * C, (r + 1) * C);
                    } else {
                      c.moveTo(x * C, (r + (dy > 0 ? 1 : 0)) * C);
                      c.lineTo((x + 1) * C, (r + (dy > 0 ? 1 : 0)) * C);
                    }
                    c.stroke();
                  }
                continue;
              }
              for (let k = 0; k < 2; k++) {
                const xx = (x + random()) * C,
                  yy = (r + random()) * C;
                c.fillStyle =
                  m.theme === "grass"
                    ? k % 2
                      ? "#b5ba7a21"
                      : "#122f3928"
                    : m.theme === "quarry"
                      ? "#d7bf9333"
                      : "#dceae055";
                if (m.theme === "grass") {
                  c.beginPath();
                  c.moveTo(xx - 2, yy + 3);
                  c.lineTo(xx, yy - 3);
                  c.lineTo(xx + 2, yy + 2);
                  c.fill();
                } else {
                  c.beginPath();
                  c.ellipse(
                    xx,
                    yy,
                    1 + random() * 3,
                    1 + random() * 2,
                    random() * 3,
                    0,
                    TAU,
                  );
                  c.fill();
                }
              }
            }
          for (const path of m.paths) {
            c.lineWidth = C * 1.12;
            c.lineCap = "square";
            c.lineJoin = "round";
            c.strokeStyle = m.theme === "snow" ? "#d5dfccaa" : "#263d32cc";
            c.beginPath();
            path.cells.forEach((p, i) =>
              i
                ? c.lineTo((p.c + 0.5) * C, (p.r + 0.5) * C + 4)
                : c.moveTo((p.c + 0.5) * C, (p.r + 0.5) * C + 4),
            );
            c.stroke();
            c.lineWidth = C * 0.87;
            c.strokeStyle =
              m.theme === "grass"
                ? "#a59065"
                : m.theme === "quarry"
                  ? "#a79273"
                  : "#95a9a5";
            c.beginPath();
            path.cells.forEach((p, i) =>
              i
                ? c.lineTo((p.c + 0.5) * C, (p.r + 0.5) * C)
                : c.moveTo((p.c + 0.5) * C, (p.r + 0.5) * C),
            );
            c.stroke();
            c.strokeStyle = "#e6d5aa55";
            c.lineWidth = 2;
            c.setLineDash([5, 17]);
            c.stroke();
            c.setLineDash([]);
          }
          for (const path of m.paths)
            for (let i = 1; i < path.cells.length - 1; i += 2) {
              const p = path.cells[i],
                q = path.cells[i + 1],
                a = Math.atan2(q.r - p.r, q.c - p.c);
              c.save();
              c.translate((p.c + 0.5) * C, (p.r + 0.5) * C);
              c.rotate(a);
              c.fillStyle = "#34463e23";
              for (let j = -1; j <= 1; j++)
                for (const side of [-1, 1])
                  c.fillRect(j * 10 - 3, side * 10 - 3, 5, 6);
              c.restore();
            }
          c.strokeStyle = "#172f3012";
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
          root.GridReworkArt.floorTheme(c, m);
          cached = { canvas, ready: A.ready };
          floors.set(m, cached);
        }
        g.drawImage(cached.canvas, 0, 0);
      }
      const scenerySprites = new Map();
      function scenicSprite(kind, theme, variant = 0) {
        const key = kind + theme + variant + A.ready;
        if (scenerySprites.has(key)) return scenerySprites.get(key);
        const canvas = document.createElement("canvas");
        canvas.width = 112;
        canvas.height = 112;
        const c = canvas.getContext("2d");
        c.translate(56, 56);
        const snow = theme === "snow",
          quarry = theme === "quarry";
        c.fillStyle = "#112b3955";
        c.beginPath();
        c.ellipse(9, 13, 28, 14, -0.3, 0, TAU);
        c.fill();
        c.lineJoin = "round";
        const box = (x, y, w, h, fill) => {
          c.fillStyle = fill;
          round(c, x, y, w, h, 3);
          c.fill();
        };
        if (kind === "mushroom") {
          root.GridReworkArt.mushroom(c, 0, 0, 1.3, variant);
        } else if (kind === "ruin") {
          for (const x of [-16, 16]) {
            box(x - 5, -28, 10, 49, "#91967a");
            box(x - 8, -29, 16, 7, "#b3af89");
          }
          box(-27, -36, 54, 9, "#a8a07e");
          c.strokeStyle = "#d3c69d";
          c.lineWidth = 1;
          c.strokeRect(-21, -32, 42, 3);
        } else if (kind === "pine") {
          box(-4, 12, 8, 18, "#554b3b");
          for (let i = 0; i < 3; i++) {
            const w = 30 - i * 6,
              y = 18 - i * 16;
            c.fillStyle = snow
              ? ["#4f7879", "#729797", "#b5cdca"][i]
              : ["#294e43", "#386452", "#548264"][i];
            c.beginPath();
            c.moveTo(-w, y);
            c.lineTo(0, y - 42);
            c.lineTo(w, y);
            c.closePath();
            c.fill();
            c.strokeStyle = "#163d3844";
            c.lineWidth = 2;
            c.stroke();
          }
          if (snow) {
            c.fillStyle = "#d9e5df";
            c.beginPath();
            c.moveTo(-13, -20);
            c.lineTo(0, -55);
            c.lineTo(14, -20);
            c.lineTo(0, -25);
            c.closePath();
            c.fill();
          }
        } else if (kind === "tree" || kind === "bush") {
          const size = kind === "tree" ? 1 : 0.55;
          c.scale(size, size);
          box(-5, 5, 10, 30, "#5a4d37");
          for (const [x, y, r] of [
            [-14, -4, 20],
            [15, -2, 22],
            [0, -22, 24],
          ]) {
            c.fillStyle = x < 0 ? "#31573e" : x > 0 ? "#42734b" : "#5b8c53";
            c.beginPath();
            c.arc(x, y, r, 0, TAU);
            c.fill();
            c.fillStyle = "#b0c67f33";
            c.beginPath();
            c.arc(x - 5, y - 7, r * 0.4, 0, TAU);
            c.fill();
          }
        } else if (kind === "rock" || kind === "ore" || kind === "ice") {
          c.fillStyle =
            kind === "ice" ? "#9fbfc5" : quarry ? "#807b72" : "#768a87";
          c.beginPath();
          [
            [-28, 10],
            [-18, -20],
            [5, -31],
            [29, -12],
            [30, 14],
            [6, 25],
          ].forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
          c.closePath();
          c.fill();
          c.fillStyle = kind === "ice" ? "#d5e5e7" : "#b4b3a066";
          c.beginPath();
          c.moveTo(-18, -20);
          c.lineTo(5, -31);
          c.lineTo(8, 6);
          c.lineTo(-28, 10);
          c.fill();
          c.strokeStyle = "#344c4955";
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(5, -29);
          c.lineTo(8, 6);
          c.lineTo(29, 14);
          c.stroke();
          if (kind === "ore") {
            c.fillStyle = variant % 2 ? "#b48d5a" : "#b5c4b7";
            for (let i = 0; i < 5; i++)
              c.fillRect(-12 + ((i * 13) % 29), -14 + ((i * 7) % 27), 5, 5);
          }
          if (snow) {
            box(-17, -22, 30, 6, "#dae5df");
          }
        } else if (kind === "crate") {
          box(-22, -22, 44, 44, "#394b4b");
          box(-20, -21, 39, 36, quarry ? "#8d7552" : "#777c60");
          c.strokeStyle = "#c6b991";
          c.lineWidth = 4;
          c.strokeRect(-15, -16, 29, 26);
          c.beginPath();
          c.moveTo(-14, -15);
          c.lineTo(13, 10);
          c.stroke();
          box(-23, -4, 44, 7, "#45595c");
          box(-4, -23, 7, 45, "#45595c");
        } else if (kind === "tent" || kind === "hut") {
          box(-28, -17, 57, 44, "#384e4b");
          box(-26, -25, 52, 44, kind === "tent" ? "#7e8161" : "#a0afb0");
          c.fillStyle = kind === "tent" ? "#a2a179" : "#c5d1cd";
          c.beginPath();
          c.moveTo(-30, -25);
          c.lineTo(0, -38);
          c.lineTo(30, -25);
          c.lineTo(0, -13);
          c.closePath();
          c.fill();
          box(-8, 0, 16, 25, "#253d40");
          box(-24, -10, 12, 8, "#779b9e");
          box(12, -10, 12, 8, "#779b9e");
          c.strokeStyle = "#6a797164";
          c.lineWidth = 2;
          for (let i = 0; i < 4; i++) {
            c.beginPath();
            c.moveTo(-22 + i * 14, -24);
            c.lineTo(-22 + i * 14, 18);
            c.stroke();
          }
          if (snow) box(-29, -28, 58, 6, "#e1e8df");
        } else if (kind === "lamp" || kind === "antenna") {
          box(-10, 13, 20, 12, "#54686a");
          box(-3, -27, 6, 45, "#394c54");
          if (kind === "lamp") {
            box(-3, -30, 25, 5, "#3b4f53");
            box(13, -32, 16, 8, "#c8b991");
            box(16, -30, 10, 4, "#ffe5ae");
            c.fillStyle = "#ffe0a525";
            c.beginPath();
            c.ellipse(24, 10, 21, 15, 0, 0, TAU);
            c.fill();
          } else {
            c.strokeStyle = "#98b5b3";
            c.lineWidth = 3;
            for (let i = 0; i < 3; i++) {
              c.beginPath();
              c.moveTo(-18 + i * 4, -21 + i * 8);
              c.lineTo(18 - i * 4, -21 + i * 8);
              c.stroke();
            }
            box(-2, -37, 4, 12, "#b69678");
          }
        } else if (kind === "pipe") {
          for (let i = 0; i < 3; i++) {
            box(-26, -22 + i * 15, 52, 12, "#525e5e");
            box(-22, -21 + i * 15, 44, 4, "#99a29a");
            c.fillStyle = "#263d40";
            c.beginPath();
            c.ellipse(26, -16 + i * 15, 5, 6, 0, 0, TAU);
            c.fill();
          }
        } else if (kind === "pump") {
          box(-26, -20, 52, 43, "#4e625d");
          box(-21, -24, 42, 37, "#a58a59");
          box(-15, -18, 26, 15, "#364e53");
          box(13, -16, 5, 8, "#b5c4b0");
          box(-26, 17, 52, 7, "#34494e");
          c.strokeStyle = "#d4b96f";
          c.lineWidth = 3;
          c.beginPath();
          c.moveTo(-14, 4);
          c.lineTo(14, 4);
          c.stroke();
        } else if (kind === "barrier") {
          box(-31, 1, 62, 14, "#43534c");
          box(-28, -8, 56, 19, quarry ? "#b0a275" : "#7b8b77");
          c.strokeStyle = "#d9c999";
          c.lineWidth = 5;
          for (let i = 0; i < 4; i++) {
            c.beginPath();
            c.moveTo(-24 + i * 15, -7);
            c.lineTo(-15 + i * 15, 9);
            c.stroke();
          }
          box(-24, 13, 8, 8, "#344844");
          box(17, 13, 8, 8, "#344844");
        } else {
          box(-3, -4, 6, 30, "#534f40");
          box(-21, -24, 42, 24, "#6b7e6b");
          c.fillStyle = "#e2d6a0";
          c.beginPath();
          c.moveTo(-11, -13);
          c.lineTo(7, -13);
          c.lineTo(3, -18);
          c.lineTo(14, -12);
          c.lineTo(3, -6);
          c.lineTo(7, -11);
          c.lineTo(-11, -11);
          c.fill();
        }
        scenerySprites.set(key, canvas);
        return canvas;
      }
      function decor(game, visible = () => true) {
        const m = game.arena;
        let cliffs = cliffLayers.get(m);
        if (!cliffs) {
          cliffs = document.createElement("canvas");
          cliffs.width = m.w;
          cliffs.height = m.h;
          const c = cliffs.getContext("2d"),
            plan = root.GridDefense.highGroundPlan(m);
          for (const key of plan) {
            const [x, y] = key.split(",").map(Number),
              px = x * C,
              py = y * C;
            c.fillStyle =
              m.theme === "fungal"
                ? "#3f4e5b"
                : m.theme === "ruins"
                  ? "#575e55"
                  : m.theme === "snow"
                    ? "#718b8b"
                    : "#555e57";
            c.fillRect(px, py + 8, C, C - 8);
            c.fillStyle =
              m.theme === "fungal"
                ? "#697382"
                : m.theme === "ruins"
                  ? "#92927a"
                  : m.theme === "quarry"
                    ? "#999b87"
                    : m.theme === "snow"
                      ? "#abc3bb"
                      : "#7e947c";
            c.fillRect(px, py, C, C - 9);
            c.fillStyle = "#d2d7b968";
            if (!plan.has(x - 1 + "," + y)) c.fillRect(px + 1, py, 2, C - 9);
            if (!plan.has(x + "," + (y - 1))) c.fillRect(px, py, C, 2);
            if (!plan.has(x + "," + (y + 1))) {
              c.fillStyle = "#364d47";
              c.fillRect(px, py + C - 9, C, 9);
              c.fillStyle = "#a0aa8b";
              c.fillRect(px, py + C - 10, C, 2);
            }
          }
          cliffLayers.set(m, cliffs);
        }
        g.drawImage(cliffs, 0, 0);
        let items = decorations.get(m);
        if (!items) {
          items = sceneryPlan(m);
          decorations.set(m, items);
        }
        const occupied = new Set(
          [...game.towers, ...game.players].map((t) => t.c + "," + t.r),
        );
        for (const item of items) {
          if (occupied.has(item.c + "," + item.r)) continue;
          const size = C * 1.8 * item.size;
          if (!visible({ x: (item.c + 0.5) * C, y: (item.r + 0.5) * C }, size))
            continue;
          g.drawImage(
            scenicSprite(item.kind, m.theme, item.variant),
            (item.c + 0.5) * C - size / 2,
            (item.r + 0.5) * C - size / 2,
            size,
            size,
          );
        }
      }
      function atmosphere(game, low) {
        const m = game.arena,
          n = low ? 10 : 26,
          t = game.time;
        g.save();
        for (let i = 0; i < n; i++) {
          const x =
              (((i * 173.7 +
                ((m.seed || 0) % m.w) +
                t * (m.theme === "snow" ? 13 : 5)) %
                m.w) +
                m.w) %
              m.w,
            y = (i * 291.3 + t * (m.theme === "snow" ? 17 : 2)) % m.h;
          g.globalAlpha = 0.12 + Math.sin(i + t) * 0.06;
          g.fillStyle =
            m.theme === "snow"
              ? "#f7fbef"
              : m.theme === "quarry"
                ? "#e7d3ad"
                : "#e6e5a6";
          g.beginPath();
          g.ellipse(
            x,
            y,
            m.theme === "snow" ? 2 : 1.5,
            m.theme === "snow" ? 3 : 1.5,
            0.5,
            0,
            TAU,
          );
          g.fill();
        }
        for (const [i, area] of m.water.entries()) {
          g.globalAlpha = 0.16;
          g.strokeStyle = "#e0eddd";
          g.lineWidth = 1;
          for (let j = 0; j < 3; j++) {
            const x =
                (area.c +
                  0.25 +
                  ((t * 0.08 + j * 0.3 + i) % Math.max(0.5, area.w - 0.5))) *
                C,
              y = (area.r + 0.5 + j * 0.7) * C;
            if (y < (area.r + area.h - 0.1) * C) {
              g.beginPath();
              g.ellipse(x, y, 10 + j * 4, 2, 0, 0.1, Math.PI);
              g.stroke();
            }
          }
        }
        g.restore();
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
        g.fillStyle = "#243d43";
        round(g, -41, -28, 82, 58, 6);
        g.fill();
        g.strokeStyle = "#87a2a077";
        g.lineWidth = 2;
        g.stroke();
        for (const side of [-1, 1]) {
          g.fillStyle = "#405e62";
          round(g, -36, side * 28 - 7, 72, 14, 3);
          g.fill();
          g.fillStyle = "#b7b68d";
          for (let j = 0; j < 4; j++)
            g.fillRect(-26 + j * 17, side * 28 - 2, 7, 4);
          g.fillStyle = "#8bc5c0";
          g.fillRect(side * 35 - 2, -18, 4, 8);
        }
        sprite(g, "tdBase", 0, 0, 66, 47);
        sprite(g, "tdMortar", 0, -5, 32);
        if (game.baseUpgrades?.armor) {
          g.strokeStyle = "#d5d1af";
          g.lineWidth = 4;
          for (const side of [-1, 1]) {
            g.beginPath();
            g.moveTo(side * 44, -22);
            g.lineTo(side * 44, 22);
            g.stroke();
            for (const y of [-18, 0, 18]) {
              g.fillStyle = "#526a67";
              g.fillRect(side * 43 - 5, y - 4, 10, 8);
            }
          }
          g.strokeStyle = "#c4d2a8";
          g.lineWidth = 2;
          g.strokeRect(-36, -24, 72, 48);
        }
        if (game.baseUpgrades?.saw) {
          const angle =
            m.paths[0].cells.length > 1
              ? root.GridDefense.position(m, 0, m.paths[0].total).angle +
                Math.PI
              : Math.PI;
          g.save();
          g.rotate(angle);
          g.fillStyle = "#324e56";
          g.fillRect(-4, -15, 36, 30);
          for (const side of [-1, 1]) {
            g.fillStyle = "#b9c6b6";
            g.fillRect(0, side * 12 - 2, 32, 4);
          }
          g.fillStyle = "#d9e1c5";
          g.beginPath();
          g.arc(18, 0, 11, 0, TAU);
          g.fill();
          g.fillStyle = "#4d6970";
          g.beginPath();
          g.arc(18, 0, 5, 0, TAU);
          g.fill();
          g.restore();
        }
        g.fillStyle = "#ecf6d4";
        g.font = "bold 8px system-ui";
        g.textAlign = "center";
        g.fillText("BASE", 0, -44);
        g.restore();
        for (let i = 0; i < m.paths.length; i++) {
          const p = m.paths[i].cells[0],
            next = m.paths[i].cells[1];
          g.save();
          g.translate((p.c + 0.5) * C, (p.r + 0.5) * C);
          g.rotate(Math.atan2(next.r - p.r, next.c - p.c));
          for (const side of [-1, 1]) {
            g.fillStyle = "#30494b";
            round(g, -18, side * 24 - 6, 35, 12, 3);
            g.fill();
            g.fillStyle = "#8c9a89";
            g.fillRect(-13, side * 24 - 3, 22, 5);
            g.fillStyle = "#e3ad76";
            g.fillRect(11, side * 24 - 3, 4, 5);
          }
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
        if (t.drillJourney && game.time < t.drillJourney.arriveAt) {
          const j = t.drillJourney,
            f = clamp((game.time - j.start) / (j.arriveAt - j.start), 0, 1);
          g.save();
          g.translate(t.x, t.y);
          g.fillStyle = "#273f3c66";
          g.beginPath();
          g.ellipse(0, 3, 24, 14, 0, 0, TAU);
          g.fill();
          g.fillStyle = "#8d7756";
          g.beginPath();
          g.ellipse(0, 0, 18, 11, 0, 0, TAU);
          g.fill();
          for (let i = 0; i < 5; i++) {
            const a = (i * TAU) / 5 + game.time * 4;
            g.fillStyle = i % 2 ? "#b49c72" : "#4d5143";
            g.fillRect(Math.cos(a) * 18 - 2, Math.sin(a) * 12 - 2, 5, 4);
          }
          g.strokeStyle = "#dfbc79";
          g.lineWidth = 2;
          g.beginPath();
          g.arc(0, 0, 23, -Math.PI / 2, -Math.PI / 2 + TAU * f);
          g.stroke();
          g.restore();
          return;
        }
        if (t.kind === "mirror") {
          g.save();
          const disrupted =
            t.stunUntil > game.time || t.disabledUntil > game.time;
          if (t.mimic) g.filter = "grayscale(1) brightness(1.6)";
          else if (disrupted) g.filter = "grayscale(1) brightness(.65)";
          icon(g, t.x, t.y, t.kind, 43, t.level, t.angle, game.time, 0, t);
          g.restore();
          if (disrupted) {
            g.save();
            g.strokeStyle = "#efb57b";
            g.lineWidth = 2;
            g.setLineDash([4, 3]);
            g.beginPath();
            g.arc(t.x, t.y, 29, 0, TAU);
            g.stroke();
            g.setLineDash([]);
            g.fillStyle = "#efb57b";
            g.font = "bold 13px sans-serif";
            g.textAlign = "center";
            g.fillText("!", t.x, t.y - 33);
            g.restore();
          }
          return;
        }
        // Cache detailed tower bodies independently of the 60 Hz simulation,
        // projectiles and screen movement. Angles invalidate immediately.
        const d = DEF[t.kind],
          animated =
            t.mimic ||
            t.kind === "ember-kiln" ||
            t.kind === "tesla" ||
            (t.kind === "scout" && t.barrelAngles?.length > 1) ||
            t.kind === "magician" ||
            (t.kind === "mirror" &&
              (t.mirrorBeam || t.mirrorLitUntil > game.time)) ||
            ["reaper", "driller", "boxer", "hydra"].includes(t.kind) ||
            root.GridNewTowers.ids.includes(t.kind) ||
            root.GridOddworks.ids.includes(t.kind) ||
            root.GridCollection.ids.includes(t.kind) ||
            root.GridWorkshop.ids.includes(t.kind) ||
            root.GridCurios.ids.includes(t.kind) ||
            root.GridOddities.ids.includes(t.kind) ||
            root.GridRelics.ids.includes(t.kind) ||
            d.trait === "clock" ||
            ["summon", "gravity", "hex", "orbit", "ricochet"].includes(
              d.family,
            ),
          frame =
            animated || (t.recoilUntil > game.time && t.kind !== "flame")
              ? Math.floor(game.time * 24)
              : 0,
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
          const extent = t.mimic
            ? 128
            : root.GridNewTowers.ids.includes(t.kind) ||
                root.GridOddworks.ids.includes(t.kind) ||
                root.GridCollection.ids.includes(t.kind) ||
                root.GridRelics.ids.includes(t.kind) ||
                root.GridWorkshop.ids.includes(t.kind)
              ? 160
              : [
                    "cannon",
                    "reaper",
                    "boxer",
                    "hydra",
                    ...root.GridWorkshop.ids,
                    ...root.GridCurios.ids,
                  ].includes(t.kind)
                ? 128
                : 80;
          canvas.width = extent;
          canvas.height = extent;
          cached = { canvas, key: null };
          towerFrames.set(t, cached);
        }
        if (cached.key !== key) {
          const c = cached.canvas.getContext("2d");
          const half = cached.canvas.width / 2;
          c.clearRect(0, 0, cached.canvas.width, cached.canvas.height);
          icon(
            c,
            half,
            half,
            t.kind,
            43,
            t.level,
            t.angle,
            game.time,
            clamp(((t.recoilUntil || 0) - game.time) / 0.2, 0, 1),
            t.kind === "hydra"
              ? { ...t, hydraWorld: true }
              : { ...t, curioWorld: true, boxerWorld: true },
          );
          cached.key = key;
        }
        g.save();
        if (t.mimic) g.filter = "grayscale(1) brightness(1.6)";
        g.drawImage(
          cached.canvas,
          t.x - cached.canvas.width / 2,
          t.y - cached.canvas.height / 2,
        );
        g.restore();
        const assembly = game.time - (t.upgradeAt ?? -10);
        if (assembly >= 0 && assembly < 0.65) {
          g.save();
          g.globalAlpha = (1 - assembly / 0.65) * 0.65;
          g.strokeStyle = DEF[t.kind].color;
          g.lineWidth = 2;
          const r = 26 + assembly * 16;
          for (const side of [-1, 1]) {
            g.beginPath();
            g.moveTo(t.x + side * r, t.y - 16);
            g.lineTo(t.x + side * r, t.y + 16);
            g.stroke();
          }
          g.restore();
        }
        if (t.kind === "mortar" && t.recoilUntil > game.time) {
          const f = 1 - clamp((t.recoilUntil - game.time) / 0.2, 0, 1);
          g.save();
          g.translate(
            t.x + Math.cos(t.angle) * 30,
            t.y + Math.sin(t.angle) * 30,
          );
          g.globalAlpha = (1 - f) * 0.5;
          g.fillStyle = "#c9cbb0";
          for (const side of [-1, 1]) {
            g.beginPath();
            g.arc(side * f * 10, -f * 10, 3 + f * 7, 0, TAU);
            g.fill();
          }
          g.restore();
        }
        if (
          !["mortar", "flame", "drone", "warden"].includes(t.kind) &&
          t.recoilUntil > game.time
        ) {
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
      function enemy(e, game, alpha, low = false) {
        if (e.electroUntil > game.time) return;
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
        g.translate(x, y + (e.air ? -7 : 0));
        if (e.pressLiftUntil > t)
          g.translate(
            0,
            -Math.sin(
              clamp(
                (t - e.pressLiftAt) / (e.pressLiftUntil - e.pressLiftAt),
                0,
                1,
              ) * Math.PI,
            ) * 35,
          );
        if (e.hidden)
          g.globalAlpha *= e.air ? 0.58 : 0.55 + Math.sin(t * 2) * 0.08;
        g.fillStyle = "#153b3459";
        g.beginPath();
        g.ellipse(2, e.air ? 13 : 5, r + 4, r * 0.62, 0, 0, TAU);
        g.fill();
        if (e.mirrorSlowUntil > t) {
          g.save();
          g.translate(0, -r - 19);
          g.strokeStyle = "#a8edff";
          g.lineWidth = 2;
          g.beginPath();
          g.ellipse(0, 0, 10, 4, 0, 0, TAU);
          g.stroke();
          g.strokeStyle = "#f0fcff";
          g.lineWidth = 1;
          g.beginPath();
          g.arc(0, 0, 11, t * 3, t * 3 + 1.5);
          g.stroke();
          for (let i = 0; i < 3; i++) {
            const a = t * 3 + (i * TAU) / 3;
            g.fillStyle = "#e4faff";
            g.beginPath();
            g.arc(Math.cos(a) * 10, Math.sin(a) * 4, 1.8, 0, TAU);
            g.fill();
          }
          g.restore();
        }
        if (e.bubbleUntil > t)
          g.translate(0, -root.GridCurios.bubbleLift(e, t));
        if (e.hydraHeldUntil > t) {
          const hydra = game.towers.find((h) => h.id === e.hydraSourceId),
            grab = hydra?.hydraFeed?.grabs.find(
              (g) => g.id === e.id && !g.done,
            );
          if (grab && !grab.heavy) {
            const pose = root.GridHydra.enemyPose(hydra, grab, t);
            g.translate(pose.x - x, pose.y - y);
            g.rotate(pose.angle);
            g.scale(pose.scale, pose.scale);
          }
        }
        if (e.flattenUntil > t) g.scale(1.2, 0.28);
        if (e.krakenGrabUntil > t) {
          const f = clamp(
              (t - e.krakenGrabAt) / (e.krakenGrabUntil - e.krakenGrabAt),
              0,
              1,
            ),
            heavy = e.kind === "boss" || e.miniboss,
            up = heavy ? 12 : 44;
          g.translate(
            f > 0.3 ? Math.sin(t * 38) * (heavy ? 1 : 3) : 0,
            -Math.sin((Math.min(1, f / 0.3) * Math.PI) / 2) * up,
          );
          g.rotate(Math.sin(t * 30) * (heavy ? 0.01 : 0.07));
        }
        if (e.chasmPullUntil > t) {
          const f = clamp(
              (t - e.chasmGrabAt) / (e.chasmPullUntil - e.chasmGrabAt),
              0,
              1,
            ),
            heavy = e.kind === "boss" || e.miniboss,
            up = heavy ? 7 : 23;
          const lift =
            f < 0.25
              ? (-up * f) / 0.25
              : f < 0.7
                ? -up
                : -up + ((f - 0.7) / 0.3) * (heavy ? up : up + 22);
          g.translate(Math.sin(f * 65) * (f < 0.7 ? 2 : 1), lift);
          g.rotate(Math.sin(f * 55) * 0.055);
          const shrink = heavy
            ? 1
            : f < 0.76
              ? 1
              : Math.max(0.06, 1 - ((f - 0.76) / 0.24) * 0.94);
          g.scale(shrink, shrink);
        }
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
          root.GridEnemyArt.body(
            g,
            e.naturalAir ? { ...e, air: true } : e,
            d,
            heading,
            aim,
            t,
            low,
          );
        }
        if (e.kind === "boss") root.GridEnemyArt.bossDetail(g, e, heading, t);
        root.GridReworkArt.dressing(g, e, heading, t, low);
        if (e.rallyUntil > t) {
          g.strokeStyle = "#e7d19c";
          g.lineWidth = 1.5;
          for (const x of [-6, 5]) {
            g.beginPath();
            g.moveTo(x - 3, -r - 7);
            g.lineTo(x, -r - 12);
            g.lineTo(x + 3, -r - 7);
            g.stroke();
          }
        }
        if (e.paintVulnerableUntil > t) {
          const color = ["#e59386", "#8ebeda", "#e3d28b"][
            e.paintVulnerableColor || 0
          ];
          g.strokeStyle = color;
          g.lineWidth = 2;
          g.beginPath();
          g.ellipse(0, 1, r + 5, r + 2, 0, 0, TAU);
          g.stroke();
          for (let i = 0; i < 5; i++) {
            const a = (i * TAU) / 5 + t * 0.6;
            g.fillStyle = color;
            g.beginPath();
            g.arc(Math.cos(a) * (r + 4), Math.sin(a) * (r + 3), 3, 0, TAU);
            g.fill();
          }
        }

        if (e.guardUntil > t) {
          g.save();
          g.strokeStyle = "#a1ccd988";
          g.lineWidth = 1.5;
          g.beginPath();
          g.arc(0, 0, r + 7, 0.2, Math.PI * 1.4);
          g.stroke();
          g.restore();
        }
        g.save();
        g.rotate(heading);
        if (e.hidden) {
          g.strokeStyle = "#baa5f0";
          g.lineWidth = 1.5;
          g.setLineDash([4, 5]);
          g.beginPath();
          g.ellipse(0, 0, r + 6, r + 3, 0, 0, TAU);
          g.stroke();
          g.setLineDash([]);
          g.fillStyle = "#efe3ff";
          g.fillRect(7, -6, 5, 2);
          g.fillRect(7, 4, 5, 2);
        }
        g.restore();
        if (e.timeRewindUntil > t) {
          g.save();
          g.globalCompositeOperation = "saturation";
          g.fillStyle = "#999999";
          g.beginPath();
          g.arc(0, 0, r + 13, 0, TAU);
          g.fill();
          g.restore();
          g.strokeStyle = "#d1d5d5a0";
          g.lineWidth = 2;
          g.save();
          g.rotate(heading);
          for (let i = 0; i < 2; i++) {
            g.beginPath();
            g.moveTo(-26 - i * 8, -6);
            g.lineTo(-31 - i * 8, 0);
            g.lineTo(-26 - i * 8, 6);
            g.stroke();
          }
          g.restore();
        }
        root.GridHardware.magicStatus(g, e, t, low);
        if (e.miniboss) {
          g.save();
          g.rotate(heading);
          g.strokeStyle = "#e9c584";
          g.lineWidth = 2;
          for (let i = 0; i < 2; i++) {
            g.beginPath();
            g.moveTo(-12 + i * 7, -23);
            g.lineTo(-6 + i * 7, -18);
            g.lineTo(-12 + i * 7, -13);
            g.stroke();
          }
          g.restore();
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
        root.GridHardware.iceCube(g, e, t, r);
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
        if (e.paperCutUntil > t) {
          g.strokeStyle = "#f58787";
          g.lineWidth = 1.4;
          for (let i = 0; i < 3; i++) {
            const yy = -12 + i * 8;
            g.beginPath();
            g.moveTo(-9, yy + 4);
            g.lineTo(8, yy - 4);
            g.stroke();
          }
          g.fillStyle = "#bb3f58";
          g.beginPath();
          g.ellipse(7, -5 + ((t * 18) % 14), 2, 3.2, 0, 0, TAU);
          g.fill();
        }
        if (e.hitAt > t - 0.07) {
          g.fillStyle = "#fff4d733";
          g.beginPath();
          g.arc(0, 0, r, 0, TAU);
          g.fill();
        }
        if (e.rangerMarkUntil > t) {
          const age = Math.max(0, t - (e.rangerMarkedAt ?? t)),
            pop = 1 + 0.55 * Math.exp(-age * 8) * Math.cos(age * 18),
            size = 18 * pop * (1 + Math.sin(t * 5) * 0.05);
          g.save();
          g.globalAlpha = 1;
          g.lineCap = "round";
          g.shadowColor = "#ff3535";
          g.shadowBlur = 8;
          g.beginPath();
          g.moveTo(-size, -size);
          g.lineTo(size, size);
          g.moveTo(-size, size);
          g.lineTo(size, -size);
          g.strokeStyle = "#531a2c";
          g.lineWidth = 8;
          g.stroke();
          g.strokeStyle = "#ff3b4f";
          g.lineWidth = 4;
          g.stroke();
          g.shadowBlur = 0;
          g.strokeStyle = "#ffb2a4";
          g.lineWidth = 1;
          g.stroke();
          if (age < 0.55) {
            g.globalAlpha = (1 - age / 0.55) * 0.7;
            g.strokeStyle = "#ff6a72";
            g.lineWidth = 2;
            g.beginPath();
            g.arc(0, 0, 24 + age * 48, 0, TAU);
            g.stroke();
          }
          g.restore();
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
      function groundChanges(game) {
        for (const p of game.drilledGround || []) {
          if (p.until <= game.time) continue;
          const f = clamp((game.time - p.start) / (p.until - p.start), 0, 1),
            x = (p.c + 0.5) * C,
            y = (p.r + 0.5) * C;
          g.save();
          g.translate(x, y);
          g.globalAlpha = 1 - f * 0.6;
          g.fillStyle = "#a1875f";
          g.beginPath();
          g.ellipse(0, 1, 23, 17, 0, 0, TAU);
          g.fill();
          g.fillStyle = "#3c4033";
          g.beginPath();
          g.ellipse(0, 0, 17 * (1 - f * 0.5), 11 * (1 - f * 0.5), 0, 0, TAU);
          g.fill();
          for (let i = 0; i < 7; i++) {
            const a = (i * TAU) / 7;
            g.fillStyle = i % 2 ? "#665c44" : "#b59a6d";
            g.fillRect(Math.cos(a) * 19 - 2, Math.sin(a) * 13 - 2, 4, 3);
          }
          g.strokeStyle = "#e5bf79aa";
          g.lineWidth = 1.5;
          g.beginPath();
          g.arc(0, 0, 22, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - f));
          g.stroke();
          g.font = "bold 9px system-ui";
          g.textAlign = "center";
          g.textBaseline = "middle";
          g.fillStyle = "#f6e7c3";
          g.fillText(Math.ceil(p.until - game.time) + "s", 0, 0);
          g.restore();
        }
      }
      function melee(game, low = false) {
        for (const t of game.towers) {
          if (t.kind === "reaper") {
            const age = game.time - (t.swingStartAt ?? -10);
            if (age >= 0 && age < 0.42) {
              const f = age / 0.42,
                r = game.stats(t).range * 0.85;
              g.save();
              g.translate(t.x, t.y);
              g.rotate(t.angle - 1.2 + f * 2.2);
              g.globalAlpha = Math.sin(f * Math.PI) * 0.65;
              g.strokeStyle = "#d2737f";
              g.lineWidth = 5;
              g.beginPath();
              g.arc(0, 0, r, -0.7, 0.55);
              g.stroke();
              g.strokeStyle = "#f2f3d6";
              g.lineWidth = 1.5;
              g.beginPath();
              g.arc(0, 0, r + 3, -0.6, 0.5);
              g.stroke();
              if (!low) {
                g.strokeStyle = "#a1334d33";
                g.lineWidth = 9;
                g.beginPath();
                g.arc(0, 0, r - 8, -0.9, 0.25);
                g.stroke();
              }
              g.restore();
            }
            if (game.time - (t.lastSoulAt ?? -10) < 0.65) {
              const f = (game.time - t.lastSoulAt) / 0.65;
              g.save();
              g.fillStyle = "#b8e9c5";
              g.globalAlpha = 1 - f;
              g.beginPath();
              g.arc(t.x, t.y - 12 - f * 25, 3 + f * 2, 0, TAU);
              g.fill();
              g.restore();
            }
          } else if (
            t.kind === "driller" &&
            !t.drillJourney &&
            t.stunUntil <= game.time &&
            t.drillingUntil > game.time
          ) {
            const e = game.enemies.find(
                (e) => e.id === t.drillTarget && !e.dead,
              ),
              x = e?.x ?? t.drillX,
              y = e?.y ?? t.drillY;
            if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
            const angle = Math.atan2(y - t.y, x - t.x),
              length = Math.hypot(x - t.x, y - t.y);
            g.save();
            g.translate(t.x, t.y);
            g.rotate(angle);
            g.lineCap = "round";
            g.strokeStyle = "#344a4d";
            g.lineWidth = 9;
            g.beginPath();
            g.moveTo(20, 0);
            g.lineTo(length - 8, 0);
            g.stroke();
            g.strokeStyle = "#b2c3b7";
            g.lineWidth = 4;
            g.stroke();
            g.strokeStyle = "#4f7472";
            g.lineWidth = 2;
            for (let x = 22; x < length - 5; x += 7) {
              const wobble = Math.sin(game.time * 45 + x) * 4;
              g.beginPath();
              g.moveTo(x, -4);
              g.lineTo(x + 4, wobble);
              g.lineTo(x + 7, 4);
              g.stroke();
            }
            g.strokeStyle = "#eac17d";
            g.lineWidth = 1.5;
            for (let i = 0; i < (low ? 2 : 5); i++) {
              const a = game.time * 25 + i * 2;
              g.beginPath();
              g.moveTo(length, 0);
              g.lineTo(length + Math.cos(a) * 10, Math.sin(a) * 10);
              g.stroke();
            }
            g.restore();
          }
        }
      }
      function reaping(game, low = false) {
        root.GridSpecialArt.reaping(g, game, low);
      }
      function voidGround(game) {
        for (const c of game.chasms || []) {
          const open =
            clamp((game.time - c.openAt) / 0.55, 0, 1) *
            clamp((c.until - game.time) / 0.8, 0, 1);
          if (open <= 0) continue;
          const path = game.arena.paths[c.lane],
            from = Math.max(0, c.progress - c.half),
            to = Math.min(path.total, c.progress + c.half);
          g.save();
          g.lineCap = "round";
          g.lineJoin = "round";
          for (const [width, color] of [
            [43, "#263d3b70"],
            [33, "#263f43"],
            [24, "#071620"],
          ]) {
            g.strokeStyle = color;
            g.lineWidth = width * open;
            g.beginPath();
            let first = true;
            for (let d = from; d <= to; d += 9) {
              const p = root.GridDefense.position(game.arena, c.lane, d),
                j = Math.sin(d * 0.24 + c.id) * 2;
              first ? g.moveTo(p.x + j, p.y) : g.lineTo(p.x + j, p.y);
              first = false;
            }
            g.stroke();
          }
          g.strokeStyle = "#953c54";
          g.lineWidth = 1;
          for (let d = from; d < to; d += 23) {
            const p = root.GridDefense.position(game.arena, c.lane, d);
            g.save();
            g.translate(p.x, p.y);
            g.rotate(p.angle);
            g.beginPath();
            g.moveTo(-8, -11 * open);
            g.lineTo(2, -17 * open);
            g.lineTo(6, -21 * open);
            g.stroke();
            g.beginPath();
            g.moveTo(-3, 10 * open);
            g.lineTo(7, 16 * open);
            g.stroke();
            g.restore();
          }
          g.restore();
        }
      }
      function undeadHands(game, low = false) {
        for (const c of game.chasms || [])
          for (const grab of c.grabs.slice(0, low ? 3 : 6)) {
            const f = clamp(
              (game.time - grab.start) / (grab.end - grab.start),
              0,
              1.5,
            );
            root.GridHardware.undeadHands(
              g,
              grab.x,
              grab.y,
              f,
              grab.heavy,
              low,
            );
          }
      }
      function hats(game) {
        for (const t of game.towers) {
          const h = t.magicHat;
          if (!h || h.until < game.time) continue;
          const f = clamp((game.time - h.start) / (h.landAt - h.start), 0, 1),
            x = h.fromX + (h.x - h.fromX) * f,
            y = h.fromY + (h.y - h.fromY) * f - Math.sin(f * Math.PI) * 80;
          g.save();
          g.translate(x, y);
          if (f < 1) g.rotate(f * TAU);
          g.fillStyle = "#1a2034";
          g.beginPath();
          g.ellipse(0, 6, 20, 11, 0, 0, TAU);
          g.fill();
          g.fillStyle = "#39344e";
          round(g, -12, -14, 24, 22, 4);
          g.fill();
          g.fillStyle = "#b48bbd";
          g.fillRect(-12, 1, 24, 4);
          g.fillStyle = "#0b1125";
          g.beginPath();
          g.ellipse(0, -12, 12, 6, 0, 0, TAU);
          g.fill();
          if (f === 1) {
            g.strokeStyle = "#d4b1e9";
            g.globalAlpha = 0.6;
            g.lineWidth = 2;
            g.beginPath();
            g.ellipse(0, -12, 15 + Math.sin(game.time * 12) * 2, 8, 0, 0, TAU);
            g.stroke();
          }
          g.restore();
        }
      }
      function droneOrders(game) {
        for (const o of game.droneOrders) {
          const t = game.towers.find((t) => t.id === o.sourceId),
            x = (o.c + 0.5) * C,
            y = (o.r + 0.5) * C,
            r = C * (t?.level >= 6 ? 4.4 : 3.6);
          g.save();
          g.fillStyle = "#b4d6d014";
          g.strokeStyle = "#d5e6c4";
          g.lineWidth = 2;
          g.beginPath();
          g.arc(x, y, r, 0, TAU);
          g.fill();
          g.setLineDash([8, 7]);
          g.stroke();
          g.setLineDash([]);
          g.strokeRect(x - C / 2, y - C / 2, C, C);
          lineOrder(g, x, y);
          g.restore();
        }
        for (const t of game.towers)
          if (t.kind === "drone")
            for (let i = 0; i < game.droneCount(t); i++) {
              const m = game.droneMissionFor(t, i);
              if (!m || !game.droneOnStation(t, i)) continue;
              g.save();
              g.strokeStyle = "#d0d69a44";
              g.setLineDash([5, 12]);
              g.beginPath();
              g.arc(m.x, m.y, C * (t.level >= 6 ? 4.4 : 3.6), 0, TAU);
              g.stroke();
              g.setLineDash([]);
              g.fillStyle = "#e4dcc2";
              g.font = "10px monospace";
              g.fillText("DRONE " + (i + 1), m.x - 22, m.y - 15);
              g.restore();
            }
      }
      function lineOrder(ctx, x, y) {
        ctx.beginPath();
        ctx.moveTo(x - 10, y);
        ctx.lineTo(x + 10, y);
        ctx.moveTo(x, y - 10);
        ctx.lineTo(x, y + 10);
        ctx.stroke();
      }
      function airstrikeTargets(game) {
        for (const a of game.airstrikes || []) {
          g.save();
          g.translate(a.x, a.y);
          g.strokeStyle = a.owner ? "#8ed9e5" : "#f4d6a1";
          g.lineWidth = 2;
          g.setLineDash([8, 9]);
          g.beginPath();
          g.arc(0, 0, a.radius, 0, TAU);
          g.stroke();
          g.setLineDash([]);
          g.strokeRect(-28, -22, 56, 44);
          g.beginPath();
          g.moveTo(-44, 0);
          g.lineTo(-9, 0);
          g.moveTo(9, 0);
          g.lineTo(44, 0);
          g.moveTo(0, -38);
          g.lineTo(0, -8);
          g.moveTo(0, 8);
          g.lineTo(0, 38);
          g.stroke();
          g.fillStyle = "#f0d3a1";
          g.font = "bold 13px monospace";
          g.textAlign = "center";
          g.fillText(
            "P" +
              (a.owner + 1) +
              " · " +
              Math.max(0, a.impactAt - game.time).toFixed(1) +
              "s",
            0,
            -34,
          );
          g.restore();
        }
      }
      function bearTraps(game) {
        for (const t of game.bearTraps || []) {
          const f = clamp((game.time - t.start) / (t.landAt - t.start), 0, 1),
            x = t.fromX + (t.x - t.fromX) * f,
            y = t.fromY + (t.y - t.fromY) * f - Math.sin(f * Math.PI) * 45;
          g.save();
          g.translate(x, y);
          if (f < 1) g.rotate(f * TAU * 2);
          g.fillStyle = "#354641";
          g.beginPath();
          g.ellipse(0, 2, 15, 10, 0, 0, TAU);
          g.fill();
          g.strokeStyle = "#c5caba";
          g.lineWidth = 2.5;
          const snap =
            t.triggeredAt === undefined
              ? 0
              : clamp((game.time - t.triggeredAt) * 12, 0, 1);
          for (const side of [-1, 1]) {
            g.beginPath();
            g.arc(
              0,
              side * (6 - 5 * snap),
              13,
              -Math.PI + (side < 0 ? Math.PI : 0),
              side < 0 ? TAU : 0,
            );
            g.stroke();
            for (let i = 0; i < 5; i++) {
              g.fillStyle = "#d7d8bd";
              g.beginPath();
              g.moveTo(-9 + i * 4, side * (7 - 5 * snap));
              g.lineTo(-7 + i * 4, side * (2 - 3 * snap));
              g.lineTo(-5 + i * 4, side * (7 - 5 * snap));
              g.fill();
            }
          }
          g.fillStyle = "#788373";
          g.fillRect(-4, -3, 8, 6);
          g.restore();
        }
      }
      function sniperScopes(game) {
        for (const t of game.towers) {
          if (t.kind !== "sniper" || !t.snipeLock) continue;
          const lock = t.snipeLock,
            e = game.enemies.find((e) => e.id === lock.target && !e.dead);
          if (!e) continue;
          const f = clamp(
              (game.time - lock.start) / (lock.fireAt - lock.start),
              0,
              1,
            ),
            r = (e.kind === "boss" ? 48 : 27) * (1.3 - f * 0.3),
            w = r * 1.12,
            h = r * 0.82;
          const color =
            "rgb(" +
            Math.round(204 + f * 44) +
            "," +
            Math.round(225 - f * 178) +
            "," +
            Math.round(204 - f * 150) +
            ")";
          g.save();
          g.translate(e.x, e.y - (e.air ? 8 : 0));
          g.strokeStyle = color;
          g.lineWidth = 2;
          for (const sx of [-1, 1])
            for (const sy of [-1, 1]) {
              g.beginPath();
              g.moveTo(sx * (w - 11), sy * h);
              g.lineTo(sx * w, sy * h);
              g.lineTo(sx * w, sy * (h - 10));
              g.stroke();
            }
          g.globalAlpha = 0.35 + f * 0.4;
          g.lineWidth = 1;
          g.strokeRect(-w, -h, w * 2, h * 2);
          g.globalAlpha = 0.8;
          g.beginPath();
          g.moveTo(-10, 0);
          g.lineTo(-3, 0);
          g.moveTo(3, 0);
          g.lineTo(10, 0);
          g.moveTo(0, -10);
          g.lineTo(0, -3);
          g.moveTo(0, 3);
          g.lineTo(0, 10);
          g.stroke();
          for (const side of [-1, 1])
            for (let i = 0; i < 4; i++) {
              g.beginPath();
              g.moveTo(side * (w + 4), -9 + i * 6);
              g.lineTo(side * (w + 8 + (i === 1 ? 3 : 0)), -9 + i * 6);
              g.stroke();
            }
          g.fillStyle = "#243742";
          g.fillRect(-w, h + 5, w * 2, 3);
          g.fillStyle = color;
          g.fillRect(-w, h + 5, w * 2 * f, 3);
          g.restore();
        }
      }
      function baseSaws(game, alpha = 1, low = false) {
        for (const saw of game.baseSaws || []) {
          const x = saw.px + (saw.x - saw.px) * alpha,
            y = saw.py + (saw.y - saw.py) * alpha;
          g.save();
          g.translate(x, y);
          g.fillStyle = "#102a3644";
          g.beginPath();
          g.ellipse(2, 5, 20, 10, 0, 0, TAU);
          g.fill();
          if (!low) {
            g.strokeStyle = "#d1dfba55";
            g.lineWidth = 3;
            g.beginPath();
            g.moveTo(-Math.cos(saw.angle) * 28, -Math.sin(saw.angle) * 28);
            g.lineTo(0, 0);
            g.stroke();
          }
          g.rotate(game.time * 13);
          g.fillStyle = "#c7d3ca";
          g.strokeStyle = "#e8eddf";
          g.lineWidth = 1;
          g.beginPath();
          for (let i = 0; i < 24; i++) {
            const a = (i * TAU) / 24,
              r = i % 2 ? 12 : 18;
            i ? g.lineTo(Math.cos(a) * r, Math.sin(a) * r) : g.moveTo(r, 0);
          }
          g.closePath();
          g.fill();
          g.stroke();
          g.fillStyle = "#526e73";
          g.beginPath();
          g.arc(0, 0, 8, 0, TAU);
          g.fill();
          g.fillStyle = "#e2d7aa";
          g.beginPath();
          g.arc(0, 0, 3, 0, TAU);
          g.fill();
          for (let i = 0; i < 3; i++) {
            const a = (i * TAU) / 3;
            g.fillStyle = "#a7c8c3";
            g.beginPath();
            g.arc(Math.cos(a) * 5, Math.sin(a) * 5, 1, 0, TAU);
            g.fill();
          }
          g.restore();
        }
      }
      function mirrorBeams(game, low = false) {
        if (game.phase !== "playing") return;
        for (const t of game.towers) {
          if (t.kind !== "mirror") continue;
          const b = t.mirrorBeam,
            points = game.mirrorVisualPath(t, b);
          if (!points) continue;
          const ready = clamp(
            (game.time - b.start) / Math.max(0.01, b.hitAt - b.start),
            0,
            1,
          );
          g.save();
          g.globalAlpha = 0.25 + 0.75 * ready;
          g.lineCap = "round";
          g.lineJoin = "round";
          for (let i = 0; i < points.length - 1; i++) {
            const a = points[i],
              z = points[i + 1],
              hot = i > 0,
              color = hot ? "#e8bc76" : "#a8edff",
              width = hot ? 5 : 3;
            g.beginPath();
            g.moveTo(a.x, a.y);
            g.lineTo(z.x, z.y);
            if (!low) {
              g.strokeStyle = hot ? "#e8bc7618" : "#a7e8ff18";
              g.lineWidth = width * 3.5;
              g.stroke();
            }
            g.strokeStyle = color;
            g.lineWidth = width;
            g.stroke();
            g.strokeStyle = "#fff1d7";
            g.lineWidth = 1.3;
            g.stroke();
            const f = (game.time * 1.8 - i * 0.17) % 1;
            g.fillStyle = "#fff8df";
            g.beginPath();
            g.arc(a.x + (z.x - a.x) * f, a.y + (z.y - a.y) * f, 2.1, 0, TAU);
            g.fill();
            if (i < points.length - 2) {
              g.fillStyle = "#fff0ce";
              g.beginPath();
              g.arc(z.x, z.y, 3.5, 0, TAU);
              g.fill();
            }
          }
          g.restore();
        }
      }
      function streams(game, low = false) {
        if (game.phase !== "playing") return;
        for (const t of game.towers)
          if (t.kind === "flame" && t.streaming && t.stunUntil <= game.time) {
            root.GridHardware.flame(
              g,
              {
                id: Number(String(t.id).replace(/\D/g, "")) || 0,
                x: t.x,
                y: t.y,
                angle: t.angle,
                r: t.streamRange || game.stats(t).range,
              },
              0,
              game.time,
              low,
            );
          }
      }
      function aircraft(game) {
        const frame = Math.floor(game.time * 24) % 8;
        let sprite = aircraftFrames.get(frame);
        if (!sprite) {
          sprite = document.createElement("canvas");
          sprite.width = sprite.height = 48;
          root.GridHardware.quad(
            sprite.getContext("2d"),
            24,
            24,
            frame / 24,
            1,
          );
          aircraftFrames.set(frame, sprite);
        }
        for (const t of game.towers)
          if (t.kind === "drone") {
            const count = t.level >= 6 ? 3 : t.level >= 3 ? 2 : 1;
            for (let i = 0; i < count; i++) {
              const p = game.dronePosition(t, i),
                x = p.x,
                y = p.y;
              g.save();
              g.fillStyle = "#19323c35";
              g.beginPath();
              g.ellipse(x + 6, y + 8, 17, 10, 0, 0, TAU);
              g.fill();
              g.translate(x, y);
              g.rotate(game.time * 0.85 + (i * TAU) / count + Math.PI / 2);
              g.drawImage(sprite, -24, -24);
              g.restore();
            }
          }
      }
      function diskWater(ctx, x, y, r) {
        ctx.fillStyle = "#b3eff1";
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
      }
      function shots(game, low = false) {
        for (const s of game.shots) {
          if (game.time < s.born) continue;
          const f = clamp((game.time - s.born) / (s.at - s.born), 0, 1),
            dx = s.toX - s.fromX,
            dy = s.toY - s.fromY,
            direct = Math.atan2(dy, dx),
            lob = s.kind === "mortar" || s.lob,
            missile = s.trait === "missiles",
            bend = missile ? Math.sin(f * Math.PI) * (s.id % 2 ? 24 : -24) : 0,
            x = s.fromX + dx * f - Math.sin(direct) * bend,
            y =
              s.fromY +
              dy * f +
              (lob ? -Math.sin(f * Math.PI) * 65 : 0) +
              Math.cos(direct) * bend,
            angle = Math.atan2(
              dy +
                (lob ? -Math.PI * 65 * Math.cos(f * Math.PI) : 0) +
                (missile
                  ? Math.cos(direct) *
                    Math.PI *
                    Math.cos(f * Math.PI) *
                    (s.id % 2 ? 24 : -24)
                  : 0),
              dx -
                (missile
                  ? Math.sin(direct) *
                    Math.PI *
                    Math.cos(f * Math.PI) *
                    (s.id % 2 ? 24 : -24)
                  : 0),
            ),
            d = DEF[s.sourceKind || s.kind],
            color = s.color || d?.color || "#ead5a3",
            level = s.level || 1;
          g.save();
          if (lob) {
            g.fillStyle = "#172d3540";
            g.beginPath();
            g.ellipse(
              s.fromX + dx * f,
              s.fromY + dy * f,
              5 + f * 3,
              3,
              0,
              0,
              TAU,
            );
            g.fill();
          }
          g.translate(x, y);
          g.rotate(angle);
          // A short fading ribbon follows each projectile, rather than filling the road.
          g.lineCap = "round";
          for (let i = 3; i >= 0; i--) {
            g.strokeStyle = color + ["b0", "70", "40", "18"][i];
            g.lineWidth = Math.max(1, (s.piercingBolt ? 3 : 2.5) - i * 0.4);
            g.beginPath();
            g.moveTo(-9 - i * 8, 0);
            g.lineTo(-i * 8, 0);
            g.stroke();
          }
          if (s.suit) {
            g.rotate(game.time * 7 + s.id * 0.3);
            g.fillStyle = "#f0ead9";
            round(g, -6, -9, 12, 18, 2);
            g.fill();
            g.strokeStyle = "#263740";
            g.lineWidth = 1;
            g.stroke();
            g.fillStyle = color;
            g.font = "bold 12px serif";
            g.textAlign = "center";
            g.textBaseline = "middle";
            g.fillText(
              { hearts: "♥", clubs: "♣", diamonds: "♦", spades: "♠" }[
                s.suit
              ],
              0,
              0,
            );
          } else if (s.family === "water") {
            g.fillStyle = "#85dbe788";
            g.beginPath();
            g.ellipse(0, 0, 11, 5, 0, 0, TAU);
            g.fill();
            g.fillStyle = "#d8f9f7";
            g.beginPath();
            g.arc(4, -1, 3, 0, TAU);
            g.fill();
            for (let i = 0; i < 3; i++)
              diskWater(
                g,
                -10 - i * 7,
                Math.sin(game.time * 20 + i) * 3,
                2 - i * 0.3,
              );
          } else if (s.family === "mirror") {
            g.strokeStyle = "#b4efff";
            g.lineWidth = 5;
            g.beginPath();
            g.moveTo(-8, 0);
            g.lineTo(5, 0);
            g.stroke();
            g.strokeStyle = "#f2ffff";
            g.lineWidth = 1.6;
            g.stroke();
            g.fillStyle = "#ffffff";
            g.beginPath();
            g.arc(4, 0, 2, 0, TAU);
            g.fill();
          } else if (s.family === "magic") {
            const pulse = 1 + Math.sin(game.time * 16 + s.id) * 0.12;
            g.fillStyle = color + "30";
            g.beginPath();
            g.ellipse(-3, 0, 17 * pulse, 11 * pulse, 0, 0, TAU);
            g.fill();
            g.fillStyle = color;
            g.beginPath();
            g.arc(0, 0, 7 * pulse, 0, TAU);
            g.fill();
            g.fillStyle = "#fff9e7";
            g.beginPath();
            g.arc(2, -2, 3, 0, TAU);
            g.fill();
            if (s.element === "fire") {
              g.fillStyle = "#ffb653";
              g.beginPath();
              g.moveTo(2, -7);
              g.quadraticCurveTo(-25, -12, -32, 0);
              g.quadraticCurveTo(-15, 8, 2, 7);
              g.fill();
            } else if (s.element === "poison")
              for (let i = 0; i < 3; i++) {
                g.fillStyle = "#b4e962";
                g.beginPath();
                g.arc(
                  -12 - i * 6,
                  Math.sin(game.time * 8 + i) * 8,
                  3 - i * 0.5,
                  0,
                  TAU,
                );
                g.fill();
              }
            else if (s.element === "lightning") {
              g.strokeStyle = "#d7faff";
              g.lineWidth = 2;
              g.beginPath();
              for (let i = 0; i < 7; i++) {
                const y =
                  (i % 2 ? 1 : -1) * (5 + Math.sin(game.time * 28 + i) * 4);
                i ? g.lineTo(-i * 5, y) : g.moveTo(3, 0);
              }
              g.stroke();
            } else if (s.element === "frost") {
              g.strokeStyle = "#e5fcff";
              g.lineWidth = 1.5;
              for (let i = 0; i < 6; i++) {
                const a = (i * TAU) / 6;
                g.beginPath();
                g.moveTo(0, 0);
                g.lineTo(Math.cos(a) * 12, Math.sin(a) * 12);
                g.stroke();
              }
            } else {
              g.strokeStyle = "#e5cbff";
              g.lineWidth = 1.5;
              g.beginPath();
              g.ellipse(0, 0, 12, 5, game.time * 4, 0, TAU);
              g.stroke();
            }
          } else if (s.arrow) {
            g.strokeStyle = "#d2e9d788";
            g.lineWidth = 1.5;
            for (const side of [-1, 1]) {
              g.beginPath();
              g.moveTo(-65, side * 7);
              g.quadraticCurveTo(-35, side * 13, -6, side * 3);
              g.stroke();
            }
            g.strokeStyle = "#b5d2bd55";
            g.beginPath();
            g.moveTo(-90, 0);
            g.lineTo(-33, 0);
            g.stroke();
            g.fillStyle = "#9e7d4e";
            g.fillRect(-24, -1.5, 29, 3);
            g.strokeStyle = "#dfdbbd";
            g.lineWidth = 1;
            g.beginPath();
            g.moveTo(-23, -1);
            g.lineTo(2, -1);
            g.stroke();
            g.fillStyle = "#dce6db";
            g.beginPath();
            g.moveTo(13, 0);
            g.lineTo(1, -5);
            g.lineTo(3, 0);
            g.lineTo(1, 5);
            g.fill();
            g.fillStyle = "#bdcfab";
            for (const side of [-1, 1]) {
              g.beginPath();
              g.moveTo(-20, 0);
              g.lineTo(-29, side * 5);
              g.lineTo(-21, side * 4);
              g.fill();
            }
          } else if (s.family === "clock") {
            g.fillStyle = s.clockRewind ? "#e0d7ab" : "#bac7af";
            g.beginPath();
            g.arc(0, 0, s.clockRewind ? 8 : 6, 0, TAU);
            g.fill();
            g.strokeStyle = "#3b5962";
            g.lineWidth = 1;
            g.stroke();
            g.beginPath();
            g.moveTo(0, -4);
            g.lineTo(0, 0);
            g.lineTo(3, 2);
            g.stroke();
          } else if (s.piercingBolt) {
            g.fillStyle = "#786548";
            g.fillRect(-24, -1.5, 28, 3);
            g.fillStyle = "#d4dfce";
            g.beginPath();
            g.moveTo(11, 0);
            g.lineTo(0, -5);
            g.lineTo(2, 0);
            g.lineTo(0, 5);
            g.closePath();
            g.fill();
            g.fillStyle = color;
            for (const side of [-1, 1]) {
              g.beginPath();
              g.moveTo(-20, 0);
              g.lineTo(-29, side * 5);
              g.lineTo(-19, side * 3);
              g.fill();
            }
          } else if (missile) {
            g.fillStyle = "#eca05b";
            g.beginPath();
            g.moveTo(-11, -3);
            g.lineTo(-23 - (Math.sin(game.time * 40 + s.id) + 1) * 4, 0);
            g.lineTo(-11, 3);
            g.fill();
            g.fillStyle = "#e5e5cd";
            round(g, -11, -4, 19, 8, 3);
            g.fill();
            g.fillStyle = "#475b60";
            g.fillRect(-10, -4, 4, 8);
            g.fillStyle = "#c6a679";
            g.beginPath();
            g.moveTo(13, 0);
            g.lineTo(6, -4);
            g.lineTo(6, 4);
            g.fill();
            g.fillStyle = "#728c8e";
            g.beginPath();
            g.moveTo(-8, 0);
            g.lineTo(-13, -7);
            g.lineTo(-3, -3);
            g.moveTo(-8, 0);
            g.lineTo(-13, 7);
            g.lineTo(-3, 3);
            g.fill();
          } else if (s.burnPatch) {
            g.fillStyle = "#ae825c";
            round(g, -7, -6, 14, 12, 4);
            g.fill();
            g.fillStyle = "#e7bf80";
            g.fillRect(2, -5, 4, 10);
            g.fillStyle = "#f3d2a3";
            g.fillRect(-3, -3, 4, 6);
          } else if (s.relay || s.family === "gravity") {
            const gravity = s.family === "gravity";
            g.fillStyle = gravity ? "#1a1d35" : color;
            g.beginPath();
            g.arc(0, 0, gravity ? 6 : 4, 0, TAU);
            g.fill();
            g.strokeStyle = color;
            g.lineWidth = 1.2;
            g.beginPath();
            g.ellipse(0, 0, 9, 4, game.time * 5, 0, TAU);
            g.stroke();
            if (!gravity) {
              g.fillStyle = "#e5f5e7";
              g.fillRect(-1, -2, 3, 3);
            }
          } else if (s.family === "cryo" || s.kind === "freezer") {
            g.fillStyle = "#c9e9e3";
            g.beginPath();
            g.moveTo(11, 0);
            g.lineTo(-4, -5);
            g.lineTo(-1, 0);
            g.lineTo(-4, 5);
            g.closePath();
            g.fill();
            g.strokeStyle = "#599ca7";
            g.lineWidth = 1;
            g.stroke();
          } else if (s.family === "venom") {
            g.fillStyle = color;
            g.beginPath();
            g.moveTo(7, 0);
            g.quadraticCurveTo(-8, -9, -8, 0);
            g.quadraticCurveTo(-8, 9, 7, 0);
            g.fill();
            g.fillStyle = "#eff2c6";
            g.beginPath();
            g.arc(-3, -2, 1.8, 0, TAU);
            g.fill();
          } else if (s.kind === "mortar" || s.vehicleShell === "tank") {
            g.fillStyle = "#4d6259";
            g.beginPath();
            g.ellipse(1, 0, 10, 5, 0, 0, TAU);
            g.fill();
            g.fillStyle = "#c3c59f";
            g.beginPath();
            g.moveTo(11, 0);
            g.lineTo(4, -4);
            g.lineTo(4, 4);
            g.closePath();
            g.fill();
            g.fillStyle = "#263d42";
            g.fillRect(-13, -2, 6, 4);
            g.fillRect(-14, -5, 3, 10);
            g.fillStyle = "#e5d695";
            g.fillRect(-1, -5, 3, 10);
          } else if (lob || s.kind === "cannon") {
            if (s.family === "orbit") {
              g.rotate(game.time * 9);
              g.fillStyle = "#9faaa8";
              g.beginPath();
              for (let i = 0; i < 6; i++) {
                const a = (i * TAU) / 6;
                i ? g.lineTo(Math.cos(a) * 8, Math.sin(a) * 8) : g.moveTo(8, 0);
              }
              g.closePath();
              g.fill();
            } else {
              g.fillStyle = "#3a4c54";
              round(g, -8, -5, 16, 10, 4);
              g.fill();
              g.fillStyle = color;
              g.fillRect(0, -5, 4, 10);
              g.fillStyle = "#b3c1b9";
              g.fillRect(-6, -3, 3, 6);
            }
          } else {
            g.strokeStyle = "#263e4666";
            g.lineWidth = level >= 4 ? 6 : 4;
            g.beginPath();
            g.moveTo(-9, 0);
            g.lineTo(2, 0);
            g.stroke();
            g.strokeStyle = color;
            g.lineWidth = level >= 4 ? 3 : 2;
            g.stroke();
            g.fillStyle = "#f4edce";
            g.beginPath();
            g.ellipse(2, 0, 3, 1.5, 0, 0, TAU);
            g.fill();
          }
          g.restore();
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
          if (f.form === "cinder") {
            root.GridHardware.firebed(g, f, game.time, low);
            continue;
          }
          for (let i = 0; i < 4; i++) {
            const a = (i * TAU) / 4 + game.time * 0.4;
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
      function devices(game, alpha = 1) {
        for (const p of game.devices || []) {
          if (p.enterAt > game.time) continue;
          const x = p.px + (p.x - p.px) * alpha,
            y = p.py + (p.y - p.py) * alpha;
          g.save();
          g.translate(x, y);
          g.fillStyle = "#15303955";
          g.beginPath();
          g.ellipse(3, 6, p.form === "saw" ? 17 : 19, 8, 0, 0, TAU);
          g.fill();
          if (p.form === "saw") {
            g.rotate(game.time * 14);
            g.fillStyle = "#c2c8b4";
            g.strokeStyle = "#364e50";
            g.lineWidth = 1.5;
            g.beginPath();
            for (let i = 0; i < 24; i++) {
              const a = (i * TAU) / 24,
                r = i % 2 ? 13 : 18;
              i
                ? g.lineTo(Math.cos(a) * r, Math.sin(a) * r)
                : g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
            }
            g.closePath();
            g.fill();
            g.stroke();
            g.fillStyle = "#59746d";
            g.beginPath();
            g.arc(0, 0, 8, 0, TAU);
            g.fill();
            g.fillStyle = p.color;
            g.beginPath();
            g.arc(0, 0, 3, 0, TAU);
            g.fill();
          } else if (p.paperCopy) {
            g.save();
            g.filter = "grayscale(1) brightness(1.65)";
            if (p.copyBoss) {
              enemy(
                {
                  ...p,
                  id: "paper-" + p.id,
                  kind: "boss",
                  bossType: p.copyBossType,
                  phase: 1,
                  x: 0,
                  y: 0,
                  px: 0,
                  py: 0,
                  air: false,
                  hidden: false,
                  look: { scale: 0.65, accent: "#dce4d6" },
                  maxShield: 0,
                  shield: 0,
                  armor: 0,
                  dead: false,
                },
                game,
                1,
                true,
              );
            } else
              root.GridEnemyArt.body(
                g,
                {
                  kind: p.copyKind || "crawler",
                  progress: p.progress,
                  look: { scale: 0.75, accent: "#dddcca" },
                },
                ENEMIES[p.copyKind] || ENEMIES.crawler,
                p.angle,
                p.turretAngle ?? p.angle,
                game.time,
                false,
              );
            g.restore();
            g.strokeStyle = "#d8e6cf";
            g.lineWidth = 1;
            g.strokeRect(-13, -17, 26, 34);
          } else if (p.vehicle === "royal-guard") {
            root.GridRelicArt.guard(
              g,
              p.angle,
              game.time,
              p.recoilUntil > game.time,
            );
          } else {
            const type = p.vehicle || "jeep",
              turret = p.turretAngle ?? p.angle,
              recoil = clamp(((p.recoilUntil || 0) - game.time) / 0.2, 0, 1),
              key =
                type +
                ":" +
                p.angle +
                ":" +
                Math.round((turret * 64) / TAU) +
                ":" +
                Math.round(recoil * 4) +
                ":" +
                ([
                  "trooper",
                  "wolf",
                  "boar",
                  "bear",
                  "stag",
                  "fox",
                  "rabbit",
                ].includes(type)
                  ? Math.floor(game.time * 12) % 8
                  : 0);
            let cached = deviceFrames.get(p);
            if (!cached) {
              const canvas = document.createElement("canvas");
              canvas.width = canvas.height = 128;
              cached = { canvas, key: null };
              deviceFrames.set(p, cached);
            }
            if (cached.key !== key) {
              const c = cached.canvas.getContext("2d");
              c.clearRect(0, 0, 128, 128);
              c.save();
              c.translate(64, 64);
              root.GridHardware.vehicle(
                c,
                type,
                p.angle,
                turret,
                game.time,
                recoil,
              );
              c.restore();
              cached.key = key;
            }
            if (type === "rabbit") {
              const appear = clamp((game.time - (p.enterAt || 0)) / 0.7, 0, 1),
                size = 0.2 + 0.8 * (1 - Math.pow(1 - appear, 3));
              g.scale(size, size);
            }
            g.drawImage(cached.canvas, -64, -64);
          }
          g.restore();
          if ((p.form === "patrol" || p.form === "animal") && p.hp < p.maxHp) {
            g.fillStyle = "#1d343e";
            g.fillRect(x - 13, y + 16, 26, 3);
            g.fillStyle = p.color;
            g.fillRect(x - 13, y + 16, (26 * p.hp) / p.maxHp, 3);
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
          const relay =
            p.loadout[p.slot] === "mirror" && game.mirrorReflectUnlocked(p.id);
          icon(
            g,
            x,
            y,
            p.loadout[p.slot],
            38,
            relay ? 3 : 1,
            -Math.PI / 2,
            game.time,
            0,
            relay ? { mirrorPanel: true } : null,
          );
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
        atmosphere,
        base,
        range,
        tower,
        enemy,
        shots,
        streams,
        mirrorBeams,
        specialists: (game, low) => {
          root.GridSpecialArt.draw(g, game, low);
          root.GridHydraArt.draw(g, game, low);
          root.GridCurioArt.draw(g, game, low);
          root.GridOddityArt.draw(g, game, low);
          root.GridNewTowers.draw(g, game, low);
          root.GridReworkArt.draw(g, game, low);
          root.GridCollectionArt.draw(g, game, low);
          root.GridRelicArt.draw(g, game, low);
          root.GridWorkshopArt.draw(g, game, low);
        },
        droneOrders,
        baseSaws,
        sniperScopes,
        bearTraps,
        groundChanges,
        melee,
        reaping,
        voidGround,
        undeadHands,
        hats,
        airstrikeTargets,
        aircraft,
        bossHazards,
        bossProjectiles,
        devices,
        cursor,
        preview,
      };
    },
  };
})(globalThis);
