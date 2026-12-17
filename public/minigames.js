(function (root) {
  "use strict";
  const W = 720,
    H = 450;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const COLORS = ["#ffd18b", "#9edee1", "#b9a2ff", "#a4dc9b"];
  let roundSerial = 0;
  const seedNumber = (value) => {
    if (typeof value === "number" && Number.isFinite(value)) return value >>> 0;
    let seed = 2166136261;
    for (const char of String(value)) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619);
    return seed >>> 0;
  };
  const MOVEMENT = "P1: WASD to move, Space to dodge. P2: arrow keys to move, right Shift to dodge. Your remapped controls, gamepad and touch controls also work.";
  const GAMES = [
    {
      id: "ember-dodge",
      name: "Ember Dodge",
      duration: 45,
      description:
        "Survive 45 seconds of falling embers. Red rings warn before fire erupts. Dodge through bolts; one survivor keeps the team alive.",
      goal: "Keep at least one adventurer alive for 45 seconds.",
      controls: MOVEMENT,
      instructions: ["Move out of red rings before they fill.", "Dashed lines show where a firebolt will travel. Dodge through it if cornered.", "The arena's vents and weather change each round. Watch for the event announcement."],
      variants: [
        { id: "cinder-wells", name: "Cinder Wells", description: "Embers rise from scattered vents as well as beneath the party." },
        { id: "crosswind", name: "Crosswind", description: "Firebolts sweep in from the sides. Keep a clear path across the chamber." },
        { id: "starfall", name: "Starfall", description: "Small clusters of falling embers follow the party, leaving wide gaps to escape." },
      ],
    },
    {
      id: "crystal-relay",
      name: "Crystal Relay",
      duration: 60,
      description:
        "Gather up to three crystals, then return to the campfire. Avoid the cave bats. Bank 18, 28 or 38 crystals with one, two or three adventurers in 60 seconds.",
      goal: "Bank 18 crystals solo, 28 with two adventurers, or 38 with three, within 60 seconds.",
      controls: MOVEMENT + " Crystals are collected and banked automatically by walking close.",
      instructions: ["Collect up to three crystals, then return to the glowing camp circle.", "Dodge past bats. A hit spills your crystals; a fallen runner returns to camp.", "Find the camp's new location each round. Crystal blooms and calm winds can help."],
      variants: [
        { id: "scattered-cache", name: "Scattered Cache", description: "A central camp serves crystals scattered throughout the cave." },
        { id: "eastward-trail", name: "Eastward Trail", description: "Camp is in the west. Crystal pockets stretch across the eastern cave." },
        { id: "westward-trail", name: "Westward Trail", description: "Camp is in the east. Run the crystal pockets toward the western wall." },
      ],
    },
    {
      id: "rune-echo",
      name: "Rune Echo",
      duration: 60,
      description:
        "Watch the glowing runes, then walk onto their stones and confirm in the same order. Complete three sequences in 60 seconds; anyone in the party can help.",
      goal: "Repeat three rune sequences correctly before the 60-second timer ends.",
      controls: MOVEMENT + " Stand on a rune and press attack or interact to confirm it. Only one confirmation counts at a time.",
      instructions: ["Watch the order of the glowing symbols, then wait for YOUR TURN.", "Walk onto each matching stone and tap attack or interact in the same order.", "Runes change position between sequences. A mistake replays the same sequence."],
      variants: [
        { id: "shifting-row", name: "Shifting Row", description: "Four shuffled stones form a row. Their positions change after each success." },
        { id: "crescent", name: "Crescent", description: "The outer stones bend toward the party. Follow symbols, not their positions." },
        { id: "staggered", name: "Staggered", description: "The stones alternate near and far. Share the route with your party." },
      ],
    },
  ];

  class DungeonMinigames {
    constructor(view, onFinish) {
      this.view = view;
      this.onFinish = typeof onFinish === "function" ? onFinish : () => {};
      this.games = GAMES.map((g) => ({ ...g }));
      this.status = "idle";
      this.result = null;
      this.players = [];
      this.time = 0;
      this.score = 0;
      this.bounds = { left: 52, right: 668, top: 116, bottom: 368 };
    }

    start(id = "ember-dodge", coop = true, seed) {
      const aliases = {
        dodge: "ember-dodge",
        relay: "crystal-relay",
        runes: "rune-echo",
        rhythm: "rune-echo",
      };
      this.game =
        this.games.find((g) => g.id === (aliases[id] || id)) || this.games[0];
      this.id = this.game.id;
      const options = coop && typeof coop === "object" && !Array.isArray(coop) ? coop : {};
      const chosenSeed = seed ?? options.seed;
      this.roundSeed = chosenSeed === undefined
        ? (Math.floor(Math.random() * 4294967296) ^ Math.imul(++roundSerial, 0x9e3779b9)) >>> 0
        : seedNumber(chosenSeed);
      this.seed = this.roundSeed;
      this.variantIndex = Math.floor(this.random() * this.game.variants.length);
      this.variant = { ...this.game.variants[this.variantIndex] };
      this.layout = {
        floorOffset: Math.floor(this.random() * 8),
        vents: Array.from({ length: 6 }, (_, i) => ({
          x: 128 + (i % 3) * 230 + (this.random() - 0.5) * 48,
          y: 164 + Math.floor(i / 3) * 128 + (this.random() - 0.5) * 24,
        })),
      };
      const supplied = Array.isArray(coop) ? coop : Array.isArray(options.party) ? options.party : Array.isArray(options.players) ? options.players : null;
      const requested = supplied ? supplied.length : typeof coop === "number" ? coop : options.count ?? options.playerCount ?? (options.humanCount !== undefined || options.aiCount !== undefined ? Number(options.humanCount || 1) + Number(options.aiCount || 0) : coop ? 2 : 1);
      const count = clamp(Math.floor(Number(requested) || 1), 1, 3);
      const humans = clamp(Math.floor(Number(options.humanCount ?? Math.min(count, 2)) || 1), 1, 2);
      let humanIndex = 0;
      this.party = Array.from({ length: count }, (_, i) => {
        const entry = supplied && supplied[i] || {};
        const controller = i === 0 || ((entry.controller || entry) !== "ai" && (supplied ? humanIndex < 2 : i < humans)) ? "human" : "ai";
        return { classId: entry.classId || ["knight", "rogue", "arcanist"][i], controller, humanIndex: controller === "human" ? humanIndex++ : null };
      });
      this.humanCount = humanIndex;
      this.coop = count > 1;
      this.aiPartner = this.party.some((p) => p.controller === "ai");
      this.duration = this.game.duration;
      this.time = 0;
      this.score = 0;
      this.status = "active";
      this.result = null;
      this.finished = false;
      this.held = this.party.map(() => ({}));
      this.players = this.party.map((member, i) => ({
        id: i,
        playerIndex: i,
        ...member,
        x: 360 + (i - (count - 1) / 2) * 48,
        y: 340,
        hp: 3,
        invulnerable: 1.5,
        dash: 0,
        dodgeCooldown: 0,
        dx: 0,
        dy: -1,
        facing: i === 1 ? -1 : 1,
        carry: 0,
        respawn: 0,
        moving: false,
        sprite: { knight: "knight_m", rogue: "elf_f", arcanist: "wizzard_m" }[member.classId] || ["knight_m", "elf_f", "wizzard_m"][i],
        color: COLORS[i],
      }));
      this.hazards = [];
      this.bolts = [];
      this.effects = [];
      this.texts = [];
      this.bonus = 0;
      this.flash = 0;
      this.nextHazard = 1.8 + this.random() * 0.5;
      this.nextBolt = 3 + this.random() * 0.8;
      this.banked = 0;
      this.goal = 18 + (count - 1) * 10;
      this.spills = 0;
      this.camp = { x: this.id === "crystal-relay" ? [360, 168, 552][this.variantIndex] + (this.random() - 0.5) * 24 : 360, y: 342, radius: 31 };
      if (this.id === "crystal-relay")
        for (const p of this.players) p.x += this.camp.x - 360;
      this.crystals = [];
      this.bats = [];
      this.completed = 0;
      this.mistakes = 0;
      this.round = 1;
      this.sequence = [];
      this.sequenceIndex = 0;
      this.phase = "watch";
      this.phaseTime = 0;
      this.runeFlash = -1;
      this.runeFlashUntil = 0;
      this.runes = [
        { x: 135, y: 218, color: "#f08d7b", name: "FLAME", symbol: "I" },
        { x: 285, y: 218, color: "#8acfe0", name: "TIDE", symbol: "II" },
        { x: 435, y: 218, color: "#b4a1ef", name: "DUSK", symbol: "III" },
        { x: 585, y: 218, color: "#a4d28d", name: "GROVE", symbol: "IV" },
      ];
      this.activeEvent = null;
      this.roundEvents = [];
      const eventPool = this.id === "ember-dodge"
        ? [
          { id: "cooling-draft", name: "COOLING DRAFT", description: "The wind slows incoming firebolts.", duration: 5 },
          { id: "vent-song", name: "THE VENTS AWAKEN", description: "Embers gather at the marked vents.", duration: 5 },
        ]
        : this.id === "crystal-relay"
          ? [
            { id: "crystal-bloom", name: "CRYSTAL BLOOM", description: "The cave restores its crystal caches.", duration: 5 },
            { id: "quiet-wings", name: "QUIET WINGS", description: "The bats slow down for a few seconds.", duration: 6 },
          ]
          : [
            { id: "kind-echo", name: "A KIND ECHO", description: "The next rune glows briefly during your turn.", duration: 3 },
            { id: "bright-memory", name: "BRIGHT MEMORY", description: "The chamber rewards each completed echo.", duration: 5 },
          ];
      for (const at of this.id === "ember-dodge" ? [11, 27] : [16, 37])
        this.roundEvents.push({ ...eventPool[Math.floor(this.random() * eventPool.length)], at: at + this.random() * 3, started: false });
      this.notice =
        this.id === "ember-dodge"
          ? "Stay clear of red rings. Dodge through the bolts."
          : "Carry crystals back to the campfire.";
      this.noticeUntil = 4;
      if (this.id === "crystal-relay") {
        for (let i = 0; i < (count === 3 ? 20 : 16); i++)
          this.crystals.push({
            ...this.crystalPoint(),
            readyAt: 0,
            phase: this.random() * 6,
          });
        for (let i = 0; i < 4 + (count - 1) * 2; i++) this.addBat(i);
      }
      if (this.id === "rune-echo") this.newSequence();
      return this;
    }

    random() {
      this.seed |= 0;
      this.seed = (this.seed + 0x6d2b79f5) | 0;
      let t = Math.imul(this.seed ^ (this.seed >>> 15), 1 | this.seed);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    crystalPoint() {
      const side = this.variantIndex === 1 ? 1 : this.variantIndex === 2 ? -1 : 0;
      return { x: side > 0 ? 236 + this.random() * 400 : side < 0 ? 84 + this.random() * 400 : 84 + this.random() * 552, y: 129 + this.random() * 155 };
    }

    addBat(i) {
      this.bats.push({
        x: 100,
        y: 150,
        phase: i * 2.4 + this.random(),
        speed: 0.65 + this.random() * 0.25,
        centerX: 342 + this.random() * 36,
        centerY: 199 + this.random() * 22,
        radiusX: 208 + this.random() * 56,
        radiusY: 48 + this.random() * 24,
        radius: 12,
      });
    }

    newSequence() {
      this.arrangeRunes();
      this.sequence = [];
      const count = Math.min(6, 2 + this.round);
      for (let i = 0; i < count; i++) {
        let n = Math.floor(this.random() * 4);
        if (n === this.sequence[i - 1])
          n = (n + 1 + Math.floor(this.random() * 3)) % 4;
        this.sequence.push(n);
      }
      this.sequenceIndex = 0;
      this.phase = "watch";
      this.phaseTime = 0;
      this.notice = "WATCH THE RUNES";
    }

    arrangeRunes() {
      const slots = [0, 1, 2, 3];
      for (let i = slots.length - 1; i > 0; i--) {
        const j = Math.floor(this.random() * (i + 1));
        [slots[i], slots[j]] = [slots[j], slots[i]];
      }
      for (let i = 0; i < this.runes.length; i++) {
        const slot = slots[i];
        this.runes[i].x = 135 + slot * 150 + (this.random() - 0.5) * 16;
        this.runes[i].y = (this.variantIndex === 1 ? [250, 214, 214, 250][slot] : this.variantIndex === 2 ? [214, 252, 214, 252][slot] : 228) + (this.random() - 0.5) * 8;
      }
    }

    stepEvents() {
      if (this.activeEvent && this.time >= this.activeEvent.until) this.activeEvent = null;
      for (const event of this.roundEvents) {
        if (event.started || this.time < event.at) continue;
        if (event.id === "kind-echo" && this.phase !== "input") continue;
        event.started = true;
        this.activeEvent = { ...event, until: this.time + event.duration };
        if (event.id === "crystal-bloom") {
          for (const crystal of this.crystals) {
            if (crystal.readyAt > this.time) Object.assign(crystal, this.crystalPoint());
            crystal.readyAt = Math.min(crystal.readyAt, this.time);
            crystal.respawnPending = false;
          }
        } else if (event.id === "kind-echo") {
          this.runeFlash = this.sequence[this.sequenceIndex];
          this.runeFlashUntil = this.time + 1.2;
        } else if (event.id === "bright-memory") this.score += 20 * this.completed;
      }
    }

    finish(won, title, text) {
      if (this.finished || this.status !== "active") return;
      this.finished = true;
      this.status = won ? "won" : "lost";
      this.score = Math.max(0, Math.round(this.score));
      this.result = {
        id: this.id,
        title,
        score: this.score,
        text,
        won,
        time: this.time,
        banked: this.banked,
        rounds: this.completed,
        seed: this.roundSeed,
        variant: this.variant.id,
      };
      this.onFinish(this.result);
    }

    burst(x, y, color, count = 10) {
      for (let i = 0; i < count && this.effects.length < 120; i++) {
        const a = this.random() * Math.PI * 2,
          s = 15 + this.random() * 55;
        this.effects.push({
          x,
          y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s - 15,
          life: 0.35 + this.random() * 0.3,
          maxLife: 0.65,
          color,
        });
      }
    }

    pop(text, x, y, color = "#ffe4a8") {
      if (this.texts.length >= 12) this.texts.shift();
      this.texts.push({ text, x, y, color, life: 0.9 });
    }

    hurt(p, relay = false) {
      if (p.hp <= 0 || p.invulnerable > 0 || p.dash > 0) return false;
      p.hp--;
      p.invulnerable = 1.25;
      this.flash = 0.2;
      this.burst(p.x, p.y - 10, "#f28c83", 12);
      if (relay && p.carry) {
        this.spills++;
        this.pop("CRYSTALS DROPPED", p.x, p.y - 33, "#f4a19b");
        for (let j = 0; j < p.carry; j++) {
          const q = this.crystals.find(
            (v) => v.readyAt > this.time && v.respawnPending,
          );
          if (q) {
            const a = (j / 3) * Math.PI * 2;
            q.x = clamp(p.x + Math.cos(a) * 24, 78, 642);
            q.y = clamp(p.y + Math.sin(a) * 24, 123, 300);
            q.readyAt = this.time + 0.7;
            q.respawnPending = false;
          }
        }
        p.carry = 0;
      }
      if (!p.hp) {
        this.pop(
          relay ? "RETURNING TO CAMP" : "FALLEN",
          p.x,
          p.y - 26,
          p.color,
        );
        if (relay) p.respawn = 2;
      }
      return true;
    }

    step(dt, inputs = []) {
      if (this.status !== "active") return;
      const elapsed = clamp(Number(dt) || 0, 0, 0.25);
      if (!elapsed) return;
      const controls = this.players.map((p, i) => {
        const v = inputs[i] || {},
          old = this.held[i] || {};
        const x = clamp(Number(v.x) || 0, -1, 1),
          y = clamp(Number(v.y) || 0, -1, 1);
        const confirm = !!(v.attack || v.interact);
        const q = {
          x,
          y,
          dodge: !!v.dodge && !old.dodge,
          confirm: confirm && !old.confirm,
        };
        this.held[i] = { dodge: !!v.dodge, confirm };
        return q;
      });
      let left = elapsed;
      let first = true;
      while (left > 1e-8 && this.status === "active") {
        const tick = Math.min(left, 1 / 60, this.duration - this.time);
        if (tick <= 0) break;
        this.tick(tick, controls, first);
        left -= tick;
        first = false;
      }
    }

    tick(dt, controls, first) {
      const advanced = this.time + dt;
      this.time = advanced >= this.duration - 1e-8 ? this.duration : advanced;
      this.stepEvents();
      this.flash = Math.max(0, this.flash - dt);
      for (let i = 0; i < this.players.length; i++) {
        const p = this.players[i],
          q = controls[i];
        p.invulnerable = Math.max(0, p.invulnerable - dt);
        p.dodgeCooldown = Math.max(0, p.dodgeCooldown - dt);
        p.dash = Math.max(0, p.dash - dt);
        if (p.hp <= 0) {
          if (this.id === "crystal-relay") {
            p.respawn -= dt;
            if (p.respawn <= 0) {
              p.hp = 3;
              p.x = this.camp.x + (i - (this.players.length - 1) / 2) * 22;
              p.y = this.camp.y + 8;
              p.invulnerable = 2;
              this.burst(p.x, p.y, p.color, 14);
            }
          }
          p.moving = false;
          continue;
        }
        const n = Math.max(1, Math.hypot(q.x, q.y));
        const mx = q.x / n,
          my = q.y / n;
        p.moving = Math.hypot(mx, my) > 0.1;
        if (p.moving && p.dash <= 0) {
          p.dx = mx;
          p.dy = my;
        }
        if (mx) p.facing = mx < 0 ? -1 : 1;
        if (first && q.dodge && p.dodgeCooldown <= 0) {
          p.dash = 0.2;
          p.dodgeCooldown = 1.1;
          this.burst(p.x, p.y - 5, p.color, 5);
        }
        const speed = p.dash > 0 ? 285 : this.id === "rune-echo" ? 150 : 121;
        p.x = clamp(
          p.x + (p.dash > 0 ? p.dx : mx) * speed * dt,
          this.bounds.left,
          this.bounds.right,
        );
        p.y = clamp(
          p.y + (p.dash > 0 ? p.dy : my) * speed * dt,
          this.bounds.top,
          this.bounds.bottom,
        );
      }
      if (this.id === "ember-dodge") this.stepEmbers(dt);
      else if (this.id === "crystal-relay") this.stepRelay(dt);
      else this.stepRunes(dt, controls, first);
      for (const e of this.effects) {
        e.life -= dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.vy += 55 * dt;
      }
      this.effects = this.effects.filter((e) => e.life > 0);
      for (const e of this.texts) {
        e.life -= dt;
        e.y -= 17 * dt;
      }
      this.texts = this.texts.filter((e) => e.life > 0);
    }

    stepEmbers(dt) {
      const alive = this.players.filter((p) => p.hp > 0);
      if (!alive.length) {
        this.finish(
          false,
          "The embers prevailed",
          "The whole party fell. Watch the warning rings and save a dodge for incoming bolts.",
        );
        return;
      }
      if (this.time >= this.nextHazard) {
        this.nextHazard = this.time + Math.max(0.7, 1.5 - this.time * 0.018) * (0.9 + this.random() * 0.25);
        const count = 1 + Math.floor(this.time / 17);
        const leader = alive[Math.floor(this.random() * alive.length)];
        for (let i = 0; i < count && this.hazards.length < 20; i++) {
          const target = alive[Math.floor(this.random() * alive.length)];
          const fromVent = this.activeEvent?.id === "vent-song" || (this.variantIndex === 0 && this.random() < 0.45);
          const vent = this.layout.vents[Math.floor(this.random() * this.layout.vents.length)];
          const cluster = this.variantIndex === 2;
          const x = fromVent ? vent.x : cluster ? leader.x + (i - (count - 1) / 2) * 68 : target.x + (this.random() - 0.5) * 115;
          const y = fromVent ? vent.y : (cluster ? leader.y : target.y) + (this.random() - 0.5) * 90;
          this.hazards.push({
            x: clamp(x, 80, 640),
            y: clamp(y, 137, 340),
            age: 0,
            delay: 0.92,
            duration: 0.48,
            radius: (cluster ? 24 : 25) + this.random() * (cluster ? 8 : 15),
          });
        }
      }
      if (this.time >= this.nextBolt) {
        this.nextBolt = this.time + Math.max(1.6, 3 - this.time * 0.025) * (0.9 + this.random() * 0.22);
        const target = alive[Math.floor(this.random() * alive.length)];
        const edge = Math.floor(this.random() * (this.variantIndex === 1 ? 2 : 4));
        const x = edge < 2 ? (edge ? 684 : 36) : 70 + this.random() * 580;
        const y =
          edge >= 2 ? (edge === 2 ? 98 : 390) : 132 + this.random() * 210;
        const n = Math.hypot(target.x - x, target.y - y) || 1;
        const speed = 115 + this.time * 1.25;
        if (this.bolts.length < 32)
          this.bolts.push({
            x,
            y,
            originX: x,
            originY: y,
            tx: target.x,
            ty: target.y,
            vx: ((target.x - x) / n) * speed,
            vy: ((target.y - y) / n) * speed,
            age: 0,
            delay: 0.8,
            life: 8,
          });
      }
      for (const h of this.hazards) {
        h.age += dt;
        if (h.age >= h.delay && !h.lit) {
          h.lit = true;
          this.burst(h.x, h.y, "#ffc473", 8);
        }
        if (h.age >= h.delay && h.age < h.delay + h.duration)
          for (const p of alive)
            if (distance(p, h) < h.radius + 7) this.hurt(p);
        if (h.age >= h.delay + h.duration && !h.scored) {
          h.scored = true;
          this.bonus += 5;
        }
      }
      this.hazards = this.hazards.filter(
        (h) => h.age < h.delay + h.duration + 0.22,
      );
      for (const b of this.bolts) {
        b.age += dt;
        if (b.age < b.delay) continue;
        const wind = this.activeEvent?.id === "cooling-draft" ? 0.65 : 1;
        b.x += b.vx * dt * wind;
        b.y += b.vy * dt * wind;
        for (const p of alive)
          if (distance(p, b) < 14 && this.hurt(p)) b.life = 0;
      }
      this.bolts = this.bolts.filter(
        (b) =>
          b.life > 0 &&
          b.age < b.life &&
          b.x > 10 &&
          b.x < 710 &&
          b.y > 75 &&
          b.y < 405,
      );
      this.score = Math.floor(this.time * 10) + this.bonus;
      if (this.players.every((p) => p.hp <= 0))
        this.finish(
          false,
          "The embers prevailed",
          "The whole party fell. Watch the warning rings and save a dodge for incoming bolts.",
        );
      else if (this.time >= this.duration) {
        this.score += this.players
          .filter((p) => p.hp > 0)
          .reduce((sum, p) => sum + 100 + p.hp * 25, 0);
        this.finish(
          true,
          "Firewalkers",
          "45 seconds survived. The ember chamber yields to the party.",
        );
      }
    }

    stepRelay(dt) {
      const desired = Math.min(
        7 + (this.players.length - 1) * 2,
        4 + (this.players.length - 1) * 2 + Math.floor(this.time / 18),
      );
      if (this.bats.length < desired) this.addBat(this.bats.length);
      for (const b of this.bats) {
        if (b.travel === undefined) b.travel = 0;
        b.travel += dt * (this.activeEvent?.id === "quiet-wings" ? 0.45 : 1);
        b.x = (b.centerX ?? 360) + Math.sin(b.travel * b.speed + b.phase) * (b.radiusX ?? 264);
        b.y = (b.centerY ?? 207) + Math.sin(b.travel * 1.25 + b.phase * 1.7) * (b.radiusY ?? 72);
      }
      for (const q of this.crystals)
        if (q.readyAt <= this.time && q.respawnPending) {
          Object.assign(q, this.crystalPoint());
          q.respawnPending = false;
        }
      for (const p of this.players) {
        if (p.hp <= 0) continue;
        for (const b of this.bats) if (distance(p, b) < 19) this.hurt(p, true);
        if (p.hp <= 0) continue;
        for (const q of this.crystals) {
          if (p.carry >= 3) break;
          if (q.readyAt <= this.time && distance(p, q) < 18) {
            p.carry++;
            q.readyAt = this.time + 5 + this.random() * 2;
            q.respawnPending = true;
            this.burst(q.x, q.y, "#a8edee", 6);
          }
        }
        if (p.carry && distance(p, this.camp) < this.camp.radius) {
          const count = p.carry;
          this.banked += count;
          p.carry = 0;
          this.burst(this.camp.x, this.camp.y - 10, "#ffe3a5", 15);
          this.pop("+" + count + " BANKED", p.x, p.y - 36);
        }
      }
      this.score = Math.max(0, this.banked * 100 - this.spills * 20);
      if (this.banked >= this.goal) {
        this.score += Math.round((this.duration - this.time) * 15);
        this.finish(
          true,
          "The vault is replenished",
          this.banked +
            " crystals delivered safely. A bright fire and a full treasury await.",
        );
      } else if (this.time >= this.duration)
        this.finish(
          false,
          "The cave falls quiet",
          this.banked +
            " / " +
            this.goal +
            " crystals banked. Return to the campfire often; dropped crystals can be recovered.",
        );
    }

    stepRunes(dt, controls, first) {
      this.phaseTime += dt;
      if (
        this.phase === "watch" &&
        this.phaseTime >= this.sequence.length * 0.72 + 0.5
      ) {
        this.phase = "input";
        this.phaseTime = 0;
        this.notice = "YOUR TURN · STAND ON A RUNE, THEN ATTACK / INTERACT";
      } else if (this.phase === "success" && this.phaseTime > 1) {
        this.round++;
        this.newSequence();
      } else if (this.phase === "retry" && this.phaseTime > 0.9) {
        this.phase = "watch";
        this.phaseTime = 0;
        this.sequenceIndex = 0;
        this.notice = "WATCH AGAIN";
      }
      if (first && this.phase === "input") {
        for (let i = 0; i < this.players.length; i++) {
          if (!controls[i].confirm) continue;
          const p = this.players[i];
          const rune = this.runes.findIndex((r) => distance(p, r) < 40);
          if (rune < 0) {
            this.pop("STAND ON A RUNE", p.x, p.y - 35, p.color);
            continue;
          }
          this.runeFlash = rune;
          this.runeFlashUntil = this.time + 0.3;
          if (rune === this.sequence[this.sequenceIndex]) {
            this.score += 10;
            this.sequenceIndex++;
            this.burst(
              this.runes[rune].x,
              this.runes[rune].y,
              this.runes[rune].color,
              12,
            );
            if (this.sequenceIndex === this.sequence.length) {
              this.completed++;
              const bonus = 60 + this.round * 20;
              this.score += bonus;
              this.phase = "success";
              this.phaseTime = 0;
              this.notice = "SEQUENCE COMPLETE · +" + bonus;
              this.pop("ECHO " + this.completed + " COMPLETE", 360, 170);
            }
          } else {
            this.mistakes++;
            this.score = Math.max(0, this.score - 15);
            this.phase = "retry";
            this.phaseTime = 0;
            this.notice = "MISCAST · LISTEN TO THE ECHO AGAIN";
            this.flash = 0.2;
          }
          break; // The party shares a sequence; one confirmation per simulation frame.
        }
      }
      if (this.time >= this.duration)
        this.finish(
          this.completed >= 3,
          this.completed >= 3 ? "Keepers of the echo" : "A fading echo",
          this.completed +
            " sequences completed, " +
            this.mistakes +
            " miscasts. " +
            (this.completed >= 3
              ? "The runes remember your names."
              : "Complete three sequences to master the chamber."),
        );
    }

    text(str, x, y, color = "#e9e0cf", size = 12, align = "left") {
      const c = this.view.c;
      c.fillStyle = color;
      c.font = (size >= 16 ? "bold " : "") + size + "px monospace";
      c.textAlign = align;
      c.textBaseline = "middle";
      c.fillText(str, x, y);
    }

    circle(x, y, r, color, alpha = 1, stroke = false) {
      const c = this.view.c;
      c.save();
      c.globalAlpha = alpha;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      if (stroke) {
        c.strokeStyle = color;
        c.lineWidth = 2;
        c.stroke();
      } else {
        c.fillStyle = color;
        c.fill();
      }
      c.restore();
    }

    drawArena() {
      const c = this.view.c,
        v = this.view;
      c.fillStyle = "#171b25";
      c.fillRect(24, 84, 672, 306);
      for (let y = 100; y < 386; y += 32)
        for (let x = 40; x < 690; x += 32)
          v.sprite(
            "floor_" + (1 + ((((x / 8 + y / 4) | 0) + this.layout.floorOffset) % 8 === 0 ? 1 : 0)),
            x,
            y,
            { bottom: false, scale: 2 },
          );
      c.fillStyle =
        this.id === "crystal-relay"
          ? "#23463b42"
          : this.id === "rune-echo"
            ? "#38264842"
            : "#44262835";
      c.fillRect(24, 84, 672, 306);
      for (let x = 40; x <= 680; x += 32) {
        v.sprite("wall_mid", x, 88, { bottom: false, scale: 2 });
        v.sprite("wall_top_mid", x, 390, { bottom: false, scale: 2 });
      }
      c.fillStyle = "#090e16";
      c.fillRect(22, 84, 14, 310);
      c.fillRect(684, 84, 14, 310);
      c.strokeStyle = "#625c58";
      c.lineWidth = 2;
      c.strokeRect(24, 82, 672, 312);
      for (const x of [55, 665]) {
        v.sprite("column", x, 142, { scale: 1.4 });
        v.sprite("column", x, 373, { scale: 1.4 });
      }
      v.sprite(
        "wall_banner_" +
          (this.id === "rune-echo"
            ? "blue"
            : this.id === "crystal-relay"
              ? "green"
              : "red"),
        360,
        99,
        { scale: 1.5 },
      );
      for (const x of [110, 610]) {
        v.sprite("skull", x, 370, { alpha: 0.45, scale: 1.2 });
        v.sprite("crate", x, 118, { alpha: 0.7, scale: 1.3 });
      }
      if (this.id === "ember-dodge") {
        for (const vent of this.layout.vents) {
          c.fillStyle = this.activeEvent?.id === "vent-song" ? "#884d3c" : "#443c3b";
          c.fillRect(vent.x - 14, vent.y - 9, 28, 18);
          c.fillStyle = "#191b23";
          for (let i = -1; i <= 1; i++) c.fillRect(vent.x + i * 7 - 2, vent.y - 6, 3, 12);
        }
      }
    }

    drawEmbers() {
      const c = this.view.c;
      for (const h of this.hazards) {
        if (h.age < h.delay) {
          const f = h.age / h.delay;
          this.circle(
            h.x,
            h.y,
            h.radius,
            "#e66e55",
            0.13 + Math.sin(this.time * 15) * 0.045,
          );
          this.circle(h.x, h.y, h.radius, "#ff986d", 0.9, true);
          this.circle(h.x, h.y, h.radius * f, "#ffbd7d", 0.65, true);
          c.fillStyle = "#ffc68a";
          c.fillRect(h.x - 1, h.y - 5, 2, 10);
          c.fillRect(h.x - 5, h.y - 1, 10, 2);
        } else {
          const fade = clamp(
            (h.delay + h.duration + 0.22 - h.age) / 0.25,
            0,
            1,
          );
          this.circle(h.x, h.y, h.radius, "#f6784f", 0.5 * fade);
          for (let j = -2; j <= 2; j++) {
            const height = 12 + Math.sin(this.time * 18 + j) * 6;
            c.fillStyle = "#f58b4b";
            c.fillRect(h.x + j * 9 - 3, h.y - height, 6, height + 6);
            c.fillStyle = "#ffe1a3";
            c.fillRect(h.x + j * 9 - 1, h.y - height + 4, 2, height - 1);
          }
        }
      }
      for (const b of this.bolts) {
        if (b.age < b.delay) {
          c.save();
          c.setLineDash([5, 7]);
          c.strokeStyle = "#f1b18188";
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(b.x, b.y);
          c.lineTo(b.tx, b.ty);
          c.stroke();
          c.restore();
          this.circle(
            b.x,
            b.y,
            8 + Math.sin(this.time * 16) * 2,
            "#ffb47a",
            0.8,
            true,
          );
        } else {
          c.strokeStyle = "#f1805388";
          c.lineWidth = 6;
          c.beginPath();
          c.moveTo(b.x - b.vx * 0.11, b.y - b.vy * 0.11);
          c.lineTo(b.x, b.y);
          c.stroke();
          c.fillStyle = "#f98f56";
          c.fillRect(b.x - 5, b.y - 5, 10, 10);
          c.fillStyle = "#ffe8af";
          c.fillRect(b.x - 2, b.y - 3, 4, 6);
        }
      }
      this.text(
        "WAVE " + (1 + Math.floor(this.time / 15)),
        56,
        106,
        "#e5b487",
        10,
      );
      if (this.time < this.noticeUntil)
        this.text(this.notice, 360, 305, "#ecd9bc", 11, "center");
    }

    drawCrystal(x, y, phase, scale = 1) {
      const c = this.view.c;
      this.view.sprite(
        this.view.anim("coin", "idle", this.time + phase),
        x,
        y + 4,
        { scale: 0.6, alpha: 0.35 },
      );
      c.save();
      c.translate(
        Math.round(x),
        Math.round(y + Math.sin(this.time * 3 + phase) * 3),
      );
      c.scale(scale, scale);
      c.fillStyle = "#3f788a";
      c.fillRect(-6, -6, 12, 12);
      c.fillStyle = "#87d7e7";
      c.fillRect(-4, -10, 8, 20);
      c.fillRect(-7, -5, 14, 10);
      c.fillStyle = "#d6ffff";
      c.fillRect(-2, -7, 3, 8);
      c.fillRect(-4, -3, 3, 3);
      c.restore();
    }

    drawCamp() {
      const c = this.view.c,
        f = this.camp;
      this.circle(f.x, f.y, f.radius, "#efbd72", 0.12);
      this.circle(f.x, f.y, f.radius, "#efbd72", 0.6, true);
      c.fillStyle = "#5f4738";
      c.fillRect(f.x - 15, f.y + 2, 30, 5);
      c.fillRect(f.x - 9, f.y - 2, 18, 12);
      const h = 22 + Math.sin(this.time * 11) * 3;
      c.fillStyle = "#d36e42";
      c.fillRect(f.x - 9, f.y - h + 8, 18, h - 4);
      c.fillStyle = "#efa85b";
      c.fillRect(f.x - 5, f.y - h, 10, h);
      c.fillStyle = "#ffe4a0";
      c.fillRect(f.x - 2, f.y - h + 10, 4, h - 8);
      this.text("CAMP · BANK HERE", f.x, f.y + 27, "#f0d5a1", 9, "center");
    }

    drawRelay() {
      const c = this.view.c;
      this.drawCamp();
      for (const q of this.crystals)
        if (q.readyAt <= this.time) this.drawCrystal(q.x, q.y, q.phase, 0.8);
      for (const b of this.bats) {
        this.circle(b.x, b.y + 8, 9, "#070d16", 0.35);
        const flap = Math.sin(this.time * 14 + b.phase) * 5;
        c.fillStyle = "#75617d";
        c.fillRect(b.x - 16, b.y - 10 - flap, 10, 5);
        c.fillRect(b.x + 6, b.y - 10 - flap, 10, 5);
        this.view.sprite(
          this.view.anim("imp", "run", this.time + b.phase),
          b.x,
          b.y + 4,
          { scale: 1.2, flip: Math.cos(this.time * b.speed + b.phase) < 0 },
        );
      }
      this.text(
        "BANKED " + this.banked + " / " + this.goal,
        360,
        111,
        "#bde3c7",
        13,
        "center",
      );
    }

    drawRunes() {
      const c = this.view.c;
      let shown = -1;
      if (this.phase === "watch") {
        const n = Math.floor(this.phaseTime / 0.72);
        if (n < this.sequence.length && this.phaseTime % 0.72 < 0.5)
          shown = this.sequence[n];
      }
      if (this.time < this.runeFlashUntil) shown = this.runeFlash;
      for (let i = 0; i < this.runes.length; i++) {
        const r = this.runes[i],
          lit = shown === i;
        const selected = this.players.some((p) => distance(p, r) < 40);
        if (lit) this.circle(r.x, r.y - 3, 48, r.color, 0.18);
        c.fillStyle = lit ? r.color : selected ? "#535060" : "#303442";
        c.fillRect(r.x - 37, r.y - 31, 74, 58);
        c.fillStyle = "#171d2b";
        c.fillRect(r.x - 32, r.y - 26, 64, 48);
        c.strokeStyle = r.color;
        c.lineWidth = lit ? 4 : 1;
        c.strokeRect(r.x - 31, r.y - 25, 62, 46);
        this.view.sprite(
          "button_" + (i % 2 ? "blue" : "red") + (lit ? "_down" : "_up"),
          r.x,
          r.y - 5,
          { scale: 1.4, alpha: lit ? 1 : 0.55 },
        );
        this.text(
          r.symbol,
          r.x,
          r.y - 8,
          lit ? "#ffffff" : r.color,
          20,
          "center",
        );
        this.text(r.name, r.x, r.y + 40, r.color, 10, "center");
      }
      this.text(
        "ECHOES " + this.completed + " / 3  ·  SEQUENCE " + this.round,
        360,
        113,
        "#d4c5ed",
        12,
        "center",
      );
      this.text(
        this.notice,
        360,
        143,
        this.phase === "retry" ? "#ef9e95" : "#e4d4ef",
        this.phase === "input" ? 10 : 12,
        "center",
      );
      const total = this.sequence.length,
        gap = 18,
        start = 360 - ((total - 1) * gap) / 2;
      for (let i = 0; i < total; i++) {
        const color =
          this.phase === "watch"
            ? Math.floor(this.phaseTime / 0.72) === i
              ? "#eee2bf"
              : "#5a5668"
            : i < this.sequenceIndex
              ? "#a4dca5"
              : "#5a5668";
        c.fillStyle = color;
        c.fillRect(start + i * gap - 4, 171, 8, 5);
      }
      this.text(
        "MOVE ONTO A STONE · ATTACK OR INTERACT TO CONFIRM",
        360,
        319,
        "#a4a1b5",
        10,
        "center",
      );
      this.text(
        "Any adventurer may play the next rune.",
        360,
        334,
        "#777f91",
        10,
        "center",
      );
    }

    drawPlayers() {
      const c = this.view.c;
      for (const p of [...this.players].sort((a, b) => a.y - b.y)) {
        if (p.hp <= 0) {
          this.view.sprite("skull", p.x, p.y, { scale: 1.4, alpha: 0.65 });
          this.text(
            p.respawn > 0 ? "BACK IN " + Math.ceil(p.respawn) : "FALLEN",
            p.x,
            p.y - 20,
            p.color,
            9,
            "center",
          );
          continue;
        }
        this.circle(p.x, p.y + 4, 10, "#050b13", 0.55);
        if (p.dash > 0)
          this.view.sprite(
            this.view.anim(p.sprite, "run", this.time),
            p.x - p.dx * 14,
            p.y - p.dy * 14,
            { alpha: 0.25, scale: 1.6, flip: p.facing < 0 },
          );
        const alpha =
          p.invulnerable > 0 && Math.floor(this.time * 13) % 2 ? 0.45 : 1;
        this.view.sprite(
          this.view.anim(
            p.sprite,
            p.moving || p.dash > 0 ? "run" : "idle",
            this.time,
          ),
          p.x,
          p.y,
          { alpha, scale: 1.6, flip: p.facing < 0 },
        );
        this.text("P" + (p.id + 1), p.x, p.y - 50, p.color, 9, "center");
        if (this.id === "crystal-relay" && p.carry) {
          for (let i = 0; i < p.carry; i++)
            this.drawCrystal(
              p.x - (p.carry - 1) * 6 + i * 12,
              p.y - 59,
              i,
              0.42,
            );
        }
      }
      for (const e of this.effects) {
        c.globalAlpha = clamp(e.life / 0.4, 0, 1);
        c.fillStyle = e.color;
        c.fillRect(Math.round(e.x), Math.round(e.y), 3, 3);
      }
      c.globalAlpha = 1;
      for (const e of this.texts) {
        c.globalAlpha = clamp(e.life * 2, 0, 1);
        this.text(e.text, e.x, e.y, e.color, 10, "center");
      }
      c.globalAlpha = 1;
    }

    drawHUD() {
      const c = this.view.c,
        remaining = Math.max(0, Math.ceil(this.duration - this.time));
      this.text(this.game.name.toUpperCase(), 32, 27, "#efd6a1", 20);
      this.text(
        this.coop
          ? this.players.length + " ADVENTURERS · " + this.humanCount + " HUMAN" + (this.humanCount === 1 ? "" : "S") + (this.aiPartner ? " + AI" : "") + " · SHARED SCORE"
          : "SOLO CHALLENGE",
        32,
        49,
        "#7f91a2",
        10,
      );
      this.text(
        "SCORE " + Math.round(this.score).toString().padStart(4, "0"),
        688,
        25,
        "#cbdde2",
        14,
        "right",
      );
      this.text(
        Math.floor(remaining / 60) +
          ":" +
          (remaining % 60).toString().padStart(2, "0"),
        688,
        48,
        remaining <= 10 ? "#f3a18e" : "#a5b7c8",
        13,
        "right",
      );
      this.text(this.variant.name.toUpperCase(), 360, 77, "#a5a8b5", 8, "center");
      if (this.activeEvent) {
        c.fillStyle = "#0b111be8";
        c.fillRect(116, 349, 488, 30);
        this.text(this.activeEvent.name, 360, 358, "#f3d79b", 10, "center");
        this.text(this.activeEvent.description, 360, 371, "#c6cfce", 9, "center");
      }
      c.fillStyle = "#26313b";
      c.fillRect(32, 65, 656, 4);
      c.fillStyle = remaining <= 10 ? "#d88570" : "#d4b681";
      c.fillRect(32, 65, 656 * (1 - this.time / this.duration), 4);
      for (const p of this.players) {
        const compact = this.players.length === 3;
        const width = compact ? 224 : 350;
        const x = 32 + p.id * width;
        const role = { knight: "KNIGHT", rogue: "SCOUT", arcanist: "MAGE" }[p.classId] || "HERO";
        this.text(
          "P" + (p.id + 1) + (p.controller === "ai" ? " · AI " : " · ") + role,
          x,
          414,
          p.color,
          compact ? 10 : 11,
        );
        if (this.id !== "rune-echo") {
          for (let i = 0; i < 3; i++)
            this.view.sprite(
              i < p.hp ? "ui_heart_full" : "ui_heart_empty",
              x + (compact ? 168 : 155) + i * (compact ? 12 : 15),
              413,
              { bottom: false, scale: compact ? 1 : 1.2 },
            );
        }
        const info =
          this.id === "crystal-relay" ? "CARRY " + p.carry + "/3 · " : "";
        this.text(
          info +
            (p.hp <= 0
              ? p.respawn > 0
                ? "Returning to camp…"
                : compact ? "Party can finish!" : "Your ally can finish!"
              : p.dodgeCooldown > 0
                ? "Dodge " + p.dodgeCooldown.toFixed(1) + "s"
                : "Dodge ready"),
          x,
          433,
          "#879baa",
          compact ? 9 : 10,
        );
      }
      if (!this.coop)
        this.text(
          "Move · Dodge" +
            (this.id === "rune-echo" ? " · Attack / Interact" : ""),
          685,
          427,
          "#768694",
          10,
          "right",
        );
    }

    draw(dt = 0) {
      if (!this.game) return;
      const c = this.view.c,
        canvas = this.view.canvas;
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalAlpha = 1;
      c.imageSmoothingEnabled = false;
      c.fillStyle = "#080f18";
      c.fillRect(0, 0, canvas.width, canvas.height);
      const scale = Math.min(canvas.width / W, canvas.height / H);
      c.translate(
        Math.round((canvas.width - W * scale) / 2),
        Math.round((canvas.height - H * scale) / 2),
      );
      c.scale(scale, scale);
      this.drawArena();
      if (this.id === "ember-dodge") this.drawEmbers();
      else if (this.id === "crystal-relay") this.drawRelay();
      else this.drawRunes();
      this.drawPlayers();
      this.drawHUD();
      if (this.flash > 0) {
        c.fillStyle = "#ee755e";
        c.globalAlpha = this.flash * 0.35;
        c.fillRect(24, 84, 672, 310);
        c.globalAlpha = 1;
      }
      if (this.status !== "active") {
        c.fillStyle = "#080f18ba";
        c.fillRect(24, 84, 672, 310);
        this.text(
          this.status === "won" ? "CHALLENGE COMPLETE" : "TRY ANOTHER RUN",
          360,
          198,
          "#efd7a2",
          17,
          "center",
        );
        this.text(this.result.title, 360, 232, "#e6e6de", 15, "center");
        this.text(
          "SCORE " + this.result.score,
          360,
          263,
          "#97bec6",
          13,
          "center",
        );
      }
      c.restore();
    }
  }
  DungeonMinigames.games = GAMES;
  root.DungeonMinigames = DungeonMinigames;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = DungeonMinigames;
    module.exports.DungeonMinigames = DungeonMinigames;
  }
})(globalThis);
