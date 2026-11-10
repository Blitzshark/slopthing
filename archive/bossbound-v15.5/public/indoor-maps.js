// Meter-authored room plans converted to authoritative game coordinates.
export function makeIndoorMap(seed, kind, { random, solid }) {
  const doors = [];
  const rng = random(seed),
    walls = [],
    furniture = [],
    props = [],
    zones = [],
    decor = [];
  const width = 2160,
    height = 1440;
  const wall = (x, y, w, h, windows = []) =>
    walls.push({ x, y, w, h, height: 204, kind: "interiorWall", windows });
  const room = (label, x, y, w, h, theme) =>
    zones.push({ label, x, y, w, h, theme, kind: "room" });
  const item = (type, x, y, w, h, tall = 60, rot = 0) => {
    const f = {
      id: "f" + furniture.length,
      type,
      x,
      y,
      w,
      h,
      height: tall,
      rot,
    };
    furniture.push(f);
    walls.push({
      x: x - w / 2,
      y: y - h / 2,
      w,
      h,
      height: tall,
      kind: "furniture",
      objectId: f.id,
    });
  };
  const opening = (x, y, length, horizontal = true, door = 190) => {
    const a = (length - door) / 2;
    doors.push({
      x: horizontal ? x + a + door / 2 : x + 9,
      y: horizontal ? y + 9 : y + a + door / 2,
      width: door,
      horizontal,
    });
    if (horizontal) {
      wall(x, y, a, 18);
      wall(x + a + door, y, a, 18);
    } else {
      wall(x, y, 18, a);
      wall(x, y + a + door, 18, a);
    }
  };
  // Closed windows have real visual openings but remain solid to actors and shots.
  wall(60, 60, 2040, 18, [
    { from: 190, to: 410, bottom: 85, top: 177 },
    { from: 860, to: 1080, bottom: 85, top: 177 },
    { from: 1540, to: 1780, bottom: 85, top: 177 },
  ]);
  wall(60, 1362, 2040, 18, [
    { from: 190, to: 410, bottom: 85, top: 177 },
    { from: 860, to: 1080, bottom: 85, top: 177 },
    { from: 1540, to: 1780, bottom: 85, top: 177 },
  ]);
  wall(60, 60, 18, 1320, [
    { from: 220, to: 460, bottom: 85, top: 177 },
    { from: 900, to: 1140, bottom: 85, top: 177 },
  ]);
  wall(2082, 60, 18, 1320, [
    { from: 220, to: 460, bottom: 85, top: 177 },
    { from: 900, to: 1140, bottom: 85, top: 177 },
  ]);
  const townhouse = kind === "townhouse";
  if (townhouse) {
    for (const x of [720, 1400]) {
      opening(x, 78, 572, false, 170);
      opening(x, 858, 504, false, 170);
    }
    for (const [x, len] of [
      [78, 642],
      [738, 662],
      [1418, 664],
    ]) {
      opening(x, 650, len, true, 190);
      opening(x, 840, len, true, 190);
    }
    room("LIVING ROOM", 78, 78, 642, 572, "sage");
    room("KITCHEN", 738, 78, 662, 572, "cream");
    room("STUDY", 1418, 78, 664, 572, "blue");
    room("GALLERY", 78, 858, 642, 504, "brick");
    room("BEDROOM", 738, 858, 662, 504, "warm");
    room("SUNROOM", 1418, 858, 664, 504, "sage");
    item("sofa", 390, 180, 280, 84, 74);
    item("coffeeTable", 395, 390, 170, 95, 42);
    item("bookcase", 122, 335, 65, 230, 168);
    item("armchair", 610, 450, 78, 86, 72);
    item("console", 615, 165, 90, 65, 82);
    item("counter", 1030, 118, 465, 70, 64);
    item("fridge", 1328, 155, 80, 90, 153);
    item("island", 1070, 425, 245, 95, 63);
    item("stool", 865, 430, 46, 46, 46);
    item("stool", 1270, 430, 46, 46, 46);
    item("desk", 1730, 410, 230, 95, 62);
    item("bookcase", 2010, 320, 70, 290, 174);
    item("chair", 1740, 530, 58, 58, 48);
    item("console", 1600, 135, 210, 64, 86);
    item("bench", 370, 1120, 245, 70, 45);
    item("planter", 160, 1240, 65, 65, 96);
    item("planter", 625, 1240, 65, 65, 96);
    item("console", 390, 1300, 230, 65, 78);
    item("bed", 1060, 1140, 235, 290, 55);
    item("wardrobe", 1255, 955, 120, 80, 174);
    item("sideTable", 875, 1170, 60, 70, 55);
    item("sideTable", 1245, 1170, 60, 70, 55);
    item("roundTable", 1730, 1120, 175, 175, 58);
    item("chair", 1565, 1110, 58, 58, 48);
    item("chair", 1895, 1110, 58, 58, 48);
    item("planter", 2000, 1260, 75, 75, 110);
    item("sofa", 1725, 1300, 250, 80, 72, Math.PI);
    decor.push(
      { type: "rug", x: 395, y: 390, w: 360, h: 290 },
      { type: "rug", x: 1060, y: 1140, w: 360, h: 375 },
      { type: "painting", x: 620, y: 81, w: 145, h: 100 },
      { type: "painting", x: 620, y: 1358, w: 145, h: 100 },
      { type: "painting", x: 2000, y: 81, w: 145, h: 100 },
    );
  } else {
    opening(1080, 78, 572, false, 190);
    for (const [x, len] of [
      [78, 1002],
      [1098, 984],
    ])
      opening(x, 650, len, true, 210);
    for (const x of [720, 1400]) opening(x, 858, 504, false, 170);
    for (const [x, len] of [
      [78, 642],
      [738, 662],
      [1418, 664],
    ])
      opening(x, 840, len, true, 190);
    room("SHOWROOM", 78, 78, 1002, 572, "brick");
    room("PRINT ROOM", 1098, 78, 984, 572, "cream");
    room("STOCKROOM", 78, 858, 642, 504, "warm");
    room("RESTORATION", 738, 858, 662, 504, "brick");
    room("OFFICE", 1418, 858, 664, 504, "blue");
    item("shelf", 315, 140, 380, 80, 164);
    item("shelf", 840, 140, 350, 80, 164);
    item("workbench", 405, 420, 390, 110, 66);
    item("display", 875, 420, 170, 140, 125);
    item("stool", 400, 545, 48, 48, 48);
    item("press", 1530, 390, 230, 190, 148);
    item("workbench", 1920, 185, 180, 105, 64);
    item("counter", 1240, 160, 140, 80, 76);
    item("shelf", 1940, 485, 170, 65, 155);
    item("shelf", 180, 1060, 110, 260, 164);
    item("shelf", 600, 1060, 110, 260, 164);
    item("crateStack", 395, 1260, 140, 85, 112);
    item("workbench", 800, 1045, 100, 330, 64);
    item("workbench", 1040, 1245, 410, 100, 64);
    item("stool", 1030, 1100, 55, 55, 48);
    item("desk", 1720, 1100, 255, 105, 62);
    item("chair", 1710, 1230, 58, 58, 48);
    item("bookcase", 2010, 1110, 70, 300, 177);
    item("cabinet", 1600, 905, 190, 75, 150);
    item("planter", 1980, 1280, 65, 65, 94);
    decor.push(
      { type: "rug", x: 1730, y: 1130, w: 390, h: 320 },
      { type: "painting", x: 600, y: 81, w: 230, h: 110 },
      { type: "painting", x: 1730, y: 1358, w: 230, h: 110 },
    );
  }
  room("MAIN HALL", 78, 668, 2004, 172, "hall");
  // Ground props are grouped at furnishings, never scattered in doorways.
  for (const f of furniture)
    if (
      ["bookcase", "sideTable", "console", "cabinet"].includes(f.type) &&
      rng() < 0.55
    )
      decor.push({ type: "smallPlant", x: f.x, y: f.y, height: f.height });
  const spots = [];
  for (let y = 120; y < height - 90; y += 60)
    for (let x = 120; x < width - 90; x += 60)
      if (!solid(x, y, walls, 49, { width, height })) spots.push({ x, y });
  const hideSpots = spots.filter(
    (p) =>
      furniture.some((f) => Math.hypot(f.x - p.x, f.y - p.y) < 220) ||
      walls.some(
        (w) =>
          Math.hypot(
            p.x - Math.max(w.x, Math.min(p.x, w.x + w.w)),
            p.y - Math.max(w.y, Math.min(p.y, w.y + w.h)),
          ) < 150,
      ),
  );
  const target = { x: 1080, y: 750 },
    hunterSpawn = spots.reduce(
      (a, b) =>
        Math.hypot(b.x - target.x, b.y - target.y) <
        Math.hypot(a.x - target.x, a.y - target.y)
          ? b
          : a,
      spots[0],
    );
  return {
    seed,
    width,
    height,
    walls,
    props,
    furniture,
    doors,
    decor,
    zones,
    spots,
    hideSpots,
    hunterSpawn,
    visionWalls: [],
    ceiling: 204,
    environment: kind,
    name: townhouse ? "The Townhouse" : "Restoration Workshop",
  };
}
