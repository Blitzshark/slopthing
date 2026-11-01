import { loadAssets } from "./assets.js";
import { SceneView } from "./scene.js";
import { ITEMS, AVATARS, POWERS } from "./catalog.js";
const $ = (id) => document.getElementById(id),
  canvas = $("world"),
  view = new SceneView(canvas),
  keys = new Set();
let ready = false,
  avatar = localStorage.getItem("bb-avatar") || "blob_bird",
  low = localStorage.getItem("bb-low") === "true",
  muted = localStorage.getItem("bb-muted") === "true",
  socket = null,
  state = null,
  id = null,
  yaw = 0,
  pitch = -0.08,
  last = performance.now(),
  sent = 0,
  drag = null,
  unread = 0,
  audio = null,
  toastUntil = 0,
  clickAt = 0;
const pointer = { x: 0, y: 0 };
if (!AVATARS[avatar]) avatar = "blob_bird";
view.quality(low);
$("name").value = localStorage.getItem("bb-name") || "";
function syncSettings() {
  for (const id of ["graphics", "gameGraphics"])
    $(id).textContent = "Graphics · " + (low ? "Low" : "High");
  for (const id of ["audio", "gameAudio"])
    $(id).textContent = "Sound · " + (muted ? "Off" : "On");
}
function graphics() {
  low = !low;
  localStorage.setItem("bb-low", low);
  view.quality(low);
  syncSettings();
}
function soundSetting() {
  muted = !muted;
  localStorage.setItem("bb-muted", muted);
  syncSettings();
}
for (const x of ["graphics", "gameGraphics"]) $(x).onclick = graphics;
for (const x of ["audio", "gameAudio"]) $(x).onclick = soundSetting;
syncSettings();
function choose() {
  const options = Object.entries(AVATARS).map(([key, d]) => {
    const b = document.createElement("button");
    b.className = "avatar-option" + (key === avatar ? " selected" : "");
    b.dataset.avatar = key;
    const chip = document.createElement("span");
    chip.className = "chip";
    chip.style.background = "#" + d.color.toString(16).padStart(6, "0");
    b.append(chip, document.createTextNode(d.name));
    b.onclick = () => {
      avatar = key;
      localStorage.setItem("bb-avatar", avatar);
      choose();
    };
    return b;
  });
  $("avatars").replaceChildren(...options);
}
choose();
loadAssets(
  (p) =>
    ($("play").textContent = "Preparing objects " + Math.round(p * 100) + "%"),
)
  .then(() => {
    ready = true;
    $("play").disabled = false;
    $("play").textContent = "Enter sandbox →";
  })
  .catch((e) => {
    console.error(e);
    $("notice").textContent = "Could not load the models. Reload to try again.";
  });
