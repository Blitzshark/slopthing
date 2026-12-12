(function (root) {
  "use strict";
  const definitions = {
    bulldozer: {
      name: "Siege Roller",
      hp: 4.2,
      speed: 0.64,
      armor: 0.36,
      leak: 5,
      reward: 84,
      sprite: "tdTank",
      color: "#d9b27e",
    },
    wardweaver: {
      name: "Wardweaver",
      hp: 2.5,
      speed: 0.76,
      armor: 0.08,
      leak: 3,
      reward: 72,
      sprite: "tdArmor",
      color: "#97cbbf",
    },
    skimmer: {
      name: "Storm Skimmer",
      hp: 1.65,
      speed: 1.45,
      armor: 0.05,
      leak: 3,
      reward: 65,
      sprite: "tdPlane",
      color: "#a8cfe7",
      air: true,
    },
    cinderling: {
      name: "Cinderling",
      hp: 1.3,
      speed: 1.3,
      armor: 0,
      leak: 2,
      reward: 46,
      sprite: "tdRunner",
      color: "#ec9d75",
    },
    wisp: {
      name: "Phase Wisp",
      hp: 1.8,
      speed: 1.05,
      armor: 0,
      leak: 3,
      reward: 68,
      sprite: "tdSplitter",
      color: "#c3afe8",
      hidden: true,
    },
    bracer: {
      name: "Bracer",
      hp: 2.3,
      speed: 0.8,
      armor: 0.12,
      leak: 3,
      reward: 54,
      sprite: "tdArmor",
      color: "#a6bca7",
    },
    rally: {
      name: "Signal Bugler",
      hp: 1.9,
      speed: 0.9,
      armor: 0.05,
      leak: 3,
      reward: 58,
      sprite: "tdTank",
      color: "#c6b28b",
    },
    husk: {
      name: "Husk",
      hp: 2.2,
      speed: 0.85,
      armor: 0.22,
      leak: 3,
      reward: 64,
      sprite: "tdSplitter",
      color: "#b9b6a2",
    },
    afterburner: {
      name: "Afterburner",
      hp: 1.7,
      speed: 1.15,
      armor: 0.08,
      leak: 3,
      reward: 62,
      sprite: "tdPlane",
      color: "#d3b087",
      air: true,
    },
    nullifier: {
      name: "Nullifier",
      hp: 2.8,
      speed: 0.72,
      armor: 0.08,
      leak: 4,
      reward: 76,
      sprite: "tdArmor",
      color: "#a9b8cc",
    },
    scavenger: {
      name: "Scavenger",
      hp: 3.1,
      speed: 0.72,
      armor: 0.12,
      leak: 4,
      reward: 72,
      sprite: "tdArmor",
      color: "#b5a58a",
    },
  };
  const info = {
    bulldozer: [
      12,
      "Heavy / Accelerates",
      "Gains momentum slowly while moving. Slows break its charge.",
      "Use slowing support before its armor reaches the exit.",
    ],
    wardweaver: [
      16,
      "Ground / Shield support",
      "Periodically grants a small shield to nearby allies.",
      "Focus the support walker or use area damage.",
    ],
    skimmer: [
      20,
      "Flying / Evasive",
      "A fast winged glider with a visible banking animation.",
      "Use fast-firing towers with air detection.",
    ],
    cinderling: [
      10,
      "Rush / Heat",
      "An agile furnace runner. Below half health its final sprint accelerates.",
      "Fast attacks stop its final dash.",
    ],
    wisp: [
      26,
      "Hidden / Phases",
      "Alternates between a visible form and a hidden shroud.",
      "Hidden detection keeps firing through its hidden phase.",
    ],
    crawler: [
      1,
      "Ground",
      "Light patrol unit.",
      "A Scout can cover early groups.",
    ],
    runner: [
      2,
      "Fast",
      "Trades protection for speed.",
      "Cover the exit and add slowing support.",
    ],
    armored: [
      3,
      "Armored",
      "Heavy plating reduces ordinary damage.",
      "Piercing shots and upgraded heavy hitters work well.",
    ],
    shield: [
      4,
      "Shielded",
      "A shield absorbs damage before health.",
      "Sustained fire strips its shield.",
    ],
    stalker: [
      5,
      "Hidden",
      "Cannot be targeted without detection.",
      "Use towers with hidden detection unlocked.",
    ],
    air: [
      6,
      "Flying",
      "Ignores towers that cannot target aircraft.",
      "Check the AIR stat on your placed towers.",
    ],
    healer: [
      7,
      "Support",
      "Restores nearby enemy health in pulses.",
      "Focus the Medic before the surrounding group.",
    ],
    splitter: [
      8,
      "Splits",
      "Breaks into small fast Shards when destroyed.",
      "Leave splash damage or a second defense near the exit.",
    ],
    shard: [
      8,
      "Fast / Spawned",
      "A fragile fragment released by another enemy.",
      "Fast fire and splash damage clear groups.",
    ],
    sapper: [
      9,
      "Disruption",
      "Warns before briefly disabling a nearby tower.",
      "Spread your damage between several towers.",
    ],
    sprinter: [
      10,
      "Very fast",
      "A lightly protected rushing unit.",
      "Slows and fast-target priority help catch it.",
    ],
    brood: [
      11,
      "Carrier",
      "Releases three Runners when destroyed.",
      "Keep a reserve behind the main damage area.",
    ],
    bulwark: [
      12,
      "Miniboss / Armored",
      "Heavy armor and high durability.",
      "Use piercing damage and focused fire.",
    ],
    bomber: [
      13,
      "Flying / Disruption",
      "A heavier aircraft that disrupts towers.",
      "Upgrade air coverage and avoid relying on one tower.",
    ],
    specter: [
      14,
      "Flying / Hidden",
      "Requires both air coverage and hidden detection.",
      "The same attacking tower needs both capabilities.",
    ],
    bastion: [
      16,
      "Shield / Recovery",
      "Regenerates its shield if left unharmed.",
      "Keep consistent pressure on it.",
    ],
    burrower: [
      19,
      "Burrowing",
      "Briefly tunnels out of targeting range.",
      "Build another damage area after it resurfaces.",
    ],
    courier: [
      22,
      "Fast when isolated",
      "Accelerates when no enemies are close.",
      "Exit coverage catches isolated units.",
    ],
    aegis: [
      25,
      "Flying / Support",
      "Reduces damage taken by nearby enemies.",
      "Prioritize the drone with air-capable towers.",
    ],
    boss: [
      5,
      "Boss",
      "Unique attacks and a second phase at half health.",
      "Save powerful abilities and cover the final stretch.",
    ],
    bracer: [
      7,
      "Adaptive armor",
      "Its plating hardens under sustained ordinary hits, then relaxes after a pause.",
      "Use piercing attacks or a heavy burst.",
    ],
    rally: [
      11,
      "Rally support",
      "A visible signal briefly speeds nearby ordinary enemies by 20%.",
      "Focus the Bugler; bosses cannot receive its rally.",
    ],
    husk: [
      15,
      "Two-stage shell",
      "Its first ordinary defeat breaks the shell and reveals a weaker core.",
      "Finish the exposed core. Execution attacks bypass reforming.",
    ],
    afterburner: [
      18,
      "Flying / Enrages",
      "At half health it sheds armor and accelerates by 45%.",
      "Burst it down or use fast-target priority and slows.",
    ],
    nullifier: [
      21,
      "Cleansing support",
      "Charges a pulse that clears burn and poison from nearby allies.",
      "Focus it before the pulse. Direct damage still works.",
    ],
    scavenger: [
      24,
      "Scrap collector",
      "Nearby rewarded defeats add armor and increase its cash bounty, up to four stacks.",
      "Take it down early, or collect its larger bounty after the fight.",
    ],
  };
  function waveMix(units, wave, random) {
    const choices = Object.keys(definitions).filter((k) => info[k][0] <= wave);
    if (!choices.length) return units;
    const intro = choices.find((k) => info[k][0] === wave);
    if (intro && units.length > 1) units[units.length - 2] = intro;
    const n = Math.min(5, 1 + Math.floor((wave - 7) / 6));
    for (let i = 0; i < n; i++) {
      const at = Math.floor(random() * Math.max(1, units.length - 2));
      units[at] = choices[Math.floor(random() * choices.length)];
    }
    return units;
  }
  function install(Game, api) {
    const { CELL: C, dist } = api;
    Object.assign(Game.prototype, {
      updateEnemyTraits(e, dt) {
        if (e.kind === "bulldozer") {
          const target = e.slowUntil > this.time ? 0 : 1;
          e.momentum = Math.max(
            0,
            Math.min(1, (e.momentum || 0) + (target ? dt * 0.08 : -dt * 0.6)),
          );
          e.speedBase ??= e.speed;
          e.speed = e.speedBase * (1 + e.momentum * 0.5);
        }
        if (e.kind === "cinderling" && e.hp < e.maxHp * 0.5 && !e.heatRush) {
          e.heatRush = true;
          e.speed *= 1.3;
        }
        if (e.kind === "wisp")
          e.hidden = (this.time + (e.look?.variant || 0)) % 8 > 3;
        if (e.kind === "wardweaver" && !(e.silencedUntil > this.time)) {
          e.wardAt ??= this.time + 3;
          if (e.wardAt <= this.time) {
            e.wardAt = this.time + 7;
            e.wardPulseAt = this.time;
            for (const v of this.enemies)
              if (!v.dead && v !== e && dist(v, e) < C * 2.1) {
                v.shield = Math.max(v.shield, v.maxHp * 0.09);
                v.maxShield = Math.max(v.maxShield || 0, v.shield);
              }
          }
        }

        if (e.kind === "bracer" && this.time - e.hitAt > 1.8)
          e.armor = Math.max(0.12, e.armor - dt * 0.18);
        if (
          e.kind === "afterburner" &&
          !e.afterburned &&
          e.hp < e.maxHp * 0.5
        ) {
          e.afterburned = true;
          e.speed *= 1.45;
          e.armor = 0;
          e.afterburnAt = this.time;
        }
        if (
          (e.kind === "rally" || e.kind === "nullifier") &&
          !(e.silencedUntil > this.time)
        ) {
          e.traitAt ??= this.time + 2;
          if (!e.traitWarnUntil && this.time >= e.traitAt) {
            e.traitWarnUntil = this.time + 0.9;
            e.traitAt = this.time + (e.kind === "rally" ? 7 : 8);
          }
          if (e.traitWarnUntil && this.time >= e.traitWarnUntil) {
            e.traitWarnUntil = 0;
            e.traitPulseAt = this.time;
            for (const q of this.enemies)
              if (!q.dead && dist(e, q) < C * 2.3) {
                if (e.kind === "rally" && q.kind !== "boss" && !q.miniboss)
                  q.rallyUntil = this.time + 2.2;
                else if (e.kind === "nullifier") {
                  q.burnUntil = Math.min(q.burnUntil || 0, this.time);
                  q.poisonUntil = Math.min(q.poisonUntil || 0, this.time);
                }
              }
          }
        }
      },
      reinforceScavengers(dead) {
        if (!(dead.reward > 0)) return;
        for (const e of this.enemies)
          if (
            e !== dead &&
            !e.dead &&
            e.kind === "scavenger" &&
            (e.scrapStacks || 0) < 4 &&
            dist(e, dead) < C * 2.4
          ) {
            e.scrapStacks = (e.scrapStacks || 0) + 1;
            e.armor = 0.12 + e.scrapStacks * 0.055;
            e.reward += 15 * api.CASH_MULTIPLIER;
            e.scrapAt = this.time;
          }
      },
    });
  }
  const api = {
    definitions,
    info,
    waveMix,
    install,
    ids: Object.keys(definitions),
  };
  root.GridEnemyRoster = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
