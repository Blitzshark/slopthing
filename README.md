# Grid Defense — offline tower defense

Build a defense alone or together on one keyboard. Assemble five-slot loadouts from 89 towers, then defend a freshly generated battlefield. No Railway, account, internet connection or software installation is needed to play.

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
3. Double-click **PLAY.html**, equip your towers and start a defense. A random battlefield is assigned when you deploy.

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

**Space** starts the next wave. **O** toggles automatic waves, with a matching HUD button and saved setting. Hold **Tab** to see the whole map, scroll to zoom, and use **Escape** to pause. Click a grid cell to move the active builder there; double-click empty land to build. Each co-op player has a separate compact inspector on their side of the screen, including independent build, upgrade, targeting, selling and selected-tower ability controls. Clicking a player's hotbar selects that player for mouse placement.

**Game speed:** use the **1× / 2× / 3×** buttons at the bottom left or **[ / ]** to slow down or speed up the simulation. Combat, enemy movement, waves, income timing and cooldowns accelerate together through the same fixed simulation steps. Builder movement, camera smoothing and sell-hold timing stay on real time. Pausing or changing tabs suspends the simulation at every speed. The selected speed is saved with the defense and remembered for new games.

Both builders move independently. Shared view follows both players. Enable **Split Screen** in the lobby or Settings, or press **V**, for two side-by-side cameras. Each camera follows its own builder at a steady zoom, with that player's loadout, upgrades and abilities on their side. The simulation, base and waves remain shared. **Tab** shows a full-map overview in each pane; releasing it returns to the player. The split-screen preference is remembered, and solo always uses one camera. Leaving the window pauses the game; returning resumes without a popup.

## Towers, money and unlocks

Each player equips **five base tower types** in the armory before a defense. All placements start at **level 1**; upgraded tiers cannot be equipped as starting towers. The Scout costs **$140** to deploy. You can place multiple copies: up to 18 towers per player, including at most three economy towers (Farm or Industry). Towers must be built on unoccupied land, off the enemy road and water.

Choose **shared cash** for one team wallet, or separate cash for personal wallets. Enemy kill rewards are doubled: ordinary crawlers pay $20, armored enemies $40, and bosses $360. Summoned enemies still grant no farming cash. Rewards are split evenly in separate mode, so the player who lands the final hit does not take all the money. Farms pay their owner. Shared cash lets either player upgrade and activate a teammate's towers; selling remains owner-only.

The lobby shows each player's five equipped towers, coins and collection progress. Press **B** for Player 1's armory or **N** for Player 2's. Use **WASD / arrows** to browse, **E / Enter** to buy and equip the highlighted base tower, **1–5** to select a P1 slot, **6–0** for a P2 slot, and **Q** to switch players. **Tab / Shift+Tab** cycles slots, **/** focuses search, **R** cycles rarity, **G** cycles discipline, **C** toggles owned-only, and **Escape** returns. When editing search or a dropdown, Enter or Escape returns to catalog navigation. Press **Enter** from the lobby to play. Open **Equip Towers** to choose a replacement slot, then search or filter the armory by rarity, discipline or ownership. Match cash buys towers and upgrades. Permanent **coins** unlock tower types in each player's armory. Both players start with 250 coins and the Scout, Cannon, Freezer, Tesla and Farm unlocked. Completing waves earns more coins. The roster now has 89 towers after removing the requested overlapping designs, including Railgun and Storm Relay. Tesla remains. Bank and Farm remain available for income. Existing saves and profiles convert retired towers to surviving counterparts and deduplicate loadout slots. Unlocks are direct coin purchases.

The armory also serves as the **almanac**. Select a card with the mouse or browse with WASD / arrows to watch that tower fight 500-HP training targets in a live test range. Press **X** to upgrade the preview, **Z** to downgrade and **P** to pause or resume it. Tier changes preserve the running fight, enemies, damage totals and projectiles in flight. **F** uses the selected tower's ability once its real level requirement is met; normal cooldowns still apply. Restart explicitly resets the test. Buttons provide the same controls, plus Restart. The panel shows the current stage, damage, firing interval, range and damage dealt. It uses the real tower stats, projectile travel, splash, status effects, devices and enemy health. Income towers demonstrate a wave payout every six seconds; passive support towers appear beside a Scout. Previewing locked towers and testing all six levels is free and never spends coins, changes a real defense or equips an upgraded starting tower.

The four **Arsenal** towers each have a dedicated chassis and attack:

