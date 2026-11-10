import { createServer } from "node:http";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("./public/index.html", import.meta.url));
const server = createServer((req, res) => {
  const path = req.url.split("?")[0];
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { Allow: "GET, HEAD" });
    return res.end();
  }
  if (path === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(req.method === "HEAD" ? undefined : '{"ok":true}');
  }
  if (path === "/") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    return res.end(req.method === "HEAD" ? undefined : page);
  }
  res.writeHead(path === "/favicon.ico" ? 204 : 404);
  res.end();
});

server.listen(Number(process.env.PORT) || 3000, "0.0.0.0");
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, () => {
    server.close(() => process.exit(0));
    server.closeAllConnections();
  });
