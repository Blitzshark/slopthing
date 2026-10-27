import { PROPS } from "./catalog.js";
import * as THREE from "/vendor/three.js";
import {
  CHUNK_SIZE,
  chunkDecorations,
  terrainHeight,
  biomeAt,
  randomAt,
  SANDBOX,
  RAGDOLL_PARTS,
  DEFAULT_APPEARANCE,
} from "./shared.js";
export function createExploration(
  scene,
  { shape, cuboid, sphere, cylinder, textSign, mat, human },
) {
  const chunks = new Map(),
    cars = new Map(),
    props = new Map(),
    dolls = new Map();
  let chunkKey = "",
    queue = [];
  const treeTrunk = new THREE.CylinderGeometry(0.2, 0.36, 3.5, 7),
    treeCrown = new THREE.SphereGeometry(2.1, 8, 7),
    pineCrown = new THREE.ConeGeometry(2.2, 6, 8),
    rockGeo = new THREE.DodecahedronGeometry(1, 0),
    cactusGeo = new THREE.CylinderGeometry(0.35, 0.4, 4, 7);
  const terrainMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
  });
  const temporary = new THREE.Object3D();
  function instances(group, items, geometry, color, positionScale) {
    if (!items.length) return;
    const mesh = new THREE.InstancedMesh(geometry, mat(color), items.length);
    items.forEach((item, i) => {
      positionScale(temporary, item);
      temporary.updateMatrix();
      mesh.setMatrixAt(i, temporary.matrix);
    });
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  function chunk(cx, cz) {
    const group = new THREE.Group();
    group.position.set(cx * 64, 0, cz * 64);
    const geometry = new THREE.PlaneGeometry(64, 64, 16, 16);
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(32, 0, 32);
    const p = geometry.attributes.position,
      colors = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + cx * 64,
        z = p.getZ(i) + cz * 64;
      p.setY(i, terrainHeight(x, z));
      const biome = biomeAt(x, z),
        c = new THREE.Color(
          biome === "desert"
            ? "#c7b887"
            : biome === "pine"
              ? "#6e8969"
              : "#849d66",
        );
      c.multiplyScalar(0.94 + randomAt(Math.round(x), Math.round(z), 2) * 0.12);
      colors.push(c.r, c.g, c.b);
    }
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    const ground = new THREE.Mesh(geometry, terrainMaterial);
    ground.receiveShadow = true;
    group.add(ground);
    const items = chunkDecorations(cx, cz).map((d) => ({
      ...d,
      x: d.x - cx * 64,
      z: d.z - cz * 64,
    }));
    const trees = items.filter((d) => d.type === "tree" || d.type === "pine"),
      broad = items.filter((d) => d.type === "tree"),
      pine = items.filter((d) => d.type === "pine");
    function set(o, d, dy, sx = 1, sy = 1, sz = 1) {
      o.position.set(d.x, d.y + dy * d.scale, d.z);
      o.rotation.set(0, randomAt(cx, cz, Math.round(d.x)) * 6.28, 0);
      o.scale.set(d.scale * sx, d.scale * sy, d.scale * sz);
    }
    instances(group, trees, treeTrunk, "#786149", (o, d) => set(o, d, 1.75));
    instances(group, broad, treeCrown, "#669055", (o, d) =>
      set(o, d, 4.7, 1, 1.1, 1),
    );
    instances(group, broad, treeCrown, "#82a565", (o, d) => {
      set(o, d, 5.4, 0.8, 0.85, 0.85);
      o.position.x += d.scale;
    });
    instances(group, pine, pineCrown, "#4f7562", (o, d) => set(o, d, 4.5));
    instances(
      group,
      items.filter((d) => d.type === "rock"),
      rockGeo,
      "#9b9c8f",
      (o, d) => set(o, d, 0.5, 1.2, 0.7, 1),
    );
    instances(
      group,
      items.filter((d) => d.type === "cactus"),
      cactusGeo,
      "#789572",
      (o, d) => set(o, d, 2),
    );
    if (cz >= 1 && cx === 0) {
      const road = cuboid(group, 12, 0.035, 64, "#a8aba1", -cx * 64, 0.04, 32);
      for (let i = 0; i < 8; i++)
        cuboid(group, 0.18, 0.045, 3, "#e6dfbe", -cx * 64, 0.07, i * 8 + 2);
    }
    scene.add(group);
    chunks.set(`${cx},${cz}`, { group, geometry });
  }
  function updateChunks(x, z) {
    const cx = Math.floor(x / 64),
      cz = Math.floor(z / 64),
      key = `${cx},${cz}`;
    if (key !== chunkKey) {
      chunkKey = key;
      const wanted = new Set(),
        list = [];
      for (let i = cx - 4; i <= cx + 4; i++)
        for (let j = cz - 4; j <= cz + 4; j++) {
          const k = `${i},${j}`;
          wanted.add(k);
          if (!chunks.has(k)) list.push([i, j]);
        }
      queue = list.sort(
        (a, b) =>
          (a[0] - cx) ** 2 +
          (a[1] - cz) ** 2 -
          (b[0] - cx) ** 2 -
          (b[1] - cz) ** 2,
      );
      for (const [k, c] of chunks)
        if (!wanted.has(k)) {
          scene.remove(c.group);
          c.geometry.dispose();
          c.group.traverse((o) => {
            if (o.isMesh && !o.isInstancedMesh && o.geometry !== c.geometry)
              o.geometry.dispose();
          });
          chunks.delete(k);
        }
    }
    for (let i = 0; i < 2 && queue.length; i++) {
      const [x, z] = queue.shift();
      chunk(x, z);
    }
  }
  // An open physics playground, separate from the stadium and village traffic.
  cuboid(scene, 78, 0.08, 78, "#a4ae9d", SANDBOX.x, 0.015, SANDBOX.z);
  for (let i = 0; i < 10; i++) {
    cuboid(
      scene,
      0.05,
      0.012,
      76,
      "#bac2b1",
      SANDBOX.x - 35 + i * 8,
      0.065,
      SANDBOX.z,
    );
    cuboid(
      scene,
      76,
      0.012,
      0.05,
      "#bac2b1",
      SANDBOX.x,
      0.065,
      SANDBOX.z - 35 + i * 8,
    );
  }
  textSign(scene, "SANDBOX YARD", SANDBOX.x, 5, SANDBOX.z - 38, 14);
  for (const x of [-38, 38]) {
    cylinder(scene, 0.2, 0.25, 6, "#7b806d", SANDBOX.x + x, 3, SANDBOX.z - 38);
    cuboid(scene, 3, 0.12, 2, "#c5ae85", SANDBOX.x + x, 5.5, SANDBOX.z - 38);
  }
  function carModel(c) {
    const g = new THREE.Group();
    cuboid(g, 1.95, 0.65, 4, c.color, 0, 0.0, 0);
    const hood = cuboid(g, 1.8, 0.3, 1.2, c.color, 0, 0.25, -1.3);
    g.userData.hood = hood;
    const glass = cuboid(g, 1.84, 0.53, 1.82, "#90b2bb", 0, 0.63, -0.03);
    glass.material = new THREE.MeshStandardMaterial({
      color: "#8aaeb9",
      transparent: true,
      opacity: 0.55,
      roughness: 0.3,
    });
    cuboid(g, 1.5, 0.1, 1.4, c.color, 0, 1, 0);
    for (const x of [-0.62, 0.62]) {
      cuboid(g, 0.4, 0.18, 0.05, "#fff0b0", x, 0.05, -2.03);
      cuboid(g, 0.4, 0.15, 0.05, "#d16452", x, 0.05, 2.03);
    }
    const wheels = [];
    for (const x of [-1, 1])
      for (const z of [-1.3, 1.3]) {
        const tyre = cylinder(g, 0.42, 0.42, 0.22, "#343a36", x, -0.42, z, 14);
        tyre.rotation.z = Math.PI / 2;
        wheels.push(tyre);
        const hub = cylinder(g, 0.21, 0.21, 0.23, "#a5afa9", x, -0.42, z, 10);
        hub.rotation.z = Math.PI / 2;
      }
    cuboid(g, 1.9, 0.16, 0.14, "#647176", 0, -0.2, -2.08);
    cuboid(g, 1.9, 0.16, 0.14, "#647176", 0, -0.2, 2.08);
    for (const side of [-1, 1]) {
      cuboid(g, 0.04, 0.45, 1.8, c.color, side * 0.87, 0.55, 0);
      cuboid(g, 0.05, 0.08, 0.3, "#d0d7d4", side * 0.91, 0.42, 0.25);
      const seat = cuboid(
        g,
        0.65,
        0.65,
        0.45,
        "#424b4a",
        side * 0.4,
        0.35,
        0.35,
      );
    }
    const wheel = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.025, 6, 16),
      mat("#313b3d"),
    );
    wheel.position.set(-0.38, 0.48, -0.58);
    wheel.rotation.x = 0.3;
    g.add(wheel);
    g.userData.wheels = wheels;
    scene.add(g);
    return g;
  }
  function propModel(p) {
    const g = new THREE.Group(),
      d = p.definition || PROPS.find((d) => d.id === p.type) || PROPS[0],
      s = d.size,
      c = d.color;
    if (d.shape === "wedge") {
      const profile = new THREE.Shape();
      profile.moveTo(-s[2], -s[1]);
      profile.lineTo(s[2], -s[1]);
      profile.lineTo(s[2], s[1]);
      profile.closePath();
      const geo = new THREE.ExtrudeGeometry(profile, {
        depth: s[0] * 2,
        bevelEnabled: false,
      });
      geo.rotateY(Math.PI / 2);
      geo.translate(-s[0], 0, 0);
      shape(g, geo, c);
    } else if (d.shape === "sphere") {
      const ball = sphere(g, s[0], c);
      ball.scale.set(1, s[1] / s[0], s[2] / s[0]);
    } else if (d.shape === "cylinder") cylinder(g, s[0], s[0], s[1] * 2, c);
    else if (d.shape === "cone") cylinder(g, 0, s[0], s[1] * 2, c);
    else if (d.shape === "capsule") {
      const object = shape(
        g,
        new THREE.CapsuleGeometry(
          s[0],
          Math.max(0.1, s[1] * 2 - s[0] * 2),
          4,
          10,
        ),
        c,
      );
      object.scale.z = s[2] / s[0];
    } else cuboid(g, s[0] * 2, s[1] * 2, s[2] * 2, c);
    const base = d.base,
      scale =
        s[0] /
        (PROPS.find((o) => o.base === base && o.variant === 0)?.size[0] ||
          s[0]);
    if (base === "crate")
      for (const y of [-s[1] * 0.78, s[1] * 0.78])
        cuboid(
          g,
          s[0] * 2 + 0.04,
          0.1 * scale,
          s[2] * 2 + 0.04,
          "#786347",
          0,
          y,
          0,
        );
    if (base === "sofa") {
      cuboid(
        g,
        s[0] * 2,
        0.8 * scale,
        0.25 * scale,
        c,
        0,
        s[1] + 0.3 * scale,
        s[2] - 0.1 * scale,
      );
      for (const side of [-1, 1])
        cuboid(
          g,
          0.25 * scale,
          0.5 * scale,
          s[2] * 2,
          c,
          side * (s[0] - 0.1 * scale),
          s[1],
          0,
        );
    }
    if (base === "chair" || base === "bench" || base === "table") {
      for (const x of [-1, 1])
        for (const z of [-1, 1])
          cuboid(
            g,
            0.1 * scale,
            s[1],
            0.1 * scale,
            "#5b6559",
            x * s[0] * 0.8,
            -s[1] * 0.5,
            z * s[2] * 0.8,
          );
    }
    if (base === "tv")
      cuboid(g, s[0] * 1.8, s[1] * 1.7, 0.04, "#243a4d", 0, 0, -s[2] - 0.03);
    if (base === "duck") {
      sphere(g, 0.32 * scale, "#e5cd78", 0, s[1], -s[2] * 0.7);
      const beak = cuboid(
        g,
        0.25 * scale,
        0.09 * scale,
        0.28 * scale,
        "#d88f54",
        0,
        s[1],
        -s[2] - 0.15,
      );
    }
    if (base === "rocket")
      cylinder(g, 0, s[0], 0.8 * scale, "#c06d61", 0, s[1] + 0.3 * scale, 0);
    if (base === "mushroom")
      sphere(g, s[0] * 1.7, "#b96d70", 0, s[1] * 0.7, 0, 1, 0.45, 1);
    if (base === "chest") {
      for (const x of [-0.45, 0.45])
        cuboid(
          g,
          0.08 * scale,
          s[1] * 2 + 0.02,
          s[2] * 2 + 0.02,
          "#dcc77e",
          x * scale,
          0,
          0,
        );
    }
    scene.add(g);
    return g;
  }
  function dollModel(p) {
    const group = new THREE.Group();
    const look = p?.appearance || DEFAULT_APPEARANCE;
    RAGDOLL_PARTS.forEach((part) => {
      const node = new THREE.Group();
      if (part.round) {
        sphere(node, 0.22, look.skin);
        sphere(node, 0.2, look.hair, 0, 0.12, 0.03, 1, 0.6, 1);
        for (const x of [-0.07, 0.07])
          sphere(node, 0.024, "#263128", x, 0.025, -0.19);
      } else
        cuboid(
          node,
          part.size[0] * 2,
          part.size[1] * 2,
          part.size[2] * 2,
          look[part.color],
        );
      group.add(node);
    });
    scene.add(group);
    return group;
  }
  function remove(map, id) {
    const o = map.get(id);
    if (!o) return;
    scene.remove(o.model);
    o.model.traverse((m) => m.geometry?.dispose());
    map.delete(id);
  }
  function ingest(state, players) {
    for (const [list, map, make] of [
      [state.cars, cars, carModel],
      [state.props, props, propModel],
    ]) {
      const ids = new Set(list.map((o) => o.id));
      for (const id of map.keys()) if (!ids.has(id)) remove(map, id);
      for (const p of list) {
        let o = map.get(p.id);
        if (!o) {
          const model = make(p);
          model.position.fromArray(p.position);
          model.quaternion.fromArray(p.quaternion);
          o = {
            received: performance.now(),
            model,
            target: new THREE.Vector3(),
            rotation: new THREE.Quaternion(),
            state: p,
          };
          map.set(p.id, o);
        }
        o.target.fromArray(p.position);
        o.rotation.fromArray(p.quaternion);
        if (map === cars && human) {
          const driver = players.find((player) => player.id === p.driver),
            driverKey = driver
              ? driver.id + JSON.stringify(driver.appearance)
              : "";
          if (o.driverKey !== driverKey) {
            if (o.driver) {
              o.model.remove(o.driver);
              o.driver.traverse((n) => n.geometry?.dispose());
              o.driver = null;
            }
            if (driver) {
              o.driver = human(driver.appearance);
              o.driver.scale.setScalar(0.8);
              o.driver.position.set(-0.38, -0.1, 0);
              o.driver.userData.animate(0, false, "sit");
              o.model.add(o.driver);
            }
            o.driverKey = driverKey;
          }
        }
        o.state = p;
        o.received = performance.now();
      }
    }
    const ids = new Set(state.ragdolls.map((d) => d.id));
    for (const id of dolls.keys()) if (!ids.has(id)) remove(dolls, id);
    for (const doll of state.ragdolls) {
      let o = dolls.get(doll.id);
      if (!o) {
        o = {
          model: dollModel(players.find((p) => p.id === doll.id)),
          state: doll,
        };
        dolls.set(doll.id, o);
        o.model.children.forEach((part, i) => {
          part.position.fromArray(doll.parts[i].position);
          part.quaternion.fromArray(doll.parts[i].quaternion);
        });
      }
      o.state = doll;
    }
  }
  function update(dt, x, z) {
    updateChunks(x, z);
    const alpha = 1 - Math.exp(-22 * dt);
    for (const o of [...cars.values(), ...props.values()]) {
      let target = o.target;
      if (o.state.velocity) {
        const lead = Math.min(0.075, (performance.now() - o.received) / 1000);
        target = o.target
          .clone()
          .add(new THREE.Vector3(...o.state.velocity).multiplyScalar(lead));
      }
      o.model.position.lerp(target, 1 - Math.exp(-35 * dt));
      if (o.model.userData.hood) {
        o.model.userData.hood.rotation.x =
          -(100 - (o.state.health ?? 100)) * 0.003;
        o.model.userData.hood.position.y =
          0.25 - (100 - (o.state.health ?? 100)) * 0.001;
      }

      o.model.quaternion.slerp(o.rotation, alpha);
      if (o.state.speed)
        for (const wheel of o.model.userData.wheels || [])
          wheel.rotateY(o.state.speed * dt * 2.4);
    }
    for (const o of dolls.values())
      o.model.children.forEach((part, i) => {
        part.position.lerp(
          new THREE.Vector3().fromArray(o.state.parts[i].position),
          alpha,
        );
        part.quaternion.slerp(
          new THREE.Quaternion().fromArray(o.state.parts[i].quaternion),
          alpha,
        );
      });
  }
  function nearCar(x, z) {
    return [...cars.values()]
      .filter(
        (c) =>
          !c.state.driver &&
          Math.abs(c.state.speed) < 4 &&
          Math.hypot(c.model.position.x - x, c.model.position.z - z) < 4.5,
      )
      .sort(
        (a, b) =>
          a.model.position.distanceToSquared(new THREE.Vector3(x, 0, z)) -
          b.model.position.distanceToSquared(new THREE.Vector3(x, 0, z)),
      )[0];
  }
  return {
    ingest,
    update,
    cars,
    props,
    dolls,
    nearCar,
    chunkCount: () => chunks.size,
  };
}
