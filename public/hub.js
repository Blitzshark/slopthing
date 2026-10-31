import { GAMES, gameById } from "./catalog.js";
const $ = (id) => document.getElementById(id);
let selected = GAMES[0],
  filter = "All",
  tab = "discover",
  favorites = [],
  recent = [],
  stats = [],
  socket = null,
  id = null,
  state = null,
  view = null,
  playing = false,
  keys = {},
  buildKind = "crate",
  seenEvents = "",
  last = performance.now() / 1000,
  sendAt = 0,
  noticeUntil = 0,
  joining = false,
  connectionToken = 0;
try {
  favorites = JSON.parse(localStorage.getItem("playroom.favorites") || "[]");
  recent = JSON.parse(localStorage.getItem("playroom.recent") || "[]");
  $("player-name").value = localStorage.getItem("playroom.name") || "Player";
} catch {}
favorites = Array.isArray(favorites)
  ? favorites.filter((id) => gameById(id))
  : [];
recent = Array.isArray(recent) ? recent.filter((id) => gameById(id)) : [];
function store() {
  try {
    localStorage.setItem("playroom.favorites", JSON.stringify(favorites));
    localStorage.setItem("playroom.recent", JSON.stringify(recent));
    localStorage.setItem("playroom.name", $("player-name").value);
  } catch {}
}
function notice(text) {
  $("notification").textContent = text;
  noticeUntil = performance.now() / 1000 + 4;
}
function art(game) {
  const content = {
    pocket:
      '<path d="M85 91L180 35 275 91V178H85Z" fill="#a6b6a0"/><path d="M70 93L180 20 290 93" fill="none" stroke="#647d65" stroke-width="16"/><path d="M155 178V115H202V178" fill="#d8c6a5"/><rect x="102" y="103" width="30" height="29" rx="3" fill="#e9ebd6"/><circle cx="257" cy="152" r="25" fill="none" stroke="#dfc47c" stroke-width="9"/><path d="M237 170L213 190M224 180L229 188" stroke="#dfc47c" stroke-width="8"/>',
    bodies:
      '<rect x="60" y="93" width="70" height="62" rx="10" fill="#5d8b7a"/><path d="M66 112H124M76 102V148M94 102V148M112 102V148" stroke="#b6d9c3" stroke-width="2"/><circle cx="75" cy="165" r="7" fill="#496b5a"/><circle cx="116" cy="165" r="7" fill="#496b5a"/><ellipse cx="242" cy="113" rx="44" ry="30" fill="#dde5d8"/><circle cx="263" cy="82" r="21" fill="#6b9290"/><path d="M277 80L297 86 278 92Z" fill="#c8a56c"/><path d="M150 85Q175 55 202 81" fill="none" stroke="#f3f1d9" stroke-width="5" stroke-dasharray="6 6"/>',
    shift:
      '<circle cx="180" cy="108" r="72" fill="#6f748f"/><circle cx="180" cy="108" r="57" fill="#aeb0ca"/><path d="M180 61V108L210 126" stroke="#f0e9d4" stroke-width="7" fill="none"/><path d="M86 65L99 32 119 57" fill="none" stroke="#e1dcf0" stroke-width="7"/><circle cx="85" cy="157" r="18" fill="#d5d1e9"/><path d="M58 201V182Q84 147 111 182V201" fill="#d5d1e9" opacity=".8"/><circle cx="282" cy="157" r="18" fill="#d5d1e9" opacity=".5"/>',
    neighbors:
      '<rect x="60" y="36" width="240" height="170" rx="4" fill="#876f74"/><path d="M60 116H300M140 36V206M220 36V206" stroke="#c5a7a7" stroke-width="9"/><rect x="81" y="62" width="35" height="37" rx="3" fill="#e9d7b8"/><rect x="163" y="62" width="35" height="37" rx="3" fill="#d9e3c8"/><rect x="242" y="62" width="35" height="37" rx="3" fill="#e9d7b8"/><rect x="84" y="141" width="30" height="55" rx="3" fill="#d9bfad"/><rect x="164" y="141" width="30" height="55" rx="3" fill="#e9d7b8"/><circle cx="259" cy="160" r="21" fill="#8ea07d"/><path d="M245 178H273L268 198H249Z" fill="#d7ad8e"/>',
    cargo:
      '<path d="M0 177H360" stroke="#748d98" stroke-width="30"/><rect x="70" y="102" width="159" height="64" rx="9" fill="#e4d6af"/><path d="M229 113H271L297 142V166H229Z" fill="#7e9f9d"/><path d="M242 121H267L282 142H242Z" fill="#c8d9d2"/><circle cx="103" cy="169" r="22" fill="#49636a"/><circle cx="261" cy="169" r="22" fill="#49636a"/><circle cx="143" cy="67" r="33" fill="#edf0cf"/><ellipse cx="143" cy="67" rx="51" ry="13" fill="none" stroke="#b9c6d9" stroke-width="6"/><path d="M209 48Q232 24 250 53Q280 48 276 76H203Q187 66 209 48" fill="#c1d5d6"/>',
    raiders:
      '<path d="M50 100L115 65 180 100V177L115 213 50 177Z" fill="#758a62"/><path d="M180 100L245 65 310 100V177L245 213 180 177Z" fill="#ced1a3"/><path d="M115 65L180 30 245 65V142L180 177 115 142Z" fill="#a4b985"/><path d="M140 90L180 68 219 90V138L180 160 140 138Z" fill="#546d54"/><circle cx="180" cy="119" r="12" fill="#e4cc87"/><path d="M180 130V152M180 144H190" stroke="#e4cc87" stroke-width="6"/>',
  }[game.id];
  return `<svg viewBox="0 0 360 220" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><radialGradient id="g-${game.id}"><stop stop-color="#ffffff" stop-opacity=".3"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient></defs><rect width="360" height="220" fill="${game.color}"/><circle cx="180" cy="100" r="165" fill="url(#g-${game.id})"/><circle cx="180" cy="172" r="135" fill="none" stroke="#fff" stroke-opacity=".15"/>${content}</svg>`;
}
function favorite(id) {
  favorites = favorites.includes(id)
    ? favorites.filter((v) => v !== id)
    : [...favorites, id];
  store();
  render();
  if (selected.id === id)
    $("favorite").textContent = favorites.includes(id) ? "♥ SAVED" : "♡ SAVE";
}
function render() {
  const q = $("search").value.toLowerCase();
  const games = GAMES.filter(
    (g) =>
      (filter === "All" || g.genre === filter) &&
      (tab !== "favorites" || favorites.includes(g.id)) &&
      (tab !== "recent" || recent.includes(g.id)) &&
      (g.name + " " + g.description + " " + g.genre).toLowerCase().includes(q),
  );
  if (tab === "recent")
    games.sort((a, b) => recent.indexOf(a.id) - recent.indexOf(b.id));
  $("game-count").textContent = games.length + " EXPERIENCES";
  $("empty").hidden = games.length > 0;
  $("game-grid").replaceChildren();
  for (const g of games) {
    const count = stats.find((s) => s.id === g.id)?.players || 0;
    const card = document.createElement("article");
    card.className = "game-card";
    card.tabIndex = 0;
    card.setAttribute("aria-label", "Open " + g.name);
    card.innerHTML = `<div class="card-art" style="--tone:${g.color}">${art(g)}<span class="card-label">${g.tag}</span><button class="save-card" aria-label="Favorite ${g.name}">${favorites.includes(g.id) ? "♥" : "♡"}</button></div><div class="card-body"><div class="card-title"><h3>${g.name}</h3><span>→</span></div><p>${g.subtitle}</p><div class="card-meta"><span>● ${count} PLAYING</span><span>1–6 PLAYERS</span><span>${g.genre.toUpperCase()}</span></div></div>`;
    card.onclick = () => open(g.id);
    card.onkeydown = (e) => {
      if (e.key === "Enter") open(g.id);
    };
    card.querySelector(".save-card").onclick = (e) => {
      e.stopPropagation();
      favorite(g.id);
    };
    $("game-grid").append(card);
  }
}
async function refresh() {
  try {
    const r = await fetch("/api/games");
    stats = await r.json();
    $("online-count").textContent = stats.reduce((n, g) => n + g.players, 0);
    render();
    if ($("game-detail").open) servers();
  } catch {}
}
function servers() {
  const list = stats.find((g) => g.id === selected.id)?.rooms || [];
  $("server-list").replaceChildren();
  if (list.length) {
    const title = document.createElement("p");
    title.textContent = "PUBLIC SERVERS";
    $("server-list").append(title);
  }
  for (const s of list.filter((s) => s.players < 6)) {
    const row = document.createElement("div");
    row.className = "server-row";
    const text = document.createElement("span");
    text.textContent = `${s.code} · ${s.players}/6 players · ${s.phase}`;
    const b = document.createElement("button");
    b.textContent = "JOIN";
    b.onclick = () => launch({ room: s.code });
    row.append(text, b);
    $("server-list").append(row);
  }
}
function open(game) {
  selected = gameById(game);
  if (!selected) return;
  $("detail-name").textContent = selected.name;
  $("detail-player-name").value = $("player-name").value;
  $("detail-tag").textContent = selected.tag;
  $("detail-description").textContent = selected.description;
  $("detail-controls").textContent = selected.controls;
  $("detail-art").innerHTML = art(selected);
  $("favorite").textContent = favorites.includes(game) ? "♥ SAVED" : "♡ SAVE";
  $("join-error").textContent = "";
  $("room-input").value = "";
  servers();
  if (!$("game-detail").open) $("game-detail").showModal();
}
$("hero-play").onclick = () => open("pocket");
$("close-detail").onclick = () => $("game-detail").close();
$("favorite").onclick = () => favorite(selected.id);
$("launch").onclick = () => launch({});
$("host").onclick = () => launch({ fresh: true, private: true });
$("join-room").onclick = () => {
  const room = $("room-input").value.trim().toUpperCase();
  if (room.length !== 6) {
    $("join-error").textContent = "Enter a six-character room code.";
    return;
  }
  launch({ room });
};
$("search").oninput = render;
$("detail-player-name").onchange = () => {
  $("player-name").value = $("detail-player-name").value;
  store();
};
$("player-name").onchange = () => {
  store();
  $("avatar-letter").textContent = ($("player-name").value ||
    "P")[0].toUpperCase();
};
for (const button of document.querySelectorAll("[data-nav]"))
  button.onclick = () => {
    tab = button.dataset.nav;
    for (const b of document.querySelectorAll("[data-nav]"))
      b.classList.toggle("active", b === button);
    $("collection-title").textContent =
      tab === "favorites"
        ? "Your favorites"
        : tab === "recent"
          ? "Jump back in"
          : "Made for a good game night";
    render();
  };
