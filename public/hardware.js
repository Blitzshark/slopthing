(function (root) {
  "use strict";
  const TAU = Math.PI * 2;
  function box(g, x, y, w, h, fill, r = 2) {
    g.fillStyle = fill;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
  }
  function disk(g, x, y, r, fill) {
    g.fillStyle = fill;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }
  function line(g, points, color, width = 2) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  }
  function metal(g) {
    const p = g.createLinearGradient(-20, -20, 23, 22);
    p.addColorStop(0, "#c6d0c3");
    p.addColorStop(0.3, "#819a9b");
    p.addColorStop(0.65, "#526d74");
    p.addColorStop(1, "#263e49");
    return p;
  }
  function platform(g, w = 46, h = 36) {
    box(g, -w / 2 + 2, -h / 2 + 4, w, h, "#142e3866", 5);
    box(g, -w / 2, -h / 2, w, h, "#405a60", 4);
    g.strokeStyle = "#9daea244";
    g.lineWidth = 1;
    g.stroke();
    for (const x of [-w / 2 + 4, w / 2 - 4])
      for (const y of [-h / 2 + 4, h / 2 - 4]) disk(g, x, y, 1.2, "#bdc9b9");
  }
  function barrel(g, x, y, w, h, material, color) {
    box(g, x - w / 2, y, w, h, material, 2);
    box(g, x - w / 2 - 1, y + 2, w + 2, 4, "#2b414a", 1);
    box(g, x - w / 2 + 2, y + 8, 2, Math.max(2, h - 12), "#d0d5c266", 1);
    if (color) box(g, x - w / 2, y + h - 6, w, 3, color, 1);
  }
  function vents(g, x, y, n = 4) {
    for (let i = 0; i < n; i++) box(g, x, y + i * 3, 8, 1.2, "#263c44", 0);
  }
  function quad(g, x, y, time, size = 1) {
    g.save();
    g.translate(x, y);
    g.scale(size, size);
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) {
        line(
          g,
          [
            [0, 0],
            [sx * 11, sy * 9],
          ],
          "#334c57",
          3,
        );
        disk(g, sx * 12, sy * 10, 6, "#9eafad28");
        line(
          g,
          [
            [
              sx * 12 - 5 * Math.cos(time * 38),
              sy * 10 - 5 * Math.sin(time * 38),
            ],
            [
              sx * 12 + 5 * Math.cos(time * 38),
              sy * 10 + 5 * Math.sin(time * 38),
            ],
          ],
          "#c5d6ce99",
          1,
        );
        disk(g, sx * 12, sy * 10, 1.8, "#253e49");
      }
    box(g, -6, -7, 12, 14, "#a9c0b5", 3);
    box(g, -4, -3, 8, 7, "#425e67", 2);
    disk(g, 0, 5, 2, "#bde2e0");
    g.restore();
  }
  function vehicle(
    g,
    type,
    angle = 0,
    turretAngle = angle,
    time = 0,
    recoil = 0,
    scale = 1,
  ) {
    g.save();
    g.scale(scale, scale);
    g.rotate(angle);
    if (type === "trooper") {
      g.rotate(-angle);
      g.save();
      g.rotate(turretAngle);
      const walk = Math.sin(time * 10) * 3;
      line(
        g,
        [
          [-5, 4],
          [-8, 11 + walk],
        ],
        "#405646",
        4,
      );
      line(
        g,
        [
          [5, 4],
          [8, 11 - walk],
        ],
        "#405646",
        4,
      );
      box(g, -7, -7, 14, 17, "#81966e", 4);
      box(g, -5, -5, 10, 10, "#50664e", 2);
      disk(g, 0, -9, 6, "#a7b18c");
      box(g, -4, -9, 8, 3, "#394f4d", 1);
      line(
        g,
        [
          [-7, -1],
          [3, 0],
          [14, 0],
        ],
        "#bac4a5",
        3,
      );
      box(g, 8, -2, 15, 4, "#354b51", 1);
      box(g, 17, -3, 5, 6, "#637d72", 1);
      g.restore();
      g.restore();
      return;
    }
    if (type === "rabbit") {
      const hop = Math.max(0, Math.sin(time * 7)) * 7;
      g.translate(0, -hop);
      g.fillStyle = "#19343855";
      g.beginPath();
      g.ellipse(-3, 16 + hop, 45, 23, 0, 0, TAU);
      g.fill();
      for (const side of [-1, 1]) {
        g.fillStyle = "#d3d7d1";
        g.beginPath();
        g.ellipse(-17, side * 24, 21, 12, 0, 0, TAU);
        g.fill();
        line(
          g,
          [
            [-8, side * 27],
            [6, side * 27],
          ],
          "#aaaeb0",
          2,
        );
      }
      g.fillStyle = "#f4f2e5";
      g.beginPath();
      g.ellipse(-7, 0, 36, 25, 0, 0, TAU);
      g.fill();
      disk(g, -40, 0, 11, "#fff9eb");
      for (const side of [-1, 1]) {
        g.fillStyle = "#fff8e9";
        g.beginPath();
        g.ellipse(21, side * 19, 29, 9, side * 0.55, 0, TAU);
        g.fill();
        g.fillStyle = "#e9b3af";
        g.beginPath();
        g.ellipse(24, side * 20, 19, 4, side * 0.55, 0, TAU);
        g.fill();
      }
      g.fillStyle = "#fffaf0";
      g.beginPath();
      g.ellipse(25, 0, 21, 19, 0, 0, TAU);
      g.fill();
      for (const side of [-1, 1]) {
        disk(g, 35, side * 9, 3, "#b74343");
        line(
          g,
          [
            [29, side * 13],
            [39, side * 7],
          ],
          "#5a4750",
          3,
        );
      }
      disk(g, 46, 0, 3, "#db8f99");
      box(g, 40, -5, 7, 4, "#e0d7c4", 1);
      box(g, 40, 1, 7, 4, "#e0d7c4", 1);
      g.restore();
      return;
    }
    if (["wolf", "boar", "bear", "stag", "fox"].includes(type)) {
      const boar = type === "boar",
        coat = {
          boar: "#8c8268",
          wolf: "#aaa998",
          bear: "#71584c",
          stag: "#bb9870",
          fox: "#d78b50",
        }[type],
        walk = Math.sin(time * 12) * 3;
      g.fillStyle = "#17313844";
      g.beginPath();
      g.ellipse(0, 5, 20, 10, 0, 0, TAU);
      g.fill();
      for (const side of [-1, 1]) {
        line(
          g,
          [
            [-9, side * 5],
            [-12 + walk, side * 12],
          ],
          "#636e5d",
          3,
        );
        line(
          g,
          [
            [8, side * 5],
            [11 - walk, side * 12],
          ],
          "#636e5d",
          3,
        );
      }
      g.fillStyle = coat;
      g.beginPath();
      g.ellipse(
        -2,
        0,
        type === "bear" ? 21 : boar ? 17 : 15,
        type === "bear" ? 14 : boar ? 10 : 7,
        0,
        0,
        TAU,
      );
      g.fill();
      disk(g, 15, 0, boar ? 8 : 6, coat);
      g.fillStyle = boar ? "#b8b59b" : "#d2ceae";
      g.beginPath();
      g.moveTo(25, 0);
      g.lineTo(17, -5);
      g.lineTo(17, 5);
      g.closePath();
      g.fill();
      for (const side of [-1, 1]) {
        g.fillStyle = "#6b7867";
        g.beginPath();
        g.moveTo(12, side * 3);
        g.lineTo(9, side * 11);
        g.lineTo(17, side * 5);
        g.closePath();
        g.fill();
        disk(g, 17, side * 3, 1, "#263a3c");
      }
      if (type === "stag")
        for (const side of [-1, 1]) {
          line(
            g,
            [
              [12, side * 5],
              [5, side * 18],
              [12, side * 25],
            ],
            "#d4c5a2",
            2,
          );
          line(
            g,
            [
              [6, side * 17],
              [0, side * 24],
            ],
            "#d4c5a2",
            2,
          );
        }
      if (type === "bear")
        for (const side of [-1, 1]) disk(g, 12, side * 8, 4, coat);
      line(
        g,
        [
          [-15, 0],
          [-25, Math.sin(time * 6) * 4],
        ],
        coat,
        boar ? 2 : 5,
      );
      g.restore();
      return;
    }
    if (type === "sentry") {
      for (const side of [-1, 1]) {
        box(g, -13, side * 10 - 3, 26, 6, "#304951", 2);
        for (let i = 0; i < 4; i++)
          disk(g, -9 + i * 6, side * 10, 2, "#8fa28a");
      }
      box(g, -15, -8, 30, 16, "#91a98e", 4);
      g.rotate(turretAngle - angle);
      box(g, -8, -7, 16, 14, "#58746e", 3);
      for (const side of [-1, 1]) box(g, 0, side * 4 - 1, 23, 3, "#c0cbb3", 1);
      disk(g, -4, 0, 3, "#cccfaa");
      g.restore();
      return;
    }
    const tank = type === "tank",
      apc = type === "apc",
      rocket = type === "rocket",
      buggy = type === "buggy",
      length = tank ? 48 : rocket ? 50 : apc ? 46 : 38,
      width = tank ? 29 : apc ? 26 : buggy ? 26 : 23;
    g.fillStyle = "#132e3866";
    g.beginPath();
    g.ellipse(3, 6, length * 0.58, width * 0.6, 0, 0, TAU);
    g.fill();
    if (tank) {
      for (const side of [-1, 1]) {
        box(g, -26, side * 17 - 5, 51, 10, "#263c41", 3);
        for (let i = 0; i < 7; i++) {
          box(g, -24 + i * 7, side * 17 - 5, 3, 10, "#6a8079", 1);
          disk(g, -19 + i * 6, side * 17, 2.2, "#a0ad96");
        }
      }
    } else
      for (const side of [-1, 1])
        for (const x of apc || rocket ? [-17, 0, 17] : [-12, 12]) {
          box(g, x - 5, side * (width / 2 + 2) - 4, 10, 8, "#24383f", 2);
          box(g, x - 3, side * (width / 2 + 3) - 2, 6, 3, "#657777", 1);
        }
    const material = metal(g);
    box(g, -length / 2, -width / 2, length, width, material, 4);
    box(
      g,
      -length / 2 + 3,
      -width / 2 + 3,
      length - 6,
      width - 6,
      tank ? "#7c8e6d" : apc ? "#718e80" : rocket ? "#7d8d7a" : "#8ba99a",
      3,
    );
    if (tank || apc) {
      for (const side of [-1, 1]) {
        box(
          g,
          -length / 2 + 4,
          side * (width / 2 - 3) - 2,
          length - 8,
          4,
          "#afbaa0",
          1,
        );
        for (let i = 0; i < 4; i++)
          disk(g, -14 + i * 9, side * (width / 2 - 3), 0.8, "#465a50");
      }
      disk(g, -11, -4, 5, "#455f59");
      line(
        g,
        [
          [-11, -8],
          [-11, 0],
        ],
        "#a6b29a",
        1,
      );
      vents(g, -20, 2, 3);
    } else {
      box(g, -11, -9, 20, 18, "#324d59", 3);
      box(g, -10, -8, 8, 16, "#638d96", 1);
      box(g, 1, -8, 7, 16, "#7099a0", 1);
      box(g, -1, -10, 2, 20, "#b3c6ba", 1);
      box(g, 10, -8, 7, 16, "#708d7c", 2);
      vents(g, 11, -5, 4);
      if (buggy) {
        line(
          g,
          [
            [-12, -10],
            [9, -10],
            [9, 10],
            [-12, 10],
            [-12, -10],
          ],
          "#d0d0ad",
          2,
        );
        box(g, -22, -7, 8, 14, "#334e54", 1);
      }
    }
    for (const side of [-1, 1]) {
      box(g, length / 2 - 3, side * (width / 2 - 4) - 2, 3, 4, "#e9ddb2", 1);
      box(g, -length / 2, side * (width / 2 - 4) - 2, 2, 3, "#a26e59", 1);
    }
    if (rocket) {
      g.save();
      g.translate(-10, 0);
      g.rotate(turretAngle - angle);
      box(g, -10, -11, 22, 22, "#3b535c", 3);
      for (const y of [-7, 0, 7]) {
        barrel(g, 1, y - 2, 22, 4, "#a7b3a0");
        box(g, 7, y - 2, 5, 4, "#263d46", 1);
      }
      g.restore();
    } else {
      g.save();
      g.rotate(turretAngle - angle);
      box(g, -9, -8, tank ? 21 : 15, tank ? 16 : 13, "#4a6864", tank ? 5 : 3);
      disk(g, -3, -2, tank ? 6 : 4, "#a4b39c");
      box(
        g,
        3 - recoil * 3,
        -(tank ? 3 : 1.5),
        tank ? 30 : 17,
        tank ? 6 : 3,
        material,
        2,
      );
      box(
        g,
        (tank ? 29 : 17) - recoil * 3,
        -(tank ? 4 : 2),
        5,
        tank ? 8 : 4,
        "#29414a",
        1,
      );
      g.restore();
    }
    g.restore();
  }
  function tower(g, d, level, angle, time, recoil = 0, state = null) {
    const f = d.family,
      c = d.color,
      elite = level >= 3,
      advanced = level >= 4,
      master = level >= 6,
      m = metal(g);
    if (
      d.id === "mortar" ||
      (d.family === "arsenal" && !["warden", "ember-kiln"].includes(d.id))
    )
      return false;
    g.save();
    if (d.id === "mirror") {
      const panel = !!state?.mirrorPanel,
        lit = (state?.mirrorLitUntil || 0) > time;
      platform(g, panel ? 46 : 44, 38);
      disk(g, 0, 3, panel ? 11 : 14, "#526a74");
      g.rotate(angle + Math.PI / 2);
      const surface = (x, y, w, h, hot = false) => {
        box(
          g,
          x - 2,
          y - 2,
          w + 4,
          h + 4,
          level >= 3 ? "#bda979" : "#9eb5be",
          2,
        );
        const glass = g.createLinearGradient(x, y, x + w, y + h);
        glass.addColorStop(0, hot ? "#f18978" : "#6b9dac");
        glass.addColorStop(0.35, "#eafaff");
        glass.addColorStop(0.52, hot ? "#ffc2ac" : "#9bcbd5");
        glass.addColorStop(0.72, "#f4fcff");
        glass.addColorStop(1, hot ? "#ad4c45" : "#486e80");
        box(g, x, y, w, h, glass, 1);
        line(
          g,
          [
            [x + 2, y + h - 4],
            [x + w - 3, y + 3],
          ],
          "#ffffffaa",
          1.5,
        );
        for (const side of [-1, 1])
          disk(g, x + w / 2 + side * (w / 2 + 1), y + h / 2, 1.5, "#edf3eb");
      };
      if (panel) {
        for (const side of [-1, 1]) {
          box(g, side * 16 - 3, 10, 6, 11, "#304650", 1);
          box(g, side * 16 - 6, 17, 12, 4, m, 1);
        }
        box(g, -3, 4, 6, 12, "#96adb3", 1);
        surface(-21, -18, 42, 30, lit);
        line(
          g,
          [
            [-16, -20],
            [16, -20],
          ],
          "#e6dcaa",
          2,
        );
        disk(g, 0, 16, 3, lit ? "#ff6c49" : "#89c9d6");
      } else {
        for (const side of [-1, 1]) {
          box(g, side * 15 - 3, -2, 6, 11, "#364e59", 1);
          surface(side * 18 - 5, -16, 10, 28);
        }
        box(g, -10, -9, 20, 25, m, 4);
        box(g, -7, 9, 14, 7, "#304651", 2);
        const len = level >= 2 ? 28 : 23;
        box(g, -6, -len, 12, len + 4, "#2d4651", 2);
        box(g, -4, -len + 2, 8, len - 4, "#9dbbc3", 1);
        box(g, -9, -len - 3, 18, 7, level >= 3 ? "#cbb27f" : "#758e98", 2);
        box(g, -6, -len - 4, 12, 3, "#c3f6ff", 1);
        disk(g, 0, -4, 6, level >= 3 ? "#e3c784" : "#7ac0d1");
        disk(g, -1, -5, 3, "#edfaff");
        if (level >= 2) {
          for (const side of [-1, 1]) {
            line(
              g,
              [
                [side * 8, 8],
                [side * 12, 4],
                [side * 12, -7],
              ],
              "#7daebb",
              2,
            );
            disk(g, side * 12, 5, 2, "#d6f7ff");
          }
        }
        if (level >= 3) {
          line(
            g,
            [
              [-12, -12],
              [-12, -23],
              [12, -23],
              [12, -12],
            ],
            "#e5cd8d",
            2,
          );
          box(g, -3, 12, 6, 5, "#e7bf76", 1);
        }
      }
    } else if (d.id === "reaper") {
      platform(g, 42, 38);
      for (const side of [-1, 1]) {
        line(
          g,
          [
            [side * 19, 12],
            [side * 21, -7],
            [side * 10, -18],
          ],
          "#69756d",
          2,
        );
        disk(g, side * 18, 13, 3, "#8fc5ae");
      }
      g.fillStyle = "#26383c";
      g.beginPath();
      g.moveTo(0, -18);
      g.lineTo(-18, 17);
      g.lineTo(-11, 13);
      g.lineTo(-5, 20);
      g.lineTo(2, 15);
      g.lineTo(11, 20);
      g.lineTo(18, 15);
      g.closePath();
      g.fill();
      line(
        g,
        [
          [-9, -9],
          [-14, 12],
          [-7, 10],
          [0, 16],
          [7, 12],
          [13, 15],
        ],
        "#52625b",
        2,
      );
      g.fillStyle = "#19282f";
      g.beginPath();
      g.ellipse(0, -8, 12, 16, 0, 0, TAU);
      g.fill();
      g.fillStyle = master ? "#e5e5c9" : "#c9c8b0";
      g.beginPath();
      g.ellipse(0, -9, 6, 8, 0, 0, TAU);
      g.fill();
      for (const side of [-1, 1]) {
        disk(g, side * 3, -11, 2, "#253638");
        if (advanced)
          line(
            g,
            [
              [side * 11, -8],
              [side * 18, -4],
            ],
            "#b5bfa8",
            3,
          );
      }
      box(g, -3, -4, 6, 3, "#7d8c7b", 1);
      line(
        g,
        [
          [-7, -18],
          [0, -24],
          [8, -18],
        ],
        "#4f6965",
        2,
      );
      for (const side of [-1, 1]) {
        disk(g, side * 3, -11, 1.2, "#c6f2d8");
        if (elite) {
          g.fillStyle = "#8d9a86";
          g.beginPath();
          g.moveTo(side * 10, -10);
          g.lineTo(side * 21, -17);
          g.lineTo(side * 17, -3);
          g.fill();
        }
      }

      const swing = time - (state?.swingStartAt ?? -10),
        phase = Math.max(0, Math.min(1, swing / 0.38));
      g.save();
      g.rotate(
        angle + (swing >= 0 && swing < 0.38 ? (phase - 0.45) * 2.1 : 0.2),
      );
      line(
        g,
        [
          [-14, 9],
          [29, -10],
        ],
        "#827961",
        3,
      );
      line(
        g,
        [
          [5, 0],
          [23, -8],
        ],
        "#b5b59b",
        1,
      );
      g.fillStyle = elite ? "#c4d7c8" : "#acbeb4";
      g.beginPath();
      g.moveTo(24, -13);
      g.bezierCurveTo(38, -6, 36, 10, 14, 24);
      g.bezierCurveTo(24, 10, 24, 1, 19, -6);
      g.closePath();
      g.fill();
      line(
        g,
        [
          [27, -8],
          [31, 0],
          [28, 9],
          [19, 19],
        ],
        master ? "#b6edce" : "#e6e9d1",
        1.5,
      );
      disk(g, 4, 0, 4, "#b4b9a1");
      g.restore();
      if (master) {
        disk(g, -16, 7, 5, "#457e73");
        disk(g, -16, 7, 2.5, "#b4efd1");
      }
    } else if (d.id === "driller") {
      platform(g, 46, 40);
      for (const side of [-1, 1]) {
        box(g, -22, side * 15 - 6, 44, 12, "#273d44", 4);
        for (let i = 0; i < 4; i++)
          box(g, -18 + i * 10, side * 15 - 4, 5, 8, "#586c6c", 1);
      }
      box(g, -17, -13, 34, 26, "#a6834c", 5);
      box(g, -12, -10, 23, 20, "#d9af61", 4);
      for (let i = 0; i < 3; i++) box(g, -11 + i * 6, -5, 3, 10, "#4b5a55", 1);
      if (elite)
        for (const side of [-1, 1]) {
          box(g, -19, side * 20 - 4, 12, 8, "#c8b87f", 2);
          line(
            g,
            [
              [-17, side * 17],
              [-25, side * 22],
            ],
            "#e1d4a4",
            2,
          );
        }
      g.save();
      g.rotate(angle);
      box(g, -3, -8, 20, 16, "#586b69", 3);
      line(
        g,
        [
          [2, -7],
          [25, -5],
        ],
        "#d7c698",
        3,
      );
      line(
        g,
        [
          [2, 7],
          [25, 5],
        ],
        "#d7c698",
        3,
      );
      g.fillStyle = advanced ? "#b8d6d1" : "#a8b6ad";
      g.beginPath();
      g.moveTo(12, -7);
      g.lineTo(34, 0);
      g.lineTo(12, 7);
      g.closePath();
      g.fill();
      for (let i = 0; i < 5; i++) {
        const x = 12 + i * 4,
          w = (34 - x) * 0.32;
        line(
          g,
          [
            [x, -w],
            [x + Math.sin(time * 35 + i) * 2, w],
          ],
          "#4d6869",
          1.5,
        );
      }
      if (master) {
        disk(g, 8, 0, 9, "#486c68");
        disk(g, 8, 0, 5, "#aec7ab");
        box(g, 5, -12, 6, 4, "#c9e7cb", 1);
      }
      g.restore();
      disk(g, -12, -7, 3, master ? "#bfe5ca" : "#edce86");
    } else if (d.id === "ranger") {
      platform(g, 46, 38);
      box(g, -22, -17, 44, 34, "#60734f", 5);
      const colors = ["#8d9a66", "#435f48", "#aaa47d", "#6e8256"];
      for (let i = 0; i < 15; i++) {
        const x = -20 + ((i * 13) % 38),
          y = -15 + ((i * 7) % 28);
        g.fillStyle = colors[i % 4];
        g.beginPath();
        g.ellipse(x, y, 6, 3, (i % 3) * 0.7, 0, TAU);
        g.fill();
      }
      for (const side of [-1, 1])
        line(
          g,
          [
            [side * 22, -17],
            [side * 19, 20],
          ],
          "#aab18b",
          1,
        );
      g.save();
      g.rotate(angle + Math.PI / 2);
      box(g, -3, -29, 6, 44, "#9c8861", 2);
      line(
        g,
        [
          [-22, -18],
          [-16, -28],
          [0, -23],
          [16, -28],
          [22, -18],
        ],
        "#99ad9a",
        4,
      );
      line(
        g,
        [
          [-22, -18],
          [0, -6 + recoil * 12],
          [22, -18],
        ],
        "#e2d7b2",
        1,
      );
      line(
        g,
        [
          [0, 2],
          [0, -33],
        ],
        "#d8e0c9",
        2,
      );
      g.fillStyle = "#d5e5d9";
      g.beginPath();
      g.moveTo(0, -38);
      g.lineTo(-4, -29);
      g.lineTo(4, -29);
      g.fill();
      box(g, -8, -2, 16, 14, "#435d4c", 4);
      box(g, -5, -11, 10, 15, "#7c9580", 3);
      box(g, -3, -10, 6, 3, "#b8c5a8", 1);
      g.restore();
    } else if (d.id === "magician") {
      platform(g, 44, 40);
      box(g, -18, -16, 36, 31, "#544667", 5);
      disk(g, 0, 0, 22, "#252b3e");
      disk(g, 0, -2, 16, "#32334d");
      box(g, -14, -17, 28, 27, "#272b42", 4);
      box(g, -14, 3, 28, 6, "#9c6fae", 1);
      disk(g, 0, -12, 13, "#42425c");
      disk(g, 0, -12, 8, "#161e32");
      const castAge = time - (state?.rabbitCastAt ?? -10);
      if (castAge >= 0 && castAge < 1.3) {
        const lift = Math.sin((castAge / 1.3) * Math.PI);
        g.save();
        g.translate(0, -lift * 9);
        g.fillStyle = "#f4f2e5";
        for (const side of [-1, 1]) {
          disk(g, side * 17, 0, 4, "#f4f2e5");
        }
        g.strokeStyle = "#c9a7ed";
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(0, -6, 18 + lift * 7, 11 + lift * 4, 0, 0, TAU);
        g.stroke();
        g.restore();
      }
      g.save();
      g.rotate(angle);
      line(
        g,
        [
          [8, 12],
          [31, 12],
        ],
        "#d9cdb6",
        4,
      );
      box(g, 25, 10, 7, 4, "#eee9d5", 1);
      g.restore();
      for (let i = 0; i < (elite ? 4 : 2); i++) {
        const a = (i * TAU) / (elite ? 4 : 2) + time;
        disk(
          g,
          Math.cos(a) * 24,
          Math.sin(a) * 19,
          3,
          ["#bfa2ff", "#f5a152", "#9ed763", "#8bd5ff"][i],
        );
      }
    } else if (d.trait === "clock") {
      platform(g, 45, 44);
      box(g, -18, -23, 36, 44, "#746b50", 5);
      box(g, -14, -20, 28, 38, "#b3a77b", 4);
      disk(g, 0, -4, 17, "#394d55");
      disk(g, 0, -4, 14, "#d8d6b6");
      for (let i = 0; i < 12; i++) {
        const a = (i * TAU) / 12 - Math.PI / 2;
        disk(
          g,
          Math.cos(a) * 11,
          -4 + Math.sin(a) * 11,
          i % 3 ? 1 : 1.5,
          "#53605b",
        );
      }
      const a = state?.clockArmed
        ? -Math.PI / 2
        : (((time - (state?.clockStart || 0)) % 10) / 10) * TAU - Math.PI / 2;
      line(
        g,
        [
          [0, -4],
          [Math.cos(a) * 10, -4 + Math.sin(a) * 10],
        ],
        "#354b53",
        2,
      );
      line(
        g,
        [
          [0, -4],
          [-5, -8],
        ],
        "#8e7052",
        2.5,
      );
      disk(g, 0, -4, 2, "#a08455");
      line(
        g,
        [
          [0, 13],
          [Math.sin(time * 3) * 5, 21],
        ],
        "#d2c59a",
        1.5,
      );
      disk(g, Math.sin(time * 3) * 5, 21, 4, "#a98e55");
      if (state?.clockArmed) {
        g.strokeStyle = "#a9dfdd";
        g.lineWidth = 2;
        g.beginPath();
        g.arc(0, -4, 18, 0, TAU);
        g.stroke();
      }
    } else if (
      f === "summon" &&
      ["swarm", "hunt", "dragon", "bomb"].includes(d.trait)
    ) {
      platform(g, 50, 39);
      if (d.trait === "swarm") {
        box(g, -17, -17, 34, 34, "#b79d67", 5);
        for (let y = -11; y <= 11; y += 11)
          for (let x = -10; x <= 10; x += 10) {
            disk(g, x, y, 4.5, "#5f634a");
            disk(g, x, y, 2.5, "#d3bc77");
          }
        for (let i = 0; i < 3; i++) {
          const a = time * 1.5 + (i * TAU) / 3,
            x = Math.cos(a) * 24,
            y = Math.sin(a) * 13;
          disk(g, x - 3, y - 2, 4, "#c5d9d74f");
          disk(g, x + 3, y - 2, 4, "#c5d9d74f");
          box(g, x - 3, y - 2, 6, 5, "#d3c175", 2);
          box(g, x - 1, y - 2, 2, 5, "#4d5f56", 0);
        }
      } else if (d.trait === "bomb") {
        for (const x of [-19, 19])
          line(
            g,
            [
              [x, 15],
              [x, -5],
            ],
            "#b0c2ae",
            2,
          );
        box(g, -22, 12, 44, 7, "#b0a17d", 2);
        g.fillStyle = "#aab4a6";
        g.beginPath();
        g.ellipse(0, -9, 27, 14, 0, 0, TAU);
        g.fill();
        line(
          g,
          [
            [-18, -17],
            [18, -17],
          ],
          "#d6d8bd",
          2,
        );
        box(g, -7, 2, 15, 8, "#617b80", 2);
      } else if (d.trait === "hunt") {
        for (const x of [-20, 20]) {
          line(
            g,
            [
              [x, 20],
              [x, -24],
            ],
            "#a6b6a5",
            3,
          );
        }
        line(
          g,
          [
            [-22, -23],
            [22, -23],
          ],
          "#a6b6a5",
          3,
        );
        box(g, -18, 15, 36, 7, "#746e52", 2);
        g.fillStyle = "#c4c2a1";
        g.beginPath();
        g.moveTo(-20, -10);
        g.lineTo(-4, -4);
        g.lineTo(0, -12);
        g.lineTo(4, -4);
        g.lineTo(20, -10);
        g.lineTo(5, 4);
        g.lineTo(-5, 4);
        g.closePath();
        g.fill();
        disk(g, 0, -7, 3, "#697e75");
      } else {
        disk(g, 0, 6, 21, "#6d7665");
        for (let i = 0; i < 7; i++) {
          const a = (i * TAU) / 7;
          disk(g, Math.cos(a) * 18, 6 + Math.sin(a) * 12, 5, "#9ba78b");
        }
        g.fillStyle = "#81978b";
        g.beginPath();
        g.moveTo(-26, -15);
        g.lineTo(-8, -6);
        g.lineTo(0, -23);
        g.lineTo(8, -6);
        g.lineTo(26, -15);
        g.lineTo(19, 4);
        g.lineTo(0, 10);
        g.lineTo(-19, 4);
        g.closePath();
        g.fill();
        line(
          g,
          [
            [0, 8],
            [0, -18],
            [9, -23],
          ],
          "#c5c7a6",
          4,
        );
        disk(g, 8, -23, 3, "#bac6ad");
      }
    } else if (d.id === "drone" || f === "summon") {
      platform(g, 62, 40);
      box(g, -28, -15, 43, 29, "#6f827b", 2);
      for (const y of [-11, 11])
        line(
          g,
          [
            [-24, y],
            [12, y],
          ],
          "#d5c898",
          1.4,
        );
      line(
        g,
        [
          [-12, -7],
          [-12, 7],
          [-12, 0],
          [0, 0],
          [0, -7],
          [0, 7],
        ],
        "#d8d6b3",
        2,
      );
      box(g, 17, -17, 13, 34, "#889d94", 2);
      box(g, 19, -13, 9, 11, "#45636e", 1);
      vents(g, 19, 3, 4);
      line(
        g,
        [
          [24, -17],
          [24, -27],
        ],
        "#b9c7b6",
        1.6,
      );
      disk(g, 24, -27, 2, c);
      if (!state) {
        const count = master ? 3 : elite ? 2 : 1;
        for (let i = 0; i < count; i++) {
          const a = time * 0.8 + (i * TAU) / count;
          quad(g, Math.cos(a) * 19, Math.sin(a) * 11 - 3, time, 0.65);
        }
      }
    } else if (d.id === "warden") {
      platform(g, 64, 43);
      box(g, -28, -22, 55, 34, "#7b9388", 3);
      box(g, -27, -25, 55, 8, "#b1c1a8", 2);
      box(g, -22, -14, 43, 25, "#203b44", 2);
      for (const x of [-23, 23]) {
        box(g, x, -13, 3, 24, "#9ea88d", 1);
        for (let i = 0; i < 4; i++) box(g, x, -11 + i * 6, 3, 2, "#d3c797", 0);
      }
      box(g, -24, 12, 48, 10, "#667d78", 1);
      for (let i = 0; i < 5; i++)
        line(
          g,
          [
            [-21 + i * 10, 13],
            [-16 + i * 10, 20],
          ],
          "#d4c698",
          2,
        );
      if (advanced) {
        box(g, 18, -19, 12, 14, "#415f67", 2);
        box(g, 20, -17, 8, 7, "#8ba8ab", 1);
        line(
          g,
          [
            [25, -19],
            [25, -33],
          ],
          "#aabbaa",
          2,
        );
        disk(g, 25, -33, 2, "#d4d9b5");
      }
      const type = master ? "tank" : advanced ? "apc" : "jeep";
      g.save();
      g.translate(-1, 4);
      vehicle(g, type, -Math.PI / 2, -Math.PI / 2, time, 0, 0.48);
      g.restore();
    } else if (d.id === "ember-kiln") {
      platform(g, 49, 42);
      box(g, -23, -21, 46, 39, "#8c7664", 4);
      for (let y = -18; y < 16; y += 7) {
        for (let x = -20; x < 20; x += 11)
          box(g, x + (y % 2 ? 3 : 0), y, 9, 5, "#a38a6e", 1);
      }
      box(g, -17, -14, 34, 26, "#344a4c", 5);
      box(g, -13, -10, 26, 18, "#302b25", 4);
      const glow = 0.6 + 0.15 * Math.sin(time * 8);
      g.fillStyle = "#efaa58";
      g.globalAlpha = glow;
      g.beginPath();
      g.ellipse(0, 0, 11, 7, 0, 0, TAU);
      g.fill();
      g.globalAlpha = 1;
      for (let x = -10; x <= 10; x += 5) box(g, x, -9, 2, 18, "#535950", 0);
      box(g, -25, -22, 8, 27, m, 2);
      box(g, -27, -25, 12, 5, "#b2b9a7", 1);
      box(g, 17, -24, 8, 29, m, 2);
      box(g, 15, -27, 12, 5, "#b2b9a7", 1);
      box(g, -17, 16, 34, 7, "#b5a47a", 1);
      if (elite) {
        box(g, -9, -22, 18, 10, "#798a80", 2);
        box(g, -6, -25, 12, 5, "#bbbd9d", 1);
      }
      if (master) {
        for (const x of [-13, 13]) {
          box(g, x - 5, 17, 10, 7, "#3c545a", 2);
          disk(g, x, 21, 2, "#f1bb71");
        }
      }
    } else if (d.id === "farm" || f === "industry") {
      platform(g, 49, 40);
      if (d.id === "farm" || d.trait === "farm") {
        box(g, -22, -17, 44, 32, "#8c7753", 2);
        for (let y = -13; y <= 13; y += 9) {
          line(
            g,
            [
              [-18, y],
              [18, y],
            ],
            "#b6a36f",
            2,
          );
          for (let x = -16; x <= 16; x += 8) {
            disk(g, x, y, 3, "#719457");
            disk(g, x - 1, y - 1, 1.2, "#bfd087");
          }
        }
        if (elite) {
          line(
            g,
            [
              [-22, -18],
              [22, -18],
              [22, 16],
            ],
            "#b2c7b6",
            2,
          );
          box(g, -4, -23, 8, 5, "#5c8290", 2);
        }
      } else {
        box(g, -22, -17, 44, 33, "#82978d", 3);
        box(g, -16, -11, 32, 27, "#2f4a53", 1);
        for (let i = 0; i < 4; i++)
          box(g, -14, -9 + i * 6, 28, 3, "#7f9590", 0);
        box(g, -23, -20, 47, 5, "#b4bfa8", 1);
        box(g, -25, 15, 50, 5, "#a99b6c", 1);
        vents(g, 16, -15, 3);
        if (elite) {
          line(
            g,
            [
              [-23, -16],
              [-23, -30],
              [15, -30],
              [15, -21],
            ],
            "#9fac98",
            3,
          );
          line(
            g,
            [
              [9, -30],
              [9, -21],
            ],
            "#d5be84",
            1.5,
          );
        }
      }
    } else if (
      d.id === "flame" ||
      f === "venom" ||
      f === "cryo" ||
      d.id === "freezer"
    ) {
      platform(g, 44, 39);
      const fire = d.id === "flame",
        toxin = f === "venom",
        tankColor = fire ? "#a08c5b" : toxin ? "#89a46e" : "#89abb2";
      for (const side of [-1, 1]) {
        box(g, side * 16 - 6, -16, 12, 31, m, 5);
        box(g, side * 16 - 4, -13, 8, 24, tankColor, 3);
        box(g, side * 16 - 6, -9, 12, 3, "#344c50", 1);
        box(g, side * 16 - 6, 7, 12, 3, "#344c50", 1);
        box(g, side * 16 - 2, -20, 4, 5, "#c7cbb3", 1);
      }
      line(
        g,
        [
          [-16, 13],
          [-11, 20],
          [10, 18],
          [15, 4],
        ],
        "#192f38",
        4,
      );
      line(
        g,
        [
          [-16, 13],
          [-11, 20],
          [10, 18],
          [15, 4],
        ],
        "#839382",
        1,
      );
      g.save();
      g.rotate(angle + Math.PI / 2);
      disk(g, 0, 1, 10, "#3e5d61");
      barrel(g, 0, -29, elite ? 12 : 9, 34, m, c);
      for (let i = 0; i < 4; i++) box(g, -3, -23 + i * 5, 6, 2, "#253c44", 1);
      if (fire) {
        box(g, 5, -28, 3, 10, "#c5ac7b", 1);
        disk(g, 6, -28, 1.6, "#f4c987");
      } else {
        disk(g, 0, -30, 4, c);
        if (advanced) for (const x of [-8, 8]) barrel(g, x, -24, 4, 20, m, c);
      }
      g.restore();
    } else if (d.id === "beacon" || f === "support" || d.id === "tesla") {
      platform(g, 43, 39);
      box(g, -16, -12, 32, 27, m, 3);
      vents(g, -12, 2, 4);
      vents(g, 5, 2, 4);
      const tesla = d.id === "tesla";
      if (tesla) {
        for (const side of [-1, 1]) {
          box(g, side * 12 - 3, -22, 6, 30, "#6c7570", 2);
          for (let i = 0; i < (elite ? 5 : 3); i++)
            box(
              g,
              side * 12 - 6,
              -18 + i * 5,
              12,
              3,
              i % 2 ? "#a9b5a9" : "#b39773",
              2,
            );
          disk(g, side * 12, -24, 5, "#b5c6c5");
        }
        disk(g, 0, -2, 7, "#394b59");
        disk(g, 0, -2, 3, c);
        line(
          g,
          [
            [-12, -24],
            [-5, -29],
            [2, -21],
            [12, -24],
          ],
          c,
          1.4,
        );
      } else {
        line(
          g,
          [
            [0, 10],
            [0, -25],
          ],
          "#c0cbbd",
          3,
        );
        box(g, -18, -20, 36, 6, "#8daba4", 2);
        for (const side of [-1, 1])
          line(
            g,
            [
              [side * 10, -25],
              [side * 10, -13],
            ],
            "#d5d5b5",
            2,
          );
        disk(g, 0, -29, 3, c);
        box(g, -7, 2, 14, 10, "#3c5c68", 2);
        box(g, -4, 4, 8, 5, c, 1);
        if (elite) {
          g.strokeStyle = "#aebfb4";
          g.lineWidth = 2;
          g.beginPath();
          g.ellipse(16, -4, 10, 4, -0.7, 0, TAU);
          g.stroke();
        }
      }
    } else if (
      d.id === "prism" ||
      ["gravity", "hex", "orbit", "seismic", "ricochet", "traps"].includes(f)
    ) {
      platform(g, 46, 40);
      for (const side of [-1, 1]) {
        box(g, side * 17 - 4, -14, 8, 28, m, 3);
        vents(g, side * 17 - 3, -4, 3);
      }
      if (f === "seismic") {
        box(g, -11, -18, 22, 35, "#2d444d", 3);
        box(g, -7, -15, 14, 26, m, 2);
        box(g, -12, -4, 24, 7, c, 1);
        box(g, -15, 16, 30, 7, "#abb7a8", 2);
      } else if (f === "traps") {
        for (let i = 0; i < (elite ? 3 : 2); i++) {
          box(g, -13 + i * 10, -14, 8, 29, "#526b72", 2);
          disk(g, -9 + i * 10, 0, 4, c);
          disk(g, -9 + i * 10, 0, 1, "#d5d9b8");
        }
        line(
          g,
          [
            [-23, 19],
            [23, 19],
          ],
          "#c3b382",
          3,
        );
      } else if (f === "ricochet") {
        g.save();
        g.rotate(time * 2);
        g.fillStyle = "#a4b9ad";
        g.beginPath();
        for (let i = 0; i < 12; i++) {
          const a = (i * TAU) / 12,
            r = i % 2 ? 13 : 19;
          i ? g.lineTo(Math.cos(a) * r, Math.sin(a) * r) : g.moveTo(r, 0);
        }
        g.closePath();
        g.fill();
        disk(g, 0, 0, 9, "#3d5964");
        disk(g, 0, 0, 4, c);
        g.restore();
      } else {
        disk(g, 0, 0, 17, "#263e4d");
        g.strokeStyle = "#a5bbb4";
        g.lineWidth = 3;
        g.beginPath();
        g.arc(0, 0, 17, -2.5, 0.6);
        g.stroke();
        disk(g, 0, 0, 10, c);
        disk(g, -3, -4, 3, "#e4eddb");
        for (let i = 0; i < 3; i++) {
          const a = time * 0.7 + (i * TAU) / 3;
          disk(g, Math.cos(a) * 21, Math.sin(a) * 16, 2, c);
        }
      }
    } else {
      // Physical receivers, recoil assemblies, feeds and supports for each gun discipline.
      platform(g, advanced ? 49 : 43, 38);
      disk(g, 0, 2, 15, "#3d5965");
      g.save();
      g.rotate(angle + Math.PI / 2);
      const scatter = f === "scatter",
        siege = f === "siege" || d.id === "cannon",
        sniper = d.id === "sniper" || f === "execution",
        laser = f === "laser",
        n = scatter
          ? master
            ? 4
            : elite
              ? 3
              : 2
          : f === "burst" || d.id === "scout"
            ? master
              ? 3
              : elite
                ? 2
                : 1
            : 1;
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * (scatter ? 8 : 9);
        barrel(
          g,
          x,
          -(sniper ? 35 : siege ? 27 : 26) + recoil * 4,
          siege ? 15 : sniper ? 7 : 6,
          sniper ? 39 : 32,
          m,
          c,
        );
      }
      box(g, -11, -7, 22, 19, "#718d8e", 3);
      box(g, -7, -4, 14, 12, m, 2);
      if (sniper) {
        barrel(g, 0, -14, 11, 18, "#354f5b", c);
        box(g, -4, -13, 8, 4, "#95bac1", 1);
        line(
          g,
          [
            [-4, -15],
            [-12, -25],
          ],
          "#a3b9b0",
          2,
        );
        line(
          g,
          [
            [4, -15],
            [12, -25],
          ],
          "#a3b9b0",
          2,
        );
      } else if (laser) {
        box(g, -6, -25, 12, 12, c, 2);
        for (let i = 0; i < 3; i++)
          box(g, -9, -25 + i * 5, 18, 2, "#3a535b", 1);
      } else {
        box(g, 12, -4, 8, 16, "#8e9c87", 2);
        for (let i = 0; i < 4; i++) box(g, 13, -2 + i * 4, 6, 2, "#d8bd83", 1);
      }
      if (advanced)
        for (const side of [-1, 1])
          box(g, side * 19 - 3, -2, 6, 16, "#a1b3a7", 2);
      g.restore();
    }
    const v = d.variant || 0;
    if (f === "industry" && d.trait === "interest") {
      disk(g, 0, -1, 17, "#516c75");
      disk(g, 0, -1, 12, "#9cb0a4");
      disk(g, 0, -1, 8, "#647c7b");
      for (let i = 0; i < 4; i++) {
        const a = (i * TAU) / 4;
        line(
          g,
          [
            [0, -1],
            [Math.cos(a) * 10, -1 + Math.sin(a) * 10],
          ],
          "#d0d2b3",
          2,
        );
      }
      disk(g, 0, -1, 2, "#3a515c");
    }
    if (f === "industry" && d.trait === "forge") {
      box(g, -14, -12, 28, 27, "#344d59", 3);
      box(g, -10, -8, 20, 18, "#a0c9c5", 3);
      for (let i = 0; i < 4; i++) box(g, -10 + i * 6, -8, 2, 18, "#4b6771", 0);
    }
    if (f === "support" && d.trait === "discount") {
      for (const x of [-10, 10]) {
        box(g, x - 8, -6, 16, 22, "#9c9674", 2);
        line(
          g,
          [
            [x - 6, -4],
            [x + 6, 14],
            [x + 6, -4],
            [x - 6, 14],
          ],
          "#d1c49b",
          1,
        );
      }
    }
    if (f === "support" && d.trait === "reveal") {
      box(g, -15, -17, 30, 18, "#9aaa8c", 2);
      box(g, -11, -14, 22, 10, "#486970", 1);
      barrel(g, 4, -28, 5, 17, m, c);
    }
    if (f === "support" && d.trait === "cleanse") {
      box(g, -14, -9, 28, 23, "#b4c7b5", 3);
      box(g, -3, -6, 6, 17, "#558f80", 1);
      box(g, -9, -1, 18, 6, "#558f80", 1);
    }
    if (f === "venom") {
      if (v === 1) {
        line(
          g,
          [
            [-23, 0],
            [23, 0],
          ],
          "#7e9976",
          5,
        );
        disk(g, 22, 0, 3, "#c6d99c");
      }
      if (v === 2) {
        box(g, -12, -7, 24, 14, "#627f6c", 3);
        disk(g, -5, 0, 3, "#c1d0a7");
        disk(g, 5, 0, 3, "#c1d0a7");
      }
      if (v === 3) {
        for (let i = 0; i < 6; i++) {
          const a = (i * TAU) / 6;
          line(
            g,
            [
              [0, 0],
              [Math.cos(a) * 24, Math.sin(a) * 20],
            ],
            "#cad9bc",
            1,
          );
        }
        disk(g, 0, 0, 7, "#3b5352");
      }
      if (v === 4) {
        disk(g, 0, 3, 12, "#a7bca0");
        disk(g, 0, 3, 8, "#74986d");
        box(g, -4, -13, 8, 10, "#cccea4", 1);
      }
      if (v === 5) {
        for (const side of [-1, 1]) {
          line(
            g,
            [
              [0, 13],
              [side * 25, 7],
              [side * 20, -12],
            ],
            "#a4be84",
            3,
          );
          disk(g, side * 22, -5, 5, "#7a9a66");
        }
      }
    }
    if (f === "cryo") {
      if (v === 1) {
        g.save();
        g.rotate(angle + Math.PI / 2);
        line(
          g,
          [
            [-23, -10],
            [0, -25],
            [23, -10],
          ],
          "#c4ded5",
          3,
        );
        line(
          g,
          [
            [-23, -10],
            [0, 2],
            [23, -10],
          ],
          "#92b6ba",
          1,
        );
        g.restore();
      }
      if (v === 2 || v === 4) {
        for (let i = 0; i < (v === 4 ? 5 : 3); i++)
          box(g, -17 + i * (v === 4 ? 8 : 15), -13, 4, 27, "#d2e1d1", 1);
      }
      if (v === 3) {
        disk(g, 0, 0, 13, "#496973");
        disk(g, 0, 0, 9, "#b7dad9");
        for (let i = 0; i < 4; i++)
          disk(
            g,
            Math.cos((i * TAU) / 4) * 16,
            Math.sin((i * TAU) / 4) * 16,
            3,
            "#d7e7de",
          );
      }
      if (v === 5) {
        disk(g, 0, 0, 14, "#234e60");
        g.strokeStyle = "#a9e1df";
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(0, 0, 19, 8, time, 0, TAU);
        g.stroke();
      }
    }
    if (f === "gravity") {
      if (v === 0) {
        g.strokeStyle = "#c3bdad";
        g.lineWidth = 6;
        g.beginPath();
        g.arc(0, -2, 14, 0.1, Math.PI - 0.1);
        g.stroke();
        box(g, -18, -9, 8, 11, "#c47e73", 1);
        box(g, 10, -9, 8, 11, "#8bafc0", 1);
      }
      if (v === 1) {
        g.strokeStyle = "#b7c9b9";
        g.lineWidth = 2;
        for (const r of [7, 12, 18]) {
          g.beginPath();
          g.arc(0, 0, r, Math.PI * 0.12, Math.PI * 1.88);
          g.stroke();
        }
      }
      if (v === 2) {
        g.save();
        g.rotate(angle + Math.PI / 2);
        barrel(g, 0, -31, 14, 37, m, c);
        g.restore();
      }
      if (v === 3 || v === 5) {
        disk(g, 0, 0, v === 5 ? 13 : 10, "#152b3c");
        g.strokeStyle = "#b9acd7";
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(0, 0, 20, 8, time, 0, TAU);
        g.stroke();
        if (v === 5) {
          g.beginPath();
          g.ellipse(0, 0, 20, 8, -time, 0, TAU);
          g.stroke();
        }
      }
      if (v === 4) {
        disk(g, -9, 0, 8, "#596a88");
        disk(g, 9, 0, 8, "#b4c2d2");
        line(
          g,
          [
            [-16, 14],
            [0, 9],
            [16, 14],
          ],
          "#c8bfda",
          2,
        );
      }
    }
    if (f === "hex") {
      if (d.trait === "soul") {
        box(g, -12, -15, 24, 29, "#bec5ac", 3);
        box(g, -9, -12, 18, 23, "#5e6b80", 2);
        for (const x of [-6, 0, 6]) box(g, x, -12, 1, 23, "#c4c2a6", 0);
      }
      if (d.trait === "reflect") {
        g.save();
        g.rotate(-0.2);
        box(g, -13, -20, 26, 37, "#c9cfb8", 4);
        box(g, -10, -17, 20, 31, "#83a9b6", 3);
        line(
          g,
          [
            [-8, 9],
            [7, -13],
          ],
          "#c8e0db",
          3,
        );
        g.restore();
      }
      if (d.trait === "doom") {
        g.strokeStyle = "#d2c4bd";
        g.lineWidth = 4;
        g.beginPath();
        g.arc(0, 0, 17, -Math.PI * 0.8, Math.PI * 0.8);
        g.stroke();
        disk(g, -5, -2, 9, "#5d536d");
      }
    }
    if (
      d.id !== "ranger" &&
      ["burst", "scatter", "laser", "execution"].includes(f)
    ) {
      if (v === 1) {
        box(g, 14, -14, 10, 13, "#c1b08b", 2);
        box(g, 16, -11, 6, 4, c, 1);
      }
      if (v === 2) {
        line(
          g,
          [
            [-19, 10],
            [-25, 0],
            [-25, -20],
          ],
          "#a7c3b9",
          2,
        );
        disk(g, -25, -20, 3, c);
      }
      if (v === 3) {
        disk(g, 14, 1, 9, "#a1b09d");
        for (let i = 0; i < 6; i++)
          disk(
            g,
            14 + Math.cos((i * TAU) / 6) * 5,
            1 + Math.sin((i * TAU) / 6) * 5,
            1.5,
            "#3d535d",
          );
      }
      if (v === 4) {
        for (const side of [-1, 1]) {
          box(g, side * 20 - 3, -15, 6, 21, "#91a6a2", 2);
          vents(g, side * 20 - 3, -12, 5);
        }
      }
      if (v === 5) {
        for (const side of [-1, 1]) {
          box(g, side * 22 - 4, -11, 8, 29, "#bdc6b4", 3);
          box(g, side * 22 - 2, -8, 4, 7, c, 1);
        }
      }
    }
    if (level >= 2) {
      for (const side of [-1, 1]) disk(g, side * 21, 15, 1.5, "#cfccb0");
    }
    if (level >= 5) {
      box(g, -10, 16, 20, 6, "#304a55", 2);
      for (let i = 0; i < 3; i++)
        box(g, -7 + i * 6, 18, 3, 2, i === 1 ? "#dfc88e" : c, 0);
    }
    g.restore();
    return true;
  }
  const flameAtlas = new Map();
  function flameTexture(color) {
    if (flameAtlas.has(color)) return flameAtlas.get(color);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const g = canvas.getContext("2d"),
      r = g.createRadialGradient(32, 32, 0, 32, 32, 31);
    r.addColorStop(0, color + "d0");
    r.addColorStop(0.35, color + "a0");
    r.addColorStop(0.7, color + "35");
    r.addColorStop(1, color + "00");
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    flameAtlas.set(color, canvas);
    return canvas;
  }
  function flame(g, e, age, time, low = false) {
    if (e.form === "cryo") {
      g.save();
      g.translate(e.x, e.y);
      g.rotate(e.angle || 0);
      g.globalAlpha *= Math.max(0, 1 - age) * 0.5;
      for (let i = 0; i < (low ? 4 : 7); i++) {
        const u = i / (low ? 4 : 7),
          size = 8 + u * (e.r || 100) * 0.2,
          x = 20 + u * ((e.r || 100) - 20),
          y = Math.sin(time * 7 + i) * u * 12;
        g.drawImage(
          flameTexture("#a8d6de"),
          x - size,
          y - size * 0.5,
          size * 2,
          size,
        );
      }
      g.restore();
      return;
    }

    const range = e.r || 110,
      decay = Math.max(0, 1 - age),
      phase = time * 2.2 + (e.id || 0) * 0.17;
    g.save();
    g.translate(e.x, e.y);
    g.rotate(e.angle || 0);
    g.globalAlpha *= decay;
    // Connected, tapering tongues: coherent pressurised core, turbulent fuel edges.
    const glow = g.createLinearGradient(18, 0, range, 0);
    glow.addColorStop(0, "#b8d7f080");
    glow.addColorStop(0.1, "#fff2c8dc");
    glow.addColorStop(0.35, "#ffbd5bc0");
    glow.addColorStop(0.7, "#ee71367a");
    glow.addColorStop(1, "#933b1800");
    for (let j = 0; j < (low ? 2 : 4); j++) {
      g.fillStyle = glow;
      g.beginPath();
      g.moveTo(20, -2);
      const count = 12;
      for (let i = 0; i <= count; i++) {
        const u = i / count,
          x = 21 + u * (range - 21),
          w = (3 + u * range * 0.18) * (1 - u * 0.6),
          curl = Math.sin(u * 17 - phase * 8 + j * 1.9) * u * range * 0.055;
        g.lineTo(x, curl - w * (0.7 + 0.3 * Math.sin(u * 24 - phase * 12 + j)));
      }
      for (let i = count; i >= 0; i--) {
        const u = i / count,
          x = 21 + u * (range - 21),
          w = (3 + u * range * 0.18) * (1 - u * 0.6),
          curl = Math.sin(u * 17 - phase * 8 + j * 1.9) * u * range * 0.055;
        g.lineTo(
          x,
          curl + w * (0.65 + 0.35 * Math.sin(u * 21 - phase * 10 + j + 2)),
        );
      }
      g.closePath();
      g.fill();
    }
    // Detached wisps convect outwards; a few embers and soft smoke follow the tip.
    for (let i = 0; i < (low ? 3 : 9); i++) {
      const u = (i / 9 + phase * 0.45) % 1,
        x = 23 + u * (range - 20),
        y = Math.sin(i * 4 + phase * 4 + u * 8) * u * range * 0.14,
        size = 3 + u * 9;
      g.globalAlpha = decay * (1 - u) * 0.55;
      g.drawImage(
        flameTexture(i % 2 ? "#ffb44e" : "#f47c35"),
        x - size,
        y - size * 0.7,
        size * 2,
        size * 1.4,
      );
      if (!low && i % 3 === 0) {
        g.fillStyle = "#ffd88a";
        g.fillRect(x, y, 2, 1);
      }
    }
    if (!low)
      for (let i = 0; i < 4; i++) {
        const u = (phase * 0.25 + i * 0.25) % 1;
        g.globalAlpha = decay * (1 - u) * 0.13;
        g.drawImage(
          flameTexture("#6b716d"),
          range * (0.75 + u * 0.3) - 14,
          Math.sin(i + time * 2) * 13 - u * 14,
          28 + u * 25,
          20 + u * 20,
        );
      }
    g.globalAlpha = decay * 0.85;
    line(
      g,
      [
        [18, 0],
        [30, 0],
      ],
      "#8bceff",
      3,
    );
    line(
      g,
      [
        [23, 0],
        [range * 0.42, Math.sin(phase * 9) * 2],
      ],
      "#fff5ce",
      3,
    );
    g.restore();
  }

  function firebed(g, f, time, low = false) {
    g.save();
    g.translate(f.x, f.y);
    g.fillStyle = "#3d342c55";
    g.beginPath();
    g.ellipse(0, 0, f.r, f.r * 0.75, 0, 0, TAU);
    g.fill();
    const n = low ? 5 : 9;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4,
        r = f.r * (0.2 + (i % 3) * 0.22),
        x = Math.cos(a) * r,
        y = Math.sin(a) * r,
        size = 8 + Math.sin(time * 8 + i) * 3;
      g.globalAlpha = 0.65;
      g.drawImage(
        flameTexture(i % 2 ? "#e9a450" : "#ce753d"),
        x - size,
        y - size * 1.5,
        size * 2,
        size * 2,
      );
      g.globalAlpha = 1;
      disk(g, x, y, 1.5, "#edc077");
    }
    if (!low)
      for (let i = 0; i < 3; i++) {
        const u = (time * 0.35 + i * 0.32) % 1;
        g.globalAlpha = (1 - u) * 0.2;
        g.drawImage(
          flameTexture("#90958d"),
          -f.r * 0.6 + i * f.r * 0.55 - u * 4,
          -u * 28 - 12,
          24 + u * 20,
          20 + u * 20,
        );
      }
    g.restore();
  }
  function clockPulse(g, e, progress) {
    g.save();
    g.translate(e.x, e.y);
    g.globalAlpha *= 1 - progress;
    g.strokeStyle = "#b6dad2";
    g.lineWidth = 1.5;
    const r = (e.r || 120) * (0.4 + progress * 0.6);
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12;
      line(
        g,
        [
          [Math.cos(a) * (r - 6), Math.sin(a) * (r - 6)],
          [Math.cos(a) * r, Math.sin(a) * r],
        ],
        "#d0c69c",
        1.5,
      );
    }
    g.restore();
  }
  function orbImpact(g, e, age, low = false) {
    const color = e.color || "#c2a7ff",
      size = 10 + age * 27,
      n = low ? 4 : 8;
    g.save();
    g.translate(e.x, e.y);
    g.globalAlpha *= 1 - age;
    g.fillStyle = color;
    g.strokeStyle = color;
    g.lineWidth = 2;
    if (e.element === "arcane") {
      g.rotate(age * 2);
      g.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * TAU) / 6;
        i
          ? g.lineTo(Math.cos(a) * size, Math.sin(a) * size)
          : g.moveTo(size, 0);
      }
      g.closePath();
      g.stroke();
      g.beginPath();
      g.arc(0, 0, size * 0.65, 0, TAU);
      g.stroke();
    } else
      for (let i = 0; i < n; i++) {
        const a = (i * TAU) / n,
          x = Math.cos(a) * size,
          y = Math.sin(a) * size;
        if (e.element === "fire")
          g.drawImage(
            flameTexture(i % 2 ? "#ffb552" : "#e76a32"),
            x - 7,
            y - 10,
            14,
            20,
          );
        else if (e.element === "poison") {
          g.beginPath();
          g.arc(x, y - age * 12, 3 + (1 - age) * 3, 0, TAU);
          g.stroke();
        } else if (e.element === "lightning") {
          g.beginPath();
          g.moveTo(0, 0);
          g.lineTo(x * 0.4 + Math.sin(i + age * 20) * 6, y * 0.4);
          g.lineTo(x * 0.7 - 5, y * 0.7 + 4);
          g.lineTo(x, y);
          g.stroke();
        } else {
          g.save();
          g.translate(x, y);
          g.rotate(a);
          g.beginPath();
          g.moveTo(9, 0);
          g.lineTo(0, -4);
          g.lineTo(-5, 0);
          g.lineTo(0, 4);
          g.closePath();
          g.fill();
          g.restore();
        }
      }
    g.restore();
  }
  function iceCube(g, e, time, r) {
    if (!e.iceCubeUntil) return;
    const age = time - e.iceCubeUntil,
      w = r + 10,
      h = r + 13;
    g.save();
    if (age < 0) {
      const appear = Math.min(1, (time - e.iceCubeStart) * 10);
      g.globalAlpha *= Math.max(0.25, appear);
      g.fillStyle = "#98dce84a";
      g.strokeStyle = "#c8f2f4bf";
      g.lineWidth = 1.4;
      for (const side of [-1, 1]) {
        g.beginPath();
        g.moveTo(0, -h + 7);
        g.lineTo(side * w, -h);
        g.lineTo(side * w, h - 7);
        g.lineTo(0, h + 2);
        g.closePath();
        g.fill();
        g.stroke();
      }
      g.fillStyle = "#dcffff3c";
      g.beginPath();
      g.moveTo(-w, -h);
      g.lineTo(0, -h - 10);
      g.lineTo(w, -h);
      g.lineTo(0, -h + 7);
      g.closePath();
      g.fill();
      g.stroke();
      line(
        g,
        [
          [-w + 4, -h + 8],
          [-w + 4, h - 13],
        ],
        "#e0ffff9c",
        2,
      );
      line(
        g,
        [
          [4, -h + 14],
          [w - 5, -h + 7],
        ],
        "#eaffff90",
        2,
      );
      line(
        g,
        [
          [-w + 3, 3],
          [-5, -8],
          [3, -3],
          [w - 7, -13],
        ],
        "#c6f2f57a",
        1,
      );
      for (let i = 0; i < 3; i++) {
        const x = -w * 0.55 + i * w * 0.55,
          y = Math.sin(time * 4 + i) * 8;
        disk(g, x, y, 1.3, "#eaffff");
      }
    } else if (age < 0.3) {
      g.globalAlpha *= 1 - age / 0.3;
      g.fillStyle = "#bbeef3";
      for (let i = 0; i < 7; i++) {
        const a = (i * TAU) / 7,
          x = Math.cos(a) * (w + age * 40),
          y = Math.sin(a) * (h + age * 30);
        g.beginPath();
        g.moveTo(x, y - 4);
        g.lineTo(x + 5, y + 2);
        g.lineTo(x - 3, y + 3);
        g.fill();
      }
    }
    g.restore();
  }
  function deadshot(g, e, age, low = false) {
    const f = Math.max(0, Math.min(1, age)),
      dx = e.x2 - e.x,
      dy = e.y2 - e.y,
      angle = Math.atan2(dy, dx);
    g.save();
    g.globalAlpha *= 1 - f;
    g.lineCap = "round";
    if (!low) {
      g.strokeStyle = "#f35d4d35";
      g.lineWidth = 18 * (1 - f) + 3;
      g.beginPath();
      g.moveTo(e.x, e.y);
      g.lineTo(e.x2, e.y2);
      g.stroke();
    }
    g.strokeStyle = f < 0.18 ? "#fff6df" : "#efb18c";
    g.lineWidth = 5 * (1 - f) + 1;
    g.beginPath();
    g.moveTo(e.x, e.y);
    g.lineTo(e.x2, e.y2);
    g.stroke();
    g.translate(e.x2, e.y2);
    g.rotate(angle);
    if (!low && f < 0.18) {
      g.fillStyle = "#172432";
      g.beginPath();
      g.arc(0, 0, 38, 0, TAU);
      g.fill();
      g.fillStyle = "#fffae0";
      g.beginPath();
      g.moveTo(-45, 0);
      g.lineTo(-8, -7);
      g.lineTo(0, -38);
      g.lineTo(8, -7);
      g.lineTo(45, 0);
      g.lineTo(8, 7);
      g.lineTo(0, 38);
      g.lineTo(-8, 7);
      g.closePath();
      g.fill();
    }
    g.strokeStyle = "#f1c69e";
    g.lineWidth = 2.5 * (1 - f) + 0.5;
    g.beginPath();
    g.ellipse(0, 0, 12 + f * 42, 7 + f * 31, 0, 0, TAU);
    g.stroke();
    for (let i = 0; i < (low ? 4 : 10); i++) {
      const a = (i * TAU) / (low ? 4 : 10) + (e.id || 0);
      g.strokeStyle = i % 2 ? "#ffe4b8" : "#dc7960";
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(Math.cos(a) * (8 + f * 20), Math.sin(a) * (8 + f * 20));
      g.lineTo(Math.cos(a) * (18 + f * 49), Math.sin(a) * (18 + f * 49));
      g.stroke();
    }
    g.restore();
  }
  function magicStatus(g, e, time, low = false) {
    const status = e.magicStatuses;
    if (!status) return;
    g.save();
    const seed = Number(String(e.id).replace(/\D/g, "")) || 0;
    for (const [type, until] of Object.entries(status)) {
      if (until <= time) continue;
      for (let i = 0; i < (low ? 2 : 4); i++) {
        const a = (i * TAU) / 4 + time * 1.8 + seed,
          x = Math.cos(a) * 20,
          y = Math.sin(a) * 13 - 4;
        if (type === "fire") {
          g.globalAlpha = 0.55;
          g.drawImage(
            flameTexture(i % 2 ? "#f7ba64" : "#ec8045"),
            x - 4,
            y - 7,
            8,
            14,
          );
        } else if (type === "poison") {
          g.strokeStyle = "#a7df76";
          g.lineWidth = 1.2;
          g.beginPath();
          g.arc(x, y - ((time * 12 + i * 7) % 18), 2.5, 0, TAU);
          g.stroke();
        } else if (type === "lightning") {
          g.strokeStyle = "#c6eefe";
          g.lineWidth = 1.3;
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x + Math.sin(time * 22 + i) * 7, y + 3);
          g.lineTo(x - 2, y + 9);
          g.stroke();
        } else {
          g.strokeStyle = "#d4f6f7";
          g.lineWidth = 1;
          line(
            g,
            [
              [x - 3, y],
              [x + 3, y],
            ],
            "#d4f6f7",
            1,
          );
          line(
            g,
            [
              [x, y - 3],
              [x, y + 3],
            ],
            "#d4f6f7",
            1,
          );
        }
      }
    }
    g.restore();
  }
  function undeadHands(g, x, y, f, heavy = false, low = false) {
    g.save();
    g.translate(x, y);
    const reach = Math.min(1, f * 4),
      sink = heavy ? 0 : Math.max(0, (f - 0.7) / 0.3);
    for (const side of [-1, 1]) {
      const wristX = side * (24 - 14 * reach),
        wristY = 14 - Math.min(1, f / 0.25) * (heavy ? 7 : 23) + sink * 38;
      g.strokeStyle = "#263228";
      g.lineWidth = 8;
      g.beginPath();
      g.moveTo(side * 36, 23);
      g.quadraticCurveTo(side * 29, 2, wristX, wristY);
      g.stroke();
      g.strokeStyle = "#87977b";
      g.lineWidth = 3;
      g.stroke();
      g.fillStyle = "#a9b59a";
      g.beginPath();
      g.ellipse(wristX, wristY - 4, 7, 9, -side * 0.5, 0, TAU);
      g.fill();
      for (let i = 0; i < (low ? 3 : 4); i++) {
        const fx = wristX + side * (i - 1) * 3,
          fy = wristY - 8;
        g.strokeStyle = "#c0c9ad";
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(fx, fy);
        g.quadraticCurveTo(
          fx - side * 5,
          fy - 13 * reach,
          fx - side * (3 + reach * 5),
          fy - 5 - 5 * reach + sink * 5,
        );
        g.stroke();
      }
    }
    g.restore();
  }
  function arrowImpact(g, e, f, low = false) {
    g.save();
    g.translate(e.x, e.y);
    g.rotate(e.angle || 0);
    g.globalAlpha *= 1 - f;
    g.strokeStyle = "#e6eed1";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-26 * (1 - f), 0);
    g.lineTo(13, 0);
    g.stroke();
    g.strokeStyle = "#bfd5bd";
    g.lineWidth = 1.5;
    for (let i = 0; i < (low ? 3 : 6); i++) {
      const a = (i * TAU) / 6;
      g.beginPath();
      g.moveTo(Math.cos(a) * 4, Math.sin(a) * 4);
      g.lineTo(Math.cos(a) * (9 + f * 17), Math.sin(a) * (9 + f * 17));
      g.stroke();
    }
    g.restore();
  }
  root.GridHardware = {
    tower,
    vehicle,
    flame,
    firebed,
    clockPulse,
    quad,
    orbImpact,
    iceCube,
    deadshot,
    magicStatus,
    undeadHands,
    arrowImpact,
  };
})(globalThis);
