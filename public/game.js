import * as T from "three";
import { SPELLS, SPELL_IDS, hex } from "./spells.js";
import { PLATFORMS, MAPS } from "./world.js";
import {
  RUNES,
  resample,
  identifyDrawing,
  compactDrawing,
  strokeLimit,
  effectiveStrokeCount,
  runePath,
} from "./gestures.js";
import {
  buildArena,
  createSky,
  loadWizard,
  loadDragon,
  createWizard,
  createDragon,
  createHands,
  createEffects,
  createShot,
} from "./visuals.js";
import { loadGuns, createGun, createField } from "./spell-visuals.js";
import { WANDS, WAND_IDS, DEFAULT_WAND } from "./cosmetics.js";
import { STARTER_CARDS, cardPrice } from "./cards.js";
import {
  createSpectacle,
  CINEMATIC_DURATION,
  cinematicPose,
} from "./cinematics.js";
import { createAccountUI } from "./account-ui.js";
import { createWandPreview } from "./wands.js";
const $ = (id) => document.getElementById(id),
  canvas = $("game");
const renderer = new T.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: "high-performance",
});
renderer.setPixelRatio(1);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.13;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
const scene = new T.Scene();
scene.fog = new T.Fog(MAPS.sky.fog, 65, 155);
const camera = new T.PerspectiveCamera(
  56,
  innerWidth / innerHeight,
  0.025,
  220,
);
camera.rotation.order = "YXZ";
scene.add(camera);
scene.add(new T.HemisphereLight(0xe0e9f4, 0x43405b, 2));
const sun = new T.DirectionalLight(0xffe3bf, 2.5);
sun.position.set(-15, 30, 15);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, {
  left: -25,
  right: 25,
  top: 25,
  bottom: -25,
  far: 90,
});
sun.shadow.normalBias = 0.04;
scene.add(sun);
const world = buildArena(scene),
  sky = createSky(scene),
  hands = createHands(camera),
  fx = createEffects(scene),
  spectacle = createSpectacle(scene);
world.setMap("sky");
let ws,
  id,
  connected = false,
  loaded = false,
  started = false,
  selected = -1,
  now = 0,
  last = performance.now() / 1000,
  castAt = -10,
  low = false,
  muted = false,
  mapId = "sky",
  phase = "waiting",
  wins = [0, 0],
  round = 1,
  remaining = 90,
  ready = 0,
  resetIn = 0,
  stateTime = 0,
  serverOffset = 0,
  toastUntil = 0,
  hitFlash = 0,
  lastShadow = 0,
  cardSignature = "",
  localCooldowns = {},
  lookMode = false,
  lookYaw = 0,
  lookPitch = 0,
  joining = false,
  roomCode = "",
  drawing = false,
  pointerId = null,
  stroke = [],
  inkStrokes = [],
  autoCastTimer = null,
  lastLiftAt = -10,
  wallet = { coins: 0, owned: [...STARTER_CARDS] },
  lastNetworkStroke = 0,
  preview = [],
  viewMode = "first",
  runeColor = "#ffd98c",
  wandId = DEFAULT_WAND,
  wandPreview = null,
  cinemaEnabled = true,
  cinema = null,
  activeSpell = "shield",
  fieldStates = [];
let me = {
    side: 0,
    health: 100,
    mana: 100,
    spells: [],
    cooldowns: {},
    shield: 0,
    kills: 0,
    deaths: 0,
    freeze: 0,
  },
  players = [],
  shotStates = [],
  echoStates = [],
  dragonStates = [];
const wizards = new Map(),
  shots = new Map(),
  echoes = new Map(),
  dragons = new Map(),
  fields = new Map(),
  guns = new Map();
