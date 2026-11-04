import {
  WIDTH,
  HEIGHT,
  RADIUS,
  TICK,
  COLORS,
  COSMETICS,
  POWERS,
  THEMES,
  simulate,
  move,
  random,
} from "./shared.js";
const $ = (id) => document.getElementById(id),
  canvas = $("world"),
  ctx = canvas.getContext("2d", { alpha: false }),
  mini = $("minimap").getContext("2d");
const defaults = {
  up: "KeyW",
  down: "KeyS",
  left: "KeyA",
  right: "KeyD",
  power: "Space",
  scores: "Tab",
};
let prefs;
try {
  prefs = JSON.parse(localStorage.getItem("afterhours-settings") || "{}");
} catch {
  prefs = {};
}
if (!prefs || typeof prefs !== "object") prefs = {};
prefs = {
  name: "Runner",
  color: COLORS[0],
  cosmetic: "classic",
  mobile: matchMedia("(pointer:coarse)").matches,
  low: false,
  sound: false,
  ...prefs,
};
if (!COLORS.includes(prefs.color)) prefs.color = COLORS[0];
if (!COSMETICS.includes(prefs.cosmetic)) prefs.cosmetic = "classic";
const validKey = (k) =>
  typeof k === "string" &&
  /^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Space|Tab|ShiftLeft|ShiftRight|ControlLeft|ControlRight|AltLeft|AltRight)$/.test(
    k,
  );
let binds = { ...defaults };
if (
  prefs.binds &&
  Object.keys(defaults).every((k) => validKey(prefs.binds[k])) &&
  new Set(Object.values(prefs.binds)).size === 6
)
  binds = { ...prefs.binds };
const save = () => {
  prefs.binds = binds;
  try {
    localStorage.setItem("afterhours-settings", JSON.stringify(prefs));
  } catch {}
};
let ws,
  id,
  map,
  local,
  players = [],
  pickups = [],
  phase = "playing",
  remaining = 90,
  round = 0,
  roundPowers = [],
  serverTime = 0,
  receivedAt = 0,
  connected = false,
  seq = 0,
  pending = [],
  reconnect = 0,
  lastEvent = 0,
  previousFrame = performance.now(),
  accumulator = 0,
  particles = [],
  effects = [],
  lastHud = 0,
  lastPing = 0,
  latency = 0,
  binding = null,
  announcementTimer,
  hadWelcome = false,
  eventsPrimed = false;
const remotes = new Map(),
  keys = new Set(),
  camera = { x: WIDTH / 2, y: HEIGHT / 2 },
  correction = { x: 0, y: 0 },
  stick = { x: 0, y: 0 };
let screenW = innerWidth,
  screenH = innerHeight,
  dpr = 1,
  zoom = 1,
  background = null;
