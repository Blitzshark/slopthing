import { drawFireEffect, drawFireQte } from "./combat-vfx.js";
import { BOSS_STORIES, storyBeat } from "./boss-lore.js";
import {
  W,
  H,
  CX,
  CY,
  KITS,
  DEFAULT_KITS,
  BOSSES,
  bossSelection,
  shuffleBosses,
  DIFFICULTIES,
  ALTERNATE_MOVES,
  UPGRADE_STATS,
  equippedSkills,
  REVIVE_SECONDS,
  COLORS,
  DEFAULT_BINDS,
  loadBinds,
  clamp,
} from "./boss-shared.js";
import { createArt } from "./boss-art.js";
import {
  drawAbility,
  drawProjectile,
  drawScar,
  drawMelee,
} from "./boss-effects.js";
const $ = (id) => document.getElementById(id),
  canvas = $("game"),
  ctx = canvas.getContext("2d"),
  art = createArt(ctx);
let saved = {};
try {
  saved = JSON.parse(localStorage.getItem("bossbound") || "{}");
} catch {}
let binds = loadBinds(saved);
let selectedBosses = bossSelection(saved.bosses);
if (!selectedBosses.length) selectedBosses = [shuffleBosses()[0]];
let profile = {
  coins: 150,
  upgrades: {},
  moves: {},
  loadouts: {},
  unlocks: [],
};
let color = COLORS.includes(saved.color) ? saved.color : COLORS[0],
  selectedKit = DEFAULT_KITS.includes(saved.kit) ? saved.kit : "swordsman",
  profileUnlocks = [],
  selectedBase = DEFAULT_KITS.includes(saved.baseKit)
    ? saved.baseKit
    : DEFAULT_KITS.includes(selectedKit)
      ? selectedKit
      : "swordsman";
$("name").value = saved.name || "Challenger";
$("sound").checked = saved.sound !== false;
$("auto-fire").checked = saved.autoFire !== false;
$("high-fx").checked = saved.highFx === true;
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
  fireEffects = [],
  toastUntil = 0,
  warmedRiftFloors = false,
  waiting = null,
  audio = null,
  abilitySignature = "",
  campSignature = "",
  bagSignature = "",
  lastHud = 0;
