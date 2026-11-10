import {
  W,
  H,
  TICK,
  ROUND,
  MAPS,
  COLORS,
  BINDS,
  clamp,
  move,
  dist,
  load,
  value,
} from "./shared.js";
import { createArt } from "./art.js";
import { assets, loadAssets } from "./assets.js";
const $ = (id) => document.getElementById(id),
  canvas = $("game"),
  ctx = canvas.getContext("2d"),
  art = createArt(ctx);
let saved = {};
try {
  const v = JSON.parse(localStorage.getItem("vault-rush") || "{}");
  if (v && typeof v === "object") saved = v;
} catch {}
let binds = Object.fromEntries(
    Object.entries(BINDS).map(([k, v]) => [
      k,
      typeof saved.binds?.[k] === "string" ? saved.binds[k] : v,
    ]),
  ),
  color = COLORS.includes(saved.color) ? saved.color : COLORS[0],
  best = Number.isFinite(saved.best) ? saved.best : 0,
  ws,
  state = null,
  me = null,
  inGame = false,
  predicted = null,
  pending = [],
  seq = 0,
  correction = { x: 0, y: 0 },
  snapshots = [],
  lastPacket = 0,
  lastEvent = 0,
  held = new Set(),
  dashLatch = false,
  touchInteract = false,
  interactPointer = null,
  waiting = null,
  effects = [],
  trails = [],
  notices = [],
  lastPhase = "",
  rosterKey = "",
  resultKey = "",
  lastTime = performance.now(),
  acc = 0,
  ping = 0,
  toastUntil = 0,
  lastSound = 0;
const camera = { x: 930, y: 500 },
  touch = { id: null, x: 0, y: 0 },
  arrow = {
    up: "ArrowUp",
    left: "ArrowLeft",
    down: "ArrowDown",
    right: "ArrowRight",
  },
  money = (n) => "$" + Math.floor(n).toLocaleString("en-US");
const key = (c) =>
  ({
    Space: "SPACE",
    Mouse0: "LMB",
    Mouse1: "MMB",
    Mouse2: "RMB",
    ArrowUp: "↑",
    ArrowDown: "↓",
    ArrowLeft: "←",
    ArrowRight: "→",
  })[c] ||
  c?.replace("Key", "").replace("Digit", "") ||
  "—";
$("name").value = saved.name || "Thief" + Math.floor(100 + Math.random() * 900);
$("sound").checked = saved.sound !== false;
$("record").textContent = "BEST HAUL " + money(best);
function save() {
  try {
    localStorage.setItem(
      "vault-rush",
      JSON.stringify({
        name: $("name").value,
        color,
        binds,
        best,
        sound: $("sound").checked,
      }),
    );
  } catch {}
}
function toast(s) {
  $("toast").textContent = s;
  toastUntil = performance.now() + 3500;
}
function sound(name) {
  if (
    !$("sound").checked ||
    !assets.sounds[name] ||
    performance.now() - lastSound < 45
  )
    return;
  lastSound = performance.now();
  const audio = new Audio(assets.sounds[name]);
  audio.volume = name === "hit" ? 0.35 : 0.25;
  audio.play().catch(() => {});
}
function colors() {
  const root = $("colors");
  root.replaceChildren();
  for (const hex of COLORS) {
    const b = document.createElement("button");
    b.style.background = hex;
    b.className = color === hex ? "selected" : "";
    b.setAttribute("aria-label", "Thief color " + hex);
    b.onclick = () => {
      color = hex;
      save();
      colors();
    };
    root.append(b);
  }
}
colors();
$("name").onchange = save;
const send = (m) => {
  if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m));
};
const identity = () => ({ name: $("name").value, color });
$("play").onclick = () => {
  save();
  send({ type: "quick", ...identity() });
  sound("click");
};
function roomModal(create) {
  $("room-modal").hidden = false;
  $("room-heading").textContent = create ? "HOST A HEIST" : "JOIN A HEIST";
  $("create-fields").hidden = !create;
  $("join-fields").hidden = create;
}
$("host").onclick = () => roomModal(true);
$("join-open").onclick = () => roomModal(false);
$("room-close").onclick = () => ($("room-modal").hidden = true);
$("slots").oninput = () => ($("slots-value").textContent = $("slots").value);
$("create").onclick = () => {
  save();
  send({
    type: "create",
    ...identity(),
    slots: +$("slots").value,
    private: $("private").checked,
  });
};
$("join").onclick = () => {
  save();
  send({ type: "join", ...identity(), code: $("code").value.trim() });
};
$("code").onkeydown = (e) => {
  if (e.code === "Enter") $("join").click();
};
$("browse").onclick = () => send({ type: "list" });
$("start").onclick = () => send({ type: "start" });
$("again").onclick = () => send({ type: "start" });
$("invite").onclick = async () => {
  try {
    await navigator.clipboard.writeText(state.code);
    toast("Room code copied");
  } catch {
    toast("Room code: " + state.code);
  }
};
function clearInput() {
  held.clear();
  dashLatch = false;
  touchInteract = false;
  interactPointer = null;
  touch.id = null;
  touch.x = touch.y = 0;
  $("joystick").firstElementChild.style.transform = "";
}
function leave() {
  send({ type: "leave" });
  inGame = false;
  state = null;
  me = null;
  predicted = null;
  pending = [];
  effects = [];
  trails = [];
  notices = [];
  snapshots = [];
  lastPhase = "";
  clearInput();
  for (const id of ["hud", "lobby", "results", "settings", "room-modal"])
    $(id).hidden = true;
  $("menu").hidden = false;
}
for (const id of ["leave", "leave-lobby", "leave-results"])
  $(id).onclick = leave;
