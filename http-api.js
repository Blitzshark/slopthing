import { skinById } from "./public/cosmetics.js";
import { randomBytes } from "node:crypto";
import { hashToken } from "./accounts.js";
const cookieToken = (req) =>
  req.headers.cookie
    ?.split(";")
    .map((s) => s.trim())
    .find((s) => s.startsWith("session="))
    ?.slice(8) || null;
export function createAccountApi({ accounts, players, tickets }) {
  const limits = new Map();
  const json = (res, status, data) => {
    res.writeHead(status, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(JSON.stringify(data));
  };
  const secure = (req) =>
    req.socket.encrypted || req.headers["x-forwarded-proto"] === "https";
  function cookie(req, res, token, clear = false) {
    res.setHeader(
      "Set-Cookie",
      `session=${clear ? "" : token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${clear ? 0 : 90 * 86400}${secure(req) ? "; Secure" : ""}`,
    );
  }
  function ticket(account, token) {
    const value = randomBytes(24).toString("hex");
    tickets.set(value, {
      accountId: account?.id || null,
      sessionHash: token ? hashToken(token) : null,
      expires: Date.now() + 10000,
    });
    return value;
  }
  function allowed(req, key, count) {
    const ip = req.socket.remoteAddress || "unknown",
      id = ip + ":" + key,
      now = Date.now(),
      entry = limits.get(id);
    if (!entry || entry.until < now) {
      limits.set(id, { count: 1, until: now + 60000 });
      return true;
    }
    return ++entry.count <= count;
  }
  return async (req, res) => {
    const path = req.url?.split("?")[0];
    if (!path?.startsWith("/api/")) return false;
    const token = cookieToken(req),
      account = accounts.current(token);
    if (path === "/api/me" && req.method === "GET") {
      if (account) {
        accounts.renew(token);
        cookie(req, res, token);
      }
      json(res, 200, {
        user: account ? accounts.profile(account.id) : null,
        wsTicket: ticket(account, token),
      });
      return true;
    }
    if (
      !["/api/signup", "/api/signin", "/api/signout", "/api/crates"].includes(
        path,
      )
    ) {
      json(res, 404, { error: "Not found" });
      return true;
    }
    if (req.method !== "POST") {
      json(res, 405, { error: "Use POST" });
      return true;
    }
    const origin = req.headers.origin;
    if (
      origin &&
      origin !== `http://${req.headers.host}` &&
      origin !== `https://${req.headers.host}`
    ) {
      json(res, 403, { error: "Invalid origin" });
      return true;
    }
    if (!req.headers["content-type"]?.startsWith("application/json")) {
      json(res, 415, { error: "JSON required" });
      return true;
    }
    if (!allowed(req, path, path === "/api/crates" ? 20 : 10)) {
      json(res, 429, { error: "Too many requests. Try again shortly." });
      return true;
    }
    try {
      let body = "";
      for await (const chunk of req) {
        body += chunk;
        if (Buffer.byteLength(body) > 8192) {
          json(res, 413, { error: "Request too large" });
          return true;
        }
      }
      const data = JSON.parse(body || "{}");
      if (!data || typeof data !== "object") throw Error("Invalid request");
      if (path === "/api/signup" || path === "/api/signin") {
        const a =
          path === "/api/signup"
            ? await accounts.register(data.username, data.password)
            : await accounts.login(data.username, data.password);
        const session = accounts.session(a.id);
        cookie(req, res, session);
        json(res, 200, {
          user: accounts.profile(a.id),
          wsTicket: ticket(a, session),
        });
        return true;
      }
      if (path === "/api/signout") {
        accounts.logout(token);
        cookie(req, res, "", true);
        for (const p of players.values())
          if (p.sessionHash && token && p.sessionHash === hashToken(token)) {
            p.accountId = null;
            p.sessionHash = null;
            p.username = "Guest";
            p.finish = "steel";
            p.finishes = {};
            p.models = {};
          }
        json(res, 200, { user: null, wsTicket: ticket(null, null) });
        return true;
      }
      if (!account) {
        json(res, 401, {
          error: "Sign in to open crates and equip owned skins.",
        });
        return true;
      }
      let result;
      if (data.action === "open")
        result = accounts.openCrate(
          account.id,
          undefined,
          data.weapon || "pistol",
        );
      else if (data.action === "equip")
        result = {
          profile: accounts.equip(
            account.id,
            data.id,
            data.weapon || skinById(data.id)?.weapon || "pistol",
          ),
        };
      else if (data.action === "factory-model")
        result = { profile: accounts.clearModel(account.id) };
      else throw Error("Unknown crate action");
      for (const p of players.values())
        if (p.accountId === account.id) {
          const profile = result.profile;
          p.finish = profile.finish;
          p.finishes = profile.weaponFinishes;
          p.models = profile.models;
        }
      json(res, 200, { ...result, user: result.profile });
      return true;
    } catch (e) {
      json(res, 400, {
        error:
          e instanceof SyntaxError
            ? "Invalid JSON"
            : e.message?.includes("SQLITE")
              ? "Request failed"
              : e.message || "Request failed",
      });
      return true;
    }
  };
}
export { cookieToken };
