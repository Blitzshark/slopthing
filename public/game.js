import { createCrates } from "./crates.js";
import { MOVE_STEP, replayMovement } from "./prediction.js";
import { canSpectate, selectSpectator } from "./spectator.js";
import { createBindings } from "./controls.js";
import { createRenderer } from "./render.js";
import {
  WEAPONS,
  MODES,
  VERSION,
  weaponById,
  move,
  clamp,
  collides,
  TEAM_COLORS,
} from "./shared.js";
import { voiceChat } from "./voice.js";
const $ = (s) => document.querySelector(s),
  keys = new Set(),
  latchedKeys = new Set(),
  canvas = $("#world");
let graphics;
try {
  graphics = createRenderer(canvas);
} catch (e) {
  $("#match-info").textContent =
    "WebGL is required. Enable hardware acceleration and reload.";
  throw e;
}
let socket,
  selfId = null,
  state = null,
  self = null,
  local = { x: 0, y: 0, z: 0, vx: 0, vz: 0, vy: 0, grounded: true },
  yaw = 0,
  pitch = 0,
  connected = false,
  entered = false,
  chosenMode = "tdm",
  offset = 0,
  latency = 0,
  spawnSerial = 0,
  lastFrame = performance.now(),
  physicsTime = 0,
  previousLocal = { x: 0, y: 0, z: 0 },
  viewOffsetX = 0,
  viewOffsetY = 0,
  viewOffsetZ = 0,
  pendingInputs = [],
  inputSequence = 0,
  simulationTime = 0,
  fire = false,
  aim = false,
  drag = false,
  account = null,
  registering = false,
  lastEvent = 0,
  noticeTimer,
  hitTimer,
  unread = 0,
  invite = null,
  selectedModeButton = null,
  lastSlotKey = "",
  lastPredicted = 0,
  joinPending = false,
  lastHealth = 100,
  friendRefresh = 0,
  audio = null,
  noiseBuffer = null,
  footNoise = null,
  stepDistance = 0,
  stepGrounded = true;
let spectateId = null,
  spectateMode = "third";
function spectator(step = 0) {
  const target = selectSpectator(state, self, spectateId, step);
  spectateId = target?.id || null;
  return { target, mode: spectateMode };
}
function cycleSpectator(step) {
  if (canSpectate(state, self)) spectator(step);
}
function toggleSpectatorCamera() {
  if (canSpectate(state, self))
    spectateMode = spectateMode === "first" ? "third" : "first";
}
$("#spectate-prev").onclick = () => cycleSpectator(-1);
$("#spectate-next").onclick = () => cycleSpectator(1);
$("#spectate-camera").onclick = toggleSpectatorCamera;
let settings = { sensitivity: 1, volume: 0.4, mouseFree: false };
try {
  settings = {
    ...settings,
    ...JSON.parse(localStorage.getItem("placeholder-arena-settings") || "{}"),
  };
} catch {}
const bindings = createBindings($("#bindings-list"));
$("#reset-bindings").onclick = () => bindings.reset();
const send = (m) => {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(m));
};
function notify(text) {
  $("#notice").textContent = text;
  $("#notice").hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => ($("#notice").hidden = true), 4500);
}
function pause() {
  keys.clear();
  latchedKeys.clear();
  fire = false;
  aim = false;
  document.exitPointerLock?.();
}
function open(id) {
  pause();
  if (!$("#" + id).open) $("#" + id).showModal();
  if (id === "friends") refreshFriends();
  if (id === "scoreboard") scoreboard();
}
function sound(kind = "shot", weapon = "revolver", gain = 1) {
  if (!audio || settings.volume <= 0) return;
  try {
    const t = audio.currentTime,
      w = weaponById(weapon);
    if (audio.state === "suspended") audio.resume();
    if (kind === "hit") {
      const o = audio.createOscillator(),
        g = audio.createGain();
      o.frequency.setValueAtTime(1000, t);
      g.gain.setValueAtTime(settings.volume * 0.07 * gain, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      o.connect(g);
      g.connect(audio.destination);
      o.start();
      o.stop(t + 0.06);
      o.onended = () => {
        o.disconnect();
        g.disconnect();
      };
      return;
    }
    if (!noiseBuffer) {
      noiseBuffer = audio.createBuffer(
        1,
        audio.sampleRate * 0.4,
        audio.sampleRate,
      );
      const channel = noiseBuffer.getChannelData(0);
      for (let i = 0; i < channel.length; i++)
        channel[i] =
          (Math.random() * 2 - 1) * Math.exp((-i / channel.length) * 4);
    }
    const source = audio.createBufferSource(),
      filter = audio.createBiquadFilter(),
      volume = audio.createGain();
    source.buffer = noiseBuffer;
    filter.type = kind === "boom" ? "lowpass" : "bandpass";
    filter.frequency.value =
      kind === "boom"
        ? 650
        : w.type === "projectile"
          ? 1200
          : w.id === "sniper"
            ? 1800
            : 2600;
    filter.Q.value = 0.7;
    volume.gain.setValueAtTime(
      settings.volume * (kind === "boom" ? 0.7 : 0.38) * gain,
      t,
    );
    volume.gain.exponentialRampToValueAtTime(
      0.0001,
      t + (kind === "boom" ? 0.38 : 0.16),
    );
    source.connect(filter);
    filter.connect(volume);
    volume.connect(audio.destination);
    source.start();
    source.stop(t + 0.4);
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      volume.disconnect();
    };
    const body = audio.createOscillator(),
      bodyGain = audio.createGain();
    body.type = "sine";
    body.frequency.setValueAtTime(
      kind === "boom"
        ? 65
        : w.id === "sniper"
          ? 95
          : w.type === "projectile"
            ? 110
            : 145,
      t,
    );
    body.frequency.exponentialRampToValueAtTime(35, t + 0.18);
    bodyGain.gain.setValueAtTime(settings.volume * 0.2 * gain, t);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    body.connect(bodyGain);
    bodyGain.connect(audio.destination);
    body.start();
    body.stop(t + 0.21);
    body.onended = () => {
      body.disconnect();
      bodyGain.disconnect();
    };
  } catch {}
}
const crates = createCrates({ api, open });
function footSound(landing = false) {
  if (!audio || settings.volume <= 0) return;
  footNoise ||= (() => {
    const b = audio.createBuffer(
        1,
        Math.floor(audio.sampleRate * 0.09),
        audio.sampleRate,
      ),
      v = b.getChannelData(0);
    for (let i = 0; i < v.length; i++)
      v[i] = (Math.random() * 2 - 1) * Math.exp((-i / v.length) * 8);
    return b;
  })();
  const source = audio.createBufferSource(),
    filter = audio.createBiquadFilter(),
    volume = audio.createGain(),
    now = audio.currentTime;
  source.buffer = footNoise;
  filter.type = "lowpass";
  filter.frequency.value = landing ? 260 : 430;
  volume.gain.setValueAtTime(settings.volume * (landing ? 0.1 : 0.065), now);
  volume.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
  source.connect(filter);
  filter.connect(volume);
  volume.connect(audio.destination);
  source.start();
  source.onended = () => {
    source.disconnect();
    filter.disconnect();
    volume.disconnect();
  };
}
async function play() {
  if (!connected) return;
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    await audio.resume();
  } catch {}
  $("#menu").hidden = true;
  entered = true;
  document.body.classList.add("playing");
  $("#hud").hidden = false;
  if (!self?.active) {
    joinPending = true;
    send({ type: "join", mode: chosenMode });
    send({ type: "vote", mode: chosenMode });
  }
  if (!settings.mouseFree) {
    try {
      await canvas.requestPointerLock();
    } catch {
      notify(
        "Click the arena to capture the mouse, or enable Free mouse in Settings.",
      );
    }
  }
}
$("#play").onclick = play;
$("#menu-button").onclick = () => {
  pause();
  $("#menu").hidden = false;
  $("#play").textContent = self?.active ? "RESUME MATCH" : "JOIN MATCH";
};
$("#friends-button").onclick = () => open("friends");
$("#account-button").onclick = () => open("account");
$("#settings-button").onclick = () => open("settings");
$("#score-button").onclick = () => open("scoreboard");
document
  .querySelectorAll("[data-close]")
  .forEach((b) => (b.onclick = () => b.closest("dialog").close()));
