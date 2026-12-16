"use strict";
const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm"),
  { build } = require("../scripts/build.cjs");
const root = path.join(__dirname, ".."),
  pub = path.join(root, "public");
test("offline build embeds styles, engine, models and licenses without remote script or asset dependencies", () => {
  const html = build();
  assert.equal(html, fs.readFileSync(path.join(root, "PLAY.html"), "utf8"));
  assert.match(html, /Low Tide/);
  assert.match(html, /ISLAND_MODELS/);
  assert.match(html, /fps-arms-para.txt/);
  assert.doesNotMatch(
    html,
    /<script[^>]*src=|<link[^>]*href="style.css|OPENAI_API_KEY|api.openai.com/,
  );
  assert.ok(Buffer.byteLength(html) < 15 * 1024 * 1024);
  for (const f of fs.readdirSync(pub).filter((f) => f.endsWith(".js")))
    new vm.Script(fs.readFileSync(path.join(pub, f), "utf8"), { filename: f });
  const scripts = [
    ...fs
      .readFileSync(path.join(pub, "index.html"), "utf8")
      .matchAll(/<script defer src="([^"]+)"/g),
  ];
  assert.ok(scripts.length > 5);
  for (const [, f] of scripts) assert.ok(fs.existsSync(path.join(pub, f)));
  assert.equal(fs.existsSync(path.join(root, "judge.cjs")), false);
});
test("all imported glTFs are real local self-contained assets, animated characters and arms contain skeletons, source licenses are preserved", () => {
  const assets = JSON.parse(
    fs.readFileSync(path.join(pub, "assets/manifest.json")),
  );
  assert.equal(assets.length, 16);
  const parsed = {};
  for (const a of assets) {
    assert.equal(a.license, "CC0-1.0");
    assert.match(a.source, /^https:\/\//);
    const b = fs.readFileSync(path.join(pub, a.path));
    assert.equal(b.readUInt32LE(0), 0x46546c67);
    const j = JSON.parse(b.toString("utf8", 20, 20 + b.readUInt32LE(12)));
    assert.ok(j.meshes.length);
    for (const v of [...(j.buffers || []), ...(j.images || [])])
      assert.equal(v.uri, undefined, a.id + " must embed dependencies");
    parsed[a.id] = j;
  }
  for (const id of ["rogue", "barbarian"]) {
    assert.ok(parsed[id].skins.length);
    for (const name of [
      "Idle",
      "Walking_A",
      "Running_A",
      "Interact",
      "1H_Melee_Attack_Chop",
    ])
      assert.ok(parsed[id].animations.some((a) => a.name === name));
  }
  assert.ok(parsed.arms.skins[0].joints.length > 15);
  for (const f of [
    "kaykit-adventurers.txt",
    "kaykit-medieval.txt",
    "fps-arms-para.txt",
    "kenney-assets-cc0.txt",
    "three-mit.txt",
  ])
    assert.ok(
      fs.readFileSync(path.join(pub, "assets/licenses", f), "utf8").length >
        100,
    );
});
