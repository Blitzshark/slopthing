import { SceneView } from "./scene.js";
import { loadAssets } from "./assets.js";
import { WEAPONS, SPELLS, TEAM, clamp } from "./combat.js";
const $ = (id) => document.getElementById(id),
  canvas = $("world"),
  view = new SceneView(canvas),
  keys = new Set();
let ready = false,
  team = "blue",
  weapon = "sword",
  ws = null,
  state = null,
  id = null,
  yaw = 0,
  pitch = -0.05,
  last = performance.now(),
  sent = 0,
  drag = null,
  blockHeld = false,
  spectateId = null,
  style = "right",
  toastAt = 0,
  hitUntil = 0,
  audio = null,
  low = localStorage.getItem("iron-low") === "true",
  muted = localStorage.getItem("iron-muted") === "true";
view.quality(low);
$("name").value = localStorage.getItem("iron-name") || "";
function settings() {
  for (const i of ["graphics", "gameGraphics"])
    $(i).textContent = "Graphics · " + (low ? "Low" : "High");
  for (const i of ["audio", "gameAudio"])
    $(i).textContent = "Sound · " + (muted ? "Off" : "On");
}
for (const i of ["graphics", "gameGraphics"])
  $(i).onclick = () => {
    low = !low;
    localStorage.setItem("iron-low", low);
    view.quality(low);
    settings();
  };
for (const i of ["audio", "gameAudio"])
  $(i).onclick = () => {
    muted = !muted;
    localStorage.setItem("iron-muted", muted);
    settings();
  };
settings();
function choose() {
  for (const t of ["blue", "red"])
    $(t).classList.toggle("selected", t === team);
  $("weapons").replaceChildren(
    ...Object.entries(WEAPONS).map(([k, d]) => {
      const b = document.createElement("button");
      b.textContent = d.name;
      b.className = k === weapon ? "selected" : "";
      b.onclick = () => {
        weapon = k;
        choose();
      };
      return b;
    }),
  );
  $("weaponDescription").textContent =
    weapon === "greatsword"
      ? "Long reach and heavy swings. Guard with the blade; no shield."
      : weapon === "axe"
        ? "Heavy cuts and strong guard pressure. Includes a shield."
        : "Balanced reach and recovery. Includes a shield.";
}
for (const t of ["blue", "red"])
  $(t).onclick = () => {
    team = t;
    choose();
  };
choose();
loadAssets(
  (p) =>
    ($("play").textContent =
      "Preparing battlefield " + Math.round(p * 100) + "%"),
)
  .then(() => {
    ready = true;
    $("play").disabled = false;
    $("play").textContent = "Join the battle";
  })
  .catch((e) => {
    console.error(e);
    $("notice").textContent = "Could not load the models. Reload to try again.";
  });
