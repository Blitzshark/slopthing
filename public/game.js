import { checkPosition } from "./skill.js";
import { Arena } from "./scene.js";
import { loadAssets } from "./assets.js";
import { KILLERS, SURVIVORS, SKINS, getCharacter } from "./characters.js";
const $ = (id) => document.getElementById(id),
  arena = new Arena($("world")),
  keys = new Set();
let audio;
function sound(event) {
  if (!audio || audio.state !== "running") return;
  const p = self();
  if (!p) return;
  const owner = state.players.find(
    (q) => q.id === (event.owner || event.target),
  );
  let dist = owner ? Math.hypot(owner.x - p.x, owner.z - p.z) : 0;
  if (event.type === "repairFailed" && p.role === "killer") dist = 0;
  if (dist > 20) return;
  const frequencies = {
    step: 75,
    swing: 140,
    hit: 53,
    generator: 620,
    pallet: 90,
    break: 65,
    snare: 290,
    stun: 230,
    ability: 340,
    checkSuccess: 750,
    repairFailed: 120,
  };
  const hz = frequencies[event.type];
  if (!hz) return;
  const osc = audio.createOscillator(),
    gain = audio.createGain();
  osc.type = event.type === "generator" ? "sine" : "triangle";
  osc.frequency.setValueAtTime(hz, audio.currentTime);
  osc.frequency.exponentialRampToValueAtTime(
    hz * 0.45,
    audio.currentTime + 0.13,
  );
  gain.gain.setValueAtTime(
    0.06 * Math.max(0, 1 - dist / 20),
    audio.currentTime,
  );
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.16);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + 0.18);
}
let role = "survivor",
  ready = false,
  ws,
  id,
  state,
  yaw = 0,
  pitch = 0,
  last = performance.now(),
  sent = 0,
  spectateId,
  drag = null,
  low = localStorage.getItem("blackout-low") === "true";
arena.quality(low);
$("name").value = localStorage.getItem("blackout-name") || "";
function choices() {
  const defs = role === "killer" ? KILLERS : SURVIVORS;
  $("character").innerHTML = Object.entries(defs)
    .map(([key, d]) => `<option value="${key}">${d.name}</option>`)
    .join("");
  describe();
}
function describe() {
  $("description").textContent = (role === "killer" ? KILLERS : SURVIVORS)[
    $("character").value
  ].description;
}
for (const r of ["survivor", "killer"])
  $(r).onclick = () => {
    role = r;
    for (const x of ["survivor", "killer"])
      $(x).classList.toggle("selected", x === r);
    choices();
  };
$("character").onchange = describe;
$("skin").innerHTML = Object.entries(SKINS)
  .map(([key, d]) => `<option value="${key}">${d.name}</option>`)
  .join("");
choices();
$("graphics").onclick = () => {
  low = !low;
  localStorage.setItem("blackout-low", low);
  arena.quality(low);
  $("graphics").textContent = "Graphics: " + (low ? "Low" : "High");
};
$("graphics").textContent = "Graphics: " + (low ? "Low" : "High");
loadAssets(
  (p) =>
    ($("play").textContent = `Preparing characters ${Math.round(p * 100)}%`),
)
  .then(() => {
    ready = true;
    $("play").disabled = false;
    $("play").textContent = "Enter match";
  })
  .catch((e) => {
    $("notice").textContent = "Could not load models. Reload to try again.";
    console.error(e);
  });
