const { createServer } = require("node:http");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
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
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405);
      return res.end();
    }
    if (pathname === "/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end('{"ok":true,"game":"Grid Defense","offline":true}');
    }
    const file = path.resolve(
      root,
      pathname === "/" ? "index.html" : "." + pathname,
    );
    if (file !== root && !file.startsWith(root + path.sep)) {
      res.writeHead(404);
      return res.end();
    }
    try {
      const data = await readFile(file);
      const mime =
        {
          ".html": "text/html; charset=utf-8",
          ".js": "text/javascript; charset=utf-8",
          ".css": "text/css; charset=utf-8",
          ".png": "image/png",
          ".ogg": "audio/ogg",
          ".json": "application/json",
          ".txt": "text/plain; charset=utf-8",
        }[path.extname(file)] || "application/octet-stream";
      res.writeHead(200, {
        "Content-Type": mime,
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
  const server = createLocalServer();
  server.listen(Number(process.env.PORT) || 3000, "127.0.0.1", () =>
    console.log(
      "Grid Defense: http://localhost:" +
        server.address().port +
        " — or double-click PLAY.html",
    ),
  );
  for (const sig of ["SIGINT", "SIGTERM"])
    process.once(sig, () => {
      server.close(() => process.exit(0));
      server.closeAllConnections();
    });
}
module.exports = { createLocalServer };
