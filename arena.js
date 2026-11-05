import {
  actorDimensions,
  eyeHeight,
  BODY_DIMENSIONS,
  BODY_SHAPES,
  cleanAppearance,
} from "./public/appearance.js";
import { randomBytes } from "node:crypto";
import {
  makeMap,
  random,
  profile,
  simulate,
  FORMS,
  WEAPONS,
  solid,
  visionClear as lineClear,
  rayBox,
  bodyBox,
} from "./public/shared.js";
import { Navigation } from "./navigation.js";
export class Arena {
  constructor({ bots = 6, seed = Date.now(), mapId = "rotation" } = {}) {
    this.mapId = ["townhouse", "workshop", "sponza"].includes(mapId)
      ? mapId
      : "rotation";
    this.players = new Map();
    this.botTarget = bots;
    this.rng = random(seed);
    this.time = 0;
    this.serial = 0;
    this.round = 0;
    this.events = [];
    this.newRound();
    this.fillBots();
    this.assignRoles();
  }
  id() {
    return randomBytes(5).toString("hex");
  }
  emit(type, data = {}) {
    this.events.push({ id: ++this.serial, type, time: this.time, ...data });
    if (this.events.length > 100) this.events.shift();
  }
  spawn() {
    return this.map.spots[Math.floor(this.rng() * this.map.spots.length)];
  }
  reset(p) {
    Object.assign(p, this.spawn(), {
      hp: 100,
      maxHp: 100,
      dead: false,
      z: 0,
      vz: 0,
      yaw: 0,
      pitch: 0,
      stamina: 100,
      locked: false,
      frozen: false,
      scale: 1,
      rot: 0,
      form: Object.keys(FORMS)[Math.floor(this.rng() * 6)],
      clones: 2,
      cloneCd: 0,
      whistleCd: 0,
      changeCd: 0,
      bodyShape: p.appearance?.shape || "capsule",
      weapon: "shotgun",
      ammo: 6,
      magazines: Object.fromEntries(
        Object.entries(WEAPONS).map(([k, w]) => [k, w.mag]),
      ),
      shotCd: 0,
      reloadUntil: 0,
      lastShot: -100,
      lastWhistle: this.time,
      lastSeq: 0,
      ack: 0,
      queue: [],
      input: {},
      path: [],
      goal: null,
      nextPath: 0,
      known: new Map(),
      lastX: 0,
      lastY: 0,
      moveAge: 0,
    });
  }
  add(data = {}, bot = false) {
    const p = {
      id: this.id(),
      ...profile(data),
      bot,
      preference: ["hunter", "prop"].includes(data.preference)
        ? data.preference
        : "auto",
      role: "prop",
      appearance: bot
        ? cleanAppearance({
            shape: ["cube", "round", "capsule", "cylinder", "cone"][
              Math.floor(this.rng() * 5)
            ],
            color: ["#b7ae91", "#7a826b", "#78756c", "#927252"][
              Math.floor(this.rng() * 4)
            ],
          })
        : undefined,
    };
    this.reset(p);
    this.players.set(p.id, p);
    if (!bot && this.phase !== "hiding") {
      p.dead = true;
      p.spectator = true;
    }
    return p;
  }
  remove(id) {
    this.players.delete(id);
    this.fillBots();
    if (
      this.players.size &&
      ![...this.players.values()].some((p) => p.role === "hunter" && !p.dead)
    ) {
      const p = [...this.players.values()].find((p) => p.bot && !p.dead);
      if (p) this.setRole(p, "hunter");
    }
  }
  fillBots() {
    while (this.players.size < this.botTarget) {
      const names = [
        "Moss",
        "River",
        "Finch",
        "Wren",
        "Ash",
        "Cedar",
        "Pip",
        "Reed",
      ];
      this.add({ name: names[this.players.size % names.length] }, true);
    }
    while (
      this.players.size >
      Math.max(
        this.botTarget,
        [...this.players.values()].filter((p) => !p.bot).length,
      )
    ) {
      const p = [...this.players.values()]
        .reverse()
        .find((p) => p.bot && p.role !== "hunter");
      if (!p) break;
      this.players.delete(p.id);
    }
  }
  setRole(p, role) {
    p.role = role;
    p.bodyShape = p.appearance?.shape || "capsule";
    if (p.bodyShape) p.form = BODY_SHAPES[p.bodyShape].form;
    p.hp = p.maxHp = role === "hunter" ? 180 : 100;
    p.dead = false;
    p.spectator = false;
    p.frozen = role === "hunter" && this.phase === "hiding";
    if (role === "hunter") Object.assign(p, this.map.hunterSpawn);
    else {
      const spots = this.map.hideSpots;
      Object.assign(
        p,
        spots[Math.floor(this.rng() * spots.length)] || this.spawn(),
      );
    }
  }
  assignRoles() {
    const list = [...this.players.values()],
      hunters = Math.max(1, Math.ceil(list.length / 4));
    const ranked = list
      .map((p) => ({
        p,
        n:
          p.preference === "hunter"
            ? -2 + this.rng()
            : p.preference === "prop"
              ? 2 + this.rng()
              : this.rng(),
      }))
      .sort((a, b) => a.n - b.n);
    ranked.forEach(({ p }, i) =>
      this.setRole(p, i < hunters ? "hunter" : "prop"),
    );
  }
  newRound() {
    this.round++;
    let seed = Math.floor(this.rng() * 1e8);
    let next = makeMap(
      seed,
      this.mapId === "rotation" && this.round === 1 ? "townhouse" : this.mapId,
    );
    if (this.mapId === "rotation" && next.environment === this.map?.environment)
      next = makeMap(seed + 1, this.mapId);
    this.map = next;
    this.nav = new Navigation(this.map, 48);
    this.nav.connectedComponent();
    const reachable = (p) => {
      const n = this.nav.nearby(p);
      return n && Math.hypot(n.x - p.x, n.y - p.y) < 85;
    };
    this.map.spots = this.map.spots.filter(reachable);
    this.map.hideSpots = this.map.hideSpots.filter(reachable);
    if (!this.map.hideSpots.length) this.map.hideSpots = this.map.spots;
    this.map.hunterSpawn = this.map.spots.reduce(
      (a, b) =>
        Math.hypot(b.x - this.map.hunterSpawn.x, b.y - this.map.hunterSpawn.y) <
        Math.hypot(a.x - this.map.hunterSpawn.x, a.y - this.map.hunterSpawn.y)
          ? b
          : a,
      this.map.spots[0],
    );
    this.phase = "hiding";
    this.remaining = 20;
    this.decoys = [];
    this.result = "";
    for (const p of this.players.values()) this.reset(p);
    this.assignRoles();
  }
  input(id, m) {
    const p = this.players.get(id);
    if (
      !p ||
      !Number.isInteger(m.seq) ||
      m.seq <= (p.lastSeq || 0) ||
      !Number.isFinite(m.x) ||
      !Number.isFinite(m.y)
    )
      return;
    p.lastSeq = m.seq;
    p.queue.push({
      seq: m.seq,
      x: Math.max(-1, Math.min(1, m.x)),
      y: Math.max(-1, Math.min(1, m.y)),
      yaw: Number.isFinite(m.yaw) ? m.yaw : p.yaw,
      pitch: Number.isFinite(m.pitch) ? m.pitch : p.pitch,
      sprint: !!m.sprint,
      crouch: !!m.crouch,
      jump: !!m.jump,
    });
    if (p.queue.length > 12) p.queue.splice(0, p.queue.length - 12);
  }
  action(id, m = {}) {
    const p = this.players.get(id);
    if (!p || p.dead || this.phase === "results") return;
    if (
      m.type === "weapon" &&
      p.role === "hunter" &&
      WEAPONS[m.weapon] &&
      m.weapon === "shotgun" &&
      !p.reloadUntil
    ) {
      p.magazines[p.weapon] = p.ammo;
      p.weapon = m.weapon;
      p.ammo = p.magazines[p.weapon];
      p.shotCd = Math.max(0.25, p.shotCd);
      return;
    }
    if (m.type === "reload") {
      this.reload(p);
      return;
    }
    if (p.role !== "prop") return;
    if (m.type === "clone" && p.clones > 0 && p.cloneCd <= 0) {
      this.decoys.push({
        id: this.id(),
        owner: p.id,
        bodyShape: p.bodyShape,
        paintColor: p.appearance?.color,
        form: p.form,
        x: p.x,
        y: p.y,
        z: p.z,
        scale: p.scale,
        rot: p.rot,
      });
      p.clones--;
      p.cloneCd = 2;
      this.emit("clone", { player: p.id, x: p.x, y: p.y });
    }
    if (m.type === "whistle" && p.whistleCd <= 0) this.whistle(p);
    if (m.type === "lock") {
      p.locked = !p.locked;
      this.emit("lock", { player: p.id });
    }
    if (m.type === "rotate") p.rot += Math.PI / 4;
    if (m.type === "scale") {
      const next = Math.max(
        0.8,
        Math.min(1.15, p.scale + (m.direction > 0 ? 0.05 : -0.05)),
      );
      if (
        !solid(
          p.x,
          p.y,
          this.map.walls,
          (BODY_DIMENSIONS[p.bodyShape] || FORMS[p.form]).radius * next,
          this.map,
        )
      )
        p.scale = next;
    }
  }

