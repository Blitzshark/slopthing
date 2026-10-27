import { createRenderer } from "./render.js";
import {
  WEAPONS,
  MODES,
  VERSION,
  weaponById,
  move,
  clamp,
  TEAM_COLORS,
} from "./shared.js";
import { voiceChat } from "./voice.js";
const $ = (s) => document.querySelector(s),
  keys = new Set(),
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
  audio = null;
let settings = { sensitivity: 1, volume: 0.4, mouseFree: false };
try {
  settings = {
    ...settings,
    ...JSON.parse(localStorage.getItem("placeholder-arena-settings") || "{}"),
  };
} catch {}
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
function sound(kind = "shot", weapon = "pistol", gain = 1) {
  if (!audio || settings.volume <= 0) return;
  try {
    if (audio.state === "suspended") audio.resume();
    const w = weaponById(weapon),
      osc = audio.createOscillator(),
      vol = audio.createGain(),
      t = audio.currentTime;
    osc.type =
      kind === "hit"
        ? "sine"
        : w.kind === "duck"
          ? "sawtooth"
          : w.kind === "book"
            ? "sine"
            : "triangle";
    const low =
      kind === "boom"
        ? 55
        : kind === "hit"
          ? 850
          : w.kind === "duck"
            ? 260
            : w.type === "melee"
              ? 130
              : 140 + (w.mag || 1) * 9;
    osc.frequency.setValueAtTime(low, t);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(25, low * 0.3),
      t + 0.13,
    );
    vol.gain.setValueAtTime(Math.min(0.3, settings.volume * 0.2 * gain), t);
    vol.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(vol);
    vol.connect(audio.destination);
    osc.start();
    osc.stop(t + 0.18);
    osc.onended = () => {
      osc.disconnect();
      vol.disconnect();
    };
  } catch {}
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
  $("#play").textContent = self?.active ? "RESUME MATCH" : "JOIN THE NONSENSE";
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
      k.textContent = "V";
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
    $("#death-title").textContent = e.quip;
    lastHealth = 0;
  }
  if (e.killerId === selfId) {
    sound("hit");
    notify(`+100 · ${e.victim} has filed a complaint.`);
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
      connected = true;
      $("#play").disabled = false;
      $("#play").textContent = entered ? "REJOIN MATCH" : "JOIN THE NONSENSE";
      accountUI(m.account);
      voice.reconnect();
      if (entered) {
        joinPending = true;
        send({ type: "join", mode: chosenMode });
      }
    } else if (m.type === "state") {
      state = m;
      self = m.self;
      offset = m.time - Date.now();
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
          local = {
            x: self.x,
            y: self.y,
            z: self.z,
            vx: 0,
            vz: 0,
            vy: 0,
            grounded: true,
          };
          yaw = self.yaw;
          pitch = 0;
          lastHealth = self.hp;
          lastSlotKey = "";
        } else if (Math.hypot(local.x - self.x, local.z - self.z) > 9) {
          Object.assign(local, {
            x: self.x,
            y: self.y,
            z: self.z,
            vx: 0,
            vz: 0,
            vy: self.vy,
            grounded: self.grounded,
          });
        } else {
          local.x += (self.x - local.x) * 0.16;
          local.z += (self.z - local.z) * 0.16;
          if (Math.abs(local.y - self.y) > 0.8) local.y = self.y;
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
        if (event.type === "shot" && event.id !== selfId) {
          const p = m.players.find((p) => p.id === event.id);
          if (p) {
            const d = Math.hypot(p.x - local.x, p.z - local.z);
            if (d < 45) sound("shot", event.weapon, (1 - d / 45) * 0.45);
          }
        }
        if (event.type === "slip" && event.id === selfId)
          notify("TACTICALLY OUTMANEUVERED BY FRUIT.");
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
    forward: allowed && (keys.has("KeyW") || keys.has("ArrowUp")),
    backward: allowed && (keys.has("KeyS") || keys.has("ArrowDown")),
    left: allowed && (keys.has("KeyA") || keys.has("ArrowLeft")),
    right: allowed && (keys.has("KeyD") || keys.has("ArrowRight")),
    jump: allowed && keys.has("Space"),
    sprint: allowed && (keys.has("ShiftLeft") || keys.has("ShiftRight")),
    crouch: allowed && (keys.has("ControlLeft") || keys.has("ControlRight")),
    fire: allowed && fire,
  };
}
setInterval(() => {
  if (connected) send({ type: "input", ...input() });
}, 1000 / 30);
setInterval(() => {
  if (connected) send({ type: "ping", sent: performance.now() });
}, 2000);
document.addEventListener("keydown", (e) => {
  if (e.target.matches("input,textarea,select")) return;
  if (e.code === "Escape") {
    if (document.querySelector("dialog[open]")) return;
    pause();
    $("#menu").hidden = !$("#menu").hidden;
    $("#play").textContent = self?.active
      ? "RESUME MATCH"
      : "JOIN THE NONSENSE";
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
  if (e.code === "Tab" && $("#scoreboard").open) {
    e.preventDefault();
    $("#scoreboard").close();
    return;
  }
  if (document.querySelector("dialog[open]")) return;
  if (e.code === "Tab") {
    e.preventDefault();
    open("scoreboard");
    return;
  }
  if (e.repeat) return;
  const actions = {
    KeyP: () => open("friends"),
    KeyL: () => open("account"),
    F1: () => open("settings"),
    KeyV: () => voice.toggle(),
    KeyT: () => $("#chat-toggle").click(),
    KeyR: () => send({ type: "reload" }),
    KeyF: () => {
      send({ type: "melee" });
      graphics.view.melee();
    },
    KeyE: () => send({ type: "pickup" }),
    Digit1: () => send({ type: "slot", slot: 0 }),
    Digit2: () => send({ type: "slot", slot: 1 }),
    Digit3: () => send({ type: "slot", slot: 2 }),
  };
  if (actions[e.code]) {
    e.preventDefault();
    actions[e.code]();
    return;
  }
  if (
    ["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(
      e.code,
    )
  )
    e.preventDefault();
  keys.add(e.code);
});
document.addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", () => {
  keys.clear();
  fire = false;
  aim = false;
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    keys.clear();
    fire = false;
    aim = false;
  }
});
document.addEventListener("pointerlockchange", () => {
  if (document.pointerLockElement !== canvas) {
    keys.clear();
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
  if (e.button === 0) fire = true;
  if (e.button === 2) {
    aim = true;
    drag = settings.mouseFree;
    canvas.setPointerCapture?.(e.pointerId);
  }
});
addEventListener("pointerup", (e) => {
  if (e.button === 0) fire = false;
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
    if (self?.inventory?.length)
      send({ type: "slot", slot: (self.slot + (e.deltaY > 0 ? 1 : 2)) % 3 });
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
  if (state.mode !== "tdm")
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
  if (!self?.active) return;
  const item = self.inventory?.[self.slot],
    w = weaponById(item?.id);
  $("#health").textContent = Math.max(0, self.hp);
  $("#health-fill").style.width = Math.max(0, self.hp) + "%";
  $("#team-label").textContent =
    self.team.toUpperCase() + " TEAM" + (self.squad ? " · SQUAD" : "");
  $("#team-label").style.color = TEAM_COLORS[self.team];
  document.body.classList.toggle("low-health", self.hp < 30);
  $("#health-status").textContent =
    now < self.protectedUntil
      ? "SPAWN PROTECTION · FIRING ENDS IT"
      : now < self.stunnedUntil
        ? "BANANA-RELATED WORKPLACE INCIDENT"
        : self.hp < 100
          ? "HEALTH REGENERATES AFTER A BREATHER"
          : "READY FOR QUESTIONABLE DECISIONS";
  $("#weapon-name").textContent = w.name;
  $("#ammo").textContent = w.mag ? String(item?.ammo ?? 0) : "∞";
  const total = document.createElement("small");
  total.textContent = w.mag ? " / " + w.mag : " MELEE";
  $("#ammo").append(total);
  $("#reload-label").textContent = item?.reloading
    ? "RELOADING…"
    : w.type === "note"
      ? "HOLD FIRE · KEEP TARGET IN SIGHTS"
      : w.mag
        ? "R RELOAD · UNLIMITED RESERVE"
        : "LEFT CLICK TO SWING";
  const key = self.inventory.map((w) => w.id).join(":") + ":" + self.slot;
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
      detail.textContent = w.rare
        ? "ABSOLUTELY UNREASONABLE"
        : w.type === "melee"
          ? "MELEE / NO AMMO"
          : w.type === "note"
            ? "HOLD TO WRITE"
            : w.mag + " ROUND MAG";
      text.append(name, detail);
      b.append(n, text);
      b.onclick = () => send({ type: "slot", slot: i });
      $("#loadout").append(b);
    });
  }
  $("#respawn").hidden = self.hp > 0 || state.phase === "results";
  $("#respawn-timer").textContent =
    `Back in ${Math.max(0, Math.ceil((self.respawnAt - now) / 1000))} · New life, new problems.`;
  $("#crosshair").hidden = self.hp <= 0;
  $("#round-results").hidden = state.phase !== "results";
  if (state.phase === "results") {
    $("#winner").textContent =
      state.winner === "draw"
        ? "A mutually embarrassing draw."
        : state.winner.toUpperCase() + " TEAM WINS";
    $("#result-summary").textContent =
      `${self.kills} eliminations · ${self.deaths} deaths · Your next loadout is already judging you.`;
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
  $("#charge").hidden = !self.noteAt;
  $("#charge-progress").value = self.noteAt
    ? Math.min(1, (now - self.noteAt) / (w.charge || 1800))
    : 0;
}
let feature = 0;
setInterval(() => {
  const w = WEAPONS[[7, 6, 8, 11, 9, 13][feature++ % 6]];
  $("#featured-name").textContent = w.name;
  $("#featured-quip").textContent = w.quip;
}, 5000);
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (state && self?.active) {
    const controls = input();
    local.yaw = yaw;
    local.now = Date.now() + offset;
    if (self.hp > 0 && state.phase === "active")
      move(local, controls, graphics.getMap(), dt);
    const item = self.inventory?.[self.slot],
      w = weaponById(item?.id);
    if (
      controls.fire &&
      w.type !== "note" &&
      !item?.reloading &&
      (!w.mag || item?.ammo > 0) &&
      now - lastPredicted > w.delay
    ) {
      lastPredicted = now;
      graphics.view.fire();
      sound("shot", w.id);
    }
  }
  graphics.render(dt, local, self, state, {
    yaw,
    pitch,
    aim,
    now: Date.now() + offset,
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
