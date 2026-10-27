import {
  appearance,
  DEFAULT_APPEARANCE,
  GAMES,
  SHOP_ITEMS,
  ACCESSORY_SLOTS,
  GAME_PRESENTATION,
  roundPhase,
  EMOTES,
  PROP_TYPES,
  GAME_COLORS,
  colorRound,
  reactionTiming,
} from "./shared.js";
import { createPartyView } from "./party.js";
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
    round = null,
    shopPreview = null,
    selectedItem = null,
    lastResult = null,
    catalogRoundKey = "",
    roundNow = 0,
    unreadChats = 0;
  const party = createPartyView($("#party-example"));
  try {
    look = appearance(
      JSON.parse(localStorage.getItem("placeholder-look") || "{}"),
    );
  } catch {}
  const appearanceForm = $("#appearance-form");
  function loadLook(value) {
    look = appearance(value);
    for (const [k, v] of Object.entries(look))
      if (appearanceForm.elements[k]) appearanceForm.elements[k].value = v;
    onAppearance(look);
    if (preview) preview.set(look);
    if (shopPreview) shopPreview.set(look);
  }
  function open(id) {
    pause();
    if (!$("#" + id).open) $("#" + id).showModal();
    if (id === "shop") {
      if (!shopPreview) shopPreview = createPreview($("#shop-preview"));
      shopPreview.set(look);
      renderShop();
      api("/api/shop")
        .then((d) => {
          accountUI(d.account);
          renderShop();
        })
        .catch((e) => ($("#shop-status").textContent = e.message));
    }
    if (id === "customize") {
      if (!preview) preview = createPreview($("#avatar-preview"));
      preview.set(
        appearance({
          ...look,
          ...Object.fromEntries(new FormData(appearanceForm)),
        }),
      );
    }
  }
  document
    .querySelectorAll("[data-panel]")
    .forEach((b) => (b.onclick = () => open(b.dataset.panel)));
  document
    .querySelectorAll("[data-close]")
    .forEach((b) => (b.onclick = () => b.closest("dialog").close()));
  appearanceForm.addEventListener("input", () => {
    preview?.set(
      appearance({
        ...look,
        ...Object.fromEntries(new FormData(appearanceForm)),
      }),
    );
  });
  appearanceForm.onsubmit = async (e) => {
    e.preventDefault();
    loadLook({ ...look, ...Object.fromEntries(new FormData(appearanceForm)) });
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
      renderShop();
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
          navigator.credentials.store(credential).catch(() => {});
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
  function chatAtBottom() {
    const messages = $("#messages");
    return (
      messages.scrollHeight - messages.clientHeight - messages.scrollTop < 24
    );
  }
  function chatVisible() {
    return (
      !$("#chat-panel").hidden &&
      document.visibilityState === "visible" &&
      document.hasFocus()
    );
  }
  function updateUnread() {
    const badge = $("#chat-unread");
    badge.textContent = unreadChats > 99 ? "99+" : String(unreadChats);
    badge.hidden = unreadChats === 0;
    $("#chat-toggle").setAttribute(
      "aria-label",
      unreadChats ? `Chat, ${unreadChats} unread messages` : "Chat",
    );
  }
  function markChatRead() {
    if (chatVisible() && chatAtBottom()) {
      unreadChats = 0;
      updateUnread();
    }
  }
  $("#messages").addEventListener("scroll", markChatRead);
  document.addEventListener("visibilitychange", markChatRead);
  window.addEventListener("focus", markChatRead);
  $("#chat-toggle").onclick = () => {
    pause();
    $("#chat-panel").hidden = !$("#chat-panel").hidden;
    if (!$("#chat-panel").hidden) {
      $("#messages").scrollTop = $("#messages").scrollHeight;
      $("#chat-input").focus();
      markChatRead();
    }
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
  function chat(m, selfId) {
    const wasAtBottom = chatAtBottom();
    const line = document.createElement("p"),
      name = document.createElement("strong");
    name.textContent = m.name + ": ";
    line.append(name, document.createTextNode(m.text));
    $("#messages").append(line);
    while ($("#messages").children.length > 100)
      $("#messages").firstChild.remove();
    if (wasAtBottom) $("#messages").scrollTop = $("#messages").scrollHeight;
    if (m.id !== selfId && (!chatVisible() || !wasAtBottom)) {
      unreadChats++;
      updateUnread();
    }
    markChatRead();
  }
  function renderShop() {
    $("#shop-coins").textContent = account
      ? `${account.coins} coins`
      : "Sign in to collect coins";
    $("#shop-items").replaceChildren();
    for (const item of SHOP_ITEMS) {
      const owned = account?.inventory?.includes(item.id),
        equipped = look[item.slot] === item.id,
        card = document.createElement("article");
      card.className =
        "shop-item" + (selectedItem === item.id ? " selected" : "");
      const icon = document.createElement("div");
      icon.className = "shop-icon";
      icon.textContent = item.icon;
      const title = document.createElement("h3");
      title.textContent = item.name;
      const description = document.createElement("p");
      description.textContent = item.description;
      const price = document.createElement("span");
      price.className = "shop-price";
      price.textContent = equipped
        ? "Equipped"
        : owned
          ? "Owned"
          : `${item.price} coins`;
      const buttons = document.createElement("div");
      buttons.className = "shop-buttons";
      const tryOn = document.createElement("button");
      tryOn.textContent = "Try on";
      tryOn.onclick = () => {
        selectedItem = item.id;
        shopPreview?.set({ ...look, [item.slot]: item.id });
        $("#shop-preview-label").textContent = item.name + " · preview";
        renderShop();
      };
      const buy = document.createElement("button");
      buy.dataset.item = item.id;
      buy.textContent = !account
        ? "Sign in"
        : equipped
          ? "Unequip"
          : owned
            ? "Equip"
            : "Buy & equip";
      buy.disabled = !!account && !owned && account.coins < item.price;
      buy.onclick = async () => {
        if (!account) {
          $("#shop").close();
          open("account");
          return;
        }
        buy.disabled = true;
        $("#shop-status").textContent = "";
        try {
          let data;
          if (!owned) {
            data = await api("/api/shop/buy", { id: item.id });
            accountUI(data.account);
          }
          data = await api("/api/shop/equip", {
            id: equipped ? item.slot : item.id,
          });
          accountUI(data.account);
          selectedItem = null;
          shopPreview?.set(look);
          $("#shop-preview-label").textContent = "Your equipped accessories";
          $("#shop-status").textContent = equipped
            ? "Accessory removed."
            : item.name + " equipped.";
          renderShop();
        } catch (e) {
          $("#shop-status").textContent = e.message;
          buy.disabled = false;
        }
      };
      buttons.append(tryOn, buy);
      card.append(icon, title, description, price, buttons);
      $("#shop-items").append(card);
    }
    $("#unequip-list").replaceChildren();
    for (const slot of ACCESSORY_SLOTS)
      if (look[slot] !== "none") {
        const b = document.createElement("button");
        b.textContent = "Remove " + slot;
        b.onclick = async () => {
          try {
            const d = await api("/api/shop/equip", { id: slot });
            accountUI(d.account);
            renderShop();
          } catch (e) {
            $("#shop-status").textContent = e.message;
          }
        };
        $("#unequip-list").append(b);
      }
  }
  $("#party-ready").onclick = () => send({ type: "game-ready" });
  $("#party-intro-leave").onclick = () => send({ type: "game-leave" });
  $("#party-again").onclick = () => {
    if (round) send({ type: "game-join", id: round.id });
  };
  $("#party-choose").onclick = () => {
    send({ type: "game-leave" });
    $("#party-results").hidden = true;
    open("games");
  };
  $("#party-exit").onclick = () => {
    send({ type: "game-leave" });
    send({ type: "travel", destination: "village" });
    $("#party-results").hidden = true;
  };
  function renderGames() {
    const query = $("#game-search").value.toLowerCase();
    $("#game-list").replaceChildren();
    for (const game of GAMES.filter((g) =>
      (g.title + " " + GAME_PRESENTATION[g.type].title + " " + g.rules)
        .toLowerCase()
        .includes(query),
    )) {
      const card = document.createElement("article");
      card.className = "game-card";
      const title = document.createElement("h3");
      title.textContent = `${GAME_PRESENTATION[game.type].title} · ${game.title.split(" ")[0]}`;
      const rules = document.createElement("p");
      rules.textContent = game.rules;
      const details = document.createElement("small");
      details.textContent = `${game.duration}s · ${GAME_PRESENTATION[game.type].camera === "top" ? "Top-down" : GAME_PRESENTATION[game.type].camera === "side" ? "Side view" : "3D arena"}`;
      const button = document.createElement("button");
      const busy = round && roundNow < round.end;
      button.disabled =
        !!busy && (round.id !== game.id || roundNow >= round.start - 6000);
      button.textContent = button.disabled
        ? round.id === game.id
          ? "Round starting / active"
          : "Another round is active"
        : "Join";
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
    roundNow = now;
    const catalogKey = round
      ? `${round.roundId}:${now < round.start - 6000}:${now < round.end}`
      : "none";
    if (catalogKey !== catalogRoundKey) {
      catalogRoundKey = catalogKey;
      renderGames();
    }
    const game = GAMES.find((g) => g.id === round?.id),
      member = round?.players.find((p) => p.id === selfId);
    $("#active-round").replaceChildren();
    if (round && now < round.end) {
      const text = document.createElement("span");
      text.textContent = `Current round: ${game.title} · ${now < round.start ? "starting soon" : "in progress"} `;
      $("#active-round").append(text);
      if (now < round.start - 6000) {
        const b = document.createElement("button");
        b.textContent = "Join round";
        b.onclick = () => send({ type: "game-join", id: round.id });
        $("#active-round").append(b);
      }
    }
    const phase = roundPhase(round, now),
      meta = game ? GAME_PRESENTATION[game.type] : null;
    $("#party-intro").hidden = !member || phase !== "intro";
    $("#party-results").hidden = !member || phase !== "results";
    $("#party-countdown").hidden = !member || !["countdown"].includes(phase);
    $("#party-call").hidden = true;
    document.body.classList.toggle("party-mode", !!member);
    if (member) {
      $("#party-title").textContent = meta.title;
      $("#party-rules").textContent = meta.example;
      $("#party-controls").textContent = meta.controls + " · " + meta.goal;
      $("#party-ready").disabled = !!member.ready;
      $("#party-ready").textContent = member.ready ? "Ready ✓" : "Ready!";
      $("#party-ready-status").textContent =
        `${round.players.filter((p) => p.ready).length}/${round.players.length} ready · auto-start in ${Math.max(0, Math.ceil((round.start - now) / 1000))}s`;
      $("#party-countdown").textContent = Math.max(
        1,
        Math.ceil((round.start - now) / 1000),
      );
      if (phase === "play") {
        const e = (now - round.start) / 1000;
        if (e < 0.8) {
          $("#party-call").hidden = false;
          $("#party-call").textContent = "GO!";
          $("#party-call").style.color = "#d2ef9e";
        } else if (game.type === "reaction") {
          const r = reactionTiming(game, e);
          $("#party-call").hidden = false;
          $("#party-call").textContent = r.go ? "GO!" : "WAIT…";
          $("#party-call").style.color = r.go ? "#d2ef9e" : "#efcf8a";
        } else if (game.type === "sprint") {
          $("#party-call").hidden = false;
          $("#party-call").textContent =
            member.progress % 2 ? "RIGHT GATE →" : "← LEFT GATE";
          $("#party-call").style.color = "#c9e8ab";
        } else if (game.type === "color") {
          const c = colorRound(game, e);
          $("#party-call").hidden = false;
          $("#party-call").textContent =
            ["RED", "BLUE", "YELLOW", "GREEN"][c.color] +
            (c.checking ? "!" : "");
          $("#party-call").style.color = GAME_COLORS[c.color];
        }
      }
      if (phase === "results") {
        const winners = [...round.players].sort((a, b) => b.score - a.score),
          first = winners[0];
        $("#party-winner").textContent = first
          ? first.name + " wins!"
          : "Round finished";
        $("#party-standings").replaceChildren();
        for (const p of winners) {
          const li = document.createElement("li"),
            name = document.createElement("span"),
            score = document.createElement("strong");
          name.textContent = `${p.rank || winners.indexOf(p) + 1}. ${p.name}`;
          score.textContent = Math.round(p.score) + " pts";
          li.append(name, score);
          $("#party-standings").append(li);
        }
        $("#party-reward").textContent = account
          ? `+${member.coins || 0} coins${member.coins ? " · visit the shop for accessories" : ""}`
          : "Sign in to earn and keep accessory coins.";
        if (lastResult !== round.roundId) {
          lastResult = round.roundId;
          api("/api/me")
            .then((d) => accountUI(d.account))
            .catch(() => {});
        }
      }
    }
    $("#round-hud").hidden = !member;
    if (!member) return;
    $("#round-title").textContent = GAME_PRESENTATION[game.type].title;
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
    partyCamera: (game, width, height) =>
      party.updateCamera(game, width, height),
    renderParty: (game, now) => party.demo(game, now),
    renderPreview: (time) => {
      if ($("#shop").open) shopPreview?.render(time);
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
