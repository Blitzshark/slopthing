import { drawTrialObject } from "./trial-art.js";
import { drawObjectiveDesign } from "./objective-designs.js";
import { drawBossDesign, drawTransformation } from "./boss-designs.js";
import { W, H, CX, CY, KITS, BOSSES, ARENAS } from "./boss-shared.js";
const TAU = Math.PI * 2;
export function createArt(c) {
  let floorCache = null;
  const floorCaches = new Map();
  const textureCache = new Map();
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
    c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, TAU);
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
  const text = (s, x, y, size = 12, color = "#eee", font = "Arial") => {
    c.font = `${size}px ${font}`;
    c.textAlign = "center";
    c.fillStyle = color;
    c.fillText(s, x, y);
  };
  function texture(color, ice = false) {
    const key = color + ice;
    if (textureCache.has(key)) return textureCache.get(key);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 24;
    const x = canvas.getContext("2d");
    const g = x.createRadialGradient(12, 12, 0, 12, 12, 12);
    g.addColorStop(0, color);
    g.addColorStop(0.3, color + "b0");
    g.addColorStop(1, color + "00");
    x.fillStyle = g;
    x.fillRect(0, 0, 24, 24);
    textureCache.set(key, canvas);
    return canvas;
  }
  function buildFloor(stage) {
    if (floorCaches.has(stage)) {
      const cached = floorCaches.get(stage);
      floorCaches.delete(stage);
      floorCaches.set(stage, cached);
      floorCache = cached;
      return cached;
    }
    const canvas = document.createElement("canvas");
    canvas.width = W / 2;
    canvas.height = H / 2;
    const g = canvas.getContext("2d"),
      arena = ARENAS[stage];
    g.scale(0.5, 0.5);
    g.fillStyle = arena.background;
    g.fillRect(0, 0, W, H);
    g.fillStyle = arena.floor;
    if (stage === 0) {
      g.beginPath();
      g.moveTo(280, 130);
      g.lineTo(W - 280, 130);
      g.lineTo(W - 130, 280);
      g.lineTo(W - 130, H - 280);
      g.lineTo(W - 280, H - 130);
      g.lineTo(280, H - 130);
      g.lineTo(130, H - 280);
      g.lineTo(130, 280);
      g.closePath();
      g.fill();
    } else if (stage === 1) {
      g.fillRect(155, 155, W - 310, H - 310);
      g.fillStyle = "#435963";
      g.fillRect(CX - 210, 170, 420, H - 340);
      g.fillRect(170, CY - 180, W - 340, 360);
    } else if (stage === 2) {
      for (let i = 0; i < 3; i++)
        g.fillRect(160 + (i * (W - 320)) / 3, 160, (W - 350) / 3, H - 320);
      g.strokeStyle = "#79818b";
      g.lineWidth = 8;
      g.strokeRect(160, 160, W - 320, H - 320);
    } else {
      g.beginPath();
      g.ellipse(CX, CY, W * 0.455, H * 0.425, 0, 0, TAU);
      g.fill();
      g.strokeStyle = "#85788d";
      g.lineWidth = 8;
      g.stroke();
    }
    // Muted material panels keep the fighting surface readable.
    const tileColors = [
      ["#3b3435", "#40383a", "#463c3c"],
      ["#405865", "#455e6a", "#4b6470"],
      ["#303743", "#353d49", "#39424d"],
      ["#393344", "#3e374a", "#443c50"],
      ["#30463a", "#344b3e", "#3a5142"],
      ["#443d32", "#494237", "#50483c"],
      ["#36545d", "#3a5b65", "#416570"],
      ["#63553d", "#695d44", "#70634b"],
    ][stage];
    const tileW = stage === 2 ? 210 : 190,
      tileH = stage === 1 ? 180 : 120;
    for (let row = 0, y = 205; y < H - 250; y += tileH, row++)
      for (let col = 0, x = 220; x < W - 300; x += tileW, col++) {
        const xx = x + (row % 2 && stage !== 2 ? tileW / 2 : 0);
        g.fillStyle = tileColors[(row * 7 + col * 3 + (col % 2)) % 3];
        g.fillRect(xx, y, tileW - 5, tileH - 5);
        g.fillStyle = "#ffffff07";
        g.fillRect(xx, y, tileW - 5, 2);
        if (stage === 2) {
          g.fillStyle = "#8f9aa03a";
          for (const dx of [10, tileW - 18])
            for (const dy of [10, tileH - 18])
              g.fillRect(xx + dx, y + dy, 4, 4);
        }
      }
    // Recessed border and central dueling floor.
    g.strokeStyle = "#10121b75";
    g.lineWidth = 24;
    g.strokeRect(165, 170, W - 330, H - 340);
    g.strokeStyle = arena.accent + "35";
    g.lineWidth = 3;
    g.strokeRect(185, 190, W - 370, H - 380);
    g.fillStyle = [
      "#2c262b",
      "#3a5361",
      "#242d3b",
      "#2c2538",
      "#23372c",
      "#322d24",
      "#254550",
      "#50432e",
    ][stage];
    g.beginPath();
    g.ellipse(CX, CY, 470, 340, 0, 0, TAU);
    g.fill();
    g.strokeStyle = arena.accent + "25";
    g.lineWidth = 5;
    g.stroke();
    g.strokeStyle = "#ffffff0a";
    g.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const angle = (i * TAU) / 8;
      g.beginPath();
      g.moveTo(CX + Math.cos(angle) * 410, CY + Math.sin(angle) * 295);
      g.lineTo(CX + Math.cos(angle) * 460, CY + Math.sin(angle) * 330);
      g.stroke();
    }
    if (stage === 0) {
      g.fillStyle = "#51453f";
      for (const x of [190, W - 290]) {
        g.fillRect(x, 210, 100, H - 420);
        for (let y = 240; y < H - 200; y += 90) {
          g.fillStyle = "#b17f5145";
          g.fillRect(x + 12, y, 76, 6);
        }
      }
    }
    if (stage === 1) {
      g.strokeStyle = "#aac8ce35";
      g.lineWidth = 5;
      for (let i = 0; i < 18; i++) {
        const x = 200 + i * 170,
          y = i % 2 ? 225 : H - 225;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + 50, y + (i % 2 ? 110 : -110));
        g.lineTo(x + 90, y + (i % 2 ? 70 : -70));
        g.stroke();
      }
    }
    if (stage === 2) {
      g.fillStyle = "#8f8759";
      for (const x of [CX - 550, CX + 550])
        for (let y = 200; y < H - 200; y += 65) {
          g.save();
          g.translate(x, y);
          g.rotate(0.5);
          g.fillRect(-12, -5, 24, 10);
          g.restore();
        }
    }
    // Static boss-specific landmarks are baked into the floor once.
    for (const x of [370, W - 370]) {
      for (const y of [390, CY, H - 390]) {
        g.save();
        g.translate(x, y);
        if (stage === 0) {
          // Stone furnace, coal bed, grate and copper exhaust.
          g.fillStyle = "#191a20";
          g.fillRect(-100, -110, 200, 180);
          g.fillStyle = "#675147";
          g.fillRect(-112, -125, 224, 28);
          g.fillRect(-112, 55, 224, 26);
          g.fillStyle = "#c35c30";
          g.fillRect(-78, -76, 156, 100);
          g.fillStyle = "#f3b55b";
          for (let i = 0; i < 6; i++)
            g.fillRect(-65 + i * 24, -35 - (i % 3) * 12, 14, 58 + (i % 3) * 12);
          g.strokeStyle = "#24262b";
          g.lineWidth = 10;
          for (let i = 0; i < 7; i++) {
            g.beginPath();
            g.moveTo(-80 + i * 27, -78);
            g.lineTo(-80 + i * 27, 30);
            g.stroke();
          }
          g.fillStyle = "#736154";
          g.fillRect(-25, -225, 50, 100);
        } else if (stage === 1) {
          // Tall blue crystal clusters emerging from a frozen basin.
          g.fillStyle = "#273c4c";
          g.beginPath();
          g.ellipse(0, 25, 125, 65, 0, 0, TAU);
          g.fill();
          for (let i = -1; i <= 1; i++) {
            const h = i === 0 ? 200 : 130;
            g.fillStyle = i === 0 ? "#a0d1db" : "#6495b2";
            g.beginPath();
            g.moveTo(i * 65 - 32, 30);
            g.lineTo(i * 65 - 20, -h + 40);
            g.lineTo(i * 65 + 4, -h);
            g.lineTo(i * 65 + 35, 20);
            g.closePath();
            g.fill();
            g.strokeStyle = "#d1edf1";
            g.lineWidth = 3;
            g.beginPath();
            g.moveTo(i * 65 + 4, -h);
            g.lineTo(i * 65 + 6, 25);
            g.stroke();
          }
        } else if (stage === 2) {
          // Generator housings and insulated power coils.
          g.fillStyle = "#252a36";
          g.fillRect(-105, -120, 210, 230);
          g.strokeStyle = "#667488";
          g.lineWidth = 7;
          g.strokeRect(-105, -120, 210, 230);
          g.fillStyle = "#111925";
          g.fillRect(-70, -80, 140, 90);
          g.fillStyle = "#9eafbd";
          for (let i = 0; i < 5; i++) g.fillRect(-74, 30 + i * 12, 148, 5);
          g.strokeStyle = arena.accent;
          g.lineWidth = 9;
          g.beginPath();
          g.arc(0, -30, 35, 0, TAU);
          g.stroke();
          g.fillStyle = "#d2c36a";
          g.fillRect(-84, -108, 30, 12);
          g.fillRect(54, 87, 30, 12);
        } else {
          // Broken stone gate framing the rift chamber.
          g.fillStyle = "#1b1929";
          g.beginPath();
          g.ellipse(0, 30, 125, 75, 0, 0, TAU);
          g.fill();
          g.fillStyle = "#66586f";
          g.fillRect(-100, -125, 45, 170);
          g.fillRect(55, -125, 45, 170);
          g.fillRect(-100, -160, 95, 35);
          g.fillRect(25, -150, 75, 25);
          g.strokeStyle = "#b49ac2";
          g.lineWidth = 4;
          for (const dx of [-78, 78]) {
            g.beginPath();
            g.moveTo(dx, -95);
            g.lineTo(dx + 8, -55);
            g.lineTo(dx - 6, -25);
            g.stroke();
          }
          g.fillStyle = "#45394f";
          g.fillRect(-30, 45, 55, 26);
        }
        g.restore();
      }
    }
    if (stage >= 4) {
      for (let i = 0; i < 10; i++) {
        const x = 380 + i * 290,
          y = i % 2 ? H - 350 : 350;
        g.save();
        g.translate(x, y);
        if (stage === 4) {
          g.strokeStyle = "#172b1f";
          g.lineWidth = 22;
          g.beginPath();
          g.moveTo(-80, 80);
          g.quadraticCurveTo(0, -150, 80, 40);
          g.stroke();
          for (let n = 0; n < 4; n++) {
            g.fillStyle = n % 2 ? "#51744e" : "#3c603f";
            g.beginPath();
            g.ellipse(
              -70 + n * 45,
              -30 - (n % 2) * 40,
              55,
              24,
              n * 0.9,
              0,
              TAU,
            );
            g.fill();
          }
        } else if (stage === 5) {
          g.fillStyle = "#202225";
          g.fillRect(-80, -100, 160, 190);
          g.fillStyle = "#887961";
          g.fillRect(-100, -110, 200, 25);
          g.fillStyle = "#c5a36b";
          for (let n = 0; n < 4; n++) g.fillRect(-65 + n * 38, -80, 18, 130);
        } else if (stage === 6) {
          g.fillStyle = "#193a48";
          g.beginPath();
          g.ellipse(0, 0, 130, 80, 0, 0, TAU);
          g.fill();
          g.strokeStyle = "#88b8bd";
          g.lineWidth = 7;
          g.stroke();
          g.fillStyle = "#8d9b91";
          g.fillRect(-30, -90, 60, 110);
          g.fillStyle = "#bfc2a6";
          g.fillRect(-50, -90, 100, 18);
        } else {
          g.fillStyle = "#b5a178";
          g.beginPath();
          g.moveTo(-50, 70);
          g.lineTo(-35, -110);
          g.lineTo(0, -150);
          g.lineTo(35, -110);
          g.lineTo(50, 70);
          g.closePath();
          g.fill();
          g.strokeStyle = "#5e503d";
          g.lineWidth = 8;
          g.stroke();
          g.fillStyle = "#6f5d41";
          g.fillRect(-15, -65, 30, 85);
        }
        g.restore();
      }
    }
    for (const hazard of arena.hazards) {
      g.save();
      g.translate(hazard.x, hazard.y);
      if (hazard.kind === "arc") {
        g.fillStyle = "#74659b35";
        g.fillRect(
          -hazard.length / 2,
          -hazard.width / 2,
          hazard.length,
          hazard.width,
        );
        g.strokeStyle = "#aea0c060";
        g.lineWidth = 4;
        g.strokeRect(
          -hazard.length / 2,
          -hazard.width / 2,
          hazard.length,
          hazard.width,
        );
      } else {
        g.fillStyle = { lava: "#a64b2d", ice: "#658c9c", rift: "#0b0d18" }[
          hazard.kind
        ];
        g.beginPath();
        g.arc(0, 0, hazard.r, 0, TAU);
        g.fill();
        g.strokeStyle = { lava: "#da9560", ice: "#b0d0da", rift: "#9b7da6" }[
          hazard.kind
        ];
        g.lineWidth = 7;
        g.stroke();
        for (let i = 0; i < 12; i++) {
          const a = (i * TAU) / 12,
            r = hazard.r * 0.6;
          g.strokeStyle =
            hazard.kind === "lava"
              ? "#efb86566"
              : hazard.kind === "ice"
                ? "#d5ebee55"
                : "#a382ac55";
          g.lineWidth = 3;
          g.beginPath();
          g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          g.lineTo(Math.cos(a + 0.3) * r * 0.5, Math.sin(a + 0.3) * r * 0.5);
          g.stroke();
        }
      }
      g.restore();
    }
    for (const [x, y] of [
      [190, 190],
      [W - 190, 190],
      [190, H - 190],
      [W - 190, H - 190],
    ]) {
      g.fillStyle = "#0e111b";
      g.fillRect(x - 42, y - 42, 84, 84);
      g.strokeStyle = arena.accent;
      g.lineWidth = 5;
      g.strokeRect(x - 32, y - 32, 64, 64);
      g.fillStyle = arena.accent;
      g.fillRect(x - 10, y - 10, 20, 20);
    }
    const glow = g.createRadialGradient(CX, CY, 200, CX, CY, 1350);
    glow.addColorStop(0, arena.accent + "12");
    glow.addColorStop(1, "#00000040");
    g.fillStyle = glow;
    g.fillRect(150, 150, W - 300, H - 300);
    floorCache = { stage, canvas };
    floorCaches.set(stage, floorCache);
    if (floorCaches.size > 3) {
      const oldest = floorCaches.keys().next().value;
      floorCaches.get(oldest).canvas.width = 1;
      floorCaches.delete(oldest);
    }
    return floorCache;
  }
  function floor(stage, time, phase, view = { x: CX, y: CY, w: W, h: H }) {
    const cache = floorCache?.stage === stage ? floorCache : buildFloor(stage),
      x = Math.max(0, view.x - view.w / 2),
      y = Math.max(0, view.y - view.h / 2),
      right = Math.min(W, view.x + view.w / 2),
      bottom = Math.min(H, view.y + view.h / 2);
    if (right > x && bottom > y)
      c.drawImage(
        cache.canvas,
        x * 0.5,
        y * 0.5,
        (right - x) * 0.5,
        (bottom - y) * 0.5,
        x,
        y,
        right - x,
        bottom - y,
      );
    if (stage === 2) {
      const phaseTime = time % 8;
      for (const z of ARENAS[stage].hazards) {
        c.fillStyle =
          phaseTime > 6.6
            ? "#c4b5e766"
            : phaseTime > 5.8
              ? "#e5c88c33"
              : "#00000000";
        c.fillRect(z.x - z.length / 2, z.y - z.width / 2, z.length, z.width);
      }
    }
  }
  function player(p, time) {
    const k = KITS[p.kit],
      base = p.baseKit || "swordsman",
      color = k.color,
      a = p.aim || 0,
      walk = Math.sin(time * 10) * (p.moving ? 4 : 0);
    c.save();
    c.translate(p.x, p.y);
    ellipse(0, 11, 21, 8, "#080a1266");
    if (p.dead || p.down) {
      const fall =
        p.fallenAt == null
          ? 1
          : Math.max(0, Math.min(1, (time - p.fallenAt) / 0.45));
      const side = String(p.id || "a").charCodeAt(0) % 2 ? 1 : -1;
      ellipse(0, 12, 38, 12, "#080d1980");
      c.save();
      c.rotate(side * 1.35 * (1 - Math.pow(1 - fall, 3)));
      if (p.dead) c.globalAlpha = 0.58;
      else c.scale(1, 1 + Math.sin(time * 2.4) * 0.015);
      polygon(
        [
          [-17, -19],
          [16, -21],
          [24, 20],
          [-21, 18],
        ],
        p.color || "#7e8296",
        "#293141",
      );
      line(-6, 6, -12, 27, "#263141", 9);
      line(7, 6, 15, 24, "#2b3545", 9);
      line(-12, 26, -18, 28, "#131b27", 7);
      line(15, 24, 21, 26, "#131b27", 7);
      polygon(
        [
          [-14, -23],
          [14, -23],
          [18, 6],
          [0, 15],
          [-16, 5],
        ],
        base === "defender"
          ? "#607c85"
          : base === "magician"
            ? "#686b8a"
            : "#75696d",
        "#a3b2bd",
      );
      line(-12, -15, -23, 1, "#94a2af", 7);
      line(-23, 1, -17, 15, "#c7b5a4", 6);
      line(12, -15, 22, -4, "#8494a3", 7);
      line(22, -4, 13, 8, "#c7b5a4", 6);
      ellipse(0, -34, 11, 13, "#cbb7a8");
      if (base === "magician")
        polygon(
          [
            [-17, -36],
            [0, -61],
            [18, -35],
          ],
          "#626c8d",
          "#9daac9",
        );
      else if (base === "defender") {
        ellipse(0, -39, 13, 10, "#8a9baa");
        line(-8, -35, 8, -35, "#293345", 3);
      } else
        polygon(
          [
            [-12, -35],
            [-8, -49],
            [8, -47],
            [13, -36],
          ],
          "#514953",
        );
      line(-7, -31, -3, -30, "#67554f", 2);
      line(3, -30, 7, -31, "#67554f", 2);
      line(-12, 5, 12, 5, "#382c2e", 5);
      ellipse(0, 5, 3, 3, "#c6b082");
      c.restore();
      c.save();
      c.translate(side * 34, 22);
      c.rotate(-0.35);
      if (base === "defender")
        polygon(
          [
            [-9, -18],
            [13, -16],
            [17, 8],
            [0, 22],
            [-15, 7],
          ],
          "#546f7e",
          color,
        );
      else {
        line(-20, 0, 28, 0, base === "magician" ? "#b2a183" : "#abb8c8", 4);
        if (base === "magician") ellipse(28, 0, 6, 7, color);
        else line(-10, -7, -10, 7, "#bca77e", 3);
      }
      c.restore();
      if (p.down) {
        c.strokeStyle = "#b2d3ce77";
        c.lineWidth = 2;
        c.beginPath();
        c.ellipse(0, 13, 44, 20, 0, 0, TAU);
        c.stroke();
      }
      c.restore();
      return;
    }
    line(-7, 3, -10, 22 + walk, "#202735", 8);
    line(7, 3, 10, 22 - walk, "#202735", 8);
    polygon(
      [
        [-15, -20],
        [15, -20],
        [22, 20],
        [0, 12],
        [-22, 20],
      ],
      p.color || "#8d6d65",
    );
    polygon(
      [
        [-15, -23],
        [15, -23],
        [18, 5],
        [0, 15],
        [-18, 5],
      ],
      base === "defender"
        ? "#536d76"
        : base === "magician"
          ? "#626181"
          : "#665d60",
      "#a9b2bd",
    );
    // Shoulder plates, belt and boots give the small silhouette a clear build.
    polygon(
      [
        [-17, -23],
        [-7, -26],
        [-5, -14],
        [-20, -11],
      ],
      "#8c99a7",
      "#333b49",
    );
    polygon(
      [
        [17, -23],
        [7, -26],
        [5, -14],
        [20, -11],
      ],
      "#73818f",
      "#333b49",
    );
    line(-13, 6, 13, 6, "#382d2b", 5);
    polygon(
      [
        [-3, 3],
        [3, 3],
        [3, 9],
        [-3, 9],
      ],
      "#bc9b67",
    );
    line(-10, 22 + walk, -15, 23 + walk, "#171d28", 7);
    line(10, 22 - walk, 15, 23 - walk, "#171d28", 7);
    line(0, -17, 0, 1, color, 2);
    ellipse(0, -30, 11, 13, "#cbb7a8");
    if (base === "magician") {
      polygon(
        [
          [-18, -29],
          [1, -56],
          [17, -29],
        ],
        "#5d6482",
        "#a7accb",
      );
      line(-17, -29, 17, -29, "#9ea5bd", 3);
    } else if (base === "defender") {
      ellipse(0, -34, 13, 11, "#8794a3");
      line(-9, -31, 9, -31, "#2e3444", 3);
    } else {
      polygon(
        [
          [-12, -29],
          [-10, -44],
          [8, -45],
          [14, -33],
          [2, -37],
        ],
        "#4f4650",
      );
      line(-6, -31, -3, -31, "#47434c", 2);
      line(4, -31, 7, -31, "#47434c", 2);
    }
    const swing =
      p.castUntil > time ? Math.sin((p.castUntil - time) * 15) * 0.25 : 0;
    const hx = Math.cos(a + swing) * 25,
      hy = -11 + Math.sin(a + swing) * 25;
    line(-12, -15, hx, hy, "#a3aab5", 6);
    line(12, -15, hx + 3, hy + 3, "#a3aab5", 6);
    c.save();
    c.translate(hx, hy);
    c.rotate(a);
    if (p.kit === "defender") {
      polygon(
        [
          [-6, -20],
          [18, -13],
          [22, 6],
          [4, 25],
          [-10, 7],
        ],
        "#587f82",
        color,
      );
      line(3, -11, 3, 13, "#d1e0ce", 3);
    } else if (k.ranged) {
      line(-12, 0, 35, 0, "#a4a9bb", 4);
      ellipse(35, 0, 6, 7, color);
    } else if (p.kit === "eclipse") {
      line(-10, 0, 43, 0, "#8b8da5", 4);
      c.strokeStyle = color;
      c.lineWidth = 4;
      c.beginPath();
      c.arc(30, 12, 26, -2.1, -0.1);
      c.stroke();
    } else {
      line(-10, 0, 8, 0, "#b49c78", 5);
      line(7, -9, 7, 9, color, 3);
      polygon(
        [
          [11, -4],
          [57, 0],
          [11, 4],
        ],
        "#d9e1e7",
        color,
      );
    }
    c.restore();
    if (p.guard) {
      c.strokeStyle = color + "99";
      c.lineWidth = 4;
      c.beginPath();
      c.arc(0, -8, 35, a - 0.8, a + 0.8);
      c.stroke();
    }
    if (p.shield > 0) {
      c.strokeStyle = color + "55";
      c.lineWidth = 1.5;
      c.beginPath();
      c.ellipse(0, -9, 28, 36, 0, 0, TAU);
      c.stroke();
    }
    c.restore();
  }
  function boss(b, time) {
    if (b) drawBossDesign(c, { line, ellipse, polygon }, b, time);
  }
  function warning(z, time, dodgeKeys = "Q / E") {
    const progress = Math.max(
        0,
        Math.min(1, 1 - (z.at - time) / (z.warn || 1)),
      ),
      color = z.dodgeOnly ? "#ff6679" : z.color || "#ffc88c";
    c.save();
    c.fillStyle = z.dodgeOnly
      ? "#e43b5733"
      : z.warningOnly
        ? "#e7a15c12"
        : (z.color || "#d87769") + "30";
    c.strokeStyle = color;
    c.lineWidth = z.dodgeOnly ? 4 : 2.5;
    if (z.shape === "donut") {
      c.save();
      for (const s of z.safes || [{ x: z.safeX, y: z.safeY, r: z.safeR }]) {
        c.beginPath();
        c.rect(140, 180, W - 280, H - 340);
        c.moveTo(s.x + s.r, s.y);
        c.arc(s.x, s.y, s.r, 0, TAU, true);
        c.clip("evenodd");
      }
      c.fillRect(140, 180, W - 280, H - 340);
      c.restore();
      c.strokeStyle = "#9dcfbc";
      for (const s of z.safes || [{ x: z.safeX, y: z.safeY, r: z.safeR }]) {
        c.beginPath();
        c.arc(s.x, s.y, s.r, 0, TAU);
        c.stroke();
      }
    } else if (z.shape === "beam") {
      c.translate(z.x, z.y);
      c.rotate(z.angle);
      c.fillRect(-z.length / 2, -z.width / 2, z.length, z.width);
      c.strokeRect(-z.length / 2, -z.width / 2, z.length, z.width);
      c.fillStyle = "#e5a99e40";
      c.fillRect(-z.length / 2, -2, z.length * progress, 4);
    } else if (z.shape === "cone") {
      c.beginPath();
      c.moveTo(z.x, z.y);
      c.arc(
        z.x,
        z.y,
        z.r,
        z.angle - (z.spread || 0.7),
        z.angle + (z.spread || 0.7),
      );
      c.closePath();
      c.fill();
      c.stroke();
    } else {
      c.beginPath();
      c.arc(z.x, z.y, z.r, 0, TAU);
      c.fill();
      c.stroke();
      c.beginPath();
      c.lineWidth = 4;
      c.arc(z.x, z.y, z.r * 0.82, -Math.PI / 2, -Math.PI / 2 + progress * TAU);
      c.stroke();
    }
    if (z.dodgeOnly) {
      text("DODGE · " + dodgeKeys, z.x, z.y - z.r - 16, 14, "#ffe4dc");
      text(Math.max(0, z.at - time).toFixed(1), z.x, z.y + 5, 14, "#ffe4dc");
    }
    c.restore();
  }
  function objective(o, time, interact = "F", player = null) {
    if (o.done) return;
    const color = o.realm === 2 ? "#e5c88c" : "#b5bcf2";
    c.save();
    c.translate(o.x, o.y);
    const nearby =
      player &&
      (player.realm || 0) === o.realm &&
      Math.hypot(player.x - o.x, player.y - o.y) < 115;
    if (o.active === false && o.kind !== "portal") c.globalAlpha *= 0.4;
    if (o.active && o.kind !== "obstacle") {
      c.strokeStyle = nearby ? "#e2eeb9" : "#c6e9aa99";
      c.lineWidth = nearby ? 3 : 1.5;
      c.beginPath();
      c.ellipse(0, 15, 48, 20, 0, 0, TAU);
      c.stroke();
      polygon(
        [
          [-5, -106],
          [5, -106],
          [0, -98],
        ],
        "#c6e9aacc",
      );
    }
    ellipse(0, 17, 45, 14, "#080d2266");
    if (
      drawTrialObject(c, { line, ellipse, polygon, text }, o, time) ||
      drawObjectiveDesign(c, { line, ellipse, polygon, text }, o, time)
    ) {
      // Each machine, memory lock and seal has its own construction.
    } else if (o.kind === "portal") {
      ellipse(0, -17, 40, 65, "#15152e");
      c.strokeStyle = o.to === 2 ? "#e1be83" : "#a6a4ec";
      c.lineWidth = 5;
      c.beginPath();
      c.ellipse(0, -17, 40, 65, 0, 0, TAU);
      c.stroke();
      for (let i = 0; i < 3; i++) {
        c.strokeStyle = color + "55";
        c.lineWidth = 2;
        c.beginPath();
        c.ellipse(0, -17, 18 + i * 5, 42, Math.sin(time + i) * 0.3, 0, TAU);
        c.stroke();
      }
      text(
        nearby
          ? o.to === 0
            ? interact + " · RETURN"
            : interact + " · ENTER"
          : o.to === 0
            ? "RETURN"
            : o.to === 1
              ? "GARDEN PORTAL"
              : "GLASS PORTAL",
        0,
        68,
        12,
        color,
      );
    } else if (["rift-crystal", "ice-lock", "seal"].includes(o.kind)) {
      const col =
        o.active === false ? "#596477" : o.kind === "seal" ? "#f1d286" : color;
      polygon(
        [
          [-20, 10],
          [-24, -35],
          [0, -66],
          [24, -35],
          [20, 10],
          [0, 25],
        ],
        col,
        "#e0e4ee",
      );
      line(0, -60, 0, 20, "#ffffff77", 3);
      if (o.active) {
        ellipse(0, -28, 7, 14, "#fff0c8");
      }
      if (o.maxHp > 1) {
        c.fillStyle = "#141b29";
        c.fillRect(-30, 35, 60, 5);
        c.fillStyle = col;
        c.fillRect(-30, 35, (60 * o.hp) / o.maxHp, 5);
      }
    } else if (o.kind === "obstacle") {
      polygon(
        [
          [-o.r, 35],
          [-o.r * 0.5, -o.r],
          [o.r * 0.55, -o.r * 0.7],
          [o.r, 20],
          [o.r * 0.4, o.r * 0.6],
        ],
        o.realm === 1 ? "#46527a" : "#716046",
        "#a7a2ad",
      );
    } else if (o.kind === "root-heart") {
      for (let i = 0; i < 5; i++) {
        const a = (i * TAU) / 5;
        line(0, 0, Math.cos(a) * 55, Math.sin(a) * 50, "#5d7851", 12);
      }
      ellipse(0, -15, 24, 35, "#a87578");
      ellipse(0, -15, 10, 20, "#dec184");
    } else if (o.kind === "burning-seed") {
      ellipse(0, -12, 20, 24, "#e09a56");
      polygon(
        [
          [-17, -15],
          [0, -70],
          [18, -20],
        ],
        "#f4c37b",
      );
      text(
        nearby ? interact + " · TAKE SEED" : "BURNING SEED",
        0,
        45,
        11,
        "#ebce9e",
      );
    } else {
      polygon(
        [
          [-42, -30],
          [42, -30],
          [50, 30],
          [-50, 30],
        ],
        "#435363",
        "#a4abb5",
      );
      if (o.kind === "vent" || o.kind === "drain") {
        for (let i = 0; i < 5; i++)
          line(-32 + i * 16, -20, -32 + i * 16, 20, "#18212d", 6);
      } else if (o.kind === "anchor") {
        polygon(
          [
            [-18, -28],
            [0, -90],
            [18, -28],
          ],
          "#c4ac86",
        );
      } else {
        ellipse(0, 0, 22, 22, o.active ? "#c8e0ae" : "#56546e");
        text(String(o.order + 1), 0, 5, 15, "#252c3a");
      }
    }
    if (!["portal", "obstacle", "burning-seed"].includes(o.kind)) {
      text(
        o.label +
          (o.kind === "rift-crystal"
            ? ""
            : " " + (o.order !== undefined ? o.order + 1 : o.index || "")),
        0,
        -82,
        11,
        o.active === false ? "#9babbc" : "#dbebcc",
      );
      if (nearby && ["vent", "drain", "root-heart"].includes(o.kind))
        text(
          interact + " · " + (o.kind === "root-heart" ? "DELIVER" : "HOLD"),
          0,
          72,
          11,
          "#e4efd3",
        );
    }
    if (o.progress > 0) {
      c.strokeStyle = "#b9e1ac";
      c.lineWidth = 4;
      c.beginPath();
      c.arc(
        0,
        0,
        55,
        -Math.PI / 2,
        -Math.PI / 2 +
          Math.min(
            1,
            o.progress /
              (o.workRequired ||
                (o.kind === "drain" ? 4 : o.kind === "vent" ? 1.8 : 2)),
          ) *
            TAU,
      );
      c.stroke();
    }
    c.restore();
  }
  function minion(e, time, color) {
    c.save();
    c.translate(e.x, e.y);
    ellipse(0, 15, 22, 8, "#080b2066");
    if (e.type === "ember-guard") {
      const gait = Math.sin(time * 8) * 4;
      line(-9, 0, -15, 26 + gait, "#473436", 9);
      line(9, 0, 15, 26 - gait, "#473436", 9);
      polygon(
        [
          [-18, -29],
          [18, -29],
          [25, 9],
          [-25, 9],
        ],
        "#58373b",
        "#aa6652",
      );
      polygon(
        [
          [-13, -32],
          [-12, -52],
          [12, -52],
          [15, -32],
        ],
        "#251f29",
        "#b4a38a",
      );
      line(-9, -40, 9, -40, color, 3);
      line(21, -14, 39, 8, "#a49b86", 6);
      polygon(
        [
          [38, -25],
          [46, 14],
          [33, 11],
        ],
        color,
      );
    } else if (e.type === "storm-mote") {
      const spin = time * 1.7;
      ellipse(0, -8, 14, 22, color);
      for (let i = 0; i < 3; i++) {
        const angle = spin + (i * TAU) / 3,
          x = Math.cos(angle) * 33,
          y = Math.sin(angle) * 24 - 8;
        line(0, -8, x, y, "#929b84", 3);
        polygon(
          [
            [x - 8, y - 9],
            [x + 8, y - 9],
            [x + 8, y + 9],
            [x - 8, y + 9],
          ],
          "#343c46",
          color,
        );
      }
    } else if (e.type === "sand-shade") {
      c.translate(0, Math.sin(time * 3) * 4);
      polygon(
        [
          [-17, -36],
          [17, -36],
          [29, 29],
          [0, 17],
          [-29, 29],
        ],
        "#77664e",
        "#bea67b",
      );
      ellipse(0, -30, 10, 14, "#211f2a");
      line(-6, -31, 6, -31, color, 2);
      for (const side of [-1, 1])
        polygon(
          [
            [side * 25, -25],
            [side * 36, 0],
            [side * 26, 17],
            [side * 29, -1],
          ],
          "#e1cea3",
        );
    } else if (e.type === "crystal") {
      polygon(
        [
          [-19, 10],
          [-23, -24],
          [0, -49],
          [23, -24],
          [19, 10],
          [0, 25],
        ],
        "#739eaf",
        color,
      );
      line(0, -44, 0, 20, "#d3eaf0", 3);
    } else if (e.type === "sporeling") {
      for (const side of [-1, 1]) {
        line(side * 13, 0, side * 28, 25, "#55704b", 6);
        line(side * 15, -10, side * 32, -20, "#71845a", 5);
      }
      ellipse(0, -8, 21, 30, "#536c4c");
      ellipse(0, -30, 28, 13, "#bc8c89");
      ellipse(-7, -11, 3, 5, "#e4d6a4");
      ellipse(7, -11, 3, 5, "#e4d6a4");
    } else if (e.type === "drone") {
      ellipse(0, 14, 29, 10, "#847866");
      polygon(
        [
          [-20, -14],
          [20, -14],
          [27, 12],
          [-27, 12],
        ],
        "#555b64",
        color,
      );
      for (const x of [-32, 32]) {
        ellipse(x, -16, 19, 5, "#b4aa94");
        line(x, -16, x, 8, "#767d88", 4);
      }
      ellipse(0, -3, 6, 6, "#e6b16b");
    } else if (e.type === "reef-guard") {
      polygon(
        [
          [-24, 13],
          [-16, -30],
          [0, -42],
          [16, -30],
          [24, 13],
          [0, 24],
        ],
        "#477f8b",
        color,
      );
      polygon(
        [
          [-15, -15],
          [-40, -25],
          [-24, 13],
        ],
        "#87b3ba",
      );
      polygon(
        [
          [15, -15],
          [40, -25],
          [24, 13],
        ],
        "#87b3ba",
      );
      ellipse(-7, -20, 3, 5, "#dedbb1");
      ellipse(7, -20, 3, 5, "#dedbb1");
    } else if (e.type === "rift-hound") {
      for (const side of [-1, 1]) {
        line(
          side * 14,
          0,
          side * 26,
          22 + Math.sin(time * 8) * 4,
          "#695a83",
          7,
        );
        polygon(
          [
            [side * 12, -20],
            [side * 28, -48],
            [side * 26, -10],
          ],
          "#b3a2c7",
        );
      }
      ellipse(0, -9, 24, 26, "#443c60");
      polygon(
        [
          [-15, -15],
          [0, 4],
          [15, -15],
          [0, 13],
        ],
        "#b3a5c1",
      );
      line(-12, -21, -4, -20, "#e9c39f", 3);
      line(4, -20, 12, -21, "#e9c39f", 3);
    } else {
      line(-9, 5, -13, 27 + Math.sin(time * 9) * 3, "#3c4553", 7);
      line(9, 5, 13, 27 - Math.sin(time * 9) * 3, "#3c4553", 7);
      polygon(
        [
          [-20, -25],
          [20, -25],
          [24, 12],
          [0, 20],
          [-24, 12],
        ],
        "#596374",
        color,
      );
      ellipse(0, -32, 13, 14, "#323c50");
      line(-7, -33, 7, -33, color, 3);
      line(-20, -12, -31, 8, "#8191a0", 6);
      line(20, -12, 34, 5, "#8191a0", 6);
      polygon(
        [
          [34, -16],
          [42, 13],
          [29, 8],
        ],
        color,
      );
    }
    c.fillStyle = "#111827";
    c.fillRect(-22, 38, 44, 4);
    c.fillStyle = color;
    c.fillRect(-22, 38, (44 * e.hp) / e.maxHp, 4);
    c.restore();
  }
  function carrier(p, time) {
    if (!p.carried || p.down || p.dead) return;
    c.save();
    c.translate(p.x, p.y);
    const color = p.carrierKind === "seed" ? "#ffc47a" : "#b4e9ee";
    c.strokeStyle = color + "bb";
    c.lineWidth = 2;
    c.setLineDash([5, 5]);
    c.beginPath();
    c.ellipse(0, 13, 32, 13, 0, 0, TAU);
    c.stroke();
    c.setLineDash([]);
    const lift = Math.sin(time * 3) * 3;
    polygon(
      [
        [-8, -91 + lift],
        [0, -105 + lift],
        [8, -91 + lift],
        [0, -80 + lift],
      ],
      color,
      "#233846",
    );
    line(0, -78, 0, -65, color + "88", 2);
    text(
      p.carrierLabel
        ? p.carrierLabel + " CARRIER"
        : p.carrierKind === "seed"
          ? "SEED CARRIER"
          : "CRYSTALS × " + p.carried,
      0,
      -116 + lift,
      10,
      color,
    );
    c.restore();
  }
  function cinematic(scene, progress) {
    if (!["phase", "transformation"].includes(scene.kind)) return;
    c.save();
    c.translate(scene.x ?? CX, scene.y ?? CY);
    c.globalAlpha = Math.max(0, Math.sin(Math.PI * progress)) * 0.7;
    c.globalCompositeOperation = "lighter";
    drawTransformation(c, { line, ellipse, polygon }, scene, progress);
    c.restore();
  }
  return {
    floor,
    prepareFloor: buildFloor,
    cinematic,
    carrier,
    objective,
    minion,
    player,
    boss,
    warning,
    line,
    ellipse,
    polygon,
    text,
    texture,
  };
}
