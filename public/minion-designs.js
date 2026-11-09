const TAU = Math.PI * 2;
export function drawMinion(c, a, e, time, color) {
  const { line, ellipse, polygon } = a,
    speed = Math.min(1, Math.hypot(e.vx || 0, e.vy || 0) / 100),
    gait = Math.sin(time * 9) * speed,
    cast = e.castUntil > time;
  c.save();
  c.translate(e.x, e.y);
  ellipse(0, 24, 29, 9, "#060b1480");
  if (e.type === "ember-guard" || e.type === "echo") {
    for (const side of [-1, 1]) {
      const knee = 10 + gait * side * 5;
      line(side * 10, -1, side * 15, knee, "#32343c", 10);
      line(side * 15, knee, side * 17, 31 + gait * side * 4, "#202832", 8);
      polygon(
        [
          [side * 9, 10],
          [side * 21, 9],
          [side * 22, 28 + gait * side * 4],
          [side * 11, 30 + gait * side * 4],
        ],
        "#44444a",
        "#71665b",
      );
      line(side * 16, -27, side * 30, -7, "#49434a", 11);
      ellipse(side * 30, -7, 4, 4, "#9b8972");
    }
    polygon(
      [
        [-20, -39],
        [15, -42],
        [25, -12],
        [13, 10],
        [-19, 7],
        [-28, -17],
      ],
      "#45363b",
      "#887565",
    );
    for (let i = 0; i < 3; i++)
      polygon(
        [
          [-15, -24 + i * 10],
          [13, -28 + i * 10],
          [15, -20 + i * 10],
          [-13, -16 + i * 10],
        ],
        "#242b34",
        "#655b55",
      );
    polygon(
      [
        [-13, -44],
        [-9, -66],
        [10, -69],
        [18, -50],
        [11, -35],
        [-12, -35],
      ],
      "#262b34",
      "#8c7d68",
    );
    polygon(
      [
        [-11, -53],
        [14, -58],
        [11, -48],
        [-9, -46],
      ],
      "#0b1019",
    );
    line(-7, -50, 10, -53, color, 1.5);
    polygon(
      [
        [-25, -34],
        [-31, -49],
        [-11, -41],
        [-16, -28],
      ],
      "#65514b",
      "#93816b",
    );
    const strike = cast ? 0.4 : 0;
    c.save();
    c.translate(30, -3);
    c.rotate(-0.25 + strike);
    line(0, 12, 0, -35, "#7c756e", 4);
    polygon(
      [
        [-5, -32],
        [2, -71],
        [9, -32],
        [3, -25],
      ],
      "#b5ad9a",
      "#4e4a45",
    );
    line(1, -60, 3, -36, color, 1.5);
    c.restore();
  } else if (e.type === "rift-hound") {
    const flex = gait * 8;
    for (const side of [-1, 1]) {
      line(side * 14, -3, side * 30, 12 + flex * side, "#4b4354", 8);
      line(
        side * 30,
        12 + flex * side,
        side * 32,
        34 - flex * side,
        "#252b39",
        5,
      );
      for (let i = 0; i < 3; i++)
        line(
          side * 32,
          34 - flex * side,
          side * (35 + i * 4),
          38 - flex * side - i * 2,
          "#a39c8c",
          1.8,
        );
    }
    polygon(
      [
        [-23, 8],
        [-31, -26],
        [-17, -52],
        [12, -56],
        [29, -25],
        [20, 9],
        [0, 21],
      ],
      "#302f40",
      "#61576d",
    );
    for (let i = 0; i < 4; i++)
      polygon(
        [
          [-19, -31 + i * 11],
          [14, -38 + i * 11],
          [20, -30 + i * 11],
          [-13, -23 + i * 11],
        ],
        i % 2 ? "#454050" : "#222b39",
      );
    polygon(
      [
        [-20, -47],
        [-29, -75],
        [-5, -56],
        [9, -69],
        [22, -41],
        [9, -18],
        [-8, -20],
      ],
      "#51475c",
      "#928394",
    );
    polygon(
      [
        [-16, -46],
        [-2, -49],
        [12, -45],
        [8, -36],
        [-13, -35],
      ],
      "#0a101a",
    );
    line(-12, -40, -5, -41, "#be9ab8", 1.5);
    line(3, -41, 9, -42, "#be9ab8", 1.5);
    polygon(
      [
        [-10, -30],
        [11, -32],
        [7, -17],
        [-5, -11],
        [-13, -21],
      ],
      "#111824",
      "#797081",
    );
    for (let i = 0; i < 4; i++)
      line(-8 + i * 5, -29, -6 + i * 5, -21 - (i % 2) * 2, "#adab9d", 1.5);
  } else if (e.type === "sporeling") {
    for (let i = 0; i < 6; i++) {
      const angle = (i * TAU) / 6,
        x = Math.cos(angle) * 31,
        y = Math.sin(angle) * 16 + 12;
      line(0, 3, x, y, "#394b3d", 6);
      line(x, y, x * 1.2, y + 14 + Math.sin(time * 3 + i) * 3, "#69745a", 3);
    }
    polygon(
      [
        [-24, 8],
        [-28, -23],
        [-13, -48],
        [6, -53],
        [25, -31],
        [24, 8],
        [0, 23],
      ],
      "#414c3c",
      "#807c62",
    );
    for (let i = 0; i < 5; i++) {
      const x = -18 + i * 9;
      line(x, 7, x + Math.sin(i) * 5, -33, "#222e2b", 3);
    }
    for (let i = 0; i < 5; i++) {
      const x = Math.sin(i * 7) * 21,
        y = -27 - Math.cos(i) * 12;
      ellipse(x, y, 6 + (i % 3), 10 + (i % 4), "#706854");
      line(x - 2, y - 5, x + 1, y + 2, "#b3a080", 1);
    }
    polygon(
      [
        [-10, -20],
        [9, -25],
        [13, -5],
        [2, 9],
        [-10, -4],
      ],
      "#131f23",
    );
    if (cast) ellipse(2, -5, 5, 7, "#b7b48688");
  } else if (e.type === "crystal") {
    c.translate(0, Math.sin(time * 2) * 3);
    for (let i = 0; i < 5; i++) {
      const angle = (i * TAU) / 5,
        x = Math.cos(angle) * 28,
        y = Math.sin(angle) * 19;
      polygon(
        [
          [x - 8, y + 5],
          [x + 3, y - 39],
          [x + 15, y],
          [x + 4, y + 25],
        ],
        i % 2 ? "#354e60" : "#527284",
        "#9eabb0",
      );
      line(x + 3, y - 30, x + 4, y + 15, "#adcbd188", 1);
    }
    polygon(
      [
        [-14, -28],
        [7, -43],
        [21, -17],
        [10, 18],
        [-11, 14],
      ],
      "#283b4d",
      "#b0c7ce",
    );
    polygon(
      [
        [-3, -25],
        [7, -31],
        [11, -12],
        [3, 12],
        [-4, -2],
      ],
      cast ? "#c7e2dc" : "#769aa9",
    );
    for (let i = 0; i < 3; i++)
      line(-12, -13 + i * 10, 13, -18 + i * 10, "#1b2c3b", 3);
  } else if (e.type === "drone" || e.type === "storm-mote") {
    const coil = e.type === "storm-mote";
    polygon(
      [
        [-26, -21],
        [-12, -37],
        [20, -33],
        [31, -9],
        [22, 16],
        [-18, 19],
        [-32, -1],
      ],
      "#333b45",
      "#827b6d",
    );
    polygon(
      [
        [-12, -23],
        [11, -26],
        [18, -7],
        [8, 9],
        [-14, 7],
        [-20, -8],
      ],
      "#111e2b",
      "#77786e",
    );
    line(-9, -10, 10, -13, cast ? "#eff3b4" : color, 3);
    for (const side of [-1, 1]) {
      line(side * 23, -4, side * 43, -12, "#575958", 8);
      polygon(
        [
          [side * 35, -25],
          [side * 55, -22],
          [side * 55, 2],
          [side * 36, 8],
        ],
        "#333b42",
        "#827f70",
      );
      for (let i = 0; i < 3; i++)
        line(side * 39, -17 + i * 6, side * 51, -18 + i * 6, "#aaa388", 1.5);
      if (coil) {
        c.strokeStyle = color + "88";
        c.lineWidth = 1.5;
        c.beginPath();
        c.ellipse(side * 43, -10, 17, 7, time + side * 0.7, 0, TAU);
        c.stroke();
      } else {
        line(side * 43, 3, side * 43, 17, "#626861", 5);
        ellipse(side * 43, 18, 5, 3, "#151f2b");
      }
    }
    if (coil)
      for (let i = 0; i < 3; i++) {
        const x = Math.cos(time + (i * TAU) / 3) * 34,
          y = Math.sin(time + (i * TAU) / 3) * 22 - 4;
        line(x, y, x * 0.5, y * 0.5, color + "88", 1);
      }
  } else if (e.type === "reef-guard") {
    for (const side of [-1, 1]) {
      line(side * 10, 6, side * 17, 31 + gait * side * 5, "#283e49", 8);
      polygon(
        [
          [side * 17, -25],
          [side * 37, -38],
          [side * 29, 9],
        ],
        "#49636b",
        "#94a7a1",
      );
    }
    polygon(
      [
        [-19, -29],
        [-7, -49],
        [15, -47],
        [27, -19],
        [19, 12],
        [-14, 18],
        [-26, -6],
      ],
      "#324a56",
      "#8c9d98",
    );
    polygon(
      [
        [-15, -33],
        [17, -36],
        [14, -21],
        [-12, -18],
      ],
      "#10232e",
    );
    line(-10, -27, 10, -29, color, 1.6);
    for (let i = 0; i < 4; i++)
      line(-13, -9 + i * 6, 15, -13 + i * 6, "#82918a", 2);
    line(26, -6, 42, 14, "#8f9f9a", 5);
    polygon(
      [
        [40, -19],
        [48, 23],
        [36, 17],
      ],
      "#b6c5ba",
      "#3d5c64",
    );
  } else {
    c.translate(0, Math.sin(time * 2) * 3);
    polygon(
      [
        [-15, -50],
        [5, -62],
        [21, -45],
        [15, -22],
        [34, 37],
        [0, 24],
        [-32, 41],
        [-20, -17],
      ],
      "#423e40",
      "#8f8268",
    );
    polygon(
      [
        [-15, -42],
        [7, -51],
        [15, -36],
        [5, -22],
        [-11, -24],
      ],
      "#111c29",
    );
    line(-6, -34, 8, -37, "#c3b590", 1.3);
    for (let i = 0; i < 5; i++)
      line(-15 + i * 7, -6, -25 + i * 13, 30 + (i % 2) * 9, "#6a5d4d", 2);
    for (const side of [-1, 1])
      polygon(
        [
          [side * 27, -25],
          [side * 43, 15],
          [side * 30, 30],
          [side * 33, 3],
        ],
        "#b5a687",
        "#655846",
      );
  }
  c.fillStyle = "#0b141c";
  c.fillRect(-23, 47, 46, 3);
  c.fillStyle = color;
  c.fillRect(-23, 47, (46 * Math.max(0, e.hp)) / e.maxHp, 3);
  c.restore();
}
