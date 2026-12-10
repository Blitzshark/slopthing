(function (root) {
  "use strict";
  const C = 48;
  const definitions = [
    {
      id: "domino-depot",
      name: "Domino Depot",
      tag: "SET / TOPPLE",
      rarity: "epic",
      price: 1250,
      unlock: 475,
      damage: 45,
      rate: 3.6,
      range: 3.6,
      color: "#ddd4ae",
      names: [
        "Ivory Stock",
        "Double Six",
        "Long Run",
        "Weighted Tiles",
        "Chain Reaction",
        "Last Tile",
      ],
      desc: "Sets a row of dominoes along the road. When an enemy reaches the first tile, the chain topples in order, crushing enemies under each slab. The last tile releases a wider impact.",
    },
    {
      id: "gravity-press",
      name: "Gravity Press",
      tag: "LIFT / DROP",
      rarity: "legendary",
      price: 2400,
      unlock: 800,
      damage: 100,
      rate: 4.1,
      range: 3.5,
      color: "#93c8c4",
      names: [
        "Counterweight",
        "Hydraulic Frame",
        "Lift Chamber",
        "Dense Core",
        "Crush Array",
        "Zero-G Foundry",
      ],
      desc: "Suspends a small group of ground enemies under a hydraulic field, then drops them into the road. Falling enemies deal local impact damage. Bosses cannot be lifted but take a heavy pressure strike.",
    },
  ].map(({ names, ...d }) => ({
    ...d,
    family: d.id,
    variant: 0,
    base: "tdPlate",
    gun: "tdScout",
    air: false,
    passive: false,
    activeAbility: false,
    ability: d.tag,
    passiveText: "PASSIVE · " + d.tag,
    abilityLevel: 6,
    abilityWave: 12,
    cooldown: 30,
    upgrades: names.map((name, i) => ({
      name,
      note:
        d.id === "domino-depot"
          ? [
              "Three upright tiles wait for physical contact.",
              "Larger faces and stronger falls.",
              "Adds two dominoes and hidden detection.",
              "Heavier tiles strike a wider footprint.",
              "Six tiles and a larger finishing impact.",
              "Seven dominoes, a faster cascade and a powerful final slab.",
            ][i]
          : [
              "Lift one enemy, then slam it down. Bosses resist the lift.",
              "Stronger pressure and a wider landing.",
              "Can lift two enemies. Reveals hidden enemies.",
              "Impact cracks armor and slows survivors.",
              "Can lift three enemies into a common impact zone.",
              "Lifts up to four enemies; each landing shakes nearby enemies.",
            ][i],
    })),
  }));
  definitions.length = 0;
  const ids = definitions.map((d) => d.id);
  function install(Game, api) {
    const { dist, position, DEF, CASH_MULTIPLIER } = api;
    Object.assign(Game.prototype, {
      fireOddworks(t) {
        if (t.disabledUntil > this.time || t.stunUntil > this.time) return;
        const s = this.stats(t),
          targets = this.targets(t, s),
          e = targets[0];
        t.fireAt = this.time + s.rate;
        if (!e) return;
        t.angle = Math.atan2(e.y - t.y, e.x - t.x);
        t.oddworkShotAt = this.time;
        t.oddworkCasts ??= [];
        if (t.oddworkCasts.length >= 2) return;
        if (t.kind === "domino-depot") {
          const n = t.level >= 6 ? 7 : t.level >= 5 ? 6 : t.level >= 3 ? 5 : 3;
          const cells = [];
          for (let i = 0; i < n; i++) {
            const at = position(
              this.arena,
              e.lane,
              Math.min(
                this.arena.paths[e.lane].total,
                e.progress + this.enemyVelocity(e) * 0.5 + i * 24,
              ),
            );
            cells.push({ x: at.x, y: at.y, angle: at.angle, hit: false });
          }
          t.oddworkCasts.push({
            type: "domino",
            start: this.time,
            at: this.time + 0.6,
            until: this.time + 5.5,
            triggeredAt: 0,
            cells,
            damage: s.damage * 1.15,
            hitIds: [],
          });
        } else {
          const victims = targets.slice(
            0,
            t.level >= 6 ? 4 : t.level >= 5 ? 3 : t.level >= 3 ? 2 : 1,
          );
          const q = {
            type: "press",
            start: this.time,
            at: this.time + 1.15,
            until: this.time + 1.9,
            x: e.x,
            y: e.y,
            damage: s.damage * 2.3,
            hitIds: [],
            victims: victims.map((v) => ({
              id: v.id,
              x: v.x,
              y: v.y,
              boss: v.kind === "boss" || v.miniboss,
            })),
          };
          for (const v of victims)
            if (v.kind !== "boss" && !v.miniboss) {
              v.pressLiftAt = this.time;
              v.pressLiftUntil = q.at;
              v.stunUntil = Math.max(v.stunUntil, q.at);
            }
          t.oddworkCasts.push(q);
        }
      },
      updateOddworks(t) {
        const s = this.stats(t),
          stopped = t.stunUntil > this.time || t.disabledUntil > this.time;
        for (const q of t.oddworkCasts || []) {
          if (q.type === "domino") {
            if (
              !q.triggeredAt &&
              this.time >= q.at &&
              this.enemies.some(
                (e) => this.visibleTo(e, s) && dist(e, q.cells[0]) < 32,
              )
            ) {
              q.triggeredAt = this.time;
              q.until = this.time + q.cells.length * 0.15 + 1;
            }
            if (q.triggeredAt && !stopped)
              q.cells.forEach((cell, i) => {
                if (cell.hit || this.time < q.triggeredAt + i * 0.15) return;
                cell.hit = true;
                const last = i === q.cells.length - 1;
                for (const e of this.enemies)
                  if (
                    this.visibleTo(e, s) &&
                    dist(t, e) < s.range + 80 &&
                    dist(e, cell) < (last ? 66 : 31)
                  ) {
                    this.hit(
                      e,
                      q.damage * (last ? 1.7 : 1),
                      t.owner,
                      s.pierce,
                      t,
                    );
                  }
              });
          } else if (!q.hit && this.time >= q.at) {
            q.hit = true;
            if (!stopped) {
              const struck = new Set();
              for (const v of q.victims) {
                const victim = this.enemies.find(
                  (e) => e.id === v.id && !e.dead,
                );
                const at = victim || v;
                for (const e of this.enemies)
                  if (
                    !struck.has(e.id) &&
                    this.visibleTo(e, s) &&
                    dist(t, e) < s.range + 60 &&
                    dist(e, at) < 48
                  ) {
                    struck.add(e.id);
                    this.hit(e, q.damage, t.owner, true, t);
                    if (t.level >= 4 && !e.dead) {
                      e.armor = Math.max(0, e.armor - 0.025);
                      this.slowEnemy(e, 0.7, 1.5);
                    }
                  }
              }
            }
          }
        }
        t.oddworkCasts = (t.oddworkCasts || []).filter(
          (q) => q.until > this.time,
        );
      },
      beginFortune(t, b, forced) {
        if ((t.fortunes || []).filter((q) => !q.done).length >= 2) return;
        const random = this.towerRandom(t),
          target = this.enemies
            .filter(
              (e) =>
                !e.dead &&
                e.kind !== "boss" &&
                !e.miniboss &&
                this.arena.paths[e.lane].total - e.progress >
                  this.enemyVelocity(e) * 3.5,
            )
            .sort((a, c) => c.progress - a.progress)[0],
          tower = this.towers.find(
            (q) => q !== t && !q.mimic && q.level < this.maxLevel(q),
          );
        let type =
          forced || ["death", "upgrade", "terrain"][Math.floor(random * 3)];
        if (type === "death" && !target) type = tower ? "upgrade" : "terrain";
        if (type === "upgrade" && !tower) type = "terrain";
        const themes = ["grass", "quarry", "snow", "fungal", "ruins"],
          theme =
            themes[
              (themes.indexOf(this.arena.theme) + 1 + Math.floor(random * 3)) %
                themes.length
            ];
        const q = {
          type,
          start: this.time,
          at: this.time + 3,
          until: this.time + 4.5,
          x: t.x,
          y: t.y,
          done: false,
          owner: t.owner,
          target:
            type === "death" ? target.id : type === "upgrade" ? tower.id : "",
          kind:
            type === "death"
              ? target.kind
              : type === "upgrade"
                ? tower.kind
                : "",
          level: type === "upgrade" ? tower.level + 1 : 0,
          theme,
          payout: Math.round((150 + this.wave * 10) * CASH_MULTIPLIER),
          tx: type === "death" ? target.x : type === "upgrade" ? tower.x : t.x,
          ty: type === "death" ? target.y : type === "upgrade" ? tower.y : t.y,
        };
        t.fortunes ??= [];
        t.fortunes.push(q);
        b.fortuneAt = q.at;
        b.fortuneType = type;
        b.fortuneTarget = q.target;
        b.fortuneKind = q.kind;
        b.fortuneLevel = q.level;
        b.fortuneTheme = theme;
        b.rollStart = this.time;
        return q;
      },
      updateFortunes(t) {
        for (const q of t.fortunes || []) {
          if (q.done || this.time < q.at) continue;
          q.done = true;
          if (q.type === "death") {
            const e = this.enemies.find((e) => e.id === q.target);
            if (e && !e.dead) {
              e.burrowUntil = Math.min(e.burrowUntil || 0, this.time);
              this.hit(e, e.hp + e.shield + 1, q.owner, true, t, true);
            }
          } else if (q.type === "upgrade") {
            const tower = this.towers.find((t) => t.id === q.target);
            if (tower && !tower.mimic && tower.level < q.level) {
              const price = this.upgradeCost(tower);
              this.addCash(price, tower.owner, false, false);
              const result = this.upgrade(tower.owner, tower);
              if (!result.ok) this.spend(tower.owner, price);
            }
          } else {
            const arena = this.arena;
            this.themeOverride = q.theme;
            this._arena = {
              ...arena,
              theme: q.theme,
              key: (arena.key || "arena") + "-" + q.theme,
            };
            for (const e of this.enemies) root.GridBiomes?.look(e, q.theme);
          }
          q.payout = this.addCash(q.payout, q.owner);
          this.emit("cash", { x: q.x, y: q.y, value: q.payout });
        }
        t.fortunes = (t.fortunes || []).filter((q) => q.until > this.time);
      },
    });
  }
  function validState(t) {
    const finite = (q, keys) => q && keys.every((k) => Number.isFinite(q[k]));
    return (
      (t.oddworkCasts === undefined ||
        (Array.isArray(t.oddworkCasts) &&
          t.oddworkCasts.length <= 2 &&
          t.oddworkCasts.every(
            (q) =>
              finite(q, ["start", "at", "until", "damage"]) &&
              ["domino", "press"].includes(q.type) &&
              (q.type === "domino"
                ? Array.isArray(q.cells) &&
                  q.cells.length <= 7 &&
                  q.cells.every((c) => finite(c, ["x", "y", "angle"]))
                : finite(q, ["x", "y"]) &&
                  Array.isArray(q.victims) &&
                  q.victims.length <= 4 &&
                  q.victims.every(
                    (v) => typeof v.id === "string" && finite(v, ["x", "y"]),
                  )),
          ))) &&
      (t.fortunes === undefined ||
        (Array.isArray(t.fortunes) &&
          t.fortunes.length <= 4 &&
          t.fortunes.every(
            (q) =>
              ["death", "upgrade", "terrain"].includes(q.type) &&
              finite(q, [
                "start",
                "at",
                "until",
                "x",
                "y",
                "owner",
                "level",
                "payout",
                "tx",
                "ty",
              ]) &&
              typeof q.target === "string" &&
              ["grass", "quarry", "snow", "fungal", "ruins"].includes(q.theme),
          )))
    );
  }
  const api = { definitions, ids, install, validState };
  root.GridOddworks = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
