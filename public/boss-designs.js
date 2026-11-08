import { BOSS_PALETTES } from "./boss-shared.js";
const TAU = Math.PI * 2;

// Separate constructions, not a shared body with an elemental overlay.
export function drawBossDesign(c, a, b, time) {
  const p = BOSS_PALETTES[b.id],
    speed = Math.min(1, Math.hypot(b.vx || 0, b.vy || 0) / 180),
    gait = Math.sin(time * 7) * speed,
    cast = Math.max(0, Math.min(1, ((b.actionUntil || 0) - time) / 1.4)),
    pulse = Math.sin(time * 2),
    stage = Math.max(0, (b.phase || 1) - 1),
    { line, ellipse, polygon } = a;
  c.save();
  c.translate(b.x, b.y);
  if (b.fallen) {
    c.rotate(b.fallen * 1.3);
    c.globalAlpha *= 1 - b.fallen * 0.65;
  }
  ellipse(0, 34, b.id === "iron" ? 139 : 83, 24, "#04080b88");
  if (b.id === "ember") {
    // A narrow, one-armed knight carrying an oversized furnace sword.
    c.rotate(gait * 0.025 - cast * 0.09);
    if (stage)
      for (let i = 0; i < stage + 2; i++)
        polygon(
          [
            [-18 + i * 12, -84],
            [-12 + i * 12, -128 - stage * 12],
            [2 + i * 12, -79],
          ],
          p.core + "aa",
        );
    polygon(
      [
        [-26, -80],
        [-67, 75],
        [-7, 49],
        [19, 78],
        [34, -75],
      ],
      "#49252b",
      "#a34d42",
    );
    for (const s of [-1, 1]) {
      line(s * 17, 8, s * 25, 43 + gait * s * 10, p.dark, 21);
      polygon(
        [
          [s * 13, 28 + gait * s * 10],
          [s * 34, 28 + gait * s * 10],
          [s * 38, 61 + gait * s * 10],
          [s * 9, 61 + gait * s * 10],
        ],
        p.plate,
        p.edge,
      );
      polygon(
        [
          [s * 9, 60 + gait * s * 10],
          [s * 38, 60 + gait * s * 10],
          [s * 45, 72 + gait * s * 10],
          [s * 8, 72 + gait * s * 10],
        ],
        p.dark,
        p.bone,
      );
    }
    polygon(
      [
        [-31, -79],
        [20, -86],
        [40, -29],
        [22, 21],
        [-28, 16],
        [-40, -31],
      ],
      p.plate,
      p.edge,
    );
    for (let i = 0; i < 5; i++)
      line(-24, -54 + i * 13, 22, -62 + i * 13, p.dark, 7);
    for (let i = 0; i < 3; i++)
      line(-9, -48 + i * 16, 12, -51 + i * 16, p.core, 3);
    polygon(
      [
        [-43, -77],
        [-18, -93],
        [-15, -64],
        [-53, -45],
      ],
      p.dark,
      p.bone,
    );
    line(-36, -52, -52, -3, p.plate, 17);
    polygon(
      [
        [-60, -6],
        [-36, -7],
        [-43, 18],
        [-66, 22],
      ],
      p.dark,
      p.edge,
    );
    polygon(
      [
        [-19, -93],
        [-14, -126],
        [12, -132],
        [26, -105],
        [17, -82],
        [-13, -78],
      ],
      p.dark,
      p.edge,
    );
    line(-14, -104, 18, -107, p.core, 4);
    polygon(
      [
        [0, -131],
        [-12, -159],
        [14, -143],
        [25, -159],
        [20, -125],
      ],
      p.plate,
      p.bone,
    );
    // Shoulder, elbow, wrist and blade follow the attack's wind-up and release.
    c.save();
    c.translate(28, -59);
    c.rotate((b.angle || 0) - 0.6 + cast * 1.4 + Math.sin(time * 2) * 0.025);
    line(0, 0, 37, 27, p.plate, 19);
    ellipse(37, 27, 10, 10, p.bone);
    line(37, 27, 58, 51, p.dark, 15);
    line(40, 49, 77, 62, p.bone, 6);
    polygon(
      [
        [61, 48],
        [190, 10],
        [214, 18],
        [187, 42],
        [68, 64],
      ],
      p.dark,
      p.edge,
    );
    line(74, 53, 193, 24, p.core, 5);
    for (let i = 0; i < 4; i++)
      polygon(
        [
          [83 + i * 24, 45 - i * 6],
          [91 + i * 24, 36 - i * 6],
          [98 + i * 24, 41 - i * 6],
        ],
        p.core,
      );
    c.restore();
  } else if (b.id === "frost") {
    // No torso or legs: a huge hollow crown, suspended shards and orbital hands.
    c.translate(0, pulse * 7 - 18);
    for (let i = 0; i < 9 + stage; i++) {
      const angle = (i * TAU) / (9 + stage) + time * 0.12,
        x = Math.cos(angle) * 91,
        y = Math.sin(angle) * 34 + 20;
      polygon(
        [
          [x - 8, y],
          [x, y - 32 - (i % 3) * 15],
          [x + 12, y],
          [x, y + 29],
        ],
        i % 2 ? p.plate : p.edge,
        p.core,
      );
    }
    polygon(
      [
        [-70, -46],
        [-91, -116],
        [-45, -91],
        [-29, -153],
        [0, -102],
        [38, -158],
        [52, -94],
        [91, -121],
        [69, -40],
      ],
      p.plate,
      p.bone,
    );
    polygon(
      [
        [-65, -42],
        [0, -26],
        [65, -42],
        [55, -18],
        [0, -2],
        [-55, -18],
      ],
      p.dark,
      p.edge,
    );
    ellipse(0, -57, 48, 31, "#081522");
    for (let i = 0; i < 3; i++) ellipse((i - 1) * 22, -57, 3, 9, p.core);
    for (const s of [-1, 1]) {
      const x = s * (113 + cast * 28),
        y = -12 + Math.sin(time * 2 + s) * 11;
      polygon(
        [
          [x - 23, y],
          [x, y - 24],
          [x + 22, y],
          [x + 8, y + 23],
        ],
        p.plate,
        p.bone,
      );
      for (let i = 0; i < 3; i++)
        polygon(
          [
            [x + (i - 1) * 11, y + 14],
            [x + (i - 1) * 16, y + 48 + cast * 18],
            [x + (i - 1) * 11 + 7, y + 17],
          ],
          p.edge,
        );
      line(s * 63, -32, x, -4 + Math.sin(time * 2 + s) * 11, p.core + "55", 2);
    }
    polygon(
      [
        [-22, 32],
        [0, 12],
        [22, 32],
        [0, 86],
      ],
      p.edge,
      p.core,
    );
  } else if (b.id === "storm") {
    // Headless suspended turbine, three rotating containment rings and six tool arms.
    c.translate(0, -18 + Math.sin(time * 3) * 4);
    for (let i = 0; i < 3; i++) {
      c.save();
      c.rotate(time * (i % 2 ? -0.45 : 0.32) + i * 1.1);
      c.strokeStyle = p.edge;
      c.lineWidth = 8 - i;
      c.beginPath();
      c.ellipse(0, 0, 91 + i * 17, 29 + i * 14, i * 0.6, 0, TAU);
      c.stroke();
      for (const s of [-1, 1])
        polygon(
          [
            [s * (88 + i * 16), -13],
            [s * (108 + i * 16), 0],
            [s * (88 + i * 16), 13],
          ],
          p.plate,
          p.bone,
        );
      c.restore();
    }
    for (let i = 0; i < 6 + stage; i++) {
      const angle = (i * TAU) / (6 + stage) + time * 0.2,
        x = Math.cos(angle) * 96,
        y = Math.sin(angle) * 73;
      line(Math.cos(angle) * 32, Math.sin(angle) * 32, x, y, p.dark, 13);
      ellipse(x, y, 11, 11, p.plate);
      line(x, y, x * 1.38, y * 1.25, p.edge, 5);
      polygon(
        [
          [x * 1.38 - 9, y * 1.25 - 14],
          [x * 1.38 + 9, y * 1.25 - 14],
          [x * 1.38 + 9, y * 1.25 + 14],
          [x * 1.38 - 9, y * 1.25 + 14],
        ],
        p.dark,
        p.core,
      );
    }
    ellipse(0, 0, 40, 53, p.dark);
    ellipse(0, 0, 23 + cast * 8, 39, p.core);
    for (let i = 0; i < 5; i++)
      line(-27, -34 + i * 17, 27, -34 + i * 17, p.plate, 7);
    polygon(
      [
        [-16, -45],
        [0, -93],
        [16, -45],
      ],
      p.bone,
    );
    polygon(
      [
        [-16, 47],
        [0, 83],
        [16, 47],
      ],
      p.edge,
    );
  } else if (b.id === "eclipse") {
    // A doorway with an eye; disembodied hands reach around its torn edges.
    c.save();
    c.rotate(Math.sin(time * 0.7) * 0.06);
    ellipse(0, -22, 78, 112, p.dark);
    ellipse(0, -22, 58 + stage * 5, 94 + stage * 6, "#05060c");
    for (let i = 0; i < 12; i++) {
      const angle = (i * TAU) / 12,
        x = Math.cos(angle) * 80,
        y = Math.sin(angle) * 110 - 22;
      polygon(
        [
          [x, y],
          [x * 1.3, y - 18],
          [x + Math.sin(angle) * 15, y + 18],
        ],
        i % 2 ? p.plate : p.edge,
      );
    }
    for (const s of [-1, 1]) {
      const reach = cast * 36 + Math.sin(time * 2 + s) * 8;
      line(s * 50, -38, s * (121 + reach), -30, p.plate, 15);
      line(s * (121 + reach), -30, s * (99 + reach), 25, p.bone, 10);
      for (let i = 0; i < 4; i++) {
        line(
          s * (99 + reach),
          25,
          s * (84 + reach + i * 10),
          50 + i * 6,
          p.bone,
          4,
        );
        line(
          s * (84 + reach + i * 10),
          50 + i * 6,
          s * (82 + reach + i * 10),
          69 + i * 4,
          p.edge,
          3,
        );
      }
    }
    ellipse(0, -28, 45, 19, p.bone);
    ellipse(Math.sin(b.angle || 0) * 9, -28, 13, 18, p.core);
    ellipse(Math.sin(b.angle || 0) * 9, -28, 5, 17, "#080611");
    for (let i = 0; i < 5; i++)
      polygon(
        [
          [-40 + i * 20, 24],
          [-30 + i * 20, 61 + Math.sin(time + i) * 9],
          [-20 + i * 20, 24],
        ],
        p.plate,
      );
    c.restore();
  } else if (b.id === "thorn") {
    // Grounded root spider, with a breathing carnivorous flower instead of a face.
    for (let i = 0; i < 8 + stage * 2; i++) {
      const angle = (i * TAU) / (8 + stage * 2),
        flex = Math.sin(time * 2 + i) * 9,
        x = Math.cos(angle) * 100,
        y = Math.sin(angle) * 56;
      line(0, 12, x, y, p.dark, 19);
      line(x, y, x * 1.45, y + 53 + flex, p.plate, 11);
      for (let j = 0; j < 3; j++)
        polygon(
          [
            [x * (0.7 + j * 0.15), y + j * 7],
            [x * (0.7 + j * 0.15) + 12, y + j * 7 - 23],
            [x * (0.7 + j * 0.15) + 17, y + j * 7 + 6],
          ],
          p.bone,
        );
    }
    ellipse(0, 4, 62, 61, p.plate);
    for (let i = 0; i < 8; i++) {
      const angle = (i * TAU) / 8 + time * 0.05,
        open = 1 + cast * 0.35;
      c.save();
      c.translate(0, -39);
      c.rotate(angle);
      polygon(
        [
          [0, -13],
          [-27, -55 * open],
          [-10, -100 * open],
          [12, -90 * open],
          [29, -49 * open],
        ],
        i % 2 ? "#74434b" : "#a46569",
        p.dark,
      );
      line(0, -25, 0, -79 * open, p.edge, 3);
      c.restore();
    }
    ellipse(0, -39, 34 + cast * 8, 35 + cast * 12, "#110e13");
    for (let i = 0; i < 12; i++) {
      const angle = (i * TAU) / 12;
      polygon(
        [
          [Math.cos(angle) * 34, Math.sin(angle) * 34 - 39],
          [Math.cos(angle + 0.13) * 17, Math.sin(angle + 0.13) * 17 - 39],
          [Math.cos(angle + 0.25) * 34, Math.sin(angle + 0.25) * 34 - 39],
        ],
        p.bone,
      );
    }
    ellipse(0, -39, 9, 12, p.core);
  } else if (b.id === "iron") {
    // Low and wide: articulated tracks, boiler, asymmetric ram and cannon.
    for (const s of [-1, 1]) {
      c.fillStyle = p.dark;
      c.fillRect(-118, s < 0 ? -63 : 34, 236, 43);
      for (let i = 0; i < 8; i++) {
        const x = -106 + i * 30 + ((time * speed * 25) % 15);
        polygon(
          [
            [x, s < 0 ? -60 : 37],
            [x + 19, s < 0 ? -60 : 37],
            [x + 19, s < 0 ? -24 : 73],
            [x, s < 0 ? -24 : 73],
          ],
          p.plate,
          p.edge,
        );
      }
    }
    polygon(
      [
        [-99, -45],
        [76, -45],
        [119, -10],
        [104, 39],
        [-94, 39],
        [-119, 0],
      ],
      p.plate,
      p.bone,
    );
    for (let i = 0; i < 6; i++)
      line(-82 + i * 25, -36, -82 + i * 25, 28, p.dark, 6);
    ellipse(-23, -8, 42, 31, p.dark);
    ellipse(-23, -8, 25 + stage * 4, 20 + stage * 3, p.core);
    for (let i = 0; i < 5; i++)
      line(-52, -28 + i * 10, 6, -28 + i * 10, p.edge, 5);
    for (const x of [-68, -40]) {
      line(x, -42, x, -100, p.dark, 18);
      ellipse(x, -100, 13, 6, p.edge);
      ellipse(
        x + Math.sin(time * 2 + x) * 4,
        -117 - pulse * 5,
        10,
        12,
        "#5d535055",
      );
    }
    c.save();
    c.translate(40, -27);
    c.rotate(b.angle || 0);
    line(0, 0, 100 - cast * 13, 0, p.dark, 32);
    line(56, 0, 107 - cast * 13, 0, p.edge, 17);
    ellipse(111 - cast * 13, 0, 8, 15, "#0c1014");
    c.restore();
    polygon(
      [
        [-126, -24],
        [-153, -43],
        [-154, 42],
        [-126, 20],
      ],
      p.edge,
      p.dark,
    );
    for (let i = 0; i < 5; i++)
      polygon(
        [
          [-153, -37 + i * 17],
          [-181, -29 + i * 17],
          [-153, -21 + i * 17],
        ],
        p.bone,
      );
  } else if (b.id === "tide") {
    // Long swimming body with a great lateral jaw and a bell chained to its neck.
    for (let i = 10; i >= 0; i--) {
      const x = Math.sin(time * 2 - i * 0.46) * (18 + i * 4),
        y = i * 19 - 17;
      ellipse(x, y, Math.max(9, 54 + stage * 4 - i * 4), 25 - i, p.plate);
      polygon(
        [
          [x - 39 + i * 2, y],
          [x - 70 + i * 4, y + 18],
          [x - 27 + i * 2, y + 23],
        ],
        p.edge,
      );
      polygon(
        [
          [x + 39 - i * 2, y],
          [x + 70 - i * 4, y + 18],
          [x + 27 - i * 2, y + 23],
        ],
        p.dark,
        p.edge,
      );
    }
    c.translate(0, -39 + Math.sin(time * 2) * 4);
    polygon(
      [
        [-58, 9],
        [-66, -43],
        [-30, -76],
        [30, -76],
        [66, -43],
        [58, 9],
        [0, 37],
      ],
      p.plate,
      p.edge,
    );
    for (const s of [-1, 1]) {
      polygon(
        [
          [s * 38, -52],
          [s * 108, -86],
          [s * 70, -20],
        ],
        p.edge,
        p.bone,
      );
      ellipse(s * 32, -39, 7, 5, p.core);
    }
    ellipse(0, 4 + cast * 9, 43, 20 + cast * 16, "#07151d");
    for (let i = 0; i < 8; i++)
      polygon(
        [
          [-39 + i * 11, -9],
          [-34 + i * 11, 10 + cast * 10],
          [-29 + i * 11, -9],
        ],
        p.bone,
      );
    line(-36, 20, -50, 62, p.edge, 3);
    line(-50, 62, -30, 90, p.edge, 3);
    polygon(
      [
        [-42, 77],
        [-19, 77],
        [-13, 101],
        [-48, 101],
      ],
      "#9b865d",
      p.dark,
    );
    ellipse(-30, 104, 23, 5, p.bone);
  } else if (b.id === "sand") {
    // A walking hourglass with a veil and detached crescent blades, no humanoid mask.
    c.translate(Math.sin(time) * 5, Math.sin(time * 1.7) * 7 - 13);
    for (let i = 0; i < 7; i++)
      polygon(
        [
          [-57 + i * 18, -67],
          [-74 + i * 22, 91 + Math.sin(time + i) * 15],
          [-40 + i * 19, 72],
        ],
        i % 2 ? p.dark : p.plate,
      );
    polygon(
      [
        [-46, -103],
        [46, -103],
        [36, -74],
        [12, -18],
        [35, 39],
        [46, 62],
        [-46, 62],
        [-35, 39],
        [-12, -18],
        [-36, -74],
      ],
      p.edge,
      p.bone,
    );
    polygon(
      [
        [-30, -78],
        [30, -78],
        [0, -23],
      ],
      "#242030",
    );
    polygon(
      [
        [0, -13],
        [28, 40],
        [-28, 40],
      ],
      p.core,
    );
    line(0, -24, 0, 24, p.core, 2);
    line(-51, -108, 51, -108, p.bone, 9);
    line(-51, 66, 51, 66, p.bone, 9);
    for (const s of [-1, 1]) {
      line(s * 42, -96, s * 42, 54, p.dark, 6);
      c.save();
      c.translate(s * (92 + cast * 25), -16);
      c.rotate(s * (time * (0.4 + stage * 0.15) + cast));
      polygon(
        [
          [0, -70],
          [25, -46],
          [35, 15],
          [5, 73],
          [12, 13],
        ],
        p.bone,
        p.edge,
      );
      c.restore();
    }
    ellipse(0, -92, 9, 4, "#fff0bc");
  }
  if (b.shielded) {
    c.strokeStyle = p.core + "88";
    c.lineWidth = 2;
    c.setLineDash([10, 9]);
    c.beginPath();
    c.ellipse(
      0,
      -18,
      b.id === "iron" ? 166 : 156,
      b.id === "tide" ? 209 : 154,
      0,
      0,
      TAU,
    );
    c.stroke();
    c.setLineDash([]);
  }
  c.restore();
}

