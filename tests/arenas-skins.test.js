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
  assert.equal(s.q, "classic");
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

test("custom industrial and alien arenas lead a six-theme rotation without blocking spawn routes", () => {
  const names = Array.from({ length: 6 }, (_, i) => createArena(i, 42).name);
  assert.equal(names[0], "Dockyard 07");
  assert.match(names[1], /Alien Badlands/);
  assert.equal(new Set(names).size, 6);
  const alien = createArena(1, 42);
  assert.ok(alien.cover.every((c) => c[6] === "rock"));
  assert.equal(alien.bounds.x * alien.bounds.z * 4, 1584);
});
test("alien boulders use rounded movement and ray collision instead of invisible box corners", () => {
  const rocks = [[0, 0, 0, 4, 4, 4, "rock"]],
    bounds = { x: 18, z: 22 };
  assert.equal(blocked(0, 0, 0, rocks, bounds), true);
  assert.equal(blocked(1.8, 1.8, 0, rocks, bounds), false);
  const hit = wallDistance(
    { x: 1.9, y: 2, z: 5 },
    { x: 0, y: 0, z: -1 },
    10,
    rocks,
  );
  assert.ok(Math.abs(hit - (5 - Math.sqrt(4 - 1.9 ** 2))) < 1e-8);
  assert.equal(
    wallDistance({ x: 2.1, y: 2, z: 5 }, { x: 0, y: 0, z: -1 }, 10, rocks),
    10,
  );
});
