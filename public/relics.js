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
      price: 10000,
      unlock: 1200,
      damage: 55,
      rate: 3.2,
      range: 5.2,
      air: true,
      color: "#d9b67f",
      desc: "A support belfry with light sound damage. Every third toll shatters resonance. At maximum level, wind up a Grand Peal that stuns enemies and leaves them moving slowly. One per player.",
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
        "Grand Peal winds up for two seconds, then releases a broad shock ring with moderate damage, stun and a five-second heavy slow.",
      ],
    },
    {
      id: "grandmaster",
      name: "Grandmaster",
      tag: "SPECTRAL CHESS",
      rarity: "mythic",
      price: 16000,
      unlock: 1800,
      damage: 650,
      rate: 3.6,
      range: 5.4,
      air: true,
      color: "#c8bce0",
      desc: "A royal chess court. Fast pawns open the match, knights strike twice, bishops cut four diagonals, rooks sweep weak enemies off the path, and queens charge an eight-way blast. Pieces randomly appear in black or white. One per player.",
      names: [
        "Pawn Formation",
        "Knight's Fork",
        "Bishop's Cross",
        "Rook Rampart",
        "Queen's Gambit",
        "Checkmate",
      ],
      notes: [
        "Two quick, low-damage pawns rush their target.",
        "Adds a knight that leaps in and strikes twice, slightly harder than pawns.",
        "Adds a bishop with four long diagonal cutting lanes.",
        "Adds a rook that appears ahead of enemies and sweeps backward in one fast motion. Weak enemies fly off the path; heavy enemies take major damage.",
        "Adds a queen that charges a brilliant orb before releasing eight explosive beams.",
        "Stronger pieces, larger royal attacks and faster turns.",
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
      activeAbility: d.id === "cathedral-bell",
      passiveText: "PASSIVE · " + d.tag,
      ability: d.id === "cathedral-bell" ? "Grand Peal" : d.tag,
      abilityText:
        d.id === "cathedral-bell"
          ? "Wind up for two seconds, then ring a broad shockwave: moderate damage, brief stun and heavy slow for five seconds. Bosses resist control."
          : d.desc,
      abilityLevel: 6,
      abilityWave: 12,
      cooldown: d.id === "cathedral-bell" ? 50 : 30,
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
    if (cast.piece === "knight" || cast.piece === "pawn") {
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
        t.grandPeal = null;
        t.bellWaves = [];
        t.bellMarks = [];
        t.bellBursts = [];
        t.chessCasts = [];
        t.chessEjections = [];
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
          const pieces = ["pawn", "knight", "bishop", "rook", "queen"].slice(
            0,
            Math.min(5, t.level),
          );
          const piece = pieces[(t.chessSerial || 0) % pieces.length];
          t.chessSerial = (t.chessSerial || 0) + 1;
          t.fireAt =
            this.time +
            Math.max(
              0.45,
              s.rate *
                { pawn: 0.35, knight: 0.6, bishop: 0.85, rook: 1, queen: 1.2 }[
                  piece
                ],
            );
          const delay = {
            pawn: 0.3,
            knight: 0.65,
            bishop: 0.75,
            rook: 0.5,
            queen: 1.65,
          }[piece];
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
            y = t.y + Math.sin(angle) * distance,
            forward = future.angle || 0,
            fromX = piece === "rook" ? x + Math.cos(forward) * C * 1.5 : t.x,
            fromY = piece === "rook" ? y + Math.sin(forward) * C * 1.5 : t.y,
            endX = piece === "rook" ? x - Math.cos(forward) * C * 2 : x,
            endY = piece === "rook" ? y - Math.sin(forward) * C * 2 : y;
          t.chessCasts.push({
            piece,
            start: this.time,
            activeAt: this.time + delay,
            until: this.time + delay + (piece === "queen" ? 0.95 : 0.65),
            travelEnd: this.time + delay + (piece === "rook" ? 0.15 : 0.3),
            fromX,
            fromY,
            x,
            y,
            endX,
            endY,
            angle: piece === "rook" ? forward + Math.PI : angle,
            reach: s.range,
            radius:
              C *
              { pawn: 0.65, knight: 1.1, bishop: 3.2, rook: 2, queen: 3.5 }[
                piece
              ],
            damage:
              s.damage *
              { pawn: 0.45, knight: 0.6, bishop: 1.5, rook: 4, queen: 5.5 }[
                piece
              ],
            color: this.towerRandom(t) < 0.5 ? "#393547" : "#ece5d2",
            hitIds: [],
            secondHitIds: [],
            previousX: fromX,
            previousY: fromY,
            struck: false,
          });
        }
      },
      updateRelic(t, dt) {
        const s = this.stats(t);
        if (t.kind === "cathedral-bell") {
          const peal = t.grandPeal;
          if (peal) {
            if (this.time >= peal.releaseAt) {
              peal.radius = Math.min(
                peal.maxRadius,
                (this.time - peal.releaseAt) * 420,
              );
              for (const e of this.enemies)
                if (
                  this.visibleTo(e, { ...s, hidden: true }) &&
                  !peal.hitIds.includes(e.id) &&
                  peal.hitIds.length < 125 &&
                  dist(t, e) <= peal.radius + 12
                ) {
                  peal.hitIds.push(e.id);
                  this.hit(e, peal.damage, t.owner, true, t);
                  if (!e.dead) {
                    e.stunUntil = Math.max(
                      e.stunUntil || 0,
                      this.time +
                        (e.kind === "boss" ? 0.4 : e.miniboss ? 1 : 2),
                    );
                    this.slowEnemy(e, 0.3, 5);
                  }
                }
            }
            if (this.time >= peal.until) t.grandPeal = null;
          }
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
                wave.damage * (shatter ? 2 : 1),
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
                    this.hit(q, wave.damage * 0.35, t.owner, true, t);
                  }
              }
            }
          }
          t.bellWaves = (t.bellWaves || []).filter((q) => q.until > this.time);
          return;
        }
        t.chessEjections = (t.chessEjections || []).filter(
          (q) => q.until > this.time,
        );
        for (const cast of t.chessCasts || []) {
          const p = chessPose(t, cast, this.time),
            age = this.time - cast.activeAt;
          if (age < 0) continue;
          const double = cast.piece === "pawn" || cast.piece === "knight";
          for (const e of this.enemies) {
            if (!this.visibleTo(e, s) || dist(t, e) > cast.reach * 1.05)
              continue;
            const dx = e.x - cast.x,
              dy = e.y - cast.y,
              d = Math.hypot(dx, dy);
            let hit = false;
            if (cast.piece === "rook") {
              const vx = p.x - cast.previousX,
                vy = p.y - cast.previousY,
                n = vx * vx + vy * vy || 1;
              const f = clamp(
                ((e.x - cast.previousX) * vx + (e.y - cast.previousY) * vy) / n,
                0,
                1,
              );
              hit =
                Math.hypot(
                  e.x - cast.previousX - vx * f,
                  e.y - cast.previousY - vy * f,
                ) < 34;
            } else if (double) hit = d < cast.radius;
            else
              hit =
                d < cast.radius &&
                (d < (cast.piece === "queen" ? 60 : 24) ||
                  Math.abs(Math.abs(dx) - Math.abs(dy)) <
                    (cast.piece === "queen" ? 30 : 20) ||
                  (cast.piece === "queen" &&
                    Math.min(Math.abs(dx), Math.abs(dy)) < 30));
            if (!hit) continue;
            // Knights and the two pawn runners have distinct, timed impacts.
            const lists =
              double && age >= 0.2
                ? [cast.hitIds, (cast.secondHitIds ||= [])]
                : [cast.hitIds];
            for (const hits of lists) {
              if (hits.includes(e.id) || hits.length >= 125 || e.dead) continue;
              hits.push(e.id);
              const eject =
                cast.piece === "rook" &&
                !e.miniboss &&
                e.kind !== "boss" &&
                e.hp <= cast.damage * 3;
              if (eject) {
                t.chessEjections.push({
                  x: e.x,
                  y: e.y,
                  angle: cast.angle + Math.PI / 2,
                  start: this.time,
                  until: this.time + 0.85,
                  kind: e.kind,
                });
                if (t.chessEjections.length > 18) t.chessEjections.shift();
              }
              this.hit(
                e,
                eject ? e.hp + (e.shield || 0) + 1 : cast.damage,
                t.owner,
                eject || s.pierce,
                t,
                eject,
              );
            }
          }
          cast.previousX = p.x;
          cast.previousY = p.y;
        }
        t.chessCasts = (t.chessCasts || []).filter((q) => q.until > this.time);
      },
      beginGrandPeal(t) {
        if (t.grandPeal)
          return { ok: false, reason: "The bell is already ringing." };
        const s = this.stats(t);
        t.grandPeal = {
          start: this.time,
          releaseAt: this.time + 2,
          until: this.time + 2 + (s.range * 1.45) / 420 + 0.5,
          maxRadius: s.range * 1.45,
          radius: 0,
          damage: s.damage * 3,
          hitIds: [],
        };
        t.abilityReady = this.time + 50;
        t.fireAt = Math.max(t.fireAt, this.time + 2.5);
        t.bellTollAt = this.time + 2;
        this.emit("ability", { x: t.x, y: t.y, kind: t.kind });
        return { ok: true };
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
      (!t.grandPeal ||
        (finite(t.grandPeal, [
          "start",
          "releaseAt",
          "until",
          "maxRadius",
          "radius",
          "damage",
        ]) &&
          hitIds(t.grandPeal.hitIds))) &&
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
        "chessEjections",
        18,
        (q) =>
          finite(q, ["x", "y", "angle", "start", "until"]) &&
          typeof q.kind === "string",
      ) &&
      list(
        "chessCasts",
        4,
        (q) =>
          ["pawn", "knight", "rook", "bishop", "queen"].includes(q.piece) &&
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
          hitIds(q.hitIds) &&
          (q.secondHitIds === undefined || hitIds(q.secondHitIds)),
      )
    );
  }
  const api = { definitions, ids, install, validState, chessPose };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.GridRelics = api;
})(globalThis);
