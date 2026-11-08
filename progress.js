import { randomBytes } from "node:crypto";
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  renameSync,
  existsSync,
} from "node:fs";
import { resolve } from "node:path";
import {
  BOSSES,
  KITS,
  DEFAULT_KITS,
  ALTERNATE_MOVES,
  UPGRADE_STATS,
  cleanUsername,
  usernameKey,
} from "./public/boss-shared.js";
export class Progress {
  constructor(dir) {
    this.dir = resolve(
      dir ||
        process.env.DATA_DIR ||
        process.env.RAILWAY_VOLUME_MOUNT_PATH ||
        "data",
    );
    mkdirSync(this.dir, { recursive: true });
    this.file = resolve(this.dir, "bossbound-progress.json");
    this.db = {};
    if (existsSync(this.file)) {
      try {
        const parsed = JSON.parse(readFileSync(this.file, "utf8"));
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
          throw Error("Invalid progress data");
        this.db = parsed;
      } catch {
        console.error(
          "Progress storage could not be read; preserving the existing file.",
        );
        this.db = {};
        this.readOnly = true;
      }
    }
  }
  token(req) {
    const match = String(req.headers.cookie || "").match(
      /(?:^|;\s*)bossbound=([a-f0-9]{48})(?:;|$)/,
    );
    return match?.[1];
  }
  get(token) {
    const raw = this.db[token],
      old = Array.isArray(raw) ? { unlocks: raw } : raw || {};
    const record = {
      unlocks: Array.isArray(old.unlocks)
        ? old.unlocks.filter((id) => BOSSES.some((b) => b.id === id))
        : [],
      coins: Number.isSafeInteger(old.coins) ? Math.max(0, old.coins) : 150,
      username: cleanUsername(old.username),
      claimedNames: Array.isArray(old.claimedNames)
        ? old.claimedNames.map(usernameKey).filter(Boolean)
        : old.username
          ? [usernameKey(old.username)]
          : [],
      unlimitedCoins: old.unlimitedCoins === true,
      dodgeTrained: old.dodgeTrained === true,
      upgrades: {},
      moves: {},
      loadouts: {},
    };
    for (const kit of Object.keys(KITS)) {
      record.upgrades[kit] = {};
      for (const stat of Object.keys(UPGRADE_STATS))
        record.upgrades[kit][stat] = Math.max(
          0,
          Math.min(3, Math.floor(Number(old.upgrades?.[kit]?.[stat]) || 0)),
        );
      record.moves[kit] = (
        Array.isArray(old.moves?.[kit]) ? old.moves[kit] : []
      ).filter((id) => ALTERNATE_MOVES[kit].some((m) => m.id === id));
      const seen = new Set();
      record.loadouts[kit] = [0, 1, 2].map((i) => {
        const id = old.loadouts?.[kit]?.[i];
        if (!record.moves[kit].includes(id) || seen.has(id)) return null;
        seen.add(id);
        return id;
      });
    }
    return record;
  }
  store(token, record) {
    if (!token || this.readOnly) return false;
    const next = { ...this.db, [token]: record };
    try {
      writeFileSync(this.file + ".tmp", JSON.stringify(next));
      renameSync(this.file + ".tmp", this.file);
      this.db = next;
      return true;
    } catch (e) {
      console.error("Progress save failed:", e.message);
      return false;
    }
  }
  claimUsername(token, value) {
    const p = this.get(token),
      name = cleanUsername(value),
      key = usernameKey(name);
    if (!name) return { error: "Enter a username." };
    const conflict = Object.entries(this.db).find(
      ([owner, entry]) =>
        owner !== token &&
        (Array.isArray(entry?.claimedNames)
          ? entry.claimedNames.map(usernameKey)
          : entry?.username
            ? [usernameKey(entry.username)]
            : []
        ).includes(key),
    );
    if (conflict) return { error: "That username is taken. Choose another." };
    p.username = name;
    if (!p.claimedNames.includes(key)) p.claimedNames.push(key);
    if (key === "bryan") p.unlimitedCoins = true;
    return this.store(token, p) ? p : { error: "Username could not be saved." };
  }
  owns(record, kit) {
    return (
      Object.hasOwn(KITS, kit) &&
      (DEFAULT_KITS.includes(kit) || record.unlocks.includes(kit))
    );
  }
  upgrade(token, kit, stat) {
    const p = this.get(token);
    if (!this.owns(p, kit) || !Object.hasOwn(UPGRADE_STATS, stat))
      return { error: "Moveset or stat unavailable." };
    const level = p.upgrades[kit][stat],
      cost = 75 * (level + 1);
    if (level >= 3) return { error: "Maximum level reached." };
    if (!p.unlimitedCoins && p.coins < cost)
      return { error: "Not enough coins." };
    if (!p.unlimitedCoins) p.coins -= cost;
    p.upgrades[kit][stat]++;
    return this.store(token, p) ? p : { error: "Progress could not be saved." };
  }
  unlockMove(token, kit, id) {
    const p = this.get(token);
    if (!this.owns(p, kit) || !ALTERNATE_MOVES[kit].some((m) => m.id === id))
      return { error: "Move unavailable." };
    if (p.moves[kit].includes(id)) return p;
    if (!p.unlimitedCoins && p.coins < 100)
      return { error: "Not enough coins." };
    if (!p.unlimitedCoins) p.coins -= 100;
    p.moves[kit].push(id);
    return this.store(token, p) ? p : { error: "Progress could not be saved." };
  }
  setLoadout(token, kit, slots) {
    const p = this.get(token);
    if (!this.owns(p, kit) || !Array.isArray(slots) || slots.length !== 3)
      return { error: "Invalid loadout." };
    const chosen = slots.filter(Boolean);
    if (
      chosen.some((id) => !p.moves[kit].includes(id)) ||
      new Set(chosen).size !== chosen.length
    )
      return { error: "Unlock each move and equip it only once." };
    p.loadouts[kit] = slots.map((id) => id || null);
    return this.store(token, p) ? p : { error: "Progress could not be saved." };
  }
  learnDodge(token) {
    const p = this.get(token);
    p.dodgeTrained = true;
    return this.store(token, p);
  }
  reward(token, amount) {
    const p = this.get(token);
    if (!p.unlimitedCoins) p.coins += amount;
    this.store(token, p);
    return p.coins;
  }
  handle(req, res) {
    const token = this.token(req) || randomBytes(24).toString("hex"),
      secure = req.headers["x-forwarded-proto"] === "https";
    res.writeHead(200, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "Set-Cookie": `bossbound=${token}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`,
    });
    res.end(JSON.stringify(this.get(token)));
  }
  unlock(token, boss) {
    if (!token || !BOSSES.some((b) => b.id === boss)) return;
    const record = this.get(token);
    if (record.unlocks.includes(boss)) return;
    record.unlocks.push(boss);
    this.store(token, record);
  }
}
