import { W, H, CX, CY, KITS, BOSSES } from "./boss-shared.js";
export function createArt(c) {
  const spark = new Image(),
    frost = new Image();
  spark.src = "/assets/bossfx/spark.png";
  frost.src = "/assets/bossfx/frost.png";
  const tinted = new Map();
  function texture(color, ice = false) {
    const key = color + (ice ? "f" : ""),
      image = ice ? frost : spark;
    if (!image.complete || !image.naturalWidth) return null;
    if (tinted.has(key)) return tinted.get(key);
    const a = document.createElement("canvas");
    a.width = a.height = 64;
    const x = a.getContext("2d");
    x.drawImage(image, 0, 0, 64, 64);
    x.globalCompositeOperation = "source-in";
    x.fillStyle = color;
    x.fillRect(0, 0, 64, 64);
    tinted.set(key, a);
    return a;
  }
  const line = (x, y, X, Y, color, width = 2) => {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(X, Y);
    c.stroke();
  };
  const ellipse = (x, y, rx, ry, color) => {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    c.fill();
  };
  const polygon = (points, color, stroke) => {
    c.fillStyle = color;
    c.beginPath();
    points.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)));
    c.closePath();
    c.fill();
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = 2;
      c.stroke();
    }
  };
  const text = (s, x, y, size = 12, color = "#e9e7dd", font = "Arial") => {
    c.font = `${size}px ${font}`;
    c.textAlign = "center";
    c.fillStyle = color;
    c.fillText(s, x, y);
  };
  function floor(stage, time, phase = 1) {
    const color = BOSSES[stage].color,
      palettes = [
        ["#25232c", "#3e3335"],
        ["#192b3a", "#263c49"],
        ["#242336", "#37324e"],
        ["#241d30", "#3d2946"],
      ],
      p = palettes[stage];
    c.fillStyle = "#0b101b";
    c.fillRect(-500, -500, W + 1000, H + 1000);
    const g = c.createRadialGradient(CX, CY, 40, CX, CY, 760);
    g.addColorStop(0, p[1]);
    g.addColorStop(1, p[0]);
    polygon(
      [
        [170, 145],
        [1230, 145],
        [1330, 240],
        [1330, 835],
        [1230, 930],
        [170, 930],
        [70, 835],
        [70, 240],
      ],
      g,
      "#7a7b8f60",
    );
    c.save();
    c.beginPath();
    c.rect(92, 170, 1216, 740);
    c.clip();
    for (let y = 190; y < 920; y += 70) {
      for (let x = 110; x < 1310; x += 90) {
        line(x, y, x + 75, y, "#ffffff07", 1);
        line(x, y, x, y + 55, "#ffffff06", 1);
      }
    }
    for (const r of [150, 290, 430, 560]) {
      c.strokeStyle = color + (r === 430 ? "24" : "12");
      c.lineWidth = r === 430 ? 3 : 1;
      c.beginPath();
      c.ellipse(CX, CY, r, r * 0.72, 0, 0, Math.PI * 2);
      c.stroke();
    }
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8,
        x = CX + Math.cos(a) * 430,
        y = CY + Math.sin(a) * 310;
      line(x, y, x + Math.cos(a) * 22, y + Math.sin(a) * 16, color + "45", 3);
    }
    c.restore();
    for (const [x, y] of [
      [110, 185],
      [1290, 185],
      [110, 885],
      [1290, 885],
    ]) {
      ellipse(x, y + 30, 42, 15, "#03071288");
      polygon(
        [
          [x - 24, y - 75],
          [x + 24, y - 75],
          [x + 32, y + 25],
          [x - 32, y + 25],
        ],
        "#26303e",
        "#77849855",
      );
      polygon(
        [
          [x - 20, y - 80],
          [x, y - 109],
          [x + 20, y - 80],
          [x, y - 47],
        ],
        color + "90",
        color,
      );
      ellipse(x, y - 76, 9, 15, "#f8efff");
      c.save();
      c.globalCompositeOperation = "lighter";
      const t = texture(color);
      if (t) c.drawImage(t, x - 60, y - 145, 120, 140);
      c.restore();
    }
    c.save();
    c.translate(CX, CY);
    c.rotate(time * 0.025);
    c.strokeStyle = color + "12";
    c.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      c.rotate(Math.PI / 3);
      c.strokeRect(-70, -70, 140, 140);
    }
    c.restore();
    if (phase > 1) {
      c.save();
      c.globalAlpha = 0.2;
      for (let i = 0; i < 12; i++) {
        const a = i * 2.39,
          x = CX + Math.cos(a) * 420,
          y = CY + Math.sin(a) * 280;
        line(
          x,
          y,
          x + Math.sin(a * 5) * 65,
          y + Math.cos(a * 3) * 35,
          color,
          2,
        );
      }
      c.restore();
    }
  }
  function player(p, time) {
    const k = KITS[p.kit],
      color = k.color,
      a = p.aim || 0,
      walk = Math.sin(time * 10 + p.x * 0.03) * 3;
    c.save();
    c.translate(p.x, p.y);
    ellipse(0, 13, 22, 9, "#03091580");
    if (p.dead) {
      ellipse(0, 1, 19, 9, "#4c4d64");
      c.restore();
      return;
    }
    if (p.down) {
      c.rotate(-0.8);
      ellipse(0, 0, 21, 12, color + "90");
      ellipse(17, -7, 9, 9, "#bcb3bc");
      c.restore();
      return;
    }
    polygon(
      [
        [-12, -18],
        [12, -18],
        [21, 24 + walk],
        [0, 16],
        [-21, 24 - walk],
      ],
      p.kit === "magician" ? "#655d91" : color + "65",
      "#191e30",
    );
    line(-7, 7, -9, 22 + walk, "#1a2132", 8);
    line(7, 7, 9, 22 - walk, "#1a2132", 8);
    polygon(
      [
        [-15, -22],
        [15, -22],
        [17, 7],
        [0, 16],
        [-17, 7],
      ],
      "#3d465a",
      color + "c0",
    );
    line(0, -16, 0, 9, color, 2);
    ellipse(0, -27, 11, 13, "#c8bdba");
    ellipse(0, -32, 14, 9, "#38445c");
    line(-8, -31, 8, -31, color, 3);
    if (!["swordsman", "magician", "defender"].includes(p.kit)) {
      line(-8, -36, -16, -46, color, 4);
      line(8, -36, 16, -46, color, 4);
      ellipse(0, -29, 3, 4, color);
    }
    if (p.kit === "magician") {
      polygon(
        [
          [-17, -28],
          [0, -57],
          [17, -28],
        ],
        "#5a587e",
        color,
      );
      ellipse(0, -28, 20, 4, "#737094");
    }
    const hx = Math.cos(a) * 23,
      hy = -10 + Math.sin(a) * 23;
    line(-8, -14, hx, hy, color, 7);
    line(8, -14, hx + 4, hy + 4, "#72778a", 7);
    c.save();
    c.translate(hx, hy);
    c.rotate(a);
    if (p.kit === "defender") {
      polygon(
        [
          [-6, -20],
          [22, -13],
          [25, 7],
          [7, 25],
          [-10, 8],
        ],
        "#4e7c79",
        color,
      );
      line(5, -11, 5, 12, "#d1e8d6", 3);
    } else if (k.ranged) {
      line(-12, 0, 38, 0, "#8791aa", 5);
      polygon(
        [
          [37, -12],
          [48, 0],
          [37, 12],
          [29, 0],
        ],
        color,
        "#eef1ff",
      );
    } else if (p.kit === "eclipse") {
      line(-8, 0, 46, 0, "#77869b", 5);
      c.strokeStyle = color;
      c.lineWidth = 6;
      c.beginPath();
      c.arc(36, 12, 29, -1.9, -0.1);
      c.stroke();
    } else {
      line(-9, 0, 11, 0, "#b9a17f", 7);
      line(9, -10, 9, 10, color, 4);
      polygon(
        [
          [13, -5],
          [58, 0],
          [13, 5],
        ],
        "#e1e9f4",
        color,
      );
    }
    c.restore();
    if (p.guard) {
      c.strokeStyle = color + "a0";
      c.lineWidth = 5;
      c.beginPath();
      c.arc(0, -9, 35, a - 0.9, a + 0.9);
      c.stroke();
    }
    if (p.shield > 0) {
      c.strokeStyle = color + "66";
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(0, -12, 28, 39, 0, 0, Math.PI * 2);
      c.stroke();
    }
    c.restore();
  }
  function boss(b, time) {
    if (!b) return;
    const color = BOSSES.find((s) => s.id === b.id).color;
    c.save();
    c.translate(b.x, b.y);
    const bob = Math.sin(time * 2) * 5;
    ellipse(0, 45, 80, 26, "#0205108a");
    c.save();
    c.globalCompositeOperation = "lighter";
    const t = texture(color);
    if (t) c.drawImage(t, -120, -140, 240, 240);
    c.restore();
    c.translate(0, bob);
    if (b.id === "ember") {
      polygon(
        [
          [-35, -65],
          [35, -65],
          [65, 55],
          [0, 35],
          [-65, 55],
        ],
        "#7d3d3c",
        "#d8966255",
      );
      line(-23, 15, -30, 67, "#293040", 21);
      line(23, 15, 30, 67, "#293040", 21);
      polygon(
        [
          [-42, -59],
          [42, -59],
          [47, 13],
          [0, 35],
          [-47, 13],
        ],
        "#384052",
        "#b29b78",
      );
      for (const x of [-30, 30])
        polygon(
          [
            [x - 19, -58],
            [x, -77],
            [x + 20, -52],
            [x, -34],
          ],
          "#7b5b4b",
          color,
        );
      ellipse(0, -79, 23, 27, "#343745");
      line(-13, -88, -31, -119, color, 8);
      line(13, -88, 31, -119, color, 8);
      line(-14, -79, 14, -79, "#ffda9c", 4);
      line(0, -51, 0, 15, color, 5);
      line(-37, -40, -65, 1, "#606073", 16);
      line(37, -40, 65, -3, "#606073", 16);
      c.save();
      c.translate(68, 3);
      c.rotate(b.angle - 0.8);
      line(-20, 0, 25, 0, "#b89b78", 10);
      line(18, -18, 18, 18, color, 6);
      polygon(
        [
          [24, -12],
          [138, 0],
          [24, 12],
        ],
        "#ffd8a2",
        color,
      );
      c.restore();
    } else if (b.id === "frost") {
      for (const side of [-1, 1])
        for (let i = 0; i < 4; i++) {
          const x = side * (25 + i * 20),
            y = -50 + i * 12;
          polygon(
            [
              [x, y - 35],
              [x + side * 24, y - 8],
              [x + side * 16, y + 38],
              [x - side * 4, y + 6],
            ],
            ["#53869d", "#739eb6", "#a2ccdb"][i % 3],
            color + "bb",
          );
        }
      polygon(
        [
          [-38, -53],
          [38, -53],
          [51, 60],
          [0, 38],
          [-51, 60],
        ],
        "#3c657c",
        color,
      );
      polygon(
        [
          [-22, -53],
          [0, -100],
          [22, -53],
          [0, -21],
        ],
        "#b4deeb",
        color,
      );
      line(-45, -10, -70, 23, "#93b3c9", 14);
      line(45, -10, 72, 10, "#93b3c9", 14);
      line(72, -67, 72, 65, "#a2b7d1", 7);
      polygon(
        [
          [72, -101],
          [94, -73],
          [72, -45],
          [51, -73],
        ],
        "#d2f3ff",
        color,
      );
      ellipse(0, -52, 9, 14, "#e6f8ff");
    } else if (b.id === "storm") {
      for (let i = 0; i < 3; i++) {
        c.save();
        c.rotate(time * (i % 2 ? -0.45 : 0.45) + i);
        c.strokeStyle = color + "b0";
        c.lineWidth = 5;
        c.beginPath();
        c.ellipse(0, -10, 77 + i * 12, 35 + i * 12, i * 0.4, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }
      polygon(
        [
          [-30, -57],
          [30, -57],
          [45, 24],
          [0, 49],
          [-45, 24],
        ],
        "#55516c",
        color,
      );
      ellipse(0, -32, 24, 35, "#aba2cf");
      ellipse(0, -32, 13, 22, "#e3d3ff");
      line(-43, -23, -79, -1, color, 16);
      line(43, -23, 79, -1, color, 16);
      for (const x of [-79, 79]) {
        ellipse(x, -1, 18, 24, "#695f89");
        line(x, -22, x, 20, "#dcc8ff", 4);
      }
      polygon(
        [
          [-18, -61],
          [0, -96],
          [18, -61],
        ],
        "#a49bcd",
        color,
      );
    } else {
      for (const side of [-1, 1])
        for (let i = 0; i < 3; i++)
          polygon(
            [
              [side * 23, -53 + i * 8],
              [side * (116 - i * 12), -107 + i * 27],
              [side * (84 - i * 10), -13 + i * 25],
              [side * 26, 15],
            ],
            i % 2 ? "#674468" : "#443553",
            color + "66",
          );
      polygon(
        [
          [-32, -62],
          [32, -62],
          [48, 70],
          [0, 46],
          [-48, 70],
        ],
        "#2a233e",
        color,
      );
      ellipse(0, -74, 22, 27, "#b4a6c7");
      ellipse(-8, -78, 5, 8, "#25172e");
      ellipse(8, -78, 5, 8, "#25172e");
      c.strokeStyle = color;
      c.lineWidth = 4;
      c.beginPath();
      c.ellipse(0, -106, 44, 14, -0.15, 0, Math.PI * 2);
      c.stroke();
      line(45, -29, 68, 22, "#9b81ac", 15);
      line(68, -74, 68, 80, "#8b729e", 6);
      c.strokeStyle = color;
      c.lineWidth = 8;
      c.beginPath();
      c.arc(56, -55, 47, -2.7, -0.2);
      c.stroke();
    }
    if (b.phase > 1) {
      for (let i = 0; i < b.phase + 2; i++) {
        const a = time * 0.6 + (i * Math.PI * 2) / (b.phase + 2);
        ellipse(Math.cos(a) * 98, Math.sin(a) * 57 - 15, 4, 4, color);
      }
    }
    c.restore();
  }
  function warning(z, time) {
    const progress = 1 - Math.max(0, z.at - time) / 2;
    c.save();
    c.strokeStyle = "#f2a59a";
    c.fillStyle =
      "#ef766d" +
      ((Math.max(0.06, Math.min(0.18, progress * 0.16)) * 255) | 0)
        .toString(16)
        .padStart(2, "0");
    c.lineWidth = 2;
    if (z.shape === "donut") {
      c.beginPath();
      c.rect(100, 160, 1200, 750);
      c.arc(z.safeX, z.safeY, z.safeR, 0, Math.PI * 2, true);
      c.fill("evenodd");
      c.strokeStyle = "#9de1c6";
      c.lineWidth = 4;
      c.beginPath();
      c.arc(z.safeX, z.safeY, z.safeR, 0, Math.PI * 2);
      c.stroke();
      text("SAFE", z.safeX, z.safeY, 13, "#c7f4dd");
    } else if (z.shape === "beam") {
      c.translate(z.x, z.y);
      c.rotate(z.angle);
      c.fillRect(-z.length / 2, -z.width / 2, z.length, z.width);
      c.strokeRect(-z.length / 2, -z.width / 2, z.length, z.width);
      line(-z.length / 2, 0, z.length / 2, 0, "#f2a59a80", 1);
    } else {
      c.beginPath();
      c.arc(z.x, z.y, z.r, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.lineWidth = 4;
      c.beginPath();
      c.arc(
        z.x,
        z.y,
        z.r * 0.85,
        -Math.PI / 2,
        -Math.PI / 2 + clamp01(progress) * Math.PI * 2,
      );
      c.stroke();
    }
    c.restore();
  }
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  return {
    floor,
    player,
    boss,
    warning,
    line,
    ellipse,
    text,
    texture,
    polygon,
  };
}
