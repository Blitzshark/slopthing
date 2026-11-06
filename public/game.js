import {
  makeWorld,
  COLORS,
  DEFAULT_BINDS,
  WEAPONS,
  ITEM_INFO,
  TRACK_Y,
  clamp,
  onTrain,
  nearEngine,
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
  saved = JSON.parse(localStorage.getItem("last-lantern") || "{}");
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
  floats = [],
  waiting = null,
  audio = null,
  lastTrainSound = 0,
  slot = 0,
  toastUntil = 0,
  lastWeaponCount = 1,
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
  repair: "Repair / extinguish train",
  fuel: "Load coal",
  sprint: "Sprint",
};
function save() {
  try {
    localStorage.setItem(
      "last-lantern",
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
  document.body.classList.remove("cinematic");
  state = null;
  held.clear();
  touch.clear();
  for (const id of ["hud", "crew-screen", "result", "touch", "settings"])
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
      state = null;
      lastEvent = 0;
      slot = 0;
      lastWeaponCount = 1;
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
        slot = 0;
        lastWeaponCount = 1;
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
  slot = 0;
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
    .replace("Mouse2", "RIGHT CLICK");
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
  $("route").textContent =
    `${(Math.max(0, s.train.x - 480) / 1000).toFixed(1)} / 7.6 KM · ${world.stations[s.station].name.toUpperCase()}`;
  const boss = s.enemies.find((e) => e.maxHp > 500);
  $("objective").textContent = boss
    ? "Defeat " +
      (boss.type === "marshal" ? "the Iron Marshal" : "the Bellkeeper")
    : s.station === 5
      ? "Return to the engine and escape"
      : s.train.moving
        ? "Protect the train. Stay aboard."
        : s.station === 0
          ? "Scavenge supplies, then use the locomotive."
          : "Scavenge this stop. Refuel and repair before leaving.";
  $("resources").innerHTML =
    `<div class="resource">BOILER FUEL<strong>${Math.ceil(s.train.fuel)}%</strong><div class="bar"><i style="width:${s.train.fuel}%"></i></div></div><div class="resource">TRAIN HULL<strong>${Math.max(0, Math.ceil(s.train.hp))} / 400</strong><div class="bar"><i style="width:${Math.max(0, s.train.hp / 4)}%"></i></div></div><div class="resource">CREW FUNDS<strong>$${s.cash}</strong><div class="bar"><i style="width:100%"></i></div></div>`;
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
    fill.style.width = q.hp + "%";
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
  bag.querySelector("b").textContent =
    `COAL ${p.inventory.coal} · PARTS ${p.inventory.scrap}`;
  bag.querySelector("em").textContent =
    `KITS ${p.inventory.medkit} · STAMINA ${Math.ceil(p.stamina)}%`;
  $("boss").hidden = !boss;
  if (boss) {
    $("boss").innerHTML =
      `${boss.type === "marshal" ? "THE IRON MARSHAL" : "THE BELLKEEPER"}<div class="bar"><i style="width:${Math.max(0, (boss.hp / boss.maxHp) * 100)}%"></i></div>`;
  }
  $("event").hidden = s.eventUntil < s.time || !!s.cinematic;
  $("event").textContent = s.eventTitle;
  let prompt = "";
  const down = s.players.find(
      (q) =>
        q.id !== me &&
        q.down > 0 &&
        !q.dead &&
        Math.hypot(q.x - p.x, q.y - p.y) < 70,
    ),
    item = s.items
      .filter((q) => Math.hypot(q.x - p.x, q.y - p.y) < 65)
      .sort(
        (a, b) =>
          Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y),
      )[0];
  if (p.down > 0)
    prompt = "DOWNED · " + Math.ceil(p.down) + "s · a crewmate can revive you";
  else if (p.dead)
    prompt = "Your journey ended. The crew can recover you at the next stop.";
  else if (down)
    prompt = `HOLD ${keyName("interact")} · REVIVE ${down.name} ${Math.floor((down.revive / 2.4) * 100)}%`;
  else if (item)
    prompt = `${keyName("interact")} · ${ITEM_INFO[item.type]?.name || item.type}${item.cost ? " · $" + item.cost : ""}`;
  else if (nearEngine(p, s.train))
    prompt = boss
      ? "The way forward is blocked by the boss."
      : `${keyName("interact")} · ${s.station === 5 ? "ESCAPE" : s.train.moving ? "STOP TRAIN" : "DRIVE TRAIN"} · ${keyName("fuel")} LOAD COAL · ${keyName("repair")} REPAIR`;
  else if (onTrain(p, s.train, 50))
    prompt = `${keyName("fuel")} LOAD COAL · ${keyName("repair")} REPAIR · ${keyName("heal")} HEAL`;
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
        ? "THE FRONTIER IS BEHIND YOU"
        : "ANOTHER TRAIN LOST TO THE DESERT";
    $("result-title").textContent =
      s.phase === "won" ? "You kept the light." : "End of the line.";
    $("result-stats").textContent =
      `${((s.train.x - 480) / 1000).toFixed(1)} km traveled · ${s.kills} enemies defeated · $${s.cash} collected`;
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
    if (e.player === state.players.find((q) => q.id === me)?.name) {
      toast("Collected " + (ITEM_INFO[e.name]?.name || e.name));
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
  zoom = Math.max(w / 1450, h / 1000) * (s?.cinematic ? 0.92 : 1);
  zoom = clamp(zoom, 0.55, 1.8);
  cam.w = w / zoom;
  cam.h = h / zoom;
  const goal = s?.cinematic
    ? { x: s.cinematic.x, y: s.cinematic.y }
    : p && !p.dead
      ? p
      : { x: train.x, y: 610 };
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
  art.ground(world, cam, time);
  const visible = (x) => Math.abs(x - cam.x) < cam.w / 2 + 320;
  for (const b of world.buildings) if (visible(b.x)) art.building(b, time);
  for (const q of world.props) if (visible(q.x)) art.prop(q);
  for (const q of s?.items || []) if (visible(q.x)) art.item(q, time);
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
  art.train(train, time);
  const actors = [
    ...(s?.players || []).map((q) => ({ ...smooth(q, dt), isPlayer: true })),
    ...(s?.enemies || []).map((q) => smooth(q, dt)),
  ].sort((a, b) => a.y - b.y);
  for (const q of actors)
    if (visible(q.x)) {
      if (q.isPlayer) {
        art.person(q, time);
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
    (s?.weather === "storm" ? 0.1 : 0);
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
