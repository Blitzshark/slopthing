# Last Light — local co-op survival

**No Railway, account, internet connection or software installation is needed to play.**

1. Download this repository as a ZIP from GitHub (**Code → Download ZIP**).
2. Extract the ZIP.
3. Double-click **PLAY.html** and choose **Play Together** or **Play Solo**.

`PLAY.html` contains the complete game, including the character sprites, sounds and interface. It can be copied to another computer as a single file. Keep using the same browser and file location to retain that browser's saved run and settings.

## Shared-keyboard controls

| Action             | Player 1    | Player 2             |
| ------------------ | ----------- | -------------------- |
| Move               | WASD        | Arrow keys           |
| Dash               | Space       | Enter or Right Shift |
| Select an upgrade  | A / D       | Left / Right         |
| Confirm an upgrade | Space       | Enter                |
| Pause              | Escape or P | Escape or P          |

Weapons fire automatically at visible enemies. Player 1 starts with a pistol; Player 2 starts with a shotgun. Stand beside a downed teammate and stop moving for 1.8 seconds to revive them. Dashes briefly avoid damage. Remap movement and dash controls in Settings; upgrade confirmations remain Space and Enter.

The shared camera zooms to keep both players visible. Switching to another tab pauses the simulation automatically and resumes when you return, without opening a resume dialog. Use Escape for an explicit pause, settings, or **Save & Return to Menu**.

## Survival and upgrades

Defeat each wave to choose a personal upgrade. Both players must choose before the next wave starts; mouse selection also works. Salvage is shared and can buy one reroll per player each wave. Upgrades include damage, fire rate, piercing, speed, armor, regeneration, magnets, faster dashes, shields, drones, chain shots and area impacts. A supply option keeps later runs playable after all normal upgrades are capped.

Three arenas rotate every three waves. Runners, ranged enemies, chargers and brutes have different behaviors, and every fifth wave includes a two-phase Siege Captain. Attacks have visible warnings, projectiles collide with cover, and enemies navigate around obstacles. Choose Relaxed, Standard or Veteran before starting.

Runs save locally when paused, when returning to the menu, between waves, and when leaving the page. Continue restores the current enemies, projectiles, upgrades and player health. Browser storage must be available for saving; gameplay itself does not depend on storage. Best wave and control/audio preferences also stay in the browser.

## Assets

Downloaded **Kenney CC0** character, furniture, plant, floor and gem sprites and sound effects are retained from Topdown Shooter, RPG Audio and UI Audio. The original licenses and pinned source information are in `public/assets/`. Credits are accessible inside the game, including in the standalone file. The gameplay, layouts, interface and visual effects are original.

## Optional development workflow

Node 22+ is only needed for development:

```sh
npm start       # optional local preview at http://localhost:3000
npm test        # simulation and offline packaging tests
npm run build   # regenerate the standalone PLAY.html
```

There are no runtime npm dependencies. The optional server binds to localhost and serves static files; it does not run game logic or multiplayer networking. The editable browser source is in `public/`, and `scripts/build.cjs` embeds the code, styles, images and sounds into `PLAY.html`.
