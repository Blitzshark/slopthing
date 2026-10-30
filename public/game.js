import * as T from "three";
import { SPELLS, SPELL_IDS, hex } from "./spells.js";
import { PLATFORMS, MAPS } from "./world.js";
import { RUNES, resample, recognizeRune, runePath } from "./gestures.js";
import {
  buildArena,
  createSky,
  loadWizard,
  createWizard,
  createDragon,
  createHands,
  createEffects,
  createShot,
} from "./visuals.js";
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
scene.fog = new T.Fog(MAPS.sky.fog, 30, 100);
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
  fx = createEffects(scene);
world.setMap("sky");
let ws,
  id,
  connected = false,
  loaded = false,
  started = false,
  selected = 0,
  now = 0,
  last = performance.now() / 1000,
  castAt = -10,
  low = false,
  muted = false,
  mapId = "sky",
  preferredMap = "sky",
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
  lastNetworkStroke = 0,
  preview = [];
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
  dragons = new Map();
try {
  $("name").value = localStorage.getItem("wizardriot.name") || "Wanderer";
  low = localStorage.getItem("wizardriot.low") === "1";
  muted = localStorage.getItem("wizardriot.muted") === "1";
} catch {}
$("room").value = new URLSearchParams(location.search).get("room") || "";
function settings() {
  renderer.shadowMap.enabled = !low;
  sun.castShadow = !low;
  fx.setLow(low);
  $("quality").textContent = "EFFECTS " + (low ? "LOW" : "HIGH");
  $("audio").textContent = muted ? "SOUND OFF" : "SOUND ON";
  try {
    localStorage.setItem("wizardriot.low", low ? "1" : "0");
    localStorage.setItem("wizardriot.muted", muted ? "1" : "0");
  } catch {}
}
settings();
$("quality").onclick = () => {
  low = !low;
  settings();
};
$("audio").onclick = () => {
  muted = !muted;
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
  return `<svg viewBox="-.7 -.7 1.4 1.4" aria-hidden="true"><path d="${runePath(id)}" fill="none" stroke="currentColor" stroke-width=".025" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
for (const spell of SPELL_IDS) {
  const e = document.createElement("span");
  e.title = SPELLS[spell].name;
  e.style.color = hex(SPELLS[spell].color);
  e.innerHTML = glyph(spell);
  $("spell-preview").append(e);
}
for (const [key, map] of Object.entries(MAPS)) {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.map = key;
  button.className = "map-choice" + (key === "sky" ? " selected" : "");
  button.textContent = map.name;
  button.onclick = () => {
    preferredMap = key;
    applyMap(key);
    document
      .querySelectorAll(".map-choice")
      .forEach((b) => b.classList.toggle("selected", b === button));
  };
  $("map-options").append(button);
}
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
    !!SPELLS[me.spells[selected]]
  );
}
function select(slot) {
  if (slot < 0 || slot >= me.spells.length) return;
  cancelDrawing();
  selected = slot;
  send({ type: "select", slot });
  cardSignature = "";
}
function cast(points) {
  if (!canDraw()) {
    toast(
      me.freeze > 0
        ? "Frozen. Your rune hand needs a moment."
        : "The next round is about to begin.",
    );
    return;
  }
  const spell = me.spells[selected],
    s = SPELLS[spell],
    result = recognizeRune(spell, points);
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
    toast("Arcane energy is recovering.");
    return;
  }
  localCooldowns[spell] = now + s.cooldown;
  castAt = now;
  sound(spell);
  send({ type: "cast", slot: selected, stroke: points });
  $("gesture-quality").textContent =
    "RUNE SEALED · " + Math.round(result.score * 100) + "%";
  setTimeout(() => ($("gesture-quality").textContent = ""), 1500);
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
    "rune-guide",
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
  send({ type: "join", name, room: $("room").value.trim(), map: preferredMap });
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
    fx.event(e);
    if (e.type === "cast" && e.owner !== id) sound(e.spell);
    if (e.type === "impact" || e.type === "reflect")
      sound(e.spell || "shield", true);
    if (e.type === "reflect")
      toast(
        e.owner === id ? "Return to sender." : "Your spell is coming back!",
      );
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
      connected = true;
      $("play").disabled = !loaded;
      $("online").textContent = "DUEL SERVER ONLINE";
      if (started) {
        joining = true;
        send({
          type: "join",
          name: $("name").value,
          room: roomCode,
          map: mapId,
        });
      }
    }
    if (data.type === "error") {
      if (started && joining && roomCode) {
        roomCode = "";
        send({ type: "join", name: $("name").value, room: "", map: mapId });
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
      history.replaceState(null, "", "?room=" + roomCode);
    }
    if (data.type === "cast-result" && !data.ok && data.spell) {
      localCooldowns[data.spell] = now + data.cooldown;
      toast(data.reason);
    }
    if (data.type === "state") {
      stateTime = now;
      serverOffset = data.time - now;
      players = data.players;
      shotStates = data.shots;
      echoStates = data.illusions;
      dragonStates = data.dragons;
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
          selected = 0;
          localCooldowns = {};
          cardSignature = "";
        }
        if (drawing && (self.freeze > 0 || data.phase !== "active"))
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
            ? "DRAWING " + RUNES[enemy.drawing.spell].name.toUpperCase()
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
    if (started) toast("Connection lost. Finding your platforms…");
    setTimeout(connect, 1200);
  };
  ws.onerror = () => {};
}
const rune = $("rune"),
  ctx = rune.getContext("2d");
function cancelDrawing() {
  if (drawing) send({ type: "cancel-drawing" });
  drawing = false;
  pointerId = null;
  stroke = [];
  rune.hidden = true;
  $("rune-label").hidden = true;
  ctx.clearRect(0, 0, rune.width, rune.height);
  document.body.classList.remove("drawing");
}
let lastPoint = null,
  lastLook = null;
canvas.addEventListener("pointerdown", (e) => {
  if (!started || !e.isPrimary || e.button !== 0) return;
  e.preventDefault();
  canvas.setPointerCapture(e.pointerId);
  pointerId = e.pointerId;
  lastLook = [e.clientX, e.clientY];
  if (lookMode) return;
  if (!canDraw()) {
    toast(
      me.freeze > 0
        ? "Your hand is frozen. The ice will thaw."
        : "Get ready for the next round.",
    );
    pointerId = null;
    return;
  }
  drawing = true;
  stroke = [];
  rune.width = innerWidth;
  rune.height = innerHeight;
  rune.hidden = false;
  $("rune-label").hidden = false;
  document.body.classList.add("drawing");
  ctx.clearRect(0, 0, rune.width, rune.height);
  ctx.strokeStyle = hex(SPELLS[me.spells[selected]].color);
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
  if (lookMode) {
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
  if (stroke.length > 90) stroke = resample(stroke, 60);
  if (now - lastNetworkStroke > 0.09) {
    send({
      type: "drawing",
      slot: selected,
      stroke: resample(stroke, Math.min(32, Math.max(2, stroke.length))),
    });
    lastNetworkStroke = now;
  }
});
canvas.addEventListener("pointerup", (e) => {
  if (e.pointerId !== pointerId) return;
  if (drawing) {
    const points = stroke.length >= 6 ? resample(stroke, 48) : stroke;
    cancelDrawing();
    cast(points);
  }
  pointerId = null;
  lastLook = null;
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
  if (e.target.matches("input")) return;
  if (["Digit1", "Digit2", "Digit3"].includes(e.code) && started)
    select(Number(e.code.at(-1)) - 1);
  if (e.code === "Escape") {
    cancelDrawing();
    if (lookMode) $("look").click();
  }
});
window.addEventListener(
  "wheel",
  (e) => {
    if (!started) return;
    e.preventDefault();
    select((selected + (e.deltaY > 0 ? 1 : 2)) % 3);
  },
  { passive: false },
);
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
    button.className = "spell-card" + (i === selected ? " selected" : "");
    button.dataset.spell = spell;
    button.style.setProperty("--spell", hex(s.color));
    button.innerHTML = `<span class="spell-key">${i + 1}</span>${runeSvg(spell)}<strong>${s.name}</strong><small>DRAW ${RUNES[spell].name.toUpperCase()} · ${s.cost}</small><span class="cooldown-mask"></span><span class="cooldown-number"></span>`;
    button.onclick = () => select(i);
    $("spells").append(button);
  });
  const spell = me.spells[selected];
  if (spell) {
    $("selected-help").textContent = RUNES[spell].hint;
    $("guide-shape").innerHTML = runeSvg(spell);
    $("guide-name").textContent = "DRAW " + RUNES[spell].name.toUpperCase();
    $("rune-guide").style.color = hex(SPELLS[spell].color);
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
  if (started) {
    const p = PLATFORMS[me.side || 0];
    camera.position.set(p.x, 1.7, p.z);
    camera.rotation.set(lookPitch, (me.side ? Math.PI : 0) + lookYaw, 0);
    hands.root.visible = me.health > 0 && phase === "active" && !lookMode;
    hands.update(now, me.spells[selected], now - castAt, 0);
  } else {
    camera.position.set(17, 10, 19);
    camera.lookAt(0, 0, 0);
    hands.root.visible = false;
  }
  sky.position.copy(camera.position);
  world.update(now);
  if (loaded) {
    const display = started ? players : preview;
    sync(wizards, display, (p) => createWizard(p.color), dt);
    for (const [key, w] of wizards) {
      w.update(w.state, viewTime);
      if (started && key === id) w.root.visible = false;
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
        { ...e.state, health: 100, shield: 0, freeze: 0, castAt: -10 },
        viewTime,
      );
    sync(dragons, dragonStates, (d) => createDragon(d.color), dt);
    for (const d of dragons.values()) {
      d.update(now);
      d.root.rotation.y += Math.sin(now * 0.9) * 0.2;
      const age = viewTime - d.state.born;
      d.root.scale.setScalar(Math.min(1.5, Math.max(0.01, age * 1.8)));
    }
  }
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
$("play").disabled = true;
requestAnimationFrame(frame);
loadWizard()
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
