import { TRACK_Y, WEAPONS, ITEM_INFO, POWERS } from "./rail-shared.js";
export function createArt(c) {
  const ellipse = (x, y, rx, ry, color) => {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, 7);
    c.fill();
  };
  const line = (x, y, X, Y, col, w = 2) => {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(X, Y);
    c.stroke();
  };
  const box = (x, y, w, h, col, border) => {
    c.fillStyle = col;
    c.fillRect(x, y, w, h);
    if (border) {
      c.strokeStyle = border;
      c.lineWidth = 2;
      c.strokeRect(x, y, w, h);
    }
  };
  const text = (
    s,
    x,
    y,
    size = 10,
    col = "#d7c6a0",
    align = "center",
    font = "Arial",
  ) => {
    c.font = `${size}px ${font}`;
    c.textAlign = align;
    c.fillStyle = col;
    c.fillText(s, x, y);
  };
  function ground(world, cam, t) {
    const left = cam.x - cam.w / 2 - 200,
      right = cam.x + cam.w / 2 + 200;
    c.fillStyle = "#927759";
    c.fillRect(left, 0, right - left, 1080);
    const gradient = c.createLinearGradient(0, 0, 0, 1080);
    const palette = [
      ["#8b7260", "#a08261", "#736a55"],
      ["#3a5d56", "#627e69", "#354e4b"],
      ["#3f5064", "#647080", "#283e51"],
    ][world.visualStage || 0];
    gradient.addColorStop(0, palette[0]);
    gradient.addColorStop(0.4, palette[1]);
    gradient.addColorStop(1, palette[2]);
    c.fillStyle = gradient;
    c.fillRect(left, 0, right - left, 1080);
    for (const s of world.stations) {
      const palettes = [
        "#64826920",
        "#e0a76725",
        "#62796d38",
        "#5d656d33",
        "#34584f44",
        "#43595844",
      ];
      c.fillStyle = palettes[s.index];
      c.fillRect(s.x - 760, 0, 1520, 1080);
      if (s.biome === "marsh") {
        for (let i = 0; i < 5; i++) {
          ellipse(
            s.x - 600 + i * 320,
            70 + (i % 2) * 780,
            150,
            45,
            "#395c5e44",
          );
          ellipse(
            s.x - 600 + i * 320,
            70 + (i % 2) * 780,
            125,
            32,
            "#73928b33",
          );
        }
      }
    }
    for (let i = Math.floor(left / 40); i < right / 40; i++) {
      for (let j = 0; j < 26; j++) {
        const n =
          Math.abs(Math.sin(i * 127.1 + j * 311.7 + world.seed) * 43758.5453) %
          1;
        const x = i * 40 + n * 29,
          y = j * 43 + n * 19;
        c.fillStyle = n > 0.5 ? "#c3a78035" : "#3e51432e";
        c.fillRect(x, y, n * 9 + 2, 2);
        if (n > 0.95) {
          line(x, y, x - 4, y - 8, "#686e493f", 1);
          line(x, y, x + 5, y - 6, "#686e493f", 1);
        }
      }
    }
    if (world.visualStage === 2) {
      box(left, 548, right - left, 220, "#1d3542");
      for (let x = Math.floor(left / 115) * 115; x < right; x += 115) {
        line(x, 550, x - 25, 755, "#374c58", 18);
        line(x, 550, x + 90, 755, "#61717b", 5);
      }
      box(left, 598, right - left, 103, "#53616a");
    }
    // Ballast, old ties, paired steel rails, and telegraph cables.
    box(left, 605, right - left, 90, "#5b5950");
    for (let x = Math.floor(left / 27) * 27; x < right; x += 27) {
      box(x, 612, 12, 76, "#493d34", "#5f5141");
      box(x + 1, 616, 10, 2, "#84705a");
    }
    for (const y of [627, 674]) {
      box(left, y, right - left, 5, "#333f42");
      box(left, y, right - left, 2, "#a9aaa0");
    }
    for (let x = Math.floor(left / 330) * 330; x < right + 330; x += 330) {
      line(x, 465, x, 554, "#3f3932", 7);
      line(x - 23, 479, x + 23, 479, "#4f4334", 5);
      ellipse(x, 556, 15, 5, "#263b3925");
      line(x - 330, 475, x, 479, "#343c3b", 1);
      line(x - 330, 482, x, 486, "#343c3b", 1);
    }
    for (const s of world.stations)
      if (Math.abs(s.x - cam.x) < cam.w / 2 + 600) {
        box(s.x - 430, 568, 850, 27, "#897259", "#564c40");
        for (let x = s.x - 425; x < s.x + 420; x += 22)
          line(x, 570, x, 593, "#594b3e", 1);
        line(s.x - 280, 565, s.x - 280, 508, "#4e4336", 6);
        box(s.x - 365, 487, 170, 35, "#293e3f", "#ba9e70");
        text(s.name.toUpperCase(), s.x - 280, 508, 11, "#e5d3a7");
      }
  }
  function building(b, t) {
    ellipse(b.x + b.w * 0.55, b.y + b.h + 14, b.w * 0.58, 18, "#21302c35");
    box(b.x - 4, b.y - 4, b.w + 8, b.h + 8, "#423f34");
    box(b.x + 10, b.y + 10, b.w - 20, b.h - 20, "#927451");
    for (let y = b.y + 18; y < b.y + b.h - 10; y += 16)
      line(b.x + 12, y, b.x + b.w - 12, y, "#634f3b70", 1);
    box(b.x, b.y, 12, b.h, b.color);
    box(b.x + b.w - 12, b.y, 12, b.h, b.color);
    box(b.x, b.y, b.w, 15, b.color);
    const door = 65,
      part = (b.w - door) / 2;
    if (b.y < 650) {
      box(b.x, b.y + b.h - 13, part, 13, b.color);
      box(b.x + part + door, b.y + b.h - 13, part, 13, b.color);
    } else {
      box(b.x, b.y, part, 14, b.color);
      box(b.x + part + door, b.y, part, 14, b.color);
      box(b.x, b.y + b.h - 13, b.w, 13, b.color);
    }
    // Back roof section leaves the room readable and visibly enterable.
    box(b.x - 8, b.y - 15, b.w + 16, 37, "#434f4e", "#253b39");
    for (let x = b.x - 4; x < b.x + b.w + 10; x += 16)
      line(x, b.y - 12, x + 5, b.y + 18, "#697370", 2);
    line(b.x - 9, b.y - 15, b.x + b.w + 9, b.y - 15, "#9b9b7f", 2);
    box(b.x + b.w / 2 - 55, b.y + 28, 110, 23, "#2c3f3c", "#baa273");
    text(
      {
        saloon: "DUST & SPIRITS",
        store: "GENERAL SUPPLIES",
        clinic: "MERCY CLINIC",
        chapel: "SAINTS CHAPEL",
        workshop: "IRON & STEAM",
      }[b.type],
      b.x + b.w / 2,
      b.y + 43,
      8,
      "#e0cda5",
    );
    if (b.type === "clinic") {
      box(b.x + b.w - 43, b.y + 65, 23, 50, "#d2c4aa", "#6b715f");
      box(b.x + b.w - 39, b.y + 69, 15, 9, "#eee3cb");
      box(b.x + b.w - 35, b.y + 89, 8, 3, "#a6604e");
      box(b.x + b.w - 32, b.y + 86, 3, 9, "#a6604e");
    }
    if (b.type === "saloon") {
      for (let i = 0; i < 3; i++) {
        ellipse(b.x + 130, b.y + 80 + i * 25, 8, 7, "#4d392b");
        line(
          b.x + 130,
          b.y + 80 + i * 25,
          b.x + 135,
          b.y + 90 + i * 25,
          "#332f26",
          2,
        );
      }
      box(b.x + 155, b.y + 55, 18, 85, "#56442f", "#a38a61");
      for (let i = 0; i < 4; i++)
        box(b.x + 160, b.y + 58 + i * 18, 5, 11, ["#63866e", "#986549"][i % 2]);
    }
    if (b.type === "chapel") {
      line(b.x + b.w - 35, b.y + 66, b.x + b.w - 35, b.y + 105, "#d1b785", 6);
      line(b.x + b.w - 48, b.y + 79, b.x + b.w - 22, b.y + 79, "#d1b785", 6);
    }
    ellipse(b.x + 18, b.y + b.h - 20, 20, 20, "#e5bd6b15");
    box(b.x + 13, b.y + b.h - 28, 8, 12, "#cfad6a", "#514c39");
  }
  function prop(p) {
    c.save();
    c.translate(p.x, p.y);
    ellipse(4, 9, 19, 8, "#26352e25");
    if (p.type === "grave") {
      box(-12, -18, 24, 26, "#7c8b7d", "#3b5148");
      ellipse(0, -18, 12, 9, "#7c8b7d");
      line(0, -20, 0, -5, "#c3bfa1", 2);
      line(-5, -15, 5, -15, "#c3bfa1", 2);
    } else if (p.type === "deadtree") {
      line(0, 8, -3, -48, "#494b3d", 10);
      line(-2, -21, -23, -38, "#494b3d", 6);
      line(-2, -33, 17, -49, "#494b3d", 5);
      line(-13, -30, -14, -49, "#494b3d", 4);
    } else if (p.type === "reeds") {
      for (let i = 0; i < 8; i++) {
        line(-14 + i * 4, 9, -18 + i * 5, -20 - (i % 3) * 9, "#536b4a", 2);
        line(
          -18 + i * 5,
          -20 - (i % 3) * 9,
          -18 + i * 5,
          -30 - (i % 3) * 9,
          "#9c9363",
          4,
        );
      }
    } else if (p.type === "obelisk") {
      c.fillStyle = "#586d65";
      c.beginPath();
      c.moveTo(-10, 10);
      c.lineTo(-8, -40);
      c.lineTo(0, -55);
      c.lineTo(8, -40);
      c.lineTo(10, 10);
      c.closePath();
      c.fill();
      line(0, -39, 0, 2, "#a0ba9b", 2);
      ellipse(0, -20, 3, 5, "#b5c7a0");
    } else if (p.type === "wagon" || p.type === "minecart") {
      box(
        -25,
        -16,
        50,
        30,
        p.type === "minecart" ? "#556864" : "#8c6d4c",
        "#35473f",
      );
      for (const x of [-18, 18])
        for (const y of [-17, 17]) ellipse(x, y, 6, 6, "#35433c");
      if (p.type === "minecart") {
        for (let i = 0; i < 5; i++)
          ellipse(-15 + i * 8, -5 - (i % 2) * 5, 8, 6, "#7a8e8b");
      } else {
        line(-20, -12, 20, -12, "#c2a674", 2);
        line(-25, 0, -50, -9, "#725b3f", 4);
      }
    } else if (p.type === "ore") {
      ellipse(0, -4, 23, 16, "#657a78");
      for (let i = 0; i < 5; i++)
        ellipse(-14 + i * 7, -4 - (i % 2) * 7, 4, 5, "#a2beb4");
    } else if (p.type === "cactus") {
      line(0, 8, 0, -34, "#3b6551", 12);
      line(-15, -6, 0, -6, "#3b6551", 9);
      line(-15, -6, -15, -20, "#3b6551", 8);
      line(0, -18, 14, -18, "#3b6551", 8);
      line(14, -18, 14, -30, "#3b6551", 7);
      line(0, 0, 0, -29, "#7c9563", 2);
    } else if (p.type === "rock") {
      c.fillStyle = "#727b72";
      c.beginPath();
      c.moveTo(-15, 7);
      c.lineTo(-18, -7);
      c.lineTo(-4, -21);
      c.lineTo(19, -15);
      c.lineTo(28, 5);
      c.closePath();
      c.fill();
      line(-4, -18, 8, -8, "#a7a791", 3);
    } else if (p.type === "barrel") {
      ellipse(0, 0, 14, 19, "#674f36");
      line(-12, -8, 12, -8, "#a2a48b", 4);
      line(-13, 8, 13, 8, "#a2a48b", 4);
      ellipse(0, -16, 13, 5, "#92744e");
    } else if (p.type === "crate" || p.type === "cabinet") {
      box(-14, -13, 31, 30, "#7b6243", "#494735");
      line(-10, -9, 13, 13, "#b5986a", 3);
      line(13, -9, -10, 13, "#b5986a", 3);
    } else if (p.type === "table") {
      box(0, 0, p.w, p.h, "#584435", "#af9167");
      box(3, 3, p.w - 6, 3, "#9b7953");
      ellipse(12, 12, 6, 4, "#c5b38c");
    } else {
      line(-12, 4, 12, -5, "#c2b99b", 4);
      line(-10, -8, 10, 8, "#c2b99b", 3);
      ellipse(1, -4, 5, 6, "#d1c3a4");
    }
    c.restore();
  }
  function train(t, time) {
    const x = t.x,
      y = TRACK_Y;
    ellipse(x, y + 44, 245, 40, "#142a2a55");
    for (const car of [-155, -18, 150]) {
      for (const side of [-1, 1])
        for (const w of [-45, 40]) {
          ellipse(x + car + w, y + side * 46, 15, 12, "#202d2c");
          ellipse(x + car + w, y + side * 47, 7, 6, "#7d8270");
          if (t.moving)
            line(
              x + car + w - 9,
              y + side * 47 + Math.sin(time * 12) * 4,
              x + car + w + 9,
              y + side * 47 - Math.sin(time * 12) * 4,
              "#b8b192",
              2,
            );
        }
    }
    box(x - 226, y - 42, 145, 84, "#2c4444", "#182e30");
    box(x - 218, y - 34, 129, 68, "#8b7050", "#b49a6a");
    for (let i = 0; i < 7; i++)
      line(x - 214 + i * 19, y - 30, x - 214 + i * 19, y + 30, "#5c4b38", 2);
    box(x - 190, y - 22, 34, 28, "#786747", "#c1a675");
    box(x - 145, y + 5, 42, 23, "#466c62", "#a8b38c");
    line(x - 82, y, x - 70, y, "#b1a581", 10);
    box(x - 70, y - 45, 116, 90, "#33484a", "#1b3032");
    box(x - 61, y - 36, 98, 72, "#253636");
    for (let i = 0; i < 19; i++) {
      const cx = x - 54 + (i % 5) * 19,
        cy = y - 27 + Math.floor(i / 5) * 17;
      ellipse(cx, cy, 12, 9, i % 3 ? "#455056" : "#68716b");
    }
    line(x + 47, y, x + 58, y, "#b1a581", 11);
    box(x + 56, y - 47, 72, 94, "#294d4c", "#172e30");
    box(x + 64, y - 35, 56, 70, "#345a54", "#927a4e");
    for (const side of [-1, 1])
      box(x + 66, y + side * 27 - 7, 48, 14, "#e1a963", "#bb8a4f");
    box(x + 85, y - 18, 30, 36, "#273b37", "#a58b57");
    ellipse(x + 101, y, 9, 11, "#f5bc65");
    const boiler = c.createLinearGradient(0, y - 39, 0, y + 39);
    boiler.addColorStop(0, "#739085");
    boiler.addColorStop(0.5, "#385b55");
    boiler.addColorStop(1, "#213c3c");
    box(x + 128, y - 36, 88, 72, boiler, "#172f30");
    for (const z of [138, 175, 208]) {
      box(x + z, y - 36, 6, 72, "#ae9c6c");
      for (const yy of [-29, 29]) ellipse(x + z + 3, y + yy, 2, 2, "#e5c790");
    }
    ellipse(x + 191, y, 19, 22, "#263b39");
    ellipse(x + 191, y, 12, 15, "#485f52");
    box(x + 214, y - 25, 13, 50, "#263b39", "#9c966f");
    for (let i = 0; i < 5; i++)
      line(x + 226, y - 28 + i * 14, x + 247, y - 17 + i * 8, "#384640", 3);
    ellipse(x + 224, y, 7, 10, "#fff3be");
    for (const side of [-1, 1]) {
      ellipse(x + 121, y + side * 43, 6, 7, "#efc578");
      ellipse(x + 121, y + side * 43, 18, 20, "#f4c77315");
    }
    if (t.moving) {
      for (let i = 0; i < 7; i++) {
        const age = (time * 0.6 + i * 0.17) % 1;
        c.globalAlpha = (1 - age) * 0.2;
        ellipse(
          x + 190 - age * 230,
          y - 17 - age * 110,
          12 + age * 28,
          10 + age * 24,
          "#c8c7af",
        );
      }
      c.globalAlpha = 1;
    }
    if (t.fire > 0) {
      for (let i = 0; i < 8; i++) {
        const fx = x + 70 + i * 6,
          fy = y - 38 + Math.sin(time * 16 + i) * 9;
        ellipse(fx, fy, 8, 18, "#e47f3b");
        ellipse(fx, fy + 6, 4, 9, "#f5ca71");
      }
    }
  }
  function gun(kind, x, y, a, flash = false) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    line(-3, 2, 13, 2, "#7b5034", 7);
    line(
      5,
      0,
      kind === "revolver" ? 23 : kind === "shotgun" ? 36 : 42,
      0,
      "#343d3e",
      5,
    );
    line(5, -2, kind === "revolver" ? 22 : 40, -2, "#aab2a3", 1.5);
    if (kind === "revolver") ellipse(6, 0, 6, 6, "#65736f");
    if (kind === "shotgun") line(10, 4, 35, 4, "#525c57", 4);
    if (flash) {
      c.fillStyle = "#ffe1a0";
      c.beginPath();
      c.moveTo(25, -2);
      c.lineTo(55, -11);
      c.lineTo(43, 0);
      c.lineTo(57, 9);
      c.closePath();
      c.fill();
    }
    c.restore();
  }
  function person(p, time) {
    c.save();
    c.translate(p.x, p.y);
    const a = p.aim || 0,
      walk = Math.sin(time * 11 + (p.x + p.y) * 0.01) * 4;
    ellipse(0, 9, p.down ? 22 : 16, p.down ? 9 : 8, "#172b2a55");
    if (p.dead) {
      line(-14, 2, 12, 7, "#675a4b", 9);
      c.restore();
      return;
    }
    if (p.down) {
      c.rotate(-0.8);
      ellipse(0, 0, 18, 10, p.color);
      ellipse(18, -4, 8, 8, "#bba07c");
      line(-15, -6, -29, -10, "#354544", 7);
      line(-13, 6, -29, 10, "#354544", 7);
      c.restore();
      return;
    }
    line(-6, 1, -7, 14 + walk, "#2c3839", 7);
    line(6, 1, 7, 14 - walk, "#2c3839", 7);
    box(-12, -20, 24, 25, p.color, "#263b39");
    box(-13, -20, 26, 7, "#3b4a44");
    line(0, -14, 0, 4, "#c6ac77", 2);
    ellipse(0, -24, 10, 11, "#c5a67f");
    ellipse(0, -30, 18, 5, "#3e493f");
    ellipse(0, -35, 11, 8, "#536054");
    line(-8, -38, 8, -38, "#b59b65", 2);
    const hx = Math.cos(a) * 19,
      hy = -10 + Math.sin(a) * 19;
    line(-7, -13, hx, hy, p.color, 7);
    line(7, -13, hx + 3, hy + 5, p.color, 7);
    ellipse(hx, hy, 4, 4, "#c5a67f");
    gun(p.weapon, hx, hy, a, p.shot > WEAPONS[p.weapon].cooldown - 0.06);
    c.restore();
  }
  function battleBoss(e, time) {
    c.save();
    c.translate(e.x, e.y);
    ellipse(0, 20, 90, 28, "#13242b66");
    if (e.type === "rider") {
      for (const side of [-1, 1]) {
        line(-40, 12, -57 + Math.sin(time * 12) * 12, 40 * side, "#35342f", 13);
        line(43, 12, 56 - Math.sin(time * 12) * 12, 40 * side, "#35342f", 13);
      }
      ellipse(0, 10, 66, 28, "#66544a");
      ellipse(63, -2, 24, 31, "#796253");
      line(63, -24, 56, -44, "#3b3833", 10);
      line(72, -24, 81, -41, "#3b3833", 8);
      ellipse(74, -10, 4, 3, "#efba78");
      box(-24, -36, 50, 52, "#354a4e", "#c6a36e");
      box(-19, -31, 40, 34, "#5d6462");
      for (let i = 0; i < 3; i++) box(-14, -25 + i * 10, 29, 3, "#bd9a62");
      ellipse(1, -51, 17, 17, "#bc9c73");
      ellipse(1, -63, 35, 7, "#2e3b3e");
      box(-20, -76, 40, 14, "#465251", "#b09971");
      line(-21, -21, -48, -6, "#a78a66", 11);
      line(21, -21, 47, -7, "#a78a66", 11);
      for (let y = -15; y < 10; y += 7) line(35, y, 89, y, "#505c5d", 5);
      ellipse(88, -3, 8, 16, "#b5a37b");
    } else if (e.type === "mire") {
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + Math.sin(time * 0.8) * 0.12,
          r = 90 + Math.sin(time * 2 + i) * 15;
        c.strokeStyle = i % 2 ? "#547b69" : "#6b8f70";
        c.lineWidth = 14;
        c.beginPath();
        c.moveTo(Math.cos(a) * 25, Math.sin(a) * 20);
        c.quadraticCurveTo(
          Math.cos(a + 0.4) * r * 0.8,
          Math.sin(a + 0.4) * r * 0.7,
          Math.cos(a) * r,
          Math.sin(a) * r * 0.6,
        );
        c.stroke();
      }
      ellipse(0, -15, 58, 65, "#294f48");
      ellipse(0, -18, 44, 51, "#63846b");
      ellipse(0, -8, 28, 33, "#c1b67a");
      ellipse(0, -8, 18, 25, "#b6d7a0");
      ellipse(0, -8, 9, 18, "#314f47");
      for (const x of [-25, 25]) {
        ellipse(x, -42, 12, 14, "#c9c18a");
        ellipse(x, -42, 5, 8, "#314f47");
      }
      line(-26, 24, 25, 24, "#29443d", 8);
    } else {
      for (const y of [-45, 45])
        for (let x = -70; x <= 70; x += 35) {
          ellipse(x, y, 17, 15, "#24313f");
          ellipse(x, y, 8, 8, "#8c91a9");
        }
      box(-100, -40, 200, 80, "#34495b", "#aaa6c7");
      for (let x = -85; x < 75; x += 35) {
        box(x, -37, 9, 74, "#687787");
        ellipse(x + 4, -28, 3, 3, "#d4c7b4");
        ellipse(x + 4, 28, 3, 3, "#d4c7b4");
      }
      box(70, -29, 42, 58, "#6c667c", "#b5a3c9");
      ellipse(104, 0, 15, 22, "#c8a7ed");
      ellipse(104, 0, 7, 13, "#f4ddff");
      for (const x of [-63, 0, 57]) {
        ellipse(x, 0, 19, 26, "#1c3646");
        ellipse(x, 0, 11, 18, "#9b8bd2");
        line(x - 5, -17, x + 6, 17, "#d3c3f7", 3);
      }
      box(-31, -61, 60, 30, "#394a58", "#b4a4c3");
      line(-12, -56, -22, -88, "#778193", 10);
      line(12, -56, 22, -88, "#778193", 10);
      for (let i = 0; i < 4; i++)
        ellipse(-20 - i * 14, -90 - i * 7, 12 + i * 5, 9 + i * 4, "#b5a8d421");
    }
    c.restore();
  }
  function battleTrain(t, time) {
    const x = t.x,
      y = TRACK_Y;
    ellipse(x - 150, y + 58, 420, 40, "#162b2c55");
    box(x - 555, y - 65, 770, 130, "#30484b", "#152e33");
    for (let i = 0; i < 39; i++)
      line(x - 552 + i * 20, y - 60, x - 552 + i * 20, y + 60, "#57716a", 1);
    line(x - 550, y - 65, x + 205, y - 65, "#b3a078", 4);
    line(x - 550, y + 65, x + 205, y + 65, "#b3a078", 4);
    for (const offset of [-475, -320]) {
      for (const yy of [-48, 48])
        for (const xx of [-42, 42]) {
          ellipse(x + offset + xx, y + yy, 15, 12, "#263536");
          ellipse(x + offset + xx, y + yy, 7, 6, "#879480");
        }
      box(x + offset - 68, y - 44, 136, 88, "#253f44", "#9b926c");
      box(x + offset - 60, y - 35, 120, 70, "#695844");
      for (let i = 0; i < 6; i++)
        line(
          x + offset - 57 + i * 20,
          y - 33,
          x + offset - 57 + i * 20,
          y + 33,
          "#95805d",
          1,
        );
      for (const xx of [-55, 55])
        for (const yy of [-34, 34])
          ellipse(x + offset + xx, y + yy, 3, 3, "#b2a279");
    }
    box(x - 509, y - 23, 65, 44, "#455f58", "#b0b68a");
    box(x - 485, y - 14, 16, 27, "#c6b889");
    box(x - 492, y - 5, 30, 9, "#c6b889");
    box(x - 360, y - 30, 63, 59, "#364c50", "#c8aa6d");
    for (let i = 0; i < 5; i++) box(x - 350 + i * 10, y - 20, 5, 40, "#c4a267");
    train(t, time);
    for (const off of [-500, -340, -175, 0, 155]) {
      ellipse(x + off, y + 58, 4, 4, "#f2c77e");
      ellipse(x + off, y + 58, 14, 12, "#f2c77e18");
    }
  }
  function enemy(e, time) {
    if (e.boss) {
      battleBoss(e, time);
      return;
    }
    if (e.type === "outlaw" && Math.abs(e.y - TRACK_Y) > 75) {
      c.save();
      c.translate(e.x, e.y + 16);
      ellipse(0, 2, 30, 13, "#615446");
      ellipse(26, -6, 12, 16, "#786550");
      for (const x of [-20, 20]) {
        line(x, 5, x - 8, 25 + Math.sin(time * 12 + x) * 6, "#3e4137", 5);
        line(x, 5, x + 6, 23 - Math.sin(time * 12 + x) * 6, "#3e4137", 5);
      }
      c.restore();
    }
    c.save();
    c.translate(e.x, e.y);
    const a = e.angle || 0,
      w = Math.sin(time * 9 + e.x) * 4;
    ellipse(
      0,
      12,
      e.maxHp > 500 ? 55 : 20,
      e.maxHp > 500 ? 22 : 9,
      "#12272a55",
    );
    if (e.type === "hound") {
      c.rotate(a);
      ellipse(0, 0, 24, 11, "#59594e");
      ellipse(20, -2, 11, 9, "#7d7562");
      line(-12, -6, -20, -13 + w, "#4b4d43", 5);
      line(-12, 6, -20, 13 - w, "#4b4d43", 5);
      line(12, -6, 6, -15 - w, "#4b4d43", 5);
      line(12, 6, 6, 15 + w, "#4b4d43", 5);
      line(-20, 0, -35, -7, "#514e43", 5);
      ellipse(24, -5, 2, 2, "#edbc6b");
    } else if (e.type === "marshal") {
      for (const side of [-1, 1]) {
        line(-12, side * 10, -48, side * (28 + w), "#394c4b", 12);
        line(10, side * 10, 48, side * (28 - w), "#394c4b", 12);
        ellipse(-48, side * (28 + w), 11, 8, "#9e9471");
        ellipse(48, side * (28 - w), 11, 8, "#9e9471");
      }
      box(-30, -30, 60, 60, "#677267", "#263c3b");
      box(-24, -25, 48, 47, "#384e4b", "#c6a56c");
      for (let i = 0; i < 3; i++)
        line(-15, -12 + i * 12, 15, -12 + i * 12, "#cf9e5f", 4);
      ellipse(0, -40, 15, 15, "#353f3c");
      line(-24, -41, 24, -41, "#ad9571", 7);
      ellipse(-6, -41, 3, 2, "#e89a57");
      ellipse(6, -41, 3, 2, "#e89a57");
    } else if (e.type === "bellkeeper") {
      const float = Math.sin(time * 2) * 7;
      c.translate(0, float);
      c.fillStyle = "#253d3a";
      c.beginPath();
      c.moveTo(0, -64);
      c.bezierCurveTo(-48, -42, -34, 20, -53, 38);
      c.lineTo(0, 20);
      c.lineTo(53, 38);
      c.bezierCurveTo(34, 20, 48, -42, 0, -64);
      c.fill();
      line(-20, -41, -36, -61, "#bda774", 7);
      line(20, -41, 36, -61, "#bda774", 7);
      ellipse(0, -35, 19, 24, "#b8b493");
      ellipse(-7, -39, 5, 7, "#162c2b");
      ellipse(7, -39, 5, 7, "#162c2b");
      line(-6, -24, 6, -24, "#364a43", 4);
      line(-25, -12, -58, 7, "#435b50", 12);
      line(25, -12, 58, 7, "#435b50", 12);
      line(57, -39, 57, 45, "#9c8357", 5);
      box(46, -36, 22, 21, "#aa9c68", "#d5c18a");
      ellipse(57, -17, 15, 4, "#c6b57b");
      for (let i = 0; i < 5; i++) {
        const ang = time + i * 1.25;
        ellipse(Math.cos(ang) * 67, Math.sin(ang) * 38, 4, 4, "#b7dcb39a");
      }
    } else if (e.type === "barricade") {
      box(-35, -20, 70, 40, "#624e36", "#c3a877");
      line(-30, -15, 30, 15, "#a48a60", 6);
    } else {
      const brute = e.type === "brute",
        scale = brute ? 1.5 : 1;
      c.scale(scale, scale);
      line(-7, 0, -8, 14 + w, "#37413b", 7);
      line(7, 0, 8, 14 - w, "#37413b", 7);
      box(
        -13,
        -23,
        26,
        29,
        e.type === "outlaw" ? "#665d70" : brute ? "#767466" : "#626c4d",
        "#394638",
      );
      line(-12, -15, -21, 1 + w, "#819373", 7);
      line(12, -15, 22, 2 - w, "#819373", 7);
      ellipse(0, -29, 11, 12, e.type === "outlaw" ? "#b39b76" : "#a6ae83");
      ellipse(-4, -30, 2, 2, "#d1a56b");
      ellipse(5, -30, 2, 2, "#d1a56b");
      if (e.type === "outlaw") {
        ellipse(0, -38, 19, 5, "#4d464c");
        box(-11, -43, 22, 8, "#5c5058");
        gun("rifle", 17, -5, a);
      }
      if (brute) {
        box(-18, -19, 36, 15, "#4d5e5b", "#8d967b");
        line(-18, -10, 18, -10, "#afb69c", 2);
      }
    }
    c.restore();
  }
  function item(q, t) {
    if (POWERS[q.type]) {
      const power = POWERS[q.type],
        y = q.y + Math.sin(t * 3 + q.x) * 4;
      c.save();
      c.translate(q.x, y);
      c.shadowColor = power.color;
      c.shadowBlur = 17;
      ellipse(0, 0, 23, 23, power.color + "30");
      c.fillStyle = "#18313a";
      c.strokeStyle = power.color;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(0, -17);
      c.lineTo(17, 0);
      c.lineTo(0, 17);
      c.lineTo(-17, 0);
      c.closePath();
      c.fill();
      c.stroke();
      text(
        {
          overdrive: "»",
          piercing: "↗",
          shock: "ϟ",
          barrier: "◇",
          repair: "+",
        }[q.type],
        0,
        6,
        22,
        power.color,
      );
      c.restore();
      return;
    }

    const y = q.y + Math.sin(t * 2 + q.x) * 2;
    c.save();
    c.translate(q.x, y);
    ellipse(0, 9, 13, 5, "#233b352b");
    const color = ITEM_INFO[q.type]?.color || "#d1b27c";
    ellipse(0, 0, 21, 21, color + "15");
    if (q.type === "coal") {
      box(-11, -9, 22, 20, "#8f795c", "#c2ac80");
      for (let i = 0; i < 4; i++)
        ellipse(-6 + i * 4, -6 - (i % 2) * 4, 5, 5, "#37454a");
    } else if (q.type === "ammo") {
      box(-12, -8, 24, 17, "#746244", "#bd9e64");
      for (let i = 0; i < 4; i++) {
        box(-8 + i * 5, -6, 3, 11, "#d8b465");
        box(-8 + i * 5, -8, 3, 3, "#8d604b");
      }
    } else if (q.type === "scrap") {
      c.strokeStyle = "#acb8ad";
      c.lineWidth = 5;
      c.beginPath();
      c.arc(0, 0, 8, 0, 7);
      c.stroke();
      line(-12, -12, 12, 12, "#677e7c", 4);
    } else if (q.type === "medkit") {
      box(-12, -9, 24, 19, "#d0bea0", "#6f6f5b");
      box(-3, -6, 6, 13, "#a65b50");
      box(-7, -2, 14, 5, "#a65b50");
    } else if (q.type === "money") {
      ellipse(0, 0, 11, 13, "#ae9360");
      text("$", 0, 5, 14, "#ead39d");
    } else {
      gun(q.type, -11, 0, -0.3);
    }
    if (q.cost) text("$" + q.cost, 0, -19, 10, "#ead3a1");
    c.restore();
  }
  return {
    ground,
    building,
    prop,
    train: battleTrain,
    person,
    enemy,
    item,
    ellipse,
    line,
    box,
    text,
    gun,
  };
}
