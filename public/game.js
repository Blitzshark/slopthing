import {
  CX,
  CY,
  BASE_RADIUS,
  MAPS,
  COLORS,
  DEFAULT_BINDS,
  MAX_PLAYERS,
  resolveCircles,
  simulateBodies,
  speedsterState,
  TICK,
  clamp,
} from "./ring-shared.js";
import { createArenaArt } from "./arena-art.js";
const $ = (id) => document.getElementById(id),
  canvas = $("game"),
  ctx = canvas.getContext("2d"),
  art = createArenaArt(ctx),
  mapctx = $("minimap").getContext("2d");
let saved = {};
try {
  saved = JSON.parse(localStorage.getItem("ringfall") || "{}");
} catch {}
let binds = Object.fromEntries(
    Object.entries(DEFAULT_BINDS).map(([id, code]) => [
      id,
      typeof saved.binds?.[id] === "string" ? saved.binds[id] : code,
    ]),
  ),
  color =
    COLORS.includes(saved.color) || /^#[0-9a-f]{6}$/i.test(saved.color || "")
      ? saved.color
      : COLORS[0],
  profile = {},
  ws,
  state = null,
  me = null,
  inGame = false,
  seq = 0,
  pending = [],
  offsets = new Map(),
  world = [],
  worldTime = 0,
  abilityLatch = false,
  contactPoses = new Map(),
  lastPacket = 0,
  held = new Set(),
  effects = [],
  feed = [],
  lastEvent = 0,
  waiting = null,
  spectate = null,
  toastUntil = 0,
  audio = null,
  previous = performance.now(),
  accumulator = 0,
  ping = 0,
  sceneSignature = "",
  rosterSignature = "",
  configSignature = "",
  resultSignature = "";
const camera = { x: CX, y: CY },
  touch = { x: 0, y: 0, pointer: null },
  arrow = {
    up: "ArrowUp",
    left: "ArrowLeft",
    down: "ArrowDown",
    right: "ArrowRight",
  };
const key = (code) =>
  (
    ({ ArrowUp: "↑", ArrowLeft: "←", ArrowDown: "↓", ArrowRight: "→" })[code] ||
    code
  )
    ?.replace("Key", "")
    .replace("Digit", "")
    .replace("Mouse0", "LMB")
    .replace("Mouse1", "MMB")
    .replace("Mouse2", "RMB")
    .toUpperCase() || "—";
const send = (m) => {
  if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m));
};
const serverTime = () =>
  state
    ? state.time + Math.min(0.12, (performance.now() - lastPacket) / 1000)
    : performance.now() / 1000;
function save() {
  localStorage.setItem(
    "ringfall",
    JSON.stringify({
      name: $("name").value,
      color,
      binds,
      sound: $("sound").checked,
      slots: +$("slots").value,
    }),
  );
}
function toast(text) {
  $("toast").textContent = text;
  toastUntil = performance.now() + 3500;
}
function sound(hz = 180, duration = 0.1) {
  if (!$("sound").checked) return;
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    audio.resume();
    const osc = audio.createOscillator(),
      gain = audio.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(hz, audio.currentTime);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(30, hz * 0.4),
      audio.currentTime + duration,
    );
    gain.gain.setValueAtTime(0.025, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      audio.currentTime + duration,
    );
    osc.connect(gain).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + duration);
  } catch {}
}
function paintColors() {
  const root = $("colors");
  root.replaceChildren();
  for (const hex of COLORS) {
    const b = document.createElement("button");
    b.style.background = hex;
    b.className = hex === color ? "selected" : "";
    b.title = hex;
    b.setAttribute("aria-label", "Circle color " + hex);
    b.onclick = () => chooseColor(hex);
    root.append(b);
  }
  $("custom-color").value = color;
  document.documentElement.style.setProperty("--color", color);
}
function chooseColor(hex) {
  color = hex;
  paintColors();
  save();
  if (inGame) send({ type: "color", color });
}
$("name").value = saved.name || "";
$("sound").checked = saved.sound !== false;
$("slots").value = clamp(saved.slots || MAX_PLAYERS, 2, MAX_PLAYERS);
$("slots-value").textContent = $("slots").value;
paintColors();
$("custom-color").oninput = (e) => chooseColor(e.target.value);
$("name").onchange = save;
$("sound").onchange = save;
$("slots").oninput = () => {
  $("slots-value").textContent = $("slots").value;
  save();
};
const identity = () => ({ name: $("name").value, color });
$("quick").onclick = () => {
  save();
  send({ type: "quick", ...identity() });
};
$("create").onclick = () => {
  save();
  send({
    type: "create",
    roomName: ($("name").value || "Arena") + "'s Room",
    slots: +$("slots").value,
    botFill: $("bots").checked,
    private: $("private").checked,
    ...identity(),
  });
};
$("join").onclick = () =>
  send({ type: "join", code: $("code").value.trim(), ...identity() });
