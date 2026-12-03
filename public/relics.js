(function (root) {
  "use strict";
  const C = 48,
    clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const definitions = [
    {
      id: "cathedral-bell",
      name: "Cathedral Bell",
      tag: "RESONANT SHATTER",
      rarity: "mythic",
      price: 30000,
      unlock: 1200,
      damage: 1800,
      rate: 3.2,
      range: 5.2,
      air: true,
      color: "#d9b67f",
      desc: "A huge bronze bell sends traveling sound fronts through enemies. Three direct rings build resonance into a powerful localized shatter. One per player.",
      names: [
        "Watch Bell",
        "Tuned Bronze",
        "Twin Clappers",
        "Resonance Vault",
        "Harmonic Chorus",
        "Final Peal",
      ],
      notes: [
        "Traveling sound fronts hit enemies once each. Every third ring shatters a resonating target.",
        "Heavier bronze and stronger tolls.",
        "A second clapper and greater reach.",
        "Armor-piercing sound fronts and more powerful shatters.",
        "Faster ringing and stronger resonance.",
        "The strongest tolls, a reinforced belfry and wider localized shatters.",
      ],
    },
    {
      id: "grandmaster",
      name: "Grandmaster",
      tag: "SPECTRAL CHESS",
      rarity: "mythic",
      price: 45000,
      unlock: 1800,
      damage: 2500,
      rate: 3.6,
      range: 5.4,
      air: true,
      color: "#c8bce0",
      desc: "A monumental chessboard attacks with spectral pieces: a leaping knight, charging rook, diagonal bishop and eight-way queen. One per player.",
      names: [
        "Knight's Opening",
        "Rook Battery",
        "Bishop's Line",
        "Queen's Gambit",
        "Royal Court",
        "Checkmate",
      ],
      notes: [
        "A giant spectral knight leaps in an L and strikes its landing square.",
        "Adds a rook that charges through enemies along a straight line.",
        "Adds a bishop with diagonal cutting lanes.",
        "Adds a queen with eight intersecting attack lanes.",
        "Stronger pieces, faster turns and improved reach.",
        "Wider royal patterns and the strongest spectral pieces.",
      ],
    },
  ].map((d) => {
    const { names, notes, ...rest } = d;
    return {
      ...rest,
      family: d.id,
      variant: 0,
      base: "tdPlate",
      gun: "tdScout",
      limit: 1,
      passive: false,
      activeAbility: false,
      passiveText: "PASSIVE · " + d.tag,
      ability: d.tag,
      abilityLevel: 6,
      abilityWave: 12,
      cooldown: 30,
      upgrades: names.map((name, i) => ({ name, note: notes[i] })),
    };
  });
  const ids = definitions.map((d) => d.id);
  function chessPose(t, cast, time) {
    const f = clamp((time - cast.start) / (cast.activeAt - cast.start), 0, 1),
      smooth = f * f * (3 - 2 * f);
    if (cast.piece === "rook") {
      const travel = clamp(
        (time - cast.activeAt) / (cast.travelEnd - cast.activeAt),
        0,
        1,
      );
      return {
        x: cast.fromX + (cast.endX - cast.fromX) * travel,
        y: cast.fromY + (cast.endY - cast.fromY) * travel,
        z: 0,
        angle: cast.angle,
        f: travel,
      };
    }
    if (cast.piece === "knight") {
      const x = cast.fromX + (cast.x - cast.fromX) * clamp(smooth * 2, 0, 1),
        y =
          cast.fromY + (cast.y - cast.fromY) * clamp((smooth - 0.5) * 2, 0, 1);
      return { x, y, z: Math.sin(f * Math.PI) * 65, angle: cast.angle, f };
    }
    return {
      x: cast.x,
      y: cast.y,
      z: Math.max(0, 1 - smooth) * 55,
      angle: cast.angle,
      f,
    };
  }
  function install(Game, api) {
    const { dist, position } = api;
    Object.assign(Game.prototype, {
      clearRelic(t) {
        t.bellWaves = [];
        t.bellMarks = [];
        t.bellBursts = [];
        t.chessCasts = [];
      },
      fireRelic(t) {
        if (t.stunUntil > this.time || t.disabledUntil > this.time) return;
        const s = this.stats(t),
          e = this.targets(t, s)[0];
        t.fireAt = this.time + Math.max(0.4, s.rate);
        if (!e) return;
        t.angle = Math.atan2(e.y - t.y, e.x - t.x);
        t.target = e.id;
        if (t.kind === "cathedral-bell") {
          t.bellWaves ??= [];
          if (t.bellWaves.length >= 4) return;
          t.bellTollAt = this.time;
          t.bellWaves.push({
            start: this.time,
            born: this.time + 0.3,
            until: this.time + 0.3 + s.range / 300 + 0.15,
            radius: 0,
            maxRadius: s.range,
            damage: s.damage,
            hitIds: [],
            splashIds: [],
          });
        } else {
          t.chessCasts ??= [];
          if (t.chessCasts.length >= 4) return;
          const pieces = ["knight", "rook", "bishop", "queen"].slice(
            0,
            Math.min(4, t.level),
          );
          const piece = pieces[(t.chessSerial || 0) % pieces.length];
          t.chessSerial = (t.chessSerial || 0) + 1;
          const delay =
            piece === "knight"
              ? 0.8
              : piece === "rook"
                ? 0.45
                : piece === "bishop"
                  ? 0.7
                  : 0.9;
          const future = position(
            this.arena,
            e.lane,
            Math.min(
              this.arena.paths[e.lane].total,
              e.progress + this.enemyVelocity(e) * delay,
            ),
          );
          const distance = Math.min(s.range, dist(t, future)),
            angle = Math.atan2(future.y - t.y, future.x - t.x),
            x = t.x + Math.cos(angle) * distance,
            y = t.y + Math.sin(angle) * distance;
          t.chessCasts.push({
            piece,
            start: this.time,
            activeAt: this.time + delay,
            until:
              this.time +
              delay +
              (piece === "rook" ? s.range / 360 + 0.35 : 0.55),
            travelEnd: this.time + delay + s.range / 360,
            fromX: t.x,
            fromY: t.y,
            x,
            y,
            endX: t.x + Math.cos(angle) * s.range,
            endY: t.y + Math.sin(angle) * s.range,
            angle,
            reach: s.range,
            radius: C * (piece === "knight" ? 1.05 : t.level >= 6 ? 2.1 : 1.75),
            damage:
              s.damage *
              (piece === "knight"
                ? 2.5
                : piece === "rook"
                  ? 2
                  : piece === "bishop"
                    ? 2.1
                    : 2.6),
            hitIds: [],
            previousX: t.x,
            previousY: t.y,
            struck: false,
          });
        }
      },
      updateRelic(t, dt) {
        const s = this.stats(t);
        if (t.kind === "cathedral-bell") {
          t.bellMarks = (t.bellMarks || []).filter(
            (q) =>
              q.until > this.time &&
              this.enemies.some((e) => e.id === q.id && !e.dead),
          );
          t.bellBursts = (t.bellBursts || []).filter(
            (q) => q.until > this.time,
          );
          for (const wave of t.bellWaves || []) {
            if (this.time < wave.born || wave.until <= this.time) continue;
            const last = wave.radius;
            wave.radius = Math.min(
              wave.maxRadius,
              (this.time - wave.born) * 300,
            );
            for (const e of this.enemies) {
              const distance = dist(t, e);
              if (
                !this.visibleTo(e, s) ||
                distance > wave.maxRadius ||
                distance > wave.radius + 12 ||
                distance < last - 18 ||
                wave.hitIds.includes(e.id) ||
                wave.hitIds.length >= 125
              )
                continue;
              wave.hitIds.push(e.id);
              let mark = t.bellMarks.find((q) => q.id === e.id);
              if (!mark) {
                mark = { id: e.id, count: 0, until: this.time + 10 };
                if (t.bellMarks.length >= 125) t.bellMarks.shift();
                t.bellMarks.push(mark);
              }
              mark.count++;
              mark.until = this.time + 10;
              const shatter = mark.count >= 3;
              this.hit(
                e,
                wave.damage * (shatter ? 4.5 : 1),
                t.owner,
                s.pierce,
                t,
              );
              if (shatter) {
                mark.count = 0;
                t.bellBursts.push({
                  x: e.x,
                  y: e.y,
                  start: this.time,
                  until: this.time + 0.65,
                  radius: C * (t.level >= 6 ? 1.3 : 1),
                });
                if (t.bellBursts.length > 18) t.bellBursts.shift();
                for (const q of this.enemies)
                  if (
                    q !== e &&
                    this.visibleTo(q, s) &&
                    dist(q, e) < C * (t.level >= 6 ? 1.3 : 1) &&
                    dist(q, t) < s.range &&
                    wave.splashIds.length < 125 &&
                    !wave.splashIds.includes(q.id)
                  ) {
                    wave.splashIds.push(q.id);
                    this.hit(q, wave.damage * 1.4, t.owner, true, t);
                  }
              }
            }
          }
          t.bellWaves = (t.bellWaves || []).filter((q) => q.until > this.time);
          return;
        }
        for (const cast of t.chessCasts || []) {
          const p = chessPose(t, cast, this.time);
          if (this.time >= cast.activeAt && !cast.struck) {
            for (const e of this.enemies) {
              if (
                !this.visibleTo(e, s) ||
                dist(t, e) > cast.reach * 1.05 ||
                cast.hitIds.includes(e.id) ||
                cast.hitIds.length >= 125
              )
                continue;
              const dx = e.x - cast.x,
                dy = e.y - cast.y,
                d = Math.hypot(dx, dy);
              let hit = false;
              if (cast.piece === "rook") {
                const vx = p.x - cast.previousX,
                  vy = p.y - cast.previousY,
                  n = vx * vx + vy * vy || 1,
                  f = clamp(
                    ((e.x - cast.previousX) * vx +
                      (e.y - cast.previousY) * vy) /
                      n,
                    0,
                    1,
                  );
                hit =
                  Math.hypot(
                    e.x - cast.previousX - vx * f,
                    e.y - cast.previousY - vy * f,
                  ) < 28;
              } else if (cast.piece === "knight") hit = d < cast.radius;
              else
                hit =
                  d < cast.radius &&
                  (d < 27 ||
                    Math.abs(Math.abs(dx) - Math.abs(dy)) < 18 ||
                    (cast.piece === "queen" &&
                      Math.min(Math.abs(dx), Math.abs(dy)) < 18));
              if (hit) {
                cast.hitIds.push(e.id);
                this.hit(e, cast.damage, t.owner, s.pierce, t);
              }
            }
            if (cast.piece !== "rook" || this.time >= cast.travelEnd)
              cast.struck = true;
          }
          cast.previousX = p.x;
          cast.previousY = p.y;
        }
        t.chessCasts = (t.chessCasts || []).filter((q) => q.until > this.time);
      },
    });
  }
  function validState(t) {
    const finite = (q, keys) => q && keys.every((k) => Number.isFinite(q[k])),
      list = (key, n, check) =>
        t[key] === undefined ||
        (Array.isArray(t[key]) && t[key].length <= n && t[key].every(check));
    const hitIds = (a) =>
      Array.isArray(a) &&
      a.length <= 125 &&
      a.every((id) => typeof id === "string");
    return (
      list(
        "bellWaves",
        4,
        (q) =>
          finite(q, [
            "start",
            "born",
            "until",
            "radius",
            "maxRadius",
            "damage",
          ]) &&
          q.maxRadius > 0 &&
          q.radius >= 0 &&
          hitIds(q.hitIds) &&
          hitIds(q.splashIds),
      ) &&
      list(
        "bellMarks",
        125,
        (q) =>
          typeof q.id === "string" &&
          finite(q, ["count", "until"]) &&
          q.count >= 0 &&
          q.count < 3,
      ) &&
      list("bellBursts", 18, (q) =>
        finite(q, ["x", "y", "start", "until", "radius"]),
      ) &&
      list(
        "chessCasts",
        4,
        (q) =>
          ["knight", "rook", "bishop", "queen"].includes(q.piece) &&
          finite(q, [
            "start",
            "activeAt",
            "until",
            "travelEnd",
            "fromX",
            "fromY",
            "x",
            "y",
            "endX",
            "endY",
            "angle",
            "reach",
            "radius",
            "damage",
            "previousX",
            "previousY",
          ]) &&
          q.activeAt > q.start &&
          q.travelEnd > q.activeAt &&
          hitIds(q.hitIds),
      )
    );
  }
  const api = { definitions, ids, install, validState, chessPose };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.GridRelics = api;
})(globalThis);
