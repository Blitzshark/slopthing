import {
  makeWorld,
  COLORS,
  DEFAULT_BINDS,
  WEAPONS,
  STAGES,
  POWERS,
  UPGRADES,
  TASKS,
  TRACK_Y,
  clamp,
  onTrain,
  WORLD_W,
  WORLD_H,
} from "./rail-shared.js";
import { createArt } from "./rail-art.js";
const $ = (id) => document.getElementById(id),
  canvas = $("game"),
  ctx = canvas.getContext("2d"),
  art = createArt(ctx),
  light = document.createElement("canvas"),
  lc = light.getContext("2d");
let saved = {};
try {
  saved = JSON.parse(localStorage.getItem("ironbound") || "{}");
} catch {}
let color = COLORS.includes(saved.color) ? saved.color : COLORS[0],
  binds = { ...DEFAULT_BINDS };
for (const k of Object.keys(binds))
  if (typeof saved.binds?.[k] === "string") binds[k] = saved.binds[k];
$("name").value = saved.name || "Traveler";
$("sound").checked = saved.sound !== false;
let ws,
  me = null,
  state = null,
  world = makeWorld(17000),
  inGame = false,
  lastEvent = 0,
  packetAt = 0,
  previous = performance.now(),
  cam = { x: 480, y: 570, w: 1440, h: 900 },
  zoom = 1,
  mouse = { x: 0, y: 0 },
  particles = [],
  lightArcs = [],
  floats = [],
  waiting = null,
  audio = null,
  lastTrainSound = 0,
  slot = 1,
  toastUntil = 0,
  lastWeaponCount = 3,
  inventorySignature = "";
const held = new Set(),
  touch = new Set(),
  positions = new Map();