  whistle(p) {
    p.whistleCd = 8;
    p.lastWhistle = this.time;
    this.emit("whistle", { player: p.id, x: p.x, y: p.y });
    for (const h of this.players.values())
      if (
        h.bot &&
        h.role === "hunter" &&
        !h.dead &&
        Math.hypot(h.x - p.x, h.y - p.y) < 1000
      )
        h.known.set(p.id, { x: p.x, y: p.y, until: this.time + 5 });
  }
  reload(p) {
    const w = WEAPONS[p.weapon];
    if (p.role === "hunter" && !p.dead && !p.reloadUntil && p.ammo < w.mag) {
      p.reloadUntil = this.time + w.reload;
      this.emit("reload", { player: p.id });
    }
  }
  fire(id, m = {}) {
    const p = this.players.get(id);
    if (
      !p ||
      p.dead ||
      p.role !== "hunter" ||
      this.phase !== "hunting" ||
      p.shotCd > 0 ||
      p.reloadUntil
    )
      return;
    if (p.ammo <= 0) {
      this.reload(p);
      return;
    }
    const yaw = Number.isFinite(m.yaw) ? m.yaw : p.yaw,
      pitch = Number.isFinite(m.pitch)
        ? Math.max(-1.35, Math.min(1.35, m.pitch))
        : p.pitch;
    p.yaw = yaw;
    p.pitch = pitch;
    const w = WEAPONS[p.weapon];
    p.ammo--;
    p.shotCd = w.rate;
    p.lastShot = this.time;
    const origin = { x: p.x, y: (p.z || 0) + eyeHeight(p), z: p.y };
    let valid = false;
    const impacts = [];
    const damage = new Map();
    for (let i = 0; i < w.pellets; i++) {
      const a = yaw + (this.rng() - 0.5) * w.spread,
        b = pitch + (this.rng() - 0.5) * w.spread;
      const dir = {
        x: -Math.sin(a) * Math.cos(b),
        y: Math.sin(b),
        z: -Math.cos(a) * Math.cos(b),
      };
      let distance = dir.y < 0 ? Math.min(w.range, -origin.y / dir.y) : w.range,
        hit = null,
        decoy = null;
      for (const wall of this.map.walls) {
        const d = rayBox(
          origin,
          dir,
          { x: wall.x, y: 0, z: wall.y, w: wall.w, h: wall.height, d: wall.h },
          distance,
        );
        if (d !== null && d < distance) {
          distance = d;
          hit = null;
          decoy = null;
        }
      }
      for (const q of this.players.values())
        if (q.role === "prop" && !q.dead) {
          const d = rayBox(origin, dir, bodyBox(q), distance);
          if (d !== null && d < distance) {
            distance = d;
            hit = q;
            decoy = null;
          }
        }
      for (const q of this.decoys) {
        const d = rayBox(
          origin,
          dir,
          bodyBox({ ...q, role: "prop" }),
          distance,
        );
        if (d !== null && d < distance) {
          distance = d;
          hit = null;
          decoy = q;
        }
      }
      if (hit) {
        const falloff = Math.max(0.5, 1 - (distance / w.range) * 0.5);
        damage.set(
          hit,
          (damage.get(hit) || 0) + Math.round(w.damage * falloff),
        );
        valid = true;
      }
      if (decoy) {
        valid = true;
        this.decoys = this.decoys.filter((d) => d !== decoy);
        this.emit("decoyBreak", { x: decoy.x, y: decoy.y, z: decoy.z });
      }
      impacts.push({
        x: origin.x + dir.x * distance,
        y: origin.y + dir.y * distance,
        z: origin.z + dir.z * distance,
        hit: !!hit,
      });
    }
    for (const [q, amount] of damage) {
      this.hurt(q, amount, p);
      p.known.set(q.id, { x: q.x, y: q.y, until: this.time + 6 });
    }
    if (!valid) this.hurt(p, 5, null);
    this.emit("shot", {
      player: p.id,
      weapon: p.weapon,
      origin,
      impacts,
      hit: damage.size > 0,
    });
    if (p.ammo === 0) this.reload(p);
  }
  hurt(p, amount, from) {
    p.hp = Math.max(0, p.hp - amount);
    this.emit("hit", { player: p.id, damage: amount, x: p.x, y: p.y });
    if (!p.hp) {
      p.dead = true;
      p.locked = false;
      this.emit("down", {
        player: p.id,
        from: from?.id,
        name: p.name,
        x: p.x,
        y: p.y,
      });
    }
  }
  finish(result) {
    if (this.phase === "results") return;
    this.phase = "results";
    this.result = result;
    this.remaining = 9;
    this.emit("roundEnd", { result });
  }
  bot(p, dt) {
    if (p.dead || p.frozen) return;
    let goal = p.goal;
    if (p.role === "prop") {
      const threat = [...this.players.values()].find(
        (h) =>
          h.role === "hunter" &&
          !h.dead &&
          Math.hypot(h.x - p.x, h.y - p.y) < 270 &&
          lineClear(h, p, this.map),
      );
      if (threat && this.phase === "hunting" && !p.escapeUntil) {
        p.escapeUntil = this.time + 3;
        p.goal =
          this.map.hideSpots
            .filter((s) => Math.hypot(s.x - threat.x, s.y - threat.y) > 500)
            .sort(
              (a, b) =>
                Math.hypot(a.x - p.x, a.y - p.y) -
                Math.hypot(b.x - p.x, b.y - p.y),
            )[0] || this.spawn();
        p.nextPath = 0;
        if (p.clones > 0) this.action(p.id, { type: "clone" });
      }
      if (!p.goal) {
        p.goal =
          this.map.hideSpots[
            Math.floor(this.rng() * this.map.hideSpots.length)
          ];
        p.nextPath = 0;
      }
      goal = p.goal;
      if (goal && Math.hypot(p.x - goal.x, p.y - goal.y) < 25) {
        p.input = {};
        simulate(p, p.input, dt, this.map);
        if (p.escapeUntil && this.time > p.escapeUntil) {
          p.escapeUntil = 0;
          p.goal = null;
        }
        return;
      }
    } else {
      for (const q of this.players.values())
        if (
          q.role === "prop" &&
          !q.dead &&
          q.moveAge > 0.08 &&
          Math.hypot(q.x - p.x, q.y - p.y) < 850 &&
          lineClear(p, q, this.map)
        )
          p.known.set(q.id, { x: q.x, y: q.y, until: this.time + 5 });
      for (const [id, k] of p.known)
        if (k.until < this.time || this.players.get(id)?.dead)
          p.known.delete(id);
      const suspect = [...p.known.entries()].sort(
        (a, b) =>
          Math.hypot(a[1].x - p.x, a[1].y - p.y) -
          Math.hypot(b[1].x - p.x, b[1].y - p.y),
      )[0];
      if (suspect) {
        const q = this.players.get(suspect[0]);
        goal = suspect[1];
        if (
          q &&
          !q.dead &&
          lineClear(p, q, this.map) &&
          Math.hypot(q.x - p.x, q.y - p.y) < 900
        ) {
          const dx = q.x - p.x,
            dy = q.y - p.y,
            h = actorDimensions(q).height / 2;
          p.yaw = Math.atan2(-dx, -dy);
          p.pitch = Math.atan2(
            h + (q.z || 0) - eyeHeight(p),
            Math.hypot(dx, dy),
          );
          if (p.shotCd <= 0 && this.time > (p.reactAt || 0)) {
            this.fire(p.id, {
              yaw: p.yaw + (this.rng() - 0.5) * 0.09,
              pitch: p.pitch + (this.rng() - 0.5) * 0.06,
            });
            p.reactAt = this.time + 0.6 + this.rng() * 0.65;
          }
        }
      } else if (
        !goal ||
        Math.hypot(p.x - goal.x, p.y - goal.y) < 65 ||
        this.time > (p.goalUntil || 0)
      ) {
        const cover = this.map.furniture?.length
          ? this.map.furniture
          : this.map.props;
        const o = cover[Math.floor(this.rng() * cover.length)] || this.spawn();
        goal =
          this.nav.nearest({
            x: o.x + (o.w ? o.w / 2 + 80 : 90),
            y: o.y + (o.h ? o.h / 2 + 80 : 90),
          }) || this.spawn();
        p.goal = goal;
        p.goalUntil = this.time + 8;
      }
    }
    if (!goal) return;
    if (this.time > p.nextPath) {
      p.path = this.nav.path(p, goal);
      p.nextPath = this.time + 0.8 + this.rng() * 0.5;
    }
    while (
      p.path.length &&
      Math.hypot(p.path[0].x - p.x, p.path[0].y - p.y) < 22
    )
      p.path.shift();
    const next = p.path[0];
    if (next) {
      const dx = next.x - p.x,
        dy = next.y - p.y,
        d = Math.hypot(dx, dy) || 1;
      p.input = {
        x: dx / d,
        y: dy / d,
        sprint: p.role === "prop" && p.escapeUntil > this.time,
        yaw: p.role === "hunter" && p.known.size ? p.yaw : Math.atan2(-dx, -dy),
        pitch: p.pitch,
      };
    } else p.input = {};
    simulate(p, p.input, dt, this.map);
  }
  tick(dt = 1 / 60) {
    this.time += dt;
    this.remaining -= dt;
    if (this.phase === "results") {
      if (this.remaining <= 0) this.newRound();
      return;
    }
    if (this.phase === "hiding" && this.remaining <= 0) {
      this.phase = "hunting";
      this.remaining = 180;
      for (const p of this.players.values()) p.frozen = false;
      this.emit("hunt");
    }
    for (const p of this.players.values()) {
      p.shotCd = Math.max(0, p.shotCd - dt);
      p.cloneCd = Math.max(0, p.cloneCd - dt);
      p.whistleCd = Math.max(0, p.whistleCd - dt);
      p.changeCd = Math.max(0, p.changeCd - dt);
      if (p.reloadUntil && this.time >= p.reloadUntil) {
        p.reloadUntil = 0;
        p.ammo = WEAPONS[p.weapon].mag;
        p.magazines[p.weapon] = p.ammo;
      }
      const old = { x: p.x, y: p.y };
      if (p.bot) this.bot(p, dt);
      else {
        const m = p.queue.shift();
        if (m) {
          p.input = m;
          p.ack = m.seq;
          p.lastInput = this.time;
        }
        if (this.time - (p.lastInput || 0) > 0.2) p.input = {};
        simulate(p, p.input, dt, this.map);
      }
      p.moveAge =
        Math.hypot(p.x - old.x, p.y - old.y) > 0.1
          ? Math.min(1, p.moveAge + dt)
          : 0;
      if (
        p.role === "prop" &&
        !p.dead &&
        this.phase === "hunting" &&
        this.time - p.lastWhistle >= 25
      )
        this.whistle(p);
    }
    if (this.phase === "hunting") {
      const alive = [...this.players.values()].filter((p) => !p.dead);
      if (!alive.some((p) => p.role === "prop")) this.finish("Hunters win");
      else if (!alive.some((p) => p.role === "hunter"))
        this.finish("Hiders win");
      else if (this.remaining <= 0) this.finish("Hiders win");
    }
  }
  snapshot(viewerId) {
    const viewer = this.players.get(viewerId);
    const living = [...this.players.values()].filter((p) => !p.dead);
    const focus = viewer?.dead
      ? living[(viewer.spectateIndex || 0) % living.length] || viewer
      : viewer;
    const players = [...this.players.values()].map((p) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      role: p.role,
      bot: p.bot,
      x: p.x,
      y: p.y,
      z: p.z,
      vz: p.vz,
      yaw: p.yaw,
      pitch: p.pitch,
      rot: p.rot,
      form: p.form,
      bodyShape: p.bodyShape,
      paintColor: p.appearance?.color,
      scale: p.scale,
      crouched: p.crouched,
      dead: p.dead,
      locked: p.id === viewerId ? p.locked : undefined,
      hp: p.id === viewerId ? p.hp : undefined,
      maxHp: p.id === viewerId ? p.maxHp : undefined,
      stamina: p.id === viewerId ? p.stamina : undefined,
      clones: p.id === viewerId ? p.clones : undefined,
      cloneCd: p.id === viewerId ? p.cloneCd : undefined,
      changeCd: p.id === viewerId ? p.changeCd : undefined,
      whistleCd: p.id === viewerId ? p.whistleCd : undefined,
      nextWhistle:
        p.id === viewerId
          ? Math.max(0, 25 - (this.time - p.lastWhistle))
          : undefined,
      weapon: p.weapon,
      ammo: p.id === viewerId ? p.ammo : undefined,
      reloadUntil: p.id === viewerId ? p.reloadUntil : undefined,
      lastShot: p.lastShot,
      ack: p.id === viewerId ? p.ack : undefined,
      frozen: p.frozen,
    }));
    const events = this.events.filter(
      (e) =>
        e.type !== "whistle" ||
        !viewer ||
        Math.hypot(e.x - viewer.x, e.y - viewer.y) < 1000,
    );
    return {
      type: "state",
      time: this.time,
      round: this.round,
      phase: this.phase,
      remaining: this.remaining,
      result: this.result,
      players,
      decoys: this.decoys,
      focusId: focus?.id,
      events,
      aliveProps: living.filter((p) => p.role === "prop").length,
      aliveHunters: living.filter((p) => p.role === "hunter").length,
    };
  }
}
