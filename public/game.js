import { POWERS, STATIONS, warpDestination } from "./world.js";
import { loadSurvivor } from "./actors.js";
import { Mall } from "./scene.js";
const $ = (id) => document.getElementById(id),
  canvas = $("world"),
  mall = new Mall(canvas);
let role = "survivor",
  socket,
  id,
  state,
  playing = false,
  joining = false,
  keys = {},
  crouch = false,
  yaw = 0,
  pitch = 0,
  last = performance.now() / 1000,
  time = last,
  sendAt = 0,
  toastUntil = 0,
  locked = false,
  drag = null,
  first = true,
  low = false,
  muted = false,
  spectate = null,
  lastRound = 0,
  attackHeld = false,
  attackAt = 0,
  audio,
  drone,
  droneGain,
  lastHeartbeat = 0;
const assets = loadSurvivor();
assets.catch(() => {});
try {
  $("name").value = localStorage.getItem("blackout.name") || "Wanderer";
  low = localStorage.getItem("blackout.low") === "1";
  muted = localStorage.getItem("blackout.muted") === "1";
} catch {}
$("room").value = new URLSearchParams(location.search).get("room") || "";
mall.quality(low);
$("quality").textContent = low ? "LOW GRAPHICS" : "HIGH GRAPHICS";
$("sound").textContent = muted ? "SOUND OFF" : "SOUND ON";
function toast(text) {
  $("toast").textContent = text;
  toastUntil = performance.now() / 1000 + 3.4;
}
function send(data) {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(data));
}
function choose(value) {
  role = value;
  for (const b of document.querySelectorAll("[data-role]"))
    b.classList.toggle("selected", b.dataset.role === role);
  $("role-description").textContent =
    role === "monster"
      ? "1 · Shadow Travel. 2 · Curse of Blinding. 3 · Lights Out. Right mouse warps between shadows."
      : "Sprint to escape, crouch through shutters and use your flashlight to expose the creature.";
}
for (const b of document.querySelectorAll("[data-role]"))
  b.onclick = () => choose(b.dataset.role);