const labels = {
  up: "Move north",
  down: "Move south",
  left: "Move west",
  right: "Move east",
  fire: "Fire weapon",
  interact: "Interact / hold to revive",
  reload: "Reload",
  heal: "Use medical kit",

  sprint: "Sprint",
};
function save() {
  try {
    localStorage.setItem(
      "ironbound",
      JSON.stringify({
        name: $("name").value,
        color,
        binds,
        sound: $("sound").checked,
      }),
    );
  } catch {}
}
function send(m) {
  if (ws?.readyState === 1) ws.send(JSON.stringify(m));
}
function identity() {
  return { name: $("name").value.trim() || "Traveler", color };
}
function initAudio() {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    audio.resume();
  } catch {}
}
function tone(freq, length = 0.08, type = "triangle", volume = 0.025) {
  if (!audio || !$("sound").checked) return;
  const o = audio.createOscillator(),
    g = audio.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, audio.currentTime);
  o.frequency.exponentialRampToValueAtTime(
    Math.max(25, freq * 0.35),
    audio.currentTime + length,
  );
  g.gain.setValueAtTime(volume, audio.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + length);
  o.connect(g).connect(audio.destination);
  o.start();
  o.stop(audio.currentTime + length);
}
function join(code = "PUBLIC") {
  initAudio();
  send({ type: "join", code, ...identity() });
}
function leave() {
  send({ type: "leave" });
  inGame = false;
  document.body.classList.remove("in-game", "cinematic");
  state = null;
  held.clear();
  touch.clear();
  for (const id of [
    "hud",
    "crew-screen",
    "result",
    "touch",
    "settings",
    "upgrade-screen",
  ])
    $(id).hidden = true;
  $("menu").hidden = false;
}
function connect() {
  ws = new WebSocket(
    `${location.protocol === "https:" ? "wss:" : "ws:"}//${location.host}`,
  );
  ws.onopen = () => {
    $("status").textContent = "Online · your train is waiting";
  };
  ws.onclose = () => {
    leave();
    $("status").textContent = "Connection lost. Reconnecting…";
    setTimeout(connect, 1600);
  };
  ws.onerror = () => {};
  ws.onmessage = (e) => {
    let m;
    try {
      m = JSON.parse(e.data);
    } catch {
      return;
    }
    if (m.type === "welcome") {
      me = m.id;
      inGame = true;
      document.body.classList.add("in-game");
      state = null;
      lastEvent = 0;
      slot = 1;
      lastWeaponCount = 3;
      inventorySignature = "";
      positions.clear();
      particles = [];
      floats = [];
      for (const id of ["menu", "settings", "result", "crew-screen"])
        $(id).hidden = true;
      $("hud").hidden = false;
      save();
    }
    if (m.type === "state") {
      if (!inGame) return;
      if (!state || world.seed !== m.seed) {
        world = makeWorld(m.seed);
        positions.clear();
        slot = 1;
        lastWeaponCount = 3;
        inventorySignature = "";
        cam.x = m.train.x;
        cam.y = 590;
        particles = [];
      }
      state = m;
      packetAt = performance.now();
      for (const ev of m.events) if (ev.id > lastEvent && lastEvent) effect(ev);
      lastEvent = m.events.at(-1)?.id || lastEvent;
      updateHud();
    }
    if (m.type === "error") {
      $("status").textContent = m.message;
      toast(m.message);
    }
    if (m.type === "pong")
      $("network").textContent = Math.round(Date.now() - m.at) + " MS";
    if (m.type === "rooms") {
      const node = $("rooms");
      node.replaceChildren();
      for (const r of m.rooms) {
        const b = document.createElement("button");
        b.textContent = `${r.name} · ${r.players}/${r.capacity} · ${r.phase === "lobby" ? "ASSEMBLING" : "IN TRANSIT"}`;
        b.onclick = () => join(r.code);
        node.append(b);
      }
    }
  };
}
connect();
$("play").onclick = () => join();
$("create").onclick = () => {
  initAudio();
  send({
    type: "create",
    ...identity(),
    roomName: $("room-name").value,
    slots: Number($("slots").value),
    private: $("visibility").value === "private",
    botFill: $("bot-fill").checked,
  });
};
$("join").onclick = () => join($("code").value.trim());
$("code").onkeydown = (e) => {
  if (e.key === "Enter") join($("code").value.trim());
};
$("browse").onclick = () => send({ type: "list" });
for (const id of ["exit", "lobby-leave", "result-leave"]) $(id).onclick = leave;
$("start").onclick = () => {
  initAudio();
  send({ type: "start" });
};
$("restart").onclick = () => {
  slot = 1;
  send({ type: "restart" });
};
for (const value of COLORS) {
  const b = document.createElement("button");
  b.style.background = value;
  b.className = value === color ? "selected" : "";
  b.setAttribute("aria-label", value);
  b.onclick = () => {
    color = value;
    for (const child of $("colors").children)
      child.classList.toggle("selected", child === b);
    save();
  };
  $("colors").append(b);
}
function settings() {
  held.clear();
  touch.clear();
  $("settings").hidden = false;
  renderBindings();
}
for (const id of ["settings-open", "ingame-settings"]) $(id).onclick = settings;
$("settings-close").onclick = () => {
  waiting = null;
  $("settings").hidden = true;
  save();
};
$("sound").onchange = save;
$("reset").onclick = () => {
  binds = { ...DEFAULT_BINDS };
  renderBindings();
  save();
};
function renderBindings() {
  const node = $("bindings");
  node.replaceChildren();
  for (const [action, label] of Object.entries(labels)) {
    const row = document.createElement("div");
    row.className = "binding";
    const text = document.createElement("span");
    text.textContent = label;
    const b = document.createElement("button");
    b.textContent = keyName(action);
    b.onclick = () => {
      waiting = action;
      b.textContent = "PRESS A KEY…";
    };
    row.append(text, b);
    node.append(row);
  }
}
function keyName(a) {
  return binds[a]
    .replace("Key", "")
    .replace("Mouse0", "LEFT CLICK")
    .replace("Mouse2", "RIGHT CLICK")
    .replace("ShiftLeft", "SHIFT")
    .replace("ShiftRight", "SHIFT")
    .replace("ControlLeft", "CTRL");
}
function bind(key) {
  if (!waiting) return false;
  const other = Object.keys(binds).find(
    (a) => a !== waiting && binds[a] === key,
  );
  if (other) binds[other] = binds[waiting];
  binds[waiting] = key;
  waiting = null;
  renderBindings();
  save();
  return true;
}
window.addEventListener("keydown", (e) => {
  if (e.code === "Escape") {
    if (!$("settings").hidden) {
      $("settings").hidden = true;
      waiting = null;
    } else if (inGame) settings();
    return;
  }
  if (waiting) {
    e.preventDefault();
    bind(e.code);
    return;
  }
  if (!inGame || !$("settings").hidden || e.target.matches("input,select"))
    return;
  if (["Digit1", "Digit2", "Digit3"].includes(e.code)) {
    slot = Number(e.code.slice(-1)) - 1;
    e.preventDefault();
  }
  if (Object.values(binds).includes(e.code) || e.code.startsWith("Arrow")) {
    e.preventDefault();
    held.add(e.code);
  }
});
window.addEventListener("keyup", (e) => held.delete(e.code));
window.addEventListener("blur", () => {
  held.clear();
  touch.clear();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    held.clear();
    touch.clear();
  }
});
window.addEventListener("contextmenu", (e) => {
  if (inGame || waiting) e.preventDefault();
});
window.addEventListener("pointermove", (e) => {
  mouse = { x: e.clientX, y: e.clientY };
});
window.addEventListener("pointerdown", (e) => {
  if (waiting) {
    e.preventDefault();
    bind("Mouse" + e.button);
    return;
  }
  if (inGame && $("settings").hidden && e.target === canvas) {
    held.add("Mouse" + e.button);
    initAudio();
  }
});
window.addEventListener("pointerup", (e) => held.delete("Mouse" + e.button));
for (const b of document.querySelectorAll("[data-action]")) {
  b.onpointerdown = (e) => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    touch.add(b.dataset.action);
    initAudio();
  };
  b.onpointerup = b.onpointercancel = () => touch.delete(b.dataset.action);
}
setInterval(() => {
  if (!inGame || !state) return;
  const p = state.players.find((p) => p.id === me);
  if (!p) return;
  const i = { slot };
  const active =
    $("settings").hidden && state.phase === "playing" && !state.cinematic;
  for (const k of Object.keys(binds))
    i[k] = active && (held.has(binds[k]) || touch.has(k));
  if (active) {
    i.left ||= held.has("ArrowLeft");
    i.right ||= held.has("ArrowRight");
    i.up ||= held.has("ArrowUp");
    i.down ||= held.has("ArrowDown");
  }
  const wx = cam.x + (mouse.x - innerWidth / 2) / zoom,
    wy = cam.y + (mouse.y - innerHeight / 2) / zoom;
  i.aim = Math.atan2(wy - p.y, wx - p.x);
  if (matchMedia("(pointer:coarse)").matches) {
    const target = state.enemies
      .filter((e) => e.hp > 0)
      .sort(
        (a, b) =>
          Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y),
      )[0];
    i.aim = target ? Math.atan2(target.y - p.y, target.x - p.x) : p.aim;
  }
  send({ type: "input", input: i });
}, 1000 / 60);
setInterval(() => send({ type: "ping", at: Date.now() }), 2000);
function toast(text) {
  $("toast").textContent = text;
  toastUntil = performance.now() + 2200;
}
function updateHud() {
  const s = state,
    p = s.players.find((p) => p.id === me);
  if (!p) return;
  if (p.weapons.length > lastWeaponCount) slot = p.weapons.length - 1;
  lastWeaponCount = p.weapons.length;
  document.body.classList.toggle("cinematic", !!s.cinematic);
  $("room").textContent = `${s.roomName} · ${s.code}`;
  const spec = STAGES[s.stage],
    boss = s.enemies.find((e) => e.boss);
  $("route").textContent =
    `CROSSING ${s.stage + 1} / ${STAGES.length} · ${spec.name.toUpperCase()}`;
  $("objective").textContent = boss
    ? "Defeat " + spec.bossName
    : s.phase === "intermission"
      ? "The crew is choosing an upgrade."
      : `Hold the train · boss arrives in ${Math.max(0, Math.ceil(spec.duration - s.stageTime))}s`;
  $("stage-progress").firstElementChild.style.width =
    (boss ? 100 : Math.min(100, (s.stageTime / spec.duration) * 100)) + "%";
  $("resources").innerHTML =
    `<div class="resource">ENGINE<strong>${Math.ceil(s.train.fuel)}%</strong><div class="bar"><i style="width:${s.train.fuel}%"></i></div></div><div class="resource">TRAIN HULL<strong>${Math.max(0, Math.ceil(s.train.hp))} / ${s.train.maxHp}</strong><div class="bar"><i style="width:${Math.max(0, (s.train.hp / s.train.maxHp) * 100)}%"></i></div></div><div class="resource">EMERGENCIES<strong>${s.completedTasks} SOLVED</strong><div class="bar"><i style="width:100%"></i></div></div>`;
  $("task-board").replaceChildren();
  for (const t of s.tasks) {
    const row = document.createElement("div");
    row.className = "task-card";
    row.style.setProperty("--task-color", TASKS[t.kind].color);
    row.innerHTML = `<div>${TASKS[t.kind].name}<strong>${Math.max(0, Math.ceil(t.deadline - s.time))}s</strong></div><small>${t.worker ? "CREW WORKING" : "HOLD " + keyName("interact") + " AT THE MARKER"}</small><div class="bar"><i style="width:${(t.progress / t.required) * 100}%"></i></div>`;
    $("task-board").append(row);
  }
  $("power-status").replaceChildren();
  for (const [kind, until] of Object.entries(p.powers))
    if (until > s.time) {
      const tag = document.createElement("div");
      tag.className = "power-pill";
      tag.style.color = POWERS[kind].color;
      tag.textContent = `${POWERS[kind].name.toUpperCase()} · ${Math.ceil(until - s.time)}s`;
      $("power-status").append(tag);
    }
  if (p.shield > 0) {
    const tag = document.createElement("div");
    tag.className = "power-pill";
    tag.style.color = "#87d6c2";
    tag.textContent = "SHIELD · " + Math.ceil(p.shield);
    $("power-status").append(tag);
  }
  $("upgrade-screen").hidden = s.phase !== "intermission";
  if (s.phase === "intermission") {
    $("upgrade-timer").textContent =
      `Next crossing in ${Math.ceil(s.intermission)}s · vote for one crew upgrade`;
    const cards = $("upgrade-cards"),
      signature = s.upgradeChoices.join(",");
    if (cards.dataset.signature !== signature) {
      cards.dataset.signature = signature;
      cards.replaceChildren();
      for (const key of s.upgradeChoices) {
        const b = document.createElement("button");
        b.className = "upgrade-card";
        b.dataset.key = key;
        const icon = document.createElement("div");
        icon.className = "upgrade-icon";
        icon.textContent = UPGRADES[key].icon;
        const title = document.createElement("h3");
        title.textContent = UPGRADES[key].name;
        const desc = document.createElement("p");
        desc.textContent = UPGRADES[key].description;
        const votes = document.createElement("div");
        votes.className = "vote-count";
        b.append(icon, title, desc, votes);
        b.onclick = () => send({ type: "upgrade", key });
        cards.append(b);
      }
    }
    for (const b of cards.children) {
      b.classList.toggle("selected", s.votes[me] === b.dataset.key);
      b.querySelector(".vote-count").textContent =
        Object.values(s.votes).filter((v) => v === b.dataset.key).length +
        " VOTES" +
        (s.votes[me] === b.dataset.key ? " · YOUR CHOICE" : "");
    }
  }
  const crew = $("crew");
  crew.replaceChildren();
  for (const q of s.players) {
    const row = document.createElement("div");
    row.className = "crew-member";
    row.style.setProperty("--c", q.color);
    const text = document.createElement("div");
    text.textContent = (q.id === me ? "YOU" : q.name) + (q.bot ? " · BOT" : "");
    const n = document.createElement("span");
    n.textContent = q.dead ? "LOST" : q.down > 0 ? "DOWN" : Math.ceil(q.hp);
    text.append(n);
    const bar = document.createElement("div");
    bar.className = "bar";
    const fill = document.createElement("i");
    fill.style.width = (q.hp / q.maxHp) * 100 + "%";
    bar.append(fill);
    row.append(text, bar);
    crew.append(row);
  }
  const inv = $("inventory"),
    signature = p.weapons.join(",");
  if (signature !== inventorySignature) {
    inventorySignature = signature;
    inv.replaceChildren();
    for (let j = 0; j < p.weapons.length; j++) {
      const b = document.createElement("button");
      b.className = "slot";
      const small = document.createElement("div");
      small.className = "small";
      small.textContent = j + 1 + " / WEAPON";
      const name = document.createElement("b");
      name.textContent = WEAPONS[p.weapons[j]].name;
      const ammo = document.createElement("em");
      b.append(small, name, ammo);
      b.onclick = () => {
        slot = j;
      };
      inv.append(b);
    }
    const bag = document.createElement("div");
    bag.className = "slot";
    bag.innerHTML = '<div class="small">SUPPLIES</div><b></b><em></em>';
    inv.append(bag);
  }
  for (let j = 0; j < p.weapons.length; j++) {
    const gun = p.weapons[j],
      b = inv.children[j];
    b.classList.toggle("active", p.weapon === gun);
    b.querySelector("em").textContent =
      p.reload > 0 && p.reloadingWeapon === gun
        ? "RELOADING"
        : p.loaded[gun] + " / " + p.ammo;
  }
  const bag = inv.lastElementChild;
  bag.querySelector("b").textContent = `MEDICAL KITS ${p.inventory.medkit}`;
  bag.querySelector("em").textContent =
    `${keyName("heal")} HEAL · STAMINA ${Math.ceil(p.stamina)}%`;
  $("boss").hidden = !boss;
  if (boss)
    $("boss").innerHTML =
      `${spec.bossName}<div class="bar"><i style="width:${Math.max(0, (boss.hp / boss.maxHp) * 100)}%"></i></div>`;
  $("event").hidden = s.eventUntil < s.time || !!s.cinematic;
  $("event").textContent = s.eventTitle;
  let prompt = "";
  const down = s.players.find(
      (q) =>
        q.id !== me &&
        q.down > 0 &&
        !q.dead &&
        Math.hypot(q.x - p.x, q.y - p.y) < 64,
    ),
    task = s.tasks.find((t) => Math.hypot(t.x - p.x, t.y - p.y) < 64);
  if (p.down > 0)
    prompt = `DOWNED · ${Math.ceil(p.down)}s · a crewmate can revive you`;
  else if (p.dead) prompt = "You return when the crew clears this stage.";
  else if (down)
    prompt = `HOLD ${keyName("interact")} · REVIVE ${down.name} ${Math.floor((down.revive / 2.3) * 100)}%`;
  else if (task)
    prompt = `HOLD ${keyName("interact")} · ${TASKS[task.kind].name} · shooting interrupts work`;
  else if (Math.abs(p.x - s.train.x + 450) < 65)
    prompt = s.tasks.some((t) => t.kind === "fire")
      ? "CARGO FIRE · extinguish it to unlock ammunition"
      : p.serviceUntil > s.time
        ? `AMMO LOCKER RECHARGING · ${Math.ceil(p.serviceUntil - s.time)}s`
        : `${keyName("interact")} · TAKE AMMUNITION`;
  else
    prompt = `${keyName("interact")} AT AN EMERGENCY · ${keyName("heal")} HEAL · 1–3 SWITCH WEAPON`;
  $("prompt").textContent = prompt;
  $("crew-screen").hidden = s.phase !== "lobby";
  if (s.phase === "lobby") {
    $("lobby-name").textContent = s.roomName;
    $("invite").textContent =
      `INVITE CODE ${s.code} · ${s.capacity} TRAVELER${s.capacity === 1 ? "" : "S"} · ${s.botFill ? "BOT FILL ON" : "NO BOTS"}`;
    const list = $("lobby-players");
    list.replaceChildren();
    for (const q of s.players) {
      const row = document.createElement("div");
      row.className = "lobby-person";
      const n = document.createElement("span");
      n.style.color = q.color;
      n.textContent = q.name;
      const role = document.createElement("small");
      role.textContent = q.bot
        ? "COMPANION"
        : q.id === s.host
          ? "HOST"
          : "TRAVELER";
      row.append(n, role);
      list.append(row);
    }
    $("start").hidden = s.host !== me;
  }
  $("result").hidden = !["won", "lost"].includes(s.phase) || !!s.cinematic;
  if (!$("result").hidden) {
    $("result-eyebrow").textContent =
      s.phase === "won"
        ? "ALL THREE CROSSINGS CLEARED"
        : "THE CREW HELD AS LONG AS IT COULD";
    $("result-title").textContent =
      s.phase === "won" ? "The line holds." : "End of the line.";
    $("result-stats").textContent =
      `${s.stage + 1} crossings reached · ${s.kills} enemies defeated · ${s.completedTasks} emergencies solved`;
    $("restart").hidden = s.host !== me;
  }
  $("touch").hidden =
    !matchMedia("(pointer:coarse)").matches ||
    s.phase !== "playing" ||
    !!s.cinematic;
  $("help").textContent =
    `WASD MOVE · ${keyName("sprint")} SPRINT · ${keyName("fire")} FIRE · ${keyName("interact")} INTERACT · ${keyName("reload")} RELOAD · ${keyName("heal")} HEAL · 1–3 WEAPONS`;
}
function burst(x, y, color, n = 12, speed = 100) {
  for (let i = 0; i < n; i++)
    particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * speed * 2,
      vy: (Math.random() - 0.5) * speed * 2,
      color,
      life: 0.3 + Math.random() * 0.5,
    });
  if (particles.length > 650) particles.splice(0, particles.length - 650);
}
function effect(e) {
  if (e.type === "task") {
    toast("EMERGENCY · " + e.name);
    tone(160, 0.4, "triangle");
  }
  if (e.type === "taskdone") {
    burst(e.x, e.y, "#91d2ba", 24, 140);
    toast(e.name + " resolved · hull restored");
    tone(580, 0.2, "sine");
  }
  if (e.type === "taskfail") {
    burst(e.x, e.y, "#ec8c70", 35, 180);
    toast(e.name + " failed · train damaged");
    tone(70, 0.5, "sawtooth");
  }
  if (e.type === "arc") {
    lightArcs.push({ ...e, life: 0.18 });
    if (lightArcs.length > 40) lightArcs.shift();
    burst(e.x2, e.y2, "#c4adf1", 14, 80);
  }

  if (e.type === "shot") {
    burst(e.x + Math.cos(e.a) * 35, e.y + Math.sin(e.a) * 35, "#f2d295", 4, 50);
    tone(e.weapon === "shotgun" ? 95 : 160, 0.12, "sawtooth", 0.014);
  }
  if (e.type === "hit") {
    burst(e.x, e.y, "#b8bf83", 8, 90);
    floats.push({ x: e.x, y: e.y - 30, text: String(e.damage), life: 0.6 });
  }
  if (e.type === "death")
    burst(e.x, e.y, e.type === "bellkeeper" ? "#abc6b2" : "#69775a", 22, 160);
  if (e.type === "blast") {
    burst(e.x, e.y, e.kind === "grave" ? "#b2d3b6" : "#edb473", 34, 200);
    tone(70, 0.4, "sawtooth", 0.025);
  }
  if (e.type === "pickup") {
    if (e.player === me) {
      toast(e.name + " activated");
      tone(540, 0.1, "sine", 0.02);
    }
  }
  if (e.type === "bossmove") {
    toast(e.name);
    tone(100, 0.25, "triangle");
  }
  if (e.type === "hurt") burst(e.x, e.y, "#cb8e75", 9, 90);
  if (["revive", "repair", "heal", "fuel"].includes(e.type)) {
    burst(e.x, e.y, "#b6d1a4", 14, 100);
    tone(390, 0.2, "sine");
  }
  if (e.type === "down")
    toast(e.name + " is down. Hold interact nearby to revive.");
  if (e.type === "encounter") tone(210, 0.4, "triangle");
}
function smooth(p, dt) {
  let d = positions.get(p.id);
  if (!d) {
    d = { x: p.x, y: p.y };
    positions.set(p.id, d);
  }
  if (Math.hypot(p.x - d.x, p.y - d.y) > 250) {
    d.x = p.x;
    d.y = p.y;
  }
  const f = 1 - Math.exp(-22 * dt);
  d.x += (p.x - d.x) * f;
  d.y += (p.y - d.y) * f;
  return { ...p, x: d.x, y: d.y };
}
function render(now) {
  const dt = Math.min(0.04, (now - previous) / 1000);
  previous = now;
  const w = innerWidth,
    h = innerHeight,
    dpr = Math.min(devicePixelRatio || 1, 2);
  if (
    canvas.width !== Math.round(w * dpr) ||
    canvas.height !== Math.round(h * dpr)
  ) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    light.width = Math.round(w);
    light.height = Math.round(h);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#263c3e";
  ctx.fillRect(0, 0, w, h);
  const time = state?.time ?? now / 1000,
    s = state,
    p = s?.players.find((q) => q.id === me),
    train = s?.train || { x: 480, moving: true, fire: 0 };
  zoom =
    (w < 800 ? w / 900 : Math.max(w / 1250, h / 900)) *
    (s?.cinematic ? 0.92 : 1);
  zoom = clamp(zoom, 0.55, 1.8);
  cam.w = w / zoom;
  cam.h = h / zoom;
  const goal = s?.cinematic
    ? { x: s.cinematic.x, y: s.cinematic.y }
    : p && !p.dead
      ? { x: w < 800 ? p.x : train.x - 150, y: TRACK_Y - 45 }
      : { x: train.x - 150, y: 610 };
  const f = 1 - Math.exp(-5 * dt);
  cam.x += (goal.x - cam.x) * f;
  cam.y += (goal.y - cam.y) * f;
  cam.x = clamp(cam.x, cam.w / 2, Math.max(cam.w / 2, WORLD_W - cam.w / 2));
  cam.y = clamp(
    cam.y,
    Math.min(cam.h / 2, 540),
    Math.max(540, WORLD_H - cam.h / 2),
  );
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-cam.x, -cam.y);
  world.visualStage = s?.stage || 0;
  art.ground(world, cam, time);
  const visible = (x) => Math.abs(x - cam.x) < cam.w / 2 + 320;
  for (const b of world.buildings) if (visible(b.x)) art.building(b, time);
  for (const q of world.props) if (visible(q.x)) art.prop(q);
  for (const q of s?.items || []) if (visible(q.x)) art.item(q, time);
  art.train(train, time);
  for (const z of s?.zones || []) {
    if (z.done) continue;
    ctx.fillStyle = z.kind === "grave" ? "#8cc5a338" : "#de795b35";
    ctx.strokeStyle = z.kind === "grave" ? "#b6dfb1" : "#e5a77f";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(z.x, z.y, z.r, 0, 7);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(
      z.x,
      z.y,
      z.r * 0.72,
      -Math.PI / 2,
      -Math.PI / 2 + Math.max(0, 1 - (z.at - time) / 1.8) * Math.PI * 2,
    );
    ctx.stroke();
  }

  for (const t of s?.tasks || []) {
    const color = TASKS[t.kind].color;
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.strokeStyle = color;
    ctx.fillStyle = color + "35";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(t.x, t.y, 30 + Math.sin(now * 0.005) * 2, 0, 7);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.lineWidth = 4;
    ctx.arc(
      t.x,
      t.y,
      36,
      -Math.PI / 2,
      -Math.PI / 2 + (Math.PI * 2 * t.progress) / t.required,
    );
    ctx.stroke();
    ctx.restore();
    art.text("!", t.x, t.y - 3, 24, color);
    art.text(TASKS[t.kind].name, t.x, t.y - 65, 8, color);
  }
  if (s) {
    art.text(
      "AMMO · " + keyName("interact"),
      train.x - 450,
      TRACK_Y + 88,
      8,
      "#d8c394",
    );
  }

  const actors = [
    ...(s?.players || []).map((q) => ({ ...smooth(q, dt), isPlayer: true })),
    ...(s?.enemies || []).map((q) => smooth(q, dt)),
  ].sort((a, b) => a.y - b.y);
  for (const q of actors)
    if (visible(q.x)) {
      if (q.isPlayer) {
        art.person(q, time);
        if (q.shield > 0) {
          ctx.strokeStyle = "#90d7cd99";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(q.x, q.y - 12, 25, 34, 0, 0, 7);
          ctx.stroke();
        }
        if (q.inv > 0 && !q.down) {
          ctx.strokeStyle = q.color + "66";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(q.x, q.y, 24, 0, 7);
          ctx.stroke();
        }
        if (q.down) {
          art.text("REVIVE", q.x, q.y - 30, 9, "#ead5ae");
          if (q.revive > 0) {
            ctx.strokeStyle = "#c7d6b4";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(
              q.x,
              q.y,
              28,
              -Math.PI / 2,
              -Math.PI / 2 + (q.revive / 2.4) * Math.PI * 2,
            );
            ctx.stroke();
          }
        } else if (!q.dead)
          art.text(q.id === me ? "YOU" : q.name, q.x, q.y - 55, 9, q.color);
      } else art.enemy(q, time);
    }
  if (!s) {
    art.person(
      { x: 400, y: 720, aim: -0.3, color: COLORS[0], weapon: "rifle" },
      time,
    );
    art.person(
      { x: 500, y: 720, aim: 0.4, color: COLORS[1], weapon: "revolver" },
      time,
    );
  }
  for (const b of s?.bullets || []) {
    art.line(
      b.x - b.vx * 0.023,
      b.y - b.vy * 0.023,
      b.x,
      b.y,
      b.kind === "soul" ? "#bbddba" : b.enemy ? "#e3a078" : "#f6df9e",
      b.enemy ? 4 : 2,
    );
    art.ellipse(b.x, b.y, 3, 3, b.kind === "soul" ? "#c2dfbe" : "#fff1c0");
  }
  for (const a of lightArcs) {
    a.life -= dt;
    ctx.save();
    ctx.globalAlpha = Math.max(0, a.life / 0.18);
    ctx.shadowColor = "#c4aff3";
    ctx.shadowBlur = 12;
    const points = [];
    for (let i = 0; i <= 7; i++) {
      const k = i / 7;
      points.push({
        x:
          a.x +
          (a.x2 - a.x) * k +
          (i && i < 7 ? Math.sin(i * 17 + a.id) * 12 : 0),
        y:
          a.y +
          (a.y2 - a.y) * k +
          (i && i < 7 ? Math.cos(i * 11 + a.id) * 12 : 0),
      });
    }
    for (let i = 1; i < points.length; i++) {
      art.line(
        points[i - 1].x,
        points[i - 1].y,
        points[i].x,
        points[i].y,
        "#b9a0f1",
        5,
      );
      art.line(
        points[i - 1].x,
        points[i - 1].y,
        points[i].x,
        points[i].y,
        "#e8e4ff",
        1.5,
      );
    }
    ctx.restore();
  }
  lightArcs = lightArcs.filter((a) => a.life > 0);
  for (const q of particles) {
    q.life -= dt;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    q.vx *= 0.97;
    q.vy *= 0.97;
    ctx.globalAlpha = clamp(q.life * 2, 0, 1);
    art.ellipse(q.x, q.y, 2.5, 2.5, q.color);
  }
  ctx.globalAlpha = 1;
  particles = particles.filter((q) => q.life > 0);
  for (const q of floats) {
    q.life -= dt;
    q.y -= 32 * dt;
    ctx.globalAlpha = clamp(q.life * 2, 0, 1);
    art.text(q.text, q.x, q.y, 12, "#f8dfae");
  }
  ctx.globalAlpha = 1;
  floats = floats.filter((q) => q.life > 0);
  ctx.restore();
  const darkness =
    0.28 +
    Math.max(0, Math.sin((time - 35) / 85)) * 0.43 +
    (s?.weather === "storm" ? 0.1 : s?.weather === "blackout" ? 0.4 : 0);
  lc.setTransform(1, 0, 0, 1, 0, 0);
  lc.clearRect(0, 0, w, h);
  lc.fillStyle = `rgba(7,21,27,${darkness})`;
  lc.fillRect(0, 0, w, h);
  lc.globalCompositeOperation = "destination-out";
  function glow(x, y, r, strength = 1) {
    const sx = (x - cam.x) * zoom + w / 2,
      sy = (y - cam.y) * zoom + h / 2,
      g = lc.createRadialGradient(sx, sy, 0, sx, sy, r * zoom);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(1, "transparent");
    lc.fillStyle = g;
    lc.beginPath();
    lc.arc(sx, sy, r * zoom, 0, 7);
    lc.fill();
  }
  glow(train.x + 160, 650, 270, 0.85);
  for (const e of s?.enemies || []) if (e.boss) glow(e.x, e.y, 220, 0.65);
  glow(train.x - 140, 650, 150, 0.6);
  for (const q of s?.players || []) if (!q.dead) glow(q.x, q.y, 150, 0.7);
  for (const b of world.buildings)
    if (visible(b.x)) glow(b.x + 18, b.y + b.h - 20, 85, 0.6);
  lc.globalCompositeOperation = "source-over";
  ctx.drawImage(light, 0, 0, w, h);
  if (s?.weather === "dust") {
    ctx.fillStyle = "#cda66c30";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#dfc79e42";
    ctx.lineWidth = 1;
    for (let i = 0; i < 65; i++) {
      const x = (i * 157 + now * 0.4) % w,
        y = (i * 83 + now * 0.03) % h;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 45, y - 5);
      ctx.stroke();
    }
  }
  if (s?.weather === "storm") {
    ctx.strokeStyle = "#b4c8c856";
    for (let i = 0; i < 100; i++) {
      const x = (i * 91 + now * 0.1) % w,
        y = (i * 151 + now * 0.7) % h;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y + 13);
      ctx.stroke();
    }
    if (Math.sin(now * 0.0009) > 0.995) {
      ctx.fillStyle = "#eef2dc35";
      ctx.fillRect(0, 0, w, h);
    }
  }
  if (
    p &&
    s.phase === "playing" &&
    !s.cinematic &&
    $("settings").hidden &&
    !matchMedia("(pointer:coarse)").matches
  ) {
    ctx.save();
    ctx.strokeStyle = "#f0dfbc";
    ctx.lineWidth = 1.5;
    ctx.shadowColor = "#071b28";
    ctx.shadowBlur = 3;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(mouse.x + side * 5, mouse.y);
      ctx.lineTo(mouse.x + side * 13, mouse.y);
      ctx.moveTo(mouse.x, mouse.y + side * 5);
      ctx.lineTo(mouse.x, mouse.y + side * 13);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (s?.cinematic) {
    const c = s.cinematic,
      fade = Math.min(1, (c.duration - c.remaining) * 2, c.remaining * 2),
      bar = Math.min(85, h * 0.13);
    ctx.globalAlpha = fade;
    ctx.fillStyle = "#071217f5";
    ctx.fillRect(0, 0, w, bar);
    ctx.fillRect(0, h - bar, w, bar);
    art.text(
      c.title,
      w / 2,
      h * 0.74,
      Math.min(35, w / 22),
      "#ebc994",
      "center",
      "Georgia",
    );
    art.text(c.subtitle, w / 2, h * 0.74 + 30, Math.min(13, w / 40), "#ded9bf");
    ctx.globalAlpha = 1;
  }
  if (performance.now() > toastUntil) $("toast").textContent = "";
  if (train.moving && now - lastTrainSound > 390) {
    lastTrainSound = now;
    tone(68, 0.12, "triangle", 0.018);
  }
  requestAnimationFrame(render);
}
requestAnimationFrame(render);
