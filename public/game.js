import * as T from "three";
import { PIECES, SKINS, validSkins } from "./rules.js";
import { piece, weapon, viewmodel, loadWeapons, loadSkins } from "./models.js";
const $ = (id) => document.getElementById(id),
  canvas = $("world"),
  renderer = new T.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
const scene = new T.Scene();
scene.background = new T.Color(0x111c24);
scene.fog = new T.FogExp2(0x111c24, 0.018);
const camera = new T.PerspectiveCamera(55, innerWidth / innerHeight, 0.05, 150),
  handCamera = new T.PerspectiveCamera(55, innerWidth / innerHeight, 0.025, 10),
  handScene = new T.Scene();
scene.add(new T.HemisphereLight(0xe9f2fa, 0x292218, 2.2));
handScene.add(new T.HemisphereLight(0xe9f2fa, 0x292218, 3));
const handLight = new T.DirectionalLight(0xffe8c2, 5);
handLight.position.set(-2, 3, 2);
handScene.add(handLight);
const sun = new T.DirectionalLight(0xffe0a6, 4);
sun.position.set(9, 20, 6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, {
  left: -23,
  right: 23,
  top: 23,
  bottom: -23,
  far: 70,
});
sun.shadow.normalBias = 0.04;
scene.add(sun);
const rim = new T.DirectionalLight(0x75aace, 2.5);
rim.position.set(-12, 10, -14);
scene.add(rim);
const stone = new T.MeshStandardMaterial({ color: 0x3d494f, roughness: 0.78 }),
  dark = new T.MeshStandardMaterial({
    color: 0x192329,
    roughness: 0.65,
    metalness: 0.2,
  }),
  brass = new T.MeshStandardMaterial({
    color: 0x957849,
    roughness: 0.3,
    metalness: 0.65,
  }),
  white = new T.MeshStandardMaterial({ color: 0xd5ccba, roughness: 0.42 }),
  black = new T.MeshStandardMaterial({ color: 0x26343c, roughness: 0.4 });
function box(root, x, y, z, w, h, d, mat) {
  const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  root.add(m);
  return m;
}
const hall = new T.Group();
scene.add(hall);
box(hall, 0, -0.22, 0, 70, 0.4, 70, dark);
for (const z of [-21, 21]) {
  box(hall, 0, 6, z, 48, 12, 1, dark);
  for (let i = -3; i <= 3; i++) {
    box(hall, i * 6, 5, z + (z > 0 ? -0.6 : 0.6), 0.12, 9, 0.1, brass);
    box(hall, i * 6 + 2.7, 7, z + (z > 0 ? -0.6 : 0.6), 3.5, 6, 0.07, stone);
  }
}
for (const x of [-22, 22])
  for (let z = -16; z <= 16; z += 8) {
    box(hall, x, 5, z, 1.4, 10, 1.4, stone);
    box(hall, x, 10, z, 2, 0.35, 2, brass);
  }
for (const z of [-17, 17]) {
  const line = box(hall, 0, 0.015, z, 38, 0.015, 0.05, brass);
  line.receiveShadow = false;
}
const boardRoot = new T.Group(),
  arenaRoot = new T.Group();
scene.add(boardRoot, arenaRoot);
arenaRoot.visible = false;
box(boardRoot, 0, 0.7, 0, 12.8, 1.4, 12.8, dark);
box(boardRoot, 0, 1.43, 0, 12.5, 0.08, 12.5, brass);
const tiles = [],
  tileSize = 1.45;
const squarePosition = (s) => ({
  x: (s.charCodeAt(0) - 97 - 3.5) * tileSize,
  z: (3.5 - (Number(s[1]) - 1)) * tileSize,
});
for (let file = 0; file < 8; file++)
  for (let rank = 0; rank < 8; rank++) {
    const sq = String.fromCharCode(97 + file) + (rank + 1),
      p = squarePosition(sq);
    const m = box(
      boardRoot,
      p.x,
      1.52,
      p.z,
      tileSize,
      0.12,
      tileSize,
      (file + rank) % 2 ? white : black,
    );
    m.userData.square = sq;
    tiles.push(m);
  }
