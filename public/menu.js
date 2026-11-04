import { CLASSES } from "./shared.js";
const $ = (id) => document.getElementById(id);
let mode = "battle",
  progress = { credits: 100, unlocked: ["guard"], classId: "guard" },
  user = null,
  ready = false;
function action(type, data = {}) {
  dispatchEvent(new CustomEvent("menu-action", { detail: { type, ...data } }));
}
function render() {
  $("class-cards").hidden = mode !== "battle";
  document.querySelector(".class-heading").hidden = mode !== "battle";
  $("nickname").disabled = !!user;
  if (user) $("nickname").value = user.name;
  $("credits").textContent = `${progress.credits ?? 100} CREDITS`;
  $("account-name").textContent = user?.name || "Guest";
  $("account-open").hidden = !!user;
  $("account-logout").hidden = !user;
  $("class-cards").replaceChildren(
    ...Object.entries(CLASSES).map(([id, c]) => {
      const card = document.createElement("button"),
        owned = progress.unlocked?.includes(id),
        selected = progress.classId === id;
      card.className = "class-card" + (selected ? " selected" : "");
      card.style.setProperty("--class-color", c.color);
      card.disabled = !ready;
      const title = document.createElement("strong");
      title.textContent = c.name;
      const attack = document.createElement("span");
      attack.textContent =
        mode === "battle"
          ? id === "guard"
            ? "Taser · Ranged damage with a slowing tether."
            : "Pulse shot · Ranged damage. Q deploys a moving decoy."
          : c.attack + " · " + c.description;
      const ultimate = document.createElement("span");
      ultimate.textContent = c.ultimate + " · " + c.ultimateDescription;
      const status = document.createElement("b");
      status.textContent = selected
        ? "SELECTED"
        : owned
          ? "SELECT"
          : `UNLOCK · ${c.cost} CREDITS`;
      card.append(title, attack, ultimate, status);
      card.onclick = () => action(owned ? "class" : "unlock", { classId: id });
      return card;
    }),
  );
  $("play-button").disabled = !ready;
  $("play-button").firstChild.textContent =
    mode === "battle"
      ? "PLAY BATTLE "
      : mode === "tag"
        ? "PLAY TAG "
        : "PLAY LIGHTS OUT ";
}
function show() {
  document.body.classList.add("in-menu");
  $("main-menu").hidden = false;
}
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
for (const form of [$("login-form"), $("register-form")]) {
  // Native form submission remains the fallback for browsers without Credential Management.
  form.addEventListener("submit", async (e) => {
    if (!window.PasswordCredential || !navigator.credentials?.store) return;
    e.preventDefault();
    const submit = form.querySelector("[type=submit]");
    submit.disabled = true;
    $("auth-error").textContent = "";
    try {
      const response = await fetch(form.action, {
          method: "POST",
          body: new URLSearchParams(new FormData(form)),
          headers: { Accept: "application/json" },
        }),
        data = await response.json();
      if (!response.ok) throw Error(data.error || "Unable to sign in.");
      try {
        await Promise.race([
          navigator.credentials.store(new PasswordCredential(form)),
          new Promise((r) => setTimeout(r, 1200)),
        ]);
      } catch {}
      location.replace("/");
    } catch (error) {
      $("auth-error").textContent = error.message;
      submit.disabled = false;
    }
  });
}
$("menu-settings").onclick = () => action("settings");
$("play-button").onclick = () => {
  if (!ready) return;
  document.body.classList.remove("in-menu");
  $("main-menu").hidden = true;
  action("join", { mode });
};
$("menu-return").onclick = () => {
  show();
  action("leave");
};
for (const button of document.querySelectorAll("[data-mode]"))
  button.onclick = () => {
    mode = button.dataset.mode;
    for (const b of document.querySelectorAll("[data-mode]"))
      b.classList.toggle("selected", b === button);
    $("mode-description").textContent =
      mode === "battle"
        ? "A/D move, W jumps, S drops through platforms. Aim independently with the mouse or right stick. First to 10 eliminations or most after 2 minutes."
        : mode === "tag"
          ? "Collect random powers and avoid the tagger. Powers change every round."
          : "Survivors: sprint, repair five generators and reach the exit. Creature: hunt survivors using two abilities. Your role is assigned each round.";
    render();
  };
addEventListener("menu-state", ({ detail: m }) => {
  if (m.type === "menu") {
    progress = m.progress || progress;
    user = m.user;
    ready = true;
    $("menu-status").textContent = "Online";
    show();
  }
  if (m.type === "progress") progress = m.progress;
  if (m.type === "error") {
    $("menu-message").textContent = m.message;
  }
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
    if (user) progress = user;
    $("storage-warning").hidden = !data.storageWarning;
    render();
  })
  .catch(() => {
    $("menu-message").textContent =
      "Account service unavailable. Guest play is available.";
  });
const error = new URLSearchParams(location.search).get("authError");
if (error) {
  authTab(false);
  $("auth-dialog").showModal();
  $("auth-error").textContent = error;
  history.replaceState(null, "", "/");
}
render();
