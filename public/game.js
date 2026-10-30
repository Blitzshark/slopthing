import * as T from "three";
import { SPELLS, SPELL_IDS, hex } from "./spells.js";
import { STEP, spawn, move } from "./world.js";
import {
  buildArena,
  createSky,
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
renderer.toneMappingExposure = 1.1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
const scene = new T.Scene();
scene.fog = new T.Fog(0x455f78, 35, 105);
const camera = new T.PerspectiveCamera(
  76,
  innerWidth / innerHeight,
  0.025,
  220,
);
camera.rotation.order = "YXZ";
scene.add(camera);
scene.add(new T.HemisphereLight(0xc4dff0, 0x454252, 2.2));
const sun = new T.DirectionalLight(0xf1e5cb, 2.4);
sun.position.set(-20, 40, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, {
  left: -38,
  right: 38,
  top: 38,
  bottom: -38,
  far: 110,
});
sun.shadow.normalBias = 0.04;
scene.add(sun);
const world = buildArena(scene),
  sky = createSky(scene),
  hands = createHands(camera),
  fx = createEffects(scene);
const selfWard = new T.Mesh(
  new T.TorusGeometry(0.54, 0.005, 4, 64),
  new T.MeshBasicMaterial({
    color: 0x92f6cb,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  }),
);
selfWard.position.z = -0.64;
camera.add(selfWard);
selfWard.visible = false;
let low = false,
  muted = false,
  scale = 1,
  ws,
  id = null,
  connected = false,
  started = false,
  joinPending = false,
  me = {
    ...spawn(),
    health: 100,
    mana: 100,
    spells: [],
    cooldowns: {},
    kills: 0,
    deaths: 0,
    shield: 0,
  },
  prediction = { ...spawn() },
  pending = [],
  seq = 0,
  selected = 0,
  yaw = 0,
  pitch = 0,
  locked = false,
  fireHeld = false,
  castAt = -10,
  now = 0,
  last = performance.now() / 1000,
  accumulator = 0,
  stateTime = 0,
  serverOffset = 0,
  resetIn = 0,
  remaining = 180,
  toastUntil = 0,
  lastShadow = 0,
  hitFlash = 0,
  localCooldowns = {},
  cardSignature = "",
  scoreSignature = "",
  lastToast = -10;
const correction = new T.Vector3(),
  keys = new Set(),
  wizards = new Map(),
  shots = new Map(),
  dragons = new Map(),
  echoes = new Map();
let latest = [],
  worldShots = [],
  worldEchoes = [],
  worldDragons = [];
try {
  $("name").value = localStorage.getItem("wizardriot.name") || "Wanderer";
  low = localStorage.getItem("wizardriot.low") === "1";
  muted = localStorage.getItem("wizardriot.muted") === "1";
} catch {}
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
function glyph(spell) {
  return `<svg class="spell-glyph" viewBox="-23 -23 46 46" aria-hidden="true"><path d="${SPELLS[spell].glyph}"/></svg>`;
}
for (const spell of SPELL_IDS) {
  const e = document.createElement("span");
  e.title = SPELLS[spell].name;
  e.style.color = hex(SPELLS[spell].color);
  e.innerHTML = glyph(spell);
  $("spell-preview").append(e);
}
function send(data) {
  if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
}
function toast(text) {
  $("toast").textContent = text;
  toastUntil = now + 2;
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
    osc.type = impact ? "triangle" : spell === "freeze" ? "sine" : "triangle";
    osc.frequency.setValueAtTime(
      impact ? 130 : spell === "freeze" ? 740 : spell === "dragon" ? 170 : 390,
      t,
    );
    osc.frequency.exponentialRampToValueAtTime(impact ? 45 : 110, t + 0.24);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(impact ? 0.025 : 0.035, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + 0.3);
  } catch {}
}
function select(slot) {
  if (slot < 0 || slot >= me.spells.length) return;
  selected = slot;
  send({ type: "select", slot });
  cardSignature = "";
}
function cast() {
  if (!started || me.health <= 0 || resetIn > 0) return;
  const spell = me.spells[selected],
    s = SPELLS[spell];
  if (!s) return;
  if (me.freeze > 0) {
    if (now - lastToast > 1) {
      toast("Frozen for a moment.");
      lastToast = now;
    }
    return;
  }
  if (now < (localCooldowns[spell] || 0)) return;
  if (me.mana < s.cost) {
    if (now - lastToast > 1) {
      toast("Arcane energy is recovering.");
      lastToast = now;
    }
    return;
  }
  localCooldowns[spell] = now + s.cooldown;
  castAt = now;
  sound(spell);
  send({ type: "cast", slot: selected, yaw, pitch });
}
function showGame() {
  document.body.classList.add("playing");
  $("welcome").hidden = true;
  for (const id of [
    "vitals",
    "spells",
    "selected-help",
    "cast-hint",
    "combat-stats",
    "crosshair",
  ])
    $(id).hidden = false;
}
$("play").onclick = () => {
  if (!connected) return;
  started = true;
  joinPending = true;
  const name = $("name").value.trim() || "Wanderer";
  try {
    localStorage.setItem("wizardriot.name", name);
  } catch {}
  showGame();
  send({ type: "join", name });
  canvas.requestPointerLock().catch(() => {});
  sound("shield");
};
$("resume").onclick = () => canvas.requestPointerLock().catch(() => {});
canvas.addEventListener("click", () => {
  if (started && !locked) canvas.requestPointerLock().catch(() => {});
});
function events(list) {
  for (const e of list || []) {
    if (e.type === "cast") {
      fx.spawn(e.x, e.y, e.z, SPELLS[e.spell].color, e.owner === id ? 7 : 13);
      if (e.owner === id && e.spell === "shield")
        toast("Ward up. Return their spells to sender.");
      if (e.owner === id && e.spell === "dragon")
        toast("Your dragon has entered the argument.");
    }
    if (e.type === "impact" || e.type === "reflect") {
      fx.spawn(
        e.x,
        e.y,
        e.z,
        e.type === "reflect"
          ? SPELLS.shield.color
          : SPELLS[e.spell]?.color || 0xc3a0ff,
        e.type === "reflect" ? 16 : 28,
      );
      if (Math.hypot(prediction.x - e.x, prediction.z - e.z) < 12)
        sound(e.spell, true);
    }
    if (e.type === "hit" && e.target === id) {
      hitFlash = 0.7;
      sound("fireball", true);
    }
    if (e.type === "death") {
      fx.spawn(e.x, e.y + 1, e.z, 0xd8c3f3, 36);
      const line = document.createElement("div");
      line.className = "feed-line";
      line.textContent = `${e.killer}  ✦  ${e.name}`;
      $("kill-feed").prepend(line);
      while ($("kill-feed").children.length > 4)
        $("kill-feed").lastChild.remove();
      setTimeout(() => line.remove(), 5500);
    }
  }
}
function reconcile(p) {
  const alive = me.health > 0,
    newSpawn =
      (me.health <= 0 && p.health > 0) ||
      joinPending ||
      Math.hypot(p.x - prediction.x, p.z - prediction.z) > 8;
  if (newSpawn) {
    prediction = { ...p };
    pending = [];
    seq = Math.max(seq, p.seq);
    correction.set(0, 0, 0);
    yaw = p.yaw;
    pitch = 0;
    selected = 0;
    localCooldowns = {};
    joinPending = false;
    cardSignature = "";
  } else {
    const old = new T.Vector3(prediction.x, prediction.y, prediction.z);
    prediction = { ...p };
    pending = pending.filter((i) => i.seq > p.seq);
    for (const command of pending) move(prediction, command, STEP);
    const delta = old.sub(
      new T.Vector3(prediction.x, prediction.y, prediction.z),
    );
    if (delta.length() < 3) correction.add(delta);
    else correction.set(0, 0, 0);
  }
  if (alive && p.health <= 0) {
    keys.clear();
    fireHeld = false;
  }
  me = p;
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
      me.spells = data.spells;
      connected = true;
      $("play").disabled = false;
      if (started) {
        joinPending = true;
        send({ type: "join", name: $("name").value });
      }
    }
    if (data.type === "cast-result" && !data.ok && data.spell) {
      localCooldowns[data.spell] = now + data.cooldown;
      toast(data.reason);
    }
    if (data.type === "state") {
      worldShots = data.shots;
      worldEchoes = data.illusions;
      worldDragons = data.dragons;
      stateTime = now;
      serverOffset = data.time - now;
      remaining = data.remaining;
      resetIn = data.resetIn;
      latest = data.players;
      const self = latest.find((p) => p.id === id);
      if (self && started) reconcile(self);
      $("online").textContent = latest.length + " WIZARDS";
      events(data.events);
      $("winner").textContent = data.winner || "A wizard";
      updateScore();
    }
  };
  ws.onclose = () => {
    connected = false;
    $("online").textContent = "RECONNECTING";
    $("play").disabled = true;
    pending = [];
    if (started) toast("Connection lost. Rejoining the arena…");
    setTimeout(connect, 1200);
  };
  ws.onerror = () => {};
}
function updateScore() {
  const signature = latest
    .map((p) => p.id + p.kills + ":" + p.deaths)
    .join("|");
  if (signature === scoreSignature) return;
  scoreSignature = signature;
  $("scores").replaceChildren();
  for (const p of [...latest].sort((a, b) => b.kills - a.kills)) {
    const row = document.createElement("div");
    row.className = "score-row" + (p.id === id ? " self" : "");
    for (const text of [
      p.name + (p.bot ? " · BOT" : ""),
      p.kills + " KOs",
      p.deaths + " falls",
    ]) {
      const cell = document.createElement("span");
      cell.textContent = text;
      row.append(cell);
    }
    $("scores").append(row);
  }
}
let drawing = false,
  runeX = 0,
  runeY = 0,
  runeLength = 0;
