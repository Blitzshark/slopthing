(function (root) {
  "use strict";
  const C = 48;
  const make = (
    id,
    name,
    price,
    damage,
    rate,
    range,
    air,
    color,
    rarity,
    ability,
    cooldown,
    names,
    notes,
    desc,
  ) => ({
    id,
    name,
    price,
    damage,
    rate,
    range,
    air,
    color,
    rarity,
    ability,
    cooldown,
    unlock: rarity === "mythic" ? 850 : rarity === "legendary" ? 650 : 380,
    family: id,
    variant: 0,
    tag: notes[0].split(".")[0].toUpperCase(),
    base: "tdPlate",
    gun: "tdScout",
    activeAbility: true,
    passive: false,
    abilityLevel: 6,
    abilityWave: 12,
    abilityText: notes[5],
    upgrades: names.map((name, i) => ({ name, note: notes[i] })),
    desc,
  });
  const definitions = [
    make(
      "mantis",
      "Mantis",
      650,
      27,
      1.45,
      2.45,
      false,
      "#a7db9c",
      "rare",
      "Emerald Swarm",
      38,
      [
        "Hatchling",
        "Honed Forearms",
        "Predator Optics",
        "Serrated Edge",
        "Wing Servos",
        "Emerald Executioner",
      ],
      [
        "Paired close-range blade strikes.",
        "Heavier blade edges increase damage.",
        "Every third pair releases piercing razorwind that marks prey for stronger blade hits.",
        "Razorwind cuts through a narrow cone and marks targets for three seconds.",
        "Wing servos let the blades intercept flying enemies.",
        "Emerald Swarm: releases six clockwork hunters that arc toward nearby enemies and burst into cutting wings.",
      ],
      "An articulated mechanical mantis. Two scythe forearms alternate their cuts; every third attack releases prey-marking razorwind from level 3.",
    ),
    make(
      "stormglass",
      "Stormglass",
      1500,
      42,
      2.35,
      4.1,
      true,
      "#96d8ed",
      "legendary",
      "Cloudburst",
      52,
      [
        "Weather Vessel",
        "Cold Front",
        "Charge Chamber",
        "Storm Eye",
        "Pressure Crown",
        "Supercell",
      ],
      [
        "A cloud follows a nearby target and drops three hailstones.",
        "Denser hailstones hit harder.",
        "Every fourth cast becomes a forked lightning strike with splash damage.",
        "Storm optics detect hidden enemies.",
        "Hail briefly slows enemies beneath the cloud.",
        "Cloudburst: anchors a thunderhead above a nearby area, pelting it with rain and repeated lightning for six seconds.",
      ],
      "A brass weather vessel holds a rolling thundercloud. Hail and lightning fall from above; its cloud glides between targets instead of teleporting.",
    ),
    make(
      "rift-lantern",
      "Rift Lantern",
      2400,
      105,
      2.15,
      3.9,
      true,
      "#c3a6f2",
      "mythic",
      "Event Horizon",
      65,
      [
        "Lost Beacon",
        "Twin Apertures",
        "Phase Lens",
        "Broken Horizon",
        "Star Chamber",
        "Night Between Worlds",
      ],
      [
        "Fires a phase lance through paired portals.",
        "The phase lens detects hidden enemies.",
        "Lances pierce enemies along their exit trajectory.",
        "Every third lance exposes its targets to extra damage.",
        "Wider exit apertures catch more enemies.",
        "Event Horizon: opens a local rift that slows and damages enemies with orbiting stars, then collapses in a final burst.",
      ],
      "A suspended lantern framed by broken stone arches. It bends each shot through a second aperture, striking enemies from the far side.",
    ),
  ];
  const ids = definitions.map((d) => d.id);
  function install(Game, api) {
    const fire = Game.prototype.fire,
      update = Game.prototype.updateProgression,
      ability = Game.prototype.signatureAbility,
      finish = Game.prototype.finishWave;
    Game.prototype.fire = function (t) {
      if (!ids.includes(t.kind)) return fire.call(this, t);
      const q = this.spectacleState(t),
        s = this.stats(t),
        e = this.targets(t, s)[0];
      if (
        !e ||
        q.active ||
        t.stunUntil > this.time ||
        t.disabledUntil > this.time
      ) {
        t.fireAt = this.time + 0.15;
        return;
      }
      t.angle = Math.atan2(e.y - t.y, e.x - t.x);
      t.recoilUntil = this.time + 0.3;
      q.cloudTarget = e.id;
      q.casts++;
      q.attackAt = this.time;
      t.fireAt = this.time + s.rate;
      if (t.kind === "mantis") {
        for (let i = 0; i < 2; i++)
          this.spectacleEvent(t, {
            type: "claw",
            x: t.x,
            y: t.y,
            angle: t.angle,
            target: e.id,
            at: this.time + 0.12 + i * 0.19,
            duration: 0.65,
            side: i ? 1 : -1,
            damage: s.damage * 0.6,
            radius: s.range,
            heavy: false,
            area: false,
          });
        if (t.level >= 3 && q.casts % 3 === 0)
          this.spectacleEvent(t, {
            type: "razor",
            x: e.x,
            y: e.y,
            angle: t.angle,
            target: e.id,
            at: this.time + 0.45,
            duration: 1.05,
            damage: s.damage * 1.6,
            radius: s.range,
            area: true,
            heavy: true,
          });
      } else if (t.kind === "stormglass") {
        const lightning = t.level >= 3 && q.casts % 4 === 0;
        this.spectacleEvent(t, {
          type: lightning ? "lightning" : "hail",
          x: e.x,
          y: e.y,
          target: e.id,
          at: this.time + (lightning ? 0.5 : 0.3),
          duration: lightning ? 0.95 : 0.95,
          damage: s.damage * (lightning ? 2 : 0.4),
          radius: lightning ? C * 1.05 : C * 0.3,
          area: lightning,
        });
        if (!lightning)
          for (let i = 1; i < 3; i++)
            this.spectacleEvent(t, {
              type: "hail",
              x: e.x,
              y: e.y,
              target: e.id,
              at: this.time + 0.3 + i * 0.13,
              duration: 0.95,
              damage: s.damage * 0.4,
              radius: C * 0.3,
              area: false,
            });
      } else {
        this.spectacleEvent(t, {
          type: "lance",
          x: e.x,
          y: e.y,
          target: e.id,
          angle: t.angle + Math.PI / 2,
          at: this.time + 0.6,
          duration: 1,
          damage: s.damage,
          radius: C * (t.level >= 5 ? 0.65 : 0.4),
          area: t.level >= 3,
          heavy: t.level >= 4 && q.casts % 3 === 0,
        });
      }
      this.emit("shot", { kind: t.kind, x: t.x, y: t.y });
    };
    Game.prototype.signatureAbility = function (id, t) {
      if (!ids.includes(t.kind)) return ability.call(this, id, t);
      const q = this.spectacleState(t),
        s = this.stats(t),
        e = this.targets(t, s)[0];
      if (q.active)
        return { ok: false, reason: "The ability is still active." };
      if (!e) return { ok: false, reason: "No enemies in range." };
      t.angle = Math.atan2(e.y - t.y, e.x - t.x);
      q.active = {
        start: this.time,
        until:
          this.time +
          (t.kind === "mantis" ? 1.4 : t.kind === "stormglass" ? 6.5 : 7),
        x: e.x,
        y: e.y,
        angle: t.angle,
        pulseAt: this.time + 0.9,
        damage: s.damage,
        range: s.range,
      };
      if (t.kind === "mantis")
        for (let i = 0; i < 6; i++) {
          const v = this.targets(t, s)[i % this.targets(t, s).length];
          this.spectacleEvent(t, {
            type: "razorbug",
            x: v.x,
            y: v.y,
            angle: t.angle,
            target: v.id,
            at: this.time + 0.5 + i * 0.13,
            duration: 1.5,
            damage: s.damage * 1.6,
            radius: C * 0.75,
            area: true,
            heavy: true,
            side: i,
          });
        }
      t.abilityReady = this.time + api.DEF[t.kind].cooldown;
      this.emit("ability", { kind: t.kind, x: t.x, y: t.y });
      return { ok: true };
    };
    Game.prototype.updateProgression = function (t, dt) {
      update.call(this, t, dt);
      if (ids.includes(t.kind)) this.updateSpectacle(t, dt);
    };
    Game.prototype.finishWave = function () {
      const result = finish.call(this);
      for (const t of this.towers)
        if (t.spectacle) {
          t.spectacle.events = [];
          t.spectacle.active = null;
        }
      return result;
    };
    Object.assign(Game.prototype, {
      spectacleState(t) {
        return (t.spectacle ??= {
          casts: 0,
          attackAt: -10,
          cloudX: t.x,
          cloudY: t.y,
          events: [],
          active: null,
        });
      },
      spectacleEvent(t, data) {
        const q = this.spectacleState(t);
        if (q.events.length >= 32) return;
        q.events.push({
          id: ++this.serial,
          start: this.time,
          until: this.time + data.duration,
          hit: false,
          side: 0,
          angle: 0,
          heavy: false,
          ...data,
        });
      },
      updateSpectacle(t, dt) {
        const q = this.spectacleState(t),
          s = this.stats(t),
          stopped = t.stunUntil > this.time || t.disabledUntil > this.time;
        const target =
            t.kind === "stormglass"
              ? this.enemies.find(
                  (e) =>
                    !e.dead &&
                    e.id === q.cloudTarget &&
                    this.visibleTo(e, s) &&
                    api.dist(e, t) <= s.range,
                ) ||
                this.enemies.find(
                  (e) => this.visibleTo(e, s) && api.dist(e, t) <= s.range,
                )
              : null,
          a = q.active;
        const cloud = a || target || t,
          blend = 1 - Math.exp(-dt * 4);
        q.cloudX += (cloud.x - q.cloudX) * blend;
        q.cloudY += (cloud.y - q.cloudY) * blend;
        if (stopped) {
          q.active = null;
          // A disruption cancels unresolved melee; already released hail and phase lances remain airborne.
          q.events = q.events.filter(
            (e) => !["claw", "guillotine"].includes(e.type) || e.hit,
          );
        }
        for (const e of q.events) {
          if (e.hit) continue;
          const target = this.enemies.find((v) => v.id === e.target && !v.dead);
          if (
            target &&
            e.type !== "guillotine" &&
            e.type !== "claw" &&
            e.at - this.time > 0.1 &&
            api.dist(t, target) <= s.range
          ) {
            e.x = target.x;
            e.y = target.y;
          }
          if (e.at > this.time) continue;
          e.hit = true;
          const local = this.enemies.filter(
            (v) => this.visibleTo(v, s) && api.dist(v, t) <= s.range,
          );
          const victims = local.filter((v) => {
            if (e.type === "claw" || e.type === "guillotine") {
              const off = Math.atan2(v.y - t.y, v.x - t.x) - e.angle;
              return (
                (e.area || v === target) &&
                Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < 1.05
              );
            }
            if (e.type === "razor") {
              const a = Math.atan2(v.y - t.y, v.x - t.x) - e.angle;
              return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.5;
            }
            if (e.type === "lance") {
              const dx = v.x - e.x,
                dy = v.y - e.y,
                along = dx * Math.cos(e.angle) + dy * Math.sin(e.angle),
                across = Math.abs(
                  -dx * Math.sin(e.angle) + dy * Math.cos(e.angle),
                );
              return (
                v === target ||
                (e.area && Math.abs(along) < C * 1.5 && across < e.radius)
              );
            }
            return (e.area || v === target) && api.dist(v, e) <= e.radius;
          });
          for (const v of victims) {
            this.hit(
              v,
              e.damage *
                (e.type === "claw" && v.mantisMarkedUntil > this.time
                  ? 1.2
                  : 1),
              t.owner,
              e.heavy || e.type === "lance",
              t,
            );
            if (v.dead) continue;
            if (e.type === "razor") {
              v.mantisMarkedUntil = this.time + 3;
              this.slowEnemy(v, 0.8, 1);
            }
            if (t.kind === "stormglass" && t.level >= 5)
              this.slowEnemy(v, 0.75, 1.1);
            if (e.type === "lance" && e.heavy)
              v.exposedUntil = Math.max(v.exposedUntil || 0, this.time + 4);
          }
        }
        q.events = q.events.filter((e) => e.until > this.time);
        if (!q.active) return;
        if (a.until <= this.time) {
          if (t.kind === "rift-lantern") {
            for (const e of this.enemies)
              if (
                this.visibleTo(e, s) &&
                api.dist(e, t) <= a.range &&
                api.dist(e, a) < C * 1.65
              )
                this.hit(e, a.damage * 4, t.owner, true, t);
            this.spectacleEvent(t, {
              type: "collapse",
              x: a.x,
              y: a.y,
              target: "",
              at: this.time,
              duration: 0.9,
              damage: 0,
              radius: C * 1.65,
              area: false,
              hit: true,
            });
          }
          q.active = null;
          return;
        }
        if (a.pulseAt > this.time || t.kind === "mantis") return;
        const storm = t.kind === "stormglass",
          radius = C * (storm ? 1.5 : 1.65);
        const victims = this.enemies.filter(
          (e) =>
            this.visibleTo(e, s) &&
            api.dist(e, t) <= a.range &&
            api.dist(e, a) < radius,
        );
        for (const e of victims) {
          this.hit(e, a.damage * (storm ? 0.75 : 0.38), t.owner, true, t);
          if (!e.dead) this.slowEnemy(e, storm ? 0.7 : 0.55, 1);
        }
        this.spectacleEvent(t, {
          type: storm ? "storm" : "orbit",
          x: a.x,
          y: a.y,
          target: "",
          at: this.time,
          duration: 0.65,
          damage: 0,
          radius,
          area: false,
          hit: true,
        });
        a.pulseAt = this.time + (storm ? 0.65 : 0.5);
      },
    });
  }
  function validTower(t) {
    const q = t.spectacle;
    if (q === undefined) return true;
    if (
      !q ||
      !Number.isSafeInteger(q.casts) ||
      q.casts < 0 ||
      !["attackAt", "cloudX", "cloudY"].every((k) => Number.isFinite(q[k]))
    )
      return false;
    if (q.cloudTarget !== undefined && typeof q.cloudTarget !== "string")
      return false;
    const a = q.active;
    if (
      a &&
      (![
        "start",
        "until",
        "x",
        "y",
        "angle",
        "pulseAt",
        "damage",
        "range",
      ].every((k) => Number.isFinite(a[k])) ||
        a.until < a.start ||
        a.until - a.start > 7.01 ||
        a.range <= 0 ||
        a.damage < 0)
    )
      return false;
    return (
      Array.isArray(q.events) &&
      q.events.length <= 32 &&
      q.events.every(
        (e) =>
          e &&
          [
            "claw",
            "razor",
            "razorbug",
            "hail",
            "lightning",
            "lance",
            "guillotine",
            "storm",
            "orbit",
            "collapse",
          ].includes(e.type) &&
          [
            "id",
            "x",
            "y",
            "at",
            "start",
            "until",
            "damage",
            "radius",
            "angle",
            "side",
          ].every((k) => Number.isFinite(e[k])) &&
          typeof e.target === "string" &&
          typeof e.hit === "boolean" &&
          typeof e.heavy === "boolean" &&
          typeof e.area === "boolean" &&
          e.damage >= 0 &&
          e.radius > 0 &&
          e.until >= e.at &&
          e.at >= e.start &&
          e.until - e.start <= 1.61,
      )
    );
  }
  const api = { definitions, ids, install, validTower };
  root.GridSpectacle = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
