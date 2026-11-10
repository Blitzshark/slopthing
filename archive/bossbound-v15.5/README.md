# Bossbound

A 2D online cooperative boss game with player-created rooms, three starting classes and eight earned movesets. Defeat each boss by solving its encounter mechanic, breaking its shield, and surviving its attack phases. Parties support 1–6 players with optional companion bots.

## Run and deploy

Use Node 22.13+. Run `npm ci`, then `npm start`, and open http://localhost:3000. `PORT` overrides the default. Railway launches `node server.js` directly and checks `/health`. `SIGTERM` is a graceful shutdown with exit code 0. No frontend build or external asset download is required.

Mount a persistent Railway volume and set `DATA_DIR` to its path (for example `/data`) to retain unlocked movesets across deployments. `RAILWAY_VOLUME_MOUNT_PATH` is also recognized. Party runs are in memory. An HttpOnly same-site anonymous profile cookie identifies saved unlocks; no account is required.

## Boss roster

All bosses have 25% less base health than version 15.2. Each boss has three or four health stages; a different shield mechanic appears at each new stage. Objectives are hidden for the first ten seconds of active combat in each stage; the boss is initially vulnerable, then raises its shield as the marked objectives appear. Opening damage cannot skip a health stage before its objective appears. Health scales with party size and ascension. Shields block boss damage until the objective is complete. The first stage of each boss has its own objective type: valve work, ordered memory locks, a relay circuit, dimension expeditions, burning-seed delivery, charge baiting, tidal drainage or revealing the true seal.

| Boss            | Shield-breaking mechanic                                                                      | Base HP | Stages |
| --------------- | --------------------------------------------------------------------------------------------- | ------: | -----: |
| Fire Knight     | Open furnace valves to cool the armor.                                                        |  12,150 |      3 |
| Ice Guardian    | Break the crystal locks in their glowing order.                                               |  17,550 |      3 |
| Storm Golem     | Stand on the active relay pads to complete the circuit.                                       |  24,300 |      3 |
| Rift Guardian   | Enter two dimensions, collect two or three crystals in each, and return them through portals. |  32,400 |      4 |
| Thorn Matriarch | Carry burning seeds to the root hearts; carrying a seed deals damage.                         |  34,500 |      3 |
| Iron Behemoth   | Bait directed charges into the anchor pylons.                                                 |  36,750 |      3 |
| Tide Leviathan  | Hold interact at drains during low tide; avoid the marked flood channels.                     |  39,000 |      3 |
| Sand Wraith     | Identify and shoot the real seal during its short reveal window.                              |  41,250 |      4 |

Every later stage changes the task rules, with 18 new tasks rather than repeating the first-stage mechanic:

| Boss            | Stage 2                                                    | Stage 3                                          | Stage 4                         |
| --------------- | ---------------------------------------------------------- | ------------------------------------------------ | ------------------------------- |
| Fire Knight     | Carry coolant to furnaces.                                 | Shoot bellows while shutters are open.           | —                               |
| Ice Guardian    | Work braziers to thaw memories.                            | Catch drifting memories.                         | —                               |
| Storm Golem     | Flip the lit switches in order.                            | Escort a live core through grounding stations.   | —                               |
| Rift Guardian   | Defeat wardens in both dimensions and return their sigils. | Follow and stabilize moving anchors.             | Seal the last rune sequence.    |
| Thorn Matriarch | Destroy brood pods that release sporelings.                | Cleanse root beds; abandoned beds lose progress. | —                               |
| Iron Behemoth   | Carry batteries to overload armor feeds.                   | Turn pressure cranks in sequence.                | —                               |
| Tide Leviathan  | Escort the diving bell through its moorings.               | Shoot parasites attached to the moving boss.     | —                               |
| Sand Wraith     | Restore the rune sequence.                                 | Work hourglasses only during their gold window.  | Catch drifting clock fragments. |

The HUD changes its title and instructions for each task. Later-stage props, carrier markers and offscreen goals follow the current mechanic. Companion bots can complete all 18 tasks; dropped warden sigils remain recoverable on death or disconnect.

The rift dimensions have separate visible worlds, obstacles, crystals, hounds, and attack warnings. Players in different realms cannot hit or revive each other. Returned crystals count toward the shared objective. Carried crystals drop on death or disconnect so the encounter remains completable. Companion bots can navigate and complete all eight objectives. A compact objective card shows a clear action title, progress segments, and one instruction. World targets have numbered labels, active highlights, nearby interaction hints, and offscreen direction markers.

Each stage rolls a Standard, Hard, or Extreme objective variant independently of room combat difficulty. Target locations and counts vary; harder variants increase work time or lock health, can require more crystals or real-seal breaks, shorten seal reveal windows, and can add sentinel guards. Carried seeds and crystals visibly mark the carrier overhead and in the party list. Pickup and individual-target completion do not pause combat. Companion navigation routes around dimension obstacles.

