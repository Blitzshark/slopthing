import { WEAPON_IDS, weaponCategory } from "./catalog.js";
import { createGunsmith } from "./gunsmith.js";
import { sanitizeLoadouts } from "./attachments.js";
import { createKeybinds } from "./keybinds.js";
import { buildRange, createDummy } from "./range.js";
import { inCombat } from "./training.js";
import * as T from "three";
import { RoomEnvironment } from "/vendor/environment.js";
import { STEP, WEAPON, WEAPONS, weaponStats, spawn, move } from "./shared.js";
import { createViewmodel, createPlayer, loadPistol } from "./viewmodel.js";
const $ = (id) => document.getElementById(id),
  canvas = $("game");
const renderer = new T.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: "high-performance",
});
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
const scene = new T.Scene();
scene.background = new T.Color(0x19232f);
scene.fog = new T.Fog(0x19232f, 45, 145);
const camera = new T.PerspectiveCamera(
  77,
  innerWidth / innerHeight,
  0.025,
  260,
);
scene.add(camera);
camera.rotation.order = "YXZ";
const pmrem = new T.PMREMGenerator(renderer),
  room = new RoomEnvironment();
const environment = pmrem.fromScene(room, 0.04);
scene.environment = environment.texture;
scene.environmentIntensity = 0.38;
room.dispose();
pmrem.dispose();
scene.add(new T.HemisphereLight(0x8aa8c5, 0x24282c, 0.65));
const sun = new T.DirectionalLight(0xadc5e4, 0.65);
sun.position.set(-30, 55, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, {
  left: -36,
  right: 36,
  top: 36,
  bottom: -36,
  far: 120,
});
sun.shadow.bias = -0.0002;
sun.shadow.normalBias = 0.025;
scene.add(sun);
scene.add(sun.target);
const textureCanvas = document.createElement("canvas");
textureCanvas.width = textureCanvas.height = 512;
const ctx = textureCanvas.getContext("2d");
ctx.fillStyle = "#989c9a";
ctx.fillRect(0, 0, 512, 512);
let seed = 23;
for (let i = 0; i < 30000; i++) {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  const x = seed % 512;
  seed = (seed * 1664525 + 1013904223) >>> 0;
  const y = seed % 512;
  ctx.fillStyle = i % 2 ? "#ffffff09" : "#00000009";
  ctx.fillRect(x, y, 1, 1);
}
ctx.strokeStyle = "#737b792e";
ctx.lineWidth = 1;
ctx.strokeRect(0.5, 0.5, 511, 511);
const floorMap = new T.CanvasTexture(textureCanvas);
floorMap.wrapS = floorMap.wrapT = T.RepeatWrapping;
floorMap.repeat.set(80, 80);
floorMap.anisotropy = renderer.capabilities.getMaxAnisotropy();
floorMap.colorSpace = T.SRGBColorSpace;
const baseplate = new T.Mesh(
  new T.BoxGeometry(160, 0.6, 160),
  new T.MeshStandardMaterial({
    map: floorMap,
    color: 0x6e7a83,
    roughness: 0.92,
  }),
);
baseplate.position.y = -0.3;
baseplate.receiveShadow = true;
scene.add(baseplate);
buildRange(scene);
camera.position.set(0, 1.62, 12);
renderer.render(scene, camera);
try {
  await loadPistol();
} catch (error) {
  $("connection").textContent = "MODEL UNAVAILABLE · RELOAD PAGE";
  throw error;
}
const vm = createViewmodel(camera);
const player = { ...spawn(), health: 100, ammo: WEAPON.magazine, reload: 0 },
  keys = new Set(),
  pending = [],
  remotes = new Map(),
  tracers = new Map(),
  particles = [];
let ws,
  id = null,
  seq = 0,
  yaw = 0,
  pitch = 0,
  accumulator = 0,
  last = performance.now() / 1000,
  now = last;
let locked = false,
  aiming = false,
  fireHeld = false,
  fireLatch = false,
  jumpLatch = false,
  connected = false;
let lastFire = -10,
  reloadEnd = 0,
  hitUntil = 0,
  damageAmount = 0,
  correction = new T.Vector3(),
  eye = 1.62,
  ads = 0,
  respawnAt = 0;
const look = { x: 0, y: 0 };
let selectedWeapon = "pistol",
  recoilPitch = 0,
  recoilYaw = 0;
