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
    "hallway.js",
    "dungeon-core.js",
    "sprites.js",
    "media.js",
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

test("imported animation and audio packs retain pinned CC0 provenance, exact offline bytes and valid media bounds", async () => {
  const sharp = require("sharp"), context = vm.createContext({});
  vm.runInContext(fs.readFileSync(path.join(pub, "media.js"), "utf8"), context);
  const media = context.EmberMedia, seen = new Set();
  for (const relative of ["pixel-assets/expansion", "audio-assets"]) {
    const dir = path.join(pub, relative), manifest = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json")));
    const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
    assert.equal(digest(fs.readFileSync(path.join(dir, manifest.licenseFile))), manifest.licenseSha256);
    assert.match(fs.readFileSync(path.join(dir, "CREDITS.md"), "utf8"), /CC0|Creative Commons Zero/);
    for (const entry of manifest.entries) {
      assert.equal(seen.has(entry.id), false); seen.add(entry.id);
      assert.equal(entry.license, "CC0-1.0"); assert.ok(entry.creator && entry.modifications);
      assert.match(entry.revision, /^[a-f0-9]{40}$/); assert.ok(entry.source.includes(entry.revision));
      assert.match(entry.sourceSha256, /^[a-f0-9]{64}$/);
      const bytes = fs.readFileSync(path.join(dir, entry.file)); assert.equal(digest(bytes), entry.sha256);
      const packed = (entry.type === "audio" ? media.audio : media.sheets)[entry.id]; assert.ok(packed);
      assert.match(packed.data, entry.type === "audio" ? /^data:audio\/ogg;base64,/ : /^data:image\/png;base64,/);
      assert.deepEqual(Buffer.from(packed.data.split(",")[1], "base64"), bytes);
      if (entry.type !== "audio") {
        const image = await sharp(bytes).metadata(); assert.equal(image.width, entry.width); assert.equal(image.height, entry.height);
        assert.ok(entry.frames > 1 && entry.fps > 0 && entry.frameWidth <= 16 && entry.frameHeight <= 16);
        for (let frame = 0; frame < entry.frames; frame++) {
          const left = frame % entry.columns * entry.frameWidth, top = Math.floor(frame / entry.columns) * entry.frameHeight;
          assert.ok(left + entry.frameWidth <= image.width && top + entry.frameHeight <= image.height);
          const pixels = await sharp(bytes).extract({ left, top, width: entry.frameWidth, height: entry.frameHeight }).ensureAlpha().raw().toBuffer();
          assert.equal(pixels.length, entry.frameWidth * entry.frameHeight * 4);
        }
      } else {
        assert.equal(bytes.subarray(0, 4).toString(), "OggS");
        const identification = bytes.indexOf(Buffer.from([1, ...Buffer.from("vorbis")])); assert.ok(identification >= 0);
        const rate = bytes.readUInt32LE(identification + 12), channels = bytes[identification + 11];
        assert.ok(rate >= 8000 && rate <= 96000 && channels >= 1 && channels <= 2);
        let offset = 0, last = 0n;
        while (offset < bytes.length) {
          assert.equal(bytes.subarray(offset, offset + 4).toString(), "OggS");
          const granule = bytes.readBigUInt64LE(offset + 6); if (granule < 0xffffffffffffffffn && granule > last) last = granule;
          const segments = bytes[offset + 26]; let payload = 0;
          for (let i = 0; i < segments; i++) payload += bytes[offset + 27 + i];
          offset += 27 + segments + payload;
        }
        assert.equal(offset, bytes.length); assert.ok(Math.abs(Number(last) / rate - entry.duration) < .03, entry.id);
        assert.ok(entry.category === "music" ? entry.duration >= 45 && entry.loop : entry.duration > 0 && entry.duration < 3 && !entry.loop);
      }
    }
  }
  assert.equal(Object.keys(media.sheets).length, 12); assert.equal(Object.keys(media.audio).length, 6); assert.equal(seen.size, 18);
});

test("live weapon ability names choose their imported effects and preserve the simulation kind", () => {
  const context = vm.createContext({}), D = require("../public/dungeon-data.js");
  vm.runInContext(fs.readFileSync(path.join(pub, "dungeon-view.js"), "utf8"), context);
  const view = Object.assign(Object.create(context.DungeonView.prototype), { packEffects: [], time: 2 });
  const actor = { playerIndex: 0, x: 10, y: 15, facing: 0 }, g = { players: [actor], p: actor, room: { id: "test" }, floorIndex: 0 };
  for (const [weapon, sheet, normalized] of [["knight_blade", "fx_holy", "radiant_circle"], ["spear", "fx_slash", "piercing_thrust"], ["venom_fangs", "fx_poison", "poison_cloud"]]) {
    const kind = D.weaponAbilities[weapon].kind;
    view.abilityMedia({ ability: kind, playerIndex: 0 }, g);
    const effect = view.packEffects.at(-1); assert.equal(effect.sheet, sheet); assert.equal(effect.kind, normalized); assert.equal(effect.sourceKind, kind);
  }
});