for (const button of document.querySelectorAll("[data-filter]"))
  button.onclick = () => {
    filter = button.dataset.filter;
    for (const b of document.querySelectorAll("[data-filter]"))
      b.classList.toggle("selected", b === button);
    render();
  };
function send(data) {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(data));
}
async function launch(options) {
  if (joining) return;
  joining = true;
  $("launch").disabled = $("host").disabled = $("join-room").disabled = true;
  $("join-error").textContent = "";
  const token = ++connectionToken;
  const launchGame = selected.id;
  try {
    store();
    if (!view) {
      $("game-shell").hidden = false;
      const { ExperienceView } = await import("./hub-world.js");
      view = new ExperienceView($("experience"), (x, z) =>
        send({ type: "hub-action", action: "build", kind: buildKind, x, z }),
      );
      $("game-shell").hidden = true;
    }
    socket = new WebSocket(
      (location.protocol === "https:" ? "wss://" : "ws://") +
        location.host +
        "/hub",
    );
    socket.onopen = () =>
      send({
        type: "hub-join",
        game: launchGame,
        name: $("player-name").value,
        ...options,
      });
    socket.onmessage = (e) => {
      if (token !== connectionToken) return;
      const data = JSON.parse(e.data);
      if (data.type === "hub-error") {
        if (joining) {
          $("join-error").textContent = data.message;
          joining = false;
          socket.close();
        } else notice(data.message);
        unlock();
      }
      if (data.type === "hub-joined") {
        id = data.id;
        selected = gameById(data.game);
        playing = true;
        joining = false;
        state = null;
        seenEvents = "";
        keys = {};
        $("game-detail").close();
        $("browser").hidden = true;
        $("game-shell").hidden = false;
        $("playing-name").textContent = selected.name;
        $("playing-code").textContent = data.code;
        $("game-controls").textContent =
          selected.controls + " · Click / right drag to look";
        $("phase-name").textContent = selected.tag;
        $("objective-text").textContent = selected.goal;
        recent = [
          selected.id,
          ...recent.filter((id) => id !== selected.id),
        ].slice(0, 6);
        store();
        history.replaceState(
          null,
          "",
          "?game=" + selected.id + "&room=" + data.code,
        );
        view.load(selected.id);
        view.resize();
        unlock();
        notice("Room ready. Share the link to bring friends.");
      }
      if (data.type === "hub-state") {
        state = data;
        state.receivedAt = performance.now() / 1000;
        updateHUD();
      }
    };
    socket.onclose = () => {
      if (token !== connectionToken) return;
      if (playing) {
        leave();
        notice("Disconnected. You can rejoin from the game browser.");
      } else {
        joining = false;
        unlock();
      }
    };
    socket.onerror = () => {
      notice("Cannot reach the game server.");
      $("join-error").textContent = "Cannot reach the game server. Try again.";
      joining = false;
      unlock();
    };
  } catch (e) {
    joining = false;
    unlock();
    if (!playing) {
      $("game-shell").hidden = true;
      $("browser").hidden = false;
    }
    $("join-error").textContent = "Could not start the game. " + e.message;
  }
}
function unlock() {
  $("launch").disabled = $("host").disabled = $("join-room").disabled = false;
}
function leave() {
  ++connectionToken;
  socket?.close();
  socket = null;
  playing = false;
  joining = false;
  state = null;
  keys = {};
  document.exitPointerLock?.();
  $("game-shell").hidden = true;
  $("browser").hidden = false;
  history.replaceState(null, "", "/");
  refresh();
  render();
}
$("leave-game").onclick = $("finish-leave").onclick = leave;
$("copy-room").onclick = async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    notice("Room link copied.");
  } catch {
    notice("Share room " + state.code + " for " + selected.name + ".");
  }
};
$("view-game").onclick = () => {
  if (!view) return;
  view.first = !view.first;
  $("view-game").textContent = view.first
    ? "First person · V"
    : "Third person · V";
};
let low = false;
$("quality-game").onclick = () => {
  low = !low;
  view?.quality(low);
  $("quality-game").textContent = low ? "Low graphics" : "High graphics";
};
$("again").onclick = () => send({ type: "hub-restart" });
$("ready-build").onclick = () => action("ready");
$("rewind").onclick = () => action("rewind");
for (const b of document.querySelectorAll("[data-build]"))
  b.onclick = () => {
    buildKind = b.dataset.build;
    for (const t of document.querySelectorAll("[data-build]"))
      t.classList.toggle("selected", t === b);
  };
