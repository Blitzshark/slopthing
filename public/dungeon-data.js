(function (root) {
  "use strict";
  const classes = {
    knight: {
      id: "knight",
      name: "Knight",
      title: "The oath endures",
      hp: 120,
      speed: 4.4,
      weapon: "iron_sword",
      sprite: "knight",
      color: "#f2d289",
      skill: "Iron Charge",
      skillDescription:
        "Ready your blade, then lunge forward with a heavy, piercing thrust. Dodge to cancel the windup.",
      skillCooldown: 11,
      description:
        "A stalwart swordfighter. Strong armor, sweeping strikes, and a devastating forward charge.",
    },
    arcanist: {
      id: "arcanist",
      name: "Arcanist",
      title: "Knowledge burns bright",
      hp: 85,
      speed: 4.6,
      weapon: "ember_wand",
      sprite: "wizard",
      color: "#ad9aff",
      skill: "Arcane Nova",
      skillDescription: "A freezing burst damages and slows every nearby foe.",
      skillCooldown: 10,
      description:
        "A nimble spellcaster. Hurl fire at a distance and freeze danger with a nova.",
    },
    rogue: {
      id: "rogue",
      name: "Rogue",
      title: "Leave only a shadow",
      hp: 95,
      speed: 5.1,
      weapon: "twin_daggers",
      sprite: "rogue",
      color: "#8ce3c6",
      skill: "Knife Fan",
      skillDescription:
        "Throw seven piercing knives. Dodge farther and recover sooner.",
      skillCooldown: 8,
      description:
        "A swift skirmisher. Fast blades, a fan of knives, and a long, quick dodge.",
    },
  };
  const weapons = {
    iron_sword: {
      id: "iron_sword",
      name: "Wayfarer Sword",
      sprite: "sword",
      type: "melee",
      damage: 22,
      cooldown: 0.44,
      range: 2.3,
      arc: 1.9,
      color: "#f2e5bd",
      description: "A dependable blade with a broad, forgiving sweep.",
    },
    knight_blade: {
      id: "knight_blade",
      name: "Dawnbreaker",
      sprite: "longsword",
      type: "melee",
      damage: 31,
      cooldown: 0.57,
      range: 2.8,
      arc: 2.2,
      effect: "radiant",
      color: "#ffe78d",
      description:
        "A long golden sweep. Restores 2 health for each defeated foe.",
    },
    spear: {
      id: "spear",
      name: "Sentinel Spear",
      sprite: "spear",
      type: "thrust",
      damage: 32,
      cooldown: 0.51,
      range: 4.0,
      arc: 0.48,
      knockback: 0.7,
      color: "#e6d8ba",
      description: "A precise, far-reaching thrust that pushes enemies back.",
    },
    greatsword: {
      id: "greatsword",
      name: "Gravestone",
      sprite: "greatsword",
      type: "melee",
      damage: 47,
      cooldown: 0.86,
      range: 3.2,
      arc: 2.6,
      knockback: 1.3,
      color: "#b9c9d0",
      description:
        "A massive cleave. Slow, heavy strikes stagger a whole crowd.",
    },
    frost_blade: {
      id: "frost_blade",
      name: "Winterglass",
      sprite: "ice_sword",
      type: "melee",
      damage: 25,
      cooldown: 0.48,
      range: 2.6,
      arc: 2,
      effect: "frost",
      color: "#a4eeff",
      description:
        "A crystalline edge that chills foes and slows their attacks.",
    },
    twin_daggers: {
      id: "twin_daggers",
      name: "Pilferer's Dagger",
      sprite: "dagger",
      type: "melee",
      damage: 13,
      cooldown: 0.22,
      range: 1.9,
      arc: 1.8,
      crit: 0.16,
      color: "#e4eaf1",
      description: "A fast, light dagger with a greatly increased critical chance.",
    },
    venom_fangs: {
      id: "venom_fangs",
      name: "Viper Fangs",
      sprite: "poison_dagger",
      type: "melee",
      damage: 16,
      cooldown: 0.28,
      range: 2,
      arc: 1.6,
      effect: "poison",
      color: "#a5e478",
      description: "Each cut poisons its victim for lingering damage.",
    },
    ember_wand: {
      id: "ember_wand",
      name: "Cinder Wand",
      sprite: "fire_staff",
      type: "ranged",
      damage: 23,
      cooldown: 0.48,
      range: 14,
      projectile: "fire",
      speed: 12,
      effect: "fire",
      color: "#ffab71",
      description: "Cast embers that ignite enemies and burst on impact.",
    },
    frost_staff: {
      id: "frost_staff",
      name: "Rimewood Staff",
      sprite: "ice_staff",
      type: "ranged",
      damage: 26,
      cooldown: 0.63,
      range: 15,
      projectile: "frost",
      speed: 11,
      effect: "frost",
      pierce: 1,
      color: "#9beafa",
      description: "A piercing ice bolt chills two enemies in its path.",
    },
    storm_rod: {
      id: "storm_rod",
      name: "Stormcall",
      sprite: "lightning_staff",
      type: "ranged",
      damage: 25,
      cooldown: 0.65,
      range: 13,
      projectile: "lightning",
      speed: 19,
      effect: "chain",
      color: "#e5c2ff",
      description: "Lightning leaps from its target to two nearby enemies.",
    },
    hunter_bow: {
      id: "hunter_bow",
      name: "Hollowwood Bow",
      sprite: "bow",
      type: "ranged",
      damage: 33,
      cooldown: 0.59,
      range: 18,
      projectile: "arrow",
      speed: 18,
      pierce: 1,
      color: "#d5bb86",
      description: "A swift arrow passes through two enemies. Excellent reach.",
    },
    sun_scepter: {
      id: "sun_scepter",
      name: "Sunkeeper",
      sprite: "scepter",
      type: "ranged",
      damage: 38,
      cooldown: 0.79,
      range: 15,
      projectile: "sun",
      speed: 10,
      effect: "radiant",
      splash: 2.1,
      color: "#fff0a6",
      description:
        "A golden orb bursts in a wide area. Kills restore 2 health.",
    },
  };
  const armor = {
    leather: {
      id: "leather",
      name: "Scout Leathers",
      sprite: "armor_leather",
      hp: 8,
      defense: 0.04,
      description: "+8 maximum health, 4% damage protection.",
    },
    chainmail: {
      id: "chainmail",
      name: "Warden Mail",
      sprite: "armor_mail",
      hp: 16,
      defense: 0.07,
      description: "+16 maximum health, 7% damage protection.",
    },
    runic_robe: {
      id: "runic_robe",
      name: "Runic Vestments",
      sprite: "armor_robe",
      hp: 10,
      defense: 0.03,
      damage: 0.08,
      description: "+10 maximum health and 8% attack damage.",
    },
    dusk_plate: {
      id: "dusk_plate",
      name: "Duskplate",
      sprite: "armor_plate",
      hp: 24,
      defense: 0.11,
      description: "+24 maximum health, 11% damage protection.",
    },
  };
  const charms = {
    amber_heart: {
      id: "amber_heart",
      name: "Amber Heart",
      sprite: "heart",
      hp: 18,
      description: "+18 maximum health. Warm to the touch.",
    },
    wolf_fang: {
      id: "wolf_fang",
      name: "Wolf Fang",
      sprite: "fang",
      damage: 0.12,
      description: "+12% attack damage. The hunt remembers.",
    },
    wind_feather: {
      id: "wind_feather",
      name: "Wind Feather",
      sprite: "feather",
      speed: 0.45,
      stamina: 20,
      description: "+20 stamina and increased movement speed.",
    },
    lucky_coin: {
      id: "lucky_coin",
      name: "Fortune Token",
      sprite: "coin",
      crit: 0.12,
      gold: 0.3,
      description: "+12% critical chance and 30% more gold.",
    },
  };
  const rarities = {
    common: { name: "Common", color: "#d7d6ce", multiplier: 1, value: 1 },
    uncommon: {
      name: "Uncommon",
      color: "#8ddd9d",
      multiplier: 1.2,
      value: 1.5,
    },
    rare: { name: "Rare", color: "#80bfff", multiplier: 1.48, value: 2.4 },
    epic: { name: "Epic", color: "#d6a1ff", multiplier: 1.85, value: 3.6 },
  };
  const enemies = {
    skeleton: {
      name: "Vault Sentry",
      sprite: "skeleton",
      hp: 42,
      speed: 2.1,
      damage: 11,
      style: "melee",
      color: "#ded3ba",
    },
    imp: {
      name: "Ember Imp",
      sprite: "imp",
      hp: 31,
      speed: 2.5,
      damage: 10,
      style: "ranged",
      projectile: "ember",
      color: "#f69070",
    },
    bat: {
      name: "Cinder Bat",
      sprite: "bat",
      hp: 24,
      speed: 3.5,
      damage: 8,
      style: "dash",
      color: "#af8ad3",
    },
    goblin: {
      name: "Moss Stalker",
      sprite: "goblin",
      hp: 57,
      speed: 2.8,
      damage: 14,
      style: "melee",
      color: "#9cc574",
    },
    mushroom: {
      name: "Sporeling",
      sprite: "mushroom",
      hp: 48,
      speed: 1.8,
      damage: 12,
      style: "ranged",
      projectile: "spore",
      color: "#d994a5",
    },
    slime: {
      name: "Bog Slime",
      sprite: "slime",
      hp: 64,
      speed: 1.7,
      damage: 13,
      style: "dash",
      color: "#98c895",
    },
    guardian: {
      name: "Archive Guard",
      sprite: "guardian",
      hp: 77,
      speed: 2.1,
      damage: 18,
      style: "melee",
      color: "#99c9df",
    },
    wisp: {
      name: "Prism Wisp",
      sprite: "wisp",
      hp: 48,
      speed: 2.9,
      damage: 15,
      style: "ranged",
      projectile: "crystal",
      color: "#b6a5f8",
    },
    shade: {
      name: "Ink Shade",
      sprite: "shade",
      hp: 59,
      speed: 3.3,
      damage: 16,
      style: "dash",
      color: "#a6a2d8",
    },
    bone_captain: {
      name: "The Oathbreaker",
      sprite: "skeleton_boss",
      hp: 230,
      speed: 2.2,
      damage: 19,
      style: "miniboss",
      color: "#e3c69c",
    },
    root_brute: {
      name: "Old Root",
      sprite: "ogre",
      hp: 330,
      speed: 1.9,
      damage: 24,
      style: "miniboss",
      color: "#a5b87a",
    },
    prism_sentinel: {
      name: "Prism Sentinel",
      sprite: "guardian_boss",
      hp: 400,
      speed: 2.5,
      damage: 24,
      style: "miniboss",
      color: "#acdaf3",
    },
    ash_duelist: {
      name: "Ashen Duelist", title: "The Last Emberblade", sprite: "skeleton_boss",
      hp: 290, speed: 2.8, damage: 22, style: "miniboss", theme: "ashen", color: "#edb17e",
      patterns: ["duelist_guard", "lunge", "sweep", "ember_feint"],
      description: "A guarded duelist who lunges, then exposes a flank. Break the guard with a heavy charge or strike from behind.",
    },
    mire_caller: {
      name: "Mire Caller", title: "Voice Beneath the Bog", sprite: "ogre",
      hp: 350, speed: 1.8, damage: 23, style: "miniboss", theme: "moss", color: "#9bc58b",
      patterns: ["roots", "brood_call", "spores", "bog_ring"],
      description: "Calls a bounded slime brood and marks root traps. Its slow expanding bog ring leaves room to dodge.",
    },
    glass_harrier: {
      name: "Glass Harrier", title: "The Shattered Wing", sprite: "guardian_boss",
      hp: 320, speed: 3.1, damage: 22, style: "miniboss", theme: "crystal", color: "#bcdff4",
      patterns: ["markedshot", "prismfan", "glass_blink", "mirror_volley"],
      description: "Marks your position before firing, shifts to a warned destination, and sends a narrow returning crystal volley.",
    },
    iron_leviathan: {
      name: "Iron Leviathan", sprite: "guardian_boss", hp: 2450, speed: 1.7, damage: 28,
      style: "boss", theme: "ashen", color: "#d5a988",
    },
    hollow_choir: {
      name: "The Hollow Choir", sprite: "wizard_boss", hp: 2300, speed: 2.3, damage: 27,
      style: "boss", theme: "crystal", color: "#c9b9f5",
    },
    drowned_regent: {
      name: "Drowned Regent", sprite: "ogre_boss", hp: 2600, speed: 1.9, damage: 28,
      style: "boss", theme: "moss", color: "#91c5ae",
    },
    cinder_king: {
      name: "The Cinder King",
      title: "Keeper of the First Flame",
      sprite: "demon",
      hp: 530,
      speed: 2,
      damage: 24,
      style: "boss",
      color: "#f49b72",
    },
    bloom_matriarch: {
      name: "Bloom Matriarch",
      title: "Mother of the Forgotten Garden",
      sprite: "ogre_boss",
      hp: 720,
      speed: 1.7,
      damage: 28,
      style: "boss",
      color: "#b6d994",
    },
    archivist: {
      name: "The Last Archivist",
      title: "An Eternity in Broken Glass",
      sprite: "wizard_boss",
      hp: 920,
      speed: 2.3,
      damage: 30,
      style: "boss",
      color: "#baa9f8",
    },
  };
  const floors = [
    {
      id: "vault",
      name: "Ashen Vault",
      subtitle: "Beneath the extinguished city",
      theme: "ashen",
      accent: "#efa977",
      color: "#efa977",
      tile: "vault",
      enemies: ["skeleton", "imp", "bat"],
      miniboss: "bone_captain",
      boss: "cinder_king",
      puzzle: "runes",
      seal: "Ember",
      intro:
        "Find the rune seal and defeat the Oathbreaker. Both seals open the northern throne room.",
    },
    {
      id: "crypt",
      name: "Moss Crypt",
      subtitle: "Where the old roots remember",
      theme: "moss",
      accent: "#a8d49b",
      color: "#a8d49b",
      tile: "moss",
      enemies: ["goblin", "mushroom", "slime"],
      miniboss: "root_brute",
      boss: "bloom_matriarch",
      puzzle: "crates",
      seal: "Verdant",
      intro:
        "Push both stone crates onto the marked plates and face Old Root to recover the two seals.",
    },
    {
      id: "archive",
      name: "Crystal Archive",
      subtitle: "The final light of a lost age",
      theme: "crystal",
      accent: "#b9aff5",
      color: "#b9aff5",
      tile: "crystal",
      enemies: ["guardian", "wisp", "shade"],
      miniboss: "prism_sentinel",
      boss: "archivist",
      puzzle: "mirrors",
      seal: "Prismatic",
      intro:
        "Turn the two mirrors to carry the crystal beam to its receiver. The last guardian holds the second seal.",
    },
  ];
  const upgrades = {
    vitality: {
      id: "vitality",
      name: "Enduring Heart",
      description: "+8 starting maximum health per rank.",
      max: 5,
      cost: 15,
      step: 12,
    },
    force: {
      id: "force",
      name: "Tempered Spirit",
      description: "+5% attack damage per rank.",
      max: 5,
      cost: 18,
      step: 14,
    },
    alchemy: {
      id: "alchemy",
      name: "Alchemist’s Gift",
      description: "Potions heal 5% more per rank.",
      max: 4,
      cost: 12,
      step: 10,
    },
  };
  const weaponArt = {
    iron_sword: "weapon_knight_sword",
    knight_blade: "weapon_golden_sword",
    spear: "weapon_spear",
    greatsword: "weapon_anime_sword",
    frost_blade: "weapon_lavish_sword",
    twin_daggers: "weapon_knife",
    venom_fangs: "weapon_knife",
    ember_wand: "weapon_red_magic_staff",
    frost_staff: "weapon_green_magic_staff",
    storm_rod: "weapon_red_gem_sword",
    hunter_bow: "weapon_bow",
    sun_scepter: "weapon_mace",
  };
  Object.keys(weapons).forEach((id) => {
    weapons[id].sprite = weaponArt[id];
  });
  const arenaModifiers = {
    relentless: {
      id: "relentless",
      name: "Relentless",
      description:
        "The guardian moves faster and recovers quickly between attacks.",
    },
    stormbound: {
      id: "stormbound",
      name: "Stormbound",
      description:
        "Each special attack releases an additional fan of crystal bolts.",
    },
    overgrown: {
      id: "overgrown",
      name: "Wildgrowth",
      description: "Roots erupt beneath the heroes during every boss windup.",
    },
    unyielding: {
      id: "unyielding",
      name: "Unyielding",
      description:
        "The guardian has 25% more health and enters its final phase earlier.",
    },
  };
  const storyChoices = {
    rescue: {
      id: "rescue",
      group: "oath",
      name: "Rescue the Lantern Scout",
      description:
        "A grateful companion lights the way: +12 maximum health and +0.25 movement speed for every hero.",
    },
    focus: {
      id: "focus",
      group: "oath",
      name: "Bind the Ancient Flame",
      description:
        "The flame sharpens your resolve: every hero deals 15% more damage.",
    },
    supplies: {
      id: "supplies",
      group: "bargain",
      name: "Accept the Keeper's Supplies",
      description: "Every hero receives one healing draught and 25 gold.",
    },
    cursed: {
      id: "cursed",
      group: "bargain",
      name: "Take the Thornbound Pact",
      description:
        "Enemies gain 15% health and 10% damage, while relics become more likely to have a higher rarity.",
    },
  };
  const expeditions = {
    relic_tide: {
      id: "relic_tide",
      name: "Relic Tide",
      description:
        "A second reliquary chest, richer coin drops, and a better chance of rare relics.",
      quality: 0.12,
      goldBonus: 0.2,
      extraTreasure: true,
    },
    iron_patrol: {
      id: "iron_patrol",
      name: "Iron Patrol",
      description:
        "Larger patrols and more elite foes protect unusually rich coin caches.",
      extraEnemies: 2,
      eliteBonus: 0.18,
      goldBonus: 0.35,
      quality: 0.06,
    },
    lantern_road: {
      id: "lantern_road",
      name: "Lantern Road",
      description:
        "Mara carries an extra relic and sells every item for 25% less gold.",
      extraStock: 1,
      priceMult: 0.75,
    },
    wild_magic: {
      id: "wild_magic",
      name: "Wild Magic",
      description:
        "Enemies move 12% faster. Better relics and extra healing draughts reward the risk.",
      enemySpeed: 1.12,
      quality: 0.18,
      potionChance: 0.1,
    },
  };
  weapons.thorncaster = {
    id: "thorncaster",
    name: "Thorncaster",
    sprite: "weapon_bow_2",
    type: "ranged",
    damage: 16,
    cooldown: 0.82,
    range: 14,
    projectile: "thorn",
    speed: 13,
    effect: "poison",
    shots: 3,
    spread: 0.16,
    color: "#b5dc8b",
    description:
      "A fan of three poisoned thorns. Strong against clustered foes.",
  };
  enemies.ironbound = {
    name: "Ironbound Marauder",
    sprite: "masked_orc",
    hp: 108,
    speed: 1.8,
    damage: 20,
    style: "armored",
    elite: true,
    color: "#c9b391",
    description:
      "Frontal armor turns aside ordinary attacks. Dodge its rush, then strike during the windup or from behind.",
  };
  enemies.thorn_shaman = {
    name: "Thorn Shaman",
    sprite: "orc_shaman",
    hp: 83,
    speed: 2.1,
    damage: 17,
    style: "ritualist",
    elite: true,
    color: "#b4d394",
    description:
      "Marks the ground with roots and restores wounded allies. Interrupt the ritual by defeating its caster.",
  };
  floors[0].elites = ["ironbound"];
  floors[1].elites = ["thorn_shaman"];
  floors[2].elites = ["ironbound", "thorn_shaman"];
  Object.values(enemies).forEach(enemy => {
    if (enemy.style === "melee") enemy.attackPatterns = ["strike", "lunge", "sweep"];
    if (enemy.style === "ranged") enemy.attackPatterns = ["shot", "spreadshot", "markedshot"];
    if (enemy.style === "dash") enemy.attackPatterns = ["dash", "pounce"];
  });
  const weaponAbilities = {
    iron_sword: { name: "Iron Stampede", kind: "rush", cooldown: 11, duration: .65, windup: .55, damage: 95, range: 4.8, description: "Brace for a moment, then burst forward in a heavy charge that knocks whole crowds aside." },
    knight_blade: { name: "Dawn Circle", kind: "dawn", cooldown: 12, radius: 4.5, damage: 65, description: "A radiant circle strikes nearby foes and restores health for every enemy struck." },
    spear: { name: "Heartpiercer", kind: "impale", cooldown: 8, range: 7, damage: 95, description: "Drive a narrow, powerful thrust through every enemy ahead and push them back." },

    frost_blade: { name: "Winter's Embrace", kind: "frost_nova", cooldown: 10, radius: 5.3, damage: 46, description: "An icy nova freezes nearby foes and erases incoming enemy missiles." },
    twin_daggers: { name: "Knife Fan", kind: "knife_fan", cooldown: 7, range: 14, damage: 17, description: "Throw seven fast piercing knives in a close fan." },
    venom_fangs: { name: "Viper's Breath", kind: "venom_cloud", cooldown: 10, radius: 3.6, duration: 4, damage: 7, description: "Leave a lingering poison cloud that repeatedly harms and poisons enemies." },
    ember_wand: { name: "Cinder Prism", kind: "homing_prism", cooldown: 12, radius: 3.6, duration: 3.2, damage: 14, description: "A rotating prism pursues enemies, burns them with pulses, then bursts in a fiery explosion." },
    frost_staff: { name: "Glacier Shards", kind: "glacier", cooldown: 10, range: 16, damage: 35, description: "Send five piercing ice shards across a wide fan, chilling everything in their path." },
    storm_rod: { name: "Thunder Web", kind: "thunder", cooldown: 11, radius: 8, damage: 38, description: "Call lightning onto up to four enemies. Every strike chains to nearby foes." },
    hunter_bow: { name: "Ranger's Volley", kind: "volley", cooldown: 9, range: 19, damage: 28, description: "Release five swift arrows that pierce enemies in a narrow fan." },
    sun_scepter: { name: "Sanctuary", kind: "sanctuary", cooldown: 14, radius: 4.5, damage: 60, description: "Heal nearby living allies for a quarter of their health and burn enemies with radiant light." },
    thorncaster: { name: "Bramble Barrage", kind: "bramble", cooldown: 10, range: 13, damage: 18, description: "Scatter nine poisoned thorns that briefly root enemies on impact." }
  };
  Object.entries(weaponAbilities).forEach(([id, ability]) => { ability.id = id; ability.weaponId = id; weapons[id].ability = ability; weapons[id].abilityId = id; });
  weapons.twin_daggers.damage = 11; weapons.twin_daggers.cooldown = .2; weapons.twin_daggers.range = 1.8;
  classes.knight.passive = "Plate Training"; classes.knight.passiveDescription = "120 base health and 6% damage protection.";
  classes.arcanist.passive = "Arcane Training"; classes.arcanist.passiveDescription = "85 base health and 8% increased damage with every weapon.";
  classes.rogue.passive = "Quickstep"; classes.rogue.passiveDescription = "95 base health, 6% extra critical chance, and longer, cheaper dodges.";
  Object.values(classes).forEach(cls => { cls.innate = { name: cls.passive, description: cls.passiveDescription }; cls.skill = cls.passive; cls.skillDescription = cls.passiveDescription; });
  classes.knight.description = "A durable swordfighter with strong armor and extra health. Excels at staying close.";
  classes.arcanist.description = "A fragile spellcaster with increased weapon damage. Begins with a Cinder Wand.";
  classes.rogue.description = "A swift skirmisher with quick blades, extra critical chance, and efficient dodges.";
  classes.necromancer = {
    id: "necromancer", name: "Necromancer", title: "The grave answers", rarity: "mythical",
    hp: 88, speed: 4.35, weapon: "skull_staff", sprite: "necromancer", color: "#85de9e",
    passive: "Bloodbound Legion", passiveDescription: "Every weapon steals 3% life. Every fifth personal kill raises a weak undead that fades after 10 seconds without a target.",
    description: "A mythical summoner in black and green with a skull mask. Homing skulls and a loyal undead army overwhelm the vault.",
  };
  weapons.skull_staff = { id: "skull_staff", name: "Skullcaller", sprite: "weapon_green_magic_staff", type: "ranged", damage: 10, cooldown: .6, range: 18, projectile: "skull", speed: 8, homing: true, color: "#8ceca6", description: "Slow, low damage skulls follow living targets. Its Q raises a varied army for 40 seconds." };
  weaponAbilities.skull_staff = { id: "skull_staff", weaponId: "skull_staff", name: "Army of the Undead", kind: "army_undead", cooldown: 24, count: 8, description: "Raise eight skeletons, ghouls and bone archers for 40 seconds, with distinct strikes and death bursts." };
  weapons.skull_staff.ability = weaponAbilities.skull_staff; weapons.skull_staff.abilityId = "skull_staff";
  Object.assign(weapons.greatsword, { name: "Broadsword", rarity: "rare", damage: 37, cooldown: .9, arc: 2.9, description: "A rare, slow broadsword with a wide, weighty cleave. Carries no weapon ability." });
  delete weapons.greatsword.ability; delete weapons.greatsword.abilityId;
  const raceAbilities = {
    knight: { id: "defensive_rally", kind: "defensive_rally", name: "Defensive Rally", cooldown: 16, radius: 6, duration: 5, description: "Rally nearby allies with 8% extra protection and damage for five seconds." },
    rogue: { id: "pickpocket", kind: "pickpocket", name: "Pickpocket", cooldown: 12, radius: 6, description: "Search nearby defeated enemies for extra coins and equipment. Shop purchases always cost 15% less." },
    arcanist: { id: "arcane_ward", kind: "arcane_ward", name: "Arcane Ward", cooldown: 15, duration: 5, absorb: 30, description: "Restore 30 stamina and conjure a ward that absorbs 30 damage for five seconds." },
    necromancer: { id: "soul_harvest", kind: "soul_harvest", name: "Soul Harvest", cooldown: 18, radius: 6, damage: 16, description: "Harvest nearby foes with a spectral pulse and restore a little health for each soul struck." },
  };
  classes.rogue.passiveDescription += " Shop prices are 15% lower.";
  Object.values(classes).forEach(cls => { cls.raceAbility = raceAbilities[cls.id]; cls.innate = { name: cls.passive, description: cls.passiveDescription }; cls.skill = cls.passive; cls.skillDescription = cls.passiveDescription; });
  const raids = {
    ember_colossus: { id: "ember_colossus", name: "Ember Colossus", kind: "cinder_king", theme: "ashen", hp: 2200, scale: 1.9, patterns: ["fan", "meteors", "raid_lanes", "raid_fracture", "ring"], title: "Heart of the Broken Furnace" },
    rot_titan: { id: "rot_titan", name: "The Rot Titan", kind: "bloom_matriarch", theme: "moss", hp: 2650, scale: 2.1, patterns: ["roots", "spores", "raid_fracture", "summon", "raid_lanes"], title: "The Garden Devours" },
    prism_sovereign: { id: "prism_sovereign", name: "Prism Sovereign", kind: "archivist", theme: "crystal", hp: 2400, scale: 1.85, patterns: ["prismfan", "raid_lanes", "orbits", "raid_fracture", "blink"], title: "The Last Light Unbound" },
    iron_leviathan: { id: "iron_leviathan", name: "Iron Leviathan", kind: "iron_leviathan", theme: "ashen", hp: 2500, scale: 2.05, patterns: ["iron_dash", "crushing_cross", "iron_shell", "furnace_salvo", "raid_fracture"], title: "The Walking Siege" },
    hollow_choir: { id: "hollow_choir", name: "The Hollow Choir", kind: "hollow_choir", theme: "crystal", hp: 2350, scale: 1.9, patterns: ["choir_beams", "choir_orbit", "prismfan", "resonance", "glass_blink"], title: "Three Voices, One Silence" },
    drowned_regent: { id: "drowned_regent", name: "Drowned Regent", kind: "drowned_regent", theme: "moss", hp: 2750, scale: 2.1, patterns: ["tidal_rows", "brine_bounce", "tidal_brood", "undertow", "bog_ring"], title: "Sovereign of the Sunken Court" },
  };
  const D = {
    version: 1, maxParty: 3, maxHumans: 2,
    tileSize: 16,
    classes,
    weapons,
    armor,
    charms,
    rarities,
    enemies,
    floors,
    upgrades,
    expeditions,
    arenaModifiers,
    storyChoices, weaponAbilities, raceAbilities, raids,
    upgradeCost: (id, rank) =>
      upgrades[id] ? upgrades[id].cost + upgrades[id].step * rank : Infinity,
  };
  root.DungeonData = D;
  if (typeof module !== "undefined" && module.exports) module.exports = D;
})(typeof globalThis !== "undefined" ? globalThis : this);
