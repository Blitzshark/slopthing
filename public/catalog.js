(function (root) {
  "use strict";
  // Six independently specified designs per discipline. Traits change combat rules,
  // not just damage or color. Mythics also have a signature ultimate behavior.
  const disciplines = {
    burst: {
      color: "#9ab9db",
      gun: "tdScout",
      base: "tdPlate",
      tag: "BURST",
      air: true,
    },
    scatter: {
      color: "#f0c28a",
      gun: "tdCannon",
      base: "tdHex",
      tag: "MULTISHOT",
      air: false,
    },
    ricochet: {
      color: "#ace1bd",
      gun: "tdScout",
      base: "tdDiamond",
      tag: "RICOCHET",
      air: true,
    },
    venom: {
      color: "#b3d970",
      gun: "tdFreezer",
      base: "tdHex",
      tag: "TOXIN",
      air: false,
    },
    cryo: {
      color: "#8cd9ee",
      gun: "tdFreezer",
      base: "tdSquare",
      tag: "CRYO",
      air: true,
    },
    seismic: {
      color: "#daa57f",
      gun: "tdMortar",
      base: "tdSquare",
      tag: "SHOCKWAVE",
      air: false,
    },
    laser: {
      color: "#f08aa7",
      gun: "tdRail",
      base: "tdPlate",
      tag: "FOCUSED BEAM",
      air: true,
    },
    gravity: {
      color: "#b69aee",
      gun: "gem",
      base: "tdDiamond",
      tag: "GRAVITY",
      air: true,
    },
    traps: {
      color: "#e8b878",
      gun: "tdPlant",
      base: "tdHex",
      tag: "ROAD TRAPS",
      air: false,
    },
    summon: {
      color: "#a5d0ba",
      gun: "tdPlane",
      base: "tdPlate",
      tag: "SQUADRON",
      air: true,
    },
    support: {
      color: "#83d9c4",
      gun: "tdBeacon",
      base: "tdDiamond",
      tag: "SUPPORT",
      air: true,
    },
    industry: {
      color: "#e2ce80",
      gun: "tdTruck",
      base: "tdSquare",
      tag: "ECONOMY",
      air: false,
    },
    hex: {
      color: "#d6a4db",
      gun: "gem",
      base: "tdHex",
      tag: "CURSES",
      air: true,
    },
    execution: {
      color: "#f0ab9a",
      gun: "tdSniper",
      base: "tdPlate",
      tag: "FINISHER",
      air: true,
    },
    orbit: {
      color: "#b3d3f3",
      gun: "tdJet",
      base: "tdDiamond",
      tag: "ORBITAL",
      air: true,
    },
    siege: {
      color: "#d7c294",
      gun: "tdMortar",
      base: "tdSquare",
      tag: "SIEGE",
      air: false,
    },
  };
  // Name | build cash | damage | interval | range (cells) | trait | ability | purpose
  const designs = {
    burst: `Cadet|175|6|1|3.2|burst|Drill Order|Three-shot bursts; a third barrel arrives at level 3.
Breacher|280|8|1.3|2.7|shred|Breach Protocol|Burst rounds strip armor before heavier towers fire.
Ranger|400|10|1.1|4.2|mark|Marked Volley|Marks a target so every allied tower deals extra damage.
Gunslinger|550|14|1.2|3.4|crit|High Noon|Every third burst is a guaranteed critical volley.
Tempest|850|16|0.85|3.8|chain|Crossfire|Burst rounds ricochet into nearby enemies.
Vanguard Prime|1500|24|0.9|4.4|execute|Last Stand|Triple cannons finish weakened targets; ultimate unloads a storm of volleys.`,
    scatter: `Buckshot|240|7|1.4|2.6|fan|Wide Volley|A close-range fan strikes three different enemies.
Flak Battery|380|10|1.6|3.5|antiair|Skybreaker|Flak hits aircraft for triple damage and splashes nearby flyers.
Glassblower|420|8|1.5|3|bleed|Shatterstorm|Glass fragments leave a stacking bleed on several enemies.
Hydra|650|13|1.5|3.5|multi|Fivefold|Five independent barrels share damage across a whole group.
Pyroclast|850|17|1.8|3.3|burn|Molten Fan|Burning pellets ignite several targets and leave flame trails.
Thousand Petals|1450|22|1.6|4|nova|Petal Eclipse|A radial barrage hits everything in range, then blooms again.`,
    ricochet: `Slinger|200|15|1.2|3.2|bounce|Double Back|A stone bounces to a second target with no lost damage.
Bankshot|325|20|1.5|3.5|shield|Shield Pinball|Ricochets smash shields before jumping onward.
Disc Thrower|450|22|1.3|3.6|return|Return Flight|A returning disc hits the original enemy twice.
Prism Splitter|650|25|1.6|3.8|fork|Refraction|Each bounce forks into two weaker chains.
Thunderbird|950|29|1.4|4.1|stun|Thunder Circuit|Lightning ricochets briefly stun each new victim.
Infinity Engine|1600|40|1.3|4.5|escalate|Endless Circuit|Each consecutive bounce gains damage instead of losing it.`,
    venom: `Spore Pod|180|4|0.9|2.8|poison|Spore Bloom|Poisons one target; damage continues after it leaves range.
Acid Pump|300|7|1.1|3|shred|Acid Rain|Corrosive toxin strips armor over repeated hits.
Plague Doctor|425|8|1.1|3.5|contagion|Patient Zero|An infected enemy spreads poison to its neighbors.
Widow Nest|600|10|1.3|3.2|web|Silken Grave|Toxic webs combine sustained damage and a heavy slow.
Alchemist|850|15|1.4|3.7|catalyst|Volatile Reaction|Hits on burning or poisoned enemies cause a chemical explosion.
Worldroot|1500|20|1.2|4.4|root|Verdant Collapse|Living roots poison groups and periodically root them in place.`,
    cryo: `Snowblower|190|4|0.55|2.5|cone|Whiteout|A wide cone chills several ground enemies at once.
Ice Archer|300|15|1.2|4.2|pierce|Frozen Arrow|Ice arrows pierce a line and slow every victim.
Glacier|450|8|1.5|3.4|brittle|Fracture|Chilled targets become brittle and take more allied damage.
Hailcaster|650|25|2.2|4|hail|Hail Front|Lobs icy splash shots; flyers take the full blast too.
Permafrost|900|14|1.1|3.8|freeze|Deep Winter|Every fourth hit freezes; bosses recover much faster.
Absolute Zero|1550|24|1.5|4.6|time|Zero Hour|A temporal pulse freezes a group, then leaves them heavily chilled.`,
    seismic: `Drummer|200|11|1.5|2.6|pulse|Warbeat|A ground pulse hits every enemy around the tower.
Pile Driver|350|25|2|2.8|stun|Hammerfall|Heavy impacts briefly interrupt enemies.
Faultline|500|35|2.2|4.5|line|Rupture|A crack travels in a straight line through the enemy column.
Resonator|650|18|1.3|3.4|echo|Aftershock|Every shockwave repeats for half damage.
Obsidian Heart|950|40|2.1|3.7|burn|Magma Vent|Ground pulses leave burning magma beneath their victims.
Earthshaker|1650|70|2.5|4.5|push|Continental Shift|Pushes non-boss enemies backward along their route.`,
    laser: `Surveyor|250|18|1.2|4|beam|Rangefinder|Precision beams hit instantly; no projectile travel time.
Lancer|400|26|1.6|5|line|Light Spear|A narrow beam pierces every enemy in its line.
Redshift|550|7|0.3|3.8|ramp|Critical Mass|A sustained beam ramps up while tracking the same target.
Disruptor|700|22|0.95|4|silence|Signal Cut|Beams suppress healing and jam enemy disruptors.
Aurora Array|1000|27|1|4.6|split|Aurora Sweep|Three beams lock onto separate targets at once.
Dawnstar|1750|85|1.7|5.2|solar|Stellar Ignition|A focused ray burns through armor and detonates its endpoint.`,
    gravity: `Lodestone|250|12|1.3|3.2|drag|Magnetic Well|A small gravity well slows a clustered group.
Repulsor|400|20|1.8|3.4|push|Repulsion Field|Repulses enemies along their path instead of moving them off-road.
Mass Driver|550|50|2.1|4.5|heavy|Mass Acceleration|Deals bonus damage to armored units and bosses.
Event Horizon|750|18|1.6|3.7|vortex|Black Well|Leaves a persistent slowing vortex at the target location.
Tidal Engine|1100|35|1.9|4.2|wave|Tidal Reversal|Alternates a wide slowing pulse with a penetrating gravity lance.
Singularity|1900|45|2|4.8|collapse|Horizon Collapse|Compresses enemies with a dark well; its ultimate ends in a delayed implosion.`,
    traps: `Roadworker|200|25|2|3.3|mine|Minefield|Plants visible contact mines on the route ahead of enemies.
Tar Pit|300|10|1.8|3.6|tar|Tar Flood|Sticky pools trade raw damage for a long-lasting slow.
Spike Foundry|450|18|1.5|3.5|bleed|Iron Carpet|Spiked road traps cause stacking bleeds.
Cryo Mine|600|28|2.3|4|freeze|Frozen Road|Contact mines freeze their victim and chill the surrounding group.
Thunder Seal|900|40|2.1|4.3|chain|Circuit Break|Triggered seals arc through several nearby enemies.
Judgment Gate|1600|65|2.5|5|execute|Final Crossing|A runic road seal executes weakened enemies; bosses take heavy bonus damage.`,
    summon: `Hangar|250|8|1.4|3.8|drone|Sortie|Two drones fire at independent targets.
Beekeeper|350|4|0.9|3.3|swarm|Swarm Call|A swarm stings several targets and leaves venom.
Balloon Dock|500|30|2.1|5|bomb|Bomb Run|Slow aircraft drop explosive payloads ahead of the convoy.
Falconer|650|25|1.2|4.6|hunt|Dive Order|Falcons hunt the fastest target, with a bonus against flyers.
Carrier|950|12|0.8|5|squad|Launch Wing|A growing wing of fighters covers several enemies.
Dragon Roost|1800|35|1.4|4.8|dragon|Elder's Breath|An orbiting dragon breathes an armor-melting fire cone.`,
    support: `Signal Post|250|0|0|3.2|range|Long Watch|Increases allied attack range; does not stack with itself.
Quartermaster|350|0|0|3.1|discount|Supply Drop|Nearby upgrades cost 15–30% less by level; its ability delivers cash.
Watchtower|450|12|1.4|4.6|reveal|Spotlight|Shoots marked targets and boosts nearby armor penetration.
Field Medic|600|0|0|3.6|cleanse|Recovery Pulse|Protects nearby towers from disruption and repairs base health each wave.
Chronologist|1000|0|0|3.7|haste|Borrowed Time|Accelerates allied fire and shortens active ability cooldowns.
Seraph|1800|0|0|4.2|blessing|Ascension|An angelic support engine amplifies damage, range and disruption resistance.`,
    industry: `Orchard|220|0|0|0|farm|Fruitfall|A compact orchard pays steady cash at the end of a wave.
Salvager|325|6|1.3|3.2|bounty|Scrap Rush|Tags enemies for extra salvage when any allied tower defeats them.
Bank|450|0|0|0|interest|Compound Interest|Earns interest on your wallet, capped to prevent runaway payouts.
Oil Derrick|650|0|0|4|oil|Black Gold|High wave income; its ability leaves a damaging oil slick.
Mint|950|0|0|0|mint|Royal Dividend|Income ramps with cleared waves; its ability doubles the next payout.
Celestial Foundry|1700|15|1.5|4|forge|Astral Production|Forges cash and armor-piercing rounds; its ultimate funds the whole team.`,
    hex: `Hex Doll|225|7|1.1|3.2|mark|Bad Omen|Curses a target so all allied attacks deal more damage.
Leech|350|12|1.4|3.3|leech|Life Transfer|Extracts health; defeating a marked target repairs a little base health.
Silencer|500|15|1.2|3.6|silence|Hush|Stops enemy medics and disruptors from using their skills.
Soul Lantern|700|22|1.6|3.8|soul|Soul Harvest|Gains limited damage stacks from enemies defeated nearby.
Mirror Shrine|1000|18|1.5|4|reflect|Mirror Army|A copied shot repeats on a second enemy, bypassing shields.
Eclipse Oracle|1850|40|1.8|4.8|doom|Total Eclipse|Doom marks intensify with each hit; the ultimate detonates all nearby marks.`,
    execution: `Harpoon|250|45|2.2|4|heavy|Anchor Shot|Heavy bolts deal bonus damage to armored targets.
Bounty Hunter|400|40|1.8|4.5|bounty|Wanted Alive|Marked kills give extra cash to the team.
Reaper|550|30|1.5|3.8|execute|Reaping Hour|Finishes low-health enemies; bosses resist instant kills.
Duelist|750|38|1.4|4|duel|Challenge|Focuses the strongest enemy and gains damage while tracking it.
Oathkeeper|1100|70|1.8|4.6|shield|Shield Verdict|Destroys shields and ignores armor on the follow-up hit.
Deathwatch|1900|120|2.6|5.5|missing|Final Bell|Damage grows with the victim's missing health, capped against bosses.`,
    orbit: `Satellite|250|16|1.4|4.4|orbit|Ground Track|An orbiting emitter shoots through armor.
Moonwell|400|13|1.5|3.8|tide|Lunar Tide|Alternating shots slow groups or strengthen the next strike.
Comet|550|40|2.3|5.4|comet|Cometfall|A delayed comet leaves a burning impact crater.
Astrolabe|800|25|1.4|4.2|mark|Constellation|Connects marked enemies with damaging star lines.
Meteor Ring|1150|42|1.9|4.7|ring|Meteor Shower|Several orbiting rocks hit different enemies with splash damage.
Orrery|2000|65|2.1|5.3|nova|Planetfall|A miniature solar system unleashes a delayed multi-ring nova.`,
    siege: `Catapult|275|50|3.1|5.5|lob|Stone Rain|A slow, long-range boulder deals wide splash damage.
Rocket Rack|450|25|2.2|5|salvo|Rocket Barrage|A staggered salvo tracks several targets.
Tremor Mortar|650|70|3.3|6.2|push|Groundbreaker|Explosive shells also push survivors back along the road.
Plasma Howitzer|850|65|2.7|5.8|plasma|Plasma Storm|Splash strips shields and exposes armor.
Fortress|1250|90|2.8|6|fortress|Hold the Line|Twin artillery batteries protect themselves and nearby towers from jams.
Titan Forge|2200|150|3.8|6.8|meteor|Titan's Hammer|An enormous shell announces its landing, then erupts into secondary impacts.`,
  };
  const rarities = [
    "common",
    "uncommon",
    "rare",
    "epic",
    "legendary",
    "mythic",
  ];
  const roster = [];
  for (const [family, text] of Object.entries(designs)) {
    text.split("\n").forEach((row, variant) => {
      const [name, price, damage, rate, range, trait, ability, desc] =
        row.split("|");
      const d = {
        ...disciplines[family],
        id: name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/-$/, ""),
        name,
        price: +price,
        damage: +damage,
        rate: +rate,
        range: +range,
        trait,
        ability,
        desc,
        family,
        variant,
        rarity: rarities[variant],
        unlock: [40, 80, 160, 320, 600, 1000][variant],
        cooldown: 28 + variant * 4,
        abilityLevel: variant === 5 ? 6 : 5,
        abilityWave: variant === 5 ? 12 : 8,
        abilityText: {
          burst:
            "Fires three boosted volleys, then doubles damage and fires 40% faster for 8 seconds.",
          scatter:
            "Fires an empowered multi-target volley, then doubles damage for 8 seconds.",
          ricochet:
            "Launches a powerful ricochet chain with extra bounces; attacks are empowered for 8 seconds.",
          venom:
            "Infects enemies in range and creates damaging poison pools for 6 seconds.",
          cryo: "Deals a burst of ice damage, freezes normal enemies for 3 seconds and chills them for 7. Bosses resist freezing.",
          seismic:
            "A heavy ground strike is followed by a second shockwave. Attacks are empowered for 8 seconds.",
          laser:
            "An immediate empowered beam attack, followed by 8 seconds of doubled damage and faster fire.",
          gravity:
            trait === "heavy"
              ? "Fires a single armor-piercing shot for 14× damage."
              : trait === "push"
                ? "Repels the enemy convoy three cells and delivers a heavy impact. Bosses resist the push."
                : trait === "vortex"
                  ? "Leaves a wide damaging gravity well for 10 seconds."
                  : trait === "wave"
                    ? "Rewinds the convoy and creates a powerful slowing well."
                    : trait === "collapse"
                      ? "Creates a slowing singularity for 4 seconds, ending in a massive armor-piercing implosion."
                      : "Creates a damaging magnetic well that heavily slows nearby enemies.",
          traps:
            "Places several empowered road traps around the enemy convoy. They remain for 16 seconds.",
          summon:
            "Orders an immediate empowered squadron attack; attacks deal double damage for 8 seconds.",
          support:
            trait === "discount"
              ? "Delivers a cash supply and rallies nearby towers for 8 seconds."
              : trait === "cleanse"
                ? "Repairs 12 base health, clears disruption and rallies nearby towers for 8 seconds."
                : trait === "haste"
                  ? "Cuts nearby ability cooldowns by 10 seconds and rallies towers for 8 seconds."
                  : "Clears disruption and boosts nearby towers' damage and fire rate for 8 seconds.",
          industry:
            trait === "mint"
              ? "Doubles this tower's next wave payout."
              : trait === "oil"
                ? "Creates a large burning oil slick for 10 seconds."
                : trait === "forge"
                  ? "Pays a large cash bonus to each player."
                  : "Collects an immediate cash dividend based on this tower's price and level.",
          hex:
            trait === "doom"
              ? "Detonates nearby doom marks; each stacked mark increases the burst damage."
              : trait === "silence"
                ? "Deals heavy curse damage and suppresses nearby enemy skills for 8 seconds."
                : "Strikes every enemy in range with an empowered curse.",
          execution:
            "An empowered precision shot, followed by 8 seconds of doubled damage and faster fire.",
          orbit:
            "Calls a staggered orbital bombardment with large splash impacts.",
          siege:
            "Calls a staggered artillery barrage, then empowers the battery for 8 seconds.",
        }[family],
      };
      if (trait === "antiair") d.air = true;
      d.passive = d.damage === 0;
      if (family === "industry") d.desc += " Economy limit: 3 per player.";
      roster.push(d);
    });
  }
  const additions = [
    [
      "ballista",
      "Ballista",
      300,
      42,
      2.1,
      4.6,
      "rare",
      "bolt",
      "#d7ba87",
      "PIERCING BOLTS",
      false,
      "Overdraw",
      "Heavy bolts travel through enemies in a narrow line.",
      [
        "Field Bow",
        "Steel Limbs",
        "Throughshot",
        "Repeater Frame",
        "Overdraw",
        "Siege Ballista",
      ],
      [
        "Single heavy bolt.",
        "Faster steel bow with reinforced limbs.",
        "Bolts pierce an additional target.",
        "Pierces armor and a wider line.",
        "Unlocks Overdraw at wave 8.",
        "Five-target bolts and a twin bow assembly.",
      ],
    ],
    [
      "harrier",
      "Harrier",
      480,
      14,
      2.2,
      4.2,
      "epic",
      "missiles",
      "#c1cbd6",
      "HOMING SALVO",
      true,
      "Saturation",
      "Staggered homing missiles split among several targets and explode on impact.",
      [
        "Twin Rack",
        "Guidance Array",
        "Four-Pack",
        "Warheads",
        "Saturation",
        "Strike Battery",
      ],
      [
        "Two homing missiles per salvo.",
        "Upgraded guidance and reload.",
        "Four missiles per salvo.",
        "Larger armor-piercing warheads.",
        "Unlocks Saturation at wave 8.",
        "Six missiles with enlarged blast radius.",
      ],
    ],
    [
      "sawmill",
      "Sawmill",
      380,
      18,
      3,
      3.8,
      "epic",
      "saw",
      "#c7d895",
      "ROAD SAWS",
      false,
      "Cutting Edge",
      "Launches a spinning saw along the road, cutting through several enemies.",
      [
        "Road Cutter",
        "Hardened Teeth",
        "Double Disc",
        "Diamond Edge",
        "Cutting Edge",
        "Industrial Cutter",
      ],
      [
        "A saw travels four road cells.",
        "Sharper teeth and a faster feeder.",
        "Twin saws travel six road cells.",
        "Armor-piercing diamond teeth.",
        "Unlocks Cutting Edge at wave 8.",
        "Twin saws travel eight cells and cut faster.",
      ],
    ],
    [
      "ember-kiln",
      "Ember Kiln",
      420,
      26,
      2.8,
      4,
      "rare",
      "cinder",
      "#e8a471",
      "INCENDIARY SHELLS",
      false,
      "Firebreak",
      "Lobs ceramic shells that shatter into a burning patch on the road.",
      [
        "Cinder Pot",
        "Bellows",
        "Firebed",
        "Ceramic Shells",
        "Firebreak",
        "Blast Furnace",
      ],
      [
        "A shell burns a small patch for two seconds.",
        "Hotter shells and improved bellows.",
        "Burn patches last three seconds.",
        "Piercing shrapnel and wider patches.",
        "Unlocks Firebreak at wave 8.",
        "Five-second firebeds and a twin furnace.",
      ],
    ],
    [
      "warden",
      "Military Base",
      800,
      10,
      6,
      4.5,
      "mythic",
      "patrol",
      "#a9c8ac",
      "ROAD PATROL",
      true,
      "Guided Airstrike",
      "Sends vehicles and armed troops from the base toward the enemy entrance. Later upgrades add armored carriers, tanks, rocket trucks and a mobile gun cart.",
      [
        "Patrol Post",
        "Armor Kit",
        "Escort Pair",
        "Heavy Patrol",
        "Rapid Deployment",
        "Guided Airstrike",
      ],
      [
        "A patrol vehicle and armed trooper enter from the base.",
        "Faster deployment and reinforced post.",
        "Deploys two vehicles alongside the armed escort.",
        "Armored carriers and a second trooper join the convoy.",
        "Tanks join the convoy with armor-piercing splash shells.",
        "Unlocks a first-person guided missile at wave 12. Double-tap forward to boost. Convoys include troops and a mobile gun cart.",
      ],
    ],
  ];
  for (const [
    id,
    name,
    price,
    damage,
    rate,
    range,
    rarity,
    trait,
    color,
    tag,
    air,
    ability,
    desc,
    names,
    notes,
  ] of additions) {
    roster.push({
      id,
      name,
      price,
      damage,
      rate,
      range,
      rarity,
      trait,
      color,
      tag,
      air,
      ability,
      desc,
      family: "arsenal",
      variant: additions.findIndex((row) => row[0] === id),
      base: "tdPlate",
      gun: "tdCannon",
      unlock:
        rarity === "mythic"
          ? 850
          : rarity === "legendary"
            ? 320
            : rarity === "epic"
              ? 180
              : 100,
      cooldown: trait === "patrol" ? 40 : 32,
      abilityLevel: rarity === "mythic" ? 6 : 5,
      abilityWave: rarity === "mythic" ? 12 : 8,
      abilityText:
        "Launches an empowered attack and boosts firepower for 8 seconds.",
      passive: false,
      upgrades: names.map((name, i) => ({ name, note: notes[i] })),
    });
  }
  const removed = new Set([
    "ballista",
    "fortress",
    "titan-forge",
    "plasma-howitzer",
    "tremor-mortar",
    "rocket-rack",
    "catapult",
    "meteor-ring",
    "astrolabe",
    "moonwell",
    "satellite",
    "deathwatch",
    "oathkeeper",
    "duelist",
    "bounty-hunter",
    "silencer",
    "leech",
    "hex-doll",
    "mint",
    "oil-derrick",
    "salvager",
    "orchard",
    "seraph",
  ]);
  for (let i = roster.length - 1; i >= 0; i--)
    if (removed.has(roster[i].id)) roster.splice(i, 1);
  const chrono = roster.find((d) => d.id === "chronologist");
  Object.assign(chrono, {
    name: "Chrono",
    trait: "clock",
    tag: "TIMEKEEPER",
    damage: 18,
    rate: 1.35,
    passive: false,
    ability: "Midnight",
    abilityText:
      "Turns nearby enemies grey and reverses their path movement for five seconds. Bosses rewind for 2.5 seconds.",
    desc: "Stops nearby enemies briefly every five seconds. Its ten-second clock cycle arms the next bolt to rewind the target five road cells.",
    upgrades: [
      "Clockwork",
      "Brass Escapement",
      "Timekeeper",
      "Grandfather Clock",
      "Midnight",
      "Chronometer",
    ].map((name, i) => ({
      name,
      note: [
        "Clock bolts; a time-stop pulse every five seconds.",
        "Stronger bolts and a larger clock mechanism.",
        "A ten-second revolution arms a five-cell rewind bolt.",
        "Armor-piercing clock bolts and a longer stop pulse.",
        "Unlocks Midnight at wave eight: five seconds of reverse time (bosses: 2.5).",
        "Maximum clock power and coverage. Bosses resist stopping and rewind.",
      ][i],
    })),
  });
  const ranger = roster.find((d) => d.id === "ranger");
  Object.assign(ranger, {
    tag: "CAMOUFLAGED CROSSBOW",
    damage: 56,
    rate: 2.7,
    color: "#91aa75",
    ability: "Bear Trap Volley",
    abilityLevel: 6,
    abilityWave: 12,
    cooldown: 40,
    abilityText:
      "Throws five bear traps along the road. Each instant trap kill has a 50% chance to throw another trap.",
    desc: "Heavy crossbow bolts. Hidden from enemy attacks. Detects hidden enemies from level 2. Marks targets for five seconds, granting all towers 1.25–1.5× damage. At mastery, calls wild animals from the base.",
    upgrades: [
      "Ranger",
      "Camo Netting",
      "Trail Watch",
      "Concealed Outpost",
      "Marked Volley",
      "Wildwarden",
    ].map((name, i) => ({
      name,
      note: [
        "Camouflage hides the tower. Marks recharge randomly in five to ten seconds.",
        "Hidden detection, reinforced camouflage and a steel crossbow.",
        "Heavy broadhead arrows and improved range.",
        "Armor-piercing crossbow bolts.",
        "Heavy broadheads and faster crossbow fire.",
        "Marks recharge in two to five seconds; calls animals and unlocks Bear Trap Volley at wave 12.",
      ][i],
    })),
  });
  roster.push({
    id: "magician",
    name: "Magician",
    tag: "ELEMENTAL MAGIC",
    family: "magic",
    trait: "arcane",
    variant: 0,
    rarity: "legendary",
    price: 550,
    unlock: 320,
    damage: 20,
    rate: 1.1,
    range: 3.6,
    air: true,
    color: "#bfa2ff",
    base: "tdPlate",
    gun: "tdHex",
    passive: false,
    cooldown: 65,
    abilityLevel: 6,
    abilityWave: 12,
    ability: "Rabbit Out of a Hat",
    abilityText:
      "Throws a hat ahead of the enemy line. A giant white rabbit emerges from it.",
    desc: "Fires arcane orbs. From level 3, every fifth shot cycles elements. Every 15s, throws 52 cards with four suit effects. Mastery throws a summoning hat ahead of enemies.",
    upgrades: [
      "Apprentice",
      "Second Sight",
      "Elemental Practice",
      "Grand Illusion",
      "Arcane Master",
      "Rabbit Out of a Hat",
    ].map((name, i) => ({
      name,
      note: [
        "Arcane orbs strike ground and flying targets.",
        "Second sight reveals hidden enemies.",
        "Every fifth orb carries fire, poison, lightning or frost.",
        "Elemental orbs spread their effect through a small impact area.",
        "Stronger elemental effects and faster casting.",
        "Unlocks a thrown hat at wave 12; a giant rabbit emerges where it lands.",
      ][i],
    })),
  });
  for (let i = roster.length - 1; i >= 0; i--)
    if (["reaper", "driller"].includes(roster[i].id)) roster.splice(i, 1);
  roster.push(
    {
      id: "reaper",
      name: "Reaper",
      tag: "SCYTHE MELEE",
      family: "melee",
      trait: "reap",
      variant: 0,
      rarity: "legendary",
      price: 500,
      unlock: 320,
      damage: 44,
      rate: 1.4,
      range: 1.7,
      air: false,
      color: "#b4cfbf",
      base: "tdPlate",
      gun: "tdHex",
      passive: false,
      cooldown: 65,
      abilityLevel: 6,
      abilityWave: 12,
      ability: "Grave Rift",
      abilityText:
        "A broad reap splits the road into an oozing chasm. Undead hands grasp and drag normal enemies under; bosses and minibosses resist the pull.",
      desc: "Close-range scythe sweeps hit groups. At mastery, each enemy killed by this Reaper restores one base HP, up to the base maximum.",
      upgrades: [
        "Gravekeeper",
        "Veil Sight",
        "Reaping Edge",
        "Soulsteel",
        "Black Harvest",
        "Grave Rift",
      ].map((name, i) => ({
        name,
        note: [
          "A deliberate scythe sweep cuts through nearby ground enemies.",
          "Hidden detection and a reinforced scythe.",
          "A wider reach and heavier blade.",
          "Armor-piercing soulsteel cuts.",
          "A stronger sweeping strike.",
          "Each kill restores one base HP. Unlocks Grave Rift at wave 12.",
        ][i],
      })),
    },
    {
      id: "driller",
      name: "Driller",
      tag: "MOBILE EXCAVATOR",
      family: "excavation",
      trait: "borer",
      variant: 0,
      rarity: "epic",
      price: 425,
      unlock: 180,
      damage: 5.5,
      rate: 0.22,
      range: 1.6,
      air: false,
      color: "#e9bd73",
      base: "tdPlate",
      gun: "tdCannon",
      passive: false,
      cooldown: 35,
      abilityLevel: 5,
      abilityWave: 8,
      activeAbility: false,
      passiveText: "PASSIVE · BURROWS WHEN NEEDED · 5–10s FROM LEVEL 3",
      ability: "Tunnel Drive",
      abilityText:
        "From level 3, checks for a useful relocation every 5–10 seconds. No active ability.",
      desc: "Rapid close-range drilling. From level 3, burrows to low ground every 5–10 seconds only when it needs a better firing position near threats closest to the base. Drilled tiles need 18 combat seconds to recover; preparation does not heal them.",
      upgrades: [
        "Excavator",
        "Carbide Teeth",
        "Tunnel Drive",
        "Diamond Bore",
        "Industrial Drive",
        "Earthbreaker",
      ].map((name, i) => ({
        name,
        note: [
          "A fast auger damages nearby ground enemies without projectiles.",
          "Reinforced carbide teeth and stronger cutting.",
          "Hidden detection. Checks for a useful burrow every 5–10 seconds. Stays put while it can cover nearby threats; prioritizes uncovered enemies near the base.",
          "Diamond teeth pierce armor.",
          "Stronger drilling and more efficient cutting. No active ability.",
          "A larger industrial auger and maximum drilling power.",
        ][i],
      })),
    },
  );
  const keep = new Set([
      "ranger",
      "chronologist",
      "warden",
      "magician",
      "reaper",
      "driller",
    ]),
    retired = {};
  const replacement = {
    burst: "scout",
    scatter: "cannon",
    ricochet: "scout",
    venom: "flame",
    cryo: "freezer",
    seismic: "mortar",
    laser: "sniper",
    gravity: "chronologist",
    traps: "warden",
    summon: "drone",
    support: "chronologist",
    industry: "farm",
    hex: "chronologist",
    execution: "sniper",
    orbit: "drone",
    siege: "mortar",
  };
  for (let i = roster.length - 1; i >= 0; i--)
    if (!keep.has(roster[i].id)) {
      const d = roster[i];
      retired[d.id] =
        d.id === "ember-kiln" ? "flame" : replacement[d.family] || "mortar";
      roster.splice(i, 1);
    }
  Object.assign(
    roster.find((d) => d.id === "warden"),
    {
      cooldown: 110,
      abilityText:
        "Pilot a first-person missile with WASD or arrow keys. E / Enter instantly triples descent speed; F / Slash strikes. Nine-second unboosted flight; 110-second cooldown.",
    },
  );
  roster.retired = retired;
  root.GridRetired = retired;
  root.GridRoster = roster;
  if (typeof module !== "undefined" && module.exports) module.exports = roster;
})(globalThis);