function label(code) {
  return code === "Space"
    ? "SPACE"
    : code === "Tab"
      ? "TAB"
      : code.startsWith("Key")
        ? code.slice(3)
        : code.startsWith("Digit")
          ? code.slice(5)
          : code
              .replace("Arrow", "")
              .replace("Left", " L")
              .replace("Right", " R")
              .toUpperCase();
}
function clearInput() {
  keys.clear();
  stick.x = stick.y = 0;
  $("stick").style.transform = "";
}
function modalOpen() {
  return $("settings").open || $("scores").open;
}
function send(m) {
  if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m));
}
function announce(text) {
  $("announcement").textContent = text;
  $("announcement").classList.add("show");
  clearTimeout(announcementTimer);
  announcementTimer = setTimeout(
    () => $("announcement").classList.remove("show"),
    2600,
  );
}
function connect() {
  $("connection").hidden = false;
  $("connection").textContent = reconnect
    ? "Connection lost. Rejoining the lobby…"
    : "Connecting to the lobby…";
  ws = new WebSocket(
    `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}`,
  );
  ws.onopen = () => {
    send({
      type: "profile",
      name: prefs.name,
      color: prefs.color,
      cosmetic: prefs.cosmetic,
    });
  };
  ws.onmessage = ({ data }) => {
    let m;
    try {
      m = JSON.parse(data);
    } catch {
      return;
    }
    if (m.type === "welcome") {
      id = m.id;
      map = m.map;
      round = m.round;
      seq = 0;
      pending = [];
      local = null;
      lastEvent = 0;
      eventsPrimed = false;
      remotes.clear();
      connected = true;
      reconnect = 0;
      buildMap();
      $("connection").hidden = true;
      if (!hadWelcome) {
        announce("Welcome to the chase. Don’t stay tagged.");
        hadWelcome = true;
      }
    }
    if (m.type === "map") {
      map = m.map;
      round = m.round;
      pending = [];
      correction.x = correction.y = 0;
      remotes.clear();
      particles = [];
      effects = [];
      buildMap();
      announce("New district. New powers. Go.");
    }
    if (m.type === "pong") {
      latency = Math.round(performance.now() - m.at);
      return;
    }
    if (m.type === "state") {
      players = m.players;
      pickups = m.pickups;
      phase = m.phase;
      remaining = m.remaining;
      round = m.round;
      roundPowers = m.powers;
      serverTime = m.time;
      receivedAt = performance.now();
      const authoritative = players.find((p) => p.id === id);
      if (authoritative && map) {
        const before = local ? { x: local.x, y: local.y } : null;
        pending = pending.filter((i) => i.seq > authoritative.seq);
        local = { ...authoritative };
        for (const input of pending)
          if (phase === "playing") simulate(local, input, TICK, map);
        if (before) {
          const dx = before.x - local.x,
            dy = before.y - local.y;
          if (Math.hypot(dx, dy) < 130) {
            correction.x += dx;
            correction.y += dy;
          } else correction.x = correction.y = 0;
        } else {
          camera.x = local.x;
          camera.y = local.y;
        }
      }
      for (const p of players) {
        if (p.id === id) continue;
        let h = remotes.get(p.id);
        if (!h) {
          h = [];
          remotes.set(p.id, h);
        }
        h.push({ time: m.time, ...p });
        if (h.length > 8) h.shift();
      }
      for (const pid of remotes.keys())
        if (!players.some((p) => p.id === pid)) remotes.delete(pid);
      for (const e of m.events)
        if (e.id > lastEvent) {
          lastEvent = e.id;
          if (eventsPrimed && m.time - e.time < 3) event(e);
        }
      eventsPrimed = true;
    }
  };
  ws.onclose = (e) => {
    connected = false;
    local = null;
    pending = [];
    clearInput();
    $("connection").hidden = false;
    $("connection").textContent =
      e.code === 1013
        ? "Lobby full. Retrying shortly…"
        : "Connection lost. Rejoining…";
    setTimeout(connect, Math.min(10000, 1000 * 2 ** Math.min(reconnect++, 3)));
  };
  ws.onerror = () => ws.close();
}
function event(e) {
  if (e.type === "tag") {
    effects.push({
      x: e.x,
      y: e.y,
      color: "#ff9879",
      age: 0,
      duration: 0.6,
      radius: 95,
    });
    burst(e.x, e.y, "#ff9879", 22);
    const mine = e.to === id || e.from === id;
    if (e.to === id) announce("YOU’RE IT. Pass it on.");
    else if (e.from === id) announce("TAG PASSED. Make some distance.");
    if (mine) tone(e.to === id ? 180 : 520, 0.12);
  }
  if (e.type === "pickup") {
    if (e.player === id) {
      tone(780, 0.07);
      burst(e.x, e.y, POWERS[e.power].color, 10);
    }
  }
  if (e.type === "power") {
    const p = POWERS[e.power];
    burst(e.x, e.y, p.color, 18);
    effects.push({
      x: e.x,
      y: e.y,
      color: p.color,
      age: 0,
      duration: 0.6,
      radius: e.power === "pulse" || e.power === "frost" ? 220 : 75,
    });
    if (e.player === id) tone(e.power === "pulse" ? 160 : 440, 0.16);
  }
  if (e.type === "results") {
    announce(
      `${e.winners[0]?.name || "The lobby"} wins · ${e.winners[0]?.time || 0}s untagged`,
    );
    tone(660, 0.25);
  }
}
let audio;
function tone(hz, duration) {
  if (!prefs.sound) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") audio.resume();
    const o = audio.createOscillator(),
      g = audio.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(hz, audio.currentTime);
    o.frequency.exponentialRampToValueAtTime(
      hz * 0.65,
      audio.currentTime + duration,
    );
    g.gain.setValueAtTime(0.05, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
    o.connect(g).connect(audio.destination);
    o.start();
    o.stop(audio.currentTime + duration);
  } catch {}
}
function usePower() {
  if (!local?.power || phase !== "playing" || modalOpen() || !connected) return;
  send({ type: "use" });
  const p = local.power;
  local.power = null;
  if (p === "dash") local.dash = 2;
  if (p === "shield") local.shield = 3;
  if (p === "ghost") local.ghost = 1.8;
  if (p === "blink") move(local, local.fx * 240, local.fy * 240, map);
}
function input() {
  if (modalOpen() || document.hidden) return { x: 0, y: 0 };
  const down = (code) => keys.has(code);
  let x = (down(binds.right) ? 1 : 0) - (down(binds.left) ? 1 : 0) + stick.x,
    y = (down(binds.down) ? 1 : 0) - (down(binds.up) ? 1 : 0) + stick.y;
  // Arrow keys remain an alternate unless they are explicitly rebound to another action.
  if (!Object.values(binds).includes("ArrowRight") && down("ArrowRight")) x++;
  if (!Object.values(binds).includes("ArrowLeft") && down("ArrowLeft")) x--;
  if (!Object.values(binds).includes("ArrowDown") && down("ArrowDown")) y++;
  if (!Object.values(binds).includes("ArrowUp") && down("ArrowUp")) y--;
  const d = Math.hypot(x, y);
  return { x: d > 1 ? x / d : x, y: d > 1 ? y / d : y };
}
function step() {
  if (!connected || !local || !map) return;
  const i = { type: "input", seq: ++seq, ...input() };
  send(i);
  pending.push(i);
  if (pending.length > 120) pending.shift();
  if (phase === "playing") simulate(local, i, TICK, map);
}
function resize() {
  screenW = innerWidth;
  screenH = innerHeight;
  dpr = Math.min(devicePixelRatio || 1, prefs.low ? 1 : 2);
  canvas.width = Math.round(screenW * dpr);
  canvas.height = Math.round(screenH * dpr);
  zoom = Math.max(0.55, Math.min(1, screenH / 880, screenW / 950));
}
addEventListener("resize", resize);
resize();
function rounded(c, x, y, w, h, r = 8) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}
function fillRound(c, x, y, w, h, r, color) {
  c.fillStyle = color;
  rounded(c, x, y, w, h, r);
  c.fill();
}
function buildMap() {
  const t = THEMES[map.theme],
    rng = random(map.seed ^ 98627);
  background = document.createElement("canvas");
  background.width = WIDTH;
  background.height = HEIGHT;
  const b = background.getContext("2d");
  b.fillStyle = t.ground;
  b.fillRect(0, 0, WIDTH, HEIGHT);
  // Broad paved lanes join every district. Fine tilework is cached once per round.
  b.fillStyle = t.path;
  for (let x = 70; x < WIDTH; x += 360)
    b.fillRect(x - 48, 40, 105, HEIGHT - 80);
  for (let y = 75; y < HEIGHT; y += 340)
    b.fillRect(40, y - 45, WIDTH - 80, 100);
  b.strokeStyle = t.grid;
  b.lineWidth = 1;
  for (let x = 0; x < WIDTH; x += 40) {
    b.beginPath();
    b.moveTo(x, 0);
    b.lineTo(x, HEIGHT);
    b.stroke();
  }
  for (let y = 0; y < HEIGHT; y += 40) {
    b.beginPath();
    b.moveTo(0, y);
    b.lineTo(WIDTH, y);
    b.stroke();
  }
  for (let i = 0; i < 600; i++) {
    const x = rng() * WIDTH,
      y = rng() * HEIGHT;
    b.fillStyle = i % 3 ? "#ffffff04" : "#00000012";
    b.fillRect(x, y, 2 + rng() * 4, 2 + rng() * 3);
  }
  // Ground murals mark junctions and help players learn the district.
  for (let row = 0; row < 4; row++)
    for (let col = 0; col < 6; col++) {
      const x = 70 + col * 360,
        y = 75 + row * 340;
      b.save();
      b.translate(x, y);
      b.strokeStyle = t.accent + "18";
      b.lineWidth = 2;
      b.beginPath();
      b.arc(0, 0, 36, 0, Math.PI * 2);
      b.stroke();
      b.fillStyle = t.edge + "66";
      b.font = "600 9px ui-monospace,monospace";
      b.textAlign = "center";
      b.fillText(String.fromCharCode(65 + row) + (col + 1), 0, 4);
      if ((col + row) % 3 === 0) {
        b.strokeStyle = t.edge + "33";
        for (let i = -2; i <= 2; i++) {
          b.beginPath();
          b.moveTo(45 + i * 8, -16);
          b.lineTo(45 + i * 8, 16);
          b.stroke();
        }
      }
      b.restore();
    }
  for (const w of map.walls) {
    fillRound(b, w.x + 7, w.y + 13, w.w, w.h, 10, "#07161b66");
    if (w.kind === 0) {
      // Raised planted gardens / ornamental trees, all inside collision.
      fillRound(b, w.x, w.y, w.w, w.h, 10, t.wall);
      fillRound(
        b,
        w.x + 6,
        w.y + 5,
        w.w - 12,
        w.h - 12,
        7,
        t.decor === "garden"
          ? "#233e37"
          : t.decor === "coast"
            ? "#2e535b"
            : "#4d4650",
      );
      const count = Math.floor(w.w / 45);
      for (let i = 0; i < count; i++) {
        const x = w.x + 24 + (i * (w.w - 44)) / Math.max(1, count - 1),
          y = w.y + w.h / 2;
        for (let j = 0; j < 3; j++) {
          b.beginPath();
          b.fillStyle = ["#2e5147", "#426452", "#52755a"][j];
          b.ellipse(
            x + j * 3,
            y - j * 6,
            22 - j * 3,
            32 - j * 5,
            0.3,
            0,
            Math.PI * 2,
          );
          b.fill();
        }
        b.fillStyle = t.accent;
        for (let j = 0; j < 3; j++)
          b.fillRect(x - 8 + j * 8, y + 12 - j * 7, 3, 3);
      }
      b.strokeStyle = t.edge + "55";
      b.lineWidth = 2;
      rounded(b, w.x, w.y, w.w, w.h, 10);
      b.stroke();
    } else if (w.kind === 1) {
      // Rooftop pavilions, vents, skylights and awnings.
      fillRound(b, w.x, w.y, w.w, w.h, 7, t.wall);
      fillRound(b, w.x + 8, w.y + 7, w.w - 16, w.h - 18, 4, t.ground);
      b.fillStyle = t.edge + "99";
      b.fillRect(w.x + 7, w.y + 4, w.w - 14, 3);
      for (let j = 0; j < 3; j++)
        fillRound(b, w.x + 16 + j * 30, w.y + 18, 23, 35, 3, t.water);
      fillRound(b, w.x + w.w - 51, w.y + w.h - 49, 33, 30, 4, t.wall);
      for (let j = 0; j < 4; j++) {
        b.fillStyle = "#ffffff20";
        b.fillRect(w.x + w.w - 45, w.y + w.h - 43 + j * 5, 21, 2);
      }
      b.fillStyle = t.accent;
      b.fillRect(w.x + 10, w.y + w.h - 8, w.w - 20, 3);
      b.font = "bold 10px ui-monospace,monospace";
      b.fillStyle = t.edge;
      b.fillText(
        t.decor === "garden"
          ? "BOTANICA"
          : t.decor === "city"
            ? "AFTER / " +
              Math.floor(rng() * 99)
                .toString()
                .padStart(2, "0")
            : "TIDAL WORKS",
        w.x + 15,
        w.y + w.h - 25,
      );
    } else {
      // Glowing water planters and long benches.
      fillRound(b, w.x, w.y, w.w, w.h, 7, t.wall);
      fillRound(b, w.x + 5, w.y + 5, w.w - 10, w.h - 10, 4, t.water);
      b.strokeStyle = t.edge + "55";
      b.lineWidth = 1;
      for (let yy = w.y + 15; yy < w.y + w.h - 6; yy += 12) {
        b.beginPath();
        b.moveTo(w.x + 8, yy);
        b.lineTo(w.x + w.w - 8, yy);
        b.stroke();
      }
      b.fillStyle = t.accent;
      b.fillRect(w.x + 8, w.y + 6, 4, 4);
    }
  }
  // Border, lane markings, lamps: decorative, never invisible obstacles.
  b.strokeStyle = t.edge + "44";
  b.lineWidth = 3;
  rounded(b, 15, 15, WIDTH - 30, HEIGHT - 30, 18);
  b.stroke();
  b.setLineDash([7, 11]);
  b.strokeStyle = t.edge + "25";
  b.lineWidth = 1;
  rounded(b, 32, 32, WIDTH - 64, HEIGHT - 64, 10);
  b.stroke();
  b.setLineDash([]);
  for (let y = 75; y < HEIGHT; y += 340)
    for (let x = 70; x < WIDTH; x += 360) {
      b.fillStyle = t.edge + "33";
      b.beginPath();
      b.arc(x, y, 15, 0, Math.PI * 2);
      b.fill();
      b.strokeStyle = t.accent + "44";
      b.beginPath();
      b.arc(x, y, 8, 0, Math.PI * 2);
      b.stroke();
    }
  for (let x = 140; x < WIDTH - 80; x += 360) {
    fillRound(b, x, 40, 46, 7, 2, t.edge + "88");
    fillRound(b, x, HEIGHT - 47, 46, 7, 2, t.edge + "88");
  }
  $("map-name").textContent = t.name;
  $("district").textContent = t.label.toUpperCase();
  document.documentElement.style.setProperty("--lime", t.accent);
}
function burst(x, y, color, count) {
  if (prefs.low) count = Math.ceil(count / 3);
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2,
      s = 45 + Math.random() * 180;
    particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: 0.4 + Math.random() * 0.4,
      max: 0.8,
      color,
    });
  }
  if (particles.length > 220) particles.splice(0, particles.length - 220);
}
function avatar(p, x, y, time, isMe = false) {
  const c = ctx;
  let alpha = p.ghost > 0 ? 0.35 : 1;
  c.globalAlpha = alpha;
  c.fillStyle = "#07151966";
  c.beginPath();
  c.ellipse(x + 3, y + 18, 20, 9, 0, 0, Math.PI * 2);
  c.fill();
  if (p.tagged) {
    c.strokeStyle = "#ff9879";
    c.lineWidth = 2.5;
    c.setLineDash([5, 5]);
    c.beginPath();
    c.arc(x, y, 28, 0, Math.PI * 2);
    c.stroke();
    c.setLineDash([]);
  }
  if (p.shield > 0 || p.immune > 0) {
    c.fillStyle = p.shield > 0 ? "#74c7ff18" : "#e4efd410";
    c.strokeStyle = p.shield > 0 ? "#74c7ff88" : "#e4efd455";
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(x, y, 29 + Math.sin(time * 5) * 2, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  }
  const bob = Math.sin(time * 8 + p.x * 0.04 + p.y * 0.04) * 1.3;
  fillRound(c, x - 14, y + 8 + bob, 11, 14, 5, "#111f26");
  fillRound(c, x + 3, y + 8 - bob, 11, 14, 5, "#111f26");
  c.fillStyle = p.color;
  c.beginPath();
  c.roundRect(x - 18, y - 19, 36, 36, 13);
  c.fill();
  c.fillStyle = "#ffffff28";
  c.beginPath();
  c.roundRect(x - 14, y - 17, 28, 12, [10, 10, 4, 4]);
  c.fill();
  c.strokeStyle = "#f3f8e270";
  c.lineWidth = 1.5;
  c.beginPath();
  c.roundRect(x - 18, y - 19, 36, 36, 13);
  c.stroke();
  // Visor follows the direction of movement.
  const fx = p.fx || 0,
    fy = p.fy || 0,
    vx = x + fx * 4,
    vy = y - 1 + fy * 3;
  fillRound(c, vx - 12, vy - 5, 24, 12, 5, "#14272d");
  c.fillStyle = "#e8f6e1";
  c.fillRect(vx - 7, vy - 1, 4, 3);
  c.fillRect(vx + 3, vy - 1, 4, 3);
  c.fillStyle = "#ffffff";
  if (p.cosmetic === "halo") {
    c.strokeStyle = "#ffd98a";
    c.lineWidth = 3;
    c.beginPath();
    c.ellipse(x, y - 28, 13, 4, 0, 0, Math.PI * 2);
    c.stroke();
  }
  if (p.cosmetic === "cap") {
    fillRound(c, x - 18, y - 23, 33, 10, 4, "#e8efde");
    fillRound(c, x + 5, y - 17, 19, 5, 2, "#cfdbc5");
  }
  if (p.cosmetic === "crown") {
    c.fillStyle = "#ffd16d";
    c.beginPath();
    c.moveTo(x - 15, y - 18);
    c.lineTo(x - 17, y - 34);
    c.lineTo(x - 7, y - 26);
    c.lineTo(x, y - 36);
    c.lineTo(x + 7, y - 26);
    c.lineTo(x + 17, y - 34);
    c.lineTo(x + 15, y - 18);
    c.closePath();
    c.fill();
  }
  if (p.cosmetic === "sprout") {
    c.strokeStyle = "#b4ee85";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(x, y - 18);
    c.lineTo(x, y - 32);
    c.stroke();
    c.fillStyle = "#91cb70";
    c.beginPath();
    c.ellipse(x - 6, y - 32, 9, 4, 0.5, 0, Math.PI * 2);
    c.ellipse(x + 6, y - 36, 9, 4, -0.5, 0, Math.PI * 2);
    c.fill();
  }
  if (p.cosmetic === "orbit") {
    c.strokeStyle = "#d3bcff";
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(x, y, 26, 10, -0.6, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = "#d3bcff";
    c.beginPath();
    c.arc(
      x + Math.cos(time * 2) * 25,
      y + Math.sin(time * 2) * 10,
      4,
      0,
      Math.PI * 2,
    );
    c.fill();
  }
  if (p.slow > 0) {
    c.fillStyle = "#69e4d3";
    c.font = "18px system-ui";
    c.textAlign = "center";
    c.fillText("✳", x, y - 34);
  }
  c.font = "600 11px system-ui";
  c.textAlign = "center";
  c.fillStyle = "#102127bb";
  const name = p.name + (p.bot ? " · BOT" : "") + (isMe ? " · YOU" : "");
  const tw = c.measureText(name).width;
  fillRound(c, x - tw / 2 - 6, y + 32, tw + 12, 19, 5, "#0b2026bb");
  c.fillStyle = isMe ? "#edf5df" : "#b8cdc1";
  c.fillText(name, x, y + 45);
  if (p.tagged) {
    c.font = "bold 8px system-ui";
    c.fillStyle = "#ffb2a3";
    c.fillText("IT", x, y - 42);
  }
  c.globalAlpha = 1;
}
function remoteAt(h, t) {
  if (h.length === 1 || t <= h[0].time) return h[0];
  for (let i = 1; i < h.length; i++)
    if (h[i].time >= t) {
      const a = h[i - 1],
        b = h[i],
        f = Math.max(0, Math.min(1, (t - a.time) / (b.time - a.time || 1)));
      return { ...b, x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
    }
  const a = h.at(-2),
    b = h.at(-1),
    dt = b.time - a.time,
    f = Math.min(0.05, Math.max(0, t - b.time));
  const p = { ...b };
  if (dt > 0) move(p, ((b.x - a.x) / dt) * f, ((b.y - a.y) / dt) * f, map);
  return p;
}
function draw(dt, now) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#14252c";
  ctx.fillRect(0, 0, screenW, screenH);
  if (!map || !background) return;
  const t = now / 1000;
  if (local) {
    const follow = 1 - Math.exp(-dt * 15);
    camera.x += (local.x + correction.x - camera.x) * follow;
    camera.y += (local.y + correction.y - camera.y) * follow;
  }
  const halfW = screenW / zoom / 2,
    halfH = screenH / zoom / 2;
  camera.x =
    halfW > WIDTH / 2
      ? WIDTH / 2
      : Math.max(halfW, Math.min(WIDTH - halfW, camera.x));
  camera.y =
    halfH > HEIGHT / 2
      ? HEIGHT / 2
      : Math.max(halfH, Math.min(HEIGHT - halfH, camera.y));
  ctx.translate(screenW / 2, screenH / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-camera.x, -camera.y);
  ctx.drawImage(background, 0, 0);
  for (const p of pickups) {
    if (p.respawn > 0) continue;
    const color = POWERS[p.type].color,
      y = p.y + Math.sin(t * 2 + p.x) * 4;
    ctx.fillStyle = color + "14";
    ctx.beginPath();
    ctx.arc(p.x, y, 29, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(p.x, y);
    ctx.rotate(Math.PI / 4);
    fillRound(ctx, -14, -14, 28, 28, 6, color + "33");
    ctx.strokeStyle = color + "99";
    ctx.lineWidth = 1.3;
    rounded(ctx, -14, -14, 28, 28, 6);
    ctx.stroke();
    ctx.restore();
    ctx.textAlign = "center";
    ctx.fillStyle = color;
    ctx.font = "bold 22px system-ui";
    ctx.fillText(POWERS[p.type].icon, p.x, y + 7);
  }
  for (let i = effects.length - 1; i >= 0; i--) {
    const e = effects[i];
    e.age += dt;
    const f = e.age / e.duration;
    if (f >= 1) {
      effects.splice(i, 1);
      continue;
    }
    ctx.globalAlpha = 1 - f;
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 3 * (1 - f);
    ctx.beginPath();
    ctx.arc(e.x, e.y, 10 + f * e.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  const targetTime = serverTime + (now - receivedAt) / 1000 - 0.034,
    drawPlayers = [];
  for (const h of remotes.values()) drawPlayers.push(remoteAt(h, targetTime));
  if (local)
    drawPlayers.push({
      ...local,
      x: local.x + correction.x,
      y: local.y + correction.y,
    });
  drawPlayers.sort((a, b) => a.y - b.y);
  for (const p of drawPlayers) avatar(p, p.x, p.y, t, p.id === id);
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.exp(-dt * 4);
    p.vy *= Math.exp(-dt * 4);
    ctx.globalAlpha = Math.min(1, p.life * 2);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
  }
  ctx.globalAlpha = 1;
  // Tiny ambient fireflies, no full-screen postprocessing.
  if (!prefs.low) {
    ctx.fillStyle = THEMES[map.theme].accent + "66";
    for (let i = 0; i < 30; i++) {
      const x =
          (i * 137.7 + (map.seed % 600) + Math.sin(t * 0.2 + i) * 25) % WIDTH,
        y = (i * 293.3 + Math.cos(t * 0.3 + i) * 20) % HEIGHT;
      ctx.globalAlpha = 0.2 + Math.sin(t + i) * 0.2;
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (phase === "results") {
    ctx.fillStyle = "#091c2490";
    ctx.fillRect(0, 0, screenW, screenH);
    ctx.textAlign = "center";
    ctx.fillStyle = "#b4ee85";
    ctx.font = "600 10px system-ui";
    ctx.fillText("ROUND COMPLETE", screenW / 2, screenH / 2 - 56);
    ctx.fillStyle = "#f0f2df";
    ctx.font = `600 ${screenW < 600 ? 27 : 42}px system-ui`;
    ctx.fillText("Catch your breath.", screenW / 2, screenH / 2 - 5);
    ctx.fillStyle = "#b8cbbb";
    ctx.font = "12px system-ui";
    ctx.fillText(
      `Fresh map & powers in ${Math.ceil(remaining)}s`,
      screenW / 2,
      screenH / 2 + 30,
    );
  }
}
function minimap() {
  if (!map) return;
  mini.clearRect(0, 0, 208, 140);
  mini.fillStyle = THEMES[map.theme].ground;
  mini.fillRect(0, 0, 208, 140);
  const sx = 208 / WIDTH,
    sy = 140 / HEIGHT;
  mini.fillStyle = THEMES[map.theme].wall;
  for (const w of map.walls)
    mini.fillRect(w.x * sx, w.y * sy, w.w * sx, w.h * sy);
  for (const p of players) {
    mini.fillStyle = p.tagged
      ? "#ff9879"
      : p.id === id
        ? "#edf6d9"
        : p.color + "99";
    mini.beginPath();
    mini.arc(
      (p.id === id && local ? local.x : p.x) * sx,
      (p.id === id && local ? local.y : p.y) * sy,
      p.id === id ? 3 : 2,
      0,
      Math.PI * 2,
    );
    mini.fill();
  }
  mini.strokeStyle = "#edf6d955";
  mini.lineWidth = 0.7;
  mini.strokeRect(
    (camera.x - screenW / zoom / 2) * sx,
    (camera.y - screenH / zoom / 2) * sy,
    (screenW / zoom) * sx,
    (screenH / zoom) * sy,
  );
}
function row(p, full = false) {
  const el = document.createElement("div");
  el.className = full ? "score-row" : "runner-row";
  const name = document.createElement("span");
  name.className = "runner-name";
  const dot = document.createElement("i");
  dot.className = "dot";
  dot.style.setProperty("--color", p.color);
  name.append(
    dot,
    document.createTextNode(
      p.name + (p.id === id ? " (you)" : "") + (full && p.bot ? " · bot" : ""),
    ),
  );
  el.append(name);
  if (full) {
    const tags = document.createElement("span");
    tags.textContent = p.tags;
    el.append(tags);
  }
  const value = document.createElement("span");
  value.className = p.tagged && !full ? "tag-label" : "value";
  value.textContent = p.tagged && !full ? "IT" : p.score;
  el.append(value);
  return el;
}
function hud(now) {
  const self = players.find((p) => p.id === id),
    humans = players.filter((p) => !p.bot).length;
  const seconds = Math.max(
    0,
    Math.ceil(
      remaining - (phase === "playing" ? (now - receivedAt) / 1000 : 0),
    ),
  );
  $("timer").textContent =
    `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  $("phase-label").textContent =
    phase === "results" ? "NEXT ROUND" : "PASS THE TAG. KEEP YOUR COOL.";
  $("round-label").textContent = `ROUND ${String(round).padStart(2, "0")}`;
  $("population").textContent =
    `${humans} ONLINE · ${players.length - humans} BOTS`;
  $("ping").textContent = `${latency || "—"} ms`;
  const sorted = [...players].sort((a, b) => b.score - a.score);
  $("leader-preview").replaceChildren(...sorted.slice(0, 4).map((p) => row(p)));
  if ($("scores").open)
    $("score-list").replaceChildren(...sorted.map((p) => row(p, true)));
  $("round-powers").replaceChildren(
    ...roundPowers.map((k) => {
      const e = document.createElement("div");
      e.className = "round-power";
      e.style.setProperty("--power", POWERS[k].color);
      const b = document.createElement("b");
      b.textContent = POWERS[k].icon;
      const s = document.createElement("span");
      s.textContent = POWERS[k].name;
      e.append(b, s);
      e.title = POWERS[k].description;
      return e;
    }),
  );
  if (self) {
    $("your-name").textContent = self.name;
    $("personal-score").textContent = `${self.score} POINTS`;
    $("avatar-preview").style.background = self.color;
    const tagged = self.tagged;
    $("tag-status").classList.toggle("it", tagged);
    $("tag-status").querySelector("strong").textContent = tagged
      ? "YOU’RE IT"
      : "STAY UNCAUGHT";
    $("tag-status").lastElementChild.textContent = tagged
      ? "Touch another runner to pass it on."
      : "Keep moving. Use your surroundings.";
  }
  const power = local?.power,
    info = POWERS[power];
  $("power-name").textContent = info?.name || "Find your advantage";
  $("power-description").textContent =
    info?.description || "Collect the glowing tokens around the map.";
  $("power-icon").textContent = info?.icon || "＋";
  $("power-icon").style.color = info?.color || "";
  $("power-slot").querySelector(".eyebrow").textContent = info
    ? "READY WHEN YOU ARE"
    : "PICK UP A POWER";
  $("power-key").textContent = prefs.mobile ? "TAP" : label(binds.power);
  $("ability-hint").textContent = label(binds.power);
  $("touch-power").style.opacity = power ? "1" : ".4";
  minimap();
}
function frame(now) {
  const dt = Math.min(0.1, (now - previousFrame) / 1000);
  previousFrame = now;
  accumulator += dt;
  while (accumulator >= TICK) {
    step();
    accumulator -= TICK;
  }
  const decay = Math.exp(-dt * 18);
  correction.x *= decay;
  correction.y *= decay;
  draw(dt, now);
  if (now - lastHud > 120) {
    hud(now);
    lastHud = now;
  }
  if (connected && now - lastPing > 2000) {
    send({ type: "ping", at: now });
    lastPing = now;
  }
  requestAnimationFrame(frame);
}
function openSettings() {
  clearInput();
  $("scores").close();
  if (!$("settings").open) $("settings").showModal();
}
$("settings-open").onclick = openSettings;
$("customize-open").onclick = openSettings;
$("settings-done").onclick = () => $("settings").close();
$("scores-open").onclick = () => {
  clearInput();
  $("scores").showModal();
};
for (const dialog of [$("settings"), $("scores")]) {
  dialog.addEventListener("close", () => {
    binding = null;
    clearInput();
    renderKeys();
  });
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      )
        dialog.close();
    }
  });
}
$("nickname").value = prefs.name;
$("nickname").addEventListener("change", () => {
  prefs.name = $("nickname").value.trim().slice(0, 18) || "Runner";
  $("nickname").value = prefs.name;
  save();
  updateProfile();
});
let profileTimer;
function updateProfile() {
  clearTimeout(profileTimer);
  profileTimer = setTimeout(
    () =>
      send({
        type: "profile",
        name: prefs.name,
        color: prefs.color,
        cosmetic: prefs.cosmetic,
      }),
    550,
  );
}
function renderLooks() {
  $("colors").replaceChildren(
    ...COLORS.map((color) => {
      const b = document.createElement("button");
      b.className = "color-option" + (prefs.color === color ? " selected" : "");
      b.style.setProperty("--swatch", color);
      b.setAttribute("aria-label", "Color " + color);
      b.setAttribute("aria-pressed", String(prefs.color === color));
      b.onclick = () => {
        prefs.color = color;
        save();
        updateProfile();
        renderLooks();
      };
      return b;
    }),
  );
  $("cosmetics").replaceChildren(
    ...COSMETICS.map((c) => {
      const b = document.createElement("button");
      b.className =
        "cosmetic-option" + (prefs.cosmetic === c ? " selected" : "");
      b.textContent = c;
      b.setAttribute("aria-pressed", String(prefs.cosmetic === c));
      b.onclick = () => {
        prefs.cosmetic = c;
        save();
        updateProfile();
        renderLooks();
      };
      return b;
    }),
  );
}
function renderKeys() {
  $("keybinds").replaceChildren(
    ...Object.keys(defaults).map((k) => {
      const el = document.createElement("div");
      el.className = "key-row";
      const text = document.createElement("span");
      text.textContent = {
        up: "Move up",
        down: "Move down",
        left: "Move left",
        right: "Move right",
        power: "Use power",
        scores: "Standings",
      }[k];
      const b = document.createElement("button");
      b.textContent = binding === k ? "PRESS KEY" : label(binds[k]);
      b.className = binding === k ? "binding" : "";
      b.onclick = () => {
        binding = k;
        clearInput();
        renderKeys();
      };
      el.append(text, b);
      return el;
    }),
  );
}
$("reset-keys").onclick = () => {
  binds = { ...defaults };
  save();
  renderKeys();
};
function applyPrefs() {
  for (const key of ["mobile", "low", "sound"]) $(key).checked = !!prefs[key];
  $("touch").hidden = !prefs.mobile;
  document.body.classList.toggle("mobile-on", !!prefs.mobile);
  resize();
}
for (const key of ["mobile", "low", "sound"])
  $(key).onchange = () => {
    prefs[key] = $(key).checked;
    save();
    clearInput();
    applyPrefs();
    if (key === "sound" && prefs.sound) tone(500, 0.1);
  };
addEventListener("keydown", (e) => {
  if (binding) {
    e.preventDefault();
    if (e.code === "Escape") {
      binding = null;
      renderKeys();
      return;
    }
    if (!validKey(e.code)) {
      $("binding-note").textContent =
        "Use a letter, number, arrow, Space, Tab or modifier key.";
      return;
    }
    const other = Object.keys(binds).find((k) => binds[k] === e.code);
    if (other) binds[other] = binds[binding];
    binds[binding] = e.code;
    binding = null;
    save();
    renderKeys();
    $("binding-note").textContent = "Saved. Click another key to change it.";
    return;
  }
  if (e.target instanceof HTMLInputElement) return;
  if (e.code === binds.scores) {
    e.preventDefault();
    if (!e.repeat) {
      clearInput();
      if ($("scores").open) $("scores").close();
      else if (!$("settings").open) $("scores").showModal();
    }
    return;
  }
  if (e.code === "Escape") return;
  if (Object.values(binds).includes(e.code) || e.code.startsWith("Arrow"))
    e.preventDefault();
  if (modalOpen()) return;
  keys.add(e.code);
  if (e.code === binds.power && !e.repeat) usePower();
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", clearInput);
document.addEventListener("visibilitychange", () => {
  clearInput();
  accumulator = 0;
  previousFrame = performance.now();
});
let joystickPointer = null;
const joystick = $("joystick");
function updateStick(e) {
  const r = joystick.getBoundingClientRect(),
    radius = r.width / 2 - 20,
    dx = e.clientX - r.left - r.width / 2,
    dy = e.clientY - r.top - r.height / 2,
    d = Math.hypot(dx, dy),
    scale = d > radius ? radius / d : 1;
  stick.x = (dx * scale) / radius;
  stick.y = (dy * scale) / radius;
  $("stick").style.transform = `translate(${dx * scale}px,${dy * scale}px)`;
}
joystick.onpointerdown = (e) => {
  joystickPointer = e.pointerId;
  joystick.setPointerCapture(e.pointerId);
  updateStick(e);
};
joystick.onpointermove = (e) => {
  if (joystickPointer === e.pointerId) updateStick(e);
};
const releaseStick = () => {
  joystickPointer = null;
  stick.x = stick.y = 0;
  $("stick").style.transform = "";
};
joystick.onpointerup = releaseStick;
joystick.onpointercancel = releaseStick;
$("touch-power").onpointerdown = (e) => {
  e.preventDefault();
  usePower();
};
renderLooks();
renderKeys();
applyPrefs();
connect();
requestAnimationFrame(frame);
