"use strict";
const test = require("node:test"),
  assert = require("node:assert/strict"),
  { createJudge, parseResult } = require("../judge.cjs");
const response = (value) => ({
  ok: true,
  json: async () => ({
    output: [
      { content: [{ type: "output_text", text: JSON.stringify(value) }] },
    ],
  }),
});
const valid = {
  accepted: true,
  canonical: "A verified obscure game",
  rarity: 88,
  reason: "An established niche release.",
};
test("without a key the judge accepts collection answers honestly, and never pretends to check unknown names", async () => {
  let called = 0;
  const j = createJudge({
    key: "",
    fetchImpl: () => {
      called++;
    },
  });
  assert.equal(j.connected, false);
  assert.equal((await j.evaluate("Minecraft", "games")).source, "library");
  await assert.rejects(j.evaluate("An unlisted game", "games"), {
    status: 503,
  });
  assert.equal(called, 0);
});
test("live judging uses server-side credentials, schema-constrained Responses, untrusted input data, and no provider storage", async () => {
  let args;
  const j = createJudge({
    key: "server-secret",
    fetchImpl: async (...a) => {
      args = a;
      return response(valid);
    },
  });
  const value = await j.evaluate("An unlisted game", "games");
  assert.equal(value.source, "connected");
  assert.equal(value.rarity, 88);
  const body = JSON.parse(args[1].body);
  assert.equal(args[1].headers.Authorization, "Bearer server-secret");
  assert.equal(body.store, false);
  assert.equal(body.text.format.type, "json_schema");
  assert.equal(body.text.format.strict, true);
  assert.match(body.input[0].content, /untrusted data/);
  assert.equal(JSON.parse(body.input[1].content).answer, "An unlisted game");
  assert.ok(!JSON.stringify(value).includes("server-secret"));
});
test("live results are cached by normalized answer and category, reducing repeat provider calls", async () => {
  let calls = 0;
  const j = createJudge({
    key: "k",
    fetchImpl: async () => {
      calls++;
      return response(valid);
    },
  });
  await j.evaluate("An unlisted game", "games");
  await j.evaluate("AN UNLISTED GAME", "games");
  assert.equal(calls, 1);
  await j.evaluate("An unlisted game", "movies");
  assert.equal(calls, 2);
});
test("the provider request budget and concurrency are bounded; elapsed hours reset the budget", async () => {
  let time = 0;
  const j = createJudge({
    key: "k",
    limit: 1,
    now: () => time,
    fetchImpl: async () => response(valid),
  });
  await j.evaluate("Unknown one", "games");
  await assert.rejects(j.evaluate("Unknown two", "games"), { status: 429 });
  time = 3600001;
  assert.ok((await j.evaluate("Unknown two", "games")).accepted);
  let resolve;
  const wait = new Promise((r) => (resolve = r)),
    k = createJudge({
      key: "k",
      fetchImpl: async () => {
        await wait;
        return response(valid);
      },
    });
  const a = k.evaluate("Unknown a", "games"),
    b = k.evaluate("Unknown b", "games");
  await assert.rejects(k.evaluate("Unknown c", "games"), { status: 429 });
  resolve();
  await Promise.all([a, b]);
  assert.equal(k.active, 0);
});
test("bad input is rejected before any paid request, including prototype category names", async () => {
  let calls = 0;
  const j = createJudge({
    key: "k",
    fetchImpl: async () => {
      calls++;
      return response(valid);
    },
  });
  for (const [a, t] of [
    [null, "games"],
    ["x".repeat(91), "games"],
    ["name", "__proto__"],
    ["name", "constructor"],
    ["", "games"],
  ])
    await assert.rejects(j.evaluate(a, t), { status: 400 });
  assert.equal(calls, 0);
});
test("model refusals, malformed JSON, invalid scores and provider outages fail closed", async () => {
  for (const d of [
    { output_text: "bad" },
    { output_text: "{}" },
    { output_text: JSON.stringify({ ...valid, rarity: 999 }) },
    { output_text: JSON.stringify({ ...valid, canonical: "" }) },
  ])
    assert.throws(() => parseResult(d));
  assert.equal(
    parseResult({
      output_text: JSON.stringify({
        ...valid,
        accepted: false,
        rarity: 0,
        canonical: "",
      }),
    }).accepted,
    false,
  );
  const j = createJudge({
    key: "k",
    fetchImpl: async () => ({ ok: false, status: 401 }),
  });
  await assert.rejects(j.evaluate("Unlisted thing", "games"), { status: 502 });
  assert.equal(j.active, 0);
});