for (const mode of MODES) {
  const b = document.createElement("button");
  b.className = "mode-card" + (mode.id === chosenMode ? " selected" : "");
  b.dataset.mode = mode.id;
  const name = document.createElement("span");
  name.textContent = mode.name;
  const detail = document.createElement("small");
  detail.textContent = mode.goal;
  b.append(name, detail);
  b.onclick = () => {
    chosenMode = mode.id;
    document
      .querySelectorAll(".mode-card")
      .forEach((q) => q.classList.toggle("selected", q === b));
  };
  $("#mode-options").append(b);
  const vote = document.createElement("button");
  vote.textContent = mode.short;
  vote.onclick = () => send({ type: "vote", mode: mode.id });
  $("#mode-votes").append(vote);
}
$("#sensitivity").value = settings.sensitivity;
$("#sound-volume").value = settings.volume;
$("#mouse-free").checked = settings.mouseFree;
$("#version-label").textContent =
  `v${VERSION} · Random loadouts. Original arenas. Server-run combat.`;
function saveSettings() {
  settings = {
    sensitivity: Number($("#sensitivity").value),
    volume: Number($("#sound-volume").value),
    mouseFree: $("#mouse-free").checked,
  };
  try {
    localStorage.setItem(
      "placeholder-arena-settings",
      JSON.stringify(settings),
    );
  } catch {}
}
for (const id of ["sensitivity", "sound-volume", "mouse-free"])
  $("#" + id).oninput = saveSettings;
