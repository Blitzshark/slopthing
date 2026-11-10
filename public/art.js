import { W, H, MAPS, rayDistance, laserActive, value, load } from "./shared.js";
import { assets } from "./assets.js";
const TAU = Math.PI * 2;
export function createArt(c) {
  const caches = new Map();
  const rr = (g, x, y, w, h, r = 8) => {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
  };
  function floor(index) {
    if (!caches.has(index) || (assets.ready && !caches.get(index).hasAssets)) {
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const g = canvas.getContext("2d"),
        m = MAPS[index];
      g.fillStyle = "#111e25";
      g.fillRect(0, 0, W, H);
      g.fillStyle = "#273338";
      rr(g, 32, 52, W - 64, H - 72, 22);
      g.fill();
      g.fillStyle = m.floor;
      rr(g, 50, 70, W - 100, 720, 12);
      g.fill();
      g.save();
      rr(g, 50, 70, W - 100, 720, 12);
      g.clip();
      for (let y = 70, row = 0; y < 800; y += 64, row++)
        for (let x = 50, col = 0; x < W - 50; x += 64, col++) {
          g.fillStyle = (col + row) % 2 ? m.tile : m.floor;
          g.fillRect(x + 1, y + 1, 62, 62);
        }
      if (assets.images.floor) {
        g.save();
        g.globalAlpha = 0.18;
        g.fillStyle = g.createPattern(assets.images.floor, "repeat");
        g.fillRect(50, 70, W - 100, 720);
        g.restore();
      }
      g.strokeStyle = "#09151a55";
      g.lineWidth = 2;
      g.strokeRect(85, 105, W - 170, 645);
      g.strokeStyle = m.accent + "22";
      g.lineWidth = 2;
      g.strokeRect(94, 114, W - 188, 627);
      for (let i = 0; i < 6; i++) {
        const x = 130 + i * 230;
        g.fillStyle = "#d8e3b109";
        g.beginPath();
        g.moveTo(x, 70);
        g.lineTo(x + 80, 70);
        g.lineTo(x + 270, 790);
        g.lineTo(x + 90, 790);
        g.fill();
      }
      for (const p of m.caches) {
        g.fillStyle = "#071a1844";
        rr(g, p.x - 70, p.y - 48, 140, 96, 15);
        g.fill();
        g.strokeStyle = m.accent + "20";
        g.stroke();
      }
      g.restore();
      g.fillStyle = "#14232b";
      rr(g, 50, 788, W - 100, 152, 0);
      g.fill();
      g.fillStyle = "#627373";
      g.fillRect(50, 780, W - 100, 8);
      g.fillStyle = "#d2c59455";
      for (let x = 70; x < W - 70; x += 100) g.fillRect(x, 919, 50, 3);
      g.strokeStyle = "#bac3b033";
      g.lineWidth = 2;
      for (let x = 440; x < W - 50; x += 220) {
        g.beginPath();
        g.moveTo(x, 800);
        g.lineTo(x - 24, 900);
        g.stroke();
      }
      g.fillStyle = "#e6ddb13b";
      g.font = "bold 20px ui-monospace,monospace";
      g.textAlign = "center";
      g.fillText("LOADING ONLY", 720, 910);
      g.fillStyle = "#0d2027";
      g.fillRect(62, 72, W - 124, 13);
      g.fillStyle = m.wall;
      g.fillRect(50, 65, W - 100, 9);
      g.fillRect(44, 70, 8, 712);
      g.fillRect(W - 52, 70, 8, 712);
      const grad = g.createRadialGradient(W / 2, H / 2, 250, W / 2, H / 2, 920);
      grad.addColorStop(0, "#00000000");
      grad.addColorStop(1, "#060c204d");
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);
      canvas.hasAssets = assets.ready;
      caches.set(index, canvas);
    }
    c.drawImage(caches.get(index), 0, 0);
  }
  function prop(o, index) {
    const m = MAPS[index];
    if (assets.ready && ["counter", "sofa", "plant", "art"].includes(o.kind)) {
      c.save();
      c.translate(o.x, o.y);
      c.fillStyle = "#061b2270";
      rr(c, -o.w / 2 + 6, -o.h / 2 + 6, o.w, o.h, 5);
      c.fill();
      if (o.kind === "plant")
        c.drawImage(assets.images.plant, -o.w / 2, -o.h / 2 - 5, o.w, o.h + 8);
      else if (o.kind === "art") {
        c.fillStyle = "#647788";
        rr(c, -o.w / 2, -o.h / 2, o.w, o.h, 5);
        c.fill();
        c.drawImage(assets.images.gem, -23, -23, 46, 40);
        c.strokeStyle = "#d5edf055";
        c.strokeRect(-o.w / 2 + 7, -o.h / 2 + 7, o.w - 14, o.h - 14);
      } else {
        const prefix = o.kind === "sofa" ? "sofa" : "table",
          part = o.w / 3;
        for (let i = 0; i < 3; i++)
          c.drawImage(
            assets.images[prefix + ["Left", "Middle", "Right"][i]],
            -o.w / 2 + i * part,
            -o.h / 2 - 3,
            part + 1,
            o.h,
          );
      }
      c.restore();
      return;
    }
    c.save();
    c.translate(o.x, o.y);
    c.fillStyle = "#03101966";
    rr(c, -o.w / 2 + 6, -o.h / 2 + 8, o.w, o.h, 6);
    c.fill();
    if (o.kind === "plant") {
      c.fillStyle = "#73837b";
      rr(c, -o.w / 2, -o.h / 2, o.w, o.h, 8);
      c.fill();
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4;
        c.fillStyle = i % 2 ? "#729774" : "#426c58";
        c.beginPath();
        c.ellipse(Math.cos(a) * 12, Math.sin(a) * 12 - 7, 15, 8, a, 0, TAU);
        c.fill();
      }
    } else if (o.kind === "car") {
      c.fillStyle = "#080f16";
      c.fillRect(-o.w * 0.34, -o.h * 0.65, 23, o.h * 1.3);
      c.fillRect(o.w * 0.22, -o.h * 0.65, 23, o.h * 1.3);
      c.fillStyle = index === 1 ? "#646780" : "#617a7c";
      rr(c, -o.w / 2, -o.h / 2, o.w, o.h, 12);
      c.fill();
      c.fillStyle = "#183343";
      rr(c, -o.w * 0.17, -o.h / 2 + 4, o.w * 0.4, o.h - 8, 5);
      c.fill();
      c.fillStyle = "#d9d6a755";
      c.fillRect(-o.w * 0.12, -o.h / 2 + 4, 5, o.h - 8);
      c.fillStyle = "#d7d3a3";
      c.fillRect(o.w / 2 - 6, -o.h * 0.34, 4, 9);
      c.fillRect(o.w / 2 - 6, o.h * 0.1, 4, 9);
    } else if (o.kind === "art") {
      c.fillStyle = "#252b3a";
      rr(c, -o.w / 2, -o.h / 2 + 7, o.w, o.h, 5);
      c.fill();
      c.fillStyle = "#7d8c98";
      rr(c, -o.w / 2, -o.h / 2 - 5, o.w, o.h, 5);
      c.fill();
      c.fillStyle = "#b9c6c966";
      c.fillRect(-o.w / 2 + 7, -o.h / 2 + 1, o.w - 14, o.h - 12);
      c.fillStyle = m.accent;
      c.save();
      c.rotate(0.3);
      c.fillRect(-13, -21, 26, 31);
      c.restore();
      c.fillStyle = "#eff7dc66";
      c.fillRect(-o.w / 2 + 8, -o.h / 2 + 2, o.w - 16, 3);
    } else if (o.kind === "sofa") {
      c.fillStyle = "#172b2e";
      rr(c, -o.w / 2, -o.h / 2 + 4, o.w, o.h, 8);
      c.fill();
      c.fillStyle = "#547872";
      rr(c, -o.w / 2, -o.h / 2 - 4, o.w, o.h - 8, 8);
      c.fill();
      c.strokeStyle = "#a2b6a344";
      for (let x = -o.w / 2 + 40; x < o.w / 2; x += 40) {
        c.beginPath();
        c.moveTo(x, -o.h / 2 + 7);
        c.lineTo(x, o.h / 2 - 14);
        c.stroke();
      }
    } else {
      c.fillStyle = o.kind === "wall" ? m.wall : "#24403d";
      rr(c, -o.w / 2, -o.h / 2 + 5, o.w, o.h, 4);
      c.fill();
      c.fillStyle = o.kind === "wall" ? "#a3b1a2" : "#698377";
      rr(c, -o.w / 2, -o.h / 2 - 5, o.w, o.h - 4, 4);
      c.fill();
      c.fillStyle = "#dce0c033";
      c.fillRect(-o.w / 2 + 4, -o.h / 2 - 3, o.w - 8, 4);
      if (o.kind !== "wall") {
        c.fillStyle = "#203c39";
        rr(c, -o.w / 2 + 12, -o.h / 2 + 4, 45, 25, 3);
        c.fill();
        c.fillStyle = "#e3c77c";
        c.fillRect(-o.w / 2 + 21, -o.h / 2 + 10, 28, 3);
        c.fillStyle = "#233c33";
        c.fillRect(o.w / 2 - 35, -o.h / 2 + 9, 23, 15);
        c.fillStyle = "#98b29e";
        c.fillRect(o.w / 2 - 32, -o.h / 2 + 12, 17, 2);
      }
    }
    c.restore();
  }
  function van(m, t) {
    const { x, y } = m.van;
    c.save();
    c.translate(x, y);
    const pulse = 0.5 + Math.sin(t * 3) * 0.15;
    c.strokeStyle = `rgba(130,217,181,${pulse})`;
    c.lineWidth = 2;
    c.setLineDash([6, 9]);
    rr(c, -91, -64, 182, 128, 24);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = "#071419aa";
    rr(c, -77, -35, 162, 78, 10);
    c.fill();
    c.fillStyle = "#09171e";
    for (const x of [-48, 40]) {
      rr(c, x, -43, 22, 16, 4);
      c.fill();
      rr(c, x, 28, 22, 16, 4);
      c.fill();
    }
    c.fillStyle = "#bbc7b5";
    rr(c, -75, -37, 150, 73, 11);
    c.fill();
    c.fillStyle = "#e3e2c9";
    rr(c, -70, -33, 135, 57, 8);
    c.fill();
    c.fillStyle = "#244b50";
    rr(c, 28, -30, 32, 53, 6);
    c.fill();
    c.fillStyle = "#8eb6b155";
    c.fillRect(31, -27, 4, 47);
    c.strokeStyle = "#6d7b70";
    c.lineWidth = 2;
    c.strokeRect(-65, -27, 70, 49);
    c.fillStyle = "#334d48";
    c.font = "900 15px ui-sans-serif,system-ui";
    c.textAlign = "center";
    c.fillText("BANK", -28, 4);
    c.fillStyle = "#def2c9";
    c.fillRect(69, -24, 5, 14);
    c.fillRect(69, 12, 5, 14);
    c.fillStyle = "#e4c97b";
    c.font = "bold 10px ui-monospace,monospace";
    c.fillText("GETAWAY", 0, 85);
    c.restore();
  }
  function vault(m, state, t) {
    const p = m.vault,
      open = state?.vault?.open,
      ready = state?.started != null && t - state.started >= 20;
    c.save();
    c.translate(p.x, p.y);
    c.fillStyle = "#091b24aa";
    rr(c, -58, -45, 116, 110, 12);
    c.fill();
    c.fillStyle = "#8f9d94";
    rr(c, -53, -53, 106, 100, 9);
    c.fill();
    c.strokeStyle = "#d8d9bd";
    c.lineWidth = 3;
    c.stroke();
    c.fillStyle = "#1e353d";
    rr(c, -44, -44, 88, 82, 5);
    c.fill();
    c.save();
    if (open) {
      c.translate(-44, 0);
      c.scale(0.32, 1);
      c.translate(44, 0);
    }
    c.fillStyle = "#596f73";
    rr(c, -39, -40, 78, 74, 5);
    c.fill();
    c.strokeStyle = "#bdc7bb";
    c.lineWidth = 3;
    c.stroke();
    c.beginPath();
    c.arc(0, -3, 19, 0, TAU);
    c.stroke();
    for (let i = 0; i < 3; i++) {
      const a = (i * TAU) / 3 + (open ? 1 : 0);
      c.beginPath();
      c.moveTo(0, -3);
      c.lineTo(Math.cos(a) * 17, -3 + Math.sin(a) * 17);
      c.stroke();
    }
    c.fillStyle = ready || open ? "#c6db8f" : "#bc8c61";
    c.fillRect(27, -30, 5, 11);
    c.restore();
    c.fillStyle = "#e9dcac";
    c.font = "bold 10px ui-monospace,monospace";
    c.textAlign = "center";
    c.fillText(
      open
        ? "VAULT OPEN"
        : ready
          ? "HOLD E · CRACK SAFE"
          : `VAULT · ${Math.max(0, Math.ceil(20 - (t - (state?.started ?? t))))}s`,
      0,
      -69,
    );
    if (!open && state?.vault?.progress) {
      c.fillStyle = "#112831";
      c.fillRect(-45, 54, 90, 4);
      c.fillStyle = "#e4c17d";
      c.fillRect(-45, 54, 90 * Math.min(1, state.vault.progress / 1.4), 4);
    }
    c.restore();
  }
  function loot(l, t) {
    c.save();
    const bob = Math.sin(t * 3 + l.x) * 2;
    c.translate(l.x, l.y + bob);
    c.fillStyle =
      l.kind === "crown"
        ? "#ecc56b22"
        : l.kind === "gem"
          ? "#7bdee218"
          : "#f6d27613";
    c.beginPath();
    c.arc(0, 2, l.kind === "crown" ? 24 : 15, 0, TAU);
    c.fill();
    c.fillStyle = "#07151a55";
    c.beginPath();
    c.ellipse(2, 8, 10, 4, 0, 0, TAU);
    c.fill();
    if (assets.ready && l.kind !== "crown") {
      const im = assets.images[l.kind];
      c.drawImage(im, -13, -13, 26, 26);
      c.restore();
      return;
    }
    if (l.kind === "cash") {
      c.fillStyle = "#9a762c";
      rr(c, -10, -6, 21, 13, 3);
      c.fill();
      c.fillStyle = "#dbbc64";
      rr(c, -11, -9, 21, 12, 2);
      c.fill();
      c.fillStyle = "#365d45";
      c.fillRect(-7, -6, 13, 6);
      c.fillStyle = "#e8dfab";
      c.fillRect(-2, -8, 4, 10);
    } else if (l.kind === "gem") {
      c.fillStyle = "#7ddce3";
      c.beginPath();
      c.moveTo(-10, -4);
      c.lineTo(-5, -11);
      c.lineTo(5, -11);
      c.lineTo(11, -4);
      c.lineTo(0, 10);
      c.closePath();
      c.fill();
      c.strokeStyle = "#dcf5ed";
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(-10, -4);
      c.lineTo(11, -4);
      c.moveTo(-5, -11);
      c.lineTo(0, 10);
      c.lineTo(5, -11);
      c.stroke();
    } else {
      c.fillStyle = "#f3c96c";
      c.beginPath();
      c.moveTo(-17, -12);
      c.lineTo(-8, -2);
      c.lineTo(0, -18);
      c.lineTo(8, -2);
      c.lineTo(17, -12);
      c.lineTo(13, 13);
      c.lineTo(-13, 13);
      c.closePath();
      c.fill();
      c.fillStyle = "#f7e5a9";
      c.fillRect(-12, 8, 24, 4);
      for (const x of [-9, 0, 9]) {
        c.fillStyle = x ? "#d27969" : "#74c5d0";
        c.beginPath();
        c.arc(x, 4, 2, 0, TAU);
        c.fill();
      }
    }
    c.restore();
  }
  function cone(g, t, map, alarm) {
    if (g.stunUntil > t) return;
    const range = alarm ? 310 : 245,
      caught = !!g.target;
    c.save();
    const grad = c.createRadialGradient(g.x, g.y, 8, g.x, g.y, range);
    grad.addColorStop(0, caught ? "#ed805d35" : "#e3d28a24");
    grad.addColorStop(1, caught ? "#f48a5912" : "#e5d59b06");
    c.fillStyle = grad;
    c.beginPath();
    c.moveTo(g.x, g.y);
    for (let i = 0; i <= 20; i++) {
      const a = g.angle - 0.8 + (i / 20) * 1.6,
        d = rayDistance(g.x, g.y, Math.cos(a), Math.sin(a), range, map);
      c.lineTo(g.x + Math.cos(a) * d, g.y + Math.sin(a) * d);
    }
    c.closePath();
    c.fill();
    c.restore();
  }
  function character(p, t, me = false, guard = false) {
    if (assets.ready) {
      const moving = Math.hypot(p.vx || 0, p.vy || 0) > 20,
        stunned = p.stunUntil > t,
        key = guard
          ? "guard"
          : "thief" +
            (Math.abs(
              [...String(p.id)].reduce((n, c) => n + c.charCodeAt(0), 0),
            ) %
              6),
        pose = moving && Math.sin(t * 15) > 0 ? "hold" : "stand",
        im = assets.images[key + "_" + pose],
        angle = guard ? p.angle : Math.atan2(p.fy || 0, p.fx || 0);
      c.save();
      c.translate(p.x, p.y);
      c.fillStyle = "#05171e66";
      c.beginPath();
      c.ellipse(1, 5, 23, 14, 0, 0, TAU);
      c.fill();
      if (!guard) {
        c.strokeStyle = me ? "#fff0b9" : p.color + "99";
        c.lineWidth = me ? 2 : 1.5;
        c.beginPath();
        c.arc(0, 0, 23, 0, TAU);
        c.stroke();
      }
      if (p.protectedUntil > t) c.globalAlpha = 0.6 + Math.sin(t * 22) * 0.2;
      c.save();
      c.rotate(angle + (stunned ? Math.sin(t * 25) * 0.1 : 0));
      const h = (im.height / im.width) * 38;
      c.drawImage(im, -19, -h / 2, 38, h);
      c.restore();
      if (!guard && load(p) > 0) {
        c.fillStyle = "#a78b59";
        rr(c, -22, 4, 15, 18, 4);
        c.fill();
        c.strokeStyle = "#dec98a";
        c.lineWidth = 1.5;
        c.stroke();
      }
      if (stunned) {
        for (let i = 0; i < 3; i++) {
          const a = t * 4 + (i * TAU) / 3;
          c.fillStyle = "#f4d784";
          c.beginPath();
          c.arc(Math.cos(a) * 16, -35 + Math.sin(a) * 5, 3, 0, TAU);
          c.fill();
        }
      } else if (guard && p.target) {
        c.fillStyle = "#f3aa8a";
        c.font = "900 17px system-ui";
        c.textAlign = "center";
        c.fillText("!", 0, -35);
      }
      c.restore();
      return;
    }
    const speed = Math.hypot(p.vx || 0, p.vy || 0),
      walk = Math.sin(t * 17) * Math.min(1, speed / 120),
      stunned = p.stunUntil > t,
      angle = guard ? p.angle : Math.atan2(p.fy || 0, p.fx || 0);
    c.save();
    c.translate(p.x, p.y);
    c.fillStyle = "#03101766";
    c.beginPath();
    c.ellipse(1, 6, 20, 10, 0, 0, TAU);
    c.fill();
    if (me) {
      c.strokeStyle = "#fff0bc99";
      c.lineWidth = 1.5;
      c.beginPath();
      c.ellipse(0, 4, 24, 13, 0, 0, TAU);
      c.stroke();
    }
    if (p.protectedUntil > t) {
      c.globalAlpha = 0.65 + Math.sin(t * 22) * 0.2;
    }
    if (stunned) c.rotate(Math.sin(t * 22) * 0.13);
    c.fillStyle = "#14272e";
    rr(c, -12, -2 + walk * 3, 10, 14, 4);
    c.fill();
    rr(c, 2, -2 - walk * 3, 10, 14, 4);
    c.fill();
    c.fillStyle = guard ? "#7594a5" : p.color;
    rr(c, -16, -25, 32, 28, 11);
    c.fill();
    c.fillStyle = "#ffffff1c";
    rr(c, -12, -24, 10, 23, 7);
    c.fill();
    if (!guard && load(p) > 0) {
      c.fillStyle = "#786548";
      rr(c, -18, -19, 11, 23, 5);
      c.fill();
      c.strokeStyle = "#cbb77a";
      c.lineWidth = 2;
      c.stroke();
    }
    c.fillStyle = "#e7bd93";
    c.beginPath();
    c.arc(0, -30, 13, 0, TAU);
    c.fill();
    c.fillStyle = guard ? "#314c65" : "#172a32";
    rr(c, -14, -36, 28, 11, 4);
    c.fill();
    if (guard) {
      c.fillStyle = "#779bb3";
      rr(c, -13, -44, 26, 13, 4);
      c.fill();
      c.fillStyle = "#dab969";
      c.fillRect(-3, -40, 6, 5);
    } else {
      c.fillStyle = "#1b3038";
      c.beginPath();
      c.arc(0, -35, 13, Math.PI, TAU);
      c.fill();
    }
    const dx = Math.cos(angle) * 2,
      dy = Math.sin(angle) * 1.5;
    c.fillStyle = "#e5f0d9";
    c.fillRect(-8 + dx, -32 + dy, 5, 3);
    c.fillRect(3 + dx, -32 + dy, 5, 3);
    c.fillStyle = "#15292c";
    c.fillRect(-5 + dx, -32 + dy, 2, 3);
    c.fillRect(4 + dx, -32 + dy, 2, 3);
    c.fillStyle = guard ? "#243b4b" : "#213336";
    c.beginPath();
    c.arc(-18, -12 + walk * 4, 5, 0, TAU);
    c.fill();
    c.beginPath();
    c.arc(18, -12 - walk * 4, 5, 0, TAU);
    c.fill();
    if (guard) {
      c.strokeStyle = "#a1c2c0";
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(Math.cos(angle) * 12, -10 + Math.sin(angle) * 9);
      c.lineTo(Math.cos(angle) * 33, -10 + Math.sin(angle) * 30);
      c.stroke();
    }
    if (stunned) {
      for (let i = 0; i < 3; i++) {
        const a = t * 4 + (i * TAU) / 3;
        c.fillStyle = "#f4d784";
        c.beginPath();
        c.arc(Math.cos(a) * 16, -58 + Math.sin(a) * 5, 3, 0, TAU);
        c.fill();
      }
    } else if (guard && p.target) {
      c.fillStyle = "#f6a181";
      c.font = "900 18px system-ui";
      c.textAlign = "center";
      c.fillText("!", 0, -60);
    }
    c.restore();
  }
  function lasers(map, t, alarm) {
    for (let i = 0; i < map.lasers.length; i++) {
      const l = map.lasers[i],
        active = laserActive(i, t, alarm);
      c.save();
      c.translate(l.x, l.y);
      c.fillStyle = "#142b31";
      if (l.w > l.h) {
        c.fillRect(-l.w / 2 - 5, -9, 10, 18);
        c.fillRect(l.w / 2 - 5, -9, 10, 18);
      } else {
        c.fillRect(-9, -l.h / 2 - 5, 18, 10);
        c.fillRect(-9, l.h / 2 - 5, 18, 10);
      }
      c.fillStyle = active ? "#ed8c7044" : "#83b7a326";
      c.fillRect(-l.w / 2, -l.h / 2, l.w, l.h);
      if (active) {
        c.fillStyle = "#f3aa94";
        c.fillRect(
          -l.w / 2,
          -l.h / 2,
          l.w > l.h ? l.w : 2,
          l.w > l.h ? 2 : l.h,
        );
      }
      c.restore();
    }
  }
  return { floor, prop, van, vault, loot, cone, character, lasers };
}