let loadouts = sanitizeLoadouts(null);
const spec = () => weaponStats(selectedWeapon, loadouts[selectedWeapon]);
let audio;
function initAudio() {
  audio ??= new AudioContext();
  if (audio.state === "suspended") audio.resume();
}
function sound(kind, position) {
  if (!audio || audio.state !== "running") return;
  const t = audio.currentTime,
    duration = kind === "shot" ? 0.35 : 0.12,
    n = Math.ceil(audio.sampleRate * duration),
    buffer = audio.createBuffer(1, n, audio.sampleRate),
    data = buffer.getChannelData(0);
  for (let i = 0; i < n; i++) {
    const time = i / audio.sampleRate;
    data[i] =
      (Math.random() * 2 - 1) * Math.exp(-time * (kind === "shot" ? 23 : 55));
  }
  const source = audio.createBufferSource();
  source.buffer = buffer;
  const filter = audio.createBiquadFilter();
  filter.type = kind === "shot" ? "lowpass" : "highpass";
  filter.frequency.value = kind === "shot" ? 6500 : 2200;
  const gain = audio.createGain();
  gain.gain.value = kind === "shot" ? 0.25 : 0.1;
  source.connect(filter);
  filter.connect(gain);
  if (position) {
    const pan = audio.createPanner();
    pan.panningModel = "HRTF";
    pan.distanceModel = "inverse";
    pan.refDistance = 4;
    pan.maxDistance = 180;
    pan.positionX.value = position.x;
    pan.positionY.value = position.y;
    pan.positionZ.value = position.z;
    gain.connect(pan);
    pan.connect(audio.destination);
  } else gain.connect(audio.destination);
  source.start(t);
  if (kind === "shot") {
    const osc = audio.createOscillator(),
      g = audio.createGain();
    osc.frequency.setValueAtTime(120, t);
    osc.frequency.exponentialRampToValueAtTime(35, t + 0.12);
    g.gain.setValueAtTime(0.3, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(g);
    g.connect(audio.destination);
    osc.start(t);
    osc.stop(t + 0.2);
  }
}
function transmit(m) {
  if (ws?.readyState === 1) ws.send(JSON.stringify(m));
}
function connect() {
  $("connection").textContent = "";
  ws = new WebSocket(
    `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}`,
  );
  ws.onmessage = (e) => {
    let m;
    try {
      m = JSON.parse(e.data);
    } catch {
      return;
    }
    if (m.type === "welcome") {
      id = m.id;
      connected = true;
      seq = m.state.seq;
      pending.length = 0;
      Object.assign(player, m.state);
      yaw = player.yaw;
      pitch = player.pitch;
      correction.set(0, 0, 0);
      $("connection").textContent = "";
      transmit({ type: "loadout", loadouts });
    }
    if (m.type === "loadout") gunsmith.ack(m.loadouts);
    if (m.type === "inspect" && m.id !== id) remotes.get(m.id)?.inspect?.(now);
    if (m.type === "respawn") {
      Object.assign(player, m.state);
      pending.length = 0;
      seq = m.state.seq;
      correction.set(0, 0, 0);
      yaw = player.yaw;
      pitch = player.pitch;
      reloadEnd = 0;
      selectedWeapon = "pistol";
      vm.equip(selectedWeapon);
      vm.reset();
      document.body.classList.remove("dead");
    }
    if (m.type === "state") {
      const seen = new Set();
      for (const state of [...m.players, ...(m.entities || [])]) {
        if (state.id === id) {
          const previous = new T.Vector3(player.x, player.y, player.z),
            oldHealth = player.health;
          while (pending.length && pending[0].seq <= state.seq) pending.shift();
          Object.assign(player, state);
          for (const command of pending)
            if (player.health > 0) move(player, command);
          const diff = previous.sub(
            new T.Vector3(player.x, player.y, player.z),
          );
          if (diff.length() < 3) correction.add(diff);
          else correction.set(0, 0, 0);
          if (oldHealth > player.health) damageAmount = 0.65;
          if (oldHealth > 0 && player.health <= 0) {
            respawnAt = now + 2;
            reloadEnd = 0;
            document.body.classList.add("dead");
            vm.reset();
          }
          if (state.weapon === selectedWeapon)
            reloadEnd = state.reload > 0 ? now + state.reload : 0;
          else
            player.ammo =
              state.ammoByWeapon?.[selectedWeapon] ?? spec().magazine;
        } else {
          seen.add(state.id);
          let other = remotes.get(state.id);
          if (!other) {
            const model =
              state.kind === "dummy"
                ? createDummy()
                : createPlayer(state.kind === "bot");
            scene.add(model.group);
            other = { ...model, state, phase: 0, shotAt: -10 };
            other.group.position.set(state.x, state.y, state.z);
            remotes.set(state.id, other);
          }
          other.state = state;
          other.group.visible = true;
        }
      }
      for (const [key, other] of remotes)
        if (!seen.has(key)) {
          scene.remove(other.group);
          disposeObject(other.group);
          remotes.delete(key);
        }
    }
    if (m.type === "shot") {
      if (m.owner !== id && !m.pellet) {
        const other = remotes.get(m.owner);
        if (other) {
          other.shotAt = now;
          other.fire?.(now);
        }
        sound(m.suppressed ? "suppressed" : "shot", m.origin);
      }
      const origin = new T.Vector3(m.origin.x, m.origin.y, m.origin.z),
        direction = new T.Vector3(m.direction.x, m.direction.y, m.direction.z);
      const start = origin.clone();
      if (m.owner === id) {
        vm.muzzle.updateWorldMatrix(true, false);
        vm.muzzle.getWorldPosition(start);
      }
      const bullet = new T.Mesh(
        new T.CapsuleGeometry(
          m.explosive ? 0.045 : 0.009,
          m.explosive ? 0.45 : 0.58,
          2,
          6,
        ),
        new T.MeshBasicMaterial({ color: m.explosive ? 0xc08c45 : 0xffe3a4 }),
      );
      bullet.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), direction);
      bullet.position.copy(start);
      scene.add(bullet);
      tracers.set(m.id, {
        mesh: bullet,
        origin,
        direction,
        start,
        born: now,
        speed: WEAPONS[m.weapon || "pistol"].bulletSpeed,
      });
    }
    if (m.type === "explosion") {
      removeTracer(m.id);
      sparks(m.pos, 0xffad5a);
      const mesh = new T.Mesh(
        new T.SphereGeometry(1, 16, 10),
        new T.MeshBasicMaterial({
          color: 0xf5a35a,
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
        }),
      );
      mesh.position.set(m.pos.x, m.pos.y, m.pos.z);
      scene.add(mesh);
      particles.push({
        mesh,
        v: new T.Vector3(),
        until: now + 0.4,
        explosion: true,
        born: now,
        radius: m.radius,
      });
      sound("shot", m.pos);
    }
    if (m.type === "impact") {
      removeTracer(m.id);
      const target = remotes.get(m.target);
      if (target) target.hitAt = now;
      sparks(m.pos, m.target ? 0xb16c5d : 0xd2c2a4);
      if (m.owner === id) {
        hitUntil = now + 0.16;
        $("hitmarker").style.color = m.dead ? "#e08175" : "#fff";
        sound("click");
      }
    }
  };
  ws.onclose = () => {
    connected = false;
    pending.length = 0;
    fireHeld = false;
    fireLatch = false;
    $("connection").textContent = "CONNECTION LOST · RECONNECTING";
    setTimeout(connect, 1500);
  };
  ws.onerror = () => ws.close();
}
function disposeObject(object) {
  object.traverse((n) => {
    if (n.isSkinnedMesh) n.skeleton.dispose();
  });
}
function removeTracer(key) {
  const b = tracers.get(key);
  if (b) {
    scene.remove(b.mesh);
    b.mesh.geometry.dispose();
    b.mesh.material.dispose();
    tracers.delete(key);
  }
}
const sparkGeometry = new T.SphereGeometry(0.013, 4, 3),
  sparkMaterial = new T.MeshBasicMaterial({ color: 0xd2c2a4 });