$("code").addEventListener("keydown", (e) => {
  if (e.code === "Enter") $("join").click();
});
$("browse").onclick = () => {
  $("room-list").hidden = !$("room-list").hidden;
  if (!$("room-list").hidden) send({ type: "list" });
};
$("start").onclick = () => send({ type: "start" });
$("room-setup").onclick = () => send({ type: "lobby" });
$("apply-room").onclick = () =>
  send({
    type: "configure",
    slots: +$("lobby-slots").value,
    botFill: $("lobby-bots").checked,
  });
$("invite").onclick = async () => {
  try {
    await navigator.clipboard.writeText(state.code);
    toast("Invite code copied");
  } catch {
    toast("Invite code: " + state.code);
  }
};
function leave() {
  send({ type: "leave" });
  inGame = false;
  state = null;
  pending = [];
  world = [];
  offsets.clear();
  clearInput();
  contactPoses.clear();
  effects = [];
  feed = [];
  held.clear();
  sceneSignature = "";
  configSignature = "";
  spectate = null;
  for (const id of ["hud", "lobby", "results", "settings"]) $(id).hidden = true;
  $("menu").hidden = false;
  document.body.classList.remove("playing");
  fetchProfile();
}
for (const id of ["leave-lobby", "leave-game", "leave-results"])
  $(id).onclick = leave;
function settings() {
  clearInput();
  $("settings").hidden = !$("settings").hidden;
  waiting = null;
  renderBindings();
}
for (const id of ["menu-settings", "game-settings", "close-settings"])
  $(id).onclick = settings;
