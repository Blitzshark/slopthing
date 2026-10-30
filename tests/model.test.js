import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { createHash } from "node:crypto";
test("actual supplied Wizardus Maximus mesh, skeleton and palette are preserved at playable scale", () => {
  const json = JSON.parse(
    readFileSync(new URL("../public/models/wizard.json", import.meta.url)),
  );
  assert.equal(json.object.userData.author, "madtrollstudio");
  const source = readFileSync(
    new URL("../assets/source/wizardus/WizardusMaximus.fbx", import.meta.url),
  );
  assert.equal(
    json.object.userData.sha256,
    createHash("sha256").update(source).digest("hex"),
  );
  assert.equal(
    json.geometries[0].data.attributes.position.count ??
      json.geometries[0].data.attributes.position.array.length / 3,
    6318,
  );
  assert.ok(json.skeletons[0].bones.length > 40);
  assert.equal(json.images[0].url, "/models/wizard-texture-0.png");
  delete json.images;
  delete json.textures;
  for (const m of json.materials) delete m.map;
  const object = new T.ObjectLoader().parse(json);
  object.updateMatrixWorld(true);
  const size = new T.Box3().setFromObject(object).getSize(new T.Vector3());
  assert.ok(Math.abs(size.y - 2.5) < 0.001);
});
