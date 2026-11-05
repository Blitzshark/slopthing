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
}
function render() {
  $("account-name").textContent = user?.name || "Guest";
  $("account-open").hidden = !!user;
  $("account-logout").hidden = !user;
  $("play-button").disabled = !ready || !assetsReady;
  $("play-button").textContent = assetsReady ? "PLAY" : "PREPARING MAP";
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
