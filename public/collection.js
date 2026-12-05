(function (root) {
  "use strict";
  const C = 48,
    TAU = Math.PI * 2,
    clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rows = [
    [
      "pufferfish",
      "Pufferfish",
      "INFLATE / QUILL",
      780,
      32,
      2.3,
      3.1,
      "#b4c68b",
      "Inflates before firing a ring of piercing, venomous quills. More quills and longer poison at higher tiers.",
      [
        "Reef Bowl",
        "Barbed Fins",
        "Venom Glands",
        "Deep Spines",
        "Balloon Fish",
        "Crown of Quills",
      ],
    ],
    [
      "sandcastle",
      "Sandcastle",
      "BUILD / CRUMBLE",
      620,
      38,
      3.1,
      3.2,
      "#dcc18c",
      "Raises short-lived sand walls ahead of enemies. Walls absorb contacts, briefly halt the advance, then crumble into a damaging cloud.",
      [
        "Bucket Fort",
        "Packed Sand",
        "Twin Ramparts",
        "Stone Shells",
        "High Tide Wall",
        "Citadel of Sand",
      ],
    ],
    [
      "kite-keeper",
      "Kite Keeper",
      "TAUT LINE",
      920,
      28,
      2,
      4.1,
      "#e3a8a0",
      "A kite sweeps a taut cutting line across the road. Higher tiers extend its flight; maximum tier adds a second crossing kite.",
      [
        "Paper Diamond",
        "Braided String",
        "Silk Wings",
        "Steel Thread",
        "High Flyer",
        "Crosswind Pair",
      ],
    ],
    [
      "juggler",
      "Juggler",
      "THROW / CATCH",
      550,
      24,
      1.9,
      3.5,
      "#b6a1df",
      "Three clubs orbit their performer before flying out and returning. At higher tiers the return flight also hits enemies.",
      [
        "Street Act",
        "Weighted Clubs",
        "Triple Toss",
        "Return Strike",
        "Spotlight",
        "Grand Finale",
      ],
    ],
    [
      "bonsai",
      "Bonsai Grove",
      "RISING ROOTS",
      1100,
      70,
      3.3,
      3.8,
      "#9cbc8b",
      "Living roots burst through three staggered points on the road. Fully grown roots bind targets while fresh shoots split armor.",
      [
        "Clay Pot",
        "Deep Roots",
        "Spring Buds",
        "Iron Bark",
        "Blooming Crown",
        "Ancient Grove",
      ],
    ],
    [
      "paint-mixer",
      "Paint Mixer",
      "COLOR REACTION",
      680,
      22,
      1.1,
      3.5,
      "#d8b589",
      "Cycles red, blue and yellow paint. Combining colors creates burning orange, slowing poisonous green or armor-breaking purple.",
      [
        "Paint Tin",
        "Pressure Hose",
        "Primary Colors",
        "Reactive Pigment",
        "Twin Nozzles",
        "Master Palette",
      ],
    ],
    [
      "bonewright",
      "Bonewright",
      "ASSEMBLED REMAINS",
      1500,
      60,
      2,
      3.6,
      "#c5c1aa",
      "Fires bone lances. Nearby defeats supply bone fragments; four assemble a temporary skeletal fist that slams enemies in reach.",
      [
        "Bone Bench",
        "Carved Lance",
        "Gathered Remains",
        "Giant Knuckles",
        "Reinforced Fingers",
        "Colossus Hand",
      ],
    ],
    [
      "scarecrow",
      "Scarecrow",
      "DIVING FLOCK",
      850,
      50,
      2.3,
      4,
      "#cfac84",
      "Sends crows diving along a predicted flight path. Every fourth attack frightens nearby enemies briefly, with resistance against repeated fear.",
      [
        "Straw Watch",
        "Black Wings",
        "Harvest Flock",
        "Hollow Eyes",
        "Raven Roost",
        "Midnight Harvest",
      ],
    ],
    [
      "photocopier",
      "Photocopier",
      "SCAN / PRINT",
      1300,
      45,
      1.8,
      3.8,
      "#b4c9c4",
      "Scans enemies with a narrow light bar. Every fourth scan prints a fragile paper decoy that runs from the base against the enemy flow.",
      [
        "Office Copier",
        "Fresh Toner",
        "Fast Scanner",
        "Duplex Tray",
        "Heavy Cardstock",
        "Print Army",
      ],
    ],
    [
      "survey-saucer",
      "Survey Saucer",
      "TRACE / COLLAPSE",
      1900,
      105,
      3.5,
      4.2,
      "#9fcac8",
      "A hovering saucer traces a triangle on the road before collapsing its edges inward. Upgrades expand the field into a six-sided containment polygon.",
      [
        "Survey Probe",
        "Wide Aperture",
        "Four Corners",
        "Ion Frame",
        "Five Points",
        "Hex Containment",
      ],
    ],
  ];
  const definitions = rows.map(
    ([id, name, tag, price, damage, rate, range, color, desc, names]) => ({
      id,
      name,
      tag,
      price,
      damage,
      rate,
      range,
      color,
      desc,
      unlock: Math.round(price * 0.35),
      rarity: price >= 1500 ? "legendary" : price >= 850 ? "epic" : "rare",
      family: id,
      variant: 0,
      base: "tdPlate",
      gun: "tdScout",
      air: !["sandcastle", "bonsai"].includes(id),
      passive: false,
      activeAbility: false,
      ability: tag,
      passiveText: "PASSIVE · " + tag,
      abilityLevel: 6,
      abilityWave: 12,
      cooldown: 30,
      upgrades: names.map((name, i) => ({
        name,
        note:
          i === 5
            ? "Fully developed mechanism with stronger impacts and improved coverage."
            : desc,
      })),
    }),
  );
  const ids = definitions.map((d) => d.id);
  function segment(p, a, b) {
    let dx = b.x - a.x,
      dy = b.y - a.y,
      n = dx * dx + dy * dy || 1,
      f = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / n, 0, 1);
    return Math.hypot(p.x - a.x - dx * f, p.y - a.y - dy * f);
  }
  function polygon(q) {
    return Array.from({ length: q.sides }, (_, i) => ({
      x: q.x + Math.cos((i * TAU) / q.sides - Math.PI / 2) * q.r,
      y: q.y + Math.sin((i * TAU) / q.sides - Math.PI / 2) * q.r,
    }));
  }
  function inside(p, vertices) {
    let yes = false;
    for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
      let a = vertices[i],
        b = vertices[j];
      if (
        a.y > p.y !== b.y > p.y &&
        p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x
      )
        yes = !yes;
    }
    return yes;
  }
  function pose(t, q, time) {
    const age = time - q.start;
    if (q.type === "club") {
      const f = clamp((age - 0.35) / 0.9, 0, 1),
        travel = f < 0.5 ? f * 2 : (1 - f) * 2;
      return {
        x:
          age < 0.35
            ? t.x + Math.cos(age * 9 + q.angle) * 24
            : t.x + (q.x - t.x) * travel,
        y:
          age < 0.35
            ? t.y + Math.sin(age * 9 + q.angle) * 24
            : t.y + (q.y - t.y) * travel,
        f,
      };
    }
    if (q.type === "kite") {
      const a = q.angle + Math.sin(age * 2.5) * 0.9;
      return { x: t.x + Math.cos(a) * q.r, y: t.y + Math.sin(a) * q.r };
    }
    const f = clamp(age / (q.at - q.start), 0, 1);
    return {
      x: q.fromX + (q.x - q.fromX) * f,
      y: q.fromY + (q.y - q.fromY) * f,
      f,
    };
  }
  function install(Game, api) {
    const { dist, position } = api,
      originalHit = Game.prototype.hit;
    Game.prototype.hit = function (e, ...args) {
      const alive = e && !e.dead,
        result = originalHit.call(this, e, ...args);
      if (alive && e.dead)
        for (const t of this.towers)
          if (t.kind === "bonewright" && dist(t, e) < this.stats(t).range) {
            t.boneCharge = Math.min(8, (t.boneCharge || 0) + 1);
          }
      return result;
    };
    Object.assign(Game.prototype, {
      clearCollection(t) {
        t.collectionCasts = [];
        t.boneCharge = 0;
        t.boneFistUntil = 0;
      },
      fireCollection(t) {
        if (t.stunUntil > this.time || t.disabledUntil > this.time) return;
        const s = this.stats(t),
          e = this.targets(t, s)[0];
        t.fireAt = this.time + s.rate;
        if (!e) return;
        t.angle = Math.atan2(e.y - t.y, e.x - t.x);
        t.collectionShotAt = this.time;
        t.collectionSerial = (t.collectionSerial || 0) + 1;
        t.collectionCasts ??= [];
        if (t.collectionCasts.length > 28) return;
        const type = t.kind,
          serial = t.collectionSerial;
        const predicted = position(
          this.arena,
          e.lane,
          Math.min(
            this.arena.paths[e.lane].total,
            e.progress + this.enemyVelocity(e) * 0.7,
          ),
        );
        const add = (kind, extra = {}) => {
          if (t.collectionCasts.length < 48)
            t.collectionCasts.push({
              type: kind,
              start: this.time,
              at: this.time + 0.65,
              until: this.time + 1.5,
              fromX: t.x,
              fromY: t.y,
              x: predicted.x,
              y: predicted.y,
              damage: s.damage,
              hitIds: [],
              ...extra,
            });
        };
        if (type === "pufferfish") {
          const n = t.level >= 6 ? 16 : t.level >= 3 ? 12 : 8;
          for (let i = 0; i < n; i++) {
            const a = t.angle + (i * TAU) / n;
            add("quill", {
              start: this.time + 0.3,
              at: this.time + 1,
              until: this.time + 1,
              x: t.x + Math.cos(a) * s.range,
              y: t.y + Math.sin(a) * s.range,
              px: t.x,
              py: t.y,
            });
          }
        } else if (type === "sandcastle") {
          if (t.collectionCasts.filter((q) => q.type === "wall").length < 2)
            add("wall", {
              at: this.time + 0.6,
              until: this.time + 3.6,
              contacts: 0,
              damage: s.damage * 2,
            });
        } else if (type === "kite-keeper") {
          if (!t.collectionCasts.some((q) => q.type === "kite"))
            for (let i = 0; i < (t.level >= 6 ? 2 : 1); i++)
              add("kite", {
                angle: t.angle + i * 0.8,
                r: s.range * 0.92,
                at: this.time,
                until: this.time + 2.5,
                damage: s.damage * 0.6,
                hits: [],
              });
        } else if (type === "juggler") {
          for (let i = 0; i < 3; i++)
            add("club", {
              start: this.time + i * 0.1,
              at: this.time + 0.5 + i * 0.1,
              until: this.time + 1.3 + i * 0.1,
              angle: (i * TAU) / 3,
              px: t.x,
              py: t.y,
              damage: s.damage * 0.65,
            });
        } else if (type === "bonsai") {
          for (let i = 0; i < 3; i++) {
            const p = position(
              this.arena,
              e.lane,
              clamp(
                e.progress + (i - 1) * 35 + this.enemyVelocity(e) * 0.7,
                0,
                this.arena.paths[e.lane].total,
              ),
            );
            add("root", {
              x: p.x,
              y: p.y,
              at: this.time + 0.45 + i * 0.18,
              until: this.time + 1.5 + i * 0.18,
              r: 34 + t.level * 2,
            });
          }
        } else if (type === "paint-mixer")
          add("paint", {
            target: e.id,
            color: serial % 3,
            at: this.time + 0.3,
            until: this.time + 0.65,
          });
        else if (type === "bonewright") {
          add("bone", {
            target: e.id,
            at: this.time + 0.4,
            until: this.time + 0.7,
          });
          if ((t.boneCharge || 0) >= 4 && !(t.boneFistUntil > this.time)) {
            t.boneCharge -= 4;
            t.boneFistUntil = this.time + 12;
            t.boneFistAt = this.time;
          }
        } else if (type === "scarecrow") {
          add("crow", {
            at: this.time + 0.6,
            until: this.time + 1,
            px: t.x,
            py: t.y,
            damage: s.damage * 1.6,
          });
          if (serial % 4 === 0)
            add("fear", {
              at: this.time + 0.2,
              until: this.time + 0.8,
              r: s.range * 0.75,
            });
        } else if (type === "photocopier") {
          add("scan", {
            target: e.id,
            at: this.time + 0.45,
            until: this.time + 0.8,
          });
          if (
            serial % 4 === 0 &&
            this.devices.filter((d) => d.sourceId === t.id).length < 2 &&
            this.devices.length < 32
          ) {
            this.spawnReinforcement(
              t,
              { ...s, damage: s.damage * 0.45 },
              e.lane,
              "trooper",
            );
            const d = this.devices.at(-1);
            if (d) {
              d.paperCopy = true;
              d.copyKind = e.kind === "boss" ? "armored" : e.kind;
              d.hp = d.maxHp = 3 + t.level;
              d.speed *= 1.2;
            }
          }
        } else if (type === "survey-saucer")
          add("polygon", {
            at: this.time + 1.2,
            until: this.time + 1.8,
            sides: t.level >= 6 ? 6 : t.level >= 5 ? 5 : t.level >= 3 ? 4 : 3,
            r: 55 + t.level * 8,
            damage: s.damage * 2.6,
          });
      },
      updateCollection(t, dt) {
        const s = this.stats(t),
          stopped = t.stunUntil > this.time || t.disabledUntil > this.time;
        t.collectionCasts ??= [];
        if (
          t.kind === "bonewright" &&
          t.boneFistUntil > this.time &&
          !stopped &&
          this.time >= (t.boneFistAt || 0)
        ) {
          t.boneFistAt = this.time + 1.3;
          const e = this.targets(t, s)[0];
          if (e)
            t.collectionCasts.push({
              type: "fist",
              x: e.x,
              y: e.y,
              fromX: t.x,
              fromY: t.y,
              start: this.time,
              at: this.time + 0.4,
              until: this.time + 0.9,
              r: 45,
              damage: s.damage * 2.5,
              hitIds: [],
            });
        }
        for (const q of t.collectionCasts) {
          if (this.time < q.start || stopped) continue;
          const age = this.time - q.start,
            p = pose(t, q, this.time),
            valid = (e) => this.visibleTo(e, s) && dist(t, e) < s.range + 60;
          if (["quill", "crow", "club"].includes(q.type)) {
            if (q.type === "club" && age < 0.35) continue;
            for (const e of this.enemies)
              if (
                valid(e) &&
                q.hitIds.length < 125 &&
                !q.hitIds.includes(e.id) &&
                segment(e, { x: q.px, y: q.py }, p) <
                  (q.type === "crow" ? 20 : 13)
              ) {
                q.hitIds.push(e.id);
                this.hit(e, q.damage, t.owner, s.pierce, t);
                if (q.type === "quill" && !e.dead) {
                  e.poison = Math.max(e.poison || 0, q.damage * 0.18);
                  e.poisonUntil = this.time + (t.level >= 4 ? 5 : 3);
                  e.poisonOwner = t.owner;
                }
              }
            if (q.type === "club" && p.f >= 0.5 && !q.returned) {
              q.returned = true;
              if (t.level >= 4) q.hitIds = [];
            }
            q.px = p.x;
            q.py = p.y;
          } else if (q.type === "kite") {
            q.hits = (q.hits || []).filter((h) => h.at > this.time);
            for (const e of this.enemies)
              if (
                valid(e) &&
                q.hits.length < 125 &&
                !q.hits.some((h) => h.id === e.id) &&
                segment(e, t, p) < 14
              ) {
                q.hits.push({ id: e.id, at: this.time + 0.6 });
                this.hit(e, q.damage, t.owner, s.pierce, t);
              }
          } else if (this.time >= q.at) {
            if (q.type === "wall" && !q.broken) {
              for (const e of this.enemies)
                if (valid(e) && dist(e, q) < 34 && !q.hitIds.includes(e.id)) {
                  q.hitIds.push(e.id);
                  q.contacts++;
                  if (!(e.sandResist > this.time)) {
                    e.stunUntil = Math.max(
                      e.stunUntil || 0,
                      this.time + (e.kind === "boss" ? 0.08 : 0.4),
                    );
                    e.sandResist = this.time + 3;
                  }
                  if (q.contacts >= 2 + t.level) {
                    q.broken = true;
                    q.until = this.time + 0.5;
                    break;
                  }
                }
              if (this.time > q.until - 0.5) q.broken = true;
              if (q.broken && !q.hit) {
                q.hit = true;
                for (const e of this.enemies)
                  if (valid(e) && dist(e, q) < 65)
                    this.hit(e, q.damage, t.owner, s.pierce, t);
              }
            } else if (!q.hit && q.type !== "wall") {
              q.hit = true;
              for (const e of this.enemies) {
                if (!valid(e)) continue;
                let hit = false;
                if (["paint", "bone", "scan"].includes(q.type))
                  hit = e.id === q.target;
                else if (q.type === "polygon") hit = inside(e, polygon(q));
                else hit = dist(e, q) < q.r;
                if (!hit) continue;
                if (q.type === "fear") {
                  if (!(e.fearReady > this.time)) {
                    e.stunUntil = Math.max(
                      e.stunUntil || 0,
                      this.time + (e.kind === "boss" ? 0.12 : 0.6),
                    );
                    e.fearReady = this.time + 6;
                  }
                  continue;
                }
                this.hit(
                  e,
                  q.damage,
                  t.owner,
                  s.pierce || q.type === "bone",
                  t,
                );
                if (q.type === "root" && !e.dead && t.level >= 4) {
                  this.slowEnemy(e, 0.65, 1.5);
                  e.armor = Math.max(0, e.armor - 0.015);
                }
                if (q.type === "paint" && !e.dead) {
                  const prev = e.paintInkColor;
                  if (e.paintInkUntil > this.time && prev !== q.color) {
                    const pair = [prev, q.color].sort().join("");
                    q.reaction = pair;
                    e.paintInkUntil = 0;
                    if (pair === "01") e.armor = Math.max(0, e.armor - 0.08);
                    if (pair === "02") {
                      e.burn = Math.max(e.burn || 0, q.damage * 0.5);
                      e.burnUntil = this.time + 3;
                      e.burnOwner = t.owner;
                    }
                    if (pair === "12") {
                      this.slowEnemy(e, 0.65, 2);
                      e.poison = Math.max(e.poison || 0, q.damage * 0.35);
                      e.poisonUntil = this.time + 4;
                      e.poisonOwner = t.owner;
                    }
                  } else {
                    e.paintInkColor = q.color;
                    e.paintInkUntil = this.time + 5;
                  }
                  q.x = e.x;
                  q.y = e.y;
                }
              }
            }
          }
        }
        t.collectionCasts = t.collectionCasts.filter(
          (q) => q.until > this.time,
        );
      },
    });
  }
  function validState(t) {
    return (
      (t.boneCharge === undefined ||
        (Number.isFinite(t.boneCharge) &&
          t.boneCharge >= 0 &&
          t.boneCharge <= 8)) &&
      (t.collectionCasts === undefined ||
        (Array.isArray(t.collectionCasts) &&
          t.collectionCasts.length <= 48 &&
          t.collectionCasts.every(
            (q) =>
              q &&
              [
                "quill",
                "wall",
                "kite",
                "club",
                "root",
                "paint",
                "bone",
                "crow",
                "fear",
                "scan",
                "polygon",
                "fist",
              ].includes(q.type) &&
              [
                "start",
                "at",
                "until",
                "fromX",
                "fromY",
                "x",
                "y",
                "damage",
              ].every((k) => Number.isFinite(q[k])) &&
              Array.isArray(q.hitIds) &&
              q.hitIds.length <= 125 &&
              q.hitIds.every((id) => typeof id === "string") &&
              (!["quill", "club", "crow"].includes(q.type) ||
                ["px", "py"].every((k) => Number.isFinite(q[k]))) &&
              (!["root", "fear", "fist", "polygon", "kite"].includes(q.type) ||
                (Number.isFinite(q.r) && q.r > 0 && q.r < 4096)) &&
              (q.type !== "polygon" ||
                (Number.isInteger(q.sides) && q.sides >= 3 && q.sides <= 6)) &&
              (q.type !== "kite" || Number.isFinite(q.angle)) &&
              (q.type !== "paint" ||
                (Number.isInteger(q.color) && q.color >= 0 && q.color < 3)) &&
              (!["paint", "bone", "scan"].includes(q.type) ||
                typeof q.target === "string") &&
              (q.hits === undefined ||
                (Array.isArray(q.hits) &&
                  q.hits.length <= 125 &&
                  q.hits.every(
                    (h) => typeof h.id === "string" && Number.isFinite(h.at),
                  ))),
          )))
    );
  }
  const api = { definitions, ids, install, validState, pose, polygon };
  root.GridCollection = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
