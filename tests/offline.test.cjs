"use strict";
const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm"),
  { build } = require("../scripts/build.cjs");
test("standalone game embeds every script and style, needs no network or provider key, and contains only the replacement game", () => {
  const html = build();
  assert.equal(
    html,
    fs.readFileSync(path.join(__dirname, "../PLAY.html"), "utf8"),
  );
  assert.match(html, /Low Tide/);
  assert.doesNotMatch(
    html,
    /<script[^>]*src=|<link[^>]*href="style.css|DeepRules|Deep Cut|OPENAI_API_KEY|fetch\(|api.openai.com/,
  );
  assert.ok(html.length < 300000);
  for (const f of fs
    .readdirSync(path.join(__dirname, "../public"))
    .filter((f) => f.endsWith(".js")))
    new vm.Script(
      fs.readFileSync(path.join(__dirname, "../public", f), "utf8"),
      { filename: f },
    );
});
test("all runtime source paths exist and paid-judge code is removed", () => {
  const html = fs.readFileSync(
    path.join(__dirname, "../public/index.html"),
    "utf8",
  );
  for (const [, file] of html.matchAll(/<script defer src="([^"]+)"/g))
    assert.ok(fs.existsSync(path.join(__dirname, "../public", file)));
  assert.equal(fs.existsSync(path.join(__dirname, "../judge.cjs")), false);
  assert.equal(fs.existsSync(path.join(__dirname, "../.env.example")), false);
});
