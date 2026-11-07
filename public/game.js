import {
  W,
  H,
  CX,
  CY,
  KITS,
  DEFAULT_KITS,
  BOSSES,
  COLORS,
  DEFAULT_BINDS,
  clamp,
} from "./boss-shared.js";
import { createArt } from "./boss-art.js";
const $ = (id) => document.getElementById(id),
  canvas = $("game"),
  ctx = canvas.getContext("2d"),
  art = createArt(ctx);
let saved = {};
try {
  saved = JSON.parse(localStorage.getItem("bossbound") || "{}");
} catch {}
let binds = { ...DEFAULT_BINDS };
for (const k of Object.keys(binds))
  if (typeof saved.binds?.[k] === "string") binds[k] = saved.binds[k];
let color = COLORS.includes(saved.color) ? saved.color : COLORS[0],
  selectedKit = DEFAULT_KITS.includes(saved.kit) ? saved.kit : "swordsman",
  profileUnlocks = [];
$("name").value = saved.name || "Challenger";
$("sound").checked = saved.sound !== false;
$("high-fx").checked = saved.highFx !== false;
let ws,
  me,
  state = null,
  inGame = false,
  lastEvent = 0,
  previous = performance.now(),
  packetAt = 0,
  scale = 1,
  cam = { x: CX, y: CY },
  mouse = { x: innerWidth / 2, y: innerHeight / 2 },
  particles = [],
  rings = [],
  arcs = [],
  slashes = [],
  floats = [],
  toastUntil = 0,
  waiting = null,
  audio = null,
  abilitySignature = "",
  campSignature = "";
const held = new Set(),
  touch = new Set(),
  positions = new Map();