function settings() {
  clearInput();
  $("settings").hidden = !$("settings").hidden;
  waiting = null;
  renderBindings();
}
for (const id of ["pause", "settings-open", "settings-close"])
  $(id).onclick = settings;
$("sound").onchange = save;
$("reset-binds").onclick = () => {
  binds = { ...BINDS };
  save();
  renderBindings();
};
function renderBindings() {
  const root = $("bindings");
  root.replaceChildren();
  for (const [id, label] of Object.entries({
    up: "Move up",
    left: "Move left",
    down: "Move down",
    right: "Move right",
    dash: "Dash",
    interact: "Interact / bank",
  })) {
    const row = document.createElement("div"),
      copy = document.createElement("span"),
      b = document.createElement("button");
    row.className = "binding";
    copy.textContent = label;
    b.textContent = waiting === id ? "PRESS KEY" : key(binds[id]);
    b.className = waiting === id ? "waiting" : "";
    b.onclick = () => {
      waiting = id;
      renderBindings();
    };
    row.append(copy, b);
    root.append(row);
  }
  $("dash-key").textContent = key(binds.dash);
  $("interact-key").textContent = key(binds.interact);
}
function bind(code) {
  const old = Object.keys(binds).find(
    (k) => k !== waiting && binds[k] === code,
  );
  if (old) binds[old] = binds[waiting];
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
    if (!e.repeat && e.code === binds.dash) dashLatch = true;
  }
});
window.addEventListener("keyup", (e) => held.delete(e.code));
window.addEventListener("blur", clearInput);
document.addEventListener("visibilitychange", () => {
  clearInput();
  lastTime = performance.now();
  acc = 0;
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
  if (e.target === canvas) {
    const c = "Mouse" + e.button;
    if (Object.values(binds).includes(c)) held.add(c);
    if (c === binds.dash) dashLatch = true;
    if (e.pointerType === "touch" && e.clientX < innerWidth * 0.5) {
      touch.id = e.pointerId;
      touch.startX = e.clientX;
      touch.startY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    }
  }
});
window.addEventListener("pointermove", (e) => {
  if (e.pointerId !== touch.id) return;
  const dx = e.clientX - touch.startX,
    dy = e.clientY - touch.startY,
    n = Math.max(50, Math.hypot(dx, dy));
  touch.x = dx / n;
  touch.y = dy / n;
  $("joystick").firstElementChild.style.transform =
    `translate(${touch.x * 30}px,${touch.y * 30}px)`;
});
window.addEventListener("pointerup", (e) => {
  if (e.pointerId === interactPointer) {
    touchInteract = false;
    interactPointer = null;
  }
  held.delete("Mouse" + e.button);
  if (e.pointerId === touch.id) {
    touch.id = null;
    touch.x = touch.y = 0;
    $("joystick").firstElementChild.style.transform = "";
  }
});
$("dash").onpointerdown = (e) => {
  e.preventDefault();
  if ($("settings").hidden) dashLatch = true;
};
$("interact").onpointerdown = (e) => {
  e.preventDefault();
  if ($("settings").hidden) {
    touchInteract = true;
    interactPointer = e.pointerId;
    e.target.setPointerCapture?.(e.pointerId);
  }
};
for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
  $("interact").addEventListener(event, () => (touchInteract = false));