function self() {
  return state?.players.find((p) => p.id === id);
}
function send(m) {
  if (socket?.readyState === 1) socket.send(JSON.stringify(m));
}
function targetData() {
  const t = view.target;
  return t ? { target: t.id, targetType: t.type } : {};
}
function act(action, extra = {}) {
  send({ type: "action", action, ...targetData(), ...extra });
}
function toast(message, seconds = 3) {
  $("toast").textContent = message;
  toastUntil = performance.now() + seconds * 1000;
}
function audioEvent(e) {
  if (muted || !audio || audio.state !== "running") return;
  const p = self();
  if (!p) return;
  const body = p.possessed
    ? state.items.find((o) => o.id === p.possessed)?.pose
    : p.parts[0];
  if (!body) return;
  const dist = Math.hypot(
    body[0] - (e.x || 0),
    body[1] - (e.y || 0),
    body[2] - (e.z || 0),
  );
  if (dist > 24) return;
  const tones = {
    impact: 80,
    possess: 560,
    burst: 110,
    launch: 320,
    throw: 180,
    coins: 920,
    float: 420,
    respawn: 500,
  };
  if (!tones[e.type]) return;
  const osc = audio.createOscillator(),
    gain = audio.createGain(),
    pan = audio.createStereoPanner();
  osc.type = e.type === "impact" ? "triangle" : "sine";
  osc.frequency.setValueAtTime(
    tones[e.type] + (e.type === "impact" ? Math.random() * 50 : 0),
    audio.currentTime,
  );
  osc.frequency.exponentialRampToValueAtTime(
    tones[e.type] * (e.type === "possess" ? 1.7 : 0.4),
    audio.currentTime + 0.17,
  );
  gain.gain.setValueAtTime(
    Math.min(0.12, e.type === "impact" ? 0.04 + e.power * 0.002 : 0.07) *
      Math.max(0, 1 - dist / 24),
    audio.currentTime,
  );
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.2);
  pan.pan.value = Math.max(-0.8, Math.min(0.8, ((e.x || 0) - body[0]) * 0.05));
  osc.connect(gain);
  gain.connect(pan);
  pan.connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + 0.22);
}
function chatEvent(e) {
  const row = document.createElement("div");
  row.className = "message";
  const name = document.createElement("b");
  name.textContent = e.name;
  row.append(name, document.createTextNode(e.message));
  $("messages").append(row);
  while ($("messages").children.length > 60) $("messages").firstChild.remove();
  $("messages").scrollTop = $("messages").scrollHeight;
  if ($("chat").hidden) {
    unread++;
    $("unread").textContent = unread;
    $("unread").hidden = false;
  }
}
function leave() {
  const old = socket;
  socket = null;
  old?.close();
  state = null;
  id = null;
  keys.clear();
  view.clearSession();
  document.exitPointerLock?.();
  $("menu").hidden = false;
  $("hud").hidden = true;
  $("touch").hidden = true;
  $("settings").hidden = true;
  $("chat").hidden = true;
  $("play").disabled = false;
  document.body.classList.remove("playing");
}
$("leave").onclick = leave;
$("play").onclick = () => {
  if (!ready || socket) return;
  audio ||= new (window.AudioContext || window.webkitAudioContext)();
  audio.resume();
  $("play").disabled = true;
  $("notice").textContent = "Connecting…";
  localStorage.setItem("bb-name", $("name").value);
  socket = new WebSocket(
    (location.protocol === "https:" ? "wss://" : "ws://") + location.host,
  );
  const ws = socket;
  ws.onopen = () => {
    if (socket !== ws) return;
    send({
      type: "join",
      name: $("name").value,
      avatar,
      room: $("room").value.trim().toUpperCase(),
      private: $("private").checked,
    });
  };
  ws.onmessage = (e) => {
    if (socket !== ws) return;
    const m = JSON.parse(e.data);
    if (m.type === "joined") {
      id = m.id;
      $("menu").hidden = true;
      $("hud").hidden = false;
      $("touch").hidden = false;
      $("notice").textContent = "";
      document.body.classList.add("playing");
      toast("E · Possess   G · Grab   R · Ragdoll   V · Camera", 6);
    }
    if (m.type === "state") {
      const changed =
          state && (state.mapId !== m.mapId || state.seed !== m.seed),
        waveChanged = state && state.wave !== m.wave;
      state = m;
      state.receivedAt = performance.now() / 1000;
      for (const event of m.events || []) {
        if (event.type === "chat") chatEvent(event);
        else {
          view.effects.event(event);
          audioEvent(event);
        }
      }
      if (changed) {
        view.height = NaN;
        toast("New map · " + state.mapName, 4);
      } else if (waveChanged) toast("Fresh objects have arrived", 3);
      hud();
    }
    if (m.type === "error") {
      if (!id) {
        $("notice").textContent = m.message;
        ws.close();
        socket = null;
        $("play").disabled = false;
      } else toast(m.message);
    }
  };
  ws.onclose = () => {
    if (socket !== ws) return;
    if (id) {
      leave();
      $("notice").textContent = "Disconnected. You can join again.";
    } else {
      socket = null;
      $("play").disabled = false;
      if (!$("notice").textContent)
        $("notice").textContent = "Could not connect. Please try again.";
    }
  };
  ws.onerror = () => {
    if (socket !== ws) return;
    if (!id) $("notice").textContent = "Connection failed. Please try again.";
  };
};
function chatToggle() {
  document.exitPointerLock?.();
  $("chat").hidden = !$("chat").hidden;
  if (!$("chat").hidden) {
    unread = 0;
    $("unread").hidden = true;
    $("chatInput").focus();
  }
}
$("chatToggle").onclick = chatToggle;
$("chatForm").onsubmit = (e) => {
  e.preventDefault();
  if ($("chatInput").value.trim())
    send({ type: "chat", message: $("chatInput").value });
  $("chatInput").value = "";
};
$("settingsToggle").onclick = () => {
  document.exitPointerLock?.();
  $("settings").hidden = !$("settings").hidden;
};
$("closeSettings").onclick = () => ($("settings").hidden = true);
$("changeMap").onclick = () => {
  act("map");
  $("settings").hidden = true;
};
$("roomCode").onclick = async () => {
  try {
    await navigator.clipboard.writeText(state.code);
    toast("Room code copied · " + state.code);
  } catch {
    toast("Room code · " + state.code, 6);
  }
};
function trigger(code) {
  if (!state) return;
  if (code === "KeyV") {
    view.first = !view.first;
    return;
  }
  if (code === "Tab") {
    if (document.pointerLockElement) document.exitPointerLock();
    else canvas.requestPointerLock?.();
    return;
  }
  if (code === "Enter") {
    if ($("chat").hidden) chatToggle();
    return;
  }
  const map = {
    KeyE: "possess",
    KeyG: "grab",
    KeyQ: "power",
    KeyR: "ragdoll",
    KeyF: "home",
    Space: "jump",
  };
  if (map[code]) act(map[code]);
}
window.addEventListener("keydown", (e) => {
  if (!state || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
  if (
    [
      "Space",
      "Tab",
      "ArrowUp",
      "ArrowDown",
      "ArrowLeft",
      "ArrowRight",
    ].includes(e.code)
  )
    e.preventDefault();
  if (!keys.has(e.code)) trigger(e.code);
  keys.add(e.code);
});
window.addEventListener("keyup", (e) => keys.delete(e.code));
window.addEventListener("blur", () => {
  keys.clear();
  drag = null;
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    keys.clear();
    drag = null;
  }
});
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.addEventListener("pointerdown", (e) => {
  if (!state) return;
  if (e.pointerType === "touch") {
    drag = { x: e.clientX, y: e.clientY, touch: true };
    canvas.setPointerCapture(e.pointerId);
  } else if (e.button === 2) {
    drag = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  } else if (e.button === 0) {
    if (document.pointerLockElement === canvas) {
      act("throw");
      clickAt = performance.now();
    } else canvas.requestPointerLock?.();
  }
});
canvas.addEventListener("pointermove", (e) => {
  if (e.pointerType === "touch" && drag) {
    yaw -= (e.clientX - drag.x) * 0.005;
    pitch = Math.max(
      -1.15,
      Math.min(1.15, pitch - (e.clientY - drag.y) * 0.005),
    );
    drag = { x: e.clientX, y: e.clientY, touch: true };
  } else if (document.pointerLockElement === canvas) {
    yaw -= e.movementX * 0.0025;
    pitch = Math.max(-1.15, Math.min(1.15, pitch - e.movementY * 0.0025));
  } else {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    if (drag) {
      yaw -= (e.clientX - drag.x) * 0.004;
      pitch = Math.max(
        -1.15,
        Math.min(1.15, pitch - (e.clientY - drag.y) * 0.004),
      );
      drag = { x: e.clientX, y: e.clientY };
    }
  }
});
canvas.addEventListener("pointerup", () => (drag = null));
canvas.addEventListener("pointercancel", () => (drag = null));
for (const b of document.querySelectorAll("#touch button")) {
  b.onpointerdown = (e) => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    if (b.dataset.key) {
      keys.add(b.dataset.key);
      trigger(b.dataset.key);
    } else act(b.dataset.action);
  };
  b.onpointerup = b.onpointercancel = () => keys.delete(b.dataset.key);
}
function hud() {
  const p = self();
  if (!p) return;
  $("mapName").textContent = state.mapName;
  $("wave").textContent = "WAVE " + state.wave;
  $("clearTimer").textContent =
    "New objects in " + Math.ceil(state.nextWaveIn) + "s";
  const mapTime = Math.ceil(state.nextMapIn);
  $("mapTimer").textContent =
    "Map " +
    Math.floor(mapTime / 60) +
    ":" +
    String(mapTime % 60).padStart(2, "0");
  $("roomCode").textContent =
    "ROOM " + state.code + " · " + state.players.length + "/8";
  const object = state.items.find((o) => o.id === p.possessed),
    d = object && ITEMS[object.asset];
  $("bodyName").textContent = d ? d.name : AVATARS[p.avatar].name;
  $("bodyStatus").textContent = p.ragdoll
    ? "Ragdoll · R to get up"
    : p.holding
      ? "Holding something · Click to throw"
      : d
        ? "E to return to your creature"
        : "Borrow any nearby object";
  $("powerStatus").textContent = d
    ? "Q · " +
      POWERS[d.power] +
      (p.cooldown > 0 ? " · " + Math.ceil(p.cooldown) + "s" : " · Ready")
    : "R · Ragdoll     G · Grab";
  $("changeMap").hidden = state.players[0]?.id !== id;
  $("changeMap").disabled = state.mapCanChangeIn > 0;
  $("changeMap").textContent =
    state.mapCanChangeIn > 0
      ? "Next random map · " + Math.ceil(state.mapCanChangeIn) + "s"
      : "Next random map";
  if (state.nextWaveIn < 10)
    $("clearTimer").textContent =
      "Clearing all objects · " + Math.ceil(state.nextWaveIn) + "s";
}
window.addEventListener("resize", () => view.resize());
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.07, (now - last) / 1000);
  last = now;
  if (toastUntil && now > toastUntil) {
    $("toast").textContent = "";
    toastUntil = 0;
  }
  if (!ready) return;
  if (!state) {
    view.preview(avatar, dt, now / 1000);
    return;
  }
  if (now - sent > 40) {
    sent = now;
    send({
      type: "input",
      forward:
        (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0) -
        (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0),
      strafe:
        (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) -
        (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0),
      sprint: keys.has("ShiftLeft") || keys.has("ShiftRight"),
      yaw,
      pitch,
    });
  }
  const centered =
    document.pointerLockElement === canvas ||
    matchMedia("(pointer:coarse)").matches;
  view.update(state, id, yaw, pitch, dt, centered ? { x: 0, y: 0 } : pointer);
  const t = view.target,
    p = self();
  let prompt = "";
  if (t) {
    const o = state.items.find((o) => o.id === t.id);
    if (o) {
      prompt =
        ITEMS[o.asset].name +
        "\n" +
        (o.owner
          ? "Occupied"
          : p?.possessed
            ? "G · Grab   Click · Push"
            : "E · Possess   G · Grab   Click · Push");
    } else {
      const q = state.players.find((q) => q.id === t.id);
      if (q) prompt = q.name + "\nG · Grab   Click · Push";
    }
  } else if (p?.holding) prompt = "Click to throw · G to drop";
  $("targetPrompt").textContent = prompt;
}
requestAnimationFrame(frame);
