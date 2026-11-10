const $ = (id) => document.getElementById(id);
let assetsReady = false;
addEventListener("assets-ready", ({ detail }) => {
  assetsReady = detail.ok;
  render();
  if (!detail.ok)
    $("menu-message").textContent =
      "Map assets could not load. Reload to retry.";
});
let ready = false,
  user = null;
function action(type, data = {}) {
  dispatchEvent(new CustomEvent("menu-action", { detail: { type, ...data } }));
}
function show() {
  document.body.classList.add("in-menu");
  $("main-menu").hidden = false;
  $("lobby-panel").hidden = true;
}
function render() {
  $("account-name").textContent = user?.name || "Guest";
  $("account-open").hidden = !!user;
  $("account-logout").hidden = !user;
  $("play-button").disabled = !ready || !assetsReady;
  $("play-button").textContent = assetsReady ? "QUICK PLAY" : "PREPARING MAP";
  $("nickname").disabled = !!user;
  if (user) $("nickname").value = user.name;
}
$("play-button").onclick = () => {
  if (!ready) return;
  document.body.classList.remove("in-menu");
  $("main-menu").hidden = true;
  action("join");
};
$("menu-return").onclick = () => {
  show();
  action("leave");
};
$("menu-settings").onclick = () => action("settings");
function authTab(register) {
  $("login-form").hidden = register;
  $("register-form").hidden = !register;
  $("login-tab").classList.toggle("selected", !register);
  $("register-tab").classList.toggle("selected", register);
  $("auth-title").textContent = register ? "Sign up" : "Log in";
  $("auth-error").textContent = "";
}
$("login-tab").onclick = () => authTab(false);
$("register-tab").onclick = () => authTab(true);
$("account-open").onclick = () => {
  authTab(false);
  $("auth-dialog").showModal();
};
$("account-logout").onclick = async () => {
  try {
    await fetch("/api/logout", {
      method: "POST",
      headers: { Accept: "application/json" },
    });
    location.replace("/");
  } catch {
    $("menu-message").textContent = "Connection error. Try again.";
  }
};
for (const form of [$("login-form"), $("register-form")])
  form.addEventListener("submit", async (e) => {
    if (!window.PasswordCredential || !navigator.credentials?.store) return;
    e.preventDefault();
    const button = form.querySelector("[type=submit]");
    button.disabled = true;
    $("auth-error").textContent = "";
    try {
      const r = await fetch(form.action, {
          method: "POST",
          body: new URLSearchParams(new FormData(form)),
          headers: { Accept: "application/json" },
        }),
        data = await r.json();
      if (!r.ok) throw Error(data.error || "Unable to sign in.");
      try {
        await Promise.race([
          navigator.credentials.store(new PasswordCredential(form)),
          new Promise((r) => setTimeout(r, 1200)),
        ]);
      } catch {}
      location.replace("/");
    } catch (error) {
      $("auth-error").textContent = error.message;
      button.disabled = false;
    }
  });
addEventListener("menu-state", ({ detail: m }) => {
  if (m.type === "playing") {
    for (const id of [
      "create-lobby-dialog",
      "join-lobby-dialog",
      "lobby-browser",
    ])
      $(id).close();
    $("main-menu").hidden = true;
    $("lobby-panel").hidden = true;
    document.body.classList.remove("in-menu");
  }
  if (m.type === "lobby") {
    for (const id of [
      "create-lobby-dialog",
      "join-lobby-dialog",
      "lobby-browser",
    ])
      $(id).close();
    document.body.classList.add("in-menu");
    $("main-menu").hidden = true;
    $("lobby-panel").hidden = false;
    $("lobby-name").textContent = m.name;
    $("lobby-invite-code").textContent = m.code;
    $("lobby-visibility").textContent =
      m.visibility === "public"
        ? "PUBLIC · visible in lobby browser"
        : "PRIVATE · invite code only";
    $("lobby-members").replaceChildren(
      ...m.players.map((p) => {
        const row = document.createElement("div");
        row.textContent = p.name + (p.id === m.hostId ? " · HOST" : "");
        return row;
      }),
    );
    $("lobby-bot-note").textContent = m.botFill
      ? "Empty spots fill with bots when the match starts."
      : "Bots disabled.";
    $("lobby-start").hidden = !m.isHost;
    $("lobby-wait-status").textContent = m.isHost
      ? "Start whenever you are ready."
      : "Waiting for the host to start.";
  }
  if (m.type === "lobbies") {
    $("public-lobby-list").replaceChildren(
      ...m.rooms.map((room) => {
        const row = document.createElement("div"),
          label = document.createElement("span"),
          join = document.createElement("button");
        label.textContent = `${room.name} · ${room.players}/${room.maxPlayers} · ${room.started ? "In progress" : "Waiting"}`;
        join.textContent = "JOIN";
        join.disabled = room.players >= room.maxPlayers;
        join.onclick = () => action("joinLobby", { code: room.code });
        row.append(label, join);
        return row;
      }),
    );
    if (!m.rooms.length)
      $("public-lobby-list").textContent =
        "No public lobbies yet. Create one and invite friends.";
  }
  if (m.type === "error") {
    for (const e of document.querySelectorAll(".lobby-error"))
      e.textContent = m.message;
    $("lobby-wait-status").textContent = m.message;
  }

  if (m.type === "menu") {
    ready = true;
    user = m.user;
    $("menu-status").textContent = "Online";
    show();
  }
  if (m.type === "error") $("menu-message").textContent = m.message;
  if (m.type === "disconnected") {
    ready = false;
    $("menu-status").textContent = "Reconnecting…";
  }
  render();
});
fetch("/api/me")
  .then((r) => r.json())
  .then((data) => {
    user = data.user;
    $("storage-warning").hidden = !data.storageWarning;
    render();
  })
  .catch(() => {
    $("menu-message").textContent =
      "Accounts unavailable. Guest play remains available.";
  });
const error = new URLSearchParams(location.search).get("authError");
if (error) {
  authTab(false);
  $("auth-dialog").showModal();
  $("auth-error").textContent = error;
  history.replaceState(null, "", "/");
}
render();

$("create-lobby-open").onclick = () => {
  $("create-lobby-dialog").showModal();
};
$("join-lobby-open").onclick = () => {
  $("join-lobby-dialog").showModal();
};
$("browse-lobbies").onclick = () => {
  $("lobby-browser").showModal();
  action("listLobbies");
};
$("lobby-refresh").onclick = () => action("listLobbies");
$("paint-open").onclick = () => action("paint");
$("create-lobby-form").onsubmit = (e) => {
  e.preventDefault();
  action("createLobby", {
    lobbyName: $("lobby-title-input").value,
    visibility: $("lobby-visibility-input").value,
    maxPlayers: Number($("lobby-capacity").value),
    mapId: $("lobby-map").value,
    botFill: $("lobby-bots").checked,
  });
};
$("join-lobby-form").onsubmit = (e) => {
  e.preventDefault();
  action("joinLobby", {
    code: $("lobby-code-input").value.trim().toUpperCase(),
  });
};
$("lobby-start").onclick = () => action("startLobby");
$("lobby-leave").onclick = () => {
  show();
  action("leave");
};
$("lobby-copy").onclick = () => {
  const code = $("lobby-invite-code").textContent;
  navigator.clipboard
    ?.writeText(code)
    .then(() => ($("lobby-wait-status").textContent = "Code copied."))
    .catch(() => ($("lobby-wait-status").textContent = "Invite code: " + code));
};
setInterval(() => {
  if ($("lobby-browser").open) action("listLobbies");
}, 3000);

$("lobby-paint").onclick = () => action("paint");
