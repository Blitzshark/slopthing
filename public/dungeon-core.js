(function (root) {
  "use strict";
  const D =
    root.DungeonData ||
    (typeof require === "function" ? require("./dungeon-data.js") : null);
  const Gear = root.DungeonGear || (typeof require === "function" ? require("./gear.js") : null);
  const Progression = root.DungeonProgression || (typeof require === "function" ? require("./progression.js") : null);
  const Campaigns = root.DungeonCampaigns || (typeof require === "function" ? require("./campaigns.js") : null);
  const Hallway = root.DungeonHallway || (typeof require === "function" ? require("./hallway.js") : null);
  const TAU = Math.PI * 2;
  const MAX_GEAR_LEVEL = 1000, MAX_ITEM_MULTIPLIER = 300;
  const MAX_ENEMY_HP = 1000000, MAX_COINS = 999999;
  const REVIVE_SECONDS = 3, REVIVE_RANGE = 1.1;
  const ARMY_LIFETIME = 40, PASSIVE_SUMMON_IDLE_LIFETIME = 10;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const copy = (value) => JSON.parse(JSON.stringify(value));
  const finite = (v, fallback) => (Number.isFinite(+v) ? +v : fallback);
  const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  function profile(raw) {
    let r = raw || {};
    if (typeof r === "string") {
      try {
        r = JSON.parse(r);
      } catch (_) {
        r = {};
      }
    }
    if (!r || typeof r !== "object" || Array.isArray(r)) r = {};
    if (Progression) r = Progression.migrateProfile(r);
    const p = {
      version: 1,
      embers: clamp(Math.floor(finite(r.embers, 0)), 0, 1000000000),
      upgrades: {},
      stats: {},
      selectedClass: D.classes[r.selectedClass] ? r.selectedClass : "knight",
    };
    Object.keys(D.upgrades).forEach((k) => {
      p.upgrades[k] = clamp(
        Math.floor(finite(r.upgrades && r.upgrades[k], 0)),
        0,
        D.upgrades[k].max,
      );
    });
    ["runs", "wins", "kills", "bestFloor"].forEach((k) => {
      p.stats[k] = clamp(
        Math.floor(finite(r.stats && r.stats[k], 0)),
        0,
        9999999,
      );
    });
    if (Progression) Object.assign(p, Progression.normalizeProfile(r));
    if (Campaigns) { const campaigns = Campaigns.normalize(r); p.unlockedCampaigns = campaigns.unlockedCampaigns; p.completedCampaigns = campaigns.completedCampaigns; }
    return p;
  }
  function purchaseUpgrade(raw, id) {
    const p = profile(raw),
      u = D.upgrades[id];
    if (!u || p.upgrades[id] >= u.max) return null;
    const price = D.upgradeCost(id, p.upgrades[id]);
    if (p.embers < price) return null;
    p.embers -= price;
    p.upgrades[id]++;
    return p;
  }
  function normalizeParty(options = {}, classId = "knight") {
    options = options && typeof options === "object" ? options : {};
    const first = D.classes[classId] ? classId : "knight";
    const requested = Array.isArray(options.party)
      ? (options.party.length ? options.party.slice(0, 3) : [{ classId: first, controller: "human" }])
      : [{ classId: first, controller: "human" }, ...(options.coop ? [{ classId: options.class2 || "rogue", controller: options.partnerMode === "ai" ? "ai" : "human" }] : [])];
    let humans = 0;
    return requested.map((raw, index) => {
      const member = raw && typeof raw === "object" ? raw : {};
      const fallback = [first, "rogue", "arcanist"][index];
      const controller = index === 0 || (member.controller === "human" && humans < 2) ? "human" : "ai";
      if (controller === "human") humans++;
      return { classId: D.classes[member.classId] ? member.classId : fallback, controller,
        raceId: Progression && Progression.races[member.raceId] ? member.raceId : "human",
        powerId: Progression && Progression.powers[member.powerId] ? member.powerId : "none" };
    });
  }
  class Game {
    constructor(meta, classId, seed, options = {}) {
      options = options && typeof options === "object" ? options : {};
      this.profile = profile(meta);
      this.party = normalizeParty(options, classId);
      this.party.forEach((member, i) => {
        const requested = options.party && options.party[i];
        if (!requested || !requested.powerId) member.powerId = this.profile.selectedPower || "none";
        if (!requested || !requested.raceId) member.raceId = this.profile.selectedRace || "human";
        if (!this.profile.powers || !this.profile.powers.includes(member.powerId)) member.powerId = "none";
        if (!this.profile.races || !this.profile.races.includes(member.raceId)) member.raceId = "human";
      });
      this.campaignId = Campaigns && Campaigns.canPlay(this.profile, options.campaignId || "heartfire") ? options.campaignId || "heartfire" : "heartfire";
      this.campaign = Campaigns ? Campaigns.get(this.campaignId) : null;
      this.chapterIndex = 0;
      this.classId = this.party[0].classId;
      this.profile.selectedClass = this.classId;
      this.seed = finite(seed, Date.now()) >>> 0 || 7919;
      this.rng = this.seed;
      this.uid = 0;
      this.mode = ["arena", "hallway"].includes(options.mode) ? options.mode : "adventure";
      this.coop = this.party.length > 1;
      this.partnerMode = this.party[1] && this.party[1].controller === "ai" ? "ai" : "human";
      this.story = { choices: {}, seen: [] };
      this.arena = null;
      this.hallway = null;
      this.expedition =
        this.mode === "adventure"
          ? copy(this.pick(Object.values(D.expeditions)))
          : this.mode === "hallway" ? {
              id: "hallway", name: "The Long Descent",
              description: "A winding passage, changing patrols, and a raid checkpoint every fourth depth.",
            } : {
              id: "arena",
              name: "The Crucible",
              description:
                "An endless gauntlet: defeat three to five minibosses, then a colossal raid. Each cycle grows stronger and yields better equipment.",
            };
      this.floorIndex = this.mode === "adventure" && this.campaign ? this.campaign.realmOrder[0] : 0;
      this.status = "active";
      this.elapsed = 0;
      this.kills = 0;
      this.seals = { puzzle: false, miniboss: false };
      this.events = [];
      this.projectiles = [];
      this.hazards = [];
      this.effects = [];
      this.abilities = []; this.pickups = []; this.summons = []; this.deaths = []; this.cinematic = null; this.encounter = null;
      this.drops = [];
      this.enemies = [];
      this.rooms = [];
      this._settled = false;
      this._accumulator = 0;
      this._transitionCooldown = 0;
      const cls = D.classes[this.classId];
      const startingWeapon = this.makeItem("weapon", cls.weapon, "common", 1);
      this.p = {
        x: 17,
        y: 17,
        hp: cls.hp,
        maxHp: cls.hp,
        stamina: 100,
        maxStamina: 100,
        coins: 24,
        level: 1,
        xp: 0,
        nextXp: 45,
        potions: 3,
        maxPotions: 5,
        classId: this.classId,
        raceId: this.party[0].raceId, powerId: this.party[0].powerId,
        raceCooldown: 0, rallyTime: 0, wardTime: 0, wardHp: 0, personalKills: 0,
        autoEquipOnPickup: false,
        controller: "human",
        weaponId: cls.weapon,
        inventory: [startingWeapon],
        equipped: { weapon: startingWeapon.id, armor: null, charm: null },
        facing: -Math.PI / 2,
        attackCooldown: 0,
        skillCooldown: 0,
        dodgeCooldown: 0,
        dodgeTime: 0,
        iframes: 0,
        guardTime: 0,
        anim: "idle",
        attackTime: 0,
        chargeTime: 0,
        chargeAngle: 0,
        chargeDash: 0,
        chargeRemaining: 0,
        chargeHitIds: [],
        downed: false, reviveProgress: 0, beingRevived: false,
      };
      this.p.playerIndex = 0;
      this.players = [this.p];
      this._stats();
      this.p.hp = this.p.maxHp;
      for (let index = 1; index < this.party.length; index++) {
        const member = this.party[index], cls = D.classes[member.classId], ally = copy(this.p), weapon = this.makeItem("weapon", cls.weapon, "common", 1);
        Object.assign(ally, { playerIndex: index, controller: member.controller, classId: cls.id, raceId: member.raceId, powerId: member.powerId, personalKills: 0, autoEquipOnPickup: false, hp: cls.hp, maxHp: cls.hp, x: 17 + index * 1.2, inventory: [weapon], weaponId: cls.weapon, equipped: { weapon: weapon.id, armor: null, charm: null }, stats: null });
        this.players.push(ally);
        this._withPlayer(index, () => { this._stats(); this.p.hp = this.p.maxHp; });
      }
      if (this.mode === "arena") {
        this.arena = { version: 3, wave: 1, cycle: 1, round: 1, cycleStartWave: 1,
          limit: 0, waiting: false, modifier: null, bossKind: null, defeated: [], order: [],
          stage: "miniboss", raidId: null, clearedWaves: 0, rewardedWave: 0, bankedEmbers: 0, nextIn: 0 };
        this._planArenaCycle();
        this._startArenaWave();
      } else if (this.mode === "hallway" && Hallway) {
        this.hallway = { version: 1, depth: 1, seed: this.seed, clearedDepths: 0, bankedEmbers: 0,
          checkpoint: false, raidId: null, bossStarted: false, batches: [], events: [], objective: "" };
        this._startHallway();
      } else {
        this._generateFloor();
        this._enter("entrance");
        this.notice(D.floors[this.floorIndex].intro);
      }
    }
    get humanCount() { return this.players.filter(p => p.controller === "human").length; }
    _withPlayer(index, fn) {
      const previous = this.p,
        stats = this.stats;
      const player = this.players[index];
      if (!player) return false;
      this.p = player;
      this.stats = player.stats || stats;
      try {
        return fn(player);
      } finally {
        this.p = previous;
        this.stats = previous.stats || stats;
      }
    }
    livingPlayers() {
      return this.players.filter((p) => p.hp > 0);
    }
    playerStats(index = 0) {
      return this.players[index] ? this.players[index].stats : null;
    }
    _nearestPlayer(entity) {
      return (
        this.livingPlayers().sort(
          (a, b) => dist(a, entity) - dist(b, entity),
        )[0] || this.players[0]
      );
    }
    random() {
      let t = (this.rng = (this.rng + 0x6d2b79f5) >>> 0);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    rand(a, b) {
      return a + Math.floor(this.random() * (b - a + 1));
    }
    pick(a) {
      return a[Math.floor(this.random() * a.length)];
    }
    id(prefix) {
      return prefix + "-" + ++this.uid;
    }
    notice(text) {
      this.events.push({ type: "notice", text });
    }
    makeItem(kind, baseId, rarity, level) {
      const source =
        kind === "weapon" ? D.weapons : kind === "armor" ? D.armor : D.charms;
      const base = source[baseId] || source[Object.keys(source)[0]];
      rarity = D.rarities[rarity] ? rarity : "common";
      level =
        level ||
        (this.mode === "arena" ? this.arena ? this.arena.wave : 1 : this.mode === "hallway" ? this.hallway ? this.hallway.depth : 1 : this.chapterIndex + 1);
      level = clamp(Math.floor(finite(level, 1)), 1, MAX_GEAR_LEVEL);
      if (base.rarity === "rare" && ["common", "uncommon"].includes(rarity)) rarity = "rare";
      const mult = Math.min(MAX_ITEM_MULTIPLIER, D.rarities[rarity].multiplier * (1 + (level - 1) * 0.16));
      const item = {
        id: this.id("item"),
        kind,
        baseId: base.id,
        name: base.name,
        sprite: base.sprite,
        rarity,
        level,
        description: base.description,
        power:
          kind === "weapon"
            ? Math.round(base.damage * mult)
            : Math.round(
                (base.hp ||
                  base.damage * 100 ||
                  base.speed * 20 ||
                  base.crit * 100 ||
                  10) * mult,
              ),
        multiplier: mult,
      };
      if (Gear) item.passives = Gear.passives(item, D);
      return item;
    }
    rollItem(quality) {
      const roll =
        this.random() +
        (quality || 0) +
        (this.mode === "arena" ? this.arena.wave - 1 : this.mode === "hallway" ? Math.min(8, this.hallway.depth - 1) : this.floorIndex) * 0.1 +
        (this.expedition.quality || 0) +
        (this.story.choices.bargain === "cursed" ? 0.16 : 0);
      const rarity =
        roll > 1.1
          ? "epic"
          : roll > 0.82
            ? "rare"
            : roll > 0.43
              ? "uncommon"
              : "common";
      const kind = this.pick(["weapon", "weapon", "armor", "charm"]);
      const source =
        kind === "weapon" ? D.weapons : kind === "armor" ? D.armor : D.charms;
      return this.makeItem(kind, this.pick(Object.keys(source)), rarity);
    }
    equippedItem(kind, index) {
      const p = index === undefined ? this.p : this.players[index];
      return p
        ? p.inventory.find((i) => i.id === p.equipped[kind]) || null
        : null;
    }
    weapon(index) {
      const p = index === undefined ? this.p : this.players[index];
      return D.weapons[p && p.weaponId] || D.weapons.iron_sword;
    }
    ability(index) { const p = index === undefined ? this.p : this.players[index]; return D.weaponAbilities[p && p.weaponId] || null; }
    _stats() {
      if (
        this.players &&
        this.players.length > 1 &&
        this.p === this.players[0] &&
        !this._computingStats
      ) {
        this._computingStats = true;
        try {
          this.players.forEach((_, i) =>
            this._withPlayer(i, () => this._stats()),
          );
        } finally {
          this._computingStats = false;
        }
        return;
      }
      const p = this.p,
        cls = D.classes[p.classId];
      const stats = {
        hp: cls.hp + this.profile.upgrades.vitality * 8 + (p.level - 1) * 6,
        defense: p.classId === "knight" ? 0.06 : 0,
        damage: 1 + (p.classId === "arcanist" ? .08 : 0) + this.profile.upgrades.force * 0.05 + (p.level - 1) * 0.07,
        speed: cls.speed,
        crit: p.classId === "rogue" ? .11 : .05,
        gold: 1,
        stamina: 100, lifesteal: p.classId === "necromancer" ? .03 : 0,
        thorns: 0, onKillHeal: 0,
      };
      if (Progression) {
        const bonus = Progression.bonuses(p.raceId, p.powerId);
        Object.keys(bonus).forEach(k => { stats[k] = (stats[k] || 0) + bonus[k]; });
      }
      stats.effects = Gear ? Gear.equippedEffects(p, D) : {};
      stats.lifesteal += stats.effects.lifesteal || 0;
      stats.onKillHeal += stats.effects.killHeal || 0;
      ["armor", "charm"].forEach((kind) => {
        const item = this.equippedItem(kind);
        if (!item) return;
        const base = (kind === "armor" ? D.armor : D.charms)[item.baseId],
          m = item.multiplier || 1;
        ["hp", "defense", "damage", "speed", "crit", "gold", "stamina"].forEach(
          (k) => {
            stats[k] += (base[k] || 0) * m;
          },
        );
      });
      if (this.story.choices.oath === "rescue") {
        stats.hp += 12;
        stats.speed += 0.25;
      }
      if (this.story.choices.oath === "focus") stats.damage *= 1.15;
      stats.gold += this.expedition.goldBonus || 0;
      // Long arena runs keep improving equipment without overflowing movement,
      // resource bars, critical chance, or the save format's finite bounds.
      for (const [key, low, high] of [["hp", 1, 10000], ["damage", .1, 30],
        ["defense", 0, .55], ["speed", 1, 9], ["crit", 0, .8],
        ["gold", 1, 10], ["stamina", 1, 1000], ["lifesteal", 0, .2]])
        stats[key] = clamp(finite(stats[key], low), low, high);
      this.stats = stats;
      p.stats = stats;
      p.maxHp = Math.round(stats.hp);
      p.maxStamina = Math.round(stats.stamina);
      p.hp = Math.min(p.hp, p.maxHp);
      p.abilityCooldown = p.skillCooldown;
      p.stamina = Math.min(p.stamina, p.maxStamina);
    }
    equip(id, index = 0) {
      return this._withPlayer(index, () => this._equip(id));
    }
    _equip(id) {
      const item =
        typeof id === "number"
          ? this.p.inventory[id]
          : this.p.inventory.find((i) => i.id === id);
      if (!item || this.status !== "active" || this.p.hp <= 0) return false;
      this.p.equipped[item.kind] = item.id;
      if (item.kind === "weapon") this.p.weaponId = item.baseId;
      this._stats();
      this.notice("Equipped " + item.name + ".");
      this.events.push({ type: "equip", item });
      return true;
    }
    equipBest(index = 0) {
      return this._withPlayer(index, () => {
        if (!Gear || this.status !== "active" || this.p.hp <= 0 || this.p.attackTime > 0 || this.p.dodgeTime > 0 || this.p.chargeTime > 0 || this.p.chargeDash > 0) return false;
        const p = this.p, best = Gear.bestEquipment(p.inventory, p, D);
        let changed = false;
        for (const kind of ["weapon", "armor", "charm"]) {
          const item = best[kind];
          if (item && p.equipped[kind] !== item.id) { p.equipped[kind] = item.id; if (kind === "weapon") p.weaponId = item.baseId; changed = true; }
        }
        if (changed) { this._stats(); this.events.push({ type: "equipbest", playerIndex: p.playerIndex }); }
        return changed;
      });
    }
    setAutoEquipOnPickup(enabled, index = 0) {
      const player = this.players[index]; if (!player) return false;
      player.autoEquipOnPickup = !!enabled; return true;
    }
    raceAbility(index = 0) {
      const p = this.players[index]; return p ? D.raceAbilities[p.classId] || null : null;
    }
    useRaceAbility(index = 0) {
      return this._withPlayer(index, () => {
        const p = this.p, a = this.raceAbility(index);
        if (!a || this.status !== "active" || this.cinematic || this.encounter || p.hp <= 0 || p.raceCooldown > 0) return false;
        if (a.kind === "pickpocket") {
          const bodies = this.enemies.filter(e => e.dead && !e.pickpocketed && dist(e, p) <= a.radius);
          if (!bodies.length) { this.notice("No unsearched bodies nearby."); return false; }
          for (let i = 0; i < bodies.length; i++) {
            const body = bodies[i]; body.pickpocketed = true;
            const amount = body.boss ? 28 : body.miniboss ? 15 : this.rand(3, 7);
            p.coins = Math.min(MAX_COINS, p.coins + amount);
            this.effect("damage", body.x, body.y - 1, 0, .8, { text: "+" + amount + " gold", color: "#edcf7e" });
            if (p.inventory.length < 36 && (i === 0 || this.random() < .2)) {
              const item = this.rollItem(.05); p.inventory.push(item);
              this.events.push({ type: "item", item, x: body.x, y: body.y, playerIndex: index });
              this.pickups.push({ id: this.id("pickup"), kind: "item", item, sprite: item.sprite, fromX: body.x, fromY: body.y, x: body.x, y: body.y, toPlayer: index, time: 0, duration: .45, progress: 0 });
            }
          }
          if (p.autoEquipOnPickup) this.equipBest(index);
        } else if (a.kind === "defensive_rally") {
          for (const ally of this.livingPlayers()) if (dist(ally, p) <= a.radius) { ally.rallyTime = a.duration; this.effect("guard", ally.x, ally.y, 1.5, a.duration, { followPlayer: ally.playerIndex, color: "#dfc98d" }); }
        } else if (a.kind === "arcane_ward") {
          p.wardHp = a.absorb; p.wardTime = a.duration; p.stamina = Math.min(p.maxStamina, p.stamina + 30);
          this.effect("guard", p.x, p.y, 1.8, a.duration, { followPlayer: index, color: "#baacff" });
        } else if (a.kind === "soul_harvest") {
          let count = 0;
          for (const enemy of this.enemies) if (enemy.hp > 0 && dist(enemy, p) <= a.radius && this._lineOfSight(p, enemy)) { this._hitEnemy(enemy, a.damage * this.stats.damage); count++; }
          p.hp = Math.min(p.maxHp, p.hp + count * 3);
          this.effect("nova", p.x, p.y, a.radius, .7, { color: "#8ee5a1", ownerIndex: index });
        }
        p.raceCooldown = a.cooldown;
        this.events.push({ type: "raceability", ability: a.kind, playerIndex: index }); return true;
      });
    }
    salvageValue(item) {
      if (!item || !["weapon", "armor", "charm"].includes(item.kind)) return 0;
      const tier = { common: 1, uncommon: 1.25, rare: 1.7, epic: 2.2 }[item.rarity] || 1;
      return Math.max(2, Math.round((3 + finite(item.level, 1) * 2 + finite(item.power, 0) * .1) * tier));
    }
    salvageItem(id, index = 0) {
      return this._withPlayer(index, () => {
        const p = this.p, item = p.inventory.find(candidate => candidate.id === id);
        if (!item || this.status !== "active" || p.hp <= 0 || p.equipped[item.kind] === item.id) return false;
        if (item.kind === "weapon" && p.inventory.filter(candidate => candidate.kind === "weapon").length <= 1) return false;
        const gold = this.salvageValue(item);
        p.inventory.splice(p.inventory.indexOf(item), 1);
        p.coins = Math.min(MAX_COINS, p.coins + gold);
        this.events.push({ type: "salvage", playerIndex: index, item, gold, x: p.x, y: p.y });
        return gold;
      });
    }
    salvageAll(index = 0) {
      const p = this.players[index];
      const result = { count: 0, gold: 0 };
      if (!p) return result;
      const items = p.inventory.filter(item => p.equipped[item.kind] !== item.id && ["common", "uncommon"].includes(item.rarity));
      for (const item of items) {
        const gold = this.salvageItem(item.id, index);
        if (gold) { result.count++; result.gold += gold; }
      }
      if (result.count) this.notice("Salvaged " + result.count + " items for " + result.gold + " gold.");
      return result;
    }
    _startHallway() {
      const h = this.hallway, plan = Hallway.generatePlan(h.seed, h.depth);
      this.floorIndex = plan.floorIndex;
      this.chapterIndex = 0;
      Object.assign(h, { checkpoint: plan.checkpoint, raidId: plan.raidId, bossStarted: false,
        batches: plan.batches, events: plan.events, batchesCleared: 0, event: null });
      const r = { id: "hallway", type: "hallway", name: plan.name, mapX: 0, mapY: -h.depth,
        w: plan.w, h: plan.h, tiles: plan.tiles, theme: plan.theme, variant: h.depth % 5,
        exits: [], fixtures: [], discovered: true, visited: false, entered: false, cleared: false,
        enemies: [], drops: [], offers: [], pendingSpawns: [], encounterClock: 0, terrain: [], fractures: [] };
      for (const b of h.batches) {
        const cells = r.tiles[Math.floor(b.gateY)].map((t, x) => t === 0 ? x : -1).filter(x => x >= 0);
        r.fixtures.push({ id: b.id, kind: "hallwayGate", x: (cells[0] + cells[cells.length - 1] + 1) / 2,
          y: b.gateY, cells, locked: true, label: "Patrol gate" });
      }
      for (const deco of plan.decoration) r.fixtures.push({ ...deco, id: this.id("deco"), kind: "decoration", solid: false });
      const sprites = { ambush: "skull", supply_cart: "chest_full_open_anim_f0", crumbling_floor: "skull", timed_bridge: "column", rune_door: "column", fountain: "flask_big_blue" };
      for (const e of h.events) {
        if (e.kind === "trader") {
          r.fixtures.push({ id: e.id, kind: "merchant", eventId: e.id, x: e.x, y: e.y, label: "Lantern trader" });
          for (let i = 0; i < 3; i++) {
            const item = this.rollItem(.2);
            r.offers.push({ id: this.id("offer"), item, price: Math.min(10000, Math.round((22 + Math.min(h.depth, 100) * 6) * D.rarities[item.rarity].value)), sold: false });
          }
          r.offers.push({ id: this.id("offer"), kind: "potion", name: "Healing Draught", price: 18 + Math.min(h.depth, 100) * 3, sold: false });
        } else if (e.kind === "rune_door") {
          r.fixtures.push({ id: e.id, kind: "hallwayEvent", eventId: e.id, x: e.x + (e.side === "left" ? 1.8 : -1.8), y: e.y,
            sprite: "skull", label: "Read the rune order" });
          for (let i = 0; i < 3; i++) r.fixtures.push({ id: e.id + "-rune-" + i, kind: "hallwayEvent", eventId: e.id,
            runeIndex: i, x: e.x, y: e.y + (i - 1) * 1.8, sprite: "column", lit: false, label: Hallway.symbols[i] + " rune" });
        } else r.fixtures.push({ id: e.id, kind: "hallwayEvent", eventId: e.id, x: e.x, y: e.y, sprite: sprites[e.kind], label: e.title, used: false });
      }
      this.room = null; this.enemies = []; this.drops = [];
      this.rooms = [r];
      this.seals = { puzzle: true, miniboss: true };
      this._enter("hallway");
      this.players.forEach((p, i) => { p.x = plan.start.x + (i - (this.players.length - 1) / 2) * 1.2; p.y = plan.start.y; });
      this._repairActors(true);
      this._hallwayObjective();
      this.events.push({ type: "hallway", depth: h.depth, checkpoint: h.checkpoint, raidId: h.raidId });
      this.notice("Depth " + h.depth + ". Follow the passage north. Defeat each patrol to open its gate.");
    }
    _hallwayObjective() {
      const h = this.hallway;
      if (!h) return "";
      h.batchesCleared = h.batches.filter(b => b.state === "cleared").length;
      const active = h.batches.find(b => b.state === "active"), enemies = this.enemies.filter(e => e.hp > 0).length;
      h.objective = this.room.cleared ? "Depth cleared · Take the north stairs" :
        active ? "Patrol " + (h.batches.indexOf(active) + 1) + "/5 · " + enemies + " enemies remaining" :
        h.batchesCleared < 5 ? "Head north · Patrols cleared " + h.batchesCleared + "/5" :
        h.bossStarted ? "Defeat " + D.raids[h.raidId].name : "Enter the north checkpoint chamber";
      return h.objective;
    }
    _spawnHallwayBatch(batch) {
      const h = this.hallway;
      batch.state = "active";
      for (let i = 0; i < batch.kinds.length; i++) {
        const enemy = this._spawn(batch.kinds[i], batch.x + (i % 3 - 1) * 1.7, batch.y - 1.5 + Math.floor(i / 3) * 1.7,
          { scale: Math.min(10000, 1 + (h.depth - 1) * .16 + h.batches.indexOf(batch) * .045) });
        enemy.damageMultiplier = Math.min(8, 1 + (h.depth - 1) * .06 + h.batches.indexOf(batch) * .025);
        enemy.hallwayBatch = batch.id;
        enemy.cooldown = Math.max(1.1, enemy.cooldown);
        this.effect("poof", enemy.x, enemy.y, 1, .6, { color: D.enemies[enemy.kind].color });
      }
      this.events.push({ type: "hallwaypatrol", depth: h.depth, patrol: h.batches.indexOf(batch) + 1, count: batch.kinds.length });
      this._hallwayObjective();
    }
    _tickHallway(dt) {
      if (this.mode !== "hallway" || !this.hallway || this.status !== "active") return;
      const h = this.hallway;
      if (this.room.cleared) { this._hallwayObjective(); return; }
      for (const event of h.events) {
        if (event.state === "active" && event.kind === "crumbling_floor") {
          event.ttl = Math.max(0, event.ttl - dt);
          if (event.ttl === 0) this._finishHallwayEvent(event);
        }
        if (event.state !== "ready") continue;
        const player = this.livingPlayers().find(p => dist(p, event) < 3.4);
        if (!player) continue;
        if (event.kind === "ambush") this._beginHallwayEncounter(event, player.playerIndex);
        if (event.kind === "crumbling_floor") {
          event.state = "active"; event.ttl = 7; h.event = event.id;
          const source = { id: event.id, damageMultiplier: 1 };
          this._hazard(source, event.x, event.y, 2.1, 1.5, Math.min(65, 12 + h.depth * 2), "quake", 5);
          this.room.fractures.push({ x: event.x, y: event.y, radius: 2.1, ttl: 6.5, duration: 5, warning: true, active: false });
          this.notice("The floor is falling away. Return to the passage!");
          this.events.push({ type: "hallwayevent", event: copy(event) });
        }
        if (this.encounter) return;
      }
      if (!h.batches.some(b => b.state === "active")) {
        const next = h.batches.find(b => b.state === "pending");
        if (next && this.livingPlayers().some(p => p.y <= next.triggerY)) this._spawnHallwayBatch(next);
      }
      if (h.checkpoint && h.batches.every(b => b.state === "cleared") && !h.bossStarted && this.livingPlayers().some(p => p.y < 12)) {
        h.bossStarted = true;
        const raid = D.raids[h.raidId], boss = this._spawn(raid.kind, 13.5, 6.5,
          { boss: true, raid: true, raidId: raid.id, scale: Math.min(10000, 1 + (h.depth / 4 - 1) * .24) });
        boss.damageMultiplier = Math.min(8, 1.1 + h.depth * .045);
        this.events.push({ type: "boss", name: raid.name });
        this._cinematic("intro", boss, raid.name, 2.2);
      }
      this._hallwayObjective();
    }
    _clearHallway() {
      const h = this.hallway, r = this.room;
      if (this.status !== "active" || r.cleared || this.cinematic || this.encounter ||
        this.enemies.some(e => e.hp > 0) || r.pendingSpawns.length) return;
      const active = h.batches.find(b => b.state === "active");
      if (active) {
        active.state = "cleared";
        const gate = r.fixtures.find(f => f.id === active.id);
        if (gate) gate.locked = false;
        this._flowCache = {};
        this.notice("Patrol defeated. The next gate is open.");
        this.events.push({ type: "hallwaypatrolclear", depth: h.depth, patrol: h.batches.indexOf(active) + 1 });
      }
      if (h.batches.some(b => b.state !== "cleared") || (h.checkpoint && !h.bossStarted)) { this._hallwayObjective(); return; }
      r.cleared = true;
      this.projectiles = []; this.hazards = []; r.fractures = [];
      h.events.filter(e => e.state === "active").forEach(e => this._finishHallwayEvent(e));
      h.clearedDepths = h.depth;
      const embers = Math.min(1000000000 - this.profile.embers, 10 + Math.min(h.depth, 1000) * 3 + (h.checkpoint ? 40 : 0));
      this.profile.embers += embers;
      h.bankedEmbers = Math.min(1000000000, h.bankedEmbers + embers);
      this.profile.stats.bestFloor = Math.max(this.profile.stats.bestFloor, h.depth);
      r.fixtures.push({ id: this.id("stairs"), kind: "stairs", x: 13.5, y: 5.5, label: "Descend to depth " + (h.depth + 1) });
      for (const p of this.livingPlayers()) {
        p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * (h.checkpoint ? .3 : .12)));
        if (h.checkpoint) p.potions = Math.min(p.maxPotions, p.potions + 1);
      }
      if (h.checkpoint) this._hallwayLoot(13.5, 7.5, .65);
      this._hallwayObjective();
      this.notice("Depth " + h.depth + " cleared. " + embers + " embers banked. The north stairs lead down.");
      this.events.push({ type: "hallwayclear", depth: h.depth, checkpoint: h.checkpoint, embers });
    }
    _hallwayLoot(x, y, quality = .2) {
      const item = this.rollItem(quality);
      this.drops.push({ id: this.id("drop"), kind: "item", x, y, item });
      this.events.push({ type: "chest", x, y });
      return item;
    }
    _finishHallwayEvent(event) {
      event.state = "resolved"; event.ttl = 0;
      if (this.hallway.event === event.id) this.hallway.event = null;
      this.room.fixtures.filter(f => f.eventId === event.id).forEach(f => { f.used = true; });
    }
    _beginHallwayEncounter(event, index) {
      if (this.encounter || this.cinematic || this.room.cleared || event.state !== "ready") return false;
      event.state = "active"; this.hallway.event = event.id;
      this.encounter = { id: this.id("encounter"), kind: event.kind, title: event.kind === "timed_bridge" ? "Cross the falling bridge" : "A hidden patrol attacks",
        ttl: event.kind === "timed_bridge" ? 4 : 3, maxTtl: event.kind === "timed_bridge" ? 4 : 3,
        playerIndex: index, hallwayEventId: event.id, resolved: false };
      this.events.push(Object.assign({ type: "encounter" }, this.encounter));
      return true;
    }
    _resolveHallwayEncounter(encounter, success, index) {
      const event = this.hallway.events.find(e => e.id === encounter.hallwayEventId), p = this.players[index];
      if (!event || !p) return false;
      this._finishHallwayEvent(event);
      if (success) {
        p.iframes = Math.max(p.iframes, 1); p.ambushBuffTime = 6;
        p.coins = Math.min(MAX_COINS, p.coins + 12 + Math.min(this.hallway.depth, 100) * 3);
        this._hallwayLoot(event.x, event.y + .5, event.kind === "timed_bridge" ? .35 : .15);
        this.notice(event.kind === "timed_bridge" ? "You reached the cache before the bridge fell." : "The patrol lost its opening. Its cache is yours.");
      } else if (event.kind === "timed_bridge") {
        this._hurt(Math.min(70, 12 + this.hallway.depth * 2), event.x, event.y, index);
        this.notice("The bridge collapsed. The main passage is still open.");
      } else {
        for (let i = 0; i < 2; i++) {
          const e = this._spawn(D.floors[this.floorIndex].enemies[i % D.floors[this.floorIndex].enemies.length], p.x + (i ? 2 : -2), p.y,
            { scale: Math.min(10000, 1 + this.hallway.depth * .16) });
          e.damageMultiplier = Math.min(8, 1 + this.hallway.depth * .06);
        }
        this.notice("Two hidden guards join the fight.");
      }
      this.encounter = null;
      this.events.push({ type: "encounterresult", success: !!success, playerIndex: index });
      return true;
    }
    _interactHallwayEvent(f) {
      const event = this.hallway.events.find(e => e.id === f.eventId), p = this.p;
      if (!event) return false;
      if (event.state === "resolved") { this.notice("This cache has been searched."); return false; }
      if (event.kind === "timed_bridge" || event.kind === "ambush") return this._beginHallwayEncounter(event, p.playerIndex);
      if (event.kind === "rune_door") {
        if (!Number.isInteger(f.runeIndex)) {
          this.events.push({ type: "paper", title: "The Rune Cache", text: "Touch the three seals in this order. A wrong seal resets the lock.",
            sequence: event.order.map(i => Hallway.symbols[i]), playerIndex: p.playerIndex });
        } else if (event.order[event.progress] === f.runeIndex) {
          f.lit = true; event.progress++;
          this.effect("spark", f.x, f.y, 1, .5);
          if (event.progress === 3) { this._finishHallwayEvent(event); this._hallwayLoot(event.x, event.y, .45); this.notice("The rune cache opens."); }
          else this.notice("Seal " + event.progress + "/3.");
        } else {
          event.progress = 0;
          this.room.fixtures.filter(v => v.eventId === event.id).forEach(v => { v.lit = false; });
          this.notice("The rune lock resets. Read the stone beside the seals.");
        }
        return true;
      }
      if (event.kind === "supply_cart") {
        p.coins = Math.min(MAX_COINS, p.coins + 20 + Math.min(this.hallway.depth, 100) * 4);
        p.potions = Math.min(p.maxPotions, p.potions + 1);
        this._hallwayLoot(event.x, event.y + .6, .2);
        this.notice("The cart holds gold, equipment, and a healing draught.");
      } else if (event.kind === "fountain") {
        for (const ally of this.livingPlayers()) ally.hp = Math.min(ally.maxHp, ally.hp + Math.round(ally.maxHp * .35));
        if (event.roll < .4 && !this.room.cleared) {
          const kind = D.floors[this.floorIndex].elites[0], enemy = this._spawn(kind, p.x + 2, p.y, { scale: Math.min(10000, 1 + this.hallway.depth * .18) });
          enemy.damageMultiplier = Math.min(8, 1 + this.hallway.depth * .06);
          this.notice("The water heals the party, but wakes a buried guardian.");
        } else this.notice("The fountain restores the party. Its basin runs dry.");
      } else return false;
      this._finishHallwayEvent(event);
      this.events.push({ type: "hallwayevent", event: copy(event) });
      return true;
    }
    nextHallway() {
      if (this.mode !== "hallway" || this.status !== "active" || !this.room.cleared || !this.livingPlayers().length || this.hallway.depth >= 1000000) return false;
      if (this.players.some(p => p.hp <= 0)) { this.notice("Revive your fallen allies before descending."); return false; }
      this.hallway.depth++;
      this._startHallway();
      return true;
    }
    _generateFloor() {
      this.seals = { puzzle: false, miniboss: false };
      const f = D.floors[this.floorIndex];
      this.graphVariant = this.rand(0, 2);
      const mirror = this.random() < 0.5 ? -1 : 1;
      const coordinates = [
        {
          entrance: [0, 0],
          hall: [0, -1],
          puzzle: [-1, -1],
          miniboss: [1, -1],
          treasure: [-1, 0],
          merchant: [1, 0],
          boss: [0, -2],
        },
        {
          entrance: [0, 0],
          hall: [0, -1],
          puzzle: [-1, -1],
          miniboss: [1, -1],
          treasure: [-1, -2],
          merchant: [1, 0],
          boss: [0, -2],
        },
        {
          entrance: [0, 0],
          hall: [0, -1],
          puzzle: [-1, 0],
          miniboss: [1, -1],
          treasure: [1, -2],
          merchant: [1, 0],
          boss: [0, -2],
        },
      ][this.graphVariant];
      const layout = [
        "entrance",
        "hall",
        "puzzle",
        "miniboss",
        "treasure",
        "merchant",
        "boss",
      ].map((id) => [
        id,
        id === "hall" ? "combat" : id,
        coordinates[id][0] * mirror,
        coordinates[id][1],
      ]);
      if (this.mode === "adventure") {
        const extra = Math.max(4, Math.min(6, this.campaign && this.campaign.combatRoomBonus || 4));
        coordinates.miniboss = [3, -1]; coordinates.boss = [0, -4];
        for (const entry of layout) { entry[2] = coordinates[entry[0]][0] * mirror; entry[3] = coordinates[entry[0]][1]; }
        const path = [[1, -1], [2, -1], [0, -2], [0, -3], [4, -1], [coordinates.puzzle[0] - 1, coordinates.puzzle[1]]];
        for (let i = 0; i < extra; i++) { const id = "gauntlet" + (i + 1); coordinates[id] = path[i]; layout.push([id, "combat", path[i][0] * mirror, path[i][1]]); }
      }
      this.rooms = layout.map(([id, type, mapX, mapY]) => {
        const w = type === "boss" ? 40 : 34,
          h = type === "boss" ? 28 : 24;
        const tiles = Array.from({ length: h }, (_, y) =>
          Array.from({ length: w }, (_, x) =>
            x === 0 || y === 0 || x === w - 1 || y === h - 1 ? 1 : 0,
          ),
        );
        const r = {
          id,
          type,
          name: {
            entrance: "Wayfarer’s Rest",
            combat: "The Crossing",
            puzzle:
              f.puzzle === "runes"
                ? "Chamber of Echoes"
                : f.puzzle === "crates"
                  ? "The Weighing Hall"
                  : "Hall of Reflections",
            miniboss: D.enemies[f.miniboss].name,
            treasure: "Forgotten Reliquary",
            merchant: "The Lantern Market",
            boss: D.enemies[f.boss].name,
          }[type],
          mapX,
          mapY,
          w,
          h,
          tiles,
          exits: [],
          fixtures: [],
          discovered: id === "entrance",
          visited: false,
          cleared: !["combat", "miniboss", "boss"].includes(type),
          enemies: [],
          pendingSpawns: [], encounterClock: 0,
          drops: [],
          entered: false,
          offers: [],
          terrain: [],
          graphVariant: this.graphVariant,
          theme: f.theme,
          variant: this.rand(0, 4),
          encounterCount:
            7 +
            this.chapterIndex * 3 +
            (this.campaign && this.campaign.spawnCountModifier || 0) +
            this.rand(0, 2) +
            (this.expedition.extraEnemies || 0),
          eliteChance:
            0.13 + this.floorIndex * 0.06 + (this.expedition.eliteBonus || 0),
        };
        if (id.startsWith("gauntlet")) {
          const names = { ashen: ["Coal Road", "Broken Barracks", "Furnace Approach", "Hall of Embers", "Ashen Watch", "Cinder Gallery"], moss: ["Drowned Cloister", "Root Passage", "Fungal Hollow", "Thorn Procession", "Green Ossuary", "Forgotten Canopy"], crystal: ["Shattered Walk", "Mirror Guardhouse", "Prism Causeway", "Glass Procession", "Echo Gallery", "Silent Observatory"] };
          r.name = names[f.theme][Number(id.slice(8)) - 1] || "The Long Crossing";
        }
        this._layoutRoom(r);
        for (let i = 0; i < (type === "boss" ? 7 : 5); i++) {
          let dx = 3,
            dy = 3;
          for (let attempt = 0; attempt < 40; attempt++) {
            dx = this.rand(3, w - 4);
            dy = this.rand(3, h - 4);
            if (tiles[dy][dx] === 0 && tiles[dy + 1][dx] === 0) break;
          }
          r.fixtures.push({
            id: this.id("deco"),
            kind: "decoration",
            sprite: this.pick(["bones", "pot", "rubble"]),
            x: dx + 0.5,
            y: dy + 0.5,
            solid: false,
          });
        }
        if (type === "entrance")
          r.fixtures.push({
            id: this.id("camp"),
            kind: "campfire",
            x: 17,
            y: 12,
            used: false,
            label: "Rest at the flame",
          });
        if (type === "treasure" && this.expedition.extraTreasure)
          r.fixtures.push({
            id: this.id("chest"),
            kind: "chest",
            x: 25,
            y: 12,
            opened: false,
            quality: 0.2,
          });
        if (type === "treasure")
          r.fixtures.push({
            id: this.id("chest"),
            kind: "chest",
            x: 17,
            y: 11,
            opened: false,
          });
        if (type === "merchant") {
          r.fixtures.push({
            id: this.id("merchant"),
            kind: "merchant",
            x: 17,
            y: 10,
            label: "Mara, the Lantern Keeper",
          });
          for (let i = 0; i < 3 + (this.expedition.extraStock || 0); i++) {
            const item = this.rollItem(0.24);
            r.offers.push({
              id: this.id("offer"),
              item,
              price: Math.round(
                (23 + this.floorIndex * 10) *
                  D.rarities[item.rarity].value *
                  (this.expedition.priceMult || 1),
              ),
              sold: false,
            });
          }
          r.offers.push({
            id: this.id("offer"),
            kind: "potion",
            name: "Healing Draught",
            price: Math.round(
              (18 + this.floorIndex * 5) * (this.expedition.priceMult || 1),
            ),
            sold: false,
          });
          r.hint =
            "Approach Mara and press E to trade. Select an offer in the merchant panel.";
        }
        r.fixtures.filter(f => f.kind === "chest").forEach(f => { f.size = 1.35; });
        if (type === "puzzle") this._makePuzzle(r, f.puzzle);
        if (type === "boss") this._initBossTerrain(r);
        return r;
      });
      const link = (from, dir, to) => {
        const r = this.rooms.find((v) => v.id === from),
          t = this.rooms.find((v) => v.id === to),
          opposite = { n: "s", s: "n", e: "w", w: "e" };
        const add = (room, d, dest) => {
          const x =
            d === "w"
              ? 0.5
              : d === "e"
                ? room.w - 0.5
                : Math.floor(room.w / 2) + 0.5;
          const y =
            d === "n"
              ? 0.5
              : d === "s"
                ? room.h - 0.5
                : Math.floor(room.h / 2) + 0.5;
          room.exits.push({
            dir: d,
            to: dest,
            x,
            y,
            locked: dest === "boss",
            requiresSeals: dest === "boss",
          });
          for (let offset = -1; offset <= 1; offset++)
            room.tiles[Math.floor(y) + (d === "e" || d === "w" ? offset : 0)][
              Math.floor(x) + (d === "n" || d === "s" ? offset : 0)
            ] = 0;
        };
        add(r, dir, to);
        add(t, opposite[dir], from);
      };
      const join = (from, to) => {
        const a = coordinates[from],
          b = coordinates[to],
          dx = (b[0] - a[0]) * mirror,
          dy = b[1] - a[1];
        link(from, dx > 0 ? "e" : dx < 0 ? "w" : dy > 0 ? "s" : "n", to);
      };
      if (coordinates.gauntlet1) {
        for (const [a, b] of [["entrance", "hall"], ["entrance", "merchant"],
          ["hall", "gauntlet1"], ["gauntlet1", "gauntlet2"], ["gauntlet2", "miniboss"],
          ["hall", "gauntlet3"], ["gauntlet3", "gauntlet4"], ["gauntlet4", "boss"]]) join(a, b);
        if (this.graphVariant === 0) {
          join("hall", "puzzle"); join("entrance", "treasure");
          if (this.random() < .65) join("treasure", "puzzle");
        } else if (this.graphVariant === 1) {
          join("hall", "puzzle"); join("puzzle", "treasure");
          if (this.random() < .5) join("treasure", "gauntlet3");
        } else {
          join("entrance", "puzzle"); join("gauntlet1", "treasure");
          if (this.random() < .5) join("treasure", "gauntlet3");
        }
        if (this.random() < .6) join("merchant", "gauntlet1");
        if (coordinates.gauntlet5) join("miniboss", "gauntlet5");
        if (coordinates.gauntlet6) join("puzzle", "gauntlet6");
      } else {
      [
        ["entrance", "hall"],
        ["hall", "boss"],
        ["hall", "miniboss"],
        ["entrance", "merchant"],
      ].forEach(([a, b]) => join(a, b));
      if (this.graphVariant === 0) {
        join("hall", "puzzle");
        join("entrance", "treasure");
        if (this.random() < 0.65) join("treasure", "puzzle");
      } else if (this.graphVariant === 1) {
        join("hall", "puzzle");
        join("puzzle", "treasure");
        if (this.random() < 0.5) join("treasure", "boss");
      } else {
        join("entrance", "puzzle");
        join("miniboss", "treasure");
        if (this.random() < 0.5) join("treasure", "boss");
      }
      if (this.random() < 0.6) join("merchant", "miniboss");
      }
    }
    _layoutRoom(r) {
      const { w, h, type, theme, variant } = r,
        cx = Math.floor(w / 2),
        cy = Math.floor(h / 2);
      // A generous central crossing connects every exit; side rooms contain usable alcoves.
      const paint = (sx, sy, width, height) => {
        for (let y = Math.max(2, sy); y < Math.min(h - 2, sy + height); y++)
          for (let x = Math.max(2, sx); x < Math.min(w - 2, sx + width); x++) {
            if (Math.abs(x - cx) > 2 && Math.abs(y - cy) > 2) r.tiles[y][x] = 1;
          }
      };
      r.architecture =
        theme === "ashen"
          ? "Broken arcades"
          : theme === "moss"
            ? "Rootbound cloisters"
            : "Prismatic galleries";
      if (["combat", "miniboss"].includes(type)) {
        if (theme === "ashen") {
          const inset = variant === 1 ? 1 : 0;
          for (const [x, y, flip] of [
            [5 + inset, 4, 0],
            [w - 13 - inset, 4, 1],
            [5, h - 9, 0],
            [w - 13, h - 9, 1],
          ]) {
            paint(x, y, 8, 1);
            paint(x + (flip ? 7 : 0), y, 1, 5);
            paint(x + (flip ? 1 : 5), y + 3, 2, 2);
          }
          if (variant === 2) {
            paint(3, 7, 2, 3);
            paint(w - 5, h - 10, 2, 3);
          }
        } else if (theme === "moss") {
          for (const [x, y] of [
            [5, 4],
            [w - 12, 4],
            [5, h - 9],
            [w - 12, h - 9],
          ]) {
            paint(x, y, 5 + (variant === 1 ? 1 : 0), 1);
            paint(x, y + 1, 2, 3);
            paint(x + 3, y + 4, 4, 1);
            if (variant !== 0) paint(x + 5, y + 1, 1, 2);
          }
        } else {
          for (const [x, y, sign] of [
            [5, 4, 1],
            [w - 7, 4, -1],
            [5, h - 8, 1],
            [w - 7, h - 8, -1],
          ]) {
            for (let j = 0; j < 3; j++)
              paint(
                x + j * 2 * sign,
                y + (variant === 1 ? 0 : j),
                2,
                variant === 2 ? 2 : 1,
              );
          }
          paint(3, 7, 6, 1);
          paint(w - 9, h - 8, 6, 1);
        }
      } else if (type === "boss") {
        for (const [x, y] of [
          [7, 5],
          [w - 10, 5],
          [7, h - 8],
          [w - 10, h - 8],
        ]) {
          paint(x, y, theme === "moss" ? 3 : 2, 2);
          if (theme === "ashen") paint(x + (variant ? 2 : -1), y + 2, 1, 2);
          if (theme === "crystal") paint(x + 2, y + 2, 2, 1);
        }
      } else if (type !== "puzzle") {
        for (const [x, y, left] of [
          [4, 4, true],
          [w - 10, 4, false],
          [4, h - 8, true],
          [w - 10, h - 8, false],
        ]) {
          paint(x, y, 6, 1);
          paint(x + (left ? 0 : 5), y + 1, 1, 3);
          if (theme === "moss" && variant === 2) paint(x + 2, y + 3, 2, 1);
        }
        if (type === "treasure") {
          paint(11, 5, 3, 2);
          paint(21, 5, 3, 2);
        }
        if (type === "merchant") {
          paint(10, 6, 3, 2);
          paint(22, 6, 3, 2);
        }
      }
      if (["combat", "miniboss"].includes(type) && variant === 3) {
        paint(3, 5, 8, 1);
        paint(w - 11, h - 7, 8, 1);
        paint(11, 6, 2, 3);
        paint(w - 13, h - 9, 2, 3);
      }
      if (["combat", "miniboss"].includes(type) && variant === 4) {
        paint(4, 8, 7, 1);
        paint(10, 4, 2, 4);
        paint(w - 11, h - 9, 7, 1);
        paint(w - 12, h - 8, 2, 4);
      }
      if (type === "boss") {
        if (variant === 1) {
          paint(11, 4, 2, 3);
          paint(w - 13, h - 7, 2, 3);
        }
        if (variant === 2) {
          paint(3, 8, 7, 1);
          paint(w - 10, h - 9, 7, 1);
        }
        if (variant === 3) {
          paint(5, 4, 6, 1);
          paint(w - 11, h - 6, 6, 1);
          paint(5, 5, 1, 4);
        }
        if (variant === 4) {
          paint(10, 4, 2, 3);
          paint(w - 12, h - 7, 2, 3);
          paint(4, 8, 4, 1);
        }
      }
      if (["entrance", "treasure", "merchant"].includes(type)) {
        if (variant === 1) {
          paint(8, 8, 4, 1);
          paint(w - 12, h - 8, 4, 1);
        }
        if (variant === 2) {
          paint(8, 5, 1, 4);
          paint(w - 9, h - 9, 1, 4);
        }
        if (variant === 3) {
          paint(3, 8, 8, 1);
          paint(w - 11, h - 9, 8, 1);
        }
        if (variant === 4) {
          paint(10, 4, 3, 3);
          paint(w - 13, h - 7, 3, 3);
        }
      }
      if (type === "puzzle") {
        if (variant === 1) {
          paint(3, 3, 4, 2);
          paint(w - 7, h - 6, 4, 2);
        }
        if (variant === 2) {
          paint(4, 4, 2, 4);
          paint(w - 6, h - 7, 2, 4);
        }
        if (variant === 3) {
          paint(3, 3, 7, 1);
          paint(3, 4, 1, 3);
          paint(w - 10, h - 5, 7, 1);
        }
        if (variant === 4) {
          paint(7, 3, 3, 2);
          paint(w - 9, h - 5, 3, 2);
        }
      }
      // Repair any enclosed island without changing the central corridors.
      const flood = () => {
        const seen = new Set(),
          queue = [[cx, h - 6]];
        for (let i = 0; i < queue.length; i++) {
          const [x, y] = queue[i],
            key = x + "," + y;
          if (seen.has(key) || !r.tiles[y] || r.tiles[y][x] !== 0) continue;
          seen.add(key);
          queue.push([x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]);
        }
        return seen;
      };
      let seen = flood();
      for (let y = 1; y < h - 1; y++)
        for (let x = 1; x < w - 1; x++)
          if (r.tiles[y][x] === 0 && !seen.has(x + "," + y)) {
            for (let px = Math.min(x, cx); px <= Math.max(x, cx); px++)
              r.tiles[y][px] = 0;
            seen = flood();
          }
    }
    _initBossTerrain(r) {
      r.terrain = [];
      r.advantageCooldown = 0;
      r.advantageTimer = 2.8;
      r.advantagePulse = 0;
      const theme = D.floors[this.floorIndex].theme;
      const kind =
        theme === "ashen"
          ? "lavaVent"
          : theme === "moss"
            ? "sporeBed"
            : "prismNode";
      for (const [x, y] of [
        [11, 8],
        [29, 8],
        [20, 17],
      ]) {
        if (kind === "prismNode") {
          for (let gy = y - 2; gy <= y + 2; gy++)
            for (let gx = x - 2; gx <= x + 2; gx++) r.tiles[gy][gx] = 0;
          for (let gy = y - 1; gy <= y; gy++)
            for (let gx = x - 1; gx <= x; gx++) r.tiles[gy][gx] = 1;
        }
        r.terrain.push({
          id: this.id("terrain"),
          kind,
          x,
          y,
          radius: kind === "lavaVent" ? 2.2 : 1.8,
          active: true,
          solid: kind === "prismNode",
          color:
            theme === "ashen"
              ? "#de8a55"
              : theme === "moss"
                ? "#95bd81"
                : "#b7a4ed",
        });
      }
      const label =
        theme === "ashen"
          ? "Douse the vents"
          : theme === "moss"
            ? "Purge the spores"
            : "Silence the prisms";
      if (theme === "crystal") for (const [x, y] of [
        [5, 14],
        [35, 14],
        [20, 23],
      ])
        r.fixtures.push({
          id: this.id("ward"),
          kind: "arenaWard",
          x,
          y,
          recharge: 0,
          label,
          sprite:
            theme === "ashen"
              ? "flask_big_blue"
              : theme === "moss"
                ? "flask_big_yellow"
                : "flask_big_green",
        });
      r.hint = theme === "crystal"
        ? "The guardian draws power from this chamber. Interact with a ward to suppress terrain attacks for 8 seconds; each ward recharges in 12 seconds."
        : "The chamber shifts with the guardian. Watch the ground warnings and keep a clear escape route.";
    }
    _arenaEnvironment(dt) {
      const r = this.room;
      if (r.type !== "boss" || !r.terrain) return;
      r.advantageCooldown = Math.max(0, (r.advantageCooldown || 0) - dt);
      r.fixtures
        .filter((f) => f.kind === "arenaWard")
        .forEach((f) => {
          f.recharge = Math.max(0, (f.recharge || 0) - dt);
        });
      const boss = this.enemies.find((e) => e.boss && e.hp > 0);
      r.terrain.forEach((t) => {
        t.active = !!boss && r.advantageCooldown <= 0;
      });
      if (!boss || r.cleared || r.advantageCooldown > 0) return;
      r.advantageTimer = (r.advantageTimer || 2.8) - dt;
      if (r.advantageTimer > 0) return;
      r.advantageTimer = 5.2;
      r.advantagePulse = (r.advantagePulse || 0) + 1;
      const feature = r.terrain[(r.advantagePulse - 1) % r.terrain.length];
      if (!feature) return;
      feature.pulse = this.elapsed;
      if (feature.kind === "lavaVent")
        this._hazard(
          boss,
          feature.x,
          feature.y,
          2.3,
          1.1,
          15 + boss.phase * 2,
          "lava",
          2.1,
          { terrainSource: true },
        );
      if (feature.kind === "sporeBed") {
        this._hazard(boss, feature.x, feature.y, 2.1, 1, 14, "spore", 2.5, {
          terrainSource: true,
        });
        if (
          r.advantagePulse % 2 === 0 &&
          this.enemies.filter((e) => e.hp > 0 && e.summon).length < 3
        ) {
          this._spawn("mushroom", feature.x + 1.5, feature.y, {
            scale: 0.65,
            summon: true,
          });
          this.effect("poof", feature.x, feature.y, 1.5, 0.7, {
            color: "#a6c68a",
          });
        }
      }
      if (feature.kind === "prismNode") {
        // Bolts begin outside the physical crystal so cover can block both sides' shots.
        for (let i = 0; i < 8; i++) {
          const angle = (i * TAU) / 8,
            x = feature.x + Math.cos(angle) * 1.7,
            y = feature.y + Math.sin(angle) * 1.7;
          this._projectile(x, y, angle, 4.8, "enemy", "crystal", 15, 2.6, {
            terrainSource: true,
          });
        }
        this.effect("nova", feature.x, feature.y, 2, 0.6, { color: "#b7a4ed" });
      }
      this.events.push({
        type: "terrain",
        kind: feature.kind,
        x: feature.x,
        y: feature.y,
      });
    }
    _makePuzzle(r, kind) {
      r.cleared = false;
      if (kind === "runes") {
        const symbols = ["Sun", "Wave", "Leaf"];
        const order = [0, 1, 2].sort(() => this.random() - 0.5);
        r.puzzle = {
          kind,
          order,
          progress: 0,
          solved: false,
          clue: order.map((i) => symbols[i]).join(" → "),
          hint: "Read the inscription. Activate the three runes in its order with E.",
        };
        symbols.forEach((symbol, i) =>
          r.fixtures.push({
            id: this.id("rune"),
            kind: "rune",
            index: i,
            symbol,
            label: symbol,
            x: 10 + i * 7,
            y: 11,
            lit: false,
          }),
        );
        r.fixtures.push({
          id: this.id("inscription"),
          kind: "inscription",
          x: 17,
          y: 6,
          text: r.puzzle.clue,
        });
      } else if (kind === "crates") {
        r.puzzle = {
          kind,
          solved: false,
          clue: "Two stones. Two roots. Let both rest upon the golden leaves.",
          hint: "Walk into a crate to push it onto a gold plate. The plates hold stones in place. E at the lever resets them.",
        };
        [12, 22].forEach((x) => {
          r.fixtures.push({
            id: this.id("plate"),
            kind: "plate",
            x,
            y: 9,
            active: false,
          });
          r.fixtures.push({
            id: this.id("crate"),
            kind: "crate",
            x,
            y: 13,
            startX: x,
            startY: 13,
            solid: true,
          });
        });
        r.fixtures.push({
          id: this.id("reset"),
          kind: "reset",
          x: 7,
          y: 17,
          label: "Reset stones",
        });
      } else {
        r.puzzle = {
          kind,
          solved: false,
          clue: "The light must climb, then cross. Turn both mirrors toward the rising sun.",
          hint: "E rotates a nearby mirror. Guide the beam from the western crystal, up, then right into the receiver.",
          beam: [],
        };
        r.fixtures.push({
          id: this.id("emitter"),
          kind: "emitter",
          x: 7,
          y: 13,
          direction: 0,
        });
        r.fixtures.push({
          id: this.id("mirror"),
          kind: "mirror",
          x: 16,
          y: 13,
          orientation: 1,
        });
        r.fixtures.push({
          id: this.id("mirror"),
          kind: "mirror",
          x: 16,
          y: 6,
          orientation: 1,
        });
        r.fixtures.push({
          id: this.id("receiver"),
          kind: "receiver",
          x: 27,
          y: 6,
          active: false,
        });
      }
      r.hint = r.puzzle.hint;
    }
    _spawn(kind, x, y, options) {
      const b = D.enemies[kind],
        o = options || {};
      const endless = this.arena && this.arena.version === 3;
      const arenaHealth = endless ? 1 + (this.arena.cycle - 1) * .7 + (this.arena.round - 1) * .14 : 1;
      const baseHp = o.raid ? D.raids[o.raidId].hp :
        this.mode === "arena" && o.boss
          ? 520 + (this.arena.wave - 1) * 220
          : this.mode === "arena" && o.miniboss ? b.hp * (endless ? 1 : 1 + (this.arena.wave - 1) * .22) : b.hp;
      const hp = clamp(Math.round(
        baseHp *
          (o.boss || o.miniboss ? 1.18 : 1) *
          arenaHealth *
          (o.scale || 1) *
          (this.mode === "adventure" && this.campaign ? this.campaign.enemyHpMultiplier * (o.boss ? this.campaign.bossHpMultiplier || 1.2 : 1) : 1) *
          (this.players.length >= 3 ? 2 : this.players.length === 2 ? 1.55 : 1) *
          (this.story.choices.bargain === "cursed" ? 1.15 : 1) *
          (this.arena && this.arena.modifier === "unyielding" ? 1.25 : 1),
      ), 1, MAX_ENEMY_HP);
      const e = {
        id: this.id("enemy"),
        kind,
        name: o.raid ? D.raids[o.raidId].name : b.name,
        title: o.raid ? D.raids[o.raidId].title : b.title || "",
        sprite: b.sprite,
        x,
        y,
        hp,
        maxHp: hp,
        radius: o.raid ? 1.05 : o.boss ? 0.85 : o.miniboss ? 0.7 : b.elite ? 0.48 : 0.44,
        raid: !!o.raid, raidId: o.raidId || null, scale: o.raid ? D.raids[o.raidId].scale : 1,
        elite: !!b.elite,
        boss: !!o.boss,
        miniboss: !!o.miniboss,
        phase: 1,
        facing: 0,
        anim: "idle",
        cooldown: 0.65 + this.random() * 0.6,
        attack: null,
        slow: 0,
        poison: 0,
        burn: 0,
        dotTimer: 0,
        hitTime: 0,
        stun: 0,
        cycle: 0,
        lastPattern: null, patternReady: {}, shellTime: 0, exposedTime: 0,
        summon: !!o.summon,
        damageMultiplier: Math.min(8, (endless ? 1 + (this.arena.cycle - 1) * .12 + (this.arena.round - 1) * .035 : 1) * (o.boss || o.miniboss ? 1.1 : 1)),
      };
      const occupied = [
        ...this.players,
        ...this.enemies.filter((v) => v.hp > 0),
      ];
      const reachable = this._flowField(this.players[0], e.radius);
      if (
        !this._walkable(e.x, e.y, e.radius) ||
        reachable[Math.floor(e.y) * this.room.w + Math.floor(e.x)] < 0 ||
        occupied.some((o) => dist(o, e) < e.radius + (o.radius || 0.32) + 0.1)
      ) {
        const safe = this._nearestFreePosition(
          e.x,
          e.y,
          e.radius,
          occupied,
          reachable,
        );
        e.x = safe.x;
        e.y = safe.y;
      }
      while (this.enemies.length > 32) {
        const i = this.enemies.findIndex(
          (v) => v.hp <= 0 && !v.boss && !v.miniboss,
        );
        if (i < 0) break;
        this.enemies.splice(i, 1);
      }
      this.enemies.push(e);
      return e;
    }
    _enter(id, fromDir) {
      if (this.p !== this.players[0])
        return this._withPlayer(0, () => this._enter(id, fromDir));
      if (this.room) {
        this.room.enemies = this.enemies;
        this.room.drops = this.drops;
      }
      const r = this.rooms.find((v) => v.id === id);
      if (!r) return false;
      this.room = r;
      r.visited = true;
      r.discovered = true;
      r.exits.forEach((exit) => {
        const next = this.rooms.find((v) => v.id === exit.to);
        if (next) next.discovered = true;
      });
      this.enemies = r.enemies;
      this.drops = r.drops;
      this.projectiles = [];
      this.hazards = [];
      this.effects = []; this.abilities = []; this.pickups = []; this.deaths = []; this.cinematic = null; this.encounter = null;
      this.summons.forEach((summon, index) => { summon.x = r.w / 2 + (index % 4 - 1.5); summon.y = r.h - 6 - Math.floor(index / 4); });
      this._transitionCooldown = 0.75;
      this._flowCache = {};
      this._navAge = 0;
      if (fromDir) {
        const back = { n: "s", s: "n", e: "w", w: "e" }[fromDir];
        const exit = r.exits.find((e) => e.dir === back);
        this.p.x = exit.x + (back === "w" ? 3.5 : back === "e" ? -3.5 : 0);
        this.p.y = exit.y + (back === "n" ? 3.5 : back === "s" ? -3.5 : 0);
      } else {
        this.p.x = r.w / 2;
        this.p.y = r.h - 6;
      }
      this.p.iframes = Math.max(this.p.iframes, 0.6);
      this.p.dodgeTime = 0;
      this.p.chargeTime = 0;
      this.p.chargeDash = 0;
      for (let i = 1; i < this.players.length; i++) {
        const p = this.players[i];
        const verticalDoor = fromDir === "n" || fromDir === "s";
        p.x = this.p.x + (verticalDoor || !fromDir ? i * 1.3 : 0);
        p.y = this.p.y + (verticalDoor || !fromDir ? 0 : i * 1.3);
        p.dodgeTime = 0;
        p.chargeTime = 0;
        p.chargeDash = 0;
        p.iframes = 0.6;
      }
      if (!r.entered) {
        r.entered = true;
        if (r.type === "combat") {
          const f = D.floors[this.floorIndex],
            count = r.encounterCount || 5 + this.floorIndex * 2;
          r.pendingSpawns = []; r.encounterClock = 0;
          for (let i = 0; i < count; i++) {
            const pos = this._freePosition(5, true), elite = this.random() < (r.eliteChance || .13);
            const kind = elite && f.elites ? this.pick(f.elites) : this.pick(f.enemies);
            if (i < 3) this._spawn(kind, pos.x, pos.y);
            else r.pendingSpawns.push({ kind, x: pos.x, y: pos.y, delay: 3 + Math.floor((i - 3) / 2) * 3 });
          }
          if (this.random() < .22) {
            this.encounter = { id: this.id("encounter"), kind: "ambush", title: "A hidden patrol springs its trap!", ttl: 3, maxTtl: 3, playerIndex: 0, resolved: false };
            this._cinematic("ambush", this.p, "Ambush", 1);
            this.events.push(Object.assign({ type: "encounter" }, this.encounter));
          }
        }
        if (r.type === "miniboss")
          this._spawn(D.floors[this.floorIndex].miniboss, r.w / 2, 8, {
            miniboss: true,
          });
        if (r.type === "boss") {
          this._spawn(this.arena ? this.arena.bossKind : D.floors[this.floorIndex].boss, r.w / 2, 8, {
            boss: !(this.arena && this.arena.version >= 2 && this.arena.stage === "miniboss"),
            miniboss: !!(this.arena && this.arena.version >= 2 && this.arena.stage === "miniboss"),
            raid: !!(this.arena && this.arena.version >= 2 && this.arena.stage === "raid"),
            raidId: this.arena && this.arena.raidId,
          });
          this.events.push({ type: "boss", name: r.name });
          const raid = this.enemies.find(e => e.raid);
          if (raid) this._cinematic("intro", raid, D.raids[raid.raidId].name, 2.2);
        }
        if (r.hint) this.notice(r.hint);
      }
      if (r.puzzle && r.puzzle.kind === "mirrors") this._mirrorBeam();
      this._updateDoors();
      this._flowCache = {};
      this._repairActors(true);
      this.events.push({ type: "room", room: r.id });
      return true;
    }
    _nearestFreePosition(x, y, radius = 0.32, occupied = [], reachable) {
      const r = this.room,
        queue = [
          [clamp(Math.floor(x), 1, r.w - 2), clamp(Math.floor(y), 1, r.h - 2)],
        ],
        seen = new Set();
      for (let i = 0; i < queue.length; i++) {
        const [gx, gy] = queue[i],
          index = gy * r.w + gx;
        if (
          gx < 1 ||
          gy < 1 ||
          gx >= r.w - 1 ||
          gy >= r.h - 1 ||
          seen.has(index)
        )
          continue;
        seen.add(index);
        const pos = { x: gx + 0.5, y: gy + 0.5 };
        if (
          this._walkable(pos.x, pos.y, radius) &&
          (!reachable || reachable[index] >= 0) &&
          occupied.every(
            (o) => dist(o, pos) >= radius + (o.radius || 0.32) + 0.4,
          )
        )
          return pos;
        queue.push([gx + 1, gy], [gx - 1, gy], [gx, gy + 1], [gx, gy - 1]);
      }
      // Rooms always retain a wide central crossing, even in older saves.
      for (let gy = 1; gy < r.h - 1; gy++)
        for (let gx = 1; gx < r.w - 1; gx++)
          if (this._walkable(gx + 0.5, gy + 0.5, radius))
            return { x: gx + 0.5, y: gy + 0.5 };
      return { x: r.w / 2, y: r.h / 2 };
    }
    _flowField(target, radius = 0.4) {
      if (!this._flowCache) this._flowCache = {};
      const key =
        (Number.isInteger(target.playerIndex)
          ? "p" + target.playerIndex
          : "cell" + Math.floor(target.x) + "," + Math.floor(target.y)) +
        ":" +
        radius;
      if (this._flowCache[key]) return this._flowCache[key];
      const r = this.room,
        field = new Int16Array(r.w * r.h);
      field.fill(-1);
      const goal = this._nearestFreePosition(target.x, target.y, radius),
        sx = Math.floor(goal.x),
        sy = Math.floor(goal.y),
        queue = [[sx, sy]];
      field[sy * r.w + sx] = 0;
      for (let i = 0; i < queue.length; i++) {
        const [x, y] = queue[i],
          value = field[y * r.w + x] + 1;
        for (const [nx, ny] of [
          [x - 1, y],
          [x + 1, y],
          [x, y - 1],
          [x, y + 1],
        ]) {
          if (
            nx < 1 ||
            ny < 1 ||
            nx >= r.w - 1 ||
            ny >= r.h - 1 ||
            field[ny * r.w + nx] >= 0 ||
            !this._walkable(nx + 0.5, ny + 0.5, radius)
          )
            continue;
          field[ny * r.w + nx] = value;
          queue.push([nx, ny]);
        }
      }
      this._flowCache[key] = field;
      return field;
    }
    _flowDirection(e, target) {
      const r = this.room,
        radius = e.radius || 0.4,
        field = this._flowField(target, radius),
        gx = clamp(Math.floor(e.x), 1, r.w - 2),
        gy = clamp(Math.floor(e.y), 1, r.h - 2);
      let best = null,
        score = Infinity;
      for (const [x, y] of [
        [gx, gy],
        [gx - 1, gy],
        [gx + 1, gy],
        [gx, gy - 1],
        [gx, gy + 1],
      ]) {
        if (
          x < 1 ||
          y < 1 ||
          x >= r.w - 1 ||
          y >= r.h - 1 ||
          field[y * r.w + x] < 0 ||
          !this._walkable(x + 0.5, y + 0.5, radius)
        )
          continue;
        const value =
          field[y * r.w + x] + Math.hypot(e.x - x - 0.5, e.y - y - 0.5) * 0.35;
        if (value < score) {
          score = value;
          best = { x: x + 0.5, y: y + 0.5 };
        }
      }
      if (!best) return null;
      const d = dist(best, e);
      return d > 0.04 ? { x: (best.x - e.x) / d, y: (best.y - e.y) / d } : null;
    }
    _repairActors(separate = false) {
      let changed = false;
      const placed = [];
      for (const p of this.players) {
        if (
          !this._walkable(p.x, p.y, 0.32) ||
          (separate && placed.some((o) => dist(o, p) < 1.05))
        ) {
          const safe = this._nearestFreePosition(p.x, p.y, 0.32, placed);
          p.x = safe.x;
          p.y = safe.y;
          p.dodgeTime = 0;
          p.chargeTime = 0;
          p.chargeDash = 0;
          changed = true;
        }
        placed.push(p);
      }
      for (const e of this.enemies)
        if (e.hp > 0) {
          if (
            !this._walkable(e.x, e.y, e.radius || 0.4) ||
            (separate &&
              placed.some(
                (o) =>
                  dist(o, e) < (e.radius || 0.4) + (o.radius || 0.32) + 0.2,
              ))
          ) {
            const safe = this._nearestFreePosition(
              e.x,
              e.y,
              e.radius || 0.4,
              placed,
              this._flowField(this._nearestPlayer(e), e.radius || 0.4),
            );
            e.x = safe.x;
            e.y = safe.y;
            e.attack = null;
            e.cooldown = Math.max(0.5, e.cooldown);
            changed = true;
          }
          placed.push(e);
        }
      if (changed) this._flowCache = {};
      return changed;
    }
    _freePosition(minDistance, avoidCenter) {
      const radius = 0.65,
        reachable = this._flowField(this.p, radius),
        occupied = [...this.players, ...this.enemies.filter((e) => e.hp > 0)];
      for (let i = 0; i < 100; i++) {
        const pos = {
          x: this.rand(4, this.room.w - 5) + 0.5,
          y: this.rand(4, this.room.h - 5) + 0.5,
        };
        if (
          this._walkable(pos.x, pos.y, radius) &&
          reachable[Math.floor(pos.y) * this.room.w + Math.floor(pos.x)] >= 0 &&
          occupied.every(
            (e) => dist(e, pos) > Math.max(minDistance || 0, 1.4),
          ) &&
          (!avoidCenter ||
            Math.abs(pos.x - this.room.w / 2) > 2 ||
            pos.y < this.room.h / 2)
        )
          return pos;
      }
      return this._nearestFreePosition(
        this.room.w / 2,
        6,
        radius,
        occupied,
        reachable,
      );
    }
    _updateDoors() {
      this._flowCache = {};
      this.rooms.forEach((r) =>
        r.exits.forEach((e) => {
          e.locked =
            e.requiresSeals && !(this.seals.puzzle && this.seals.miniboss);
          e.combatLocked =
            r.id === this.room.id &&
            (this.enemies.some((v) => v.hp > 0) || (r.pendingSpawns && r.pendingSpawns.length > 0)) &&
            !r.cleared;
        }),
      );
    }
    _wall(x, y) {
      const r = this.room;
      if (x < 0 || y < 0 || x >= r.w || y >= r.h) return true;
      if (r.tiles[Math.floor(y)][Math.floor(x)] === 1) return true;
      if (r.type === "hallway" && r.fixtures.some(f => f.kind === "hallwayGate" && f.locked && Math.abs(y - f.y) < .5)) return true;
      for (const e of r.exits)
        if ((e.locked || e.combatLocked) && Math.hypot(x - e.x, y - e.y) < 1.8)
          return true;
      return false;
    }
    _walkable(x, y, radius, ignore) {
      for (const dx of [-radius, radius])
        for (const dy of [-radius, radius])
          if (this._wall(x + dx, y + dy)) return false;
      return !this.room.fixtures.some(
        (f) =>
          f.kind === "crate" &&
          f !== ignore &&
          Math.abs(f.x - x) < radius + 0.44 &&
          Math.abs(f.y - y) < radius + 0.44,
      );
    }
    _lineOfSight(a, b) {
      const steps = Math.ceil(dist(a, b) * 4);
      for (let i = 1; i < steps; i++)
        if (
          this._wall(
            a.x + ((b.x - a.x) * i) / steps,
            a.y + ((b.y - a.y) * i) / steps,
          )
        )
          return false;
      return true;
    }
    _move(entity, dx, dy, player) {
      const radius = entity.radius || 0.32;
      const axis = (sx, sy) => {
        const nx = entity.x + sx,
          ny = entity.y + sy;
        if (player) {
          const crate = this.room.fixtures.find(
            (f) =>
              f.kind === "crate" &&
              Math.abs(f.x - nx) < radius + 0.44 &&
              Math.abs(f.y - ny) < radius + 0.44,
          );
          if (
            crate &&
            !crate.settled &&
            this._walkable(crate.x + sx, crate.y + sy, 0.47, crate)
          ) {
            crate.x += sx;
            crate.y += sy;
          }
        }
        if (this._walkable(nx, ny, radius)) {
          entity.x = nx;
          entity.y = ny;
        }
      };
      axis(dx, 0);
      axis(0, dy);
    }
    step(dt, input, input2, input3) {
      return this.advance(dt, input, input2, input3);
    }
    advance(dt, input = {}, input2 = {}, input3 = {}) {
      if (this.status !== "active") return;
      dt = clamp(finite(dt, 0), 0, 0.15);
      input = input && typeof input === "object" ? input : {};
      const inputs = Array.isArray(input.players) ? input.players : [input, input2 || {}, input3 || {}];
      if (!this._pendingInputs)
        this._pendingInputs = this.players.map(() => ({
          dodge: false,
          skill: false,
          attackPressed: false, race: false,
        }));
      this._pendingInputs.forEach((pending, i) =>
        ["dodge", "skill", "attackPressed", "race"].forEach((k) => {
          pending[k] = pending[k] || !!(inputs[i] && inputs[i][k]);
        }),
      );
      this._accumulator += dt;
      while (this._accumulator + 1e-9 >= 1 / 60 && this.status === "active") {
        this._accumulator -= 1 / 60;
        this._tick(
          1 / 60,
          this.players.map((_, i) =>
            Object.assign({}, inputs[i] || {}, this._pendingInputs[i]),
          ),
        );
        this._pendingInputs.forEach((p) => {
          p.dodge = false;
          p.skill = false;
          p.attackPressed = false; p.race = false;
        });
      }
    }
    _tickPlayer(dt, input) {
      if (this.p.hp <= 0) {
        this.p.moving = false;
        this.p.anim = "downed";
        return;
      }
      const p = this.p;
      [
        "attackCooldown",
        "skillCooldown",
        "dodgeCooldown",
        "dodgeTime",
        "iframes",
        "guardTime",
        "attackTime", "raceCooldown", "rallyTime", "wardTime", "ambushBuffTime",
      ].forEach((k) => {
        p[k] = Math.max(0, (p[k] || 0) - dt);
      });
      p.stamina = Math.min(
        p.maxStamina,
        p.stamina + dt * (p.dodgeTime > 0 ? 0 : 24),
      );
      let mx = finite(input.x, 0),
        my = finite(input.y, 0),
        len = Math.hypot(mx, my);
      if (len > 1) {
        mx /= len;
        my /= len;
      }
      if (
        !(p.chargeTime > 0 || p.chargeDash > 0) &&
        Number.isFinite(input.aimX) &&
        Number.isFinite(input.aimY) &&
        Math.hypot(input.aimX - p.x, input.aimY - p.y) > 0.05
      )
        p.facing = Math.atan2(input.aimY - p.y, input.aimX - p.x);
      else if (
        len > 0.05 &&
        !input.attack &&
        !(p.chargeTime > 0 || p.chargeDash > 0)
      )
        p.facing = Math.atan2(my, mx);
      if (input.snapAim) p.facing = Math.round(p.facing / (Math.PI / 4)) * (Math.PI / 4);
      if (input.dodge) this._dodge(mx, my);
      if (input.skill) this._skill();
      if (input.race) this.useRaceAbility(p.playerIndex);
      if (p.chargeTime > 0 || p.chargeDash > 0) {
        this._chargeStep(dt, mx, my);
        return;
      }
      if ((input.attack || input.attackPressed) && p.dodgeTime <= 0)
        this._attack();
      if (p.dodgeTime > 0) {
        mx = p.dodgeX;
        my = p.dodgeY;
      }
      const speed =
        p.dodgeTime > 0
          ? p.classId === "rogue"
            ? 16
            : 13.5
          : this.stats.speed;
      this._move(p, mx * dt * speed, my * dt * speed, true);
      p.moving = len > 0.05 || p.dodgeTime > 0;
      p.vx = mx * speed;
      p.vy = my * speed;
      p.anim =
        p.dodgeTime > 0
          ? "dodge"
          : p.attackTime > 0
            ? "attack"
            : len > 0.05
              ? "run"
              : "idle";
      if (p.dodgeTime > 0 && this.random() < 0.3)
        this.effect("dust", p.x, p.y, 0.3, 0.25);
    }
    _cinematic(kind, actor, title, duration) {
      this.cinematic = { kind, x: actor.x, y: actor.y, ttl: duration, maxTtl: duration, title, zoom: kind === "intro" ? 1.2 : 1.12, raidId: actor.raidId };
      this.events.push(Object.assign({ type: "cinematic" }, this.cinematic));
    }
    resolveEncounter(success, index) {
      const event = this.encounter;
      if (index === undefined) index = event && event.playerIndex !== undefined ? event.playerIndex : 0;
      const p = Number.isInteger(index) ? this.players[index] : null;
      if (!event || !p) return false;
      if (this.mode === "hallway" && event.hallwayEventId) return this._resolveHallwayEncounter(event, !!success, index);
      event.resolved = true;
      if (success) { p.iframes = Math.max(p.iframes, 1); p.ambushBuffTime = 6; this.notice("Trap evaded! Your opening strikes are stronger."); }
      else { const pos = this._freePosition(5, true), kind = this.pick(D.floors[this.floorIndex].enemies); this.room.pendingSpawns.push({ kind, x: pos.x, y: pos.y, delay: this.room.encounterClock + 1 }); this.notice("The hidden patrol joins the fight!"); }
      this.encounter = null; this.events.push({ type: "encounterresult", success: !!success, playerIndex: index }); return true;
    }
    _tickSpawns(dt) {
      const r = this.room; r.encounterClock = (r.encounterClock || 0) + dt;
      if (!Array.isArray(r.pendingSpawns)) r.pendingSpawns = [];
      const ready = r.pendingSpawns.filter(spawn => spawn.delay <= r.encounterClock);
      r.pendingSpawns = r.pendingSpawns.filter(spawn => spawn.delay > r.encounterClock);
      for (const spawn of ready) { const enemy = this._spawn(spawn.kind, spawn.x, spawn.y); enemy.cooldown = Math.max(enemy.cooldown, 1.1); this.effect("poof", enemy.x, enemy.y, 1, .65, { color: D.enemies[enemy.kind].color }); this.events.push({ type: "reinforcement", kind: spawn.kind, x: enemy.x, y: enemy.y }); }
      if (r.fractures) for (const zone of r.fractures) { zone.ttl -= dt; zone.warning = zone.ttl > zone.duration; zone.active = !zone.warning; }
      if (r.fractures) r.fractures = r.fractures.filter(zone => zone.ttl > 0);
    }
    _raidLanes(e, delay = 1.4) {
      const r = this.room, safeLane = this.rand(0, 4), horizontal = D.raids[e.raidId].theme === "crystal" && this.random() < .5;
      for (let lane = 0; lane < 5; lane++) {
        if (lane === safeLane) continue;
        const x = horizontal ? r.w / 2 : 3.5 + lane * (r.w - 7) / 5, y = horizontal ? 3.5 + lane * (r.h - 7) / 5 : r.h / 2;
        const w = horizontal ? r.w - 4 : (r.w - 7) / 5 - 2.4, h = horizontal ? (r.h - 7) / 5 - 1.8 : r.h - 4;
        this._hazard(e, x, y, 1, delay, D.enemies[e.kind].damage * 1.1, e.raidId === "rot_titan" ? "root" : "beam", .7, { w, h, raidLane: true });
      }
      this.events.push({ type: "raidpattern", pattern: "lanes", safeLane, horizontal, raidId: e.raidId });
    }
    _raidFracture(e, delay = 1.5) {
      const r = this.room; if (!r.fractures) r.fractures = [];
      const theme = D.raids[e.raidId].theme, kind = theme === "moss" ? "root" : theme === "ashen" ? "lava" : "crystal";
      const count = e.phase + 1;
      for (let i = 0; i < count; i++) {
        const x = 5 + ((e.cycle * 7 + i * 11) % (r.w - 10)), y = 5 + ((e.phase * 4 + i * 7) % (r.h - 10));
        const radius = 1.6 + e.phase * .18, duration = 3;
        r.fractures.push({ x, y, radius, ttl: delay + duration, duration, warning: true, active: false, kind });
        this._hazard(e, x, y, radius, delay, D.enemies[e.kind].damage * .7, kind, duration, { fracture: true });
      }
      this.events.push({ type: "raidpattern", pattern: "fracture", raidId: e.raidId });
    }
    _summon(ownerIndex, kind = "skeleton", persistent = false, offset = 0) {
      const p = this.players[ownerIndex]; if (!p || this.summons.filter(s => s.hp > 0 && s.ownerIndex === ownerIndex).length >= 20) return null;
      const angle = offset * 2.4, pos = this._nearestFreePosition(p.x + Math.cos(angle) * 1.3, p.y + Math.sin(angle) * 1.3, .3, this.players);
      const maxHp = persistent ? kind === "ghoul" ? 58 : kind === "bone_archer" ? 32 : 44 : 22;
      const maxTtl = persistent ? ARMY_LIFETIME : PASSIVE_SUMMON_IDLE_LIFETIME;
      const summon = { id: this.id("summon"), kind, sprite: kind === "ghoul" ? "goblin" : "skeleton", ownerIndex, x: pos.x, y: pos.y, hp: maxHp, maxHp, radius: .28, ttl: maxTtl, maxTtl, persistent, moving: false, facing: p.facing, cooldown: .5, attackTime: 0, deathTime: 0 };
      this.summons.push(summon); this.effect("poof", summon.x, summon.y, .8, .6, { color: "#8ac99b" }); return summon;
    }
    _hurtSummon(summon, damage, ignoreIframes = false) {
      if (summon.hp <= 0 || (summon.iframes > 0 && !ignoreIframes)) return;
      summon.hp = Math.max(0, summon.hp - damage); summon.iframes = .55;
      if (summon.hp <= 0) {
        summon.deathTime = .7;
        this.effect(summon.kind === "ghoul" ? "impact" : "poof", summon.x, summon.y, 1, .7, { color: summon.kind === "bone_archer" ? "#b6e8c4" : "#71a87e" });
        this.events.push({ type: "summondeath", kind: summon.kind, x: summon.x, y: summon.y, ownerIndex: summon.ownerIndex });
      }
    }
    _tickSummons(dt) {
      for (const s of this.summons) {
        if (s.hp <= 0) { s.deathTime -= dt; continue; }
        const owner = this.players[s.ownerIndex]; if (!owner) { s.hp = 0; continue; }
        s.cooldown = Math.max(0, s.cooldown - dt); s.attackTime = Math.max(0, s.attackTime - dt); s.iframes = Math.max(0, (s.iframes || 0) - dt);
        const target = this.enemies.filter(e => e.hp > 0 && dist(e, s) < 15).sort((a, b) => dist(a, s) - dist(b, s))[0];
        // Army minions age even in combat; passive minions only age without a target.
        s.ttl = !s.persistent && target ? PASSIVE_SUMMON_IDLE_LIFETIME : Math.max(0, s.ttl - dt);
        if (s.ttl <= 1e-9) { s.ttl = 0; this._hurtSummon(s, s.hp, true); continue; }
        const destination = target || owner, distance = dist(s, destination), attackRange = s.kind === "bone_archer" ? 9 : 1.25;
        s.facing = Math.atan2(destination.y - s.y, destination.x - s.x); s.moving = distance > (target ? attackRange : 2);
        if (s.moving) { const flow = this._lineOfSight(s, destination) ? { x: Math.cos(s.facing), y: Math.sin(s.facing) } : this._flowDirection(s, destination); if (flow) this._move(s, flow.x * dt * (s.kind === "ghoul" ? 4.4 : 3.3), flow.y * dt * (s.kind === "ghoul" ? 4.4 : 3.3)); }
        if (target && distance <= attackRange && s.cooldown <= 0 && this._lineOfSight(s, target)) {
          s.cooldown = s.kind === "ghoul" ? .7 : s.kind === "bone_archer" ? 1.3 : 1; s.attackTime = .3;
          this._withPlayer(s.ownerIndex, () => {
            if (s.kind === "bone_archer") this._projectile(s.x, s.y, s.facing, 10, "player", "bone", 8 * this.stats.damage, 1.2, { summonId: s.id });
            else { this._hitEnemy(target, (s.persistent ? s.kind === "ghoul" ? 9 : 7 : 4) * this.stats.damage); this.effect("slash", s.x, s.y, 1.4, .2, { angle: s.facing, arc: 1.8, color: "#8fc99c", ownerIndex: s.ownerIndex }); }
          });
          this.events.push({ type: "summonattack", kind: s.kind, x: s.x, y: s.y, ownerIndex: s.ownerIndex });
        }
        const attacker = this.enemies.find(e => e.hp > 0 && e.attack && e.attack.timer <= dt && dist(e, s) < 1.8);
        if (attacker) this._hurtSummon(s, D.enemies[attacker.kind].damage * (attacker.damageMultiplier || 1) * .65);
      }
      this.summons = this.summons.filter(s => s.hp > 0 || s.deathTime > 0);
    }
    _tick(dt, inputs) {
      if (this.livingPlayers().length === 0) { this._finish(false); return; }
      const wasArenaWaiting = this.arena && this.arena.waiting;
      this.deaths.forEach(death => { death.ttl -= dt; });
      this.deaths = this.deaths.filter(death => death.ttl > 0);
      if (this.cinematic) { this.cinematic.ttl -= dt; if (this.cinematic.ttl <= 0) this.cinematic = null; return; }
      if (this.encounter) { this.encounter.ttl -= dt; if (this.encounter.ttl <= 0) this.resolveEncounter(false); return; }
      this.elapsed += dt;
      this._tickSpawns(dt); this._tickSummons(dt);
      this._tickHallway(dt);
      if (this.cinematic || this.encounter) return;
      this._transitionCooldown -= dt;
      this._navAge = (this._navAge || 0) + dt;
      if (this._navAge >= 0.35) {
        this._navAge = 0;
        this._flowCache = {};
        this._repairActors();
      }
      this.players.forEach((_, i) =>
        this._withPlayer(i, () => this._tickPlayer(dt, inputs[i] || {})),
      );
      if (this.cinematic) return;
      this._arenaEnvironment(dt);
      for (const e of this.enemies)
        if (e.hp > 0) {
          const target = this._nearestPlayer(e);
          e.targetPlayer = target.playerIndex;
          this._withPlayer(target.playerIndex, () => this._enemy(e, dt));
          if (this.cinematic) break;
        }
      if (this.cinematic) return;
      this._tickAbilities(dt); this._magnetDrops(dt); this._tickPickups(dt);
      this._projectiles(dt);
      this._hazards(dt);
      if (this.status !== "active") return;
      this._tickRevives(dt);
      this.effects.forEach((e) => {
        e.ttl -= dt;
        if (Number.isInteger(e.followPlayer) && this.players[e.followPlayer]) {
          const p = this.players[e.followPlayer];
          e.x = p.x;
          e.y = p.y + (e.offsetY || 0);
        }
      });
      this.effects = this.effects.filter((e) => e.ttl > 0).slice(-160);
      this.players.forEach((p, i) => {
        if (p.hp > 0) this._withPlayer(i, () => this._collect());
      });
      this._checkPuzzle();
      this._clearRoom();
      if (wasArenaWaiting) this._tickArenaAdvance(dt);
      if (this.status === "active" && this._transitionCooldown <= 0) {
        const exit = this.room.exits.find(
          (e) =>
            !e.locked &&
            !e.combatLocked &&
            this.livingPlayers().some((p) => dist(p, e) < 1.05),
        );
        if (exit) this._enter(exit.to, exit.dir);
      }
      if (this.events.length > 80)
        this.events.splice(0, this.events.length - 80);
    }
    _dodge(mx, my) {
      const p = this.p,
        cost = p.classId === "rogue" ? 24 : 30;
      if (p.dodgeCooldown > 0 || p.stamina < cost) return false;
      p.chargeTime = 0;
      p.chargeDash = 0;
      this.effects = this.effects.filter(
        (e) =>
          !(e.kind === "charge-windup" && e.followPlayer === p.playerIndex),
      );
      const len = Math.hypot(mx, my);
      p.dodgeX = len > 0.1 ? mx / len : Math.cos(p.facing);
      p.dodgeY = len > 0.1 ? my / len : Math.sin(p.facing);
      p.stamina -= cost;
      p.dodgeTime = p.classId === "rogue" ? 0.29 : 0.25;
      p.iframes = p.dodgeTime + 0.08;
      p.dodgeCooldown = p.classId === "rogue" ? 0.38 : 0.55;
      this.events.push({ type: "dodge" });
      return true;
    }
    _attack() {
      const p = this.p;
      if (p.attackCooldown > 0 || p.chargeTime > 0 || p.chargeDash > 0) return;
      const w = this.weapon(),
        item = this.equippedItem("weapon"),
        damage = w.damage * (item ? item.multiplier : 1) * this.stats.damage * (p.rallyTime > 0 ? 1.08 : 1) * (p.ambushBuffTime > 0 ? 1.15 : 1);
      p.attackCooldown = w.cooldown;
      p.attackTime = 0.18;
      this.events.push({
        type: "attack",
        kind: w.type,
        weapon: w.id,
        playerIndex: p.playerIndex,
      });
      if (w.type === "ranged") {
        for (let i = 0; i < (w.shots || 1); i++)
          this._projectile(
            p.x + Math.cos(p.facing) * 0.6,
            p.y + Math.sin(p.facing) * 0.6,
            p.facing + (i - ((w.shots || 1) - 1) / 2) * (w.spread || 0),
            w.speed,
            "player",
            w.projectile,
            damage,
            w.range / w.speed,
            {
              effect: w.effect,
              pierce: w.pierce || 0,
              splash: w.splash || 0,
              crit: w.crit || 0, homing: !!w.homing,
            },
          );
      } else {
        this.effect(
          w.type === "thrust" ? "thrust" : "slash",
          p.x,
          p.y,
          w.range,
          0.2,
          { angle: p.facing, arc: w.arc, color: p.classId === "necromancer" ? "#9e3046" : w.color, ownerIndex: p.playerIndex },
        );
        for (const e of this.enemies) {
          const d = dist(p, e),
            a = Math.atan2(e.y - p.y, e.x - p.x);
          if (
            e.hp > 0 &&
            d < w.range + e.radius &&
            (d < 0.8 || Math.abs(angleDiff(a, p.facing)) < w.arc / 2) &&
            this._lineOfSight(p, e)
          )
            this._hitEnemy(
              e,
              damage,
              w.effect,
              w.knockback || 0.18,
              w.crit || 0,
            );
        }
      }
    }
    _skill() {
      const p = this.p, a = this.ability();
      if (!a || this.cinematic || this.encounter || p.hp <= 0 || p.skillCooldown > 0 || p.dodgeTime > 0 || p.chargeTime > 0 || p.chargeDash > 0) return false;
      p.skillCooldown = a.cooldown; p.abilityCooldown = a.cooldown; p.activeAbility = a.weaponId;
      const power = this.stats.damage, targets = this.enemies.filter(e => e.hp > 0);
      const area = (radius, damage, effect, stun) => {
        let count = 0;
        for (const e of targets) if (dist(e, p) < radius && this._lineOfSight(p, e)) { this._hitEnemy(e, damage * power, effect, 0); if (stun) e.stun = Math.max(e.stun, e.boss ? .1 : stun); count++; }
        return count;
      };
      const fan = (count, spread, kind, damage, speed, effect, pierce, extra) => {
        for (let i = 0; i < count; i++) this._projectile(p.x, p.y, p.facing + (i - (count - 1) / 2) * spread, speed, "player", kind, damage * power, (a.range || 15) / speed, Object.assign({ effect, pierce: pierce || 0 }, extra));
      };
      if (a.kind === "army_undead") {
        for (let i = 0; i < a.count; i++) this._summon(p.playerIndex, ["skeleton", "ghoul", "bone_archer"][i % 3], true, i);
      } else if (a.kind === "rush") {
        p.chargeTime = a.windup; p.chargeAngle = p.facing; p.chargeDash = 0; p.chargeHitIds = [];
        this.effect("charge-windup", p.x, p.y, a.range, a.windup, { angle: p.chargeAngle, color: "#f4d796", followPlayer: p.playerIndex });
      } else if (a.kind === "dawn") {
        const hit = area(a.radius, a.damage, "radiant"); p.hp = Math.min(p.maxHp, p.hp + hit * 4);
        this.effect("nova", p.x, p.y, a.radius, .65, { color: "#ffe6a0" });
      } else if (a.kind === "impale") {
        for (const e of targets) if (dist(p, e) < a.range && Math.abs(angleDiff(Math.atan2(e.y - p.y, e.x - p.x), p.facing)) < .28 && this._lineOfSight(p, e)) this._hitEnemy(e, a.damage * power, null, e.boss ? 0 : 1.5);
        this.effect("charge-thrust", p.x, p.y, a.range, .35, { angle: p.facing, color: "#e5d7b8" });
      } else if (a.kind === "quake") {
        area(a.radius, a.damage, null, 1.1);
        for (const e of targets) if (e.hp > 0 && !e.boss && dist(e, p) < a.radius && this._lineOfSight(p, e)) { const angle = Math.atan2(e.y - p.y, e.x - p.x); for (let i = 0; i < 8; i++) this._move(e, Math.cos(angle) * .15, Math.sin(angle) * .15); }
        this.effect("impact", p.x, p.y, a.radius, .7, { color: "#d5c5a2" });
      } else if (a.kind === "frost_nova") {
        area(a.radius, a.damage, "frost", .4); this.projectiles = this.projectiles.filter(s => s.owner !== "enemy" || dist(s, p) > a.radius);
        this.effect("nova", p.x, p.y, a.radius, .7, { color: "#a8e4ff" });
      } else if (a.kind === "knife_fan") fan(7, .14, "knife", a.damage, 17, null, 2);
      else if (a.kind === "glacier") fan(5, .22, "frost", a.damage, 12, "frost", 3);
      else if (a.kind === "volley") fan(5, .1, "arrow", a.damage, 21, null, 2);
      else if (a.kind === "bramble") fan(9, .2, "thorn", a.damage, 12, "poison", 1, { rootDuration: 1.2 });
      else if (a.kind === "thunder") {
        targets.filter(e => dist(e, p) < a.radius && this._lineOfSight(p, e)).sort((a, b) => dist(a, p) - dist(b, p)).slice(0, 4).forEach(e => { this.effect("lightning", p.x, p.y, 0, .4, { x2: e.x, y2: e.y, color: "#dfc5ff" }); this._hitEnemy(e, a.damage * power, "chain"); });
      } else if (a.kind === "sanctuary") {
        area(a.radius, a.damage, "radiant");
        for (const ally of this.livingPlayers()) if (dist(ally, p) < a.radius) { ally.hp = Math.min(ally.maxHp, ally.hp + Math.round(ally.maxHp * .25)); this.effect("heal", ally.x, ally.y, 2, .9, { followPlayer: ally.playerIndex, color: "#b4de9b" }); }
        this.effect("nova", p.x, p.y, a.radius, .7, { color: "#fff0ad" });
      } else if (a.kind === "venom_cloud" || a.kind === "homing_prism") {
        const orb = { id: this.id("ability"), kind: a.kind, ownerIndex: p.playerIndex, x: p.x, y: p.y, time: 0, duration: a.duration, radius: a.radius, tick: 0, angle: p.facing, power, damage: a.damage };
        this.abilities.push(orb); if (a.kind === "homing_prism") p.prismTime = a.duration;
        this.effect(a.kind === "homing_prism" ? "prism-orb" : "poison-cloud", orb.x, orb.y, a.kind === "homing_prism" ? 1.2 : a.radius, a.duration, { abilityId: orb.id, color: a.kind === "homing_prism" ? "#ffc182" : "#a5d77c", angle: p.facing });
      }
      this.events.push({ type: "skill", classId: p.classId, weaponId: p.weaponId, ability: a.kind, playerIndex: p.playerIndex }); return true;
    }
    _tickAbilities(dt) {
      for (const orb of this.abilities) {
        orb.time += dt; orb.angle += dt * 4.5; orb.tick -= dt;
        const owner = this.players[orb.ownerIndex]; if (!owner) { orb.time = orb.duration; continue; }
        if (orb.kind === "homing_prism") {
          owner.prismTime = Math.max(0, orb.duration - orb.time);
          const target = this.enemies.filter(e => e.hp > 0).sort((a, b) => dist(a, orb) - dist(b, orb))[0];
          const tx = target ? target.x + Math.cos(orb.angle) * 1.1 : owner.x + Math.cos(orb.angle) * 1.5, ty = target ? target.y + Math.sin(orb.angle) * 1.1 : owner.y + Math.sin(orb.angle) * 1.5;
          const distance = Math.hypot(tx - orb.x, ty - orb.y), step = Math.min(distance, dt * 7); if (distance > .01) { orb.x += (tx - orb.x) / distance * step; orb.y += (ty - orb.y) / distance * step; }
        }
        const fx = this.effects.find(e => e.abilityId === orb.id); if (fx) { fx.x = orb.x; fx.y = orb.y; fx.angle = orb.angle; }
        if (orb.tick <= 0) {
          orb.tick = .45;
          this._withPlayer(orb.ownerIndex, () => { for (const e of this.enemies) if (e.hp > 0 && dist(e, orb) < (orb.kind === "homing_prism" ? 2.1 : orb.radius) && this._lineOfSight(orb, e)) this._hitEnemy(e, orb.damage * orb.power, orb.kind === "homing_prism" ? "fire" : "poison"); });
        }
        if (orb.time + 1e-9 >= orb.duration && orb.kind === "homing_prism") {
          this._withPlayer(orb.ownerIndex, () => { for (const e of this.enemies) if (e.hp > 0 && dist(e, orb) < orb.radius && this._lineOfSight(orb, e)) this._hitEnemy(e, 58 * orb.power, "fire"); });
          this.effect("impact", orb.x, orb.y, orb.radius, .75, { color: "#ffc18a" }); this.events.push({ type: "explosion", x: orb.x, y: orb.y, radius: orb.radius });
        }
      }
      this.abilities = this.abilities.filter(a => a.time + 1e-9 < a.duration).slice(-12);
    }
    _chargeStep(dt, mx, my) {
      const p = this.p, ability = D.weaponAbilities[p.activeAbility] || D.weaponAbilities.iron_sword; p.facing = p.chargeAngle;
      if (p.chargeTime > 0) {
        p.chargeTime = Math.max(0, p.chargeTime - dt); p.anim = "charge"; p.moving = false;
        if (p.chargeTime > 1e-8) return;
        p.chargeTime = 0; p.chargeDash = ability.duration || .7; p.iframes = Math.max(p.iframes, .25);
      }
      if (p.chargeDash > 0) {
        const amount = 10.5 * Math.min(dt, p.chargeDash), steps = Math.max(1, Math.ceil(amount / .12));
        for (let i = 0; i < steps; i++) { this._move(p, Math.cos(p.chargeAngle) * amount / steps, Math.sin(p.chargeAngle) * amount / steps, true); this._chargeHits(1.8); }
        p.chargeDash = Math.max(0, p.chargeDash - dt); p.chargeRemaining = p.chargeDash * 10.5; p.anim = "charge"; p.moving = true;
        this.effect("charge-trail", p.x, p.y, .9, .25, { angle: p.chargeAngle, color: "#e9cc90" });
        if (p.chargeDash <= 1e-8) { p.chargeDash = 0; this._chargeHits(ability.range || 4.8); p.attackTime = .28; p.attackCooldown = Math.max(p.attackCooldown, .3); this.effect("charge-thrust", p.x, p.y, ability.range || 4.8, .3, { angle: p.chargeAngle, color: "#ffe9ac", followPlayer: p.playerIndex }); this.events.push({ type: "charge", playerIndex: p.playerIndex, x: p.x, y: p.y }); }
      }
    }
    _chargeHits(range) {
      const p = this.p;
      for (const e of this.enemies) {
        const d = dist(p, e),
          angle = Math.atan2(e.y - p.y, e.x - p.x);
        if (
          e.hp <= 0 ||
          p.chargeHitIds.includes(e.id) ||
          d > range + e.radius ||
          (d > 0.8 && Math.abs(angleDiff(angle, p.chargeAngle)) > 0.5) ||
          !this._lineOfSight(p, e)
        )
          continue;
        p.chargeHitIds.push(e.id);
        this._hitEnemy(e, (D.weaponAbilities[p.activeAbility] || D.weaponAbilities.iron_sword).damage * this.stats.damage, "charge", 0);
        const knock = e.boss ? 0.35 : e.miniboss ? 1.1 : 2.1;
        for (let i = 0; i < 15; i++)
          this._move(
            e,
            (Math.cos(p.chargeAngle) * knock) / 15,
            (Math.sin(p.chargeAngle) * knock) / 15,
          );
        e.stun = e.boss ? 0.08 : 0.4;
      }
    }
    effect(kind, x, y, radius, ttl, extra) {
      this.effects.push(
        Object.assign(
          { id: this.id("fx"), kind, x, y, radius, ttl, maxTtl: ttl },
          extra,
        ),
      );
    }
    _hitEnemy(e, damage, effect, knockback, extraCrit) {
      if (e.hp <= 0) return;
      if (e.shellTime > 0) {
        const frontal = Math.abs(angleDiff(Math.atan2(this.p.y - e.y, this.p.x - e.x), e.facing)) < 1.2;
        if (effect === "charge") {
          e.shellTime = 0; e.exposedTime = 2.5;
          this.effect("impact", e.x, e.y, 2, .45, { color: "#ffe3a4" });
        } else if (frontal || e.raidId === "iron_leviathan") {
          damage *= frontal ? .4 : .7;
          this.effect("guard", e.x, e.y, 1.5, .2, { color: "#d2c1a4" });
        }
      }
      if (e.exposedTime > 0) damage *= 1.3;
      if (
        e.kind === "ironbound" &&
        !e.attack &&
        effect !== "charge" &&
        Math.abs(
          angleDiff(Math.atan2(this.p.y - e.y, this.p.x - e.x), e.facing),
        ) < 1.1
      ) {
        damage *= 0.45;
        this.effect("guard", e.x, e.y, 1.1, 0.2, { color: "#c2d0d8" });
      }
      e.lastHitPlayer = this.p.playerIndex;
      const critical = this.random() < this.stats.crit + (extraCrit || 0);
      damage = Math.round(damage * (critical ? 1.65 : 1));
      const dealt = Math.min(e.hp, damage);
      e.hp -= damage;
      if (this.p.hp > 0 && this.stats.lifesteal) this.p.hp = Math.min(this.p.maxHp, this.p.hp + dealt * this.stats.lifesteal);
      if (this.stats.effects && this.stats.effects.ignite) { e.burn = Math.max(e.burn || 0, this.stats.effects.ignite); e.dotOwnerIndex = this.p.playerIndex; }
      if (this.stats.effects && this.stats.effects.slow) e.slow = Math.max(e.slow || 0, this.stats.effects.slow);
      if (effect === "poison" || effect === "fire") e.dotOwnerIndex = this.p.playerIndex;
      e.hitTime = 0.16;
      this.effect("damage", e.x, e.y - 1, 0, 0.7, {
        text: String(damage),
        critical,
        color: critical ? "#ffe89c" : "#fff0df",
      });
      this.events.push({ type: "hit", x: e.x, y: e.y, damage, critical });
      if (knockback && !e.boss) {
        const a = Math.atan2(e.y - this.p.y, e.x - this.p.x);
        this._move(e, Math.cos(a) * knockback, Math.sin(a) * knockback);
        e.stun = 0.12;
      }
      if (effect === "frost") e.slow = 3;
      if (effect === "poison") e.poison = 4;
      if (effect === "fire") e.burn = 2.5;
      if (effect === "chain") {
        const targets = this.enemies
          .filter((v) => v.id !== e.id && v.hp > 0 && dist(v, e) < 5)
          .sort((a, b) => dist(a, e) - dist(b, e))
          .slice(0, 2);
        targets.forEach((v) => {
          this.effect("lightning", e.x, e.y, 0, 0.25, {
            x2: v.x,
            y2: v.y,
            color: "#dbc4ff",
          });
          this._hitEnemy(v, damage * 0.65, null, 0, -0.2);
        });
      }
      if (e.hp <= 0) this._kill(e, effect);
    }
    _kill(e, effect) {
      if (e.dead) return;
      e.dead = true;
      e.hp = 0;
      this.kills++;
      const ownerIndex = Number.isInteger(e.lastHitPlayer) ? e.lastHitPlayer : this.p.playerIndex;
      const owner = this.players[ownerIndex];
      if (owner) {
        owner.personalKills = (owner.personalKills || 0) + 1;
        if (owner.hp > 0) owner.hp = Math.min(owner.maxHp, owner.hp + (owner.stats.onKillHeal || 0));
        if (owner.classId === "necromancer" && owner.personalKills % 5 === 0) this._summon(ownerIndex, "skeleton", false);
      }
      if (e.boss || e.miniboss) {
        this.deaths.push({ kind: e.kind, x: e.x, y: e.y, ttl: e.raid ? 4 : 2.2, maxTtl: e.raid ? 4 : 2.2, boss: e.boss, raid: e.raid, raidId: e.raidId, phase: e.phase, sprite: e.sprite, color: D.enemies[e.kind].color });
        if (e.boss) this._cinematic("death", e, (e.raid ? D.raids[e.raidId].name : e.name) + " falls", e.raid ? 2.4 : 1.4);
      }
      this.effect("poof", e.x, e.y, e.boss ? 2 : 0.8, 0.5, {
        color: D.enemies[e.kind].color,
      });
      this.events.push({
        type: "kill",
        x: e.x,
        y: e.y,
        kind: e.kind,
        boss: e.boss,
      });
      this._xp((e.boss ? 100 : e.miniboss ? 65 : 13 + this.floorIndex * 4) + (this.mode === "hallway" ? Math.min(120, this.hallway.depth * 2) : 0));
      this.drops.push({
        id: this.id("drop"),
        kind: "coin",
        x: e.x,
        y: e.y,
        amount: Math.round(
          (e.boss ? 65 : e.miniboss ? 30 : this.rand(4, 9)) * this.stats.gold *
            (this.mode === "hallway" ? 1 + Math.min(this.hallway.depth, 100) * .08 : 1),
        ),
      });
      if (effect === "radiant" && this.p.hp > 0)
        this.p.hp = Math.min(this.p.maxHp, this.p.hp + 2);
      if (
        e.boss ||
        e.miniboss ||
        this.random() < (D.enemies[e.kind].elite ? 0.32 : 0.13)
      )
        this.drops.push({
          id: this.id("drop"),
          kind: "item",
          x: e.x + 0.6,
          y: e.y + 0.3,
          item: this.rollItem(e.boss ? 0.6 : e.miniboss ? 0.35 : 0),
        });
      if (!e.boss && this.random() < 0.11)
        this.drops.push({
          id: this.id("drop"),
          kind: "health",
          x: e.x - 0.6,
          y: e.y,
          amount: 12,
        });
      if (!e.boss && this.random() < (this.expedition.potionChance || 0))
        this.drops.push({
          id: this.id("drop"),
          kind: "potion",
          x: e.x + 0.4,
          y: e.y,
          amount: 1,
        });
      if (e.boss || e.miniboss)
        this.hazards = this.hazards.filter((h) => h.source !== e.id);
    }
    _xp(amount) {
      this.players.forEach((_, i) =>
        this._withPlayer(i, () => this._xpOne(amount)),
      );
    }
    _xpOne(amount) {
      const p = this.p;
      p.xp = Math.min(999999, p.xp + amount);
      while (p.xp >= p.nextXp && p.level < 100) {
        p.xp -= p.nextXp;
        p.level++;
        p.nextXp = Math.min(999999, Math.round(p.nextXp * 1.36));
        this._stats();
        if (p.hp > 0) p.hp = Math.min(p.maxHp, p.hp + 26);
        this.effect("levelup", p.x, p.y, 3, 1, { followPlayer: p.playerIndex, color: "#f2d28e" });
        this.events.push({
          type: "levelup",
          level: p.level,
          playerIndex: p.playerIndex,
        });
        this.notice(
          "Level " + p.level + "! Health restored. Your attacks grow stronger.",
        );
      }
    }
    _hurt(damage, sourceX, sourceY, index) {
      if (index !== undefined)
        return this._withPlayer(index, () =>
          this._hurt(damage, sourceX, sourceY),
        );
      const p = this.p;
      if (p.hp <= 0 || p.iframes > 0 || this.status !== "active") return;
      damage = Math.max(
        1,
        Math.round(
          damage *
            (1 - Math.min(0.55, this.stats.defense)) *
            (p.guardTime > 0 ? 0.22 : 1) * (p.rallyTime > 0 ? .92 : 1) - (this.stats.effects && this.stats.effects.ward || 0),
        ),
      );
      if (p.wardTime > 0 && p.wardHp > 0) { const absorbed = Math.min(damage, p.wardHp); p.wardHp -= absorbed; damage -= absorbed; }
      p.hp = Math.max(0, p.hp - damage);
      if (this.stats.thorns > 0 && Number.isFinite(sourceX)) {
        const attacker = this.enemies.filter(e => e.hp > 0 && Math.hypot(e.x - sourceX, e.y - sourceY) < 1.5).sort((a, b) => dist(a, p) - dist(b, p))[0];
        if (attacker) this._hitEnemy(attacker, this.stats.thorns);
      }
      p.iframes = 0.68;
      this.effect("damage", p.x, p.y - 1, 0, 0.7, {
        text: "-" + damage,
        color: "#ff9c9c",
        player: true,
      });
      this.events.push({
        type: "damage",
        damage,
        x: p.x,
        y: p.y,
        playerIndex: p.playerIndex,
      });
      if (Number.isFinite(sourceX)) {
        const a = Math.atan2(p.y - sourceY, p.x - sourceX);
        this._move(p, Math.cos(a) * 0.45, Math.sin(a) * 0.45, true);
      }
      if (p.hp <= 0) {
        p.downed = true;
        p.reviveProgress = 0;
        p.beingRevived = false;
        p.revivedBy = null;
        p.dodgeTime = 0;
        p.chargeTime = 0;
        p.chargeDash = 0;
        if (this.livingPlayers().length === 0) this._finish(false);
        else {
          this.notice(
            "Player " +
              (p.playerIndex + 1) +
              " is down! Stay beside them for 3 seconds to revive.",
          );
          this.events.push({ type: "downed", playerIndex: p.playerIndex });
        }
      }
    }
    _enemy(e, dt) {
      const b = D.enemies[e.kind];
      e.exposedTime = Math.max(0, (e.exposedTime || 0) - dt);
      if (e.shellTime > 0) {
        e.shellTime = Math.max(0, e.shellTime - dt);
        if (e.shellTime === 0) e.exposedTime = 2.5;
      }
      e.hitTime = Math.max(0, e.hitTime - dt);
      e.stun = Math.max(0, e.stun - dt);
      e.slow = Math.max(0, e.slow - dt);
      e.dotTimer -= dt;
      if ((e.poison > 0 || e.burn > 0) && e.dotTimer <= 0) {
        e.dotTimer = 0.5;
        const damage = (e.poison > 0 ? 4 : 0) + (e.burn > 0 ? 3 : 0);
        e.hp -= damage;
        this.effect("damage", e.x, e.y - 0.8, 0, 0.5, {
          text: String(damage),
          color: e.poison > 0 ? "#b4e782" : "#ffb178",
        });
        if (e.hp <= 0) {
          this._withPlayer(Number.isInteger(e.dotOwnerIndex) ? e.dotOwnerIndex : this.p.playerIndex, () => { e.lastHitPlayer = this.p.playerIndex; this._kill(e); });
          return;
        }
      }
      e.poison = Math.max(0, e.poison - dt);
      e.burn = Math.max(0, e.burn - dt);
      const ratio = e.hp / e.maxHp,
        earlyFinal =
          this.mode === "arena" && this.arena.modifier === "unyielding",
        phase = e.boss
          ? ratio < (earlyFinal ? 0.48 : 0.32)
            ? 3
            : ratio < 0.65
              ? 2
              : 1
          : ratio < 0.5
            ? 2
            : 1;
      if (phase > e.phase) {
        e.phase = phase;
        this.effect("nova", e.x, e.y, 4, 0.65, { color: b.color });
        if (e.raid) { this._cinematic("phase", e, "Phase " + phase + " · " + D.raids[e.raidId].name, 1.25); this._raidFracture(e); return; }
      }
      const d = dist(e, this.p),
        a = Math.atan2(this.p.y - e.y, this.p.x - e.x);
      e.facing = a;
      if (e.attack) {
        e.attack.timer -= dt;
        e.anim = "windup";
        if (e.attack.timer <= 0) {
          const resolvedAttack = e.attack, resolvedKind = resolvedAttack.kind;
          this._executeEnemy(e, resolvedAttack);
          if (e.attack === resolvedAttack) e.attack = null;
          const recovery = { lunge: 1.4, sweep: 1.55, spreadshot: 2.25, markedshot: 2.4, pounce: 1.65 }[resolvedKind];
          e.cooldown =
            (e.boss
              ? 1.25 - e.phase * 0.13
              : e.miniboss
                ? 1.3
                : recovery || (b.style === "ranged" ? 1.7 : 1.05)) +
            this.random() * 0.35;
          if (e.boss || e.miniboss) e.cooldown *= .85;
        }
        return;
      }
      e.cooldown -=
        dt *
        (e.slow > 0 ? 0.6 : 1) *
        (this.mode === "arena" && this.arena.modifier === "relentless"
          ? 1.35
          : 1);
      e.anim = "run";
      if (e.stun > 0) return;
      if (
        e.cooldown <= 0 &&
        (e.boss ||
          e.miniboss ||
          b.style === "ranged" ||
          b.style === "ritualist" ||
          d < (b.style === "dash" ? 7 : b.style === "armored" ? 4.5 : b.style === "melee" ? (e.cycle % 3 === 1 ? 4.5 : 2.6) : 2.1))
      ) {
        this._windup(e);
        return;
      }
      let moveA = a,
        speed =
          b.speed *
          (this.expedition.enemySpeed || 1) *
          (e.slow > 0 ? 0.47 : 1) *
          (this.mode === "arena" && this.arena.modifier === "relentless"
            ? 1.18
            : 1);
      if (b.style === "ranged" || b.style === "ritualist") {
        if (d < 5) moveA += Math.PI;
        else if (d < 9) moveA += Math.PI / 2;
      } else if (e.boss && d < 5) moveA += Math.PI / 2;
      else if (d < 1.3) speed = 0;
      const oldX = e.x,
        oldY = e.y;
      let dx = Math.cos(moveA),
        dy = Math.sin(moveA);
      const direct =
        this._lineOfSight(e, this.p) &&
        this._walkable(e.x + dx * 0.8, e.y + dy * 0.8, e.radius || 0.4);
      if (!direct && d > 1.6) {
        const flow = this._flowDirection(e, this.p);
        if (flow) {
          dx = flow.x;
          dy = flow.y;
        }
      }
      this._move(e, dx * speed * dt, dy * speed * dt);
      if (Math.abs(e.x - oldX) + Math.abs(e.y - oldY) < 0.002 && speed > 0) {
        const flow = this._flowDirection(e, this.p);
        if (flow) this._move(e, flow.x * speed * dt, flow.y * speed * dt);
      }
      // A little separation keeps groups readable and prevents stacked attackers.
      for (const other of this.enemies)
        if (other !== e && other.hp > 0) {
          const dd = dist(e, other);
          if (dd < 0.72 && dd > 0.01)
            this._move(
              e,
              ((e.x - other.x) / dd) * dt,
              ((e.y - other.y) / dd) * dt,
            );
        }
    }
    _specialWindup(e, kind, delay) {
      const b = D.enemies[e.kind], r = this.room, a = e.attack;
      if (kind === "iron_dash") this.effect("telegraph", e.x, e.y, 11, delay, { angle: a.angle, color: b.color });
      if (kind === "iron_shell" || kind === "duelist_guard") {
        this.effect("guard", e.x, e.y, e.raid ? 3 : 1.7, delay, { color: b.color });
        if (kind === "duelist_guard") e.shellTime = delay + .8;
      }
      if (kind === "crushing_cross") {
        this._hazard(e, a.x, r.h / 2, 1, delay, b.damage, "beam", .65, { w: 2.1, h: r.h - 4 });
        this._hazard(e, r.w / 2, a.y, 1, delay + .28, b.damage, "beam", .65, { w: r.w - 4, h: 2.1 });
        if (e.phase >= 3) this._hazard(e, e.x, e.y, 2.8, delay + .6, b.damage * .8, "quake", .3);
      }
      if (kind === "choir_beams") {
        a.horizontal = this.random() < .5;
        const center = a.horizontal ? a.y : a.x, length = a.horizontal ? r.h : r.w;
        for (let i = -1; i <= 1; i++) {
          const line = clamp(center, 7, length - 7) + i * 4.5;
          this._hazard(e, a.horizontal ? r.w / 2 : line, a.horizontal ? line : r.h / 2,
            1, delay + (i + 1) * .16, b.damage, "beam", .55,
            { w: a.horizontal ? r.w - 4 : 1.45, h: a.horizontal ? 1.45 : r.h - 4, choirBeam: true });
        }
      }
      if (kind === "tidal_rows") {
        const gap = 6 + this.random() * (r.w - 12), halfGap = 3;
        a.safeGap = gap;
        for (let row = 0; row < 3; row++) {
          const y = 5 + row * (r.h - 10) / 2, left = gap - halfGap - 2, right = r.w - 2 - gap - halfGap;
          if (left > 0) this._hazard(e, 2 + left / 2, y, 1, delay + row * .42, b.damage, "root", .7, { w: left, h: 1.8, tide: true });
          if (right > 0) this._hazard(e, gap + halfGap + right / 2, y, 1, delay + row * .42, b.damage, "root", .7, { w: right, h: 1.8, tide: true });
        }
      }
      if (kind === "bog_ring" || kind === "resonance") {
        const gapAngle = a.angle + Math.PI, count = kind === "resonance" ? 12 : 10;
        for (let ring = 0; ring < (e.raid ? 2 : 1); ring++) for (let i = 0; i < count; i++) {
          const angle = i * TAU / count + e.cycle * .19;
          if (Math.abs(angleDiff(angle, gapAngle)) < .62) continue;
          const radius = 3.5 + ring * 2.6, x = e.x + Math.cos(angle) * radius, y = e.y + Math.sin(angle) * radius;
          if (x < 2 || y < 2 || x > r.w - 2 || y > r.h - 2) continue;
          this._hazard(e, x, y, kind === "resonance" ? .95 : 1.1, delay + ring * .45, b.damage * .8,
            kind === "resonance" ? "crystal" : "spore", .55, { ringGap: true });
        }
      }
      if (["summon", "brood_call", "tidal_brood"].includes(kind)) {
        const free = Math.min(4 - this.enemies.filter(v => v.hp > 0 && v.summon).length, e.phase + 1);
        a.summonPositions = [];
        for (let i = 0; i < free; i++) {
          const pos = this._freePosition(4);
          a.summonPositions.push(pos);
          this.effect("poof", pos.x, pos.y, 1.6, delay, { color: b.color });
        }
      }
      if (kind === "glass_blink") {
        const pos = this._freePosition(5);
        a.destX = pos.x; a.destY = pos.y;
        this.effect("poof", pos.x, pos.y, 2.2, delay, { color: b.color });
      }
      if (["choir_orbit", "brine_bounce", "mirror_volley"].includes(kind))
        this.effect("nova", e.x, e.y, e.raid ? 3.5 : 2, delay, { color: b.color });
      if (kind === "undertow") {
        // The target remains fixed throughout the warning, leaving time to escape.
        this._hazard(e, a.x, a.y, 3.2, delay + .5, b.damage, "root", 1.2);
        this.effect("telegraph", a.x, a.y, 3.2, delay + .5, { color: b.color });
      }
      if (kind === "furnace_salvo" || kind === "ember_feint") {
        for (let i = -1; i <= 1; i++) this._hazard(e, clamp(a.x + i * 3.5, 2, r.w - 2), a.y,
          1.35, delay + Math.abs(i) * .2, b.damage * .8, "meteor", .3);
      }
      if (["iron_dash", "crushing_cross", "iron_shell", "furnace_salvo", "choir_beams", "choir_orbit", "resonance", "tidal_rows", "brine_bounce", "tidal_brood", "undertow", "bog_ring"].includes(kind))
        this.events.push({ type: "raidpattern", pattern: kind, raidId: e.raidId, safeGap: a.safeGap });
    }
    _executeSpecial(e, a, damage) {
      const b = D.enemies[e.kind];
      if (a.kind === "iron_shell" || a.kind === "duelist_guard") {
        e.shellTime = a.kind === "iron_shell" ? 3.2 : 1.8;
        this.effect("guard", e.x, e.y, e.raid ? 3 : 1.8, e.shellTime, { color: b.color });
      }
      if (a.kind === "iron_dash") {
        for (let i = 0; i < 40; i++) {
          this._move(e, Math.cos(a.angle) * .25, Math.sin(a.angle) * .25);
          for (const p of this.livingPlayers()) if (dist(e, p) < 1.4 && this._lineOfSight(e, p)) this._hurt(damage, e.x, e.y, p.playerIndex);
        }
        e.shellTime = 0; e.exposedTime = 2.8;
        this.effect("impact", e.x, e.y, 3, .6, { color: b.color });
      }
      if (a.kind === "choir_orbit") {
        const count = 6 + e.phase * 2, radius = 3;
        for (let i = 0; i < count; i++) {
          const angle = i * TAU / count;
          this._projectile(e.x + Math.cos(angle) * radius, e.y + Math.sin(angle) * radius,
            angle + Math.PI / 2, 5, "enemy", "crystal", damage * .6, 5.5,
            { orbitOwner: e.id, orbitAngle: angle, orbitRadius: radius, orbitTime: 2.2 });
        }
      }
      if (a.kind === "brine_bounce" || a.kind === "mirror_volley") {
        const count = a.kind === "brine_bounce" ? 5 + e.phase * 2 : 3;
        for (let i = 0; i < count; i++) this._projectile(e.x, e.y, a.angle + (i - (count - 1) / 2) * .25,
          a.kind === "brine_bounce" ? 5.3 : 7, "enemy", a.kind === "brine_bounce" ? "spore" : "crystal", damage * .65, 4.2, { bounces: a.kind === "brine_bounce" ? 2 : 1 });
      }
      if (a.kind === "furnace_salvo" || a.kind === "ember_feint") {
        if (a.kind === "ember_feint") for (let i = 0; i < 12; i++) this._move(e, -Math.cos(a.angle) * .18, -Math.sin(a.angle) * .18);
        for (let i = -2; i <= 2; i++) this._projectile(e.x, e.y, a.angle + i * .28, 6.2, "enemy", "ember", damage * .7, 3);
      }
      if (a.kind === "glass_blink") {
        this.effect("poof", e.x, e.y, 1.7, .45, { color: b.color });
        const pos = this._nearestFreePosition(a.destX, a.destY, e.radius, [...this.players, ...this.enemies.filter(v => v !== e && v.hp > 0)]);
        e.x = pos.x; e.y = pos.y;
        // The arrival volley has its own warning, so teleporting cannot hit instantly.
        e.attack = { kind: "prismfan", angle: Math.atan2(this.p.y - e.y, this.p.x - e.x), timer: .7, duration: .7 };
        this.effect("telegraph", e.x, e.y, 5, .7, { angle: e.attack.angle, color: b.color });
      }
      if (["summon", "brood_call", "tidal_brood"].includes(a.kind)) {
        const kind = a.kind === "summon" ? "mushroom" : "slime";
        const positions = a.summonPositions || [this._freePosition(4)];
        for (const pos of positions) {
          if (this.enemies.filter(v => v.hp > 0 && v.summon).length >= 4 || this.enemies.filter(v => v.hp > 0).length >= 28) break;
          const add = this._spawn(kind, pos.x, pos.y, { scale: .7, summon: true });
          add.cooldown = 1.3;
          this.effect("poof", add.x, add.y, 1.4, .6, { color: b.color });
        }
      }
    }
    _bossPatterns(e) {
      let patterns;
      if (e.raid) patterns = D.raids[e.raidId].patterns;
      else if (e.miniboss) patterns = D.enemies[e.kind].patterns || {
        bone_captain: ["charge", "fan", "sweep"],
        root_brute: ["quake", "spores", "roots"],
        prism_sentinel: ["prismfan", "cross", "orbits"],
      }[e.kind] || ["strike", "lunge", "sweep"];
      else patterns = {
        cinder_king: ["fan", "charge", "meteors", "ring"],
        bloom_matriarch: ["roots", "spores", "summon", "quake"],
        archivist: ["prismfan", "cross", "orbits", "blink"],
      }[e.kind] || ["strike", "charge", "quake"];
      const unlock = { ring: 2, blink: 2, orbits: 2, raid_fracture: 2, furnace_salvo: 2,
        resonance: 2, undertow: 2, bog_ring: 2, ember_feint: 2, mirror_volley: 2 };
      const liveAdds = this.enemies.filter(v => v.hp > 0 && v.summon).length;
      return patterns.filter(kind => e.phase >= (unlock[kind] || 1) &&
        (!(["summon", "brood_call", "tidal_brood"].includes(kind)) || liveAdds < 4) &&
        (!(e.kind === "bone_captain" && kind === "sweep") || e.phase > 1) &&
        (!(e.kind === "root_brute" && kind === "roots") || e.phase > 1));
    }
    _bossPattern(e) {
      const patterns = this._bossPatterns(e), ready = e.patternReady || (e.patternReady = {});
      const alternatives = patterns.filter(kind => kind !== e.lastPattern);
      let pool = (alternatives.length ? alternatives : patterns).filter(kind => !(ready[kind] > e.cycle));
      if (!pool.length) pool = alternatives.length ? alternatives : patterns;
      const weights = pool.map(kind => {
        const advanced = ["raid_lanes", "raid_fracture", "crushing_cross", "choir_beams", "tidal_rows", "meteors", "cross", "roots"].includes(kind);
        const close = ["charge", "iron_dash", "lunge", "sweep", "quake"].includes(kind);
        return 1 + (advanced ? (e.phase - 1) * .7 : 0) + (close && dist(e, this.p) < 6 ? .45 : 0);
      });
      let roll = this.random() * weights.reduce((sum, weight) => sum + weight, 0), chosen = pool[pool.length - 1];
      for (let i = 0; i < pool.length; i++) { roll -= weights[i]; if (roll < 0) { chosen = pool[i]; break; } }
      const cooldown = { summon: 3, brood_call: 3, tidal_brood: 3, blink: 3, glass_blink: 3, iron_shell: 3, duelist_guard: 3, choir_orbit: 3, raid_fracture: 3 }[chosen] || 1;
      ready[chosen] = e.cycle + cooldown;
      e.lastPattern = chosen;
      return chosen;
    }
    _windup(e) {
      const b = D.enemies[e.kind];
      e.cycle++;
      let kind = b.attackPatterns ? b.attackPatterns[(e.cycle - 1) % b.attackPatterns.length] : b.style === "ranged" ? "shot" : b.style === "dash" ? "dash" : "strike";
      if (b.style === "armored")
        kind = dist(e, this.p) > 2.4 ? "shieldrush" : "cleave";
      if (b.style === "ritualist") kind = e.cycle % 2 ? "hex" : "mend";
      if (e.miniboss || e.boss || e.raid) kind = this._bossPattern(e);
      const windup = { raid_lanes: 1.4, raid_fracture: 1.5, iron_dash: 1.2, crushing_cross: 1.45,
        iron_shell: 1.1, furnace_salvo: 1.25, choir_beams: 1.45, choir_orbit: 1.25, resonance: 1.3,
        tidal_rows: 1.5, brine_bounce: 1.2, tidal_brood: 1.25, undertow: 1.4, bog_ring: 1.2,
        duelist_guard: .9, ember_feint: 1, brood_call: 1.15, glass_blink: 1, mirror_volley: 1.1,
        strike: .5, shot: .5, dash: .5, lunge: .72, sweep: .82, spreadshot: .75, markedshot: 1, pounce: .8 }[kind] || (kind === "charge" ? .85 : .95);
      e.attack = {
        kind,
        timer: windup,
        duration: windup,
        x: this.p.x,
        y: this.p.y,
        angle: e.facing,
      };
      if (kind === "raid_lanes") this._raidLanes(e, windup);
      if (kind === "raid_fracture") this._raidFracture(e, windup);
      this._specialWindup(e, kind, windup);
      if (kind === "sweep") this._hazard(e, e.x, e.y, 2.5, windup, b.damage * .9, "sweep", .22, { angle: e.facing, arc: Math.PI * 1.3 });
      if (kind === "markedshot") this._hazard(e, this.p.x, this.p.y, 1.4, windup, b.damage * .85, b.projectile === "spore" ? "spore" : "markedshot", b.projectile === "spore" ? .8 : .22);
      if (kind === "hex")
        this._hazard(
          e,
          this.p.x,
          this.p.y,
          1.65,
          windup,
          b.damage,
          "root",
          0.7,
        );
      if (kind === "mend")
        this.effect("heal", e.x, e.y, 2.5, windup, { color: "#94cc86" });
      if (kind === "cleave")
        this._hazard(
          e,
          e.x + Math.cos(e.facing) * 1.1,
          e.y + Math.sin(e.facing) * 1.1,
          1.9,
          windup,
          b.damage,
          "strike",
        );
      if (["strike", "quake", "roots", "meteors", "cross"].includes(kind)) {
        if (kind === "strike")
          this._hazard(
            e,
            e.x + Math.cos(e.facing) * 1.3,
            e.y + Math.sin(e.facing) * 1.3,
            1.35,
            windup,
            b.damage,
            "strike",
          );
        if (kind === "quake") {
          this._hazard(
            e,
            e.x,
            e.y,
            e.miniboss ? 4 : 5,
            windup,
            b.damage,
            "quake",
          );
          if (e.phase > 1)
            this._hazard(
              e,
              this.p.x,
              this.p.y,
              2.3,
              windup + 0.3,
              b.damage * 0.7,
              "spore",
            );
        }
        if (kind === "roots" || kind === "meteors") {
          const count = kind === "roots" ? 3 + e.phase : 2 + e.phase;
          for (let i = 0; i < count; i++)
            this._hazard(
              e,
              clamp(this.p.x + (i ? this.rand(-5, 5) : 0), 2, this.room.w - 2),
              clamp(this.p.y + (i ? this.rand(-5, 5) : 0), 2, this.room.h - 2),
              kind === "roots" ? 1.7 : 2,
              windup + i * 0.16,
              b.damage,
              kind === "roots" ? "root" : "meteor",
              kind === "roots" ? 1.4 : 0.25,
            );
        }
        if (kind === "cross") {
          this._hazard(
            e,
            this.p.x,
            this.room.h / 2,
            1,
            windup,
            b.damage,
            "beam",
            0.55,
            { w: 1.5, h: this.room.h - 2 },
          );
          this._hazard(
            e,
            this.room.w / 2,
            this.p.y,
            1,
            windup,
            b.damage,
            "beam",
            0.55,
            { w: this.room.w - 2, h: 1.5 },
          );
        }
      }
      if (["charge", "dash", "shieldrush", "lunge", "pounce"].includes(kind))
        this.effect("telegraph", e.x, e.y, kind === "lunge" ? 3 : kind === "pounce" ? 3.5 : 9, windup, {
          angle: e.facing,
          color: b.color,
        });
      if (
        e.boss &&
        this.mode === "arena" &&
        this.arena.modifier === "overgrown"
      ) {
        for (const p of this.livingPlayers())
          this._hazard(
            e,
            p.x,
            p.y,
            1.5,
            windup + 0.3,
            b.damage * 0.65,
            "root",
            1,
          );
      }
      this.events.push({ type: "windup", x: e.x, y: e.y, kind });
    }
    _executeEnemy(e, a) {
      const b = D.enemies[e.kind],
        damage = b.damage * (e.damageMultiplier || 1) * (this.story.choices.bargain === "cursed" ? 1.1 : 1) * (this.mode === "adventure" && this.campaign ? this.campaign.enemyDamageMultiplier : 1) * (e.raid ? 1.2 : 1),
        phase = e.phase;
      this._executeSpecial(e, a, damage);
      if (
        e.boss &&
        this.mode === "arena" &&
        this.arena.modifier === "stormbound"
      ) {
        for (let i = -1; i <= 1; i++)
          this._projectile(
            e.x,
            e.y,
            a.angle + i * 0.3,
            6.8,
            "enemy",
            "crystal",
            damage * 0.5,
            3,
          );
      }
      if (a.kind === "spreadshot") for (let i = -1; i <= 1; i++) this._projectile(e.x, e.y, a.angle + i * .18, 5.8 + this.floorIndex * .5, "enemy", b.projectile || "ember", damage * .72, 3);
      if (a.kind === "shot")
        this._projectile(
          e.x,
          e.y,
          a.angle,
          6.3 + this.floorIndex,
          "enemy",
          b.projectile || "ember",
          damage,
          3,
        );
      if (a.kind === "fan" || a.kind === "prismfan") {
        const count = a.kind === "prismfan" ? 5 + phase * 2 : 3 + phase * 2;
        for (let i = 0; i < count; i++)
          this._projectile(
            e.x,
            e.y,
            a.angle + (i - (count - 1) / 2) * 0.21,
            6 + phase * 0.6,
            "enemy",
            a.kind === "fan" ? "ember" : "crystal",
            damage * 0.75,
            3.5,
          );
      }
      if (a.kind === "spores" || a.kind === "ring" || a.kind === "orbits") {
        const count = 8 + phase * 3;
        for (let i = 0; i < count; i++)
          this._projectile(
            e.x,
            e.y,
            (i / count) * TAU + e.cycle * 0.25,
            a.kind === "spores" ? 4.5 : 5.8,
            "enemy",
            a.kind === "spores"
              ? "spore"
              : a.kind === "ring"
                ? "ember"
                : "crystal",
            damage * 0.7,
            4,
          );
      }
      if (a.kind === "mend") {
        const targets = this.enemies
          .filter((v) => v.hp > 0 && !v.boss && !v.miniboss && dist(v, e) < 8)
          .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)
          .slice(0, 2);
        for (const ally of targets) {
          const heal = Math.round(ally.maxHp * 0.18);
          ally.hp = Math.min(ally.maxHp, ally.hp + heal);
          this.effect("heal", ally.x, ally.y, 1.5, 0.6, { color: "#a5d992" });
        }
      }
      if (["charge", "dash", "shieldrush", "lunge", "pounce"].includes(a.kind)) {
        const length = a.kind === "charge" ? 9 : a.kind === "lunge" ? 3 : a.kind === "pounce" ? 3.5 : 5,
          steps = 30;
        for (let i = 0; i < steps; i++) {
          this._move(
            e,
            (Math.cos(a.angle) * length) / steps,
            (Math.sin(a.angle) * length) / steps,
          );
          for (const p of this.livingPlayers())
            if (dist(e, p) < 1.25 && this._lineOfSight(e, p)) this._hurt(damage * (a.kind === "lunge" ? .85 : 1), e.x, e.y, p.playerIndex);
        }
        this.effect("dust", e.x, e.y, 1, 0.5);
        if (e.kind === "ash_duelist") { e.shellTime = 0; e.exposedTime = 1.5; }
        if (a.kind === "pounce") this._hazard(e, e.x, e.y, 1.7, .4, b.damage * .8, e.kind === "slime" ? "spore" : "pounce", .6);
      }
      if (a.kind === "blink") {
        this.effect("poof", e.x, e.y, 2, 0.5, { color: b.color });
        const pos = this._freePosition(5);
        e.x = pos.x;
        e.y = pos.y;
        for (let i = 0; i < 12; i++)
          this._projectile(
            e.x,
            e.y,
            (i * TAU) / 12,
            5.5,
            "enemy",
            "crystal",
            damage * 0.65,
            3.5,
          );
      }
    }
    _hazard(e, x, y, radius, delay, damage, kind, duration, extra) {
      if (this.hazards.length >= 70) return;
      this.hazards.push(
        Object.assign(
          {
            id: this.id("hazard"),
            source: e.id,
            x,
            y,
            radius,
            kind,
            warning: true,
            delay,
            time: delay,
            maxTime: delay,
            duration: duration || 0.22,
            damage:
              damage * (e.damageMultiplier || 1) * (this.story.choices.bargain === "cursed" ? 1.1 : 1),
            tick: 0,
          },
          extra,
        ),
      );
    }
    _hazards(dt) {
      for (const h of this.hazards) {
        h.time -= dt;
        if (h.warning && h.time <= 0) {
          h.warning = false;
          h.time = h.duration;
          this.effect(
            h.kind === "beam" ? "flash" : "impact",
            h.x,
            h.y,
            h.radius,
            0.4,
            { color: h.kind === "root" ? "#9bd387" : "#f5b38c" },
          );
        }
        if (!h.warning)
          for (const p of this.livingPlayers()) {
            if (
              h.w
                ? Math.abs(p.x - h.x) < h.w / 2 + 0.2 &&
                  Math.abs(p.y - h.y) < h.h / 2 + 0.2
                : dist(p, h) < h.radius + 0.2
            ) {
              if (h.arc && Math.abs(angleDiff(Math.atan2(p.y - h.y, p.x - h.x), h.angle)) > h.arc / 2) continue;
              this._hurt(h.damage, h.x, h.y, p.playerIndex);
            }
          }
      }
      for (const h of this.hazards) if (!h.warning) for (const summon of this.summons) {
        if (summon.hp > 0 && (h.w ? Math.abs(summon.x - h.x) < h.w / 2 + .2 && Math.abs(summon.y - h.y) < h.h / 2 + .2 : dist(summon, h) < h.radius + .2)) this._hurtSummon(summon, h.damage);
      }
      this.hazards = this.hazards.filter((h) => h.warning || h.time > 0);
    }
    _projectile(x, y, angle, speed, owner, kind, damage, ttl, extra) {
      if (this.projectiles.length >= 150) return;
      this.projectiles.push(
        Object.assign(
          {
            id: this.id("projectile"),
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            angle,
            owner,
            playerIndex: owner === "player" ? this.p.playerIndex : null,
            ownerIndex: owner === "player" ? this.p.playerIndex : null,
            bloody: owner === "player" && this.p.classId === "necromancer",
            kind,
            damage,
            ttl,
            radius: owner === "player" ? 0.2 : 0.25,
            hitIds: [],
            pierce: 0,
          },
          extra,
        ),
      );
    }
    _projectiles(dt) {
      for (const s of this.projectiles) {
        s.ttl -= dt;
        if (s.orbitTime > 0) {
          const owner = this.enemies.find(e => e.id === s.orbitOwner && e.hp > 0);
          if (!owner) s.ttl = 0;
          else {
            s.orbitTime = Math.max(0, s.orbitTime - dt);
            s.orbitAngle += dt * 1.45;
            s.orbitRadius += dt * .55;
            const nextX = owner.x + Math.cos(s.orbitAngle) * s.orbitRadius, nextY = owner.y + Math.sin(s.orbitAngle) * s.orbitRadius;
            s.vx = (nextX - s.x) / dt; s.vy = (nextY - s.y) / dt;
            if (s.orbitTime === 0) { s.angle = s.orbitAngle; s.vx = Math.cos(s.angle) * 5.5; s.vy = Math.sin(s.angle) * 5.5; }
          }
        }
        if (s.homing && s.owner === "player") {
          const target = this.enemies.filter(e => e.hp > 0 && this._lineOfSight(s, e)).sort((a, b) => dist(a, s) - dist(b, s))[0];
          if (target) { const speed = Math.hypot(s.vx, s.vy), targetAngle = Math.atan2(target.y - s.y, target.x - s.x); s.angle += clamp(angleDiff(targetAngle, s.angle), -dt * 4.5, dt * 4.5); s.vx = Math.cos(s.angle) * speed; s.vy = Math.sin(s.angle) * speed; }
        }
        if (s.bloody) this.effect("charge-trail", s.x, s.y, .22, .22, { color: "#9e3046", angle: s.angle, ownerIndex: s.ownerIndex });
        const length = Math.hypot(s.vx, s.vy) * dt,
          steps = Math.max(1, Math.ceil(length / 0.22));
        for (let n = 0; n < steps && s.ttl > 0; n++) {
          const oldX = s.x, oldY = s.y;
          s.x += (s.vx * dt) / steps;
          s.y += (s.vy * dt) / steps;
          if (this._wall(s.x, s.y)) {
            if (s.bounces > 0) {
              const hitX = this._wall(s.x, oldY), hitY = this._wall(oldX, s.y);
              if (hitX || !hitY) s.vx *= -1;
              if (hitY || !hitX) s.vy *= -1;
              s.x = oldX; s.y = oldY; s.bounces--;
              s.angle = Math.atan2(s.vy, s.vx);
              this.effect("spark", s.x, s.y, .6, .25, { color: s.kind === "spore" ? "#9bcbb1" : "#c4d9f6" });
              continue;
            }
            s.ttl = 0;
            break;
          }
          if (s.owner === "player") {
            const e = this.enemies.find(
              (v) =>
                v.hp > 0 &&
                !s.hitIds.includes(v.id) &&
                dist(s, v) < v.radius + 0.32,
            );
            if (e) {
              this._withPlayer(s.playerIndex || 0, () => {
                s.hitIds.push(e.id);
                this._hitEnemy(e, s.damage, s.effect, 0, s.crit || 0);
                if (s.rootDuration) e.stun = Math.max(e.stun, e.boss ? .1 : s.rootDuration);
                if (s.splash)
                  for (const other of this.enemies)
                    if (
                      other.id !== e.id &&
                      other.hp > 0 &&
                      dist(other, e) < s.splash
                    )
                      this._hitEnemy(other, s.damage * 0.55, s.effect);
                this.effect(
                  s.kind === "fire" ? "impact" : "spark",
                  s.x,
                  s.y,
                  s.splash || 0.6,
                  0.3,
                  { color: this.weapon().color },
                );
              });
              if (s.pierce-- <= 0) s.ttl = 0;
            }
          } else {
            const summon = this.summons.find(summon => summon.hp > 0 && dist(s, summon) < .48);
            if (summon) { this._hurtSummon(summon, s.damage); s.ttl = 0; break; }
            const target = this.livingPlayers().find((p) => dist(s, p) < 0.48);
            if (target) {
              this._hurt(s.damage, s.x, s.y, target.playerIndex);
              s.ttl = 0;
            }
          }
        }
      }
      this.projectiles = this.projectiles.filter((s) => s.ttl > 0);
    }
    _pickupTarget(drop) {
      return this.livingPlayers().filter(p => !(drop.ownerIndex === p.playerIndex && this.elapsed < (drop.reclaimAt || 0))).sort((a, b) => dist(a, drop) - dist(b, drop))[0] || null;
    }
    _magnetDrops(dt) {
      for (const drop of this.drops) if (drop.kind === "coin" && !drop.collected) {
        const p = this._pickupTarget(drop); if (!p) continue;
        const distance = dist(p, drop); if (distance <= 6.5 && distance > .02) { drop.magnetized = true; const amount = Math.min(distance, dt * (4 + (6.5 - distance) * 2)); drop.x += (p.x - drop.x) / distance * amount; drop.y += (p.y - drop.y) / distance * amount; }
      }
    }
    _tickPickups(dt) {
      for (const pickup of this.pickups) {
        pickup.time += dt; const p = this.players[pickup.toPlayer]; if (!p) continue;
        const t = clamp(pickup.time / pickup.duration, 0, 1), eased = 1 - (1 - t) * (1 - t);
        pickup.x = pickup.fromX + (p.x - pickup.fromX) * eased; pickup.y = pickup.fromY + (p.y - .7 - pickup.fromY) * eased - Math.sin(t * Math.PI) * .6;
        pickup.progress = t;
      }
      this.pickups = this.pickups.filter(p => p.time < p.duration).slice(-40);
    }
    _collect() {
      for (const d of this.drops) {
        if (d.collected || this._pickupTarget(d) !== this.p) continue;
        const distance = dist(this.p, d), radius = d.kind === "coin" ? .75 : 2.25;
        if (distance > radius) continue;
        if (d.kind === "item") {
          if (this.p.inventory.length >= 36 && this.arena && this.arena.version === 3) {
            if (!d.packFullNotice) { d.packFullNotice = true; this.notice("Pack full — salvage or drop old gear to collect " + d.item.name + "."); }
            continue;
          }
          if (this.p.inventory.length >= 36) { this.p.coins = Math.min(MAX_COINS, this.p.coins + 12); this.notice("Pack full — salvaged " + d.item.name + " for 12 gold."); }
          else { this.p.inventory.push(d.item); this.events.push({ type: "item", item: d.item, x: d.x, y: d.y, playerIndex: this.p.playerIndex }); this.notice(d.item.name + " added to your pack."); if (this.p.autoEquipOnPickup) this.equipBest(this.p.playerIndex); }
        }
        if (d.kind === "coin") this.p.coins = Math.min(MAX_COINS, this.p.coins + d.amount);
        if (d.kind === "health") this.p.hp = Math.min(this.p.maxHp, this.p.hp + d.amount);
        if (d.kind === "potion") { if (this.p.potions >= this.p.maxPotions) continue; this.p.potions++; }
        this.pickups.push({ id: this.id("pickup"), kind: d.kind, item: d.item || null, sprite: d.item ? d.item.sprite : d.kind === "coin" ? "coin_anim_f0" : "flask_red", fromX: d.x, fromY: d.y, x: d.x, y: d.y, toPlayer: this.p.playerIndex, time: 0, duration: .45, progress: 0 });
        this.events.push({ type: "pickup", kind: d.kind, x: d.x, y: d.y, playerIndex: this.p.playerIndex }); d.collected = true;
      }
      this.pickups = this.pickups.slice(-40); this.drops = this.drops.filter(d => !d.collected); this.room.drops = this.drops;
    }
    dropItem(id, index = 0) {
      return this._withPlayer(index, () => {
        const p = this.p, item = typeof id === "number" ? p.inventory[id] : p.inventory.find(i => i.id === id);
        if (!item || p.hp <= 0 || this.status !== "active") return false;
        if (item.kind === "weapon" && p.inventory.filter(i => i.kind === "weapon").length <= 1) { this.notice("Keep at least one weapon for the road."); return false; }
        p.inventory.splice(p.inventory.indexOf(item), 1);
        if (p.equipped[item.kind] === item.id) {
          if (item.kind === "weapon") { const fallback = p.inventory.find(i => i.kind === "weapon"); p.equipped.weapon = fallback.id; p.weaponId = fallback.baseId; }
          else p.equipped[item.kind] = null;
          this._stats();
        }
        let x = p.x + Math.cos(p.facing) * .8, y = p.y + Math.sin(p.facing) * .8; if (!this._walkable(x, y, .2)) { x = p.x; y = p.y; }
        const drop = { id: this.id("drop"), kind: "item", x, y, item, ownerIndex: index, reclaimAt: this.elapsed + 1 };
        this.drops.push(drop); this.room.drops = this.drops; this.events.push({ type: "drop", item, x, y, playerIndex: index }); return true;
      });
    }
    _clearRoom() {
      const r = this.room;
      if (this.mode === "hallway") { this._clearHallway(); return; }
      if (
        this.status !== "active" ||
        r.cleared ||
        !["combat", "miniboss", "boss"].includes(r.type) ||
        this.enemies.some((e) => e.hp > 0) ||
        (r.pendingSpawns && r.pendingSpawns.length > 0) || this.cinematic
      )
        return;
      r.cleared = true;
      this.projectiles = [];
      this.hazards = [];
      if (r.type === "miniboss") {
        this.seals.miniboss = true;
        this.notice(
          D.floors[this.floorIndex].seal + " guardian seal recovered!",
        );
      } else if (r.type === "boss") {
        if (this.mode === "arena") {
          this._arenaCleared();
          this._updateDoors();
          return;
        }
        r.fixtures.push({
          id: this.id("stairs"),
          kind: "stairs",
          x: r.w / 2,
          y: 7,
          label:
            this.chapterIndex === 2
              ? "Restore the Heartfire"
              : "Descend to " + D.floors[this.campaign ? this.campaign.realmOrder[this.chapterIndex + 1] : this.chapterIndex + 1].name,
        });
        for (const p of this.livingPlayers()) {
          p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.3));
          p.potions = Math.min(p.maxPotions, p.potions + 1);
        }
        this.notice(
          this.chapterIndex === 2
            ? "The final guardian has fallen. Claim the Heartfire at the altar."
            : "The way below is open. Health restored and a healing draught recovered.",
        );
        this.events.push({ type: "bossdefeated", floor: this.floorIndex });
      } else this.notice("Room cleared. The doors are open.");
      this.events.push({ type: "clear", room: r.id });
      this._updateDoors();
    }
    _checkPuzzle() {
      const r = this.room,
        q = r.puzzle;
      if (!q || q.solved) return;
      if (q.kind === "crates") {
        const plates = r.fixtures.filter((f) => f.kind === "plate"),
          crates = r.fixtures.filter((f) => f.kind === "crate");
        plates.forEach((plate) => {
          const crate = crates.find((c) => dist(c, plate) < 0.4);
          plate.active = !!crate;
          if (crate && !crate.settled) {
            crate.x = plate.x;
            crate.y = plate.y;
            crate.settled = true;
            this.effect("spark", plate.x, plate.y, 1, 0.4, {
              color: "#cbdba0",
            });
          }
        });
        if (plates.every((p) => p.active)) this._solvePuzzle();
      }
    }
    _mirrorBeam() {
      const r = this.room,
        q = r.puzzle,
        emitter = r.fixtures.find((f) => f.kind === "emitter");
      if (!emitter) return;
      let x = emitter.x,
        y = emitter.y,
        dx = 1,
        dy = 0;
      const segments = [];
      for (let bounce = 0; bounce < 6; bounce++) {
        let target = null,
          closest = Infinity;
        for (const f of r.fixtures)
          if (f.kind === "mirror" || f.kind === "receiver") {
            const along = dx ? (f.x - x) * dx : (f.y - y) * dy,
              perpendicular = dx ? Math.abs(f.y - y) : Math.abs(f.x - x);
            if (along > 0.05 && perpendicular < 0.1 && along < closest) {
              closest = along;
              target = f;
            }
          }
        if (!target) {
          segments.push({
            x1: x,
            y1: y,
            x2: dx ? (dx > 0 ? r.w - 1 : 1) : x,
            y2: dy ? (dy > 0 ? r.h - 1 : 1) : y,
          });
          break;
        }
        segments.push({ x1: x, y1: y, x2: target.x, y2: target.y });
        x = target.x;
        y = target.y;
        if (target.kind === "receiver") {
          target.active = true;
          if (!q.solved) this._solvePuzzle();
          break;
        }
        const oldDx = dx;
        if (target.orientation === 0) {
          dx = -dy;
          dy = -oldDx;
        } else {
          dx = dy;
          dy = oldDx;
        }
      }
      q.beam = segments;
      q.beams = segments;
    }
    _solvePuzzle() {
      const r = this.room;
      if (r.puzzle.solved) return;
      r.puzzle.solved = true;
      r.cleared = true;
      this.seals.puzzle = true;
      this.players.forEach((p) => {
        p.coins += 20 + this.floorIndex * 10;
      });
      this._xp(35);
      r.fixtures.push({
        id: this.id("chest"),
        kind: "chest",
        x: 26,
        y: 17,
        opened: false,
        quality: 0.4, size: 1.35,
      });
      this.effect("levelup", this.p.x, this.p.y, 4, 0.9);
      this.notice(
        D.floors[this.floorIndex].seal +
          " puzzle seal recovered! A reward chest appears.",
      );
      this.events.push({ type: "puzzle", solved: true });
      this._updateDoors();
    }
    interact(index = 0) {
      return this._withPlayer(index, () => this._interact());
    }
    revive(index = 0, targetIndex) {
      const helper = this.players[index];
      if (this.status !== "active" || !helper || helper.hp <= 0) return false;
      const ally = this.players.find(p => p !== helper && p.hp <= 0 &&
        (targetIndex === undefined || p.playerIndex === targetIndex) && dist(p, helper) <= REVIVE_RANGE);
      if (!ally) return false;
      // Legacy interaction callers may request a rescue, but only simulation
      // time spent beside the body can complete it.
      ally.beingRevived = true;
      return true;
    }
    _tickRevives(dt) {
      const helpers = this.livingPlayers();
      if (!helpers.length) { this._finish(false); return; }
      for (const ally of this.players) {
        if (ally.hp > 0) { ally.reviveProgress = 0; ally.beingRevived = false; continue; }
        const helper = helpers.filter(p => p !== ally && dist(p, ally) <= REVIVE_RANGE)
          .sort((a, b) => dist(a, ally) - dist(b, ally) || a.playerIndex - b.playerIndex)[0];
        ally.downed = true;
        ally.beingRevived = !!helper;
        ally.reviveProgress = helper ? Math.min(REVIVE_SECONDS, (ally.reviveProgress || 0) + dt) : 0;
        if (!helper || ally.reviveProgress + 1e-9 < REVIVE_SECONDS) continue;
        ally.hp = Math.max(1, Math.round(ally.maxHp * .35));
        ally.downed = false;
        ally.reviveProgress = 0;
        ally.beingRevived = false;
        ally.revivedBy = helper.playerIndex;
        ally.iframes = 2;
        ally.stamina = Math.min(ally.maxStamina, Math.max(ally.stamina, 35));
        this.effect("heal", ally.x, ally.y, 2, .9, { followPlayer: ally.playerIndex, color: "#8ad596" });
        this.events.push({ type: "revive", playerIndex: ally.playerIndex, rescuerIndex: helper.playerIndex });
        this.notice("Player " + (ally.playerIndex + 1) + " returns to the fight.");
      }
    }
    _interact() {
      if (this.status !== "active" || this.p.hp <= 0) return false;
      const r = this.room,
        p = this.p;
      const ally = this.players.find(
        (other) => other !== p && other.hp <= 0 && dist(other, p) <= REVIVE_RANGE,
      );
      if (ally) return this.revive(p.playerIndex, ally.playerIndex);
      const candidates = r.fixtures
        .filter(
          (f) =>
            [
              "chest",
              "rune",
              "inscription",
              "reset",
              "mirror",
              "stairs",
              "merchant",
              "campfire",
              "arenaWard",
              "hallwayEvent",
            ].includes(f.kind) && !(f.kind === "chest" && f.opened),
        )
        .sort((a, b) => dist(a, p) - dist(b, p));
      const f = candidates.find((v) => dist(v, p) < 2.5);
      if (f) {
        if (f.kind === "hallwayEvent" && this.mode === "hallway") return this._interactHallwayEvent(f);
        if (f.kind === "arenaWard") {
          if (r.cleared || !this.enemies.some((e) => e.boss && e.hp > 0)) {
            this.notice("The chamber's power has faded.");
            return false;
          }
          if (f.recharge > 0) {
            this.notice(
              "This ward recharges in " + Math.ceil(f.recharge) + " seconds.",
            );
            return false;
          }
          f.recharge = 12;
          r.advantageCooldown = 8;
          r.advantageTimer = 2.8;
          this.hazards = this.hazards.filter((h) => !h.terrainSource);
          this.projectiles = this.projectiles.filter((p) => !p.terrainSource);
          r.terrain.forEach((t) => {
            t.active = false;
          });
          this.effect("nova", f.x, f.y, 4, 0.7, { color: "#a8dfcc" });
          this.events.push({
            type: "ward",
            x: f.x,
            y: f.y,
            playerIndex: p.playerIndex,
          });
          this.notice("The chamber is silenced for 8 seconds. Strike now!");
          return true;
        }
        if (f.kind === "chest") {
          f.opened = true;
          const item = this.rollItem(0.25 + (f.quality || 0));
          this.drops.push({
            id: this.id("drop"),
            kind: "item",
            x: f.x,
            y: f.y + 0.8,
            item,
          });
          this.p.coins += 16 + this.floorIndex * 9;
          this.notice("Relic discovered. Walk over it to collect.");
          this.events.push({ type: "chest", x: f.x, y: f.y });
        }
        if (f.kind === "rune") {
          const q = r.puzzle;
          if (q.solved) this.notice("The rune seal is already yours.");
          else if (q.order[q.progress] === f.index) {
            f.lit = true;
            q.progress++;
            this.effect("spark", f.x, f.y, 1, 0.4);
            if (q.progress === q.order.length) this._solvePuzzle();
            else
              this.notice(
                "The " +
                  f.symbol.toLowerCase() +
                  " rune sings. " +
                  q.progress +
                  "/3",
              );
          } else {
            q.progress = 0;
            r.fixtures
              .filter((v) => v.kind === "rune")
              .forEach((v) => {
                v.lit = false;
              });
            this.notice("The runes fall silent. Read the order: " + q.clue);
          }
        }
        if (f.kind === "inscription") this.events.push({ type: "paper", title: "Inscription", text: f.text,
          sequence: r.puzzle && (r.puzzle.sequence || (r.puzzle.kind === "runes" ? r.puzzle.order.map(i => {
            const rune = r.fixtures.find(v => v.kind === "rune" && v.index === i); return rune ? rune.symbol : String(i + 1);
          }) : undefined)), playerIndex: p.playerIndex });
        if (f.kind === "reset") {
          r.fixtures
            .filter((v) => v.kind === "crate")
            .forEach((v) => {
              v.x = v.startX;
              v.y = v.startY;
              v.settled = false;
            });
          this.notice("The stones return to their starting places.");
        }
        if (f.kind === "mirror") {
          f.orientation = 1 - f.orientation;
          this._mirrorBeam();
          if (!r.puzzle.solved)
            this.notice("The mirror turns. Follow the crystal beam.");
        }
        if (f.kind === "stairs") this.advanceFloor();
        if (f.kind === "merchant") {
          if (this.mode === "hallway" && f.eventId) {
            const event = this.hallway.events.find(e => e.id === f.eventId);
            if (event) this._finishHallwayEvent(event);
          }
          this.events.push({
            type: "merchant",
            offers: r.offers,
            playerIndex: p.playerIndex,
          });
          this.notice("Mara: “A little light for the road? Choose an offer.”");
        }
        if (f.kind === "campfire") {
          if (!f.used) {
            f.used = true;
            p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.35));
            this.notice(
              "The flame restores your strength. This rest is now spent.",
            );
          } else this.notice("The embers are quiet.");
        }
        return true;
      }
      const exit = r.exits.find((e) => dist(e, p) < 3);
      if (exit) {
        if (exit.combatLocked)
          this.notice("Defeat the enemies to open this door.");
        else if (exit.locked)
          this.notice(
            "Two seals are required: " +
              (this.seals.puzzle ? "✓" : "○") +
              " puzzle · " +
              (this.seals.miniboss ? "✓" : "○") +
              " guardian",
          );
        else if (this._transitionCooldown <= 0) this._enter(exit.to, exit.dir);
        return true;
      }
      if (r.puzzle && !r.puzzle.solved)
        this.notice(
          r.puzzle.hint +
            (r.puzzle.kind === "runes" ? " Order: " + r.puzzle.clue : ""),
        );
      return false;
    }
    buy(id, index = 0) {
      return this._withPlayer(index, () => this._buy(id));
    }
    offerPrice(offer, index = 0) {
      const p = this.players[index]; if (!p || !offer) return 0;
      const discount = Math.min(.6, (p.classId === "rogue" ? .15 : 0) + (p.stats.effects && p.stats.effects.shopDiscount || 0));
      return Math.max(1, Math.round(offer.price * (1 - discount)));
    }
    _buy(id) {
      if (
        this.status !== "active" ||
        this.p.hp <= 0 ||
        this.room.type !== "merchant"
      )
        return false;
      const offer =
        typeof id === "number"
          ? this.room.offers[id]
          : this.room.offers.find((o) => o.id === id);
      if (!offer || offer.sold) return false;
      const price = this.offerPrice(offer, this.p.playerIndex);
      if (this.p.coins < price) {
        this.notice("You need more gold for that.");
        return false;
      }
      if (offer.kind === "potion" && this.p.potions >= this.p.maxPotions) {
        this.notice("Your potion belt is full.");
        return false;
      }
      if (offer.item && this.p.inventory.length >= 36) {
        this.notice("Your pack is full.");
        return false;
      }
      this.p.coins -= price;
      offer.sold = true;
      if (offer.item) {
        this.p.inventory.push(offer.item);
        if (this.p.autoEquipOnPickup) this.equipBest(this.p.playerIndex);
        this.events.push({ type: "item", item: offer.item });
        this.notice(offer.item.name + " added to your pack.");
      } else {
        this.p.potions++;
        this.notice("Healing draught purchased.");
      }
      return true;
    }
    usePotion(index = 0) {
      return this._withPlayer(index, () => this._usePotion());
    }
    _usePotion() {
      const p = this.p;
      if (
        this.status !== "active" ||
        p.hp <= 0 ||
        p.potions <= 0 ||
        p.hp >= p.maxHp
      )
        return false;
      p.potions--;
      const heal = Math.round(
        p.maxHp * (0.42 + this.profile.upgrades.alchemy * 0.05),
      );
      p.hp = Math.min(p.maxHp, p.hp + heal);
      this.effect("heal", p.x, p.y, 2, 0.9, {
        followPlayer: p.playerIndex,
        color: "#8ad596",
      });
      this.events.push({
        type: "heal",
        amount: heal,
        playerIndex: p.playerIndex,
      });
      this.notice("Healing draught restores " + heal + " health.");
      return true;
    }
    chooseStory(id) {
      const choice = D.storyChoices[id];
      if (
        !choice ||
        this.mode !== "adventure" ||
        this.status !== "active" ||
        this.story.choices[choice.group]
      )
        return false;
      this.story.choices[choice.group] = id;
      if (id === "supplies")
        this.players.forEach((p) => {
          p.potions = Math.min(p.maxPotions, p.potions + 1);
          p.coins += 25;
        });
      if (id === "cursed")
        this.enemies.forEach((e) => {
          const ratio = e.hp / e.maxHp;
          e.maxHp = Math.round(e.maxHp * 1.15);
          e.hp = Math.round(e.maxHp * ratio);
        });
      this.players.forEach((p, i) =>
        this._withPlayer(i, () => {
          this._stats();
          if (id === "rescue" && p.hp > 0) p.hp = Math.min(p.maxHp, p.hp + 12);
        }),
      );
      this.notice(choice.description);
      this.events.push({ type: "storychoice", id });
      return true;
    }
    markStorySeen(id) {
      if (typeof id !== "string" || this.story.seen.includes(id)) return false;
      this.story.seen.push(id);
      return true;
    }
    _planArenaCycle() {
      const a = this.arena, count = this.rand(3, 5), pool = Object.keys(D.enemies).filter(kind => D.enemies[kind].style === "miniboss"), order = [];
      for (let i = 0; i < count; i++) order.push(this.pick(pool.filter(kind => kind !== order[i - 1])));
      const raids = Object.keys(D.raids).filter(id => id !== a.raidId);
      a.raidId = this.pick(raids.length ? raids : Object.keys(D.raids));
      order.push(D.raids[a.raidId].kind);
      a.order = order;
      a.limit = order.length;
      a.round = 1;
      a.cycleStartWave = a.wave;
    }
    _startArenaWave() {
      const a = this.arena;
      a.waiting = false;
      a.nextIn = 0;
      if (a.version === 3) a.round = a.wave - a.cycleStartWave + 1;
      a.bossKind = a.order[(a.version === 3 ? a.round : a.wave) - 1];
      if (a.version >= 2) a.stage = (a.version === 3 ? a.round : a.wave) === a.limit ? "raid" : "miniboss";
      a.modifier = this.pick(Object.keys(D.arenaModifiers));
      this.floorIndex = D.floors.findIndex((f) => f.boss === a.bossKind || f.miniboss === a.bossKind);
      if (this.floorIndex < 0) {
        const theme = a.stage === "raid" ? D.raids[a.raidId].theme : D.enemies[a.bossKind].theme;
        this.floorIndex = Math.max(0, D.floors.findIndex(f => f.theme === theme));
      }
      this.room = null;
      this.enemies = [];
      this.drops = [];
      this._generateFloor();
      this.seals = { puzzle: true, miniboss: true };
      const r = this.rooms.find((r) => r.id === "boss");
      r.raidId = a.stage === "raid" ? a.raidId : null;
      // Each new raid has its own pillars while leaving a broad outer route.
      const pillars = { iron_leviathan: [[8, 11], [30, 11]], hollow_choir: [[15, 12], [24, 12]], drowned_regent: [[9, 17], [29, 17]] };
      if (a.stage === "raid" && pillars[a.raidId]) {
        for (const [x, y] of pillars[a.raidId]) r.tiles[y][x] = 1;
        this._flowCache = {};
      }
      r.exits = [];
      r.name = a.version >= 2 && a.stage === "raid" ? D.raids[a.raidId].name : D.enemies[a.bossKind].name;
      if (a.version >= 2 && a.stage === "miniboss") { r.terrain = []; r.fixtures = r.fixtures.filter(f => f.kind !== "arenaWard"); r.variant = (a.wave + this.graphVariant) % 5; }
      r.fractures = [];
      this._enter("boss");
      r.hint = (a.version === 3 ? "Endless arena · Cycle " + a.cycle + " · Encounter " + a.wave +
        " · " + (a.stage === "raid" ? "Giant raid" : "Miniboss " + a.round + "/" + (a.limit - 1)) :
        "Arena " + a.wave + "/" + a.limit) + " · " + D.arenaModifiers[a.modifier].name;
      this.notice(
        r.hint +
          ". " +
          D.arenaModifiers[a.modifier].description +
          (r.fixtures.some(f => f.kind === "arenaWard") ? " Interact with a chamber ward to suppress terrain attacks for 8 seconds." : " Watch each warning and use the open lanes to escape."),
      );
      this.events.push({
        type: "arena",
        wave: a.wave,
        cycle: a.cycle, round: a.round, stage: a.stage,
        modifier: a.modifier,
        bossKind: a.bossKind,
      });
    }
    _arenaCleared() {
      const a = this.arena;
      if (this.status !== "active" || !this.livingPlayers().length || a.waiting ||
        (a.version === 3 && a.rewardedWave >= a.wave)) return;
      a.defeated.push(a.bossKind);
      if (a.version === 3) a.defeated = a.defeated.slice(-64);
      a.waiting = true;
      a.nextIn = a.version === 3 ? 8 : 0;
      this.projectiles = [];
      this.hazards = [];
      let embers = 0;
      if (a.version === 3) {
        a.clearedWaves = a.wave;
        a.rewardedWave = a.wave;
        embers = Math.min(1000000000 - this.profile.embers, 12 + Math.min(a.wave, 1000) * 3 + (a.stage === "raid" ? 35 : 0));
        this.profile.embers += embers;
        a.bankedEmbers = Math.min(1000000000, a.bankedEmbers + embers);
        this.profile.stats.bestFloor = Math.min(9999999, Math.max(this.profile.stats.bestFloor, a.wave));
      }
      for (const p of this.players) {
        p.coins = Math.min(MAX_COINS, p.coins + 25 + Math.min(a.wave, 1000) * 10);
        if (p.hp > 0) {
          p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.2));
          p.potions = Math.min(p.maxPotions, p.potions + 1);
        }
        const item = this.rollItem(a.stage === "raid" ? .7 : .45);
        if (p.inventory.length < 36) {
          p.inventory.push(item);
          if (p.autoEquipOnPickup) this.equipBest(p.playerIndex);
          this.events.push({ type: "item", item, playerIndex: p.playerIndex });
        } else this.drops.push({ id: this.id("drop"), kind: "item", x: p.x, y: p.y, item });
      }
      this.events.push({
        type: "arenaclear",
        wave: a.wave,
        cycle: a.cycle, stage: a.stage, embers, bankedEmbers: a.bankedEmbers || 0,
        checkpoint: true, next: a.version === 3 || a.wave < a.limit,
      });
      if (a.version !== 3 && a.wave >= a.limit) this._finish(true);
      else
        this.notice(
          (a.version === 3 ? "Encounter cleared! " + embers + " embers banked. " : "Arena round cleared! ") +
          (a.version === 3 ? "Next challenger in 8 seconds. Recover and revive your allies; open inventory to pause." : "Equip your reward, heal, or stand beside a fallen ally before the next challenge."),
        );
    }
    _tickArenaAdvance(dt) {
      const a = this.arena;
      if (this.mode !== "arena" || !a || a.version !== 3 || !a.waiting || this.status !== "active") return;
      if (!this.livingPlayers().length) { this._finish(false); return; }
      if (this.cinematic || this.encounter || this.players.some(p => p.hp <= 0)) return;
      a.nextIn = Math.max(0, a.nextIn - dt);
      if (a.nextIn <= 1e-9) this.nextArenaBoss();
    }
    nextArenaBoss() {
      if (this.mode === "arena" && this.status === "active" && !this.livingPlayers().length) { this._finish(false); return false; }
      if (
        this.mode !== "arena" ||
        this.status !== "active" ||
        !this.arena.waiting ||
        (this.arena.version !== 3 && this.arena.wave >= this.arena.limit)
      )
        return false;
      this.arena.wave++;
      if (this.arena.version === 3 && this.arena.round === this.arena.limit) {
        this.arena.cycle++;
        this._planArenaCycle();
      }
      this._startArenaWave();
      return true;
    }
    advanceFloor() {
      if (this.mode === "arena") return this.nextArenaBoss();
      if (this.mode === "hallway") return this.nextHallway();
      if (
        this.status !== "active" ||
        this.room.type !== "boss" ||
        !this.room.cleared
      )
        return false;
      if (this.chapterIndex === 2) {
        this._finish(true);
        return true;
      }
      this.chapterIndex++;
      this.floorIndex = this.campaign ? this.campaign.realmOrder[this.chapterIndex] : this.chapterIndex;
      this.room = null;
      this.enemies = [];
      this.drops = [];
      this._generateFloor();
      this._enter("entrance");
      this.notice(D.floors[this.floorIndex].intro);
      return true;
    }
    _finish(won) {
      if (this._settled) return;
      const endless = (this.arena && this.arena.version === 3) || this.mode === "hallway";
      if (endless && (won || this.livingPlayers().length)) return;
      this._settled = true;
      this.status = won ? "won" : "dead";
      const depth =
        this.mode === "arena" ? this.arena.wave : this.mode === "hallway" ? this.hallway.depth : this.chapterIndex + 1;
      const earned = endless ? 0 : Math.round(
        8 + this.kills * 1.4 + (depth - 1) * 16 + (won ? 65 : 0),
      );
      this.profile.embers = Math.min(1000000000, this.profile.embers + earned);
      this.profile.stats.runs = Math.min(9999999, this.profile.stats.runs + 1);
      this.profile.stats.kills = Math.min(9999999, this.profile.stats.kills + this.kills);
      this.profile.stats.bestFloor = Math.min(9999999, Math.max(
        this.profile.stats.bestFloor,
        depth,
      ));
      if (won) { this.profile.stats.wins++; if (Campaigns && this.mode === "adventure") this.profile = Campaigns.complete(this.profile, this.campaignId); }
      this.result = {
        won,
        embers: endless ? this.hallway ? this.hallway.bankedEmbers : this.arena.bankedEmbers : earned,
        kills: this.kills,
        floor: depth,
        time: Math.floor(this.elapsed),
        classId: this.classId,
        mode: this.mode,
        coop: this.coop,
        waves: this.arena ? this.arena.clearedWaves ?? this.arena.defeated.length : 0,
      };
      this.events.push(Object.assign({ type: "result" }, this.result));
    }
    save() {
      if (this.room) {
        this.room.enemies = this.enemies;
        this.room.drops = this.drops;
      }
      return copy({
        version: 1,
        profile: this.profile,
        partnerMode: this.partnerMode,
        party: this.players.map(p => ({ classId: p.classId, controller: p.controller, raceId: p.raceId, powerId: p.powerId })),
        campaignId: this.campaignId, chapterIndex: this.chapterIndex, summons: this.summons,
        expedition: this.expedition,
        players: this.players,
        mode: this.mode,
        coop: this.coop,
        story: this.story,
        arena: this.arena,
        hallway: this.hallway,
        classId: this.classId,
        seed: this.seed,
        rng: this.rng,
        uid: this.uid,
        floorIndex: this.floorIndex,
        status: this.status,
        elapsed: this.elapsed,
        kills: this.kills,
        seals: this.seals,
        p: this.p,
        rooms: this.rooms,
        roomId: this.room.id,
        settled: this._settled,
        result: this.result || null,
      });
    }
    static restore(raw) {
      try {
        const data = typeof raw === "string" ? JSON.parse(raw) : copy(raw);
        const isHallway = data && data.mode === "hallway";
        if (
          !data ||
          data.version !== 1 ||
          !D.classes[data.classId] ||
          !Array.isArray(data.rooms) ||
          (isHallway ? data.rooms.length !== 1 : data.rooms.length < 7 || data.rooms.length > 13) ||
          !data.p ||
          !Number.isInteger(data.floorIndex) ||
          data.floorIndex < 0 ||
          data.floorIndex > 2 ||
          !data.rooms.some((r) => r.id === data.roomId)
        )
          return null;
        // Validate dimensions and values before accepting browser storage as a run.
        const ids = isHallway ? ["hallway"] : [
          "entrance",
          "hall",
          "puzzle",
          "miniboss",
          "treasure",
          "merchant",
          "boss", "gauntlet1", "gauntlet2", "gauntlet3", "gauntlet4", "gauntlet5", "gauntlet6",
        ];
        const num = (n, low, high) =>
          Number.isFinite(n) && n >= low && n <= high;
        if (
          !num(data.rng, 0, 4294967295) ||
          !num(data.uid, 1, Number.MAX_SAFE_INTEGER) ||
          !num(data.elapsed, 0, 1000000000000) ||
          !num(data.kills, 0, Number.MAX_SAFE_INTEGER) ||
          !data.seals ||
          typeof data.seals.puzzle !== "boolean" ||
          typeof data.seals.miniboss !== "boolean"
        )
          return null;
        if (
          new Set(data.rooms.map((r) => r.id)).size !== data.rooms.length ||
          ids.slice(0, isHallway ? 1 : 7).some(id => !data.rooms.some(r => r.id === id)) ||
          data.rooms.some(
            (r) =>
              !ids.includes(r.id) ||
              !Array.isArray(r.tiles) ||
              r.tiles.length !== r.h ||
              r.w !== (isHallway ? 26 : r.type === "boss" ? 40 : 34) ||
              r.h !== (isHallway ? 64 : r.type === "boss" ? 28 : 24) ||
              r.tiles.some(
                (row) =>
                  !Array.isArray(row) ||
                  row.length !== r.w ||
                  row.some((t) => t !== 0 && t !== 1),
              ) ||
              !Array.isArray(r.fixtures) ||
              !Array.isArray(r.enemies) ||
              !Array.isArray(r.exits) ||
              !Array.isArray(r.drops) ||
              !Array.isArray(r.offers),
          )
        )
          return null;
        for (const r of data.rooms) {
          if (
            r.fixtures.length > 40 ||
            r.enemies.length > 40 ||
            r.exits.length > 4 ||
            r.drops.length > 100 ||
            r.offers.length > 8
          )
            return null;
          if (
            r.fixtures.some((f) => !f || !num(f.x, 0, r.w) || !num(f.y, 0, r.h))
          )
            return null;
          if (
            r.exits.some(
              (e) =>
                !e ||
                !["n", "s", "e", "w"].includes(e.dir) ||
                !ids.includes(e.to) ||
                !num(e.x, 0, r.w) ||
                !num(e.y, 0, r.h),
            )
          )
            return null;
          if (
            r.enemies.some(
              (e) =>
                !e ||
                !D.enemies[e.kind] ||
                !num(e.x, 0, r.w) ||
                !num(e.y, 0, r.h) ||
                !num(e.hp, 0, MAX_ENEMY_HP) ||
                !num(e.maxHp, 1, MAX_ENEMY_HP) || e.hp > e.maxHp ||
                (e.damageMultiplier !== undefined && !num(e.damageMultiplier, 1, 8)),
            )
          )
            return null;
          if (
            r.puzzle &&
            (!["runes", "crates", "mirrors"].includes(r.puzzle.kind) ||
              (r.puzzle.kind === "runes" &&
                (!Array.isArray(r.puzzle.order) ||
                  r.puzzle.order.length !== 3 ||
                  new Set(r.puzzle.order).size !== 3 ||
                  r.puzzle.order.some((i) => ![0, 1, 2].includes(i)))))
          )
            return null;
        }
        const savedPlayers =
          data.players === undefined ? [data.p] : data.players;
        if (
          !Array.isArray(savedPlayers) ||
          savedPlayers.length < 1 ||
          savedPlayers.length > 3 ||
          (data.coop && savedPlayers.length < 2)
        )
          return null;
        const validPlayer = (p) => {
          if (
            !D.classes[p.classId] ||
            !num(p.hp, 0, 10000) ||
            !num(p.stamina, 0, 10000) ||
            !num(p.coins, 0, 999999) ||
            !num(p.level, 1, 100) ||
            !Number.isInteger(p.level) ||
            !num(p.xp, 0, 999999) ||
            !num(p.nextXp, 1, 999999) ||
            !num(p.potions, 0, 5) ||
            !Number.isInteger(p.potions) ||
            !num(p.x, 0, isHallway ? 26 : 50) ||
            !num(p.y, 0, isHallway ? 64 : 35) ||
            (p.reviveProgress !== undefined && !num(p.reviveProgress, 0, REVIVE_SECONDS)) ||
            (p.beingRevived !== undefined && typeof p.beingRevived !== "boolean") ||
            !Array.isArray(p.inventory) ||
            p.inventory.length < 1 ||
            p.inventory.length > 36 ||
            !p.equipped
          )
            return false;
          return true;
        };
        if (
          savedPlayers.some((p) => !p || !validPlayer(p)) ||
          savedPlayers[0].classId !== data.classId
        )
          return null;
        const validItem = (item) =>
          item &&
          (item.kind === "weapon"
            ? D.weapons
            : item.kind === "armor"
              ? D.armor
              : item.kind === "charm"
                ? D.charms
                : {})[item.baseId] &&
          D.rarities[item.rarity] &&
          Number.isInteger(item.level) && num(item.level, 1, MAX_GEAR_LEVEL) &&
          typeof item.id === "string" &&
          num(item.multiplier, 0.5, MAX_ITEM_MULTIPLIER);
        if (
          savedPlayers.some(
            (p) =>
              p.inventory.some((i) => !validItem(i)) ||
              !p.inventory.some(
                (i) =>
                  i.id === p.equipped.weapon &&
                  i.kind === "weapon" &&
                  i.baseId === p.weaponId,
              ),
          )
        )
          return null;
        if (
          data.rooms.some(
            (r) =>
              r.drops.some(
                (d) =>
                  !d ||
                  !["coin", "health", "potion", "item"].includes(d.kind) ||
                  !num(d.x, 0, r.w) ||
                  !num(d.y, 0, r.h) ||
                  (d.ownerIndex !== undefined && (!Number.isInteger(d.ownerIndex) || d.ownerIndex < 0 || d.ownerIndex >= savedPlayers.length || !num(d.reclaimAt, 0, 10000000))) ||
                  (d.kind === "item"
                    ? !validItem(d.item)
                    : !num(d.amount || 1, 0, 10000)),
              ) ||
              r.offers.some(
                (o) =>
                  !o ||
                  !num(o.price, 0, 10000) ||
                  (o.item && !validItem(o.item)),
              ),
          )
        )
          return null;
        if (
          data.mode !== undefined &&
          !["adventure", "arena", "hallway"].includes(data.mode)
        )
          return null;
        if (isHallway) {
          const h = data.hallway, r = data.rooms[0];
          if (!Hallway || !h || h.version !== 1 || r.type !== "hallway" || data.arena || data.status === "won" ||
            !Number.isInteger(h.depth) || !num(h.depth, 1, 1000000) || !Number.isInteger(h.seed) || !num(h.seed, 0, 4294967295) ||
            h.seed !== data.seed || !Number.isInteger(h.clearedDepths) || h.clearedDepths !== h.depth - (r.cleared ? 0 : 1) ||
            !Number.isInteger(h.bankedEmbers) || !num(h.bankedEmbers, 0, 1000000000) ||
            !Array.isArray(h.batches) || h.batches.length !== 5 || !Array.isArray(h.events) || h.events.length !== 3 ||
            typeof h.bossStarted !== "boolean" || typeof r.cleared !== "boolean") return null;
          const plan = Hallway.generatePlan(h.seed, h.depth);
          if (data.floorIndex !== plan.floorIndex || h.checkpoint !== plan.checkpoint || h.raidId !== plan.raidId ||
            JSON.stringify(r.tiles) !== JSON.stringify(plan.tiles) || r.exits.length ||
            h.batches.some((b, i) => !b || b.id !== plan.batches[i].id || b.x !== plan.batches[i].x || b.y !== plan.batches[i].y ||
              b.triggerY !== plan.batches[i].triggerY || b.gateY !== plan.batches[i].gateY ||
              JSON.stringify(b.kinds) !== JSON.stringify(plan.batches[i].kinds) || !["pending", "active", "cleared"].includes(b.state)) ||
            h.batches.filter(b => b.state === "active").length > 1 ||
            h.batches.some((b, i) => b.state !== "pending" && h.batches.slice(0, i).some(v => v.state !== "cleared")) ||
            (h.bossStarted && (!h.checkpoint || h.batches.some(b => b.state !== "cleared"))) ||
            (r.cleared && (h.batches.some(b => b.state !== "cleared") || (h.checkpoint && !h.bossStarted) || r.enemies.some(e => e.hp > 0))) ||
            h.events.some((e, i) => !e || e.id !== plan.events[i].id || e.kind !== plan.events[i].kind || e.x !== plan.events[i].x || e.y !== plan.events[i].y ||
              e.side !== plan.events[i].side || e.roll !== plan.events[i].roll || JSON.stringify(e.order) !== JSON.stringify(plan.events[i].order) ||
              !["ready", "active", "resolved"].includes(e.state) || !Number.isInteger(e.progress) || !num(e.progress, 0, 3) || !num(e.ttl, 0, 7)) ||
            r.fixtures.filter(f => f.kind === "hallwayGate").length !== 5 ||
            h.batches.some(b => !r.fixtures.some(f => f.kind === "hallwayGate" && f.id === b.id && f.y === b.gateY)) ||
            r.enemies.some(e => e.raid && (!D.raids[e.raidId] || e.raidId !== h.raidId || e.kind !== D.raids[e.raidId].kind))) return null;
        }
        if (data.mode === "arena") {
          const a = data.arena;
          if (!a || !Number.isSafeInteger(a.wave) || !Number.isInteger(a.limit) || !num(a.wave, 1, Number.MAX_SAFE_INTEGER) || typeof a.waiting !== "boolean" || !Array.isArray(a.defeated) || a.defeated.length > a.wave || !Array.isArray(a.order) || a.order.length !== a.limit || !D.arenaModifiers[a.modifier]) return null;
          if (a.version === 3) {
            const cleared = a.wave - (a.waiting ? 0 : 1);
            if (a.nextIn !== undefined && (!num(a.nextIn, 0, 8) || (!a.waiting && a.nextIn !== 0))) return null;
            if (!Number.isSafeInteger(a.cycle) || !num(a.cycle, 1, a.wave) ||
              !Number.isSafeInteger(a.cycleStartWave) || !num(a.cycleStartWave, 1, a.wave) ||
              a.cycleStartWave < (a.cycle - 1) * 4 + 1 || a.cycleStartWave > (a.cycle - 1) * 6 + 1 ||
              !Number.isInteger(a.round) || !num(a.round, 1, a.limit) || a.wave !== a.cycleStartWave + a.round - 1 ||
              !num(a.limit, 4, 6) || !D.raids[a.raidId] || a.bossKind !== a.order[a.round - 1] ||
              a.order[a.limit - 1] !== D.raids[a.raidId].kind || a.stage !== (a.round === a.limit ? "raid" : "miniboss") ||
              a.order.slice(0, -1).some(kind => !D.enemies[kind] || D.enemies[kind].style !== "miniboss") ||
              a.clearedWaves !== cleared || a.rewardedWave !== cleared ||
              a.defeated.length !== Math.min(64, cleared) || a.defeated.some(kind => !D.enemies[kind]) ||
              !num(a.bankedEmbers, 0, 1000000000) || !Number.isInteger(a.bankedEmbers) ||
              (a.waiting && !data.rooms.find(r => r.id === data.roomId).cleared) || data.status === "won") return null;
          } else if (a.version === 2) {
            if (!num(a.wave, 1, a.limit) || a.bossKind !== a.order[a.wave - 1]) return null;
            if (!num(a.limit, 4, 6) || !D.raids[a.raidId] || a.order[a.limit - 1] !== D.raids[a.raidId].kind || a.stage !== (a.wave === a.limit ? "raid" : "miniboss") || a.order.slice(0, -1).some(kind => !D.enemies[kind] || D.enemies[kind].style !== "miniboss")) return null;
          } else if ((a.version !== undefined && a.version !== 1) || !num(a.wave, 1, a.limit) || a.bossKind !== a.order[a.wave - 1] || a.limit !== 3 || new Set(a.order).size !== 3 || a.order.some(kind => !D.floors.some(f => f.boss === kind))) return null;
        }
        for (const r of data.rooms) {
          if (r.pendingSpawns !== undefined && (!Array.isArray(r.pendingSpawns) || r.pendingSpawns.length > 60 || r.pendingSpawns.some(spawn => !spawn || !D.enemies[spawn.kind] || !num(spawn.x, 0, r.w) || !num(spawn.y, 0, r.h) || !num(spawn.delay, 0, 10000000)))) return null;
        }
        const g = new Game(data.profile, data.classId, data.seed);
        g.mode = data.mode || "adventure";
        g.campaignId = Campaigns && Campaigns.get(data.campaignId) ? data.campaignId : "heartfire";
        g.campaign = Campaigns ? Campaigns.get(g.campaignId) : null;
        g.chapterIndex = Number.isInteger(data.chapterIndex) && num(data.chapterIndex, 0, 2) ? data.chapterIndex : data.floorIndex;
        g.partnerMode = data.partnerMode === "ai" ? "ai" : "human";
        g.expedition = g.mode === "hallway" ? { id: "hallway", name: "The Long Descent", description: "A winding passage, changing patrols, and a raid checkpoint every fourth depth." } : g.mode === "arena" ? { id: "arena", name: "The Crucible", description:
          "An endless gauntlet: defeat three to five minibosses, then a colossal raid. Each cycle grows stronger and yields better equipment." } :
          data.expedition && D.expeditions[data.expedition.id]
            ? copy(D.expeditions[data.expedition.id])
            : {
                id: "legacy",
                name: "Wayfarer’s Trail",
                description: "A familiar road through the vaults.",
              };
        g.coop = savedPlayers.length > 1;
        g.players = savedPlayers;
        g.party = normalizeParty({ party: savedPlayers.map((p, i) => ({ classId: p.classId, raceId: p.raceId, powerId: p.powerId, controller: p.controller || (data.party && data.party[i] && data.party[i].controller) || (i === 0 ? "human" : i === 1 ? g.partnerMode : "ai") })) }, data.classId);
        g.players.forEach((p, i) => { p.controller = g.party[i].controller; p.raceId = g.profile.races.includes(g.party[i].raceId) ? g.party[i].raceId : "human"; p.powerId = g.profile.powers.includes(g.party[i].powerId) ? g.party[i].powerId : "none"; p.autoEquipOnPickup = p.autoEquipOnPickup === true; p.personalKills = clamp(finite(p.personalKills, 0), 0, 1000000); p.raceCooldown = clamp(finite(p.raceCooldown, 0), 0, 30); });
        g.partnerMode = g.party[1] && g.party[1].controller === "ai" ? "ai" : "human";
        g.p = g.players[0];
        g.arena = data.arena || null;
        g.hallway = null;
        if (isHallway) {
          const saved = data.hallway, plan = Hallway.generatePlan(saved.seed, saved.depth);
          g.hallway = { version: 1, depth: saved.depth, seed: saved.seed, clearedDepths: saved.clearedDepths,
            bankedEmbers: saved.bankedEmbers, checkpoint: plan.checkpoint, raidId: plan.raidId, bossStarted: saved.bossStarted,
            batches: plan.batches.map((b, i) => ({ ...b, state: saved.batches[i].state })),
            events: plan.events.map((e, i) => ({ ...e, state: saved.events[i].state, progress: saved.events[i].progress, ttl: saved.events[i].ttl })),
            batchesCleared: 0, event: null, objective: "" };
        }
        // Continuing an unfinished raid gauntlet adopts the endless rules while
        // retaining the saved encounter, rolled sequence, and exact enemy HP.
        if (g.arena && g.arena.version === 2 && (data.status === undefined || data.status === "active")) {
          const a = g.arena, cleared = a.wave - (a.waiting ? 0 : 1);
          if (a.defeated.length !== cleared) return null;
          Object.assign(a, { version: 3, cycle: 1, round: a.wave, cycleStartWave: 1,
            clearedWaves: cleared, rewardedWave: cleared, bankedEmbers: 0 });
        }
        if (g.arena && g.arena.version === 3 && g.arena.nextIn === undefined) g.arena.nextIn = g.arena.waiting ? 8 : 0;
        g.story = { choices: {}, seen: [] };
        if (
          data.story &&
          Number.isInteger(data.story.variant) &&
          data.story.variant >= 0 &&
          data.story.variant <= 4
        )
          g.story.variant = data.story.variant;
        if (data.story && data.story.choices) {
          for (const group of ["oath", "bargain"]) {
            const id = data.story.choices[group];
            if (D.storyChoices[id] && D.storyChoices[id].group === group)
              g.story.choices[group] = id;
          }
          if (Array.isArray(data.story.seen))
            g.story.seen = data.story.seen
              .filter((id) => typeof id === "string" && id.length < 80)
              .slice(0, 30);
        }
        g.players.forEach((p, i) => {
          p.playerIndex = i;
          p.downed = p.hp <= 0;
          p.reviveProgress = 0;
          p.beingRevived = false;
          p.revivedBy = null;
        });
        [
          "rng",
          "uid",
          "floorIndex",
          "elapsed",
          "kills",
          "seals",
          "rooms",
          "result",
        ].forEach((k) => {
          if (data[k] !== undefined) g[k] = data[k];
        });
        g.status = ["active", "dead", "won"].includes(data.status)
          ? data.status
          : "active";
        g._settled = g.status !== "active";
        if (g.status === "active" && g.players.every((p) => p.hp <= 0))
          return null;
        g.room = g.rooms.find((r) => r.id === data.roomId);
        g.enemies = g.room.enemies;
        g.drops = g.room.drops || [];
        g.projectiles = [];
        g.hazards = [];
        g.effects = []; g.abilities = []; g.pickups = []; g.deaths = []; g.cinematic = null; g.encounter = null;
        g.summons = Array.isArray(data.summons) ? data.summons.filter(s => s && ["skeleton", "ghoul", "bone_archer"].includes(s.kind) && Number.isInteger(s.ownerIndex) && g.players[s.ownerIndex] && num(s.x, 0, g.room.w) && num(s.y, 0, g.room.h) && num(s.hp, 0, 100) && num(s.maxHp, 1, 100)).slice(0, 60).map(s => {
          const persistent = !!s.persistent, maxTtl = persistent ? ARMY_LIFETIME : PASSIVE_SUMMON_IDLE_LIFETIME;
          // Older Army saves used null for an unlimited lifetime.
          const ttl = clamp(s.ttl == null ? maxTtl : finite(s.ttl, maxTtl), 0, maxTtl);
          return { ...s, persistent, ttl, maxTtl, cooldown: .5, attackTime: 0, deathTime: clamp(finite(s.deathTime, 0), 0, .7) };
        }) : [];
        g.rooms.forEach(r => { r.pendingSpawns = r.pendingSpawns || []; r.encounterClock = clamp(finite(r.encounterClock, 0), 0, 10000000); r.fractures = []; });
        if (g.hallway) {
          g.hallway.event = null;
          // A save cancels transient warnings. Unfinished side events can be retried.
          g.hallway.events.forEach(e => { if (e.state === "active") { e.state = "ready"; e.ttl = 0; } });
          g.hallway.batches.forEach(b => {
            const gate = g.room.fixtures.find(f => f.kind === "hallwayGate" && f.id === b.id);
            gate.locked = b.state !== "cleared";
            gate.cells = g.room.tiles[Math.floor(b.gateY)].map((t, x) => t === 0 ? x : -1).filter(x => x >= 0);
            gate.x = (gate.cells[0] + gate.cells[gate.cells.length - 1] + 1) / 2;
          });
          g._hallwayObjective();
        }
        g.events = [];
        // Cancel telegraphs whose associated transient hazards were not saved.
        g.enemies.forEach((e) => {
          e.attack = null;
          e.cooldown = Math.max(0.75, e.cooldown || 0);
          e.damageMultiplier = clamp(finite(e.damageMultiplier, 1), 1, 8);
          e.shellTime = clamp(finite(e.shellTime, 0), 0, 4);
          e.exposedTime = clamp(finite(e.exposedTime, 0), 0, 3);
          e.lastPattern = typeof e.lastPattern === "string" ? e.lastPattern : null;
          e.patternReady = e.patternReady && typeof e.patternReady === "object" && !Array.isArray(e.patternReady)
            ? Object.fromEntries(Object.entries(e.patternReady).filter(([kind, ready]) => /^[a-z_]+$/.test(kind) && Number.isSafeInteger(ready) && ready >= 0 && ready <= e.cycle + 5).slice(0, 12)) : {};
        });
        g.players.forEach((p, i) =>
          g._withPlayer(i, () => {
            g._stats();
            p.x = clamp(finite(p.x, g.room.w / 2), 1.5, g.room.w - 1.5);
            p.y = clamp(finite(p.y, g.room.h - 5), 1.5, g.room.h - 1.5);
            p.iframes = 0.7;
            if (!g._walkable(p.x, p.y, 0.32)) {
              p.x = g.room.w / 2 + i;
              p.y = g.room.h - 6;
            }
            p.maxPotions = 5;
            p.facing = finite(p.facing, -Math.PI / 2);
            for (const key of [
              "attackCooldown",
              "skillCooldown",
              "dodgeCooldown",
              "dodgeTime",
              "guardTime",
              "attackTime",
            ])
              p[key] = clamp(finite(p[key], 0), 0, 20);
            p.dodgeTime = 0; p.rallyTime = 0; p.wardTime = 0; p.wardHp = 0; p.ambushBuffTime = 0;
            p.chargeTime = 0; p.prismTime = 0; p.abilityCooldown = p.skillCooldown;
            p.chargeDash = 0;
            p.chargeHitIds = [];
          }),
        );
        for (const r of g.rooms) { r.fixtures.filter(f => f.kind === "chest").forEach(f => { f.size = 1.35; }); if (r.type === "boss" && !r.terrain) g._initBossTerrain(r); }
        g._updateDoors();
        g._repairActors(true);
        g._navAge = 0;
        return g;
      } catch (_) {
        return null;
      }
    }
  }
  const api = { Game, profile, purchaseUpgrade, normalizeParty, version: 1 };
  root.DungeonCore = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
