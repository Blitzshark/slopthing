const loot = (id, label, x, z, kind = "loot", extra = {}) => ({
  id,
  label,
  x,
  z,
  y: 0.5,
  vx: 0,
  vy: 0,
  vz: 0,
  kind,
  ...extra,
});
export function makeWorld(game) {
  const w = {
    width: 44,
    depth: 34,
    spawn: { x: 0, z: 12 },
    obstacles: [],
    objects: [],
    zones: [],
    decor: [],
    pads: [],
  };
  const block = (x, z, width, depth, height = 2, style = "wall") =>
    w.obstacles.push({ x, z, w: width, d: depth, h: height, style });
  if (game === "pocket") {
    w.spawn = { x: 0, z: 12 };
    block(-13, -7, 12, 5, 5, "counter");
    block(10, -10, 14, 4, 7, "cabinet");
    block(12, 2, 6, 6, 4, "table");
    for (const x of [-5, 1]) block(x, -9, 1, 5, 7, "chair");
    for (const [z, h] of [
      [11, 1],
      [9, 2],
      [7, 3],
    ])
      block(12, z, 3, 2, h, "step");
    w.objects = [
      loot("ring", "Wedding ring", -15, 4),
      loot("watch", "Wristwatch", 6, -4),
      loot("key", "House key", 15, 11),
    ];
    w.zones = [
      {
        id: "van",
        x: -15,
        z: 12,
        r: 3,
        label: "GETAWAY VAN",
        kind: "delivery",
      },
    ];
    w.decor.push(
      { kind: "vacuum", x: 0, z: 0 },
      { kind: "spoon", x: -6, z: 4 },
      { kind: "mug", x: 12, z: 2 },
    );
  }
  if (game === "bodies") {
    w.objects = [
      loot("parcel1", "Parcel", -15, -10, "parcel"),
      loot("parcel2", "Parcel", 14, -10, "parcel"),
      loot("parcel3", "Parcel", 15, 10, "parcel"),
    ];
    for (const [type, x, z] of [
      ["pigeon", -3, 8],
      ["cart", 3, 8],
      ["camera", -12, -3],
      ["vending", 12, 3],
    ])
      w.objects.push(
        loot("body-" + type, type.toUpperCase(), x, z, "body", {
          body: type,
          occupant: null,
        }),
      );
    block(0, -4, 7, 5, 2, "planter");
    block(-12, 5, 4, 2, 2, "bench");
    w.zones = [
      { id: "post", x: 0, z: 13, r: 3, label: "POST OFFICE", kind: "delivery" },
    ];
  }
  if (game === "shift") {
    w.spawn = { x: 0, z: 12 };
    w.pads = [
      { x: -12, z: -6 },
      { x: 0, z: -8 },
      { x: 12, z: -6 },
    ];
    w.objects = [loot("case", "Vault case", 0, -13, "case", { locked: true })];
    block(-6, -10, 1, 6, 3);
    block(6, -10, 1, 6, 3);
    w.zones = [
      { id: "exit", x: 0, z: 12, r: 3, label: "EXIT", kind: "delivery" },
    ];
  }
  if (game === "neighbors") {
    w.width = 62;
    w.depth = 40;
    w.spawn = { x: 0, z: 14 };
    for (let i = 0; i < 6; i++) {
      const x = ((i % 3) - 1) * 19,
        z = i < 3 ? -10 : 9;
      w.zones.push({
        id: "home" + i,
        x,
        z,
        r: 3,
        label: "APARTMENT " + (i + 1),
        kind: "home",
      });
      block(x - 8, z, 0.5, 14, 2.6);
      block(x + 8, z, 0.5, 14, 2.6);
      block(x, z - 7, 16, 0.5, 2.6);
      block(x - 5, z + 7, 6, 0.5, 2.6);
      block(x + 5, z + 7, 6, 0.5, 2.6);
      block(x + 4, z - 3, 3, 2, 1.2, "sofa");
      w.objects.push(
        loot("lamp" + i, "Lamp · Apt " + (i + 1), x - 4, z - 3, "furniture"),
        loot("plant" + i, "Plant · Apt " + (i + 1), x + 3, z + 3, "furniture"),
        loot("parcel" + i, "Parcel · Apt " + (i + 1), x - 3, z + 2, "parcel"),
      );
    }
  }
  if (game === "cargo") {
    w.width = 76;
    w.depth = 66;
    w.spawn = { x: 0, z: 24 };
    w.objects = [
      loot("moon", "Bottled moon", -7, 22, "moon"),
      loot("storm", "Bottled storm", 0, 20, "storm"),
      loot("furnace", "Portable furnace", 7, 22, "furnace"),
      loot("truck", "DELIVERY TRUCK", 0, 27, "truck", {
        y: 0,
        driver: null,
        seats: [],
        yaw: 0,
        speed: 0,
      }),
    ];
    w.zones = [
      {
        id: "moon-depot",
        cargo: "moon",
        x: -28,
        z: -22,
        r: 5,
        label: "MOON / OBSERVATORY",
        kind: "depot",
      },
      {
        id: "storm-depot",
        cargo: "storm",
        x: 27,
        z: -22,
        r: 5,
        label: "STORM / RESERVOIR",
        kind: "depot",
      },
      {
        id: "furnace-depot",
        cargo: "furnace",
        x: 26,
        z: 19,
        r: 5,
        label: "FURNACE / FACTORY",
        kind: "depot",
      },
    ];
    for (const [x, z] of [
      [-20, 0],
      [20, 0],
      [-20, -22],
      [20, -22],
      [-26, 20],
    ])
      block(x, z, 6, 8, 5, "building");
  }
  if (game === "raiders") {
    w.width = 116;
    w.depth = 24;
    w.spawn = { x: -52, z: 0 };
    for (let i = 0; i < 6; i++) {
      const x = -45 + i * 18;
      w.zones.push({
        id: "room" + i,
        x,
        z: 0,
        r: 7.5,
        label: "ROOM " + (i + 1),
        kind: "build",
        owner: i,
      });
      for (const z of [-10, 10]) block(x, z, 18, 0.5, 3);
      if (i < 5) {
        block(x + 9, -6, 0.5, 8, 3);
        block(x + 9, 6, 0.5, 8, 3);
      }
      w.objects.push(
        loot("key" + i, "Room " + (i + 1) + " key", x, -6, "raidkey"),
      );
    }
    w.zones.push({
      id: "exit",
      x: 54,
      z: 0,
      r: 3,
      label: "EXIT",
      kind: "exit",
    });
  }
  return w;
}
export function collides(w, x, z, r = 0.4, y = 0) {
  return (
    Math.abs(x) > w.width / 2 - r ||
    Math.abs(z) > w.depth / 2 - r ||
    w.obstacles.some(
      (o) =>
        y < o.h &&
        Math.abs(x - o.x) < o.w / 2 + r &&
        Math.abs(z - o.z) < o.d / 2 + r,
    )
  );
}
