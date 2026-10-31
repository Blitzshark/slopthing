import { sessionToken, AccountError } from "./accounts.js";
export function accountApi({ accounts, profiles, resolveProfile, onChange }) {
  const attempts = new Map();
  const json = (res, status, data) => {
    res.writeHead(status, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(JSON.stringify(data));
  };
  const cookies = (req, res, token, profile) => {
    const secure =
      req.socket.encrypted ||
      req.headers["x-forwarded-proto"]?.split(",")[0].trim() === "https";
    res.setHeader("Set-Cookie", [
      `session=${token || ""}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${token ? 90 * 86400 : 0}${secure ? "; Secure" : ""}`,
      `wizard_profile=${profile}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${secure ? "; Secure" : ""}`,
    ]);
  };
  return async (req, res, path) => {
    if (
      !["/api/me", "/api/signin", "/api/signup", "/api/signout"].includes(path)
    )
      return false;
    const token = sessionToken(req.headers),
      current = accounts.current(token);
    if (path === "/api/me" && req.method === "GET") {
      const profile = resolveProfile(req.headers, current);
      if (current) accounts.renew(token);
      cookies(req, res, current ? token : null, profile.id);
      json(res, 200, { user: current, wallet: profiles.view(profile.id) });
      return true;
    }
    if (req.method !== "POST") {
      json(res, 405, { error: "Use POST." });
      return true;
    }
    const origin = req.headers.origin;
    if (
      origin &&
      origin !== `https://${req.headers.host}` &&
      origin !== `http://${req.headers.host}`
    ) {
      json(res, 403, { error: "Invalid origin." });
      return true;
    }
    if (!req.headers["content-type"]?.startsWith("application/json")) {
      json(res, 415, { error: "JSON required." });
      return true;
    }
    const ip = req.socket.remoteAddress || "unknown",
      now = Date.now(),
      attempt = attempts.get(ip);
    if (!attempt || attempt.until < now)
      attempts.set(ip, { count: 1, until: now + 60000 });
    else if (++attempt.count > 30) {
      json(res, 429, {
        error: "Too many attempts. Wait a minute and try again.",
      });
      return true;
    }
    try {
      let body = "";
      for await (const chunk of req) {
        body += chunk;
        if (Buffer.byteLength(body) > 4096)
          throw new AccountError("Request too large.", 413);
      }
      let data;
      try {
        data = JSON.parse(body || "{}");
      } catch {
        throw new AccountError("Invalid request.");
      }
      if (!data || typeof data !== "object")
        throw new AccountError("Invalid request.");
      if (path === "/api/signout") {
        accounts.logout(token);
        const profile = profiles.get();
        cookies(req, res, null, profile.id);
        onChange(token, req.headers);
        json(res, 200, { user: null, wallet: profiles.view(profile.id) });
        return true;
      }
      const account =
          path === "/api/signup"
            ? await accounts.register(data.username, data.password)
            : await accounts.login(data.username, data.password),
        profile = resolveProfile(req.headers, account),
        session = accounts.session(account.id);
      if (token) accounts.logout(token);
      onChange(token, req.headers);
      cookies(req, res, session, profile.id);
      json(res, 200, { user: account, wallet: profiles.view(profile.id) });
    } catch (e) {
      json(res, e.status || 503, {
        error:
          e instanceof AccountError
            ? e.message
            : "Account service unavailable. Try again shortly.",
      });
    }
    return true;
  };
}
