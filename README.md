# Placeholder

A multiplayer first-person shooter with a CS2-inspired main menu and a live 3D character showcase. Use Play to choose a mode/map and join a match; Inventory opens Gunsmith, Skin Crates opens cosmetic unlocks, and Settings opens controls/graphics. Practice Range enters the playable training lobby. Accounts remain optional. The menu returns only through explicit controls or leaving a match, and never because the browser loses focus.

## Run

Node.js 22.13+ is required.

```sh
npm ci
npm start
```

Open `http://localhost:3000`. Open a second browser window to join the same server. `PORT` selects the HTTP/WebSocket port; Railway's existing `npm start` and `/health` configuration works unchanged. Run one replica for a shared match. Accounts, earned credits and cosmetic inventory persist in SQLite; match simulation stays in memory.

## Railway account storage

Mount a persistent Railway volume at `/data` and set `DATA_DIR=/data`. The server also accepts `RAILWAY_VOLUME_MOUNT_PATH`; local development defaults to `./data/arena.sqlite`. Without a persistent volume, Railway can discard accounts, sessions and inventory on redeployment. Keep the existing `npm start` command and `/health` endpoint. Use HTTPS for secure session cookies and the browser password manager.

## Rounds and spectating

The lobby offers **Team Deathmatch**, **Secure** and **Bomb**, with balanced teams. Bomb matches use a persistent first-to-four round score and keep the same map until the series ends. Map/mode votes apply to the following match. The final three seconds of each intermission show a get-ready countdown. Secure ends at 150 objective points or the time limit; the 50-kill rule applies to Team Deathmatch. Matches backfill to four players per team with bots; joining humans replace bots. Bots navigate cover, wait before firing and use imperfect aim. They receive random weapons and pursue capture/plant/defuse objectives. Rounds last **120 seconds** or end when either team reaches **50 enemy-player kills**. Secure awards points for holding the central capture zone; those points decide the winner at the time limit. Contested zones do not score. Training kills never count toward match scores. An eight-second results screen leads into the next round; lobby mode selections vote for that next round.

Select **Spectate Match** from the training lobby to follow living players on either team, switch targets and toggle first/third person. Every active player has a through-cover team outline while spectating, with the selected player highlighted. Spectators cannot shoot, capture objectives or take damage. Active players see ordinary player models unless a reveal ability is running.

Earn **20 individual enemy-player kills in one round** to unlock a deliberate **Nuke** launch. A five-second warning and the uploaded missile precede the blast, which kills active combatants, removes range structures for the remainder of the round and awards the round to the launcher's team. Lobby spectators remain safe; the next round restores the arena. Eligibility, kills, launch and damage are server-controlled.

## Maps, random inventory and Bomb

Vote for the next map from the lobby or results screen. The first joining player starts on the voted map; later votes take effect at the next round. A minimap shows teammates, objective sites and nearby callouts. Vote cards preview each layout. Walk-through warehouse doors, a covered arcade and factory cross-lane passages provide connected interior routes. The arena uses the same boxes for player collision, bot navigation and bullet cover:

- **Dustline (default):** an original desert two-site arena with long doors, mid doors, short, covered B tunnels and distinct plant pockets, with plaster buildings, shutters, stone portals and roofline detail. It is inspired by Dust II’s route structure, rather than an exact recreation.
- **Freight Terminal:** container lanes, loading yards and a central warehouse.
- **Old Quarter:** offset buildings, two courtyards, winding alleys and two bomb sites.
- **Ironworks:** central machinery, flanking service corridors and turbine cover.
  The **Training Range** is the lobby, separate from the match maps. Move, fire, reload and use the live-fire enclosure while matches run independently. Lobby practice cannot damage match players or award match kills. The lobby panel offers Join Round and Spectate Match; Escape releases the mouse to use those controls. Training does not appear in match-map voting.

Each spawn rolls **three distinct firearms** from pistol, AKM, sniper, shotgun and RPG-26. Keys 1–3 select the assigned slots; wheel/X/Z cycle those guns. Training offers all five on 1–5. The server rejects removed weapons and selections outside the assigned inventory. There are no grenades or melee weapons. Empty firearms automatically reload with their attachment-adjusted animation timer.