Every boss owns eight separate attack layouts rather than sharing a fan/ring/cross pattern. Examples include the knight’s chained sword faults, the crown’s pincer shards, the engine’s scanning lanes, portal-origin ambushes, growing root prisons, rail-cannon shots, rolling breakers and false executions. Damaging patterns leave room to escape; there are no arena-wide safe-circle damage checks. High tide only hurts inside the two visibly marked channels.

Boss attack choices are randomized, excluding their two most recent choices; attack order is not a repeating eight-move loop. Iron’s first-stage anchor mechanic forces directed charges; later tasks restore its full attack selection. Bosses focus one player for about 12 seconds, with shared targeting for pursuit and directed attacks. Human targets are preferred over bots. Taunts override focus; fallen, departed, or dimension-traveling targets are replaced. Occasional arena-wide mechanics involve the team. Major warnings resolve before another attack starts, followed by a recovery gap of roughly 1.1 seconds (scaled by difficulty). Boss attack cooldowns are also longer, and close-range strikes respect recovery. Projectile density and lifetime, summon count, effect count, and persistent scars are capped.

## Rooms, progression and loadouts

Find a Room joins a public waiting lobby. Create public/private rooms, configure 1–6 slots and bot fill, browse rooms, or share an invite code. Choose a single boss by clicking its portrait, use + to build a lineup, and reorder or shuffle it before starting. The host controls boss selection and difficulty; guests see the shared lineup. Public lobbies start with shuffled boss lists. Bosses follow the host’s selected lineup rather than a fixed campaign. After a run, the host can return everyone to the same room lobby. Host authority migrates after departure and bots can replace empty seats.

The bag (**B**) lists every moveset and its unlock requirement. **Swapping is blocked on the server throughout a boss fight**, including shield-breaking objectives and phase changes. Equip at the menu, lobby, camp, or results screen. Defeating a boss grants its moveset to all participants, including downed teammates. Saved unlocks survive wipes. The final victory offers ascension with stronger enemies.

## Difficulty and upgrades

Rooms offer Easy, Normal, and Hard. Easy reduces boss health/damage and gives longer warnings; Hard raises health/damage and shortens recovery/warnings. Normal now applies 85% of the previous damage and has slightly longer recovery and warnings. Boss victories award 80 / 100 / 130 coins respectively, including repeat victories.

The Upgrades & Moves panel is available in the menu, room lobby, and camp. New profiles start with 150 coins. Each moveset has three straightforward stats, each capped at level 3: Damage +8%, Health +12%, and Speed +4% per level. Levels cost 75, 150, and 225 coins. Each of the eleven movesets now has four alternate abilities (44 total) costing 100 coins each. Unlock a move, then equip it in one of the three ability slots. Duplicate alternate moves are rejected. Original abilities remain available for free.

Purchases, ownership, balances, and loadouts are validated by the server and saved with the anonymous profile. Old unlock-array saves migrate without losing earned movesets. Usernames are reserved to saved profiles, compared without case/spacing differences, and active duplicate names are rejected across rooms. Default guest names and bot names are made distinct. Bryan’s reserved saved profile has an unlimited-spending flag: purchases do not deduct coins, and the workshop displays ∞ rather than a large finite balance. Upgrade/loadout changes are blocked during fights and apply to the next spawn. Currency rewards, upgrades, and equipped moves persist across deployments when a volume is mounted.

## Cinematics and presentation

Only phase changes and transformations get shared cutscenes; automatic phase reveals last one second. The simulation pauses for everyone during those scenes; boss introductions, objective pickups/completion, shield breaks, ultimates, victories and defeats do not interrupt play. Boss ultimates have no name banner. Every boss has an authored history in the optional Encounter journal in the room builder, with short lore captions at phase changes and a separate transformation effect.

The first imminent circle attack a human player stands in triggers a bounded slow-motion dodge lesson. It waits until a tracking attack has locked, slows only that circle’s remaining impact timer to 6%, and shows the player's actual dodge keybinds. A successful dodge or timeout ends the lesson; completion saves with the anonymous profile so it does not repeat after reconnecting. Movement, other combat, networking and the server clock keep running at normal speed. It is not a cinematic and does not lock controls.

Fallen allies retain articulated bodies, class armor, faces, boots, and dropped weapons. Their fall settles into a breathing downed pose; fully lost allies become still. Revival prompts remain visible. Arena lighting is baked into cached floors, and a cached vignette adds depth without per-frame blur.

## Movesets

Starting classes are Swordsman, Magician, and Defender. Earned movesets retain the player's adventurer body rather than turning the player into a small boss.

