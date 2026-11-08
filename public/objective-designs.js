const TAU = Math.PI * 2;

// Returns false for objects whose existing unique artwork is retained.
export function drawObjectiveDesign(c, a, o, time) {
  const { line, ellipse, polygon, text } = a;
  if (o.kind === "vent") {
    polygon(
      [
        [-51, 28],
        [-40, -12],
        [40, -12],
        [51, 28],
      ],
      "#332a2d",
      "#95684d",
    );
    for (let i = 0; i < 6; i++)
      line(-35 + i * 14, -8, -43 + i * 17, 23, "#131c24", 6);
    line(0, -10, 0, -63, "#7d7770", 13);
    c.save();
    c.translate(0, -65);
    c.rotate((o.progress || 0) * 1.8);
    c.strokeStyle = "#bf795c";
    c.lineWidth = 5;
    c.beginPath();
    c.arc(0, 0, 24, 0, TAU);
    c.stroke();
    for (let i = 0; i < 4; i++) {
      const t = (i * TAU) / 4;
      line(0, 0, Math.cos(t) * 24, Math.sin(t) * 24, "#bf795c", 4);
    }
    c.restore();
    for (let i = 0; i < 3; i++)
      ellipse(
        -25 + i * 25 + Math.sin(time * 2 + i) * 5,
        -27 - ((time * 22 + i * 17) % 32),
        8,
        15,
        "#bcc2bf33",
      );
  } else if (o.kind === "drain") {
    ellipse(0, 13, 54, 28, "#254453");
    c.strokeStyle = "#638e95";
    c.lineWidth = 3;
    c.beginPath();
    c.ellipse(0, 13, 54, 28, 0, 0, TAU);
    c.stroke();
    for (let i = 0; i < 5; i++)
      line(-33 + i * 16, -5, -33 + i * 16, 29, "#0d232e", 5);
    for (let i = 0; i < 3; i++) {
      c.strokeStyle = "#a9dedc55";
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(
        0,
        12,
        16 + i * 11 + Math.sin(time * 3 + i) * 3,
        5 + i * 5,
        time * 0.4,
        0,
        TAU,
      );
      c.stroke();
    }
    line(48, 12, 48, -53, "#8a9994", 9);
    line(36, -52, 60, -52, "#bed0be", 5);
    ellipse(48, -52, 17, 17, "#395d64");
    line(33, -52, 63, -52, "#d4d4b5", 3);
    line(48, -67, 48, -37, "#d4d4b5", 3);
  } else if (o.kind === "relay") {
    polygon(
      [
        [-43, 25],
        [-43, -8],
        [43, -8],
        [43, 25],
      ],
      "#343b48",
      "#83908b",
    );
    ellipse(0, -3, 28, 11, o.active ? "#badc8f" : "#576069");
    for (const side of [-1, 1]) {
      line(side * 30, -3, side * 30, -54, "#858c87", 6);
      for (let i = 0; i < 3; i++)
        ellipse(side * 30, -25 - i * 12, 10, 4, "#b6b4a1");
    }
    if (o.active) {
      const jitter = Math.floor(time * 12) % 2 ? 7 : -7;
      line(-30, -52, -7, -43 + jitter, "#d5f9b0", 3);
      line(-7, -43 + jitter, 8, -58 - jitter, "#d5f9b0", 3);
      line(8, -58 - jitter, 30, -52, "#d5f9b0", 3);
    }
    text(String((o.order || 0) + 1), 0, 22, 13, "#e5ebd1");
  } else if (o.kind === "anchor") {
    polygon(
      [
        [-30, 30],
        [-18, -73],
        [0, -104],
        [18, -73],
        [30, 30],
      ],
      "#6b6862",
      "#bdac89",
    );
    polygon(
      [
        [-25, -57],
        [25, -57],
        [39, -36],
        [-39, -36],
      ],
      "#a68a5e",
      "#322e30",
    );
    for (let i = 0; i < 4; i++)
      line(-19 + i * 12, -53, -9 + i * 12, -38, "#2c2a30", 5);
    for (const side of [-1, 1]) {
      line(side * 20, -10, side * 65, 27, "#706d63", 5);
      ellipse(side * 65, 27, 11, 7, "#a99d7f");
    }
    ellipse(0, -74, 5, 5, "#f9b86c");
  } else if (o.kind === "ice-lock") {
    polygon(
      [
        [-36, 20],
        [-43, -37],
        [-21, -73],
        [21, -73],
        [43, -37],
        [36, 20],
      ],
      "#294455",
      "#a6d2da",
    );
    ellipse(0, -25, 18, 25, "#92b6c28a");
    ellipse(0, -41, 8, 10, "#e3eeee");
    for (const side of [-1, 1])
      line(side * 12, -23, side * 19, -1, "#cee9ec", 4);
    for (let i = 0; i < 4; i++)
      line(-27 + i * 18, -63, -27 + i * 18, 13, "#263c51", 5);
    const rune = o.order || 0;
    line(-9, -85, 9, -85, "#b8e9ef", 2);
    for (let i = 0; i <= rune; i++)
      line(
        -rune * 5 + i * 10,
        -90,
        -rune * 5 + i * 10,
        -81,
        o.active ? "#edffff" : "#6b8794",
        2,
      );
  } else if (o.kind === "seal") {
    ellipse(0, -20, 43, 45, "#3e3440");
    c.strokeStyle = o.active ? "#f1d28d" : "#857656";
    c.lineWidth = 4;
    c.beginPath();
    c.arc(0, -20, 43, 0, TAU);
    c.stroke();
    for (let i = 0; i < 8; i++) {
      const t = (i * TAU) / 8;
      line(
        Math.cos(t) * 34,
        Math.sin(t) * 34 - 20,
        Math.cos(t) * 40,
        Math.sin(t) * 40 - 20,
        "#c5ad7b",
        2,
      );
    }
    if (o.active) {
      ellipse(0, -20, 24, 11, "#d1c39d");
      ellipse(0, -20, 5, 11, "#1b1a29");
    } else line(-23, -20, 23, -20, "#857656", 3);
    polygon(
      [
        [-9, 27],
        [0, 13],
        [9, 27],
        [0, 37],
      ],
      "#b29c74",
    );
  } else return false;
  if (o.maxHp > 1) {
    c.fillStyle = "#101923";
    c.fillRect(-30, 37, 60, 4);
    c.fillStyle = o.active ? "#c0e3d0" : "#737b86";
    c.fillRect(-30, 37, (60 * o.hp) / o.maxHp, 4);
  }
  return true;
}
