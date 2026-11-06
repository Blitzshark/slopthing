import { Puppet, BONES, blade } from "./duel-physics.js";
import {
  W,
  H,
  MAPS,
  WEAPONS,
  COLORS,
  DEFAULT_BINDS,
  clamp,
} from "./duel-shared.js";
const $ = (id) => document.getElementById(id),
  canvas = $("game"),
  ctx = canvas.getContext("2d");
let saved = {};
try {
  saved = JSON.parse(localStorage.getItem("stickshift") || "{}");
} catch {}
let color = COLORS.includes(saved.color) ? saved.color : COLORS[0],
  binds = { ...DEFAULT_BINDS };
for (const k of Object.keys(binds))
  if (typeof saved.binds?.[k] === "string") binds[k] = saved.binds[k];
$("name").value = saved.name || "Player";
$("sound").checked = saved.sound !== false;
if (
  saved.loadout &&
  ["random", ...Object.keys(WEAPONS)].includes(saved.loadout)
)
  $("loadout").value = saved.loadout;
if (saved.aimMode === "mouse") $("aim-mode").value = "mouse";
let ws,
  me = null,
  state = null,
  inGame = false,
  scale = 1,
  ox = 0,
  oy = 0,
  mouse = { x: 1000, y: 450 },
  particles = [],
  ragdolls = [],
  floats = [],
  lastEvent = 0,
  previous = performance.now(),
  packetAt = 0,
  ping = 0,
  waiting = null,
  audio;
const held = new Set(),
  touch = new Set(),
  drawPlayers = new Map();
