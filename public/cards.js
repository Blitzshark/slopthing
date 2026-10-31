import { SPELLS, SPELL_IDS } from "./spells.js";
export const STARTER_CARDS = Object.freeze([
  "shield",
  "fireball",
  "spark",
  "freeze",
  "illusion",
  "heal",
  "blink",
]);
export const STARTER_COINS = 300;
export const ROUND_COINS = Object.freeze({ win: 90, loss: 45, draw: 60 });
export const cardPrice = (id) =>
  STARTER_CARDS.includes(id)
    ? 0
    : { 2: 150, 3: 250, 4: 400, 5: 650 }[SPELLS[id]?.tier] || 150;
export const validCollection = (ids) => [
  ...new Set([
    ...STARTER_CARDS,
    ...(Array.isArray(ids) ? ids : []).filter((id) => SPELL_IDS.includes(id)),
  ]),
];