try {
  $("name").value = localStorage.getItem("wizardriot.name") || "Wanderer";
  low = localStorage.getItem("wizardriot.low") === "1";
  muted = localStorage.getItem("wizardriot.muted") === "1";
  viewMode =
    localStorage.getItem("wizardriot.view") === "third" ? "third" : "first";
  const savedWand = localStorage.getItem("wizardriot.wand");
  if (savedWand === "none" || WAND_IDS.includes(savedWand)) wandId = savedWand;
  const savedColor = localStorage.getItem("wizardriot.runeColor");
  if (/^#[0-9a-fA-F]{6}$/.test(savedColor || "")) runeColor = savedColor;
  const cinemaPreference = localStorage.getItem("wizardriot.cinema");
  cinemaEnabled =
    cinemaPreference === null
      ? !matchMedia("(prefers-reduced-motion: reduce)").matches
      : cinemaPreference !== "0";
} catch {}
$("room").value = new URLSearchParams(location.search).get("room") || "";
function settings() {
  renderer.shadowMap.enabled = !low;
  sun.castShadow = !low;
  fx.setLow(low);
  spectacle.setLow(low);
  $("quality").textContent = "EFFECTS " + (low ? "LOW" : "HIGH");
  $("audio").textContent = muted ? "SOUND OFF" : "SOUND ON";
  $("view").textContent =
    viewMode === "first" ? "FIRST PERSON · V" : "THIRD PERSON · V";
  $("rune-color").value = runeColor;
  $("wand").value = wandId;
  hands.setWand(wandId);
  $("cinematics").checked = cinemaEnabled;
  try {
    localStorage.setItem("wizardriot.low", low ? "1" : "0");
    localStorage.setItem("wizardriot.muted", muted ? "1" : "0");
    localStorage.setItem("wizardriot.view", viewMode);
    localStorage.setItem("wizardriot.wand", wandId);
    localStorage.setItem("wizardriot.runeColor", runeColor);
    localStorage.setItem("wizardriot.cinema", cinemaEnabled ? "1" : "0");
  } catch {}
}
for (const w of [{ id: "none", name: "No wand", author: "" }, ...WANDS]) {
  const option = document.createElement("option");
  option.value = w.id;
  option.textContent = w.name + (w.author ? " — " + w.author : "");
  $("wand").append(option);
}
settings();
$("quality").onclick = () => {
  low = !low;
  settings();
};
$("audio").onclick = () => {
  muted = !muted;
  if (muted) cinema?.stopAudio?.();
  settings();
};
function send(m) {
  if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m));
}
function toast(text) {
  $("toast").textContent = text;
  toastUntil = now + 2.8;
}
function glyph(id) {
  return `<svg class="spell-glyph" viewBox="-23 -23 46 46" aria-hidden="true"><path d="${SPELLS[id].glyph}"/></svg>`;
}
function runeSvg(id) {
  return `<svg viewBox="-.7 -.7 1.4 1.4" aria-hidden="true"><path d="${runePath(id)}" fill="none" stroke="currentColor" pathLength="1" stroke-width=".025" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${RUNES[id].points[0][0]}" cy="${RUNES[id].points[0][1]}" r=".025" fill="currentColor"/></svg>`;
}
for (const spell of ["freeze", "fireball", "shield", "illusion", "dragon"]) {
  const e = document.createElement("span");
  e.title = SPELLS[spell].name;
  e.style.color = hex(SPELLS[spell].color);
  e.innerHTML = glyph(spell);
  $("spell-preview").append(e);
}
$("map-options").textContent = "RANDOM ARENAS · NEW MAP EACH ROUND";
function applyMap(next) {
  if (!MAPS[next]) return;
  mapId = next;
  world.setMap(next);
  sky.userData.setMap(next);
  $("arena-name").textContent = MAPS[next].name.toUpperCase();
  $("arena-subtitle").textContent = MAPS[next].subtitle;
}
let audio;
function sound(spell, impact = false) {
  if (muted) return;
  try {
    audio ??= new AudioContext();
    audio.resume().catch(() => {});
    const osc = audio.createOscillator(),
      gain = audio.createGain(),
      t = audio.currentTime;
    osc.type =
      spell === "freeze" ? "sine" : spell === "shield" ? "sine" : "triangle";
    const start = impact
      ? 130
      : spell === "freeze"
        ? 820
        : spell === "dragon"
          ? 130
          : spell === "illusion"
            ? 510
            : 360;
    osc.frequency.setValueAtTime(start, t);
    osc.frequency.exponentialRampToValueAtTime(
      impact ? 42 : spell === "shield" ? 480 : 110,
      t + 0.3,
    );
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(impact ? 0.025 : 0.035, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + 0.36);
  } catch {}
}
function canDraw() {
  return (
    started &&
    phase === "active" &&
    me.health > 0 &&
    me.freeze <= 0 &&
    !me.silenced &&
    me.spells.length > 0
  );
}
function select(slot) {
  if (slot < 0 || slot >= me.spells.length) return;
  cancelDrawing();
  selected = slot;
  // Cards only toggle a reference guide. Recognition never uses this index.
  if (selected === slot) $("rune-guide").hidden = false;
  cardSignature = "";
}
function cast(points) {
  if (!canDraw()) {
    toast(me.freeze > 0 ? "Frozen." : "The next round is about to begin.");
    return;
  }
  const result = identifyDrawing(points, me.spells);
  const spell = result.id,
    s = SPELLS[spell];
  if (!result.ok) {
    toast(result.reason);
    $("rune-guide").classList.add("miss");
    setTimeout(() => $("rune-guide").classList.remove("miss"), 300);
    return;
  }
  if (now < (localCooldowns[spell] || 0)) {
    toast("That spell is still recovering.");
    return;
  }
  if (me.mana < s.cost) {
    toast("Not enough mana.");
    return;
  }
  localCooldowns[spell] = now + s.cooldown;
  castAt = now;
  activeSpell = spell;
  sound(spell);
  send({ type: "cast", strokes: compactDrawing(points, 192) });
  $("gesture-quality").textContent =
    SPELLS[spell].name.toUpperCase() +
    " · " +
    Math.round(result.score * 100) +
    "%";
  setTimeout(() => ($("gesture-quality").textContent = ""), 1500);
  return true;
}
function playState() {
  document.body.classList.add("playing");
  $("welcome").hidden = true;
  for (const name of [
    "vitals",
    "spells",
    "selected-help",
    "duel-info",
    "opponent",
    "look",
    "invite",
  ])
    $(name).hidden = false;
  $("arena-title").hidden = true;
}
$("play").onclick = () => {
  if (!connected || !loaded || joining) return;
  document.activeElement?.blur?.();
  joining = true;
  $("play").disabled = true;
  const name = $("name").value.trim() || "Wanderer";
  try {
    localStorage.setItem("wizardriot.name", name);
  } catch {}
  send({ type: "join", name, room: $("room").value.trim() });
  sound("shield");
};
$("look").onclick = () => {
  cancelDrawing();
  lookMode = !lookMode;
  $("look").textContent = lookMode ? "RETURN TO DRAWING" : "LOOK AROUND";
  if (!lookMode) lookYaw = lookPitch = 0;
  document.body.classList.toggle("looking", lookMode);
};
$("invite").onclick = async () => {
  const link = new URL(location.href);
  link.search = "?room=" + roomCode;
  try {
    await navigator.clipboard.writeText(link.href);
    toast("Duel link copied. A friend can take the opposite platform.");
  } catch {
    $("duel-code").textContent = roomCode;
    toast("Share the duel code: " + roomCode);
  }
};
function handleEvents(list) {
  for (const e of list || []) {
    const localCast =
      e.owner === id &&
      viewMode === "first" &&
      ["cast", "muzzle"].includes(e.type);
    fx.event(
      localCast
        ? { ...e, y: 1, z: e.z - (me.side ? -1 : 1) * 1.35, scale: 0.38 }
        : e,
    );
    if (e.type === "cast" && e.owner !== id) sound(e.spell);
    if (
      e.type === "cast" &&
      e.owner === id &&
      SPELLS[e.spell].cinematic &&
      cinemaEnabled
    ) {
      cinema?.stopAudio?.();
      cinema = {
        spell: e.spell,
        start: now,
        until: now + CINEMATIC_DURATION[e.spell],
        stopAudio: cinematicSound(e.spell),
      };
      $("cinema-name").textContent = SPELLS[e.spell].name.toUpperCase();
    }
    if (e.type === "revive") {
      spectacle.revive(e, now + serverOffset);
      if (e.owner === id && cinemaEnabled) {
        cinema?.stopAudio?.();
        cinema = {
          spell: "phoenix",
          start: now,
          until: now + 3.2,
          stopAudio: cinematicSound("phoenix"),
        };
        $("cinema-name").textContent = "PHOENIX";
      }
    }
    if (e.type === "round") {
      cinema?.stopAudio?.();
      spectacle.clear();
      cinema = null;
      localCooldowns = {};
    }

    if (e.type === "impact" || e.type === "reflect")
      sound(e.spell || "shield", true);
    if (e.type === "reflect")
      toast(e.owner === id ? "Spell reflected." : "Incoming reflection.");
    if (e.type === "hit" && e.target === id) hitFlash = 0.6;
    if (e.type === "death") {
      const line = document.createElement("div");
      line.className = "feed-line";
      line.textContent = e.killer + "  /  " + e.name;
      $("kill-feed").prepend(line);
      while ($("kill-feed").children.length > 3)
        $("kill-feed").lastChild.remove();
      setTimeout(() => line.remove(), 4000);
    }
    if (e.type === "round") cardSignature = "";
  }
}
function connect() {
  ws = new WebSocket(
    (location.protocol === "https:" ? "wss://" : "ws://") + location.host,
  );
  ws.onmessage = (e) => {
    let data;
    try {
      data = JSON.parse(e.data);
    } catch {
      return;
    }
    if (data.type === "welcome") {
      id = data.id;
      if (data.wallet) updateWallet(data.wallet);
      connected = true;
      $("play").disabled = !loaded;
      $("online").textContent = "DUEL SERVER ONLINE";
      if (started) {
        joining = true;
        send({
          type: "join",
          name: $("name").value,
          room: roomCode,
        });
      }
    }
    if (data.type === "wallet") {
      updateWallet(data);
      if (data.purchase)
        toast(
          data.purchase.ok
            ? "Card added to your pile. Available in future rounds."
            : data.purchase.reason,
        );
    }
    if (data.type === "error") {
      if (started && joining && roomCode) {
        roomCode = "";
        send({ type: "join", name: $("name").value, room: "" });
        return;
      }
      joining = false;
      $("play").disabled = false;
      toast(data.message);
    }
    if (data.type === "joined") {
      id = data.id;
      roomCode = data.code;
      $("duel-code").textContent = roomCode;
      started = true;
      joining = false;
      playState();
      send({ type: "preferences", runeColor, wand: wandId });
      history.replaceState(null, "", "?room=" + roomCode);
    }
    if (data.type === "cast-result" && !data.ok) {
      if (data.spell) localCooldowns[data.spell] = now + data.cooldown;
      toast(data.reason);
    }
    if (data.type === "state") {
      stateTime = now;
      serverOffset = data.time - now;
      players = data.players;
      shotStates = data.shots;
      echoStates = data.illusions;
      dragonStates = data.dragons;
      fieldStates = data.fields || [];
      phase = data.phase;
      wins = data.wins;
      round = data.round;
      remaining = data.remaining;
      ready = data.ready;
      resetIn = data.resetIn;
      applyMap(data.mapId);
      const self = players.find((p) => p.id === id);
      if (self) {
        if (me.spells.join() !== self.spells.join()) {
          selected = -1;
          $("rune-guide").hidden = true;
          localCooldowns = {};
          cardSignature = "";
        }
        if (
          (drawing || inkStrokes.length > 0) &&
          (self.freeze > 0 || self.silenced > 0 || data.phase !== "active")
        )
          cancelDrawing();
        me = self;
      }
      const enemy = players.find((p) => p.id !== id);
      $("online").textContent = enemy
        ? enemy.bot
          ? "DUEL / BOT OPPONENT"
          : "DUEL / LIVE OPPONENT"
        : "WAITING FOR OPPONENT";
      $("rival-name").textContent = enemy?.name || "Waiting for a wizard";
      $("rival-type").textContent = enemy?.bot
        ? "BOT OPPONENT"
        : "LIVE OPPONENT";
      $("rival-health").style.width = (enemy?.health || 0) + "%";
      $("rival-action").textContent =
        enemy?.freeze > 0
          ? "FROZEN"
          : enemy?.drawing
            ? enemy.drawing.spell
              ? "DRAWING " + RUNES[enemy.drawing.spell].name.toUpperCase()
              : "DRAWING"
            : "READY TO CAST";
      $("winner").textContent = data.winner || "A draw";
      handleEvents(data.events);
    }
  };
  ws.onclose = () => {
    connected = false;
    joining = false;
    phase = "waiting";
    $("play").disabled = true;
    $("online").textContent = "RECONNECTING";
    cancelDrawing();
    if (started) toast("Reconnecting…");
    setTimeout(connect, 1200);
  };
  ws.onerror = () => {};
}
const rune = $("rune"),
  ctx = rune.getContext("2d");
