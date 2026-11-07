import {
  CX,
  CY,
  BOSSES,
  clamp,
  OBJECTIVE_TITLES,
} from "./public/boss-shared.js";
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export class Encounter {
  constructor(a) {
    a.adds = a.adds.filter((e) => !e.realm);
    this.id = a.boss.id;
    this.phase = a.boss.phase;
    this.solved = false;
    this.count = 0;
    this.required = this.id === "eclipse" ? 4 : this.id === "sand" ? 1 : 3;
    this.objects = [];
    this.started = a.time;
    this.order = 0;
    this.banked = 0;
    this.tide = 0;
    this.nextHazard = 0;
    this.active = false;
    this.activateAt = a.time + (a.objectiveDelay ?? 10);
    a.boss.shielded = false;
    if (this.activateAt <= a.time) this.activate(a, false);
  }
  activate(a, announce = true) {
    if (this.active) return;
    this.active = true;
    this.started = a.time;
    this.setup(a);
    a.boss.waitingForObjective = false;
    if (announce)
      a.startScene(
        "objective",
        {
          title: OBJECTIVE_TITLES[this.id],
          subtitle: "Objectives are now active.",
          x: this.objects.find((o) => o.realm === 0)?.x || a.boss.x,
          y: this.objects.find((o) => o.realm === 0)?.y || a.boss.y,
        },
        1.1,
      );
  }
  object(kind, x, y, extra = {}) {
    const o = {
      id: "objective" + this.objects.length,
      objective: true,
      index: this.objects.filter((o) => o.kind === kind).length + 1,
      label:
        {
          vent: "VENT",
          "ice-lock": "LOCK",
          relay: "RELAY",
          "rift-crystal": "CRYSTAL",
          "root-heart": "ROOT",
          anchor: "ANCHOR",
          drain: "DRAIN",
          seal: "SEAL",
          "burning-seed": "SEED",
          portal: "PORTAL",
        }[kind] || "",
      kind,
      x,
      y,
      realm: 0,
      hp: 1,
      maxHp: 1,
      progress: 0,
      done: false,
      ...extra,
    };
    this.objects.push(o);
    return o;
  }
  setup(a) {
    const points = [
      { x: CX - 600, y: CY + 160 },
      { x: CX + 600, y: CY + 160 },
      { x: CX, y: CY - 650 },
    ];
    if (this.id === "ember")
      points.forEach((p) => this.object("vent", p.x, p.y));
    if (this.id === "frost")
      points.forEach((p, i) =>
        this.object("ice-lock", p.x, p.y, { hp: 180, maxHp: 180, order: i }),
      );
    if (this.id === "storm")
      points.forEach((p, i) => this.object("relay", p.x, p.y, { order: i }));
    if (this.id === "eclipse") {
      this.required = 4;
      this.object("portal", CX - 500, CY + 300, { to: 1 });
      this.object("portal", CX + 500, CY + 300, { to: 2 });
      for (const realm of [1, 2]) {
        this.object("portal", 470, CY, { realm, to: 0 });
        for (const p of [
          { x: 1300, y: 650 },
          { x: 2550, y: 1700 },
        ])
          this.object("rift-crystal", p.x, p.y, { realm });
        for (const p of [
          { x: 1700, y: 900 },
          { x: 2200, y: 1550 },
        ])
          a.adds.push({
            id: "riftguard" + realm + p.x,
            realm,
            ...p,
            hp: 180,
            maxHp: 180,
            type: "rift-hound",
            attack: 1,
          });
        for (const p of [
          { x: 1050, y: 1000 },
          { x: 1800, y: 1450 },
          { x: 2400, y: 800 },
        ])
          this.object("obstacle", p.x, p.y, { realm, r: 115 });
      }
    }
    if (this.id === "thorn") {
      this.object("burning-seed", CX, CY + 440);
      points.forEach((p) => this.object("root-heart", p.x, p.y));
    }
    if (this.id === "iron")
      points.forEach((p) => this.object("anchor", p.x, p.y));
    if (this.id === "tide")
      points.forEach((p) => this.object("drain", p.x, p.y));
    if (this.id === "sand") {
      this.required = 1;
      this.real = (a.boss.phase - 1) % 3;
      points.forEach((p, i) =>
        this.object("seal", p.x, p.y, { hp: 210, maxHp: 210, order: i }),
      );
    }
    a.boss.shielded = true;
  }
  complete(a, o) {
    if (!this.active || o.done) return;
    o.done = true;
    this.count++;
    a.startScene(
      "objective",
      {
        title:
          {
            vent: "VENT CLOSED",
            "ice-lock": "CRYSTAL LOCK BROKEN",
            relay: "RELAY CHARGED",
            "root-heart": "ROOT DESTROYED",
            anchor: "ANCHOR BROKEN",
            drain: "DRAIN OPEN",
            seal: "TRUE SEAL BROKEN",
          }[o.kind] || "OBJECTIVE COMPLETE",
        subtitle: `${this.count} / ${this.required}`,
        x: o.x,
        y: o.y,
        realm: o.realm,
      },
      1.1,
    );
    a.emit("objective", {
      x: o.x,
      y: o.y,
      realm: o.realm,
      color: BOSSES[a.stage].color,
    });
  }
  expose(a) {
    if (this.solved) return;
    if (!this.active) this.activate(a, false);
    this.solved = true;
    a.boss.shielded = false;
    for (const p of a.players.values()) {
      if (p.realm) {
        p.realm = 0;
        p.x = CX;
        p.y = CY + 360;
        p.inv = 1;
      }
      p.carried = 0;
    }
    a.startScene(
      "shield",
      {
        title: "SHIELD BROKEN",
        subtitle: "The boss is exposed.",
        x: a.boss.x,
        y: a.boss.y,
      },
      2.1,
    );
    a.emit("shieldbreak", {
      x: a.boss.x,
      y: a.boss.y,
      color: BOSSES[a.stage].color,
    });
  }
  hit(a, o, n, p) {
    if (
      !this.active ||
      this.solved ||
      o.done ||
      !p ||
      o.realm !== (p.realm || 0)
    )
      return;
    if (
      (o.kind === "ice-lock" && o.order === this.order) ||
      (o.kind === "seal" &&
        o.order === this.real &&
        (a.time - this.started) % 7 < 2.5)
    ) {
      o.hp = Math.max(0, o.hp - n);
      if (!o.hp) {
        this.complete(a, o);
        this.order++;
      }
    } else if (o.kind === "seal")
      a.zone("circle", p.x, p.y, {
        r: 75,
        at: a.time + 0.7,
        damage: 18,
        realm: p.realm || 0,
      });
    if (this.count >= this.required) this.expose(a);
  }
  chargeImpact(a, x, y) {
    if (!this.active || this.id !== "iron" || this.solved) return;
    for (const o of this.objects)
      if (!o.done && distance(o, { x, y }) < 170) this.complete(a, o);
    if (this.count >= this.required) this.expose(a);
  }
  botGoal(a, p) {
    if (!this.active || this.solved) return null;
    const realm = p.realm || 0;
    if (this.id === "eclipse") {
      if (realm) {
        const crystal = this.objects.find(
          (o) => o.realm === realm && o.kind === "rift-crystal" && !o.done,
        );
        return (
          crystal ||
          this.objects.find((o) => o.realm === realm && o.kind === "portal")
        );
      }
      const next = this.objects.find(
        (o) => o.kind === "rift-crystal" && !o.done,
      );
      return next
        ? this.objects.find(
            (o) => o.kind === "portal" && o.realm === 0 && o.to === next.realm,
          )
        : null;
    }
    if (this.id === "thorn" && !p.carried)
      return this.objects.find((o) => o.kind === "burning-seed");
    if (this.id === "iron") {
      const o = this.objects.find((o) => !o.done);
      if (!o) return null;
      const dx = o.x - a.boss.x,
        dy = o.y - a.boss.y,
        d = Math.hypot(dx, dy) || 1;
      return { x: o.x + (dx / d) * 110, y: o.y + (dy / d) * 110 };
    }
    return this.objects.find(
      (o) =>
        !o.done &&
        (this.id === "frost" || this.id === "storm"
          ? o.order === this.order
          : this.id === "sand"
            ? o.order === this.real
            : o.kind === "root-heart" ||
              o.kind === "vent" ||
              o.kind === "drain"),
    );
  }
  step(a, dt) {
    if (!this.active) {
      if (a.time >= this.activateAt) this.activate(a);
      return;
    }
    if (this.solved) return;
    this.tide = (Math.sin((a.time - this.started) * 0.45) + 1) / 2;
    for (const o of this.objects) {
      o.active =
        !o.done &&
        (o.kind === "ice-lock" || o.kind === "relay"
          ? o.order === this.order
          : o.kind === "seal"
            ? o.order === this.real && (a.time - this.started) % 7 < 2.5
            : true);
    }
    for (const p of a.players.values()) {
      if (p.dead || p.down) continue;
      const realm = p.realm || 0,
        interacting = p.input.revive || p.bot;
      for (const o of this.objects) {
        if (o.realm !== realm || o.done) continue;
        const d = distance(p, o);
        if (o.kind === "obstacle" && d < o.r + 20) {
          const angle = Math.atan2(p.y - o.y, p.x - o.x);
          p.x = o.x + Math.cos(angle) * (o.r + 21);
          p.y = o.y + Math.sin(angle) * (o.r + 21);
        }
        if (d > 85) continue;
        if (o.kind === "portal" && interacting && (p.portalAt || 0) < a.time) {
          p.portalAt = a.time + 1.5;
          if (o.to === 0) {
            this.banked += p.carried || 0;
            this.count = this.banked;
            p.carried = 0;
            p.realm = 0;
            p.x = CX + (realm === 1 ? -500 : 500);
            p.y = CY + 300;
          } else {
            p.realm = o.to;
            p.x = 470;
            p.y = CY;
          }
          p.inv = 0.7;
          break;
        }
        if (o.kind === "rift-crystal") {
          o.done = true;
          p.carried = (p.carried || 0) + 1;
          a.startScene(
            "objective",
            {
              title: "RIFT CRYSTAL RECOVERED",
              subtitle: "Return through the portal.",
              x: o.x,
              y: o.y,
              realm: o.realm,
            },
            0.9,
          );
        }
        if (o.kind === "burning-seed" && interacting && !p.carried)
          p.carried = 1;
        if (o.kind === "root-heart" && p.carried && interacting) {
          p.carried = 0;
          this.complete(a, o);
        }
        if (o.kind === "vent" && interacting) {
          o.progress += dt;
          if (o.progress >= 1.8) this.complete(a, o);
        }
        if (o.kind === "relay" && o.active) {
          o.progress += dt;
          if (o.progress >= 2) {
            this.complete(a, o);
            this.order++;
          }
        }
        if (o.kind === "drain" && interacting && this.tide < 0.7) {
          o.progress += dt;
          if (o.progress >= 4) this.complete(a, o);
        }
      }
      if (this.id === "thorn" && p.carried && (p.seedBurnAt || 0) < a.time) {
        a.damage(p, 4, { x: p.x, y: p.y, kind: "seed" });
        p.seedBurnAt = a.time + 1;
      }
      if (this.id === "tide" && this.tide > 0.8 && (p.floodAt || 0) < a.time) {
        a.damage(p, 10, { x: p.x, y: p.y, kind: "flood" });
        p.floodAt = a.time + 1.5;
      }
    }
    if (this.id === "eclipse" && this.nextHazard < a.time) {
      this.nextHazard = a.time + 3;
      for (const p of a.players.values())
        if (p.realm && !p.dead && !p.down)
          a.zone("circle", p.x, p.y, {
            realm: p.realm,
            r: 100,
            at: a.time + 1.2,
            damage: 24,
          });
    }
    if (this.count >= this.required) this.expose(a);
  }
  summary(time = this.started) {
    const instructions = {
      ember: "Hold F at each furnace vent to cool the armor.",
      frost: "Shoot the glowing crystal. Break the three locks in order.",
      storm: "Stand on the lit relay until it charges. Follow the circuit.",
      eclipse:
        "F: enter a portal. Collect two crystals in each dimension and return them.",
      thorn: "F: take a burning seed, then deliver it to a root heart.",
      iron: "Stand behind an anchor and bait the boss charge into it.",
      tide: "Hold F at drains during low tide. Floodwater deals damage.",
      sand: "Shoot the real seal while its gold mark is revealed.",
    };
    return {
      ...this,
      title: OBJECTIVE_TITLES[this.id],
      opensIn: Math.max(0, this.activateAt - time),
      instruction: this.solved
        ? "Shield broken. Attack the boss."
        : instructions[this.id],
    };
  }
}
