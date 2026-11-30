const fs = require("node:fs");
const path = require("node:path");
function build() {
  const root = path.join(__dirname, ".."),
    pub = path.join(root, "public");
  const manifest = JSON.parse(
    fs.readFileSync(path.join(pub, "assets/manifest.json"), "utf8"),
  );
  const embedded = { images: {}, sounds: {} };
  for (const group of ["images", "sounds"])
    for (const [key, url] of Object.entries(manifest[group])) {
      const type = url.endsWith(".png") ? "image/png" : "audio/ogg";
      embedded[group][key] =
        "data:" +
        type +
        ";base64," +
        fs
          .readFileSync(path.join(pub, url.replace(/^\//, "")))
          .toString("base64");
    }
  let html = fs.readFileSync(path.join(pub, "index.html"), "utf8");
  html = html.replace(
    '<link rel="stylesheet" href="style.css" />',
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
  html = html.replace(
    "<!-- EMBEDDED_ASSETS -->",
    "<script>globalThis.GRID_DEFENSE_EMBEDDED=" +
      JSON.stringify(embedded) +
      ";</script>",
  );
  fs.writeFileSync(path.join(root, "PLAY.html"), html);
  console.log(
    "Built PLAY.html — self-contained, no network or install required.",
  );

  return html;
}
if (require.main === module) build();
module.exports = { build };
