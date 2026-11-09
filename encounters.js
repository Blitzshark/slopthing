import { StageTrial, STAGE_TRIALS } from "./stage-trials.js";
import { MINION_TYPES } from "./boss-patterns.js";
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
    this.routeId = ++a.serial;
    Object.defineProperty(this, "navigation", { value: new Map() });
    if (STAGE_TRIALS[this.id]?.[this.phase - 2])
      Object.defineProperty(this, "trial", { value: new StageTrial(this) });
    this.solved = false;
    this.count = 0;
    this.required = this.id === "eclipse" ? 4 : this.id === "sand" ? 1 : 3;
    this.randomized = a.randomObjectives !== false;
    this.roll = this.randomized ? a.random() : 0;
    this.challenge =
      this.roll > 0.78 ? "Extreme" : this.roll > 0.38 ? "Hard" : "Standard";
    this.workScale = this.randomized
      ? this.challenge === "Extreme"
        ? 1.65
        : this.challenge === "Hard"
          ? 1.3
          : 1
      : 1;
    this.crystalsPerRealm = this.randomized
      ? 2 + Math.floor(a.random() * 2)
      : 2;
    this.revealWindow =
      this.challenge === "Extreme" ? 1.5 : this.challenge === "Hard" ? 2 : 2.5;
    this.objects = [];
    this.started = a.time;
    this.order = 0;
    this.banked = 0;
    this.tide = 0;
    this.floodLanes =
      this.id === "tide"
        ? [
            { y: CY - 460, halfHeight: 90 },
            { y: CY + 460, halfHeight: 90 },
          ]
        : [];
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
  }
  positions(a, count, realm = false) {
    const result = [],
      blocked = realm
        ? [
            { x: 1050, y: 1000, r: 190 },
            { x: 1800, y: 1450, r: 190 },
            { x: 2400, y: 800, r: 190 },
          ]
        : [];
    for (let tries = 0; result.length < count && tries < 500; tries++) {
      const p = {
        x: Math.round(450 + a.random() * 2500),
        y: Math.round(400 + a.random() * 1550),
      };
      if (
        Math.hypot(p.x - CX, p.y - CY) < 350 ||
        result.some((q) => distance(p, q) < 400) ||
        blocked.some((q) => distance(p, q) < q.r + 120)
      )
        continue;
      // Keep tasks off damaging terrain and leave space around their interaction area.
      if (
        !realm &&
        this.id === "ember" &&
        [
          { x: CX - 620, y: CY - 260 },
          { x: CX + 620, y: CY + 260 },
        ].some((q) => distance(p, q) < 310)
      )
        continue;
      result.push(p);
    }
    return result;
  }
  navigate(p, goal) {
    const obstacles = this.objects.filter(
      (o) => o.kind === "obstacle" && o.realm === (p.realm || 0),
    );
    if (!obstacles.length) return goal;
    const clear = (from, to) => {
      const dx = to.x - from.x,
        dy = to.y - from.y,
        dd = dx * dx + dy * dy || 1;
      return !obstacles.some((o) => {
        const t = clamp(((o.x - from.x) * dx + (o.y - from.y) * dy) / dd, 0, 1);
        return (
          Math.hypot(o.x - from.x - dx * t, o.y - from.y - dy * t) < o.r + 40
        );
      });
    };
    if (clear(p, goal)) {
      p.objectivePath = null;
      return goal;
    }
    const key =
      this.routeId +
      ":" +
      (p.realm || 0) +
      ":" +
      (goal.id || goal.x + ":" + goal.y);
    if (p.objectivePath?.key === key) {
      while (
        p.objectivePath.points.length &&
        distance(p, p.objectivePath.points[0]) < 65
      )
        p.objectivePath.points.shift();
      if (p.objectivePath.points.length) return p.objectivePath.points[0];
    }
    let graph = this.navigation.get(p.realm || 0);
    if (!graph) {
      const nodes = [];
      for (let x = 260; x <= 3140; x += 180)
        for (let y = 260; y <= 2240; y += 180)
          if (!obstacles.some((o) => distance({ x, y }, o) < o.r + 50))
            nodes.push({ x, y });
      const indexByCell = new Map(nodes.map((n, i) => [`${n.x}:${n.y}`, i]));
      const neighbors = nodes.map((node) => {
        const result = [];
        for (const dx of [-180, 0, 180])
          for (const dy of [-180, 0, 180]) {
            if (!dx && !dy) continue;
            const index = indexByCell.get(`${node.x + dx}:${node.y + dy}`);
            if (index !== undefined && clear(node, nodes[index]))
              result.push(index);
          }
        return result;
      });
      graph = { nodes, neighbors };
      this.navigation.set(p.realm || 0, graph);
    }
    const { nodes, neighbors } = graph;
    const nearest = (point) => {
      let index,
        closest = Infinity;
      for (let i = 0; i < nodes.length; i++) {
        const d = distance(nodes[i], point);
        if (d < closest && clear(point, nodes[i])) {
          index = i;
          closest = d;
        }
      }
      return index;
    };
    const start = nearest(p),
      end = nearest(goal);
    if (start === undefined || end === undefined) return goal;
    const queue = [start],
      prev = new Map([[start, -1]]);
    for (let head = 0; head < queue.length && !prev.has(end); head++) {
      const index = queue[head],
        node = nodes[index];
      for (const j of neighbors[index])
        if (!prev.has(j)) {
          prev.set(j, index);
          queue.push(j);
        }
    }
    if (!prev.has(end)) return goal;
    const path = [];
    for (let at = end; at !== -1; at = prev.get(at)) path.unshift(nodes[at]);
    path.push({ x: goal.x, y: goal.y });
    p.objectivePath = { key, points: path };
    return path[0];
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
    if (this.trial) {
      this.trial.setup(a);
      return;
    }
    const points = this.randomized
      ? this.positions(
          a,
          this.id === "sand"
            ? 4 + Math.floor(a.random() * 2)
            : 3 + Math.floor(a.random() * 3),
        )
      : [
          { x: CX - 600, y: CY + 160 },
          { x: CX + 600, y: CY + 160 },
          { x: CX, y: CY - 650 },
        ];
    this.required = points.length;
    if (this.id === "ember")
      points.forEach((p) => this.object("vent", p.x, p.y));
    if (this.id === "frost")
      points.forEach((p, i) =>
        this.object("ice-lock", p.x, p.y, {
          hp: Math.round(180 * this.workScale),
          maxHp: Math.round(180 * this.workScale),
          order: i,
        }),
      );
    if (this.id === "storm")
      points.forEach((p, i) => this.object("relay", p.x, p.y, { order: i }));
    if (this.id === "eclipse") {
      this.required = this.crystalsPerRealm * 2;
      this.object("portal", CX - 500, CY + 300, { to: 1 });
      this.object("portal", CX + 500, CY + 300, { to: 2 });
      for (const realm of [1, 2]) {
        this.object("portal", 470, CY, { realm, to: 0 });
        for (const p of this.randomized
          ? this.positions(a, this.crystalsPerRealm, true)
          : [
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
      this.required = this.randomized
        ? this.challenge === "Extreme"
          ? 3
          : this.challenge === "Hard"
            ? 2
            : 1
        : 1;
      this.real = this.randomized
        ? Math.floor(a.random() * points.length)
        : (a.boss.phase - 1) % 3;
      points.forEach((p, i) =>
        this.object("seal", p.x, p.y, {
          hp: Math.round(210 * this.workScale),
          maxHp: Math.round(210 * this.workScale),
          order: i,
        }),
      );
    }
    for (const o of this.objects)
      o.workRequired =
        ({ vent: 1.8, relay: 2, drain: 4 }[o.kind] || 1) * this.workScale;
    if (this.randomized && this.challenge !== "Standard")
      for (
        let i = 0;
        i < (this.challenge === "Extreme" ? 2 : 1) && a.adds.length < 6;
        i++
      )
        a.adds.push({
          id: "sentinel" + a.serial++ + "-" + i,
          x: CX + (i ? 300 : -300),
          y: CY - 200,
          realm: 0,
          type: MINION_TYPES[this.id],
          hp: 150,
          maxHp: 150,
          attack: 2 + i,
        });
    a.boss.shielded = true;
  }
  complete(a, o) {
    if (!this.active || o.done) return;
    o.done = true;
    this.count++;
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
    if (this.trial) {
      this.trial.hit(a, o, n, p);
      return;
    }
    if (
      (o.kind === "ice-lock" && o.order === this.order) ||
      (o.kind === "seal" &&
        o.order === this.real &&
        (a.time - this.started) % 7 < this.revealWindow)
    ) {
      o.hp = Math.max(0, o.hp - n);
      if (!o.hp) {
        this.complete(a, o);
        this.order++;
        if (o.kind === "seal") {
          const next = this.objects.find((o) => o.kind === "seal" && !o.done);
          if (next) this.real = next.order;
        }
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
    if (!this.active || this.id !== "iron" || this.solved || this.trial) return;
    for (const o of this.objects)
      if (!o.done && distance(o, { x, y }) < 170) this.complete(a, o);
    if (this.count >= this.required) this.expose(a);
  }
  botGoal(a, p) {
    if (!this.active || this.solved) return null;
    if (this.trial) return this.trial.goal(a, p);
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
    if (this.trial) {
      this.trial.step(a, dt);
      return;
    }
    this.tide = (Math.sin((a.time - this.started) * 0.45) + 1) / 2;
    for (const o of this.objects) {
      o.active =
        !o.done &&
        (o.kind === "ice-lock" || o.kind === "relay"
          ? o.order === this.order
          : o.kind === "seal"
            ? o.order === this.real &&
              (a.time - this.started) % 7 < this.revealWindow
            : true);
    }
    for (const p of a.players.values()) {
      if (p.dead || p.down) continue;
      const realm = p.realm || 0,
        interacting = !p.fireAction && (p.input.revive || p.bot);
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
          a.emit("pickup", {
            target: p.id,
            realm: p.realm || 0,
            x: p.x,
            y: p.y,
            carried: p.carried,
          });
        }
        if (o.kind === "burning-seed" && interacting && !p.carried)
          p.carried = 1;
        if (o.kind === "root-heart" && p.carried && interacting) {
          p.carried = 0;
          this.complete(a, o);
        }
        if (o.kind === "vent" && interacting) {
          o.progress += dt;
          if (o.progress >= o.workRequired) this.complete(a, o);
        }
        if (o.kind === "relay" && o.active) {
          o.progress += dt;
          if (o.progress >= o.workRequired) {
            this.complete(a, o);
            this.order++;
          }
        }
        if (o.kind === "drain" && interacting && this.tide < 0.7) {
          o.progress += dt;
          if (o.progress >= o.workRequired) this.complete(a, o);
        }
      }
      if (this.id === "thorn" && p.carried && (p.seedBurnAt || 0) < a.time) {
        a.damage(p, 4, { x: p.x, y: p.y, kind: "seed" });
        p.seedBurnAt = a.time + 1;
      }
      if (
        this.id === "tide" &&
        this.tide > 0.8 &&
        this.floodLanes.some(
          (lane) => Math.abs(p.y - lane.y) < lane.halfHeight,
        ) &&
        (p.floodAt || 0) < a.time
      ) {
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
  dropCarried(a, p) {
    if (!p?.carried) return;
    if (this.trial) this.trial.drop(a, p);
    else {
      if (this.id === "eclipse")
        for (let i = 0; i < p.carried; i++)
          this.object("rift-crystal", p.x + i * 30, p.y, {
            realm: p.realm || 0,
          });
      p.carried = 0;
    }
  }
  summary(time = this.started) {
    const instructions = {
      ember: "Hold F at each furnace vent to cool the armor.",
      frost: "Shoot the lit memory lock. Follow the revealed rune order.",
      storm: "Stand on the lit relay until it charges. Follow the circuit.",
      eclipse:
        "F: enter a portal. Collect the marked crystals in each dimension and return them.",
      thorn: "F: take a burning seed, then deliver it to a root heart.",
      iron: "Stand behind an anchor and bait the boss charge into it.",
      tide: "Hold F at drains during low tide. Avoid the marked flood channels at high tide.",
      sand: "Shoot the real seal while its gold mark is revealed.",
    };
    return {
      id: this.id,
      phase: this.phase,
      variant: this.variant,
      mode: this.trial?.mode,
      active: this.active,
      solved: this.solved,
      count: this.count,
      required: this.required,
      challenge: this.challenge,
      objects: this.objects,
      order: this.order,
      real: this.real,
      tide: this.tide,
      floodLanes: this.floodLanes,
      windowOpen: this.windowOpen,
      carrierLabel: this.carrierLabel,
      title: this.title || OBJECTIVE_TITLES[this.id],
      opensIn: Math.max(0, this.activateAt - time),
      instruction: this.solved
        ? "Shield broken. Attack the boss."
        : this.instruction || instructions[this.id],
    };
  }
}
