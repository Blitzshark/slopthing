import * as THREE from "/vendor/three.js";
import { createWorld } from "./world.js";
import { move, GAMES } from "./shared.js";
import { voiceChat } from "./voice.js";
import { setupUI } from "./ui.js";
const $ = (s) => document.querySelector(s),
  canvas = $("#world");
let world;
try {
  world = createWorld(canvas);
} catch {
  $("#status").textContent = "WebGL is required to play.";
  throw Error("WebGL unavailable");
}
const { scene, camera, renderer } = world,
  keys = new Set(),
  peers = new Map();
let socket,
  selfId = null,
  yaw = 0,
  pitch = 0,
  entered = false,
  connected = false,
  retryTimer,
  toastTimer,
  timeOffset = 0,
  latency = 0,
  lastState = 0,
  round = null,
  wasMember = false;
let serverPosition = null,
  local = { x: 0, z: 13 },
  correction = { x: 0, z: 0 };
function notify(text) {
  $("#toast").textContent = text;
  $("#toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("#toast").hidden = true), 6000);
}
function send(m) {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(m));
}
function currentInput() {
  return {
    forward: keys.has("KeyW") || keys.has("ArrowUp"),
    backward: keys.has("KeyS") || keys.has("ArrowDown"),
    left: keys.has("KeyA") || keys.has("ArrowLeft"),
    right: keys.has("KeyD") || keys.has("ArrowRight"),
  };
}
function input() {
  send({ type: "input", yaw, ...currentInput() });
}
function release() {
  keys.clear();
  input();
}
function pause() {
  release();
  document.exitPointerLock?.();
}
async function resume() {
  if (!connected) return;
  try {
    await canvas.requestPointerLock();
    entered = true;
    $("#menu").hidden = true;
    $("#resume").hidden = true;
  } catch {
    notify("Click the game to resume mouse control.");
  }
}
const voice = voiceChat({
  send,
  sendAudio: (data) => {
    if (socket?.readyState === WebSocket.OPEN && socket.bufferedAmount < 8192)
      socket.send(data);
  },
  notify,
  onStatus: (text) => {
    $("#voice-status").textContent = text;
    $("#voice").textContent = text ? "Mic on" : "Mic off";
  },
});
const ui = setupUI({
  send,
  pause,
  resume,
  notify,
  onAppearance: (look) => {},
  onAuth: () => {
    socket?.close(1000, "Account updated");
  },
  onVoice: async () => {
    pause();
    await voice.toggle();
  },
});
function disposePeer(peer) {
  scene.remove(peer.mesh);
  world.disposeHuman(peer.mesh);
}
function connect() {
  socket = new WebSocket(
    `${location.protocol === "https:" ? "wss:" : "ws:"}//${location.host}/multiplayer`,
  );
  socket.binaryType = "arraybuffer";
  socket.addEventListener("message", (event) => {
    if (event.data instanceof ArrayBuffer) {
      voice.receive(event.data);
      return;
    }
    const m = JSON.parse(event.data);
    if (m.type === "welcome") {
      selfId = m.id;
      connected = true;
      lastState = performance.now();
      serverPosition = null;
      timeOffset = m.time - Date.now();
      $("#join").disabled = false;
      $("#join").textContent = entered ? "Resume" : "Play";
      $("#status").textContent = "";
      ui.ready.then(() => {
        if (!ui.account()) send({ type: "appearance", appearance: ui.look() });
      });
      voice.reconnect();
    } else if (m.type === "state") {
      lastState = performance.now();
      round = m.game;
      const ids = new Set(m.players.map((p) => p.id));
      for (const [id, peer] of peers)
        if (!ids.has(id)) {
          disposePeer(peer);
          peers.delete(id);
        }
      $("#population").textContent = `${m.players.length} online`;
      for (const p of m.players) {
        if (p.id === selfId) {
          if (!serverPosition || Math.hypot(p.x - local.x, p.z - local.z) > 5) {
            local.x = p.x;
            local.z = p.z;
            correction = { x: 0, z: 0 };
          }
          serverPosition = { x: p.x, z: p.z };
          // Predict the server position forward by half the measured round trip.
          const projected = { ...serverPosition };
          move(projected, currentInput(), yaw, Math.min(latency / 2000, 0.08));
          correction = { x: projected.x - local.x, z: projected.z - local.z };
          continue;
        }
        const lookKey = JSON.stringify(p.appearance) + p.username;
        let peer = peers.get(p.id);
        if (!peer || peer.lookKey !== lookKey) {
          if (peer) disposePeer(peer);
          const mesh = world.human(p.appearance, p.username);
          mesh.position.set(p.x, 0, p.z);
          scene.add(mesh);
          peer = {
            mesh,
            target: new THREE.Vector3(p.x, 0, p.z),
            yaw: p.yaw,
            lookKey,
            moving: false,
          };
          peers.set(p.id, peer);
        }
        peer.moving =
          Math.hypot(p.x - peer.target.x, p.z - peer.target.z) > 0.015;
        peer.target.set(p.x, 0, p.z);
        peer.yaw = p.yaw;
      }
      voice.sync(m.players);
      const member = round?.players.some((p) => p.id === selfId);
      if (member && !wasMember) {
        ui.gameJoined();
        notify("Joined round. Click the game to resume.");
      }
      wasMember = member;
    } else if (m.type === "pong") {
      latency = performance.now() - m.sent;
      timeOffset = m.time + latency / 2 - Date.now();
      $("#latency").textContent = `${Math.round(latency)} ms`;
    } else if (m.type === "chat") ui.chat(m);
    else if (m.type === "voice-left") voice.remove(m.id);
    else if (m.type === "notice") notify(m.text);
    else if (m.type === "game") round = m.game;
  });
  socket.addEventListener("close", () => {
    connected = false;
    release();
    selfId = null;
    $("#join").disabled = true;
    $("#join").textContent = "Reconnecting…";
    $("#status").textContent = "Connection lost. Reconnecting…";
    voice.reconnect();
    pause();
    for (const peer of peers.values()) disposePeer(peer);
    peers.clear();
    clearTimeout(retryTimer);
    retryTimer = setTimeout(connect, 1000);
  });
  socket.addEventListener("error", () => {
    if (!entered) $("#status").textContent = "Unable to connect. Retrying…";
  });
}
$("#join").onclick = resume;
canvas.addEventListener("click", () => {
  if (
    entered &&
    !document.querySelector("dialog[open]") &&
    $("#chat-panel").hidden &&
    $("#menu").hidden
  )
    resume();
});
document.addEventListener("pointerlockchange", () => {
  const locked = document.pointerLockElement === canvas;
  document.body.classList.toggle("locked", locked);
  release();
  if (locked) {
    $("#menu").hidden = true;
    $("#resume").hidden = true;
    $("#chat-panel").hidden = true;
  } else if (
    entered &&
    $("#menu").hidden &&
    !document.querySelector("dialog[open]")
  )
    $("#resume").hidden = false;
});
document.addEventListener("mousemove", (e) => {
  if (document.pointerLockElement !== canvas) return;
  yaw -= e.movementX * 0.002;
  pitch = THREE.MathUtils.clamp(pitch - e.movementY * 0.002, -1.48, 1.48);
});
document.addEventListener("keydown", (e) => {
  if (
    e.target.matches("input,select,textarea") ||
    document.querySelector("dialog[open]")
  )
    return;
  if (e.code === "Escape") {
    pause();
    $("#menu").hidden = false;
    $("#resume").hidden = true;
    return;
  }
  if (e.code === "KeyT") {
    e.preventDefault();
    pause();
    $("#chat-panel").hidden = false;
    $("#chat-input").focus();
    return;
  }
  if (e.code === "KeyM") {
    e.preventDefault();
    ui.open("customize");
    return;
  }
  if (e.code === "KeyG") {
    e.preventDefault();
    ui.open("games");
    return;
  }
  if (e.code === "KeyV") {
    e.preventDefault();
    $("#voice").click();
    return;
  }
  if (e.code === "Space" && document.pointerLockElement === canvas) {
    e.preventDefault();
    if (!e.repeat) send({ type: "game-action" });
    return;
  }
  if (
    document.pointerLockElement === canvas &&
    [
      "KeyW",
      "KeyA",
      "KeyS",
      "KeyD",
      "ArrowUp",
      "ArrowDown",
      "ArrowLeft",
      "ArrowRight",
    ].includes(e.code)
  ) {
    e.preventDefault();
    keys.add(e.code);
    input();
  }
});
document.addEventListener("keyup", (e) => {
  keys.delete(e.code);
  input();
});
window.addEventListener("blur", release);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) release();
  else if (entered && $("#menu").hidden) $("#resume").hidden = false;
});
setInterval(input, 1000 / 30);
setInterval(() => send({ type: "ping", sent: performance.now() }), 2000);
let previous = performance.now(),
  uiPrevious = 0;
