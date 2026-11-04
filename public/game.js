import * as T from "three";
import { createSocial } from "./social.js";
import { combatEye, clampCamera } from "./combat.js";
import { ExecutionDirector } from "./execution.js";
import {
  DEFAULT_SHOOTING,
  normalizeShooting,
  bindShooting,
  validShootingCode,
  shootingLabel,
} from "./shooting-bindings.js";
import { buildCustomArena, disposeEnvironment } from "./arena-environments.js";
import { loadFPSHands } from "./fps-hands.js";
import { PIECES, SKINS, validSkins, blocked } from "./rules.js";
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
handScene.add(new T.HemisphereLight(0xe9f2fa, 0x292218, 2));
const handLight = new T.DirectionalLight(0xffe8c2, 3);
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
const executionDirector = new ExecutionDirector(arenaRoot);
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
const arenaCover = new T.Group();
arenaRoot.add(arenaCover);
let arenaId = null;
function buildArena(arena) {
  if (!arena || arenaId === arena.id) return;
  arenaId = arena.id;
  const skies = [0x7b938d, 0x252b35, 0x1c3e3a, 0x0c162e, 0x617079, 0x353148];
  scene.background.setHex(skies[arena.theme]);
  scene.fog.color.setHex(skies[arena.theme]);
  scene.fog.density = 0.009;
  sun.color.setHex(
    [0xfff2d7, 0xffd095, 0xd8f1df, 0xbed4ff, 0xf5d5a2, 0xe7c5e8][arena.theme],
  );
  sun.intensity = arena.theme === 3 ? 2.4 : 4;
  disposeEnvironment(arenaCover);
  if (buildCustomArena(arenaCover, arena, low)) return;
  const bx = arena.bounds.x,
    bz = arena.bounds.z;
  box(
    arenaCover,
    0,
    -0.12,
    0,
    bx * 2,
    0.24,
    bz * 2,
    new T.MeshStandardMaterial({ color: arena.floor, roughness: 0.8 }),
  );
  for (const x of [-bx - 0.4, bx + 0.4]) {
    box(arenaCover, x, 2.5, 0, 0.8, 5, bz * 2 + 1, dark.clone());
    box(arenaCover, x, 0.1, 0, 0.85, 0.15, bz * 2 + 1, brass.clone());
  }
  for (const z of [-bz - 0.4, bz + 0.4])
    box(arenaCover, 0, 2.5, z, bx * 2 + 1, 5, 0.8, dark.clone());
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
    if (arena.theme === 0 && h > 2) {
      for (const sign of [-1, 1])
        box(
          arenaCover,
          cx + sign * w * 0.32,
          h + 0.35,
          cz,
          w * 0.12,
          0.7,
          d * 0.8,
          trim.clone(),
        );
      const foliage = new T.Mesh(
        new T.SphereGeometry(0.5, 10, 8),
        new T.MeshStandardMaterial({ color: 0x587c59, roughness: 1 }),
      );
      foliage.scale.set(w * 0.65, 0.65, d * 0.65);
      foliage.position.set(cx, h + 0.3, cz);
      arenaCover.add(foliage);
    }
    if (arena.theme === 1) {
      for (const sign of [-1, 1]) {
        const pipe = new T.Mesh(
          new T.CylinderGeometry(0.1, 0.1, h, 12),
          trim.clone(),
        );
        pipe.position.set(cx + sign * w * 0.28, h / 2, cz + d / 2 + 0.09);
        arenaCover.add(pipe);
      }
      for (let z = -d * 0.35; z < d * 0.4; z += 0.6)
        box(arenaCover, cx, h + 0.1, cz + z, w, 0.08, 0.05, trim.clone());
    }
    if (arena.theme === 2) {
      for (let y = 0.35; y < h; y += 0.6) {
        for (let j = 0; j < Math.max(2, Math.floor(w / 0.22)); j++)
          box(
            arenaCover,
            cx - w * 0.4 + j * 0.2,
            y,
            cz + d / 2 + 0.035,
            0.13,
            0.4,
            0.08,
            new T.MeshStandardMaterial({
              color: [0x627d78, 0xa1846a, 0x8180a1, 0xc0b090][j % 4],
              roughness: 0.8,
            }),
          );
      }
    }
    if (arena.theme === 3) {
      for (const sign of [-1, 1]) {
        const crystal = new T.Mesh(
          new T.OctahedronGeometry(0.3),
          new T.MeshStandardMaterial({
            color: 0xa4c9df,
            emissive: 0x355b80,
            emissiveIntensity: 0.65,
            roughness: 0.25,
          }),
        );
        crystal.position.set(cx + sign * w * 0.25, h + 0.3, cz);
        arenaCover.add(crystal);
      }
    }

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
  adsBlend = 0,
  localLean = 0,
  localEyeHeight = 1.5,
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
localStorage.setItem("checkfire-skins", JSON.stringify(localSkins));
let shooting = { ...DEFAULT_SHOOTING },
  captureShooting = null,
  ignoreBindingClickUntil = 0,
  mouseHeld = new Set(),
  touchReloadUntil = 0;
try {
  shooting = normalizeShooting(
    JSON.parse(localStorage.getItem("checkfire-shooting") || "{}"),
  );
} catch {}
let mobileControls;
try {
  const saved = localStorage.getItem("checkfire-mobile");
  mobileControls =
    saved === null
      ? matchMedia("(pointer:coarse)").matches || navigator.maxTouchPoints > 0
      : saved === "1";
} catch {
  mobileControls = matchMedia("(pointer:coarse)").matches;
}
document.body.classList.toggle("mobile-controls", mobileControls);
$("mobile-mode").checked = mobileControls;
$("mobile-mode").onchange = (e) => {
  mobileControls = e.target.checked;
  document.body.classList.toggle("mobile-controls", mobileControls);
  localStorage.setItem("checkfire-mobile", mobileControls ? "1" : "0");
  clearCombatInput();
  if (state) hud();
};
function shootingUI() {
  const root = $("shooting-bindings");
  root.replaceChildren();
  for (const [action, name] of Object.entries({
    fire: "Fire",
    aim: "Aim",
    reload: "Reload",
  })) {
    const row = document.createElement("div"),
      label = document.createElement("span"),
      b = document.createElement("button");
    label.textContent = name;
    b.textContent =
      captureShooting === action
        ? "PRESS A KEY…"
        : shootingLabel(shooting[action]);
    b.onclick = () => {
      captureShooting = action;
      shootingUI();
    };
    row.append(label, b);
    root.append(row);
  }
}
function clearCombatInput() {
  keys = {};
  mouseHeld.clear();
  fire = false;
  aim = false;
}
function controlsOpen() {
  clearCombatInput();
  document.exitPointerLock?.();
  shootingUI();
  $("control-menu").showModal();
}
$("controls").onclick = controlsOpen;
$("close-controls").onclick = () => $("control-menu").close();
$("control-menu").addEventListener("close", () => {
  captureShooting = null;
  clearCombatInput();
  shootingUI();
});
$("reset-shooting").onclick = () => {
  shooting = { ...DEFAULT_SHOOTING };
  localStorage.setItem("checkfire-shooting", JSON.stringify(shooting));
  captureShooting = null;
  clearCombatInput();
  shootingUI();
};
function captureControl(code, e) {
  if (!captureShooting) return false;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (code === "Escape") {
    captureShooting = null;
    shootingUI();
    return true;
  }
  if (!validShootingCode(code)) {
    toast(
      "Choose a letter, number, or mouse button. Movement keys, C and V are reserved.",
    );
    return true;
  }
  if (code.startsWith("Mouse"))
    ignoreBindingClickUntil = performance.now() + 300;
  shooting = bindShooting(shooting, captureShooting, code);
  localStorage.setItem("checkfire-shooting", JSON.stringify(shooting));
  captureShooting = null;
  clearCombatInput();
  shootingUI();
  return true;
}
window.addEventListener(
  "click",
  (e) => {
    if (performance.now() < ignoreBindingClickUntil) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },
  true,
);
$("control-menu").addEventListener("contextmenu", (e) => e.preventDefault());
window.addEventListener("keydown", (e) => captureControl(e.code, e), true);
window.addEventListener(
  "mousedown",
  (e) => captureControl("Mouse" + e.button, e),
  true,
);
const shootingHeld = (action) => {
  const c = shooting[action];
  return c.startsWith("Mouse") ? mouseHeld.has(c) : !!keys[c];
};
function skinMenu() {
  const grid = $("skin-grid");
  grid.replaceChildren();
  for (const [type, data] of Object.entries(PIECES)) {
    const row = document.createElement("label");
    row.textContent = data.name;
    const select = document.createElement("select");
    select.dataset.piece = type;
    for (const skin of SKINS.filter(
      (s) => (!s.kingOnly || type === "k") && (!s.piece || s.piece === type),
    )) {
      const option = document.createElement("option");
      option.value = skin.id;
      option.textContent = skin.name;
      select.append(option);
    }
    select.value = localSkins[type];
    const detail = document.createElement("small");
    detail.textContent =
      SKINS.find((s) => s.id === select.value)?.detail || "Cosmetic appearance";
    select.onchange = () => {
      localSkins[type] = select.value;
      detail.textContent =
        SKINS.find((s) => s.id === select.value)?.detail ||
        "Cosmetic appearance";
      localStorage.setItem("checkfire-skins", JSON.stringify(localSkins));
      send({ type: "skins", skins: localSkins });
      boardSignature = "";
      updateBoard(state?.board || preview);
    };
    row.append(select, detail);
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
const boardOrbit = {
  yaw: 0.62,
  pitch: 0.67,
  distance: 21,
  focus: new T.Vector3(0, 1.55, 0),
};
let boardDrag = null,
  boardDraggedUntil = 0;
const boardPointers = new Map();
let boardPinch = 0;
function resetBoardCamera() {
  boardOrbit.yaw = 0.62 + (color === "b" ? Math.PI : 0);
  boardOrbit.pitch = 0.67;
  boardOrbit.distance = 21;
  boardOrbit.focus.set(0, 1.55, 0);
}
const retiredPieces = [];
function disposeBoardPiece(m) {
  m.traverse((o) => {
    o.geometry?.dispose();
    if (o.isMesh && o.userData.ownedMaterial) o.material.dispose();
  });
  boardRoot.remove(m);
}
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
  const old = new Map(chessMeshes),
    next = new Map(),
    pending = [];
  const descriptor = (p) =>
    p.type +
    p.color +
    (state?.skins?.[p.color]?.[p.type] || localSkins[p.type]);
  for (const p of pieces) {
    const m = old.get(p.square);
    if (m && m.userData.descriptor === descriptor(p)) {
      next.set(p.square, m);
      old.delete(p.square);
    } else pending.push(p);
  }
  for (const p of pending) {
    const skin = state?.skins?.[p.color]?.[p.type] || localSkins[p.type],
      desc = descriptor(p);
    let entry = [...old].find(([sq, m]) => m.userData.descriptor === desc);
    let m = entry?.[1];
    if (m) old.delete(entry[0]);
    else {
      m = piece(p.type, p.color, skin);
      m.userData.descriptor = desc;
      m.rotation.y = p.color === "b" ? Math.PI : 0;
      m.scale.setScalar(0.9);
      boardRoot.add(m);
      const pos = squarePosition(p.square);
      m.position.set(pos.x, 1.6, pos.z);
    }
    const pos = squarePosition(p.square),
      target = new T.Vector3(pos.x, 1.6, pos.z);
    if (entry)
      m.userData.motion = {
        from: m.position.clone(),
        to: target,
        start: performance.now() / 1000,
        duration: p.type === "n" ? 0.65 : 0.52,
        lift: p.type === "n" ? 0.8 : 0.16,
      };
    next.set(p.square, m);
  }
  for (const m of old.values())
    retiredPieces.push({
      root: m,
      start: performance.now() / 1000,
      scale: m.scale.x,
    });
  chessMeshes.clear();
  for (const [sq, m] of next) chessMeshes.set(sq, m);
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
const social = createSocial({
  send,
  onOpen: () => {
    clearCombatInput();
    document.exitPointerLock?.();
  },
});
function connect() {
  if (ws && ws.readyState < 2) return;
  $("play").disabled = true;
  ws = new WebSocket(
    (location.protocol === "https:" ? "wss://" : "ws://") + location.host,
  );
  let recoveredRoom = false;
  ws.onopen = () =>
    send({
      type: "join",
      room: new URLSearchParams(location.search).get("room") || "",
    });
  ws.onmessage = (e) => {
    const data = JSON.parse(e.data);
    if (data.type === "error") {
      if (data.code === "room_missing" && !recoveredRoom) {
        recoveredRoom = true;
        history.replaceState(null, "", "/");
        send({ type: "join", fresh: true });
        toast("That room ended. Starting a new match with a bot.");
        return;
      }
      toast(data.message);
      $("play").disabled = false;
      return;
    }
    if (data.type === "joined") {
      color = data.color;
      resetBoardCamera();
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
      social.update(state);
      hud();
    }
  };
  ws.onclose = () => {
    social.disconnected();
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
  if (state?.phase === "cinematic") return;
  if (state?.phase !== "duel") {
    boardOrbit.pitch = view === "first" ? 0.3 : 0.67;
    boardOrbit.distance = view === "first" ? 11 : 21;
  }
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
  const fight = state.phase === "duel" || state.phase === "cinematic";
  document.body.classList.toggle("fighting", fight);
  for (const id of ["combat", "crosshair", "duel-banner"])
    $(id).hidden = !fight;
  $("reset-camera").hidden = fight;
  $("touch").hidden = !fight || !mobileControls || state.phase === "cinematic";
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
    `WHITE / ${state.names?.w || state.people.w}     BLACK / ${state.names?.b || state.people.b}`;
  $("history").replaceChildren(
    ...state.log.map((line) => {
      const d = document.createElement("div");
      d.textContent = line;
      return d;
    }),
  );
  $("rematch").disabled = !state.canRematch;
  $("help").textContent = fight
    ? `WASD MOVE · SHIFT SPRINT · SPACE JUMP · C CROUCH · ${shootingLabel(shooting.fire)} FIRE · ${shootingLabel(shooting.reload)} RELOAD · ${shootingLabel(shooting.aim)} TOGGLE AIM · SHIFT+C SLIDE · Q/E PEEK · V CAMERA`
    : "DRAG ORBIT · SCROLL / PINCH ZOOM · RIGHT DRAG PAN · CLICK PIECE → SQUARE";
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
      (state.duel.attacker === color ? "WIN TO CAPTURE" : "WIN TO HOLD") +
      " · VS " +
      (state.names?.[color === "w" ? "b" : "w"] || "OPPONENT");
    $("piece-name").textContent =
      (state.names?.[color] || (color === "w" ? "WHITE" : "BLACK")) +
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
      aim = false;
      adsBlend = 0;
      localLean = 0;
      localEyeHeight = 1.5;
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
        const gunHeight = p.type === "p" ? 0.65 : p.type === "n" ? 0.9 : 1;
        gun.position.set(0.3, gunHeight, -0.4);
        gun.userData.restPosition = gun.position.clone();
        const mountMat = new T.MeshStandardMaterial({
          color: p.color === "w" ? 0xbda36d : 0x58718b,
          roughness: 0.3,
          metalness: 0.7,
        });
        for (const [a, b] of [
          [
            [0.13, gunHeight - 0.2, 0],
            [0.38, gunHeight - 0.25, -0.12],
          ],
          [
            [0.38, gunHeight - 0.25, -0.12],
            [0.3, gunHeight - 0.16, -0.35],
          ],
        ]) {
          const av = new T.Vector3(...a),
            bv = new T.Vector3(...b),
            delta = bv.clone().sub(av),
            mount = new T.Mesh(
              new T.CylinderGeometry(0.035, 0.035, delta.length(), 10),
              mountMat,
            );
          mount.position.copy(av).add(bv).multiplyScalar(0.5);
          mount.quaternion.setFromUnitVectors(
            new T.Vector3(0, 1, 0),
            delta.normalize(),
          );
          root.add(mount);
        }

        gun.userData.executionGun = true;
        root.add(gun);
        arenaRoot.add(root);
        avatars.set(p.color, { root });
      }
      eye.set(me.x, me.y + 1.5, me.z);
      if (hand) {
        hand.userData.dispose?.();
        handScene.remove(hand);
      }
      hand = viewmodel(me.type, color);
      hand.scale.setScalar(hand.userData.originalFPS ? 1 : 0.85);
      handScene.add(hand);
      handType = me.type;
      toast("Click the arena to lock your mouse.");
    }
  } else if (wasDuel) {
    scene.background.setHex(0x111c24);
    scene.fog.color.setHex(0x111c24);
    scene.fog.density = 0.018;
    sun.color.setHex(0xffe0a6);
    sun.intensity = 4;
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
  if (e.type === "opponent-left" && e.color !== color)
    toast("Opponent left. A bot has taken over.");
  if (e.type === "player-joined" && e.color !== color)
    toast("An opponent joined the match.");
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
    if (e.impact) {
      const spark = new T.Mesh(
        new T.IcosahedronGeometry(0.035, 0),
        new T.MeshBasicMaterial({ color: 0xffcd84 }),
      );
      spark.position.set(e.end.x, e.end.y, e.end.z);
      arenaRoot.add(spark);
      tracers.push({ line: spark, until: time + 0.2 });
    }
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
  if (performance.now() < boardDraggedUntil) return;
  if (!joined) return;
  if (["duel", "cinematic"].includes(state?.phase)) {
    if (state.phase === "cinematic") return;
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
canvas.addEventListener("pointerdown", (e) => {
  if (["duel", "cinematic"].includes(state?.phase)) return;
  boardPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  boardDrag = {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    button: e.button,
    total: 0,
  };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove", (e) => {
  if (
    ["duel", "cinematic"].includes(state?.phase) ||
    !boardPointers.has(e.pointerId)
  )
    return;
  const prev = boardPointers.get(e.pointerId),
    dx = e.clientX - prev.x,
    dy = e.clientY - prev.y;
  boardPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (boardDrag) boardDrag.total += Math.abs(dx) + Math.abs(dy);
  if (boardDrag?.total > 6) boardDraggedUntil = performance.now() + 350;
  if (boardPointers.size === 2) {
    const [a, b] = [...boardPointers.values()],
      length = Math.hypot(a.x - b.x, a.y - b.y);
    if (boardPinch)
      boardOrbit.distance = T.MathUtils.clamp(
        (boardOrbit.distance * boardPinch) / Math.max(1, length),
        8,
        35,
      );
    boardPinch = length;
    boardDraggedUntil = performance.now() + 350;
    return;
  }
  if (boardDrag?.button === 2 || e.shiftKey) {
    boardOrbit.focus.x = T.MathUtils.clamp(
      boardOrbit.focus.x - dx * 0.015,
      -6,
      6,
    );
    boardOrbit.focus.z = T.MathUtils.clamp(
      boardOrbit.focus.z - dy * 0.015,
      -6,
      6,
    );
  } else {
    boardOrbit.yaw -= dx * 0.006;
    boardOrbit.pitch = T.MathUtils.clamp(
      boardOrbit.pitch + dy * 0.005,
      0.22,
      1.4,
    );
  }
});
function endBoardDrag(e) {
  boardPointers.delete(e.pointerId);
  boardPinch = 0;
  if (boardDrag?.id === e.pointerId) boardDrag = null;
}
canvas.addEventListener("pointerup", endBoardDrag);
canvas.addEventListener("pointercancel", endBoardDrag);
canvas.addEventListener(
  "wheel",
  (e) => {
    if (["duel", "cinematic"].includes(state?.phase)) return;
    e.preventDefault();
    boardOrbit.distance = T.MathUtils.clamp(
      boardOrbit.distance + e.deltaY * 0.018,
      8,
      35,
    );
  },
  { passive: false },
);
$("reset-camera").onclick = resetBoardCamera;
document.addEventListener("pointerlockchange", () => {
  locked = document.pointerLockElement === canvas;
  if (locked) {
    touchPointer = null;
    lastTouch = null;
  }
  if (!locked) {
    mouseHeld.clear();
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
  if (
    state?.phase === "duel" &&
    !$("control-menu").open &&
    !$("skin-menu").open &&
    !social.blocked
  ) {
    e.preventDefault();
    mouseHeld.add("Mouse" + e.button);
    if ("Mouse" + e.button === shooting.aim) aim = !aim;
  }
});
window.addEventListener("mouseup", (e) => mouseHeld.delete("Mouse" + e.button));
canvas.oncontextmenu = (e) => e.preventDefault();
window.onkeydown = (e) => {
  if (
    $("control-menu").open ||
    $("skin-menu").open ||
    social.blocked ||
    e.target instanceof HTMLSelectElement ||
    e.target instanceof HTMLInputElement
  )
    return;
  if (
    ["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(
      e.code,
    )
  )
    e.preventDefault();
  if (e.code === shooting.aim && !e.repeat && state?.phase === "duel")
    aim = !aim;
  if (e.code === "Enter" && joined && state?.phase !== "cinematic") {
    e.preventDefault();
    social.openChat();
    return;
  }
  keys[e.code] = true;
  if (e.code === "KeyV" && !e.repeat) $("camera").click();
};
window.onkeyup = (e) => (keys[e.code] = false);
window.onblur = () => {
  mouseHeld.clear();
  keys = {};
  fire = false;
  aim = false;
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    mouseHeld.clear();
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
$("touch-aim").onclick = () => {
  if (state?.phase === "duel") aim = !aim;
};
$("touch-reload").onclick = () => {
  touchReloadUntil = performance.now() + 150;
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
  for (const m of chessMeshes.values()) {
    const motion = m.userData.motion;
    if (!motion) continue;
    const t = T.MathUtils.clamp((time - motion.start) / motion.duration, 0, 1),
      u = t * t * (3 - 2 * t);
    m.position.lerpVectors(motion.from, motion.to, u);
    m.position.y += Math.sin(t * Math.PI) * motion.lift;
    if (t === 1) delete m.userData.motion;
  }
  for (let i = retiredPieces.length - 1; i >= 0; i--) {
    const r = retiredPieces[i],
      t = (time - r.start) / 0.3;
    r.root.scale.setScalar(r.scale * Math.max(0, 1 - t));
    if (t >= 1) {
      disposeBoardPiece(r.root);
      retiredPieces.splice(i, 1);
    }
  }
  const cinematic = joined && state?.phase === "cinematic";
  const fight = joined && (state?.phase === "duel" || cinematic);
  document.body.classList.toggle("cinematic", !!cinematic);
  arenaRoot.visible = fight;
  hall.visible = !fight;
  boardRoot.visible = !fight;
  const side = color === "w" ? 1 : -1;
  if (fight) {
    const inputBlocked =
      $("control-menu").open || $("skin-menu").open || social.blocked;
    if (cinematic) clearCombatInput();
    if (inputBlocked || cinematic || keys.ShiftLeft || keys.ShiftRight)
      aim = false;
    const fireHeld = !inputBlocked && (fire || shootingHeld("fire"));
    const me = state.duel.players[color];
    const simTime =
      state.time + Math.min(0.15, Math.max(0, time - state.receivedAt));
    const sliding = simTime < me.slideUntil;
    if (sliding || me.reloadUntil > simTime) aim = false;
    adsBlend = T.MathUtils.damp(adsBlend, aim ? 1 : 0, 12, dt);
    for (const [pcolor, avatar] of avatars) {
      const p = state.duel.players[pcolor];
      const visibleEye = combatEye(p, state.duel.arena);
      avatar.root.position.lerp(
        new T.Vector3(
          p.x + (visibleEye.x - p.x) * 0.5,
          p.y,
          p.z + (visibleEye.z - p.z) * 0.5,
        ),
        1 - Math.exp(-22 * dt),
      );
      avatar.root.rotation.y = p.yaw;
      avatar.root.scale.y = ((p.eyeHeight ?? 1.5) / 1.5) * 1.1;
      avatar.root.rotation.z = -(p.lean || 0) * 0.2;
      avatar.root.visible = pcolor !== color || view === "third";
    }
    localEyeHeight = T.MathUtils.damp(
      localEyeHeight,
      sliding ? 0.78 : keys.KeyC ? 1 : 1.5,
      16,
      dt,
    );
    localLean = T.MathUtils.damp(
      localLean,
      sliding || keys.ShiftLeft || keys.ShiftRight
        ? 0
        : (keys.KeyE ? 1 : 0) - (keys.KeyQ ? 1 : 0),
      12,
      dt,
    );
    const elapsed = Math.min(0.09, Math.max(0, time - state.receivedAt)),
      pred = { ...me, yaw, eyeHeight: localEyeHeight, lean: localLean };
    const px = me.x + (me.vx || 0) * elapsed,
      pz = me.z + (me.vz || 0) * elapsed;
    if (
      !blocked(px, pz, 0.4, state.duel.arena.cover, state.duel.arena.bounds)
    ) {
      pred.x = px;
      pred.z = pz;
    }
    const pose = combatEye(pred, state.duel.arena),
      target = new T.Vector3(pose.x, pose.y, pose.z);
    if (view === "third") {
      const wanted = target
          .clone()
          .add(new T.Vector3(Math.sin(yaw) * 3.5, 1.8, Math.cos(yaw) * 3.5)),
        safe = clampCamera(wanted, target, state.duel.arena);
      target.set(safe.x, safe.y, safe.z);
    }
    eye.lerp(target, 1 - Math.exp(-22 * dt));
    camera.position.copy(eye);
    camera.rotation.order = "YXZ";
    camera.rotation.set(pitch, yaw, -localLean * 0.12);
    if (view === "third")
      camera.lookAt(
        new T.Vector3(pose.x, pose.y, pose.z).addScaledVector(
          new T.Vector3(
            -Math.sin(yaw) * Math.cos(pitch),
            Math.sin(pitch),
            -Math.cos(yaw) * Math.cos(pitch),
          ),
          25,
        ),
      );
    const fov = T.MathUtils.lerp(68, me.type === "b" ? 22 : 42, adsBlend);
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
    if (hand?.userData.originalFPS) {
      const progress =
        me.reloadUntil > simTime
          ? 1 - (me.reloadUntil - simTime) / PIECES[me.type].reload
          : -1;
      hand.userData.update(
        dt,
        time,
        handCamera,
        adsBlend,
        progress,
        lastShot,
        localLean,
      );
    } else if (hand) {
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
    if (!cinematic && time - sendAt > 0.04) {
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
        fire: fireHeld,
        reload:
          !inputBlocked &&
          (shootingHeld("reload") || performance.now() < touchReloadUntil),
        jump: keys.Space,
        sprint: keys.ShiftLeft || keys.ShiftRight,
        crouch: keys.KeyC,
        aim,
        lean: (keys.KeyE ? 1 : 0) - (keys.KeyQ ? 1 : 0),
      });
    }
    $("touch-aim").setAttribute("aria-pressed", String(aim));
    $("touch-aim").textContent = aim ? "AIM ON" : "AIM";
    $("stamina").value = me.stamina ?? 100;
    $("movement-state").textContent = sliding
      ? "SLIDING"
      : me.sprinting
        ? "SPRINTING"
        : Math.abs(localLean) > 0.3
          ? "PEEKING"
          : "";
    if (cinematic) {
      const shot = executionDirector.update(
        state.duel,
        avatars,
        camera,
        simTime,
      );
      $("execution-title").textContent = shot.title;
      $("execution-caption").textContent =
        (state.names?.[state.duel.execution.winner] || "WINNER") +
        " · " +
        shot.caption;
      for (const id of [
        "combat",
        "crosshair",
        "scope",
        "countdown",
        "duel-banner",
        "touch",
      ])
        $(id).hidden = true;
    } else if (executionDirector.current) executionDirector.clear();
  } else {
    if (executionDirector.current) executionDirector.clear();
    const fit = Math.max(1, 1 / camera.aspect),
      distance = boardOrbit.distance * fit;
    const desired = boardOrbit.focus
      .clone()
      .add(
        new T.Vector3(
          Math.sin(boardOrbit.yaw) * Math.cos(boardOrbit.pitch) * distance,
          Math.sin(boardOrbit.pitch) * distance,
          Math.cos(boardOrbit.yaw) * Math.cos(boardOrbit.pitch) * distance,
        ),
      );
    if (!joined) desired.set(12, 11, 15);
    camera.position.lerp(desired, 1 - Math.exp(-10 * dt));
    camera.lookAt(joined ? boardOrbit.focus : new T.Vector3(-1, 1.55, 0));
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
  if (cinematic && executionDirector.drawHands) {
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(executionDirector.handScene, executionDirector.handCamera);
  }
  if (
    fight &&
    !cinematic &&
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
loadFPSHands()
  .then(() => {
    if (hand && state?.phase === "duel") {
      hand.userData.dispose?.();
      handScene.remove(hand);
      hand = viewmodel(state.duel.players[color].type, color);
      handScene.add(hand);
    }
  })
  .catch((e) => toast(e.message));
loadSkins()
  .then(() => {
    boardSignature = "";
    for (const m of chessMeshes.values()) m.userData.descriptor = "";
    updateBoard(state?.board || preview);
  })
  .catch((e) => toast(e.message));
requestAnimationFrame(frame);
