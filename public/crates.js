import { FINISHES, finishById } from "./cosmetics.js";
export function createCrates({ api, open }) {
  const $ = (s) => document.querySelector(s);
  let profile = null,
    busy = false;
  function card(f) {
    const el = document.createElement("div");
    el.className = "finish-card";
    el.style.setProperty("--finish", f.color);
    const swatch = document.createElement("div");
    swatch.className = "finish-swatch";
    const name = document.createElement("strong");
    name.textContent = f.name;
    const rarity = document.createElement("small");
    rarity.textContent = f.rarity;
    el.append(swatch, name, rarity);
    if (f.weapon) {
      const tag = document.createElement("small");
      tag.textContent = "RPG model skin";
      el.append(tag);
    }
    return el;
  }
  function render() {
    $("#crate-signin").hidden = !!profile;
    $("#crate-balance").textContent = profile
      ? `${profile.crates} ${profile.crates === 1 ? "crate" : "crates"} · ${profile.salvage} salvage`
      : "Sign in to save your finishes.";
    $("#crate-open").disabled = busy || !profile || profile.crates < 1;
    $("#crate-open").textContent = busy ? "Opening…" : "Open crate";
    $("#crate-exchange").disabled = busy || !profile || profile.salvage < 5;
    $("#finish-inventory").replaceChildren();
    for (const id of profile?.inventory || []) {
      const f = finishById(id);
      if (!f) continue;
      const c = card(f),
        button = document.createElement("button");
      const skinEquipped = f.weapon && profile.weaponSkins?.[f.weapon] === id;
      button.textContent = f.weapon
        ? skinEquipped
          ? "Unequip RPG skin"
          : "Equip on RPG"
        : id === profile.equipped
          ? "Equipped"
          : "Equip";
      button.disabled = busy || (!f.weapon && id === profile.equipped);
      button.onclick = () =>
        act(
          skinEquipped
            ? { action: "unequip-skin", weapon: f.weapon }
            : { action: "equip", finish: id },
        );
      c.append(button);
      $("#finish-inventory").append(c);
    }
  }
  async function refresh() {
    try {
      const d = await api("/api/crates");
      profile = d.profile;
    } catch {
      profile = null;
    }
    render();
  }
  async function act(data) {
    if (busy) return;
    busy = true;
    render();
    $("#crate-error").textContent = "";
    try {
      const d = await api("/api/crates", data);
      profile = d.profile;
      if (data.action === "open") {
        const result = $("#crate-result");
        result.replaceChildren();
        result.classList.add("opening");
        result.setAttribute("aria-busy", "true");
        const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches,
          start = performance.now();
        await new Promise((resolve) => {
          const tick = () => {
            result.replaceChildren(
              card(
                FINISHES[
                  Math.floor((performance.now() - start) / 100) %
                    FINISHES.length
                ],
              ),
            );
            if (performance.now() - start > (reduce ? 0 : 1300)) resolve();
            else setTimeout(tick, 100);
          };
          tick();
        });
        result.classList.remove("opening");
        result.setAttribute("aria-busy", "false");
        const prize = card(d.reward),
          text = document.createElement("p");
        text.textContent = d.duplicate
          ? "Already owned · +1 salvage"
          : "New finish unlocked";
        prize.append(text);
        result.replaceChildren(prize);
      }
    } catch (e) {
      $("#crate-error").textContent = e.message;
    } finally {
      busy = false;
      render();
    }
  }
  $("#crate-signin").onclick = () => {
    $("#crates").close();
    open("account");
  };
  $("#crate-button").onclick = () => {
    open("crates");
    refresh();
  };
  $("#crate-open").onclick = () => act({ action: "open" });
  $("#crate-exchange").onclick = () => act({ action: "exchange" });
  const odds = $("#crate-odds");
  for (const rarity of ["Common", "Uncommon", "Rare", "Epic", "Legendary"]) {
    const line = document.createElement("span");
    line.textContent = `${rarity} ${FINISHES.filter((f) => f.rarity === rarity).reduce((n, f) => n + f.weight, 0) / 100}%`;
    odds.append(line);
  }
  return { refresh };
}
