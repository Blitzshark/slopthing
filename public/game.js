import {
  TICK,
  COLORS,
  COSMETICS,
  CREATURES,
  makeMap,
  simulate,
  lineClear,
} from "./shared.js";
import { FacilityView } from "./scene.js";
import "./menu.js";
const $ = (id) => document.getElementById(id);
let prefs;
try {
  prefs = JSON.parse(
    localStorage.getItem("lights-out-settings") ||
      localStorage.getItem("afterhours-settings") ||
      "{}",
  );
} catch {
  prefs = {};
}
prefs = {
  name: "Survivor",
  color: COLORS[0],
  cosmetic: "classic",
  mobile: matchMedia("(pointer:coarse)").matches,
  low: false,
  sound: false,
  sensitivity: 1,
  ...(prefs && typeof prefs === "object" ? prefs : {}),
};
if (!COLORS.includes(prefs.color)) prefs.color = COLORS[0];
if (!COSMETICS.includes(prefs.cosmetic)) prefs.cosmetic = "classic";
const defaults = {
  up: "KeyW",
  down: "KeyS",
  left: "KeyA",
  right: "KeyD",
  sprint: "ShiftLeft",
  crouch: "ControlLeft",
  interact: "KeyE",
  equipment: "Digit1",
  attack: "Space",
  throw: "KeyR",
  ability: "KeyQ",
  ultimate: "KeyF",
  reveal: "KeyG",
  flashlight: "KeyL",
  spectate: "KeyV",
};
let binds = { ...defaults };
const validKey = (k) =>
  typeof k === "string" &&
  /^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Space|Tab|ShiftLeft|ShiftRight|ControlLeft|ControlRight|AltLeft|AltRight)$/.test(
    k,
  );
if (prefs.firstPersonBinds && typeof prefs.firstPersonBinds === "object")
  for (const [action, code] of Object.entries(prefs.firstPersonBinds)) {
    if (!Object.hasOwn(defaults, action) || !validKey(code)) continue;
    const other = Object.keys(binds).find((k) => binds[k] === code);
    if (other) binds[other] = binds[action];
    binds[action] = code;
  }
const save = () => {
  prefs.firstPersonBinds = binds;
  try {
    localStorage.setItem("lights-out-settings", JSON.stringify(prefs));
  } catch {}
};
let view;
try {
  view = new FacilityView($("world"), prefs);
  view.build(makeMap(53));
} catch (error) {
  $("menu-message").textContent =
    "3D rendering could not start. Enable WebGL and reload.";
  throw error;
}
let ws,
  id,
  local = null,
  map = null,
  state = {},
  players = [],
  roster = [],
  playing = false,
  connected = false,
  seq = 0,
  pending = [],
  reconnect = 0,
  serverTime = 0,
  receivedAt = performance.now(),
  lastEvent = 0,
  eventsPrimed = false,
  lastFrame = performance.now(),
  accumulator = 0,
  lastHud = 0,
  lastPing = 0,
  latency = 0,
  yaw = 0,
  pitch = 0,
  flashlight = true,
  ads = false,
  announcementTimer,
  binding = null,
  pendingTaskChoice = null,
  lastTaskSentAt = -Infinity;
const keys = new Set(),
  stick = { x: 0, y: 0 },
  correction = { x: 0, y: 0 },
  remotes = new Map();
let touchSprint = false,
  touchCrouch = false;
