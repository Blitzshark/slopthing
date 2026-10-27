import { createChatBubbles } from "./chat-bubbles.js";
import { equipment } from "./equipment-view.js";
import { bindToolbar } from "./controls.js";
import { setupExpansion } from "./expansion.js";
import { setupExtras } from "./extras.js";
import { createBossView } from "./boss-view.js";
import { createAmbientMusic } from "./music.js";
import * as THREE from "/vendor/three.js";
import { createWorld } from "./world.js";
import {
  move,
  GAMES,
  GAME_PRESENTATION,
  roundPhase,
  partyInput,
  terrainHeight,
  biomeAt,
  ARENA,
  SANDBOX,
  HOUSES,
  canStand,
  inSandbox,
  jump,
  vertical,
  BOSS_ARENA,
} from "./shared.js";
import { voiceChat } from "./voice.js";
import { setupUI } from "./ui.js";
const $ = (s) => document.querySelector(s),
  canvas = $("#world");
let world;
try {
  world = createWorld(canvas);
} catch (e) {
  $("#status").textContent = "WebGL is required to play.";
  throw e;
}
const { scene, camera, renderer, exploration } = world,
  keys = new Set(),
  peers = new Map(),
  chatBubbles = createChatBubbles($("#chat-bubbles"));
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
let mouseFree = true,
  dragLook = false,
  thirdPerson = false,
  carCamera = 0,
  selfState = null,
  selfMesh = null,
  selfLookKey = "",
  serverPosition = null,
  previousVehicle = null;