const rune = $("rune"),
  runeCtx = rune.getContext("2d");
function endRune(castSpell) {
  if (!drawing) return;
  drawing = false;
  if (castSpell && runeLength > 35) cast();
  rune.hidden = true;
  $("rune-label").hidden = true;
  runeCtx.clearRect(0, 0, rune.width, rune.height);
}
function clear() {
  keys.clear();
  fireHeld = false;
  endRune(false);
  $("scoreboard").hidden = true;
}
window.addEventListener("blur", clear);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) clear();
});
document.addEventListener("pointerlockchange", () => {
  locked = document.pointerLockElement === canvas;
  if (!locked) clear();
});
document.addEventListener("keydown", (e) => {
  if (e.target.matches("input")) return;
  if (
    started &&
    [
      "Tab",
      "Space",
      "ArrowUp",
      "ArrowDown",
      "ArrowLeft",
      "ArrowRight",
    ].includes(e.code)
  )
    e.preventDefault();
  if (e.code === "Tab" && started) $("scoreboard").hidden = false;
  if (!locked) return;
  keys.add(e.code);
  if (["Digit1", "Digit2", "Digit3"].includes(e.code))
    select(Number(e.code.at(-1)) - 1);
});
document.addEventListener("keyup", (e) => {
  keys.delete(e.code);
  if (e.code === "Tab") $("scoreboard").hidden = true;
});
window.addEventListener("contextmenu", (e) => e.preventDefault());
document.addEventListener("mousedown", (e) => {
  if (!locked || !started) return;
  if (e.button === 0) {
    fireHeld = true;
    cast();
  }
  if (e.button === 2 && me.health > 0 && SPELLS[me.spells[selected]]) {
    drawing = true;
    rune.hidden = false;
    $("rune-label").hidden = false;
    rune.width = innerWidth;
    rune.height = innerHeight;
    runeX = innerWidth / 2;
    runeY = innerHeight / 2;
    runeLength = 0;
    runeCtx.strokeStyle = hex(SPELLS[me.spells[selected]].color);
    runeCtx.shadowColor = runeCtx.strokeStyle;
    runeCtx.shadowBlur = 12;
    runeCtx.lineWidth = 2.5;
    runeCtx.lineCap = "round";
  }
});
document.addEventListener("mouseup", (e) => {
  if (e.button === 0) fireHeld = false;
  if (e.button === 2) endRune(true);
});
document.addEventListener("mousemove", (e) => {
  if (!locked) return;
  if (drawing) {
    const nx = Math.max(
        15,
        Math.min(innerWidth - 15, runeX + e.movementX * 1.4),
      ),
      ny = Math.max(15, Math.min(innerHeight - 15, runeY + e.movementY * 1.4));
    runeCtx.beginPath();
    runeCtx.moveTo(runeX, runeY);
    runeCtx.lineTo(nx, ny);
    runeCtx.stroke();
    runeLength += Math.hypot(nx - runeX, ny - runeY);
    runeX = nx;
    runeY = ny;
  } else {
    yaw -= e.movementX * 0.002;
    pitch = Math.max(-1.35, Math.min(1.35, pitch - e.movementY * 0.002));
  }
});
window.addEventListener(
  "wheel",
  (e) => {
    if (!locked) return;
    e.preventDefault();
    select((selected + (e.deltaY > 0 ? 1 : 2)) % 3);
  },
  { passive: false },
);
function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(scale);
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
      b = document.createElement("button");
    b.className = "spell-card" + (i === selected ? " selected" : "");
    b.type = "button";
    b.dataset.spell = spell;
    b.style.setProperty("--spell", hex(s.color));
    b.innerHTML = `<span class="spell-key">${i + 1}</span>${glyph(spell)}<strong>${s.name}</strong><small>${s.cost} ENERGY</small><span class="cooldown-mask"></span><span class="cooldown-number"></span>`;
    b.onclick = () => select(i);
    $("spells").append(b);
  });
  $("selected-help").textContent =
    SPELLS[me.spells[selected]]?.description || "";
}
function syncEntities(map, states, create, dt) {
  const keep = new Set();
  for (const state of states) {
    keep.add(state.id);
    let entity = map.get(state.id);
    if (!entity) {
      entity = create(state);
      map.set(state.id, entity);
      scene.add(entity.root);
      entity.root.position.set(state.x, state.y, state.z);
    }
    entity.root.position.lerp(
      new T.Vector3(state.x, state.y, state.z),
      1 - Math.exp(-18 * dt),
    );
    if (state.yaw !== undefined) {
      const delta = Math.atan2(
        Math.sin(state.yaw - entity.root.rotation.y),
        Math.cos(state.yaw - entity.root.rotation.y),
      );
      entity.root.rotation.y += delta * (1 - Math.exp(-14 * dt));
    }
    entity.state = state;
  }
  for (const [key, entity] of map)
    if (!keep.has(key)) {
      scene.remove(entity.root);
      entity.dispose?.();
      map.delete(key);
    }
}
let budgetAt = 0,
  budgetFrames = 0,
  budgetTime = 0;
