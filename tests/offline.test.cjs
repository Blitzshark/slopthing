const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path");
test("PLAY.html rebuilds with embedded art/audio and no external scripts, modules or styles", () => {
  require("../scripts/build.cjs").build();
  const html = fs.readFileSync(path.join(__dirname, "../PLAY.html"), "utf8");
  assert.ok(html.includes("data:image/png;base64,"));
  assert.ok(html.includes("data:audio/ogg;base64,"));
  assert.ok(!/<script[^>]+src=|<link[^>]+stylesheet|type="module"/i.test(html));
  assert.ok(!/new WebSocket/.test(html));
  for (const file of fs
    .readdirSync(path.join(__dirname, "../public"))
    .filter((f) => f.endsWith(".js")))
    assert.ok(
      !/fetch\(/.test(
        fs.readFileSync(path.join(__dirname, "../public", file), "utf8"),
      ),
      file,
    );
  assert.ok(html.includes("GridDefense"));
  assert.ok(html.includes("ArrowUp"));
});
test("runtime dependencies and Railway configuration are removed", () => {
  const root = path.join(__dirname, ".."),
    p = require("../package.json");
  assert.deepEqual(p.dependencies || {}, {});
  assert.equal(fs.existsSync(path.join(root, "railway.json")), false);
  assert.equal(fs.existsSync(path.join(root, "heist.js")), false);
});