**Bomb** has no automatic respawns. Blue attacks and Red defends. One attacker carries the bomb; death drops it for another attacker to pick up. At A or B, hold **E** without moving for three seconds to plant. Defenders hold E near the planted bomb for five uninterrupted seconds to defuse. The forty-second fuse continues beyond the initial two-minute round clock. Detonation or eliminating all defenders gives attackers the win; defusing, preventing a plant until time runs out, or eliminating attackers before planting gives defenders the win. Late arrivals spectate until the next round. Death/spectator cameras preserve the existing first/third-person switching and outlines.

## Team communication

Click **Enable Voice** to grant microphone permission, then hold **T** to speak. Voice is opt-in, uses echo cancellation and noise suppression, and connects only to real players in the same team/lobby scope. Turning voice off stops the microphone tracks. Focus loss releases push-to-talk. Use HTTPS outside localhost. The server relays WebRTC session/candidate messages; audio normally travels directly between peers. If a direct connection is unavailable, an AudioWorklet captures 16 kHz mono audio in 40 ms packets and relays it through the game server to permitted teammates. Relay playback has a small jitter buffer, only runs while push-to-talk is held, and avoids duplicate audio when a direct connection is active. A public STUN server is the default. To favor direct connections on restrictive networks, optionally configure `RTC_ICE_SERVERS` with your TURN provider's JSON array, for example:

```json
[
  { "urls": "stun:stun.l.google.com:19302" },
  {
    "urls": "turn:your-turn-host:3478",
    "username": "your-user",
    "credential": "your-credential"
  }
]
```

Press **H**, then **1–6**, to send Affirmative, Need backup, Move to A, Move to B, Regroup or Enemy spotted. Commands appear only to teammates, with a two-second server cooldown. Voice, commands, planting and all equipment keys can be rebound in Settings.

Switching tabs clears held inputs and releases the microphone without opening a resume overlay. Browsers still require a click on the scene to recapture the mouse after pointer lock is lost.

## Ultimates

Every weapon has its own G ability. A shared meter charges slowly during active play and faster through damage and enemy kills; it resets each round. Charge can be spent on the currently equipped weapon. Abilities have bounded durations or shot counts and are validated by the server.

| Weapon  | Ultimate                                                   |
| ------- | ---------------------------------------------------------- |
| Pistol  | Target Execution: six guided shots against visible enemies |
| AKM     | Dragon Rounds: incendiary rounds                           |
| Sniper  | Rail Lance: three rounds that pierce cover and players     |
| Shotgun | Seismic Breach: shockwave and explosive shells             |

## Accounts and cosmetic crates

Open Sign In from the lobby or released-mouse HUD. The account dialog opens on Sign In; Create Account is a separate tab. The form supports browser password saving; hashed passwords and renewable 90-day HttpOnly sessions are stored on the server. Reloading the page keeps you signed in. Guests have full combat access.

Accounts receive 300 starter credits once. Crates cost 100 earned credits; enemy-player kills award 5, and completing at least 20 active seconds in a round awards 100 (150 for a win). No payment, cash-out or trading features are present. Odds are displayed before opening: Common 60%, Uncommon 25%, Rare 10%, Epic 4%, Legendary 1%. Server-side cryptographic rolls and atomic transactions determine rewards. Duplicate items return rarity-based credits.

Weapon skins include Ranger, Brasswork, Carbon, Viper, Monochrome, Glacier, Ion, Dragonforge, Spectrum and Singularity. These use designed panels, material treatments and cosmetic bodywork instead of repeating camo patterns. Existing ownership IDs carry over to the corresponding skin; rarity odds and weapon-specific unlocks remain unchanged. Skins unlock for one specific weapon and are equipped in Gunsmith. All five active weapons appear in crate selection. The RPG crate includes the Creative Bazooka Epic model skin with a 1% chance. It is equipped through Gunsmith; old ownership still works. Crates reveal their server-selected reward on a skippable spinning reel. Open Gunsmith → Skins to preview any skin and equip owned skins for that weapon. Crate inventory links to Gunsmith instead of equipping directly. Older universal unlocks migrate once to pistol ownership; existing bazooka ownership and the RPG model selection are retained.