const held = new Set(),
  pressed = new Map(),
  tapped = new Set(),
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
  dash: "Movement dodge",
  dodgeLeft: "Dodge left",
  dodgeRight: "Dodge right",
  revive: "Interact / hold to revive",
  bag: "Moveset bag",
};
const icons = {
  swordsman: "╱",
  magician: "✧",
  defender: "◇",
  ember: "♨",
  frost: "❄",
  storm: "ϟ",
  eclipse: "◒",
  thorn: "♧",
  iron: "▣",
  tide: "≈",
  sand: "⌛",
};
function portrait(icon, kit) {
  icon.textContent = icons[kit];
}
function save() {
  try {
    localStorage.setItem(
      "bossbound",
      JSON.stringify({
        name: $("name").value,
        color,
        kit: selectedKit,
        baseKit: selectedBase,
        binds,
        bosses: selectedBosses,
        bindVersion: 2,
        sound: $("sound").checked,
        autoFire: $("auto-fire").checked,
        highFx: $("high-fx").checked,
      }),
    );
  } catch {}
}
function key(a) {
  return binds[a]
    .replace("Key", "")
    .replace("Digit", "")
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
    baseKit: selectedBase,
  };
}
function chooseKit(kit) {
  selectedKit = kit;
  if (DEFAULT_KITS.includes(kit)) selectedBase = kit;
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
    portrait(i, kit);
    const n = document.createElement("div");
    n.textContent = k.name;
    const sub = document.createElement("small");
    sub.textContent = DEFAULT_KITS.includes(kit)
      ? k.role.split(" · ")[0]
      : "UNLOCKED";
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
    Math.round(
      k.hp * (1 + (profile.upgrades?.[selectedKit]?.vitality || 0) * 0.12),
    ) +
    " health. " +
    equippedSkills({
      kit: selectedKit,
      skillSlots: profile.loadouts?.[selectedKit],
    })
      .map((s) => s.name)
      .join(" · ");
  $("hero-class").append(b, p);
  $("unlocked-count").textContent =
    3 + profileUnlocks.length + " / " + Object.keys(KITS).length + " MOVESETS";
}
async function boot() {
  try {
    const data = await fetch("/api/profile").then((r) => r.json());
    profile = data;
    if (data.username) $("name").value = data.username;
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
    $("status").textContent = "Online";
    if ($("name").value && $("name").value !== "Challenger")
      send({ type: "identity", name: $("name").value });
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
      if (m.username) $("name").value = m.username;
      inGame = true;
      state = null;
      lastEvent = 0;
      particles = [];
      fireEffects = [];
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
      const oldPhase = state?.phase;
      const oldRealm = state?.players.find((p) => p.id === me)?.realm || 0;
      if (oldRealm !== (m.players.find((p) => p.id === me)?.realm || 0)) {
        particles = [];
        rings = [];
        arcs = [];
        slashes = [];
        floats = [];
        fireEffects = [];
      }
      state = m;
      packetAt = performance.now();
      if (m.boss?.id === "eclipse" && !warmedRiftFloors) {
        warmedRiftFloors = true;
        const warm = () => {
          art.prepareFloor(4);
          art.prepareFloor(7);
        };
        if (window.requestIdleCallback)
          requestIdleCallback(warm, { timeout: 2000 });
        else setTimeout(warm, 100);
      }
      for (const ev of m.events) if (lastEvent && ev.id > lastEvent) effect(ev);
      lastEvent = m.events.at(-1)?.id || lastEvent;
      if (oldPhase !== m.phase && ["camp", "won"].includes(m.phase))
        fetch("/api/profile")
          .then((r) => r.json())
          .then((data) => {
            profile = data;
            if (data.username) $("name").value = data.username;
            if (!$("workshop").hidden) renderWorkshop();
          })
          .catch(() => {});
      const p = m.players.find((p) => p.id === me);
      if (p) {
        profileUnlocks = p.unlocks;
        selectedBase = p.baseKit || selectedBase;
        if (selectedKit !== p.kit) {
          selectedKit = p.kit;
          save();
        }
      }
      if (performance.now() - lastHud > 90 || oldPhase !== m.phase) {
        lastHud = performance.now();
        updateHud();
      }
    }
    if (m.type === "profile") {
      profile = m;
      if (!inGame) $("status").textContent = "Online";
      if (m.username) {
        $("name").value = m.username;
        save();
      }
      profileUnlocks = m.unlocks;
      renderClasses();
      renderWorkshop();
    }
    if (m.type === "error") {
      $("status").textContent = m.message;
      toast(m.message);
      $("workshop-feedback").textContent = m.message;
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
  pressed.clear();
  tapped.clear();
  document.body.classList.remove("in-game", "cinematic");
  for (const id of [
    "hud",
    "party-screen",
    "camp",
    "result",
    "settings",
    "workshop",
    "bag",
  ])
    $(id).hidden = true;
  $("menu").hidden = false;
  renderClasses();
}
$("name").onchange = () => send({ type: "identity", name: $("name").value });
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
    bosses: selectedBosses,
    difficulty: $("create-difficulty").value,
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
$("return-room").onclick = () => send({ type: "lobby" });
$("room-difficulty").onchange = () =>
  send({
    type: "configure",
    bosses: state.bossQueue,
    difficulty: $("room-difficulty").value,
  });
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
function bag() {
  held.clear();
  pressed.clear();
  tapped.clear();
  $("bag").hidden = !$("bag").hidden;
  if (!$("bag").hidden) renderBag();
}
function renderBag() {
  const p = state?.players.find((q) => q.id === me),
    owned = [...DEFAULT_KITS, ...(p?.unlocks || profileUnlocks)],
    active = p?.kit || selectedKit,
    signature = owned.join(",") + "|" + active;
  $("bag-status").textContent =
    state?.phase === "playing"
      ? "Loadout locked until the boss is defeated."
      : `${owned.length} / ${Object.keys(KITS).length} movesets owned · equip between fights`;
  const root = $("bag-cards");
  if (signature !== bagSignature) {
    bagSignature = signature;
    root.replaceChildren();
    for (const [kit, k] of Object.entries(KITS)) {
      const b = document.createElement("button");
      b.className =
        "loadout-card" +
        (active === kit ? " selected" : "") +
        (!owned.includes(kit) ? " locked" : "");
      b.dataset.kit = kit;
      b.style.setProperty("--kit-color", k.color);
      const icon = document.createElement("i");
      portrait(icon, kit);
      const title = document.createElement("h3");
      title.textContent = k.name;
      const description = document.createElement("p");
      description.textContent = k.skills.map((s) => s.name).join(" · ");
      const label = document.createElement("small");
      label.textContent = owned.includes(kit)
        ? k.role + " · " + k.hp + " HP"
        : "DEFEAT THIS BOSS TO CLAIM";
      b.append(icon, title, description, label);
      b.onclick = () => {
        if (inGame) send({ type: "equip", kit });
        else chooseKit(kit);
        $("bag").hidden = true;
      };
      root.append(b);
    }
  }
  for (const b of root.children)
    b.disabled =
      !owned.includes(b.dataset.kit) ||
      b.dataset.kit === active ||
      !!(
        p &&
        (state.phase === "playing" || p.dead || p.down || state.cinematic)
      );
}
$("bag-button").onclick = $("menu-bag").onclick = bag;
$("bag-close").onclick = () => {
  $("bag").hidden = true;
};
function settings() {
  held.clear();
  pressed.clear();
  tapped.clear();
  $("settings").hidden = false;
  renderBindings();
}
for (const id of ["settings-open", "ingame-settings"]) $(id).onclick = settings;
$("settings-close").onclick = () => {
  waiting = null;
  $("settings").hidden = true;
  save();
};
$("auto-fire").onchange = $("sound").onchange = $("high-fx").onchange = save;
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
  const qte = state?.players.find((p) => p.id === me)?.fireAction?.qte;
  if (
    inGame &&
    qte &&
    !waiting &&
    $("settings").hidden &&
    $("bag").hidden &&
    $("workshop").hidden &&
    !e.target.matches("input,select") &&
    ["KeyJ", "KeyK", "KeyL", "KeyU"].includes(e.code)
  ) {
    e.preventDefault();
    if (!e.repeat) send({ type: "combat-qte", id: qte.id, key: e.code });
    return;
  }

  if (
    e.code === binds.bag &&
    !waiting &&
    !e.target.matches("input,select") &&
    $("settings").hidden &&
    $("workshop").hidden
  ) {
    e.preventDefault();
    if (!e.repeat) bag();
    return;
  }
  if (e.code === "Escape") {
    if (!$("workshop").hidden) {
      $("workshop").hidden = true;
      return;
    }
    if (!$("bag").hidden) {
      $("bag").hidden = true;
      return;
    }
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
  if (
    !inGame ||
    !$("settings").hidden ||
    !$("workshop").hidden ||
    e.target.matches("input,select")
  )
    return;
  if (Object.values(binds).includes(e.code) || e.code.startsWith("Arrow")) {
    e.preventDefault();
    held.add(e.code);
    if (!e.repeat) pressed.set(e.code, performance.now() + 55);
  }
});
window.addEventListener("keyup", (e) => held.delete(e.code));
window.addEventListener("blur", () => {
  held.clear();
  pressed.clear();
  tapped.clear();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    held.clear();
    pressed.clear();
    tapped.clear();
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
    pressed.set("Mouse" + e.button, performance.now() + 55);
    initAudio();
  }
});
window.addEventListener("pointerup", (e) => held.delete("Mouse" + e.button));
function tap(action) {
  tapped.add(action);
  setTimeout(() => tapped.delete(action), 140);
}
setInterval(() => {
  if (!inGame || !state) return;
  const p = state.players.find((p) => p.id === me);
  if (!p) return;
  const i = {},
    active =
      state.phase === "playing" &&
      !state.cinematic &&
      $("settings").hidden &&
      $("bag").hidden &&
      $("workshop").hidden;
  for (const a of Object.keys(binds))
    i[a] =
      active &&
      (held.has(binds[a]) ||
        tapped.has(a) ||
        (pressed.get(binds[a]) || 0) > performance.now());
  if (active) {
    i.left ||= held.has("ArrowLeft");
    i.right ||= held.has("ArrowRight");
    i.up ||= held.has("ArrowUp");
    i.down ||= held.has("ArrowDown");
  }
  i.autoFire = active && !document.hidden && $("auto-fire").checked;
  i.aimX = cam.x + (mouse.x - innerWidth / 2) / scale;
  i.aimY = cam.y + (mouse.y - innerHeight / 2) / scale;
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
  if (!$("bag").hidden) renderBag();
  $("bag-button").textContent = "BAG · " + key("bag");
  $("room").textContent = s.roomName + " · " + s.code;
  $("boss-title").textContent = spec.name;
  $("boss-subtitle").textContent =
    `${spec.title.toUpperCase()} · ${(s.round || 0) + 1} / ${s.bossQueue?.length || 1} · ${DIFFICULTIES[s.difficulty || "normal"].name}${s.ascension ? " · ASCENSION " + s.ascension : ""}${boss?.waitingForObjective ? " · SHIELD FORMING" : boss?.shielded ? " · SHIELDED" : boss?.inv > 0 ? " · WARD ACTIVE" : ""}`;
  $("boss-hud").style.setProperty("--boss-color", spec.color);
  $("boss-hud").querySelector(".boss-health i").style.width =
    (boss ? Math.max(0, (boss.phaseHp / boss.phaseMaxHp) * 100) : 100) + "%";
  $("boss-hp").textContent = boss
    ? `Stage ${boss.phase} / ${boss.phases} · ${boss.phaseName} · ${Math.ceil(boss.phaseHp).toLocaleString()} / ${Math.ceil(boss.phaseMaxHp).toLocaleString()} HP`
    : "";
  const encounter = s.encounter;
  const objectiveCard = $("encounter-status");
  const objectiveSignature = JSON.stringify([
    encounter?.active,
    encounter?.variant,
    encounter?.title,
    encounter?.solved,
    encounter?.count,
    encounter?.required,
    encounter?.challenge,
    s.phase,
    p.realm,
    p.carried,
  ]);
  if (objectiveCard.dataset.signature !== objectiveSignature) {
    objectiveCard.dataset.signature = objectiveSignature;
    objectiveCard.replaceChildren();
    if (encounter?.active && s.phase === "playing") {
      const header = document.createElement("div");
      header.className = "objective-header";
      const title = document.createElement("strong");
      title.textContent = encounter.solved ? "BOSS EXPOSED" : encounter.title;
      const counter = document.createElement("span");
      counter.textContent = encounter.solved
        ? "COMPLETE"
        : `${encounter.count} / ${encounter.required}`;
      header.append(title, counter);
      const progress = document.createElement("div");
      progress.className = "objective-progress";
      for (let i = 0; i < encounter.required; i++) {
        const tick = document.createElement("i");
        tick.className = i < encounter.count ? "complete" : "";
        progress.append(tick);
      }
      const copy = document.createElement("p");
      const concise = {
        ember: "Hold " + key("revive") + " at a marked vent.",
        frost: "Shoot the glowing lock in order.",
        storm: "Stand on the glowing relay.",
        eclipse: p.realm
          ? p.carried
            ? "Crystals carried: " + p.carried + " · Return through the portal."
            : "Collect the marked crystals."
          : key("revive") + " · Enter a portal and return its crystals.",
        thorn: p.carried
          ? "Seed carried · Deliver it to a root."
          : key("revive") + " · Take a seed, then bring it to a root.",
        iron: "Bait the charge into a marked anchor.",
        tide: "Hold " + key("revive") + " at a drain during low tide.",
        sand: "Shoot the seal when its mark glows.",
      };
      copy.textContent = encounter.solved
        ? "Attack the boss."
        : encounter.variant
          ? encounter.instruction.replace(/\bF\b/g, key("revive"))
          : concise[encounter.id];
      const challenge = document.createElement("small");
      challenge.className = "objective-challenge";
      challenge.textContent = encounter.challenge + " objective";
      objectiveCard.append(header, challenge, progress, copy);
    }
  }
  const phaseSignature = String(boss?.phase) + ":" + spec.phases;
  if ($("phase-pips").dataset.signature !== phaseSignature) {
    $("phase-pips").dataset.signature = phaseSignature;
    $("phase-pips").replaceChildren();
    for (let i = 1; i <= spec.phases; i++) {
      const n = document.createElement("i");
      n.className = i <= (boss?.phase || 1) ? "active" : "";
      $("phase-pips").append(n);
    }
  }
  const heavy = s.zones.find(
    (z) =>
      z.dodgeOnly &&
      !z.done &&
      z.at > s.time &&
      (z.realm || 0) === (p.realm || 0),
  );
  $("attack-warning").textContent = heavy
    ? `DODGE · ${key("dodgeLeft")} / ${key("dodgeRight")}`
    : s.dodgeLesson?.target === me
      ? `DODGE · ${key("dodgeLeft")} / ${key("dodgeRight")}`
      : s.attackUntil > s.time
        ? s.attackName
        : "";
  $("attack-warning").classList.toggle("heavy", !!heavy);
  const crew = $("crew"),
    crewSignature = s.players.map((q) => q.id + q.name + q.kit).join("|");
  if (crew.dataset.signature !== crewSignature) {
    crew.dataset.signature = crewSignature;
    crew.replaceChildren();
    for (const q of s.players) {
      const row = document.createElement("div");
      row.className = "crew-member";
      row.dataset.id = q.id;
      row.style.setProperty("--c", KITS[q.kit].color);
      const name = document.createElement("div");
      name.className = "crew-name";
      name.textContent =
        (q.id === me ? "YOU" : q.name) + (q.bot ? " · BOT" : "");
      const carry = document.createElement("small");
      carry.className = "crew-carry";
      name.append(carry);
      const hp = document.createElement("span");
      hp.className = "crew-number";
      name.append(hp);
      const bar = document.createElement("div");
      bar.className = "bar";
      bar.append(document.createElement("i"));
      row.append(name, bar);
      crew.append(row);
    }
  }
  for (const q of s.players) {
    const row = [...crew.children].find((r) => r.dataset.id === q.id);
    row.querySelector(".crew-number").textContent = q.dead
      ? "LOST"
      : q.down
        ? "DOWN"
        : Math.ceil(q.hp) + " / " + q.maxHp;
    row.querySelector(".crew-carry").textContent = q.carried
      ? " · " +
        (s.encounter?.carrierLabel ||
          (s.encounter?.id === "thorn" ? "SEED" : q.carried + " CRYSTALS")) +
        (q.realm ? " · DIM " + q.realm : "")
      : "";
    row.querySelector(".bar i").style.width = (q.hp / q.maxHp) * 100 + "%";
  }
  const root = $("abilities"),
    signature =
      p.kit + JSON.stringify(p.skillSlots) + Object.values(binds).join(",");
  if (signature !== abilitySignature) {
    abilitySignature = signature;
    root.replaceChildren();
    equippedSkills(p).forEach((skill, i) => {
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
      Math.max(0, 1 - remaining / equippedSkills(p)[i].cooldown) * 100 + "%";
    b.style.opacity = remaining > 0 ? ".6" : "1";
  }
  $("ultimate").classList.toggle("ready", p.energy >= 100);
  $("ultimate").querySelector("i").style.width = p.energy + "%";
  $("ultimate").querySelector("span").textContent =
    `${key("ultimate")} · ${k.ultimate.name.toUpperCase()} · ${p.energy >= 100 ? "READY" : Math.floor(p.energy) + "%"}`;
  $("stamina-fill").style.width = p.stamina + "%";
  $("stamina-label").textContent = `${Math.floor(p.stamina)} / 100 · DODGE 40`;
  $("stamina-meter").classList.toggle("exhausted", p.stamina < 40);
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
      q.id !== me &&
      (q.realm || 0) === (p.realm || 0) &&
      q.down &&
      !q.dead &&
      Math.hypot(q.x - p.x, q.y - p.y) < 75,
  );
  $("recovery-status").textContent =
    s.recoveryIn !== null && s.recoveryIn !== undefined
      ? `${s.recoveriesLeft > 0 ? "PARTY RECOVERY" : "LAST CHANCE"} · ${Math.ceil(s.recoveryIn)}s`
      : `PARTY RECOVERIES · ${s.recoveriesLeft ?? 2}`;
  $("prompt").textContent = p.down
    ? `DOWNED · ${Math.ceil(p.down)}s` +
      (p.selfRevives > 0
        ? ` · HOLD ${key("revive")} TO RECOVER ${Math.floor(((p.selfRevive || 0) / 3) * 100)}%`
        : " · a teammate can revive you")
    : p.dead
      ? "Spectating · return when the boss falls"
      : down
        ? `HOLD ${key("revive")} · REVIVE ${down.name} ${Math.floor((down.revive / REVIVE_SECONDS) * 100)}%`
        : state.encounter?.objects.some(
              (o) =>
                !o.done &&
                o.realm === (p.realm || 0) &&
                Math.hypot(o.x - p.x, o.y - p.y) < 95,
            )
          ? `${key("revive")} · INTERACT`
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
    $("room-difficulty").disabled = s.host !== me;
    $("room-difficulty").value = s.difficulty || "normal";
    const queueSignature = s.bossQueue.join(",") + "|" + s.host;
    if ($("room-bosses").dataset.signature !== queueSignature) {
      $("room-bosses").dataset.signature = queueSignature;
      renderBossBuilder($("room-bosses"), s.bossQueue, s.host === me, (next) =>
        send({ type: "configure", bosses: next, difficulty: s.difficulty }),
      );
    }
  }
  $("camp").hidden = s.phase !== "camp" || !!s.cinematic;
  if (!$("camp").hidden) {
    $("camp-title").textContent = KITS[spec.id].name + " unlocked.";
    $("camp-copy").textContent = "Choose a moveset for the next fight.";
    $("camp-timer").textContent =
      `Next: ${KITS[s.bossQueue[(s.round || 0) + 1]].name} · ${Math.ceil(s.campTime)}s`;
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
        portrait(icon, kit);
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
      s.phase === "won" ? "CHALLENGE COMPLETE" : "UNLOCKS SAVED";
    $("result-title").textContent =
      s.phase === "won" ? "All bosses defeated" : "Party defeated";
    $("result-stats").textContent =
      `${(s.round || 0) + 1} bosses reached · ${p.unlocks.length} boss movesets unlocked${s.ascension ? " · ascension " + s.ascension : ""}`;
    $("claim-soul").hidden = !p.unlocks.includes(spec.id);
    $("claim-soul").textContent =
      p.kit === spec.id
        ? KITS[spec.id].name.toUpperCase() + " EQUIPPED"
        : "EQUIP " + KITS[spec.id].name.toUpperCase();
    $("ascend").hidden = s.phase !== "won" || s.host !== me;
    $("restart").hidden = s.host !== me;
    $("return-room").hidden = s.host !== me;
  }
  $("help").textContent =
    `WASD MOVE · ${$("auto-fire").checked ? "AUTO ATTACK" : key("attack") + " ATTACK"} · ${key("guard")} GUARD · ${key("dodgeLeft")}/${key("dodgeRight")} DODGE · ${key("skill1")}/${key("skill2")}/${key("skill3")} ABILITIES · ${key("ultimate")} ULTIMATE · ${key("revive")} REVIVE`;
}
function burst(x, y, color, n = 24, speed = 180, ice = false) {
  const limit = $("high-fx").checked ? 128 : 48;
  n = Math.ceil(n * ($("high-fx").checked ? 0.3 : 0.12));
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
function ring(x, y, r, color, life = 0.6, kind = "pulse", angle = 0) {
  rings.push({ x, y, r, color, life, max: life, kind, angle });
  if (rings.length > 7) rings.shift();
}
function effect(e) {
  if (e.type === "dodgefail") {
    if (e.target === me) toast(e.reason);
    return;
  }

  const player = state?.players.find((p) => p.id === me);
  if ((e.realm || 0) !== (player?.realm || 0)) return;
  if (e.type === "firefx") {
    fireEffects.push({ ...e, life: e.life || 0.65, max: e.life || 0.65 });
    if (fireEffects.length > 24) fireEffects.splice(0, fireEffects.length - 24);
    if (e.kind !== "combo-miss")
      burst(e.x, e.y, e.color, e.kind === "incineration-blast" ? 60 : 18, 150);
    tone(
      e.kind === "incineration-blast"
        ? 65
        : e.kind === "combo-perfect"
          ? 640
          : 210,
      0.12,
      "triangle",
      0.012,
    );
    return;
  }
  if (e.type === "shieldbreak") {
    toast("Shield broken");
    ring(e.x, e.y, 110, e.color, 0.7, "ward");
  }

  if (e.type === "dodge") {
    arcs.push({ ...e, life: 0.16, max: 0.16 });
    if (arcs.length > 10) arcs.shift();
  }
  if (e.type === "equip") {
    burst(e.x, e.y, e.color, 32, 140);
    toast(KITS[e.kind].name + " equipped");
  }

  if (e.type === "hit") {
    burst(e.x, e.y, e.color, 8, 80);
    floats.push({
      x: e.x,
      y: e.y - 35,
      text: String(e.damage),
      life: 0.55,
    });
    if (floats.length > 10) floats.shift();
    tone(160, 0.035, "triangle", 0.009);
  }
  if (["cast", "ward", "guard"].includes(e.type)) {
    if (e.type === "ward" || e.type === "guard")
      ring(e.x, e.y, e.type === "ward" ? 55 : 36, e.color, 0.35, "ward");
    burst(e.x, e.y, e.color, 10, 95);
  }
  if (e.type === "slash") {
    slashes.push({ ...e, life: 0.24, max: 0.24 });
    if (slashes.length > 24) slashes.shift();
    burst(
      e.x + Math.cos(e.angle) * 70,
      e.y + Math.sin(e.angle) * 70,
      e.color,
      8,
      75,
    );
    tone(270, 0.08, "triangle", 0.013);
  }
  // Spell geometry is drawn from authoritative fields, not a generic ring per cast.
  if (e.type === "impact" && e.shape !== "donut") {
    ring(
      e.x,
      e.y,
      Math.min(e.r || 130, 240),
      e.color,
      0.65,
      e.kind,
      e.angle || 0,
    );
    burst(e.x, e.y, e.color, 36, 230, e.kind === "frost");
    tone(e.r > 200 ? 85 : 170, 0.15, "triangle", 0.017);
    if (e.kind === "slash" || e.kind === "whirl")
      for (let i = 0; i < 1; i++)
        slashes.push({
          x: e.x,
          y: e.y,
          r: (e.r || 130) * (0.65 + Math.random() * 0.35),
          angle: (e.angle || 0) + (i - 1) * 0.35,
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
    arcs.push({ ...e, life: 0.2, max: 0.2 });
    if (arcs.length > 10) arcs.shift();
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
  if (e.type === "recovery") {
    toast("Party recovered · " + e.remaining + " recoveries left");
    return;
  }
  if (e.type === "down") toast(e.name + " is down · hold revive nearby");
  if (e.type === "bossmove") tone(180, 0.15, "triangle", 0.012);
}
function smooth(p, dt, cacheKey = p.id) {
  let d = positions.get(cacheKey);
  if (!d) {
    d = { x: p.x, y: p.y };
    positions.set(cacheKey, d);
  }
  if (Math.hypot(p.x - d.x, p.y - d.y) > 130) {
    d.x = p.x;
    d.y = p.y;
  }
  const f = 1 - Math.exp(-25 * dt);
  d.x += (p.x - d.x) * f;
  d.y += (p.y - d.y) * f;
  return {
    ...p,
    x: d.x,
    y: d.y,
    moving: Math.hypot(p.x - d.x, p.y - d.y) > 1.5,
  };
}
function render(now) {
  const dt = Math.min(0.04, (now - previous) / 1000);
  const simulationScale = 1;
  previous = now;
  const w = innerWidth,
    h = innerHeight,
    dpr = Math.min(devicePixelRatio || 1, $("high-fx").checked ? 1.25 : 1);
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
    stage = s?.stage ?? BOSSES.findIndex((b) => b.id === selectedBosses[0]),
    scene = s?.cinematic,
    sceneProgress = scene
      ? clamp(
          1 -
            (scene.remaining - Math.min(0.06, (now - packetAt) / 1000)) /
              scene.duration,
          0,
          1,
        )
      : 0,
    time =
      s?.time !== undefined
        ? s.time +
          (scene
            ? sceneProgress * scene.duration
            : Math.min(0.06, (now - packetAt) / 1000) * simulationScale)
        : now / 1000,
    p = s?.players.find((q) => q.id === me),
    viewRealm = scene?.realm ?? p?.realm ?? 0;
  scale =
    w < 800
      ? Math.max(0.55, w / 760)
      : clamp(Math.min(w / 1250, h / 850), 0.78, 1.3);
  const goal = scene
    ? {
        x: (scene.x || CX) + Math.sin(sceneProgress * Math.PI) * 45,
        y: (scene.y || CY) - 35 + Math.cos(sceneProgress * Math.PI) * 22,
      }
    : p && !p.dead
      ? { x: p.x, y: p.y - 70 }
      : s?.boss
        ? { x: s.boss.x, y: s.boss.y }
        : { x: CX, y: CY };
  if (scene) scale *= 1.05 + Math.sin(sceneProgress * Math.PI) * 0.22;
  cam.x += (goal.x - cam.x) * (1 - Math.exp(-9 * dt));
  cam.y += (goal.y - cam.y) * (1 - Math.exp(-9 * dt));
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(scale, scale);
  ctx.translate(-cam.x, -cam.y);
  art.floor(
    viewRealm === 1 ? 4 : viewRealm === 2 ? 7 : stage,
    time,
    s?.boss?.phase || 1,
    {
      x: cam.x,
      y: cam.y,
      w: w / scale,
      h: h / scale,
    },
  );
  const visible = (o, r = 100) =>
    Math.abs(o.x - cam.x) < w / scale / 2 + r &&
    Math.abs(o.y - cam.y) < h / scale / 2 + r;
  if (
    s?.encounter?.active &&
    s.encounter.id === "tide" &&
    !s.encounter.solved &&
    !viewRealm
  ) {
    for (const lane of s.encounter.floodLanes || []) {
      ctx.fillStyle = s.encounter.tide > 0.8 ? "#4d9aa96a" : "#4d9aa91c";
      ctx.fillRect(210, lane.y - lane.halfHeight, W - 420, lane.halfHeight * 2);
      ctx.strokeStyle = "#80c6c777";
      ctx.lineWidth = 2;
      ctx.setLineDash([13, 12]);
      ctx.strokeRect(
        210,
        lane.y - lane.halfHeight,
        W - 420,
        lane.halfHeight * 2,
      );
      ctx.setLineDash([]);
    }
  }
  if (s?.encounter?.active && !s.encounter.solved)
    for (const o of s.encounter.objects)
      if (o.realm === viewRealm && visible(o, 160))
        art.objective(o, time, key("revive"), p);
  for (const d of s?.deployables || [])
    if (d.realm === viewRealm) {
      ctx.save();
      ctx.globalAlpha = 0.65;
      if (d.kind === "flame-wall")
        drawAbility(
          ctx,
          art,
          { ...d, r: 65, kind: "fire", impact: true },
          time,
          0.5,
        );
      else if (d.kind === "decoy")
        art.player({ ...p, x: d.x, y: d.y, aim: d.angle }, time);
      else if (d.kind === "wall" || d.kind === "reflector") {
        ctx.strokeStyle = d.color;
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.moveTo(d.x - Math.sin(d.angle) * 85, d.y + Math.cos(d.angle) * 85);
        ctx.lineTo(d.x + Math.sin(d.angle) * 85, d.y - Math.cos(d.angle) * 85);
        ctx.stroke();
      } else {
        art.ellipse(
          d.x,
          d.y,
          d.kind === "vortex" ? 85 : 28,
          d.kind === "vortex" ? 40 : 18,
          d.color + "33",
        );
        art.ellipse(d.x, d.y, 8, 12, d.color);
      }
      ctx.restore();
    }
  for (const scar of s?.scars || [])
    if (
      (scar.realm || 0) === viewRealm &&
      Math.abs(scar.x - cam.x) <
        w / scale / 2 + (scar.length || scar.r || 200) &&
      Math.abs(scar.y - cam.y) < h / scale / 2 + (scar.r || 200)
    )
      drawScar(ctx, art, scar, time);
  for (const z of s?.zones || [])
    if (
      !scene &&
      !z.done &&
      (z.realm || 0) === viewRealm &&
      visible(z, Math.max(z.r || 0, (z.length || 0) / 2) + 100)
    )
      art.warning(z, time, `${key("dodgeLeft")} / ${key("dodgeRight")}`);
  for (const f of s?.fields || [])
    if (
      !scene &&
      !f.done &&
      (f.realm || 0) === viewRealm &&
      Math.abs(f.x - cam.x) < w / scale / 2 + f.r &&
      Math.abs(f.y - cam.y) < h / scale / 2 + f.r
    ) {
      ctx.save();
      ctx.globalAlpha =
        (f.owner === me ? 0.75 : 0.3) *
        (f.fire ? clamp((f.until - time) / 0.35, 0, 1) : 1);
      drawAbility(ctx, art, { ...f, impact: false }, time);
      ctx.restore();
    }
  for (const e of s?.adds || [])
    if ((e.realm || 0) === viewRealm && visible(e))
      art.minion(e, time, BOSSES[stage].color);
  const boss = s?.boss || {
    id: BOSSES[stage].id,
    x: CX + 130,
    y: CY - 80,
    angle: 2,
    phase: 2,
    hp: 1,
  };
  if ((boss.hp > 0 || scene?.kind === "victory") && !viewRealm) {
    const draw = s ? smooth(boss, dt, "boss") : boss;
    art.boss(
      { ...draw, fallen: scene?.kind === "victory" ? sceneProgress : 0 },
      time,
    );
  }
  for (const player of s?.players || [])
    if (
      (player.realm || 0) === viewRealm &&
      player.fireAction?.type === "incineration"
    ) {
      const action = player.fireAction;
      if (time < action.blastAt)
        drawFireEffect(
          ctx,
          art,
          {
            kind: "incineration-charge",
            x: player.x,
            y: player.y,
            angle: action.angle,
          },
          time,
          clamp(
            (time - action.started) / (action.blastAt - action.started),
            0,
            1,
          ),
        );
    }
  for (const q of s?.players || []) {
    if ((q.realm || 0) !== viewRealm) continue;
    const draw = smooth(q, dt);
    if (q.id === me && q.fireAction?.type !== "incineration")
      draw.aim = Math.atan2(
        cam.y + (mouse.y - h / 2) / scale - draw.y,
        cam.x + (mouse.x - w / 2) / scale - draw.x,
      );
    if (q.id === s.boss?.targetId && !q.down && !q.dead) {
      ctx.save();
      ctx.strokeStyle = "#eea277";
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.ellipse(draw.x, draw.y + 17, 30, 12, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    art.player(draw, time);
    if (!q.dead) {
      if (!q.bot)
        art.text(
          q.id === me ? "YOU" : q.name,
          draw.x,
          draw.y - (q.down ? 50 : 69),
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
            -Math.PI / 2 + (q.revive / REVIVE_SECONDS) * Math.PI * 2,
          );
          ctx.stroke();
        }
      }
    }
  }
  for (const ally of s?.players || [])
    if ((ally.realm || 0) === viewRealm && ally.carried)
      art.carrier(
        {
          ...ally,
          x: positions.get(ally.id)?.x ?? ally.x,
          y: positions.get(ally.id)?.y ?? ally.y,
          carrierLabel: s.encounter?.carrierLabel,
          carrierKind: s.encounter?.id === "thorn" ? "seed" : "crystal",
        },
        time,
      );
  if (!s)
    for (let i = 0; i < 3; i++)
      art.player(
        {
          id: "demo" + i,
          x: CX - 250 + i * 125,
          y: CY + 180,
          kit: DEFAULT_KITS[i],
          aim: -0.8 - i * 0.6,
          hp: 100,
          shield: i === 2 ? 40 : 0,
        },
        time,
      );
  for (const q of s?.projectiles || []) {
    if ((q.realm || 0) !== viewRealm) continue;
    if (
      Math.abs(q.x - cam.x) > w / scale / 2 + 65 ||
      Math.abs(q.y - cam.y) > h / scale / 2 + 65
    )
      continue;
    const lag = scene
      ? 0
      : Math.min(0.06, (performance.now() - packetAt) / 1000) * simulationScale;
    drawProjectile(ctx, art, q, q.x + q.vx * lag, q.y + q.vy * lag, time);
  }
  for (const effect of fireEffects) {
    effect.life -= dt;
    if (effect.life <= 0 || (effect.realm || 0) !== viewRealm) continue;
    ctx.save();
    ctx.globalAlpha = Math.max(0, effect.life / effect.max);
    drawFireEffect(ctx, art, effect, time, 1 - effect.life / effect.max);
    ctx.restore();
  }
  fireEffects = fireEffects.filter((e) => e.life > 0);
  for (const a of arcs) {
    a.life -= dt * simulationScale;
    if (a.type === "dodge") {
      if (a.life > 0)
        drawFireEffect(
          ctx,
          art,
          {
            ...a,
            kind: "fire-dash",
            angle: Math.atan2(a.y2 - a.y, a.x2 - a.x),
          },
          time,
          1 - a.life / a.max,
        );
      continue;
    }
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
    r.life -= dt * simulationScale;
    if (r.life <= 0) continue;
    const n = 1 - r.life / r.max;
    if (!["pulse", "star", "ward"].includes(r.kind)) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, (1 - n) * 0.8);
      drawAbility(ctx, art, { ...r, impact: true }, time, n);
      ctx.restore();
      continue;
    }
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
    a.life -= dt * simulationScale;
    if (a.life <= 0) continue;
    if (!a.beam) {
      drawMelee(ctx, art, a, 1 - a.life / a.max);
      continue;
    }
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
    q.life -= dt * simulationScale;
    q.x += q.vx * dt * simulationScale;
    q.y += q.vy * dt * simulationScale;
    q.vx *= 0.97;
    q.vy *= 0.97;
    ctx.globalAlpha = Math.max(0, q.life / q.max) * 0.62;
    const t = $("high-fx").checked ? art.texture(q.color, q.ice) : null,
      size = q.size * (0.3 + q.life);
    if (t) ctx.drawImage(t, q.x - size, q.y - size, size * 2, size * 2);
    else art.ellipse(q.x, q.y, 2, 2, q.color);
  }
  ctx.restore();
  particles = particles.filter((q) => q.life > 0);
  for (const f of floats) {
    f.life -= dt * simulationScale;
    f.y -= 35 * dt;
    ctx.globalAlpha = Math.max(0, f.life / 0.55);
    art.text(f.text, f.x, f.y, 15, "#fff0e5");
  }
  ctx.globalAlpha = 1;
  floats = floats.filter((f) => f.life > 0);
  if (scene) art.cinematic(scene, sceneProgress);
  ctx.restore();
  if (
    s?.encounter?.active &&
    !s.encounter.solved &&
    p &&
    !p.dead &&
    !p.down &&
    !s.cinematic
  ) {
    const e = s.encounter,
      realm = p.realm || 0;
    let choices = e.objects.filter(
      (o) => !o.done && o.realm === realm && o.kind !== "obstacle",
    );
    if (e.variant) {
      if (e.mode === "hunt") {
        if (realm)
          choices = choices.filter((o) =>
            p.carried ? o.kind === "portal" : o.kind === "trial-cache",
          );
        else {
          const cache = e.objects.find(
            (o) => o.kind === "trial-cache" && !o.done,
          );
          choices = choices.filter(
            (o) => o.kind === "portal" && o.to === cache?.realm,
          );
        }
      } else if (e.mode === "carry")
        choices = choices.filter(
          (o) => o.kind === (p.carried ? "trial-deposit" : "trial-cache"),
        );
      else if (e.mode === "escort")
        choices = choices.filter((o) => o.kind === "trial-escort");
      else {
        const active = choices.filter((o) => o.active);
        if (active.length) choices = active;
      }
    } else if (e.id === "eclipse") {
      if (realm) {
        const crystals = choices.filter((o) => o.kind === "rift-crystal");
        choices = crystals.length
          ? crystals
          : choices.filter((o) => o.kind === "portal");
      } else {
        const next = e.objects.find(
          (o) => o.kind === "rift-crystal" && !o.done,
        );
        choices = choices.filter(
          (o) => o.kind === "portal" && o.to === next?.realm,
        );
      }
    } else if (e.id === "thorn")
      choices = choices.filter(
        (o) => o.kind === (p.carried ? "root-heart" : "burning-seed"),
      );
    else if (["frost", "storm", "sand"].includes(e.id))
      choices = choices.filter((o) => o.active);
    const goal = choices.sort(
      (a, b) =>
        Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y),
    )[0];
    if (goal) {
      const gx = (goal.x - cam.x) * scale + w / 2,
        gy = (goal.y - cam.y) * scale + h / 2;
      if (gx < 60 || gx > w - 60 || gy < 120 || gy > h - 150) {
        const x = clamp(gx, 65, w - 65),
          y = clamp(gy, 130, h - 170),
          angle = Math.atan2(gy - h / 2, gx - w / 2);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.fillStyle = "#c2deac";
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(-7, -6);
        ctx.lineTo(-7, 6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        art.text(
          goal.kind === "portal"
            ? "PORTAL"
            : goal.label + (goal.index ? " " + goal.index : ""),
          x,
          y + 22,
          9,
          "#c2deac",
        );
      }
    }
  }
  if (s?.boss?.hp > 0 && p && !p.realm && !s.cinematic) {
    const bx = (s.boss.x - cam.x) * scale + w / 2,
      by = (s.boss.y - cam.y) * scale + h / 2;
    if (bx < 55 || bx > w - 55 || by < 85 || by > h - 115) {
      const angle = Math.atan2(by - h / 2, bx - w / 2),
        x = clamp(bx, 60, w - 60),
        y = clamp(by, 105, h - 150);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillStyle = BOSSES[stage].color;
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-9, -8);
      ctx.lineTo(-5, 0);
      ctx.lineTo(-9, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      art.text(
        "BOSS · " + Math.round(Math.hypot(s.boss.x - p.x, s.boss.y - p.y)),
        x,
        y + 24,
        9,
        BOSSES[stage].color,
      );
    }
  }
  if (
    inGame &&
    s?.phase === "playing" &&
    !s.cinematic &&
    $("settings").hidden &&
    $("workshop").hidden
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
  if (
    !window.__vignette ||
    window.__vignette.width !== w ||
    window.__vignette.height !== h
  ) {
    const v = document.createElement("canvas");
    v.width = w;
    v.height = h;
    const vc = v.getContext("2d");
    const g = vc.createRadialGradient(
      w * 0.5,
      h * 0.45,
      Math.min(w, h) * 0.15,
      w * 0.5,
      h * 0.45,
      Math.max(w, h) * 0.68,
    );
    g.addColorStop(0, "#050b1200");
    g.addColorStop(1, "#050b1266");
    vc.fillStyle = g;
    vc.fillRect(0, 0, w, h);
    window.__vignette = v;
  }
  ctx.drawImage(window.__vignette, 0, 0, w, h);
  if (s?.cinematic) {
    const c = s.cinematic,
      alpha = Math.min(1, (c.duration - c.remaining) * 5, c.remaining * 5),
      bar = Math.min(90, h * 0.13),
      beat = storyBeat(c, sceneProgress);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#090e1af8";
    ctx.fillRect(0, 0, w, bar);
    ctx.fillRect(0, h - bar, w, bar);
    const captionY = h - bar - 54;
    const shade = ctx.createLinearGradient(0, captionY - 65, 0, h - bar);
    shade.addColorStop(0, "#09111b00");
    shade.addColorStop(1, "#09111bc0");
    ctx.fillStyle = shade;
    ctx.fillRect(0, captionY - 65, w, 120);
    art.text(
      beat.title.toUpperCase(),
      w / 2,
      captionY,
      Math.min(38, w / 24),
      c.color || "#efcce9",
      "Georgia",
    );
    ctx.font = `${Math.min(15, w / 40)}px Arial`;
    const words = (beat.subtitle || "").split(" "),
      lines = [];
    let caption = "";
    for (const word of words) {
      const next = caption ? caption + " " + word : word;
      if (ctx.measureText(next).width > Math.min(w - 44, 760) && caption) {
        lines.push(caption);
        caption = word;
      } else caption = next;
    }
    if (caption) lines.push(caption);
    lines.forEach((line, i) =>
      art.text(
        line,
        w / 2,
        captionY + 29 + i * 20,
        Math.min(15, w / 40),
        "#d4cedd",
      ),
    );
    if (c.beats)
      art.text(
        `${(beat.index || 0) + 1} / ${c.beats.length}`,
        w / 2,
        bar - 18,
        11,
        "#8d8d9b",
      );
    if (c.reward) art.text(c.reward, w / 2, bar - 18, 12, c.color);
    ctx.restore();
  }
  if (p?.fireAction?.qte && !scene)
    drawFireQte(ctx, art, p.fireAction.qte, time, w / 2, h * 0.68);
  if (p?.fireAction?.type === "incineration" && !scene) {
    art.text(
      "INCINERATION · ROOTED · 1.5× DAMAGE TAKEN",
      w / 2,
      h - 178,
      11,
      "#e4ae7e",
    );
    ctx.fillStyle = "#e8bb7c66";
    ctx.fillRect(
      w / 2 - 125,
      h - 166,
      250 *
        clamp(
          (time - p.fireAction.started) /
            (p.fireAction.blastAt - p.fireAction.started),
          0,
          1,
        ),
      2,
    );
  }
  if (s?.dodgeLesson?.target === me) {
    ctx.save();
    ctx.fillStyle = "#0a1022e8";
    ctx.fillRect(w / 2 - 170, h * 0.27 - 27, 340, 75);
    art.text(
      `${key("dodgeLeft")} / ${key("dodgeRight")}  ·  DODGE`,
      w / 2,
      h * 0.27,
      21,
      "#ffe7c0",
    );
    art.text(
      "Dodge out before the red circle closes.",
      w / 2,
      h * 0.27 + 25,
      13,
      "#d5ccd1",
    );
    ctx.restore();
  }
  if (now > toastUntil) $("toast").textContent = "";
  requestAnimationFrame(render);
}
requestAnimationFrame(render);

renderBindings();

function bossThumbnail(id) {
  const canvas = document.createElement("canvas");
  canvas.width = 96;
  canvas.height = 92;
  const c = canvas.getContext("2d");
  c.translate(48, 52);
  c.scale(0.31, 0.31);
  createArt(c).boss({ id, x: 0, y: 0, angle: 0.4, phase: 1, hp: 1 }, 0);
  return canvas;
}
function renderBossBuilder(root, queue, editable, onChange) {
  root.replaceChildren();
  const tools = document.createElement("div");
  tools.className = "boss-tools";
  for (const [label, next] of [
    ["All bosses", () => shuffleBosses()],
    ["Shuffle order", () => shuffleBosses(queue)],
  ]) {
    const b = document.createElement("button");
    b.textContent = label;
    b.disabled = !editable;
    b.onclick = () => onChange(next());
    tools.append(b);
  }
  root.append(tools);
  const library = document.createElement("div");
  library.className = "boss-library";
  for (const boss of BOSSES) {
    const card = document.createElement("div");
    card.className =
      "boss-choice" + (queue.includes(boss.id) ? " selected" : "");
    card.style.setProperty("--boss-color", boss.color);
    const select = document.createElement("button");
    select.className = "boss-card";
    select.dataset.boss = boss.id;
    select.disabled = !editable;
    select.title = "Choose " + KITS[boss.id].name + " as a single fight";
    const name = document.createElement("span");
    name.textContent = KITS[boss.id].name;
    select.append(bossThumbnail(boss.id), name);
    select.onclick = () => onChange([boss.id]);
    const toggle = document.createElement("button");
    toggle.className = "boss-add";
    toggle.dataset.add = boss.id;
    toggle.textContent = queue.includes(boss.id) ? "−" : "+";
    toggle.disabled = !editable || (queue.length === 1 && queue[0] === boss.id);
    toggle.setAttribute(
      "aria-label",
      (queue.includes(boss.id) ? "Remove " : "Add ") + KITS[boss.id].name,
    );
    toggle.onclick = () =>
      onChange(
        queue.includes(boss.id)
          ? queue.filter((id) => id !== boss.id)
          : [...queue, boss.id],
      );
    card.append(select, toggle);
    library.append(card);
  }
  root.append(library);
  const list = document.createElement("ol");
  list.className = "boss-order";
  queue.forEach((id, i) => {
    const row = document.createElement("li"),
      name = document.createElement("span");
    name.textContent = `${i + 1}. ${KITS[id].name}`;
    row.append(name);
    for (const [label, offset] of [
      ["↑", -1],
      ["↓", 1],
    ]) {
      const b = document.createElement("button");
      b.textContent = label;
      b.dataset.shift = String(offset);
      b.dataset.boss = id;
      b.disabled = !editable || i + offset < 0 || i + offset >= queue.length;
      b.setAttribute(
        "aria-label",
        (offset < 0 ? "Move earlier: " : "Move later: ") + KITS[id].name,
      );
      b.onclick = () => {
        const next = [...queue];
        [next[i], next[i + offset]] = [next[i + offset], next[i]];
        onChange(next);
      };
      row.append(b);
    }
    list.append(row);
  });
  root.append(list);
  const journal = document.createElement("details");
  journal.className = "boss-journal";
  const heading = document.createElement("summary");
  heading.textContent = "Encounter journal";
  journal.append(heading);
  for (const id of queue) {
    const story = BOSS_STORIES[id],
      entry = document.createElement("section"),
      title = document.createElement("h4"),
      body = document.createElement("p"),
      mechanic = document.createElement("p");
    title.textContent = KITS[id].name + " · " + story.epithet;
    body.textContent = story.beats
      .slice(0, 2)
      .map((beat) => beat[1])
      .join(" ");
    mechanic.textContent = story.objective;
    entry.append(title, body, mechanic);
    journal.append(entry);
  }
  root.append(journal);
}
function renderCreateBosses() {
  $("create-boss-summary").textContent =
    selectedBosses.length === 1
      ? KITS[selectedBosses[0]].name + " · choose boss"
      : selectedBosses.length + " bosses · edit lineup";
  renderBossBuilder($("create-bosses"), selectedBosses, true, (next) => {
    selectedBosses = next;
    save();
    renderCreateBosses();
  });
}
renderCreateBosses();
function renderWorkshop() {
  const select = $("workshop-kit"),
    previous = select.value || selectedKit;
  const owned = [
    ...DEFAULT_KITS,
    ...(state?.players.find((p) => p.id === me)?.unlocks || profileUnlocks),
  ];
  select.replaceChildren();
  for (const id of owned) {
    const o = document.createElement("option");
    o.value = id;
    o.textContent = KITS[id].name;
    select.append(o);
  }
  select.value = owned.includes(previous) ? previous : owned[0];
  const kit = select.value,
    k = KITS[kit],
    levels = profile.upgrades?.[kit] || {};
  const locked = inGame && state?.phase === "playing";
  $("workshop-coins").textContent = profile.unlimitedCoins
    ? "∞ COINS"
    : (profile.coins || 0) + " COINS";
  $("workshop-feedback").textContent = locked
    ? "Loadout locked during combat."
    : "Stats: damage +8%, health +12%, speed +4% per level. Maximum level 3.";
  const stats = $("workshop-stats");
  stats.replaceChildren();
  for (const [stat, spec] of Object.entries(UPGRADE_STATS)) {
    const level = levels[stat] || 0,
      cost = 75 * (level + 1),
      row = document.createElement("div");
    row.className = "upgrade-stat";
    const label = document.createElement("div");
    label.textContent = spec.name;
    const value = document.createElement("small");
    value.textContent = `LEVEL ${level}/3 · +${Math.round(level * spec.step * 100)}%`;
    label.append(value);
    const b = document.createElement("button");
    b.dataset.stat = stat;
    b.textContent = level >= 3 ? "MAX" : "+ · " + cost;
    b.disabled =
      locked ||
      level >= 3 ||
      (!profile.unlimitedCoins && (profile.coins || 0) < cost);
    b.onclick = () => send({ type: "upgrade", kit, stat });
    row.append(label, b);
    stats.append(row);
  }
  const moves = $("workshop-moves");
  moves.replaceChildren();
  for (const move of ALTERNATE_MOVES[kit]) {
    const row = document.createElement("div");
    row.className = "alternate-move";
    const label = document.createElement("div"),
      title = document.createElement("b"),
      desc = document.createElement("p");
    title.textContent = move.name;
    desc.textContent = move.description;
    label.append(title, desc);
    const owned = profile.moves?.[kit]?.includes(move.id),
      buy = document.createElement("button");
    buy.textContent = owned ? "UNLOCKED" : "UNLOCK · 100";
    buy.dataset.move = move.id;
    buy.disabled =
      locked ||
      owned ||
      (!profile.unlimitedCoins && (profile.coins || 0) < 100);
    buy.onclick = () => send({ type: "unlockMove", kit, move: move.id });
    row.append(label, buy);
    moves.append(row);
  }
  const slots = $("workshop-slots");
  slots.replaceChildren();
  const equipped = profile.loadouts?.[kit] || [null, null, null];
  for (let i = 0; i < 3; i++) {
    const label = document.createElement("label");
    label.textContent = key("skill" + (i + 1));
    const slot = document.createElement("select");
    slot.dataset.slot = String(i);
    slot.disabled = locked;
    const base = document.createElement("option");
    base.value = "";
    base.textContent = k.skills[i].name + " · default";
    slot.append(base);
    for (const move of ALTERNATE_MOVES[kit])
      if (profile.moves?.[kit]?.includes(move.id)) {
        const o = document.createElement("option");
        o.value = move.id;
        o.textContent = move.name;
        o.disabled = equipped.includes(move.id) && equipped[i] !== move.id;
        slot.append(o);
      }
    slot.value = equipped[i] || "";
    slot.onchange = () => {
      const next = [...equipped];
      next[i] = slot.value || null;
      send({ type: "loadout", kit, slots: next });
    };
    label.append(slot);
    slots.append(label);
  }
}
for (const id of ["menu-workshop", "room-workshop", "camp-workshop"])
  $(id).onclick = () => {
    held.clear();
    pressed.clear();
    tapped.clear();
    $("workshop").hidden = false;
    renderWorkshop();
  };
$("workshop-close").onclick = () => {
  $("workshop").hidden = true;
};
$("workshop-kit").onchange = renderWorkshop;
