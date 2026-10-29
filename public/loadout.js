import { WEAPON_IDS } from "./catalog.js";
export const FIREARMS = WEAPON_IDS.filter(
  (id) => !["knife", "grenade", "flash", "axe"].includes(id),
);
export function randomWeapons(random = Math.random) {
  const pool = [...FIREARMS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 3);
}
export const canEquip = (p, id) =>
  !p.slots ||
  p.slots.includes(id) ||
  ["knife", "grenade", "flash", "axe"].includes(id);