- Fire: Flame Rend, Heat Wave, Scorching Combo and Incineration (details below).
- Ice: chilled-target bonuses, a projectile-blocking wall, shatter, and an area freeze.
- Storm: cursor-targeted chain lightning, haste blink, and a placed lightning sentry.
- Rift: a portal-origin spear, damaging vortex that pulls minions, and temporary phasing.
- Thorn: proximity snares, aimed lifesteal, and a defensive wall.
- Iron: ram, timed damage counter, sequential ground strikes, and a temporary hammer-damage stance.
- Tide: a returning wave that can hit twice, an aimed minion pull, and a dash leaving a healing pool.
- Sand: attacking afterimages, proximity mines, and a piercing glass lance.

### Fire Knight defaults

| Control | Move            | Behavior                                                                                                                                                                                                                                                                                               |
| ------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1       | Flame Rend      | A smooth 340-unit dash ends in a 170-damage forward slash. Its cone burns for three seconds, ticking every half-second. Seven-second cooldown.                                                                                                                                                         |
| 2       | Heat Wave       | Ignite an aimed 315-radius area with a small initial hit and low fire ticks over eight seconds. Twelve-second cooldown.                                                                                                                                                                                |
| 3       | Scorching Combo | Randomize two dashes, two slashes and two fire blades across a four-second sequence. One or two shrinking-circle prompts choose J, K, L or U; press the shown key when the rings meet. Each successful prompt strengthens remaining attacks by 35% and adds visual intensity. Sixteen-second cooldown. |
| G       | Incineration    | Commit position and aim during a 1.8-second windup, fire an 820-unit forward beam for 1,200 damage, then leave five seconds of burning ground. The full commitment lasts 2.55 seconds and increases incoming damage by 50%.                                                                            |

These are the default ability slots; purchased alternate moves can still replace them. Existing custom ability/ultimate bindings are respected. Combo prompts use a small dedicated key pool that avoids the default movement, dodge and ability keys. The server chooses the sequence and keys, checks the timing window, and rejects forged/stale/duplicate answers. Missed prompts leave the base combo intact. Successful dodges can cancel a combo; Incineration prevents movement, dodging, guarding, interactions and other casts. The caster remains hittable, dying before release cancels the blast, and the ultimate's own damage does not recharge its energy. Charge, dash, fire area and timing state retain their dimension.

Basic attacks fire automatically toward the mouse by default, without enemy lock-on. Disable automatic basic attacks in Settings for manual-only play. Guarding, reviving/interacting, menus, and hidden tabs suppress automatic fire. Abilities and ultimates require their assigned controls. Offensive abilities use mouse position/direction; party protection retains its support behavior. Basic attacks and aimed abilities continue to follow the mouse.

Bosses resist all player pulls, pushes and position swaps. Exchange swaps with minions or blinks beside a boss. Offensive damage and projectile travel are bounded to 900 world units; aimed placement remains capped at 720. Party-wide shield/heal/haste effects are limited to nearby allies within 600 units in the same dimension.

Enemy shots, warned melee strikes, terrain, and dimension hazards damage players. Shields decay at seven points per second and absorb at most 80% of a hit, so repeated companion protection cannot indefinitely hide incoming health damage. Q/E perform left/right dodges, each spending 40 stamina with a shared 0.65-second cooldown, 0.28 seconds of invulnerability, and a 0.7-second delay before stamina recovery. Space retains a movement-directed dodge. Red heavy attacks track their target briefly, lock before impact, and bypass guard and shields; dodge near impact. Enemy volleys and minion shots show their firing lanes for 0.6 seconds before launch. Boss attack cadence is faster, with 25% stronger boss-zone damage and 30% stronger boss projectiles. Teammates in the same dimension can revive downed players in 1.25 seconds. Recovery restores 65% health with four seconds of protection.

## Recovery chances

Bleed-out lasts 60 seconds. Each player also has one personal recovery per boss: hold the interact key (F by default) for three seconds while downed. Nearby teammate revives do not spend that charge, and companion bots prioritize rescues before objectives.

Each boss fight starts with two party rallies. If everyone is incapacitated, a visible five-second recovery countdown starts. A rally restores the party, clears incoming shots/warnings, gives five seconds of protection and preserves boss health and objective progress. A personal recovery can cancel the countdown without spending a rally. Once rallies are exhausted, available personal recoveries still work; defeat follows when nobody can recover. Charges replenish for the next boss.

## Controls

| Action                    | Default            |
| ------------------------- | ------------------ |
| Move                      | WASD / arrows      |
| Aim / manual basic attack | Mouse / left click |
| Guard                     | Right click        |
| Abilities                 | 1 / 2 / 3          |
| Ultimate                  | G                  |
| Dodge left / right        | Q / E              |
| Movement dodge            | Space              |
| Interact / hold to revive | F                  |
| Moveset bag               | B                  |
| Settings                  | Escape             |