function label(text, x, z, rotation = 0) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#c6ad7f";
  ctx.font = "28px Arial";
  ctx.textAlign = "center";
  ctx.fillText(text, 32, 42);
  const m = new T.Mesh(
    new T.PlaneGeometry(0.4, 0.4),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(c),
      transparent: true,
      depthWrite: false,
    }),
  );
  m.rotation.set(-Math.PI / 2, 0, rotation);
  m.position.set(x, 1.59, z);
  boardRoot.add(m);
}
for (let i = 0; i < 8; i++) {
  label(String.fromCharCode(65 + i), (i - 3.5) * tileSize, 6.05);
  label(String(8 - i), -6.05, (i - 3.5) * tileSize);
}
box(arenaRoot, 0, -0.1, 0, 20, 0.2, 26, stone);
for (const x of [-10.4, 10.4]) {
  box(arenaRoot, x, 2, 0, 0.8, 4, 27, dark);
  box(arenaRoot, x, 0.08, 0, 0.8, 0.12, 27, brass);
}
for (const z of [-13.4, 13.4]) box(arenaRoot, 0, 2, z, 21, 4, 0.8, dark);
const arenaCover = new T.Group();
arenaRoot.add(arenaCover);
let arenaId = null;
function buildArena(arena) {
  if (!arena || arenaId === arena.id) return;
  arenaId = arena.id;
  arenaCover.traverse((o) => {
    o.geometry?.dispose();
    if (o.isMesh) o.material.dispose();
  });
  arenaCover.clear();
  const surface = new T.MeshStandardMaterial({
      color: arena.coverColor,
      roughness: 0.7,
    }),
    trim = new T.MeshStandardMaterial({
      color: arena.accent,
      roughness: 0.3,
      metalness: 0.5,
    });
  for (const [cx, cy, cz, w, h, d] of arena.cover) {
    box(arenaCover, cx, cy + h / 2, cz, w, h, d, surface.clone());
    box(
      arenaCover,
      cx,
      cy + h + 0.035,
      cz,
      w + 0.03,
      0.07,
      d + 0.03,
      trim.clone(),
    );
    for (let y = 0.4; y < h; y += 0.55)
      box(arenaCover, cx, y, cz + d / 2 + 0.007, w, 0.015, 0.02, dark.clone());
  }
  surface.dispose();
  trim.dispose();
  arenaRoot.children.find((o) => o.isMesh)?.material.color.setHex(arena.floor);
}
for (const x of [-8.8, 8.8])
  for (const z of [-10, -4, 2, 8]) {
    const strip = new T.Mesh(
      new T.PlaneGeometry(0.08, 3),
      new T.MeshBasicMaterial({ color: 0xc8ae77 }),
    );
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(x, 0.012, z);
    arenaRoot.add(strip);
  }
const preview = [];
const start = "rnbqkbnr";
for (const color of ["w", "b"])
  for (let i = 0; i < 8; i++) {
    preview.push(
      {
        square: String.fromCharCode(97 + i) + (color === "w" ? 1 : 8),
        type: start[i],
        color,
      },
      {
        square: String.fromCharCode(97 + i) + (color === "w" ? 2 : 7),
        type: "p",
        color,
      },
    );
  }
const chessMeshes = new Map(),
  avatars = new Map(),
  markers = new T.Group();
boardRoot.add(markers);
let boardSignature = "",
  selected = null,
  state = null,
  color = "w",
  joined = false,
  view = "third",
  boardView = "third",
  low = false,
  ws,
  keys = {},
  fire = false,
  aim = false,
  yaw = 0,
  pitch = 0,
  wasDuel = false,
  hand = null,
  handType = "",
  lastShot = -10,
  hitUntil = 0,
  damageUntil = 0,
  toastUntil = 0,
  time = 0,
  last = performance.now() / 1000,
  sendAt = 0,
  eye = new T.Vector3(),
  locked = false,
  touchPointer = null,
  lastTouch = null;
