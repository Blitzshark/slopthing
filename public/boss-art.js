import { W, H, CX, CY, KITS, BOSSES } from "./boss-shared.js";
export function createArt(c) {
  const spark = new Image(),
    frost = new Image(),
    atlas = new Image();
  atlas.src = "/assets/bossfx/boss-sheet.png";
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
        ["#17151d", "#443331"],
        ["#101f2a", "#304b57"],
        ["#161528", "#34324a"],
        ["#140e22", "#36213f"],
      ],
      p = palettes[stage];
    c.fillStyle = p[0];
    c.fillRect(-1000, -1000, W + 2000, H + 2000);
    const g = c.createRadialGradient(CX, CY, 80, CX, CY, 2100);
    g.addColorStop(0, p[1]);
    g.addColorStop(1, p[0]);
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(280, 120);
    c.bezierCurveTo(1050, 70, 2350, 70, W - 280, 120);
    c.quadraticCurveTo(W - 80, 170, W - 85, 380);
    c.lineTo(W - 90, H - 330);
    c.quadraticCurveTo(W - 120, H - 85, W - 360, H - 100);
    c.lineTo(340, H - 110);
    c.quadraticCurveTo(85, H - 120, 90, H - 360);
    c.lineTo(90, 350);
    c.quadraticCurveTo(80, 160, 280, 120);
    c.fill();
    c.strokeStyle = color + "35";
    c.lineWidth = 6;
    c.stroke();
    c.save();
    c.beginPath();
    c.rect(125, 150, W - 250, H - 300);
    c.clip();
    for (let y = 170; y < H - 150; y += 95)
      for (let x = 140; x < W - 120; x += 120) {
        const k = Math.abs(Math.sin(x * 12.3 + y * 7.7));
        c.fillStyle = k > 0.5 ? "#ffffff03" : "#00000006";
        c.fillRect(x + 2, y + 2, 116, 90);
        line(x, y, x + 110, y, "#c5c1cc0b", 1);
        line(x, y, x, y + 84, "#ffffff08", 1);
        if (k > 0.985) {
          line(x + 18, y + 20, x + 58, y + 40, "#04091425", 1);
          line(x + 58, y + 40, x + 48, y + 65, "#04091425", 1);
        }
      }
    for (const [x, y, r] of [
      [CX, CY, 620],
      [650, 600, 270],
      [W - 650, H - 600, 300],
      [W - 600, 560, 240],
      [650, H - 560, 245],
    ]) {
      for (const radius of [r, r - 16, r * 0.65]) {
        c.strokeStyle = color + "20";
        c.lineWidth = radius === r ? 4 : 1;
        c.beginPath();
        c.arc(x, y, radius, 0, Math.PI * 2);
        c.stroke();
      }
      for (let i = 0; i < 20; i++) {
        const a = (i * Math.PI) / 10;
        line(
          x + Math.cos(a) * (r - 12),
          y + Math.sin(a) * (r - 12),
          x + Math.cos(a) * (r + 6),
          y + Math.sin(a) * (r + 6),
          color + "40",
          3,
        );
      }
    }
    // The outer terrain differs per arena; the playable floor stays readable.
    for (let i = 0; i < 22; i++) {
      const x = 190 + (i * (W - 380)) / 21,
        y = i % 2 ? 150 : H - 150,
        lean = Math.sin(i * 6.7) * 28;
      c.save();
      c.translate(x, y);
      if (stage === 0) {
        c.strokeStyle = "#f49a5a50";
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(0, 0);
        c.bezierCurveTo(lean, -40, -lean, 40, lean * 2, i % 2 ? 130 : -130);
        c.stroke();
      } else if (stage === 1) {
        polygon(
          [
            [-32, 0],
            [lean - 5, i % 2 ? 120 : -120],
            [35, 0],
          ],
          "#96cce322",
          "#abcddd44",
        );
      } else if (stage === 2) {
        line(0, -30, 0, 30, "#72728a", 9);
        ellipse(0, 0, 21, 30, "#605c7f");
        ellipse(0, 0, 9, 20, color + "80");
      } else {
        c.strokeStyle = color + "44";
        c.lineWidth = 3;
        c.beginPath();
        c.arc(0, 0, 24, 0, Math.PI * 1.6);
        c.stroke();
      }
      c.restore();
    }
    c.restore();
    for (const [x, y] of [
      [180, 210],
      [W - 180, 210],
      [180, H - 210],
      [W - 180, H - 210],
      [CX, 170],
      [CX, H - 170],
    ]) {
      ellipse(x, y + 25, 42, 15, "#00000066");
      c.fillStyle = "#28313b";
      c.beginPath();
      c.moveTo(x - 24, y + 25);
      c.bezierCurveTo(x - 15, y - 20, x - 35, y - 70, x, y - 98);
      c.bezierCurveTo(x + 35, y - 70, x + 15, y - 20, x + 24, y + 25);
      c.closePath();
      c.fill();
      ellipse(x, y - 65, 10, 22, color);
      const t = texture(color);
      if (t) {
        c.save();
        c.globalCompositeOperation = "lighter";
        c.globalAlpha = 0.5;
        c.drawImage(t, x - 65, y - 135, 130, 140);
        c.restore();
      }
    }
  }
  function sprite(kind, x, y, size, time = 0, flip = false, lean = 0) {
    if (!atlas.complete || !atlas.naturalWidth) return false;
    const i = ["ember", "frost", "storm", "eclipse"].indexOf(kind);
    if (i < 0) return false;
    const sw = atlas.naturalWidth / 2,
      sh = atlas.naturalHeight / 2;
    c.save();
    c.translate(x, y);
    c.rotate(lean);
    if (flip) c.scale(-1, 1);
    c.drawImage(
      atlas,
      (i % 2) * sw,
      Math.floor(i / 2) * sh,
      sw,
      sh,
      -size / 2,
      -size * 0.78 + Math.sin(time * 2.1) * 3,
      size,
      size,
    );
    c.restore();
    return true;
  }
  function player(p, time) {
    const k = KITS[p.kit],
      color = k.color,
      a = p.aim || 0,
      walk = Math.sin(time * 11 + p.x * 0.03) * (p.moving ? 3 : 0.3);
    c.save();
    c.translate(p.x, p.y);
    ellipse(0, 13, 24, 9, "#03091580");
    if (p.dead) {
      ellipse(0, 1, 20, 9, "#4c4d64");
      c.restore();
      return;
    }
    if (p.down) {
      c.rotate(-0.8);
      ellipse(0, 0, 22, 12, color + "90");
      ellipse(18, -7, 9, 9, "#bcb3bc");
      c.restore();
      return;
    }
    if (
      !["swordsman", "magician", "defender"].includes(p.kit) &&
      sprite(p.kit, 0, 4, 110, time, Math.cos(a) < 0)
    ) {
      if (p.shield > 0) {
        c.strokeStyle = color + "80";
        c.lineWidth = 2;
        c.beginPath();
        c.ellipse(0, -15, 33, 45, 0, 0, Math.PI * 2);
        c.stroke();
      }
      c.restore();
      return;
    }
    // Joined curved silhouettes and cloth folds, rather than stacked polygon armor.
    c.fillStyle = p.kit === "magician" ? "#51517b" : "#763f50";
    c.beginPath();
    c.moveTo(-13, -28);
    c.bezierCurveTo(-25, -7, -19, 14, -27, 27 + walk);
    c.quadraticCurveTo(-5, 19, 0, 31);
    c.quadraticCurveTo(9, 21, 27, 25 - walk);
    c.bezierCurveTo(19, 9, 25, -12, 13, -28);
    c.closePath();
    c.fill();
    line(-7, 5, -10, 23 + walk, "#202736", 8);
    line(7, 5, 10, 23 - walk, "#202736", 8);
    line(-10, 22 + walk, -5, 24 + walk, "#87929e", 4);
    line(10, 22 - walk, 15, 24 - walk, "#87929e", 4);
    const g = c.createLinearGradient(-18, -25, 18, 12);
    g.addColorStop(0, "#8b96a5");
    g.addColorStop(0.5, p.kit === "magician" ? "#5b6392" : "#45556a");
    g.addColorStop(1, "#222e40");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(-12, -27);
    c.bezierCurveTo(-29, -25, -20, -5, -19, 6);
    c.quadraticCurveTo(0, 22, 19, 6);
    c.bezierCurveTo(20, -5, 29, -25, 12, -27);
    c.quadraticCurveTo(0, -19, -12, -27);
    c.fill();
    c.strokeStyle = color + "aa";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-9, -23);
    c.quadraticCurveTo(0, -12, 9, -23);
    c.moveTo(-15, 0);
    c.quadraticCurveTo(0, 13, 15, 0);
    c.stroke();
    ellipse(0, -33, 11, 14, "#cfb7aa");
    c.fillStyle = "#3a3040";
    c.beginPath();
    c.moveTo(-12, -31);
    c.bezierCurveTo(-18, -53, 15, -55, 13, -30);
    c.quadraticCurveTo(3, -36, -2, -41);
    c.quadraticCurveTo(-7, -31, -12, -31);
    c.fill();
    line(-6, -32, -3, -31, "#3c3443", 1.5);
    line(3, -31, 6, -32, "#3c3443", 1.5);
    if (p.kit === "magician") {
      c.fillStyle = "#55557f";
      c.beginPath();
      c.moveTo(-19, -37);
      c.quadraticCurveTo(-2, -43, 4, -66);
      c.quadraticCurveTo(5, -49, 18, -37);
      c.quadraticCurveTo(1, -30, -19, -37);
      c.fill();
      line(-12, -36, 12, -36, color, 2);
    }
    const hx = Math.cos(a) * 25,
      hy = -11 + Math.sin(a) * 25;
    for (const side of [-1, 1]) {
      c.strokeStyle = side > 0 ? "#8b9ba9" : color;
      c.lineWidth = 7;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(side * 15, -18);
      c.quadraticCurveTo(side * 18, -3, hx + side * 2, hy);
      c.stroke();
    }
    ellipse(hx, hy, 4, 4, "#cfb7aa");
    c.save();
    c.translate(hx, hy);
    c.rotate(a);
    if (p.kit === "defender") {
      c.fillStyle = "#456e72";
      c.strokeStyle = color;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-8, -23);
      c.bezierCurveTo(7, -24, 23, -15, 23, -2);
      c.bezierCurveTo(24, 12, 10, 25, 1, 28);
      c.bezierCurveTo(-9, 15, -12, -6, -8, -23);
      c.fill();
      c.stroke();
      line(4, -14, 4, 15, "#dbdfc3", 3);
      line(-3, -3, 12, -3, "#dbdfc3", 2);
    } else if (p.kit === "magician") {
      line(-15, 0, 40, 0, "#a0a3ba", 4);
      c.strokeStyle = color;
      c.lineWidth = 3;
      c.beginPath();
      c.arc(40, 0, 10, -2.3, 2.3);
      c.stroke();
      ellipse(40, 0, 5, 6, "#e6d9ff");
    } else {
      line(-10, 0, 8, 0, "#b9976a", 6);
      line(8, -9, 8, 9, "#d7c095", 4);
      c.fillStyle = "#e0e7ed";
      c.beginPath();
      c.moveTo(11, -4);
      c.quadraticCurveTo(40, -4, 62, 0);
      c.quadraticCurveTo(40, 4, 11, 4);
      c.closePath();
      c.fill();
      line(13, 0, 56, 0, color, 1);
    }
    c.restore();
    if (p.guard) {
      c.strokeStyle = color + "a0";
      c.lineWidth = 4;
      c.beginPath();
      c.arc(0, -9, 37, a - 0.9, a + 0.9);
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
    const size = b.id === "storm" ? 350 : b.id === "eclipse" ? 360 : 330;
    ellipse(b.x, b.y + 35, 95, 29, "#03061180");
    if (
      sprite(
        b.id,
        b.x,
        b.y + 5,
        size,
        time,
        Math.cos(b.angle) < 0,
        Math.max(-0.055, Math.min(0.055, (b.vx || 0) * 0.00022)),
      )
    )
      return;
    const color = BOSSES.find((s) => s.id === b.id).color;
    c.save();
    c.translate(b.x, b.y);
    c.fillStyle = "#293044";
    c.beginPath();
    c.moveTo(0, -110);
    c.bezierCurveTo(-70, -95, -75, -5, -60, 65);
    c.quadraticCurveTo(0, 35, 60, 65);
    c.bezierCurveTo(75, -5, 70, -95, 0, -110);
    c.fill();
    ellipse(0, -72, 17, 24, color + "90");
    c.restore();
  }
  function warning(z, time) {
    const progress = 1 - Math.max(0, z.at - time) / (z.warn || 1.3);
    c.save();
    c.strokeStyle = "#f2a59a";
    c.fillStyle =
      "#ef766d" +
      ((Math.max(0.06, Math.min(0.18, progress * 0.16)) * 255) | 0)
        .toString(16)
        .padStart(2, "0");
    c.lineWidth = 2;
    if (z.shape === "donut") {
      c.save();
      for (const safe of z.safes || [{ x: z.safeX, y: z.safeY, r: z.safeR }]) {
        c.beginPath();
        c.rect(145, 180, W - 290, H - 340);
        c.moveTo(safe.x + safe.r, safe.y);
        c.arc(safe.x, safe.y, safe.r, 0, Math.PI * 2, true);
        c.clip("evenodd");
      }
      c.fillRect(145, 180, W - 290, H - 340);
      c.restore();
      c.strokeStyle = "#9de1c6";
      c.lineWidth = 4;
      for (const safe of z.safes || [{ x: z.safeX, y: z.safeY, r: z.safeR }]) {
        c.beginPath();
        c.arc(safe.x, safe.y, safe.r, 0, Math.PI * 2);
        c.stroke();
        text("SAFE", safe.x, safe.y, 12, "#c7f4dd");
      }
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