function action(action) {
  send({ type: "hub-action", action });
}
function updateHUD() {
  if (!state) return;
  const me = state.players.find((p) => p.id === id);
  if (!me) return;
  $("player-list").textContent = state.players
    .map((p) => p.name + (p.bot ? " [BOT]" : ""))
    .join(" · ");
  let progress = `${Math.ceil(state.remaining)}s remaining`;
  if (["pocket", "cargo", "bodies"].includes(state.game))
    progress = `${state.score}/3 delivered · ` + progress;
  if (state.game === "shift")
    progress =
      (state.vaultOpen
        ? "VAULT OPEN"
        : state.pads.filter(Boolean).length + "/3 plates active") +
      " · " +
      state.ghosts.length +
      " previous attempts";
  if (state.game === "neighbors") {
    const o = state.objects.find((o) => o.id === state.job?.target);
    progress = `${state.job?.done || 0}/3 jobs · Bring ${o?.label || "your last item"} to Apartment ${(state.job?.home || 0) + 1}`;
  }
  if (state.game === "raiders")
    progress =
      state.phase === "build"
        ? "Your room: " +
          (me.slot + 1) +
          " · Place up to 12 objects · " +
          Math.ceil(state.remaining) +
          "s"
        : state.score + "/6 keys · " + progress;
  $("progress-text").textContent = progress;
  $("body-label").textContent = me.vehicle
    ? "TRUCK · " +
      Math.round(
        Math.abs(state.objects.find((o) => o.id === me.vehicle)?.speed || 0) *
          6,
      ) +
      " KM/H"
    : me.body.toUpperCase() +
      (state.gravity < 10 ? " / LOW GRAVITY" : "") +
      (state.water ? " / FLOODED" : "") +
      (state.heat ? " / HOT CARGO" : "");
  const held = state.objects.find((o) => o.id === me.carry);
  $("carry-label").textContent = held
    ? "Carrying " + held.label
    : me.body === "person"
      ? "Hands free"
      : {
          pigeon: "Space / F to fly · G to leave",
          cart: "F to dash · No jumping",
          camera: "F to scan · G to leave",
          vending: "F to heal nearby players · G to leave",
        }[me.body];
  $("hp-label").textContent = Math.ceil(me.health) + " HP";
  $("hp-fill").style.width = me.health + "%";
  $("build-tools").hidden = state.phase !== "build";
  $("ready-build").disabled = me.ready;
  $("ready-build").textContent = me.ready ? "WAITING FOR OTHERS" : "READY →";
  $("rewind-help").hidden =
    state.game !== "shift" || state.phase === "finished";
  $("loop-label").textContent = Math.ceil(state.loop) + "s until next shift";
  $("finish-panel").hidden = state.phase !== "finished";
  $("finish-title").textContent = state.result;
  const host = Math.min(
    ...state.players.filter((p) => !p.bot).map((p) => p.slot),
  );
  $("again").disabled = me.slot !== host;
  $("host-note").textContent =
    me.slot !== host ? "The host can start another run." : "";
  $("mobile-controls").hidden = !matchMedia("(pointer:coarse)").matches;
  $("event-feed").replaceChildren(
    ...state.events
      .filter((e) => state.time - e.at < 10)
      .slice(-3)
      .map((e) => {
        const d = document.createElement("div");
        d.textContent = e.text;
        return d;
      }),
  );
  const nearby = state.objects
    .filter(
      (o) =>
        !o.delivered &&
        !o.held &&
        !o.loaded &&
        !o.locked &&
        !o.occupant &&
        Math.hypot(me.x - o.x, me.z - o.z) < 2.5,
    )
    .sort(
      (a, b) =>
        Math.hypot(me.x - a.x, me.z - a.z) - Math.hypot(me.x - b.x, me.z - b.z),
    )[0];
  $("game-hint").textContent = me.vehicle
    ? "E · Exit truck"
    : held
      ? "E · Drop / load / deliver  ·  Q · Throw"
      : nearby
        ? "E · " +
          (nearby.kind === "body"
            ? "Possess "
            : nearby.kind === "truck"
              ? "Enter "
              : "Pick up ") +
          nearby.label
        : "";
}
window.addEventListener("keydown", (e) => {
  if (e.target.matches("input")) return;
  if (!playing) {
    if (e.key === "/") {
      e.preventDefault();
      $("search").focus();
    }
    return;
  }
  if (
    ["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(
      e.code,
    )
  )
    e.preventDefault();
  keys[e.code] = true;
  if (e.repeat) return;
  if (e.code === "KeyV") $("view-game").click();
  const map = {
    KeyE: "interact",
    KeyQ: "throw",
    KeyF: "ability",
    KeyG: "leave",
    KeyR: "rewind",
  };
  if (map[e.code]) action(map[e.code]);
  if (
    ["Digit1", "Digit2", "Digit3"].includes(e.code) &&
    state?.phase === "build"
  )
    document
      .querySelector(
        '[data-build="' +
          ["crate", "spring", "spinner"][Number(e.code.at(-1)) - 1] +
          '"]',
      )
      .click();
});
window.addEventListener("keyup", (e) => (keys[e.code] = false));
window.addEventListener("blur", () => {
  keys = {};
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) keys = {};
});
for (const b of document.querySelectorAll("[data-move]")) {
  b.onpointerdown = (e) => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    keys[b.dataset.move] = true;
  };
  b.onpointerup = b.onpointercancel = () => (keys[b.dataset.move] = false);
}
for (const b of document.querySelectorAll("[data-action]"))
  b.onclick = () => action(b.dataset.action);