function toast(message) {
  $("toast").textContent = message;
  toastUntil = time + 4;
}
let localSkins = validSkins();
try {
  localSkins = validSkins(
    JSON.parse(localStorage.getItem("checkfire-skins") || "{}"),
  );
} catch {}
function skinMenu() {
  const grid = $("skin-grid");
  grid.replaceChildren();
  for (const [type, data] of Object.entries(PIECES)) {
    const row = document.createElement("label");
    row.textContent = data.name;
    const select = document.createElement("select");
    select.dataset.piece = type;
    for (const skin of SKINS.filter((s) => !s.kingOnly || type === "k")) {
      const option = document.createElement("option");
      option.value = skin.id;
      option.textContent = skin.name;
      select.append(option);
    }
    select.value = localSkins[type];
    select.onchange = () => {
      localSkins[type] = select.value;
      localStorage.setItem("checkfire-skins", JSON.stringify(localSkins));
      send({ type: "skins", skins: localSkins });
      boardSignature = "";
      updateBoard(state?.board || preview);
    };
    row.append(select);
    grid.append(row);
  }
}
$("skins").onclick = () => {
  if (state?.phase === "duel") {
    toast("Change skins between gunfights.");
    return;
  }
  skinMenu();
  $("skin-menu").showModal();
};
$("close-skins").onclick = () => $("skin-menu").close();
function updateBoard(pieces) {
  const signature = pieces
    .map(
      (p) =>
        p.square +
        p.type +
        p.color +
        (state?.skins?.[p.color]?.[p.type] || localSkins[p.type]),
    )
    .join();
  if (signature === boardSignature) return;
  boardSignature = signature;
  for (const m of chessMeshes.values()) {
    m.traverse((o) => o.geometry?.dispose());
    boardRoot.remove(m);
  }
  chessMeshes.clear();
  for (const p of pieces) {
    const m = piece(
        p.type,
        p.color,
        state?.skins?.[p.color]?.[p.type] || localSkins[p.type],
      ),
      pos = squarePosition(p.square);
    m.position.set(pos.x, 1.6, pos.z);
    m.rotation.y = p.color === "b" ? Math.PI : 0;
    m.scale.setScalar(0.9);
    boardRoot.add(m);
    chessMeshes.set(p.square, m);
  }
}
updateBoard(preview);
function legalMarkers() {
  for (const m of markers.children) {
    m.geometry?.dispose();
    m.material?.dispose();
  }
  markers.clear();
  if (!selected || !state) return;
  const chosen = state.board.find((p) => p.square === selected);
  if (chosen)
    $("instruction").textContent =
      PIECES[chosen.type].name +
      " on " +
      selected.toUpperCase() +
      " · Choose a highlighted square.";
  for (const move of state.moves.filter((m) => m.from === selected)) {
    const p = squarePosition(move.to),
      m = new T.Mesh(
        new T.RingGeometry(
          move.capture ? 0.4 : 0.1,
          move.capture ? 0.47 : 0.17,
          32,
        ),
        new T.MeshBasicMaterial({ color: 0xe4bd71, side: T.DoubleSide }),
      );
    m.rotation.x = -Math.PI / 2;
    m.position.set(p.x, 1.595, p.z);
    markers.add(m);
  }
  const p = squarePosition(selected);
  const m = new T.Mesh(
    new T.RingGeometry(0.51, 0.54, 40),
    new T.MeshBasicMaterial({ color: 0xe4bd71, side: T.DoubleSide }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.set(p.x, 1.597, p.z);
  markers.add(m);
}
function send(data) {
  if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
}
function connect() {
  if (ws && ws.readyState < 2) return;
  $("play").disabled = true;
  ws = new WebSocket(
    (location.protocol === "https:" ? "wss://" : "ws://") + location.host,
  );
  ws.onopen = () =>
    send({
      type: "join",
      room: new URLSearchParams(location.search).get("room") || "",
    });
  ws.onmessage = (e) => {
    const data = JSON.parse(e.data);
    if (data.type === "error") {
      toast(data.message);
      $("play").disabled = false;
      return;
    }
    if (data.type === "joined") {
      color = data.color;
      const side = color === "w" ? 1 : -1;
      const boardEye =
        view === "third"
          ? new T.Vector3(10 * side, 13, 14 * side)
          : new T.Vector3(0, 3.9, 9 * side);
      camera.position.copy(
        boardEye
          .sub(new T.Vector3(0, 1.55, 0))
          .multiplyScalar(Math.max(1, 1 / camera.aspect))
          .add(new T.Vector3(0, 1.55, 0)),
      );
      camera.lookAt(0, 1.55, 0);
      camera.fov = 52;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      joined = true;
      $("welcome").hidden = true;
      $("hud").hidden = false;
      document.body.classList.add("joined");
      $("room-code").textContent = data.code;
      history.replaceState(null, "", "?room=" + data.code);
      send({ type: "skins", skins: localSkins });
      toast("You play " + (color === "w" ? "White" : "Black") + ".");
    }
    if (data.type === "state") {
      const oldHealth = state?.duel?.players[color]?.health;
      state = data;
      state.receivedAt = time;
      updateBoard(data.board);
      if (selected && !data.moves.some((m) => m.from === selected)) {
        selected = null;
        legalMarkers();
      }
      if (
        oldHealth !== undefined &&
        data.duel?.players[color]?.health < oldHealth
      )
        damageUntil = time + 0.45;
      for (const e of data.events || []) event(e);
      hud();
    }
  };
  ws.onclose = () => {
    keys = {};
    fire = false;
    toast("Disconnected. Press Play to reconnect.");
    joined = false;
    $("welcome").hidden = false;
    $("hud").hidden = true;
    $("play").disabled = false;
    $("play").textContent = "RECONNECT ↗";
    document.body.classList.remove("joined", "fighting");
    state = null;
  };
  ws.onerror = () => toast("Cannot reach the server.");
}
$("play").onclick = connect;
$("camera").onclick = () => {
  view = view === "first" ? "third" : "first";
  $("camera").textContent = view.toUpperCase() + " PERSON · V";
};
$("quality").onclick = () => {
  low = !low;
  renderer.shadowMap.enabled = !low;
  renderer.setPixelRatio(low ? 1 : Math.min(devicePixelRatio, 1.6));
  $("quality").textContent = low ? "LOW GRAPHICS" : "HIGH GRAPHICS";
};
$("invite").onclick = async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    toast("Room link copied.");
  } catch {
    toast("Share room " + state.code + " or copy this page address.");
  }
};
$("rematch").onclick = () => send({ type: "rematch" });
function hud() {
  const fight = state.phase === "duel";
  document.body.classList.toggle("fighting", fight);
  for (const id of ["combat", "crosshair", "duel-banner"])
    $(id).hidden = !fight;
  $("touch").hidden = !fight || !matchMedia("(pointer:coarse)").matches;
  $("phase-label").textContent =
    state.phase === "finished" ? "MATCH COMPLETE" : "THE BOARD";
  $("status").textContent =
    state.phase === "finished"
      ? state.result
      : state.turn === color
        ? "Your move" + (state.check ? " · CHECK" : "")
        : (state.turn === "w" ? "White" : "Black") +
          " to move" +
          (state.check ? " · CHECK" : "");
  $("instruction").textContent =
    state.phase === "finished"
      ? "Start a new match to play again."
      : selected
        ? "Selected " +
          selected.toUpperCase() +
          " · Choose a highlighted square."
        : "Select a piece, then a highlighted square. Captures are decided in the arena.";
  $("seats").textContent =
    `WHITE / ${state.people.w}     BLACK / ${state.people.b}`;
  $("history").replaceChildren(
    ...state.log.map((line) => {
      const d = document.createElement("div");
      d.textContent = line;
      return d;
    }),
  );
  $("rematch").disabled = color !== "w" || fight;
  $("help").textContent = fight
    ? "WASD MOVE · SHIFT SPRINT · SPACE JUMP · C CROUCH · CLICK FIRE · R RELOAD · RIGHT CLICK AIM · V CAMERA"
    : "CLICK PIECE → SQUARE · V FIRST / THIRD PERSON · SHARE YOUR ROOM FOR MULTIPLAYER";
  $("connection").textContent = fight
    ? "CAPTURE DUEL / LIVE"
    : "YOU PLAY " + (color === "w" ? "WHITE" : "BLACK");
  if (fight) {
    const me = state.duel.players[color],
      enemy = state.duel.players[color === "w" ? "b" : "w"];
    $("phase-label").textContent = state.duel.arena.name.toUpperCase();
    $("duel-title").textContent =
      PIECES[me.type].name.toUpperCase() +
      " / " +
      PIECES[enemy.type].name.toUpperCase();
    $("duel-detail").textContent =
      state.duel.move.from.toUpperCase() +
      " → " +
      state.duel.move.to.toUpperCase() +
      " · " +
      (state.duel.attacker === color ? "WIN TO CAPTURE" : "WIN TO HOLD");
    $("piece-name").textContent =
      (color === "w" ? "WHITE" : "BLACK") +
      " / " +
      PIECES[me.type].name.toUpperCase();
    $("health").textContent = Math.ceil(me.health) + " HP";
    $("health-bar").style.width = me.health + "%";
    $("weapon-name").textContent = PIECES[me.type].gun;
    $("ammo").textContent = me.ammo + " / " + PIECES[me.type].mag;
    $("reload-status").textContent =
      me.reloadUntil > state.time ? "RELOADING" : "INFINITE RESERVE";
    const freshDuel = arenaId !== state.duel.arena.id;
    buildArena(state.duel.arena);
    if (!wasDuel || freshDuel) {
      if (!wasDuel) boardView = view;
      view = "first";
      $("camera").textContent = "FIRST PERSON · V";
      buildArena(state.duel.arena);
      yaw = color === "w" ? 0 : Math.PI;
      pitch = 0;
      for (const m of avatars.values()) arenaRoot.remove(m.root);
      avatars.clear();
      for (const p of Object.values(state.duel.players)) {
        const root = piece(
          p.type,
          p.color,
          state?.skins?.[p.color]?.[p.type] || localSkins[p.type],
        );
        root.scale.setScalar(1.1);
        const gun = weapon(p.type);
        gun.position.set(0.3, 1, -0.4);
        root.add(gun);
        arenaRoot.add(root);
        avatars.set(p.color, { root });
      }
      eye.set(me.x, me.y + 1.5, me.z);
      if (hand) handScene.remove(hand);
      hand = viewmodel(me.type, color);
      hand.scale.setScalar(0.85);
      handScene.add(hand);
      handType = me.type;
      toast("Click the arena to lock your mouse.");
    }
  } else if (wasDuel) {
    view = boardView;
    $("camera").textContent = view.toUpperCase() + " PERSON · V";
    document.exitPointerLock?.();
    keys = {};
    fire = false;
    aim = false;
    selected = null;
    legalMarkers();
  }
  wasDuel = fight;
}
const tracers = [];
let audio;
function event(e) {
  if (e.type === "shot") {
    const g = new T.BufferGeometry().setFromPoints([
        new T.Vector3(e.origin.x, e.origin.y, e.origin.z),
        new T.Vector3(e.end.x, e.end.y, e.end.z),
      ]),
      m = new T.LineBasicMaterial({
        color: e.color === color ? 0xffe1a0 : 0xff8068,
        transparent: true,
        opacity: 0.9,
      });
    const line = new T.Line(g, m);
    arenaRoot.add(line);
    tracers.push({ line, until: time + 0.12 });
    if (e.color === color) {
      lastShot = time;
      if (e.hit) hitUntil = time + 0.17;
    }
    try {
      audio ??= new AudioContext();
      audio.resume();
      const o = audio.createOscillator(),
        gain = audio.createGain();
      o.type = "triangle";
      o.frequency.setValueAtTime(
        e.piece === "b" ? 130 : 190,
        audio.currentTime,
      );
      o.frequency.exponentialRampToValueAtTime(40, audio.currentTime + 0.1);
      gain.gain.setValueAtTime(0.035, audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.12);
      o.connect(gain).connect(audio.destination);
      o.start();
      o.stop(audio.currentTime + 0.13);
    } catch {}
  }
  if (e.type === "resolved")
    toast(
      (e.winner === color ? "Duel won. " : "Duel lost. ") +
        (e.winner === e.attacker
          ? "The capture stands."
          : "The defender holds the square."),
    );
}
const ray = new T.Raycaster(),
  mouse = new T.Vector2();
