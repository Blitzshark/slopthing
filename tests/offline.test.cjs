"use strict";
const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm"),
  { gunzipSync } = require("node:zlib"),
  { createHash } = require("node:crypto"),
  { build } = require("../scripts/build.cjs");
const root = path.join(__dirname, ".."),
  pub = path.join(root, "public");
test("standalone build embeds all source, compressed assets and full licenses with no remote scripts", () => {
  const html = build();
  assert.equal(html, fs.readFileSync(path.join(root, "PLAY.html"), "utf8"));
  assert.match(html, /BREACH/);
  assert.match(html, /RAID_ASSETS/);
  assert.match(html, /terrain-polyhaven.txt/);
  assert.match(html, /buildings-author.txt/);
  assert.doesNotMatch(
    html,
    /<script[^>]*src=|<link[^>]*href="style.css|OPENAI_API_KEY|api.openai.com|IslandScene|low-tide-island/,
  );
  assert.ok(Buffer.byteLength(html) < 32 * 1024 * 1024);
  for (const f of fs.readdirSync(pub).filter((f) => f.endsWith(".js")))
    new vm.Script(fs.readFileSync(path.join(pub, f), "utf8"), { filename: f });
  for (const [, file] of fs
    .readFileSync(path.join(pub, "index.html"), "utf8")
    .matchAll(/<script defer src="([^"]+)"/g))
    assert.ok(fs.existsSync(path.join(pub, file)));
  for (const old of [
    "island-data.js",
    "survival.js",
    "island-bundle.js",
    "data.js",
  ])
    assert.equal(fs.existsSync(path.join(pub, old)), false);
});
test("imported models are self-contained, PBR map textures exist, and authored weapon clips and character skeletons are retained", () => {
  const list = JSON.parse(
    fs.readFileSync(path.join(pub, "assets/manifest.json")),
  );
  const ids = list.map((a) => a.id),
    required = [
      "akm",
      "pistol",
      "shotgun",
      "truck",
      "barrel",
      "sunset",
      "operator",
      "helmet",
      "window-module",
      "field-tree",
      ...["grass", "dirt", "sand", "gravel", "rock"].flatMap((kind) => [
        `${kind}-color`, `${kind}-normal`,
      ]),
    ];
  assert.equal(new Set(ids).size, list.length, "asset ids must be unique");
  assert.equal(new Set(list.map((a) => a.path)).size, list.length);
  for (const id of required) assert.ok(ids.includes(id), `missing ${id}`);
  assert.equal(ids.includes("courtyard"), false);
  const parsed = {};
  for (const a of list) {
    const b = gunzipSync(fs.readFileSync(path.join(pub, a.path)));
    assert.equal(b.length, a.bytes);
    assert.equal(createHash("sha256").update(b).digest("hex"), a.sha256);
    assert.ok(a.credit && a.license && a.source);
    if (a.type === "glb") {
      assert.equal(b.readUInt32LE(0), 0x46546c67);
      const j = JSON.parse(b.toString("utf8", 20, 20 + b.readUInt32LE(12)));
      parsed[a.id] = j;
      for (const v of [...(j.buffers || []), ...(j.images || [])])
        assert.equal(v.uri, undefined, a.id + " embeds its dependencies");
    }
    if (a.type === "json") {
      const j = JSON.parse(b);
      assert.ok(j.geometries.length > 0);
      if (["akm", "pistol"].includes(a.id)) {
        for (const clip of ["Idle", "Shoot", "Reload"])
          assert.ok(j.animations.some((a) => a.name.endsWith("|" + clip)));
        assert.ok(j.object.children.some((o) => o.name === "ArmModel"));
      }
    }
    if (a.type === "texture") {
      assert.equal(b.readUInt16BE(0), 0xffd8, `${a.id} must be a JPEG`);
      assert.ok(b.length > 10000, `${a.id} retains its scanned surface detail`);
    }
  }
  for (const id of ["barrel", "helmet", "window-module", "field-tree"]) {
    assert.ok(parsed[id].images.length > 0);
    assert.ok(parsed[id].materials.some((m) => m.normalTexture));
  }
  assert.ok(parsed.operator.skins.length);
  assert.ok(parsed.operator.animations.length);
  assert.match(
    fs.readFileSync(path.join(pub, "assets/licenses/buildings-author.txt"), "utf8"),
    /Kammertonus/,
  );
  for (const file of [
    "terrain-polyhaven.txt",
    "CC-BY-4.0.txt",
    "CC0-1.0.txt",
    "owner-supplied-fps.txt",
    "three-mit.txt",
    "three-mesh-bvh.txt",
  ])
    assert.ok(
      fs.readFileSync(path.join(pub, "assets/licenses", file), "utf8").length >
        100,
    );
});