function sparks(p, color) {
  for (let i = 0; i < 6; i++) {
    const mesh = new T.Mesh(sparkGeometry, sparkMaterial);
    mesh.position.set(p.x, p.y, p.z);
    scene.add(mesh);
    particles.push({
      mesh,
      v: new T.Vector3(
        (Math.random() - 0.5) * 2,
        Math.random() * 2,
        (Math.random() - 0.5) * 2,
      ),
      until: now + 0.3,
    });
  }
}
function requestReload() {
  if (
    !connected ||
    player.health <= 0 ||
    player.ammo >= spec().magazine ||
    reloadEnd > now
  )
    return;
  reloadEnd = now + spec().reload;
  vm.reload(now, spec().reload);
  transmit({ type: "reload" });
  sound("click");
}
async function lock() {
  if (!locked) {
    initAudio();
    try {
      await canvas.requestPointerLock();
    } catch {
      $("connection").textContent = "Click the scene to capture the mouse";
    }
  }
}
canvas.addEventListener("click", lock);
$("prompt").addEventListener("click", lock);
document.addEventListener("pointerlockchange", () => {
  locked = document.pointerLockElement === canvas;
  document.body.classList.toggle("playing", locked);
  if (!locked) clearInput();
});
function clearInput() {
  keys.clear();
  fireHeld = false;
  fireLatch = false;
  jumpLatch = false;
  aiming = false;
}
window.addEventListener("blur", clearInput);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    clearInput();
    accumulator = 0;
  }
});
document.addEventListener("mousemove", (e) => {
  if (!locked) return;
  const scale = aiming ? 0.0011 : 0.0017;
  const dx = e.movementX * scale,
    dy = e.movementY * scale;
  yaw -= dx;
  pitch = Math.max(-1.48, Math.min(1.48, pitch - dy));
  look.x += dx;
  look.y += dy;
});
function updateHints() {
  if (typeof binds === "undefined") return;
  $("controls").textContent = [
    "reload",
    "inspect",
    "aim",
    "sprint",
    "crouch",
    "jump",
    "pistol",
    "akm",
    "sniper",
    "shotgun",
    "rpg",
    "nextWeapon",
    "gunsmith",
    "settings",
  ]
    .map((a) => `${binds.label(a)} ${a.toUpperCase()}`)
    .join("   ·   ");
  $("open-gunsmith").textContent = `GUNSMITH · ${binds.label("gunsmith")}`;
  $("open-keybinds").textContent = `KEYBINDS · ${binds.label("settings")}`;
}
const binds = createKeybinds({
  onOpen: clearInput,
  onChange: () => {
    clearInput();
    updateHints();
  },
});
updateHints();
const gunsmith = createGunsmith({
  selected: () => selectedWeapon,
  onOpen: clearInput,
  onWeapon: equipWeapon,
  onChange: (value, ack) => {
    loadouts = value;
    vm.configure(loadouts);
    player.ammo = Math.min(player.ammo, spec().magazine);
    if (!ack) transmit({ type: "loadout", loadouts });
  },
});
loadouts = gunsmith.get();
vm.configure(loadouts);
function equipWeapon(id) {
  if (id === selectedWeapon) return;
  selectedWeapon = id;
  player.ammo =
    player.ammoByWeapon?.[id] ?? weaponStats(id, loadouts[id]).magazine;
  reloadEnd = 0;
  lastFire = -10;
  vm.equip(id);
}
function press(code, down, event) {
  if (gunsmith.isOpen()) {
    if (down && binds.has("gunsmith", code)) {
      event.preventDefault();
      gunsmith.close();
    }
    return;
  }
  if (binds.isOpen()) return;
  if (down && binds.has("gunsmith", code)) {
    event.preventDefault();
    gunsmith.open();
    return;
  }
  if (down && binds.has("settings", code)) {
    event.preventDefault();
    binds.open();
    return;
  }
  if (!locked) return;
  event.preventDefault();
  const first = !keys.has(code);
  if (down) keys.add(code);
  else keys.delete(code);
  if (down && first) {
    if (binds.has("jump", code)) jumpLatch = true;
    if (binds.has("fire", code)) fireLatch = true;
    if (binds.has("reload", code)) requestReload();
    if (binds.has("inspect", code) && player.health > 0 && reloadEnd <= now) {
      vm.inspect(now);
      transmit({ type: "inspect" });
    }
    if (binds.has("pistol", code)) equipWeapon("pistol");
    for (const id of ["akm", "sniper", "shotgun", "rpg"])
      if (binds.has(id, code)) equipWeapon(id);
  }
  if (
    down &&
    first &&
    (binds.has("nextWeapon", code) || binds.has("previousWeapon", code))
  ) {
    const delta = binds.has("nextWeapon", code) ? 1 : -1;
    equipWeapon(
      WEAPON_IDS[
        (WEAPON_IDS.indexOf(selectedWeapon) + delta + WEAPON_IDS.length) %
          WEAPON_IDS.length
      ],
    );
  }
  fireHeld = binds.down("fire", keys);
  aiming = binds.down("aim", keys);
}
document.addEventListener("mousedown", (e) => {
  initAudio();
  press("Mouse" + e.button, true, e);
});
document.addEventListener("mouseup", (e) =>
  press("Mouse" + e.button, false, e),
);
window.addEventListener("contextmenu", (e) => e.preventDefault());
document.addEventListener("keydown", (e) => press(e.code, true, e));
document.addEventListener("keyup", (e) => press(e.code, false, e));
document.addEventListener(
  "wheel",
  (e) => {
    if (!locked) return;
    const code = e.deltaY > 0 ? "WheelDown" : "WheelUp";
    press(code, true, e);
    press(code, false, e);
  },
  { passive: false },
);
window.addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
connect();
function frame(stamp) {
  requestAnimationFrame(frame);
  now = stamp / 1000;
  const dt = Math.min(0.05, now - last);
  last = now;
  if (document.hidden) return;
  const input = {
    x: (binds.down("right", keys) ? 1 : 0) - (binds.down("left", keys) ? 1 : 0),
    z:
      (binds.down("back", keys) ? 1 : 0) -
      (binds.down("forward", keys) ? 1 : 0),
    yaw: yaw + recoilYaw,
    pitch: Math.max(-1.48, Math.min(1.48, pitch + recoilPitch)),
    weapon: selectedWeapon,
    loadout: loadouts[selectedWeapon],
    crouch: binds.down("crouch", keys),
    jump: binds.down("jump", keys) || jumpLatch,
    sprint: binds.down("sprint", keys) && !aiming && !fireHeld,
    aim: aiming,
    fire: fireHeld || fireLatch,
  };
  accumulator = Math.min(0.1, accumulator + dt);
  while (accumulator >= STEP) {
    if (connected && pending.length < 120) {
      const command = { type: "input", seq: ++seq, ...input };
      transmit(command);
      pending.push(command);
      if (player.health > 0) move(player, command);
      if (
        command.fire &&
        (!player.localTrigger || spec().automatic) &&
        now - lastFire >= spec().interval &&
        reloadEnd <= now &&
        player.ammo > 0 &&
        player.health > 0
      ) {
        lastFire = now;
        recoilPitch +=
          ({ pistol: 0.006, akm: 0.012, sniper: 0.018, shotgun: 0.022 }[
            selectedWeapon
          ] ?? 0.012) *
          spec().recoil *
          (aiming ? 0.7 : 1);
        recoilYaw += Math.sin(seq * 2.4) * 0.0025 * spec().recoil;
        player.ammo--;
        vm.fire(now);
        sound(spec().suppressed ? "suppressed" : "shot");
      }
      player.localTrigger = command.fire;
    }
    input.fire = fireHeld;
    input.jump = binds.down("jump", keys);
    fireLatch = false;
    jumpLatch = false;
    accumulator -= STEP;
  }
  correction.multiplyScalar(Math.exp(-18 * dt));
  eye = T.MathUtils.damp(eye, player.crouch ? 1.15 : 1.62, 15, dt);
  camera.position.set(
    player.x + correction.x,
    player.y + correction.y + eye,
    player.z + correction.z,
  );
  recoilPitch *= Math.exp(-10 * dt);
  recoilYaw *= Math.exp(-12 * dt);
  camera.rotation.set(pitch + recoilPitch, yaw + recoilYaw, 0);
  ads = vm.update(
    dt,
    now,
    player,
    { ...input, aim: aiming && reloadEnd <= now },
    look,
  );
  look.x *= Math.exp(-18 * dt);
  look.y *= Math.exp(-18 * dt);
  camera.fov = T.MathUtils.damp(
    camera.fov,
    77 + ads * (77 / spec().zoom - 77) + (input.sprint ? 3 : 0),
    12,
    dt,
  );
  camera.updateProjectionMatrix();
  const scoped = player.health > 0 && ads > 0.8 && spec().zoom >= 3;
  document.body.classList.toggle("scoped", scoped);
  vm.root.visible = player.health > 0 && !scoped;
  const blend = 1 - Math.exp(-18 * dt);
  for (const other of remotes.values()) {
    const s = other.state;
    other.group.position.lerp(new T.Vector3(s.x, s.y, s.z), blend);
    let turn = s.yaw - other.group.rotation.y;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    other.group.rotation.y += turn * blend;
    other.update?.(dt, s, now);
    const speed = Math.hypot(s.vx, s.vz);
    other.phase += speed * dt * 1.8;
    other.group.scale.y = T.MathUtils.damp(
      other.group.scale.y,
      s.crouch ? 0.78 : 1,
      12,
      dt,
    );
    for (const limb of other.limbs) {
      limb.leg.rotation.x =
        Math.sin(other.phase + (limb.side * Math.PI) / 2) *
        Math.min(0.55, speed * 0.075);
      limb.knee.rotation.x = Math.max(0, -limb.leg.rotation.x) * 0.7;
      limb.arm.rotation.x = -s.pitch * 0.6;
    }
    if (other.torso) {
      other.torso.rotation.x = T.MathUtils.damp(
        other.torso.rotation.x,
        s.health <= 0 ? 1.45 : now - other.hitAt < 0.15 ? -0.12 : 0,
        14,
        dt,
      );
      other.bar.visible = now - other.hitAt < 2.5 && s.health > 0;
      other.bar.scale.x = s.health / 100;
      other.bar.quaternion.copy(camera.quaternion);
    }
    if (other.flash) {
      other.flash.visible = now - other.shotAt < 0.055;
      other.gun.slide.position.z = now - other.shotAt < 0.12 ? 0.025 : 0;
    }
    if (other.gun)
      other.gun.group.rotation.x =
        s.pitch + Math.exp(-Math.max(0, now - other.shotAt) * 18) * 0.16;
  }
  for (const [key, b] of tracers) {
    const age = now - b.born;
    if (age > WEAPON.range / b.speed) {
      removeTracer(key);
      continue;
    }
    const position = b.origin
      .clone()
      .addScaledVector(b.direction, age * b.speed);
    b.mesh.position.copy(b.start).lerp(position, Math.min(1, age / 0.04));
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.mesh.position.addScaledVector(p.v, dt);
    if (p.explosion) {
      const progress = (now - p.born) / 0.4;
      p.mesh.scale.setScalar(Math.max(0.1, p.radius * progress));
      p.mesh.material.opacity = 0.55 * (1 - progress);
    } else p.v.y -= 9 * dt;
    if (now > p.until) {
      scene.remove(p.mesh);
      if (p.explosion) {
        p.mesh.geometry.dispose();
        p.mesh.material.dispose();
      }
      particles.splice(i, 1);
    }
  }
  if (audio) {
    const l = audio.listener;
    l.positionX.value = camera.position.x;
    l.positionY.value = camera.position.y;
    l.positionZ.value = camera.position.z;
    const forward = new T.Vector3();
    camera.getWorldDirection(forward);
    l.forwardX.value = forward.x;
    l.forwardY.value = forward.y;
    l.forwardZ.value = forward.z;
    l.upX.value = 0;
    l.upY.value = 1;
    l.upZ.value = 0;
  }
  $("zone").textContent = inCombat(player) ? "LIVE FIRE · BOT ACTIVE" : "";
  $("ammo").textContent = player.ammo;
  $("weapon-name").textContent = spec().name;
  if ($("weapon-icon").dataset.weapon !== selectedWeapon) {
    $("weapon-icon").dataset.weapon = selectedWeapon;
    $("weapon-icon").setAttribute("aria-label", spec().name + " silhouette");
    const icons = {
      pistol: "M18 12h141v24H94l-5 8H69L57 66H29l15-39H18z",
      akm: "M4 22h25l12-8h59v-4h7v9h56v-5h5v11h10v6h-63l-9 8h-9l8 22-14 5-14-29H65l-3 18H49l4-20H28L4 48z",
      sniper:
        "M4 27h34l12-8h28v-6H65V8h49v7H96v6h14l8 5h58v5h-62l-16 9H71L58 53H35l5-17H4z",
      shotgun: "M4 27h41l12-8h52v4h67v8h-61v8H78l-11 7H50L28 58H4V45l27-12H4z",
    };
    $("weapon-icon").innerHTML =
      '<path d="' +
      (icons[selectedWeapon] ||
        icons[
          weaponCategory(selectedWeapon) === "Pistol"
            ? "pistol"
            : weaponCategory(selectedWeapon) === "Sniper"
              ? "sniper"
              : "akm"
        ]) +
      '"/>';
  }
  $("health-value").textContent = Math.ceil(player.health);
  $("health-fill").style.width = player.health + "%";
  $("weapon-status").textContent =
    reloadEnd > now ? "RELOADING" : spec().caliber;
  $("hitmarker").style.opacity = now < hitUntil ? 1 : 0;
  damageAmount = Math.max(0, damageAmount - dt * 1.2);
  $("damage").style.opacity = damageAmount;
  $("crosshair").style.opacity = 1 - ads * 0.9;
  $("respawn").textContent =
    player.health <= 0
      ? `RESPAWNING ${Math.max(1, Math.ceil(respawnAt - now))}`
      : "";
  sun.position.set(player.x - 30, 55, player.z + 20);
  sun.target.position.set(player.x, 0, player.z);
  sun.target.updateMatrixWorld();
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
