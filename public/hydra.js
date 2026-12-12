(function (root) {
  "use strict";
  const C = 48,
    clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
    smooth = (v) => {
      v = clamp(v, 0, 1);
      return v * v * (3 - 2 * v);
    };
  const definition = {
    id: "hydra",
    name: "Hydra",
    tag: "FIRE / VENOM",
    family: "hydra",
    rarity: "mythic",
    variant: 0,
    price: 950,
    unlock: 420,
    damage: 35,
    rate: 0.4,
    range: 3.4,
    air: true,
    color: "#b17b91",
    base: "tdPlate",
    gun: "tdScout",
    passive: false,
    activeAbility: true,
    ability: "Feeding Frenzy",
    abilityLevel: 6,
    abilityWave: 12,
    cooldown: 70,
    abilityText:
      "All three heads snatch and swallow enemies for eight seconds. Elites resist swallowing. Digestion disables Hydra for six seconds.",
    desc: "Three independently moving heads breathe fire and poison in sustained bursts, then recover. At mastery, the heads swallow groups of enemies.",
    upgrades: [
      {
        name: "Broodling",
        note: "Three heads alternate fire and poison breath, with recovery between bursts.",
      },
      {
        name: "Barbed Necks",
        note: "Stronger jaws, longer reach and heavier breath damage.",
      },
      {
        name: "Venom Sacs",
        note: "Stronger lingering poison and hidden detection.",
      },
      {
        name: "Furnace Lungs",
        note: "Longer breath bursts and improved reach.",
      },
      {
        name: "Ancient Brood",
        note: "Greater breath damage and faster recovery.",
      },
      {
        name: "World Eater",
        note: "Unlocks Feeding Frenzy at wave 12. Three heads swallow nearby enemies, followed by six seconds of digestion.",
      },
    ],
  };
  function headPose(t, time, index) {
    const idleX =
        [-27, 0, 27][index] +
        Math.sin(time * (0.9 + index * 0.13) + index * 2) * 3,
      idleY =
        [-22, -37, -22][index] +
        Math.sin(time * (1.25 + index * 0.17) + index * 2.7) * 3,
      h = t.hydraHeads?.[index],
      breathing = h && time < h.until && !(t.hydraDigestUntil > time),
      grab = t.hydraFeed?.grabs?.findLast(
        (g) => g.head === index && time >= g.start && time < g.end,
      ),
      digest = t.hydraDigestUntil > time;
    let x = idleX,
      y = idleY,
      angle = breathing
        ? h.angle
        : [-2.05, -1.57, -1.05][index] + Math.sin(time * 0.72 + index) * 0.16,
      jaw = breathing
        ? 0.8
        : 0.08 + Math.max(0, Math.sin(time * 1.6 + index * 3)) * 0.07;
    if (grab) {
      const f = clamp((time - grab.start) / (grab.eatAt - grab.start), 0, 1),
        reach = f < 0.3 ? smooth(f / 0.3) : 1 - smooth((f - 0.3) / 0.7),
        tx = grab.x - t.x,
        ty = grab.y - t.y;
      x = idleX + (tx - idleX) * reach;
      y = idleY + (ty - idleY) * reach;
      if (index === 0) {
        x -= Math.sin(f * Math.PI) * 17;
        angle = Math.atan2(ty - y, tx - x);
      }
      if (index === 1) {
        y -= Math.sin(f * Math.PI) * 55;
        angle = Math.atan2(ty - y, tx - x);
      }
      if (index === 2) {
        x += Math.sin(f * Math.PI * 2) * 20;
        y += Math.sin(f * Math.PI) * 13;
        angle = Math.atan2(ty - y, tx - x) + Math.sin(f * Math.PI * 2) * 0.3;
      }
      if (f > 0.65) angle = [-1.25, -1.57, -1.85][index];
      jaw = f < 0.33 ? 0.95 : f < 0.78 ? 0.3 : 0.08;
      if (time > grab.eatAt) {
        jaw = 0.12 + Math.sin((time - grab.eatAt) * 23) * 0.08;
        y += Math.sin((time - grab.eatAt) * 20) * 2;
      }
    } else if (digest) {
      y += 9 + Math.sin(time * 1.3 + index) * 2;
      angle = [-0.6, -1.57, -2.5][index];
      jaw = 0.05;
    }
    return {
      x,
      y,
      angle,
      jaw,
      breathing,
      digest,
      grab,
      mouthX: x + Math.cos(angle) * 14,
      mouthY: y + Math.sin(angle) * 14,
    };
  }
  function enemyPose(t, grab, time) {
    const p = headPose(t, time, grab.head),
      f = clamp((time - grab.start) / (grab.eatAt - grab.start), 0, 1),
      attach = smooth(f / 0.3);
    return {
      x: grab.x + (t.x + p.mouthX - grab.x) * attach,
      y: grab.y + (t.y + p.mouthY - grab.y) * attach,
      scale: grab.heavy ? 1 : 1 - smooth((f - 0.65) / 0.35) * 0.95,
      angle: grab.heavy
        ? 0
        : Math.sin(f * Math.PI) *
          (grab.head === 2 ? 1.2 : grab.head === 0 ? -0.45 : 0.2),
    };
  }
  function install(Game, api) {
    const { dist } = api;
    Object.assign(Game.prototype, {
      hydraBreathSeconds(t) {
        return t.level >= 4 ? 4 : 3.1;
      },
      hydraRecovery(t) {
        return t.level >= 5 ? 2.6 : 3.2;
      },
      fireHydra(t) {
        if (
          t.hydraDigestUntil > this.time ||
          t.hydraFeed?.until > this.time ||
          t.stunUntil > this.time
        )
          return;
        t.hydraHeads ??= Array.from({ length: 3 }, (_, i) => ({
          until: 0,
          readyAt: this.time + i * 0.35,
          angle: -Math.PI / 2,
          element: i === 1 ? "poison" : "fire",
          serial: 0,
        }));
        const s = this.stats(t),
          targets = this.targets(t, s);
        t.fireAt = this.time + 0.12;
        if (!targets.length) return;
        for (let i = 0; i < 3; i++) {
          const h = t.hydraHeads[i];
          if (this.time < h.readyAt || this.time < h.until) continue;
          const e = targets[i % targets.length],
            p = headPose(t, this.time, i);
          h.serial++;
          h.element =
            i === 0
              ? "fire"
              : i === 1
                ? "poison"
                : h.serial % 2
                  ? "fire"
                  : "poison";
          h.angle = Math.atan2(e.y - t.y - p.y, e.x - t.x - p.x);
          h.target = e.id;
          h.until = this.time + this.hydraBreathSeconds(t);
          h.readyAt = h.until + this.hydraRecovery(t);
        }
      },
      beginHydraFeed(t) {
        if (t.hydraDigestUntil > this.time)
          return { ok: false, reason: "Hydra is digesting." };
        if (t.hydraFeed?.until > this.time)
          return { ok: false, reason: "Hydra is already feeding." };
        if (
          !this.targets(t, {
            ...this.stats(t),
            range: this.stats(t).range * 1.15,
          }).length
        )
          return { ok: false, reason: "No enemy within feeding reach." };
        t.hydraHeads?.forEach((h) => {
          h.until = this.time;
        });
        t.hydraFeed = {
          start: this.time,
          until: this.time + 8,
          grabs: [],
          readyAt: [this.time, this.time + 0.2, this.time + 0.4],
          swallowed: 0,
        };
        t.abilityReady = this.time + definition.cooldown;
        t.fireAt = this.time + 8;
        t.hydraMealCount = 0;
        this.emit("ability", { x: t.x, y: t.y, kind: t.kind });
        return { ok: true };
      },
      endHydraFeed(t) {
        if (!t.hydraFeed) return;
        t.hydraFeed.until = this.time;
        t.hydraDigestUntil = this.time + 6;
        t.fireAt = t.hydraDigestUntil;
        t.hydraHeads?.forEach((h, i) => {
          h.until = this.time;
          h.readyAt = t.hydraDigestUntil + i * 0.25;
        });
      },
      updateHydra(t, dt = 1 / 60) {
        const feed = t.hydraFeed,
          s = this.stats(t);
        if (feed && feed.until > this.time) {
          for (const grab of feed.grabs) {
            if (grab.done) continue;
            const e = this.enemies.find((e) => e.id === grab.id && !e.dead);
            if (!e) {
              grab.done = true;
              continue;
            }
            if (this.time >= grab.eatAt) {
              this.hit(
                e,
                grab.heavy
                  ? e.maxHp * (e.kind === "boss" ? 0.04 : 0.2)
                  : e.hp + e.shield + 1,
                t.owner,
                true,
                t,
                true,
              );
              grab.done = true;
              grab.swallowed = e.dead;
              if (e.dead) {
                feed.swallowed++;
                t.hydraMealCount = (t.hydraMealCount || 0) + 1;
                t.lastHydraMealAt = this.time;
              }
              if (!grab.heavy) e.hydraHeldUntil = this.time;
            } else if (!grab.heavy) {
              e.hydraHeldUntil = this.time + 0.1;
              e.hydraSourceId = t.id;
            }
          }
          for (let i = 0; i < 3; i++) {
            if (
              feed.grabs.length >= 24 ||
              this.time < feed.readyAt[i] ||
              this.time + 1 + i * 0.07 >= feed.until ||
              feed.grabs.some((g) => g.head === i && g.end > this.time)
            )
              continue;
            const e = this.targets(t, { ...s, range: s.range * 1.15 }).find(
              (e) =>
                !(e.hydraHeldUntil > this.time) &&
                !feed.grabs.some((g) => g.id === e.id),
            );
            if (!e) continue;
            const heavy = e.kind === "boss" || e.miniboss,
              grab = {
                id: e.id,
                head: i,
                x: e.x,
                y: e.y,
                start: this.time,
                eatAt: this.time + 0.85 + i * 0.07,
                end: this.time + 1.15 + i * 0.07,
                heavy,
                done: false,
              };
            feed.grabs.push(grab);
            feed.readyAt[i] = grab.end + 0.06;
            if (!heavy) {
              e.hydraSourceId = t.id;
              e.hydraGrabAt = this.time;
              e.hydraHeldUntil = this.time + 0.1;
            }
          }
          return;
        }
        if (feed && !feed.ended) {
          feed.ended = true;
          this.endHydraFeed(t);
        }
        if (feed && this.time >= t.hydraDigestUntil) {
          t.hydraFeed = null;
        }
        if (t.hydraDigestUntil > this.time || t.stunUntil > this.time) return;
        for (let i = 0; i < (t.hydraHeads?.length || 0); i++) {
          const h = t.hydraHeads[i];
          if (this.time >= h.until) continue;
          const current = this.enemies.find(
            (e) =>
              e.id === h.target && this.visibleTo(e, s) && dist(t, e) < s.range,
          );
          const p = headPose(t, this.time, i),
            origin = { x: t.x + p.mouthX, y: t.y + p.mouthY };
          if (current)
            h.angle = Math.atan2(current.y - origin.y, current.x - origin.x);
          const damage = (s.damage / Math.max(0.12, s.rate)) * 0.55 * dt;
          const ax = Math.cos(h.angle),
            ay = Math.sin(h.angle),
            cone = Math.cos(0.24);
          for (const e of this.enemies) {
            if (!this.visibleTo(e, s) || e.hydraHeldUntil > this.time) continue;
            const dx = e.x - origin.x,
              dy = e.y - origin.y,
              d2 = dx * dx + dy * dy;
            if (
              d2 > s.range * s.range ||
              dx * ax + dy * ay < Math.sqrt(d2) * cone
            )
              continue;
            this.hit(e, damage, t.owner, s.pierce, t);
            if (e.dead) continue;
            if (h.element === "fire") {
              e.burn = Math.max(e.burn || 0, s.damage * 0.4);
              e.burnUntil = this.time + 2;
              e.burnOwner = t.owner;
            } else {
              e.poison = Math.max(e.poison || 0, s.damage * 0.32);
              e.poisonUntil = this.time + 3;
              e.poisonOwner = t.owner;
            }
          }
        }
      },
    });
  }
  function validState(t) {
    const finite = (o, keys) => !!o && keys.every((k) => Number.isFinite(o[k]));
    if (
      t.hydraHeads &&
      (!Array.isArray(t.hydraHeads) ||
        t.hydraHeads.length > 3 ||
        !t.hydraHeads.every(
          (h) =>
            finite(h, ["until", "readyAt", "angle", "serial"]) &&
            ["fire", "poison"].includes(h.element),
        ))
    )
      return false;
    const f = t.hydraFeed;
    if (
      f &&
      (!finite(f, ["start", "until", "swallowed"]) ||
        !Array.isArray(f.grabs) ||
        f.grabs.length > 24 ||
        !f.grabs.every(
          (g) =>
            finite(g, ["head", "x", "y", "start", "eatAt", "end"]) &&
            Number.isInteger(g.head) &&
            g.head >= 0 &&
            g.head < 3 &&
            g.eatAt > g.start &&
            g.end > g.eatAt,
        ) ||
        !Array.isArray(f.readyAt) ||
        f.readyAt.length !== 3 ||
        !f.readyAt.every(Number.isFinite))
    )
      return false;
    if (
      t.hydraDigestUntil !== undefined &&
      !Number.isFinite(t.hydraDigestUntil)
    )
      return false;
    return true;
  }
  const result = { definition, install, headPose, enemyPose, validState };
  if (typeof module !== "undefined" && module.exports) module.exports = result;
  root.GridHydra = result;
})(globalThis);