function send(m) {
  if (ws?.readyState === 1) ws.send(JSON.stringify(m));
}
function action(action, extra = {}) {
  send({ type: "action", action, ...extra });
}
function self() {
  return state?.players.find((p) => p.id === id);
}
function leave() {
  ws?.close();
  ws = null;
  state = null;
  id = null;
  keys.clear();
  document.exitPointerLock?.();
  $("menu").hidden = false;
  $("hud").hidden = true;
  document.body.classList.remove("playing");
  for (const a of arena.actors.values()) a.root.visible = false;
}
$("play").onclick = () => {
  if (!ready) return;
  audio ||= new (window.AudioContext || window.webkitAudioContext)();
  audio.resume();
  $("play").disabled = true;
  $("notice").textContent = "Connecting…";
  localStorage.setItem("blackout-name", $("name").value);
  ws = new WebSocket(
    (location.protocol === "https:" ? "wss://" : "ws://") + location.host,
  );
  ws.onopen = () =>
    send({
      type: "join",
      name: $("name").value,
      role,
      character: $("character").value,
      skin: $("skin").value,
      room: $("room").value.trim().toUpperCase(),
      private: $("private").checked,
      fresh: $("private").checked,
      map: $("map").value,
    });
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.type === "joined") {
      id = m.id;
      $("menu").hidden = true;
      $("hud").hidden = false;
      document.body.classList.add("playing");
      $("notice").textContent = "";
      $("play").disabled = false;
    }
    if (m.type === "state") {
      const first = !state || state.round !== m.round;
      state = m;
      state.receivedAt = performance.now() / 1000;
      for (const event of m.events || []) sound(event);
      if (first) {
        const p = self();
        if (p) yaw = p.yaw;
        spectateId = null;
      }
      hud();
    }
    if (m.type === "error") {
      $("notice").textContent = m.message;
      $("status").textContent = m.message;
      setTimeout(() => {
        if (state) $("status").textContent = "";
      }, 2200);
      if (!id) {
        ws.close();
        $("play").disabled = false;
      }
    }
  };
  ws.onclose = () => {
    if (id) {
      leave();
      $("notice").textContent = "Disconnected. You can join again.";
    }
    $("play").disabled = false;
  };
  ws.onerror = () => {
    $("notice").textContent = "Connection failed. Please try again.";
    $("play").disabled = false;
  };
};
$("leave").onclick = leave;
$("checkButton").onclick = () => {
  const p = self();
  if (p?.check) action("skillcheck", { checkId: p.check.id });
};
function trigger(code) {
  const p = self();
  if (!p) return;
  const d = getCharacter(p);
  if (code === "KeyV") {
    arena.first = !arena.first;
    return;
  }
  if (code === "KeyE") action("repair");
  if (code === "Space") {
    if (p.check) action("skillcheck", { checkId: p.check.id });
    else action("vault");
  }
  if (code === "KeyF") action("pallet");
  if (code === "KeyT") action("flashlight");
  if (code === "KeyQ" && p.role === "survivor")
    action("ability", { ability: d.ability.id });
  if (p.role === "killer") {
    const a = d.abilities.find((a) => "Digit" + a.key === code);
    if (a) action("ability", { ability: a.id });
  }
  if (code === "Tab") cycle(1);
}
window.addEventListener("keydown", (e) => {
  if (!state || /INPUT|SELECT/.test(document.activeElement.tagName)) return;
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
window.addEventListener("blur", () => keys.clear());
document.addEventListener("visibilitychange", () => {
  if (document.hidden) keys.clear();
});
const canvas = $("world");
canvas.addEventListener("mousedown", (e) => {
  if (!state) return;
  if (
    e.button === 0 &&
    self()?.role === "killer" &&
    document.pointerLockElement === canvas
  )
    action("attack");
  if (e.button === 0 && !document.pointerLockElement)
    canvas.requestPointerLock?.();
});
document.addEventListener("mousemove", (e) => {
  if (document.pointerLockElement === canvas) {
    yaw -= e.movementX * 0.0024;
    pitch = Math.max(-1.05, Math.min(1.05, pitch - e.movementY * 0.0024));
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
    yaw -= (e.clientX - drag.x) * 0.006;
    pitch = Math.max(
      -1.05,
      Math.min(1.05, pitch - (e.clientY - drag.y) * 0.006),
    );
    drag = { x: e.clientX, y: e.clientY };
  }
});
canvas.addEventListener("pointerup", () => (drag = null));
for (const b of document.querySelectorAll("#mobile button")) {
  b.onpointerdown = (e) => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    if (b.dataset.key) {
      keys.add(b.dataset.key);
      trigger(b.dataset.key);
    } else action(b.dataset.action);
  };
  b.onpointerup = b.onpointercancel = () => keys.delete(b.dataset.key);
}
function cycle(dir) {
  const alive = state?.players.filter((p) => p.alive && p.id !== id) || [];
  if (!alive.length) return;
  let i = alive.findIndex((p) => p.id === spectateId);
  spectateId = alive[(i + dir + alive.length) % alive.length].id;
}
$("previous").onclick = () => cycle(-1);
$("next").onclick = () => cycle(1);
function abilityButton(a, p) {
  const remaining = p.cooldowns[a.id] || 0;
  return `<button class="ability" data-ability="${a.id}" title="${a.description}"><b>${a.key}</b>${a.name}<small>${remaining > 0 ? Math.ceil(remaining) + "s recovery" : "Ready"}</small></button>`;
}
function hud() {
  const p = self();
  if (!p) return;
  const d = getCharacter(p);
  $("round").textContent = state.mapName + " / ROUND " + state.round;
  $("roomCode").textContent = "ROOM " + state.code;
  const t = Math.ceil(
    state.phase === "countdown" ? state.startsIn : state.remaining,
  );
  $("timer").textContent =
    state.phase === "countdown"
      ? "STARTS " + t
      : Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0");
  $("objectives").textContent =
    state.tasks.filter((t) => t.done).length +
    " / 5 GENERATORS RESTORED · " +
    (p.role === "killer"
      ? "Eliminate the survivors before rescue"
      : "Each generator brings rescue 25 seconds closer");
  $("roster").replaceChildren(
    ...state.players.map((q) => {
      const el = document.createElement("div");
      el.className = "person" + (!q.alive ? " dead" : "");
      el.textContent =
        q.name +
        " · " +
        getCharacter(q).name +
        (q.bot ? " [BOT]" : "") +
        (!q.alive ? " — Eliminated" : "");
      return el;
    }),
  );
  $("vitals").innerHTML =
    `${d.name} · HEALTH ${Math.ceil(p.health)} / ${p.maxHealth}<progress max="${p.maxHealth}" value="${p.health}"></progress>STAMINA ${Math.ceil(p.stamina)}${p.exhausted ? " · Recovering" : ""}<progress max="${p.maxStamina}" value="${p.stamina}"></progress>`;
  const kit = p.role === "killer" ? d.abilities : [d.ability];
  const kitKey = p.role + p.character;
  if ($("abilities").dataset.kit !== kitKey) {
    $("abilities").dataset.kit = kitKey;
    $("abilities").innerHTML = kit.map((a) => abilityButton(a, p)).join("");
    for (const b of document.querySelectorAll("[data-ability]"))
      b.onclick = () => action("ability", { ability: b.dataset.ability });
  }
  for (const b of document.querySelectorAll("[data-ability]")) {
    const remaining = p.cooldowns[b.dataset.ability] || 0;
    b.disabled = !p.alive || state.phase !== "active" || remaining > 0;
    b.querySelector("small").textContent =
      remaining > 0 ? Math.ceil(remaining) + "s recovery" : "Ready";
  }
  $("controls").textContent =
    p.role === "killer"
      ? "WASD Move · Shift Sprint · Left Mouse Attack · 1 / 2 / 3 Abilities · Space Vault · V Camera · Esc Mouse"
      : "WASD Move · Shift Sprint · C Crouch · E Start / Stop Repair · Q Skill · F Pallet · Space Vault · V Camera · T Flashlight · Esc Mouse";
  for (const b of document.querySelectorAll("#touchActions button")) {
    const killerOnly =
      b.dataset.action === "attack" || /^Digit/.test(b.dataset.key || "");
    const survivorOnly = ["KeyQ", "KeyE", "KeyC", "KeyF", "KeyT"].includes(
      b.dataset.key,
    );
    b.hidden =
      (killerOnly && p.role !== "killer") ||
      (survivorOnly && p.role === "killer");
  }
  const task = state.tasks.find(
      (t) => !t.done && Math.hypot(t.x - p.x, t.z - p.z) < 2.5,
    ),
    pallet = state.pallets.find(
      (t) => t.state === "up" && Math.hypot(t.x - p.x, t.z - p.z) < 2.3,
    );
  $("prompt").textContent = !p.alive
    ? ""
    : p.working
      ? "REPAIRING · E to stop · Move to leave"
      : pallet && p.role === "survivor"
        ? "F · Drop pallet"
        : task && p.role === "survivor"
          ? `E · Start repairs ${task.label}\n${Math.round(task.progress * 100)}%`
          : "";
  $("status").textContent = state.lastSurvivor ? "LAST SURVIVOR" : "";
  if (p.stunUntil > state.time)
    $("status").textContent = p.role === "killer" ? "STUNNED" : "SNARED";
  else if (p.slowUntil > state.time) $("status").textContent = "SLOWED";
  else if (p.focusUntil > state.time || p.boostUntil > state.time)
    $("status").textContent = "SPEED BOOST";
  if (p.checkResultAt > state.time - 2)
    $("status").textContent =
      p.checkResult === "failed"
        ? "CHECK FAILED · KILLER ALERTED"
        : "CHECK PASSED";
  $("spectate").hidden = p.alive;
  if (!p.alive) {
    if (!state.players.some((q) => q.id === spectateId && q.alive)) cycle(1);
    $("watching").textContent =
      "Spectating " +
      (state.players.find((q) => q.id === spectateId)?.name || "—") +
      " · V camera";
  }
  $("result").hidden = state.phase !== "finished";
  if (
    state.phase === "finished" &&
    $("result").dataset.round !== state.code + state.round
  ) {
    $("result").dataset.round = state.code + state.round;
    $("result").innerHTML =
      `<h2>${state.winner === "killer" ? "KILLER WINS" : "SURVIVORS WIN"}</h2><p>${state.reason}</p><p id="resetCountdown"></p><button id="restart">Next round</button>`;
    $("restart").hidden = state.players.find((q) => !q.bot)?.id !== id;
    $("restart").onclick = () => send({ type: "restart" });
  }
  if (state.phase === "finished")
    $("resetCountdown").textContent =
      "Next map in " + Math.ceil(state.resetIn) + "s";
}
window.addEventListener("resize", () => arena.resize());
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.08, (now - last) / 1000);
  last = now;
  if (!ready) return;
  if (!state) {
    arena.preview($("character").value, role, $("skin").value, dt, now / 1000);
    return;
  }
  if (now - sent > 45) {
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
      crouch: keys.has("KeyC"),
      work: false,
      yaw,
      pitch,
    });
  }
  const check = self()?.check;
  $("skillcheck").hidden = !check || !self()?.working;
  $("skillcheck").dataset.checkId = check?.id || "";
  if (check) {
    const t = state.time + Math.min(0.2, now / 1000 - state.receivedAt),
      position = checkPosition(check, t);
    $("checkZone").style.left = check.zoneStart * 100 + "%";
    $("checkZone").style.width = check.zoneWidth * 100 + "%";
    $("checkNeedle").style.left =
      Math.max(0, Math.min(100, position * 100)) + "%";
    $("checkHint").textContent =
      position < 0 ? "Get ready…" : "SPACE · Hit the marked zone";
  }
  arena.update(
    state,
    id,
    yaw,
    pitch,
    dt,
    now / 1000,
    self()?.alive ? null : spectateId,
  );
}
requestAnimationFrame(frame);
