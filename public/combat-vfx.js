const TAU = Math.PI * 2;
const clamp = (n) => Math.max(0, Math.min(1, n));
const ember = (c, a, x, y, h, w, phase, color = "#ffae58") => {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x - w, y);
  c.bezierCurveTo(
    x - w * 1.7,
    y - h * 0.35,
    x + w * 0.8,
    y - h * 0.65,
    x + Math.sin(phase) * w,
    y - h,
  );
  c.bezierCurveTo(x + w * 1.6, y - h * 0.6, x + w * 1.3, y - h * 0.2, x + w, y);
  c.closePath();
  c.fill();
  a.line(
    x,
    y - 3,
    x + Math.sin(phase) * w * 0.4,
    y - h * 0.68,
    "#ffe2a5",
    Math.max(1, w * 0.3),
  );
};
const streak = (c, x, y, X, Y, color, width = 2, bend = 10) => {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(x, y);
  c.quadraticCurveTo((x + X) / 2, (y + Y) / 2 + bend, X, Y);
  c.stroke();
};

export function drawFireEffect(c, a, f, time, progress = 0) {
  const known = [
    "flame-rend",
    "fire-ground",
    "heat-wave",
    "heat-ground",
    "incineration-blast",
    "incineration-ground",
    "incineration-charge",
    "fire-dash",
    "combo-start",
    "combo-perfect",
    "combo-miss",
    "fire-projectile",
  ];
  if (!known.includes(f.kind)) return false;
  const t = clamp(progress),
    r = f.r || 180,
    level = f.level || 0,
    ground = f.kind.endsWith("ground"),
    count = ground ? 9 : 14;
  c.save();
  c.translate(f.x, f.y);
  c.rotate(f.angle || 0);
  if (f.kind === "fire-dash") {
    const length = Math.hypot((f.x2 ?? f.x) - f.x, (f.y2 ?? f.y) - f.y);
    for (let i = 0; i < 18; i++) {
      const k = (t + i * 0.071) % 1,
        x = k * length,
        y = Math.sin(i * 8.7) * 31;
      streak(
        c,
        Math.max(0, x - 70 - (i % 3) * 15),
        y,
        x,
        y + Math.sin(i) * 7,
        i % 3 ? "#c8ddd86b" : "#fff0c9b0",
        i % 3 ? 1 : 3,
        Math.sin(i) * 10,
      );
    }
    for (let s = -1; s <= 1; s += 2) {
      c.strokeStyle = "#c5e6dd99";
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(
        length * 0.8,
        s * 6,
        40,
        18,
        0,
        s < 0 ? Math.PI : 0,
        s < 0 ? TAU : Math.PI,
      );
      c.stroke();
    }
  } else if (f.kind === "incineration-charge") {
    c.globalCompositeOperation = "lighter";
    for (let i = 0; i < 16; i++) {
      const angle = (i * TAU) / 16 + time * 0.5,
        d = (1 - t) * (90 + (i % 4) * 20) + 20;
      streak(
        c,
        Math.cos(angle) * d,
        Math.sin(angle) * d,
        Math.cos(angle) * (d - 17),
        Math.sin(angle) * (d - 17),
        i % 3 ? "#ec8a4966" : "#ffda91bb",
        i % 3 ? 1 : 3,
        4,
      );
    }
    a.ellipse(32, -8, 12 + t * 15, 9 + t * 12, "#f7793444");
    a.ellipse(32, -8, 5 + t * 9, 4 + t * 7, "#ffe2a4aa");
    for (const side of [-1, 1])
      streak(
        c,
        30,
        side * 25,
        125 + t * 65,
        side * (9 + t * 13),
        "#edb17366",
        2,
        -side * 14,
      );
  } else if (f.kind === "incineration-blast") {
    const length = f.length || 820,
      width = f.width || 220,
      x0 = -length / 2,
      x1 = length / 2;
    c.globalCompositeOperation = "lighter";
    for (let i = 0; i < 5; i++) {
      const y = (i - 2) * width * 0.16;
      streak(
        c,
        x0,
        y * 0.15,
        x1,
        y,
        "#b6352640",
        width * 0.36,
        Math.sin(time * 13 + i) * 16,
      );
      streak(
        c,
        x0 + 15,
        y * 0.1,
        x1 - 20,
        y * 0.7,
        i % 2 ? "#ff9a4977" : "#ffc37499",
        width * 0.14,
        Math.sin(i + time * 9) * 9,
      );
    }
    streak(c, x0, 0, x1, 0, "#fff0b9dd", 25 * (1 - t * 0.5), 0);
    for (let i = 0; i < 20; i++) {
      const x = x0 + ((i * 79 + t * 370) % length),
        y = Math.sin(i * 12.3) * width * 0.6;
      a.line(
        x,
        y,
        x + 30,
        y * 0.92,
        i % 3 ? "#f8a251aa" : "#fff5cecc",
        i % 3 ? 1 : 3,
      );
    }
  } else if (ground) {
    c.globalAlpha *= 0.82;
    const length = f.length || 0,
      width = f.width || 0;
    for (let i = 0; i < count + level * 2; i++) {
      let x, y;
      if (f.shape === "beam") {
        x = -length / 2 + ((i + 0.5) / count) * length;
        y = Math.sin(i * 9.3) * width * 0.35;
      } else if (f.shape === "cone") {
        const angle = Math.sin(i * 4.91) * (f.spread || 0.95),
          d = r * (0.3 + (i % 4) * 0.18);
        x = Math.cos(angle) * d;
        y = Math.sin(angle) * d;
      } else {
        const angle = (i * TAU) / count,
          d = r * (0.3 + (i % 3) * 0.23);
        x = Math.cos(angle) * d;
        y = Math.sin(angle) * d;
      }
      a.ellipse(x, y + 6, 22, 7, "#a549262b");
      streak(c, x - 15, y + 3, x + 19, y - 1, "#ea6a383f", 3, 5);
      c.save();
      c.translate(x, y);
      c.rotate(-(f.angle || 0));
      ember(
        c,
        a,
        0,
        0,
        24 + (i % 3) * 9 + Math.sin(time * 6 + i) * 5,
        5 + (i % 3),
        time * 4 + i,
        i % 3 ? "#d75b2d80" : "#f5ad648c",
      );
      c.restore();
      const lift = (time * 35 + i * 13) % 60;
      a.ellipse(x + Math.sin(i) * 11, y - lift, 1.3, 2.5, "#f7bc6999");
    }
  } else if (f.kind === "heat-wave") {
    c.rotate(-(f.angle || 0));
    for (let i = 0; i < 3; i++) {
      const radius = Math.max(1, r * clamp(t * 1.5 - i * 0.15));
      c.strokeStyle = i ? "#eaa76c55" : "#f4d29999";
      c.lineWidth = i ? 3 : 7;
      c.beginPath();
      c.ellipse(0, 0, radius, radius * 0.67, 0, 0, TAU);
      c.stroke();
    }
    for (let i = 0; i < 12; i++) {
      const angle = (i * TAU) / 12,
        d = r * (0.35 + t * 0.6);
      ember(
        c,
        a,
        Math.cos(angle) * d,
        Math.sin(angle) * d * 0.7,
        35 + (i % 3) * 13,
        8,
        time * 5 + i,
        "#ef8c4d88",
      );
    }
  } else if (f.kind === "flame-rend") {
    c.globalCompositeOperation = "lighter";
    const sweep = -1.1 + t * 1.6;
    for (let i = 0; i < 5; i++) {
      c.strokeStyle = [
        "#a93d2855",
        "#ed713b99",
        "#ffd28dcc",
        "#fff2c7dd",
        "#e88e4777",
      ][i];
      c.lineWidth = [38, 23, 10, 3, 2][i];
      c.beginPath();
      c.arc(0, 0, r * (0.76 + i * 0.045), sweep - 0.7, sweep + 0.85);
      c.stroke();
    }
    for (let i = 0; i < 14 + level * 4; i++) {
      const angle = sweep - 0.5 + i * 0.1,
        d = r * (0.79 + (i % 3) * 0.08),
        x = Math.cos(angle) * d,
        y = Math.sin(angle) * d;
      ember(
        c,
        a,
        x,
        y,
        20 + (i % 4) * 8,
        4 + (i % 3),
        time * 5 + i,
        "#efa75999",
      );
    }
  } else {
    const success = f.kind === "combo-perfect";
    for (let i = 0; i < 10; i++) {
      const angle = (i * TAU) / 10,
        d = 25 + t * r;
      a.line(
        Math.cos(angle) * d,
        Math.sin(angle) * d,
        Math.cos(angle) * (d + 22),
        Math.sin(angle) * (d + 22),
        success ? "#fff0bed0" : "#e7a36988",
        success ? 3 : 1,
      );
    }
    if (success) {
      a.ellipse(0, -8, 21, 9, "#eab96b55");
    }
  }
  c.restore();
  return true;
}

