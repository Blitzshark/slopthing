import { BOXES } from "./training.js";
const b = (x, z, w, d, h = 3, style = "wall") => ({ x, z, w, d, h, style });
const boundary = [
  b(0, -36, 72, 1, 7),
  b(0, 36, 72, 1, 7),
  b(-36, 0, 1, 72, 7),
  b(36, 0, 1, 72, 7),
];
export const MAPS = {
  training: {
    name: "TRAINING RANGE",
    description: "Practice lanes and live-fire enclosure",
    color: 0x414b53,
    ground: 0x6e7a83,
    boxes: BOXES,
    spawns: [
      [-24, 8],
      [24, 8],
    ],
    sites: [
      [-12, -10],
      [24, -16],
    ],
  },
  depot: {
    name: "FREIGHT TERMINAL",
    description: "Container lanes, loading yards and a central warehouse",
    color: 0x566e79,
    ground: 0x737c80,
    spawns: [
      [-29, 27],
      [29, -27],
    ],
    sites: [
      [-21, -19],
      [20, 20],
    ],
    boxes: [
      ...boundary,
      b(0, 0, 12, 9, 5, "building"),
      b(-12, -16, 4, 12, 3, "container"),
      b(10, 17, 4, 12, 3, "container"),
      b(-22, 3, 12, 4, 3, "container"),
      b(22, -3, 12, 4, 3, "container"),
      b(0, -24, 14, 4, 3, "container"),
      b(0, 24, 14, 4, 3, "container"),
      b(-23, -21, 5, 4, 1.2, "crate"),
      b(23, 21, 5, 4, 1.2, "crate"),
      b(-13, 20, 3, 3, 1.3, "crate"),
      b(13, -20, 3, 3, 1.3, "crate"),
      b(-8, 5, 3, 3, 1.1, "crate"),
      b(8, -5, 3, 3, 1.1, "crate"),
    ],
  },
  courtyard: {
    name: "OLD QUARTER",
    description: "Two courtyards linked by winding alleys and arcades",
    color: 0xa28d70,
    ground: 0x8a8171,
    spawns: [
      [-29, 26],
      [29, -26],
    ],
    sites: [
      [-22, -19],
      [21, 19],
    ],
    boxes: [
      ...boundary,
      b(-6, -10, 9, 12, 7, "building"),
      b(7, 10, 9, 12, 7, "building"),
      b(-23, 6, 10, 12, 6, "building"),
      b(23, -6, 10, 12, 6, "building"),
      b(8, -25, 13, 7, 6, "building"),
      b(-8, 25, 13, 7, 6, "building"),
      b(-20, -22, 4, 4, 1.2, "planter"),
      b(20, 22, 4, 4, 1.2, "planter"),
      b(0, 0, 2, 5, 1.2, "planter"),
      b(-15, -7, 3, 3, 1.1, "crate"),
      b(15, 7, 3, 3, 1.1, "crate"),
      b(-29, -8, 2, 8, 2),
      b(29, 8, 2, 8, 2),
    ],
  },
  foundry: {
    name: "IRONWORKS",
    description: "Industrial halls, turbine cover and split service corridors",
    color: 0x66665e,
    ground: 0x5b6265,
    spawns: [
      [-29, 27],
      [29, -27],
    ],
    sites: [
      [-24, -20],
      [24, 20],
    ],
    boxes: [
      ...boundary,
      b(-13, 0, 2, 31, 5),
      b(13, 0, 2, 31, 5),
      b(0, 0, 7, 7, 3, "turbine"),
      b(-23, 11, 9, 3, 2, "machine"),
      b(23, -11, 9, 3, 2, "machine"),
      b(0, -23, 15, 3, 4, "machine"),
      b(0, 23, 15, 3, 4, "machine"),
      b(-24, -24, 4, 5, 1.3, "crate"),
      b(24, 24, 4, 5, 1.3, "crate"),
      b(-5, 12, 3, 5, 1.2, "crate"),
      b(5, -12, 3, 5, 1.2, "crate"),
    ],
  },
};
export const mapInfo = (id) => MAPS[id] || MAPS.training;
