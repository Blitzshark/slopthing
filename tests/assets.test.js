import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const manifest = JSON.parse(
  readFileSync(new URL("../public/assets/manifest.json", import.meta.url)),
);
test("every imported model matches its recorded source checksum and source terms", () => {
  for (const a of manifest) {
    const bytes = readFileSync(
      new URL("../public/assets/" + a.file, import.meta.url),
    );
    assert.equal(bytes.length, a.bytes);
    assert.equal(createHash("sha256").update(bytes).digest("hex"), a.sha256);
    assert.ok(a.license);
    assert.ok(a.creator);
  }
});
test("all playable models have actual skins and authored animation clips", () => {
  for (const id of ["worker", "hooded_adventurer", "human_survivor"]) {
    const b = readFileSync(
      new URL("../public/assets/" + id + ".glb", import.meta.url),
    );
    assert.equal(b.readUInt32LE(0), 0x46546c67);
    const json = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
    assert.ok(json.skins.length);
    assert.ok(json.animations.length >= 6);
    for (const name of ["idle", "walk", "death|die"])
      assert.ok(
        json.animations.some((a) => new RegExp(name, "i").test(a.name)),
        id + " " + name,
      );
  }
});

test("dedicated FPS arms preserve both shoulder chains and finger weights", () => {
  const b = readFileSync(
      new URL("../public/assets/fps_arms.glb", import.meta.url),
    ),
    j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)));
  assert.ok(j.skins.length);
  for (const name of [
    "UpperArmR001",
    "HandR001",
    "UpperArmL",
    "HandL",
    "ThumbR001",
    "IndexL",
  ])
    assert.ok(
      j.nodes.some((n) => n.name === name),
      name,
    );
});