export function drawElementAccent(c, a, f, time, progress = 0) {
  const kind = f.kind,
    r = Math.min(f.r || 130, 320),
    t = clamp(progress),
    color = f.color || "#e5c4a0";
  const groups = {
    arcane: ["arcane", "arcane-orb", "star"],
    steel: ["slash", "whirl", "swordsman"],
    ward: ["shield-wave", "taunt", "heal"],
    frost: ["frost", "ice-spikes"],
    storm: ["storm", "thunderstrike", "storm-pylon"],
    eclipse: ["eclipse", "void"],
    thorn: ["thorn", "bramble"],
    iron: ["iron", "riposte"],
    tide: ["tide"],
    sand: ["sand"],
  };
  const family = Object.keys(groups).find((k) => groups[k].includes(kind));
  if (!family) return;
  c.save();
  c.translate(f.x, f.y);
  c.globalAlpha *= 0.7;
  c.globalCompositeOperation = "lighter";
  for (let i = 0; i < 7; i++) {
    const angle = (i * TAU) / 7 + (f.angle || 0),
      d = r * (0.35 + (i % 3) * 0.18),
      x = Math.cos(angle) * d,
      y = Math.sin(angle) * d;
    if (family === "arcane") {
      const spin = angle + time * 0.45;
      a.polygon(
        [
          [x, y - 11],
          [x + 7, y],
          [x, y + 11],
          [x - 7, y],
        ],
        color + "66",
        "#e0e9db88",
      );
      streak(
        c,
        Math.cos(spin) * d,
        Math.sin(spin) * d,
        Math.cos(spin + 0.4) * d,
        Math.sin(spin + 0.4) * d,
        color + "88",
        2,
        5,
      );
    } else if (family === "steel") {
      const theta = (f.angle || 0) - 0.8 + i * 0.23;
      a.line(
        Math.cos(theta) * r * 0.66,
        Math.sin(theta) * r * 0.66,
        Math.cos(theta) * r,
        Math.sin(theta) * r,
        "#e8e2cd99",
        i % 2 ? 1 : 2,
      );
    } else if (family === "ward") {
      c.strokeStyle = color + "77";
      c.lineWidth = 2;
      c.beginPath();
      c.arc(0, 0, d, angle - 0.12, angle + 0.15);
      c.stroke();
      a.polygon(
        [
          [x - 4, y],
          [x, y - 8],
          [x + 4, y],
          [x, y + 8],
        ],
        "#c8e4d477",
      );
    } else if (family === "frost") {
      a.polygon(
        [
          [x - 7, y],
          [x + 3, y - 45 - (i % 3) * 15],
          [x + 12, y],
          [x, y + 10],
        ],
        "#c1e4e96b",
        color + "88",
      );
      a.line(x + 2, y - 33, x + 3, y - 4, "#eff9e7a0", 1);
    } else if (family === "storm") {
      const jitter = Math.sin(time * 11 + i) * 9;
      a.line(x, y, x * 0.55 + jitter, y * 0.55 - 16, color + "aa", 2);
      a.line(x * 0.55 + jitter, y * 0.55 - 16, 0, -9, "#f0f3bf99", 1);
    } else if (family === "eclipse") {
      streak(
        c,
        x,
        y,
        x * 0.5,
        y * 0.5 - 40,
        color + "6b",
        2,
        Math.cos(time + i) * 26,
      );
    } else if (family === "thorn") {
      c.strokeStyle = "#9aad7c99";
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(0, 5);
      c.bezierCurveTo(x * 0.3, y - 30, x, y + 20, x * 1.2, y);
      c.stroke();
      a.polygon(
        [
          [x, y],
          [x + 10, y - 17],
          [x + 7, y + 4],
        ],
        "#d9c39b88",
      );
    } else if (family === "iron") {
      a.polygon(
        [
          [x, y],
          [x + 11, y - 13 - t * 20],
          [x + 16, y - 2],
        ],
        "#c7b19099",
      );
      streak(c, x * 0.5, y * 0.5, x, y, "#e5b07c77", 1, 4);
    } else if (family === "tide") {
      streak(
        c,
        -r * 0.8,
        y,
        r * 0.8,
        y - 20 - Math.sin(time * 4 + i) * 12,
        "#a9dcd280",
        3 + (i % 2),
        16,
      );
      a.ellipse(x, y, 2, 1, "#d3ece4bb");
    } else {
      a.polygon(
        [
          [x, y],
          [x + 17, y - 35],
          [x + 9, y + 5],
        ],
        "#dec99466",
        color + "aa",
      );
      a.line(x, y, x - 24, y + 7, "#f0d9a488", 1);
    }
  }
  c.restore();
}

export function drawFireQte(c, a, q, time, x, y) {
  if (!q) return;
  const progress = (time - q.opens) / (q.at - q.opens),
    radius = Math.max(16, 86 - 52 * progress),
    ready = Math.abs(time - q.at) <= 0.24;
  c.save();
  c.translate(x, y);
  a.ellipse(0, 0, 43, 43, "#11151de6");
  c.strokeStyle = ready ? "#f9de9e" : "#806953";
  c.lineWidth = 3;
  c.beginPath();
  c.arc(0, 0, 34, 0, TAU);
  c.stroke();
  c.strokeStyle = ready ? "#fff0bf" : "#e6ac70";
  c.lineWidth = 4;
  c.beginPath();
  c.arc(0, 0, radius, -Math.PI / 2, TAU - Math.PI / 2);
  c.stroke();
  a.text(q.key.replace("Key", ""), 0, 8, 27, ready ? "#fff3ca" : "#d6bda0");
  a.text("SCORCHING COMBO", 0, 112, 11, "#d9b98a");
  c.restore();
}
