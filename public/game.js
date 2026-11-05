import { PaintEditor } from "./paint-editor.js";
import { BODY_SHAPES, cleanAppearance } from "./appearance.js";
import { TICK, FORMS, WEAPONS, COLORS, makeMap, simulate } from "./shared.js";
import { HuntView } from "./scene.js";
import "./menu.js";
const $ = (id) => document.getElementById(id);
let prefs = {};
try {
  prefs = JSON.parse(localStorage.getItem("prop-hunt-settings") || "{}") || {};
} catch {}
prefs = {
  name: "Player",
  color: COLORS[0],
  low: false,
  mobile: matchMedia("(pointer:coarse)").matches,
  sound: true,
  sensitivity: 1,
  preference: "auto",
  ...prefs,
};
const defaults = {
  up: "KeyW",
  down: "KeyS",
  left: "KeyA",
  right: "KeyD",
  jump: "Space",
  sprint: "ShiftLeft",
  crouch: "ControlLeft",
  transform: "KeyE",
  clone: "KeyQ",
  whistle: "KeyF",
  reload: "KeyR",
  lock: "KeyX",
  smaller: "KeyZ",
  larger: "KeyC",
  attack: "Mouse0",
  aim: "Mouse2",
  spectate: "KeyV",
  paint: "KeyP",
};
const binds = { ...defaults, ...prefs.binds };
let binding = null;
const save = () => {
  prefs.binds = binds;
  localStorage.setItem("prop-hunt-settings", JSON.stringify(prefs));
};
prefs.appearance = cleanAppearance(prefs.appearance);
let joinedCode = null,
  menuUser = null;
const view = new HuntView($("world"), prefs);
view.build(makeMap(31));
const paintEditor = new PaintEditor(prefs.appearance, (value) => {
  prefs.appearance = value;
  save();
  view.setAppearances([{ id: "preview", ...value }]);
  send({ type: "appearance", ...value });
});
view.setAppearances([{ id: "preview", ...prefs.appearance }]);
let ws,
  id,
  local,
  map,
  state = {},
  playing = false,
  connected = false,
  seq = 0,
  pending = [],
  yaw = 0,
  pitch = -0.04,
  ads = false,
  keys = new Set(),
  received = performance.now(),
  serverTime = 0,
  lastFrame = performance.now(),
  accumulator = 0,
  lastPing = 0,
  ping = 0,
  lastEvent = 0,
  primed = false,
  fireHeld = false,
  fireAt = 0,
  nextJump = false;
const smoothing = { x: 0, y: 0 };
const remote = new Map(),
  stick = { x: 0, y: 0 };
