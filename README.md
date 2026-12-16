# Low Tide: Island Life

A single-player 3D island survival game. Gather materials, build a home, fish, dive for salvage, craft equipment and trade with two coastal towns. Random events bring supplies, better fishing, rain, visitors and fallen crystals. Work toward a self-sustaining camp and a thriving island business.

**No server, account, API key, subscription or runtime downloads.** All models, textures, sounds and code are bundled into PLAY.html. This version replaces the 2D fishing scene while keeping its 48-species fishing collection.

## Play

Download [PLAY.html](https://github.com/Blitzshark/slopthing/blob/main/PLAY.html) using **Download raw file**, then open it in a recent Chrome, Edge or Firefox browser with WebGL 2 enabled. The file is about 8.4 MB. Initial model preparation takes a moment; the menu shows progress.

Click **Set sail**, then click the world to capture the mouse. Escape releases the mouse. Opening a pack, map or other panel releases it automatically. Switching tabs stops the simulation without a resume popup.

Start by cutting the nearby trees with your axe and mining rocks with your pickaxe. Equip tools using 1–6; aim at a resource and hold left click to work. Loose coconuts and fiber use E. Build a shelter outside town, then a workbench, garden, cooking fire and water collector. Nine goals provide coins, reputation and a route toward prosperity.

Tidehaven lies uphill from the starting beach. Walk up to its residents and press E to trade or take repeatable delivery work. The village well refills drinking water, and Rana or the blacksmith workshop provides access to crafting before you have your own bench. Sell gathered resources and valuable catches; keep enough materials for construction and food for expeditions.

## Controls

| Action                                            | Control                                |
| ------------------------------------------------- | -------------------------------------- |
| Walk / swim                                       | WASD or arrow keys                     |
| Look                                              | Mouse; click the world to capture it   |
| Sprint / swim faster / boat boost                 | Shift                                  |
| Jump / swim upward                                | Space                                  |
| Crouch / dive downward                            | C                                      |
| Gather / use / talk / board or leave boat         | E                                      |
| Axe, pickaxe, rod, speargun, twin speargun, rifle | 1–6                                    |
| Swing / shoot / cast / hook                       | Left mouse button                      |
| Toggle weapon aim                                 | Right mouse button                     |
| Reload                                            | R                                      |
| Pack and food                                     | I or Tab                               |
| Construction blueprints                           | B                                      |
| Place blueprint / rotate / cancel                 | Left click / R / right click or Escape |
| Map                                               | M                                      |
| Goals and fish collection                         | J                                      |
| First / third person                              | V                                      |
| Headlamp                                          | F                                      |
| Pause and settings                                | Escape                                 |
| Boat steering                                     | W/S forward/reverse, A/D turn          |

The camera stays steady while walking; there is no walking shake or sprint FOV pulsing. Crouching lowers the viewpoint smoothly. Toggle aim changes FOV smoothly. Touch devices have movement, look, use, interact and ascend/descend controls, though desktop is recommended for the 3D game.

## Island life

- **Three islands and two towns.** A large main island, a reef settlement across the channel and an isolated western island. The terrain and town layout stay consistent; resource distributions, animal patrols and event sequences use the save's seed. Houses provide scenery and collision; their interiors are not playable rooms.
- **Real downloaded assets.** Animated KayKit settlers, detailed town buildings, trees, rocks and tools; Kenney gun models; a rigged first-person arm model. Idle, walk, run and interaction clips play on actual skeletons. Arms, recoil, tool swings and reload poses animate locally.
- **Survival and construction.** Health, hunger, thirst, stamina and diving air. Six blueprints: shelter, cooking fire, workbench, garden, water collector and boat mooring. Gardens produce vegetables; water collectors fill over time and faster during rain. Crops do not advance while the game is paused or closed.
- **Diving and guns.** Explore wrecks and salvage chests, recover iron and relics, and watch for sharks that circle before charging. Craft a speargun, rapid twin speargun and land-only survival rifle. Weapons use magazines, reloads and ammunition. Visible projectiles stop at terrain, buildings and standing resources. Spearguns work underwater; the rifle does not.
- **Gear progression.** Craft ammunition, cook fish, improve your axe and fishing gear, fit better fins, and upgrade your air tank from 55 to 165 seconds. Use the boat for longer trips. The headlamp helps after dark and on deep dives.
- **Fishing.** Face open water with your rod and click to cast. Wait for a bite, then click or press Space to hook. Hold Space, left click, W or Up to raise the reel window; release to lower it. Keep the fish inside. Perfect catches are worth 30% more. Sell catches or prepare them in your pack to turn them into food. The journal records all 48 species.
- **Economy and goals.** Sell resources and rod catches, buy essentials, and complete repeatable resident contracts. Prosperity requires 70 reputation and 1,200 coins earned through trade. Goal rewards pay once. There are no real-money purchases.
- **Random events.** Supply drift, rich tides, rain, a crystal fall, a visiting market and a stranded diver. Recent events do not repeat immediately. Crystal falls and rain have world effects; claimed supplies and rescue rewards cannot be collected twice.
- **Time and consequences.** A full day lasts eight minutes of active play. Night changes lighting and makes the headlamp useful. Running out of health returns you home with your supplies intact and a rescue fee of up to 20 coins.

## Saves and performance

Progress saves on important actions and every twelve seconds, with a previous-valid backup. The save includes your camp, crops, materials, equipment, loot, position, discoveries and event history. The previous 2D fishing save migrates coins, collection, held catches and rod/line upgrades when available. An interrupted cast or reload restarts safely.

Saves belong to the browser and file/site location. Keep using the same location when updating. If browser storage is disabled, the pause menu explains that progress lasts only for the current session. Back up browser data if you want to keep it. Opening the game through a different URL creates a separate save.

Choose **Low** graphics in Settings to disable shadows and reduce pixel resolution. Effects, projectiles and simulation catch-up are bounded. Distant NPCs and animals stop simulating. Models and textures never need a network request after opening PLAY.html; credits contain optional links that open only when clicked.

## Model credits and licenses

The imported artwork is CC0. Full source URLs are recorded in [public/assets/manifest.json](public/assets/manifest.json); full licenses are in [public/assets/licenses](public/assets/licenses) and embedded in the in-game credits.

- **Kay Lousberg / KayKit:** [Adventurers](https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0) characters, animations and tools; [Medieval Hexagon](https://github.com/KayKit-Game-Assets/KayKit-Medieval-Hexagon-Pack-1.0) buildings and nature. CC0.
- **Kenney:** weapon artwork from [Starter Kit FPS](https://github.com/KenneyNL/Starter-Kit-FPS). Artwork CC0; source repository MIT notice also preserved.
- **para / MakeHuman:** [Rigged FPS arms](https://opengameart.org/content/fps-arms-rigged-only), adapted from the CC0 arms distributed by [zees-games](https://github.com/zees-games/zee-gs-weapons). CC0.
- **Three.js:** rendering, glTF loading and skeletal animation. MIT.

Terrain, water shader, sea creatures, boats, construction models, fish illustrations, UI and synthesized sound are built for the game. Models are intentionally stylized to work together and remain small enough for an offline browser game.

## Development

Node 22 or newer is optional for development. Playing PLAY.html only requires a compatible browser.

```sh
npm ci
npm run build    # Bundle Three.js and embed every GLB, texture, script, style and license
npm test         # Survival, world, collision, crafting, building, fishing, saves and packaging
npm start        # Optional static server at http://localhost:3000
```

To reproduce the imported asset files from the documented CC0 sources, run `node scripts/import-assets.mjs` with network access and curl installed. The committed models are already optimized and self-contained, so normal builds do not download them. The importer strips unused character clips and embeds external textures.

The GitHub Pages workflow installs build tools, runs tests and publishes `public/` on pushes to main when Pages is enabled. Offline PLAY.html and the hosted page use the same source. No backend or paid AI integration is present.