const labels = {
  up: "Move north",
  down: "Move south",
  left: "Move west",
  right: "Move east",
  attack: "Basic attack",
  guard: "Guard",
  skill1: "Ability 1",
  skill2: "Ability 2",
  skill3: "Ability 3",
  ultimate: "Ultimate",
  dash: "Dodge",
  revive: "Hold to revive",
};
const icons = {
  swordsman: "╱",
  magician: "✧",
  defender: "◇",
  ember: "♨",
  frost: "❄",
  storm: "ϟ",
  eclipse: "◒",
};
function save() {
  try {
    localStorage.setItem(
      "bossbound",
      JSON.stringify({
        name: $("name").value,
        color,
        kit: selectedKit,
        binds,
        sound: $("sound").checked,
        highFx: $("high-fx").checked,
      }),
    );
  } catch {}
}
function key(a) {
  return binds[a]
    .replace("Key", "")
    .replace("Mouse0", "LMB")
    .replace("Mouse2", "RMB")
    .replace("ShiftLeft", "SHIFT")
    .replace("Space", "SPACE");
}
function initAudio() {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    audio.resume();
  } catch {}
}
function tone(f, d = 0.1, type = "sine", vol = 0.025) {
  if (!audio || !$("sound").checked) return;
  const o = audio.createOscillator(),
    g = audio.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, audio.currentTime);
  o.frequency.exponentialRampToValueAtTime(
    Math.max(25, f * 0.4),
    audio.currentTime + d,
  );
  g.gain.setValueAtTime(vol, audio.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + d);
  o.connect(g).connect(audio.destination);
  o.start();
  o.stop(audio.currentTime + d);
}
function send(m) {
  if (ws?.readyState === 1) ws.send(JSON.stringify(m));
}
function identity() {
  return {
    name: $("name").value.trim() || "Challenger",
    color,
    kit: selectedKit,
  };
}
function chooseKit(kit) {
  selectedKit = kit;
  save();
  renderClasses();
}
function renderClasses() {
  const root = $("class-picker");
  root.replaceChildren();
  for (const kit of [...DEFAULT_KITS, ...profileUnlocks]) {
    const k = KITS[kit];
    if (!k) continue;
    const b = document.createElement("button");
    b.className = "class-button" + (selectedKit === kit ? " selected" : "");
    b.style.setProperty("--kit-color", k.color);
    const i = document.createElement("i");
    i.textContent = icons[kit];
    const n = document.createElement("div");
    n.textContent = k.name;
    const sub = document.createElement("small");
    sub.textContent = DEFAULT_KITS.includes(kit)
      ? k.role.split(" · ")[0]
      : "BOSS SOUL";
    b.append(i, n, sub);
    b.onclick = () => chooseKit(kit);
    root.append(b);
  }
  const k = KITS[selectedKit];
  $("hero-class").replaceChildren();
  const b = document.createElement("b");
  b.textContent = k.name;
  const p = document.createElement("span");
  p.textContent =
    k.role +
    " · " +
    k.hp +
    " health. " +
    k.skills.map((s) => s.name).join(" · ");
  $("hero-class").append(b, p);
  $("unlocked-count").textContent = 3 + profileUnlocks.length + " / 7 MOVESETS";
}
async function boot() {
  try {
    const data = await fetch("/api/profile").then((r) => r.json());
    profileUnlocks = data.unlocks.filter(
      (x) => KITS[x] && !DEFAULT_KITS.includes(x),
    );
    if (typeof saved.kit === "string" && profileUnlocks.includes(saved.kit))
      selectedKit = saved.kit;
  } catch {}
  renderClasses();
  connect();
}
boot();
function connect() {
  ws = new WebSocket(
    `${location.protocol === "https:" ? "wss:" : "ws:"}//${location.host}`,
  );
  ws.onopen = () => {
    $("status").textContent = "Online · your next challenge awaits";
  };
  ws.onclose = () => {
    leave(false);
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
      particles = [];
      rings = [];
      arcs = [];
      positions.clear();
      abilitySignature = campSignature = "";
      for (const id of ["menu", "settings", "result", "party-screen", "camp"])
        $(id).hidden = true;
      $("hud").hidden = false;
      document.body.classList.add("in-game");
      save();
    }
    if (m.type === "state" && inGame) {
      state = m;
      packetAt = performance.now();
      for (const ev of m.events) if (lastEvent && ev.id > lastEvent) effect(ev);
      lastEvent = m.events.at(-1)?.id || lastEvent;
      const p = m.players.find((p) => p.id === me);
      if (p) {
        profileUnlocks = p.unlocks;
        if (selectedKit !== p.kit) {
          selectedKit = p.kit;
          save();
        }
      }
      updateHud();
    }
    if (m.type === "error") {
      $("status").textContent = m.message;
      toast(m.message);
    }
    if (m.type === "pong")
      $("network").textContent = Math.round(Date.now() - m.at) + " MS";
    if (m.type === "rooms") {
      const root = $("rooms");
      root.replaceChildren();
      for (const r of m.rooms) {
        const b = document.createElement("button");
        b.textContent = `${r.name} · ${r.players}/${r.capacity} · ${r.phase.toUpperCase()}`;
        b.onclick = () => join(r.code);
        root.append(b);
      }
    }
  };
}
function join(code = "PUBLIC") {
  initAudio();
  send({ type: "join", code, ...identity() });
}
function leave(notify = true) {
  if (notify) send({ type: "leave" });
  inGame = false;
  state = null;
  held.clear();
  touch.clear();
  document.body.classList.remove("in-game", "cinematic");
  for (const id of [
    "hud",
    "party-screen",
    "camp",
    "result",
    "settings",
    "touch",
  ])
    $(id).hidden = true;
  $("menu").hidden = false;
  renderClasses();
}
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
for (const id of ["exit", "party-leave", "result-leave"])
  $(id).onclick = () => leave();
$("start").onclick = () => {
  initAudio();
  send({ type: "start" });
};
$("party-kit").onchange = () =>
  send({ type: "equip", kit: $("party-kit").value });
$("claim-soul").onclick = () =>
  send({ type: "equip", kit: BOSSES[state.stage].id });