function cancelDrawing() {
  clearTimeout(autoCastTimer);
  autoCastTimer = null;
  if (drawing || inkStrokes.length) send({ type: "cancel-drawing" });
  drawing = false;
  pointerId = null;
  stroke = [];
  inkStrokes = [];
  rune.hidden = true;
  $("rune-label").hidden = true;
  ctx.clearRect(0, 0, rune.width, rune.height);
  document.body.classList.remove("drawing");
}
let lastPoint = null,
  lastLook = null,
  lookDrag = false;
canvas.addEventListener("pointerdown", (e) => {
  if (!started || !e.isPrimary || ![0, 2].includes(e.button)) return;
  e.preventDefault();
  clearTimeout(autoCastTimer);
  const maxLines = Math.max(1, ...me.spells.map(strokeLimit));
  if (
    inkStrokes.length &&
    ((effectiveStrokeCount(inkStrokes) >= maxLines &&
      !inkStrokes
        .flat()
        .some(
          (p) =>
            Math.hypot(
              p[0] - e.clientX / Math.min(innerWidth, innerHeight),
              p[1] - e.clientY / Math.min(innerWidth, innerHeight),
            ) < 0.03,
        )) ||
      now - lastLiftAt > 8)
  )
    cancelDrawing();
  canvas.setPointerCapture(e.pointerId);
  pointerId = e.pointerId;
  lastLook = [e.clientX, e.clientY];
  lookDrag = e.button === 2;
  if (lookMode || lookDrag) return;
  if (!canDraw()) {
    toast(
      me.freeze > 0
        ? "Frozen."
        : me.silenced > 0
          ? "Silenced."
          : "Round not active.",
    );
    pointerId = null;
    return;
  }

  drawing = true;
  $("rune-label").textContent = "DRAW YOUR RUNE";
  stroke = [];
  if (!inkStrokes.length) {
    rune.width = innerWidth;
    rune.height = innerHeight;
    rune.hidden = false;
    $("rune-label").hidden = false;
    document.body.classList.add("drawing");
    ctx.clearRect(0, 0, rune.width, rune.height);
  }
  ctx.strokeStyle = runeColor;
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.shadowBlur = 12;
  ctx.shadowColor = ctx.strokeStyle;
  lastPoint = [e.clientX, e.clientY];
  stroke.push([
    e.clientX / Math.min(innerWidth, innerHeight),
    e.clientY / Math.min(innerWidth, innerHeight),
  ]);
});
canvas.addEventListener("pointermove", (e) => {
  if (e.pointerId !== pointerId) return;
  e.preventDefault();
  if (lookMode || lookDrag) {
    lookYaw = Math.max(
      -Math.PI,
      Math.min(Math.PI, lookYaw - (e.clientX - lastLook[0]) * 0.004),
    );
    lookPitch = Math.max(
      -0.7,
      Math.min(0.8, lookPitch - (e.clientY - lastLook[1]) * 0.003),
    );
    lastLook = [e.clientX, e.clientY];
    return;
  }
  if (!drawing) return;
  const next = [e.clientX, e.clientY];
  ctx.beginPath();
  ctx.moveTo(...lastPoint);
  ctx.lineTo(...next);
  ctx.stroke();
  lastPoint = next;
  stroke.push([
    next[0] / Math.min(innerWidth, innerHeight),
    next[1] / Math.min(innerWidth, innerHeight),
  ]);
  if (stroke.length > 180) stroke = resample(stroke, 128);
  if (now - lastNetworkStroke > 0.09) {
    send({
      type: "drawing",
      strokes: compactDrawing([...inkStrokes, stroke], 64),
    });
    lastNetworkStroke = now;
  }
});
canvas.addEventListener("pointerup", (e) => {
  if (e.pointerId !== pointerId) return;
  if (drawing) {
    if (stroke.length >= 2)
      inkStrokes = compactDrawing([...inkStrokes, stroke], 192);
    drawing = false;
    stroke = [];
    document.body.classList.remove("drawing");
    lastLiftAt = now;
    $("rune-label").textContent = "HARDER RUNES CAN USE MORE LINES";
    const guess = identifyDrawing(inkStrokes, me.spells);
    const maxLines = Math.max(1, ...me.spells.map(strokeLimit));
    if (guess.ok) {
      autoCastTimer = setTimeout(
        () => finishDrawing(),
        strokeLimit(guess.id) === 1 ? 350 : 850,
      );
    } else if (effectiveStrokeCount(inkStrokes) >= maxLines) {
      autoCastTimer = setTimeout(() => cancelDrawing(), 1200);
    }
    send({ type: "drawing", strokes: compactDrawing(inkStrokes, 64) });
  }
  pointerId = null;
  lastLook = null;
  lookDrag = false;
  try {
    canvas.releasePointerCapture(e.pointerId);
  } catch {}
});
canvas.addEventListener("pointercancel", cancelDrawing);
window.addEventListener("blur", cancelDrawing);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) cancelDrawing();
});
window.addEventListener("contextmenu", (e) => {
  if (started) e.preventDefault();
});
document.addEventListener("keydown", (e) => {
  if (e.target.matches("input") || document.querySelector("dialog[open]"))
    return;
  if (
    ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5"].includes(e.code) &&
    started
  )
    select(Number(e.code.at(-1)) - 1);
  if (e.code === "KeyV") $("view").click();
  if (e.code === "KeyB") $("book").click();
  if (e.code === "Escape") {
    cinema?.stopAudio?.();
    cinema = null;
    cancelDrawing();
    if (lookMode) $("look").click();
  }
});
function resize() {
  cancelDrawing();
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}
window.addEventListener("resize", resize);
function cards() {
  const signature = me.spells.join(":") + ":" + selected;
  if (signature === cardSignature) return;
  cardSignature = signature;
  $("spells").replaceChildren();
  me.spells.forEach((spell, i) => {
    const s = SPELLS[spell],
      button = document.createElement("button");
    button.type = "button";
    button.className = "spell-card";
    button.dataset.spell = spell;
    button.style.setProperty("--spell", hex(s.color));
    button.innerHTML = `<span class="spell-key">${"◆".repeat(s.tier)}</span>${runeSvg(spell)}<strong>${s.name}</strong><small>DRAW ${RUNES[spell].name.toUpperCase()} · ${s.cost} · ${strokeLimit(spell) > 1 ? "UP TO " : ""}${strokeLimit(spell)} LINE${strokeLimit(spell) > 1 ? "S" : ""}</small><span class="cooldown-mask"></span><span class="cooldown-number"></span>`;
    button.onclick = () => {
      select(i);
      $("rune-guide").hidden = false;
    };
    $("spells").append(button);
  });
  const spell = me.spells[selected];
  if (spell) {
    $("selected-help").textContent = RUNES[spell].hint;
    $("guide-shape").innerHTML = runeSvg(spell);
    $("guide-name").textContent = "DRAW " + RUNES[spell].name.toUpperCase();
    $("rune-guide").style.color = runeColor;
  } else {
    $("selected-help").textContent = "DRAW ANY AVAILABLE RUNE · B SPELLBOOK";
    $("rune-guide").hidden = true;
  }
}
function sync(map, states, create, dt) {
  const keep = new Set();
  for (const s of states) {
    keep.add(s.id);
    let entity = map.get(s.id);
    if (!entity) {
      entity = create(s);
      map.set(s.id, entity);
      scene.add(entity.root);
      entity.root.position.set(s.x, s.y || 0, s.z);
    }
    entity.root.position.lerp(
      new T.Vector3(s.x, s.y || 0, s.z),
      1 - Math.exp(-20 * dt),
    );
    if (s.yaw !== undefined) entity.root.rotation.y = s.yaw;
    entity.state = s;
  }
  for (const [key, entity] of map)
    if (!keep.has(key)) {
      scene.remove(entity.root);
      entity.dispose?.();
      map.delete(key);
    }
}
let scale = 1,
  budgetAt = 0,
  budgetFrames = 0,
  budgetTime = 0;
