import { randomBytes } from "node:crypto";
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  renameSync,
  existsSync,
} from "node:fs";
import { resolve } from "node:path";
import { BOSSES } from "./public/boss-shared.js";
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
    return {
      unlocks: Array.isArray(this.db[token])
        ? this.db[token].filter((x) => BOSSES.some((b) => b.id === x))
        : [],
    };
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
    const values = this.get(token).unlocks;
    if (values.includes(boss)) return;
    this.db[token] = [...values, boss];
    if (!this.readOnly) {
      try {
        writeFileSync(this.file + ".tmp", JSON.stringify(this.db));
        renameSync(this.file + ".tmp", this.file);
      } catch (e) {
        console.error("Progress save failed:", e.message);
      }
    }
  }
}
