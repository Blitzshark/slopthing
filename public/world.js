export const MAPS = ["sunset", "skyworks", "afterhours"];
export function randomSource(seed) {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function makeMap(id = "sunset", seed = 1) {
  if (!MAPS.includes(id)) id = "sunset";
  const random = randomSource(seed),
    m = {
      id,
      seed,
      name:
        id === "sunset"
          ? "SUNSET YARD"
          : id === "skyworks"
            ? "SKYWORKS"
            : "AFTER HOURS",
      gravity: id === "skyworks" ? -12 : -18,
      boxes: [],
      pads: [],
      spawn: { x: 0, y: 2, z: 8 },
      spawns: [],
      swing: { x: 4, y: 8, z: -9, length: 5.5 },
      palette:
        id === "sunset"
          ? [0xeac4a0, 0x91b9a1, 0xeb9f72]
          : id === "skyworks"
            ? [0xb3dce9, 0xdce6e3, 0xf7b165]
            : [0x202d48, 0x455376, 0xd4a0ff],
    };
  const box = (x, y, z, w, h, d, color, rx = 0, ry = 0, rz = 0, tag = "") =>
    m.boxes.push({ x, y, z, w, h, d, color, rx, ry, rz, tag });
  const pad = (x, z, kind = "launch", y = 0.08) => {
    m.pads.push({ x, y, z, kind, r: 1.7 });
    box(
      x,
      y - 0.04,
      z,
      3.8,
      0.16,
      3.8,
      kind === "launch" ? 0xe9a85f : 0x8abbe0,
      0,
      0,
      0,
      "pad",
    );
  };
  if (id === "sunset") {
    box(0, -0.55, 0, 66, 1, 56, 0xa2bca2, 0, 0, 0, "ground");
    box(0, -1.5, 0, 68, 1.5, 58, 0x8d9a85);
    box(0, 0.025, 0, 11, 0.07, 48, 0xdccbb2);
    box(0, 0.03, -8, 57, 0.08, 8, 0xdccbb2);
    for (const side of [-1, 1]) {
      box(side * 21, 1, -8, 12, 2, 16, 0xb8bdba);
      box(side * 13.8, 1, -8, 6, 0.35, 9, 0xe8b68b, 0, 0, side * 0.34, "ramp");
      box(side * 24, 2.3, -8, 6, 0.6, 8, 0xc4cfbf);
      box(side * 24, 3.15, -8, 5, 0.35, 4, 0xe0c2a2);
      for (let i = 0; i < 5; i++)
        box(
          side * 28,
          0.23 + i * 0.23,
          11 - i,
          6,
          0.46 + i * 0.46,
          1,
          0xc9bdb0,
        );
    }
    for (let i = 0; i < 9; i++) {
      const x = -27 + i * 6.7;
      box(x, 0.4, -26, 6, 0.8, 0.6, 0x9caa98);
      box(x, 0.4, 26, 6, 0.8, 0.6, 0x9caa98);
    }
    box(-15, 0.35, 13, 12, 0.7, 7, 0x8aaab0, 0, 0, 0, "pool");
    box(-15, 0.76, 13, 9, 0.12, 5.8, 0x76bcc8, 0, 0, 0, "water");
    box(-15, 1.1, 13, 2.2, 0.5, 8, 0xd5c9b2);
    box(17, 0.4, 15, 14, 0.8, 8, 0xb3bda6);
    box(17, 0.85, 15, 11, 0.08, 6, 0x85a5a2);
    pad(-9, -17);
    pad(22, 17, "bounce", 0.9);
    m.spawns = [
      [-24, 8],
      [-18, 1],
      [-9, 0],
      [0, -17],
      [8, 0],
      [14, 12],
      [23, 0],
      [0, 18],
      [-2, -8],
      [9, -15],
    ];
  } else if (id === "skyworks") {
    box(0, -0.6, 0, 27, 1.2, 27, 0xd6dfd9, 0, 0, 0, "ground");
    for (const [x, z, w, d] of [
      [-24, 0, 15, 20],
      [24, 0, 15, 20],
      [0, -24, 20, 15],
      [0, 24, 20, 15],
    ]) {
      box(x, -0.6, z, w, 1.2, d, 0xcedddb, 0, 0, 0, "ground");
      box(x, -1.6, z, w - 0.5, 0.9, d - 0.5, 0x778e9d);
    }
    for (const side of [-1, 1]) {
      box(side * 15.5, -0.3, 0, 10, 0.6, 4.5, 0xebba7b);
      box(0, -0.3, side * 15.5, 4.5, 0.6, 10, 0xebba7b);
      box(side * 23, 1.7, 0, 9, 3.4, 8, 0x86a5aa);
      box(side * 17.5, 1.6, 0, 7, 0.3, 5, 0xe8b17c, 0, 0, side * 0.45, "ramp");
    }
    box(0, 1, -6, 8, 2, 7, 0xa1bbc1);
    box(0, 1, 0, 7, 0.3, 7, 0xe9b987, -0.32, 0, 0, "ramp");
    pad(0, 26);
    pad(0, -26, "bounce");
    m.swing = { x: 0, y: 10, z: -4, length: 6 };
    m.spawn = { x: 0, y: 2, z: 8 };
    m.spawns = [
      [-23, 6],
      [-23, -6],
      [23, 6],
      [23, -6],
      [-6, 0],
      [6, 0],
      [0, -23],
      [-6, -23],
      [6, 23],
      [0, 23],
    ];
  } else {
    box(0, -0.5, 0, 62, 1, 50, 0x808997, 0, 0, 0, "ground");
    for (const side of [-1, 1]) {
      box(side * 31, 5, 0, 0.6, 10, 50, 0x394c63);
      box(0, 5, side * 25, 62, 10, 0.6, 0x394c63);
      box(side * 18, 1.6, -8, 14, 3.2, 12, 0xb5a48a);
      box(side * 18, 3.3, -8, 15, 0.2, 13, 0xdcc7a5);
      box(side * 9.5, 1.55, -8, 9, 0.3, 7, 0x819ba6, 0, 0, side * 0.4, "ramp");
      for (let i = 0; i < 4; i++)
        box(side * 28, 1 + i * 0.9, -17 + i * 8, 3, 2 + i * 1.8, 4, 0x65768b);
    }
    box(0, 0.04, 11, 14, 0.08, 19, 0xb19ebd);
    box(-6, 0.12, 11, 0.12, 0.16, 19, 0xe6c89a);
    box(6, 0.12, 11, 0.12, 0.16, 19, 0xe6c89a);
    for (let i = 0; i < 7; i++)
      box(-24 + i * 8, 8.5, 0, 0.22, 0.4, 49, 0x657c90);
    box(0, 0.7, -20, 9, 1.4, 3, 0x718b9b);
    pad(-24, 14);
    pad(24, 14, "bounce");
    m.spawns = [
      [-22, 5],
      [-13, 12],
      [-3, 18],
      [4, 5],
      [13, 11],
      [22, 5],
      [-3, -14],
      [4, -6],
      [-22, -15],
      [22, -16],
    ];
  }
  // Small seeded variation in the open spaces; no obstacle is placed on the spawn.
  for (let i = 0; i < 5; i++) {
    const spot = m.spawns[(i * 2) % m.spawns.length],
      x = spot[0] + (random() - 0.5) * 2,
      z = spot[1] + (random() - 0.5) * 2;
    box(
      x,
      0.45,
      z,
      1.4,
      0.9,
      1.4,
      m.palette[2],
      0,
      random() * Math.PI,
      0,
      "bumper",
    );
  }
  box(
    m.swing.x - 2.8,
    m.swing.y / 2,
    m.swing.z,
    0.35,
    m.swing.y,
    0.35,
    0x667c85,
  );
  box(
    m.swing.x + 2.8,
    m.swing.y / 2,
    m.swing.z,
    0.35,
    m.swing.y,
    0.35,
    0x667c85,
  );
  box(m.swing.x, m.swing.y, m.swing.z, 6, 0.3, 0.4, 0x80939a);
  return m;
}
