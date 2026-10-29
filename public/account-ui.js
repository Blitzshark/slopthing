import { createCrateReel } from "./crate-reel.js";
import { skinCard } from "./skin-card.js";
import { FIREARMS } from "./loadout.js";
import { WEAPONS } from "./shared.js";
import { crateCatalog, SKINS, CRATE_COST, skinById } from "./cosmetics.js";
export function createAccountUI({
  onProfile,
  onOpen,
  onManageSkins,
  onReelTick,
}) {
  let user = null,
    busy = false,
    mode = "signin",
    weapon = "pistol",
    authRevision = 0;
  const $ = (id) => document.getElementById(id),
    auth = $("account-dialog"),
    crates = $("crates-dialog"),
    form = $("account-form");
  const reel = createCrateReel({ onTick: onReelTick });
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
    $("skin-weapon").disabled = busy;
    $("close-crates").disabled = false;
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
    $("auth-tabs").hidden = !!user;
    $("account-help").hidden = !!user;
    if (user) $("account-title").textContent = "ACCOUNT";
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

    const owned = $("skin-inventory");
    owned.replaceChildren();
    for (const id of user ? user.weaponInventory?.[weapon] || ["steel"] : []) {
      const skin = skinById(id);
      if (!skin) continue;
      const card = skinCard(weapon, skin),
        button = document.createElement("button");
      const equipped =
        (weapon === "rpg" && user.models.rpg
          ? user.models.rpg
          : user.weaponFinishes?.[weapon] || "steel") === id;
      button.textContent = equipped
        ? "EQUIPPED · GUNSMITH"
        : "VIEW IN GUNSMITH";
      button.disabled = busy;
      button.onclick = () => {
        crates.close();
        onManageSkins(weapon, id);
      };
      card.append(button);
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
      if (body.item) await reel.spin(body.weapon || weapon, body);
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
    $("account-password").minLength = mode === "signin" ? 1 : 10;
    $("account-signin").setAttribute("aria-pressed", String(mode === "signin"));
    $("account-switch").setAttribute("aria-pressed", String(mode === "signup"));
    $("account-help").textContent =
      mode === "signin"
        ? "Use your existing username and password. Your session stays signed in on this browser."
        : "Choose a username and a password of at least 10 characters.";
    $("account-error").textContent = "";
  }
  $("open-account").onclick = () => {
    onOpen();
    setMode("signin");
    if (user) $("account-title").textContent = "ACCOUNT";
    auth.showModal();
    if (!user) $("account-user").focus();
  };
  $("close-account").onclick = () => auth.close();
  $("account-switch").onclick = () => setMode("signup");
  $("account-signin").onclick = () => setMode("signin");
  form.onsubmit = async (e) => {
    e.preventDefault();
    authRevision++;
    $("account-submit").disabled = true;
    $("account-error").textContent = "";
    const username = $("account-user").value.trim(),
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
      authRevision++;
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
  $("close-crates").onclick = () => {
    reel.skip();
    crates.close();
  };
  crates.addEventListener("cancel", () => reel.skip());
  $("open-crate").onclick = () => act({ action: "open" });
  $("manage-reward-skin").onclick = () => {
    crates.close();
    onManageSkins(weapon);
  };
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
    .then((body) => {
      if (authRevision === 0) accept(body);
    })
    .catch(() => {
      $("account-error").textContent = "Account service unavailable";
    });
  render();
  return {
    profile: () => user,
    async equipSkin(weapon, id) {
      const body = await request("/api/crates", {
        action: "equip",
        weapon,
        id,
      });
      accept(body);
      return user;
    },
    openCrates,
    update(body) {
      accept({ user: body });
    },
  };
}