function me() {
  return state?.players.find((p) => p.id === id);
}
function send(m) {
  if (ws?.readyState === 1) ws.send(JSON.stringify(m));
}
function act(action, extra = {}) {
  send({ type: "action", action, ...extra });
}
function toast(text, duration = 3) {
  $("toast").textContent = text;
  toastAt = performance.now() + duration * 1000;
}
function sound(e) {
  if (muted || !audio || audio.state !== "running") return;
  const p = me();
  if (!p) return;
  const dist = Math.hypot(p.x - (e.x ?? p.x), p.z - (e.z ?? p.z));
  if (dist > 22) return;
  const hz = {
    swing: 130,
    hit: 65,
    block: 780,
    parry: 1250,
    clash: 900,
    fireburst: 75,
    force: 120,
    lightning: 500,
    kick: 90,
  };
  if (!hz[e.type]) return;
  const o = audio.createOscillator(),
    g = audio.createGain();
  o.type = ["block", "parry", "clash"].includes(e.type) ? "triangle" : "sine";
  o.frequency.setValueAtTime(hz[e.type], audio.currentTime);
  o.frequency.exponentialRampToValueAtTime(
    hz[e.type] * 0.4,
    audio.currentTime + 0.18,
  );
  g.gain.setValueAtTime(0.07 * Math.max(0, 1 - dist / 22), audio.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.2);
  o.connect(g);
  g.connect(audio.destination);
  o.start();
  o.stop(audio.currentTime + 0.22);
}
function leave() {
  blockHeld = false;
  const old = ws;
  ws = null;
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
  $("play").disabled = false;
  document.body.classList.remove("playing");
}
$("leave").onclick = leave;
$("play").onclick = () => {
  if (!ready || ws) return;
  audio ||= new (window.AudioContext || window.webkitAudioContext)();
  audio.resume();
  $("play").disabled = true;
  $("notice").textContent = "Connecting…";
  localStorage.setItem("iron-name", $("name").value);
  ws = new WebSocket(
    (location.protocol === "https:" ? "wss://" : "ws://") + location.host,
  );
  const socket = ws;
  socket.onopen = () => {
    if (ws === socket)
      send({
        type: "join",
        team,
        weapon,
        name: $("name").value,
        room: $("room").value.trim().toUpperCase(),
        private: $("private").checked,
      });
  };
  socket.onmessage = (e) => {
    if (ws !== socket) return;
    const m = JSON.parse(e.data);
    if (m.type === "joined") {
      id = m.id;
      $("menu").hidden = true;
      $("hud").hidden = false;
      $("touch").hidden = false;
      document.body.classList.add("playing");
      $("notice").textContent = "";
      toast(
        "Hold and release attack. Time your block to parry. Q casts magic.",
        6,
      );
    }
    if (m.type === "state") {
      const first = !state || state.round !== m.round;
      state = m;
      state.receivedAt = performance.now() / 1000;
      if (first) {
        const p = me();
        yaw = p?.yaw || 0;
        spectateId = null;
        view.height = NaN;
      }
      for (const e of m.events || []) {
        view.effects.event(e);
        sound(e);
        if (e.type === "hit" && e.owner === id)
          hitUntil = performance.now() + 180;
        if (e.type === "parry" && e.owner === id) toast("PARRY", 0.7);
      }
      hud();
    }
    if (m.type === "error") {
      if (!id) {
        $("notice").textContent = m.message;
        socket.close();
        ws = null;
        $("play").disabled = false;
      } else toast(m.message);
    }
  };
  socket.onclose = () => {
    if (ws !== socket) return;
    if (id) {
      leave();
      $("notice").textContent = "Disconnected. Join again to return.";
    } else {
      ws = null;
      $("play").disabled = false;
    }
  };
  socket.onerror = () => {
    $("notice").textContent = "Could not connect. Please try again.";
  };
};
$("settingsToggle").onclick = () => {
  document.exitPointerLock?.();
  $("settings").hidden = !$("settings").hidden;
};
$("closeSettings").onclick = () => ($("settings").hidden = true);
$("roomCode").onclick = async () => {
  try {
    await navigator.clipboard.writeText(state.code);
    toast("Room code copied · " + state.code);
  } catch {
    toast("Room code · " + state.code);
  }
};
function cycle(dir) {
  const alive = state.players.filter(
    (p) => p.alive && p.team === me()?.team && p.id !== id,
  );
  if (!alive.length) return;
  spectateId =
    alive[
      (alive.findIndex((p) => p.id === spectateId) + dir + alive.length) %
        alive.length
    ].id;
}
$("previous").onclick = () => cycle(-1);
$("next").onclick = () => cycle(1);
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
  const actions = {
    KeyF: "kick",
    KeyG: "grab",
    KeyR: "recover",
    KeyQ: "spell",
    Space: "jump",
  };
  if (actions[code]) act(actions[code]);
  if (code === "KeyZ") {
    const keys = Object.keys(SPELLS),
      current = me()?.spell;
    act("selectSpell", {
      spell: keys[(keys.indexOf(current) + 1) % keys.length],
    });
  }
  if (code === "KeyX") {
    const list = Object.keys(WEAPONS),
      current = me()?.weapon;
    act("equip", { weapon: list[(list.indexOf(current) + 1) % list.length] });
  }
  const selected = { Digit1: "sword", Digit2: "greatsword", Digit3: "axe" };
  if (selected[code]) act("equip", { weapon: selected[code] });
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
function blur() {
  keys.clear();
  blockHeld = false;
  drag = null;
  if (state) {
    act("block", { active: false });
    act("attackRelease");
  }
}
window.addEventListener("blur", blur);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) blur();
});
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.addEventListener("mousedown", (e) => {
  if (!state) return;
  if (e.button === 0) {
    if (!document.pointerLockElement) canvas.requestPointerLock?.();
    act("attackStart", {
      style: keys.has("AltLeft") || keys.has("AltRight") ? "overhead" : style,
    });
  }
  if (e.button === 2) {
    blockHeld = true;
    act("block", { active: true });
  }
});
document.addEventListener("mouseup", (e) => {
  if (!state) return;
  if (e.button === 0) act("attackRelease");
  if (e.button === 2) {
    blockHeld = false;
    act("block", { active: false });
  }
});
document.addEventListener("mousemove", (e) => {
  if (document.pointerLockElement === canvas) {
    yaw -= e.movementX * 0.0023;
    pitch = clamp(pitch - e.movementY * 0.0023, -1, 1);
    if (Math.abs(e.movementX) > 3) style = e.movementX < 0 ? "left" : "right";
  }
});
canvas.addEventListener("pointerdown", (e) => {
  if (e.pointerType === "touch") {
    drag = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  }
});
canvas.addEventListener("pointermove", (e) => {
  if (e.pointerType === "touch" && drag) {
    yaw -= (e.clientX - drag.x) * 0.005;
    pitch = clamp(pitch - (e.clientY - drag.y) * 0.005, -1, 1);
    drag = { x: e.clientX, y: e.clientY };
  }
});
canvas.addEventListener("pointerup", () => (drag = null));
for (const b of document.querySelectorAll("#touch button")) {
  b.onpointerdown = (e) => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    if (b.dataset.hold === "attack") act("attackStart", { style });
    else if (b.dataset.hold === "block") {
      blockHeld = true;
      act("block", { active: true });
    } else {
      keys.add(b.dataset.key);
      trigger(b.dataset.key);
    }
  };
  b.onpointerup = b.onpointercancel = () => {
    if (b.dataset.hold === "attack") act("attackRelease");
    else if (b.dataset.hold === "block") {
      blockHeld = false;
      act("block", { active: false });
    }
    keys.delete(b.dataset.key);
  };
}
function hud() {
  const p = me();
  if (!p) return;
  $("blueScore").textContent = "AZURE " + state.score.blue;
  $("redScore").textContent = state.score.red + " CRIMSON";
  const t = Math.ceil(
    state.phase === "countdown" ? state.startsIn : state.remaining,
  );
  $("timer").textContent =
    state.phase === "countdown"
      ? "STARTS " + t
      : Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0");
  $("round").textContent = "ROUND " + state.round + " · FIRST TO 75";
  $("roomCode").textContent = "ROOM " + state.code;
  $("vitals").innerHTML =
    `HEALTH ${Math.ceil(p.health)}<progress class="health" max="120" value="${p.health}"></progress>STAMINA ${Math.ceil(p.stamina)}<progress max="100" value="${p.stamina}"></progress>MANA ${Math.ceil(p.mana)}<progress class="mana" max="100" value="${p.mana}"></progress>`;
  $("loadout").innerHTML =
    `<strong>${WEAPONS[p.weapon].name}</strong>1 Longsword · 2 Greatsword · 3 Axe<br>Q · ${SPELLS[p.spell].name}${p.spellReady > state.time ? " · " + Math.ceil(p.spellReady - state.time) + "s" : ""}<br>Z · Change spell`;
  $("condition").textContent = !p.alive
    ? "RETURNING IN " + Math.ceil(p.respawnIn) + "s"
    : p.grabbedBy
      ? "GRABBED · R TO BREAK FREE"
      : p.rag
        ? "KNOCKED DOWN · R TO RECOVER"
        : p.guardUntil > state.time
          ? "STAGGERED"
          : p.blocking
            ? "GUARDING"
            : p.grabbing
              ? "HOLDING · F TO THROW"
              : "";
  $("spectate").hidden = p.alive;
  if (!p.alive) {
    if (!state.players.some((q) => q.id === spectateId && q.alive)) cycle(1);
    $("watching").textContent =
      "Watching " +
      (state.players.find((q) => q.id === spectateId)?.name || "battlefield");
  } else spectateId = null;
  $("results").hidden = state.phase !== "finished";
  if (state.phase === "finished")
    $("results").innerHTML =
      `<h2>${state.winner === "draw" ? "STALEMATE" : TEAM[state.winner].name.toUpperCase() + " VICTORY"}</h2><p>${state.score.blue} — ${state.score.red}</p><p>Next battle in ${Math.ceil(state.resetIn)}s</p>`;
}
window.addEventListener("resize", () => view.resize());
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.08, (now - last) / 1000);
  last = now;
  if (toastAt && now > toastAt) {
    $("toast").textContent = "";
    toastAt = 0;
  }
  if (!ready) return;
  if (!state) {
    view.preview(team, weapon, dt, now / 1000);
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
      blocking: blockHeld,
      yaw,
      pitch,
    });
  }
  const p = me();
  $("charge").hidden = !p?.attack || p.attack.releasedAt != null;
  if (p?.attack && p.attack.releasedAt == null)
    $("chargeBar").value = clamp(
      (state.time +
        Math.min(0.15, now / 1000 - state.receivedAt) -
        p.attack.startedAt) /
        0.85,
      0,
      1,
    );
  $("crosshair").classList.toggle("hit", now < hitUntil);
  view.update(state, id, yaw, pitch, dt, now / 1000, spectateId);
}
requestAnimationFrame(frame);