## Graphics settings

Open **Settings** with Tab, then choose **High** or **Low** under Graphics. The choice applies immediately and persists on the device independently of controls. High is the default.

Both settings use one forward scene pass. The expensive screen-space reflections, normals prepass, ambient-occlusion pass and per-material cloud-shadow shaders have been removed. High keeps lighting, clouds, weather and 1024-pixel sun shadows refreshed at 10 Hz. Low disables shadows and clouds. Base pixel ratio is capped at 1; resolution adjusts between 65% and 100% after sustained slow/fast frames. No off-screen targets are created when aiming. HUD text remains native-resolution HTML.

## Controls

| Input             | Action                                          |
| ----------------- | ----------------------------------------------- |
| WASD / arrows     | Move                                            |
| Mouse             | Look                                            |
| Left mouse        | Fire (hold for automatic weapons)               |
| Right mouse       | Toggle aim                                      |
| R                 | Reload                                          |
| I                 | Weapon-specific inspect                         |
| Shift / C / Space | Sprint / crouch or sprint slide / jump          |
| 1 / 2 / 3         | Random gun slots                                |
| 4                 | Training shotgun                                |
| E / T / H         | Plant or defuse / push to talk / quick commands |
| Wheel / X / Z     | Cycle assigned weapons                          |
| G / N             | Weapon ultimate / earned nuke                   |
| [ / ] / V         | Previous/next spectator target / camera         |
| B                 | Lobby Gunsmith                                  |
| Tab               | Edit keybinds                                   |
| Escape            | Release mouse                                   |

The active armory contains pistol, AKM, sniper, shotgun and RPG-26. The sniper has six-power factory scoped aiming, high body/head damage and a 1.15-second shot interval. The shotgun fires eight pellets per shell, with spread and damage falloff over distance. Each weapon keeps its own magazine, cooldown and reload state when switched. Server-authoritative projectiles, damage, fire cadence, reloads and automatic respawns support up to 24 players. Movement uses shared fixed-step simulation, local prediction and server reconciliation. Other players interpolate between server snapshots.

Press **Tab** or click **KEYBINDS** while the mouse is released to edit controls. Every action has a primary and alternate slot. Select a slot, then press a keyboard key or any of five mouse buttons. Existing conflicts swap automatically; Delete/Backspace clears a slot and Escape cancels capture. Settings save on the device, survive reloads, and can be reset to defaults. Escape remains the browser's mouse-release key. On-screen hints follow the bindings.

The fixed HUD follows the supplied white health-bar, weapon-silhouette and ammunition reference. First-person weapons use authored skeletal idle clips, plus weapon-specific procedural reload, inspect, aim and movement offsets. The reloads use magazine swaps, the AKM rock-and-lock, sniper bolt/magazine handling individual shotgun shells and RPG rocket insertion. Inspections are restrained side checks with hands kept on the weapon. Reload props follow the hand while shoulders stay anchored. The AKM keeps its authored firing clip. The pistol now keeps its idle hand grip during firing and cycles only the slide, with restrained recoil that recovers smoothly; it no longer plays the full-arm shooting gesture. The standalone arms mesh follows the weapon rigs' wrist poses while an arm solver keeps both shoulders anchored to the first-person body. Each of the 18 weapons has its own bounded inspect path; other players see those inspections too. The pistol slide offset is converted through the model transform, keeping travel in centimetres rather than world-scale displacement. Opaque, double-sided weapon surfaces remain intact while firing. Player and bot models use the supplied animated human character, with horizontal root motion removed so visuals stay aligned to server positions.

## Gunsmith

From the training lobby, press **B** or click **GUNSMITH**. Save Build also selects that gun for practice; combat spawns still receive three random weapons. The full-screen workbench follows the CODM arrangement of an armory drawer, rotatable weapon preview framed by attachment cards, a right-hand stat panel and a Save Build action. Choose a weapon, drag to rotate it, scroll to zoom, select a category card, and choose an attachment. Nine categories are available: optic, stock, laser, rear grip, perk, muzzle, barrel, ammunition and underbarrel. Up to five attachments can be fitted across those categories. Changes save per weapon on the device; **Save Build** persists the configuration; spawning with that gun automatically applies it. Builds do not let you select an unassigned combat weapon. The panel shows damage, fire rate, accuracy, range, mobility and control, plus capacity/reload/aim-time details.

