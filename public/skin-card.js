import { weaponCategory } from "./catalog.js";
import { WEAPONS } from "./shared.js";
export const RARITY_COLORS = {
  Standard: "#718696",
  Common: "#8cabc2",
  Uncommon: "#5478dc",
  Rare: "#9870e5",
  Epic: "#dc63bc",
  Legendary: "#e4ba5c",
};
export function skinCard(weapon, skin) {
  const card = document.createElement("article");
  card.className = "skin-item " + skin.rarity.toLowerCase();
  card.style.setProperty("--rarity", RARITY_COLORS[skin.rarity]);
  card.style.setProperty(
    "--finish",
    "#" + skin.color.toString(16).padStart(6, "0"),
  );
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 180 70");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(svg.namespaceURI, "path");
  path.setAttribute(
    "d",
    weaponCategory(weapon) === "Pistol"
      ? "M18 12h141v24H94l-5 8H69L57 66H29l15-39H18z"
      : weapon === "rpg"
        ? "M8 26h155v17H82l-8 18H61l4-18H8zM29 15h15v11H29z"
        : weapon === "shotgun"
          ? "M4 27h41l12-8h52v4h67v8h-61v8H78l-11 7H50L28 58H4V45l27-12H4z"
          : "M4 22h25l12-8h59v-4h7v9h56v-5h5v11h10v6h-63l-9 8h-9l8 22-14 5-14-29H65l-3 18H49l4-20H28L4 48z",
  );
  svg.append(path);
  const name = document.createElement("strong"),
    gun = document.createElement("small"),
    rarity = document.createElement("span");
  name.textContent = skin.name;
  gun.textContent = WEAPONS[weapon].name;
  rarity.textContent = skin.rarity.toUpperCase();
  card.append(svg, gun, name, rarity);
  return card;
}
