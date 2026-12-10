(function (root) {
  "use strict";
  const C = 48,
    TAU = Math.PI * 2,
    clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const definitions = [
    {
      id: "sandcastle",
      name: "Sandcastle",
      tag: "BUILD / CRUMBLE",
      price: 620,
      damage: 38,
      rate: 3.1,
      range: 3.2,
      color: "#dcc18c",
      desc: "Raises short-lived sand walls ahead of enemies. Walls absorb contacts, briefly halt the advance, then crumble into a damaging cloud.",
      unlock: 217,
      rarity: "rare",
      family: "sandcastle",
      variant: 0,
      base: "tdPlate",
      gun: "tdScout",
      air: false,
      passive: false,
      activeAbility: false,
      ability: "BUILD / CRUMBLE",
      passiveText: "PASSIVE \u00b7 BUILD / CRUMBLE",
      abilityLevel: 6,
      abilityWave: 12,
      cooldown: 30,
      upgrades: [
        {
          name: "Bucket Fort",
          note: "Raises short-lived sand walls ahead of enemies. Walls absorb contacts, briefly halt the advance, then crumble into a damaging cloud.",
        },
        {
          name: "Packed Sand",
          note: "Raises short-lived sand walls ahead of enemies. Walls absorb contacts, briefly halt the advance, then crumble into a damaging cloud.",
        },
        {
          name: "Twin Ramparts",
          note: "Raises short-lived sand walls ahead of enemies. Walls absorb contacts, briefly halt the advance, then crumble into a damaging cloud.",
        },
        {
          name: "Stone Shells",
          note: "Raises short-lived sand walls ahead of enemies. Walls absorb contacts, briefly halt the advance, then crumble into a damaging cloud.",
        },
        {
          name: "High Tide Wall",
          note: "Raises short-lived sand walls ahead of enemies. Walls absorb contacts, briefly halt the advance, then crumble into a damaging cloud.",
        },
        {
          name: "Citadel of Sand",
          note: "Fully developed mechanism with stronger impacts and improved coverage.",
        },
      ],
    },
    {
      id: "paint-mixer",
      name: "Paint Mixer",
      tag: "COLOR REACTION",
      price: 680,
      damage: 22,
      rate: 1.1,
      range: 3.5,
      color: "#d8b589",
      desc: "Cycles red, blue and yellow paint. Combining colors creates burning orange, slowing poisonous green or armor-breaking purple. At max tier, chooses a pigment every eight seconds: enemies coated mostly in that color take 35% extra damage from the defense.",
      unlock: 238,
      rarity: "rare",
      family: "paint-mixer",
      variant: 0,
      base: "tdPlate",
      gun: "tdScout",
      air: true,
      passive: false,
      activeAbility: false,
      ability: "COLOR REACTION",
      passiveText: "PASSIVE \u00b7 COLOR REACTION",
      abilityLevel: 6,
      abilityWave: 12,
      cooldown: 30,
      upgrades: [
        {
          name: "Paint Tin",
          note: "Cycles red, blue and yellow paint. Combining colors creates burning orange, slowing poisonous green or armor-breaking purple. At max tier, chooses a pigment every eight seconds: enemies coated mostly in that color take 35% extra damage from the defense.",
        },
        {
          name: "Pressure Hose",
          note: "Cycles red, blue and yellow paint. Combining colors creates burning orange, slowing poisonous green or armor-breaking purple. At max tier, chooses a pigment every eight seconds: enemies coated mostly in that color take 35% extra damage from the defense.",
        },
        {
          name: "Primary Colors",
          note: "Cycles red, blue and yellow paint. Combining colors creates burning orange, slowing poisonous green or armor-breaking purple. At max tier, chooses a pigment every eight seconds: enemies coated mostly in that color take 35% extra damage from the defense.",
        },
        {
          name: "Reactive Pigment",
          note: "Cycles red, blue and yellow paint. Combining colors creates burning orange, slowing poisonous green or armor-breaking purple. At max tier, chooses a pigment every eight seconds: enemies coated mostly in that color take 35% extra damage from the defense.",
        },
        {
          name: "Twin Nozzles",
          note: "Cycles red, blue and yellow paint. Combining colors creates burning orange, slowing poisonous green or armor-breaking purple. At max tier, chooses a pigment every eight seconds: enemies coated mostly in that color take 35% extra damage from the defense.",
        },
        {
          name: "Chosen Pigment",
          note: "Fully developed mechanism with stronger impacts and improved coverage.",
        },
      ],
    },
    {
      id: "photocopier",
      name: "Photocopier",
      tag: "SCAN / PRINT",
      price: 1300,
      damage: 45,
      rate: 1.8,
      range: 3.8,
      color: "#b4c9c4",
      desc: "Scans enemies with a narrow light bar. Every fourth scan prints a fragile paper decoy that runs from the base against the enemy flow. At maximum level it can copy bosses, with heavily reduced health and damage.",
      unlock: 455,
      rarity: "epic",
      family: "photocopier",
      variant: 0,
      base: "tdPlate",
      gun: "tdScout",
      air: true,
      passive: false,
      activeAbility: false,
      ability: "SCAN / PRINT",
      passiveText: "PASSIVE \u00b7 SCAN / PRINT",
      abilityLevel: 6,
      abilityWave: 12,
      cooldown: 30,
      upgrades: [
        {
          name: "Office Copier",
          note: "Scans enemies with a narrow light bar. Every fourth scan prints a fragile paper decoy that runs from the base against the enemy flow. At maximum level it can copy bosses, with heavily reduced health and damage.",
        },
        {
          name: "Fresh Toner",
          note: "Scans enemies with a narrow light bar. Every fourth scan prints a fragile paper decoy that runs from the base against the enemy flow. At maximum level it can copy bosses, with heavily reduced health and damage.",
        },
        {
          name: "Fast Scanner",
          note: "Scans enemies with a narrow light bar. Every fourth scan prints a fragile paper decoy that runs from the base against the enemy flow. At maximum level it can copy bosses, with heavily reduced health and damage.",
        },
        {
          name: "Duplex Tray",
          note: "Scans enemies with a narrow light bar. Every fourth scan prints a fragile paper decoy that runs from the base against the enemy flow. At maximum level it can copy bosses, with heavily reduced health and damage.",
        },
        {
          name: "Heavy Cardstock",
          note: "Scans enemies with a narrow light bar. Every fourth scan prints a fragile paper decoy that runs from the base against the enemy flow. At maximum level it can copy bosses, with heavily reduced health and damage.",
        },
        {
          name: "Boss Edition",
          note: "Fully developed mechanism with stronger impacts and improved coverage.",
        },
      ],
    },
  ];
  for (let i = definitions.length - 1; i >= 0; i--)
    if (["sandcastle", "paint-mixer"].includes(definitions[i].id))
      definitions.splice(i, 1);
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
    const { dist, position } = api;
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
        if (type === "sandcastle") {
          if (t.collectionCasts.filter((q) => q.type === "wall").length < 2)
            add("wall", {
              at: this.time + 0.6,
              until: this.time + 3.6,
              contacts: 0,
              damage: s.damage * 2,
            });
        } else if (type === "paint-mixer")
          add("paint", {
            target: e.id,
            color: serial % 3,
            at: this.time + 0.3,
            until: this.time + 0.65,
          });
        else if (type === "photocopier") {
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
              d.copyBoss = t.level >= 6 && e.kind === "boss";
              d.copyKind =
                e.kind === "boss" ? (d.copyBoss ? "boss" : "armored") : e.kind;
              d.copyBossType = e.bossType || 0;
              d.copyName = e.name || "Paper Copy";
              if (d.copyBoss) {
                d.damage = Math.min(s.damage * 2, e.maxHp * 0.005);
                d.hp = d.maxHp = Math.min(
                  60,
                  Math.max(15, Math.round(e.maxHp * 0.015)),
                );
                d.range = C * 2.4;
                d.splash = C * 0.9;
                d.rate = 1.5;
                d.speed = -30;
                d.until = this.time + 25;
              }
              if (!d.copyBoss) d.hp = d.maxHp = 3 + t.level;
              d.speed *= 1.2;
            }
          }
        }
      },
      choosePaintColor(t) {
        if (!(t.level >= 6)) return;
        t.chosenPaint = (t.chosenPaint ?? -1) + 1;
        t.chosenPaint %= 3;
        t.paintChooseAt = this.time;
        t.paintChooseNext = this.time + 8;
      },
      updateCollection(t, dt) {
        const s = this.stats(t),
          stopped = t.stunUntil > this.time || t.disabledUntil > this.time;
        t.collectionCasts ??= [];
        if (t.kind === "paint-mixer" && t.level >= 6 && !stopped) {
          if (!(t.paintChooseNext > this.time)) this.choosePaintColor(t);
          for (const e of this.enemies)
            if (
              !e.dead &&
              e.paintCoatUntil > this.time &&
              e.paintCoats?.[t.chosenPaint] > 0 &&
              e.paintCoats[t.chosenPaint] === Math.max(...e.paintCoats) &&
              dist(t, e) < s.range
            ) {
              e.paintVulnerableColor = t.chosenPaint;
              e.paintVulnerableUntil = Math.max(
                e.paintVulnerableUntil || 0,
                this.time + 0.4,
              );
            }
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
                if (q.type === "paint") {
                  if (!(e.paintCoatUntil > this.time)) e.paintCoats = [0, 0, 0];
                  e.paintCoats ??= [0, 0, 0];
                  e.paintCoats[q.color] = Math.min(
                    20,
                    e.paintCoats[q.color] + 1,
                  );
                  e.paintCoatUntil = this.time + 8;
                  const dominant = Math.max(...e.paintCoats);
                  if (
                    t.level >= 6 &&
                    e.paintCoats[t.chosenPaint] === dominant &&
                    e.paintCoats[t.chosenPaint] > 0
                  ) {
                    e.paintVulnerableUntil = this.time + 5;
                    e.paintVulnerableColor = t.chosenPaint;
                    e.paintVulnerableAt = this.time;
                  }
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
