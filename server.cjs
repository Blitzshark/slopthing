"use strict";
const { createServer } = require("node:http"),
  { readFile } = require("node:fs/promises"),
  path = require("node:path");
function createLocalServer() {
  const root = path.join(__dirname, "public");
  return createServer(async (req, res) => {
    let pathname;
    try {
      pathname = decodeURIComponent(
        new URL(req.url, "http://localhost").pathname,
      );
    } catch {
      res.writeHead(400);
      return res.end();
    }
    if (!["GET", "HEAD"].includes(req.method)) {
      res.writeHead(405);
      return res.end();
    }
    if (pathname === "/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(
        JSON.stringify({ ok: true, game: "Embervault", offline: true }),
      );
    }
    const file =
      pathname === "/PLAY.html"
        ? path.join(__dirname, "PLAY.html")
        : path.resolve(root, pathname === "/" ? "index.html" : "." + pathname);
    if (
      file !== path.join(__dirname, "PLAY.html") &&
      !file.startsWith(root + path.sep)
    ) {
      res.writeHead(404);
      return res.end();
    }
    try {
      const data = await readFile(file),
        type =
          {
            ".html": "text/html; charset=utf-8",
            ".js": "text/javascript; charset=utf-8",
            ".css": "text/css; charset=utf-8",
          }[path.extname(file)] || "application/octet-stream";
      res.writeHead(200, {
        "Content-Type": type,
        "Cache-Control": "no-cache",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(req.method === "HEAD" ? undefined : data);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
}
if (require.main === module) {
  const s = createLocalServer();
  s.listen(
    Number(process.env.PORT) || 3000,
    process.env.HOST || (process.env.PORT ? "0.0.0.0" : "127.0.0.1"),
    () =>
      console.log(
        "Embervault: http://localhost:" +
          s.address().port +
          " — or open PLAY.html directly",
      ),
  );
  for (const sig of ["SIGINT", "SIGTERM"])
    process.once(sig, () => {
      s.close(() => process.exit(0));
      s.closeAllConnections();
    });
}
module.exports = { createLocalServer };