function frame(stamp) {
  requestAnimationFrame(frame);
  now = stamp / 1000;
  let raw = now - last;
  last = now;
  if (document.hidden) return;
  const dt = Math.min(0.05, raw);
  if (raw > 0 && raw < 0.4) {
    budgetTime += raw;
    budgetFrames++;
  }
  if (now - budgetAt > 3 && budgetFrames > 20) {
    const avg = budgetTime / budgetFrames;
    if (avg > 0.03 && scale > 0.65) {
      scale = Math.max(0.65, scale - 0.1);
      resize();
    }
    budgetAt = now;
    budgetFrames = budgetTime = 0;
  }
  if (started && me.health > 0 && !resetIn) {
    accumulator = Math.min(0.1, accumulator + dt);
    while (accumulator >= STEP) {
      const input = {
        type: "input",
        seq: ++seq,
        x: locked
          ? Number(keys.has("KeyD") || keys.has("ArrowRight")) -
            Number(keys.has("KeyA") || keys.has("ArrowLeft"))
          : 0,
        z: locked
          ? Number(keys.has("KeyS") || keys.has("ArrowDown")) -
            Number(keys.has("KeyW") || keys.has("ArrowUp"))
          : 0,
        yaw,
        pitch,
        sprint: locked && (keys.has("ShiftLeft") || keys.has("ShiftRight")),
        jump: locked && keys.has("Space"),
      };
      move(prediction, input, STEP);
      if (connected && pending.length < 120) {
        pending.push(input);
        send(input);
      }
      accumulator -= STEP;
    }
    if (fireHeld && !drawing) cast();
  } else accumulator = 0;
  correction.multiplyScalar(Math.exp(-12 * dt));
  const elapsed = Math.max(0, now - stateTime);
  let viewTime = now + serverOffset;
  if (started) {
    if (me.health > 0) {
      camera.position.set(
        prediction.x + correction.x,
        prediction.y + 1.52 + correction.y,
        prediction.z + correction.z,
      );
      camera.rotation.set(pitch, yaw, 0);
    } else {
      const a = now * 0.18;
      camera.position.set(
        me.x + Math.sin(a) * 5,
        Math.max(3, me.y + 3),
        me.z + Math.cos(a) * 5,
      );
      camera.lookAt(me.x, Math.max(0, me.y) + 0.7, me.z);
    }
    hands.root.visible = me.health > 0 && !resetIn;
    hands.update(
      now,
      me.spells[selected],
      now - castAt,
      Math.hypot(prediction.vx, prediction.vz),
    );
  } else {
    const a = 0.5 + Math.sin(now * 0.045) * 0.12;
    camera.position.set(Math.sin(a) * 39, 19, Math.cos(a) * 39);
    camera.lookAt(0, 1, 0);
    hands.root.visible = false;
  }
  sky.position.copy(camera.position);
  selfWard.visible = started && me.health > 0 && me.shield > elapsed;
  selfWard.rotation.z = now * 0.25;
  syncEntities(wizards, latest, (p) => createWizard(p.color), dt);
  for (const [idKey, w] of wizards) {
    w.root.visible = idKey !== id || me.health <= 0;
    w.update(w.state, viewTime);
    if (idKey === id && me.health > 0) w.root.visible = false;
  }
  syncEntities(shots, worldShots, (b) => createShot(b.spell), dt);
  for (const b of shots.values()) {
    b.update(now);
    if (!low && Math.random() < 0.25)
      fx.spawn(
        b.root.position.x,
        b.root.position.y,
        b.root.position.z,
        SPELLS[b.state.spell].color,
        1,
      );
  }
  syncEntities(echoes, worldEchoes, (e) => createWizard(e.color, true), dt);
  for (const e of echoes.values())
    e.update(
      { ...e.state, health: 1, vx: 0, vz: 0, shield: 0, freeze: 0 },
      viewTime,
    );
  syncEntities(dragons, worldDragons, (d) => createDragon(d.color), dt);
  for (const d of dragons.values()) d.update(now);
  world.update(now);
  fx.update(dt);
  if (!low && now - lastShadow > 0.1) {
    renderer.shadowMap.needsUpdate = true;
    lastShadow = now;
  }
  renderer.render(scene, camera);
  cards();
  for (const card of $("spells").children) {
    const spell = card.dataset.spell,
      remaining = Math.max(
        0,
        (me.cooldowns[spell] || 0) - elapsed,
        (localCooldowns[spell] || 0) - now,
      );
    card.querySelector(".cooldown-mask").style.height =
      Math.min(100, (remaining / SPELLS[spell].cooldown) * 100) + "%";
    card.querySelector(".cooldown-number").textContent =
      remaining > 0.1 ? remaining.toFixed(1) : "";
    card.style.opacity = me.mana < SPELLS[spell].cost ? ".55" : "1";
  }
  $("health").textContent = Math.ceil(me.health);
  $("mana").textContent = Math.floor(me.mana);
  $("health-fill").style.width = me.health + "%";
  $("mana-fill").style.width = me.mana + "%";
  $("kills").textContent = me.kills;
  $("deaths").textContent = me.deaths + " FALLS";
  const seconds = Math.ceil(Math.max(0, remaining - elapsed));
  $("clock").textContent =
    Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
  $("death").hidden = !started || me.health > 0 || resetIn > 0;
  $("respawn").textContent = Math.max(1, Math.ceil(me.respawn - elapsed));
  $("result").hidden = !started || resetIn <= 0;
  $("round-reset").textContent = Math.max(0, Math.ceil(resetIn - elapsed));
  $("resume").hidden = !started || locked || me.health <= 0 || resetIn > 0;
  $("crosshair").hidden = !started || me.health <= 0 || drawing;
  document.body.classList.toggle("dead", started && me.health <= 0);
  document.body.classList.toggle("frozen", started && me.freeze > 0);
  hitFlash = Math.max(0, hitFlash - dt * 1.5);
  $("damage").style.opacity = hitFlash;
  $("toast").style.opacity = now < toastUntil ? 1 : 0;
}
$("play").disabled = true;
connect();
requestAnimationFrame(frame);