Options include red-dot/3×/6× optics, compensators/suppressors, long/light barrels, extended/fast magazines vertical/tactical grips, stock choices, lasers, grip tape and perks. Optics change scoped zoom; recoil control affects camera kick; barrel and grip choices affect pellet spread, range, aim time and movement; magazine choices affect capacity and reload time. Suppressors reduce shot sound and muzzle flash. Attachments do not increase base bullet damage. The server validates loadouts, clamps ammo when capacity decreases, and never grants free rounds when capacity increases—reload to fill the larger magazine. Fire cooldowns and active reload timers survive changes. A reload fills at most the capacity it started with, so changing magazines mid-reload cannot combine a faster reload with a larger free fill. Other players see the equipped attachments.

## Training range

Three practice dummies stand to the left of spawn. Shots deal server-authoritative body/head damage, briefly show a health bar, and knock the dummy down at zero health. Dummies reset after two seconds.

Enter the marked **LIVE FIRE** gate to the right of the practice range to fight the armed bot. It acquires living players inside the area, waits 1.2 seconds before engaging, strafes, fires with imperfect aim, and reloads. Cover blocks both bullets and movement. The bot cannot damage players outside the combat area, and it stops firing when nobody remains inside. The bot has explicit gait, aiming, firing, reload and death motions layered onto the supplied character rig. Defeated bots reset after four seconds with a different randomly selected gun from the complete armory; magazine capacity, fire behavior and reloads follow that gun. Automatic guns use short bursts. All dummies and the bot are shared across clients.

## Supplied assets

Credit: **J-Toastie** for the four new uploaded FBX files, preserved under `assets/source/j-toastie/`:

| File              | Use                                              |
| ----------------- | ------------------------------------------------ |
| FpsAKM.fbx        | AKM model and idle/fire/reload animations        |
| FpsGlock.fbx      | Pistol model and authored weapon animation clips |
| RiggedFpsArms.fbx | First-person arms, driven by weapon bone poses   |
| HumanTemplate.fbx | Shared animated player and bot model             |

The archives contain FBX models with materials and animation data, without separate texture files. `node scripts/import-rigs.mjs` regenerates the browser JSON assets and gzip copies. The server negotiates gzip when supported; all models are served locally. The imported assets are batched by material, delivered with gzip, and weapon instances are created lazily when selected.

The new `Quaternius-Shotgun_3.fbx` and `Quaternius-SniperRifle_1.fbx` models are the supplied static shotgun and sniper meshes. Credit: **Quaternius**. Run `node scripts/import-long-guns.mjs` to regenerate their browser assets. They use the existing rigged first-person arms, with procedural pump/recoil motion and scoped aiming.

The earlier Quaternius pistol and importer remain preserved as source material; the active pistol now uses the uploaded animated J-Toastie rig. The older `.binz` upload remains archived and is not loaded.

The **Low Poly Firearms Bundle** contributes fourteen distinct named firearms in `assets/source/firearms-bundle/`. The separate RPG ZIP has the same SHA-256 as the bundle RPG; only one source/model/catalog entry is kept. Credit: **austincford** for the RPG-26; the remaining bundle assets are preserved with their supplied names. `node scripts/import-bundle.mjs` regenerates their JSON/gzip models and decodes embedded textures to local PNG files (Python/Pillow required for regeneration, not at runtime). Texture filenames are content-addressed. Model forward axes, muzzle locations and pistol/rifle grip origins are normalized during import.

The RPG uses a visible, slower projectile with server-side explosion damage, distance falloff and cover checks. Direct hits deal full impact damage; nearby players/dummies can take splash damage. Bot explosions remain limited to players in the live-fire area.

The **Bryan** account has unlimited crate credits. This entitlement is checked on the server by the account username; other accounts keep the normal earned-credit economy.

## Checks

```sh
npm test
```