function startAudio() {
  if (muted) return;
  try {
    audio ??= new AudioContext();
    audio.resume();
    if (!drone) {
      drone = audio.createOscillator();
      droneGain = audio.createGain();
      drone.type = "sine";
      drone.frequency.value = 48;
      droneGain.gain.value = 0.012;
      drone.connect(droneGain).connect(audio.destination);
      drone.start();
    }
  } catch {}
}
function sound(type, distance = 0) {
  if (muted) return;
  try {
    startAudio();
    if (!audio) return;
    const osc = audio.createOscillator(),
      gain = audio.createGain(),
      now = audio.currentTime;
    osc.type = ["claw", "hit", "step"].includes(type) ? "triangle" : "sine";
    const freq =
      {
        step: 75,
        claw: 110,
        hit: 52,
        warp: 180,
        curse: 90,
        blackout: 48,
        task: 370,
        heartbeat: 48,
      }[type] || 130;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(
      type === "task" ? 550 : 30,
      now + 0.22,
    );
    const volume =
      type === "step" ? 0.025 : type === "heartbeat" ? 0.035 : 0.065;
    gain.gain.setValueAtTime(volume * Math.max(0, 1 - distance / 18), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    osc.connect(gain).connect(audio.destination);
    osc.start(now);
    osc.stop(now + 0.32);
  } catch {}
}
async function join() {
  if (joining) return;
  joining = true;
  $("play").disabled = true;
  $("play").firstChild.textContent = "ENTERING… ";
  $("menu-error").textContent = "";
  try {
    await assets;
    startAudio();
    socket = new WebSocket(
      (location.protocol === "https:" ? "wss://" : "ws://") + location.host,
    );
    socket.onopen = () =>
      send({
        type: "join",
        name: $("name").value,
        role,
        room: $("room").value.trim().toUpperCase(),
        fresh: $("private").checked,
        private: $("private").checked,
      });
    socket.onmessage = (e) => {
      const data = JSON.parse(e.data);
      if (data.type === "error") {
        if (!playing) {
          $("menu-error").textContent = data.message;
          joining = false;
          $("play").disabled = false;
          $("play").firstChild.textContent = "ENTER THE MALL ";
          socket.close();
        } else toast(data.message);
        return;
      }
      if (data.type === "joined") {
        id = data.id;
        role = data.role;
        playing = true;
        joining = false;
        state = null;
        lastRound = 0;
        spectate = null;
        keys = {};
        crouch = false;
        mall.setRole(role);
        mall.first = true;
        first = true;
        document.body.classList.add("playing");
        document.body.classList.toggle("monster", role === "monster");
        $("menu").hidden = true;
        $("hud").hidden = false;
        $("leave").hidden = false;
        $("room-code").textContent = data.code;
        $("network-status").textContent =
          role === "monster"
            ? "THE SHADE / HUNT THEM ALL"
            : "SURVIVOR / RESTORE FIVE SYSTEMS";
        $("controls").textContent =
          role === "monster"
            ? "WASD MOVE · 1 / 2 / 3 POWERS · LMB CLAW · RMB WARP · V CAMERA"
            : "WASD MOVE · SHIFT SPRINT · C CROUCH · HOLD E TASK · F FLASHLIGHT · V CAMERA";
        history.replaceState(null, "", "?room=" + data.code);
        try {
          localStorage.setItem("blackout.name", $("name").value);
        } catch {}
      }
      if (data.type === "state") {
        data.receivedAt = performance.now() / 1000;
        state = data;
        const me = state.players.find((p) => p.id === id);
        if (state.round !== lastRound) {
          lastRound = state.round;
          yaw = me?.yaw || 0;
          pitch = 0;
          crouch = false;
          spectate = null;
          keys = {};
        }
        for (const event of data.events || []) handle(event);
        hud();
      }
    };
    socket.onclose = () => {
      if (playing) {
        leave();
        toast("Disconnected from the hunt.");
      } else {
        joining = false;
        $("play").disabled = false;
        $("play").firstChild.textContent = "ENTER THE MALL ";
      }
    };
    socket.onerror = () => {
      $("menu-error").textContent = "Could not reach the server. Try again.";
      joining = false;
      $("play").disabled = false;
    };
  } catch (e) {
    joining = false;
    $("play").disabled = false;
    $("play").firstChild.textContent = "ENTER THE MALL ";
    $("menu-error").textContent =
      "Could not load the survivor model. Please reload.";
    console.error(e);
  }
}
$("play").onclick = join;
function leave() {
  const old = socket;
  socket = null;
  playing = false;
  joining = false;
  old?.close();
  state = null;
  keys = {};
  attackHeld = false;
  document.exitPointerLock?.();
  $("menu").hidden = false;
  $("hud").hidden = true;
  $("leave").hidden = true;
  $("blindness").hidden = true;
  $("hit-overlay").style.opacity = 0;
  $("play").disabled = false;
  $("play").firstChild.textContent = "ENTER THE MALL ";
  $("network-status").textContent = "ONE CREATURE. FOUR SURVIVORS.";
  document.body.classList.remove("playing", "monster");
  history.replaceState(null, "", "/");
}
$("leave").onclick = leave;
$("invite").onclick = async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    toast("Invite link copied. Friends can choose an open role.");
  } catch {
    toast("Share room " + state.code);
  }
};
$("quality").onclick = () => {
  low = !low;
  mall.quality(low);
  $("quality").textContent = low ? "LOW GRAPHICS" : "HIGH GRAPHICS";
  try {
    localStorage.setItem("blackout.low", low ? "1" : "0");
  } catch {}
};
$("sound").onclick = () => {
  muted = !muted;
  $("sound").textContent = muted ? "SOUND OFF" : "SOUND ON";
  if (droneGain) droneGain.gain.value = muted ? 0 : 0.012;
  if (!muted) startAudio();
  try {
    localStorage.setItem("blackout.muted", muted ? "1" : "0");
  } catch {}
};
function action(action, extra = {}) {
  send({ type: "action", action, ...extra });
}
function power(key) {
  action("power", { power: key });
}
for (const b of document.querySelectorAll("[data-power]"))
  b.onclick = () => power(b.dataset.power);
