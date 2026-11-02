import { loadAssets } from "./assets.js";
import { SceneView } from "./scene.js";
import { distance, front, visible } from "./facility-world.js";
const $ = (s) => document.querySelector(s),
  keys = new Set(),
  canvas = $("#world");
let view,
  ws,
  state,
  id,
  arrived = 0,
  last = performance.now(),
  inputAt = 0,
  noticeUntil = 0,
  yaw = 0,
  pitch = 0,
  crouch = false,
  third = false,
  drag = null,
  touch = matchMedia("(pointer:coarse)").matches;
if (touch) document.body.classList.add("touch");
$("#name").value = localStorage.getItem("returned-name") || "";
const me = () => state?.players.find((p) => p.id === id),
  clock = () =>
    state
      ? state.time + Math.min(0.3, (performance.now() - arrived) / 1000)
      : performance.now() / 1000;
const send = (m) => {
  if (ws?.readyState === 1) ws.send(JSON.stringify(m));
};
const action = (name, extra = {}) => {
  wakeAudio();
  send({ type: "action", action: name, yaw, pitch, ...extra });
};
function notice(text) {
  $("#notice").textContent = text;
  noticeUntil = performance.now() + 6000;
}
function leave() {
  const s = ws;
  ws = null;
  s?.close();
  state = null;
  id = null;
  keys.clear();
  crouch = false;
  document.exitPointerLock?.();
  $("#hud").classList.add("hidden");
  $("#menu").classList.remove("hidden");
  $("#shade").classList.remove("hidden");
  $("#names").replaceChildren();
  if (view) {
    view.state = null;
    for (const a of view.actors.values()) {
      a.active = false;
      a.root.visible = false;
    }
  }
}
function join(options = {}) {
  if (!view) return;
  wakeAudio();
  $("#error").textContent = "";
  ws?.close();
  state = null;
  keys.clear();
  const socket = new WebSocket(
    `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}`,
  );
  ws = socket;
  socket.onopen = () => {
    if (ws === socket)
      send({ type: "join", name: $("#name").value, ...options });
  };
  socket.onmessage = (e) => {
    if (ws !== socket) return;
    const m = JSON.parse(e.data);
    if (m.type === "error") {
      $("#error").textContent = m.message;
      notice(m.message);
      if (!state) socket.close();
      return;
    }
    if (m.type === "joined") {
      id = m.id;
      $("#menu").classList.add("hidden");
      $("#hud").classList.remove("hidden");
      $("#shade").classList.add("hidden");
      localStorage.setItem("returned-name", $("#name").value);
      return;
    }
    if (m.type === "state") {
      const phase = state?.phase;
      m.map ||= state?.map;
      state = m;
      arrived = performance.now();
      if (m.phase === "active" && phase !== "active") {
        const self = m.players.find((p) => p.id === id);
        yaw = self?.yaw || 0;
        pitch = 0;
        crouch = false;
        third = false;
      }
      view.stateUpdate(m, id);
      for (const event of m.events || []) {
        if (event.type === "notice") notice(event.text);
        if (event.type === "personal" && event.id === id) notice(event.text);
        if (event.type === "adapt") {
          notice(event.text);
          tone(80, 0.5, 0.05);
        }
        if (event.type === "hurt" && event.id === id) {
          notice("You are hurt. Break its line of sight.");
          tone(55, 0.22, 0.08);
        }
        if (event.type === "pull" && event.id === id) {
          notice(
            event.unlucky
              ? "It found you despite your steady heartbeat. Run."
              : "It dragged you out. Run.",
          );
          tone(45, 0.4, 0.09);
        }
        if (event.type === "escape") notice(`${event.name} reached the exit.`);
        if (event.type === "death") notice(`${event.name} was lost.`);
        if (event.type === "revive")
          notice(`${event.name} is back on their feet.`);
        if (event.type === "repel") tone(160, 0.3, 0.06);
        if (event.type === "beat" && event.id === id)
          tone(event.good ? 270 : 65, 0.09, 0.045);
      }
      hud();
    }
  };
  socket.onclose = () => {
    if (ws !== socket) return;
    const had = !!state;
    leave();
    $("#error").textContent = had
      ? "Connection lost. Rejoin an expedition."
      : $("#error").textContent || "Could not join. Try again.";
  };
  socket.onerror = () =>
    ($("#error").textContent = "Could not reach the expedition server.");
}
function hud() {
  const p = me();
  if (!p) return;
  $("#phase").textContent =
    state.phase === "waiting"
      ? "ASSEMBLING"
      : state.phase === "results"
        ? "EXPEDITION ENDED"
        : p.role === "monster"
          ? "THE CREATURE"
          : "ESCAPE THE ANNEX";
  $("#expedition").textContent =
    `${state.code} · ${state.counts.humans} players / ${state.counts.total - state.counts.humans} bots`;
  $("#power").textContent = `${state.power} / 3`;
  $("#role").textContent = !p.alive
    ? p.escaped
      ? "ESCAPED · SPECTATING"
      : "LOST · SPECTATING"
    : p.down
      ? "DOWNED · CALL FOR HELP"
      : p.role === "monster"
        ? "CREATURE"
        : p.name.toUpperCase();
  $("#healthText").textContent = Math.ceil(p.hp || 0);
  $("#healthBar").style.width = `${p.hp || 0}%`;
  $("#staminaText").textContent = Math.ceil(p.stamina || 0);
  $("#staminaBar").style.width = `${p.stamina || 0}%`;
  $("#vitals").style.opacity = p.alive ? 1 : 0.4;
  $("#team").textContent =
    `${state.counts.alive} still inside · ${state.counts.escaped} escaped`;
  $("#inventory").textContent =
    state.phase === "waiting"
      ? "Roles are assigned when the expedition begins."
      : p.role === "monster"
        ? p.mimicking
          ? "Borrowed face · Attack reveals you"
          : `F · Borrow a face${p.mimicReady > state.time ? " · " + Math.ceil(p.mimicReady - state.time) + "s" : ""}`
        : p.carrying
          ? "POWER CELL · Bring it to the Infirmary console"
          : state.power === 3
            ? "SOUTH EXIT · Leave together"
            : "Find cells: Storage · Biology · Isolation";
  $("#lockerMask").classList.toggle("hidden", !p.hidden);
  $("#crosshair").classList.toggle("hidden", !!p.hidden || !p.alive);
  $("#result").classList.toggle("hidden", state.phase !== "results");
  $("#result").textContent =
    state.winner === "survivors" ? "SOMEONE MADE IT OUT" : "NO ONE CAME BACK";
  $("#evolution").replaceChildren();
  const learned = Object.entries(state.adapt).filter(([, v]) => v);
  if (learned.length) {
    const title = document.createElement("b");
    title.textContent = "IT IS LEARNING";
    $("#evolution").append(title);
    for (const [k] of learned) {
      const line = document.createElement("div");
      line.textContent = {
        cracks: "Crack sight · Lockers are unsafe",
        resistance: "Light resistance · Hold the beam",
        hearing: "Keen hearing · Running carries farther",
      }[k];
      $("#evolution").append(line);
    }
  }
  for (const b of document.querySelectorAll("[data-action]")) {
    const monster = p.role === "monster";
    b.style.display = monster
      ? ["attack", "mimic", "interact"].includes(b.dataset.action)
        ? ""
        : "none"
      : ["attack", "mimic"].includes(b.dataset.action)
        ? "none"
        : "";
  }
}
function prompt(p) {
  if (!p.alive) return "Watching the remaining crew · V changes camera";
  if (p.down) return "A teammate can revive you. Stay alive.";
  if (state.phase === "waiting")
    return "Waiting for other players · Empty roles fill with bots";
  if (p.hidden)
    return state.search?.yours
      ? "Space / Tap · Keep your heartbeat in the band"
      : "E · Leave locker";
  if (p.role === "monster") {
    if (clock() < state.releaseAt)
      return `Containment opens in ${Math.ceil(state.releaseAt - clock())}s`;
    const l = state.map.lockers.find((l) => distance(p, front(l)) < 2.1);
    if (l)
      return state.adapt.cracks
        ? "E · Look through the locker crack"
        : "Repeated hiding will teach you how to search lockers";
    return "Left click · Claw    F · Borrow face    Shift · Pursue";
  }
  if (p.channel) return "Moving interrupts the action";
  if (
    state.players.some(
      (q) => q.id !== id && q.down && q.alive && distance(p, q) < 1.8,
    )
  )
    return "E · Revive teammate";
  if (state.map.lockers.some((l) => distance(p, front(l)) < 1.7))
    return "E · Hide in locker";
  if (
    !p.carrying &&
    state.fuses.some((f) => f.state === "ground" && distance(p, f) < 1.7)
  )
    return "E · Pick up power cell";
  if (p.carrying && distance(p, state.map.power) < 2)
    return "E · Install power cell";
  if (state.power === 3 && distance(p, state.map.exit) < 2.2)
    return clock() >= state.exitOpenAt
      ? "E · Escape"
      : "Wait for the exit to open";
  return `F · Flashlight ${p.flash ? "on" : "off"}    Shift · Run    C · ${p.crouch ? "Stand" : "Crouch"}`;
}
$("#play").onclick = () => join();
$("#private").onclick = () => join({ private: true });
$("#join").onclick = () => {
  const room = $("#code").value.trim();
  if (!room) {
    $("#error").textContent = "Enter an expedition code.";
    return;
  }
  join({ room });
};
$("#leave").onclick = leave;
function help() {
  document.exitPointerLock?.();
  keys.clear();
  $("#help").showModal();
}
$("#guide").onclick = $("#helpMenu").onclick = help;
$("#closeHelp").onclick = () => $("#help").close();
$("#low").onchange = () => {
  view?.low($("#low").checked);
  localStorage.setItem("returned-low", $("#low").checked ? "1" : "0");
};
$("#sound").onchange = () =>
  localStorage.setItem("returned-sound", $("#sound").checked ? "1" : "0");