Tests cover deterministic movement, normalized diagonal speed, jump edges, crouching, directional ray intersections, guest lobby entry, account/session persistence, crate ownership/transactions and exact odds, round scoring/timers, Secure capture, ultimate eligibility, rail penetration, nuke eligibility and spectator protection, input validation, authoritative fire cadence, damage, reload locking and automatic respawn. Additional tests cover dummy hit/reset behavior, bot engagement boundaries and damage, bot defeat/reset, cover collision, imported mesh integrity/material batching, keyboard/mouse validation, binding conflict swaps, AKM automatic fire and separate weapon reload state, sniper damage/cadence, shotgun pellet accounting, attachment validation/stat trade-offs and loadout ammo invariants. Browser checks exercise mouse capture, firing, reload, inspect, dummy knockdown, combat-zone entry/exit binding persistence and real rebound gameplay, two-client character/attachment rendering, pistol slide/hand continuity, saved attachment builds, scoped aiming model forward/muzzle alignment, unique inspect paths, shoulder/wrist continuity, bot gait, deduplicated imports, RPG explosions and WebGL errors.

The uploaded **Missile by Poly by Google** and **Bazooka by CreativeTrio** source files are preserved under `assets/source/nuke/` and `assets/source/creative-bazooka/`. Run `node scripts/import-round-assets.mjs` to regenerate their locally served models and textures (Python/Pillow required only for import).

Version 3.1 checks cover random-inventory enforcement, automatic reloads, utility ammo and damage, bot backfill/replacement and movement, map votes and cover, planting/defusing/fuse rules, team communication isolation and the Bryan credit entitlement. Chromium checks verify the reference-based workbench layout, saved builds, inventory, all three match maps, stable slide travel, quick commands, focus behavior and negotiated remote WebRTC audio tracks.

## New supplied FPS equipment

`assets/source/fps-pack/`, `assets/source/c4/` and `assets/source/creative-grenade/` preserve the latest supplied archives. The pack's first-person Glock, AKM and arms rigs are byte-identical to the rigs already active and are reused. Its combat knife remains archived and is never loaded. The C4 in the pack and dedicated C4 upload are also identical; one runtime model serves Bomb mode. Credit for the dedicated C4: **J-Toastie**; dedicated grenade: **CreativeTrio**.

`node scripts/import-fps-pack.mjs` regenerates the C4, grenade, Mossberg, M939 truck, cases and ammunition as local JSON/gzip models and decodes embedded textures (Python/Pillow required for import). Run it after the older long-gun importer to keep the supplied Mossberg as the active shotgun. Imported geometry is batched by material; the shotgun fore-end is separated for pump animation without dropping triangles. Cases and ammunition appear on the training bench and combat-map cover; trucks serve as solid map cover.

Magnified scope housings are open-ended. Weapon-specific sight heights and holds keep long stocks behind the near clipping plane, and FOV uses perspective-correct magnification. Right-click (or the rebound aim input) toggles aim; another press exits it. Press crouch while sprinting fast enough to slide for up to 0.76 seconds, with a 1.5-second cooldown and no repeated sliding from a held crouch key.

Weather is selected by the server each round and shared with all match players: sunny daytime has a 70–85% chance depending on the map. Other outcomes are overcast skies, rain or light dust in Old Quarter. Rain, cloud density and lighting vary in High graphics; Low disables rain and clouds. The training lobby retains its own clear daytime environment.

Weapon holds use per-model wrist targets, fixed limb lengths and retained source mesh positions. Reload payloads follow solved wrists. Each firearm has an individual inspect choreography and staged reload profile. The five active firearms retain their respective ultimates. Ultimate visuals use a maximum of twelve simultaneous emitters, shared geometry, reduced particles on Low and explicit cleanup.

## Current weapon scope

**Pistol**, **AKM**, **Sniper**, **Mossberg Shotgun** and **RPG-26/Bazooka** are active. Match spawns receive three distinct random guns from these five. Training offers all five on 1–5. Frags and other weapons remain unavailable. Inspect uses a restrained side check without moving the support hand off its grip.

The launcher uses a clear 2.5× scoped view with a wider aperture, fine center dot and no obstructing glass disk. Default and Epic appearances use the same reticle. The inventory strip is hidden while scoped. A persistent camera fill light keeps the visible light count stable when first-person weapon geometry hides during zoom, avoiding a new lighting shader variant on first scope.
