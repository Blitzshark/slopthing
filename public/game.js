(function (root) {
  "use strict";
  const D =
      typeof module !== "undefined" && module.exports
        ? require("./data.js")
        : root.TideData,
    W =
      typeof module !== "undefined" && module.exports
        ? require("./world.js")
        : root.TideWorld;
  const own = (o, k) => Object.hasOwn(o, k),
    clamp = W.clamp,
    STEP = 1 / 60;
  function fresh(seed = Date.now()) {
    return {
      version: 1,
      seed: seed >>> 0,
      rolls: 0,
      coins: 45,
      region: 0,
      time: 40,
      x: 640,
      y: 990,
      angle: 0,
      upgrades: { rod: 0, line: 0, hold: 0, engine: 0, sonar: 0 },
      cargo: [],
      collection: {},
      stats: {
        caught: 0,
        sold: 0,
        perfect: 0,
        rare: 0,
        salvage: 0,
        night: 0,
        legendary: 0,
        earned: 0,
      },
      claimed: [],
      visited: [0],
      coats: ["ochre"],
      coat: "ochre",
      bait: 2,
      baitOn: false,
      worldStates: {},
      tutorial: 0,
    };
  }
  function sanitize(raw) {
    const p = fresh();
    if (!raw || raw.version !== 1) return p;
    for (const k of ["seed", "rolls", "coins", "time", "tutorial", "bait"])
      if (Number.isFinite(raw[k]))
        p[k] = clamp(
          k === "time" ? raw[k] : Math.floor(raw[k]),
          0,
          k === "coins" ? 1e9 : 1e10,
        );
    p.seed = p.seed >>> 0;
    p.region = Number.isInteger(raw.region) ? clamp(raw.region, 0, 3) : 0;
    for (const k of ["x", "y", "angle"])
      if (Number.isFinite(raw[k])) p[k] = raw[k];
    for (const u of D.upgrades)
      if (Number.isInteger(raw.upgrades?.[u.id]))
        p.upgrades[u.id] = clamp(raw.upgrades[u.id], 0, u.max);
    if (Array.isArray(raw.cargo))
      p.cargo = raw.cargo
        .filter(
          (c) =>
            c &&
            own(D.fishById, c.fish) &&
            Number.isFinite(c.weight) &&
            c.weight > 0 &&
            c.weight < 200 &&
            Number.isFinite(c.value) &&
            c.value > 0 &&
            c.value < 1e6 &&
            ["standard", "luminous", "gilded"].includes(c.variant) &&
            typeof c.perfect === "boolean",
        )
        .slice(0, 12 + p.upgrades.hold * 4)
        .map((c) => ({
          fish: c.fish,
          weight: Math.round(c.weight * 100) / 100,
          value: Math.round(c.value),
          variant: c.variant,
          perfect: c.perfect,
        }));
    if (raw.collection && typeof raw.collection === "object")
      for (const [id, c] of Object.entries(raw.collection))
        if (
          own(D.fishById, id) &&
          c &&
          Number.isFinite(c.count) &&
          c.count > 0 &&
          Number.isFinite(c.best) &&
          c.best > 0 &&
          c.best < 200
        )
          p.collection[id] = {
            count: clamp(Math.floor(c.count), 1, 1e8),
            best: c.best,
            perfect: c.perfect === true,
            variant: c.variant === true,
          };
    for (const k of Object.keys(p.stats))
      if (Number.isFinite(raw.stats?.[k]))
        p.stats[k] = clamp(Math.floor(raw.stats[k]), 0, 1e9);
    p.claimed = Array.isArray(raw.claimed)
      ? [
          ...new Set(
            raw.claimed.filter((id) => D.jobs.some((j) => j.id === id)),
          ),
        ]
      : [];
    p.visited = Array.isArray(raw.visited)
      ? [
          ...new Set([
            0,
            ...raw.visited.filter(
              (n) => Number.isInteger(n) && n >= 0 && n < 4,
            ),
          ]),
        ]
      : [0];
    if (!p.visited.includes(p.region)) p.region = 0;
    p.coats = [
      ...new Set([
        "ochre",
        ...(Array.isArray(raw.coats) ? raw.coats : []).filter((id) =>
          D.coats.some((c) => c.id === id),
        ),
      ]),
    ];
    if (p.coats.includes(raw.coat)) p.coat = raw.coat;
    p.baitOn = raw.baitOn === true && p.bait > 0;
    if (raw.worldStates && typeof raw.worldStates === "object")
      for (const [id, state] of Object.entries(raw.worldStates)) {
        if (
          !["0", "1", "2", "3"].includes(id) ||
          !state ||
          !Array.isArray(state.spots) ||
          state.spots.length > 18 ||
          !Array.isArray(state.taken) ||
          state.taken.length > 8
        )
          continue;
        p.worldStates[id] = {
          spots: state.spots
            .filter(
              (s) =>
                s &&
                Number.isInteger(s.id) &&
                s.id >= 1 &&
                s.id <= 18 &&
                Number.isFinite(s.x) &&
                s.x > 50 &&
                s.x < 2750 &&
                Number.isFinite(s.y) &&
                s.y > 50 &&
                s.y < 2050 &&
                Number.isInteger(s.stock) &&
                s.stock >= 0 &&
                s.stock <= 7 &&
                Number.isFinite(s.respawn) &&
                s.respawn >= 0,
            )
            .map((s) => ({
              id: s.id,
              x: s.x,
              y: s.y,
              stock: s.stock,
              respawn: s.respawn,
            })),
          taken: state.taken.filter(
            (n) => Number.isInteger(n) && n >= 1 && n <= 8,
          ),
        };
      }
    return p;
  }
  class Game {
    constructor(profile = fresh()) {
      this.profile = sanitize(profile);
      this.events = [];
      this.effects = [];
      this.phase = "sailing";
      this.fishing = null;
      this.lastCatch = null;
      this.notice = "";
      this.noticeUntil = 0;
      this.lantern = true;
      this.loadWorld();
      this.boat = {
        x: this.profile.x,
        y: this.profile.y,
        px: this.profile.x,
        py: this.profile.y,
        vx: 0,
        vy: 0,
        angle: this.profile.angle,
      };
      if (W.collides(this.world, this.boat.x, this.boat.y)) {
        this.boat.x = this.boat.px = this.world.dock.x;
        this.boat.y = this.boat.py = this.world.dock.y;
      }
      this.elapsed = 0;
      this.wakeAt = 0;
      this.acc = 0;
    }
    loadWorld() {
      this.world = W.makeWorld(this.profile.seed, this.profile.region);
      const s = this.profile.worldStates[this.profile.region];
      if (s) {
        for (const q of this.world.spots) {
          const old = s.spots.find((a) => a.id === q.id);
          if (old && !W.collides(this.world, old.x, old.y, 40))
            Object.assign(q, old);
        }
        for (const c of this.world.crates) c.taken = s.taken.includes(c.id);
      }
    }
    get region() {
      return D.regions[this.profile.region];
    }
    get night() {
      const h = this.hour;
      return h >= 19 || h < 6;
    }
    get hour() {
      return (6 + this.profile.time / 20) % 24;
    }
    get day() {
      return Math.floor(this.profile.time / 480) + 1;
    }
    get capacity() {
      return 12 + this.profile.upgrades.hold * 4;
    }
    get weather() {
      const r = W.rng(
        this.profile.seed ^
          Math.imul(Math.floor(this.profile.time / 110) + 1, 8137) ^
          this.profile.region,
      );
      return this.region.weather[Math.floor(r() * this.region.weather.length)];
    }
    roll() {
      return W.rng(
        this.profile.seed ^ Math.imul(++this.profile.rolls, 73519),
      )();
    }
    emit(type, data = {}) {
      this.events.push({ type, ...data });
      if (this.events.length > 64) this.events.shift();
    }
    message(text) {
      this.notice = text;
      this.noticeUntil = this.elapsed + 4;
      this.emit("notice", { text });
    }
    get docked() {
      return (
        Math.hypot(
          this.boat.x - this.world.dock.x,
          this.boat.y - this.world.dock.y,
        ) < 115
      );
    }
    nearby() {
      return W.nearest(
        this.world.spots,
        this.boat.x,
        this.boat.y,
        145,
        (q) => q.stock > 0,
      );
    }
    crate() {
      return W.nearest(
        this.world.crates,
        this.boat.x,
        this.boat.y,
        75,
        (q) => !q.taken,
      );
    }
    metric(id) {
      return id === "species"
        ? Object.keys(this.profile.collection).length
        : id === "regions"
          ? this.profile.visited.length
          : this.profile.stats[id] || 0;
    }
    updateJobs() {
      for (const j of D.jobs)
        if (
          !this.profile.claimed.includes(j.id) &&
          this.metric(j.metric) >= j.target
        ) {
          this.profile.claimed.push(j.id);
          this.profile.coins += j.reward;
          this.emit("commission", { name: j.name, reward: j.reward });
        }
    }
    nextJob() {
      return D.jobs.find((j) => !this.profile.claimed.includes(j.id));
    }
    upgradeCost(id) {
      const u = D.upgrades.find((q) => q.id === id);
      if (!u || this.profile.upgrades[id] >= u.max) return 0;
      return (
        Math.round((u.base * Math.pow(1.85, this.profile.upgrades[id])) / 5) * 5
      );
    }
    upgrade(id) {
      const u = D.upgrades.find((q) => q.id === id),
        cost = this.upgradeCost(id);
      if (!this.docked)
        return { ok: false, reason: "Return to the harbor to refit." };
      if (!u || !cost)
        return { ok: false, reason: "This equipment is fully upgraded." };
      if (this.profile.coins < cost)
        return {
          ok: false,
          reason: "Need " + (cost - this.profile.coins) + " more coins.",
        };
      this.profile.coins -= cost;
      this.profile.upgrades[id]++;
      this.emit("upgrade", { id });
      return { ok: true };
    }
    buyBait() {
      if (!this.docked)
        return { ok: false, reason: "Bright bait is sold at the harbor." };
      if (this.profile.coins < 45)
        return { ok: false, reason: "Need 45 coins." };
      this.profile.coins -= 45;
      this.profile.bait += 5;
      return { ok: true };
    }
    toggleBait() {
      if (!this.profile.bait) {
        this.message("No bright bait left. Restock at the harbor.");
        return false;
      }
      this.profile.baitOn = !this.profile.baitOn;
      return true;
    }
    coat(id) {
      const c = D.coats.find((q) => q.id === id);
      if (!c || !this.docked) return { ok: false };
      if (!this.profile.coats.includes(id)) {
        if (this.profile.coins < c.cost)
          return { ok: false, reason: "Not enough coins." };
        this.profile.coins -= c.cost;
        this.profile.coats.push(id);
      }
      this.profile.coat = id;
      return { ok: true };
    }
    travel(id) {
      if (!this.docked || this.phase !== "sailing")
        return {
          ok: false,
          reason: "Return to the harbor before setting sail.",
        };
      const r =
        Number.isInteger(id) && id >= 0 && id < 4 ? D.regions[id] : null;
      if (!r) return { ok: false, reason: "Unknown chart." };
      if (!this.profile.visited.includes(id)) {
        if (this.metric("species") < r.need)
          return {
            ok: false,
            reason: "Discover " + r.need + " species to chart these waters.",
          };
        if (this.profile.coins < r.cost)
          return {
            ok: false,
            reason: "Need " + r.cost + " coins for the chart.",
          };
        this.profile.coins -= r.cost;
        this.profile.visited.push(id);
      }
      this.saveWorld();
      this.profile.region = id;
      this.profile.x = 640;
      this.profile.y = 990;
      this.loadWorld();
      Object.assign(this.boat, {
        x: 640,
        y: 990,
        px: 640,
        py: 990,
        vx: 0,
        vy: 0,
        angle: 0,
      });
      this.lastCatch = null;
      this.updateJobs();
      this.emit("travel", { region: id });
      return { ok: true };
    }
    sell() {
      if (!this.docked || this.phase !== "sailing")
        return { ok: false, reason: "Sell your catch at the harbor." };
      const n = this.profile.cargo.length;
      if (!n) return { ok: false, reason: "Your hold is empty." };
      const amount = this.profile.cargo.reduce((n, c) => n + c.value, 0);
      this.profile.cargo = [];
      this.profile.coins += amount;
      this.profile.stats.sold += n;
      this.profile.stats.earned += amount;
      this.updateJobs();
      this.emit("sale", { amount, count: n });
      return { ok: true, amount, count: n };
    }
    salvage() {
      const c = this.crate();
      if (!c || this.phase !== "sailing") return false;
      c.taken = true;
      const amount =
        35 + Math.floor(this.roll() * 55) + this.profile.region * 25;
      this.profile.coins += amount;
      this.profile.bait += this.roll() < 0.5 ? 1 : 0;
      this.profile.stats.salvage++;
      this.updateJobs();
      this.emit("salvage", { x: c.x, y: c.y, amount });
      return true;
    }
    selectFish(spot) {
      const p = this.profile,
        region = this.region.id,
        bonus =
          p.upgrades.sonar * 0.025 +
          (spot.kind === "deep" ? 0.08 : 0) +
          (p.baitOn && p.bait > 0 ? 0.16 : 0) +
          (this.night ? 0.035 : 0),
        r = this.roll() + bonus;
      const legendChance =
          0.004 +
          p.upgrades.sonar * 0.003 +
          (spot.kind === "deep" ? 0.005 : 0) +
          (p.baitOn && p.bait > 0 ? 0.012 : 0) +
          (this.night ? 0.004 : 0),
        exoticChance = 0.03 + bonus * 0.32,
        rareChance = 0.13 + bonus * 0.5;
      let tier =
        r > 1 + bonus - legendChance
          ? 4
          : r > 1 + bonus - legendChance - exoticChance
            ? 3
            : r > 1 + bonus - legendChance - exoticChance - rareChance
              ? 2
              : r > 0.44 + bonus * 0.2
                ? 1
                : 0;
      if (p.stats.caught < 3) tier = Math.min(1, tier);
      if (p.upgrades.rod < 2) tier = Math.min(3, tier);
      const pool = D.fish.filter((f) => f.region === region && f.tier === tier),
        weights = pool.map((f) => (f.night ? (this.night ? 1.4 : 0.4) : 1));
      let pick = this.roll() * weights.reduce((a, b) => a + b, 0),
        f = pool[0];
      for (let i = 0; i < pool.length; i++) {
        pick -= weights[i];
        if (pick <= 0) {
          f = pool[i];
          break;
        }
      }
      return f;
    }
    cast() {
      if (this.phase === "bite") {
        this.phase = "reeling";
        this.fishing.t = 0;
        this.fishing.progress = 0.16;
        this.fishing.bar = 0.5;
        this.fishing.hp = 1;
        this.emit("hook");
        return { ok: true };
      }
      if (this.phase !== "sailing")
        return { ok: false, reason: "Watch the bobber." };
      if (this.profile.cargo.length >= this.capacity) {
        this.message("The hold is full. Bring your catch back to the harbor.");
        return { ok: false };
      }
      const spot = this.nearby();
      if (!spot) {
        this.message("Find rippling water, then press Space to cast.");
        return { ok: false };
      }
      const fish = this.selectFish(spot),
        weight =
          Math.round(
            (fish.min + (fish.max - fish.min) * Math.pow(this.roll(), 1.35)) *
              100,
          ) / 100;
      if (this.profile.baitOn && this.profile.bait > 0) {
        this.profile.bait--;
        if (!this.profile.bait) this.profile.baitOn = false;
      }
      this.fishing = {
        spotId: spot.id,
        x: spot.x,
        y: spot.y,
        fish: fish.id,
        weight,
        t: 0,
        wait: 1.5 + this.roll() * 1.6,
        phaseSeed: this.roll() * 6.28,
        bar: 0.5,
        fishY: 0.5,
        progress: 0.16,
        hp: 1,
        inside: 0,
        total: 0,
        legend: fish.tier === 4,
      };
      this.phase = fish.tier === 4 ? "omen" : "casting";
      this.lastCatch = null;
      this.boat.vx = this.boat.vy = 0;
      this.emit("cast", { legend: fish.tier === 4 });
      return { ok: true };
    }
    cancelFishing() {
      if (this.phase === "sailing") return false;
      this.fishing = null;
      this.phase = "sailing";
      this.message("You let the line go.");
      return true;
    }
    catchFish() {
      const q = this.fishing,
        f = D.fishById[q.fish],
        perfect = q.inside / Math.max(0.1, q.total) >= 0.83,
        variant =
          this.roll() < 0.025 + this.profile.upgrades.sonar * 0.009
            ? this.night
              ? "luminous"
              : "gilded"
            : "standard",
        value = Math.round(
          f.value *
            (0.75 + (q.weight / f.max) * 0.6) *
            (perfect ? 1.3 : 1) *
            (variant !== "standard" ? 2.4 : 1),
        ),
        record = { fish: f.id, weight: q.weight, value, variant, perfect },
        newSpecies = !own(this.profile.collection, f.id);
      this.profile.cargo.push(record);
      const old = this.profile.collection[f.id];
      this.profile.collection[f.id] = {
        count: (old?.count || 0) + 1,
        best: Math.max(old?.best || 0, q.weight),
        perfect: old?.perfect || false || perfect,
        variant: old?.variant || false || variant !== "standard",
      };
      this.profile.stats.caught++;
      if (perfect) this.profile.stats.perfect++;
      if (f.tier >= 2) this.profile.stats.rare++;
      if (f.tier === 4) this.profile.stats.legendary++;
      if (this.night) this.profile.stats.night++;
      const spot = this.world.spots.find((s) => s.id === q.spotId);
      if (spot) {
        spot.stock--;
        if (!spot.stock) spot.respawn = this.profile.time + 120;
      }
      this.lastCatch = { ...record, newSpecies, at: this.elapsed };
      this.fishing = null;
      this.phase = "sailing";
      this.profile.tutorial = Math.max(2, this.profile.tutorial);
      this.updateJobs();
      this.emit("catch", {
        ...record,
        newSpecies,
        x: this.boat.x,
        y: this.boat.y,
      });
    }
    loseFish() {
      this.emit("lost");
      this.fishing = null;
      this.phase = "sailing";
      this.message("It slipped free. A stronger line gives you more time.");
    }
    updateFishing(dt, input) {
      const q = this.fishing;
      if (!q) return;
      q.t += dt;
      if (this.phase === "omen") {
        if (q.t > 2.5) {
          this.phase = "casting";
          q.t = 0;
        }
        return;
      }
      if (this.phase === "casting") {
        if (q.t >= 0.75) {
          this.phase = "waiting";
          q.t = 0;
        }
        return;
      }
      if (this.phase === "waiting") {
        if (q.t >= q.wait) {
          this.phase = "bite";
          q.t = 0;
          this.emit("bite");
        }
        return;
      }
      if (this.phase === "bite") {
        if (q.t > 1.8) this.loseFish();
        return;
      }
      if (this.phase === "reeling") {
        const f = D.fishById[q.fish],
          difficulty = f.tier * 0.16 + this.profile.region * 0.035,
          frequency = 0.6 + difficulty * 0.7,
          amplitude = 0.13 + difficulty * 0.19;
        q.fishY = clamp(
          0.5 +
            Math.sin(q.t * frequency * 2 + q.phaseSeed) * amplitude +
            Math.sin(q.t * 1.7 + q.phaseSeed) * 0.045,
          0.1,
          0.9,
        );
        const half = (0.37 + this.profile.upgrades.rod * 0.025) / 2;
        q.bar = clamp(q.bar + (input.reel ? -0.48 : 0.36) * dt, half, 1 - half);
        const inside = Math.abs(q.fishY - q.bar) < half;
        q.total += dt;
        if (inside) q.inside += dt;
        q.progress = clamp(q.progress + (inside ? 0.2 : -0.055) * dt, 0, 1);
        q.hp = clamp(
          q.hp +
            (inside
              ? 0.045
              : -(0.12 + difficulty * 0.05) /
                (1 + this.profile.upgrades.line * 0.22)) *
              dt,
          0,
          1,
        );
        if (q.progress >= 1) this.catchFish();
        else if (q.hp <= 0 || q.t > 32) this.loseFish();
      }
    }
    step(dt = STEP, input = {}) {
      dt = clamp(dt, 0, 0.05);
      this.elapsed += dt;
      this.profile.time += dt;
      const b = this.boat;
      b.px = b.x;
      b.py = b.y;
      if (this.phase === "sailing") {
        let x = clamp(Number(input.x) || 0, -1, 1),
          y = clamp(Number(input.y) || 0, -1, 1),
          n = Math.hypot(x, y);
        if (n > 1) {
          x /= n;
          y /= n;
        }
        const speed = 145 + this.profile.upgrades.engine * 23,
          blend = 1 - Math.exp(-dt * (n ? 3.6 : 2.7));
        b.vx += (x * speed - b.vx) * blend;
        b.vy += (y * speed - b.vy) * blend;
        W.move(this.world, b, b.vx * dt, b.vy * dt);
        if (Math.hypot(b.vx, b.vy) > 9) {
          const desired = Math.atan2(b.vy, b.vx),
            d = Math.atan2(
              Math.sin(desired - b.angle),
              Math.cos(desired - b.angle),
            );
          b.angle += d * (1 - Math.exp(-dt * 6));
        }
      } else this.updateFishing(dt, input);
      for (const s of this.world.spots)
        if (s.stock === 0 && s.respawn <= this.profile.time) {
          s.stock =
            3 + Math.floor(W.rng(s.seed + Math.floor(this.profile.time))() * 4);
          s.respawn = 0;
        }
      this.profile.x = b.x;
      this.profile.y = b.y;
      this.profile.angle = b.angle;
    }
    advance(dt, input = {}) {
      this.acc = Math.min(0.1, this.acc + clamp(dt, 0, 0.1));
      let n = 0;
      while (this.acc >= STEP) {
        this.step(STEP, input);
        this.acc -= STEP;
        n++;
      }
      return n;
    }
    saveWorld() {
      this.profile.worldStates[this.profile.region] = {
        spots: this.world.spots.map((s) => ({
          id: s.id,
          x: s.x,
          y: s.y,
          stock: s.stock,
          respawn: s.respawn,
        })),
        taken: this.world.crates.filter((c) => c.taken).map((c) => c.id),
      };
    }
    save() {
      this.saveWorld();
      return { version: 1, profile: JSON.parse(JSON.stringify(this.profile)) };
    }
    static restore(raw) {
      if (
        !raw ||
        raw.version !== 1 ||
        !raw.profile ||
        raw.profile.version !== 1
      )
        return null;
      return new Game(raw.profile);
    }
  }
  const api = { Game, fresh, sanitize, STEP };
  root.TideGame = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
