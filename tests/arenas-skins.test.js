import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  createArena,
  blocked,
  pathStep,
  wallDistance,
  validSkins,
  PIECES,
} from "../public/rules.js";
import { Match } from "../battle.js";
test("varied arenas keep spawn points clear, connected and consistent with shot collision", () => {
  for (let i = 0; i < 32; i++) {
    const a = createArena(i, i * 913 + 45);
    assert.ok(!blocked(-2, 18, 0.4, a.cover, a.bounds));
    assert.ok(!blocked(2, -18, 0.4, a.cover, a.bounds));
    assert.ok(pathStep(-2, 18, 2, -18, a.cover, a.bounds));
    const [x, y, z, w, h, d] = a.cover[0];
    assert.ok(
      Math.abs(
        wallDistance(
          { x, y: h / 2, z: z + d / 2 + 2 },
          { x: 0, y: 0, z: -1 },
          10,
          a.cover,
        ) - 2,
      ) < 1e-8,
    );
    assert.notEqual(a.name, createArena(i + 1, i).name);
  }
});
test("each new capture receives a new shared arena including after rematches", () => {
  const m = new Match("T", () => 0.5);
  for (let i = 0; i < 5; i++) {
    m.start();
    m.move("w", "e2", "e4");
    m.move("b", "d7", "d5");
    m.move("w", "e4", "d5");
    assert.equal(m.duel.arena.id.split("-")[0], String(i));
    assert.equal(m.snapshot("w").duel.arena, m.snapshot("b").duel.arena);
  }
});
test("skins are cosmetic, validated per piece and the uploaded king is king-only", () => {
  const s = validSkins({ p: "sahur", k: "sahur", q: "jade", r: "invalid" });
  assert.equal(s.p, "classic");
  assert.equal(s.k, "sahur");
  assert.equal(s.q, "jade");
  assert.equal(s.r, "classic");
  assert.deepEqual(Object.keys(s), Object.keys(PIECES));
});
test("all six uploaded chess pieces and the king skin have finite, grounded geometry", () => {
  for (const id of [...Object.keys(PIECES), "sahur"]) {
    const j = JSON.parse(
      readFileSync(
        new URL("../public/models/chess/" + id + ".json", import.meta.url),
      ),
    );
    assert.ok(j.meshes.length);
    for (const m of j.meshes) {
      assert.equal(m.position.length, m.normal.length);
      assert.equal(m.position.length, m.color.length);
      assert.ok(m.position.every(Number.isFinite));
      assert.ok(Math.min(...m.position.filter((_, i) => i % 3 === 1)) >= 0);
    }
  }
});
