import { View } from "./view.js";
import { CHARACTERS, MAPS, ITEMS } from "./shared.js";
const $ = (s) => document.querySelector(s),
  canvas = $("#game"),
  view = new View(canvas),
  keys = new Set();
let map = 0,
  character = "dad",
  socket = null,
  state = null,
  id = null,
  yaw = 0,
  pitch = -0.13,
  first = false,
  last = performance.now(),
  lastSend = 0,
  chargeAt = 0,
  capture = null,
  drag = null,
  announcementUntil = 0,
  lastPhase = null,
  upgrading = false,
  touchMove = { x: 0, z: 0 },
  audio = null;
const defaults = {
  forward: "KeyW",
  back: "KeyS",
  left: "KeyA",
  right: "KeyD",
  sprint: "ShiftLeft",
  crouch: "KeyC",
  grab: "KeyE",
  throw: "Mouse0",
  shove: "Mouse2",
  jump: "Space",
  trap: "KeyT",
  camera: "KeyV",
  cursor: "Tab",
};
let bindings = { ...defaults };
try {
  bindings = {
    ...defaults,
    ...JSON.parse(localStorage.getItem("couch-bindings") || "{}"),
  };
} catch {}
const labels = {
  forward: "Move forward",
  back: "Move back",
  left: "Move left",
  right: "Move right",
  sprint: "Sprint",
  crouch: "Crouch",
  grab: "Grab / drop",
  throw: "Charge / throw",
  shove: "Shove",
  jump: "Jump",
  trap: "Activate trap",
  camera: "Camera",
  cursor: "Free cursor",
};
let low = localStorage.getItem("couch-low") === "1",
  sound = localStorage.getItem("couch-sound") !== "0";
