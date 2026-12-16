(function (root) {
  "use strict";
  const D =
      typeof module !== "undefined" && module.exports
        ? require("./island-data.js")
        : root.IslandData,
    F =
      typeof module !== "undefined" && module.exports
        ? require("./data.js")
        : root.TideData,
    W =
      typeof module !== "undefined" && module.exports
        ? require("./island-world.js")
        : root.IslandWorld;
  const clamp = W.clamp,
    STEP = 1 / 60,
    has = (o, k) => Object.hasOwn(o, k),
    dist = (a, b) => Math.hypot(a.x - b.x, (a.y || 0) - (b.y || 0), a.z - b.z);
  function fresh(seed = Date.now()) {
    return {
      version: 2,
      seed: seed >>> 0,
      time: 40,
      rolls: 0,
      coins: 80,
      rep: 0,
      player: {
        x: 52,
        y: W.ground(52, 52),
        z: 52,
        yaw: 0.78,
        pitch: -0.06,
        health: 100,
        food: 100,
        water: 100,
        air: 55,
        stamina: 100,
        vy: 0,
      },
      inventory: {
        wood: 4,
        stone: 2,
        fiber: 3,
        metal: 0,
        scrap: 0,
        crystal: 0,
        artifact: 0,
        coconut: 2,
        berries: 0,
        water: 2,
        fish: 0,
        cooked: 0,
        vegetable: 0,
        seeds: 2,
        boards: 0,
        spears: 6,
        ammo: 0,
      },
      upgrades: { tank: 0, fins: 0, axe: 0, rod: 0, line: 0 },
      equipment: ["axe", "pick", "rod"],
      slot: 0,
      mags: { speargun: 0, repeater: 0, rifle: 0 },
      removed: {},
      resourceHits: {},
      looted: [],
      buildings: [],
      catches: [],
      collection: {},
      claimed: [],
      visited: ["haven"],
      stats: {
        gathered: 0,
        earned: 0,
        fished: 0,
        dived: 0,
        harvests: 0,
        rescues: 0,
      },
      event: null,
      eventHistory: [],
      nextEventAt: 105,
      home: null,
      boat: { x: 86, z: 43, angle: Math.PI / 2 },
      firstPerson: true,
    };
  }
  function sanitize(raw) {
    const p = fresh();
    if (!raw || raw.version !== 2) return p;
    for (const k of ["seed", "time", "rolls", "coins", "rep", "nextEventAt"])
      if (Number.isFinite(raw[k])) p[k] = clamp(raw[k], 0, 1e9);
    p.seed >>>= 0;
    for (const k of Object.keys(p.player))
      if (Number.isFinite(raw.player?.[k])) p.player[k] = raw.player[k];
    for (const k of ["health", "food", "water", "stamina"])
      p.player[k] = clamp(p.player[k], 0, 100);
    for (const u of Object.keys(p.upgrades))
      if (Number.isInteger(raw.upgrades?.[u]))
        p.upgrades[u] = clamp(
          raw.upgrades[u],
          0,
          ["rod", "line"].includes(u) ? 5 : 2,
        );
    p.player.air = clamp(p.player.air, 0, 55 + p.upgrades.tank * 55);
    p.player.x = clamp(p.player.x, -210, 210);
    p.player.z = clamp(p.player.z, -210, 210);
    p.player.y = clamp(p.player.y, -14, 50);
    p.player.pitch = clamp(p.player.pitch, -1.35, 1.35);
    for (const k of Object.keys(p.inventory))
      if (Number.isFinite(raw.inventory?.[k]))
        p.inventory[k] = clamp(Math.floor(raw.inventory[k]), 0, 1e6);
    p.equipment = [
      ...new Set([
        "axe",
        "pick",
        "rod",
        ...(Array.isArray(raw.equipment) ? raw.equipment : []).filter((id) =>
          D.tools.some((t) => t.id === id),
        ),
      ]),
    ];
    p.slot = Number.isInteger(raw.slot)
      ? clamp(raw.slot, 0, D.tools.length - 1)
      : 0;
    if (!p.equipment.includes(D.tools[p.slot].id)) p.slot = 0;
    for (const t of D.tools.filter((t) => t.mag))
      if (Number.isInteger(raw.mags?.[t.id]))
        p.mags[t.id] = clamp(raw.mags[t.id], 0, t.mag);
    for (const k of ["removed", "resourceHits"])
      if (raw[k] && typeof raw[k] === "object")
        for (const [id, v] of Object.entries(raw[k]).slice(0, 500))
          if (
            typeof id === "string" &&
            id.length < 32 &&
            Number.isFinite(v) &&
            v >= 0
          )
            p[k][id] = v;
    p.looted = Array.isArray(raw.looted)
      ? [
          ...new Set(
            raw.looted.filter((id) => typeof id === "string" && id.length < 32),
          ),
        ].slice(0, 100)
      : [];
    p.buildings = Array.isArray(raw.buildings)
      ? raw.buildings
          .filter(
            (b) =>
              b &&
              D.builds.some((d) => d.id === b.kind) &&
              ["x", "y", "z", "angle", "readyAt"].every((k) =>
                Number.isFinite(b[k]),
              ) &&
              Math.abs(b.x) <= 210 &&
              Math.abs(b.z) <= 210 &&
              b.y > -2 &&
              b.y < 20,
          )
          .slice(0, 40)
          .map((b, i) => ({
            ...b,
            id: "b" + i,
            radius: D.builds.find((d) => d.id === b.kind).radius,
          }))
      : [];
    if (raw.collection && typeof raw.collection === "object")
      for (const [id, q] of Object.entries(raw.collection))
        if (
          has(F.fishById, id) &&
          q &&
          Number.isFinite(q.count) &&
          Number.isFinite(q.best)
        )
          p.collection[id] = {
            count: clamp(Math.floor(q.count), 1, 1e7),
            best: clamp(q.best, 0.01, 200),
            perfect: q.perfect === true,
          };
    p.catches = Array.isArray(raw.catches)
      ? raw.catches
          .filter(
            (c) =>
              c &&
              has(F.fishById, c.fish) &&
              Number.isFinite(c.value) &&
              c.value > 0 &&
              c.value < 1e6 &&
              Number.isFinite(c.weight) &&
              c.weight > 0 &&
              c.weight < 200,
          )
          .slice(0, 30)
      : [];
    p.claimed = Array.isArray(raw.claimed)
      ? [
          ...new Set(
            raw.claimed.filter((id) => D.quests.some((q) => q.id === id)),
          ),
        ]
      : [];
    p.visited = Array.isArray(raw.visited)
      ? [
          ...new Set([
            "haven",
            ...raw.visited.filter((id) => ["haven", "reef"].includes(id)),
          ]),
        ]
      : ["haven"];
    for (const k of Object.keys(p.stats))
      if (Number.isFinite(raw.stats?.[k]))
        p.stats[k] = clamp(Math.floor(raw.stats[k]), 0, 1e9);
    if (
      raw.event &&
      D.events.some((e) => e.id === raw.event.id) &&
      Number.isFinite(raw.event.until)
    )
      p.event = {
        id: raw.event.id,
        until: raw.event.until,
        claimed: raw.event.claimed === true,
      };
    p.eventHistory = Array.isArray(raw.eventHistory)
      ? raw.eventHistory
          .filter((id) => D.events.some((e) => e.id === id))
          .slice(-3)
      : [];
    if (
      raw.home &&
      Number.isFinite(raw.home.x) &&
      Number.isFinite(raw.home.z) &&
      W.ground(raw.home.x, raw.home.z) > 0.2
    )
      p.home = { x: raw.home.x, z: raw.home.z };
    if (
      raw.boat &&
      ["x", "z", "angle"].every((k) => Number.isFinite(raw.boat[k])) &&
      Math.abs(raw.boat.x) < 210 &&
      Math.abs(raw.boat.z) < 210
    )
      p.boat = { ...raw.boat };
    p.firstPerson = raw.firstPerson !== false;
    return p;
  }
  function migrate(old) {
    const p = fresh(old?.seed);
    if (!old || old.version !== 1) return p;
    if (Number.isFinite(old.coins)) p.coins = clamp(old.coins, 0, 1e8);
    p.collection = old.collection || {};
    p.catches = old.cargo || [];
    p.upgrades.rod = old.upgrades?.rod || 0;
    p.upgrades.line = old.upgrades?.line || 0;
    return sanitize(p);
  }
  class Game {
    constructor(profile = fresh()) {
      this.p = sanitize(profile);
      this.world = W.makeWorld(this.p.seed);
      this.events = [];
      this.projectiles = [];
      this.cooldown = 0;
      this.reloadState = null;
      this.swing = null;
      this.fishing = null;
      this.driving = false;
      this.hurtAt = 0;
      this.acc = 0;
      this.serial = 0;
      this.eventTarget = null;
      this.player = this.p.player;
      this.player.vy = 0;
      this.grounded = false;
      if (
        W.obstacle(
          this.world,
          this.player.x,
          this.player.z,
          0.2,
          this.p.removed,
          this.p.time,
          this.p.buildings,
        )
      ) {
        this.player.x = 52;
        this.player.z = 52;
        this.player.y = W.ground(52, 52);
      }
      this.npcs = this.world.npcs.map((q) => ({ ...q, path: [] }));
      this.animals = this.world.wildlife.map((q) => ({ ...q }));
    }
    get tool() {
      return D.tools[this.p.slot];
    }
    get underwater() {
      return this.player.y + 1.55 < W.water;
    }
    get swimming() {
      return (
        this.player.y < -0.3 && W.ground(this.player.x, this.player.z) < -0.3
      );
    }
    get maxAir() {
      return 55 + this.p.upgrades.tank * 55;
    }
    get hour() {
      return (6 + this.p.time / 20) % 24;
    }
    get night() {
      return this.hour >= 19 || this.hour < 6;
    }
    get day() {
      return Math.floor(this.p.time / 480) + 1;
    }
    get event() {
      return this.p.event && this.p.event.until > this.p.time
        ? D.events.find((e) => e.id === this.p.event.id)
        : null;
    }
    get prosperity() {
      return this.p.rep >= 70 && this.p.stats.earned >= 1200;
    }
    random() {
      return W.rng(this.p.seed ^ Math.imul(++this.p.rolls, 73519))();
    }
    emit(type, data = {}) {
      this.events.push({ type, ...data });
      if (this.events.length > 80) this.events.shift();
    }
    note(text) {
      this.emit("notice", { text });
    }
    direction() {
      const y = this.player.yaw,
        p = this.player.pitch;
      return {
        x: -Math.sin(y) * Math.cos(p),
        y: Math.sin(p),
        z: -Math.cos(y) * Math.cos(p),
      };
    }
    eye() {
      return {
        x: this.player.x,
        y: this.player.y + (this.crouched ? 1.05 : 1.55),
        z: this.player.z,
      };
    }
    affordable(cost) {
      return Object.entries(cost).every(
        ([id, n]) => (this.p.inventory[id] || 0) >= n,
      );
    }
    spend(cost) {
      if (!this.affordable(cost)) return false;
      for (const [id, n] of Object.entries(cost)) this.p.inventory[id] -= n;
      return true;
    }
    add(items) {
      for (const [id, n] of Object.entries(items))
        if (has(this.p.inventory, id))
          this.p.inventory[id] = clamp(this.p.inventory[id] + n, 0, 1e6);
    }
    select(slot) {
      if (!Number.isInteger(slot) || !D.tools[slot]) return false;
      if (!this.p.equipment.includes(D.tools[slot].id)) {
        this.note(
          "Craft " + D.tools[slot].name.toLowerCase() + " at a workbench.",
        );
        return false;
      }
      if (this.fishing) this.cancelFishing();
      this.p.slot = slot;
      this.reloadState = null;
      this.emit("equip");
      return true;
    }
    nearTown() {
      return W.towns.find(
        (t) => Math.hypot(t.x - this.player.x, t.z - this.player.z) < 30,
      );
    }
    interactTarget() {
      const p = this.player,
        dir = this.direction(),
        objects = [];
      for (const q of this.npcs)
        objects.push({ ...q, type: "npc", centerY: q.y + 1 });
      for (const b of this.world.buildings)
        if (b.model === "well" || b.model === "market" || b.model === "forge")
          objects.push({
            ...b,
            type: b.model === "well" ? "well" : "shop",
            name:
              b.model === "well"
                ? "Fresh water"
                : b.model === "forge"
                  ? "Town workshop"
                  : "Fish market",
            centerY: b.y + 1,
          });
      for (const b of this.p.buildings)
        objects.push({
          ...b,
          type: "built",
          name: D.builds.find((d) => d.id === b.kind).name,
          centerY: b.y + 0.8,
        });
      for (const q of this.world.loot)
        if (!this.p.looted.includes(q.id))
          objects.push({
            ...q,
            type: "loot",
            name: q.type === "relic" ? "Sunken relic" : "Salvage chest",
            centerY: q.y + 0.3,
          });
      for (const q of this.world.resources)
        if (
          ["fiber", "fruit"].includes(q.kind) &&
          !(this.p.removed[q.id] > this.p.time)
        )
          objects.push({
            ...q,
            type: "gather",
            name: q.kind === "fruit" ? "Coconuts" : "Plant fiber",
            centerY: q.y + 0.7,
          });
      objects.push({
        ...this.p.boat,
        y: 0.2,
        type: "boat",
        name: this.driving ? "Leave boat" : "Board boat",
        centerY: 1,
      });
      if (this.event?.id === "drift" && !this.p.event.claimed)
        objects.push({
          x: 58,
          z: 50,
          y: W.ground(58, 50),
          type: "event",
          name: "Supply crate",
          centerY: 1,
        });
      if (this.event?.id === "rescue" && !this.p.event.claimed)
        objects.push({
          x: 92,
          z: 32,
          y: 0.5,
          type: "event",
          name: "Stranded diver",
          centerY: 1.4,
        });
      const eye = this.eye();
      return (
        objects
          .map((q) => {
            const dx = q.x - p.x,
              dz = q.z - p.z,
              len = Math.hypot(dx, dz) || 0.01;
            return {
              q,
              d: Math.hypot(dx, q.centerY - eye.y, dz),
              dot: (dx * dir.x + dz * dir.z) / len,
            };
          })
          .filter(
            (t) =>
              t.d < 4.2 &&
              t.dot > 0.2 &&
              !W.lineBlocked(
                this.world,
                eye,
                { x: t.q.x, y: t.q.centerY, z: t.q.z },
                this.p.buildings.filter((b) => b.id !== t.q.id),
                this.p.removed,
                this.p.time,
                t.q.id,
              ),
          )
          .sort((a, b) => a.d - a.dot - (b.d - b.dot))[0]?.q || null
      );
    }
    interact() {
      if (this.fishing) {
        this.cancelFishing();
        return null;
      }
      if (this.driving) {
        this.driving = false;
        const b = this.p.boat,
          a = b.angle;
        this.player.x = b.x + Math.cos(a) * 2;
        this.player.z = b.z + Math.sin(a) * 2;
        this.player.y = Math.max(W.ground(this.player.x, this.player.z), -0.7);
        this.emit("leaveboat");
        return null;
      }
      const q = this.interactTarget();
      if (!q) {
        this.note("Look at a person, resource or object nearby to interact.");
        return null;
      }
      if (q.type === "npc") {
        this.emit("talk", { id: q.id });
        return { kind: "npc", npc: q };
      }
      if (q.type === "shop")
        return {
          kind: "npc",
          npc: {
            name: q.name,
            role: q.model === "forge" ? "builder" : "trader",
            id: q.id,
          },
        };
      if (q.type === "well") {
        this.player.water = 100;
        this.add({ water: 2 });
        this.note("Fresh water. Your canteen is full.");
        return null;
      }
      if (q.type === "boat") {
        this.driving = true;
        this.cancelFishing();
        this.emit("board");
        return null;
      }
      if (q.type === "gather") {
        this.p.removed[q.id] = this.p.time + 110;
        const items =
          q.kind === "fruit" ? { coconut: 2, seeds: 1 } : { fiber: 3 };
        this.add(items);
        this.p.stats.gathered += 3;
        this.emit("gather", { ...q, items });
        this.checkQuests();
        return null;
      }
      if (q.type === "loot") {
        this.p.looted.push(q.id);
        const items =
          q.type === "relic"
            ? { artifact: 1, crystal: 1, scrap: 2 }
            : { scrap: 3, metal: 2, spears: 3 };
        this.add(items);
        this.p.stats.dived++;
        this.emit("loot", { ...q, items });
        this.checkQuests();
        return null;
      }
      if (q.type === "event") {
        this.p.event.claimed = true;
        if (this.event.id === "rescue") {
          this.p.coins += 180;
          this.p.rep += 12;
          this.p.stats.rescues++;
          this.note("Diver rescued. +180 coins and 12 reputation.");
        } else {
          this.add({ wood: 8, scrap: 5, water: 2, seeds: 2 });
          this.note("Supplies recovered: timber, salvage, water and seeds.");
        }
        return null;
      }
      if (q.type === "built") {
        if (q.kind === "shelter") {
          this.p.home = { x: q.x, z: q.z + 3 };
          this.p.time += 110;
          this.player.health = Math.min(100, this.player.health + 60);
          this.player.food = Math.max(0, this.player.food - 8);
          this.player.water = Math.max(0, this.player.water - 12);
          this.note("Rested. Your shelter is now your home point.");
          return null;
        }
        if (q.kind === "garden") {
          if (this.p.time < q.readyAt) {
            this.note(
              "The garden is growing. Ready in " +
                Math.ceil(q.readyAt - this.p.time) +
                "s.",
            );
            return null;
          }
          this.add({ vegetable: 4, seeds: 1 });
          this.p.buildings.find((b) => b.id === q.id).readyAt =
            this.p.time + 120;
          this.p.stats.harvests++;
          this.checkQuests();
          this.note("Harvested four vegetables and a seed packet.");
          return null;
        }
        if (q.kind === "catcher") {
          if (this.p.time < q.readyAt) {
            this.note("The collector is filling.");
            return null;
          }
          this.add({ water: 3 });
          this.p.buildings.find((b) => b.id === q.id).readyAt =
            this.p.time + 80;
          this.note("Collected three bottles of fresh water.");
          return null;
        }
        if (q.kind === "dock") {
          this.p.boat.x = q.x + 3;
          this.p.boat.z = q.z;
          this.note("Your boat is moored beside the dock.");
          return null;
        }
        return { kind: q.kind === "fire" ? "cook" : "craft" };
      }
    }
    primary(pressed = true) {
      if (this.fishing) {
        if (pressed && this.fishing.phase === "bite") {
          this.fishing.phase = "reel";
          this.fishing.t = 0;
          this.emit("hook");
        }
        return;
      }
      const t = this.tool;
      if (t.id === "rod") {
        if (pressed) this.cast();
        return;
      }
      if (this.p.time < this.cooldown || this.reloadState) return;
      if (["axe", "pick"].includes(t.id)) {
        this.cooldown = this.p.time + 0.62;
        this.swing = {
          at: this.p.time + 0.22,
          until: this.p.time + 0.58,
          done: false,
          tool: t.id,
        };
        this.emit("swing", { tool: t.id });
        return;
      }
      if (!t.mag) return;
      if (this.underwater && !t.underwater) {
        this.cooldown = this.p.time + 1.5;
        this.note("Keep the rifle dry. Use a speargun under water.");
        return;
      }
      if (!this.p.mags[t.id]) {
        this.reload();
        return;
      }
      this.p.mags[t.id]--;
      this.cooldown = this.p.time + t.rate;
      const e = this.eye(),
        d = this.direction();
      this.projectiles.push({
        id: ++this.serial,
        type: t.id,
        x: e.x + d.x * 0.3,
        y: e.y + d.y * 0.3,
        z: e.z + d.z * 0.3,
        px: e.x,
        py: e.y,
        pz: e.z,
        vx: d.x * t.speed,
        vy: d.y * t.speed,
        vz: d.z * t.speed,
        life: t.life,
        damage: t.damage,
      });
      this.emit("shot", { tool: t.id, x: e.x, y: e.y, z: e.z });
    }
    hitResource() {
      const eye = this.eye(),
        d = this.direction();
      const candidates = this.world.resources
        .filter(
          (q) =>
            !(this.p.removed[q.id] > this.p.time) &&
            ["tree", "rock", "ore", "crystal"].includes(q.kind) &&
            (!q.event || this.event?.id === q.event),
        )
        .map((q) => {
          const dx = q.x - this.player.x,
            dz = q.z - this.player.z,
            dist = Math.hypot(dx, dz);
          return { q, dist, dot: (dx * d.x + dz * d.z) / Math.max(0.01, dist) };
        })
        .filter((v) => v.dist < 3.5 && v.dot > 0.65)
        .sort((a, b) => a.dist - b.dist);
      const q = candidates[0]?.q;
      if (!q) return;
      if (
        (q.kind === "tree" && this.swing.tool !== "axe") ||
        (q.kind !== "tree" && this.swing.tool !== "pick")
      ) {
        this.note(
          q.kind === "tree"
            ? "Use your axe for wood."
            : "Use your pickaxe for stone and ore.",
        );
        return;
      }
      if (
        W.lineBlocked(
          this.world,
          eye,
          { x: q.x, y: q.y + 1, z: q.z },
          this.p.buildings,
          this.p.removed,
          this.p.time,
          q.id,
        )
      )
        return;
      const hits = (this.p.resourceHits[q.id] || 0) + 1;
      this.p.resourceHits[q.id] = hits;
      this.emit("impact", { x: q.x, y: q.y + 1, z: q.z, kind: q.kind });
      if (hits >= q.hp) {
        delete this.p.resourceHits[q.id];
        this.p.removed[q.id] = this.p.time + 240;
        const n = 1 + this.p.upgrades.axe,
          items =
            q.kind === "tree"
              ? { wood: 3 * n, coconut: 1 }
              : q.kind === "ore"
                ? { stone: 2 * n, metal: 2 * n }
                : q.kind === "crystal"
                  ? { crystal: 2, metal: 1 }
                  : { stone: 3 * n };
        this.add(items);
        this.p.stats.gathered += Object.values(items).reduce(
          (a, b) => a + b,
          0,
        );
        this.emit("gather", { ...q, items });
        this.checkQuests();
      }
    }
    reload() {
      const t = this.tool;
      if (!t.mag || this.reloadState || this.p.mags[t.id] >= t.mag)
        return false;
      if (!this.p.inventory[t.ammo]) {
        this.cooldown = this.p.time + 1.5;
        this.note(
          "Craft more " +
            D.items[t.ammo].name.toLowerCase() +
            " at a workbench.",
        );
        return false;
      }
      this.reloadState = { tool: t.id, until: this.p.time + t.reload };
      this.emit("reload", { tool: t.id });
      return true;
    }
    canBuild(kind, x, z) {
      const d = D.builds.find((b) => b.id === kind);
      if (!d) return { ok: false, reason: "Unknown building." };
      if (this.p.buildings.length >= 40)
        return {
          ok: false,
          reason: "Your island has room for forty structures.",
        };
      if (Math.hypot(x - this.player.x, z - this.player.z) > 7)
        return { ok: false, reason: "Move closer to the building site." };
      const y = W.terrain(x, z);
      if (d.water) {
        if (y > 1 || y < -2)
          return { ok: false, reason: "Place the mooring in shallow water." };
      } else if (y < 0.65)
        return { ok: false, reason: "Choose dry ground above the tide." };
      if (W.towns.some((t) => Math.hypot(t.x - x, t.z - z) < 22))
        return {
          ok: false,
          reason: "Keep the town streets clear. Build outside the village.",
        };
      if (
        W.obstacle(
          this.world,
          x,
          z,
          d.radius,
          this.p.removed,
          this.p.time,
          this.p.buildings,
        )
      )
        return { ok: false, reason: "The site is blocked." };
      const heights = [
        W.terrain(x + 1.5, z),
        W.terrain(x - 1.5, z),
        W.terrain(x, z + 1.5),
        W.terrain(x, z - 1.5),
      ];
      if (!d.water && Math.max(...heights) - Math.min(...heights) > 0.95)
        return { ok: false, reason: "Find a flatter building site." };
      if (!this.affordable(d.cost))
        return { ok: false, reason: "Gather the materials listed below." };
      return { ok: true, y: d.water ? 0.7 : y };
    }
    build(kind, x, z, angle = 0) {
      const valid = this.canBuild(kind, x, z),
        d = D.builds.find((b) => b.id === kind);
      if (!valid.ok) return valid;
      this.spend(d.cost);
      const b = {
        id: "b" + this.p.buildings.length,
        kind,
        x,
        z,
        y: valid.y,
        angle,
        radius: d.radius,
        readyAt:
          this.p.time + (kind === "garden" ? 120 : kind === "catcher" ? 80 : 0),
      };
      this.p.buildings.push(b);
      if (kind === "shelter") this.p.home = { x, z: z + 3 };
      if (kind === "dock") this.p.boat = { x: x + 3, z, angle: 0 };
      this.emit("build", { ...b });
      this.checkQuests();
      return { ok: true };
    }
    craft(id, station = "bench") {
      const r = D.recipes.find((q) => q.id === id);
      if (!r) return { ok: false, reason: "Unknown recipe." };
      if (r.fire && station !== "fire")
        return { ok: false, reason: "Cook this at a campfire." };
      if (
        (r.gear && this.p.equipment.includes(id)) ||
        (r.upgrade && this.p.upgrades[r.upgrade] >= r.max)
      )
        return { ok: false, reason: "Already completed." };
      if (!this.spend(r.cost))
        return { ok: false, reason: "Not enough crafting materials." };
      if (r.gear) {
        this.p.equipment.push(id);
        this.p.mags[id] = D.tools.find((t) => t.id === id).mag;
        this.add(id === "rifle" ? { ammo: 12 } : { spears: 12 });
        this.p.slot = D.tools.findIndex((t) => t.id === id);
      }
      if (r.upgrade) this.p.upgrades[r.upgrade]++;
      if (r.output) this.add(r.output);
      this.emit("craft", { id });
      return { ok: true };
    }
    prepareCatch(index) {
      if (!Number.isInteger(index) || !this.p.catches[index]) return false;
      this.p.catches.splice(index, 1);
      this.add({ fish: 1 });
      this.emit("eat");
      return true;
    }
    eat(id) {
      const d = D.items[id];
      if (!d || !this.p.inventory[id] || (!d.food && !d.water)) return false;
      this.p.inventory[id]--;
      if (d.food) this.player.food = clamp(this.player.food + d.food, 0, 100);
      if (d.water)
        this.player.water = clamp(this.player.water + d.water, 0, 100);
      this.emit("eat", { id });
      return true;
    }
    sell(id, amount = 1) {
      if (!this.nearTown())
        return { ok: false, reason: "Trade with someone in town." };
      if (id === "catches") {
        if (!this.p.catches.length)
          return { ok: false, reason: "No rod catches to sell." };
        const value =
          this.p.catches.reduce((a, b) => a + b.value, 0) *
          (this.event?.id === "market" ? 1.5 : 1);
        this.p.catches = [];
        this.p.coins += Math.round(value);
        this.p.stats.earned += Math.round(value);
        this.checkQuests();
        return { ok: true, value: Math.round(value) };
      }
      const d = D.items[id];
      amount = Math.floor(amount);
      if (!d || amount < 1 || this.p.inventory[id] < amount)
        return { ok: false, reason: "Not enough goods." };
      this.p.inventory[id] -= amount;
      const value = Math.round(
        d.price * amount * (this.event?.id === "market" ? 1.5 : 1),
      );
      this.p.coins += value;
      this.p.stats.earned += value;
      this.checkQuests();
      return { ok: true, value };
    }
    buy(id) {
      const prices = {
        water: 10,
        coconut: 12,
        seeds: 14,
        fish: 25,
        spears: 5,
        ammo: 7,
        scrap: 38,
        metal: 25,
      };
      if (!has(prices, id)) return { ok: false, reason: "Not stocked." };
      const cost = prices[id];
      if (this.p.coins < cost)
        return { ok: false, reason: "Not enough coins." };
      this.p.coins -= cost;
      this.add({ [id]: 1 });
      return { ok: true };
    }
    deliver(role) {
      const requests = {
          builder: { wood: 12, stone: 8 },
          grower: { vegetable: 5 },
          diver: { scrap: 5 },
          fisher: { fish: 4 },
          trader: { boards: 4 },
        },
        cost = requests[role] || requests.trader;
      if (!this.spend(cost))
        return {
          ok: false,
          reason:
            "Bring " +
            Object.entries(cost)
              .map(([k, v]) => v + " " + D.items[k].name.toLowerCase())
              .join(" and ") +
            ".",
        };
      const value =
        Object.entries(cost).reduce(
          (n, [k, v]) => n + D.items[k].price * v,
          0,
        ) * 2;
      this.p.coins += value;
      this.p.stats.earned += value;
      this.p.rep += 6;
      this.checkQuests();
      return { ok: true, value };
    }
    metric(q) {
      if (q === "supplies")
        return (
          Math.min(8, this.p.inventory.wood) +
          Math.min(5, this.p.inventory.stone)
        );
      if (["shelter", "bench"].includes(q))
        return this.p.buildings.filter((b) => b.kind === q).length;
      if (q === "visited") return this.p.visited.length;
      if (q === "prosper") return this.prosperity ? 1 : 0;
      return this.p.stats[q] || 0;
    }
    checkQuests() {
      for (const q of D.quests)
        if (
          !this.p.claimed.includes(q.id) &&
          this.metric(q.metric) >= q.target
        ) {
          this.p.claimed.push(q.id);
          this.p.coins += q.coins;
          this.p.rep += q.rep;
          this.emit("quest", { name: q.name, coins: q.coins, rep: q.rep });
        }
    }
    startEvent(id = null) {
      const choices = D.events.filter(
        (e) => !this.p.eventHistory.includes(e.id),
      );
      const e = id
        ? D.events.find((q) => q.id === id)
        : choices[Math.floor(this.random() * choices.length)];
      if (!e) return;
      this.p.event = {
        id: e.id,
        until: this.p.time + e.duration,
        claimed: false,
      };
      this.p.eventHistory.push(e.id);
      this.p.eventHistory = this.p.eventHistory.slice(-3);
      this.p.nextEventAt = this.p.time + e.duration + 90 + this.random() * 70;
      this.emit("event", { id: e.id });
      if (e.id === "meteor")
        for (const r of this.world.resources.filter(
          (q) => q.kind === "crystal",
        ))
          delete this.p.removed[r.id];
      if (e.id === "rain")
        for (const b of this.p.buildings)
          if (b.kind === "catcher")
            b.readyAt = Math.min(b.readyAt, this.p.time + 15);
    }
    hurt(amount) {
      if (this.p.time < this.hurtAt) return;
      this.hurtAt = this.p.time + 0.8;
      this.player.health = Math.max(0, this.player.health - amount);
      this.emit("hurt");
      if (this.player.health <= 0) this.rescue();
    }
    rescue() {
      const home = this.p.home || { x: 52, z: 52 };
      this.player.x = home.x;
      this.player.z = home.z;
      this.player.y = W.ground(home.x, home.z);
      Object.assign(this.player, {
        health: 100,
        food: 65,
        water: 65,
        air: this.maxAir,
        stamina: 100,
        vy: 0,
      });
      this.p.coins = Math.max(0, this.p.coins - 20);
      this.fishing = null;
      this.driving = false;
      this.projectiles = [];
      this.note(
        "Rescued at home. Your supplies are safe. Rescue fee: up to 20 coins.",
      );
      this.emit("rescue");
    }
    cast() {
      if (this.underwater) {
        this.note("Use a speargun while diving.");
        return false;
      }
      if (this.p.catches.length >= 24) {
        this.note("Sell some fish in town to make room.");
        return false;
      }
      const d = this.direction(),
        x = this.player.x + d.x * 5,
        z = this.player.z + d.z * 5;
      if (W.terrain(x, z) > 0.05) {
        this.note("Face the water to cast.");
        return false;
      }
      const region =
          x > 90 ? "reef" : x < -65 ? "gloam" : z < -30 ? "reach" : "bay",
        r =
          this.random() +
          (this.event?.id === "rich-tide" ? 0.18 : 0) +
          this.p.upgrades.rod * 0.014,
        tier = r > 1.07 ? 4 : r > 0.98 ? 3 : r > 0.81 ? 2 : r > 0.53 ? 1 : 0,
        pool = F.fish.filter((f) => f.region === region && f.tier === tier),
        f = pool[Math.floor(this.random() * pool.length)] || F.fish[0];
      this.fishing = {
        phase: "cast",
        fish: f.id,
        x,
        z,
        t: 0,
        wait: 1.4 + this.random() * 1.5,
        bar: 0.5,
        fishY: 0.5,
        progress: 0.16,
        hp: 1,
        inside: 0,
        total: 0,
        seed: this.random() * 6.28,
        weight:
          Math.round((f.min + (f.max - f.min) * this.random()) * 100) / 100,
      };
      this.emit("cast");
      return true;
    }
    cancelFishing() {
      this.fishing = null;
    }
    updateFishing(dt, reel) {
      const q = this.fishing;
      if (!q) return;
      q.t += dt;
      if (q.phase === "cast" && q.t > 0.65) {
        q.phase = "wait";
        q.t = 0;
      } else if (q.phase === "wait" && q.t > q.wait) {
        q.phase = "bite";
        q.t = 0;
        this.emit("bite");
      } else if (q.phase === "bite" && q.t > 2) {
        this.fishing = null;
        this.note("The fish slipped free.");
      } else if (q.phase === "reel") {
        const f = F.fishById[q.fish],
          difficulty = f.tier * 0.16,
          half = (0.37 + this.p.upgrades.rod * 0.025) / 2;
        q.fishY = clamp(
          0.5 +
            Math.sin(q.t * (1.2 + difficulty) + q.seed) *
              (0.13 + difficulty * 0.2) +
            Math.sin(q.t * 1.7) * 0.04,
          0.1,
          0.9,
        );
        q.bar = clamp(q.bar + (reel ? -0.48 : 0.36) * dt, half, 1 - half);
        const inside = Math.abs(q.bar - q.fishY) < half;
        q.total += dt;
        if (inside) q.inside += dt;
        q.progress = clamp(q.progress + (inside ? 0.2 : -0.055) * dt, 0, 1);
        q.hp = clamp(
          q.hp +
            (inside ? 0.04 : -0.12 / (1 + this.p.upgrades.line * 0.22)) * dt,
          0,
          1,
        );
        if (q.hp <= 0 || q.t > 32) {
          this.fishing = null;
          this.note("It escaped. A reel upgrade makes the window wider.");
        } else if (q.progress >= 1) {
          const perfect = q.inside / q.total > 0.83,
            value = Math.round(
              f.value * (0.8 + (q.weight / f.max) * 0.5) * (perfect ? 1.3 : 1),
            ),
            c = {
              fish: f.id,
              weight: q.weight,
              value,
              perfect,
              variant: "standard",
            };
          this.p.catches.push(c);
          const old = this.p.collection[f.id];
          this.p.collection[f.id] = {
            count: (old?.count || 0) + 1,
            best: Math.max(old?.best || 0, q.weight),
            perfect: perfect || old?.perfect || false,
          };
          this.p.stats.fished++;
          this.fishing = null;
          this.emit("fishcatch", { ...c, newSpecies: !old });
          this.checkQuests();
        }
      }
    }
    step(dt = STEP, input = {}) {
      dt = clamp(dt, 0, 0.05);
      this.p.time += dt;
      this.crouched = !!input.crouch && !this.swimming;
      const p = this.player;
      if (this.reloadState && this.p.time >= this.reloadState.until) {
        const t = D.tools.find((t) => t.id === this.reloadState.tool),
          n = Math.min(t.mag - this.p.mags[t.id], this.p.inventory[t.ammo]);
        this.p.mags[t.id] += n;
        this.p.inventory[t.ammo] -= n;
        this.reloadState = null;
      }
      if (this.swing) {
        if (!this.swing.done && this.p.time >= this.swing.at) {
          this.swing.done = true;
          this.hitResource();
        }
        if (this.p.time >= this.swing.until) this.swing = null;
      }
      p.food = Math.max(0, p.food - dt * 0.028);
      p.water = Math.max(0, p.water - dt * 0.044);
      if (!p.food || !p.water) this.hurt(0.6);
      if (p.food > 65 && p.water > 65 && p.health < 100)
        p.health = Math.min(100, p.health + dt * 0.15);
      if (this.underwater) {
        p.air = Math.max(0, p.air - dt * (input.sprint ? 1.3 : 1));
        if (!p.air) this.hurt(9);
      } else p.air = Math.min(this.maxAir, p.air + dt * 12);
      if (this.fishing) this.updateFishing(dt, input.reel);
      else if (this.driving) {
        const b = this.p.boat;
        b.angle -= (Number(input.x) || 0) * dt * 1.3;
        const speed = (Number(input.z) || 0) * (input.sprint ? 10 : 6),
          x = b.x - Math.sin(b.angle) * speed * dt,
          z = b.z - Math.cos(b.angle) * speed * dt;
        if (W.terrain(x, z) < -0.3 && Math.abs(x) < 210 && Math.abs(z) < 210) {
          b.x = x;
          b.z = z;
        }
        p.x = b.x;
        p.z = b.z;
        p.y = 0.35;
        p.vy = 0;
      } else {
        let ix = clamp(Number(input.x) || 0, -1, 1),
          iz = clamp(Number(input.z) || 0, -1, 1),
          len = Math.hypot(ix, iz);
        if (len > 1) {
          ix /= len;
          iz /= len;
        }
        const sprint = input.sprint && p.stamina > 2 && len > 0,
          speed =
            (this.swimming
              ? 3.2 * (1 + this.p.upgrades.fins * 0.18)
              : input.crouch
                ? 2
                : 4.4) * (sprint ? 1.6 : 1);
        p.stamina = clamp(p.stamina + (sprint ? -14 : 17) * dt, 0, 100);
        const sy = Math.sin(p.yaw),
          cy = Math.cos(p.yaw),
          dx = (ix * cy - iz * sy) * speed * dt,
          dz = (-ix * sy - iz * cy) * speed * dt;
        W.move(
          this.world,
          p,
          dx,
          dz,
          this.p.removed,
          this.p.time,
          this.p.buildings,
        );
        const ground = W.ground(p.x, p.z);
        if (ground < W.water - 0.25 && p.y < 0.25) {
          let vy = 0;
          if (input.jump) vy += 2.8;
          if (input.crouch) vy -= 2.8;
          if (this.underwater) vy += Math.sin(p.pitch) * iz * speed;
          if (!input.jump && !input.crouch && !this.underwater)
            vy = (-1.05 - p.y) * 2.5;
          p.y = Math.max(ground + 0.2, p.y + vy * dt);
          p.y = Math.min(0.2, p.y);
          p.vy = 0;
          this.grounded = false;
        } else {
          if (input.jump && this.grounded) {
            p.vy = 5.5;
            this.grounded = false;
          }
          p.vy -= 12 * dt;
          p.y += p.vy * dt;
          if (p.y <= ground) {
            p.y = ground;
            p.vy = 0;
            this.grounded = true;
          }
        }
      }
      for (const q of this.projectiles) {
        q.life -= dt;
        q.px = q.x;
        q.py = q.y;
        q.pz = q.z;
        const next = {
          x: q.x + q.vx * dt,
          y: q.y + q.vy * dt,
          z: q.z + q.vz * dt,
        };
        if (
          W.lineBlocked(
            this.world,
            q,
            next,
            this.p.buildings,
            this.p.removed,
            this.p.time,
          )
        ) {
          q.life = 0;
          this.emit("spark", { x: next.x, y: next.y, z: next.z });
          continue;
        }
        Object.assign(q, next);
        for (const a of this.animals)
          if (
            a.hp > 0 &&
            Math.hypot(q.x - a.x, q.y - a.y, q.z - a.z) <
              (a.kind === "shark" ? 1.1 : 0.55)
          ) {
            a.hp -= q.damage;
            q.life = 0;
            this.emit("hit", { x: a.x, y: a.y, z: a.z, kind: a.kind });
            if (a.hp <= 0) {
              this.add({ fish: a.kind === "shark" ? 3 : 1 });
              this.p.rep += a.kind === "shark" ? 1 : 0;
            }
            break;
          }
      }
      this.projectiles = this.projectiles.filter((q) => q.life > 0).slice(-40);
      for (const a of this.animals) {
        if (a.hp <= 0 || Math.hypot(a.x - p.x, a.z - p.z) > 95) continue;
        const distance = dist(a, { x: p.x, y: p.y + 0.9, z: p.z });
        if (a.kind === "shark" && this.underwater && distance < 13) {
          if (a.phase === "patrol") {
            a.phase = "circle";
            a.phaseUntil = this.p.time + 2;
          }
          if (a.phase === "circle") {
            const angle = this.p.time * 0.9 + a.homeX;
            a.x += (p.x + Math.cos(angle) * 6 - a.x) * dt * 1.8;
            a.z += (p.z + Math.sin(angle) * 6 - a.z) * dt * 1.8;
            a.y += (p.y + 0.8 - a.y) * dt * 1.5;
            if (this.p.time > a.phaseUntil) {
              a.phase = "charge";
              a.phaseUntil = this.p.time + 1.8;
            }
          } else {
            const n = distance || 1;
            a.x += ((p.x - a.x) / n) * dt * 6;
            a.z += ((p.z - a.z) / n) * dt * 6;
            a.y += ((p.y + 0.8 - a.y) / n) * dt * 6;
            if (distance < 1.5 && this.p.time > a.attackAt) {
              this.hurt(14);
              a.attackAt = this.p.time + 7;
            }
            if (this.p.time > a.phaseUntil) {
              a.phase = "patrol";
              a.phaseUntil = this.p.time + 4;
            }
          }
        } else {
          a.phase = "patrol";
          const angle =
            this.p.time * (a.kind === "fish" ? 0.23 : 0.09) + a.homeX;
          a.x = a.homeX + Math.cos(angle) * (a.kind === "fish" ? 4 : 7);
          a.z = a.homeZ + Math.sin(angle) * (a.kind === "fish" ? 3 : 5);
          if (W.terrain(a.x, a.z) > -1.6) {
            a.x = a.homeX;
            a.z = a.homeZ;
          }
          a.y = Math.min(
            -0.7,
            Math.max(W.terrain(a.x, a.z) + 0.8, Math.min(-1, a.y)),
          );
          a.angle = Math.atan2(Math.sin(angle), -Math.cos(angle));
        }
      }
      for (const n of this.npcs) {
        if (Math.hypot(n.x - p.x, n.z - p.z) > 115) continue;
        if (this.p.time >= n.nextPath && !n.path.length) {
          n.nextPath = this.p.time + 6 + this.random() * 7;
          const angle = this.random() * 6.28,
            goal = {
              x: n.homeX + Math.cos(angle) * 4,
              z: n.homeZ + Math.sin(angle) * 4,
            };
          n.path = W.navPath(
            this.world,
            n,
            goal,
            this.p.removed,
            this.p.time,
            this.p.buildings,
          );
        }
        const q = n.path[0];
        n.anim = q ? "Walking_A" : "Idle";
        if (q) {
          const dx = q.x - n.x,
            dz = q.z - n.z,
            d = Math.hypot(dx, dz);
          if (d < 0.2) n.path.shift();
          else {
            n.x += (dx / d) * dt * 1.2;
            n.z += (dz / d) * dt * 1.2;
            n.y = W.ground(n.x, n.z);
            n.angle = Math.atan2(dx, dz);
          }
        }
      }
      if (this.p.event && this.p.event.until <= this.p.time)
        this.p.event = null;
      if (!this.p.event && this.p.time >= this.p.nextEventAt) this.startEvent();
      for (const t of W.towns)
        if (
          !this.p.visited.includes(t.id) &&
          Math.hypot(t.x - p.x, t.z - p.z) < 20
        ) {
          this.p.visited.push(t.id);
          this.emit("discover", { name: t.name });
          this.checkQuests();
        }
    }
    advance(dt, input = {}) {
      this.acc = Math.min(0.12, this.acc + clamp(dt, 0, 0.12));
      let ticks = 0;
      while (this.acc + 1e-9 >= STEP) {
        this.step(STEP, input);
        this.acc -= STEP;
        ticks++;
      }
      return ticks;
    }
    save() {
      return { version: 2, profile: JSON.parse(JSON.stringify(this.p)) };
    }
    static restore(raw) {
      if (!raw || raw.version !== 2 || raw.profile?.version !== 2) return null;
      return new Game(raw.profile);
    }
  }
  const api = { Game, fresh, sanitize, migrate, STEP };
  root.IslandGame = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
