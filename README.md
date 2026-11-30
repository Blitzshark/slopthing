# Grid Defense — offline tower defense

Build a defense alone or together on one keyboard. No Railway, account, internet connection or software installation is needed to play.

1. Download this repository as a ZIP from GitHub (**Code → Download ZIP**).
2. Extract the ZIP.
3. Double-click **PLAY.html**, choose your map and start a defense.

`PLAY.html` contains the complete game, including sprites, sounds and interface. You can copy that single file to another computer. Use the same browser and file location to keep your local saves and unlocks.

## Controls

| Action                       | Player 1 | Player 2          |
| ---------------------------- | -------- | ----------------- |
| Move builder on grid         | WASD     | Arrow keys        |
| Select tower slot            | 1–5      | 6–0 or Numpad 1–5 |
| Place tower                  | E        | Enter             |
| Upgrade selected tower       | R        | Right Shift       |
| Use selected tower's ability | F        | /                 |
| Cycle targeting priority     | T        | Numpad Decimal    |
| Sell selected tower          | Hold X   | Hold Backspace    |

**Space** starts the next wave. Hold **Tab** to see the whole map, scroll to zoom, and use **Escape** to pause. Click a grid cell to move the active builder there; double-click empty land to build. The tower inspector also provides mouse controls for upgrades, abilities, targeting and selling. Clicking a player's hotbar selects that player.

Both builders move independently. The camera follows them and zooms to keep them visible. Leaving the window pauses the game; returning resumes without a popup.

## Towers, money and unlocks

Each player equips **five tower types** in the armory before a defense. You can place multiple copies: up to 18 towers per player, including at most three farms. Towers must be built on unoccupied land, off the enemy road and water.

Choose **shared cash** for one team wallet, or separate cash for personal wallets. Enemy rewards are split evenly in separate mode, so the player who lands the final hit does not take all the money. Farms pay their owner. Shared cash lets either player upgrade and activate a teammate's towers; selling remains owner-only.

Match cash buys towers and upgrades. Permanent **coins** unlock tower types in each player's armory. Both players start with 250 coins and the Scout, Cannon, Freezer, Tesla and Farm unlocked. Completing waves earns more coins. Unlock Sniper, Flamethrower, Mortar, Beacon, Railgun, Drone Bay and Prism to expand your loadouts.

Every tower has four levels and a distinct ability unlocked at level two. Examples include rapid fire, bombardment, deep freeze, chain overload, a burning firewall, an armor-piercing lance and an airstrike. Abilities have cooldowns and can be used during combat. Loadouts stay locked until the defense ends.

## Maps and waves

Three maps increase in size: **Pine Ridge** (28 × 18), **Split Quarry** (34 × 22) and **Frost Frontier** (38 × 24). The larger maps have two routes that merge near the base. Choose Relaxed, Standard or Veteran difficulty.

Waves introduce fast runners, armored vehicles, shield carriers, healers, splitting enemies, tower disruptors and aircraft. Different bosses appear every five waves and change behavior as their health drops. Survive 20 waves to win, then continue into endless waves if you want. Preparation is manual by default; optional automatic waves leave 18 seconds between clears.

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
