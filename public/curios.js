(function (root) {
  "use strict";
  const C = 48,
    TAU = Math.PI * 2;
  const tier = (names, notes) =>
    names.map((name, i) => ({ name, note: notes[i] }));
  const definitions = [
    {
      id: "pinball",
      name: "Pinball",
      tag: "ACCELERATING RICOCHETS",
      family: "pinball",
      rarity: "rare",
      price: 360,
      unlock: 140,
      damage: 23,
      rate: 2.2,
      range: 3.3,
      air: true,
      color: "#edba7e",
      activeAbility: false,
      passiveText: "PASSIVE · MULTIBALL FROM LEVEL 3",
      desc: "Steel balls bounce between enemies, gaining speed and 25% damage per contact. From level 3, every fourth launch releases three balls. At max level, each launch has a 1 in 8 Jackpot chance: one giant 8-ball deals massive damage and bursts into coins on impact. The rolling ball reveals a future enemy defeat, tower upgrade or environment change, then makes it happen three seconds later and pays a cash bonus. No active ability.",
      upgrades: tier(
        [
          "Coin Slot",
          "Spring Loader",
          "Multiball",
          "Steel Bumpers",
          "Fast Table",
          "Jackpot",
        ],
        [
          "Launches a physical ball that can strike three different enemies.",
          "Harder shots with an additional ricochet.",
          "Every fourth launch releases three balls. Reveals hidden enemies.",
          "Armor-piercing steel and five contacts per ball.",
          "Stronger springs and six accelerating contacts.",
          "Seven contacts per normal ball; every third normal launch is Multiball. Every launch has a 1 in 8 chance for one giant Jackpot 8-ball: 40× direct damage, a shockwave and match cash on impact. A three-second future vision also guarantees an enemy defeat, a free upgrade or a terrain change with bonus cash.",
        ],
      ),
    },
    {
      id: "stitchwitch",
      name: "Stitchwitch",
      tag: "SEWN TRIPWIRES",
      family: "stitchwitch",
      rarity: "epic",
      price: 440,
      unlock: 190,
      damage: 33,
      rate: 2.6,
      range: 3.4,
      air: false,
      color: "#d3a6bb",
      activeAbility: true,
      ability: "Seam Ripper",
      abilityLevel: 5,
      abilityWave: 8,
      cooldown: 38,
      abilityText:
        "Unzips every laid stitch into a heavy cutting wave. Each enemy can be struck at most twice. Requires a laid stitch.",
      desc: "A sewing machine lays cutting thread across the road. Each stitch damages and briefly slows enemies crossing it. Seam Ripper tears the laid network apart.",
      upgrades: tier(
        [
          "Treadle",
          "Silver Thread",
          "Double Hem",
          "Steel Needle",
          "Seam Ripper",
          "Grand Tapestry",
        ],
        [
          "Four road stitches, each lasting seven seconds. Enemies can cross each only once.",
          "Sharper thread and hidden detection.",
          "Six simultaneous stitches and longer thread life.",
          "Armor-piercing thread and greater reach.",
          "Unlocks Seam Ripper at wave 8: snaps the network into damaging cuts.",
          "Eight stitches, stronger cuts and longer slowing effects.",
        ],
      ),
    },
    {
      id: "bubbleworks",
      name: "Bubbleworks",
      tag: "LIFT / DRIFT / POP",
      family: "bubbleworks",
      rarity: "epic",
      price: 510,
      unlock: 210,
      damage: 38,
      rate: 2.8,
      range: 3.2,
      air: true,
      color: "#97d1cc",
      activeAbility: false,
      passiveText: "PASSIVE · LIFT / DRIFT / POP",
      ability: "Bubble Burst",
      abilityLevel: 5,
      abilityWave: 8,
      cooldown: 42,
      abilityText:
        "Bubbles drift backward and burst automatically. No active ability.",
      desc: "Encloses an enemy in a floating bubble, drifts it back along the road and pops it against nearby enemies. Recently popped targets resist being lifted again.",
      upgrades: tier(
        [
          "Soap Pump",
          "Thick Film",
          "Prismatic Soap",
          "Double Wand",
          "Pressure Pump",
          "Burst Chamber",
        ],
        [
          "One short, 0.85-second bubble; its burst damages nearby enemies.",
          "A 1.25-second bubble, larger bursts and stronger soap pressure.",
          "Hidden detection, two-second bubbles and increased backward drift.",
          "Two simultaneous bubbles and armor-piercing bursts.",
          "Greater burst damage and faster soap production. No active ability.",
          "Three regular bubbles, wider bursts and longer drift.",
        ],
      ),
    },
    {
      id: "wrecking-ball",
      name: "Wrecking Ball",
      tag: "PENDULUM IMPACT",
      family: "wrecking-ball",
      rarity: "legendary",
      price: 680,
      unlock: 270,
      damage: 80,
      rate: 2.9,
      range: 2.9,
      air: false,
      color: "#dfb36b",
      activeAbility: false,
      passiveText: "PASSIVE · MOMENTUM AND IMPACT",
      ability: "Pendulum Impact",
      abilityLevel: 6,
      abilityWave: 12,
      cooldown: 48,
      abilityText:
        "Physical sweeps deal damage and a small push. No active ability.",
      desc: "A crane sweeps a chained steel ball through enemies. It builds momentum while idle for a heavier opening hit. Its collision follows the actual moving ball. Impacts give a small push, with a shared six-second knockback cooldown per enemy.",
      upgrades: tier(
        [
          "Yard Crane",
          "Long Chain",
          "Counterweight",
          "Reinforced Boom",
          "Heavy Pendulum",
          "Wrecking Crew",
        ],
        [
          "A physical sweep hits every enemy touched by the ball once.",
          "Longer chain and stronger impacts.",
          "Idle momentum adds up to 70% extra opening damage.",
          "Hidden detection and armor-piercing impacts.",
          "Quicker swings, a larger ball and heavier impacts.",
          "A heavier smooth steel ball with stronger impacts. No active ability.",
        ],
      ),
    },
  ].map((d) => ({
    variant: 0,
    base: "tdPlate",
    gun: "tdScout",
    passive: false,
    ability: "Multiball",
    abilityLevel: 5,
    abilityWave: 8,
    cooldown: 30,
    ...d,
  }));
  for (let i = definitions.length - 1; i >= 0; i--)
    if (["pinball", "stitchwitch"].includes(definitions[i].id))
      definitions.splice(i, 1);
  const ids = definitions.map((d) => d.id);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  function swingPose(t, time) {
    const s = t.swing,
      restAngle = (t.angle || 0) + 0.8;
    const targetRest = {
      x: t.x + Math.cos(restAngle) * 41,
      y: t.y + Math.sin(restAngle) * 41,
    };
    const rest =
      t.swing?.restX !== undefined
        ? { x: t.swing.restX, y: t.swing.restY }
        : t.wreckRest || targetRest;
    if (!s) return { ...rest, angle: restAngle, f: 0, striking: false };
    const f = clamp((time - s.start) / (s.end - s.start), 0, 1);
    const v = s.settle ? clamp((f - 0.18) / 0.6, 0, 1) : f;
    const ease = v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2,
      angle = s.angle + (ease - 0.5) * s.arc * (s.direction || 1);
    const arc = {
      x: t.x + Math.cos(angle) * s.reach,
      y: t.y + Math.sin(angle) * s.reach,
    };
    const mix = s.settle
      ? f < 0.18
        ? f / 0.18
        : f > 0.78
          ? (1 - f) / 0.22
          : 1
      : 1;
    const weight = mix * mix * (3 - 2 * mix);
    return {
      x: rest.x + (arc.x - rest.x) * weight,
      y: rest.y + (arc.y - rest.y) * weight,
      angle,
      f,
      striking: !s.settle || (f >= 0.18 && f <= 0.78),
    };
  }
  function bubbleLift(e, time) {
    const f = clamp(
      (time - e.bubbleStart) / (e.bubbleUntil - e.bubbleStart),
      0,
      1,
    );
    return Math.sin(f * Math.PI) * 34 + Math.sin(f * Math.PI * 5) * 2;
  }
  function segmentDistance(p, a, b) {
    const dx = b.x - a.x,
      dy = b.y - a.y,
      f = clamp(
        ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1),
        0,
        1,
      );
    return Math.hypot(p.x - a.x - dx * f, p.y - a.y - dy * f);
  }
  function install(Game, api) {
    const { dist, position, CASH_MULTIPLIER } = api;
    Object.assign(Game.prototype, {
      clearCurio(t) {
        t.balls = [];
        t.stitches = [];
        t.dolls = [];
        t.bubbles = [];
        t.swing = null;
        t.jackpotEffects = [];
      },
      fireCurio(t) {
        if (t.stunUntil > this.time || t.disabledUntil > this.time) return;
        const s = this.stats(t),
          targets = this.targets(t, s),
          e = targets[0];
        t.fireAt = this.time + Math.max(0.35, s.rate);
        if (!e) return;
        t.target = e.id;
        t.angle = Math.atan2(e.y - t.y, e.x - t.x);
        t.curioShotAt = this.time;
        if (t.kind === "pinball") {
          t.balls ??= [];
          if (t.balls.length >= 9) return;
          t.launches = (t.launches || 0) + 1;
          const jackpot = t.level >= 6 && this.towerRandom(t) < 1 / 8,
            multi =
              !jackpot &&
              t.level >= 3 &&
              t.launches % (t.level >= 6 ? 3 : 4) === 0;
          if (jackpot) t.jackpotAt = this.time;
          for (let i = 0; i < (multi ? 3 : 1) && t.balls.length < 9; i++)
            t.balls.push({
              x: t.x,
              y: t.y - 7,
              px: t.x,
              py: t.y - 7,
              target: targets[i % targets.length].id,
              born: this.time + i * 0.1,
              until: this.time + 7,
              speed: jackpot ? 430 : 280,
              damage: s.damage * (jackpot ? 40 : 1),
              jackpot,
              jackpotPaid: false,
              maxHits: jackpot ? 1 : [0, 3, 4, 4, 5, 6, 7][t.level],
              hitIds: [],
              trail: [],
              returning: false,
            });
          if (jackpot) this.beginFortune(t, t.balls.at(-1));
          if (multi) t.multiballAt = this.time;
        } else if (t.kind === "stitchwitch") {
          t.stitches ??= [];
          const cap = t.level >= 6 ? 8 : t.level >= 3 ? 6 : 4;
          const path = this.arena.paths[e.lane];
          let progress = Math.min(path.total - C * 0.3, e.progress + C * 0.45);
          for (
            let i = 0;
            i < cap &&
            t.stitches.some(
              (q) =>
                q.lane === e.lane && Math.abs(q.progress - progress) < C * 0.55,
            );
            i++
          )
            progress = clamp(
              progress + (i % 2 ? -1 : 1) * C * (0.7 + i * 0.25),
              0,
              path.total,
            );
          const at = position(this.arena, e.lane, progress);
          if (dist(t, at) > s.range + C * 0.4) return;
          if (t.stitches.length >= cap) t.stitches.shift();
          t.stitches.push({
            lane: e.lane,
            progress,
            x: at.x,
            y: at.y,
            angle: at.angle,
            born: this.time,
            ready: this.time + 0.35,
            until: this.time + (t.level >= 3 ? 10 : 7),
            hitIds: [],
            damage: s.damage,
          });
        } else if (t.kind === "bubbleworks") {
          t.bubbles ??= [];
          const cap = t.level >= 6 ? 3 : t.level >= 4 ? 2 : 1;
          const target = targets.find(
            (q) =>
              !(q.bubbleUntil > this.time) &&
              !(q.bubbleImmuneUntil > this.time) &&
              !(q.hydraHeldUntil > this.time),
          );
          if (target && t.bubbles.length < cap)
            this.makeBubble(t, target, false, 0);
        } else if (t.kind === "wrecking-ball" && !t.swing)
          this.beginWreck(t, e);
      },
      curioTrace(t, e, type, origin = t) {
        t.curioTraces ??= [];
        t.curioTraces.push({
          x: e.x,
          y: e.y,
          fromX: origin.x,
          fromY: origin.y,
          start: this.time,
          until: this.time + 0.25,
          type,
        });
        t.curioTraces = t.curioTraces.slice(-12);
      },
      makeBubble(t, e, party, index = 0) {
        if (e.dead || e.bubbleUntil > this.time) return false;
        const s = this.stats(t);
        if (e.kind === "boss" || e.miniboss) {
          this.hit(e, s.damage * (party ? 2 : 1), t.owner, s.pierce, t);
          this.slowEnemy(e, 0.7, 1.4);
          this.curioTrace(t, e, "suds");
          e.bubbleImmuneUntil = this.time + 1;
          return true;
        }
        t.bubbles ??= [];
        if (t.bubbles.length >= 9) return false;
        const duration =
          (t.level === 1 ? 0.85 : t.level === 2 ? 1.25 : 2) +
          (party ? index * 0.16 : 0);
        e.bubbleStart = this.time;
        e.bubbleUntil = this.time + duration;
        e.bubbleSource = t.id;
        e.bubbleFrom = e.progress;
        e.bubbleTo = Math.max(0, e.progress - C * (t.level >= 3 ? 1.3 : 0.8));
        e.bubbleImmuneUntil = e.bubbleUntil + 3;
        e.silencedUntil = Math.max(e.silencedUntil || 0, e.bubbleUntil);
        e.warnUntil = e.attackWarnUntil = e.skillWarnUntil = 0;
        t.bubbles.push({
          id: e.id,
          start: this.time,
          until: e.bubbleUntil,
          damage: s.damage * (party ? 1.8 : 1),
          party,
        });
        return true;
      },
      beginWreck(t, e) {
        const s = this.stats(t),
          angle = Math.atan2(e.y - t.y, e.x - t.x),
          momentum =
            t.level >= 3
              ? clamp((this.time - (t.lastSwingAt ?? this.time - 3)) / 3, 0, 1)
              : 0;
        t.swing = {
          start: this.time,
          end: this.time + (t.level >= 5 ? 1.05 : 1.3),
          angle,
          arc: 3.1,
          reach: clamp(dist(t, e), C, s.range),
          damage: s.damage * (1 + momentum * 0.7),
          full: false,
          settle: true,
          restX: t.wreckRest?.x ?? t.x + Math.cos(angle + 0.8) * 41,
          restY: t.wreckRest?.y ?? t.y + Math.sin(angle + 0.8) * 41,
          hitIds: [],
        };
        const p = swingPose(t, this.time);
        t.swing.px = p.x;
        t.swing.py = p.y;
        t.lastSwingAt = this.time;
        t.fireAt = Math.max(t.fireAt, t.swing.end + 0.1);
      },
      curioAbility(t) {
        const s = this.stats(t),
          d = definitions.find((d) => d.id === t.kind),
          targets = this.targets(t, s);
        if (t.kind === "stitchwitch") {
          const stitches = (t.stitches || []).filter(
            (q) => q.ready <= this.time && q.until > this.time,
          );
          if (!stitches.length)
            return { ok: false, reason: "No stitches laid yet." };
          const counts = new Map();
          for (const q of stitches)
            for (const e of this.enemies)
              if (
                this.visibleTo(e, s) &&
                e.lane === q.lane &&
                Math.abs(e.progress - q.progress) < C * 1.1 &&
                (counts.get(e.id) || 0) < 2
              ) {
                counts.set(e.id, (counts.get(e.id) || 0) + 1);
                this.hit(e, s.damage * 3.5, t.owner, true, t);
              }
          t.ripped = stitches.map((q) => ({
            ...q,
            start: this.time,
            until: this.time + 0.8,
          }));
          t.stitches = [];
        } else
          return { ok: false, reason: "This tower has no active ability." };
        t.abilityReady = this.time + d.cooldown;
        this.emit("ability", { x: t.x, y: t.y, kind: t.kind });
        return { ok: true };
      },
      updateCurioEnemy(e, dt) {
        if (e.bubbleUntil > this.time) {
          if (!this.towers.some((t) => t.id === e.bubbleSource)) {
            e.bubbleUntil = this.time;
            return false;
          }
          const f = clamp(
            (this.time - e.bubbleStart) / (e.bubbleUntil - e.bubbleStart),
            0,
            1,
          );
          e.progress =
            e.bubbleFrom + (e.bubbleTo - e.bubbleFrom) * (f * f * (3 - 2 * f));
          const at = position(this.arena, e.lane, e.progress);
          Object.assign(e, at);
          return true;
        }
        return false;
      },
      updateCurio(t, dt) {
        const s = this.stats(t),
          stopped = t.stunUntil > this.time || t.disabledUntil > this.time;
        if (t.kind === "wrecking-ball" && !t.swing) {
          const a = (t.angle || 0) + 0.8,
            target = { x: t.x + Math.cos(a) * 41, y: t.y + Math.sin(a) * 41 };
          t.wreckRest ??= target;
          const f = 1 - Math.exp(-10 * dt);
          t.wreckRest.x += (target.x - t.wreckRest.x) * f;
          t.wreckRest.y += (target.y - t.wreckRest.y) * f;
        }
        t.curioTraces = (t.curioTraces || []).filter(
          (q) => q.until > this.time,
        );
        t.ripped = (t.ripped || []).filter((q) => q.until > this.time);
        t.popEffects = (t.popEffects || []).filter((q) => q.until > this.time);
        if (t.kind === "pinball") {
          t.jackpotEffects = (t.jackpotEffects || []).filter(
            (q) => q.until > this.time,
          );
          for (const b of t.balls || []) {
            if (this.time < b.born || b.until <= this.time) continue;
            let e = this.enemies.find(
              (e) =>
                e.id === b.target &&
                this.visibleTo(e, s) &&
                dist(t, e) < s.range * 1.4,
            );
            if (!e && !b.returning) {
              e = this.targets(t, { ...s, range: s.range * 1.4 })
                .filter((e) => !b.hitIds.includes(e.id))
                .sort((a, c) => dist(a, b) - dist(c, b))[0];
              b.target = e?.id || null;
              if (!e) b.returning = true;
            }
            const aim = e || t,
              distance = dist(b, aim),
              travel = (b.fortuneAt > this.time ? 12 : b.speed) * dt;
            b.px = b.x;
            b.py = b.y;
            b.x += (aim.x - b.x) * Math.min(1, travel / (distance || 1));
            b.y += (aim.y - b.y) * Math.min(1, travel / (distance || 1));
            b.trail.push({ x: b.x, y: b.y });
            if (b.trail.length > 8) b.trail.shift();
            if (
              !(b.fortuneAt > this.time) &&
              dist(b, aim) < (b.returning ? 8 : b.jackpot ? 30 : 15)
            ) {
              if (b.returning) {
                b.until = this.time;
                continue;
              }
              this.hit(e, b.damage, t.owner, s.pierce || b.jackpot, t);
              if (b.jackpot && !b.jackpotPaid) {
                b.jackpotPaid = true;
                for (const q of this.enemies)
                  if (q !== e && this.visibleTo(q, s) && dist(q, e) < C * 1.6)
                    this.hit(q, b.damage * 0.35, t.owner, true, t);
                const payout = this.addCash(
                  Math.round(250 + this.wave * 15) * CASH_MULTIPLIER,
                  t.owner,
                );
                t.jackpotEffects ??= [];
                t.jackpotEffects.push({
                  x: e.x,
                  y: e.y,
                  start: this.time,
                  until: this.time + 1.5,
                  payout,
                });
                if (t.jackpotEffects.length > 6) t.jackpotEffects.shift();
                t.lastJackpotCash = payout;
                t.jackpots = (t.jackpots || 0) + 1;
                this.emit("cash", { x: e.x, y: e.y, value: payout });
                b.until = this.time;
                b.hitIds.push(e.id);
                continue;
              }
              b.hitIds.push(e.id);
              b.bounceAt = this.time;
              b.damage *= 1.25;
              b.speed = Math.min(700, b.speed + 65);
              const next = this.targets(t, { ...s, range: s.range * 1.4 })
                .filter((q) => !b.hitIds.includes(q.id) && dist(q, e) < C * 2.7)
                .sort((a, c) => dist(a, b) - dist(c, b))[0];
              b.returning = b.hitIds.length >= b.maxHits || !next;
              b.target = b.returning ? null : next.id;
            }
          }
          t.balls = (t.balls || []).filter((b) => b.until > this.time);
        } else if (t.kind === "stitchwitch") {
          t.stitches = (t.stitches || []).filter((q) => q.until > this.time);
          if (!stopped)
            for (const q of t.stitches) {
              if (q.ready > this.time) continue;
              for (const e of this.enemies)
                if (
                  this.visibleTo(e, s) &&
                  e.lane === q.lane &&
                  Math.abs(e.progress - q.progress) < C * 0.35 &&
                  !q.hitIds.includes(e.id) &&
                  q.hitIds.length < 125
                ) {
                  q.hitIds.push(e.id);
                  q.hitAt = this.time;
                  this.hit(e, q.damage, t.owner, s.pierce, t);
                  if (!e.dead)
                    this.slowEnemy(e, 0.65, t.level >= 6 ? 1.5 : 0.8);
                }
            }
        } else if (t.kind === "bubbleworks") {
          const keep = [];
          for (const q of t.bubbles || []) {
            const e = this.enemies.find((e) => e.id === q.id && !e.dead);
            if (!e) continue;
            if (q.until > this.time) {
              keep.push(q);
              continue;
            }
            e.bubbleUntil = this.time;
            t.popEffects.push({
              x: e.x,
              y: e.y,
              start: this.time,
              until: this.time + 0.55,
              party: q.party,
            });
            for (const target of this.enemies)
              if (
                this.visibleTo(target, s) &&
                dist(target, e) < C * (t.level >= 6 ? 1.25 : 0.85)
              )
                this.hit(
                  target,
                  q.damage * (target === e ? 1 : 0.55),
                  t.owner,
                  s.pierce,
                  t,
                );
          }
          t.bubbles = keep;
        } else if (t.kind === "wrecking-ball" && t.swing) {
          const swing = t.swing,
            at = swingPose(t, this.time);
          if (!stopped && at.striking)
            for (const e of this.enemies)
              if (
                this.visibleTo(e, s) &&
                !swing.hitIds.includes(e.id) &&
                segmentDistance(e, { x: swing.px, y: swing.py }, at) <
                  (t.level >= 5 ? 44 : 33)
              ) {
                swing.hitIds.push(e.id);
                swing.hitAt = this.time;
                this.hit(e, swing.damage, t.owner, s.pierce, t);
                if (
                  !e.dead &&
                  t.level >= 4 &&
                  !(e.wreckPushReady > this.time)
                ) {
                  e.wreckPushLeft = Math.min(
                    e.progress,
                    e.kind === "boss" ? 3 : e.miniboss ? 7 : 16,
                  );
                  e.wreckPushReady = this.time + 6;
                }
              }
          swing.px = at.x;
          swing.py = at.y;
          if (this.time >= swing.end) {
            t.wreckRest = { x: at.x, y: at.y };
            t.swing = null;
          }
        }
      },
    });
  }
  function validState(t) {
    const finite = (v, keys) => v && keys.every((k) => Number.isFinite(v[k]));
    const bounded = (key, n, check) =>
      t[key] === undefined ||
      (Array.isArray(t[key]) && t[key].length <= n && t[key].every(check));
    const idList = (list) =>
      Array.isArray(list) &&
      list.length <= 125 &&
      list.every((id) => typeof id === "string" && id.length < 64);
    return (
      bounded(
        "jackpotEffects",
        6,
        (q) =>
          finite(q, ["x", "y", "start", "until", "payout"]) && q.payout >= 0,
      ) &&
      bounded(
        "balls",
        9,
        (b) =>
          finite(b, [
            "x",
            "y",
            "px",
            "py",
            "born",
            "until",
            "speed",
            "damage",
            "maxHits",
          ]) &&
          idList(b.hitIds) &&
          (b.jackpot === undefined || typeof b.jackpot === "boolean") &&
          (b.jackpotPaid === undefined || typeof b.jackpotPaid === "boolean") &&
          Array.isArray(b.trail) &&
          b.trail.length <= 8 &&
          b.trail.every((p) => finite(p, ["x", "y"])),
      ) &&
      bounded(
        "stitches",
        8,
        (q) =>
          finite(q, [
            "lane",
            "progress",
            "x",
            "y",
            "angle",
            "born",
            "ready",
            "until",
            "damage",
          ]) && idList(q.hitIds),
      ) &&
      bounded(
        "dolls",
        3,
        (q) =>
          typeof q.id === "string" && finite(q, ["start", "until", "fireAt"]),
      ) &&
      bounded(
        "bubbles",
        9,
        (q) =>
          typeof q.id === "string" && finite(q, ["start", "until", "damage"]),
      ) &&
      bounded("ripped", 8, (q) =>
        finite(q, ["x", "y", "angle", "start", "until"]),
      ) &&
      bounded("popEffects", 9, (q) =>
        finite(q, ["x", "y", "start", "until"]),
      ) &&
      bounded("curioTraces", 12, (q) =>
        finite(q, ["x", "y", "fromX", "fromY", "start", "until"]),
      ) &&
      (!t.swing ||
        (finite(t.swing, [
          "start",
          "end",
          "angle",
          "arc",
          "reach",
          "damage",
          "px",
          "py",
        ]) &&
          t.swing.end > t.swing.start &&
          idList(t.swing.hitIds)))
    );
  }
  const api = {
    definitions,
    ids,
    install,
    validState,
    swingPose,
    bubbleLift,
    segmentDistance,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.GridCurios = api;
})(globalThis);
