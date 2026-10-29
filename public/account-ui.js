import { FIREARMS } from "./loadout.js";
import { WEAPONS } from "./shared.js";
import { crateCatalog, SKINS, CRATE_COST, skinById } from "./cosmetics.js";
export function createAccountUI({ onProfile, onOpen }) {
  let user = null,
    busy = false,
    mode = "signin",
    weapon = "pistol";
  const $ = (id) => document.getElementById(id),
    auth = $("account-dialog"),
    crates = $("crates-dialog"),
    form = $("account-form");
  async function request(path, data) {
    const response = await fetch(path, {
      method: data ? "POST" : "GET",
      credentials: "same-origin",
      headers: data ? { "Content-Type": "application/json" } : {},
      body: data ? JSON.stringify(data) : undefined,
    });
    let body;
    try {
      body = await response.json();
    } catch {
      throw Error("Server unavailable. Try again.");
    }
    if (!response.ok) throw Error(body.error || "Request failed");
    return body;
  }
  function accept(body) {
    user = body.user || null;
    render();
    onProfile(user, body.wsTicket);
  }
  function render() {
    $("factory-rpg").hidden = weapon !== "rpg";
    $("crate-weapon-caption").textContent =
      "Unlocks apply only to " + WEAPONS[weapon].name + ".";
    const oddsList = $("crate-odds");
    oddsList.replaceChildren();
    for (const item of crateCatalog(weapon).filter((s) => s.weight)) {
      const row = document.createElement("div");
      row.textContent = `${item.name} · ${item.rarity} · ${(item.weight / 100).toFixed(2)}%`;
      oddsList.append(row);
    }
    $("open-account").textContent = user ? user.username : "SIGN IN";
    $("open-crates").textContent = user
      ? `CRATES · ${user.unlimitedCredits ? "∞" : user.credits} C`
      : "SKIN CRATES";
    $("signed-in-panel").hidden = !user;
    $("account-form").hidden = !!user;
    $("account-switch").hidden = !!user;
    $("account-username").textContent = user?.username || "";
    $("account-summary").textContent = user
      ? `${user.kills} kills · ${user.rounds} rounds · ${user.wins} wins`
      : "";
    $("crate-balance").textContent = user
      ? `${user.unlimitedCredits ? "∞" : user.credits} CREDITS`
      : "SIGN IN TO SAVE SKINS";
    $("open-crate").disabled = busy || !user || user.credits < CRATE_COST;
    $("open-crate").textContent = busy
      ? "OPENING…"
      : `OPEN CRATE · ${CRATE_COST} C`;
    $("factory-rpg").disabled = !user || !user.models.rpg;
    const owned = $("skin-inventory");
    owned.replaceChildren();
    for (const id of user ? user.weaponInventory?.[weapon] || ["steel"] : []) {
      const skin = skinById(id);
      if (!skin) continue;
      const card = document.createElement("article"),
        swatch = document.createElement("div"),
        name = document.createElement("strong"),
        rarity = document.createElement("small"),
        button = document.createElement("button");
      card.className = "skin-card " + skin.rarity.toLowerCase();
      swatch.className = "skin-swatch";
      swatch.style.backgroundColor =
        "#" + skin.color.toString(16).padStart(6, "0");
      swatch.dataset.pattern = skin.pattern || "model";
      name.textContent = skin.name;
      rarity.textContent = skin.model
        ? `${skin.rarity.toUpperCase()} · RPG MODEL`
        : skin.rarity.toUpperCase() + " · " + WEAPONS[weapon].name;
      const equipped = skin.model
        ? user.models.rpg === id
        : (user.weaponFinishes?.[weapon] || "steel") === id;
      button.textContent = equipped
        ? "EQUIPPED"
        : skin.model
          ? "EQUIP RPG MODEL"
          : "EQUIP CAMO";
      button.disabled = equipped || busy;
      button.onclick = () => act({ action: "equip", id, weapon });
      card.append(swatch, name, rarity, button);
      owned.append(card);
    }
    if (!user) {
      const p = document.createElement("p");
      p.textContent =
        "Create an account for 300 starter credits. Earn more from enemy kills and completed rounds.";
      owned.append(p);
    }
  }
  async function act(data) {
    if (busy) return;
    busy = true;
    render();
    try {
      const body = await request("/api/crates", { ...data, weapon });
      accept(body);
      if (body.item) {
        const item = skinById(body.item);
        $("crate-result").textContent =
          `${WEAPONS[body.weapon || weapon].name} · ${item.rarity.toUpperCase()} · ${item.name}${body.duplicate ? ` · DUPLICATE +${body.refund} C` : ""}`;
        $("crate-result").className = item.rarity.toLowerCase();
      }
    } catch (e) {
      $("crate-result").textContent = e.message;
    } finally {
      busy = false;
      render();
    }
  }
  function setMode(value) {
    mode = value;
    $("account-title").textContent =
      mode === "signin" ? "SIGN IN" : "CREATE ACCOUNT";
    $("account-submit").textContent =
      mode === "signin" ? "SIGN IN" : "CREATE ACCOUNT";
    $("account-password").autocomplete =
      mode === "signin" ? "current-password" : "new-password";
    form.action = mode === "signin" ? "/api/signin" : "/api/signup";
    $("account-switch").textContent =
      mode === "signin"
        ? "CREATE AN ACCOUNT"
        : "ALREADY HAVE AN ACCOUNT? SIGN IN";
    $("account-error").textContent = "";
  }
  $("open-account").onclick = () => {
    onOpen();
    setMode("signin");
    auth.showModal();
  };
  $("close-account").onclick = () => auth.close();
  $("account-switch").onclick = () =>
    setMode(mode === "signin" ? "signup" : "signin");
  form.onsubmit = async (e) => {
    e.preventDefault();
    $("account-submit").disabled = true;
    $("account-error").textContent = "";
    const username = $("account-user").value,
      password = $("account-password").value;
    try {
      const body = await request(
        mode === "signin" ? "/api/signin" : "/api/signup",
        { username, password },
      );
      accept(body);
      auth.close();
      if ("PasswordCredential" in window && navigator.credentials) {
        navigator.credentials
          .store(
            new PasswordCredential({
              id: body.user.username,
              password,
              name: body.user.username,
            }),
          )
          .catch(() => {});
      }
      $("account-password").value = "";
    } catch (error) {
      $("account-error").textContent = error.message;
    } finally {
      $("account-submit").disabled = false;
    }
  };
  $("account-signout").onclick = async () => {
    try {
      accept(await request("/api/signout", {}));
      auth.close();
    } catch (e) {
      $("account-error").textContent = e.message;
    }
  };
  function openCrates(id) {
    if (FIREARMS.includes(id)) weapon = id;
    $("skin-weapon").value = weapon;
    onOpen();
    if (auth.open) auth.close();
    crates.showModal();
    render();
  }
  $("open-crates").onclick = openCrates;
  $("close-crates").onclick = () => crates.close();
  $("open-crate").onclick = () => act({ action: "open" });
  $("factory-rpg").onclick = () => act({ action: "factory-model" });
  const odds = $("crate-odds"),
    select = $("skin-weapon");
  for (const id of FIREARMS) {
    const option = document.createElement("option");
    option.value = id;
    option.textContent = WEAPONS[id].name;
    select.append(option);
  }
  select.value = weapon;
  select.onchange = () => {
    weapon = select.value;
    $("crate-result").textContent = "";
    render();
  };
  request("/api/me")
    .then(accept)
    .catch(() => {
      $("account-error").textContent = "Account service unavailable";
    });
  render();
  return {
    profile: () => user,
    openCrates,
    update(body) {
      accept({ user: body });
    },
  };
}
