import { randomBytes } from "node:crypto";
import { readFileSync, mkdirSync, writeFileSync, renameSync } from "node:fs";
import { dirname } from "node:path";
import { SPELLS, SPELL_IDS } from "./public/spells.js";
import {
  STARTER_CARDS,
  STARTER_COINS,
  cardPrice,
  validCollection,
} from "./public/cards.js";
export class Profiles {
  constructor(file = null) {
    this.file = file;
    this.data = new Map();
    if (file) {
      try {
        const saved = JSON.parse(readFileSync(file, "utf8"));
        for (const [id, p] of Object.entries(saved))
          if (
            /^[a-f0-9]{48}$/.test(id) &&
            Number.isSafeInteger(p.coins) &&
            p.coins >= 0
          )
            this.data.set(id, {
              coins: p.coins,
              owned: validCollection(p.owned),
            });
      } catch (e) {
        if (e.code !== "ENOENT") throw e;
      }
    }
  }
  get(id) {
    if (typeof id !== "string" || !/^[a-f0-9]{48}$/.test(id))
      id = randomBytes(24).toString("hex");
    if (!this.data.has(id)) {
      this.data.set(id, { coins: STARTER_COINS, owned: [...STARTER_CARDS] });
      this.save();
    }
    return { id, ...this.data.get(id) };
  }
  view(id) {
    const p = this.data.get(id);
    return { coins: p.coins, owned: [...p.owned] };
  }
  unlockAll(id) {
    const p = this.data.get(id);
    if (p && SPELL_IDS.some((s) => !p.owned.includes(s))) {
      p.owned = [...SPELL_IDS];
      this.save();
    }
    return this.view(id);
  }
  buy(id, spell) {
    const p = this.data.get(id);
    if (!p || typeof spell !== "string" || !Object.hasOwn(SPELLS, spell))
      return { ok: false, reason: "Unknown card." };
    if (p.owned.includes(spell))
      return { ok: false, reason: "Card already owned." };
    const price = cardPrice(spell);
    if (p.coins < price) return { ok: false, reason: "Not enough coins." };
    p.coins -= price;
    p.owned.push(spell);
    this.save();
    return { ok: true, spell };
  }
  award(id, amount) {
    const p = this.data.get(id);
    if (p) {
      p.coins = Math.min(1000000000, p.coins + amount);
      this.save();
    }
  }
  save() {
    if (!this.file) return;
    mkdirSync(dirname(this.file), { recursive: true });
    const tmp = this.file + ".tmp";
    writeFileSync(tmp, JSON.stringify(Object.fromEntries(this.data)), {
      mode: 0o600,
    });
    renameSync(tmp, this.file);
  }
}
export const profileCookie = (headers) => {
  const raw = headers.cookie || "";
  return raw
    .split(";")
    .map((s) => s.trim())
    .find((s) => s.startsWith("wizard_profile="))
    ?.slice(15);
};
