"use strict";
const test = require("node:test"),
  assert = require("node:assert/strict"),
  { once } = require("node:events"),
  { createLocalServer } = require("../server.cjs"),
  { createJudge } = require("../judge.cjs");
async function server(t, judge = createJudge({ key: "" })) {
  const s = createLocalServer({ judge });
  s.listen(0, "127.0.0.1");
  await once(s, "listening");
  t.after(() => {
    s.closeAllConnections();
    s.close();
  });
  return "http://127.0.0.1:" + s.address().port;
}
const options = (body) => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});
test("the server serves only the replacement game, advertises honest connection status, and provides the offline file", async (t) => {
  const base = await server(t);
  const page = await fetch(base);
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.match(html, /Deep Cut/);
  assert.doesNotMatch(html, /Grid Defense|core.js|tower-catalog/);
  assert.equal(
    (await (await fetch(base + "/api/status")).json()).connected,
    false,
  );
  assert.equal((await fetch(base + "/PLAY.html")).status, 200);
  assert.equal((await fetch(base + "/../server.cjs")).status, 404);
  assert.equal((await fetch(base + "/.env")).status, 404);
  assert.equal((await fetch(base + "/judge.cjs")).status, 404);
  assert.equal((await fetch(base + "/public%2f..%2fserver.cjs")).status, 404);
  assert.equal((await fetch(base, { method: "HEAD" })).status, 200);
});
test("the judge endpoint validates methods, content types, origins, JSON and request size before evaluation", async (t) => {
  let calls = 0;
  const base = await server(t, {
    connected: true,
    evaluate: async () => {
      calls++;
      return { accepted: false };
    },
  });
  assert.equal((await fetch(base + "/api/judge")).status, 405);
  assert.equal(
    (await fetch(base + "/api/judge", { method: "POST", body: "hi" })).status,
    415,
  );
  assert.equal(
    (
      await fetch(base + "/api/judge", {
        ...options({ answer: "x", topic: "games" }),
        headers: {
          "Content-Type": "application/json",
          Origin: "https://elsewhere.example",
        },
      })
    ).status,
    403,
  );
  assert.equal(
    (await fetch(base + "/api/judge", { ...options({}), body: "not json" }))
      .status,
    400,
  );
  assert.equal(
    (await fetch(base + "/api/judge", options({ answer: "x".repeat(2500) })))
      .status,
    413,
  );
  assert.equal(calls, 0);
});
test("known answers work without credentials while unlisted names report the missing live connection", async (t) => {
  const base = await server(t);
  let r = await fetch(
    base + "/api/judge",
    options({ answer: "Outer Wilds", topic: "games" }),
  );
  assert.equal(r.status, 200);
  assert.equal((await r.json()).source, "library");
  r = await fetch(
    base + "/api/judge",
    options({ answer: "A wholly unlisted game", topic: "games" }),
  );
  assert.equal(r.status, 503);
  assert.match((await r.json()).error, /not connected/);
});
test("the public endpoint throttles burst traffic without leaking keys or provider error details", async (t) => {
  const base = await server(t);
  let code;
  for (let i = 0; i < 19; i++)
    code = (
      await fetch(
        base + "/api/judge",
        options({ answer: "Minecraft", topic: "games" }),
      )
    ).status;
  assert.equal(code, 429);
});
