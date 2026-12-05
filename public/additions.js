(function (root) {
  "use strict";
  const C = 48;
  const definitions = [
    {
      id: "harpoon-winch",
      name: "Harpoon Winch",
      tag: "HOOK / GROUND",
      price: 980,
      unlock: 390,
      damage: 38,
      rate: 1.7,
      range: 4.2,
      air: true,
      color: "#b8b89a",
      rarity: "epic",
      names: [
        "Deck Winch",
        "Barbed Head",
        "Braided Cable",
        "Heavy Anchor",
        "Twin Drum",
        "Skybreaker",
      ],
      notes: [
        "Fires a tethered harpoon. Aircraft are dragged down briefly so ground-only towers can hit them.",
        "Sharper harpoons and a longer cable.",
        "Hidden detection and longer grounding.",
        "Armor-piercing anchors and heavier direct hits.",
        "Faster launches and longer reach.",
        "Grounds ordinary aircraft for three seconds. Bosses resist grounding and all targets gain recovery immunity.",
      ],
      desc: "Harpoons aircraft and forces them down to ground-tower height. Can also shoot ground enemies. Bosses resist grounding, and a recovery window prevents permanent lock-down.",
    },
    {
      id: "storm-umbrella",
      name: "Storm Umbrella",
      tag: "CATCH / RETURN",
      price: 1180,
      unlock: 450,
      damage: 24,
      rate: 1.5,
      range: 3.5,
      air: true,
      color: "#9ec4cb",
      rarity: "epic",
      names: [
        "Rain Canopy",
        "Copper Ribs",
        "Storm Mesh",
        "Charge Reservoir",
        "Wide Shelter",
        "Cloudburst",
      ],
      notes: [
        "Shoots rain darts and intercepts boss projectiles entering its canopy.",
        "Wider protection and stronger return fire.",
        "Hidden detection and room for more captured energy.",
        "Charged shots release a stronger volley.",
        "A wider canopy protects more nearby towers.",
        "Stores up to six intercepted shots and returns them as a heavy rain volley. Stomps and other area attacks bypass the canopy.",
      ],
      desc: "A defensive canopy catches nearby boss projectiles and stores their energy. Its next attack returns the charge as a volley. It cannot block ground hazards or boss area abilities.",
    },
    {
      id: "switchboard",
      name: "Switchboard",
      tag: "CLOSED CIRCUIT",
      price: 1420,
      unlock: 540,
      damage: 18,
      rate: 1.1,
      range: 3.8,
      air: true,
      color: "#c3a6bb",
      rarity: "legendary",
      limit: 2,
      names: [
        "Patch Panel",
        "Crossed Lines",
        "Three-Way Call",
        "Live Circuit",
        "Four Channels",
        "Full Exchange",
      ],
      notes: [
        "Links two nearby enemies. Damage to one echoes to the other.",
        "Stronger signal and clearer reception.",
        "Links three enemies and reveals hidden units.",
        "Higher echo efficiency and stronger shots.",
        "Links four enemies across a wider area.",
        "Links five enemies. Echoes reach 30% of the triggering damage; bosses take 8%. One circuit responds per hit, with finite range and a short recovery between echoes.",
      ],
      desc: "Links nearby enemies with signal cables. A portion of damage dealt to one echoes across the circuit. Bosses resist echoes; multiple Switchboards never recursively amplify the same hit.",
    },
  ].map(({ names, notes, ...d }) => ({
    ...d,
    family: d.id,
    variant: 0,
    base: "tdPlate",
    gun: "tdScout",
    passive: false,
    activeAbility: false,
    ability: d.tag,
    passiveText: "PASSIVE · " + d.tag,
    abilityLevel: 6,
    abilityWave: 12,
    cooldown: 30,
    upgrades: names.map((name, i) => ({ name, note: notes[i] })),
  }));
  const ids = definitions.map((d) => d.id);
  function install(Game, api) {
    const { dist, position } = api,
      originalHit = Game.prototype.hit,
      originalUpdate = Game.prototype.updateEnemy;
    Game.prototype.hit = function (
      e,
      damage,
      owner,
      ignoreArmor = false,
      source = null,
      absolute = false,
    ) {
      const before =
          e && !e.dead ? Math.max(0, e.hp) + Math.max(0, e.shield || 0) : 0,
        result = originalHit.call(
          this,
          e,
          damage,
          owner,
          ignoreArmor,
          source,
          absolute,
        );
      if (!e || !before || this._switchEcho) return result;
      const loss = Math.max(
        0,
        before - Math.max(0, e.hp) - Math.max(0, e.shield || 0),
      );
      if (!loss) return result;
      const t = this.towers
        .filter(
          (t) =>
            t.kind === "switchboard" &&
            t.linkIds?.includes(e.id) &&
            t.stunUntil <= this.time &&
            !(t.disabledUntil > this.time) &&
            dist(t, e) <= this.stats(t).range,
        )
        .sort((a, b) => b.level - a.level)[0];
      if (!t || t.linkEchoAt > this.time) return result;
      t.linkEchoAt = this.time + 0.2;
      t.linkFlashAt = this.time;
      const s = this.stats(t);
      this._switchEcho = true;
      try {
        for (const id of t.linkIds) {
          const q = this.enemies.find(
            (q) =>
              q.id === id &&
              q !== e &&
              this.visibleTo(q, s) &&
              dist(t, q) <= s.range,
          );
          if (q)
            originalHit.call(
              this,
              q,
              Math.min(loss, s.damage * 6) *
                (q.kind === "boss" ? 0.08 : 0.2 + (t.level - 1) * 0.02),
              owner ?? t.owner,
              true,
              t,
              true,
            );
        }
      } finally {
        this._switchEcho = false;
      }
      return result;
    };
    Game.prototype.updateEnemy = function (e, dt) {
      if (e.naturalAir && !(e.groundedUntil > this.time)) e.air = true;
      return originalUpdate.call(this, e, dt);
    };
    Object.assign(Game.prototype, {
      clearAddition(t) {
        t.harpoons = [];
        t.linkIds = [];
        t.caughtShots = 0;
      },
      umbrellaRadius(t) {
        return C * (t.level >= 5 ? 2.35 : t.level >= 3 ? 1.9 : 1.5);
      },
      fireAddition(t) {
        if (t.stunUntil > this.time || t.disabledUntil > this.time) return;
        const s = this.stats(t),
          targets = this.targets(t, s);
        if (t.kind === "harpoon-winch")
          targets.sort(
            (a, b) => Number(b.air) - Number(a.air) || b.progress - a.progress,
          );
        const e = targets[0];
        t.fireAt = this.time + s.rate;
        if (!e) return;
        t.angle = Math.atan2(e.y - t.y, e.x - t.x);
        t.additionShotAt = this.time;
        if (t.kind === "harpoon-winch") {
          t.harpoons ??= [];
          if (t.harpoons.length < 3)
            t.harpoons.push({
              target: e.id,
              fromX: t.x,
              fromY: t.y,
              x: e.x,
              y: e.y,
              start: this.time,
              at: this.time + 0.3 + dist(t, e) / 1100,
              until: this.time + 1.4,
              damage: s.damage * (e.air ? 1.6 : 1),
              hit: false,
            });
        } else {
          const charges = t.kind === "storm-umbrella" ? t.caughtShots || 0 : 0,
            count = charges ? Math.min(charges, 3) : 1;
          for (let i = 0; i < count; i++) {
            const q = targets[i % targets.length],
              shot = this.specialShot(
                t,
                q,
                { ...s, damage: s.damage * (charges ? 2 + charges * 0.35 : 1) },
                1,
                0.18 + i * 0.09 + dist(t, q) / 1100,
              );
            if (shot) {
              shot.color = t.kind === "switchboard" ? "#dbb5cd" : "#9bd9e2";
              shot.family = "addition";
            }
          }
          if (charges) {
            t.caughtShots = 0;
            t.umbrellaReturnAt = this.time;
          }
        }
      },
      updateAddition(t) {
        const s = this.stats(t),
          stopped = t.stunUntil > this.time || t.disabledUntil > this.time;
        if (t.kind === "harpoon-winch") {
          for (const q of t.harpoons || []) {
            const e = this.enemies.find((e) => e.id === q.target && !e.dead);
            if (e) {
              q.x = e.x;
              q.y = e.y;
            }
            if (q.hit || this.time < q.at) continue;
            q.hit = true;
            if (
              stopped ||
              !e ||
              !this.visibleTo(e, s) ||
              dist(t, e) > s.range + 30
            )
              continue;
            this.hit(e, q.damage, t.owner, s.pierce, t);
            if (!e.dead) {
              if (e.air && !(e.harpoonRecovery > this.time)) {
                e.naturalAir = true;
                e.air = false;
                e.groundedUntil =
                  this.time +
                  (e.kind === "boss"
                    ? 1
                    : t.level >= 6
                      ? 3
                      : 1.5 + t.level * 0.12);
                e.harpoonRecovery = e.groundedUntil + 4;
              } else if (!e.air) this.slowEnemy(e, 0.85, 1);
            }
          }
          t.harpoons = (t.harpoons || []).filter((q) => q.until > this.time);
        }
        if (t.kind === "switchboard") {
          if (stopped) t.linkIds = [];
          else
            t.linkIds = this.targets(t, s)
              .slice(
                0,
                t.level >= 6 ? 5 : t.level >= 5 ? 4 : t.level >= 3 ? 3 : 2,
              )
              .map((e) => e.id);
        }
        if (t.kind === "storm-umbrella" && !stopped) {
          const max = t.level >= 6 ? 6 : t.level >= 3 ? 4 : 2,
            r = this.umbrellaRadius(t);
          for (const q of this.bossShots) {
            if (
              q.done ||
              q.born > this.time ||
              q.at <= q.born ||
              (t.caughtShots || 0) >= max ||
              t.umbrellaCatchReady > this.time
            )
              continue;
            const f = Math.max(
                0,
                Math.min(1, (this.time - q.born) / (q.at - q.born)),
              ),
              p = {
                x: q.fromX + (q.toX - q.fromX) * f,
                y: q.fromY + (q.toY - q.fromY) * f,
              };
            if (f >= 0.25 && dist(t, p) <= r) {
              q.done = true;
              t.caughtShots = (t.caughtShots || 0) + 1;
              t.umbrellaCatchAt = this.time;
              t.umbrellaCatchReady = this.time + (t.level >= 6 ? 0.15 : 0.35);
            }
          }
        }
      },
    });
  }
  function validState(t) {
    return (
      (t.harpoons === undefined ||
        (Array.isArray(t.harpoons) &&
          t.harpoons.length <= 3 &&
          t.harpoons.every(
            (q) =>
              q &&
              typeof q.target === "string" &&
              [
                "fromX",
                "fromY",
                "x",
                "y",
                "start",
                "at",
                "until",
                "damage",
              ].every((k) => Number.isFinite(q[k])),
          ))) &&
      (t.linkIds === undefined ||
        (Array.isArray(t.linkIds) &&
          t.linkIds.length <= 5 &&
          t.linkIds.every((id) => typeof id === "string"))) &&
      (t.caughtShots === undefined ||
        (Number.isInteger(t.caughtShots) &&
          t.caughtShots >= 0 &&
          t.caughtShots <= 6))
    );
  }
  const api = { definitions, ids, install, validState };
  root.GridAdditions = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
