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
      instructions: ["Collect up to three crystals, then return to the glowing camp circle.", "Dodge past bats. A hit spills your crystals; stand beside a fallen runner for three seconds to revive them.", "Find the camp's new location each round. Crystal blooms and calm winds can help."],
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

  // Every catalogue entry changes an objective, a collision layout and an
  // environmental rule. Seeds vary the round within that explicit challenge.
  const FAMILIES = [
    { id: "survival", name: "Ember Rivals", duration: 110, goal: "Score most by surviving and snatching ember sparks for 110 seconds.", instructions: ["Earn 20 points each second alive; steal the shared sparks for 40 more.", "Dodge the warnings and shove rivals toward danger. Falling costs 50 points and a three-second respawn."] },
    { id: "collect-bank", name: "Crystal Couriers", duration: 110, goal: "Be first to bank 72 crystals, or bank the most in 110 seconds.", instructions: ["Collect up to three crystals and bring them to the fire for your own score.", "Race rivals to the shared crystals. Shoving steals one crystal; damage spills your load."] },
    { id: "rune-order", name: "Rune Rivals", duration: 120, goal: "Win the rune race: complete six echoes or lead the score at 120 seconds.", instructions: ["Watch the glowing symbols; everyone then repeats the sequence independently.", "Stand on each rune and tap attack or interact. First to finish each echo earns a bonus; mistakes reset only your progress."] },
    { id: "hill-hold", name: "Lantern Duel", duration: 110, goal: "Hold the lantern alone for 80 seconds, or lead when 110 seconds expire.", instructions: ["Only the sole player inside the gold ring earns time and points.", "A contested lantern stops scoring. Shove or dash into rivals to knock them out."] },
    { id: "beacon-trail", name: "Wisp Chase", duration: 110, goal: "Claim 20 wisps before your rivals, or lead after 110 seconds.", instructions: ["Stay inside the moving blue ring for 1.5 seconds to claim a wisp for yourself.", "The first claim moves the wisp and clears rival charge. Shove competitors away before they finish."] },
    { id: "conveyor-run", name: "Current Racers", duration: 110, goal: "Complete 20 personal gate crossings first, or lead at 110 seconds.", instructions: ["Race between your color-marked east and west gates; each player has their own next gate.", "Use alternating conveyor lanes and dodge past rivals. Shoves can send runners into the wrong lane."] },
    { id: "pressure-tiles", name: "Seal Takeover", duration: 110, goal: "Own all six seals, or earn the most territory points in 110 seconds.", instructions: ["Stand alone on a seal for two seconds to claim or steal it in your color.", "Owned seals earn five points per second. Contest an enemy seal to stop a capture, then shove them off."] },
    { id: "meteor-catch", name: "Star Scramble", duration: 100, goal: "Catch 18 stars first, or catch the most in 100 seconds.", instructions: ["Gold rings show where stars will land. Reach them before their countdown ends.", "Only the closest player catches each star. Shove a rival out just before impact; red rings still hurt."] },
    { id: "color-shelter", name: "Prism Knockout", duration: 100, goal: "Score the most safe-color pulses in 100 seconds; early arrivals earn extra.", instructions: ["Read the safe color, then race to its matching circle before the pulse.", "A safe pulse earns 100 points plus an arrival bonus. Shove rivals out of the circle before the floor flashes."] },
    { id: "coin-heist", name: "Vault Bandits", duration: 120, goal: "Deliver eight sacks first, or steal the highest score in 120 seconds.", instructions: ["Hold attack or interact at the vault for two seconds. One sack becomes available every four seconds.", "Carry sacks to the western fire. Shoving a carrier drops their sack so anyone can steal it."] },
    { id: "statue-sneak", name: "Statue Sprint", duration: 120, goal: "Reach fourteen personal gates first, or lead after 120 seconds.", instructions: ["Race to your colored gate on green and stop on amber; each runner has their own route progress.", "Moving on red hurts and returns you to your own last gate. Shoves can disrupt a rival's timing."] },
    { id: "orb-push", name: "Moonstone Melee", duration: 110, goal: "Score twelve moonstone goals first, or lead at 110 seconds.", instructions: ["Walk into the moonstone to roll it into the gold goal. The last player to push it owns the goal.", "Steal possession with a last-second push or shove the carrier away. The next goal moves to a new corner."] },
  ];
  const ARENAS = [
    { id: "open-court", name: "Open Court", blocks: [] },
    { id: "twin-pillars", name: "Twin Pillars", blocks: [[244, 187, 34, 88], [442, 187, 34, 88]] },
    { id: "split-gate", name: "Split Gate", blocks: [[348, 125, 24, 66], [348, 285, 24, 66]] },
    { id: "four-corners", name: "Four Corners", blocks: [[180, 166, 52, 35], [488, 166, 52, 35], [180, 280, 52, 35], [488, 280, 52, 35]] },
    { id: "switchback", name: "Switchback", blocks: [[170, 176, 190, 20], [360, 277, 190, 20]] },
    { id: "central-bastion", name: "Central Bastion", blocks: [[326, 200, 68, 64]] },
    { id: "island-ring", name: "Island Ring", blocks: [[260, 178, 35, 30], [425, 178, 35, 30], [260, 279, 35, 30], [425, 279, 35, 30]] },
    { id: "long-aisles", name: "Long Aisles", blocks: [[208, 165, 24, 120], [348, 165, 24, 120], [488, 165, 24, 120]] },
    { id: "staggered-posts", name: "Staggered Posts", blocks: [[168, 160, 28, 48], [278, 260, 28, 48], [410, 160, 28, 48], [520, 260, 28, 48]] },
    { id: "broken-bridge", name: "Broken Bridge", blocks: [[70, 220, 200, 24], [450, 220, 200, 24]] },
  ];
  const RULES = [
    { id: "ember-rain", name: "Ember Rain", instructions: "Frequent red warning rings track the party before erupting." },
    { id: "crossfire", name: "Crossfire", instructions: "Firebolts enter from the edges. Walls stop bolts; dodge or take cover." },
    { id: "bat-patrol", name: "Bat Patrol", instructions: "Cave bats patrol looping paths; avoid touching them." },
    { id: "frozen-ground", name: "Frozen Ground", instructions: "Blue ice circles slow movement and dashes to 55 percent speed." },
      { id: "turning-wind", name: "Turning Wind", instructions: "A strong wind changes direction every eight seconds and pushes moving heroes." },
    { id: "pulse-mines", name: "Pulse Mines", instructions: "Fixed mine clusters flash red for 1.2 seconds before bursting." },
    { id: "laser-sweep", name: "Laser Sweep", instructions: "A dashed amber beam warns before a horizontal laser fires." },
    { id: "gravity-wells", name: "Gravity Wells", instructions: "Violet wells pull moving heroes toward them. Keep your distance or dodge out." },
    { id: "rising-tide", name: "Rising Tide", instructions: "The glowing tide rises from the south wall. Stay above its bright edge." },
  ];
  const CATALOGUE = Object.freeze(FAMILIES.flatMap((family) => ARENAS.flatMap((arena) => RULES.map((rule) => Object.freeze({
    id: `${family.id}--${arena.id}--${rule.id}`,
    name: `${family.name} · ${arena.name} · ${rule.name}`,
    shortName: family.name,
    family: family.id,
    arena: arena.id,
    rule: rule.id,
    duration: family.duration,
    goal: family.goal,
    controls: MOVEMENT + ((family.id === "rune-order" || family.id === "coin-heist") ? " Attack or interact operates the objective." : " Objectives activate by walking close.") + " Attack shoves nearby rivals (1.4-second cooldown); dodge also bumps rivals. Falling costs 50 points; respawn after 3 seconds.",
    description: family.goal + " " + rule.instructions,
    instructions: Object.freeze([...family.instructions, rule.instructions, "Highest personal score wins. Attack shoves rivals; falling costs 50 points and respawns you in three seconds."]),
  })))));
  const CHALLENGE_BY_ID = new Map(CATALOGUE.map((challenge) => [challenge.id, challenge]));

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
      this.catalogue = CATALOGUE;
      this.reviveRadius = 42;
      this.reviveDuration = 3;
    }

    start(id = "ember-dodge", coop = true, seed) {
      const aliases = {
        dodge: "ember-dodge",
        relay: "crystal-relay",
        runes: "rune-echo",
        rhythm: "rune-echo",
      };
      const options = coop && typeof coop === "object" && !Array.isArray(coop) ? coop : {};
      const chosenSeed = seed ?? options.seed;
      this.roundSeed = chosenSeed === undefined
        ? (Math.floor(Math.random() * 4294967296) ^ Math.imul(++roundSerial, 0x9e3779b9)) >>> 0
        : seedNumber(chosenSeed);
      this.seed = this.roundSeed;
      this.versus = options.cooperative !== true && (id === "random" || options.versus === true);
      this.challenge = id === "random" ? CATALOGUE[Math.floor(this.random() * CATALOGUE.length)] : CHALLENGE_BY_ID.get(id) || null;
      if (this.versus && !this.challenge) {
        const family = { "ember-dodge": "survival", "crystal-relay": "collect-bank", "rune-echo": "rune-order" }[aliases[id] || id] || "survival";
        this.challenge = CHALLENGE_BY_ID.get(`${family}--open-court--ember-rain`);
      }
      this.game = this.challenge
        ? { ...this.challenge, name: this.challenge.shortName, variants: [{ id: `${this.challenge.arena}--${this.challenge.rule}`, name: `${ARENAS.find((a) => a.id === this.challenge.arena).name} · ${RULES.find((r) => r.id === this.challenge.rule).name}` }] }
        : this.games.find((g) => g.id === (aliases[id] || id)) || this.games[0];
      this.id = this.game.id;
      this.family = this.challenge ? this.challenge.family : { "ember-dodge": "survival", "crystal-relay": "collect-bank", "rune-echo": "rune-order" }[this.id];
      this.instruction = this.game.instructions.join(" ");
      this.arenaObstacles = [];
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
      const count = clamp(Math.floor(Number(requested) || 1), this.versus ? 2 : 1, 3);
      const humans = clamp(Math.floor(Number(options.humanCount ?? (this.versus && !supplied ? 1 : Math.min(count, 2))) || 1), 1, 2);
      let humanIndex = 0;
      this.party = Array.from({ length: count }, (_, i) => {
        const entry = supplied && supplied[i] || {};
        const addedOpponent = this.versus && i >= Number(requested);
        const controller = i === 0 || (!addedOpponent && (entry.controller || entry) !== "ai" && (supplied ? humanIndex < 2 : i < humans)) ? "human" : "ai";
        return { classId: entry.classId || ["knight", "rogue", "arcanist"][i], raceId: ["human", "elf", "dwarf"].includes(entry.raceId) ? entry.raceId : "human", controller, humanIndex: controller === "human" ? humanIndex++ : null };
      });
      this.humanCount = humanIndex;
      this.coop = !this.versus && count > 1;
      this.aiPartner = this.party.some((p) => p.controller === "ai");
      this.duration = !this.versus && this.challenge ? ({ survival: 40, "collect-bank": 75, "rune-order": 75, "hill-hold": 60, "beacon-trail": 65, "conveyor-run": 65, "pressure-tiles": 65, "meteor-catch": 60, "color-shelter": 60, "coin-heist": 75, "statue-sneak": 100, "orb-push": 70 }[this.family]) : this.game.duration;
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
        downed: false,
        reviveProgress: 0,
        moving: false,
        sprite: { knight: "knight_m", rogue: "elf_f", arcanist: "wizzard_m", necromancer: "necromancer" }[member.classId] || ["knight_m", "elf_f", "wizzard_m"][i],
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
      if (this.challenge) this.initCatalogue();
      if (this.versus) this.initVersus();
      return this;
    }

    walkable(point, radius = 10) {
      if (point.x < this.bounds.left || point.x > this.bounds.right || point.y < this.bounds.top || point.y > this.bounds.bottom) return false;
      return !this.arenaObstacles.some((b) => point.x + radius > b.x && point.x - radius < b.x + b.w && point.y + radius > b.y && point.y - radius < b.y + b.h);
    }

    moveActor(p, dx, dy, radius = 10) {
      const x = clamp(p.x + dx, this.bounds.left, this.bounds.right);
      if (this.walkable({ x, y: p.y }, radius)) p.x = x;
      const y = clamp(p.y + dy, this.bounds.top, this.bounds.bottom);
      if (this.walkable({ x: p.x, y }, radius)) p.y = y;
      if (p === this.orb) { p.x = clamp(p.x, 80, 640); p.y = clamp(p.y, 140, 340); }
    }

    navigationWaypoint(p, goal) {
      if (!goal || !this.arenaObstacles.length || goal.stop) return goal;
      const rolling = p === this.orb, radius = rolling ? 18 : 12;
      const legal = (q) => this.walkable(q, radius) && (!rolling || (q.x >= 80 && q.x <= 640 && q.y >= 140 && q.y <= 340));
      const clear = (a, b) => {
        const length = distance(a, b), steps = Math.max(1, Math.ceil(length / 12));
        for (let i = 1; i <= steps; i++) if (!legal({ x: a.x + (b.x - a.x) * i / steps, y: a.y + (b.y - a.y) * i / steps })) return false;
        return true;
      };
      if (clear(p, goal)) return goal;
      const cached = this.navRoutes?.get(p);
      if (cached && distance(cached.goal, goal) < 18 && this.time < cached.until && distance(p, cached.point) > 12 && clear(p, cached.point)) return cached.point;
      // A small, fixed grid keeps detours deterministic and bounded offline.
      if (!this.navMeshes) this.navMeshes = new Map();
      if (!this.navMeshes.has(radius)) {
        const nodes = [];
        for (let y = rolling ? 140 : 128; y <= (rolling ? 340 : 356); y += 24)
          for (let x = rolling ? 80 : 68; x <= (rolling ? 640 : 652); x += 24) {
            const q = { x, y };
            if (legal(q)) nodes.push(q);
          }
        const edges = nodes.map((a, i) => nodes.flatMap((b, j) => i !== j && distance(a, b) <= 35 && clear(a, b) ? [j] : []));
        this.navMeshes.set(radius, { nodes, edges });
      }
      const { nodes, edges } = this.navMeshes.get(radius);
      let start = -1, end = -1, nearStart = Infinity, nearEnd = Infinity;
      for (let i = 0; i < nodes.length; i++) {
        const a = distance(p, nodes[i]), b = distance(goal, nodes[i]);
        if (a < nearStart && clear(p, nodes[i])) { start = i; nearStart = a; }
        if (b < nearEnd && clear(goal, nodes[i])) { end = i; nearEnd = b; }
      }
      if (start < 0 || end < 0) return goal;
      const queue = [start], previous = new Map([[start, -1]]);
      for (let head = 0; head < queue.length && !previous.has(end); head++) {
        const current = queue[head];
        for (const i of edges[current]) {
          if (previous.has(i)) continue;
          previous.set(i, current); queue.push(i);
        }
      }
      if (!previous.has(end)) return goal;
      // Skip intermediate grid corners whenever the whole segment is clear.
      // A rolling moonstone needs the same clearance along its entire route.
      let next = end;
      while (!clear(p, nodes[next]) && previous.get(next) >= 0) next = previous.get(next);
      const point = { ...nodes[next] };
      this.navRoutes.set(p, { goal: { x: goal.x, y: goal.y }, point, until: this.time + 0.5 });
      return point;
    }

    freePoint(x, y, radius = 24) {
      const target = { x: clamp(x, 80, 640), y: clamp(y, 140, 340) };
      if (this.walkable(target, radius)) return target;
      let best = null, nearest = Infinity;
      for (let py = 140; py <= 340; py += 20)
        for (let px = 80; px <= 640; px += 20) {
          const q = { x: px, y: py }, d = distance(q, target);
          if (d < nearest && this.walkable(q, radius)) { best = q; nearest = d; }
        }
      return best || { x: 90, y: 340 };
    }

    randomPoint(radius = 24) {
      for (let i = 0; i < 30; i++) {
        const q = { x: 84 + this.random() * 552, y: 140 + this.random() * 198 };
        if (this.walkable(q, radius)) return q;
      }
      return this.freePoint(360, 240, radius);
    }

    stepRevives(dt) {
      if (this.versus) {
        for (const p of this.players) {
          if (p.hp > 0) continue;
          if (!(p.respawn > 0)) p.respawn = 3;
          p.respawn = Math.max(0, p.respawn - dt);
          if (p.respawn > 1e-8) continue;
          Object.assign(p, { ...p.spawn, hp: 3, downed: false, respawn: 0, invulnerable: 1.5, carry: 0, heistCharge: 0, captureCharge: 0 });
          this.pop("BACK IN THE RACE", p.x, p.y - 35, p.color);
        }
        return;
      }
      for (const fallen of this.players) {
        if (fallen.hp > 0) continue;
        const rescuer = this.players.find((p) => p.hp > 0 && !p.moving && p.dash <= 0 && distance(p, fallen) <= this.reviveRadius);
        fallen.reviveProgress = rescuer ? Math.min(this.reviveDuration, fallen.reviveProgress + dt) : 0;
        if (fallen.reviveProgress < this.reviveDuration - 1e-8) continue;
        fallen.hp = 2;
        fallen.downed = false;
        fallen.reviveProgress = 0;
        fallen.invulnerable = 2;
        fallen.carry = 0;
        this.pop("REVIVED", fallen.x, fallen.y - 35, fallen.color);
        this.burst(fallen.x, fallen.y, "#a4dc9b", 16);
      }
    }

    initCatalogue() {
      const arena = ARENAS.find((a) => a.id === this.challenge.arena);
      this.arenaObstacles = arena.blocks.map(([x, y, w, h]) => ({ x, y, w, h }));
      this.navMeshes = new Map();
      this.navRoutes = new WeakMap();
      this.layout.arena = arena.id;
      this.layout.obstacles = this.arenaObstacles;
      this.variant.description = RULES.find((r) => r.id === this.challenge.rule).instructions;
      this.roundEvents = [];
      this.nextHazard = 2;
      this.nextBolt = 2.5;
      this.nextRule = 2;
      this.ruleZones = Array.from({ length: 4 }, (_, i) => ({ ...this.freePoint(160 + (i % 2) * 400, 170 + Math.floor(i / 2) * 135, 40), radius: 39 }));
      this.meteors = [];
      this.nextMeteor = 0.6;
      this.laser = null;
      this.tideY = 400;
      this.wind = { x: 0, y: 0 };
      this.camp = { ...this.freePoint(this.family === "coin-heist" ? 98 : 360, 340, 30), radius: 30 };
      this.objective = { progress: 0, target: 1 };
      this.vault = { ...this.freePoint(616, 145, 30), radius: 30 };
      this.beaconOrigin = this.randomPoint(36);
      this.beacon = { ...this.beaconOrigin, radius: 36 };
      this.captureCharge = 0;
      this.tiles = Array.from({ length: 6 }, (_, i) => ({ ...this.freePoint(128 + (i % 3) * 232, 172 + Math.floor(i / 3) * 132, 27), radius: 27, charge: 0, lit: false }));
      this.safeZones = Array.from({ length: 4 }, (_, i) => ({ ...this.freePoint(160 + (i % 2) * 400, 172 + Math.floor(i / 2) * 135, 40), radius: 45, color: ["#ee8f7e", "#8bd5e5", "#b5a0ef", "#a5d58f"][i], name: ["FLAME I", "TIDE II", "DUSK III", "GROVE IV"][i] }));
      this.safeIndex = Math.floor(this.random() * 4);
      this.colorCycle = 0;
      this.colorCountdown = 4.5;
      this.gateSide = 1;
      this.gate = { ...this.freePoint(628, 250, 25), radius: 30 };
      this.lastGate = this.freePoint(92, 250, 25);
      this.statuePhase = "green";
      this.orb = { ...this.freePoint(360, 245, 17), radius: 16 };
      this.orbGoals = [[610, 150], [110, 320], [610, 320], [110, 150]].map(([x, y]) => ({ ...this.freePoint(x, y, 29), radius: 29 }));
      this.orbGoal = this.orbGoals[0];
      if (this.family === "survival") this.objective.target = this.duration;
      if (this.family === "collect-bank") {
        this.goal = 12 + (this.players.length - 1) * 6;
        this.objective.target = this.goal;
        this.crystals = Array.from({ length: 18 }, () => ({ ...this.randomPoint(15), readyAt: 0, phase: this.random() * 6 }));
      }
      if (this.family === "rune-order") { this.objective.target = 3; this.newSequence(); }
      if (this.family === "hill-hold") { this.objective.target = 20; this.beacon = { ...this.freePoint(360, 240, 42), radius: 43 }; }
      if (this.family === "beacon-trail") this.objective.target = 7;
      if (this.family === "conveyor-run") this.objective.target = 5;
      if (this.family === "pressure-tiles") this.objective.target = 6;
      if (this.family === "meteor-catch" || this.family === "color-shelter") this.objective.target = 8;
      if (this.family === "coin-heist") this.objective.target = 3 + this.players.length - 1;
      if (this.family === "statue-sneak" || this.family === "orb-push") this.objective.target = 4;
      for (const p of this.players) {
        const point = this.freePoint((this.family === "conveyor-run" || this.family === "statue-sneak") ? 90 : this.camp.x + (p.id - 1) * 32, this.camp.y - 8, 12);
        p.x = point.x; p.y = point.y; p.heistCharge = 0;
      }
      if (this.challenge.rule === "bat-patrol") {
        for (let i = 0; i < 3; i++) this.addBat(i);
      }
      this.notice = this.game.goal;
      this.noticeUntil = 5;
      this.goal = this.objective.target;
    }

    initVersus() {
      const targets = { survival: 110, "collect-bank": 72, "rune-order": 6, "hill-hold": 80, "beacon-trail": 20, "conveyor-run": 20, "pressure-tiles": 6, "meteor-catch": 18, "color-shelter": 15, "coin-heist": 8, "statue-sneak": 14, "orb-push": 12 };
      this.objective = { progress: 0, target: targets[this.family] };
      this.goal = this.objective.target;
      this.droppedSacks = [];
      this.vaultReadyAt = 0;
      this.orbOwner = null;
      this.raceGates = [-1, 1].map((side) => ({ ...this.freePoint(side < 0 ? 92 : 628, 240, 27), radius: 30 }));
      for (const p of this.players) {
        const point = this.freePoint(this.family === "conveyor-run" || this.family === "statue-sneak" ? 92 : 320 + p.id * 40, 330 - p.id * 9, 12);
        Object.assign(p, { ...point, spawn: { ...point }, name: `P${p.id + 1}${p.controller === "ai" ? " Bot" : ""}`, score: 0, progress: 0, banked: 0, deaths: 0, shoveCooldown: 0, bumpedUntil: 0, captureCharge: 0, sequenceIndex: 0, runeFinished: false, runeMistakes: 0, gateSide: 1, lastGate: { ...this.raceGates[0] }, shelterArrival: null });
      }
      for (const tile of this.tiles) Object.assign(tile, { owner: null, contender: null, charge: 0, lit: false });
      if (this.family === "survival") this.crystals = Array.from({ length: 7 }, () => ({ ...this.randomPoint(15), readyAt: 0, phase: this.random() * 6 }));
      if (this.family === "rune-order") { this.phase = "watch"; this.phaseTime = 0; }
      if (this.family === "color-shelter") for (const zone of this.safeZones) zone.radius = 31;
      this.notice = this.game.goal;
      this.noticeUntil = 5;
    }

    rankPlayers() {
      return [...this.players].sort((a, b) => b.score - a.score || b.progress - a.progress || a.deaths - b.deaths || b.hp - a.hp || a.id - b.id);
    }

    finishVersus() {
      if (this.finished || this.status !== "active") return;
      const ranking = this.rankPlayers().map((p, i) => ({ id: p.id, playerIndex: p.id, name: p.name, controller: p.controller, rank: i + 1, score: Math.round(p.score), progress: Math.round(p.progress * 10) / 10, deaths: p.deaths }));
      const winner = ranking[0], won = winner.controller === "human";
      this.finished = true;
      this.status = won ? "won" : "lost";
      this.score = Math.round(this.players[0].score);
      this.result = { id: this.id, title: `${winner.name} wins!`, text: `${winner.name} wins ${this.game.name} with ${winner.score} points. ${ranking.map((p) => `${p.rank}. ${p.name}: ${p.score}`).join(" · ")}`, score: this.score, won, versus: true, winner, ranking, time: this.time, banked: this.players[0].banked, rounds: this.players[0].progress, seed: this.roundSeed, variant: this.variant.id, family: this.family, arena: this.challenge.arena, rule: this.challenge.rule };
      this.onFinish(this.result);
    }

    award(p, points, progress = 0, label) {
      p.score += points;
      p.progress += progress;
      if (label) this.pop(label, p.x, p.y - 38, p.color);
    }

    dropSack(p) {
      if (!p.carry) return;
      this.droppedSacks.push({ ...this.freePoint(p.x, p.y, 12), readyAt: this.time + 0.45, expiresAt: this.time + 14 });
      p.carry = 0;
      this.pop("SACK DROPPED", p.x, p.y - 40, p.color);
    }

    stepRivalContact(dt, controls, first) {
      const alive = this.players.filter((p) => p.hp > 0);
      for (const p of alive) {
        const objectiveAction = (this.family === "rune-order" && this.runes.some((r) => distance(p, r) < 42)) || (this.family === "coin-heist" && distance(p, this.vault) < this.vault.radius + 8);
        const shove = first && controls[p.id].shove && p.shoveCooldown <= 0 && !objectiveAction;
        if (shove) {
          p.shoveCooldown = 1.4;
          this.burst(p.x + p.dx * 13, p.y + p.dy * 13, p.color, 7);
          this.pop("SHOVE", p.x, p.y - 32, p.color);
        }
        for (const rival of alive) {
          if (rival === p) continue;
          const d = distance(p, rival), dx = d > 0.01 ? (rival.x - p.x) / d : p.id < rival.id ? 1 : -1, dy = d > 0.01 ? (rival.y - p.y) / d : 0;
          const bump = p.dash > 0 && d < 29 && this.time >= rival.bumpedUntil;
          if ((shove && d < 48) || bump) {
            this.moveActor(rival, dx * (shove ? 38 : 27), dy * (shove ? 38 : 27));
            rival.bumpedUntil = this.time + 0.5;
            rival.captureCharge = Math.max(0, rival.captureCharge - 0.5);
            if (this.family === "coin-heist") this.dropSack(rival);
            if (shove && this.family === "collect-bank" && rival.carry && p.carry < 3) {
              rival.carry--; p.carry++;
              this.pop("CRYSTAL STOLEN", p.x, p.y - 45, p.color);
            }
            this.burst(rival.x, rival.y, rival.color, 8);
          }
          // Solid bodies make narrow objectives worth contesting without
          // allowing passive contact to deal damage or interrupt a respawn.
          if (d < 19 && d > 0.01) this.moveActor(rival, dx * Math.min(3, (19 - d) * 0.5), dy * Math.min(3, (19 - d) * 0.5));
        }
      }
    }

    stepVersusRunes(dt, controls, first) {
      this.phaseTime += dt;
      if (this.phase === "watch" && this.phaseTime >= this.sequence.length * 0.72 + 0.5) {
        this.phase = "input"; this.phaseTime = 0;
        this.notice = "RACE! REPEAT THE ORDER · YOUR OWN PROGRESS";
      } else if ((this.phase === "success" && this.phaseTime >= 1) || (this.phase === "input" && this.phaseTime >= 21)) {
        this.round++;
        this.newSequence();
        for (const p of this.players) { p.sequenceIndex = 0; p.runeFinished = false; }
      }
      if (!first || this.phase !== "input") return;
      for (const p of this.players) {
        if (p.hp <= 0 || p.runeFinished || !controls[p.id].confirm) continue;
        const rune = this.runes.reduce((best, r, i) => distance(p, r) < (best < 0 ? 40 : distance(p, this.runes[best])) ? i : best, -1);
        if (rune < 0) { this.pop("STAND ON A RUNE", p.x, p.y - 35, p.color); continue; }
        if (rune === this.sequence[p.sequenceIndex]) {
          p.sequenceIndex++;
          this.burst(p.x, p.y, this.runes[rune].color, 6);
          if (p.sequenceIndex === this.sequence.length) {
            const firstFinisher = !this.players.some((q) => q.runeFinished);
            p.runeFinished = true;
            this.award(p, firstFinisher ? 200 : 140, 1, firstFinisher ? "FIRST ECHO! +200" : "ECHO +140");
            if (this.players.every((q) => q.runeFinished || q.hp <= 0)) { this.phase = "success"; this.phaseTime = 0; }
          }
        } else {
          p.sequenceIndex = 0; p.runeMistakes++;
          p.score = Math.max(0, p.score - 15);
          this.pop("MISCAST · START AGAIN", p.x, p.y - 35, p.color);
        }
      }
    }

    stepVersus(dt, controls, first) {
      this.stepCatalogueRule(dt);
      const alive = this.players.filter((p) => p.hp > 0), family = this.family;
      if (family === "survival" || family === "collect-bank") {
        for (const q of this.crystals) if (q.readyAt <= this.time && q.respawnPending) { Object.assign(q, this.randomPoint(15)); q.respawnPending = false; }
        // A crystal goes to the closest contender, never to a shared bank.
        for (const q of this.crystals) {
          if (q.readyAt > this.time) continue;
          const owner = alive.filter((p) => (family === "survival" || p.carry < 3) && distance(p, q) < 19).sort((a, b) => distance(a, q) - distance(b, q) || a.id - b.id)[0];
          if (!owner) continue;
          if (family === "survival") this.award(owner, 40, 0, "+40 SPARK");
          else owner.carry++;
          q.readyAt = this.time + (family === "survival" ? 4 : 5); q.respawnPending = true;
          this.burst(q.x, q.y, owner.color, 5);
        }
        for (const p of alive) {
          if (family === "survival") this.award(p, 20 * dt, dt);
          else if (p.carry && distance(p, this.camp) < this.camp.radius) {
            const amount = p.carry; p.carry = 0; p.banked += amount;
            this.award(p, amount * 100, amount, `+${amount} BANKED`);
          }
        }
      }
      if (family === "rune-order") this.stepVersusRunes(dt, controls, first);
      if (family === "hill-hold") {
        const occupants = alive.filter((p) => distance(p, this.beacon) < this.beacon.radius);
        if (occupants.length === 1) this.award(occupants[0], dt * 20, dt);
      }
      if (family === "beacon-trail") {
        const angle = this.time * 0.65;
        Object.assign(this.beacon, this.freePoint(this.beaconOrigin.x + Math.cos(angle) * 36, this.beaconOrigin.y + Math.sin(angle) * 25, 36));
        for (const p of alive) p.captureCharge = distance(p, this.beacon) < this.beacon.radius ? p.captureCharge + dt : Math.max(0, p.captureCharge - dt * 0.5);
        const captor = alive.filter((p) => p.captureCharge >= 1.5).sort((a, b) => b.captureCharge - a.captureCharge || distance(a, this.beacon) - distance(b, this.beacon) || a.id - b.id)[0];
        if (captor) {
          this.award(captor, 150, 1, "WISP CLAIMED +150");
          this.beaconOrigin = this.randomPoint(36);
          for (const p of this.players) p.captureCharge = 0;
        }
        this.captureCharge = Math.max(0, ...this.players.map((p) => p.captureCharge));
      }
      if (family === "conveyor-run" || family === "statue-sneak") {
        const phase = this.time % 6;
        this.statuePhase = phase < 3.6 ? "green" : phase < 4.4 ? "amber" : "red";
        for (const p of alive) {
          if (family === "statue-sneak" && this.statuePhase === "red" && (p.moving || p.dash > 0)) {
            this.catalogueHurt(p);
            p.x = p.lastGate.x; p.y = p.lastGate.y;
            continue;
          }
          const gate = this.raceGates[p.gateSide > 0 ? 1 : 0];
          if (distance(p, gate) < gate.radius) {
            p.lastGate = { x: gate.x, y: gate.y }; p.gateSide *= -1;
            this.award(p, 150, 1, "GATE +150");
            this.burst(gate.x, gate.y, p.color, 10);
          }
        }
      }
      if (family === "pressure-tiles") {
        for (const tile of this.tiles) {
          const occupants = alive.filter((p) => distance(p, tile) < tile.radius);
          const contender = occupants.length === 1 && occupants[0].id !== tile.owner ? occupants[0] : null;
          if (contender) {
            if (tile.contender !== contender.id) { tile.contender = contender.id; tile.charge = 0; }
            tile.charge += dt;
            if (tile.charge >= 2 - 1e-8) {
              tile.owner = contender.id; tile.charge = 0; tile.contender = null; tile.lit = true;
              this.award(contender, 30, 0, "SEAL CLAIMED");
              this.burst(tile.x, tile.y, contender.color, 10);
            }
          } else { tile.charge = Math.max(0, tile.charge - dt); if (!tile.charge) tile.contender = null; }
          if (tile.owner !== null) this.players[tile.owner].score += dt * 5;
        }
        for (const p of this.players) p.progress = this.tiles.filter((tile) => tile.owner === p.id).length;
      }
      if (family === "meteor-catch") {
        if (this.time >= this.nextMeteor && this.meteors.length < 6) {
          this.nextMeteor = this.time + 2.2;
          this.meteors.push({ ...this.randomPoint(28), age: 0, delay: 2.25, radius: 28, resolved: false });
        }
        for (const meteor of this.meteors) {
          meteor.age += dt;
          if (meteor.resolved || meteor.age < meteor.delay) continue;
          meteor.resolved = true;
          const catcher = alive.filter((p) => distance(p, meteor) < meteor.radius + 5).sort((a, b) => distance(a, meteor) - distance(b, meteor) || a.id - b.id)[0];
          if (catcher) this.award(catcher, 150, 1, "STAR +150");
          else this.pop("MISSED", meteor.x, meteor.y - 20, "#aaa4a0");
          this.burst(meteor.x, meteor.y, catcher ? catcher.color : "#aaa4a0", 12);
        }
        this.meteors = this.meteors.filter((m) => m.age < m.delay + 0.5);
      }
      if (family === "color-shelter") {
        const cycle = Math.floor(this.time / 6.5), elapsed = this.time % 6.5;
        if (cycle !== this.colorCycle) {
          const previous = this.safeZones[this.safeIndex];
          for (const p of alive) if (distance(p, previous) < previous.radius) {
            const bonus = Math.max(0, 40 - Math.floor((p.shelterArrival ?? 6.5) * 6));
            this.award(p, 100 + bonus, 1, `SAFE +${100 + bonus}`);
          }
          this.colorCycle = cycle;
          this.safeIndex = (this.safeIndex + 1 + Math.floor(this.random() * 3)) % 4;
          for (const p of this.players) p.shelterArrival = null;
        }
        this.colorCountdown = 6.5 - elapsed;
        for (const p of alive) {
          const safe = distance(p, this.safeZones[this.safeIndex]) < this.safeZones[this.safeIndex].radius;
          if (safe && p.shelterArrival === null) p.shelterArrival = elapsed;
          if (elapsed > 5.2 && !safe) this.catalogueHurt(p);
        }
      }
      if (family === "coin-heist") {
        this.droppedSacks = this.droppedSacks.filter((sack) => sack.expiresAt > this.time);
        for (const sack of [...this.droppedSacks]) {
          const taker = alive.filter((p) => !p.carry && sack.readyAt <= this.time && distance(p, sack) < 21).sort((a, b) => distance(a, sack) - distance(b, sack) || a.id - b.id)[0];
          if (taker) { taker.carry = 1; this.droppedSacks.splice(this.droppedSacks.indexOf(sack), 1); this.pop("SACK STOLEN", taker.x, taker.y - 34, taker.color); }
        }
        for (const p of alive) {
          if (!p.carry && this.time >= this.vaultReadyAt && distance(p, this.vault) < this.vault.radius && controls[p.id].holdConfirm) {
            p.heistCharge += dt;
            if (p.heistCharge >= 2 - 1e-8) {
              p.carry = 1; this.vaultReadyAt = this.time + 4;
              for (const rival of this.players) rival.heistCharge = 0;
              this.pop("SACK TAKEN", p.x, p.y - 34, p.color);
            }
          } else p.heistCharge = 0;
          if (p.carry && distance(p, this.camp) < this.camp.radius) {
            p.carry = 0; p.banked++;
            this.award(p, 250, 1, "TREASURE +250");
          }
        }
      }
      if (family === "orb-push") {
        for (const p of alive) {
          const d = distance(p, this.orb);
          if (!p.moving || d >= this.orb.radius + 14 || d <= 0.01) continue;
          const dx = (this.orb.x - p.x) / d, dy = (this.orb.y - p.y) / d;
          if (dx * controls[p.id].x + dy * controls[p.id].y <= 0.15) continue;
          const oldX = this.orb.x, oldY = this.orb.y;
          this.moveActor(this.orb, dx * 100 * dt, dy * 100 * dt, 16);
          if (Math.hypot(this.orb.x - oldX, this.orb.y - oldY) > 0.01) this.orbOwner = p.id;
          const q = { x: this.orb.x - dx * 26, y: this.orb.y - dy * 26 };
          if (this.walkable(q, 10)) { p.x = q.x; p.y = q.y; }
        }
        if (this.orbOwner !== null && distance(this.orb, this.orbGoal) < this.orbGoal.radius - 5) {
          const owner = this.players[this.orbOwner];
          this.award(owner, 150, 1, "MOONSTONE GOAL +150");
          this.completed++;
          this.orbGoal = this.orbGoals[this.completed % this.orbGoals.length];
          this.orbOwner = null;
          this.burst(this.orb.x, this.orb.y, owner.color, 16);
        }
      }
      this.score = this.players[0].score;
      this.objective.progress = Math.max(...this.players.map((p) => p.progress));
      const timed = family === "survival" || family === "color-shelter";
      if (this.time >= this.duration || (!timed && this.players.some((p) => p.progress >= this.goal - 1e-8))) this.finishVersus();
    }

    versusTarget(p) {
      const choose = (list) => list.reduce((best, q) => {
        const value = (point) => distance(p, point) + (this.players.some((r) => r !== p && r.hp > 0 && distance(r, point) + 20 < distance(p, point)) ? 45 : 0);
        return !best || value(q) < value(best) ? q : best;
      }, null);
      if (this.family === "survival") return choose(this.crystals.filter((q) => q.readyAt <= this.time)) || this.camp;
      if (this.family === "collect-bank") return p.carry >= 3 || (p.carry && this.duration - this.time < 6) ? this.camp : choose(this.crystals.filter((q) => q.readyAt <= this.time)) || this.camp;
      if (this.family === "hill-hold" || this.family === "beacon-trail") return this.beacon;
      if (this.family === "conveyor-run" || this.family === "statue-sneak") return this.family === "statue-sneak" && this.statuePhase !== "green" ? { x: p.x, y: p.y, stop: true } : this.raceGates[p.gateSide > 0 ? 1 : 0];
      if (this.family === "pressure-tiles") return choose(this.tiles.filter((tile) => tile.owner !== p.id)) || this.camp;
      if (this.family === "meteor-catch") return choose(this.meteors.filter((m) => !m.resolved)) || this.camp;
      if (this.family === "color-shelter") return this.safeZones[this.safeIndex];
      if (this.family === "coin-heist") return p.carry ? this.camp : choose(this.droppedSacks.filter((sack) => sack.readyAt <= this.time)) || { ...this.vault, confirm: true };
      if (this.family === "orb-push") {
        const next = this.navigationWaypoint(this.orb, this.orbGoal), n = distance(this.orb, next) || 1;
        const dx = (next.x - this.orb.x) / n, dy = (next.y - this.orb.y) / n;
        let behind = { x: clamp(this.orb.x - dx * 32, this.bounds.left, this.bounds.right), y: clamp(this.orb.y - dy * 32, this.bounds.top, this.bounds.bottom) };
        if (!this.walkable(behind, 11)) behind = this.freePoint(behind.x, behind.y, 11);
        const d = distance(p, this.orb) || 1;
        const alignment = ((this.orb.x - p.x) * dx + (this.orb.y - p.y) * dy) / d;
        const correction = ((this.orb.x - dx * 26 - p.x) * -dy + (this.orb.y - dy * 26 - p.y) * dx) * 0.15;
        return alignment > 0.94 && d < 42 ? { x: next.x, y: next.y, input: { x: dx - dy * correction, y: dy + dx * correction } } : { ...behind, stopRadius: 2 };
      }
      return null;
    }

    environmentForce(p) {
      let x = 0, y = 0;
      if (this.family === "conveyor-run") {
        const lane = clamp(Math.floor((p.y - 116) / 84), 0, 2);
        x += lane % 2 ? -48 : 48;
      }
      if (this.challenge.rule === "turning-wind") {
        const angle = Math.floor(this.time / 8) * Math.PI / 2;
        x += Math.cos(angle) * 48; y += Math.sin(angle) * 48;
      }
      if (this.challenge.rule === "gravity-wells") {
        const well = this.ruleZones[Math.floor(this.time / 9) % this.ruleZones.length];
        const d = distance(p, well);
        if (d > 3 && d < 180) { x += (well.x - p.x) / d * 55; y += (well.y - p.y) / d * 55; }
      }
      return { x, y };
    }

    addWarning(point, radius = 27, delay = 1, duration = 0.45) {
      if (this.hazards.length < 20) this.hazards.push({ ...point, radius, delay, duration, age: 0 });
    }

    stepCatalogueRule(dt) {
      const alive = this.players.filter((p) => p.hp > 0);
      if (!alive.length) return;
      const rule = this.challenge.rule;
      if (this.time >= this.nextHazard) {
        this.nextHazard = this.time + (rule === "ember-rain" ? 1.7 : 5.5);
        const p = alive[Math.floor(this.random() * alive.length)];
        const rescuing = !p.moving && this.players.some((q) => q.hp <= 0 && distance(p, q) <= this.reviveRadius);
        this.addWarning(rescuing ? this.randomPoint(26) : { x: p.x, y: p.y }, 26, 1.05);
      }
      if (rule === "crossfire" && this.time >= this.nextBolt) {
        this.nextBolt = this.time + 2;
        const target = alive[Math.floor(this.random() * alive.length)], east = this.random() < 0.5;
        const x = east ? 678 : 42, y = 130 + this.random() * 226;
        const d = distance({ x, y }, target) || 1;
        if (this.bolts.length < 28) this.bolts.push({ x, y, tx: target.x, ty: target.y, vx: (target.x - x) / d * 140, vy: (target.y - y) / d * 140, age: 0, delay: 0.9, life: 7 });
      }
      if (rule === "pulse-mines" && this.time >= this.nextRule) {
        this.nextRule = this.time + 3.3;
        const offset = Math.floor(this.time / 3.3) % 2;
        this.ruleZones.forEach((z, i) => { if (i % 2 === offset) this.addWarning(z, 37, 1.2, 0.55); });
      }
      if (rule === "laser-sweep" && this.time >= this.nextRule) {
        this.nextRule = this.time + 4;
        this.laser = { y: [152, 240, 326][Math.floor(this.time / 4) % 3], age: 0, delay: 1.2, duration: 0.6 };
      }
      if (this.laser) {
        this.laser.age += dt;
        if (this.laser.age >= this.laser.delay && this.laser.age < this.laser.delay + this.laser.duration)
          for (const p of alive) if (Math.abs(p.y - this.laser.y) < 13) this.catalogueHurt(p);
        if (this.laser.age >= this.laser.delay + this.laser.duration) this.laser = null;
      }
      if (rule === "rising-tide") {
        this.tideY = 345 - Math.max(0, Math.sin(this.time * Math.PI / 12)) * 90;
        for (const p of alive) if (p.y > this.tideY) this.catalogueHurt(p);
      }
      for (const h of this.hazards) {
        h.age += dt;
        if (h.age >= h.delay && !h.lit) { h.lit = true; this.burst(h.x, h.y, "#ffc473", 6); }
        if (h.age >= h.delay && h.age < h.delay + h.duration)
          for (const p of alive) if (distance(p, h) < h.radius + 7) this.catalogueHurt(p);
      }
      this.hazards = this.hazards.filter((h) => h.age < h.delay + h.duration + 0.22);
      for (const b of this.bolts) {
        b.age += dt;
        if (b.age < b.delay) continue;
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (this.arenaObstacles.some((r) => b.x > r.x && b.x < r.x + r.w && b.y > r.y && b.y < r.y + r.h)) b.life = 0;
        if (b.life > 0) for (const p of alive) if (distance(p, b) < 15 && this.catalogueHurt(p)) b.life = 0;
      }
      this.bolts = this.bolts.filter((b) => b.life > 0 && b.age < b.life && b.x > 20 && b.x < 700 && b.y > 90 && b.y < 400);
      for (const b of this.bats) {
        b.travel = (b.travel || 0) + dt;
        b.x = b.centerX + Math.sin(b.travel * b.speed + b.phase) * b.radiusX;
        b.y = b.centerY + Math.sin(b.travel * 1.25 + b.phase * 1.7) * b.radiusY;
        for (const p of alive) if (distance(p, b) < 19) this.catalogueHurt(p);
      }
    }

    catalogueHurt(p) {
      const hit = this.hurt(p, this.family === "collect-bank");
      if (hit && this.versus && this.family === "coin-heist" && p.carry) this.dropSack(p);
      else if (hit && this.family === "coin-heist" && p.carry) { p.carry = 0; this.pop("SACK LOST", p.x, p.y - 40, "#efa88e"); }
      return hit;
    }

    stepCatalogue(dt, controls, first) {
      this.stepCatalogueRule(dt);
      const alive = this.players.filter((p) => p.hp > 0), o = this.objective;
      if (!alive.length) return;
      if (this.family === "survival") o.progress = this.time;
      if (this.family === "collect-bank") {
        for (const q of this.crystals) if (q.readyAt <= this.time && q.respawnPending) { Object.assign(q, this.randomPoint(15)); q.respawnPending = false; }
        for (const p of alive) {
          for (const q of this.crystals) if (p.carry < 3 && q.readyAt <= this.time && distance(p, q) < 19) {
            p.carry++; q.readyAt = this.time + 5; q.respawnPending = true;
            this.burst(q.x, q.y, "#a8edee", 5);
          }
          if (p.carry && distance(p, this.camp) < this.camp.radius) { this.banked += p.carry; this.pop("+" + p.carry + " BANKED", p.x, p.y - 30); p.carry = 0; }
        }
        o.progress = this.banked;
      }
      if (this.family === "rune-order") {
        this.stepRunes(dt, controls, first);
        o.progress = this.completed;
      }
      if (this.family === "hill-hold" && alive.some((p) => distance(p, this.beacon) < this.beacon.radius)) o.progress += dt;
      if (this.family === "beacon-trail") {
        const angle = this.time * 0.65 + o.progress;
        const q = this.freePoint(this.beaconOrigin.x + Math.cos(angle) * 36, this.beaconOrigin.y + Math.sin(angle) * 25, 36);
        this.beacon.x = q.x; this.beacon.y = q.y;
        this.captureCharge = alive.some((p) => distance(p, this.beacon) < this.beacon.radius) ? this.captureCharge + dt : Math.max(0, this.captureCharge - dt * 0.5);
        if (this.captureCharge >= 1.5) { o.progress++; this.captureCharge = 0; this.beaconOrigin = this.randomPoint(36); this.burst(q.x, q.y, "#a9e4ee", 16); }
      }
      if (this.family === "conveyor-run" || this.family === "statue-sneak") {
        if (this.family === "statue-sneak") {
          const phase = this.time % 6;
          this.statuePhase = phase < 3.6 ? "green" : phase < 4.4 ? "amber" : "red";
          if (this.statuePhase === "red") for (const p of alive) if (p.moving || p.dash > 0) {
            this.catalogueHurt(p); p.x = this.lastGate.x; p.y = this.lastGate.y;
          }
        }
        if (alive.some((p) => p.hp > 0 && distance(p, this.gate) < this.gate.radius)) {
          o.progress++; this.burst(this.gate.x, this.gate.y, "#ffe2a1", 14);
          this.lastGate = { x: this.gate.x, y: this.gate.y };
          this.gateSide *= -1;
          this.gate = { ...this.freePoint(this.gateSide > 0 ? 628 : 92, 145 + this.random() * 185, 25), radius: 30 };
        }
      }
      if (this.family === "pressure-tiles") {
        for (const tile of this.tiles) {
          if (tile.lit) continue;
          tile.charge = alive.some((p) => distance(p, tile) < tile.radius) ? tile.charge + dt : Math.max(0, tile.charge - dt);
          if (tile.charge >= 2) { tile.lit = true; this.burst(tile.x, tile.y, "#b5e5a5", 12); }
        }
        o.progress = this.tiles.filter((tile) => tile.lit).length;
      }
      if (this.family === "meteor-catch") {
        if (this.time >= this.nextMeteor && this.meteors.length < 6) {
          this.nextMeteor = this.time + 2.2;
          this.meteors.push({ ...this.randomPoint(28), age: 0, delay: 1.8, radius: 28, resolved: false });
        }
        for (const meteor of this.meteors) {
          meteor.age += dt;
          if (!meteor.resolved && meteor.age >= meteor.delay) {
            meteor.resolved = true;
            if (alive.some((p) => distance(p, meteor) < meteor.radius + 5)) { o.progress++; this.burst(meteor.x, meteor.y, "#fff0ad", 16); this.pop("STAR CAUGHT", meteor.x, meteor.y - 25); }
            else this.pop("MISSED", meteor.x, meteor.y - 20, "#aaa4a0");
          }
        }
        this.meteors = this.meteors.filter((m) => m.age < m.delay + 0.5);
      }
      if (this.family === "color-shelter") {
        const cycle = Math.floor(this.time / 6.5), elapsed = this.time % 6.5;
        if (cycle !== this.colorCycle) {
          const previous = this.safeZones[this.safeIndex];
          if (alive.some((p) => distance(p, previous) < previous.radius)) o.progress++;
          this.colorCycle = cycle;
          this.safeIndex = (this.safeIndex + 1 + Math.floor(this.random() * 3)) % 4;
        }
        this.colorCountdown = 6.5 - elapsed;
        if (elapsed > 5.2) for (const p of alive) if (distance(p, this.safeZones[this.safeIndex]) > this.safeZones[this.safeIndex].radius) this.catalogueHurt(p);
      }
      if (this.family === "coin-heist") {
        for (const p of alive) {
          if (!p.carry && distance(p, this.vault) < this.vault.radius && controls[p.id].holdConfirm) {
            p.heistCharge += dt;
            if (p.heistCharge >= 2) { p.carry = 1; p.heistCharge = 0; this.pop("SACK TAKEN", p.x, p.y - 34); }
          } else p.heistCharge = 0;
          if (p.carry && distance(p, this.camp) < this.camp.radius) { p.carry = 0; o.progress++; this.banked++; this.pop("TREASURE DELIVERED", p.x, p.y - 34); }
        }
      }
      if (this.family === "orb-push") {
        for (const p of alive) {
          const d = distance(p, this.orb);
          if (p.moving && d < this.orb.radius + 14 && d > 0.01) {
            const dx = (this.orb.x - p.x) / d, dy = (this.orb.y - p.y) / d;
            if (dx * controls[p.id].x + dy * controls[p.id].y > 0.15) {
              this.moveActor(this.orb, dx * 100 * dt, dy * 100 * dt, 16);
              const q = { x: this.orb.x - dx * 26, y: this.orb.y - dy * 26 };
              if (this.walkable(q, 10)) { p.x = q.x; p.y = q.y; }
            }
          }
        }
        if (distance(this.orb, this.orbGoal) < this.orbGoal.radius - 5) {
          o.progress++; this.burst(this.orb.x, this.orb.y, "#e3dcff", 18);
          this.orbGoal = this.orbGoals[o.progress % this.orbGoals.length];
        }
      }
      if (this.family !== "rune-order") this.score = Math.floor(o.progress * (this.family === "survival" || this.family === "hill-hold" ? 20 : 150));
      if (o.progress >= o.target - 1e-8) {
        this.score += Math.round((this.duration - this.time) * 10) + alive.reduce((sum, p) => sum + p.hp * 25, 0);
        this.finish(true, this.game.name + " complete", this.game.goal + " The party prevailed in " + this.variant.name + ".");
      } else if (this.time >= this.duration) this.finish(false, "The challenge timed out", this.objectiveLabel() + ". " + this.game.goal);
    }

    objectiveLabel() {
      if (this.versus) {
        const leader = this.rankPlayers()[0], o = this.objective;
        return `${this.family === "survival" || this.family === "color-shelter" ? "HIGH SCORE WINS" : "RACE TO " + o.target} · ${leader.name.toUpperCase()} LEADS ${Math.floor(leader.score)}`;
      }
      const o = this.objective;
      if (!o) return this.game.goal;
      const labels = { survival: "SECONDS SURVIVED", "collect-bank": "CRYSTALS BANKED", "rune-order": "ECHOES", "hill-hold": "LANTERN SECONDS", "beacon-trail": "WISPS CAUGHT", "conveyor-run": "CROSSINGS", "pressure-tiles": "SEALS LIT", "meteor-catch": "STARS CAUGHT", "color-shelter": "SAFE PULSES", "coin-heist": "SACKS DELIVERED", "statue-sneak": "GATES REACHED", "orb-push": "MOONSTONE GOALS" };
      return `${labels[this.family]} ${Math.min(o.target, Math.floor(o.progress * 10) / 10)} / ${o.target}`;
    }

    aiTarget(p) {
      if (this.versus) return this.versusTarget(p);
      if (!this.challenge || this.family === "rune-order") return null;
      const nearest = (list) => list.reduce((best, q) => !best || distance(p, q) < distance(p, best) ? q : best, null);
      if (this.family === "collect-bank") return p.carry >= 3 ? this.camp : nearest(this.crystals.filter((q) => q.readyAt <= this.time)) || this.camp;
      if (this.family === "hill-hold" || this.family === "beacon-trail") return this.beacon;
      if (this.family === "conveyor-run") return this.gate;
      if (this.family === "statue-sneak") return this.statuePhase === "green" ? this.gate : { x: p.x, y: p.y, stop: true };
      if (this.family === "pressure-tiles") return nearest(this.tiles.filter((tile) => !tile.lit)) || this.camp;
      if (this.family === "meteor-catch") return this.meteors.find((m) => !m.resolved) || this.camp;
      if (this.family === "color-shelter") return this.safeZones[this.safeIndex];
      if (this.family === "coin-heist") return p.carry ? this.camp : { ...this.vault, confirm: true };
      if (this.family === "orb-push") {
        const next = this.navigationWaypoint(this.orb, this.orbGoal), n = distance(this.orb, next) || 1;
        const dx = (next.x - this.orb.x) / n, dy = (next.y - this.orb.y) / n;
        let behind = { x: clamp(this.orb.x - dx * 32, this.bounds.left, this.bounds.right), y: clamp(this.orb.y - dy * 32, this.bounds.top, this.bounds.bottom) };
        if (!this.walkable(behind, 11)) behind = this.freePoint(behind.x, behind.y, 11);
        const d = distance(p, this.orb) || 1;
        const alignment = ((this.orb.x - p.x) * dx + (this.orb.y - p.y) * dy) / d;
        const correction = ((this.orb.x - dx * 26 - p.x) * -dy + (this.orb.y - dy * 26 - p.y) * dx) * 0.15;
        return alignment > 0.94 && d < 42 ? { x: next.x, y: next.y, input: { x: dx - dy * correction, y: dy + dx * correction } } : { ...behind, stopRadius: 2 };
      }
      return this.camp;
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
        if (this.challenge) Object.assign(this.runes[i], this.freePoint(this.runes[i].x, this.runes[i].y, 39));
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
      if (this.versus) { this.finishVersus(); return; }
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
        family: this.family,
        arena: this.challenge?.arena,
        rule: this.challenge?.rule,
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
            if (this.challenge) Object.assign(q, this.freePoint(q.x, q.y, 14));
            q.readyAt = this.time + 0.7;
            q.respawnPending = false;
          }
        }
        p.carry = 0;
      }
      if (!p.hp && this.versus) {
        p.score = Math.max(0, p.score - 50);
        p.deaths++;
        p.respawn = 3;
        p.downed = true;
        p.reviveProgress = 0;
        this.pop("FALLEN · -50 · BACK IN 3s", p.x, p.y - 26, p.color);
      } else if (!p.hp) {
        this.pop(
          "FALLEN · STAND NEAR TO REVIVE",
          p.x,
          p.y - 26,
          p.color,
        );
        p.downed = true;
        p.respawn = 0;
        p.reviveProgress = 0;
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
          holdConfirm: confirm,
          shove: !!v.attack && !old.attack,
        };
        this.held[i] = { dodge: !!v.dodge, confirm, attack: !!v.attack };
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
        if (this.versus) p.shoveCooldown = Math.max(0, p.shoveCooldown - dt);
        p.dash = Math.max(0, p.dash - dt);
        if (p.hp <= 0) {
          p.moving = false;
          p.downed = true;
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
        let speed = p.dash > 0 ? 285 : this.family === "rune-order" ? 150 : 121;
        if (this.challenge?.rule === "frozen-ground" && this.ruleZones.some((z) => distance(p, z) < z.radius)) speed *= 0.55;
        if (this.family === "coin-heist" && p.carry) speed *= 0.7;
        let pushX = 0, pushY = 0;
        if (this.challenge && p.moving) {
          const force = this.environmentForce(p);
          pushX = force.x;
          pushY = force.y;
        }
        this.moveActor(p, ((p.dash > 0 ? p.dx : mx) * speed + pushX) * dt, ((p.dash > 0 ? p.dy : my) * speed + pushY) * dt);
      }
      if (this.versus) this.stepRivalContact(dt, controls, first);
      this.stepRevives(dt);
      if (!this.versus && this.players.every((p) => p.hp <= 0)) {
        this.finish(false, "The whole party fell", "Stand still beside a fallen ally for three seconds before the last adventurer falls.");
        return;
      }
      if (this.versus) this.stepVersus(dt, controls, first);
      else if (this.challenge) this.stepCatalogue(dt, controls, first);
      else if (this.id === "ember-dodge") this.stepEmbers(dt);
      else if (this.id === "crystal-relay") this.stepRelay(dt);
      else this.stepRunes(dt, controls, first);
      if (!this.versus && this.status === "active" && this.players.every((p) => p.hp <= 0))
        this.finish(false, "The whole party fell", "The party needs one standing adventurer to perform a rescue.");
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
          if (this.players[i].hp <= 0) continue;
          if (!controls[i].confirm) continue;
          const p = this.players[i];
          const rune = this.runes.reduce((best, r, index) => distance(p, r) < (best < 0 ? 40 : distance(p, this.runes[best])) ? index : best, -1);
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
      for (const b of this.arenaObstacles) {
        c.fillStyle = "#090e17";
        c.fillRect(b.x - 3, b.y + 5, b.w + 6, b.h);
        c.fillStyle = "#454d58";
        c.fillRect(b.x, b.y - 7, b.w, b.h + 7);
        c.fillStyle = "#667078";
        c.fillRect(b.x, b.y - 7, b.w, 7);
        c.strokeStyle = "#252f3a";
        c.lineWidth = 2;
        c.strokeRect(b.x, b.y, b.w, b.h);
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
      if (!this.challenge && this.time < this.noticeUntil)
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
        this.versus ? "ECHO RACE · ROUND " + this.round : "ECHOES " + this.completed + " / 3  ·  SEQUENCE " + this.round,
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
      if (this.versus) {
        this.text(this.players.map((p) => `${p.name.toUpperCase()} ${p.runeFinished ? "DONE" : p.sequenceIndex + "/" + this.sequence.length}`).join("   ·   "), 360, 171, "#c9c5de", 10, "center");
      }
      const total = this.versus ? 0 : this.sequence.length,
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
        this.versus ? "Your sequence is your own. Finish first for the 200-point bonus." : "Any adventurer may play the next rune.",
        360,
        334,
        "#777f91",
        10,
        "center",
      );
    }

    drawCatalogue() {
      const c = this.view.c, family = this.family, rule = this.challenge.rule;
      if (family === "conveyor-run") {
        for (let lane = 0; lane < 3; lane++) {
          c.fillStyle = lane % 2 ? "#28475d33" : "#72552d33";
          c.fillRect(52, 116 + lane * 84, 616, 84);
          for (let x = 92; x < 660; x += 96) this.text(lane % 2 ? "<<<" : ">>>", x, 154 + lane * 84, "#b5c6c266", 14, "center");
        }
      }
      if (rule === "frozen-ground") for (const zone of this.ruleZones) {
        this.circle(zone.x, zone.y, zone.radius, "#86d4ef", 0.17);
        this.circle(zone.x, zone.y, zone.radius, "#a0e2ef", 0.4, true);
        this.text("ICE", zone.x, zone.y, "#9ec9dd", 9, "center");
      }
      if (rule === "gravity-wells") {
        const zone = this.ruleZones[Math.floor(this.time / 9) % this.ruleZones.length];
        this.circle(zone.x, zone.y, 58, "#a98be5", 0.12);
        for (let i = 0; i < 3; i++) this.circle(zone.x, zone.y, 12 + ((this.time * 22 + i * 20) % 55), "#b598ee", 0.4, true);
      }
      if (rule === "turning-wind") {
        const direction = [">>>", "vvv", "<<<", "^^^"][Math.floor(this.time / 8) % 4];
        this.text("WIND " + direction, 620, 131, "#b1d5ce", 10, "center");
      }
      if (rule === "pulse-mines") for (const zone of this.ruleZones) {
        this.circle(zone.x, zone.y, 12, "#e6b085", 0.3, true);
        this.text("+", zone.x, zone.y, "#d6a78c", 14, "center");
      }
      if (rule === "rising-tide") {
        c.fillStyle = "#53b6cc35";
        c.fillRect(52, this.tideY, 616, Math.max(0, 368 - this.tideY));
        c.fillStyle = "#81d7e2";
        c.fillRect(52, this.tideY, 616, 3);
      }
      if (family === "collect-bank" || family === "coin-heist") this.drawCamp();
      if (family === "collect-bank" || (this.versus && family === "survival")) for (const q of this.crystals) if (q.readyAt <= this.time) this.drawCrystal(q.x, q.y, q.phase, 0.8);
      if (family === "rune-order") this.drawRunes();
      if (family === "hill-hold" || family === "beacon-trail") {
        const b = this.beacon, color = family === "hill-hold" ? "#f4cb81" : "#a8e6ed";
        this.circle(b.x, b.y, b.radius, color, 0.15);
        this.circle(b.x, b.y, b.radius, color, 0.9, true);
        this.view.sprite(family === "hill-hold" ? "flask_yellow" : "flask_blue", b.x, b.y, { scale: 1.5 });
        this.text(family === "hill-hold" ? (this.versus ? "HOLD ALONE · SHOVE RIVALS" : "HOLD HERE") : "FOLLOW · " + this.captureCharge.toFixed(1) + "/1.5s", b.x, b.y + 18, color, 9, "center");
      }
      if (this.versus && (family === "conveyor-run" || family === "statue-sneak")) {
        for (const gate of this.raceGates) {
          this.circle(gate.x, gate.y, gate.radius, "#ffe3a4", 0.1);
          this.circle(gate.x, gate.y, gate.radius, "#ffe3a4", 0.6, true);
          const runners = this.players.filter((p) => this.raceGates[p.gateSide > 0 ? 1 : 0] === gate);
          this.text(runners.map((p) => p.name).join(" · ") || "GATE", gate.x, gate.y - 3, "#ffe3a4", 9, "center");
          runners.forEach((p, i) => { c.fillStyle = p.color; c.fillRect(gate.x - 18 + i * 13, gate.y + 9, 9, 5); });
        }
      }
      if (family === "conveyor-run" || family === "statue-sneak") {
        if (!this.versus) {
        this.circle(this.gate.x, this.gate.y, this.gate.radius, "#ffe3a4", 0.18);
        this.circle(this.gate.x, this.gate.y, this.gate.radius, "#ffe3a4", 0.85, true);
        this.text("GOAL", this.gate.x, this.gate.y, "#ffe3a4", 10, "center");
        }
        if (family === "statue-sneak") {
          const color = { green: "#a6e3a3", amber: "#f3d082", red: "#f48f87" }[this.statuePhase];
          this.circle(360, 151, 17, color, 0.3);
          this.text(this.statuePhase === "green" ? "GREEN · MOVE" : this.statuePhase === "amber" ? "AMBER · STOP" : "RED · FREEZE", 360, 151, color, 11, "center");
        }
      }
      if (family === "pressure-tiles") for (let i = 0; i < this.tiles.length; i++) {
        const tile = this.tiles[i], color = this.versus && tile.owner !== null ? this.players[tile.owner].color : tile.lit ? "#b1e8a1" : "#c8b6eb";
        this.circle(tile.x, tile.y, tile.radius, color, tile.lit ? 0.3 : 0.12);
        this.circle(tile.x, tile.y, tile.radius, color, 0.7, true);
        this.text(this.versus && tile.owner !== null ? this.players[tile.owner].name.toUpperCase() + (tile.charge > 0 ? " · " + tile.charge.toFixed(1) : "") : tile.lit ? "LIT" : Math.min(2, tile.charge).toFixed(1) + "/2s", tile.x, tile.y, color, 10, "center");
      }
      if (family === "meteor-catch") for (const m of this.meteors) {
        if (m.resolved) continue;
        this.circle(m.x, m.y, m.radius, "#ffdf7e", 0.15);
        this.circle(m.x, m.y, m.radius, "#ffe9a4", 0.9, true);
        this.circle(m.x, m.y, m.radius * Math.min(1, m.age / m.delay), "#ffe9a4", 0.6, true);
        this.text("STAR " + Math.max(0, m.delay - m.age).toFixed(1), m.x, m.y, "#ffecb0", 9, "center");
      }
      if (family === "color-shelter") {
        for (let i = 0; i < this.safeZones.length; i++) {
          const zone = this.safeZones[i], safe = i === this.safeIndex;
          this.circle(zone.x, zone.y, zone.radius, zone.color, safe ? 0.3 : 0.08);
          this.circle(zone.x, zone.y, zone.radius, zone.color, safe ? 0.95 : 0.35, true);
          this.text(zone.name, zone.x, zone.y, zone.color, 10, "center");
        }
        this.text("SAFE: " + this.safeZones[this.safeIndex].name + " · " + this.colorCountdown.toFixed(1) + "s", 360, 145, this.safeZones[this.safeIndex].color, 12, "center");
      }
      if (family === "coin-heist") {
        this.circle(this.vault.x, this.vault.y, this.vault.radius, "#e6c67c", 0.15);
        this.view.sprite("chest_full_open_anim_f0", this.vault.x, this.vault.y, { scale: 1.6 });
        this.text("HOLD ATTACK / INTERACT · 2s", this.vault.x - 30, this.vault.y + 27, "#e7d2a2", 8, "center");
        if (this.versus) {
          this.text(this.time >= this.vaultReadyAt ? "SACK READY" : "REFILL " + Math.ceil(this.vaultReadyAt - this.time) + "s", this.vault.x, this.vault.y - 30, "#e7d2a2", 9, "center");
          for (const sack of this.droppedSacks) {
            this.circle(sack.x, sack.y, 17, "#f2d18b", 0.2);
            this.view.sprite("flask_big_yellow", sack.x, sack.y, { scale: 1.1 });
            this.text("STEAL", sack.x, sack.y + 16, "#f2d18b", 8, "center");
          }
        }
        for (const p of this.players) {
          if (p.carry) this.text("SACK", p.x, p.y - 65, "#f5d18d", 9, "center");
          if (p.heistCharge > 0) this.text(p.heistCharge.toFixed(1) + "/2s", p.x, p.y - 60, "#f5d18d", 10, "center");
        }
      }
      if (family === "orb-push") {
        this.circle(this.orbGoal.x, this.orbGoal.y, this.orbGoal.radius, "#f4d398", 0.18);
        this.circle(this.orbGoal.x, this.orbGoal.y, this.orbGoal.radius, "#f4d398", 0.85, true);
        this.text("GOAL", this.orbGoal.x, this.orbGoal.y, "#f4d398", 9, "center");
        this.circle(this.orb.x, this.orb.y + 5, 17, "#070d17", 0.5);
        this.circle(this.orb.x, this.orb.y, this.orb.radius, this.versus && this.orbOwner !== null ? this.players[this.orbOwner].color : "#b8c0df", 1);
        if (this.versus && this.orbOwner !== null) this.text(this.players[this.orbOwner].name, this.orb.x, this.orb.y - 27, this.players[this.orbOwner].color, 9, "center");
        this.circle(this.orb.x - 4, this.orb.y - 4, 7, "#f1ecff", 0.9);
      }
      this.drawEmbers();
      if (this.laser) {
        const laser = this.laser, warning = laser.age < laser.delay;
        c.save();
        if (warning) c.setLineDash([7, 7]);
        c.strokeStyle = warning ? "#f8cf86" : "#ff8877";
        c.lineWidth = warning ? 2 : 12;
        c.beginPath(); c.moveTo(52, laser.y); c.lineTo(668, laser.y); c.stroke();
        c.restore();
      }
      for (const bat of this.bats) this.view.sprite(this.view.anim("imp", "run", this.time + bat.phase), bat.x, bat.y, { scale: 1.2 });
      if (family !== "rune-order") this.text(this.objectiveLabel(), 360, 111, "#e7dab9", 12, "center");
    }

    drawPlayers() {
      const c = this.view.c;
      for (const p of [...this.players].sort((a, b) => a.y - b.y)) {
        if (p.hp <= 0) {
          if (this.versus) {
            if (this.view.drawFallenHero) this.view.drawFallenHero(p, p.x, p.y, { scale: 1.6, prefix: p.sprite });
            else this.view.sprite(this.view.anim(p.sprite, "idle", 0), p.x, p.y, { scale: 1.6, alpha: 0.45, grayscale: true, rotation: -Math.PI / 2 });
            this.text("BACK IN " + Math.max(0, p.respawn).toFixed(1) + "s", p.x, p.y - 20, "#b6bcc7", 9, "center");
            continue;
          }
          this.circle(p.x, p.y, this.reviveRadius, "#9eddb1", 0.1);
          this.circle(p.x, p.y, this.reviveRadius, "#9eddb1", 0.6, true);
          if (p.reviveProgress > 0) {
            c.save();
            c.strokeStyle = "#c2f0ac";
            c.lineWidth = 4;
            c.beginPath();
            c.arc(p.x, p.y, this.reviveRadius - 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.reviveProgress / this.reviveDuration);
            c.stroke();
            c.restore();
          }
          if (this.view.drawFallenHero) this.view.drawFallenHero(p, p.x, p.y, { scale: 1.6, prefix: p.sprite });
          else this.view.sprite("skull", p.x, p.y, { scale: 1.4, alpha: 0.65 });
          this.text(
            p.reviveProgress > 0 ? "REVIVING " + Math.floor(p.reviveProgress / this.reviveDuration * 100) + "%" : "STAND NEAR · 3s",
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
        if (this.view.drawHero) this.view.drawHero(p, p.x, p.y, { prefix: p.sprite, anim: p.moving || p.dash > 0 ? "run" : "idle", alpha, scale: 1.6, flip: p.facing < 0 });
        else this.view.sprite(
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
        if (this.family === "collect-bank" && p.carry) {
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

    drawVersusHUD() {
      const c = this.view.c, remaining = Math.max(0, Math.ceil(this.duration - this.time)), ranking = this.rankPlayers(), p1 = this.players[0];
      this.text(this.game.name.toUpperCase(), 32, 27, "#efd6a1", 20);
      this.text("VERSUS · " + this.players.map((p) => p.name.toUpperCase()).join(" vs "), 32, 49, "#a8b3c5", 10);
      this.text(`P1 ${Math.floor(p1.score)} PTS · #${ranking.indexOf(p1) + 1}/${this.players.length}`, 688, 25, p1.color, 13, "right");
      this.text(`${Math.floor(remaining / 60)}:${(remaining % 60).toString().padStart(2, "0")}`, 688, 48, remaining <= 10 ? "#f3a18e" : "#a5b7c8", 13, "right");
      this.text(this.variant.name.toUpperCase() + " · ATTACK: SHOVE · DODGE: BUMP", 360, 77, "#a5a8b5", 8, "center");
      c.fillStyle = "#26313b"; c.fillRect(32, 65, 656, 4);
      c.fillStyle = remaining <= 10 ? "#d88570" : "#d4b681"; c.fillRect(32, 65, 656 * Math.max(0, 1 - this.time / this.duration), 4);
      const width = 656 / this.players.length;
      for (const p of this.players) {
        const x = 32 + p.id * width;
        this.text(`${p.name.toUpperCase()} · #${ranking.indexOf(p) + 1}`, x, 404, p.color, 11);
        for (let i = 0; i < 3; i++) this.view.sprite(i < p.hp ? "ui_heart_full" : "ui_heart_empty", x + width - 55 + i * 13, 404, { bottom: false, scale: 1 });
        const unit = this.family === "hill-hold" || this.family === "survival" ? "s" : "";
        this.text(`${Math.floor(p.score)} PTS · ${Math.floor(p.progress * 10) / 10}${unit}/${this.goal}${p.carry ? " · CARRY " + p.carry : ""}`, x, 420, "#c4ced5", this.players.length === 3 ? 9 : 10);
        this.text(p.hp <= 0 ? `FALLEN · BACK IN ${p.respawn.toFixed(1)}s` : `DODGE ${p.dodgeCooldown > 0 ? p.dodgeCooldown.toFixed(1) + "s" : "READY"} · SHOVE ${p.shoveCooldown > 0 ? p.shoveCooldown.toFixed(1) + "s" : "READY"}`, x, 435, "#879baa", this.players.length === 3 ? 8 : 9);
      }
    }

    drawHUD() {
      if (this.versus) { this.drawVersusHUD(); return; }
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
        if (this.family !== "rune-order" || this.challenge) {
          for (let i = 0; i < 3; i++)
            this.view.sprite(
              i < p.hp ? "ui_heart_full" : "ui_heart_empty",
              x + (compact ? 168 : 155) + i * (compact ? 12 : 15),
              413,
              { bottom: false, scale: compact ? 1 : 1.2 },
            );
        }
        const info =
          this.family === "collect-bank" ? "CARRY " + p.carry + "/3 · " : this.family === "coin-heist" && p.carry ? "SACK · " : "";
        this.text(
          info +
            (p.hp <= 0
              ? "Stand nearby to revive · 3s"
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
            (this.family === "rune-order" || this.family === "coin-heist" ? " · Attack / Interact" : ""),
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
      if (this.challenge) this.drawCatalogue();
      else if (this.id === "ember-dodge") this.drawEmbers();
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
          this.versus ? "VERSUS RESULTS" : this.status === "won" ? "CHALLENGE COMPLETE" : "TRY ANOTHER RUN",
          360,
          198,
          "#efd7a2",
          17,
          "center",
        );
        this.text(this.result.title, 360, 232, "#e6e6de", 15, "center");
        this.text(
          this.versus ? this.result.ranking.map((p) => `${p.rank}. ${p.name} ${p.score}`).join(" · ") : "SCORE " + this.result.score,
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
  DungeonMinigames.catalogue = CATALOGUE;
  DungeonMinigames.families = Object.freeze(FAMILIES.map((f) => f.id));
  DungeonMinigames.arenas = Object.freeze(ARENAS.map((a) => a.id));
  DungeonMinigames.rules = Object.freeze(RULES.map((r) => r.id));
  root.DungeonMinigames = DungeonMinigames;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = DungeonMinigames;
    module.exports.DungeonMinigames = DungeonMinigames;
  }
})(globalThis);