let local = { x: 0, z: 13, vx: 0, vz: 0, y: 0, vy: 0 },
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
function bossState() {
  const fight = extras?.boss();
  return fight?.players.some((p) => p.id === selfId) ? fight : null;
}
function partyState() {
  const member = round?.players.find((p) => p.id === selfId);
  return member
    ? {
        member,
        game: GAMES.find((g) => g.id === round.id),
        phase: roundPhase(round, Date.now() + timeOffset),
      }
    : null;
}
function active() {
  return (
    entered &&
    connected &&
    $("#menu").hidden &&
    !document.querySelector("dialog[open]") &&
    !document.activeElement?.matches("input,textarea,select") &&
    document.visibilityState === "visible" &&
    document.hasFocus()
  );
}
function currentInput() {
  const party = partyState(),
    fight = bossState();
  const allowed =
    active() &&
    (!party || party.phase === "play") &&
    (!fight ||
      (fight.status === "active" &&
        fight.players.find((p) => p.id === selfId)?.hp > 0 &&
        Date.now() + timeOffset >= fight.start));
  const input = {
    forward: allowed && (keys.has("KeyW") || keys.has("ArrowUp")),
    backward: allowed && (keys.has("KeyS") || keys.has("ArrowDown")),
    left: allowed && (keys.has("KeyA") || keys.has("ArrowLeft")),
    right: allowed && (keys.has("KeyD") || keys.has("ArrowRight")),
    sprint: allowed && (keys.has("ShiftLeft") || keys.has("ShiftRight")),
    brake: allowed && keys.has("Space"),
  };
  return party ? partyInput(input, party.game.type) : input;
}
function input() {
  send({
    type: "input",
    yaw: partyState() || bossState() ? 0 : yaw,
    pitch,
    ...currentInput(),
  });
}
function release() {
  keys.clear();
  input();
  dragLook = false;
}
function pause() {
  release();
  document.exitPointerLock?.();
}
async function resume() {
  if (!connected) return;
  entered = true;
  $("#menu").hidden = true;
  $("#resume").hidden = true;
  extras.play();
  if (!mouseFree && !partyState() && !bossState()) {
    try {
      await canvas.requestPointerLock();
    } catch {
      notify("Click the game to capture the mouse.");
    }
  }
}
function setMouseFree(value, capture = true) {
  mouseFree = value;
  $("#free-mouse").textContent = `Free mouse: ${value ? "on" : "off"}`;
  $("#free-mouse").setAttribute("aria-pressed", String(value));
  if (value) document.exitPointerLock?.();
  else if (entered && capture) resume();
}
$("#free-mouse").onclick = () => setMouseFree(!mouseFree);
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
  onAppearance: () => {},
  onAuth: () => socket?.close(1000, "Account updated"),
  onVoice: async () => {
    pause();
    await voice.toggle();
  },
});
const music = createAmbientMusic();
const extras = setupExtras({
  send,
  pause,
  resume,
  notify,
  getId: () => selfId,
  getSelf: () => selfState,
  getAppearance: () => ui.look(),
  getAccount: () => ui.account(),
  music,
  setMouseFree,
  isMouseFree: () => mouseFree,
});
const bossView = createBossView(scene, world.human);
const expansion = setupExpansion({
  send,
  pause,
  notify,
  getSelf: () => selfState,
});
ui.ready.then(() => extras.loadAccount());
function disposePeer(peer) {
  scene.remove(peer.mesh);
  world.disposeHuman(peer.mesh);
}
function updateSelf(p) {
  if (p.sitting && selfState?.sitting !== p.sitting) yaw = p.yaw;
  if (
    serverPosition &&
    !p.vehicle &&
    !p.ragdoll &&
    Math.hypot(p.x - serverPosition.x, p.z - serverPosition.z) > 20
  ) {
    yaw = 0;
    pitch = 0;
  }
  const key = JSON.stringify(p.appearance);
  if (key !== selfLookKey) {
    if (selfMesh) {
      scene.remove(selfMesh);
      world.disposeHuman(selfMesh);
    }
    selfMesh = world.human(p.appearance, "YOU");
    scene.add(selfMesh);
    selfLookKey = key;
  }
  if (p.vehicle !== previousVehicle) {
    if (p.vehicle) {
      yaw = 0;
      pitch = 0.03;
    } else if (previousVehicle) {
      const car = exploration.cars.get(previousVehicle);
      if (car) yaw = car.state.yaw;
    }
    previousVehicle = p.vehicle;
  }
  if (
    !serverPosition ||
    Math.hypot(p.x - local.x, p.z - local.z) > 8 ||
    p.vehicle ||
    p.ragdoll
  ) {
    local.x = p.x;
    local.z = p.z;
    local.vx = p.vx || 0;
    local.vz = p.vz || 0;
    correction = { x: 0, z: 0 };
  }
  serverPosition = { x: p.x, z: p.z };
  if (!p.vehicle && !p.ragdoll) {
    const ahead = Math.min(latency / 2000, 0.08);
    correction = {
      x: p.x + (p.vx || 0) * ahead - local.x,
      z: p.z + (p.vz || 0) * ahead - local.z,
    };
  }
  if (
    !selfState ||
    selfState.ragdoll !== p.ragdoll ||
    selfState.vehicle !== p.vehicle ||
    p.sitting ||
    Math.abs((p.y || 0) - (local.y || 0)) > 1.2
  ) {
    local.y = p.y || 0;
    local.vy = p.vy || 0;
  }
  selfState = p;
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
      extras.welcome(m);
      expansion.welcome(m);
    } else if (m.type === "state") {
      lastState = performance.now();
      round = m.game;
      extras.ingest(m, Date.now() + timeOffset);
      expansion.ingest(m);
      if (m.npcs) world.ingestNPCs(m.npcs);
      bossView.ingest(m.boss);
      if (m.physics)
        exploration.ingest(m.physics, [...m.players, ...(m.npcs || [])]);
      const ids = new Set(m.players.map((p) => p.id));
      for (const [id, peer] of peers)
        if (!ids.has(id)) {
          disposePeer(peer);
          peers.delete(id);
        }
      $("#population").textContent = `${m.players.length} online`;
      for (const p of m.players) {
        if (p.id === selfId) {
          updateSelf(p);
          continue;
        }
        const key = JSON.stringify(p.appearance) + p.username;
        let peer = peers.get(p.id);
        if (!peer || peer.lookKey !== key) {
          if (peer) disposePeer(peer);
          const mesh = world.human(p.appearance, p.username);
          mesh.position.set(p.x, p.y || 0, p.z);
          scene.add(mesh);
          peer = {
            mesh,
            target: new THREE.Vector3(),
            yaw: p.yaw,
            lookKey: key,
            moving: false,
            state: p,
          };
          peers.set(p.id, peer);
        }
        peer.moving = Math.hypot(p.vx || 0, p.vz || 0) > 0.3;
        peer.target.set(p.x, p.y || 0, p.z);
        peer.yaw = p.yaw;
        peer.state = p;
      }
      voice.sync(m.players, selfId);
      const member = round?.players.some((p) => p.id === selfId);
      if (member && !wasMember) {
        document.exitPointerLock?.();
        ui.gameJoined();
        notify("Round joined.");
      }
      wasMember = member;
    } else if (m.type === "pong") {
      latency = performance.now() - m.sent;
      timeOffset = m.time + latency / 2 - Date.now();
      $("#latency").textContent = `${Math.round(latency)} ms`;
    } else if (m.type === "chat") {
      ui.chat(m, selfId);
      chatBubbles.add(m);
    } else if (m.type === "voice-left") voice.remove(m.id);
    else if (m.type === "notice") notify(m.text);
    else if (m.type === "game") round = m.game;
    else if (m.type === "notice-private" && m.to === selfId) notify(m.text);
    else if (m.type === "round-rewards") ui.refreshAccount().catch(() => {});
    else {
      extras.message(m);
      expansion.message(m);
    }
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
    chatBubbles.clear();
    clearTimeout(retryTimer);
    retryTimer = setTimeout(connect, 1000);
  });
  socket.addEventListener("error", () => {
    if (!entered) $("#status").textContent = "Unable to connect. Retrying…";
  });
}
function spaceAction() {
  if (!active()) return;
  if (selfState?.vehicle) {
    keys.add("Space");
    input();
  } else if (bossState()) {
    keys.add("Space");
    send({ type: "boss-fire" });
  } else if (partyState()) send({ type: "game-action" });
  else {
    if (jump(local)) send({ type: "jump" });
  }
}
$("#jump-button").onclick = (e) => {
  spaceAction();
  if (e.detail > 0 && (selfState?.vehicle || bossState()))
    setTimeout(() => {
      keys.delete("Space");
      input();
    }, 300);
};
$("#interact-button").onclick = () => {
  if (active()) send({ type: bossState() ? "boss-revive" : "interact" });
};
$("#camera-button").onclick = () => {
  if (selfState?.vehicle) carCamera = (carCamera + 1) % 3;
  else thirdPerson = !thirdPerson;
};
$("#punch-button").onclick = () => {
  if (active()) send({ type: "punch" });
};
bindToolbar({
  handleSpace: spaceAction,
  handleEscape() {
    if (document.querySelector("dialog[open]")) {
      document.querySelector("dialog[open]").close();
      return;
    }
    if (bossState()) {
      send({ type: "boss-leave" });
      return;
    }
    if (partyState()) {
      send({ type: "game-leave" });
      return;
    }
    pause();
    $("#menu").hidden = !$("#menu").hidden;
  },
});
$("#join").onclick = resume;
canvas.addEventListener("pointerdown", (e) => {
  if (!entered) return;
  if (e.button === 0 && bossState() && active()) {
    send({ type: "boss-fire" });
    return;
  }
  if (
    e.button === 0 &&
    active() &&
    mouseFree &&
    !partyState() &&
    !selfState?.vehicle
  ) {
    send({ type: "punch" });
    return;
  }
  if (e.button === 2 && mouseFree) {
    e.preventDefault();
    dragLook = true;
    canvas.setPointerCapture(e.pointerId);
  } else if (
    e.button === 0 &&
    !mouseFree &&
    !document.querySelector("dialog[open]")
  )
    resume();
});
canvas.addEventListener("pointerup", () => (dragLook = false));
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
document.addEventListener("pointerlockchange", () => {
  document.body.classList.toggle(
    "locked",
    document.pointerLockElement === canvas,
  );
  release();
});
document.addEventListener("mousemove", (e) => {
  if (
    partyState() ||
    bossState() ||
    !active() ||
    (!dragLook && document.pointerLockElement !== canvas)
  )
    return;
  yaw -= e.movementX * 0.002;
  pitch = THREE.MathUtils.clamp(pitch - e.movementY * 0.002, -1.35, 1.35);
});
document.addEventListener("keydown", (e) => {
  if (
    e.target.matches("input,select,textarea") ||
    document.querySelector("dialog[open]")
  )
    return;
  if (e.code === "Escape" && bossState()) {
    send({ type: "boss-leave" });
    return;
  }
  if (e.code === "Escape" && partyState()) {
    send({ type: "game-leave" });
    return;
  }
  if (partyState() && partyState().phase !== "play") return;
  if (e.code === "Escape") {
    pause();
    $("#menu").hidden = !$("#menu").hidden;
    $("#resume").hidden = true;
    return;
  }
  const panels = {
    KeyM: "customize",
    KeyG: "games",
    KeyB: "sandbox",
    KeyN: "emotes",
  };
  if (panels[e.code]) {
    e.preventDefault();
    ui.open(panels[e.code]);
    return;
  }
  if (e.code === "KeyT") {
    e.preventDefault();
    pause();
    $("#chat-panel").hidden = false;
    $("#chat-input").focus();
    return;
  }
  if (e.code === "KeyV") {
    e.preventDefault();
    $("#voice").click();
    return;
  }
  if (!active()) return;
  if (bossState() && ["KeyE", "Space"].includes(e.code) && !e.repeat) {
    e.preventDefault();
    send({ type: e.code === "KeyE" ? "boss-revive" : "boss-fire" });
    if (e.code === "Space") keys.add("Space");
    return;
  }
  if (e.code === "KeyE" && !e.repeat) {
    e.preventDefault();
    send({ type: "interact" });
    return;
  }
  if (e.code === "KeyR" && !e.repeat) {
    e.preventDefault();
    send({ type: "ragdoll" });
    return;
  }
  if (e.code === "KeyC" && !e.repeat) {
    if (selfState?.vehicle) carCamera = (carCamera + 1) % 3;
    else thirdPerson = !thirdPerson;
    return;
  }
  if (e.code === "KeyF" && !e.repeat) {
    e.preventDefault();
    send({ type: "sandbox", action: "grab" });
    return;
  }
  if (e.code === "KeyQ" && !e.repeat) {
    e.preventDefault();
    send({ type: "sandbox", action: "throw" });
    return;
  }
  if (e.code === "Space" && !selfState?.vehicle) {
    e.preventDefault();
    if (!e.repeat) send({ type: "game-action" });
    return;
  }
  if (
    [
      "KeyW",
      "KeyA",
      "KeyS",
      "KeyD",
      "ArrowUp",
      "ArrowDown",
      "ArrowLeft",
      "ArrowRight",
      "ShiftLeft",
      "ShiftRight",
      "Space",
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
});
setInterval(input, 1000 / 30);
setInterval(() => send({ type: "ping", sent: performance.now() }), 2000);
let previous = performance.now(),
  uiPrevious = 0,
  lastWorldRender = 0,
  lastShadow = 0;
const cameraTarget = new THREE.Vector3(),
  cameraDesired = new THREE.Vector3();
function frame(now) {
  const dt = Math.min((now - previous) / 1000, 0.05);
  const party = partyState(),
    fight = bossState();
  previous = now;
  if (
    connected &&
    now - lastState < 1000 &&
    !selfState?.vehicle &&
    !selfState?.ragdoll &&
    !selfState?.sitting
  ) {
    if (
      (!party || party.phase === "play") &&
      (!fight ||
        (fight.status === "active" &&
          fight.players.find((p) => p.id === selfId)?.hp > 0 &&
          Date.now() + timeOffset >= fight.start))
    ) {
      const controls = currentInput();
      move(local, controls, party || fight ? 0 : yaw, dt);
      if (!party && !fight) vertical(local, dt);
    } else {
      local.vx = 0;
      local.vz = 0;
    }
    const a = 1 - Math.exp(-10 * dt);
    local.x += correction.x * a;
    local.z += correction.z * a;
    correction.x *= 1 - a;
    correction.z *= 1 - a;
  }
  exploration.update(dt, local.x, local.z);
  const vehicle = exploration.cars.get(selfState?.vehicle),
    doll = exploration.dolls.get(selfId),
    emote =
      selfState?.emoteUntil > Date.now() + timeOffset ? selfState.emote : null;
  let ground = Math.max(terrainHeight(local.x, local.z), local.y || 0),
    cameraYaw = yaw;
  if (vehicle) {
    local.x = vehicle.model.position.x;
    local.z = vehicle.model.position.z;
    ground = vehicle.model.position.y;
    cameraYaw = vehicle.state.yaw + yaw;
  }
  if (doll) {
    const pelvis = doll.model.children[0].position;
    local.x = pelvis.x;
    local.z = pelvis.z;
    ground = pelvis.y - 0.5;
  }
  const third = !!(party || fight || vehicle || doll || emote || thirdPerson);
  cameraTarget.set(
    local.x,
    ground + (vehicle ? 0.9 : doll ? 0.8 : 1.45),
    local.z,
  );
  if (vehicle && carCamera > 0) {
    const offset = new THREE.Vector3(
      carCamera === 1 ? -0.38 : 0,
      carCamera === 1 ? 0.72 : 0.7,
      carCamera === 1 ? -0.35 : -1.65,
    )
      .applyQuaternion(vehicle.model.quaternion)
      .add(vehicle.model.position);
    camera.position.lerp(offset, 1 - Math.exp(-35 * dt));
    camera.rotation.set(pitch, cameraYaw, 0);
  } else if (third) {
    let distance = vehicle ? 7 : doll ? 6 : 4.5;
    for (let d = 0.4; d < distance; d += 0.35)
      if (
        !canStand(
          local.x + Math.sin(cameraYaw) * d,
          local.z + Math.cos(cameraYaw) * d,
          0.05,
        )
      ) {
        distance = Math.max(0.5, d - 0.35);
        break;
      }
    cameraDesired.set(
      local.x + Math.sin(cameraYaw) * distance * Math.cos(pitch),
      cameraTarget.y + 2 - Math.sin(pitch) * distance,
      local.z + Math.cos(cameraYaw) * distance * Math.cos(pitch),
    );
    camera.position.lerp(cameraDesired, 1 - Math.exp(-16 * dt));
    camera.lookAt(cameraTarget);
  } else {
    cameraDesired.set(local.x, ground + 1.72, local.z);
    if (camera.position.distanceTo(cameraDesired) > 9)
      camera.position.copy(cameraDesired);
    else camera.position.lerp(cameraDesired, 1 - Math.exp(-28 * dt));
    camera.rotation.set(pitch, yaw, 0);
  }
  if (selfMesh) {
    selfMesh.visible = third && !doll && !vehicle;
    selfMesh.scale.setScalar(party ? 2.25 : fight ? 1.65 : 1);
    if (selfMesh.userData.partyShadow)
      selfMesh.userData.partyShadow.visible = !!party || !!fight;
    selfMesh.position.set(
      local.x,
      local.y || terrainHeight(local.x, local.z),
      local.z,
    );
    selfMesh.rotation.z =
      fight && fight.players.find((p) => p.id === selfId)?.hp <= 0
        ? Math.PI / 2
        : 0;
    selfMesh.rotation.y =
      party || fight || selfState?.sitting ? selfState?.yaw || 0 : yaw;
    equipment(
      selfMesh,
      fight?.players.find((p) => p.id === selfId),
    );
    selfMesh.userData.animate(
      (Date.now() + timeOffset) / 1000,
      Math.hypot(local.vx, local.vz) > 0.3,
      emote,
    );
  }
  const time = (Date.now() + timeOffset) / 1000;
  world.update(time);
  const bossCamera = bossView.update(
    dt,
    (Date.now() + timeOffset) / 1000,
    selfId,
    innerWidth,
    innerHeight,
  );
  document.body.classList.toggle("boss-mode", !!fight);
  renderer.shadowMap.enabled = !party && !fight;
  const viewCamera = fight
    ? bossCamera
    : party
      ? ui.partyCamera(party.game, innerWidth, innerHeight)
      : camera;
  if (selfMesh?.userData.label) {
    const top = party && GAME_PRESENTATION[party.game.type].camera === "top",
      offset = top ? 0.9 : 0;
    selfMesh.userData.label.position.set(
      -Math.sin(selfMesh.rotation.y) * offset,
      2.25,
      Math.cos(selfMesh.rotation.y) * offset,
    );
    selfMesh.userData.label.visible = !!party || !!fight;
    selfMesh.userData.label.quaternion
      .copy(selfMesh.quaternion)
      .invert()
      .multiply(viewCamera.quaternion);
  }
  const environment = world.atmosphere.update(
    Date.now() + timeOffset,
    dt,
    viewCamera,
    { party: !!party || !!fight },
  );
  for (const peer of peers.values()) {
    peer.mesh.visible = !peer.state.ragdoll && !peer.state.vehicle;
    const isParticipant =
      !!party && round.players.some((p) => p.id === peer.state.id);
    peer.mesh.scale.setScalar(
      isParticipant
        ? 2.25
        : fight?.players.some((p) => p.id === peer.state.id)
          ? 1.65
          : 1,
    );
    if (peer.mesh.userData.partyShadow)
      peer.mesh.userData.partyShadow.visible = isParticipant || !!fight;
    peer.mesh.position.lerp(peer.target, 1 - Math.exp(-18 * dt));
    peer.mesh.rotation.y = peer.yaw;
    peer.mesh.rotation.z =
      fight && fight.players.find((p) => p.id === peer.state.id)?.hp <= 0
        ? Math.PI / 2
        : 0;
    equipment(
      peer.mesh,
      fight?.players.find((p) => p.id === peer.state.id),
    );
    peer.mesh.userData.animate(time, peer.moving, peer.state.emote);
    if (peer.mesh.userData.label) {
      const offset =
        party && GAME_PRESENTATION[party.game.type].camera === "top" ? 0.9 : 0;
      peer.mesh.userData.label.position.set(
        -Math.sin(peer.yaw) * offset,
        2.25,
        Math.cos(peer.yaw) * offset,
      );
    }
    if (peer.mesh.userData.label)
      peer.mesh.userData.label.quaternion
        .copy(peer.mesh.quaternion)
        .invert()
        .multiply(viewCamera.quaternion);
  }
  const chatActors = new Map(
    [...peers].map(([id, peer]) => [
      id,
      {
        x: peer.mesh.position.x,
        y: peer.mesh.position.y,
        z: peer.mesh.position.z,
      },
    ]),
  );
  if (selfId) chatActors.set(selfId, local);
  chatBubbles.update(
    viewCamera,
    chatActors,
    local,
    selfId,
    !!selfMesh?.visible,
  );
  world.gameVisual(
    round,
    GAMES.find((g) => g.id === round?.id),
    selfId,
    Date.now() + timeOffset,
  );
  if (now - uiPrevious > 100) {
    ui.updateRound(round, selfId, Date.now() + timeOffset);
    uiPrevious = now;
    const hour = Math.floor(environment.hour),
      minute = Math.floor((environment.hour % 1) * 60);
    $("#weather-hud").textContent =
      `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")} · ${environment.weather[0].toUpperCase() + environment.weather.slice(1)}`;
    const jumpLabel = selfState?.vehicle
      ? "Brake"
      : fight
        ? "Cast"
        : party
          ? "Action"
          : "Jump";
    if ($("#jump-button").firstChild.nodeValue !== jumpLabel)
      $("#jump-button").firstChild.nodeValue = jumpLabel;
    const near = exploration.nearCar(local.x, local.z),
      context = expansion.context(selfState);
    $("#interaction-hint").hidden =
      !entered ||
      (!near && !vehicle && !doll && !selfState?.grabbed && !context);
    $("#interaction-hint").textContent = doll
      ? selfState?.grabbedBy
        ? "R — break free"
        : "R — get up"
      : selfState?.grabbed
        ? "F — release · Q — throw"
        : context || (near ? "E — enter vehicle" : "E — interact");
    $("#drive-hud").hidden = !vehicle;
    if (vehicle) {
      if (vehicle.driver) vehicle.driver.visible = carCamera !== 1;
      const speed = Math.round(Math.abs(vehicle.state.speed) * 3.6),
        health = Math.round(vehicle.state.health ?? 100),
        mode = ["Chase", "Cockpit", "Hood"][carCamera];
      $("#drive-hud").textContent = `${speed} km/h
${vehicle.state.speed < -0.5 ? "R" : speed < 1 ? "N" : Math.min(6, 1 + Math.floor(speed / 24))}  •  ${mode} [C]
Vehicle ${health}%
E exit · Space brake`;
      const crashed =
        Date.now() + timeOffset - (vehicle.state.crashAt || 0) < 600;
      $("#drive-hud").classList.toggle("crashed", crashed);
      if (crashed) {
        camera.position.x += Math.sin(now * 0.07) * 0.035;
        camera.position.y += Math.cos(now * 0.08) * 0.025;
      }
    }
    const area = fight
      ? "Boss arena"
      : Math.abs(local.x) < 90 && Math.abs(local.z) < 90
        ? "Willow village"
        : inSandbox(local.x, local.z)
          ? "Sandbox yard"
          : Math.hypot(local.x - ARENA.x, local.z - ARENA.z) < 45
            ? "Willow games"
            : biomeAt(local.x, local.z);
    $(".location").textContent = area.toUpperCase();
    $("#coordinates").textContent =
      `${Math.round(local.x)}, ${Math.round(local.z)} · HP ${selfState?.hp ?? 100}${selfState?.wanted ? " · VILLAGERS ALERTED" : ""}`;
  }
  if (fight && keys.has("Space")) send({ type: "boss-fire" });
  ui.renderPreview(time);
  if (party?.phase === "intro")
    ui.renderParty(party.game, Date.now() + timeOffset);
  const obscured =
    !$("#menu").hidden ||
    document.querySelector("dialog[open]") ||
    !$("#party-intro").hidden ||
    !$("#party-results").hidden ||
    !document.hasFocus();
  if (!obscured || now - lastWorldRender > 100) {
    if (now - lastShadow > 100) {
      renderer.shadowMap.needsUpdate = true;
      lastShadow = now;
    }
    renderer.render(scene, viewCamera);
    lastWorldRender = now;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
connect();