function frame(now) {
  const dt = Math.min((now - previous) / 1000, 0.05);
  previous = now;
  if (connected && performance.now() - lastState < 1000) {
    const active = document.pointerLockElement === canvas;
    move(local, active ? currentInput() : {}, yaw, dt);
    const alpha = 1 - Math.exp(-12 * dt);
    local.x += correction.x * alpha;
    local.z += correction.z * alpha;
    correction.x *= 1 - alpha;
    correction.z *= 1 - alpha;
  }
  camera.position.set(local.x, 1.72, local.z);
  camera.rotation.set(pitch, yaw, 0);
  const time = (Date.now() + timeOffset) / 1000;
  world.update(time);
  for (const peer of peers.values()) {
    peer.mesh.position.lerp(peer.target, 1 - Math.exp(-25 * dt));
    peer.mesh.rotation.y = peer.yaw;
    peer.mesh.userData.animate(time, peer.moving);
    if (peer.mesh.userData.label)
      peer.mesh.userData.label.quaternion
        .copy(peer.mesh.quaternion)
        .invert()
        .multiply(camera.quaternion);
  }
  const game = GAMES.find((g) => g.id === round?.id);
  world.gameVisual(round, game, selfId, Date.now() + timeOffset);
  if (now - uiPrevious > 100) {
    ui.updateRound(round, selfId, Date.now() + timeOffset);
    uiPrevious = now;
  }
  ui.renderPreview(time);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
connect();
