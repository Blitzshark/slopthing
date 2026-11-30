(function (root) {
  "use strict";
  const { W, H, R, MAPS, clamp } = root.LastLight,
    assets = root.LastLightAssets,
    TAU = Math.PI * 2;
  root.createLastLightArt = function (c) {
    const floors = new Map();
    const round = (g, x, y, w, h, r = 6) => {
      g.beginPath();
      g.roundRect(x, y, w, h, r);
    };
    function floor(index) {
      let f = floors.get(index);
      if (!f || f.ready !== assets.ready) {
        const canvas = document.createElement("canvas");
        canvas.width = W;
        canvas.height = H;
        const g = canvas.getContext("2d"),
          m = MAPS[index];
        g.fillStyle = "#111f29";
        g.fillRect(0, 0, W, H);
        g.fillStyle = m.floor;
        round(g, 42, 58, W - 84, H - 100, 18);
        g.fill();
        g.save();
        round(g, 48, 64, W - 96, H - 112, 12);
        g.clip();
        for (let y = 64, row = 0; y < H - 48; y += 64, row++)
          for (let x = 48, col = 0; x < W - 48; x += 64, col++) {
            g.fillStyle = (row + col) % 2 ? m.floor : m.tile;
            g.fillRect(x + 1, y + 1, 62, 62);
          }
        if (assets.images.floor) {
          g.globalAlpha = 0.13;
          g.fillStyle = g.createPattern(assets.images.floor, "repeat");
          g.fillRect(48, 64, W - 96, H - 112);
          g.globalAlpha = 1;
        }
        g.strokeStyle = m.accent + "1a";
        g.lineWidth = 2;
        g.strokeRect(82, 98, W - 164, H - 180);
        g.fillStyle = "#06152227";
        for (let y = 180; y < H - 90; y += 245) {
          g.fillRect(60, y, W - 120, 16);
          for (let x = 180; x < W - 100; x += 285)
            g.fillRect(x, 70, 10, H - 140);
        }
        g.save();
        g.translate(W / 2, H / 2);
        g.strokeStyle = m.accent + "20";
        g.lineWidth = 2;
        for (const r of [90, 105, 200]) {
          g.beginPath();
          g.arc(0, 0, r, 0, TAU);
          g.stroke();
        }
        for (let i = 0; i < 8; i++) {
          g.save();
          g.rotate((i * TAU) / 8);
          g.fillStyle = m.accent + "33";
          g.fillRect(110, -2, 13, 4);
          g.restore();
        }
        g.fillStyle = "#112730";
        round(g, -29, -29, 58, 58, 12);
        g.fill();
        g.fillStyle = m.accent + "88";
        round(g, -13, -13, 26, 26, 5);
        g.fill();
        g.restore();
        for (let i = 0; i < 7; i++) {
          g.fillStyle = "#d3dfc906";
          g.beginPath();
          g.moveTo(i * 235, 64);
          g.lineTo(i * 235 + 65, 64);
          g.lineTo(i * 235 + 330, H);
          g.lineTo(i * 235 + 180, H);
          g.fill();
        }
        g.restore();
        g.strokeStyle = "#a6c6bb33";
        g.lineWidth = 8;
        round(g, 44, 60, W - 88, H - 104, 16);
        g.stroke();
        g.strokeStyle = "#07121c";
        g.lineWidth = 5;
        round(g, 42, 58, W - 84, H - 100, 18);
        g.stroke();
        for (let x = 140; x < W - 80; x += 230) {
          g.fillStyle = m.accent + "55";
          round(g, x, 57, 48, 5, 2);
          g.fill();
        }
        const v = g.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 850);
        v.addColorStop(0, "#020e1800");
        v.addColorStop(1, "#020e1866");
        g.fillStyle = v;
        g.fillRect(0, 0, W, H);
        f = { canvas, ready: assets.ready };
        floors.set(index, f);
      }
      c.drawImage(f.canvas, 0, 0);
    }
    function prop(o, index) {
      c.save();
      c.translate(o.x, o.y);
      c.fillStyle = "#04131a88";
      round(c, -o.w / 2 + 6, -o.h / 2 + 9, o.w, o.h, 5);
      c.fill();
      if (assets.ready && o.kind !== "wall") {
        if (o.kind === "plant") {
          c.fillStyle = "#6c8d82";
          round(c, -o.w / 2, -o.h / 2, o.w, o.h, 9);
          c.fill();
          const im = assets.images.plant;
          if (im)
            c.drawImage(im, -o.w * 0.43, -o.h * 0.48, o.w * 0.86, o.h * 0.86);
        } else {
          const prefix = o.kind === "sofa" ? "sofa" : "table";
          for (let i = 0; i < 3; i++) {
            const im = assets.images[prefix + ["Left", "Middle", "Right"][i]];
            if (im)
              c.drawImage(
                im,
                -o.w / 2 + (i * o.w) / 3,
                -o.h / 2 - 3,
                o.w / 3 + 1,
                o.h,
              );
          }
        }
      } else {
        c.fillStyle = MAPS[index].accent + "65";
        round(c, -o.w / 2, -o.h / 2 - 3, o.w, o.h, 5);
        c.fill();
        c.fillStyle = "#e7efcd2a";
        c.fillRect(-o.w / 2 + 5, -o.h / 2 + 2, o.w - 10, 4);
      }
      c.restore();
    }
    function body(p, t, hero = false, alpha = 1) {
      c.save();
      c.globalAlpha = alpha;
      c.translate(p.x, p.y);
      const boss = p.kind === "boss",
        brute = p.kind === "brute",
        r = boss ? 37 : brute ? 26 : R,
        color = hero
          ? p.color
          : p.kind === "gunner"
            ? "#d4a4df"
            : p.kind === "charger"
              ? "#edb16e"
              : brute
                ? "#b7a9dd"
                : boss
                  ? "#eb9778"
                  : "#df927f";
      c.fillStyle = "#04111c88";
      c.beginPath();
      c.ellipse(2, 8, r + 5, r * 0.65, 0, 0, TAU);
      c.fill();
      if (hero || boss) {
        c.strokeStyle = color + (hero ? "aa" : "77");
        c.lineWidth = hero ? 2 : 3;
        c.beginPath();
        c.ellipse(0, 6, r + 7, r * 0.76, 0, 0, TAU);
        c.stroke();
      }
      if (hero && p.down) {
        c.rotate(0.9);
        c.globalAlpha *= 0.5;
      } else if (hero && p.invuln > t)
        c.globalAlpha *= 0.6 + Math.sin(t * 24) * 0.2;
      const sprite = hero
          ? p.sprite
          : boss
            ? "guard"
            : brute
              ? "thief0"
              : p.kind === "charger"
                ? "thief4"
                : p.kind === "gunner"
                  ? "guard"
                  : "thief2",
        pose =
          Math.hypot(p.vx || 0, p.vy || 0) > 30 && Math.sin(t * 16) > 0
            ? "hold"
            : "stand",
        im = assets.images[sprite + "_" + pose];
      c.save();
      c.rotate(p.angle || 0);
      if (im) {
        const w = boss ? 74 : brute ? 53 : 38,
          h = (im.height / im.width) * w;
        c.drawImage(im, -w / 2, -h / 2, w, h);
        if (!hero) {
          c.globalCompositeOperation = "source-atop";
        }
      } else {
        c.fillStyle = color;
        c.beginPath();
        c.arc(0, 0, r, 0, TAU);
        c.fill();
      }
      c.restore();
      if (!hero) {
        c.strokeStyle = color + "b0";
        c.lineWidth = boss ? 3 : 2;
        c.beginPath();
        c.arc(0, 0, r + 2, 0, TAU);
        c.stroke();
        if (eHit(p, t)) {
          c.fillStyle = "#ffe1b533";
          c.beginPath();
          c.arc(0, 0, r + 1, 0, TAU);
          c.fill();
        }
        if (p.hp < p.maxHp && !boss) {
          c.fillStyle = "#07131e";
          round(c, -r, -r - 16, r * 2, 4, 2);
          c.fill();
          c.fillStyle = color;
          round(c, -r, -r - 16, r * 2 * clamp(p.hp / p.maxHp, 0, 1), 4, 2);
          c.fill();
        }
      }
      if (hero) {
        c.fillStyle = p.color;
        c.font = "bold 9px ui-sans-serif,system-ui";
        c.textAlign = "center";
        c.fillText("P" + (p.id + 1), 0, -35);
        if (p.levels.shield && p.shieldAt <= t && !p.down) {
          c.strokeStyle = "#b2e5d850";
          c.lineWidth = 2;
          c.beginPath();
          c.arc(0, 0, 29, 0, TAU);
          c.stroke();
        }
        if (p.down) {
          c.globalAlpha = 1;
          c.fillStyle = "#f1c7a0";
          c.font = "bold 22px system-ui";
          c.fillText("+", 0, -33);
          c.strokeStyle = p.color;
          c.lineWidth = 4;
          c.beginPath();
          c.arc(
            0,
            0,
            32,
            -Math.PI / 2,
            -Math.PI / 2 + TAU * clamp(p.revive / 1.8, 0, 1),
          );
          c.stroke();
        }
      }
      if (hero && p.levels.drone && !p.down) {
        for (let i = 0; i < p.levels.drone; i++) {
          const a = t * 1.6 + (i * TAU) / p.levels.drone,
            x = Math.cos(a) * 43,
            y = Math.sin(a) * 43;
          c.fillStyle = "#0d2634";
          round(c, x - 7, y - 7, 14, 14, 4);
          c.fill();
          c.strokeStyle = p.color;
          c.lineWidth = 1.5;
          c.stroke();
          c.fillStyle = p.color;
          c.fillRect(x - 3, y - 2, 6, 4);
        }
      }
      c.restore();
    }
    function eHit(p, t) {
      return p.hitAt > 0 && t - p.hitAt < 0.1;
    }
    function warnings(g) {
      for (const p of g.portals) {
        const time = clamp((p.at - g.time) / 0.7, 0, 1);
        c.save();
        c.translate(p.x, p.y);
        c.strokeStyle = p.kind === "boss" ? "#f3bb8199" : "#eaa38a66";
        c.fillStyle = "#c8756410";
        c.lineWidth = 2;
        c.beginPath();
        c.arc(0, 0, 26 + (1 - time) * 8, 0, TAU);
        c.fill();
        c.stroke();
        c.rotate(g.time * 2);
        for (let i = 0; i < 4; i++) {
          c.rotate(TAU / 4);
          c.fillRect(32, -2, 9, 4);
        }
        c.restore();
      }
      for (const e of g.enemies)
        if (e.mode === "windup") {
          const progress =
            1 -
            clamp((e.until - g.time) / (e.kind === "boss" ? 0.9 : 0.65), 0, 1);
          c.save();
          c.translate(e.x, e.y);
          c.strokeStyle = e.kind === "boss" ? "#f2bd7ccc" : "#df998abb";
          c.fillStyle = e.kind === "boss" ? "#edaf681b" : "#d7887520";
          c.lineWidth = 2;
          if (e.attack === 4) {
            c.beginPath();
            c.arc(0, 0, 150, 0, TAU);
            c.fill();
            c.stroke();
            c.beginPath();
            c.arc(0, 0, 150 * progress, 0, TAU);
            c.stroke();
          } else if (e.attack === 2) {
            c.beginPath();
            c.arc(0, 0, 55 + progress * 18, 0, TAU);
            c.stroke();
            for (let i = 0; i < 10; i++) {
              const a = (i * TAU) / 10;
              c.beginPath();
              c.moveTo(Math.cos(a) * 65, Math.sin(a) * 65);
              c.lineTo(Math.cos(a) * 90, Math.sin(a) * 90);
              c.stroke();
            }
          } else {
            c.rotate(e.angle);
            c.setLineDash([8, 9]);
            c.beginPath();
            c.moveTo(20, 0);
            c.lineTo(e.attack === 1 ? 270 : 360, 0);
            c.stroke();
            c.setLineDash([]);
            c.beginPath();
            c.moveTo(20, -10);
            c.lineTo(e.attack === 1 ? 260 : 350, -25);
            c.lineTo(e.attack === 1 ? 260 : 350, 25);
            c.lineTo(20, 10);
            c.closePath();
            c.fill();
          }
          c.restore();
        }
    }
    function drops(g, t) {
      for (const p of g.pickups) {
        const bob = Math.sin(t * 4 + p.x) * 2;
        c.fillStyle = p.heal ? "#b0dfad16" : "#91d5db14";
        c.beginPath();
        c.arc(p.x, p.y + 2, p.value >= 10 ? 22 : 12, 0, TAU);
        c.fill();
        if (p.heal) {
          c.fillStyle = "#b9dbab";
          round(c, p.x - 9, p.y - 9 + bob, 18, 18, 5);
          c.fill();
          c.fillStyle = "#285247";
          c.fillRect(p.x - 5, p.y - 1 + bob, 10, 3);
          c.fillRect(p.x - 1.5, p.y - 4 + bob, 3, 10);
        } else if (assets.images.gem) {
          const size = p.value >= 10 ? 28 : 17;
          c.drawImage(
            assets.images.gem,
            p.x - size / 2,
            p.y - size / 2 + bob,
            size,
            size,
          );
        } else {
          c.fillStyle = "#91d5db";
          c.fillRect(p.x - 4, p.y - 4 + bob, 8, 8);
        }
      }
    }
    function bullets(g, alpha) {
      for (const b of g.bullets) {
        const x = b.px + (b.x - b.px) * alpha,
          y = b.py + (b.y - b.py) * alpha,
          n = Math.hypot(b.vx, b.vy) || 1;
        c.strokeStyle = b.color + (b.enemy ? "bb" : "bb");
        c.lineWidth = b.enemy ? b.r * 1.25 : 2.4;
        c.lineCap = "round";
        c.beginPath();
        c.moveTo(
          x - (b.vx / n) * (b.enemy ? 14 : 22),
          y - (b.vy / n) * (b.enemy ? 14 : 22),
        );
        c.lineTo(x, y);
        c.stroke();
        c.fillStyle = b.enemy ? "#ffd5b8" : "#eef7df";
        c.beginPath();
        c.arc(x, y, b.enemy ? b.r * 0.6 : 2, 0, TAU);
        c.fill();
      }
    }
    return { floor, prop, body, warnings, drops, bullets };
  };
})(globalThis);
