"use strict";
const fs = require("node:fs"),
  path = require("node:path"),
  esbuild = require("esbuild");
function build() {
  const root = path.join(__dirname, ".."),
    pub = path.join(root, "public");
  esbuild.buildSync({
    entryPoints: [path.join(root, "src/scene.mjs")],
    bundle: true,
    format: "iife",
    globalName: "Island3D",
    outfile: path.join(pub, "island-bundle.js"),
    target: "es2020",
    minify: true,
    legalComments: "inline",
  });
  // Strip trailing shader-source whitespace while preserving embedded GLSL newlines.
  const bundleFile = path.join(pub, "island-bundle.js");
  fs.writeFileSync(
    bundleFile,
    fs.readFileSync(bundleFile, "utf8").replace(/[ \t]+$/gm, ""),
  );
  const manifest = JSON.parse(
      fs.readFileSync(path.join(pub, "assets/manifest.json"), "utf8"),
    ),
    models = {},
    licenses = {};
  for (const m of manifest)
    models[m.id] = fs.readFileSync(path.join(pub, m.path)).toString("base64");
  for (const name of fs.readdirSync(path.join(pub, "assets/licenses")))
    licenses[name] = fs.readFileSync(
      path.join(pub, "assets/licenses", name),
      "utf8",
    );
  const embedded =
    "globalThis.ISLAND_MODELS=" +
    JSON.stringify(models) +
    ";globalThis.ISLAND_CREDITS=" +
    JSON.stringify(manifest) +
    ";globalThis.ISLAND_LICENSES=" +
    JSON.stringify(licenses) +
    ";";
  fs.writeFileSync(path.join(pub, "embedded-models.js"), embedded);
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
    "Built Low Tide: Island Life — " +
      (Buffer.byteLength(html) / 1048576).toFixed(1) +
      " MB, all 3D models embedded.",
  );
  return html;
}
if (require.main === module) build();
module.exports = { build };
