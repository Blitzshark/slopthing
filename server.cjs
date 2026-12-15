"use strict";
const { createServer } = require("node:http"),
  { readFile } = require("node:fs/promises"),
  path = require("node:path"),
  { createJudge } = require("./judge.cjs");
function createLocalServer({ judge = createJudge(), now = Date.now } = {}) {
  const root = path.join(__dirname, "public"),
    buckets = new Map();
  const json = (res, status, data, extra = {}) => {
    res.writeHead(status, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...extra,
    });
    res.end(JSON.stringify(data));
  };
  return createServer(async (req, res) => {
    let url;
    try {
      url = new URL(req.url, "http://localhost");
    } catch {
      return json(res, 400, { error: "Invalid request." });
    }
    let pathname;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      return json(res, 400, { error: "Invalid request." });
    }
    if (pathname === "/api/status" || pathname === "/health") {
      if (!["GET", "HEAD"].includes(req.method))
        return json(res, 405, { error: "Method not allowed." });
      return json(res, 200, {
        ok: true,
        game: "Deep Cut",
        connected: judge.connected,
        offline: true,
      });
    }
    if (pathname === "/api/judge") {
      if (req.method !== "POST")
        return json(res, 405, { error: "Use POST to submit an answer." });
      if (req.headers.origin) {
        let origin;
        try {
          origin = new URL(req.headers.origin);
        } catch {
          return json(res, 403, { error: "Origin not allowed." });
        }
        if (origin.host !== req.headers.host)
          return json(res, 403, { error: "Origin not allowed." });
      }
      if (
        !String(req.headers["content-type"] || "").startsWith(
          "application/json",
        )
      )
        return json(res, 415, { error: "Send an application/json body." });
      const ip = req.socket.remoteAddress || "local",
        current = now();
      let b = buckets.get(ip);
      if (!b || current - b.at > 60000) {
        b = { at: current, n: 0 };
        buckets.set(ip, b);
      }
      if (++b.n > 18)
        return json(
          res,
          429,
          { error: "Too many guesses. Please wait a minute." },
          { "Retry-After": "60" },
        );
      if (buckets.size > 2048)
        for (const [k, v] of buckets)
          if (current - v.at > 60000) buckets.delete(k);
      let bytes = 0,
        raw = "";
      try {
        for await (const chunk of req) {
          bytes += chunk.length;
          if (bytes > 2048) {
            json(res, 413, { error: "Answer is too long." });
            return;
          }
          raw += chunk;
        }
      } catch {
        return json(res, 400, { error: "Could not read answer." });
      }
      let body;
      try {
        body = JSON.parse(raw);
      } catch {
        return json(res, 400, { error: "Invalid JSON." });
      }
      try {
        const result = await judge.evaluate(body?.answer, body?.topic);
        return json(res, 200, result);
      } catch (e) {
        return json(
          res,
          [400, 429, 502, 503].includes(e.status) ? e.status : 502,
          { error: e.message || "The judge could not check that answer." },
        );
      }
    }
    if (!["GET", "HEAD"].includes(req.method))
      return json(res, 405, { error: "Method not allowed." });
    const file =
      pathname === "/PLAY.html"
        ? path.join(__dirname, "PLAY.html")
        : path.resolve(root, pathname === "/" ? "index.html" : "." + pathname);
    if (
      file !== path.join(__dirname, "PLAY.html") &&
      !file.startsWith(root + path.sep)
    )
      return json(res, 404, { error: "Not found." });
    try {
      const data = await readFile(file),
        mime =
          {
            ".html": "text/html; charset=utf-8",
            ".js": "text/javascript; charset=utf-8",
            ".css": "text/css; charset=utf-8",
            ".svg": "image/svg+xml",
          }[path.extname(file)] || "application/octet-stream";
      res.writeHead(200, {
        "Content-Type": mime,
        "Cache-Control": "no-cache",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "strict-origin-when-cross-origin",
      });
      res.end(req.method === "HEAD" ? undefined : data);
    } catch {
      return json(res, 404, { error: "Not found." });
    }
  });
}
if (require.main === module) {
  try {
    process.loadEnvFile?.();
  } catch {}
  const server = createLocalServer();
  server.listen(
    Number(process.env.PORT) || 3000,
    process.env.HOST || (process.env.PORT ? "0.0.0.0" : "127.0.0.1"),
    () =>
      console.log(
        "Deep Cut: http://localhost:" +
          server.address().port +
          " — standalone: PLAY.html",
      ),
  );
  for (const sig of ["SIGINT", "SIGTERM"])
    process.once(sig, () => {
      server.close(() => process.exit(0));
      server.closeAllConnections();
    });
}
module.exports = { createLocalServer };
