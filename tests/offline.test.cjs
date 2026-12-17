"use strict";
const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm"),
  { createHash } = require("node:crypto"),
  { build } = require("../scripts/build.cjs");
const root = path.join(__dirname, ".."),
  pub = path.join(root, "public");

test("the standalone app waits for DOMContentLoaded before reading interface elements", () => {
  const listeners = [];
  const document = {
    addEventListener(event, callback) {
      listeners.push({ event, callback });
    },
    getElementById() {
      throw new Error(
        "the head script read the interface before the DOM existed",
      );
    },
  };
  vm.runInNewContext(fs.readFileSync(path.join(pub, "app.js"), "utf8"), {
    document,
  });
  assert.equal(listeners.length, 1);
  assert.equal(listeners[0].event, "DOMContentLoaded");
  assert.equal(typeof listeners[0].callback, "function");
});

test("fresh and legacy settings start player two on the arrow cluster while preserving a newly chosen keypad scheme", () => {
  const source = fs.readFileSync(path.join(pub, "app.js"), "utf8"), stop = new Error("settings captured");
  function initialSettings(stored) {
    let start, settings;
    vm.runInNewContext(source, {
      document: { addEventListener(event, callback) { if (event === "DOMContentLoaded") start = callback; } },
      localStorage: { getItem() { return stored === undefined ? null : JSON.stringify(stored); } },
      DungeonData: require("../public/dungeon-data.js"), DungeonCore: require("../public/dungeon-core.js"),
      DungeonProgression: require("../public/progression.js"), DungeonCampaigns: require("../public/campaigns.js"),
      DungeonControls: require("../public/controls.js"), innerWidth: 1000, innerHeight: 800,
      DungeonAudio: class { set(value) { settings = value; throw stop; } },
    });
    assert.throws(start, (error) => error === stop);
    return settings;
  }
  for (const stored of [undefined, {}, { settings: {} }, { settings: { p2Scheme: "keypad" } }, { settings: { p2Scheme: "invalid", controlsVersion: 2 } }])
    assert.equal(initialSettings(stored).p2Scheme, "arrowcluster");
  const current = initialSettings({ settings: { p2Scheme: "keypad", controlsVersion: 2, sound: false, keys: { attack: "KeyG" } } });
  assert.equal(current.p2Scheme, "keypad"); assert.equal(current.sound, false); assert.equal(current.keys.attack, "KeyG");
});