canvas.addEventListener("click", (e) => {
  if (!joined) return;
  if (state?.phase === "duel") {
    if (e.pointerType !== "touch") {
      try {
        const pending = canvas.requestPointerLock?.();
        pending?.catch?.(() => toast("Drag the arena to look around."));
      } catch {}
    }
    return;
  }
  if (state?.phase !== "board" || state.turn !== color) return;
  mouse.set(
    (e.clientX / innerWidth) * 2 - 1,
    1 - (e.clientY / innerHeight) * 2,
  );
  ray.setFromCamera(mouse, camera);
  const hit = ray.intersectObjects(tiles)[0];
  if (!hit) return;
  const sq = hit.object.userData.square;
  if (selected && state.moves.some((m) => m.from === selected && m.to === sq)) {
    send({ type: "move", from: selected, to: sq });
    selected = null;
  } else {
    selected = state.board.find((p) => p.square === sq && p.color === color)
      ? sq
      : null;
  }
  legalMarkers();
});
document.addEventListener("pointerlockchange", () => {
  locked = document.pointerLockElement === canvas;
  if (locked) {
    touchPointer = null;
    lastTouch = null;
  }
  if (!locked) {
    fire = false;
    keys = {};
  }
});
document.addEventListener("mousemove", (e) => {
  if (locked && state?.phase === "duel") {
    yaw -= e.movementX * 0.0022;
    pitch = T.MathUtils.clamp(pitch - e.movementY * 0.0022, -1.3, 1.3);
  }
});
canvas.addEventListener("mousedown", (e) => {
  if (state?.phase === "duel") {
    if (e.button === 0) fire = true;
    if (e.button === 2) aim = true;
  }
});
window.addEventListener("mouseup", (e) => {
  if (e.button === 0) fire = false;
  if (e.button === 2) aim = false;
});
canvas.oncontextmenu = (e) => e.preventDefault();
window.onkeydown = (e) => {
  if (
    ["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(
      e.code,
    )
  )
    e.preventDefault();
  keys[e.code] = true;
  if (e.code === "KeyV" && !e.repeat) $("camera").click();
};
window.onkeyup = (e) => (keys[e.code] = false);
window.onblur = () => {
  keys = {};
  fire = false;
  aim = false;
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    keys = {};
    fire = false;
  }
});
for (const button of document.querySelectorAll("[data-key]")) {
  button.onpointerdown = (e) => {
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    keys[button.dataset.key] = true;
  };
  button.onpointerup = button.onpointercancel = () =>
    (keys[button.dataset.key] = false);
}
$("touch-fire").onpointerdown = (e) => {
  e.preventDefault();
  e.currentTarget.setPointerCapture(e.pointerId);
  fire = true;
};
$("touch-fire").onpointerup = $("touch-fire").onpointercancel = () =>
  (fire = false);
