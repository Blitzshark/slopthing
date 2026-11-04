import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { piece, weapon, viewmodel } from "../public/models.js";
import { PIECES } from "../public/rules.js";
test("all six chess pieces, guns and first-person hands have finite visible geometry", () => {
  for (const type of Object.keys(PIECES))
    for (const root of [
      piece(type, "w"),
      piece(type, "b"),
      weapon(type),
      viewmodel(type, "w"),
    ]) {
      const bounds = new T.Box3().setFromObject(root),
        size = bounds.getSize(new T.Vector3());
      assert.ok(
        size.toArray().every((n) => Number.isFinite(n) && n > 0),
        type,
      );
      let triangles = 0;
      root.traverse((o) => {
        if (o.isMesh) {
          triangles++;
          assert.ok(
            o.geometry.attributes.position.array.every(Number.isFinite),
          );
          o.geometry.dispose();
        }
      });
      assert.ok(triangles >= 3);
    }
});

test("recovered gun-game viewmodels keep original skinned arms and finite IK through aim/reload", async () => {
  const { readFileSync } = await import("node:fs");
  const { loadFPSHands } = await import("../public/fps-hands.js");
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (path) => ({
    ok: true,
    json: async () =>
      JSON.parse(readFileSync(new URL("../public" + path, import.meta.url))),
  });
  try {
    await loadFPSHands();
  } finally {
    globalThis.fetch = originalFetch;
  }
  for (const type of Object.keys(PIECES)) {
    const root = viewmodel(type, "w"),
      camera = new T.PerspectiveCamera(55, 1, 0.025, 10);
    assert.equal(root.userData.originalFPS, true);
    for (const [aim, reload] of [
      [0, -1],
      [1, -1],
      [0, 0.4],
    ])
      root.userData.update(0.016, 20, camera, aim, reload, 19.95);
    root.updateMatrixWorld(true);
    let bones = 0;
    root.traverse((o) => {
      if (o.isSkinnedMesh) {
        bones += o.skeleton.bones.length;
        o.skeleton.update();
        o.computeBoundingBox();
      }
    });
    assert.ok(bones > 20);
    assert.ok(
      new T.Box3()
        .setFromObject(root)
        .getSize(new T.Vector3())
        .toArray()
        .every(Number.isFinite),
    );
  }
});

test("retired skins fall back to Default while Tung Tung remains forward-facing", async () => {
  const { readFileSync } = await import("node:fs");
  const { loadSkins } = await import("../public/models.js");
  const old = globalThis.fetch;
  globalThis.fetch = async (path) => ({
    ok: true,
    json: async () =>
      JSON.parse(readFileSync(new URL("../public" + path, import.meta.url))),
  });
  try {
    await loadSkins();
  } finally {
    globalThis.fetch = old;
  }
  for (const [type, id] of Object.entries({
    p: "vanguard",
    n: "charger",
    b: "oracle",
    r: "citadel",
    q: "empress",
  })) {
    const base = piece(type, "w"),
      skin = piece(type, "w", id);
    assert.equal(skin.children.length, base.children.length, type);
    assert.equal(skin.userData.skin, "classic");
  }
  const king = piece("k", "w", "sahur");
  assert.equal(king.children[0].rotation.y, Math.PI);
  assert.equal(piece("p", "w", "empress").userData.skin, "classic");
});

test("ADS hand transitions interpolate instead of snapping to the aiming position", () => {
  const root = viewmodel("p", "w"),
    camera = new T.PerspectiveCamera(55, 1, 0.025, 10);
  root.userData.update(0.016, 30, camera, 0, -1, -10);
  const start = root.position.clone();
  root.userData.update(0.016, 30.016, camera, 1, -1, -10);
  const first = root.position.clone();
  for (let i = 0; i < 90; i++)
    root.userData.update(0.016, 30.032 + i * 0.016, camera, 1, -1, -10);
  assert.ok(first.distanceTo(start) > 0);
  assert.ok(first.distanceTo(start) < root.position.distanceTo(start) * 0.5);
  assert.ok(root.position.toArray().every(Number.isFinite));
  root.userData.dispose();
});

test("fallback and recovered hand materials use a neutral palette for both chess colours", () => {
  for (const side of ["w", "b"]) {
    const root = viewmodel("p", side);
    let count = 0;
    root.traverse((o) => {
      if (o.userData.handSurface) {
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          assert.notEqual(m.color.getHex(), 0xffffff);
          assert.notEqual(m.color.getHex(), 0x000000);
          assert.equal(m.metalness, 0);
          count++;
        }
      }
    });
    assert.ok(count >= 3);
    root.userData.dispose?.();
  }
});
