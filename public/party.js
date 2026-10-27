import * as THREE from "/vendor/three.js";
import {
  ARENA,
  GAME_PRESENTATION,
  roundPhase,
  GAMES,
  GAME_COLORS,
  reactionTiming,
  colorRound,
} from "./shared.js";
export function createPartyView(canvas) {
  const context = canvas.getContext("2d"),
    camera = new THREE.OrthographicCamera(-30, 30, 20, -20, 0.1, 180);
  let current = null;
  function updateCamera(game, width, height) {
    const mode = GAME_PRESENTATION[game.type].camera,
      aspect = width / height,
      vertical = mode === "side" ? 22 : mode === "angled" ? 29 : 25;
    camera.left = -vertical * aspect;
    camera.right = vertical * aspect;
    camera.top = vertical;
    camera.bottom = -vertical;
    camera.near = mode === "side" ? 40 : 0.1;
    camera.far = mode === "side" ? 100 : 180;
    camera.updateProjectionMatrix();
    if (mode === "top") {
      camera.up.set(0, 0, -1);
      camera.position.set(ARENA.x, 65, ARENA.z + 0.01);
    } else {
      camera.up.set(0, 1, 0);
      camera.position.set(
        ARENA.x,
        mode === "side" ? 10 : 46,
        ARENA.z + (mode === "side" ? 62 : 46),
      );
    }
    camera.lookAt(ARENA.x, mode === "side" ? 1 : 0, ARENA.z);
    return camera;
  }
  function demo(game, now) {
    if (!context) return;
    const c = context,
      w = 720,
      h = 340,
      t = now / 1000,
      meta = GAME_PRESENTATION[game.type];
    c.clearRect(0, 0, w, h);
    c.fillStyle = "#203b48";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#294b58";
    c.beginPath();
    c.roundRect(60, 35, 600, 270, 25);
    c.fill();
    c.strokeStyle = "#ffffff12";
    c.lineWidth = 1;
    for (let x = 80; x < 660; x += 35) {
      c.beginPath();
      c.moveTo(x, 45);
      c.lineTo(x, 295);
      c.stroke();
    }
    for (let y = 50; y < 300; y += 35) {
      c.beginPath();
      c.moveTo(70, y);
      c.lineTo(650, y);
      c.stroke();
    }
    const ring = (x, y, r, color) => {
      c.strokeStyle = color;
      c.lineWidth = 5;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.stroke();
    };
    const actor = (x, y, color = "#c6e7a1") => {
      c.fillStyle = "#10293655";
      c.beginPath();
      c.ellipse(x, y + 14, 15, 6, 0, 0, 7);
      c.fill();
      c.fillStyle = color;
      c.beginPath();
      c.roundRect(x - 10, y - 5, 20, 22, 7);
      c.fill();
      c.fillStyle = "#e6c09b";
      c.beginPath();
      c.arc(x, y - 12, 9, 0, 7);
      c.fill();
    };
    const label = (text, x, y, color = "#fff") => {
      c.fillStyle = color;
      c.font = "bold 19px system-ui";
      c.textAlign = "center";
      c.fillText(text, x, y);
    };
    if (game.type === "coin") {
      for (let i = 0; i < 7; i++) {
        const x = 135 + i * 70,
          y = 170 + Math.sin(i * 1.6) * 65;
        ring(x, y, 11, "#efcf75");
      }
      actor(
        135 + ((t * 80) % 420),
        170 + Math.sin((((t * 80) % 420) / 70) * 1.6) * 65,
      );
      label("+10", 500, 65, "#efcf75");
    }
    if (game.type === "checkpoint" || game.type === "memory") {
      const pts = [
          [140, 230],
          [250, 105],
          [390, 230],
          [500, 100],
          [590, 210],
        ],
        step = Math.floor(t) % 5,
        blend = t % 1,
        a = pts[step],
        b = pts[(step + 1) % 5];
      c.strokeStyle = "#a2d8d566";
      c.setLineDash([7, 9]);
      c.beginPath();
      pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.stroke();
      c.setLineDash([]);
      pts.forEach(([x, y], i) => {
        if (game.type !== "memory" || t % 8 < 4) {
          ring(x, y, 18, meta.color);
          label(String(i + 1), x, y + 6);
        }
      });
      actor(a[0] + (b[0] - a[0]) * blend, a[1] + (b[1] - a[1]) * blend);
      label(
        game.type === "memory"
          ? t % 8 < 4
            ? "REMEMBER"
            : "FOLLOW THE HIDDEN ROUTE"
          : "FOLLOW THE FLAGS",
        360,
        28,
      );
    }
    if (game.type === "survival") {
      for (let i = 0; i < 5; i++) {
        c.fillStyle = "#e57d79";
        c.beginPath();
        c.arc(140 + i * 110, 170 + Math.sin(t * 2 + i) * 90, 17, 0, 7);
        c.fill();
      }
      actor(360 + Math.sin(t * 1.8) * 115, 170 + Math.cos(t * 2) * 70);
    }
    if (game.type === "zone" || game.type === "orbit") {
      const x = 360 + Math.cos(t * 0.9) * 150,
        y = 170 + Math.sin(t * 0.9) * 85;
      ring(x, y, 48, "#b7df85");
      actor(x + Math.sin(t * 3) * 13, y);
      actor(180, 200, "#e69c94");
      label("+ POINTS", x, y - 60, "#c8eca1");
    }
    if (game.type === "color") {
      for (let x = 0; x < 8; x++)
        for (let y = 0; y < 4; y++) {
          c.fillStyle = GAME_COLORS[(x + y * 3) % 4];
          c.fillRect(100 + x * 65, 58 + y * 56, 62, 53);
        }
      const i = Math.floor(t / 3) % 4;
      label(["RED", "BLUE", "YELLOW", "GREEN"][i], 360, 30, GAME_COLORS[i]);
      const col = [0, 1, 2, 3][i];
      actor(130 + col * 65, 85);
    }
    if (game.type === "reaction") {
      const go = t % 5 > 2.5;
      actor(220, 230);
      actor(500, 230, "#e99d99");
      label(go ? "GO!" : "WAIT…", 360, 115, go ? "#d3f299" : "#efc57a");
      c.fillStyle = go ? "#d3f299" : "#ffffff18";
      c.beginPath();
      c.roundRect(280, 155, 160, 44, 9);
      c.fill();
      label("SPACE", 360, 184, go ? "#263b35" : "#eef6ed");
    }
    if (game.type === "sprint") {
      for (const x of [130, 590]) {
        c.fillStyle = "#add7ea";
        c.fillRect(x, 80, 8, 190);
      }
      actor(155 + (Math.sin(t * 2) * 0.5 + 0.5) * 405, 175);
      actor(155 + (Math.sin(t * 1.8 + 2) * 0.5 + 0.5) * 405, 235, "#eaa2a2");
      label("←  A / D  →", 360, 65);
    }
  }
  return { camera, updateCamera, demo };
}