$("#reload-latest").onclick = async () => {
  try {
    const d = await api("/api/version");
    location.href = "/?v=" + encodeURIComponent(d.version);
  } catch (e) {
    notify(e.message);
  }
};
async function api(path, body) {
  const r = await fetch(
    path,
    body === undefined
      ? { cache: "no-store" }
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
  );
  const data = await r.json();
  if (!r.ok) throw Error(data.error || "Request failed.");
  return data;
}
function accountUI(value) {
  account = value;
  $("#account-button").textContent = value?.username || "Sign in";
  $("#signed-in").hidden = !value;
  $("#account-form").hidden = !!value;
  $("#auth-switch").hidden = !!value;
  $("#account-title").textContent = value
    ? "Your account"
    : registering
      ? "Create account"
      : "Sign in";
  if (value) {
    $("#account-name").textContent = `Signed in as ${value.username}`;
    $("#rename-status").textContent =
      `Username changes unlock ${new Date(value.renameAvailableAt).toLocaleDateString()}.`;
  }
}
$("#auth-switch").onclick = () => {
  registering = !registering;
  $("#account-form").action = registering ? "/api/register" : "/api/login";
  $("#account-form").elements.password.autocomplete = registering
    ? "new-password"
    : "current-password";
  $("#auth-submit").textContent = registering ? "Create account" : "Sign in";
  $("#auth-switch").textContent = registering
    ? "Already have an account? Sign in"
    : "Create an account";
  accountUI(null);
};
$("#account-form").onsubmit = async (e) => {
  e.preventDefault();
  const form = e.currentTarget,
    button = $("#auth-submit");
  button.disabled = true;
  try {
    const password = form.elements.password.value,
      data = await api(registering ? "/api/register" : "/api/login", {
        username: form.elements.username.value,
        password,
      });
    if (window.PasswordCredential && navigator.credentials) {
      try {
        navigator.credentials
          .store(
            new PasswordCredential({ id: data.account.username, password }),
          )
          .catch(() => {});
      } catch {}
    }
    accountUI(data.account);
    form.reset();
    $("#auth-status").textContent = "";
    $("#account").close();
    notify(`Signed in as ${data.account.username}.`);
    socket?.close(1000, "Account updated");
  } catch (e) {
    $("#auth-status").textContent = e.message;
  } finally {
    button.disabled = false;
  }
};
$("#rename-form").onsubmit = async (e) => {
  e.preventDefault();
  try {
    const d = await api("/api/rename", {
      username: e.currentTarget.elements.username.value,
    });
    accountUI(d.account);
    notify("Username updated.");
  } catch (e) {
    $("#rename-status").textContent = e.message;
  }
};
$("#logout").onclick = async () => {
  try {
    await api("/api/logout", {});
    accountUI(null);
    $("#account").close();
    socket?.close(1000, "Signed out");
  } catch (e) {
    notify(e.message);
  }
};
function personRow(name, detail, actions = []) {
  const row = document.createElement("div");
  row.className = "person-row";
  const label = document.createElement("span");
  label.textContent = name;
  const small = document.createElement("small");
  small.textContent = detail;
  label.append(small);
  row.append(label);
  for (const [title, fn] of actions) {
    const b = document.createElement("button");
    b.textContent = title;
    b.onclick = fn;
    row.append(b);
  }
  return row;
}
async function friendAction(action, value) {
  try {
    await api("/api/friends", { action, value });
    await refreshFriends();
  } catch (e) {
    $("#friend-status").textContent = e.message;
  }
}
async function refreshFriends() {
  friendRefresh = performance.now();
  const online = (state?.online || []).filter((p) => p.id !== selfId);
  $("#online-list").replaceChildren();
  for (const p of online)
    $("#online-list").append(
      personRow(
        p.username,
        p.team
          ? `${p.team.toUpperCase()} TEAM${p.squad ? " · IN A SQUAD" : ""}`
          : "In the lobby",
        [["Invite", () => send({ type: "invite", id: p.id })]],
      ),
    );
  if (!online.length)
    $("#online-list").textContent =
      "Other players appear here as they join. Share this page to play together.";
  $("#friend-list").replaceChildren();
  $("#friend-requests").replaceChildren();
  if (!account) {
    $("#friend-list").textContent =
      "Sign in to add and save friends. Guest squad invites still work.";
    return;
  }
  try {
    const d = await api("/api/friends");
    for (const p of d.incoming)
      $("#friend-requests").append(
        personRow(p.username, "Wants to be your friend", [
          ["Accept", () => friendAction("accept", p.id)],
          ["Decline", () => friendAction("decline", p.id)],
        ]),
      );
    for (const p of d.outgoing)
      $("#friend-requests").append(
        personRow(p.username, "Friend request sent", [
          ["Cancel", () => friendAction("remove", p.id)],
        ]),
      );
    for (const friend of d.friends) {
      const p = online.find((p) => p.accountId === friend.id);
      $("#friend-list").append(
        personRow(friend.username, p ? "Online in this arena" : "Offline", [
          [
            p ? "Invite" : "Remove",
            () =>
              p
                ? send({ type: "invite", id: p.id })
                : friendAction("remove", friend.id),
          ],
          ...(p ? [["Remove", () => friendAction("remove", friend.id)]] : []),
        ]),
      );
    }
    if (!d.friends.length)
      $("#friend-list").textContent =
        "No friends yet. Add someone by username above.";
  } catch (e) {
    $("#friend-status").textContent = e.message;
  }
}
$("#friend-form").onsubmit = async (e) => {
  e.preventDefault();
  if (!account) {
    $("#friend-status").textContent = "Sign in to save friends.";
    return;
  }
  await friendAction("request", e.currentTarget.elements.username.value);
};
$("#squad-leave").onclick = () => send({ type: "squad-leave" });
function replyInvite(accept) {
  if (invite) send({ type: "invite-reply", id: invite.id, accept });
  invite = null;
  $("#invitation").hidden = true;
}
$("#invite-accept").onclick = () => replyInvite(true);
$("#invite-decline").onclick = () => replyInvite(false);
function markRead() {
  if (
    !$("#chat-panel").hidden &&
    document.visibilityState === "visible" &&
    document.hasFocus()
  ) {
    unread = 0;
    $("#unread").hidden = true;
  }
}
$("#chat-toggle").onclick = () => {
  pause();
  $("#chat-panel").hidden = !$("#chat-panel").hidden;
  if (!$("#chat-panel").hidden) {
    $("#chat-input").focus();
    $("#messages").scrollTop = $("#messages").scrollHeight;
    markRead();
  }
};
$("#chat-close").onclick = () => ($("#chat-panel").hidden = true);
addEventListener("focus", markRead);
document.addEventListener("visibilitychange", markRead);
$("#chat-form").onsubmit = (e) => {
  e.preventDefault();
  const text = $("#chat-input").value.trim();
  if (text) send({ type: "chat", text });
  $("#chat-input").value = "";
};
const voice = voiceChat({
  send,
  sendAudio: (data) => {
    if (socket?.readyState === WebSocket.OPEN && socket.bufferedAmount < 8192)
      socket.send(data);
  },
  notify,
  onStatus: (text) => {
    const name = text ? "Mic on" : "Mic off";
    if (!$("#voice").textContent.startsWith(name)) {
      $("#voice").textContent = name;
      const k = document.createElement("kbd");
      k.textContent = bindings.label("voice");
      $("#voice").append(k);
    }
    $("#voice-status").textContent = text;
  },
});
$("#voice").onclick = () => voice.toggle();
function chat(m) {
  const line = document.createElement("p"),
    name = document.createElement("strong");
  name.textContent = m.name + ": ";
  line.append(name, document.createTextNode(m.text));
  const box = $("#messages"),
    bottom = box.scrollTop + box.clientHeight >= box.scrollHeight - 20;
  box.append(line);
  while (box.children.length > 100) box.firstChild.remove();
  if (bottom) box.scrollTop = box.scrollHeight;
  if (
    m.id !== selfId &&
    ($("#chat-panel").hidden ||
      document.visibilityState !== "visible" ||
      !document.hasFocus())
  ) {
    unread++;
    $("#unread").textContent = unread > 99 ? "99+" : String(unread);
    $("#unread").hidden = false;
  }
}
function scoreboard() {
  if (!state) return;
  $("#score-teams").replaceChildren();
  for (const team of ["red", "blue"]) {
    const div = document.createElement("section");
    div.className = "score-team " + team;
    const h = document.createElement("h3");
    h.textContent = team.toUpperCase() + " TEAM";
    div.append(h);
    const heading = document.createElement("div");
    heading.className = "score-row";
    for (const t of ["PLAYER", "K", "D"]) {
      const s = document.createElement("small");
      s.textContent = t;
      heading.append(s);
    }
    div.append(heading);
    for (const p of state.players
      .filter((p) => p.team === team)
      .sort((a, b) => b.kills - a.kills)) {
      const row = document.createElement("div");
      row.className = "score-row" + (p.id === selfId ? " me" : "");
      for (const text of [
        p.username + (p.bot ? " · BOT" : p.squad ? " · SQUAD" : ""),
        p.kills,
        p.deaths,
      ]) {
        const s = document.createElement("span");
        s.textContent = text;
        row.append(s);
      }
      div.append(row);
    }
    $("#score-teams").append(div);
  }
}
function killfeed(e) {
  const line = document.createElement("div");
  line.className = "kill-line" + (e.killerId === selfId ? " mine" : "");
  const killer = document.createElement("b");
  killer.textContent = e.killer;
  const type = document.createElement("small");
  type.textContent =
    weaponById(e.weaponId).kind === "book"
      ? "wrote about"
      : "→ " + e.weapon + " →";
  line.append(killer, type, document.createTextNode(e.victim));
  $("#killfeed").prepend(line);
  while ($("#killfeed").children.length > 5) $("#killfeed").lastChild.remove();
  setTimeout(() => line.remove(), 6500);
  if (e.victimId === selfId) {
    $("#death-title").textContent = `Eliminated by ${e.killer}`;
    lastHealth = 0;
  }
  if (e.killerId === selfId) {
    sound("hit");
    notify(`Eliminated ${e.victim} · +100`);
  }
}
function connect() {
  socket = new WebSocket(
    `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/multiplayer`,
  );
  socket.binaryType = "arraybuffer";
  socket.onmessage = (e) => {
    if (e.data instanceof ArrayBuffer) {
      voice.receive(e.data);
      return;
    }
    const m = JSON.parse(e.data);
    if (m.type === "welcome") {
      selfId = m.id;
      spawnSerial = 0;
      pendingInputs = [];
      inputSequence = 0;
      connected = true;
      $("#play").disabled = false;
      $("#play").textContent = entered ? "REJOIN MATCH" : "JOIN MATCH";
      accountUI(m.account);
      voice.reconnect();
      if (entered) {
        joinPending = true;
        send({ type: "join", mode: chosenMode });
      }
    } else if (m.type === "state") {
      state = m;
      self = m.self;
      const clockTarget = m.time - Date.now();
      offset += (clockTarget - offset) * 0.12;
      if (self.active) {
        if (joinPending) {
          joinPending = false;
          entered = true;
          $("#menu").hidden = true;
          document.body.classList.add("playing");
          $("#hud").hidden = false;
        }
        if (self.spawnSerial !== spawnSerial) {
          spawnSerial = self.spawnSerial;
          viewOffsetX = viewOffsetY = viewOffsetZ = physicsTime = 0;
          pendingInputs = [];
          simulationTime = self.simulationTime || m.time;
          local = {
            x: self.x,
            y: self.y,
            z: self.z,
            vx: 0,
            vz: 0,
            vy: 0,
            grounded: true,
          };
          previousLocal = { x: local.x, y: local.y, z: local.z };
          yaw = self.yaw;
          pitch = 0;
          lastHealth = self.hp;
          lastSlotKey = "";
        } else if (self.motion) {
          const before = { x: local.x, y: local.y, z: local.z };
          pendingInputs = pendingInputs.filter(
            (c) => c.seq > (self.lastProcessedInput || 0),
          );
          const replay = self.rideRocket
            ? {
                state: self.motion,
                previous: self.previousPosition || self.motion,
                time:
                  (self.simulationTime || m.time) +
                  pendingInputs.length * MOVE_STEP * 1000,
              }
            : replayMovement(
                self.motion,
                self.simulationTime || m.time,
                pendingInputs,
                graphics.getMap(),
                self.timeScale || 1,
                self.previousPosition,
              );
          local = { ...local, ...replay.state };
          previousLocal = replay.previous;
          simulationTime = replay.time;
          if (
            Math.hypot(
              before.x - local.x,
              before.y - local.y,
              before.z - local.z,
            ) > 5
          ) {
            viewOffsetX = viewOffsetY = viewOffsetZ = 0;
            previousLocal = { x: local.x, y: local.y, z: local.z };
          } else {
            viewOffsetX += before.x - local.x;
            viewOffsetY += before.y - local.y;
            viewOffsetZ += before.z - local.z;
          }
        }
        if (self.hp < lastHealth) {
          $("#damage-vignette").style.opacity = String(
            Math.min(0.8, (lastHealth - self.hp) / 50),
          );
          setTimeout(() => ($("#damage-vignette").style.opacity = "0"), 180);
        }
        lastHealth = self.hp;
      }
      graphics.ingest(m, selfId);
      voice.sync(m.players, selfId);
      for (const event of m.events || []) {
        if (event.eventId <= lastEvent) continue;
        lastEvent = event.eventId;
        graphics.event(event, self);
        if (event.type === "kill") killfeed(event);
        if (event.type === "tracer" && event.owner === selfId && event.hit) {
          $("#hitmarker").hidden = false;
          clearTimeout(hitTimer);
          hitTimer = setTimeout(() => ($("#hitmarker").hidden = true), 130);
          sound("hit");
        }
        if (
          event.type === "blast" &&
          Math.hypot(event.x - local.x, event.z - local.z) < 45
        )
          sound("boom", event.weapon, 0.7);
        if (event.type === "shot" && event.id === selfId)
          sound("shot", event.weapon);
        if (event.type === "shot" && event.id !== selfId) {
          const p = m.players.find((p) => p.id === event.id);
          if (p) {
            const d = Math.hypot(p.x - local.x, p.z - local.z);
            if (d < 45) sound("shot", event.weapon, (1 - d / 45) * 0.45);
          }
        }

        if (event.type === "pickup" && event.id === selfId)
          notify(`Picked up ${weaponById(event.weapon).name}.`);
      }
      updateHud();
      if ($("#scoreboard").open) scoreboard();
      if ($("#friends").open && performance.now() - friendRefresh > 3000)
        refreshFriends();
    } else if (m.type === "notice") notify(m.text);
    else if (m.type === "pong") {
      latency = performance.now() - m.sent;
    } else if (m.type === "chat") chat(m);
    else if (m.type === "invite") {
      invite = m;
      $("#invite-text").textContent =
        `${m.name} wants you in their squad. Y accepts, N declines.`;
      $("#invitation").hidden = false;
    }
  };
  socket.onclose = () => {
    connected = false;
    pause();
    $("#connection").textContent = "RECONNECTING";
    $("#play").disabled = true;
    voice.reconnect();
    setTimeout(connect, 1000);
  };
  socket.onerror = () =>
    ($("#match-info").textContent = "Unable to reach the arena. Reconnecting…");
}
function input() {
  const allowed =
    entered &&
    connected &&
    self?.hp > 0 &&
    state?.phase === "active" &&
    $("#menu").hidden &&
    !document.querySelector("dialog[open]") &&
    !document.activeElement?.matches("input,textarea") &&
    document.visibilityState === "visible" &&
    document.hasFocus();
  return {
    yaw,
    pitch,
    forward: allowed && bindings.down("forward", keys),
    backward: allowed && bindings.down("backward", keys),
    left: allowed && bindings.down("left", keys),
    right: allowed && bindings.down("right", keys),
    jump: allowed && (bindings.down("jump", keys) || latchedKeys.has("jump")),
    sprint: allowed && bindings.down("sprint", keys) && !fire && !aim,
    crouch:
      allowed && (bindings.down("crouch", keys) || latchedKeys.has("crouch")),
    aim: allowed && aim,
    fire: allowed && fire,
  };
}
setInterval(() => {
  if (connected && (!self?.active || document.hidden))
    send({ type: "input", ...input() });
}, 1000 / 30);
setInterval(() => {
  if (connected) send({ type: "ping", sent: performance.now() });
}, 2000);
document.addEventListener(
  "pointerdown",
  (e) => bindings.capturePointer(e),
  true,
);
function beginFire() {
  fire = true;
  graphics.view.cancelInspect();
  if (input().fire) send({ type: "shoot", yaw, pitch });
}
document.addEventListener("keydown", (e) => {
  if (bindings.capture(e)) return;
  if (e.target.matches("input,textarea,select")) return;
  if (e.code === "Escape") {
    if (document.querySelector("dialog[open]")) return;
    pause();
    $("#menu").hidden = !$("#menu").hidden;
    $("#play").textContent = self?.active ? "RESUME MATCH" : "JOIN MATCH";
    return;
  }
  if (e.code === "KeyY" && invite) {
    replyInvite(true);
    return;
  }
  if (e.code === "KeyN" && invite) {
    replyInvite(false);
    return;
  }
  const action = bindings.action(e.code);
  if (action === "scoreboard" && $("#scoreboard").open) {
    e.preventDefault();
    $("#scoreboard").close();
    return;
  }
  if (document.querySelector("dialog[open]")) return;
  if (e.repeat) return;
  if (
    [
      "fire",
      "reload",
      "inspect",
      "scope",
      "special",
      "ultimate",
      "pickup",
      "slot1",
      "slot2",
    ].includes(action) &&
    (!self?.active || !$("#menu").hidden)
  )
    return;
  const actions = {
    fire: beginFire,
    spectatePrevious: () => cycleSpectator(-1),
    spectateNext: () => cycleSpectator(1),
    spectateCamera: toggleSpectatorCamera,
    friends: () => open("friends"),
    scoreboard: () => open("scoreboard"),
    voice: () => voice.toggle(),
    chat: () => $("#chat-toggle").click(),
    reload: () => {
      graphics.view.cancelInspect();
      send({ type: "reload" });
    },
    inspect: () => graphics.view.inspect(),
    scope: () => {
      aim = !aim;
      graphics.view.cancelInspect();
    },
    special: () => {
      graphics.view.cancelInspect();
      send({ type: "special" });
    },
    ultimate: () => {
      graphics.view.cancelInspect();
      send({ type: "ultimate" });
    },
    pickup: () => send({ type: "pickup" }),
    slot1: () => send({ type: "slot", slot: 0 }),
    slot2: () => send({ type: "slot", slot: 1 }),
  };
  if (action && actions[action]) {
    e.preventDefault();
    actions[action]();
    return;
  }
  if (e.code === "F1") {
    e.preventDefault();
    open("settings");
    return;
  }
  if (action) {
    e.preventDefault();
    keys.add(e.code);
    if (
      (action === "jump" || action === "crouch") &&
      self?.hp > 0 &&
      $("#menu").hidden
    )
      latchedKeys.add(action);
  }
});
document.addEventListener("keyup", (e) => {
  keys.delete(e.code);
  if (e.code === bindings.code("fire")) fire = false;
  if (connected) send({ type: "input", ...input() });
});
addEventListener("blur", () => {
  keys.clear();
  latchedKeys.clear();
  fire = false;
  aim = false;
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    keys.clear();
    latchedKeys.clear();
    fire = false;
    aim = false;
  }
});
document.addEventListener("pointerlockchange", () => {
  if (document.pointerLockElement !== canvas) {
    keys.clear();
    latchedKeys.clear();
    fire = false;
    aim = false;
  }
});
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
canvas.addEventListener("pointerdown", (e) => {
  if (!entered) return;
  if (document.pointerLockElement !== canvas && !settings.mouseFree) {
    canvas.requestPointerLock().catch(() => {});
    return;
  }
  if (canSpectate(state, self)) {
    if (e.button === 0) cycleSpectator(1);
    if (e.button === 2) toggleSpectatorCamera();
    return;
  }
  const code = "Mouse" + e.button,
    action = bindings.action(code);
  if (action) e.preventDefault();
  if (action === "fire") beginFire();
  else if (action)
    canvas.dispatchEvent(new KeyboardEvent("keydown", { code, bubbles: true }));
  if (e.button === 2) {
    if (!action) aim = true;
    drag = settings.mouseFree;
    if (settings.mouseFree && !document.pointerLockElement)
      canvas.setPointerCapture?.(e.pointerId);
  }
});
addEventListener("pointerup", (e) => {
  const code = "Mouse" + e.button;
  keys.delete(code);
  if (code === bindings.code("fire")) {
    fire = false;
    send({ type: "input", ...input() });
  }
  if (e.button === 2) {
    aim = false;
    drag = false;
  }
});
addEventListener("mousemove", (e) => {
  if (document.pointerLockElement === canvas || drag) {
    yaw -= e.movementX * 0.0022 * settings.sensitivity;
    pitch = clamp(
      pitch - e.movementY * 0.0022 * settings.sensitivity,
      -1.45,
      1.45,
    );
  }
});
canvas.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    if (canSpectate(state, self)) cycleSpectator(e.deltaY > 0 ? 1 : -1);
    else if (self?.inventory?.length)
      send({ type: "slot", slot: (self.slot + 1) % 2 });
  },
  { passive: false },
);
function updateHud() {
  if (!state) return;
  const now = Date.now() + offset,
    mode = MODES.find((m) => m.id === state.mode);
  $("#connection").textContent =
    `${state.online.length} ONLINE · ${Math.round(latency)} MS`;
  $("#match-info").textContent =
    `${state.map.name} / ${mode.name} · ${state.phase === "waiting" ? "Your mode choice starts the first match." : "Mode selection also votes for the next match."}`;
  $("#red-score").textContent = state.scores.red;
  $("#blue-score").textContent = state.scores.blue;
  $("#mode-name").textContent = mode.name.toUpperCase();
  $("#map-name").textContent = state.map.name;
  const seconds = Math.max(0, Math.ceil((state.ends - now) / 1000));
  $("#match-time").textContent =
    `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  $("#announcement").hidden = state.phase !== "countdown" || !self?.active;
  $("#announcement").textContent =
    `${Math.max(1, Math.ceil((state.starts - now) / 1000))}`;
  $("#objectives").replaceChildren();
  if (state.mode === "frontlines" || state.mode === "secure")
    for (const [i, z] of state.zones.entries()) {
      const d = document.createElement("div");
      d.className =
        "zone" +
        (state.mode === "frontlines" && i === state.front ? " active" : "") +
        (z.contested ? " contested" : "");
      const fill = document.createElement("i");
      fill.style.background =
        z.progress > 0 ? TEAM_COLORS.red : TEAM_COLORS.blue;
      fill.style.transform = `scaleX(${Math.abs(z.progress)})`;
      const name = document.createElement("span");
      name.textContent = z.id;
      if (z.owner) name.style.color = TEAM_COLORS[z.owner];
      d.append(fill, name);
      $("#objectives").append(d);
    }
  $("#friends-button kbd").textContent = bindings.label("friends");
  $(".controls-note").textContent =
    `${bindings.label("fire")} fire · ${bindings.label("forward")}${bindings.label("left")}${bindings.label("backward")}${bindings.label("right")} move · ${bindings.label("sprint")} sprint · ${bindings.label("crouch")} crouch / slide · ${bindings.label("jump")} jump
${bindings.label("reload")} reload · ${bindings.label("scope")} scope · ${bindings.label("special")} ability · ${bindings.label("ultimate")} ultimate · ${bindings.label("inspect")} inspect
Change controls in Settings`;
  if (!self?.active) return;
  const item = self.inventory?.[self.slot],
    w = weaponById(item?.id);
  $("#health").textContent = Math.max(0, self.hp);
  $("#health-fill").style.width = Math.max(0, self.hp) + "%";
  $("#team-label").textContent =
    self.team.toUpperCase() + " TEAM" + (self.squad ? " · SQUAD" : "");
  $("#team-label").style.color = TEAM_COLORS[self.team];
  document.body.classList.toggle("low-health", self.hp < 30);
  $("#score-button kbd").textContent = bindings.label("scoreboard");
  $("#chat-toggle kbd").textContent = bindings.label("chat");
  $("#health-status").textContent =
    now < self.protectedUntil
      ? "SPAWN PROTECTION · FIRING ENDS IT"
      : now < self.stunnedUntil
        ? "SLIPPED"
        : self.hp < 100
          ? "HEALTH REGENERATION AFTER 6.5 SECONDS"
          : "READY";
  $("#weapon-name").textContent = w.name;
  $("#ammo").textContent = w.mag ? String(item?.ammo ?? 0) : "∞";
  const total = document.createElement("small");
  total.textContent = w.mag ? " / " + w.mag : " MELEE";
  $("#ammo").append(total);
  const key =
    self.inventory.map((w) => w.id).join(":") +
    ":" +
    self.slot +
    ":" +
    bindings.label("special");
  if (lastSlotKey !== key) {
    lastSlotKey = key;
    $("#loadout").replaceChildren();
    self.inventory.forEach((item, i) => {
      const w = weaponById(item.id),
        b = document.createElement("button");
      b.className = "slot" + (i === self.slot ? " active" : "");
      const n = document.createElement("span");
      n.className = "slot-index";
      n.textContent = i + 1;
      const text = document.createElement("span"),
        name = document.createElement("strong"),
        detail = document.createElement("small");
      name.textContent = w.name;
      detail.textContent = `${w.mag} rounds · ${bindings.label("special")} ${w.special}`;
      text.append(name, detail);
      b.append(n, text);
      b.onclick = () => send({ type: "slot", slot: i });
      $("#loadout").append(b);
    });
  }
  const watching = canSpectate(state, self),
    spec = spectator();
  document.body.classList.toggle("spectating", watching);
  $("#spectator").hidden = !watching;
  $("#spectate-name").textContent = spec.target
    ? spec.target.username
    : "No surviving teammates";
  $("#spectate-status").textContent = self.waitingRound
    ? "Waiting for the next round"
    : "Eliminated · Return next round";
  $("#spectate-health").textContent = spec.target
    ? `${spec.target.hp} HP`
    : "Waiting for round results";
  $("#spectate-camera").textContent =
    `${bindings.label("spectateCamera")} · ${spectateMode === "first" ? "First person" : "Third person"}`;
  $("#spectate-prev").textContent =
    `${bindings.label("spectatePrevious")} · Previous`;
  $("#spectate-next").textContent = `${bindings.label("spectateNext")} · Next`;
  $("#spectate-prev").disabled = $("#spectate-next").disabled = !spec.target;
  $("#respawn").hidden =
    state.mode === "classic" || self.hp > 0 || state.phase === "results";
  $("#respawn-timer").textContent =
    `Automatic respawn in ${Math.max(0, Math.ceil((self.respawnAt - now) / 1000))} seconds.`;
  $("#crosshair").hidden = self.hp <= 0;
  $("#round-results").hidden = state.phase !== "results";
  if (state.phase === "results") {
    $("#winner").textContent =
      state.winner === "draw"
        ? "DRAW"
        : state.winner.toUpperCase() + " TEAM WINS";
    $("#result-summary").textContent =
      `${self.kills} eliminations · ${self.deaths} deaths`;
    $("#next-round").textContent = `New arena in ${seconds}…`;
  }
  const near = state.pickups
    .filter((p) => Math.hypot(p.x - local.x, p.z - local.z) < 2.7)
    .sort(
      (a, b) =>
        Math.hypot(a.x - local.x, a.z - local.z) -
        Math.hypot(b.x - local.x, b.z - local.z),
    )[0];
  $("#pickup-hint").hidden = !near || self.hp <= 0;
  $("#pickup-hint").textContent = near
    ? `E — pick up ${weaponById(near.weapon).name} · replaces slot ${self.slot + 1}`
    : "";
  const ready = (self.ultimateCharge || 0) >= 100;
  $("#ultimate-fill").style.width = `${self.ultimateCharge || 0}%`;
  $("#ultimate-value").textContent = ready
    ? "READY"
    : Math.floor(self.ultimateCharge || 0) + "%";
  $("#ultimate-name").textContent = w.ultimate;
  const overwatch =
    w.id === "sniper" && self.sniperRounds > 0 && now < self.sniperUntil;
  const bananaSkin = w.id === "rpg" && self.skins?.rpg === "banana";
  $("#weapon-state").hidden = !overwatch && !bananaSkin;
  $("#weapon-state").classList.toggle("skin", bananaSkin);
  $("#weapon-state").textContent = overwatch
    ? `OVERWATCH · ${self.sniperRounds} SHOTS · ${Math.ceil((self.sniperUntil - now) / 1000)}s`
    : bananaSkin
      ? "BANANA BAZOOKA · EPIC RPG SKIN"
      : "";
  $("#scope-overlay").classList.toggle("overwatch", overwatch);
  $("#ultimate-key").textContent = bindings.label("ultimate");
  $("#ultimate-hud").classList.toggle("ready", ready);
  const cooldown = Math.max(
    0,
    Math.ceil(((self.specialUntil || 0) - now) / 1000),
  );
  $("#special-status").textContent =
    `${bindings.label("special")} · ${w.special}${self.slug && w.id === "shotgun" ? " · Slug ready" : self.breach && w.id === "shotgun" ? " · Breach shell ready" : self.overdriveUntil > now && w.id === "smg" ? " · Overdrive active" : self.focusUntil > now && w.id === "sniper" ? " · Active" : cooldown ? " · " + cooldown + "s" : " · Ready"}`;
  $("#stamina-fill").style.width = `${self.stamina ?? 100}%`;
  $("#stamina-value").textContent = Math.round(self.stamina ?? 100);
  $("#movement-status").textContent = self.rideRocket
    ? "ROCKET RIDE · JUMP TO DISMOUNT"
    : self.sliding
      ? "SLIDING"
      : self.sprinting
        ? "SPRINTING"
        : self.crouch
          ? "CROUCHING"
          : "";
  document.body.classList.toggle(
    "deadeye",
    state.slow?.owner === selfId && state.slow?.until > now,
  );
  document.body.classList.toggle(
    "time-slowed",
    state.slow?.owner !== selfId && state.slow?.until > now,
  );
  $("#slow-status").hidden = !(state.slow?.until > now);
  $("#slow-status").textContent =
    state.slow?.owner === selfId ? "DEADEYE ACTIVE" : "TIME SLOWED";
  $("#lock-status").hidden = !self.lockTarget;
  $("#lock-status").textContent = self.lockTarget ? "TARGET LOCKED" : "";

  $("#scope-overlay").classList.toggle("sniper", w.id === "sniper");
  $("#reload-label").textContent = item?.reloading
    ? "RELOADING…"
    : `${bindings.label("reload")} Reload · ${bindings.label("scope")} Scope · ${bindings.label("inspect")} Inspect`;
  $("#pickup-hint").textContent = near
    ? `${bindings.label("pickup")} — pick up ${weaponById(near.weapon).name} · replaces slot ${self.slot + 1}`
    : "";
}
let feature = 0;
setInterval(() => {
  const w = WEAPONS[feature++ % WEAPONS.length];
  $("#featured-name").textContent = w.name;
  $("#featured-description").textContent = w.description;
}, 5000);
function frame(now) {
  const frameMs = now - lastFrame;
  const simulationDelta = Math.min(0.15, frameMs / 1000);
  const dt = Math.min(0.05, simulationDelta);
  lastFrame = now;
  if (state && self?.active) {
    if (
      self.hp > 0 &&
      state.slow?.owner === selfId &&
      self.lockTarget &&
      self.inventory[self.slot]?.id === "revolver"
    ) {
      const target = state.players.find(
        (p) => p.id === self.lockTarget && p.hp > 0,
      );
      if (target) {
        const dx = target.x - local.x,
          dz = target.z - local.z,
          desired = Math.atan2(-dx, -dz),
          blend = 1 - Math.exp(-20 * dt);
        yaw +=
          Math.atan2(Math.sin(desired - yaw), Math.cos(desired - yaw)) * blend;
        pitch +=
          (Math.atan2(target.y + 1.15 - local.y - 1.58, Math.hypot(dx, dz)) -
            pitch) *
          blend;
      }
    }
    const controls = input();
    local.yaw = yaw;
    local.now = Date.now() + offset;
    if (self.hp > 0 && state.phase === "active") {
      if (!self.rideRocket) {
        physicsTime = Math.min(0.15, physicsTime + simulationDelta);
        while (physicsTime >= MOVE_STEP && pendingInputs.length < 120) {
          previousLocal = { x: local.x, y: local.y, z: local.z };
          const command = { ...controls, seq: ++inputSequence };
          pendingInputs.push(command);
          simulationTime += MOVE_STEP * 1000;
          local.now = simulationTime;
          move(
            local,
            command,
            graphics.getMap(),
            MOVE_STEP * (self.timeScale || 1),
          );
          send({ type: "input", ...command });
          latchedKeys.clear();
          physicsTime -= MOVE_STEP;
        }
      } else {
        physicsTime = Math.min(0.15, physicsTime + simulationDelta);
        while (physicsTime >= MOVE_STEP && pendingInputs.length < 120) {
          const command = { ...controls, seq: ++inputSequence };
          pendingInputs.push(command);
          simulationTime += MOVE_STEP * 1000;
          send({ type: "input", ...command });
          latchedKeys.clear();
          physicsTime -= MOVE_STEP;
        }
        const blend = 1 - Math.exp(-22 * dt);
        local.x += (self.x - local.x) * blend;
        local.y += (self.y - local.y) * blend;
        local.z += (self.z - local.z) * blend;
        viewOffsetX = viewOffsetY = viewOffsetZ = 0;
        previousLocal = { x: local.x, y: local.y, z: local.z };
      }
    } else previousLocal = { x: local.x, y: local.y, z: local.z };
  }
  if (self?.hp > 0 && state?.phase === "active") {
    const speed = Math.hypot(local.vx || 0, local.vz || 0);
    if (local.grounded && !stepGrounded) footSound(true);
    stepGrounded = local.grounded;
    if (local.grounded && !local.sliding && speed > 1 && !local.crouching) {
      stepDistance += speed * simulationDelta;
      if (stepDistance > (local.sprinting ? 2.2 : 1.8)) {
        stepDistance = 0;
        footSound();
      }
    } else stepDistance = 0;
  }
  const fraction = Math.min(1, physicsTime / MOVE_STEP),
    renderLocal = { ...local };
  for (const axis of ["x", "y", "z"])
    renderLocal[axis] =
      previousLocal[axis] + (local[axis] - previousLocal[axis]) * fraction;
  const settle = Math.exp(-14 * simulationDelta);
  viewOffsetX *= settle;
  viewOffsetY *= settle;
  viewOffsetZ *= settle;
  renderLocal.x += viewOffsetX;
  renderLocal.y += viewOffsetY;
  renderLocal.z += viewOffsetZ;
  graphics.render(dt, renderLocal, self, state, {
    yaw,
    pitch,
    aim,
    frameMs,
    now: Date.now() + offset,
    spectator: spectator(),
  });
  if (invite && Date.now() + offset > invite.expires) {
    invite = null;
    $("#invitation").hidden = true;
  }
  requestAnimationFrame(frame);
}
api("/api/me")
  .then((d) => accountUI(d.account))
  .catch(() => {})
  .finally(connect);
requestAnimationFrame(frame);
