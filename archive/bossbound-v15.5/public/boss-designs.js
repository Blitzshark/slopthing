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
    { line, ellipse, polygon: flatPolygon } = a;
  const polygon = (points, fill, stroke) => {
    flatPolygon(points, fill);
    if (!stroke) return;
    c.strokeStyle = stroke;
    c.lineWidth = 1;
    c.globalAlpha *= 0.8;
    c.beginPath();
    points.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)));
    c.closePath();
    c.stroke();
    c.globalAlpha /= 0.8;
    const cx = points.reduce((v, p) => v + p[0], 0) / points.length,
      cy = points.reduce((v, p) => v + p[1], 0) / points.length;
    const [A, B] = points;
    flatPolygon(
      [
        A,
        B,
        [B[0] + (cx - B[0]) * 0.09, B[1] + (cy - B[1]) * 0.09],
        [A[0] + (cx - A[0]) * 0.09, A[1] + (cy - A[1]) * 0.09],
      ],
      "#e5e3d711",
    );
  };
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
    polygon(
      [
        [-19, -105],
        [22, -112],
        [16, -98],
        [-15, -93],
      ],
      "#080e16",
    );
    line(-13, -102, 16, -106, p.core, 2);
    line(2, -102, 4, -87, p.core, 1.5);
    polygon(
      [
        [-13, -120],
        [0, -136],
        [16, -123],
        [7, -108],
      ],
      p.plate,
      p.edge,
    );
    for (let i = 0; i < 4; i++)
      line(-28, -60 + i * 18, -18, -65 + i * 18, "#918175", 1);
    for (const side of [-1, 1]) {
      polygon(
        [
          [side * 17, 17],
          [side * 30, 24],
          [side * 29, 48],
          [side * 14, 43],
        ],
        p.dark,
        p.edge,
      );
      line(side * 19, 22, side * 24, 39, "#a39b8a", 2);
      ellipse(side * 25, 12, 5, 5, "#222931");
      ellipse(side * 25, 12, 2, 2, "#a49479");
    }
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
    ellipse(37, 27, 10, 10, p.dark);
    ellipse(37, 27, 6, 6, p.edge);
    line(24, 14, 48, 40, p.bone, 2);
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
    polygon(
      [
        [-34, -61],
        [-8, -82],
        [26, -73],
        [39, -43],
        [4, -29],
        [-27, -39],
      ],
      p.dark,
      p.edge,
    );
    polygon(
      [
        [-9, -69],
        [7, -78],
        [14, -52],
        [0, -35],
        [-8, -47],
      ],
      "#8cb8c47a",
    );
    line(0, -74, 3, -42, p.core, 2);
    for (let i = 0; i < 5; i++)
      line(-32 + i * 15, -40, -27 + i * 14, -28, p.edge, 1);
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
    polygon(
      [
        [-21, -35],
        [8, -46],
        [30, -21],
        [22, 27],
        [-5, 43],
        [-28, 17],
      ],
      p.edge,
      p.dark,
    );
    polygon(
      [
        [-9, -28],
        [9, -32],
        [15, -10],
        [7, 28],
        [-9, 24],
        [-17, -1],
      ],
      p.core,
    );
    for (let i = 0; i < 6; i++)
      line(-24 + i * 10, -30, -18 + i * 9, 28, p.dark, 3);
    for (const side of [-1, 1]) line(side * 30, -15, side * 46, 20, p.bone, 2);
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
    // A broken threshold and the pressure of something beyond it, without a cartoon face.
    ellipse(0, -20, 82, 117, "#05070d");
    for (const side of [-1, 1]) {
      polygon(
        [
          [side * 58, -115],
          [side * 91, -101],
          [side * 104, -45],
          [side * 82, 55],
          [side * 53, 94],
          [side * 59, -29],
        ],
        p.dark,
        p.edge,
      );
      for (let i = 0; i < 6; i++) {
        const y = -106 + i * 31;
        polygon(
          [
            [side * 62, y],
            [side * 89, y + 7],
            [side * 85, y + 24],
            [side * 59, y + 19],
          ],
          i % 2 ? p.plate : p.dark,
          p.edge,
        );
        line(side * 69, y + 8, side * 78, y + 12, "#a59baf44", 1);
      }
      c.strokeStyle = p.plate;
      c.lineWidth = 10;
      c.beginPath();
      c.moveTo(side * 72, -12);
      c.bezierCurveTo(
        side * (125 + cast * 15),
        -65,
        side * (152 + cast * 22),
        55,
        side * (111 + cast * 30),
        104,
      );
      c.stroke();
      for (let i = 0; i < 4; i++)
        polygon(
          [
            [side * (123 + i * 3), 15 + i * 19],
            [side * (146 + i * 2), 9 + i * 19],
            [side * (127 + i * 3), 28 + i * 18],
          ],
          p.dark,
          p.edge,
        );
    }
    polygon(
      [
        [-72, -105],
        [-40, -143],
        [4, -157],
        [49, -133],
        [79, -101],
        [47, -108],
        [8, -128],
        [-39, -116],
      ],
      p.plate,
      p.edge,
    );
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * 16,
        dy = Math.sin(time * 0.8 + i) * 8;
      line(x, -94 + dy, x * 0.3, -28, "#55436666", 1.5);
      line(x * 0.3, -28, x * 0.8, 69 + dy, "#c37db23d", 1);
    }
    polygon(
      [
        [-9, -87],
        [8, -110],
        [18, -33],
        [4, -17],
        [15, 25],
        [-4, 65],
        [-12, 16],
        [-5, -19],
      ],
      "#3f294c77",
    );
    line(2, -73, 4, -25, p.core + "77", 2);
    line(4, -25, -2, 24, p.core + "55", 1);
    for (let i = 0; i < 5; i++)
      polygon(
        [
          [-48 + i * 23, 69],
          [-57 + i * 25, 95 + (i % 2) * 15],
          [-37 + i * 24, 85],
        ],
        p.plate,
        p.edge,
      );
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
    polygon(
      [
        [-53, 30],
        [-64, -21],
        [-38, -71],
        [-5, -90],
        [38, -67],
        [61, -15],
        [49, 35],
        [0, 61],
      ],
      p.dark,
      p.edge,
    );
    for (let i = 0; i < 7; i++) {
      const angle = (i * TAU) / 7 + 0.3,
        open = 1 + cast * 0.2;
      c.save();
      c.translate(0, -28);
      c.rotate(angle);
      polygon(
        [
          [-9, -21],
          [-23, -67 * open],
          [-5, -115 * open],
          [15, -81 * open],
          [12, -18],
        ],
        i % 2 ? "#3d3334" : "#544039",
        p.edge,
      );
      polygon(
        [
          [-9, -53],
          [-28, -82],
          [-13, -74],
        ],
        p.bone,
      );
      line(0, -30, -3, -91 * open, "#7f7760", 1.5);
      c.restore();
    }
    ellipse(0, -28, 25 + cast * 9, 48 + cast * 7, "#090e13");
    for (const side of [-1, 1]) {
      polygon(
        [
          [side * 18, -73],
          [side * 36, -52],
          [side * 33, -4],
          [side * 15, 23],
          [side * 22, -23],
        ],
        p.plate,
        p.edge,
      );
      for (let i = 0; i < 6; i++)
        polygon(
          [
            [side * 23, -62 + i * 14],
            [side * (8 + (i % 2) * 5), -55 + i * 14],
            [side * 24, -50 + i * 14],
          ],
          "#aba58b",
        );
    }
    line(0, -52, 2, -9, "#81906c55", 2);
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
    for (let i = 0; i < 4; i++) {
      polygon(
        [
          [-91 + i * 47, -43],
          [-56 + i * 47, -44],
          [-46 + i * 47, -21],
          [-91 + i * 47, -15],
        ],
        p.dark,
        p.edge,
      );
      line(-82 + i * 47, -32, -62 + i * 47, -34, "#9b8c75", 1);
      ellipse(-78 + i * 47, -23, 2, 2, p.bone);
    }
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
    c.translate(0, -44 + Math.sin(time * 2) * 4);
    polygon(
      [
        [-42, -66],
        [-17, -103],
        [14, -108],
        [42, -69],
        [49, -17],
        [28, 43],
        [0, 83],
        [-27, 45],
        [-49, -14],
      ],
      p.dark,
      p.edge,
    );
    for (const side of [-1, 1]) {
      polygon(
        [
          [side * 32, -76],
          [side * 78, -116],
          [side * 55, -50],
          [side * 44, -6],
        ],
        p.plate,
        p.edge,
      );
      polygon(
        [
          [side * 15, -86],
          [side * 37, -66],
          [side * 43, -25],
          [side * 28, 2],
          [side * 12, -30],
        ],
        p.plate,
        p.edge,
      );
      line(side * 24, -62, side * 34, -66, p.core + "a0", 1.5);
      for (let i = 0; i < 5; i++)
        line(
          side * (32 + (i % 2) * 5),
          -48 + i * 12,
          side * 43,
          -40 + i * 12,
          "#111f29",
          3,
        );
      polygon(
        [
          [side * 9, -24],
          [side * 28, -1],
          [side * 22, 42 + cast * 15],
          [side * 2, 71 + cast * 15],
          [side * 11, 24],
        ],
        p.plate,
        p.edge,
      );
      for (let i = 0; i < 6; i++)
        polygon(
          [
            [side * 15, -13 + i * 11],
            [side * (3 + (i % 2) * 4), -7 + i * 11],
            [side * 16, -3 + i * 11],
          ],
          p.bone,
        );
    }
    polygon(
      [
        [-7, -39],
        [9, -45],
        [12, 2],
        [0, 65],
        [-11, 5],
      ],
      "#07131b",
    );
    for (let i = 0; i < 3; i++)
      line(-7, -92 + i * 12, 8, -95 + i * 12, p.edge, 1);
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
    polygon(
      [
        [-62, -104],
        [-27, -141],
        [23, -138],
        [63, -102],
        [46, -71],
        [-48, -70],
      ],
      p.dark,
      p.edge,
    );
    for (const side of [-1, 1])
      polygon(
        [
          [side * 47, -94],
          [side * 82, 30],
          [side * 57, 109],
          [side * 19, 44],
          [side * 34, -39],
        ],
        p.dark,
        p.edge,
      );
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
    line(-6, -93, 8, -95, "#d8d1aa", 1.5);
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