let screens = { w: innerWidth, h: innerHeight };
function save() {
  try {
    localStorage.setItem(
      "stickshift",
      JSON.stringify({
        name: $("name").value,
        color,
        binds,
        sound: $("sound").checked,
        loadout: $("loadout").value,
        aimMode: $("aim-mode").value,
      }),
    );
  } catch {}
}
function send(m) {
  if (ws?.readyState === 1) ws.send(JSON.stringify(m));
}
function connect() {
  ws = new WebSocket(
    `${location.protocol === "https:" ? "wss:" : "ws:"}//${location.host}`,
  );
  ws.onopen = () => {
    $("status").textContent = "Online · bots fill empty seats";
    $("play").disabled = false;
  };
  ws.onclose = () => {
    held.clear();
    touch.clear();
    if (inGame) {
      inGame = false;
      $("menu").hidden = false;
      $("hud").hidden = true;
      $("touch").hidden = true;
    }
    $("status").textContent = "Connection lost. Reconnecting…";
    setTimeout(connect, 1600);
  };
  ws.onerror = () => {};
  ws.onmessage = (e) => {
    let m;
    try {
      m = JSON.parse(e.data);
    } catch {
      return;
    }
    if (m.type === "welcome") {
      me = m.id;
      lastEvent = 0;
      state = null;
      particles = [];
      ragdolls = [];
      drawPlayers.clear();
      inGame = true;
      $("menu").hidden = true;
      $("hud").hidden = false;
      $("settings").hidden = true;
      $("room").textContent = m.name + " · " + m.code;
      $("touch").hidden = !matchMedia("(pointer: coarse)").matches;
      save();
      initAudio();
    }
    if (m.type === "state") {
      state = m;
      packetAt = performance.now();
      for (const ev of m.events) {
        if (ev.id > lastEvent && lastEvent !== 0) effect(ev);
      }
      lastEvent = m.events.at(-1)?.id || lastEvent;
      updateHud();
    }
    if (m.type === "error") $("status").textContent = m.message;
    if (m.type === "pong") {
      ping = Math.round(Date.now() - m.at);
      $("network").textContent = ping + " MS";
    }
    if (m.type === "rooms") {
      const list = $("rooms");
      list.replaceChildren();
      for (const r of m.rooms) {
        const b = document.createElement("button");
        b.textContent = `${r.name} · ${r.players}/${r.capacity} PLAYERS →`;
        b.onclick = () => join(r.code);
        list.append(b);
      }
    }
  };
}
function initAudio() {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    audio.resume();
  } catch {}
}
function beep(freq, duration = 0.08, type = "sine", volume = 0.035) {
  if (!$("sound").checked || !audio) return;
  const o = audio.createOscillator(),
    g = audio.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, audio.currentTime);
  o.frequency.exponentialRampToValueAtTime(
    Math.max(35, freq * 0.35),
    audio.currentTime + duration,
  );
  g.gain.setValueAtTime(volume, audio.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
  o.connect(g).connect(audio.destination);
  o.start();
  o.stop(audio.currentTime + duration);
}
const identity = () => ({
  name: $("name").value.trim() || "Player",
  color,
  weapon: $("loadout").value,
  classic: $("aim-mode").value === "classic",
});
function join(code) {
  initAudio();
  send({ type: "join", code, ...identity() });
}
connect();
$("play").onclick = () => join("PUBLIC");
$("join").onclick = () => join($("code").value.trim());
$("code").onkeydown = (e) => {
  if (e.key === "Enter") join($("code").value.trim());
};
$("create").onclick = () => {
  initAudio();
  send({
    type: "create",
    ...identity(),
    roomName: $("room-name").value,
    private: $("visibility").value === "private",
    slots: Number($("slots").value),
  });
};
$("browse").onclick = () => send({ type: "list" });
$("exit").onclick = (e) => {
  e.preventDefault();
  send({ type: "leave" });
  inGame = false;
  held.clear();
  touch.clear();
  state = null;
  $("menu").hidden = false;
  $("hud").hidden = true;
  $("touch").hidden = true;
};
for (const c of COLORS) {
  const b = document.createElement("button");
  b.style.background = c;
  b.setAttribute("aria-label", c);
  b.classList.toggle("selected", c === color);
  b.onclick = () => {
    color = c;
    for (const n of $("colors").children)
      n.classList.toggle("selected", n === b);
    save();
  };
  $("colors").append(b);
}
const labels = {
  left: "Move left",
  right: "Move right",
  jump: "Jump / double jump",
  drop: "Drop through platform",
  attack: "Weapon skill",
  guard: "Block",
  dash: "Dash",
  swap: "Pick up weapon",
};
function renderBindings() {
  const box = $("bindings");
  box.replaceChildren();
  for (const action of Object.keys(DEFAULT_BINDS)) {
    const row = document.createElement("div");
    row.className = "binding";
    const label = document.createElement("span");
    label.textContent = labels[action];
    const b = document.createElement("button");
    b.textContent = binds[action]
      .replace("Key", "")
      .replace("Mouse0", "Left click")
      .replace("Mouse2", "Right click");
    b.onclick = () => {
      waiting = action;
      b.textContent = "PRESS A KEY…";
    };
    row.append(label, b);
    box.append(row);
  }
}
function settings() {
  held.clear();
  touch.clear();
  $("settings").hidden = false;
  renderBindings();
}
$("settings-open").onclick = settings;
$("ingame-settings").onclick = settings;
$("settings-close").onclick = () => {
  waiting = null;
  $("settings").hidden = true;
  save();
};
$("reset").onclick = () => {
  binds = { ...DEFAULT_BINDS };
  renderBindings();
  save();
};
$("sound").onchange = save;
function rebind(code) {
  if (!waiting) return false;
  const prior = binds[waiting],
    other = Object.keys(binds).find((k) => k !== waiting && binds[k] === code);
  if (other) binds[other] = prior;
  binds[waiting] = code;
  waiting = null;
  renderBindings();
  save();
  return true;
}
window.addEventListener("keydown", (e) => {
  if (e.code === "Escape") {
    if (!$("settings").hidden) {
      $("settings").hidden = true;
      waiting = null;
    } else if (inGame) settings();
    return;
  }
  if (!$("settings").hidden && waiting) {
    e.preventDefault();
    rebind(e.code);
    return;
  }
  if (!inGame || !$("settings").hidden || e.target.matches("input,select"))
    return;
  if (
    Object.values(binds).includes(e.code) ||
    ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)
  ) {
    e.preventDefault();
    held.add(e.code);
  }
});
window.addEventListener("keyup", (e) => held.delete(e.code));
window.addEventListener("blur", () => {
  held.clear();
  touch.clear();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    held.clear();
    touch.clear();
  }
});
window.addEventListener("contextmenu", (e) => {
  if (inGame || waiting) e.preventDefault();
});
window.addEventListener("pointermove", (e) => {
  mouse.x = (e.clientX - ox) / scale;
  mouse.y = (e.clientY - oy) / scale;
});
window.addEventListener("pointerdown", (e) => {
  if (waiting) {
    e.preventDefault();
    rebind("Mouse" + e.button);
    return;
  }
  if (inGame && $("settings").hidden && e.target === canvas) {
    held.add("Mouse" + e.button);
    initAudio();
  }
});
window.addEventListener("pointerup", (e) => held.delete("Mouse" + e.button));
for (const b of document.querySelectorAll("[data-action]")) {
  b.onpointerdown = (e) => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    touch.add(b.dataset.action);
  };
  b.onpointerup = b.onpointercancel = () => touch.delete(b.dataset.action);
}
setInterval(() => {
  if (!inGame || !state) return;
  const p = state.players.find((p) => p.id === me);
  if (!p) return;
  const input = {};
  for (const k of Object.keys(binds))
    input[k] = $("settings").hidden && (held.has(binds[k]) || touch.has(k));
  if ($("settings").hidden) {
    input.left ||= held.has("ArrowLeft");
    input.right ||= held.has("ArrowRight");
    input.jump ||= held.has("ArrowUp");
    input.drop ||= held.has("ArrowDown");
  }
  input.aim =
    $("aim-mode").value === "classic" || matchMedia("(pointer: coarse)").matches
      ? input.left
        ? Math.PI
        : input.right
          ? 0
          : p.face < 0
            ? Math.PI
            : 0
      : Math.atan2(mouse.y - p.y, mouse.x - p.x);
  send({ type: "input", input });
}, 1000 / 60);
setInterval(() => send({ type: "ping", at: Date.now() }), 2000);
function updateHud() {
  const box = $("scores");
  box.replaceChildren();
  for (const p of state.players) {
    const row = document.createElement("div");
    row.className = "score";
    row.style.setProperty("--c", p.color);
    const name = document.createElement("span");
    name.textContent = (p.id === me ? "YOU" : p.name) + (p.bot ? " · BOT" : "");
    const score = document.createElement("b");
    score.textContent = p.score;
    const health = document.createElement("div");
    health.className = "health";
    const bar = document.createElement("i");
    bar.style.width = Math.max(0, p.hp) + "%";
    health.append(bar);
    row.append(name, score, health);
    box.append(row);
  }
  const seconds = Math.max(0, Math.ceil(state.remaining));
  document.querySelector(".help").textContent = Object.keys(labels)
    .map(
      (k) =>
        labels[k].toUpperCase() +
        " " +
        binds[k]
          .replace("Key", "")
          .replace("Mouse0", "LMB")
          .replace("Mouse2", "RMB"),
    )
    .join(" · ");
  $("round").textContent =
    `${MAPS[state.mapIndex].name.toUpperCase()} · ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  const p = state.players.find((p) => p.id === me);
  $("weapon").textContent =
    p?.dead > 0
      ? "SPECTATING · NEXT ROUND SOON"
      : p
        ? WEAPONS[p.weapon].name.toUpperCase() +
          " / " +
          Math.round(p.energy) +
          " ENERGY"
        : "";
}
function effect(e) {
  if (e.type === "round") {
    ragdolls = [];
    drawPlayers.clear();
  }
  if (e.type === "hit") {
    burst(e.x, e.y, e.color, 16, 210);
    floats.push({ x: e.x, y: e.y - 45, text: String(e.damage), life: 0.7 });
    beep(130, 0.1, "triangle");
  }
  if (e.type === "ko") {
    burst(e.x, e.y, e.color, 35, 400);
    /*connected knockout skeleton*/
    ragdolls.push(new Puppet(e.x, e.y, e.color, e.vx || 0, (e.vy || 0) - 130));
    beep(85, 0.3, "sawtooth", 0.02);
  }
  if (e.type === "swing")
    beep(WEAPONS[e.weapon].projectile ? 490 : 230, 0.07, "triangle", 0.018);
  if (e.type === "block") {
    burst(e.x, e.y, "#b1f7ff", 15, 260);
    beep(850, 0.12, "square", 0.012);
  }
  if (e.type === "dash" || e.type === "jump") burst(e.x, e.y, e.color, 8, 100);
}
function burst(x, y, color, n, speed) {
  for (let i = 0; i < n; i++)
    particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * speed * 2,
      vy: (Math.random() - 0.5) * speed * 2,
      color,
      life: 0.3 + Math.random() * 0.4,
      max: 0.7,
    });
}
function line(x, y, x2, y2, color, width) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.stroke();
}
function weapon(kind, x, y, a, active = 0) {
  const w = WEAPONS[kind];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.shadowColor = w.color;
  ctx.shadowBlur = active ? 18 : 5;
  if (kind === "sword" || kind === "spear") {
    line(0, 0, w.reach - 12, 0, w.color, kind === "sword" ? 8 : 5);
    line(10, -10, 10, 10, "#687c93", 5);
    line(-12, 0, 8, 0, "#48546c", 8);
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.moveTo(w.reach, 0);
    ctx.lineTo(w.reach - 20, -7);
    ctx.lineTo(w.reach - 20, 7);
    ctx.fill();
  } else if (kind === "axe") {
    line(-10, 0, 72, 0, "#885735", 8);
    ctx.fillStyle = w.color;
    ctx.beginPath();
    ctx.moveTo(57, -33);
    ctx.quadraticCurveTo(110, -30, 94, 18);
    ctx.lineTo(61, 7);
    ctx.closePath();
    ctx.fill();
  } else if (kind === "flail") {
    line(-12, 0, 30, 0, "#885735", 8);
    line(30, 0, 92, 0, "#536678", 3);
    ctx.fillStyle = w.color;
    ctx.strokeStyle = "#243445";
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8,
        r = i % 2 ? 15 : 23;
      const x = 96 + Math.cos(a) * r,
        y = Math.sin(a) * r;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (kind === "hammer") {
    line(0, 0, 58, 0, "#a9b3c4", 7);
    ctx.fillStyle = w.color;
    ctx.fillRect(52, -24, 28, 48);
  } else if (kind === "bow") {
    ctx.strokeStyle = w.color;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, 28, -1.25, 1.25);
    ctx.stroke();
    line(9, -26, 9, 26, "#e7e8ff", 2);
    line(0, 0, 47, 0, w.color, 3);
  } else if (kind === "disc") {
    ctx.fillStyle = w.color;
    ctx.beginPath();
    ctx.arc(22, 0, 17, 0, 7);
    ctx.fill();
    ctx.fillStyle = "#152637";
    ctx.beginPath();
    ctx.arc(22, 0, 7, 0, 7);
    ctx.fill();
  } else {
    ctx.fillStyle = w.color;
    ctx.fillRect(-4, -9, 42, 18);
    ctx.fillStyle = "#263649";
    ctx.fillRect(8, 6, 12, 18);
    ctx.fillStyle = "#f5f8ff";
    ctx.fillRect(32, -5, 8, 10);
  }
  ctx.restore();
}
function drawPuppet(puppet, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const points = puppet.points;
  for (const width of [14, 9]) {
    const c = width === 14 ? "#243445" : puppet.color;
    for (const [a, b] of BONES) {
      if (a === 0) continue;
      line(points[a].x, points[a].y, points[b].x, points[b].y, c, width);
    }
  }
  const head = points[0];
  ctx.fillStyle = "#243445";
  ctx.beginPath();
  ctx.arc(head.x, head.y, 19, 0, 7);
  ctx.fill();
  ctx.fillStyle = puppet.color;
  ctx.beginPath();
  ctx.arc(head.x, head.y, 15, 0, 7);
  ctx.fill();
  ctx.restore();
}
function fighter(p, t, dt) {
  let d = drawPlayers.get(p.id);
  if (!d) {
    d = { x: p.x, y: p.y, puppet: new Puppet(p.x, p.y, p.color) };
    drawPlayers.set(p.id, d);
  }
  if (p.dead > 0) {
    d.wasDead = true;
    return;
  }
  const elapsed = Math.min(0.06, (performance.now() - packetAt) / 1000),
    tx = p.x + p.vx * elapsed,
    ty = p.y + p.vy * elapsed;
  if (d.wasDead || Math.hypot(d.x - tx, d.y - ty) > 180) {
    d.x = tx;
    d.y = ty;
    d.puppet = new Puppet(tx, ty, p.color);
    d.wasDead = false;
  }
  const f = 1 - Math.exp(-30 * dt);
  d.x += (tx - d.x) * f;
  d.y += (ty - d.y) * f;
  const x = d.x,
    y = d.y,
    angle = p.bodyAngle || 0,
    pose = { ...p, x, y },
    segment = blade(pose),
    swing = Math.max(0, 1 - (state.time - (p.attackAt ?? -9)) / 0.3);
  const walk = Math.sin(t * 11) * Math.min(1, Math.abs(p.vx) / 240),
    chest = { x: x + Math.sin(angle) * 23, y: y - Math.cos(angle) * 23 };
  const anchors = {
    0: { x: chest.x + Math.sin(angle) * 26, y: chest.y - Math.cos(angle) * 26 },
    1: chest,
    2: { x, y: y + 6 },
    6: segment.start,
  };
  if (p.ground) {
    anchors[8] = { x: x - 18 - walk * 14, y: y + 49 - Math.max(0, walk) * 12 };
    anchors[10] = {
      x: x + 18 + walk * 14,
      y: y + 49 - Math.max(0, -walk) * 12,
    };
  }
  d.puppet.color = p.color;
  d.puppet.step(dt, MAPS[state.mapIndex].platforms, anchors);
  drawPuppet(d.puppet, p.inv > 0 ? 0.6 + Math.sin(t * 24) * 0.2 : 1);
  weapon(
    p.weapon,
    segment.start.x,
    segment.start.y,
    p.armAngle ?? p.aim ?? 0,
    swing,
  );
  if (swing && !WEAPONS[p.weapon].projectile) {
    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.strokeStyle = WEAPONS[p.weapon].color;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(
      chest.x,
      chest.y,
      WEAPONS[p.weapon].reach + 30,
      (p.armAngle || 0) - 0.8,
      p.armAngle || 0,
    );
    ctx.stroke();
    ctx.restore();
  }
  if (p.guard) {
    ctx.strokeStyle = "#ffffffcc";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(
      x,
      y - 17,
      60,
      p.face > 0 ? -1.25 : Math.PI - 1.25,
      p.face > 0 ? 1.25 : Math.PI + 1.25,
    );
    ctx.stroke();
  }
  ctx.textAlign = "center";
  ctx.fillStyle = "#243445";
  ctx.font = "bold 15px Arial";
  ctx.fillText(p.id === me ? "YOU" : p.name, x, y - 92);
}
function render(now) {
  const dt = Math.min(0.04, (now - previous) / 1000);
  previous = now;
  const t = now / 1000;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  if (
    canvas.width !== Math.round(innerWidth * dpr) ||
    canvas.height !== Math.round(innerHeight * dpr)
  ) {
    canvas.width = Math.round(innerWidth * dpr);
    canvas.height = Math.round(innerHeight * dpr);
    screens = { w: innerWidth, h: innerHeight };
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#0b121d";
  ctx.fillRect(0, 0, screens.w, screens.h);
  scale = Math.min(screens.w / W, screens.h / H);
  ox = (screens.w - W * scale) / 2;
  oy = (screens.h - H * scale) / 2;
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);
  const map = MAPS[state?.mapIndex ?? 0];
  ctx.fillStyle = map.theme;
  ctx.fillRect(0, 0, W, H);
  // Layered, flat landscape: high contrast silhouettes rather than a shooter HUD.
  ctx.fillStyle = "#ffffff78";
  for (let i = 0; i < 5; i++) {
    const x = ((i * 330 + t * 9) % 1700) - 120,
      y = 100 + (i % 3) * 85;
    ctx.beginPath();
    ctx.ellipse(x, y, 85, 25, 0, 0, 7);
    ctx.ellipse(x + 55, y + 6, 65, 20, 0, 0, 7);
    ctx.fill();
  }
  for (let layer = 0; layer < 2; layer++) {
    ctx.fillStyle = layer ? "#4a737b20" : "#ffffff30";
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = -100; x < W + 150; x += 150)
      ctx.lineTo(x, 610 - layer * 160 + Math.sin(x * 0.007 + layer) * 75);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.textAlign = "center";
  ctx.font = "bold 22px Arial";
  ctx.fillStyle = "#24344550";
  ctx.fillText(map.name.toUpperCase(), W / 2, 170);
  for (const h of map.hazards) {
    ctx.fillStyle = "#ff6d5744";
    ctx.fillRect(...h);
    ctx.fillStyle = "#ff785d";
    for (let x = h[0]; x < h[0] + h[2]; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, h[1] + h[3]);
      ctx.lineTo(x + 12, h[1] + 8 + Math.sin(t * 5 + x) * 5);
      ctx.lineTo(x + 24, h[1] + h[3]);
      ctx.fill();
    }
  }
  for (const p of map.platforms) {
    ctx.fillStyle = "#243445";
    ctx.fillRect(p[0] - 3, p[1] - 3, p[2] + 6, p[3] + 6);
    ctx.fillStyle = map.accent;
    ctx.fillRect(...p);
    ctx.fillStyle = "#ffffff70";
    ctx.fillRect(p[0], p[1], p[2], 8);
    ctx.fillStyle = "#00000015";
    ctx.fillRect(p[0], p[1] + p[3] - 12, p[2], 12);
    if (p[3] > 60) {
      ctx.fillStyle = "#00000012";
      for (let x = p[0] + 20; x < p[0] + p[2]; x += 65)
        ctx.fillRect(x, p[1] + 35, 20, 8);
    }
  }
  if (state && inGame) {
    for (const item of state.pickups) {
      if (item.ready > state.time) continue;
      ctx.save();
      ctx.translate(item.x, item.y + Math.sin(t * 3 + item.id) * 5);
      ctx.globalAlpha = 0.13;
      ctx.fillStyle = WEAPONS[item.weapon].color;
      ctx.beginPath();
      ctx.arc(0, 0, 42, 0, 7);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.scale(0.55, 0.55);
      weapon(item.weapon, -20, 0, -0.35);
      ctx.restore();
      ctx.fillStyle = "#243445";
      ctx.textAlign = "center";
      ctx.font = "10px Arial";
      ctx.fillText(
        "E · " + WEAPONS[item.weapon].name.toUpperCase(),
        item.x,
        item.y + 37,
      );
    }
    for (const p of state.players) fighter(p, t, dt);
    for (const b of state.projectiles) {
      const c = WEAPONS[b.weapon].color;
      line(
        b.x - b.vx * 0.026,
        b.y - b.vy * 0.026,
        b.x,
        b.y,
        c,
        b.weapon === "bow" ? 3 : 6,
      );
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(b.x, b.y, 4, 0, 7);
      ctx.fill();
    }
    if (state.phase === "results") {
      ctx.fillStyle = "#091320dd";
      ctx.fillRect(0, 260, W, 280);
      ctx.textAlign = "center";
      ctx.fillStyle = "#b6fa72";
      ctx.font = "12px Arial";
      ctx.fillText(
        state.matchOver ? "MATCH COMPLETE" : "ROUND COMPLETE",
        W / 2,
        315,
      );
      ctx.fillStyle = "#fff";
      ctx.font = "900 55px Arial";
      ctx.fillText(
        state.winner === "Draw" ? "DRAW" : state.winner + " WINS",
        W / 2,
        395,
      );
      ctx.fillStyle = "#a9bccb";
      ctx.font = "15px Arial";
      ctx.fillText(
        "Next arena in " +
          Math.max(1, Math.ceil(state.resultTime)) +
          " · first to 5 round wins",
        W / 2,
        450,
      );
    }
  } else {
    const demo = [
      { x: 600, y: 665, color: COLORS[0], weapon: "sword", face: 1 },
      { x: 925, y: 665, color: COLORS[1], weapon: "hammer", face: -1 },
    ];
    for (const p of demo) {
      line(p.x, p.y - 50, p.x, p.y - 5, p.color, 12);
      line(p.x, p.y - 5, p.x - 18, p.y + 30, p.color, 10);
      line(p.x, p.y - 5, p.x + 18, p.y + 30, p.color, 10);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 70, 17, 0, 7);
      ctx.fill();
      line(p.x, p.y - 40, p.x + p.face * 38, p.y - 20, p.color, 9);
      weapon(p.weapon, p.x + p.face * 38, p.y - 20, p.face < 0 ? Math.PI : 0);
    }
  }
  for (const p of particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 440 * dt;
    ctx.globalAlpha = Math.max(0, p.life / 0.7);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, 4, 4);
  }
  ctx.globalAlpha = 1;
  particles = particles.filter((p) => p.life > 0);
  for (const r of ragdolls) {
    r.life -= dt;
    r.step(dt, map.platforms);
    drawPuppet(r, Math.min(1, r.life));
  }
  ragdolls = ragdolls.filter((r) => r.life > 0);
  for (const f of floats) {
    f.life -= dt;
    f.y -= 65 * dt;
    ctx.globalAlpha = Math.max(0, f.life / 0.7);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 23px Arial";
    ctx.textAlign = "center";
    ctx.fillText(f.text, f.x, f.y);
  }
  floats = floats.filter((f) => f.life > 0);
  ctx.globalAlpha = 1;
  requestAnimationFrame(render);
}
requestAnimationFrame(render);