function input() {
  if (!inGame || !$("settings").hidden || document.hidden)
    return { x: 0, y: 0, e: false };
  const pressed = (k) =>
    held.has(binds[k]) ||
    (arrow[k] &&
      !Object.values(binds).includes(arrow[k]) &&
      held.has(arrow[k]));
  let x = Number(pressed("right")) - Number(pressed("left")) + touch.x,
    y = Number(pressed("down")) - Number(pressed("up")) + touch.y,
    n = Math.hypot(x, y);
  if (n > 1) {
    x /= n;
    y /= n;
  }
  return { x, y, e: held.has(binds.interact) || touchInteract };
}
const serverTime = () =>
  state
    ? state.time + Math.min(0.12, (performance.now() - lastPacket) / 1000)
    : performance.now() / 1000;
function flush() {
  if (inGame && pending.length)
    send({ type: "input", commands: pending.slice(-12) });
}
setInterval(flush, 1000 / 30);
setInterval(() => send({ type: "ping", at: performance.now() }), 4000);
function connect() {
  ws = new WebSocket(
    `${location.protocol === "https:" ? "wss:" : "ws:"}//${location.host}`,
  );
  ws.onopen = () => {
    $("connection").textContent = "ONLINE";
    $("play").disabled = false;
  };
  ws.onclose = () => {
    if (inGame) leave();
    $("connection").textContent = "RECONNECTING";
    $("play").disabled = true;
    setTimeout(connect, 1500);
  };
  ws.onerror = () => {};
  ws.onmessage = (event) => {
    let m;
    try {
      m = JSON.parse(event.data);
    } catch {
      return;
    }
    if (m.type === "welcome") {
      inGame = true;
      me = m.id;
      state = null;
      predicted = null;
      pending = [];
      seq = 0;
      snapshots = [];
      correction = { x: 0, y: 0 };
      lastEvent = 0;
      lastPhase = rosterKey = resultKey = "";
      effects = [];
      trails = [];
      notices = [];
      clearInput();
      for (const id of ["menu", "room-modal", "settings"]) $(id).hidden = true;
    }
    if (m.type === "state" && inGame) {
      const old = state,
        previous = predicted;
      state = m;
      lastPacket = performance.now();
      const p = m.players.find((p) => p.id === me);
      if (!p) return;
      if (!old || old.round !== m.round || old.phase !== m.phase) {
        pending = [];
        snapshots = [];
        effects = [];
        trails = [];
        correction = { x: 0, y: 0 };
      }
      snapshots.push(m);
      if (snapshots.length > 8) snapshots.shift();
      pending = pending.filter((c) => c.s > p.ack);
      if (seq - p.ack > 160) {
        seq = p.ack;
        pending = [];
      }
      predicted = { ...p };
      if (m.phase === "playing")
        for (let i = 0; i < pending.length; i++)
          move(
            predicted,
            pending[i],
            TICK,
            MAPS[m.map],
            m.time + (i + 1) * TICK,
          );
      if (
        previous &&
        old?.phase === m.phase &&
        old?.round === m.round &&
        Math.hypot(previous.x - predicted.x, previous.y - predicted.y) < 150
      ) {
        correction.x = clamp(previous.x + correction.x - predicted.x, -60, 60);
        correction.y = clamp(previous.y + correction.y - predicted.y, -60, 60);
      } else correction = { x: 0, y: 0 };
      for (const e of m.events) if (old && e.id > lastEvent) effect(e);
      lastEvent = m.events.at(-1)?.id || lastEvent;
      ui();
    }
    if (m.type === "rooms") {
      const root = $("room-list");
      root.replaceChildren();
      for (const r of m.rooms) {
        const row = document.createElement("div"),
          text = document.createElement("span"),
          b = document.createElement("button");
        row.className = "room-row";
        text.textContent = `${r.name} · ${r.players}/${r.capacity}`;
        b.textContent = "JOIN";
        b.disabled = r.players >= r.capacity;
        b.onclick = () => send({ type: "join", code: r.code, ...identity() });
        row.append(text, b);
        root.append(row);
      }
    }
    if (m.type === "error") toast(m.message);
    if (m.type === "pong") ping = Math.round(performance.now() - m.at);
  };
}
function ui() {
  if (!state) return;
  const p = state.players.find((p) => p.id === me);
  if (!p) return;
  const phase = state.code + state.round + state.phase;
  if (phase !== lastPhase) {
    lastPhase = phase;
    $("menu").hidden = true;
    $("lobby").hidden = state.phase !== "lobby";
    $("results").hidden = state.phase !== "results";
    $("hud").hidden = ["lobby", "results"].includes(state.phase);
    if (state.phase === "playing" && !saved.played) {
      notices.push({
        text:
          "Grab loot · Dash with " +
          key(binds.dash) +
          " · Hold " +
          key(binds.interact) +
          " at the van",
        until: performance.now() + 5500,
      });
      saved.played = true;
    }
  }
  if (state.phase === "lobby") {
    $("lobby-title").textContent = state.roomName;
    $("invite").textContent = state.code;
    const signature = state.players
      .map((p) => p.id + p.name + p.color)
      .join("|");
    if (rosterKey !== signature) {
      rosterKey = signature;
      const root = $("roster");
      root.replaceChildren();
      for (const q of state.players) {
        const row = document.createElement("div"),
          dot = document.createElement("i"),
          label = document.createElement("span"),
          small = document.createElement("small");
        row.className = "person";
        dot.style.background = q.color;
        label.textContent = q.name + (q.id === me ? " · YOU" : "");
        small.textContent = q.bot ? "BOT" : q.id === state.host ? "HOST" : "";
        row.append(dot, label, small);
        root.append(row);
      }
    }
    $("start").hidden = state.host !== me;
    $("waiting").hidden = state.host === me;
  }
  $("map-name").textContent = MAPS[state.map].name;
  $("banked").textContent = money(p.banked);
  $("carried").textContent = money(value(p));
  $("bag-slots").replaceChildren(
    ...Array.from({ length: 12 }, (_, i) => {
      const el = document.createElement("i");
      el.className = i < load(p) ? "full" : "";
      return el;
    }),
  );
  const root = $("standings");
  root.replaceChildren();
  for (const q of [...state.players].sort((a, b) => b.banked - a.banked)) {
    const row = document.createElement("div"),
      dot = document.createElement("i"),
      name = document.createElement("span"),
      score = document.createElement("b");
    row.className = "standing";
    dot.style.background = q.color;
    name.textContent = q.id === me ? "YOU" : q.name;
    score.textContent = money(q.banked);
    row.append(dot, name, score);
    root.append(row);
  }
  if (state.phase === "results") {
    const signature = state.code + state.round;
    if (resultKey !== signature) {
      resultKey = signature;
      const win = state.results[0],
        self = state.results.find((p) => p.id === me);
      $("result-title").textContent = win?.banked
        ? win.id === me
          ? "Clean getaway."
          : `${win.name} takes the score.`
        : "Empty pockets.";
      $("result-personal").textContent =
        `You banked ${money(self?.banked || 0)}${self?.unbanked ? " · " + money(self.unbanked) + " left in the bag" : ""}`;
      if ((self?.banked || 0) > best) {
        best = self.banked;
        save();
        $("record").textContent = "BEST HAUL " + money(best);
      }
      const root = $("result-list");
      root.replaceChildren();
      state.results.forEach((q, i) => {
        const row = document.createElement("div"),
          rank = document.createElement("small"),
          dot = document.createElement("i"),
          name = document.createElement("span"),
          score = document.createElement("strong");
        row.className = "result-row" + (q.id === me ? " you" : "");
        rank.textContent = String(i + 1).padStart(2, "0");
        dot.style.background = q.color;
        name.textContent = q.name + (q.id === me ? " · YOU" : "");
        score.textContent = money(q.banked);
        row.append(rank, dot, name, score);
        root.append(row);
      });
    }
    $("again").hidden = state.host !== me;
  }
}
function effect(e) {
  if (e.type === "pickup") {
    effects.push({ ...e, born: performance.now(), life: 500 });
    if (e.player === me) sound("pickup");
  }
  if (e.type === "bank") {
    effects.push({ ...e, born: performance.now(), life: 1000 });
    if (e.player === me) {
      sound("bank");
      notices.push({
        text: "BANKED " + money(e.amount),
        until: performance.now() + 2000,
      });
    }
  }
  if (e.type === "hit") {
    effects.push({ ...e, born: performance.now(), life: 450 });
    if (e.player === me) {
      sound("hit");
      if (e.lost)
        notices.push({
          text: money(e.lost) + " dropped",
          until: performance.now() + 1500,
        });
    }
  }
  if (e.type === "vault") {
    sound("vault");
    notices.push({
      text: "VAULT OPEN · THE CROWN IS UP FOR GRABS",
      until: performance.now() + 3000,
    });
  }
  if (e.type === "alarm")
    notices.push({
      text: "ALARM TRIGGERED · REINFORCEMENTS INBOUND",
      until: performance.now() + 3500,
    });
  if (e.type === "guard")
    effects.push({ ...e, born: performance.now(), life: 600 });
  if (effects.length > 80) effects.splice(0, effects.length - 80);
  if (notices.length > 4) notices.shift();
}
function remote(p, kind, time) {
  let a = snapshots[0],
    b = snapshots.at(-1);
  for (let i = 1; i < snapshots.length; i++)
    if (snapshots[i].time >= time) {
      a = snapshots[i - 1];
      b = snapshots[i];
      break;
    }
  const A = a?.[kind].find((q) => q.id === p.id),
    B = b?.[kind].find((q) => q.id === p.id);
  if (!A || !B || dist(A, B) > 180) return p;
  const f = clamp((time - a.time) / (b.time - a.time || 1), 0, 1);
  return { ...p, x: A.x + (B.x - A.x) * f, y: A.y + (B.y - A.y) * f };
}
function predict() {
  if (!inGame || !state || !predicted) return;
  const c = { s: ++seq, ...input(), d: dashLatch };
  dashLatch = false;
  pending.push(c);
  if (pending.length > 180) pending.shift();
  if (state.phase === "playing") {
    const was = predicted.dashUntil;
    move(predicted, c, TICK, MAPS[state.map], serverTime());
    if (predicted.dashUntil > was) sound("dash");
  }
  if (c.d) flush();
}
function drawEffect(e, now) {
  const f = clamp((now - e.born) / e.life, 0, 1);
  ctx.save();
  ctx.globalAlpha = 1 - f;
  if (e.type === "pickup") {
    ctx.fillStyle = e.kind === "gem" ? "#9ce2e4" : "#e5d18b";
    ctx.font = "bold 12px ui-monospace,monospace";
    ctx.textAlign = "center";
    ctx.fillText("+" + e.value, e.x, e.y - 15 - f * 35);
  } else if (e.type === "bank") {
    ctx.strokeStyle = "#aad9a7";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(e.x, e.y, 25 + f * 60, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#d5e8b1";
    ctx.font = "bold 17px system-ui";
    ctx.textAlign = "center";
    ctx.fillText("+" + money(e.amount), e.x, e.y - 35 - f * 45);
  } else {
    ctx.strokeStyle = e.type === "hit" ? "#edb582" : "#9bd4d1";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(e.x, e.y, 12 + f * 40, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      ctx.fillStyle = "#e7ce88";
      ctx.fillRect(
        e.x + Math.cos(a) * f * 40,
        e.y + Math.sin(a) * f * 40,
        3,
        3,
      );
    }
  }
  ctx.restore();
}
function render(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  acc += dt;
  while (acc >= TICK) {
    predict();
    acc -= TICK;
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
  ctx.fillStyle = "#101d24";
  ctx.fillRect(0, 0, w, h);
  const t = serverTime(),
    mapIndex = state?.map || 0,
    map = MAPS[mapIndex],
    playing = state && ["playing", "countdown"].includes(state.phase);
  correction.x *= Math.exp(-24 * dt);
  correction.y *= Math.exp(-24 * dt);
  const local = predicted
      ? {
          ...predicted,
          x: predicted.x + correction.x,
          y: predicted.y + correction.y,
        }
      : null,
    zoom = playing
      ? clamp(Math.min(w / 1190, h / 810), 0.7, 1.18)
      : clamp(Math.max(w / 1400, h / 970), 0.7, 1.3),
    goal =
      playing && local
        ? {
            x:
              w / zoom >= W
                ? W / 2
                : clamp(local.x, w / zoom / 2, W - w / zoom / 2),
            y:
              h / zoom >= H
                ? H / 2
                : clamp(local.y, h / zoom / 2, H - h / zoom / 2),
          }
        : { x: 920, y: 480 };
  camera.x += (goal.x - camera.x) * (1 - Math.exp(-8 * dt));
  camera.y += (goal.y - camera.y) * (1 - Math.exp(-8 * dt));
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-camera.x, -camera.y);
  art.floor(mapIndex);
  art.van(map, t);
  art.vault(map, state, t);
  if (state && playing)
    art.lasers(map, Math.max(0, t - (state.started ?? t)), state.alarm);
  const guards = (
    state?.guards || [
      {
        id: "demo",
        x: 1030 + Math.sin(t * 0.15) * 110,
        y: 360,
        angle: Math.PI * 0.7,
        stunUntil: 0,
      },
    ]
  ).map((g) => (state ? remote(g, "guards", t - 0.055) : g));
  for (const g of guards) art.cone(g, t, map, state?.alarm);
  for (const l of state?.loot || [
    { x: 940, y: 410, kind: "gem" },
    { x: 1050, y: 500, kind: "cash" },
    { x: 1150, y: 610, kind: "gem" },
    { x: 900, y: 650, kind: "cash" },
  ])
    art.loot(l, t);
  const actors = [];
  for (const p of state?.players || [
    {
      id: "demo1",
      x: 980,
      y: 610,
      fx: -0.6,
      fy: -0.8,
      vx: 0,
      vy: 0,
      color: COLORS[0],
      bag: [],
      stunUntil: 0,
    },
    {
      id: "demo2",
      x: 1150,
      y: 420,
      fx: 0.8,
      fy: 0.4,
      vx: 0,
      vy: 0,
      color: COLORS[1],
      bag: [],
      stunUntil: 0,
    },
  ]) {
    const draw =
      p.id === me && local
        ? local
        : state
          ? remote(p, "players", t - 0.055)
          : p;
    if (
      draw.dashUntil > t &&
      trails.every((q) => q.id !== draw.id || now - q.born > 35)
    )
      trails.push({
        id: draw.id,
        x: draw.x,
        y: draw.y,
        color: draw.color,
        born: now,
      });
    actors.push({
      y: draw.y,
      draw: () => {
        art.character(draw, t, p.id === me);
        if (draw.bag?.some((l) => l.kind === "crown"))
          art.loot({ x: draw.x, y: draw.y - 47, kind: "crown" }, t);
        ctx.font = "9px ui-sans-serif,system-ui";
        ctx.textAlign = "center";
        ctx.fillStyle = p.id === me ? "#f6dfab" : "#d4e1c1";
        ctx.fillText(p.id === me ? "YOU" : p.name || "", draw.x, draw.y - 42);
      },
    });
  }
  for (const g of guards)
    actors.push({ y: g.y, draw: () => art.character(g, t, false, true) });
  for (const o of map.obstacles)
    actors.push({ y: o.y + o.h / 2, draw: () => art.prop(o, mapIndex) });
  trails = trails.filter((p) => now - p.born < 210).slice(-40);
  for (const p of trails) {
    ctx.globalAlpha = (1 - (now - p.born) / 210) * 0.2;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 19, 15, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  actors.sort((a, b) => a.y - b.y);
  for (const a of actors) a.draw();
  effects = effects.filter((e) => now - e.born < e.life);
  for (const e of effects) drawEffect(e, now);
  ctx.restore();
  if (playing && local) {
    const pin = (target, label, color) => {
      const sx = w / 2 + (target.x - camera.x) * zoom,
        sy = h / 2 + (target.y - camera.y) * zoom;
      if (sx > 45 && sx < w - 45 && sy > 110 && sy < h - 135) return;
      const x = clamp(sx, 65, w - 65),
        y = clamp(sy, 125, h - 155),
        angle = Math.atan2(sy - y, sx - x);
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = "#122932ed";
      ctx.strokeStyle = color + "99";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(-35, -15, 70, 30, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.font = "bold 9px ui-sans-serif,system-ui";
      ctx.textAlign = "center";
      ctx.fillText(label, -6, 3);
      ctx.translate(23, 0);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(5, 0);
      ctx.lineTo(-3, -4);
      ctx.lineTo(-3, 4);
      ctx.fill();
      ctx.restore();
    };
    if (value(local) > 0) pin(map.van, "VAN", "#a9d8b5");
    const crown =
      state.loot.find((l) => l.kind === "crown") ||
      state.players.find((p) => p.bag.some((l) => l.kind === "crown"));
    if (crown && crown.id !== me) pin(crown, "CROWN", "#efc16f");
    else if (!state.vault.open && t - (state.started ?? t) > 20)
      pin(map.vault, "VAULT", "#efc16f");
  }
  if (state) {
    const p = state.players.find((p) => p.id === me),
      remaining = Math.max(0, state.ends - t),
      elapsed = t - (state.started ?? t);
    $("timer").textContent =
      state.phase === "countdown"
        ? "1:30"
        : `${Math.floor(Math.ceil(remaining) / 60)}:${String(Math.ceil(remaining) % 60).padStart(2, "0")}`;
    $("alarm-label").textContent = state.alarm
      ? "ALARM · EXTRA SECURITY"
      : remaining < 20
        ? "LAST CALL · BANK YOUR LOOT"
        : "SECURITY PATROL";
    $("timer").parentElement.classList.toggle(
      "danger",
      state.alarm || remaining < 20,
    );
    const countdown =
      state.phase === "countdown"
        ? Math.max(1, Math.ceil(remaining))
        : state.phase === "playing" && elapsed < 0.5
          ? "GO"
          : null;
    $("countdown").hidden = countdown === null;
    $("countdown").textContent = countdown || "";
    const dashLeft = Math.max(0, (local?.dashReady || 0) - t);
    $("dash").disabled =
      state.phase !== "playing" || dashLeft > 0 || p?.stunUntil > t;
    $("dash-state").textContent =
      dashLeft > 0 ? dashLeft.toFixed(1) + "s" : "READY";
    $("dash-fill").style.width = (1 - dashLeft / 2.4) * 100 + "%";
    const nearVan = local && dist(local, map.van) < 85,
      nearVault = local && dist(local, map.vault) < 86,
      bank = nearVan && value(p || {}) > 0,
      crack = nearVault && !state.vault.open && elapsed > 20,
      can = bank || crack;
    $("interact").hidden = !can || state.phase !== "playing";
    $("interact-text").textContent = bank
      ? "BANK " + money(value(p))
      : "CRACK SAFE";
    $("interact-fill").style.width =
      (bank ? (p.bankProgress || 0) / 0.4 : state.vault.progress / 1.4) * 100 +
      "%";
    $("hint").textContent =
      load(p || {}) >= 12
        ? "BAG FULL · GET TO THE VAN"
        : value(p || {}) && nearVan
          ? "HOLD " + key(binds.interact) + " TO BANK YOUR HAUL"
          : nearVault && !state.vault.open && elapsed <= 20
            ? "VAULT UNLOCKS IN " + Math.max(0, Math.ceil(20 - elapsed)) + "s"
            : "";
    if (state.phase === "results")
      $("next-round").textContent =
        "Next heist in " + Math.ceil(remaining) + "s";
    notices = notices.filter((n) => n.until > now);
    const signature = notices.map((n) => n.text).join("|");
    if ($("notices").dataset.key !== signature) {
      $("notices").dataset.key = signature;
      $("notices").replaceChildren(
        ...notices.map((n) => {
          const d = document.createElement("div");
          d.className = "notice";
          d.textContent = n.text;
          return d;
        }),
      );
    }
  }
  if (now > toastUntil) $("toast").textContent = "";
  requestAnimationFrame(render);
}
$("play").disabled = true;
renderBindings();
connect();
loadAssets().catch(() =>
  toast("Some artwork could not load. Reload to try again."),
);
requestAnimationFrame(render);
