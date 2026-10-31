export function createAccountUI(onUpdate) {
  const $ = (id) => document.getElementById(id),
    dialog = $("account-dialog"),
    form = $("account-form");
  let user = null,
    mode = "signin",
    busy = false;
  async function request(path, data) {
    let r;
    try {
      r = await fetch(path, {
        method: data ? "POST" : "GET",
        credentials: "same-origin",
        headers: data ? { "Content-Type": "application/json" } : {},
        body: data ? JSON.stringify(data) : undefined,
      });
    } catch {
      throw Error("Cannot reach the server. Try again.");
    }
    let body;
    try {
      body = await r.json();
    } catch {
      throw Error("Server unavailable. Your account was not changed.");
    }
    if (!r.ok) throw Error(body.error || "Account service unavailable.");
    return body;
  }
  function setMode(value) {
    mode = value;
    $("account-password").type = "password";
    $("show-password").textContent = "SHOW";
    $("account-title").textContent =
      mode === "signin" ? "Sign in" : "Create account";
    $("account-submit").textContent =
      mode === "signin" ? "SIGN IN" : "CREATE ACCOUNT";
    form.action = mode === "signin" ? "/api/signin" : "/api/signup";
    $("account-password").autocomplete =
      mode === "signin" ? "current-password" : "new-password";
    $("account-password").minLength = mode === "signin" ? 1 : 10;
    $("signin-tab").setAttribute("aria-selected", String(mode === "signin"));
    $("signup-tab").setAttribute("aria-selected", String(mode === "signup"));
    $("account-help").textContent =
      mode === "signin"
        ? "Use your existing username and password."
        : "Choose a unique username and a password of at least 10 characters.";
    $("account-error").textContent = "";
  }
  function accept(body, reconnect = false) {
    user = body.user || null;
    $("open-account").textContent = user ? user.username : "SIGN IN";
    $("account-form").hidden = !!user;
    $("account-tabs").hidden = !!user;
    $("account-help").hidden = !!user;
    $("signed-in-panel").hidden = !user;
    $("account-username").textContent = user?.username || "";
    if (user) $("account-title").textContent = "Account";
    onUpdate(user, body.wallet, reconnect);
  }
  $("open-account").onclick = () => {
    setMode("signin");
    if (user) $("account-title").textContent = "Account";
    dialog.showModal();
    if (!user) $("account-user").focus();
  };
  $("close-account").onclick = () => dialog.close();
  dialog.addEventListener("close", () => {
    $("account-password").value = "";
    $("account-password").type = "password";
    $("show-password").textContent = "SHOW";
  });
  $("signin-tab").onclick = () => setMode("signin");
  $("signup-tab").onclick = () => setMode("signup");
  $("show-password").onclick = () => {
    const input = $("account-password");
    input.type = input.type === "password" ? "text" : "password";
    $("show-password").textContent =
      input.type === "password" ? "SHOW" : "HIDE";
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    busy = true;
    $("account-submit").disabled = true;
    $("account-error").textContent = "";
    const password = $("account-password").value;
    try {
      const body = await request(
        mode === "signin" ? "/api/signin" : "/api/signup",
        { username: $("account-user").value.trim(), password },
      );
      accept(body, true);
      if ("PasswordCredential" in window && navigator.credentials)
        navigator.credentials
          .store(
            new PasswordCredential({
              id: body.user.username,
              password,
              name: body.user.username,
            }),
          )
          .catch(() => {});
      $("account-password").value = "";
      dialog.close();
    } catch (err) {
      $("account-error").textContent = err.message;
    } finally {
      busy = false;
      $("account-submit").disabled = false;
    }
  };
  $("signout").onclick = async () => {
    try {
      accept(await request("/api/signout", {}), true);
      dialog.close();
    } catch (e) {
      $("account-error").textContent = e.message;
    }
  };
  setMode("signin");
  return {
    async restore() {
      try {
        accept(await request("/api/me"));
      } catch (e) {
        $("account-error").textContent = e.message;
      }
    },
    get user() {
      return user;
    },
  };
}
