# Grid Defense — offline tower defense

Build a defense alone or together on one keyboard. Adapt to five randomly drafted towers from a pool of 39, then defend a freshly generated battlefield. No Railway, account, internet connection or software installation is needed to play.

## Play from a website with automatic updates

The GitHub Pages workflow publishes `public/` whenever `main` changes. This gives you one game link to open and refresh, without downloading updates or installing GitHub Desktop.

One-time setup:

1. Open [repository Settings → Pages](https://github.com/Blitzshark/slopthing/settings/pages).
2. Under **Build and deployment → Source**, choose **GitHub Actions**.
3. Open **Actions → Publish game to GitHub Pages → Run workflow** and run it on `main`.
4. When deployment succeeds, open the URL shown in **Settings → Pages** or the workflow's `github-pages` environment. The expected address is `https://blitzshark.github.io/slopthing/`.

Free Pages requires a **public** repository; a private repository needs an eligible GitHub plan. Making the repository public exposes its source and history. The workflow never changes repository visibility. Until Pages is enabled with GitHub Actions as its source, publishing safely skips and the workflow summary shows these setup steps.

Subsequent updates to `main` publish automatically. Reload the game after deployment finishes to play the new version. Saves and unlocks remain in the browser for that website; local-file saves belong to a different browser origin.

## Play offline

1. Download this repository as a ZIP from GitHub (**Code → Download ZIP**).
2. Extract the ZIP.
3. Double-click **PLAY.html** and start a defense. A random battlefield is assigned when you deploy.

`PLAY.html` contains the complete game, including sprites, sounds and interface. You can copy that single file to another computer. Use the same browser and file location to keep your local saves and unlocks.

## Controls

| Action                     | Player 1 | Player 2                |
| -------------------------- | -------- | ----------------------- |
| Move builder on grid       | WASD     | Arrow keys              |
| Select tower slot          | 1–5      | 6–0 or Numpad 1–5       |
| Place tower                | E        | Enter                   |
| Upgrade selected tower     | R        | Right Shift             |
| Use a ready remote ability | F        | /                       |
| Cycle targeting priority   | T        | Period / Numpad Decimal |
| Sell selected tower        | Hold X   | Hold Backspace          |
| Base upgrades              | B        | N                       |

**Space** starts the next wave. **O** toggles automatic waves, with a matching HUD button and saved setting. Hold **Tab** to see the whole map, scroll to zoom, and use **Escape** to pause. Click a grid cell to move the active builder there; double-click empty land to build. Each co-op player has a separate compact inspector on their side of the screen, including independent build, upgrade, targeting, selling and selected-tower ability controls. Clicking a player's hotbar selects that player for mouse placement.

**Game speed:** scroll over the speed controls, drag the speed slider, or press **[ / ]** to select any whole-number speed from **1× to 20×**. Preset buttons select 1×, 5× or 20×. Scrolling over the battlefield still zooms the camera. Combat, enemy movement, waves, income timing and cooldowns accelerate together through the same fixed simulation steps. Builder movement, camera smoothing and sell-hold timing stay on real time. Pausing or changing tabs suspends the simulation at every speed. The selected speed is saved with the defense and remembered for new games.

**Random drafts:** each new game deals five different base towers to each player. This hand stays fixed for the entire game. Press **C (P1)** or **Right Ctrl (P2)** for one free redraw during the initial preparation, before wave one starts. Redraws never return between waves. Every hand includes an affordable attacker and anti-air option. All 39 towers can appear from the start; permanent unlocks are not required.

Both builders move independently. Shared view follows both players. Enable **Split Screen** in the lobby or Settings, or press **V**, for two side-by-side cameras. Each camera follows its own builder at a steady zoom, with that player's loadout, upgrades and abilities on their side. The simulation, base and waves remain shared. **Tab** shows a full-map overview in each pane; releasing it returns to the player. The split-screen preference is remembered, and solo always uses one camera. Leaving the window pauses the game; returning resumes without a popup.

## New towers

**Vacuum Works** fires compressed air slugs. Its intake catches a nearby boss projectile every few seconds, storing up to three charges for a stronger shot. It cannot catch ground hazards. Upgrades improve capture speed and damage. Hidden detection starts at level 3; it can target aircraft from the start.

**Jack-in-the-Box** winds a spring, then pops up to hit a small area. From level 4 every third pop has a larger impact and deals 50% extra damage. Maximum level adds a second pop at half damage. Ordinary enemies can be nudged back a quarter tile, with a two-second immunity; bosses and minibosses are not pushed. Hidden detection starts at level 2. It targets ground enemies only. Both new towers use automatic passives and require low ground.

## Field guide and checkpoints

Boss Siege bosses have 10% less health and move 12% faster. Other enemies and modes retain their balance. Models have connected chassis, weapon mounts and distinct boss silhouettes, with subtle tread, leg, engine, recoil and pressure-gauge animation.

Press **H** for the field guide with all 26 enemy roles and their counters. New enemies include Bracer (reactive armor), Signal Bugler (movement buffs), Husk (a second form), Afterburner (accelerates at half health), Nullifier (cleanses damage-over-time) and Scavenger (collects nearby scrap). Each role enters gradually. Bosses are drawn from shuffled bags of eight, including Boss Siege.

The game saves every 15 seconds, on pause and when leaving the page. Press **K** to save manually. The previous valid checkpoint is kept as a recovery copy if the main save becomes unreadable. Settings include reduced effects and an impact-flash toggle. Saves preserve drafts, redraws, base offers and active attacks.

## Towers, money and drafts

Each player receives **five random base tower types** once at the start of the game. Combat towers start at **level 1**; upgraded tiers cannot be equipped as starting towers. After a Mirror cannon reaches stage 3, further Mirror placements become relay panels. The Scout costs **$155** to deploy. You can place multiple copies: up to 18 towers per player, including at most three Farms. Ground towers require low ground. Sniper, Mortar and Ranger require raised shelves. Mimic must match the terrain requirement of the tower it copies. Towers must be built on unoccupied land, off the enemy road and water.

Choose **shared cash** for one team wallet with a 10% co-op income bonus, or separate cash for personal wallets. After the 1.5× cash increase, crawlers pay $30, armored enemies $60 and bosses $540; shared co-op pays $33, $66 and $594. Summoned enemies grant no farming cash. Rewards split evenly in separate mode. Farms pay their owner. Either player can pay to upgrade a teammate's tower in either wallet mode. Shared cash also permits teammate ability activation; selling remains owner-only.

The almanac remains available from the lobby with **B / N**, or **I** during a defense. It pauses active combat. Browse with **WASD / arrows**, press **E / Enter** to open a tower in the test range, **Z / X** to change its test level, **F** to test an ability without cooldown, and **Escape** to return. Search and rarity / role filters remain available. All towers can be inspected; the almanac does not change your random draft.

The game is fully 2D. Gatling, Firework Stand and Flare Lantern have been removed along with the optional 3D view. Previously placed copies are removed with a one-time refund of recorded spending; their draft slots migrate to surviving base towers. Random tower drafts, base offers, enemy formations, boss bags and maps remain.

The armory also serves as the **almanac**. Select a card with the mouse or browse with WASD / arrows to watch that tower fight 500-HP training targets and 2,500-HP training bosses in a live test range. Press **X** to upgrade the preview, **Z** to downgrade and **P** to pause or resume it. Tier changes preserve the running fight, enemies, damage totals and projectiles in flight. **F** uses the selected tower's active ability once its real level requirement is met (Sniper has an automatic passive instead); there is no preview cooldown for active abilities. Thrown hats and guided missiles must finish before another is launched. Live defenses retain their normal cooldowns. Training bosses rotate onto the track and retain armor, phases and control resistance, with attacks against towers disabled so demonstrations stay uninterrupted. Restart explicitly resets the test. Buttons provide the same controls, plus Restart. The panel shows the current stage, damage, firing interval (or continuous DPS), range and damage dealt. It uses the real tower stats, projectile travel, splash, status effects, devices and enemy health. Income towers demonstrate a wave payout every six seconds; passive support towers appear beside a Scout. Previewing locked towers and testing every available level is free and never spends coins, changes a real defense or equips an upgraded starting tower.

**Flamethrower** holds a continuous flame stream while a target remains in range. Its cone deals damage every simulation step, without bullet packets or gaps between bursts. It stops when targets leave or the tower is disrupted. Residual burns linger briefly. The preview and inspector display continuous DPS instead of a firing interval.

**Drone Bay** has independently controlled aircraft: one at base, two from level 3 and three at mastery. **Deploy Squadron** unlocks at level 5 / wave 8. Select individual aircraft or groups of two or three; each mission can use a different grid. Deployed aircraft patrol for 14 seconds with a 50% damage bonus, return to the bay, then rearm for three seconds in live matches. Unassigned aircraft keep defending home. Press **F (P1) / Slash (P2)** to aim. **1/2/3 (P1) or 6/7/8 (P2)** chooses group size; **Q (P1) or Right Shift (P2)** cycles the first aircraft. **WASD / arrows** chooses the grid; **E / Enter** deploys; **Escape** cancels. In the almanac use 1/2/3, Q, either movement set and E / Enter. Arrow keys stay in the drone preview while aircraft are away. Almanac aircraft still return before redeployment but skip the rearm delay.

**Ranger** fires a slow, high-damage crossbow bolt with a visible arrowhead, shaft and fletching. Level 2 unlocks hidden detection. It uses camouflage to stay hidden from attacking enemies and boss disruptions. It places a large, pulsing red X on a target for five seconds; allied towers deal a randomly chosen **1.25–1.5×** damage to that target. Marks refresh after a random **5–10 seconds**, reduced to **2–5 seconds** at maximum level. Marks do not stack with the ordinary exposure bonus. Arrows fly quickly, with wind ribbons and sharper impact bursts. Its max-level **Bear Trap Volley** throws five traps ahead of enemies on the road. A surviving target is trapped; every instant kill has a **50% chance** to throw another trap. Traps ignore aircraft, expire after 30 seconds and have a bounded follow-up chain. The ability unlocks at level 6 / wave 12 with a 40-second cooldown. At maximum level it also cycles wolves, boars, bears, stags and foxes from the base, each with different speed, damage and durability. They run against enemy traffic, attack and block enemies. Their health is reduced to Wolf 2, Boar 3, Bear 5, Stag 3 and Fox 2 contacts. Existing saved Ranger animals are adjusted to these limits.

**Military Base** deploys armed troops and vehicles from the base. Its maximum-level **Guided Airstrike** unlocks at **level 6 / wave 12** with a **110-second cooldown**. The activating player pilots a missile using their own movement keys (P1 WASD, P2 arrows); **E / Enter** boosts descent and **F / Slash** commands impact early, otherwise it strikes automatically after nine seconds. A first-person nose camera descends toward the guided aim point while the builder stays put. Press E (P1) or Enter (P2) to boost; the other co-op player retains a normal map view. The blast damages ground, flying and hidden enemies in a 3.25-cell radius, with double damage at its center. Only one missile per player can be controlled at a time. Piloting, location and remaining flight time survive saves; held steering input clears on resume. The almanac uses WASD / arrows to steer and E / Enter to boost and F to strike.

**Magician** casts arcane orbs. At level 3, every fifth shot cycles fire, poison, lightning and frost, with status particles around the affected enemies. Every **15 seconds**, it also throws a complete **52-card deck**: thirteen hearts burn, thirteen clubs poison, thirteen diamonds chain lightning and thirteen spades chill. These are passive attacks. At **level 6 / wave 12**, **Rabbit Out of a Hat** throws a hat a short distance ahead of the enemy line. After it lands, a giant rabbit emerges and marches against enemy traffic. The troop-swarm outcome has been removed, including for older saved hat casts. Status particles, cards and reinforcements share bounded effect and entity pools.

**Reaper** sweeps a scythe through a short cone. Its mastery damage is **35% lower** than the earlier version, and its own max-level kills still restore one missing base HP. The new **Grave Rift** ultimate replaces the life-thread cut. A broad, layered scythe cut ruptures the road into an oozing black scar across five road cells. Reaper has a layered hood and robe, an inset skull with glowing eye sockets, bone shoulder armor and a hooked scythe. Its 1.15-second ritual windup draws wisps inward and charges the blade before a layered crescent strikes; cracks open after the impact, with rising fragments and grasping hands. For nine seconds, the chasm deals damage and animated undead hands grasp nearby ground enemies. Hands lift normal enemies above the road, hold them while they struggle, then pull them under; minibosses and bosses withstand the full pull and instead take reduced health damage. Each rift holds at most five enemies at once, with a short immunity preventing repeated grabs. Up to twelve rifts can exist. Reap windups, road scars and individual hand animations survive saved games.

**Mirror** costs **$40** to place and is limited to **5 per player**, counting cannons and relay panels together. It has three stages: **Light Cannon** fires small traveling pulses; **Long Exposure** ($60 upgrade) fires a sustained beam that slows enemies to 65% movement speed, with an animated ring above their head, and detects hidden enemies; **Reflect** ($140 upgrade) unlocks large relay-mirror placements. This is an automatic passive with no ability button. All stages can target aircraft. Bosses retain at least 75% speed.

New placements become relay panels while that player owns a stage-3 cannon. The cannon routes its light through nearby same-player panels, with a six-tile maximum between mirrors. After the first reflection, the beam turns red. Every relay adds **100% of the cannon's beam damage** and **0.34 seconds of warmup** before the first enemy hit. The end mirror must have an enemy within the cannon's firing range. Relays cannot fire on their own; unreachable, disabled or other-player mirrors do not add damage. Selling or disabling an active relay breaks the chain. Selling the last Reflect cannon allows normal cannon placement again. The almanac adds three demonstration relays at stage 3, preserves the existing fight when changing stages, and caps upgrades at stage 3.

**Driller** uses a rapid, short-range auger without bullets. From **level 3**, it burrows to another legal firing position every **sixteen seconds**, prioritizing ground threats with the shortest road distance to the base. A burrow takes 1.6 seconds, reserves its destination, and pauses attacking while underground. The origin and arrival tile become disturbed ground with visible recovery countdowns: **18 combat seconds** before another tower can be built there. Roads, water, occupied tiles and recovering ground cannot be relocation destinations. Multiple Drillers reserve separate tiles. It gains hidden detection at level 3 and armor penetration at level 4. Driller has no active ability. Burrow destinations must be on low ground. Hole recovery counts 18 active combat seconds and pauses during preparation. Burrows, recovery timers and life-thread casts all survive saved games, including older saves without terrain changes.

**Chrono** replaces Chronologist's haste aura with a distinct clock-based attack. It shoots clock bolts and briefly stops nearby enemies every five seconds. The dial makes a ten-second revolution; reaching twelve arms its next bolt to rewind its target five road cells on impact. Bosses take a shorter stop and only 12% of the rewind distance. A short enemy immunity prevents overlapping passive stop pulses from permanently locking a target. Its **Midnight** ability greys out nearby enemies and makes them move backward along their actual road for **five seconds**, or **2.5 seconds for bosses**, without attacking. Ordinary forward movement resumes afterward. Artillery predicts reverse motion correctly. Clock timing and armed-shot state are saved.

Tower hardware includes fuel cylinders, hoses and a pilot nozzle on Flamethrower; a wide marked landing deck and orbiting quadcopters on Drone Bay; camouflage and a steel crossbow on Ranger; and a garage with wheeled and tracked vehicles for Military Base. Mortar retains its open tube, bipod and base plate. Flamethrower jets use connected turbulent flame tongues, a pale hot core, a blue pilot, travelling fuel wisps, embers and soft smoke. They share rendering between previews and live combat; low-effects mode reduces particles. Vehicle poses, quadcopter frames and mostly static tower bodies are cached to reduce split-screen redraw work.

**Freezer** can encase its direct-hit target in a translucent ice cube from level 4: **15%** chance at level 4, **24%** at level 5 and **35%** at level 6. Cubes stop normal ground enemies for two seconds, minibosses for 1.1 seconds and bosses for 0.45 seconds. A four-second refreezing immunity follows each thaw, shared across Freezers. Splash chilling remains separate. Projectile rolls and active freeze timers survive saves, and cube fragments appear as enemies thaw.

**Sniper** fires once every **3.2 seconds** at base level, with its normal upgrade speed multipliers. It has **no active ability** and never appears in an ability rail. At **level 6**, its automatic **Execution** passive begins a target lock every ten seconds when an eligible enemy is in range. A rectangular optic reticle closes in and turns red over a **2.4-second charge** while normal shooting pauses. The shot kills normal enemies, removes **50% of maximum HP** from minibosses and **25%** from bosses, bypassing armor, shields and damage multipliers. Dead, burrowed, escaped or disrupted locks cancel safely. The shot has a heavy tracer, short view recoil, impact burst and a brief impact frame; the low-effects setting disables view shake and the screen flash. Locked targets and passive timers survive saves. The almanac demonstrates the same automatic cadence with no manual button.

The Mortar uses an open steel tube on a bipod and base plate, with reinforced later stages, firing recoil and smoke. Its finned shells follow a ballistic arc and deal splash damage on landing.

The original towers have **six levels** (Mirror has **three stages**), from Deployed to Mastery. Damage progresses from 1× to 1.65×, 3.2×, 5.2×, 9× and 16× base damage, with faster fire, longer range and larger upgrade costs. Specialist upgrades add mechanics such as a second firing lane, extra bounces, wider explosions, longer burns or additional drones. Each player's inspector previews the next upgrade's name and cost, current and next-stage models, separate damage / interval / range comparisons, and its mechanic before you pay. Scout, Sniper and the other original towers have named upgrade tracks; specialist disciplines have hardware-specific stages. Stronger tiers add reinforced chassis, extra barrels, armor panels and command modules. A brief assembly sweep marks an upgrade without moving the camera. Tower silhouettes retain the existing style, with added armor struts, tier details, vents, firing flashes and mastery accents.

**Scout, Farm, Flamethrower, Freezer, Prism and Boxer have no active abilities.** Their regular attacks, income and existing passives remain. Sniper retains its automatic Execution passive. Other ordinary abilities require **level 5 and wave 8**; mythic abilities, Reaper’s Grave Rift and Magician’s hat require **level 6 and wave 12**. Ability controls stay hidden until that tower meets both unlock requirements. Unlocked abilities automatically appear in their owner's side panel; the other player's panel stays hidden until they unlock their own. Click an ability there to activate a ready tower of that type without moving your builder. Multiple copies are grouped with a ready count and cooldown. With multiple unlocked ability types, **F** (P1) or **/** (P2) opens that player’s expanded ability list. Use **W/S** (P1) or **Up/Down** (P2) to choose, then press the same ability key again to use it. **Escape** cancels the list without pausing. A cooldown choice never casts a different ability. A single unlocked type remains a one-key action. The selecting builder stays put while their teammate can continue moving; both players can choose independently. Direct attacks retain their own range; Military Base’s guided missile can reach any position on the map. Cooldowns and disruption still apply. The five offered tower types stay fixed for the whole game, including all later preparations and endless waves.

## Maps and waves

There are **144 named route templates** across ten architectures and twelve regions. Each new defense randomly selects its biome, template and seed at deployment; dimensions, terrain, entrances and winding routes vary. Architectures include terraces, canal runs, ridgelines, stairways and river bends. The three biomes start at: **Pine Ridge** (40 × 28), **Split Quarry** (46 × 32) and **Frost Frontier** (52 × 36), with new variants extending up to 56 × 42. Each map has one entrance and one exit. The original 120 layouts keep their short roads; 24 new layouts add fungal detours and single-lap circuits through relay ruins. There is no map picker or reroll control. Forests feature clustered groves and camp outposts, quarries have mining equipment and pipe stacks, and frozen sites have ice formations and research huts. Terrain shading, road shoulders and tire marks, shoreline detail, fortified base gates, lamplights, windblown particles and water ripples add depth. Scenery is now concentrated in sparse, spaced clusters, leaving clear road shoulders and open building ground. Large props have almost two grid cells between their centers. Less terrain speckling and smoother quarry ground reduce visual noise. Scenic props stay off roads, water and the deployment space, and clear beneath placed towers and builders. Terrain and prop images are cached and off-screen scenery is culled for both cameras. Roads stay continuous and buildable land is kept around the routes. Saving and continuing preserves the exact generated map and layout ID. Older saved defenses migrate to the single-route layout while retaining money, upgrades and normalized enemy progress.

Choose a game mode as well as Relaxed, Standard or Veteran difficulty:

| Mode       | Rules                                                                                      |
| ---------- | ------------------------------------------------------------------------------------------ |
| Defense    | 30 escalating waves; a boss every five waves.                                              |
| Rush       | 15 waves with faster enemies, tighter spawn intervals, extra cash and shorter preparation. |
| Boss Siege | 12 waves with elite escorts and a boss every second wave.                                  |
| Endurance  | Unlimited waves with increasing difficulty.                                                |

All combat towers unlock **hidden detection**: Scout 3; Sniper, Ranger, Magician and Reaper 2; Chrono, Prism and Driller 3; Cannon, Freezer, Flamethrower, Mortar, Drone Bay, Tesla and Military Base 4. Boxer unlocks hidden detection at level 2; Hydra at level 3. All ranged towers can target aircraft at mastery: Cannon gains air targeting at level 4, and Freezer, Flamethrower and Mortar at level 5. Existing anti-air towers keep their earlier coverage. Reaper, Driller and Boxer remain **ground-only melee**. Current detection and required upgrade levels appear in the almanac and inspectors. Farm has no combat detection.

Six additional enemies arrive gradually: **Stalker** (hidden, wave 5), **Sprinter** (fast, wave 10), **Brood Carrier** (releases three unrewarded runners, wave 11), **Bulwark** (an armored miniboss, wave 12), **Bomb Drone** (flying disruptor, wave 13), and **Veil Wing** (hidden aircraft, wave 14). Their silhouettes and markings distinguish them from the existing runner, splitter, support and aircraft types.

Enemies include runners, armored vehicles, shield carriers, medics, splitters, disruptors and aircraft. Seeded wave formations and spawn order change between runs, including occasional light escorts in the opening wave. Enemies have four armor silhouettes with varied faction colors, stripes, scale and battle wear; their role stats remain consistent. These appearances are preserved when a defense is saved. Eight bosses have distinct mechanical designs, health phases and warned abilities. The original Overlord, Rust Colossus, Storm Carrier and Crystal Brood are joined by Iron Bastion, Frost Sentinel, Dune Leviathan and Ember Regent. Boss encounters vary by seed. Skills include shielding escorts, a disruption stomp, drone or crystal summons, fortification, a temporary cold-front fire-rate penalty, a short invulnerable burrow and targeted burning zones. Camouflaged Rangers remain hidden from targeted disruption and boss hazards. Boss skills have warning rings and cooldowns, and summons grant no farming cash. Bosses also aim and fire visible volleys at nearby towers: shells, plasma, electric arcs, crystal shards, frost and fire. Their marked impact zones briefly disrupt or slow unprotected towers. A volley targets one tower in phase one and two in phase two; faster phase-two attacks still leave time between volleys. Bullets, clock bolts, lobbed shells, ice shards and charged shots have distinct bodies and short trails. Shells turn with their arc and cast moving ground shadows. Beams have a narrow bright core, lightning branches across several points, and contact sparks fade quickly to keep the road readable. Burn effects use small embers to keep the road visible. Effect pools remain bounded and the fewer-effects setting reduces particle work.

Boss health is 12% lower across wave milestones. Their projectile volleys, major skills and disruption attacks each leave an extra second between repeats. Bosses change behavior as their health drops. Burns, armor stripping, freezing, time stops, marks and reinforcements change how towers interact. Bosses resist displacement, executions and long stuns. Large cyan arrows move along every enemy route during preparation and disappear when a wave starts. Enemies face their actual direction of travel through corners. The minimap has been removed. Preparation is manual by default; optional automatic waves leave 18 seconds between clears, or 10 seconds in Rush. Winning a finite mode also lets you continue into endless waves.

Runs save locally when paused, between waves, when leaving the page, and through **Save & Return to Menu**. Continue restores the map, towers, wallets, enemies, projectiles and cooldowns. Coins and each player's equipped loadout are also saved. Browser storage must be available for saving; gameplay itself does not require storage.

## Assets

The game uses downloaded **Kenney CC0** sprites from Tower Defense (Top-down) and Topdown Shooter, plus RPG Audio and UI Audio sounds. Licenses and pinned source information are in `public/assets/`; credits are also available inside the standalone game. The gameplay, maps, interface and effects are original. No CDN or runtime downloads are used.

## Optional development

Node 22+ is only needed for development:

```sh
npm start       # optional local preview at http://localhost:3000
npm test        # simulation and standalone packaging checks
npm run build   # regenerate PLAY.html after editing public/
```

There are no runtime npm dependencies. The optional server binds to localhost and serves static files. All gameplay runs in the browser; there is no online server or network multiplayer. Editable sources are in `public/`, and `scripts/build.cjs` embeds the code, styles, images and sounds into `PLAY.html`.

## Version 4.13 balance and controls

Combat is fully 2D. Bosses have **70% less HP** and enemies move **10% faster**. Kill rewards, wave cash and tower income pay **1.5×** their previous amounts; starting cash, armory coins and selling refunds are unchanged.

The first 120 maps have a single route with no repeated cells or laps. Version 4.27 adds 24 fungal and relay-ruin routes, including bounded one-lap circuits. Existing defenses are moved onto the new road while retaining wave progress, money and tower upgrades. Towers affected by the road move to the nearest legal tile.

The inspector keeps upgrade, targeting and sell actions in a fixed footer. Descriptions and next-tier models adapt to the available space, with full descriptions in the almanac. **P1 holds X to sell; P2 holds Backspace.** Both keys are written on the corresponding sell buttons and lobby controls.

## Version 4.15 team and base upgrades

Shared co-op wallets earn **10% more cash** than the combined separate wallets. The bonus covers kills, wave cash and tower income; starting funds, armory coins and sell refunds do not receive it. Either player can upgrade a teammate's tower using their own wallet or the shared pool. Selling remains restricted to the owner.

Mirror's base pulse deals **16 damage**. Stage 2 deals **10 per 0.18-second tick**; stage 3 deals **30 per tick**, plus **35% base damage per reflector** (at most four relays). The beam is steady cyan/amber. Excess mirrors in older saves are refunded once, preserving up to five per owner.

Military Base's airstrike uses a **first-person missile camera** in matches and the almanac. Steer with WASD (P1) or arrows (P2); solo and almanac accept either set. **E (P1) or Enter (P2)** boosts descent and steering; F / Slash detonates. Forward double taps only steer. The unboosted flight lasts nine real seconds regardless of game speed. In co-op, missile flight temporarily splits the screen so the other player keeps building; the original view returns after impact.

Open base upgrades with **B (P1)** or **N (P2)**. Each game offers two randomly selected base upgrades. These offers stay fixed for the whole game, including after purchase. **E / Enter** buys the first offer and **R / Right Shift** buys the second. The pool includes Saw Launcher ($650; rolling blade every 30 combat seconds), Reinforced Walls ($450; +20 max HP and 20% reduced leak damage), Repair Crew ($600; heal 5 HP after each wave), Salvage Contract ($700; +12% kill cash), Cold Perimeter ($750; slow enemies in the last three road tiles) and Reserve Plating ($500; +35 max HP and heal 20). Purchases are team-wide and permanent for that defense. Earlier saved runs retain their original fixed upgrades.

A boss reaching the base now deals **60 damage**, reduced to 48 with Reinforcement. Ordinary enemy leak damage is unchanged before armor.

## Version 4.16 specialists

**Corsair has been removed.** Its saved unlocks and placed towers migrate to Flamethrower.

**Boxer (Rare)** costs $210. Close-range punches alternate gloves, connect after a brief windup and deal variable damage (9–23 at base level). Every five seconds it launches a roughly two-second barrage of weaker punches: 18 at base and 22 from level 5, each dealing 18% of normal punch damage. Boxer uses a rotating mechanical chassis with telescoping glove pistons; its flurries show detached fists and speed streaks. Contact sparks follow actual hits; a target can move out of reach before contact. Boxer has no active ability, cannot hit aircraft, and scales more conservatively than heavy melee towers.

**Echo Forge has been removed.** Existing unlocks, loadouts and placed copies migrate to Tesla without losing saved defenses.

Boxer has six named upgrade stages, free almanac demonstrations and persistent unlocks. Independent drone patrols, punches and temporary copies are included in saved defenses. Existing saves and loadouts remain compatible.

## Version 4.17 combat and effects

Mirror's sustained laser immediately moves to another eligible target after a kill. It fires for eight seconds before overheating, then recharges for four seconds. Reflections still increase damage and require a finite connected relay network; the initial chain has a travel delay. A heat bar and smoke show its state.

Tesla's **Discharge** unlocks at level 5 / wave 8. It deals 22 times its shot damage to visible enemies within 125% of normal range, including aircraft, then shuts down for ten simulation seconds with rising smoke. Its live cooldown is 55 seconds. The shutdown also applies in the almanac. Scout has no active ability; its mastery troop passive remains.

Reaper's body stays upright. Red wisps gather during its charge before a curved scythe cut ruptures the road; shaded hands with articulated fingers, palms, nails and forearms lift and pull enemies under. Corsair uses cleaner sword and trident trails, continuous water jets and red tapered Kraken tentacles with rows of suction cups. The Kraken rises high, slams the road, leaves cracks and flattens enemies caught outside its grabs. Scout's front barrels swivel independently toward their targets, and Cannon's barrage rotates the barrel through sequential shots.

## Version 4.18 terrain and temporary copies

**Sniper, Mortar and Ranger can only be placed on high ground.** Raised stone shelves beside the road have visible cliff edges. Their pattern is deterministic for the generated map. Builders can move onto the shelves and place normally; the inspector explains invalid placements. Existing saved towers remain in place. The almanac shows these towers on its raised test platform. Sniper's max-level Execution now kills ordinary enemies and minibosses, and deals **60% of boss maximum HP**, bypassing armor, shields and damage multipliers.

**Mimic (Uncommon)** costs **$50**, with an 80-coin permanent unlock and a limit of two copies per player. Place it in one of the eight cells adjacent to an original tower. If several eligible towers are adjacent, the game randomly selects one. It copies the chosen tower's current purchased level, including normal attacks, passives and unlocked abilities. It cannot copy another Mimic or a relay panel, and copied high-ground towers also require a shelf. Mimics cannot be upgraded. Their grey-white bodies and countdown bars distinguish them from permanent towers. After **30 combat seconds** they dissolve into shards, without granting a refund. Preparation and pausing do not consume their lifetime. Automatic Drone and Military Base abilities never take over a player's targeting or missile camera.

Tesla Discharge leaves black silhouettes surrounded by shaking electrical arcs. Enemies killed by it dissolve into falling dust; survivors recover. Damage, kill credit and rewards occur exactly once. The ten-second shutdown remains. Reaper's hands linger and fade into dark mist at the mouth of the rift rather than clipping away beneath it.

Drone missions now record their actual departure and return positions. Aircraft fly back to the landing deck, remain there while rearming, then ease out into home patrol. The almanac camera follows the aircraft rather than snapping between its destination and base; Left / Right switches the aircraft being watched. Mirror's base pulse is **22 damage**, its level-2 beam deals **30 damage per 0.1-second tick**, and its level-3 beam remains **160 per tick** before reflections. The beam visits every connected mirror, including other cannons. In a branched layout it can return through a junction; each unique mirror adds damage only once. The final mirror must have a target within range. New connected mirrors extend an existing beam with a fresh travel delay. Disconnected mirrors outside the six-cell link distance cannot grant extra damage.

## Version 4.19 Hydra and sustained beams

**Hydra (Mythic)** costs **$950**, with a 420-coin permanent unlock. Its three independently animated heads breathe fire and poison in sustained bursts. Breathing lasts 2.4 seconds (three seconds from level 4), followed by 3.2 seconds of recovery (2.6 from level 5). Fire burns and venom poisons targets after the breath ends. Hidden detection unlocks at level 3; all levels can target aircraft.

At **level 6 / wave 12**, **Feeding Frenzy** gives the heads eight seconds to snatch nearby enemies with a sweeping bite, overhead snatch and curling pull. Feeding clears enemies without restoring base HP. Minibosses lose 20% maximum HP and bosses lose 4% per bite instead of being carried or swallowed outright. Hydra then digests for **six seconds**, during which it cannot attack. The live ability cooldown is 70 seconds. Feeding, digestion and copied Mimic Hydras survive saving and reloading.

Mirror hides its laser whenever the end of the chain has no valid target, then retargets without repeating the chain warmup. It overheats after eight seconds of firing and cools for four seconds. Idle time does not build heat. The almanac spaces its cannon and relay panels at columns 3, 6, 10 and 14, and displays held-beam and cooling states. Reflections and range restrictions still apply.

**Warden is now named Military Base.** Its persistent ID is unchanged for old saves. Missile boost immediately triples descent speed without adding fuel or resetting altitude; repeated boost presses do not extend the flight. The unboosted flight still lasts nine real seconds at every game speed. Boxer remains upright at every target angle. Tesla Discharge uses black enemy silhouettes and surrounding electricity, without skeleton overlays.

## Version 4.20 new tower mechanics

Five new towers have six upgrade stages, permanent armory unlocks, keyboard-operated almanac tests, split-screen inspectors and saved combat state. The **Unlock All Towers** button includes all 29 towers. Mimic can temporarily copy any of the five, including their passives and automatic abilities.

| Tower                     | Price / unlock   | Mechanic                                                                                                                                                                   | Later upgrades                                                                                                                                                                                                                                             |
| ------------------------- | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pinball (Rare)            | $360 / 140 coins | A steel ball physically travels between enemies, gaining speed and 25% damage at each contact. Three contacts initially; never hits the same enemy twice per ball.         | Hidden detection and automatic Multiball at level 3. Seven contacts and Multiball every third launch at level 6. No active ability.                                                                                                                        |
| Stitchwitch (Epic)        | $440 / 190 coins | A sewing machine lays temporary tripwires across the road. Each crossing deals damage and briefly slows the enemy, once per stitch.                                        | Hidden detection at level 2; six stitches from level 3, eight at mastery. **Seam Ripper**, level 5 / wave 8, unzips the existing network into heavy cuts with a two-hit cap per enemy. Cooldown 38 seconds. Ground only.                                   |
| Puppeteer (Mythic)        | $780 / 310 coins | Suspends an enemy on strings and makes it attack nearby enemies for 3.5 seconds. Controlled enemies pause their advance and cannot be targeted by regular friendly towers. | Hidden detection at level 3, two puppets from level 4 and faster needles from level 5. **Curtain Call**, level 6 / wave 12, controls three enemies for six seconds. Cooldown 55 seconds. Bosses/minibosses take direct damage instead of being controlled. |
| Bubbleworks (Epic)        | $510 / 210 coins | Encloses enemies in bubbles, carries them backward along their route and bursts against nearby enemies. Recently popped enemies have three seconds of lift immunity.       | Hidden detection at level 3, two bubbles from level 4, three at mastery. **Foam Party**, level 5 / wave 8, releases up to six staggered oversized bubbles. Cooldown 42 seconds. Elites resist lifting.                                                     |
| Wrecking Ball (Legendary) | $680 / 270 coins | A crane swings a chained steel ball. Its actual swept movement determines contact; each enemy can be hit once per swing.                                                   | Idle momentum from level 3 adds up to 70% opening damage. Hidden detection at level 4. **Demolition Sweep**, level 6 / wave 12, makes a complete circle and knocks ordinary enemies back. Cooldown 48 seconds. Ground only.                                |

Hydra no longer heals the base or displays healing popups. Its breath, distinct feeding animations, elite resistance and six-second digestion remain. Mirror stops drawing the beam when no valid enemy is in range; the connected route stays ready for immediate retargeting.

Missile commands now consume their keys before builder actions: **E / Enter only boosts**, **F / Slash strikes**. Solo accepts either key layout; co-op controls stay independent. Boost immediately changes descent to three times normal speed, remains stable when changing simulation speed and cannot be retriggered to extend flight.

## Version 4.21 mechanical reworks

Mirror's shared relay panels now have a stable orientation driver. Other cannons keep their own firing angle, unrelated placements do not restart a beam, and extending a route preserves its illuminated prefix. Warmup timing remains valid when a nearly overheated beam gains a relay. An idle beam no longer clears another beam's lit-panel state. Beams still stop drawing without a valid target.

Wrecking Ball is entirely passive. The smooth steel ball winds up, sweeps through enemies on actual contact and settles back onto its chain. Its small push is 11 pixels for ordinary enemies, five for minibosses and two for bosses, applied over several frames. A shared six-second knockback immunity prevents overlapping cranes from trapping enemies. It has no spikes or active ability. **Foam Party** has been removed from Bubbleworks; ordinary bubble attacks remain. **Puppeteer** has been removed; saved towers and unlocks migrate to Magician, and controlled enemies return to normal.

Boxer is a rotating machine with paired glove pistons. Normal punches extend to their target and retract; the detached-fist flurry remains. Cannon has a separate wheeled artillery carriage, heavy banded barrel, open muzzle and recoil. Stitchwitch uses braided luminous threads, anchored needles, traveling hit glints and layered curling unravelling effects.

**Military Base E / Enter boost is immediate:** three times the normal descent speed with no ramp, extra fuel or altitude reset. F / Slash remains the separate strike command. Both players' controls and the almanac use the same behavior.

**Driller has no active ability.** Automatic relocation skips high ground, including destination reservations. Older burrows headed onto a raised shelf return to their origin. Drilled holes recover after **18 active combat seconds**; preparation and pause do not consume recovery time, including after saving and reloading.

Three new passive towers have six upgrades each, live almanac previews and full Mimic/save support:

| Tower                    | Price / unlock   | Mechanic                                                                                                                                                                                                                                                                                                             |
| ------------------------ | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Paperwright (Rare)       | $390 / 150 coins | Folds flying paper cranes. Level 3 alternates piercing paper darts; level 4 adds a paper dragon every fourth fold. Hidden detection at level 2. Flying folds have bounded physical contacts and range.                                                                                                               |
| Mycelium (Epic)          | $560 / 230 coins | Infects ground enemies with damaging spores. An infected death, including a teammate's kill, grows a temporary mushroom colony. Nearby enemies carry the next generation. Colonies last nine seconds, spread no more than two generations and are capped at eight per tower at mastery. Hidden detection at level 3. |
| Scrap Magnet (Legendary) | $720 / 290 coins | Prioritizes armored enemies, chips their armor with confirmed magnetic pulses and fires a physical metal volley at three scrap charges. Armor loss is capped at half the enemy's original armor across all magnets. Enemies are never pulled or displaced. Hidden detection at level 3.                              |

## Version 4.22 balance, formations and ability selection

**Placement prices increase by 10%, rounded up to the next $5.** Existing upgrade price ladders, permanent coin unlock prices and historical spend/refunds are preserved. Examples: Scout $155, Mirror $40, Mimic $50, Drone Bay $715 and Military Base $880.

Drone Bay deals **30% less damage**, including patrols and temporary copies. Driller burrows every **16 combat seconds** instead of ten; its low-ground restriction and combat-only hole recovery remain. Military Base unit HP is roughly 60% lower: Trooper 1, Sentry 2, Jeep/Buggy 1, APC 2, Tank 4, Rocket Truck 3. Scout troops and Ranger pets retain their HP. Older saves migrate troop health proportionally and scale old Drone bullets once; loaded Driller timers extend to the new cadence. Repeated reloads do not repeat the nerfs.

Enemy aircraft now maintain a steady flight offset; neither their body height nor hidden opacity oscillates with pixel-distance traveled. Ground and air units have detailed role-specific models: tracked armor, walkers, support trucks, carriers, jets, stealth wings and drilling machines. Bosses gain additional hardware detail.

Two extremely expensive automatic towers have six upgrade stages, distinct attack animations, live previews and saved effect state:

| Tower                   | Placement / unlock        | Behavior                                                                                                                                                                                                                                   |
| ----------------------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Cathedral Bell (Mythic) | **$11,000 / 1,200 coins** | Light sound fronts and a third-toll shatter. Base damage 55. Maximum ability: Grand Peal winds up for two seconds, then stuns and heavily slows a wide area with moderate damage.                                                          |
| Grandmaster (Mythic)    | **$49,500 / 1,800 coins** | A spectral knight leaps to a landing square; upgrades add a charging rook, diagonal bishop and eight-way queen. Attack patterns use actual positions, travel time and finite range. Base stat damage 650, with piece-specific multipliers. |

Both detect hidden and flying enemies from deployment and are limited to one original per player. Cathedral Bell has Grand Peal; Grandmaster is automatic. Temporary Mimic copies still work.

**Defense has 30 waves.** Four later introductions add new mechanics: **Bastion (16)** regenerates part of its shield after avoiding damage; **Burrower (19)** briefly tunnels out of reach; **Courier (22)** sprints when isolated; **Aegis Drone (25)** gives nearby allies 15% damage reduction without stacking. Rush and Boss Siege keep their shorter formats. An older completed twenty-wave Defense can resume the ten added waves.

Formations cap ordinary scheduled units at 48, with a hard cap of 56 live enemies including split children and boss summons. Clear entry space is required before a queued enemy spawns. Groups take a break after every six arrivals. Same-altitude units maintain road spacing; faster followers slow behind their leader instead of piling into it. Split children and boss escorts enter with wider spacing. Enemy prediction follows actual traffic-limited movement.

**Ability selection:** multiple unlocked types open a per-player keyboard list on **F / Slash**. **W/S** and **Up/Down** choose, and a second press confirms the highlighted type. Lists expand over that player's inspector so the selection remains visible without mouse scrolling. A cooling selection remains selected and shows its reason; it never fires a different tower. Escape cancels, a single type activates immediately, and the other player can keep building. Missile and Drone deployment controls continue to take precedence while piloting.

## Version 4.27

The roster has **39 towers**. Bonsai, Pufferfish, Juggler, Kite Keeper, Scarecrow, Bonewright and Survey Saucer are removed. Saved placements receive their full recorded spending back once, with loadouts normalized to available towers.

- **Magician and Mimic:** new Magician character artwork; Mimic is restored to its previous published appearance and keeps the copied tower’s complete normal silhouette, washed out in grey and white. Military Base has a detailed vehicle bay, communications equipment and revised infantry, cars, carriers, tanks and rocket trucks.
- **Photocopier — Boss Edition:** at maximum tier, a fourth scan of a boss prints its identity and silhouette as a friendly paper unit. Copies have at most 60 health, a maximum 25-second life and strongly capped damage. Two copies maximum. Earlier tiers print ordinary paper units.
- **Paint Mixer — Chosen Pigment:** maximum tier chooses red, blue or yellow every eight seconds. Enemies with that pigment tied for their dominant coating take **35% extra defense damage**. Multiple mixers cannot multiply this vulnerability again. Coatings expire after eight seconds; chosen-color rings and splashes show affected enemies.
- **Pinball — future Jackpot:** the giant rolling 8-ball shows an enemy defeat, a specific tower's next upgrade or an environment change three seconds ahead. That event executes and awards bonus cash, independently of the existing Jackpot impact payout. Terrain changes preserve all path coordinates and tower sites. A forecast whose target was already defeated/upgraded counts as fulfilled; sold targets cannot be restored. Forecasts are saved and paid only once.
- **Rail Marshal:** tunnels must touch the outer boundary wall and point inward. Corners allow two inward orientations. Existing floating tunnels dock to their nearest wall when an older save is loaded. During demo placement, ordinary crossings and old demonstration trains clear so they cannot overlap the entrance preview. W/S, Up/Down and Q stay within the level-4+ Rail demo; pending placement still uses WASD/arrows, Q rotation, E/Enter confirmation and Escape cancellation.
- **Domino Depot (Epic):** lays an upright row of dominoes along the road. Physical contact starts a timed cascade; each slab lands once and the last slab releases a wider impact. Upgrades add tiles, weight and impact coverage.
- **Gravity Press (Legendary):** lifts ordinary ground enemies and drops them into a localized pressure impact. Upgrades lift more enemies and crack armor. Bosses resist lifting and receive pressure damage.

**24 new layouts:** twelve Underbloom fungal routes and twelve Relay Circuit ruins. A circuit follows one finite lap, then exits; it cannot loop forever. Both environments have dedicated terrain, scenery, enemy details, boss names and colors. Field Notes and its L shortcut have been removed. Older map IDs retain their geometry.

## Version 4.26

Commander Hale and spoken announcements are removed. Shellback is retired; old loadouts and placed towers migrate to Pressure Chef with upgrade level and spending preserved.

Rail Marshal dispatches crossings every 2.8 seconds at base, warns for 0.4 seconds, and sends faster trains. Maximum tier creates three crossing express lines. From **level 4**, each placed tower has **one Tunnel Entrance** deployment for the rest of the run. It emits straight-running trains every six seconds during combat, with swept collision, damage and bounded knockback. Selling the source removes its tunnel. Cancellation is free.

- Select the ability with **F** (P1) or **Slash** (P2).
- **WASD / arrows** position the entrance; **Q / Right Ctrl** rotate it through horizontal and vertical directions.
- **E / Enter** confirms; **Esc** cancels. Dock on a boundary wall facing inward; water, cliffs and occupied cells are invalid.
- The almanac supports repeat trials; its placement keys do not browse to another tower.

Ten new towers have six named upgrade stages, distinct models, finite-range attacks, hidden detection at level 3 and saved attack state:

| Tower         | Mechanic                                                                              |
| ------------- | ------------------------------------------------------------------------------------- |
| Pufferfish    | Inflation windup, radial piercing quills, venom.                                      |
| Sandcastle    | Temporary contact walls crumble into local damage; no permanent road blockage.        |
| Kite Keeper   | Sweeping taut lines; a crossing kite pair at maximum level.                           |
| Juggler       | Three physical club flights and upgraded return hits.                                 |
| Bonsai Grove  | Staggered eruptions of roots, armor cracking and binding slow.                        |
| Paint Mixer   | Color combinations cause purple armor break, orange burning or green poison and slow. |
| Bonewright    | Nearby defeats supply fragments for a temporary skeletal fist.                        |
| Scarecrow     | Diving crows and a periodic fear pulse with resistance to repeated stun.              |
| Photocopier   | Scans print at most two fragile paper copies that advance from the base.              |
| Survey Saucer | Traces a triangle, expanding to a hexagon, then collapses it for area damage.         |

Mirror is limited to five per player with one network driver and much lower damage; relays add 35% instead of doubling each tick. Its beam stays dark without a target. Bell now costs $11,000 instead of $33,000, with base damage reduced from 130 to 55 and Grand Peal replacing Royal Guard.

Three further towers: **Harpoon Winch** temporarily grounds aircraft so ground-only towers can hit them, **Storm Umbrella** intercepts incoming boss projectiles and returns their energy in a volley, and **Switchboard** links nearby enemies so damage echoes across a finite circuit. Bosses resist grounding and shared damage. Area attacks bypass the umbrella. All three have six named stages, hidden detection from level 3, distinct artwork and saved passive state.