let touchRun = false;
const menuFocus = {
  id: "preview",
  x: 1200,
  y: 570,
  z: 0,
  role: "prop",
  form: "barrel",
  scale: 1,
  rot: 0,
  bodyShape: prefs.appearance.shape,
  paintColor: prefs.appearance.color,
};
let audio;
function sound(kind, e) {
  if (!prefs.sound) return;
  try {
    audio ||= new AudioContext();
    audio.resume();
    const t = audio.currentTime,
      osc = audio.createOscillator(),
      gain = audio.createGain();
    const whistle = kind === "whistle";
    osc.type = whistle ? "sine" : "triangle";
    osc.frequency.setValueAtTime(
      whistle ? 1200 : kind === "shot" ? 170 : kind === "hit" ? 360 : 520,
      t,
    );
    osc.frequency.exponentialRampToValueAtTime(
      whistle ? 1700 : 80,
      t + (whistle ? 0.35 : 0.1),
    );
    gain.gain.setValueAtTime(whistle ? 0.075 : 0.04, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + (whistle ? 0.6 : 0.12));
    osc.connect(gain);
    if (whistle && local && e) {
      const pan = audio.createStereoPanner();
      const angle = Math.atan2(e.x - local.x, -(e.y - local.y)) + yaw;
      pan.pan.value = Math.sin(angle);
      gain.connect(pan);
      pan.connect(audio.destination);
    } else gain.connect(audio.destination);
    osc.start(t);
    osc.stop(t + (whistle ? 0.65 : 0.15));
  } catch {}
}
function send(m) {
  if (ws?.readyState === 1) ws.send(JSON.stringify(m));
}
function unlock() {
  document.exitPointerLock?.();
  fireHeld = false;
  keys.clear();
}
function capture() {
  if (!prefs.mobile && !modal())
    $("world")
      .requestPointerLock?.()
      ?.catch?.(() => {});
}
function modal() {
  return !!document.querySelector("dialog[open]") || !playing;
}
function action(type, data = {}) {
  if (!local || local.dead || modal()) return;
  send({ type, ...data });
}
function announce(text) {
  $("announcement").textContent = text;
  clearTimeout(announce.timer);
  announce.timer = setTimeout(() => ($("announcement").textContent = ""), 2400);
}
function connect() {
  ws = new WebSocket(
    `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}`,
  );
  ws.onopen = () => {
    connected = true;
    $("connection").hidden = true;
  };
  ws.onclose = () => {
    connected = false;
    fireHeld = false;
    keys.clear();
    pending = [];
    primed = false;
    dispatchEvent(
      new CustomEvent("menu-state", { detail: { type: "disconnected" } }),
    );
    $("connection").hidden = !playing;
    setTimeout(connect, 1200);
  };
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.type === "menu") {
      menuUser = m.user;
      if (playing || joinedCode)
        send({
          type: joinedCode && joinedCode !== "PUBLIC" ? "joinLobby" : "join",
          code: joinedCode,
          appearance: prefs.appearance,
          name: prefs.name,
          color: prefs.color,
          preference: prefs.preference,
        });
      else dispatchEvent(new CustomEvent("menu-state", { detail: m }));
    }
    if (m.type === "lobbies")
      dispatchEvent(new CustomEvent("menu-state", { detail: m }));
    if (m.type === "lobby") {
      joinedCode = m.code;
      id = m.selfId;
      playing = false;
      local = null;
      state = {};
      unlock();
      dispatchEvent(new CustomEvent("menu-state", { detail: m }));
    }
    if (m.type === "appearances") view.setAppearances(m.players);
    if (m.type === "error") {
      if (joinedCode && /code not found/.test(m.message)) {
        joinedCode = null;
        playing = false;
        local = null;
        state = {};
        unlock();
        dispatchEvent(
          new CustomEvent("menu-state", {
            detail: { type: "menu", user: menuUser },
          }),
        );
      }
      announce(m.message);
      dispatchEvent(new CustomEvent("menu-state", { detail: m }));
    }
    if (m.type === "welcome") {
      playing = true;
      joinedCode = m.lobbyCode || "PUBLIC";
      $("room-code").hidden = joinedCode === "PUBLIC";
      $("room-code").textContent = joinedCode;
      dispatchEvent(
        new CustomEvent("menu-state", { detail: { type: "playing" } }),
      );
      id = m.id;
      map = m.map;
      view.build(map);
      seq = 0;
      pending = [];
      remote.clear();
      primed = false;
    }
    if (m.type === "map") {
      map = m.map;
      view.build(map);
      pending = [];
      remote.clear();
      primed = false;
      ads = false;
    }
    if (m.type === "pong") ping = Math.round(performance.now() - m.at);
    if (m.type === "state") receive(m);
  };
}
function receive(m) {
  const now = performance.now();
  received = now;
  serverTime = m.time;
  state = m;
  const p = m.players.find((p) => p.id === id);
  if (p) {
    pending = pending.filter((i) => i.seq > (p.ack || 0));
    const predicted = { ...p };
    for (const i of pending) simulate(predicted, i, TICK, map);
    if (
      local &&
      !local.dead &&
      local.role === predicted.role &&
      Math.hypot(local.x - predicted.x, local.y - predicted.y) < 90
    ) {
      smoothing.x += local.x - predicted.x;
      smoothing.y += local.y - predicted.y;
    } else {
      smoothing.x = 0;
      smoothing.y = 0;
    }
    local = predicted;
    if (local.dead && $("paint-dialog").open) $("paint-dialog").close();
  }
  for (const p of m.players)
    if (p.id !== id) {
      const h = remote.get(p.id) || [];
      h.push({ ...p, t: m.time });
      if (h.length > 5) h.shift();
      remote.set(p.id, h);
    }
  if (!primed) {
    lastEvent = m.events.at(-1)?.id || 0;
    primed = true;
    return;
  }
  for (const e of m.events)
    if (e.id > lastEvent) {
      lastEvent = e.id;
      view.event(e, now / 1000, id);
      if (["shot", "hit", "whistle", "clone"].includes(e.type))
        sound(e.type, e);
      if (e.type === "shot" && e.player === id) {
        if (e.hit) {
          $("hitmarker").classList.add("show");
          setTimeout(() => $("hitmarker").classList.remove("show"), 140);
        }
      }
      if (e.type === "hit" && e.player === id) {
        $("damage").classList.add("show");
        setTimeout(() => $("damage").classList.remove("show"), 200);
      }
      if (e.type === "hunt") announce("Hunters released");
      if (e.type === "roundEnd") announce(e.result);
      if (e.type === "down") announce(`${e.name} eliminated`);
    }
}
function input() {
  if (modal() || document.hidden) return { x: 0, y: 0, yaw, pitch };
  const f =
      (keys.has(binds.up) ? 1 : 0) - (keys.has(binds.down) ? 1 : 0) - stick.y,
    s =
      (keys.has(binds.right) ? 1 : 0) -
      (keys.has(binds.left) ? 1 : 0) +
      stick.x;
  const jump = nextJump;
  nextJump = false;
  return {
    x: -Math.sin(yaw) * f + Math.cos(yaw) * s,
    y: -Math.cos(yaw) * f - Math.sin(yaw) * s,
    yaw,
    pitch,
    sprint: keys.has(binds.sprint) || touchRun,
    crouch: keys.has(binds.crouch),
    jump,
  };
}
function step() {
  if (!playing || !local || !connected || !map) return;
  const m = { type: "input", seq: ++seq, ...input() };
  send(m);
  pending.push(m);
  if (pending.length > 100) pending.shift();
  if (state.phase !== "results") simulate(local, m, TICK, map);
}
function shoot() {
  if (
    !local ||
    local.dead ||
    local.role !== "hunter" ||
    state.phase !== "hunting" ||
    modal()
  )
    return;
  const now = performance.now() / 1000,
    w = WEAPONS[local.weapon];
  if (now < fireAt) return;
  fireAt = now + w.rate;
  send({ type: "use", yaw, pitch });
}
function nearest() {
  if (!local || !map) return null;
  return map.props
    .filter((p) => Math.hypot(p.x - local.x, p.y - local.y) < 150)
    .sort(
      (a, b) =>
        Math.hypot(a.x - local.x, a.y - local.y) -
        Math.hypot(b.x - local.x, b.y - local.y),
    )[0];
}
function command(code) {
  if (code === binds.paint && local?.role === "prop") {
    unlock();
    paintEditor.open();
    return;
  }
  if (code === binds.attack) {
    shoot();
    fireHeld = true;
  }
  if (code === binds.aim) ads = !ads;
  if (code === binds.jump) nextJump = true;
  if (code === binds.transform) {
    const o = nearest();
    if (o) action("transform", { objectId: o.id });
  }
  if (code === binds.clone) action("clone");
  if (code === binds.whistle) action("whistle");
  if (code === binds.reload)
    action(local?.role === "prop" ? "rotate" : "reload");
  if (code === binds.lock) action("lock");
  if (code === binds.smaller) action("scale", { direction: -1 });
  if (code === binds.larger) action("scale", { direction: 1 });
  if (code === binds.spectate && local?.dead) send({ type: "spectate" });
}
function label(c) {
  return c.startsWith("Key")
    ? c.slice(3)
    : c.startsWith("Digit")
      ? c.slice(5)
      : c === "Mouse0"
        ? "LMB"
        : c === "Mouse2"
          ? "RMB"
          : c === "Space"
            ? "SPACE"
            : c.replace("Left", "").replace("Right", "").toUpperCase();
}
function hud() {
  if (!local) return;
  const prop = local.role === "prop",
    dead = local.dead;
  $("role").textContent = dead ? "SPECTATING" : prop ? "PROP" : "HUNTER";
  $("role").dataset.role = local.role;
  $("phase").textContent =
    state.phase === "hiding"
      ? "HIDING TIME"
      : state.phase === "results"
        ? state.result
        : "HUNT IN PROGRESS";
  const t = Math.max(
    0,
    Math.ceil(state.remaining - (performance.now() - received) / 1000),
  );
  $("timer").textContent =
    `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
  $("round").textContent = `ROUND ${state.round} · ${map?.name || ""}`;
  $("alive").textContent =
    `${state.aliveProps} PROPS · ${state.aliveHunters} HUNTERS`;
  $("ping").textContent = ping + " ms";
  $("hp").textContent = Math.ceil(local.hp || 0);
  $("health-bar").style.width =
    Math.max(0, (local.hp / local.maxHp) * 100) + "%";
  $("stamina").style.width = (local.stamina || 0) + "%";
  $("health-max").textContent = "/ " + local.maxHp;
  $("hunter-hud").hidden = prop || dead;
  $("prop-hud").hidden = !prop || dead;
  $("crosshair").hidden = prop || dead;
  $("weapon-name").textContent = WEAPONS[local.weapon]?.name || "";
  $("ammo").textContent = local.reloadUntil ? "—" : local.ammo;
  $("mag").textContent = "/ " + WEAPONS[local.weapon]?.mag;
  $("reload-status").textContent = local.reloadUntil
    ? "RELOADING"
    : "R RELOAD · RMB TOGGLE AIM";
  $("form-name").textContent =
    BODY_SHAPES[local.bodyShape]?.name || FORMS[local.form]?.name || "";
  $("clone-count").textContent = `${local.clones} / 2`;
  $("whistle-time").textContent = Math.ceil(local.nextWhistle || 0) + "s";
  $("lock-state").textContent = local.locked ? "LOCKED" : "FREE";
  $("keys-hint").textContent = prop
    ? `${label(binds.paint)} PAINT · ${label(binds.clone)} CLONE · ${label(binds.whistle)} WHISTLE · ${label(binds.reload)} ROTATE · ${label(binds.lock)} LOCK · ${label(binds.smaller)}/${label(binds.larger)} SIZE`
    : `SHOTGUN · ${label(binds.attack)} FIRE · ${label(binds.aim)} AIM · ${label(binds.reload)} RELOAD`;
  const near = prop && !dead ? nearest() : null;
  $("interact").textContent = near
    ? `${label(binds.transform)} Become ${FORMS[near.form].name}${local.changeCd > 0 ? " · " + Math.ceil(local.changeCd) + "s" : ""}`
    : dead
      ? `${label(binds.spectate)} Next player`
      : "";
  $("holding-room").hidden = !(
    local.role === "hunter" &&
    state.phase === "hiding" &&
    !dead
  );
  $("holding-time").textContent = Math.ceil(state.remaining);
  $("results").hidden = state.phase !== "results";
  $("result-title").textContent = state.result || "";
  $("spectate-note").hidden = !dead;
  for (const b of document.querySelectorAll("[data-prop]")) b.hidden = !prop;
  for (const b of document.querySelectorAll("[data-hunter]")) b.hidden = prop;
}
let lastDrawAt = 0;
function frame(now) {
  menuFocus.bodyShape = paintEditor.value.shape;
  menuFocus.paintColor = paintEditor.value.color;
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  accumulator += dt;
  while (accumulator >= TICK) {
    step();
    accumulator -= TICK;
  }
  if (playing && fireHeld && !modal()) shoot();
  const time = serverTime + (now - received) / 1000;
  const people = (state.players || []).map((p) => {
    if (p.id === id) return local || p;
    const h = remote.get(p.id);
    if (!h?.length) return p;
    const t = time - 0.07;
    let a = h[0],
      b = h.at(-1);
    for (let i = 1; i < h.length; i++)
      if (h[i].t >= t) {
        a = h[i - 1];
        b = h[i];
        break;
      }
    const f = Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t || 1)));
    return {
      ...p,
      x: a.x + (b.x - a.x) * f,
      y: a.y + (b.y - a.y) * f,
      z: a.z + (b.z - a.z) * f,
    };
  });
  smoothing.x *= Math.exp(-16 * dt);
  smoothing.y *= Math.exp(-16 * dt);
  menuFocus.bodyShape = paintEditor.value.shape;
  menuFocus.paintColor = paintEditor.value.color;
  const renderLocal =
    playing && local
      ? { ...local, x: local.x + smoothing.x, y: local.y + smoothing.y }
      : menuFocus;
  for (let i = 0; i < people.length; i++)
    if (people[i].id === id) people[i] = renderLocal;
  if (
    !document.querySelector("dialog[open]") &&
    (playing || now - lastDrawAt > 250)
  ) {
    view.render({
      local: renderLocal,
      people: playing ? people : [menuFocus],
      state: { ...state, time },
      yaw: playing ? yaw : -0.5,
      pitch: playing ? pitch : -0.12,
      dt,
      now: now / 1000,
      ads,
    });
    lastDrawAt = now;
  }
  if (playing) hud();
  if (now - lastPing > 1500 && connected) {
    lastPing = now;
    send({ type: "ping", at: now });
  }
  requestAnimationFrame(frame);
}
function clear() {
  keys.clear();
  fireHeld = false;
  stick.x = stick.y = 0;
  nextJump = false;
}
function showSettings() {
  unlock();
  $("settings").showModal();
}
function renderKeys() {
  $("keybinds").replaceChildren(
    ...Object.entries(binds).map(([k, v]) => {
      const row = document.createElement("label");
      row.textContent = k;
      const b = document.createElement("button");
      b.textContent = binding === k ? "PRESS A KEY" : label(v);
      b.onclick = () => {
        binding = k;
        renderKeys();
      };
      row.append(b);
      return row;
    }),
  );
}
function bind(code) {
  if (!binding) return false;
  if (code === "Escape") {
    binding = null;
    renderKeys();
    return true;
  }
  if (
    !/^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Space|Tab|ShiftLeft|ControlLeft|AltLeft|Mouse[012])$/.test(
      code,
    )
  )
    return true;
  const old = binds[binding],
    other = Object.keys(binds).find((k) => binds[k] === code);
  if (other) binds[other] = old;
  binds[binding] = code;
  binding = null;
  save();
  renderKeys();
  return true;
}
addEventListener("keydown", (e) => {
  if (binding) {
    e.preventDefault();
    bind(e.code);
    return;
  }
  if (
    e.target instanceof HTMLInputElement ||
    e.target instanceof HTMLSelectElement
  )
    return;
  if (e.code === "Escape") {
    unlock();
    return;
  }
  if (modal()) return;
  if (Object.values(binds).includes(e.code) || /^Digit[1-4]$/.test(e.code))
    e.preventDefault();
  keys.add(e.code);
  if (!e.repeat) command(e.code);
});
addEventListener("keyup", (e) => {
  keys.delete(e.code);
  if (e.code === binds.attack) fireHeld = false;
});
addEventListener("blur", clear);
document.addEventListener("visibilitychange", clear);
document.addEventListener("pointerlockchange", () => {
  if (!document.pointerLockElement) clear();
});
addEventListener("mousedown", (e) => {
  if (binding) {
    e.preventDefault();
    bind("Mouse" + e.button);
  }
});
$("world").oncontextmenu = (e) => e.preventDefault();
$("world").onmousedown = (e) => {
  if (modal() || prefs.mobile) return;
  if (document.pointerLockElement !== $("world")) {
    capture();
    return;
  }
  command("Mouse" + e.button);
};
addEventListener("mouseup", (e) => {
  if ("Mouse" + e.button === binds.attack) fireHeld = false;
});
addEventListener("mousemove", (e) => {
  if (document.pointerLockElement === $("world") && !modal()) {
    yaw -= e.movementX * 0.0022 * prefs.sensitivity;
    pitch = Math.max(
      -1.25,
      Math.min(1.25, pitch - e.movementY * 0.0022 * prefs.sensitivity),
    );
  }
});
let lookTouch;
$("world").addEventListener("pointerdown", (e) => {
  if (!prefs.mobile || modal()) return;
  lookTouch = { id: e.pointerId, x: e.clientX, y: e.clientY };
  $("world").setPointerCapture(e.pointerId);
});
$("world").addEventListener("pointermove", (e) => {
  if (lookTouch?.id !== e.pointerId) return;
  yaw -= (e.clientX - lookTouch.x) * 0.005;
  pitch = Math.max(
    -1.25,
    Math.min(1.25, pitch - (e.clientY - lookTouch.y) * 0.005),
  );
  lookTouch.x = e.clientX;
  lookTouch.y = e.clientY;
});
$("world").addEventListener("pointerup", () => (lookTouch = null));
let joyId;
const joy = $("joystick");
function moveJoy(e) {
  const r = joy.getBoundingClientRect();
  stick.x = Math.max(
    -1,
    Math.min(1, (e.clientX - r.x - r.width / 2) / (r.width * 0.38)),
  );
  stick.y = Math.max(
    -1,
    Math.min(1, (e.clientY - r.y - r.height / 2) / (r.height * 0.38)),
  );
  $("stick").style.transform = `translate(${stick.x * 27}px,${stick.y * 27}px)`;
}
joy.onpointerdown = (e) => {
  joyId = e.pointerId;
  joy.setPointerCapture(e.pointerId);
  moveJoy(e);
};
joy.onpointermove = (e) => {
  if (e.pointerId === joyId) moveJoy(e);
};
const stopJoy = () => {
  joyId = null;
  stick.x = stick.y = 0;
  $("stick").style.transform = "";
};
joy.onpointerup = joy.onpointercancel = stopJoy;
for (const b of document.querySelectorAll("[data-command]"))
  b.onpointerdown = (e) => {
    e.preventDefault();
    command(
      b.dataset.command.startsWith("Digit")
        ? b.dataset.command
        : binds[b.dataset.command],
    );
  };
$("touch-fire").onpointerup = () => (fireHeld = false);
$("touch-sprint").onpointerdown = (e) => {
  e.preventDefault();
  touchRun = true;
};
$("touch-sprint").onpointerup = $("touch-sprint").onpointercancel = () =>
  (touchRun = false);
$("settings-open").onclick = showSettings;
$("settings-done").onclick = () => $("settings").close();
$("reset-keys").onclick = () => {
  Object.assign(binds, defaults);
  save();
  renderKeys();
};
for (const key of ["low", "mobile", "sound"]) {
  $(key).checked = !!prefs[key];
  $(key).onchange = () => {
    prefs[key] = $(key).checked;
    save();
    apply();
  };
}
$("sensitivity").value = prefs.sensitivity;
$("sensitivity").oninput = () => {
  prefs.sensitivity = Number($("sensitivity").value);
  save();
};
$("nickname").value = prefs.name;
$("nickname").onchange = () => {
  prefs.name = $("nickname").value;
  save();
};
$("preference").value = prefs.preference;
$("preference").onchange = () => {
  prefs.preference = $("preference").value;
  save();
};
$("colors").replaceChildren(
  ...COLORS.map((color) => {
    const b = document.createElement("button");
    b.style.background = color;
    b.setAttribute("aria-label", color);
    b.onclick = () => {
      prefs.color = color;
      save();
      send({ type: "profile", name: prefs.name, color });
    };
    return b;
  }),
);
function apply() {
  view.setLow(prefs.low);
  $("touch").hidden = !prefs.mobile;
  document.body.classList.toggle("mobile-on", prefs.mobile);
}
for (const b of document.querySelectorAll(".close-button"))
  b.onclick = () => b.closest("dialog").close();
addEventListener("menu-action", ({ detail: m }) => {
  if (m.type === "paint") {
    unlock();
    paintEditor.open();
    return;
  }
  if (
    ["createLobby", "joinLobby", "listLobbies", "startLobby"].includes(m.type)
  ) {
    send({
      ...m,
      name: prefs.name,
      color: prefs.color,
      preference: prefs.preference,
      appearance: prefs.appearance,
    });
    return;
  }

  if (m.type === "settings") showSettings();
  if (m.type === "join") {
    playing = true;
    primed = false;
    lastEvent = 0;
    fireAt = 0;
    send({
      type: "join",
      appearance: prefs.appearance,
      name: prefs.name,
      color: prefs.color,
      preference: prefs.preference,
    });
    capture();
  }
  if (m.type === "leave") {
    joinedCode = null;
    playing = false;
    local = null;
    state = {};
    pending = [];
    clear();
    unlock();
    send({ type: "leave" });
  }
});
$("room-code").onclick = () =>
  navigator.clipboard
    ?.writeText(joinedCode || "")
    .then(() => announce("Lobby code copied"))
    .catch(() => announce(joinedCode || ""));
addEventListener("resize", () => view.resize());
renderKeys();
apply();
connect();
requestAnimationFrame(frame);