$("restart").onclick = () => send({ type: "restart" });
function targetSpectator(delta) {
  if (!state) return;
  const options = state.players.filter((p) => p.role === "survivor" && p.alive);
  if (!options.length) {
    spectate = null;
    return;
  }
  const index = options.findIndex((p) => p.id === spectate);
  spectate = options[(index + delta + options.length) % options.length].id;
}
$("previous-spectator").onclick = () => targetSpectator(-1);
$("next-spectator").onclick = () => targetSpectator(1);
function cameraToggle() {
  first = !first;
  mall.first = first;
  $("spectator-camera").textContent = first
    ? "FIRST PERSON · V"
    : "THIRD PERSON · V";
}
$("spectator-camera").onclick = cameraToggle;
function handle(e) {
  if (e.type === "task") sound("task");
  if (e.type === "power") {
    sound(e.power);
    if (e.power === "blackout") toast("The power is gone.");
  }
  if (e.type === "revealed" && e.owner === id)
    toast("Light exposed you. Shadow Travel ended.");
  if (e.type === "hit") {
    const me = state.players.find((p) => p.id === id);
    sound("hit", me?.x !== undefined ? Math.hypot(me.x - e.x, me.z - e.z) : 0);
  }
  if (e.type === "claw") {
    const me = state.players.find((p) => p.id === id);
    if (me?.x !== undefined) sound("claw", Math.hypot(me.x - e.x, me.z - e.z));
  }
  if (e.type === "step") {
    const me = state.players.find((p) => p.id === id);
    if (me?.x !== undefined && e.owner !== id) {
      const d = Math.hypot(me.x - e.x, me.z - e.z);
      if (d < (e.sprint ? 15 : 8)) sound("step", d);
    }
  }
  if (e.type === "warp") sound("warp");
  if (e.type === "death" && e.target === id) {
    keys = {};
    attackHeld = false;
    document.exitPointerLock?.();
    targetSpectator(1);
  }
  if (e.type === "finished") {
    keys = {};
    attackHeld = false;
    document.exitPointerLock?.();
  }
}
function hud() {
  if (!state) return;
  const me = state.players.find((p) => p.id === id);
  if (!me) return;
  $("round-label").textContent = "HUNT " + String(state.round).padStart(2, "0");
  const complete = state.tasks.filter((t) => t.done).length;
  $("task-count").textContent = complete + " / 5 SYSTEMS RESTORED";
  $("task-list").replaceChildren(
    ...state.tasks.map((t) => {
      const row = document.createElement("div");
      row.className = "task-row" + (t.done ? " done" : "");
      const dot = document.createElement("i");
      dot.className = "task-dot";
      const text = document.createElement("span");
      text.textContent = t.label + (t.done ? " / ONLINE" : "");
      row.append(dot, text);
      return row;
    }),
  );
  $("roster").replaceChildren(
    ...state.players
      .filter((p) => p.role === "survivor")
      .map((p) => {
        const row = document.createElement("div");
        row.className = p.alive ? "" : "dead";
        const name = document.createElement("span");
        name.textContent = p.name;
        const label = document.createElement("span");
        label.className = "role-text";
        label.textContent = p.alive ? (p.bot ? "BOT" : "SURVIVOR") : "LOST";
        row.append(name, label);
        return row;
      }),
  );
  $("countdown").hidden = state.phase !== "countdown";
  $("countdown-value").textContent = Math.ceil(state.startsIn);
  $("power-outage").hidden = state.blackout <= 0;
  $("outage-time").textContent = Math.ceil(state.blackout) + "s";
  const target = state.players.find((p) => p.id === (spectate || id)) || me;
  $("blindness").hidden = !(target.curse > 0 && state.phase === "active");
  $("curse-notice").hidden = !(target.curse > 0);
  $("curse-time").textContent = Math.ceil(target.curse || 0) + "s";
  $("hit-overlay").style.opacity = me.alive
    ? Math.max(0, 0.6 - (state.time - me.hitAt) * 1.5)
    : 0;
  $("monster-hud").hidden =
    role !== "monster" || !me.alive || state.phase !== "active";
  $("survivor-hud").hidden = role !== "survivor" || !me.alive;
  $("health").innerHTML = Math.ceil(me.health) + " <small>HP</small>";
  $("stamina-fill").style.width = (me.stamina || 0) + "%";
  $("stamina-value").textContent = Math.ceil(me.stamina || 0);
  $("movement-state").textContent = me.crouch
    ? "CROUCHING"
    : me.exhausted
      ? "EXHAUSTED"
      : me.sprint
        ? "SPRINTING"
        : "STAMINA";
  $("torch-state").textContent =
    state.blackout > 0
      ? "FLASHLIGHT DISABLED / LIGHTS OUT"
      : me.flashlight
        ? "FLASHLIGHT ON · F"
        : "FLASHLIGHT OFF · F";
  if (role === "monster") {
    for (const key of ["travel", "curse", "blackout", "warp"]) {
      const left = me.cooldowns?.[key] || 0;
      $(key + "-cooldown").textContent =
        left > 0
          ? Math.ceil(left) + "s"
          : key === "travel" && !me.shadow
            ? "NEEDS SHADOW"
            : "READY";
      const b = document.querySelector('[data-power="' + key + '"]');
      b.disabled =
        left > 0 ||
        (key === "travel" && !me.shadow) ||
        state.phase !== "active";
      b.classList.toggle(
        "active",
        key === "travel"
          ? me.travel > 0
          : key === "blackout"
            ? state.blackout > 0
            : false,
      );
      const bar = b.querySelector("i");
      if (bar)
        bar.style.width =
          left > 0 ? (left / POWERS[key].cooldown) * 100 + "%" : "0";
    }
    $("shadow-label").textContent = me.shadow
      ? "IN SHADOW"
      : "EXPOSED TO LIGHT";
    $("shadow-dot").style.background = me.shadow ? "#aaa0c1" : "#d5c690";
    $("travel-status").textContent =
      me.travel > 0 ? "UNSEEN / " + Math.ceil(me.travel) + "s" : "";
    $("claw-status").textContent =
      me.claw > 0 ? me.claw.toFixed(1) + "s" : "READY";
  }
  const task =
    role === "survivor" && me.alive && state.phase === "active"
      ? state.tasks.find(
          (t) => !t.done && Math.hypot(t.x - me.x, t.z - me.z) < 2.15,
        )
      : null;
  $("interaction").hidden = !task;
  if (task) {
    $("interaction-name").textContent = task.name;
    $("interaction-progress").textContent =
      Math.round(task.progress * 100) + "% · Keep holding E";
    $("interaction-fill").style.width = task.progress * 100 + "%";
  }
  const dead = role === "survivor" && !me.alive;
  $("spectating").hidden = !dead || state.phase === "finished";
  if (dead) {
    if (!state.players.some((p) => p.id === spectate && p.alive))
      targetSpectator(1);
    const watched = state.players.find((p) => p.id === spectate);
    $("spectating-label").textContent = watched
      ? "YOU WERE TAKEN / WATCHING " + watched.name
      : "NO SURVIVORS REMAIN";
  }
  $("result").hidden = state.phase !== "finished";
  if (state.phase === "finished") {
    $("result-eyebrow").textContent =
      state.winner === "survivors"
        ? "THE SYSTEMS ARE BACK ONLINE"
        : "THE MALL BELONGS TO THE DARK";
    $("result-title").textContent =
      state.winner === "survivors" ? "SURVIVORS WIN" : "NO ONE LEFT";
    $("result-reason").textContent = state.reason;
    $("reset-timer").textContent =
      "Next hunt in " + Math.ceil(state.resetIn) + "s";
    const host = state.players.find((p) => !p.bot);
    $("restart").disabled = host?.id !== id;
  }
  $("mobile").hidden =
    !matchMedia("(pointer:coarse)").matches ||
    !me.alive ||
    state.phase !== "active";
  $("touch-claw").hidden = role !== "monster";
  $("touch-run").hidden =
    $("touch-crouch").hidden =
    $("touch-work").hidden =
    $("touch-torch").hidden =
      role !== "survivor";
}
window.addEventListener("keydown", (e) => {
  if (e.target.matches("input") || !playing) return;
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
  keys[e.code] = true;
  if (e.repeat) return;
  if (e.code === "KeyC") crouch = !crouch;
  if (e.code === "KeyF") action("flashlight");
  if (e.code === "KeyV") cameraToggle();
  if (e.code === "Tab") targetSpectator(1);
  const powers = { Digit1: "travel", Digit2: "curse", Digit3: "blackout" };
  if (powers[e.code]) power(powers[e.code]);
});
window.addEventListener("keyup", (e) => (keys[e.code] = false));
window.addEventListener("blur", () => {
  keys = {};
  attackHeld = false;
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    keys = {};
    attackHeld = false;
  }
});
document.addEventListener("pointerlockchange", () => {
  locked = document.pointerLockElement === canvas;
  if (locked) drag = null;
  else {
    attackHeld = false;
    keys = {};
  }
});
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.addEventListener("pointerdown", (e) => {
  if (!playing) return;
  if (e.pointerType === "touch") {
    drag = [e.clientX, e.clientY, e.pointerId];
    canvas.setPointerCapture(e.pointerId);
    return;
  }
  if (e.button === 0) {
    if (role === "monster") attackHeld = true;
    try {
      canvas.requestPointerLock?.()?.catch?.(() => {});
    } catch {}
  }
  if (e.button === 2 && role === "monster") power("warp");
  if (!locked) drag = [e.clientX, e.clientY, e.pointerId];
});
canvas.addEventListener("pointermove", (e) => {
  if (!playing || spectate) return;
  if (locked) {
    yaw -= e.movementX * 0.0023;
    pitch = Math.max(-1.1, Math.min(1.1, pitch - e.movementY * 0.0023));
  } else if (drag && drag[2] === e.pointerId) {
    yaw -= (e.clientX - drag[0]) * 0.005;
    pitch = Math.max(
      -1.1,
      Math.min(1.1, pitch - (e.clientY - drag[1]) * 0.005),
    );
    drag = [e.clientX, e.clientY, e.pointerId];
  }
});
window.addEventListener("pointerup", () => {
  drag = null;
  attackHeld = false;
});
canvas.addEventListener("pointercancel", () => {
  drag = null;
});
for (const b of document.querySelectorAll("[data-key]")) {
  b.onpointerdown = (e) => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    keys[b.dataset.key] = true;
  };
  b.onpointerup = b.onpointercancel = () => (keys[b.dataset.key] = false);
}
$("touch-run").onpointerdown = (e) => {
  e.preventDefault();
  e.currentTarget.setPointerCapture(e.pointerId);
  keys.ShiftLeft = true;
};
$("touch-run").onpointerup = $("touch-run").onpointercancel = () =>
  (keys.ShiftLeft = false);
