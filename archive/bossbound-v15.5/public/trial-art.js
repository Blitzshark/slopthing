import { drawObjectiveDesign } from "./objective-designs.js";
const TAU = Math.PI * 2;
export function drawTrialObject(c, a, o, time) {
  if (!o.kind.startsWith("trial-")) return false;
  const { line, ellipse, polygon, text } = a,
    color = o.active === false ? "#6c7b86" : "#bce5d9",
    v = o.visual;
  const alias = {
    vent: "vent",
    fuse: "relay",
    wheel: "drain",
    relay: "relay",
    rift: "portal",
  }[v];
  if (alias) drawObjectiveDesign(c, a, { ...o, kind: alias }, time);
  if (v === "rune") {
    ellipse(0, 12, 40, 19, "#605747");
    polygon(
      [
        [-25, -5],
        [0, -54],
        [25, -5],
      ],
      "#423d44",
      color,
    );
    const n = o.order || 0;
    line(-10, -16, 0, -36, color, 3);
    line(0, -36, 10, -16, color, 3);
    for (let i = 0; i <= n; i++)
      line(-9, -17 + i * 6, 9, -17 + i * 6, color, 2);
  } else if (v === "rift") {
    ellipse(0, -15, 32, 52, "#14152b");
    c.strokeStyle = color;
    c.lineWidth = 4;
    c.beginPath();
    c.ellipse(0, -15, 32, 52, Math.sin(time) * 0.08, 0, TAU);
    c.stroke();
  } else if (v === "vial") {
    polygon(
      [
        [-10, -60],
        [10, -60],
        [10, -38],
        [25, -18],
        [25, 16],
        [-25, 16],
        [-25, -18],
        [-10, -38],
      ],
      "#4c747f",
      "#bad9d4",
    );
    polygon(
      [
        [-19, -14],
        [19, -14],
        [19, 10],
        [-19, 10],
      ],
      "#78d7de",
    );
    line(-13, -62, 13, -62, "#b3ab8e", 6);
    ellipse(-8, -28, 3, 10, "#d6eeee");
  } else if (v === "battery") {
    polygon(
      [
        [-25, -43],
        [25, -43],
        [25, 17],
        [-25, 17],
      ],
      "#465155",
      "#bfb58f",
    );
    line(-16, -49, -6, -49, "#d1bf8d", 7);
    line(8, -49, 18, -49, "#d1bf8d", 7);
    polygon(
      [
        [3, -35],
        [-9, -12],
        [1, -12],
        [-4, 8],
        [14, -20],
        [4, -20],
      ],
      "#efd298",
    );
  } else if (v === "bellows") {
    for (let i = 0; i < 6; i++)
      polygon(
        [
          [-30 + i * 10, -40],
          [-37 + i * 10, 12],
          [-25 + i * 10, 12],
          [-20 + i * 10, -40],
        ],
        i % 2 ? "#5b3336" : "#8f5c4f",
        "#b28f73",
      );
    line(-37, -44, 37, -44, "#312d34", 8);
    line(-37, 16, 37, 16, "#312d34", 8);
    if (!o.active)
      polygon(
        [
          [-40, -44],
          [40, -44],
          [40, 18],
          [-40, 18],
        ],
        "#43484d",
        "#958c7c",
      );
  } else if (v === "brazier") {
    line(-18, 13, -24, 32, "#a89d86", 5);
    line(18, 13, 24, 32, "#a89d86", 5);
    polygon(
      [
        [-34, -8],
        [34, -8],
        [22, 17],
        [-22, 17],
      ],
      "#746353",
      "#c8b692",
    );
    for (let i = 0; i < 3; i++)
      polygon(
        [
          [-25 + i * 18, -8],
          [-15 + i * 18, -61 - Math.sin(time * 5 + i) * 9],
          [-2 + i * 18, -8],
        ],
        i % 2 ? "#ffd69e" : "#eab574",
      );
  } else if (v === "mirror") {
    c.save();
    c.rotate(Math.sin(time * 0.8 + (o.order || 0)) * 0.15);
    polygon(
      [
        [-26, -54],
        [26, -54],
        [26, 13],
        [-26, 13],
      ],
      "#a3c5d1",
      "#e0e6dc",
    );
    polygon(
      [
        [-20, -47],
        [20, -47],
        [-20, 4],
      ],
      "#d5e8eb",
    );
    line(-14, -42, 12, 2, "#f0f5ef", 2);
    c.restore();
  } else if (v === "core") {
    ellipse(0, -18, 30, 36, "#3a454a");
    ellipse(0, -18, 18, 27, "#c0e98a");
    for (let i = 0; i < 3; i++) {
      c.strokeStyle = "#a1b394";
      c.lineWidth = 3;
      c.beginPath();
      c.ellipse(0, -18, 42, 13 + i * 9, time * 0.6 + i, 0, TAU);
      c.stroke();
    }
  } else if (v === "pod" || v === "parasite") {
    ellipse(
      0,
      -20,
      v === "pod" ? 27 : 19,
      35,
      v === "pod" ? "#7a5968" : "#6f9390",
    );
    for (const side of [-1, 1])
      for (let i = 0; i < 3; i++)
        line(side * 16, -33 + i * 17, side * 35, -42 + i * 20, "#b8b28b", 3);
    line(0, -48, 0, 6, "#d4c5a0", 3);
    ellipse(0, -20, 5, 12, "#1f2b35");
  } else if (v === "soil") {
    ellipse(0, 8, 56, 23, "#344b3b");
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 18;
      line(x, 9, x + 7, -34, "#97aa6e", 4);
      ellipse(x + 12, -28, 12, 6, "#bdc78b");
    }
  } else if (v === "bell") {
    line(0, -72, 0, -51, "#ad9c7b", 4);
    polygon(
      [
        [-20, -53],
        [20, -53],
        [38, 8],
        [48, 17],
        [-48, 17],
        [-38, 8],
      ],
      "#8e7a52",
      "#d2bc89",
    );
    ellipse(0, 18, 48, 9, "#3d4143");
    ellipse(0, 13, 10, 12, "#d7c49a");
    ellipse(0, -24, 13, 14, "#8fcdd5");
  } else if (v === "sigil") {
    polygon(
      [
        [0, -61],
        [26, -22],
        [0, 15],
        [-26, -22],
      ],
      o.ready === false ? "#50455e" : "#c8aedb",
      "#e0ccdf",
    );
    ellipse(0, -22, 11, 6, "#281f38");
    line(0, -38, 0, -6, "#eee0e8", 2);
  } else if (v === "clock") {
    ellipse(0, -20, 26, 26, "#3d3542");
    c.strokeStyle = "#d5bc85";
    c.lineWidth = 4;
    c.beginPath();
    c.arc(0, -20, 26, 0, TAU);
    c.stroke();
    line(0, -20, Math.cos(time) * 17, -20 + Math.sin(time) * 17, "#e7d8a6", 3);
    line(0, -20, -10, -33, "#b6bfae", 2);
  }
  if (v === "hourglass") {
    polygon(
      [
        [-17, -48],
        [17, -48],
        [0, -20],
        [17, 9],
        [-17, 9],
        [0, -20],
      ],
      o.active ? "#e9cb7f" : "#81756a",
    );
    line(-20, -51, 20, -51, "#d8bc86", 4);
    line(-20, 12, 20, 12, "#d8bc86", 4);
  }
  if (o.kind === "trial-cache")
    text(o.guardId && !o.ready ? "DEFEAT WARDEN" : "TAKE", 0, 53, 10, color);
  if (o.kind === "trial-escort")
    text("HOLD INTERACT · GUIDE", 0, 54, 10, color);
  if (o.maxHp > 1) {
    c.fillStyle = "#18212a";
    c.fillRect(-30, 32, 60, 4);
    c.fillStyle = color;
    c.fillRect(-30, 32, (60 * o.hp) / o.maxHp, 4);
  }
  return true;
}
