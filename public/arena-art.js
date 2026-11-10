import { W, H, CX, CY, MAPS as ARENAS, PLAYER_RADIUS } from "./ring-shared.js";
const TAU = Math.PI * 2;
export function createArenaArt(c) {
  let floorCache = null;
  const floorCaches = new Map();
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

  function obstacles(index, time) {
    for (const o of ARENAS[index].obstacles) {
      c.save();
      c.translate(o.x, o.y);
      c.fillStyle = "#050c1460";
      if (o.shape === "circle") {
        c.beginPath();
        c.ellipse(0, 13, o.r + 7, o.r * 0.5, 0, 0, TAU);
        c.fill();
        c.fillStyle = [
          "#403138",
          "#466477",
          "#3b3c4e",
          "#3d3447",
          "#3b503c",
          "#514a3c",
          "#3c626b",
          "#6b5c40",
        ][index];
        c.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i * TAU) / 8,
            x = Math.cos(a) * o.r,
            y = Math.sin(a) * o.r;
          i ? c.lineTo(x, y) : c.moveTo(x, y);
        }
        c.closePath();
        c.fill();
        c.strokeStyle = ARENAS[index].accent + "aa";
        c.lineWidth = 3;
        c.stroke();
        c.strokeStyle = "#ffffff15";
        c.lineWidth = 4;
        c.beginPath();
        c.arc(0, 0, o.r - 7, Math.PI, Math.PI * 1.8);
        c.stroke();
        c.fillStyle = ARENAS[index].accent + "40";
        c.beginPath();
        c.arc(0, 0, o.r * 0.38, 0, TAU);
        c.fill();
        if (index === 0) {
          c.strokeStyle = "#e9a47899";
          c.lineWidth = 5;
          for (let i = -1; i <= 1; i++) {
            c.beginPath();
            c.moveTo(-o.r * 0.48, i * 18);
            c.lineTo(o.r * 0.48, i * 18);
            c.stroke();
          }
        }
        if (index === 1 || index === 7) {
          c.strokeStyle = ARENAS[index].accent;
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(-o.r * 0.5, o.r * 0.3);
          c.lineTo(0, -o.r * 0.65);
          c.lineTo(o.r * 0.5, o.r * 0.3);
          c.stroke();
        }
      } else {
        c.fillRect(-o.w / 2 - 4, -o.h / 2 + 7, o.w + 8, o.h + 7);
        c.fillStyle = index === 4 ? "#415b3f" : "#49505a";
        c.fillRect(-o.w / 2, -o.h / 2, o.w, o.h);
        c.strokeStyle = ARENAS[index].accent + "88";
        c.lineWidth = 3;
        c.strokeRect(-o.w / 2, -o.h / 2, o.w, o.h);
        c.fillStyle = "#ffffff12";
        c.fillRect(-o.w / 2 + 5, -o.h / 2 + 5, o.w - 10, 5);
        c.fillStyle = "#050b183b";
        c.fillRect(-o.w / 2 + 5, o.h / 2 - 12, o.w - 10, 7);
        c.strokeStyle = "#9c9f9233";
        c.lineWidth = 2;
        for (let x = -o.w / 2 + 17; x < o.w / 2; x += 24) {
          c.beginPath();
          c.moveTo(x, -o.h / 2 + 12);
          c.lineTo(x, o.h / 2 - 12);
          c.stroke();
        }
      }
      c.restore();
    }
  }
  function player(p, time, me = false, alpha = 1) {
    const vx = (p.mx || 0) + (p.kx || 0),
      vy = (p.my || 0) + (p.ky || 0),
      speed = Math.hypot(vx, vy);
    c.save();
    c.globalAlpha *= alpha;
    if (speed > 130) {
      c.strokeStyle = p.color + "44";
      c.lineWidth = PLAYER_RADIUS * 1.1;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(p.x, p.y);
      c.lineTo(p.x - vx * 0.07, p.y - vy * 0.07);
      c.stroke();
    }
    c.translate(p.x, p.y);
    c.fillStyle = "#03091466";
    c.beginPath();
    c.ellipse(0, 9, 29, 25, 0, 0, TAU);
    c.fill();
    if (me) {
      c.strokeStyle = "#f2dbac99";
      c.lineWidth = 2;
      c.beginPath();
      c.arc(0, 0, 34, 0, TAU);
      c.stroke();
    }
    c.fillStyle = p.color;
    c.beginPath();
    c.arc(0, 0, PLAYER_RADIUS, 0, TAU);
    c.fill();
    c.strokeStyle = "#0b152b99";
    c.lineWidth = 3;
    c.stroke();
    c.fillStyle = "#ffffff22";
    c.beginPath();
    c.ellipse(-7, -9, 13, 9, -0.4, 0, TAU);
    c.fill();
    c.strokeStyle = "#19223477";
    c.lineWidth = 4;
    c.beginPath();
    c.arc(0, 0, 21, 0.1, Math.PI * 0.8);
    c.stroke();
    const angle = Math.atan2(p.hy ?? -1, p.hx ?? 0);
    c.save();
    c.rotate(angle);
    c.fillStyle = "#182130b3";
    c.beginPath();
    c.moveTo(14, -6);
    c.lineTo(23, 0);
    c.lineTo(14, 6);
    c.closePath();
    c.fill();
    c.restore();
    c.fillStyle = "#2b3040";
    c.beginPath();
    c.arc(-1, -2, 6, 0, TAU);
    c.fill();
    c.fillStyle = "#f5dab7";
    c.beginPath();
    c.arc(-1, -2, 2, 0, TAU);
    c.fill();
    if (p.spawnUntil > time) {
      c.strokeStyle = "#cce7e099";
      c.lineWidth = 1.5;
      c.setLineDash([5, 6]);
      c.beginPath();
      c.arc(0, 0, 39, 0, TAU);
      c.stroke();
      c.setLineDash([]);
    }
    c.restore();
  }
  function mine(m, time, owned = false, color = "#edb679", ghost = false) {
    c.save();
    c.translate(m.x, m.y);
    c.globalAlpha = ghost ? 0.35 : 1;
    c.fillStyle = "#060e196b";
    c.beginPath();
    c.ellipse(0, 7, 22, 12, 0, 0, TAU);
    c.fill();
    c.fillStyle = "#19212d";
    c.beginPath();
    c.arc(0, 0, 18, 0, TAU);
    c.fill();
    c.strokeStyle = owned ? color : "#c89465";
    c.lineWidth = 2;
    c.stroke();
    for (let i = 0; i < 4; i++) {
      const a = (i * TAU) / 4;
      c.fillStyle = "#9f9b87";
      c.beginPath();
      c.arc(Math.cos(a) * 13, Math.sin(a) * 13, 2, 0, TAU);
      c.fill();
    }
    c.fillStyle = m.armedAt > time ? "#645c4d" : "#e8ac69";
    c.beginPath();
    c.arc(0, 0, 6, 0, TAU);
    c.fill();
    c.strokeStyle = owned ? color + "88" : "#d89a5d77";
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(
      0,
      0,
      23,
      -Math.PI / 2,
      -Math.PI / 2 +
        TAU * Math.min(1, Math.max(0, 1 - (m.armedAt - time) / 0.65)),
    );
    c.stroke();
    c.restore();
  }
  return { floor, obstacles, player, mine };
}
