(function (root) {
  "use strict";
  const C = 48;
  const specs = [
    [
      "paperwright",
      "Paperwright",
      "FOLDED FLIGHT",
      "rare",
      390,
      150,
      32,
      1.5,
      3.5,
      true,
      "#d2c3aa",
      "Folds paper cranes that fly into enemies. Later folds become piercing darts and sweeping paper dragons. Each attack is a physical flying fold.",
      [
        "Paper Desk",
        "Silver Ink",
        "Paper Darts",
        "Dragon Fold",
        "Fine Creases",
        "Thousand Folds",
      ],
      [
        "A crane takes flight after a brief folding animation.",
        "Sharper folds and hidden detection.",
        "Alternating paper darts pierce two enemies.",
        "Every fourth fold becomes a dragon that hits three enemies.",
        "Faster folding and greater reach.",
        "Stronger folded dragons and more precise flying folds.",
      ],
    ],
    [
      "mycelium",
      "Mycelium",
      "SPORE COLONY",
      "epic",
      560,
      230,
      26,
      1.9,
      3.0,
      false,
      "#aba8c7",
      "Infects ground enemies with damaging spores. When infected enemies die, mushrooms grow there and infect nearby enemies. Colonies have limited life and spread only two generations.",
      [
        "Spore Bed",
        "Blue Caps",
        "Night Spores",
        "Root Network",
        "Bloom Cycle",
        "Ancient Colony",
      ],
      [
        "Spores deal damage over three seconds. Enemy deaths seed a temporary mushroom.",
        "Stronger infections and longer reach.",
        "Hidden detection and larger colonies.",
        "More active colonies and armor-piercing spores.",
        "Faster blooming and stronger infections.",
        "Eight active colonies can seed two further generations before fading.",
      ],
    ],
    [
      "scrap-magnet",
      "Scrap Magnet",
      "ARMOR SALVAGE",
      "legendary",
      720,
      290,
      45,
      2.0,
      3.4,
      true,
      "#a8bdb5",
      "Pulls armor plates off enemies and fires the collected scrap as a metal volley. Prioritizes armored targets. Armor loss is capped; enemies are never dragged.",
      [
        "Scrap Crane",
        "Copper Windings",
        "Magnetic Sorter",
        "Plate Launcher",
        "Salvage Engine",
        "Foundry Magnet",
      ],
      [
        "Magnetic pulses chip armor. Three collected scrap charges trigger a metal volley.",
        "Stronger magnetic pulses and greater reach.",
        "Hidden detection and larger armor chips.",
        "Piercing scrap volleys and faster charging.",
        "Improved plate damage and faster magnetic pulses.",
        "Heavy armor salvage and reinforced metal volleys. Armor stripping never exceeds half the original armor.",
      ],
    ],
  ];
  const definitions = specs.map(
    ([
      id,
      name,
      tag,
      rarity,
      price,
      unlock,
      damage,
      rate,
      range,
      air,
      color,
      desc,
      names,
      notes,
    ]) => ({
      id,
      name,
      tag,
      rarity,
      price,
      unlock,
      damage,
      rate,
      range,
      air,
      color,
      desc,
      family: id,
      variant: 0,
      base: "tdPlate",
      gun: "tdScout",
      passive: false,
      activeAbility: false,
      passiveText: "PASSIVE · " + tag,
      ability: tag,
      abilityLevel: 5,
      abilityWave: 8,
      cooldown: 30,
      upgrades: names.map((name, i) => ({ name, note: notes[i] })),
    }),
  );
  const ids = definitions.map((d) => d.id);
  function install(Game, api) {
    const { dist } = api;
    Object.assign(Game.prototype, {
      clearOddity(t) {
        t.paperFlights = [];
        t.infections = [];
        t.colonies = [];
        t.metalFlights = [];
        t.magnetLock = null;
      },
      fireOddity(t) {
        if (t.stunUntil > this.time || t.disabledUntil > this.time) return;
        const s = this.stats(t),
          targets = this.targets(t, s);
        t.fireAt = this.time + Math.max(0.3, s.rate);
        if (!targets.length) return;
        const e =
          t.kind === "scrap-magnet"
            ? targets.slice().sort((a, b) => b.armor - a.armor)[0]
            : targets[0];
        t.angle = Math.atan2(e.y - t.y, e.x - t.x);
        t.target = e.id;
        if (t.kind === "paperwright") {
          t.paperFlights ??= [];
          if (t.paperFlights.length >= 8) return;
          t.folds = (t.folds || 0) + 1;
          const shape =
            t.level >= 4 && t.folds % 4 === 0
              ? "dragon"
              : t.level >= 3 && t.folds % 2 === 0
                ? "dart"
                : "crane";
          t.paperFlights.push({
            x: t.x,
            y: t.y - 12,
            angle: t.angle,
            start: this.time,
            born: this.time + 0.25,
            until: this.time + 4,
            target: e.id,
            shape,
            damage: s.damage * (shape === "dragon" ? 1.4 : 1),
            hitIds: [],
            trail: [],
            hits: shape === "dragon" ? 3 : shape === "dart" ? 2 : 1,
          });
        } else if (t.kind === "mycelium") {
          this.infectSpore(t, e, 0, s.damage);
          this.hit(e, s.damage * 0.4, t.owner, s.pierce, t);
          t.sporeAt = this.time;
        } else if (t.kind === "scrap-magnet" && !t.magnetLock) {
          t.magnetLock = {
            id: e.id,
            start: this.time,
            at: this.time + 0.28,
            x: e.x,
            y: e.y,
          };
        }
      },
      infectSpore(t, e, generation, damage) {
        t.infections ??= [];
        const existing = t.infections.find((q) => q.id === e.id);
        if (existing) {
          existing.until = Math.max(existing.until, this.time + 3);
          existing.damage = Math.max(existing.damage, damage);
          return;
        }
        if (t.infections.length >= 40 || e.dead) return;
        t.infections.push({
          id: e.id,
          until: this.time + 3,
          damage,
          generation,
          x: e.x,
          y: e.y,
        });
      },
      seedColony(t, q) {
        if (q.generation >= 2) return;
        t.colonies ??= [];
        const cap = t.level >= 6 ? 8 : t.level >= 4 ? 6 : 4;
        if (t.colonies.some((c) => Math.hypot(c.x - q.x, c.y - q.y) < C * 0.45))
          return;
        if (t.colonies.length >= cap) t.colonies.shift();
        t.colonies.push({
          x: q.x,
          y: q.y,
          generation: q.generation + 1,
          start: this.time,
          until: this.time + 9,
          pulseAt: this.time + 0.6,
        });
      },
      onSporeDeath(e) {
        for (const t of this.towers) {
          if (t.kind !== "mycelium") continue;
          const q = t.infections?.find(
            (q) => q.id === e.id && !q.seeded && q.until >= this.time,
          );
          if (!q) continue;
          q.seeded = true;
          this.seedColony(t, { ...q, x: e.x, y: e.y });
        }
      },
      updateOddity(t, dt) {
        const s = this.stats(t),
          stopped = t.stunUntil > this.time || t.disabledUntil > this.time;
        if (t.kind === "mycelium") {
          const keep = [];
          for (const q of t.infections || []) {
            const e = this.enemies.find((e) => e.id === q.id);
            if (!e) continue;
            q.x = e.x;
            q.y = e.y;
            if (
              !e.dead &&
              q.until > this.time &&
              !stopped &&
              this.visibleTo(e, s)
            )
              this.hit(e, q.damage * 0.5 * dt, t.owner, s.pierce, t);
            if (e.dead) {
              if (!e.escaped && !q.seeded) this.seedColony(t, q);
              continue;
            }
            if (q.until > this.time) keep.push(q);
          }
          t.infections = keep;
          t.colonies = (t.colonies || []).filter((c) => c.until > this.time);
          if (!stopped)
            for (const c of t.colonies)
              if (c.pulseAt <= this.time) {
                c.pulseAt = this.time + 0.8;
                for (const e of this.enemies)
                  if (
                    this.visibleTo(e, s) &&
                    dist(e, c) < C * 1.05 &&
                    dist(e, t) < s.range * 1.3
                  )
                    this.infectSpore(t, e, c.generation, s.damage * 0.55);
              }
          return;
        }
        if (
          t.kind === "scrap-magnet" &&
          t.magnetLock &&
          this.time >= t.magnetLock.at
        ) {
          const e = this.enemies.find(
            (e) => e.id === t.magnetLock.id && !e.dead && dist(t, e) < s.range,
          );
          if (e && !stopped) {
            e.originalArmor ??= e.armor;
            const chip = Math.max(
              0,
              Math.min(
                e.armor,
                0.035 + t.level * 0.008,
                e.originalArmor * 0.5 - (e.magnetArmorLost || 0),
              ),
            );
            e.armor -= chip;
            e.magnetArmorLost = (e.magnetArmorLost || 0) + chip;
            t.scrapCharge = Math.min(
              5,
              (t.scrapCharge || 0) + (chip > 0 ? 2 : 1),
            );
            t.salvageAt = this.time;
            t.salvageFrom = { x: e.x, y: e.y };
            this.hit(e, s.damage * 0.7, t.owner, s.pierce, t);
            if (t.scrapCharge >= 3) {
              t.scrapCharge -= 3;
              t.metalFlights ??= [];
              const targets = this.targets(t, s);
              for (
                let i = 0;
                i < 3 && targets.length && t.metalFlights.length < 9;
                i++
              ) {
                const target = targets[i % targets.length];
                t.metalFlights.push({
                  x: t.x,
                  y: t.y,
                  start: this.time,
                  born: this.time + 0.18 + i * 0.07,
                  until: this.time + 3,
                  target: target.id,
                  angle: t.angle,
                  damage: s.damage * 0.8,
                  hitIds: [],
                  trail: [],
                  hits: 1,
                  shape: "metal",
                });
              }
            }
          }
          t.magnetLock = null;
        }
        const key = t.kind === "paperwright" ? "paperFlights" : "metalFlights";
        for (const f of t[key] || []) {
          if (f.born > this.time || f.until <= this.time) continue;
          let e = this.enemies.find(
            (e) =>
              e.id === f.target &&
              this.visibleTo(e, s) &&
              dist(t, e) < s.range * 1.3,
          );
          if (!e) {
            e = this.targets(t, { ...s, range: s.range * 1.3 })
              .filter((e) => !f.hitIds.includes(e.id))
              .sort((a, b) => dist(a, f) - dist(b, f))[0];
            f.target = e?.id;
          }
          if (!e) {
            f.until = this.time;
            continue;
          }
          f.angle = Math.atan2(e.y - f.y, e.x - f.x);
          const travel =
              (f.shape === "dart" ? 440 : f.shape === "metal" ? 390 : 280) * dt,
            distance = dist(f, e);
          f.x += (e.x - f.x) * Math.min(1, travel / (distance || 1));
          f.y += (e.y - f.y) * Math.min(1, travel / (distance || 1));
          f.trail.push({ x: f.x, y: f.y });
          if (f.trail.length > 6) f.trail.shift();
          if (dist(f, e) < 15) {
            this.hit(e, f.damage, t.owner, s.pierce, t);
            f.hitIds.push(e.id);
            f.hitAt = this.time;
            const next = this.targets(t, { ...s, range: s.range * 1.3 }).find(
              (q) => !f.hitIds.includes(q.id) && dist(q, f) < C * 1.7,
            );
            if (f.hitIds.length >= f.hits || !next) f.until = this.time;
            else f.target = next.id;
          }
        }
        t[key] = (t[key] || []).filter((f) => f.until > this.time);
      },
    });
  }
  function validState(t) {
    const finite = (o, keys) => o && keys.every((k) => Number.isFinite(o[k]));
    const list = (key, max, check) =>
      t[key] === undefined ||
      (Array.isArray(t[key]) && t[key].length <= max && t[key].every(check));
    const flight = (f) =>
      finite(f, [
        "x",
        "y",
        "start",
        "born",
        "until",
        "angle",
        "damage",
        "hits",
      ]) &&
      Array.isArray(f.hitIds) &&
      f.hitIds.length <= 3 &&
      f.hitIds.every((id) => typeof id === "string") &&
      Array.isArray(f.trail) &&
      f.trail.length <= 6 &&
      f.trail.every((p) => finite(p, ["x", "y"]));
    return (
      list("paperFlights", 8, flight) &&
      list("metalFlights", 9, flight) &&
      list(
        "infections",
        40,
        (q) =>
          typeof q.id === "string" &&
          finite(q, ["until", "damage", "generation", "x", "y"]) &&
          q.generation >= 0 &&
          q.generation <= 2,
      ) &&
      list(
        "colonies",
        8,
        (q) =>
          finite(q, ["x", "y", "start", "until", "pulseAt", "generation"]) &&
          q.generation >= 1 &&
          q.generation <= 2,
      ) &&
      (!t.magnetLock || finite(t.magnetLock, ["start", "at", "x", "y"])) &&
      (t.scrapCharge === undefined ||
        (Number.isFinite(t.scrapCharge) &&
          t.scrapCharge >= 0 &&
          t.scrapCharge <= 5))
    );
  }
  const api = { definitions, ids, install, validState };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.GridOddities = api;
})(globalThis);