$("ready").onclick = () => send({ type: "ready" });
$("restart").onclick = () => send({ type: "restart" });
$("ascend").onclick = () => send({ type: "restart", ascend: true });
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
$("sound").onchange = $("high-fx").onchange = save;
$("reset").onclick = () => {
  binds = { ...DEFAULT_BINDS };
  renderBindings();
  save();
};
function renderBindings() {
  const root = $("bindings");
  root.replaceChildren();
  for (const [a, label] of Object.entries(labels)) {
    const row = document.createElement("div");
    row.className = "binding";
    const s = document.createElement("span");
    s.textContent = label;
    const b = document.createElement("button");
    b.textContent = key(a);
    b.onclick = () => {
      waiting = a;
      b.textContent = "PRESS A KEY…";
    };
    row.append(s, b);
    root.append(row);
  }
}
function bind(code) {
  if (!waiting) return;
  const other = Object.keys(binds).find(
    (a) => a !== waiting && binds[a] === code,
  );
  if (other) binds[other] = binds[waiting];
  binds[waiting] = code;
  waiting = null;
  renderBindings();
  abilitySignature = "";
  save();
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
function tap(action) {
  touch.add(action);
  setTimeout(() => touch.delete(action), 140);
}
setInterval(() => {
  if (!inGame || !state) return;
  const p = state.players.find((p) => p.id === me);
  if (!p) return;
  const i = {},
    active =
      state.phase === "playing" && !state.cinematic && $("settings").hidden;
  for (const a of Object.keys(binds))
    i[a] = active && (held.has(binds[a]) || touch.has(a));
  if (active) {
    i.left ||= held.has("ArrowLeft");
    i.right ||= held.has("ArrowRight");
    i.up ||= held.has("ArrowUp");
    i.down ||= held.has("ArrowDown");
  }
  i.aimX = cam.x + (mouse.x - innerWidth / 2) / scale;
  i.aimY = cam.y + (mouse.y - innerHeight / 2) / scale;
  if (matchMedia("(pointer:coarse)").matches && state.boss) {
    i.aimX = state.boss.x;
    i.aimY = state.boss.y;
  }
  i.aim = Math.atan2(i.aimY - p.y, i.aimX - p.x);
  send({ type: "input", input: i });
}, 1000 / 60);
setInterval(() => send({ type: "ping", at: Date.now() }), 2000);
function toast(s) {
  $("toast").textContent = s;
  toastUntil = performance.now() + 2400;
}
function updateHud() {
  const s = state,
    p = s.players.find((p) => p.id === me);
  if (!p) return;
  const k = KITS[p.kit],
    spec = BOSSES[s.stage],
    boss = s.boss;
  document.body.classList.toggle("cinematic", !!s.cinematic);
  $("room").textContent = s.roomName + " · " + s.code;
  $("boss-title").textContent = spec.name;
  $("boss-subtitle").textContent =
    `${spec.title.toUpperCase()} · ${s.stage + 1} / 4${s.ascension ? " · ASCENSION " + s.ascension : ""}${boss?.inv > 0 ? " · WARD ACTIVE" : ""}`;
  $("boss-hud").style.setProperty("--boss-color", spec.color);
  $("boss-hud").querySelector(".boss-health i").style.width =
    (boss ? Math.max(0, (boss.hp / boss.maxHp) * 100) : 100) + "%";
  $("phase-pips").replaceChildren();
  for (let i = 1; i <= spec.phases; i++) {
    const n = document.createElement("i");
    n.className = i <= (boss?.phase || 1) ? "active" : "";
    $("phase-pips").append(n);
  }
  $("attack-warning").textContent = s.attackUntil > s.time ? s.attackName : "";
  const crew = $("crew");
  crew.replaceChildren();
  for (const q of s.players) {
    const row = document.createElement("div");
    row.className = "crew-member";
    row.style.setProperty("--c", KITS[q.kit].color);
    const name = document.createElement("div");
    name.textContent = (q.id === me ? "YOU" : q.name) + (q.bot ? " · BOT" : "");
    const hp = document.createElement("span");
    hp.textContent = q.dead ? "LOST" : q.down ? "DOWN" : Math.ceil(q.hp);
    name.append(hp);
    const bar = document.createElement("div");
    bar.className = "bar";
    const fill = document.createElement("i");
    fill.style.width = (q.hp / q.maxHp) * 100 + "%";
    bar.append(fill);
    row.append(name, bar);
    crew.append(row);
  }
  const root = $("abilities"),
    signature = p.kit + Object.values(binds).join(",");
  if (signature !== abilitySignature) {
    abilitySignature = signature;
    root.replaceChildren();
    k.skills.forEach((skill, i) => {
      const b = document.createElement("button");
      b.className = "ability";
      const small = document.createElement("small");
      small.textContent = key("skill" + (i + 1));
      const name = document.createElement("b");
      name.textContent = skill.name;
      const cd = document.createElement("em");
      const line = document.createElement("i");
      line.className = "recharge";
      b.append(small, name, cd, line);
      b.title = skill.description;
      b.onclick = () => tap("skill" + (i + 1));
      root.append(b);
    });
  }
  for (let i = 0; i < 3; i++) {
    const b = root.children[i],
      remaining = p.cooldowns[i];
    b.querySelector("em").textContent =
      remaining > 0.05 ? remaining.toFixed(1) : "";
    b.querySelector(".recharge").style.width =
      (1 - remaining / k.skills[i].cooldown) * 100 + "%";
    b.style.opacity = remaining > 0 ? ".6" : "1";
  }
  $("ultimate").classList.toggle("ready", p.energy >= 100);
  $("ultimate").querySelector("i").style.width = p.energy + "%";
  $("ultimate").querySelector("span").textContent =
    `${key("ultimate")} · ${k.ultimate.name.toUpperCase()} · ${p.energy >= 100 ? "READY" : Math.floor(p.energy) + "%"}`;
  $("combat-status").replaceChildren();
  for (const label of [
    k.name.toUpperCase(),
    Math.ceil(p.stamina) + " STAMINA",
    p.shield > 0 ? Math.ceil(p.shield) + " SHIELD" : "",
    p.slowUntil > s.time ? "CHILLED" : "",
  ])
    if (label) {
      const n = document.createElement("div");
      n.textContent = label;
      $("combat-status").append(n);
    }
  const down = s.players.find(
    (q) =>
      q.id !== me && q.down && !q.dead && Math.hypot(q.x - p.x, q.y - p.y) < 75,
  );
  $("prompt").textContent = p.down
    ? `DOWNED · ${Math.ceil(p.down)}s · a teammate can revive you`
    : p.dead
      ? "Spectating · return when the boss falls"
      : down
        ? `HOLD ${key("revive")} · REVIVE ${down.name} ${Math.floor((down.revive / 2.5) * 100)}%`
        : "";
  $("party-screen").hidden = s.phase !== "lobby";
  if (s.phase === "lobby") {
    $("party-name").textContent = s.roomName;
    $("invite").textContent =
      `INVITE ${s.code} · ${s.capacity} PLAYERS · ${s.botFill ? "BOT FILL ON" : "NO BOTS"}`;
    const list = $("party-players");
    list.replaceChildren();
    for (const q of s.players) {
      const row = document.createElement("div");
      row.className = "party-person";
      const n = document.createElement("span");
      n.textContent = q.name;
      n.style.color = KITS[q.kit].color;
      const role = document.createElement("small");
      role.textContent =
        KITS[q.kit].name +
        (q.id === s.host ? " · HOST" : q.bot ? " · BOT" : "");
      row.append(n, role);
      list.append(row);
    }
    const select = $("party-kit"),
      signature = [...p.unlocks, p.kit].join(",");
    if (select.dataset.signature !== signature) {
      select.dataset.signature = signature;
      select.replaceChildren();
      for (const kit of [...DEFAULT_KITS, ...p.unlocks]) {
        const option = document.createElement("option");
        option.value = kit;
        option.textContent = KITS[kit].name;
        select.append(option);
      }
      select.value = p.kit;
    }
    $("start").hidden = s.host !== me;
  }
  $("camp").hidden = s.phase !== "camp" || !!s.cinematic;
  if (!$("camp").hidden) {
    $("camp-title").textContent = KITS[spec.id].name + " claimed.";
    $("camp-copy").textContent =
      "Your new moveset uses the boss’s power at player strength. Equip a soul or stay with your current class.";
    $("camp-timer").textContent =
      `Next: ${BOSSES[s.stage + 1].name} · ${Math.ceil(s.campTime)}s`;
    const sig = [...p.unlocks, p.kit].join(",");
    if (sig !== campSignature) {
      campSignature = sig;
      const list = $("loadout-picker");
      list.replaceChildren();
      for (const kit of [...DEFAULT_KITS, ...p.unlocks]) {
        const data = KITS[kit],
          b = document.createElement("button");
        b.className = "loadout-card" + (p.kit === kit ? " selected" : "");
        b.style.setProperty("--kit-color", data.color);
        const icon = document.createElement("i");
        icon.textContent = icons[kit];
        const title = document.createElement("h3");
        title.textContent = data.name;
        const desc = document.createElement("p");
        desc.textContent = data.skills.map((v) => v.name).join(" · ");
        const stat = document.createElement("small");
        stat.textContent = data.role + " · " + data.hp + " HP";
        b.append(icon, title, desc, stat);
        b.onclick = () => send({ type: "equip", kit });
        list.append(b);
      }
    }
    $("ready").textContent = s.ready.includes(me)
      ? "READY · WAITING FOR THE PARTY"
      : "READY FOR THE NEXT BOSS →";
  }
  $("result").hidden = !["won", "lost"].includes(s.phase) || !!s.cinematic;
  if (!$("result").hidden) {
    $("result-eyebrow").textContent =
      s.phase === "won"
        ? "ALL FOUR SOULS CLAIMED"
        : "YOUR CLAIMED SOULS REMAIN";
    $("result-title").textContent =
      s.phase === "won" ? "Power answers power." : "Return stronger.";
    $("result-stats").textContent =
      `${s.stage + 1} bosses reached · ${p.unlocks.length} boss movesets unlocked${s.ascension ? " · ascension " + s.ascension : ""}`;
    $("claim-soul").hidden = !p.unlocks.includes(spec.id);
    $("claim-soul").textContent =
      p.kit === spec.id
        ? KITS[spec.id].name.toUpperCase() + " EQUIPPED"
        : "EQUIP " + KITS[spec.id].name.toUpperCase();
    $("ascend").hidden = s.phase !== "won" || s.host !== me;
    $("restart").hidden = s.host !== me;
  }
  $("touch").hidden =
    !matchMedia("(pointer:coarse)").matches ||
    s.phase !== "playing" ||
    !!s.cinematic;
  $("help").textContent =
    `WASD MOVE · ${key("attack")} ATTACK · ${key("guard")} GUARD · ${key("dash")} DODGE · ${key("skill1")}/${key("skill2")}/${key("skill3")} ABILITIES · ${key("ultimate")} ULTIMATE · ${key("revive")} REVIVE`;
}
function burst(x, y, color, n = 24, speed = 180, ice = false) {
  const limit = $("high-fx").checked ? 850 : 160;
  n = $("high-fx").checked ? n : Math.ceil(n * 0.35);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2,
      v = (0.3 + Math.random()) * speed;
    particles.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      color,
      life: 0.35 + Math.random() * 0.55,
      max: 0.9,
      size: 8 + Math.random() * 20,
      ice,
    });
  }
  if (particles.length > limit) particles.splice(0, particles.length - limit);
}
function ring(x, y, r, color, life = 0.6, kind = "pulse") {
  rings.push({ x, y, r, color, life, max: life, kind });
  if (rings.length > 50) rings.shift();
}
function effect(e) {
  if (e.type === "hit") {
    burst(e.x, e.y, e.color, 8, 80);
    floats.push({
      x: e.x + (Math.random() - 0.5) * 25,
      y: e.y - 35,
      text: String(e.damage),
      life: 0.55,
    });
    tone(160, 0.035, "triangle", 0.009);
  }
  if (["cast", "ward", "guard"].includes(e.type)) {
    ring(e.x, e.y, e.type === "ward" ? 55 : 36, e.color, 0.35);
    burst(e.x, e.y, e.color, 10, 95);
  }
  if (e.type === "slash") {
    slashes.push({ ...e, life: 0.24, max: 0.24 });
    burst(
      e.x + Math.cos(e.angle) * 70,
      e.y + Math.sin(e.angle) * 70,
      e.color,
      8,
      75,
    );
    tone(270, 0.08, "triangle", 0.013);
  }
  if (e.type === "spell")
    ring(e.x, e.y, e.r * 0.5, e.color, e.delay + 0.3, e.kind);
  if (e.type === "impact") {
    ring(e.x, e.y, e.r || 130, e.color, 0.6, e.kind);
    burst(e.x, e.y, e.color, 36, 230, e.kind === "frost");
    tone(e.r > 200 ? 85 : 170, 0.15, "triangle", 0.017);
    if (e.kind === "slash" || e.kind === "whirl")
      for (let i = 0; i < 3; i++)
        slashes.push({
          x: e.x,
          y: e.y,
          r: (e.r || 130) * (0.65 + Math.random() * 0.35),
          angle: Math.random() * Math.PI * 2,
          color: e.color,
          life: 0.3,
          max: 0.3,
        });
    if (e.shape === "beam")
      slashes.push({
        ...e,
        r: e.length / 2,
        life: 0.35,
        max: 0.35,
        beam: true,
      });
  }
  if (e.type === "arc" || e.type === "blink") {
    arcs.push({ ...e, life: 0.25, max: 0.25 });
    burst(e.x2, e.y2, e.color, 20, 150);
  }
  if (e.type === "ultimate") {
    toast(e.name.toUpperCase());
    ring(e.x, e.y, 180, e.color, 0.8, "star");
    burst(e.x, e.y, e.color, 70, 260);
    tone(100, 0.65, "sawtooth", 0.015);
  }
  if (e.type === "phase") {
    toast("PHASE " + e.phase);
    ring(e.x, e.y, 450, e.color, 1, "star");
    burst(e.x, e.y, e.color, 90, 350);
    tone(70, 0.6, "triangle");
  }
  if (e.type === "bossdeath") {
    ring(e.x, e.y, 520, e.color, 1.5, "star");
    burst(e.x, e.y, e.color, 140, 400, e.boss === "frost");
    tone(75, 1, "triangle");
  }
  if (e.type === "hurt") burst(e.x, e.y, e.color, 12, 110);
  if (e.type === "revive") {
    ring(e.x, e.y, 75, e.color, 0.7);
    toast("Teammate revived");
  }
  if (e.type === "down") toast(e.name + " is down · hold revive nearby");
  if (e.type === "bossmove") tone(180, 0.15, "triangle", 0.012);
}
function smooth(p, dt) {
  let d = positions.get(p.id);
  if (!d) {
    d = { x: p.x, y: p.y };
    positions.set(p.id, d);
  }
  if (Math.hypot(p.x - d.x, p.y - d.y) > 130) {
    d.x = p.x;
    d.y = p.y;
  }
  const f = 1 - Math.exp(-25 * dt);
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
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#0d1020";
  ctx.fillRect(0, 0, w, h);
  const s = state,
    stage = s?.stage || 0,
    time = s?.time ?? now / 1000,
    p = s?.players.find((q) => q.id === me);
  scale = w < 800 ? Math.max(0.45, w / 950) : Math.min(w / W, h / H);
  const goal =
    s?.cinematic && s.boss
      ? { x: s.boss.x, y: s.boss.y + 70 }
      : w < 800 && p
        ? { x: clamp(p.x, 470, 930), y: CY }
        : { x: CX, y: CY };
  cam.x += (goal.x - cam.x) * (1 - Math.exp(-4 * dt));
  cam.y += (goal.y - cam.y) * (1 - Math.exp(-4 * dt));
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(scale, scale);
  ctx.translate(-cam.x, -cam.y);
  art.floor(stage, time, s?.boss?.phase || 1);
  for (const z of s?.zones || []) if (!z.done) art.warning(z, time);
  for (const f of s?.fields || [])
    if (!f.done) {
      ctx.save();
      ctx.globalAlpha = 0.12;
      art.ellipse(f.x, f.y, f.r, f.r, f.color);
      ctx.restore();
      if (f.kind === "meteor" || f.kind === "arcane") {
        const progress = clamp(1 - (f.at - time) / 1.1, 0, 1),
          x = f.x - 110 * (1 - progress),
          y = f.y - 360 * (1 - progress);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        art.line(x - 50, y - 130, x, y, f.color, 13);
        art.ellipse(x, y, 19, 25, "#fff3df");
        const t = art.texture(f.color);
        if (t) ctx.drawImage(t, x - 65, y - 65, 130, 130);
        ctx.restore();
      }
      if (f.kind === "void") {
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(time * 2);
        ctx.strokeStyle = f.color + "88";
        ctx.lineWidth = 3;
        for (let i = 0; i < 3; i++) {
          ctx.rotate((Math.PI * 2) / 3);
          ctx.beginPath();
          ctx.arc(0, 0, f.r * 0.6, 0, 1.1);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  for (const e of s?.adds || []) {
    const color = BOSSES[stage].color;
    art.ellipse(e.x, e.y + 10, 18, 7, "#0008");
    if (e.type === "crystal")
      art.polygon(
        [
          [e.x, e.y - 28],
          [e.x + 19, e.y],
          [e.x, e.y + 21],
          [e.x - 19, e.y],
        ],
        "#b7e2f299",
        color,
      );
    else art.ellipse(e.x, e.y, 15, 19, color + "88");
    art.ellipse(e.x, e.y - 6, 6, 9, "#e5e4ee");
  }
  const boss = s?.boss || {
    id: "ember",
    x: 850,
    y: 440,
    angle: 2,
    phase: 2,
    hp: 1,
  };
  if (boss.hp > 0)
    art.boss(
      {
        ...boss,
        x: s ? smooth({ ...boss, id: "boss" }, dt).x : boss.x,
        y: s ? smooth({ ...boss, id: "boss" }, dt).y : boss.y,
      },
      time,
    );
  for (const q of s?.players || []) {
    const draw = smooth(q, dt);
    art.player(draw, time);
    if (!q.dead) {
      art.text(
        q.id === me ? "YOU" : q.name,
        draw.x,
        draw.y - 69,
        11,
        KITS[q.kit].color,
      );
      if (q.down) {
        art.text("REVIVE", draw.x, draw.y - 40, 10, "#e9cee7");
        if (q.revive > 0) {
          ctx.strokeStyle = "#d3c5ef";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(
            draw.x,
            draw.y,
            31,
            -Math.PI / 2,
            -Math.PI / 2 + (q.revive / 2.5) * Math.PI * 2,
          );
          ctx.stroke();
        }
      }
    }
  }
  if (!s)
    for (let i = 0; i < 3; i++)
      art.player(
        {
          id: "demo" + i,
          x: 440 + i * 125,
          y: 700,
          kit: DEFAULT_KITS[i],
          aim: -0.8 - i * 0.6,
          hp: 100,
          shield: i === 2 ? 40 : 0,
        },
        time,
      );
  for (const q of s?.projectiles || []) {
    const lag = Math.min(0.06, (performance.now() - packetAt) / 1000),
      x = q.x + q.vx * lag,
      y = q.y + q.vy * lag;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.shadowColor = q.color;
    ctx.shadowBlur = $("high-fx").checked ? 14 : 0;
    art.line(
      x - q.vx * 0.035,
      y - q.vy * 0.035,
      x,
      y,
      q.color,
      q.kind === "crescent" ? 8 : q.enemy ? 5 : 4,
    );
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(q.vy, q.vx));
    if (q.kind === "frost") {
      art.polygon(
        [
          [-17, -5],
          [23, 0],
          [-17, 5],
          [-8, 0],
        ],
        "#e0f8ff",
        q.color,
      );
    } else if (q.kind === "crescent") {
      ctx.strokeStyle = q.color;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, 24, -1.2, 1.2);
      ctx.stroke();
    } else if (q.kind === "void") {
      art.polygon(
        [
          [0, -13],
          [18, 0],
          [0, 13],
          [-18, 0],
        ],
        "#312340",
        q.color,
      );
    } else if (q.kind === "fire" || q.kind === "ember") {
      art.polygon(
        [
          [19, 0],
          [-18, -9],
          [-9, 0],
          [-23, 8],
        ],
        q.color,
      );
    }
    ctx.restore();
    const t = art.texture(q.color, q.kind === "frost");
    if (t) ctx.drawImage(t, x - 17, y - 17, 34, 34);
    ctx.restore();
  }
  for (const a of arcs) {
    a.life -= dt;
    ctx.save();
    ctx.globalAlpha = Math.max(0, a.life / a.max);
    ctx.globalCompositeOperation = "lighter";
    for (let i = 1; i <= 7; i++) {
      const k = (i - 1) / 7,
        K = i / 7,
        x = a.x + (a.x2 - a.x) * k,
        y = a.y + (a.y2 - a.y) * k,
        X = a.x + (a.x2 - a.x) * K + (i < 7 ? Math.sin(i * 13) * 12 : 0),
        Y = a.y + (a.y2 - a.y) * K + (i < 7 ? Math.cos(i * 17) * 12 : 0);
      art.line(x, y, X, Y, a.color, 5);
      art.line(x, y, X, Y, "#fff2ff", 1);
    }
    ctx.restore();
  }
  arcs = arcs.filter((a) => a.life > 0);
  for (const r of rings) {
    r.life -= dt;
    const n = 1 - r.life / r.max;
    ctx.save();
    ctx.globalAlpha = Math.max(0, (1 - n) * 0.75);
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = r.color;
    ctx.lineWidth = r.kind === "star" ? 5 : 3;
    ctx.beginPath();
    ctx.ellipse(
      r.x,
      r.y,
      r.r * (0.2 + n * 0.8),
      r.r * (0.2 + n * 0.8),
      0,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
    if (r.kind === "star" || r.kind === "storm") {
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 + n;
        art.line(
          r.x + Math.cos(a) * r.r * n * 0.4,
          r.y + Math.sin(a) * r.r * n * 0.4,
          r.x + Math.cos(a) * r.r * n,
          r.y + Math.sin(a) * r.r * n,
          r.color,
          2,
        );
      }
    }
    ctx.restore();
  }
  rings = rings.filter((r) => r.life > 0);
  for (const a of slashes) {
    a.life -= dt;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = Math.max(0, a.life / a.max);
    ctx.strokeStyle = a.color;
    ctx.lineWidth = a.beam ? a.width || 60 : 12;
    ctx.beginPath();
    if (a.beam) {
      ctx.moveTo(a.x - Math.cos(a.angle) * a.r, a.y - Math.sin(a.angle) * a.r);
      ctx.lineTo(a.x + Math.cos(a.angle) * a.r, a.y + Math.sin(a.angle) * a.r);
    } else ctx.arc(a.x, a.y, a.r, a.angle - 0.9, a.angle + 0.9);
    ctx.stroke();
    ctx.restore();
  }
  slashes = slashes.filter((a) => a.life > 0);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const q of particles) {
    q.life -= dt;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    q.vx *= 0.97;
    q.vy *= 0.97;
    ctx.globalAlpha = Math.max(0, q.life / q.max) * 0.62;
    const t = art.texture(q.color, q.ice),
      size = q.size * (0.3 + q.life);
    if (t) ctx.drawImage(t, q.x - size, q.y - size, size * 2, size * 2);
    else art.ellipse(q.x, q.y, 2, 2, q.color);
  }
  ctx.restore();
  particles = particles.filter((q) => q.life > 0);
  for (const f of floats) {
    f.life -= dt;
    f.y -= 35 * dt;
    ctx.globalAlpha = Math.max(0, f.life / 0.55);
    art.text(f.text, f.x, f.y, 15, "#fff0e5");
  }
  ctx.globalAlpha = 1;
  floats = floats.filter((f) => f.life > 0);
  ctx.restore();
  if (
    inGame &&
    s?.phase === "playing" &&
    !s.cinematic &&
    $("settings").hidden &&
    !matchMedia("(pointer:coarse)").matches
  ) {
    ctx.strokeStyle = KITS[p?.kit || "swordsman"].color;
    ctx.lineWidth = 1.5;
    for (const n of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(mouse.x + n * 5, mouse.y);
      ctx.lineTo(mouse.x + n * 12, mouse.y);
      ctx.moveTo(mouse.x, mouse.y + n * 5);
      ctx.lineTo(mouse.x, mouse.y + n * 12);
      ctx.stroke();
    }
  }
  if (s?.cinematic) {
    const c = s.cinematic,
      alpha = Math.min(1, (c.duration - c.remaining) * 2, c.remaining * 2),
      bar = Math.min(90, h * 0.13);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#090e1af8";
    ctx.fillRect(0, 0, w, bar);
    ctx.fillRect(0, h - bar, w, bar);
    art.text(
      c.title,
      w / 2,
      h * 0.73,
      Math.min(38, w / 24),
      "#efcce9",
      "Georgia",
    );
    art.text(c.subtitle, w / 2, h * 0.73 + 31, Math.min(13, w / 40), "#bdb4cf");
    ctx.restore();
  }
  if (now > toastUntil) $("toast").textContent = "";
  requestAnimationFrame(render);
}
requestAnimationFrame(render);