$("touch-reload").onclick = () => {
  keys.KeyR = true;
  setTimeout(() => (keys.KeyR = false), 120);
};
$("touch-jump").onclick = () => {
  keys.Space = true;
  setTimeout(() => (keys.Space = false), 120);
};
canvas.addEventListener("pointerdown", (e) => {
  if (!locked && state?.phase === "duel") {
    touchPointer = e.pointerId;
    lastTouch = [e.clientX, e.clientY];
    canvas.setPointerCapture(e.pointerId);
  }
});
canvas.addEventListener("pointermove", (e) => {
  if (e.pointerId === touchPointer && lastTouch) {
    yaw -= (e.clientX - lastTouch[0]) * 0.005;
    pitch = T.MathUtils.clamp(
      pitch - (e.clientY - lastTouch[1]) * 0.005,
      -1.3,
      1.3,
    );
    lastTouch = [e.clientX, e.clientY];
  }
});
canvas.addEventListener("pointerup", () => {
  touchPointer = null;
  lastTouch = null;
});
function frame(stamp) {
  requestAnimationFrame(frame);
  time = stamp / 1000;
  const dt = Math.min(0.05, time - last);
  last = time;
  const fight = joined && state?.phase === "duel";
  arenaRoot.visible = fight;
  boardRoot.visible = !fight;
  const side = color === "w" ? 1 : -1;
  if (fight) {
    const me = state.duel.players[color];
    for (const [pcolor, avatar] of avatars) {
      const p = state.duel.players[pcolor];
      avatar.root.position.lerp(
        new T.Vector3(p.x, p.y, p.z),
        1 - Math.exp(-22 * dt),
      );
      avatar.root.rotation.y = p.yaw;
      avatar.root.scale.y = p.input.crouch ? 0.75 : 1.1;
      avatar.root.visible = pcolor !== color || view === "third";
    }
    const eyeHeight = keys.KeyC ? 1 : 1.5;
    const target = new T.Vector3(me.x, me.y + eyeHeight, me.z);
    if (view === "third") {
      target.x += Math.sin(yaw) * 3.5;
      target.z += Math.cos(yaw) * 3.5;
      target.y += 1.8;
    }
    eye.lerp(target, 1 - Math.exp(-22 * dt));
    camera.position.copy(eye);
    camera.rotation.order = "YXZ";
    camera.rotation.set(pitch, yaw, 0);
    if (view === "third") {
      const ahead = new T.Vector3(
        -Math.sin(yaw) * Math.cos(pitch),
        Math.sin(pitch),
        -Math.cos(yaw) * Math.cos(pitch),
      );
      camera.lookAt(
        new T.Vector3(me.x, me.y + eyeHeight, me.z).addScaledVector(ahead, 25),
      );
    }
    const fov = aim ? (me.type === "b" ? 22 : 42) : 68;
    camera.fov = T.MathUtils.damp(camera.fov, fov, 12, dt);
    camera.updateProjectionMatrix();
    handCamera.fov = camera.fov;
    handCamera.updateProjectionMatrix();
    const moving = !!(keys.KeyW || keys.KeyS || keys.KeyA || keys.KeyD),
      recoil = Math.max(0, 1 - (time - lastShot) / 0.2),
      reload = me.reloadUntil > state.time;
    const rp = reload
      ? Math.sin(
          Math.min(
            1,
            (PIECES[me.type].reload - (me.reloadUntil - state.time)) /
              PIECES[me.type].reload,
          ) * Math.PI,
        )
      : 0;
    if (hand) {
      hand.position.set(
        aim ? 0 : 0.24,
        -0.22 - rp * 0.25 + (moving ? Math.sin(time * 12) * 0.012 : 0),
        -0.85 + recoil * 0.06,
      );
      hand.rotation.set(recoil * 0.13 + rp * 0.15, 0, -rp * 0.3);
    }
    const localTime = state.time + (time - (state.receivedAt || time));
    const prepare = Math.max(0, state.duel.start - localTime);
    $("countdown").hidden = prepare <= 0;
    $("countdown").textContent = prepare > 0 ? Math.ceil(prepare) : "";
    $("scope").hidden = !(aim && me.type === "b");
    $("crosshair").hidden = aim && me.type === "b";
    if (time - sendAt > 0.04) {
      sendAt = time;
      send({
        type: "input",
        forward:
          (keys.KeyW || keys.ArrowUp ? 1 : 0) -
          (keys.KeyS || keys.ArrowDown ? 1 : 0),
        strafe:
          (keys.KeyD || keys.ArrowRight ? 1 : 0) -
          (keys.KeyA || keys.ArrowLeft ? 1 : 0),
        yaw,
        pitch,
        fire,
        reload: keys.KeyR,
        jump: keys.Space,
        sprint: keys.ShiftLeft || keys.ShiftRight,
        crouch: keys.KeyC,
        aim,
      });
    }
  } else {
    const desired =
      view === "third"
        ? new T.Vector3(10 * side, 13, 14 * side)
        : new T.Vector3(0, 3.9, 9 * side);
    if (!joined) desired.set(12, 11, 15);
    const fit = Math.max(1, 1 / camera.aspect);
    desired
      .sub(new T.Vector3(0, 1.55, 0))
      .multiplyScalar(fit)
      .add(new T.Vector3(0, 1.55, 0));
    camera.position.lerp(desired, 1 - Math.exp(-5 * dt));
    camera.lookAt(!joined ? -1 : 0, 1.55, 0);
    camera.fov = T.MathUtils.damp(camera.fov, joined ? 52 : 48, 5, dt);
    camera.updateProjectionMatrix();
    $("scope").hidden = true;
    $("crosshair").hidden = true;
    $("countdown").hidden = true;
  }
  for (let i = tracers.length - 1; i >= 0; i--)
    if (time > tracers[i].until) {
      const { line } = tracers[i];
      arenaRoot.remove(line);
      line.geometry.dispose();
      line.material.dispose();
      tracers.splice(i, 1);
    }
  $("toast").style.opacity = time < toastUntil ? 1 : 0;
  $("damage").style.opacity = Math.max(0, (damageUntil - time) * 1.6);
  $("hitmarker").hidden = time > hitUntil;
  renderer.autoClear = true;
  renderer.render(scene, camera);
  if (
    fight &&
    view === "first" &&
    hand &&
    !(aim && state.duel.players[color].type === "b")
  ) {
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(handScene, handCamera);
  }
}
window.onresize = () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = handCamera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  handCamera.updateProjectionMatrix();
};
camera.position.set(12, 11, 15);
loadWeapons();
loadSkins()
  .then(() => {
    boardSignature = "";
    updateBoard(state?.board || preview);
  })
  .catch((e) => toast(e.message));
requestAnimationFrame(frame);