$("#low").checked = low;
$("#sound").checked = sound;
view.low(low);
$("#name").value = localStorage.getItem("couch-name") || "";
function label(c) {
  return c.startsWith("Key")
    ? c.slice(3)
    : c.startsWith("Digit")
      ? c.slice(5)
      : {
          Mouse0: "LMB",
          Mouse1: "MMB",
          Mouse2: "RMB",
          ShiftLeft: "SHIFT",
          Space: "SPACE",
        }[c] || c;
}
function escape(s) {
  return String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
}
function controls() {
  const el = $("#bindings");
  el.replaceChildren();
  for (const a of Object.keys(defaults)) {
    const row = document.createElement("div"),
      span = document.createElement("span"),
      button = document.createElement("button");
    span.textContent = labels[a];
    button.textContent = capture === a ? "PRESS KEY…" : label(bindings[a]);
    button.onclick = () => {
      capture = a;
      controls();
    };
    row.append(span, button);
    el.append(row);
  }
}
controls();
function bind(code) {
  if (!capture) return false;
  if (code === "Escape") {
    capture = null;
    controls();
    return true;
  }
  if (
    !/^(Key[A-Z]|Digit[0-9]|Mouse[0-4]|Space|Tab|ShiftLeft|ShiftRight|ControlLeft|ControlRight|ArrowUp|ArrowDown|ArrowLeft|ArrowRight)$/.test(
      code,
    )
  )
    return true;
  const other = Object.keys(bindings).find(
    (a) => a !== capture && bindings[a] === code,
  );
  if (other) bindings[other] = bindings[capture];
  bindings[capture] = code;
  capture = null;
  localStorage.setItem("couch-bindings", JSON.stringify(bindings));
  controls();
  return true;
}
const icons = ["👨🏻", "🤖", "🧒🏻", "🐈"];
function roster() {
  const el = $("#characters");
  el.replaceChildren();
  CHARACTERS.forEach((c, i) => {
    const b = document.createElement("button");
    b.className = "character" + (character === c.id ? " selected" : "");
    b.innerHTML = `<span class="icon">${icons[i]}</span><b>${c.name}</b><small>${c.id === "dad" ? "POWER" : c.id === "kid" ? "SPEED" : c.id === "cat" ? "WEIGHT" : "AGILITY"}</small>`;
    b.onclick = () => {
      character = c.id;
      roster();
    };
    el.append(b);
  });
  const c = CHARACTERS.find((c) => c.id === character);
  $("#characterNote").innerHTML =
    `<b>${c.passive}</b> · ${c.detail}<br>WEIGHT ${c.weight}　 SPEED ${c.speed}　 THROW ${c.power}`;
}
roster();
function room() {
  const m = MAPS[map];
  $("#mapTag").textContent = m.tag;
  $("#mapName").textContent = m.name;
  $("#mapDescription").textContent = m.description;
  view.build(map);
}
room();
$("#next").onclick = () => {
  map = (map + 1) % 3;
  room();
};
$("#previous").onclick = () => {
  map = (map + 2) % 3;
  room();
};
function tone(freq = 160, duration = 0.08, type = "sine", volume = 0.06) {
  if (!sound) return;
  try {
    audio ??= new AudioContext();
    const o = audio.createOscillator(),
      g = audio.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, audio.currentTime);
    o.frequency.exponentialRampToValueAtTime(
      Math.max(30, freq * 0.4),
      audio.currentTime + duration,
    );
    g.gain.setValueAtTime(volume, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
    o.connect(g).connect(audio.destination);
    o.start();
    o.stop(audio.currentTime + duration);
  } catch {}
}
function error(s) {
  $("#error").textContent = s;
  setTimeout(() => ($("#error").textContent = ""), 6000);
}
function send(m) {
  if (socket?.readyState === 1) socket.send(JSON.stringify(m));
}
function play(options = {}) {
  if (socket) return;
  $("#play").disabled = true;
  try {
    socket = new WebSocket(
      `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}`,
    );
  } catch (e) {
    error(e.message);
    socket = null;
    $("#play").disabled = false;
    return;
  }
  const ws = socket;
  ws.onopen = () => {
    localStorage.setItem("couch-name", $("#name").value);
    send({
      type: "join",
      name: $("#name").value || "Guest",
      character,
      map,
      ...options,
    });
    tone(220, 0.12);
  };
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.type === "error") {
      error(m.message);
      if (!id) {
        ws.close();
        socket = null;
        $("#play").disabled = false;
      }
      return;
    }
    if (m.type === "joined") {
      id = m.id;
      $("#roomCode").textContent = m.code;
      $("#menu").classList.add("hidden");
      $("#hud").classList.remove("hidden");
      document.body.classList.add("playing");
      return;
    }
    if (m.type !== "state") return;
    state = m;
    for (const event of m.events || []) {
      view.event(event);
      if (["hit", "break", "throw", "shield"].includes(event.type))
        tone(event.type === "break" ? 90 : 180, 0.09, "triangle");
      if (event.type === "mom") {
        tone(620, 0.7, "sine");
        announce("MOM’S HOME. ACT NATURAL.", 5);
      }
      if (event.type === "ko" || event.type === "caught") {
        const div = document.createElement("div");
        div.textContent =
          event.type === "ko"
            ? `${event.by} knocked out ${event.name}`
            : `${event.name} was grounded.`;
        $("#feed").append(div);
        setTimeout(() => div.remove(), 4500);
      }
    }
    updateHud();
  };
  ws.onclose = () => {
    if (socket === ws) {
      socket = null;
      if (id) {
        error("Connection lost. Return to the menu to reconnect.");
        $("#leave").textContent = "RETURN TO MENU";
      } else $("#play").disabled = false;
    }
  };
  ws.onerror = () => error("Could not connect to the room. Try again.");
}
$("#play").onclick = () => play();
$("#private").onclick = () => play({ private: true });
$("#solo").onclick = () => play({ solo: true, private: true });
$("#join").onclick = () => {
  const room = $("#code").value.trim().toUpperCase();
  if (!room) return error("Enter your friend’s room code.");
  play({ room });
};
$("#leave").onclick = () => location.reload();
$("#copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText(state?.code || "");
    announce("ROOM CODE COPIED", 2);
  } catch {
    error(`Room code: ${state?.code || ""}`);
  }
};
function help() {
  keys.clear();
  chargeAt = 0;
  document.exitPointerLock?.();
  $("#help").showModal();
}
for (const selector of ["#settings", "#how", "#inSettings"])
  $(selector).onclick = help;
