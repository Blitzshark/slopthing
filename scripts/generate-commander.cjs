const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os"),
  { spawnSync } = require("node:child_process");
const { lines } = require("../public/commander.js"),
  root = path.join(__dirname, ".."),
  dir = path.join(root, "public/assets/audio/commander");
fs.mkdirSync(dir, { recursive: true });
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "commander-"));
try {
  for (const [id, text] of Object.entries(lines)) {
    const source = path.join(temp, id + ".txt");
    fs.writeFileSync(source, text);
    const r = spawnSync(
      "ffmpeg",
      [
        "-hide_banner",
        "-loglevel",
        "error",
        "-f",
        "lavfi",
        "-i",
        `flite=textfile=${source}:voice=rms`,
        "-af",
        "highpass=f=180,lowpass=f=3800,acompressor=threshold=0.15:ratio=3:makeup=1.6",
        "-ar",
        "22050",
        "-c:a",
        "libvorbis",
        "-q:a",
        "3",
        "-y",
        path.join(dir, id + ".ogg"),
      ],
      { stdio: "inherit" },
    );
    if (r.status !== 0)
      throw new Error("Commander voice generation failed: " + id);
  }
  console.log(
    "Generated " +
      Object.keys(lines).length +
      " offline commander voice lines.",
  );
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
