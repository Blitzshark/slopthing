import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeShooting,
  bindShooting,
  DEFAULT_SHOOTING,
  validShootingCode,
} from "../public/shooting-bindings.js";
import { validSkins, SKINS } from "../public/rules.js";
test("shooting bindings support keyboard and mouse, reject gameplay conflicts and persist without duplicate controls", () => {
  assert.equal(validShootingCode("KeyF"), true);
  assert.equal(validShootingCode("Mouse4"), true);
  for (const code of [
    "KeyW",
    "KeyC",
    "KeyV",
    "KeyQ",
    "KeyE",
    "Escape",
    "Mouse9",
    null,
  ])
    assert.equal(validShootingCode(code), false);
  let b = bindShooting(DEFAULT_SHOOTING, "fire", "Mouse2");
  assert.equal(b.fire, "Mouse2");
  assert.equal(b.aim, "Mouse0");
  b = bindShooting(b, "fire", "KeyF");
  assert.deepEqual(normalizeShooting(JSON.parse(JSON.stringify(b))), b);
  assert.equal(
    new Set(
      Object.values(
        normalizeShooting({ fire: "KeyR", aim: "KeyR", reload: "KeyW" }),
      ),
    ).size,
    3,
  );
  assert.deepEqual(normalizeShooting(null), DEFAULT_SHOOTING);
});
test("only Default and king-only Tung Tung remain; old saved cosmetics migrate to Default", () => {
  assert.deepEqual(
    SKINS.map((s) => s.id),
    ["classic", "sahur"],
  );
  const s = validSkins({
    p: "vanguard",
    n: "charger",
    b: "oracle",
    r: "citadel",
    q: "empress",
    k: "sahur",
  });
  assert.deepEqual(s, {
    p: "classic",
    n: "classic",
    b: "classic",
    r: "classic",
    q: "classic",
    k: "sahur",
  });
  assert.equal(validSkins({ p: "sahur" }).p, "classic");
});
