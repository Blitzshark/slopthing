const $ = (id) => document.getElementById(id);
export function createSocial({ send, onOpen }) {
  let profile = null,
    connected = false,
    roomCode = null,
    lastChatId = 0,
    unread = 0,
    open = false;
  const auth = $("account-menu"),
    chat = $("chat-panel"),
    input = $("chat-input");
  $("world").addEventListener("pointerdown", () => {
    if (document.activeElement === input) input.blur();
  });
  function returnPath() {
    const room = new URLSearchParams(location.search).get("room");
    return /^[a-f0-9]{6}$/i.test(room || "") ? "/?room=" + room : "/";
  }
  function mode(value) {
    for (const form of document.querySelectorAll("[data-account-form]"))
      form.hidden = form.dataset.accountForm !== value;
    for (const b of document.querySelectorAll("[data-auth-mode]"))
      b.setAttribute("aria-selected", String(b.dataset.authMode === value));
  }
  for (const b of document.querySelectorAll("[data-auth-mode]"))
    b.onclick = () => mode(b.dataset.authMode);
  $("account").onclick = () => {
    onOpen();
    for (const i of document.querySelectorAll("[name=returnTo]"))
      i.value = returnPath();
    auth.showModal();
  };
  $("close-account").onclick = () => auth.close();
  function setProfile(user) {
    profile = user;
    $("account").textContent = user ? user.username : "SIGN IN";
    $("account-forms").hidden = !!user;
    $("account-signed-in").hidden = !user;
    $("account-name").textContent = user?.username || "";
  }
  fetch("/api/me", { cache: "no-store" })
    .then((r) => {
      if (!r.ok) throw Error();
      return r.json();
    })
    .then((data) => {
      setProfile(data.user);
      const url = new URL(location.href),
        error = url.searchParams.get("authError");
      if (error) {
        const messages = {
          invalid_credentials: "Username or password is incorrect.",
          invalid_credentials_format:
            "Use a 3–20 character username starting with a letter, and an 8–128 character password.",
          username_unavailable: "That username is already taken.",
          too_many_attempts: "Too many attempts. Please try again later.",
          account_store_unavailable:
            "Sign-in is temporarily unavailable. Please try again.",
        };
        $("account-error").textContent =
          messages[error] || "Could not complete sign-in. Please try again.";
        mode(
          url.searchParams.get("authMode") === "register"
            ? "register"
            : "login",
        );
        onOpen();
        for (const i of document.querySelectorAll("[name=returnTo]"))
          i.value = returnPath();
        auth.showModal();
        url.searchParams.delete("authError");
        url.searchParams.delete("authMode");
        history.replaceState(null, "", url.pathname + url.search);
      }
    })
    .catch(
      () =>
        ($("account-error").textContent =
          "Sign-in is temporarily unavailable."),
    );
  function badge() {
    const n = $("chat-unread");
    n.hidden = unread === 0;
    n.textContent = unread > 99 ? "99+" : String(unread);
    $("chat-toggle").disabled = !connected;
  }
  function openChat() {
    if (!connected) return;
    onOpen();
    open = true;
    chat.hidden = false;
    unread = 0;
    badge();
    input.focus();
    $("chat-messages").scrollTop = $("chat-messages").scrollHeight;
  }
  function closeChat() {
    open = false;
    chat.hidden = true;
    input.blur();
  }
  $("chat-toggle").onclick = () => (open ? closeChat() : openChat());
  $("close-chat").onclick = closeChat;
  input.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.code === "Escape") {
      e.preventDefault();
      closeChat();
    }
  });
  $("chat-form").onsubmit = (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text || !connected) return;
    send({ type: "chat", text });
    input.value = "";
    input.focus();
  };
  return {
    openChat,
    get blocked() {
      return auth.open || document.activeElement === input;
    },
    update(state) {
      connected = true;
      if (roomCode !== state.code) {
        roomCode = state.code;
        lastChatId = 0;
        unread = 0;
        $("chat-messages").replaceChildren();
      }
      const visible = open && state.phase !== "cinematic" && !document.hidden;
      const messages = state.chat || [],
        fresh = messages.filter((m) => m.id > lastChatId);
      if (fresh.length) {
        if (!visible) unread += fresh.length;
        lastChatId = messages.at(-1)?.id || lastChatId;
        const log = $("chat-messages"),
          stick = log.scrollHeight - log.scrollTop - log.clientHeight < 50;
        log.replaceChildren(
          ...messages.map((m) => {
            const line = document.createElement("div"),
              name = document.createElement("b"),
              text = document.createElement("span");
            name.textContent =
              m.name +
              (m.verified ? " ✓" : "") +
              " · " +
              (m.color === "w" ? "W" : "B");
            text.textContent = m.text;
            line.append(name, text);
            return line;
          }),
        );
        if (open && stick) log.scrollTop = log.scrollHeight;
      }
      if (visible) unread = 0;
      badge();
    },
    disconnected() {
      connected = false;
      badge();
    },
    get profile() {
      return profile;
    },
  };
}