// These effects only run at a real phase change; combat ultimates never pause.
export function drawTransformation(c, a, scene, progress) {
  const { line, ellipse, polygon } = a,
    color = scene.color,
    id = scene.boss;
  const spread = 60 + progress * 150;
  if (id === "ember") {
    for (let i = 0; i < 7; i++)
      polygon(
        [
          [(i - 3) * 27, 38],
          [(i - 3) * 39, -110 - spread * (i % 2 ? 0.7 : 1)],
          [(i - 3) * 27 + 18, 38],
        ],
        color + "88",
      );
  } else if (id === "frost") {
    for (let i = 0; i < 9; i++) {
      const angle = (i * TAU) / 9;
      const x = Math.cos(angle) * spread,
        y = Math.sin(angle) * spread;
      polygon(
        [
          [x - 12, y],
          [x, y - 48],
          [x + 12, y],
          [x, y + 26],
        ],
        color + "66",
        color,
      );
    }
  } else if (id === "storm") {
    for (let i = 0; i < 3; i++) {
      c.strokeStyle = color;
      c.lineWidth = 3;
      c.beginPath();
      c.ellipse(0, -20, spread + i * 20, 35 + i * 18, progress * 3 + i, 0, TAU);
      c.stroke();
    }
  } else if (id === "eclipse") {
    ellipse(
      0,
      -20,
      Math.max(1, Math.sin(progress * Math.PI) * 135),
      190,
      "#06050dcc",
    );
    for (const side of [-1, 1])
      line(side * spread, -180, side * (spread * 0.6), 150, color, 4);
  } else if (id === "thorn") {
    for (let i = 0; i < 8; i++) {
      const angle = (i * TAU) / 8 + progress * 0.5;
      polygon(
        [
          [0, -20],
          [
            Math.cos(angle - 0.18) * spread,
            Math.sin(angle - 0.18) * spread - 20,
          ],
          [Math.cos(angle) * spread * 1.4, Math.sin(angle) * spread * 1.4 - 20],
          [
            Math.cos(angle + 0.18) * spread,
            Math.sin(angle + 0.18) * spread - 20,
          ],
        ],
        color + "66",
      );
    }
  } else if (id === "iron") {
    for (let i = 0; i < 6; i++) {
      const side = i % 2 ? -1 : 1,
        x = side * spread,
        y = -95 + Math.floor(i / 2) * 60;
      polygon(
        [
          [x - 19, y - 13],
          [x + 19, y - 13],
          [x + 24, y + 13],
          [x - 24, y + 13],
        ],
        "#8c8174",
        color,
      );
      line(x, y, side * 55, y, color + "77", 3);
    }
  } else if (id === "tide") {
    for (let i = 0; i < 4; i++) {
      c.strokeStyle = color;
      c.lineWidth = 5 - i;
      c.beginPath();
      c.ellipse(
        0,
        i * 28,
        spread + i * 20,
        25 + i * 8,
        Math.sin(progress * 4 + i) * 0.08,
        0,
        Math.PI,
      );
      c.stroke();
    }
  } else {
    for (let i = 0; i < 28; i++) {
      const x = Math.sin(i * 4.71) * spread,
        y = ((i * 23 + progress * 260) % 280) - 160;
      ellipse(x * (Math.abs(y) / 180 + 0.15), y, 2, 4, color);
    }
    line(-90, -145, 90, -145, color, 3);
    line(-90, 140, 90, 140, color, 3);
  }
}
