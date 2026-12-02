(function (root) {
  "use strict";
  const C = root.GridDefense.CELL,
    TAU = Math.PI * 2,
    clamp = root.GridDefense.clamp,
    plans = new WeakMap(),
    artists = new WeakMap();
  // A projected nose-camera feed. It reads the live battlefield; there is no
  // second simulation, network asset or general-purpose 3D mode to initialize.
  function draw(g, game, a, view, low = false) {
    const { x: ox = 0, y: oy = 0, w, h } = view,
      altitude = Math.max(C * 0.15, a.altitude ?? C * 16),
      tilt = 1.13,
      cs = Math.cos(tilt),
      sn = Math.sin(tilt),
      focal = Math.min(w, h * 1.8) * 0.75,
      cameraY = a.y + (altitude * cs) / sn,
      transform = (x, y, z = 0) => {
        const dx = (x - a.x) / C,
          dy = (y - cameraY) / C,
          dz = (z - altitude) / C;
        return { x: dx, y: -dy * sn + dz * cs, z: -dy * cs - dz * sn };
      },
      screen = (p) => ({
        x: w / 2 + (p.x * focal) / p.z,
        y: h / 2 - (p.y * focal) / p.z,
        depth: p.z,
      }),
      project = (x, y, z = 0) => {
        const p = transform(x, y, z);
        return p.z > 0.15 ? screen(p) : null;
      };
    g.save();
    g.beginPath();
    g.rect(ox, oy, w, h);
    g.clip();
    g.translate(ox, oy);
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#344b4e");
    sky.addColorStop(1, "#172b2c");
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    function face(points, color, stroke = null) {
      let poly = points.map((p) => transform(...p)),
        clipped = [];
      for (let i = 0; i < poly.length; i++) {
        const p = poly[i],
          q = poly[(i + 1) % poly.length],
          inside = p.z > 0.15,
          next = q.z > 0.15;
        if (inside) clipped.push(p);
        if (inside !== next) {
          const t = (0.15 - p.z) / (q.z - p.z);
          clipped.push({
            x: p.x + (q.x - p.x) * t,
            y: p.y + (q.y - p.y) * t,
            z: 0.15,
          });
        }
      }
      if (clipped.length < 3) return;
      const s = clipped.map(screen);
      if (
        s.every((p) => p.x < 0) ||
        s.every((p) => p.x > w) ||
        s.every((p) => p.y < 0) ||
        s.every((p) => p.y > h)
      )
        return;
      g.beginPath();
      s.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
      g.closePath();
      g.fillStyle = color;
      g.fill();
      if (stroke) {
        g.strokeStyle = stroke;
        g.lineWidth = 0.5;
        g.stroke();
      }
    }
    const tile = (x, y, ww, hh, color, z = 0) =>
        face(
          [
            [x, y, z],
            [x + ww, y, z],
            [x + ww, y + hh, z],
            [x, y + hh, z],
          ],
          color,
        ),
      box = (x, y, ww, hh, z, color) => {
        const x0 = x - ww / 2,
          x1 = x + ww / 2,
          y0 = y - hh / 2,
          y1 = y + hh / 2;
        face(
          [
            [x0, y0, 0],
            [x0, y1, 0],
            [x0, y1, z],
            [x0, y0, z],
          ],
          "#34464a",
        );
        face(
          [
            [x0, y1, 0],
            [x1, y1, 0],
            [x1, y1, z],
            [x0, y1, z],
          ],
          "#45595b",
        );
        face(
          [
            [x1, y0, 0],
            [x1, y1, 0],
            [x1, y1, z],
            [x1, y0, z],
          ],
          "#293e43",
        );
        tile(x0, y0, ww, hh, color, z);
      },
      m = game.arena,
      colors =
        m.theme === "snow"
          ? ["#90a5a1", "#8ba09b", "#9aadaa"]
          : m.theme === "quarry"
            ? ["#64716a", "#6a746a", "#5c6c64"]
            : ["#4b6658", "#4e6959", "#526d5b"],
      step = low ? 4 : 2;
    tile(-C * 20, -C * 20, m.w + C * 40, m.h + C * 40, "#334c48");
    for (let r = 0; r < m.rows; r += step)
      for (let c = 0; c < m.cols; c += step)
        tile(
          c * C,
          r * C,
          Math.min(step, m.cols - c) * C,
          Math.min(step, m.rows - r) * C,
          colors[((c * 7 + r * 11 + (game.seed || 0)) >>> 0) % 3],
          0.02,
        );
    for (const p of m.water || [])
      tile(p.c * C, p.r * C, p.w * C, p.h * C, "#446b72", 0.04);
    for (const path of m.paths)
      for (let i = 0; i < path.cells.length; i++) {
        const p = path.cells[i];
        tile(
          (p.c + 0.02) * C,
          (p.r + 0.02) * C,
          C * 0.96,
          C * 0.96,
          "#aaa58a",
          0.08,
        );
        if (i % 3 === 0)
          tile(
            (p.c + 0.43) * C,
            (p.r + 0.38) * C,
            C * 0.14,
            C * 0.24,
            "#d1cab0",
            0.1,
          );
      }
    for (const edge of [
      [m.w / 2, 0, m.w, C * 0.14],
      [m.w / 2, m.h, m.w, C * 0.14],
      [0, m.h / 2, C * 0.14, m.h],
      [m.w, m.h / 2, C * 0.14, m.h],
    ])
      box(...edge, C * 0.3, "#91a3a0");
    const base = m.paths[0].cells.at(-1);
    box(
      (base.c + 0.5) * C,
      (base.r + 0.5) * C,
      C * 1.5,
      C * 1.1,
      C * 0.7,
      game.baseUpgrades?.armor ? "#b3b79a" : "#91a49c",
    );
    let props = plans.get(m);
    if (!props) {
      props = root.GridDefense.sceneryPlan(m);
      plans.set(m, props);
    }
    const objects = [
      ...props.map((p) => ({
        type: "prop",
        p,
        x: (p.c + 0.5) * C,
        y: (p.r + 0.5) * C,
      })),
      ...game.towers.map((p) => ({ type: "tower", p, x: p.x, y: p.y })),
      ...game.enemies
        .filter((p) => !p.dead)
        .map((p) => ({ type: "enemy", p, x: p.x, y: p.y })),
      ...(game.baseSaws || []).map((p) => ({ type: "saw", p, x: p.x, y: p.y })),
    ]
      .map((o) => ({
        ...o,
        at: project(
          o.x,
          o.y,
          o.type === "enemy" && o.p.air ? C * 1.2 : C * 0.35,
        ),
      }))
      .filter(
        (o) =>
          o.at &&
          o.at.x > -150 &&
          o.at.x < w + 150 &&
          o.at.y > -200 &&
          o.at.y < h + 150,
      )
      .sort((a, b) => b.at.depth - a.at.depth);
    let art = artists.get(g);
    if (!art) {
      art = root.GridArt.create(g);
      artists.set(g, art);
    }
    for (const o of objects) {
      const p = o.p,
        scale = clamp(focal / o.at.depth / C, 0.05, 4);
      if (o.type === "prop") {
        const tree = ["pine", "tree", "bush"].includes(p.kind),
          rock = ["rock", "ice", "ore"].includes(p.kind);
        box(
          o.x,
          o.y,
          C * 0.55,
          C * 0.55,
          C * (tree ? 0.5 : rock ? 0.4 : 0.65),
          tree ? "#465e51" : rock ? "#8d9a91" : "#758783",
        );
        if (tree) {
          const top = project(o.x, o.y, C * 1.5),
            left = project(o.x - C * 0.5, o.y, C * 0.3),
            right = project(o.x + C * 0.5, o.y, C * 0.3);
          if (top && left && right) {
            g.fillStyle = "#36554a";
            g.beginPath();
            g.moveTo(top.x, top.y);
            g.lineTo(left.x, left.y);
            g.lineTo(right.x, right.y);
            g.closePath();
            g.fill();
          }
        }
      } else if (o.type === "tower") {
        box(o.x, o.y, C * 0.6, C * 0.6, C * 0.25, "#7c9694");
        g.save();
        g.translate(o.at.x, o.at.y);
        g.scale(scale, scale);
        root.GridArt.icon(
          g,
          0,
          0,
          p.kind,
          44,
          p.level,
          p.angle,
          game.time,
          0,
          p,
        );
        g.restore();
      } else if (o.type === "enemy") {
        if (!p.air) box(o.x, o.y, C * 0.45, C * 0.45, C * 0.3, "#8c796d");
        g.save();
        g.translate(o.at.x, o.at.y);
        g.scale(scale, scale);
        art.enemy({ ...p, x: 0, y: 0, px: 0, py: 0 }, game, 1, true);
        g.restore();
        const r = clamp(17 * scale, 5, 36);
        g.strokeStyle = p.kind === "boss" ? "#ffc993" : "#f18d7c";
        g.lineWidth = 1;
        for (const sx of [-1, 1])
          for (const sy of [-1, 1]) {
            g.beginPath();
            g.moveTo(o.at.x + sx * r, o.at.y + sy * (r - 5));
            g.lineTo(o.at.x + sx * r, o.at.y + sy * r);
            g.lineTo(o.at.x + sx * (r - 5), o.at.y + sy * r);
            g.stroke();
          }
      } else {
        g.save();
        g.translate(o.at.x, o.at.y);
        g.rotate(game.time * 12);
        g.strokeStyle = "#d6e4d8";
        g.lineWidth = 4 * scale;
        g.beginPath();
        g.arc(0, 0, 13 * scale, 0, TAU);
        g.stroke();
        g.restore();
      }
    }
    // The crosshair is the actual ground impact point, even while the camera descends.
    g.strokeStyle = "#c8e3d680";
    g.lineWidth = 1;
    g.beginPath();
    let drawn = false;
    for (let i = 0; i <= 48; i++) {
      const n = (i / 48) * TAU,
        p = project(
          a.x + Math.cos(n) * a.radius,
          a.y + Math.sin(n) * a.radius,
          0.2,
        );
      if (!p) {
        drawn = false;
        continue;
      }
      drawn ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y);
      drawn = true;
    }
    g.stroke();
    const vignette = g.createRadialGradient(
      w / 2,
      h / 2,
      h * 0.15,
      w / 2,
      h / 2,
      Math.max(w, h) * 0.7,
    );
    vignette.addColorStop(0, "#06161900");
    vignette.addColorStop(1, "#051316c0");
    g.fillStyle = vignette;
    g.fillRect(0, 0, w, h);
    const small = h < 350,
      margin = small ? 12 : 25,
      cx = w / 2,
      cy = h / 2,
      headerY = small ? margin : h - 180;
    g.strokeStyle = "#d6eee0";
    g.lineWidth = 1.3;
    for (const side of [-1, 1]) {
      g.beginPath();
      g.moveTo(cx + side * 9, cy);
      g.lineTo(cx + side * 27, cy);
      g.moveTo(cx, cy + side * 9);
      g.lineTo(cx, cy + side * 27);
      g.stroke();
    }
    g.strokeRect(cx - 5, cy - 5, 10, 10);
    g.fillStyle = "#152829c9";
    g.fillRect(margin, headerY, w - margin * 2, small ? 25 : 58);
    g.textAlign = "left";
    g.fillStyle = "#e0ede1";
    g.font = `bold ${small ? 11 : 15}px ui-monospace,monospace`;
    g.fillText(
      `P${a.owner + 1} · MISSILE CAMERA`,
      margin + 10,
      headerY + (small ? 17 : 23),
    );
    g.textAlign = small ? "right" : "left";
    g.fillStyle = a.boosted ? "#ffbf85" : "#c3ddd2";
    g.font = `${small ? 10 : 13}px ui-monospace,monospace`;
    g.fillText(
      a.boosted ? "BOOST ENGAGED" : `ALT ${(altitude / C).toFixed(1)} m`,
      small ? w - margin - 10 : margin + 10,
      headerY + (small ? 17 : 46),
    );
    const controls = small
      ? "WASD / ARROWS · DOUBLE W / ↑ BOOST · E STRIKE"
      : a.owner
        ? "ARROWS STEER · DOUBLE ↑ BOOST · ENTER STRIKE"
        : game.count === 1
          ? "WASD / ARROWS STEER · DOUBLE W / ↑ BOOST · E STRIKE"
          : "WASD STEER · DOUBLE W BOOST · E STRIKE";
    g.fillStyle = "#102426dd";
    g.fillRect(
      margin,
      h - margin - (small ? 27 : 37),
      w - margin * 2,
      small ? 27 : 37,
    );
    g.textAlign = "center";
    g.fillStyle = "#d9e9da";
    g.font = `${small ? 9 : 11}px ui-monospace,monospace`;
    g.fillText(controls, w / 2, h - margin - (small ? 10 : 14));
    if (!small) {
      g.textAlign = "left";
      g.font = "12px ui-monospace,monospace";
      g.fillText(
        `IMPACT ${Math.max(0, (a.flightLeft || 0) / (a.boosted ? 3 : 1)).toFixed(1)}s`,
        margin + 10,
        h - margin - 55,
      );
    }
    g.restore();
  }
  root.GridMissile = { draw };
})(globalThis);
