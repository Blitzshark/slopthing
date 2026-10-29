import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("uploaded bazooka and missile meshes have drawable material groups and local textures", () => {
  for (const id of ["bazooka", "missile"]) {
    const data = JSON.parse(
      readFileSync(new URL(`../public/assets/${id}.json`, import.meta.url)),
    );
    const geometries = new Map(data.geometries.map((g) => [g.uuid, g]));
    let meshes = 0;
    function visit(node) {
      if (node.type === "Mesh") {
        meshes++;
        const geometry = geometries.get(node.geometry).data;
        assert.ok(geometry.attributes.position.array.length > 0, id);
        if (Array.isArray(node.material)) {
          assert.ok(
            geometry.groups?.some((g) => g.count > 0),
            `${id}: array materials require draw groups`,
          );
          for (const group of geometry.groups)
            assert.ok(group.materialIndex < node.material.length, id);
        }
      }
      for (const child of node.children || []) visit(child);
    }
    visit(data.object);
    assert.ok(meshes > 0, id);
    assert.ok(data.images.length > 0, id);
    for (const image of data.images)
      assert.match(image.url, /^\/assets\/textures\/[^/]+\.png$/);
  }
});