$("#sound").checked = localStorage.getItem("returned-sound") !== "0";
const beat = () => {
  if (state?.search?.yours) action("beat", { at: clock() });
};
$("#beatButton").onpointerdown = (e) => {
  e.preventDefault();
  beat();
};
addEventListener("keydown", (e) => {
  if (
    !state ||
    $("#help").open ||
    ["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)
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
  if (e.code === "KeyC") crouch = !crouch;
  if (e.code === "KeyE") action("interact");
  if (e.code === "KeyF") action(me()?.role === "monster" ? "mimic" : "flash");
  if (e.code === "Space") beat();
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
canvas.onclick = () => {
  if (state && !touch && document.pointerLockElement !== canvas)
    canvas.requestPointerLock()?.catch(() => {});
  wakeAudio();
};
canvas.onmousedown = (e) => {
  if (state && document.pointerLockElement === canvas && e.button === 0)
    action("attack");
};
canvas.oncontextmenu = (e) => e.preventDefault();
document.addEventListener("mousemove", (e) => {
  if (document.pointerLockElement === canvas) {
    yaw -= e.movementX * 0.002;
    pitch = Math.max(-1.3, Math.min(1.3, pitch - e.movementY * 0.002));
  }
});
canvas.onpointerdown = (e) => {
  if (touch && state) {
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
    wakeAudio();
  }
};
canvas.onpointermove = (e) => {
  if (drag?.id !== e.pointerId) return;
  yaw -= (e.clientX - drag.x) * 0.006;
  pitch = Math.max(-1.3, Math.min(1.3, pitch - (e.clientY - drag.y) * 0.006));
  drag.x = e.clientX;
  drag.y = e.clientY;
};
canvas.onpointerup = canvas.onpointercancel = () => (drag = null);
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
    if (b.dataset.action === "crouch") crouch = !crouch;
    else action(b.dataset.action);
  };
let audio,
  ambient,
  lastPulse = -1;
function wakeAudio() {
  if (!$("#sound").checked) return;
  try {
    audio ||= new AudioContext();
    audio.resume();
    if (!ambient) {
      const buffer = audio.createBuffer(
          1,
          audio.sampleRate * 4,
          audio.sampleRate,
        ),
        d = buffer.getChannelData(0);
      let prev = 0;
      for (let i = 0; i < d.length; i++) {
        prev = (prev + (Math.random() * 2 - 1) * 0.035) / 1.025;
        d[i] = prev;
      }
      const source = audio.createBufferSource(),
        filter = audio.createBiquadFilter(),
        gain = audio.createGain();
      source.buffer = buffer;
      source.loop = true;
      filter.type = "lowpass";
      filter.frequency.value = 180;
      gain.gain.value = 0.025;
      source.connect(filter).connect(gain).connect(audio.destination);
      source.start();
      ambient = gain;
    }
  } catch {}
}
function tone(hz, duration = 0.1, volume = 0.03) {
  if (!audio || !$("#sound").checked || document.hidden) return;
  const o = audio.createOscillator(),
    g = audio.createGain();
  o.type = "sine";
  o.frequency.setValueAtTime(hz, audio.currentTime);
  o.frequency.exponentialRampToValueAtTime(
    Math.max(20, hz * 0.55),
    audio.currentTime + duration,
  );
  g.gain.setValueAtTime(volume, audio.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
  o.connect(g).connect(audio.destination);
  o.start();
  o.stop(audio.currentTime + duration);
}
let stepAt = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const p = me(),
    t = clock();
  if (state && now - inputAt > 50) {
    inputAt = now;
    const has = (...k) => k.some((k) => keys.has(k));
    send({
      type: "input",
      x:
        (has("KeyD", "ArrowRight") ? 1 : 0) -
        (has("KeyA", "ArrowLeft") ? 1 : 0),
      z: (has("KeyW", "ArrowUp") ? 1 : 0) - (has("KeyS", "ArrowDown") ? 1 : 0),
      yaw,
      pitch,
      sprint: has("ShiftLeft", "ShiftRight"),
      crouch,
    });
  }
  if (p) {
    const seconds = Math.max(0, Math.ceil(state.endsAt - t));
    $("#timer").textContent =
      `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
    $("#prompt").textContent = prompt(p);
    const search = state.search,
      checking = search?.yours && p.hidden;
    $("#heartbeat").classList.toggle("hidden", !checking);
    if (checking) {
      $("#beatWindow").style.width = `${(search.window / 1.6) * 200}%`;
      $("#beatWindow").style.left = `${50 - (search.window / 1.6) * 100}%`;
      const age = t - search.start,
        idx = Math.floor(age / 1.6),
        fraction = Math.max(0, (age % 1.6) / 1.6);
      $("#needle").style.left = `${fraction * 100}%`;
      $("#beatLabel").textContent =
        age < 0
          ? "Listen."
          : idx > 2
            ? "Hold still."
            : `Heartbeat ${idx + 1} / 3`;
      for (let i = 0; i < 3; i++)
        $("#beatDots").children[i].className =
          search.hits[i] === true
            ? "good"
            : search.hits[i] === false
              ? "bad"
              : "";
      const pulse = Math.floor((age - 0.8) / 1.6);
      if (age >= 0 && pulse !== lastPulse && pulse >= 0 && pulse < 3) {
        lastPulse = pulse;
        tone(70, 0.16, 0.08);
        setTimeout(() => tone(55, 0.13, 0.05), 130);
      }
    }
    $("#channel").classList.toggle("hidden", !p.channel);
    if (p.channel) {
      $("#channelLabel").textContent =
        p.channel.type === "power"
          ? "Installing power cell"
          : "Reviving teammate";
      $("#channelBar").style.width =
        `${Math.min(100, ((t - p.channel.start) / p.channel.duration) * 100)}%`;
    }
    if (!checking) lastPulse = -1;
  }
  if (state && p?.alive && !p.hidden && t > stepAt) {
    const threat = state.players.find(
      (q) =>
        q.kind === "monster" && q.alive && q.speed > 0.1 && distance(p, q) < 14,
    );
    if (threat) {
      tone(38, 0.16, Math.max(0.006, (1 - distance(p, threat) / 15) * 0.055));
      stepAt = t + 0.42;
    } else if (p.speed > 0.1) {
      tone(90, 0.055, p.crouch ? 0.004 : 0.012);
      stepAt = t + (p.sprint ? 0.3 : 0.5);
    }
  }
  if (ambient)
    ambient.gain.value =
      $("#sound").checked && state && !document.hidden ? 0.025 : 0;
  if (now > noticeUntil) $("#notice").textContent = "";
  view?.update(dt, yaw, pitch, third, t);
  if (state && view) {
    $("#names").replaceChildren();
    for (const q of state.players) {
      if (
        q.id === id ||
        q.kind !== "survivor" ||
        !q.alive ||
        q.hidden ||
        !p ||
        distance(p, q) > 8 ||
        !visible(state.map, p, q)
      )
        continue;
      const point = new view.camera.position.constructor(
        q.x,
        1.95,
        q.z,
      ).project(view.camera);
      if (
        point.z < 0 ||
        point.z > 1 ||
        Math.abs(point.x) > 1 ||
        Math.abs(point.y) > 1
      )
        continue;
      const span = document.createElement("span");
      span.textContent = q.name;
      span.style.left = `${(point.x * 0.5 + 0.5) * innerWidth}px`;
      span.style.top = `${(-point.y * 0.5 + 0.5) * innerHeight}px`;
      $("#names").append(span);
    }
  }
  requestAnimationFrame(frame);
}
try {
  await loadAssets();
  view = new SceneView(canvas);
  $("#low").checked =
    localStorage.getItem("returned-low") === "1" ||
    (touch && localStorage.getItem("returned-low") === null);
  view.low($("#low").checked);
  for (const id of ["play", "private", "join"]) $("#" + id).disabled = false;
  $("#play").textContent = "Find expedition";
  requestAnimationFrame(frame);
} catch (e) {
  console.error(e);
  $("#error").textContent = "Equipment could not load. Refresh to retry.";
}
