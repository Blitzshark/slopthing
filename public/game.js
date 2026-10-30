import { aimFov, isMagnified } from "./weapon-poses.js";
import { createGraphics, createGraphicsUI } from "./graphics.js";
import { createAbilityVFX } from "./ability-vfx.js";
import { createMainMenu } from "./main-menu.js";
import { createRadar } from "./radar.js";
import { createAccountUI } from "./account-ui.js";
import { createMatchUI } from "./match-ui.js";
import { ULTIMATES } from "./ultimates.js";
import { createMapWorld, addRangeEquipment } from "./map-world.js";
import { MAPS } from "./maps.js";
import { createComms } from "./comms.js";
import { WEAPON_IDS, weaponCategory } from "./catalog.js";
import { createGunsmith } from "./gunsmith.js";
import { sanitizeLoadouts } from "./attachments.js";
import { createKeybinds } from "./keybinds.js";
import { buildRange, createDummy } from "./range.js";
import { inCombat } from "./training.js";
import * as T from "three";
import { RoomEnvironment } from "/vendor/environment.js";
import { STEP, WEAPON, WEAPONS, weaponStats, spawn, move } from "./shared.js";
import {
  createViewmodel,
  createPlayer,
  loadPistol,
  worldAsset,
} from "./viewmodel.js";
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
// Keep the light count unchanged when a scoped view hides a viewmodel.
const weaponFill = new T.PointLight(0xb4ceec, 0.65, 1.5);
weaponFill.name = "Persistent weapon fill";
weaponFill.position.set(-0.4, 0.25, 0.05);
camera.add(weaponFill);
camera.rotation.order = "YXZ";
const pmrem = new T.PMREMGenerator(renderer),
  room = new RoomEnvironment();
