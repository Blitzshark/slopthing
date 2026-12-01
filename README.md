# Grid Defense

A keyboard-only tower defense game for one player or two people sharing a computer. The roster has been reset to **Scout and Sniper**. The whole battlefield stays in a fixed view: moving either builder never pans or zooms the camera.

## Play online

[Open the game](https://blitzshark.github.io/slopthing/). The GitHub Pages workflow publishes `public/` after updates to `main`. Once deployment finishes, refresh that same link; no ZIP download or desktop app is needed.

One-time setup, if Pages is not enabled: **Settings → Pages → Source → GitHub Actions**, then **Actions → Publish game to GitHub Pages → Run workflow**. Free Pages requires a public repository; private repositories require an eligible plan. The workflow does not change visibility.

## Keyboard controls

Everything inside the game uses the keyboard, including the lobby, shop, almanac, settings, pause and results. Clicking or scrolling does not control the battlefield.

| Action                          | Player 1 | Player 2          |
| ------------------------------- | -------- | ----------------- |
| Move builder across the grid    | WASD     | Arrow keys        |
| Select equipped slot            | 1–5      | 6–0 or Numpad 1–5 |
| Place / inspect tower           | E        | Enter             |
| Upgrade tower under cursor      | R        | Right Shift       |
| Cycle targeting priority        | T        | Numpad Decimal    |
| Move cursor to next owned tower | F        | /                 |
| Sell owned tower                | Hold X   | Hold Backspace    |

**Space** starts a wave. **Escape** or **P** pauses. **H** or **Tab** opens the tower almanac and pauses a running defense. Escape closes an overlay or resumes. Switching tabs suspends the simulation and returning resumes it without a popup.

In the lobby and pause menus, use **W/S or Up/Down** to select a row, **A/D or Left/Right** to change an option, and **E or Enter** to confirm. The lobby offers solo / two-player play, shared / separate match wallets, map generation, mode and difficulty settings.

In the almanac, use **A/D or Left/Right** to choose Scout or Sniper, **W/S or Up/Down** to preview upgrade stages, **Q** to switch player, **1–5** to select a P1 loadout slot or **6–0** for a P2 slot, and **E/Enter** to buy and equip. Backspace unequips a slot while retaining at least one tower. Loadouts lock when a defense starts.

## Towers and economy

**Shop coins are unlimited for testing.** Unlocking Sniper costs no limited currency while this option is active. **Match cash remains finite** and pays for deployment and upgrades. Each player starts with $600; shared mode combines the wallets. Enemy rewards split evenly in separate mode, and wave rewards pay each player. Shared cash allows teammate upgrades; only a tower's owner can sell it.

There are five loadout slots, with unassigned slots left empty. Up to 18 towers may be built per player. Towers require unoccupied solid ground beside the enemy route. Towers sell for 70% of total investment.

Scout and Sniper each have a base stage plus four named upgrades. Their soldier illustrations change along with their stats. Both players have separate inspection panels that show current and next-stage models, damage, interval, range, DPS, gear, upgrade cost and passive status. The almanac lists every stage and explains each tower in detail. Designs and balance are original adaptations inspired by TDS.

| Tower  | Deploy | Upgrade 1                | Upgrade 2              | Upgrade 3                | Upgrade 4           |
| ------ | ------ | ------------------------ | ---------------------- | ------------------------ | ------------------- |
| Scout  | $200   | Improved Precision · $75 | Target Practice · $180 | Precise Aiming · $475    | Double Tap · $1,400 |
| Sniper | $350   | Improved Handling · $120 | Enhanced Vision · $300 | Advanced Training · $850 | Marksman · $2,100   |

**Scout — Double Tap:** fires two pistol rounds per attack. Its automatic **Reinforcements** passive deploys a rifle troop every ten active wave seconds. The troop enters at the base and marches backward along the closest route, fires at enemies within 3.8 cells, and dies after three contact hits. Repeated contact with the same enemy has a short damage interval. Units reaching the enemy entrance retire. Deployment pauses between waves or while the Scout is disrupted. A shared 96-unit pool retires its oldest troop when full, keeping deployment cadence bounded without stopping after a few living units.

**Sniper:** slow, powerful long-range shots. Upgrades add optics, a ghillie cape, heavier rifle, bipod and full camouflage. Marksman fully ignores armor. No active ability has been invented for this tower.

## Maps, waves and bosses

Three biomes generate larger routes with switchbacks, loops and branching entrances: Pine Ridge, Split Quarry and Frost Frontier. The lobby previews the exact seed and route. Animated directional arrows trace every route during preparation and for nine seconds at the start of each wave, before enemies arrive.

- **Defense:** 20 waves, minibosses every five waves and a final boss on wave 20.
- **Rush:** 15 faster waves, extra cash and a final boss on wave 15.
- **Boss Siege:** 12 waves, minibosses every second wave and a final boss on wave 12.
- **Endurance:** unlimited waves, minibosses and recurring final bosses every 20 waves.

Choose Relaxed, Standard or Veteran difficulty. Events begin later: rapid advances increase enemy speed, armored convoys improve health and armor, low visibility reduces tower range, and electrical storms disrupt towers on marked ground. Discharges show warnings before activating. Medics heal nearby enemies; sappers and minibosses target nearby towers with delayed disruption zones.

The biome determines the final boss: Furnace Colossus, Quarry Titan or Frost Sovereign. At 70% health, it transforms the battlefield with a new palette, fractures and discharge zones. At 35%, a second transformation opens portals that deploy enemies partway along the route and makes tower fire 12% slower. Defeating the boss closes its portals. These events change gameplay without moving the camera. Finite modes can continue into endless waves after victory.

## Saves and offline play

Defenses save on pause, wave clears, leaving the page and **Save and Return to Lobby**. Continue restores the seed, towers, cash, troops, projectiles, hazards and boss phases. The rebuilt simulation uses version 5 saves; old defenses from the removed tower roster are not loaded. Unlocks and loadouts are stored per browser. Website and local-file saves use different browser origins.

For offline play, extract the repository ZIP once and open **PLAY.html**. It embeds all code, styles, sprites and sound, and needs no internet, Node, account or Railway service.

## Development and assets

```sh
npm start       # optional localhost preview
npm test        # simulation and standalone packaging checks
npm run build   # regenerate PLAY.html from public/
```

Node 22+ is only needed for development. There are no runtime npm dependencies. Downloaded Kenney CC0 terrain, scenery and sounds retain their licenses in `public/assets/licenses/`. Soldier illustrations, animations, interface, gameplay and effects are original. The TDS reference wiki was inaccessible from the execution environment, so the game does not claim a verified one-to-one match to current TDS stats or assets.
