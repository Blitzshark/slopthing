import { drawFireEffect, drawElementAccent } from "./combat-vfx.js";
const TAU = Math.PI * 2;
export function drawAbility(c, a, f, time, progress = 0) {
  if (drawFireEffect(c, a, f, time, progress)) return;
  if (["fire", "ember", "inferno"].includes(f.kind)) {
    drawFireEffect(
      c,
      a,
      { ...f, kind: f.impact ? "heat-wave" : "heat-ground" },
      time,
      progress,
    );
    return;
  }
  drawElementAccent(c, a, f, time, progress);
  const kind = f.kind,
    color = f.color,
    age = Math.min(
      1,
      Math.max(0, f.impact ? progress : 1 - ((f.at ?? time) - time) / 1.2),
    ),
    r = f.r || 150;
  c.save();
  c.translate(f.x, f.y);
  c.globalCompositeOperation = "lighter";
  if (kind === "meteor" && !f.impact) {
    const p = Math.max(0, Math.min(1, age)),
      x = -100 * (1 - p),
      y = -340 * (1 - p);
    a.line(x - 55, y - 130, x, y, "#ffac69", 14);
    a.ellipse(x, y, 22, 26, "#ffedbf");
  } else if (["inferno", "fire", "meteor", "ember"].includes(kind)) {
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * r * 0.4,
        height = r * (0.6 + Math.sin(time * 6 + i) * 0.12),
        width = r * 0.17;
      c.fillStyle = i % 2 ? "#ffbd6470" : "#e9663260";
      c.beginPath();
      c.moveTo(x - width, r * 0.12);
      c.bezierCurveTo(
        x - width * 2,
        -height * 0.3,
        x + width,
        -height * 0.5,
        x,
        -height,
      );
      c.bezierCurveTo(
        x + width * 2,
        -height * 0.5,
        x + width,
        -height * 0.2,
        x + width,
        r * 0.12,
      );
      c.closePath();
      c.fill();
    }
    c.globalAlpha *= 0.65;
    a.ellipse(0, 0, r * 0.85, r * 0.27, color + "55");
  } else if (["ice-spikes", "frost"].includes(kind)) {
    for (let i = 0; i < 5; i++) {
      const angle = (i * TAU) / 5 + time * 0.15,
        d = r * 0.5,
        x = Math.cos(angle) * d,
        y = Math.sin(angle) * d,
        h = 55 + (i % 3) * 25;
      c.fillStyle = i % 2 ? "#bbebff88" : "#64b1d477";
      c.strokeStyle = "#dbf7ff99";
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(x - 12, y + 12);
      c.quadraticCurveTo(x + 4, y - h * 0.4, x + Math.cos(angle) * 15, y - h);
      c.lineTo(x + 15, y + 9);
      c.closePath();
      c.fill();
      c.stroke();
    }
    c.strokeStyle = color + "66";
    c.beginPath();
    c.ellipse(0, 8, r * 0.8, r * 0.3, 0, 0, TAU);
    c.stroke();
  } else if (["storm-pylon", "thunderstrike", "storm"].includes(kind)) {
    for (let n = 0; n < 3; n++) {
      c.strokeStyle = n ? "#f3f4e7" : color;
      c.lineWidth = n ? 2 : 7;
      c.beginPath();
      for (let i = 0; i < 8; i++) {
        const x = Math.sin(i * 10.3 + n + Math.floor(time * 14)) * r * 0.21,
          y = -260 + i * 37;
        i ? c.lineTo(x, y) : c.moveTo(x, y);
      }
      c.stroke();
    }
    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2 + time * 2;
      c.strokeStyle = color + "88";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(
        Math.cos(angle) * r * 0.5,
        -40,
        Math.cos(angle) * r * 0.8,
        Math.sin(angle) * r * 0.45,
      );
      c.stroke();
    }
    a.ellipse(0, 0, 22, 12, "#f3e8ffbb");
  } else if (kind === "void" || kind === "eclipse") {
    c.globalCompositeOperation = "source-over";
    const g = c.createRadialGradient(0, 0, 4, 0, 0, r * 0.8);
    g.addColorStop(0, "#050310f0");
    g.addColorStop(0.4, "#2d123ac0");
    g.addColorStop(1, "#a758b600");
    c.fillStyle = g;
    c.fillRect(-r, -r, r * 2, r * 2);
    c.globalCompositeOperation = "lighter";
    for (let n = 0; n < 5; n++) {
      c.save();
      c.rotate(time * 2 + (n * TAU) / 5);
      c.strokeStyle = n % 2 ? "#c879ca88" : "#8550a588";
      c.lineWidth = 2 + (n % 2);
      c.beginPath();
      c.moveTo(8, 0);
      c.bezierCurveTo(r * 0.1, r * 0.5, r * 0.8, r * 0.1, r * 0.8, -r * 0.3);
      c.stroke();
      c.restore();
    }
  } else if (kind === "heal") {
    c.strokeStyle = "#9eeacb99";
    c.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      c.save();
      c.rotate((i * Math.PI) / 4 + time * 0.15);
      c.beginPath();
      c.moveTo(0, 0);
      c.bezierCurveTo(-r * 0.3, -r * 0.2, -r * 0.2, -r * 0.6, 0, -r * 0.8);
      c.bezierCurveTo(r * 0.2, -r * 0.6, r * 0.3, -r * 0.2, 0, 0);
      c.stroke();
      c.restore();
    }
    a.line(-14, -25, 14, -25, "#bcf3db", 5);
    a.line(0, -40, 0, -10, "#bcf3db", 5);
  } else if (["shield-wave", "taunt", "riposte"].includes(kind)) {
    c.rotate(f.angle || 0);
    for (let i = 0; i < 3; i++) {
      const radius = 45 + i * 44 + age * 30;
      c.strokeStyle = i === 2 ? color + "44" : color + "aa";
      c.lineWidth = 8 - i * 2;
      c.beginPath();
      c.arc(-r * 0.35, 0, radius, -0.9, 0.9);
      c.stroke();
    }
    if (kind === "shield-wave") {
      c.fillStyle = color + "28";
      c.beginPath();
      c.moveTo(0, -65);
      c.quadraticCurveTo(80, 0, 0, 65);
      c.quadraticCurveTo(-20, 0, 0, -65);
      c.fill();
    }
  } else if (["whirl", "slash"].includes(kind)) {
    for (let i = 0; i < 4; i++) {
      c.save();
      c.rotate((f.angle || 0) + time * 7 + (i * Math.PI) / 2);
      c.strokeStyle = i % 2 ? "#edf5ffaa" : color + "99";
      c.lineWidth = 8 - i;
      c.beginPath();
      c.arc(0, 0, r * (0.4 + i * 0.15), -0.8, 0.7);
      c.stroke();
      c.restore();
    }
  } else if (kind === "arcane" && f.impact) {
    for (let i = 0; i < 12; i++) {
      const angle = (i * TAU) / 12;
      const length = r * (0.2 + age * 0.8);
      a.line(
        Math.cos(angle) * length * 0.2,
        Math.sin(angle) * length * 0.2,
        Math.cos(angle) * length,
        Math.sin(angle) * length,
        color,
        i % 2 ? 2 : 5,
      );
    }
    a.ellipse(0, 0, 30 * (1 - age), 30 * (1 - age), "#f4eaff");
  } else if (kind === "arcane") {
    const t = a.texture(color),
      p = Math.max(0, Math.min(1, age)),
      x = -110 * (1 - p),
      y = -360 * (1 - p);
    a.line(x - 70, y - 160, x, y, color, 12);
    a.ellipse(x, y, 18, 24, "#f4eaff");
    if (t) c.drawImage(t, x - 65, y - 65, 130, 130);
  } else {
    c.strokeStyle = color + "88";
    c.lineWidth = 3;
    c.beginPath();
    c.ellipse(0, 0, r * 0.65, r * 0.4, 0, 0, TAU);
    c.stroke();
  }
  c.restore();
}
export function drawProjectile(c, a, q, x, y, time) {
  const angle = Math.atan2(q.vy, q.vx),
    kind = q.kind,
    color = q.color;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(q.enemy ? 0.65 : 0.55, q.enemy ? 0.65 : 0.55);
  c.globalCompositeOperation = "source-over";
  c.shadowColor = color;
  c.shadowBlur = 0;
  // Layered, finite trails share each projectile's actual travel direction.
  for (let i = 0; i < 3; i++)
    a.line(
      -25 - i * 14,
      Math.sin(time * 5 + i) * 3,
      -9 - i * 12,
      0,
      color + (i ? "33" : "77"),
      Math.max(1, 4 - i),
    );
  if (kind === "arcane-orb") {
    c.globalCompositeOperation = "lighter";
    a.polygon(
      [
        [25, 0],
        [6, -12],
        [-13, -8],
        [-20, 0],
        [-13, 8],
        [6, 12],
      ],
      color + "bb",
      "#cadacb99",
    );
    a.line(-10, 0, 16, 0, "#eff3d9bb", 3);
    for (let i = 0; i < 3; i++) {
      const angle = time * 3 + (i * TAU) / 3;
      a.ellipse(Math.cos(angle) * 16, Math.sin(angle) * 11, 2, 3, "#c7dceaaa");
    }
  } else if (kind === "fire-blade") {
    c.globalCompositeOperation = "lighter";
    a.line(-48, 0, 20, 0, "#d55d3d77", 13);
    a.line(-32, 0, 28, 0, "#ffd08dbb", 5);
    a.polygon(
      [
        [40, 0],
        [-12, -15],
        [-2, 0],
        [-12, 15],
      ],
      "#ffdfa2",
      "#f99255",
    );
    for (let i = 0; i < 5; i++)
      a.line(
        -18 - i * 9,
        Math.sin(time * 9 + i) * 8,
        -28 - i * 9,
        Math.sin(time * 9 + i) * 8,
        "#f7b364aa",
        1.5,
      );
  } else if (kind === "tide") {
    c.strokeStyle = "#a8e6df";
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(-35, 0);
    c.quadraticCurveTo(0, -25, 30, 0);
    c.quadraticCurveTo(0, 25, -35, 0);
    c.stroke();
    a.line(-30, 0, 20, 0, "#3c96aa", 3);
  } else if (kind === "thorn") {
    a.polygon(
      [
        [28, 0],
        [-8, -10],
        [-2, 0],
        [-8, 10],
      ],
      "#c5d89c",
    );
    a.line(-25, 0, 8, 0, "#63894e", 5);
  } else if (kind === "sand") {
    a.polygon(
      [
        [40, 0],
        [-18, -4],
        [-28, 0],
        [-18, 4],
      ],
      "#f1e3b9",
    );
  } else if (kind === "iron") {
    a.polygon(
      [
        [15, -6],
        [21, 5],
        [0, 14],
        [-16, 4],
        [-12, -11],
      ],
      "#beb19a",
      "#514c48",
    );
  } else if (kind === "ice-shard" || kind === "frost") {
    c.fillStyle = "#cfedff";
    c.beginPath();
    c.moveTo(27, 0);
    c.lineTo(-14, -7);
    c.lineTo(-5, 0);
    c.lineTo(-14, 7);
    c.closePath();
    c.fill();
    a.line(-22, 0, 16, 0, color, 2);
  } else if (kind === "static-bolt" || kind === "storm") {
    for (const width of [5, 1.5]) {
      c.strokeStyle = width === 5 ? color : "#fff3ff";
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(-34, 2);
      c.lineTo(-18, -6);
      c.lineTo(-9, 5);
      c.lineTo(5, -5);
      c.lineTo(21, 0);
      c.stroke();
    }
  } else if (kind === "fire" || kind === "ember") {
    c.fillStyle = q.enemy ? color + "bb" : "#f0793a99";
    c.beginPath();
    c.moveTo(25, 0);
    c.bezierCurveTo(5, -14, -15, -8, -46, Math.sin(time * 15) * 9);
    c.quadraticCurveTo(-10, 6, 25, 0);
    c.fill();
    a.ellipse(7, 0, 12, 6, "#ffe9b6");
  } else if (kind === "crescent") {
    c.strokeStyle = "#edf4ff";
    c.lineWidth = 6;
    c.beginPath();
    c.arc(-4, 0, 27, -1.1, 1.1);
    c.stroke();
    c.strokeStyle = color + "66";
    c.lineWidth = 12;
    c.beginPath();
    c.arc(-12, 0, 31, -0.9, 0.9);
    c.stroke();
  } else if (kind === "void" || kind === "eclipse") {
    c.globalCompositeOperation = "source-over";
    a.ellipse(0, 0, 23, 9, "#13071e");
    c.globalCompositeOperation = "lighter";
    c.strokeStyle = color;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(25, 0);
    c.quadraticCurveTo(-6, -15, -28, -4);
    c.moveTo(25, 0);
    c.quadraticCurveTo(-6, 15, -28, 4);
    c.stroke();
  } else {
    a.line(-32, 0, 0, 0, color + "66", 5);
    a.ellipse(0, 0, 10, 10, color);
    a.ellipse(2, -2, 4, 4, "#fff3ff");
    c.strokeStyle = color + "99";
    c.lineWidth = 1;
    c.beginPath();
    c.ellipse(0, 0, 15, 10, time * 3, 0, TAU);
    c.stroke();
  }
  c.restore();
}
export function drawScar(c, a, s, time) {
  const fade = Math.min(1, (s.until - time) / 8),
    r = s.r || 100;
  c.save();
  c.globalAlpha = Math.max(0, fade) * 0.48;
  c.translate(s.x, s.y);
  c.rotate(s.angle || 0);
  if (s.shape === "beam") {
    const length = s.length || 500;
    c.strokeStyle = "#080a1499";
    c.lineWidth = 16;
    c.lineCap = "round";
    c.beginPath();
    for (let i = 0; i <= 18; i++) {
      const x = -length / 2 + (length * i) / 18,
        y = Math.sin(i * 7.3 + s.x) * 9;
      i ? c.lineTo(x, y) : c.moveTo(x, y);
    }
    c.stroke();
    for (let i = -5; i <= 5; i++) {
      const x = (i * length) / 12;
      a.line(x, 0, x + 19, Math.sin(i * 11) * 39, s.color + "55", 1);
    }
  } else {
    const g = c.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
    g.addColorStop(0, "#0a071465");
    g.addColorStop(0.7, "#16101a42");
    g.addColorStop(1, "#20182100");
    c.fillStyle = g;
    c.beginPath();
    for (let i = 0; i <= 16; i++) {
      const angle = (i * Math.PI * 2) / 16,
        radius = r * (0.58 + Math.abs(Math.sin(i * 4.31 + s.x * 0.1)) * 0.22),
        x = Math.cos(angle) * radius,
        y = Math.sin(angle) * radius * 0.6;
      i ? c.lineTo(x, y) : c.moveTo(x, y);
    }
    c.closePath();
    c.fill();
    for (let i = 0; i < 5; i++) {
      const angle = (i * Math.PI * 2) / 9 + 0.18,
        extent = r * (0.4 + Math.abs(Math.sin(i * 7 + s.y)) * 0.5);
      c.strokeStyle = i % 3 ? s.color + "40" : "#0a071488";
      c.lineWidth = i % 3 ? 1 : 3;
      c.beginPath();
      c.moveTo(Math.cos(angle) * r * 0.12, Math.sin(angle) * r * 0.1);
      c.lineTo(
        Math.cos(angle + 0.16) * extent * 0.5,
        Math.sin(angle + 0.16) * extent * 0.32,
      );
      c.lineTo(Math.cos(angle) * extent, Math.sin(angle) * extent * 0.6);
      c.stroke();
    }
  }
  c.restore();
}
export function drawMelee(c, a, s, progress) {
  if (s.kind === "ember") {
    drawFireEffect(
      c,
      a,
      { ...s, kind: "flame-rend", r: s.r || 120 },
      0,
      progress,
    );
    return;
  }
  const kind = s.kind || "swordsman",
    r = s.r || 120,
    angle = (s.angle || 0) + (s.combo === 1 ? 0.12 : s.combo === 2 ? -0.14 : 0);
  c.save();
  c.translate(s.x, s.y);
  c.rotate(angle);
  c.scale(0.85, 0.85);
  c.globalCompositeOperation = "source-over";
  c.globalAlpha = Math.max(0, 1 - progress);
  if (kind === "defender") {
    for (let i = 0; i < 3; i++) {
      c.strokeStyle = i === 0 ? "#d6fff2" : s.color + "88";
      c.lineWidth = 8 - i * 2;
      c.beginPath();
      c.arc(-15, 0, r * (0.5 + i * 0.15) + progress * 18, -0.62, 0.62);
      c.stroke();
    }
    a.line(r * 0.55, -18, r * 0.55, 18, "#ddfff2", 3);
  } else if (kind === "ember") {
    for (let i = 0; i < 5; i++) {
      c.strokeStyle = i % 2 ? "#ffe1a6" : s.color + "99";
      c.lineWidth = 9 - i;
      c.beginPath();
      c.moveTo(r * 0.25, -r * 0.45 + i * 8);
      c.bezierCurveTo(r * 0.8, -r * 0.5, r * 1.1, r * 0.1, r * 0.55, r * 0.55);
      c.stroke();
    }
  } else if (kind === "eclipse") {
    c.globalCompositeOperation = "source-over";
    c.strokeStyle = "#150a23cc";
    c.lineWidth = 22;
    c.beginPath();
    c.arc(0, 0, r * 0.8, -0.85, 0.85);
    c.stroke();
    c.globalCompositeOperation = "lighter";
    c.strokeStyle = s.color;
    c.lineWidth = 3;
    c.beginPath();
    c.arc(0, 0, r * 0.86, -0.9, 0.9);
    c.stroke();
    for (let i = 0; i < 4; i++)
      a.ellipse(r * 0.7, (-0.3 + i * 0.2) * r, 9, 5, s.color + "66");
  } else {
    for (let i = 0; i < 3; i++) {
      c.strokeStyle = i ? "#edf7ff99" : s.color;
      c.lineWidth = i ? 2 : 7;
      c.beginPath();
      c.moveTo(r * 0.2, -r * 0.65 + i * 8);
      c.bezierCurveTo(
        r * 0.75,
        -r * 0.6,
        r * 1.15,
        r * 0.3,
        r * 0.25,
        r * 0.65 - i * 8,
      );
      c.stroke();
    }
  }
  c.restore();
}