| Tower      | Role                                                                     | Upgrade milestones                                                                                                      |
| ---------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| Harrier    | Staggered homing missiles explode on impact.                             | Two missiles become four at level 3 and six at mastery, with larger warheads.                                           |
| Sawmill    | Spinning saws follow the road and deal contact damage.                   | Twin discs at level 3; mastery increases travel distance and contact rate.                                              |
| Ember Kiln | Ceramic shells leave a low burning patch after landing.                  | Firebeds last two, three and five seconds at levels 1, 3 and 6.                                                         |
| Warden     | Road vehicles drive against traffic and aim their turrets independently. | Jeeps and buggies lead to APCs at level 4, tanks at level 5, and mixed tank / rocket-truck / APC deployment at level 6. |

Arsenal towers unlock with coins in the armory under the **ARSENAL** discipline. They use the same five-slot, base-only loadouts as other towers. Patrols and saws expire after a limited road distance or lifetime, share a 32-device cap, and clear between waves. Vehicle types, turret aim and active device state survive saved games.

**Chrono** replaces Chronologist's haste aura with a distinct clock-based attack. It shoots clock bolts and briefly stops nearby enemies every five seconds. The dial makes a ten-second revolution; reaching twelve arms its next bolt to rewind its target five road cells on impact. Bosses take a shorter stop and only 12% of the rewind distance. A short enemy immunity prevents overlapping passive stop pulses from permanently locking a target. Its **Midnight** ability stops nearby enemies for two seconds and fires an empowered rewind bolt. Clock timing and armed-shot state are saved.

Tower hardware now includes fuel cylinders, hoses and a pilot nozzle on Flamethrower; a wide marked landing deck and moving quadcopters on Drone Bay; a garage and detailed wheeled / tracked vehicles for Warden; and brickwork, a firebox, chimneys, coals and smoke on Ember Kiln. Other gun, support, economy and specialist families have receivers, barrels, feeds, coils, control modules and role-specific fittings. Mortar retains its open tube, bipod and base plate. Drone bullets originate from the orbiting drones. Flamethrower jets share layered flame, hot-core and smoke rendering between previews and live combat; low-effects mode reduces the particle count. Each flamethrower keeps one continuous stream, and vehicle poses and mostly static tower bodies are cached to reduce split-screen redraw work.

The Sniper fires once every **3.2 seconds** at base level, with its normal upgrade speed multipliers. The Mortar uses an open steel tube on a bipod and base plate, with reinforced later stages, firing recoil and smoke. Its finned shells follow a ballistic arc and deal splash damage on landing.

Every tower now has **six levels**, from Deployed to Mastery. Damage progresses from 1× to 1.65×, 3.2×, 5.2×, 9× and 16× base damage, with faster fire, longer range and larger upgrade costs. Specialist upgrades add mechanics such as a second firing lane, extra bounces, wider explosions, longer poison or additional drones. Each player's inspector previews the next upgrade's name and cost, current and next-stage models, separate damage / interval / range comparisons, and its mechanic before you pay. Scout, Sniper and the other original towers have named upgrade tracks; specialist disciplines have hardware-specific stages. Stronger tiers add reinforced chassis, extra barrels, armor panels and command modules. A brief assembly sweep marks an upgrade without moving the camera. Tower silhouettes retain the existing style, with added armor struts, tier details, vents, firing flashes and mastery accents.

