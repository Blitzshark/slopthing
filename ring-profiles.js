import { randomBytes } from "node:crypto";
import { readFileSync, existsSync, mkdirSync } from "node:fs";
import { writeFile, rename } from "node:fs/promises";
import { resolve } from "node:path";
import { cleanName, cleanColor, usernameKey } from "./public/ring-shared.js";
export class Profiles {
  constructor(dir) {
    this.dir = resolve(
      dir ||
        process.env.DATA_DIR ||
        process.env.RAILWAY_VOLUME_MOUNT_PATH ||
        "data",
    );
    mkdirSync(this.dir, { recursive: true });
    this.file = resolve(this.dir, "ringfall-profiles.json");
    this.db = {};
    this.legacy = {};
    this.revision = 0;
    this.saved = 0;
    try {
      if (existsSync(this.file)) {
        this.db = JSON.parse(readFileSync(this.file, "utf8"));
        if (!this.db || typeof this.db !== "object" || Array.isArray(this.db))
          throw Error("Invalid profile data");
      } else {
        const old = resolve(this.dir, "bossbound-progress.json");
        if (existsSync(old)) {
          this.legacy = JSON.parse(readFileSync(old, "utf8"));
          if (
            !this.legacy ||
            typeof this.legacy !== "object" ||
            Array.isArray(this.legacy)
          )
            throw Error("Invalid legacy profile data");
        }
      }
    } catch {
      this.db = {};
      this.legacy = {};
      this.readOnly = true;
      console.error(
        "Profile data could not be read; preserving the saved file.",
      );
    }
    for (const token of Object.keys(this.legacy))
      this.db[token] = this.get(token);
  }
  token(req) {
    for (const name of ["ringfall", "bossbound"]) {
      const m = String(req.headers.cookie || "").match(
        new RegExp("(?:^|;\\s*)" + name + "=([a-f0-9]{48})(?:;|$)"),
      );
      if (m) return m[1];
    }
    return null;
  }
  get(token) {
    const old = this.db[token] || this.legacy[token] || {};
    return {
      username: cleanName(old.username),
      claimedNames: Array.isArray(old.claimedNames)
        ? old.claimedNames.map(usernameKey)
        : old.username
          ? [usernameKey(old.username)]
          : [],
      color: cleanColor(old.color),
      wins: Number.isSafeInteger(old.wins) ? old.wins : 0,
      rounds: Number.isSafeInteger(old.rounds) ? old.rounds : 0,
      kos: Number.isSafeInteger(old.kos) ? old.kos : 0,
    };
  }
  claim(token, name, color) {
    name =
      cleanName(name) ||
      this.get(token).username ||
      "Player-" + token.slice(0, 6);
    const key = usernameKey(name);
    for (const [owner, value] of Object.entries({ ...this.legacy, ...this.db }))
      if (
        owner !== token &&
        (Array.isArray(value?.claimedNames)
          ? value.claimedNames
          : [value?.username]
        ).some((n) => usernameKey(n) === key)
      )
        return { error: "That username is taken. Choose another." };
    const p = this.get(token);
    p.username = name;
    if (!p.claimedNames.includes(key)) p.claimedNames.push(key);
    if (color) p.color = cleanColor(color);
    this.db[token] = p;
    this.changed();
    return { ...p };
  }
  award(rows, winner, players) {
    for (const row of rows) {
      const p = players.get(row.id);
      if (!p || p.bot || !p.profileId) continue;
      const data = this.get(p.profileId);
      data.rounds++;
      data.kos += row.kos;
      if (row.id === winner) data.wins++;
      this.db[p.profileId] = data;
    }
    this.changed();
  }
  changed() {
    this.revision++;
    clearTimeout(this.timer);
    if (!this.readOnly) this.timer = setTimeout(() => this.flush(), 80);
  }
  async flush() {
    clearTimeout(this.timer);
    if (this.readOnly) return;
    if (this.writing) {
      await this.writing;
      if (this.saved < this.revision) return this.flush();
      return;
    }
    this.writing = (async () => {
      while (this.saved < this.revision) {
        const revision = this.revision,
          body = JSON.stringify(this.db);
        try {
          await writeFile(this.file + ".tmp", body);
          await rename(this.file + ".tmp", this.file);
          this.saved = revision;
        } catch (e) {
          console.error("Profile save failed:", e.message);
          break;
        }
      }
    })();
    await this.writing;
    this.writing = null;
  }
  handle(req, res) {
    const token = this.token(req) || randomBytes(24).toString("hex");
    res.writeHead(200, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "Set-Cookie": `ringfall=${token}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax${req.headers["x-forwarded-proto"] === "https" ? "; Secure" : ""}`,
    });
    res.end(JSON.stringify(this.get(token)));
  }
}
