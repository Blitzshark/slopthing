(function (root) {
  "use strict";
  const C = 48,
    TAU = Math.PI * 2,
    clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
    palette = [
      {
        skin: "#8b423e",
        light: "#d19065",
        dark: "#3b2431",
        eye: "#ffcb62",
        fire: "#ffb55d",
      },
      {
        skin: "#67475f",
        light: "#c18c91",
        dark: "#302436",
        eye: "#f3dca0",
        fire: "#efbd76",
      },
      {
        skin: "#48634a",
        light: "#a1b17a",
        dark: "#233b39",
        eye: "#cbed76",
        fire: "#b2e777",
      },
    ];
  function disk(g, x, y, r, c) {
    if (r <= 0) return;
    g.fillStyle = c;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }
  function stroke(g, p, c, w = 2) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.beginPath();
    p.forEach((v, i) => (i ? g.lineTo(...v) : g.moveTo(...v)));
    g.stroke();
  }
  function neck(g, x, y, p, index, level) {
    const col = palette[index],
      n = 20,
      points = [],
      anchor = { x, y },
      bend = (index - 1) * 14,
      cp1 = { x: x + bend, y: y - 28 },
      cp2 = { x: p.x - (p.x - x) * 0.17 + bend, y: p.y + 15 };
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        u = 1 - t;
      points.push({
        x:
          u * u * u * anchor.x +
          3 * u * u * t * cp1.x +
          3 * u * t * t * cp2.x +
          t * t * t * p.x,
        y:
          u * u * u * anchor.y +
          3 * u * u * t * cp1.y +
          3 * u * t * t * cp2.y +
          t * t * t * p.y,
        w: 8 - t * 2 + (level >= 4 ? 1 : 0),
      });
    }
    const normals = points.map((p, i) => {
      const a = points[Math.max(0, i - 1)],
        b = points[Math.min(n, i + 1)],
        r = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      return { x: -(b.y - a.y) / r, y: (b.x - a.x) / r };
    });
    const skin = g.createLinearGradient(x - 12, y, p.x + 10, p.y);
    skin.addColorStop(0, col.dark);
    skin.addColorStop(0.45, col.skin);
    skin.addColorStop(0.72, col.light);
    skin.addColorStop(1, col.skin);
    g.fillStyle = skin;
    g.strokeStyle = col.dark;
    g.lineWidth = 1.2;
    g.beginPath();
    points.forEach((p, i) => {
      const v = normals[i];
      i
        ? g.lineTo(p.x + v.x * p.w, p.y + v.y * p.w)
        : g.moveTo(p.x + v.x * p.w, p.y + v.y * p.w);
    });
    for (let i = n; i >= 0; i--) {
      const p = points[i],
        v = normals[i];
      g.lineTo(p.x - v.x * p.w, p.y - v.y * p.w);
    }
    g.closePath();
    g.fill();
    g.stroke();
    for (let i = 3; i < n; i += 3) {
      const p = points[i],
        v = normals[i];
      stroke(
        g,
        [
          [p.x - v.x * 4, p.y - v.y * 4],
          [p.x + v.x * 3, p.y + v.y * 3],
        ],
        col.dark + "88",
        1,
      );
      if (level >= 3) {
        g.fillStyle = col.light;
        g.beginPath();
        g.moveTo(p.x + v.x * p.w, p.y + v.y * p.w);
        g.lineTo(p.x + v.x * (p.w + 5), p.y + v.y * (p.w + 5) - 3);
        g.lineTo(p.x + v.x * p.w + 3, p.y + v.y * p.w + 2);
        g.fill();
      }
    }
  }
  function head(g, p, index, level, time) {
    const col = palette[index],
      open = p.jaw;
    g.save();
    g.translate(p.x, p.y);
    g.rotate(p.angle);
    g.fillStyle = col.dark;
    g.beginPath();
    g.ellipse(1, 2, 15, 10, 0, 0, TAU);
    g.fill();
    // A separate hinged lower jaw keeps the bite readable as it opens and gulps.
    g.save();
    g.translate(-7, 4);
    g.rotate(open * 0.52);
    g.fillStyle = col.skin;
    g.beginPath();
    g.moveTo(-2, -1);
    g.quadraticCurveTo(6, -3, 23, -2);
    g.quadraticCurveTo(22, 7, 3, 7);
    g.closePath();
    g.fill();
    stroke(
      g,
      [
        [4, 5],
        [18, 3],
      ],
      col.light,
      1,
    );
    for (let j = 0; j < 4; j++) {
      g.fillStyle = "#e8d9b7";
      g.beginPath();
      g.moveTo(4 + j * 4, -1);
      g.lineTo(6 + j * 4, -5);
      g.lineTo(8 + j * 4, -1);
      g.fill();
    }
    g.restore();
    const skin = g.createLinearGradient(-12, -12, 13, 8);
    skin.addColorStop(0, col.light);
    skin.addColorStop(0.4, col.skin);
    skin.addColorStop(1, col.dark);
    g.fillStyle = skin;
    g.strokeStyle = col.dark;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(-13, -5);
    g.bezierCurveTo(-13, -17, 5, -15, 9, -9);
    g.quadraticCurveTo(19, -10, 18, -2);
    g.lineTo(12, 2);
    g.lineTo(2, 0);
    g.quadraticCurveTo(-9, 7, -13, -5);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = "#d8c4a1";
    for (const [x, size] of [
      [4, 4],
      [11, 5],
    ]) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x + 2, size + open);
      g.lineTo(x + 4, 0);
      g.fill();
    }
    const blink = (time * 0.47 + index * 1.41) % 4.8 < 0.08;
    if (!blink) {
      g.fillStyle = col.eye;
      g.beginPath();
      g.ellipse(-1, -7, 4.5, 2.7, -0.18, 0, TAU);
      g.fill();
      stroke(
        g,
        [
          [0, -9],
          [0, -5],
        ],
        "#241d2c",
        1.5,
      );
      disk(g, -2, -8, 0.8, "#fff1cc");
    } else
      stroke(
        g,
        [
          [-5, -7],
          [3, -7],
        ],
        col.dark,
        1.2,
      );
    stroke(
      g,
      [
        [-7, -11],
        [3, -10],
      ],
      col.dark,
      2,
    );
    disk(g, 13, -6, 1.5, "#261f2b");
    g.fillStyle = index === 1 ? "#c5b495" : "#b8a488";
    g.beginPath();
    g.moveTo(-10, -9);
    g.quadraticCurveTo(-18, -16, -11, -23 - (level >= 5 ? 4 : 0));
    g.quadraticCurveTo(-8, -15, -5, -11);
    g.fill();
    if (index === 2) {
      g.fillStyle = col.light;
      g.beginPath();
      g.moveTo(-11, -4);
      g.lineTo(-23, -11);
      g.lineTo(-18, -2);
      g.lineTo(-23, 5);
      g.lineTo(-11, 2);
      g.fill();
    }
    if (index === 0 || level >= 4) {
      g.fillStyle = "#6d635f";
      g.beginPath();
      g.moveTo(-2, -12);
      g.lineTo(-3, -20);
      g.lineTo(4, -12);
      g.fill();
    }
    if (
      !p.breathing &&
      !p.grab &&
      !p.digest &&
      (time + index * 0.6) % 3.2 < 0.16
    ) {
      stroke(
        g,
        [
          [15, 2],
          [22, 3],
          [25, 1],
        ],
        index === 2 ? "#8eab6b" : "#bd7b87",
        1,
      );
      stroke(
        g,
        [
          [22, 3],
          [25, 5],
        ],
        "#9b6679",
        1,
      );
    }
    if (p.breathing) {
      disk(g, 14, 2, 4, index === 2 ? "#b6df81" : "#ffd9a1");
      disk(g, 14, 2, 1.8, "#fff2cf");
    }
    g.restore();
  }
  function body(g, level, time, t) {
    const digest = t?.hydraDigestUntil > time,
      breath =
        1 + Math.sin(time * (digest ? 1.2 : 1.9)) * (digest ? 0.065 : 0.025);
    g.save();
    g.scale(1, breath);
    g.fillStyle = "#192f35aa";
    g.beginPath();
    g.ellipse(1, 15, 35, 18, 0, 0, TAU);
    g.fill();
    // Coiled tail, folded wing membranes and a muscular scaled torso.
    stroke(
      g,
      [
        [17, 16],
        [32, 21],
        [39, 13],
        [34, 4],
        [24, 7],
      ],
      "#253b36",
      9,
    );
    stroke(
      g,
      [
        [18, 14],
        [32, 18],
        [36, 12],
      ],
      "#829271",
      3,
    );
    for (const side of [-1, 1]) {
      g.fillStyle = "#4a3441";
      g.strokeStyle = "#887363";
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(side * 10, -1);
      g.lineTo(side * 33, -14);
      g.quadraticCurveTo(side * 25, 1, side * 36, 10);
      g.lineTo(side * 20, 9);
      g.lineTo(side * 10, 5);
      g.closePath();
      g.fill();
      g.stroke();
      stroke(
        g,
        [
          [side * 11, 2],
          [side * 28, 1],
          [side * 33, -11],
        ],
        "#ac8a73",
        1,
      );
    }
    const skin = g.createLinearGradient(-18, -8, 24, 23);
    skin.addColorStop(0, "#9a8064");
    skin.addColorStop(0.4, "#575e4c");
    skin.addColorStop(1, "#233c38");
    g.fillStyle = skin;
    g.strokeStyle = "#1e3234";
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(-20, 0);
    g.bezierCurveTo(-26, 13, -18, 25, 0, 24);
    g.bezierCurveTo(20, 27, 28, 11, 20, 0);
    g.quadraticCurveTo(1, -13, -20, 0);
    g.fill();
    g.stroke();
    g.fillStyle = digest ? "#aa9471" : "#9c9375";
    g.beginPath();
    g.ellipse(0, 11, digest ? 13 : 10, 12, 0, 0, TAU);
    g.fill();
    for (let i = 0; i < 4; i++)
      stroke(
        g,
        [
          [-7, 3 + i * 5],
          [0, 5 + i * 5],
          [7, 3 + i * 5],
        ],
        "#4c594e",
        1.2,
      );
    for (const side of [-1, 1]) {
      stroke(
        g,
        [
          [side * 17, 4],
          [side * 27, 15],
          [side * 22, 25],
        ],
        "#4e6352",
        8,
      );
      for (let i = 0; i < 3; i++) {
        stroke(
          g,
          [
            [side * (18 + i * 4), 24],
            [side * (19 + i * 4), 29],
          ],
          "#d0c3a1",
          1.7,
        );
      }
      if (level >= 4) {
        for (let i = 0; i < 3; i++) {
          g.fillStyle = "#bca88d";
          g.beginPath();
          g.moveTo(side * (15 + i * 3), -2 + i * 4);
          g.lineTo(side * (23 + i * 3), -7 + i * 4);
          g.lineTo(side * (19 + i * 3), 4 + i * 4);
          g.fill();
        }
      }
    }
    if (level >= 5) {
      for (const x of [-9, 0, 9]) {
        g.fillStyle = "#b6a286";
        g.beginPath();
        g.moveTo(x - 3, -5);
        g.lineTo(x, -14);
        g.lineTo(x + 3, -5);
        g.fill();
      }
    }
    g.restore();
  }
  function tower(g, d, level, angle, time, t) {
    g.save();
    body(g, level, time, t);
    if (!t?.hydraWorld) {
      const fake = t || { x: 0, y: 0, level };
      for (let i = 0; i < 3; i++) {
        const p = root.GridHydra.headPose(fake, time, i);
        neck(g, [-14, 0, 14][i], 6, p, i, level);
        head(g, p, i, level, time);
      }
    }
    g.restore();
  }
  function breath(g, t, p, h, game, low) {
    const time = game.time,
      poison = h.element === "poison",
      fade = clamp((h.until - time) / 0.3, 0, 1),
      reach = Math.min(game.stats(t).range, h.reach || game.stats(t).range),
      phase = time * 8;
    g.save();
    g.translate(t.x + p.mouthX, t.y + p.mouthY);
    g.rotate(h.angle);
    g.globalAlpha = fade;
    const jet = g.createLinearGradient(0, 0, reach, 0);
    jet.addColorStop(0, poison ? "#d4eaa2e0" : "#fff0c5ee");
    jet.addColorStop(0.2, poison ? "#9fc96caa" : "#ffc06ecc");
    jet.addColorStop(0.7, poison ? "#6b9d614d" : "#dd694b66");
    jet.addColorStop(1, poison ? "#64876700" : "#b9463b00");
    g.fillStyle = jet;
    g.beginPath();
    g.moveTo(0, -2);
    for (let i = 1; i <= 12; i++) {
      const f = i / 12;
      g.lineTo(f * reach, -(3 + f * 16) * (1 + Math.sin(phase + i * 2) * 0.18));
    }
    for (let i = 12; i >= 1; i--) {
      const f = i / 12;
      g.lineTo(
        f * reach,
        (3 + f * 16) * (1 + Math.sin(phase + i * 2 + 2) * 0.18),
      );
    }
    g.lineTo(0, 2);
    g.closePath();
    g.fill();
    if (poison) {
      for (let i = 0; i < (low ? 6 : 13); i++) {
        const f = (time * 0.8 + i * 0.137) % 1,
          x = f * reach,
          y = Math.sin(i * 5 + time) * f * 14;
        g.globalAlpha = fade * (1 - f) * 0.35;
        disk(g, x, y, 4 + f * 11, i % 2 ? "#94b671" : "#b7ce82");
      }
    } else {
      for (let i = 0; i < (low ? 7 : 18); i++) {
        const f = (time * 1.5 + i * 0.073) % 1;
        g.globalAlpha = fade * (1 - f) * 0.8;
        const x = f * reach,
          y = Math.sin(i * 3 + time * 5) * f * 12;
        g.fillStyle = i % 3 ? "#ffbf70" : "#fff1c3";
        g.beginPath();
        g.moveTo(x - 5, y);
        g.quadraticCurveTo(x + 3, y - 5 - f * 7, x + 8, y);
        g.quadraticCurveTo(x + 2, y + 4 + f * 4, x - 5, y);
        g.fill();
      }
    }
    g.restore();
  }
  function draw(g, game, low = false) {
    for (const t of game.towers) {
      if (t.kind !== "hydra") continue;
      g.save();
      g.translate(t.x, t.y);
      if (t.mimic) g.filter = "grayscale(1) brightness(1.6)";
      for (let i = 0; i < 3; i++) {
        const p = root.GridHydra.headPose(t, game.time, i);
        neck(g, [-14, 0, 14][i], 6, p, i, t.level);
        head(g, p, i, t.level, game.time);
      }
      g.restore();
      for (let i = 0; i < 3; i++) {
        const p = root.GridHydra.headPose(t, game.time, i),
          h = t.hydraHeads?.[i];
        if (p.breathing && h && t.stunUntil <= game.time)
          breath(g, t, p, h, game, low);
      }
      if (t.hydraDigestUntil > game.time) {
        g.save();
        g.fillStyle = "#dfd4b3";
        g.font = "9px monospace";
        g.textAlign = "center";
        g.fillText(
          "DIGESTING " + Math.ceil(t.hydraDigestUntil - game.time) + "s",
          t.x,
          t.y + 43,
        );
        g.restore();
      }
      const meal = game.time - (t.lastHydraMealAt ?? -10);
      if (meal >= 0 && meal < 1) {
        g.save();
        g.globalAlpha = 1 - meal;
        g.fillStyle = "#b6d69c";
        g.font = "bold 12px monospace";
        g.textAlign = "center";
        g.fillText("+2 HP", t.x, t.y - 50 - meal * 18);
        g.restore();
      }
    }
  }
  root.GridHydraArt = { tower, draw };
})(globalThis);
