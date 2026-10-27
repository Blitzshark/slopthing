import { VERSION, CHANGELOG } from "./release.js";
import { BOSSES } from "./shared.js";
export function setupExtras({
  send,
  pause,
  resume,
  notify,
  getId,
  getSelf,
  getAppearance,
  getAccount,
  music,
  setMouseFree,
  isMouseFree,
}) {
  const $ = (s) => document.querySelector(s);
  let players = [],
    home = null,
    boss = null,
    incoming = [],
    social = { friends: [], incoming: [], outgoing: [] },
    settings = { music: true, musicVolume: 0.18, mouseFree: true },
    saved = null,
    bossKey = "",
    socialRenderKey = "",
    requestRenderKey = "";
  try {
    saved = JSON.parse(localStorage.getItem("placeholder-save") || "null");
    settings = {
      ...settings,
      ...JSON.parse(localStorage.getItem("placeholder-settings") || "{}"),
      ...saved?.profile?.settings,
    };
    home = saved?.profile?.home || null;
  } catch {}
  function localSettings() {
    settings = { ...music.state(), mouseFree: isMouseFree() };
    localStorage.setItem("placeholder-settings", JSON.stringify(settings));
    return settings;
  }
  function apply(value) {
    settings = { ...settings, ...value };
    music.settings(settings);
    $("#music-enabled").checked = settings.music;
    $("#music-volume").value = settings.musicVolume;
    $("#setting-free-mouse").checked = settings.mouseFree;
    setMouseFree(settings.mouseFree, false);
  }
  async function api(path, body) {
    const response = await fetch(
      path,
      body === undefined
        ? { cache: "no-store" }
        : {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          },
    );
    const data = await response.json();
    if (!response.ok) throw Error(data.error || "Request failed.");
    return data;
  }
  function open(id) {
    pause();
    $("#" + id).showModal();
    if (id === "settings") {
      $("#version-label").textContent =
        `Playing ${VERSION} · checking latest version…`;
      api("/api/version")
        .then(
          (d) =>
            ($("#version-label").textContent =
              `Playing ${VERSION} · latest deployed ${d.version}`),
        )
        .catch(() => ($("#version-label").textContent = `Playing ${VERSION}`));
      $("#setting-free-mouse").checked = isMouseFree();
    }
    if (id === "friends") refreshSocial();
  }
  for (const name of ["settings", "friends", "bosses"])
    document
      .querySelectorAll(`[data-panel="${name}"]`)
      .forEach((b) => (b.onclick = () => open(name)));
  for (const release of CHANGELOG) {
    const item = document.createElement("article"),
      h = document.createElement("h4"),
      list = document.createElement("ul");
    h.textContent = release.version + " · " + release.title;
    for (const text of release.items) {
      const li = document.createElement("li");
      li.textContent = text;
      list.append(li);
    }
    item.append(h, list);
    $("#changelog").append(item);
  }
  $("#music-enabled").onchange = () => {
    music.settings({ music: $("#music-enabled").checked });
    localSettings();
    if ($("#music-enabled").checked) music.start();
  };
  $("#music-volume").oninput = () => {
    music.settings({ musicVolume: Number($("#music-volume").value) });
    localSettings();
  };
  $("#setting-free-mouse").onchange = () => {
    setMouseFree($("#setting-free-mouse").checked, false);
    localSettings();
  };
  $("#save-reload").onclick = async () => {
    const button = $("#save-reload");
    button.disabled = true;
    button.textContent = "Saving…";
    $("#settings-status").textContent = "";
    try {
      const result = await api("/api/save", {
        playerId: getId(),
        settings: localSettings(),
      });
      localStorage.setItem("placeholder-save", JSON.stringify(result));
      localStorage.setItem(
        "placeholder-look",
        JSON.stringify(result.appearance),
      );
      const version = await api("/api/version");
      const url = new URL(location.href);
      url.searchParams.set("v", version.version);
      url.searchParams.set("reload", String(Date.now()));
      button.textContent = "Reloading…";
      location.replace(url.href);
    } catch (e) {
      $("#settings-status").textContent = e.message;
      button.disabled = false;
      button.textContent = "Save & reload latest version";
    }
  };
  const row = (text, buttons = []) => {
    const d = document.createElement("div");
    d.className = "social-row";
    const label = document.createElement("span");
    label.textContent = text;
    d.append(label);
    for (const [name, action] of buttons) {
      const b = document.createElement("button");
      b.textContent = name;
      b.onclick = action;
      d.append(b);
    }
    return d;
  };
  async function friend(action, target) {
    try {
      await api("/api/friends", { action, target });
      await refreshSocial();
    } catch (e) {
      $("#friends-status").textContent = e.message;
    }
  }
  function renderSocial() {
    const key = JSON.stringify({
      home,
      social,
      players: players.map((p) => [p.id, p.username]),
      account: !!getAccount(),
    });
    if (key === socialRenderKey) return;
    socialRenderKey = key;
    $("#home-label").textContent = home
      ? `Home: ${Math.round(home.x)}, ${Math.round(home.z)}`
      : "Home: village spawn";
    $("#friend-list").replaceChildren();
    $("#friend-requests").replaceChildren();
    $("#online-players").replaceChildren();
    for (const f of social.incoming)
      $("#friend-requests").append(
        row(f.username, [
          ["Accept", () => friend("accept", f.id)],
          ["Decline", () => friend("decline", f.id)],
        ]),
      );
    for (const f of social.outgoing)
      $("#friend-requests").append(
        row(f.username + " · request sent", [
          ["Cancel", () => friend("remove", f.id)],
        ]),
      );
    if (!social.incoming.length && !social.outgoing.length)
      $("#friend-requests").append(row("No pending requests."));
    for (const f of social.friends) {
      const online = players.find((p) => p.username === f.username);
      $("#friend-list").append(
        row(f.username + (online ? " · online" : " · offline"), [
          ...(online
            ? [
                [
                  "Request TP",
                  () => send({ type: "tp-request", to: online.id }),
                ],
              ]
            : []),
          ["Remove", () => friend("remove", f.id)],
        ]),
      );
    }
    if (!social.friends.length)
      $("#friend-list").append(
        row(
          getAccount() ? "No friends added yet." : "Sign in to save friends.",
        ),
      );
    for (const p of players.filter((p) => p.id !== getId()))
      $("#online-players").append(
        row(p.username, [
          ["Request TP", () => send({ type: "tp-request", to: p.id })],
          ...(getAccount() && !p.username.startsWith("Guest ")
            ? [["Add friend", () => friend("request", p.username)]]
            : []),
        ]),
      );
  }
  async function refreshSocial() {
    if (!getAccount()) {
      social = { friends: [], incoming: [], outgoing: [] };
      renderSocial();
      return;
    }
    try {
      social = await api("/api/friends");
      renderSocial();
    } catch (e) {
      $("#friends-status").textContent = e.message;
    }
  }
  $("#friend-form").onsubmit = async (e) => {
    e.preventDefault();
    await friend("request", $("#friend-name").value.trim());
    $("#friend-name").value = "";
  };
  $("#set-home").onclick = () => send({ type: "home-set" });
  const warp = () => {
    send({ type: "home-warp" });
    if ($("#friends").open) $("#friends").close();
    resume();
  };
  $("#warp-home").onclick = warp;
  $("#friends-warp-home").onclick = warp;
  function renderRequests() {
    incoming = incoming.filter((r) => r.expires > Date.now());
    const key =
      incoming.map((r) => r.id).join(",") +
      !!document.querySelector("dialog[open]");
    if (key === requestRenderKey) return;
    requestRenderKey = key;
    $("#tp-requests").hidden = !!document.querySelector("dialog[open]");
    for (const container of [$("#tp-requests"), $("#tp-incoming")]) {
      container.replaceChildren();
      for (const r of incoming) {
        const card = document.createElement("div");
        card.className = "tp-card";
        card.append(
          row(`${r.name} wants to teleport to you.`, [
            [
              "Accept",
              () => {
                send({ type: "tp-respond", id: r.id, accept: true });
                incoming = incoming.filter((q) => q.id !== r.id);
                renderRequests();
              },
            ],
            [
              "Decline",
              () => {
                send({ type: "tp-respond", id: r.id, accept: false });
                incoming = incoming.filter((q) => q.id !== r.id);
                renderRequests();
              },
            ],
          ]),
        );
        container.append(card);
      }
    }
  }

  for (const b of BOSSES) {
    const card = document.createElement("article");
    card.className = "boss-card";
    card.style.borderColor = b.color;
    const h = document.createElement("h3"),
      description = document.createElement("p"),
      button = document.createElement("button");
    h.textContent = b.name;
    description.textContent =
      b.subtitle + " · 36 attack patterns · three escalating phases";
    button.textContent = "Enter arena";
    button.dataset.boss = b.id;
    button.onclick = () => {
      send({
        type: "boss-join",
        boss: b.id,
        bots: Number($("#boss-bots").value),
      });
    };
    card.append(h, description, button);
    $("#boss-roster").append(card);
  }
  $("#boss-leave").onclick = () => send({ type: "boss-leave" });
  function updateBoss(value, now) {
    boss = value;
    const member = boss?.players.find((p) => p.id === getId());
    $("#boss-hud").hidden = !member;
    if (!member) {
      bossKey = "";
      return;
    }
    if (boss.id !== bossKey) {
      bossKey = boss.id;
      if ($("#bosses").open) $("#bosses").close();
      $("#menu").hidden = true;
      resume();
    }
    $("#boss-name").textContent = boss.name;
    $("#boss-health").max = boss.maxHp;
    $("#boss-health").value = boss.hp;
    $("#boss-phase").textContent =
      boss.status === "victory"
        ? member.damage >= 20 && getAccount()
          ? "VICTORY · +60 coins"
          : "VICTORY"
        : boss.status === "defeat"
          ? "TEAM DOWN · try again"
          : now < boss.start
            ? `Battle starts in ${Math.max(1, Math.ceil((boss.start - now) / 1000))}`
            : `Phase ${boss.phase} · ${boss.hp} / ${boss.maxHp} HP`;
    $("#boss-attack").textContent = boss.attacks
      .map((a) => (a.active ? "⚡ " : "◌ ") + a.name)
      .join(" · ");
    $("#boss-team").replaceChildren();
    for (const p of boss.players) {
      const line = document.createElement("div");
      line.textContent = `${p.name}${p.bot ? " (bot)" : ""} · ${p.hp > 0 ? p.hp + " HP" : "DOWN"} · ${p.damage} damage`;
      $("#boss-team").append(line);
    }
    $("#boss-help").textContent =
      member.hp <= 0
        ? "Downed — a teammate can revive you with E."
        : "Space / click cast · Shift dodge · E revive";
  }
  apply(settings);
  renderSocial();
  setInterval(() => {
    renderRequests();
    if ($("#friends").open) refreshSocial();
  }, 4000);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) music.pause();
    else if (settings.music) music.start();
  });
  return {
    open,
    play: () => music.start(),
    boss: () => boss,
    settings: localSettings,
    welcome(m) {
      home = m.authenticated ? m.home || null : m.home || home;
      apply({ ...settings, ...m.settings });
      if (!m.authenticated && saved) {
        send({
          type: "resume",
          position: saved.profile?.position,
          home: saved.profile?.home,
        });
      }
      renderSocial();
    },
    ingest(state, now) {
      players = state.players;
      if ($("#friends").open) renderSocial();
      updateBoss(state.boss, now);
    },
    message(m) {
      if (m.type === "tp-request") {
        incoming.push(m.request);
        renderRequests();
        notify(
          "Teleport request received. Accept it to let the player join you.",
        );
      }
      if (m.type === "home") {
        home = m.home;
        const data = saved || { profile: {}, appearance: getAppearance() };
        data.profile.home = home;
        localStorage.setItem("placeholder-save", JSON.stringify(data));
        renderSocial();
        notify("Home set.");
      }
      if (m.type === "social-refresh") refreshSocial();
    },
    loadAccount() {
      const profile = getAccount()?.profile;
      if (profile) {
        home = profile.home;
        apply({ ...settings, ...profile.settings });
        renderSocial();
      }
    },
  };
}
