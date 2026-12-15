"use strict";
const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm"),
  { build } = require("../scripts/build.cjs");
test("PLAY.html embeds all runtime code and styles, contains no old game or server credentials, and matches the current source", () => {
  const out = build(),
    disk = fs.readFileSync(path.join(__dirname, "../PLAY.html"), "utf8");
  assert.equal(out, disk);
  assert.match(out, /Deep Cut/);
  assert.match(out, /class Scene/);
  assert.match(out, /function libraryJudge/);
  assert.doesNotMatch(
    out,
    /<script[^>]+src=|<link[^>]+href="style.css|GridDefense|TowerPreview|server-secret|Authorization:|sk-proj-/,
  );
  assert.ok(out.length < 200000);
  for (const file of [
    "lexicon.js",
    "rules.js",
    "scenery.js",
    "audio.js",
    "app.js",
  ])
    new vm.Script(
      fs.readFileSync(path.join(__dirname, "../public", file), "utf8"),
      { filename: file },
    );
});
test("all local runtime script paths exist, while the API key is configured only on the server", () => {
  const html = fs.readFileSync(
    path.join(__dirname, "../public/index.html"),
    "utf8",
  );
  for (const [, file] of html.matchAll(/<script defer src="([^"]+)"/g))
    assert.ok(fs.existsSync(path.join(__dirname, "../public", file)), file);
  const app = fs.readFileSync(path.join(__dirname, "../public/app.js"), "utf8");
  assert.match(app, /location.protocol\s*===\s*["']file:/);
  assert.doesNotMatch(app, /api.openai.com|Bearer |process.env/);
});
