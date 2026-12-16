"use strict";
const test = require("node:test"),
  assert = require("node:assert/strict"),
  { once } = require("node:events"),
  { createLocalServer } = require("../server.cjs");
test("optional static server serves the free game, blocks private paths, and exposes no paid APIs", async (t) => {
  const s = createLocalServer();
  s.listen(0, "127.0.0.1");
  await once(s, "listening");
  t.after(() => {
    s.closeAllConnections();
    s.close();
  });
  const base = "http://127.0.0.1:" + s.address().port;
  const main = await fetch(base);
  assert.equal(main.status, 200);
  assert.match(await main.text(), /Embervault/);
  assert.deepEqual(await (await fetch(base + "/health")).json(), {
    ok: true,
    game: "Embervault",
    offline: true,
  });
  assert.equal((await fetch(base + "/PLAY.html")).status, 200);
  for (const file of [
    "/.env",
    "/server.cjs",
    "/judge.cjs",
    "/api/judge",
    "/api/status",
    "/public%2f..%2fserver.cjs",
  ])
    assert.equal((await fetch(base + file)).status, 404, file);
  assert.equal((await fetch(base, { method: "POST" })).status, 405);
  assert.equal((await fetch(base, { method: "HEAD" })).status, 200);
});
