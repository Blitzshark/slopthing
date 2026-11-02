import { loadAssets } from "./assets.js";
import { SceneView } from "./scene.js";
import { makeMap, GUNS } from "./hunt-world.js";
const $ = (s) => document.querySelector(s),
  canvas = $("#world"),
  keys = new Set();
let view,
  ws,
  state,
  id,
  mode = "props",
  yaw = 0,
  pitch = 0,
  third = false,
  ads = false,
  last = performance.now(),
  inputAt = 0,
  noticeUntil = 0,
  profile = { coins: 0, unlocks: ["pistol"], wins: 0 },
  weapon = localStorage.getItem("hideout-weapon") || "pistol",
  touch = matchMedia("(pointer:coarse)").matches,
  drag = null;
if (touch) document.body.classList.add("touch");
$("#name").value = localStorage.getItem("hideout-name") || "";
const send = (m) => {
  if (ws?.readyState === 1) ws.send(JSON.stringify(m));
};
const action = (name, extra = {}) =>
  send({ type: "action", action: name, yaw, pitch, ...extra });
function showNotice(text) {
  $("#notice").textContent = text;
  noticeUntil = performance.now() + 4000;
}
function me() {
  return state?.players.find((p) => p.id === id);
}
function updateProfile(p) {
  if (!p) return;
  const changed = profile.token !== p.token;
  profile = p;
  if (changed) {
    localStorage.setItem("hideout-save", p.token);
    renderShop();
  }
}
function renderShop() {
  $("#balance").textContent = `${profile.coins} credits · ${profile.wins} wins`;
  $("#guns").replaceChildren();
  for (const [key, g] of Object.entries(GUNS)) {
    const row = document.createElement("div"),
      label = document.createElement("b"),
      button = document.createElement("button");
    label.textContent = g.label;
    const unlocked = profile.unlocks.includes(key);
    button.textContent =
      weapon === key ? "Equipped" : unlocked ? "Equip" : `${g.cost} credits`;
    button.disabled = !unlocked && profile.coins < g.cost;
    button.onclick = () => {
      if (!ws || ws.readyState !== 1) return;
      if (state) action("buy", { weapon: key });
      else send({ type: "buy", weapon: key });
      if (unlocked || profile.coins >= g.cost) {
        weapon = key;
        localStorage.setItem("hideout-weapon", key);
        renderShop();
      }
    };
    const detail = document.createElement("small");
    detail.className = "gunDetail";
    detail.textContent = `${g.type.toUpperCase()} · ${g.range} m · One guess per shot`;
    row.append(label, button, detail);
    $("#guns").append(row);
  }
}
async function join(options = {}) {
  if (!view) return;
  $("#error").textContent = "";
  ws?.close();
  state = null;
  keys.clear();
  const socket = new WebSocket(
    `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}`,
  );
  ws = socket;
  socket.onopen = () => {
    if (ws !== socket) return;
    send({
      type: "join",
      name: $("#name").value,
      mode,
      weapon,
      token: localStorage.getItem("hideout-save"),
      ...options,
    });
  };
  socket.onmessage = (e) => {
    if (ws !== socket) return;
    const m = JSON.parse(e.data);
    if (m.type === "profile") {
      updateProfile(m.profile);
      return;
    }
    if (m.type === "error") {
      $("#error").textContent = m.message;
      showNotice(m.message);
      if (!state) {
        socket.close();
        $("#menu").classList.remove("hidden");
      }
      return;
    }
    if (m.type === "joined") {
      id = m.id;
      updateProfile(m.profile);
      $("#menu").classList.add("hidden");
      $("#shop").classList.add("hidden");
      $("#hud").classList.remove("hidden");
      $("#vignette").classList.add("hidden");
      localStorage.setItem("hideout-name", $("#name").value);
      return;
    }
    if (m.type === "state") {
      const oldPhase = state?.phase,
        oldHunter = state?.hunter;
      state = m;
      updateProfile(m.profile);
      if (
        (m.phase === "hide" && oldPhase !== "hide") ||
        (m.phase === "hunt" && oldPhase === "hide")
      ) {
        yaw = 0;
        pitch = 0;
        ads = false;
      }
      if (oldHunter !== m.hunter) third = false;
      view.stateUpdate(m, id);
      for (const event of m.events || []) {
        if (event.type === "notice") showNotice(event.text);
        if (event.type === "found") showNotice(`${event.name} was found.`);
        if (event.type === "launch") sound(false);
        if (event.type === "explosion") sound(event.hit);
        if (event.type === "shot") {
          if (event.owner === id) {
            view.hands.update(
              { ...me(), lastShot: m.time, ads },
              m.time,
              0,
              view.camera.aspect,
            );
          }
          sound(event.hit);
        }
      }
      hud();
    }
  };
  socket.onclose = () => {
    if (ws !== socket) return;
    if (state) {
      leave();
      $("#error").textContent = "Disconnected. Join again to reconnect.";
    } else $("#error").textContent ||= "Connection closed. Please try again.";
  };
  socket.onerror = () => {
    $("#error").textContent = "Could not connect to the game server.";
  };
}
function connectLobby() {
  const socket = new WebSocket(
    `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}`,
  );
  ws = socket;
  socket.onopen = () => {
    if (ws === socket)
      send({ type: "profile", token: localStorage.getItem("hideout-save") });
  };
  socket.onmessage = (e) => {
    if (ws !== socket) return;
    const m = JSON.parse(e.data);
    if (m.type === "profile") updateProfile(m.profile);
    if (m.type === "error") $("#error").textContent = m.message;
  };
  socket.onerror = () => {};
}
function leave() {
  const socket = ws;
  ws = null;
  socket?.close();
  state = null;
  id = null;
  keys.clear();
  document.exitPointerLock?.();
  $("#hud").classList.add("hidden");
  $("#menu").classList.remove("hidden");
  $("#shop").classList.add("hidden");
  $("#vignette").classList.remove("hidden");
  view.state = null;
  view.map(makeMap(123));
  connectLobby();
  for (const e of view.entities.values()) e.root.visible = false;
  for (const o of makeMap(123).objects) view.place(o, o.id);
}
function hud() {
  const p = me();
  if (!p) return;
  const remaining = state.counts.hidden;
  $("#phase").textContent = {
    waiting: "ASSEMBLING",
    hide: "HIDING TIME",
    hunt: "THE HUNT",
    results: "ROUND COMPLETE",
  }[state.phase];
  $("#mapName").textContent =
    `${state.map.name} · ${state.mode === "animals" ? "Animal Instinct" : "Prop Hunt"} · Round ${state.round}`;
  const seconds = Math.max(0, Math.ceil(state.endsAt - state.time));
  $("#timer").textContent =
    `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  $("#room").textContent = `ROOM ${state.code}`;
  $("#role").textContent =
    p.role === "hunter"
      ? "HUNTER"
      : !p.alive
        ? "SPECTATING"
        : state.mode === "animals"
          ? "ANIMAL"
          : "DISGUISED";
  $("#status").textContent =
    p.role === "hunter"
      ? GUNS[p.weapon]?.label
      : !p.alive
        ? "Watch the hunt"
        : `${p.kind
            .replace(/^(farm_|bb_)/, "")
            .replace("whitehorse", "white horse")
            .replace("shibainu", "shiba inu")
            .replaceAll(
              "_",
              " ",
            )} · ${Math.round(p.scale * 100)}%${p.locked ? " · Locked" : ""}`;
  $("#inventory").textContent =
    p.role === "hunter"
      ? `${state.guesses} guesses remaining${["waiting", "hide", "results"].includes(state.phase) ? " · Armory" : ""}`
      : "Q / E Rotate · + / − Resize · F Change · R Lock";
  $("#remaining").textContent =
    `${remaining} hidden · ${state.counts.human} players · ${state.counts.bots} bots`;
  $("#result").classList.toggle("hidden", state.phase !== "results");
  $("#result").textContent =
    state.winner === "hunter" ? "HUNTER WINS" : "HIDDEN PLAYERS WIN";
  $("#crosshair").classList.toggle("hidden", p.role !== "hunter" || !p.alive);
  $("#hint").textContent =
    state.phase === "waiting"
      ? `Random hunter · 1 in ${state.counts.total} chance · Share the room code to invite friends`
      : "WASD Move · Click to capture mouse · Tab Free cursor · V Camera · Controls for help";
  for (const b of document.querySelectorAll(
    '[data-key="KeyQ"],[data-key="KeyE"],[data-key="Equal"],[data-key="Minus"]',
  ))
    b.style.display = p.role === "prop" && p.alive ? "" : "none";
  for (const b of document.querySelectorAll("[data-action]")) {
    const hunter = p.role === "hunter";
    b.style.display =
      ["shoot", "aim"].includes(b.dataset.action) === hunter ? "" : "none";
  }
}
for (const b of document.querySelectorAll("[data-mode]"))
  b.onclick = () => {
    mode = b.dataset.mode;
    document
      .querySelectorAll("[data-mode]")
      .forEach((x) => x.classList.toggle("selected", x === b));
  };
$("#play").onclick = () => join();
$("#private").onclick = () => join({ private: true, fresh: true });
$("#join").onclick = () => {
  const room = $("#code").value.trim().toUpperCase();
  if (!room) {
    $("#error").textContent = "Enter a room code.";
    return;
  }
  join({ room });
};
$("#leave").onclick = leave;
$("#armory").onclick = () => {
  $("#menu").classList.add("hidden");
  $("#shop").classList.remove("hidden");
  renderShop();
};
$("#back").onclick = () => {
  $("#shop").classList.add("hidden");
  $("#menu").classList.remove("hidden");
};
$("#settings").onclick = () => {
  document.exitPointerLock?.();
  keys.clear();
  $("#help").showModal();
};
$("#closeHelp").onclick = () => $("#help").close();
$("#low").onchange = () => {
  view.low($("#low").checked);
  localStorage.setItem("hideout-low", $("#low").checked ? "1" : "0");
};
// Armory is accessible in the waiting/result menu, without leaving the room.
$("#inventory").style.pointerEvents = "auto";
$("#inventory").onclick = () => {
  if (
    state?.phase === "waiting" ||
    state?.phase === "results" ||
    (state?.phase === "hide" && me()?.role === "hunter")
  ) {
    document.exitPointerLock?.();
    keys.clear();
    $("#hud").classList.add("hidden");
    $("#shop").classList.remove("hidden");
    renderShop();
    $("#back").onclick = () => {
      $("#shop").classList.add("hidden");
      if (state) $("#hud").classList.remove("hidden");
      else $("#menu").classList.remove("hidden");
    };
  }
};
addEventListener("keydown", (e) => {
  if (
    !state ||
    ["INPUT", "TEXTAREA"].includes(document.activeElement.tagName) ||
    $("#help").open ||
    !$("#shop").classList.contains("hidden")
  )
    return;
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
  keys.add(e.code);
  if (e.repeat) return;
  if (e.code === "KeyF") action("morph");
  if (e.code === "KeyR") action("lock");
  if (e.code === "KeyV") third = !third;
  if (e.code === "Tab") document.exitPointerLock?.();
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", () => {
  keys.clear();
  drag = null;
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) keys.clear();
});
canvas.addEventListener("click", () => {
  if (!state || touch || !$("#shop").classList.contains("hidden")) return;
  if (document.pointerLockElement !== canvas)
    canvas.requestPointerLock()?.catch(() => {});
});
canvas.addEventListener("mousedown", (e) => {
  if (!state || document.pointerLockElement !== canvas) return;
  if (e.button === 0) action("shoot");
  if (e.button === 2) ads = !ads;
});
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
document.addEventListener("mousemove", (e) => {
  if (document.pointerLockElement === canvas) {
    yaw -= e.movementX * 0.002;
    pitch = Math.max(-1.3, Math.min(1.3, pitch - e.movementY * 0.002));
  }
});
canvas.addEventListener("pointerdown", (e) => {
  if (!touch || !state) return;
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove", (e) => {
  if (drag?.id !== e.pointerId) return;
  yaw -= (e.clientX - drag.x) * 0.006;
  pitch = Math.max(-1.3, Math.min(1.3, pitch - (e.clientY - drag.y) * 0.006));
  drag.x = e.clientX;
  drag.y = e.clientY;
});
canvas.addEventListener("pointerup", () => (drag = null));
canvas.addEventListener("pointercancel", () => (drag = null));
for (const b of document.querySelectorAll("[data-key]")) {
  b.onpointerdown = (e) => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    keys.add(b.dataset.key);
  };
  b.onpointerup = b.onpointercancel = () => keys.delete(b.dataset.key);
}
for (const b of document.querySelectorAll("[data-action]"))
  b.onclick = () => {
    if (b.dataset.action === "aim") ads = !ads;
    else action(b.dataset.action);
  };
let audio;
function sound(hit) {
  try {
    audio ||= new AudioContext();
    audio.resume();
    const o = audio.createOscillator(),
      g = audio.createGain();
    o.type = "triangle";
    o.frequency.setValueAtTime(hit ? 520 : 110, audio.currentTime);
    o.frequency.exponentialRampToValueAtTime(45, audio.currentTime + 0.09);
    g.gain.setValueAtTime(0.12, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.12);
    o.connect(g).connect(audio.destination);
    o.start();
    o.stop(audio.currentTime + 0.13);
  } catch {}
}
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (state && now - inputAt > 50) {
    inputAt = now;
    const key = (...codes) => codes.some((c) => keys.has(c));
    send({
      type: "input",
      x:
        (key("KeyD", "ArrowRight") ? 1 : 0) -
        (key("KeyA", "ArrowLeft") ? 1 : 0),
      z: (key("KeyW", "ArrowUp") ? 1 : 0) - (key("KeyS", "ArrowDown") ? 1 : 0),
      sprint: keys.has("ShiftLeft") || keys.has("ShiftRight"),
      yaw,
      pitch,
      rotate: (key("KeyE") ? 1 : 0) - (key("KeyQ") ? 1 : 0),
      scale:
        (key("Equal", "NumpadAdd") ? 1 : 0) -
        (key("Minus", "NumpadSubtract") ? 1 : 0),
    });
  }
  const player = me();
  $("#scope").classList.toggle(
    "hidden",
    !player ||
      player.role !== "hunter" ||
      !player.alive ||
      !ads ||
      third ||
      GUNS[player.weapon]?.type !== "scope" ||
      state.phase !== "hunt",
  );
  if (now > noticeUntil) $("#notice").textContent = "";
  view?.update(dt, yaw, pitch, third, ads);
  requestAnimationFrame(frame);
}
try {
  await loadAssets();
  view = new SceneView(canvas);
  view.map(makeMap(123));
  const map = makeMap(123);
  for (const o of map.objects) view.place(o, o.id);
  $("#low").checked =
    localStorage.getItem("hideout-low") === "1" ||
    (touch && localStorage.getItem("hideout-low") === null);
  view.low($("#low").checked);
  $("#play").disabled = false;
  $("#private").disabled = false;
  $("#join").disabled = false;
  $("#play").textContent = "Find a match";
  const token = localStorage.getItem("hideout-save");
  if (token) {
    try {
      const p = JSON.parse(
        atob(token.split(".")[0].replaceAll("-", "+").replaceAll("_", "/")),
      );
      profile = { ...profile, ...p };
    } catch {}
  }
  renderShop();
  connectLobby();
  requestAnimationFrame(frame);
} catch (e) {
  $("#error").textContent = "Could not load the models. Refresh to try again.";
  console.error(e);
}
