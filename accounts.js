import {
  randomBytes,
  randomUUID,
  createHash,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import { mkdirSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import { join } from "node:path";
const derive = promisify(scrypt),
  digest = (s) => createHash("sha256").update(s).digest("hex"),
  COOKIE = "checkfire_session",
  AGE = 30 * 86400;
const publicUser = (u) => (u ? { id: u.id, username: u.username } : null);
export class Accounts {
  constructor(dir, storage = {}) {
    this.storage = {
      persistentVolume: !!storage.persistentVolume,
      railway: !!storage.railway,
    };
    this.dir = dir;
    this.file = join(dir, "accounts.json");
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    try {
      this.state = JSON.parse(readFileSync(this.file, "utf8"));
      if (
        this.state.version !== 1 ||
        !Array.isArray(this.state.users) ||
        !Array.isArray(this.state.sessions)
      )
        throw Error("Invalid account store");
    } catch (e) {
      if (e.code !== "ENOENT") throw e;
      this.state = { version: 1, users: [], sessions: [] };
      this.commit(this.state);
    }
    this.limits = new Map();
  }
  commit(next) {
    const temp = this.file + ".tmp";
    writeFileSync(temp, JSON.stringify(next), { mode: 0o600 });
    renameSync(temp, this.file);
    this.state = next;
  }
  cookieToken(headers) {
    const raw = String(headers.cookie || "")
      .split(";")
      .map((s) => s.trim())
      .find((s) => s.startsWith(COOKIE + "="));
    const token = raw?.slice(COOKIE.length + 1);
    return token && /^[a-f0-9]{64}$/.test(token) ? token : null;
  }
  user(headers) {
    const token = this.cookieToken(headers);
    if (!token) return null;
    const session = this.state.sessions.find(
      (s) => s.hash === digest(token) && s.expires > Date.now(),
    );
    return publicUser(
      session && this.state.users.find((u) => u.id === session.userId),
    );
  }
  session(user) {
    const token = randomBytes(32).toString("hex"),
      now = Date.now(),
      active = this.state.sessions.filter((s) => s.expires > now),
      keep = new Set(
        active
          .filter((s) => s.userId === user.id)
          .slice(-4)
          .map((s) => s.hash),
      ),
      sessions = active
        .filter((s) => s.userId !== user.id || keep.has(s.hash))
        .slice(-4999);
    sessions.push({
      hash: digest(token),
      userId: user.id,
      expires: now + AGE * 1000,
    });
    return { token, sessions };
  }
  limit(req) {
    const forwarded = process.env.RAILWAY_ENVIRONMENT_ID
      ? String(req.headers["x-forwarded-for"] || "")
          .split(",")
          .at(-1)
          .trim()
      : "";
    const key = (forwarded || req.socket.remoteAddress || "local").slice(0, 64),
      now = Date.now();
    if (this.limits.size > 10000)
      for (const [k, v] of this.limits)
        if (v.until < now) this.limits.delete(k);
    const entry = this.limits.get(key) || { count: 0, until: now + 10 * 60000 };
    if (now > entry.until) {
      entry.count = 0;
      entry.until = now + 10 * 60000;
    }
    entry.count++;
    this.limits.set(key, entry);
    return entry.count <= 20;
  }
  sameOrigin(req) {
    if (!req.headers.origin) return true;
    try {
      return new URL(req.headers.origin).host === req.headers.host;
    } catch {
      return false;
    }
  }
  setCookie(req, token) {
    return (
      COOKIE +
      "=" +
      token +
      "; HttpOnly; SameSite=Lax; Path=/; Max-Age=" +
      AGE +
      (req.socket.encrypted || req.headers["x-forwarded-proto"] === "https"
        ? "; Secure"
        : "")
    );
  }
  async handle(req, res, path) {
    if (!path.startsWith("/api/")) return false;
    const json = (status, data, headers = {}) => {
      res.writeHead(status, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        ...headers,
      });
      res.end(JSON.stringify(data));
    };
    if (path === "/api/me" && req.method === "GET") {
      json(200, { user: this.user(req.headers), storage: this.storage });
      return true;
    }
    if (!["/api/login", "/api/register", "/api/logout"].includes(path)) {
      json(404, { error: "not_found" });
      return true;
    }
    if (req.method !== "POST") {
      json(405, { error: "method_not_allowed" }, { Allow: "POST" });
      return true;
    }
    if (!this.sameOrigin(req)) {
      json(403, { error: "invalid_origin" });
      return true;
    }
    const native = !String(req.headers.accept || "").includes(
      "application/json",
    );
    let data = {};
    let size = 0;
    try {
      let text = "";
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 8192) {
          json(413, { error: "request_too_large" });
          return true;
        }
        text += chunk;
      }
      data = String(req.headers["content-type"] || "").includes(
        "application/json",
      )
        ? JSON.parse(text || "{}")
        : Object.fromEntries(new URLSearchParams(text));
      if (!data || typeof data !== "object") throw Error("Invalid body");
    } catch {
      json(400, { error: "invalid_request" });
      return true;
    }
    const returnTo =
      typeof data.returnTo === "string" &&
      /^\/(?:\?room=[a-f0-9]{6})?$/i.test(data.returnTo)
        ? data.returnTo
        : "/";
    const reply = (status, payload, token) => {
      const headers = token ? { "Set-Cookie": this.setCookie(req, token) } : {};
      if (native) {
        const error = payload.error
          ? "authError=" +
            encodeURIComponent(payload.error) +
            "&authMode=" +
            (path === "/api/register" ? "register" : "login")
          : "";
        res.writeHead(303, {
          "Cache-Control": "no-store",
          Location:
            returnTo +
            (error ? (returnTo.includes("?") ? "&" : "?") + error : ""),
          ...headers,
        });
        res.end();
      } else json(status, payload, headers);
    };
    if (path === "/api/logout") {
      const token = this.cookieToken(req.headers);
      if (token)
        this.commit({
          ...this.state,
          sessions: this.state.sessions.filter((s) => s.hash !== digest(token)),
        });
      res.setHeader(
        "Set-Cookie",
        COOKIE +
          "=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0" +
          (req.headers["x-forwarded-proto"] === "https" ? "; Secure" : ""),
      );
      reply(200, { user: null });
      return true;
    }
    if (!this.limit(req)) {
      reply(429, { error: "too_many_attempts" });
      return true;
    }
    const username =
        typeof data.username === "string" ? data.username.trim() : "",
      password = typeof data.password === "string" ? data.password : "";
    if (
      !/^[A-Za-z][A-Za-z0-9_]{2,19}$/.test(username) ||
      password.length < 8 ||
      password.length > 128
    ) {
      reply(400, { error: "invalid_credentials_format" });
      return true;
    }
    const key = username.toLowerCase();
    try {
      if (path === "/api/register") {
        if (this.state.users.some((u) => u.key === key)) {
          reply(409, { error: "username_unavailable" });
          return true;
        }
        const salt = randomBytes(16).toString("hex"),
          hash = Buffer.from(await derive(password, salt, 64)).toString("hex");
        if (this.state.users.some((u) => u.key === key)) {
          reply(409, { error: "username_unavailable" });
          return true;
        }
        const u = {
            id: randomUUID(),
            username,
            key,
            salt,
            hash,
            createdAt: Date.now(),
          },
          session = this.session(u);
        this.commit({
          ...this.state,
          users: [...this.state.users, u],
          sessions: session.sessions,
        });
        reply(201, { user: publicUser(u) }, session.token);
      } else {
        const u = this.state.users.find((u) => u.key === key),
          result = Buffer.from(
            await derive(
              password,
              u?.salt || "00000000000000000000000000000000",
              64,
            ),
          ),
          correct = u && timingSafeEqual(result, Buffer.from(u.hash, "hex"));
        if (!correct) {
          reply(401, {
            error: u ? "invalid_credentials" : "account_not_found",
          });
          return true;
        }
        const session = this.session(u);
        this.commit({ ...this.state, sessions: session.sessions });
        reply(200, { user: publicUser(u) }, session.token);
      }
    } catch {
      reply(503, { error: "account_store_unavailable" });
    }
    return true;
  }
}