const environment = pmrem.fromScene(room, 0.04);
scene.environment = environment.texture;
scene.environmentIntensity = 0.38;
room.dispose();
pmrem.dispose();
const hemisphere = new T.HemisphereLight(0x8aa8c5, 0x24282c, 0.65);
scene.add(hemisphere);
const sun = new T.DirectionalLight(0xadc5e4, 0.65);
sun.position.set(-30, 55, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, {
  left: -58,
  right: 58,
  top: 58,
  bottom: -58,
  far: 140,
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
const range = buildRange(scene);
const mapWorld = createMapWorld(scene);
const graphics = createGraphics({ renderer, scene, camera, sun, hemisphere });
createGraphicsUI(graphics);
const radar = createRadar();
const abilityVFX = createAbilityVFX(scene);
const throwableMeshes = new Map();
const bombModel = new T.Group(),
  bombLED = new T.Mesh(
    new T.SphereGeometry(0.025, 8, 6),
    new T.MeshBasicMaterial({ color: 0xff684b }),
  );
bombModel.add(bombLED);
bombLED.position.set(0.08, 0.073, -0.06);
bombModel.visible = false;
scene.add(bombModel);

camera.position.set(0, 1.62, 12);
renderer.render(scene, camera);
try {
  await loadPistol();
  bombModel.add(worldAsset("c4"));
  addRangeEquipment(range.group);
} catch (error) {
  $("connection").textContent = "MODEL UNAVAILABLE · RELOAD PAGE";
  throw error;
}
const vm = createViewmodel(camera);
const player = {
    ...spawn(),
    health: 100,
    ammo: WEAPON.magazine,
    reload: 0,
    inLobby: true,
  },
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
const trainingSlots = WEAPON_IDS;
let selectedWeapon = "pistol",
  recoilPitch = 0,
  recoilYaw = 0;
let loadouts = sanitizeLoadouts(null);
const spec = () => {
  const result = weaponStats(selectedWeapon, loadouts[selectedWeapon]);
  if (player.power?.weapon === selectedWeapon) {
    if (player.power.kind === "overdrive") result.interval *= 0.5;
    if (player.power.kind === "heal") {
      result.interval *= 0.75;
      result.reload *= 0.5;
    }
  }
  if (player.timeRate < 1) result.interval /= player.timeRate;
  return result;
};
let pendingAuth = null,
  latestPlayers = [],
  spectatorVM = null,
  spectatorId = null,
  spectatorShots = 0,
  spectatorReload = false,
  flash = 0,
  lastRoundId = null;
let roundState = {
  phase: "idle",
  mode: "tdm",
  destroyed: false,
  reveals: [],
  kills: [0, 0],
  points: [0, 0],
  remaining: 120,
};
const worldEffects = [],
  fieldMeshes = new Map(),
  shieldMeshes = new Map();
const nukeModel = worldAsset("missile");
nukeModel.visible = false;
scene.add(nukeModel);
const secureZone = new T.Group(),
  secureMaterial = new T.MeshBasicMaterial({
    color: 0xd5bd76,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    side: T.DoubleSide,
  });
const secureRing = new T.Mesh(new T.RingGeometry(6.7, 7, 64), secureMaterial);
secureRing.rotation.x = -Math.PI / 2;
secureRing.position.y = 0.025;
secureZone.add(secureRing);
const secureColumn = new T.Mesh(
  new T.CylinderGeometry(0.25, 0.25, 2.2, 12),
  new T.MeshStandardMaterial({
    color: 0xd9cc98,
    emissive: 0xd9cc98,
    emissiveIntensity: 0.5,
    transparent: true,
    opacity: 0.4,
  }),
);
secureColumn.position.y = 1.1;
secureZone.add(secureColumn);
scene.add(secureZone);
secureZone.visible = false;
function burst(pos, color = 0xc0dff2, radius = 3, duration = 0.7) {
  const material = new T.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
      side: T.DoubleSide,
    }),
    mesh = new T.Mesh(new T.SphereGeometry(1, 20, 12), material);
  mesh.position.set(pos.x, pos.y, pos.z);
  scene.add(mesh);
  worldEffects.push({ mesh, born: now, until: now + duration, radius });
}
function arc(from, to, color = 0x80e6ff) {
  const geometry = new T.BufferGeometry().setFromPoints([
      new T.Vector3(from.x, from.y, from.z),
      new T.Vector3(to.x, to.y, to.z),
    ]),
    mesh = new T.Line(
      geometry,
      new T.LineBasicMaterial({ color, transparent: true, opacity: 0.9 }),
    );
  scene.add(mesh);
  worldEffects.push({ mesh, born: now, until: now + 0.25, line: true });
}
function fieldVisual(pos, kind, duration) {
  const radius = kind === "chrono" ? 18 : kind === "orbital" ? 10 : 9,
    color =
      kind === "orbital" ? 0xf18472 : kind === "chrono" ? 0xab95f5 : 0x8759d8,
    mesh = new T.Mesh(
      new T.RingGeometry(radius - 0.15, radius, 80),
      new T.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(pos.x, 0.04, pos.z);
  scene.add(mesh);
  worldEffects.push({ mesh, born: now, until: now + duration, field: true });
  if (kind === "orbital") {
    const beam = new T.Mesh(
      new T.CylinderGeometry(0.08, 0.08, 40, 12),
      new T.MeshBasicMaterial({
        color: 0xff8d79,
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
      }),
    );
    beam.position.set(pos.x, 20, pos.z);
    scene.add(beam);
    worldEffects.push({ mesh: beam, born: now, until: now + 1.5, field: true });
  }
}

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
      if (pendingAuth) {
        transmit({ type: "auth", ticket: pendingAuth });
        pendingAuth = null;
      }
    }
    if (
      m.world &&
      m.world !==
        (player.inLobby && !player.spectating ? "training" : roundState.mapId)
    )
      return;
    comms.message(m);
    if (m.type === "flash") burst(m.pos, 0xe4f4ff, 5, 0.5);
    if (m.type === "loadout") gunsmith.ack(m.loadouts);
    if (m.type === "profile") accountUI.update(m.user);
    if (m.type === "warp") {
      Object.assign(player, m.state);
      pending.length = 0;
      seq = m.state.seq;
      correction.set(0, 0, 0);
    }
    if (m.type === "round") {
      roundState = m.round;
      matchUI.update(roundState, latestPlayers, player, now);
    }
    if (m.type === "nuke") {
      roundState.nuke = m.nuke;
      matchUI.update(roundState, latestPlayers, player, now);
    }
    if (m.type === "detonation") {
      flash = 1;
      nukeModel.visible = false;
      burst({ x: 0, y: 2, z: 0 }, 0xffe9bb, 170, 3.4);
      sound("shot");
    }
    if (m.type === "arc") arc(m.from, m.to);
    if (m.type === "ultimate") {
      if (
        m.world &&
        m.world !==
          (player.inLobby && !player.spectating ? "training" : roundState.mapId)
      )
        return;
      abilityVFX.spawn(m, now, graphics.quality === "low");
      const colors = {
        burn: 0xff9d55,
        pierce: 0x85e7ff,
        chain: 0x64d8ff,
        chrono: 0xb496f5,
        frost: 0xadf1ff,
        coins: 0xffd471,
        shield: 0x7cdbe5,
        cloak: 0x617dbb,
        decoys: 0x71b3e0,
        overdrive: 0xffd56d,
        heal: 0xc6ef9b,
        blink: 0x8ad8ee,
        breach: 0xeeb679,
      };
      burst(m.pos, colors[m.kind] || 0xbcddf4, 2.5, 0.55);
      if (m.kind === "orbital" || m.kind === "gravity" || m.kind === "chrono")
        fieldVisual(m.target || m.pos, m.kind, m.duration);
      if (m.kind === "gravity" || m.kind === "chrono")
        fieldMeshes.set(m.id + ":" + m.kind, true);
      if (m.kind === "coins") {
        for (let i = 0; i < 3; i++) {
          const mesh = new T.Mesh(
            new T.CylinderGeometry(0.11, 0.11, 0.025, 24),
            new T.MeshStandardMaterial({
              color: 0xf3c867,
              metalness: 1,
              roughness: 0.22,
              emissive: 0x856a20,
              emissiveIntensity: 0.3,
            }),
          );
          scene.add(mesh);
          worldEffects.push({
            mesh,
            born: now,
            until: now + m.duration,
            coin: true,
            owner: m.id,
            index: i,
          });
        }
      }
    }

    if (m.type === "inspect" && m.id !== id) remotes.get(m.id)?.inspect?.(now);
    if (m.type === "respawn") {
      Object.assign(player, m.state);
      pending.length = 0;
      seq = m.state.seq;
      correction.set(0, 0, 0);
      yaw = player.yaw;
      pitch = player.pitch;
      reloadEnd = 0;
      selectedWeapon = m.state.weapon || "pistol";
      vm.equip(selectedWeapon);
      vm.reset();
      document.body.classList.remove("dead");
    }
    if (m.type === "state") {
      roundState = m.round || roundState;
      latestPlayers = m.players;
      comms.update(m.players, m.players.find((p) => p.id === id) || player);
      const displayMap =
        player.inLobby && !player.spectating ? "training" : roundState.mapId;
      mapWorld.set(
        displayMap || "training",
        displayMap !== "training" && roundState.destroyed,
      );
      const sky =
        displayMap === "courtyard"
          ? 0x71838b
          : displayMap === "depot"
            ? 0x60717b
            : displayMap === "foundry"
              ? 0x6f7f8b
              : 0x6d818d;
      scene.background.setHex(sky);
      scene.fog.color.setHex(sky);
      sun.color.setHex(displayMap === "courtyard" ? 0xffe3b5 : 0xadc5e4);
      graphics.setMap(displayMap);
      graphics.setWeather(
        displayMap === "training"
          ? {
              kind: "sunny",
              label: "SUNNY",
              cloudCover: 0.26,
              daylight: 1,
              fog: 145,
              rain: 0,
            }
          : roundState.weather,
      );

      range.group.visible = displayMap === "training";
      if (MAPS[displayMap])
        baseplate.material.color.setHex(MAPS[displayMap].ground);
      const thrownIds = new Set();
      for (const item of (m.throwables || []).filter(
        (t) => !t.world || t.world === displayMap,
      )) {
        thrownIds.add(item.id);
        let mesh = throwableMeshes.get(item.id);
        if (!mesh) {
          mesh = worldAsset("grenade");
          scene.add(mesh);
          throwableMeshes.set(item.id, mesh);
        }
        mesh.position.set(item.pos.x, item.pos.y, item.pos.z);
      }
      for (const [key, mesh] of throwableMeshes)
        if (!thrownIds.has(key)) {
          scene.remove(mesh);
          throwableMeshes.delete(key);
        }

      matchUI.update(roundState, latestPlayers, player, now);
      const activeFields = new Set();
      for (const field of player.inLobby && !player.spectating
        ? []
        : m.fields || []) {
        const key = field.owner + ":" + field.kind;
        activeFields.add(key);
        if (!fieldMeshes.has(key)) {
          fieldMeshes.set(key, true);
          fieldVisual(
            field.pos,
            field.kind,
            Math.max(0.1, field.until - m.time),
          );
        }
      }
      for (const key of fieldMeshes.keys())
        if (!activeFields.has(key)) fieldMeshes.delete(key);
      range.setDestroyed(
        displayMap !== "training" ||
          (!player.inLobby && !!roundState.destroyed),
      );
      baseplate.material.color.setHex(
        !player.inLobby && roundState.destroyed
          ? 0x292c30
          : MAPS[roundState.mapId]?.ground || 0x6e7a83,
      );
      for (const projectile of m.projectiles || []) {
        const tracer = tracers.get(projectile.id);
        if (tracer) {
          tracer.authoritative = new T.Vector3(
            projectile.pos.x,
            projectile.pos.y,
            projectile.pos.z,
          );
          tracer.direction.set(
            projectile.direction.x,
            projectile.direction.y,
            projectile.direction.z,
          );
        }
      }
      const seen = new Set();
      for (const state of [
        ...m.players.filter(
          (p) =>
            p.id === id ||
            (displayMap === "training"
              ? p.inLobby && !p.spectating
              : !p.inLobby),
        ),
        ...(displayMap === "training" ? m.entities || [] : []),
      ]) {
        if (state.id === id) {
          const previous = new T.Vector3(player.x, player.y, player.z),
            oldHealth = player.health;
          while (pending.length && pending[0].seq <= state.seq) pending.shift();
          Object.assign(player, state);
          for (const command of pending)
            if (
              player.health > 0 &&
              !player.spectating &&
              (player.inLobby || roundState.phase === "active")
            )
              move(player, command);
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
          if (state.weapon === selectedWeapon) {
            if (state.reload > 0 && reloadEnd <= now) {
              const duration = state.reloadDuration || spec().reload;
              vm.reload(now - (duration - state.reload), duration);
            }
            reloadEnd = state.reload > 0 ? now + state.reload : 0;
          } else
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
            model.group.userData.actorId = state.id;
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
          if (other.dispose) other.dispose();
          else disposeObject(other.group);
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
        new T.MeshBasicMaterial({
          color: m.explosive
            ? 0xc08c45
            : {
                burn: 0xff8554,
                pierce: 0x89ecff,
                chain: 0x74dfff,
                frost: 0xc8faff,
                coins: 0xffd46c,
                chrono: 0xc6a0f5,
              }[m.effect] || 0xffe3a4,
        }),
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
      if (!m.pierce) removeTracer(m.id);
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
    spec().melee ||
    spec().throwable ||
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
  if (
    !locked &&
    !document.body.classList.contains("menu-open") &&
    !player.spectating &&
    (player.inLobby || roundState.phase === "active")
  ) {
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
  if (typeof comms !== "undefined") comms.talk(false);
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
    "interact",
    "voice",
    "quick",
    "settings",
  ]
    .map((a) => `${binds.label(a)} ${a.toUpperCase()}`)
    .join("   ·   ");
  $("open-gunsmith").textContent = `GUNSMITH · ${binds.label("gunsmith")}`;
  $("quick-toggle").textContent = `QUICK COMMANDS · ${binds.label("quick")}`;
  $("open-keybinds").textContent = `SETTINGS · ${binds.label("settings")}`;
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
  getProfile: () => accountUI.profile(),
  onEquipSkin: (weapon, id) => accountUI.equipSkin(weapon, id),
  onOpenCrates: (weapon) => accountUI.openCrates(weapon),
  canOpen: () => player.inLobby || roundState.phase !== "active",
  onWeapon: (id) => {
    if (player.inLobby) {
      equipWeapon(id);
    }
  },
  onChange: (value, ack) => {
    loadouts = value;
    vm.configure(loadouts);
    player.ammo = Math.min(player.ammo, spec().magazine);
    if (!ack) transmit({ type: "loadout", loadouts });
  },
});
loadouts = gunsmith.get();
vm.configure(loadouts);
const comms = createComms({
  send: transmit,
  selfId: () => id,
  keyLabel: (a) => binds.label(a),
});
const matchUI = createMatchUI({
  send: transmit,
  onJoin: () => {
    mainMenu.hide();
    document.body.classList.remove("menu-open");
    clearInput();
    lock();
  },
  onLobby: () => {
    document.exitPointerLock();
    clearInput();
    mainMenu.show();
  },
  keyLabel: (a) => binds.label(a),
});
matchUI.update(roundState, [], player, now);
const accountUI = createAccountUI({
  onManageSkins: (weapon, id) => gunsmith.openSkins(weapon, id),
  onReelTick: () => sound("click"),
  onOpen: () => {
    document.exitPointerLock();
    clearInput();
    if (gunsmith.isOpen()) gunsmith.close();
  },
  onProfile: (user, ticket) => {
    vm.setCosmetics(
      user?.finish || "steel",
      user?.models || {},
      true,
      user?.weaponFinishes || {},
    );
    queueMicrotask(() => gunsmith.refreshSkins());
    if (ticket) {
      if (connected) transmit({ type: "auth", ticket });
      else pendingAuth = ticket;
    }
  },
});

const mainMenu = createMainMenu({
  renderer,
  environment: environment.texture,
  profile: () => accountUI.profile(),
  selected: () => selectedWeapon,
  connected: () => connected,
  onPractice: () => {
    clearInput();
    document.body.classList.remove("menu-open");
    lock();
  },
  onOpen: () => {
    document.exitPointerLock();
    clearInput();
  },
});

function equipWeapon(id) {
  if (
    !WEAPONS[id] ||
    (player.slots && !player.slots.includes(id)) ||
    id === selectedWeapon
  )
    return;
  selectedWeapon = id;
  player.ammo =
    player.ammoByWeapon?.[id] ?? weaponStats(id, loadouts[id]).magazine;
  reloadEnd = 0;
  lastFire = -10;
  vm.equip(id);
}
function press(code, down, event) {
  if (event.target?.matches?.("input,textarea,select")) return;
  if (down && comms.choose(code)) {
    event.preventDefault();
    return;
  }
  if (binds.has("voice", code)) {
    comms.talk(down);
    event.preventDefault();
    return;
  }
  if (
    down &&
    binds.has("quick", code) &&
    !document.querySelector("dialog[open]")
  ) {
    comms.toggleQuick();
    return;
  }
  if (gunsmith.isOpen()) {
    if (down && binds.has("gunsmith", code)) {
      event.preventDefault();
      gunsmith.close();
    }
    return;
  }
  if (binds.isOpen()) return;
  if (document.querySelector("dialog[open]")) return;
  if (matchUI.isSpectating()) {
    if (down && (binds.has("spectatePrev", code) || binds.has("left", code))) {
      event.preventDefault();
      matchUI.cycle(-1);
      return;
    }
    if (down && (binds.has("spectateNext", code) || binds.has("right", code))) {
      event.preventDefault();
      matchUI.cycle(1);
      return;
    }
    if (down && binds.has("spectateCamera", code)) {
      event.preventDefault();
      matchUI.toggleCamera();
      return;
    }
  }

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
    if (binds.has("ultimate", code)) transmit({ type: "ultimate" });
    if (binds.has("nuke", code)) transmit({ type: "nuke" });
    if (binds.has("aim", code)) aiming = !aiming;
    if (binds.has("sprint", code)) aiming = false;
    if (binds.has("jump", code)) jumpLatch = true;
    if (binds.has("fire", code)) fireLatch = true;
    if (binds.has("reload", code)) requestReload();
    if (binds.has("inspect", code) && player.health > 0 && reloadEnd <= now) {
      vm.inspect(now);
      transmit({ type: "inspect" });
    }
    for (const [action, slot] of [
      ["pistol", 0],
      ["akm", 1],
      ["sniper", 2],
    ])
      if (binds.has(action, code))
        equipWeapon(player.slots?.[slot] || trainingSlots[slot]);
    if (binds.has("shotgun", code) && !player.slots) equipWeapon("shotgun");
    if (binds.has("rpg", code) && !player.slots) equipWeapon("rpg");
    if (binds.has("interact", code)) {
    }
  }
  if (
    down &&
    first &&
    (binds.has("nextWeapon", code) || binds.has("previousWeapon", code))
  ) {
    const delta = binds.has("nextWeapon", code) ? 1 : -1;
    const inventory = player.slots || WEAPON_IDS;
    equipWeapon(
      inventory[
        (inventory.indexOf(selectedWeapon) + delta + inventory.length) %
          inventory.length
      ],
    );
  }
  fireHeld = binds.down("fire", keys);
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
    if (document.querySelector("dialog[open]")) return;
    if (matchUI.isSpectating()) {
      e.preventDefault();
      matchUI.cycle(e.deltaY > 0 ? 1 : -1);
      return;
    }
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
    speedFactor: player.speedFactor || 1,
    worldDestroyed: !player.inLobby && !!roundState.destroyed,
    crouch: binds.down("crouch", keys),
    jump: binds.down("jump", keys) || jumpLatch,
    sprint: binds.down("sprint", keys) && !aiming && !fireHeld,
    aim: aiming,
    fire: fireHeld || fireLatch,
    interact: binds.down("interact", keys),
    mapId: player.inLobby && !player.spectating ? "training" : roundState.mapId,
  };
  accumulator = Math.min(0.1, accumulator + dt);
  while (accumulator >= STEP) {
    if (connected && pending.length < 120) {
      const command = { type: "input", seq: ++seq, ...input };
      transmit(command);
      pending.push(command);
      if (
        player.health > 0 &&
        !player.spectating &&
        (player.inLobby || roundState.phase === "active")
      )
        move(player, command);
      if (
        command.fire &&
        (!player.localTrigger || spec().automatic) &&
        now - lastFire >= spec().interval &&
        reloadEnd <= now &&
        player.ammo > 0 &&
        player.health > 0 &&
        !player.spectating &&
        (player.inLobby || roundState.phase === "active")
      ) {
        lastFire = now;
        recoilPitch +=
          ({ pistol: 0.006, akm: 0.012, sniper: 0.018, shotgun: 0.022 }[
            selectedWeapon
          ] ?? 0.012) *
          spec().recoil *
          (aiming ? 0.7 : 1);
        recoilYaw += Math.sin(seq * 2.4) * 0.0025 * spec().recoil;
        if (player.power?.kind !== "overdrive" && !spec().melee) player.ammo--;
        vm.fire(now);
        sound(
          spec().melee || spec().throwable
            ? "click"
            : spec().suppressed
              ? "suppressed"
              : "shot",
        );
      }
      player.localTrigger = command.fire;
    }
    input.interact = binds.down("interact", keys);
    input.mapId = roundState.mapId;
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
    77 + ads * (aimFov(77, spec().zoom) - 77) + (input.sprint ? 3 : 0),
    12,
    dt,
  );
  camera.updateProjectionMatrix();
  const watching = matchUI.isSpectating(),
    view = matchUI.view();
  let shown = view.target && watching ? view.target : player,
    displayWeapon = shown === player ? selectedWeapon : shown.weapon,
    hudSpec =
      shown === player
        ? spec()
        : weaponStats(displayWeapon, shown.attachments?.[displayWeapon]);
  const scoped =
    !watching && player.health > 0 && ads > 0.8 && isMagnified(spec());
  document.body.classList.toggle("scoped", scoped);
  document.getElementById("scope-overlay").dataset.kind =
    displayWeapon === "rpg" ? "ballistic" : "precision";
  vm.root.visible =
    !watching &&
    player.health > 0 &&
    !scoped &&
    (player.inLobby || roundState.phase === "active");
  if (spectatorVM) spectatorVM.root.visible = false;
  if (watching) {
    if (view.target) {
      const t = view.target;
      if (view.mode === "first") {
        if (!spectatorVM) spectatorVM = createViewmodel(camera);
        spectatorVM.equip(t.weapon);
        spectatorVM.setCosmetics(t.finish, t.models || {});
        spectatorVM.configure(t.attachments || {});
        if (spectatorId !== t.id) {
          spectatorVM.reset();
          spectatorId = t.id;
          spectatorShots = t.shotCount;
          spectatorReload = false;
        }
        if (t.shotCount !== spectatorShots) {
          spectatorVM.fire(now);
          spectatorShots = t.shotCount;
        }
        if (t.reload > 0 && !spectatorReload) {
          const duration = t.reloadDuration || hudSpec.reload;
          spectatorVM.reload(now - (duration - t.reload), duration);
        }
        spectatorReload = t.reload > 0;
        const targetADS = spectatorVM.update(
          dt,
          now,
          t,
          { aim: t.aim, sprint: false, loadout: t.attachments?.[t.weapon] },
          { x: 0, y: 0 },
        );
        camera.position.set(t.x, t.y + (t.crouch ? 1.15 : 1.62), t.z);
        camera.rotation.set(t.pitch, t.yaw, 0);
        camera.fov = 77 + (aimFov(77, hudSpec.zoom) - 77) * targetADS;
        document.body.classList.toggle(
          "scoped",
          targetADS > 0.8 && isMagnified(hudSpec),
        );
        spectatorVM.root.visible = !(targetADS > 0.8 && isMagnified(hudSpec));
      } else {
        camera.position.set(
          t.x + Math.sin(t.yaw) * 3,
          t.y + 2.15,
          t.z + Math.cos(t.yaw) * 3,
        );
        camera.lookAt(t.x, t.y + 1.3, t.z);
        camera.fov = 77;
      }
    } else {
      camera.position.set(0, 22, 34);
      camera.lookAt(0, 0, -4);
      camera.fov = 65;
    }
  }
  camera.updateProjectionMatrix();
  matchUI.render(now, selectedWeapon);
  const secureOrigin = MAPS[roundState.mapId]?.secure || [0, 0];
  secureZone.position.set(secureOrigin[0], 0, secureOrigin[1]);
  secureZone.visible =
    (!player.inLobby || player.spectating) &&
    roundState.mode === "secure" &&
    roundState.phase === "active" &&
    !roundState.destroyed;
  secureMaterial.color.setHex(
    roundState.owner === 0
      ? 0x79bff2
      : roundState.owner === 1
        ? 0xe89580
        : 0xd5bd76,
  );
  const pendingNuke =
    player.inLobby && !player.spectating ? null : roundState.nuke;
  nukeModel.visible = !!pendingNuke;
  if (pendingNuke)
    nukeModel.position.set(
      0,
      6 +
        (90 * Math.max(0, pendingNuke.remaining)) /
          Math.max(0.1, pendingNuke.at - pendingNuke.started),
      0,
    );
  flash = Math.max(0, flash - dt * 0.6);
  $("nuke-flash").style.opacity = flash;
  $("blind-overlay").style.opacity = player.inLobby
    ? 0
    : Math.min(0.88, (player.blind || 0) * 0.7);

  const currentBomb = roundState.bomb,
    groundBomb = currentBomb?.armed
      ? { x: currentBomb.site[0], z: currentBomb.site[1] }
      : currentBomb?.dropped;
  bombModel.visible =
    (!player.inLobby || player.spectating) &&
    roundState.phase === "active" &&
    !!groundBomb;
  if (groundBomb) {
    bombModel.position.set(groundBomb.x, 0.072, groundBomb.z);
    bombLED.visible = Math.sin(now * (currentBomb?.armed ? 9 : 3)) > 0;
  }
  const blend = 1 - Math.exp(-18 * dt);
  for (const other of remotes.values()) {
    const s = other.state;
    other.group.position.lerp(new T.Vector3(s.x, s.y, s.z), blend);
    let turn = s.yaw - other.group.rotation.y;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    other.group.rotation.y += turn * blend;
    if (
      s.mapId !==
        (player.inLobby && !player.spectating
          ? "training"
          : roundState.mapId) ||
      s.spectating
    ) {
      other.group.visible = false;
      continue;
    }
    other.presentation?.({
      outline:
        watching ||
        ((roundState.reveals || []).includes(player.team) &&
          s.team !== player.team),
      selected: view.target?.id === s.id,
      observer: watching,
      viewerTeam: player.team,
    });
    other.update?.(dt, s, now);
    if (watching && view.mode === "first" && view.target?.id === s.id)
      other.group.visible = false;
    if (roundState.destroyed && s.kind === "dummy") other.group.visible = false;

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
    if (b.authoritative)
      b.mesh.position.lerp(b.authoritative, 1 - Math.exp(-22 * dt));
    else b.mesh.position.copy(b.start).lerp(position, Math.min(1, age / 0.04));
    b.mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.direction);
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
  for (let i = worldEffects.length - 1; i >= 0; i--) {
    const e = worldEffects[i];
    if (now >= e.until) {
      scene.remove(e.mesh);
      e.mesh.geometry.dispose();
      e.mesh.material.dispose();
      worldEffects.splice(i, 1);
      continue;
    }
    if (e.coin) {
      const owner = e.owner === id ? player : remotes.get(e.owner)?.state;
      if (owner) {
        const angle = now * 3 + (e.index * Math.PI * 2) / 3;
        e.mesh.position.set(
          owner.x + Math.cos(angle) * 0.85,
          owner.y + 2 + Math.sin(now * 4) * 0.08,
          owner.z + Math.sin(angle) * 0.85,
        );
        e.mesh.rotation.set(now * 2, angle, now);
      }
    } else if (e.field) {
      e.mesh.material.opacity = 0.35 + Math.sin(now * 4) * 0.1;
    } else {
      const progress = (now - e.born) / (e.until - e.born);
      e.mesh.material.opacity = (e.line ? 0.9 : 0.4) * (1 - progress);
      if (!e.line) e.mesh.scale.setScalar(Math.max(0.1, e.radius * progress));
    }
  }
  for (const [key, shield] of shieldMeshes) {
    const p = key === id ? player : remotes.get(key)?.state;
    if (
      (player.inLobby && !player.spectating) ||
      !p ||
      p.shield <= 0 ||
      p.health <= 0 ||
      p.inLobby
    ) {
      scene.remove(shield);
      shield.geometry.dispose();
      shield.material.dispose();
      shieldMeshes.delete(key);
    }
  }
  for (const p of [player, ...remotes.values()].map(
    (value) => value.state || value,
  )) {
    if (
      (!player.inLobby || player.spectating) &&
      p.shield > 0 &&
      p.health > 0 &&
      !p.inLobby
    ) {
      let shield = shieldMeshes.get(p.id);
      if (!shield) {
        shield = new T.Mesh(
          new T.SphereGeometry(0.62, 24, 16, 0, Math.PI),
          new T.MeshBasicMaterial({
            color: 0x78def2,
            transparent: true,
            opacity: 0.18,
            depthWrite: false,
            side: T.DoubleSide,
          }),
        );
        scene.add(shield);
        shieldMeshes.set(p.id, shield);
      }
      shield.position.set(p.x, p.y + 1, p.z);
      shield.rotation.y = p.yaw;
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
  $("zone").textContent =
    ((player.inLobby && !player.spectating) ||
      roundState.mapId === "training") &&
    inCombat(player)
      ? "LIVE FIRE · BOT ACTIVE"
      : "";
  $("ammo").textContent = hudSpec.melee ? "—" : shown.ammo;
  document.querySelector(".reserve").innerHTML = hudSpec.melee
    ? ""
    : hudSpec.throwable
      ? "0"
      : "9999<span class=plus>+</span>";
  $("hud").hidden = watching && !view.target;
  $("weapon-name").textContent = hudSpec.name;
  if ($("weapon-icon").dataset.weapon !== displayWeapon) {
    $("weapon-icon").dataset.weapon = displayWeapon;
    $("weapon-icon").setAttribute("aria-label", hudSpec.name + " silhouette");
    const icons = {
      rpg: "M8 26h155v17H82l-8 18H61l4-18H8zM29 15h15v11H29z",
      pistol: "M18 12h141v24H94l-5 8H69L57 66H29l15-39H18z",
      akm: "M4 22h25l12-8h59v-4h7v9h56v-5h5v11h10v6h-63l-9 8h-9l8 22-14 5-14-29H65l-3 18H49l4-20H28L4 48z",
      sniper:
        "M4 27h34l12-8h28v-6H65V8h49v7H96v6h14l8 5h58v5h-62l-16 9H71L58 53H35l5-17H4z",
      shotgun: "M4 27h41l12-8h52v4h67v8h-61v8H78l-11 7H50L28 58H4V45l27-12H4z",
    };
    $("weapon-icon").innerHTML =
      '<path d="' +
      (icons[displayWeapon] ||
        icons[
          weaponCategory(displayWeapon) === "Pistol"
            ? "pistol"
            : weaponCategory(displayWeapon) === "Sniper"
              ? "sniper"
              : "akm"
        ]) +
      '"/>';
  }
  $("health-value").textContent = Math.ceil(shown.health);
  $("health-fill").style.width = shown.health + "%";
  const inventory = document.getElementById("inventory-strip"),
    signature =
      (player.slots || trainingSlots).join(":") +
      ":" +
      selectedWeapon +
      ["pistol", "akm", "sniper", "shotgun", "rpg"]
        .map((a) => binds.label(a))
        .join(":");
  if (inventory.dataset.signature !== signature) {
    inventory.dataset.signature = signature;
    inventory.replaceChildren();
    inventory.style.setProperty("--slots", (player.slots || WEAPON_IDS).length);
    for (const [slot, weapon] of (player.slots || WEAPON_IDS).entries()) {
      const button = document.createElement("button");
      button.className = weapon === selectedWeapon ? "selected" : "";
      const key = document.createElement("span"),
        name = document.createElement("strong"),
        rounds = document.createElement("small");
      key.className = "inventory-key";
      key.textContent = binds.label(
        ["pistol", "akm", "sniper", "shotgun", "rpg"][slot],
      );
      name.textContent = WEAPONS[weapon].name;
      rounds.className = "inventory-ammo";
      button.dataset.weapon = weapon;
      button.append(key, name, rounds);
      button.onclick = () => equipWeapon(weapon);
      inventory.append(button);
    }
  }
  for (const b of inventory.children) {
    const gun = b.dataset.weapon,
      rounds = b.querySelector("small");
    rounds.textContent =
      (gun === selectedWeapon
        ? player.ammo
        : (player.ammoByWeapon?.[gun] ?? WEAPONS[gun].magazine)) + " ROUNDS";
  }
  $("weapon-status").textContent =
    shown.reload > 0 ? "RELOADING" : hudSpec.caliber;
  $("hitmarker").style.opacity = now < hitUntil ? 1 : 0;
  damageAmount = Math.max(0, damageAmount - dt * 1.2);
  $("damage").style.opacity = damageAmount;
  $("crosshair").style.opacity = 1 - ads * 0.9;
  $("respawn").textContent =
    player.health <= 0
      ? roundState.mode === "bomb"
        ? "SPECTATING · NEXT ROUND"
        : `RESPAWNING ${Math.max(1, Math.ceil(respawnAt - now))}`
      : "";
  sun.position.set(-30, 55, 20);
  sun.target.position.set(0, 0, 0);
  sun.target.updateMatrixWorld();
  radar.update(
    now,
    player.inLobby && !player.spectating ? "training" : roundState.mapId,
    [...latestPlayers, ...[...remotes.values()].map((r) => r.state)],
    shown,
    watching,
  );
  abilityVFX.update(now);
  mainMenu.update(player, latestPlayers);
  if (mainMenu.isOpen()) mainMenu.render(now);
  else graphics.render(now);
}
requestAnimationFrame(frame);