Ordinary abilities require **level 5 and wave 8**; mythic abilities require **level 6 and wave 12**. Ability controls stay hidden until that tower meets both unlock requirements. Unlocked abilities automatically appear in their owner's side panel; the other player's panel stays hidden until they unlock their own. Click an ability there to activate a ready tower of that type without moving your builder. Multiple copies are grouped with a ready count and cooldown. **F** (P1) and **/** (P2) activate a ready owned ability, preferring the selected tower when available. Abilities retain each tower's attack range; remote control does not grant unlimited range. Cooldowns, disruption and once-per-wave harvest limits still apply. Loadouts stay locked until the defense ends.

## Maps and waves

There are **120 additional named route templates** across ten architectures and twelve regions. Each new defense randomly selects its biome, template and seed at deployment; dimensions, terrain, entrances and winding routes vary. Architectures include circuits, terraces, canal runs, spirals, stairways, courtyards and hairpins. The three biomes start at: **Pine Ridge** (40 × 28), **Split Quarry** (46 × 32) and **Frost Frontier** (52 × 36), with new variants extending up to 56 × 42. Routes include switchbacks, loops, crossroads and double loops, with branching entrances on larger maps. There is no map picker or reroll control. Forests feature clustered groves and camp outposts, quarries have mining equipment and pipe stacks, and frozen sites have ice formations and research huts. Terrain shading, road shoulders and tire marks, shoreline detail, fortified base gates, lamplights, windblown particles and water ripples add depth. Scenery is now concentrated in sparse, spaced clusters, leaving clear road shoulders and open building ground. Large props have almost two grid cells between their centers. Less terrain speckling and smoother quarry ground reduce visual noise. Scenic props stay off roads, water and the deployment space, and clear beneath placed towers and builders. Terrain and prop images are cached and off-screen scenery is culled for both cameras. Roads stay continuous and buildable land is kept around the routes. Saving and continuing preserves the exact generated map and layout ID. Earlier version-3 saved defenses still use the original generator, so their routes are preserved.

Choose a game mode as well as Relaxed, Standard or Veteran difficulty:

| Mode       | Rules                                                                                      |
| ---------- | ------------------------------------------------------------------------------------------ |
| Defense    | 20 escalating waves; a boss every five waves.                                              |
| Rush       | 15 waves with faster enemies, tighter spawn intervals, extra cash and shorter preparation. |
| Boss Siege | 12 waves with elite escorts and a boss every second wave.                                  |
| Endurance  | Unlimited waves with increasing difficulty.                                                |

Enemies include runners, armored vehicles, shield carriers, medics, splitters, disruptors and aircraft. Seeded wave formations and spawn order change between runs, including occasional light escorts in the opening wave. Enemies have four armor silhouettes with varied faction colors, stripes, scale and battle wear; their role stats remain consistent. These appearances are preserved when a defense is saved. Eight bosses have distinct mechanical designs, health phases and warned abilities. The original Overlord, Rust Colossus, Storm Carrier and Crystal Brood are joined by Iron Bastion, Frost Sentinel, Dune Leviathan and Ember Regent. Boss encounters vary by seed. Skills include shielding escorts, a disruption stomp, drone or crystal summons, fortification, a temporary cold-front fire-rate penalty, a short invulnerable burrow and targeted burning zones. Support cleansing protects nearby towers from disruptions and status effects. Boss skills have warning rings and cooldowns, and summons grant no farming cash. Bosses also aim and fire visible volleys at nearby towers: shells, plasma, electric arcs, crystal shards, frost and fire. Their marked impact zones briefly disrupt or slow unprotected towers. A volley targets one tower in phase one and two in phase two; faster phase-two attacks still leave time between volleys. Bolts, homing missiles, lobbed shells, ice shards, toxin droplets, gravity orbs and charged shots have distinct bodies and short trails. Shells turn with their arc and cast moving ground shadows. Beams have a narrow bright core, lightning branches across several points, and contact sparks fade quickly to keep the road readable. Firebeds use small embers rather than oversized floating effects. Effect pools remain bounded and the fewer-effects setting reduces particle work.

Boss health is 12% lower across wave milestones. Their projectile volleys, major skills and disruption attacks each leave an extra second between repeats. Bosses change behavior as their health drops. Poison, burns, armor stripping, curses, freezing, knockback, traps, bounties and support effects change how towers interact. Bosses resist displacement, executions and long stuns. Large cyan arrows move along every enemy route during preparation and disappear when a wave starts. Enemies face their actual direction of travel through corners. The minimap has been removed. Preparation is manual by default; optional automatic waves leave 18 seconds between clears, or 10 seconds in Rush. Winning a finite mode also lets you continue into endless waves.

Runs save locally when paused, between waves, when leaving the page, and through **Save & Return to Menu**. Continue restores the map, towers, wallets, enemies, projectiles and cooldowns. Coins and each player's equipped loadout are also saved. Browser storage must be available for saving; gameplay itself does not require storage.

## Assets

The game uses downloaded **Kenney CC0** sprites from Tower Defense (Top-down) and Topdown Shooter, plus RPG Audio and UI Audio sounds. Licenses and pinned source information are in `public/assets/`; credits are also available inside the standalone game. The gameplay, maps, interface and effects are original.

## Optional development

Node 22+ is only needed for development:

```sh
npm start       # optional local preview at http://localhost:3000
npm test        # simulation and standalone packaging checks
npm run build   # regenerate PLAY.html after editing public/
```

There are no runtime npm dependencies. The optional server binds to localhost and serves static files. All gameplay runs in the browser; there is no online server or network multiplayer. Editable sources are in `public/`, and `scripts/build.cjs` embeds the code, styles, images and sounds into `PLAY.html`.
