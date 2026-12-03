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
      desc: "Steel balls bounce between enemies, gaining speed and 25% damage per contact. From level 3, every fourth launch releases three balls. No active ability.",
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
          "Seven contacts per ball; every third launch is Multiball.",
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
      id: "puppeteer",
      name: "Puppeteer",
      tag: "TURN THE WAVE",
      family: "puppeteer",
      rarity: "mythic",
      price: 780,
      unlock: 310,
      damage: 27,
      rate: 3.1,
      range: 3.5,
      air: true,
      color: "#bfa1c9",
      activeAbility: true,
      ability: "Curtain Call",
      abilityLevel: 6,
      abilityWave: 12,
      cooldown: 55,
      abilityText:
        "Controls up to three normal enemies for six seconds. They fire at nearby enemies. Bosses and minibosses resist control and receive direct damage instead.",
      desc: "Suspends an enemy on strings and makes it shoot its own wave. Bosses resist control. A controlled enemy cannot escape or be targeted by friendly towers.",
      upgrades: tier(
        [
          "Travelling Stage",
          "Painted Faces",
          "Silver Strings",
          "Double Act",
          "Needle Volley",
          "Curtain Call",
        ],
        [
          "One puppet fires at nearby enemies for 3.5 seconds, then returns to the wave.",
          "Stronger puppet needles and longer reach.",
          "Hidden detection and four-second performances.",
          "Two simultaneous puppets and armor-piercing needles.",
          "Puppets fire faster and stay for 4.5 seconds.",
          "Unlocks Curtain Call at wave 12: three puppets perform together for six seconds.",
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
      activeAbility: true,
      ability: "Foam Party",
      abilityLevel: 5,
      abilityWave: 8,
      cooldown: 42,
      abilityText:
        "Encloses up to six nearby enemies in oversized bubbles. They drift backward, then burst in a staggered chain. Bosses resist lifting.",
      desc: "Encloses an enemy in a floating bubble, drifts it back along the road and pops it against nearby enemies. Recently popped targets resist being lifted again.",
      upgrades: tier(
        [
          "Soap Pump",
          "Thick Film",
          "Prismatic Soap",
          "Double Wand",
          "Foam Party",
          "Burst Chamber",
        ],
        [
          "One floating bubble; its burst damages nearby enemies.",
          "Larger bursts and stronger soap pressure.",
          "Hidden detection and increased backward drift.",
          "Two simultaneous bubbles and armor-piercing bursts.",
          "Unlocks Foam Party at wave 8: six staggered, oversized bubbles.",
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
      activeAbility: true,
      ability: "Demolition Sweep",
      abilityLevel: 6,
      abilityWave: 12,
      cooldown: 48,
      abilityText:
        "Swings a reinforced ball through a complete circle, striking each enemy once. Ordinary enemies are knocked back; bosses resist displacement.",
      desc: "A crane sweeps a chained steel ball through enemies. It builds momentum while idle for a heavier opening hit. Its collision follows the actual moving ball.",
      upgrades: tier(
        [
          "Yard Crane",
          "Long Chain",
          "Counterweight",
          "Reinforced Boom",
          "Heavy Pendulum",
          "Demolition Sweep",
        ],
        [
          "A physical sweep hits every enemy touched by the ball once.",
          "Longer chain and stronger impacts.",
          "Idle momentum adds up to 70% extra opening damage.",
          "Hidden detection and armor-piercing impacts.",
          "Quicker swings, a larger ball and heavier impacts.",
          "Unlocks Demolition Sweep at wave 12: a full circle with ordinary-enemy knockback.",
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
  const ids = definitions.map((d) => d.id);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  function swingPose(t, time) {
    const s = t.swing;
    if (!s) return { x: t.x + 24, y: t.y + 5, angle: 0, f: 0 };
    const f = clamp((time - s.start) / (s.end - s.start), 0, 1),
      ease = f * f * (3 - 2 * f),
      angle = s.angle + (ease - 0.5) * s.arc;
    return {
      x: t.x + Math.cos(angle) * s.reach,
      y: t.y + Math.sin(angle) * s.reach,
      angle,
      f,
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
    const { dist, position } = api;
    Object.assign(Game.prototype, {
      clearCurio(t) {
        t.balls = [];
        t.stitches = [];
        t.dolls = [];
        t.bubbles = [];
        t.swing = null;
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
          t.launches = (t.launches || 0) + 1;
          const multi =
            t.level >= 3 && t.launches % (t.level >= 6 ? 3 : 4) === 0;
          for (let i = 0; i < (multi ? 3 : 1) && t.balls.length < 9; i++)
            t.balls.push({
              x: t.x,
              y: t.y - 7,
              px: t.x,
              py: t.y - 7,
              target: targets[i % targets.length].id,
              born: this.time + i * 0.1,
              until: this.time + 7,
              speed: 280,
              damage: s.damage,
              maxHits: [0, 3, 4, 4, 5, 6, 7][t.level],
              hitIds: [],
              trail: [],
              returning: false,
            });
          t.multiballAt = multi ? this.time : t.multiballAt;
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
        } else if (t.kind === "puppeteer") {
          t.dolls ??= [];
          const cap = t.level >= 4 ? 2 : 1;
          const target = targets.find(
            (q) =>
              !q.miniboss &&
              q.kind !== "boss" &&
              !(q.controlImmuneUntil > this.time) &&
              !(q.bubbleUntil > this.time),
          );
          if (target && t.dolls.filter((q) => q.until > this.time).length < cap)
            this.makePuppet(
              t,
              target,
              t.level >= 5 ? 4.5 : t.level >= 3 ? 4 : 3.5,
            );
          else {
            this.hit(e, s.damage * 1.4, t.owner, s.pierce, t);
            this.curioTrace(t, e, "needle");
          }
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
          this.beginWreck(t, e, false);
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
      makePuppet(t, e, duration) {
        if (
          e.dead ||
          e.kind === "boss" ||
          e.miniboss ||
          e.puppetUntil > this.time
        )
          return false;
        t.dolls ??= [];
        if (t.dolls.filter((q) => q.until > this.time).length >= 3)
          return false;
        e.puppetStart = this.time;
        e.puppetUntil = this.time + duration;
        e.puppetSource = t.id;
        e.controlImmuneUntil = e.puppetUntil + 5;
        e.silencedUntil = Math.max(e.silencedUntil || 0, e.puppetUntil);
        e.warnUntil = e.attackWarnUntil = e.skillWarnUntil = 0;
        t.dolls.push({
          id: e.id,
          start: this.time,
          until: e.puppetUntil,
          fireAt: this.time + 0.3,
        });
        this.curioTrace(t, e, "string");
        return true;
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
        const duration = 2 + (party ? index * 0.16 : 0);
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
      beginWreck(t, e, full) {
        const s = this.stats(t),
          angle = Math.atan2(e.y - t.y, e.x - t.x),
          momentum =
            t.level >= 3
              ? clamp((this.time - (t.lastSwingAt ?? this.time - 3)) / 3, 0, 1)
              : 0;
        t.swing = {
          start: this.time,
          end: this.time + (full ? 2 : t.level >= 5 ? 0.9 : 1.15),
          angle,
          arc: full ? TAU : 2.6,
          reach: clamp(dist(t, e), C, s.range),
          damage: s.damage * (full ? 3 : 1 + momentum * 0.7),
          full,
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
        } else if (t.kind === "puppeteer") {
          const normals = targets.filter(
            (e) =>
              !e.miniboss &&
              e.kind !== "boss" &&
              !(e.controlImmuneUntil > this.time) &&
              !(e.bubbleUntil > this.time),
          );
          if (!normals.length && !targets.length)
            return { ok: false, reason: "No enemy within stage reach." };
          for (const doll of t.dolls || []) {
            doll.until = this.time;
            const e = this.enemies.find((e) => e.id === doll.id);
            if (e) e.puppetUntil = this.time;
          }
          t.dolls = [];
          for (const e of normals.slice(0, 3)) this.makePuppet(t, e, 6);
          for (const e of targets
            .filter((e) => e.kind === "boss" || e.miniboss)
            .slice(0, 3)) {
            this.hit(e, s.damage * 4, t.owner, true, t);
            this.curioTrace(t, e, "needle");
          }
          t.curtainAt = this.time;
        } else if (t.kind === "bubbleworks") {
          const pool = targets.filter(
            (e) =>
              !(e.bubbleUntil > this.time) &&
              !(e.bubbleImmuneUntil > this.time) &&
              !(e.hydraHeldUntil > this.time),
          );
          if (!pool.length)
            return { ok: false, reason: "No enemy ready to be enclosed." };
          pool
            .slice(0, Math.max(0, 9 - (t.bubbles?.length || 0)))
            .slice(0, 6)
            .forEach((e, i) => this.makeBubble(t, e, true, i));
          t.partyAt = this.time;
        } else if (t.kind === "wrecking-ball") {
          if (!targets.length)
            return { ok: false, reason: "No enemy within chain reach." };
          this.beginWreck(t, targets[0], true);
        } else
          return { ok: false, reason: "This tower has no active ability." };
        t.abilityReady = this.time + d.cooldown;
        this.emit("ability", { x: t.x, y: t.y, kind: t.kind });
        return { ok: true };
      },
      updateCurioEnemy(e, dt) {
        if (e.puppetUntil > this.time) {
          const t = this.towers.find((t) => t.id === e.puppetSource);
          if (t && t.stunUntil <= this.time) return true;
          e.puppetUntil = this.time;
        }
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
        t.curioTraces = (t.curioTraces || []).filter(
          (q) => q.until > this.time,
        );
        t.ripped = (t.ripped || []).filter((q) => q.until > this.time);
        t.popEffects = (t.popEffects || []).filter((q) => q.until > this.time);
        if (t.kind === "pinball") {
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
              travel = b.speed * dt;
            b.px = b.x;
            b.py = b.y;
            b.x += (aim.x - b.x) * Math.min(1, travel / (distance || 1));
            b.y += (aim.y - b.y) * Math.min(1, travel / (distance || 1));
            b.trail.push({ x: b.x, y: b.y });
            if (b.trail.length > 8) b.trail.shift();
            if (dist(b, aim) < (b.returning ? 8 : 15)) {
              if (b.returning) {
                b.until = this.time;
                continue;
              }
              this.hit(e, b.damage, t.owner, s.pierce, t);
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
        } else if (t.kind === "puppeteer") {
          t.dolls = (t.dolls || []).filter(
            (q) =>
              q.until > this.time &&
              this.enemies.some(
                (e) => e.id === q.id && !e.dead && e.puppetUntil > this.time,
              ),
          );
          if (!stopped)
            for (const q of t.dolls) {
              const puppet = this.enemies.find((e) => e.id === q.id);
              if (q.fireAt > this.time) continue;
              const e = this.targets(
                { ...t, x: puppet.x, y: puppet.y },
                { ...s, range: C * 2.8 },
              )[0];
              if (e) {
                this.hit(e, s.damage, t.owner, s.pierce, t);
                this.curioTrace(t, e, "needle", puppet);
              }
              q.fireAt = this.time + (t.level >= 5 ? 0.38 : 0.6);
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
          if (!stopped)
            for (const e of this.enemies)
              if (
                this.visibleTo(e, s) &&
                !swing.hitIds.includes(e.id) &&
                segmentDistance(e, { x: swing.px, y: swing.py }, at) <
                  (t.level >= 5 ? 31 : 25)
              ) {
                swing.hitIds.push(e.id);
                swing.hitAt = this.time;
                this.hit(e, swing.damage, t.owner, s.pierce, t);
                if (!e.dead && swing.full && !e.miniboss && e.kind !== "boss") {
                  e.progress = Math.max(0, e.progress - C * 1.2);
                  Object.assign(e, position(this.arena, e.lane, e.progress));
                  e.px = e.x;
                  e.py = e.y;
                  this.slowEnemy(e, 0.65, 0.7);
                }
              }
          swing.px = at.x;
          swing.py = at.y;
          if (this.time >= swing.end) t.swing = null;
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