$(".close").onclick = () => {
  $("#help").close();
  capture = null;
  controls();
};
$("#help").addEventListener("close", () => {
  capture = null;
  controls();
});
$("#reset").onclick = () => {
  bindings = { ...defaults };
  localStorage.removeItem("couch-bindings");
  controls();
};
$("#low").onchange = (e) => {
  low = e.target.checked;
  localStorage.setItem("couch-low", low ? "1" : "0");
  view.low(low);
};
$("#sound").onchange = (e) => {
  sound = e.target.checked;
  localStorage.setItem("couch-sound", sound ? "1" : "0");
};
function announce(text, seconds = 2) {
  $("#announcement").textContent = text;
  announcementUntil = performance.now() + seconds * 1000;
}
function nearestTrap() {
  if (!state) return 0;
  const p = state.players.find((p) => p.id === id);
  return p?.x > 0 ? 1 : 0;
}
function action(a, extra = {}) {
  if (a === "camera") {
    first = !first;
    return;
  }
  if (a === "cursor") {
    document.exitPointerLock?.();
    return;
  }
  send({
    type: "action",
    action: a,
    yaw,
    pitch,
    ...(a === "trap" ? { index: nearestTrap() } : {}),
    ...extra,
  });
}
function trigger(code, down) {
  if (!state || $("#help").open || $("#upgrade").open) return;
  const a = Object.keys(bindings).find((a) => bindings[a] === code);
  if (!a) return;
  if (a === "throw") {
    if (down) {
      if (!chargeAt) chargeAt = performance.now();
    } else if (chargeAt) {
      action("throw", {
        charge: Math.min(1, (performance.now() - chargeAt) / 900),
      });
      chargeAt = 0;
    }
    return;
  }
  if (down && ["grab", "shove", "jump", "trap", "camera", "cursor"].includes(a))
    action(a);
}
addEventListener("keydown", (e) => {
  if (bind(e.code)) {
    e.preventDefault();
    return;
  }
  if (e.target instanceof HTMLInputElement) return;
  if (
    state &&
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
  if (!keys.has(e.code)) trigger(e.code, true);
  keys.add(e.code);
});
addEventListener("keyup", (e) => {
  keys.delete(e.code);
  trigger(e.code, false);
});
addEventListener("blur", () => {
  keys.clear();
  chargeAt = 0;
  touchMove = { x: 0, z: 0 };
  drag = null;
  send({ type: "input", x: 0, z: 0, yaw });
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    keys.clear();
    chargeAt = 0;
    send({ type: "input", x: 0, z: 0, yaw });
  }
});
addEventListener("mousedown", (e) => {
  if (capture) {
    bind("Mouse" + e.button);
    e.preventDefault();
    return;
  }
  if (e.target !== canvas) return;
  if (!state) return;
  trigger("Mouse" + e.button, true);
  if (!document.pointerLockElement)
    canvas.requestPointerLock?.().catch?.(() => {});
});
addEventListener("mouseup", (e) => trigger("Mouse" + e.button, false));
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
canvas.addEventListener("mousemove", (e) => {
  if (document.pointerLockElement === canvas) {
    yaw -= e.movementX * 0.0025;
    pitch = Math.max(-0.85, Math.min(0.65, pitch - e.movementY * 0.0025));
  }
});
canvas.addEventListener("pointerdown", (e) => {
  if (e.pointerType !== "mouse") {
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
    canvas.setPointerCapture(e.pointerId);
  }
});
canvas.addEventListener("pointermove", (e) => {
  if (drag?.id === e.pointerId) {
    yaw -= (e.clientX - drag.x) * 0.005;
    pitch = Math.max(
      -0.85,
      Math.min(0.65, pitch - (e.clientY - drag.y) * 0.005),
    );
    drag.x = e.clientX;
    drag.y = e.clientY;
  }
});
canvas.addEventListener("pointerup", () => (drag = null));
for (const b of document.querySelectorAll("[data-move]")) {
  b.onpointerdown = (e) => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    const k = b.dataset.move;
    if (k === "up") touchMove.z = -1;
    if (k === "down") touchMove.z = 1;
    if (k === "left") touchMove.x = -1;
    if (k === "right") touchMove.x = 1;
  };
  b.onpointerup = b.onpointercancel = () => (touchMove = { x: 0, z: 0 });
}
for (const b of document.querySelectorAll("[data-action]"))
  b.onpointerdown = (e) => {
    e.preventDefault();
    action(b.dataset.action, { charge: 0.8 });
  };
