(function (root) {
  "use strict";
  const D = root.DungeonData || (typeof require === "function" ? require("./dungeon-data.js") : null);
  const eventTypes = ["ambush", "supply_cart", "crumbling_floor", "timed_bridge", "trader", "rune_door", "fountain"];
  const eventNames = { ambush: "Hidden patrol", supply_cart: "Abandoned supply cart", crumbling_floor: "Crumbling floor", timed_bridge: "Broken bridge", trader: "Lantern trader", rune_door: "Sealed rune cache", fountain: "Old fountain" };
  const symbols = ["Sun", "Moon", "Star"];
  function generatePlan(seed, depth) {
    seed = seed >>> 0;
    depth = Math.max(1, Math.min(1000000, Math.floor(depth || 1)));
    let state = (seed ^ Math.imul(depth, 0x9e3779b1)) >>> 0;
    const random = () => { let t = (state = (state + 0x6d2b79f5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const pick = a => a[Math.floor(random() * a.length)];
    const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const w = 26, h = 64, floorIndex = Math.floor((depth - 1) / 2) % D.floors.length;
    const floor = D.floors[floorIndex], tiles = Array.from({ length: h }, () => Array(w).fill(1));
    const carve = (left, top, right, bottom) => {
      for (let y = Math.max(1, Math.floor(top)); y <= Math.min(h - 2, Math.floor(bottom)); y++)
        for (let x = Math.max(1, Math.floor(left)); x <= Math.min(w - 2, Math.floor(right)); x++) tiles[y][x] = 0;
    };
    const points = [{ x: 13, y: 59 }, ...[52, 43, 34, 25, 16].map((y, i) => ({ x: (i % 2 ? 16 : 8) + Math.floor(random() * 3), y })), { x: 13, y: 7 }];
    carve(10, 56, 16, 62);
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i], turn = Math.floor((a.y + b.y) / 2);
      carve(a.x - 2, turn, a.x + 2, a.y);
      carve(Math.min(a.x, b.x) - 2, turn - 2, Math.max(a.x, b.x) + 2, turn + 2);
      carve(b.x - 2, b.y, b.x + 2, turn);
      if (i < points.length - 1) carve(b.x - 4, b.y - 2, b.x + 4, b.y + 3);
    }
    // The checkpoint chamber has a clear outer route around two small pillars.
    carve(3, 2, 22, 12);
    for (const x of [7, 18]) { tiles[7][x] = 1; tiles[8][x] = 1; }
    const batches = points.slice(1, -1).map((p, i) => {
      const count = Math.min(7, 3 + Math.floor((depth - 1) / 3) + (i > 2 ? 1 : 0));
      const kinds = Array.from({ length: count }, (_, n) => {
        const elite = floor.elites && random() < Math.min(.45, .08 + depth * .025 + i * .025);
        return elite ? pick(floor.elites) : pick(floor.enemies);
      });
      return { id: "batch-" + i, x: p.x + .5, y: p.y + .5, triggerY: p.y + 4.8, gateY: p.y - 3.5, kinds, state: "pending" };
    });
    const pool = shuffle(eventTypes), eventSlots = shuffle([0, 1, 2, 3]).slice(0, 3).sort((a, b) => a - b);
    const events = eventSlots.map((slot, i) => {
      const p = points[slot + 1], side = p.x < 13 ? "right" : "left", x = side === "left" ? 3.5 : 22.5, y = p.y + .5;
      const kind = pool[i], roomX = side === "left" ? 2 : 19;
      carve(roomX, p.y - 2, roomX + 4, p.y + 3);
      carve(Math.min(p.x, x), p.y, Math.max(p.x, x), p.y + 1);
      const order = shuffle([0, 1, 2]);
      return { id: "hall-event-" + i, kind, title: eventNames[kind], x, y, side, state: "ready", order, progress: 0, roll: random(), ttl: 0 };
    });
    const decoration = [];
    for (let i = 0; i < 5; i++) {
      const p = points[i + 1];
      decoration.push({ x: p.x - 3.5, y: p.y + 2.5, sprite: pick(["bones", "pot", "rubble"]) });
      // Leave at least five tiles of fighting and escape space beside cover.
      tiles[p.y + 2][p.x + 3] = 1;
    }
    const raidIds = Object.keys(D.raids), checkpoint = depth % 4 === 0;
    const raidId = checkpoint ? raidIds[(Math.floor(depth / 4) - 1 + (seed % raidIds.length)) % raidIds.length] : null;
    return { seed, depth, w, h, tiles, floorIndex, theme: floor.theme, checkpoint, raidId,
      name: ["Ember Passage", "Root Passage", "Glass Passage"][floorIndex] + " · Depth " + depth,
      start: { x: 13.5, y: 59.5 }, finish: { x: 13.5, y: 5.5 }, batches, events, decoration };
  }
  const api = { generatePlan, eventTypes, eventNames, symbols, version: 1 };
  root.DungeonHallway = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
