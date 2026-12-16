(function (root) {
  "use strict";
  const W =
    typeof module !== "undefined" && module.exports
      ? require("./battlefield-data.js")
      : root.BattleWorld;
  const D =
    typeof module !== "undefined" && module.exports
      ? require("./raid-data.js")
      : root.RaidData;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
    lerp = (a, b, t) => a + (b - a) * t,
    STEP = 1 / 60;
  function rng(seed) {
    let x = seed >>> 0;
    return () => {
      x += 0x6d2b79f5;
      let t = x;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function profile(raw) {
    const p = {
      version: 1,
      credits: 300,
      unlocked: ["akm", "pistol"],
      upgrades: { armor: 0, supply: 0, handling: 0 },
      stats: { raids: 0, kills: 0, extractions: 0, best: 0 },
      selected: "recovery",
      difficulty: "regular",
      primary: "akm",
    };
    if (!raw || raw.version !== 1) return p;
    for (const k of ["credits"])
      if (Number.isFinite(raw[k])) p[k] = clamp(Math.floor(raw[k]), 0, 1e8);
    for (const k of Object.keys(p.stats))
      if (Number.isFinite(raw.stats?.[k]))
        p.stats[k] = clamp(Math.floor(raw.stats[k]), 0, 1e8);
    for (const k of Object.keys(p.upgrades))
      if (Number.isInteger(raw.upgrades?.[k]))
        p.upgrades[k] = clamp(raw.upgrades[k], 0, 2);
    if (Array.isArray(raw.unlocked))
      p.unlocked = [
        ...new Set([
          "akm",
          "pistol",
          ...raw.unlocked.filter((id) => D.weapons.some((w) => w.id === id)),
        ]),
      ];
    if (D.contracts.some((c) => c.id === raw.selected))
      p.selected = raw.selected;
    if (D.difficulties[raw.difficulty]) p.difficulty = raw.difficulty;
    if (p.unlocked.includes(raw.primary) && raw.primary !== "pistol")
      p.primary = raw.primary;
    return p;
  }
  function purchase(p, id) {
    const weapon = D.weapons.find((w) => w.id === id);
    if (weapon) {
      if (p.unlocked.includes(id) || p.credits < weapon.unlock) return false;
      p.credits -= weapon.unlock;
      p.unlocked.push(id);
      return true;
    }
    const u = D.upgrades.find((u) => u.id === id);
    if (!u || p.upgrades[id] >= u.max) return false;
    const cost = u.cost * (p.upgrades[id] + 1);
    if (p.credits < cost) return false;
    p.credits -= cost;
    p.upgrades[id]++;
    return true;
  }
  function direction(yaw, pitch = 0) {
    return {
      x: -Math.sin(yaw) * Math.cos(pitch),
      y: Math.sin(pitch),
      z: -Math.cos(yaw) * Math.cos(pitch),
    };
  }
  function rayBox(o, d, b, max = 1e6) {
    let lo = 0,
      hi = max;
    for (const [axis, min, maxv] of [
      ["x", b.x - b.w / 2, b.x + b.w / 2],
      ["y", b.y || 0, (b.y || 0) + b.h],
      ["z", b.z - b.d / 2, b.z + b.d / 2],
    ]) {
      const v = d[axis],
        n = o[axis];
      if (Math.abs(v) < 1e-9) {
        if (n < min || n > maxv) return null;
        continue;
      }
      let a = (min - n) / v,
        c = (maxv - n) / v;
      if (a > c) [a, c] = [c, a];
      lo = Math.max(lo, a);
      hi = Math.min(hi, c);
      if (lo > hi) return null;
    }
    return lo <= max ? lo : null;
  }
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  class Raid {
    constructor(
      p = profile(),
      contract = p.selected,
      difficulty = p.difficulty,
      seed = Date.now(),
    ) {
      this.profile = p;
      this.contract = structuredClone(
        D.contracts.find((c) => c.id === contract) || D.contracts[0],
      );
      this.map = W.maps[this.contract.map] || W.maps.outpost;
      this.contract.spawn = { ...this.map.start };
      this.contract.extraction = { ...this.map.extract };
      this.contract.objectives = this.map.objective.map((o) => ({ ...o }));
      this.difficulty = D.difficulties[difficulty] || D.difficulties.regular;
      this.seed = seed >>> 0;
      this.random = rng(seed);
      this.t = 0;
      this.acc = 0;
      this.status = "active";
      this.events = [];
      this.serial = 0;
      this.kills = 0;
      this.headshots = 0;
      this.shots = 0;
      this.hits = 0;
      this.wave = 1;
      this.nextWaveAt = 0;
      this.bossSpawned = false;
      this.bossDead = false;
      this.readyToExtract = false;
      this.result = null;
      this.cooldown = 0;
      this.reloadState = null;
      this.inspectUntil = 0;
      this.interaction = null;
      this.healState = null;
      this.lastDamage = -100;
      this.aim = false;
      this.worldRay = null;
      this.player = {
        ...this.contract.spawn,
        y: 0,
        pitch: 0,
        vx: 0,
        vz: 0,
        vy: 0,
        health: 100,
        armor: 50 + p.upgrades.armor * 30,
        stamina: 100,
        crouch: 0,
        lean: 0,
        grounded: true,
        slide: 0,
        sprinting: false,
        medkits: 2 + p.upgrades.supply,
        grenades: 2 + p.upgrades.supply,
        flashlight: true,
      };
      this.equipped = [p.primary, "pistol"];
      this.slot = 0;
      this.mags = {};
      this.reserves = {};
      for (const w of D.weapons) {
        this.mags[w.id] = w.mag;
        this.reserves[w.id] = w.reserve;
      }
      this.enemies = [];
      this.grenades = [];
      this.danger = [];
      this.loot = [];
      this.decals = [];
      this.walls = this.map.walls.map((w) => ({ ...w }));
      this.props = [];
      this.nodes = [];
      this.objectives = this.contract.objectives.map((o) => ({
        ...o,
        done: false,
        health: 110,
      }));
      this.generate();
      this.spawnSquad(Math.round(this.contract.count * this.difficulty.count));
    }
    get weapon() {
      return D.weapons.find((w) => w.id === this.equipped[this.slot]);
    }
    emit(type, data = {}) {
      this.events.push({ type, ...data });
      if (this.events.length > 140) this.events.shift();
    }
    eye() {
      const p = this.player;
      return {
        x: p.x + Math.cos(p.yaw) * p.lean * 0.18,
        y: p.y + 1.65 - p.crouch * 0.55,
        z: p.z - Math.sin(p.yaw) * p.lean * 0.18,
      };
    }
    floor(x, z) {
      return W.ground(this.map, x, z);
    }
    obstacle(x, z, r = 0.33, y = null, height = 1.7) {
      if (y === null) y = this.floor(x, z);
      const b = this.map.bounds;
      if (x - r < b.x0 || x + r > b.x1 || z - r < b.z0 || z + r > b.z1)
        return true;
      return this.walls.some(
        (w) =>
          !w.destroyed &&
          y < (w.y || 0) + w.h &&
          y + height > (w.y || 0) &&
          Math.abs(x - w.x) < w.w / 2 + r &&
          Math.abs(z - w.z) < w.d / 2 + r,
      );
    }
    safe(x, z, r = 0.38) {
      if (!this.obstacle(x, z, r)) return { x, z };
      let best = null,
        d = Infinity;
      for (const q of this.nodes) {
        const n = Math.hypot(q.x - x, q.z - z);
        if (n < d && !this.obstacle(q.x, q.z, r)) {
          best = q;
          d = n;
        }
      }
      return best ? { ...best } : { ...this.map.start };
    }
    move(p, dx, dz, r = 0.33) {
      const x = p.x + dx,
        z = p.z + dz,
        y = p.y || 0;
      if (!this.obstacle(x, z, r, y, p.crouch > 0.5 ? 1.1 : 1.75)) {
        p.x = x;
        p.z = z;
        return;
      }
      if (!this.obstacle(x, p.z, r, y, p.crouch > 0.5 ? 1.1 : 1.75)) p.x = x;
      if (!this.obstacle(p.x, z, r, y, p.crouch > 0.5 ? 1.1 : 1.75)) p.z = z;
    }
    generate() {
      this.props = this.map.props.map((q) => ({
        ...q,
        y: this.floor(q.x, q.z),
      }));
      for (const q of this.props) {
        if (Math.abs(Math.sin(q.angle || 0)) > 0.7) [q.w, q.d] = [q.d, q.w];
        this.walls.push(q);
      }
      const bounds = this.map.bounds;
      for (let z = bounds.z0 + 1; z < bounds.z1 - 1; z += 1.1)
        for (let x = bounds.x0 + 1; x < bounds.x1 - 1; x += 1.1)
          if (!this.obstacle(x, z, 0.45)) this.nodes.push({ x, z });
      Object.assign(this.player, this.safe(this.player.x, this.player.z));
      this.player.y = this.floor(this.player.x, this.player.z);
      for (const o of this.objectives) {
        Object.assign(o, this.safe(o.x, o.z));
        o.y = this.floor(o.x, o.z);
      }
      Object.assign(
        this.contract.extraction,
        this.safe(this.contract.extraction.x, this.contract.extraction.z),
      );
      for (const [i, q] of this.map.loot.entries()) {
        const at = this.safe(...q);
        this.loot.push({
          id: "cache" + i,
          ...at,
          y: this.floor(at.x, at.z),
          kind: i % 3 === 0 ? "medkit" : i % 3 === 1 ? "armor" : "ammo",
          taken: false,
        });
      }
    }
    path(start, goal) {
      const size = 1.1,
        x0 = this.map.bounds.x0 + 1,
        z0 = this.map.bounds.z0 + 1,
        cell = (x, z) => [
          Math.round((x - x0) / size),
          Math.round((z - z0) / size),
        ],
        world = (x, z) => ({ x: x * size + x0, z: z * size + z0 }),
        a = cell(start.x, start.z),
        b = cell(goal.x, goal.z),
        open = [],
        seen = new Map();
      const push = (q) => {
        open.push(q);
        let i = open.length - 1;
        while (i > 0) {
          const parent = (i - 1) >> 1;
          if (open[parent].f <= q.f) break;
          open[i] = open[parent];
          i = parent;
        }
        open[i] = q;
      };
      const pop = () => {
        const result = open[0],
          last = open.pop();
        if (open.length) {
          let i = 0;
          while (i * 2 + 1 < open.length) {
            let c = i * 2 + 1;
            if (c + 1 < open.length && open[c + 1].f < open[c].f) c++;
            if (last.f <= open[c].f) break;
            open[i] = open[c];
            i = c;
          }
          open[i] = last;
        }
        return result;
      };
      push({ x: a[0], z: a[1], g: 0, f: 0, parent: null });
      seen.set(a.join(","), 0);
      let found = null,
        loops = 0;
      while (open.length && loops++ < 12000) {
        const q = pop();
        if (Math.hypot(q.x - b[0], q.z - b[1]) < 1.4) {
          found = q;
          break;
        }
        for (const [dx, dz] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const x = q.x + dx,
            z = q.z + dz,
            k = x + "," + z,
            g = q.g + 1,
            p = world(x, z);
          if ((seen.has(k) && seen.get(k) <= g) || this.obstacle(p.x, p.z, 0.4))
            continue;
          seen.set(k, g);
          push({
            x,
            z,
            g,
            f: g + Math.abs(x - b[0]) + Math.abs(z - b[1]),
            parent: q,
          });
        }
      }
      const result = [];
      while (found?.parent) {
        result.unshift(world(found.x, found.z));
        found = found.parent;
      }
      return result;
    }
    trace(o, d, max = 100) {
      let distance = max,
        wall = null;
      for (const w of this.walls) {
        if (w.destroyed) continue;
        const n = rayBox(o, d, w, max);
        if (n !== null && n < distance) {
          distance = n;
          wall = w;
        }
      }
      if (this.worldRay) {
        const n = this.worldRay(o, d, max);
        if (n !== null && Number.isFinite(n) && n < distance) {
          distance = n;
          wall = null;
        }
      }
      return { distance, wall };
    }
    visible(a, b) {
      const dx = b.x - a.x,
        dy = b.y - a.y,
        dz = b.z - a.z,
        n = Math.hypot(dx, dy, dz);
      if (!n) return true;
      return (
        this.trace(a, { x: dx / n, y: dy / n, z: dz / n }, n).distance >
        n - 0.15
      );
    }
    spawnSquad(n, boss = false) {
      const anchors = this.map.spawns;
      for (let i = 0; i < n; i++) {
        const goal = anchors[(i + (this.wave - 1) * 3) % anchors.length],
          q = this.safe(
            goal.x + (this.random() - 0.5) * 2,
            goal.z + (this.random() - 0.5) * 1.2,
          ),
          isBoss = boss && i === 0,
          heavy = isBoss || i % 4 === 3,
          hp = isBoss ? this.difficulty.bossHP : heavy ? 135 : 95;
        this.enemies.push({
          id: "enemy" + ++this.serial,
          ...q,
          y: this.floor(q.x, q.z),
          yaw: Math.PI / 2,
          home: { ...q },
          hp,
          maxHp: hp,
          heavy,
          boss: isBoss,
          phase: 1,
          state: "patrol",
          path: [],
          nextPath: 0,
          thinkAt: this.t + i * 0.09,
          noticed: 0,
          alertUntil: this.contract.id === "siege" ? 1e6 : 0,
          lastKnown:
            this.contract.id === "siege"
              ? { x: this.player.x, z: this.player.z }
              : null,
          nextShot: this.t + 4 + this.random() * 2,
          burst: 0,
          reloadAt: 0,
          ammo: heavy ? 24 : 20,
          lastShot: -10,
          lastHit: -10,
          deadAt: 0,
          moving: false,
          patrolAt: this.t + this.random() * 3,
          grenadeAt: this.t + 7,
          chargeUntil: 0,
          specialAt: this.t + 6,
          shield: false,
          stuck: 0,
          spawnAt: this.t,
        });
      }
      if (boss) {
        this.bossSpawned = true;
        this.emit("boss");
      } else this.emit("squad", { wave: this.wave });
    }
    select(slot) {
      if (!Number.isInteger(slot) || !this.equipped[slot]) return false;
      this.slot = slot;
      this.reloadState = null;
      this.inspectUntil = 0;
      this.cooldown = Math.max(this.cooldown, this.t + 0.15);
      this.aim = false;
      this.emit("equip", { weapon: this.weapon.id });
      return true;
    }
    reload() {
      const w = this.weapon;
      if (
        this.status !== "active" ||
        this.reloadState ||
        this.mags[w.id] >= w.mag ||
        this.reserves[w.id] <= 0
      )
        return false;
      this.reloadState = {
        weapon: w.id,
        until: this.t + w.reload,
        started: this.t,
      };
      this.inspectUntil = 0;
      this.aim = false;
      this.emit("reload", { weapon: w.id });
      return true;
    }
    inspect() {
      if (this.reloadState || this.t < this.cooldown) return;
      this.inspectUntil = this.t + (this.weapon.id === "pistol" ? 2.1 : 2.6);
      this.aim = false;
      this.emit("inspect", { weapon: this.weapon.id });
    }
    fire(pressed = true) {
      if (
        this.status !== "active" ||
        this.t < this.cooldown ||
        this.reloadState ||
        this.healState ||
        (!pressed && !this.weapon.auto)
      )
        return false;
      const w = this.weapon;
      if (this.mags[w.id] <= 0) {
        this.reload();
        this.cooldown = this.t + 0.2;
        return false;
      }
      this.interaction = null;
      this.inspectUntil = 0;
      this.mags[w.id]--;
      this.cooldown = this.t + w.rate;
      this.shots++;
      const o = this.eye(),
        base = direction(this.player.yaw, this.player.pitch),
        spread =
          (this.aim ? w.aimSpread : w.spread) *
          (1 - this.profile.upgrades.handling * 0.15) *
          (this.player.sprinting ? 2.5 : 1),
        end = [];
      let any = false;
      for (let i = 0; i < w.pellets; i++) {
        const d = {
            x: base.x + (this.random() - 0.5) * spread * 2,
            y: base.y + (this.random() - 0.5) * spread * 2,
            z: base.z + (this.random() - 0.5) * spread * 2,
          },
          len = Math.hypot(d.x, d.y, d.z);
        for (const k of ["x", "y", "z"]) d[k] /= len;
        const trace = this.trace(o, d, w.range);
        let hit = null,
          head = false,
          closest = trace.distance;
        for (const a of this.enemies) {
          if (a.hp <= 0) continue;
          const body = {
              x: a.x,
              z: a.z,
              y: a.y || 0,
              w: a.boss ? 0.85 : 0.58,
              d: a.boss ? 0.85 : 0.58,
              h: a.boss ? 2.25 : 1.82,
            },
            n = rayBox(o, d, body, w.range);
          if (n !== null && n < closest) {
            closest = n;
            hit = a;
            head = o.y + d.y * n > (a.y || 0) + (a.boss ? 1.87 : 1.47);
          }
        }
        if (hit) {
          let damage = w.damage * (head ? 2.6 : 1);
          if (w.id === "shotgun") damage *= clamp(1 - closest / 43, 0.18, 1);
          if (hit.shield) {
            const toward = direction(hit.yaw),
              front = (o.x - hit.x) * toward.x + (o.z - hit.z) * toward.z;
            if (front > 0 && !head) damage *= 0.25;
          }
          this.damageEnemy(hit, damage, head);
          any = true;
        } else if (trace.wall?.health) {
          trace.wall.health -= w.damage;
          if (trace.wall.health <= 0) {
            trace.wall.destroyed = true;
            this.emit("break", {
              x: trace.wall.x,
              y: trace.wall.h * 0.5,
              z: trace.wall.z,
              kind: trace.wall.kind,
            });
            if (trace.wall.kind === "barrel")
              this.explode(
                { x: trace.wall.x, y: 0.6, z: trace.wall.z },
                4.0,
                75,
                true,
              );
          }
        }
        const point = {
          x: o.x + d.x * closest,
          y: o.y + d.y * closest,
          z: o.z + d.z * closest,
        };
        end.push(point);
        this.emit("impact", { ...point, enemy: !!hit, head });
      }
      if (any) this.hits++;
      this.emit("fire", {
        weapon: w.id,
        origin: o,
        ends: end,
        owner: "player",
      });
      for (const a of this.enemies)
        if (a.hp > 0 && dist(a, this.player) < 28) {
          a.alertUntil = this.t + 8;
          a.lastKnown = { x: this.player.x, z: this.player.z };
        }
      return true;
    }
    damageEnemy(a, n, head = false) {
      if (a.hp <= 0) return;
      a.hp = Math.max(0, a.hp - n);
      a.lastHit = this.t;
      a.alertUntil = this.t + 12;
      a.nextShot = Math.max(a.nextShot, this.t + 0.2);
      this.emit("hit", {
        enemy: a.id,
        head,
        damage: n,
        x: a.x,
        y: head ? 1.6 : 1,
        z: a.z,
      });
      if (!a.hp) {
        a.deadAt = this.t;
        this.kills++;
        if (head) this.headshots++;
        this.emit("kill", { enemy: a.id, head, boss: a.boss });
        if (a.boss) {
          this.bossDead = true;
          this.readyToExtract = true;
          this.emit("extraction");
          this.danger = [];
        } else if (this.random() < 0.55)
          this.loot.push({
            id: "drop" + a.id,
            x: a.x,
            z: a.z,
            y: this.floor(a.x, a.z),
            kind: this.random() < 0.7 ? "ammo" : "armor",
            taken: false,
          });
      }
    }
    damagePlayer(n) {
      if (this.status !== "active") return;
      const p = this.player,
        absorbed = Math.min(p.armor, n * 0.65);
      p.armor -= absorbed;
      p.health = Math.max(0, p.health - (n - absorbed));
      this.lastDamage = this.t;
      this.healState = null;
      this.interaction = null;
      this.emit("hurt", { amount: n });
      if (p.health <= 0) this.finish(false);
    }
    finish(success) {
      if (this.status !== "active") return;
      this.status = success ? "extracted" : "dead";
      this.profile.stats.raids++;
      this.profile.stats.kills += this.kills;
      const reward = success
        ? Math.round(
            this.contract.reward * this.difficulty.reward +
              this.kills * 25 +
              this.headshots * 15,
          )
        : this.kills * 15;
      this.profile.credits += reward;
      if (success) {
        this.profile.stats.extractions++;
        if (!this.profile.stats.best || this.t < this.profile.stats.best)
          this.profile.stats.best = Math.round(this.t);
      }
      this.result = {
        success,
        reward,
        kills: this.kills,
        headshots: this.headshots,
        time: Math.round(this.t),
        accuracy: this.shots ? Math.round((this.hits / this.shots) * 100) : 0,
      };
      this.interaction = null;
      this.emit("result", this.result);
    }
    target() {
      const p = this.player,
        dir = direction(p.yaw, p.pitch),
        list = [];
      for (const o of this.objectives)
        if (!o.done) list.push({ ...o, kind: "objective" });
      for (const q of this.loot)
        if (!q.taken)
          list.push({
            ...q,
            kind: "loot",
            name: {
              ammo: "Ammunition",
              armor: "Armor plates",
              medkit: "Field medkit",
            }[q.kind],
            lootKind: q.kind,
          });
      if (this.readyToExtract)
        list.push({
          ...this.contract.extraction,
          id: "extract",
          kind: "extract",
          name: "Extract",
        });
      return (
        list
          .map((q) => ({
            q,
            d: dist(q, p),
            dot:
              ((q.x - p.x) * dir.x + (q.z - p.z) * dir.z) /
              (dist(q, p) || 0.01),
          }))
          .filter(
            (a) =>
              a.d < (a.q.kind === "extract" ? 3.4 : 2.8) &&
              (a.dot > -0.2 || a.d < 1) &&
              this.visible(this.eye(), {
                x: a.q.x,
                y: (a.q.y ?? this.floor(a.q.x, a.q.z)) + 0.8,
                z: a.q.z,
              }),
          )
          .sort((a, b) => a.d - b.d)[0]?.q || null
      );
    }
    interact() {
      if (this.status !== "active" || this.reloadState) return false;
      const q = this.target();
      if (!q) return false;
      if (q.kind === "loot") {
        const o = this.loot.find((o) => o.id === q.id);
        o.taken = true;
        if (o.kind === "ammo") {
          for (const w of D.weapons)
            this.reserves[w.id] = Math.min(
              w.reserve * 2,
              this.reserves[w.id] + (w.id === "shotgun" ? 12 : 45),
            );
        }
        if (o.kind === "armor")
          this.player.armor = Math.min(110, this.player.armor + 35);
        if (o.kind === "medkit")
          this.player.medkits = Math.min(6, this.player.medkits + 1);
        this.emit("loot", { kind: o.kind });
        return true;
      }
      this.interaction = {
        id: q.id,
        kind: q.kind,
        name: q.name,
        x: q.x,
        z: q.z,
        started: this.t,
        duration:
          q.kind === "extract"
            ? 4
            : this.contract.id === "blackout"
              ? 2.5
              : 1.4,
      };
      this.aim = false;
      return true;
    }
    heal() {
      const p = this.player;
      if (
        this.status !== "active" ||
        this.healState ||
        !p.medkits ||
        p.health >= 100 ||
        this.reloadState
      )
        return false;
      this.healState = { until: this.t + 2, started: this.t };
      this.aim = false;
      this.emit("heal");
      return true;
    }
    throwGrenade() {
      const p = this.player;
      if (
        this.status !== "active" ||
        p.grenades <= 0 ||
        this.t < (this.grenadeAt || 0)
      )
        return false;
      p.grenades--;
      this.grenadeAt = this.t + 0.8;
      const o = this.eye(),
        d = direction(p.yaw, p.pitch + 0.16);
      this.grenades.push({
        id: ++this.serial,
        ...o,
        vx: d.x * 12,
        vy: d.y * 12 + 3,
        vz: d.z * 12,
        until: this.t + 2.2,
        owner: "player",
      });
      this.emit("throw");
      return true;
    }
    explode(q, radius, damage, playerOwned) {
      this.emit("explosion", { ...q, radius });
      for (const a of this.enemies)
        if (a.hp > 0) {
          const d = Math.hypot(a.x - q.x, a.z - q.z);
          if (
            d < radius &&
            this.visible(
              { x: q.x, y: (q.y || 0) + 0.3, z: q.z },
              { x: a.x, y: (a.y || 0) + 1, z: a.z },
            )
          )
            this.damageEnemy(a, damage * (1 - (d / radius) * 0.7));
        }
      const d = Math.hypot(this.player.x - q.x, this.player.z - q.z);
      if (
        d < radius &&
        this.visible({ x: q.x, y: (q.y || 0) + 0.3, z: q.z }, this.eye())
      )
        this.damagePlayer(
          damage * (1 - (d / radius) * 0.7) * (playerOwned ? 0.7 : 1),
        );
    }
    enemyFire(a) {
      const o = { x: a.x, y: (a.y || 0) + (a.boss ? 1.85 : 1.5), z: a.z },
        eye = this.eye(),
        dx = eye.x - a.x,
        dy = eye.y - o.y,
        dz = eye.z - a.z,
        n = Math.hypot(dx, dy, dz),
        spread =
          0.043 *
          this.difficulty.spread *
          (1 + Math.hypot(this.player.vx, this.player.vz) * 0.14),
        d = {
          x: dx / n + (this.random() - 0.5) * spread * 2,
          y: dy / n + (this.random() - 0.5) * spread * 2,
          z: dz / n + (this.random() - 0.5) * spread * 2,
        },
        len = Math.hypot(d.x, d.y, d.z);
      for (const k of ["x", "y", "z"]) d[k] /= len;
      const trace = this.trace(o, d, 60),
        p = this.player,
        hit = rayBox(
          o,
          d,
          {
            x: p.x,
            z: p.z,
            y: p.y,
            w: 0.52,
            d: 0.52,
            h: 1.75 - p.crouch * 0.55,
          },
          trace.distance,
        );
      let end = trace.distance;
      if (hit !== null) {
        end = hit;
        this.damagePlayer(
          (a.boss ? 11 : a.heavy ? 12 : 10) * this.difficulty.damage,
        );
      }
      a.lastShot = this.t;
      this.emit("fire", {
        owner: a.id,
        weapon: "akm",
        origin: o,
        ends: [{ x: o.x + d.x * end, y: o.y + d.y * end, z: o.z + d.z * end }],
      });
    }
    updateEnemies(dt) {
      const p = this.player,
        eye = this.eye();
      for (const a of this.enemies) {
        if (a.hp <= 0) continue;
        const distance = dist(a, p);
        if (this.t < a.thinkAt) continue;
        a.thinkAt = this.t + 0.085;
        const tick = 0.085,
          oldX = a.x,
          oldZ = a.z,
          los =
            distance < 44 &&
            this.visible(
              { x: a.x, y: (a.y || 0) + (a.boss ? 1.85 : 1.5), z: a.z },
              eye,
            ),
          look = direction(a.yaw),
          fov =
            ((p.x - a.x) * look.x + (p.z - a.z) * look.z) /
            Math.max(0.01, distance),
          aware = los && (fov > 0.25 || a.alertUntil > this.t || distance < 5);
        if (aware) {
          a.noticed += tick;
          a.lastKnown = { x: p.x, z: p.z };
          a.alertUntil = this.t + 6;
          a.yaw = Math.atan2(a.x - p.x, a.z - p.z);
        } else a.noticed = Math.max(0, a.noticed - tick * 0.5);
        a.state = a.reloadAt
          ? "reload"
          : aware
            ? "engage"
            : a.alertUntil > this.t
              ? "search"
              : "patrol";
        if (a.reloadAt && this.t >= a.reloadAt) {
          a.ammo = a.heavy ? 24 : 20;
          a.reloadAt = 0;
        }
        if (a.boss) {
          const phase =
            a.hp / a.maxHp < 0.33 ? 3 : a.hp / a.maxHp < 0.66 ? 2 : 1;
          if (phase !== a.phase) {
            a.phase = phase;
            a.shield = phase === 2;
            this.emit("phase", { phase, x: a.x, y: 1, z: a.z });
            if (phase === 2) this.spawnSquad(2);
          }
          if (
            this.t > a.specialAt &&
            a.alertUntil > this.t &&
            this.t - a.spawnAt > 4
          ) {
            a.specialAt = this.t + (phase === 3 ? 6.5 : 9);
            if (phase === 2 && distance > 5 && distance < 18) {
              a.chargeStart = this.t + 0.55;
              a.chargeUntil = this.t + 1.85;
              const n = Math.max(0.01, dist(a, p));
              a.chargeDx = (p.x - a.x) / n;
              a.chargeDz = (p.z - a.z) / n;
              this.emit("charge", { x: a.x, z: a.z });
            } else {
              let impactY = this.floor(p.x, p.z);
              for (const roof of this.walls)
                if (
                  roof.kind === "roof" &&
                  Math.abs(roof.x - p.x) < roof.w / 2 &&
                  Math.abs(roof.z - p.z) < roof.d / 2
                )
                  impactY = Math.max(impactY, roof.y + roof.h);
              this.danger.push({
                id: ++this.serial,
                x: p.x,
                z: p.z,
                y: impactY + 0.08,
                radius: phase === 3 ? 3.6 : 3,
                until: this.t + 1.75,
                owner: a.id,
              });
              this.emit("warning", { x: p.x, z: p.z });
            }
          }
        }
        if (a.chargeUntil > this.t) {
          if (this.t >= a.chargeStart) {
            const ox = a.x,
              oz = a.z;
            this.move(
              a,
              (a.chargeDx || 0) * tick * 8,
              (a.chargeDz || 0) * tick * 8,
              0.45,
            );
            if (Math.hypot(a.x - ox, a.z - oz) < 0.01) {
              a.chargeUntil = 0;
              a.nextShot = this.t + 1.1;
            }
            if (distance < 1.6) {
              this.damagePlayer(28 * this.difficulty.damage);
              a.chargeUntil = 0;
            }
          }
        } else if (
          aware &&
          a.noticed > this.difficulty.reaction &&
          this.t > a.nextShot &&
          !a.reloadAt &&
          this.t - a.spawnAt > 3
        ) {
          if (!a.ammo) {
            a.reloadAt = this.t + 2.3;
            a.burst = 0;
          } else {
            this.enemyFire(a);
            a.ammo--;
            a.burst++;
            if (a.burst >= (a.boss ? 5 : 3)) {
              a.burst = 0;
              a.nextShot = this.t + 1.8 + this.random() * 1.2;
            } else a.nextShot = this.t + (a.boss ? 0.14 : 0.22);
          }
        }
        if (this.t > a.nextPath && a.chargeUntil <= this.t) {
          a.nextPath = this.t + 1.5 + this.random();
          let goal;
          if (a.alertUntil > this.t) {
            const known = a.lastKnown || a.home;
            const cover = this.props
              .filter((q) => !q.destroyed)
              .sort((u, v) => dist(u, a) - dist(v, a))[0];
            if (
              cover &&
              (a.reloadAt || a.hp < a.maxHp * 0.4) &&
              dist(cover, a) < 11
            ) {
              const dx = cover.x - p.x,
                dz = cover.z - p.z,
                n = Math.hypot(dx, dz) || 1;
              goal = this.safe(
                cover.x + (dx / n) * (cover.w / 2 + 0.8),
                cover.z + (dz / n) * (cover.d / 2 + 0.8),
              );
            } else if (distance > 18 || !los) {
              const angle = this.random() * Math.PI * 2;
              goal = this.safe(
                known.x + Math.cos(angle) * (3 + this.random() * 4),
                known.z + Math.sin(angle) * 3,
              );
            } else if (a.burst === 0 && this.random() < 0.55) {
              const angle =
                Math.atan2(a.z - p.z, a.x - p.x) +
                (this.random() < 0.5 ? -0.55 : 0.55);
              goal = this.safe(
                p.x + Math.cos(angle) * Math.max(8, distance),
                p.z + Math.sin(angle) * Math.max(6, distance),
              );
            }
          } else if (this.t > a.patrolAt) {
            goal = this.safe(
              a.home.x + (this.random() - 0.5) * 8,
              a.home.z + (this.random() - 0.5) * 6,
            );
            a.patrolAt = this.t + 5 + this.random() * 4;
          }
          if (goal) a.path = this.path(a, goal);
        }
        if (a.path.length && a.chargeUntil <= this.t) {
          const q = a.path[0],
            dx = q.x - a.x,
            dz = q.z - a.z,
            n = Math.hypot(dx, dz);
          if (n < 0.2) a.path.shift();
          else {
            const speed = a.boss ? 1.6 : a.alertUntil > this.t ? 2.6 : 1.15;
            this.move(
              a,
              (dx / n) * tick * speed,
              (dz / n) * tick * speed,
              0.31,
            );
            if (!aware) a.yaw = Math.atan2(-dx, -dz);
          }
        }
        a.moving = Math.hypot(a.x - oldX, a.z - oldZ) > 0.012;
        if (a.path.length && !a.moving) a.stuck += tick;
        else a.stuck = 0;
        if (a.stuck > 1) {
          a.path = [];
          a.nextPath = 0;
          a.stuck = 0;
        }
        a.y = this.floor(a.x, a.z);
        if (los && distance < 1.5 && this.t > (a.meleeAt || 0)) {
          a.meleeAt = this.t + 2.5;
          this.damagePlayer(13 * this.difficulty.damage);
        }
      }
    }
    step(dt = STEP, input = {}) {
      if (this.status !== "active") return;
      dt = clamp(dt, 0, 0.05);
      this.t += dt;
      const p = this.player;
      this.aim = !!input.aim && !this.reloadState && !this.healState;
      if (this.reloadState && this.t >= this.reloadState.until) {
        const id = this.reloadState.weapon,
          w = D.weapons.find((w) => w.id === id),
          n = Math.min(w.mag - this.mags[id], this.reserves[id]);
        this.mags[id] += n;
        this.reserves[id] -= n;
        this.reloadState = null;
        this.emit("ready");
      }
      if (this.healState && this.t >= this.healState.until) {
        p.medkits--;
        p.health = Math.min(100, p.health + 60);
        this.healState = null;
        this.emit("healed");
      }
      if (this.t - this.lastDamage > 10 && p.health < 100)
        p.health = Math.min(100, p.health + dt * 2.2);
      let x = clamp(input.x || 0, -1, 1),
        z = clamp(input.z || 0, -1, 1),
        len = Math.hypot(x, z);
      if (len > 1) {
        x /= len;
        z /= len;
      }
      const moving = len > 0.1;
      if (p.stamina <= 2) this.exhausted = true;
      if (p.stamina >= 25) this.exhausted = false;
      p.sprinting =
        !!input.sprint &&
        !this.exhausted &&
        moving &&
        p.stamina > 2 &&
        !this.aim &&
        !input.crouch &&
        !this.reloadState;
      if (
        input.crouch &&
        !this.wasCrouch &&
        this.wasSprint &&
        p.stamina > 20 &&
        p.grounded
      ) {
        p.slide = 0.65;
        p.stamina -= 20;
        this.emit("slide");
      }
      this.wasCrouch = !!input.crouch;
      this.wasSprint = p.sprinting;
      p.crouch = lerp(
        p.crouch,
        input.crouch || p.slide > 0 ? 1 : 0,
        1 - Math.exp(-dt * 14),
      );
      p.lean = lerp(p.lean, input.lean || 0, 1 - Math.exp(-dt * 12));
      p.stamina = clamp(p.stamina + (p.sprinting ? -15 : 18) * dt, 0, 100);
      let speed = this.healState
        ? 1.1
        : p.sprinting
          ? 6.5
          : this.aim
            ? 2.6
            : p.crouch > 0.5
              ? 2.1
              : 4.1;
      if (p.slide > 0) {
        speed = (8 * p.slide) / 0.65 + 2;
        p.slide = Math.max(0, p.slide - dt);
        if (!moving) {
          z = 1;
        }
      }
      const vx = (x * Math.cos(p.yaw) - z * Math.sin(p.yaw)) * speed,
        vz = (-x * Math.sin(p.yaw) - z * Math.cos(p.yaw)) * speed,
        acc = 1 - Math.exp(-dt * (moving ? 12 : 17));
      p.vx = lerp(p.vx, vx, acc);
      p.vz = lerp(p.vz, vz, acc);
      this.move(p, p.vx * dt, p.vz * dt);
      if (input.jump && p.grounded && !this.wasJump && p.crouch < 0.3) {
        p.vy = 4.7;
        p.grounded = false;
      }
      this.wasJump = !!input.jump;
      p.vy -= 12 * dt;
      p.y += p.vy * dt;
      const floor = this.floor(p.x, p.z);
      if (p.y < floor) {
        p.y = floor;
        p.vy = 0;
        p.grounded = true;
      }
      if (this.interaction) {
        if (
          moving ||
          this.t - this.lastDamage < 0.1 ||
          dist(p, this.interaction) > 3.5
        )
          this.interaction = null;
        else if (
          this.t >=
          this.interaction.started + this.interaction.duration
        ) {
          if (this.interaction.kind === "extract") {
            this.finish(true);
            return;
          }
          const o = this.objectives.find((o) => o.id === this.interaction.id);
          if (o) {
            o.done = true;
            this.emit("objective", { id: o.id, name: o.name });
          }
          this.interaction = null;
        }
      }
      for (const g of this.grenades) {
        g.vy -= 9.8 * dt;
        const next = {
            x: g.x + g.vx * dt,
            y: g.y + g.vy * dt,
            z: g.z + g.vz * dt,
          },
          d = { x: next.x - g.x, y: next.y - g.y, z: next.z - g.z },
          n = Math.hypot(d.x, d.y, d.z);
        if (
          n &&
          this.trace(g, { x: d.x / n, y: d.y / n, z: d.z / n }, n).distance < n
        ) {
          g.vx *= -0.45;
          g.vz *= -0.45;
          if (g.vy < 0) g.vy = Math.abs(g.vy) * 0.4;
          next.y = g.y;
        } else {
          g.x = next.x;
          g.z = next.z;
        }
        g.y = next.y;
        const ground = this.floor(g.x, g.z) + 0.12;
        if (g.y < ground) {
          g.y = ground;
          g.vy = Math.abs(g.vy) * 0.38;
          g.vx *= 0.9;
          g.vz *= 0.9;
        }
        if (this.t >= g.until) {
          this.explode(g, 4.5, 150, true);
          g.done = true;
        }
      }
      this.grenades = this.grenades.filter((g) => !g.done);
      for (const q of this.danger)
        if (this.t >= q.until && !q.done) {
          this.explode(
            { x: q.x, y: (q.y ?? this.floor(q.x, q.z)) + 0.2, z: q.z },
            q.radius,
            65,
            false,
          );
          q.done = true;
        }
      this.danger = this.danger.filter((q) => !q.done);
      this.updateEnemies(dt);
      const alive = this.enemies.filter((a) => a.hp > 0 && !a.boss).length;
      if (this.contract.id === "siege" && !this.bossSpawned && alive <= 0) {
        if (!this.nextWaveAt) this.nextWaveAt = this.t + 6;
        if (this.t >= this.nextWaveAt) {
          this.wave++;
          this.nextWaveAt = 0;
          if (this.wave >= 3) this.spawnSquad(3, true);
          else this.spawnSquad(Math.round(6 * this.difficulty.count));
        }
      } else if (
        this.contract.id !== "siege" &&
        !this.bossSpawned &&
        this.objectives.every((o) => o.done)
      ) {
        this.spawnSquad(3, true);
      }
    }
    advance(dt, input = {}) {
      this.acc = Math.min(0.12, this.acc + clamp(dt, 0, 0.12));
      let ticks = 0;
      while (this.acc >= STEP - 1e-9) {
        this.step(STEP, input);
        this.acc -= STEP;
        ticks++;
      }
      return ticks;
    }
  }
  const api = {
    Raid,
    profile,
    purchase,
    rayBox,
    direction,
    rng,
    clamp,
    lerp,
    STEP,
  };
  root.RaidCore = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
