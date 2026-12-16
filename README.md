# BREACH

A single-player 3D raid shooter for the browser. Choose an operation and loadout, recover or sabotage objectives, fight a commander, and reach extraction. Earn credits for equipment and permanent upgrades across three distinct battlefields.

**No account, API key, subscription, paid service or gameplay network connection is required.** Models, textures, code and licenses are bundled locally; sound is synthesized in the browser.

## Play

Download [PLAY.html](https://github.com/Blitzshark/slopthing/blob/main/PLAY.html) using **Download raw file**, then open the roughly **21 MB** file in a recent Chrome, Edge or Firefox browser with WebGL 2 and hardware acceleration enabled. The menu shows progress while local assets prepare.

Choose an operation, difficulty and primary weapon, then deploy. Every loadout includes a Glock 19 sidearm. Click the scene to capture the mouse; Escape opens the pause menu. The simulation pauses while a panel is open or the browser tab is hidden. Mouse dragging and optional touch controls are also available.

| Operation     | Battlefield                                                                                 | Objective                                                            |
| ------------- | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Broken Accord | **Forward Base Kestrel:** grass, daylight, sunken trenches, sandbags and bunkers            | Recover two intelligence drives, defeat the commander, then extract. |
| Dead Circuit  | **Redstone Quarry:** sand and rock, dust, sunset, vehicle cover and warehouses              | Disable two power relays, defeat the commander, then extract.        |
| Closing Time  | **Blackwater Terminal:** wet industrial ground, rain, night lighting, containers and cranes | Survive three security squads, defeat their commander, then extract. |

Buildings have accessible ground-floor concrete interiors, doorways and roofs that block fire. Trucks, supply drums, barriers and terrain provide cover. The maps use separate layouts, routes, objective positions and extraction points.

## Controls

Most actions can be rebound to keys or mouse buttons in **Settings & controls**. Aim is a toggle.

| Action                                           | Default control                      |
| ------------------------------------------------ | ------------------------------------ |
| Move                                             | WASD or arrow keys                   |
| Look                                             | Mouse; click the scene to capture it |
| Fire                                             | Left mouse button                    |
| Toggle aim                                       | Right mouse button                   |
| Sprint                                           | Shift                                |
| Crouch / slide while sprinting                   | C                                    |
| Jump                                             | Space                                |
| Interact / collect / work on objective / extract | E                                    |
| Reload                                           | R                                    |
| Inspect weapon                                   | I                                    |
| Throw grenade                                    | G                                    |
| Use medkit                                       | H                                    |
| Lean left / right                                | Q / V                                |
| Toggle flashlight                                | F                                    |
| Tactical map                                     | M                                    |
| Primary / sidearm                                | 1 / 2                                |
| Pause                                            | Escape                               |

The camera stays steady while walking. Settings include graphics quality, sensitivity, field of view, sound, touch controls and objective markers. The tactical map shows objectives and extraction without revealing enemies.

## Raids and progression

- **Three weapons:** automatic AKM, semi-automatic Glock 19 and unlockable Mossberg 590 pump shotgun. Magazines, reserve ammunition, recoil, reloads, headshots and shotgun range affect combat. The AKM and Glock retain the supplied skeletal animations; the shotgun uses its supplied mesh with locally animated pump and reload poses.
- **Movement and supplies:** sprinting spends stamina, crouching during a sprint starts a slide, and leaning helps around cover. Armor absorbs damage. Medkits take time and damage interrupts healing. Grenades follow an arc; cover blocks blast damage. Find ammunition, armor and medkits during raids.
- **Enemy behavior:** guards patrol and search, check line of sight and facing, react after a delay, hear nearby gunfire, fire finite bursts and reload. Navigation follows traversable paths; wounded or reloading enemies can seek nearby cover. Recruit, Regular and Veteran adjust enemy pressure and rewards.
- **Commanders:** multi-phase encounters add reinforcements, armor, charges and telegraphed area attacks. Complete the operation requirements and defeat the commander to unlock extraction; remain at the extraction point to finish.
- **Armory:** earned credits unlock the shotgun and buy capped armor, supply and weapon-handling upgrades. There are no real-money purchases.

## Saves and performance

The local browser profile stores career statistics, credits, unlocked equipment, upgrades, selected loadout, settings and keybinds, with a previous-save backup. **Active raids are not saved:** closing or reloading the game returns you to the menu, and a new deployment starts a fresh raid.

Saves belong to the browser and file/site location. Keep using the same location when updating. If browser storage is unavailable, the menu reports that progress lasts for the session only.

High graphics adds ambient occlusion and bloom. Balanced uses shadows and environment reflections; Low reduces effects and rendering resolution. All gameplay assets are included in PLAY.html, so it works offline after download. Asset-credit links open external sources only when clicked.

## Assets and licenses

Source URLs, licenses, adaptation notes and hashes are recorded in [public/assets/manifest.json](public/assets/manifest.json). Full notices are in [public/assets/licenses](public/assets/licenses) and embedded in the in-game credits.

- **J-Toastie / owner-supplied FPS pack:** AKM and Glock 19 rigs, arms and authored animation clips, Mossberg 590 mesh, and M939 military truck. Supplied by the game owner and used under that authorization; an independent commercial license is not asserted. Original source files are preserved in repository history at `c37ee68`.
- **Poly Haven / HDRI Haven:** scanned grass, dirt, sand, gravel and rock diffuse/normal textures, plus the [Venice Sunset](https://polyhaven.com/a/venice_sunset) lighting environment. The fir tree is extracted from the [Pine Forest](https://github.com/BabylonJS/Assets/tree/master/meshes/PineForest) scene, with geometry decoded and compressed textures converted for offline use. These assets are CC0; individual terrain and forest credits are preserved.
- **Kammertonus / Babylon.js Assets:** modular building details. Babylon.js Assets contributors also supplied the barrel model. CC BY 4.0.
- **Cesium:** [Cesium Man](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CesiumMan) body rig and walk animation, CC BY 4.0. The source head and branded body material are replaced; cloth, tactical gear and combat poses are adapted for the game.
- **Gary Hsu / glTF Sample Assets:** [Flight Helmet](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/FlightHelmet), CC0. Textures resized, display stand removed, and helmet fitted to combat characters.
- **Three.js and three-mesh-bvh:** rendering, animation, postprocessing and accelerated geometry queries. MIT.

Terrain geometry, trench layouts, tactical building shells, industrial structures, UI and synthesized audio are built for the game. All imported assets are packaged locally.

## Development

Node.js 22 or newer is needed for development. Playing PLAY.html only needs a compatible browser.

```sh
npm ci
npm run build    # Bundle rendering code, assets, styles and licenses into PLAY.html
npm test         # Raid mechanics, collision, progression, offline packaging and static server
npm start        # Optional static server at http://localhost:3000
```

Normal builds use the committed assets and do not download models. To reproduce imports, use a checkout containing the referenced historical commits, install dependencies, and run these scripts in order with network access and `curl` available:

```sh
node scripts/import-raid-assets.mjs
node scripts/import-battlefields.mjs
npm run build
```

The first script recovers supplied weapon assets from history, imports the character, helmet, props and HDRI, and runs `scripts/prepare-operators.mjs` to adapt the combat character. The second imports scanned terrain, modular buildings and the supplied truck, downloads the CC0 Pine Forest scene before calling `scripts/import-forest.mjs` to extract the fir. That extractor uses the installed Meshopt and Basis decoders and `sharp` to make the geometry and textures self-contained. Importers record provenance in the manifest and preserve source notices.

The optional server serves static files; there is no gameplay backend or external API integration. The GitHub Pages workflow builds, tests and publishes `public/` when Pages is enabled. The hosted page and standalone file use the same source.