$("reset-binds").onclick = () => {
  binds = { ...DEFAULT_BINDS };
  renderBindings();
  save();
};
$("reload").onclick = () => {
  save();
  location.reload();
};
function renderBindings() {
  const root = $("bindings");
  root.replaceChildren();
  const names = {
    up: "Move up",
    left: "Move left",
    down: "Move down",
    right: "Move right",
    ability: "Speedster burst",
  };
  for (const [id, name] of Object.entries(names)) {
    const row = document.createElement("div");
    row.className = "binding";
    const label = document.createElement("span"),
      b = document.createElement("button");
    label.textContent = name;
    b.textContent = waiting === id ? "PRESS KEY" : key(binds[id]);
    b.onclick = () => {
      waiting = id;
      renderBindings();
    };
    row.append(label, b);
    root.append(row);
  }
  $("ability-key").textContent = key(binds.ability);
}
function bind(code) {
  const other = Object.keys(binds).find(
    (id) => id !== waiting && binds[id] === code,
  );
  if (other) binds[other] = binds[waiting];
  binds[waiting] = code;
  waiting = null;
  save();
  renderBindings();
}
window.addEventListener("keydown", (e) => {
  if (e.target.matches("input") && !waiting) return;
  if (e.code === "Escape") {
    e.preventDefault();
    if (waiting) {
      waiting = null;
      renderBindings();
    } else settings();
    return;
  }
  if (waiting) {
    e.preventDefault();
    bind(e.code);
    return;
  }
  if (!inGame || !$("settings").hidden) return;
  if (Object.values(binds).includes(e.code) || e.code.startsWith("Arrow")) {
    e.preventDefault();
    held.add(e.code);
    if (e.code === binds.ability && !e.repeat) abilityLatch = true;
  }
  if (!e.repeat && !state.players.find((p) => p.id === me)?.alive) {
    if (e.code === "ArrowRight") cycleSpectate(1);
    if (e.code === "ArrowLeft") cycleSpectate(-1);
  }
});
window.addEventListener("keyup", (e) => held.delete(e.code));
function clearInput() {
  abilityLatch = false;
  held.clear();
  touch.x = touch.y = 0;
  touch.pointer = null;
  $("joystick").querySelector("i").style.transform = "";
}
window.addEventListener("blur", clearInput);
document.addEventListener("visibilitychange", () => {
  clearInput();
  previous = performance.now();
  accumulator = 0;
});
window.addEventListener("contextmenu", (e) => {
  if (inGame || waiting) e.preventDefault();
});
window.addEventListener("pointerdown", (e) => {
  if (waiting) {
    e.preventDefault();
    bind("Mouse" + e.button);
    return;
  }
  if (!inGame || !$("settings").hidden) return;
  const code = "Mouse" + e.button;
  if (e.target === canvas && Object.values(binds).includes(code))
    held.add(code);
  if (e.target === canvas && code === binds.ability) abilityLatch = true;
  if (
    e.pointerType === "touch" &&
    e.target === canvas &&
    e.clientX < innerWidth * 0.5
  ) {
    touch.pointer = e.pointerId;
    touch.startX = e.clientX;
    touch.startY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  }
});
window.addEventListener("pointermove", (e) => {
  if (e.pointerId !== touch.pointer) return;
  const dx = e.clientX - touch.startX,
    dy = e.clientY - touch.startY,
    d = Math.hypot(dx, dy) || 1;
  touch.x = dx / Math.max(55, d);
  touch.y = dy / Math.max(55, d);
  $("joystick").querySelector("i").style.transform =
    `translate(${touch.x * 30}px,${touch.y * 30}px)`;
});
window.addEventListener("pointerup", (e) => {
  held.delete("Mouse" + e.button);
  if (e.pointerId === touch.pointer) clearInput();
});
$("ability-button").onpointerdown = (e) => {
  e.preventDefault();
  if (inGame && $("settings").hidden) abilityLatch = true;
};
function cycleSpectate(step) {
  const alive = state?.players.filter((p) => p.alive) || [];
  if (!alive.length) return;
  const i = alive.findIndex((p) => p.id === spectate);
  spectate = alive[(i + step + alive.length) % alive.length].id;
}
$("spectate-prev").onclick = () => cycleSpectate(-1);
$("spectate-next").onclick = () => cycleSpectate(1);
function input() {
  if (!inGame || !$("settings").hidden || document.hidden)
    return { x: 0, y: 0 };
  const pressed = (action) =>
    held.has(binds[action]) ||
    (arrow[action] &&
      !Object.values(binds).includes(arrow[action]) &&
      held.has(arrow[action]));
  let x = Number(pressed("right")) - Number(pressed("left")) + touch.x,
    y = Number(pressed("down")) - Number(pressed("up")) + touch.y;
  const d = Math.hypot(x, y);
  if (d > 1) {
    x /= d;
    y /= d;
  }
  return { x, y };
}
function flushInputs() {
  if (inGame && pending.length)
    send({ type: "input", commands: pending.slice(-12) });
}
setInterval(flushInputs, 1000 / 30);
setInterval(() => send({ type: "ping", at: performance.now() }), 4000);
async function fetchProfile() {
  try {
    profile = await fetch("/api/profile").then((r) => r.json());
    if (profile.username && !$("name").value)
      $("name").value = profile.username;
    $("profile-stats").textContent = profile.rounds
      ? `${profile.wins} WINS · ${profile.kos} KNOCKOUTS`
      : "";
  } catch {}
}
function connect() {
  ws = new WebSocket(
    `${location.protocol === "https:" ? "wss:" : "ws:"}//${location.host}`,
  );
  ws.onopen = () => {
    $("status").textContent = "Online";
  };
  ws.onclose = () => {
    if (inGame) leave();
    $("status").textContent = "Reconnecting…";
    setTimeout(connect, 1500);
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
      inGame = true;
      state = null;
      pending = [];
      seq = 0;
      offsets.clear();
      world = [];
      contactPoses.clear();
      lastEvent = 0;
      sceneSignature = rosterSignature = resultSignature = "";
      effects = [];
      feed = [];
      clearInput();
      $("name").value = m.username;
      save();
      $("menu").hidden = true;
      $("settings").hidden = true;
    }
    if (m.type === "state" && inGame) {
      const old = state;
      state = m;
      lastPacket = performance.now();
      const p = m.players.find((p) => p.id === me);
      if (!p) return;
      if (!old || m.round !== old.round || m.phase !== old.phase) {
        contactPoses.clear();
        effects = [];
        pending = [];
        offsets.clear();
        world = [];
      }
      pending = pending.filter((c) => c.s > p.ack);
      if (seq - p.ack > 160) {
        seq = p.ack;
        pending = [];
      }
      const before = new Map(
        world.map((q) => [
          q.id,
          {
            x: q.x + (offsets.get(q.id)?.x || 0),
            y: q.y + (offsets.get(q.id)?.y || 0),
          },
        ]),
      );
      world = m.players.map((q) => ({ ...q }));
      worldTime = m.time;
      if (m.phase === "playing")
        for (const cmd of pending) predictMovement(cmd, true);
      offsets.clear();
      if (old?.phase === m.phase && old?.round === m.round)
        for (const q of world) {
          const prev = before.get(q.id);
          if (prev && q.alive && Math.hypot(prev.x - q.x, prev.y - q.y) < 180)
            offsets.set(q.id, {
              x: clamp(prev.x - q.x, -60, 60),
              y: clamp(prev.y - q.y, -60, 60),
            });
        }
      for (let i = 0; i < world.length; i++)
        for (let j = i + 1; j < world.length; j++)
          if (Math.hypot(world[i].x - world[j].x, world[i].y - world[j].y) < 80)
            alignContactOffsets(world[i], world[j]);
      for (const event of m.events)
        if (lastEvent && event.id > lastEvent) effect(event);
      lastEvent = m.events.at(-1)?.id || lastEvent;
      if (m.phase === "results" && old?.phase !== "results") fetchProfile();
      updateUI();
    }
    if (m.type === "rooms") renderRooms(m.rooms);
    if (m.type === "profile") {
      profile = m;
      $("profile-stats").textContent = `${m.wins} WINS · ${m.kos} KNOCKOUTS`;
    }
    if (m.type === "error") toast(m.message);
    if (m.type === "pong") ping = Math.round(performance.now() - m.at);
  };
}
function renderRooms(rooms) {
  const root = $("room-list");
  root.replaceChildren();
  if (!rooms.length) {
    root.textContent = "No public rooms.";
    return;
  }
  for (const room of rooms) {
    const row = document.createElement("div");
    row.className = "room-entry";
    const copy = document.createElement("div"),
      name = document.createElement("strong"),
      info = document.createElement("small"),
      button = document.createElement("button");
    name.textContent = room.name;
    info.textContent = `${room.players}/${room.capacity} PLAYERS · ${room.map}`;
    copy.append(name, info);
    button.textContent = "JOIN";
    button.className = "small";
    button.disabled = room.players >= room.capacity;
    button.onclick = () =>
      send({ type: "join", code: room.code, ...identity() });
    row.append(copy, button);
    root.append(row);
  }
}
function updateUI() {
  if (!state) return;
  const p = state.players.find((p) => p.id === me);
  if (!p) return;
  const scene = state.code + state.phase;
  if (scene !== sceneSignature) {
    sceneSignature = scene;
    $("menu").hidden = true;
    $("lobby").hidden = state.phase !== "lobby";
    $("results").hidden = state.phase !== "results";
    $("hud").hidden = state.phase === "lobby" || state.phase === "results";
    document.body.classList.toggle("playing", state.phase !== "lobby");
  }
  if (state.phase === "lobby") {
    $("lobby-title").textContent = state.roomName;
    $("invite").textContent = state.code;
    $("lobby-info").textContent =
      `${state.players.filter((p) => !p.bot).length} players · ${state.players.filter((p) => p.bot).length} bots · ${state.capacity} slots`;
    const signature = state.players
      .map((p) => p.id + p.name + p.color)
      .join("|");
    if (signature !== rosterSignature) {
      rosterSignature = signature;
      const root = $("lobby-roster");
      root.replaceChildren();
      for (const q of state.players) {
        const row = document.createElement("div");
        row.className = "roster-person";
        const dot = document.createElement("i");
        dot.className = "orb-dot";
        dot.style.setProperty("--c", q.color);
        const label = document.createElement("span");
        label.textContent = q.id === me ? q.name + " · YOU" : q.name;
        const bot = document.createElement("small");
        bot.textContent = q.bot ? "BOT" : q.id === state.host ? "HOST" : "";
        label.append(bot);
        row.append(dot, label);
        root.append(row);
      }
    }
    $("host-options").hidden = state.host !== me;
    $("start").hidden = state.host !== me;
    $("waiting-host").hidden = state.host === me;
    $("start").disabled = state.players.length < 2;
    const roomConfig = `${state.code}:${state.capacity}:${state.botFill}`;
    if (configSignature !== roomConfig) {
      configSignature = roomConfig;
      $("lobby-slots").value = state.capacity;
      $("lobby-bots").checked = state.botFill;
    }
  }
  $("room-code").textContent = state.code;
  $("map-name").textContent = MAPS[state.map].name;
  $("alive").textContent = state.players.filter((p) => p.alive).length;
  $("round-number").textContent = `ROUND ${state.round} · ${ping} MS`;
  $("spectator").hidden = p.alive || state.phase !== "playing";
  if (!p.alive) {
    if (!state.players.some((q) => q.id === spectate && q.alive))
      spectate = state.players.find((q) => q.alive)?.id;
    $("spectating-name").textContent =
      state.players.find((q) => q.id === spectate)?.name || "Round ending";
  }
  if (state.phase === "results") {
    const signature = state.code + state.round + state.winner;
    if (signature !== resultSignature) {
      resultSignature = signature;
      const winner = state.results.find((p) => p.id === state.winner);
      $("winner-name").textContent = winner?.name || "Draw";
      $("result-kicker").textContent =
        winner?.id === me ? "ROUND WON" : "LAST CIRCLE STANDING";
      $("winner-orb").style.setProperty("--winner", winner?.color || "#8c9fa9");
      const root = $("result-list");
      root.replaceChildren();
      state.results.forEach((q, i) => {
        const row = document.createElement("div");
        row.className = "result-row";
        const rank = document.createElement("b"),
          name = document.createElement("span"),
          dot = document.createElement("i"),
          ko = document.createElement("b");
        rank.textContent = String(i + 1).padStart(2, "0");
        dot.className = "orb-dot";
        dot.style.setProperty("--c", q.color);
        name.append(dot, document.createTextNode(q.name));
        ko.textContent = q.kos + " KO";
        row.append(rank, name, ko);
        root.append(row);
      });
    }
    $("room-setup").hidden = state.host !== me;
  }
}
function effect(e) {
  if (e.type === "bump")
    effects.push({ ...e, born: performance.now(), life: 240 });
  if (e.type === "out") {
    effects.push({ ...e, born: performance.now(), life: 850 });
    feed.unshift({
      text: e.killer ? `${e.killer} → ${e.name}` : `${e.name} · OUT`,
      until: performance.now() + 4500,
    });
    feed = feed.slice(0, 4);
    sound(150, 0.14);
  }
  if (effects.length > 32) effects.splice(0, effects.length - 32);
}
function alignContactOffsets(a, b) {
  const A = offsets.get(a.id) || { x: 0, y: 0 },
    B = offsets.get(b.id) || { x: 0, y: 0 },
    avg = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
  offsets.set(a.id, { ...avg });
  offsets.set(b.id, { ...avg });
}
function predictMovement(command, replaying = false) {
  worldTime += TICK;
  const commands = new Map(
    world.map((q) => [
      q.id,
      q.id === me ? command : { x: q.moveX || 0, y: q.moveY || 0 },
    ]),
  );
  simulateBodies(
    world,
    commands,
    TICK,
    MAPS[state.map],
    worldTime,
    (_, a, b) => {
      alignContactOffsets(a, b);
      if (!replaying) {
        contactPoses.set(a.id, { x: a.x, y: a.y });
        contactPoses.set(b.id, { x: b.x, y: b.y });
      }
    },
  );
}
function predict() {
  if (!state || !me) return;
  const p = state.players.find((p) => p.id === me);
  if (!p) return;
  const command = { s: ++seq, ...input(), a: abilityLatch };
  abilityLatch = false;
  pending.push(command);
  if (pending.length > 180) pending.shift();
  if (state.phase === "playing") predictMovement(command);
  if (command.a) flushInputs();
}
function render(now) {
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  accumulator += dt;
  while (accumulator >= TICK) {
    predict();
    accumulator -= TICK;
  }
  const w = innerWidth,
    h = innerHeight,
    dpr = Math.min(devicePixelRatio || 1, 1.5);
  if (
    canvas.width !== Math.round(w * dpr) ||
    canvas.height !== Math.round(h * dpr)
  ) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#0b121d";
  ctx.fillRect(0, 0, w, h);
  const time = serverTime(),
    map = state?.map ?? 0,
    radius = state?.radius ?? BASE_RADIUS,
    p = state?.players.find((p) => p.id === me),
    zoom = clamp(Math.min(w / 1180, h / 780), 0.52, 1.22),
    scenePlaying = state && ["playing", "countdown"].includes(state.phase);
  for (const offset of offsets.values()) {
    offset.x *= Math.exp(-24 * dt);
    offset.y *= Math.exp(-24 * dt);
  }
  const framePlayers = world.map((q) => ({
    ...q,
    x: (contactPoses.get(q.id)?.x ?? q.x) + (offsets.get(q.id)?.x || 0),
    y: (contactPoses.get(q.id)?.y ?? q.y) + (offsets.get(q.id)?.y || 0),
  }));
  contactPoses.clear();
  // Resolve only visible penetration here; never apply a second visual bounce.
  for (let i = 0; i < framePlayers.length; i++)
    for (let j = i + 1; j < framePlayers.length; j++)
      if (framePlayers[i].alive && framePlayers[j].alive)
        resolveCircles(framePlayers[i], framePlayers[j], false, time);
  const local = framePlayers.find((q) => q.id === me),
    target = p?.alive
      ? local
      : framePlayers.find((q) => q.id === spectate) || p;
  const goal = target && scenePlaying ? target : { x: CX - 150, y: CY + 80 };
  camera.x += (goal.x - camera.x) * (1 - Math.exp(-8 * dt));
  camera.y += (goal.y - camera.y) * (1 - Math.exp(-8 * dt));
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-camera.x, -camera.y);
  const view = { x: camera.x, y: camera.y, w: w / zoom, h: h / zoom };
  ctx.fillStyle = "#030912";
  ctx.beginPath();
  ctx.arc(CX, CY, radius + 35, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(CX, CY, radius, 0, Math.PI * 2);
  ctx.clip();
  art.floor(map, time, 1, view);
  art.obstacles(map, time);
  ctx.restore();
  ctx.strokeStyle = "#f0d4aa";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(CX, CY, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "#e6bd7866";
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.arc(CX, CY, radius + 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "#b68b5b33";
  ctx.lineWidth = 1;
  ctx.setLineDash([18, 21]);
  ctx.beginPath();
  ctx.arc(CX, CY, radius - 70, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  const visible = (x, y, r = 100) =>
    Math.abs(x - camera.x) < view.w / 2 + r &&
    Math.abs(y - camera.y) < view.h / 2 + r;
  const drawn = [];
  for (const q of framePlayers)
    if (q.alive) {
      const draw = q;
      drawn.push(draw);
      if (!visible(draw.x, draw.y)) continue;
      art.player(draw, worldTime, q.id === me);
      ctx.font = "10px ui-sans-serif,system-ui";
      ctx.textAlign = "center";
      ctx.fillStyle = q.id === me ? "#efdab9" : q.bot ? "#a6bac4aa" : "#e2e8e9";
      ctx.fillText(q.id === me ? "YOU" : q.name, draw.x, draw.y - 43);
    }
  if (!state) {
    for (let i = 0; i < 7; i++) {
      const angle = i * 2.399 + now * 0.00002;
      art.player(
        {
          id: i,
          x: CX + Math.cos(angle) * (260 + i * 67),
          y: CY + Math.sin(angle) * (220 + i * 40),
          color: COLORS[i],
          mx: 0,
          my: 0,
          kx: 0,
          ky: 0,
          hx: Math.cos(angle),
          hy: Math.sin(angle),
        },
        time,
      );
    }
  }
  effects = effects.filter((e) => now - e.born < e.life);
  for (const e of effects) {
    const t = clamp((now - e.born) / e.life, 0, 1);
    if (!visible(e.x, e.y, 250)) continue;
    ctx.save();
    ctx.globalAlpha = 1 - t;
    if (e.type === "out") {
      art.player(
        { x: e.x, y: e.y, color: e.color, mx: 0, my: 0, kx: 0, ky: 0 },
        time,
        false,
        1 - t,
      );
      ctx.strokeStyle = e.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 29 + t * 65, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = "#e0d2b0";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 8 + t * 32, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
  if (state) {
    const self = world.find((q) => q.id === me),
      ability = speedsterState(self || {}, worldTime);
    $("ko-score").textContent = p?.kos || 0;
    $("ability-button").disabled =
      !p?.alive || state.phase !== "playing" || ability.cooldown > 0;
    $("ability-status").textContent =
      ability.phase === "boost"
        ? `BOOST · ${Math.ceil(ability.left)}s`
        : ability.phase === "recovery"
          ? `RECOVERY · ${Math.ceil(ability.left)}s`
          : "READY";
    $("ability-panel").dataset.phase = ability.phase;
    $("ability-fill").style.width =
      (ability.phase === "ready" ? 100 : (ability.left / 5) * 100) + "%";
    $("speed-value").textContent = Math.round(
      Math.hypot(self?.mx || 0, self?.my || 0),
    );
    const elapsed = Math.max(0, time - (state.started || time)),
      seconds = Math.max(0, Math.ceil(75 - elapsed));
    $("round-time").textContent =
      elapsed >= 75
        ? "OVERTIME"
        : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
    const count =
      state.phase === "countdown"
        ? Math.max(1, Math.ceil(state.phaseEnds - time))
        : state.phase === "playing" && elapsed < 0.5
          ? "GO"
          : null;
    $("countdown").hidden = count === null;
    $("countdown").textContent = count || "";
    if (state.phase === "results")
      $("next-round").textContent =
        `Next round in ${Math.max(0, Math.ceil(state.phaseEnds - time))}s`;
    feed = feed.filter((f) => f.until > now);
    const signature = feed.map((f) => f.text).join("|");
    if ($("feed").dataset.signature !== signature) {
      $("feed").dataset.signature = signature;
      $("feed").replaceChildren(
        ...feed.map((f) => {
          const row = document.createElement("div");
          row.textContent = f.text;
          return row;
        }),
      );
    }
    drawMinimap(drawn, radius);
  }
  if (now > toastUntil) $("toast").textContent = "";
  requestAnimationFrame(render);
}
function drawMinimap(players, radius) {
  const c = mapctx,
    size = 160,
    scale = 64 / BASE_RADIUS;
  c.clearRect(0, 0, size, size);
  c.fillStyle = "#0a1423ba";
  c.beginPath();
  c.arc(80, 80, 75, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = "#c7b99a99";
  c.lineWidth = 1.5;
  c.beginPath();
  c.arc(80, 80, radius * scale, 0, Math.PI * 2);
  c.stroke();
  for (const p of players) {
    c.fillStyle = p.id === me ? "#fff0c5" : p.color;
    c.beginPath();
    c.arc(
      80 + (p.x - CX) * scale,
      80 + (p.y - CY) * scale,
      p.id === me ? 3.5 : 2.3,
      0,
      Math.PI * 2,
    );
    c.fill();
  }
}
renderBindings();
fetchProfile().finally(connect);
requestAnimationFrame(render);