test("standalone build embeds the game, pixel atlas, styles and credits for offline play", () => {
  const html = build();
  assert.equal(html, fs.readFileSync(path.join(root, "PLAY.html"), "utf8"));
  assert.match(html, /Embervault/);
  assert.match(html, /data:image\/png;base64,/);
  assert.match(html, /0x72/);
  assert.match(html, /CC0/);
  assert.doesNotMatch(
    html,
    /<script[^>]*\bsrc=|<link[^>]*href=["']style\.css|OPENAI_API_KEY|api\.openai\.com|RAID_ASSETS|BREACH|Raid3D/,
  );
  assert.doesNotMatch(
    html,
    /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource)\s*\(/,
  );
  assert.ok(Buffer.byteLength(html) < 8 * 1024 * 1024);
  for (const file of fs.readdirSync(pub).filter((f) => f.endsWith(".js")))
    new vm.Script(fs.readFileSync(path.join(pub, file), "utf8"), {
      filename: file,
    });
  const index = fs.readFileSync(path.join(pub, "index.html"), "utf8"),
    scripts = [...index.matchAll(/<script[^>]*\bsrc=["']([^"']+)["']/g)].map(
      (m) => m[1],
    );
  assert.deepEqual(scripts, [
    "dungeon-data.js",
    "gear.js",
    "progression.js",
    "campaigns.js",
    "dungeon-core.js",
    "sprites.js",
    "dungeon-view.js",
    "audio.js",
    "minigames.js",
    "dialogue.js",
    "story.js",
    "controls.js",
    "companion.js",
    "dungeon-panels.js",
    "app.js",
  ]);
  for (const file of scripts)
    assert.ok(fs.existsSync(path.join(pub, file)), file);
  for (const old of [
    "raid-core.js",
    "raid-data.js",
    "battlefield-data.js",
    "engine.js",
    "packed-assets.js",
    "island-data.js",
    "survival.js",
    "island-bundle.js",
  ])
    assert.equal(
      fs.existsSync(path.join(pub, old)),
      false,
      `obsolete source: ${old}`,
    );
});

test("the embedded sprite sheet is the committed local PNG and has imported-asset provenance", () => {
  const png = fs.readFileSync(path.join(pub, "pixel-assets/atlas.png"));
  assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.ok(png.readUInt32BE(16) > 16);
  assert.ok(png.readUInt32BE(20) > 16);
  const atlas = JSON.parse(
      fs.readFileSync(path.join(pub, "pixel-assets/atlas.json"), "utf8"),
    ),
    manifest = JSON.parse(
      fs.readFileSync(path.join(pub, "pixel-assets/manifest.json"), "utf8"),
    );
  assert.equal(atlas.width, png.readUInt32BE(16));
  assert.equal(atlas.height, png.readUInt32BE(20));
  assert.equal(manifest.atlas.bytes, png.length);
  assert.equal(
    manifest.atlas.sha256,
    createHash("sha256").update(png).digest("hex"),
  );
  assert.equal(manifest.frameCount, Object.keys(atlas.sprites).length);
  assert.equal(
    new Set(manifest.frames.map((frame) => frame.name)).size,
    manifest.frameCount,
  );
  for (const [name, rectangle] of Object.entries(atlas.sprites)) {
    const [x, y, width, height] = rectangle;
    assert.ok(rectangle.every(Number.isInteger), name);
    assert.ok(x >= 0 && y >= 0 && width > 0 && height > 0, name);
    assert.ok(x + width <= atlas.width && y + height <= atlas.height, name);
    assert.ok(
      manifest.frames.some((frame) => frame.name === name),
      name,
    );
  }
  const context = vm.createContext({});
  vm.runInContext(
    fs.readFileSync(path.join(pub, "sprites.js"), "utf8"),
    context,
  );
  assert.ok(context.EmberArt && context.EmberArt.sprites);
  assert.ok(Object.keys(context.EmberArt.sprites).length >= 20);
  assert.equal(
    JSON.stringify(context.EmberArt.sprites),
    JSON.stringify(atlas.sprites),
  );
  const match = context.EmberArt.image.match(/^data:image\/png;base64,(.+)$/);
  assert.ok(match);
  assert.deepEqual(Buffer.from(match[1], "base64"), png);
  const provenance = fs
    .readdirSync(path.join(pub, "pixel-assets"))
    .filter((name) => /license|credit|readme|source|manifest/i.test(name))
    .map((name) =>
      fs.readFileSync(path.join(pub, "pixel-assets", name), "utf8"),
    )
    .join("\n");
  assert.match(provenance, /0x72/);
  assert.match(provenance, /CC0|Creative Commons Zero/);
  assert.match(provenance, /https:\/\//);
});

test("the compact online Necromancer is licensed, pinned and packed at its original native pixels", async () => {
  const dir = path.join(pub, "pixel-assets", "necromancer"), manifest = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"))),
    source = fs.readFileSync(path.join(dir, "kenney-reaper.png")), atlas = JSON.parse(fs.readFileSync(path.join(pub, "pixel-assets", "atlas.json"))),
    sharp = require("sharp");
  assert.equal(manifest.creator, "Kenney"); assert.equal(manifest.license, "CC0-1.0");
  assert.match(fs.readFileSync(path.join(dir, "source-license.txt"), "utf8"), /CC0|Creative Commons Zero/);
  assert.equal(createHash("sha256").update(source).digest("hex"), manifest.frames[0].sha256);
  assert.match(manifest.frames[0].source, /fe4029e0d23eadf16e748f88193d19363f344ac4/);
  const [left, top, width, height] = atlas.sprites.kenney_necro;
  assert.equal(width, 16); assert.equal(height, 16);
  const packed = await sharp(path.join(pub, "pixel-assets", "atlas.png")).extract({ left, top, width, height }).ensureAlpha().raw().toBuffer(),
    native = await sharp(source).ensureAlpha().raw().toBuffer();
  assert.deepEqual(packed, native);
});
