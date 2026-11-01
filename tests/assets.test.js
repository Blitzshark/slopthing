import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const manifest = JSON.parse(
  readFileSync(new URL("../public/assets/manifest.json", import.meta.url)),
);
test("every imported CC0 model matches its recorded source checksum", () => {
  for (const a of manifest) {
    const bytes = readFileSync(
      new URL("../public/assets/" + a.file, import.meta.url),
    );
    assert.equal(bytes.length, a.bytes);
    assert.equal(createHash("sha256").update(bytes).digest("hex"), a.sha256);
    assert.equal(a.license, "CC0-1.0");
    assert.ok(a.creator);
  }
});
test("all playable models have actual skins and authored animation clips", () => {
  for (const id of [
    "worker",
    "hooded_adventurer",
    "mini_male_a",
    "mini_male_c",
    "mini_female_b",
  ]) {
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