function frame(stamp) {
  requestAnimationFrame(frame);
  now = stamp / 1000;
  const raw = now - last;
  last = now;
  if (document.hidden) return;
  const dt = Math.min(0.05, raw),
    elapsed = Math.max(0, now - stateTime),
    viewTime = now + serverOffset;
  if (raw > 0 && raw < 0.4) {
    budgetTime += raw;
    budgetFrames++;
  }
  if (now - budgetAt > 3 && budgetFrames > 20) {
    if (budgetTime / budgetFrames > 0.03 && scale > 0.65) {
      scale = Math.max(0.65, scale - 0.1);
      renderer.setPixelRatio(scale);
      renderer.setSize(innerWidth, innerHeight);
    }
    budgetAt = now;
    budgetFrames = budgetTime = 0;
  }
  const cinematic = cinema && cinema.until > now && started;
  $("cinema").hidden = !cinematic;
  if (started) {
    const p = PLATFORMS[me.side || 0],
      sign = me.side ? -1 : 1;
    const goal = new T.Vector3(p.x, 1.7, p.z);
    if (viewMode === "third") goal.set(p.x + 1.6, 3.8, p.z + sign * 5.8);
    const pose = cinematic
      ? cinematicPose(cinema.spell, now - cinema.start, me.side || 0, p.z)
      : null;
    if (pose) goal.set(...pose.position);
    camera.position.lerp(goal, 1 - Math.exp(-dt * 9));
    const desiredFov = pose?.fov || 56;
    if (Math.abs(camera.fov - desiredFov) > 0.01) {
      camera.fov = T.MathUtils.damp(camera.fov, desiredFov, 7, dt);
      camera.updateProjectionMatrix();
    }
    if (pose) {
      camera.lookAt(new T.Vector3(...pose.target));
      camera.rotation.z = pose.roll || 0;
      if (pose.shake) {
        camera.position.x += Math.sin(now * 39) * pose.shake;
        camera.position.y += Math.cos(now * 43) * pose.shake;
      }
    } else if (viewMode === "first")
      camera.rotation.set(lookPitch, (me.side ? Math.PI : 0) + lookYaw, 0);
    else {
      camera.lookAt(p.x, 1.6, p.z - sign * 12);
      camera.rotation.y += lookYaw;
      camera.rotation.x += lookPitch;
    }
    hands.root.visible =
      viewMode === "first" &&
      !cinematic &&
      me.health > 0 &&
      phase === "active" &&
      !lookMode;
    hands.update(now, activeSpell, now - castAt, 0);
  } else {
    camera.position.set(29, 14, 38);
    camera.lookAt(0, 0, 0);
    hands.root.visible = false;
  }
  sky.position.copy(camera.position);
  world.update(now);
  if ($("settings-panel").open && wandPreview) wandPreview.update(now);
  camera.updateMatrixWorld(true);
  if (loaded) {
    const display = started ? players : preview;
    sync(wizards, display, (p) => createWizard(p.color), dt);
    for (const [key, w] of wizards) {
      w.update(
        !started && w.state.id === "preview-0"
          ? { ...w.state, wand: wandId }
          : w.state,
        viewTime,
      );
      if (started && key === id && viewMode === "first" && !cinematic)
        w.root.visible = false;
    }
    sync(shots, shotStates, (b) => createShot(b.spell, b.dragon), dt);
    for (const b of shots.values()) {
      b.update(now);
      fx.trail(
        {
          ...b.state,
          x: b.root.position.x,
          y: b.root.position.y,
          z: b.root.position.z,
        },
        dt,
      );
    }
    sync(echoes, echoStates, (e) => createWizard(e.color, true), dt);
    for (const e of echoes.values())
      e.update(
        {
          ...e.state,
          wand:
            players.find((p) => p.id === e.state.owner)?.wand || DEFAULT_WAND,
          health: 100,
          shield: 0,
          freeze: 0,
          castAt: -10,
        },
        viewTime,
      );
    spectacle.sync(fieldStates, viewTime);
    sync(fields, fieldStates, (f) => createField(f), dt);
    for (const f of fields.values()) f.update(f.state, viewTime);
    const gunStates = players
      .filter(
        (p) =>
          ["pistol", "shotgun", "rocket"].includes(p.castSpell) &&
          viewTime - p.castAt < 2 &&
          p.health > 0,
      )
      .map((p) => ({ ...p, gun: p.castSpell }));
    for (const p of gunStates) {
      let gun = guns.get(p.id);
      if (!gun || gun.spell !== p.gun) {
        if (gun) {
          scene.remove(gun.root);
          gun.dispose();
        }
        gun = createGun(p.gun);
        gun.spell = p.gun;
        guns.set(p.id, gun);
        scene.add(gun.root);
      }
      const first = p.id === id && viewMode === "first" && !cinematic;
      if (first) {
        gun.root.position
          .set(0.3, -0.3, -0.75)
          .applyMatrix4(camera.matrixWorld);
        gun.root.quaternion.copy(camera.quaternion);
        gun.root.scale.setScalar(p.gun === "pistol" ? 0.45 : 0.75);
      } else {
        gun.root.position.set(p.x + 0.3, 1.45, p.z - Math.cos(p.yaw) * 0.65);
        gun.root.rotation.set(0, p.yaw, 0);
        gun.root.scale.setScalar(p.gun === "pistol" ? 0.65 : 1.25);
      }
      gun.update(viewTime - p.castAt);
    }
    for (const [key, g] of guns)
      if (!gunStates.some((p) => p.id === key)) {
        scene.remove(g.root);
        g.dispose();
        guns.delete(key);
      }
    sync(dragons, dragonStates, (d) => createDragon(d.color), dt);
    for (const d of dragons.values()) {
      d.update(now);
      d.root.rotation.y = (d.state.yaw || 0) + Math.sin(now * 0.9) * 0.08;
      const age = viewTime - d.state.born;
      d.root.scale.setScalar(Math.min(1.5, Math.max(0.01, age * 1.8)));
    }
  }
  spectacle.update(viewTime);
  fx.update(dt, now);
  if (!low && now - lastShadow > 0.1) {
    renderer.shadowMap.needsUpdate = true;
    lastShadow = now;
  }
  renderer.render(scene, camera);
  cards();
  for (const c of $("spells").children) {
    const spell = c.dataset.spell,
      left = Math.max(
        0,
        (me.cooldowns[spell] || 0) - elapsed,
        (localCooldowns[spell] || 0) - now,
      );
    c.querySelector(".cooldown-mask").style.height =
      Math.min(100, (left / SPELLS[spell].cooldown) * 100) + "%";
    c.querySelector(".cooldown-number").textContent =
      left > 0.1 ? left.toFixed(1) : "";
    c.style.opacity = me.mana < SPELLS[spell].cost ? ".55" : "1";
  }
  $("health").textContent = Math.ceil(me.health);
  $("mana").textContent = Math.floor(me.mana);
  $("health-fill").style.width = me.health + "%";
  $("mana-fill").style.width = me.mana + "%";
  $("ward-status").hidden = me.shield <= elapsed;
  $("ward-status").textContent =
    "WARD " + Math.max(0, me.shield - elapsed).toFixed(1) + "s";
  $("freeze-status").hidden = me.freeze <= 0;
  $("effect-status").textContent = [
    me.silenced > 0 ? "SILENCED" : "",
    me.poison > 0 ? "POISONED" : "",
    me.phased > 0 ? "PHASED" : "",
    me.phoenix > 0 ? "PHOENIX READY" : "",
    me.prism > 0 ? "PRISM" : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const danger = fieldStates.filter(
    (f) =>
      f.target === id &&
      f.owner !== id &&
      ["meteor", "lightning", "storm"].includes(f.spell),
  );
  $("danger").hidden = !danger.length;
  if (danger.length)
    $("danger").textContent =
      SPELLS[danger[0].spell].name.toUpperCase() + " · SHIELD OR PHASE";
  $("freeze-status").textContent =
    "FROZEN " + Math.max(0, me.freeze - elapsed).toFixed(1) + "s";
  $("you-score").textContent = wins[me.side || 0];
  $("rival-score").textContent = wins[me.side ? 0 : 1];
  $("round-label").textContent = "ROUND " + round + " / FIRST TO 3";
  const secs = Math.ceil(Math.max(0, remaining - elapsed));
  $("clock").textContent =
    Math.floor(secs / 60) + ":" + String(secs % 60).padStart(2, "0");
  $("result").hidden = !started || !["roundover", "matchover"].includes(phase);
  $("round-reset").textContent = Math.max(0, Math.ceil(resetIn - elapsed));
  $("result-label").textContent =
    phase === "matchover" ? "DUEL COMPLETE" : "ROUND COMPLETE";
  $("countdown").hidden = !started || !["countdown", "waiting"].includes(phase);
  $("countdown").textContent =
    phase === "waiting"
      ? "WAITING FOR YOUR OPPONENT"
      : Math.max(1, Math.ceil(ready - elapsed));
  $("rune-guide").classList.toggle(
    "unavailable",
    phase !== "active" || me.freeze > 0 || lookMode,
  );
  document.body.classList.toggle("frozen", started && me.freeze > 0);
  document.body.classList.toggle("dead", started && me.health <= 0);
  hitFlash = Math.max(0, hitFlash - dt * 1.5);
  $("damage").style.opacity = hitFlash;
  $("toast").style.opacity = now < toastUntil ? 1 : 0;
}
const accountUI = createAccountUI((user, data, reconnect) => {
  if (data) updateWallet(data);
  $("name").disabled = !!user;
  if (user) $("name").value = user.username;
  else if (reconnect) $("name").value = "Wanderer";
  if (reconnect && ws?.readyState === WebSocket.OPEN)
    ws.close(1000, "Account changed");
});
$("play").disabled = true;
requestAnimationFrame(frame);
applyMap(
  Object.keys(MAPS)[Math.floor(Math.random() * Object.keys(MAPS).length)],
);
Promise.all([loadWizard(), loadDragon(), loadGuns(), accountUI.restore()])
  .then(() => {
    loaded = true;
    preview = PLATFORMS.map((p, i) => ({
      id: "preview-" + i,
      side: i,
      x: p.x,
      y: 0,
      z: p.z,
      yaw: i ? Math.PI : 0,
      health: 100,
      color: i ? 0xffba88 : 0x8adfff,
      shield: 0,
      freeze: 0,
      castAt: -10,
    }));
    connect();
  })
  .catch((error) => {
    console.error(error);
    toast("Wizard model unavailable. Please reload.");
  });

$("view").onclick = () => {
  viewMode = viewMode === "first" ? "third" : "first";
  settings();
};
$("rune-color").oninput = (e) => {
  runeColor = e.target.value;
  settings();
  send({ type: "preferences", runeColor, wand: wandId });
};
$("cinematics").onchange = (e) => {
  cinemaEnabled = e.target.checked;
  if (!cinemaEnabled) {
    cinema?.stopAudio?.();
    cinema = null;
  }
  settings();
};
$("skip-cinema").onclick = () => {
  cinema?.stopAudio?.();
  cinema = null;
};
$("options").onclick = () => {
  cancelDrawing();
  $("settings-panel").showModal();
  updateWandPreview();
};
$("close-settings").onclick = () => $("settings-panel").close();
$("book").onclick = () => {
  cancelDrawing();
  buildBook();
  $("spellbook").showModal();
};
$("close-book").onclick = () => $("spellbook").close();
function buildBook() {
  $("book-grid").replaceChildren();
  for (const id of SPELL_IDS) {
    const s = SPELLS[id],
      available = me.spells.includes(id),
      card = document.createElement("article");
    card.style.setProperty("--spell", hex(s.color));
    card.className = "book-spell" + (available ? " available" : "");
    card.innerHTML = `<div class="book-label"><span>${"◆".repeat(s.tier)}</span><small>${available ? "THIS ROUND" : "IN SPELL POOL"}</small></div>${runeSvg(id)}<h3>${s.name}</h3><p>${s.description}</p><small>${s.cost} MANA · ${s.cooldown}s RECOVERY · ${strokeLimit(id) > 1 ? "UP TO " : ""}${strokeLimit(id)} LINE${strokeLimit(id) > 1 ? "S" : ""}</small><p class="rune-instruction">${RUNES[id].hint}</p><button type="button" ${available ? "" : "disabled"}>SHOW GUIDE</button>`;
    card.querySelector("button").onclick = () => {
      select(me.spells.indexOf(id));
      $("rune-guide").hidden = false;
      $("spellbook").close();
    };
    $("book-grid").append(card);
  }
}

function updateWandPreview() {
  wandPreview ??= createWandPreview($("wand-preview"));
  wandPreview.set(wandId);
  const w = WANDS.find((w) => w.id === wandId);
  $("wand-credit").textContent = w ? w.name + " · " + w.author : "No wand";
}
$("wand").onchange = (e) => {
  wandId = e.target.value;
  settings();
  updateWandPreview();
  send({ type: "preferences", runeColor, wand: wandId });
};

function finishDrawing() {
  if (drawing || !inkStrokes.length) return;
  const points = inkStrokes;
  cast(points);
  cancelDrawing();
}

function updateWallet(value) {
  wallet = { coins: value.coins, owned: value.owned };
  $("coins").textContent = wallet.coins + " COINS";
  if ($("card-shop").open) buildShop();
}
$("shop").onclick = () => {
  cancelDrawing();
  buildShop();
  $("card-shop").showModal();
};
$("close-shop").onclick = () => $("card-shop").close();
function buildShop() {
  $("shop-balance").textContent = wallet.coins + " COINS";
  $("shop-grid").replaceChildren();
  for (const id of SPELL_IDS) {
    const s = SPELLS[id],
      owned = wallet.owned.includes(id),
      price = cardPrice(id),
      item = document.createElement("article");
    item.className = "book-spell" + (owned ? " available" : "");
    item.style.setProperty("--spell", hex(s.color));
    item.innerHTML = `${runeSvg(id)}<h3>${s.name}</h3><p>${s.description}</p><small>${"◆".repeat(s.tier)}</small><button type="button" ${owned || wallet.coins < price ? "disabled" : ""}>${owned ? "OWNED" : price + " COINS"}</button>`;
    item.querySelector("button").onclick = () => {
      item.querySelector("button").disabled = true;
      send({ type: "buy-card", spell: id });
    };
    $("shop-grid").append(item);
  }
}

function cinematicSound(spell) {
  if (muted) return () => {};
  try {
    audio ??= new AudioContext();
    audio.resume().catch(() => {});
    const t = audio.currentTime,
      d = CINEMATIC_DURATION[spell] || 4,
      nodes = [],
      ended = new Set(),
      master = audio.createGain();
    master.gain.value = 0.07;
    master.connect(audio.destination);
    const voice = (type, from, to, start, duration, volume) => {
      const o = audio.createOscillator(),
        g = audio.createGain();
      o.type = type;
      o.frequency.setValueAtTime(from, t + start);
      o.frequency.exponentialRampToValueAtTime(to, t + start + duration);
      g.gain.setValueAtTime(0.0001, t + start);
      g.gain.exponentialRampToValueAtTime(volume, t + start + 0.12);
      g.gain.exponentialRampToValueAtTime(0.0001, t + start + duration);
      o.connect(g).connect(master);
      o.start(t + start);
      o.stop(t + start + duration + 0.05);
      o.onended = () => {
        o.disconnect();
        g.disconnect();
        ended.add(o);
        if (ended.size === nodes.length) master.disconnect();
      };
      nodes.push(o);
    };
    voice(
      "sine",
      spell === "phoenix" ? 130 : 42,
      spell === "phoenix" ? 540 : 120,
      0,
      d * 0.85,
      0.45,
    );
    voice("triangle", 72, spell === "blackhole" ? 24 : 220, 0, d, 0.12);
    if (spell !== "phoenix")
      voice("sine", 150, 25, spell === "meteor" ? 4.5 : 5.5, 1, 0.8);
    return () => {
      master.gain.setTargetAtTime(0.0001, audio.currentTime, 0.04);
      for (const o of nodes)
        try {
          o.stop(audio.currentTime + 0.15);
        } catch {}
    };
  } catch {
    return () => {};
  }
}