$("touch-hop").onclick = () => {
  keys.Space = true;
  setTimeout(() => (keys.Space = false), 180);
};
window.addEventListener("resize", () => view?.resize());
function frame(stamp) {
  requestAnimationFrame(frame);
  const time = stamp / 1000,
    dt = Math.min(0.1, time - last);
  last = time;
  $("notification").style.opacity = time < noticeUntil ? 1 : 0;
  if (playing && state && view) {
    view.update(state, id, dt, time);
    if (time - sendAt > 0.05) {
      sendAt = time;
      send({
        type: "hub-input",
        forward:
          (keys.KeyW || keys.ArrowUp ? 1 : 0) -
          (keys.KeyS || keys.ArrowDown ? 1 : 0),
        strafe:
          (keys.KeyD || keys.ArrowRight ? 1 : 0) -
          (keys.KeyA || keys.ArrowLeft ? 1 : 0),
        jump: !!keys.Space,
        sprint: !!(keys.ShiftLeft || keys.ShiftRight),
        yaw: view.yaw,
      });
    }
  }
}
render();
refresh();
setInterval(refresh, 10000);
requestAnimationFrame(frame);
const params = new URLSearchParams(location.search);
if (gameById(params.get("game"))) {
  open(params.get("game"));
  $("room-input").value = (params.get("room") || "").slice(0, 6);
  if (params.get("room")) notice("Press Join to enter your friend’s room.");
}