Old default ability bindings migrate to 1/2/3, while custom bindings are retained and new-action conflicts get unused fallbacks. Short key presses are latched across input updates so quick dodge taps are not missed.

Bindings, class preference, coat color, audio, automatic attacks, and effects quality save locally. The dedicated mobile/touch control panel has been removed. Changing tabs clears held input without a resume popup.

## Rendering and networking

The 3400 × 2400 arena uses a player-following camera. Boss and minion presentation uses darker material panels, narrow recessed visors, articulated armor, segmented jaws, scarred root shells and a broken rift threshold. The eight separate boss constructions have different proportions and animation: a sword-carrying duelist, hollow levitating crown, rotating headless turbine, living portal with detached hands, grounded carnivorous root spider, wide tracked siege engine, swimming sea serpent and drifting hourglass. Phase changes alter their details. Minions include ash guards, crystal sentinels, orbiting coil motes, pursuing hounds, spore casters, ranged drones, reef guards and floating shades, with different movement and attack behavior. Boss-themed floors use a three-entry canvas cache, retaining the main arena and both dimensions across portal trips. Dimension floors warm during idle time. Bot navigation builds and reuses a graph per dimension, with grid-neighbor lookup instead of pairwise searches. Offscreen objectives, minions, warnings and effects are culled; unchanged objective and phase HUD elements are retained, particles/pixel density are capped, HUD updates are throttled, and enhanced effects are opt-in. Expiring effects clamp their drawing progress to prevent invalid Canvas radii from stopping rendering. The camera does not shake while walking.

The server simulates at 60 Hz and sends snapshots at 20 Hz. Catch-up is capped at five simulation steps per callback; only the latest snapshot is broadcast after catch-up, and congested sockets do not accumulate stale snapshots. Room snapshots are serialized once, with only fresh events broadcast. Inputs are sanitized and stale input is cleared. Gameplay, the circle tutorial, objectives, realm transitions, loadouts, and unlocks are server-authoritative. Weapon/support effect events and impact scars carry their dimension; transient effects clear on portal crossings. No test teleport, stage-selection, damage, or unlock endpoints are exposed. Network latency depends on hosting region and player connection.

## Verification and credits

`npm test` covers the fire moveset, burn duration, combo order/timing/bonuses, ultimate rooting and vulnerability, interruption, dimension isolation, balanced fire-effect drawing state, all later-stage task rules and bot completion, sigil recovery, party rallies, personal recovery, longer bleed-out, bot rescue priority, cache reuse, later-stage prop drawing, separate boss patterns, the phase-only cinematic policy, finite attack/support ranges, boss displacement resistance, dodge tutorial timing/persistence, localized flood damage, dimension effects/scars, seeded objective variants, pickup without simulation pauses, carrier state, randomized dimension navigation, delayed objective spawning, stage boundaries, recovery windows, faster revives, all alternate moves, username uniqueness, Bryan’s unlimited spending, randomized attacks, selected room lineups, host permissions, difficulties, cinematic simulation pauses, persistent purchases/loadouts, mastery scaling, all kits and boss attacks, objective completion, shield enforcement and rearming, dimension isolation and crystal recovery, damage and shield decay, bot objective navigation, combat loadout locks, progression/persistence, two-client WebSocket parties, aimed attacks, revives, and rendering-expiry/model regressions. Network tests bind to localhost.

Browser checks exercise fire input and real keyboard timing responses, charge/blast rooting, dimension fire effects, refined creature art, six simultaneous fire casters, all 18 later-stage task presentations, personal and party recoveries, normal movement during the circle lesson, repeated portal trips, combat frame pacing, all eight updated boss models, no entry/ultimate cutscenes, the interactive dodge lesson, world/party carrier markers, uninterrupted crystal pickups, hidden opening objectives and their activation, fast revives, duplicate-name rejection, unlimited spending/reload persistence, the room lineup builder, difficulty selection, stat purchases, alternate-move unlocking/equipping, fallen allies, shared phase scenes, all eight arenas, two-player dimension travel and crystal return, combat/camp loadout restrictions, and script-error monitoring. Test fixtures and screenshots are local development tools, not production routes.

Current art and effects use authored procedural Canvas geometry. Fire uses layered slash ribbons, wind streaks, ember particles, persistent terrain flames and a charged blast; the other elements get distinct impact accents and projectiles have finite directional trails. Fire fields are capped at 16 per owner and transient fire events at 24 per client, with no per-frame blur. No new online assets were imported. Archived Three.js example textures retain their MIT license under `public/assets/bossfx` but are not loaded by the current renderer. Older assets remain archived and are not served by the game.
