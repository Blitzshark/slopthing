"use strict";
const fs = require("node:fs"),
  path = require("node:path"),
  esbuild = require("esbuild");
function build() {
  const root = path.join(__dirname, ".."),
    pub = path.join(root, "public");
  esbuild.buildSync({
    entryPoints: [path.join(root, "src/raid-scene.mjs")],
    bundle: true,
    format: "iife",
    globalName: "Raid3D",
    outfile: path.join(pub, "engine.js"),
    target: "es2020",
    minify: true,
    legalComments: "inline",
  });
  const bundle = path.join(pub, "engine.js");
  fs.writeFileSync(
    bundle,
    fs.readFileSync(bundle, "utf8").replace(/[ \t]+$/gm, ""),
  );
  const manifest = JSON.parse(
      fs.readFileSync(path.join(pub, "assets/manifest.json"), "utf8"),
    ),
    assets = {},
    licenses = {};
  for (const a of manifest)
    assets[a.id] = fs.readFileSync(path.join(pub, a.path)).toString("base64");
  for (const f of fs.readdirSync(path.join(pub, "assets/licenses")))
    licenses[f] = fs.readFileSync(path.join(pub, "assets/licenses", f), "utf8");
  fs.writeFileSync(
    path.join(pub, "packed-assets.js"),
    "globalThis.RAID_ASSETS=" +
      JSON.stringify(assets) +
      ";globalThis.RAID_MANIFEST=" +
      JSON.stringify(manifest) +
      ";globalThis.RAID_LICENSES=" +
      JSON.stringify(licenses) +
      ";",
  );
  let html = fs.readFileSync(path.join(pub, "index.html"), "utf8");
  html = html.replace(
    /<link\s+rel="stylesheet"\s+href="style.css"\s*\/?>/,
    "<style>" +
      fs.readFileSync(path.join(pub, "style.css"), "utf8") +
      "</style>",
  );
  html = html.replace(
    /<script defer src="([^"]+)"><\/script>/g,
    (_, file) =>
      "<script>" +
      fs
        .readFileSync(path.join(pub, file), "utf8")
        .replace(/<\/script/gi, "<\\/script") +
      "</script>",
  );
  fs.writeFileSync(path.join(root, "PLAY.html"), html);
  console.log(
    "Built BREACH — " +
      (Buffer.byteLength(html) / 1048576).toFixed(1) +
      " MB, fully offline.",
  );
  return html;
}
if (require.main === module) build();
module.exports = { build };