$("touch-crouch").onclick = () => (crouch = !crouch);
$("touch-work").onpointerdown = (e) => {
  e.preventDefault();
  e.currentTarget.setPointerCapture(e.pointerId);
  keys.KeyE = true;
};
$("touch-work").onpointerup = $("touch-work").onpointercancel = () =>
  (keys.KeyE = false);
$("touch-claw").onclick = () => action("claw");
$("touch-torch").onclick = () => action("flashlight");
window.addEventListener("resize", () => mall.resize());
function frame(stamp) {
  requestAnimationFrame(frame);
  time = stamp / 1000;
  const dt = Math.min(0.08, time - last);
  last = time;
  $("toast").style.opacity = time < toastUntil ? 1 : 0;
  if (playing && state) {
    mall.update(state, id, yaw, pitch, dt, time, spectate);
    const me = state.players.find((p) => p.id === id);
    if (me?.alive && state.phase === "active" && time - sendAt > 0.045) {
      sendAt = time;
      send({
        type: "input",
        forward:
          (keys.KeyW || keys.ArrowUp ? 1 : 0) -
          (keys.KeyS || keys.ArrowDown ? 1 : 0),
        strafe:
          (keys.KeyD || keys.ArrowRight ? 1 : 0) -
          (keys.KeyA || keys.ArrowLeft ? 1 : 0),
        sprint: !!(keys.ShiftLeft || keys.ShiftRight),
        crouch,
        work: !!keys.KeyE,
        yaw,
        pitch,
      });
    }
    if (
      attackHeld &&
      role === "monster" &&
      state.phase === "active" &&
      time - attackAt > 0.25
    ) {
      attackAt = time;
      action("claw");
    }
    if (me?.role === "survivor" && me.alive && !muted) {
      const monster = state.players.find(
        (p) => p.role === "monster" && p.x !== undefined,
      );
      const d = monster ? Math.hypot(monster.x - me.x, monster.z - me.z) : 99;
      if (d < 10 && time - lastHeartbeat > Math.max(0.45, d / 10)) {
        sound("heartbeat", d * 0.5);
        lastHeartbeat = time;
      }
    }
  } else mall.preview(time);
}
requestAnimationFrame(frame);
