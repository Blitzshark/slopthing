import {
  appearance,
  DEFAULT_APPEARANCE,
  GAMES,
  EMOTES,
  PROP_TYPES,
  GAME_COLORS,
  colorRound,
  reactionTiming,
} from "./shared.js";
import { createPreview } from "./world.js";
export function setupUI({
  send,
  pause,
  resume,
  notify,
  onAppearance,
  onAuth,
  onVoice,
}) {
  const $ = (s) => document.querySelector(s);
  let look = appearance(),
    account = null,
    registering = false,
    preview,
    round = null;
  try {
    look = appearance(
      JSON.parse(localStorage.getItem("placeholder-look") || "{}"),
    );
  } catch {}
  const appearanceForm = $("#appearance-form");
  function loadLook(value) {
    look = appearance(value);
    for (const [k, v] of Object.entries(look))
      appearanceForm.elements[k].value = v;
    onAppearance(look);
    if (preview) preview.set(look);
  }
  function open(id) {
    pause();
    if (!$("#" + id).open) $("#" + id).showModal();
    if (id === "customize") {
      if (!preview) preview = createPreview($("#avatar-preview"));
      preview.set(appearance(Object.fromEntries(new FormData(appearanceForm))));
    }
  }
  document
    .querySelectorAll("[data-panel]")
    .forEach((b) => (b.onclick = () => open(b.dataset.panel)));
  document
    .querySelectorAll("[data-close]")
    .forEach((b) => (b.onclick = () => b.closest("dialog").close()));
  appearanceForm.addEventListener("input", () => {
    preview?.set(appearance(Object.fromEntries(new FormData(appearanceForm))));
  });
  appearanceForm.onsubmit = async (e) => {
    e.preventDefault();
    loadLook(Object.fromEntries(new FormData(appearanceForm)));
    try {
      localStorage.setItem("placeholder-look", JSON.stringify(look));
    } catch {}
    send({ type: "appearance", appearance: look });
    if (account) {
      try {
        await api("/api/appearance", look);
        $("#appearance-status").textContent =
          "Appearance saved to your account.";
      } catch (e) {
        notify(e.message);
      }
    } else $("#appearance-status").textContent = "Saved on this browser.";
    $("#customize").close();
    notify("Appearance saved.");
  };
  async function api(path, body) {
    const response = await fetch(
      path,
      body === undefined
        ? {}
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
  function accountUI(value) {
    account = value;
    $("#signed-out").hidden = !!account;
    $("#signed-in").hidden = !account;
    $("#account-button").textContent = account?.username || "Sign in";
    $("#account-title").textContent = account
      ? "Account"
      : registering
        ? "Create account"
        : "Sign in";
    if (account) {
      $("#account-name").textContent = account.username;
      $("#rename-date").textContent =
        `Next username change: ${new Date(account.renameAvailableAt).toLocaleDateString()}`;
      $("#rename-form button").disabled =
        Date.now() < account.renameAvailableAt;
      $("#appearance-status").textContent = "Appearance saved to your account.";
      loadLook(account.appearance);
    }
  }
  $("#auth-switch").onclick = () => {
    registering = !registering;
    $("#account-title").textContent = registering
      ? "Create account"
      : "Sign in";
    $("#auth-submit").textContent = registering ? "Create account" : "Sign in";
    $("#auth-switch").textContent = registering
      ? "Already have an account? Sign in"
      : "Create an account";
    $("#account-form").elements.password.autocomplete = registering
      ? "new-password"
      : "current-password";
    $("#account-form").action = registering ? "/api/register" : "/api/login";
    $("#account-status").textContent = "";
  };
  $("#account-form").onsubmit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget,
      button = $("#auth-submit");
    button.disabled = true;
    $("#account-status").textContent = "";
    try {
      const username = form.elements.username.value,
        password = form.elements.password.value;
      const data = await api(registering ? "/api/register" : "/api/login", {
        username,
        password,
        appearance: look,
      });
      // Standard autocomplete fields and Credential Management allow browser password saving.
      if (window.PasswordCredential && navigator.credentials) {
        try {
          const credential = new PasswordCredential({
            id: data.account.username,
            password,
            name: data.account.username,
          });
          await navigator.credentials.store(credential);
        } catch {
          /* Browser decides whether to show a save prompt. */
        }
      }
      accountUI(data.account);
      onAuth();
      form.reset();
      $("#account").close();
      notify(`Signed in as ${data.account.username}.`);
    } catch (e) {
      $("#account-status").textContent = e.message;
    } finally {
      button.disabled = false;
    }
  };
  $("#rename-form").onsubmit = async (e) => {
    e.preventDefault();
    try {
      const data = await api("/api/rename", {
        username: e.currentTarget.elements.username.value,
      });
      accountUI(data.account);
      notify("Username changed.");
    } catch (e) {
      $("#account-status").textContent = e.message;
    }
  };
  $("#logout").onclick = async () => {
    try {
      await api("/api/logout", {});
      accountUI(null);
      onAuth();
      $("#account").close();
      notify("Signed out.");
    } catch (e) {
      notify(e.message);
    }
  };
  $("#voice").onclick = onVoice;
  $("#chat-toggle").onclick = () => {
    pause();
    $("#chat-panel").hidden = !$("#chat-panel").hidden;
    if (!$("#chat-panel").hidden) $("#chat-input").focus();
  };
  $("#chat-close").onclick = () => {
    $("#chat-panel").hidden = true;
  };
  $("#chat-form").onsubmit = (e) => {
    e.preventDefault();
    const text = $("#chat-input").value.trim();
    if (!text) return;
    send({ type: "chat", text });
    $("#chat-input").value = "";
  };
  $("#menu-button").onclick = () => {
    pause();
    $("#menu").hidden = false;
    $("#resume").hidden = true;
  };
  $("#resume-button").onclick = resume;
  for (const emote of EMOTES) {
    const button = document.createElement("button");
    button.textContent = emote[0].toUpperCase() + emote.slice(1);
    button.onclick = () => {
      send({ type: "emote", emote });
      $("#emotes").close();
    };
    $("#emote-list").append(button);
  }
  for (const prop of [...PROP_TYPES, "car"]) {
    const button = document.createElement("button");
    button.textContent = prop[0].toUpperCase() + prop.slice(1);
    button.onclick = () => {
      send({ type: "sandbox", action: "spawn", prop });
    };
    $("#prop-list").append(button);
  }
  document.querySelectorAll("[data-travel]").forEach(
    (b) =>
      (b.onclick = () => {
        send({ type: "travel", destination: b.dataset.travel });
        $("#sandbox").close();
        $("#menu").hidden = true;
        resume();
      }),
  );
  $("#clear-props").onclick = () => send({ type: "sandbox", action: "clear" });
  $("#leave-game").onclick = () => send({ type: "game-leave" });
  function chat(m) {
    const line = document.createElement("p"),
      name = document.createElement("strong");
    name.textContent = m.name + ": ";
    line.append(name, document.createTextNode(m.text));
    $("#messages").append(line);
    while ($("#messages").children.length > 100)
      $("#messages").firstChild.remove();
    $("#messages").scrollTop = $("#messages").scrollHeight;
    if ($("#chat-panel").hidden) notify(`${m.name}: ${m.text}`);
  }
  function renderGames() {
    const query = $("#game-search").value.toLowerCase();
    $("#game-list").replaceChildren();
    for (const game of GAMES.filter((g) =>
      (g.title + " " + g.rules).toLowerCase().includes(query),
    )) {
      const card = document.createElement("article");
      card.className = "game-card";
      const title = document.createElement("h3");
      title.textContent = game.title;
      const rules = document.createElement("p");
      rules.textContent = game.rules;
      const details = document.createElement("small");
      details.textContent = `${game.duration}s · variant ${game.variant + 1}`;
      const button = document.createElement("button");
      button.textContent = "Join";
      button.onclick = () => {
        send({ type: "game-join", id: game.id });
      };
      card.append(title, rules, details, button);
      $("#game-list").append(card);
    }
  }
  $("#game-catalog-note").textContent =
    `${GAMES.length} challenges · 9 game types · 12 route, timing and difficulty variants each`;
  $("#game-search").oninput = renderGames;
  renderGames();
  function updateRound(value, selfId, now) {
    round = value;
    const game = GAMES.find((g) => g.id === round?.id),
      member = round?.players.find((p) => p.id === selfId);
    $("#active-round").replaceChildren();
    if (round && now < round.end) {
      const text = document.createElement("span");
      text.textContent = `Current round: ${game.title} · ${now < round.start ? "starting soon" : "in progress"} `;
      $("#active-round").append(text);
      if (now < round.start) {
        const b = document.createElement("button");
        b.textContent = "Join round";
        b.onclick = () => send({ type: "game-join", id: round.id });
        $("#active-round").append(b);
      }
    }
    $("#round-hud").hidden = !member;
    if (!member) return;
    $("#round-title").textContent = game.title;
    let instruction = game.rules;
    const e = Math.max(0, (now - round.start) / 1000);
    if (now < round.start) instruction = "Get ready. Round starts together.";
    else if (now >= round.end)
      instruction = "Round finished. Choose another game.";
    else if (!member.alive)
      instruction = "Out this round. Watch the scoreboard.";
    else if (game.type === "color") {
      const c = colorRound(game, e);
      instruction = `${["RED", "BLUE", "YELLOW", "GREEN"][c.color]} · ${c.checking ? "Scoring now" : "Move to the color"}`;
    } else if (game.type === "memory")
      instruction =
        e < 6
          ? "Remember markers 1–5 in order."
          : member.progress >= 5
            ? "Route complete."
            : `Find marker ${member.progress + 1} from memory.`;
    else if (game.type === "reaction")
      instruction = reactionTiming(game, e).go ? "GO! Press Space" : "Wait…";
    $("#round-instruction").textContent = instruction;
    $("#round-timer").textContent =
      now < round.start
        ? `Starts ${Math.ceil((round.start - now) / 1000)}`
        : `${Math.max(0, Math.ceil((round.end - now) / 1000))}s`;
    $("#scores").replaceChildren();
    for (const p of [...round.players].sort((a, b) => b.score - a.score)) {
      const li = document.createElement("li");
      li.textContent = `${p.name} — ${p.score}${p.alive ? "" : " (out)"}`;
      $("#scores").append(li);
    }
  }
  loadLook(look);
  const ready = api("/api/me")
    .then((d) => accountUI(d.account))
    .catch(() =>
      notify("Account service unavailable. You can still play as a guest."),
    );
  return {
    ready,
    open,
    chat,
    loadLook,
    look: () => look,
    account: () => account,
    updateRound,
    renderPreview: (time) => {
      if ($("#customize").open) preview?.render(time);
    },
    gameJoined() {
      if ($("#games").open) $("#games").close();
      $("#menu").hidden = true;
      $("#resume").hidden = true;
      resume();
    },
    refreshAccount: () => api("/api/me").then((d) => accountUI(d.account)),
  };
}
