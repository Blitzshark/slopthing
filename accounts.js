import {
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { promisify } from "node:util";
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  renameSync,
  existsSync,
  copyFileSync,
} from "node:fs";
import { resolve } from "node:path";
import { CLASSES } from "./public/shared.js";
const scrypt = promisify(scryptCallback),
  hash = (s) => createHash("sha256").update(s).digest("hex"),
  DAYS = 30 * 86400000;
export class Accounts {
  constructor(dir) {
    const root = process.cwd(),
      declared = process.env.RAILWAY_VOLUME_MOUNT_PATH;
    let mounted = false;
    try {
      mounted = readFileSync("/proc/self/mountinfo", "utf8")
        .split("\n")
        .some((l) => l.split(" ")[4] === "/data");
    } catch {}
    this.dir = resolve(
      dir ||
        process.env.DATA_DIR ||
        declared ||
        (mounted ? "/data" : resolve(root, "data")),
    );
    this.persistent =
      (!!declared &&
        (this.dir === resolve(declared) ||
          this.dir.startsWith(resolve(declared) + "/"))) ||
      (mounted && (this.dir === "/data" || this.dir.startsWith("/data/")));
    this.railway = !!process.env.RAILWAY_ENVIRONMENT_ID;
    mkdirSync(this.dir, { recursive: true });
    this.file = resolve(this.dir, "tag-accounts.json");
    const fallback = resolve(root, "data/tag-accounts.json");
    if (
      !dir &&
      this.file !== fallback &&
      !existsSync(this.file) &&
      existsSync(fallback)
    )
      copyFileSync(fallback, this.file);
    this.db = { version: 1, users: [], sessions: [] };
    if (existsSync(this.file)) {
      const db = JSON.parse(readFileSync(this.file, "utf8"));
      if (
        db.version !== 1 ||
        !Array.isArray(db.users) ||
        !Array.isArray(db.sessions)
      )
        throw Error("Invalid account store");
      this.db = db;
    }
    let migrated = false;
    for (const u of this.db.users) {
      if (u.classId === "courier") {
        u.classId = "mimic";
        migrated = true;
      }
      if (u.unlocked?.includes("courier")) {
        u.unlocked = [
          ...new Set(u.unlocked.map((c) => (c === "courier" ? "mimic" : c))),
        ];
        migrated = true;
      }
    }
    if (migrated) this.save();
    this.attempts = new Map();
  }
  save() {
    const file = this.file + ".tmp";
    writeFileSync(file, JSON.stringify(this.db), { mode: 0o600 });
    renameSync(file, this.file);
  }
  user(req) {
    const value = String(req.headers.cookie || "")
      .split(";")
      .map((s) => s.trim())
      .find((s) => s.startsWith("tag_session="))
      ?.slice(12);
    if (!value || value.length > 128) return null;
    const session = this.db.sessions.find(
      (s) => s.token === hash(value) && s.expires > Date.now(),
    );
    return session
      ? this.db.users.find((u) => u.id === session.user) || null
      : null;
  }
  public(u) {
    return u
      ? {
          id: u.id,
          name: u.name,
          credits: u.credits ?? 100,
          unlocked: u.unlocked || ["guard"],
          classId: u.classId || "guard",
        }
      : null;
  }
  session(res, u, req) {
    const token = randomBytes(32).toString("hex");
    this.db.sessions = this.db.sessions
      .filter((s) => s.expires > Date.now() && s.user !== u.id)
      .concat(
        this.db.sessions
          .filter((s) => s.user === u.id && s.expires > Date.now())
          .slice(-4),
      );
    this.db.sessions.push({
      token: hash(token),
      user: u.id,
      expires: Date.now() + DAYS,
    });
    this.save();
    const secure =
      req.socket.encrypted || req.headers["x-forwarded-proto"] === "https";
    res.setHeader(
      "Set-Cookie",
      `tag_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${DAYS / 1000}${secure ? "; Secure" : ""}`,
    );
  }
  async handle(req, res, path) {
    if (!path.startsWith("/api/")) return false;
    const json = (status, data) => {
      res.writeHead(status, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify(data));
      return true;
    };
    if (path === "/api/me" && req.method === "GET")
      return json(200, {
        user: this.public(this.user(req)),
        storageWarning: this.railway && !this.persistent,
      });
    if (
      ![
        "/api/login",
        "/api/register",
        "/api/logout",
        "/api/unlock",
        "/api/class",
      ].includes(path) ||
      req.method !== "POST"
    )
      return json(404, { error: "Not found" });
    if (req.headers.origin) {
      try {
        if (new URL(req.headers.origin).host !== req.headers.host)
          return json(403, { error: "Invalid origin" });
      } catch {
        return json(403, { error: "Invalid origin" });
      }
    }
    let body = "";
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 4096) return json(413, { error: "Request too large" });
    }
    let data;
    try {
      data = req.headers["content-type"]?.includes("application/json")
        ? JSON.parse(body)
        : Object.fromEntries(new URLSearchParams(body));
    } catch {
      return json(400, { error: "Invalid request" });
    }
    if (!data || typeof data !== "object" || Array.isArray(data))
      return json(400, { error: "Invalid request" });
    const native = !String(req.headers.accept || "").includes(
      "application/json",
    );
    const fail = (status, error) => {
      if (native) {
        res.writeHead(303, {
          Location: "/?authError=" + encodeURIComponent(error),
        });
        res.end();
        return true;
      }
      return json(status, { error });
    };
    if (path === "/api/logout") {
      const u = this.user(req),
        token = String(req.headers.cookie || "").match(
          /(?:^|;\s*)tag_session=([^;]+)/,
        )?.[1];
      if (token)
        this.db.sessions = this.db.sessions.filter(
          (s) => s.token !== hash(token),
        );
      this.save();
      res.setHeader(
        "Set-Cookie",
        "tag_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0",
      );
      if (native) {
        res.writeHead(303, { Location: "/" });
        res.end();
        return true;
      }
      return json(200, { ok: true });
    }
    if (path === "/api/unlock" || path === "/api/class") {
      const u = this.user(req);
      if (!u) return fail(401, "Sign in required");
      const c = Object.hasOwn(CLASSES, data.classId)
        ? CLASSES[data.classId]
        : null;
      if (!c) return fail(400, "Unknown class");
      u.unlocked ??= ["guard"];
      u.credits ??= 100;
      if (path === "/api/unlock" && !u.unlocked.includes(data.classId)) {
        if (u.credits < c.cost) return fail(400, "Not enough credits");
        u.credits -= c.cost;
        u.unlocked.push(data.classId);
      }
      if (!u.unlocked.includes(data.classId))
        return fail(403, "Class is locked");
      u.classId = data.classId;
      this.save();
      return json(200, { user: this.public(u) });
    }
    const key = req.socket.remoteAddress || "local",
      now = Date.now();
    let limit = this.attempts.get(key);
    if (!limit || now > limit.until) {
      limit = { count: 0, until: now + 600000 };
      this.attempts.set(key, limit);
    }
    if (++limit.count > 30)
      return fail(429, "Too many attempts. Try again in 10 minutes.");
    if (this.attempts.size > 2000)
      for (const [k, v] of this.attempts)
        if (v.until < now) this.attempts.delete(k);
    const name = typeof data.username === "string" ? data.username.trim() : "",
      password = typeof data.password === "string" ? data.password : "";
    if (
      !/^[A-Za-z][A-Za-z0-9_]{2,19}$/.test(name) ||
      password.length < 8 ||
      password.length > 128
    )
      return fail(
        400,
        "Use a 3–20 character username and an 8–128 character password.",
      );
    let u = this.db.users.find(
      (u) => u.name.toLowerCase() === name.toLowerCase(),
    );
    if (path === "/api/register") {
      if (u) return fail(409, "Username already exists. Use Log in.");
      const salt = randomBytes(16).toString("hex"),
        digest = (await scrypt(password, salt, 64)).toString("hex");
      // Recheck after async hashing so simultaneous registrations cannot duplicate a name.
      if (
        this.db.users.some((u) => u.name.toLowerCase() === name.toLowerCase())
      )
        return fail(409, "Username already exists. Use Log in.");
      u = {
        id: randomBytes(12).toString("hex"),
        name,
        salt,
        digest,
        credits: 100,
        unlocked: ["guard"],
        classId: "guard",
      };
      this.db.users.push(u);
    } else {
      const digest = await scrypt(password, u?.salt || "missing-account", 64);
      if (!u || !timingSafeEqual(digest, Buffer.from(u.digest, "hex")))
        return fail(401, "Username or password is incorrect.");
    }
    this.session(res, u, req);
    limit.count = 0;
    if (native) {
      res.writeHead(303, { Location: "/" });
      res.end();
      return true;
    }
    return json(200, { user: this.public(u) });
  }
  reward(id, credits) {
    const u = this.db.users.find((u) => u.id === id);
    if (u) {
      u.credits = (u.credits ?? 100) + credits;
      this.save();
    }
  }
}