const menuFocus = {
  id: "menu",
  x: 580,
  y: 850,
  ax: 0,
  ay: -1,
  crouched: false,
};
function label(code) {
  return code === "Space"
    ? "SPACE"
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
  touchSprint = touchCrouch = false;
  $("stick").style.transform = "";
}
function modalOpen() {
  return (
    !playing ||
    $("settings").open ||
    $("auth-dialog").open ||
    $("disguise-dialog").open
  );
}
function unlock() {
  if (document.pointerLockElement) document.exitPointerLock();
  clearInput();
}
function capture() {
  if (!playing || prefs.mobile || modalOpen() || state.check) return;
  try {
    const p = $("world").requestPointerLock();
    p?.catch?.(() => {});
  } catch {}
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
    2400,
  );
}
function aim() {
  return { ax: -Math.sin(yaw), ay: -Math.cos(yaw), pitch };
}
function connect() {
  $("connection").hidden = !playing;
  ws = new WebSocket(
    `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}`,
  );
  ws.onmessage = ({ data }) => {
    let m;
    try {
      m = JSON.parse(data);
    } catch {
      return;
    }
    if (m.type === "menu") {
      if (playing)
        send({
          type: "join",
          name: prefs.name,
          color: prefs.color,
          cosmetic: prefs.cosmetic,
        });
      else dispatchEvent(new CustomEvent("menu-state", { detail: m }));
      return;
    }
    if (m.type === "error") {
      announce(m.message);
      dispatchEvent(new CustomEvent("menu-state", { detail: m }));
      return;
    }
    if (m.type === "welcome") {
      id = m.id;
      map = m.map;
      state = {};
      local = null;
      seq = 0;
      pending = [];
      lastEvent = 0;
      eventsPrimed = false;
      remotes.clear();
      correction.x = correction.y = 0;
      connected = true;
      reconnect = 0;
      view.build(map);
      $("connection").hidden = true;
      announce("Round " + m.round);
    }
    if (m.type === "map") {
      map = m.map;
      pending = [];
      remotes.clear();
      correction.x = correction.y = 0;
      view.build(map);
      announce("Round " + m.round);
    }
    if (m.type === "pong") {
      latency = Math.round(performance.now() - m.at);
      return;
    }
    if (m.type === "state") {
      const oldCheck = state.check;
      state = m;
      players = m.players;
      roster = m.roster;
      serverTime = m.time;
      receivedAt = performance.now();
      const authoritative = players.find((p) => p.id === id);
      if (authoritative && map) {
        const before = local ? { x: local.x, y: local.y } : null;
        pending = pending.filter((p) => p.seq > authoritative.seq);
        local = { ...authoritative };
        for (const input of pending)
          if (state.phase === "playing") simulate(local, input, TICK, map);
        if (before) {
          const dx = before.x - local.x,
            dy = before.y - local.y;
          if (Math.hypot(dx, dy) < 100) {
            correction.x += dx;
            correction.y += dy;
          } else correction.x = correction.y = 0;
        }
      }
      for (const p of players) {
        if (p.id === id) continue;
        let h = remotes.get(p.id);
        if (!h) {
          h = [];
          remotes.set(p.id, h);
        }
        h.push({ ...p, time: m.time });
        if (h.length > 8) h.shift();
      }
      for (const pid of remotes.keys())
        if (!players.some((p) => p.id === pid)) remotes.delete(pid);
      if (m.check && !oldCheck) unlock();
      if (!m.check) pendingTaskChoice = null;
      for (const e of m.events)
        if (e.id > lastEvent) {
          lastEvent = e.id;
          if (eventsPrimed && m.time - e.time < 3) {
            view.event(e, performance.now() / 1000, id);
            event(e);
          }
        }
      eventsPrimed = true;
    }
  };
  ws.onclose = () => {
    connected = false;
    local = null;
    pending = [];
    clearInput();
    dispatchEvent(
      new CustomEvent("menu-state", { detail: { type: "disconnected" } }),
    );
    $("connection").hidden = !playing;
    setTimeout(connect, Math.min(10000, 1000 * 2 ** Math.min(reconnect++, 3)));
  };
  ws.onerror = () => ws.close();
}
let audio;
function tone(hz, duration = 0.12) {
  if (!prefs.sound) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") audio.resume();
    const o = audio.createOscillator(),
      g = audio.createGain();
    o.frequency.setValueAtTime(hz, audio.currentTime);
    o.frequency.exponentialRampToValueAtTime(
      hz * 0.6,
      audio.currentTime + duration,
    );
    g.gain.setValueAtTime(0.045, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
    o.connect(g).connect(audio.destination);
    o.start();
    o.stop(audio.currentTime + duration);
  } catch {}
}
function event(e) {
  if (e.type === "repair" && e.player === id) {
    announce(e.success ? "Task complete" : "Task failed");
    tone(e.success ? 600 : 160);
  }
  if (e.type === "sabotage")
    announce(e.kind === "jam" ? "Generators jammed" : "Lights sabotaged");
  if (e.type === "exit") announce("Generators online. Reach the exit.");
  if (e.type === "down" && e.player === id) {
    announce("You were caught");
    unlock();
  }
  if (e.type === "gunDrop") announce("Pistol dropped");
  if (e.type === "gunPickup" && e.player === id)
    announce("Pistol picked up · " + label(binds.equipment) + " to equip");
  if (e.type === "results") announce(e.result);
  if (e.type === "shot" || e.type === "throw")
    tone(e.type === "shot" ? 120 : 320, 0.1);
}
function input() {
  if (modalOpen() || document.hidden || state.check)
    return {
      x: 0,
      y: 0,
      sprint: false,
      crouch: false,
      light: flashlight,
      ...aim(),
    };
  const forward =
      (keys.has(binds.up) ? 1 : 0) - (keys.has(binds.down) ? 1 : 0) - stick.y,
    side =
      (keys.has(binds.right) ? 1 : 0) -
      (keys.has(binds.left) ? 1 : 0) +
      stick.x;
  let x = -Math.sin(yaw) * forward + Math.cos(yaw) * side,
    y = -Math.cos(yaw) * forward - Math.sin(yaw) * side,
    d = Math.hypot(x, y);
  if (d > 1) {
    x /= d;
    y /= d;
  }
  return {
    x,
    y,
    sprint: keys.has(binds.sprint) || touchSprint,
    crouch: keys.has(binds.crouch) || touchCrouch,
    light: flashlight,
    ...aim(),
  };
}
function step() {
  if (!playing || !connected || !local || !map) return;
  const m = { type: "input", seq: ++seq, ...input() };
  send(m);
  pending.push(m);
  if (pending.length > 120) pending.shift();
  if (state.phase === "playing") simulate(local, m, TICK, map);
}
function attack() {
  if (
    !local ||
    local.dead ||
    modalOpen() ||
    state.check ||
    state.phase !== "playing"
  )
    return;
  send({ type: "use", ...aim() });
}
function action(type) {
  if (!local || local.dead || modalOpen() || state.check) return;
  send({ type, ...aim() });
}
function interact() {
  if (!local || modalOpen()) return;
  if (state.check) {
    if (state.check.kind === "timing") submitTask();
  } else send({ type: "interact" });
}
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
    extra = Math.min(0.04, Math.max(0, t - b.time));
  return dt > 0
    ? {
        ...b,
        x: b.x + ((b.x - a.x) / dt) * extra,
        y: b.y + ((b.y - a.y) / dt) * extra,
      }
    : b;
}
function hud(now) {
  if (!playing || !local) return;
  const seconds = Math.max(
    0,
    Math.ceil(
      (state.remaining || 0) -
        (state.phase === "playing" ? (now - receivedAt) / 1000 : 0),
    ),
  );
  $("timer").textContent =
    `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  $("round-label").textContent =
    state.phase === "results" ? "ROUND OVER" : "ROUND " + state.round;
  $("role-badge").textContent = local.dead
    ? "SPECTATING"
    : local.monster
      ? "IMPOSTOR"
      : local.sheriff
        ? "SHERIFF"
        : "CREW";
  $("role-badge").style.color = local.monster
    ? "#e6a3af"
    : local.sheriff
      ? "#e4d19c"
      : "#bfd8cc";
  const zone = map.zones.find(
    (r) =>
      local.x >= r.x &&
      local.x <= r.x + r.w &&
      local.y >= r.y &&
      local.y <= r.y + r.h,
  );
  $("room-label").textContent = zone?.label || "CORRIDOR";
  $("ping").textContent = `${latency || "—"} ms`;
  $("objective-label").textContent =
    state.jammed > 0
      ? `JAMMED · ${Math.ceil(state.jammed)}s`
      : state.exit
        ? "EXIT OPEN"
        : `GENERATORS ${(state.generators || []).filter((g) => g.progress >= 100).length} / 5`;
  $("your-name").textContent = local.name;
  $("personal-status").textContent = local.dead
    ? "SPECTATING · " + label(binds.spectate) + " NEXT"
    : local.monster
      ? local.revealed
        ? "MONSTER FORM"
        : "DISGUISED"
      : local.sheriff
        ? `${local.sheriffAmmo} SHOT REMAINING`
        : "ALIVE";
  $("stamina").firstElementChild.style.width = (local.stamina || 0) + "%";
  $("stamina-label").textContent = `SPRINT ENERGY · ${label(binds.sprint)}`;
  const gun = local.sheriff && local.gunEquipped,
    knife = local.monster && local.knifeEquipped;
  $("equipment-name").textContent = gun
    ? "PISTOL"
    : knife
      ? "KNIFE"
      : "FLASHLIGHT";
  $("equipment-detail").textContent = gun
    ? `LMB FIRE · ${local.sheriffAmmo} SHOT`
    : knife
      ? `LMB STAB · RMB THROW`
      : `${label(binds.flashlight)} · ${flashlight ? "LIGHT ON" : "LIGHT OFF"}`;
  $("weapon-hint").textContent = local.sheriff
    ? `${label(binds.equipment)} HOLSTER / EQUIP · Wrong target loses the round`
    : local.monster
      ? `${label(binds.equipment)} HOLSTER / EQUIP · ${label(binds.reveal)} TRANSFORM`
      : "MOUSE LOOK · WASD MOVE";
  if (local.monster && local.knifeReadyAt > serverTime)
    $("equipment-detail").textContent =
      "Knife returns in " + Math.ceil(local.knifeReadyAt - serverTime) + "s";
  let prompt = "";
  if (!local.dead && !local.monster) {
    const gunDrop = state.gunDrop,
      gen = (state.generators || []).find(
        (g) =>
          g.progress < 100 &&
          Math.hypot(g.x - local.x, g.y - local.y) < 95 &&
          lineClear(local, g, map),
      );
    if (gunDrop && Math.hypot(gunDrop.x - local.x, gunDrop.y - local.y) < 85)
      prompt = `${label(binds.interact)} · Pick up pistol`;
    else if (
      state.exit &&
      Math.hypot(state.exit.x - local.x, state.exit.y - local.y) < 95
    )
      prompt = `${label(binds.interact)} · Escape`;
    else if (gen)
      prompt = `${label(binds.interact)} · Repair generator ${gen.id + 1}`;
  }
  $("interact-prompt").textContent = state.check ? "" : prompt;
  $("impostor-controls").hidden = !local.monster || local.dead;
  $("sabotage-cooldown").textContent =
    local.sabotageCd > 0
      ? `Sabotage · ${Math.ceil(local.sabotageCd)}s`
      : "Sabotage ready";
  $("sabotage-lights").disabled = local.sabotageCd > 0;
  $("sabotage-generators").disabled = local.sabotageCd > 0;
  $("disguise-open").disabled = local.disguiseCd > 0 || local.revealed;
  $("reveal-button").disabled = local.revealCd > 0;
  $("reveal-button").textContent = local.revealed ? "DISGUISE" : "REVEAL";
  const c = CREATURES[local.creature];
  $("creature-ability").textContent = local.monster
    ? `${label(binds.ability)} · ${c?.attack || "ABILITY"} · ${Math.ceil(local.cooldown || 0)}s`
    : "";
  $("ultimate-name").textContent = c?.ultimate || "ULTIMATE";
  $("ultimate-percent").textContent =
    local.ultimate >= 100 ? "READY" : Math.floor(local.ultimate || 0) + "%";
  $("ultimate-fill").style.width = (local.ultimate || 0) + "%";
  $("ultimate-button").disabled = local.ultimate < 100;
  $("skill-check").hidden = !state.check;
  $("crosshair").hidden = !!state.check || local.dead;
  $("touch-throw").hidden = !local.monster;
  $("touch-ability").hidden = !local.monster;
  $("touch-reveal").hidden = !local.monster;
  $("touch-equip").hidden = !local.monster && !local.sheriff;
  $("touch-fire").hidden = !local.monster && !local.sheriff;
}
function frame(now) {
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  accumulator += dt;
  while (accumulator >= TICK) {
    step();
    accumulator -= TICK;
  }
  const decay = Math.exp(-dt * 18);
  correction.x *= decay;
  correction.y *= decay;
  const display = [];
  const target = serverTime + (now - receivedAt) / 1000 - 0.034;
  for (const history of remotes.values())
    display.push(remoteAt(history, target));
  if (local)
    display.push({
      ...local,
      x: local.x + correction.x,
      y: local.y + correction.y,
    });
  const renderedLocal = local
    ? { ...local, x: local.x + correction.x, y: local.y + correction.y }
    : null;
  view.render({
    local: playing ? renderedLocal : menuFocus,
    people: playing ? display : [],
    state: playing ? state : { vision: 480 },
    yaw: playing ? yaw : 0,
    pitch: playing ? pitch : -0.03,
    dt,
    now: now / 1000,
    flashlight,
    ads,
  });
  if (now - lastHud > 100) {
    hud(now);
    lastHud = now;
  }
  if (connected && now - lastPing > 2000) {
    send({ type: "ping", at: now });
    lastPing = now;
  }
  if (state.check) drawSkill(now);
  requestAnimationFrame(frame);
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

function openSettings() {
  unlock();
  $("settings").showModal();
}
$("settings-open").onclick = openSettings;
$("settings-done").onclick = () => $("settings").close();
for (const d of [$("settings"), $("auth-dialog"), $("disguise-dialog")])
  d.addEventListener("close", () => {
    binding = null;
    clearInput();
    renderKeys();
  });
function renderKeys() {
  $("keybinds").replaceChildren(
    ...Object.keys(defaults).map((k) => {
      const el = document.createElement("div");
      el.className = "key-row";
      const text = document.createElement("span");
      text.textContent = {
        up: "Forward",
        down: "Back",
        left: "Left",
        right: "Right",
        sprint: "Sprint",
        crouch: "Crouch",
        interact: "Interact / Timing",
        equipment: "Equip / Holster",
        attack: "Use weapon",
        throw: "Throw knife",
        ability: "Monster ability",
        ultimate: "Monster ultimate",
        reveal: "Monster form",
        flashlight: "Flashlight",
        spectate: "Next teammate",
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
$("nickname").value = prefs.name;
let profileTimer;
$("nickname").onchange = () => {
  prefs.name = $("nickname").value.trim().slice(0, 18) || "Survivor";
  save();
  updateProfile();
};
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
function applyPrefs() {
  for (const key of ["mobile", "low", "sound"]) $(key).checked = !!prefs[key];
  $("sensitivity").value = prefs.sensitivity;
  $("touch").hidden = !prefs.mobile;
  document.body.classList.toggle("mobile-on", !!prefs.mobile);
  view.mobile = prefs.mobile;
  view.setLow(prefs.low);
}
for (const key of ["mobile", "low", "sound"])
  $(key).onchange = () => {
    prefs[key] = $(key).checked;
    save();
    clearInput();
    applyPrefs();
  };
$("sensitivity").oninput = () => {
  prefs.sensitivity = Number($("sensitivity").value);
  save();
};
addEventListener("menu-action", ({ detail: m }) => {
  if (m.type === "settings") {
    openSettings();
    return;
  }
  if (m.type === "join") {
    playing = true;
    clearInput();
    send({
      type: "join",
      name: prefs.name,
      color: prefs.color,
      cosmetic: prefs.cosmetic,
    });
    capture();
  }
  if (m.type === "leave") {
    playing = false;
    connected = false;
    local = null;
    players = [];
    roster = [];
    state = {};
    unlock();
    send({ type: "leave" });
  }
});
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
        "Choose a letter, number, arrow, Space or modifier.";
      return;
    }
    const other = Object.keys(binds).find((k) => binds[k] === e.code);
    if (other) binds[other] = binds[binding];
    binds[binding] = e.code;
    binding = null;
    save();
    renderKeys();
    return;
  }
  if (
    e.target instanceof HTMLInputElement ||
    e.target instanceof HTMLTextAreaElement
  )
    return;
  if (!playing || modalOpen()) return;
  if (e.code === "Escape") unlock();
  if (state.check) {
    if (e.code === "Escape") {
      send({ type: "cancelTask" });
      return;
    }
    if (/^Digit[1-4]$/.test(e.code)) {
      e.preventDefault();
      if (!e.repeat) submitTask(Number(e.code.slice(-1)) - 1);
      return;
    }
  }
  if (Object.values(binds).includes(e.code)) e.preventDefault();
  keys.add(e.code);
  if (e.repeat) return;
  if (e.code === binds.interact) interact();
  if (e.code === binds.attack) attack();
  if (e.code === binds.equipment) {
    ads = false;
    action("equipment");
  }
  if (e.code === binds.throw) action("throw");
  if (e.code === binds.reveal) action("reveal");
  if (e.code === binds.ability) action("ability");
  if (e.code === binds.ultimate) action("ultimate");
  if (e.code === binds.flashlight) flashlight = !flashlight;
  if (e.code === binds.spectate && local?.dead) send({ type: "spectate" });
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", clearInput);
document.addEventListener("visibilitychange", () => {
  clearInput();
  accumulator = 0;
  lastFrame = performance.now();
});
document.addEventListener("pointerlockchange", () => {
  if (!document.pointerLockElement) clearInput();
});
function look(dx, dy) {
  if (modalOpen() || state.check) return;
  const sensitivity = 0.0022 * (Number(prefs.sensitivity) || 1);
  yaw -= dx * sensitivity;
  pitch = Math.max(-1.3, Math.min(1.3, pitch - dy * sensitivity));
}
addEventListener("mousemove", (e) => {
  if (document.pointerLockElement === $("world"))
    look(e.movementX, e.movementY);
});
$("world").addEventListener("contextmenu", (e) => e.preventDefault());
$("world").addEventListener("mousedown", (e) => {
  if (prefs.mobile) return;
  if (document.pointerLockElement !== $("world")) {
    capture();
    return;
  }
  if (e.button === 0) attack();
  if (e.button === 2) {
    if (local?.monster) action("throw");
    else if (local?.sheriff && local.gunEquipped) ads = !ads;
  }
});
let lookPointer = null,
  lastLook = { x: 0, y: 0 };
$("world").onpointerdown = (e) => {
  if (!prefs.mobile || modalOpen() || state.check) return;
  lookPointer = e.pointerId;
  lastLook = { x: e.clientX, y: e.clientY };
  $("world").setPointerCapture(e.pointerId);
};
$("world").onpointermove = (e) => {
  if (lookPointer === e.pointerId) {
    look(e.clientX - lastLook.x, e.clientY - lastLook.y);
    lastLook = { x: e.clientX, y: e.clientY };
  }
};
$("world").onpointerup = () => (lookPointer = null);
$("world").onpointercancel = () => (lookPointer = null);
let joystickPointer = null;
function updateStick(e) {
  const r = $("joystick").getBoundingClientRect(),
    dx = e.clientX - r.left - r.width / 2,
    dy = e.clientY - r.top - r.height / 2,
    d = Math.hypot(dx, dy),
    radius = r.width / 2 - 20,
    scale = d > radius ? radius / d : 1;
  stick.x = (dx * scale) / radius;
  stick.y = (dy * scale) / radius;
  $("stick").style.transform = `translate(${dx * scale}px,${dy * scale}px)`;
}
$("joystick").onpointerdown = (e) => {
  e.preventDefault();
  joystickPointer = e.pointerId;
  $("joystick").setPointerCapture(e.pointerId);
  updateStick(e);
};
$("joystick").onpointermove = (e) => {
  if (joystickPointer === e.pointerId) updateStick(e);
};
const release = () => {
  joystickPointer = null;
  stick.x = stick.y = 0;
  $("stick").style.transform = "";
};
$("joystick").onpointerup = release;
$("joystick").onpointercancel = release;
$("touch-sprint").onpointerdown = (e) => {
  e.preventDefault();
  touchSprint = !touchSprint;
};
$("touch-crouch").onpointerdown = (e) => {
  e.preventDefault();
  touchCrouch = !touchCrouch;
};
$("touch-interact").onpointerdown = (e) => {
  e.preventDefault();
  interact();
};
$("touch-equip").onpointerdown = (e) => {
  e.preventDefault();
  action("equipment");
};
$("touch-fire").onpointerdown = (e) => {
  e.preventDefault();
  attack();
};
$("touch-throw").onpointerdown = (e) => {
  e.preventDefault();
  action("throw");
};
$("touch-ability").onpointerdown = (e) => {
  e.preventDefault();
  action("ability");
};
$("touch-reveal").onpointerdown = (e) => {
  e.preventDefault();
  action("reveal");
};
$("task-cancel").onclick = () => send({ type: "cancelTask" });
for (const b of document.querySelectorAll("[data-choice]"))
  b.onclick = () => submitTask(Number(b.dataset.choice));
$("sabotage-lights").onclick = () => actionSabotage("blackout");
$("sabotage-generators").onclick = () => actionSabotage("jam");
function actionSabotage(kind) {
  send({ type: "sabotage", kind });
}
$("reveal-button").onclick = () => action("reveal");
$("ultimate-button").onclick = () => action("ultimate");
let disguiseColor = COLORS[0];
$("disguise-open").onclick = () => {
  unlock();
  $("disguise-name").value = local?.name || "Survivor";
  disguiseColor = local?.color || COLORS[0];
  $("disguise-dialog").showModal();
  renderDisguise();
};
function renderDisguise() {
  $("disguise-colors").replaceChildren(
    ...COLORS.map((color) => {
      const b = document.createElement("button");
      b.className =
        "color-option" + (color === disguiseColor ? " selected" : "");
      b.style.setProperty("--swatch", color);
      b.setAttribute("aria-label", "Disguise color " + color);
      b.onclick = () => {
        disguiseColor = color;
        renderDisguise();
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
addEventListener("resize", () => view.resize());
renderLooks();
renderKeys();
applyPrefs();
connect();
requestAnimationFrame(frame);
