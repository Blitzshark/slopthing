"use strict";
const fs = require("node:fs"),
  path = require("node:path");
function build() {
  const root = path.join(__dirname, ".."),
    pub = path.join(root, "public");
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
  console.log("Built PLAY.html — Low Tide, fully self-contained.");
  return html;
}
if (require.main === module) build();
module.exports = { build };