for (const [choice, title, detail] of [
  ["grip", "Furniture sliders", "Heavy items slow you down less."],
  ["rubber", "Rubber gloves", "Take 20% less damage."],
  ["static", "Static socks", "Thrown objects deal 40% more appliance damage."],
]) {
  const b = document.createElement("button");
  b.innerHTML = `${title} <span>↗</span><small>${detail}</small>`;
  b.onclick = () => {
    send({ type: "upgrade", choice });
    b.disabled = true;
  };
  $("#upgradeCards").append(b);
}
$("#upgrade").addEventListener("cancel", (e) => e.preventDefault());
function updateHud() {
  const p = state.players.find((p) => p.id === id);
  if (!p) return;
  $("#roomTitle").textContent = MAPS[state.map].name;
  $("#mode").textContent = state.solo
    ? `CHORE–POCALYPSE / ROOM ${state.roomStep + 1} OF 3`
    : "HOUSE RULES / FREE FOR ALL";
  $("#phaseLabel").textContent =
    state.phase === "sudden"
      ? "MOM’S HOME"
      : state.phase === "waiting"
        ? "GET COMFORTABLE"
        : `ROUND ${String(state.round).padStart(2, "0")}`;
  $("#playerName").textContent = p.name;
  $("#health").value = p.hp;
  $("#healthNumber").textContent = Math.ceil(p.hp);
  $("#stamina").value = p.stamina;
  $("#suspicion").textContent =
    state.phase === "sudden"
      ? `SUSPICION ${Math.round(p.suspicion)}%`
      : state.solo
        ? state.boss
          ? "BOSS ENCOUNTER • EXPOSE THE COILS"
          : `${state.kills} / ${state.goal} APPLIANCES CLEARED`
        : p.bumper
          ? `BUMPER ${p.bumper}/4`
          : "";
  $("#heldName").textContent = p.held
    ? ITEMS[
        state.props.find((o) => o.id === p.held)?.type || "scrap"
      ].name.toUpperCase()
    : "EMPTY HANDS";
  $("#controls").textContent =
    `${label(bindings.grab)} GRAB / DROP　${label(bindings.throw)} THROW　${label(bindings.shove)} SHOVE`;
  $("#scoreboard").innerHTML = state.players
    .slice()
    .sort((a, b) => b.score - a.score)
    .map(
      (q) =>
        `<div class="score-row ${q.id === id ? "me" : ""}"><span>${escape(q.name)}${q.bot ? " · BOT" : ""}${!q.alive ? " · OUT" : ""}</span><b>${q.score}</b></div>`,
    )
    .join("");
  $("#boss").classList.toggle("hidden", !state.boss);
  if (state.boss) {
    $("#bossHealth").value = state.boss.hp;
    $("#bossPhase").textContent = `PHASE ${state.boss.phase}`;
    $("#bossAttack").textContent = state.boss.open
      ? "COILS EXPOSED • THROW NOW"
      : state.boss.attack;
  }
  if (state.phase !== lastPhase) {
    if (state.phase === "active") {
      announce(
        state.solo ? "THE HOUSE HAS OTHER PLANS." : "MAKE YOURSELF AT HOME.",
        2,
      );
      yaw = 0;
      pitch = -0.13;
    }
    if (state.phase === "results") announce(state.winner.toUpperCase(), 10);
    lastPhase = state.phase;
  }
  if (state.phase !== "upgrade" && upgrading) {
    $("#upgrade").close();
    upgrading = false;
  }
  if (state.phase === "upgrade" && !upgrading) {
    upgrading = true;
    keys.clear();
    document.exitPointerLock?.();
    for (const b of document.querySelectorAll("#upgradeCards button"))
      b.disabled = false;
    $("#upgrade").showModal();
  }
  if (!p.alive && state.phase === "active")
    $("#target").textContent = state.solo
      ? "THE HOUSE WINS"
      : `BACK IN A MOMENT…`;
}
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (now - announcementUntil > 0) $("#announcement").textContent = "";
  if (state) {
    const p = state.players.find((p) => p.id === id);
    if (now - lastSend > 50) {
      const k = (a) => keys.has(bindings[a]),
        blocked = $("#help").open || $("#upgrade").open;
      send({
        type: "input",
        x: blocked
          ? 0
          : (k("right") ? 1 : 0) - (k("left") ? 1 : 0) + touchMove.x,
        z: blocked
          ? 0
          : (k("back") ? 1 : 0) - (k("forward") ? 1 : 0) + touchMove.z,
        run: !blocked && k("sprint"),
        crouch: !blocked && k("crouch"),
        yaw,
      });
      lastSend = now;
    }
    const remaining = Math.max(0, Math.ceil(state.endsAt - state.time));
    $("#timer").textContent =
      `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}`;
    $("#charge").value = chargeAt ? Math.min(1, (now - chargeAt) / 900) : 0;
    if (p?.alive) {
      const near = state.props
        .filter(
          (o) => !o.held && Math.hypot(o.x - p.x, o.z - p.z) < 2.35 && o.y < 3,
        )
        .sort(
          (a, b) =>
            Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z),
        )[0];
      const ti = nearestTrap(),
        td = Math.hypot((ti ? 6 : -6) - p.x, 6 - p.z);
      $("#target").textContent =
        td < 3
          ? `${label(bindings.trap)} · ${MAPS[state.map].traps[ti]}${state.time - state.traps[ti] < 16 ? " · RECHARGING" : ""}`
          : !p.held && near
            ? `${label(bindings.grab)} · ${ITEMS[near.type].name}`
            : p.held
              ? "HOLD FIRE TO CHARGE A THROW"
              : "";
      if (state.phase === "waiting")
        $("#target").textContent = "Round starts shortly. Get comfortable.";
    }
    view.update(state, id, dt, yaw, pitch, first, now / 1000);
  } else view.update(null, null, dt, 0, 0, false, now / 1000);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
