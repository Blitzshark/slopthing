"use strict";
const fs = require("node:fs"),
  path = require("node:path");
function build() {
  const root = path.join(__dirname, ".."),
    pub = path.join(root, "public"),
    atlas = JSON.parse(
      fs.readFileSync(path.join(pub, "pixel-assets/atlas.json"), "utf8"),
    );
  const art = {
    ...atlas,
    image:
      "data:image/png;base64," +
      fs
        .readFileSync(path.join(pub, "pixel-assets/atlas.png"))
        .toString("base64"),
  };
  fs.writeFileSync(
    path.join(pub, "sprites.js"),
    "globalThis.EmberArt=" + JSON.stringify(art) + ";\n",
  );
  const media = { sheets: {}, audio: {} };
  for (const relative of ["pixel-assets/expansion/manifest.json", "audio-assets/manifest.json"]) {
    const manifestFile = path.join(pub, relative);
    if (!fs.existsSync(manifestFile)) continue;
    const manifest = JSON.parse(fs.readFileSync(manifestFile, "utf8")), directory = path.dirname(manifestFile);
    for (const entry of manifest.entries || []) {
      const file = path.resolve(directory, entry.file);
      if (!file.startsWith(directory + path.sep)) throw new Error("Asset path leaves its pack");
      const bytes = fs.readFileSync(file), audio = entry.type === "audio";
      const mime = audio ? (path.extname(file) === ".mp3" ? "audio/mpeg" : "audio/ogg") : "image/png";
      media[audio ? "audio" : "sheets"][entry.id] = { ...entry, data: "data:" + mime + ";base64," + bytes.toString("base64") };
    }
  }
  fs.writeFileSync(path.join(pub, "media.js"), "globalThis.EmberMedia=" + JSON.stringify(media) + ";\n");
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
    "Built Embervault — " +
      Math.round(Buffer.byteLength(html) / 1024) +
      " KB, fully offline.",
  );
  return html;
}
if (require.main === module) build();
module.exports = { build };
