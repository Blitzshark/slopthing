import {
  WIDTH,
  HEIGHT,
  RADIUS,
  TICK,
  COLORS,
  COSMETICS,
  CLASSES,
  POWERS,
  CREATURES,
  THEMES,
  simulate,
  move,
  random,
} from "./shared.js";
import "./menu.js";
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
  ultimate: "KeyF",
  interact: "KeyE",
  sprint: "ShiftLeft",
  ability: "KeyQ",
  spectate: "KeyV",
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
if (prefs.binds && typeof prefs.binds === "object") {
  for (const [action, code] of Object.entries(prefs.binds)) {
    if (!Object.hasOwn(defaults, action) || !validKey(code)) continue;
    const other = Object.keys(binds).find((k) => binds[k] === code);
    if (other) binds[other] = binds[action];
    binds[action] = code;
  }
}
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
  roster = [],
  state = {},
  mode = "tag",
  playing = false,
  aim = { x: 1, y: 0 },
  mouseAim = false,
  fireHeld = false,
  jumpQueued = false,
  dropQueued = false,
  cursor = { x: innerWidth / 2 + 100, y: innerHeight / 2 },
  touchSprint = false,
  phase = "playing",
  remaining = 90,
  round = 0,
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
  jumpQueued = dropQueued = false;
  fireHeld = false;
  touchSprint = false;
  aimPointerActive = false;
  $("touch-sprint").style.borderColor = "";
  stick.x = stick.y = 0;
  $("stick").style.transform = "";
}
function modalOpen() {
  return (
    !playing ||
    $("settings").open ||
    $("scores").open ||
    $("auth-dialog").open ||
    $("disguise-dialog").open
  );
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
  ws.onopen = () => {};
  ws.onmessage = ({ data }) => {
    let m;
    try {
      m = JSON.parse(data);
    } catch {
      return;
    }
    if (m.type === "menu") {
      if (playing) {
        send({
          type: "join",
          mode,
          name: prefs.name,
          color: prefs.color,
          cosmetic: prefs.cosmetic,
        });
      } else dispatchEvent(new CustomEvent("menu-state", { detail: m }));
      return;
    }
    if (m.type === "progress" || m.type === "error") {
      dispatchEvent(new CustomEvent("menu-state", { detail: m }));
      if (m.type === "error") announce(m.message);
      return;
    }
    if (m.type === "welcome") {
      id = m.id;
      mode = m.mode;
      document.body.classList.toggle("lights-mode", mode === "lights");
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
      announce(mode === "lights" ? "Lights Out" : "Tag");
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
      announce("Round " + round);
    }
    if (m.type === "pong") {
      latency = Math.round(performance.now() - m.at);
      return;
    }
    if (m.type === "state") {
      state = m;
      players = m.players;
      roster = m.roster;
      phase = m.phase;
      remaining = m.remaining;
      round = m.round;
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
    dispatchEvent(
      new CustomEvent("menu-state", { detail: { type: "disconnected" } }),
    );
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
  if (e.type === "sabotage")
    announce(e.kind === "jam" ? "Generator sabotage" : "Lights sabotaged");
  if (e.type === "trap") {
    burst(e.x, e.y, "#ffad72", 20);
    if (e.player === id) announce("Bear trap · 5 seconds");
  }
  if (e.type === "theft" && e.player === id)
    announce(
      `${e.count} ultimates stored · Press ${label(binds.ultimate)} to cast`,
    );
  if (e.type === "rewind" || e.type === "anchor")
    burst(e.x, e.y, "#ffd276", 18);

  if (e.type === "pickup" && e.player === id) {
    tone(700, 0.08);
    burst(e.x, e.y, POWERS[e.power].color, 10);
  }
  if (e.type === "power") {
    const color = POWERS[e.power].color;
    burst(e.x, e.y, color, 20);
    effects.push({ x: e.x, y: e.y, color, age: 0, duration: 0.5, radius: 100 });
  }

  if (e.type === "elimination") {
    if (e.player === id) announce("Eliminated " + e.victim);
    if (e.target === id) announce("Eliminated by " + e.name);
  }
  if (e.type === "shieldhit") {
    burst(e.x, e.y, e.slam ? "#ffbb77" : "#a9dcff", e.slam ? 28 : 15);
    effects.push({
      x: e.x,
      y: e.y,
      color: e.slam ? "#ffbb77" : "#a9dcff",
      age: 0,
      duration: 0.5,
      radius: e.slam ? 100 : 60,
    });
  }
  if (e.type === "block") burst(e.x, e.y, "#9bdcff", 8);
  if (e.type === "tag") {
    effects.push({
      x: e.x,
      y: e.y,
      color: "#ff655f",
      age: 0,
      duration: 0.7,
      radius: 110,
    });
    burst(e.x, e.y, "#ff655f", 24);
    if (e.to === id) announce("You are the tagger");
    else if (e.from === id) announce("Tag passed");
    if (e.to === id || e.from === id) tone(e.to === id ? 180 : 520, 0.12);
  }
  if (
    [
      "shot",
      "tether",
      "ultimate",
      "creature",
      "claw",
      "hit",
      "repair",
    ].includes(e.type)
  ) {
    const color =
      e.type === "repair"
        ? e.success
          ? "#b4ee85"
          : "#ff655f"
        : e.type === "tether"
          ? "#79c9ff"
          : e.type === "claw"
            ? "#ff83b5"
            : "#ba9cff";
    burst(e.x, e.y, color, e.type === "ultimate" ? 30 : 10);
    effects.push({
      x: e.x,
      y: e.y,
      color,
      age: 0,
      duration: 0.5,
      radius: e.type === "ultimate" ? 185 : 55,
    });
    if (e.player === id)
      tone(e.type === "repair" && !e.success ? 180 : 500, 0.1);
  }
  if (e.type === "repair" && e.player === id)
    announce(e.success ? "Repair successful" : "Skill check failed");
  if (e.type === "exit") announce("Generators complete. Reach the exit.");
  if (e.type === "down") announce(e.name + " was caught");
  if (e.type === "escaped") announce(e.name + " escaped");
  if (e.type === "results")
    announce(
      mode === "lights"
        ? e.result
        : `${e.winners[0]?.name || "Runner"} · ${e.winners[0]?.time || 0}s untagged`,
    );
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
  if (!local || local.dead || phase !== "playing" || modalOpen() || !connected)
    return;
  local.ax = aim.x;
  local.ay = aim.y;
  send({ type: "use", ax: aim.x, ay: aim.y });
}
function interact() {
  if (!local || modalOpen()) return;
  if (state.check) {
    if (state.check.kind === "timing") submitTask();
  } else send({ type: "interact" });
}
let pendingTaskChoice = null,
  lastTaskSentAt = -Infinity;
function submitTask(choice) {
  const c = state.check;
  if (!c || modalOpen()) return;
  const elapsed =
    serverTime +
    (performance.now() - receivedAt) / 1000 +
    latency / 1000 -
    c.start;
  if (elapsed < 0 || (c.kind === "memory" && elapsed < 1.8)) return;
  const age = performance.now() - lastTaskSentAt;
  if (age < 160 || (pendingTaskChoice === c.id + ":" + c.step && age < 400))
    return;
  pendingTaskChoice = c.id + ":" + c.step;
  lastTaskSentAt = performance.now();
  send({ type: "skill", choice, checkId: c.id, step: c.step });
}
function useUltimate() {
  if (!local || local.dead || modalOpen()) return;
  send({ type: "ultimate", ax: aim.x, ay: aim.y });
}
function input() {
  if (modalOpen() || document.hidden)
    return { x: 0, y: 0, sprint: false, ax: aim.x, ay: aim.y };
  const down = (code) => keys.has(code);
  let x = (down(binds.right) ? 1 : 0) - (down(binds.left) ? 1 : 0) + stick.x,
    y = (down(binds.down) ? 1 : 0) - (down(binds.up) ? 1 : 0) + stick.y;
  // Arrow keys remain an alternate unless they are explicitly rebound to another action.
  if (!Object.values(binds).includes("ArrowRight") && down("ArrowRight")) x++;
  if (!Object.values(binds).includes("ArrowLeft") && down("ArrowLeft")) x--;
  if (!Object.values(binds).includes("ArrowDown") && down("ArrowDown")) y++;
  if (!Object.values(binds).includes("ArrowUp") && down("ArrowUp")) y--;
  if (!prefs.mobile && local) {
    const ax = (cursor.x - screenW / 2) / zoom + camera.x - local.x,
      ay = (cursor.y - screenH / 2) / zoom + camera.y - local.y,
      ad = Math.hypot(ax, ay);
    if (ad > 2) aim = { x: ax / ad, y: ay / ad };
  }
  const d = Math.hypot(x, y);
  if (prefs.mobile && !mouseAim && d > 0.1) {
    aim.x = x / d;
    aim.y = y / d;
  }
  return {
    x: mode === "tag" ? Math.max(-1, Math.min(1, x)) : d > 1 ? x / d : x,
    y: mode === "tag" ? 0 : d > 1 ? y / d : y,
    jump: mode === "tag" && (jumpQueued || y < -0.4),
    drop: mode === "tag" && (dropQueued || y > 0.4),
    sprint: keys.has(binds.sprint) || touchSprint,
    ax: aim.x,
    ay: aim.y,
  };
}
function step() {
  if (
    (aimPointerActive || fireHeld || keys.has(binds.power)) &&
    (local?.classId === "guard" ||
      (local?.classId === "mimic" && local?.stolenAbility === "guard")) &&
    performance.now() - lastAimFire > 180
  ) {
    lastAimFire = performance.now();
    usePower();
  }
  if (!connected || !local || !map) return;
  const i = { type: "input", seq: ++seq, ...input() };
  send(i);
  jumpQueued = dropQueued = false;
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
  const width = map.width || WIDTH,
    height = map.height || HEIGHT;
  const t = THEMES[map.theme],
    rng = random(map.seed ^ 98627);
  background = document.createElement("canvas");
  background.width = width;
  background.height = height;
  const b = background.getContext("2d");
  if (mode === "tag") {
    const sky = b.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, ["#152533", "#282538", "#193645"][map.theme]);
    sky.addColorStop(1, "#354851");
    b.fillStyle = sky;
    b.fillRect(0, 0, width, height);
    for (let i = 0; i < 90; i++) {
      b.fillStyle = "#d8e8e744";
      b.fillRect(rng() * width, rng() * 1250, 2, 2);
    }
    b.fillStyle = "#101f2933";
    for (let i = 0; i < 20; i++) {
      const h = 100 + rng() * 500;
      b.fillRect(i * 130, 1480 - h, 95, h);
    }
    for (const platform of map.platforms || []) {
      fillRound(b, platform.x, platform.y, platform.w, 14, 4, "#41616b");
      b.fillStyle = t.accent;
      b.fillRect(platform.x + 3, platform.y, platform.w - 6, 3);
      b.fillStyle = "#a4c4c644";
      for (let x = platform.x + 12; x < platform.x + platform.w; x += 25)
        b.fillRect(x, platform.y + 7, 12, 2);
    }
    b.fillStyle = "#21343c";
    b.fillRect(0, 1480, width, 120);
    b.fillStyle = t.accent;
    b.fillRect(24, 1480, width - 48, 4);
    b.fillStyle = "#627e8655";
    b.fillRect(0, 0, 24, 1480);
    b.fillRect(width - 24, 0, 24, 1480);
    $("map-name").textContent = "TAG PLATFORMS";
    $("district").textContent = "TAG";
    return;
  }
  b.fillStyle = mode === "lights" ? "#182327" : t.ground;
  b.fillRect(0, 0, width, height);
  b.fillStyle = mode === "lights" ? "#243135" : t.path;
  if (mode === "lights") {
    b.fillRect(40, 725, width - 80, 130);
    for (let x = 745; x < width; x += 760) b.fillRect(x, 60, 130, height - 120);
  } else {
    for (let x = 65; x < width; x += 570)
      b.fillRect(x - 30, 35, 100, height - 70);
    for (let y = 65; y < height; y += 480)
      b.fillRect(35, y - 30, width - 70, 100);
  }
  b.strokeStyle = "#ffffff05";
  b.lineWidth = 1;
  for (let x = 0; x < width; x += 40) {
    b.beginPath();
    b.moveTo(x, 0);
    b.lineTo(x, height);
    b.stroke();
  }
  for (let y = 0; y < height; y += 40) {
    b.beginPath();
    b.moveTo(0, y);
    b.lineTo(width, y);
    b.stroke();
  }
  for (const z of map.zones || []) {
    fillRound(
      b,
      z.x + 10,
      z.y + 10,
      z.w - 20,
      z.h - 20,
      8,
      z.kind === "room"
        ? mode === "lights"
          ? "#2a3436"
          : t.ground
        : t.path + "99",
    );
    b.strokeStyle = t.edge + "22";
    b.setLineDash([4, 8]);
    rounded(b, z.x + 25, z.y + 25, z.w - 50, z.h - 50, 8);
    b.stroke();
    b.setLineDash([]);
    b.fillStyle = t.edge + "66";
    b.font = "600 12px ui-monospace,monospace";
    b.fillText(z.label, z.x + 45, z.y + z.h / 2);
    if (z.kind === "plaza") {
      b.strokeStyle = t.edge + "44";
      b.lineWidth = 2;
      b.beginPath();
      b.arc(z.x + z.w / 2, z.y + z.h / 2, 65, 0, Math.PI * 2);
      b.stroke();
      b.beginPath();
      b.arc(z.x + z.w / 2, z.y + z.h / 2, 50, 0, Math.PI * 2);
      b.stroke();
    }
  }
  for (const w of map.walls) {
    fillRound(
      b,
      w.x + 5,
      w.y + 8,
      w.w,
      w.h,
      Math.min(7, w.w / 3, w.h / 3),
      "#06151c77",
    );
    if (w.kind === 3) {
      fillRound(
        b,
        w.x,
        w.y,
        w.w,
        w.h,
        3,
        mode === "lights" ? "#566462" : t.wall,
      );
      b.fillStyle = t.edge + "77";
      b.fillRect(w.x + 2, w.y + 1, w.w - 4, 2);
    } else if (w.kind === 4) {
      fillRound(b, w.x, w.y, w.w, w.h, 5, "#42504f");
      fillRound(b, w.x + 5, w.y + 5, w.w - 10, w.h - 10, 3, "#253a3e");
      b.fillStyle = "#a9c98e";
      b.fillRect(w.x + 9, w.y + 9, 20, 6);
      for (let j = 0; j < 3; j++) {
        b.fillStyle = "#789a9b55";
        b.fillRect(w.x + w.w - 27, w.y + 12 + j * 9, 16, 3);
      }
    } else if (w.kind === 0) {
      fillRound(b, w.x, w.y, w.w, w.h, 8, t.wall);
      fillRound(b, w.x + 5, w.y + 5, w.w - 10, w.h - 10, 6, "#29483e");
      for (let i = 0; i < Math.max(1, w.w / 38); i++) {
        const x = w.x + 20 + i * 34,
          y = w.y + w.h / 2;
        b.fillStyle = "#41674d";
        b.beginPath();
        b.ellipse(x, y, 18, Math.max(12, w.h / 2 - 9), 0.2, 0, Math.PI * 2);
        b.fill();
        b.fillStyle = "#80a86a";
        b.beginPath();
        b.ellipse(
          x - 3,
          y - 5,
          11,
          Math.max(8, w.h / 3 - 6),
          0.2,
          0,
          Math.PI * 2,
        );
        b.fill();
      }
    } else {
      fillRound(b, w.x, w.y, w.w, w.h, 6, t.wall);
      fillRound(b, w.x + 5, w.y + 5, w.w - 10, w.h - 10, 4, t.ground);
      b.fillStyle = t.edge + "77";
      b.fillRect(w.x + 6, w.y + 4, w.w - 12, 3);
      for (let yy = w.y + 14; yy < w.y + w.h - 8; yy += 13) {
        b.fillStyle = t.edge + "22";
        b.fillRect(w.x + 9, yy, w.w - 18, 3);
      }
    }
  }
  for (const lamp of map.lamps || []) {
    if (mode === "lights") continue;
    const g = b.createRadialGradient(lamp.x, lamp.y, 2, lamp.x, lamp.y, 55);
    g.addColorStop(0, t.accent + "22");
    g.addColorStop(1, t.accent + "00");
    b.fillStyle = g;
    b.fillRect(lamp.x - 55, lamp.y - 55, 110, 110);
    fillRound(b, lamp.x - 4, lamp.y - 4, 8, 8, 3, t.accent);
  }
  b.strokeStyle = t.edge + "55";
  b.lineWidth = 3;
  rounded(b, 15, 15, width - 30, height - 30, 18);
  b.stroke();
  for (let i = 0; i < 500; i++) {
    b.fillStyle = i % 3 ? "#ffffff06" : "#00000016";
    b.fillRect(rng() * width, rng() * height, 2 + rng() * 4, 2 + rng() * 3);
  }
  $("map-name").textContent =
    mode === "lights"
      ? ["RESEARCH FACILITY", "SERVICE WING", "POWER STATION"][map.theme]
      : t.name;
  $("district").textContent =
    mode === "lights" ? "LIGHTS OUT" : t.label.toUpperCase();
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
  if (p.dead) return;
  if (p.monster && mode !== "lights") {
    c.fillStyle = "#03070caa";
    c.beginPath();
    c.ellipse(x, y + 16, 30, 13, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = CREATURES[p.creature]?.color || "#ba9cff";
    c.lineWidth = 2;
    c.beginPath();
    c.arc(x, y, 32, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = "#12121d";
    c.lineWidth = 11;
    c.lineCap = "round";
    for (const side of [-1, 1]) {
      c.beginPath();
      c.moveTo(x + side * 13, y);
      c.lineTo(x + side * 31, y + 17 + Math.sin(time * 6) * 4);
      c.lineTo(x + side * 36, y + 32);
      c.stroke();
    }
    fillRound(c, x - 21, y - 28, 42, 52, 16, "#0d101a");
    c.fillStyle = CREATURES[p.creature]?.color || "#ff83b5";
    c.shadowColor = c.fillStyle;
    c.shadowBlur = 12;
    c.fillRect(x - 13, y - 12, 8, 4);
    c.fillRect(x + 5, y - 12, 8, 4);
    c.shadowBlur = 0;
    c.font = "bold 10px system-ui";
    c.textAlign = "center";
    c.fillStyle = "#e0c7ef";
    c.fillText(
      CREATURES[p.creature]?.name.toUpperCase() || "CREATURE",
      x,
      y - 42,
    );
    return;
  }
  if (p.tagged) {
    c.fillStyle = "#ff655f22";
    c.beginPath();
    c.arc(x, y, 37 + Math.sin(time * 4) * 3, 0, Math.PI * 2);
    c.fill();
  }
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
  // Visor follows the aim, independently of walking.
  const fx = p.ax ?? p.fx ?? 0,
    fy = p.ay ?? p.fy ?? 0,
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
  if (p.stun > 0) {
    c.font = "bold 12px system-ui";
    c.fillStyle = "#ffd276";
    c.textAlign = "center";
    c.fillText(`✳ ${p.stun.toFixed(1)}s`, x, y - 57);
  }
  if (p.classId === "chronos") {
    c.strokeStyle = "#ffd276";
    c.lineWidth = 2;
    c.beginPath();
    c.arc(x, y - 27, 8, 0, Math.PI * 2);
    c.stroke();
    c.beginPath();
    c.moveTo(x, y - 27);
    c.lineTo(x + Math.cos(time * 2) * 6, y - 27 + Math.sin(time * 2) * 6);
    c.stroke();
  }
  if (p.classId === "mimic") {
    c.strokeStyle = "#c49bff";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x - 17, y - 14);
    c.lineTo(x - 21, y - 30);
    c.lineTo(x - 9, y - 19);
    c.moveTo(x + 17, y - 14);
    c.lineTo(x + 21, y - 30);
    c.lineTo(x + 9, y - 19);
    c.stroke();
  }
  if (p.tagged) {
    c.font = "bold 8px system-ui";
    c.fillStyle = "#ffb2a3";
    c.font = "bold 13px system-ui";
    c.fillText("▼ TAGGER", x, y - 46);
  }
  if (
    (mode === "tag" &&
      (p.classId === "guard" ||
        (p.classId === "mimic" && p.stolenAbility === "guard"))) ||
    (mode === "lights" && p.sheriff)
  ) {
    const ax = p.ax ?? p.fx ?? 1,
      ay = p.ay ?? p.fy ?? 0;
    c.strokeStyle = p.classId === "guard" ? "#9bdcff" : "#d3e5a6";
    c.lineWidth = 5;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(x + ax * 17, y + ay * 17);
    c.lineTo(x + ax * 29, y + ay * 29);
    c.stroke();
    if (isMe) {
      c.strokeStyle = "#d9edc855";
      c.lineWidth = 1;
      c.beginPath();
      c.arc(x + ax * 62, y + ay * 62, 4, 0, Math.PI * 2);
      c.stroke();
    }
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
  ctx.fillStyle = mode === "tag" ? "#21343c" : "#14252c";
  ctx.fillRect(0, 0, screenW, screenH);
  if (!map || !background) return;
  const t = now / 1000;
  const followed = local?.dead
    ? players.find((p) => p.id === state.focusId)
    : local;
  if (followed) {
    const follow = 1 - Math.exp(-dt * 15);
    camera.x +=
      (followed.x + (followed === local ? correction.x : 0) - camera.x) *
      follow;
    camera.y +=
      (followed.y + (followed === local ? correction.y : 0) - camera.y) *
      follow;
  }
  const halfW = screenW / zoom / 2,
    halfH = screenH / zoom / 2;
  if (mode === "tag")
    camera.x =
      halfW > WIDTH / 2
        ? WIDTH / 2
        : Math.max(halfW, Math.min(WIDTH - halfW, camera.x));
  ctx.translate(screenW / 2, screenH / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-camera.x, -camera.y);
  ctx.drawImage(background, 0, 0);
  drawObjects(t);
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
  if (mode === "lights") drawDarkness(followed || local);
  else if (mode === "tag") drawTaggerArrow();
  drawSkill(now);
  if (phase === "results") {
    ctx.fillStyle = "#091c2490";
    ctx.fillRect(0, 0, screenW, screenH);
    ctx.textAlign = "center";
    ctx.fillStyle = "#b4ee85";
    ctx.font = "600 10px system-ui";
    ctx.fillText("ROUND COMPLETE", screenW / 2, screenH / 2 - 56);
    ctx.fillStyle = "#f0f2df";
    ctx.font = `600 ${screenW < 600 ? 27 : 42}px system-ui`;
    ctx.fillText(
      state.result || "Round complete",
      screenW / 2,
      screenH / 2 - 5,
    );
    ctx.fillStyle = "#b8cbbb";
    ctx.font = "12px system-ui";
    ctx.fillText(
      `Next round in ${Math.ceil(remaining)}s`,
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
  for (const platform of map.platforms || []) {
    mini.fillStyle = THEMES[map.theme].accent;
    mini.fillRect(platform.x * sx, platform.y * sy, platform.w * sx, 1.5);
  }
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
    tags.textContent =
      mode === "lights"
        ? p.monster
          ? "IMPOSTOR"
          : p.dead
            ? "OUT"
            : "ALIVE"
        : p.tags;
    el.append(tags);
  }
  const value = document.createElement("span");
  value.className = (p.tagged || p.monster) && !full ? "tag-label" : "value";
  value.textContent =
    !full && p.tagged ? "TAGGER" : !full && p.monster ? "IMPOSTOR" : p.score;
  el.append(value);
  return el;
}
function hud(now) {
  if (!playing) return;
  const self = players.find((p) => p.id === id),
    seconds = Math.max(
      0,
      Math.ceil(
        remaining - (phase === "playing" ? (now - receivedAt) / 1000 : 0),
      ),
    );
  $("timer").textContent =
    `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  $("phase-label").textContent =
    phase === "results"
      ? "NEXT ROUND"
      : mode === "lights"
        ? "LIGHTS OUT"
        : "TAG";
  $("round-label").textContent = `ROUND ${round}`;
  $("ping").textContent = `${latency || "—"} ms`;
  document.querySelector(".score-head").children[1].textContent =
    mode === "lights" ? "STATUS" : "TAGS";
  if ($("scores").open)
    $("score-list").replaceChildren(
      ...[...roster].sort((a, b) => b.score - a.score).map((p) => row(p, true)),
    );
  const info = self?.monster
    ? CREATURES[self.creature]
    : CLASSES[self?.classId || "guard"];
  $("class-label").textContent = self?.monster
    ? "IMPOSTOR · " + info?.name.toUpperCase()
    : mode === "tag"
      ? `${info.rarity.toUpperCase()} · ${info.name.toUpperCase()}`
      : self?.sheriff
        ? "SHERIFF"
        : "SURVIVOR";
  if (self) {
    $("your-name").textContent = self.name;
    $("personal-score").textContent =
      mode === "tag"
        ? `${self.score} POINTS`
        : self.dead
          ? "SPECTATING"
          : self.monster
            ? "IMPOSTOR"
            : self.sheriff
              ? `SHERIFF · ${self.sheriffAmmo} SHOT`
              : "ALIVE";
    $("avatar-preview").style.background = self.color;
  }
  let attack = self?.monster
      ? "Claw"
      : self?.sheriff
        ? "Sheriff shot"
        : info.attack,
    description = self?.sheriff
      ? `${self.sheriffAmmo} shot remaining. Shooting an innocent loses the round.`
      : info.description,
    ready = true;
  if (self?.classId === "mimic") {
    const copied = CLASSES[self.stolenAbility];
    attack = copied ? `Copied ${copied.attack}` : "No copied ability";
    description = copied
      ? "One use. Tag again to copy another."
      : "Successfully tag a player to copy their normal ability.";
    ready = !!copied;
  }
  if (self?.anchor) {
    attack = self.anchor.automatic ? "Echo anchor" : "Return to anchor";
    description = self.anchor.automatic
      ? "Returns automatically after 2 seconds."
      : "Press class ability again to return.";
  }
  const cd = self?.monster ? self.attackCd : self?.cooldown || 0;
  $("power-name").textContent = attack;
  $("power-description").textContent =
    self?.stun > 0
      ? `Trapped · ${self.stun.toFixed(1)}s`
      : cd > 0 && !self?.anchor
        ? `Ready in ${cd.toFixed(1)}s`
        : description;
  $("power-icon").textContent = self?.monster
    ? "×"
    : self?.classId === "mimic"
      ? "◇"
      : self?.classId === "chronos"
        ? "◷"
        : "ϟ";
  $("power-slot").querySelector(".eyebrow").textContent =
    self?.stun > 0
      ? "STUNNED"
      : !ready
        ? "TAG TO COPY"
        : cd > 0 && !self?.anchor
          ? "COOLDOWN"
          : "CLASS ABILITY";
  $("power-key").textContent = prefs.mobile ? "TAP" : label(binds.power);
  $("ability-hint").textContent = label(binds.power);
  document.querySelector(".controls-hint").firstElementChild.textContent =
    mode === "tag"
      ? `${label(binds.left)}/${label(binds.right)} MOVE · ${label(binds.up)} JUMP · ${label(binds.down)} DROP`
      : "WASD MOVE";
  const bank = self?.stolenUltimates || [],
    ult = Math.floor(self?.ultimate || 0);
  $("ultimate-name").textContent = bank.length
    ? `Stolen ${CLASSES[bank[0]].ultimate}`
    : info?.ultimate || "Ultimate";
  $("ultimate-percent").textContent = bank.length
    ? `${bank.length} CASTS`
    : ult >= 100
      ? "READY"
      : ult + "%";
  $("ultimate-fill").style.width = bank.length ? "100%" : ult + "%";
  $("ultimate-key").textContent = label(binds.ultimate);
  $("ultimate-button").disabled =
    (!bank.length && ult < 100) || self?.dead || self?.stun > 0;
  $("impostor-controls").hidden =
    mode !== "lights" || !self?.monster || self?.dead;
  $("sabotage-cooldown").textContent =
    self?.sabotageCd > 0
      ? `Sabotage · ${Math.ceil(self.sabotageCd)}s`
      : "Sabotage ready";
  $("sabotage-lights").disabled = self?.sabotageCd > 0;
  $("sabotage-generators").disabled = self?.sabotageCd > 0;
  $("disguise-open").disabled = self?.disguiseCd > 0;
  $("ultimate-button").hidden = mode !== "tag" && !self?.monster;
  $("power-slot").hidden =
    mode === "lights" && !self?.monster && !self?.sheriff;
  $("touch-ultimate").hidden = mode !== "tag" && !self?.monster;
  $("touch-power").hidden =
    mode === "lights" && !self?.monster && !self?.sheriff;
  $("aim-joystick").hidden =
    mode === "lights" && !self?.monster && !self?.sheriff;
  $("touch-power").textContent = "CLASS";
  $("stamina").firstElementChild.style.width = (self?.stamina || 0) + "%";
  $("stamina-label").textContent = self?.monster
    ? `${label(binds.ability)} · ${info.attack}`
    : `SPRINT ENERGY · ${label(binds.sprint)}`;
  $("round-powers").replaceChildren();
  if (mode === "tag") {
    const power = POWERS[self?.power],
      chip = document.createElement("div");
    chip.className = "round-power";
    chip.textContent = `${label(binds.ability)} · ${power ? power.name : "No pickup"}`;
    chip.title = power?.description || "Collect a random power pickup";
    $("round-powers").append(chip);
  }
  $("touch-ability").hidden = mode !== "tag" && !self?.monster;
  $("touch-ability").textContent = self?.monster
    ? info.attack.toUpperCase()
    : self?.power
      ? "POWER"
      : "Q";
  $("touch-interact").hidden = mode !== "lights" || !!self?.monster;
  $("touch-sprint").hidden = false;
  $("touch-jump").hidden = mode !== "tag";
  $("touch-drop").hidden = mode !== "tag";
  document.querySelector(
    ".controls-hint",
  ).lastElementChild.lastChild.textContent = " CLASS ABILITY";
  $("objective").hidden = mode !== "lights";
  if (mode === "lights") {
    const count = (state.generators || []).filter(
      (g) => g.progress >= 100,
    ).length;
    $("objective-label").textContent =
      state.jammed > 0
        ? `TASKS JAMMED · ${Math.ceil(state.jammed)}s`
        : state.exit
          ? "EXIT OPEN"
          : `GENERATORS ${count} / 5`;
    const near = (state.generators || []).find(
        (g) =>
          g.progress < 100 &&
          local &&
          Math.hypot(g.x - local.x, g.y - local.y) < 95,
      ),
      atExit =
        state.exit &&
        local &&
        Math.hypot(state.exit.x - local.x, state.exit.y - local.y) < 95;
    $("interaction-hint").textContent = self?.dead
      ? `${label(binds.spectate)} · Next teammate`
      : self?.monster
        ? state.alert
          ? "Failed repair detected"
          : "Hunt survivors"
        : atExit
          ? `${label(binds.interact)} · Escape`
          : near
            ? `${label(binds.interact)} · Repair (${Math.floor(near.progress)}%)`
            : "Find generators";
  }
  $("skill-check").hidden = !state.check;
  $("skill-key").textContent = label(binds.interact);
  $("touch-interact").textContent = state.check
    ? "CHECK"
    : label(binds.interact);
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
for (const dialog of [$("settings"), $("scores"), $("disguise-dialog")]) {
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
        up: "Up / Tag jump",
        down: "Down / Tag drop",
        left: "Move left",
        right: "Move right",
        power: "Attack",
        ultimate: "Ultimate",
        interact: "Interact / Skill check",
        sprint: "Sprint",
        ability: "Creature ability",
        spectate: "Next teammate",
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
  if (!playing && !$("settings").open) return;
  if (state.check && !modalOpen() && /^Digit[1-4]$/.test(e.code)) {
    e.preventDefault();
    if (!e.repeat) submitTask(Number(e.code.slice(-1)) - 1);
    return;
  }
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
  if (mode === "tag" && !e.repeat) {
    if (
      e.code === binds.up ||
      (e.code === "ArrowUp" && !Object.values(binds).includes("ArrowUp"))
    )
      jumpQueued = true;
    if (
      e.code === binds.down ||
      (e.code === "ArrowDown" && !Object.values(binds).includes("ArrowDown"))
    )
      dropQueued = true;
  }
  if (e.code === binds.power && !e.repeat) usePower();
  if (e.code === binds.ultimate && !e.repeat) useUltimate();
  if (e.code === binds.interact && !e.repeat) interact();
  if (e.code === binds.ability && !e.repeat)
    send({ type: "ability", ax: aim.x, ay: aim.y });
  if (e.code === binds.spectate && !e.repeat && local?.dead)
    send({ type: "spectate" });
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", clearInput);
document.addEventListener("visibilitychange", () => {
  clearInput();
  accumulator = 0;
  previousFrame = performance.now();
});
let joystickPointer = null,
  aimPointerActive = false,
  aimPointerId = null,
  lastAimFire = 0;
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
addEventListener("menu-action", ({ detail: m }) => {
  if (m.type === "settings") {
    openSettings();
    return;
  }
  if (m.type === "join") {
    playing = true;
    mode = m.mode;
    clearInput();
    send({
      ...m,
      name: prefs.name,
      color: prefs.color,
      cosmetic: prefs.cosmetic,
    });
    return;
  }
  if (m.type === "leave") {
    playing = false;
    connected = false;
    local = null;
    players = [];
    roster = [];
    state = {};
    clearInput();
    $("skill-check").hidden = true;
    send(m);
    return;
  }
  send(m);
});
addEventListener("pointermove", (e) => {
  if (prefs.mobile || !local || modalOpen()) return;
  cursor = { x: e.clientX, y: e.clientY };
  const x = (e.clientX - screenW / 2) / zoom + camera.x - local.x,
    y = (e.clientY - screenH / 2) / zoom + camera.y - local.y,
    d = Math.hypot(x, y);
  if (d > 2) {
    aim = { x: x / d, y: y / d };
    mouseAim = true;
  }
});
canvas.addEventListener("pointerdown", (e) => {
  if (e.button === 0) {
    cursor = { x: e.clientX, y: e.clientY };
    fireHeld = true;
    usePower();
  }
});
$("ultimate-button").onclick = useUltimate;
$("touch-ultimate").onpointerdown = (e) => {
  e.preventDefault();
  useUltimate();
};
$("touch-interact").onpointerdown = (e) => {
  e.preventDefault();
  interact();
};
$("touch-ability").onpointerdown = (e) => {
  e.preventDefault();
  send({ type: "ability", ax: aim.x, ay: aim.y });
};
$("touch-sprint").onpointerdown = (e) => {
  e.preventDefault();
  touchSprint = !touchSprint;
  $("touch-sprint").style.borderColor = touchSprint ? "#b4ee85" : "";
};
renderLooks();
renderKeys();
applyPrefs();
connect();
requestAnimationFrame(frame);
function drawObjects(t) {
  for (const body of state.bodies || []) {
    ctx.save();
    ctx.globalAlpha = 0.65;
    fillRound(ctx, body.x - 20, body.y - 8, 40, 16, 7, body.color);
    ctx.strokeStyle = "#13222b";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(body.x - 6, body.y - 4);
    ctx.lineTo(body.x + 6, body.y + 4);
    ctx.moveTo(body.x + 6, body.y - 4);
    ctx.lineTo(body.x - 6, body.y + 4);
    ctx.stroke();
    ctx.restore();
  }

  for (const trap of state.traps || []) {
    const owner = players.find((p) => p.id === trap.owner),
      color = owner?.color || "#c7d6ce";
    ctx.strokeStyle = color;
    ctx.fillStyle = "#25323e";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(trap.x, trap.y, 17, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(trap.x + i * 9 - 4, trap.y - 2);
      ctx.lineTo(trap.x + i * 9, trap.y - 12);
      ctx.lineTo(trap.x + i * 9 + 4, trap.y - 2);
      ctx.stroke();
    }
    ctx.fillStyle = "#ffad72";
    ctx.fillRect(trap.x - 3, trap.y - 3, 6, 3);
  }
  for (const p of players)
    if (p.anchor) {
      ctx.strokeStyle = "#ffd276aa";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.anchor.x, p.anchor.y, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(p.anchor.x, p.anchor.y);
      ctx.lineTo(
        p.anchor.x + Math.cos(t * 3) * 18,
        p.anchor.y + Math.sin(t * 3) * 18,
      );
      ctx.stroke();
    }

  for (const item of state.pickups || []) {
    if (item.respawn > 0) continue;
    const info = POWERS[item.type],
      y = item.y + Math.sin(t * 2 + item.x) * 4;
    ctx.fillStyle = info.color + "22";
    ctx.strokeStyle = info.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(item.x, y, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = info.color;
    ctx.font = "bold 23px system-ui";
    ctx.textAlign = "center";
    ctx.fillText(info.icon, item.x, y + 7);
  }

  for (const g of state.generators || []) {
    const done = g.progress >= 100,
      color = done ? "#b4ee85" : "#ffd16d";
    fillRound(ctx, g.x - 25, g.y - 23, 50, 46, 7, "#42534f");
    fillRound(ctx, g.x - 20, g.y - 18, 40, 30, 4, "#13252b");
    ctx.fillStyle = color;
    ctx.fillRect(g.x - 13, g.y - 11, (26 * g.progress) / 100, 8);
    ctx.strokeStyle = color + "77";
    ctx.lineWidth = 1;
    ctx.strokeRect(g.x - 13, g.y - 11, 26, 8);
    ctx.fillStyle = done ? "#b4ee85" : "#ffd16d";
    ctx.beginPath();
    ctx.arc(g.x + 17, g.y + 16, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = "bold 10px ui-monospace,monospace";
    ctx.textAlign = "center";
    ctx.fillText(done ? "ONLINE" : Math.floor(g.progress) + "%", g.x, g.y + 39);
  }
  if (state.exit) {
    const e = state.exit;
    ctx.strokeStyle = "#b4ee85";
    ctx.lineWidth = 3;
    rounded(ctx, e.x - 50, e.y - 38, 100, 76, 8);
    ctx.stroke();
    ctx.fillStyle = "#b4ee8522";
    ctx.fill();
    ctx.fillStyle = "#b4ee85";
    ctx.font = "bold 15px system-ui";
    ctx.textAlign = "center";
    ctx.fillText("EXIT", e.x, e.y + 5);
  }
  for (const f of state.fields || []) {
    ctx.fillStyle = "#79c9ff14";
    ctx.strokeStyle = "#79c9ff99";
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const d of state.decoys || []) {
    ctx.globalAlpha = 0.5;
    avatar(d, d.x, d.y, t);
    ctx.globalAlpha = 1;
  }
  for (const b of state.projectiles || []) {
    ctx.strokeStyle = "#79c9ff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(b.x - b.vx * 0.025, b.y - b.vy * 0.025);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.fillStyle = "#e3f4ff";
    ctx.beginPath();
    ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const tether of state.tethers || []) {
    const a = players.find((p) => p.id === tether.from),
      b = players.find((p) => p.id === tether.to);
    if (!a || !b) continue;
    ctx.strokeStyle = "#92ddff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    for (let i = 1; i < 9; i++) {
      const f = i / 9;
      ctx.lineTo(
        a.x + (b.x - a.x) * f + Math.sin(t * 36 + i * 7) * 5,
        a.y + (b.y - a.y) * f + Math.cos(t * 32 + i * 3) * 5,
      );
    }
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  if (state.alert && local?.monster) {
    ctx.strokeStyle = "#ff655f";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(
      state.alert.x,
      state.alert.y,
      45 + Math.sin(t * 8) * 8,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
  }
}
const darkness = document.createElement("canvas"),
  dark = darkness.getContext("2d");
function drawDarkness(focus) {
  if (
    darkness.width !== Math.round(screenW) ||
    darkness.height !== Math.round(screenH)
  ) {
    darkness.width = Math.round(screenW);
    darkness.height = Math.round(screenH);
  }
  dark.globalCompositeOperation = "source-over";
  dark.fillStyle = "#050b10";
  dark.fillRect(0, 0, screenW, screenH);
  if (focus) {
    const x = (focus.x - camera.x) * zoom + screenW / 2,
      y = (focus.y - camera.y) * zoom + screenH / 2,
      r = (state.vision || 300) * zoom;
    const gradient = dark.createRadialGradient(x, y, r * 0.45, x, y, r);
    gradient.addColorStop(0, "#000");
    gradient.addColorStop(0.65, "#000e");
    gradient.addColorStop(1, "#0000");
    dark.globalCompositeOperation = "destination-out";
    dark.fillStyle = gradient;
    dark.fillRect(x - r, y - r, r * 2, r * 2);
  }
  dark.globalCompositeOperation = "source-over";
  ctx.drawImage(darkness, 0, 0);
  if (focus) {
    let targets = [];
    if (local?.monster && state.alert)
      targets.push({ ...state.alert, label: "REPAIR", color: "#ff8177" });
    if (local?.monster && state.hunt)
      targets.push(
        ...players
          .filter((p) => !p.monster && !p.dead)
          .map((p) => ({ ...p, label: p.name, color: "#ff83b5" })),
      );
    if (!local?.monster && !local?.dead) {
      const target =
        state.exit ||
        [...(state.generators || [])]
          .filter((g) => g.progress < 100)
          .sort(
            (a, b) =>
              Math.hypot(a.x - focus.x, a.y - focus.y) -
              Math.hypot(b.x - focus.x, b.y - focus.y),
          )[0];
      if (target)
        targets.push({
          ...target,
          label: state.exit ? "EXIT" : "GEN " + (target.id + 1),
          color: state.exit ? "#b4ee85" : "#ffd16d",
        });
    }
    for (const target of targets) {
      const dx = target.x - focus.x,
        dy = target.y - focus.y,
        d = Math.hypot(dx, dy);
      if (d < 100) continue;
      const radius = Math.min(d, (state.vision || 300) * 0.78) * zoom,
        x = (focus.x - camera.x) * zoom + screenW / 2 + (dx / d) * radius,
        y = (focus.y - camera.y) * zoom + screenH / 2 + (dy / d) * radius;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(dy, dx));
      ctx.fillStyle = target.color;
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(-5, -5);
      ctx.lineTo(-5, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = target.color;
      ctx.font = "600 8px system-ui";
      ctx.textAlign = "center";
      ctx.fillText(target.label, x, y + 16);
    }
  }
}
function drawTaggerArrow() {
  if (!local) return;
  const p = players.find((p) => p.tagged && p.id !== id);
  if (!p) return;
  const dx = (p.x - camera.x) * zoom,
    dy = (p.y - camera.y) * zoom,
    maxX = screenW / 2 - 60,
    maxY = screenH / 2 - 105;
  if (Math.abs(dx) < maxX && Math.abs(dy) < maxY) return;
  const f = Math.min(
      maxX / Math.max(1, Math.abs(dx)),
      maxY / Math.max(1, Math.abs(dy)),
    ),
    x = screenW / 2 + dx * f,
    y = screenH / 2 + dy * f;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(dy, dx));
  ctx.fillStyle = "#ff766e";
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(-8, -9);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-8, 9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.font = "bold 9px system-ui";
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffaaa0";
  ctx.fillText("TAGGER", x, y + 23);
}
function drawSkill(now) {
  const c = state.check;
  if (!c) return;
  const nowServer = serverTime + (now - receivedAt) / 1000 + latency / 1000,
    elapsed = nowServer - c.start,
    working = elapsed < 0,
    symbols = ["●", "▲", "◆", "■"],
    titles = {
      timing: "PRESSURE TIMING",
      sequence: "CIRCUIT SEQUENCE",
      memory: "MEMORY MATRIX",
      match: "SYMBOL MATCH",
    };
  $("skill-check").querySelector("strong").textContent = working
    ? "REPAIRING"
    : titles[c.kind];
  $("skill-key").textContent =
    c.kind === "timing" ? label(binds.interact) : "1–4";
  const track = document.querySelector(".skill-track");
  track.hidden = !working && c.kind !== "timing";
  $("task-buttons").hidden =
    working || c.kind === "timing" || (c.kind === "memory" && elapsed < 1.8);
  $("task-instructions").textContent = working
    ? `Keep close · ${Math.ceil(-elapsed)}s`
    : c.kind === "timing"
      ? "Hit the highlighted window"
      : c.kind === "sequence"
        ? "Repeat the circuit sequence"
        : c.kind === "memory"
          ? elapsed < 1.8
            ? "Remember the pattern"
            : "Repeat the hidden pattern"
          : "Match the displayed symbol";
  $("task-pattern").replaceChildren();
  if (!working && c.kind !== "timing") {
    const pattern =
      c.kind === "sequence"
        ? c.pattern
        : c.kind === "memory" && elapsed < 1.8
          ? c.pattern
          : c.kind === "match"
            ? [c.symbol]
            : [];
    for (let i = 0; i < (pattern || []).length; i++) {
      const span = document.createElement("span");
      span.textContent = symbols[pattern[i]];
      span.className =
        c.kind === "sequence" && i < c.step
          ? "done"
          : c.kind === "sequence" && i === c.step
            ? "current"
            : "";
      $("task-pattern").append(span);
    }
    if (c.kind === "memory" && elapsed >= 1.8)
      $("task-pattern").textContent = `${c.step} / ${c.length}`;
  }
  const fraction = working
    ? 1 + elapsed / (c.work || 4)
    : Math.max(0, Math.min(1, elapsed / c.duration));
  $("skill-zone").style.left = working
    ? "0%"
    : (c.target - c.width / 2) * 100 + "%";
  $("skill-zone").style.width = working ? "100%" : c.width * 100 + "%";
  $("skill-cursor").style.left = Math.max(0, Math.min(1, fraction)) * 100 + "%";
  $("task-hint").textContent = working
    ? "Moving away cancels this task."
    : c.kind === "timing"
      ? `Press ${label(binds.interact)} in the zone · ${Math.max(0, c.duration - elapsed).toFixed(1)}s`
      : `${c.step}/${c.length} complete · ${Math.max(0, Math.ceil(c.duration - elapsed))}s · Keys 1–4 or tap`;
  for (const button of document.querySelectorAll("[data-choice]"))
    button.disabled =
      (pendingTaskChoice === c.id + ":" + c.step &&
        performance.now() - lastTaskSentAt < 400) ||
      performance.now() - lastTaskSentAt < 160;
}

const aimPad = $("aim-joystick"),
  aimKnob = $("aim-stick");
function updateAimPad(e) {
  const r = aimPad.getBoundingClientRect(),
    dx = e.clientX - r.left - r.width / 2,
    dy = e.clientY - r.top - r.height / 2,
    d = Math.hypot(dx, dy),
    radius = r.width / 2 - 18;
  if (d > 5) {
    aim = { x: dx / d, y: dy / d };
    mouseAim = true;
  }
  const scale = d > radius ? radius / d : 1;
  aimKnob.style.transform = `translate(${dx * scale}px,${dy * scale}px)`;
}
aimPad.onpointerdown = (e) => {
  e.preventDefault();
  aimPointerActive = true;
  aimPointerId = e.pointerId;
  aimPad.setPointerCapture(e.pointerId);
  updateAimPad(e);
  usePower();
};
aimPad.onpointermove = (e) => {
  if (aimPointerId === e.pointerId) updateAimPad(e);
};
const releaseAim = () => {
  aimPointerActive = false;
  aimPointerId = null;
  aimKnob.style.transform = "";
};
aimPad.onpointerup = releaseAim;
aimPad.onpointercancel = releaseAim;

addEventListener("pointerup", (e) => {
  if (e.button === 0) fireHeld = false;
});

for (const [id, action] of [
  ["touch-jump", "up"],
  ["touch-drop", "down"],
]) {
  const button = $(id);
  button.onpointerdown = (e) => {
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    keys.add(binds[action]);
    if (action === "up") jumpQueued = true;
    else dropQueued = true;
  };
  button.onpointerup = () => keys.delete(binds[action]);
  button.onpointercancel = () => keys.delete(binds[action]);
}

for (const button of document.querySelectorAll("[data-choice]"))
  button.onclick = () => submitTask(Number(button.dataset.choice));
$("sabotage-lights").onclick = () =>
  send({ type: "sabotage", kind: "blackout" });
$("sabotage-generators").onclick = () =>
  send({ type: "sabotage", kind: "jam" });
let disguiseColor = COLORS[0];
$("disguise-open").onclick = () => {
  clearInput();
  $("disguise-name").value = local?.name || "Runner";
  disguiseColor = local?.color || COLORS[0];
  $("disguise-dialog").showModal();
  renderDisguiseColors();
};
function renderDisguiseColors() {
  $("disguise-colors").replaceChildren(
    ...COLORS.map((color) => {
      const b = document.createElement("button");
      b.className =
        "color-option" + (color === disguiseColor ? " selected" : "");
      b.style.setProperty("--swatch", color);
      b.setAttribute("aria-label", "Disguise color " + color);
      b.onclick = () => {
        disguiseColor = color;
        renderDisguiseColors();
      };
      return b;
    }),
  );
}
$("disguise-apply").onclick = () => {
  send({
    type: "disguise",
    name: $("disguise-name").value,
    color: disguiseColor,
  });
  $("disguise-dialog").close();
};
